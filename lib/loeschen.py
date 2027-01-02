"""Löschen im laufenden Auftrag (30.12.2026): wer darf was, was fehlt danach zum Abschluss. Rein, ohne Zugriff auf Datenbank oder Server.
Gleiche Regeln in web/js/loeschregeln.js (tests/loeschregeln_test.mjs vergleicht beide)."""
import re

PAPIERKORB_TAGE = [7, 14, 30, 60, 90, 180]
PROTOKOLL_ARTEN = ("ibnprotokoll", "schallmessung", "uebergabe", "unterweisung", "abnahme", "maengelbericht", "pruefprotokoll")
BEZUG = re.compile(r"^(auftrag|vorgang|dokument|mangel|plan|lieferschein):(.+)$")


def ort_von(x, hol):
    """Auftrag und Vorgang, zu denen eine Datei (bezug „art:id“) oder ein Datensatz gehört → (auftrag, vorgang), je dict mit id oder None."""
    if x.get("bezug"):
        m = BEZUG.match(str(x["bezug"]))
        r = hol(m.group(2)) if m else None
        if not r:
            return None, None
        if m.group(1) == "auftrag":
            return r, None
        if m.group(1) != "vorgang":
            return ort_von(dict(r, bezug=""), hol)
        return (hol(r["auftrag"]) if r.get("auftrag") else None), r
    v = hol(x.get("vorgang") or x.get("pruefung") or "") or None
    return hol((v or {}).get("auftrag") or x.get("auftrag") or "") or None, v      # der Vorgang zählt zuerst: Er lässt sich später einem anderen Auftrag zuordnen


def stand(ort, fertig, phasen=lambda i: []):
    """'laufend' | 'zu' | '' (gehört zu keinem Auftrag). Interne Aufträge und Vorgänge ohne Auftrag: es zählt der Vorgang."""
    au, v = ort
    if au and (not au.get("intern") or fertig(au)):
        return "zu" if fertig(au) else "laufend"
    if v:
        return "zu" if v.get("status") == "abgeschlossen" else "laufend"
    if not au:
        return ""
    P = phasen(au["id"])
    return "zu" if P and all(p.get("status") == "abgeschlossen" for p in P) else "laufend"


def urteil(stand="", stufe=0, recht="keine", eigen=False, pl=False, alt=False, antrag=False):
    """Was darf das Konto? 'loeschen' | 'antrag' | 'zu' | '' – Bedeutung der Angaben wie in web/js/loeschregeln.js."""
    if stand == "zu":
        return "zu"
    if stufe < 1:
        return ""
    if not stand:
        return "loeschen" if alt else ""
    if recht == "alle" or pl or (eigen and (recht == "eigene" or antrag)):
        return "loeschen"
    return "antrag" if recht == "eigene" else ""


def schritt_von(d):
    return d.get("vorgang") or d.get("pruefung") or ""


def fehlende_protokolle(auftrag, dokumente):
    """Gelöschte Protokolle (Felder dw_<id> am Auftrag), für die im selben Schritt noch kein neues fertiges da ist."""
    M = {}
    for k, v in (auftrag or {}).items():
        if k.startswith("dw_") and isinstance(v, dict) and v.get("art"):
            M[(v["art"], v.get("schritt") or "")] = dict(v, id=k[3:])
    for d in dokumente:
        if d.get("fertig") and not d.get("weg"):
            M.pop((d.get("art"), schritt_von(d)), None)
    return list(M.values())
