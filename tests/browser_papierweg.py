"""Browsertest – Einsatz abschließen mit Nachweis auf Papier (Vorgabe 18.12.2026: Nachweise auf Papier und wahlweise im Programm).
Aufruf: python tests/browser_papierweg.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, warte

L = Lauf("Einsatz abschließen ohne Unterschrift am Gerät")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
ES = lambda rid, art, x=None: E(rid, "einsatz", dict({"anlage": "a1", "auftrag": "auP", "art": art, "titel": art, "datum": "2026-12-10", "status": "offen", "techniker": "Ada Admin", "arbeiten": "Netzteil getauscht"}, **(x or {})))
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle"}, weitere=(
    E("auP", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-700", "titel": "Papierweg", "datum": "2026-12-01", "status": "Beauftragt", "positionen": []}),
    ES("eP0", "instandsetzung"), ES("eP1", "instandsetzung"), ES("eP2", "uebergabe"), ES("eP3", "instandsetzung"), ES("eP4", "instandsetzung")))
OK = "() => document.querySelector('dialog[open] button[value=ok]')?.click()"
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---------- ohne jede Angabe: verweigert, Liste am Knopf, bleibt stehen
        pg.goto(U.host + "/#/auftrag/auP/phase-eP0/bericht"); pg.wait_for_selector('[data-a="esAbschluss"]'); pg.click('[data-a="esAbschluss"]'); pg.wait_for_selector("#es-fehlt li")
        L.pruefe(hol(pg, "eP0")["status"] == "offen" and "Unterschrift des Technikers" in pg.inner_text("#es-fehlt") and pg.locator(".toast").count() == 0, "ohne Angabe: Abschluss verweigert, fehlende Punkte als Liste am Knopf, kein Toast", pg.inner_text("#es-fehlt"))
        pg.evaluate("async () => { (await import('./js/kern.js')).UI.neuZeichnen(); }"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("#es-fehlt li").count() >= 1, "die Liste bleibt nach dem Neuzeichnen stehen")
        L.pruefe(pg.locator('[data-c="esPapier"][data-f="us_spaeter_techniker"]').count() == 0 and pg.locator('[data-c="esPapier"][data-f="us_spaeter_kunde"]').count() == 1, "„unterschreibt später“ gibt es nur beim Betreiber")
        # ---------- Instandsetzung: Techniker auf Papier
        pg.goto(U.host + "/#/auftrag/auP/phase-eP1/bericht"); pg.wait_for_selector('[data-c="esPapier"][data-f="us_papier_techniker"]')
        pg.check('[data-c="esPapier"][data-f="us_papier_techniker"]'); pg.wait_for_timeout(300)
        pg.click('[data-a="esAbschluss"]'); pg.wait_for_selector("dialog[open]"); pg.evaluate(OK); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
        e = hol(pg, "eP1")
        L.pruefe(e["status"] == "abgeschlossen" and e.get("us_papier_techniker", {}).get("von") == "Ada Admin", "Haken „auf Papier unterschrieben“ → Abschließen gelingt", [e["status"], e.get("us_papier_techniker")])
        L.pruefe("Unterschrift auf Papier" in e.get("protokoll", "") and 'class="leer"' in e.get("protokoll", ""), "Ausdruck: „Unterschrift auf Papier“ und eine leere Zeile")
        # ---------- Übergabe: Techniker Papier, Betreiber später → Prüfliste des Auftrags
        pg.goto(U.host + "/#/auftrag/auP/phase-eP2/bericht"); pg.wait_for_selector('[data-c="esPapier"][data-f="us_spaeter_kunde"]')
        pg.check('[data-c="esPapier"][data-f="us_papier_techniker"]'); pg.wait_for_timeout(200); pg.check('[data-c="esPapier"][data-f="us_spaeter_kunde"]'); pg.wait_for_timeout(300)
        pg.click('[data-a="esAbschluss"]'); pg.wait_for_selector("dialog[open]"); pg.evaluate(OK); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
        L.pruefe(hol(pg, "eP2")["status"] == "abgeschlossen" and hol(pg, "eP2").get("us_spaeter_kunde"), "Übergabe: Betreiber „später“ → gelingt", hol(pg, "eP2").get("status"))
        pg.goto(U.host + "/#/auftrag/auP/schritt-abschluss"); pg.wait_for_selector("#ab-liste")
        L.pruefe("Unterschrift offen: Betreiber" in pg.inner_text("#ab-liste"), "Prüfliste des Auftrags zeigt „Unterschrift offen: Betreiber …“", pg.inner_text("#ab-liste"))
        # ---------- Vorgabe „Papier“ belegt die Haken vor
        pg.evaluate("async () => { const F = await import('./js/fach.js'), m = await import('./js/speicher.js'); m.speichere('einstellung', 'vorgaben', { nachweis: 'papier' }); }"); pg.wait_for_timeout(300)
        pg.goto(U.host + "/#/auftrag/auP/phase-eP3/bericht"); pg.wait_for_selector('[data-c="esPapier"][data-f="us_papier_techniker"]')
        L.pruefe(pg.is_checked('[data-c="esPapier"][data-f="us_papier_techniker"]') and pg.is_checked('[data-c="esPapier"][data-f="us_papier_kunde"]'), "Vorgabe „Nachweise üblicherweise auf Papier“ belegt die Haken vor")
        pg.click('[data-a="esAbschluss"]'); pg.wait_for_selector("dialog[open]"); pg.evaluate(OK); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
        L.pruefe(hol(pg, "eP3")["status"] == "abgeschlossen" and hol(pg, "eP3").get("us_papier_techniker"), "…und der Abschluss schreibt sie fest", hol(pg, "eP3").get("us_papier_techniker"))
        # ---------- Foto des Zettels, Vorgabe in den Einstellungen
        pg.goto(U.host + "/#/auftrag/auP/phase-eP4/bericht"); pg.wait_for_selector("#es-zettel")
        L.pruefe(pg.locator('#es-zettel input[type=file]').count() == 1, "Foto des unterschriebenen Zettels lässt sich anhängen")
        with pg.expect_file_chooser() as fc:
            pg.click("#es-zettel label")
        fc.value.set_files({"name": "zettel.jpg", "mimeType": "image/jpeg", "buffer": b"\xff\xd8\xff\xe0" + b"0" * 200}); pg.wait_for_timeout(1200)
        dl = pg.evaluate("async () => (await (await import('./js/speicher.js')).dateienListe(null, 'vorgang:eP4')).liste.map(f => [f.name, f.kat])")
        L.pruefe(["zettel.jpg", "Unterschrift"] in dl, "Zettel liegt am Vorgang mit der Kategorie „Unterschrift“", dl)
        pg.goto(U.host + "/#/einstellungen/firma"); pg.wait_for_selector("#vg-nachweis")
        L.pruefe(pg.input_value("#vg-nachweis") == "papier", "Einstellungen › Firma & Dokumente: „Nachweise üblicherweise“", pg.input_value("#vg-nachweis"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
