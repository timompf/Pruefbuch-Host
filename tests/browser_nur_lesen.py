"""Lesezugriff in laufenden Vorgängen (30.12.2026): Konto „Benutzer“ sieht Wartung, Inbetriebnahme und Einsatz, Knöpfe zum Ändern fehlen, Felder sind gesperrt.
Aufruf: python3 tests/browser_nur_lesen.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from ibn_helfer import Lauf, aufbauen, browser, ruhe
from sicherheit_test import req

L = Lauf("browser_nur_lesen")
E = lambda i, art, f: {"id": i, "art": art, "basis": 0, "felder": f}
AN = {"objekt": "o1", "typ": "BMA", "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur", "melder": [{"nr": 1}, {"nr": 2}]}],
      "netz": [{"id": "n1", "ort": "Zentrale", "ah": "24", "anz": "2"}], "steuer": [{"id": "s1", "gruppe": "1", "text": "Aufzug"}], "bereiche": [{"id": "b1", "name": "Halle"}]}
W = {"datum": "2026-12-10", "tage": ["2026-12-10"], "techniker": ["Ada Admin"], "jahr": 2026, "quartal": 4, "status": "laufend", "auftrag": "au"}
U = aufbauen(weitere=(*(E("b%d" % n, "anlage", {**AN, "name": "BMZ %d" % n, "anr": "480%d" % n}) for n in (1, 2)),
    E("au", "auftrag", {"anlage": "b1", "anlagen": ["b1", "b2"], "nummer": "A-1", "titel": "Service", "datum": "2026-12-01", "status": "Beauftragt", "positionen": []}),
    E("pw", "pruefung", {**W, "anlage": "b1", "art": "Wartung"}), E("pn", "pruefung", {**W, "anlage": "b2", "art": "Inbetriebnahme"}),
    E("es", "einsatz", {"anlage": "b1", "auftrag": "au", "art": "stoerung", "datum": "2026-12-28", "status": "laufend", "techniker": ["Ada Admin"]})))
OFFEN = """() => { const v = x => x.checkVisibility() && !x.disabled; return {
  felder: [...document.querySelectorAll('#ph-inhalt :is(input, select, textarea):not(#pp-abschnitt)')].filter(v).length,
  knoepfe: [...document.querySelectorAll('#ph-inhalt [data-a]')].filter(v).map(x => x.dataset.a).filter(a => !['wkZeigen', 'mxDetails', 'prSgAuf', 'iaReiter'].includes(a)) }; }"""
try:
    req(U.host, "/api/benutzer", {"login": "lena", "name": "Lena Leser", "rolle": "Benutzer", "passwort": "start12345"}, U.A)
    with sync_playwright() as p:
        b, pg = browser(U, p, 1366)
        def geh(z, auf="#ph-inhalt"): pg.goto(U.host + "/" + z); pg.wait_for_selector(auf); ruhe(pg)
        geh("#/auftrag/au/phase-pw/punkte"); L.pruefe("prBlockOk" in pg.evaluate(OFFEN)["knoepfe"] and pg.evaluate(OFFEN)["felder"] > 0, "Schreibrecht: Sammelknopf und Felder wie bisher")
        geh("#/auftrag/au/phase-pn/pruefpunkte"); L.pruefe("ibAlleOk" in pg.evaluate(OFFEN)["knoepfe"], "Schreibrecht, Inbetriebnahme: Sammelknopf wie bisher")
        ctx = b.new_context(viewport={"width": 1366, "height": 950}); pg = ctx.new_page(); FEHLER = []; pg.on("pageerror", lambda e: FEHLER.append(str(e)))
        t = req(U.host, "/api/anmelden", {"login": "lena", "passwort": "start12345"})[1]["token"]
        req(U.host, "/api/passwort", {"alt": "start12345", "neu": "lena-pass-2026"}, t)
        pg.goto(U.host); pg.fill("#f-login", "lena"); pg.fill("#f-passwort", "lena-pass-2026"); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
        pg.evaluate("async () => { const m = await import('./js/speicher.js'); for (let i = 0; i < 300 && !m.hol('pw'); i++) await new Promise(r => setTimeout(r, 100)); }")
        for z in ["pw/" + k for k in ("kopf", "punkte", "melder", "netz", "steuer", "bau", "maengel", "abschluss")] + ["pn/" + k for k in ("ueberblick", "anlage", "pruefung", "pruefpunkte", "schallmessung", "bericht")] + ["es/bericht"]:
            geh("#/auftrag/au/phase-" + z); o = pg.evaluate(OFFEN); L.pruefe(o == {"felder": 0, "knoepfe": []}, "Lesezugriff: nichts zu ändern in " + z, o)
        geh("#/auftrag/au/phase-pw/punkte", "#pp-abschnitt"); pg.select_option("#pp-abschnitt", "steuer"); pg.wait_for_selector("[data-a=prSgAuf]")
        L.gut("Lesezugriff: Prüfschritte lassen sich weiter wählen")
        geh("#/auftrag/au/phase-pw/melder", "#pr-matrix .mkopf"); pg.locator("#pr-matrix .mzeile .mkopf").first.click(button="right"); pg.wait_for_timeout(200)
        L.pruefe(pg.locator(".kontextmenue").count() == 0, "Lesezugriff: kein Gruppenmenü zum Ändern in der Matrix")
        pg.evaluate("document.querySelector('#pr-matrix .mz[data-k]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 300, clientY: 400 }))")
        m = pg.locator(".kontextmenue button").all_inner_texts(); L.pruefe(m == ["Auf Plan zeigen"], "Lesezugriff: Menü am Melder zeigt nur den Plan", m)
        L.pruefe(not FEHLER, "keine Skriptfehler", FEHLER)
        b.close()
finally:
    U.ende()
L.ende()
