"""Browsertest – Befunde Teil E vom 18.12.2026, Paket 2 (Handy):
E1 kompakte Karten in der Übersicht, Filter hinter einem Knopf, Legende hinter „?“ · E14 Anlage › Übersicht mit dem Block „Vor Ort“ oben ·
E16 Kennzahl „Offene Vorgänge“ · E13/E15 Ansprechpartner stehen nur noch einmal.
Aufruf: python tests/browser_anlagen_handy.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Übersicht und Anlage am Handy (Teil E, Paket 2)")
V = lambda kid, rolle, prot=True: {"kunde": kid, "rolle": rolle, "protokolle": prot}
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
AN = lambda o, k, bez, anr, **x: dict({"objekt": o, "kunde": k, "typ": "BMA", "bez": bez, "anr": anr, "vertrag": "Wartungsvertrag", "techniker": "Ada Admin",
                                       "hersteller": "Hekatron", "modell": "Integral", "intervall": 3, "start": 1, "soll": [True, True, True, True]}, **x)
MG = lambda mid, a, text: E(mid, "mangel", {"anlage": a, "datum": "2026-11-10", "von": "Ada Admin", "text": text, "art": "Defekt", "status": "offen", "bezug": {"typ": "frei"}})
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "anr": "4711", "vertrag": "Wartungsvertrag", "techniker": "Ada Admin", "intervall": 3, "start": 1, "soll": [True, True, True, True], "standort": "Pförtnerloge EG"}, weitere=(
    E("k2", "kunde", {"name": "Stadtwerke Beispielstadt", "nr": "1002", "strasse": "Ihmeplatz 2", "plz": "30449", "ort": "Hannover"}),
    E("k8", "kunde", {"name": "Wohnungsbaugenossenschaft Beispielstadt-Nord Immobilien GmbH & Co. KG", "nr": "1008", "strasse": "Langer Weg 1", "plz": "30159", "ort": "Hannover"}),
    E("o2", "objekt", {"name": "Umspannwerk Nord", "strasse": "Walsroder Str. 300", "plz": "30855", "ort": "Langenhagen", "zone": "3", "kr_k2": V("k2", "Eigentümer")}),
    E("o3", "objekt", {"name": "Verwaltung Ihmeplatz", "strasse": "Ihmeplatz 2", "plz": "30449", "ort": "Hannover", "kr_k2": V("k2", "Betreiber")}),
    E("o4", "objekt", {"name": "Betriebshof Glocksee", "strasse": "Glockseestr. 33", "plz": "30169", "ort": "Hannover", "kr_k2": V("k2", "Betreiber")}),
    E("a3", "anlage", AN("o2", "k2", "BMA Umspannwerk", "5001", techniker="Bernd Beispiel")),
    E("a4", "anlage", AN("o3", "k2", "BMA Verwaltung", "5002")),
    E("a5", "anlage", AN("o3", "k2", "Sprachalarm Foyer", "5003", typ="SAA", intervall=12, soll=[False, True, False, False])),
    E("a6", "anlage", AN("o4", "k2", "BMA Betriebshof Halle 1–4 mit Löschbereich Lackiererei", "5004")),
    E("a7", "anlage", AN("o4", "k8", "EMA Betriebshof", "5005", typ="EMA", techniker="")),      # sehr langer Kundenname, kein Techniker
    MG("mH1", "a1", "Melder 1/2 verschmutzt"), MG("mH2", "a1", "Akku älter als 4 Jahre"), MG("mH3", "a6", "FSD-Heizung ohne Funktion"),
    E("auH1", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-900", "titel": "Melder tauschen", "datum": "2026-12-01", "status": "offen"}),
))
# Kontrast der Beschriftung je Stand; „opacity“ wird eingerechnet
KONTRAST = """() => { const farbe = t => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = t; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
  const hell = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const feld = document.querySelector('table.ue .qfelder'), aus = {};
  for (const s of ['ok', 'plan', 'offen', 'strich']) { const q = document.createElement('span'); q.className = 'q ' + s; q.innerHTML = '<small>Q1</small><b>–</b>'; feld.append(q);
    const t = q.firstChild, o = +getComputedStyle(t).opacity; let e = q, h; while ((h = farbe(getComputedStyle(e).backgroundColor))[3] < 255 && e.parentElement) e = e.parentElement;
    const v = farbe(getComputedStyle(t).color).slice(0, 3).map((x, i) => x * o + h[i] * (1 - o)), [a, b] = [hell(v), hell(h.slice(0, 3))].sort((x, y) => y - x);
    aus[s] = Math.round((a + .05) / (b + .05) * 100) / 100; q.remove(); }
  return aus; }"""
SICHT = """() => { scrollTo(0, 0); const Z = [...document.querySelectorAll('table.ue tbody tr')].map(e => e.getBoundingClientRect());
  return { ab: Math.round(Z[0].top), ganz: Z.filter(r => r.bottom <= innerHeight).length, mittel: Math.round(Z.reduce((s, r) => s + r.height, 0) / Z.length), n: Z.length,
           breit: document.documentElement.scrollWidth <= innerWidth }; }"""
SICHTBAR = "s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length"
Y = "s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : -1; }"

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("""async () => { const m = await import('./js/speicher.js');
          m.speichere('objekt', 'o1', { zone: '2', notiz: 'Schlüssel beim <b>Pförtner</b>, Zugang nur mit Sicherheitsschuhen',
            kontakte: [{ name: 'Frau Demir', funktion: 'Brandschutzbeauftragte', telefon: '0511 12 34-57', email: 'demir@musterbau.example' },
                       { name: 'Herr Krause', funktion: 'Hausmeister', telefon: '0511 12 34-56', email: 'krause@musterbau.example', haupt: true }] }); }""")
        pg.wait_for_timeout(500)

        # ---------- E1: Übersicht am Handy
        pg.set_viewport_size({"width": 390, "height": 844})
        pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); warte(pg, "document.querySelector('table.ue.karten') && document.querySelectorAll('table.ue tbody tr').length >= 6")
        pg.wait_for_timeout(300)
        s = pg.evaluate(SICHT)
        L.pruefe(s["ganz"] >= 4, "Übersicht am Handy: mindestens vier Anlagen vollständig auf dem ersten Bildschirm", s)
        L.pruefe(s["mittel"] <= 150 and s["ab"] <= 290, "kompakte Karte (im Mittel höchstens 150 px), Liste beginnt spätestens bei 290 px", s)
        L.pruefe(s["breit"], "Übersicht ragt am Handy nicht über den Rand", s)
        z1 = pg.locator('table.ue tr[data-anlage="a1"]')
        t1 = z1.inner_text()
        L.pruefe(all(w in t1 for w in ("Musterbau", "BMZ Halle", "Ada Admin", "2 Mängel", "1 Auftrag")) and z1.locator(".qfelder .q").count() == 4, "Karte zeigt Kunde, Objekt, Anlage, Wartungsfelder, Techniker, Mängel und Aufträge", t1)
        L.pruefe("Termin planen" not in t1 and "–" not in t1.replace("1–4", ""), "Karte ohne „Termin planen“ und ohne leere Angaben „–“", t1)
        t7 = pg.locator('table.ue tr[data-anlage="a7"]').inner_text()
        L.pruefe("Mängel" not in t7 and "Mangel" not in t7 and "Auftr" not in t7 and "–" not in t7, "Karte ohne Mängel, Aufträge und Techniker bleibt sauber", t7)
        hoehen = pg.evaluate("[...document.querySelectorAll('table.ue tbody tr')].map(e => Math.round(e.getBoundingClientRect().height))")
        L.pruefe(max(hoehen) <= 215, "auch die Karte mit sehr langen Namen bleibt kompakt", hoehen)
        # Filter hinter einem Knopf
        L.pruefe(pg.evaluate(SICHTBAR, ".werkzeug select") == 0 and pg.evaluate(SICHTBAR, '[data-a="ueFilterAuf"]') == 1, "Handy: Jahr, Techniker, Filter, Sortierung sind eingeklappt, Knopf „Filter“ ist da")
        L.pruefe(pg.inner_text('[data-a="ueFilterAuf"]').strip() == "Filter", "Knopf heißt „Filter“, solange nichts gewählt ist", pg.inner_text('[data-a="ueFilterAuf"]'))
        pg.click('[data-a="ueFilterAuf"]'); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate(SICHTBAR, ".werkzeug select") == 4 and pg.get_attribute('[data-a="ueFilterAuf"]', "aria-expanded") == "true", "Tipp auf „Filter“ zeigt die vier Auswahlfelder")
        pg.select_option('select[data-c="ueTech"]', "Bernd Beispiel"); pg.wait_for_timeout(400)
        L.pruefe(pg.evaluate("document.querySelectorAll('table.ue tbody tr').length") == 1 and pg.evaluate(SICHTBAR, ".werkzeug select") == 4, "Filter wirkt, die Auswahl bleibt offen")
        pg.click('[data-a="ueFilterAuf"]'); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate(SICHTBAR, ".werkzeug select") == 0 and "1" in pg.inner_text('[data-a="ueFilterAuf"]') and pg.locator('[data-a="ueFilterAuf"].aktiv').count() == 1,
                 "eingeklappt zeigt der Knopf, dass ein Filter gesetzt ist", pg.inner_text('[data-a="ueFilterAuf"]'))
        pg.click('[data-a="ueFilterAuf"]'); pg.select_option('select[data-c="ueTech"]', ""); pg.wait_for_timeout(300); pg.click('[data-a="ueFilterAuf"]'); pg.wait_for_timeout(300)
        # Legende hinter „?“
        L.pruefe("durchgeführt" not in pg.inner_text("p.legende") and "6 Anlagen" in pg.inner_text("p.legende") and pg.evaluate(SICHTBAR, '[data-a="ueLegende"]') == 1, "Handy: Legende eingeklappt, Anzahl bleibt", pg.inner_text("p.legende"))
        pg.click('[data-a="ueLegende"]'); pg.wait_for_timeout(200)
        L.pruefe("durchgeführt" in pg.inner_text("p.legende") and "nicht erforderlich" in pg.inner_text("p.legende"), "„?“ zeigt die Legende", pg.inner_text("p.legende"))
        pg.click('[data-a="ueLegende"]'); pg.wait_for_timeout(200)
        # ganze Karte öffnet weiter die Anlage
        pg.locator('table.ue tr[data-anlage="a4"] td[data-l="Techniker"]').click(); warte(pg, "location.hash.startsWith('#/anlage/a4')")
        L.pruefe(True, "Tipp auf die Karte öffnet die Anlage")

        # ---------- E14/E16: Anlage › Übersicht am Handy
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#an-vorort"); pg.wait_for_timeout(400)
        tv = pg.inner_text("#an-vorort")
        L.pruefe(all(w in tv for w in ("Musterbau Halle", "Werkweg 5", "Fahrzone 2", "Herr Krause", "Hausmeister", "Frau Demir", "0511 12 34-56", "Pförtnerloge EG", "Schlüssel beim <b>Pförtner</b>")),
                 "Block „Vor Ort“: Objekt, Anschrift, Fahrzone, Ansprechpartner, Telefon, Hinweis, Standort der Zentrale", tv)
        L.pruefe(pg.locator("#an-vorort b", has_text="Pförtner").count() == 0, "HTML im Hinweis erscheint als Text")
        L.pruefe(tv.index("Herr Krause") < tv.index("Frau Demir"), "Hauptansprechpartner steht zuerst", tv)
        L.pruefe(pg.get_attribute('#an-vorort a[href^="tel:"]', "href") == "tel:0511123456" and pg.locator('#an-vorort a[href="#/objekt/o1"]').count() == 1, "Telefon ist antippbar, Objekt ist ein Verweis",
                 pg.get_attribute('#an-vorort a[href^="tel:"]', "href"))
        yv, yk = pg.evaluate(Y, "#an-vorort"), pg.evaluate("(() => { const k = [...document.querySelectorAll('#an-kennzahlen > .sk-k')].map(e => e.getBoundingClientRect()); return Math.round(k[k.length - 1].bottom - k[0].top); })()")
        L.pruefe(0 < yv < 720 and yk <= 330, "„Vor Ort“ beginnt auf dem ersten Bildschirm, die Kennzahlen sind höchstens 330 px hoch", (yv, yk))
        ytel = pg.evaluate("Math.round(document.querySelector('#an-vorort a[href^=\"tel:\"]').getBoundingClientRect().top + scrollY)")
        L.pruefe(ytel < 1100, "Telefonnummer steht spätestens auf dem zweiten Bildschirm weit oben (früher 1 615 px; seit 25.12.2026 steht der Block mit den Angaben zur Anlage davor)", ytel)
        kz = pg.locator('#an-kennzahlen a.sk-k[href="#/anlage/a1/vorgaenge"]')
        L.pruefe(kz.count() == 1 and "1 Offener Vorgang" in " ".join(kz.inner_text().split()), "Kennzahl „Offene Vorgänge“ mit Verweis", kz.inner_text() if kz.count() else None)
        L.pruefe(pg.locator("#ainhalt .st-kontakte").count() == 1 and pg.locator('#an-vorort [data-a="kontaktNeu"]').count() == 1 and pg.locator('#an-vorort [data-a="kontaktBearb"]').count() == 2,
                 "Ansprechpartner stehen nur einmal, anlegen und bearbeiten geht im Block „Vor Ort“")
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Anlage ragt am Handy nicht über den Rand")
        pg.goto(U.host + "/#/anlage/a7"); pg.wait_for_selector("#an-vorort"); pg.wait_for_timeout(300)
        tv7 = pg.inner_text("#an-vorort")
        L.pruefe("Betriebshof Glocksee" in tv7 and "undefined" not in tv7 and "Fahrzone" not in tv7 and "Zentrale" not in tv7 and pg.locator("#an-vorort .notiz").count() == 0,
                 "Objekt ohne Ansprechpartner, Hinweis, Fahrzone und Standort: keine leeren Angaben", tv7)
        kz7 = pg.locator("#an-kennzahlen .sk-k", has_text="Offene Vorgänge")
        L.pruefe(kz7.count() == 1 and "0" in kz7.inner_text(), "Kennzahl „Offene Vorgänge“ steht auch bei 0 an ihrem Platz", kz7.inner_text() if kz7.count() else None)

        # ---------- PC: Tabelle wie bisher
        pg.set_viewport_size({"width": 1300, "height": 900}); pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); pg.wait_for_timeout(500)
        L.pruefe(pg.evaluate("!document.querySelector('table.ue').classList.contains('karten')") and pg.evaluate(SICHTBAR, ".werkzeug select") == 4 and pg.evaluate(SICHTBAR, '[data-a="ueFilterAuf"]') == 0
                 and pg.evaluate(SICHTBAR, '[data-a="ueLegende"]') == 0, "PC: Tabelle, Auswahlfelder offen, kein „Filter“- und kein „?“-Knopf")
        tp = pg.locator('table.ue tr[data-anlage="a1"]').inner_text()
        L.pruefe("Termin planen" in tp and "durchgeführt" in pg.inner_text("p.legende") and "Mängel" not in tp, "PC: „Termin planen“ und Legende wie bisher, Marken ohne Zusatzwort", tp)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#an-vorort")
        L.pruefe(pg.evaluate(Y, "#an-vorort") < pg.evaluate(Y, "#an-weitere"),
                 "PC: „Objekt und Kunden“ steht vor den weiteren Angaben")
        # ---------- 29.12.2026: Beschriftung der Wartungsfelder ist hell und dunkel lesbar (mindestens 4,5:1)
        pg.goto(U.host + "/#/"); pg.wait_for_selector("table.ue .qfelder .q")
        for schema in ("light", "dark"):
            pg.emulate_media(color_scheme=schema); pg.wait_for_timeout(300)
            k = pg.evaluate(KONTRAST); L.pruefe(len(k) == 4 and min(k.values()) >= 4.5, f"Wartungsfelder {schema}: Kontrast der Beschriftung mindestens 4,5:1", k)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
