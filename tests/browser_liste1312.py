"""Browsertest – Liste vom 13.12.2026 (docs/superpowers/plans/2026-12-13-liste-13-12-plan.md).
Aufruf: python tests/browser_liste1312.py [matrix|technik|planpopup|plaus|raster|bsb|ringliste|planleiste|adresse|geraete|planablage|messtabelle|rahmen|felder|bedienung]"""
import sys, os, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten, expect, HIER

L = Lauf("Liste 13.12.")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
G = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "alter": "2021", "melder": [{"nr": n, **({"lage": "zd"} if n == 2 else {"lage": "zb", "alter": "2019"} if n == 5 else {})} for n in range(1, 6)]},
     {"id": "g2", "mg": 2, "typ": "auto", "art": "ORM", "text": "Büros im Obergeschoss, Südflügel mit Besprechungsräumen", "ring": "1", "melder": [{"nr": n, **({"art": "T"} if n == 4 else {})} for n in range(1, 13)]},
     {"id": "g3", "mg": 3, "typ": "hand", "art": "DKM", "text": "Treppenhaus", "ring": "2", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 9}]}]
U = aufbauen(anlage={"gruppen": G, "steuer": [{"id": "s1", "gruppe": "Aufzug", "art": "Aufzug"}]},
             weitere=({"id": "pw", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "tage": ["2026-12-10"], "status": "laufend", "techniker": ["Ada Admin"]}},))
zelle = lambda pg, k: pg.locator('.melder-matrix .mz[data-k="%s"]' % k)
x_von = lambda pg, sel: pg.locator(sel).first.evaluate("e => Math.round(e.getBoundingClientRect().left)")
def plan_anlegen(pg, name="Grundriss EG"):
    """Plan (Bild) an der Anlage a1 hochladen; liefert die Kennung"""
    vorher = {x["id"] for x in liste(pg, "plan")}
    pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector('[data-a="plNeu"]')
    pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", name); pg.set_input_files("dialog[open] #pl-datei", os.path.join(HIER, "beispieldaten", "plan_bild.png")); ok(pg)
    pg.wait_for_selector("[data-plan]"); warte(pg, "!document.querySelector('dialog[open]')")
    return [x for x in liste(pg, "plan") if x["id"] not in vorher and not x.get("kopieVon")][0]["id"]
def marker(pg, plan, **f):
    d = {"plan": plan, "anlage": "a1", "seite": 1, "ebene": "melder", "art": "melder", "darstellung": "symbol", "x": 0.3, "y": 0.4}; d.update(f)
    return speichere(pg, "marker", None, d)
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
            # zusätzliche Markierungen aus dem Service Assistant (Auftraggeber 13.12.2026, 17:29)
            L.pruefe(zelle(pg, "2/4").locator(".mzst.s-t").count() == 1 and zelle(pg, "1/1").locator(".mzst.s-o").count() == 1 and zelle(pg, "3/1").locator(".mzst.s-h").count() == 1, "Farbstreifen nach Art des Melders (optisch, thermisch, Handfeuermelder)")
            L.pruefe("zd" in zelle(pg, "1/2").get_attribute("class").split() and "zb" in zelle(pg, "1/5").get_attribute("class").split() and "zd" not in zelle(pg, "1/1").get_attribute("class").split(), "Ecke für die Lage: Zwischendecke und Zwischenboden")
            lg = pg.inner_text(".mx-zeichen")
            L.pruefe("thermisch" in lg and "optisch" in lg and "Handfeuermelder" in lg and "Zwischendecke" in lg and "Ansaug" not in lg, "Legende nennt nur die vorkommenden Streifen und die Ecken", lg)
            for nr in (1, 3, 4, 5): zelle(pg, "1/%d" % nr).click(); pg.wait_for_timeout(150)
            warte(pg, "document.querySelector('#pr-matrix .mzeile[data-mg=\"1\"]').classList.contains('g-fertig')")
            L.pruefe(pg.locator('#pr-matrix .mzeile[data-mg="1"].g-fertig').count() == 1 and pg.locator('#pr-matrix .mzeile[data-mg="2"].g-fertig').count() == 0, "vollständig geprüfte Gruppe ist am MG-Feld markiert")
            zelle(pg, "2/1").click(); pg.wait_for_timeout(150); zelle(pg, "2/1").click(); warte(pg, "document.querySelector('#pr-matrix .mzeile[data-mg=\"2\"]').classList.contains('g-mangel')")
            L.gut("Gruppe mit Mangel ist am MG-Feld markiert")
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
        if teil("planpopup"):
            # A3 – „Auf Plan zeigen“ öffnet den Plan als Popup; die Ansicht dahinter bleibt
            PL = plan_anlegen(pg); mk = marker(pg, PL, ref="2/4", typ="T", x=0.6, y=0.3); marker(pg, PL, ref="1/1", typ="ORM", x=0.2, y=0.2)
            pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix .mz"); pg.fill("#mx-text", "2"); pg.wait_for_timeout(200)
            adr = pg.evaluate("location.hash")
            zelle(pg, "2/4").click(button="right"); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="plan"]'); pg.wait_for_selector("#plan-popup")
            warte(pg, "document.querySelector('#plan-popup img').naturalWidth > 0")
            L.pruefe(pg.evaluate("location.hash") == adr, "Adresse bleibt: die Wartung wird nicht verlassen", pg.evaluate("location.hash"))
            L.pruefe(pg.locator('#plan-popup [data-marker].hervor').count() == 1 and pg.locator('#plan-popup [data-marker]').count() == 2 and pg.locator('#plan-popup [data-marker].hervor').is_visible(), "Popup zeigt den Plan mit hervorgehobenem Melder und den übrigen Markern")
            L.pruefe(pg.locator('#plan-popup [data-pp="editor"]').count() == 1 and "2/4" in pg.inner_text("#plan-popup header"), "Knopf „Im Planeditor öffnen“, Titel nennt den Melder", pg.inner_text("#plan-popup header"))
            b0 = pg.locator("#plan-popup .planinhalt").evaluate("e => e.getBoundingClientRect().width"); pg.click('#plan-popup [data-pp="plus"]'); pg.wait_for_timeout(150)
            L.pruefe(pg.locator("#plan-popup .planinhalt").evaluate("e => e.getBoundingClientRect().width") > b0 * 1.3, "Zoom im Popup")
            pg.locator("#plan-popup [data-zu]").last.click(); pg.wait_for_selector("#plan-popup", state="detached")
            L.pruefe(pg.input_value("#mx-text") == "2" and zelle(pg, "2/4").is_visible() and not zelle(pg, "1/1").is_visible() and hol(pg, "pw").get("m_2") is None, "nach dem Schließen: Filter steht, nichts wurde geprüft")
            zelle(pg, "2/5").click(button="right"); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="plan"]'); pg.wait_for_timeout(400)
            L.pruefe(pg.locator("#plan-popup").count() == 0 and "noch nicht auf einem Plan" in pg.inner_text("body"), "Melder ohne Marker: Hinweis, kein Popup")
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector("#at-matrix .mz")
            zelle(pg, "1/1").click(button="right"); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="plan"]'); pg.wait_for_selector("#plan-popup")
            pg.click('#plan-popup [data-pp="editor"]'); pg.wait_for_selector("#pl-svg")
            L.pruefe("#/plan/" + PL in pg.evaluate("location.hash") and pg.locator('#pl-svg [data-marker].hervor').count() == 1, "„Im Planeditor öffnen“ führt in den Editor zum Melder", pg.evaluate("location.hash"))
        if teil("plaus"):
            # A4 – Hinweis der Plausibilitätsprüfung als Mangel oder Bemerkung mit frei änderbarem Text
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector(".plauskarte .plaus")
            L.pruefe(pg.locator('.plaus select[data-c="plArt"]').count() == 1 and pg.locator('.plaus input[type=checkbox]').count() == 0 and "nicht bestätigt" in pg.inner_text(".plauskarte summary"), "Auswahl statt Häkchen: offen, zulässige Abweichung, Mangel, Bemerkung", pg.inner_text(".plauskarte summary"))
            W = pg.locator('.plaus select[data-c="plArt"] option').evaluate_all("L => L.map(o => o.value)")
            L.pruefe(W == ["", "abw", "mangel", "bem"], "vier Möglichkeiten", W)
            pg.select_option('.plaus select[data-c="plArt"]', "mangel"); pg.wait_for_selector('.plaus textarea[data-c="plText"]')
            M = [m for m in liste(pg, "mangel") if m.get("quelle") == "Plausibilitätsprüfung"]
            L.pruefe(len(M) == 1 and M[0]["anlage"] == "a1" and M[0]["status"] == "offen" and "0 Termine im Jahr" in M[0]["text"] and pg.input_value('.plaus textarea[data-c="plText"]') == M[0]["text"], "„Mangel“ legt einen Mangel mit dem Text des Hinweises an", M)
            L.pruefe("nicht bestätigt" not in pg.inner_text(".plauskarte summary") and pg.locator('.plaus a[href*="maengel"]').count() == 1, "Hinweis gilt als bearbeitet und verweist auf den Mangel", pg.inner_text(".plauskarte summary"))
            pg.fill('.plaus textarea[data-c="plText"]', "Wartungsintervall mit dem Betreiber klären"); pg.locator('.plaus textarea[data-c="plText"]').blur(); pg.wait_for_timeout(300)
            L.pruefe(hol(pg, M[0]["id"])["text"] == "Wartungsintervall mit dem Betreiber klären", "Text am Hinweis ändern ändert den Mangel", hol(pg, M[0]["id"])["text"])
            pg.select_option('.plaus select[data-c="plArt"]', "bem"); pg.wait_for_selector("dialog[open]"); ok(pg); pg.wait_for_timeout(400)
            m2 = hol(pg, M[0]["id"]); ab = list((hol(pg, "a1").get("abw") or {}).values())[0]
            L.pruefe(m2["status"] == "geloescht" and ab.get("art") == "bem" and ab.get("bem") == "Wartungsintervall mit dem Betreiber klären" and not ab.get("mangel"), "Wechsel auf „Bemerkung“: Rückfrage, Mangel als gelöscht vermerkt, Text bleibt", [m2.get("status"), ab])
            pg.fill('.plaus textarea[data-c="plText"]', "jährliche Wartung vereinbart"); pg.locator('.plaus textarea[data-c="plText"]').blur(); pg.wait_for_timeout(300)
            L.pruefe(list(hol(pg, "a1")["abw"].values())[0]["bem"] == "jährliche Wartung vereinbart", "Bemerkung frei änderbar")
            pg.select_option('.plaus select[data-c="plArt"]', ""); pg.wait_for_timeout(300)
            L.pruefe(not hol(pg, "a1").get("abw") and "nicht bestätigt" in pg.inner_text(".plauskarte summary") and pg.locator('.plaus textarea').count() == 0, "zurück auf „offen“", hol(pg, "a1").get("abw"))
            speichere(pg, "anlage", "a1", {"abw": {"soll0": {"ok": True, "grund": "alt"}}}); pg.wait_for_timeout(300)
        if teil("raster"):
            # B2 – Prüfpunkte und Ergebnisliste im festen Raster; B3 – doppelte Schaltflächen; D9 – Popup Messpunkt
            pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
            pg.goto(U.host + "/#/ibn/%s/melder" % pid); pg.wait_for_selector("#iinhalt .ibzeile.ib-auto")
            hx = pg.locator("#iinhalt .ib-auto .ib-manuell input").evaluate_all("L => L.map(e => Math.round(e.getBoundingClientRect().left))")
            L.pruefe(len(hx) >= 5 and max(hx) - min(hx) <= 1, "Häkchen „manuell erfassen“ stehen in allen Zeilen untereinander", hx)
            fx = pg.locator("#iinhalt .ibzeile > .ibfeld").evaluate_all("L => L.map(e => Math.round(e.getBoundingClientRect().left))")
            L.pruefe(max(fx) - min(fx) <= 1, "alle Ergebnisbereiche beginnen an derselben Stelle", sorted(set(fx)))
            ax = pg.locator("#iinhalt .ib-auto .autowert").evaluate_all("L => L.map(e => Math.round(e.getBoundingClientRect().left))")
            L.pruefe(max(ax) - min(ax) <= 1, "Stand der automatischen Punkte beginnt überall an derselben Stelle", sorted(set(ax)))
            pg.goto(U.host + "/#/anlage/a1/pruefungen"); pg.wait_for_selector("#ainhalt h2")
            T = [x.strip() for x in pg.locator("#ainhalt .titelzeile .b").all_inner_texts()]; K = [x.strip() for x in pg.locator("#haupt > .titelzeile .b, #haupt .titelzeile:not(#ainhalt .titelzeile) .b").all_inner_texts()]
            L.pruefe(T == ["Meldertausch"], "Reiter Prüfungen: nur noch „Meldertausch“ (Wartung und Inbetriebnahme stehen im Kopf)", T)
            L.pruefe(any("Wartung" in k for k in K) and "Inbetriebnahme" in K, "Kopf der Anlage behält Wartung / Inspektion und Inbetriebnahme", K)
            pg.goto(U.host + "/#/ibn/%s/schallmessung" % pid); pg.wait_for_selector('[data-a="mpNeu"]'); pg.locator('[data-a="mpNeu"]').first.click(); pg.wait_for_selector("dialog[open] #mp-nr")
            lage = lambda s: pg.locator("dialog[open] " + s).evaluate("e => { const r = (e.closest('label, .feld') || e).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.top + r.height / 2)]; }")
            ru, al, sl, ub, be, ra = lage("#mp-ruhe"), lage("#mp-alarm"), lage("#mp-schlaf"), lage("#mp-ueberschrieben"), lage("#mp-bem"), pg.locator("dialog[open] .raster").evaluate("e => Math.round(e.getBoundingClientRect().width)")
            L.pruefe(ru[1] == al[1] and ru[0] < al[0], "Ruhepegel und Alarmschallpegel in einer Zeile", [ru, al])
            L.pruefe(abs(sl[3] - ub[3]) <= 2 and sl[0] < ub[0], "Schlafraum und „Bewertung überschreiben“ in einer Zeile (gleiche Mitte)", [sl, ub])
            L.pruefe(be[2] >= ra * 0.9 and be[1] > sl[1], "Bemerkung über die volle Breite, zuletzt", [be, ra])
            pg.locator("dialog[open] [data-zu]").first.click()
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
