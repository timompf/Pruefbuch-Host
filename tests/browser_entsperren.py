"""Browsertest: Entsperren der Android-App per Fingerabdruck oder Gesicht (25.12.2026). Gerät wie in der App (app=True), die Brücke der App
(window.SBAndroid.bio…) ist nachgebildet: Ihr Speicher und das Ergebnis am Sensor liegen hier im Test. Startet Server und Gerät selbst.
Aufruf: python tests/browser_entsperren.py"""
import json, os, sys
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import AppGeraet, Umgebung, PW

fehler, n = [], 0
SENSOR = {"moeglich": "ja", "sensor": "ok", "benutzer": "", "geheimnis": "", "gefragt": 0}
BRUECKE = """window.SBAndroid = { bioStand: () => window.SBTEST_STAND, bioAus: () => { sbTest('aus'); window.SBTEST_STAND = JSON.stringify({ moeglich: 'ja', benutzer: '' }); },
  bioEinrichten: (b, g) => sbTest('ein', b, g).then(x => { if (x.ok) window.SBTEST_STAND = JSON.stringify({ moeglich: 'ja', benutzer: b }); window.bioErgebnis(x); }),
  bioOeffnen: () => sbTest('auf').then(x => { if (x.grund === 'geaendert') window.SBTEST_STAND = JSON.stringify({ moeglich: 'ja', benutzer: '' }); window.bioErgebnis(x); }), bioEinstellungen: () => sbTest('android') };"""


def gut(t):
    global n
    n += 1; print("  ok  " + t)


def sb(art, b="", g=""):
    if art == "aus":
        SENSOR.update(benutzer="", geheimnis="")
    if art == "android":
        SENSOR["android"] = True
    if art in ("aus", "android"):
        return None
    SENSOR["gefragt"] += 1
    if SENSOR["sensor"] != "ok":
        if SENSOR["sensor"] == "geaendert":
            SENSOR.update(benutzer="", geheimnis="")
        return {"ok": False, "grund": SENSOR["sensor"], "text": ""}
    if art == "ein":
        SENSOR.update(benutzer=b, geheimnis=g)
        return {"ok": True}
    return {"ok": True, "benutzer": SENSOR["benutzer"], "geheimnis": SENSOR["geheimnis"]}


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom",)); G = AppGeraet(U, "A1", "tom"); G.req("/api/geraet/jetzt", {}, G.tok); G.abmelden()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        cx = b.new_context(viewport={"width": 412, "height": 900}, device_scale_factor=2, has_touch=True)
        pg = cx.new_page(); pg.on("pageerror", lambda e: fehler.append("pageerror: %s" % e)); pg.expose_function("sbTest", sb)
        url = U.url("A1")

        def neu(sensor="ok", moeglich="ja"):
            """App neu starten: Stand der Brücke vor dem Laden setzen"""
            SENSOR.update(sensor=sensor, moeglich=moeglich, gefragt=0)
            pg.goto("about:blank")
            cx.add_init_script(BRUECKE + "window.SBTEST_STAND = %s;" % json.dumps(json.dumps({"moeglich": moeglich, "benutzer": SENSOR["benutzer"]})))
            pg.goto(url + "/#lk=" + G.lk)

        def passwort(pw=PW["tom"]):
            pg.fill("#f-login", "tom"); pg.fill("#f-passwort", pw); pg.click("#anm button:not([type=button])"); pg.wait_for_selector("#haupt")

        def abmelden():
            pg.evaluate("async () => { const { A } = await import('./js/kern.js'); await A.abmelden(); }")
        knopf, frage = pg.locator("#anm-bio button"), pg.locator("dialog[open]", has_text="Schneller entsperren")
        inhalt = lambda: pg.evaluate("async () => (await import('./js/speicher.js')).liste('notiz').length")

        # ---- erste Anmeldung: Angebot, einrichten
        neu(); expect(pg.locator("#anm")).to_be_visible(); expect(knopf).to_have_count(0); gut("vor dem Einrichten: nur das Passwort")
        passwort(); expect(frage).to_be_visible(timeout=10000); gut("nach der Anmeldung mit Passwort: Angebot")
        frage.locator("button[value=ok]").click(); expect(pg.locator(".toast", has_text="Eingerichtet").last).to_be_visible(); assert SENSOR["benutzer"] == U.id["tom"]; gut("eingerichtet ohne erneute Passworteingabe")

        # ---- Abmelden: Abfrage erst auf Knopfdruck, ohne Server
        U.stopp("host"); SENSOR["gefragt"] = 0; abmelden(); expect(knopf).to_be_visible(); pg.wait_for_timeout(500); assert SENSOR["gefragt"] == 0; gut("nach dem Abmelden keine Abfrage von selbst")
        if len(sys.argv) > 1: pg.screenshot(path=os.path.join(sys.argv[1], "anmeldung.png"))
        SENSOR["sensor"] = "abbruch"; knopf.click(); pg.wait_for_timeout(300); expect(pg.locator("#anm .fehler")).to_be_empty(); expect(knopf).to_be_visible(); gut("abgebrochen: Seite bleibt, keine Fehlermeldung")
        SENSOR["sensor"] = "ok"; knopf.click(); pg.wait_for_selector("#haupt"); pg.wait_for_timeout(1000); assert inhalt() >= 1; gut("entsperrt ohne Server, Daten sind da")

        # ---- App neu gestartet: Abfrage von selbst, kein weiteres Angebot
        def warte(f, sek=30):
            """wie in sicherheit_test, lässt aber die nachgebildete Brücke weiterlaufen"""
            for _ in range(sek * 10):
                if f(): return True
                pg.wait_for_timeout(100)
            return False

        def sitzung_weg():
            c = U.db("A1"); c.execute("DELETE FROM sitzungen"); c.commit(); c.close()      # wie nach dem Ende der App: keine gültige Sitzung mehr
        sitzung_weg(); neu(); pg.wait_for_selector("#haupt", timeout=15000); assert warte(lambda: SENSOR["gefragt"] == 1, 10); gut("Start der App: Abfrage erscheint einmal von selbst")
        assert warte(lambda: G.stand()["offen_daten"] and inhalt() >= 1, 10); pg.wait_for_timeout(500); expect(frage).to_have_count(0); gut("entsperrt, kein weiteres Angebot")

        # ---- Einstellungen: ausschalten, wieder einrichten
        pg.goto(url + "/#/einstellungen/konto"); k = pg.locator("#bio"); expect(k).to_contain_text("Eingerichtet"); expect(k.locator('a[href*="bedienung-entsperren"]')).to_have_count(1); gut("Mein Konto zeigt den Stand und die Hilfe")
        if len(sys.argv) > 1: k.scroll_into_view_if_needed(); pg.screenshot(path=os.path.join(sys.argv[1], "einstellungen.png"))
        k.locator('[data-a="bioAus"]').click(); expect(pg.locator('#bio [data-a="bioEin"]')).to_be_visible(); assert G.stand()["bio"] == "" and not SENSOR["geheimnis"]; gut("ausgeschaltet: Gerät und App haben nichts mehr")
        pg.locator('#bio [data-a="bioEin"]').click(); d = pg.locator("dialog[open]"); d.locator("#f-passwort").fill("falsch12345"); d.locator("button[value=ok]").click(); expect(d.locator(".fehler")).to_contain_text("Passwort ist falsch"); gut("falsches Passwort: Meldung im Dialog")
        d.locator("#f-passwort").fill(PW["tom"]); d.locator("button[value=ok]").click(); expect(pg.locator('#bio [data-a="bioAus"]')).to_be_visible(); assert G.stand()["bio"] == U.id["tom"]; gut("mit richtigem Passwort eingerichtet")

        # ---- neuer Fingerabdruck am Handy: Hinweis, Knopf weg, nach dem Passwort neues Angebot; „Nicht jetzt“ fragt nicht wieder
        sitzung_weg(); neu("geaendert"); expect(pg.locator("#anm .fehler")).to_contain_text("Fingerabdruck oder Gesicht geändert", timeout=15000)
        expect(knopf).to_have_count(0); expect(pg.locator("#anm button.primaer")).to_have_count(1); gut("Fingerabdrücke am Handy geändert: verständlicher Hinweis")
        SENSOR["sensor"] = "ok"; passwort(); expect(frage).to_be_visible(timeout=10000); frage.locator("footer [data-zu]").click(); gut("nach dem Passwort neues Angebot")
        abmelden(); expect(pg.locator("#anm")).to_be_visible(); expect(knopf).to_have_count(0); passwort(); pg.wait_for_timeout(1000); expect(frage).to_have_count(0); gut("„Nicht jetzt“: fragt nicht wieder")

        # ---- Handy ohne hinterlegten Fingerabdruck bzw. ohne Sensor; Browser
        abmelden(); neu(moeglich="leer"); passwort(); pg.goto(url + "/#/einstellungen/konto"); pg.locator('#bio [data-a="bioAndroid"]').click(); assert warte(lambda: SENSOR.get("android"), 5); gut("nichts hinterlegt: Knopf zu den Android-Einstellungen")
        abmelden(); neu(moeglich="nein"); passwort(); pg.goto(url + "/#/einstellungen/konto"); expect(pg.locator("#bio")).to_contain_text("keinen Sensor"); expect(pg.locator("#bio button")).to_have_count(0); gut("kein geeigneter Sensor: nur ein Satz")
        U.start_host(); pb = b.new_page(); pb.goto(U.host); pb.fill("#f-login", "tom"); pb.fill("#f-passwort", PW["tom"]); pb.click("#anm button.primaer"); pb.wait_for_selector("#haupt")
        pb.goto(U.host + "/#/einstellungen/konto"); expect(pb.locator("#pwf")).to_be_visible(); expect(pb.locator("#bio")).to_have_count(0); gut("im Browser: nichts davon zu sehen")
        b.close()
finally:
    U.ende()
if fehler:
    print("FEHLER:", *fehler, sep="\n  "); sys.exit(1)
print("Entsperren: %d Prüfungen bestanden" % n)
