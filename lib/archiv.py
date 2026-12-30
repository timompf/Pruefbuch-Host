"""Archiv für Gelöschtes (30.12.2026): Klassen, Aufbewahrungsfristen, was zusammengehört. Rein, ohne Zugriff auf Datenbank oder Server.
Entwurf und Rechtsgrundlagen: docs/superpowers/specs/2026-12-30-archiv-endgueltig-loeschen-design.md. Eine Frist hat die Form „8j“ (Jahre) oder „90t“ (Tage)."""
import datetime
import re

# Klasse → Name, wählbare Fristen (die erste ist die kürzeste zulässige), Vorgabe, Feld in den Vorgaben, Erklärung
KLASSEN = {
    "protokoll": {"name": "Protokolle und Prüfnachweise", "werte": ["10j", "15j", "30j"], "std": "10j", "feld": "archivProtokoll", "grund": "Empfehlung, deckt Gewährleistung und Haftung ab"},
    "beleg": {"name": "Lieferscheine, Stunden, Material", "werte": ["8j", "10j"], "std": "8j", "feld": "archivBeleg", "grund": "Vorgeschrieben für Buchungsbelege: 8 Jahre"},
    "auftrag": {"name": "Aufträge und Schriftverkehr", "werte": ["6j", "8j", "10j"], "std": "6j", "feld": "archivAuftrag", "grund": "Vorgeschrieben für Geschäftsbriefe: 6 Jahre. Gilt auch für Angebote, Verträge und den Nachweis gesendeter Mails"},
    "andere": {"name": "Alles andere, auch Fotos", "werte": ["90t", "1j", "2j", "3j"], "std": "1j", "feld": "archivAndere", "grund": "Keine Vorschrift. Zählt ab dem Löschtag"},
}
WARTEN = [1, 7, 30, 90]             # Tage zwischen Bestätigung und Löschen; 1 = nächste Nacht
WARTEN_STD = 30
KONFLIKT_TAGE = 90                  # erledigte Konflikte
GRUENDE = ["Löschung verlangt (Datenschutz)", "Versehentlich erfasst", "Doppelt vorhanden"]
STAMM = ("anlage", "objekt", "kunde")
NIE = ("einstellung", "eigennotiz")      # kommen nicht ins Archiv
ART_NAMEN = {"kunde": "Kunde", "objekt": "Objekt", "anlage": "Anlage", "termin": "Termin", "terminserie": "Terminserie", "auftrag": "Auftrag", "notiz": "Notiz", "pruefung": "Prüfung", "mangel": "Mangel",
             "einsatz": "Einsatz", "ereignisse": "Ereignisspeicher", "wiki": "Wiki-Artikel", "wikivorschlag": "Wiki-Vorschlag", "klaerung": "Klärungsfall", "buchung": "Buchung",
             "lieferschein": "Lieferschein", "plan": "Plan", "marker": "Markierung im Plan", "messpunkt": "Messpunkt", "dokument": "Dokument", "aufgabe": "Aufgabe",
             "stammvorschlag": "Änderungsvorschlag", "loeschantrag": "Löschantrag", "notdienst": "Notdienst", "notdiensttausch": "Notdiensttausch", "person": "Techniker", "datei": "Datei", "mail": "Nachweis gesendeter Mails"}
KAT_KLASSE = {"Protokoll": "protokoll", "Prüfbericht": "protokoll", "Unterschrift": "protokoll", "Lieferschein": "beleg", "Angebot": "auftrag", "Vertrag": "auftrag"}
TAG = re.compile(r"^\d{4}-\d\d-\d\d")


def klasse(art, x):
    """Klasse der Aufbewahrung. art „datei“: x = Zeile aus dateien; art „mail“: Nachweis; sonst der Inhalt des Datensatzes."""
    if art == "datei":
        return KAT_KLASSE.get(x.get("kat"), "andere")
    if art in ("buchung", "lieferschein"):
        return "beleg"
    if art in ("auftrag", "mail"):
        return "auftrag"
    if art == "mangel" or art in ("pruefung", "einsatz") and x.get("status") in ("abgeschlossen", "abgebrochen", "storniert") or art == "dokument" and x.get("fertig"):
        return "protokoll"
    return "andere"


def datum(s):
    try:
        return datetime.date.fromisoformat(str(s or "")[:10]) if TAG.match(str(s or "")) else None
    except ValueError:
        return None


def vorgang_tag(x, geloescht):
    """Tag des Vorgangs: das späteste Datum im Eintrag, höchstens der Löschtag (Fristen und Wiedervorlagen liegen in der Zukunft). Im Zweifel länger aufbewahren."""
    g = datum(geloescht) or datetime.date.today()
    T = [t for t in map(datum, (v for v in x.values() if isinstance(v, str))) if t and t <= g]
    return max(T) if T else g


def frist(kl, vorgaben=None, mindest=0):
    """Eingestellte Frist der Klasse; ein ungültiger Wert gilt als Vorgabe. mindest (Jahre, aufbewahrung_jahre) verlängert die der Protokolle."""
    k = KLASSEN[kl]
    w = (vorgaben or {}).get(k["feld"])
    w = w if w in k["werte"] else k["std"]
    return "%dj" % max(int(w[:-1]), int(mindest or 0)) if kl == "protokoll" else w


def frist_text(w):
    n = int(w[:-1])
    return "%d Tage" % n if w[-1] == "t" else "1 Jahr" if n == 1 else "%d Jahre" % n


def plus_jahre(t, n):
    try:
        return t.replace(year=t.year + n)
    except ValueError:
        return t.replace(year=t.year + n, day=28)


def bis(kl, vorgang, geloescht, w):
    """Letzter Tag der Aufbewahrung. Gesetzliche Fristen laufen ab dem Ende des Jahres; „andere“ ab dem Löschtag."""
    n = int(w[:-1])
    v, g = datum(vorgang), datum(geloescht) or datetime.date.today()
    if kl != "andere":
        return datetime.date((v or g).year + n, 12, 31)
    return g + datetime.timedelta(days=n) if w[-1] == "t" else plus_jahre(g, n)


def titel(art, x):
    for k in ("name", "titel", "bez", "betreff", "nummer", "anr", "text", "beschreibung", "art"):
        if isinstance(x.get(k), str) and x[k].strip():
            return x[k].strip()[:200]
    return ART_NAMEN.get(art, "Eintrag")


def verweise(d, anlage=None):
    """Kennungen von Kunde, Objekt und Anlage, die ein Eintrag nennt."""
    V = {anlage, d.get("anlage"), d.get("objekt"), d.get("kunde")}
    V |= {v.get("kunde") for k, v in d.items() if k.startswith("kr_") and isinstance(v, dict)}
    if isinstance(d.get("anlagen"), list):
        V |= {x for x in d["anlagen"] if isinstance(x, str)}
    return {x for x in V if isinstance(x, str) and x}      # kr_<Kunde> = {kunde, rolle, protokolle}, der Feldname ist bei langen Kennungen gekürzt


def faellige(zeilen, gehalten, heute):
    """Schlüssel der Zeilen, deren Aufbewahrung vorbei ist. zeilen: [{k, id, art, bis, sperre, verweise}]; gehalten: Kennungen, auf die Lebendes verweist.
    Kunde, Objekt und Anlage warten, bis alles dazu fällig ist – geprüft in der Reihenfolge Anlage, Objekt, Kunde."""
    F = {z["k"] for z in zeilen if z["bis"] < heute and not z["sperre"]}
    for art in STAMM:
        halt = set(gehalten)
        for z in zeilen:
            if z["k"] not in F:
                halt |= z["verweise"] - {z["id"]}
        F -= {z["k"] for z in zeilen if z["art"] == art and z["id"] in halt}
    return F
