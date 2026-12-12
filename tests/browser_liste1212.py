"""Browsertest – Liste vom 12.12.2026 (docs/superpowers/plans/2026-12-12-liste-12-12-plan.md).
Aufruf: python tests/browser_liste1212.py [ibn|anlage|plan|doku]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte, ok, ibn_starten, expect

L = Lauf("Liste 12.12.")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
U = aufbauen(anlage={"steuer": [{"id": "s1", "gruppe": "Aufzug", "art": "Aufzug"}], "bereiche": [{"id": "b1", "name": "Erdgeschoss", "mg": [1]}]})
aktiv = lambda pg: pg.evaluate("() => { const e = document.activeElement; return e ? [e.tagName, e.dataset.id || '', e.dataset.e || e.dataset.f || ''] : null; }")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        if TEIL in ("alle", "ibn"):
            # A – eine Seite für Energieversorgung und Netzteile
            pg.goto(U.host + "/#/ibn/%s/energie" % pid); pg.wait_for_selector("#iinhalt .ibzeile")
            R = pg.locator(".seitenmenue a[data-reiter]").evaluate_all("L => L.map(a => a.dataset.reiter)")
            L.pruefe("energie" in R and "netz" not in R, "Reiter „Netzteile und Akkus“ ist in „Energieversorgung“ aufgegangen", R)
            t = pg.inner_text("#iinhalt")
            L.pruefe("Netzausfall wird erkannt" in t and "Ladespannung" in t and pg.locator("#iinhalt details.block").count() == 1, "Seite zeigt die allgemeinen Punkte und je Netzteil einen Block", t[:200])
            pg.goto(U.host + "/#/ibn/%s/netz" % pid); pg.wait_for_selector("#iinhalt .ibzeile")
            L.pruefe("Netzausfall wird erkannt" in pg.inner_text("#iinhalt"), "alter Link …/netz zeigt die gemeinsame Seite")
            st = pg.inner_text('.seitenmenue a[data-reiter="energie"] .stand')
            L.pruefe("10 offen" in st, "Zähler: offene Punkte beider Teile (2 + 8)", st)
            # A – größere Knöpfe am PC
            h = pg.locator('#iinhalt [data-a="ibOk"]').first.evaluate("e => e.getBoundingClientRect().height")
            L.pruefe(h >= 38, "OK / Nicht OK am PC mindestens 38 px hoch", h)
            # A – Tabulator von Antwort zu Antwort, Fokus bleibt nach dem Speichern
            pg.locator('#iinhalt [data-a="ibOk"][data-id="e4"][data-e="OK"]').focus(); pg.keyboard.press("Space")
            warte(pg, "document.querySelector('#iinhalt [data-id=\"e4\"][data-e=\"OK\"]').classList.contains('gruen')")
            L.pruefe(aktiv(pg) == ["BUTTON", "e4", "OK"], "nach „OK“ mit der Leertaste bleibt der Fokus auf dem Knopf", aktiv(pg))
            pg.keyboard.press("Tab")
            L.pruefe(aktiv(pg) == ["BUTTON", "e5", "OK"], "Tab springt zur nächsten Antwort (nicht zu „anderes Ergebnis“/„Bemerkung“)", aktiv(pg))
            pg.keyboard.press("n")
            warte(pg, "document.querySelector('#iinhalt [data-id=\"e5\"][data-e=\"Nicht OK\"]').classList.contains('rot')")
            L.pruefe(hol(pg, pid)["i_energie"]["e5"]["e"] == "Nicht OK" and aktiv(pg)[1] == "e5", "Taste N setzt „Nicht OK“", aktiv(pg))
            for _ in range(7): pg.keyboard.press("Tab")   # „Alle offenen: OK“, Netzteil-Kopf, vier Punkte
            L.pruefe(aktiv(pg) == ["INPUT", "ul", "wert"], "Tab erreicht den Messwert des Netzteils", aktiv(pg))
            pg.keyboard.type("27,3"); pg.keyboard.press("Tab")
            warte(pg, "(document.querySelector('#iinhalt input[data-id=\"ul\"]') || {}).value === '27,3'")
            L.pruefe(aktiv(pg) == ["INPUT", "ir", "wert"] and hol(pg, pid)["i_netz"]["n1"]["ul"]["wert"] == "27,3", "Messwert gespeichert, Fokus steht im nächsten Messwert", aktiv(pg))
            st = pg.inner_text('.seitenmenue a[data-reiter="energie"] .stand')
            L.pruefe("7 offen" in st, "Zähler im Menü folgt ohne Neuaufbau der Seite", st)
            # A – Protokoll: ein gemeinsamer Abschnitt
            html = pg.evaluate("async id => { const P = await import('./js/protokoll.js'), S = await import('./js/speicher.js'); return P.ibnHtml(S.hol(id)); }", pid)
            L.pruefe(html.count("Energieversorgung") >= 1 and "Netzteile und Akkus</h" not in html and "27,3" in html, "Protokoll: Netzteile stehen im Abschnitt Energieversorgung")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
