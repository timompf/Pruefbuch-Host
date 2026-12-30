"""Browsertest – Gegenüberstellung der Steuergruppen (Auftrag 15.12.2026, Paket P2, Task P2.3): Karte „Steuergruppen: Import und Anlage“ in der IBN.
Eine von Hand angelegte Gruppe „Sirenen OG“ wird vom Import „SIR. OG …“ erkannt (Zuordnung vorbelegt), „Übernehmen“ ergänzt sie nur (ez_steuer_<id>),
nach dem Abschluss gibt es genau eine Sirenen-Gruppe; „Steuerung Zentrale“ steht als „nur an der Anlage“ und bleibt unverändert.
Teil weg: Bestandsgruppe vor dem Abschluss gelöscht → Hinweis im Abschluss, Ergänzung entfällt.
Teil wahl: Zuordnung zu einer Gruppe im Entwurf (dasselbe Feld el_steuer_<id>, Häkchen „Anzahl und Orte ergänzen“) und „ignorieren“ (sgi).
Teil anlage (P2.4): dieselbe Karte in Anlagentechnik › Steuergruppen nach dem Melder-Import ohne IBN (a.sgv); „Übernehmen“ schreibt a.steuer direkt
(ergänzte Gruppe nach Id, neue mit steuerId), „ignorieren“ merkt a.sgi; Anlagentyp ohne Steuergruppen → kein Vorschlag.
Teil aenderung (Lastenheft 16.12.2026, Task 3.0): derselbe Vorschlag im Vorgang „Anlagenänderung“ (sgv an der Prüfung), übernommen beim Abschluss.
Aufruf: python tests/browser_steuerabgleich.py [ibn|wahl|weg|anlage|aenderung]   """
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, warte, ibn_starten, speichere, sync_playwright, HIER, ibn_zu, technik_frei
from ibn_helfer import reiter as reiter_klicken   # Reiter auch dann, wenn er in „Mehr ▾“ liegt

L = Lauf("Steuergruppen-Abgleich")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
DATEI = os.path.join(HIER, "beispieldaten", "steuerabgleich_hekatron.csv")
SIR = {"id": "st_sir", "gruppe": "Sirenen OG", "art": "Sirene/Akustik", "anz": 2, "orte": "Flur OG links\nFlur OG rechts", "bem": "Handanlage"}
ZEN = {"id": "st_zen", "gruppe": "Steuerung Zentrale", "art": "Sonstiges", "anz": 1, "orte": "Zentrale"}
A2 = {"objekt": "o1", "typ": "BMA", "name": "BMZ Werk", "anr": "4712", "hersteller": "Hekatron", "modell": "Integral", "steuer": [ZEN],
      "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 3}]}]}
U = aufbauen(anlage={"steuer": [SIR, ZEN]}, weitere=[{"id": "a2", "art": "anlage", "basis": 0, "felder": A2},
             {"id": "a3", "art": "anlage", "basis": 0, "felder": {**A2, "name": "BMZ Lager", "anr": "4713", "steuer": [{**SIR, "gruppe": "Sirenen OG <i>"}, ZEN]}},
             {"id": "a4", "art": "anlage", "basis": 0, "felder": {**A2, "name": "BMZ Büro", "anr": "4714", "steuer": [SIR, ZEN]}},
             {"id": "a5", "art": "anlage", "basis": 0, "felder": {**A2, "name": "BMZ Wahl", "anr": "4715", "steuer": [SIR, ZEN]}},
             {"id": "a6", "art": "anlage", "basis": 0, "felder": {**A2, "typ": "RWA", "name": "RWA Halle", "anr": "4716", "steuer": []}},
             {"id": "a7", "art": "anlage", "basis": 0, "felder": {**A2, "name": "BMZ Halle 2", "anr": "4717", "steuer": [SIR, ZEN]}}])
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=390)
        technik_frei(pg, "a4", "a5", "a6")   # Lastenheft 16.12.2026 (1.0): Dialoge der Anlagentechnik ohne Vorgang prüfen (Administrator)
        if teil("ibn"):
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg)
            ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
            unter = lambda r: reiter_klicken(pg, '#ia-reiter [data-r="%s"]' % r)

            def importieren():
                unter("mg"); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", DATEI)
                pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            importieren()
            sgv = hol(pg, pid).get("sgv") or {}
            L.pruefe(len(sgv.get("gruppen", [])) == 2 and len(sgv.get("zuordnung", [])) == 2, "Vorschlag mit zwei Gruppen und Zuordnung an der Prüfung (sgv.zuordnung)", sgv)
            sir = next((g for g in sgv.get("gruppen", []) if g["gruppe"] == "SIR. OG"), None)
            L.pruefe(sir and len(sir["mitglieder"]) == 3, "drei Signalgeber „SIR. OG …“ in einer Gruppe", sgv.get("gruppen"))
            unter("steuer"); pg.wait_for_selector("#sg-vorschlag")
            L.pruefe(pg.inner_text("#sg-vorschlag h3").startswith("Steuergruppen: Import und Anlage"), "Titel „Steuergruppen: Import und Anlage“", pg.inner_text("#sg-vorschlag h3"))
            wahl = pg.evaluate("id => { const s = document.querySelector('#sg-vorschlag select[data-c=\"sgWahl\"][data-id=\"' + id + '\"]'); return s ? s.options[s.selectedIndex].textContent : null; }", sir["id"] if sir else "")
            L.pruefe(wahl == "zu bestehender Gruppe Sirenen OG", "Auswahl „zu bestehender Gruppe Sirenen OG“ vorbelegt", wahl)
            t = pg.inner_text("#sg-vorschlag")
            L.pruefe("ähnlicher Name" in t, "Grund der Vorbelegung steht dabei", t[:600])
            nur = pg.inner_text("#sg-nur-anlage") if pg.locator("#sg-nur-anlage").count() else ""
            L.pruefe("Nicht im Import – bleibt unverändert (z. B. Steuerung direkt an der Zentrale)" in nur and "Steuerung Zentrale" in nur and "Sirenen OG" not in nur, "Block „nur an der Anlage“ nennt „Steuerung Zentrale“", nur)
            L.pruefe("SIR. OG <b>x</b>" in t and pg.locator("#sg-vorschlag b").count() == 0, "Ortstext aus der Datei als Text (esc), kein b-Element")
            L.pruefe("Flur OG links" in t and "Sirenen OG" in t, "vorhandene Gruppe mit Orten neben dem Vorschlag")
            L.pruefe(pg.evaluate("() => document.querySelector('#sg-vorschlag').scrollWidth <= document.documentElement.clientWidth + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"), "Karte passt auf 390 px (kein Überlauf)")
            L.pruefe(pg.locator('#sg-vorschlag [data-a="sgFreigeben"]').count() == 0 and pg.locator('#sg-vorschlag [data-a="sgUebernehmen"]').count() == 1, "„Übernehmen“ statt „Freigeben“")
            L.pruefe(pg.locator('#sg-vorschlag [data-a="sgVerwerfen"]').count() == 1, "„Verwerfen“ bleibt")
            pg.click('#sg-vorschlag [data-a="sgUebernehmen"]'); warte(pg, "!document.querySelector('#sg-vorschlag [data-a=\"sgUebernehmen\"]')")
            pr = hol(pg, pid)
            ez = pr.get("ez_steuer_st_sir")
            L.pruefe(ez and len(ez.get("tnk", "").split("\n")) == 3 and "anz" not in ez and "orte" not in ez, "„Übernehmen“ → Feld ez_steuer_st_sir mit tnk (Häkchen „Anzahl und Orte ergänzen“ aus)", ez)
            L.pruefe(not pr.get("el_steuer_st_sir") and not pr.get("el_steuer_st_zen") and not pr.get("ez_steuer_st_zen"), "Bestandsgruppen nicht als Entwurf kopiert, „Steuerung Zentrale“ nicht berührt")
            el = [v for k, v in pr.items() if k.startswith("el_steuer_") and v and not v.get("weg")]
            L.pruefe(len(el) == 1 and el[0]["gruppe"].startswith("Steuerung") and el[0].get("tnk") and el[0]["id"].startswith("sg"), "Steuerung aus dem Import „neu anlegen“ → el_steuer_<steuerId>", el)
            L.pruefe(not (pr.get("sgv") or {}).get("gruppen"), "Gruppen-Vorschlag nach „Übernehmen“ leer", pr.get("sgv"))
            pg.wait_for_selector('#sg-uebersicht'); tl = pg.inner_text('#sg-uebersicht')
            zeile = pg.evaluate("() => [...document.querySelectorAll('#sg-uebersicht .sl-zeile')].map(r => r.textContent).find(x => x.includes('Sirenen OG')) || ''")
            L.pruefe("Bestand · ergänzt" in zeile, "Liste zeigt „Sirenen OG“ als „Bestand · ergänzt“", zeile)
            L.pruefe(tl.count("Sirenen OG") == 1, "Liste: eine Sirenen-Gruppe", tl)
            # erneuter Import: nichts mehr vorzuschlagen
            importieren(); unter("steuer"); pg.wait_for_selector('#sg-uebersicht')
            sgv = hol(pg, pid).get("sgv")
            L.pruefe(not sgv or not sgv.get("gruppen"), "erneuter Import schlägt nichts vor", sgv)
            L.pruefe(pg.locator("#sg-vorschlag").count() == 0, "erneuter Import → keine Karte")
            # Abschluss: genau eine Sirenen-Gruppe in a.steuer, Text von Hand unverändert, tnk gefüllt
            ibn_zu(pg, "abschluss"); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
            pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
            warte(pg, "document.querySelector('iframe.protokoll, #ib-protokoll')", 10000)   # 16.12.2026 (2.6)
            st = hol(pg, "a1").get("steuer", [])
            s = [x for x in st if "sir" in x.get("gruppe", "").lower()]
            L.pruefe(len(s) == 1, "nach Abschluss genau eine Sirenen-Gruppe in a.steuer", st)
            if s:
                s = s[0]
                L.pruefe(s["id"] == "st_sir" and s["gruppe"] == SIR["gruppe"] and s["art"] == SIR["art"] and s["bem"] == "Handanlage" and s["orte"] == SIR["orte"] and s["anz"] == 2, "Sirenen OG: Name, Art, bem, Orte und Anzahl von Hand unverändert", s)
                L.pruefe(len(s.get("tnk", "").split("\n")) == 3, "Sirenen OG: tnk gefüllt (drei Teilnehmer)", s.get("tnk"))
            z = [x for x in st if x.get("id") == "st_zen"]
            L.pruefe(z == [ZEN], "„Steuerung Zentrale“ unverändert", z)
            L.pruefe(len(st) == 3, "a.steuer: zwei Bestandsgruppen und die neue Steuerung", st)
        if teil("wahl"):
            pg.goto(U.host + "/#/anlage/a2"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg, "a2")
            speichere(pg, "pruefung", pid, {"el_steuer_e1": {**SIR, "id": "e1"}})   # „Sirenen OG“ von Hand im Entwurf
            ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
            unter = lambda r: reiter_klicken(pg, '#ia-reiter [data-r="%s"]' % r)
            unter("mg"); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", DATEI)
            pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            G = hol(pg, pid)["sgv"]["gruppen"]; sir = [g for g in G if g["gruppe"] == "SIR. OG"][0]; stg = [g for g in G if g["gruppe"] != "SIR. OG"][0]
            unter("steuer"); pg.wait_for_selector("#sg-vorschlag")
            sel = '#sg-vorschlag select[data-c="sgWahl"][data-id="%s"]'
            L.pruefe(pg.input_value(sel % sir["id"]) == "zu:e1", "Entwurfsgruppe „Sirenen OG“ vorbelegt", pg.input_value(sel % sir["id"]))
            pg.select_option(sel % stg["id"], "ignorieren"); warte(pg, "true")
            L.pruefe(any(z["vid"] == stg["id"] and z["wahl"] == "ignorieren" for z in hol(pg, pid)["sgv"]["zuordnung"]), "Wahl „ignorieren“ in sgv.zuordnung gemerkt")
            L.pruefe(pg.locator("#sg-nur-anlage").count() == 1 and "Steuerung Zentrale" in pg.inner_text("#sg-nur-anlage"), "nach der Wahl weiterhin „nur an der Anlage“")
            pg.check("#sg-anzorte"); warte(pg, "true")
            L.pruefe(hol(pg, pid)["sgv"].get("anzOrte") is True, "Häkchen „Anzahl und Orte ergänzen“ gemerkt (sgv.anzOrte)")
            pg.click('#sg-vorschlag [data-a="sgUebernehmen"]'); warte(pg, "!document.querySelector('#sg-vorschlag [data-a=\"sgUebernehmen\"]')")
            pr = hol(pg, pid); e1 = pr["el_steuer_e1"]
            L.pruefe(e1["gruppe"] == "Sirenen OG" and e1["bem"] == "Handanlage" and e1["art"] == SIR["art"] and len(e1["tnk"].split("\n")) == 3 and e1["anz"] == 3
                     and e1["orte"] == SIR["orte"] + "\nSIR. OG Flur links\nSIR. OG Flur rechts\nSIR. OG <b>x</b>", "Entwurfsgruppe ergänzt (tnk, Anzahl, Orte angehängt), Angaben von Hand bleiben", e1)
            L.pruefe(not any(k.startswith("ez_steuer_") for k in pr) and len([k for k, v in pr.items() if k.startswith("el_steuer_") and v]) == 1, "keine weitere Gruppe, keine Ergänzung am Bestand", [k for k in pr if "steuer" in k])
            L.pruefe(pr.get("sgi") == stg["mitglieder"], "„ignorieren“ merkt die Teilnehmer (sgi)", pr.get("sgi"))
            unter("mg"); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", DATEI)
            pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            sgv = hol(pg, pid).get("sgv")
            L.pruefe(not sgv or not sgv.get("gruppen"), "erneuter Import: ignorierte und zugeordnete Teilnehmer nicht wieder vorgeschlagen", sgv)
        if teil("weg"):
            pg.goto(U.host + "/#/anlage/a3"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg, "a3")
            ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
            unter = lambda r: reiter_klicken(pg, '#ia-reiter [data-r="%s"]' % r)
            unter("mg"); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", DATEI)
            pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            unter("steuer"); pg.wait_for_selector('#sg-vorschlag [data-a="sgUebernehmen"]')
            pg.click('#sg-vorschlag [data-a="sgUebernehmen"]'); warte(pg, "!document.querySelector('#sg-vorschlag [data-a=\"sgUebernehmen\"]')")
            L.pruefe(hol(pg, pid).get("ez_steuer_st_sir"), "Ergänzung ez_steuer_st_sir angelegt")
            speichere(pg, "anlage", "a3", {"steuer": [ZEN]})   # Gruppe an der Anlage inzwischen gelöscht
            ibn_zu(pg, "abschluss"); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
            pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]")
            t = pg.inner_text("dialog[open]")
            L.pruefe("Sirenen OG <i>" in t and "Wird nicht übernommen" in t and pg.locator("dialog[open] i").count() == 0, "Abschluss nennt die gelöschte Steuergruppe (maskiert), Ergänzung entfällt", t)
            ok(pg); warte(pg, "document.querySelector('iframe.protokoll, #ib-protokoll')", 10000)
            st = hol(pg, "a3").get("steuer", [])
            L.pruefe(len([x for x in st if "sir" in x.get("gruppe", "").lower()]) == 0 and any(x.get("id") == "st_zen" for x in st), "gelöschte Gruppe kommt nicht wieder", st)
        if teil("anlage"):
            def anl_import(aid):
                pg.goto(U.host + "/#/anlage/%s/technik/gruppen" % aid); pg.wait_for_selector('[data-a="melderImport"]')
                pg.click('[data-a="melderImport"]'); pg.set_input_files("dialog[open] #mi-datei", DATEI)
                pg.wait_for_selector("dialog[open] #mi-vorschau table"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            def steuer_reiter(aid):
                pg.goto(U.host + "/#/anlage/%s/technik/steuer" % aid); pg.wait_for_selector("#tinhalt h2")
            anl_import("a4")
            a = hol(pg, "a4"); sgv = a.get("sgv") or {}
            L.pruefe(len(sgv.get("gruppen", [])) == 2 and len(sgv.get("zuordnung", [])) == 2, "Anlagentechnik: Vorschlag mit zwei Gruppen und Zuordnung an der Anlage (a.sgv)", sgv)
            L.pruefe(a.get("steuer") == [SIR, ZEN], "Import ändert a.steuer nicht", a.get("steuer"))
            sir = next((g for g in sgv.get("gruppen", []) if g["gruppe"] == "SIR. OG"), None)
            steuer_reiter("a4"); pg.wait_for_selector("#sg-vorschlag")
            L.pruefe(pg.inner_text("#sg-vorschlag h3").startswith("Steuergruppen: Import und Anlage"), "Karte „Steuergruppen: Import und Anlage“ im Reiter Steuergruppen", pg.inner_text("#sg-vorschlag h3"))
            wahl = pg.evaluate("id => { const s = document.querySelector('#sg-vorschlag select[data-c=\"sgWahl\"][data-id=\"' + id + '\"]'); return s ? s.options[s.selectedIndex].textContent : null; }", sir["id"] if sir else "")
            L.pruefe(wahl == "zu bestehender Gruppe Sirenen OG", "Anlagentechnik: „zu bestehender Gruppe Sirenen OG“ vorbelegt", wahl)
            nur = pg.inner_text("#sg-nur-anlage") if pg.locator("#sg-nur-anlage").count() else ""
            L.pruefe("Steuerung Zentrale" in nur and "Sirenen OG" not in nur, "Anlagentechnik: „Steuerung Zentrale“ nur an der Anlage", nur)
            L.pruefe("SIR. OG <b>x</b>" in pg.inner_text("#sg-vorschlag") and pg.locator("#sg-vorschlag b").count() == 0, "Anlagentechnik: Ortstext maskiert (esc)")
            pg.click('#sg-vorschlag [data-a="sgUebernehmen"]'); warte(pg, "!document.querySelector('#sg-vorschlag [data-a=\"sgUebernehmen\"]')")
            a = hol(pg, "a4"); st = a.get("steuer", [])
            s = [x for x in st if "sir" in x.get("gruppe", "").lower()]
            L.pruefe(len(s) == 1, "Anlagentechnik: nach „Übernehmen“ genau eine Sirenen-Gruppe", st)
            if s:
                s = s[0]
                L.pruefe(s["id"] == "st_sir" and s["gruppe"] == SIR["gruppe"] and s["art"] == SIR["art"] and s["bem"] == "Handanlage" and s["orte"] == SIR["orte"] and s["anz"] == 2 and len(s.get("tnk", "").split("\n")) == 3,
                         "Sirenen OG ergänzt (tnk), bem, Name, Orte und Anzahl unverändert", s)
            L.pruefe([x for x in st if x.get("id") == "st_zen"] == [ZEN], "„Steuerung Zentrale“ bleibt unverändert", st)
            nst = [x for x in st if x.get("id") not in ("st_sir", "st_zen")]
            L.pruefe(len(nst) == 1 and nst[0]["id"].startswith("sg") and nst[0].get("tnk") and nst[0]["gruppe"].startswith("Steuerung"), "neue Gruppe mit steuerId angehängt", nst)
            L.pruefe(not (a.get("sgv") or {}).get("gruppen") and not any(k in x for x in st for k in ("bestand", "entwurf", "ergaenzt")), "Vorschlag leer, keine Anzeige-Kennzeichen in a.steuer", a.get("sgv"))
            pg.wait_for_selector("#sg-uebersicht"); L.pruefe(pg.inner_text("#sg-uebersicht").count("Sirenen OG") == 1, "Liste der Steuergruppen: eine Sirenen-Gruppe")   # 29.12.2026: Übersicht statt Karten
            anl_import("a4"); steuer_reiter("a4")
            sgv = hol(pg, "a4").get("sgv")
            L.pruefe(not sgv or not sgv.get("gruppen"), "erneuter Import in Anlagentechnik schlägt nichts vor", sgv)
            L.pruefe(pg.locator("#sg-vorschlag").count() == 0, "erneuter Import → keine Karte")
            # „ignorieren“ in Anlagentechnik: a.sgi, nächster Import schlägt die Teilnehmer nicht wieder vor
            anl_import("a5"); G = hol(pg, "a5")["sgv"]["gruppen"]; stg = [g for g in G if g["gruppe"] != "SIR. OG"][0]
            steuer_reiter("a5"); pg.wait_for_selector("#sg-vorschlag")
            pg.select_option('#sg-vorschlag select[data-c="sgWahl"][data-id="%s"]' % stg["id"], "ignorieren"); warte(pg, "true")
            pg.click('#sg-vorschlag [data-a="sgUebernehmen"]'); warte(pg, "!document.querySelector('#sg-vorschlag [data-a=\"sgUebernehmen\"]')")
            a = hol(pg, "a5")
            L.pruefe(a.get("sgi") == stg["mitglieder"] and len(a.get("steuer", [])) == 2, "„ignorieren“ merkt a.sgi, keine neue Gruppe", [a.get("sgi"), a.get("steuer")])
            anl_import("a5"); sgv = hol(pg, "a5").get("sgv")
            L.pruefe(not sgv or not sgv.get("gruppen"), "erneuter Import: ignorierte Teilnehmer (a.sgi) nicht wieder vorgeschlagen", sgv)
            # Anlagentyp ohne Steuergruppen (RWA, dort ohne Knopf „Melder importieren“): Dialog direkt öffnen → kein Vorschlag
            pg.goto(U.host + "/#/anlage/a6/technik"); pg.wait_for_selector("#tinhalt")
            pg.evaluate("async () => { (await import('./js/importe.js')).melderImportDialog('a6'); }"); pg.wait_for_selector("dialog[open] #mi-datei")
            pg.set_input_files("dialog[open] #mi-datei", DATEI); pg.wait_for_selector("dialog[open] #mi-vorschau table"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            L.pruefe(len(hol(pg, "a6").get("gruppen", [])) >= 1, "RWA: Melder übernommen", hol(pg, "a6").get("gruppen"))
            L.pruefe(not hol(pg, "a6").get("sgv"), "Anlagentyp ohne Steuergruppen → kein Vorschlag", hol(pg, "a6").get("sgv"))
        if teil("aenderung"):
            pg.goto(U.host + "/#/anlage/a7"); pg.wait_for_selector("h1")
            pg.evaluate("async () => { (await import('./js/ibn.js')).aenderungStarten('a7'); }"); pg.wait_for_selector("dialog[open]"); pg.fill("dialog[open] #f-titel", "Probe"); ok(pg)
            warte(pg, "/phase-|#\\/ibn\\//.test(location.hash)"); pg.wait_for_selector("#ia-reiter")
            pid = pg.evaluate("location.hash.match(/phase-([^/?]+)/)?.[1] || location.hash.split('/')[2]")
            reiter_klicken(pg, '#ia-reiter [data-r="mg"]'); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", DATEI)
            pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            sgv = hol(pg, pid).get("sgv") or {}
            L.pruefe(len(sgv.get("gruppen", [])) == 2 and not hol(pg, "a7").get("sgv"), "Anlagenänderung: Vorschlag an der Prüfung (sgv), nicht an der Anlage", sgv)
            reiter_klicken(pg, '#ia-reiter [data-r="steuer"]'); pg.wait_for_selector("#sg-vorschlag")
            pg.click('#sg-vorschlag [data-a="sgUebernehmen"]'); warte(pg, "!document.querySelector('#sg-vorschlag [data-a=\"sgUebernehmen\"]')")
            L.pruefe(hol(pg, pid).get("ez_steuer_st_sir") and hol(pg, "a7").get("steuer") == [SIR, ZEN], "„Übernehmen“ im Vorgang: Ergänzung im Entwurf, Anlage noch unverändert")
            ibn_zu(pg, "abschluss"); pg.wait_for_selector('[data-a="ibAbschliessen"]'); pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
            warte(pg, "document.querySelector('#ae-fertig')", 10000)
            st = hol(pg, "a7").get("steuer", []); s = [x for x in st if "sir" in x.get("gruppe", "").lower()]
            L.pruefe(len(s) == 1 and len(s[0].get("tnk", "").split("\n")) == 3 and s[0]["bem"] == "Handanlage" and len(st) == 3, "nach Abschluss der Anlagenänderung: eine Sirenen-Gruppe ergänzt, neue Steuerung angelegt", st)
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
