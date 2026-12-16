"""Zwei Abschlüsse derselben Prüfung: Regeln der Zusammenführung am Server (P4.1, Entscheidung B2; lib/revision2.py).
Prüft dieselben Fälle wie tests/abschluss_test.mjs (web/js/abschluss.js) aus tests/beispieldaten/abschluesse_faelle.json.
Aufruf: python3 tests/revision2_test.py"""
import json, os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HIER), "lib"))
import revision2 as R

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else json.dumps(zeig, ensure_ascii=False)[:800])


with open(os.path.join(HIER, "beispieldaten", "abschluesse_faelle.json"), encoding="utf-8") as f:
    FAELLE = json.load(f)["faelle"]

KATALOG = json.load(open(os.path.join(os.path.dirname(HIER), "web", "katalog.json"), encoding="utf-8"))
pruefe(R.MANGELSTATUS == ["Defekt", "Eingeschränkt funktionsfähig", "Austausch erforderlich"] == KATALOG["mangelstatus"], "MANGELSTATUS = katalog.json", R.MANGELSTATUS)

for fall in FAELLE:
    n, er = fall["name"], fall["erwartet"]
    s0, g0 = json.dumps(fall["server"], sort_keys=True), json.dumps(fall["geraet"], sort_keys=True)
    felder, konflikte, zf = R.abschluesse_zusammenfuehren(fall["server"], fall["geraet"])
    for k, v in er["felder"].items():
        pruefe(felder.get(k) == v, f"{n}: Feld {k}", felder.get(k))
    for k in er["fehlt"]:
        pruefe(k not in felder, f"{n}: {k} fehlt", felder.get(k))
    kl = [{"feld": a, "verworfen": b, "behalten": c} for a, b, c in konflikte]
    pruefe(kl == er["konflikte"], f"{n}: Konflikte", kl)
    pruefe(zf == er["zusammenfassung"], f"{n}: Zusammenfassung", zf)
    pruefe(json.dumps(fall["server"], sort_keys=True) == s0 and json.dumps(fall["geraet"], sort_keys=True) == g0, f"{n}: Eingaben unverändert")

# Unbekannte Felder und leere Eingaben
felder, konflikte, zf = R.abschluesse_zusammenfuehren({}, {})
pruefe(felder == {} and konflikte == [] and zf == "keine neuen Ergebnisse vom zweiten Gerät", "leer")
felder, _, _ = R.abschluesse_zusammenfuehren({"status": "abgeschlossen", "x": 1}, {"x": 2, "status": "abgeschlossen"})
pruefe(felder == {"x": 2, "status": "abgeschlossen"}, "übrige Felder vom Gerät", felder)
felder, konflikte, _ = R.abschluesse_zusammenfuehren({"punkte": "kaputt"}, {"punkte": {"p1": {"e": "ok"}}})
pruefe(felder["punkte"] == {"p1": {"e": "ok"}} and konflikte == [], "Server-Wert kein Objekt → Gerät", felder)

print(f"\n{ok} ok, {len(fehler)} Fehler")
sys.exit(1 if fehler else 0)
