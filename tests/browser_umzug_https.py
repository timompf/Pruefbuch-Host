"""Browsertest: https ist Pflicht (28.12.2026). Aufruf über die frühere http-Adresse leitet auf https um; was im Browser noch nicht gesendet ist, wird
vorher als Abgleichsdatei gespeichert und lässt sich unter https einlesen. Startet Server (Umgebung) selbst.
Aufruf: python tests/browser_umzug_https.py"""
import json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, PW, netz_ip, req
from playwright.sync_api import sync_playwright, expect

n = 0


def gut(b, text):
    global n
    assert b, text
    n += 1; print("  ok  " + text)


SAAT = """async kennung => { const d = await new Promise((res, rej) => { const r = indexedDB.open('bma-servicebuch', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('daten', { keyPath: 'id' }); d.createObjectStore('meta'); d.createObjectStore('warteschlange', { keyPath: 'id' }); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const t = d.transaction(['daten', 'meta'], 'readwrite');
  t.objectStore('daten').put({ id: 'n7', art: 'notiz', d: { anlage: 'a1', text: 'offline erfasst' }, v: 0, weg: false, dirty: { anlage: 1, text: 1 } });
  t.objectStore('meta').put({ token: 'x', benutzer: { name: 'Ada Admin' }, kennung }, 'sitzung');
  await new Promise(r => { t.oncomplete = r; }); d.close(); }"""

U = Umgebung({"adresse": "0.0.0.0"})
try:
    U.start_host(); U.einrichten(("tom",))
    netz = "%s:%d" % (netz_ip(), U.hp); kennung = req(U.host, "/api/status")[1]["kennung"]
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--no-proxy-server"]); ctx = b.new_context(ignore_https_errors=True, accept_downloads=True, viewport={"width": 390, "height": 800}); pg = ctx.new_page()
        pg.goto("http://%s/#/wiki/bedienung-koppeln" % netz)
        pg.wait_for_url("https://%s/#/wiki/bedienung-koppeln" % netz, timeout=15000); gut(True, "ohne offene Änderungen: gleich auf https, Sprungziel bleibt")
        pg.goto("http://%s/symbol.png" % netz); pg.evaluate(SAAT, kennung)
        pg.goto("http://%s/" % netz)
        expect(pg.locator("main")).to_contain_text("noch nicht gesendet: 1 Änderung", timeout=15000)
        expect(pg.locator("#uz-weiter")).to_be_disabled(); gut(True, "offene Änderung: Hinweis statt Umleitung")
        with pg.expect_download() as dl:
            pg.locator("#uz-datei").click()
        datei = json.load(open(dl.value.path(), encoding="utf-8"))
        gut(datei["aenderungen"][0]["felder"]["text"] == "offline erfasst", "Abgleichsdatei enthält die Änderung")
        pg.locator("#uz-weiter").click(); pg.wait_for_url("https://%s/" % netz, timeout=15000); gut(True, "weiter zur neuen Adresse")
        pg.locator('input[name="login"], #f-login').first.fill("admin"); pg.locator('input[type="password"]').first.fill(PW["admin"]); pg.keyboard.press("Enter")
        pg.wait_for_function("async () => (await import('./js/speicher.js')).S.token", timeout=15000)
        gut(pg.evaluate("isSecureContext"), "Anmeldung über https")
        s, x = req(U.host, "/api/abgleichsdatei", datei, U.A); gut(s == 200 and x["uebernommen"] == 1, "Abgleichsdatei eingelesen")
        pg.goto("http://%s/" % netz); pg.wait_for_url("https://%s/" % netz, timeout=15000); gut(True, "danach ohne Nachfrage auf https")
        b.close()
finally:
    U.ende()
print("Umzug auf https: %d Prüfungen bestanden" % n)
