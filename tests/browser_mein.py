"""Browsertest – Paket C der Liste vom 14.12.2026 (Mein Bereich, Pausieren, Zeiten vor Ort, Priorität).
Aufruf: python tests/browser_mein.py [pausieren]   (weitere Teile: zeiten, prio, seite)
  Mehrere Teile: python tests/browser_mein.py prio zeiten"""
import sys, os, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok
from sicherheit_test import req
import datetime

L = Lauf("Mein Bereich (Paket C)")
TEIL = sys.argv[1:] or ["alle"]
teil = lambda t: "alle" in TEIL or t in TEIL
HEUTE = time.strftime("%Y-%m-%d")
TAG = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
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
        if teil("seite"):
            # Techniker „Tom Tech“ mit Person (Alias „T. Tech“); seine Daten unter beiden Schreibweisen
            req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
            tid = [x["id"] for x in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if x["login"] == "tom"][0]
            tk = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]
            req(U.host, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, tk)
            U.sync(U.host, U.A,
                {"id": "pt", "art": "person", "basis": 0, "felder": {"name": "Tom Tech", "aliase": ["T. Tech"], "aktiv": True, "konto": tid}},
                {"id": "k7", "art": "kunde", "basis": 0, "felder": {"name": "Seitenkunde AG", "nr": "7007", "strasse": "Weg 7", "plz": "30159", "ort": "Hannover"}},
                {"id": "o7", "art": "objekt", "basis": 0, "felder": {"name": "Seitenobjekt", "kunde": "k7", "strasse": "Weg 7", "plz": "30159", "ort": "Hannover"}},
                {"id": "a7", "art": "anlage", "basis": 0, "felder": {"objekt": "o7", "kunde": "k7", "typ": "BMA", "bez": "BMZ Seite", "techniker": "T. Tech", "soll": [True] * 4, "intervall": 3, "start": 1, "gruppen": []}},
                {"id": "k8", "art": "kunde", "basis": 0, "felder": {"name": "Anderer Kunde KG", "nr": "8008", "strasse": "Weg 8", "plz": "30159", "ort": "Hannover"}},
                {"id": "o8", "art": "objekt", "basis": 0, "felder": {"name": "Anderes Objekt", "kunde": "k8", "strasse": "Weg 8", "plz": "30159", "ort": "Hannover"}},
                {"id": "a8", "art": "anlage", "basis": 0, "felder": {"objekt": "o8", "kunde": "k8", "typ": "BMA", "bez": "BMZ Andere", "techniker": "Tom Tech", "soll": [True] * 4, "intervall": 3, "start": 1, "gruppen": []}},
                {"id": "t7", "art": "termin", "basis": 0, "felder": {"anlage": "a7", "datum": TAG(2), "zeit": "09:00", "art": "Wartung", "techniker": "T. Tech", "jahr": int(TAG(2)[:4]), "quartal": (int(TAG(2)[5:7]) + 2) // 3, "erledigt": False}},
                {"id": "au7", "art": "auftrag", "basis": 0, "felder": {"anlage": "a7", "anlagen": ["a7"], "nummer": "A-77", "titel": "Seitenauftrag", "datum": HEUTE, "status": "offen", "positionen": [], "techniker": "T. Tech", "prioritaet": "Hoch", "frist": TAG(5)}},
                {"id": "p7", "art": "pruefung", "basis": 0, "felder": {"anlage": "a7", "auftrag": "au7", "art": "Wartung", "jahr": 2026, "quartal": 4, "tage": [HEUTE], "datum": HEUTE, "status": "laufend", "techniker": ["Tom Tech"]}},
                {"id": "g7", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au7", "vorgang": "p7", "titel": "Melder tauschen", "frist": TAG(3), "erledigt": False}},
                {"id": "e7", "art": "einsatz", "basis": 0, "felder": {"anlage": "a7", "art": "stoerung", "titel": "Störung Seite", "datum": HEUTE, "status": "offen", "techniker": "T. Tech", "pausiert": True}},
                {"id": "e8", "art": "einsatz", "basis": 0, "felder": {"anlage": "a8", "art": "instandsetzung", "titel": "Instandsetzung Andere", "datum": HEUTE, "status": "offen", "techniker": "Tom Tech", "pausiert": False}},
                {"id": "px", "art": "pruefung", "basis": 0, "felder": {"art": "Wartung", "jahr": 2026, "quartal": 4, "tage": [HEUTE], "datum": HEUTE, "status": "laufend", "techniker": ["T. Tech"]}})
            pt = b.new_page(viewport={"width": 1300, "height": 900}); pt.fehler = []; pt.on("pageerror", lambda e: pt.fehler.append("pageerror: %s" % e))
            pt.goto(U.host); pt.fill("#f-login", "tom"); pt.fill("#f-passwort", "tomgeheim1"); pt.click("#anm button.primaer"); pt.wait_for_selector("#haupt")
            warte(pt, "location.hash === '#/mein'", 5000)
            L.pruefe(pt.evaluate("location.hash") == "#/mein", "nach der Anmeldung: #/mein", pt.evaluate("location.hash"))
            L.pruefe([x.strip() for x in pt.locator(".kopf nav a").all_inner_texts()][:1] == ["Mein Bereich"] and pt.locator('.kopf nav a[href="#/kalender"]').count() == 1, "Menü: „Mein Bereich“ zuerst, Kalender bleibt")
            pt.wait_for_selector('#haupt [data-vg="e7"]')
            T = pt.evaluate("[...document.querySelectorAll('#haupt [data-teil]')].map(e => e.dataset.teil)")
            L.pruefe(T == ["termine", "dringend", "vorgaenge", "auftraege", "wartungen", "kunden"], "Abschnitte: Termine, Dringend, Vorgänge, Aufträge, Wartungen, Kunden", T)
            h2 = [x.strip() for x in pt.locator("#haupt [data-teil] h2").all_inner_texts()]
            L.pruefe(h2[:1] == ["Meine nächsten Termine"] and "Dringend" in h2[1] and "Meine Kunden" in h2[5], "Überschriften", h2)
            L.pruefe(pt.locator('[data-teil="termine"] a[href="#/kalender"]').count() >= 1 and "BMZ Seite" in pt.inner_text('[data-teil="termine"]'), "Termin mit Anlage, „alle“ führt in den Kalender", pt.inner_text('[data-teil="termine"]'))
            L.pruefe("pausiert" in pt.inner_text('[data-vg="e7"]') and "pausiert" not in pt.inner_text('[data-vg="e8"]'), "pausierter Vorgang mit „pausiert“", [pt.inner_text('[data-vg="e7"]'), pt.inner_text('[data-vg="e8"]')])
            L.pruefe(pt.locator('[data-vg="px"] a[href="#/pruefung/px"]').count() == 1, "verwaiste Prüfung mit Link", pt.inner_html('[data-teil="vorgaenge"]')[:400])
            d = pt.inner_text('[data-teil="dringend"]')
            L.pruefe("A-77" in d and "Melder tauschen" in d and "Seitenkunde AG" in d and "BMZ Seite" in d, "Dringend: Auftrag, Aufgabe, überfällige Wartung, Kunde", d)
            L.pruefe("Seitenkunde AG" in pt.inner_text('[data-teil="kunden"]') and pt.locator('[data-teil="kunden"] a[href="#/kunde/k7"]').count() == 1, "Meine Kunden über den Alias", pt.inner_text('[data-teil="kunden"]'))
            L.pruefe("A-77" in pt.inner_text('[data-teil="auftraege"]') and "Hoch" in pt.inner_text('[data-teil="auftraege"]'), "Meine Aufträge mit Priorität", pt.inner_text('[data-teil="auftraege"]'))
            # Filter Stand „pausiert“: laufende verschwinden
            pt.select_option('[data-c="meStand"]', "pausiert"); pt.wait_for_timeout(300)
            L.pruefe(pt.locator('[data-vg="e7"]').count() == 1 and pt.locator('[data-vg="e8"]').count() == 0 and pt.locator('[data-vg="px"]').count() == 0, "Filter „pausiert“ blendet laufende aus")
            pt.select_option('[data-c="meStand"]', "alle"); pt.wait_for_timeout(300)
            # Fix-Runde 1: Phase eines pausierten Auftrags gilt als pausiert (pausiert liegt bei Phasen am Auftrag)
            L.pruefe("läuft" in pt.inner_text('[data-vg="p7"]'), "Phase p7 läuft, solange au7 nicht pausiert ist", pt.inner_text('[data-vg="p7"]'))
            speichere(pt, "auftrag", "au7", {"pausiert": True}); pt.wait_for_timeout(300)
            pt.select_option('[data-c="meStand"]', "pausiert"); pt.wait_for_timeout(300)
            L.pruefe(pt.locator('[data-vg="p7"]').count() == 1 and "pausiert" in pt.inner_text('[data-vg="p7"]'), "Phase eines pausierten Auftrags: „pausiert“, sichtbar unter Filter „pausiert“", pt.inner_text('[data-teil="vorgaenge"]'))
            pt.select_option('[data-c="meStand"]', "alle"); pt.wait_for_timeout(300)
            # Suche nach dem Kundennamen; Fokus bleibt im Suchfeld
            pt.click("#me-suche"); pt.keyboard.type("Anderer Kun", delay=40); pt.wait_for_timeout(600)
            L.pruefe(pt.locator('[data-vg="e8"]').count() == 1 and pt.locator('[data-vg="e7"]').count() == 0, "Suche nach dem Kundennamen findet ihn", pt.inner_text('[data-teil="vorgaenge"]'))
            L.pruefe(pt.evaluate("document.activeElement && document.activeElement.id") == "me-suche" and pt.input_value("#me-suche") == "Anderer Kun", "Suchfeld behält den Fokus beim Tippen", pt.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 80)"))
            # Fix-Runde 1: Suche nach dem Objektnamen (Anzeige bleibt kurz)
            pt.fill("#me-suche", "Anderes Objekt"); pt.wait_for_timeout(500)
            L.pruefe(pt.locator('[data-vg="e8"]').count() == 1 and pt.locator('[data-vg="e7"]').count() == 0, "Suche nach dem Objektnamen findet den Vorgang", pt.inner_text('[data-teil="vorgaenge"]'))
            pt.fill("#me-suche", ""); pt.wait_for_timeout(500)
            # Klick auf die dringende Aufgabe → Phase
            pt.locator('[data-teil="dringend"] a', has_text="Melder tauschen").click(); pt.wait_for_timeout(500)
            L.pruefe(pt.evaluate("location.hash").startswith("#/auftrag/au7/phase-p7"), "Klick auf dringende Aufgabe → #/auftrag/au7/phase-p7", pt.evaluate("location.hash"))
            # Marke im Kopf führt zu „Mein Bereich“; Aufruf ohne Adresse ebenso
            pt.locator(".kopf a.marke").click(); warte(pt, "location.hash === '#/mein'", 3000)
            L.pruefe(pt.evaluate("location.hash") == "#/mein", "„BMA Servicebuch“ im Kopf → #/mein")
            pt.goto(U.host + "/"); pt.wait_for_selector('#haupt [data-teil="termine"]')
            L.pruefe(pt.evaluate("location.hash") == "#/mein", "Aufruf ohne Adresse → #/mein", pt.evaluate("location.hash"))
            pt.goto(U.host + "/#/"); pt.wait_for_selector("#ue-suche")
            L.pruefe(pt.locator("h1", has_text="Übersicht").count() == 1, "#/ bleibt die Übersicht")
            # Handy: kein waagerechter Überlauf
            pt.set_viewport_size({"width": 390, "height": 844}); pt.goto(U.host + "/#/mein"); pt.wait_for_selector('#haupt [data-vg="e7"]'); pt.wait_for_timeout(300)
            w = pt.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
            L.pruefe(w[0] <= w[1], "390 px: kein waagerechter Überlauf", w)
            L.pruefe(not pt.fehler, "Mein Bereich: keine Skriptfehler", pt.fehler)
            pt.close()
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
