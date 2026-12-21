"""Browsertest P3.3 (Auftrag 15.12.2026): Link „Hilfe“ (früher „? Anleitung“) in den Import-Dialogen (Melder, Ereignisspeicher, Kundenliste) öffnet den passenden
Wiki-Artikel als Popup über dem Dialog (zweiter <dialog>, wie der Plan-Popup); der Import-Dialog bleibt offen, andere Schaltflächen
verschieben sich nicht. Kein neuer Tab: in der WebView der Android-App (keine mehreren Fenster) ginge sonst der offene Dialog verloren.
href="#/wiki/<id>" bleibt für Mittelklick erhalten. Popup schließt mit „Schließen“ und mit Escape, auch bei 390 px Breite.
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
            L.pruefe(a.count() == 1, "%s: genau ein Link „Hilfe“" % id_, a.count())
            href = a.get_attribute("href")
            L.pruefe(href.endswith("#/wiki/" + id_) and not a.get_attribute("target"), "%s: href als Rückfall, kein target" % id_, [href, a.get_attribute("target")])
            L.pruefe(a.inner_text().strip() == "Hilfe", "%s: Text" % id_, a.inner_text())
            kn = pg.locator("dialog[open] footer button").evaluate_all("l => l.map(e => { const r = e.getBoundingClientRect(); return [e.textContent, Math.round(r.top), Math.round(r.left)]; })")
            hash_vor = pg.evaluate("location.hash"); seiten = len(pg.context.pages)
            for schliessen in ("knopf", "escape"):
                a.click(); pg.wait_for_selector("dialog#anleitung-popup[open] article.wikitext")
                t = pg.locator("dialog#anleitung-popup header h2").inner_text()
                L.pruefe(titel in t, "%s: Popup zeigt „%s“" % (id_, titel), t)
                L.pruefe(pg.locator("dialog#anleitung-popup article.wikitext h3, dialog#anleitung-popup article.wikitext h4").count() >= 1, "%s: Artikel gerendert" % id_)
                L.pruefe(pg.locator("dialog[open]").count() == 2 and pg.locator("dialog[open] " + feld).count() == 1, "%s: Import-Dialog bleibt darunter offen" % id_)
                L.pruefe(pg.evaluate("location.hash") == hash_vor and len(pg.context.pages) == seiten, "%s: keine Navigation, kein neuer Tab" % id_, pg.evaluate("location.hash"))
                if schliessen == "knopf": pg.locator("dialog#anleitung-popup footer [data-zu]").click()
                else: pg.keyboard.press("Escape")
                pg.wait_for_selector("dialog#anleitung-popup", state="detached")
                L.pruefe(pg.locator("dialog[open] " + feld).count() == 1, "%s: nach Schließen (%s) wieder im Import-Dialog" % (id_, schliessen))
            L.pruefe(pg.locator("dialog[open] " + feld).count() == 1, "%s: Dialog bleibt offen" % id_)
            L.pruefe(pg.locator("dialog[open] footer button").evaluate_all("l => l.map(e => { const r = e.getBoundingClientRect(); return [e.textContent, Math.round(r.top), Math.round(r.left)]; })") == kn, "%s: Schaltflächen unverändert" % id_)
            pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")

        dialog_link("async () => { (await import('./js/importe.js')).melderImportDialog('a1'); }", "#mi-datei", "bedienung-import-hekatron", "Import: Hekatron (Integral, IAC)")
        dialog_link("async () => { (await import('./js/importe.js')).ereignisImportDialog('a1'); }", "#ei-datei", "bedienung-import-hekatron", "Import: Hekatron (Integral, IAC)")
        # Hersteller ohne eigenen Artikel → Überblick
        U.sync(U.host, U.A, {"id": "a1", "art": "anlage", "basis": 0, "felder": {"hersteller": "Unbekannt GmbH"}})
        pg.reload(); pg.wait_for_selector("#tinhalt")
        # K4: wait_for_function mit async-Funktion war sofort erfüllt (ein Promise ist „wahr“) – der Dialog sah dann noch den alten Hersteller
        for _ in range(200):
            if pg.evaluate("async () => (await import('./js/speicher.js')).hol('a1')?.hersteller === 'Unbekannt GmbH'"):
                break
            pg.wait_for_timeout(100)
        dialog_link("async () => { (await import('./js/importe.js')).melderImportDialog('a1'); }", "#mi-datei", "bedienung-import", "Anlagendaten importieren")
        # Kundenliste (Seite, nicht Dialog): Tabellen-Artikel
        pg.goto(U.host + "/#/kundenimport"); pg.wait_for_selector("#ki-kopf")
        a = pg.locator("#ki-kopf a.anleitung")
        L.pruefe(a.count() == 1 and a.get_attribute("href").endswith("#/wiki/bedienung-import-tabellen") and not a.get_attribute("target"), "Kundenliste: Link zum Tabellen-Artikel", a.count())
        a.click(); pg.wait_for_selector("dialog#anleitung-popup[open] article.wikitext")
        L.pruefe("Tabellen" in pg.locator("dialog#anleitung-popup header h2").inner_text() and "#/kundenimport" in pg.url, "Kundenliste: Popup, Seite bleibt")
        pg.keyboard.press("Escape"); pg.wait_for_selector("dialog#anleitung-popup", state="detached")
        # Handy 390 px, ohne Verbindung (wiki.json schon geladen): Popup passt in die Breite, Querverweis im Artikel wechselt im Popup
        pg.set_viewport_size({"width": 390, "height": 800}); pg.context.set_offline(True)
        pg.evaluate("async () => { (await import('./js/importe.js')).melderImportDialog('a1'); }"); pg.wait_for_selector("dialog[open] #mi-datei")
        pg.locator("dialog[open] a.anleitung").click(); pg.wait_for_selector("dialog#anleitung-popup[open] article.wikitext")
        br = pg.locator("dialog#anleitung-popup").evaluate("d => { const r = d.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), d.scrollWidth <= d.clientWidth + 1]; }")
        L.pruefe(br[0] >= 0 and br[1] <= 390 and br[2], "390 px offline: Popup in der Breite, kein waagerechtes Rollen", br)
        q = pg.locator("dialog#anleitung-popup article.wikitext a[href^='#/wiki/']").first
        if q.count():
            ziel = q.get_attribute("href").split("/")[-1]; vor = pg.evaluate("location.hash")
            q.click(); pg.wait_for_function("id => document.querySelector('dialog#anleitung-popup')?.dataset.artikel === id", arg=ziel)
            L.pruefe(pg.evaluate("location.hash") == vor and pg.locator("dialog[open] #mi-datei").count() == 1, "Querverweis wechselt im Popup, Import-Dialog bleibt", ziel)
        # K3.2: Querverweis auf einen Artikel, den es nicht gibt → Hinweis, Popup und Import-Dialog bleiben, keine Seite gewechselt
        vor = pg.evaluate("location.hash")
        pg.evaluate("""() => { const f = document.querySelector('dialog#anleitung-popup .dlg-inhalt article'); const a = document.createElement('a');
          a.href = '#/wiki/gibt-es-nicht'; a.className = 'fehlt'; a.id = 'k32-fehlt'; a.textContent = 'fehlt'; f.appendChild(a); }""")
        pg.locator("#k32-fehlt").click()
        L.pruefe(pg.locator(".toast", has_text="nicht vorhanden").count() >= 1 and pg.evaluate("location.hash") == vor and pg.locator("dialog#anleitung-popup[open]").count() == 1
                 and pg.locator("dialog[open] #mi-datei").count() == 1, "K3.2: Querverweis auf fehlenden Artikel → Hinweis, Popup und Dialog bleiben", pg.evaluate("location.hash"))
        pg.locator("dialog#anleitung-popup footer [data-zu]").click(); pg.wait_for_selector("dialog#anleitung-popup", state="detached")
        L.pruefe(pg.locator("dialog[open] #mi-datei").count() == 1, "390 px: zurück im Import-Dialog")
        pg.context.set_offline(False)
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
