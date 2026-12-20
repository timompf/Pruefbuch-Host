"""Browsertest – Vorgabe 19.12.2026 (22:23): Dokumente lassen sich im Auftrag auch im Schritt „Dokumentation“ erstellen.
Aufruf: python3 tests/browser_auftrag_doku.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte, ok, ruhe
from sicherheit_test import req

L = Lauf("Dokumente im Schritt Dokumentation")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"techniker": "Tom Tech"}, weitere=(
    E("a2", "anlage", {"objekt": "o1", "typ": "BMA", "name": "BMZ Lager", "anr": "4712", "hersteller": "Esser", "modell": "IQ8", "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Lager", "melder": [{"nr": 1}]}], "netz": []}),
    E("auD", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-800", "titel": "Erweiterung Halle", "art": "erweiterung", "datum": "2026-12-01", "status": "Beauftragt", "techniker": "Tom Tech", "positionen": [],
                         "sch_s1": {"art": "arbeiten", "pos": 1}, "sch_s2": {"art": "doku", "pos": 2}}),
    E("auZ", "auftrag", {"anlage": "a1", "anlagen": ["a1", "a2"], "nummer": "A-2026-801", "titel": "Zwei Anlagen", "art": "erweiterung", "datum": "2026-12-02", "status": "Beauftragt", "techniker": "Tom Tech", "positionen": [],
                         "sch_s1": {"art": "arbeiten", "pos": 1}, "sch_s2": {"art": "doku", "pos": 2}}),
    E("dAlt", "dokument", {"anlage": "a1", "titel": "Altes Dokument der Anlage", "art": "frei", "zeit": "2025-01-01T10:00:00", "bloecke": []}),
))

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
        tk = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, tk)
        pg.goto(U.host + "/#/auftrag/auD"); pg.wait_for_selector('#au-ablauf a[data-art="doku"]'); pg.click('#au-ablauf a[data-art="doku"]'); warte(pg, "location.hash.endsWith('/dokumente')")
        pg.wait_for_selector("#au-dokneu #dk-erzeugen"); ruhe(pg)
        L.pruefe(pg.locator('#au-dokneu [data-a="dkNeu"]').count() == 1 and pg.locator('#au-dokneu [data-a="dkAlle"]').count() == 1 and pg.locator("#au-dokneu #dk-erzeugen button").count() >= 3,
                 "Schritt „Dokumentation“: Dokumente erstellen – aus Blöcken, aus den Daten, ganze Anlagendokumentation")
        L.pruefe(pg.locator("#au-dokneu #dk-liste").count() == 0 and "Altes Dokument der Anlage" not in pg.inner_text("#au-inhalt"), "die Liste zeigt weiter nur die Dokumente des Auftrags – keine fremden der Anlage")
        knopf = pg.locator('#au-dokneu #dk-erzeugen button:not([disabled])').first; art = knopf.get_attribute("data-art"); knopf.click()
        warte(pg, "location.hash.startsWith('#/dokument/')"); did = pg.evaluate("location.hash.split('/')[2].split('?')[0]"); ruhe(pg)
        d = hol(pg, did)
        L.pruefe(d.get("auftrag") == "auD" and d.get("anlage") == "a1" and d.get("art") == art, "das erzeugte Dokument gehört zum Auftrag und zur Anlage", {k: d.get(k) for k in ("auftrag", "anlage", "art", "titel")})
        pg.goto(U.host + "/#/auftrag/auD/dokumente"); pg.wait_for_selector("#au-dokumente"); ruhe(pg)
        L.pruefe(pg.locator("#au-dokumente tbody tr").count() == 1 and d.get("titel", "x") in pg.inner_text("#au-dokumente"), "es steht danach in der Liste des Schritts", pg.inner_text("#au-dokumente"))
        pg.click('#au-dokneu [data-a="dkNeu"]'); pg.wait_for_selector("dialog[open]"); pg.locator("dialog[open] input").first.fill("Aufmaßblatt"); ok(pg)
        warte(pg, "location.hash.startsWith('#/dokument/')"); did2 = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
        L.pruefe(hol(pg, did2).get("auftrag") == "auD" and hol(pg, did2).get("titel") == "Aufmaßblatt", "auch „＋ Neu aus Blöcken“ legt das Dokument am Auftrag an", hol(pg, did2).get("auftrag"))
        # Auftrag mit zwei Anlagen: Auswahl der Anlage
        pg.goto(U.host + "/#/auftrag/auZ/dokumente"); pg.wait_for_selector("#au-dokanlage"); ruhe(pg)
        L.pruefe(pg.input_value("#au-dokanlage") == "a1" and pg.locator("#au-dokanlage option").count() == 2, "zwei Anlagen: Auswahl, für welche Anlage erstellt wird")
        pg.select_option("#au-dokanlage", "a2"); pg.wait_for_selector("#au-dokneu #dk-erzeugen"); ruhe(pg)
        pg.locator('#au-dokneu #dk-erzeugen button:not([disabled])').first.click(); warte(pg, "location.hash.startsWith('#/dokument/')"); did3 = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
        L.pruefe(hol(pg, did3).get("anlage") == "a2" and hol(pg, did3).get("auftrag") == "auZ", "das Dokument entsteht für die gewählte Anlage", hol(pg, did3).get("anlage"))
        # an der Anlage bleibt alles wie bisher: Dokument ohne Auftrag
        pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-erzeugen"); ruhe(pg)
        pg.locator('#dk-erzeugen button:not([disabled])').first.click(); warte(pg, "location.hash.startsWith('#/dokument/')"); did4 = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
        L.pruefe(not hol(pg, did4).get("auftrag"), "an der Anlage erzeugte Dokumente tragen keinen Auftrag (wie bisher)", hol(pg, did4).get("auftrag"))
        # Techniker (Stufe 1) darf ebenfalls erstellen – wie in der Inbetriebnahme
        pt = b.new_page(viewport={"width": 390, "height": 844}); pt.fehler = []; pt.on("pageerror", lambda e: pt.fehler.append("pageerror: %s" % e))
        pt.goto(U.host); pt.fill("#f-login", "tom"); pt.fill("#f-passwort", "tomgeheim1"); pt.click("#anm button.primaer"); pt.wait_for_selector("#haupt")
        pt.goto(U.host + "/#/auftrag/auD/dokumente"); pt.wait_for_selector("#au-dokneu #dk-erzeugen"); ruhe(pt)
        L.pruefe(pt.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "am Handy ragt nichts über den Rand", pt.evaluate("[document.documentElement.scrollWidth, window.innerWidth]"))
        L.pruefe(not pg.fehler and not pt.fehler, "keine Skriptfehler", pg.fehler + pt.fehler)
        b.close()
finally:
    U.ende()
L.ende()
