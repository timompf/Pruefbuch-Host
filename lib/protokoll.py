"""Serverprotokoll (30.12.2026): Bereiche, vorher/nachher, Fristen, Suche und Ausgabe über der Tabelle „verlauf“.
Entwurf: docs/superpowers/specs/2026-12-30-serverprotokoll-design.md. Ohne Bezug zu server.py; der Aufrufer gibt die Datenbank mit.
Nie hineinschreiben: Passwörter, Schlüssel, Codes."""
import datetime
import json
import re
import threading

BEREICHE = {"anmeldung": "Anmeldung", "konten": "Konten & Rechte", "geraete": "Geräte", "einstellungen": "Einstellungen", "import": "Import & Löschen", "server": "Server"}
FRISTEN = {"anmeldung": (30, 60, 90, 180, 365), "verwaltung": (365, 730, 1095, 1825)}      # Tage; „verwaltung“ = alle übrigen Bereiche
STANDARD = {"anmeldung": 90, "verwaltung": 730}
FEHLVERSUCH = "Anmeldung fehlgeschlagen"
# Bereich aus dem Text: für Einträge früherer Versionen und Aufrufe ohne Bereich; das erste passende Muster gilt
MUSTER = [("anmeldung", r"Anmeldung|Abmeldung|Gerätedaten geöffnet|Kopplungscode ungültig"),
          ("konten", r"Benutzer|Passwort|Startpasswort|Registrierung|Einrichtung|Rolle|Rechte|Vorgaben der Rolle"),
          ("import", r"Datei |Klärungsfall|Servicebuch-Export|Abgleichsdatei|Endgültig|Aus dem Papierkorb|Lösch|Archiv|Import|Kundenliste|Anlagendaten|(Kunde|Objekt|Anlage|Prüfung|Techniker)"),
          ("geraete", r"Gerät|Eigenes Gerät|Kopplung|Umbinden|Fernlöschung|Bluetooth|Partner|App |Mit Laptop|Lokale Datenbank"),
          ("einstellungen", r"Einstellung|Aufbewahrung|E-Mail-Zugang|Allgemeines Mail-Postfach")]
SPALTEN = (("bereich", "TEXT"), ("adresse", "TEXT"), ("aend", "TEXT"), ("anzahl", "INTEGER"), ("bis", "TEXT"))


def bereich_von(aktion):
    return next((b for b, m in MUSTER if re.match(m, aktion or "")), "server")


def frist_ok(art, tage):
    return isinstance(tage, int) and not isinstance(tage, bool) and tage in FRISTEN.get(art, ())


def _rein(t, n):
    return re.sub(r"[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]+", " ", "" if t is None else str(t)).strip()[:n]


# ---------------------------------------------------------------- vorher/nachher
def wert(v):
    if v is None or v == "" or v == []:
        return "leer"
    if isinstance(v, bool):
        return "ja" if v else "nein"
    if isinstance(v, (int, float, str)):
        return _rein(v, 200)
    return "geändert"


def _listen(alt, neu, text):
    s = lambda x: json.dumps(x, ensure_ascii=False, sort_keys=True)
    a, n = {s(x): x for x in alt}, {s(x): x for x in neu}
    dazu, weg = [n[k] for k in n if k not in a], [a[k] for k in a if k not in n]
    if not dazu and not weg:
        return "Reihenfolge geändert"
    if len(dazu) + len(weg) <= 6 and all(isinstance(x, str) for x in dazu + weg):
        teile = [w + ", ".join(_rein(text(x), 60) for x in L) for w, L in (("dazu: ", dazu), ("weg: ", weg)) if L]
        return " · ".join(teile)
    return ", ".join("%d %s" % (len(L), w) for w, L in (("dazu", dazu), ("weg", weg)) if L)


def unterschied(alt, neu, namen=None, text=None):
    """Geänderte Felder als [[Bezeichnung, vorher, nachher], …]. Bei Listen steht im dritten Wert, was dazukam und wegfiel (lange Listen: Anzahl).
    namen: Feld → Bezeichnung; text(feld, eintrag): lesbarer Name eines Listeneintrags."""
    alt, neu, namen, aus = alt or {}, neu or {}, namen or {}, []
    for k in list(dict.fromkeys(list(alt) + list(neu))):
        a, n = alt.get(k), neu.get(k)
        if a == n or (a in (None, "", []) and n in (None, "", [])):
            continue
        name = namen.get(k, k)
        if isinstance(a, list) or isinstance(n, list):
            if (a is None or isinstance(a, list)) and (n is None or isinstance(n, list)):
                aus.append([name, "", _listen(a or [], n or [], (lambda x, k=k: text(k, x)) if text else str)])
            else:
                aus.append([name, wert(a), wert(n)])
        elif isinstance(a, dict) or isinstance(n, dict):
            aus.append([name, "", "geändert"])
        else:
            aus.append([name, "" if k not in alt else wert(a), wert(n)])
    return aus


# ---------------------------------------------------------------- Tabelle
def spalten(d):
    """Tabelle einer früheren Version erweitern; alte Einträge bekommen ihren Bereich."""
    da = {r[1] for r in d.execute("PRAGMA table_info(verlauf)")}
    for n, t in SPALTEN:
        if n not in da:
            d.execute("ALTER TABLE verlauf ADD COLUMN %s %s" % (n, t))
    d.execute("CREATE INDEX IF NOT EXISTS verlauf_bereich ON verlauf(bereich, zeit)")
    for r in d.execute("SELECT DISTINCT aktion FROM verlauf WHERE bereich IS NULL").fetchall():
        d.execute("UPDATE verlauf SET bereich=? WHERE bereich IS NULL AND aktion IS ?", (bereich_von(r[0]), r[0]))


def schreiben(d, zeit, wer, aktion, ziel="", bereich=None, adresse="", aend=None, anzahl=None):
    aend = [[_rein(x, 200) for x in z] for z in (aend or [])[:60]]
    return d.execute("INSERT INTO verlauf(zeit,wer,aktion,ziel,bereich,adresse,aend,anzahl) VALUES(?,?,?,?,?,?,?,?)",
                     (zeit, _rein(wer, 120), aktion, _rein(ziel, 300), bereich or bereich_von(aktion), adresse or None, json.dumps(aend, ensure_ascii=False) if aend else None, anzahl)).lastrowid


class Fehlversuche:
    """Fehlgeschlagene Anmeldungen: je eingetipptem Namen und Adresse ein Eintrag je 10 Minuten mit Anzahl. Damit das Protokoll begrenzt bleibt, fassen
    ab 20 Namen einer Adresse bzw. ab 200 Einträgen insgesamt (im selben Zeitraum) Sammeleinträge zusammen. Bestehende Konten (bekannt) werden dabei
    immer genannt; für sie fasst der Sammeleintrag nur die Adressen zusammen."""
    FENSTER, JE_ADRESSE, GESAMT = 600, 20, 200

    def __init__(self):
        self.offen, self.sperre = {}, threading.Lock()      # (Art, Name, Adresse) -> [Eintrag, Beginn]

    def melden(self, d, zeit, name, adresse, ziel="", art="", bekannt=False):
        jetzt = datetime.datetime.fromisoformat(zeit).timestamp()
        aktion = FEHLVERSUCH + (" (%s)" % art if art else "")
        name = _rein(name, 80) or "ohne Namen"
        with self.sperre:
            self.offen = {k: v for k, v in self.offen.items() if 0 <= jetzt - v[1] < self.FENSTER}
            key = (art, name.lower(), adresse)
            if bekannt and key not in self.offen and len(self.offen) >= self.GESAMT:
                key, adresse = (art, name.lower(), None), "verschiedene Adressen"
            elif not bekannt and key not in self.offen:
                if sum(1 for k in self.offen if k[2] == adresse) >= self.JE_ADRESSE:
                    key, name, ziel = (art, None, adresse), "verschiedene Namen", ""
                elif len(self.offen) >= self.GESAMT:
                    key, name, ziel, adresse = (art, None, None), "verschiedene Namen", "", "verschiedene Adressen"
            e = self.offen.get(key)
            if e and d.execute("UPDATE verlauf SET anzahl=anzahl+1, bis=? WHERE id=? AND wer=? AND aktion=?", (zeit, e[0], e[2], aktion)).rowcount:
                return
            self.offen[key] = [schreiben(d, zeit, name, aktion, ziel, "anmeldung", adresse, anzahl=1), jetzt, name]


def kuerzen(d, fristen, jetzt):
    grenze = lambda tage: (jetzt - datetime.timedelta(days=tage)).isoformat(timespec="seconds")
    d.execute("DELETE FROM verlauf WHERE bereich='anmeldung' AND zeit<?", (grenze(fristen["anmeldung"]),))
    d.execute("DELETE FROM verlauf WHERE bereich IS NOT 'anmeldung' AND zeit<?", (grenze(fristen["verwaltung"]),))


# ---------------------------------------------------------------- Einsicht und Ausgabe
ANZAHL_NAMEN = {"kunde": "Kunden", "objekt": "Objekte", "anlage": "Anlagen", "auftrag": "Aufträge", "einsatz": "Einsätze", "pruefung": "Prüfungen", "termin": "Termine",
                "mangel": "Mängel", "aufgabe": "Aufgaben", "notiz": "Notizen", "dokument": "Dokumente", "plan": "Pläne", "buchung": "Buchungen", "person": "Techniker", "einstellung": "Einstellungen"}


def anzahl_text(z):
    """{"kunde": 2, …} → „Kunden: 2, …“; Arten ohne Namen zusammen als „Weitere“."""
    aus = ["%s: %d" % (n, z[a]) for a, n in ANZAHL_NAMEN.items() if z.get(a)]
    rest = sum(v for a, v in z.items() if a not in ANZAHL_NAMEN)
    return ", ".join(aus + (["Weitere: %d" % rest] if rest else []))


def _ziel(t):
    """Ältere Einträge nennen die Anzahl je Datenart als Rohdaten."""
    if (t or "").startswith('{"'):
        try:
            z = json.loads(t)
            if z and all(isinstance(v, int) for v in z.values()):
                return anzahl_text(z)
        except ValueError:
            pass
    return t


def suchen(d, f, hoechstens):
    """f: {von, bis (Tage JJJJ-MM-TT), bereich, person, suche}; hoechstens 0 = alle. Neueste zuerst."""
    wo, w = [], []
    for sql, v in (("zeit>=?", f.get("von")), ("substr(zeit,1,10)<=?", f.get("bis")), ("bereich=?", f.get("bereich")), ("wer=?", f.get("person"))):
        if v:
            wo.append(sql); w.append(v)
    if f.get("suche"):
        d.create_function("enthaelt", 2, lambda t, s: 1 if s in (t or "").lower() else 0)
        wo.append("enthaelt(COALESCE(wer,'')||' '||COALESCE(aktion,'')||' '||COALESCE(ziel,'')||' '||COALESCE(adresse,'')||' '||COALESCE(aend,''),?)"); w.append(f["suche"].lower())
    wo = " WHERE " + " AND ".join(wo) if wo else ""
    rows = d.execute("SELECT id,zeit,wer,aktion,ziel,bereich,adresse,aend,anzahl,bis FROM verlauf%s ORDER BY id DESC%s" % (wo, " LIMIT %d" % hoechstens if hoechstens else ""), w).fetchall()
    return {"eintraege": [dict(r, ziel=_ziel(r["ziel"]), aend=json.loads(r["aend"]) if r["aend"] else []) for r in rows], "gesamt": d.execute("SELECT COUNT(*) FROM verlauf" + wo, w).fetchone()[0],
            "personen": sorted((r[0] for r in d.execute("SELECT DISTINCT wer FROM verlauf WHERE wer<>'' AND aktion NOT LIKE ? AND aktion<>'Kopplungscode ungültig'", (FEHLVERSUCH + "%",))), key=str.lower)}


def aend_text(aend):
    return "; ".join("%s: %s" % (n, "%s → %s" % (a, b) if a else b) for n, a, b in aend)


def csv_text(eintraege):
    """CSV für Tabellenprogramme (Semikolon, BOM). Jeder Wert steht in Anführungszeichen; was wie eine Formel beginnt, bekommt ein ' davor – auch nach
    einem Komma oder Semikolon im Wert, weil manche Programme dort trennen."""
    def feld(v):
        v = _rein(v, 5000)
        v = re.sub(r"""(^|[,;])(["'\s]*)([=+\-@])""", r"\1\2'\3", v)
        return '"%s"' % v.replace('"', '""') if v else ""
    zeit = lambda z: "%s.%s.%s %s" % (z[8:10], z[5:7], z[:4], z[11:19]) if z else ""
    aus = [["Zeit", "Bereich", "Person", "Ereignis", "Betrifft", "Änderungen", "Anzahl", "Zuletzt", "Adresse"]]
    aus += [[zeit(e["zeit"]), BEREICHE.get(e["bereich"], ""), e["wer"], e["aktion"], e["ziel"], aend_text(e["aend"]), e["anzahl"] or "", zeit(e["bis"]), e["adresse"] or ""] for e in eintraege]
    return "\ufeff" + ";".join(aus[0]) + "\r\n" + "".join(";".join(feld(x) for x in z) + "\r\n" for z in aus[1:])
