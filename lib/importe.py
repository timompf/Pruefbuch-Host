"""Import-Parser (seit v58): Ereignislogs und Melderquellen der Hersteller. Reine Auswertung – die Datenbank wird hier nicht angefasst.

Ereignislogs (liefern normierte Ereignisse, siehe ev()):
  Hekatron Revisionsliste („100 % Revision“, CSV und XML) – je Melder der erste und der letzte Prüfzeitpunkt
  Hekatron EventBuffer (CSV) · Esser Ereignisspeicher (CSV) · Notifier Ereignisspeicher (Ausdruck der Zentrale, Text)
Melderquellen (liefern eine Tabelle für die vorhandene Melder-Import-Vorschau):
  Notifier Export (Tabulator-Text, „.xls“) · Notifier Datenbank (.mdb)
Erkannt wird immer am Inhalt, nie am Dateinamen. Was nicht eindeutig zuordenbar oder fehlerhaft ist, wird gekennzeichnet und nicht still verworfen.
"""
import re, json, hashlib
from datetime import datetime
import xml.etree.ElementTree as ET

import mdb

# Welche Ereignisarten gelten als Nachweis einer Melderauslösung (Melderprüfung)? Voralarme nicht: sie belegen die Feueralarm-Funktion nicht.
RELEVANT = {"revision_geprueft", "testalarm", "feueralarm"}
MONATE = {"jan": 1, "feb": 2, "mär": 3, "mae": 3, "mrz": 3, "mar": 3, "apr": 4, "mai": 5, "may": 5, "jun": 6, "jul": 7, "aug": 8, "sep": 9,
          "okt": 10, "oct": 10, "nov": 11, "dez": 12, "dec": 12}


class ImportFehler(Exception):
    pass


def text_aus(b: bytes) -> str:
    """Text einer Datei: UTF-16 (mit BOM), UTF-8 (auch mit BOM) oder sonst Windows-1252."""
    if b[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return b.decode("utf-16", "replace")
    try:
        return b.decode("utf-8-sig")
    except UnicodeDecodeError:
        return b.decode("cp1252", "replace")


def datei_id(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def ev(seq, ts, typ, mg=None, nr=None, text="", roh="", elem="", **extra):
    e = {"seq": seq, "ts": ts or "", "typ": typ, "mg": mg, "nr": nr, "text": (text or "")[:300], "roh": (roh or "")[:400], "elem": elem,
         "relevant": typ in RELEVANT, "status": "ok" if (mg is not None and nr is not None) or typ not in RELEVANT else "unzuordenbar"}
    e.update(extra)
    return e


def _ts_hek(s):
    """„2026.03.26 12:29:36“ → „2026-03-26 12:29:36“ (leer/ungültig → '')."""
    m = re.fullmatch(r"\s*(\d{4})[.\-](\d{2})[.\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})\s*", s or "")
    if not m:
        return ""
    try:
        datetime(*map(int, m.groups()))
    except ValueError:
        return ""
    return "%s-%s-%s %s:%s:%s" % m.groups()


def _csv_zeilen(t):
    return [z for z in re.split(r"\r\r\n|\r\n|\r|\n", t)]


def _split(z, d=";"):
    o, f, q = [], "", False
    i = 0
    while i < len(z):
        c = z[i]
        if q:
            if c == '"':
                if z[i + 1:i + 2] == '"':
                    f += '"'
                    i += 1
                else:
                    q = False
            else:
                f += c
        elif c == '"' and not f.strip():
            q = True
        elif c == d:
            o.append(f.strip())
            f = ""
        else:
            f += c
        i += 1
    o.append(f.strip())
    return o


# ---------------------------------------------------------------- Hekatron
def hek_csv(t, name=""):
    """Hekatron CSV mit Kopf „Lfd. Nr.;Element;Elementinfo;Nummer;Zustand;…“. Je nach Inhalt Revisionsliste oder EventBuffer."""
    Z = _csv_zeilen(t)
    k = next((i for i, z in enumerate(Z) if re.match(r'^"?Lfd\.? ?Nr\.?"?;"?Element"?;', z, re.I)), -1)
    if k < 0:
        return None
    K = [c.lower() for c in _split(Z[k])]
    ix = lambda n: next((i for i, c in enumerate(K) if c.startswith(n)), -1)
    iL, iE, iI, iN, iZ, iS, iD, iB = ix("lfd"), ix("element"), ix("elementinfo"), ix("nummer"), ix("zustand"), ix("statusinfo"), ix("datum"), ix("bemerkung")
    zeilen = [(i, _split(z)) for i, z in enumerate(Z[k + 1:], k + 2) if z.strip()]
    revision = any(re.match(r"^\d+x gepr|^zu pr", (c[iZ] if iZ < len(c) else "").replace("ü", "u").replace("ÃŒ", "u").replace("\x81", "u"), re.I)
                   or "pr" in (c[iZ] if iZ < len(c) else "").lower() and "gepr" in (c[iZ] if iZ < len(c) else "").lower() for _, c in zeilen[:50])
    R = {"fmt": "Hekatron Revisionsliste (CSV)" if revision else "Hekatron EventBuffer (CSV)", "ereignisse": [], "hinweise": [], "fehler": [],
         "stat": {"zeilen": len(zeilen), "relevant": 0, "ignoriert": 0, "offen": 0, "fehlerhaft": 0}}
    for n, c in zeilen:
        g = lambda i: c[i] if 0 <= i < len(c) else ""
        roh = ";".join(c)[:300]
        try:
            lfd = int(g(iL)) if g(iL).isdigit() else n
        except ValueError:
            lfd = n
        elem, nummer, zust = g(iE), g(iN), g(iZ)
        if revision:
            if not re.search(r"melder|gruppe", elem, re.I):
                R["stat"]["ignoriert"] += 1
                R["hinweise"].append(f"Zeile {n}: „{elem}“ ist kein Melder – übersprungen") if len(R["hinweise"]) < 20 else None
                continue
            m = re.fullmatch(r"\s*(\d{1,4})\s*/\s*(\d{1,3})\s*", nummer)
            zm = re.match(r"^(\d+)x\s*gepr", zust.replace("ü", "ue").replace("Ã¼", "ue"), re.I) or re.match(r"^(\d+)x\s*gepr", zust, re.I)
            if not m:
                R["stat"]["fehlerhaft"] += 1
                R["fehler"].append({"zeile": n, "grund": f"Nummer „{nummer}“ ist keine Meldernummer (MG/Melder)", "roh": roh})
                continue
            mg, nr = int(m.group(1)), int(m.group(2))
            if not zm:
                R["stat"]["offen"] += 1  # „zu prüfen“: noch nicht geprüft – kein Ereignis
                continue
            letzt = _ts_hek(g(iD))
            erst = _ts_hek(re.sub(r"^.*?:\s*", "", g(iB))) if g(iB) else ""
            anz = int(zm.group(1))
            if not letzt:
                R["stat"]["fehlerhaft"] += 1
                R["fehler"].append({"zeile": n, "grund": "Zeitstempel fehlt oder ist ungültig", "roh": roh})
                continue
            if anz > 1 and not erst:
                R["hinweise"].append(f"MG {mg}/{nr}: {anz}× geprüft, aber ohne Zeit der ersten Prüfung – letzte Prüfung verwendet")
            e = ev(lfd, erst or letzt, "revision_geprueft", mg, nr, f"{anz}× geprüft ({g(iI)})", roh, "melder", anz=anz, ts_letzt=letzt, typ_melder=g(iI))
            R["ereignisse"].append(e)
            R["stat"]["relevant"] += 1
        else:
            zl = zust.lower()
            if not re.search(r"melder|gruppe", elem, re.I) or not re.fullmatch(r"(revisions)?alarm|harter alarm", zl):
                R["stat"]["ignoriert"] += 1
                continue
            m = re.fullmatch(r"\s*(\d{1,4})(?:\s*/\s*(\d{1,3}))?\s*", nummer)
            ts = _ts_hek(g(iD))
            typ = "testalarm" if zl.startswith("revision") else "feueralarm"
            if not m or not ts:
                R["stat"]["fehlerhaft"] += 1
                R["fehler"].append({"zeile": n, "grund": "Nummer oder Zeitstempel nicht auswertbar", "roh": roh})
                continue
            R["ereignisse"].append(ev(lfd, ts, typ, int(m.group(1)), int(m.group(2)) if m.group(2) else None, zust, roh, "melder"))
            R["stat"]["relevant"] += 1
    if revision:
        R["hinweise"].insert(0, "Je Melder zählt die erste Prüfung (bei mehrfacher Prüfung); der letzte Zeitpunkt steht zusätzlich im Ereignis.")
    return R


def hek_xml(b):
    """Hekatron Revisionsliste als XML (RevisionEntry). Achtung: ElementNumber zählt ab 0, die Anzeige der Zentrale (und die CSV) ab 1."""
    try:
        wurzel = ET.fromstring(b)
    except ET.ParseError as e:
        raise ImportFehler(f"Die XML-Datei ist fehlerhaft: {e}")
    if wurzel.tag.split("}")[-1] != "Revision":
        return None
    R = {"fmt": "Hekatron Revisionsliste (XML)", "ereignisse": [], "hinweise": ["XML: Die Elementnummer zählt ab 0 – für die Meldergruppe wird 1 addiert (wie in der CSV-Fassung)."],
         "fehler": [], "stat": {"zeilen": 0, "relevant": 0, "ignoriert": 0, "offen": 0, "fehlerhaft": 0}}
    for n, x in enumerate(wurzel.iter(), 0):
        if x.tag.split("}")[-1] != "RevisionEntry":
            continue
        R["stat"]["zeilen"] += 1
        a = x.attrib
        roh = json.dumps(a, ensure_ascii=False)[:300]
        lfd = int(a["TopAdresse"]) if str(a.get("TopAdresse", "")).isdigit() else n
        typ = a.get("Typ", "")
        if not re.search(r"melder|gruppe", typ, re.I):
            R["stat"]["ignoriert"] += 1
            continue
        try:
            mg, nr = int(a["ElementNumber"]) + 1, int(a["IndicatorNumber"])
        except (KeyError, ValueError):
            R["stat"]["fehlerhaft"] += 1
            R["fehler"].append({"zeile": n, "grund": "ElementNumber/IndicatorNumber fehlen oder sind keine Zahl", "roh": roh})
            continue
        zm = re.match(r"^(\d+)x\s*gepr", a.get("State", ""), re.I)
        if not zm:
            R["stat"]["offen"] += 1
            continue
        erst, letzt = _ts_hek(a.get("Start", "")), _ts_hek(a.get("End", ""))
        if not (erst or letzt):
            R["stat"]["fehlerhaft"] += 1
            R["fehler"].append({"zeile": n, "grund": "Start/End fehlen oder sind ungültig", "roh": roh})
            continue
        R["ereignisse"].append(ev(lfd, erst or letzt, "revision_geprueft", mg, nr, f"{zm.group(1)}× geprüft ({a.get('Slave', '')})", roh, "melder",
                                  anz=int(zm.group(1)), ts_letzt=letzt or erst, typ_melder=a.get("Slave", "")))
        R["stat"]["relevant"] += 1
    return R if R["stat"]["zeilen"] else None


# ---------------------------------------------------------------- Esser
def esser_csv(t):
    Z = _csv_zeilen(t)
    k = next((i for i, z in enumerate(Z) if re.match(r"^Nr\.?;Datum;Uhrzeit;Ereignis;Objekt", z, re.I)), -1)
    if k < 0:
        return None
    K = [c.lower() for c in _split(Z[k])]
    ix = lambda rx: next((i for i, c in enumerate(K) if re.search(rx, c)), -1)
    iN, iD, iU, iE, i1, i2 = ix(r"^nr"), ix(r"^datum"), ix(r"^uhrzeit"), ix(r"^ereignis"), ix(r"objekt\s*1"), ix(r"objekt\s*2")
    R = {"fmt": "Esser Ereignisspeicher (CSV)", "ereignisse": [], "hinweise": [], "fehler": [], "stat": {"zeilen": 0, "relevant": 0, "ignoriert": 0, "offen": 0, "fehlerhaft": 0}}
    roh_ev = []
    for n, z in enumerate(Z[k + 1:], k + 2):
        if not z.strip():
            continue
        R["stat"]["zeilen"] += 1
        c = _split(z)
        g = lambda i: c[i] if 0 <= i < len(c) else ""
        e = g(iE).upper()
        if e not in ("TEST-ALARM", "FEUER"):
            R["stat"]["ignoriert"] += 1
            continue
        gm = re.search(r"gruppe\s*:?\s*0*(\d{1,4})", g(i1), re.I)
        nm = re.search(r"melder\s*:?\s*0*(\d{1,3})", g(i2) or g(i1), re.I)
        dm = re.fullmatch(r"(\d{1,2})\.(\d{1,2})\.(?:(\d{2,4}))?", g(iD))
        um = re.fullmatch(r"(\d{1,2}):(\d{2})(?::(\d{2}))?", g(iU))
        if not gm or not dm or not um:
            R["stat"]["fehlerhaft"] += 1
            R["fehler"].append({"zeile": n, "grund": "Gruppe, Datum oder Uhrzeit nicht auswertbar", "roh": z[:300]})
            continue
        mon = (int(dm.group(2)), int(dm.group(1)))
        jahr = dm.group(3)
        if jahr:
            jahr = int(jahr) + (2000 if int(jahr) < 100 else 0)
        ts = "%s-%02d-%02d %02d:%02d:%02d" % (jahr or 0, mon[0], mon[1], int(um.group(1)), int(um.group(2)), int(um.group(3) or 0))
        x = ev(int(g(iN)) if g(iN).isdigit() else n, ts, "testalarm" if e == "TEST-ALARM" else "feueralarm", int(gm.group(1)), int(nm.group(1)) if nm else None, g(iE), z[:300], "melder")
        R["ereignisse"].append(x)
        R["stat"]["relevant"] += 1
    _jahr_folge(R["ereignisse"], R["hinweise"])
    return R


def _jahr_folge(E, hin):
    """Datum ohne Jahr (Esser): Der Speicher deckt höchstens ein Jahr ab; die größte Kalenderlücke trennt Ende und Anfang, das Ende liegt nicht nach heute."""
    ohne = [e for e in E if e["ts"].startswith("0-")]
    if not ohne:
        return
    T = sorted({int(e["ts"][2:4]) * 32 + int(e["ts"][5:7]) for e in ohne})
    gi, gap = len(T) - 1, T[0] + 12 * 32 - T[-1]
    for i in range(len(T) - 1):
        if T[i + 1] - T[i] > gap:
            gap, gi = T[i + 1] - T[i], i
    ende, start = T[gi], T[(gi + 1) % len(T)]
    h = datetime.now()
    heute = h.month * 32 + h.day
    j_ende = h.year if ende <= heute else h.year - 1
    for e in ohne:
        v = int(e["ts"][2:4]) * 32 + int(e["ts"][5:7])
        j = j_ende if start <= ende else (j_ende - 1 if v >= start else j_ende)
        e["ts"] = f"{j}-{e['ts'][2:]}"
    hin.append("Das Datum enthält kein Jahr – das Jahr wurde aus dem Zeitraum des Speichers abgeleitet (prüfen!).")


# ---------------------------------------------------------------- Notifier
NOT_KOPF = re.compile(r"(\d{3,6})\s*:\s*Mit\s+(\d{1,2})-([A-Za-zÄÖÜäöü]{3})-(\d{2,4})\s+(\d{2}):(\d{2}):(\d{2})\s*:\s*(.*)$", re.M)
NOT_ORT = re.compile(r"R(\d+)\s+(Meld|Mod)\w*\.?\s*(\d+)\s*-\s*Gruppe\s+0*(\d{1,4})\s*/\s*0*(\d{1,3})\s*-\s*(.*)$", re.I)


def notifier_log(t):
    """Notifier-Ereignisspeicher (Ausdruck der Zentrale): Kopfzeile „00100: Mit 18-Mai-22 12:44:26:   ABGESCH.MELDER: FEUERALARM“,
    danach Zeilen mit Ring/Adresse und „Gruppe 0004/02“ (Meldergruppe/Melder), Gruppentext, Ort und Messwert."""
    t = t.replace("\r\r\n", "\n").replace("\r\n", "\n").replace("\r", "\n")
    if not NOT_KOPF.search(t):
        return None
    R = {"fmt": "Notifier Ereignisspeicher (Zentralenausdruck)", "ereignisse": [], "hinweise": [], "fehler": [],
         "stat": {"zeilen": 0, "relevant": 0, "ignoriert": 0, "offen": 0, "fehlerhaft": 0}}
    bloecke, cur = [], None
    for z in t.split("\n"):
        m = NOT_KOPF.search(z)
        if m:
            cur = {"kopf": m, "zeilen": []}
            bloecke.append(cur)
        elif cur is not None and z.strip():
            cur["zeilen"].append(z.strip())
    kopf = t[:t.find(bloecke[0]["kopf"].group(0))].strip().splitlines() if bloecke else []
    for z in kopf:
        if re.search(r"Zentralensoftware|Software-Version", z, re.I):
            R["hinweise"].append(z.strip())
    for b in bloecke:
        nr, d, mon, jj, hh, mi, ss, status = b["kopf"].groups()
        R["stat"]["zeilen"] += 1
        mo = MONATE.get(mon.lower()[:3].replace("ä", "ae"))
        try:
            j = int(jj) + (2000 if int(jj) < 100 else 0)
            if not mo:
                raise ValueError
            ts = datetime(j, mo, int(d), int(hh), int(mi), int(ss)).strftime("%Y-%m-%d %H:%M:%S")
        except ValueError:
            R["stat"]["fehlerhaft"] += 1
            R["fehler"].append({"zeile": int(nr), "grund": f"Datum „{d}-{mon}-{jj}“ nicht auswertbar", "roh": b["kopf"].group(0)[:200]})
            continue
        st = status.strip()
        sl = st.lower()
        ort = next((NOT_ORT.search(z) for z in b["zeilen"] if NOT_ORT.search(z)), None)
        grp = next((z[6:].strip() for z in b["zeilen"] if z.lower().startswith("grup.:")), "")
        wo = next((re.sub(r"Messw\.:.*$", "", z[4:]).strip() for z in b["zeilen"] if z.lower().startswith("ort:")), "")
        mw = next((re.search(r"Messw\.:\s*(\d+)\s*%", z).group(1) for z in b["zeilen"] if re.search(r"Messw\.:\s*(\d+)\s*%", z)), "")
        roh = (st + " | " + " | ".join(b["zeilen"]))[:400]
        if re.match(r"(abgesch\.melder|abgesch\.element|absch\.element)\s*/?\s*:?\s*(test\s*:)?\s*feueralarm|abgesch\.melder:\s*feueralarm", sl) or sl.startswith("abgesch.melder: feueralarm"):
            typ = "testalarm"  # Melder meldet Alarm, obwohl seine Gruppe abgeschaltet ist: Revision/Test
        elif re.search(r"^\*\s*feueralarm\s*\*", sl):
            typ = "feueralarm"
        elif "voralarm" in sl:
            typ = "voralarm"
        elif sl.startswith("element wieder unter"):
            typ = "alarm_ende"
        elif sl.startswith("keine antwort"):
            typ = "stoerung"
        elif sl.startswith("wieder vorhanden"):
            typ = "stoerung_ende"
        elif re.match(r"(ab|ein)schaltung gruppe", sl):
            typ = "abschaltung" if sl.startswith("ab") else "einschaltung"
        else:
            typ = "system"
        mg = nr_m = None
        if ort:
            mg, nr_m = int(ort.group(4)), int(ort.group(5))
        elif typ in ("abschaltung", "einschaltung"):
            gm = re.search(r"gruppe\s+(\d+)", sl)
            mg = int(gm.group(1)) if gm else None
        e = ev(int(nr), ts, typ, mg, nr_m, st + (f" – {wo}" if wo else ""), roh, "modul" if ort and ort.group(2).lower().startswith("mod") else "melder",
               ring=int(ort.group(1)) if ort else None, adresse=int(ort.group(3)) if ort else None, melder_typ=(ort.group(6).strip() if ort else ""),
               gruppentext=grp, ort=wo, messwert=mw)
        if typ in RELEVANT or typ == "voralarm":
            if not ort:
                e["status"] = "unzuordenbar"
        if typ in ("system", "abschaltung", "einschaltung"):
            R["stat"]["ignoriert"] += 1
            continue
        R["ereignisse"].append(e)
        if e["relevant"]:
            R["stat"]["relevant"] += 1
        else:
            R["stat"]["ignoriert"] += 1
    R["hinweise"].append("Als Melderprüfung zählen „ABGESCH.MELDER: FEUERALARM“ (Melder meldet bei abgeschalteter Gruppe) und „* FEUERALARM *“; Voralarme, Rückmeldungen und Störungen werden mitgeführt, zählen aber nicht.")
    return R


# ---------------------------------------------------------------- Erkennung
def ereignislog(b: bytes, name=""):
    """Ereignislog erkennen und auswerten. Liefert das Ergebnis des passenden Parsers oder löst ImportFehler mit Begründung aus."""
    if b[:4] == b"\x00\x01\x00\x00" and b[4:19] == b"Standard Jet DB":
        raise ImportFehler("Das ist eine Access-Datenbank (Notifier-Datenbank) – sie liefert Melder, keine Ereignisse. Bitte im Melder-Import verwenden.")
    if b[:5] == b"<?xml" or b.lstrip()[:9] == b"<Revision":
        r = hek_xml(b)
        if r:
            return r
        raise ImportFehler("Die XML-Datei ist keine Hekatron-Revisionsliste.")
    t = text_aus(b)
    for f in (hek_csv, esser_csv, notifier_log):
        r = f(t)
        if r:
            return r
    raise ImportFehler("Das Format wurde nicht erkannt. Unterstützt: Hekatron Revisionsliste (CSV/XML) und EventBuffer (CSV), Esser Ereignisspeicher (CSV), "
                       "Notifier Ereignisspeicher (Text). Hertek-Excel-Dateien werden in der Prüfung („Geprüfte Melder importieren“) gelesen.")


def anlage_melder(daten: dict):
    """{(mg, nr): Meldertyp} aller Melder der Anlage (Gruppen 1..anz ohne fehlende Melder)."""
    out = {}
    for r in daten.get("mg") or []:
        try:
            mg, anz = int(r["mg"]), int(r["anz"])
        except (KeyError, ValueError, TypeError):
            continue
        fe = {int(k) for k, v in (r.get("fe") or {}).items() if v}
        mt = r.get("mt") or {}
        for n in range(1, anz + 1):
            if n not in fe:
                out[(mg, n)] = mt.get(str(n)) or r.get("typ") or ""
    return out


def zuordnen(ereignisse, daten: dict):
    """Ereignisse den Meldern der Anlage zuordnen. status: ok (Melder vorhanden), unbekannt (MG/Melder nicht in der Anlage),
    unzuordenbar (keine Meldernummer), nicht_relevant (zählt nicht als Melderprüfung)."""
    M = anlage_melder(daten)
    gruppen = {mg for mg, _ in M}
    z = {"ok": 0, "unbekannt": 0, "unzuordenbar": 0, "nicht_relevant": 0}
    for e in ereignisse:
        if not e["relevant"]:
            e["zuordnung"] = "nicht_relevant"
        elif e["mg"] is None or e["nr"] is None:
            e["zuordnung"] = "unzuordenbar"
            if e["mg"] is not None and e["nr"] is None:
                n = [k for (g, k) in M if g == e["mg"]]
                if len(n) == 1:  # Gruppe mit genau einem Melder (z. B. FSE): eindeutig
                    e["nr"], e["zuordnung"] = n[0], "ok"
        elif (e["mg"], e["nr"]) in M:
            e["zuordnung"] = "ok"
        else:
            e["zuordnung"] = "unbekannt"
        z[e["zuordnung"]] += 1
    return z, gruppen


# ---------------------------------------------------------------- Melderquellen (Notifier)
def notifier_typ(t):
    x = re.sub(r"[\s\-_]", "", str(t or "").lower())
    if re.search(r"akust|steuer|ubw|übw|monitor|relay|relais|sounder|beacon|strobe|modul|isolator", x) and not re.search(r"dkm|hand|callpoint", x):
        return "-"
    if re.search(r"multi", x):
        return "O/T"
    if re.search(r"dkm|hand|callpoint|druckknopf", x):
        return "DKM"
    if re.search(r"therm|wärme|waerme|heat", x):
        return "T"
    if re.search(r"optisch|optical|rauch|smoke|ion|photo", x):
        return "ORM"
    return ""


def _p(fmt):
    return {"fmt": fmt, "rows": [["MG", "Melder-Nr.", "Meldertyp", "Text", "Primärleitung", "Melderalter"]], "einz": True, "skip": [], "mg": {}, "hin": []}


def _skip(P, grund, mg=None):
    s = next((x for x in P["skip"] if x["t"] == grund), None)
    if not s:
        s = {"t": grund, "mg": [], "n": 0}
        P["skip"].append(s)
    s["n"] += 1
    if mg is not None and mg not in s["mg"]:
        s["mg"].append(mg)


def notifier_export(t):
    """Notifier Export (Tabulator-Text mit Kopf „Adresse: / Elementtyp: / … / Gruppennummer: / Meldernummer: / Gruppentext:“)."""
    Z = _csv_zeilen(t)
    k = next((i for i, z in enumerate(Z) if "Elementtyp:" in z and "Gruppennummer:" in z), -1)
    if k < 0:
        return None
    K = [c.strip().strip('"') for c in Z[k].split("\t")]
    K = [c for c in K]
    P = _p("Notifier – Export (Text/„.xls“)")
    kopf = [c for c in K if c]
    idx = {c: i for i, c in enumerate(K) if c}
    iA, iT, iO, iG, iN, iX = (idx.get(n, -1) for n in ("Adresse:", "Elementtyp:", "Ortsbezeichnung:", "Gruppennummer:", "Meldernummer:", "Gruppentext:"))
    # Spalten sind durch Doppel-Tabulatoren getrennt: Nach dem Kopf stehen die Werte an denselben Tabulator-Positionen
    gesehen = set()
    ohne = 0
    for z in Z[k + 1:]:
        if not z.strip():
            continue
        c = [x.strip().strip('"') for x in z.split("\t")]
        g = lambda i: c[i] if 0 <= i < len(c) else ""
        adr = g(iA)
        m = re.match(r"Ring\s*(\d+)\s*/\s*(Melder|Modul)", adr, re.I)
        if not m:
            ohne += 1
            continue
        typ = notifier_typ(g(iT))
        try:
            mg, nr = int(g(iG)), int(g(iN))
        except ValueError:
            _skip(P, f"ohne Gruppen-/Meldernummer ({g(iT) or m.group(2)})")
            continue
        if typ == "-":
            _skip(P, f"kein Melder ({g(iT)})", mg)
            continue
        if (mg, nr) in gesehen:
            P["hin"].append(f"MG {mg}/{nr} kommt mehrfach vor (Ring {m.group(1)}) – nur der erste Eintrag wird übernommen.")
            continue
        gesehen.add((mg, nr))
        if typ == "T":
            P["mg"].setdefault(mg, {"h": [], "kr": []})["h"].append("„THERMO“: TDM oder TMM nicht angegeben – als T (kombiniert) übernommen") if "„THERMO“: TDM oder TMM nicht angegeben – als T (kombiniert) übernommen" not in P["mg"].get(mg, {"h": []})["h"] else None
        P["rows"].append([str(mg), str(nr), typ or g(iT), g(iX), m.group(1), ""])
    if ohne:
        P["hin"].append(f"{ohne} Zeile(n) ohne Adresse „Ring n/…“ übersprungen (Kopfzeilen).")
    P["hin"].append("Primärleitung = Ring der Zentrale. Ein Melderalter enthält die Datei nicht.")
    return P if len(P["rows"]) > 1 else None


def notifier_mdb(b: bytes):
    """Notifier Datenbank (Access): Tabelle tblDevices (je Gerät MG = NetworkZoneNum, Melder-Nr. = ZoneRefNum, Typ = PhysicalDevType),
    Gruppentexte aus tblZoneReference."""
    db = mdb.Mdb(b)
    T = db.tabellen()
    if "tblDevices" not in T:
        raise ImportFehler("Die Access-Datei enthält keine Tabelle „tblDevices“ – das ist keine Notifier-Datenbank.")
    zonen = {}
    if "tblZoneReference" in T:
        for z in db.zeilen("tblZoneReference"):
            if z.get("NetworkZoneID") is not None and z.get("Description"):
                zonen.setdefault(int(z["NetworkZoneID"]), z["Description"].strip())
    P = _p("Notifier – Datenbank (Access)")
    gesehen = set()
    D = db.zeilen("tblDevices")
    for d in sorted(D, key=lambda r: (r.get("NetworkZoneNum") or 0, r.get("ZoneRefNum") or 0, r.get("DeviceID") or 0)):
        mg, nr = d.get("NetworkZoneNum"), d.get("ZoneRefNum")
        typ = notifier_typ(d.get("PhysicalDevType"))
        if typ == "-":
            _skip(P, f"kein Melder ({d.get('PhysicalDevType')})", mg)
            continue
        if not (isinstance(mg, int) and isinstance(nr, int) and mg >= 1 and nr >= 1):
            _skip(P, "ohne Gruppen-/Meldernummer")
            continue
        if (mg, nr) in gesehen:
            P["hin"].append(f"MG {mg}/{nr} kommt mehrfach vor (Geräte-ID {d.get('DeviceID')}) – nur der erste Eintrag wird übernommen.")
            continue
        gesehen.add((mg, nr))
        text = zonen.get(mg) or re.sub(r"^\s*\d+\s*/\s*\d+\s*", "", d.get("Description") or "").strip()
        P["rows"].append([str(mg), str(nr), typ or str(d.get("PhysicalDevType") or ""), text, "", ""])
    kunden = db.zeilen("tblPanelHeader") if "tblPanelHeader" in T else []
    if kunden:
        P["hin"].append(f"Zentrale: {kunden[0].get('Signature') or ''} {('– ' + kunden[0]['Description']) if kunden[0].get('Description') else ''}".strip())
    P["hin"].append("Die Datenbank enthält keine Primärleitung (Ring) und kein Melderalter der Melder.")
    return P if len(P["rows"]) > 1 else None


def melderquelle(b: bytes, name=""):
    """Notifier-Melderquelle erkennen: Access-Datenbank oder Export-Text."""
    if b[:4] == b"\x00\x01\x00\x00" and b[4:19] == b"Standard Jet DB":
        try:
            P = notifier_mdb(b)
        except mdb.MdbFehler as e:
            raise ImportFehler(str(e))
        if not P:
            raise ImportFehler("Die Notifier-Datenbank enthält keine Melder.")
        return P
    t = text_aus(b)
    P = notifier_export(t)
    if P:
        return P
    return None
