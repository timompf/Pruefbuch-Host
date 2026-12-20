"""Browsertest – Gerätetypen (Liste vom 14.12.2026, Paket D, Task D1): Typliste geladen, eigene Gerätetypen unter
Einstellungen › Auswahllisten anlegen, ändern, entfernen. Aufruf: python tests/browser_geraetetypen.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Gerätetypen")
U = aufbauen()
typen = lambda pg, q: pg.evaluate("q => import('./js/fach.js').then(F => F.typenFuer(q).map(t => t.typ + (t.eigen ? '*' : '') + (t.fremd ? '+' : '')))", q)
gespeichert = lambda pg: pg.evaluate("() => import('./js/speicher.js').then(S => S.hol('listen')?.geraetetypen || [])")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/einstellungen/hersteller"); pg.wait_for_selector("#le-gt")
        warte(pg, "document.querySelector('#le-gt').textContent.includes('Typen aus den Herstellerkatalogen')")
        t = typen(pg, {"kat": "netzteil", "hersteller": "Hertek"})
        L.pruefe("BNW562" in t, "Typliste beim Start geladen (offline nutzbar über sw.js)", t)
        L.pruefe("Noch keine eigenen Gerätetypen" in pg.inner_text("#le-gt"), "ohne eigene Einträge: Hinweis")
        pg.click('#le-gt [data-a="leGT"][data-w="neu"]'); pg.wait_for_selector("dialog[open] #gt-typ")
        pg.select_option("dialog[open] #gt-kat", "netzteil"); pg.fill("dialog[open] #gt-marke", "Hertek"); pg.fill("dialog[open] #gt-typ", "XY-1")
        pg.fill("dialog[open] #gt-bez", "Testnetzteil <b>fett</b>"); pg.fill("dialog[open] #gt-vds", "falsch")
        pg.click("dialog[open] button.primaer"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("dialog[open]").count() == 1 and "VdS-Nr." in pg.inner_text("dialog[open]"), "falsche VdS-Nr. wird abgewiesen")
        pg.fill("dialog[open] #gt-vds", "g 123456"); pg.click("dialog[open] button.primaer")
        warte(pg, "!!document.querySelector('#le-gt-t')")
        g = gespeichert(pg)
        L.pruefe(len(g) == 1 and g[0]["typ"] == "XY-1" and g[0]["vds"] == "G 123456" and g[0]["kat"] == "netzteil", "eigener Typ gespeichert in listen.geraetetypen", g)
        L.pruefe("Testnetzteil <b>fett</b>" in pg.inner_text("#le-gt-t"), "Ausgabe maskiert")
        t = typen(pg, {"kat": "netzteil", "hersteller": "Hertek"})
        L.pruefe(t[-1] == "XY-1*" and "BNW562" in t, "eigener Typ erscheint nach den eingebauten", t)
        pg.click('#le-gt [data-a="leGT"][data-w="um"][data-i="0"]'); pg.wait_for_selector("dialog[open] #gt-typ")
        L.pruefe(pg.input_value("dialog[open] #gt-typ") == "XY-1" and pg.input_value("dialog[open] #gt-kat") == "netzteil", "Ändern: Werte vorbelegt")
        pg.fill("dialog[open] #gt-typ", "XY-2"); pg.click("dialog[open] button.primaer"); pg.wait_for_timeout(300)
        g = gespeichert(pg)
        L.pruefe(len(g) == 1 and g[0]["typ"] == "XY-2", "Ändern gespeichert", g)
        pg.click('#le-gt [data-a="leGT"][data-w="weg"][data-i="0"]'); pg.wait_for_selector("dialog[open]")
        pg.click("dialog[open] button.primaer"); pg.wait_for_timeout(300)
        L.pruefe(gespeichert(pg) == [] and "Noch keine eigenen Gerätetypen" in pg.inner_text("#le-gt"), "Entfernen gespeichert")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
