"""Browsertest – angenommene Vorschläge vom 28.12.2026: gemeinsame Terminart-Liste, eigener Termin über mehrere Tage, Rückfrage ab 10 h am Tag
und bei neuem Auftrag mit dem Stand „Abgeschlossen“.
Aufruf: python tests/browser_terminarten.py"""
import sys, os, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import waehle, Lauf, aufbauen, browser, hol, liste, speichere, warte, ok
from plausi_helfer import abschnitt_fuer, auf, fehler, zu, fuell

L = Lauf("Terminarten, mehrtägige Termine, Rückfragen")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
HEUTE = datetime.date.today(); T = lambda n: (HEUTE + datetime.timedelta(days=n)).isoformat()
AU = {"anlage": "a1", "anlagen": ["a1"], "nummer": "T-1", "titel": "Auftrag", "datum": T(-5), "status": "Beauftragt", "techniker": "Ada Admin", "positionen": []}
U = aufbauen(weitere=(
    E("listen", "einstellung", {"terminzweck": ["Wartung", "Nachschau", "Sonstiges"]}),
    E("auA", "auftrag", AU), E("auB", "auftrag", dict(AU, nummer="T-2")),
    E("tAlt", "termin", {"anlage": "", "titel": "Alttermin", "art": "Angebot / Begehung", "datum": T(1), "techniker": "Ada Admin", "erledigt": False}),
    E("b1", "buchung", {"typ": "stunde", "auftrag": "auB", "datum": T(0), "techniker": "Ada Admin", "std": 6, "fahrzeit": 1}),
))
D = "dialog[open] "
abschnitt = abschnitt_fuer(L)
werte = lambda pg, k: pg.evaluate("k => { const f = [...document.querySelectorAll(`dialog[open] [data-k=\"${k}\"]`)].filter(e => e.offsetParent).at(-1); return [...(f.tagName === 'SELECT' ? f.options : document.getElementById(f.dataset.liste).options)].map(o => o.value).filter(Boolean); }", k)
weg = lambda pg: (warte(pg, "!document.querySelector('dialog[open]')"), pg.wait_for_timeout(250))

try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)
        gehe = lambda h, s: (zu(pg), pg.goto(U.host + "/#" + h), pg.wait_for_selector(s))

        with abschnitt(pg, "Eine Liste für alle Termine"):
            gehe("/kalender", "table.kalender")
            auf(pg, ["terminfenster.js:terminDialog", [None, {"anlage": "a1"}]]); an = werte(pg, "art"); zu(pg)
            auf(pg, ["terminfenster.js:terminDialog", [None, {"auftrag": "auA"}]]); at = werte(pg, "art"); zu(pg)
            auf(pg, ["terminfenster.js:terminDialog", []]); ei = werte(pg, "art"); zu(pg)
            L.pruefe(an == at == ["Wartung", "Nachschau", "Besprechung", "Schulung", "Werkstatt", "Sonstiges"], "Termin an der Anlage und im Auftrag: dieselbe Liste, ohne Abwesenheit", [an, at])
            L.pruefe(ei == ["Nachschau", "Besprechung", "Schulung", "Werkstatt", "Urlaub / Abwesenheit", "Sonstiges"], "eigener Termin: dieselbe Liste, ohne Wartung", ei)
            auf(pg, ["A.kaTermin", {"id": "tAlt"}]); L.pruefe(pg.input_value(D + "#te-art") == "Angebot / Begehung", "ältere Terminart bleibt stehen"); zu(pg)

        with abschnitt(pg, "Terminarten in den Einstellungen"):
            gehe("/einstellungen/kataloge/listen", "#le-ll"); waehle(pg, "#le-ll", "terminart")
            L.pruefe("Urlaub / Abwesenheit" in pg.locator("#le-le label").all_text_contents(), "Auswahlliste „Terminarten“ mit allen Einträgen", pg.locator("#le-le label").all_text_contents())
            waehle(pg, "#le-le", label="Werkstatt")
            pg.evaluate("import('./js/app.js').then(m => m.neuZeichnen())"); pg.wait_for_timeout(150)      # Abgleich im Hintergrund zeichnet die Seite neu
            L.pruefe(pg.evaluate("document.querySelector('#le-le input:checked')?.closest('label').textContent.trim()") == "Werkstatt", "gewählter Eintrag bleibt beim Neuzeichnen gewählt")
            pg.click('[data-a="leL"][data-w="weg"]'); pg.wait_for_timeout(200)
            if pg.locator("dialog[open]").count(): ok(pg)
            pg.click('[data-a="leSpeichern"][data-k="l"]'); pg.wait_for_timeout(300)
            auf(pg, ["terminfenster.js:terminDialog", []]); L.pruefe("Werkstatt" not in werte(pg, "art") and "Schulung" in werte(pg, "art"), "entfernte Terminart ist weg und kommt nicht zurück", werte(pg, "art")); zu(pg)

        with abschnitt(pg, "Eigener Termin über mehrere Tage"):
            gehe("/kalender", "table.kalender")
            pg.evaluate("async () => (await import('./js/kern.js')).A.kaMonat({ dataset: { s: '0' } })")
            m = HEUTE.replace(day=1); e = (m + datetime.timedelta(days=32)).replace(day=1); von = e - datetime.timedelta(days=2); bis = e + datetime.timedelta(days=1)      # über den Monatswechsel
            auf(pg, ["A.kaNeu", {}]); fuell(pg, titel="Winterurlaub", art="Urlaub / Abwesenheit", datum=von.isoformat(), bisDatum=(von - datetime.timedelta(days=1)).isoformat())
            L.pruefe("vor dem" in fehler(pg), "letzter Tag vor dem ersten: abgewiesen")
            fuell(pg, bisDatum=(von + datetime.timedelta(days=370)).isoformat()); L.pruefe("371 Tage" in fehler(pg), "sehr langer Zeitraum: Rückfrage")
            fuell(pg, bisDatum=bis.isoformat()); ok(pg); weg(pg)
            t = [x for x in liste(pg, "termin") if x.get("titel") == "Winterurlaub"]
            L.pruefe(len(t) == 1 and t[0]["bisDatum"] == bis.isoformat(), "ein Termin mit erstem und letztem Tag", t)
            L.pruefe(pg.locator('table.kalender .kterm[data-id="%s"]' % t[0]["id"]).count() == 2, "Kalender: an jedem Tag des Monats", pg.locator("table.kalender").inner_text())
            pg.click('[data-a="kaMonat"][data-s="1"]'); pg.wait_for_timeout(200)
            L.pruefe(pg.locator('table.kalender .kterm[data-id="%s"]' % t[0]["id"]).count() == 2, "Kalender: auch im Folgemonat")
            gehe("/termine", "table.k-termin"); pg.fill('[data-c="teAb"]', bis.isoformat()); pg.wait_for_timeout(300)
            z = pg.locator("tr", has_text="Winterurlaub"); L.pruefe(z.count() == 1 and "bis" in z.inner_text() and bis.strftime("%d.%m.%Y") in z.inner_text(), "Terminliste: Zeitraum, sichtbar bis zum letzten Tag", z.all_inner_texts())
            speichere(pg, "termin", t[0]["id"], {"datum": T(-2), "bisDatum": T(0)}); gehe("/mein", '[data-termin="%s"]' % t[0]["id"])
            L.pruefe("bis" in pg.inner_text('[data-termin="%s"]' % t[0]["id"]), "Mein Bereich: laufende Abwesenheit mit Zeitraum", pg.inner_text('[data-termin="%s"]' % t[0]["id"]))
            auf(pg, ["A.kaTermin", {"id": t[0]["id"]}]); L.pruefe(pg.input_value(D + "#te-bisDatum") == T(0), "Bearbeiten zeigt den letzten Tag"); fuell(pg, bisDatum=""); ok(pg); weg(pg)
            L.pruefe(not hol(pg, t[0]["id"]).get("bisDatum"), "ohne letzten Tag wieder eintägig")

        with abschnitt(pg, "Ab 10 h am Tag"):
            gehe("/auftrag/auA/zeiten", '[data-a="buStunde"]'); pg.locator('[data-a="buStunde"]').first.click(); pg.wait_for_selector("dialog[open]")
            fuell(pg, std="4"); f = fehler(pg); L.pruefe("11 h" in f and "Stimmt das" in f, "Rückfrage: mit den Stunden des anderen Auftrags 11 h", f)
            fuell(pg, std="2"); ok(pg); weg(pg)
            L.pruefe([x["std"] for x in liste(pg, "buchung") if x["auftrag"] == "auA"] == [2], "9 h: ohne Rückfrage gebucht", liste(pg, "buchung"))

        with abschnitt(pg, "Neuer Auftrag gleich abgeschlossen"):
            auf(pg, ["anlage.js:auftragDialog", [None, "a1"]]); fuell(pg, titel="Nachgetragen", nummer="T-9", status="Abgeschlossen")
            f = fehler(pg); L.pruefe("Abgeschlossen" in f and "Stimmt das" in f, "Rückfrage beim Anlegen", f)
            ok(pg); weg(pg); L.pruefe([x["status"] for x in liste(pg, "auftrag") if x["nummer"] == "T-9"] == ["Abgeschlossen"], "zweiter Klick legt ihn an")
            auf(pg, ["anlage.js:auftragDialog", [None, "a1"]]); fuell(pg, titel="Normal", nummer="T-10"); pg.locator("dialog[open] [data-zuwname]").first.fill("Tom Tech"); ok(pg); weg(pg)
            L.pruefe(any(x["nummer"] == "T-10" for x in liste(pg, "auftrag")), "sonst ohne Rückfrage")
        L.pruefe(not pg.fehler, "keine Fehler im Browser", pg.fehler[:3])
        b.close()
finally:
    U.ende()
L.ende()
