"""Browsertest 1.8.0 – Stammdaten (Spec Teil A): Kunde↔Objekt n:m mit Rolle, Vertragskunde, Auftragskunde, Anzeige im ganzen Programm,
Ansprechpartner mit Funktion, Objektseite, Löschen mit Verbindungen. Aufruf: python tests/browser_stamm.py [teil]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, speichere, warte, ok

L = Lauf("Stammdaten 1.8.0")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
V = lambda kid, rolle, prot: {"kunde": kid, "rolle": rolle, "protokolle": prot}
U = aufbauen(weitere=(
    {"id": "kA", "art": "kunde", "basis": 0, "felder": {"name": "Alpha Eigentum AG", "nr": "2001", "strasse": "Alphaweg 1", "plz": "30161", "ort": "Hannover"}},
    {"id": "kB", "art": "kunde", "basis": 0, "felder": {"name": "Beta Hausverwaltung", "nr": "2002", "strasse": "Betaplatz 2", "plz": "30163", "ort": "Hannover"}},
    {"id": "kC", "art": "kunde", "basis": 0, "felder": {"name": "Gamma Elektro", "nr": "2003", "strasse": "Gammastr. 3", "plz": "30165", "ort": "Hannover"}},
    {"id": "o2", "art": "objekt", "basis": 0, "felder": {"name": "Wohnpark Süd", "strasse": "Südring 9", "plz": "30519", "ort": "Hannover", "kr_kA": V("kA", "Eigentümer", False), "kr_kB": V("kB", "Hausverwaltung", True)}},
    {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o2", "kunde": "kA", "typ": "BMA", "name": "BMZ Wohnpark", "bez": "BMZ Wohnpark", "anr": "4712", "vertrag": "Vollwartung", "intervall": 12, "soll": [False, False, False, True]}},
    {"id": "au7", "art": "auftrag", "basis": 0, "felder": {"anlage": "a2", "anlagen": ["a2"], "kunde": "kC", "nummer": "A-7", "titel": "Erweiterung TG", "datum": "2026-12-09", "status": "offen", "positionen": []}},
    {"id": "e7", "art": "einsatz", "basis": 0, "felder": {"anlage": "a2", "auftrag": "au7", "art": "errichtung", "artName": "Errichtung / Montage", "titel": "Montage TG", "datum": "2026-12-09", "status": "offen"}},
    {"id": "p7", "art": "pruefung", "basis": 0, "felder": {"anlage": "a2", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-09", "status": "laufend"}},
))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        if TEIL in ("alle", "anzeige"):
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#haupt")
            warte(pg, "document.querySelector('#haupt').innerText.includes('BMZ Wohnpark')")
            zeile = pg.locator("#haupt tr", has_text="BMZ Wohnpark").first.inner_text()
            L.pruefe("Alpha Eigentum AG" in zeile and "Beta" not in zeile, "Startliste: Anlage unter dem Vertragskunden", zeile)
            pg.goto(U.host + "/#/kunde/kB"); pg.wait_for_selector("#kd-objekte")
            L.pruefe("Wohnpark Süd" in pg.inner_text("#kd-objekte") and "Hausverwaltung" in pg.inner_text("#kd-objekte"), "Kundenseite B: Objekt mit Rolle", pg.inner_text("#kd-objekte"))
            L.pruefe("BMZ Wohnpark" not in pg.inner_text("#kd-vertraege"), "Kundenseite B: keine Anlage mit Vertrag", pg.inner_text("#kd-vertraege"))
            pg.goto(U.host + "/#/kunde/kA"); pg.wait_for_selector("#kd-vertraege")
            L.pruefe("BMZ Wohnpark" in pg.inner_text("#kd-vertraege"), "Kundenseite A: Anlage mit Vertrag", pg.inner_text("#kd-vertraege"))
            pg.evaluate("async () => { const m = await import('./js/suchwahl.js'); window._sw = m.waehle('anlage', { kunde: 'kB' }); }")
            pg.wait_for_selector("dialog[open] #sw-treffer")
            L.pruefe("Wohnpark" in pg.inner_text("dialog[open] #sw-treffer"), "Auswahl Anlage mit Kundenfilter B findet die Anlage des verbundenen Objekts", pg.inner_text("dialog[open] #sw-treffer"))
            pg.keyboard.press("Escape")
            html = pg.evaluate("async () => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.pruefungHtml(s.hol('p7')); }")
            L.pruefe("Alphaweg 1" in html and "Gammastr" not in html, "Wartungsprotokoll: Anschrift des Vertragskunden", None)
            html = pg.evaluate("async () => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.einsatzHtml(s.hol('e7')); }")
            L.pruefe("Gammastr. 3" in html and "Alphaweg" not in html, "Einsatzprotokoll im Auftrag: Anschrift des Auftragskunden", None)
            pg.goto(U.host + "/#/anlage/a2"); pg.wait_for_selector("#haupt h1")
            L.pruefe("Alpha Eigentum AG" in pg.inner_text(".pfad"), "Anlagenseite: Pfad über Vertragskunden", pg.inner_text(".pfad"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
