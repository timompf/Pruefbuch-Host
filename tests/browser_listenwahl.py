"""Browsertest – abhängige Auswahllisten: Typ der Zentrale nach Hersteller (Wunsch 11.12.2026). Aufruf: python tests/browser_listenwahl.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Abhängige Listen")
U = aufbauen()
opts = lambda pg, sel: pg.evaluate("s => [...document.getElementById(document.querySelector(s).getAttribute('list')).options].map(o => o.value)", sel)
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector('[data-a="anlageBearb"]'); pg.click('[data-a="anlageBearb"]'); pg.wait_for_selector("dialog[open] #f-modell")
        o = opts(pg, "dialog[open] #f-modell")
        L.pruefe(any("Integral" in x for x in o) and "IQ8-C" not in o, "Hersteller Hekatron: nur Hekatron-Typen", o[:12])
        pg.fill("dialog[open] #f-hersteller", "Esser"); warte(pg, "true"); pg.wait_for_timeout(200)
        o = opts(pg, "dialog[open] #f-modell")
        L.pruefe("IQ8-C" in o and not any("Integral" in x for x in o), "Hersteller geändert: Typen folgen", o[:12])
        pg.fill("dialog[open] #f-hersteller", ""); pg.wait_for_timeout(200)
        o = opts(pg, "dialog[open] #f-modell")
        L.pruefe("IQ8-C" in o and any("Integral" in x for x in o), "ohne Hersteller: alle Typen")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
