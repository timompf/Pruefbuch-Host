"""Hinweis auf neue Versionen (28.12.2026): Karte in „Mein Bereich“ und Abschnitt „Updates“ für den Administrator; Texte aus update.json werden nie als HTML
gezeigt; Techniker sehen nichts. Nutzt ibn_helfer (eigener Server)."""
import os, re, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *
from server_test_update import vorbereiten, anbieten

L = Lauf("browser_update")
# statt GitHub: netz.zip in kleinen Stücken; „netz.zip.langsam“ bremst, „netz.zip.weg“ trennt mitten im Laden
NETZ_ERSATZ = """
_info = oeffnen
warten = lambda s: time.sleep(1.5)      # länger als der Sekundentakt der Oberfläche, sonst verpasst ein langsamer Rechner die Anzeige


class _Stueck:
    status = 206

    def __init__(self, ab):
        self.f = open(%r, "rb")
        self.f.seek(ab)

    def read(self, k=-1):
        if os.path.exists(%r + ".weg") and self.f.tell() > 60000:
            raise TimeoutError()
        if os.path.exists(self.f.name + ".langsam"):
            time.sleep(0.25)
        return self.f.read(20000)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.f.close()


def oeffnen(url, ab=0):
    return _Stueck(ab) if url.endswith((".zip", ".apk")) else _info(url)
"""


def popup(pg, text, bild="", wahl="Später"):
    """Popup beim Start abwarten, prüfen und schließen"""
    d = pg.locator("dialog[open]:has(#update-popup)"); expect(d).to_contain_text(text)
    L.pruefe(d.evaluate("e => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().right <= innerWidth"), "Popup beim Start: " + text)
    if bild and os.environ.get("BILDER"):
        pg.wait_for_timeout(800); pg.screenshot(path="%s/popup-%s.png" % (os.environ["BILDER"], bild))
    d.get_by_role("button", name=wahl, exact=True).click(); expect(d).to_have_count(0)


def was_ist_neu(pg, name, bild, neu="<b>Neu</b>"):
    """Karte in „Mein Bereich“: Änderungen erst nach „Was ist neu?“ im Popup"""
    m = pg.locator("#mein-update"); L.pruefe(m.locator("li").count() == 0, name + ": Karte ohne Liste der Änderungen")
    if os.environ.get("BILDER"):
        pg.wait_for_timeout(500); pg.screenshot(path="%s/karte-%s.png" % (os.environ["BILDER"], bild))
    m.get_by_role("button", name="Was ist neu?").click(); d = pg.locator("dialog[open]"); expect(d).to_contain_text("Neu in Version"); expect(d.locator("li")).to_have_text([neu])
    d.get_by_role("button", name="Schließen", exact=True).last.click(); expect(d).to_have_count(0); L.gut(name + ": Änderungen im Popup, nur als Text")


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
                    popup(pg, "Version 99.0.0 ist verfügbar", "server"); pg.goto(U.host + "/#/einstellungen/server")
                expect(pg.locator("#updates")).to_contain_text("Version 99.0.0"); L.gut(bild + ": neue Version unter „Updates“")
                L.pruefe(pg.locator("#updates ul b").count() == 0 and "<b>Neu</b>" in pg.inner_text("#updates ul"), bild + ": Neuerungen nur als Text")
                a = pg.locator("#updates a.primaer"); L.pruefe(a.get_attribute("href") == "https://github.com/timompf/Pruefbuch-Host/releases/tag/v99.0.0", bild + ": Link zum Release")
                L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), bild + ": nichts läuft über den Rand")
                if os.environ.get("BILDER"):
                    pg.locator("#updates").scroll_into_view_if_needed(); pg.screenshot(path="%s/updates-%s.png" % (os.environ["BILDER"], bild))
                pg.goto(U.host + "/#/mein"); expect(pg.locator("#mein-update")).to_contain_text("Version 99.0.0 ist verfügbar"); L.gut(bild + ": Karte in „Mein Bereich“"); was_ist_neu(pg, bild, "server-" + bild)
                if os.environ.get("BILDER"):
                    pg.screenshot(path="%s/mein-%s.png" % (os.environ["BILDER"], bild))
            else:
                pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#mein-heute"); pg.wait_for_timeout(500); L.pruefe(pg.locator("#mein-update, #update-popup").count() == 0, "Techniker: keine Karte, kein Popup")
            if bild == "handy":
                pg.goto(U.host + "/#/einstellungen/server"); pg.uncheck('[data-c="upAn"]'); pg.wait_for_timeout(500)
                L.pruefe(req(U.host, "/api/update", None, U.A)[1]["suchen"] is False, "Suche abgeschaltet")
            L.pruefe(not pg.fehler, "keine Fehler im Browser (%s %s)" % (login, breite), pg.fehler); pg.close()
        # ZIP-Ordner (LIES MICH.txt liegt dabei): das Programm spielt selbst ein
        open(os.path.join(U.tmp, "LIES MICH.txt"), "w").close()
        req(U.host, "/api/update", {"suchen": True}, U.A); req(U.host, "/api/update", {"modus": "melden"}, U.A)
        for breite, bild in ((1300, "pc"), (390, "handy")):
            pg = b.new_page(viewport={"width": breite, "height": 850}); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
            pg.goto(U.host); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", PW["admin"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
            popup(pg, "Version 99.0.0 ist verfügbar"); pg.goto(U.host + "/#/einstellungen/server"); u = pg.locator("#updates"); expect(u.locator('[data-a="upJetzt"]')).to_be_visible()
            if bild == "pc":
                L.pruefe("Wird automatisch" not in u.inner_text() and pg.locator("#up-von").count() == 0, "nur melden: kein Zeitfenster")
                pg.select_option('[data-c="upModus"]', "auto"); expect(u).to_contain_text("Wird automatisch zwischen 02:00 und 04:00 Uhr eingespielt")
                pg.fill("#up-von", "23:00"); pg.locator("#up-von").dispatch_event("change"); expect(u).to_contain_text("zwischen 23:00 und 04:00"); L.gut("Zeitfenster geändert")
                req(U.host, "/api/update", {"von": "02:00", "bis": "04:00"}, U.A)
            L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), bild + ": Einspielen, nichts läuft über den Rand")
            if os.environ.get("BILDER"):
                pg.wait_for_timeout(800); u.scroll_into_view_if_needed(); pg.screenshot(path="%s/einspielen-%s.png" % (os.environ["BILDER"], bild))
            if bild == "handy":
                pg.click('[data-a="upJetzt"]'); pg.wait_for_selector("dialog[open]"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                L.pruefe(not req(U.host, "/api/update", None, U.A)[1]["wartet"], "Abbrechen: nichts angestoßen")
                pg.click('[data-a="upJetzt"]'); pg.click('dialog[open] button:has-text("Aktualisieren")')
                expect(u).to_contain_text("beginnt in den nächsten Minuten"); L.gut("Update angestoßen")
            L.pruefe(not pg.fehler, "keine Fehler im Browser (Einspielen %s)" % bild, pg.fehler); pg.close()
        # Laptop: gekoppelt, älter als der Server; lädt dessen Version, spielt sie nach dem Schließen ein
        p_ = os.path.join(U.tmp, "server.py"); s = open(p_, encoding="utf-8").read(); hv = re.search(r'^VERSION = "([^"]+)"', s, re.M).group(1); anbieten(U, hv)
        open(p_, "w", encoding="utf-8").write(s.replace('VERSION = "%s"' % hv, 'VERSION = "1.0.0"', 1))
        g = os.path.join(U.tmp, "geraet.py"); s = open(g, encoding="utf-8").read(); o = os.path.join(U.tmp, "laptop"); os.makedirs(o); open(o + "/art", "w").write("flatpak")
        open(g, "w", encoding="utf-8").write(s.replace("    import server\n", "    import server\n    if os.path.exists(%r):\n        server.GU.EIN.update(art=open(%r).read(), ordner=%r, huelle=1)\n" % (o, o + '/art', o), 1))
        l = os.path.join(U.tmp, "lib", "aktualisierung.py"); s = open(l, encoding="utf-8").read()
        zipd = os.path.join(U.tmp, "netz.zip")
        open(l, "w", encoding="utf-8").write(s + NETZ_ERSATZ % (zipd, zipd))
        from server_test_zipupdate import bauen
        bauen(U, hv); U.koppeln("G1", "tom"); W = U.url("G1")
        for breite, bild in ((1300, "pc"), (390, "handy")):
            pg = b.new_page(viewport={"width": breite, "height": 850}); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
            pg.goto(W); pg.fill("#f-login", "tom"); pg.fill("#f-passwort", PW["tom"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
            if bild == "handy":
                popup(pg, "sobald du das Servicebuch schließt", "laptop"); pg.reload(); popup(pg, "sobald du das Servicebuch schließt")       # jeder Start
            pg.goto(W + "/#/einstellungen/abgleich"); u = pg.locator("#geraet-update"); expect(u).to_contain_text("Installiert: 1.0.0")
            if bild == "pc":
                pg.select_option('[data-c="guModus"]', "melden"); pg.click('[data-a="guSuchen"]'); expect(u).to_contain_text("Version %s ist verfügbar" % hv); L.gut("Laptop: nur melden, Hinweis auf die Version des Servers")
                pg.goto(W + "/#/mein"); expect(pg.locator("#mein-update")).to_contain_text("Neue Version " + hv); L.gut("Laptop: Karte in „Mein Bereich“ auch für Techniker"); was_ist_neu(pg, "Laptop", "laptop", "Neu")
                pg.goto(W + "/#/einstellungen/abgleich"); pg.click('#geraet-update [data-a="guLaden"]')
            expect(u).to_contain_text("eingespielt, sobald du das Servicebuch schließt", timeout=20000); L.gut(bild + ": Laptop, Version geladen")
            L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), bild + ": Laptop, nichts läuft über den Rand")
            if os.environ.get("BILDER"):
                pg.wait_for_timeout(800); u.scroll_into_view_if_needed(); pg.screenshot(path="%s/laptop-%s.png" % (os.environ["BILDER"], bild))
            if bild == "handy":
                pg.click('#geraet-update [data-a="guNeustart"]'); pg.wait_for_selector("dialog[open]"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                L.pruefe(not os.path.exists(os.path.join(o, "beenden")), "Laptop: Abbrechen startet nichts neu")
                pg.click('#geraet-update [data-a="guNeustart"]'); pg.click('dialog[open] button:has-text("Neu starten")'); pg.wait_for_timeout(1000)
                L.pruefe(os.path.exists(os.path.join(o, "beenden")) and os.path.exists(os.path.join(o, "update", "danach")), "Laptop: „Jetzt neu starten“ kommt an")
            L.pruefe(not pg.fehler, "keine Fehler im Browser (Laptop %s)" % bild, pg.fehler); pg.close()
        # Android-App: die Hülle ist durch SBAndroid nachgestellt
        open(o + "/art", "w").write("apk"); shutil.rmtree(o + "/update"); U.stopp("G1"); U.start_geraet("G1")
        pg = b.new_page(viewport={"width": 390, "height": 850}); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
        pg.add_init_script("window.rufe=[];window.erlaubt=false;window.SBAndroid={updateStand:()=>JSON.stringify({erlaubt:window.erlaubt,still:true}),updateErlauben:()=>{rufe.push('erlauben');window.erlaubt=true;updateErgebnis('')},updateInstallieren:()=>rufe.push('installieren')}")
        pg.goto(W); pg.fill("#f-login", "tom"); pg.fill("#f-passwort", PW["tom"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
        pg.goto(W + "/#/einstellungen/abgleich"); u = pg.locator("#geraet-update"); expect(u).to_contain_text("Installiert: 1.0.0"); pg.click('[data-a="guSuchen"]')
        expect(u.locator('[data-a="guErlauben"]')).to_be_visible(timeout=20000); L.pruefe(u.locator("a[target]").count() == 0, "App: kein Link nach außen, den die App nicht öffnet"); pg.click('[data-a="guErlauben"]')
        expect(u).to_contain_text("wenn die App eine halbe Stunde nicht benutzt wird"); L.gut("App: nach der Erlaubnis automatisch")
        pg.reload(); popup(pg, "Android fragt vor der Installation einmal um Erlaubnis", "app"); pg.reload(); popup(pg, "Android fragt", "", "Installieren erlauben …")
        pg.evaluate("rufe.length=1"); u = pg.locator("#geraet-update"); expect(u.locator('[data-a="guInstallieren"]')).to_be_visible()
        # wieder nach vorn geholt: erst nach einer halben Stunde
        vor = """min => { const jetzt = Date.now; Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
          Date.now = () => jetzt() + min * 60000; Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); Date.now = jetzt; }"""
        pg.evaluate(vor, 5); pg.wait_for_timeout(700); L.pruefe(pg.locator("#update-popup").count() == 0, "App: kurz weg, kein Popup")
        pg.evaluate(vor, 31); popup(pg, "eine halbe Stunde nicht benutzt")
        if os.environ.get("BILDER"):
            pg.wait_for_timeout(800); u.scroll_into_view_if_needed(); pg.screenshot(path="%s/app.png" % os.environ["BILDER"])
        pg.click('#geraet-update [data-a="guInstallieren"]'); pg.click('dialog[open] button:has-text("Installieren")'); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate("rufe.join()") == "erlauben,installieren", "App: „Jetzt installieren“ ruft die Hülle", pg.evaluate("rufe"))
        # Laden mit Fortschritt, Abriss und Fortsetzen (30.12.2026)
        req(W, "/api/geraet/update", {"modus": "melden"}, pg.evaluate("(async()=>(await import('./js/speicher.js')).S.token)()"))
        U.stopp("G1"); shutil.rmtree(o + "/update"); os.makedirs(o + "/update"); open(o + "/update/stand.json", "w").write('{"modus":"melden"}'); U.start_geraet("G1")
        pg.goto(W); pg.reload(); pg.fill("#f-login", "tom"); pg.fill("#f-passwort", PW["tom"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
        pg.goto(W + "/#/einstellungen/abgleich"); pg.reload(); u = pg.locator("#geraet-update"); expect(u).to_contain_text("Installiert: 1.0.0"); pg.click('[data-a="guSuchen"]')
        expect(u.locator('[data-a="guLaden"]')).to_have_text(re.compile(r"Laden \(\d+,\d MB\)")); L.gut("App, nur melden: Größe steht am Knopf")
        open(zipd + ".langsam", "w").close(); pg.reload(); d = pg.locator("dialog[open]:has(#update-popup)"); expect(d).to_contain_text("ist verfügbar")
        d.locator('[data-a="guLaden"]').hover(); pg.mouse.down(); pg.evaluate("(async()=>(await import('./js/updates.js')).geraetUpdateHolen())()"); pg.mouse.up()      # während des Tippens kommt eine Antwort an
        expect(d.locator("progress")).to_be_visible(timeout=900); L.gut("Popup: Fortschritt sofort nach dem Tippen")
        expect(d.locator(".up-lauf-text")).to_have_text(re.compile(r"\d,\d von \d+,\d MB geladen")); w1 = d.locator("progress").evaluate("e=>e.value"); pg.wait_for_timeout(1600)
        L.pruefe(d.locator("progress").evaluate("e=>e.value") > w1, "Balken läuft weiter"); L.pruefe(pg.locator('[data-a="guLaden"]').count() == 0, "beim Laden nirgends ein Knopf „Laden“")
        expect(d).not_to_contain_text("sind schon geladen"); L.gut("beim Laden steht die Menge nur einmal da")
        if os.environ.get("BILDER"):
            for art, b_, h_ in (("light", 390, 850), ("dark", 390, 850), ("dark", 1366, 800), ("light", 320, 640)):
                pg.emulate_media(color_scheme=art); pg.set_viewport_size({"width": b_, "height": h_}); pg.wait_for_timeout(250); pg.screenshot(path="%s/laden-popup-%s-%d.png" % (os.environ["BILDER"], art, b_))
            pg.emulate_media(color_scheme="light"); pg.set_viewport_size({"width": 390, "height": 850})
        d.get_by_role("button", name="Weiterarbeiten").click(); expect(u.locator("progress")).to_be_visible(); L.pruefe(u.locator('[data-a="guSuchen"]').count() == 0, "beim Laden kein „Jetzt prüfen“")
        if os.environ.get("BILDER"):
            u.scroll_into_view_if_needed(); pg.screenshot(path="%s/laden-abschnitt.png" % os.environ["BILDER"])
        u.locator(".up-lauf").scroll_into_view_if_needed()      # im Bild: die Ursache steht dort, eine Meldung darüber wäre doppelt
        open(zipd + ".weg", "w").close(); expect(u).to_contain_text("Verbindung unterbrochen, nächster Versuch folgt"); L.gut("Abriss: sagt, dass es weiter versucht")
        expect(u.locator('[data-a="guLaden"]')).to_have_text("Weiterladen", timeout=15000); expect(u).to_contain_text("GitHub antwortet nicht rechtzeitig"); expect(u).to_contain_text("MB sind schon geladen"); L.gut("danach: Ursache, Menge und „Weiterladen“")
        L.pruefe(pg.locator("#toasts .toast.fehler").count() == 0, "Ursache steht schon da, keine zweite Meldung darüber")
        if os.environ.get("BILDER"):
            u.locator('[data-a="guLaden"]').scroll_into_view_if_needed(); pg.emulate_media(color_scheme="dark"); pg.wait_for_timeout(250); pg.screenshot(path="%s/laden-abriss-dark.png" % os.environ["BILDER"]); pg.emulate_media(color_scheme="light")
        if os.environ.get("BILDER"):
            pg.wait_for_timeout(700); u.scroll_into_view_if_needed(); pg.screenshot(path="%s/laden-abriss.png" % os.environ["BILDER"])
        os.remove(zipd + ".weg"); u.locator('[data-a="guLaden"]').focus(); pg.keyboard.press("Enter"); expect(u.locator("progress")).to_be_visible(); L.pruefe(u.evaluate("e=>e.contains(document.activeElement)"), "Tastatur: Fokus bleibt im Abschnitt"); os.remove(zipd + ".langsam"); expect(u.locator('[data-a="guInstallieren"], [data-a="guErlauben"]')).to_be_visible(timeout=20000); L.gut("Weiterladen führt zu Ende")
        expect(pg.locator("#toasts")).to_contain_text("ist geladen"); L.gut("Ende wird gemeldet")
        pg.goto(W + "/#/mein"); expect(pg.locator("#mein-update")).to_contain_text("Neue Version " + hv); L.pruefe(not pg.fehler, "keine Fehler im Browser (App)", pg.fehler); pg.close()
        b.close()
finally:
    U.ende()
L.ende()
