"""Browsertest – Befunde Teil E vom 18.12.2026, Paket 1 (Kunden-, Objekt- und Anlagenübersicht):
E3 Suche findet Ansprechpartner, Telefon, Kundenanschrift, weitere Kunden des Objekts, Hinweise; ausgeblendete Treffer mit einem Tipp anzeigen ·
E4 Zurück in die Liste stellt die Rollposition wieder her · E5 ein Aussehen für Verweise · E6/E7 Kundenseite: Objekte oben, jede Anlage einmal ·
E10/E11 Objektseite: Hinweis zum Objekt, Fahrzone, Reihenfolge nach Einsatz · E17 Objekt als Verweis.
Aufruf: python tests/browser_kundenseiten.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, warte

L = Lauf("Kunden-, Objekt- und Anlagenübersicht (Teil E, Paket 1)")
V = lambda kid, rolle, prot=True: {"kunde": kid, "rolle": rolle, "protokolle": prot}
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
AN = lambda o, k, bez, anr, **x: dict({"objekt": o, "kunde": k, "typ": "BMA", "bez": bez, "anr": anr, "vertrag": "Wartungsvertrag", "techniker": "Ada Admin",
                                       "hersteller": "Hekatron", "modell": "Integral", "intervall": 3, "start": 1, "soll": [True, True, True, True]}, **x)
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "vertrag": "Wartungsvertrag", "techniker": "Ada Admin", "intervall": 3, "start": 1, "soll": [True, True, True, True], "standort": "Pförtnerloge EG"}, weitere=(
    E("k2", "kunde", {"name": "Stadtwerke Beispielstadt Immobilien GmbH & Co. KG", "nr": "1002", "strasse": "Ihmeplatz 2", "plz": "30449", "ort": "Hannover"}),
    E("k3", "kunde", {"name": "Hausverwaltung Nordstadt", "nr": "1003", "strasse": "Engelbosteler Damm 44", "plz": "30167", "ort": "Hannover"}),
    E("k5", "kunde", {"name": "Autohaus Becker", "nr": "1005", "strasse": "Vahrenwalder Str. 200", "plz": "30165", "ort": "Hannover"}),
    E("o2", "objekt", {"name": "Umspannwerk Nord", "strasse": "Walsroder Str. 300", "plz": "30855", "ort": "Langenhagen", "zone": "3", "kr_k2": V("k2", "Eigentümer")}),
    E("o3", "objekt", {"name": "Verwaltung Ihmeplatz", "strasse": "Ihmeplatz 2", "plz": "30449", "ort": "Hannover", "zone": "1", "kr_k2": V("k2", "Betreiber")}),
    E("o4", "objekt", {"name": "Betriebshof Glocksee", "strasse": "Glockseestr. 33", "plz": "30169", "ort": "Hannover", "kr_k2": V("k2", "Betreiber")}),
    E("o6", "objekt", {"name": "Autohaus Becker Werkstatt", "strasse": "Vahrenwalder Str. 200", "plz": "30165", "ort": "Hannover", "kr_k5": V("k5", "Eigentümer")}),
    E("a3", "anlage", AN("o2", "k2", "BMA Umspannwerk", "5001")),
    E("a4", "anlage", AN("o3", "k2", "BMA Verwaltung", "5002")),
    E("a5", "anlage", AN("o3", "k2", "Sprachalarm Foyer", "5003", typ="SAA", intervall=12, soll=[False, True, False, False])),
    E("a6", "anlage", AN("o4", "k2", "BMA Betriebshof", "5004")),
    E("a7", "anlage", AN("o4", "k3", "EMA Betriebshof", "5005", typ="EMA")),      # Vertrag bei der Hausverwaltung, die mit dem Objekt nicht verbunden ist
    E("a9", "anlage", AN("o6", "k5", "BMA Werkstatt", "7001", vertrag="Kein Wartungsvertrag", soll=[False, False, False, False])),
))
ZEILEN = "document.querySelectorAll('table.ue tbody tr').length"
Y = "s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : -1; }"


def suche(pg, wort):
    pg.fill("#ue-suche", wort); pg.wait_for_timeout(500)
    return pg.evaluate(ZEILEN), pg.inner_text("#haupt")


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("""async () => { const m = await import('./js/speicher.js');
          m.speichere('kunde', 'k1', { kontakte: [{ name: 'Petra Projekt', firma: 'Elektro Nord GmbH', funktion: 'Projektleiterin', daten: [{ art: 'Mobil', wert: '0171 5550101' }] }] });
          m.speichere('objekt', 'o1', { kr_k1: { kunde: 'k1', rolle: 'Betreiber', protokolle: true }, kr_k3: { kunde: 'k3', rolle: 'Hausverwaltung', protokolle: true }, zone: '2',
            notiz: 'Schlüssel beim <b>Pförtner</b>, Zugang nur mit Sicherheitsschuhen',
            kontakte: [{ name: 'Herr Krause', funktion: 'Hausmeister', telefon: '0511 12 34-56', email: 'krause@musterbau.example', haupt: true }] }); }""")
        pg.wait_for_timeout(600)

        # ---------- E3: Suche
        pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); warte(pg, ZEILEN + " >= 6")
        for wort, was in (("krause", "Ansprechpartner vor Ort"), ("0511123456", "Telefonnummer ohne Leerzeichen"), ("hauptstr", "Anschrift des Kunden"),
                          ("pförtner", "Hinweis zum Objekt"), ("petra projekt", "Ansprechpartner des Kunden"), ("pförtnerloge", "Standort der Zentrale")):
            n, t = suche(pg, wort)
            L.pruefe(n == 1 and "BMZ Halle" in t, "Suche „%s“ findet die Anlage über: %s" % (wort, was), n)
        n, t = suche(pg, "nordstadt")
        L.pruefe(n == 2 and "BMZ Halle" in t and "EMA Betriebshof" in t, "Suche nach der Hausverwaltung findet auch das Objekt, mit dem sie nur verbunden ist", n)
        n, t = suche(pg, "becker")
        L.pruefe(n == 0 and pg.locator('#haupt [data-a="ueOhneVertrag"]').count() >= 1, "Treffer ohne Wartungsvertrag: Knopf „anzeigen“ statt Filter suchen", t[-200:])
        pg.locator('#haupt [data-a="ueOhneVertrag"]').first.click(); pg.wait_for_timeout(500)
        L.pruefe(pg.evaluate(ZEILEN) == 1 and "BMA Werkstatt" in pg.inner_text("table.ue") and pg.input_value("#ue-suche") == "becker"
                 and pg.eval_on_selector('select[data-c="ueFilter"]', "e => e.value") == "ohnevertrag", "„anzeigen“ zeigt die Anlage ohne Vertrag, die Suche bleibt stehen", pg.inner_text("#haupt")[-200:])
        pg.select_option('select[data-c="ueFilter"]', ""); suche(pg, "")
        # ---------- E17: Objekt als Verweis
        L.pruefe(pg.locator('table.ue a[href="#/objekt/o1"]').count() == 1, "Übersicht: Objektname ist ein Verweis auf die Objektseite")
        # ---------- E5: ein Aussehen für Verweise
        FARBE = "s => { const e = document.querySelector(s); return e ? getComputedStyle(e).color : ''; }"
        f_anlage, f_kunde = pg.evaluate(FARBE, 'table.ue a[href^="#/anlage/"]'), pg.evaluate(FARBE, "table.ue a.kundelink")
        L.pruefe(f_anlage and f_anlage == f_kunde, "Übersicht: Kunde und Anlage in derselben Verweisfarbe", (f_anlage, f_kunde))

        # ---------- E4: Rollposition beim Zurückkommen
        pg.set_viewport_size({"width": 390, "height": 600}); pg.goto(U.host + "/#/mein"); pg.wait_for_timeout(400)
        pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); pg.wait_for_timeout(400)
        hoehe = pg.evaluate("document.documentElement.scrollHeight")
        pg.evaluate("scrollTo(0, 400)"); pg.wait_for_timeout(300); y0 = pg.evaluate("scrollY")
        pg.evaluate("""[...document.querySelectorAll('table.ue a[href^="#/anlage/"]')].find(a => a.getBoundingClientRect().top > 80).click()"""); warte(pg, "location.hash.startsWith('#/anlage/')")
        pg.wait_for_timeout(500)
        L.pruefe(hoehe > 1100 and y0 == 400 and pg.evaluate("scrollY") == 0, "neue Seite beginnt oben", (hoehe, y0, pg.evaluate("scrollY")))
        pg.evaluate("scrollTo(0, 250)"); pg.wait_for_timeout(300)
        pg.go_back(); warte(pg, "location.hash === '#/'"); pg.wait_for_timeout(700)
        L.pruefe(abs(pg.evaluate("scrollY") - 400) <= 4, "Zurück in die Übersicht: Rollposition wiederhergestellt", pg.evaluate("scrollY"))
        pg.go_forward(); warte(pg, "location.hash.startsWith('#/anlage/')"); pg.wait_for_timeout(700)
        L.pruefe(abs(pg.evaluate("scrollY") - 250) <= 4, "Vorwärts in die Anlage: Rollposition wiederhergestellt", pg.evaluate("scrollY"))
        pg.go_back(); warte(pg, "location.hash === '#/'"); pg.wait_for_timeout(500)
        pg.goto(U.host + "/#/kunde/k2"); pg.wait_for_selector("#kd-objekte"); pg.wait_for_timeout(400)
        L.pruefe(pg.evaluate("scrollY") == 0, "ein neu geöffneter Kunde beginnt oben", pg.evaluate("scrollY"))

        # ---------- E6/E7: Kundenseite (Handybreite)
        pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("#kd-vertraege").count() == 0, "Kundenseite: keine zweite Liste „Anlagen mit Wartungsvertrag“")
        hrefs = pg.evaluate("[...document.querySelectorAll('#haupt a[href^=\"#/anlage/\"]')].map(a => a.getAttribute('href'))")
        L.pruefe(len(hrefs) == 5 and len(set(hrefs)) == 5, "Kundenseite: jede Anlage steht genau einmal (5 Anlagen an 3 Objekten)", hrefs)
        yo, ys = pg.evaluate(Y, "#kd-objekte"), pg.evaluate(Y, "#kd-adressen")
        L.pruefe(0 < yo < 600 and ys > yo, "Kundenseite: Objekte stehen auf dem ersten Bildschirm, vor den weiteren Adressen (Handy)", (yo, ys))
        L.pruefe("Ihmeplatz 2, 30449 Hannover" in pg.inner_text("#kd-kopf"), "Kundenseite: Anschrift steht im Kopf", pg.inner_text("#kd-kopf"))
        z6, z7 = pg.locator("#kd-objekte li", has_text="BMA Betriebshof").inner_text(), pg.locator("#kd-objekte li", has_text="EMA Betriebshof").inner_text()
        L.pruefe("Vertrag" in z6 and "Vertrag bei" not in z6, "Anlage mit Vertrag bei diesem Kunden trägt die Marke „Vertrag“", z6)
        L.pruefe("Vertrag bei Hausverwaltung Nordstadt" in z7, "Anlage mit Vertrag bei einem anderen Kunden nennt ihn", z7)
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Kundenseite ragt am Handy nicht über den Rand")
        pg.goto(U.host + "/#/kunde/k3"); pg.wait_for_selector("#kd-objekte"); pg.wait_for_timeout(400)
        t3h = pg.inner_text("#kd-objekte"); pg.locator("#kd-objekte .ld-e", has_text="Betriebshof Glocksee").click()      # Objekte als Liste, Einzelheiten nur vom gewählten (25.12.2026)
        t3 = pg.inner_text("#kd-objekte")
        L.pruefe("Betriebshof Glocksee" in t3 and "Vertragskunde" in t3 and "EMA Betriebshof" in t3 and "BMA Betriebshof" not in t3,
                 "nur Vertragskunde, mit dem Objekt nicht verbunden: Objekt erscheint mit „Vertragskunde“ und nur seiner Anlage", t3)
        L.pruefe("Musterbau Halle" in t3h and "Hausverwaltung" in t3h, "verbundenes Objekt weiter mit Rolle", t3h)
        pg.goto(U.host + "/#/kunde/k5"); pg.wait_for_selector("#kd-objekte"); pg.wait_for_timeout(400)
        L.pruefe("ohne Wartungsvertrag" in pg.locator("#kd-objekte li", has_text="BMA Werkstatt").inner_text(), "Anlage ohne Wartungsvertrag ist so gekennzeichnet")
        L.pruefe(pg.locator("#kd-adressen").count() == 1 and pg.locator("#kd-kontakte").count() == 1 and pg.locator('[data-a="kdAdresse"]').count() == 1 and pg.locator('[data-a="kdKontakt"]').count() == 1,
                 "leere Adressen und Ansprechpartner bleiben anlegbar")

        # ---------- E10/E11: Objektseite
        pg.goto(U.host + "/#/objekt/o1"); pg.wait_for_selector("#ob-kontakte"); pg.wait_for_timeout(400)
        L.pruefe(pg.locator("#ob-hinweis").count() == 1 and "Schlüssel beim <b>Pförtner</b>" in pg.inner_text("#ob-hinweis") and pg.locator("#ob-hinweis b").count() == 0,
                 "Objektseite: Hinweis zum Objekt steht da, HTML darin erscheint als Text", pg.inner_text("#haupt")[:300])
        L.pruefe("Fahrzone 2" in pg.inner_text("#ob-kopf"), "Objektseite: Fahrzone im Kopf", pg.inner_text("#ob-kopf") if pg.locator("#ob-kopf").count() else None)
        ys = [pg.evaluate(Y, s) for s in ("#ob-hinweis", "#ob-kontakte", "#ob-anlagen", "#ob-kunden", "#ob-tab")]
        L.pruefe(all(y > 0 for y in ys) and ys == sorted(ys), "Objektseite: Hinweis → Ansprechpartner → Anlagen → Kunden → TAB", ys)
        L.pruefe(0 < ys[1] < 650, "Objektseite: Ansprechpartner auf dem ersten Bildschirm (Handy)", ys[1])
        L.pruefe(pg.locator("#ob-anlagen .qfelder .q").count() >= 1, "Objektseite: Anlagen mit Wartungsfeldern")
        L.pruefe(pg.evaluate(FARBE, "#ob-anlagen a b") == pg.evaluate(FARBE, "#ob-kunden a") and pg.evaluate("getComputedStyle(document.querySelector('#ob-anlagen a small')).textDecorationLine") == "none",
                 "Objektseite: Anlage in der Verweisfarbe, Zusatztext nicht unterstrichen", pg.evaluate(FARBE, "#ob-anlagen a b"))
        f_objekt = pg.evaluate(FARBE, "#ob-anlagen a b")
        pg.goto(U.host + "/#/objekt/o2"); pg.wait_for_selector("#ob-kontakte"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("#ob-hinweis").count() == 0 and "Fahrzone 3" in pg.inner_text("#ob-kopf"), "Objekt ohne Hinweis: kein leeres Feld")
        pg.goto(U.host + "/#/objekt/o4"); pg.wait_for_selector("#ob-kontakte"); pg.wait_for_timeout(300)
        L.pruefe("Fahrzone" not in pg.inner_text("#ob-kopf"), "Objekt ohne Fahrzone: keine leere Angabe", pg.inner_text("#ob-kopf"))
        pg.click('[data-a="objektBearb"]'); pg.wait_for_selector("dialog[open] #f-notiz")
        L.pruefe("Hinweis zum Objekt" in pg.inner_text("dialog[open]") and "nur hier sichtbar" not in pg.inner_text("dialog[open]"), "Objekt bearbeiten: Feld heißt „Hinweis zum Objekt“")
        pg.fill("dialog[open] #f-notiz", "Tor 3 klingeln"); pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_selector("#ob-hinweis")
        L.pruefe(hol(pg, "o4").get("notiz") == "Tor 3 klingeln" and "Tor 3 klingeln" in pg.inner_text("#ob-hinweis"), "neuer Hinweis wird gespeichert und sofort gezeigt")

        # ---------- E5: dieselbe Verweisfarbe auf der Kundenseite · E17: Objekt im Pfad der Anlage
        pg.goto(U.host + "/#/kunde/k2"); pg.wait_for_selector("#kd-objekte"); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate(FARBE, "#kd-objekte .kd-anlagen a b") == f_objekt == f_anlage, "Anlage auf Kundenseite, Objektseite und in der Übersicht in derselben Farbe",
                 (pg.evaluate(FARBE, "#kd-objekte .kd-anlagen a b"), f_objekt, f_anlage))
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#haupt h1")
        L.pruefe(pg.locator('.pfad a[href="#/objekt/o1"]').count() == 1, "Anlage: Objekt im Pfad ist ein Verweis")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
