"""Browsertest 1.9.0 – Auftrag mit Phasen (Spec B1–B3): Reiter, Phasenreiter, Abschnitte, Umleitung alter Links.
Aufruf: python tests/browser_auftrag_phasen.py [teil]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, speichere, warte, ok

L = Lauf("Auftrag mit Phasen 1.9.0")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
U = aufbauen(weitere=(
    {"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Neubau Halle", "datum": "2026-12-01", "status": "offen", "positionen": []}},
    {"id": "e91", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "titel": "Kabel", "datum": "2026-12-02", "status": "offen", "techniker": "Anna Admin"}},
    {"id": "e92", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "titel": "Melder", "datum": "2026-12-05", "status": "offen"}},
    {"id": "e93", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "unterweisung", "titel": "Betreiber", "datum": "2026-12-08", "status": "offen"}},
    {"id": "p91", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-09", "status": "laufend"}},
    {"id": "b91", "art": "buchung", "basis": 0, "felder": {"auftrag": "au9", "vorgang": "e91", "anlage": "a1", "typ": "stunde", "datum": "2026-12-02", "techniker": "Anna Admin", "std": 3.5, "nachweis": "offen"}},
    {"id": "m91", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "vorgang": "e92", "text": "Melder fehlt", "status": "offen"}},
    {"id": "t92", "art": "termin", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "vorgang": "e93", "art": "Unterweisung", "datum": "2099-01-15", "zeit": "09:00"}},
    {"id": "t91", "art": "termin", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "vorgang": "e92", "art": "Montage", "datum": "2026-12-05", "zeit": "08:00"}},
))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        if TEIL in ("alle", "reiter"):
            pg.goto(U.host + "/#/auftrag/au9"); pg.wait_for_selector("#au-reiter")
            pg.wait_for_selector("#au-inhalt #au-anlagen")
            r = pg.locator("#au-reiter a").all_inner_texts()
            L.pruefe(r == ["Übersicht", "Termine", "Pläne", "Errichtung / Montage", "Errichtung / Montage 2", "Unterweisung", "Gesamt"], "Reiter in Reihenfolge, Phasen nach Datum mit laufender Nummer", r)
            L.pruefe(pg.locator("#au-reiter a.aktiv").inner_text() == "Übersicht" and pg.locator("#au-inhalt #au-anlagen").count() == 1, "Übersicht ist Startreiter")
            pg.click('#au-reiter a[data-reiter="termine"]'); pg.wait_for_selector("#au-termine")
            L.pruefe("Errichtung / Montage 2" in pg.inner_text("#au-termine"), "Termine mit Phase", pg.inner_text("#au-termine"))
            pg.click('#au-reiter a[data-reiter="phase-e92"]'); warte(pg, "(document.querySelector('.phasenkopf h2') || {}).innerText?.startsWith('Errichtung / Montage 2')")
            a = pg.locator("#ph-abschnitte a").all_inner_texts()
            L.pruefe(a == ["Überblick", "Bericht", "Aufgaben", "Zeiten", "Material", "Dokumente", "Notizen", "Bemerkungen", "Mängel"], "Abschnitte der Montage", a)
            L.pruefe("Melder" in pg.inner_text(".phasenkopf") and "A-9" not in pg.inner_text(".phasenkopf"), "Phasenkopf ohne Auftragsdaten", pg.inner_text(".phasenkopf"))
            pg.click('#ph-abschnitte a[data-abschnitt="bericht"]'); pg.wait_for_selector("#ph-inhalt #esf")
            L.pruefe(pg.locator("#ph-abschnitte a.aktiv").inner_text() == "Bericht" and pg.locator("#ph-inhalt .pfad").is_hidden(), "Bericht = bisheriges Einsatzformular, ohne eigenen Pfad")
            pg.click('#au-reiter a[data-reiter="phase-e93"]'); warte(pg, "(document.querySelector('.phasenkopf h2') || {}).innerText?.startsWith('Unterweisung')")
            a = pg.locator("#ph-abschnitte a").all_inner_texts()
            L.pruefe("Checkliste" in a and "Mängel" not in a, "Unterweisung: Checkliste, keine Mängel", a)
        if TEIL in ("alle", "uebersicht"):
            pg.goto(U.host + "/#/auftrag/au9/uebersicht"); pg.wait_for_selector("#au-daten")
            d = pg.inner_text("#au-daten")
            L.pruefe("Musterbau GmbH" in d and "Musterbau Halle" in d and "4711" in d and "A-9" in d and "Neubau Halle" in d, "Übersicht: Kunde, Objekt, Anlage, Nummer, Titel", d)
            L.pruefe(pg.locator("#au-daten dd", has_text="–").count() >= 2 and pg.locator("#au-daten input").count() == 0, "Übersicht nur lesen, leere Werte als „–“", d)
            k = pg.inner_text("#au-kennzahlen")
            L.pruefe("3,5" in k and "Mängel offen" in k, "Kennzahlen: Stunden, offene Mängel der Phasen", k)
            L.pruefe(pg.locator("#au-kennzahlen .kachel", has_text="Mängel offen").locator("b").inner_text() == "1", "1 offener Mangel (Phase Montage 2)", k)
            ph = pg.inner_text("#au-phasen")
            L.pruefe("Unterweisung" in ph and "15.01.2099" in ph and "Errichtung / Montage 2" in ph, "Phasenliste mit nächstem Termin", ph)
            L.pruefe("15.01.2099" in pg.inner_text("#au-naechste") and pg.locator("#au-anlagen").count() == 1, "nächste Termine, Anlagenkarte bleibt", pg.inner_text("#au-naechste"))
            pg.click('#au-reiter a[data-reiter="gesamt"]'); pg.wait_for_selector("#au-inhalt #au-stunden")
            L.pruefe("3,5" in pg.inner_text("#au-stunden") and pg.locator("#au-inhalt #au-material").count() == 1, "Gesamt: Stunden und Material über alle Phasen", pg.inner_text("#au-stunden"))
            pg.goto(U.host + "/#/auftrag/au9/uebersicht"); pg.wait_for_selector("#au-phasen")
            pg.click('#au-phasen [data-a="auVorgang"]'); pg.wait_for_selector("dialog[open] #vg-art")
            pg.select_option("dialog[open] #vg-art", "stoerung"); ok(pg)
            pg.wait_for_selector("dialog[open]"); ok(pg)
            warte(pg, "location.hash.includes('/phase-') && location.hash.endsWith('/bericht')")
            vid = pg.evaluate("location.hash.split('phase-')[1].split('/')[0]")
            e = hol(pg, vid)
            L.pruefe(e and e.get("auftrag") == "au9" and e.get("art") == "stoerung", "＋ Phase: Störungseinsatz am Auftrag, Sprung in den neuen Reiter", e)
            L.pruefe("Störungseinsatz" in pg.inner_text("#au-reiter"), "neuer Reiter erscheint", pg.inner_text("#au-reiter"))
        if TEIL in ("alle", "umleitung"):
            pg.goto(U.host + "/#/einsatz/e91"); warte(pg, "location.hash === '#/auftrag/au9/phase-e91/bericht'")
            L.pruefe(pg.evaluate("location.hash") == "#/auftrag/au9/phase-e91/bericht", "alter Einsatzlink → Phasenreiter, Abschnitt Bericht", pg.evaluate("location.hash"))
            pg.goto(U.host + "/#/pruefung/p91"); pg.wait_for_selector("#pinhalt")
            L.pruefe(pg.evaluate("location.hash").startswith("#/pruefung/p91"), "Wartung ohne Auftrag bleibt eigene Seite", pg.evaluate("location.hash"))
            speichere(pg, "pruefung", "p91", {"auftrag": "au9"})
            pg.goto(U.host + "/#/pruefung/p91/maengel"); warte(pg, "location.hash.startsWith('#/auftrag/')")
            pg.wait_for_selector("#ph-inhalt #pinhalt")
            L.pruefe(pg.evaluate("location.hash") == "#/auftrag/au9/phase-p91/maengel" and pg.locator("#ph-abschnitte a.aktiv").inner_text() == "Mängel", "Wartung mit Auftrag: Schrittlink → Phasenreiter, Abschnitt Mängel", pg.evaluate("location.hash"))
            pg.click('#ph-inhalt .seitenmenue a[href$="/abschluss"]'); warte(pg, "location.hash === '#/auftrag/au9/phase-p91/abschluss' && !!document.querySelector('#ph-abschnitte a.aktiv[data-abschnitt=abschluss]')")
            pg.wait_for_selector("#ph-abschnitte a.aktiv")
            L.pruefe(pg.evaluate("location.hash") == "#/auftrag/au9/phase-p91/abschluss" and pg.locator("#ph-abschnitte a.aktiv").inner_text() == "Abschluss", "Schritt der Prüfung bleibt im Auftrag", pg.evaluate("location.hash"))
            pg.set_viewport_size({"width": 390, "height": 800}); pg.goto(U.host + "/#/auftrag/au9"); pg.wait_for_selector("#au-reiter")
            bb = pg.locator("#au-reiter").bounding_box(); ib = pg.locator("#au-inhalt").bounding_box()
            L.pruefe(bb["y"] < ib["y"], "Handy: Reiter oben", [bb, ib])
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
