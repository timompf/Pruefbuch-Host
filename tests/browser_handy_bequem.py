"""Handy bequemer bedienen (Layout-Prüfung 21.12.2026, Paket B): kompakter Kopf der Schritte mit „⋯“, Tippflächen ab 44 px,
„Abschließen“ hinter den Unterschriften, „Löschen“ unter „⋯“; am PC bleiben „Kunde“ und „Protokoll“ sichtbar."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *

L = Lauf("browser_handy_bequem")
WEITERE = (
    {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"nummer": "2026-1", "titel": "Wartung und Störung mit einem sehr langen Titel für das Handy", "datum": "2026-12-01", "anlage": "a1", "status": "in Arbeit"}},
    {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "Wartung", "jahr": 2026, "quartal": 4, "status": "laufend", "datum": "2026-12-01", "tage": ["2026-12-01"], "techniker": ["Ada Admin"]}},
    {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "stoerung", "titel": "Störung Ring 1", "datum": "2026-12-02", "status": "offen", "techniker": "Ada Admin"}},
)
# sichtbare Bedienelemente unter 44 px Höhe (Kästchen, Schalter in Fließtext und Melder-Matrix ausgenommen)
# Knopf im Satz (.b.imtext): sichtbar so hoch wie die Zeile, getippt wird auf die 44 px hohe Fläche ::after
KLEIN = """() => [...document.querySelectorAll('.b, select, input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]):not([type=range]), .seitenmenue:not(.wikinav) a, .unterreiter > *, .reiterleiste > *, details.mehr > summary, .kopf .chip')]
  .filter(e => e.checkVisibility() && !e.closest('.mx, svg, p, li, .planflaeche') && e.getBoundingClientRect().width > 1).filter(e => Math.max(e.getBoundingClientRect().height, e.matches('.b.imtext') ? parseFloat(getComputedStyle(e, '::after').height) || 0 : 0) < 43.5)
  .map(e => e.tagName + '.' + e.className + ' ' + (e.dataset.a || e.id || '') + ' ' + Math.round(e.getBoundingClientRect().height))"""


def seite(b, U, w, h, touch=True):
    c = b.new_context(viewport={"width": w, "height": h}, is_mobile=touch, has_touch=touch, service_workers="block")
    pg = c.new_page(); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", PW["admin"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
    return pg


def geh(pg, h, warten):
    pg.goto(pg.url.split("#")[0] + h); pg.wait_for_selector(warten); pg.wait_for_timeout(300)


U = aufbauen(weitere=WEITERE)
try:
    with sync_playwright() as p:
        b = starten(p)
        pg = seite(b, U, 390, 844)
        # 1 kompakter Kopf
        geh(pg, "#/auftrag/au1/phase-p1/schritte", ".phasenkopf"); geh(pg, "#/pruefung/p1/punkte", "#pinhalt .punkt select")
        y = pg.evaluate("document.querySelector('#pinhalt .punkt select').getBoundingClientRect().top + scrollY")
        L.pruefe(y < 520, "erstes Eingabefeld der Prüfpunkte steht oben (vorher 827 px)", y)
        L.pruefe(not pg.is_visible("#haupt .pfad"), "Pfad am Handy ausgeblendet")
        h = pg.evaluate("document.querySelector('.phasenkopf').getBoundingClientRect().height"); L.pruefe(h <= 64, "Schrittkarte einzeilig", h)
        t = pg.evaluate("(() => { const m = document.querySelector('.pk-kopf > .marke').getBoundingClientRect(), k = document.querySelector('.pk-kopf > .vo-knopf').getBoundingClientRect(); return k.top < m.bottom && k.left >= m.right - 1; })()")
        L.pruefe(t, "„Zeit“ steht im Kopf des Schritts neben dem Stand")      # 30.12.2026 (gewollt): der Titel des Auftrags entfällt im Schritt
        L.pruefe(not any(pg.locator(s).first.is_visible() for s in ("#ph-kunde", '[data-a="prVorschau"]', '[data-a="prAbbrechen"]')), "Kunde, Protokoll und Abbrechen liegen unter „⋯“")
        pg.click(".phasenkopf details.mehr.punkte > summary")
        L.pruefe(all(pg.locator(s).first.is_visible() for s in ("#ph-kunde", '[data-a="prVorschau"]', '[data-a="prAbbrechen"]')), "„⋯“ zeigt Kunde, Protokoll, Abbrechen")
        r = pg.locator(".phasenkopf .mehr-liste").bounding_box(); L.pruefe(r["x"] >= 0 and r["x"] + r["width"] <= 390, "Liste ganz im Bild", r)
        L.pruefe(all(x >= 43.5 for x in pg.evaluate("[...document.querySelectorAll('.phasenkopf .mehr-liste > *')].map(e => e.getBoundingClientRect().height)")), "Einträge unter „⋯“ mindestens 44 px")
        pg.click("#ph-kunde"); expect(pg.get_by_role("dialog", name="Kunde und Objekt")).to_be_visible(); pg.click("dialog[open] [data-zu]")
        # 2 Abschließen am Ende, Löschen unter „⋯“
        geh(pg, "#/auftrag/au1/phase-e1/bericht", '[data-a="esAbschluss"]')
        o = pg.evaluate("(() => { const y = q => document.querySelector(q).getBoundingClientRect().top; return y('[data-a=esAbschluss]') > y('.sigs'); })()")
        L.pruefe(o, "„Abschließen“ steht hinter den Unterschriften")
        L.pruefe(not pg.is_visible('[data-a="scWeg"]') and pg.locator('.phasenkopf .mehr-liste [data-a="scWeg"]').count() == 1, "„Löschen“ liegt unter „⋯“")
        pg.click('[data-a="esAbschluss"]'); pg.wait_for_selector("#es-fehlt li"); pg.wait_for_timeout(300)
        f, k = pg.locator("#es-fehlt").bounding_box(), pg.locator('[data-a="esAbschluss"]').bounding_box()
        L.pruefe(0 <= k["y"] - f["y"] - f["height"] < 40 and f["y"] > 0 and k["y"] < 844, "was fehlt, steht direkt über „Abschließen“ und im Bild", [f, k])
        # 3 Tippflächen
        for h, w in (("#/", "#haupt h1"), ("#/pruefung/p1/punkte", "#pinhalt .punkt"), ("#/auftrag/au1/phase-e1/bericht", ".sigs"), ("#/anlage/a1/uebersicht", "#haupt h1"), ("#/vorgaenge/auftraege", "#haupt h1"), ("#/kalender", "#haupt h1"), ("#/einstellungen/konto", "#haupt h1")):
            geh(pg, h, w); K = pg.evaluate(KLEIN); L.pruefe(not K, "Tippflächen ab 44 px: %s" % h, K[:8])
        geh(pg, "#/pruefung/p1/punkte", "#pinhalt .punkt"); w = pg.evaluate("[...document.querySelectorAll('#wechsel .b')].filter(e => e.checkVisibility()).map(e => e.offsetHeight)")
        L.pruefe(w and min(w) >= 44 and pg.locator("#menue-knopf").bounding_box()["height"] >= 43.5, "untere Leiste und ☰ ab 44 px", w)
        # 4 Wechsel auf PC-Breite zeichnet den Kopf neu
        pg.set_viewport_size({"width": 1366, "height": 900}); pg.wait_for_timeout(700)
        L.pruefe(pg.is_visible("#ph-kunde") and pg.is_visible('[data-a="prVorschau"]'), "breites Fenster: Knöpfe wieder in der Zeile")
        L.pruefe(not pg.fehler, "keine Fehler im Browser", pg.fehler)
        # 5 PC
        pg = seite(b, U, 1366, 900, touch=False)
        geh(pg, "#/auftrag/au1/phase-e1/bericht", '[data-a="esAbschluss"]')
        L.pruefe(pg.is_visible("#ph-kunde") and pg.locator('.phasenkopf [data-a="esDruck"]').is_visible() and pg.is_visible("#haupt .pfad"), "PC: Kunde, Protokoll und Pfad sichtbar")
        L.pruefe(not pg.is_visible('[data-a="scWeg"]'), "PC: „Löschen“ unter „⋯“"); pg.click(".phasenkopf #ph-knoepfe details.mehr.punkte > summary"); pg.click('[data-a="scWeg"]')
        expect(pg.get_by_role("dialog", name="Schritt löschen")).to_be_visible(); L.pruefe(not pg.fehler, "keine Fehler im Browser (PC)", pg.fehler)
        b.close()
finally:
    U.ende() if hasattr(U, "ende") else None
L.ende()
