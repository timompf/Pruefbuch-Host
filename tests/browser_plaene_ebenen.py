"""Browsertest 1.9.0 – Pläne beim Objekt mit frei angelegten Ebenen (Spec B8). Aufruf: python tests/browser_plaene_ebenen.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte, ok

L = Lauf("Pläne und Ebenen 1.9.0")
U = aufbauen(weitere=(
    {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "EMA", "name": "EMZ Halle", "anr": "4712"}},
    {"id": "au7", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-7", "titel": "Erweiterung", "datum": "2026-12-01", "status": "offen"}},
    {"id": "e71", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au7", "art": "errichtung", "titel": "Montage", "datum": "2026-12-02", "status": "offen"}},
    {"id": "e72", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au7", "art": "abnahme", "titel": "SV", "datum": "2026-12-09", "status": "offen"}},
    {"id": "m71", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "text": "Brandschott offen", "status": "offen", "bezug": {"typ": "frei"}}},
    {"id": "pl1", "art": "plan", "basis": 0, "felder": {"anlage": "a1", "objekt": "o1", "name": "Grundriss EG", "seiten": [], "ebenen": ["melder", "messpunkt", "notiz"]}},
    {"id": "mk1", "art": "marker", "basis": 0, "felder": {"plan": "pl1", "anlage": "a1", "seite": 1, "x": 0.2, "y": 0.2, "ebene": "melder", "ref": "1/1", "typ": "ORM", "darstellung": "symbol"}},
    {"id": "mk2", "art": "marker", "basis": 0, "felder": {"plan": "pl1", "anlage": "a1", "seite": 1, "x": 0.3, "y": 0.3, "ebene": "notiz", "art": "notiz", "form": "linie", "pkt": [[0.3, 0.3], [0.6, 0.3]], "notiz": "Trasse"}},
))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a2/plaene"); warte(pg, "document.querySelector('#haupt') && document.querySelector('#haupt').innerText.includes('Grundriss EG')")
        L.gut("Plan des Objekts erscheint auch bei der zweiten Anlage des Objekts")
        pg.goto(U.host + "/#/auftrag/au7/plaene"); pg.wait_for_selector("#au-plaene")
        L.pruefe("Grundriss EG" in pg.inner_text("#au-plaene") and "Musterbau Halle" in pg.inner_text("#au-plaene"), "Reiter Pläne im Auftrag: Plan mit Objekt", pg.inner_text("#au-plaene"))
        pg.click('#au-plaene a[data-plan="pl1"]'); pg.wait_for_selector("#pl-ebenen")
        L.pruefe([x.strip() for x in pg.locator("#pl-ebenen .schalter").all_inner_texts()] == ["Melder", "Messpunkte", "Notizen"], "feste Ebenen als Ebenen", pg.locator("#pl-ebenen .schalter").all_inner_texts())
        L.pruefe(pg.locator('#pl-svg [data-marker="mk1"]').count() == 1 and pg.locator('#pl-svg [data-marker="mk2"]').count() == 0, "alter Marker sichtbar, Linie (noch nicht gebaut) übergangen")
        # Ebene anlegen
        pg.click('[data-a="plEbeneNeu"]'); pg.wait_for_selector("dialog[open] #eb-name")
        pg.fill("dialog[open] #eb-name", "Mängel Montage"); pg.select_option("dialog[open] #eb-art", "mangel"); pg.select_option("dialog[open] #eb-vorgang", "e71"); ok(pg)
        warte(pg, "document.querySelector('#pl-ebenen') && document.querySelector('#pl-ebenen').innerText.includes('Mängel Montage')")
        pl = hol(pg, "pl1"); eb = [(k, v) for k, v in pl.items() if k.startswith("eb_")]
        L.pruefe(len(eb) == 1 and eb[0][1]["art"] == "mangel" and eb[0][1]["vorgang"] == "e71" and eb[0][1]["name"] == "Mängel Montage", "Ebene als Feld am Plan", eb)
        ebid = eb[0][0][3:]
        # Marker auf der neuen Ebene
        pg.check("#pl-setzen"); pg.select_option("#pl-ebene", ebid)
        bb = pg.locator("#pl-svg").bounding_box(); pg.mouse.click(bb["x"] + bb["width"] * 0.5, bb["y"] + bb["height"] * 0.5)
        pg.wait_for_selector("dialog[open] #mk-ref"); pg.select_option("dialog[open] #mk-ref", "m71"); ok(pg)
        warte(pg, "document.querySelectorAll('#pl-svg [data-marker]').length === 2")
        mk = [m for m in liste(pg, "marker") if m.get("ref") == "m71"]
        L.pruefe(len(mk) == 1 and mk[0]["ebene"] == ebid and mk[0]["art"] == "mangel" and mk[0]["form"] == "punkt", "Mangel-Marker auf eigener Ebene", mk)
        # ausblenden
        pg.uncheck('#pl-ebenen .schalter[data-id="%s"]' % ebid); warte(pg, "document.querySelectorAll('#pl-svg [data-marker]').length === 1")
        L.gut("Ebene ausblenden")
        pg.check('#pl-ebenen .schalter[data-id="%s"]' % ebid); warte(pg, "document.querySelectorAll('#pl-svg [data-marker]').length === 2")
        # Ebenen einer anderen Phase
        pg.goto(U.host + "/#/plan/pl1?vorgang=e72"); pg.wait_for_selector("#pl-ebenen")
        L.pruefe("Mängel Montage" not in pg.inner_text("#pl-ebenen") and pg.locator('#pl-svg [data-marker="%s"]' % mk[0]["id"]).count() == 0, "Plan aus Phase SV: Ebene der Montage nicht dabei")
        pg.goto(U.host + "/#/auftrag/au7/phase-e71/ueberblick"); pg.wait_for_selector("#ph-plaene")
        pg.click("#ph-plaene a"); pg.wait_for_selector("#pl-ebenen")
        L.pruefe("Mängel Montage" in pg.inner_text("#pl-ebenen") and "dieses Schritts" in pg.inner_text(".planleiste"), "Plan aus Phase Montage: mit ihrer Ebene", pg.inner_text(".planleiste"))
        # Öffnen des verknüpften Mangels
        g = pg.locator('#pl-svg [data-marker="%s"]' % mk[0]["id"]); g.dispatch_event("pointerdown"); g.dispatch_event("pointerup")   # ohne Planbild ist die Fläche winzig: Antippen per Ereignis
        pg.wait_for_selector('dialog[open] button[value="oeffnen"]')
        L.pruefe("Brandschott offen" in pg.inner_text("dialog[open] h2"), "Markerdialog nennt den Mangel", pg.inner_text("dialog[open] h2"))
        pg.click('dialog[open] button[value="oeffnen"]'); warte(pg, "location.hash === '#/anlage/a1/maengel'")
        L.gut("Öffnen führt zum Mangel")
        # Planstand übernimmt alle Ebenen
        k = pg.evaluate("async () => { const m = await import('./js/planeditor.js'), s = await import('./js/speicher.js'); const ids = m.planstandKopieren('a1', 'Test'); return s.hol(ids[0]); }")
        L.pruefe(any(x.startswith("eb_") for x in k) and k.get("objekt") == "o1" and k.get("gesperrt"), "Planstand-Kopie mit allen Ebenen", k)
        fe = [x for x in pg.fehler if "setPointerCapture" not in x]   # Folge des künstlichen Antippens
        L.pruefe(not fe, "keine Skriptfehler", fe)
        b.close()
finally:
    U.ende()
L.ende()
