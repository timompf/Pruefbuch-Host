"""Hinweis auf neue Versionen (28.12.2026): Karte in „Mein Bereich“ und Abschnitt „Updates“ für den Administrator; Texte aus update.json werden nie als HTML
gezeigt; Techniker sehen nichts. Nutzt ibn_helfer (eigener Server)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *
from server_test_update import vorbereiten, anbieten

L = Lauf("browser_update")
U = Umgebung()
try:
    vorbereiten(U); U.start_host(); U.einrichten()
    with sync_playwright() as p:
        b = starten(p)
        for login, breite, bild in (("admin", 1300, "pc"), ("admin", 390, "handy"), ("tom", 1300, "")):
            if not bild:
                req(U.host, "/api/update", {"aktion": "suchen"}, U.A)
            pg = b.new_page(viewport={"width": breite, "height": 850}); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
            pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", PW[login]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
            if bild:
                if bild == "pc":
                    pg.goto(U.host + "/#/einstellungen/server"); expect(pg.locator("#updates")).to_contain_text("Noch nicht gesucht"); anbieten(U, "99.0.0")
                    pg.click('[data-a="upSuchen"]')
                else:
                    pg.goto(U.host + "/#/einstellungen/server")
                expect(pg.locator("#updates")).to_contain_text("Version 99.0.0"); L.gut(bild + ": neue Version unter „Updates“")
                L.pruefe(pg.locator("#updates ul b").count() == 0 and "<b>Neu</b>" in pg.inner_text("#updates ul"), bild + ": Neuerungen nur als Text")
                a = pg.locator("#updates a.primaer"); L.pruefe(a.get_attribute("href") == "https://github.com/timompf/Pruefbuch-Host/releases/tag/v99.0.0", bild + ": Link zum Release")
                L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), bild + ": nichts läuft über den Rand")
                if os.environ.get("BILDER"):
                    pg.locator("#updates").scroll_into_view_if_needed(); pg.screenshot(path="%s/updates-%s.png" % (os.environ["BILDER"], bild))
                pg.goto(U.host + "/#/mein"); expect(pg.locator("#mein-update")).to_contain_text("Version 99.0.0 ist verfügbar"); L.gut(bild + ": Karte in „Mein Bereich“")
                if os.environ.get("BILDER"):
                    pg.screenshot(path="%s/mein-%s.png" % (os.environ["BILDER"], bild))
            else:
                pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#mein-heute"); pg.wait_for_timeout(500); L.pruefe(pg.locator("#mein-update").count() == 0, "Techniker: keine Karte")
            if bild == "handy":
                pg.goto(U.host + "/#/einstellungen/server"); pg.uncheck('[data-c="upAn"]'); pg.wait_for_timeout(500)
                L.pruefe(req(U.host, "/api/update", None, U.A)[1]["suchen"] is False, "Suche abgeschaltet")
            L.pruefe(not pg.fehler, "keine Fehler im Browser (%s %s)" % (login, breite), pg.fehler); pg.close()
        b.close()
finally:
    U.ende()
L.ende()
