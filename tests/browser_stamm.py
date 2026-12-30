"""Browsertest 1.8.0 – Stammdaten (Spec Teil A): Kunde↔Objekt n:m mit Rolle, Vertragskunde, Auftragskunde, Anzeige im ganzen Programm,
Ansprechpartner mit Funktion, Objektseite, Löschen mit Verbindungen. Aufruf: python tests/browser_stamm.py [teil]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, speichere, warte, ok
from sicherheit_test import req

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
            # Teil E vom 18.12.2026 (E7): keine zweite Liste „Anlagen mit Wartungsvertrag“ mehr – der Vertrag steht als Marke an der Anlage
            zb = pg.locator("#kd-objekte li", has_text="BMZ Wohnpark").inner_text()
            L.pruefe("Vertrag bei Alpha Eigentum AG" in zb and pg.locator("#kd-objekte .marke.gruen").count() == 0, "Kundenseite B: keine Anlage mit Vertrag bei diesem Kunden", zb)
            pg.goto(U.host + "/#/kunde/kA"); pg.wait_for_selector("#kd-objekte")
            L.pruefe(pg.locator("#kd-objekte li", has_text="BMZ Wohnpark").locator(".marke.gruen", has_text="Vertrag").count() == 1, "Kundenseite A: Anlage mit Vertrag", pg.inner_text("#kd-objekte"))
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
        if TEIL in ("alle", "kontakte"):
            speichere(pg, "kunde", "kA", {"kontakte": [{"name": "Paul Plan", "position": "Projektleiter", "daten": [{"art": "Telefon", "wert": "0511 99"}]}]})
            speichere(pg, "objekt", "o2", {"kontakte": [{"name": "Frau Kurz", "funktion": "Bauleitung", "telefon": "0511 1", "email": "kurz@example.org"}]})
            pg.goto(U.host + "/#/kunde/kA"); pg.wait_for_selector("#kd-kontakte")
            L.pruefe("Projektleiter" in pg.inner_text("#kd-kontakte"), "Kundenseite: bisherige Position erscheint als Funktion", pg.inner_text("#kd-kontakte"))
            pg.click('#kd-kontakte [data-a="kdKontakt"]'); pg.wait_for_selector("dialog[open] #f-funktion")
            L.pruefe(pg.input_value("dialog[open] #f-funktion") == "Projektleiter", "Kontaktdialog: Feld „Funktion“ mit bisheriger Position")
            ok(pg); warte(pg, "true")
            k = hol(pg, "kA")["kontakte"][0]
            L.pruefe(k.get("funktion") == "Projektleiter" and "position" not in k, "Speichern schreibt funktion, entfernt position", k)
            pg.evaluate("async () => { const m = await import('./js/anlage.js'); window._ad = m.auftragDialog(null, 'a2'); }")
            pg.wait_for_selector("dialog[open] #f-nummer")
            pg.fill("dialog[open] #f-nummer", "A-88"); pg.fill("dialog[open] #f-titel", "Umbau Foyer")
            pg.evaluate("async () => { const m = await import('./js/suchwahl.js'); m.setze(document.querySelector('dialog[open] #au-kunde').closest('.suchwahl'), 'kC'); }")
            L.pruefe(pg.locator("dialog[open] #au-kontakt-wahl option", has_text="Frau Kurz").count() == 1 and pg.locator("dialog[open] #au-kontakt-wahl option", has_text="Paul Plan").count() == 1,
                     "Auswahl der Ansprechpartner aus Objekt und Vertragskunde", pg.inner_text("dialog[open] #au-kontakt-wahl"))
            pg.select_option("dialog[open] #au-kontakt-wahl", label=pg.locator("dialog[open] #au-kontakt-wahl option", has_text="Frau Kurz").inner_text())
            pg.click('dialog[open] [data-a="auKontaktDazu"]')
            L.pruefe("Bauleitung" in pg.inner_text("dialog[open] #au-kontakte"), "gewählter Ansprechpartner mit Funktion im Auftrag", pg.inner_text("dialog[open] #au-kontakte"))
            ok(pg); pg.wait_for_timeout(300); ok(pg)   # zweiter Klick: Rückfrage „Kein Techniker eingetragen“
            warte(pg, "!document.querySelector('dialog[open] #f-nummer')")
            au = [x for x in pg.evaluate("async () => { const m = await import('./js/speicher.js'); return JSON.parse(JSON.stringify(m.liste('auftrag'))); }") if x.get("nummer") == "A-88"]
            L.pruefe(au and au[0].get("kunde") == "kC" and au[0].get("kontakte", [{}])[0].get("funktion") == "Bauleitung" and not au[0].get("ansprechpartner"),
                     "Auftrag: Kunde C (nicht mit dem Objekt verbunden) und Ansprechpartner mit Funktion gespeichert", au)
            speichere(pg, "einsatz", "e7", {"auftrag": au[0]["id"]})
            html = pg.evaluate("async () => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.einsatzHtml(s.hol('e7')); }")
            L.pruefe("Frau Kurz (Bauleitung)" in html, "Einsatzprotokoll nennt Ansprechpartner mit Funktion")
        if TEIL in ("alle", "seiten"):
            pg.goto(U.host + "/#/objekt/o2"); pg.wait_for_selector("#ob-kunden")
            t = pg.inner_text("#ob-kunden")
            L.pruefe("Alpha Eigentum AG" in t and "Eigentümer" in t and "Beta Hausverwaltung" in t and "BMZ Wohnpark" in pg.inner_text("#ob-anlagen"), "Objektseite: Kunden mit Rolle und Anlagen", t)
            pg.click('[data-a="obVerbinden"]'); pg.wait_for_selector("dialog[open] #ob-rolle")
            pg.evaluate("async () => { const m = await import('./js/suchwahl.js'); m.setze(document.querySelector('dialog[open] #ob-kunde').closest('.suchwahl'), 'kC'); }")
            pg.fill("dialog[open] #ob-rolle", "Bauherr"); pg.check("dialog[open] #ob-protokolle"); ok(pg)
            warte(pg, "document.querySelector('#ob-kunden') && document.querySelector('#ob-kunden').innerText.includes('Bauherr')")
            o = hol(pg, "o2")
            L.pruefe(o.get("kr_kC") == {"kunde": "kC", "rolle": "Bauherr", "protokolle": True}, "Kunde mit freier Rolle und Haken verbunden", o.get("kr_kC"))
            L.pruefe(pg.locator("dialog[open]").count() == 0 and pg.evaluate("document.querySelectorAll('#ob-rolle-vorschlaege option, datalist option').length") >= 0, "Dialog geschlossen")
            pg.click('#ob-kunden li:has-text("Gamma") [data-a="obRolle"]'); pg.wait_for_selector("dialog[open] #ob-rolle")
            L.pruefe(pg.locator("dialog[open] datalist option[value=Hausverwaltung]").count() == 1, "Rollen-Vorschläge aus der Liste „Kundenrollen“")
            pg.fill("dialog[open] #ob-rolle", "Mieter"); pg.uncheck("dialog[open] #ob-protokolle"); ok(pg)
            warte(pg, "document.querySelector('#ob-kunden').innerText.includes('Mieter')")
            L.pruefe(hol(pg, "o2").get("kr_kC") == {"kunde": "kC", "rolle": "Mieter", "protokolle": False}, "Rolle und Haken geändert", hol(pg, "o2").get("kr_kC"))
            pg.click('#ob-kunden li:has-text("Gamma") [data-a="obLoesen"]'); pg.wait_for_selector('dialog[open]'); ok(pg); warte(pg, "!document.querySelector('#ob-kunden').innerText.includes('Gamma')")
            L.pruefe(hol(pg, "o2").get("kr_kC") is None, "Verbindung gelöst (null)")
            pg.goto(U.host + "/#/einstellungen/listen"); pg.wait_for_timeout(800)
            L.pruefe("Kundenrollen" in pg.inner_text("#haupt"), "Einstellungen › Listen zeigt „Kundenrollen“")
            pg.goto(U.host + "/#/anlage/a2"); pg.wait_for_selector("#an-vorort")
            L.pruefe(pg.locator("#an-vorort .ld-e", has_text="Beta Hausverwaltung").locator("small", has_text="Hausverwaltung").count() == 1, "Anlagenseite: Kunden des Objekts mit Rolle (nur lesen)", pg.inner_text("#an-vorort"))
            pg.click('#an-zuordnung > summary'); pg.click('[data-a="anVertragskunde"]'); pg.wait_for_selector("dialog[open] #an-vk", state="attached")
            pg.evaluate("async () => { const m = await import('./js/suchwahl.js'); m.setze(document.querySelector('dialog[open] #an-vk').closest('.suchwahl'), 'kB'); }"); ok(pg)
            warte(pg, "true"); pg.wait_for_timeout(300)
            L.pruefe(hol(pg, "a2").get("kunde") == "kB", "Vertragskunde geändert", hol(pg, "a2").get("kunde"))
            speichere(pg, "anlage", "a2", {"kunde": "kA"})
            pg.goto(U.host + "/#/kunde/kB"); pg.wait_for_selector("#kd-objekte")
            pg.click('#kd-kopf .st-mehr > summary'); pg.click('[data-a="kundeLoeschen"]'); pg.wait_for_selector("dialog[open]")
            t = pg.inner_text("dialog[open]")
            L.pruefe("1 Objekt" in t and "Verbindungen lösen und löschen" in t, "Löschen nennt Verbindungen und bietet „Verbindungen lösen und löschen“", t)
            pg.click('dialog[open] button:has-text("Verbindungen lösen und löschen")'); warte(pg, "location.hash === '#/'")
            L.pruefe(hol(pg, "kB") is None and hol(pg, "o2") is not None and hol(pg, "o2").get("kr_kB") is None, "Kunde gelöscht, Objekt bleibt ohne Verbindung", hol(pg, "o2"))
            pg.evaluate("async () => { const m = await import('./js/speicher.js'); await m.abgleich(); }"); pg.wait_for_timeout(800)
            srv = {e["id"]: e for e in req(U.host, "/api/sync?seit=0", None, U.A)[1]["eintraege"]}
            L.pruefe(srv.get("kB", {}).get("weg") and srv["o2"]["d"].get("kr_kB") is None, "auch am Server: Kunde gelöscht, Verbindung gelöst (kein 409)", srv.get("kB"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
