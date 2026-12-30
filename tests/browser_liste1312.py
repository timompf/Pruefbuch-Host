"""Browsertest – Liste vom 13.12.2026 (docs/superpowers/plans/2026-12-13-liste-13-12-plan.md, im Git-Verlauf).
Aufruf: python tests/browser_liste1312.py [matrix|technik|planpopup|plaus|raster|bsb|ringliste|planleiste|adresse|geraete|planablage|messtabelle|rahmen|felder|bedienung]"""
import sys, os, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import waehle, ruhe, box, Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten, expect, HIER, ruhig, stabil, steht, technik_frei

L = Lauf("Liste 13.12.")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
G = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "alter": "2021", "melder": [{"nr": n, **({"lage": "zd"} if n == 2 else {"lage": "zb", "alter": "2019"} if n == 5 else {})} for n in range(1, 6)]},
     {"id": "g2", "mg": 2, "typ": "auto", "art": "ORM", "text": "Büros im Obergeschoss, Südflügel mit Besprechungsräumen", "ring": "1", "melder": [{"nr": n, **({"art": "T"} if n == 4 else {})} for n in range(1, 13)]},
     {"id": "g3", "mg": 3, "typ": "hand", "art": "DKM", "text": "Treppenhaus", "ring": "2", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 9}]}]
U = aufbauen(anlage={"gruppen": G, "steuer": [{"id": "s1", "gruppe": "Aufzug", "art": "Aufzug"}]},
             weitere=({"id": "pw", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "tage": ["2026-12-10"], "status": "laufend", "techniker": ["Ada Admin"]}},))
zelle = lambda pg, k: pg.locator('.melder-matrix .mz[data-k="%s"]' % k)
def x_von(pg, sel):
    """linke Kante eines Elements; 0 heißt „gerade neu gezeichnet“ (Abgleich) – dann nach der nächsten Ruhe noch einmal messen"""
    for _ in range(5):
        ruhe(pg); x = pg.locator(sel).first.evaluate("e => Math.round(e.getBoundingClientRect().left)")
        if x: return x
    return x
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
        technik_frei(pg, "a1")   # Lastenheft 16.12.2026 (1.0): Dialoge der Anlagentechnik ohne Vorgang prüfen (Administrator)
        if teil("matrix"):
            # A0 – Melder-Matrix im Raster (Wartung)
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
            pg.set_viewport_size({"width": 520, "height": 900}); ruhe(pg)
            pg.evaluate("() => { document.querySelector('#pr-matrix').scrollLeft = 300; }"); ruhe(pg)
            lage = pg.evaluate("() => { const m = document.querySelector('#pr-matrix').getBoundingClientRect(), k = document.querySelector('#pr-matrix .mzeile[data-mg=\"2\"] .mkopf').getBoundingClientRect(); return [document.querySelector('#pr-matrix').scrollLeft, Math.round(k.left - m.left)]; }")
            L.pruefe(lage[0] >= 100 and 0 <= lage[1] <= 12, "seitlich gerollt: die Spalte mit der MG bleibt links stehen", lage)
            pg.set_viewport_size({"width": 1280, "height": 950}); ruhe(pg)
            zelle(pg, "1/2").click(); warte(pg, "document.querySelector('.melder-matrix .mz[data-k=\"1/2\"]').classList.contains('ok')")
            farbe = zelle(pg, "1/2").evaluate("e => getComputedStyle(e).backgroundColor")
            L.pruefe(farbe == "rgb(191, 227, 198)", "geprüft: mattes Grün", farbe)
            L.pruefe(zelle(pg, "1/2").locator(".mzs svg").count() == 1, "Symbol des Meldertyps bleibt im Feld")
            rund = zelle(pg, "1/1").evaluate("e => [getComputedStyle(e).borderRadius, e.getBoundingClientRect().width]")
            L.pruefe(rund[0] != "0px", "Felder abgerundet", rund)
            # zusätzliche Markierungen (Auftraggeber 13.12.2026, 17:29)
            L.pruefe(pg.locator(".melder-matrix .mzst").count() == 0 and "Streifen" not in pg.inner_text("#haupt"), "kein Farbstreifen für die Art des Melders (Auftraggeber 17:39) – die Art zeigt das Symbol")
            L.pruefe("zd" in zelle(pg, "1/2").get_attribute("class").split() and "zb" in zelle(pg, "1/5").get_attribute("class").split() and "zd" not in zelle(pg, "1/1").get_attribute("class").split(), "Ecke für die Lage: Zwischendecke und Zwischenboden")
            lg = pg.inner_text(".mx-zeichen")
            L.pruefe("Zwischendecke" in lg and "Zwischenboden" in lg, "Legende nennt die Ecken", lg)
            for nr in (1, 3, 4, 5): zelle(pg, "1/%d" % nr).click(); ruhe(pg)
            L.pruefe(pg.locator("#pr-matrix .mzeile.g-fertig, #pr-matrix .mzeile.g-mangel").count() == 0 and pg.locator('#pr-matrix .mzeile[data-mg="1"] .mkopf > b').evaluate("e => getComputedStyle(e).backgroundColor") in ("rgba(0, 0, 0, 0)", "transparent"), "kein Stand der Gruppe am MG-Feld (Auftraggeber 17:55)")
            vor = x_von(pg, '.melder-matrix .mz[data-k="2/5"]')
            pg.select_option("#mx-typ", "T"); ruhe(pg)
            L.pruefe(zelle(pg, "2/4").is_visible() and not zelle(pg, "2/5").is_visible(), "Filter Meldertyp blendet andere Melder aus")
            x4 = [x_von(pg, '.melder-matrix .mz[data-k="2/4"]'), x_von(pg, "#pr-matrix .mxkopfz .mxnr:nth-child(4)")]
            L.pruefe(abs(x4[0] - x4[1]) <= 1, "mit Filter bleibt der Melder in seiner Spalte", x4)
            pg.click("#mx-leer"); ruhe(pg)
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
            pg.set_viewport_size({"width": 900, "height": 1300}); pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix.ziehbar .mz")
            schmal = pg.add_style_tag(content="#pr-matrix{max-width:480px}"); ruhe(pg)      # seit 30.12.2026 ohne Spalte „Schritte“: die Matrix passt sonst ganz ins Bild
            vor = pg.evaluate("() => [...document.querySelectorAll('#pr-matrix .mz.ok')].length"); bx = box(pg, zelle(pg, "2/4"))
            cur = pg.evaluate("() => getComputedStyle(document.querySelector('#pr-matrix .mzellen')).cursor")
            pg.mouse.move(bx["x"] + 10, bx["y"] + 10); pg.mouse.down(); pg.mouse.move(bx["x"] - 150, bx["y"] + 12, steps=6); pg.mouse.up(); ruhe(pg)
            sl = pg.evaluate("() => [document.querySelector('#pr-matrix').scrollLeft, [...document.querySelectorAll('#pr-matrix .mz.ok')].length]")
            L.pruefe(sl[0] >= 100 and sl[1] == vor and cur == "grab", "breite Matrix: mit der Maus ziehen verschiebt sie (Zeiger „Hand“), kein Melder wird dabei umgeschaltet", [sl, vor, cur])
            # K4.2: zeichnet ein Abgleich die Matrix während des Ziehens neu, zieht die Maus die neue Matrix weiter
            pg.evaluate("() => { document.querySelector('#pr-matrix').scrollLeft = 0; }"); ruhe(pg); bx = box(pg, zelle(pg, "2/4"))
            pg.mouse.move(bx["x"] + 10, bx["y"] + 10); pg.mouse.down(); pg.mouse.move(bx["x"] - 40, bx["y"] + 12, steps=3)
            pg.evaluate("async () => (await import('./js/kern.js')).UI.neuZeichnen()")
            pg.mouse.move(bx["x"] - 150, bx["y"] + 12, steps=3); pg.mouse.up(); ruhe(pg)
            sl2 = pg.evaluate("() => document.querySelector('#pr-matrix').scrollLeft")
            L.pruefe(sl2 >= 100, "K4.2: Neuzeichnen mitten im Ziehen – die Matrix folgt weiter der Maus", sl2)
            schmal.evaluate("s => s.remove()")
            pg.set_viewport_size({"width": 1280, "height": 950})
        if teil("technik"):
            # A1 – ein Reiter „Meldegruppen und Melder“ in der Optik der Matrix mit allen Funktionen; A2 – Steuermatrix als Reiter
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector("#at-matrix .mz")
            UR = [x.strip() for x in pg.locator(".unterreiter a").all_inner_texts()]; HM = [x.strip() for x in pg.locator(".seitenmenue a").all_inner_texts()]
            L.pruefe(UR.count("Meldegruppen und Melder") == 1 and "Melder-Matrix" not in UR and UR.count("Steuermatrix") == 1, "Unterreiter: ein Reiter für Meldegruppen und Melder, Steuermatrix dabei", UR)
            L.pruefe("Steuermatrix" not in HM and "Anlagentechnik" in HM, "Hauptmenü der Anlage ohne eigenen Reiter Steuermatrix", HM)
            L.pruefe(pg.locator('.unterreiter a.aktiv').inner_text().strip() == "Meldegruppen und Melder" and pg.locator("#at-matrix .mz[data-k]").count() == 20, "Ansicht zeigt die Matrix mit allen Meldern")
            K = [pg.locator('#tinhalt [data-a="%s"]' % a).count() for a in ("gruppeNeu", "gruppenSchnell", "melderImport", "mgWord")]
            L.pruefe(K == [1, 1, 1, 1], "Knöpfe aus „Meldegruppen und Melder“: neu, mehrere, Import, Word", K)
            S = pg.locator('#mg-auswahl [data-a="mgAktion"]')
            L.pruefe(S.count() == 5 and all(S.nth(i).is_disabled() and S.nth(i).is_visible() for i in range(5)), "Sammelaktionen sichtbar, ohne Auswahl gesperrt")
            pos = lambda: pg.locator('#mg-auswahl [data-a="mgAktion"], #tinhalt .titelzeile .b').evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left + scrollX), Math.round(r.top + scrollY)]; })")   # Lage in der Seite: Playwright rollt das Häkchen ggf. in den Blick
            vor = pos()
            pg.locator('input[data-c="mgWahl"][data-mg="1"]').click(); pg.locator('input[data-c="mgWahl"][data-mg="3"]').click(modifiers=["Shift"])
            L.pruefe(pg.locator('input[data-c="mgWahl"]:checked').count() == 3 and pg.inner_text("#mg-anz").startswith("3 "), "Häkchen und Umschalt-Klick wählen MG 1–3", pg.inner_text("#mg-anz"))
            L.pruefe(pos() == vor, "Schaltflächen stehen mit Auswahl am selben Platz", [vor, pos()])
            pg.click('#mg-auswahl [data-w="ring"]'); pg.locator("dialog[open] #ma-ring").select_option(label="anderer Wert …"); pg.locator("dialog[open] #ma-ring").fill("Ring 7"); ok(pg); ruhe(pg)
            L.pruefe([g.get("ring") for g in hol(pg, "a1")["gruppen"]] == ["Ring 7"] * 3, "Sammelaktion „Primärleitung zuweisen“ wirkt auf die Auswahl")
            L.pruefe("7" == pg.inner_text('#at-matrix .mzeile[data-mg="2"] .minfo [data-i="ring"]').strip() and pg.locator('#at-matrix .mrechts [data-s="art"], #at-matrix .mrechts [data-s="alter"]').count() == 0, "keine rechten Spalten Art und Melderalter mehr (Auftrag 20.12.2026); Typ und Primärleitung im Gruppenkopf", pg.inner_text('#at-matrix .mzeile[data-mg="1"]'))
            L.pruefe("Ø" in pg.inner_text("#mx-k-alter") and "ohne Angabe" in pg.inner_text("#mx-k-alter"), "Kachel „Melderalter“ unter der Matrix", pg.inner_text("#mx-k-alter"))
            pg.click("#mx-k-alter"); pg.wait_for_selector("dialog[open] #mx-alter")
            ma = pg.inner_text("dialog[open]"); Z = pg.locator("dialog[open] #mx-alter tbody tr").all_inner_texts()
            L.pruefe("Melderalter" in ma and len(Z) == 4 and Z[0].startswith("2019") and Z[1].startswith("2021") and "ohne Angabe" in Z[2] and "MG 1" in Z[0] and "MG 2, 3" in Z[2] and "Summe" in Z[3] and "20" in Z[3], "Melderalter-Übersicht im Popup: Jahrgänge 2019 und 2021, ohne Angabe (MG 2, 3), Summe", Z)
            pg.click("dialog[open] footer button"); pg.wait_for_selector("dialog[open]", state="detached")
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
            pg.goto(U.host + "/#/anlage/a1/matrix"); pg.wait_for_selector("#tinhalt #sm-ansicht")   # 16.12.2026 (3.3): neue Steuermatrix
            L.pruefe(pg.locator('.unterreiter a.aktiv').inner_text().strip() == "Steuermatrix" and pg.locator('.seitenmenue a.aktiv').inner_text().strip() == "Anlagentechnik", "alte Adresse …/matrix zeigt die Steuermatrix unter Anlagentechnik")
            pg.click('[data-a="smNeu"]'); d = pg.locator("dialog[open]"); d.locator("[data-sm-st]").first.check(); d.locator('[data-a="smMgPlus"]').click(); d.locator(".sm-mg").last.fill("1"); ok(pg); ruhe(pg)
            L.pruefe(any(k.startswith("sm_") and v and v.get("mg") == [1] for k, v in hol(pg, "a1").items()), "Steuermatrix bleibt bedienbar (Zuordnung sm_*)")
        if teil("planpopup"):
            # A3 – „Auf Plan zeigen“ öffnet den Plan als Popup; die Ansicht dahinter bleibt
            PL = plan_anlegen(pg); mk = marker(pg, PL, ref="2/4", typ="T", x=0.6, y=0.3); marker(pg, PL, ref="1/1", typ="ORM", x=0.2, y=0.2)
            pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix .mz"); pg.fill("#mx-text", "2"); ruhe(pg)
            adr = pg.evaluate("location.hash")
            m2vor = hol(pg, "pw").get("m_2")
            zelle(pg, "2/4").click(button="right"); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="plan"]'); pg.wait_for_selector("#plan-popup")
            warte(pg, "document.querySelector('#plan-popup img').naturalWidth > 0")
            L.pruefe(pg.evaluate("location.hash") == adr, "Adresse bleibt: die Wartung wird nicht verlassen", pg.evaluate("location.hash"))
            L.pruefe(pg.locator('#plan-popup [data-marker].hervor').count() == 1 and pg.locator('#plan-popup [data-marker]').count() == 2 and pg.locator('#plan-popup [data-marker].hervor').is_visible(), "Popup zeigt den Plan mit hervorgehobenem Melder und den übrigen Markern")
            L.pruefe(pg.locator('#plan-popup [data-pp="editor"]').count() == 1 and "2/4" in pg.inner_text("#plan-popup header"), "Knopf „Im Planeditor öffnen“, Titel nennt den Melder", pg.inner_text("#plan-popup header"))
            b0 = pg.locator("#plan-popup .planinhalt").evaluate("e => e.getBoundingClientRect().width"); pg.click('#plan-popup [data-zoom="1"]'); ruhe(pg)
            L.pruefe(pg.locator("#plan-popup .planinhalt").evaluate("e => e.getBoundingClientRect().width") > b0 * 1.3, "Zoom im Popup")
            pg.locator("#plan-popup [data-zu]").last.click(); pg.wait_for_selector("#plan-popup", state="detached")
            L.pruefe(pg.input_value("#mx-text") == "2" and zelle(pg, "2/4").is_visible() and not zelle(pg, "1/1").is_visible() and hol(pg, "pw").get("m_2") == m2vor, "nach dem Schließen: Filter steht, nichts wurde geprüft")
            zelle(pg, "2/5").click(button="right"); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="plan"]'); ruhe(pg)
            L.pruefe(pg.locator("#plan-popup").count() == 0 and "noch nicht auf einem Plan" in pg.inner_text("body"), "Melder ohne Marker: Hinweis, kein Popup")
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector("#at-matrix .mz")
            zelle(pg, "1/1").click(button="right"); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="plan"]'); pg.wait_for_selector("#plan-popup")
            pg.click('#plan-popup [data-pp="editor"]'); pg.wait_for_selector("#pl-svg")
            L.pruefe("#/plan/" + PL in pg.evaluate("location.hash") and pg.locator('#pl-svg [data-marker].hervor').count() == 1, "„Im Planeditor öffnen“ führt in den Editor zum Melder", pg.evaluate("location.hash"))
        if teil("plaus"):
            # A4 – Hinweis der Plausibilitätsprüfung als Mangel oder Bemerkung mit frei änderbarem Text
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector(".plauskarte .plaus")
            kz = pg.inner_text("#an-melderalter")
            L.pruefe("Melderalter" in kz and "Ø" in kz and "ab 2019" in (mt := pg.get_attribute("#an-melderalter", "title")) and "15 ohne Angabe" in mt and (pg.get_attribute("#an-melderalter", "href") or "").endswith("/technik/gruppen") and pg.locator("#an-kennzahlen > .sk-k").count() == 7, "Übersicht der Anlage: Kachel Melderalter (Kurzfassung) mit Verweis auf die Übersicht unter der Matrix (20.12.2026)", kz)
            L.pruefe(pg.locator('.plaus select[data-c="plArt"]').count() == 1 and pg.locator('.plaus input[type=checkbox]').count() == 0 and "nicht bestätigt" in pg.inner_text(".plauskarte summary"), "Auswahl statt Häkchen: offen, zulässige Abweichung, Mangel, Bemerkung", pg.inner_text(".plauskarte summary"))
            W = pg.locator('.plaus select[data-c="plArt"] option').evaluate_all("L => L.map(o => o.value)")
            L.pruefe(W == ["", "abw", "mangel", "bem"], "vier Möglichkeiten", W)
            pg.select_option('.plaus select[data-c="plArt"]', "mangel"); pg.wait_for_selector('.plaus textarea[data-c="plText"]')
            M = [m for m in liste(pg, "mangel") if m.get("quelle") == "Plausibilitätsprüfung"]
            L.pruefe(len(M) == 1 and M[0]["anlage"] == "a1" and M[0]["status"] == "offen" and "0 Termine im Jahr" in M[0]["text"] and pg.input_value('.plaus textarea[data-c="plText"]') == M[0]["text"], "„Mangel“ legt einen Mangel mit dem Text des Hinweises an", M)
            L.pruefe("nicht bestätigt" not in pg.inner_text(".plauskarte summary") and pg.locator('.plaus a[href*="maengel"]').count() == 1, "Hinweis gilt als bearbeitet und verweist auf den Mangel", pg.inner_text(".plauskarte summary"))
            pg.fill('.plaus textarea[data-c="plText"]', "Wartungsintervall mit dem Betreiber klären"); pg.locator('.plaus textarea[data-c="plText"]').blur(); ruhe(pg)
            L.pruefe(hol(pg, M[0]["id"])["text"] == "Wartungsintervall mit dem Betreiber klären", "Text am Hinweis ändern ändert den Mangel", hol(pg, M[0]["id"])["text"])
            pg.select_option('.plaus select[data-c="plArt"]', "bem"); pg.wait_for_selector("dialog[open]"); ok(pg); ruhe(pg)
            m2 = hol(pg, M[0]["id"]); ab = list((hol(pg, "a1").get("abw") or {}).values())[0]
            L.pruefe(m2["status"] == "geloescht" and ab.get("art") == "bem" and ab.get("bem") == "Wartungsintervall mit dem Betreiber klären" and not ab.get("mangel"), "Wechsel auf „Bemerkung“: Rückfrage, Mangel als gelöscht vermerkt, Text bleibt", [m2.get("status"), ab])
            pg.fill('.plaus textarea[data-c="plText"]', "jährliche Wartung vereinbart"); pg.locator('.plaus textarea[data-c="plText"]').blur(); ruhe(pg)
            L.pruefe(list(hol(pg, "a1")["abw"].values())[0]["bem"] == "jährliche Wartung vereinbart", "Bemerkung frei änderbar")
            pg.select_option('.plaus select[data-c="plArt"]', ""); ruhe(pg)
            L.pruefe(not hol(pg, "a1").get("abw") and "nicht bestätigt" in pg.inner_text(".plauskarte summary") and pg.locator('.plaus textarea').count() == 0, "zurück auf „offen“", hol(pg, "a1").get("abw"))
            speichere(pg, "anlage", "a1", {"abw": {"soll0": {"ok": True, "grund": "alt"}}}); ruhe(pg)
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
            L.pruefe(T == [], "Reiter Prüfungen: keine Startknöpfe – alles steht im Kopf der Anlage (23.12.2026)", T)
            L.pruefe(K == ["Wartung fortsetzen"] and pg.locator("#an-vorgang [data-a=anVorgang]").count() == 11, "Kopf der Anlage: ein Hauptknopf (laufende Wartung) und „＋ Vorgang“", K)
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
            pg.goto(U.host + "/#/einstellungen/listen"); ruhe(pg)
            L.pruefe("Kabeltypen" in pg.inner_text("#haupt"), "Einstellungen › Auswahllisten führt die Kabeltypen")
            pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector("#bsb-svg svg")
            # Bedingungen statt fester Wartezeiten (GitHub Actions: Neuzeichnen nach dem Zoomen oder durch den Abgleich ersetzte #bsb-svg mitten im Rollen)
            ruhig(pg); pg.click('[data-a="bsbZoom"][data-d="1"]'); warte(pg, "document.querySelector('#bsb-zoomwert')?.textContent.trim() === '150 %'")
            pg.click('[data-a="bsbZoom"][data-d="1"]'); warte(pg, "document.querySelector('#bsb-zoomwert')?.textContent.trim() === '200 %'"); ruhig(pg); steht(pg, "#bsb-svg")
            fl_box = pg.evaluate("() => { const f = document.querySelector('#bsb-svg'); f.scrollIntoViewIfNeeded(true); const r = f.getBoundingClientRect(); return { x: r.x, y: r.y }; }")
            pg.evaluate("() => { const f = document.querySelector('#bsb-svg'); f.scrollLeft = 300; f.scrollTop = 250; }")
            pg.mouse.move(fl_box["x"] + 500, fl_box["y"] + 300); pg.mouse.down(); pg.mouse.move(fl_box["x"] + 380, fl_box["y"] + 220, steps=6); pg.mouse.up()
            sl = stabil(pg, "(() => { const f = document.querySelector('#bsb-svg'); return [f.scrollLeft, f.scrollTop]; })()")
            L.pruefe(abs(sl[0] - 420) <= 6 and abs(sl[1] - 330) <= 6 and pg.locator("dialog[open]").count() == 0, "Ziehen auf der Fläche verschiebt das Bild (und öffnet keinen Dialog)", sl)
            pg.evaluate("() => scrollTo(0, 260)"); stabil(pg, "scrollY")
            stand = lambda: pg.evaluate("() => { const f = document.querySelector('#bsb-svg'); return [Math.round(scrollY), Math.round(f.scrollLeft), Math.round(f.scrollTop)]; }")
            vor = stand()
            pg.evaluate("async () => { const K = await import('./js/kern.js'); K.UI.neuZeichnen(); await new Promise(r => setTimeout(r, 400)); K.UI.neuZeichnen(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }"); ruhig(pg)
            L.pruefe(all(abs(a - b) <= 2 for a, b in zip(vor, stand())), "Neuzeichnen im Hintergrund (Abgleich): Seite und Bildausschnitt bleiben stehen", [vor, stand()])
            gid = pg.locator("#bsb-svg .geraet[data-id]").first.get_attribute("data-id")
            pg.locator('#bsb-svg .geraet[data-id="%s"]' % gid).first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-name"); pg.fill("dialog[open] #bg-name", "Umbenannt"); ok(pg); warte(pg, "!document.querySelector('dialog[open]') && document.querySelector('#bsb-svg').textContent.includes('Umbenannt')"); ruhig(pg); pg.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
            L.pruefe(all(abs(a - b) <= 2 for a, b in zip(vor, stand())), "nach einer Änderung im Dialog: Position gehalten", [vor, stand()])
        if teil("ringliste"):
            # C3 – Teilnehmerliste je Ring unter den Blättern, in beide Richtungen mit der Zeichnung verbunden
            did = bsb_anlegen(pg, "ringe"); pg.wait_for_selector(".bsb-tnliste")
            bild = lambda: hol(pg, did)["bild"]; ring = bild()["ringe"][0]; T0 = ring["teilnehmer"]
            L.pruefe(pg.locator(".bsb-tnliste").count() == len(bild()["ringe"]) and len(T0) >= 3, "je Ring eine aufklappbare Teilnehmerliste", [pg.locator(".bsb-tnliste").count(), len(T0)])
            li = '.bsb-tnliste[data-ring="%s"]' % ring["id"]; pg.locator(li + " > summary").click(); pg.wait_for_selector(li + " tr[data-tn]")
            L.pruefe(pg.locator(li + " tr[data-tn]").count() == len(T0) and [pg.input_value(li + ' tr[data-tn="%s"] [data-c="bsbTnPos"]' % x) for x in T0[:3]] == ["1", "2", "3"], "Zeilen in der Reihenfolge des Rings, Pos. 1 … n")
            pg.fill(li + ' tr[data-tn="%s"] [data-c="bsbTnPos"]' % T0[2], "1"); pg.dispatch_event(li + ' tr[data-tn="%s"] [data-c="bsbTnPos"]' % T0[2], "change"); warte(pg, "true"); ruhe(pg)
            folge = [g for g in pg.locator("#bsb-svg .geraet[data-id]").evaluate_all("E => E.map(e => e.dataset.id)") if g in T0]
            L.pruefe(bild()["ringe"][0]["teilnehmer"][:3] == [T0[2], T0[0], T0[1]] and folge[:3] == [T0[2], T0[0], T0[1]] and pg.locator(li + "[open] tr[data-tn]").first.get_attribute("data-tn") == T0[2], "Pos. von Teilnehmer 3 auf 1: Ring, Zeichnung und Liste zeigen ihn als ersten; die Liste bleibt offen", [bild()["ringe"][0]["teilnehmer"][:3], folge[:3]])
            pg.fill(li + ' tr[data-tn="%s"] [data-c="bsbTnName"]' % T0[0], "Flur vor Technik"); pg.dispatch_event(li + ' tr[data-tn="%s"] [data-c="bsbTnName"]' % T0[0], "change"); ruhe(pg)
            L.pruefe("Flur vor Technik" in pg.locator('#bsb-svg .geraet[data-id="%s"] title' % T0[0]).text_content(), "Bezeichnung in der Liste geändert: steht am Gerät in der Zeichnung")
            pg.click(li + ' tr[data-tn="%s"] [data-a="bsbTnPort"]' % T0[0]); pg.select_option("dialog[open] #tp-art", "ein"); pg.fill("dialog[open] #tp-text", "Türkontakt"); ok(pg); ruhe(pg)
            L.pruefe("Türkontakt" in pg.locator("#bsb-svg").text_content() and [p_["text"] for p_ in next(k for k in bild()["knoten"] if k["id"] == T0[0]).get("ports", [])] == ["Türkontakt"] and pg.locator(li + ' tr[data-tn="%s"] .tnport' % T0[0]).count() == 1, "Eingang in der Liste hinzugefügt: Pfeil mit Text in der Zeichnung")
            pg.select_option(li + ' tr[data-tn="%s"] [data-c="bsbTnKabel"]' % T0[1], label="JE-H(St)H 2×2×0,8 E30"); ruhe(pg)
            L.pruefe(next(k for k in bild()["kanten"] if k.get("ring") == ring["id"] and k["nach"] == T0[1] and not k.get("rueck"))["kabel"] == "JE-H(St)H 2×2×0,8 E30", "Kabel bis hierher: Auswahlliste ändert die Verbindung zum Teilnehmer")
            pg.fill(li + ' tr[data-tn="%s"] [data-c="bsbTnAbschnitt"]' % T0[1], "1. Obergeschoss"); pg.dispatch_event(li + ' tr[data-tn="%s"] [data-c="bsbTnAbschnitt"]' % T0[1], "change"); ruhe(pg)
            L.pruefe("1. Obergeschoss" in pg.locator("#bsb-svg").text_content(), "Abschnitt beginnt hier: Überschrift in der Zeichnung")
            pg.locator('#bsb-svg .geraet[data-id="%s"]' % T0[1]).first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-name"); pg.fill("dialog[open] #bg-name", "Büro 12"); ok(pg); ruhe(pg)
            L.pruefe(pg.input_value(li + ' tr[data-tn="%s"] [data-c="bsbTnName"]' % T0[1]) == "Büro 12", "im grafischen Dialog umbenannt: die Liste zeigt den Namen")
            pg.locator(li + ' tr[data-tn="%s"] td.tn-ref' % T0[1]).click(); ruhe(pg)
            L.pruefe(pg.locator('#bsb-svg .geraet.hervor[data-id="%s"]' % T0[1]).count() >= 1 and pg.locator("#bsb-svg .geraet.hervor").count() == pg.locator('#bsb-svg .geraet[data-id="%s"]' % T0[1]).count() and pg.locator(li + ' tr.gewaehlt[data-tn="%s"]' % T0[1]).count() == 1, "Zeile antippen: Teilnehmer in der Zeichnung hervorgehoben")
            pg.click(li + ' tr[data-tn="%s"] [data-a="bsbTnSchieb"][data-d="1"]' % T0[2]); ruhe(pg)
            L.pruefe(bild()["ringe"][0]["teilnehmer"][:2] == [T0[0], T0[2]], "▼ schiebt den Teilnehmer um eine Stelle", bild()["ringe"][0]["teilnehmer"][:3])
            n0 = len(bild()["ringe"][0]["teilnehmer"]); pg.click(li + ' tr[data-tn="%s"] [data-a="bsbTnWeg"]' % T0[2]); ok(pg); ruhe(pg)
            L.pruefe(len(bild()["ringe"][0]["teilnehmer"]) == n0 - 1 and T0[2] not in bild()["ringe"][0]["teilnehmer"] and pg.locator(li + ' tr[data-tn="%s"]' % T0[2]).count() == 0, "Entfernen nach Rückfrage: Teilnehmer aus Ring und Liste, Ring bleibt geschlossen")
        if teil("planleiste"):
            # D1–D4 – Planeditor: Schaltflächen statt Checkboxen, Beschriftung über einzelne Schalter, „nur MG“ als Auswahl, Notizen ohne Adresse/SN
            PL = plan_anlegen(pg, "Plan Leiste"); mk = marker(pg, PL, ref="1/1", typ="ORM", adr="17", notiz="Lüftung"); marker(pg, PL, ref="2/4", typ="T", x=0.6)
            nz = marker(pg, PL, ebene="notiz", art="notiz", notiz="Zugang Keller", adr="99", x=0.5, y=0.7)
            pg.goto(U.host + "/#/plan/" + PL); pg.wait_for_selector("#pl-svg [data-marker]"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0"); ruhe(pg)
            L.pruefe(pg.locator(".planleiste input[type=checkbox]").count() == 0 and pg.locator(".planleiste .schalter").count() >= 9, "Leiste ohne Checkboxen, dafür Schaltflächen", pg.locator(".planleiste .schalter").count())
            # Nachtrag des Auftraggebers 19:59: alle Felder der Leiste in einem einheitlichen Raster (gleiche Spalten in jeder Zeile, gleiche Höhe)
            pg.set_viewport_size({"width": 1500, "height": 1000}); ruhe(pg)
            war = pg.locator("#pl-setzen").get_attribute("aria-checked") == "true"
            if not war: pg.click("#pl-setzen"); ruhe(pg)
            rs = pg.evaluate("""() => { const S = '#pl-ansicht>*, #pl-filter>*, #pl-zeigen>*, #pl-ebenen>*, #pl-vor>:not(details), #pl-vmelder .pv-felder>*';
                const E = [...document.querySelectorAll(S)].filter(e => e.offsetParent), R = E.map(e => e.getBoundingClientRect()), x0 = Math.min(...R.map(r => r.left));
                const cs = getComputedStyle(document.querySelector('.planleiste')), u = parseFloat(cs.getPropertyValue('--pe')) * parseFloat(getComputedStyle(document.documentElement).fontSize), g = parseFloat(cs.getPropertyValue('--pg'));
                const N = [...document.querySelectorAll('#pl-vmelder .pv-name')].map(e => Math.round(e.getBoundingClientRect().left));
                return { n: E.length, u, g, schief: E.map((e, i) => e.closest("#pl-ebenen") ? [] : [e.id || e.className, Math.round(R[i].left - x0), Math.round(R[i].width), Math.round(R[i].height)]).filter(([, l, w]) => Math.abs(l % (u + g)) > 1.5 && Math.abs(l % (u + g) - (u + g)) > 1.5 || Math.abs((w + g) % (u + g)) > 1.5 && Math.abs((w + g) % (u + g) - (u + g)) > 1.5),
                    hoch: [...new Set(R.map(r => Math.round(r.height)))], drin: E.concat([...document.querySelectorAll('#pl-vmelder .pv-felder>*')]).every(e => { const r = e.getBoundingClientRect(), l = document.querySelector('.planleiste').getBoundingClientRect(); return r.bottom <= l.bottom + 1 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.planleiste'); }), namen: [...new Set(N)], zeilen: [...new Set([...document.querySelectorAll('#pl-vmelder .pv-zeile')].map(e => Math.round(e.getBoundingClientRect().height)))], breit: document.querySelector('.planleiste').scrollWidth <= document.querySelector('.planleiste').clientWidth + 1,
                    eng: E.filter(e => [...e.querySelectorAll('select,input:not([type=range]),button')].concat(e.matches('button') ? [e] : []).some(c => c.scrollWidth > c.clientWidth + 2 && !c.matches('select'))).map(e => e.id || e.className) }; }""")
            L.pruefe(rs["n"] >= 18 and rs["u"] > 0 and not rs["schief"], "Planleiste: jedes Feld beginnt auf einer Rasterspalte und ist ein Vielfaches der Rasterbreite (Ebenen: so breit wie ihr Name, 30.12.2026)", rs)
            L.pruefe(len(rs["hoch"]) == 1 and len(rs["namen"]) == 1 and all((z + rs["g"]) % (rs["hoch"][0] + rs["g"]) == 0 and z <= 2 * rs["hoch"][0] + rs["g"] for z in rs["zeilen"]) and rs["drin"] and rs["breit"] and not rs["eng"], "Planleiste: alle Felder gleich hoch und innerhalb der Leiste, Zeilen der Voreinstellungen ohne Leerraum (höchstens ein Umbruch im Raster), Zeilennamen fluchten, kein Text abgeschnitten", rs)
            if not war: pg.click("#pl-setzen"); ruhe(pg)
            pg.set_viewport_size({"width": 1280, "height": 950}); ruhe(pg)
            akz = pg.evaluate("() => { const d = document.createElement('div'); d.style.background = 'var(--akzent)'; document.body.append(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; }")
            aus = pg.locator("#pl-setzen").evaluate("e => getComputedStyle(e).backgroundColor"); pg.click("#pl-setzen")
            an = pg.locator("#pl-setzen").evaluate("e => [getComputedStyle(e).backgroundColor, e.getAttribute('aria-checked')]")
            L.pruefe(an == [akz, "true"] and aus != akz, "aktive Schaltfläche in der Akzentfarbe", [aus, an, akz])
            pg.click("#pl-setzen")
            text = lambda: [x.replace("⚠ ", "") for x in pg.locator('#pl-svg [data-marker="%s"] .mlabel' % mk).all_text_contents()]
            L.pruefe(text() == ["1/1", "17"] and pg.locator("#pl-beschr").count() == 0, "Vorgabe: MG/Nr. und Adresse/SN; kein Dropdown „Beschriftung“ mehr", text())
            pg.click("#pl-z-typ"); ruhe(pg); t1 = text(); pg.click("#pl-z-notiz"); ruhe(pg); t2 = text(); pg.click("#pl-z-nr"); pg.click("#pl-z-adr"); ruhe(pg); t3 = text()
            L.pruefe(t1 == ["1/1 · ORM", "17"] and t2 == ["1/1 · ORM", "Lüftung", "17"] and t3 == ["ORM", "Lüftung"], "vier Schalter blenden MG/Nr., Meldertyp, Notiz und Adresse/SN einzeln ein und aus", [t1, t2, t3])
            L.pruefe(pg.locator('#pl-svg [data-marker="%s"] .madr' % nz).count() == 0, "Notiz-Marker zeigt keine Adresse/SN")
            pg.click("#pl-z-nr"); pg.click("#pl-z-adr"); pg.click("#pl-z-typ"); pg.click("#pl-z-notiz"); ruhe(pg)
            O = [x.strip() for x in pg.locator("#pl-mg option").all_inner_texts()]
            L.pruefe(pg.locator("#pl-mg").evaluate("e => e.tagName") == "SELECT" and O[0].startswith("alle") and len(O) == 3 and O[1].startswith("MG 1") and O[2].startswith("MG 2"), "„nur MG“ ist eine Auswahl der Meldegruppen dieses Plans", O)
            pg.select_option("#pl-mg", "2"); ruhe(pg)
            L.pruefe(pg.locator("#pl-svg [data-marker]").count() == 1, "Auswahl MG 2 zeigt nur deren Marker", pg.locator("#pl-svg [data-marker]").count())
            pg.select_option("#pl-mg", ""); ruhe(pg)
            ein = pg.locator('.planleiste [data-a="plZoom"][data-d="0"]')
            lage = lambda: pg.locator(".planleiste .planwerkzeug").first.locator("button, select, input").evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })")
            vor = lage()
            L.pruefe(ein.count() == 1 and ein.is_disabled(), "„Einpassen“ steht immer da, bei 100 % ausgegraut")
            pg.click('.planleiste [data-a="plZoom"][data-d="1"]'); ruhe(pg)
            L.pruefe(lage() == vor and pg.locator('.planleiste [data-a="plZoom"][data-d="0"]').is_enabled(), "nach dem Zoomen steht jede Schaltfläche am selben Platz", [vor[:4], lage()[:4]])
            pg.click('.planleiste [data-a="plZoom"][data-d="0"]'); ruhe(pg)
            pg.locator('#pl-svg [data-marker="%s"]' % nz).click(); pg.wait_for_selector("dialog[open]")
            L.pruefe(pg.locator("dialog[open] #md-adr").count() == 0 and pg.locator("dialog[open] #md-notiz").count() == 1, "Dialog des Notiz-Markers ohne Feld Adresse/SN"); pg.locator("dialog[open] [data-zu]").first.click(); warte(pg, "!document.querySelector('dialog[open]')")
            pg.locator('#pl-svg [data-marker="%s"] .symbol' % mk).click(); pg.wait_for_selector("dialog[open]")
            L.pruefe(pg.locator("dialog[open] #md-adr").count() == 1, "Melder-Marker behält das Feld Adresse/SN"); pg.locator("dialog[open] [data-zu]").first.click(); warte(pg, "!document.querySelector('dialog[open]')")
        if teil("adresse"):
            # D5 – Adressen beim Setzen hochzählen, mit Max.-Adresse und Hinweis
            PL = plan_anlegen(pg, "Plan Adressen"); pg.goto(U.host + "/#/plan/" + PL); pg.wait_for_selector("#pl-svg"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0"); ruhe(pg)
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
                pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); bx = box(pg, pg.locator("#pl-svg")); pg.mouse.click(bx["x"] + bx["width"] * fx, bx["y"] + bx["height"] * 0.4)
                warte(pg, "document.querySelectorAll('#pl-svg .ebene-melder').length === %d" % n)
            setze(0.2, 1); setze(0.35, 2); hin = pg.inner_text("body"); setze(0.5, 3)
            A_ = {m["ref"]: m.get("adr", "") for m in liste(pg, "marker") if m.get("plan") == PL}
            L.pruefe(A_ == {"7/1": "126", "7/2": "127", "7/3": ""}, "Adressen 126 und 127 vergeben, danach keine mehr", A_)
            L.pruefe("Max.-Adresse 127 erreicht" in hin, "Hinweis beim Erreichen der Max.-Adresse", hin[-200:])
            L.pruefe(pg.input_value("#pl-vadr") == "" and "Adr. – / 127" in pg.inner_text("#pl-vsum"), "die Zählung hält an, bis eine neue Startadresse eingetragen ist", [pg.input_value("#pl-vadr"), pg.inner_text("#pl-vsum")])
            pg.fill("#pl-vadr", "10"); pg.dispatch_event("#pl-vadr", "change"); pg.uncheck("#pl-vdirekt")
            # uncheck rollt zum Schalter; mit breiterer Schrift (GitHub Actions) lag der Klickpunkt danach unter dem Fensterrand → Klick über den Locator (rollt ihn ins Bild)
            bx = box(pg, pg.locator("#pl-svg")); pg.locator("#pl-svg").click(position={"x": bx["width"] * 0.65, "y": bx["height"] * 0.4}); pg.wait_for_selector("dialog[open] #mk-adr")
            L.pruefe(pg.input_value("dialog[open] #mk-adr") == "10", "mit Rückfrage: die vorgeschlagene Adresse steht im Dialog und ist änderbar", pg.input_value("dialog[open] #mk-adr"))
            pg.fill("dialog[open] #mk-adr", "20"); ok(pg); warte(pg, "!document.querySelector('dialog[open]') && document.querySelectorAll('#pl-svg .ebene-melder').length === 4")
            L.pruefe(pg.input_value("#pl-vadr") == "21", "nach einer geänderten Adresse zählt es von dort weiter", pg.input_value("#pl-vadr"))
        if teil("geraete"):
            # D6 – Gerätelisten unter dem Plan: geplant (Marker) und angelegt (Melder der Anlage) zeilenweise zugeordnet
            PG = plan_anlegen(pg, "Plan Geräte"); m1 = marker(pg, PG, ref="1/1", typ="ORM"); m2 = marker(pg, PG, ref="17/3", typ="DKM", adr="44", x=0.5); m3 = marker(pg, PG, typ="SIR", notiz="Sirene Flur", x=0.7)
            auf = lambda: (pg.goto(U.host + "/#/plan/" + PG), pg.wait_for_selector("#pl-geraete tr[data-z]"), ruhe(pg))
            auf(); zl = lambda z: '#pl-geraete tr[data-z="%s"]' % z; stand = lambda z: pg.locator(zl(z) + " .pg-stand").inner_text().strip()
            nur_a = pg.locator("#pl-geraete tr.pg-anlage").first.get_attribute("data-z")   # irgendein Melder der Anlage ohne Marker (welcher, hängt von den Plänen der Teile davor ab)
            L.pruefe([stand(m1), stand(m2), stand(m3), stand(nur_a)] == ["passt", "nur im Plan", "nur im Plan", "nur in der Anlage"] and nur_a.startswith("a:"), "Tabelle unter dem Plan: passt / nur im Plan (mit und ohne MG/Nr.) / nur in der Anlage", [stand(m1), stand(m2), stand(m3), nur_a])
            # Nachtrag des Auftraggebers 21:23: Gegenüberstellung – links geplant, rechts Anlage
            gg = pg.evaluate("""() => { const T = document.querySelector('#pl-geraete table'), G = [...T.tHead.rows[0].cells].filter(c => c.textContent.trim()).map(c => [c.textContent.trim(), Math.round(c.getBoundingClientRect().left), Math.round(c.getBoundingClientRect().right)]);
                const z = T.tBodies[0].rows[0], P = [...z.querySelectorAll('td.pg-p')].map(c => c.getBoundingClientRect()), A = [...z.querySelectorAll('td.pg-a')].map(c => c.getBoundingClientRect());
                return { G, rows: T.tHead.rows.length, links: Math.max(...P.map(r => r.right)) <= Math.min(...A.map(r => r.left)) + 1, grenze: parseFloat(getComputedStyle(z.querySelector('td.pg-a')).borderLeftWidth), karten: T.classList.contains('karten'), lf: z.querySelector('td.pg-p').dataset.l + '|' + z.querySelector('td.pg-a').dataset.l }; }""")
            L.pruefe(gg["rows"] == 2 and [g[0] for g in gg["G"]] == ["geplant (Plan)", "angelegt (Anlage)"] and gg["G"][0][2] <= gg["G"][1][1] + 1 and (gg["karten"] or (gg["links"] and gg["grenze"] >= 2)) and gg["lf"].startswith("Plan ") and "|Anlage " in gg["lf"], "Gegenüberstellung: links „geplant (Plan)“, rechts „angelegt (Anlage)“, mit Trennlinie; als Karte nennt jede Angabe ihre Seite", gg)
            kopf = lambda: " ".join(pg.locator("#pl-geraete thead th").all_inner_texts())
            mit = "Adresse/SN" in kopf(); pg.click("#pl-z-adr"); pg.wait_for_selector("#pl-geraete tr[data-z]"); ohne = "Adresse/SN" not in kopf(); pg.click("#pl-z-adr"); pg.wait_for_selector("#pl-geraete tr[data-z]")
            L.pruefe(mit and ohne and "Adresse/SN" in kopf(), "Schalter „Adresse/SN“ blendet die Spalte der Liste aus und wieder ein", kopf())
            pg.click(zl(m2) + ' [data-a="plGUeber"]'); ruhe(pg)
            g7 = next((g for g in hol(pg, "a1")["gruppen"] if g["mg"] == 17), None)
            L.pruefe(g7 and g7["art"] == "DKM" and g7["typ"] == "hand" and g7["melder"] == [{"nr": 3, "adresse": "44"}] and stand(m2) == "passt", "„In die Anlage übernehmen“ mit MG/Nr.: Meldegruppe 17 mit Melder 3 angelegt, Zeile „passt“", g7)
            pg.click(zl(m3) + ' [data-a="plGUeber"]'); ruhe(pg)
            L.pruefe((hol(pg, "a1").get("gv_" + m3) or {}).get("typ") == "SIR" and "vorgemerkt" in pg.inner_text(zl(m3)), "Symbol ohne MG/Nr.: Vormerkung an der Anlage, Zeile zeigt „vorgemerkt“", hol(pg, "a1").get("gv_" + m3))
            pg.goto(U.host + "/#/anlage/a1/technik/geraeteliste"); pg.wait_for_selector("#gl-vorgemerkt [data-a='glVorUeber']")
            L.pruefe("Sirene Flur" in pg.inner_text("#gl-vorgemerkt") and "Plan Geräte" in pg.inner_text("#gl-vorgemerkt") and not any(g.get("bez") == "Sirene Flur" for g in hol(pg, "a1").get("geraeteliste", [])), "Geräteaufstellung: Block „Aus dem Plan vorgemerkt“, noch nicht in der Aufstellung")
            pg.click("#gl-vorgemerkt [data-a='glVorUeber']"); pg.wait_for_selector("dialog[open] #f-bez")
            vb = [pg.input_value("dialog[open] #f-bez"), pg.input_value("dialog[open] #f-typ")]; ok(pg); ruhe(pg)
            gl = hol(pg, "a1").get("geraeteliste", [])
            L.pruefe(vb == ["Sirene Flur", "SIR"] and len(gl) == 1 and gl[0]["bez"] == "Sirene Flur" and gl[0].get("marker") == m3 and not hol(pg, "a1").get("gv_" + m3) and pg.locator("#gl-vorgemerkt").count() == 0, "„Übernehmen …“ öffnet den Gerätedialog vorbelegt; danach steht das Gerät in der Aufstellung, die Vormerkung ist erledigt", [vb, gl])
            auf(); L.pruefe(stand(m3) == "passt" and "Sirene Flur" in pg.inner_text(zl(m3)), "zurück am Plan: das Gerät ist dem Marker zugeordnet", pg.inner_text(zl(m3)))
            pg.click(zl(m1) + ' [data-a="plGBearb"]'); pg.wait_for_selector("dialog[open] #md-adr"); pg.fill("dialog[open] #md-adr", "77"); ok(pg); ruhe(pg)
            me11 = next(m for g in hol(pg, "a1")["gruppen"] if g["mg"] == 1 for m in g["melder"] if m["nr"] == 1)
            L.pruefe(hol(pg, m1)["adr"] == "77" and me11.get("adresse") == "77" and stand(m1) == "passt", "„Bearbeiten“ eines Paares schreibt die Adresse/SN in Marker und Melder", [hol(pg, m1)["adr"], me11])
            speichere(pg, "marker", m1, {"typ": "T"}); auf()
            L.pruefe(stand(m1).startswith("weicht ab") and "Meldertyp" in pg.inner_text(zl(m1)) and pg.locator(zl(m1) + ' [data-a="plGPA"]').count() == 1, "abweichender Meldertyp: „weicht ab“ mit benanntem Unterschied und den Richtungen Plan → Anlage / Anlage → Plan", pg.inner_text(zl(m1)))
            pg.click(zl(m1) + ' [data-a="plGAP"]'); ruhe(pg)
            L.pruefe(hol(pg, m1)["typ"] == "ORM" and stand(m1) == "passt", "„Anlage → Plan“ gleicht den Marker an", hol(pg, m1)["typ"])
            L.pruefe(pg.locator('#pl-geraete [data-a="plGSelWeg"]').is_disabled(), "Sammelaktionen ohne Auswahl ausgegraut")
            pg.locator(zl(m1) + " input[type=checkbox]").click(); pg.locator(zl(m3) + " input[type=checkbox]").click(modifiers=["Shift"]); ruhe(pg)
            L.pruefe(pg.locator("#pl-geraete tbody input[type=checkbox]:checked").count() == 3 and not pg.locator('#pl-geraete [data-a="plGSelWeg"]').is_disabled(), "Häkchen mit Umschalt-Klick wählt den Bereich", pg.locator("#pl-geraete tbody input[type=checkbox]:checked").count())
            pg.click('#pl-geraete [data-a="plGKeine"]'); pg.click(zl(m2) + ' [data-a="plGWeg"]'); ok(pg); ruhe(pg)
            L.pruefe(m2 not in [x["id"] for x in liste(pg, "marker")] and any(g["mg"] == 17 and g["melder"] for g in hol(pg, "a1")["gruppen"]) and stand("a:17/3") == "nur in der Anlage", "„Marker entfernen“ nach Rückfrage: Marker weg, der Melder der Anlage bleibt")
            pg.click(zl(m1) + ' [data-a="plGZeig"]'); ruhe(pg)
            L.pruefe(pg.locator('#pl-svg [data-marker="%s"].hervor' % m1).count() == 1, "„Auf Plan zeigen“ hebt den Marker hervor")
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector("#at-matrix .mz"); pg.click('#at-matrix .mz[data-k="1/1"]'); pg.wait_for_selector("dialog[open] [data-f='adresse']")
            L.pruefe(pg.input_value("dialog[open] [data-m='0'][data-f='adresse']") == "77", "Anlagentechnik › Melder der Gruppe: Feld „Adresse/SN“ zeigt den Wert"); pg.click("dialog[open] [data-zu]")
        if teil("planablage"):
            # D7 – Plan unter Dokumente ablegen: PDF (Kategorie „Plan“) und Planstand mit Revisionsnummer; abgelegt wird, was gerade zu sehen ist
            PA_ = plan_anlegen(pg, "Plan Ablage"); a1 = marker(pg, PA_, ref="1/1", typ="ORM"); a2 = marker(pg, PA_, ref="2/4", typ="T", x=0.6); a3 = marker(pg, PA_, ebene="notiz", art="notiz", notiz="Zugang Keller", x=0.5, y=0.7)
            pg.goto(U.host + "/#/plan/" + PA_); pg.wait_for_selector("#pl-svg [data-marker]"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0")
            pg.click('#pl-ebenen [data-a="plEbeneAn"][data-id="notiz"]'); pg.select_option("#pl-mg", "1"); ruhe(pg)
            dateien = lambda: pg.evaluate("async () => { const m = await import('./js/speicher.js'); const r = await m.dateienListe('a1'); return (r.liste || r).filter(d => d.kat === 'Plan' && d.name.startsWith('Plan Ablage')).map(d => [d.name, d.endung, d.bezug]); }")
            staende = lambda: sorted([x for x in liste(pg, "plan") if x.get("kopieVon") == PA_], key=lambda x: x.get("rev") or 0)
            pg.click('[data-a="plAblegen"]'); ok(pg); warte(pg, "document.querySelector('#toasts, .toast') && /abgelegt/i.test(document.body.innerText)", 40000); ruhe(pg)
            D1 = dateien(); S1 = staende(); M1 = [m.get("ref") or m.get("notiz") for m in liste(pg, "marker") if S1 and m["plan"] == S1[-1]["id"]]
            L.pruefe(len(D1) == 1 and D1[0][1] == "pdf" and re.fullmatch(r"Plan Ablage - \d\d\.\d\d\.\d{4}\.pdf", D1[0][0]) and D1[0][2] == "plan:" + PA_, "abgelegt als PDF unter Dateien, Kategorie „Plan“, Name „<Plan> – <Datum>“", D1)
            L.pruefe(len(S1) == 1 and S1[0].get("gesperrt") and isinstance(S1[0].get("rev"), int) and M1 == ["1/1"], "Planstand mit Revisionsnummer, der nur die sichtbaren Marker enthält (Ebene Notizen aus, nur MG 1)", [[(s.get("rev"), s.get("name")) for s in S1], M1])
            pg.route("**/api/dokument/pdf**", lambda r: r.abort()); pg.click('[data-a="plAblegen"]'); ok(pg); warte(pg, "/Bild/.test(document.body.innerText)", 40000); ruhe(pg); pg.unroute("**/api/dokument/pdf**")
            D2 = dateien(); S2 = staende()
            L.pruefe(len(S2) == 2 and S2[-1].get("rev") == S2[0].get("rev") + 1 and len(D2) == 2 and sorted(d[1] for d in D2) == ["pdf", "png"], "PDF nicht möglich: Planstand mit der nächsten Revisionsnummer und statt der PDF ein Bild (PNG), der Hinweis nennt das", [[s.get("rev") for s in S2], D2])
            L.pruefe(len([m for m in liste(pg, "marker") if m["plan"] == PA_]) == 3, "der Plan selbst behält alle Marker")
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
            IM = [x.strip() for x in pg.locator("#ph-abschnitte a").all_inner_texts()]   # 30.12.2026 (gewollt): Rahmen des Auftrags statt der alten Vorgangsseite
            L.pruefe(any(x.startswith("Schallmessung") for x in IM) and pg.locator("#ph-abschnitte a.aktiv").get_attribute("data-abschnitt") == "plaene" and pg.locator("#haupt [data-zurueck]").get_attribute("href") == "#/ibn/%s/plaene" % pid, "Plan aus der Inbetriebnahme: Menü der Inbetriebnahme bleibt, Zurück führt in ihren Reiter Pläne", IM[:6])
            pg.click('#ph-abschnitte a[data-abschnitt="anlage"]'); warte(pg, "location.hash.endsWith('/anlage')"); L.gut("aus dem Plan in einen Reiter der Inbetriebnahme gewechselt")
            pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.wait_for_selector("#dk-erzeugen"); pg.click('#dk-erzeugen [data-art="mgverz"]'); warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#dk-bloecke")
            # 16.12.2026 (1.0a): die IBN hat einen internen Auftrag – das Dokument steht im Rahmen des Auftrags, Phase der IBN aktiv, zurück zur Dokumentation der Phase
            zr = pg.locator("#haupt [data-zurueck]").get_attribute("href") or ""
            L.pruefe(pg.locator('#au-ablauf a.aktiv[data-reiter="phase-%s"]' % pid).count() == 1 and pg.locator("#haupt h1").inner_text().startswith("Inbetriebnahme") and zr.endswith("/phase-%s/dokumentation" % pid), "Dokument der Inbetriebnahme: Rahmen des Auftrags bleibt, Phase aktiv, zurück zur Dokumentation", [pg.evaluate("location.hash"), zr])
            pg.goto(U.host + "/#/plan/" + PL); pg.wait_for_selector("#pl-svg")
            L.pruefe(pg.locator(".seitenmenue a.aktiv").inner_text().strip() == "Pläne", "Adresse ohne Herkunft (Lesezeichen): Rahmen der Anlage")
            # eigener Rahmen bei Herkunft Wartung und Auftrag (offener Punkt aus Teil 1)
            pg.goto(U.host + "/#/plan/" + PL + "?zurueck=" + "%23%2Fpruefung%2Fpw%2Fmelder"); pg.wait_for_selector("#pl-svg")
            WM = pg.locator("#ph-abschnitte a").evaluate_all("E => E.map(e => e.getAttribute('href'))")
            L.pruefe(any(x.endswith("/phase-pw/schritte") for x in WM) and pg.locator("#ph-abschnitte a.aktiv").get_attribute("data-abschnitt") == "schritte" and pg.locator("#haupt [data-zurueck]").get_attribute("href") == "#/pruefung/pw/melder" and pg.locator(".weiterleiste").count() == 0, "Plan aus der Wartung: Leiste des Vorgangs bleibt, „Prüfschritte“ markiert, „← Zurück“ führt in die Melderprüfung", WM[:4])
            pg.click('#ph-abschnitte a[data-abschnitt="schritte"]'); pg.select_option("#pp-abschnitt", "netz"); warte(pg, "/phase-pw\\/netz$/.test(location.hash)")   # 16.12.2026 (1.0a): Vorgang ohne Auftrag öffnet im Rahmen #/auftrag/-/phase-…; L.gut("aus dem Plan in einen Schritt der Wartung gewechselt")
            speichere(pg, "auftrag", "auT", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-77", "titel": "Testauftrag", "status": "offen"})
            pg.goto(U.host + "/#/plan/" + PL + "?zurueck=" + "%23%2Fauftrag%2FauT%2Fplaene"); pg.wait_for_selector("#pl-svg")
            L.pruefe(pg.locator("#au-reiter a.aktiv").get_attribute("data-reiter") == "plaene" and "A-77" in pg.inner_text("#haupt h1") and pg.locator("#haupt [data-zurueck]").get_attribute("href") == "#/auftrag/auT/plaene", "Plan aus dem Auftrag: Kopf und Reiter des Auftrags bleiben, „← Zurück“ führt zu seinen Plänen")
        if teil("messtabelle"):
            # D8 – Tabelle der Schall-/STIPA-Messpunkte unter „Pläne“ (Anlage, Inbetriebnahme) und unter dem geöffneten Plan; Werte in der Zeile eintragbar
            PM = plan_anlegen(pg, "Plan Messung"); mm = marker(pg, PM, ebene="messpunkt", art="messpunkt", mart="schall", nr="1", ort="Flur EG", x=0.4, y=0.5)
            pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector("#mess-tabelle tr[data-mt]")
            z1 = '#mess-tabelle tr[data-mt="%s"]' % mm
            pg.fill(z1 + ' [data-f="alarm"]', "70"); pg.press(z1 + ' [data-f="alarm"]', "Tab"); ruhe(pg)
            L.pruefe(hol(pg, mm).get("alarm") == "70" and "bestanden" in pg.inner_text(z1 + " .mt-bew") and "nicht" not in pg.inner_text(z1 + " .mt-bew"), "Anlage › Pläne ohne laufende Inbetriebnahme: Wert landet am Marker, Bewertung in der Zeile", [hol(pg, mm).get("alarm"), pg.inner_text(z1 + " .mt-bew")])
            L.pruefe(pg.evaluate("() => { const a = document.activeElement; return !!a.closest('#mess-tabelle') && a.dataset.f !== 'alarm'; }"), "Tab läuft in der Tabelle von Feld zu Feld (die Zeile wird nicht neu gezeichnet)")
            lf = [x["id"] for x in liste(pg, "pruefung") if x.get("anlage") == "a1" and x.get("art") == "Inbetriebnahme" and x.get("status") == "laufend"]   # im Gesamtlauf läuft schon die Inbetriebnahme aus dem Teil „rahmen“
            pid = lf[0] if lf else ibn_starten(pg); mp1 = speichere(pg, "messpunkt", None, {"pruefung": pid, "anlage": "a1", "nr": "1", "art": "schall", "ort": "Flur EG", "etage": "EG"}); mp2 = speichere(pg, "messpunkt", None, {"pruefung": pid, "anlage": "a1", "nr": "2", "art": "schall", "ort": "Lager"})
            speichere(pg, "marker", mm, {"pruefung": pid})
            pg.goto(U.host + "/#/ibn/%s/plaene" % pid); pg.wait_for_selector("#mess-tabelle tr[data-mt]")
            zs = '#mess-tabelle tr[data-mt="%s"]' % mp1
            L.pruefe(pg.locator("#mess-tabelle tr[data-mt]").count() == 2, "Inbetriebnahme › Pläne zeigt die Messpunkte der Messliste", pg.locator("#mess-tabelle tr[data-mt]").count())
            pg.fill(zs + ' [data-f="alarm"]', "60"); pg.press(zs + ' [data-f="alarm"]', "Tab"); ruhe(pg)
            L.pruefe(hol(pg, mp1).get("alarm") == "60" and "nicht bestanden" in pg.inner_text(zs + " .mt-bew"), "Alarmpegel in der Zeile eingetragen: steht in der Messliste, Bewertung „nicht bestanden“", hol(pg, mp1).get("alarm"))
            pg.fill(zs + ' [data-f="ruhe"]', "abc"); pg.press(zs + ' [data-f="ruhe"]', "Tab"); ruhe(pg)
            L.pruefe(not hol(pg, mp1).get("ruhe") and pg.locator(zs + ' [data-f="ruhe"].ungueltig').count() == 1, "keine Zahl: Wert wird nicht gespeichert, das Feld ist markiert")
            pg.goto(U.host + "/#/ibn/%s/schallmessung" % pid); pg.wait_for_selector(".mpliste tr[data-mp]")
            L.pruefe("60" in pg.inner_text('.mpliste tr[data-mp="%s"]' % mp1) and "nicht bestanden" in pg.inner_text('.mpliste tr[data-mp="%s"]' % mp1), "Reiter Schallmessung zeigt denselben Wert und die Bewertung")
            pg.goto(U.host + "/#/plan/" + PM); pg.wait_for_selector("#mess-tabelle tr[data-mt]")
            L.pruefe(pg.locator("#mess-tabelle tr[data-mt]").count() == 1 and pg.input_value('#mess-tabelle tr[data-mt] [data-f="alarm"]') == "60", "geöffneter Plan: nur die Messpunkte dieses Plans, mit dem Wert der Messliste", pg.locator("#mess-tabelle tr[data-mt]").count())
        if teil("felder"):
            # E2 – Felder statt Komma-Listen: Unterschriftenblock, Wiki-Schlagworte, Simulation der Steuermatrix (Kontrollliste: tests/browser_kontrollliste.py)
            dk = speichere(pg, "dokument", None, {"anlage": "a1", "titel": "Übergabe", "art": "frei", "bloecke": [{"art": "unterschrift", "rollen": ["Errichter", "Betreiber"]}]})
            pg.goto(U.host + "/#/dokument/" + dk); pg.wait_for_selector('#dk-bloecke [data-c="dkRolle"]')
            R_ = '#dk-bloecke [data-c="dkRolle"]'
            L.pruefe([pg.locator(R_).nth(i).input_value() for i in range(pg.locator(R_).count())] == ["Errichter", "Betreiber"] and pg.locator('#dk-bloecke [title*="Komma"]').count() == 0, "Unterschriftenblock: je Rolle ein Feld, kein Hinweis auf Komma")
            pg.click('#dk-bloecke [data-a="dkRollePlus"]'); pg.wait_for_selector(R_ + " >> nth=2"); pg.locator(R_).nth(2).fill("Prüfer"); pg.locator(R_).nth(2).dispatch_event("change"); ruhe(pg)
            L.pruefe(hol(pg, dk)["bloecke"][0]["rollen"] == ["Errichter", "Betreiber", "Prüfer"], "＋ fügt eine Rolle hinzu", hol(pg, dk)["bloecke"][0]["rollen"])
            pg.locator('#dk-bloecke [data-a="dkRolleWeg"]').first.click(); ruhe(pg)
            L.pruefe(hol(pg, dk)["bloecke"][0]["rollen"] == ["Betreiber", "Prüfer"], "× entfernt eine Rolle", hol(pg, dk)["bloecke"][0]["rollen"])
            # Tabellenblock eines Dokuments: Zellen als Felder statt einer mit „;“ getrennten Textliste (Fund des Suchlaufs)
            dt = speichere(pg, "dokument", None, {"anlage": "a1", "titel": "Liste", "art": "frei", "bloecke": [{"art": "tabelle", "kopf": ["Pos.", "Gerät"], "zeilen": [["1", "FBF"]]}]})
            pg.goto(U.host + "/#/dokument/" + dt); pg.wait_for_selector('#dk-bloecke [data-c="dkZelle"]')
            L.pruefe(pg.locator('#dk-bloecke textarea[data-c="dkTabelle"]').count() == 0 and pg.locator('#dk-bloecke [data-c="dkZelle"]').count() == 4, "Tabellenblock: je Zelle ein Feld")
            pg.click('#dk-bloecke [data-a="dkZeilePlus"]'); pg.wait_for_selector('#dk-bloecke [data-c="dkZelle"][data-r="1"]'); pg.fill('#dk-bloecke [data-c="dkZelle"][data-r="1"][data-s="0"]', "2"); pg.press('#dk-bloecke [data-c="dkZelle"][data-r="1"][data-s="0"]', "Tab")
            pg.keyboard.type("FAT; mit Semikolon"); pg.keyboard.press("Tab"); ruhe(pg)
            pg.click('#dk-bloecke [data-a="dkSpaltePlus"]'); pg.wait_for_selector('#dk-bloecke [data-c="dkZelle"][data-r="-1"][data-s="2"]'); pg.fill('#dk-bloecke [data-c="dkZelle"][data-r="-1"][data-s="2"]', "Ort"); pg.dispatch_event('#dk-bloecke [data-c="dkZelle"][data-r="-1"][data-s="2"]', "change"); ruhe(pg)
            tb = hol(pg, dt)["bloecke"][0]
            L.pruefe(tb["kopf"] == ["Pos.", "Gerät", "Ort"] and tb["zeilen"] == [["1", "FBF", ""], ["2", "FAT; mit Semikolon", ""]], "＋ Zeile, Tab von Zelle zu Zelle, ＋ Spalte; ein Semikolon im Text bleibt Text", tb)
            pg.locator('#dk-bloecke [data-a="dkZeileWeg"]').first.click(); ruhe(pg)
            L.pruefe(hol(pg, dt)["bloecke"][0]["zeilen"] == [["2", "FAT; mit Semikolon", ""]], "× entfernt die Zeile")
            pg.goto(U.host + "/#/wiki"); pg.wait_for_selector('[data-a="wkNeu"]'); pg.click('[data-a="wkNeu"]'); pg.wait_for_selector("dialog[open] #f-titel")
            mf = 'dialog[open] [data-mehrfach="schlagworte"]'
            L.pruefe(pg.locator(mf + " input").count() == 1 and "Komma" not in pg.inner_text("dialog[open]"), "Wiki: Schlagworte als einzelne Felder, kein Hinweis auf Komma")
            pg.fill("dialog[open] #f-titel", "Testartikel Felder"); pg.locator(mf + " input").first.fill("Rauchmelder"); pg.click(mf + " [data-mfplus]"); pg.locator(mf + " input").nth(1).fill("DIN 14675"); pg.click(mf + " [data-mfplus]")
            pg.fill("dialog[open] #wk-inhalt", "Ein Inhalt mit mehr als zwanzig Zeichen für den Test."); ok(pg); ruhe(pg)
            art = [x for x in liste(pg, "wiki") if x.get("titel") == "Testartikel Felder"] or [x for x in pg.evaluate("async () => (await import('./js/wiki.js')).artikelAlle ? (await import('./js/wiki.js')).artikelAlle() : []") if x.get("titel") == "Testartikel Felder"]
            L.pruefe(art and art[0]["schlagworte"] == ["Rauchmelder", "DIN 14675"], "Schlagworte als Liste gespeichert, leere Felder zählen nicht", art[:1])
            speichere(pg, "anlage", "a1", {"matrix": {"s1": [1, 2]}, "steuer": [{"id": "s1", "gruppe": "Aufzug", "art": "Aufzug", "bed": {"art": "und"}}]})
            pg.goto(U.host + "/#/anlage/a1/technik/steuermatrix"); pg.wait_for_selector("#sm-sim .sim-zeile")   # 16.12.2026 (3.3): neue Steuermatrix, alte Zuordnungen grau
            L.pruefe(pg.locator("#sm-sim .sim-zeile select").first.evaluate("e => e.tagName") == "SELECT" and pg.locator("#sm-sim .sim-zeile input[type=number]").count() == 1, "Auslösung simulieren: Zeilen „Meldegruppe · Zahl der Melder“ statt Texteingabe")
            pg.locator("#sm-sim .sim-zeile select").first.select_option("1"); ruhe(pg); e1 = pg.inner_text("#sm-simerg")
            pg.click('#sm-sim [data-a="smSimPlus"]'); pg.locator("#sm-sim .sim-zeile select").nth(1).select_option("2"); ruhe(pg); e2 = pg.inner_text("#sm-simerg")
            # UND der alten Matrix gilt nicht mehr (Entwurf 3.3): die alten Zuordnungen lösen je Meldegruppe aus, UND steht als Bemerkung
            L.pruefe("Aufzug" in e1 and "Lösen aus" in e1 and "Aufzug" in e2, "Simulation auf den (grauen) Zuordnungen der alten Matrix", [e1, e2])
            pg.locator('#sm-sim [data-a="smSimWeg"]').nth(1).click(); ruhe(pg)
            L.pruefe(pg.locator("#sm-sim .sim-zeile").count() == 1 and "Aufzug" in pg.inner_text("#sm-simerg"), "× entfernt die Zeile, das Ergebnis folgt")
        if teil("bedienung"):
            # F1 – Bedienhilfen: „?“ zeigt die Tasten der Ansicht, „/“ springt ins Filterfeld, Pfeiltasten und Umschalt-Klick in der Matrix, Tasten im Planeditor
            pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix .mz"); pg.locator("h1, h2").first.click()
            pg.keyboard.press("/"); L.pruefe(pg.evaluate("() => document.activeElement.id") == "mx-text" and pg.input_value("#mx-text") == "", "„/“ springt in das Filterfeld der Matrix (ohne das Zeichen einzutragen)", pg.evaluate("() => document.activeElement.id"))
            pg.keyboard.type("m?"); L.pruefe(pg.input_value("#mx-text") == "m?" and pg.locator("#tastenhilfe").count() == 0, "Tippen in ein Eingabefeld löst keine Taste aus"); pg.fill("#mx-text", ""); ruhe(pg)
            pg.locator("h1, h2").first.click(); pg.keyboard.press("?"); pg.wait_for_selector("dialog[open]#tastenhilfe")
            th = pg.inner_text("#tastenhilfe"); L.pruefe("Pfeiltasten" in th and "Umschalt" in th and "Filterfeld" in th and "Marker setzen" not in th, "„?“ öffnet die Liste der Tasten dieser Ansicht (Matrix, nicht Planeditor)", th[:200])
            pg.keyboard.press("Escape"); ruhe(pg); L.pruefe(pg.locator("dialog[open]").count() == 0, "Esc schließt die Liste")
            offene = pg.locator('#pr-matrix .mzeile[data-mg="2"] .mz[data-z="offen"]').evaluate_all("E => E.map(e => e.dataset.k)")
            z0 = '#pr-matrix .mz[data-k="%s"]' % offene[0]; pg.focus(z0); pg.keyboard.press("ArrowRight")
            nb = pg.evaluate("() => document.activeElement.dataset.k"); pg.keyboard.press("ArrowUp"); ob = pg.evaluate("() => document.activeElement.dataset.k")
            L.pruefe(nb == "2/%d" % (int(offene[0].split("/")[1]) + 1) and ob.startswith("1/"), "Pfeiltasten bewegen in der Matrix: rechts zum nächsten Melder, hoch in die Gruppe darüber", [offene[0], nb, ob])
            a_, b_ = offene[1], offene[4]; pg.click('#pr-matrix .mz[data-k="%s"]' % a_); warte(pg, "document.querySelector('#pr-matrix .mz[data-k=\"%s\"]').classList.contains('ok')" % a_)
            pg.click('#pr-matrix .mz[data-k="%s"]' % b_, modifiers=["Shift"]); ruhe(pg)
            st = [pg.get_attribute('#pr-matrix .mz[data-k="%s"]' % k, "data-z") for k in offene[1:6]]
            L.pruefe(st[:4] == ["ok"] * 4 and st[4] == "offen", "Umschalt-Klick in der Matrix: alle Melder vom zuletzt angeklickten bis zu diesem bekommen dessen Stand", st)
            PB = plan_anlegen(pg, "Plan Tasten"); marker(pg, PB, ref="1/1", typ="ORM"); pg.goto(U.host + "/#/plan/" + PB); pg.wait_for_selector("#pl-svg [data-marker]"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0"); pg.locator(".editorkopf").click(position={"x": 400, "y": 10})
            z = lambda: pg.inner_text("#pl-zoomwert").strip(); z1 = z(); pg.keyboard.press("+"); ruhe(pg); z2 = z(); pg.keyboard.press("0"); ruhe(pg); z3 = z()
            s1 = pg.get_attribute("#pl-setzen", "aria-checked"); pg.keyboard.press("m"); ruhe(pg); s2 = pg.get_attribute("#pl-setzen", "aria-checked")
            L.pruefe(z1 == "100 %" and z2 != z1 and z3 == "100 %" and s1 != s2, "Planeditor: „+“ vergrößert, „0“ passt ein, „M“ schaltet „Marker setzen“", [z1, z2, z3, s1, s2])
            pg.fill("#pl-vmg", ""); pg.focus("#pl-vmg"); pg.keyboard.type("0"); ruhe(pg); s3 = pg.get_attribute("#pl-setzen", "aria-checked"); pg.keyboard.type("m")
            L.pruefe(pg.get_attribute("#pl-setzen", "aria-checked") == s3, "im Eingabefeld schaltet „m“ nichts")
            pg.keyboard.press("Escape"); pg.locator(".editorkopf").click(position={"x": 400, "y": 10}); pg.keyboard.press("?"); pg.wait_for_selector("dialog[open]#tastenhilfe")
            L.pruefe("Marker setzen" in pg.inner_text("#tastenhilfe"), "„?“ im Planeditor nennt die Tasten des Editors"); pg.keyboard.press("Escape")
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector('[data-a="gruppeNeu"]'); pg.click('[data-a="gruppeNeu"]'); pg.wait_for_selector("dialog[open] #f-mg, dialog[open] input")
            vor = len(hol(pg, "a1")["gruppen"]); pg.locator("dialog[open] input").first.fill("88"); pg.keyboard.press("Control+Enter"); ruhe(pg)
            L.pruefe(pg.locator("dialog[open]").count() == 0 and len(hol(pg, "a1")["gruppen"]) == vor + 1, "Strg + Enter speichert den Dialog", [pg.locator("dialog[open]").count(), len(hol(pg, "a1")["gruppen"]), vor])
        if teil("einstellungen"):
            # Bilder „einstellungen 1 / 2“ (To-Do 13.12.2026): Die Listen der Symbol-Einstellungen dürfen nicht rücken, wenn ein Symbol mit längerem Namen gewählt wird
            pg.goto(U.host + "/#/einstellungen/symbole"); pg.wait_for_selector("#le-s #le-sg"); waehle(pg, "#le-sg", index=3); ruhe(pg)
            S2 = pg.locator("#le-ss"); n = S2.locator("label").count(); lagen = []
            for i in range(n):
                waehle(pg, "#le-ss", index=i); ruhe(pg)
                lagen.append(pg.evaluate("() => [...document.querySelectorAll('#le-s .hed .wahlliste')].map(s => { const r = s.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }).concat([[Math.round(document.querySelector('#le-symbild').getBoundingClientRect().left), Math.round(document.querySelector('#le-symbild').getBoundingClientRect().width)]])"))
            L.pruefe(n >= 5 and all(x == lagen[0] for x in lagen), "Symbol-Einstellungen: Listen und Vorschau stehen bei jedem Symbol an derselben Stelle (festes Raster)", [x for x in lagen if x != lagen[0]][:2] + lagen[:1])
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
