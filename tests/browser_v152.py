"""Browsertest 11 (Version 1.5.2): Oberfläche der Korrekturen aus dem Prüfbericht 1.5.1 – Neu koppeln eines eingerichteten Geräts nur nach
Rückfrage „Gerät leeren“, Restzeit der Sperrfrist, Hinweis auf nicht übernommene Änderungen, Stand der Gerätesperre. Startet Server und Gerät selbst
(gleiches Gerüst wie tests/sicherheit_test.py). Aufruf: python tests/browser_v152.py"""
import os, sys
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW

fehler, n = [], 0


def gut(t):
    global n
    n += 1; print("  ok  " + t)


def ok(pg):
    pg.locator("dialog[open] button[value=ok]").last.click()


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
    U.stopp("G1"); U.start_geraet("G1")
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 1200, "height": 900})
        pg.on("pageerror", lambda e: fehler.append("pageerror: %s" % e))
        # ---------------- Neu koppeln ohne Anmeldung: nur nach Rückfrage, dann als neues Gerät
        pg.goto(U.url("G1")); pg.click("[data-a=geraetKoppeln]")
        pg.fill("#f-url", U.host); pg.fill("#f-code", U.code("tom")); pg.click("#kop button.primaer")
        expect(pg.locator("dialog[open]")).to_contain_text("Gerät leeren und neu koppeln", timeout=10000); gut("Rückfrage „Gerät leeren“ beim Neu koppeln ohne Anmeldung")
        ok(pg)
        expect(pg.locator("main.anmelden")).to_contain_text("Gekoppelt", timeout=15000); gut("nach dem Leeren als neues Gerät gekoppelt")
        # ---------------- Gerät: Hinweis auf eine nicht übernommene Änderung
        U.setmeta("G1", "hub_abgelehnt", 1); U.setmeta("G1", "hub_hinweis", "Nicht übernommen (notiz): Diese Anlage ist für dich nicht freigegeben.")
        pg.goto(U.url("G1")); pg.fill("#f-login", "tom"); pg.fill("#f-passwort", PW["tom"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
        pg.goto(U.url("G1") + "/#/einstellungen/abgleich"); expect(pg.locator("#gt-abgelehnt")).to_contain_text("nicht freigegeben"); gut("„Dieses Gerät“ nennt die nicht übernommene Änderung")
        pg.locator('[data-a="gtHinweisWeg"]').click(); expect(pg.locator("#gt-abgelehnt")).to_have_count(0); gut("Hinweis lässt sich als gelesen markieren")
        # ---------------- Restzeit der Sperrfrist (Warnung unter 2 Tagen)
        pg.goto(U.url("G1") + "/#/einstellungen/abgleich"); expect(pg.locator("#gt-frist")).to_contain_text("noch 1"); gut("„Dieses Gerät“ zeigt die Restzeit der Sperrfrist")
        U.setmeta("G1", "hub_kontakt", __import__("time").time() - 13 * 86400 - 3600); U.setmeta("G1", "hub_uhr", __import__("time").time())
        pg.reload(); expect(pg.locator("#gt-frist .fehler")).to_contain_text("Std."); gut("weniger als 2 Tage: als Warnung")
        U.setmeta("G1", "hub_kontakt", __import__("time").time())
        # ---------------- Administrator: Stand der Sperre und angeordnetes Umbinden
        req(U.host, "/api/benutzer", {"login": "bob", "name": "Bob Bau", "rolle": "Techniker", "passwort": "start12345"}, U.A)
        bob = [x for x in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if x["login"] == "bob"][0]["id"]
        gid = U.meta("G1", "hub_id")
        req(U.host, "/api/kopplung/geraete/" + gid, {"gesperrt": True}, U.tok["tom"], "PUT")
        req(U.host, "/api/kopplung/geraete/" + gid, {"benutzer": bob}, U.A, "PUT")
        ph = b.new_page(viewport={"width": 1400, "height": 950}); ph.on("pageerror", lambda e: fehler.append("pageerror: %s" % e))
        ph.goto(U.host); ph.fill("#f-login", "admin"); ph.fill("#f-passwort", PW["admin"]); ph.click("#anm button.primaer"); ph.wait_for_selector("#haupt")
        ph.goto(U.host + "/#/einstellungen/geraete"); z = ph.locator('#hubgeraete tr[data-hub="%s"]' % gid)
        expect(z).to_contain_text("gesperrt (selbst)"); gut("Liste: Sperre durch das Konto selbst")
        expect(z).to_contain_text("Bob Bau (wartet auf das Gerät)"); gut("Liste: Umbinden wartet auf das Gerät")
        ph.goto(U.host + "/#/einstellungen/benutzer"); ph.locator("tr", has_text="Tom Tech").locator('[data-a="bnBearb"]').first.click(); ph.locator('dialog[open] [data-k="aktiv"]').uncheck(); ok(ph)
        expect(ph.locator(".toast").last).to_contain_text("beim nächsten Kontakt", timeout=8000); gut("Konto gesperrt: Hinweis, dass die Geräte beim nächsten Kontakt verschließen")
        ph.close()
        # ---------------- Android-App: Oberfläche mit Zugangswert (#lk=), andere Aufrufer ohne
        lk = U.start_app("A1")
        pa = b.new_page(viewport={"width": 412, "height": 900}); pa.on("pageerror", lambda e: fehler.append("pageerror: %s" % e))
        pa.goto(U.url("A1") + "/#lk=" + lk)
        expect(pa.locator("main.anmelden")).to_contain_text("koppeln", timeout=10000); gut("App-Oberfläche lädt mit dem Zugangswert (Koppelseite)")
        assert "#lk=" not in pa.url; gut("Zugangswert verschwindet aus der Adresse")
        assert pa.url.endswith("/#/mein"), pa.url; gut("Die App startet mit „Mein Bereich“ (30.12.2026)")
        pa.reload(); expect(pa.locator("main.anmelden")).to_contain_text("koppeln", timeout=10000); gut("nach dem Neuladen weiter nutzbar")
        pf = b.new_page(); pf.goto(U.url("A1") + "/"); expect(pf.locator("body")).not_to_contain_text("Mit Server koppeln", timeout=5000)
        gut("ohne Zugangswert (fremde App/Seite) keine Gerätefunktionen")
        b.close()
finally:
    U.ende()
if fehler:
    print("Fehler:", fehler); sys.exit(1)
print("Browsertest 1.5.2: %d Prüfungen Fehler: keine" % n)
