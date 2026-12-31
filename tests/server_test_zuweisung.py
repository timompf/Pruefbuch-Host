"""Servertests – mehrere Techniker je Auftrag und Anlage, Hauptzuständiger (29.12.2026): Feldprüfung, Sicht, Zuständigkeit und das Kennzeichnen
von Stunden und Material als verbucht (Nachweis). Gleiche Regeln in web/js/zuweisung.js.
Aufruf: python tests/server_test_zuweisung.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def aend(U, wer, rid, felder, art, basis=9999, weg=False):
    a = {"id": rid, "art": art, "basis": basis, "felder": felder}
    if weg:
        a["weg"] = True
    st, x = req(U.host, "/api/sync", {"aenderungen": [a]}, U.tok[wer])
    f = (x or {}).get("fehler") or []
    return f[0]["code"] if f else st


VERB = {"nachweis": "nachgewiesen", "nachweisTs": "2026-12-29T10:00:00", "nachweisQuelle": "hand"}
OFFEN = {"nachweis": "offen", "nachweisTs": "", "nachweisQuelle": ""}
U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    rechte = lambda wer, rc: req(U.host, "/api/benutzer/" + U.id[wer], {"rechte": rc}, U.A, "PUT")[0]
    da = lambda wer, rid: next((e for e in req(U.host, "/api/sync?seit=0", None, U.tok[wer])[1]["eintraege"] if e["id"] == rid and not e.get("weg")), None)
    for a in ("z1", "z2"):
        aend(U, "admin", a, {"objekt": "o1", "typ": "BMA", "name": "Halle " + a, "anr": a}, "anlage", 0)
    AU = {"anlage": "z1", "anlagen": ["z1", "z2"], "nummer": "Z-1", "titel": "Zwei Anlagen", "datum": "2026-12-29", "status": "offen"}
    pruefe(aend(U, "admin", "au9", AU, "auftrag", 0) == 200, "Auftrag mit zwei Anlagen")

    # ---- Feldprüfung
    pruefe(aend(U, "admin", "au9", {"techniker": ["Carl Fremd", {"x": 1}]}, "auftrag") == 400, "Technikerliste mit falschem Eintrag: 400")
    pruefe(aend(U, "admin", "au9", {"at_z1": {"anlage": "z2", "techniker": []}}, "auftrag") == 400, "Zuweisung: Feldname passt nicht zur Anlage: 400")
    pruefe(aend(U, "admin", "au9", {"at_z1": "Tom"}, "auftrag") == 400 and aend(U, "admin", "au9", {"hauptzustaendig": ["a"]}, "auftrag") == 400, "falscher Typ: 400")
    pruefe(aend(U, "tom", "au9", {"at_z1": {"anlage": "z1", "techniker": ["Tom Tech"], "haupt": "Tom Tech"}}, "auftrag") == 403, "Techniker weist sich nicht selbst zu (403)")

    # ---- Sicht: nur zugewiesene Anlagen
    rechte("tom", {"zugewiesen": True}); rechte("bob", {"zugewiesen": True})
    pruefe(da("tom", "z2") is None and da("bob", "z1") is None, "vor der Zuweisung keine Sicht")
    pruefe(aend(U, "admin", "au9", {"techniker": ["Carl Fremd", "Bob Bau"], "at_z2": {"anlage": "z2", "techniker": ["Tom Tech"], "haupt": "Tom Tech"}}, "auftrag") == 200, "zwei Techniker am Auftrag, einer an der Anlage")
    pruefe(da("bob", "z1") and da("bob", "au9"), "zweiter Techniker des Auftrags sieht Auftrag und Anlage")
    pruefe(da("tom", "z2") and da("tom", "z1") and da("tom", "au9"), "Techniker einer Anlage sieht den ganzen Auftrag")

    # ---- Stunden und Material: alle Zugewiesenen
    S = {"auftrag": "au9", "typ": "stunde", "datum": "2026-12-29", "std": 2, "nachweis": "offen"}
    M = {"auftrag": "au9", "typ": "lieferung", "datum": "2026-12-29", "menge": 3, "text": "Melder", "nachweis": "offen"}
    pruefe(aend(U, "bob", "s1", dict(S, techniker="Bob Bau", anlage="z2"), "buchung", 0) == 200 and aend(U, "tom", "s2", dict(S, techniker="Tom Tech", anlage="z1", ohneAnlage=True), "buchung", 0) == 200, "beide buchen ihre Stunden")
    pruefe(aend(U, "bob", "m1", dict(M, anlage="z2"), "buchung", 0) == 200 and aend(U, "tom", "m2", dict(M, anlage="z1"), "buchung", 0) == 200, "beide buchen Material")

    # ---- Verbuchen: Anlage z2 hat Tom als Hauptzuständigen
    pruefe(aend(U, "bob", "s1", VERB, "buchung") == 403, "Bob kennzeichnet die eigenen Stunden an z2 nicht (403)")
    pruefe(aend(U, "bob", "s3", dict(S, techniker="Bob Bau", anlage="z2", **VERB), "buchung", 0) == 403, "… auch nicht gleich beim Anlegen (403)")
    pruefe(aend(U, "bob", "s1", {"std": 2.5}, "buchung") == 200, "… ändert sie aber, solange sie offen sind")
    pruefe(all(aend(U, w, "m1", f, "buchung") == 200 for w in ("paula", "admin") for f in (VERB, OFFEN)), "Projektleiter und Administrator kennzeichnen trotzdem und nehmen es zurück (31.12.2026)")
    pruefe(aend(U, "tom", "s1", VERB, "buchung") == 200 and aend(U, "tom", "m1", VERB, "buchung") == 200, "Tom kennzeichnet Stunden und Material an z2")
    pruefe(aend(U, "bob", "s1", {"std": 9}, "buchung") == 403 and aend(U, "bob", "s1", OFFEN, "buchung") == 403, "verbuchte Stunden ändert Bob nicht mehr (403)")
    pruefe(aend(U, "bob", "s1", {}, "buchung", weg=True) == 403, "verbuchte Stunden löscht Bob nicht (403)")
    pruefe(aend(U, "paula", "s1", {"std": 3}, "buchung") == 200, "die Projektleiterin ändert verbuchte Stunden")
    pruefe(aend(U, "admin", "s1", {"techniker": "Bob B. Bau"}, "buchung") == 200 and aend(U, "admin", "s1", {"vorgang": ""}, "buchung") == 200, "Name zusammenführen und umhängen bleibt möglich")
    pruefe(aend(U, "bob", "m2", VERB, "buchung") == 200 and aend(U, "bob", "m2", OFFEN, "buchung") == 200, "Anlage ohne Hauptzuständigen: wie bisher")
    pruefe(aend(U, "tom", "s1", OFFEN, "buchung") == 200 and aend(U, "bob", "s1", {}, "buchung", weg=True) == 200, "Tom nimmt die Kennzeichnung zurück")

    # ---- Hauptzuständiger des ganzen Auftrags
    pruefe(aend(U, "admin", "au9", {"hauptzustaendig": "bau bob"}, "auftrag") == 200, "Bob ist für den Auftrag hauptzuständig (andere Schreibweise)")
    pruefe(aend(U, "bob", "s2", VERB, "buchung") == 200 and aend(U, "tom", "m2", VERB, "buchung") == 403, "ganzer Auftrag und z1: nur Bob")
    pruefe(aend(U, "tom", "s2", {"std": 1}, "buchung") == 403, "Tom ändert die verbuchten eigenen Stunden nicht (403)")
    pruefe(aend(U, "bob", "m1", OFFEN, "buchung") == 200 and aend(U, "tom", "m1", VERB, "buchung") == 200, "an z2 kennzeichnen beide Hauptzuständigen")

    # ---- Umzug: Export mit verbuchten Zeilen lässt sich einlesen
    ex = {"app": "BMA Servicebuch", "daten": [{"id": "m1", "art": "buchung", "d": dict(M, anlage="z2", menge=4, **VERB)}, {"id": "s9", "art": "buchung", "d": dict(S, techniker="Tom Tech", anlage="z2", **VERB)}]}
    st, x = req(U.host, "/api/import/servicebuch", ex, U.A)
    pruefe(st == 200 and da("admin", "s9"), "Import eines anderen Servicebuchs übernimmt verbuchte Buchungen", (st, x))
finally:
    U.ende()
print("Zuweisung (Server): %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
