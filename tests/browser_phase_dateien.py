"""Browsertest – Dateiliste einer Phase: eine verspätete Antwort landet nicht in einer anderen Phase (Nacharbeit 1.9.0).
Aufruf: python tests/browser_phase_dateien.py"""
import sys, os, time, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Dateiliste je Phase")
U = aufbauen(weitere=({"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Halle", "datum": "2026-12-01", "status": "offen"}},
                      {"id": "eA", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "datum": "2026-12-05", "status": "offen"}},
                      {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "EMA", "name": "EMA Halle", "anr": "4712"}},
                      {"id": "auM", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1", "a2"], "nummer": "A-10", "titel": "Zwei Anlagen", "datum": "2026-12-01", "status": "offen"}},
                      {"id": "eM", "art": "einsatz", "basis": 0, "felder": {"anlage": "a2", "auftrag": "auM", "art": "errichtung", "datum": "2026-12-07", "status": "offen"}},
                      {"id": "eB", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "datum": "2026-12-06", "status": "offen"}}))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("""() => { const f = window.fetch; window.fetch = (u, o) => String(u).includes('vorgang%3AeA')
          ? new Promise(r => setTimeout(() => r(new Response(JSON.stringify({ liste: [{ id: 'x1', name: 'NUR-PHASE-A.pdf', kat: 'Foto' }] }), { status: 200, headers: { 'Content-Type': 'application/json' } })), 1500))
          : String(u).includes('api/dateien') ? Promise.resolve(new Response(JSON.stringify({ liste: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })) : f(u, o); }""")
        pg.goto(U.host + "/#/auftrag/au9/phase-eA/dokumente"); pg.wait_for_selector("#ph-dokliste")
        pg.goto(U.host + "/#/auftrag/au9/phase-eB/dokumente"); pg.wait_for_selector("#ph-dokliste"); pg.wait_for_timeout(2500)
        L.pruefe("NUR-PHASE-A" not in pg.inner_text("#ph-dokliste") and "phase-eB" in pg.evaluate("location.hash"), "verspätete Dateiliste der Phase A erscheint nicht in Phase B", pg.inner_text("#ph-dokliste"))
        gewaehlt = lambda: pg.eval_on_selector_all("dialog[open] .tf-anlagen input:checked", "e => e.map(x => x.id)")
        # Termin aus einer Phase: Anlage der Phase vorbelegt (Nacharbeit 1.9.0)
        pg.goto(U.host + "/#/auftrag/auM"); pg.wait_for_selector("#au-reiter")
        pg.evaluate("import('./js/terminfenster.js').then(m => { m.terminDialog(null, { auftrag: 'auM', vorgang: 'eM' }); })"); pg.wait_for_selector("dialog[open] #te-0-vorgang")
        L.pruefe(gewaehlt() == ["te-an-a2"], "Termin aus der Phase: Anlage der Phase vorbelegt", gewaehlt())
        pg.select_option("dialog[open] #te-0-vorgang", ""); pg.check("dialog[open] #te-an-a1"); pg.uncheck("dialog[open] #te-an-a2"); pg.select_option("dialog[open] #te-0-vorgang", "eM")
        L.pruefe("te-an-a2" in gewaehlt() and pg.input_value("dialog[open] #te-0-fuer") == "a2", "Phase im Dialog gewählt: Anlage folgt")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
