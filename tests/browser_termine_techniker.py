"""Browsertest – Termine aus Aufträgen im Kalender der betroffenen Techniker (30.12.2026): mehrere Techniker, je Anlage, Verschieben, Wechsel, Löschen, Rechte.
Aufruf: python tests/browser_termine_techniker.py   (BILD=<Ordner> für Bildschirmfotos)"""
import sys, os, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok
from plausi_helfer import abschnitt_fuer, auf, fehler, zu, fuell

L = Lauf("Termine im Kalender der Techniker"); abschnitt = abschnitt_fuer(L)
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
T0 = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
U = aufbauen(weitere=(
    E("a2", "anlage", {"objekt": "o1", "typ": "SAA", "bez": "Sprachalarmanlage"}),
    E("auK", "auftrag", {"anlage": "a1", "anlagen": ["a1", "a2"], "nummer": "K-1", "titel": "Kalender", "datum": T0(0), "status": "Beauftragt", "techniker": ["Ada Admin", "Bob Bau"], "positionen": [],
                         "at_a2": {"anlage": "a2", "techniker": ["Tom Tech"], "haupt": ""}}),
    E("tOhne", "termin", {"anlage": "a1", "auftrag": "auK", "art": "Besprechung", "datum": T0(0), "zeit": "07:00", "techniker": "", "jahr": 2027, "quartal": "", "erledigt": False}),
))
D = "dialog[open] "; weg = lambda pg: (warte(pg, "!document.querySelector('dialog[open]')"), pg.wait_for_timeout(200))
namen = lambda pg: pg.eval_on_selector_all(D + "[data-zuwname]", "e => e.map(x => x.value)")
finde = lambda pg, art: [x for x in liste(pg, "termin") if x.get("art") == art]


def kalender(pg, tech, tid):
    """Steht der Termin im Kalender dieses Technikers?"""
    pg.goto(U.host + "/#/heute"); pg.goto(U.host + "/#/kalender"); pg.wait_for_selector("table.kalender"); 
    if tech not in pg.eval_on_selector_all('[data-c="kaTech"] option', "e => e.map(x => x.value || x.textContent)"): return False      # ohne Termine nicht in der Auswahl
    pg.select_option('[data-c="kaTech"]', tech); pg.wait_for_timeout(100)
    return pg.locator('table.kalender .kterm[data-id="%s"]' % tid).count() > 0


try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)
        pg.goto(U.host + "/#/kalender"); pg.wait_for_selector("table.kalender")

        with abschnitt(pg, "Alle Techniker des Auftrags"):
            auf(pg, ["terminfenster.js:terminDialog", [None, {"auftrag": "auK", "anlage": "a1"}]])
            L.pruefe(namen(pg) == ["Ada Admin", "Bob Bau"], "alle Techniker des Auftrags stehen schon im Termin", namen(pg))
            if os.environ.get("BILD"): fuell(pg, art="Montage", bisDatum=T0(1)); pg.set_viewport_size({"width": 390, "height": 1100}); pg.locator("dialog[open]").last.screenshot(path=os.path.join(os.environ["BILD"], "techniker-handy.png")); pg.set_viewport_size({"width": 1300, "height": 950}); pg.locator("dialog[open]").last.screenshot(path=os.path.join(os.environ["BILD"], "techniker.png")); fuell(pg, bisDatum="")
            fuell(pg, art="Montage", datum=T0(0), zeit="09:00", bis="12:00"); ok(pg); weg(pg); t = finde(pg, "Montage")[0]
            L.pruefe(t["techniker"] == ["Ada Admin", "Bob Bau"], "beide gespeichert", t)
            L.pruefe([kalender(pg, x, t["id"]) for x in ("Ada Admin", "Bob Bau", "Tom Tech", "*")] == [True, True, False, True], "Kalender: bei beiden Technikern und unter „Nur meine Termine“, sonst nicht")
            L.pruefe(kalender(pg, "Bob Bau", "tOhne") and not kalender(pg, "Tom Tech", "tOhne"), "Termin ohne Techniker: steht bei den Technikern des Auftrags")
            if os.environ.get("BILD"): kalender(pg, "Bob Bau", t["id"]); pg.screenshot(path=os.path.join(os.environ["BILD"], "kalender-techniker.png"))
            pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#haupt h1"); pg.wait_for_timeout(300); L.pruefe("Besprechung" in pg.inner_text("#haupt"), "Mein Bereich: auch der Termin ohne eingetragenen Techniker", pg.inner_text("#haupt")[:400])

        with abschnitt(pg, "Je Anlage, Überschneidung, mehrere Zeilen"):
            auf(pg, ["terminfenster.js:terminDialog", [None, {"auftrag": "auK", "anlage": "a2"}]])
            L.pruefe(namen(pg) == ["Tom Tech"], "Anlage mit eigener Zuweisung: deren Techniker", namen(pg))
            pg.click(D + "[data-zuwplus]"); pg.locator(D + "[data-zuwname]").last.fill("Bob Bau"); fuell(pg, art="Lieferung", datum=T0(0), zeit="10:00", bis="11:00"); pg.wait_for_timeout(150)
            h = pg.inner_text(D + ".tz-plan"); L.pruefe("Bob Bau auch eingetragen" in h and "Montage" in h, "Überschneidung nennt den Techniker", h)
            pg.locator(D + "[data-zuwweg]").last.click(); pg.wait_for_timeout(150); L.pruefe("Montage" not in pg.inner_text(D + ".tz-plan") and namen(pg) == ["Tom Tech"], "Techniker entfernt: Hinweis entfällt")
            ok(pg); weg(pg); l = finde(pg, "Lieferung")[0]; L.pruefe(l["techniker"] == "Tom Tech" and kalender(pg, "Tom Tech", l["id"]) and not kalender(pg, "Bob Bau", l["id"]), "nur bei Tom im Kalender", l)

        with abschnitt(pg, "Anlage im Fenster gewechselt"):
            auf(pg, ["terminfenster.js:terminDialog", [None, {"auftrag": "auK", "anlage": "a1"}]]); pg.check(D + "#te-an-a2"); L.pruefe(namen(pg) == ["Ada Admin", "Bob Bau", "Tom Tech"], "weitere Anlage: deren Techniker kommt dazu", namen(pg)); pg.uncheck(D + "#te-an-a1"); L.pruefe(namen(pg) == ["Tom Tech"], "andere Anlage: Vorschlag zieht mit", namen(pg))
            pg.fill(D + "#te-techniker", "Eva Elektro"); pg.check(D + "#te-an-a1"); L.pruefe(namen(pg) == ["Eva Elektro"], "selbst gewählter Techniker bleibt", namen(pg)); zu(pg)

        with abschnitt(pg, "Verschieben und Technikerwechsel"):
            auf(pg, ["A.kaTermin", {"id": t["id"]}]); fuell(pg, datum=T0(0), zeit="13:00", bis="15:00"); ok(pg); weg(pg)
            L.pruefe(kalender(pg, "Bob Bau", t["id"]) and "13:00" in pg.inner_text('table.kalender .kterm[data-id="%s"]' % t["id"]), "verschoben: gilt auch in Bobs Kalender")
            speichere(pg, "termin", "tAlt", {"anlage": "a1", "auftrag": "auK", "art": "Begehung", "datum": T0(-3), "techniker": ["Ada Admin", "Bob Bau"], "jahr": 2026, "quartal": "", "erledigt": False})
            pg.evaluate("async () => { const m = await import('./js/anlage.js'); m.auftragDialog('auK', 'a1'); }"); pg.wait_for_selector(D + "#f-techniker"); pg.locator(D + '[data-zuw="f-techniker"] [data-zuwname]').last.fill("Eva Elektro"); ok(pg); pg.wait_for_timeout(300); weg(pg)
            L.pruefe(hol(pg, t["id"])["techniker"] == ["Ada Admin", "Eva Elektro"] and hol(pg, "tAlt")["techniker"] == ["Ada Admin", "Bob Bau"], "Techniker im Auftrag gewechselt: kommende Termine folgen, vergangene bleiben", hol(pg, t["id"]))
            L.pruefe(kalender(pg, "Eva Elektro", t["id"]) and kalender(pg, "Eva Elektro", "tOhne") and hol(pg, l["id"])["techniker"] == "Tom Tech", "Eva sieht die Termine; Anlage mit eigener Zuweisung unverändert")
            speichere(pg, "auftrag", "auK", {}); pg.goto(U.host + "/#/auftrag/auK/anlagen"); pg.evaluate("async () => { const m = await import('./js/terminzeit.js'), s = await import('./js/speicher.js'), v = { ...s.hol('auK') }; s.speichere('auftrag', 'auK', { at_a2: { anlage: 'a2', techniker: ['Bob Bau'], haupt: '' } }); m.termineNachziehen(v, s.hol('auK')); }")
            L.pruefe(hol(pg, l["id"])["techniker"] == "Bob Bau", "Techniker einer Anlage gewechselt: deren Termin folgt", hol(pg, l["id"]))

        with abschnitt(pg, "Löschen"):
            auf(pg, ["A.kaTermin", {"id": t["id"]}]); pg.click(D + 'button[value="weg"]'); pg.wait_for_timeout(200); ok(pg); weg(pg)
            L.pruefe(not kalender(pg, "Eva Elektro", t["id"]) and not kalender(pg, "Ada Admin", t["id"]), "gelöscht: bei keinem mehr im Kalender")

        with abschnitt(pg, "Anforderung im Einsatz"):
            speichere(pg, "einsatz", "eK", {"anlage": "a1", "auftrag": "auK", "art": "instandsetzung", "status": "offen", "techniker": "Ada Admin", "datum": T0(0), "anforderungen": []})
            pg.goto(U.host + "/#/einsatz/eK"); pg.wait_for_timeout(500); pg.evaluate("async () => { (await import('./js/kern.js')).A.esAfNeu(); }"); pg.wait_for_selector(D + "#f-termin"); fuell(pg, t="Aufzug", termin=T0(0), zustaendig=""); ok(pg); weg(pg)
            x = [y for y in liste(pg, "termin") if y.get("vorgang") == "eK"]; L.pruefe(len(x) == 1 and x[0]["auftrag"] == "auK" and kalender(pg, "Eva Elektro", x[0]["id"]), "Termin einer Anforderung gehört zum Auftrag und steht bei dessen Technikern", x)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
