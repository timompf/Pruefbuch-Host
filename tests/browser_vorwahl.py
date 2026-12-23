"""Browsertest – Entscheidung 20.12.2026 (Befunde Teil G, C1 und C2): Auftragsnummer wird vorgeschlagen; ein neuer Einsatz ist mit dem einzigen offenen
Auftrag der Anlage vorgewählt. Aufruf: python3 tests/browser_vorwahl.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte, ok, ruhe

L = Lauf("Auftragsnummer und Auftragsvorwahl")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"techniker": "Tom Tech"}, weitere=(
    E("auA", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-0099", "titel": "Erweiterung Lager", "datum": "2026-12-01", "angelegt": "2026-12-01 08:00:00", "status": "Beauftragt", "positionen": []}),
    E("auI", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "INT-2026-0007", "intern": True, "titel": "Wartung", "datum": "2026-12-15", "angelegt": "2026-12-15 08:00:00", "status": "Beauftragt", "positionen": []}),
))

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---------- C2: genau ein offener Auftrag an der Anlage → vorgewählt, änderbar
        pg.goto(U.host + "/#/anlage/a1/einsaetze"); pg.wait_for_selector('#an-vorgang'); pg.click('#an-vorgang > summary'); pg.click('#an-vorgang [data-art="instandsetzung"]'); pg.wait_for_selector("dialog[open] #es-auftrag")
        L.pruefe(pg.input_value("dialog[open] #es-auftrag") == "auA" and "einzige offene Auftrag" in pg.inner_text("dialog[open] #es-auhinweis"), "Neuer Einsatz: der einzige offene Auftrag der Anlage ist vorgewählt, mit Hinweis", pg.input_value("dialog[open] #es-auftrag"))
        L.pruefe(pg.locator('dialog[open] #es-auftrag option[value=""]').count() == 1, "„ohne Auftrag“ bleibt wählbar")
        ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        e1 = [x for x in liste(pg, "einsatz") if x.get("anlage") == "a1"]
        L.pruefe(len(e1) == 1 and e1[0].get("auftrag") == "auA" and len([x for x in liste(pg, "auftrag") if x.get("intern")]) == 1, "der Einsatz hängt am vorgewählten Auftrag, es entsteht kein interner Auftrag", [x.get("auftrag") for x in e1])
        pg.goto(U.host + "/#/anlage/a1/einsaetze"); pg.wait_for_selector('#an-vorgang'); pg.click('#an-vorgang > summary'); pg.click('#an-vorgang [data-art="instandsetzung"]'); pg.wait_for_selector("dialog[open] #es-auftrag")
        pg.select_option("dialog[open] #es-auftrag", ""); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        L.pruefe(len([x for x in liste(pg, "auftrag") if x.get("intern")]) == 2, "abgewählt: wie bisher entsteht ein interner Auftrag")
        # ---------- C1: Auftragsnummer vorgeschlagen
        pg.goto(U.host + "/#/anlage/a1/notizen"); pg.wait_for_selector('[data-a="auftragNeu"]'); ruhe(pg); pg.click('[data-a="auftragNeu"]'); pg.wait_for_selector("dialog[open] #f-nummer")
        L.pruefe(pg.input_value("dialog[open] #f-nummer") == "A-2026-0100", "Auftrag anlegen: nächste Nummer nach dem letzten Auftrag (führende Nullen bleiben, interne Aufträge zählen nicht)", pg.input_value("dialog[open] #f-nummer"))
        pg.fill("dialog[open] #f-titel", "Zweiter Auftrag"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        L.pruefe([x for x in liste(pg, "auftrag") if x.get("nummer") == "A-2026-0100" and x.get("titel") == "Zweiter Auftrag"], "der Vorschlag wird ohne Tippen übernommen")
        pg.click('[data-a="auftragNeu"]'); pg.wait_for_selector("dialog[open] #f-nummer")
        L.pruefe(pg.input_value("dialog[open] #f-nummer") == "A-2026-0101", "der nächste Auftrag zählt weiter", pg.input_value("dialog[open] #f-nummer"))
        pg.fill("dialog[open] #f-nummer", "K-77"); pg.fill("dialog[open] #f-titel", "Eigene Nummer"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        L.pruefe([x for x in liste(pg, "auftrag") if x.get("nummer") == "K-77"], "eine eigene Nummer lässt sich weiter eintragen")
        # ---------- C2: zwei offene Aufträge → nichts vorgewählt
        pg.goto(U.host + "/#/anlage/a1/einsaetze"); pg.wait_for_selector('#an-vorgang'); pg.click('#an-vorgang > summary'); pg.click('#an-vorgang [data-art="instandsetzung"]'); pg.wait_for_selector("dialog[open] #es-auftrag")
        L.pruefe(pg.input_value("dialog[open] #es-auftrag") == "" and pg.locator("dialog[open] #es-auhinweis").count() == 0, "mehrere offene Aufträge: keiner ist vorgewählt", pg.input_value("dialog[open] #es-auftrag"))
        pg.keyboard.press("Escape")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
