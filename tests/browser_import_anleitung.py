"""Browsertest P3.3 (Auftrag 15.12.2026): Link „? Anleitung“ in den Import-Dialogen (Melder, Ereignisspeicher, Kundenliste) öffnet den passenden
Wiki-Artikel in einem neuen Tab; der Dialog bleibt offen, andere Schaltflächen verschieben sich nicht.
Aufruf: python3 tests/browser_import_anleitung.py   (Server im Temp-Ordner über tests/ibn_helfer.py)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright

L = Lauf("Import-Anleitung")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1/technik"); pg.wait_for_selector("#tinhalt")

        def dialog_link(oeffner, feld, id_, titel):
            pg.evaluate(oeffner); pg.wait_for_selector("dialog[open] " + feld)
            a = pg.locator("dialog[open] a.anleitung")
            L.pruefe(a.count() == 1, "%s: genau ein Link „? Anleitung“" % id_, a.count())
            href = a.get_attribute("href")
            L.pruefe(href.endswith("#/wiki/" + id_) and a.get_attribute("target") == "_blank" and "noopener" in a.get_attribute("rel"), "%s: href, target, rel" % id_, href)
            L.pruefe(a.inner_text().strip() == "? Anleitung", "%s: Text" % id_, a.inner_text())
            kn = pg.locator("dialog[open] footer button").evaluate_all("l => l.map(e => { const r = e.getBoundingClientRect(); return [e.textContent, Math.round(r.top), Math.round(r.left)]; })")
            with pg.context.expect_page() as neu:
                a.click()
            w = neu.value; w.wait_for_selector("article.wikitext")
            t = w.locator(".inhalt.wiki h2").first.inner_text()
            L.pruefe(titel in t, "%s: neuer Tab zeigt „%s“" % (id_, titel), t)
            w.close()
            L.pruefe(pg.locator("dialog[open] " + feld).count() == 1, "%s: Dialog bleibt offen" % id_)
            L.pruefe(pg.locator("dialog[open] footer button").evaluate_all("l => l.map(e => { const r = e.getBoundingClientRect(); return [e.textContent, Math.round(r.top), Math.round(r.left)]; })") == kn, "%s: Schaltflächen unverändert" % id_)
            pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")

        dialog_link("async () => { (await import('./js/importe.js')).melderImportDialog('a1'); }", "#mi-datei", "bedienung-import-hekatron", "Import: Hekatron (Integral, IAC)")
        dialog_link("async () => { (await import('./js/importe.js')).ereignisImportDialog('a1'); }", "#ei-datei", "bedienung-import-hekatron", "Import: Hekatron (Integral, IAC)")
        # Hersteller ohne eigenen Artikel → Überblick
        U.sync(U.host, U.A, {"id": "a1", "art": "anlage", "basis": 0, "felder": {"hersteller": "Unbekannt GmbH"}})
        pg.reload(); pg.wait_for_selector("#tinhalt")
        pg.wait_for_function("async () => (await import('./js/speicher.js')).hol('a1')?.hersteller === 'Unbekannt GmbH'")
        dialog_link("async () => { (await import('./js/importe.js')).melderImportDialog('a1'); }", "#mi-datei", "bedienung-import", "Anlagendaten importieren")
        # Kundenliste (Seite, nicht Dialog): Tabellen-Artikel
        pg.goto(U.host + "/#/kundenimport"); pg.wait_for_selector("#ki-kopf")
        a = pg.locator("#ki-kopf a.anleitung")
        L.pruefe(a.count() == 1 and a.get_attribute("href").endswith("#/wiki/bedienung-import-tabellen") and a.get_attribute("target") == "_blank", "Kundenliste: Link zum Tabellen-Artikel", a.count())
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
