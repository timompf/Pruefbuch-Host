"""Browsertest – Reiterleisten überall wie bei den Vorgängen: eine Zeile, Überzähliges unter „Mehr ▾“ (Wunsch 11.12.2026).
Aufruf: python tests/browser_leisten.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Reiterleisten")
U = aufbauen(weitere=({"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Halle", "datum": "2026-12-01", "status": "offen"}},
                      {"id": "e92", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "datum": "2026-12-05", "status": "offen"}}))
passt = lambda pg, sel: pg.evaluate("s => { const e = document.querySelector(s); return !!e && e.scrollWidth <= e.clientWidth + 1; }", sel)
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.set_viewport_size({"width": 412, "height": 900})
        for name, hash_, sel in (("Anlage", "/#/anlage/a1", ".seitenmenue"), ("Anlagentechnik", "/#/anlage/a1/technik", ".unterreiter"), ("Vorgänge", "/#/vorgaenge", "#vgtab"), ("Auftrag", "/#/auftrag/au9", "#au-reiter")):
            pg.goto(U.host + hash_); pg.wait_for_selector(sel + " details.mehr summary", timeout=8000)
            L.pruefe(passt(pg, sel) and pg.evaluate("document.documentElement.scrollWidth") <= 412 and pg.locator(sel + " details.mehr summary").is_visible(), name + ": eine Zeile, „Mehr“ sichtbar")
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector(".seitenmenue details.mehr summary")
        pg.click(".seitenmenue details.mehr summary"); bb = pg.locator(".seitenmenue .mehr-liste").bounding_box()
        L.pruefe(bb["x"] >= 0 and bb["x"] + bb["width"] <= 412, "Mehr-Liste im Bild", bb)
        pg.locator(".seitenmenue .mehr-liste a").last.click(); warte(pg, "location.hash.split('/').length > 3")
        pg.wait_for_selector(".seitenmenue a.aktiv"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator(".seitenmenue > a.aktiv").count() == 1 and passt(pg, ".seitenmenue"), "gewählter Reiter aus „Mehr“ steht sichtbar in der Leiste", pg.evaluate("location.hash"))
        pg.keyboard.press("Escape")
        pg.set_viewport_size({"width": 1280, "height": 900}); pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector(".seitenmenue a"); pg.wait_for_timeout(400)
        L.pruefe(pg.locator(".seitenmenue details.mehr").count() == 0, "breiter Bildschirm: Seitenleiste vollständig, ohne „Mehr“")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
