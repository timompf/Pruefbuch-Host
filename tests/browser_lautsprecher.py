"""Browsertest Lautsprecherverzeichnis (29.12.2026): einlesen (Zellen, Word), bearbeiten, als Word ausgeben, Blockschaltbild; an der Anlage und im Entwurf eines Vorgangs.
Aufruf: python tests/browser_lautsprecher.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, sync_playwright, expect, FREI_JS

L = Lauf("Lautsprecherverzeichnis")
SAA = {"id": "s1", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "SAA", "bez": "SAA Halle", "anr": "4712", "geraeteliste": [{"id": "z1", "kat": "zentrale", "unterart": "Zentrale", "bez": "SAZ", "hersteller": "Muster", "typ": "SAZ 1", "znr": "1"}]}}
U = aufbauen(weitere=(SAA,))
BILD = os.environ.get("BILDER"); D = "dialog[open] "
foto = lambda pg, n: BILD and pg.screenshot(path="%s/%s.png" % (BILD, n), full_page=True)
linien = lambda pg: {l["saa-lnr"]: l for l in (hol(pg, "s1").get("geraete") or {}).get("ssaalinien", [])}
KOPF = "Linien-nummer\tAnzahl\tA/B\tTyp\tEtage\tLautsprecher-Ort\tVerstärker\n"
ZELLEN = KOPF + "1A\t3\tA\tDecke\tEG\tVerkauf\tV1.1\n1B\t3\tB\tDecke\tEG\tVerkauf\tV1.2\n2A\t4\tA\tWand\tOG\tLager\tV2.1\n"
EINZELN = KOPF + "1A/1\t1\tauch 1B/1\tDecke\tEG\tKasse\tV1.1\n1A/2\t1\t\tDecke\tEG\tEingang\tV1.1\n"
einf = lambda pg, t: (pg.click('[data-a="lvEinlesen"]'), pg.fill(D + "#lv-text", t))
zu = lambda pg: pg.wait_for_selector("dialog[open]", state="detached")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/s1/technik/s%3Assaalinien"); pg.wait_for_selector("#lv-summe, .leer"); L.pruefe(pg.locator('[data-a="lvEinlesen"]').count() == 0, "ohne Vorgang nur Ansicht")
        pg.evaluate(FREI_JS, "s1"); pg.wait_for_selector('[data-a="lvEinlesen"]')
        L.pruefe(pg.locator('[data-a="lvWord"], [data-a="lvBild"]').count() == 0, "ohne Linien keine Knöpfe für Word und Blockschaltbild"); foto(pg, "leer")
        einf(pg, "nur Text ohne Tabelle"); expect(pg.locator(D + "#lv-vorschau .fehler")).to_contain_text("Keine Lautsprecherlinien gefunden"); L.gut("falscher Inhalt: Meldung sagt, was nötig ist")
        pg.fill(D + "#lv-text", ZELLEN); expect(pg.locator(D + "#lv-ergebnis")).to_contain_text("3 Linien gelesen: 3 neu"); foto(pg, "einlesen"); ok(pg); zu(pg)
        X = linien(pg); L.pruefe(sorted(X) == ["1A", "1B", "2A"] and X["1A"]["saa-lanz"] == "3" and X["2A"]["saa-lver"] == "V2.1" and X["2A"]["saa-letage"] == "OG", "Linien mit Anzahl, Etage, Verstärker", X)
        expect(pg.locator("#lv-summe")).to_contain_text("3 Linien · 10 Lautsprecher")
        einf(pg, ZELLEN); expect(pg.locator(D + "#lv-ergebnis")).to_contain_text("0 neu, 0 ergänzt, 3 unverändert"); ok(pg); zu(pg); L.pruefe(linien(pg) == X, "zweimal eingelesen ändert nichts")
        einf(pg, EINZELN); expect(pg.locator(D + "#lv-ergebnis")).to_contain_text("0 neu, 1 ergänzt"); ok(pg); zu(pg)
        A1 = linien(pg)["1A"]; L.pruefe([x["nr"] for x in A1["ls"]] == [1, 2] and A1["ls"][0]["ort"] == "Kasse" and A1["ls"][0]["zu"] == "1B/1" and A1["saa-lber"] == "Verkauf", "einzelne Lautsprecher ergänzt", A1)
        # Linie bearbeiten
        pg.click('.sl-zeile[data-id="%s"] [data-a="geraetBearb"]' % A1["id"]); R = pg.locator(D + "#mz-zeilen tr"); L.pruefe(R.count() == 3 and R.nth(2).locator('[data-f="nr"]').input_value() == "3", "freie Zeile mit der nächsten Nummer")
        R.nth(2).locator('[data-f="ort"]').fill("Büro"); R.nth(1).locator('[data-f="nr"]').fill("1"); ok(pg); expect(pg.locator(D + ".fehler")).to_contain_text("1A/1 ist doppelt"); L.gut("doppelte Nummer wird abgelehnt")
        R.nth(1).locator('[data-f="nr"]').fill("2"); foto(pg, "linie"); ok(pg); zu(pg); A1 = linien(pg)["1A"]
        L.pruefe([(x["nr"], x.get("ort")) for x in A1["ls"]] == [(1, "Kasse"), (2, "Eingang"), (3, "Büro")] and A1["saa-lanz"] == "3", "Änderung gespeichert", A1)
        pg.click('.sl-zeile[data-id="%s"] [data-a="slAuf"]' % A1["id"]); expect(pg.locator('.sl-zeile[data-id="%s"] .lv-tabelle tbody tr' % A1["id"])).to_have_count(3); foto(pg, "liste")
        # Word ausgeben und wieder einlesen
        pg.click('[data-a="lvWord"]'); pg.check(D + 'input[value="einzeln"]')
        with pg.expect_download() as dl: ok(pg)
        datei = dl.value.path(); L.pruefe(dl.value.suggested_filename.startswith("Lautsprecherverzeichnis"), "Word-Datei", dl.value.suggested_filename); inhalt = open(datei, "rb").read()
        if BILD: open(BILD + "/verzeichnis.docx", "wb").write(inhalt)
        vorher = linien(pg); speichere(pg, "anlage", "s1", {"geraete": {"ssaalinien": []}}); pg.wait_for_selector('[data-a="lvWord"]', state="detached")
        pg.click('[data-a="lvEinlesen"]'); pg.set_input_files(D + "#lv-datei", {"name": "Verzeichnis.docx", "mimeType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "buffer": inhalt})
        expect(pg.locator(D + "#lv-ergebnis")).to_contain_text("3 Linien gelesen"); ok(pg); zu(pg); X = linien(pg)
        L.pruefe([x.get("ort") for x in X["1A"]["ls"]] == ["Kasse", "Eingang", "Büro"] and X["1A"]["ls"][0]["zu"] == "1B/1" and X["2A"]["saa-lanz"] == "4", "Word-Ausgabe lässt sich wieder einlesen", X)
        # Blockschaltbild
        pg.click('[data-a="lvBild"]'); warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#bsb-svg"); foto(pg, "blockschaltbild")
        T = pg.evaluate("document.querySelector('#bsb-svg').textContent"); L.pruefe("Linie 1A" in T and "Linie 2A" in T, "Blockschaltbild mit den Linien", T[:300]); did = pg.evaluate("location.hash")
        n = len(liste(pg, "dokument")); speichere(pg, "anlage", "s1", {"geraete": {"ssaalinien": [*X.values(), {"id": "neu", "saa-lnr": "3A", "saa-lanz": "2"}]}}); pg.click('[data-a="bsbRingeNeu"]')
        if pg.locator(D + "button[value=ok]").count(): ok(pg)
        warte(pg, "document.querySelector('#bsb-svg')?.textContent.includes('Linie 3A')"); L.gut("„Linien neu einlesen“ übernimmt die neue Linie")
        pg.click('[data-a="bsbLinien"]'); pg.wait_for_selector('[data-a="lvEinlesen"]'); L.gut("Blockschaltbild führt zum Lautsprecherverzeichnis")
        pg.click('[data-a="lvBild"]'); warte(pg, "location.hash.startsWith('#/dokument/')"); L.pruefe(len(liste(pg, "dokument")) == n, "begonnenes Blockschaltbild wird wieder geöffnet")
        # im Entwurf einer Anlagenänderung bzw. Inbetriebnahme: Bestand bleibt bis zum Abschluss
        speichere(pg, "pruefung", "p1", {"anlage": "s1", "art": "Inbetriebnahme", "status": "laufend", "datum": "2026-12-29", "wer": "Ada Admin"}); pg.goto(U.host + "/#/ibn/p1/anlage")
        pg.wait_for_selector('#ia-reiter [data-r="sssaalinien"]', state="attached"); pg.evaluate("async () => { (await import('./js/ibnanlage.js')).iaReiterSetzen('sssaalinien'); (await import('./js/kern.js')).UI.neuZeichnen(); }")
        vorher = linien(pg); einf(pg, KOPF + "3A\t2\tA\tDecke\tUG\tKeller\tV3\n9A\t1\tA\tDecke\tUG\tGarage\tV9\n"); expect(pg.locator(D + "#lv-ergebnis")).to_contain_text("1 neu, 1 ergänzt"); ok(pg); zu(pg)
        P = hol(pg, "p1"); F_ = {k: v for k, v in P.items() if k.startswith("el_sssaalinien_") and v}
        L.pruefe(linien(pg) == vorher and len(F_) == 2 and F_["el_sssaalinien_neu"].get("ersetzt") and F_["el_sssaalinien_neu"]["saa-lber"] == "Keller", "Einlesen geht in den Entwurf, die Anlage bleibt", F_); foto(pg, "entwurf")
        pg.set_viewport_size({"width": 390, "height": 800}); pg.goto(U.host + "/#/anlage/s1/technik/s%3Assaalinien"); pg.click('.sl-zeile[data-id="%s"] [data-a="geraetBearb"]' % X["1A"]["id"]); pg.wait_for_selector(D + "#mz-zeilen")
        L.pruefe(pg.evaluate("(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1; })()"), "Handy: Dialog läuft nicht über den Rand"); foto(pg, "linie-handy")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler); b.close()
finally:
    U.ende()
L.ende()
