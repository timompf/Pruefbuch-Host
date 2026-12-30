"""Browsertest 1.8.0 – „＋ Neu“ in jeder Auswahl (Spec A5): aus dem Suchfenster einen Kunden, ein Objekt oder eine Anlage neu anlegen,
die Eingaben des ursprünglichen Dialogs bleiben erhalten, Abbrechen ändert nichts, ohne Schreibrecht kein „＋ Neu“; Lieferung: Position und
Lieferschein neu. Aufruf: python tests/browser_neu_anlegen.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok
from sicherheit_test import req, PW

L = Lauf("＋ Neu 1.8.0")
U = aufbauen(weitere=({"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-1", "titel": "Erweiterung", "datum": "2026-12-09", "status": "offen",
                                                                            "positionen": [{"pid": "p1", "anz": "10", "einheit": "Stk", "artikel": "Rauchmelder"}]}},
                      {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "errichtung", "titel": "Montage", "datum": "2026-12-10", "status": "offen"}}))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("async () => { const m = await import('./js/anlage.js'); window._ad = m.auftragDialog(null, 'a1'); }")
        pg.wait_for_selector("dialog[open] #f-nummer")
        pg.fill("dialog[open] #f-nummer", "A-77"); pg.fill("dialog[open] #f-titel", "Umbau Lager")
        pg.click('dialog[open] .suchwahl[data-art="kunde"] [data-a="swWahl"]'); pg.wait_for_selector("dialog[open] #sw-suche")
        pg.fill("dialog[open] #sw-suche", "Neubau GmbH"); pg.wait_for_timeout(200)
        neu = pg.locator("dialog[open] .sw-neu")
        L.pruefe(neu.count() == 1 and "Neubau GmbH" in neu.inner_text(), "Suchfenster bietet „＋ Neu: ‚Neubau GmbH‘ anlegen“", neu.all_inner_texts())
        neu.click(); pg.wait_for_selector("dialog[open] #nd-name")
        L.pruefe(pg.input_value("dialog[open] #nd-name") == "Neubau GmbH", "Kundendialog mit Suchtext im Namen")
        pg.locator("dialog[open]").last.locator("footer [data-zu]").click(); pg.wait_for_timeout(300)
        L.pruefe(pg.input_value("dialog[open] #f-titel") == "Umbau Lager" and not [k for k in liste(pg, "kunde") if k.get("name") == "Neubau GmbH"], "Abbrechen: äußerer Dialog unverändert, nichts angelegt")
        pg.click('dialog[open] .suchwahl[data-art="kunde"] [data-a="swWahl"]'); pg.wait_for_selector("dialog[open] #sw-suche")
        pg.fill("dialog[open] #sw-suche", "Neubau GmbH"); pg.wait_for_timeout(200); pg.click("dialog[open] .sw-neu"); pg.wait_for_selector("dialog[open] #nd-name")
        pg.fill("dialog[open] #nd-nr", "5001"); pg.fill("dialog[open] #nd-strasse", "Neuweg 1"); pg.fill("dialog[open] #nd-plz", "30159"); pg.fill("dialog[open] #nd-ort", "Hannover")
        ok(pg); pg.wait_for_timeout(400)
        k = [k for k in liste(pg, "kunde") if k.get("name") == "Neubau GmbH"]
        L.pruefe(k and pg.input_value("dialog[open] #f-titel") == "Umbau Lager" and pg.input_value("dialog[open] #au-kunde") == k[0]["id"], "nach dem Anlegen: Titel unverändert, neuer Kunde gewählt",
                 [pg.input_value("dialog[open] #f-titel"), pg.input_value("dialog[open] #au-kunde")])
        pg.locator("dialog[open]").last.locator("footer [data-zu]").click(); pg.wait_for_timeout(300)
        # Objekt aus einem Kunden neu: Verbindung als Betreiber
        pg.evaluate("async () => { const m = await import('./js/suchwahl.js'); window._w = m.waehle('objekt', { kunde: 'k1' }); }"); pg.wait_for_selector("dialog[open] #sw-suche")
        pg.fill("dialog[open] #sw-suche", "Lagerhalle Nord"); pg.wait_for_timeout(200); pg.click("dialog[open] .sw-neu"); pg.wait_for_selector("dialog[open] #nd-name")
        pg.fill("dialog[open] #nd-strasse", "Nordring 2"); pg.fill("dialog[open] #nd-plz", "30163"); pg.fill("dialog[open] #nd-ort", "Hannover"); ok(pg); pg.wait_for_timeout(400)
        o = [o for o in liste(pg, "objekt") if o.get("name") == "Lagerhalle Nord"]
        L.pruefe(o and o[0].get("kr_k1", {}).get("rolle") == "Betreiber" and pg.evaluate("window._w") is not None, "neues Objekt aus der Auswahl mit Kundenfilter ist mit dem Kunden verbunden (Betreiber)", o)
        # Anlage neu aus der Auswahl
        pg.evaluate("async () => { const m = await import('./js/suchwahl.js'); window._w2 = m.waehle('anlage', { kunde: 'k1' }); }"); pg.wait_for_selector("dialog[open] #sw-suche")
        pg.fill("dialog[open] #sw-suche", "RWA Treppenhaus"); pg.wait_for_timeout(200); pg.click("dialog[open] .sw-neu"); pg.wait_for_selector("dialog[open] #nd-bez")
        L.pruefe(pg.input_value("dialog[open] #nd-bez") == "RWA Treppenhaus", "Anlagendialog mit Suchtext als Bezeichnung")
        pg.evaluate("async () => { const m = await import('./js/suchwahl.js'); m.setze(document.querySelector('dialog[open] #nd-objekt').closest('.suchwahl'), 'o1'); }")
        pg.select_option("dialog[open] #nd-vertrag", index=1); pg.select_option('dialog[open] [data-plan="iv"]', value="12"); ok(pg); pg.wait_for_timeout(400)
        a = [a for a in liste(pg, "anlage") if a.get("bez") == "RWA Treppenhaus"]
        L.pruefe(a and a[0].get("objekt") == "o1" and a[0].get("kunde") == "k1", "neue Anlage: Objekt und Vertragskunde (Kundenfilter) gesetzt", a)
        # Lieferung: Position und Lieferschein neu
        pg.goto(U.host + "/#/auftrag/au1/material"); pg.wait_for_selector("#au-material")   # 16.12.2026 (1.0b): Reiter Material des Auftrags
        pg.click('#au-material [data-a="buLieferung"]'); pg.wait_for_selector("dialog[open] #bl-pid")
        L.pruefe(pg.locator('dialog[open] [data-a="blPosNeu"]').count() == 1 and pg.locator('dialog[open] [data-a="blLsNeu"]').count() == 1, "Lieferung: „＋ Neu“ für Position und Lieferschein")
        pg.click('dialog[open] [data-a="blPosNeu"]'); pg.wait_for_selector("dialog[open] #np-artikel")
        pg.fill("dialog[open] #np-artikel", "Handmelder"); pg.fill("dialog[open] #np-anz", "4"); ok(pg); pg.wait_for_timeout(300)
        L.pruefe("Handmelder" in pg.locator("dialog[open] #bl-pid option:checked").inner_text() and any(x["artikel"] == "Handmelder" for x in hol(pg, "au1")["positionen"]), "neue Position im Auftrag und gewählt")
        pg.click('dialog[open] [data-a="blLsNeu"]'); pg.wait_for_selector("dialog[open] #ls-nummer")
        pg.fill("dialog[open] #ls-nummer", "LS-900"); ok(pg); pg.wait_for_timeout(500)
        L.pruefe("LS-900" in pg.locator("dialog[open] #bl-lieferschein option:checked").inner_text(), "neuer Lieferschein gewählt")
        pg.fill("dialog[open] #bl-menge", "4"); ok(pg); pg.wait_for_timeout(400)
        bu = [x for x in liste(pg, "buchung") if x.get("typ") == "lieferung" and x.get("lieferschein")]
        L.pruefe(bu and bu[0].get("menge") == 4, "Lieferung mit neuer Position und neuem Lieferschein gespeichert", bu)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        # 1.9.0 (B11): „＋ Neuer Termin“ im Aufgabendialog – Phase vorbelegt, Aufgabendialog behält seine Eingaben
        pg.goto(U.host + "/#/auftrag/au1/phase-e1/aufgaben"); pg.wait_for_selector("#ph-aufgaben")
        pg.click('[data-a="agNeu"]'); pg.wait_for_selector("dialog[open] #ag-titel"); pg.fill("dialog[open] #ag-titel", "Abnahme vorbereiten")
        pg.click('dialog[open] [data-a="agTerminNeu"]'); pg.wait_for_selector("dialog[open] #te-0-art")
        L.pruefe(pg.locator("dialog[open]").last.locator("#te-0-vorgang").input_value() == "e1", "neuer Termin: Phase vorbelegt")
        d = pg.locator("dialog[open]").last; d.locator("#te-0-art").select_option("Begehung"); d.locator("#te-datum").fill("2026-12-20"); d.locator('button[value="ok"]').click()
        warte(pg, "document.querySelectorAll('dialog[open]').length === 1")
        tid = pg.input_value("dialog[open] #ag-termin"); t = hol(pg, tid) if tid else None
        L.pruefe(t and t["art"] == "Begehung" and t["vorgang"] == "e1" and t["auftrag"] == "au1" and pg.input_value("dialog[open] #ag-titel") == "Abnahme vorbereiten", "Termin angelegt und gewählt, Titel der Aufgabe bleibt", t)
        ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        ag = [x for x in liste(pg, "aufgabe") if x.get("titel") == "Abnahme vorbereiten"]
        L.pruefe(len(ag) == 1 and ag[0]["termin"] == tid, "Aufgabe mit dem neuen Termin", ag)
        # „＋ Neuer Auftrag“ im Einsatzdialog
        pg.evaluate("async () => { const m = await import('./js/einsatz.js'); window._en = m.einsatzNeu('a1'); }"); pg.wait_for_selector("dialog[open] #es-auftrag")
        pg.fill("dialog[open] #f-titel", "Störung Halle"); pg.click('dialog[open] [data-a="auNeuInWahl"]'); pg.wait_for_selector("dialog[open] #f-nummer")
        d = pg.locator("dialog[open]").last; d.locator("#f-nummer").fill("A-500"); d.locator("#f-titel").fill("Neuer Auftrag aus Einsatz"); d.locator('button[value="ok"]').last.click(); pg.wait_for_timeout(300); d.locator('button[value="ok"]').last.click()   # zweiter Klick: Rückfrage „Kein Techniker eingetragen“
        warte(pg, "document.querySelectorAll('dialog[open]').length === 1")
        aid = pg.input_value("dialog[open] #es-auftrag"); au = hol(pg, aid) if aid else None
        L.pruefe(au and au["nummer"] == "A-500" and pg.input_value("dialog[open] #f-titel") == "Störung Halle", "Auftrag angelegt und gewählt, Einsatzdialog behält Titel", au)
        pg.keyboard.press("Escape")
        b.close()
    # Benutzer ohne Schreibrecht (Rolle „Benutzer“): kein „＋ Neu“
    req(U.host, "/api/benutzer", {"login": "ben", "name": "Ben Nutzer", "rolle": "Benutzer", "passwort": "start12345"}, U.A)
    with sync_playwright() as p:
        bb = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = bb.new_page(viewport={"width": 1300, "height": 950})
        pg.goto(U.host); pg.fill("#f-login", "ben"); pg.fill("#f-passwort", "start12345"); pg.click("#anm button.primaer"); pg.wait_for_timeout(1500)
        if pg.locator("#f-neu").count():
            pg.fill("#f-alt", "start12345") if pg.locator("#f-alt").count() else None; pg.fill("#f-neu", "bengeheim12"); pg.fill("#f-neu2", "bengeheim12") if pg.locator("#f-neu2").count() else None; pg.locator("button.primaer").first.click()
        pg.wait_for_selector("#haupt")
        pg.evaluate("async () => { const m = await import('./js/suchwahl.js'); m.waehle('kunde'); }"); pg.wait_for_selector("dialog[open] #sw-suche")
        pg.fill("dialog[open] #sw-suche", "xyz"); pg.wait_for_timeout(200)
        L.pruefe(pg.locator("dialog[open] .sw-neu").count() == 0, "ohne Schreibrecht kein „＋ Neu“")
        bb.close()
finally:
    U.ende()
L.ende()
