"""Notdienst: Rechenregeln für die Prüfungen am Server (27.12.2026) – Gegenstück zu web/js/notdienst.js; gemeinsame Fälle: tests/beispieldaten/notdienst_faelle.json.
Zeiten sind Ortszeiten „JJJJ-MM-TTThh:mm“ und werden als Text verglichen."""
import datetime
import re

from stamm import schluessel

ZEIT = re.compile(r"^\d{4}-\d\d-\d\dT\d\d:\d\d$", re.A)
UHR = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$", re.A)
LAENDER = {"BW", "BY", "BE", "BB", "HB", "HH", "HE", "MV", "NI", "NW", "RP", "SL", "SN", "ST", "SH", "TH"}
STAND = ("offen", "angenommen", "abgelehnt", "zurueckgezogen", "aufgehoben")
MAX_TAGE = 62          # längster einzelner Dienst


def _datum(t):
    try:
        return datetime.date.fromisoformat(t) if isinstance(t, str) and re.match(r"^\d{4}-\d\d-\d\d$", t, re.A) else None
    except ValueError:
        return None


def zeit_ok(z):
    return isinstance(z, str) and bool(ZEIT.match(z)) and _datum(z[:10]) is not None and bool(UHR.match(z[11:]))


def tage(von, bis):
    return (_datum(bis[:10]) - _datum(von[:10])).days


def konto_nach_name(personen, konten):
    """Konto zu einem Techniker ohne eingetragenes Konto: das eine Konto, zu dem sein Name oder eine seiner Schreibweisen gehört, sonst None.
    Wie kontoNachName in web/js/notdienst.js (gemeinsame Fälle: tests/beispieldaten/notdienst_faelle.json)."""
    def namen(p):
        al = p.get("aliase") if isinstance(p.get("aliase"), list) else []
        return {schluessel(n) for n in [p.get("name")] + al if isinstance(n, str)} - {""}
    J, vergeben = {}, set()
    for p in personen:
        if p.get("konto") and not p.get("zusammengefuehrt"):
            for k in namen(p):
                J.setdefault(k, set()).add(p["konto"]); vergeben.add(k)
    for b in konten or []:
        k = schluessel(b["name"])
        if k and k not in vergeben:      # Der Name gehört schon jemand anderem: Dann zählt die eingetragene Zuordnung
            J.setdefault(k, set()).add(b["id"])

    def zu(p):
        t = set().union(*[J.get(k, set()) for k in namen(p)]) if konten else set()
        return t.pop() if len(t) == 1 else None
    return zu


def kanon(personen, konten=None):
    """Kennung vereinheitlichen: zusammengeführten Personen folgen, dann das Konto der Person, sonst das gleichnamige Konto (konto_nach_name)."""
    P, zu = {p["id"]: p for p in personen}, konto_nach_name(personen, konten)

    def f(i):
        da, p = set(), P.get(i)
        while p and p.get("zusammengefuehrt") in P and p["id"] not in da:
            da.add(p["id"]); p = P[p["zusammengefuehrt"]]
        return (p.get("konto") or zu(p) or p["id"]) if p else i
    return f


def gueltige_wechsel(W):
    return sorted((w for w in W if w.get("stand") == "angenommen"), key=lambda w: (w.get("entschieden") or "~", w["id"]))


def wirksam(dienste, wechsel, K=lambda x: x):
    """Grundplan, darüber die angenommenen Wechsel in der Reihenfolge der Zusage → [{von, bis, person, dienst}] nach Beginn."""
    L = [{"von": d["von"], "bis": d["bis"], "person": K(d.get("person")), "dienst": d["id"]} for d in dienste
         if zeit_ok(d.get("von")) and zeit_ok(d.get("bis")) and d["von"] < d["bis"]]
    for w in gueltige_wechsel(wechsel):
        if not all(haelt(L, K(t["ab"]), t["von"], t["bis"]) for t in w.get("teile") or []):
            continue        # ein Tausch gilt nur ganz: Wurde der Plan danach geändert, zählt er nicht mehr
        for t in w.get("teile") or []:
            ab, an, neu = K(t["ab"]), K(t["an"]), []
            for s in L:
                if s["person"] != ab or s["bis"] <= t["von"] or s["von"] >= t["bis"]:
                    neu.append(s); continue
                v, b = max(s["von"], t["von"]), min(s["bis"], t["bis"])
                if s["von"] < v:
                    neu.append(dict(s, bis=v))
                neu.append(dict(s, von=v, bis=b, person=an))
                if b < s["bis"]:
                    neu.append(dict(s, von=b))
            L = sorted(neu, key=lambda s: s["von"])
    out = []
    for s in sorted(L, key=lambda s: s["von"]):
        l = out[-1] if out else None
        if l and l["dienst"] == s["dienst"] and l["person"] == s["person"] and l["bis"] == s["von"]:
            l["bis"] = s["bis"]
        else:
            out.append(dict(s))
    return out


def haelt(W, person, von, bis):
    """Hat diese Person den ganzen Zeitraum lückenlos Dienst?"""
    if not von < bis:
        return False
    z = von
    for s in W:
        if s["person"] == person and s["von"] <= z < s["bis"]:
            z = s["bis"]
            if z >= bis:
                return True
    return False


def ueberschneidet(dienste, von, bis, ausser=""):
    """Erster Dienst des Grundplans, der den Zeitraum berührt (außer `ausser`), oder None"""
    return next((d for d in sorted(dienste, key=lambda d: d["von"]) if d["id"] != ausser and d["von"] < bis and d["bis"] > von), None)


def text(z):
    """Zeitpunkt für Meldungen: nur Wochentag und Datum"""
    return "%s %s.%s.%s" % ("Mo Di Mi Do Fr Sa So".split()[datetime.date.fromisoformat(z[:10]).weekday()], z[8:10], z[5:7], z[:4])


def teile_fehler(w):
    """Aufbau einer Anfrage: Übernahme = ein Zeitraum, Tausch = zwei in Gegenrichtung, nur zwischen Antragsteller und Kollegen → Fehlertext oder ''"""
    T, a, p = w.get("teile"), w.get("antrag"), w.get("partner")
    if w.get("art") not in ("tausch", "uebernahme") or not isinstance(a, str) or not isinstance(p, str) or not a or not p or a == p:
        return "Ungültige Anfrage (Art, Antragsteller, Kollege)."
    if not isinstance(T, list) or len(T) != (2 if w["art"] == "tausch" else 1) or any(not isinstance(t, dict) or set(t) != {"von", "bis", "ab", "an"} for t in T):
        return "Ungültige Anfrage (Zeiträume)."
    for t in T:
        if not zeit_ok(t["von"]) or not zeit_ok(t["bis"]) or t["von"] >= t["bis"] or tage(t["von"], t["bis"]) > MAX_TAGE:
            return "Ungültiger Zeitraum der Anfrage."
        if (t["ab"], t["an"]) not in ((a, p), (p, a)):
            return "Ein Wechsel betrifft nur den Antragsteller und den gefragten Kollegen."
    if len(T) == 2 and (T[0]["ab"] == T[1]["ab"] or (T[0]["von"] < T[1]["bis"] and T[1]["von"] < T[0]["bis"])):
        return "Ein Tausch braucht je einen eigenen Zeitraum von beiden."
    return ""


def einstellung_ok(k, v):
    """Ein Feld der Einstellung „notdienst“; None setzt auf die Vorgabe zurück bzw. entfernt einen eigenen Feiertag"""
    zahl = lambda a, b: isinstance(v, int) and not isinstance(v, bool) and a <= v <= b
    if re.match(r"^ft_\d{8}$", k, re.A):
        return v is None or (isinstance(v, dict) and set(v) == {"datum", "name"} and _datum(v["datum"]) is not None and v["datum"].replace("-", "") == k[3:]
                             and isinstance(v["name"], str) and 0 < len(v["name"]) <= 60)
    if re.match(r"^az_[1-7]$", k, re.A):
        u = lambda x: isinstance(x, str) and bool(UHR.match(x))
        return v is None or (isinstance(v, dict) and set(v) == {"von", "bis"} and ((v["von"] == "" and v["bis"] == "") or (u(v["von"]) and u(v["bis"]) and v["von"] < v["bis"])))
    if v is None:
        return k in ("startTag", "endeTag", "startZeit", "endeZeit", "vorlauf", "kurz", "land")
    return {"startTag": lambda: zahl(1, 7), "endeTag": lambda: zahl(1, 7), "startZeit": lambda: isinstance(v, str) and bool(UHR.match(v)), "endeZeit": lambda: isinstance(v, str) and bool(UHR.match(v)),
            "vorlauf": lambda: zahl(0, 90), "kurz": lambda: zahl(0, 90), "land": lambda: isinstance(v, str) and v in LAENDER}.get(k, lambda: False)()
