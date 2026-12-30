"""Vorschlagslisten unter Textfeldern (30.12.2026): eine Liste für alle Felder statt der des Browsers, Maus, Tastatur, Handy; Felder gegen das Ausfüllen des Browsers gekennzeichnet."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *

L = Lauf("Vorschlagslisten"); U = aufbauen()
NAMEN = "async () => (await import('./js/fach.js')).technikerSetzen(['Bob Bau', 'Tom Tech', 'Ada Tomson', 'Ada Admin'].map((name, i) => ({ id: 't' + i, name })))"   # erfundene Techniker
T = "dialog[open] #te-techniker"
kasten = lambda pg: pg.locator(".fl")
texte = lambda pg: pg.locator(".fl [role=option] > span").all_inner_texts()
dlg = lambda pg: (pg.evaluate(NAMEN), pg.evaluate("async () => { (await import('./js/terminfenster.js')).terminDialog(null, { anlage: 'a1' }); }"), pg.wait_for_selector(T))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)
        dlg(pg)
        L.pruefe(pg.locator("input[list]").count() == 0, "kein Feld mit der Liste des Browsers")
        L.pruefe(kasten(pg).count() == 0, "beim Öffnen des Fensters steht keine Liste offen")
        pg.fill(T, ""); pg.click("dialog[open] #te-datum"); pg.click(T)
        L.pruefe({"Bob Bau", "Tom Tech", "Ada Tomson"} <= set(texte(pg)), "Klick zeigt alle Vorschläge", texte(pg))
        f, k = pg.locator(T).bounding_box(), kasten(pg).bounding_box()
        L.pruefe(abs(f["x"] - k["x"]) < 1.5 and abs(max(f["width"], 200) - k["width"]) < 1.5 and (0 <= k["y"] - f["y"] - f["height"] <= 6 or 0 <= f["y"] - k["y"] - k["height"] <= 6), "Liste genau unter bzw. über dem Feld und gleich breit (mindestens 200 px)", (f, k))
        pg.keyboard.type("tom"); L.pruefe(texte(pg) == ["Tom Tech", "Ada Tomson"], "Tippen grenzt ein, Anfang zuerst", texte(pg))
        L.pruefe(pg.locator(".fl b").first.inner_text() == "Tom", "gesuchter Teil hervorgehoben")
        pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowDown")
        L.pruefe(pg.evaluate("s => document.getElementById(document.querySelector(s).getAttribute('aria-activedescendant'))?.textContent", T) == "Ada Tomson", "Pfeiltasten: Eintrag für Vorlesehilfen benannt")
        pg.keyboard.press("Escape"); L.pruefe(kasten(pg).count() == 0 and pg.locator("dialog[open]").count() == 1, "Esc schließt nur die Liste")
        pg.fill(T, ""); pg.keyboard.type("tech"); pg.keyboard.press("Enter")
        L.pruefe(pg.input_value(T) == "Tom Tech" and pg.locator("dialog[open]").count() == 1, "ein einziger Treffer: Enter übernimmt ihn, das Fenster bleibt", pg.input_value(T))
        pg.fill(T, ""); pg.keyboard.type("Neuer Kollege"); L.pruefe(kasten(pg).count() == 0, "ohne Treffer keine Liste"); pg.click("dialog[open] #te-notiz"); L.pruefe(pg.input_value(T) == "Neuer Kollege", "freier Text bleibt")
        pg.fill(T, ""); pg.locator(".fl [role=option]", has_text="Bob Bau").click(); L.pruefe(pg.input_value(T) == "Bob Bau" and kasten(pg).count() == 0, "Klick auf einen Eintrag übernimmt ihn")
        pg.click(T); L.pruefe(pg.locator(".fl .ist").inner_text() == "Bob Bau" and len(texte(pg)) >= 3, "heutiger Wert gekennzeichnet, alle anderen bleiben wählbar")
        r = pg.locator(T).bounding_box(); pg.mouse.click(r["x"] + r["width"] - 10, r["y"] + 10); L.pruefe(kasten(pg).count() == 0, "Klick auf den Pfeil klappt zu")
        pg.click("dialog[open] #te-notiz"); pg.focus(T); L.pruefe(kasten(pg).count() == 0, "Tab öffnet die Liste nicht")
        pg.keyboard.press("ArrowDown"); L.pruefe(kasten(pg).count() == 1, "↓ öffnet sie"); pg.keyboard.press("Tab"); L.pruefe(kasten(pg).count() == 0, "Weitergehen schließt sie")
        # Kennzeichnung gegen das Ausfüllen
        A = pg.evaluate("[...document.querySelectorAll('input[type=text],input[type=search],input:not([type])')].filter(i => i.getAttribute('autocomplete') !== 'servicebuch' || !/^input-\\d+$/.test(i.name)).map(i => i.outerHTML.slice(0, 160))")
        L.pruefe(A == [], "jedes Eingabefeld ist gegen Ausfüll-Vorschläge gekennzeichnet", A)
        pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")
        pg.evaluate("async () => { (await import('./js/suchwahl.js')).waehle('anlage'); }"); pg.wait_for_selector("#sw-suche")
        L.pruefe(pg.get_attribute("#sw-suche", "autocomplete") == "servicebuch", "Suchfeld „Anlage auswählen“ gekennzeichnet (Kundenkarten)")
        pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")
        # abhängige Liste, Neuzeichnen, Mailadressen
        pg.evaluate("""async () => { const K = await import('./js/kern.js'); K.dialog('Probe', `<div class="raster">${K.felder([['h', 'Hersteller', 'liste', { werte: ['Alfa', 'Beta'] }], ['t', 'Typ', 'liste', { nach: { feld: 'h', gruppen: [['Alfa', ['A10', 'A20']], ['Beta', ['B10']]] } }], ['ring', 'Leitung', 'liste', { werte: ['10'] }]])}</div>
          <label>An <input id="an" ${K.listenAttr('an-l', ';')}><datalist id="an-l"><option value="bob@example.org">Bob Bau</option><option value="tom@example.org">Tom Tech</option></datalist></label>`); }""")
        pg.click("#f-h"); pg.locator(".fl [role=option]", has_text="Beta").click(); pg.click("#f-t"); L.pruefe(texte(pg) == ["B10"], "Typ folgt dem gewählten Hersteller", texte(pg))
        pg.click("#f-ring"); pg.keyboard.type("1"); pg.keyboard.press("Tab"); L.pruefe(pg.input_value("#f-ring") == "1", "„1“ wird nicht zu „10“")
        pg.click("#an"); pg.keyboard.type("bob@example.org; tech"); pg.keyboard.press("Enter"); L.pruefe(pg.input_value("#an") == "bob@example.org; tom@example.org", "zweite Mailadresse über den Namen", pg.input_value("#an"))
        pg.click("#f-h"); pg.evaluate("document.querySelector('#f-h').closest('label').remove()"); pg.wait_for_function("!document.querySelector('.fl')"); L.gut("Feld verschwindet: keine verwaiste Liste")
        pg.keyboard.press("Escape")
        L.pruefe(pg.fehler == [], "keine Fehler auf der Seite", pg.fehler)
        # Anmeldung bleibt für Kennwortverwalter
        c = b.new_context(); an = c.new_page(); an.goto(U.host); an.wait_for_selector("#f-passwort")
        L.pruefe(an.get_attribute("#f-login", "autocomplete") == "username" and an.get_attribute("#f-passwort", "autocomplete") == "current-password", "Anmeldung unverändert für Kennwortverwalter"); c.close()
        # Handy
        h = b.new_context(viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=True, storage_state=pg.context.storage_state()); m = h.new_page(); m.goto(U.host)
        m.wait_for_selector("#f-login, #haupt")
        if m.locator("#f-login").count(): m.fill("#f-login", "admin"); m.fill("#f-passwort", PW["admin"]); m.click("#anm button.primaer")
        m.wait_for_selector("#haupt")
        dlg(m); m.fill(T, ""); m.tap("dialog[open] h2"); m.tap(T); m.wait_for_selector(".fl [role=option]")
        k = kasten(m).bounding_box(); hoehe = m.evaluate("Math.min(...[...document.querySelectorAll('.fl [role=option]')].map(o => o.offsetHeight))")
        L.pruefe(hoehe >= 44 and k["x"] >= 0 and k["x"] + k["width"] <= 390 and k["y"] >= 0 and k["y"] + k["height"] <= 760, "Handy: Zeilen ab 44 px, Liste im Bild", (hoehe, k))
        m.locator(".fl [role=option]", has_text="Tom Tech").tap(); L.pruefe(m.input_value(T) == "Tom Tech", "Handy: Antippen übernimmt")
        b.close()
finally:
    U.ende()
L.ende()
