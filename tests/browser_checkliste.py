"""Browsertest 1.9.0 – Checklisten Unterweisung und Übergabe (Spec B10): Vorbelegung P, Abwahl mit Begründung, freie Punkte,
nur angehakte Punkte im Protokoll, Vorgabe in den Einstellungen, Teilnehmerangaben, Festschreiben beim Abschluss.
Aufruf: python tests/browser_checkliste.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import eigene_liste, Lauf, aufbauen, browser, hol, warte, ok, speichere

L = Lauf("Checklisten 1.9.0")
U = aufbauen(weitere=(
    {"id": "au8", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-8", "titel": "Neubau", "datum": "2026-12-01", "status": "offen"}},
    {"id": "eu", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au8", "art": "unterweisung", "titel": "Betreiber", "datum": "2026-12-08", "status": "offen", "techniker": "Ada Admin"}},
    {"id": "eue", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au8", "art": "uebergabe", "titel": "Übergabe", "datum": "2026-12-09", "status": "offen"}},
))


def html(pg, eid):
    return pg.evaluate("async id => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.einsatzHtml(s.hol(id)); }", eid)


def zeichne(pg):
    c = pg.locator("dialog[open] canvas"); bx = c.bounding_box()
    pg.mouse.move(bx["x"] + 20, bx["y"] + 40); pg.mouse.down(); pg.mouse.move(bx["x"] + 200, bx["y"] + 80, steps=8); pg.mouse.up(); ok(pg)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        speichere(pg, "objekt", "o1", {"tab": "keine"})   # ohne TAB (Verhalten wie 1.9.0); TAB-Fälle: browser_tab_checkliste.py
        pg.goto(U.host + "/#/auftrag/au8/phase-eu/checkliste"); pg.wait_for_selector("#ph-checkliste")
        L.pruefe(pg.locator("#ph-checkliste fieldset.ck-gruppe").count() == 11, "Unterweisung BMA: 11 Gruppen", pg.locator("#ph-checkliste legend").all_inner_texts())
        L.pruefe(pg.locator('[data-punkt="u_bed_quitt"] input').is_checked() and not pg.locator('[data-punkt="u_aufbau_plaene"] input').is_checked() and not pg.locator('[data-punkt="u_fw_fbf"] input').is_checked(), "P vorangekreuzt, E und P-TAB nicht")
        # P abwählen: Begründung Pflicht
        pg.uncheck('[data-punkt="u_bed_revision"] input') if pg.locator('[data-punkt="u_bed_revision"] input').is_checked() else None
        pg.click('[data-punkt="u_alarm_pm"] input'); pg.wait_for_selector("dialog[open] #ck-grund")
        pg.locator('dialog[open] button[value="ok"]').click(); pg.wait_for_timeout(200)
        L.pruefe(pg.locator("dialog[open]").count() == 1, "ohne Begründung bleibt der Dialog offen")
        pg.fill("dialog[open] #ck-grund", "kein Personal-Melde-System"); ok(pg)
        warte(pg, "document.querySelector('[data-punkt=u_alarm_pm] .ck-grund')")
        L.pruefe(hol(pg, "eu")["ck_u_alarm_pm"] == {"an": False, "grund": "kein Personal-Melde-System"}, "Abwahl mit Begründung gespeichert", hol(pg, "eu").get("ck_u_alarm_pm"))
        pg.check('[data-punkt="u_fw_fbf"] input'); warte(pg, "true"); pg.wait_for_timeout(300)
        pg.fill("#ck-neu-text", "Schlüsseltresor im Foyer gezeigt"); pg.select_option("#ck-neu-gruppe", "Feuerwehr-Peripherie"); pg.click('[data-a="ckNeu"]')
        warte(pg, "document.querySelector('#ph-checkliste') && document.querySelector('#ph-checkliste').innerText.includes('Schlüsseltresor')")
        e = hol(pg, "eu"); fr = [v for k, v in e.items() if k.startswith("ck_f") and v]
        L.pruefe(e.get("ck_u_fw_fbf", {}).get("an") is True and len(fr) == 1 and fr[0]["gruppe"] == "Feuerwehr-Peripherie", "P-TAB angehakt, freier Punkt in seiner Gruppe", fr)
        h = html(pg, "eu")
        L.pruefe("Feuerwehr-Bedienfeld" in h and "Schlüsseltresor im Foyer" in h and "Interventionszeit" not in h and "Übersichtspläne" not in h, "Protokoll: nur angehakte Punkte")
        # Teilnehmer und Angaben
        pg.goto(U.host + "/#/auftrag/au8/phase-eu/bericht"); pg.wait_for_selector("#es-unterweisung")
        pg.fill("#es-dauer", "1,5"); pg.locator("#es-dauer").blur(); pg.fill("#es-qualifikation", "Fachkraft DIN 14675"); pg.locator("#es-qualifikation").blur()
        pg.click('[data-a="esPersonNeu"]'); pg.wait_for_selector("dialog[open] #f-telefon")
        pg.fill("dialog[open] #f-name", "Herr Meier"); pg.fill("dialog[open] #f-funktion", "Haustechnik"); pg.fill("dialog[open] #f-telefon", "0511 123"); pg.check("dialog[open] #f-schluessel"); ok(pg)
        warte(pg, "document.querySelector('#es-personen') && document.querySelector('#es-personen').innerText.includes('0511 123')")
        e = hol(pg, "eu")
        L.pruefe(e["personen"][0]["schluessel"] is True and e["personen"][0]["telefon"] == "0511 123" and e.get("dauer") == "1,5" and e.get("qualifikation") == "Fachkraft DIN 14675", "Teilnehmer mit Telefon/Berechtigung, Dauer, Qualifikation", e.get("personen"))
        # Vorgabe in den Einstellungen
        pg.goto(U.host + "/#/einstellungen/checklisten"); pg.wait_for_selector("#ck-karte .ck-block")
        L.pruefe(pg.input_value(".ketitel >> nth=0") == "Rahmen und Rollen" and pg.input_value('.ck-block select >> nth=0') == "P" and "Betreiber" in pg.input_value(".ck-block textarea >> nth=0"), "Einstellungen › Checklisten zeigt die Vorgabe als Liste")
        pg.select_option("#ck-liste", "uebergabe"); warte(pg, "document.querySelector('.ketitel')?.value.startsWith('Konzept')")
        eigene_liste(pg, "Eigene Gruppe", [("P", "Eigener Pflichtpunkt", ""), ("E", "Eigene Empfehlung", "Hausregel")]); pg.click('[data-a="ckSpeichern"]')
        warte(pg, "!!document.querySelector('#haupt .marke.blau')")
        pg.goto(U.host + "/#/auftrag/au8/phase-eue/checkliste"); pg.wait_for_selector("#ph-checkliste")
        L.pruefe(pg.locator("#ph-checkliste legend").all_inner_texts() == ["Eigene Gruppe"] and "Hausregel" in pg.inner_text("#ph-checkliste"), "eigene Übergabe-Liste wirkt in der offenen Phase", pg.locator("#ph-checkliste legend").all_inner_texts())
        # Abschluss der Unterweisung schreibt fest
        pg.goto(U.host + "/#/auftrag/au8/phase-eu/bericht"); pg.wait_for_selector("#esf")
        pg.click("text=Techniker unterschreibt"); zeichne(pg)
        pg.click('[data-a="esPersonSign"]'); zeichne(pg)
        pg.click('[data-a="esAbschluss"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
        warte(pg, "true"); pg.wait_for_timeout(600)
        e = hol(pg, "eu")
        L.pruefe(e["status"] == "abgeschlossen" and e["ck_u_bed_quitt"]["text"].startswith("Quittieren") and e["ck_u_bed_quitt"]["an"] is True and e["ck_u_alarm_pm"]["an"] is False, "Abschluss schreibt Haken und Texte fest", {k: v for k, v in e.items() if k in ("status", "ck_u_bed_quitt", "ck_u_alarm_pm")})
        L.pruefe("Schlüsseltresor im Foyer" in (e.get("protokoll") or "") and "Fachkraft DIN 14675" in (e.get("protokoll") or ""), "gespeichertes Protokoll mit Checkliste und Angaben")
        pg.goto(U.host + "/#/auftrag/au8/phase-eu/checkliste"); pg.wait_for_selector("#ph-checkliste")
        L.pruefe(pg.locator("#ph-checkliste input:not([disabled])").count() == 0, "abgeschlossene Phase: Checkliste nur lesen")
        # Listenpunkte deutlich getrennt (20.12.2026): Trennlinie zwischen den Punkten, am Handy Zusatzangaben unter dem Text eingerückt
        st = pg.evaluate("""() => { const P = [...document.querySelectorAll('#ph-checkliste .ck-gruppe .ck-punkt')], s = el => getComputedStyle(el);
            return { n: P.length, erst: s(P[0]).borderTopWidth, zweit: s(P[1]).borderTopWidth, pad: parseFloat(s(P[1]).paddingTop) }; }""")
        L.pruefe(st["n"] > 2 and st["erst"] == "0px" and st["zweit"] == "1px" and st["pad"] >= 6, "Checkliste: Trennlinie und Abstand zwischen den Punkten", st)
        pg.set_viewport_size({"width": 390, "height": 900}); pg.wait_for_timeout(300)
        h = pg.evaluate("""() => { const p = [...document.querySelectorAll('#ph-checkliste .ck-punkt')].find(x => x.querySelector(':scope>label.check~small')); if (!p) return null;
            const k = p.querySelector('input[type=checkbox]').getBoundingClientRect(), z = p.querySelector(':scope>label.check~small').getBoundingClientRect(), l = p.querySelector('label').getBoundingClientRect();
            return { unter: z.top >= l.bottom - 1, einrueck: z.left - k.left }; }""")
        L.pruefe(h and h["unter"] and h["einrueck"] >= 20, "Handy: Norm-/TAB-Angabe eingerückt unter dem Text", h)
        pg.set_viewport_size({"width": 1300, "height": 950})
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
