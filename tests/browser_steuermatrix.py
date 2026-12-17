"""Browsertest Lastenheft 16.12.2026 (3.3 B3, Task 3.2): Steuermatrix aus Zuordnungen – im Vorgang „＋ Zuordnung“ mit zwei Steuerungen,
Meldegruppe und Bereich als getrennte Felder, 2-Melder; Matrix zeigt „2M“; Simulation erst ab zwei Meldern; nach dem Abschluss an der Anlage nur
Ansicht und Simulation; Dokument „Steuermatrix“ mit „Auslösung durch“; alte Klick-Matrix grau „aus alter Matrix“ mit „übernehmen“.
Aufruf: python tests/browser_steuermatrix.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, ok, ibn_starten, ibn_zu, technik_frei, sync_playwright, ruhe
from ibn_helfer import reiter as reiter_klicken

L = Lauf("Steuermatrix")
S1 = {"id": "s1", "gruppe": "Sirenen OG", "art": "Sirene/Akustik", "anz": 2}
S2 = {"id": "s2", "gruppe": "Blitzleuchte", "art": "Blitzleuchte", "anz": 1}
MG = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 3}]},
      {"id": "g5", "mg": 5, "typ": "auto", "art": "ORM", "text": "Lager", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}]}]
A2 = {"objekt": "o1", "typ": "BMA", "name": "BMZ Alt", "anr": "4720", "hersteller": "Hekatron", "modell": "Integral", "gruppen": MG, "steuer": [S1, {**S2, "bed": {"art": "und", "verz": 30}}],
      "matrix": {"s1": [1, 5], "s2": [5]}}
U = aufbauen(anlage={"steuer": [S1, S2], "gruppen": MG}, weitere=[{"id": "a2", "art": "anlage", "basis": 0, "felder": A2}])
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        ibn_zu(pg, "anlage"); reiter_klicken(pg, '#ia-reiter [data-r="steuermatrix"]'); pg.wait_for_selector("#sm-ansicht")
        pg.click('[data-a="smNeu"]'); pg.wait_for_selector("dialog[open] #sm-steuer")
        for sid in ("s1", "s2"): pg.check('dialog[open] [data-sm-st="%s"]' % sid)
        pg.select_option("dialog[open] #sm-art", "mg")
        pg.click('dialog[open] [data-a="smMgPlus"]'); pg.fill("dialog[open] .sm-mg >> nth=-1", "5")
        pg.click('dialog[open] [data-a="smBerPlus"]'); pg.fill("dialog[open] .sm-von >> nth=-1", "101"); pg.fill("dialog[open] .sm-bis >> nth=-1", "115")
        L.pruefe(pg.locator("dialog[open] .sm-mg").count() == 1 and pg.locator("dialog[open] .sm-von").count() == 1 and pg.get_attribute("dialog[open] .sm-mg", "inputmode") == "numeric",
                 "Meldegruppe und Bereich als getrennte Felder (kein Komma-Feld)")
        pg.fill("dialog[open] .sm-von >> nth=-1", "101"); pg.dispatch_event("dialog[open] .sm-von >> nth=-1", "input")
        L.pruefe("unbekannt" in (pg.get_attribute("dialog[open] .sm-von >> nth=-1", "class") or ""), "unbekannte Meldegruppe am Feld markiert")
        pg.check('dialog[open] input[name="sm-bed"][value="2m"]'); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); ruhe(pg)
        Z = {k: v for k, v in hol(pg, pid).items() if k.startswith("el_sm_") and v}
        z = list(Z.values())[0] if Z else {}
        L.pruefe(len(Z) == 1 and sorted(z.get("steuer", [])) == ["s1", "s2"] and z.get("mg") == [5] and z.get("bereiche") == [{"von": 101, "bis": 115}] and z.get("bedingung") == "2m" and z.get("art") == "mg",
                 "Zuordnung im Entwurf el_sm_<id> gespeichert", Z)
        L.pruefe("MG 5, 101–115 (2M)" in pg.inner_text("#sm-ansicht"), "Liste: „ausgelöst durch MG 5, 101–115 (2M)“", pg.inner_text("#sm-ansicht")[:400])
        # Matrix
        pg.click('[data-a="smSicht"][data-v="matrix"]'); pg.wait_for_selector("#sm-matrix")
        zelle = lambda s, k: pg.inner_text('#sm-matrix [data-s="%s"][data-k="%s"]' % (s, k)).strip()
        L.pruefe(all(zelle(s, k) == "2M" for s in ("s1", "s2") for k in ("mg:5", "mg:101", "mg:115")) and zelle("s1", "mg:1") == "", "Matrix: „2M“ in beiden Zeilen unter 5 und 101–115")
        L.pruefe(pg.locator("#sm-matrix thead th.fuenf").count() >= 1, "Trennlinien in 5er-Schritten")
        pg.click('#sm-matrix [data-s="s1"][data-k="mg:5"]'); pg.wait_for_selector("dialog[open] #sm-steuer")
        L.pruefe(pg.input_value("dialog[open] .sm-mg >> nth=0") == "5", "Klick auf die Zelle öffnet die Zuordnung"); pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")
        # Simulation
        pg.select_option("#sm-sim [data-c='smSimMg']", "5"); pg.fill("#sm-sim [data-c='smSimN']", "1"); pg.dispatch_event("#sm-sim [data-c='smSimN']", "change"); ruhe(pg)
        L.pruefe(pg.locator("#sm-matrix tr.sim-an").count() == 0, "Simulation: MG 5 mit einem Melder → nichts")
        pg.fill("#sm-sim [data-c='smSimN']", "2"); pg.dispatch_event("#sm-sim [data-c='smSimN']", "change"); ruhe(pg)
        L.pruefe(pg.locator("#sm-matrix tr.sim-an").count() == 2, "Simulation: zwei Melder → beide hervorgehoben", pg.inner_text("#sm-simerg"))
        # Abschluss → an der Anlage nur Ansicht und Simulation
        ibn_zu(pg, "abschluss"); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
        pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "document.querySelector('#ib-protokoll, iframe.protokoll')")
        a = hol(pg, "a1"); SM = {k: v for k, v in a.items() if k.startswith("sm_") and v}
        L.pruefe(len(SM) == 1 and list(SM.values())[0].get("bedingung") == "2m", "Abschluss übernimmt die Zuordnung als sm_<id> an die Anlage", SM)
        pg.goto(U.host + "/#/anlage/a1/technik/steuermatrix"); pg.wait_for_selector("#sm-ansicht")
        pg.click('[data-a="smSicht"][data-v="liste"]'); pg.wait_for_selector("#sm-liste")
        L.pruefe(pg.locator('[data-a="smNeu"]').count() == 0 and pg.locator("#sm-sim").count() == 1 and "MG 5, 101–115 (2M)" in pg.inner_text("#sm-ansicht"), "Anlage: nur Ansicht und Simulation")
        # Dokument Steuermatrix
        doc = pg.evaluate("async () => { const D = await import('./js/dokument.js'), S = await import('./js/speicher.js'); return D.dokumentAusDaten('steuermatrix', S.hol('a1'), {}, null, {}); }")
        tab = [x for x in doc["bloecke"] if x["art"] == "tabelle"][0]
        L.pruefe("Auslösung durch" in tab["kopf"] and sum(1 for z in tab["zeilen"] if "MG 5, 101–115 (2M)" in z) == 2, "Dokument Steuermatrix: beide Zeilen mit „Auslösung durch“", tab)
        # alte Klick-Matrix: grau „aus alter Matrix“, „übernehmen“ legt sm_* an
        technik_frei(pg, "a2"); pg.goto(U.host + "/#/anlage/a2/technik/steuermatrix"); pg.wait_for_selector("#sm-ansicht")
        L.pruefe(pg.locator("#sm-ansicht .sm-alt").count() >= 1 and "aus alter Matrix" in pg.inner_text("#sm-ansicht"), "alte Zuordnungen grau „aus alter Matrix“")
        pg.click('[data-a="smAltUebernehmen"]'); ruhe(pg)
        SM = {k: v for k, v in hol(pg, "a2").items() if k.startswith("sm_") and v}
        L.pruefe(len(SM) == 3 and all(not v.get("alt") for v in SM.values()) and any("UND" in (v.get("bem") or "") for v in SM.values()), "„übernehmen“ legt je Zelle eine Zuordnung an (UND als Bemerkung)", SM)
        L.pruefe(pg.locator("#sm-ansicht .sm-alt").count() == 0, "danach keine grauen Zuordnungen mehr")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
