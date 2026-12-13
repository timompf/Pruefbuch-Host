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
def bsb_anlegen(pg, art="zentrale"):
    """Blockschaltbild an der Anlage a1 erzeugen (Anlage › Dokumente › Dokumentation erstellen); liefert die Kennung des Dokuments"""
    pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-bsb"); pg.click('#dk-bsb [data-art="%s"]' % art)
    if art == "zentrale": pg.wait_for_selector("dialog[open]"); ok(pg)
    warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#bsb-svg svg")
    return pg.evaluate("location.hash.split('/')[2].split('?')[0]")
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
            L.pruefe(re_ == "12" and pg.locator('#pr-matrix .mzeile[data-mg="1"] .minfo [data-i="stand"]').inner_text().strip().endswith("/05"), "rechte Spalte Offen je Gruppe; die Zahl der Melder steht im Gruppenkopf (Nachtrag 19:59)", re_)
            L.pruefe("Offen" in pg.inner_text("#pr-matrix .mxkopfz .mrechts") and "Mängel" in pg.inner_text("#pr-matrix .mxkopfz .mrechts"), "Titel der rechten Spalten im Kopf")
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
            L.pruefe(pg.locator(".melder-matrix .mzst").count() == 0 and "Streifen" not in pg.inner_text("#haupt"), "kein Farbstreifen für die Art des Melders (Auftraggeber 17:39) – die Art zeigt das Symbol")
            L.pruefe("zd" in zelle(pg, "1/2").get_attribute("class").split() and "zb" in zelle(pg, "1/5").get_attribute("class").split() and "zd" not in zelle(pg, "1/1").get_attribute("class").split(), "Ecke für die Lage: Zwischendecke und Zwischenboden")
            lg = pg.inner_text(".mx-zeichen")
            L.pruefe("Zwischendecke" in lg and "Zwischenboden" in lg, "Legende nennt die Ecken", lg)
            for nr in (1, 3, 4, 5): zelle(pg, "1/%d" % nr).click(); pg.wait_for_timeout(150)
            L.pruefe(pg.locator("#pr-matrix .mzeile.g-fertig, #pr-matrix .mzeile.g-mangel").count() == 0 and pg.locator('#pr-matrix .mzeile[data-mg="1"] .mkopf > b').evaluate("e => getComputedStyle(e).backgroundColor") in ("rgba(0, 0, 0, 0)", "transparent"), "kein Stand der Gruppe am MG-Feld (Auftraggeber 17:55)")
            vor = x_von(pg, '.melder-matrix .mz[data-k="2/5"]')
            pg.select_option("#mx-typ", "T"); pg.wait_for_timeout(150)
            L.pruefe(zelle(pg, "2/4").is_visible() and not zelle(pg, "2/5").is_visible(), "Filter Meldertyp blendet andere Melder aus")
            x4 = [x_von(pg, '.melder-matrix .mz[data-k="2/4"]'), x_von(pg, "#pr-matrix .mxkopfz .mxnr:nth-child(4)")]
            L.pruefe(abs(x4[0] - x4[1]) <= 1, "mit Filter bleibt der Melder in seiner Spalte", x4)
            pg.click("#mx-leer"); pg.wait_for_timeout(100)
            L.pruefe(x_von(pg, '.melder-matrix .mz[data-k="2/5"]') == vor, "Filter gelöscht: alles steht wieder am Platz")
        if teil("kopf"):
            # Nachtrag des Auftraggebers 19:59: Gruppenkopf als festes Raster – MG über dem Text, daneben klein Typ · geprüft/von · Ring, Schaltflächen untereinander
            pg.set_viewport_size({"width": 1280, "height": 950}); pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix .mkopf .minfo")
            info = lambda mx, mg: pg.locator('%s .mzeile[data-mg="%s"] .minfo > span' % (mx, mg)).all_inner_texts()
            st0 = info("#pr-matrix", 1)[1]; n0 = int(info("#pr-matrix", 2)[1].split("/")[0])
            L.pruefe(re.fullmatch(r"\d\d/05", st0) and info("#pr-matrix", 1)[0] == "ORM" and info("#pr-matrix", 1)[2] == "1", "Gruppenkopf MG 1: Typ ORM · geprüft/von · Ring 1", info("#pr-matrix", 1))
            L.pruefe(info("#pr-matrix", 2)[0] == "autom." and info("#pr-matrix", 2)[1].endswith("/12"), "verschiedene automatische Typen in einer Gruppe: „autom.“", info("#pr-matrix", 2))
            L.pruefe(info("#pr-matrix", 3)[0] == "DKM" and info("#pr-matrix", 3)[2] == "2", "Gruppe mit Handfeuermeldern: DKM, Ring 2", info("#pr-matrix", 3))
            offen = pg.locator('#pr-matrix .mzeile[data-mg="2"] .mz[data-k]:not(.ok):not(.mangel):not(.frueher):not(.pnm):not(.np)').first; k = offen.get_attribute("data-k"); offen.click()
            warte(pg, "document.querySelector('.melder-matrix .mz[data-k=\"%s\"]').classList.contains('ok')" % k)
            L.pruefe(info("#pr-matrix", 2)[1] == "%02d/12" % (n0 + 1), "ein Melder geprüft: Zähler geprüft/von zählt mit", info("#pr-matrix", 2))
            m = pg.evaluate("""() => [...document.querySelectorAll('#pr-matrix > .mzeile')].map(z => { const r = s => { const e = z.querySelector(s); return e ? e.getBoundingClientRect() : null; }, k = r('.mkopf'), b = r('.mkopf > b'), t = r('.mkopf > small'), i = r('.minfo'), K = [...z.querySelectorAll('.mkopf > .b')].map(e => e.getBoundingClientRect());
                return { h: Math.round(k.height), kb: Math.round(k.width), ix: Math.round(i.left - k.left), iw: Math.round(i.width), bx: K.map(x => Math.round(x.left - k.left)), bw: K.map(x => Math.round(x.width)), unter: b.bottom <= t.top + 1 && Math.abs(b.left - t.left) <= 1, knopf: K.length < 2 || (K[0].bottom <= K[1].top + 1 && Math.abs(K[0].left - K[1].left) <= 1),
                    neben: t.right <= i.left + 1 && i.right <= K[0].left + 1, innen: K.every(x => x.right <= k.right + 1 && x.bottom <= k.bottom + 1) && t.bottom <= k.bottom + 1 && i.bottom <= k.bottom + 1 }; })""")
            gleich = lambda f: len({str(x[f]) for x in m}) == 1
            L.pruefe(all(x["unter"] and x["knopf"] and x["neben"] and x["innen"] for x in m), "Gruppenkopf: MG über dem Text, Angaben daneben, Schaltflächen untereinander, nichts ragt heraus", m)
            L.pruefe(all(gleich(f) for f in ("h", "kb", "ix", "iw", "bx", "bw")), "feste Größen: jede Gruppe gleich hoch, Kopf, Angaben und Schaltflächen gleich breit und an derselben Stelle (auch bei langem Text)", m)
            L.pruefe(pg.locator('#pr-matrix .mrechts [data-s="gesamt"], #pr-matrix .mrechts [data-s="ok"], #pr-matrix .mrechts [data-s="ring"], #pr-matrix .mrechts [data-s="typ"]').count() == 0 and pg.locator('#pr-matrix .mzeile[data-mg="2"] .mrechts [data-s="offen"]').count() == 1, "rechte Spalten: nur noch Mängel und Offen (Typ, geprüft/von und Ring stehen im Gruppenkopf)")
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector("#at-matrix .mkopf .minfo")
            ia = info("#at-matrix", 3); ma = pg.evaluate("() => [...document.querySelectorAll('#at-matrix > .mzeile')].map(z => [Math.round(z.querySelector('.mkopf').getBoundingClientRect().height), Math.round(z.querySelector('.mkopf').getBoundingClientRect().width), Math.round(z.querySelector('.minfo').getBoundingClientRect().left)])")
            L.pruefe(ia[0] == "DKM" and ia[1].endswith("/03") and ia[2] == "2" and len({str(x) for x in ma}) == 1, "Anlagentechnik: derselbe Gruppenkopf (Typ · im Jahr geprüft/von · Ring), feste Größen", [ia, ma])
            # große Gruppen: Matrix mit der Maus ziehen (drag-and-drop), ohne dass dabei ein Melder angeklickt wird
            pg.set_viewport_size({"width": 900, "height": 900}); pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix.ziehbar .mz")
            vor = pg.evaluate("() => [...document.querySelectorAll('#pr-matrix .mz.ok')].length"); bx = zelle(pg, "2/4").bounding_box()
            cur = pg.evaluate("() => getComputedStyle(document.querySelector('#pr-matrix .mzellen')).cursor")
            pg.mouse.move(bx["x"] + 10, bx["y"] + 10); pg.mouse.down(); pg.mouse.move(bx["x"] - 150, bx["y"] + 12, steps=6); pg.mouse.up(); pg.wait_for_timeout(200)
            sl = pg.evaluate("() => [document.querySelector('#pr-matrix').scrollLeft, [...document.querySelectorAll('#pr-matrix .mz.ok')].length]")
            L.pruefe(sl[0] >= 100 and sl[1] == vor and cur == "grab", "breite Matrix: mit der Maus ziehen verschiebt sie (Zeiger „Hand“), kein Melder wird dabei umgeschaltet", [sl, vor, cur])
            pg.set_viewport_size({"width": 1280, "height": 950})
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
            L.pruefe("7" == pg.inner_text('#at-matrix .mzeile[data-mg="2"] .minfo [data-i="ring"]').strip() and "2021" in pg.inner_text('#at-matrix .mzeile[data-mg="1"] .mrechts') and "nicht automatisch" in pg.inner_text('#at-matrix .mzeile[data-mg="3"] .mrechts'), "rechte Spalten Art und Melderalter; Typ und Primärleitung im Gruppenkopf (Nachtrag 19:59)", pg.inner_text('#at-matrix .mzeile[data-mg="1"] .mrechts'))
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
            m2vor = hol(pg, "pw").get("m_2")
            zelle(pg, "2/4").click(button="right"); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="plan"]'); pg.wait_for_selector("#plan-popup")
            warte(pg, "document.querySelector('#plan-popup img').naturalWidth > 0")
            L.pruefe(pg.evaluate("location.hash") == adr, "Adresse bleibt: die Wartung wird nicht verlassen", pg.evaluate("location.hash"))
            L.pruefe(pg.locator('#plan-popup [data-marker].hervor').count() == 1 and pg.locator('#plan-popup [data-marker]').count() == 2 and pg.locator('#plan-popup [data-marker].hervor').is_visible(), "Popup zeigt den Plan mit hervorgehobenem Melder und den übrigen Markern")
            L.pruefe(pg.locator('#plan-popup [data-pp="editor"]').count() == 1 and "2/4" in pg.inner_text("#plan-popup header"), "Knopf „Im Planeditor öffnen“, Titel nennt den Melder", pg.inner_text("#plan-popup header"))
            b0 = pg.locator("#plan-popup .planinhalt").evaluate("e => e.getBoundingClientRect().width"); pg.click('#plan-popup [data-pp="plus"]'); pg.wait_for_timeout(150)
            L.pruefe(pg.locator("#plan-popup .planinhalt").evaluate("e => e.getBoundingClientRect().width") > b0 * 1.3, "Zoom im Popup")
            pg.locator("#plan-popup [data-zu]").last.click(); pg.wait_for_selector("#plan-popup", state="detached")
            L.pruefe(pg.input_value("#mx-text") == "2" and zelle(pg, "2/4").is_visible() and not zelle(pg, "1/1").is_visible() and hol(pg, "pw").get("m_2") == m2vor, "nach dem Schließen: Filter steht, nichts wurde geprüft")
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
        if teil("bsb"):
            # C2 – Kabeltyp als Auswahlliste; C1 – Bild verschieben; C4 – Position bleibt nach Änderungen
            did = bsb_anlegen(pg)
            kid = pg.locator("#bsb-svg .kante[data-id]").first.get_attribute("data-id")
            pg.locator('#bsb-svg .kante[data-id="%s"] path.treffer' % kid).first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bk-kabel")
            L.pruefe(pg.locator("dialog[open] #bk-kabel").evaluate("e => e.tagName") == "SELECT" and pg.locator("dialog[open] #bk-kabel option").count() >= 6, "Kabeltyp im Kabeldialog ist eine Auswahlliste")
            pg.select_option("dialog[open] #bk-kabel", label="LWL"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(next(k for k in hol(pg, did)["bild"]["kanten"] if k["id"] == kid)["kabel"] == "LWL", "gewählter Kabeltyp gespeichert")
            pg.click('[data-a="bsbGeraet"]'); pg.wait_for_selector("dialog[open] #bz-kabel")
            L.pruefe(pg.locator("dialog[open] #bz-kabel").evaluate("e => e.tagName") == "SELECT", "auch „Gerät aufnehmen“ fragt den Kabeltyp als Auswahl"); pg.locator("dialog[open] [data-zu]").first.click()
            pg.goto(U.host + "/#/einstellungen/listen"); pg.wait_for_timeout(600)
            L.pruefe("Kabeltypen" in pg.inner_text("#haupt"), "Einstellungen › Auswahllisten führt die Kabeltypen")
            pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector("#bsb-svg svg")
            pg.click('[data-a="bsbZoom"][data-d="1"]'); pg.wait_for_timeout(200); pg.click('[data-a="bsbZoom"][data-d="1"]'); pg.wait_for_timeout(300)
            fl = pg.locator("#bsb-svg"); fl.scroll_into_view_if_needed(); box = fl.bounding_box()
            pg.evaluate("() => { const f = document.querySelector('#bsb-svg'); f.scrollLeft = 300; f.scrollTop = 250; }")
            pg.mouse.move(box["x"] + 500, box["y"] + 300); pg.mouse.down(); pg.mouse.move(box["x"] + 380, box["y"] + 220, steps=6); pg.mouse.up(); pg.wait_for_timeout(150)
            sl = pg.evaluate("() => { const f = document.querySelector('#bsb-svg'); return [f.scrollLeft, f.scrollTop]; }")
            L.pruefe(abs(sl[0] - 420) <= 6 and abs(sl[1] - 330) <= 6 and pg.locator("dialog[open]").count() == 0, "Ziehen auf der Fläche verschiebt das Bild (und öffnet keinen Dialog)", sl)
            pg.evaluate("() => scrollTo(0, 260)"); pg.wait_for_timeout(100)
            stand = lambda: pg.evaluate("() => { const f = document.querySelector('#bsb-svg'); return [Math.round(scrollY), Math.round(f.scrollLeft), Math.round(f.scrollTop)]; }")
            vor = stand()
            pg.evaluate("async () => { const K = await import('./js/kern.js'); K.UI.neuZeichnen(); await new Promise(r => setTimeout(r, 400)); K.UI.neuZeichnen(); }"); pg.wait_for_timeout(700)
            L.pruefe(all(abs(a - b) <= 2 for a, b in zip(vor, stand())), "Neuzeichnen im Hintergrund (Abgleich): Seite und Bildausschnitt bleiben stehen", [vor, stand()])
            gid = pg.locator("#bsb-svg .geraet[data-id]").first.get_attribute("data-id")
            pg.locator('#bsb-svg .geraet[data-id="%s"]' % gid).first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-name"); pg.fill("dialog[open] #bg-name", "Umbenannt"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(700)
            L.pruefe(all(abs(a - b) <= 2 for a, b in zip(vor, stand())), "nach einer Änderung im Dialog: Position gehalten", [vor, stand()])
        if teil("ringliste"):
            # C3 – Teilnehmerliste je Ring unter den Blättern, in beide Richtungen mit der Zeichnung verbunden
            did = bsb_anlegen(pg, "ringe"); pg.wait_for_selector(".bsb-tnliste")
            bild = lambda: hol(pg, did)["bild"]; ring = bild()["ringe"][0]; T0 = ring["teilnehmer"]
            L.pruefe(pg.locator(".bsb-tnliste").count() == len(bild()["ringe"]) and len(T0) >= 3, "je Ring eine aufklappbare Teilnehmerliste", [pg.locator(".bsb-tnliste").count(), len(T0)])
            li = '.bsb-tnliste[data-ring="%s"]' % ring["id"]; pg.locator(li + " > summary").click(); pg.wait_for_selector(li + " tr[data-tn]")
            L.pruefe(pg.locator(li + " tr[data-tn]").count() == len(T0) and [pg.input_value(li + ' tr[data-tn="%s"] [data-c="bsbTnPos"]' % x) for x in T0[:3]] == ["1", "2", "3"], "Zeilen in der Reihenfolge des Rings, Pos. 1 … n")
            pg.fill(li + ' tr[data-tn="%s"] [data-c="bsbTnPos"]' % T0[2], "1"); pg.dispatch_event(li + ' tr[data-tn="%s"] [data-c="bsbTnPos"]' % T0[2], "change"); warte(pg, "true"); pg.wait_for_timeout(400)
            folge = [g for g in pg.locator("#bsb-svg .geraet[data-id]").evaluate_all("E => E.map(e => e.dataset.id)") if g in T0]
            L.pruefe(bild()["ringe"][0]["teilnehmer"][:3] == [T0[2], T0[0], T0[1]] and folge[:3] == [T0[2], T0[0], T0[1]] and pg.locator(li + "[open] tr[data-tn]").first.get_attribute("data-tn") == T0[2], "Pos. von Teilnehmer 3 auf 1: Ring, Zeichnung und Liste zeigen ihn als ersten; die Liste bleibt offen", [bild()["ringe"][0]["teilnehmer"][:3], folge[:3]])
            pg.fill(li + ' tr[data-tn="%s"] [data-c="bsbTnName"]' % T0[0], "Flur vor Technik"); pg.dispatch_event(li + ' tr[data-tn="%s"] [data-c="bsbTnName"]' % T0[0], "change"); pg.wait_for_timeout(400)
            L.pruefe("Flur vor Technik" in pg.locator('#bsb-svg .geraet[data-id="%s"] title' % T0[0]).text_content(), "Bezeichnung in der Liste geändert: steht am Gerät in der Zeichnung")
            pg.click(li + ' tr[data-tn="%s"] [data-a="bsbTnPort"]' % T0[0]); pg.select_option("dialog[open] #tp-art", "ein"); pg.fill("dialog[open] #tp-text", "Türkontakt"); ok(pg); pg.wait_for_timeout(400)
            L.pruefe("Türkontakt" in pg.locator("#bsb-svg").text_content() and [p_["text"] for p_ in next(k for k in bild()["knoten"] if k["id"] == T0[0]).get("ports", [])] == ["Türkontakt"] and pg.locator(li + ' tr[data-tn="%s"] .tnport' % T0[0]).count() == 1, "Eingang in der Liste hinzugefügt: Pfeil mit Text in der Zeichnung")
            pg.select_option(li + ' tr[data-tn="%s"] [data-c="bsbTnKabel"]' % T0[1], label="JE-H(St)H 2×2×0,8 E30"); pg.wait_for_timeout(400)
            L.pruefe(next(k for k in bild()["kanten"] if k.get("ring") == ring["id"] and k["nach"] == T0[1] and not k.get("rueck"))["kabel"] == "JE-H(St)H 2×2×0,8 E30", "Kabel bis hierher: Auswahlliste ändert die Verbindung zum Teilnehmer")
            pg.fill(li + ' tr[data-tn="%s"] [data-c="bsbTnAbschnitt"]' % T0[1], "1. Obergeschoss"); pg.dispatch_event(li + ' tr[data-tn="%s"] [data-c="bsbTnAbschnitt"]' % T0[1], "change"); pg.wait_for_timeout(400)
            L.pruefe("1. Obergeschoss" in pg.locator("#bsb-svg").text_content(), "Abschnitt beginnt hier: Überschrift in der Zeichnung")
            pg.locator('#bsb-svg .geraet[data-id="%s"]' % T0[1]).first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-name"); pg.fill("dialog[open] #bg-name", "Büro 12"); ok(pg); pg.wait_for_timeout(400)
            L.pruefe(pg.input_value(li + ' tr[data-tn="%s"] [data-c="bsbTnName"]' % T0[1]) == "Büro 12", "im grafischen Dialog umbenannt: die Liste zeigt den Namen")
            pg.locator(li + ' tr[data-tn="%s"] td.tn-ref' % T0[1]).click(); pg.wait_for_timeout(200)
            L.pruefe(pg.locator('#bsb-svg .geraet.hervor[data-id="%s"]' % T0[1]).count() >= 1 and pg.locator("#bsb-svg .geraet.hervor").count() == pg.locator('#bsb-svg .geraet[data-id="%s"]' % T0[1]).count() and pg.locator(li + ' tr.gewaehlt[data-tn="%s"]' % T0[1]).count() == 1, "Zeile antippen: Teilnehmer in der Zeichnung hervorgehoben")
            pg.click(li + ' tr[data-tn="%s"] [data-a="bsbTnSchieb"][data-d="1"]' % T0[2]); pg.wait_for_timeout(400)
            L.pruefe(bild()["ringe"][0]["teilnehmer"][:2] == [T0[0], T0[2]], "▼ schiebt den Teilnehmer um eine Stelle", bild()["ringe"][0]["teilnehmer"][:3])
            n0 = len(bild()["ringe"][0]["teilnehmer"]); pg.click(li + ' tr[data-tn="%s"] [data-a="bsbTnWeg"]' % T0[2]); ok(pg); pg.wait_for_timeout(400)
            L.pruefe(len(bild()["ringe"][0]["teilnehmer"]) == n0 - 1 and T0[2] not in bild()["ringe"][0]["teilnehmer"] and pg.locator(li + ' tr[data-tn="%s"]' % T0[2]).count() == 0, "Entfernen nach Rückfrage: Teilnehmer aus Ring und Liste, Ring bleibt geschlossen")
        if teil("planleiste"):
            # D1–D4 – Planeditor: Schaltflächen statt Checkboxen, Beschriftung über einzelne Schalter, „nur MG“ als Auswahl, Notizen ohne Adresse/SN
            PL = plan_anlegen(pg, "Plan Leiste"); mk = marker(pg, PL, ref="1/1", typ="ORM", adr="17", notiz="Lüftung"); marker(pg, PL, ref="2/4", typ="T", x=0.6)
            nz = marker(pg, PL, ebene="notiz", art="notiz", notiz="Zugang Keller", adr="99", x=0.5, y=0.7)
            pg.goto(U.host + "/#/plan/" + PL); pg.wait_for_selector("#pl-svg [data-marker]"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0"); pg.wait_for_timeout(300)
            L.pruefe(pg.locator(".planleiste input[type=checkbox]").count() == 0 and pg.locator(".planleiste .schalter").count() >= 9, "Leiste ohne Checkboxen, dafür Schaltflächen", pg.locator(".planleiste .schalter").count())
            # Nachtrag des Auftraggebers 19:59: alle Felder der Leiste in einem einheitlichen Raster (gleiche Spalten in jeder Zeile, gleiche Höhe)
            pg.set_viewport_size({"width": 1500, "height": 1000}); pg.wait_for_timeout(200)
            war = pg.locator("#pl-setzen").get_attribute("aria-checked") == "true"
            if not war: pg.click("#pl-setzen"); pg.wait_for_timeout(200)
            rs = pg.evaluate("""() => { const S = '#pl-ansicht>*, #pl-filter>*, #pl-zeigen>*, #pl-ebenen>*, #pl-vor>:not(details), #pl-vmelder .pv-felder>*';
                const E = [...document.querySelectorAll(S)].filter(e => e.offsetParent), R = E.map(e => e.getBoundingClientRect()), x0 = Math.min(...R.map(r => r.left));
                const cs = getComputedStyle(document.querySelector('.planleiste')), u = parseFloat(cs.getPropertyValue('--pe')) * parseFloat(getComputedStyle(document.documentElement).fontSize), g = parseFloat(cs.getPropertyValue('--pg'));
                const N = [...document.querySelectorAll('#pl-vmelder .pv-name')].map(e => Math.round(e.getBoundingClientRect().left));
                return { n: E.length, u, g, schief: E.map((e, i) => [e.id || e.className, Math.round(R[i].left - x0), Math.round(R[i].width), Math.round(R[i].height)]).filter(([, l, w]) => Math.abs(l % (u + g)) > 1.5 && Math.abs(l % (u + g) - (u + g)) > 1.5 || Math.abs((w + g) % (u + g)) > 1.5 && Math.abs((w + g) % (u + g) - (u + g)) > 1.5),
                    hoch: [...new Set(R.map(r => Math.round(r.height)))], drin: E.concat([...document.querySelectorAll('#pl-vmelder .pv-felder>*')]).every(e => { const r = e.getBoundingClientRect(), l = document.querySelector('.planleiste').getBoundingClientRect(); return r.bottom <= l.bottom + 1 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.planleiste'); }), namen: [...new Set(N)], zeilen: [...new Set([...document.querySelectorAll('#pl-vmelder .pv-zeile')].map(e => Math.round(e.getBoundingClientRect().height)))], breit: document.querySelector('.planleiste').scrollWidth <= document.querySelector('.planleiste').clientWidth + 1,
                    eng: E.filter(e => [...e.querySelectorAll('select,input:not([type=range]),button')].concat(e.matches('button') ? [e] : []).some(c => c.scrollWidth > c.clientWidth + 2 && !c.matches('select'))).map(e => e.id || e.className) }; }""")
            L.pruefe(rs["n"] >= 18 and rs["u"] > 0 and not rs["schief"], "Planleiste: jedes Feld beginnt auf einer Rasterspalte und ist ein Vielfaches der Rasterbreite", rs)
            L.pruefe(len(rs["hoch"]) == 1 and len(rs["namen"]) == 1 and all((z + rs["g"]) % (rs["hoch"][0] + rs["g"]) == 0 and z <= 2 * rs["hoch"][0] + rs["g"] for z in rs["zeilen"]) and rs["drin"] and rs["breit"] and not rs["eng"], "Planleiste: alle Felder gleich hoch und innerhalb der Leiste, Zeilen der Voreinstellungen ohne Leerraum (höchstens ein Umbruch im Raster), Zeilennamen fluchten, kein Text abgeschnitten", rs)
            if not war: pg.click("#pl-setzen"); pg.wait_for_timeout(200)
            pg.set_viewport_size({"width": 1280, "height": 950}); pg.wait_for_timeout(200)
            akz = pg.evaluate("() => { const d = document.createElement('div'); d.style.background = 'var(--akzent)'; document.body.append(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; }")
            aus = pg.locator("#pl-setzen").evaluate("e => getComputedStyle(e).backgroundColor"); pg.click("#pl-setzen")
            an = pg.locator("#pl-setzen").evaluate("e => [getComputedStyle(e).backgroundColor, e.getAttribute('aria-checked')]")
            L.pruefe(an == [akz, "true"] and aus != akz, "aktive Schaltfläche in der Akzentfarbe", [aus, an, akz])
            pg.click("#pl-setzen")
            text = lambda: [x.replace("⚠ ", "") for x in pg.locator('#pl-svg [data-marker="%s"] .mlabel' % mk).all_text_contents()]
            L.pruefe(text() == ["1/1", "17"] and pg.locator("#pl-beschr").count() == 0, "Vorgabe: MG/Nr. und Adresse/SN; kein Dropdown „Beschriftung“ mehr", text())
            pg.click("#pl-z-typ"); pg.wait_for_timeout(150); t1 = text(); pg.click("#pl-z-notiz"); pg.wait_for_timeout(150); t2 = text(); pg.click("#pl-z-nr"); pg.click("#pl-z-adr"); pg.wait_for_timeout(150); t3 = text()
            L.pruefe(t1 == ["1/1 · ORM", "17"] and t2 == ["1/1 · ORM", "Lüftung", "17"] and t3 == ["ORM", "Lüftung"], "vier Schalter blenden MG/Nr., Meldertyp, Notiz und Adresse/SN einzeln ein und aus", [t1, t2, t3])
            L.pruefe(pg.locator('#pl-svg [data-marker="%s"] .madr' % nz).count() == 0, "Notiz-Marker zeigt keine Adresse/SN")
            pg.click("#pl-z-nr"); pg.click("#pl-z-adr"); pg.click("#pl-z-typ"); pg.click("#pl-z-notiz"); pg.wait_for_timeout(150)
            O = [x.strip() for x in pg.locator("#pl-mg option").all_inner_texts()]
            L.pruefe(pg.locator("#pl-mg").evaluate("e => e.tagName") == "SELECT" and O[0].startswith("alle") and len(O) == 3 and O[1].startswith("MG 1") and O[2].startswith("MG 2"), "„nur MG“ ist eine Auswahl der Meldegruppen dieses Plans", O)
            pg.select_option("#pl-mg", "2"); pg.wait_for_timeout(200)
            L.pruefe(pg.locator("#pl-svg [data-marker]").count() == 1, "Auswahl MG 2 zeigt nur deren Marker", pg.locator("#pl-svg [data-marker]").count())
            pg.select_option("#pl-mg", ""); pg.wait_for_timeout(200)
            ein = pg.locator('.planleiste [data-a="plZoom"][data-d="0"]')
            lage = lambda: pg.locator(".planleiste .planwerkzeug").first.locator("button, select, input").evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })")
            vor = lage()
            L.pruefe(ein.count() == 1 and ein.is_disabled(), "„Einpassen“ steht immer da, bei 100 % ausgegraut")
            pg.click('.planleiste [data-a="plZoom"][data-d="1"]'); pg.wait_for_timeout(250)
            L.pruefe(lage() == vor and pg.locator('.planleiste [data-a="plZoom"][data-d="0"]').is_enabled(), "nach dem Zoomen steht jede Schaltfläche am selben Platz", [vor[:4], lage()[:4]])
            pg.click('.planleiste [data-a="plZoom"][data-d="0"]'); pg.wait_for_timeout(250)
            pg.locator('#pl-svg [data-marker="%s"]' % nz).click(); pg.wait_for_selector("dialog[open]")
            L.pruefe(pg.locator("dialog[open] #md-adr").count() == 0 and pg.locator("dialog[open] #md-notiz").count() == 1, "Dialog des Notiz-Markers ohne Feld Adresse/SN"); pg.locator("dialog[open] [data-zu]").first.click(); warte(pg, "!document.querySelector('dialog[open]')")
            pg.locator('#pl-svg [data-marker="%s"] .symbol' % mk).click(); pg.wait_for_selector("dialog[open]")
            L.pruefe(pg.locator("dialog[open] #md-adr").count() == 1, "Melder-Marker behält das Feld Adresse/SN"); pg.locator("dialog[open] [data-zu]").first.click(); warte(pg, "!document.querySelector('dialog[open]')")
        if teil("adresse"):
            # D5 – Adressen beim Setzen hochzählen, mit Max.-Adresse und Hinweis
            PL = plan_anlegen(pg, "Plan Adressen"); pg.goto(U.host + "/#/plan/" + PL); pg.wait_for_selector("#pl-svg"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0"); pg.wait_for_timeout(300)
            pg.check("#pl-setzen"); pg.select_option("#pl-vtyp", "ORM"); pg.fill("#pl-vmg", "7"); pg.dispatch_event("#pl-vmg", "change"); pg.fill("#pl-vnr", "1"); pg.dispatch_event("#pl-vnr", "change")
            L.pruefe(pg.locator("#pl-vadran").count() == 1 and pg.locator("#pl-vadr").count() == 1 and pg.locator("#pl-vadrmax").count() == 1, "Voreinstellungen Melder: Adresse zählen, nächste Adresse, Max.-Adresse")
            # Nachtrag des Auftraggebers 19:04: Zeile heißt „Adresse/SN“, Reihenfolge Nr [] max. [] [+1]
            z = pg.evaluate("""() => { const Z = document.querySelector('#pl-vadresse'), n = Z.querySelector('.pv-name'), F = [...Z.querySelectorAll('input,button')];
                return { name: n.textContent.trim(), folge: F.map(e => e.id), texte: [...Z.querySelectorAll('label')].map(l => l.textContent.trim()), knopf: Z.querySelector('#pl-vadran').textContent.trim(),
                    frei: n.getBoundingClientRect().right <= (F[0].closest('label') || F[0]).getBoundingClientRect().left + 0.5 && n.scrollWidth <= n.clientWidth + 1,
                    links: [...Z.querySelectorAll('label,button')].map(e => Math.round(e.getBoundingClientRect().left)), oben: [...new Set([...Z.querySelectorAll('input,button')].map(e => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)))] }; }""")
            L.pruefe(z["name"] == "Adresse/SN" and z["folge"] == ["pl-vadr", "pl-vadrmax", "pl-vadran"] and z["texte"] == ["Nr", "max."] and z["knopf"] == "+1", "Adresszeile: Name „Adresse/SN“, Reihenfolge Nr [] max. [] [+1]", z)
            L.pruefe(z["frei"] and z["links"] == sorted(z["links"]) and len(z["oben"]) == 1, "Adresszeile: Name ragt nicht in die Felder, Felder stehen in einer Zeile von links nach rechts", z)
            pg.check("#pl-vadran"); pg.fill("#pl-vadr", "126"); pg.dispatch_event("#pl-vadr", "change"); pg.fill("#pl-vadrmax", "127"); pg.dispatch_event("#pl-vadrmax", "change")
            L.pruefe("Adr. 126 / 127" in pg.inner_text("#pl-vsum"), "Zusammenfassung nennt nächste und Max.-Adresse", pg.inner_text("#pl-vsum"))
            if not pg.locator("#pl-vdirekt").get_attribute("aria-checked") == "true": pg.check("#pl-vdirekt")
            pg.evaluate("scrollTo(0, document.querySelector('#pl-svg').getBoundingClientRect().top + scrollY - 80)")
            def setze(fx, n):
                pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); bx = pg.locator("#pl-svg").bounding_box(); pg.mouse.click(bx["x"] + bx["width"] * fx, bx["y"] + bx["height"] * 0.4)
                warte(pg, "document.querySelectorAll('#pl-svg .ebene-melder').length === %d" % n)
            setze(0.2, 1); setze(0.35, 2); hin = pg.inner_text("body"); setze(0.5, 3)
            A_ = {m["ref"]: m.get("adr", "") for m in liste(pg, "marker") if m.get("plan") == PL}
            L.pruefe(A_ == {"7/1": "126", "7/2": "127", "7/3": ""}, "Adressen 126 und 127 vergeben, danach keine mehr", A_)
            L.pruefe("Max.-Adresse 127 erreicht" in hin, "Hinweis beim Erreichen der Max.-Adresse", hin[-200:])
            L.pruefe(pg.input_value("#pl-vadr") == "" and "Adr. – / 127" in pg.inner_text("#pl-vsum"), "die Zählung hält an, bis eine neue Startadresse eingetragen ist", [pg.input_value("#pl-vadr"), pg.inner_text("#pl-vsum")])
            pg.fill("#pl-vadr", "10"); pg.dispatch_event("#pl-vadr", "change"); pg.uncheck("#pl-vdirekt"); bx = pg.locator("#pl-svg").bounding_box(); pg.mouse.click(bx["x"] + bx["width"] * 0.65, bx["y"] + bx["height"] * 0.4); pg.wait_for_selector("dialog[open] #mk-adr")
            L.pruefe(pg.input_value("dialog[open] #mk-adr") == "10", "mit Rückfrage: die vorgeschlagene Adresse steht im Dialog und ist änderbar", pg.input_value("dialog[open] #mk-adr"))
            pg.fill("dialog[open] #mk-adr", "20"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(200)
            L.pruefe(pg.input_value("#pl-vadr") == "21", "nach einer geänderten Adresse zählt es von dort weiter", pg.input_value("#pl-vadr"))
        if teil("rahmen"):
            # E1 – Plan, Blockschaltbild und Dokument im Rahmen ihrer Herkunft: Seitenmenü bleibt, „← Zurück“ führt genau zurück
            PL = plan_anlegen(pg, "Plan Rahmen"); pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector('[data-plan="%s"]' % PL); pg.click('[data-plan="%s"]' % PL); pg.wait_for_selector("#pl-svg")
            HM = [x.strip() for x in pg.locator(".seitenmenue a").all_inner_texts()]
            L.pruefe("Anlagentechnik" in HM and "Mängel" in " ".join(HM) and pg.locator(".seitenmenue a.aktiv").inner_text().strip() == "Pläne", "Plan aus der Anlage: Seitenmenü der Anlage bleibt, „Pläne“ aktiv", HM)
            L.pruefe(pg.locator("#haupt [data-zurueck]").count() == 1 and pg.locator("#haupt [data-zurueck]").get_attribute("href") == "#/anlage/a1/plaene", "Zurück-Schaltfläche im Planeditor")
            pg.click(".seitenmenue >> text=Dokumente"); warte(pg, "location.hash.startsWith('#/anlage/a1/dokumente')"); L.gut("aus dem Planeditor in einen anderen Reiter gewechselt")
            pg.go_back(); pg.wait_for_selector("#pl-svg"); pg.click("#haupt [data-zurueck]"); warte(pg, "location.hash === '#/anlage/a1/plaene'"); L.gut("„← Zurück“ führt zur Planliste der Anlage")
            did = bsb_anlegen(pg)
            L.pruefe(pg.locator(".seitenmenue a.aktiv").inner_text().strip() == "Dokumente" and pg.locator("#haupt [data-zurueck]").count() == 1 and pg.locator("#bsb-svg svg").count() >= 1, "Blockschaltbild der Anlage: Seitenmenü der Anlage, „Dokumente“ aktiv, Zurück-Schaltfläche")
            pg.click("#haupt [data-zurueck]"); warte(pg, "location.hash.startsWith('#/anlage/a1/dokumente')"); L.gut("„← Zurück“ aus dem Blockschaltbild")
            pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg); pg.goto(U.host + "/#/ibn/%s/plaene" % pid); pg.wait_for_selector('[data-plan="%s"]' % PL); pg.click('[data-plan="%s"]' % PL); pg.wait_for_selector("#pl-svg")
            IM = [x.strip() for x in pg.locator(".seitenmenue a").all_inner_texts()]
            L.pruefe(any(x.startswith("Schallmessung") for x in IM) and pg.locator(".seitenmenue a.aktiv").get_attribute("data-reiter") == "plaene" and pg.locator("#haupt [data-zurueck]").get_attribute("href") == "#/ibn/%s/plaene" % pid, "Plan aus der Inbetriebnahme: Menü der Inbetriebnahme bleibt, Zurück führt in ihren Reiter Pläne", IM[:6])
            pg.click('.seitenmenue a[data-reiter="anlage"]'); warte(pg, "location.hash.endsWith('/anlage')"); L.gut("aus dem Plan in einen Reiter der Inbetriebnahme gewechselt")
            pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.wait_for_selector("#dk-erzeugen"); pg.click('#dk-erzeugen [data-art="mgverz"]'); warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#dk-bloecke")
            L.pruefe(pg.locator(".seitenmenue a.aktiv").get_attribute("data-reiter") == "dokumentation" and pg.locator("#haupt [data-zurueck]").get_attribute("href") == "#/ibn/%s/dokumentation" % pid, "Dokument der Inbetriebnahme: ihr Menü bleibt, „Dokumentation“ aktiv")
            pg.goto(U.host + "/#/plan/" + PL); pg.wait_for_selector("#pl-svg")
            L.pruefe(pg.locator(".seitenmenue a.aktiv").inner_text().strip() == "Pläne", "Adresse ohne Herkunft (Lesezeichen): Rahmen der Anlage")
        if teil("einstellungen"):
            # Bilder „einstellungen 1 / 2“ (To-Do 13.12.2026): Die Listen der Symbol-Einstellungen dürfen nicht rücken, wenn ein Symbol mit längerem Namen gewählt wird
            pg.goto(U.host + "/#/einstellungen/listen"); pg.wait_for_selector("#le-s #le-sg"); pg.select_option("#le-sg", index=3); pg.wait_for_timeout(200)
            S2 = pg.locator("#le-s .hed select").nth(1); n = S2.locator("option").count(); lagen = []
            for i in range(n):
                pg.locator("#le-s .hed select").nth(1).select_option(index=i); pg.wait_for_timeout(120)
                lagen.append(pg.evaluate("() => [...document.querySelectorAll('#le-s .hed select')].map(s => { const r = s.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }).concat([[Math.round(document.querySelector('#le-symbild').getBoundingClientRect().left), Math.round(document.querySelector('#le-symbild').getBoundingClientRect().width)]])"))
            L.pruefe(n >= 5 and all(x == lagen[0] for x in lagen), "Symbol-Einstellungen: Listen und Vorschau stehen bei jedem Symbol an derselben Stelle (festes Raster)", [x for x in lagen if x != lagen[0]][:2] + lagen[:1])
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
