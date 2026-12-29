"""Einstellungen und ihre Popups (Prüfung der Oberfläche, 29.12.2026): ungespeicherte Änderungen fragen vor dem Verlassen nach, ungültige Zahlen
werden gemeldet statt still ersetzt, Lösch- und Abmeldefragen nennen Gerät und Person, Felder erscheinen nur, wo sie gelten; am Handy passen die
Popups in die Breite (auch bei 130 % Schrift) und Haken wie „×“ sind 44 px hoch. Alle Daten sind erfunden."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *

L = Lauf("browser_einstellungen_popups")
FRAGE = "Nicht gespeichert"


def geh(pg, s):
    pg.evaluate("h => { location.hash = h; }", "#/einstellungen/" + s); pg.wait_for_selector("#einh h2"); pg.wait_for_timeout(300)


def dlg(pg):
    return pg.locator("dialog[open]").last


def gefragt(pg):
    pg.wait_for_timeout(250); return pg.locator("dialog[open] h2", has_text=FRAGE).count() == 1


def bleiben(pg):
    dlg(pg).locator("footer [data-zu]").click(); pg.wait_for_timeout(250)


def verwerfen(pg):
    dlg(pg).locator("button[value=ok]").click(); pg.wait_for_timeout(350)


def seite(b, U, w, h, touch):
    c = b.new_context(viewport={"width": w, "height": h}, is_mobile=touch, has_touch=touch, service_workers="block")
    pg = c.new_page(); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", PW["admin"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
    pg.evaluate("async () => { const m = await import('./js/speicher.js'); for (let i = 0; i < 200 && !m.hol('a1'); i++) await new Promise(r => setTimeout(r, 100)); }")
    return pg


U = aufbauen(weitere=[{"id": "p1", "art": "person", "basis": 0, "felder": {"name": "Beispiel, Hans", "aktiv": True, "aliase": []}},
                      {"id": "p2", "art": "person", "basis": 0, "felder": {"name": "Hans Beispiel", "aktiv": True, "aliase": []}}])
req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345", "geraet": "Testhandy"})
with sync_playwright() as p:
    b = starten(p)
    pg = seite(b, U, 1300, 950, False)

    print("- Ungespeicherte Änderungen")
    geh(pg, "kataloge/hersteller")
    pg.locator('#le-h [data-a="leH"][data-w="neu"]').click(); pg.fill("#f-n", "Probe AG"); ok(pg); pg.wait_for_timeout(200)
    L.pruefe(pg.inner_text("#le-m-h") == "Noch nicht gespeichert.", "Hersteller: Hinweis neben „Liste speichern“", pg.inner_text("#le-m-h"))
    pg.locator("#ein-abschnitte a", has_text="Symbole").click()
    L.pruefe(gefragt(pg), "Hersteller: Wechsel des Abschnitts fragt nach")
    if gefragt(pg):
        L.pruefe("Hersteller & Typen" in dlg(pg).inner_text() and pg.evaluate("document.activeElement.textContent") == "Hier bleiben", "die Frage nennt die Seite, Fokus auf „Hier bleiben“")
        bleiben(pg)
        L.pruefe(pg.url.endswith("kataloge/hersteller") and pg.locator("#le-hh label", has_text="Probe AG").count() == 1, "„Hier bleiben“ behält Seite und Eingabe")
        pg.go_back(); L.pruefe(gefragt(pg), "auch „Zurück“ des Browsers fragt nach"); bleiben(pg)
        pg.locator("#le-h [data-a=leSpeichern]").click(); pg.wait_for_timeout(200)
        pg.locator("#ein-abschnitte a", has_text="Symbole").click(); L.pruefe(not gefragt(pg) and pg.url.endswith("symbole"), "nach dem Speichern keine Frage")
        geh(pg, "kataloge/hersteller"); L.pruefe(pg.locator("#le-hh label", has_text="Probe AG").count() == 1, "gespeicherter Hersteller ist da")
    geh(pg, "kataloge/pruefregeln"); pg.fill("#vg-akku", "99"); pg.click('[data-a="vgSpeichern"]'); pg.wait_for_timeout(200)
    L.pruefe("1 bis 20" in pg.inner_text("body") and pg.input_value("#vg-akku") == "99", "Prüfregeln: 99 Jahre für Akkus wird gemeldet, nicht still ersetzt", pg.input_value("#vg-akku"))
    pg.fill("#vg-akku", "7"); pg.fill("#vg-ohne", ""); pg.click('[data-a="vgSpeichern"]'); pg.wait_for_timeout(200)
    L.pruefe("1 bis 40" in pg.locator(".toast").last.inner_text() and (hol(pg, "vorgaben") or {}).get("akkuJahre") != 7, "leere Jahre werden gemeldet, nichts gespeichert")
    pg.evaluate("async () => (await import('./js/kern.js')).UI.neuZeichnen()"); pg.wait_for_timeout(200)
    L.pruefe(pg.input_value("#vg-akku") == "7", "Neuzeichnen (Abgleich) behält die Eingabe", pg.input_value("#vg-akku"))
    pg.fill("#vg-ohne", "6"); pg.locator("#ein-abschnitte a", has_text="Symbole").click(); L.pruefe(gefragt(pg), "Prüfregeln: Verlassen fragt nach")
    if gefragt(pg): verwerfen(pg); L.pruefe(pg.url.endswith("symbole"), "„Verwerfen“ geht weiter zur gewählten Seite", pg.url)
    geh(pg, "kataloge/pruefregeln"); L.pruefe(pg.input_value("#vg-akku") != "7", "verworfen ist verworfen")
    pg.fill("#vg-akku", "6"); pg.click('[data-a="vgSpeichern"]'); pg.wait_for_timeout(300); L.pruefe(hol(pg, "vorgaben")["akkuJahre"] == 6, "gültige Angabe wird gespeichert")
    geh(pg, "kataloge/checklisten"); texte = lambda: pg.evaluate("[...document.querySelectorAll('.ck-block textarea')].map(e => e.value)")
    pg.locator('[data-a="ceNeu"]').last.click(); pg.wait_for_timeout(200)
    L.pruefe(pg.evaluate("document.activeElement.matches('.ck-block textarea') && document.activeElement.value === ''"), "Checkliste: „＋ Punkt“ setzt den Cursor in den neuen Punkt")
    pg.keyboard.type("Probepunkt"); pg.select_option("#ck-art", "ema")
    L.pruefe(gefragt(pg), "Checkliste: Wechsel der Anlagenart fragt nach")
    if gefragt(pg):
        bleiben(pg); L.pruefe(pg.input_value("#ck-art") == "bma" and "Probepunkt" in texte(), "Auswahl springt zurück, Änderung bleibt", pg.input_value("#ck-art"))
        pg.select_option("#ck-art", "ema"); verwerfen(pg); L.pruefe(pg.input_value("#ck-art") == "ema" and "Probepunkt" not in texte(), "Verwerfen zeigt die andere Anlagenart")
    print("- Checkliste als Liste bearbeiten")
    vor = texte(); pg.locator('[data-a="ceAb"]').first.click(); pg.wait_for_timeout(200)
    L.pruefe(texte()[:2] == [vor[1], vor[0]] and pg.evaluate("document.activeElement.dataset.a + document.activeElement.dataset.p") == "ceAb1", "↓ verschiebt den Punkt, der Fokus wandert mit", texte()[:2])
    pg.locator('[data-a="ceMehrere"]').first.click(); dlg(pg).locator("#f-zeilen").fill("Eins\n\nZwei"); dlg(pg).locator("#f-kat").select_option("P-TAB"); ok(pg); pg.wait_for_timeout(200)
    L.pruefe("Eins" in texte() and "Zwei" in texte() and "" not in texte(), "„＋ Mehrere …“ legt je Zeile einen Punkt an", texte())
    f = pg.locator(".ck-block textarea").first; f.fill("Erste Zeile\nzweite Zeile"); L.pruefe(f.input_value() == "Erste Zeile zweite Zeile", "eingefügter Zeilenumbruch wird zum Leerzeichen", f.input_value())
    pg.fill(".ketitel >> nth=0", ""); pg.click('[data-a="ckSpeichern"]'); pg.wait_for_timeout(200); L.pruefe("Namen" in pg.locator(".toast").last.inner_text() and not hol(pg, "checklisten"), "Gruppe ohne Namen wird gemeldet")
    pg.fill(".ketitel >> nth=0", "Probegruppe"); pg.click('[data-a="ckSpeichern"]'); pg.wait_for_timeout(300); g = ((hol(pg, "checklisten") or {}).get("unterweisung") or {}).get("ema") or [{}]
    L.pruefe(g[0].get("gruppe") == "Probegruppe" and g[0]["punkte"][0]["text"] == "Erste Zeile zweite Zeile" and g[0]["punkte"][0]["id"] == "u_ema_stoerung" and g[0]["punkte"][-1]["kat"] == "P-TAB", "gespeichert, umformulierter Punkt behält seine Kennung", g[0])
    geh(pg, "kataloge/symbole"); L.pruefe(not gefragt(pg), "nach dem Speichern keine Frage")
    print("- Was ist neu")
    geh(pg, "info"); pg.wait_for_selector("#info-neu details"); L.pruefe(pg.locator("#info-neu details").count() == 10 and pg.locator("#info-neu details[open]").count() == 1 and "AENDERUNGEN" not in pg.inner_text("#einh"), "Über das Programm zeigt die letzten zehn Versionen, die neueste offen")
    print("- Listen zum Antippen")
    geh(pg, "kataloge/listen"); waehle(pg, "#le-ll", "vertrag"); waehle(pg, "#le-le", index=1); w = pg.locator("#le-le label").nth(1).inner_text(); pg.locator('#le-l [data-w="auf"]').click(); pg.wait_for_timeout(150)
    L.pruefe(pg.locator("#le-le label:has(:checked)").all_inner_texts() == [w] and pg.locator("#le-le label").first.inner_text() == w, "▲ verschiebt, der Eintrag bleibt gewählt", pg.locator("#le-le label").all_inner_texts())
    pg.focus("#le-ll :checked"); pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(200); L.pruefe(pg.evaluate("document.activeElement.value") == "terminart", "Pfeiltasten wechseln die Liste, der Fokus bleibt darin", pg.evaluate("document.activeElement.id"))
    pg.locator("#ein-abschnitte a", has_text="Symbole").click(); verwerfen(pg)
    geh(pg, "kataloge/import"); pg.locator("input[data-ib]").first.fill("Probebegriff"); pg.locator("#ein-abschnitte a", has_text="Symbole").click()
    L.pruefe(gefragt(pg), "Import-Begriffe: Verlassen fragt nach")
    if gefragt(pg): verwerfen(pg)
    geh(pg, "kataloge/import"); pg.fill("#ib-suche input", "Debitor"); pg.locator("#ein-abschnitte a", has_text="Symbole").click(); L.pruefe(not gefragt(pg), "Suchen allein ist keine Änderung")
    geh(pg, "kataloge"); pg.locator('[data-a="keBearb"][data-k="BMA"]').click(); pg.locator(".ketitel").first.fill("Probeblock"); pg.locator(".ketitel").first.press("Tab")
    pg.locator("#ein-abschnitte a", has_text="Symbole").click(); L.pruefe(gefragt(pg), "Anlagentyp: Verlassen fragt nach")
    if gefragt(pg): verwerfen(pg)
    geh(pg, "kataloge"); L.pruefe(pg.locator('[data-a="keNeu"]').count() == 1, "nach dem Verwerfen steht wieder die Liste der Anlagentypen")
    if not pg.locator('[data-a="keNeu"]').count(): pg.locator('[data-a="keAbbr"]').click(); verwerfen(pg)

    print("- Felder nur, wo sie gelten")
    pg.locator('[data-a="keBearb"][data-k="BMA"]').click(); pg.wait_for_timeout(200)
    L.pruefe(pg.evaluate("[...document.querySelectorAll('.keblock select')].every(s => s.getAttribute('aria-label'))"), "Anlagentyp: Auswahlfelder haben Namen für Vorlesehilfen")
    pg.locator('[data-a="keFeldNeu"][data-bereich="kopf"]').click(); w = dlg(pg).locator("#f-werte"); v0 = w.is_visible(); dlg(pg).locator("#f-art").select_option("wahl"); L.pruefe(not v0 and w.is_visible(), "Feld: „Auswahlwerte“ nur bei Art „Auswahl“")
    pg.keyboard.press("Escape"); pg.locator('[data-a="keSeiteNeu"]').click(); w = dlg(pg).locator("#f-eintrag"); v0 = w.is_visible(); dlg(pg).locator("#f-art").select_option("liste"); L.pruefe(not v0 and w.is_visible(), "Seite: „Bezeichnung eines Eintrags“ nur bei Listen")
    pg.keyboard.press("Escape"); pg.locator('[data-a="keAbbr"]').click(); pg.wait_for_timeout(200)
    geh(pg, "kataloge/hersteller"); pg.locator('[data-a="leGT"][data-w="neu"]').click(); w = dlg(pg).locator("#gt-unterart"); v0 = w.is_visible(); dlg(pg).locator("#gt-kat").select_option("fwp"); L.pruefe(not v0 and w.is_visible(), "Gerätetyp: „Unterart“ nur bei Feuerwehrperipherie")
    pg.keyboard.press("Escape")

    geh(pg, "kataloge"); pg.locator('[data-a="keBearb"][data-k="BMA"]').click(); pg.wait_for_selector(".keblock textarea")
    zu = pg.evaluate("[...document.querySelectorAll('.keblock textarea')].filter(e => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map(e => e.value)"); L.pruefe(not zu, "Anlagentyp: lange Prüfpunkttexte stehen ganz da", zu[:3])
    pg.locator('[data-a="keAbbr"]').click(); pg.wait_for_timeout(200)
    geh(pg, "benutzer"); pg.locator('tr,li', has_text="Tom Tech").locator('[data-a="bnRechte"]').first.click(); waehle(pg, "dialog[open] #rc-t", "BMA"); waehle(pg, "dialog[open] #rc-t", "EMA"); ok(pg); pg.wait_for_timeout(500)
    r = pg.evaluate("async () => (await (await import('./js/speicher.js')).api('benutzer'))"); r = [x for x in (r.get("liste") or r.get("benutzer") if isinstance(r, dict) else r) if x["login"] == "tom"][0]["rechte"]
    L.pruefe(sorted(r["typen"]) == ["BMA", "EMA"] and not r.get("kunden"), "Rechte: mehrere Anlagentypen ohne Strg wählen", r)

    print("- Tablet hochkant: Hauptmenü")
    for breite in (820, 768):
        pg.set_viewport_size({"width": breite, "height": 1180}); pg.wait_for_timeout(200)
        raus = pg.evaluate("[...document.querySelectorAll('#hauptmenue a')].filter(a => { const r = a.getBoundingClientRect(); return r.right > innerWidth || r.left < 0 || !r.width; }).map(a => a.textContent)"); L.pruefe(not raus, "%d px: alle Einträge sichtbar" % breite, raus)
        geh(pg, "kataloge/checklisten"); raus = pg.evaluate("(() => { const k = document.querySelector('#ck-karte').getBoundingClientRect(); return [...document.querySelectorAll('#ck-karte button')].filter(b => b.getBoundingClientRect().right > k.right).length; })()"); L.pruefe(not raus, "%d px: Knöpfe der Checkliste bleiben in der Karte" % breite, raus)
    pg.set_viewport_size({"width": 1300, "height": 950})

    print("- Fragen nennen Gerät und Person")
    geh(pg, "abgleich/geraete"); pg.wait_for_selector("#bn-geraete table")
    for a, was in (("gtAbmelden", "Abmelden"), ("gtFernLoeschen", "Daten löschen")):
        pg.locator('#bn-geraete tr', has_text="Tom Tech").locator('[data-a="%s"]' % a).first.click(); t = dlg(pg).inner_text(); L.pruefe("Tom Tech" in t and "Testhandy" in t, "„%s“ nennt Gerät und Person" % was, t); pg.keyboard.press("Escape"); pg.wait_for_timeout(150)

    print("- Konflikte lesbar")
    pg.route("**/api/konflikte", lambda r: r.fulfill(json={"liste": [{"id": 1, "zeit": "2026-12-01T10:00:00", "art": "kunde", "datensatz": "k1", "feld": "strasse", "von": "Tom Tech", "verworfen": '"Nebenstr. 2"', "behalten": '"Hauptstr. 1"'},
        {"id": 2, "zeit": "2026-12-01T10:00:00", "art": "anlage", "datensatz": "a1", "feld": "ehemalig", "von": "Tom Tech", "verworfen": "true", "behalten": "null"},
        {"id": 3, "zeit": "2026-12-01T10:00:00", "art": "pruefung", "datensatz": "px", "feld": "m_1", "von": "Tom Tech", "verworfen": '{"2": {"e": "ok", "ts": "x"}}', "behalten": '{"2": {"e": "mangel"}}'}]}))
    geh(pg, "abgleich/konflikte"); pg.wait_for_selector("#ab-konflikte tbody tr"); t = pg.inner_text("#ab-konflikte")
    L.pruefe("Kunde: Musterbau GmbH" in t and "Straße" in t and "Nebenstr. 2" in t and '"' not in t and "null" not in t and "(leer)" in t and "Melder 2: geprüft" in t and "Melder 2: Mangel" in t, "Konflikte: Namen statt Rohwerte", t[-300:])
    L.pruefe(not pg.fehler, "PC: keine Fehler in der Seite", pg.fehler)

    print("- Handy: Breite und Tippflächen")
    for schrift in ("100%", "130%"):
        hp = seite(b, U, 390, 844, True)
        hp.add_style_tag(content="html{font-size:%s!important}" % schrift)
        breit = lambda: hp.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - 390")
        geh(hp, "benutzer"); L.pruefe(breit() <= 0, "Benutzer passt in die Breite (%s)" % schrift, breit())
        hp.locator('[data-a="bnRechte"]', has_text="Rechte").nth(1).click(); hp.wait_for_selector("dialog[open] #rc-stamm")
        raus = hp.evaluate("""() => { const d = document.querySelector('dialog[open] .dlg-inhalt'), r = d.getBoundingClientRect(); return [...d.querySelectorAll('fieldset,select,.check')].filter(e => e.offsetWidth && !e.closest('.tabelle-rahmen') && e.getBoundingClientRect().right > r.right + 1).map(e => e.id || e.className || e.tagName).slice(0, 6); }""")
        L.pruefe(not raus, "Rechte: Kästen und Auswahlfelder bleiben im Popup (%s)" % schrift, raus)
        if schrift == "100%":
            m = hp.evaluate("""() => { const h = e => Math.round(e.getBoundingClientRect().height), d = document.querySelector('dialog[open]'), x = d.querySelector('.x').getBoundingClientRect(); return { x: [Math.round(x.width), Math.round(x.height)], check: Math.min(...[...d.querySelectorAll('.check')].filter(e => e.offsetWidth).map(h)) }; }""")
            L.pruefe(min(m["x"]) >= 44 and m["check"] >= 44, "Popup: „×“ und Haken sind 44 px groß", m)
            L.pruefe("Strg" not in dlg(hp).inner_text(), "Rechte am Handy: kein Hinweis auf „Strg“")
        hp.keyboard.press("Escape"); geh(hp, "kataloge"); hp.locator('[data-a="keBearb"][data-k="BMA"]').click(); hp.wait_for_selector(".keblock"); L.pruefe(breit() <= 0, "Anlagentyp passt in die Breite (%s)" % schrift, breit())
        geh(hp, "kataloge/checklisten"); L.pruefe(breit() <= 0, "Checklisten passen in die Breite (%s)" % schrift, breit())
        geh(hp, "kataloge/listen"); m = hp.evaluate("""() => { const [a, b] = [...document.querySelectorAll('#le-l .knopfpaar button')].map(e => e.getBoundingClientRect()); return [Math.abs(a.top - b.top), Math.round(document.querySelector('#le-le label').offsetHeight)]; }"""); L.pruefe(m[0] < 1 and m[1] >= 44 and breit() <= 0, "Auswahllisten: ▲ und ▼ nebeneinander, Einträge 44 px hoch (%s)" % schrift, m)
        L.pruefe(not hp.fehler, "Handy: keine Fehler in der Seite (%s)" % schrift, hp.fehler); hp.context.close()
    b.close()
U.ende() if hasattr(U, "ende") else None
L.ende()
