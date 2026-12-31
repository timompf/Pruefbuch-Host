"""Browsertest 30.12.2026: Prüfpunkte der Inbetriebnahme bei Netzteilen und Steuergruppen nur für Neues; Bestand bleibt draußen und lässt sich holen.
Aufruf: python tests/browser_ibn_umfang.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ibn_starten, sync_playwright, ibn_zu, ruhe, speichere, ok

L = Lauf("IBN-Umfang")
U = aufbauen({"netz": [{"id": "n1", "ort": "BMZ", "ah": "12", "anz": "2"}, {"id": "n2", "ort": "Unterzentrale", "ah": "12", "anz": "2"}],
              "steuer": [{"id": "s1", "nr": "1", "gruppe": "Aufzug", "art": "Aufzug"}, {"id": "s2", "nr": "2", "gruppe": "Lüftung", "art": "Lüftung"}]})
BLOCK = "#iinhalt details.block:not([id])"
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1"); pid = ibn_starten(pg)
        speichere(pg, "pruefung", pid, {"el_steuer_s3": {"id": "s3", "nr": "3", "gruppe": "Tor neu", "art": "Tor"}})
        offen = lambda: pg.evaluate("async id => { const m = await import('./js/ibn.js'), s = await import('./js/speicher.js'), q = s.hol(id); return m.punkteStand(q, s.hol(q.anlage)).offen; }", pid)
        ibn_zu(pg, "steuer"); pg.wait_for_selector(BLOCK); t = pg.inner_text(BLOCK)
        L.pruefe(pg.locator(BLOCK).count() == 1 and "Tor neu" in t, "Prüfpunkte nur für die neue Steuergruppe", t[:120])
        L.pruefe(pg.locator("#ib-bestand-steuer li").count() == 2 and pg.get_attribute("#ib-bestand-steuer", "open") is None, "Bestand steht eingeklappt darunter")
        n0 = offen(); pg.click("#ib-bestand-steuer summary"); pg.focus('#ib-bestand-steuer [data-id="s1"]'); pg.keyboard.press("Enter"); pg.wait_for_function("s => document.querySelectorAll(s).length === 2", arg=BLOCK); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate("document.activeElement?.dataset.id") == "s2", "Tastatur: danach steht der Fokus auf dem nächsten Eintrag", pg.evaluate("document.activeElement?.outerHTML.slice(0, 120)"))
        L.pruefe(hol(pg, pid)["ih_steuer_s1"] is True and offen() > n0, "holen: Steuergruppe wird mitgeprüft, die Zahl der offenen Punkte steigt")
        pg.click('%s [data-a="iaUmfang"]' % BLOCK); pg.wait_for_function("s => document.querySelectorAll(s).length === 1", arg=BLOCK); L.pruefe(offen() == n0, "zurück in den Bestand")
        ibn_zu(pg, "energie"); pg.wait_for_selector("#ib-bestand-netz[open]"); L.pruefe(pg.locator(BLOCK).count() == 0 and "Nichts Neues" in pg.inner_text("#iinhalt"), "ohne neues Netzteil ist der Bestand gleich offen")
        pg.click('#ib-bestand-netz > button'); pg.wait_for_function("s => document.querySelectorAll(s).length === 2", arg=BLOCK); L.gut("Alle holen")
        n = pg.evaluate("s => { document.querySelector(s + ' [data-a=\"ibOk\"][data-e=\"OK\"]').click(); return document.querySelector(s).querySelectorAll('[data-a=\"iaUmfang\"]').length; }", BLOCK)
        L.pruefe(n == 0, "nach der ersten Antwort verschwindet „Zurück in den Bestand“ sofort, auch ohne Verbindung", n); ruhe(pg)
        pg.reload(); pg.wait_for_selector(BLOCK)   # erst nach ruhe(): ein Neuladen mitten im Speichern bricht das Schreiben auf langsamen Rechnern ab
        L.pruefe(pg.locator(BLOCK).first.locator('[data-a="iaUmfang"]').count() == 0 and pg.locator(BLOCK).nth(1).locator('[data-a="iaUmfang"]').count() == 1, "beantwortet: kein Weg zurück in den Bestand")
        pg.locator(BLOCK).nth(1).locator('[data-a="iaUmfang"]').click(); pg.wait_for_function("s => document.querySelectorAll(s).length === 1", arg=BLOCK)
        # Übersicht in „Anlagendaten erfassen“
        ibn_zu(pg, "anlage"); pg.click('#ia-reiter [data-r="netz"]'); pg.wait_for_selector('.sl-zeile[data-id="n1"]')
        L.pruefe("wird geprüft" in pg.inner_text('.sl-zeile[data-id="n1"]') and "wird geprüft" not in pg.inner_text('.sl-zeile[data-id="n2"]'), "Übersicht kennzeichnet, was geprüft wird")
        pg.click('.sl-zeile[data-id="n2"] .sl-kopf'); pg.click('.sl-zeile[data-id="n2"] [data-a="iaUmfang"]'); pg.wait_for_function("document.querySelector('.sl-zeile[data-id=n2]').innerText.includes('wird geprüft')"); L.gut("auch von dort zu holen")
        pg.click('#ia-reiter [data-r="steuer"]'); pg.click('.sl-zeile[data-id="s2"] [data-a="iaListeBearb"]'); pg.wait_for_selector("dialog[open]"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe(hol(pg, pid).get("ih_steuer_s2") is True, "von Hand geänderter Bestand wird mitgeprüft")
        # Protokoll nennt dieselben Einträge; früher abgeschlossene behalten den vollen Umfang
        html = lambda f: pg.evaluate("async ([id, f]) => { const s = await import('./js/speicher.js'), q = { ...s.hol(id), ...f }; return (await import('./js/protokoll.js')).ibnHtml(q); }", [pid, f])
        h = html({"ih_steuer_s2": False}); L.pruefe("<h3>Tor neu" not in h and "<h3>Lüftung" not in h and "<h3>BMZ" in h, "Protokoll ohne den übrigen Bestand")
        L.pruefe("<h3>Aufzug" in html({"status": "abgeschlossen"}), "früher abgeschlossene Inbetriebnahme: voller Umfang")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
