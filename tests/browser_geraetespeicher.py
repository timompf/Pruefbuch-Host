"""Browsertest Einstellungen zu Löschen, Papierkorb und Speicher auf dem Gerät (Entwurf 2026-12-30-loeschen-geraetespeicher-design.md):
Vorgabe je Rolle und Konto, Vorgaben für alle Geräte, Papierkorb unter „Server & Sicherung“, „Speicher auf diesem Gerät“ an einem gekoppelten Gerät.
Alle Daten erfunden. Aufruf: python tests/browser_geraetespeicher.py (BILDER=<Ordner> legt Bildschirmfotos ab)"""
import os, sys, time
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, browser, hol, ok
from sicherheit_test import Umgebung, req, PW

L = Lauf("Löschen und Gerätespeicher in den Einstellungen")
E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
U = Umgebung(); D = "dialog[open] "; SYNC = "import('./js/speicher.js').then(m => m.abgleich())"


def bild(pg, n):
    if os.environ.get("BILDER"):
        pg.evaluate("document.getElementById('toasts')?.replaceChildren()"); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(os.environ["BILDER"], n + ".png"), full_page=True)


def wann(f, was, zeig=None):
    for _ in range(60):
        if f(): return L.gut(was)
        time.sleep(.1)
    L.pruefe(False, was, zeig and zeig())


try:
    U.start_host(); U.einrichten(("tom",)); H, A = U.host, U.A
    U.sync(H, A, E("au1", "auftrag", anlage="a1", anlagen=["a1"], nummer="A-1", titel="Halle", status="offen", techniker="Tom Tech"))
    hoch = lambda name, **q: req(H, "/api/dateien?" + "&".join("%s=%s" % x for x in dict(q, name=name).items()), None, A, "POST", roh=b"%PDF-1.4 erfunden " + name.encode() * 9000)[1]["id"]
    FL = hoch("Grundriss.pdf", anlage="a1", kat="Plan", bezug="auftrag:au1"); F1, F2 = hoch("Alter-Plan.pdf", anlage="a2", kat="Plan"), hoch("Datenblatt.pdf", anlage="a2", kat="Datenblatt")
    WEG = hoch("Lieferschein.pdf", anlage="a1", kat="Lieferschein", bezug="auftrag:au1"); req(H, "/api/dateien/" + WEG, None, A, "DELETE")
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---- Rolle und Konto: im laufenden Auftrag löschen
        pg.goto(H + "/#/einstellungen/benutzer/rechte"); w = lambda r: pg.locator('[data-c="rvAnhaenge"][data-rolle="%s"]' % r)
        expect(w("Techniker")).to_have_value("eigene"); expect(w("Projektleiter")).to_have_value("alle"); L.gut("Auslieferung: Techniker eigene, Projektleiter alle")
        w("Monteur").select_option("keine"); L.pruefe(hol(pg, "rollenrechte")["Monteur"] == {"anhaenge": "keine"}, "Rolle: nur dieser Wert gespeichert", hol(pg, "rollenrechte"))
        w("Monteur").select_option("eigene"); L.pruefe(hol(pg, "rollenrechte")["Monteur"] is None, "zurück auf den Auslieferungsstand: keine eigene Vorgabe")
        w("Techniker").select_option("keine"); pg.evaluate("document.querySelector('#al-titel').scrollIntoView()"); bild(pg, "20-rollen-pc")
        z = pg.locator("table.k-rechte tr", has_text="Tom Tech"); z.locator('[data-a="bnRechte"]').click(); s = pg.locator("#rc-anhaenge"); expect(s.locator("option").first).to_have_text("Vorgabe der Rolle (nichts)")
        s.select_option("alle"); bild(pg, "21-rechte-konto-pc"); ok(pg); expect(z).to_contain_text("im Auftrag löschen: alle"); L.gut("Konto: eigene Wahl geht vor und steht in der Liste")
        # ---- Vorgaben für alle Geräte
        pg.goto(H + "/#/einstellungen/geraete/vorgaben"); expect(pg.locator("#vg-sp-app")).to_have_value("30"); expect(pg.locator("#vg-sp-laptop")).to_have_value("0"); expect(pg.locator("#vg-sp-laufend")).to_be_checked()
        pg.select_option("#vg-sp-laptop", "90"); bild(pg, "22-vorgaben-geraete-pc"); pg.click('[data-a="abFrist"]'); v = hol(pg, "vorgaben"); L.pruefe((v["speicherApp"], v["speicherLaptop"], v["speicherLaufend"]) == (30, 90, True), "Vorgabe App und Laptop getrennt gespeichert", v)
        # ---- Papierkorb unter „Server & Sicherung“
        pg.goto(H + "/#/einstellungen/server/aufbewahrung"); expect(pg.locator("#pk-tage")).to_have_value("30"); pg.select_option("#pk-tage", "90"); wann(lambda: hol(pg, "vorgaben")["papierkorbTage"] == 90, "Frist des Papierkorbs gespeichert")
        pg.goto(H + "/#/einstellungen/server/papierkorb"); expect(pg.locator("#pk-liste")).to_contain_text("Lieferschein.pdf"); expect(pg.locator("#einh")).to_contain_text("90 Tage lang wiederherstellen")
        pg.evaluate("document.querySelector('#pk-liste').scrollIntoView()"); bild(pg, "23-papierkorb-pc")
        L.pruefe(pg.locator('#pk-liste [data-a="arVorzeitig"]').count() == 0, "Lieferschein: Aufbewahrungsfrist, kein vorzeitiges Löschen"); pg.click('#pk-liste [data-a="loZurueck"]'); expect(pg.locator("#pk-liste")).to_contain_text("Der Papierkorb ist leer"); L.gut("wiederhergestellt, Liste danach leer")
        pg.evaluate(SYNC); pg.wait_for_timeout(500)
        # ---- gekoppeltes Gerät
        U.start_geraet("g1"); G = U.koppeln("g1", "tom"); g = U.url("g1"); U.jetzt("g1", G)
        c = b.new_context(viewport={"width": 1300, "height": 950}); t = c.new_page(); t.fehler = []; t.on("pageerror", lambda e: t.fehler.append(str(e)))
        t.goto(g); t.fill("#f-login", "tom"); t.fill("#f-passwort", PW["tom"]); t.click("#anm button.primaer"); t.wait_for_selector("#haupt"); t.wait_for_timeout(1000)
        t.goto(g + "/#/einstellungen/abgleich/daten"); z = t.locator("#gs-inhalt"); expect(z).to_contain_text("Dateien"); expect(t.locator("#gs-tage option").first).to_have_text("Vorgabe (nach 90 Tagen)"); expect(t.locator("#gs-tage")).to_have_value(""); L.gut("Gerät zeigt Platz und gültige Vorgabe")
        t.evaluate("document.querySelector('#gs').scrollIntoView()"); bild(t, "24-geraet-pc")
        t.select_option("#gs-tage", "7"); expect(t.locator(".toast").last).to_contain_text("Gespeichert"); R = lambda: (lambda r: (r["tage"], r["laufend"], r["quelle"]))(req(g, "/api/geraet/speicher", {"was": "stand"}, G)[1]["regel"])
        wann(lambda: R() == (7, True, "konto"), "„mein Konto“: gilt über das Konto", R)
        t.check('[name=gs-gilt][value=geraet]'); wann(lambda: R() == (7, True, "geraet"), "„nur dieses Gerät“ übernimmt den Stand", R); t.wait_for_timeout(300)
        t.select_option("#gs-tage", "0"); wann(lambda: R()[::2] == (0, "geraet"), "Gerät: nie", R); expect(t.locator("#gs-laufend")).to_be_disabled(); L.gut("bei „nie“ ist der Haken gegenstandslos")
        t.check('[name=gs-gilt][value=konto]'); wann(lambda: R() == (7, True, "konto"), "zurück zum Konto: dessen Wahl gilt wieder", R); t.wait_for_timeout(300)
        t.select_option("#gs-tage", ""); wann(lambda: R() == (90, True, "vorgabe"), "Vorgabe wiederhergestellt", R); t.wait_for_timeout(300)
        # ---- jetzt aufräumen, während eine Abfrage des alten Stands unterwegs ist: Ihre Antwort kommt zuletzt und darf den neuen Stand nicht überschreiben
        t.evaluate("""async () => { const f = window.fetch, m = await import('./js/speicherui.js'), warte = n => new Promise(z => setTimeout(z, n)); let weg; const geraeumt = new Promise(z => { weg = z; });
          window.fetch = async (u, o) => { const was = String(u).includes('geraet/speicher') ? JSON.parse(o.body).was : '';
            if (was === 'aufraeumen') { const z = document.querySelector('#gs-inhalt'); Object.defineProperty(z, 'isConnected', { value: true });      // zählt auch, wenn der Abgleich die Seite gerade neu zeichnet
              m.speicherZeigen().then(() => { window.standDanach = z.textContent; }); await warte(200); const r = await f(u, o); weg(); return r; }
            const r = await f(u, o); if (was === 'stand') { await Promise.race([geraeumt, warte(1500)]); await warte(100); } return r; }; }""")
        t.click('[data-a="gsAufraeumen"]'); x = t.inner_text(D); L.pruefe("2 Dateien" in x and "Auf dem Server bleibt alles" in x and "laufender Aufträge bleiben" in x, "Vorschau: Zahl, Größe, was bleibt", x); bild(t, "25-aufraeumen-pc")
        ok(t); expect(t.locator(".toast").last).to_contain_text("2 Dateien vom Gerät entfernt"); expect(z).to_contain_text("Zurzeit sind 2 Dateien nur auf dem Server")
        t.wait_for_function("() => window.standDanach"); x = t.evaluate("window.standDanach"); L.pruefe("Zurzeit sind 2 Dateien nur auf dem Server" in x, "ältere Abfrage überschreibt den neuen Stand nicht", x[:60]); L.pruefe(req(H, "/api/dateien/" + F1, None, A)[0] == 200, "auf dem Server unverändert")
        L.pruefe(req(g, "/api/dateien/" + F1, None, G)[0] == 200, "Öffnen lädt neu")
        U.stopp("host"); t.click('[data-a="gsAufraeumen"]'); expect(t.locator(".toast").last).to_contain_text("nicht erreichbar"); expect(t.locator('[data-a="gsAufraeumen"]')).to_be_enabled(); L.gut("ohne Server: nichts entfernt, Grund genannt")
        t.set_viewport_size({"width": 390, "height": 844}); t.wait_for_timeout(500); L.pruefe(t.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: nichts ragt hinaus"); t.evaluate("document.querySelector('#gs').scrollIntoView()"); bild(t, "26-geraet-handy")
        L.pruefe(not pg.fehler and not t.fehler, "keine Skriptfehler", (pg.fehler, t.fehler)); b.close()
finally:
    U.ende()
L.ende()
