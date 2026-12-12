"""Browsertest – Liste vom 12.12.2026 (docs/superpowers/plans/2026-12-12-liste-12-12-plan.md).
Aufruf: python tests/browser_liste1212.py [ibn|anlage|plan|doku]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte, ok, ibn_starten, expect, HIER

L = Lauf("Liste 12.12.")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
U = aufbauen(anlage={"steuer": [{"id": "s1", "gruppe": "Aufzug", "art": "Aufzug"}], "bereiche": [{"id": "b1", "name": "Erdgeschoss", "mg": [1]}]})
aktiv = lambda pg: pg.evaluate("() => { const e = document.activeElement; return e ? [e.tagName, e.dataset.id || '', e.dataset.e || e.dataset.f || ''] : null; }")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        if TEIL in ("alle", "ibn"):
            # A – eine Seite für Energieversorgung und Netzteile
            pg.goto(U.host + "/#/ibn/%s/energie" % pid); pg.wait_for_selector("#iinhalt .ibzeile")
            R = pg.locator(".seitenmenue a[data-reiter]").evaluate_all("L => L.map(a => a.dataset.reiter)")
            L.pruefe("energie" in R and "netz" not in R, "Reiter „Netzteile und Akkus“ ist in „Energieversorgung“ aufgegangen", R)
            t = pg.inner_text("#iinhalt")
            L.pruefe("Netzausfall wird erkannt" in t and "Ladespannung" in t and pg.locator("#iinhalt details.block").count() == 1, "Seite zeigt die allgemeinen Punkte und je Netzteil einen Block", t[:200])
            pg.goto(U.host + "/#/ibn/%s/netz" % pid); pg.wait_for_selector("#iinhalt .ibzeile")
            L.pruefe("Netzausfall wird erkannt" in pg.inner_text("#iinhalt"), "alter Link …/netz zeigt die gemeinsame Seite")
            st = pg.inner_text('.seitenmenue a[data-reiter="energie"] .stand')
            L.pruefe("10 offen" in st, "Zähler: offene Punkte beider Teile (2 + 8)", st)
            # A – größere Knöpfe am PC
            h = pg.locator('#iinhalt [data-a="ibOk"]').first.evaluate("e => e.getBoundingClientRect().height")
            L.pruefe(h >= 38, "OK / Nicht OK am PC mindestens 38 px hoch", h)
            # A – Tabulator von Antwort zu Antwort, Fokus bleibt nach dem Speichern
            pg.locator('#iinhalt [data-a="ibOk"][data-id="e4"][data-e="OK"]').focus(); pg.keyboard.press("Space")
            warte(pg, "document.querySelector('#iinhalt [data-id=\"e4\"][data-e=\"OK\"]').classList.contains('gruen')")
            L.pruefe(aktiv(pg) == ["BUTTON", "e4", "OK"], "nach „OK“ mit der Leertaste bleibt der Fokus auf dem Knopf", aktiv(pg))
            pg.keyboard.press("Tab")
            L.pruefe(aktiv(pg) == ["BUTTON", "e5", "OK"], "Tab springt zur nächsten Antwort (nicht zu „anderes Ergebnis“/„Bemerkung“)", aktiv(pg))
            pg.keyboard.press("n")
            warte(pg, "document.querySelector('#iinhalt [data-id=\"e5\"][data-e=\"Nicht OK\"]').classList.contains('rot')")
            L.pruefe(hol(pg, pid)["i_energie"]["e5"]["e"] == "Nicht OK" and aktiv(pg)[1] == "e5", "Taste N setzt „Nicht OK“", aktiv(pg))
            for _ in range(7): pg.keyboard.press("Tab")   # „Alle offenen: OK“, Netzteil-Kopf, vier Punkte
            L.pruefe(aktiv(pg) == ["INPUT", "ul", "wert"], "Tab erreicht den Messwert des Netzteils", aktiv(pg))
            pg.keyboard.type("27,3"); pg.keyboard.press("Tab")
            warte(pg, "(document.querySelector('#iinhalt input[data-id=\"ul\"]') || {}).value === '27,3'")
            L.pruefe(aktiv(pg) == ["INPUT", "ir", "wert"] and hol(pg, pid)["i_netz"]["n1"]["ul"]["wert"] == "27,3", "Messwert gespeichert, Fokus steht im nächsten Messwert", aktiv(pg))
            st = pg.inner_text('.seitenmenue a[data-reiter="energie"] .stand')
            L.pruefe("7 offen" in st, "Zähler im Menü folgt ohne Neuaufbau der Seite", st)
            # A – Protokoll: ein gemeinsamer Abschnitt
            html = pg.evaluate("async id => { const P = await import('./js/protokoll.js'), S = await import('./js/speicher.js'); return P.ibnHtml(S.hol(id)); }", pid)
            L.pruefe(html.count("Energieversorgung") >= 1 and "Netzteile und Akkus</h" not in html and "27,3" in html, "Protokoll: Netzteile stehen im Abschnitt Energieversorgung")
        if TEIL in ("alle", "anlage"):
            # B – Auswahllisten für Akku-Hersteller, Kapazität und Steuerungsart
            pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.locator('[data-a="netzNeu"]').click(); d = pg.locator("dialog[open]")
            tags = d.locator("#f-akku, #f-akkutyp, #f-ah").evaluate_all("L => L.map(e => e.tagName)")
            L.pruefe(tags == ["SELECT", "SELECT", "SELECT"], "Netzteil: Akku-Hersteller, Akkutyp und Kapazität sind Auswahllisten", tags)
            d.locator("#f-akku").select_option("Yuasa"); typen = d.locator("#f-akkutyp option").all_text_contents()
            L.pruefe("NP7-12" in typen and "WP7.2-12" not in typen, "Akkutyp folgt dem Hersteller", typen[:5])
            d.locator("#f-akkutyp").select_option("NP7-12")
            L.pruefe(d.locator("#f-ah").input_value() == "7", "Akkutyp trägt die Kapazität ein", d.locator("#f-ah").input_value())
            d.locator("#f-akku").select_option(label="anderer Wert …")
            L.pruefe(d.locator("#f-akku").evaluate("e => e.tagName") == "INPUT", "„anderer Wert …“ macht aus der Liste ein Textfeld")
            d.locator("#f-akku").fill("Panasonic"); d.locator("#f-ort").fill("UV Keller"); ok(pg); pg.wait_for_timeout(300)
            n = [x for x in hol(pg, "a1")["netz"] if x["ort"] == "UV Keller"]
            L.pruefe(len(n) == 1 and n[0]["akku"] == "Panasonic" and n[0]["ah"] == "7", "frei eingegebener Hersteller wird gespeichert", n)
            pg.goto(U.host + "/#/anlage/a1/technik/steuer"); pg.locator('[data-a="steuerNeu"]').click(); d = pg.locator("dialog[open]")
            L.pruefe(d.locator("#f-art").evaluate("e => e.tagName") == "SELECT" and "RWA" in d.locator("#f-art option").all_text_contents(), "Steuergruppe: Steuerungsart ist eine Auswahlliste"); pg.click("dialog[open] [data-zu]")
            # B – Melder-Matrix unter Anlagentechnik
            pg.goto(U.host + "/#/anlage/a1/technik/matrix"); pg.wait_for_selector("#tinhalt .melder-matrix")
            L.pruefe(pg.locator('.unterreiter a.aktiv').inner_text().strip() == "Melder-Matrix" and pg.locator("#tinhalt .melder-matrix .mz").count() == 3, "Anlagentechnik hat den Unterreiter „Melder-Matrix“")
            # B – Bereiche als Baum mit Notizen und Geräten
            pg.goto(U.host + "/#/anlage/a1/technik/bereiche"); pg.locator('.titelzeile [data-a="berNeu"]').click(); d = pg.locator("dialog[open]")
            d.locator("#f-name").fill("Flur West"); d.locator("#f-eltern").select_option(label="Erdgeschoss"); d.locator("#f-notiz").fill("Zugang über Treppenhaus 2\nSchlüssel beim Hausmeister")
            d.locator('[data-geraet="netz:n1"]').check(); d.locator('[data-geraet="steuer:s1"]').check(); ok(pg); pg.wait_for_timeout(300)
            B = hol(pg, "a1")["bereiche"]; fw = [x for x in B if x["name"] == "Flur West"][0]
            L.pruefe(fw.get("eltern") == "b1" and "Hausmeister" in fw.get("notiz", "") and sorted(fw.get("geraete", [])) == ["netz:n1", "steuer:s1"], "Unterbereich mit Notizen und Geräten gespeichert", fw)
            z = pg.locator("#tinhalt table.k-bereiche tbody tr")
            L.pruefe(z.count() == 2 and z.nth(1).get_attribute("data-tiefe") == "1" and "Aufzug" in z.nth(1).inner_text() and "BMZ" in z.nth(1).inner_text() and "Hausmeister" in z.nth(1).inner_text(), "Baum: Unterbereich eingerückt unter „Erdgeschoss“, zeigt Geräte und Notiz", z.nth(1).inner_text())
            pg.locator('[data-a="berBearb"]').first.click(); d = pg.locator("dialog[open]")
            L.pruefe("Flur West" not in d.locator("#f-eltern option").all_text_contents(), "ein Bereich kann nicht unter seinen eigenen Unterbereich gehängt werden")
            d.locator('button[value="weg"]').click(); pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(300)
            B = hol(pg, "a1")["bereiche"]
            L.pruefe(len(B) == 1 and B[0]["name"] == "Flur West" and not B[0].get("eltern"), "gelöschter Oberbereich: der Unterbereich rückt auf", B)
            # B – Inbetriebnahme › Anlage: Reiter je Abschnitt
            pg.goto(U.host + "/#/ibn/%s/anlage" % pid); pg.wait_for_selector("#ia-reiter")
            R = [t.strip() for t in pg.locator("#ia-reiter [data-a='iaReiter']").all_text_contents()]
            L.pruefe(R[:2] == ["Meldegruppen und Melder", "Ringe"] and {"Netzteile", "Steuergruppen", "Bereiche", "Zusätzliche Komponenten"} <= set(R), "Reiter je Abschnitt", R)
            L.pruefe(pg.locator("#ia-matrix").count() == 1 and pg.locator('#iinhalt table[data-liste]').count() == 0, "erster Reiter zeigt nur Meldegruppen und Melder")
            pg.locator("#ia-reiter [data-a='iaReiter']", has_text="Bereiche").click(); pg.wait_for_selector('#iinhalt table[data-liste="bereiche"]')
            L.pruefe(pg.locator("#ia-matrix").count() == 0 and pg.locator('#iinhalt table[data-liste]').count() == 1, "Reiter „Bereiche“ zeigt nur die Bereiche")
            pg.locator('.titelzeile [data-a="iaListeNeu"]').click(); d = pg.locator("dialog[open]"); d.locator("#f-name").fill("Technikraum"); d.locator("#f-eltern").select_option(label="Flur West"); d.locator("#f-notiz").fill("nur mit Begleitung"); ok(pg)
            pg.wait_for_selector('#iinhalt table[data-liste="bereiche"] tr[data-tiefe="1"]')
            e = [v for k, v in hol(pg, pid).items() if k.startswith("el_bereiche_")]
            L.pruefe(len(e) == 1 and e[0].get("eltern") == B[0]["id"] and e[0].get("notiz") == "nur mit Begleitung", "Entwurf: Unterbereich unter einem Bestandsbereich mit Notiz", e)
            kn = pg.locator('#iinhalt .titelzeile [data-a="iaListeNeu"]').bounding_box(); tb = pg.locator('#iinhalt table[data-liste="bereiche"]').bounding_box()
            L.pruefe(kn["y"] + kn["height"] <= tb["y"] + 1, "„＋ Neu im Entwurf“ überlappt die Tabelle nicht (Foto 1)", [kn, tb])
            pg.locator("#ia-reiter [data-a='iaReiter']", has_text="Netzteile").click(); pg.locator('.titelzeile [data-a="iaListeNeu"]').click()
            L.pruefe(pg.locator("dialog[open] #f-akku").evaluate("e => e.tagName") == "SELECT", "Entwurf: Netzteil mit Auswahllisten"); pg.click("dialog[open] [data-zu]")
        if TEIL in ("alle", "plan"):
            # C – Pläne
            pg.set_viewport_size({"width": 1280, "height": 1400})
            pg.goto(U.host + "/#/ibn/%s/plaene" % pid); pg.wait_for_selector('[data-a="plNeu"]')
            pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", "EG"); pg.set_input_files("dialog[open] #pl-datei", os.path.join(HIER, "beispieldaten", "plan_bild.png")); ok(pg)
            pg.wait_for_selector("[data-plan]"); pg.click("[data-plan]"); pg.wait_for_selector("#pl-svg"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0")
            def klick(fx, fy):
                pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); bx = pg.locator("#pl-svg").bounding_box()
                pg.mouse.click(bx["x"] + bx["width"] * fx, bx["y"] + bx["height"] * fy)
            def tippe(mid):   # Marker antippen (echter Mausklick auf seine Mitte)
                pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); bx = pg.locator('#pl-svg [data-marker="%s"] circle, #pl-svg [data-marker="%s"] .symbol' % (mid, mid)).first.bounding_box()
                pg.mouse.click(bx["x"] + bx["width"] / 2, bx["y"] + bx["height"] / 2)
            marker = lambda art: sorted([x for x in liste(pg, "marker") if (x.get("art") or x.get("ebene")) == art], key=lambda x: str(x.get("nr", "")))
            L.pruefe("Doppelboden" not in pg.inner_text("#pl-vzusatz"), "Zusatz „Doppelboden“ entfernt", pg.inner_text("#pl-vzusatz"))
            L.pruefe(pg.locator("#pl-vtyp optgroup").count() >= 1, "Meldertyp-Auswahl mit Gruppen")
            # Voreinstellungen ein-/ausklappen: Zustand bleibt beim Neuzeichnen
            L.pruefe(pg.locator("#pl-vmelder").get_attribute("open") is not None, "Voreinstellungen Melder am PC zuerst offen")
            pg.click("#pl-vmelder summary"); pg.click('[data-a="plZoom"][data-d="1"]'); pg.wait_for_timeout(300)
            L.pruefe(pg.locator("#pl-vmelder").get_attribute("open") is None, "eingeklappt bleibt eingeklappt (nach dem Neuzeichnen)")
            L.pruefe(pg.locator("#pl-vmelder .planvor-felder").evaluate("e => getComputedStyle(e).display") == "none", "eingeklappt: die Felder sind wirklich ausgeblendet (auch ohne Hilfe des Browsers)")
            pg.click('[data-a="plZoom"][data-d="0"]'); pg.click("#pl-vmelder summary"); pg.select_option("#pl-beschr", "alles"); pg.wait_for_timeout(300)
            L.pruefe(pg.locator("#pl-vmelder").get_attribute("open") is not None, "aufgeklappt bleibt aufgeklappt")
            # Messpunkte: Voreinstellungen, ohne Rückfrage, Messliste der Inbetriebnahme
            pg.check("#pl-setzen"); pg.select_option("#pl-ebene", "messpunkt")
            L.pruefe(pg.locator("#pl-vmelder").is_hidden() and pg.locator("#pl-vmess").is_visible(), "Ebene Messpunkte zeigt die Voreinstellungen der Messpunkte")
            pg.select_option("#pl-vmart", "schall"); pg.check("#pl-vmdirekt"); klick(0.2, 0.3); warte(pg, "document.querySelectorAll('#pl-svg .ebene-messpunkt').length === 1"); klick(0.3, 0.3); warte(pg, "document.querySelectorAll('#pl-svg .ebene-messpunkt').length === 2")
            M = marker("messpunkt"); MP = sorted(liste(pg, "messpunkt"), key=lambda x: str(x["nr"]))
            L.pruefe([str(m["nr"]) for m in M] == ["1", "2"] and all(m.get("mart") == "schall" and m.get("pruefung") == pid for m in M) and pg.locator("dialog[open]").count() == 0, "zwei Messpunkte ohne Rückfrage, fortlaufend nummeriert", M)
            L.pruefe([str(m["nr"]) for m in MP] == ["1", "2"] and all(m["art"] == "schall" and m["pruefung"] == pid for m in MP), "die Messpunkte stehen in der Messliste der Inbetriebnahme", MP)
            pg.uncheck("#pl-vmdirekt"); klick(0.4, 0.3); pg.wait_for_selector("dialog[open] #mk-alarm")
            L.pruefe(pg.locator("dialog[open] #mk-adr").count() == 0 and pg.locator("dialog[open] #mk-ruhe").count() == 1 and pg.input_value("dialog[open] #mk-nr") == "3", "Dialog fragt Ruhe- und Alarmschallpegel, keine Adresse/SN")
            pg.fill("dialog[open] #mk-ort", "Büro 1"); pg.fill("dialog[open] #mk-ruhe", "42"); pg.fill("dialog[open] #mk-alarm", "78"); ok(pg); warte(pg, "document.querySelectorAll('#pl-svg .ebene-messpunkt').length === 3")
            m3 = [x for x in liste(pg, "messpunkt") if str(x["nr"]) == "3"]
            L.pruefe(len(m3) == 1 and m3[0]["ruhe"] == "42" and m3[0]["alarm"] == "78" and m3[0]["ort"] == "Büro 1", "Messwerte landen in der Messliste", m3)
            pg.select_option("#pl-vmart", "stipa"); klick(0.5, 0.3); pg.wait_for_selector("dialog[open] #mk-sti")
            L.pruefe(pg.locator("dialog[open] #mk-alarm").count() == 0 and pg.input_value("dialog[open] #mk-nr") == "1", "STIPA: eigener Nummernkreis, Feld STI"); pg.fill("dialog[open] #mk-sti", "0,52"); ok(pg); warte(pg, "document.querySelectorAll('#pl-svg .ebene-messpunkt').length === 4")
            L.pruefe(any(x["art"] == "stipa" and x["sti"] == "0,52" for x in liste(pg, "messpunkt")), "STIPA-Messpunkt in der Messliste")
            # Marker antippen: Werte ändern → Messliste folgt
            pg.uncheck("#pl-setzen"); tippe(marker("messpunkt")[0]["id"])
            pg.wait_for_selector("dialog[open] #md-alarm")
            L.pruefe(pg.locator("dialog[open] #md-adr").count() == 0, "Marker-Dialog des Messpunkts ohne Adresse/SN"); pg.fill("dialog[open] #md-alarm", "60"); pg.fill("dialog[open] #md-ruhe", "55"); ok(pg); pg.wait_for_timeout(300)
            m1 = [x for x in liste(pg, "messpunkt") if x["art"] == "schall" and str(x["nr"]) == str(marker("messpunkt")[0]["nr"])][0]
            L.pruefe(m1.get("alarm") == "60" and m1.get("ruhe") == "55", "geänderte Werte stehen in der Messliste", m1)
            pg.goto(U.host + "/#/ibn/%s/schallmessung" % pid); pg.wait_for_selector(".mpliste")
            L.pruefe(pg.locator(".mpliste tbody tr").count() == 3 and "Auf Plan zeigen" in pg.inner_text(".mpliste") and "nicht bestanden" in pg.inner_text(".mpliste"), "Reiter Schallmessung zeigt die drei Punkte vom Plan mit Bewertung", pg.inner_text(".mpliste")[:200])
            # Symbol wählen: Fenster mit Vorschau, nach Gruppen
            pg.go_back(); pg.wait_for_selector("#pl-svg"); pg.select_option("#pl-ebene", "melder"); pg.check("#pl-setzen"); pg.select_option("#pl-vtyp", "ORM"); pg.check("#pl-vdirekt"); klick(0.6, 0.6); warte(pg, "document.querySelectorAll('#pl-svg .ebene-melder').length === 1")
            pg.uncheck("#pl-setzen"); mid = marker("melder")[0]["id"]; tippe(mid)
            pg.wait_for_selector("dialog[open] #md-symbol"); L.pruefe(pg.locator("dialog[open] #md-symbol optgroup").count() >= 5, "Symbol tauschen: Liste mit Gruppenüberschriften")
            pg.click('dialog[open] [data-symwahl="md-symbol"]'); pg.wait_for_selector("dialog.symwahl[open]")
            L.pruefe(pg.locator("dialog.symwahl h3").count() >= 5 and pg.locator("dialog.symwahl .symkachel svg").count() > 40, "Auswahlfenster zeigt die Symbole als Bild, nach Gruppen", pg.locator("dialog.symwahl .symkachel").count())
            pg.fill("dialog.symwahl #sw-suche", "Blitz"); pg.wait_for_timeout(200); sicht = pg.locator("dialog.symwahl .symkachel:visible").count()
            L.pruefe(1 <= sicht <= 6, "Suche grenzt die Symbole ein", sicht)
            pg.locator("dialog.symwahl .symkachel:visible").first.click(); pg.wait_for_selector("dialog.symwahl", state="detached")
            gew = pg.input_value("dialog[open] #md-symbol"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe(gew and hol(pg, mid).get("symbol") == gew, "gewähltes Symbol übernommen und gespeichert", [gew, hol(pg, mid).get("symbol")])
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
