"""Browsertest: Marke „⚠“ an Feldern mit offenem Konflikt (21.12.2026).
Gleichzeitige Änderung am Kunden k1 → Kopfmarke auf der Kundenseite, Marke hinter „Name“ im Dialog „Kunde bearbeiten“ (Drüberfahren: Beschreibung),
Klick öffnet Popup mit beiden Werten; „Verworfenen übernehmen“ setzt den Wert und die Marke verschwindet. Als Techniker: Marke und Popup ohne Knöpfe.
Handy-Breite: Marke groß genug zum Tippen, Popup ohne waagerechte Rollleiste. Aufruf: python tests/browser_konfliktmarke.py"""
import os, sys
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW
from ibn_helfer import Lauf, warte
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "helfer"))
from browser import starten

L = Lauf("browser_konfliktmarke")
U = Umgebung(); U.start_host(); U.einrichten(nutzer=("tom",))
v = U.hol(U.host, U.A, "k1")["v"]
U.sync(U.host, U.A, {"id": "k1", "art": "kunde", "basis": v, "felder": {"name": "Testkunde Büro"}})
U.sync(U.host, U.A, {"id": "k1", "art": "kunde", "basis": v, "felder": {"name": "Testkunde Handy"}})      # gleiche Basis: gleichzeitig geändert
kf = req(U.host, "/api/konflikte", None, U.A)[1]["liste"]
L.pruefe(len(kf) == 1 and kf[0]["feld"] == "name", "Konflikt am Server angelegt", kf)


def anmelden(pg, login):
    pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", PW[login]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")


try:
    with sync_playwright() as p:
        b = starten(p)
        pg = b.new_page(viewport={"width": 1300, "height": 950}); fehler = []
        pg.on("pageerror", lambda e: fehler.append(str(e)))
        anmelden(pg, "admin")
        pg.goto(U.host + "/#/kunde/k1")
        kopf = pg.locator("h1 .kf-kopf")
        expect(kopf).to_have_text("⚠ 1 gleichzeitige Änderung"); L.gut("Kopfmarke auf der Kundenseite")
        pg.locator('[data-a="kundeBearb"]').first.click()
        m = pg.locator('dialog[open] label.feld:has(#f-name) .kf-marke')
        expect(m).to_have_count(1); L.gut("Marke hinter „Name“ im Bearbeiten-Dialog")
        L.pruefe((m.get_attribute("title") or "").startswith("Gleichzeitig geändert am") and "Testkunde Büro" in m.get_attribute("title"), "Beschreibung beim Drüberfahren", m.get_attribute("title"))
        L.pruefe(pg.locator('dialog[open] label.feld:has(#f-nr) .kf-marke').count() == 0, "keine Marke an Feldern ohne Konflikt")
        L.pruefe(pg.locator('dialog[open] label.feld:has(#f-name)').get_attribute("for") == "f-name", "Beschriftung bleibt beim Feld (for)")
        m.click()
        pop = pg.locator("dialog[open] .kf-liste")
        expect(pop).to_contain_text("Testkunde Büro"); expect(pop).to_contain_text("Testkunde Handy"); L.gut("Popup zeigt verworfenen und behaltenen Wert")
        pg.locator('dialog[open] [data-tun="uebernehmen"]').click()
        pg.locator("dialog[open] button.primaer", has_text="Übernehmen").click()        # Rückfrage „Wert übernehmen“
        warte(pg, "!document.querySelector('dialog[open] .kf-liste')")
        pg.keyboard.press("Escape")       # Dialog „Kunde bearbeiten“ schließen
        warte(pg, "!document.querySelector('dialog[open]')")
        expect(pg.locator("h1 .kf-kopf")).to_have_count(0); L.gut("nach dem Übernehmen keine Marke mehr")
        L.pruefe(req(U.host, "/api/konflikte", None, U.A)[1]["liste"] == [], "Konflikt am Server erledigt")

        # zweiter Konflikt; Techniker (Handy-Breite) sieht Marke und Popup ohne Knöpfe
        v = U.hol(U.host, U.A, "k1")["v"]
        U.sync(U.host, U.A, {"id": "k1", "art": "kunde", "basis": v, "felder": {"ort": "Bonn"}})
        U.sync(U.host, U.A, {"id": "k1", "art": "kunde", "basis": v, "felder": {"ort": "Köln"}})
        pg2 = b.new_page(viewport={"width": 390, "height": 800})
        pg2.on("pageerror", lambda e: fehler.append(str(e)))
        anmelden(pg2, "tom")
        pg2.goto(U.host + "/#/kunde/k1")
        k2 = pg2.locator("h1 .kf-kopf")
        expect(k2).to_have_count(1); L.gut("Techniker sieht die Kopfmarke")
        bb = k2.bounding_box()
        L.pruefe(bb and bb["height"] >= 28, "Kopfmarke am Handy tippbar", bb)
        k2.click()
        expect(pg2.locator("dialog[open] .kf-liste")).to_contain_text("Bonn"); L.gut("Popup am Handy")
        L.pruefe(pg2.locator('dialog[open] [data-a="kfMarkeTun"]').count() == 0, "Techniker: Popup ohne Übernehmen/Erledigt")
        L.pruefe(pg2.evaluate("() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1; }"), "Popup ohne waagerechte Rollleiste")
        L.pruefe(not fehler, "keine Skriptfehler", fehler)
        b.close()
finally:
    U.ende()
L.ende()
