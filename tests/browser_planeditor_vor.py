"""Browsertest Plan-Editor (Wunsch 11.12.2026): Voreinstellungen vor dem Setzen (Meldertyp, MG und Nr. getrennt, Weiterzählen),
Marker für noch nicht angelegte Melder, Beschriftung MG/Nr. und Notiz (lange Notizen in der Liste unter dem Plan), Zoom, Ebenen löschen.
Aufruf: python tests/browser_planeditor_vor.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, ok, sync_playwright, expect, HIER

L = Lauf("Plan-Editor Voreinstellungen")
U = aufbauen()
refs = lambda pg: sorted(x.get("ref", "") for x in liste(pg, "marker") if x.get("ebene") == "melder")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.set_viewport_size({"width": 1280, "height": 1400})
        pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector('[data-a="plNeu"]')
        pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", "EG"); pg.set_input_files("dialog[open] #pl-datei", os.path.join(HIER, "beispieldaten", "plan_bild.png")); ok(pg)
        pg.wait_for_selector("[data-plan]"); pg.click("[data-plan]"); pg.wait_for_selector("#pl-svg"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0")
        L.pruefe("Nummer im Kreis" in pg.inner_text("#pl-darstellung") and "nur Farbpunkt" in pg.inner_text("#pl-darstellung"), "Darstellung verständlich benannt", pg.inner_text("#pl-darstellung"))
        pg.check("#pl-setzen"); pg.select_option("#pl-vtyp", "ORM"); pg.fill("#pl-vmg", "5"); pg.dispatch_event("#pl-vmg", "change"); pg.fill("#pl-vnr", "1"); pg.dispatch_event("#pl-vnr", "change")
        L.pruefe(pg.is_checked("#pl-vdirekt") and pg.input_value("#pl-vzaehlen") == "nr", "Voreinstellung: ohne Rückfrage, Nr. + 1")
        def klick(fx, fy):   # Meldungen (Toasts) können über dem Plan liegen – vor dem Klick entfernen
            pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); bx = pg.locator("#pl-svg").bounding_box()
            pg.mouse.click(bx["x"] + bx["width"] * fx, bx["y"] + bx["height"] * fy)
        for i, fx in enumerate((0.1, 0.2, 0.3)):
            klick(fx, 0.2); warte(pg, "document.querySelectorAll('#pl-svg [data-marker]').length === %d" % (i + 1))
        L.pruefe(refs(pg) == ["5/1", "5/2", "5/3"] and pg.locator("dialog[open]").count() == 0, "drei Marker ohne Rückfrage, Nr. hochgezählt – Melder 5/x gibt es nicht", refs(pg))
        L.pruefe(all(x.get("typ") == "ORM" for x in liste(pg, "marker")) and pg.input_value("#pl-vnr") == "4", "Meldertyp aus der Voreinstellung, nächste Nr. steht im Feld")
        pg.select_option("#pl-vzaehlen", "mg"); klick(0.4, 0.2); warte(pg, "document.querySelectorAll('#pl-svg [data-marker]').length === 4"); klick(0.5, 0.2); warte(pg, "document.querySelectorAll('#pl-svg [data-marker]').length === 5")
        L.pruefe(refs(pg) == ["5/1", "5/2", "5/3", "5/4", "6/4"], "Weiterzählen der Meldegruppe", refs(pg))
        pg.select_option("#pl-vzaehlen", "aus"); pg.fill("#pl-vmg", "5"); pg.dispatch_event("#pl-vmg", "change"); pg.fill("#pl-vnr", "1"); pg.dispatch_event("#pl-vnr", "change"); klick(0.6, 0.2); expect(pg.locator(".toast", has_text="schon ein Marker")).to_have_count(1)
        L.pruefe(len(refs(pg)) == 5, "doppelter Melder auf dem Plan abgelehnt")
        L.pruefe(pg.locator(".mlabel", has_text="5/2").count() == 1, "MG/Nr. am Marker im Plan sichtbar")
        # Dialog mit Voreinstellungen, Melder ohne Anlage-Eintrag
        pg.uncheck("#pl-vdirekt"); pg.fill("#pl-vmg", "9"); pg.dispatch_event("#pl-vmg", "change"); pg.fill("#pl-vnr", "9"); pg.dispatch_event("#pl-vnr", "change"); klick(0.7, 0.4)
        pg.wait_for_selector("dialog[open] #mk-mg"); L.pruefe(pg.input_value("dialog[open] #mk-mg") == "9" and pg.input_value("dialog[open] #mk-nr") == "9" and pg.input_value("dialog[open] #mk-typ") == "ORM", "Dialog mit Voreinstellungen vorbelegt, MG und Nr. getrennt")
        L.pruefe(pg.get_attribute("dialog[open] #mk-adr", "maxlength") == "6", "Feld Adresse/SN mit höchstens 6 Zeichen")
        pg.fill("dialog[open] #mk-adr", "17"); pg.fill("dialog[open] #mk-notiz", "Melder hinter der Lüftungsklappe im Technikraum, Leiter nötig"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe("9/9" in refs(pg), "Marker für noch nicht angelegten Melder 9/9 angenommen", refs(pg))
        pg.check("#pl-z-notiz"); pg.wait_for_selector(".mlabel.mnotiz")   # seit der Liste vom 13.12.2026 einzelne Schalter statt des Dropdowns
        t = pg.locator(".mlabel.mnotiz").first.text_content()
        L.pruefe(t.endswith("…") and len(t) <= 24 and "Leiter nötig" in pg.inner_text(".notizliste"), "lange Notiz gekürzt am Marker, vollständig in der Liste unter dem Plan", t)
        m99 = [x for x in liste(pg, "marker") if x.get("ref") == "9/9"][0]
        pg.locator('[data-marker="%s"] .symbol' % m99["id"]).click(); pg.wait_for_selector("dialog[open] #md-mg")
        L.pruefe("noch nicht angelegt" in pg.inner_text("dialog[open]"), "Details: Melder noch nicht angelegt")
        pg.fill("dialog[open] #md-nr", "10"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe(hol(pg, m99["id"]).get("ref") == "9/10", "MG/Nr. am Marker nachträglich änderbar")
        # Adresse/SN: am Marker sichtbar, Hinweis bei doppelten Werten (abschaltbar), getrennt ein-/ausblendbar
        L.pruefe(pg.locator(".mlabel.madr", has_text="17").count() == 1, "Adresse/SN am Marker im Plan sichtbar")
        m52 = [x for x in liste(pg, "marker") if x.get("ref") == "5/2"][0]
        pg.locator('[data-marker="%s"] .symbol' % m52["id"]).click(); pg.wait_for_selector("dialog[open] #md-adr")
        pg.fill("dialog[open] #md-adr", "<b>"); ok(pg); expect(pg.locator("dialog[open]")).to_contain_text("Adresse/SN: nur"); L.gut("Adresse/SN mit < abgelehnt")
        pg.fill("dialog[open] #md-adr", "17"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        expect(pg.locator(".toast", has_text="schon vergeben")).to_have_count(1)
        L.pruefe(hol(pg, m52["id"]).get("adr") == "17", "doppelte Adresse/SN gespeichert, mit Hinweis")
        warte(pg, "document.querySelectorAll('.mlabel.madr.doppelt').length === 2"); L.gut("doppelte Adressen/SN im Plan markiert")
        pg.uncheck("#pl-adrhinweis"); warte(pg, "document.querySelectorAll('.mlabel.madr').length === 2 && !document.querySelector('.mlabel.madr.doppelt')")
        pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); m53 = [x for x in liste(pg, "marker") if x.get("ref") == "5/3"][0]
        pg.locator('[data-marker="%s"] .symbol' % m53["id"]).click(); pg.wait_for_selector("dialog[open] #md-adr"); pg.fill("dialog[open] #md-adr", "17"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator(".toast", has_text="schon vergeben").count() == 0 and hol(pg, m53["id"]).get("adr") == "17", "Hinweise abgeschaltet: kein Hinweis, keine Markierung")
        L.pruefe(pg.evaluate("localStorage.getItem('sb_adrHinweis')") == "0", "Einstellung bleibt auf dem Gerät")
        pg.check("#pl-adrhinweis"); pg.uncheck("#pl-z-adr"); warte(pg, "!document.querySelector('.mlabel.madr')"); L.gut("Adresse/SN getrennt ausblendbar")
        pg.check("#pl-z-adr")
        # Zoom
        pg.click('[data-a="plZoom"][data-d="1"]'); warte(pg, "document.querySelector('#pl-inhalt').style.width === '150%'")
        L.pruefe(pg.evaluate("(() => { const f = document.querySelector('#pl-flaeche'); return f.scrollWidth > f.clientWidth + 50; })()"), "＋ vergrößert den Plan (150 %)")
        pg.click('[data-a="plZoom"][data-d="0"]'); warte(pg, "document.querySelector('#pl-inhalt').style.width === '100%'"); L.gut("Einpassen: wieder 100 %")
        bx = pg.locator("#pl-flaeche").bounding_box(); pg.mouse.move(bx["x"] + 200, bx["y"] + 200); pg.keyboard.down("Control"); pg.mouse.wheel(0, -300); pg.keyboard.up("Control")
        warte(pg, "parseFloat(document.querySelector('#pl-inhalt').style.width) > 100"); L.gut("Strg + Mausrad zoomt")
        pg.click('[data-a="plZoom"][data-d="0"]'); pg.wait_for_timeout(300)
        # Ebene löschen (mit ihren Markern)
        pg.select_option("#pl-ebene", "notiz"); klick(0.5, 0.6); pg.wait_for_selector("dialog[open] #mk-notiz"); pg.fill("dialog[open] #mk-notiz", "Keller"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        pg.click('[data-a="plEbeneWeg"][data-id="notiz"]'); pg.wait_for_selector("dialog[open]"); L.pruefe("1 Marker" in pg.inner_text("dialog[open]"), "Rückfrage nennt die Marker der Ebene"); ok(pg)
        warte(pg, "!document.querySelector('#pl-ebenen .schalter[data-id=\"notiz\"]')")
        L.pruefe(not any(x.get("ebene") == "notiz" for x in liste(pg, "marker")) and len(refs(pg)) == 6, "Ebene Notizen samt Marker gelöscht, Melder bleiben", [x.get("ebene") for x in liste(pg, "marker")])
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
