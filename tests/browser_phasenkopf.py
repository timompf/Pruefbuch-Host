"""Browsertest – aufgeräumte Aufträge (Spec 2026-12-11, Teil B): Phasenkopf, eine Abschnittsleiste mit „Mehr“, IBN ohne doppelte
Navigation, Kennzahlenzeile, Seitenleiste mit Phasengruppe, Auswahl auf dem Handy. Aufruf: python tests/browser_phasenkopf.py [teil]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, warte, ok

L = Lauf("Phasenkopf")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
U = aufbauen(weitere=(
    {"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Neubau Halle", "datum": "2026-12-01", "status": "offen"}},
    {"id": "e92", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "titel": "Melder", "datum": "2026-12-05", "status": "offen", "techniker": "Anna Admin"}},
    {"id": "e93", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "unterweisung", "titel": "Betreiber", "datum": "2026-12-08", "status": "abgeschlossen"}},
    {"id": "p96", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-06"], "datum": "2026-12-06", "status": "laufend", "techniker": ["Anna Admin"], "ckab": True}},
    {"id": "p97", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-07"], "datum": "2026-12-07", "status": "laufend", "techniker": ["Anna Admin"], "ckab": True}},
    {"id": "p98", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-11-06"], "datum": "2026-11-06", "status": "abgeschlossen", "techniker": ["Anna Admin"], "protokoll": "<p>Protokoll</p>", "ergebnis": "ok"}},
    {"id": "pw", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "status": "laufend"}},
    {"id": "b92", "art": "buchung", "basis": 0, "felder": {"auftrag": "au9", "vorgang": "e92", "anlage": "a1", "typ": "stunde", "datum": "2026-12-05", "techniker": "Anna Admin", "std": 2, "nachweis": "offen"}},
    {"id": "m91", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "vorgang": "e92", "text": "Melder fehlt", "status": "offen"}},
    {"id": "t91", "art": "termin", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "vorgang": "e92", "art": "Montage", "datum": "2099-12-05", "zeit": "08:00"}},
))
hoehe = lambda pg, sel: pg.locator(sel).evaluate("e => e.getBoundingClientRect().height")   # wartet, bis das Element (nach dem Neuzeichnen) wieder da ist – bounding_box() lieferte unter Last None
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        if TEIL in ("alle", "kopf"):
            pg.goto(U.host + "/#/auftrag/au9/phase-e92"); pg.wait_for_selector(".phasenkopf")
            k = pg.inner_text(".phasenkopf")
            L.pruefe(pg.locator(".phasenkopf h2").count() == 1 and "geplant" in k and "05.12.2026" in k and "Musterbau GmbH › Musterbau Halle" in (pg.get_attribute(".phasenkopf .pk-info", "title") or "") and hoehe(pg, ".phasenkopf") < 80, "Kopf in einer Zeile: Stand, Datum, Anlage; Kunde › Objekt im Hinweistext", [k, hoehe(pg, ".phasenkopf")])
            # Navigationsleiste links (20.12.2026, gewollte Änderung): Abschnitte untereinander, Nebenabschnitte unter einem Trennstrich statt „Mehr“
            sichtbar = [x for x in pg.locator("#ph-abschnitte > a:not(.neben)").all_inner_texts()]
            L.pruefe(sichtbar == ["Angaben", "Bericht", "Mängel"], "Montage (alt): Hauptabschnitte zuerst (Zeiten, Material, Aufgaben am Auftrag)", sichtbar)
            pg.click('#ph-abschnitte a[data-abschnitt="dokumente"]')      # 30.12.2026: unter dem Strich stehen überall nur Pläne und Dokumente
            warte(pg, "location.hash.endsWith('/dokumente') && !!document.querySelector('#ph-dokumente')")
            L.pruefe(pg.locator("#ph-abschnitte a.aktiv").inner_text() == "Dokumente" and pg.locator("#ph-abschnitte a.aktiv.neben").count() == 1, "Nebenabschnitt: sichtbar aktiv")
            pg.goto(U.host + "/#/auftrag/au9/phase-p96"); warte(pg, "(document.querySelector('.phasenkopf h2') || {}).innerText?.startsWith('Inbetriebnahme') && !!document.querySelector('#ph-abschnitte')")   # gleiche Seite: auf den neuen Kopf warten, nicht auf den alten (wackelte unter Last)
            L.pruefe("TAB" in pg.inner_text(".phasenkopf") and "Stadt Hannover" in pg.inner_text(".phasenkopf"), "IBN-Kopf nennt die geltende TAB")
        if TEIL in ("alle", "ibn"):
            pg.goto(U.host + "/#/auftrag/au9/phase-p96/ueberblick"); pg.wait_for_selector("#ph-inhalt #ibk, #ph-inhalt .karte")
            pg.wait_for_timeout(300)
            L.pruefe(pg.locator("#ph-inhalt .seitenmenue").count() == 0, "IBN-Überblick ohne eigene Seitenleiste")
            L.pruefe(pg.locator("#ph-inhalt h1, #ph-inhalt .vorgangstitel").count() == 0, "keine zweite Überschrift „Inbetriebnahme“")
            L.pruefe(pg.locator('.phasenkopf [data-a="ibVorschau"]').count() == 1 and pg.locator('#ph-inhalt [data-a="ibVorschau"]').count() == 0, "„Protokoll ansehen“ im Kopf")
            pg.goto(U.host + "/#/auftrag/au9/phase-p96/pruefpunkte"); pg.wait_for_selector("#pp-abschnitt")
            m = [x.split(" ", 1)[1] for x in pg.locator("#pp-abschnitt option").all_inner_texts()]
            L.pruefe(not any(x.startswith(("Pläne", "Anlage", "Prüfung", "Übersicht", "Schallmessung", "Bericht", "Dokumentation", "Abnahme")) for x in m) and any(x.startswith("Zentrale") for x in m), "Prüfpunkte: Auswahl oben, nur Katalogabschnitte, keine Seitenleiste", m)
            pg.goto(U.host + "/#/ibn/p97/kopf"); pg.wait_for_selector("#ph-abschnitte")
            m = pg.locator("#ph-abschnitte a").all_inner_texts()
            L.pruefe(any(x.startswith("Pläne") for x in m) and any(x.startswith("Anlage") for x in m) and pg.locator("h1").count() == 1 and pg.locator(".phasenkopf").count() == 1 and pg.locator("#haupt .seitenmenue").count() == 0, "IBN ohne Auftrag: Leiste und Kopf wie im Auftrag (30.12.2026)", m)
        if TEIL in ("alle", "ueberblick"):
            pg.goto(U.host + "/#/auftrag/au9/phase-e92/ueberblick"); pg.wait_for_selector("#ph-kennzahlen")
            L.pruefe(hoehe(pg, "#ph-kennzahlen") < 40 and "2 h" in pg.inner_text("#ph-kennzahlen") and pg.locator("#ph-kennzahlen .rot").inner_text().startswith("1"), "Kennzahlenzeile: eine Zeile, Mangel rot", pg.inner_text("#ph-kennzahlen"))
            L.pruefe(pg.locator("#ph-kennzahlen .null").count() >= 1 and "Montage" in pg.inner_text("#ph-naechstes"), "Nullwerte grau, „Als Nächstes“ mit Termin")
            pg.click('#ph-kennzahlen a[href$="/maengel"]'); warte(pg, "location.hash.endsWith('/maengel')")
            pg.goto(U.host + "/#/auftrag/au9"); pg.wait_for_selector("#au-kennzahlen")
            L.pruefe(pg.locator("#au-kennzahlen a.kz").count() == 6, "Auftrag: sechs Kacheln", pg.inner_text("#au-kennzahlen"))
        if TEIL in ("alle", "leiste"):
            # Auftragskette Stufe 1 (19.12.2026): Stand je Schritt; seit 20.12.2026 in der Leiste links, am Handy als Schublade
            pg.goto(U.host + "/#/auftrag/au9"); pg.wait_for_selector("#au-ablauf")
            L.pruefe(pg.locator('#au-ablauf a[data-stand="fertig"][data-reiter="phase-e93"]').count() == 1 and pg.locator('#au-ablauf a[data-reiter="phase-e92"]').get_attribute("data-stand") in ("geplant", "laeuft", "pausiert"), "Leiste: Stand je Schritt")
            pg.set_viewport_size({"width": 412, "height": 900}); pg.wait_for_timeout(300)
            L.pruefe(pg.locator("#an-handy").is_visible() and not pg.locator("#au-ablauf").is_visible() and pg.locator("#au-ablauf details.mehr").count() == 0, "Handy: Zeile mit ☰, Leiste als Schublade, ohne „Mehr“")
            pg.evaluate("document.querySelector('#au-ablauf a[data-reiter=\"phase-e93\"]').click()"); warte(pg, "location.hash.includes('phase-e93') && !!document.querySelector('.phasenkopf')")
            L.pruefe(pg.evaluate("document.documentElement.scrollWidth") <= 412, "Handy: nichts läuft seitlich über", pg.evaluate("document.documentElement.scrollWidth"))
            pg.set_viewport_size({"width": 1280, "height": 900})
        if TEIL in ("alle", "review"):
            pg.goto(U.host + "/#/auftrag/au9/phase-p96/bericht"); pg.wait_for_selector("#ibab")
            L.pruefe(pg.locator('.phasenkopf [data-a="ibVorschau"]').count() == 1, "IBN: Kopfknöpfe auch im Abschnitt Bericht")
            pg.goto(U.host + "/#/auftrag/au9/phase-p98"); pg.wait_for_selector('.phasenkopf [data-a="ibDruck"]')
            L.pruefe(pg.locator('#ph-inhalt [data-a="ibDruck"]').count() == 0 and pg.locator("#ph-inhalt .vorgangstitel, #ph-inhalt h1").count() == 0, "abgeschlossene IBN: Knöpfe im Kopf, kein eigener Titel")
            pg.goto(U.host + "/#/auftrag/au9/phase-pw/schritte"); pg.wait_for_selector("#pp-abschnitt")
            m = pg.locator("#pp-abschnitt option").all_text_contents()
            L.pruefe(not any("Mängel" in x or "Abschluss" in x for x in m) and pg.locator('.phasenkopf [data-a="prVorschau"]').count() == 1 and pg.locator("#ph-inhalt .vorgangstitel, #ph-inhalt h1").count() == 0, "Wartung: Schritte ohne Mängel/Abschluss, Knöpfe im Kopf, kein eigener Titel", m)
            for breite in (1280, 412):
                pg.set_viewport_size({"width": breite, "height": 900}); pg.goto(U.host + "/#/auftrag/au9/phase-p96/ueberblick"); pg.wait_for_selector("details.mehr.punkte:has([data-a=ibVerwerfen])")
                pg.click("details.mehr.punkte:has([data-a=ibVerwerfen]) > summary"); bb = pg.locator("details.mehr.punkte:has([data-a=ibVerwerfen]) .mehr-liste").bounding_box()
                L.pruefe(bb["x"] >= 0 and bb["x"] + bb["width"] <= breite, "⋯-Menü im Bild (%d px)" % breite, bb)
                pg.keyboard.press("Escape")
                pg.mouse.wheel(0, 300); pg.wait_for_timeout(200)
            pg.set_viewport_size({"width": 1280, "height": 900})
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
