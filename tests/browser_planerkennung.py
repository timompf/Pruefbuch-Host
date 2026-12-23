"""Browsertest „Melder erkennen“ (23.12.2026): Plan mit Text hochladen, vorhandene Melder verknüpfen, fehlende vorschlagen und erst nach Bestätigung anlegen.
Ohne Ghostscript am Testrechner liefert der Test die Antwort des Servers selbst (dieselben Texte). Aufruf: python tests/browser_planerkennung.py"""
import os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, sync_playwright, expect, HIER
from helfer.plan_pdf import plan_pdf, RAUM, MELDER

L = Lauf("Melder erkennen")
U = aufbauen()
PDF = {"name": "Grundriss EG.pdf", "mimeType": "application/pdf", "buffer": plan_pdf([MELDER], RAUM)}
LEER = {"name": "Scan.pdf", "mimeType": "application/pdf", "buffer": plan_pdf([[]], RAUM)}
TEXTE = [{"r": 0.7067, "t": [[t, round((x + 7) / 842, 4), round((595 - y - 3) / 595, 4), 0.0107] for x, y, t, g in MELDER if any(c.isdigit() for c in t) or t.isupper()]}]
BILD = os.environ.get("BILDER")   # Ordner für Bildschirmfotos
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        if os.environ.get("OHNE_GS") or not shutil.which("gs"):   # OHNE_GS=1: diesen Weg auch mit Ghostscript prüfen
            def antwort(route):
                if "/plan/texte" in route.request.url:
                    leer = b"(1/1)" not in (route.request.post_data_buffer or b"")
                    return route.fulfill(json={"texte": [{"r": 0.7067, "t": []}] if leer else TEXTE})
                route.fulfill(json={"seiten": ["f" + "0" * 32], "texte": TEXTE})
            pg.route("**/api/plan/**", antwort)
        D = "dialog[open] "
        melder = lambda: sorted("%s/%s%s" % (g["mg"], m["nr"], " " + (m.get("art") or g.get("art") or "") if g["mg"] > 1 else "") for g in hol(pg, "a1")["gruppen"] for m in g["melder"])
        marker = lambda: {m["ref"]: m for m in liste(pg, "marker") if m.get("ref")}
        pg.goto(U.host + "/#/anlage/a1/plaene"); pg.click('[data-a="plNeu"]'); pg.fill(D + "#pl-name", "Grundriss EG"); pg.set_input_files(D + "#pl-datei", PDF); ok(pg)
        pg.wait_for_selector(D + "#pe-inhalt"); L.gut("nach dem Hochladen öffnet sich „Melder erkennen“")
        expect(pg.locator(D + ".pe-nummern")).to_have_text("MG 1: 1–3"); L.gut("angelegte Melder 1/1 bis 1/3 erkannt (auch „001/003“)")
        L.pruefe([x.get_attribute("data-mg") for x in pg.locator(D + ".pe-gruppen li").all()] == ["1", "5", "6"], "Vorschlag für MG 1, 5 und 6; Blattnummer und Maßstab nicht dabei")
        expect(pg.locator("#pe-anzahl")).to_have_text("4 von 4 gewählt")
        L.pruefe(melder() == ["1/1", "1/2", "1/3"] and not marker(), "vor der Bestätigung ist nichts angelegt", melder())
        if BILD:
            pg.screenshot(path=BILD + "/dialog-pc.png")
        ok(pg); expect(pg.locator(D + ".fehler")).to_contain_text("Meldertyp der Meldegruppe 6"); L.gut("ohne Kürzel im Plan verlangt der Dialog den Meldertyp")
        pg.select_option(D + 'li[data-mg="6"] select', "ORM")
        pg.click(D + 'li[data-mg="5"] summary'); pg.uncheck(D + '[data-pe="melder"][value="5/2"]'); expect(pg.locator("#pe-anzahl")).to_have_text("3 von 4 gewählt")
        ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "location.hash.startsWith('#/plan/')"); L.gut("nach dem Übernehmen öffnet sich der Plan")
        L.pruefe(melder() == ["1/1", "1/2", "1/3", "1/4", "5/1 DKM", "6/1 ORM"], "bestätigte Melder angelegt, abgewählter nicht", melder())
        M = marker()
        L.pruefe(sorted(M) == ["1/1", "1/2", "1/3", "1/4", "5/1", "6/1"] and all(m["typ"] for m in M.values()), "Marker für verknüpfte und neue Melder", M)
        L.pruefe(abs(M["1/2"]["x"] - 407 / 842) < 0.01 and abs(M["1/2"]["y"] - (595 - 423) / 595) < 0.01, "Marker liegt an der Beschriftung", M["1/2"])
        G5 = [g for g in hol(pg, "a1")["gruppen"] if g["mg"] == 5][0]
        L.pruefe(G5["typ"] == "hand" and G5["art"] == "DKM", "neue Gruppe mit Handfeuermeldern", G5)
        expect(pg.locator("#pl-geraete summary")).to_contain_text("6 passen"); L.gut("Vergleich unter dem Plan: alle Marker passen zur Anlage")
        if BILD:
            pg.wait_for_timeout(800); pg.screenshot(path=BILD + "/plan-pc.png", full_page=True)
        # zweiter Lauf: nur noch der abgewählte Melder
        pg.click('[data-a="plErkennen"]'); expect(pg.locator("#pe-anzahl")).to_have_text("1 von 1 gewählt")
        expect(pg.locator(D + "#pe-inhalt")).to_contain_text("6 Melder liegen schon auf dem Plan"); L.pruefe(pg.locator("#pe-verk").count() == 0, "zweiter Lauf bietet nur an, was fehlt")
        ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); L.pruefe(len(marker()) == 7 and len([m for m in liste(pg, "marker")]) == 7, "keine doppelten Marker")
        pg.click('[data-a="plErkennen"]'); expect(pg.locator(D + "#pe-inhalt")).to_contain_text("Alle 7 erkannten Melder liegen schon"); pg.click(D + "footer [data-zu]")
        # Plan ohne gespeicherten Text: PDF noch einmal wählen
        s = liste(pg, "plan")[0]["seiten"]
        speichere(pg, "plan", "plalt", {"anlage": "a1", "name": "Alter Plan", "seiten": s, "ebenen": ["melder"]})
        pg.goto(U.host + "/#/plan/plalt"); warte(pg, "document.querySelector('.editorkopf')?.textContent.includes('Alter Plan')"); pg.click('[data-a="plErkennen"]')
        pg.set_input_files(D + "#pe-datei", LEER); ok(pg); expect(pg.locator(D + ".fehler")).to_contain_text("keinen lesbaren Text"); L.gut("PDF ohne Text: klare Meldung")
        pg.set_input_files(D + "#pe-datei", PDF); ok(pg); pg.wait_for_selector(D + "#pe-inhalt")
        expect(pg.locator(D + ".pe-nummern")).to_contain_text("MG 1: 1–4 · MG 5: 1, 2 · MG 6: 1"); L.gut("früher hochgeladener Plan: alle Melder werden verknüpft")
        pg.set_viewport_size({"width": 390, "height": 800})
        pg.evaluate("document.querySelector('dialog[open] .x').click()")
        speichere(pg, "anlage", "a1", {"gruppen": [g for g in hol(pg, "a1")["gruppen"] if g["mg"] == 1]}); pg.wait_for_timeout(300)
        pg.click('[data-a="plErkennen"]'); pg.wait_for_selector(D + ".pe-gruppen")
        L.pruefe(pg.evaluate("(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1 && [...d.querySelectorAll('select')].every(s => s.getBoundingClientRect().right <= innerWidth); })()"), "Handy: Dialog läuft nicht über den Rand")
        if BILD:
            pg.screenshot(path=BILD + "/dialog-handy.png")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
