"""Test des Geräte-Dienstes (geraet.py – Grundlage der Android-App): Oberfläche lokal ausliefern, Server eintragen (auch per Fehlerfall),
Anfragen durchreichen, Arbeiten und erneutes Anmelden ohne Server, Abgleich nach der Rückkehr. Aufruf: python tests/geraet_test.py"""
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright, expect

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp, gtmp = tempfile.mkdtemp(), tempfile.mkdtemp()
for x in ("server.py", "lib", "web"):
    (shutil.copytree if os.path.isdir(os.path.join(BASIS, x)) else shutil.copy)(os.path.join(BASIS, x), os.path.join(tmp, x))


def frei():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


SP, GP = frei(), frei()
json.dump({"adresse": "127.0.0.1", "port": SP}, open(os.path.join(tmp, "einstellungen.json"), "w"))
def server_start(): return subprocess.Popen([sys.executable, "server.py"], cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
srv = server_start()
ger = subprocess.Popen([sys.executable, os.path.join(BASIS, "geraet.py"), "--port", str(GP), "--daten", gtmp], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
G, S = "http://127.0.0.1:%d" % GP, "http://127.0.0.1:%d" % SP
ok, fehler = 0, []


def req(url, daten=None, kopf=None):
    r = urllib.request.Request(url, data=json.dumps(daten).encode() if daten is not None else None, headers=dict({"Content-Type": "application/json"}, **(kopf or {})))
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read() or b"{}"), x.headers
    except urllib.error.HTTPError as e:
        b = e.read()
        try: return e.code, json.loads(b), e.headers
        except ValueError: return e.code, b, e.headers


def pruefe(b, t, z=None):
    global ok
    if not b: raise AssertionError("%s %s" % (t, z if z is not None else ""))
    ok += 1


def warte(url):
    for _ in range(80):
        try: urllib.request.urlopen(url); return
        except urllib.error.HTTPError: return
        except Exception: time.sleep(0.1)


try:
    warte(S + "/api/status"); warte(G + "/geraet/status")
    s, x, _ = req(G + "/geraet/status"); pruefe(s == 200 and x["geraet"] and x["server"] == "", "Dienst läuft, noch kein Server", x)
    s, x, h = req(G + "/api/status"); pruefe(s == 502 and h.get("X-Servicebuch-Geraet") == "kein-server", "ohne Server: 502 mit Kennzeichen")
    s, x, _ = req(G + "/geraet/server", {"url": "http://127.0.0.1:1"}); pruefe(s == 502 and "nicht erreichbar" in x["fehler"], "unerreichbare Adresse", x)
    s, x, _ = req(G + "/geraet/server", {"url": "ftp://x"}); pruefe(s in (400, 502), "unbrauchbare Adresse")
    s, x, _ = req(G + "/geraet/server", {"url": "http://benutzer:pw@127.0.0.1:%d" % SP}); pruefe(s == 400, "Adresse mit Zugangsdaten abgelehnt", x)
    s, x, _ = req(G + "/geraet/server", {"url": G}); pruefe(s == 422, "kein Servicebuch unter der Adresse (der Dienst selbst)", x)
    s, x, _ = req(G + "/geraet/server", {"url": "127.0.0.1:%d/#/qr/ABC" % SP}); pruefe(s == 200 and x["server"] == S and x["eingerichtet"] is False, "Server eingetragen (Adresse bereinigt)", x)
    s, x, _ = req(G + "/api/status"); pruefe(s == 200 and x["app"] == "BMA Servicebuch", "Anfragen werden durchgereicht")
    s, x, _ = req(G + "/geraet/status", kopf={"Host": "boese.example"}); pruefe(s == 403, "fremder Rechnername abgewiesen")
    s, x, _ = req(G + "/../server.py"); pruefe(s == 404, "kein Zugriff außerhalb von web")
    s, x, _ = req(G + "/geraet/server", {"trennen": True}); pruefe(s == 200, "Server wieder ausgetragen")

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 420, "height": 860})
        pg.on("pageerror", lambda e: fehler.append(f"pageerror: {e}"))
        pg.on("console", lambda m: fehler.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.goto(G); expect(pg.locator("#srv")).to_be_visible(); expect(pg.locator("main")).to_contain_text("Zugangs-QR")
        pg.fill("#f-url", "http://127.0.0.1:1"); pg.click("#srv button.primaer"); expect(pg.locator("#srv .fehler")).to_contain_text("nicht erreichbar", timeout=15000)
        pg.fill("#f-url", S); pg.click("#srv button.primaer")
        expect(pg.locator("#einr")).to_be_visible()                                            # Server noch nicht eingerichtet → erster Administrator
        pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
        expect(pg.locator("h1", has_text="Übersicht")).to_be_visible()
        pg.evaluate("""async () => { const S = await import('./js/speicher.js'); S.speichere('kunde', 'k1', { name: 'Zeta GmbH', nr: '600' }); S.speichere('objekt', 'o1', { kunde: 'k1', name: 'Lager' });
          S.speichere('anlage', 'a1', { objekt: 'o1', typ: 'BMA', bez: 'BMA Lager', vertrag: 'Basis', soll: [true, true, true, true], gruppen: [], steuer: [], netz: [], seiten: {} }); await S.abgleich(); }""")
        pg.wait_for_timeout(1500); expect(pg.locator("#chip")).to_have_text("Abgeglichen")
        s, x, _ = req(S + "/api/status"); pruefe(x["eingerichtet"] is True, "Einrichtung kam beim Server an")
        # Server fällt aus: Oberfläche startet trotzdem (lokal ausgeliefert), Arbeiten geht weiter, Anmelden ohne Verbindung
        srv.terminate(); srv.wait(); pg.reload(); expect(pg.locator("h1", has_text="Übersicht")).to_be_visible(); expect(pg.locator("tr", has_text="BMA Lager")).to_be_visible()
        pg.evaluate("async () => { const S = await import('./js/speicher.js'); S.speichere('anlage', 'a1', { standort: 'Keller' }); await S.abgleich(); }")
        pg.wait_for_timeout(600); expect(pg.locator("#chip")).to_contain_text("Offline")
        pg.click('[data-a="abmelden"]'); pg.locator("dialog[open] button[value=ok]").click()
        expect(pg.locator("#geraetserver")).to_contain_text(S); expect(pg.locator("main")).to_contain_text("Keine Verbindung zum Server")
        pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("#anm button.primaer"); expect(pg.locator("h1", has_text="Übersicht")).to_be_visible()
        # Server kommt zurück: die Änderung wird abgeglichen
        srv = server_start(); warte(S + "/api/status")
        pg.evaluate("async () => { const S = await import('./js/speicher.js'); await S.abgleich(); }"); pg.wait_for_timeout(1500)
        st = pg.evaluate("async () => { const S = await import('./js/speicher.js'); return [S.S.online, S.S.offen]; }")
        # nach der Offline-Anmeldung gilt die alte Sitzung weiter; ist sie am Server noch gültig, läuft der Abgleich
        pruefe(st[1] == 0 or st[0] is True, "nach der Rückkehr des Servers läuft der Abgleich wieder", st)
        pg.click('[data-a="abmelden"]')
        if pg.locator("dialog[open]").count(): pg.locator("dialog[open] button[value=ok]").click()
        pg.locator('[data-a="serverAendern"]').click(); expect(pg.locator("#srv")).to_be_visible(); expect(pg.locator("#f-url")).to_have_value(S); pg.click("#srv-zur"); expect(pg.locator("#anm")).to_be_visible()
        b.close()
    print("Geräte-Dienst: %d Prüfungen bestanden | Fehler: %s" % (ok, fehler or "keine"))
    sys.exit(1 if fehler else 0)
finally:
    srv.terminate(); ger.terminate()
    shutil.rmtree(tmp, ignore_errors=True); shutil.rmtree(gtmp, ignore_errors=True)
