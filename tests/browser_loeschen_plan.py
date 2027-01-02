"""Browsertest Löschen nachrüsten (Entwurf 2026-12-31-loeschen-nachruesten-design.md): Plan, Lieferschein, Foto am Mangel, Firmenlogo, Planseiten, Word-Vorlage,
eigene Dateien des Technikers, dazu Größe, Name und Tippfläche der Lösch-Zeichen. Alle Daten erfunden.
Aufruf: python tests/browser_loeschen_plan.py (BILDER=<Ordner> legt Bildschirmfotos ab)"""
import os, sys
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, ok, HIER, reiter
from sicherheit_test import req, PW, NAMEN

L = Lauf("Löschen nachrüsten")
E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
U = aufbauen(); H, A = U.host, U.tok["admin"]
req(H, "/api/benutzer", {"login": "tom", "name": NAMEN["tom"][0], "rolle": NAMEN["tom"][1], "passwort": "start12345"}, A)
t = req(H, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; T = U.tok["tom"] = req(H, "/api/passwort", {"alt": "start12345", "neu": PW["tom"]}, t)[1]["token"]
BILD = open(os.path.join(HIER, "beispieldaten", "foto_mangel.png"), "rb").read()
hoch = lambda tok, name, roh=BILD, **q: req(H, "/api/dateien?" + "&".join("%s=%s" % x for x in dict(dict(anlage="a1"), name=name, **q).items()), None, tok, "POST", roh=roh)[1]["id"]
PDF = b"%PDF-1.4 erfunden"
S1, S2, F1, F2, BL = hoch(A, "eg.png", kat="Plan", bezug="plan:pl1"), hoch(A, "eg2.png", kat="Plan", bezug="plan:pl1"), hoch(T, "f1.png", kat="Foto", bezug="mangel:m1"), hoch(A, "f2.png", kat="Foto", bezug="mangel:m1"), hoch(A, "beleg.pdf", PDF, kat="Lieferschein", bezug="lieferschein:ls1")
hoch(T, "Notizblatt.pdf", PDF, kat="Sonstiges"); hoch(A, "Datenblatt.pdf", PDF, kat="Datenblatt")
for n in (1, 2):
    hoch(A, "Eigene%d.docx" % n, b"PK erfunden", anlage="vorlagen", kat="Sonstiges", bezug="vorlage:laufzettel"); hoch(A, "logo%d.png" % n, anlage="vorlagen", kat="Vorlage", bezug="vorlage:logo")
U.sync(H, A, E("pl1", "plan", anlage="a1", name="Erdgeschoss", seiten=[S1, S2]), E("mk1", "marker", anlage="a1", plan="pl1", seite=0, x=.5, y=.5, ebene="melder", ref="1/1"),
       E("ps1", "plan", anlage="a1", name="Erdgeschoss", seiten=[S2], kopieVon="pl1", gesperrt=True, grund="Inbetriebnahme 01.12.2026"), E("pl2", "plan", anlage="a1", name="Dachgeschoss mit einem sehr langen Namen für die Technikzentrale", seiten=[]),
       E("m1", "mangel", anlage="a1", text="Melder 1/2 verschmutzt", status="offen", datum="2026-12-20", von="Tom Tech", fotos=[F1, F2]),
       E("au1", "auftrag", anlage="a1", anlagen=["a1"], nummer="2026-118", titel="Erweiterung Halle", datum="2026-12-01", status="offen", techniker="Tom Tech"),
       E("ls1", "lieferschein", auftrag="au1", anlage="a1", nummer="LS-1", datum="2026-12-01", datei=BL), E("bu1", "buchung", auftrag="au1", anlage="a1", typ="lieferung", text="Kabel", menge=5, lieferschein="ls1", datum="2026-12-01"))
D = "dialog[open] "
SYNC = "import('./js/speicher.js').then(m => m.abgleich())"
da = lambda f: f in [x["id"] for x in req(H, "/api/dateien?anlage=a1", None, A)[1]["liste"]]
satz = lambda i: U.hol(H, A, i)


def auf(g, r, sel):
    g.goto(H + "/#/mein"); g.evaluate(SYNC); g.goto(H + "/#/" + r); g.wait_for_selector(sel); g.wait_for_timeout(300)


def bild(g, n):
    if os.environ.get("BILDER"):
        g.evaluate("document.getElementById('toasts')?.replaceChildren()"); g.wait_for_timeout(300); g.screenshot(path=os.path.join(os.environ["BILDER"], n + ".png"))


def masse(g, wo, klein):
    """Lösch-Zeichen der Seite: Name, Größe, kein Kasten, nichts ragt hinaus"""
    M = g.evaluate("""() => [...document.querySelectorAll('.b.loesch')].filter(b => b.checkVisibility()).map(b => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return { n: b.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), rand: s.borderTopColor, grund: s.backgroundColor, re: r.right <= innerWidth + 1 }; })""")
    gut = lambda m: m["n"] and m["re"] and m["rand"] == m["grund"] == "rgba(0, 0, 0, 0)" and ((m["w"] <= 34 and m["h"] <= 34) if klein else (m["w"] == 44 and 44 <= m["h"] <= 46))
    L.pruefe(M and all(map(gut, M)) and g.evaluate("document.documentElement.scrollWidth <= innerWidth"), "%s: %d Lösch-Zeichen klein, benannt, ohne Kasten" % (wo, len(M)), [m for m in M if not gut(m)])


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---- 1. und 5. Plan: Liste, Planstand bleibt, Seiten nur mit dem Plan
        auf(pg, "anlage/a1/plaene", ".planliste"); masse(pg, "Pläne am PC", True); bild(pg, "1-plaene-pc")
        L.pruefe(pg.locator('.planliste [data-a="plWeg"]').count() == 2, "Pläne haben das Zeichen, der Planstand aus dem Abschluss nicht")
        # 31.12.2026 (gewollte Änderung): Unter „Anhänge“ steht der Plan einmal, seine Seiten stehen nicht mehr einzeln da
        auf(pg, "anlage/a1/anhaenge", "#ah-liste .ah-zeile"); bild(pg, "1b-planseiten-pc")
        z = pg.locator("#ah-liste .ah-zeile", has_text="Erdgeschoss"); L.pruefe(z.count() == 1 and z.locator('[data-a="plWeg"]').count() == 1 and pg.locator("#ah-liste", has_text="eg.png").count() == 0, "Anhänge: Plan als eine Zeile, Planseiten nicht einzeln", pg.inner_text("#ah-liste"))
        auf(pg, "anlage/a1/plaene", ".planliste")
        pg.click('[data-a="plWeg"][data-plan="pl1"]'); t = pg.inner_text(D); L.pruefe(all(x in t for x in ("Erdgeschoss", "Papierkorb", "1 Marker", "1 Planstand")), "Rückfrage nennt Papierkorb, Marker und Planstand", t); bild(pg, "2-plan-frage-pc"); ok(pg)
        expect(pg.locator('.planliste [data-plan="pl1"]')).to_have_count(0); L.pruefe(satz("pl1")["weg"] and satz("mk1")["weg"] and not da(S1) and da(S2) and not satz("ps1")["weg"], "Plan, Marker und Seite im Papierkorb, Planstand und seine Seite bleiben")
        s, x = req(H, "/api/papierkorb", {"art": "plan", "id": "pl1", "was": "zurueck"}, A); L.pruefe(s == 200 and da(S1), "wiederhergestellt", x)
        auf(pg, "plan/pl1", ".editorkopf"); k = pg.locator('.editorkopf [data-a="plWeg"]'); L.pruefe(k.inner_text() == "Löschen", "im geöffneten Plan steht „Löschen“ im Kopf"); bild(pg, "3-plan-offen-pc"); k.click(); ok(pg)
        pg.wait_for_selector(".planliste"); L.pruefe(satz("pl1")["weg"], "gelöscht, zurück zur Liste")
        # ---- 2. Lieferschein
        auf(pg, "auftrag/au1/material", ".ls-liste"); masse(pg, "Auftragsbuch am PC", True); bild(pg, "4-lieferschein-pc")
        pg.click('[data-a="lsWeg"]'); t = pg.inner_text(D); L.pruefe("Beleg" in t and "1 Buchung" in t, "Rückfrage: Beleg geht mit, Buchung bleibt", t); ok(pg); expect(pg.locator(".ls-liste")).to_have_count(0)
        L.pruefe(satz("ls1")["weg"] and not da(BL) and not satz("bu1")["weg"], "Lieferschein und Beleg weg, Buchung da")
        # ---- 3. Foto am Mangel
        auf(pg, "anlage/a1/maengel", '[data-id="m1"]'); pg.locator('[data-a="mangelBearb"][data-id="m1"]').first.click(); expect(pg.locator(D + ".m-fotos li")).to_have_count(2); pg.wait_for_timeout(500); bild(pg, "5-mangel-fotos-pc")
        pg.fill(D + "textarea >> nth=0", "Melder 1/2 stark verschmutzt"); pg.locator('[data-foto="%s"] .loesch' % F1).click(); pg.locator("dialog[open]").last.locator("footer .b.gefahr, footer .b.primaer").first.click(); expect(pg.locator(".m-fotos li")).to_have_count(1)
        L.pruefe(pg.input_value(D + "textarea >> nth=0") == "Melder 1/2 stark verschmutzt", "Eingaben im Fenster bleiben stehen"); L.pruefe(satz("m1")["d"]["fotos"] == [F2] and not da(F1), "Foto weg, der Mangel zeigt nicht mehr darauf", satz("m1")["d"]["fotos"])
        pg.locator(D + "footer .b.primaer").click(); pg.wait_for_selector("dialog[open]", state="detached"); pg.evaluate(SYNC); pg.wait_for_timeout(500); L.pruefe(satz("m1")["d"]["fotos"] == [F2] and "stark" in satz("m1")["d"]["text"], "Speichern bringt das Foto nicht zurück", satz("m1")["d"])
        # ---- 4. und 6. Firmenlogo, Word-Vorlage
        auf(pg, "einstellungen/dokumente", "#logo-bild"); bild(pg, "6-logo-pc"); pg.click('[data-a="logoWeg"]'); ok(pg); expect(pg.locator("#logo-bild")).to_have_count(0); L.pruefe(not req(H, "/api/dateien?bezug=vorlage:logo", None, A)[1]["liste"], "Firmenlogo entfernt, auch ältere Fassungen")
        auf(pg, "einstellungen/dokumente/vorlagen", "#iv-wort"); w = pg.locator('[data-a="ivWeg"]:visible'); expect(w).to_have_count(1); bild(pg, "7-word-vorlage-pc"); w.click(); ok(pg); expect(pg.locator("#iv-st-laufzettel")).to_have_text("mitgeliefert"); L.gut("eigene Word-Vorlage entfernt: die mitgelieferte gilt")
        L.pruefe(not pg.fehler, "keine Skriptfehler (PC)", pg.fehler)
        # ---- 7. Techniker am Handy: eigene Datei löschen, fremde beantragen
        c = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=2); h = c.new_page(); h.fehler = []; h.on("pageerror", lambda e: h.fehler.append(str(e)))
        h.goto(H); h.fill("#f-login", "tom"); h.fill("#f-passwort", PW["tom"]); h.click("#anm button.primaer"); h.wait_for_selector("#haupt"); h.wait_for_timeout(1200)
        auf(h, "anlage/a1/anhaenge", "#ah-liste .ah-zeile:has-text('Notizblatt.pdf')"); h.wait_for_timeout(300); bild(h, "8-dateien-handy")
        z = h.locator(".ah-zeile", has_text="Notizblatt.pdf"); z.locator("summary").click(); z = z.locator('.mehr-liste [data-a="loWeg"]'); L.pruefe(z.inner_text() == "Löschen", "eigene Datei: löschen", z.inner_text())
        L.pruefe(h.locator(".ah-zeile", has_text="Datenblatt.pdf").count() == 1 and h.locator(".ah-zeile", has_text="Datenblatt.pdf").locator('[data-a="loWeg"]').count() == 0, "fremde Datei: kein Löschen"); z.click(); bild(h, "9-datei-frage-handy"); ok(h); expect(h.locator(".ah-zeile", has_text="Notizblatt.pdf")).to_have_count(0); L.gut("gelöscht")
        auf(h, "anlage/a1/plaene", ".planliste"); L.pruefe(h.locator('[data-a="plWeg"]').count() == 0, "Techniker ohne Recht „Dateien löschen“: Pläne ohne Zeichen")
        L.pruefe(not h.fehler, "keine Skriptfehler (Handy)", h.fehler); b.close()
finally:
    U.ende()
L.ende()
