"""Angefangene Eingaben bleiben stehen, wenn man neben das Feld tippt (Vorgabe 29.12.2026): Der Abgleich zeichnet die Seite erst nach dem Verlassen
des Felds neu – dabei ging Text verloren, den erst ein Knopf speichert (z. B. eine Notiz)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright, expect
from ibn_helfer import Lauf, aufbauen, browser, hol

L = Lauf("Angefangene Eingaben halten")
U = aufbauen(weitere=({"id": "a9", "art": "anlage", "basis": 0, "felder": {"typ": "RWA", "bez": "RWA Treppenhaus", "objekt": "o1"}},
                      {"id": "au9", "art": "auftrag", "basis": 0, "felder": {"nummer": "E-9", "titel": "Auftrag", "anlage": "a1", "anlagen": ["a1"], "status": "Beauftragt", "datum": "2026-12-28"}},
                      {"id": "e9", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "instandsetzung", "titel": "Einsatz", "datum": "2026-12-28", "status": "offen"}}))
# Änderung eines anderen Geräts kommt an: Seite wird neu gezeichnet; das Merkmal am alten Element zeigt, dass es ersetzt wurde
FREMD = """async ([id, art, felder, sel]) => { document.querySelector(sel).dataset.alt = '1'; const s = await import('./js/speicher.js');
  await s.api('sync', { methode: 'POST', daten: { aenderungen: [{ id, art, basis: s.hol(id)?.v || 0, felder }] } }).catch(e => { throw new Error('sync ' + e.message); }); await s.abgleich(); }"""


def daneben(pg, sel, text, rid, art, felder):
    """tippen, Abgleich während der Eingabe, daneben tippen → Wert nach dem Neuzeichnen"""
    f = pg.locator(sel); f.click(); f.press("End"); pg.keyboard.type(text)
    pg.evaluate(FREMD, [rid, art, felder, sel]); pg.wait_for_timeout(600)
    L.pruefe(pg.evaluate("s => document.querySelector(s).dataset.alt === '1'", sel), "kein Neuzeichnen, solange das Feld aktiv ist")
    f.blur(); pg.wait_for_function("s => { const e = document.querySelector(s); return e && !e.dataset.alt; }", arg=sel); pg.wait_for_timeout(700)
    return pg.input_value(sel)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a9/technik/s%3Asrwazentrale"); pg.evaluate("import('./js/anlage.js').then(m => { m.ohneVorgangFreigeben('a9'); })"); pg.reload(); F = "#sf-rwa-steuer"; pg.wait_for_selector(F)
        w = daneben(pg, F, "Lüftung aus", "a9", "anlage", {"standort": "EG"}); L.pruefe(w == "Lüftung aus", "Text ohne Speichern bleibt nach dem Danebentippen stehen", w)
        pg.click('[data-a="seiteSpeichern"]'); pg.wait_for_timeout(300); L.pruefe(hol(pg, "a9")["seiten"]["rwa-steuer"] == "Lüftung aus" and pg.input_value(F) == "Lüftung aus", "danach normal gespeichert", hol(pg, "a9").get("seiten"))
        w = pg.evaluate("async () => { const s = await import('./js/speicher.js'), k = await import('./js/kern.js'); s.speichere('anlage', 'a9', { seiten: { 'rwa-steuer': 'neu vom Kollegen' } }); (await import('./js/app.js')).neuZeichnen(); await new Promise(r => setTimeout(r, 800)); return document.querySelector('#sf-rwa-steuer').value; }")
        L.pruefe(w == "neu vom Kollegen", "ein neuerer gespeicherter Wert wird nicht überdeckt", w)
        # ---------------- Notiz am Vorgang
        for ab in ("notizen", "bemerkungen"):      # seit 29.12.2026 beide Adressen → Notizen beim Auftrag, „Gehört zu“ = dieser Schritt
            pg.goto(U.host + "/#/auftrag/au9/phase-e9/" + ab); F = "#au-notizen .nz-text"; pg.wait_for_selector(F)
            w = daneben(pg, F, "angefangene " + ab, "e9", "einsatz", {"titel": "Einsatz " + ab}); L.pruefe(w == "angefangene " + ab, "Abschnitt %s: angefangener Text bleibt" % ab, w)
            pg.click("#au-notizen [data-a=nzNeu]"); expect(pg.locator("#au-notizen .nz-listen")).to_contain_text("angefangene " + ab); L.pruefe(pg.input_value(F) == "", "nach dem Eintragen ist das Feld leer")
        L.pruefe(not pg.fehler, "keine Fehler auf der Seite", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
