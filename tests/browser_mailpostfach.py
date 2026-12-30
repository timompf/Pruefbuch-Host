"""Allgemeines Mail-Postfach (30.12.2026): Der Administrator trägt es unter Einstellungen › Server & Sicherung ein; danach zeigt
Mein Konto › E-Mail nur noch die eigenen Angaben (eigene Adresse für Blindkopie und Antworten), und der Sendedialog nennt den Weg.
Nutzt ibn_helfer (eigener Server) und den Test-Mailserver aus tests/helfer/smtp_test.py."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *
import smtp_test

L = Lauf("browser_mailpostfach")
POST = smtp_test.POST
SMTP_PORT, srv = smtp_test.starten()
KW = "Erfunden-Service-9911"          # erfundenes Kennwort des Test-Postfachs
U = Umgebung()


def toast(pg, text):
    expect(pg.locator(".toast", has_text=text).last).to_be_visible(timeout=15000)


try:
    U.start_host(); U.einrichten()
    s, x = req(U.host, "/api/dateien?anlage=a1&name=Laufkarten.pdf", None, U.A, "POST", roh=b"%PDF-1.4 erfundener Plan"); assert s in (200, 201), (s, x)
    with sync_playwright() as p:
        b = starten(p)

        def seite(login, breite):
            pg = b.new_page(viewport={"width": breite, "height": 900}); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
            pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", PW[login]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
            return pg

        # Techniker vorher: eigener Ausgangsserver wie bisher, kein Abschnitt für das allgemeine Postfach
        pg = seite("tom", 1300); pg.goto(U.host + "/#/einstellungen/konto/mail"); pg.wait_for_selector("#mlf")
        L.pruefe(pg.locator("#ml-server").count() == 1 and pg.locator("#ml-allgemein").count() == 0, "ohne allgemeines Postfach: eigener Ausgangsserver wie bisher")
        pg.goto(U.host + "/#/einstellungen/server/postfach"); pg.wait_for_timeout(500)
        L.pruefe(pg.locator("#sv-postfach").count() == 0, "Techniker sieht den Abschnitt des Administrators nicht"); pg.close()

        # Administrator trägt das Postfach ein
        pg = seite("admin", 1300); pg.goto(U.host + "/#/einstellungen/server/postfach"); pg.wait_for_selector("#mpf")
        expect(pg.locator("#sv-postfach")).to_contain_text("Ohne Eintrag sendet jeder über seinen eigenen Ausgangsserver"); L.gut("Administrator: Abschnitt „Allgemeines Mail-Postfach“ mit Erklärung")
        L.pruefe(pg.locator('[data-a="mpTest"]').count() == 0 and pg.locator('[data-a="mpWeg"]').count() == 0, "ohne Eintrag: weder Testmail noch Entfernen")
        pg.click("#mpf button.primaer"); L.pruefe(pg.locator("#mp-absender:invalid").count() == 1 and req(U.host, "/api/mail/allgemein", None, U.A)[1]["aktiv"] is False, "leeres Formular: Pflichtfeld gemeldet, nichts gespeichert")
        for k, v in {"absender": "service@firma.example", "absender_name": "Musterfirma Service", "server": "127.0.0.1", "port": str(SMTP_PORT), "benutzer": "service", "passwort": KW}.items():
            pg.fill("#mp-" + k, v)
        L.pruefe(pg.get_attribute("#mp-passwort", "type") == "password", "Kennwort wird verdeckt eingegeben")
        pg.select_option("#mp-sicherheit", "keine"); pg.click("#mpf button.primaer"); toast(pg, "Allgemeines Postfach gespeichert")
        expect(pg.locator("#sv-postfach")).to_contain_text("Alle Mails gehen über service@firma.example hinaus"); L.gut("gespeichert: Abschnitt nennt das Postfach")
        expect(pg.locator("#mp-passwort")).to_have_value(""); expect(pg.locator("label", has_text="Passwort (gespeichert")).to_be_visible(); L.gut("Kennwort steht nicht wieder im Feld")
        pg.click('[data-a="mpTest"]'); toast(pg, "Testmail gesendet an service@firma.example")
        L.pruefe(len(POST) == 1 and POST[0]["anmeldung"] == ("service", KW) and POST[0]["an"] == ["service@firma.example"], "Testmail an das Postfach kam an", POST[-1:])
        L.pruefe(pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), "PC: nichts läuft über den Rand")
        if os.environ.get("BILDER"):
            pg.locator("#sv-postfach").scroll_into_view_if_needed(); pg.screenshot(path="%s/postfach-admin-pc.png" % os.environ["BILDER"])
        L.pruefe(not pg.fehler, "Administrator: keine Skriptfehler", pg.fehler); pg.close()

        # Techniker danach: nur noch eigene Angaben
        for breite, bild in ((1300, "pc"), (390, "handy")):
            pg = seite("tom", breite); pg.goto(U.host + "/#/einstellungen/konto/mail"); pg.wait_for_selector("#mlf")
            expect(pg.locator("#ml-allgemein")).to_contain_text("service@firma.example"); L.gut(bild + ": Hinweis auf das allgemeine Postfach")
            L.pruefe(pg.locator("#ml-server").count() == 0 and pg.locator("#ml-passwort").count() == 0 and pg.locator("#ml-absender").count() == 1, bild + ": nur eigene Angaben, kein Server und kein Kennwort")
            L.pruefe(pg.locator("label:has(#ml-absender) span").first.inner_text().startswith("Eigene Adresse"), bild + ": Feld heißt „Eigene Adresse“")
            if bild == "pc":
                pg.click('[data-a="mlTest"]'); toast(pg, "eigene Adresse"); L.gut("Testmail ohne eigene Adresse: Hinweis")
                pg.fill("#ml-absender", "tom@firma.example"); pg.fill("#ml-signatur", "Gruß Tom"); pg.click("#mlf button.primaer"); toast(pg, "gespeichert"); pg.wait_for_timeout(400)
                pg.click('[data-a="mlTest"]'); toast(pg, "Testmail gesendet an tom@firma.example")
                L.pruefe(POST[-1]["an"] == ["tom@firma.example"] and POST[-1]["von"] == "service@firma.example", "Testmail an die eigene Adresse über das Postfach", POST[-1])
            L.pruefe(pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), bild + ": Einstellungen laufen nicht über den Rand")
            if os.environ.get("BILDER"):
                pg.screenshot(path="%s/postfach-konto-%s.png" % (os.environ["BILDER"], bild))
            # Sendedialog nennt Weg und Blindkopie
            pg.goto(U.host + "/#/anlage/a1/dokumente"); reiter(pg, '#doktab [data-dt="dok"]'); pg.locator('[data-a="dokMail"]').first.click()      # „Dateien“ kann unter „Mehr“ liegen (schmaler Bildschirm, breitere Schrift)
            d = pg.locator("dialog[open]"); expect(d.locator("#ma-postfach")).to_contain_text("Versand über service@firma.example. Du bekommst eine Blindkopie an tom@firma.example."); L.gut(bild + ": Sendedialog nennt Postfach und Blindkopie")
            L.pruefe(pg.evaluate("() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1; }"), bild + ": Dialog läuft nicht über den Rand")
            if os.environ.get("BILDER"):
                pg.screenshot(path="%s/postfach-dialog-%s.png" % (os.environ["BILDER"], bild))
            if bild == "pc":
                n = len(POST); d.locator("#ma-an").fill("kunde@kunde.example"); d.locator("button[value=ok]").last.click(); expect(pg.locator("dialog[open]")).to_have_count(0, timeout=20000)
                for _ in range(100):
                    if len(POST) > n: break
                    time.sleep(0.1)
                L.pruefe(len(POST) == n + 1 and sorted(POST[-1]["an"]) == ["kunde@kunde.example", "tom@firma.example"] and POST[-1]["kopf"].get("reply-to") == "tom@firma.example", "Mail an den Kunden: Blindkopie und Antwortadresse", POST[-1])
            L.pruefe(not pg.fehler, bild + ": keine Skriptfehler", pg.fehler); pg.close()

        # Administrator entfernt es wieder
        pg = seite("admin", 1300); pg.goto(U.host + "/#/einstellungen/server/postfach"); pg.wait_for_selector("#mpf")
        pg.click('[data-a="mpWeg"]'); d = pg.locator("dialog[open]"); expect(d).to_contain_text("Eigene Ausgangsserver der Benutzer"); d.locator("button[value=ok]").last.click(); toast(pg, "entfernt")
        expect(pg.locator("#sv-postfach")).to_contain_text("Ohne Eintrag sendet jeder"); L.gut("Entfernen mit Rückfrage, danach wieder der Ausgangszustand")
        L.pruefe(req(U.host, "/api/mail/allgemein", None, U.A)[1]["aktiv"] is False, "am Server ist es entfernt"); pg.close()
        b.close()
finally:
    U.ende(); srv.shutdown()
L.ende()
