"""Browsertest – Auftragsblatt und Sammlung (Auftragskette Stufe 1, Entwurf 18.12.2026, Abschnitt 3).
Aufruf: python tests/browser_auftragsblatt.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, daten_auf, aufbauen, browser, warte

L = Lauf("Auftragsblatt und Sammlung")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle"}, weitere=(
    E("auB", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-500", "titel": "Netzteil tauschen", "datum": "2026-12-10", "status": "Beauftragt", "techniker": "Ada Admin",
                         "text": "Netzteil der Zentrale tauschen <b>heute</b>", "massnahme": "Störung Netzteil seit Montag", "besonderheiten": "Zugang nur mit Ausweis", "notiz": "Kunde ruft vorher an", "zeit": "3 h",
                         "positionen": [{"pid": "p1", "anz": "1", "einheit": "Stk.", "artikel": "Netzteil 24 V"}],
                         "no_n2": {"id": "n2", "art": "frei", "text": "Schlüssel abgeholt", "ts": "2026-12-10T08:00:00.000Z"}}),
    E("eB1", "einsatz", {"anlage": "a1", "auftrag": "auB", "art": "instandsetzung", "titel": "Tausch Netzteil", "datum": "2026-12-11", "status": "offen", "techniker": "Ada Admin",
                         "no_n1": {"id": "n1", "art": "frei", "text": "Hubsteiger bestellen", "ts": "2026-12-11T08:00:00.000Z"}}),
    E("eB2", "einsatz", {"anlage": "a1", "auftrag": "auB", "art": "abnahme", "titel": "Abnahme", "datum": "2026-12-12", "status": "offen"}),
    E("mB1", "mangel", {"anlage": "a1", "vorgang": "eB1", "text": "Akku überaltert", "status": "offen", "datum": "2026-12-11"}),
    E("mB2", "mangel", {"anlage": "a1", "vorgang": "eB2", "text": "Beschriftung fehlt", "status": "offen", "datum": "2026-12-12"}),
    E("tB1", "termin", {"anlage": "a1", "auftrag": "auB", "datum": "2099-01-15", "zeit": "09:00", "art": "Einsatz", "techniker": "Ada Admin", "erledigt": False}),
    E("auL", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-501", "titel": "Fast leer", "datum": "2026-12-10", "status": "Beauftragt", "positionen": []}),
))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, 390)
        pg.evaluate("async () => { const m = await import('./js/speicher.js'); m.speichere('objekt', 'o1', { zone: '2', kontakte: [{ name: 'Herr Vorort', funktion: 'Hausmeister', telefon: '0511 123456', haupt: true }] }); }")
        pg.goto(U.host + "/#/auftrag/auB"); pg.wait_for_selector("#au-blatt")
        Z = pg.locator("#au-blatt dt").all_inner_texts()
        L.pruefe(Z == ["Zu tun", "Grund", "Achtung", "Geplant", "Vor Ort", "Kunde", "Ort", "Notiz"], "Blatt zeigt Zu tun, Grund, Achtung, Geplant, Vor Ort, Kunde, Ort, Notiz (ohne Material, Vorgabe 29.12.2026)", Z)
        t = pg.inner_text("#au-blatt")
        L.pruefe(all(x in t for x in ("Netzteil der Zentrale tauschen <b>heute</b>", "Störung Netzteil seit Montag", "Zugang nur mit Ausweis", "15.01.2099", "09:00", "Herr Vorort", "Werkweg 5", "Kunde ruft vorher an")), "Inhalte des Arbeitsauftrags; HTML erscheint als Text", t)
        L.pruefe(pg.locator('#au-blatt a[href="tel:0511123456"]').count() == 1, "Vor Ort: Telefonnummer antippbar")
        karte = pg.locator('#au-blatt a[data-karte]').get_attribute("href") or ""
        L.pruefe(karte.startswith("geo:") and "Werkweg" in karte and "Hannover" in karte, "Ort mit Verweis „Karte“ (geo: mit Anschrift)", karte)
        L.pruefe("Netzteil 24 V" not in t and pg.locator('#au-kennzahlen [data-k="material"]').inner_text().count("1 Position beauftragt") == 1, "Material steht in der Kachel, nicht in den Kopfdaten", t)
        daten_auf(pg)
        L.pruefe("Fahrzone" not in t and pg.locator("#au-fahrzone").count() == 1 and pg.inner_text("#au-fahrzone").startswith("2"), "die Fahrzone steht einmal – in den Auftragsdaten, nicht noch einmal im Blatt", pg.inner_text("#au-fahrzone"))
        L.pruefe("ablegen" not in t, "keine Zeile „Dokumentation … ablegen“")
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: nichts läuft über")
        # ---------- Sammlung
        s = pg.inner_text("#au-sammlung")
        L.pruefe("Mängel 2" in s.replace("\n", " ") and "Notizen 2" in s.replace("\n", " "), "Zähler: Mängel 2, Notizen 2", s)
        pg.click('#au-sammlung [data-sammlung="maengel"] summary')
        R = pg.locator('#au-sammlung [data-sammlung="maengel"] li').all_inner_texts()
        L.pruefe(len(R) == 2 and "Akku überaltert" in R[0] and "Instandsetzung" in R[0] and "Sachverständigenabnahme" in R[1], "Liste der Mängel: zwei Zeilen, jede mit ihrem Schritt", R)
        pg.click('#au-sammlung [data-sammlung="notizen"] summary')
        R = pg.locator('#au-sammlung [data-sammlung="notizen"] li').all_inner_texts()
        L.pruefe(len(R) == 2 and any("Hubsteiger" in x and "Instandsetzung" in x for x in R) and any("Schlüssel abgeholt" in x and "Arbeiten" in x for x in R), "Notizen des Auftrags und seiner Schritte, ohne Phase → Arbeiten", R)
        pg.context.set_offline(True)
        pg.click('#au-sammlung [data-sammlung="fotos"] summary'); pg.wait_for_selector('#au-sammlung [data-sammlung="fotos"] .mut')
        warte(pg, "!document.querySelector('#au-sammlung [data-sammlung=\"fotos\"]').textContent.includes('Lade …')")   # erst prüfen, wenn das Laden beendet ist (der Test lief unter Last zu früh)
        L.pruefe("nur bereits geladene Dateien" in pg.inner_text('#au-sammlung [data-sammlung="fotos"]'), "ohne Verbindung: Fotos mit Hinweis „nur bereits geladene Dateien“", pg.inner_text('#au-sammlung [data-sammlung="fotos"]'))
        pg.context.set_offline(False)
        pg.locator('#au-sammlung [data-sammlung="maengel"] li a').first.click(); warte(pg, "location.hash.includes('/phase-eB1')"); L.gut("Tipp auf die Zeile öffnet den Schritt")
        # ---------- leere Felder erzeugen keine Zeile
        pg.goto(U.host + "/#/auftrag/auL"); pg.wait_for_selector("#au-blatt")
        Z = pg.locator("#au-blatt dt").all_inner_texts()
        L.pruefe(Z == ["Vor Ort", "Kunde", "Ort"] and pg.locator("#au-sammlung details").count() == 0, "fast leerer Auftrag: nur Vor Ort, Kunde und Ort, keine leeren Zeilen, keine leere Sammlung", Z)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
