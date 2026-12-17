"""Browsertest – Nacharbeiten 1.10.0: TAB-Rückfrage „wie Objekt/Ort“, Ortszuordnung ohne Ort, Checkliste bei alter IBN,
Kennzahlen (Tausenderpunkt, Links), Abbrechen bleibt im Auftrag, abgeschlossene Wartung im Auftrag ohne eigenen Titel. Aufruf: python tests/browser_nacharbeiten.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, speichere, warte, ok

L = Lauf("Nacharbeiten 1.10.0")
U = aufbauen(weitere=(
    {"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Halle", "datum": "2026-12-01", "status": "offen"}},
    {"id": "eu", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "unterweisung", "datum": "2026-12-08", "status": "offen", "tab": "peine", "ck_u_aufbau_plaene": {"an": True}}},
    {"id": "pa", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-11-02"], "datum": "2026-11-02", "status": "laufend", "techniker": ["Ada Admin"]}},
    {"id": "pw", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "status": "laufend"}},
    {"id": "pz", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "Wartung", "jahr": "2026", "quartal": "3", "datum": "2026-09-10", "status": "abgeschlossen", "protokoll": "<p>Protokoll</p>", "ergebnis": "ok"}},
    {"id": "bz", "art": "buchung", "basis": 0, "felder": {"auftrag": "au9", "vorgang": "eu", "anlage": "a1", "typ": "stunde", "datum": "2026-12-05", "techniker": "Ada Admin", "std": 1234.5, "nachweis": "offen"}},
))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/auftrag/au9/phase-eu/checkliste"); pg.wait_for_selector('[data-a="ckTabZurueck"]')
        pg.click('[data-a="ckTabZurueck"]'); pg.wait_for_timeout(400)
        L.pruefe(pg.locator("dialog[open]").count() == 1, "„wie Objekt/Ort“: Rückfrage, wenn schon Punkte bearbeitet sind")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        L.pruefe(hol(pg, "eu").get("tab") == "peine", "Abbruch der Rückfrage: TAB bleibt")
        L.pruefe("TAB Landkreis Peine 06/2025" in pg.inner_text("#ph-checkliste"), "TAB-Punkte mit Stand gekennzeichnet")
        pg.goto(U.host + "/#/auftrag/au9/phase-pa"); pg.wait_for_selector(".phasenkopf")
        L.pruefe(pg.locator('#ph-abschnitte a[data-abschnitt="checkliste"]').count() == 0, "alte IBN (ohne ckab): kein Abschnitt Checkliste")
        pg.goto(U.host + "/#/auftrag/au9/phase-eu/ueberblick"); pg.wait_for_selector("#ph-kennzahlen")
        L.pruefe(pg.locator('#ph-kennzahlen [data-k="stunden"]').get_attribute("class").find("null") < 0, "Kennzahl mit Tausenderpunkt nicht grau", pg.inner_text("#ph-kennzahlen"))
        L.pruefe(pg.locator('#ph-kennzahlen [data-k="material"]').get_attribute("href") == "#/auftrag/au9/material/eu", "Unterweisung: „Material“ führt zu Auftrag › Material, gefiltert auf die Phase (16.12.2026, 1.0b)", pg.locator('#ph-kennzahlen [data-k="material"]').get_attribute("href"))
        pg.goto(U.host + "/#/auftrag/au9"); pg.wait_for_selector("#au-kennzahlen")
        L.pruefe(all(pg.locator('#au-kennzahlen [data-k="%s"]' % k).get_attribute("href") for k in ("dokumente", "maengel")), "Auftrag: alle Kennzahlen verlinkt")
        pg.goto(U.host + "/#/auftrag/au9/phase-pz"); pg.wait_for_selector(".phasenkopf"); pg.wait_for_timeout(500)
        L.pruefe(pg.locator("#ph-inhalt h1, #ph-inhalt .vorgangstitel").count() == 0 and pg.locator('.phasenkopf [data-a="prDruck"]').count() == 1, "abgeschlossene Wartung im Auftrag: Knöpfe im Kopf, kein eigener Titel")
        pg.goto(U.host + "/#/auftrag/au9/phase-pw/schritte"); pg.wait_for_selector(".phasenkopf details.mehr.punkte")
        pg.click(".phasenkopf details.mehr.punkte summary"); pg.click('.phasenkopf [data-a="prAbbrechen"]'); pg.wait_for_selector("dialog[open]"); pg.click("dialog[open] button.primaer")
        pg.wait_for_timeout(600)
        L.pruefe(pg.evaluate("location.hash").startswith("#/auftrag/au9"), "Abbrechen bleibt im Auftrag", pg.evaluate("location.hash"))
        pg.goto(U.host + "/#/einstellungen/checklisten"); pg.wait_for_selector("#tz-ort")
        pg.fill("#tz-ort", "30974"); pg.click('[data-a="tzNeu"]'); pg.wait_for_timeout(400)
        L.pruefe(not any(k == "o_" for k in (hol(pg, "tabzuordnung") or {}).keys()), "Zuordnung ohne Ortsnamen abgelehnt", hol(pg, "tabzuordnung"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
