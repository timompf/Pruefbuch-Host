"""Browsertest Lastenheft 16.12.2026 (2.6): Unterschrift am Handy hochkant – das Feld liegt quer über die lange Seite,
ein Strich „von links nach rechts“ der gedrehten Fläche wird als Strich von links nach rechts gespeichert.
Aufruf: python tests/browser_unterschrift_quer.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, speichere, ok, sync_playwright

L = Lauf("Unterschrift quer")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.set_viewport_size({"width": 390, "height": 844})
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        did = speichere(pg, "dokument", None, {"anlage": "a1", "art": "ibnprotokoll", "titel": "Inbetriebnahmeprotokoll", "kopf": {"kunde": "Musterbau GmbH"},
                                               "bloecke": [{"art": "kopfdaten"}, {"art": "unterschrift", "rollen": ["Errichter", "Betreiber"]}]})
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector('[data-a="dkFertig"]')
        pg.click('[data-a="dkFertig"]'); ok(pg); pg.wait_for_selector("dialog[open] #sigc")
        warte(pg, "document.querySelector('dialog[open]').classList.contains('sig-gedreht')")
        pg.wait_for_timeout(300)
        c = pg.locator("dialog[open] #sigc").bounding_box()
        L.pruefe(max(c["width"], c["height"]) >= 0.9 * 844, "Zeichenfläche über mindestens 90 % der langen Seite", c)
        k = pg.locator("dialog[open] button[value=ok]").bounding_box()
        L.pruefe(k and 0 <= k["x"] and k["x"] + k["width"] <= 390 and 0 <= k["y"] and k["y"] + k["height"] <= 844, "Knopf „Unterschreiben“ im Bild", k)
        pg.screenshot(path="/tmp/unterschrift_quer.png")
        # gedreht (90° im Uhrzeigersinn): links → rechts der Fläche = oben → unten am Bildschirm
        x = c["x"] + c["width"] / 2
        pg.mouse.move(x, c["y"] + 0.1 * c["height"]); pg.mouse.down()
        for i in range(1, 9): pg.mouse.move(x, c["y"] + (0.1 + 0.1 * i) * c["height"])
        pg.mouse.up(); ok(pg)
        warte(pg, "document.querySelector('#dk-us p[data-rolle=\"Errichter\"]')?.textContent.includes('✓')")
        st = hol(pg, did)["us_errichter"]["striche"][0]
        L.pruefe(st[0][0] < 0.2 and st[-1][0] > 0.8 and all(abs(pt[1] - 0.5) < 0.1 for pt in st), "Strich gespeichert von links nach rechts, mittig", (st[0], st[-1]))
        L.pruefe(not pg.locator("dialog[open]").count(), "Dialog geschlossen")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
