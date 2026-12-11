"""Browsertest – Dateiliste einer Phase: eine verspätete Antwort landet nicht in einer anderen Phase (Nacharbeit 1.9.0).
Aufruf: python tests/browser_phase_dateien.py"""
import sys, os, time, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Dateiliste je Phase")
U = aufbauen(weitere=({"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Halle", "datum": "2026-12-01", "status": "offen"}},
                      {"id": "eA", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "datum": "2026-12-05", "status": "offen"}},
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
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
