"""Browsertest – Quartal nur bei Prüfungsterminen (27.12.2026): Wartung und Inspektion gehören zu Jahr und Quartal, andere Termine nur zu ihrem Datum.
Aufruf: python tests/browser_termin_quartal.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte, ok

L = Lauf("Quartal nur bei Prüfungsterminen")
U = aufbauen(weitere=(
    {"id": "tAlt", "art": "termin", "basis": 0, "felder": {"anlage": "a1", "jahr": 2027, "quartal": 2, "datum": "2027-05-04", "art": "Instandsetzung", "techniker": "Ada Admin", "erledigt": False}},
))
D = "dialog[open] "


def planen(pg):
    pg.evaluate("async () => { const k = await import('./js/kern.js'); const b = document.createElement('button'); b.dataset.id = 'a1'; k.A.terminPlanen(b); }")
    pg.wait_for_selector(D + "#f-art")


def sichtbar(pg):
    return [pg.locator(D + "#f-" + k).is_visible() for k in ("jahr", "quartal")]


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1/termine"); pg.wait_for_selector("table.k-termin")
        planen(pg)
        L.pruefe(pg.input_value(D + "#f-art") == "Wartung" and sichtbar(pg) == [True, True], "Wartung: Jahr und Quartal werden abgefragt", sichtbar(pg))
        pg.select_option(D + "#f-art", "Instandsetzung")
        L.pruefe(sichtbar(pg) == [False, False], "Instandsetzung: Jahr und Quartal ausgeblendet", sichtbar(pg))
        ok(pg)
        L.pruefe("Erster Tag" in pg.locator(D + ".fehler").inner_text(), "Instandsetzung braucht ein Datum", pg.locator(D + ".fehler").inner_text())
        pg.select_option(D + "#f-art", "Inspektion")
        L.pruefe(sichtbar(pg) == [True, True], "Inspektion: Jahr und Quartal wieder da", sichtbar(pg))
        pg.select_option(D + "#f-art", "Begehung"); pg.fill(D + "#f-datum", "2027-08-03"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        t = [x for x in liste(pg, "termin") if x.get("art") == "Begehung"]
        L.pruefe(len(t) == 1 and t[0]["jahr"] == 2027 and not t[0]["quartal"], "Begehung: Jahr aus dem Datum, kein Quartal", t)
        # Wartung bleibt ohne Datum planbar
        planen(pg); pg.select_option(D + "#f-jahr", "2027"); pg.select_option(D + "#f-quartal", "4"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        t = [x for x in liste(pg, "termin") if x.get("art") == "Wartung"]
        L.pruefe(len(t) == 1 and t[0]["jahr"] == 2027 and t[0]["quartal"] == 4 and not t[0]["datum"], "Wartung ohne Datum: Jahr und Quartal gespeichert", t)
        # Listen: Spalte Quartal nur bei Prüfungen gefüllt, auch bei früher angelegten Terminen
        for ort in ("/#/anlage/a1/termine", "/#/termine"):
            pg.goto(U.host + ort); pg.wait_for_selector("table.k-termin tbody tr")
            alt, wa = pg.locator("table.k-termin tbody tr", has_text="Instandsetzung").inner_text(), pg.locator("table.k-termin tbody tr", has_text="Wartung").inner_text()
            L.pruefe("Q2/2027" not in alt and "Q4/2027" in wa, "Liste %s: Quartal nur bei der Wartung" % ort, [alt, wa])
        # früher angelegten Termin bearbeiten: kein Quartal mehr
        pg.evaluate("async () => { const k = await import('./js/kern.js'); const b = document.createElement('button'); b.dataset.id = 'tAlt'; k.A.terminBearbeiten(b); }")
        pg.wait_for_selector(D + "#f-art")
        L.pruefe(sichtbar(pg) == [False, False], "Bearbeiten einer Instandsetzung: ohne Jahr und Quartal", sichtbar(pg))
        ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        x = hol(pg, "tAlt")
        L.pruefe(not x["quartal"] and x["jahr"] == 2027 and x["datum"] == "2027-05-04", "Bearbeiten: Quartal entfernt, Datum bleibt", x)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
