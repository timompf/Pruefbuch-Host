"""Browsertest: neuer Eintrag, den der Server ablehnt (30.12.2026). Der Techniker erfasst ohne Verbindung, das Recht fehlt inzwischen: Die Meldung nennt,
wo der Eintrag liegt. Die Projektleiterin übernimmt ihn unter Konflikte bzw. verwirft ihn nach Rückfrage. PC und Handy-Breite.
Aufruf: python tests/browser_neue_abgelehnt.py   (BILDER=<Ordner>: zusätzlich Bilder ablegen)"""
import os, sys, time
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW
from ibn_helfer import Lauf
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "helfer"))
from browser import starten

L = Lauf("browser_neue_abgelehnt")
U = Umgebung(); U.start_host(); U.einrichten(nutzer=("tom", "paula"))
BILDER = os.environ.get("BILDER")
SP = "const S = await import('./js/speicher.js');"


def warte(pg, bedingung, sek=15):
    """Bis eine asynchrone Bedingung gilt (wait_for_function wartet auf ein Versprechen nicht, es gilt dort sofort als erfüllt)"""
    ende = time.time() + sek
    while not pg.evaluate(bedingung):
        if time.time() > ende:
            raise AssertionError("Zeit abgelaufen: " + bedingung)
        pg.wait_for_timeout(100)


def anmelden(b, login, **mehr):
    c = b.new_context(**mehr); pg = c.new_page(); pg.on("pageerror", lambda e: fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", PW[login]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
    pg.evaluate("async () => { %s await S.abgleich(); }" % SP)
    return c, pg


def bild(pg, name):
    if BILDER:
        os.makedirs(BILDER, exist_ok=True); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


fehler = []
try:
    with sync_playwright() as p:
        b = starten(p)
        ct, t = anmelden(b, "tom", viewport={"width": 1300, "height": 900}, device_scale_factor=2)
        ct.set_offline(True)
        t.evaluate("async () => { %s S.speichere('einsatz', 'e1', { anlage: 'a1', art: 'stoerung', titel: 'Störung Halle', bericht: 'Leitung geprüft', techniker: 'Tom Tech' }); S.speichere('einsatz', 'e2', { anlage: 'a1', art: 'stoerung', titel: '<b>Zweiter</b>' }); }" % SP)
        req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"taetig": ["wartung"]}}, U.A, "PUT")
        ct.set_offline(False)
        t.evaluate("async () => { %s await S.abgleich(); }" % SP)
        expect(t.locator("body")).to_contain_text("Der Eintrag ist nicht verloren"); L.gut("Meldung nennt, wo der Eintrag liegt")
        bild(t, "techniker-meldung")

        cp, q = anmelden(b, "paula", viewport={"width": 1300, "height": 900}, device_scale_factor=2)
        q.goto(U.host + "/#/einstellungen/konflikte")
        z = q.locator("#ab-konflikte tbody tr", has_text="Störung Halle")
        expect(z).to_have_count(1)
        for text in ("Neuer Eintrag", "BMZ Halle", "von Tom Tech", "Leitung geprüft", "Abgelehnt:", "nicht freigegeben"):
            expect(z).to_contain_text(text)
        L.gut("Zeile: Anlage, Techniker, Inhalt, Grund")
        L.pruefe(q.locator("#ab-konflikte b", has_text="Zweiter").count() == 0, "Inhalt maskiert")
        bild(q, "konflikte-pc")
        z.locator('[data-a="kfNeuUebernehmen"]').click()
        expect(z).to_have_count(0)
        d = U.hol(U.host, U.A, "e1").get("d") or {}
        L.pruefe(d.get("bericht") == "Leitung geprüft" and d.get("techniker") == "Tom Tech", "übernommen: Eintrag am Server", d)
        warte(q, "async () => (await import('./js/speicher.js')).hol('e1')?.titel === 'Störung Halle'"); L.gut("Eintrag auch im Browser da")

        ch, h = anmelden(b, "paula", viewport={"width": 390, "height": 800}, device_scale_factor=2)
        h.goto(U.host + "/#/einstellungen/konflikte")
        z = h.locator("#ab-konflikte tbody tr", has_text="Zweiter")
        expect(z.locator('[data-a="kfNeuVerwerfen"]')).to_be_visible()
        z.scroll_into_view_if_needed(); bild(h, "konflikte-handy")
        L.pruefe(h.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"), "Handy: Seite ohne waagerechte Rollleiste")
        z.locator('[data-a="kfNeuVerwerfen"]').click()
        expect(h.locator("dialog[open]")).to_contain_text("Zweiter"); bild(h, "verwerfen-handy")
        h.locator("dialog[open] button", has_text="Verwerfen").click()
        expect(z).to_have_count(0)
        L.pruefe(U.hol(U.host, U.A, "e2").get("fehlt") and not req(U.host, "/api/konflikte", None, U.A)[1]["liste"], "verworfen: nichts angelegt, Liste leer")
        L.pruefe(not fehler, "keine Skriptfehler", fehler)
        b.close()
finally:
    U.ende()
L.ende()
