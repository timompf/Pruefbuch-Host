"""Layout am Handy und mit großer Schrift (Layout-Prüfung 21.12.2026): quer gehaltenes Handy einspaltig ohne Überbreite, Systemschrift 130 %,
Marken in Tabellen ungeteilt, Tasten „‹ ›“ durch die Prüfschritte, Rollenvorgaben als Karten, Namen für Vorlesehilfen."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *

L = Lauf("browser_layout_handy")
WEITERE = (
    {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"nummer": "2026-1", "titel": "Wartung und Störung", "datum": "2026-12-01", "anlage": "a1", "status": "in Arbeit"}},
    {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "Wartung", "jahr": 2026, "quartal": 4, "status": "laufend", "datum": "2026-12-01", "tage": ["2026-12-01"], "techniker": ["Ada Admin"]}},
    {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "stoerung", "titel": "Störung Ring 1", "datum": "2026-12-02", "status": "offen", "techniker": "Ada Admin"}},
)
BREIT = "() => document.documentElement.scrollWidth - innerWidth"


def seite(b, U, w, h, touch=True, gross=False):
    c = b.new_context(viewport={"width": w, "height": h}, is_mobile=touch, has_touch=touch, service_workers="block")
    if gross:
        c.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='html{font-size:19.5px!important}';document.head.append(s)})")
    pg = c.new_page(); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e))); pg.on("dialog", lambda d: d.accept())
    pg.goto(U.host); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", PW["admin"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
    return pg


def geh(pg, h, warten):
    pg.goto(pg.url.split("#")[0] + h); pg.wait_for_selector(warten); pg.wait_for_timeout(300)


def tasten(pg):
    return [x.inner_text() for x in pg.query_selector_all("#wechsel button") if x.is_visible()]


U = aufbauen(weitere=WEITERE)
try:
    with sync_playwright() as p:
        b = starten(p)
        # 1 Handy quer
        pg = seite(b, U, 844, 350)
        geh(pg, "#/pruefung/p1/punkte", "#pinhalt .punkt")
        L.pruefe(pg.evaluate(BREIT) <= 1, "Handy quer: Prüfpunkte ragen nicht aus dem Bild", pg.evaluate(BREIT))
        k = pg.evaluate("document.querySelector('.kopf').getBoundingClientRect().height")
        L.pruefe(k < 70, "Handy quer: Kopf bleibt eine Zeile", k)
        L.pruefe(pg.evaluate("getComputedStyle(document.querySelector('.punkt')).gridTemplateColumns.split(' ').length") == 1, "Handy quer: Prüfpunkt einspaltig")
        L.pruefe(pg.is_visible("#an-handy"), "Handy quer: Abschnitte als Schublade")
        # 2 große Schrift
        pg = seite(b, U, 390, 844, gross=True)
        for h, w in (("#/auftrag/au1/zeiten", "#au-phasenfilter"), ("#/auftrag/au1/aufgaben", "#au-phasenfilter"), ("#/wiki", ".seitenlayout"), ("#/pruefung/p1/punkte", "#pinhalt .punkt")):
            geh(pg, h, w); L.pruefe(pg.evaluate(BREIT) <= 1, "Schrift 130 %%: %s passt" % h, pg.evaluate(BREIT))
        # 3 Tasten unten
        pg = seite(b, U, 390, 844)
        geh(pg, "#/pruefung/p1/punkte", "#pinhalt .punkt")
        L.pruefe(tasten(pg) == ["‹ Kopfdaten", "Melderprüfung ›"], "Tasten blättern durch die Prüfschritte", tasten(pg))
        pg.click("#wechsel .wz-vor"); pg.wait_for_selector("#pinhalt h2:has-text('Melderprüfung')"); L.gut("Taste „Melderprüfung ›“ öffnet den Schritt")
        geh(pg, "#/pruefung/p1/kopf", "#kopff")
        L.pruefe(tasten(pg)[-1] == "Prüfpunkte ›" and tasten(pg)[0] != "‹ Mängel", "am ersten Schritt steht der Name des vorigen Schritts im Auftrag", tasten(pg))
        # 4 Rollenvorgaben als Karten
        geh(pg, "#/einstellungen/benutzer/rechte", ".rv-karten")
        L.pruefe(pg.locator(".rv-karten details").count() == 3 and pg.evaluate(BREIT) <= 1, "Rollenvorgaben: je Rolle eine Karte")
        pg.click(".rv-karten details[data-rv-rolle=Monteur] summary")
        x = pg.locator(".rv-karten details[data-rv-rolle=Monteur] input").first; vor = x.is_checked(); x.click(); pg.wait_for_timeout(600)
        x = pg.locator(".rv-karten details[data-rv-rolle=Monteur] input").first
        L.pruefe(x.is_checked() != vor and x.is_visible(), "Haken gesetzt, Karte bleibt offen")
        # 5 Klarnamen und „Schritt“
        geh(pg, "#/anlage/a1/vorgaenge", "table.k-einsatz")
        L.pruefe("Störungseinsatz" in pg.inner_text("table.k-einsatz"), "Anlage › Vorgänge: Klarname statt Kürzel")
        L.pruefe(not pg.fehler, "keine Fehler im Browser", pg.fehler)
        # 6 PC: Marken ungeteilt, Dialoge mit Namen
        pg = seite(b, U, 1366, 900, touch=False)
        geh(pg, "#/vorgaenge/auftraege", "table.k-auftrag .marke")
        hoch = pg.evaluate("Math.max(...[...document.querySelectorAll('table.k-auftrag .marke')].map(m => m.getClientRects().length > 1 ? 99 : m.offsetHeight))")
        L.pruefe(hoch < 26, "Marken in Tabellen stehen in einer Zeile", hoch)
        L.pruefe("Phase" not in pg.inner_text("#haupt"), "Auftragsliste sagt „Schritt“")
        geh(pg, "#/auftrag/au1/phase-p1/schritte", "#ph-kunde"); pg.click("#ph-kunde")
        expect(pg.get_by_role("dialog", name="Kunde und Objekt")).to_be_visible(); L.gut("Dialog trägt seinen Titel für Vorlesehilfen")
        L.pruefe(not pg.fehler, "keine Fehler im Browser (PC)", pg.fehler)
        b.close()
finally:
    U.ende() if hasattr(U, "ende") else None
L.ende()
