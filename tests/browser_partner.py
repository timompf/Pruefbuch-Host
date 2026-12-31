"""Browsertest: Abgleich App ↔ Laptop ohne Server (Partner, 21.12.2026) – in der Oberfläche.
Server, Laptop (geraet.py) und App (geraet.py), beide an Tom gekoppelt. Der Funkweg ist ersetzt (SB_PARTNER_BRUECKE_TEST / SB_PARTNER_TEST),
die Liste der gekoppelten Bluetooth-Geräte der App nachgebildet (window.SBAndroid wie in browser_kopplung.py).
Laptop: Abschnitt „App per Bluetooth“ (Schalter mit aria-pressed, „App verbinden …“ zeigt den Code); App: Abschnitt „Laptop per Bluetooth“
(Laptop wählen, Code, „Verbinden“, „Jetzt abgleichen“ bringt die Änderung des Laptops ohne Server), Hilfe-Link, Handy-Breite.
Aufruf: python3 tests/browser_partner.py"""
import os, re, subprocess, sys
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
from playwright.sync_api import sync_playwright, expect  # noqa: E402
from sicherheit_test import Umgebung, req, PW, frei  # noqa: E402

n, fehler = [0], []


def gut(text):
    n[0] += 1; print("  ok  " + text, flush=True)


class PU(Umgebung):
    def start_partner(self, name, env):
        if name not in self.ger:
            self.ger[name] = {"port": frei(), "daten": os.path.join(self.tmp, "g_" + name)}
        g = self.ger[name]
        self.procs[name] = subprocess.Popen([sys.executable, "zeit_hilfe.py", "geraet.py", "--port", str(g["port"]), "--daten", g["daten"], "--takt", "0.5"],
                                            cwd=self.tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=dict(os.environ, SB_ZEIT_OFFSET="0", **env))
        self._warte(self.url(name))


def anmelden(pg, basis):
    pg.goto(basis); pg.fill("#f-passwort", PW["tom"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")


BT = "window.SBAndroid = { btGeraete: () => JSON.stringify({ geraete: [{ name: 'Laptop Tom', adresse: '00:11:22:33:44:55' }, { name: 'Kopfhörer', adresse: '11:22:33:44:55:66' }] }), btBerechtigt: () => true, btEinstellungen: () => {} };"
BP = frei()
U = PU()
try:
    U.start_host(); U.einrichten(nutzer=("tom",))
    U.start_partner("laptop", {"SB_PARTNER_BRUECKE_TEST": str(BP)})
    U.start_partner("app", {"SB_PARTNER_TEST": "http://127.0.0.1:%d" % BP})
    TL, TA = U.koppeln("laptop", "tom"), U.koppeln("app", "tom")
    U.jetzt("laptop", TL); U.jetzt("app", TA)
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        cl = br.new_context(viewport={"width": 1280, "height": 900}); pl = cl.new_page()
        ca = br.new_context(viewport={"width": 1280, "height": 900}); ca.add_init_script(BT); pa = ca.new_page()
        # ---- Laptop
        anmelden(pl, U.url("laptop")); pl.goto(U.url("laptop") + "/#/einstellungen/abgleich/verbindung")
        ab = pl.locator("#pt-partner")
        expect(ab).to_contain_text("App per Bluetooth"); gut("Laptop: Abschnitt „App per Bluetooth“")
        expect(ab.locator('a[href*="bedienung-laptop-app"]')).to_have_count(1); gut("Laptop: Hilfe-Link")
        sch = ab.locator('[data-a="partnerBt"]')
        expect(sch).to_have_attribute("aria-pressed", "false"); sch.click()
        expect(pl.locator('#pt-partner [data-a="partnerBt"]')).to_have_attribute("aria-pressed", "true"); gut("Schalter „Bluetooth für die App“ mit aria-pressed")
        pl.locator('#pt-partner [data-a="partnerCode"]').click()
        code = pl.locator("dialog[open] #pt-code-anzeige").inner_text().replace(" ", "")
        assert re.fullmatch(r"[A-Z0-9]{8}", code), code; gut("„App verbinden …“ zeigt 8-stelligen Code")
        pl.locator("dialog[open] button[value=ok]").click()
        # ---- App
        anmelden(pa, U.url("app")); pa.goto(U.url("app") + "/#/einstellungen/abgleich/verbindung")
        ap = pa.locator("#pt-partner")
        expect(ap).to_contain_text("Laptop per Bluetooth"); expect(ap).not_to_contain_text("App per Bluetooth"); gut("App: Abschnitt „Laptop per Bluetooth“")
        expect(ap.locator('a[href*="bedienung-laptop-app"]')).to_have_count(1); gut("App: Hilfe-Link")
        ap.locator("#pt-bt").select_option("00:11:22:33:44:55"); ap.locator("#pt-code").fill(code.lower())
        ap.locator('[data-a="partnerKoppeln"]').click()
        expect(pa.locator("#pt-partner")).to_contain_text("Verbunden mit Laptop", timeout=15000); gut("App: „Verbunden mit Laptop“")
        pl.reload(); expect(pl.locator("#pt-partner")).to_contain_text("Gerät app", timeout=15000); gut("Laptop nennt die verbundene App")
        # ---- ohne Server: Änderung am Laptop kommt über „Jetzt abgleichen“ in die App
        U.stopp("host")
        s, x = req(U.url("laptop"), "/api/sync", {"aenderungen": [{"id": "k1", "art": "kunde", "basis": 0, "felder": {"name": "Kunde vom Laptop"}}]}, TL)
        assert s == 200, (s, x)
        pa.locator('#pt-partner [data-a="partnerJetzt"]').click()
        expect(pa.locator(".toast", has_text="Mit dem Laptop abgeglichen").last).to_be_visible(timeout=30000)
        pa.goto(U.url("app") + "/#/kunde/k1"); expect(pa.locator("#haupt")).to_contain_text("Kunde vom Laptop", timeout=15000); gut("App zeigt den Kunden vom Laptop (ohne Server)")
        # ---- Handy-Breite
        pa.set_viewport_size({"width": 390, "height": 800}); pa.goto(U.url("app") + "/#/einstellungen/abgleich/verbindung")
        expect(pa.locator("#pt-partner")).to_contain_text("Verbunden mit Laptop")
        assert pa.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "waagerechte Rollleiste"; gut("Handy-Breite: keine waagerechte Rollleiste")
        # ---- Trennen (Laptop)
        pl.goto(U.url("laptop") + "/#/einstellungen/abgleich/verbindung"); pl.locator('#pt-partner [data-a="partnerTrennen"]').click(); pl.locator("dialog[open] button[value=ok]").click()
        expect(pl.locator("#pt-partner")).to_contain_text("keine App", timeout=15000); gut("Laptop: Trennen")
        br.close()
except Exception as e:
    fehler.append(repr(e)[:800]); print("  FEHLER", repr(e)[:800], flush=True)
finally:
    U.ende()
print("browser_partner: %d ok, %d Fehler" % (n[0], len(fehler)))
sys.exit(1 if fehler else 0)
