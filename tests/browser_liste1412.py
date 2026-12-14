"""Browsertest – Liste vom 14.12.2026 (docs/superpowers/plans/2026-12-14-liste-14-12-plan.md).
Aufruf: python tests/browser_liste1412.py [Teile: planeditor|leiste|mail|dokument|personen_import|techniker]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten, expect, HIER, req

L = Lauf("Liste 14.12.")
TEIL = sys.argv[1:] or ["alle"]
teil = lambda t: "alle" in TEIL or t in TEIL
U = aufbauen()
def plan_anlegen(pg, name="Grundriss EG"):
    """Plan (Bild) an der Anlage a1 hochladen; liefert die Kennung"""
    vorher = {x["id"] for x in liste(pg, "plan")}
    pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector('[data-a="plNeu"]')
    pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", name); pg.set_input_files("dialog[open] #pl-datei", os.path.join(HIER, "beispieldaten", "plan_bild.png")); ok(pg)
    pg.wait_for_selector("[data-plan]"); warte(pg, "!document.querySelector('dialog[open]')")
    return [x for x in liste(pg, "plan") if x["id"] not in vorher and not x.get("kopieVon")][0]["id"]
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        if teil("planeditor"):
            # A1/A2 – Planeditor springt beim Schalten nicht; Schalter „⚠ doppelte Adr./SN“ so hoch wie die anderen
            pid = plan_anlegen(pg)
            pg.set_viewport_size({"width": 1280, "height": 800})
            pg.goto(U.host + "/#/plan/" + pid); pg.wait_for_selector("#pl-bild"); warte(pg, "document.querySelector('#pl-bild').complete && document.querySelector('#pl-bild').naturalWidth > 0")
            pg.evaluate("() => window.scrollTo(0, 400)"); pg.wait_for_timeout(200)
            y0 = pg.evaluate("scrollY"); h0 = pg.evaluate("document.querySelector('#pl-flaeche').getBoundingClientRect().height")
            L.pruefe(abs(y0 - 400) <= 2, "Ausgangslage: Fenster auf 400 gerollt", y0)
            for sel in ("#pl-ungeprueft", "#pl-z-typ", "#pl-adrhinweis"):
                # Zwischenzustand: Klick und Messung im selben Zug, bevor das Bild neu geladen ist
                z = pg.evaluate("s => { document.querySelector(s).click(); const f = document.querySelector('#pl-flaeche'); return [scrollY, f.getBoundingClientRect().height, !!document.querySelector('#pl-bild').getAttribute('src')]; }", sel)
                L.pruefe(z[2], "%s: Bild hat sofort ein src" % sel, z)
                L.pruefe(abs(z[0] - 400) <= 2 and abs(z[1] - h0) <= 2, "%s: sofort nach dem Klick weder Sprung noch eingefallene Planfläche" % sel, [z[0], z[1], h0])
                pg.wait_for_timeout(500)
                y = pg.evaluate("scrollY"); h = pg.evaluate("document.querySelector('#pl-flaeche').getBoundingClientRect().height")
                L.pruefe(abs(y - 400) <= 2, "%s: Fenster springt nicht" % sel, y)
                L.pruefe(abs(h - h0) <= 2, "%s: Höhe der Planfläche bleibt" % sel, [h0, h])
            t = pg.inner_text("#pl-adrhinweis").strip()
            L.pruefe(t == "⚠ doppelte Adr./SN", "Schalter heißt „⚠ doppelte Adr./SN“", t)
            ha, hu = [pg.evaluate("s => document.querySelector(s).getBoundingClientRect().height", s) for s in ("#pl-adrhinweis", "#pl-ungeprueft")]
            L.pruefe(abs(ha - hu) <= 1, "Schalter doppelte Adr./SN so hoch wie „nur ungeprüfte“", [ha, hu])
        if teil("leiste"):
            # A3 – Leiste der Sammelaktionen: Auswahl → Bearbeiten → Löschen (ganz rechts, abgesetzt)
            pg.goto(U.host + "/#/anlage/a1/technik"); pg.wait_for_selector("#mg-auswahl")
            N = [x.strip() for x in pg.locator("#mg-auswahl .mgl-name").all_inner_texts()]
            L.pruefe(N == ["Auswahl", "Bearbeiten", "Löschen"], "Leiste: Abschnitte Auswahl, Bearbeiten, Löschen in dieser Reihenfolge", N)
            B = pg.locator("#mg-auswahl [data-a=mgAktion]").evaluate_all("L => L.map(b => [b.dataset.w, !!b.closest('.mgl-bearb')])")
            L.pruefe([w for w, i in B if i] == ["ring", "typ", "alter", "frist"] and [w for w, i in B if not i] == ["weg"], "Primärleitung, Art / Meldertyp, Melderalter, Austauschfrist unter „Bearbeiten“, Löschen getrennt", B)
            L.pruefe(B[-1][0] == "weg", "Löschen ist die letzte Schaltfläche", B)
            r = pg.evaluate("() => { const l = document.querySelector('#mg-auswahl [data-w=weg]').getBoundingClientRect(), a = document.querySelector('#mg-auswahl [data-w=frist]').getBoundingClientRect(), k = document.querySelector('#mg-auswahl').getBoundingClientRect(); return [l.left, a.right, k.right]; }")
            L.pruefe(r[0] > r[1] + 20 and r[2] - r[0] < 200, "Löschen steht abgesetzt am rechten Rand der Leiste", r)
        if teil("mail"):
            # A4 – Mail-Schaltflächen groß genug zum Antippen
            s, x = req(U.host, "/api/dateien?anlage=a1&name=Bericht.pdf&kat=Protokoll", None, U.A, "POST", roh=b"%PDF-1.4 test")
            pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector('[data-dt="dok"]'); pg.click('[data-dt="dok"]')
            pg.wait_for_selector('[data-a="dokMail"]')
            M = pg.locator('[data-a="dokMail"]')
            L.pruefe(M.count() >= 1, "mindestens ein Mail-Knopf am Dokument", [s, x])
            G = M.evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [b.classList.contains('mailknopf'), r.width, r.height]; })")
            L.pruefe(all(k and w >= 36 and h >= 36 for k, w, h in G), "jeder Mail-Knopf hat die Klasse mailknopf und mindestens 36 x 36 px", G)
            FS = "() => { const w = parseFloat(getComputedStyle(document.documentElement).fontSize); return [...document.querySelectorAll('[data-a=dokMail]')].map(b => [parseFloat(getComputedStyle(b).fontSize), w * 1.25]); }"
            F1 = pg.evaluate(FS)
            L.pruefe(all(abs(f - e) < 0.5 for f, e in F1), "Mail-Knopf: Schrift 1,25 x Wurzelschrift (nicht von .b.mini überschrieben)", F1)
            pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300)
            G2 = M.evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; })"); F2 = pg.evaluate(FS)
            L.pruefe(all(w >= 36 and h >= 36 for w, h in G2) and all(abs(f - e) < 0.5 for f, e in F2), "Mail-Knopf am Handy (390 x 844): mindestens 36 x 36 px, Schrift 1,25 x Wurzelschrift", [G2, F2])
            pg.set_viewport_size({"width": 1280, "height": 950})
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
