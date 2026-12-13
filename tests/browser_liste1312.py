"""Browsertest – Liste vom 13.12.2026 (docs/superpowers/plans/2026-12-13-liste-13-12-plan.md).
Aufruf: python tests/browser_liste1312.py [matrix|technik|planpopup|plaus|raster|bsb|ringliste|planleiste|adresse|geraete|planablage|messtabelle|rahmen|felder|bedienung]"""
import sys, os, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten, expect, HIER

L = Lauf("Liste 13.12.")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
G = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "alter": "2021", "melder": [{"nr": n} for n in range(1, 6)]},
     {"id": "g2", "mg": 2, "typ": "auto", "art": "ORM", "text": "Büros im Obergeschoss, Südflügel mit Besprechungsräumen", "ring": "1", "melder": [{"nr": n, **({"art": "T"} if n == 4 else {})} for n in range(1, 13)]},
     {"id": "g3", "mg": 3, "typ": "hand", "art": "DKM", "text": "Treppenhaus", "ring": "2", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 9}]}]
U = aufbauen(anlage={"gruppen": G, "steuer": [{"id": "s1", "gruppe": "Aufzug", "art": "Aufzug"}]},
             weitere=({"id": "pw", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "tage": ["2026-12-10"], "status": "laufend", "techniker": ["Ada Admin"]}},))
zelle = lambda pg, k: pg.locator('.melder-matrix .mz[data-k="%s"]' % k)
x_von = lambda pg, sel: pg.locator(sel).first.evaluate("e => Math.round(e.getBoundingClientRect().left)")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        if teil("matrix"):
            # A0 – Melder-Matrix im Raster des Service Assistant (Wartung)
            pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix .mz")
            xs = [x_von(pg, '.melder-matrix .mz[data-k="%s/3"]' % mg) for mg in (1, 2)]
            L.pruefe(abs(xs[0] - xs[1]) <= 1, "Melder Nr. 3 zweier Gruppen stehen in derselben Spalte", xs)
            x9 = [x_von(pg, '.melder-matrix .mz[data-k="2/9"]'), x_von(pg, '.melder-matrix .mz[data-k="3/9"]')]
            L.pruefe(abs(x9[0] - x9[1]) <= 1, "Lücke in den Nummern (1, 2, 9): Melder 9 steht in Spalte 9", x9)
            kopf = pg.locator("#pr-matrix .mxkopfz .mxnr").all_inner_texts()
            L.pruefe(kopf == [str(n) for n in range(1, 13)], "Kopfzeile mit den Nummern 1 … 12", kopf)
            xk = x_von(pg, "#pr-matrix .mxkopfz .mxnr:nth-child(9)")
            L.pruefe(abs(xk - x9[0]) <= 1, "Nummer im Kopf steht über ihrer Spalte", [xk, x9[0]])
            re_ = pg.locator('#pr-matrix .mzeile[data-mg="2"] .mrechts [data-s="offen"]').inner_text().strip()
            L.pruefe(re_ == "12" and pg.locator('#pr-matrix .mzeile[data-mg="1"] .mrechts [data-s="gesamt"]').inner_text().strip() == "5", "rechte Spalten: Gesamt und Offen je Gruppe", re_)
            L.pruefe("Gesamt" in pg.inner_text("#pr-matrix .mxkopfz .mrechts") and "Typ" in pg.inner_text("#pr-matrix .mxkopfz .mrechts"), "Titel der rechten Spalten im Kopf")
            pg.set_viewport_size({"width": 520, "height": 900}); pg.wait_for_timeout(200)
            pg.evaluate("() => { document.querySelector('#pr-matrix').scrollLeft = 300; }"); pg.wait_for_timeout(100)
            lage = pg.evaluate("() => { const m = document.querySelector('#pr-matrix').getBoundingClientRect(), k = document.querySelector('#pr-matrix .mzeile[data-mg=\"2\"] .mkopf').getBoundingClientRect(); return [document.querySelector('#pr-matrix').scrollLeft, Math.round(k.left - m.left)]; }")
            L.pruefe(lage[0] >= 100 and 0 <= lage[1] <= 12, "seitlich gerollt: die Spalte mit der MG bleibt links stehen", lage)
            pg.set_viewport_size({"width": 1280, "height": 950}); pg.wait_for_timeout(200)
            zelle(pg, "1/2").click(); warte(pg, "document.querySelector('.melder-matrix .mz[data-k=\"1/2\"]').classList.contains('ok')")
            farbe = zelle(pg, "1/2").evaluate("e => getComputedStyle(e).backgroundColor")
            L.pruefe(farbe == "rgb(191, 227, 198)", "geprüft: mattes Grün wie im Service Assistant", farbe)
            L.pruefe(zelle(pg, "1/2").locator(".mzs svg").count() == 1, "Symbol des Meldertyps bleibt im Feld")
            rund = zelle(pg, "1/1").evaluate("e => [getComputedStyle(e).borderRadius, e.getBoundingClientRect().width]")
            L.pruefe(rund[0] != "0px", "Felder abgerundet", rund)
            vor = x_von(pg, '.melder-matrix .mz[data-k="2/5"]')
            pg.select_option("#mx-typ", "T"); pg.wait_for_timeout(150)
            L.pruefe(zelle(pg, "2/4").is_visible() and not zelle(pg, "2/5").is_visible(), "Filter Meldertyp blendet andere Melder aus")
            x4 = [x_von(pg, '.melder-matrix .mz[data-k="2/4"]'), x_von(pg, "#pr-matrix .mxkopfz .mxnr:nth-child(4)")]
            L.pruefe(abs(x4[0] - x4[1]) <= 1, "mit Filter bleibt der Melder in seiner Spalte", x4)
            pg.click("#mx-leer"); pg.wait_for_timeout(100)
            L.pruefe(x_von(pg, '.melder-matrix .mz[data-k="2/5"]') == vor, "Filter gelöscht: alles steht wieder am Platz")
        if teil("technik"):
            # A1 – ein Reiter „Meldegruppen und Melder“ in der Optik der Matrix mit allen Funktionen; A2 – Steuermatrix als Reiter
            pg.goto(U.host + "/#/anlage/a1/technik"); pg.wait_for_selector("#at-matrix .mz")
            UR = [x.strip() for x in pg.locator(".unterreiter a").all_inner_texts()]; HM = [x.strip() for x in pg.locator(".seitenmenue a").all_inner_texts()]
            L.pruefe(UR.count("Meldegruppen und Melder") == 1 and "Melder-Matrix" not in UR and UR.count("Steuermatrix") == 1, "Unterreiter: ein Reiter für Meldegruppen und Melder, Steuermatrix dabei", UR)
            L.pruefe("Steuermatrix" not in HM and "Anlagentechnik" in HM, "Hauptmenü der Anlage ohne eigenen Reiter Steuermatrix", HM)
            L.pruefe(pg.locator('.unterreiter a.aktiv').inner_text().strip() == "Meldegruppen und Melder" and pg.locator("#at-matrix .mz[data-k]").count() == 20, "Ansicht zeigt die Matrix mit allen Meldern")
            K = [pg.locator('#tinhalt [data-a="%s"]' % a).count() for a in ("gruppeNeu", "gruppenSchnell", "melderImport", "mgWord")]
            L.pruefe(K == [1, 1, 1, 1], "Knöpfe aus „Meldegruppen und Melder“: neu, mehrere, Import, Word", K)
            S = pg.locator('#mg-auswahl [data-a="mgAktion"]')
            L.pruefe(S.count() == 5 and all(S.nth(i).is_disabled() and S.nth(i).is_visible() for i in range(5)), "Sammelaktionen sichtbar, ohne Auswahl gesperrt")
            pos = lambda: pg.locator('#mg-auswahl [data-a="mgAktion"], #tinhalt .titelzeile .b').evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })")
            vor = pos()
            pg.locator('input[data-c="mgWahl"][data-mg="1"]').click(); pg.locator('input[data-c="mgWahl"][data-mg="3"]').click(modifiers=["Shift"])
            L.pruefe(pg.locator('input[data-c="mgWahl"]:checked').count() == 3 and pg.inner_text("#mg-anz").startswith("3 "), "Häkchen und Umschalt-Klick wählen MG 1–3", pg.inner_text("#mg-anz"))
            L.pruefe(pos() == vor, "Schaltflächen stehen mit Auswahl am selben Platz", [vor, pos()])
            pg.click('#mg-auswahl [data-w="ring"]'); pg.locator("dialog[open] #ma-ring").select_option(label="anderer Wert …"); pg.locator("dialog[open] #ma-ring").fill("Ring 7"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe([g.get("ring") for g in hol(pg, "a1")["gruppen"]] == ["Ring 7"] * 3, "Sammelaktion „Primärleitung zuweisen“ wirkt auf die Auswahl")
            L.pruefe("Ring 7" in pg.inner_text('#at-matrix .mzeile[data-mg="2"] .mrechts') and "2021" in pg.inner_text('#at-matrix .mzeile[data-mg="1"] .mrechts') and "nicht automatisch" in pg.inner_text('#at-matrix .mzeile[data-mg="3"] .mrechts'), "rechte Spalten: Art, Typ, Primärleitung, Melderalter", pg.inner_text('#at-matrix .mzeile[data-mg="1"] .mrechts'))
            pg.click('[data-a="mgKeine"]')
            zelle(pg, "2/4").click(); pg.wait_for_selector("dialog[open]")
            L.pruefe("Melder" in pg.inner_text("dialog[open] h2, dialog[open] .dtitel, dialog[open] header") , "Klick auf einen Melder öffnet die Melder der Gruppe", pg.inner_text("dialog[open]")[:80])
            pg.locator("dialog[open] [data-zu]").first.click(); pg.wait_for_selector("dialog[open]", state="detached")
            zelle(pg, "2/4").click(button="right"); pg.wait_for_selector(".kontextmenue")
            mt = pg.inner_text(".kontextmenue")
            L.pruefe("Melder bearbeiten" in mt and "Auf Plan zeigen" in mt and "Notiz" in mt and "geprüft" not in mt and "Mangel" not in mt, "Menü am Melder ohne Prüfstände", mt)
            pg.keyboard.press("Escape")
            pg.click('#at-matrix .mkopf [data-gm="3"]'); pg.wait_for_selector(".kontextmenue")
            gt = pg.inner_text(".kontextmenue")
            L.pruefe("Bearbeiten" in gt and "Einzelne Melder" in gt and "Löschen" in gt, "„⋯“ an der Gruppe: Bearbeiten, Einzelne Melder, Löschen", gt)
            pg.click('.kontextmenue [data-mm="ag:bearb"]'); pg.wait_for_selector("dialog[open] #g-mg, dialog[open] [id$='mg']")
            pg.locator("dialog[open] [data-zu]").first.click(); pg.wait_for_selector("dialog[open]", state="detached")
            pg.goto(U.host + "/#/anlage/a1/technik/matrix"); pg.wait_for_selector("#at-matrix .mz")
            L.pruefe(pg.locator('.unterreiter a.aktiv').inner_text().strip() == "Meldegruppen und Melder", "alte Adresse …/technik/matrix zeigt die gemeinsame Ansicht")
            pg.goto(U.host + "/#/anlage/a1/matrix"); pg.wait_for_selector("#tinhalt table.matrix")
            L.pruefe(pg.locator('.unterreiter a.aktiv').inner_text().strip() == "Steuermatrix" and pg.locator('.seitenmenue a.aktiv').inner_text().strip() == "Anlagentechnik", "alte Adresse …/matrix zeigt die Steuermatrix unter Anlagentechnik")
            pg.locator('#tinhalt table.matrix button.mz').first.click(); pg.wait_for_timeout(300)
            L.pruefe(hol(pg, "a1").get("matrix", {}).get("s1") == [1], "Steuermatrix bleibt bedienbar", hol(pg, "a1").get("matrix"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
