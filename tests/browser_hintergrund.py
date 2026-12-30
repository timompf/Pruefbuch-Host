"""Browsertest: Abschnitt „Abgleich im Hintergrund“ der Android-App (30.12.2026) und Meldung der Zeit bis zum automatischen Abmelden. Startet Server und Gerät selbst.
Aufruf: python tests/browser_hintergrund.py [Ordner für Bilder]"""
import json, os, sys
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, PW, warte
from hintergrund_test import Handy

fehler, n = [], 0


def gut(t):
    global n
    n += 1; print("  ok  " + t)


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom",)); H = Handy(U)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        cx = b.new_context(viewport={"width": 412, "height": 900}, device_scale_factor=2, has_touch=True)
        cx.add_init_script("window.SBAndroid = { hintergrundStand: () => JSON.stringify({ gesperrt: !!window.SBGESPERRT }), hintergrundEinstellungen: () => { window.SBAUF = 1; } };")
        pg = cx.new_page(); pg.on("pageerror", lambda e: fehler.append("pageerror: %s" % e)); url = U.url("H1")

        def bild(name):
            if len(sys.argv) > 1: pg.wait_for_timeout(3500); k.scroll_into_view_if_needed(); pg.screenshot(path=os.path.join(sys.argv[1], name + ".png"))

        def neu():
            pg.evaluate("async () => { await (await import('./js/kern.js')).UI.neuZeichnen(); }")
        pg.goto(url + "/#lk=" + H.lk); pg.fill("#f-login", "tom"); pg.fill("#f-passwort", PW["tom"]); pg.click("#anm button:not([type=button])"); pg.wait_for_selector("#haupt")
        pg.wait_for_selector("#mein-heute"); assert pg.url.endswith("/#/mein"), pg.url      # Startbildschirm der App (30.12.2026)
        pg.goto(url + "/#/einstellungen/abgleich/abgleich"); k = pg.locator("#gt-hintergrund"); s = k.get_by_role("switch", name="Abgleich im Hintergrund")
        expect(s).to_have_attribute("aria-checked", "true"); expect(k).to_contain_text("noch nicht"); expect(k.locator('a[href*="bedienung-abgleich"]')).to_have_count(1); gut("eingeschaltet, noch nicht gelaufen, Hilfe")
        assert warte(lambda: (s.bounding_box() or {"height": 0})["height"] >= 44, 5); assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth"); gut("Schalter groß genug, keine Überbreite")
        H.lauf()
        neu(); expect(k.locator("dd").first).to_contain_text(":"); expect(k).not_to_contain_text("Letzter Versuch"); gut("Zeit des letzten Laufs"); bild("eingeschaltet")
        U.stopp("host"); H.req("/api/geraet/jetzt", {}, H.tok); assert H.lauf() == "netz"; neu(); expect(k).to_contain_text("Server nicht erreichbar"); gut("Grund, wenn es nicht ging"); U.start_host()
        pg.evaluate("window.SBGESPERRT = true"); neu(); expect(k).to_contain_text("keine Arbeit im Hintergrund"); bild("gesperrt"); k.locator('[data-a="hgAndroid"]').click(); assert pg.evaluate("window.SBAUF") == 1; pg.evaluate("window.SBGESPERRT = false"); gut("von Android gesperrt: Hinweis und Weg")
        s.click(); expect(s).to_have_attribute("aria-checked", "false"); expect(s).to_be_focused(); assert not H.stand()["hintergrund"]["an"]; expect(k.locator("dl")).to_have_count(0); gut("ausgeschaltet, Fokus bleibt"); bild("aus")
        s.click(); expect(s).to_have_attribute("aria-checked", "true"); gut("wieder eingeschaltet")

        # ---- automatisches Abmelden: Zeit beim Verlassen der App, 0 bei der Rückkehr
        pg.evaluate("localStorage.setItem('servicebuch-sperre', '15')"); neu(); expect(k).to_contain_text("15 Minuten nach der letzten Eingabe"); gut("Hinweis auf das automatische Abmelden")
        weg = []; pg.on("request", lambda r: weg.append(json.loads(r.post_data)["sek"]) if r.url.endswith("/geraet/abmelden_in") else None)
        zeig = lambda h: pg.evaluate("h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }", h)
        zeig(True); assert warte(lambda: len(weg) == 1, 5) and 800 < weg[0] <= 900, weg; zeig(False); pg.wait_for_timeout(300); assert len(weg) == 2 and weg[1] == 0, weg; gut("Zeit bis zum Abmelden geht an den Gerätedienst")
        pg.evaluate("localStorage.removeItem('servicebuch-sperre')")
        for w, h in ((360, 640), (780, 360)):
            pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(300); assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
        gut("Handy hoch und quer ohne Überbreite")
        pb = b.new_page(); pb.goto(U.host); pb.fill("#f-login", "tom"); pb.fill("#f-passwort", PW["tom"]); pb.click("#anm button.primaer"); pb.wait_for_selector("#haupt")
        pb.goto(U.host + "/#/einstellungen/abgleich/abgleich"); expect(pb.locator("#gt-dateiregel, #gt-umfang").first).to_be_visible(); expect(pb.locator("#gt-hintergrund")).to_have_count(0); gut("im Browser: nichts davon zu sehen")
        # ---- nach Ablauf der Zeit zurück in die App: gleich abgemeldet, bevor jemand tippt
        H.abmelden()       # Sitzung des Tests selbst; danach ist nur noch die Oberfläche angemeldet
        pg.evaluate("() => { localStorage.setItem('servicebuch-sperre', '15'); const t = Date.now; Date.now = () => t() + 16 * 60000; }"); zeig(True); zeig(False)
        expect(pg.locator("#anm")).to_be_visible(timeout=5000); assert warte(lambda: not H.stand()["offen_daten"], 5); gut("nach Ablauf zurück in der App: Anmeldung verlangt")
        b.close()
finally:
    U.ende()
if fehler:
    print("FEHLER:", *fehler, sep="\n  "); sys.exit(1)
print("Abgleich im Hintergrund: %d Prüfungen bestanden" % n)
