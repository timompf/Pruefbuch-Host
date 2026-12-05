"""Browsertest 9 (Version 1.5): Gerät koppeln und ohne Verbindung arbeiten – in der Oberfläche.
Administrator erzeugt den Einmal-Code samt QR, das Gerät (geraet.py wie in der App) koppelt, das gebundene Konto meldet sich an, Daten sind da,
Server aus → weiterarbeiten → Server an → Abgleich, lokale Datenbank bereinigen (mit Nachfrage, was neu geladen wird), gekoppelte Geräte
beim Administrator, Handy-Breite. Startet Server und Gerät selbst.
Aufruf: python tests/browser_kopplung.py"""
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright, expect

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = tempfile.mkdtemp()
for x in ("server.py", "geraet.py", "lib", "web"):
    (shutil.copytree if os.path.isdir(os.path.join(BASIS, x)) else shutil.copy)(os.path.join(BASIS, x), os.path.join(T, x))


def frei():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


HP, GP = frei(), frei()
json.dump({"adresse": "127.0.0.1", "port": HP}, open(os.path.join(T, "einstellungen.json"), "w"))
HOST, GER = "http://127.0.0.1:%d" % HP, "http://127.0.0.1:%d" % GP
procs, fehler, n = {}, [], 0


def start(wer):
    cmd = [sys.executable, "server.py"] if wer == "host" else [sys.executable, "geraet.py", "--port", str(GP), "--daten", os.path.join(T, "gd"), "--takt", "0.5"]
    procs[wer] = subprocess.Popen(cmd, cwd=T, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(100):
        try:
            urllib.request.urlopen((HOST if wer == "host" else GER) + "/api/status", timeout=1).read(); return
        except Exception:
            time.sleep(0.1)
    raise SystemExit(wer + " startet nicht")


def req(basis, pfad, daten=None, token=None, methode=None):
    r = urllib.request.Request(basis + pfad, data=json.dumps(daten).encode() if daten is not None else None, method=methode or ("POST" if daten is not None else "GET"))
    r.add_header("Content-Type", "application/json")
    if token: r.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(r, timeout=60) as x: return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")


def gut(text):
    global n
    n += 1; print("  ok  " + text)
def toast(pg, text, t=15000): expect(pg.locator(".toast", has_text=text).last).to_be_visible(timeout=t)
def anz(pg, art): return pg.evaluate("async a => (await import('./js/speicher.js')).liste(a).length", art)
def warte(bed, was, sek=30):
    for _ in range(sek * 5):
        try:
            if bed(): return gut(was)
        except Exception: pass
        time.sleep(0.2)
    raise AssertionError(was)


try:
    start("host"); start("geraet")
    s, x = req(HOST, "/api/einrichten", {"login": "admin", "name": "Ada Admin", "passwort": "geheim123"}); A = x["token"]
    req(HOST, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, A)
    s, x = req(HOST, "/api/anmelden", {"login": "tom", "passwort": "start12345"}); req(HOST, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, x["token"])
    req(HOST, "/api/sync", {"aenderungen": [{"id": "k1", "art": "kunde", "basis": 0, "felder": {"name": "Kunde Eins", "nr": "1001"}}, {"id": "o1", "art": "objekt", "basis": 0, "felder": {"name": "Objekt Eins", "kunde": "k1"}},
        {"id": "a1", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Halle", "techniker": "Tom Tech"}}, {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Büro", "techniker": "Ada Admin"}}]}, A)
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ch, cg = br.new_context(viewport={"width": 1280, "height": 900}), br.new_context(viewport={"width": 1280, "height": 900})
        ph, pg = ch.new_page(), cg.new_page()
        for q in (ph, pg):
            q.on("pageerror", lambda e: fehler.append("pageerror: %s" % e))
            q.on("console", lambda m: fehler.append("console: " + m.text[:200]) if m.type == "error" and "Failed to load resource" not in m.text else None)

        # ---- Gerät: Koppelseite
        pg.goto(GER); expect(pg.locator("main.anmelden")).to_contain_text("Gerät mit dem Server koppeln"); gut("Gerät zeigt die Koppelseite")
        expect(pg.locator("#kop-qr")).to_be_visible(); expect(pg.locator("#kop-ohne")).to_be_visible(); gut("QR scannen und „Ohne Server verwenden“ angeboten")
        pg.fill("#f-url", HOST); pg.fill("#f-code", "AAAA-AAAA"); pg.click("#kop button.primaer"); expect(pg.locator(".fehler")).to_contain_text("ungültig", timeout=10000); gut("falscher Code: verständliche Meldung")

        # ---- Server: Administrator erzeugt den Einmal-Code
        ph.goto(HOST); ph.fill("#f-login", "admin"); ph.fill("#f-passwort", "geheim123"); ph.click("#anm button.primaer"); ph.wait_for_selector("#haupt")
        ph.goto(HOST + "/#/einstellungen/benutzer"); expect(ph.locator("#hubgeraete")).to_contain_text("Noch kein Gerät gekoppelt"); gut("Benutzerseite: noch kein Gerät gekoppelt")
        ph.locator('[data-a="bnZugang"]').click(); d = ph.locator("dialog[open]"); expect(d).to_contain_text("einmal"); d.locator("#kp-b").select_option(label="Tom Tech (Techniker)"); d.locator("#kp-los").click()
        expect(d.locator("#kp-code")).to_be_visible(); code = d.locator("#kp-code").text_content().strip()
        assert len(code) == 9 and code[4] == "-", code; gut("Einmal-Code erzeugt: " + code[:2] + "…")
        assert d.locator(".zugangqr svg").count() >= 1; expect(d.locator(".zugangqr")).to_contain_text(":%d" % HP); gut("QR-Code mit Adresse und Code")
        qr = ph.evaluate("async ([a, c]) => { const Q = await import('./js/qr.js'); return Q.qrSvg(a + '/#k=' + c, '', 46).length > 500; }", [HOST, code.replace("-", "")]); assert qr; gut("QR-Inhalt passt in den Code")
        d.locator("button[value=ok]").click()

        # ---- Gerät: koppeln, anmelden
        pg.fill("#f-code", code); pg.fill("#f-name", "Tablet Tom"); pg.click("#kop button.primaer")
        expect(pg.locator(".hinweis")).to_contain_text("Gekoppelt", timeout=15000); expect(pg.locator("#geraetserver")).to_contain_text("Tom Tech"); gut("gekoppelt; Anmeldeseite nennt das gebundene Konto")
        assert pg.input_value("#f-login") == "tom"; gut("Anmeldename vorbelegt")
        pg.fill("#f-login", "admin"); pg.fill("#f-passwort", "geheim123"); pg.click("#anm button.primaer"); expect(pg.locator("#anm .fehler")).to_contain_text("gebunden"); gut("anderes Konto wird am Gerät abgewiesen")
        pg.fill("#f-login", "tom"); pg.fill("#f-passwort", "tomgeheim1"); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
        warte(lambda: anz(pg, "anlage") == 2 and anz(pg, "kunde") == 1, "Daten des Servers erscheinen in der Oberfläche des Geräts")
        ph.reload(); z = ph.locator("#hubgeraete tr", has_text="Tablet Tom"); expect(z).to_be_visible(); assert z.locator("select").evaluate("s => s.selectedOptions[0].textContent") == "Tom Tech"
        expect(z).to_contain_text("aktiv"); gut("Administrator sieht das Gerät mit Zuordnung")

        # ---- Gerät: Einstellungen › Dieses Gerät
        pg.goto(GER + "/#/einstellungen/geraet"); h = pg.locator("#gt-hub"); expect(h).to_contain_text(HOST); expect(h).to_contain_text("Tom Tech"); expect(h).to_contain_text("14 Tage"); gut("Geräteseite: Server, Bindung, Offline-Frist")
        assert pg.locator("#haupt", has_text="Abgleich ohne Netz").count() == 0; gut("Abgleichsdatei entfällt auf dem Gerät")

        # ---- Server aus: weiterarbeiten
        procs["host"].terminate(); procs["host"].wait(timeout=10)
        pg.reload(); pg.wait_for_selector("#gt-hub"); gut("Oberfläche lädt ohne Server")
        nid = pg.evaluate("async () => { const S = await import('./js/speicher.js'); const id = S.speichere('notiz', null, { anlage: 'a1', text: 'ohne Netz im Keller' }); await S.abgleich(); return id; }")
        warte(lambda: req(GER, "/geraet/status")[1]["offen"] >= 1, "Änderung ist auf dem Gerät gespeichert und für den Server vorgemerkt")
        pg.locator('[data-a="gtHubJetzt"]').click(); toast(pg, "nicht erreichbar"); expect(pg.locator("#gt-hub")).to_contain_text("nicht erreichbar"); gut("ohne Server: klarer Hinweis, nichts geht verloren")
        pg.locator('[data-a="gtBereinigen"]').click(); d = pg.locator("dialog[open]"); expect(d).to_contain_text("Was soll danach wieder auf das Gerät?"); d.locator('input[value=""]').check(); d.locator("button[value=ok]").click()
        toast(pg, "Verbindung"); gut("Bereinigen ohne Verbindung wird verweigert")
        cg2 = br.new_context(viewport={"width": 1280, "height": 900}); p2 = cg2.new_page(); p2.goto(GER); p2.fill("#f-passwort", "tomgeheim1"); p2.click("#anm button.primaer"); p2.wait_for_selector("#haupt")
        warte(lambda: anz(p2, "anlage") == 2 and anz(p2, "notiz") == 1, "neu anmelden ohne Server: alle Daten da"); cg2.close()

        # ---- Server wieder an
        start("host")
        warte(lambda: req(GER, "/geraet/status")[1]["offen"] == 0, "Änderung wird von selbst nachgetragen", 60)
        s, x = req(HOST, "/api/anmelden", {"login": "admin", "passwort": "geheim123"}); A = x["token"]
        assert req(HOST, "/api/daten/" + nid, None, A)[1]["d"]["text"] == "ohne Netz im Keller"; gut("… und steht am Server")
        pg.goto(GER + "/#/einstellungen/geraet"); pg.locator('[data-a="gtHubJetzt"]').click(); toast(pg, "Mit dem Server abgeglichen"); gut("„Jetzt mit dem Server abgleichen“")

        # ---- Lokale Datenbank bereinigen: gefragt wird, was neu geladen wird
        pg.locator('[data-a="gtBereinigen"]').click(); d = pg.locator("dialog[open]"); expect(d.locator("input[name=bu]")).to_have_count(3)
        d.locator('input[value="nichts"]').check(); d.locator("button[value=ok]").click(); toast(pg, "Bereinigt")
        warte(lambda: anz(pg, "anlage") == 0 and req(GER, "/geraet/status")[1]["datensaetze"] == 0, "bereinigt: Gerät und Oberfläche sind leer")
        expect(pg.locator("#gt-hub")).to_contain_text("0 Datensätze"); assert pg.input_value("#gt-umfang") == "nichts"; gut("Anmeldung bleibt, Umfang „vorerst nichts“")
        pg.locator('[data-a="gtBereinigen"]').click(); d = pg.locator("dialog[open]"); d.locator('input[value="zugewiesen"]').check(); d.locator("button[value=ok]").click(); toast(pg, "Bereinigt")
        warte(lambda: anz(pg, "anlage") == 1, "neu geladen: nur die eigene Anlage")
        pg.select_option("#gt-umfang", ""); toast(pg, "Umfang geändert"); warte(lambda: anz(pg, "anlage") == 2, "Umfang „alles“: beide Anlagen wieder da")

        # ---- Administrator: sperren, umbinden
        ph.reload(); z = ph.locator("#hubgeraete tr", has_text="Tablet Tom"); z.locator('[data-a="hubSperren"]').click(); expect(ph.locator("#hubgeraete")).to_contain_text("gesperrt"); gut("Gerät gesperrt")
        ph.locator("#hubgeraete tr", has_text="Tablet Tom").locator('[data-a="hubSperren"]').click(); expect(ph.locator("#hubgeraete tr", has_text="Tablet Tom")).to_contain_text("aktiv")
        ph.locator("#hubgeraete tr", has_text="Tablet Tom").locator("select").select_option(label="Ada Admin"); ph.locator("dialog[open] button[value=ok]").click()
        warte(lambda: req(GER, "/geraet/status")[1]["gebunden"] == "Ada Admin", "Administrator bindet das Gerät um; es übernimmt die Zuordnung")
        pg.goto(GER + "/#/"); pg.reload(); expect(pg.locator("#geraetserver")).to_contain_text("Ada Admin", timeout=15000); gut("bisheriges Konto ist am Gerät abgemeldet")

        # ---- Gerät leeren → wieder Koppelseite; Handy-Breite
        pg.fill("#f-login", "admin"); pg.fill("#f-passwort", "geheim123"); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
        pg.goto(GER + "/#/einstellungen/geraet"); pg.locator('[data-a="gtLeeren"]').click(); pg.locator("dialog[open] button[value=ok]").click()
        expect(pg.locator("main.anmelden")).to_contain_text("Gerät mit dem Server koppeln", timeout=20000); gut("Gerät geleert: wieder Koppelseite")
        assert not req(HOST, "/api/kopplung/geraete", None, A)[1]["liste"]; gut("… und am Server ausgetragen")
        pg.set_viewport_size({"width": 390, "height": 800}); pg.reload(); pg.wait_for_selector("#kop")
        assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"); gut("Koppelseite passt auf 390 px")
        pg.click("#kop-ohne"); expect(pg.locator("#einr")).to_be_visible(); expect(pg.locator("main.anmelden")).to_contain_text("ohne Server"); pg.click("#einr-zur"); expect(pg.locator("#kop")).to_be_visible(); gut("„Ohne Server verwenden“ und zurück")
        br.close()
    if fehler:
        print("Konsolenfehler:", fehler[:5]); sys.exit(1)
    print("Browsertest Kopplung bestanden: %d Prüfungen" % n)
finally:
    for pr in procs.values():
        try: pr.terminate()
        except Exception: pass
    shutil.rmtree(T, ignore_errors=True)
