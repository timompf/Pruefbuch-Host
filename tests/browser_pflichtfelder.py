"""Browsertest – Pflicht und „optional“ in allen Fenstern (30.12.2026): Kennzeichnung, sinnvolle Pflichtfelder, ältere Datensätze bleiben speicherbar.
Aufruf: python tests/browser_pflichtfelder.py   (BILD=<Ordner> für Bildschirmfotos)"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte, ok
from plausi_helfer import abschnitt_fuer, auf, fehler, zu, fuell

L = Lauf("Pflicht und optional"); abschnitt = abschnitt_fuer(L)
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(weitere=(
    E("auAlt", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "ALT-1", "titel": "Alt", "datum": "2026-01-05", "status": "", "techniker": "", "positionen": []}),
    E("mAlt", "mangel", {"anlage": "a1", "text": "Alter Mangel", "datum": "2026-01-05", "status": "offen", "art": "", "von": ""}),
))
D = "dialog[open] "; weg = lambda pg: (warte(pg, "!document.querySelector('dialog[open]')"), pg.wait_for_timeout(200))
# Beschriftung (mit Zusatz) je Feldname und Überschriften des obersten Fensters
NAMEN = "() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); return [...d.querySelectorAll('.feld > span:first-child, .feld > legend')].filter(x => x.offsetParent).map(x => x.textContent.replace(/\\s+/g, ' ').trim()); }"
KOEPFE = "() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); return [...d.querySelectorAll('h3, .sd-teil > legend')].filter(x => x.offsetParent).map(x => x.textContent.replace(/\\s+/g, ' ').trim()); }"


def bild(pg, name):
    o = os.environ.get("BILD")
    if not o: return
    for g, w, h in (("pc", 1200, 1900), ("handy", 390, 2900)):
        pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(150); pg.locator("dialog[open]").last.screenshot(path=os.path.join(o, f"{name}-{g}.png"))
    pg.set_viewport_size({"width": 1400, "height": 900})


def hat(pg, *soll):
    ist = pg.evaluate(NAMEN); fehlt = [s for s in soll if s not in ist]; L.pruefe(not fehlt, "gekennzeichnet: " + ", ".join(soll), (fehlt, ist))


def sollte(pg, *namen):
    ist = pg.evaluate(NAMEN); falsch = [n for n in namen if n not in ist]; L.pruefe(not falsch, "sollte ausgefüllt werden, ohne Zusatz: " + ", ".join(namen), (falsch, ist))


try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)

        with abschnitt(pg, "Auftrag anlegen"):
            auf(pg, ["anlage.js:auftragDialog", [None, "a1"]]); pg.wait_for_timeout(200)
            hat(pg, "Auftragsart *", "Stand *", "Titel *", "Grund des Besuches *", "Beschreibung / Leistung leer: es gilt der Titel", "Kunde des Auftrags leer: Kunde der Anlage", "Rechnungsadresse leer: wie Kunde",
                "Techniker leer: noch nicht eingeteilt", "Fahrzone leer: aus dem Objekt", "Besonderheiten optional", "Frist optional")
            K = pg.evaluate(KOEPFE); L.pruefe(any(k.endswith("Positionen optional") for k in K), "Positionen: Zusatz an der Überschrift", K)
            H = 'dialog[open] [data-augrund="%s"]'
            L.pruefe(pg.is_checked(H % "Weitere"), "Grund des Besuches ist vorbelegt")
            pg.check(H % "Inspektion/Wartung"); L.pruefe(not pg.is_checked(H % "Weitere"), "eigene Wahl ersetzt „Weitere“")
            pg.check(H % "Störungsbeseitigung"); L.pruefe(pg.is_checked(H % "Inspektion/Wartung"), "mehrere Gründe bleiben möglich")
            bild(pg, "auftrag")
            pg.uncheck(H % "Störungsbeseitigung"); pg.uncheck(H % "Inspektion/Wartung"); fuell(pg, titel="Pflicht")
            m = fehler(pg); L.pruefe("Grund des Besuches" in m, "ohne Grund: Meldung", m)
            pg.check(H % "Weitere"); pg.locator(D + "[data-zuwname]").first.fill("")
            m = fehler(pg); L.pruefe("Kein Techniker" in m and "Kalender" in m, "ohne Techniker: Rückfrage", m)
            ok(pg); weg(pg); L.pruefe([x["grund"] for x in liste(pg, "auftrag") if x.get("titel") == "Pflicht"] == [["Weitere"]], "danach gespeichert")

        with abschnitt(pg, "Ältere Datensätze"):
            auf(pg, ["anlage.js:auftragDialog", ["auAlt", "a1"]]); pg.wait_for_timeout(200)
            hat(pg, "Stand fehlt noch", "Grund des Besuches fehlt noch"); fuell(pg, titel="Alt neu"); ok(pg); weg(pg)
            L.pruefe(hol(pg, "auAlt")["titel"] == "Alt neu", "Auftrag ohne Stand, Grund und Techniker bleibt speicherbar")
            auf(pg, ["anlage.js:mangelDialog", ["a1", hol(pg, "mAlt")]]); hat(pg, "Mangelart fehlt noch", "Festgestellt von fehlt noch"); fuell(pg, text="Alter Mangel, ergänzt"); ok(pg); weg(pg)
            L.pruefe(hol(pg, "mAlt")["text"].endswith("ergänzt"), "Mangel ohne Art und Name bleibt speicherbar")

        with abschnitt(pg, "Mangel und andere Fenster"):
            auf(pg, ["anlage.js:mangelDialog", ["a1"]]); hat(pg, "Mangelart *", "Festgestellt von *", "Herkunft optional", "Foto optional"); bild(pg, "mangel"); sollte(pg, "Meldergruppe", "Melder-Nummer")
            fuell(pg, text="Neu", art=""); m = fehler(pg); L.pruefe("Mangelart" in m, "neuer Mangel ohne Art: Meldung", m); zu(pg)
            auf(pg, ["app.js:kundeDialog", []]); hat(pg, "Kunde (Name) *"); sollte(pg, "Telefon (Zentrale)", "E-Mail"); bild(pg, "kunde"); zu(pg)
            pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.wait_for_timeout(500); pg.evaluate("() => { import('./js/kern.js').then(k => k.A.netzNeu({ dataset: {} })); }"); pg.wait_for_selector(D + ".feld"); sollte(pg, "Akku-Hersteller", "Akkutyp", "Kapazität je Akku (Ah)"); bild(pg, "netzteil"); zu(pg)

        with abschnitt(pg, "Drei Stufen, wechselnde Felder"):
            pg.evaluate("""() => import('./js/kern.js').then(K => { K.dialog('Probe', '<div class="raster">' + K.felder([['a', 'Eins'], ['b', 'Bemerkung'], ['c', 'Drei', 'text', { optional: true }]]) + '</div>'); })"""); pg.wait_for_selector(D + "#f-a")
            L.pruefe(pg.evaluate(NAMEN) == ["Eins", "Bemerkung optional", "Drei optional"], "„optional“ nur an Nebensächlichem", pg.evaluate(NAMEN)); zu(pg)
            pg.evaluate("""() => import('./js/kern.js').then(K => { K.dialog('Probe', '<h3>Pflicht</h3><div class="raster">' + K.felder([['a', 'Eins', 'text', { pflicht: true }], ['b', 'Notiz']]) + '</div><h3>Frei</h3><div class="raster">' + K.felder([['c', 'Kürzel'], ['w', 'Wahl', 'wahl', { werte: ['x'] }], ['h', 'Haken', 'check']]) + '</div>'); })"""); pg.wait_for_selector(D + "#f-a")
            L.pruefe(pg.evaluate(NAMEN) == ["Eins *", "Notiz optional", "Kürzel optional", "Wahl"] and pg.evaluate(KOEPFE) == ["Pflicht", "Frei"], "drei Stufen nebeneinander, nichts an der Überschrift", (pg.evaluate(NAMEN), pg.evaluate(KOEPFE)))
            pg.evaluate("() => { document.querySelector('dialog[open] #f-c').required = true; }"); pg.wait_for_timeout(80)
            L.pruefe(pg.evaluate(KOEPFE) == ["Pflicht", "Frei"] and pg.evaluate(NAMEN)[-2:] == ["Kürzel *", "Wahl"], "ändert sich das Formular, zieht die Kennzeichnung nach", (pg.evaluate(NAMEN), pg.evaluate(KOEPFE)))
            L.pruefe(pg.get_by_label("Notiz optional").count() == 1, "Vorlesegerät: Zusatz gehört zum Namen des Feldes"); zu(pg)
            pg.evaluate("""() => import('./js/kern.js').then(K => { K.dialog('Probe', '<fieldset><legend>Auswahl *</legend><label class="check"><input type="checkbox"> x</label><div class="raster">' + K.felder([['a', 'Eins'], ['b', 'Notiz']]) + '</div></fieldset>'); })"""); pg.wait_for_selector(D + "#f-a")
            L.pruefe(pg.evaluate(NAMEN) == ["Eins", "Notiz optional"], "Pflicht am Abschnitt: Felder darin einzeln", pg.evaluate(NAMEN)); zu(pg)
            pg.evaluate("""() => import('./js/kern.js').then(K => { K.dialog('Probe', '<div class="raster">' + K.felder([['a', 'Eins'], ['b', 'Zwei']]) + '</div>'); })"""); pg.wait_for_selector(D + "#f-a")
            pg.evaluate("() => { const e = document.querySelector('dialog[open] #f-a'); e.dataset.auto = '1'; e.required = true; }"); pg.wait_for_timeout(80)
            L.pruefe(pg.locator(D + "#f-a").count() == 1, "Nachziehen entfernt nur die eigene Kennzeichnung, nie ein Feld"); zu(pg)
            auf(pg, ["objekt.js:verbindenDialog", [{"oid": "o1"}]]); hat(pg, "Kunde *", "Rolle leer: Sonstiges"); zu(pg)
        b.close()
finally:
    U.ende()
L.ende()
