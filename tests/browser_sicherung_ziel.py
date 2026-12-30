"""Zweiter Ablageort der Sicherung (30.12.2026): Feld unter „Server & Sicherung“ (Speichern, Fehlermeldung, Stand nach „Jetzt sichern“),
Karte „Sicherung prüfen“ in „Mein Bereich“ nur bei einer Warnung und nur für Konten mit dem Recht „Datensicherung“. Nutzt ibn_helfer (eigener Server)."""
import os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *

L = Lauf("browser_sicherung_ziel")
U = Umgebung()
try:
    U.start_host(); U.einrichten()
    ziel = os.path.join(U.tmp, "zweit"); os.makedirs(ziel)
    with sync_playwright() as p:
        b = starten(p)

        def seite(login, breite):
            pg = b.new_page(viewport={"width": breite, "height": 900}); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
            pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", PW[login]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
            return pg

        pg = seite("admin", 1300)
        pg.goto(U.host + "/#/einstellungen/server/sicherung")
        expect(pg.locator("#sv-ziel-stand")).to_contain_text("Kein zweiter Ablageort eingetragen"); L.gut("ohne Ablageort: Hinweis, dass Dateien nur im Datenordner liegen")
        L.pruefe(pg.locator("label:has(#sv-ziel) span").inner_text().startswith("Zweiter Ablageort"), "Feld hat eine Beschriftung")
        # Ordner, den es nicht gibt: Meldung, nichts gespeichert
        pg.fill("#sv-ziel", os.path.join(U.tmp, "gibt-es-nicht")); pg.click('[data-a="svZiel"]')
        expect(pg.locator("#toasts")).to_contain_text("gibt es nicht"); L.gut("Ordner, den es nicht gibt: Meldung")
        L.pruefe(req(U.host, "/api/sicherung", None, U.A)[1]["ziel"]["ordner"] == "", "… und nichts gespeichert")
        # ungespeicherte Eingabe: Rückfrage beim Verlassen
        pg.click('a[href="#/mein"]'); expect(pg.locator("dialog[open]")).to_contain_text("Nicht gespeichert"); pg.click('dialog[open] button:has-text("Hier bleiben")')
        L.pruefe("/einstellungen/server" in pg.url, "ungespeicherte Eingabe: Rückfrage, „Hier bleiben“ bleibt auf der Seite")
        # gültiger Ordner
        pg.fill("#sv-ziel", ziel); pg.click('[data-a="svZiel"]')
        expect(pg.locator("#sv-ziel-stand")).to_contain_text("Noch keine Sicherung dorthin"); L.gut("Ablageort gespeichert, Stand „noch keine Sicherung“")
        L.pruefe(pg.input_value("#sv-ziel") == ziel, "Feld zeigt den gespeicherten Ordner")
        pg.click('[data-a="svSichern"]')
        expect(pg.locator("#sv-ziel-stand")).to_contain_text("Zuletzt", timeout=30000); L.gut("„Jetzt sichern“: Stand zeigt den Lauf")
        unter = os.path.join(ziel, "servicebuch-sicherung")
        L.pruefe(os.path.isfile(os.path.join(unter, "stand.json")) and len(os.listdir(os.path.join(unter, "sicherung"))) >= 1, "am Ablageort liegen Sicherung und Stand", os.listdir(ziel))
        L.pruefe(pg.locator("#sv-ziel-warn").count() == 0, "keine Warnung nach gelungenem Lauf")
        L.pruefe(pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), "PC: nichts läuft über den Rand")
        if os.environ.get("BILDER"):
            pg.locator("#sv-ziel").scroll_into_view_if_needed(); pg.screenshot(path="%s/sicherung-ziel-pc.png" % os.environ["BILDER"])
        pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#mein-sicherung", state="attached")
        pg.wait_for_timeout(600); L.pruefe(pg.locator('[data-teil="sicherung"]').count() == 0, "Mein Bereich: keine Karte, solange alles stimmt")
        pg.close()

        # Ablageort fällt aus (Ordner fehlt, z. B. Laufwerk nicht eingehängt): Warnung in den Einstellungen und in „Mein Bereich“
        shutil.rmtree(ziel)
        req(U.host, "/api/sicherung", {}, U.A)
        for i in range(100):
            z = req(U.host, "/api/sicherung", None, U.A)[1]["ziel"]
            if z["warnung"]:
                break
            time.sleep(0.2)
        L.pruefe(bool(z["warnung"]), "Ablageort fehlt: Server meldet eine Warnung", z)
        for breite, bild in ((1300, "pc"), (390, "handy")):
            pg = seite("admin", breite)
            pg.goto(U.host + "/#/mein")
            k = pg.locator('#mein-sicherung [data-teil="sicherung"]'); expect(k).to_contain_text("Zweiter Ablageort"); L.gut(bild + ": Karte „Sicherung prüfen“ in „Mein Bereich“")
            L.pruefe(pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), bild + ": Mein Bereich läuft nicht über den Rand")
            if os.environ.get("BILDER"):
                pg.screenshot(path="%s/sicherung-karte-%s.png" % (os.environ["BILDER"], bild))
            k.locator("a.b").click(); expect(pg.locator("#sv-ziel-warn")).to_contain_text("Zweiter Ablageort"); L.gut(bild + ": Knopf führt zu den Einstellungen, dort steht die Warnung")
            expect(pg.locator("#sv-ziel-stand")).to_contain_text("fehlgeschlagen")
            L.pruefe("zuletzt gelungen" in pg.inner_text("#sv-ziel-stand"), bild + ": Stand nennt den letzten gelungenen Lauf", pg.inner_text("#sv-ziel-stand"))
            L.pruefe(pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), bild + ": Einstellungen laufen nicht über den Rand")
            if os.environ.get("BILDER"):
                pg.locator("#sv-ziel").scroll_into_view_if_needed(); pg.screenshot(path="%s/sicherung-warnung-%s.png" % (os.environ["BILDER"], bild))
            L.pruefe(not pg.fehler, bild + ": keine Skriptfehler", pg.fehler); pg.close()

        # Techniker: keine Karte, keine Auskunft
        pg = seite("tom", 1300); pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#haupt h1"); pg.wait_for_timeout(600)
        L.pruefe(pg.locator("#mein-sicherung").count() == 0 and "Sicherung prüfen" not in pg.inner_text("#haupt"), "Techniker: keine Karte")
        L.pruefe(req(U.host, "/api/sicherung/hinweis", None, U.tok["tom"])[0] == 403, "Techniker: Server gibt keine Auskunft")
        L.pruefe(not pg.fehler, "Techniker: keine Skriptfehler", pg.fehler); pg.close()

        # Ablageort entfernen
        pg = seite("admin", 1300); pg.goto(U.host + "/#/einstellungen/server/sicherung"); pg.fill("#sv-ziel", ""); pg.click('[data-a="svZiel"]')
        expect(pg.locator("#sv-ziel-stand")).to_contain_text("Kein zweiter Ablageort eingetragen"); L.gut("Ablageort entfernt")
        L.pruefe(pg.locator("#sv-ziel-warn").count() == 0, "… danach keine Warnung mehr"); pg.close()
        b.close()
finally:
    U.ende()
L.ende()
