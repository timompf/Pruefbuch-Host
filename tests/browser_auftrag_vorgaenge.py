"""Browsertest 1.7.0 (B2/B3): Auftragsseite – Abschnitt „Verknüpft“ nach Anlage, Klick öffnet den Vorgang, „＋ Vorgang“ legt den Vorgang
an der Anlage an und verknüpft ihn. Aufruf: python tests/browser_auftrag_vorgaenge.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, ok, sync_playwright, expect

L = Lauf("Auftrag-Vorgänge")
U = aufbauen(weitere=(
    {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "BMA", "name": "BMZ Büro", "anr": "4712", "gruppen": []}},
    {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1", "a2"], "nummer": "A-100", "titel": "Erweiterung Halle und Büro", "datum": "2026-12-08", "status": "Offen",
                                                            "positionen": [{"pid": "p1", "anz": "40", "einheit": "Stk.", "artikel": "Rauchmelder"}, {"pid": "p2", "anz": "24", "einheit": "h", "artikel": "Montage"}]}},
    {"id": "pi1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Inbetriebnahme", "auftrag": "au1", "status": "laufend", "datum": "2026-12-08", "tage": ["2026-12-08"], "jahr": 2026, "techniker": ["Ada Admin"]}},
    {"id": "eu1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a2", "art": "unterweisung", "auftrag": "au1", "status": "offen", "datum": "2026-12-09", "titel": "Unterweisung"}}))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/auftrag/au1"); pg.wait_for_selector("#au-verknuepft")
        L.pruefe(pg.locator('#au-verknuepft .vk-gruppe[data-anlage="a1"]').inner_text().count("Inbetriebnahme") == 1, "IBN unter Anlage 1")
        L.pruefe("Unterweisung" in pg.locator('#au-verknuepft .vk-gruppe[data-anlage="a2"]').inner_text(), "Unterweisung unter Anlage 2")
        pg.click('#au-verknuepft [data-vg="eu1"]'); warte(pg, "location.hash.endsWith('/phase-eu1/bericht')"); L.gut("Klick öffnet den Vorgang (1.9.0: als Phasenreiter, Abschnitt Bericht)")
        pg.goto(U.host + "/#/auftrag/au1"); pg.wait_for_selector("#au-verknuepft")
        pg.click('[data-a="auVorgang"]'); pg.select_option("dialog[open] #vg-anlage", "a2"); pg.select_option("dialog[open] #vg-art", "ibn"); ok(pg)
        pg.wait_for_selector("dialog[open]"); expect(pg.locator("dialog[open]")).to_contain_text("A-100"); ok(pg)
        warte(pg, "location.hash.includes('/phase-')"); pid = pg.evaluate("location.hash.split('phase-')[1].split('/')[0]")   # 1.9.0: IBN mit Auftrag öffnet als Phasenreiter
        pr = hol(pg, pid)
        L.pruefe(pr["anlage"] == "a2" and pr["auftrag"] == "au1", "neue IBN an Anlage 2, mit Auftrag verknüpft", pr)
        pg.goto(U.host + "/#/auftrag/au1"); pg.wait_for_selector("#au-verknuepft")
        L.pruefe("Inbetriebnahme" in pg.locator('#au-verknuepft .vk-gruppe[data-anlage="a2"]').inner_text(), "erscheint unter Anlage 2 im Abschnitt „Verknüpft“")
        pg.goto(U.host + "/#/anlage/a2/notizen"); pg.wait_for_selector("table.k-auftrag")
        L.pruefe("A-100" in pg.locator("table.k-auftrag").inner_text(), "Auftrag erscheint auch bei Anlage 2")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
