"""Servertests – Auftrag als Kette von Schritten, Stufe 1 (Entwurf 18.12.2026, Abschnitt 1 und 5):
Aufträge anlegen und ändern ab Projektleiter; Techniker schreiben am Auftrag nur Zeiten, Berichtseinträge, Notizen, „fertig gemeldet“ und die Revisionsprüfung.
Aufruf: python tests/server_test_kette.py"""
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


def code(st, x):
    f = (x or {}).get("fehler") or []
    return f[0]["code"] if f else st


def aend(U, wer, rid, felder, art="auftrag", basis=999):
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": rid, "art": art, "basis": basis, "felder": felder}]}, U.tok[wer])
    return code(st, x)


VO = {"datum": "2026-12-18", "von": "08:00", "bis": "", "techniker": "Tom Tech"}
GEM = {"zeit": "2026-12-18T15:00", "von": "Tom Tech", "hinweis": "Übergabe steht noch aus"}
AU = {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-1", "titel": "Erweiterung", "datum": "2026-12-14", "status": "Beauftragt", "techniker": "Tom Tech"}
U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    U.sync(U.host, U.A, {"id": "au1", "art": "auftrag", "basis": 0, "felder": AU})
    # ---- Techniker ohne eingetragene Tätigkeiten
    pruefe(aend(U, "tom", "auT", dict(AU, nummer="A-2"), basis=0) == 403, "Techniker ohne eingetragene Tätigkeiten: Auftrag anlegen verboten (403)")
    pruefe(aend(U, "tom", "au1", {"titel": "geändert"}) == 403, "Techniker: Titel ändern verboten (403)")
    pruefe(aend(U, "tom", "au1", {"sch_a": {"art": "arbeiten", "pos": 1}}) == 403, "Techniker: Schritt anlegen verboten (403)")
    pruefe(aend(U, "tom", "au1", {"art": "neuanlage"}) == 403, "Techniker: Auftragsart ändern verboten (403)")
    for feld, wert in (("be_x", {"datum": "2026-12-18", "text": "Kabel gezogen", "von": "Tom Tech"}), ("no_x", {"text": "Schlüssel beim Hausmeister", "von": "Tom Tech"}), ("vo_x", VO), ("pausiert", True),
                       ("gemeldet", GEM), ("dokuRev", {"zeit": "2026-12-18T16:00", "von": "Tom Tech", "wahl": "bleibt"})):
        pruefe(aend(U, "tom", "au1", {feld: wert}) == 200, "Techniker: Feld %s am Auftrag erlaubt" % feld)
    pruefe(aend(U, "tom", "au1", {"be_y": {"text": "x"}, "titel": "geändert"}) == 403, "Berichtseintrag zusammen mit einem anderen Feld: verboten (403)")
    pruefe(aend(U, "tom", "au1", {"status": "Abgeschlossen"}) == 403 and aend(U, "tom", "au1", {"archiv": True}) == 403, "Techniker: abschließen oder archivieren verboten (403)")
    pruefe(aend(U, "tom", "au1", {"zurueck": {"zeit": "2026-12-19T08:00", "von": "Tom Tech", "hinweis": "x"}}) == 403, "Techniker: zurückgeben verboten (403)")
    d = U.hol(U.host, U.A, "au1")["d"]
    pruefe(d.get("titel") == "Erweiterung" and d.get("gemeldet", {}).get("hinweis") == GEM["hinweis"] and "sch_a" not in d and d.get("status") == "Beauftragt" and "be_y" not in d, "Stand am Server: nur die erlaubten Felder geschrieben", d)
    # ---- Form von gemeldet, dokuRev, zurueck
    for wert, was in (("ja", "Text statt Objekt"), ({"zeit": "2026-12-18T15:00", "von": "Tom Tech", "hinweis": "x" * 2001}, "Hinweis über 2000 Zeichen"), ({"von": "Tom Tech"}, "ohne Zeit"), ([1], "Liste")):
        pruefe(aend(U, "tom", "au1", {"gemeldet": wert}) == 400, "gemeldet ungültig (%s): 400" % was)
    pruefe(aend(U, "tom", "au1", {"dokuRev": {"zeit": "2026-12-18T16:00", "von": "Tom Tech", "wahl": "egal"}}) == 400 and aend(U, "tom", "au1", {"dokuRev": "bleibt"}) == 400, "dokuRev ungültig: 400")
    pruefe(aend(U, "tom", "au1", {"gemeldet": None}) == 200, "gemeldet zurücknehmen (None) erlaubt")
    pruefe(aend(U, "admin", "au1", {"zurueck": {"zeit": "2026-12-19T08:00", "von": "Ada Admin", "hinweis": "h" * 2001}}) == 400, "zurueck mit zu langem Hinweis: 400")
    pruefe(aend(U, "admin", "au1", {"sch_a": {"art": "arbeiten"}}) == 400 and aend(U, "admin", "au1", {"sch_a": "arbeiten"}) == 400 and aend(U, "admin", "au1", {"sch_a": {"art": "x" * 50, "pos": 1}}) == 400, "Schritt ohne Position, als Text oder mit überlanger Art: 400")
    pruefe(aend(U, "admin", "au1", {"sch_a": {"art": "arbeiten", "pos": 1}, "sch_b": {"art": "abnahme", "pos": 2, "vorgang": "e1"}, "sch_c": {"art": "ibn", "pos": 3, "weg": True}, "sch_d": None}) == 200, "gültige Schritte: 200")
    # ---- Techniker mit eingetragener Tätigkeit „Aufträge“
    st, x = req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"taetig": ["auftraege", "wartung", "instandsetzung"]}}, U.A, "PUT")
    pruefe(st == 200 and aend(U, "tom", "auT", dict(AU, nummer="A-2"), basis=0) == 200 and aend(U, "tom", "au1", {"titel": "geändert", "sch_e": {"art": "doku", "pos": 4}}) == 200, "Techniker mit eingetragener Tätigkeit: anlegen und ändern erlaubt", (st, x))
    # ---- Projektleiter ohne eingetragene Tätigkeiten
    pruefe(aend(U, "paula", "auP", dict(AU, nummer="A-3"), basis=0) == 200, "Projektleiter ohne eingetragene Tätigkeiten: Auftrag anlegen erlaubt")
    pruefe(aend(U, "paula", "auP", {"sch_a": {"art": "arbeiten", "pos": 1}, "art": "sonstiges"}) == 200 and aend(U, "paula", "auP", {"zurueck": {"zeit": "2026-12-19T08:00", "von": "Paula Projekt", "hinweis": "Bitte Stunden nachtragen"}}) == 200
           and aend(U, "paula", "auP", {"status": "Abgeschlossen"}) == 200, "Projektleiter: Schritte ändern, zurückgeben, abschließen erlaubt")
    st, x = req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"taetig": ["wartung"]}}, U.A, "PUT")
    pruefe(aend(U, "paula", "auP2", dict(AU, nummer="A-4"), basis=0) == 403, "Projektleiter mit eigener Liste ohne „Aufträge“: verboten (403)")
    # ---- Notdienst: interner Auftrag entsteht weiter mit einem Einsatz oder einer Wartung des Technikers
    pruefe(aend(U, "bob", "iaB", {"anlage": "a3", "anlagen": ["a3"], "nummer": "IA-2026-001", "titel": "Störungseinsatz", "intern": True}, basis=0) == 200, "Techniker ohne Recht: interner Auftrag entsteht (Notdienst)")
    pruefe(aend(U, "bob", "eB", {"anlage": "a3", "auftrag": "iaB", "art": "stoerung", "datum": "2026-12-18", "status": "offen"}, art="einsatz", basis=0) == 200, "Techniker ohne Recht: Störungseinsatz anlegen erlaubt")
    pruefe(aend(U, "bob", "iaB", {"titel": "Störung Halle", "be_1": {"text": "Sicherung getauscht"}}) == 200, "interner Auftrag bleibt für den Techniker änderbar")
    # ---- Nachweis auf Papier: Haken von Gerät A und Unterschrift von Gerät B (gleiche Basis) bleiben beide – je Feld abgeglichen, kein Konflikt
    st, x = req(U.host, "/api/daten/eB", None, U.tok["bob"]); basis = x.get("v") or x.get("version") or 0
    r1 = U.sync(U.host, U.tok["bob"], {"id": "eB", "art": "einsatz", "basis": basis, "felder": {"us_papier_techniker": {"zeit": "2026-12-19T10:00:00", "von": "Bob"}}})
    r2 = U.sync(U.host, U.tok["bob"], {"id": "eB", "art": "einsatz", "basis": basis, "felder": {"us_spaeter_kunde": {"zeit": "2026-12-19T10:01:00", "von": "Bob"}, "arbeiten": "Sicherung getauscht"}})
    e = U.hol(U.host, U.tok["bob"], "eB"); d = e.get("d") or e
    pruefe(bool(d.get("us_papier_techniker")) and bool(d.get("us_spaeter_kunde")) and d.get("arbeiten") == "Sicherung getauscht" and not (r1.get("konflikte") or r2.get("konflikte")), "Haken „auf Papier“ (Gerät A) und „später“ + Bericht (Gerät B) bleiben beide, kein Konflikt", d)
finally:
    U.ende()
print("\nKette (Server): %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
