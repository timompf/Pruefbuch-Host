"""Abgleich App ↔ Laptop (Partner): Entscheidungsregeln je Feld, Löschen und Angleichen gewanderter Server-Einträge (lib/partner_regeln.py).
Entwurf docs/superpowers/specs/2026-12-21-abgleich-app-laptop-design.md, Abschnitte 7, 8 und 10. Aufruf: python3 tests/partner_regeln_test.py"""
import os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HIER), "lib"))
from partner_regeln import felder_entscheiden, loeschen_entscheiden, felder_angleichen

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:500])


T9, T10 = "2026-12-21 09:00:00", "2026-12-21 10:00:00"
r = felder_entscheiden({"a": 1}, T10, {}, {"a": 0})
pruefe(r == ({"a": 1}, [], set()), "nur am Partner geändert: übernehmen", r)
r = felder_entscheiden({"a": 1}, T10, {"a": T9}, {"a": 2})
pruefe(r == ({"a": 1}, [("a", 2, 1)], {"a"}), "beide geändert, Partner später: Partner gewinnt, eigener Wert verworfen, aus eigenem Tagebuch streichen", r)
r = felder_entscheiden({"a": 1}, T9, {"a": T10}, {"a": 2})
pruefe(r == ({}, [("a", 1, 2)], set()), "beide geändert, eigene später: eigener Wert bleibt, Partnerwert verworfen", r)
r = felder_entscheiden({"a": 2}, T9, {"a": T10}, {"a": 2})
pruefe(r == ({}, [], set()), "gleicher Wert: nichts tun, kein Konflikt", r)
r = felder_entscheiden({"a": 1}, T10, {"a": T10}, {"a": 2})
pruefe(r == ({}, [("a", 1, 2)], set()), "gleiche Zeit: eigener Wert bleibt", r)
r = felder_entscheiden({"a": 1, "b": "x"}, T10, {"b": T9}, {"a": 1})
pruefe(r == ({"b": "x"}, [("b", None, "x")], {"b"}), "neues Feld und gleiches Feld gemischt", r)
r = felder_entscheiden({"a": None}, T10, {}, {"a": 5})
pruefe(r == ({"a": None}, [], set()), "Leeren eines Felds wird übernommen", r)
r = felder_entscheiden({}, T10, {"a": T9}, {"a": 5})
pruefe(r == ({}, [], set()), "leerer Eintrag ändert nichts", r)

pruefe(loeschen_entscheiden(True, T10, None, False) == (True, False), "Löschen ohne eigene Änderung: löschen")
pruefe(loeschen_entscheiden(True, T10, T9, False) == (True, False), "Löschen später als eigene Änderung: löschen")
pruefe(loeschen_entscheiden(True, T9, T10, False) == (None, True), "eigene Änderung später als Löschen: bleibt, Konflikt")
pruefe(loeschen_entscheiden(False, T10, None, True) == (False, False), "Wiederherstellen am Partner")
pruefe(loeschen_entscheiden(True, T10, None, True) == (None, False), "schon gelöscht: nichts")
pruefe(loeschen_entscheiden(False, T10, None, False) == (None, False), "nicht gelöscht, kein Wechsel: nichts")

pruefe(felder_angleichen({"a": 1, "b": 2}, {"a": 1, "b": 3}) == {"a": 1}, "nur Felder mit gleichem Stand bleiben")
pruefe(felder_angleichen({"a": 1}, {}) == {}, "Feld fehlt beim Empfänger: entfällt")
pruefe(felder_angleichen({"a": None}, {}) == {"a": None}, "geleertes Feld fehlt beim Empfänger: bleibt")

print("partner_regeln: %d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
