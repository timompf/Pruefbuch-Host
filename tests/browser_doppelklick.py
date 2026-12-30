"""Doppelklick (Gesamtprüfung 30.12.2026): Ein Doppelklick auf eine Schaltfläche öffnet ihr Fenster nur einmal – auch wenn das Fenster erst nach
einem kurzen Laden erscheint. Schnelles zweimaliges Tippen auf eine Schaltfläche, die sofort wirkt (Umschalter, Zähler), bleibt zweimal wirksam.
Aufruf: python3 tests/browser_doppelklick.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import ibn_helfer as H

L = H.Lauf("browser_doppelklick")
U = H.aufbauen()
try:
    with sync_playwright() as p:
        b, pg = H.browser(U, p)
        offen = lambda: pg.evaluate("() => document.querySelectorAll('dialog[open]').length")

        def zu():
            for _ in range(4):
                if not pg.evaluate("() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (!d) return false; d.close('abbruch'); return true; }"):
                    break
                pg.wait_for_timeout(80)

        for seite, aktion in (("#/anlage/a1", "anlageBearb"), ("#/anlage/a1", "objektBearb"), ("#/anlage/a1", "kontaktNeu"), ("#/kunde/k1", "kundeBearb"),
                              ("#/kunde/k1", "kdObjektVerbinden"), ("#/objekt/o1", "objektBearb"), ("#/objekt/o1", "kontaktNeu"), ("#/auftraege", "auftragNeuGlobal"),
                              ("#/", "neueAnlage"), ("#/termine", "kaNeu")):
            pg.goto(U.host + "/" + seite); pg.wait_for_timeout(400)
            l = pg.locator('#haupt [data-a="%s"]:visible' % aktion).first
            text = l.inner_text().strip()[:30]
            l.dblclick(); pg.wait_for_timeout(500)
            L.pruefe(offen() == 1, "%s › „%s“: Doppelklick öffnet ein Fenster" % (seite, text), offen())
            zu()
            L.pruefe(offen() == 0, "%s › „%s“: danach ist kein Fenster mehr offen" % (seite, text), offen())
            pg.locator('#haupt [data-a="%s"]:visible' % aktion).first.click(); pg.wait_for_timeout(400)
            L.pruefe(offen() == 1, "%s › „%s“: ein neuer Klick öffnet das Fenster wieder" % (seite, text), offen())
            zu()

        # eigene Schaltflächen: sofort wirkend (zählt jeden Klick) und mit Wartezeit (zählt einen je Doppelklick)
        pg.goto(U.host + "/#/"); pg.wait_for_timeout(300)
        pg.evaluate("""async () => { const { A } = await import('./js/kern.js'); window.__sofort = 0; window.__lang = 0;
            A.testSofort = () => { window.__sofort++; };
            A.testLang = async () => { window.__lang++; await new Promise(r => setTimeout(r, 400)); };
            document.querySelector('#haupt').insertAdjacentHTML('afterbegin', '<p><button class="b" data-a="testSofort" id="t-sofort">sofort</button> <button class="b" data-a="testLang" id="t-lang">lang</button></p>'); }""")
        pg.locator("#t-sofort").dblclick(); pg.wait_for_timeout(100)
        L.pruefe(pg.evaluate("window.__sofort") == 2, "sofort wirkende Schaltfläche: zweimal Tippen wirkt zweimal", pg.evaluate("window.__sofort"))
        pg.locator("#t-lang").dblclick(); pg.wait_for_timeout(100)
        L.pruefe(pg.evaluate("window.__lang") == 1, "Schaltfläche mit Wartezeit: Doppelklick wirkt einmal", pg.evaluate("window.__lang"))
        pg.wait_for_timeout(500); pg.locator("#t-lang").click(); pg.wait_for_timeout(100)
        L.pruefe(pg.evaluate("window.__lang") == 2, "… nach deren Ende wirkt ein neuer Klick", pg.evaluate("window.__lang"))
        pg.locator("#t-lang").focus(); pg.wait_for_timeout(450); pg.keyboard.press("Enter"); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
        L.pruefe(pg.evaluate("window.__lang") == 4, "Tastatur: zweimal Enter wirkt zweimal (kein Doppelklick)", pg.evaluate("window.__lang"))
        # eine Aktion, die scheitert: der Fehler bleibt sichtbar (wie bisher als Skriptfehler gemeldet) und sperrt die Schaltfläche nicht
        vorher = len(pg.fehler)
        pg.evaluate("""async () => { const { A } = await import('./js/kern.js'); window.__kaputt = 0; A.testKaputt = async () => { window.__kaputt++; await new Promise(r => setTimeout(r, 50)); throw new Error('Testfehler der Aktion'); };
            document.querySelector('#haupt').insertAdjacentHTML('afterbegin', '<p><button class="b" data-a="testKaputt" id="t-kaputt">kaputt</button></p>'); }""")
        pg.locator("#t-kaputt").click(); pg.wait_for_timeout(300)
        L.pruefe(any("Testfehler der Aktion" in f for f in pg.fehler[vorher:]), "Fehler einer Aktion wird weiter gemeldet", pg.fehler[vorher:])
        pg.locator("#t-kaputt").dblclick(); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate("window.__kaputt") == 2, "… und sperrt die Schaltfläche nicht", pg.evaluate("window.__kaputt"))
        del pg.fehler[vorher:]
        L.pruefe(not pg.fehler, "keine Fehler in der Konsole", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
