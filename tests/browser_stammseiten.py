#!/usr/bin/env python3
# Browser-Test: Kunde, Objekt und Anlage › Übersicht – Kopf im Raster, Liste links und Einzelheiten rechts (25.12.2026, docs/superpowers/specs/2026-12-25-stammseiten-raster-design.md).
# Alle Angaben sind erfunden.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from ibn_helfer import aufbauen, browser, warte, Lauf

L = Lauf("stammseiten")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
V = lambda kid, rolle, prot=True: {"kunde": kid, "rolle": rolle, "protokolle": prot}
AN = lambda o, k, bez, anr, **x: dict({"objekt": o, "kunde": k, "typ": "BMA", "bez": bez, "anr": anr, "vertrag": "Wartungsvertrag", "techniker": "Ada Admin", "intervall": 3, "start": 1, "soll": [True] * 4}, **x)
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "vertrag": "Wartungsvertrag", "standort": "Pförtnerloge EG"}, weitere=(
    E("k3", "kunde", {"name": "Hausverwaltung Nordstadt", "nr": "1003", "strasse": "Engelbosteler Damm 44", "plz": "30167", "ort": "Hannover"}),
    E("o2", "objekt", {"name": "Musterbau Verwaltung", "strasse": "Hauptstr. 1", "plz": "30159", "ort": "Hannover", "kr_k1": V("k1", "Eigentümer")}),
    E("o3", "objekt", {"name": "Musterbau Lager Süd", "strasse": "Industrieweg 12", "plz": "30880", "ort": "Laatzen", "kr_k1": V("k1", "Betreiber", False)}),
    E("a2", "anlage", AN("o1", "k1", "Sprachalarm Halle", "4712", typ="SAA", intervall=12, soll=[False, True, False, False])),
    E("a4", "anlage", AN("o2", "k1", "BMA Verwaltung", "4714")), E("a5", "anlage", AN("o3", "k1", "BMA Lager", "4715")),
    E("k5", "kunde", {"name": "Einzelkunde", "nr": "1005"}), E("o5", "objekt", {"name": "Einzelobjekt", "kr_k5": V("k5", "Betreiber")}), E("a6", "anlage", AN("o5", "k5", "BMA Einzel", "4716")),
))
DATEN = """async () => { const m = await import('./js/speicher.js');
  m.speichere('kunde', 'k1', { telefon: '0511 555 0100', email: 'info@musterbau.example', notiz: 'Rechnungen nur mit <b>Bestellnummer</b>.',
    adressen: [{ art: 'Rechnungsadresse', name: 'Buchhaltung', strasse: 'Postfach 12 34', plz: '30001', ort: 'Hannover' }],
    kontakte: [{ name: 'Petra Projekt', firma: 'Elektro Nord GmbH', funktion: 'Projektleiterin', daten: [{ art: 'Mobil', wert: '0171 5550101' }] }, { name: 'Bernd Buchner', funktion: 'Buchhaltung', daten: [] }] });
  m.speichere('objekt', 'o1', { kr_k1: { kunde: 'k1', rolle: 'Betreiber', protokolle: true }, kr_k3: { kunde: 'k3', rolle: 'Hausverwaltung', protokolle: true }, zone: '2', notiz: 'Schlüssel beim Pförtner',
    kontakte: [{ name: '', telefon: '', email: '' }, { name: 'Frau Lindner', funktion: 'Brandschutzbeauftragte', telefon: '0511 555 0144' }, { name: 'Herr Krause', funktion: 'Hausmeister', telefon: '0511 12 34-56', email: 'krause@musterbau.example', haupt: true }] }); }"""
# Raster im Kopf: Zeilen, die nicht bis zum rechten Rand gefüllt sind (Lücken)
LUECKEN = """s => { const R = document.querySelector(s).getBoundingClientRect(), Z = new Map(); for (const e of document.querySelector(s).children) { const r = e.getBoundingClientRect(); for (const o of [r.top, r.bottom - 1].map(Math.round)) if (!Z.has(o)) Z.set(o, 0); }
  for (const y of Z.keys()) { let b = 0; for (const e of document.querySelector(s).children) { const r = e.getBoundingClientRect(); if (r.top <= y + 1 && r.bottom >= y - 1) b += r.width + 8; } Z.set(y, Math.round(R.width + 8 - b)); } return [...Z.values()].filter(x => Math.abs(x) > 3); }"""
LAGE = "s => { const r = q => document.querySelector(s + ' ' + q).getBoundingClientRect(), e = r('.ld-e.wahl'), d = r('.ld-d.wahl'); return { neben: d.left >= e.right - 1, unter: d.top >= e.bottom - 1 && Math.abs(d.left - e.left) < 3 }; }"


def geh(pg, h, w):
    pg.evaluate("h => { location.hash = h; }", h); pg.wait_for_selector(w); pg.wait_for_timeout(350)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_viewport_size({"width": 1440, "height": 950})
        pg.evaluate(DATEN); pg.wait_for_timeout(500)
        # ---------- Kopf im Raster, in jeder Breite ohne Lücke und ohne Querrollen
        for breite, hoehe in ((1440, 950), (1024, 768), (844, 390), (390, 844)):
            pg.set_viewport_size({"width": breite, "height": hoehe})
            for h, s in (("#/kunde/k1", "#kd-stand"), ("#/kunde/k1", "#kd-adressen"), ("#/objekt/o1", "#ob-stand"), ("#/anlage/a1", "#an-kennzahlen")):
                geh(pg, h, s); l = pg.evaluate(LUECKEN, s)
                L.pruefe(not l and pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "%d px, %s: jede Zeile des Rasters gefüllt, kein Querrollen" % (breite, s), l)
        # ---------- Kunde
        pg.set_viewport_size({"width": 1440, "height": 950}); geh(pg, "#/kunde/k1", "#kd-objekte")
        t = " ".join(pg.inner_text("#kd-stand").split())
        L.pruefe(all(w in t for w in ("3 Objekte 2 Betreiber · 1 Eigentümer", "4 Anlagen 3 BMA · 1 SAA", "2 Adressen Haupt · Rechnung", "4 Ansprechpartner 2 Kunde · 2 vor Ort", "Rechnungen nur mit <b>Bestellnummer</b>.")), "Kunde: Kacheln mit Zahl und Aufschlüsselung, HTML im Hinweis als Text", t)
        L.pruefe(pg.evaluate(LAGE, "#kd-objekte")["neben"] and pg.locator("#kd-objekte .ld-d:visible").count() == 1, "PC: Liste links, Einzelheiten des gewählten Objekts rechts")
        pg.locator("#kd-objekte .ld-e", has_text="Musterbau Verwaltung").focus(); pg.keyboard.press("Enter")
        L.pruefe("BMA Verwaltung" in pg.inner_text("#kd-objekte .ld-d.wahl") and pg.locator('#kd-objekte .ld-e[aria-expanded="true"]').count() == 1 and pg.evaluate("document.activeElement.textContent.includes('Musterbau Verwaltung')"), "Auswahl per Tastatur, Fokus bleibt auf dem Eintrag")
        pg.evaluate("import('./js/kern.js').then(k => k.UI.neuZeichnen())"); pg.wait_for_timeout(300)
        L.pruefe("BMA Verwaltung" in pg.inner_text("#kd-objekte .ld-d.wahl"), "Auswahl bleibt beim Neuzeichnen erhalten")
        g = pg.locator("#kd-kontakte .ld-g", has_text="Vor Ort an den Objekten (2)")
        L.pruefe(g.get_attribute("aria-expanded") == "false" and pg.locator("#kd-kontakte .ld-e:visible").count() == 2, "Ansprechpartner: zweite Gruppe eingeklappt, Anzahl steht im Namen"); g.click()
        pg.locator("#kd-kontakte .ld-e", has_text="Herr Krause").click(); d = pg.locator("#kd-kontakte .ld-d.wahl")
        L.pruefe(all(w in d.inner_text() for w in ("Hausmeister", "0511 12 34-56", "Musterbau Halle", "Werkweg 5", "Hauptansprechpartner")) and d.locator('a[href="tel:0511123456"]').count() == 1, "Ansprechpartner: Funktion, Kontakt und Zuordnung mit Anschrift", d.inner_text())
        d.locator('[data-a="kontaktBearb"]').click(); pg.wait_for_selector("dialog[open]")
        L.pruefe("Krause" in str(pg.evaluate("[...document.querySelectorAll('dialog[open] input')].map(e => e.value)")), "„Bearbeiten“ öffnet den gewählten Ansprechpartner, auch wenn davor ein leerer Eintrag steht")
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        pg.set_viewport_size({"width": 1440, "height": 500}); pg.evaluate("scrollTo(0, 0)"); pg.locator("#kd-stand .sk-k", has_text="Ansprechpartner").click(); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate("location.hash") == "#/kunde/k1" and pg.evaluate("document.activeElement.textContent").strip() == "Ansprechpartner" and pg.evaluate("(() => { const r = document.querySelector('#kd-ansprech').getBoundingClientRect(); return r.top >= document.querySelector('.kopf').getBoundingClientRect().bottom - 1 && r.top < innerHeight; })()"),
                 "Kachel springt zum Abschnitt, Überschrift bleibt unter der Kopfzeile sichtbar", pg.evaluate("document.querySelector('#kd-ansprech').getBoundingClientRect().top"))
        pg.set_viewport_size({"width": 1440, "height": 950}); geh(pg, "#/kunde/k5", "#kd-objekte")
        L.pruefe(pg.locator("#kd-objekte .ld-e").count() == 0 and "BMA Einzel" in pg.inner_text("#kd-objekte") and "Noch keine Ansprechpartner" in pg.inner_text("#kd-kontakte"), "ein Objekt: ohne Liste direkt die Einzelheiten; ohne Ansprechpartner ein kurzer Hinweis")
        # ---------- Objekt: Ansprechpartner des Kunden bearbeiten (gehört zu einer anderen Seite)
        geh(pg, "#/objekt/o1", "#ob-kontakte"); pg.locator("#ob-kontakte .ld-g", has_text="Bei den Kunden (2)").click(); pg.locator("#ob-kontakte .ld-e", has_text="Bernd Buchner").click(); pg.click("#ob-kontakte .ld-d.wahl [data-a=kdKontakt]")
        pg.wait_for_selector("dialog[open] #f-name"); L.pruefe(pg.input_value("dialog[open] #f-name") == "Bernd Buchner", "Objektseite: Ansprechpartner des Kunden lässt sich bearbeiten")
        pg.fill("dialog[open] #f-name", "Bernd Neu"); pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')")
        L.pruefe([c["name"] for c in pg.evaluate("async () => (await import('./js/speicher.js')).hol('k1').kontakte")] == ["Petra Projekt", "Bernd Neu"], "gespeichert beim richtigen Kunden")
        N = pg.evaluate("[...document.querySelectorAll('#haupt button')].filter(e => e.offsetParent).map(e => (e.getAttribute('aria-label') || e.textContent).trim())")
        L.pruefe(len(N) == len(set(N)), "sichtbare Knöpfe haben eindeutige Namen (Vorlesehilfen)", sorted(x for x in N if N.count(x) > 1))
        # ---------- Anlage
        geh(pg, "#/anlage/a1", "#an-vorort"); li = [" ".join(x.split()) for x in pg.locator("#an-vorort .ld-e").all_inner_texts()]
        L.pruefe(li == ["Musterbau Halle Objekt · 2 Ansprechpartner", "Musterbau GmbH Vertragskunde · Betreiber · 2 Ansprechpartner", "Hausverwaltung Nordstadt Hausverwaltung · kein Ansprechpartner"], "Anlage: Objekt und Kunden je einmal, mit allen Rollen", li)
        L.pruefe([x.strip() for x in pg.locator("#an-vorort .ld-d.wahl .st-kontakte li b").all_text_contents()] == ["★ Hauptansprechpartner: Herr Krause", "Frau Lindner"], "Ansprechpartner stehen beim Objekt, der Hauptansprechpartner zuerst und auch vorgelesen")
        pg.locator("#an-vorort .ld-e", has_text="Vertragskunde").click(); t = pg.inner_text("#an-vorort .ld-d.wahl")
        L.pruefe("Rechnung an: Buchhaltung, Postfach 12 34, 30001 Hannover" in t and "erhält Protokolle" in t and "Petra Projekt" in t, "Vertragskunde: Rechnungsadresse, Protokolle, seine Ansprechpartner", t)
        L.pruefe(not pg.is_visible('[data-a="anlageLoeschen"]') and pg.locator('#haupt [data-a="kundeLoeschen"], #haupt [data-a="objektLoeschen"]').count() == 0, "Löschen nur unter „⋯“, Kunde und Objekt nicht auf der Seite der Anlage")
        L.pruefe(pg.locator("#an-weitere[open]").count() == 0 and "ohne Eintrag" in pg.inner_text("#an-weitere summary"), "weitere Angaben zugeklappt, mit Kurzfassung")
        T = "[...document.querySelectorAll('.seitenmenue a')].map(a => Math.round(a.getBoundingClientRect().top))"
        o1 = pg.evaluate(T); geh(pg, "#/anlage/a1/maengel", "#ainhalt"); o2 = pg.evaluate(T)
        L.pruefe(len(o1) == 10 and len(set(o1)) == 1 and o1 == o2, "alle zehn Bereiche (seit 31.12.2026 mit „Anhänge“) in einer Zeile, in jedem Bereich an derselben Stelle", (o1, o2))
        # ---------- breite Systemschrift (z. B. DejaVu Sans unter Linux, gefunden in GitHub Actions): Namen bleiben in ihrer Kachel
        BREIT = """() => [...document.querySelectorAll('.sk-k > :is(span, a), .sk-k > small')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim() + ' ' + e.scrollWidth + '>' + e.clientWidth)"""
        def breite_schrift(breiten):
            for h, s in (("#/kunde/k1", "#kd-stand"), ("#/objekt/o1", "#ob-stand"), ("#/anlage/a1", "#an-kennzahlen")):
                geh(pg, h, s); stil = pg.add_style_tag(content="body, button { font-family: 'DejaVu Sans', Verdana, sans-serif !important }"); f = {}
                for w in breiten:
                    pg.set_viewport_size({"width": w, "height": 900}); pg.wait_for_timeout(80); l = pg.evaluate(BREIT)
                    if l or pg.evaluate("document.documentElement.scrollWidth > innerWidth"): f[w] = l
                stil.evaluate("e => e.remove()"); L.pruefe(not f, "breite Schrift, %s: Text bleibt in den Kacheln, kein Querrollen (%s px)" % (h, ", ".join(map(str, breiten))), f)
            pg.set_viewport_size({"width": 1440, "height": 950})
        breite_schrift((320, 360, 390, 701, 768, 860, 1024, 1101, 1201, 1440))
        # ---------- Nebeneinander: nie drei Spalten
        geh(pg, "#/", "#ue-werkzeug"); pg.click("#ue-werkzeug .nb-wahl [data-wert=nb]"); pg.wait_for_selector("#nb-liste .nb-eintraege a"); geh(pg, "#/anlage/a1", "#an-vorort")
        L.pruefe(pg.evaluate(LAGE, "#an-vorort")["unter"] and not pg.evaluate(LUECKEN, "#an-kennzahlen"), "„Nebeneinander“: Einzelheiten unter dem Eintrag, Raster ohne Lücke")
        breite_schrift((1000, 1180, 1300, 1440))
        geh(pg, "#/", "#nb-liste"); pg.click("#nb-liste .nb-wahl [data-wert=liste]") if pg.locator("#nb-liste .nb-wahl [data-wert=liste]").count() else pg.locator("#nb-liste .nb-wahl button").first.click(); pg.wait_for_timeout(300)
        # ---------- Handy: Einzelheiten unter dem Eintrag, nichts springt, Tippflächen
        pg.set_viewport_size({"width": 390, "height": 844}); geh(pg, "#/anlage/a1", "#an-vorort")
        L.pruefe(pg.evaluate(LAGE, "#an-vorort")["unter"], "Handy: Einzelheiten direkt unter dem Eintrag")
        e = pg.locator("#an-vorort .ld-e", has_text="Hausverwaltung Nordstadt"); e.scroll_into_view_if_needed(); y = e.bounding_box()["y"]; e.click(); y2 = e.bounding_box()["y"]
        L.pruefe(abs(y - y2) <= 1 and pg.locator("#an-vorort .ld-d:visible").count() == 1, "Handy: angetippter Eintrag bleibt an seiner Stelle, obwohl darüber etwas zuklappt", (y, y2))
        e.click(); L.pruefe(pg.locator("#an-vorort .ld-d:visible").count() == 0 and e.get_attribute("aria-expanded") == "false", "Handy: zweites Antippen klappt zu"); e.click()
        for h, s in (("#/kunde/k1", "#kd-kontakte"), ("#/objekt/o1", "#ob-kontakte"), ("#/anlage/a1", "#an-vorort")):
            geh(pg, h, s); k = pg.evaluate("[...document.querySelectorAll('.sk :is(button,a:not(.sk-l),summary), .ld :is(button,summary,a:not(.marke))')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 43.5; }).map(e => e.textContent.trim() + ' ' + Math.round(e.getBoundingClientRect().height))")
            L.pruefe(not k, "Handy, %s: Tippflächen mindestens 44 px" % h, k)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
