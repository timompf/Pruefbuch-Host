"""Browsertest – zwei vorhandene Kunden von Hand zusammenführen (29.12.2026): Kundenseite › ⋯, Auswahl mit Vorschlägen, Feldwahl,
Vorschau „Das passiert“, Schreiben bis zum Server, Einstieg aus der Klärungsliste, Handy, Rechte.
Aufruf: python tests/browser_kunden_zusammen.py   (BILDER=<Ordner> legt Bildschirmfotos ab)"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol

L = Lauf("Kunden zusammenführen")
BILDER = os.environ.get("BILDER")
V = lambda kid, rolle: {"kunde": kid, "rolle": rolle, "protokolle": True}
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "vertrag": "Wartungsvertrag", "soll": [True] * 4}, weitere=(
    E("k2", "kunde", {"name": "Musterbau", "nr": "2002", "strasse": "Hauptstr. 1", "plz": "30159", "ort": "Hannover", "telefon": "0511 222", "kontakte": [{"name": "Petra Beispiel", "daten": []}]}),
    E("k3", "kunde", {"name": "Hallenservice Beispielstadt", "nr": "3003", "strasse": "Ring 9", "plz": "30161", "ort": "Hannover"}),
    E("k4", "kunde", {"name": "Bäckerei Sonne", "nr": "4004"}),
    E("o3", "objekt", {"name": "Lager Ring", "strasse": "Ring 9", "plz": "30161", "ort": "Hannover", "kr_k3": V("k3", "Betreiber")}),
    E("a3", "anlage", {"objekt": "o3", "kunde": "k3", "typ": "BMA", "bez": "BMA Lager", "anr": "5001", "vertrag": "Wartungsvertrag", "soll": [True] * 4}),
    E("au3", "auftrag", {"anlage": "a3", "anlagen": ["a3"], "kunde": "k3", "nummer": "A-1", "titel": "Umbau", "datum": "2026-12-01", "status": "offen"}),
))


def bild(pg, name):
    if BILDER:
        pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def oeffnen(pg, kid, zweiter):
    pg.goto(U.host + "/#/kunde/" + kid); pg.wait_for_selector("#kd-kopf .st-mehr > summary")
    pg.click("#kd-kopf .st-mehr > summary"); pg.click('#kd-kopf [data-a="kundeZusammen"]'); pg.wait_for_selector("dialog[open] #sw-suche")
    erg = pg.locator("dialog[open] .sw-treffer").all_inner_texts()
    bild(pg, "auswahl-" + zweiter)
    pg.click('dialog[open] .sw-treffer[value="%s"]' % zweiter); pg.wait_for_selector("dialog[open] #kz-passiert")
    return erg


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        T = oeffnen(pg, "k1", "k3")
        L.pruefe("Musterbau" in T[0] and "Name" in T[0] and len(T) == 3, "Auswahl: ähnlicher Kunde steht oben mit Grund, der eigene fehlt, Kunden ohne Anlage sind dabei", T)
        d = pg.inner_text("dialog[open]")
        L.pruefe("Lager Ring" in d and pg.is_checked('dialog[open] input[value="k1"]') and "Name" in d and "Anschrift" in d, "Vorschau nennt das Objekt; der geöffnete Kunde bleibt", d)
        bild(pg, "dialog-pc")
        # Abbrechen schreibt nichts
        pg.click("dialog[open] footer [data-zu]"); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe(not hol(pg, "k3").get("zusammengefuehrt") and hol(pg, "a3")["kunde"] == "k3", "Abbrechen ändert nichts")
        # Feldwahl: Name vom anderen; Zielwechsel setzt die Feldwahl zurück
        oeffnen(pg, "k1", "k3")
        pg.click('dialog[open] [data-kz="name"][data-s="q"]')
        L.pruefe(pg.get_attribute('dialog[open] [data-kz="name"][data-s="q"]', "aria-checked") == "true" and "Name „Hallenservice Beispielstadt“" in pg.inner_text("#kz-passiert") and "Haupt-Angabe" in pg.inner_text('dialog[open] [data-kz="name"][data-s="q"]') and "bleibt in der Notiz" in pg.inner_text('dialog[open] [data-kz="name"][data-s="z"]'), "Feldwahl wirkt sofort in der Vorschau; die andere Angabe nennt, wo sie bleibt", pg.inner_text("#kz-passiert"))
        pg.check('dialog[open] input[value="k3"]')
        L.pruefe(pg.locator('dialog[open] [data-s="q"][aria-checked="true"]').count() == 0 and "Musterbau Halle" in pg.inner_text("#kz-passiert"), "anderer Kunde bleibt: Vorschau neu, Feldwahl zurückgesetzt")
        pg.check('dialog[open] input[value="k1"]'); pg.click('dialog[open] [data-kz="name"][data-s="q"]')
        pg.click("dialog[open] footer button[value=ok]"); pg.wait_for_selector("dialog[open]", state="detached"); pg.wait_for_timeout(500)
        k1, k3 = hol(pg, "k1"), hol(pg, "k3")
        L.pruefe(k1["name"] == "Hallenservice Beispielstadt" and k1["strasse"] == "Hauptstr. 1" and k1["nr"] == "1001" and "3003" in k1["nrs"] and "Musterbau GmbH" in k1["notiz"] and any(a["strasse"] == "Ring 9" for a in k1["adressen"]), "Name übernommen, Anschrift und Nummer bleiben; bisheriger Name, zweite Nummer und Anschrift stehen weiter beim Kunden", k1)
        L.pruefe(k3["zusammengefuehrt"]["in"] == "k1" and hol(pg, "a3")["kunde"] == "k1" and hol(pg, "au3")["kunde"] == "k1" and hol(pg, "o3").get("kr_k1") and not hol(pg, "o3").get("kr_k3"), "Objekt, Anlage und Auftrag hängen am bleibenden Kunden")
        L.pruefe("Lager Ring" in pg.inner_text("#kd-objekte") and pg.url.endswith("#/kunde/k1"), "Kundenseite zeigt das übernommene Objekt")
        # beim Server angekommen: frische Anmeldung in neuem Browser
        pg.evaluate("async () => { await (await import('./js/speicher.js')).abgleich(); }"); pg.wait_for_timeout(800)
        b2, p2 = browser(U, p, 390)
        L.pruefe(hol(p2, "k3")["zusammengefuehrt"]["in"] == "k1" and hol(p2, "a3")["kunde"] == "k1", "zweites Gerät hat den zusammengeführten Stand vom Server")
        p2.goto(U.host + "/#/kunde/k3"); p2.wait_for_selector("#kd-zusammengefuehrt a")
        L.pruefe(p2.locator('[data-a="kundeZusammen"]').count() == 0, "zusammengeführter Kunde: Verweis auf den bleibenden, kein erneutes Zusammenführen")
        # Handy (390 px)
        oeffnen(p2, "k1", "k2"); bild(p2, "dialog-handy")
        L.pruefe(p2.evaluate("(() => { const d = document.querySelector('dialog[open]'), i = d.querySelector('.dlg-inhalt'); return i.scrollWidth <= i.clientWidth + 1 && d.getBoundingClientRect().right <= innerWidth + 1; })()"), "Handy: Dialog passt in die Breite")
        p2.click("dialog[open] footer button[value=ok]"); p2.wait_for_selector("dialog[open]", state="detached"); p2.wait_for_timeout(500)
        k1 = hol(p2, "k1")
        L.pruefe(k1.get("telefon") == "0511 222" and any(c["name"] == "Petra Beispiel" for c in k1["kontakte"]), "Handy: Telefon und Ansprechpartner übernommen", k1)
        # Einstieg über die Klärungsliste: beide wählen
        p2.evaluate("async () => { await (await import('./js/speicher.js')).abgleich(); }")
        pg.evaluate("async () => { await (await import('./js/speicher.js')).abgleich(); }"); pg.wait_for_timeout(500)
        pg.goto(U.host + "/#/vorgaenge/klaerung"); pg.click('[data-a="kundeZusammen"]')
        pg.click('dialog[open] .sw-treffer[value="k1"]'); pg.wait_for_selector('dialog[open] .sw-treffer[value="k4"]')
        L.pruefe(pg.locator('dialog[open] .sw-treffer[value="k1"], dialog[open] .sw-treffer[value="k2"], dialog[open] .sw-treffer[value="k3"]').count() == 0, "Klärungsliste: schon Zusammengeführte und der erste stehen nicht zur Wahl")
        pg.click('dialog[open] .sw-treffer[value="k4"]'); pg.wait_for_selector("#kz-passiert"); pg.click("dialog[open] footer [data-zu]")
        # Rechte: ohne volle Sicht kein Knopf
        ohne = pg.evaluate("""async () => { const { S } = await import('./js/speicher.js'), M = await import('./js/kundezusammen.js'); const b = S.benutzer, vorher = M.darfZusammen();
          S.benutzer = { ...b, rolle: 'Techniker' }; const t = M.darfZusammen(); S.benutzer = { ...b, rolle: 'Projektleiter', rechte: { kunden: ['k1'] } }; const e = M.darfZusammen(); S.benutzer = b; return [vorher, t, e]; }""")
        L.pruefe(ohne == [True, False, False], "Techniker und Projektleiter mit eingeschränkter Sicht dürfen nicht zusammenführen", ohne)
        L.pruefe(not pg.fehler and not p2.fehler, "keine Fehler auf den Seiten", pg.fehler + p2.fehler)
        b2.close(); b.close()
finally:
    U.ende()
L.ende()
