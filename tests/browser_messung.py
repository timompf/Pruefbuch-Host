"""Browsertest 1.7.0 (D2): Messpunkte in der Liste und auf dem Plan (gleiche Nummer), Sprung Zeile ↔ Marker, Gruppierung, Bewertung mit
Überschreiben, Mangel beim Abschluss, STIPA-Mittelwert. Aufruf: python tests/browser_messung.py"""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, ibn_starten, sync_playwright, expect, HIER, ibn_zu, vorgang_offen

L = Lauf("Messung")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1/plaene"); pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", "Grundriss"); pg.set_input_files("dialog[open] #pl-datei", os.path.join(HIER, "beispieldaten", "plan_bild.png")); ok(pg)
        pg.wait_for_selector("[data-plan]")
        # Marker-Messwerte ohne laufende IBN werden beim Start in die Messliste übernommen (Liste 15.12.2026, P1.7)
        plan = liste(pg, "plan")[0]["id"]; basis = {"plan": plan, "anlage": "a1", "seite": 1, "ebene": "messpunkt", "art": "messpunkt", "mart": "schall", "x": 0.2, "y": 0.5}
        speichere(pg, "marker", None, {**basis, "nr": "7", "ort": "Treppenhaus", "ruhe": "45", "alarm": "72", "schlaf": False})
        speichere(pg, "marker", None, {**basis, "nr": "8", "x": 0.3})   # ohne Werte: wird nicht übernommen
        pg.goto(U.host + "/#/anlage/a1")
        for _ in range(100):
            if pg.evaluate("async () => !!(await import('./js/speicher.js')).hol('a1')"): break
            pg.wait_for_timeout(100)
        pg.evaluate("async () => { (await import('./js/ibn.js')).ibnStarten('a1'); }"); pg.wait_for_selector("dialog[open]"); ok(pg)
        pg.wait_for_selector("dialog[open]:has-text('Messpunkte mit Werten von den Plänen')")
        L.pruefe("1 Messpunkte mit Werten von den Plänen in die Messliste übernehmen?" in pg.inner_text("dialog[open]"), "Startdialog fragt nach den Marker-Messwerten", pg.inner_text("dialog[open]"))
        pg.locator("dialog[open] button[value=ok]").last.click(); pid = vorgang_offen(pg)
        mp7 = [m for m in liste(pg, "messpunkt") if m.get("pruefung") == pid]
        L.pruefe(len(mp7) == 1 and mp7[0]["nr"] == "7" and mp7[0]["alarm"] == "72" and mp7[0]["ruhe"] == "45" and mp7[0]["ort"] == "Treppenhaus" and mp7[0]["art"] == "schall", "Messpunkt 7 mit Werten in der Messliste", mp7)
        m7 = [m for m in liste(pg, "marker") if m.get("nr") == "7"][0]
        L.pruefe(m7.get("pruefung") == pid and not [m for m in liste(pg, "marker") if m.get("nr") == "8" and m.get("pruefung")], "Marker 7 hat die Prüfung, Marker 8 ohne Werte nicht")
        pg.evaluate("async id => { (await import('./js/speicher.js')).loesche(id); }", mp7[0]["id"]); pg.evaluate("async id => { (await import('./js/speicher.js')).loesche(id); }", m7["id"])   # Aufräumen: der Rest des Tests zählt Gruppen und Marker
        ibn_zu(pg, "schallmessung"); pg.wait_for_selector('[data-a="mpNeu"]')
        def mp(nr, ort, bereich, ruhe, alarm, schlaf=False):
            pg.click('[data-a="mpNeu"]'); pg.fill("dialog[open] #mp-nr", str(nr)); pg.fill("dialog[open] #mp-ort", ort); pg.fill("dialog[open] #mp-bereich", bereich)
            if schlaf: pg.check("dialog[open] #mp-schlaf")
            pg.fill("dialog[open] #mp-ruhe", str(ruhe)); pg.fill("dialog[open] #mp-alarm", str(alarm)); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        mp(1, "Flur EG", "AB 1", 48, 72); mp(2, "Zimmer 3", "AB 2", 40, 70, schlaf=True); mp(3, "Halle", "AB 1", 58, 66)
        L.pruefe("bestanden" in pg.locator("#mp-1").inner_text(), "Punkt 1 bestanden")
        L.pruefe("nicht bestanden" in pg.locator("#mp-2").inner_text() and "nicht bestanden" in pg.locator("#mp-3").inner_text(), "Schlafraum 70 und Abstand < 10 nicht bestanden")
        pg.check('[data-c="mpGruppe"]'); expect(pg.locator(".inhalt h3:not(#ib-schallpunkte h3)")).to_have_count(2); L.gut("Liste nach Alarmierungsbereich gruppiert"); pg.uncheck('[data-c="mpGruppe"]')
        pg.click('[data-a="mpBearb"][data-id="%s"]' % [m for m in liste(pg, "messpunkt") if m["nr"] == "3"][0]["id"]); pg.check("dialog[open] #mp-ueberschrieben"); ok(pg)
        expect(pg.locator("dialog[open]")).to_contain_text("Bemerkung"); L.gut("Überschreiben verlangt eine Bemerkung")
        pg.fill("dialog[open] #mp-bem", "Maschinenlärm nur tagsüber, nachts Halle leer"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe("überschrieben" in pg.locator("#mp-3").inner_text(), "Bewertung mit Bemerkung überschrieben")
        # auf dem Plan setzen (gleiche Nummer)
        pg.click('#mp-1 [data-a="mpPlan"]'); warte(pg, "location.hash.startsWith('#/plan/')"); pg.wait_for_selector("#pl-svg")
        L.pruefe(pg.is_checked("#pl-setzen") and pg.input_value("#pl-ebene") == "messpunkt", "Plan öffnet im Setzen-Modus mit Ebene Messpunkte")
        warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0"); bx = pg.locator("#pl-svg").bounding_box()
        pg.mouse.click(bx["x"] + bx["width"] * 0.4, bx["y"] + bx["height"] * 0.3); pg.wait_for_selector("#pl-svg .ebene-messpunkt")
        L.pruefe(pg.locator("dialog[open]").count() == 0, "Messpunkt aus der Messliste wird ohne weitere Rückfrage gesetzt (Liste 12.12.2026)")
        mk = [m for m in liste(pg, "marker") if m["ebene"] == "messpunkt" and m["nr"] == "1"][0]
        L.pruefe(mk["nr"] == "1" and mk.get("pruefung") == pid, "Marker mit gleicher Nummer und Bezug zur IBN", mk)
        pg.uncheck("#pl-setzen"); pg.locator('[data-marker="%s"]' % mk["id"]).click(); pg.wait_for_selector("dialog[open]")
        pg.click('dialog[open] button[value="liste"]'); warte(pg, "location.hash.includes('/schallmessung')"); pg.wait_for_selector("#mp-1.markiert"); L.gut("Klick auf den Marker springt zur Zeile")
        pg.click('#mp-1 [data-a="mpPlan"]'); pg.wait_for_selector("#plan-popup"); pg.click('#plan-popup [data-pp="editor"]'); warte(pg, "location.hash.startsWith('#/plan/')")   # seit der Liste vom 13.12.2026 zuerst als Popup
        expect(pg.locator('[data-marker="%s"].hervor' % mk["id"])).to_have_count(1); L.gut("Klick auf die Zeile springt zum Marker")
        # STIPA
        pg.goto(U.host + "/#/ibn/%s/schallmessung" % pid); pg.check('input[name=msart][value=stipa]')
        for nr, sti in ((1, "0,52"), (2, "0,48")):
            pg.click('[data-a="mpNeu"]'); pg.fill("dialog[open] #mp-nr", str(nr)); pg.fill("dialog[open] #mp-sti", sti); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe("nicht bestanden" in pg.locator("#mp-stipa").inner_text() and "0,5" in pg.locator("#mp-stipa").inner_text(), "STIPA-Mittel über die gesamte Messung (genau 0,50 nicht bestanden)", pg.locator("#mp-stipa").inner_text())
        # Abschluss: Mangel für Punkt 2
        n0 = len(liste(pg, "mangel"))
        pg.goto(U.host + "/#/ibn/%s/abschluss" % pid); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
        pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "document.querySelector('iframe.protokoll, #ib-protokoll')")
        M = [m for m in liste(pg, "mangel")][n0:]
        L.pruefe(any("Messpunkt 2" in m["text"] for m in M) and not any("Messpunkt 3" in m["text"] for m in M), "Mangel nur für den nicht bestandenen, nicht überschriebenen Punkt", [m["text"] for m in M])
        # 16.12.2026 (2.6, E1): das Protokoll ist das Dokument „Inbetriebnahmeprotokoll“
        did = pg.evaluate("async pid => (await import('./js/ibn.js')).ibnProtokollAnlegen(pid)", pid); prot = str(hol(pg, did).get("bloecke"))
        L.pruefe("Schall" in prot and "STIPA" in prot, "Protokoll enthält Schall- und STIPA-Messung", prot[:400])
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
