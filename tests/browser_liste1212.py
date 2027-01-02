"""Browsertest – Liste vom 12.12.2026 (docs/superpowers/plans/2026-12-12-liste-12-12-plan.md, im Git-Verlauf).
Aufruf: python tests/browser_liste1212.py [ibn|anlage|plan|doku]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import waehle, ruhe, Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, daten_auf, ibn_starten, expect, HIER, technik_frei

L = Lauf("Liste 12.12.")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
U = aufbauen(anlage={"steuer": [{"id": "s1", "gruppe": "Aufzug", "art": "Aufzug"}], "bereiche": [{"id": "b1", "name": "Erdgeschoss", "mg": [1]}],
    "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 3}]}, {"id": "g2", "mg": 2, "typ": "auto", "art": "ORM", "text": "Flur OG", "melder": [{"nr": 1}]}, {"id": "g3", "mg": 3, "typ": "hand", "art": "DKM", "text": "Eingang", "melder": [{"nr": 1}]}]},
    weitere=({"id": "auL", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-12", "titel": "Erweiterung", "datum": "2026-12-01", "status": "offen"}},
             {"id": "pwL", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "tage": ["2026-12-10"], "status": "laufend", "techniker": ["Ada Admin"],
                                                                  "m_1": {"1": {"e": "ok"}, "2": {"e": "ok"}, "3": {"e": "ok"}}, "m_2": {"1": {"e": "ok"}}, "m_3": {"1": {"e": "mangel"}}}}))
aktiv = lambda pg: pg.evaluate("() => { const e = document.activeElement; return e ? [e.tagName, e.dataset.id || '', e.dataset.e || e.dataset.f || ''] : null; }")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        technik_frei(pg, "a1")   # Lastenheft 16.12.2026 (1.0): Dialoge der Anlagentechnik ohne Vorgang prüfen (Administrator)
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        if TEIL in ("alle", "ibn"):
            speichere(pg, "pruefung", pid, {"ih_netz_n1": True})   # 30.12.2026: Netzteile aus dem Bestand prüft die Inbetriebnahme nur, wenn sie geholt wurden
            # A – eine Seite für Energieversorgung und Netzteile
            pg.goto(U.host + "/#/ibn/%s/energie" % pid); pg.wait_for_selector("#iinhalt .ibzeile")
            R = pg.locator("#pp-abschnitt option").evaluate_all("L => L.map(a => a.value)")      # seit 29.12.2026 Auswahl oben statt Seitenleiste
            L.pruefe("energie" in R and "netz" not in R, "Reiter „Netzteile und Akkus“ ist in „Energieversorgung“ aufgegangen", R)
            t = pg.inner_text("#iinhalt")
            L.pruefe("Netzausfall wird erkannt" in t and "Ladespannung" in t and pg.locator("#iinhalt details.block").count() == 1, "Seite zeigt die allgemeinen Punkte und je Netzteil einen Block", t[:200])
            pg.goto(U.host + "/#/ibn/%s/netz" % pid); pg.wait_for_selector("#iinhalt .ibzeile")
            L.pruefe("Netzausfall wird erkannt" in pg.inner_text("#iinhalt"), "alter Link …/netz zeigt die gemeinsame Seite")
            st = pg.inner_text('#pp-abschnitt option[value="energie"]')
            L.pruefe("10 offen" in st, "Zähler: offene Punkte beider Teile (2 + 8)", st)
            # A – größere Knöpfe am PC
            h = pg.locator('#iinhalt [data-a="ibOk"]').first.evaluate("e => e.getBoundingClientRect().height")
            L.pruefe(h >= 38, "OK / Nicht OK am PC mindestens 38 px hoch", h)
            # A – Tabulator von Antwort zu Antwort, Fokus bleibt nach dem Speichern
            pg.locator('#iinhalt [data-a="ibOk"][data-id="e4"][data-e="OK"]').focus(); pg.keyboard.press("Space")
            warte(pg, "document.querySelector('#iinhalt [data-id=\"e4\"][data-e=\"OK\"]').classList.contains('gruen')")
            L.pruefe(aktiv(pg) == ["BUTTON", "e4", "OK"], "nach „OK“ mit der Leertaste bleibt der Fokus auf dem Knopf", aktiv(pg))
            # Neuzeichnen im Hintergrund (nach dem Abgleich): Der Fokus steht sofort wieder – nicht erst nach einer Zeitschaltung, in die ein Tab fallen kann
            sofort = pg.evaluate("async () => { const K = await import('./js/kern.js'); K.UI.neuZeichnen(); const e = document.activeElement; return [e.tagName, e.dataset.id || '', e.dataset.e || '', e.isConnected]; }")
            L.pruefe(sofort == ["BUTTON", "e4", "OK", True], "Neuzeichnen im Hintergrund: Fokus im selben Zug wiederhergestellt", sofort)
            pg.locator("#iinhalt details.block > summary").first.focus()
            sofort = pg.evaluate("async () => { const K = await import('./js/kern.js'); K.UI.neuZeichnen(); const e = document.activeElement; return [e.tagName, e.isConnected, !!e.closest('#iinhalt details.block')]; }")
            L.pruefe(sofort == ["SUMMARY", True, True], "auch der Kopf eines aufklappbaren Blocks behält den Fokus", sofort)
            pg.locator('#iinhalt [data-a="ibOk"][data-id="e4"][data-e="OK"]').focus()
            # Rückmeldung 13.12.2026: Tab läuft durch alle Felder der Zeile, dann zur nächsten Antwort
            weg = []
            for _ in range(4): pg.keyboard.press("Tab"); weg.append(aktiv(pg))
            L.pruefe(weg == [["BUTTON", "e4", "Nicht OK"], ["INPUT", "e4", "e"], ["TEXTAREA", "e4", "bem"], ["BUTTON", "e5", "OK"]], "Tab: OK → Nicht OK → anderes Ergebnis → Bemerkung → nächste Antwort", weg)
            pg.keyboard.press("n")
            warte(pg, "document.querySelector('#iinhalt [data-id=\"e5\"][data-e=\"Nicht OK\"]').classList.contains('rot')")
            L.pruefe(hol(pg, pid)["i_energie"]["e5"]["e"] == "Nicht OK" and aktiv(pg)[1] == "e5", "Taste N setzt „Nicht OK“", aktiv(pg))
            weg = []
            for _ in range(40):
                pg.keyboard.press("Tab"); weg.append(aktiv(pg))
                if weg[-1] == ["INPUT", "ul", "wert"]: break
            L.pruefe(weg[-1] == ["INPUT", "ul", "wert"] and ["TEXTAREA", "e5", "bem"] in weg and not any(x is None or x[0] == "BODY" for x in weg), "Tab erreicht über die Bemerkungen den Messwert des Netzteils", weg)
            pg.keyboard.type("27,3"); weg = []
            for _ in range(6):
                pg.keyboard.press("Tab"); pg.wait_for_timeout(150); weg.append(aktiv(pg))
                if weg[-1] == ["INPUT", "ir", "wert"]: break
            warte(pg, "(document.querySelector('#iinhalt input[data-id=\"ul\"]') || {}).value === '27,3'")
            L.pruefe(weg == [["TEXTAREA", "ul", "bem"], ["INPUT", "ir", "wert"]] and hol(pg, pid)["i_netz"]["n1"]["ul"]["wert"] == "27,3", "Messwert gespeichert; Tab führt über die Bemerkung zum nächsten Messwert", weg)
            # Tab aus einem Textfeld in das nächste Feld derselben Zeile: gespeichert wird beim Verlassen, der Fokus bleibt im Zielfeld
            pg.locator('#iinhalt input.anders[data-id="e4"]').focus(); pg.keyboard.type("entfällt"); pg.keyboard.press("Tab"); pg.wait_for_timeout(350)
            L.pruefe(aktiv(pg) == ["TEXTAREA", "e4", "bem"] and hol(pg, pid)["i_energie"]["e4"]["e"] == "entfällt", "Tab von „anderes Ergebnis“ in die Bemerkung derselben Zeile hält den Fokus", aktiv(pg))
            pg.keyboard.type("siehe Notiz"); pg.keyboard.press("Tab"); pg.wait_for_timeout(350)
            L.pruefe(aktiv(pg) == ["BUTTON", "e5", "OK"] and hol(pg, pid)["i_energie"]["e4"]["bem"] == "siehe Notiz", "Tab aus der Bemerkung führt zur nächsten Antwort", aktiv(pg))
            st = pg.inner_text('#pp-abschnitt option[value="energie"]')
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
            L.pruefe(pg.locator('.unterreiter a.aktiv').inner_text().strip() == "Meldegruppen und Melder" and pg.locator("#tinhalt .melder-matrix .mz").count() == 5, "Anlagentechnik zeigt die Melder-Matrix (seit der Liste vom 13.12.2026 im Reiter „Meldegruppen und Melder“)")
            # B – Bereiche als Baum mit Notizen und Geräten
            pg.goto(U.host + "/#/anlage/a1/technik/bereiche"); pg.locator('.titelzeile [data-a="berNeu"]').click(); d = pg.locator("dialog[open]")
            d.locator("#f-name").fill("Flur West"); d.locator("#f-eltern").select_option(label="Erdgeschoss"); d.locator("#f-notiz").fill("Zugang über Treppenhaus 2\nSchlüssel beim Hausmeister")
            d.locator('[data-geraet="netz:n1"]').check(); d.locator('[data-geraet="steuer:s1"]').check()
            # Rückmeldung 13.12.2026: Meldegruppen antippen statt als Nummernliste eintippen
            ch = lambda: d.locator("#gw-chips .gwchip.an").evaluate_all("L => L.map(c => +c.dataset.mg)")
            L.pruefe(d.locator("#f-mg").count() == 0 and d.locator("#gw-chips .gwchip").evaluate_all("L => L.map(c => +c.dataset.mg)") == [1, 2, 3] and ch() == [], "Bereich: Meldegruppen als Kacheln, kein Textfeld")
            d.locator('.gwchip[data-mg="2"]').click(); d.locator('.gwchip[data-mg="3"]').click()
            L.pruefe(ch() == [2, 3] and "2 gewählt" in d.locator("#gw-anz").inner_text() and d.locator('.gwchip[data-mg="2"]').get_attribute("aria-pressed") == "true", "Antippen wählt die Gruppe", [ch(), d.locator("#gw-anz").inner_text()])
            d.locator("[data-gwkeine]").click(); L.pruefe(ch() == [], "„Keine“ hebt die Auswahl auf")
            d.locator("#gw-von").fill("2"); d.locator("#gw-bis").fill("3"); d.locator("[data-gwplus]").click()
            L.pruefe(ch() == [2, 3] and d.locator("#gw-von").input_value() == "", "Reihe „von – bis“ wählt die Gruppen", ch())
            d.locator("#gw-von").fill("20"); d.locator("[data-gwplus]").click()
            L.pruefe(ch() == [2, 3, 20] and "fehlt" in d.locator('.gwchip[data-mg="20"]').get_attribute("class"), "eine noch nicht angelegte Gruppe lässt sich vormerken und ist gekennzeichnet", ch())
            d.locator('.gwchip[data-mg="20"]').click(); d.locator("#gw-von").fill("0"); ok(pg)
            L.pruefe("1 bis 9999" in d.locator(".fehler").inner_text(), "ungültige Nummer wird abgelehnt", d.locator(".fehler").inner_text()); d.locator("#gw-von").fill("")
            ok(pg); pg.wait_for_timeout(300)
            B = hol(pg, "a1")["bereiche"]; fw = [x for x in B if x["name"] == "Flur West"][0]
            L.pruefe(fw.get("eltern") == "b1" and "Hausmeister" in fw.get("notiz", "") and sorted(fw.get("geraete", [])) == ["netz:n1", "steuer:s1"] and fw.get("mg") == [2, 3], "Unterbereich mit Notizen, Geräten und Meldegruppen gespeichert", fw)
            z = pg.locator("#tinhalt .sl-zeile")
            L.pruefe(z.count() == 2 and z.nth(1).get_attribute("data-tiefe") == "1" and "Aufzug" in z.nth(1).inner_text() and "BMZ" in z.nth(1).inner_text() and "Hausmeister" in z.nth(1).inner_text(), "Baum: Unterbereich eingerückt unter „Erdgeschoss“, zeigt Geräte und Notiz", z.nth(1).inner_text())
            pg.locator('[data-a="berBearb"]').first.click(); d = pg.locator("dialog[open]")
            L.pruefe("Flur West" not in d.locator("#f-eltern option").all_text_contents(), "ein Bereich kann nicht unter seinen eigenen Unterbereich gehängt werden")
            L.pruefe(d.locator("#gw-chips .gwchip.an").evaluate_all("L => L.map(c => +c.dataset.mg)") == [1], "Bearbeiten zeigt die zugeordneten Gruppen als gewählt")
            d.locator('button[value="weg"]').click(); pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(300)
            B = hol(pg, "a1")["bereiche"]
            L.pruefe(len(B) == 1 and B[0]["name"] == "Flur West" and not B[0].get("eltern"), "gelöschter Oberbereich: der Unterbereich rückt auf", B)
            # B – Inbetriebnahme › Anlage: Reiter je Abschnitt
            pg.goto(U.host + "/#/ibn/%s/anlage" % pid); pg.wait_for_selector("#ia-reiter")
            R = [t.strip() for t in pg.locator("#ia-reiter [data-a='iaReiter']").all_text_contents()]
            L.pruefe([x.rstrip(" 0123456789") for x in R[:4]] == ["Geräte", "Import & Zentrale", "Meldegruppen und Melder", "Ringe"] and {"Netzteile", "Steuergruppen", "Bereiche"} <= set(R), "Reiter je Abschnitt", R)
            pg.click('#ia-reiter [data-r="mg"]'); pg.wait_for_selector("#ia-matrix")   # seit 29.12.2026 beginnt der Vorgang mit den Geräten
            L.pruefe(pg.locator("#ia-matrix").count() == 1 and pg.locator('#iinhalt .sl[data-liste]').count() == 0, "dieser Reiter zeigt nur Meldegruppen und Melder")
            br = pg.locator("#ia-reiter [data-a='iaReiter']", has_text="Bereiche")
            pg.evaluate("() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(() => f())))")      # leiste.js passt erst im nächsten Bild ein (30.12.2026)
            if not br.is_visible(): pg.click("#ia-reiter details.mehr > summary")   # breite Systemschrift: der Reiter steht unter „Mehr“
            br.click(); pg.wait_for_selector('#iinhalt .sl[data-liste="bereiche"]')
            L.pruefe(pg.locator("#ia-matrix").count() == 0 and pg.locator('#iinhalt .sl[data-liste]').count() == 1, "Reiter „Bereiche“ zeigt nur die Bereiche")
            pg.locator('.titelzeile [data-a="iaListeNeu"]').click(); d = pg.locator("dialog[open]"); d.locator("#f-name").fill("Technikraum"); d.locator("#f-eltern").select_option(label="Flur West"); d.locator("#f-notiz").fill("nur mit Begleitung")
            L.pruefe(d.locator("#f-mg").count() == 0 and d.locator("#gw-chips .gwchip").count() == 3, "Entwurf: Bereich mit Kacheln der Meldegruppen"); d.locator('.gwchip[data-mg="3"]').click(); ok(pg)
            pg.wait_for_selector('#iinhalt .sl[data-liste="bereiche"] .sl-zeile[data-tiefe="1"]')
            e = [v for k, v in hol(pg, pid).items() if k.startswith("el_bereiche_")]
            L.pruefe(len(e) == 1 and e[0].get("eltern") == B[0]["id"] and e[0].get("notiz") == "nur mit Begleitung" and e[0].get("mg") == [3], "Entwurf: Unterbereich unter einem Bestandsbereich mit Notiz und Meldegruppe", e)
            kn = pg.locator('#iinhalt .titelzeile [data-a="iaListeNeu"]').bounding_box(); tb = pg.locator('#iinhalt .sl[data-liste="bereiche"]').bounding_box()
            L.pruefe(kn["y"] + kn["height"] <= tb["y"] + 1, "„＋ Neu im Entwurf“ überlappt die Tabelle nicht (Foto 1)", [kn, tb])
            # Rückmeldung 13.12.2026: „In Inbetriebnahme holen“ über Kacheln und Felder statt Nummernlisten
            st = lambda mg: {k: v.get("status") for k, v in (hol(pg, pid).get("eg_%d" % mg) or {}).get("melder", {}).items()}
            pg.locator("#ia-reiter [data-r='mg']").click(); pg.click('[data-a="iaHolen"]'); d = pg.locator("dialog[open]")
            L.pruefe(d.locator("#f-mg").count() == 0 and d.locator("#f-nr").count() == 0 and d.locator("#gw-chips .gwchip").count() == 3 and d.locator('input[name="ih-melder"][value="alle"]').is_checked() and d.locator("#ih-von").is_disabled(), "Holen: Gruppen als Kacheln, Melder „alle“ vorgewählt")
            ok(pg); L.pruefe("Meldegruppe" in d.locator(".fehler").inner_text(), "ohne Gruppe keine Übernahme", d.locator(".fehler").inner_text())
            d.locator('.gwchip[data-mg="1"]').click(); d.locator('input[name="ih-melder"][value="nur"]').check(); d.locator("#ih-von").fill("2"); d.locator("#ih-bis").fill("3"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe(st(1).get("2") == "umbau" and st(1).get("3") == "umbau" and st(1).get("1") != "umbau", "nur die Melder 2–3 der Gruppe 1 geholt", st(1))
            pg.click('[data-a="iaHolen"]'); d = pg.locator("dialog[open]"); d.locator("#f-bereich").select_option(label="Flur West")
            L.pruefe(d.locator("#gw-chips .gwchip.an").evaluate_all("L => L.map(c => +c.dataset.mg)") == [2, 3], "Bereich wählen markiert dessen Gruppen")
            d.locator("#f-art").select_option("getauscht"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe(st(2).get("1") == "getauscht" and st(3).get("1") == "getauscht", "alle Melder der Gruppen des Bereichs als getauscht gekennzeichnet", [st(2), st(3)])
            pg.locator("#ia-reiter [data-a='iaReiter']", has_text="Netzteile").click(); pg.locator('.titelzeile [data-a="iaListeNeu"]').click()
            L.pruefe(pg.locator("dialog[open] #f-akku").evaluate("e => e.tagName") == "SELECT", "Entwurf: Netzteil mit Auswahllisten"); pg.click("dialog[open] [data-zu]")
        if TEIL in ("alle", "plan"):
            # C – Pläne
            pg.set_viewport_size({"width": 1280, "height": 1400})
            pg.goto(U.host + "/#/ibn/%s/plaene" % pid); pg.wait_for_selector('[data-a="plNeu"]')
            pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", "EG"); pg.set_input_files("dialog[open] #pl-datei", os.path.join(HIER, "beispieldaten", "plan_bild.png")); ok(pg)
            pg.wait_for_selector("[data-plan]"); pg.click("[data-plan]"); pg.wait_for_selector("#pl-svg"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0")
            def box(sel):   # Lage erst messen, wenn kein Abgleich die Planfläche mehr neu zeichnet (sonst ist das Element kurz weg: bounding_box() None)
                for _ in range(20):
                    ruhe(pg); pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); bx = pg.locator(sel).first.bounding_box()
                    if bx: return bx
                raise TimeoutError("nicht messbar: " + sel)
            def klick(fx, fy):
                bx = box("#pl-svg"); pg.mouse.click(bx["x"] + bx["width"] * fx, bx["y"] + bx["height"] * fy)
            def tippe(mid):   # Marker antippen (echter Mausklick auf seine Mitte)
                bx = box('#pl-svg [data-marker="%s"] circle, #pl-svg [data-marker="%s"] .symbol' % (mid, mid))
                pg.mouse.click(bx["x"] + bx["width"] / 2, bx["y"] + bx["height"] / 2)
            marker = lambda art: sorted([x for x in liste(pg, "marker") if (x.get("art") or x.get("ebene")) == art], key=lambda x: str(x.get("nr", "")))
            L.pruefe("Doppelboden" not in pg.inner_text("#pl-vzusatz"), "Zusatz „Doppelboden“ entfernt", pg.inner_text("#pl-vzusatz"))
            L.pruefe(pg.locator("#pl-vtyp optgroup").count() >= 1, "Meldertyp-Auswahl mit Gruppen")
            # Voreinstellungen ein-/ausklappen: Zustand bleibt beim Neuzeichnen
            L.pruefe(pg.locator("#pl-vmelder").get_attribute("open") is not None, "Voreinstellungen Melder am PC zuerst offen")
            pg.click("#pl-vmelder summary"); pg.click('[data-a="plZoom"][data-d="1"]'); pg.wait_for_timeout(300)
            L.pruefe(pg.locator("#pl-vmelder").get_attribute("open") is None, "eingeklappt bleibt eingeklappt (nach dem Neuzeichnen)")
            L.pruefe(pg.locator("#pl-vmelder .planvor-felder").evaluate("e => getComputedStyle(e).display") == "none", "eingeklappt: die Felder sind wirklich ausgeblendet (auch ohne Hilfe des Browsers)")
            pg.click('[data-a="plZoom"][data-d="0"]'); pg.click("#pl-vmelder summary"); pg.check("#pl-z-notiz"); pg.wait_for_timeout(300)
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
        if TEIL in ("alle", "doku"):
            # D – Protokolle: Meldegruppen mit gleichem Ergebnis in einer Zeile
            speichere(pg, "pruefung", pid, {"i_gruppen": {"g1": {"g1": {"e": "OK"}}, "g2": {"g1": {"e": "OK"}}, "g3": {"g1": {"e": "Nicht OK", "bem": "Text falsch"}}}, "i_alarm": {"a02": {"e": "OK", "manuell": True}, "a03": {"e": "Nicht OK", "bem": "Lager zu leise", "manuell": True}}})
            html = pg.evaluate("async id => { const P = await import('./js/protokoll.js'), S = await import('./js/speicher.js'); return P.ibnHtml(S.hol(id)); }", pid)
            # Liste 13.12.2026: Der Abschnitt „Meldergruppen“ je Gruppe entfällt; gespeicherte Werte werden nicht mehr gedruckt, dafür steht ein allgemeiner Prüfpunkt unter „Melder und Module“
            L.pruefe("Meldergruppen</h" not in html and "<h3>MG 3" not in html and "Text falsch" not in html and "Anzeige und Texte der Meldegruppen korrekt" in html, "Inbetriebnahmeprotokoll: kein Abschnitt je Meldegruppe mehr, neuer Prüfpunkt gedruckt")
            html = pg.evaluate("async id => { const P = await import('./js/protokoll.js'), S = await import('./js/speicher.js'); return P.pruefungHtml(S.hol(id)); }", "pwL")
            L.pruefe("Meldegruppen 1–2 (2 Gruppen)" in html and "<td>MG 1</td>" not in html and "<td>MG 3</td>" in html, "Wartungsprotokoll: vollständig geprüfte Gruppen in einer Zeile, Gruppe mit Mangel einzeln")
            # D – Schallmessprotokoll mit Prüfpunkten
            if not [m for m in liste(pg, "messpunkt") if m.get("pruefung") == pid]: speichere(pg, "messpunkt", None, {"pruefung": pid, "anlage": "a1", "art": "schall", "nr": "1", "ort": "Büro", "ruhe": "40", "alarm": "78"})
            pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.wait_for_selector("#dk-erzeugen")
            kn = pg.locator("#dk-erzeugen").bounding_box(); bs = pg.locator("#dk-bsb").bounding_box()
            L.pruefe(bs["y"] - (kn["y"] + kn["height"]) >= 6, "Abstand zwischen den Knopfzeilen „Aus den Daten erzeugen“ (Foto 3)", [kn, bs])
            L.pruefe([t.strip() for t in pg.locator("#dk-bsb button").all_text_contents()] == ["Blockschaltbild Zentrale/Peripherie", "Blockschaltbild Ringe", "Blockschaltbild Netzwerk", "Blockschaltbild Bedienteile"] and pg.locator('#dk-bsb [data-art="ringe"]').is_enabled() and "Meldegruppen" in (pg.locator('#dk-bsb [data-art="ringe"]').get_attribute("title") or ""), "vier Blockschaltbilder; „Ringe“ ohne Import aus den Meldegruppen (seit 13.12.2026 nicht mehr gesperrt)")
            pg.click('#dk-erzeugen [data-art="schallmessung"]'); warte(pg, "location.hash.startsWith('#/dokument/')"); sid = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
            tb = [x for x in hol(pg, sid)["bloecke"] if x["art"] == "tabelle"]
            L.pruefe(tb[0].get("titel") == "Prüfpunkte" and len(tb[0]["zeilen"]) == 3 and tb[0]["zeilen"][1][1:] == ["Nicht OK", "Lager zu leise"], "Schallmessprotokoll beginnt mit den Prüfpunkten", tb[0])
            # D – Auftrag abschließen: Dokumente und Planstand an der Anlage ablegen, Notizen nur nach Rückfrage
            speichere(pg, "pruefung", pid, {"auftrag": "auL"})
            if not liste(pg, "plan"):
                speichere(pg, "plan", "plL", {"anlage": "a1", "name": "EG", "seiten": [], "ebenen": ["melder", "messpunkt", "notiz"]})
            plan = [x for x in liste(pg, "plan") if not x.get("kopieVon")][0]["id"]
            for ebene, extra in (("melder", {"typ": "ORM", "ref": "1/1"}), ("messpunkt", {"nr": "9"}), ("notiz", {"notiz": "Leiter nötig"})):
                speichere(pg, "marker", None, dict({"plan": plan, "anlage": "a1", "seite": 1, "x": 0.5, "y": 0.5, "ebene": ebene, "art": ebene, "form": "punkt"}, **extra))
            nMarker = len([m for m in liste(pg, "marker") if m["plan"] == plan]); nNotiz = len([m for m in liste(pg, "marker") if m["plan"] == plan and m["ebene"] == "notiz"])
            pg.goto(U.host + "/#/auftrag/auL"); daten_auf(pg); pg.wait_for_selector('[data-a="auAblage"]'); pg.click('[data-a="auAblage"]'); pg.wait_for_selector("dialog[open] #ab-notizen")
            t = pg.inner_text("dialog[open]")
            L.pruefe("Schallmessprotokoll" in t and "EG" in t and not pg.is_checked("dialog[open] #ab-notizen"), "Ablage-Dialog nennt Dokumente und Pläne; Notizen sind nicht vorgewählt", t[:300])
            # Rückmeldung 13.12.2026: Es wird gefragt, ob die Dokumente fertiggestellt werden sollen – ohne Vorauswahl
            R = pg.locator('dialog[open] input[name="ab-fertig"]')
            L.pruefe(R.count() == 2 and R.evaluate_all("L => L.filter(r => r.checked).length") == 0, "Frage „Dokumente fertigstellen?“ ohne Vorauswahl")
            ok(pg); L.pruefe("fertiggestellt" in pg.inner_text("dialog[open] .fehler"), "ohne Antwort wird nichts abgelegt", pg.inner_text("dialog[open] .fehler"))
            def ablegen(antwort):
                pg.check('dialog[open] input[name="ab-fertig"][value="%s"]' % antwort); vor = (hol(pg, "auL").get("ablage") or {}).get("zeit")
                ok(pg); warte(pg, "!document.querySelector('dialog[open]')", timeout=30000)
                for _ in range(75):   # die PDF-Ablage läuft nach dem Schließen des Dialogs weiter
                    if (hol(pg, "auL").get("ablage") or {}).get("zeit") != vor: break
                    pg.wait_for_timeout(200)
                return hol(pg, "auL"), sorted([x for x in liste(pg, "plan") if x.get("kopieVon") == plan and x.get("auftrag") == "auL"], key=lambda x: x["zeit"])
            au, kop = ablegen("nein")
            L.pruefe(not hol(pg, sid).get("fertig") and au.get("ablage", {}).get("dokumente") == [] and len(kop) == 1, "Antwort „Nein“: Dokument bleibt offen, der Planstand wird trotzdem abgelegt", au.get("ablage"))
            L.pruefe(kop[0].get("rev") == 0 and "R00" in kop[0]["name"], "erster Planstand trägt die Revisionsnummer R00", kop[0]["name"])
            L.pruefe("offen" in pg.inner_text("#au-ablage"), "Auftrag nennt die noch offenen Dokumente", pg.inner_text("#au-ablage"))
            pg.wait_for_timeout(1100); pg.click('[data-a="auAblage"]'); pg.wait_for_selector("dialog[open] #ab-notizen")
            au, kop2 = ablegen("ja")
            L.pruefe(hol(pg, sid).get("fertig") and au.get("ablage", {}).get("dokumente") == [sid] and len(kop2) == 2 and kop2[1].get("gesperrt"), "Antwort „Ja“: Dokument fertiggestellt, Planstand als gesperrte Kopie abgelegt", au.get("ablage"))
            L.pruefe(kop2[1].get("rev") == 1 and "R01" in kop2[1]["name"], "der nächste Planstand desselben Plans ist R01", kop2[1]["name"])
            km = [m for m in liste(pg, "marker") if m["plan"] == kop[0]["id"]]
            L.pruefe(len(km) == nMarker - nNotiz and not any(m["ebene"] == "notiz" for m in km), "Planstand mit Meldern und Messpunkten, ohne Notizen", [len(km), nMarker, nNotiz])
            # 31.12.2026 (gewollte Änderung): Planstände eines Auftrags stehen erst nach dessen Abschluss an der Anlage
            pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector(".ah-laufend"); L.pruefe(pg.locator("#pl-staende").count() == 0, "vor dem Abschluss: keine Planstände an der Anlage")
            pg.goto(U.host + "/#/auftrag/auL"); pg.wait_for_selector("#au-ablage")
            L.pruefe("abgelegt" in pg.inner_text("#au-ablage") and "1 Dokument" in pg.inner_text("#au-ablage"), "Auftrag zeigt, was abgelegt wurde", pg.inner_text("#au-ablage"))
            # Statuswechsel auf den letzten Stand bietet die Ablage an
            pg.click('[data-a="auftragBearb"]'); pg.wait_for_selector("dialog[open] #f-status"); letzter = pg.locator("dialog[open] #f-status option").last.get_attribute("value") or pg.locator("dialog[open] #f-status option").last.inner_text()
            pg.select_option("dialog[open] #f-status", letzter); ok(pg); pg.wait_for_selector("dialog[open] #ab-notizen")
            L.pruefe("an der anlage ablegen" in pg.inner_text("dialog[open]").lower(), "Abschluss des Auftrags (letzter Status) öffnet die Ablage", pg.inner_text("dialog[open]")[:200]); pg.click("dialog[open] [data-zu]")
            pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector("#pl-staende")
            ps = pg.locator("#pl-staende").text_content()
            L.pruefe("Planstand" in ps and "Auftrag A-12" in ps and pg.locator("#pl-staende a").count() == 2 and [x.strip() for x in pg.locator("#pl-staende .planrev").all_text_contents()] == ["R01", "R00"], "Anlage › Pläne zeigt die abgelegten Planstände mit Revisionsnummer", ps)
        if TEIL in ("alle", "symbole"):
            # Rückmeldung 13.12.2026: Ordnung der Symbole in den Einstellungen, Symbole ausblenden
            sym = lambda: pg.evaluate("async () => (await import('./js/symbolwahl.js')).symbolGruppen()")
            g0 = sym(); k0 = [x[0] for g in g0 for x in g["werte"]]
            L.pruefe(g0[0]["name"] == "Brandmelder" and g0[0]["werte"][0][0] == "ORM" and "RMO" not in k0 and not any(g["name"] == "Meldertypen" for g in g0), "Vorgabe: Meldertypen stehen bei den Brandmeldern, gleiche Symbole nur einmal", [g["name"] for g in g0])
            pg.goto(U.host + "/#/einstellungen/symbole"); pg.wait_for_selector("#le-s")
            L.pruefe(pg.locator("#le-sg label").count() == len(g0) and "RMO" in pg.inner_text("#le-ss") and "(ausgeblendet)" in pg.inner_text("#le-ss") and pg.locator("#le-symbild svg").count() == 1, "Einstellungen › Auswahllisten › Symbole: Gruppen, Symbole (auch ausgeblendete), Vorschau")
            pg.locator('#le-s [data-w="gneu"]').click(); pg.locator("dialog[open] #f-n").fill("Häufig gebraucht"); ok(pg); pg.wait_for_selector("#le-sg label >> nth=%d" % len(g0))
            for _ in range(len(g0)): pg.locator('#le-s [data-w="gauf"]').click()
            L.pruefe(pg.locator("#le-sg label").first.inner_text().startswith("Häufig gebraucht") and pg.input_value("#le-sg :checked") == "0", "neue Gruppe angelegt und an den Anfang geschoben", pg.locator("#le-sg label").first.inner_text())
            waehle(pg, "#le-sg", "1"); waehle(pg, "#le-ss", label=pg.locator("#le-ss label", has_text="DKM –").first.inner_text()); pg.locator('#le-s [data-w="nach"]').click(); pg.select_option("dialog[open] #ls-g", label="Häufig gebraucht"); ok(pg); pg.wait_for_timeout(200)
            waehle(pg, "#le-ss", label=pg.locator("#le-ss label", has_text="ION –").first.inner_text()); pg.locator('#le-s [data-w="aus"]').click()
            L.pruefe("(ausgeblendet)" in pg.locator("#le-ss label", has_text="ION –").first.inner_text() and "Noch nicht gespeichert" in pg.inner_text("#le-m-s"), "Symbol ausgeblendet; Hinweis „Noch nicht gespeichert“")
            waehle(pg, "#le-ss", label=pg.locator("#le-ss label", has_text="CO –").first.inner_text()); pg.locator('#le-s [data-w="auf"]').click(); pg.locator('#le-s [data-w="auf"]').click()
            pg.click('[data-a="leSymSpeichern"]'); pg.wait_for_timeout(300)
            g1 = sym(); k1 = [x[0] for g in g1 for x in g["werte"]]
            L.pruefe(g1[0]["name"] == "Häufig gebraucht" and [x[0] for x in g1[0]["werte"]] == ["DKM"] and "ION" not in k1 and "DKM" not in [x[0] for x in g1[1]["werte"]] and [x[0] for x in g1[1]["werte"]].index("CO") < [x[0] for x in g0[0]["werte"]].index("CO"), "gespeichert: eigene Gruppe vorn, DKM darin, ION ausgeblendet, CO weiter vorn", [g["name"] for g in g1][:3])
            pg.reload(); pg.wait_for_selector("#le-s"); L.pruefe(pg.locator("#le-sg label").first.inner_text().startswith("Häufig gebraucht (1)"), "nach dem Neuladen steht die eigene Ordnung in den Einstellungen")
            pg.click('[data-a="leSymVorgabe"]'); ok(pg); pg.wait_for_timeout(300)
            L.pruefe([g["name"] for g in sym()] == [g["name"] for g in g0] and "ION" in [x[0] for g in sym() for x in g["werte"]], "„Vorgabe wiederherstellen“ setzt Gruppen und Ausblendungen zurück")
        if TEIL in ("alle", "gruppen"):
            # Rückmeldung 13.12.2026: Anlagentechnik › Meldegruppen und Melder ohne Komma-Listen – Felder, Auswahl und Sammelaktionen
            gr = lambda mg: ([g for g in hol(pg, "a1")["gruppen"] if g["mg"] == mg] or [None])[0]
            nrn = lambda mg: [m["nr"] for m in gr(mg)["melder"]]
            zu = lambda: warte(pg, "!document.querySelector('dialog[open]')")
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector("#mg-auswahl")
            t = pg.inner_text("#tinhalt")
            L.pruefe("Zuweisen-Modus" not in t and "Primärleitungen zuordnen" not in t and pg.locator('#mg-auswahl [data-a="mgAktion"]').count() >= 5 and pg.locator('#mg-auswahl [data-a="mgAktion"]').first.is_disabled(), "Sammelaktionen in einer Leiste; ohne Auswahl gesperrt", t[:200])
            # ＋ Meldegruppe: Melder als „von – bis“, Primärleitung als Auswahl
            pg.click('[data-a="gruppeNeu"]'); d = pg.locator("dialog[open]")
            L.pruefe(d.locator("#f-nr").count() == 0 and d.locator("#mw-von").input_value() == "1" and d.locator("#f-ring").evaluate("e => e.tagName") == "SELECT" and "1" in d.locator("#f-ring option").all_text_contents(), "Meldegruppe anlegen: Melder von/bis statt Nummernliste, Primärleitung zur Auswahl")
            d.locator("#f-mg").fill("10"); d.locator("#mw-bis").fill("4"); d.locator("#f-text").fill("Lager"); d.locator("#f-ring").select_option(label="anderer Wert …"); d.locator("#f-ring").fill("Ring 2"); ok(pg); zu()
            L.pruefe(nrn(10) == [1, 2, 3, 4] and gr(10)["ring"] == "Ring 2" and gr(10)["text"] == "Lager", "Meldegruppe 10 mit Meldern 1–4 angelegt", gr(10))
            # Bearbeiten: Melder einzeln entfernen, weitere anfügen
            pg.click('[data-a="gruppeBearb"][data-mg="10"]'); d = pg.locator("dialog[open]"); d.locator("#mw-chips .mwchip").first.wait_for()
            L.pruefe(d.locator("#mw-chips .mwchip").count() == 4 and d.locator("#mw-von").input_value() == "5", "Bearbeiten zeigt die Melder als Felder; „von“ schlägt die nächste Nummer vor")
            d.locator('#mw-chips .mwchip[data-nr="2"]').click(); d.locator("#mw-von").fill("7"); d.locator("#mw-bis").fill("8"); d.locator("[data-mwplus]").click()
            L.pruefe(d.locator("#mw-chips .mwchip").count() == 6 and "weg" in d.locator('#mw-chips .mwchip[data-nr="2"]').get_attribute("class"), "Melder 2 zum Entfernen markiert, 7–8 angefügt")
            ok(pg); pg.wait_for_selector("dialog[open] .fehler:not(:empty)"); ok(pg); zu()
            L.pruefe(nrn(10) == [1, 3, 4, 7, 8], "gespeichert: Melder 1, 3, 4, 7, 8 (Entfernen nach Rückfrage)", nrn(10))
            # Mehrere anlegen: Tabelle statt Textzeilen; Reihe ausfüllen
            pg.click('[data-a="gruppenSchnell"]'); d = pg.locator("dialog[open]"); d.locator("#gs-zeilen tr").first.wait_for()
            L.pruefe(d.locator("textarea").count() == 0 and d.locator('#gs-zeilen tr').first.locator('[data-f="mg"]').input_value() == "11", "Mehrere anlegen: Tabelle, erste Zeile mit der nächsten freien Gruppe")
            d.locator("#gr-von").fill("20"); d.locator("#gr-bis").fill("22"); d.locator("#gr-anz").fill("5"); d.locator("#gr-art").select_option("ORM"); d.locator("#gr-ring").fill("Ring 3"); d.locator("[data-gsreihe]").click()
            Z = d.locator("#gs-zeilen tr"); L.pruefe(Z.count() == 3 and [Z.nth(i).locator('[data-f="mg"]').input_value() for i in range(3)] == ["20", "21", "22"] and Z.nth(2).locator('[data-f="anz"]').input_value() == "5", "„Reihe eintragen“ füllt MG 20–22", Z.count())
            Z.nth(1).locator('[data-f="text"]').fill("Flur 2. OG"); d.locator("[data-gsplus]").click(); z4 = d.locator("#gs-zeilen tr").nth(3)
            z4.locator('[data-f="mg"]').fill("30"); z4.locator('[data-f="anz"]').fill("2"); z4.locator('[data-f="art"]').select_option("DKM"); ok(pg); zu()
            L.pruefe(nrn(20) == [1, 2, 3, 4, 5] and gr(21)["text"] == "Flur 2. OG" and gr(22)["ring"] == "Ring 3" and gr(30)["typ"] == "hand" and nrn(30) == [1, 2], "vier Gruppen aus der Tabelle angelegt; Handfeuermelder als „nicht automatisch“", [gr(21), gr(30)])
            # Auswahl mit Umschalt-Klick, Primärleitung zuweisen
            pg.locator('input[data-c="mgWahl"][data-mg="20"]').click(); pg.locator('input[data-c="mgWahl"][data-mg="22"]').click(modifiers=["Shift"])
            L.pruefe(pg.inner_text("#mg-anz").startswith("3 ") and pg.locator('input[data-c="mgWahl"]:checked').count() == 3, "Umschalt-Klick wählt den Bereich MG 20–22", pg.inner_text("#mg-anz"))
            pg.click('#mg-auswahl [data-w="ring"]'); pg.locator("dialog[open] #ma-ring").select_option(label="anderer Wert …"); pg.locator("dialog[open] #ma-ring").fill("Ring 9"); ok(pg); zu()
            L.pruefe([gr(m)["ring"] for m in (20, 21, 22)] == ["Ring 9"] * 3 and gr(10)["ring"] == "Ring 2", "Primärleitung den gewählten Gruppen zugewiesen")
            # Auswahl „MG von – bis“, Melderalter mit Monat und Jahr
            pg.click('[data-a="mgKeine"]'); pg.fill("#mg-von", "1"); pg.fill("#mg-bis", "3"); pg.click('[data-a="mgBereich"]')
            L.pruefe(pg.inner_text("#mg-anz").startswith("3 "), "Auswahl über „MG von – bis“")
            pg.click('#mg-auswahl [data-w="alter"]'); pg.locator("dialog[open] #ma-monat").select_option("03"); pg.locator("dialog[open] #ma-jahr").fill("2021"); ok(pg); zu()
            L.pruefe([gr(m).get("alter") for m in (1, 2, 3)] == ["03.21"] * 3 and not gr(10).get("alter"), "Melderalter 03.21 bei MG 1–3 eingetragen", [gr(m).get("alter") for m in (1, 2, 3)])
            pg.click('#mg-auswahl [data-w="alter"]'); pg.locator("dialog[open] #ma-jahr").fill("2019"); pg.locator("dialog[open] #ma-von").fill("2"); pg.locator("dialog[open] #ma-bis").fill("3"); ok(pg); zu()
            L.pruefe([m.get("alter") for m in gr(1)["melder"]] == [None, "2019", "2019"] and gr(1)["alter"] == "03.21", "Melderalter nur für die Melder 2–3 der gewählten Gruppen", gr(1)["melder"])
            pg.click('#mg-auswahl [data-w="typ"]'); pg.locator("dialog[open] #ma-art").select_option("O/T"); ok(pg); zu()
            L.pruefe([gr(m)["art"] for m in (1, 2)] == ["O/T", "O/T"] and gr(1)["typ"] == "auto", "Meldertyp für die Auswahl geändert, Art der Gruppe unverändert")
            pg.click('[data-a="mgKeine"]'); pg.locator('input[data-c="mgWahl"][data-mg="30"]').click(); pg.click('#mg-auswahl [data-w="weg"]'); ok(pg); zu()
            L.pruefe(gr(30) is None and gr(22) is not None and pg.inner_text("#mg-anz").startswith("0 "), "gewählte Gruppe gelöscht (nach Rückfrage)")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
