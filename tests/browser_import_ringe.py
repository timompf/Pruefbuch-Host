"""Browsertest 30.12.2026: Teilnehmerdaten-XML bei vorhandenen Meldern – Ringe kommen an der Meldermatrix an, Eigenes bleibt (Anlage und Vorgang).
Aufruf: python tests/browser_import_ringe.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *
from ibn_helfer import reiter as reiter_klicken

L = Lauf("Import der Ringe bei vorhandenen Meldern")
XML = os.path.join(HIER, "beispieldaten", "hekatron_teilnehmerdaten.xml")
mel = lambda *n: [{"nr": i, "ort": f"Raum {i}", "alter": "05.20"} for i in n]
G = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Halle", "ring": "", "melder": mel(1, 2)},
     {"id": "g2", "mg": 2, "typ": "auto", "art": "O/T", "text": "Büro", "ring": "7", "melder": mel(1)}]
A = {"objekt": "o1", "typ": "BMA", "anr": "9", "hersteller": "Hekatron", "modell": "Integral", "steuer": [], "gruppen": G}
U = aufbauen(weitere=[{"id": i, "art": "anlage", "basis": 0, "felder": {**A, "name": i}} for i in ("b1", "b2", "b3")])
gr = lambda pg, aid: {g["mg"]: g for g in hol(pg, aid)["gruppen"]}


def oeffnen(pg, aid):
    pg.goto(U.host + f"/#/anlage/{aid}/technik/gruppen"); pg.wait_for_selector('[data-a="melderImport"]'); pg.click('[data-a="melderImport"]')
    pg.set_input_files("dialog[open] #mi-datei", XML); pg.wait_for_selector("dialog[open] #mi-vorschau table")


def fertig(pg):
    ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true"); ruhe(pg)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280); technik_frei(pg, "b1", "b2")
        # Anlage, ohne Auswahl
        oeffnen(pg, "b1")
        t = pg.inner_text("#mi-vorschau")
        L.pruefe(pg.locator("#mi-std").count() == 0 and "Ring – → 1" in t, "Meldertyp aus dem Gerätetyp, Vorschau zeigt den ergänzten Ring", t[:600])
        L.pruefe(pg.locator('[data-miab="2"]').count() == 1 and not pg.is_checked('[data-miab="2"]') and "Ring 7 → 1" in t, "abweichender Ring steht zur Auswahl, eigener ist vorgewählt", t[:600])
        fertig(pg); g = gr(pg, "b1")
        L.pruefe(g[1]["ring"] == "1" and [m["ort"] for m in g[1]["melder"]] == ["Raum 1", "Raum 2"] and g[1]["text"] == "Halle", "leerer Ring gefüllt, Melder, Orte und Text bleiben", g[1])
        L.pruefe(g[2]["ring"] == "7" and g[5]["ring"] == "2" and g[5]["art"] == "RAS", "eigener Ring bleibt; neue Gruppe mit Ring und Typ", g)
        # Anlage, Angaben der Datei
        oeffnen(pg, "b2"); pg.uncheck('[data-miaus="5"]')
        L.pruefe(not pg.is_checked('[data-miaus="5"]'), "abgewählte Gruppe bleibt abgewählt")
        pg.check("#mi-aendern"); L.pruefe(pg.is_checked('[data-miab="2"]'), "„überall die Angaben der Datei“ hakt alle an")
        fertig(pg); g = gr(pg, "b2")
        L.pruefe(g[2]["ring"] == "1" and g[2]["text"] == "Büro" and g[2]["melder"][0]["ort"] == "Raum 1" and g[2]["melder"][0]["alter"] == "05.20" and 5 not in g, "Ring aus der Datei; Text, Einbauort und Alter bleiben", g)
        L.pruefe([m["ort"] for m in g[1]["melder"]] == ["Raum 1"], "Melderzahl aus der Datei, Ort des verbleibenden Melders bleibt", g[1])
        # Vorgang
        pg.goto(U.host + "/#/anlage/b3"); pg.wait_for_selector("h1"); pid = ibn_starten(pg, "b3"); ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
        reiter_klicken(pg, '#ia-reiter [data-r="mg"]'); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", XML); pg.wait_for_selector("#mi-ibn")
        t = " ".join(pg.inner_text("#mi-ibn").split())
        fertig(pg); q = hol(pg, pid); st = {(k, n): m["status"] for k, v in q.items() if k.startswith("eg_") and v for n, m in v["melder"].items()}
        L.pruefe("2 Bestand" in t and "2 neu" in t and "1 entfällt" in t, "Vorschau im Vorgang", t)
        L.pruefe(st == {("eg_1", "1"): "bestand", ("eg_1", "2"): "entfaellt", ("eg_5", "1"): "neu", ("eg_5", "2"): "neu"} and q["eg_1"]["ring"] == "1", "Übernahme wie in der Vorschau, Ring im Entwurf", st)
        L.pruefe(gr(pg, "b3")[1]["ring"] == "", "Anlage bis zum Abschluss unverändert")
        b.close()
finally:
    U.ende()
L.ende()
