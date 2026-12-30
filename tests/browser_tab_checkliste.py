"""Browsertest – geltende TAB in den Checklisten, Checkliste „Abnahme & Aufschaltung“ der IBN (Spec 2026-12-11, A1–A4).
Aufruf: python tests/browser_tab_checkliste.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import eigene_liste, Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten

L = Lauf("TAB-Checklisten")
U = aufbauen(weitere=(
    {"id": "o2", "art": "objekt", "basis": 0, "felder": {"name": "Lager Wennigsen", "kunde": "k1", "strasse": "Hauptstr. 9", "plz": "30974", "ort": "Wennigsen (Deister)"}},
    {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o2", "typ": "BMA", "name": "BMZ Lager", "anr": "4712", "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "melder": [{"nr": 1}]}]}},
    {"id": "au2", "art": "auftrag", "basis": 0, "felder": {"anlage": "a2", "anlagen": ["a2"], "nummer": "A-2", "titel": "Lager", "datum": "2026-12-01", "status": "offen"}},
    {"id": "eu2", "art": "einsatz", "basis": 0, "felder": {"anlage": "a2", "auftrag": "au2", "art": "unterweisung", "titel": "Betreiber", "datum": "2026-12-08", "status": "offen", "techniker": "Ada Admin"}},
    {"id": "palt", "art": "pruefung", "basis": 0, "felder": {"anlage": "a2", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-02"], "datum": "2026-12-02", "techniker": ["Ada Admin"], "status": "laufend"}},
))
ID = lambda pg, sel: pg.locator(sel).count() == 1
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/auftrag/au2/phase-eu2/checkliste"); pg.wait_for_selector("#ph-checkliste #ck-tab")
        L.pruefe(pg.input_value("#ck-tab") == "region-hannover" and "aus der Postleitzahl" in pg.inner_text("#ck-tabquelle"), "Vorschlag aus der PLZ 30974: Region Hannover", pg.input_value("#ck-tab"))
        L.pruefe(ID(pg, '[data-punkt="u_fw_fsd"] input:checked') and "TAB Region Hannover" in pg.inner_text('[data-punkt="u_fw_fsd"]') and "Schließung der Gemeinde" in pg.inner_text('[data-punkt="u_fw_fsd"]'), "TAB-Punkt der Region im allgemeinen Punkt zusammengeführt, angehakt, mit Profilname")
        L.pruefe(pg.locator('[data-punkt="u_fw_laufkarten"]').inner_text().find("Gestaltungsrichtlinie der Region") >= 0, "allgemeiner Punkt an die TAB angepasst")
        # Haken setzen, dann wechseln: Rückfrage
        pg.click('[data-punkt="u_aufbau_plaene"] input'); warte(pg, "true"); pg.wait_for_timeout(300)
        pg.select_option("#ck-tab", "peine"); pg.wait_for_selector("dialog[open]")
        L.pruefe("bearbeitet" in pg.inner_text("dialog[open]"), "Rückfrage vor dem Wechsel"); ok(pg)
        warte(pg, "document.querySelector('#ck-tab')?.value === 'peine'")
        L.pruefe(hol(pg, "eu2").get("tab") == "peine" and "nur für diesen Vorgang" in pg.inner_text("#ck-tabquelle"), "TAB am Vorgang gespeichert")
        L.pruefe("Gemeinde" not in pg.inner_text('[data-punkt="u_fw_fsd"]') and ID(pg, '[data-punkt="t_pe_17"]') and "Kompensationsmaßnahmen" in pg.inner_text('[data-punkt="t_pe_17"]'), "Punkte der Region weg, Peine-Punkt da")
        L.pruefe(ID(pg, '[data-punkt="u_aufbau_plaene"] input:checked'), "Grundpunkt behält seinen Haken")
        # Standard für das Objekt
        pg.click('[data-a="ckTabObjekt"]'); warte(pg, "document.querySelector('#ck-tabquelle')?.textContent.includes('aus dem Objekt')")
        L.pruefe(hol(pg, "o2").get("tab") == "peine" and not hol(pg, "eu2").get("tab"), "als Standard für das Objekt gespeichert", [hol(pg, "o2").get("tab"), hol(pg, "eu2").get("tab")])
        # Abschluss schreibt die TAB fest
        pg.evaluate("async () => { const s = await import('./js/speicher.js'), f = await import('./js/fach.js'), c = await import('./js/checklisten.js'); const e = s.hol('eu2'), k = f.ckVon(e); s.speichere('einsatz', 'eu2', { ...c.festschreiben(e, k.vorgabe, k.tab.profil), status: 'abgeschlossen' }); }")
        speichere(pg, "objekt", "o2", {"tab": "celle"})
        pg.goto(U.host + "/#/auftrag/au2/phase-eu2/checkliste"); pg.wait_for_selector("#ph-checkliste")
        e = hol(pg, "eu2")
        L.pruefe(e.get("cktab", {}).get("id") == "peine" and "Landkreis Peine" in pg.inner_text(".ck-tab") and pg.locator("#ck-tab").count() == 0, "festgeschrieben: TAB Peine bleibt trotz neuer Objekt-TAB", e.get("cktab"))
        html = pg.evaluate("async () => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.einsatzHtml(s.hol('eu2')); }")
        L.pruefe("Geltende TAB:" in html and "Landkreis Peine" in html, "Protokoll nennt die TAB")
        speichere(pg, "objekt", "o2", {"tab": None})
        # neue IBN im Auftrag: Checkliste Abnahme & Aufschaltung
        pg.goto(U.host + "/#/anlage/a2"); pg.wait_for_selector("#haupt h1")
        pg.evaluate("async () => { const m = await import('./js/ibn.js'); m.ibnStarten('a2', { auftrag: 'au2' }); }")
        pg.wait_for_selector("dialog[open]"); ok(pg)
        warte(pg, "location.hash.includes('/phase-')")
        pid = pg.evaluate("location.hash.split('phase-')[1].split('/')[0]")
        L.pruefe(hol(pg, pid).get("ckab") is True, "neue IBN trägt ckab")
        pg.goto(U.host + "/#/auftrag/au2/phase-%s/pruefpunkte" % pid); pg.wait_for_selector("#iinhalt")
        menue = " | ".join(pg.locator("#pp-abschnitt option").all_inner_texts())
        L.pruefe(all(x not in menue for x in ("Aufschaltung an die Feuerwehr", "Sonstiges / Dokumentation")) and all(x in menue for x in ("Unterlagen vor Beginn", "Übergabe und Abnahme", "Zentrale")), "Prüfpunkte ohne die Abschnitte der Aufschaltung", menue)
        pg.goto(U.host + "/#/auftrag/au2/phase-%s/unterlagen" % pid); pg.wait_for_selector("#iinhalt .ibzeile")
        L.pruefe(pg.locator("#iinhalt .ibzeile").count() == 2 and "Montage vollständig" in pg.inner_text("#iinhalt"), "29.12.2026: Ausführungsunterlagen und Montage als Prüfpunkte der BMA", pg.inner_text("#iinhalt"))
        # 29.12.2026 (gewollte Änderung): die Checkliste steht im Vorgang „Aufschaltung“ zur Feuerwehr, nicht in der Inbetriebnahme
        L.pruefe(pg.locator('a[href*="phase-%s/checkliste"]' % pid).count() == 0, "Inbetriebnahme ohne Abschnitt Checkliste")
        ibn = pid; pid = pg.evaluate("async () => { const s = await import('./js/speicher.js'); return s.speichere('einsatz', null, { anlage: 'a2', auftrag: 'au2', art: 'aufschaltung', asZiel: 'feuerwehr', titel: 'Aufschaltung', datum: '2026-12-11', techniker: 'Ada', status: 'offen' }); }")
        pg.goto(U.host + "/#/auftrag/au2/phase-%s/checkliste" % pid); pg.wait_for_selector("#ph-checkliste #ck-voraus")
        leg = pg.locator("#ph-checkliste legend").all_inner_texts()
        L.pruefe(leg == ["Voraussetzungen aus anderen Vorgängen", "Vorbereitung: Anmeldung und Verträge", "Vorbereitung: Abstimmung mit der Feuerwehr", "Vorbereitung: Anlage betriebsbereit", "Vorbereitung: Feuerwehrperipherie", "Vorbereitung: Dokumentation an der Anlage", "Vorbereitung: Nachweise zur Abnahme", "Am Termin: Abnahme und Aufschaltung"], "Checkliste der Aufschaltung: Gruppen", leg)
        L.pruefe("abgeschlossen" in pg.inner_text("#ck-voraus"), "Voraussetzung: Unterweisung abgeschlossen")
        # Teil F (19.12.2026, gewollte Änderung): in der Checkliste „Abnahme & Aufschaltung“ ist nichts vorbelegt – auch der TAB-Punkt beginnt offen
        L.pruefe(ID(pg, '[data-punkt="w6"] input.ck-wert') and ID(pg, '[data-punkt="ab_ue_vertrag"] input') and not ID(pg, '[data-punkt="ab_ue_vertrag"] input:checked') and "Teilnehmeranschlussvertrag" in pg.inner_text('[data-punkt="ab_ue_vertrag"]') and pg.locator('[data-punkt="t_rh_01"]').count() == 0, "Eingabefeld für ÜE-Nr.; TAB-Punkt der Region im allgemeinen Punkt, nicht vorbelegt")
        pg.fill('[data-punkt="w6"] input.ck-wert', "HM 4711"); pg.locator('[data-punkt="w6"] input.ck-wert').blur(); warte(pg, "true"); pg.wait_for_timeout(400)
        L.pruefe(hol(pg, pid).get("ck_w6", {}).get("wert") == "HM 4711", "Eingabewert gespeichert", hol(pg, pid).get("ck_w6"))
        # Wert ohne Haken (Review Important 5): ohne TAB ist w5 (P-TAB) nicht vorangekreuzt; ein Eintrag hakt an
        speichere(pg, "einsatz", pid, {"tab": "keine"}); pg.wait_for_selector('[data-punkt="w5"] input.ck-wert')
        L.pruefe(not pg.locator('[data-punkt="w5"] input[type=checkbox]').is_checked(), "ohne TAB: w5 nicht angehakt")
        pg.fill('[data-punkt="w5"] input.ck-wert', "IP über Router"); pg.locator('[data-punkt="w5"] input.ck-wert').blur(); warte(pg, "true"); pg.wait_for_timeout(400)
        L.pruefe(hol(pg, pid).get("ck_w5", {}).get("an") is True, "eingetragener Wert hakt den Punkt an", hol(pg, pid).get("ck_w5"))
        speichere(pg, "einsatz", pid, {"tab": None})
        # Bericht (Review Important 3): ausgeblendete Abschnitte gelten nicht als unbeantwortet
        pg.goto(U.host + "/#/auftrag/au2/phase-%s/bericht" % ibn); pg.wait_for_selector("#ibab")
        L.pruefe("Aufschaltung an die Feuerwehr" not in pg.inner_text("#ph-inhalt"), "Bericht nennt die Checklisten-Abschnitte nicht als offen")
        html = pg.evaluate("async id => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.ibnHtml(s.hol(id)); }", ibn)
        L.pruefe("Siehe Aufschaltungsprotokoll" in html and "HM 4711" not in html and "<h2>Aufschaltung an die Feuerwehr</h2>" not in html, "IBN-Protokoll: Verweis statt Checkliste und der vier Abschnitte")
        html = pg.evaluate("async id => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.einsatzHtml(s.hol(id)); }", pid)
        L.pruefe("HM 4711" in html and "Region Hannover" in html, "Aufschaltungsprotokoll: erledigte Punkte und TAB")
        # alte IBN ohne ckab: unverändert
        pg.goto(U.host + "/#/ibn/palt/pruefpunkte"); pg.wait_for_selector("#pp-abschnitt")
        menue = " | ".join(pg.locator("#pp-abschnitt option").all_inner_texts())
        L.pruefe("Aufschaltung an die Feuerwehr" in menue and "Abnahme & Aufschaltung" not in menue, "alte IBN: Abschnitte weiter in den Prüfpunkten", menue)
        # Objektseite
        pg.goto(U.host + "/#/objekt/o2"); pg.wait_for_selector("#ob-tab select")
        L.pruefe("Vorschlag aus der PLZ: Region Hannover" in pg.inner_text("#ob-tab"), "Objektseite: Vorschlag aus der PLZ")
        pg.select_option("#ob-tab select", "schaumburg"); warte(pg, "true"); pg.wait_for_timeout(300)
        L.pruefe(hol(pg, "o2").get("tab") == "schaumburg", "Objektseite: TAB gewählt")
        # Einstellungen: IBN-Liste und eigene Zuordnung der Orte
        speichere(pg, "objekt", "o2", {"tab": None})
        pg.goto(U.host + "/#/einstellungen/checklisten"); pg.wait_for_selector("#ck-karte .ck-block")
        pg.select_option("#ck-liste", "ibn"); warte(pg, "[...document.querySelectorAll('.ketitel')].some(e => e.value.startsWith('Am Termin'))")
        L.pruefe(pg.input_value(".ketitel >> nth=0") == "Vorbereitung: Anmeldung und Verträge", "Einstellungen: Liste Abnahme & Aufschaltung")
        eigene_liste(pg, "Eigene Gruppe", [("P", "Eigener IBN-Punkt", "")]); pg.click('[data-a="ckSpeichern"]'); warte(pg, "true"); pg.wait_for_timeout(300)
        g = pg.evaluate("async id => { const f = await import('./js/fach.js'), s = await import('./js/speicher.js'); return f.ckVon(s.hol(id)).vorgabe.map(x => x.gruppe); }", pid)
        L.pruefe(g[0] == "Eigene Gruppe" and "Vorbereitung: Anmeldung und Verträge" in g, "eigene IBN-Liste wirkt, TAB-Punkte kommen dazu", g)
        L.pruefe(ID(pg, "#tab-zuordnung") and "Wennigsen" in pg.locator("#tab-zuordnung details").text_content(), "Karte TAB-Zuordnung mit mitgelieferter Liste")
        pg.fill("#tz-ort", "Wennigsen"); pg.select_option("#tz-tab", "peine"); pg.click('[data-a="tzNeu"]'); warte(pg, "document.querySelector('[data-tz]')")
        tz = hol(pg, "tabzuordnung") or {}
        geltend = lambda: pg.evaluate("async () => (await import('./js/fach.js')).tabVon({ anlage: 'a2' }).profil.id")
        L.pruefe(any(isinstance(v, dict) and v.get("tab") == "peine" for v in tz.values()) and geltend() == "peine", "eigene Zuordnung Wennigsen → Peine wirkt", tz)
        pg.select_option("[data-tz] select", "celle"); warte(pg, "true"); pg.wait_for_timeout(300)
        L.pruefe(geltend() == "celle", "eigene Zuordnung umgehängt")
        pg.click('[data-a="tzWeg"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "!document.querySelector('[data-tz]')")
        L.pruefe(geltend() == "region-hannover", "Eintrag entfernt: wieder mitgelieferte Zuordnung")
        pg.fill("#tz-ort", "30974"); pg.select_option("#tz-tab", "gifhorn"); pg.click('[data-a="tzNeu"]'); warte(pg, "document.querySelector('[data-tz]')")
        L.pruefe((hol(pg, "tabzuordnung") or {}).get("p_30974", {}).get("plz") == "30974" and geltend() == "gifhorn" and "30974" in pg.inner_text("[data-tz]"), "eigene Zuordnung per PLZ 30974 → Gifhorn", hol(pg, "tabzuordnung"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
