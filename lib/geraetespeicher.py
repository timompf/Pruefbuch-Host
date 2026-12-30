"""Speicher auf einem Gerät (30.12.2026): welche Dateien sich vom Gerät entfernen lassen. Rein, ohne Zugriff auf Datenbank oder Server.
Entfernt wird nur die Kopie auf dem Gerät; am Server bleibt die Datei, Öffnen lädt sie wieder."""

TAGE = [7, 14, 30, 90, 0]          # Frist seit dem letzten Laden oder Öffnen; 0 = nie
VORGABE = {"app": 30, "laptop": 0}
UNSICHER = ("lokal", "abgelehnt", "partner")      # hub_datei.fp: nicht am Server angekommen bzw. noch über den Partner unterwegs


def tage_ok(t):
    return isinstance(t, int) and not isinstance(t, bool) and t in TAGE


def regel(app, geraet=None, konto=None, vorgaben=None):
    """Wirksame Regel {tage, laufend, quelle}: Gerät vor Konto vor Vorgabe des Administrators vor Auslieferung."""
    for quelle, r in (("geraet", geraet), ("konto", konto)):
        if isinstance(r, dict) and tage_ok(r.get("tage")):
            return {"tage": r["tage"], "laufend": r.get("laufend") is not False, "quelle": quelle}
    v = vorgaben or {}
    t = v.get("speicherApp" if app else "speicherLaptop")
    return {"tage": t if tage_ok(t) else VORGABE["app" if app else "laptop"], "laufend": v.get("speicherLaufend") is not False, "quelle": "vorgabe"}


def entfernbar(r, host, fp):
    """Liegt genau diese Datei sicher am Server? r = Zeile am Gerät, host = Zeile der Liste des Servers (None = fehlt dort), fp = hub_datei."""
    if not host or host.get("weg") or r["weg"] or not fp or fp in UNSICHER:
        return False
    if (r["anlage"] or "") == "vorlagen" or str(r["bezug"] or "").startswith("vorlage:"):
        return False
    return bool(r["sha"]) and r["sha"] == host.get("sha")


def abgelaufen(genutzt, jetzt, tage):
    return jetzt - float(genutzt or 0) >= tage * 86400
