"""Browsertest – Knopf „Karte“ (geo:-Verweis für die Karten-App) auf der Objektseite und in Anlage › Übersicht
(Befunde Teil E vom 18.12.2026, E10; Auftragsblatt und „Heute“ prüfen browser_auftragsblatt.py und browser_heute.py).
Aufruf: python tests/browser_karte.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser

L = Lauf("Knopf „Karte“ auf Objektseite und Anlagenübersicht")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle"}, weitere=(
    E("o9", "objekt", {"name": "Lager ohne Anschrift"}),
    E("a9", "anlage", {"objekt": "o9", "kunde": "k1", "typ": "BMA", "bez": "BMA Lager", "anr": "4799"}),
))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, 390)
        pg.goto(U.host + "/#/objekt/o1"); pg.wait_for_selector("#ob-kopf")
        h = pg.locator("#ob-kopf a[data-karte]")
        L.pruefe(h.count() == 1, "Objektseite: Knopf „Karte“ im Kopf")
        href = h.get_attribute("href") if h.count() else ""
        L.pruefe(href.startswith("geo:0,0?q=") and "Werkweg" in href and "30159" in href and "Hannover" in href, "Objektseite: geo: mit Anschrift des Objekts", href)
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: nichts läuft über")
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#an-vorort")
        h = pg.locator("#an-vorort .ld-d.wahl a[data-karte]")
        L.pruefe(h.count() == 1 and "Werkweg" in (h.get_attribute("href") or ""), "Anlage › Übersicht: Knopf „Karte“ beim Objekt", h.get_attribute("href") if h.count() else "")
        pg.goto(U.host + "/#/objekt/o9"); pg.wait_for_selector("#ob-kopf")
        L.pruefe(pg.locator("#ob-kopf a[data-karte]").count() == 0, "Objekt ohne Anschrift: kein Knopf „Karte“")
        pg.goto(U.host + "/#/anlage/a9"); pg.wait_for_selector("#an-vorort")
        L.pruefe(pg.locator("#an-vorort .ld-d.wahl").count() == 1 and pg.locator("#an-vorort a[data-karte]").count() == 0, "Anlage an Objekt ohne Anschrift: kein Knopf „Karte“")
        b.close()
finally:
    U.ende()
L.ende()
