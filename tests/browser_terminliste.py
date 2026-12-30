"""Browsertest – lange Terminliste: Es stehen zuerst nur so viele Zeilen da wie in Übersicht und Auftragsliste; „weitere … anzeigen“ und „alle anzeigen“
holen den Rest, ein anderer Filter beginnt wieder vorn. Aufruf: python tests/browser_terminliste.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser

L = Lauf("Terminliste")
U = aufbauen()
N = 700
zeilen = lambda pg: pg.locator("#haupt table.k-termin tbody tr").count()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche")
        je = pg.evaluate("""async n => { const m = await import('/js/speicher.js'), s = await import('/js/suche.js');
            for (let i = 0; i < n; i++) m.speichere('termin', 'tt' + i, { anlage: 'a1', art: 'Wartung', jahr: 2099, quartal: 1 + i % 4, datum: '2099-' + String(1 + i % 12).padStart(2, '0') + '-' + String(1 + i % 28).padStart(2, '0'), techniker: i % 2 ? 'Tom Tech' : 'Ada Admin', notiz: 'Termin ' + i });
            return s.ZEILEN; }""", N)
        pg.goto(U.host + "/#/termine"); pg.wait_for_selector("#haupt table.k-termin")
        L.pruefe(0 < je < N and zeilen(pg) == je, "zuerst %d von %d Terminen" % (je, N), zeilen(pg))
        L.pruefe("%d von %d Terminen angezeigt" % (je, N) in pg.inner_text("#haupt"), "Hinweis nennt beide Zahlen", pg.locator(".mehrzeilen").inner_text() if pg.locator(".mehrzeilen").count() else "")
        pg.click('.mehrzeilen [data-a="teMehr"]:not([data-n="alle"])'); pg.wait_for_timeout(200)
        L.pruefe(zeilen(pg) == min(2 * je, N), "„weitere anzeigen“ holt die nächsten Zeilen", zeilen(pg))
        pg.select_option('#haupt select[data-c="teTech"]', "Tom Tech"); pg.wait_for_timeout(200)
        L.pruefe(zeilen(pg) == min(je, N // 2), "anderer Filter: wieder von vorn", zeilen(pg))
        pg.select_option('#haupt select[data-c="teTech"]', ""); pg.wait_for_timeout(200)
        pg.click('.mehrzeilen [data-a="teMehr"][data-n="alle"]'); pg.wait_for_timeout(400)
        L.pruefe(zeilen(pg) == N and pg.locator(".mehrzeilen").count() == 0, "„alle anzeigen“ zeigt alle", zeilen(pg))
        pg.goto(U.host + "/#/kalender"); pg.wait_for_selector("#haupt .kalender"); pg.goto(U.host + "/#/termine"); pg.wait_for_selector("#haupt table.k-termin")
        L.pruefe(zeilen(pg) == N, "die Wahl bleibt beim Zurückkommen", zeilen(pg))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
