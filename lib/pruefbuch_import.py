"""Übernahme einer Datensicherung des BMA Prüfbuchs (Format {app:'BMA Prüfbuch', version:1, daten:{…}, fotos:{…}, dateien:{…}}).

umwandeln(sicherung) -> (datensaetze, dateien, bericht)
  datensaetze: [{id, art, d}] im Format des BMA Servicebuchs
  dateien:     [{id, anlage, name, endung, kat, bezug, inhalt(bytes)}]
  bericht:     Anzahlen und Hinweise für die Anzeige

Übernommen werden Kunden, Objekte, Anlagen (mit Zentrale, Meldegruppen, Netzteilen, Steuergruppen, Seitendaten),
Mängel (mit Fotos), Protokolle (als abgeschlossene, schreibgeschützte Prüfungen), Termine, Aufträge, Bemerkungen,
Notizen, Quartalsstände und Auswahllisten. Benutzer des Prüfbuchs werden nur gemeldet (Passwörter lassen sich nicht übernehmen).
"""
import base64
import hashlib
import json
import os
import re

ID_OK = re.compile(r"^[A-Za-z0-9_\-]{1,64}$")

# Melderarten des Prüfbuchs -> Meldertypen des Servicebuchs
ART = {"rauch": "ORM", "ion": "ION", "waerme": "T", "wdiff": "TDM", "wmax": "TMM", "multi": "O/T", "co": "CO", "sonst": "SONST",
       "hand": "DKM", "linear": "LRM", "linwaerme": "LWM", "ras": "RAS", "rz": "ORM", "lueftung": "ORM", "flamme": "FM", "fmi": "FM",
       "fmu": "FM", "gas": "GAS", "funken": "FUNK", "video": "VID", "druck": "TM", "stroem": "TM"}


class ImportFehler(Exception):
    pass


def _katalog_namen():
    """Prüfpunktnamen je Anlagentyp aus web/katalog.json -> {typ: {name_klein: punkt_id}}"""
    try:
        k = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "katalog.json"), encoding="utf-8"))
        return {t: {p["n"].strip().lower(): p["id"] for b in x["bloecke"] for p in b["punkte"]} for t, x in k["typen"].items()}
    except (OSError, ValueError, KeyError):
        return {}


def _id(prefix, roh):
    roh = str(roh or "")
    if ID_OK.match(roh) and len(roh) <= 60:
        return roh if roh.startswith(prefix) else prefix + roh
    return prefix + hashlib.sha1(roh.encode("utf-8")).hexdigest()[:16]


def _txt(v):
    return "" if v is None else str(v)


def _ort(s):
    """„30159 Hannover“ -> (plz, ort)"""
    m = re.match(r"^\s*(\d{5})\s+(.*)$", _txt(s))
    return (m.group(1), m.group(2).strip()) if m else ("", _txt(s).strip())


def _datum(s):
    s = _txt(s)
    m = re.match(r"^(\d{4}-\d\d-\d\d)", s)
    if m:
        return m.group(1)
    m = re.match(r"^(\d{1,2})\.(\d{1,2})\.(\d{4})", s)
    return "%s-%02d-%02d" % (m.group(3), int(m.group(2)), int(m.group(1))) if m else ""


def _zahl(v, std=None):
    try:
        return float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        return std


def umwandeln(x):
    if not isinstance(x, dict) or x.get("app") != "BMA Prüfbuch" or not isinstance(x.get("daten"), dict):
        raise ImportFehler("Das ist keine Datensicherung des BMA Prüfbuchs.")
    roh = {}
    for k, t in x["daten"].items():
        try:
            roh[k] = json.loads(t) if isinstance(t, str) else t
        except ValueError:
            raise ImportFehler("Die Sicherung ist beschädigt (Eintrag %s)." % k)
    R, F = [], []
    bericht = {"anzahl": {}, "hinweise": []}

    def neu(art, rid, d):
        R.append({"id": rid, "art": art, "d": d})
        bericht["anzahl"][art] = bericht["anzahl"].get(art, 0) + 1

    mg3 = roh.get("bma-mg3") or roh.get("bma-mg2-2026") or {}
    netz = roh.get("bma-netz") or {}
    steuer = roh.get("bma-steuer") or {}
    zentr = roh.get("bma-zentrale") or {}
    seitend = roh.get("bma-seitendaten") or {}
    uegeraete = roh.get("bma-ue") or {}
    aid_map = {}

    zusatz = roh.get("bma-zusatz") or {}
    # Quartalsstände je Jahr (Datum = durchgeführt, „-“ = nicht erforderlich)
    stand = {}
    for k, v in roh.items():
        m = re.match(r"^bma-q3-(\d{4})$", k)
        if m and isinstance(v, dict):
            for aid, l in v.items():
                stand.setdefault(aid, {})[m.group(1)] = [_txt(s) for s in (l or [])][:4]
    notizen_melder = []

    for kunde in roh.get("bma-stamm") or []:
        kid = _id("k", kunde.get("nr") or kunde.get("name"))
        plz, ort = _ort(kunde.get("ort"))
        neu("kunde", kid, {"name": _txt(kunde.get("name")), "nr": _txt(kunde.get("nr")), "strasse": _txt(kunde.get("strasse")),
                           "plz": plz, "ort": ort, "techniker": _txt(kunde.get("techniker")), "eigen": kunde.get("eigen") or {}})
        for o in kunde.get("objekte") or []:
            oid = _id("o", o.get("id"))
            plz, ort = _ort(o.get("ort"))
            kontakte = [{"name": _txt(c.get("name")), "telefon": _txt(c.get("telefon")), "email": _txt(c.get("email")),
                         "haupt": bool(c.get("haupt"))} for c in (o.get("kontakte") or []) if isinstance(c, dict)]
            neu("objekt", oid, {"kunde": kid, "name": _txt(o.get("name")), "strasse": _txt(o.get("strasse")), "plz": plz, "ort": ort,
                                "zone": _txt(o.get("zone")), "kontakte": kontakte, "eigen": o.get("eigen") or {}})
            for a in o.get("anlagen") or []:
                alt = a.get("id")
                aid = _id("a", alt)
                aid_map[alt] = aid
                if a.get("ehemalig"):
                    bericht["hinweise"].append("Ehemalige Anlage übernommen: %s" % _txt(a.get("bez")))
                soll = a.get("soll") or (a.get("verlauf") or [{}])[-1].get("soll") or [True, True, True, True]
                z = zentr.get(alt)
                zl = z if isinstance(z, list) else ([z] if isinstance(z, dict) else [])
                z0 = zl[0] if zl else {}
                gruppen, marken = [], {}
                ema = (a.get("typ") or "BMA") == "EMA"
                for g in mg3.get(alt) or []:
                    nrs = g.get("nr") if isinstance(g.get("nr"), list) else list(range(1, int(g.get("n") or 0) + 1))
                    t = dict(g.get("tausch") or {})
                    for f in ("ring", "art", "melder", "einbau", "frist"):
                        if g.get(f) not in (None, ""):
                            t[f] = g[f]
                    hand = g.get("typ") == "Handfeuermelder"
                    art = "" if ema else ("DKM" if hand else ART.get(t.get("art") or "", ""))
                    einzeln = g.get("einzeln") or {}
                    melder = []
                    for n in nrs:
                        try:
                            n = int(n)
                        except (TypeError, ValueError):
                            continue
                        e = einzeln.get(str(n)) or {}
                        m = {"nr": n}
                        if isinstance(e, dict):
                            if ema:
                                for f in ("atyp", "mtyp", "text", "ort", "bereich"):
                                    if e.get(f):
                                        m[f] = _txt(e[f])
                            else:
                                if e.get("art") and not hand:
                                    m["art"] = ART.get(e["art"], e["art"])
                                if e.get("text"):
                                    m["ort"] = _txt(e["text"])
                                if e.get("lage") in ("zd", "db"):
                                    m["lage"] = e["lage"]
                                if e.get("einbau"):
                                    m["alter"] = _txt(e["einbau"])
                        melder.append(m)
                    try:
                        mgn = int(g.get("mg") or 0)
                    except (TypeError, ValueError):
                        continue
                    for jahr, dj in (g.get("j") or {}).items():          # Prüfmarken des Jahres (1–4 = Quartal)
                        for i, q in enumerate((dj or {}).get("m") or []):
                            if str(q) in ("1", "2", "3", "4"):
                                marken.setdefault(str(jahr), {})["%d/%d" % (mgn, i + 1)] = int(q)
                        for e in (dj or {}).get("e") or []:              # Bemerkungen an Meldern
                            if isinstance(e, dict) and e.get("text") and e.get("art") != "Mangel":
                                notizen_melder.append((alt, "MG %d / Melder %s: %s" % (mgn, int(e.get("k") or 0) + 1, _txt(e["text"])), str(jahr)))
                    gruppen.append({"id": "g%d" % mgn, "mg": mgn, "typ": "hand" if hand else "auto", "art": art,
                                    "text": _txt(g.get("text")), "ring": _txt(t.get("ring")), "alter": _txt(t.get("einbau")),
                                    "modell": _txt(t.get("melder")), "frist": _txt(t.get("frist")), "melder": melder})
                netzteile = []
                for i, n in enumerate(netz.get(alt) or []):
                    nn = {k: n.get(k) for k in ("ort", "akku", "ah", "anz", "ub", "bf", "ul", "ua", "ir", "ia", "din", "temp", "sich", "bem", "einbau")
                          if n.get(k) not in (None, "")}
                    nn["id"] = _txt(n.get("id")) or "n%d" % (i + 1)
                    netzteile.append(nn)
                steuerl = []
                for i, s in enumerate(steuer.get(alt) or []):
                    steuerl.append({"id": _txt(s.get("id")) or "s%d" % (i + 1), "gruppe": _txt(s.get("gruppe")), "art": _txt(s.get("art")),
                                    "durch": _txt(s.get("durch")), "anschluss": _txt(s.get("anschluss")), "kontakt": _txt(s.get("kontakt")),
                                    "bem": _txt(s.get("bem"))})
                st = dict(stand.get(alt) or {})
                if "2026" not in st and isinstance(a.get("q"), list):     # Stand 2026 stand früher direkt an der Anlage
                    st["2026"] = [_txt(x) for x in a["q"]][:4]
                d = {"objekt": oid, "kunde": kid, "typ": a.get("typ") or "BMA", "bez": _txt(a.get("bez")), "vertrag": _txt(a.get("vertrag")),
                     "zeit": _zahl(a.get("zeit")), "soll": [bool(s) for s in soll][:4], "techniker": _txt(a.get("techniker")),
                     "hersteller": _txt(z0.get("hersteller")), "modell": _txt(z0.get("typ")), "standort": _txt(z0.get("ort")),
                     "zbem": _txt(z0.get("bem")), "gruppen": gruppen, "netz": netzteile, "steuer": steuerl,
                     "seiten": {k: v for k, v in (seitend.get(alt) or {}).items() if not isinstance(v, list)},
                     "geraete": {k: [dict(r, id=_txt(r.get("id")) or "r%d" % i) for i, r in enumerate(v) if isinstance(r, dict)] for k, v in (seitend.get(alt) or {}).items() if isinstance(v, list)},
                     "stand": st, "marken": marken, "eigen": a.get("eigen") or {}}
                zu = zusatz.get(alt) or {}
                if zu.get("schnittstelle"):
                    d["schnittstelle"] = _txt(zu["schnittstelle"])
                if zu.get("standorte"):
                    d["bedienfelder"] = _txt(zu["standorte"])
                if isinstance(z0.get("ue"), bool):
                    d["ue"] = z0["ue"]
                if isinstance(z0.get("notstrom"), bool):
                    d["notstrom"] = z0["notstrom"]
                if uegeraete.get(alt):
                    d["uegeraete"] = uegeraete[alt]
                if a.get("ehemalig"):
                    d["ehemalig"] = True
                neu("anlage", aid, d)

    def anl(alt):
        return aid_map.get(alt) or (_id("a", alt) if alt else "")

    kat = _katalog_namen()
    vorlagen = roh.get("bma-vorlagen") or {}
    typ_von = {k.get("id"): k.get("typ") or "BMA" for kd in roh.get("bma-stamm") or [] for o in kd.get("objekte") or [] for k in o.get("anlagen") or []}
    fotos = x.get("fotos") or {}
    dateien = x.get("dateien") or {}

    def datei(fid, anlage, bezug, name=None, kat="Foto"):
        if fid in fotos:
            v = fotos[fid]
            m = re.match(r"^data:image/(\w+);base64,(.*)$", v or "", re.S)
            if not m:
                return None
            endung = "jpg" if m.group(1) in ("jpeg", "jpg") else m.group(1)
            inhalt = base64.b64decode(m.group(2))
        elif fid in dateien:
            inhalt = base64.b64decode(dateien[fid])
            endung = (name or "").rsplit(".", 1)[-1].lower() if name and "." in name else "bin"
            kat = "Sonstiges" if kat == "Foto" and endung not in ("jpg", "jpeg", "png", "gif", "webp") else kat
        else:
            return None
        nid = _id("f", fid)
        F.append({"id": nid, "anlage": anlage, "name": name or ("%s.%s" % (fid, endung)), "endung": endung, "kat": kat,
                  "bezug": bezug, "inhalt": inhalt})
        return nid

    for m in roh.get("bma-maengel") or []:
        mid = _id("m", m.get("id"))
        a = anl(m.get("anlage"))
        b = m.get("behoben") or None
        bezug = {"typ": "frei"}
        try:
            mg = int(m.get("mg") or 0)
        except (TypeError, ValueError):
            mg = 0
        if mg > 0:
            bezug = {"typ": "melder", "mg": mg, "nr": int(m.get("k") or 0) + 1}       # k zählt ab 0
        elif m.get("manuell") or m.get("punkt") not in (None, ""):
            # Prüfpunkt wiederfinden: Name aus der Vorlage der Sicherung, sonst aus dem Mängeltext („Name: Ergebnis“)
            typ = typ_von.get(m.get("anlage"), "BMA")
            name = ""
            try:
                name = (vorlagen.get(typ) or {}).get("namen", [])[int(m.get("punkt"))]
            except (TypeError, ValueError, IndexError):
                pass
            name = name or _txt(m.get("text")).rsplit(": ", 1)[0]
            pid = kat.get(typ, {}).get(name.strip().lower())
            bezug = {"typ": "punkt", "label": "Prüfpunkt", "alt": m.get("punkt")}
            if pid:
                bezug["id"] = pid
        elif m.get("tauschmg"):
            bezug = {"typ": "tausch", "mg": m.get("tauschmg"), "id": "mg%s" % m.get("tauschmg"), "label": "MG %s" % m.get("tauschmg")}
        elif m.get("steuerung"):
            bezug = {"typ": "steuer", "id": _txt(m.get("steuerung")), "label": "Steuergruppe"}
        elif m.get("netz"):
            bezug = {"typ": "netz", "id": _txt(m.get("netz")), "label": "Netzteil"}
        elif m.get("akku"):
            bezug = {"typ": "akku", "id": _txt(m.get("akku")), "label": "Netzteil"}
        elif m.get("liste"):
            bezug = {"typ": "geraet", "label": _txt(m.get("listeort")) or "Eintrag"}
        elif m.get("ibn"):
            bezug = {"typ": "frei", "label": _txt(m.get("ibnort")) or "Inbetriebnahme"}
        fl = [i for i in (datei(f, a, "mangel:" + mid) for f in (m.get("fotos") or [])) if i]
        fl += [i for i in (datei(f["id"], a, "mangel:" + mid, f.get("name"), "Sonstiges") for f in (m.get("dateien") or []) if isinstance(f, dict)) if i]
        neu("mangel", mid, {"anlage": a, "datum": _datum(m.get("datum")), "text": _txt(m.get("text")), "von": _txt(m.get("von") or m.get("ersteller")),
                            "bezug": bezug, "art": _txt(m.get("status") or m.get("art")) or "Defekt", "status": "behoben" if b else "offen",
                            "behoben": {"datum": _datum(b.get("datum")), "von": _txt(b.get("von")), "bem": _txt(b.get("bem"))} if b else None,
                            "fotos": fl, "importiert": True})

    for i, p in enumerate(roh.get("bma3") or []):
        pid = _id("p", p.get("id") or "%s-%s-%s-%d" % (p.get("anlage"), p.get("jahr"), p.get("quartal"), i))
        kopf = p.get("kopf") or {}
        art = _txt(p.get("art") or kopf.get("art") or "Wartung")
        neu("pruefung", pid, {"anlage": anl(p.get("anlage")), "art": art, "jahr": int(p.get("jahr") or 0) or None,
                              "quartal": int(p.get("quartal") or 0) or None, "datum": _datum(p.get("datum")), "tage": p.get("tage") or [],
                              "techniker": _txt(p.get("kuerzel") or kopf.get("kuerzel") or p.get("techniker")), "status": "abgeschlossen",
                              "abgeschlossen": _datum(p.get("datum")), "importiert": True, "storno": p.get("storno") or None,
                              "alt": {k: v for k, v in p.items() if k not in ("anlage",)}})

    for t in roh.get("bma-termine") or []:
        neu("termin", _id("t", t.get("id")), {"anlage": anl(t.get("anlage")), "datum": _datum(t.get("datum")), "bis": _datum(t.get("bis")),
                                               "zeit": _txt(t.get("von")), "titel": _txt(t.get("titel")), "art": _txt(t.get("titel")) or "Termin",
                                               "techniker": _txt(t.get("techniker")),
                                               "notiz": " · ".join(x for x in (_txt(t.get("ort")), _txt(t.get("notiz"))) if x)})
    for k, v in roh.items():
        m = re.match(r"^bma-plan-(\d{4})$", k)
        if not (m and isinstance(v, dict)):
            continue
        for alt, l in v.items():
            for q, s in enumerate(l or []):
                if s and s != "-":
                    neu("termin", _id("t", "plan-%s-%s-%d" % (m.group(1), alt, q)),
                        {"anlage": anl(alt), "jahr": int(m.group(1)), "quartal": q + 1, "datum": _datum(s), "art": "Wartung",
                         "titel": "Wartung Q%d" % (q + 1), "notiz": "" if _datum(s) else _txt(s)})

    for a in roh.get("bma-auftraege") or []:
        neu("auftrag", _id("au", a.get("id")), {"anlage": anl(a.get("anlage")), "titel": _txt(a.get("titel") or a.get("text"))[:120],
                                                 "text": _txt(a.get("text")), "status": _txt(a.get("status")), "datum": _datum(a.get("datum")),
                                                 "von": _txt(a.get("von")), "alt": a})
    for art, key in (("Bemerkung", "bma-bemerkungen"), ("Notiz", "bma-notizen")):
        for b in roh.get(key) or []:
            neu("notiz", _id("n", b.get("id")), {"anlage": anl(b.get("anlage")), "art": art, "text": _txt(b.get("text")),
                                                  "datum": _datum(b.get("datum")), "von": _txt(b.get("von"))})

    for i, (alt, text, jahr) in enumerate(notizen_melder):
        neu("notiz", _id("n", "mb-%s-%d" % (alt, i)), {"anlage": anl(alt), "art": "Bemerkung", "text": text, "datum": "%s-01-01" % jahr, "von": ""})

    if isinstance(roh.get("bma-listen"), dict):
        neu("einstellung", "listen", {k: v for k, v in roh["bma-listen"].items() if not k.startswith("_")})

    ben = roh.get("bma-benutzer") or []
    if ben:
        bericht["hinweise"].append("Benutzer des Prüfbuchs bitte unter Einstellungen › Benutzer neu anlegen (Passwörter lassen sich nicht übernehmen): "
                                   + ", ".join("%s (%s)" % (_txt(b.get("name")), _txt(b.get("rolle"))) for b in ben[:40]))
    if roh.get("bma-ibn"):
        bericht["hinweise"].append("%d Inbetriebnahmeprotokolle sind im alten Format gespeichert und wurden als Protokolle übernommen." % len(roh["bma-ibn"]))
        for p in roh["bma-ibn"]:
            neu("pruefung", _id("ib", p.get("id")), {"anlage": anl(p.get("anlage")), "art": "Inbetriebnahme", "status": "abgeschlossen"
                                                      if p.get("stand") == "fertig" else "entwurf-alt", "datum": _datum((p.get("kopf") or {}).get("datum")),
                                                      "importiert": True, "alt": p})
    bericht["anzahl"]["dateien"] = len(F)
    return R, F, bericht
