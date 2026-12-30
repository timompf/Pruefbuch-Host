"""Anmeldeschutz in der Oberfläche (30.12.2026): Restzeit, bekannter Browser, Hinweis an die Person, Zeile und Freigabe in „Mein Bereich“, Passwortregeln."""
import os, sqlite3, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *
from sicherheit_test import req, NAMEN

L = Lauf("browser_anmeldeschutz"); U = aufbauen(); BILD = os.environ.get("BILDER"); H = U.host


def kontext(b, w, h, touch=False):
    return b.new_context(viewport={"width": w, "height": h}, is_mobile=touch, has_touch=touch, service_workers="block", device_scale_factor=2 if BILD else 1)


def seite(c):
    pg = c.new_page(); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e))); pg.goto(H); pg.wait_for_selector("#anm, #haupt h1"); return pg


def an(pg, login, pw):
    pg.fill("#f-login", login); pg.fill("#f-passwort", pw); pg.click("#anm button.primaer")


def bild(pg, n):
    if BILD: pg.screenshot(path="%s/%s.png" % (BILD, n))


def fremd(login, n):
    c = sqlite3.connect(os.path.join(U.tmp, "daten", "anmeldeschutz.db"), timeout=10)
    c.executemany("INSERT INTO versuch(login,adresse,zeit) VALUES(?,?,?)", [(login, "198.51.100.%d" % i, time.time() - 90) for i in range(n)])
    c.execute("INSERT INTO hinweis VALUES(?,?,?,?)", (ids[login], n, time.time() - 90, "198.51.100.7")); c.execute("INSERT OR REPLACE INTO sperre VALUES(?,?,?)", (login, time.time() - 90, time.time() + 80000)); c.commit(); c.close()


try:
    for login in ("tom", "paula"):
        req(H, "/api/benutzer", {"login": login, "name": NAMEN[login][0], "rolle": NAMEN[login][1], "passwort": "start12345"}, U.A)
        t = req(H, "/api/anmelden", {"login": login, "passwort": "start12345"})[1]["token"]; req(H, "/api/passwort", {"alt": "start12345", "neu": PW[login]}, t)
    ids = {b["login"]: b["id"] for b in req(H, "/api/benutzer", None, U.A)[1]["liste"]}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
        # ---------------- Restzeit auf der Anmeldeseite
        c = kontext(b, 390, 844, True); pg = seite(c)
        for i in range(6):
            an(pg, "paula", "falsch-%d" % i); pg.wait_for_function("() => document.querySelector('#anm .fehler').textContent.length > 10"); pg.wait_for_timeout(150)
        rest = pg.locator("#anm-rest").inner_text(); L.pruefe("1 Minute" in pg.locator("#anm .fehler").inner_text() and rest.startswith(("Noch 0:5", "Noch 1:00")), "Restzeit unter der Meldung", rest)
        pg.wait_for_timeout(1500); L.pruefe(pg.locator("#anm-rest").inner_text() != rest, "Restzeit zählt herunter"); bild(pg, "rest")
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: passt in die Breite")
        an(pg, "tom", PW["tom"]); pg.wait_for_selector("#haupt h1"); L.pruefe(pg.evaluate("(localStorage.getItem('servicebuch-browser') || '').length") == 43, "anderer Anmeldename geht, Browser wird gemerkt")
        # ---------------- Sperre: unbekannter Browser, bekannter Browser mit Hinweis
        fremd("tom", 55)
        c2 = kontext(b, 1300, 900); p2 = seite(c2)
        # der Server-PC selbst (127.0.0.1) ist ausgenommen, daher hier nur der Hinweis; die Sperre prüft server_test_anmeldeschutz
        an(p2, "tom", PW["tom"]); p2.wait_for_selector("dialog[open]"); t = p2.locator("dialog[open]").inner_text()
        L.pruefe("55 Fehlversuche" in t and "198.51.100.7" in t, "Hinweis nach der Anmeldung", t); bild(p2, "hinweis")
        p2.click("dialog[open] button[value=pw]"); p2.wait_for_selector("#pwf"); p2.wait_for_timeout(800); L.pruefe("konto" in p2.url, "„Passwort ändern“ führt zu Mein Konto")
        p2.fill("#f-alt", PW["tom"]); p2.fill("#f-neu", "tom"); p2.fill("#f-neu2", "tom"); p2.click("#pwf button.primaer, #pwf button"); p2.wait_for_function("() => (document.querySelector('#pwf .fehler')?.textContent || '').includes('Zeichen')")
        L.pruefe("12 Zeichen" in p2.locator("#pwf").inner_text(), "Länge steht am Feld"); L.pruefe(not p2.fehler, "keine Fehler im Browser", p2.fehler)
        # ---------------- Administrator: Zeile, Protokoll, Freigabe
        for n, w, h, touch in (("pc", 1300, 900, False), ("handy", 390, 844, True), ("quer", 844, 390, True)):
            c3 = kontext(b, w, h, touch); p3 = seite(c3); an(p3, "admin", PW["admin"]); p3.wait_for_selector("#haupt h1"); p3.goto(H + "/#/mein"); p3.wait_for_selector("#mein-anmeldeschutz li")
            k = p3.locator("#mein-anmeldeschutz"); L.pruefe("55 Fehlversuche" in k.inner_text() and "gesperrt bis" in k.inner_text(), n + ": Zeile in „Mein Bereich“", k.inner_text()); p3.wait_for_timeout(300); bild(p3, "mein-" + n)
            L.pruefe(p3.evaluate("document.documentElement.scrollWidth <= innerWidth"), n + ": passt in die Breite")
            if touch: L.pruefe(p3.evaluate("[...document.querySelectorAll('#mein-anmeldeschutz .b')].every(x => x.getBoundingClientRect().height >= 44)"), n + ": Tippflächen ab 44 px")
            if n != "quer": c3.close()
        p3.click("[data-a=asProtokoll]"); p3.wait_for_selector("#spr-liste"); L.pruefe(p3.input_value("[data-i=sprSuche]") == "tom" and p3.input_value("[data-f=bereich]") == "anmeldung", "„Im Serverprotokoll ansehen“ setzt die Filter")
        p3.goto(H + "/#/mein"); p3.click("[data-a=asFrei]"); p3.wait_for_selector("dialog[open]"); bild(p3, "frei"); p3.click("dialog[open] button.primaer"); p3.wait_for_function("() => !document.querySelector('#mein-anmeldeschutz li')")
        L.pruefe(req(H, "/api/anmeldeschutz", None, U.A)[1]["liste"] == [], "Freigabe"); L.pruefe(not p3.fehler, "keine Fehler im Browser (Administrator)", p3.fehler)
        pg.goto(H + "/#/mein"); pg.wait_for_selector("#haupt h1"); L.pruefe(pg.locator("#mein-anmeldeschutz").count() == 0, "Techniker sieht die Zeile nicht")
        # ---------------- vor dem Update angemeldet
        pg.evaluate("localStorage.removeItem('servicebuch-browser')"); pg.reload(); pg.wait_for_function("() => (localStorage.getItem('servicebuch-browser') || '').length === 43"); L.pruefe(True, "schon angemeldeter Browser wird beim Start bekannt")
        b.close()
finally:
    U.ende()
L.ende()
