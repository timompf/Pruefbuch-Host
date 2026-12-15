"""Stammdaten (seit 1.8.0, Spec Teil A) – dieselben Regeln wie web/js/stamm.js.
Kunde ↔ Objekt n:m: am Objekt je Kunde ein Feld kr_<kennung> = {kunde, rolle, protokolle} (None = gelöst).
anlage.kunde = Vertragskunde, auftrag.kunde = optionaler Auftragskunde."""
import re

ROLLEN = ["Eigentümer", "Betreiber", "Hausverwaltung", "Mieter", "Sonstiges"]
PROTOKOLL_VORGABE = ["Betreiber", "Hausverwaltung"]


def feldname(kid):
    return "kr_" + re.sub(r"[^A-Za-z0-9_]", "_", str(kid))[:37]


def verbindung(kid, rolle="Betreiber", protokolle=None):
    r = (str(rolle or "").strip()[:60]) or "Sonstiges"
    return {feldname(kid): {"kunde": str(kid), "rolle": r, "protokolle": (r in PROTOKOLL_VORGABE) if protokolle is None else bool(protokolle)}}


def kunden_des_objekts(o):
    """[(kunde, rolle, protokolle)]; Altdaten ohne kr_-Felder: o.kunde als Betreiber."""
    if not isinstance(o, dict):
        return []
    hat = any(k.startswith("kr_") for k in o)
    if not hat and o.get("kunde"):
        return [(str(o["kunde"]), "Betreiber", True)]
    out = []
    for k, v in o.items():
        if k.startswith("kr_") and isinstance(v, dict) and v.get("kunde"):
            out.append((str(v["kunde"]), str(v.get("rolle") or "Sonstiges"), bool(v.get("protokolle"))))
    rang = lambda r: ROLLEN.index(r) if r in ROLLEN else len(ROLLEN)
    return sorted(out, key=lambda x: (rang(x[1]), x[0]))


def objekt_umstellen(o):
    if not isinstance(o, dict) or not o.get("kunde"):
        return None
    rest = {k: v for k, v in o.items() if k != "kunde"}
    vorhanden = any(x[0] == o["kunde"] for x in kunden_des_objekts(rest))
    return dict({} if vorhanden else verbindung(o["kunde"], "Betreiber", True), kunde=None)


def anlage_umstellen(a, o):
    if not isinstance(a, dict) or a.get("kunde") or not isinstance(o, dict) or not o.get("kunde"):
        return None
    return {"kunde": o["kunde"]}


def auftrag_umstellen(au):
    t = au.get("ansprechpartner") if isinstance(au, dict) else None
    t = t.strip() if isinstance(t, str) else ""
    if not t:
        return None
    alt = au.get("kontakte") if isinstance(au.get("kontakte"), list) else []
    return {"kontakte": [{"name": t, "funktion": "", "daten": [], "quelle": ""}] + alt, "ansprechpartner": None}


def kontakt_mails(kontakte):
    """E-Mail-Adressen aus Ansprechpartnern (Felder email oder daten[{art, wert}])."""
    out = []
    for k in kontakte or []:
        if not isinstance(k, dict):
            continue
        name = str(k.get("name") or " ".join(x for x in (k.get("vorname"), k.get("nachname")) if x) or "")
        mails = [k.get("email")] + [x.get("wert") for x in (k.get("daten") or []) if isinstance(x, dict) and "mail" in str(x.get("art") or "").lower()]
        for m in mails:
            if m:
                out.append({"email": str(m), "name": name, "haupt": bool(k.get("haupt"))})
    return out


# Leerraum wie \s in JavaScript (web/js/personen.js), nicht wie str.split() in Python (das trennt zusätzlich an \x1c–\x1f)
_JS_LEER = re.compile("[\t\n\v\f\r    -     　﻿]+")


def schluessel(name):
    """Vergleichsschlüssel eines Technikernamens – dieselben Regeln wie `schluessel` in web/js/personen.js (Technikerverwaltung, Spec B):
    klein, ä→ae, ö→oe, ü→ue, ß→ss, Wörter sortiert (nach UTF-16-Codeeinheiten wie Array.sort in JS), einfache Leerzeichen."""
    s = str("" if name is None else name).lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    return " ".join(sorted((w for w in _JS_LEER.split(s) if w), key=lambda w: w.encode("utf-16-be")))
