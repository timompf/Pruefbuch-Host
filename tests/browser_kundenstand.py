"""Browsertest – Befunde Teil E vom 18.12.2026, Paket 3 (Stand am Kunden):
E8 Kennzahlen im Kopf der Kundenseite, offene Aufträge des Kunden, Mängel und Aufträge als Marken an jeder Anlage (auch auf der Objektseite) ·
E9 Telefon und E-Mail am Kunden, „Kunde löschen“ nicht mehr neben dem Hauptknopf.
Aufruf: python tests/browser_kundenstand.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, warte

L = Lauf("Stand am Kunden (Teil E, Paket 3)")
V = lambda kid, rolle, prot=True: {"kunde": kid, "rolle": rolle, "protokolle": prot}
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
AN = lambda o, k, bez, anr, **x: dict({"objekt": o, "kunde": k, "typ": "BMA", "bez": bez, "anr": anr, "vertrag": "Wartungsvertrag", "techniker": "Ada Admin",
                                       "hersteller": "Hekatron", "modell": "Integral", "intervall": 3, "start": 1, "soll": [True, True, True, True]}, **x)
MG = lambda mid, a, text, **x: E(mid, "mangel", dict({"anlage": a, "datum": "2026-11-10", "von": "Ada Admin", "text": text, "art": "Defekt", "status": "offen", "bezug": {"typ": "frei"}}, **x))
AU = lambda aid, a, nr, titel, **x: E(aid, "auftrag", dict({"anlage": a, "anlagen": [a], "nummer": nr, "titel": titel, "datum": "2026-12-01", "status": "offen"}, **x))
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "anr": "4711", "vertrag": "Wartungsvertrag", "techniker": "Ada Admin", "intervall": 3, "start": 1, "soll": [True, True, True, True]}, weitere=(
    E("k2", "kunde", {"name": "Stadtwerke Beispielstadt", "nr": "1002", "strasse": "Ihmeplatz 2", "plz": "30449", "ort": "Hannover"}),
    E("k5", "kunde", {"name": "Autohaus Becker", "nr": "1005", "strasse": "Vahrenwalder Str. 200", "plz": "30165", "ort": "Hannover"}),
    E("o2", "objekt", {"name": "Umspannwerk Nord", "strasse": "Walsroder Str. 300", "plz": "30855", "ort": "Langenhagen", "kr_k2": V("k2", "Eigentümer")}),
    E("o6", "objekt", {"name": "Autohaus Becker Werkstatt", "strasse": "Vahrenwalder Str. 200", "plz": "30165", "ort": "Hannover", "kr_k5": V("k5", "Eigentümer")}),
    E("a2", "anlage", AN("o1", "k1", "EMA Verwaltung", "4712", typ="EMA")),
    E("a3", "anlage", AN("o2", "k2", "BMA Umspannwerk", "5001")),
    E("a9", "anlage", AN("o6", "k5", "BMA Werkstatt", "7001")),
    MG("mS1", "a1", "Melder 1/2 verschmutzt"), MG("mS2", "a1", "Akku älter als 4 Jahre"), MG("mS3", "a2", "Sabotagekontakt defekt"), MG("mS4", "a1", "längst behoben", status="behoben"),
    AU("auS1", "a1", "A-2026-900", "Melder <b>tauschen</b>"),
    AU("auS2", "a2", "A-2026-901", "Erweiterung Lager", status="Abgeschlossen"),
    AU("auS3", "a1", "IA-2026-007", "Wartung Q4", intern=True),
    AU("auS4", "a3", "A-2026-902", "Planung Neubau", kunde="k1"),      # Auftrag an fremder Anlage, aber mit diesem Kunden als Auftragskunde
    E("tS1", "termin", {"anlage": "a2", "datum": "2031-03-04", "zeit": "08:00", "art": "Wartung", "jahr": 2031, "quartal": 1, "techniker": "Ada Admin"}),
    E("tS2", "termin", {"anlage": "a1", "datum": "2031-06-10", "art": "Wartung", "jahr": 2031, "quartal": 2, "techniker": "Ada Admin"}),
    E("tS3", "termin", {"anlage": "a1", "datum": "2020-01-10", "art": "Wartung", "jahr": 2020, "quartal": 1, "techniker": "Ada Admin"}),
))
Y = "s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : -1; }"

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("async () => { const m = await import('./js/speicher.js'); m.speichere('objekt', 'o1', { kr_k1: { kunde: 'k1', rolle: 'Betreiber', protokolle: true } }); }"); pg.wait_for_timeout(400)
        pg.set_viewport_size({"width": 390, "height": 844})
        # ---------- E8: Kennzahlen und Marken
        pg.goto(U.host + "/#/kunde/k1"); pg.wait_for_selector("#kd-objekte"); pg.wait_for_timeout(400)
        st = pg.inner_text("#kd-stand") if pg.locator("#kd-stand").count() else ""
        L.pruefe(all(w in st for w in ("1 Objekt", "2 Anlagen", "3 offene Mängel", "2 offene Aufträge", "04.03.2031")), "Kopf der Kundenseite: Objekte, Anlagen, offene Mängel, offene Aufträge, nächster Termin", st)
        L.pruefe(pg.locator('#kd-stand a[href="#/anlage/a2/termine"]').count() == 1 and "EMA Verwaltung" in st, "nächster Termin nennt die Anlage und führt zu ihren Terminen", st)
        L.pruefe(0 < pg.evaluate(Y, "#kd-stand") < pg.evaluate(Y, "#kd-objekte"), "Kennzahlen stehen über den Objekten")
        z1 = pg.locator("#kd-objekte li", has_text="BMZ Halle")
        L.pruefe(z1.locator('a.marke.rot[href="#/anlage/a1/maengel"]').inner_text().strip() == "2 Mängel" and z1.locator('a.marke.gelb[href="#/anlage/a1/vorgaenge"]').inner_text().strip() == "1 Auftrag",
                 "Anlage auf der Kundenseite: Marken „2 Mängel“ und „1 Auftrag“ mit Verweis", z1.inner_text())
        z2 = pg.locator("#kd-objekte li", has_text="EMA Verwaltung")
        L.pruefe(z2.locator("a.marke.rot").inner_text().strip() == "1 Mangel" and z2.locator("a.marke.gelb").count() == 0, "Einzahl „1 Mangel“, abgeschlossener Auftrag zählt nicht", z2.inner_text())
        # ---------- E8: offene Aufträge des Kunden
        ta = pg.inner_text("#kd-auftraege") if pg.locator("#kd-auftraege").count() else ""
        L.pruefe("A-2026-900" in ta and "Melder <b>tauschen</b>" in ta and "A-2026-902" in ta and "Planung Neubau" in ta, "Abschnitt „Offene Aufträge“: Aufträge an den Anlagen des Kunden und Aufträge mit ihm als Auftragskunde", ta)
        L.pruefe("A-2026-901" not in ta and "IA-2026-007" not in ta and pg.locator("#kd-auftraege b b").count() == 0, "abgeschlossene und interne Aufträge fehlen, HTML im Titel erscheint als Text", ta)
        L.pruefe(pg.locator('#kd-auftraege a[href="#/auftrag/auS1"]').count() == 1, "Auftrag ist ein Verweis")
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Kundenseite ragt am Handy nicht über den Rand")
        pg.goto(U.host + "/#/kunde/k5"); pg.wait_for_selector("#kd-objekte"); pg.wait_for_timeout(300)
        st5 = pg.inner_text("#kd-stand")
        L.pruefe("1 Objekt" in st5 and "1 Anlage" in st5 and "Mängel" not in st5 and "Auftr" not in st5 and "Termin" not in st5 and pg.locator("#kd-auftraege").count() == 0,
                 "Kunde ohne Mängel, Aufträge und Termin: nur Objekte und Anlagen, kein leerer Abschnitt", st5)
        # ---------- Objektseite: dieselbe Anlagenzeile
        pg.goto(U.host + "/#/objekt/o1"); pg.wait_for_selector("#ob-anlagen"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator('#ob-anlagen a.marke.rot[href="#/anlage/a1/maengel"]').count() == 1 and pg.locator('#ob-anlagen a.marke.gelb[href="#/anlage/a1/vorgaenge"]').count() == 1, "Objektseite: Anlagen mit denselben Marken")
        # ---------- E9: Telefon und E-Mail am Kunden
        pg.goto(U.host + "/#/kunde/k2"); pg.wait_for_selector("#kd-objekte"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator('#kd-kopf a[href^="tel:"]').count() == 0 and pg.locator('#kd-kopf a[href^="mailto:"]').count() == 0, "ohne Telefon und E-Mail steht nichts Leeres im Kopf")
        pg.click('#kd-stammdaten [data-a="kundeBearb"]'); pg.wait_for_selector("dialog[open] #f-telefon")
        L.pruefe(pg.locator("dialog[open] #f-email").count() == 1 and "Telefon" in pg.inner_text("dialog[open]"), "Kunde bearbeiten: Felder Telefon und E-Mail")
        pg.fill("dialog[open] #f-telefon", "0511 99 88-77"); pg.fill("dialog[open] #f-email", "zentrale@stadtwerke.example"); pg.locator("dialog[open] button[value=ok]").last.click()
        warte(pg, "!!document.querySelector('#kd-kopf a[href^=\"tel:\"]')")
        L.pruefe(hol(pg, "k2").get("telefon") == "0511 99 88-77" and pg.get_attribute('#kd-kopf a[href^="tel:"]', "href") == "tel:0511998877" and pg.get_attribute('#kd-kopf a[href^="mailto:"]', "href") == "mailto:zentrale@stadtwerke.example",
                 "Telefon und E-Mail stehen antippbar im Kopf", pg.inner_text("#kd-kopf"))
        L.pruefe("0511 99 88-77" in pg.inner_text("#kd-stammdaten"), "Telefon steht auch in den Stammdaten", pg.inner_text("#kd-stammdaten"))
        # 19.12.2026: Telefon und E-Mail stehen auch in den Dialogen „Neuer Kunde“ (freiwillig)
        pg.evaluate("async () => { (await import('./js/app.js')).kundeDialog({ name: 'Neukunde Telefon' }); }"); pg.wait_for_selector("dialog[open] #nd-telefon")
        pg.fill("dialog[open] #nd-nr", "9099"); pg.fill("dialog[open] #nd-strasse", "Weg 1"); pg.fill("dialog[open] #nd-plz", "30159"); pg.fill("dialog[open] #nd-ort", "Hannover")
        pg.fill("dialog[open] #nd-telefon", "0511 4711"); pg.fill("dialog[open] #nd-email", "neu@example.org"); pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')")
        nk = pg.evaluate("async () => (await import('./js/speicher.js')).liste('kunde', k => k.nr === '9099')[0]")
        L.pruefe(nk and nk.get("telefon") == "0511 4711" and nk.get("email") == "neu@example.org", "„Neuer Kunde“: Telefon und E-Mail werden gespeichert", nk)
        pg.goto(U.host + "/#/"); pg.wait_for_selector('[data-a="neueAnlage"]'); pg.locator('[data-a="neueAnlage"]').first.click(); pg.wait_for_selector("dialog[open] #nk-kf")
        L.pruefe(pg.locator("dialog[open] #nk-kf #k-telefon").count() == 1 and pg.locator("dialog[open] #nk-kf #k-email").count() == 1 and not pg.evaluate("document.querySelector('dialog[open] #k-telefon').required"), "„Neue Anlage“ mit neuem Kunden: Telefon und E-Mail freiwillig")
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')"); pg.goto(U.host + "/#/kunde/k2"); pg.wait_for_selector("#kd-stammdaten")
        yl, ys = pg.evaluate(Y, '[data-a="kundeLoeschen"]'), pg.evaluate(Y, "#kd-stammdaten")
        L.pruefe(yl > ys and pg.locator('#kd-kopf [data-a="kundeLoeschen"]').count() == 0, "„Kunde löschen“ steht nicht mehr neben „＋ Objekt / Anlage“, sondern bei den Stammdaten", (yl, ys))
        pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); pg.fill("#ue-suche", "0511998877"); pg.wait_for_timeout(600)
        L.pruefe(pg.evaluate("document.querySelectorAll('table.ue tbody tr').length") == 1 and "BMA Umspannwerk" in pg.inner_text("table.ue"), "Suche findet den Kunden über seine Telefonnummer")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
