"""Browsertest Lastenheft 16.12.2026 (3.1 B1, 3.2 B2, Task 3.3): Steuergruppen in Anlagentechnik als Karten im Raster (1280 px drei Spalten,
390 px eine), Karte mit „ausgelöst durch“ aus der Steuermatrix, Klick öffnet die Gruppe, Aktionen am Kartenfuß; in der Prüfung je Gruppe eine
Zeile mit Combobox für alle Einheiten, ⌄ klappt die Einheiten auf, „Alle offenen Gruppen i. O.“ oben, funktionale Kette am Listenende.
Aufruf: python tests/browser_steuergruppen_karten.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, ok, technik_frei, vorgang_offen, sync_playwright, ruhe

L = Lauf("Steuergruppen als Karten")
ST = [{"id": "s1", "gruppe": "Sirenen OG", "art": "Sirene/Akustik", "anz": 3, "orte": "Flur links\nFlur rechts\nTreppe", "anschluss": "Ring 1", "kontakt": "Schließer"},
      {"id": "s2", "gruppe": "Blitzleuchte", "art": "Blitzleuchte", "anz": 1, "durch": "alle MG"},
      {"id": "s3", "gruppe": "RWA Halle", "art": "RWA", "anz": 1},
      {"id": "s4", "gruppe": "Lüftung", "art": "Lüftung", "anz": 1}]
U = aufbauen(anlage={"steuer": ST, "sm_z1": {"steuer": ["s1"], "art": "mg", "mg": [1], "bereiche": [{"von": 4, "bis": 9}], "bedingung": "2m"}})
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        technik_frei(pg, "a1")
        pg.goto(U.host + "/#/anlage/a1/technik/steuer"); pg.wait_for_selector("#sg-karten .sg-karte")
        tops = pg.evaluate("() => [...document.querySelectorAll('#sg-karten .sg-karte')].map(k => Math.round(k.getBoundingClientRect().top))")
        L.pruefe(len(tops) == 4 and tops[0] == tops[1] == tops[2] and tops[3] > tops[0], "1280 px: drei Karten je Zeile", tops)
        k1 = pg.inner_text('#sg-karten .sg-karte[data-id="s1"]')
        L.pruefe("Sirenen OG" in k1 and "Sirene/Akustik" in k1 and "3" in k1 and "MG 1, 4–9 (2M)" in k1 and "Ring 1" in k1 and "Schließer" in k1, "Karte: Kopf, „ausgelöst durch“ aus der Steuermatrix, Anschluss/Kontakt", k1)
        L.pruefe("alle MG" in pg.inner_text('#sg-karten .sg-karte[data-id="s2"]'), "ohne Zuordnung: Text „Auslösung durch“")
        L.pruefe(not pg.locator('#sg-karten .sg-karte[data-id="s1"] details.sg-orte').evaluate("d => d.open"), "Orte eingeklappt")
        L.pruefe([pg.locator('#sg-karten .sg-karte[data-id="s1"] .sg-fuss [data-a]').nth(i).get_attribute("data-a") for i in range(3)] == ["steuerBearb", "sgMatrix", "steuerWeg"], "Kartenfuß: Bearbeiten, Steuermatrix, Löschen")
        pg.click('#sg-karten .sg-karte[data-id="s3"] .sg-kopf'); pg.wait_for_selector("dialog[open] #f-gruppe")
        L.pruefe(pg.input_value("dialog[open] #f-gruppe") == "RWA Halle", "Klick auf die Karte öffnet die Gruppe"); pg.locator("dialog[open] [data-zu]").first.click(); pg.wait_for_selector("dialog[open]", state="detached")
        pg.click('#sg-karten .sg-karte[data-id="s4"] [data-a="steuerWeg"]'); pg.wait_for_selector("dialog[open]"); ok(pg); ruhe(pg)
        L.pruefe([s["id"] for s in hol(pg, "a1")["steuer"]] == ["s1", "s2", "s3"], "Löschen nach Rückfrage", hol(pg, "a1")["steuer"])
        pg.set_viewport_size({"width": 390, "height": 844}); ruhe(pg)
        xs = pg.evaluate("() => [...document.querySelectorAll('#sg-karten .sg-karte')].map(k => Math.round(k.getBoundingClientRect().left))")
        L.pruefe(len(set(xs)) == 1, "390 px: eine Spalte", xs)
        pg.set_viewport_size({"width": 1280, "height": 950})
        # Prüfung: je Gruppe eine Zeile
        pg.evaluate("async () => { const m = await import('./js/pruefung.js'); m.pruefungStarten('a1', 'Wartung'); }"); pg.wait_for_selector("dialog[open]"); ok(pg); pid = vorgang_offen(pg); ruhe(pg)
        pg.goto(U.host + "/#/pruefung/%s/steuer" % pid); pg.wait_for_selector("#sg-pruefung .sg-zeile")
        L.pruefe(pg.locator("#sg-pruefung .sg-zeile").count() == 3 and pg.locator("#sg-pruefung .einheiten:visible").count() == 0, "je Gruppe eine Zeile, Einheiten zugeklappt")
        alle = pg.locator('[data-a="prSteuerOk"]').bounding_box(); erste = pg.locator("#sg-pruefung .sg-zeile").first.bounding_box()
        L.pruefe(alle["y"] < erste["y"] and "Alle offenen Gruppen i. O." in pg.inner_text('[data-a="prSteuerOk"]'), "„Alle offenen Gruppen i. O.“ oben")
        f = '#sg-pruefung .sg-zeile[data-id="s1"] input[data-cb]'
        pg.fill(f, "def"); pg.wait_for_selector('#sg-pruefung .sg-zeile[data-id="s1"] .cb-liste li'); pg.keyboard.press("Enter"); ruhe(pg)
        e = hol(pg, pid).get("steuer", {}).get("s1", {})
        L.pruefe(e.get("e") == "Defekt" and e.get("einheiten") == {"1": "Defekt", "2": "Defekt", "3": "Defekt"}, "Combobox setzt das Ergebnis für alle Einheiten", e)
        pg.click('#sg-pruefung .sg-zeile[data-id="s1"] [data-a="prSgAuf"]'); pg.wait_for_selector('#sg-pruefung .einheiten[data-id="s1"]')
        pg.select_option('#sg-pruefung select[data-c="prSteuerE"][data-id="s1"][data-n="2"]', "Geprüft"); ruhe(pg)
        e = hol(pg, pid)["steuer"]["s1"]
        L.pruefe(e["einheiten"]["2"] == "Geprüft" and e["e"] == "Defekt", "⌄: Einheit einzeln, Gesamt = schlechtestes", e)
        pg.click('[data-a="prSteuerOk"]'); ruhe(pg)
        P = hol(pg, pid)["steuer"]
        L.pruefe(P["s2"]["e"] == "Geprüft" and P["s3"]["e"] == "Geprüft" and P["s1"]["e"] == "Defekt", "„Alle offenen Gruppen i. O.“ setzt nur offene", P)
        kette = pg.locator("#sg-kette").bounding_box(); letzte = pg.locator("#sg-pruefung .sg-zeile").last.bounding_box()
        L.pruefe(kette["y"] > letzte["y"] and pg.locator('#sg-kette [data-c="prSteuerKette"]').count() == 3, "funktionale Kette am Listenende, je Gruppe ein Haken")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
