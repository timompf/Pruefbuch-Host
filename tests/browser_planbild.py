"""Browsertest „Nummern aus dem Bild lesen“ (29.12.2026): erfundener Plan als Bild und als gescannte PDF. Lautsprecher werden zum Verzeichnis der SAA, Melder zur BMA.
Aufruf: python tests/browser_planbild.py"""
import os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, sync_playwright, expect, HIER
from helfer.plan_pdf import scan_pdf

L = Lauf("Nummern aus dem Bild lesen")
SAA = {"id": "s1", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "SAA", "bez": "SAA Halle", "anr": "4712", "geraete": {"ssaalinien": [{"id": "l1", "saa-lnr": "3A", "saa-lber": "Verkauf"}]}}}
U = aufbauen(weitere=(SAA,))
PNG = open(os.path.join(HIER, "beispieldaten", "plan_schilder.png"), "rb").read()
BILD = os.environ.get("BILDER")
D = "dialog[open] "
MELDER = ["1/1", "1/2", "1/3", "12/7", "12/8", "3/1", "3/2", "3/3", "5/14"]
foto = lambda pg, n: BILD and pg.screenshot(path="%s/%s.png" % (BILD, n))
melder = lambda pg: sorted("%s/%s" % (g["mg"], m["nr"]) for g in hol(pg, "a1")["gruppen"] for m in g["melder"])
linien = lambda pg: {l["saa-lnr"]: l for l in hol(pg, "s1")["geraete"]["ssaalinien"]}


def hochladen(pg, name, mime, inhalt):
    pg.goto(U.host + "/#/anlage/a1/plaene"); pg.click('[data-a="plNeu"]'); pg.fill(D + "#pl-name", name)
    pg.set_input_files(D + "#pl-datei", {"name": "plan." + mime.split("/")[1], "mimeType": mime, "buffer": inhalt}); ok(pg)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        hochladen(pg, "Halle EG", "image/png", PNG)
        pg.wait_for_selector(D + "#pb-balken"); L.gut("nach dem Hochladen wird das Bild gelesen, mit Fortschritt")
        pg.wait_for_selector(D + ".pe-gruppen li[data-kreis]", timeout=120000); L.gut("Vorschlag für das Lautsprecherverzeichnis")
        L.pruefe([x.get_attribute("data-kreis") for x in pg.locator(D + "li[data-kreis]").all()] == ["3A", "3B", "4A", "4B"], "Linien 3A, 3B, 4A und 4B erkannt")
        L.pruefe(pg.input_value(D + "#lp-etage") == "EG", "Etage aus dem Namen des Plans vorbelegt"); foto(pg, "lautsprecher-erkennen")
        expect(pg.locator(D + 'li[data-kreis="3A"]')).to_contain_text("ergänzen"); expect(pg.locator(D + 'li[data-kreis="4A"]')).to_contain_text("neue Linie")
        pg.select_option(D + 'li[data-kreis="3A"] select', "Decke"); L.pruefe("ls" not in linien(pg)["3A"], "vor dem Übernehmen ist nichts gespeichert"); ok(pg)
        pg.wait_for_selector(D + "#pe-stil"); L.gut("danach der Vorschlag für die Melder")
        X = linien(pg); L.pruefe(sorted(X) == ["3A", "3B", "4A", "4B"] and X["3A"]["saa-lber"] == "Verkauf" and X["3A"]["saa-lanz"] == "2", "Linien ergänzt, Vorhandenes bleibt", X)
        L.pruefe(X["3A"]["ls"][0] == {"nr": 1, "etage": "EG", "typ": "Decke", "zu": "3B/1"}, "Lautsprecher mit Etage, Bauform und zweitem Kreis", X["3A"]["ls"])
        foto(pg, "melder-erkennen")
        for mg in ("3", "12", "5"):
            s = pg.locator(D + 'li[data-mg="%s"] select' % mg)
            if s.count() and not s.input_value(): s.select_option("ORM")
        if pg.locator(D + "#pe-unsichertyp").count(): pg.locator(D + "#pe-unsichertyp select").select_option("ORM")
        for c in pg.locator(D + "[data-un]").all(): c.check()
        ok(pg); warte(pg, "location.hash.startsWith('#/plan/')")
        L.pruefe(set(melder(pg)) >= set(MELDER) - {"5/14"} and set(melder(pg)) <= set(MELDER), "Melder angelegt", melder(pg))
        M = liste(pg, "marker"); ls = [m for m in M if m["art"] == "lautsprecher"]
        L.pruefe(sorted(m["ref"] for m in ls) == ["3A/1", "3A/2", "3B/1", "3B/2", "4A/1", "4A/2", "4B/1", "4B/2"] and all(m["anlage"] == "s1" for m in ls), "Marker der Lautsprecher gehören zur SAA", ls)
        pg.wait_for_selector(".marker.ebene-lautsprecher"); foto(pg, "plan")
        # Marker eines Lautsprechers ansehen: Nummer änderbar, zweiter Kreis genannt
        mid = [m for m in ls if m["ref"] == "3A/1"][0]["id"]; pg.evaluate("async id => { (await import('./js/planeditor.js')).markerOeffnen(id); }", mid)
        expect(pg.locator(D + "dl.daten")).to_contain_text("3B/1"); pg.fill(D + '[data-k="nr"]', "2"); pg.click(D + "button[value=ok]"); expect(pg.locator(D + ".fehler")).to_contain_text("3A/2 liegt schon ein Marker"); pg.click(D + "footer [data-zu]"); L.gut("Marker: zweiter Kreis steht dabei, belegte Nummer wird abgelehnt")
        # zweiter Lauf: alles schon da
        pg.click('[data-a="lpErkennen"]'); expect(pg.locator(D + "#pe-inhalt")).to_contain_text("Alle 8 Lautsprecher liegen schon auf dem Plan"); pg.click(D + "footer [data-zu]")
        L.pruefe(len(liste(pg, "marker")) == len(M), "zweiter Lauf legt nichts doppelt an")
        if shutil.which("gs"):   # gescannte PDF: der Server zeichnet die Seite fein genug
            hochladen(pg, "Scan OG", "application/pdf", scan_pdf(PNG))
            pg.wait_for_selector(D + "li[data-kreis]", timeout=120000)
            L.pruefe(pg.locator(D + "li[data-kreis]").count() == 4, "gescannte PDF: dieselben Linien"); pg.click(D + "footer [data-zu]")
            pg.wait_for_selector(D + "#pe-stil"); pg.click(D + "footer [data-zu]"); pg.wait_for_selector("dialog[open]", state="detached")
            pl = [x for x in liste(pg, "plan") if x["name"] == "Scan OG"][0]
            g = pg.evaluate("async id => { const i = new Image(); i.src = await (await import('./js/speicher.js')).dateiUrl(id); await i.decode(); return i.naturalWidth; }", pl["seiten"][0])
            L.pruefe(g > 3000, "Seitenbild der gescannten PDF in feiner Auflösung", g)
        # nicht sicher Gelesenes: Bildausschnitt, Berichtigen hakt an, nur Angehaktes kommt ins Verzeichnis
        pid = liste(pg, "plan")[0]["id"]; r = {"r": 0.67, "t": [["K 8A/1", 0.09, 0.115, 0.0096, "gruen", 0.95], ["K 8A/7", 0.225, 0.74, 0.0096, "gruen", 0.4], ["K 8A/9", 0.75833, 0.613, 0.0096, "gruen", 0.3]]}
        pg.goto(U.host + "/#/plan/" + pid); pg.wait_for_selector('[data-a="lpErkennen"]'); speichere(pg, "plan", pid, {"texteBild": [r]}); pg.click('[data-a="lpErkennen"]')
        warte(pg, "[...document.querySelectorAll('dialog[open] .pe-bilder canvas')].length === 2 && [...document.querySelectorAll('dialog[open] .pe-bilder canvas')].every(c => c.getContext('2d').getImageData(0, 0, 200, 80).data.some((v, i) => i % 4 === 0 && v < 200))")
        L.gut("unsichere Nummern stehen mit Bildausschnitt"); foto(pg, "unsicher"); un = pg.locator(D + "[data-un]"); L.pruefe(not un.nth(0).is_checked() and not un.nth(1).is_checked(), "Unsicheres ist nicht vorausgewählt")
        pg.locator(D + "[data-unref]").nth(0).fill("8A/2"); L.pruefe(un.nth(0).is_checked(), "Berichtigen hakt an"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe([x["nr"] for x in linien(pg)["8A"]["ls"]] == [1, 2], "Sicheres und Berichtigtes übernommen, der Rest nicht", linien(pg).get("8A"))
        # Seite während des Lesens gewechselt (Zurück-Taste): Fenster zu, nichts läuft im Hintergrund weiter
        pg.goto(U.host + "/#/anlage/a1/plaene"); pg.evaluate("() => { window._W = window.Worker; window.Worker = class { postMessage() {} terminate() { window._beendet = true; } }; }")   # liest nie zu Ende
        hochladen(pg, "Wird verlassen", "image/png", PNG); pg.wait_for_selector(D + "#pb-balken"); pg.evaluate("location.hash = '#/anlage/a1'")
        try: pg.wait_for_selector("dialog[open]", state="detached", timeout=5000); zu = True
        except Exception: zu = False; pg.click(D + "footer [data-zu]")
        L.pruefe(zu and pg.evaluate("location.hash") == "#/anlage/a1", "Seitenwechsel schließt „Plan wird gelesen“ und bricht das Lesen ab")
        pg.evaluate("() => { window.Worker = window._W; }")
        # ohne Haken wird nicht gelesen
        pg.goto(U.host + "/#/anlage/s1/plaene"); pg.click('[data-a="plNeu"]'); pg.fill(D + "#pl-name", "Nur ablegen"); pg.set_input_files(D + "#pl-datei", {"name": "x.png", "mimeType": "image/png", "buffer": PNG}); pg.uncheck(D + "#pl-lesen"); ok(pg)
        pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "document.querySelectorAll('.planliste a').length >= 2"); L.gut("ohne Haken nur hochgeladen")
        pid = [x for x in liste(pg, "plan") if x["name"] == "Nur ablegen"][0]["id"]
        pg.goto(U.host + "/#/plan/" + pid); pg.wait_for_selector('[data-a="lpErkennen"]'); L.pruefe(pg.locator('[data-a="plErkennen"]').count() == 0, "am Plan der SAA nur „Lautsprecher erkennen“")
        # von Hand gesetzter Lautsprecher kommt ins Verzeichnis
        speichere(pg, "plan", pid, {"eb_lsx": {"name": "Lautsprecher", "art": "lautsprecher", "farbe": "#00796b"}}); pg.wait_for_selector("#pl-ebene option[value=lsx]", state="attached"); pg.select_option("#pl-ebene", "lsx")
        pg.click('[data-a="plSetzen"]'); pg.locator("#pl-svg").click(position={"x": 200, "y": 200}); pg.fill(D + '[data-k="linie"]', "7a"); pg.fill(D + '[data-k="nr"]', "3"); foto(pg, "marker-setzen"); ok(pg)
        pg.wait_for_selector("dialog[open]", state="detached"); L.pruefe([x["nr"] for x in linien(pg)["7A"]["ls"]] == [3], "von Hand gesetzter Lautsprecher steht im Verzeichnis", linien(pg).get("7A"))
        # laufender Vorgang hat die Linie geändert: ein weiterer Lautsprecher aus dem Plan geht beim Abschluss nicht verloren
        l7 = linien(pg)["7A"]; speichere(pg, "pruefung", "p7", {"anlage": "s1", "art": "Inbetriebnahme", "status": "laufend", "datum": "2026-12-29", "wer": "Ada Admin", "el_sssaalinien_" + l7["id"]: {**l7, "saa-lber": "Keller", "ersetzt": True}, "el_sssaalinien_neu9": {"id": "neu9", "saa-lnr": "Linie 4A", "saa-lver": "V4"}})
        pg.locator("#pl-svg").click(position={"x": 260, "y": 260}); pg.fill(D + '[data-k="linie"]', "7A"); pg.fill(D + '[data-k="nr"]', "4"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        # Nummer am Marker berichtigt: auch die neue steht im Verzeichnis
        mid = [m for m in liste(pg, "marker") if m["ref"] == "7A/4"][0]["id"]; pg.evaluate("async id => { (await import('./js/planeditor.js')).markerOeffnen(id); }", mid)
        pg.fill(D + '[data-k="nr"]', "5"); pg.click(D + "button[value=ok]"); pg.wait_for_selector("dialog[open]", state="detached")
        X = pg.evaluate("async () => { const s = await import('./js/speicher.js'), i = await import('./js/ibnanlage.js'); return i.listenUebernahme(s.hol('p7'), s.hol('s1')).geraete.ssaalinien; }"); K7 = [x for x in X if x["saa-lnr"] == "7A"]; K4 = [x for x in X if x["saa-lnr"].endswith("4A")]
        L.pruefe(len(K7) == 1 and [x["nr"] for x in K7[0]["ls"]] == [3, 4, 5] and K7[0]["saa-lber"] == "Keller", "Abschluss des Vorgangs behält Lautsprecher aus dem Plan", K7)
        L.pruefe(len(K4) == 1 and K4[0]["saa-lver"] == "V4" and len(K4[0]["ls"]) == 2, "Linie aus dem Vorgang wird mit der vorhandenen zusammengeführt", K4)
        pg.set_viewport_size({"width": 390, "height": 800}); pg.click('[data-a="lpErkennen"]'); pg.wait_for_selector(D + '[name="pb-q"]'); ok(pg); pg.wait_for_selector(D + "#pe-inhalt li, " + D + "#pe-inhalt .leer", timeout=120000)
        L.pruefe(pg.evaluate("(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1; })()"), "Handy: Dialog läuft nicht über den Rand"); foto(pg, "lautsprecher-handy")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler); b.close()
finally:
    U.ende()
L.ende()
