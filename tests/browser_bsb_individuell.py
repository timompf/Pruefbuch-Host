"""Browsertest 22.12.2026: Blockschaltbild individuell – Vorauswahl nur aus erfassten Geräten, Zentralentyp nach Anlage (BMA, EMA), andere Zentralen des
Objekts als kleiner Block oder große Zentrale, Schriftfeld unten rechts im Editor änderbar. Aufruf: python tests/browser_bsb_individuell.py [Ordner für Bilder]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, sync_playwright, warte

BILD = sys.argv[1] if len(sys.argv) > 1 else ""
L = Lauf("Blockschaltbild individuell")
U = aufbauen({"geraeteliste": [{"id": "g1", "kat": "fwp", "unterart": "FSD", "bez": "Schlüsseldepot", "anz": "1"}]},
             [{"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "EMA", "bez": "EMA Büro", "hersteller": "Muster", "modell": "X1"}}])
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1400)
        did = lambda: pg.evaluate("location.hash.split('/')[2].split('?')[0]")
        bild = lambda: hol(pg, did())["bild"]
        svg = lambda: pg.locator("#bsb-svg").inner_html()
        zu = lambda: (warte(pg, "!document.querySelector('dialog[open]')"), pg.wait_for_timeout(300))
        foto = lambda n: BILD and pg.screenshot(path=os.path.join(BILD, n + ".png"))

        def erzeugen(aid, art="zentrale"):
            pg.goto(U.host + "/#/anlage/%s/dokumente" % aid); pg.wait_for_selector("#dk-bsb"); pg.click('#dk-bsb [data-art="%s"]' % art)

        # BMA: nur FSD erfasst
        erzeugen("a1"); pg.wait_for_selector("dialog[open] #bo-fibs"); foto("erzeugen-bma")
        an = pg.eval_on_selector_all("dialog[open] input[type=checkbox]:checked", "L => L.map(x => x.id)")
        L.pruefe(pg.input_value("dialog[open] #bo-fibs") == "keine" and an == ["bo-FSD", "bo-uv"], "BMA: vorausgewählt nur das erfasste FSD und die Zuleitung (Netzteil erfasst)", an)
        W = pg.locator("dialog[open] select[id^=bo-w_]")
        L.pruefe(W.count() == 1 and W.first.input_value() == "nicht" and "EMA Büro" in pg.inner_text("dialog[open]"), "EMA am selben Objekt angeboten, nicht vorausgewählt")
        W.first.select_option("klein"); ok(pg); pg.wait_for_selector("#bsb-svg svg")
        B1 = bild(); e = [k for k in B1["knoten"] if k.get("zart") == "EMA"]
        L.pruefe({k["id"] for k in B1["knoten"] if not k.get("ring")} - {e[0]["id"]} == {"BMZ", "NETZ", "FSD"} and e[0]["rolle"] == "standard" and ">EMZ<" in svg(), "Bild: BMZ, Zuleitung, FSD und die EMZ als kleiner Block", B1["knoten"])
        # kleiner Block ↔ große Zentrale
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % e[0]["id"]).dispatch_event("click"); pg.click('dialog[open] button[value="gross"]'); zu()
        L.pruefe(pg.locator("#bsb-svg .zentrale").count() == 2 and "Einbruchmeldeanlage" in svg(), "als große Zentrale links"); foto("editor-bma")
        pg.locator('#bsb-svg .zentrale[data-id="%s"]' % e[0]["id"]).first.dispatch_event("click"); pg.click('dialog[open] button[value="klein"]'); zu()
        L.pruefe(pg.locator("#bsb-svg .zentrale").count() == 1, "wieder als kleiner Block")
        # Schalter Zuleitung
        pg.click('[data-a="bsbOption"][data-o="uv"]'); pg.wait_for_timeout(300)
        L.pruefe(not any(k["id"] == "NETZ" for k in bild()["knoten"]) and pg.get_attribute('[data-o="uv"]', "aria-pressed") == "false", "Zuleitung 230 V im Editor abschaltbar")
        # Schriftfeld: Feld antippen → Dialog mit diesem Feld
        pg.locator('#bsb-svg .sf-feld[data-feld="kunde"]').first.click(); pg.wait_for_selector("dialog[open] #sf-kunde"); pg.wait_for_timeout(150)
        L.pruefe(pg.evaluate("document.activeElement.id") == "sf-kunde" and "Musterbau GmbH" in pg.input_value("#sf-kunde"), "Schriftfeld antippen: Dialog mit Vorgabe, angetipptes Feld gewählt", pg.input_value("#sf-kunde")); foto("schriftfeld")
        pg.fill("#sf-kunde", "Hausverwaltung Beispiel"); pg.fill("#sf-aendName", "Tom"); pg.fill("#sf-kundenNr", ""); ok(pg); zu()
        d = hol(pg, did())
        L.pruefe(d["bild"]["schrift"] == {"kunde": "Hausverwaltung Beispiel", "aendName": "Tom", "kundenNr": ""} and "Hausverwaltung Beispiel" in svg() and "Hausverwaltung Beispiel" in d["bloecke"][0]["svg"], "geändert im Editor und im Druck", d["bild"].get("schrift"))
        L.pruefe(hol(pg, "k1")["name"] == "Musterbau GmbH", "Kunde selbst unverändert")
        pg.click('[data-a="bsbSchrift"]'); pg.click('dialog[open] button[value="std"]'); zu()
        L.pruefe("schrift" not in bild() and "Musterbau GmbH" in svg(), "Zurücksetzen stellt die Vorgabe wieder her")
        # EMA: keine Feuerwehrperipherie
        erzeugen("a2"); pg.wait_for_selector("dialog[open] #bo-UE"); foto("erzeugen-ema")
        L.pruefe(pg.locator("dialog[open] #bo-fibs, dialog[open] #bo-FSD").count() == 0 and pg.locator("dialog[open] input:checked").count() == 0, "EMA: keine Feuerwehrperipherie angeboten, nichts vorausgewählt")
        ok(pg); pg.wait_for_selector("#bsb-svg svg"); s = pg.locator("#bsb-svg").text_content()
        L.pruefe([k.get("zart") for k in bild()["knoten"]] == ["EMA"] and "EMZ 1" in s and "BMZ" not in s and "Brandmelde" not in s and pg.locator("#bsb-hinweise").count() == 0, "EMA: nur die Einbruchmelderzentrale, kein Hinweis zur Feuerwehrperipherie", s[:300])
        # ＋ Zentrale: BMA aus dem Objekt übernehmen
        pg.click('[data-a="bsbZentrale"]'); pg.wait_for_selector("dialog[open] #bzn-quelle"); L.pruefe(pg.input_value("#bzn-zart") == "EMA" and not pg.is_visible("#bzn-an"), "＋ Zentrale: Art wie die Anlage; Anschluss nur beim kleinen Block")
        pg.select_option("#bzn-zart", "RWA"); L.pruefe(pg.input_value("#bzn-name") == "RWA-Zentrale", "andere Art: Name zieht mit", pg.input_value("#bzn-name"))
        pg.select_option("#bzn-quelle", index=[i for i, x in enumerate(pg.locator("#bzn-quelle option").all_inner_texts()) if "Hekatron" in x][0])
        pg.select_option("#bzn-als", "klein"); L.pruefe(pg.is_visible("#bzn-an") and pg.input_value("#bzn-zart") == "BMA" and pg.input_value("#bzn-name") == "Hekatron Integral", "aus dem Objekt übernommen"); foto("zentrale-hinzufuegen")
        ok(pg); zu(); L.pruefe([(k["rolle"], k.get("zart")) for k in bild()["knoten"]] == [("zentrale", "EMA"), ("standard", "BMA")], "BMZ als kleiner Block an der EMZ", bild()["knoten"]); foto("editor-ema")
        # Netzwerk und Bedienteile nur aus Erfasstem
        erzeugen("a2", "netzwerk"); pg.wait_for_selector("#bsb-svg svg"); L.pruefe([k["id"] for k in bild()["knoten"]] == ["z1"], "Netzwerk: nur die Zentrale der Anlage", bild()["knoten"])
        erzeugen("a2", "bedienteile"); pg.wait_for_selector("#bsb-svg svg"); L.pruefe([k["id"] for k in bild()["knoten"]] == ["BMZ"], "Bedienteile: kein FAT/FBF ohne Erfassung", bild()["knoten"])
        # Handy
        pg.set_viewport_size({"width": 390, "height": 800}); erzeugen("a1"); pg.wait_for_selector("dialog[open] #bo-fibs"); pg.wait_for_timeout(200); foto("erzeugen-handy")
        L.pruefe(pg.evaluate("(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1; })()"), "Dialog am Handy ohne Überlauf")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
