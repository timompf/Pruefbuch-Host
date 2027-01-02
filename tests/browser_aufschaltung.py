"""Browsertest – Vorgang „Aufschaltung“ (29.12.2026): zur Feuerwehr mit ganzer Checkliste und TAB, zur NSL mit eigener Liste, Abschluss, Protokoll.
Aufruf: python tests/browser_aufschaltung.py   (BILDER=<Ordner> legt Bildschirmfotos ab)"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok

L = Lauf("Aufschaltung")
BILDER = os.environ.get("BILDER")
U = aufbauen(weitere=(
    {"id": "e1", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "EMA", "name": "EMA Halle", "anr": "E-1"}},
    {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-1", "titel": "Neubau", "datum": "2026-12-01", "status": "offen"}},
    {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "Inbetriebnahme", "ckab": True, "jahr": 2026, "tage": ["2026-12-02"], "datum": "2026-12-02", "i_unterlagen": {"u04": {"e": "OK"}}, "techniker": ["Ada Admin"],
                                                          "status": "laufend", "ck_ab_antrag": {"an": True}, "ck_w6": {"an": True, "wert": "HM 4711"}}},
    {"id": "p2", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Inbetriebnahme", "ckab": True, "jahr": 2025, "tage": ["2025-12-02"], "datum": "2025-12-02", "techniker": ["Ada Admin"], "status": "abgebrochen"}},
    {"id": "p3", "art": "pruefung", "basis": 0, "felder": {"anlage": "e1", "art": "Inbetriebnahme", "ckab": True, "jahr": 2026, "tage": ["2026-12-03"], "datum": "2026-12-03", "techniker": ["Ada Admin"], "status": "laufend",
                                                          "ck_d01": {"an": True}, "ck_f1": {"an": True, "frei": True, "text": "Eigener Punkt", "gruppe": "Abnahme"}}},
))


def bild(pg, name):
    if BILDER:
        pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def protokoll(pg, rid):
    return pg.evaluate("async id => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.einsatzHtml(s.hol(id)); }", rid)


def ibnprotokoll(pg, rid):
    return pg.evaluate("async id => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.ibnHtml(s.hol(id)); }", rid)


def KEINE(pg, pid):
    return pg.locator("#ph-checkliste, #ib-cklink, [data-punkt]").count() == 0 and pg.locator('a[href*="phase-%s/checkliste"]' % pid).count() == 0


def starten(pg, anlage):
    pg.goto(U.host + "/#/anlage/%s" % anlage); pg.click("#an-vorgang > summary"); pg.click('#an-vorgang [data-art="aufschaltung"]'); pg.wait_for_selector("dialog[open] #es-ziel")


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # --- Inbetriebnahme ohne Aufschaltung: keine Checkliste, frühere Haken bleiben erhalten
        pg.goto(U.host + "/#/auftrag/au1/phase-p1/checkliste"); pg.wait_for_selector("#ib-ckalt")
        L.pruefe(KEINE(pg, "p1") and "gespeichert" in pg.inner_text("#ib-ckalt"), "keine Checkliste in der Inbetriebnahme; Hinweis auf frühere Haken")
        L.pruefe("HM 4711" in ibnprotokoll(pg, "p1"), "frühere Haken ohne Aufschaltung: im Protokoll der Inbetriebnahme")
        L.pruefe("Abnahme und Aufschaltung" not in ibnprotokoll(pg, "p2"), "Inbetriebnahme ohne Haken: Protokoll ohne Checkliste")
        pg.goto(U.host + "/#/ibn/p3/kopf"); pg.wait_for_selector("#ph-abschnitte"); pg.click('#ph-abschnitte a[data-abschnitt="pruefpunkte"]'); warte(pg, "[...document.querySelectorAll('#pp-abschnitt option')].some(a => a.textContent.includes('Übergabe und Abnahme'))")
        q = hol(pg, "p3"); L.pruefe(q["ckab"] is False and q["i_doku"]["d01"]["e"] == "OK" and "Eigener Punkt" in q["bem"], "EMA: Punkte wieder in den Prüfpunkten, Haken übernommen", q)
        # --- Feuerwehr, laufende Inbetriebnahme im Auftrag
        starten(pg, "a1")
        L.pruefe(pg.locator("#es-ziel").is_visible() and pg.input_value("#es-ziel") == "" and "A-1" in pg.inner_text("#es-aufest"), "Dialog fragt das Ziel; Auftrag der laufenden Inbetriebnahme steht fest")
        bild(pg, "1-dialog")
        pg.click("dialog[open] button.primaer"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("dialog[open]").count() == 1 and "Feuerwehr oder NSL" in pg.inner_text("dialog[open]"), "ohne Ziel nicht anlegbar")
        pg.select_option("#es-ziel", "feuerwehr"); ok(pg); warte(pg, "location.hash.endsWith('/checkliste')"); pg.wait_for_selector("#ph-checkliste #ck-tab")
        e = next(x for x in liste(pg, "einsatz") if x["art"] == "aufschaltung"); eid = e["id"]
        L.pruefe(e["auftrag"] == "au1" and e["asZiel"] == "feuerwehr" and e["ck_w6"]["wert"] == "HM 4711", "Vorgang im selben Auftrag, Haken der Inbetriebnahme übernommen", e)
        leg = pg.locator("#ph-checkliste legend").all_inner_texts()
        L.pruefe(len(leg) == 8 and leg[1].startswith("Vorbereitung") and leg[-1] == "Am Termin: Abnahme und Aufschaltung", "ganze Checkliste „Abnahme & Aufschaltung“", leg)
        ist = pg.evaluate("[...document.querySelectorAll('#ph-checkliste [data-punkt]')].map(x => x.dataset.punkt)")
        soll = pg.evaluate("async () => { const f = await import('./js/fach.js'), s = await import('./js/speicher.js'); return f.ckStand({ ...s.hol('p1'), tab: 'hannover-stadt' }).flatMap(g => g.punkte.map(p => p.id)); }")
        L.pruefe(pg.input_value("#ck-tab") == "hannover-stadt" and ist == soll and pg.locator("#ph-checkliste .ck-tabname").count() > 5, "geltende TAB Hannover mit allen Punkten", [pg.input_value("#ck-tab"), len(ist), len(soll)])
        bild(pg, "2-feuerwehr")
        L.pruefe(pg.locator("#ph-checkliste [data-punkt] input[type=checkbox]:checked").count() == 3 and pg.locator('[data-punkt="u04"] input:checked').count() == 1, "in der Inbetriebnahme geprüfte Montage ist abgehakt, sonst nichts vorbelegt")
        # Checkliste nur an einer Stelle
        pg.goto(U.host + "/#/auftrag/au1/phase-p1/ueberblick"); pg.wait_for_selector("#ib-zusatz", state="attached")
        L.pruefe(KEINE(pg, "p1") and pg.locator("#ib-ckalt").count() == 0, "Inbetriebnahme ohne Checkliste und ohne Verweis"); bild(pg, "3-inbetriebnahme")
        pg.goto(U.host + "/#/auftrag/au1/phase-p1/unterlagen"); pg.wait_for_selector("#iinhalt .ibzeile"); L.pruefe(pg.locator("#iinhalt .ibzeile").count() == 2, "Unterlagen und Montage als Prüfpunkte"); bild(pg, "9-pruefpunkte")
        L.pruefe(pg.locator('#ph-abschnitte a[href*="phase-%s/checkliste"]' % eid).count() == 1 or pg.locator('#au-ablauf a[href*="phase-%s"]' % eid).count() > 0, "Checkliste steht im Auftrag unter „Aufschaltung“")
        h = ibnprotokoll(pg, "p1"); L.pruefe("Siehe Aufschaltungsprotokoll" in h and "HM 4711" not in h, "Protokoll der Inbetriebnahme verweist auf das Aufschaltungsprotokoll")
        # Abschluss
        pg.goto(U.host + "/#/auftrag/au1/phase-%s/bericht" % eid); pg.wait_for_selector("#es-aufschaltung"); bild(pg, "4-bericht")
        pg.click('[data-a="esAbschluss"]'); pg.wait_for_selector("#es-fehlt"); f = pg.inner_text("#es-fehlt")
        L.pruefe("Konzessionär" in f and "Datum der Aufschaltung" in f and "Durchgeführte Arbeiten" not in f, "fehlende Angaben genannt", f)
        for k, w in (("asKonz", "Muster Alarm GmbH"), ("asLeitstelle", "Leitstelle Musterstadt"), ("asDatum", "2026-01-15")):
            pg.fill("#es-" + k, w); pg.locator("#es-" + k).blur()
        pg.check('[data-f="us_papier_techniker"]'); pg.wait_for_timeout(300)
        pg.click('[data-a="esAbschluss"]'); pg.wait_for_selector("dialog[open]"); d = pg.inner_text("dialog[open]")
        L.pruefe("Punkten offen, davon" in d, "Rückfrage nennt offene Punkte, sperrt nicht", d); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_selector("iframe.protokoll")
        e = hol(pg, eid)
        L.pruefe(e["status"] == "abgeschlossen" and e["ckfest"] and e["cktab"]["id"] == "hannover-stadt", "abgeschlossen, Checkliste und TAB festgeschrieben")
        h = e["protokoll"]
        L.pruefe(all(x in h for x in ("Aufschaltungsprotokoll", "Muster Alarm GmbH", "15.01.2026", "Geltende TAB", "HM 4711")), "Protokoll mit Angaben, TAB und erledigten Punkten")
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#an-kennzahlen")
        L.pruefe("Feuerwehr (Muster Alarm GmbH) seit 15.01.2026" in pg.text_content("#haupt"), "Anlage zeigt den Stand der Aufschaltung")
        # --- NSL an der Einbruchmeldeanlage
        starten(pg, "e1")
        L.pruefe(pg.input_value("#es-ziel") == "nsl", "Einbruchmeldeanlage: NSL vorgewählt")
        pg.select_option("#f-art", "instandsetzung"); L.pruefe(not pg.locator("#es-ziel").is_visible(), "andere Art: keine Frage nach dem Ziel"); pg.select_option("#f-art", "aufschaltung")
        ok(pg); warte(pg, "location.hash.endsWith('/checkliste')"); pg.wait_for_selector('[data-punkt="nsl_vertrag"]')
        L.pruefe(pg.locator("#ck-tab").count() == 0 and "P-TAB" not in pg.inner_text("#ph-checkliste") and pg.locator('[data-punkt="nsl_sabotage"]').count() == 1, "NSL: eigene Liste ohne TAB"); bild(pg, "5-nsl")
        pg.click('[data-punkt="nsl_vertrag"] input'); warte(pg, "document.querySelector('#ck-zahl').textContent.startsWith('1 von')")
        # Übertragene Meldungen selbst festlegen (31.12.2026)
        mel = lambda: [x.strip() for x in pg.locator("#ck-meldungen .ck-punkt label").all_inner_texts()]
        L.pruefe(mel() == ["Alarm", "Störung", "Sabotage", "Überfall", "Scharf/Unscharf"], "Meldungen der Einbruchmeldeanlage vorgegeben", mel())
        pg.click('#ck-meldungen [data-punkt="nsl_ueberfall"] [data-a="ckMeldungWeg"]'); warte(pg, "!document.querySelector('[data-punkt=nsl_ueberfall]')"); L.gut("offene Meldung ohne Rückfrage entfernt")
        pg.click('[data-a="ckMeldungNeu"]'); pg.wait_for_selector("dialog[open]"); L.pruefe("Überfall" in pg.inner_text("dialog[open]") and pg.locator('dialog[open] input[value="Alarm"]').count() == 0, "Auswahl nennt nur fehlende Meldungen"); bild(pg, "10-meldungen-dialog")
        pg.check('dialog[open] input[value="Akkustörung"]'); pg.fill("#ckm-eigene", "Wasser im Keller\nAlarm\n Kühlraum zu warm "); ok(pg); warte(pg, "document.querySelectorAll('#ck-meldungen .ck-punkt').length === 7")
        L.pruefe(mel() == ["Alarm", "Störung", "Sabotage", "Scharf/Unscharf", "Akkustörung", "Wasser im Keller", "Kühlraum zu warm"] and pg.locator("#ck-meldungen input:checked").count() == 0, "eigene Meldungen ergänzt, offen, Vorhandenes nicht doppelt", mel())
        pg.locator("#ck-meldungen .ck-punkt", has_text="Wasser im Keller").locator("input").click(); warte(pg, "document.querySelectorAll('#ck-meldungen input:checked').length === 1"); bild(pg, "11-meldungen")
        pg.locator("#ck-meldungen .ck-punkt", has_text="Wasser im Keller").locator('[data-a="ckMeldungWeg"]').click(); pg.wait_for_selector("dialog[open]"); L.gut("geprüfte Meldung: Rückfrage vor dem Entfernen"); pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe("Übertragene Meldungen" not in pg.locator("#ck-neu-gruppe").inner_text(), "„＋ Punkt“ bietet die Gruppe nicht an")
        n0 = next(x for x in liste(pg, "einsatz") if x["anlage"] == "e1")["id"]; h = protokoll(pg, n0)
        L.pruefe("bei der NSL angekommen" in h and "Wasser im Keller" in h and "Kühlraum" not in h, "Protokoll nennt die angekommene Meldung")
        g = pg.evaluate("async () => { const f = await import('./js/einsatz.js'), F = await import('./js/fach.js'), s = await import('./js/speicher.js'); const i = f.einsatzGeplant('e1', 'aufschaltung', ''); return F.ckStand(s.hol(i)).find(g => g.gruppe === 'Übertragene Meldungen').punkte.map(p => p.text + (p.an ? '+' : '')); }")
        L.pruefe(sorted(g) == sorted(["Alarm", "Störung", "Sabotage", "Scharf/Unscharf", "Akkustörung", "Wasser im Keller", "Kühlraum zu warm"]), "nächste Aufschaltung der Anlage: dieselben Meldungen, offen", g)
        pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300); pg.locator("#ck-meldungen").scroll_into_view_if_needed(); bild(pg, "12-meldungen-handy")
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: Meldungen laufen nicht über"); pg.set_viewport_size({"width": 1300, "height": 900}); pg.wait_for_timeout(300)
        # Wechsel des Ziels fragt nach
        pg.click('[data-a="asZiel"][data-ziel="feuerwehr"]'); pg.wait_for_selector("dialog[open]"); ok(pg); pg.wait_for_selector("#ck-tab")
        L.pruefe(pg.locator('[data-punkt="g07"]').count() == 1 and pg.locator('[data-punkt="nsl_vertrag"]').count() == 0, "Wechsel zur Feuerwehr nach Rückfrage: ganze Liste, auch ohne BMA")
        n = n0; L.pruefe(pg.locator("text=Wasser im Keller").count() == 0, "zur Feuerwehr: keine Meldungen der NSL")
        speichere(pg, "einsatz", n, {"asZiel": "nsl", "asNsl": "NSL Muster"}); pg.wait_for_selector('[data-punkt="nsl_vertrag"] input:checked')
        h = protokoll(pg, n); L.pruefe("NSL Muster" in h and "Geltende TAB" not in h and "Vertrag über die Aufschaltung" in h, "NSL-Protokoll ohne TAB")
        # --- im Büro geplanter Schritt: Ziel im Schritt wählen
        eg = pg.evaluate("async () => (await import('./js/einsatz.js')).einsatzGeplant('a1', 'aufschaltung', 'au1')")
        L.pruefe(hol(pg, eg).get("asZiel") == "feuerwehr" and hol(pg, eg).get("asKonz") == "Muster Alarm GmbH", "weitere Aufschaltung: Ziel und Konzessionär vorbelegt")
        speichere(pg, "einsatz", eg, {"asZiel": ""}); pg.goto(U.host + "/#/auftrag/au1/phase-%s/checkliste" % eg); pg.wait_for_selector("#ph-checkliste .as-ziel")
        L.pruefe(pg.locator("[data-punkt]").count() == 0, "ohne Ziel zuerst die Wahl"); bild(pg, "6-wahl")
        pg.click('[data-a="asZiel"][data-ziel="nsl"]'); pg.wait_for_selector('[data-punkt="nsl_vertrag"]')
        # Vorgänge
        pg.goto(U.host + "/#/vorgaenge/aufschaltung"); pg.wait_for_selector(".k-einsatz")
        t = pg.inner_text("#haupt"); L.pruefe("Aufschaltung Feuerwehr" in t and "Aufschaltung NSL" in t and pg.locator('[data-a="vgNeu"][data-art="aufschaltung"]').count() == 1, "Vorgänge: Reiter „Aufschaltung“ mit Ziel und Startknopf"); bild(pg, "7-vorgaenge")
        # Handy
        pg.set_viewport_size({"width": 390, "height": 844}); pg.goto(U.host + "/#/auftrag/au1/phase-%s/checkliste" % eg); pg.wait_for_selector("#ph-checkliste .as-ziel"); pg.wait_for_timeout(400)
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and all(x["height"] >= 43.5 for x in [k.bounding_box() for k in pg.locator(".as-ziel .b").all()]), "Handy: nichts läuft über, Schalter 44 px hoch"); bild(pg, "8-handy")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
