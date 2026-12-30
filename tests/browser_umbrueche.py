"""Zeilenumbrüche in Notizen und Bemerkungen (Vorgabe 29.12.2026): Enter macht in jedem dieser Felder einen Umbruch; Anzeige und Protokoll behalten ihn."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright, expect
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, warte

BILDER = os.environ.get("BILDER", "")
L = Lauf("Zeilenumbrüche in Notizen und Bemerkungen")
W = {"anlage": "a1", "art": "Wartung", "status": "laufend", "quartal": 4, "jahr": 2026, "tage": ["2026-12-29"], "datum": "2026-12-29", "techniker": ["Ada Admin"]}
MANGEL = {"anlage": "a1", "text": "Sockel lose\nDeckel fehlt", "art": "Defekt", "datum": "2026-12-01", "status": "behoben", "behoben": {"datum": "2026-12-02", "von": "Ada Admin", "bem": "Teil 1\n<i>Teil 2</i>"}}
Z = "erste Zeile\nzweite Zeile"


def tippen(pg, feld):
    f = pg.locator(feld).first; f.click(); f.press("Control+a"); pg.keyboard.type("erste Zeile"); pg.keyboard.press("Enter"); pg.keyboard.type("zweite Zeile")


U = aufbauen(weitere=({"id": "w1", "art": "pruefung", "basis": 0, "felder": W}, {"id": "mg1", "art": "mangel", "basis": 0, "felder": MANGEL}, {"id": "k1n", "art": "kunde", "basis": 0, "felder": {"name": "Beispiel GmbH", "nr": "K-77"}}))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---------------- Bemerkung in der Zeile eines Prüfpunkts
        pg.goto(U.host + "/#/pruefung/w1/punkte"); F = 'textarea[data-c="prPunktBem"]'; pg.wait_for_selector(F)
        vor = pg.locator(F).first.bounding_box()["height"]; tippen(pg, F); nach = pg.locator(F).first.bounding_box()["height"]
        L.pruefe(vor < 45 and nach > vor + 10, "Feld ist eine Zeile hoch und wächst mit dem Text", [vor, nach])
        if BILDER: pg.screenshot(path=os.path.join(BILDER, "pc-pruefpunkt.png"))
        pg.locator(F).first.blur(); pg.wait_for_timeout(300)
        L.pruefe(Z in [x.get("bem") for x in (hol(pg, "w1").get("punkte") or {}).values()], "Bemerkung am Prüfpunkt mit Umbruch gespeichert", hol(pg, "w1").get("punkte"))
        h = pg.evaluate("async () => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.pruefungHtml(s.hol('w1')); }")
        L.pruefe("erste Zeile<br>zweite Zeile" in h, "Wartungsprotokoll behält den Umbruch")
        # ---------------- Dialog: Enter macht einen Umbruch und schließt nicht (Notiz an einer weiteren Adresse des Kunden)
        pg.goto(U.host + "/#/kunde/k1n"); pg.locator('[data-a="kdAdresse"]').first.click(); pg.fill("dialog[open] [data-k=name]", "Beispiel Buchhaltung"); [pg.fill("dialog[open] [data-k=%s]" % k, w) for k, w in (("strasse", "Musterweg 1"), ("plz", "12345"), ("ort", "Musterstadt"))]; tippen(pg, "dialog[open] textarea[data-k=notiz]")
        L.pruefe(pg.locator("dialog[open]").count() == 1, "Enter in der Notiz schließt den Dialog nicht"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        L.pruefe((hol(pg, "k1n").get("adressen") or [{}])[-1].get("notiz") == Z, "Notiz mit Umbruch gespeichert", hol(pg, "k1n").get("adressen"))
        L.pruefe("erste Zeile<br>zweite Zeile" in pg.inner_html("#haupt"), "Anzeige am Kunden behält den Umbruch")
        # ---------------- Mangel: Text und Bemerkung zur Abstellung, Zeichen bleiben Text
        m = pg.evaluate("async () => { const F = await import('./js/fach.js'), s = await import('./js/speicher.js'); return F.mangelStatusHtml(s.hol('mg1'), true); }")
        L.pruefe("Teil 1<br>&lt;i&gt;Teil 2" in m, "Bemerkung zur Abstellung: Umbruch bleibt, HTML wird nicht ausgeführt", m)
        # ---------------- Dokumente (Tabellen)
        d = pg.evaluate("async () => (await import('./js/dokument.js')).dokumentHtml({ titel: 'T', bloecke: [{ art: 'tabelle', kopf: ['Bemerkung'], zeilen: [['a\\nb']] }] })")
        L.pruefe("<td>a<br>b</td>" in d, "Dokumenttabelle behält den Umbruch")
        # ---------------- kein Bemerkungs- oder Notizfeld ist einzeilig (Quelltext); Ausnahme: „Text“ als Beschriftung im Plan
        import glob, re
        web = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "js", "*.js"); E = []
        for q in glob.glob(web):
            for n, z in enumerate(open(q, encoding="utf-8"), 1):
                if re.search(r"\['(\w*bem|notiz|bemerkung)', '(?!Text')[^']*', 'text'", z) or re.search(r'<input(?![^>]*type="(?:checkbox|radio))[^>]*data-f="bem"', z) or '<input class="pbem"' in z: E.append("%s:%d" % (os.path.basename(q), n))
        L.pruefe(not E, "kein einzeiliges Notiz- oder Bemerkungsfeld im Quelltext", E)
        L.pruefe(not pg.fehler, "keine Fehler auf der Seite", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
