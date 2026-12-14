"""Browsertest – Paket C der Liste vom 14.12.2026 (Mein Bereich, Pausieren, Zeiten vor Ort, Priorität).
Aufruf: python tests/browser_mein.py [pausieren]   (weitere Teile: zeiten, prio, seite)
  Mehrere Teile: python tests/browser_mein.py prio zeiten"""
import sys, os, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok

L = Lauf("Mein Bereich (Paket C)")
TEIL = sys.argv[1:] or ["alle"]
teil = lambda t: "alle" in TEIL or t in TEIL
HEUTE = time.strftime("%Y-%m-%d")
offen = {"datum": HEUTE, "von": "00:00", "bis": "", "techniker": "Ada Admin"}   # 00:00: die Dauer bis jetzt ist nie negativ
U = aufbauen(weitere=(
    {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "BMA", "name": "BMZ Lager", "anr": "4712", "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Lager", "melder": [{"nr": 1}]}]}},
    {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-1", "titel": "Umbau", "datum": "2026-12-01", "status": "offen", "positionen": [], "vo_x1": offen, "pausiert": False}},
    {"id": "pa", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-02"], "datum": "2026-12-02", "status": "laufend", "techniker": ["Ada Admin"]}},
    {"id": "pz", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "Wartung", "jahr": 2026, "quartal": 4, "tage": ["2026-12-03"], "datum": "2026-12-03", "status": "abgeschlossen", "techniker": ["Ada Admin"]}},
    {"id": "au3", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-3", "titel": "Zwei Techniker", "datum": "2026-12-01", "status": "offen", "positionen": [], "vo_z1": offen, "vo_z2": {"datum": HEUTE, "von": "00:00", "bis": "00:01", "techniker": "Bert Zwei"}, "pausiert": True}},
    {"id": "au4", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-4", "titel": "Zeiten", "datum": "2026-12-01", "status": "offen", "positionen": [], "vo_za": offen, "vo_zb": {"datum": "2026-12-05", "von": "08:00", "bis": "10:30", "techniker": "Ada Admin"}, "vo_zc": {"datum": "2026-12-06", "von": "08:00", "bis": "09:00", "techniker": "Ada Admin"}, "vo_zd": {"datum": "2026-12-04", "von": "08:00", "bis": "", "techniker": "Bert <b>Zwei</b>"}, "pausiert": False}},
    {"id": "bz1", "art": "buchung", "basis": 0, "felder": {"typ": "stunde", "auftrag": "au4", "datum": "2026-12-06", "techniker": "Ada Admin", "std": 1}},
    {"id": "pw", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au4", "art": "Wartung", "jahr": 2026, "quartal": 4, "tage": ["2026-12-06"], "datum": "2026-12-06", "status": "laufend", "techniker": ["Ada Admin"]}},
    {"id": "ps", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": 2026, "quartal": 3, "tage": ["2026-09-01"], "datum": "2026-09-01", "status": "laufend", "techniker": ["Ada Admin"], "vo_s1": {"datum": "2026-09-01", "von": "09:00", "bis": "10:00", "techniker": "Ada Admin"}}},
    {"id": "pc", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": 2026, "quartal": 2, "tage": ["2026-05-04"], "datum": "2026-05-04", "status": "abgeschlossen", "techniker": ["Ada Admin"], "vo_c1": {"datum": "2026-05-04", "von": "08:00", "bis": "09:30", "techniker": "Ada Admin"}}},
    {"id": "ic", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-05-05"], "datum": "2026-05-05", "status": "abgeschlossen", "techniker": ["Ada Admin"], "vo_i1": {"datum": "2026-05-05", "von": "10:00", "bis": "12:00", "techniker": "Ada Admin"}}},
    {"id": "au5", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-5", "titel": "Ohne Angaben", "datum": "2026-12-01", "status": "offen", "positionen": []}},
    {"id": "au6", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-6", "titel": "Hoch", "datum": "2026-12-01", "status": "offen", "positionen": [], "prioritaet": "Mittel"}},
    {"id": "au2", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2", "titel": "Störung", "datum": "2026-12-01", "status": "offen", "positionen": [], "vo_y1": offen, "pausiert": False}},
))
vo = lambda r: {k: v for k, v in r.items() if k.startswith("vo_")}
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        if teil("pausieren"):
            # Wartung an Anlage a2 starten (an a1 läuft schon die IBN pa) → Vor-Ort-Eintrag mit heutigem Datum, nicht pausiert
            pg.goto(U.host + "/#/anlage/a2"); pg.wait_for_selector("#haupt h1")
            for _ in range(100):
                if pg.evaluate("async () => !!(await import('./js/speicher.js')).hol('a2')"): break
                time.sleep(0.1)
            pg.evaluate("async () => { const m = await import('./js/pruefung.js'); m.pruefungStarten('a2', 'Wartung'); }")
            pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "location.hash.startsWith('#/pruefung/')")
            pid = pg.evaluate("location.hash.split('/')[2]"); r = hol(pg, pid); E = list(vo(r).values())
            L.pruefe(len(E) == 1 and E[0]["datum"] == HEUTE and E[0]["bis"] == "" and E[0]["techniker"] == "Ada Admin" and r.get("pausiert") is False and r["status"] == "laufend", "Wartung starten: vo-Eintrag von heute, pausiert:false, Status laufend", r)
            pg.wait_for_selector('.titelzeile [data-a="voPause"]')
            L.pruefe("Pausieren" in pg.inner_text('.titelzeile [data-a="voPause"]') and pg.locator('[data-a="voWeiter"]').count() == 0, "Kopf zeigt „⏸ Pausieren“")
            # Pausieren → bis gesetzt, pausiert, Kopf zeigt Fortsetzen; eigenständige Prüfung: kein Stundendialog
            pg.click('.titelzeile [data-a="voPause"]'); pg.wait_for_selector('.titelzeile [data-a="voWeiter"]')
            r = hol(pg, pid); E = list(vo(r).values())
            L.pruefe(len(E) == 1 and E[0]["bis"] != "" and r["pausiert"] is True and r["status"] == "laufend", "Pausieren: bis gesetzt, pausiert:true, Status bleibt laufend", r)
            L.pruefe(pg.inner_text('.titelzeile [data-a="voWeiter"]').strip() == "▶ Fortsetzen" and pg.locator("dialog[open]").count() == 0, "Kopf zeigt „▶ Fortsetzen“, kein Stundendialog an der Prüfung", pg.inner_text(".titelzeile"))
            # wieder öffnen: weiter „Fortsetzen“; Bearbeiten ohne Fortsetzen schreibt keinen Eintrag
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); pg.goto(U.host + "/#/pruefung/%s/kopf" % pid); pg.wait_for_selector('.titelzeile [data-a="voWeiter"]')
            speichere(pg, "pruefung", pid, {"tage": ["2026-12-01"]}); pg.wait_for_selector('.titelzeile [data-a="voWeiter"]')
            L.pruefe(len(vo(hol(pg, pid))) == 1, "pausierter Vorgang: Ansehen und Bearbeiten legen keinen Eintrag an")
            pg.click('.titelzeile [data-a="voWeiter"]'); pg.wait_for_selector('.titelzeile [data-a="voPause"]')
            r = hol(pg, pid); E = [e for e in vo(r).values() if e["bis"] == ""]
            L.pruefe(len(vo(r)) == 2 and len(E) == 1 and r["pausiert"] is False and HEUTE in r["tage"] and "2026-12-01" in r["tage"], "Fortsetzen: neuer Eintrag, pausiert:false, heute in tage", r)
            # Fix-Runde 1, Nr. 2: ohne Pausieren abschließen → der eigene offene Eintrag von heute wird geschlossen
            pg.goto(U.host + "/#/pruefung/%s/abschluss" % pid); pg.wait_for_selector('[data-a="prAbschliessen"]')
            speichere(pg, "pruefung", pid, {"zustand": "Anlage betriebsbereit"}); pg.wait_for_selector('[data-a="prAbschliessen"]')
            pg.click('[data-a="prAbschliessen"]'); ok(pg); pg.wait_for_timeout(800)
            r = hol(pg, pid)
            L.pruefe(r["status"] == "abgeschlossen" and all(e["bis"] for e in vo(r).values()), "Abschließen ohne Pausieren: Eintrag hat „bis“", r)
            # Phase eines Auftrags: Pausieren schreibt am Auftrag; Stundendialog mit Vorschlag; Speichern bucht Stunden
            pg.goto(U.host + "/#/auftrag/au1/phase-pa"); pg.wait_for_selector(".phasenkopf"); pg.wait_for_selector('.titelzeile [data-a="voPause"]')
            pg.click('.titelzeile [data-a="voPause"]'); pg.wait_for_selector("dialog[open] #vs-std")
            L.pruefe("Stunden für heute" in pg.inner_text("dialog[open]") and pg.input_value("dialog[open] #vs-std") != "", "Stundendialog mit Vorschlag", pg.inner_text("dialog[open]"))
            au, pr = hol(pg, "au1"), hol(pg, "pa")
            L.pruefe(au["vo_x1"]["bis"] != "" and au["pausiert"] is True and not vo(pr) and "pausiert" not in pr and pr["status"] == "laufend", "Phase: Pausieren schreibt am Auftrag, nicht an der Prüfung", [au, pr])
            pg.fill("dialog[open] #vs-std", "2,5"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            B = [x for x in liste(pg, "buchung") if x.get("auftrag") == "au1"]
            L.pruefe(len(B) == 1 and B[0]["typ"] == "stunde" and B[0]["std"] == 2.5 and B[0]["datum"] == HEUTE and B[0]["techniker"] == "Ada Admin" and B[0].get("vorgang") == "pa", "Speichern legt eine Stundenbuchung am Auftrag an", B)
            pg.wait_for_selector('.titelzeile [data-a="voWeiter"]')
            L.pruefe(pg.locator('[data-a="voWeiter"]').count() == 1, "Auftrag zeigt „▶ Fortsetzen“ (einmal)")
            # Fix-Runde 1, Nr. 1: Fortsetzen auf einer abgeschlossenen Prüfungsphase lässt deren tage unverändert
            pg.goto(U.host + "/#/auftrag/au1/phase-pz"); pg.wait_for_selector(".phasenkopf"); pg.wait_for_selector('.titelzeile [data-a="voWeiter"]')
            pg.click('.titelzeile [data-a="voWeiter"]'); pg.wait_for_selector('.titelzeile [data-a="voPause"]')
            L.pruefe(hol(pg, "pz")["tage"] == ["2026-12-03"] and hol(pg, "au1")["pausiert"] is False, "abgeschlossene Phase: Fortsetzen ändert tage nicht, Eintrag am Auftrag", hol(pg, "pz"))
            # Fix-Runde 1, Nr. 3: Kopf aus Sicht des Technikers – eigener Eintrag offen → „Pausieren“, auch wenn ein anderer pausiert hat
            pg.goto(U.host + "/#/auftrag/au3/uebersicht"); pg.wait_for_selector("#au-daten")
            L.pruefe(pg.locator('.titelzeile [data-a="voPause"]').count() == 1 and pg.locator('[data-a="voWeiter"]').count() == 0, "eigener Eintrag offen: Kopf zeigt „⏸ Pausieren“ trotz pausiert:true")
            # „Später“ schließt ohne Buchung
            pg.goto(U.host + "/#/auftrag/au2/uebersicht"); pg.wait_for_selector('.titelzeile [data-a="voPause"]')
            pg.click('.titelzeile [data-a="voPause"]'); pg.wait_for_selector("dialog[open] #vs-std")
            pg.click("dialog[open] [data-zu]"); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(not [x for x in liste(pg, "buchung") if x.get("auftrag") == "au2"] and hol(pg, "au2")["pausiert"] is True, "„Später“: keine Buchung, trotzdem pausiert")
            # Neue Phase (Einsatz) für heute anlegen → Vor-Ort-Eintrag am Auftrag, nicht am Einsatz
            pg.evaluate("async () => { const m = await import('./js/einsatz.js'); m.einsatzNeu('a1', { art: 'stoerung', auftrag: 'au2', titel: 'Melder defekt' }); }")
            pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "location.hash.includes('/phase-')")
            au2, es = hol(pg, "au2"), [x for x in liste(pg, "einsatz") if x.get("auftrag") == "au2"]
            L.pruefe(len(vo(au2)) == 2 and len([e for e in vo(au2).values() if e["bis"] == "" and e["datum"] == HEUTE]) == 1 and au2["pausiert"] is False and len(es) == 1 and not vo(es[0]) and "pausiert" not in es[0], "Einsatz im Auftrag anlegen: neuer Eintrag am Auftrag", [au2, es])
            # Übersicht ohne gelben Hinweis „Laufende Prüfungen“
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche")
            L.pruefe(pg.locator(".karte.hinweis", has_text="Laufende Prüfungen").count() == 0, "Übersicht ohne Hinweis „Laufende Prüfungen“")
        if teil("zeiten"):
            speichere(pg, "auftrag", "au1", {"vo_x1": offen, "pausiert": False})   # Stand vor dem Teil: „pausieren“ hat x1 geschlossen
            pg.goto(U.host + "/#/auftrag/au4/uebersicht"); pg.wait_for_selector("table.vo-zeiten")
            T = "table.vo-zeiten"; zeile = lambda i: pg.inner_text(f'{T} tr[data-vo="{i}"]')
            L.pruefe([x.strip() for x in pg.locator(T + " thead th").all_inner_texts()][:6] == ["Datum", "Beginn", "Ende", "Dauer", "Stunden erfasst", "Techniker"], "Spalten", pg.inner_text(T + " thead"))
            L.pruefe("läuft" in zeile("za") and "Ende fehlt" in zeile("zd") and "⚠" in zeile("zb") and "⚠" not in zeile("zc") and "1" in zeile("zc"), "läuft / Ende fehlt ⚠ / ⚠ bei fehlenden Stunden", pg.inner_text(T))
            L.pruefe(pg.locator(T + ' tr[data-vo="zd"] b').count() == 0 and "Bert <b>Zwei</b>" in zeile("zd"), "Techniker wird maskiert ausgegeben")
            fuss = pg.inner_text(T + " tfoot")
            L.pruefe("Summe 3:30" in fuss and "erfasst 1" in fuss and "h" in fuss, "Summe 3:30 · erfasst 1 h", fuss)
            pg.click(f'{T} tr[data-vo="zb"] [data-a="voBearb"]'); pg.wait_for_selector("dialog[open] #vz-bis")
            L.pruefe(pg.input_value("#vz-datum") == "2026-12-05" and pg.input_value("#vz-von") == "08:00" and pg.input_value("#vz-bis") == "10:30" and pg.input_value("#vz-techniker") == "Ada Admin", "Dialog mit den Werten des Eintrags")
            pg.fill("#vz-bis", "11:30"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            pg.wait_for_function("document.querySelector('table.vo-zeiten tr[data-vo=zb]').innerText.includes('3:30')")
            au = hol(pg, "au4")
            L.pruefe(au["vo_zb"]["bis"] == "11:30" and au["vo_za"] == offen and au["vo_zc"]["bis"] == "09:00", "✎ ändert nur das eigene vo_<id>", au)
            L.pruefe("Summe 4:30" in pg.inner_text(T + " tfoot"), "Summe neu", pg.inner_text(T + " tfoot"))
            # Ende vor Beginn: fehlerhaft
            pg.click(f'{T} tr[data-vo="zb"] [data-a="voBearb"]'); pg.wait_for_selector("dialog[open] #vz-bis")
            pg.fill("#vz-bis", "07:00"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            pg.wait_for_selector(f'{T} tr[data-vo="zb"].fehlerhaft')
            L.pruefe("Summe 1:00" in pg.inner_text(T + " tfoot"), "fehlerhafte Zeile zählt nicht in die Summe")
            # Phase: Tabelle des Auftrags
            pg.goto(U.host + "/#/auftrag/au1/phase-pa/zeiten"); pg.wait_for_selector("table.vo-zeiten")
            L.pruefe("läuft" in pg.inner_text("table.vo-zeiten tr[data-vo=x1]"), "Abschnitt Zeiten der Phase zeigt die Tabelle des Auftrags")
            # Prüfung im Auftrag: Kopfdaten
            pg.goto(U.host + "/#/auftrag/au4/phase-pw/kopf"); pg.wait_for_selector("table.vo-zeiten")
            L.pruefe(pg.locator("table.vo-zeiten tr[data-vo=za]").count() == 1, "Prüfung im Auftrag: Kopfdaten zeigen die Einträge des Auftrags")
            # eigenständige Prüfung: Stunden erfasst „–“
            pg.goto(U.host + "/#/pruefung/ps/kopf"); pg.wait_for_selector("table.vo-zeiten")
            L.pruefe(pg.locator("table.vo-zeiten tr[data-vo=s1]").count() == 1 and "–" in pg.inner_text("table.vo-zeiten tr[data-vo=s1]") and "⚠" not in pg.inner_text("table.vo-zeiten tr[data-vo=s1]"), "eigenständige Prüfung: „–“ bei Stunden erfasst", pg.inner_text("table.vo-zeiten"))
            pg.click('table.vo-zeiten tr[data-vo="s1"] [data-a="voBearb"]'); pg.wait_for_selector("dialog[open] #vz-bis")
            pg.fill("#vz-bis", "10:30"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(hol(pg, "ps")["vo_s1"]["bis"] == "10:30", "Prüfung: ✎ schreibt am eigenen Vorgang")
            # Zeiten vor Ort auch in der Ansicht einer abgeschlossenen eigenständigen Prüfung bzw. IBN (nur lesen)
            for pid_, eid, std in (("pc", "c1", "1:30"), ("ic", "i1", "2:00")):
                pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); pg.goto(U.host + "/#/pruefung/%s" % pid_); pg.wait_for_selector("iframe.protokoll")
                T = "table.vo-zeiten"; pg.wait_for_selector(T + ' tr[data-vo="%s"]' % eid, timeout=3000)
                L.pruefe(std in pg.inner_text(T + ' tr[data-vo="%s"]' % eid) and "Summe " + std in pg.inner_text(T + " tfoot") and pg.locator(T + " [data-a=voBearb]").count() == 0, "abgeschlossen (%s): Zeiten vor Ort nur lesen, ohne ✎" % pid_, pg.inner_text(T))
        if teil("prio"):
            # Dialog: vorhandene Priorität (Niedrig · Mittel · Hoch) und neue Frist, beide optional; Speichern ohne Angaben geht
            pg.goto(U.host + "/#/auftrag/au5/uebersicht"); pg.wait_for_selector("#au-daten")
            L.pruefe(pg.locator("#au-daten .marke").count() == 0 and "Frist" not in pg.inner_text("#au-daten"), "ohne Angaben: keine Marke, keine Frist in der Übersicht", pg.inner_text("#au-daten"))
            pg.click('[data-a="auftragBearb"]'); pg.wait_for_selector("dialog[open] #f-prioritaet")
            sel = "dialog[open] #f-prioritaet"; fr = "dialog[open] #au-frist"
            L.pruefe(pg.locator("dialog[open] #au-prio").count() == 0 and pg.locator(fr).count() == 1 and pg.get_attribute(fr, "type") == "date" and pg.get_attribute(sel, "required") is None and pg.get_attribute(fr, "required") is None, "Dialog: Priorität und Frist, beide optional, kein zweites Prioritätsfeld")
            L.pruefe([x.strip() for x in pg.locator(sel + " option").all_inner_texts()][1:] == ["Niedrig", "Mittel", "Hoch"] and pg.input_value(sel) == "", "Priorität: Niedrig · Mittel · Hoch")
            ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            au = hol(pg, "au5")
            L.pruefe(au.get("prioritaet", "") == "" and au.get("frist", "") == "", "Speichern ohne Angaben geht", au)
            pg.click('[data-a="auftragBearb"]'); pg.wait_for_selector("dialog[open] #f-prioritaet")
            pg.select_option("dialog[open] #f-prioritaet", "Hoch"); pg.fill("dialog[open] #au-frist", "2026-12-18"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            pg.wait_for_selector("#au-daten .marke.rot")
            t = pg.inner_text("#au-daten"); au = hol(pg, "au5")
            L.pruefe(au["prioritaet"] == "Hoch" and au["frist"] == "2026-12-18" and "Priorität Hoch" in pg.inner_text("#au-daten .marke.rot") and "Frist 18.12.2026" in t, "Übersicht: Marke „Priorität Hoch“ (rot) und „Frist 18.12.2026“", [t, au])
            pg.goto(U.host + "/#/auftrag/au6/uebersicht"); pg.wait_for_selector("#au-daten .marke.gelb")
            L.pruefe("Priorität Mittel" in pg.inner_text("#au-daten .marke.gelb") and "Frist" not in pg.inner_text("#au-daten"), "Übersicht: Marke „Priorität Mittel“ (gelb), ohne Frist", pg.inner_text("#au-daten"))
            pg.goto(U.host + "/#/auftrag/au5/uebersicht"); pg.wait_for_selector("#au-daten"); pg.click('[data-a="auftragBearb"]'); pg.wait_for_selector("dialog[open] #f-prioritaet")
            pg.select_option("dialog[open] #f-prioritaet", "Niedrig"); pg.fill("dialog[open] #au-frist", ""); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            pg.wait_for_function("!document.querySelector('#au-daten .marke')")
            L.pruefe(hol(pg, "au5")["prioritaet"] == "Niedrig" and "Frist" not in pg.inner_text("#au-daten"), "Niedrig: keine Marke, Frist leer", hol(pg, "au5"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
