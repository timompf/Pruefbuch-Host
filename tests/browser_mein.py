"""Browsertest – Paket C der Liste vom 14.12.2026 (Mein Bereich, Pausieren, Zeiten vor Ort, Priorität).
Aufruf: python tests/browser_mein.py [pausieren]   (weitere Teile: beenden, zeiten, prio, seite)
  Mehrere Teile: python tests/browser_mein.py prio zeiten"""
import sys, os, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, daten_auf, aufbauen, browser, hol, liste, speichere, warte, ok, vorgang_offen, unterschrift_spaeter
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
    {"id": "pb1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": 2026, "quartal": 1, "tage": [HEUTE], "datum": HEUTE, "status": "laufend", "techniker": ["Ada Admin"], "vo_b1": offen, "pausiert": False}},
    {"id": "pf1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": 2026, "quartal": 2, "tage": [HEUTE], "datum": HEUTE, "status": "laufend", "techniker": ["Ada Admin"], "kopf": {}, "punkte": {}, "netz": {}, "steuer": {}, "geraete": {}, "abgestellt": {}, "vo_f1": offen, "pausiert": False}},
    {"id": "ib1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Inbetriebnahme", "jahr": 2026, "tage": [HEUTE], "datum": HEUTE, "status": "laufend", "techniker": ["Ada Admin"], "vo_i1": offen, "pausiert": False}},
    {"id": "es1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "art": "stoerung", "titel": "Ohne Auftrag", "datum": HEUTE, "status": "offen", "techniker": "Ada Admin", "vo_e1": offen, "pausiert": False}},
    {"id": "au8", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-8", "titel": "Wird fertig", "datum": "2026-12-01", "status": "offen", "positionen": [], "vo_f1": offen, "pausiert": False}},
    {"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Wird archiviert", "datum": "2026-12-01", "status": "offen", "positionen": [], "vo_g1": offen, "pausiert": False}},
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
            pg.wait_for_selector("dialog[open]"); ok(pg); pid = vorgang_offen(pg); r = hol(pg, pid)
            # Lastenheft 16.12.2026 (1.0a): die Wartung hängt an einem internen Auftrag; die Zeiten vor Ort stehen dort (wie bei den Phasen)
            aid = r.get("auftrag"); au = hol(pg, aid) if aid else {}; E = list(vo(au).values())
            L.pruefe(au.get("intern") and len(E) == 1 and E[0]["datum"] == HEUTE and E[0]["bis"] == "" and E[0]["techniker"] == "Ada Admin" and au.get("pausiert") is False and r["status"] == "laufend", "Wartung starten: interner Auftrag mit vo-Eintrag von heute, pausiert:false, Status laufend", [r, au])
            pg.wait_for_selector('.titelzeile [data-a="voPause"]')
            L.pruefe("Zeit pausieren" in " ".join(pg.inner_text('.titelzeile [data-a="voPause"]').split()) and pg.locator('[data-a="voWeiter"]').count() == 0, "Kopf zeigt „⏸ Zeit pausieren“", pg.inner_text('.titelzeile [data-a="voPause"]'))
            # Pausieren → Stundendialog wie bei jeder Phase, danach bis gesetzt, pausiert, Kopf zeigt Fortsetzen
            pg.click('.titelzeile [data-a="voPause"]'); pg.wait_for_selector("dialog[open] #vs-std"); ok(pg); pg.wait_for_selector('.titelzeile [data-a="voWeiter"]')
            au = hol(pg, aid); E = list(vo(au).values())
            L.pruefe(len(E) == 1 and E[0]["bis"] != "" and au["pausiert"] is True and hol(pg, pid)["status"] == "laufend", "Pausieren: bis gesetzt, pausiert:true, Status bleibt laufend", au)
            L.pruefe(pg.inner_text('.titelzeile [data-a="voWeiter"]').split() == ["▶", "Zeit", "fortsetzen"], "Kopf zeigt „▶ Zeit fortsetzen“", pg.inner_text(".titelzeile"))
            # wieder öffnen: weiter „Fortsetzen“; Bearbeiten ohne Fortsetzen schreibt keinen Eintrag
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); pg.goto(U.host + "/#/pruefung/%s/kopf" % pid); pg.wait_for_selector('.titelzeile [data-a="voWeiter"]')
            speichere(pg, "pruefung", pid, {"tage": ["2026-12-01"]}); pg.wait_for_selector('.titelzeile [data-a="voWeiter"]')
            L.pruefe(len(vo(hol(pg, aid))) == 1, "pausierter Vorgang: Ansehen und Bearbeiten legen keinen Eintrag an")
            pg.click('.titelzeile [data-a="voWeiter"]'); pg.wait_for_selector('.titelzeile [data-a="voPause"]')
            au = hol(pg, aid); E = [e for e in vo(au).values() if e["bis"] == ""]
            L.pruefe(len(vo(au)) == 2 and len(E) == 1 and au["pausiert"] is False, "Fortsetzen: neuer Eintrag, pausiert:false", au)
            # Fix-Runde 1, Nr. 2: ohne Pausieren abschließen → der eigene offene Eintrag von heute wird geschlossen (jetzt am internen Auftrag)
            pg.goto(U.host + "/#/pruefung/%s/abschluss" % pid); pg.wait_for_selector('[data-a="prAbschliessen"]')
            speichere(pg, "pruefung", pid, {"zustand": "Anlage betriebsbereit"}); pg.wait_for_selector('[data-a="prAbschliessen"]')
            pg.click('[data-a="prAbschliessen"]'); ok(pg); unterschrift_spaeter(pg)   # 16.12.2026 (2.8): Unterschrift später
            L.pruefe(hol(pg, pid)["status"] == "abgeschlossen" and all(e["bis"] for e in vo(hol(pg, aid)).values()), "Abschließen ohne Pausieren: Eintrag hat „bis“", [hol(pg, pid)["status"], vo(hol(pg, aid))])
            L.pruefe(hol(pg, aid).get("status") == pg.evaluate("async () => (await import('./js/fach.js')).listen().auftragstatus.at(-1)"), "letzter Vorgang abgeschlossen → interner Auftrag fertig", hol(pg, aid).get("status"))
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
            # Abschluss-Review C: Fortsetzen am Auftrag trägt heute in meine laufenden Prüfungsphasen des Auftrags ein (pa: IBN, laufend, Ada Admin)
            L.pruefe(HEUTE in hol(pg, "pa")["tage"] and "2026-12-02" in hol(pg, "pa")["tage"], "Fortsetzen am Auftrag: heute in tage der eigenen laufenden Prüfungsphase", hol(pg, "pa"))
            # Fix-Runde 1, Nr. 3: Kopf aus Sicht des Technikers – eigener Eintrag offen → „Pausieren“, auch wenn ein anderer pausiert hat
            pg.goto(U.host + "/#/auftrag/au3/uebersicht"); pg.wait_for_selector("#au-auftragsdaten")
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
            # Abschluss-Review C: Vorgang für einen anderen Techniker anlegen (Büro) → kein Vor-Ort-Eintrag in meinem Namen
            zu = {k: dict(e, bis=e["bis"] or "23:59") for k, e in vo(hol(pg, "au2")).items()}
            speichere(pg, "auftrag", "au2", {**zu, "pausiert": True})   # eigenen Eintrag schließen: sonst setzte Starten nur pausiert:false
            n_vo = len(vo(hol(pg, "au2")))
            pg.evaluate("async () => { const m = await import('./js/einsatz.js'); m.einsatzNeu('a1', { art: 'stoerung', auftrag: 'au2', titel: 'Für Bert', techniker: 'Bert Zwei' }); }")
            pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "location.hash.includes('/phase-') || location.hash.startsWith('#/einsatz/')")
            es = [x for x in liste(pg, "einsatz") if x.get("titel") == "Für Bert"]
            L.pruefe(len(es) == 1 and es[0]["techniker"] == "Bert Zwei" and len(vo(hol(pg, "au2"))) == n_vo and hol(pg, "au2")["pausiert"] is True and not vo(es[0]), "Einsatz für anderen Techniker: kein vo_-Eintrag, Auftrag bleibt pausiert", [hol(pg, "au2"), es])
            pg.evaluate("async () => { const m = await import('./js/pruefung.js'); m.pruefungStarten('a2', 'Wartung'); }")
            pg.wait_for_selector("dialog[open] #f-techniker"); pg.fill("dialog[open] #f-techniker", "Bert Zwei"); ok(pg); pf = hol(pg, vorgang_offen(pg))
            L.pruefe(pf["techniker"] == ["Bert Zwei"] and not vo(pf) and "pausiert" not in pf, "Prüfung für anderen Techniker: kein vo_-Eintrag", pf)
            # Übersicht ohne gelben Hinweis „Laufende Prüfungen“
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche")
            L.pruefe(pg.locator(".karte.hinweis", has_text="Laufende Prüfungen").count() == 0, "Übersicht ohne Hinweis „Laufende Prüfungen“")
        if teil("beenden"):
            # P1.9: je ein Pfad von vorgangBeenden schließt den offenen Eintrag von heute (bis gesetzt)
            geschl = lambda r: all(e["bis"] for e in vo(r).values())
            # Abbruch einer eigenständigen Prüfung
            pg.goto(U.host + "/#/pruefung/pb1/abschluss"); pg.wait_for_selector('.phasenkopf details.punkte')   # 30.12.2026 (gewollt): „Abbrechen“ liegt auch ohne Auftrag unter „⋯“
            pg.click('.phasenkopf details.punkte > summary'); pg.click('[data-a="prAbbrechen"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            r = hol(pg, "pb1"); L.pruefe(r["status"] == "abgebrochen" and geschl(r) and len(vo(r)) == 1, "Abbruch: offener Eintrag geschlossen", r)
            # IBN abbrechen
            pg.goto(U.host + "/#/ibn/ib1/abschluss"); pg.wait_for_selector('.phasenkopf details.punkte')
            pg.click('.phasenkopf details.punkte > summary'); pg.click('[data-a="ibVerwerfen"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            r = hol(pg, "ib1"); L.pruefe(r["status"] == "abgebrochen" and geschl(r), "IBN abbrechen: offener Eintrag geschlossen", r)
            # Einsatz ohne Auftrag (Abschluss verlangt Unterschriften: hier der Aufruf, den esAbschluss macht)
            pg.goto(U.host + "/#/einsatz/es1"); pg.wait_for_selector("#haupt h1")
            pg.evaluate("async () => (await import('./js/vorortui.js')).vorgangBeenden('einsatz', 'es1')")
            r = hol(pg, "es1"); L.pruefe(geschl(r) and len(vo(r)) == 1, "Einsatz: offener Eintrag geschlossen", r)
            # Auftrag fertig: Status auf den letzten Eintrag der Statusliste
            pg.goto(U.host + "/#/auftrag/au8/uebersicht"); pg.wait_for_selector('[data-a="auftragBearb"]')
            pg.click('[data-a="auftragBearb"]'); pg.wait_for_selector("dialog[open] #f-status")
            pg.select_option("dialog[open] #f-status", index=pg.locator("dialog[open] #f-status option").count() - 1); ok(pg)
            warte(pg, "!document.querySelector('dialog[open] #f-status')")
            pg.wait_for_timeout(500)
            r = hol(pg, "au8"); L.pruefe(geschl(r) and len(vo(r)) == 1, "Auftrag fertig: offener Eintrag geschlossen", r)
            # Archivieren in der Auftragsliste
            pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.click('tr[data-auftrag="au9"] .za-mehr summary'); pg.wait_for_selector('[data-a="auftragArchiv"][data-id="au9"]')
            pg.click('[data-a="auftragArchiv"][data-id="au9"]'); pg.wait_for_selector("dialog[open]"); ok(pg); pg.wait_for_timeout(500)   # 27.12.2026: offener Auftrag wird erst nach Rückfrage archiviert
            r = hol(pg, "au9"); L.pruefe(r.get("archiv") is True and geschl(r), "Archiv: offener Eintrag geschlossen", r)
            # Abschluss einer eigenständigen Prüfung schließt auch fremde offene Einträge
            pid = "pf1"   # eigene Prüfung: unabhängig von den Teilen davor (an a2 läuft nach „pausieren“ schon eine, dann öffnet pruefungStarten keinen Dialog)
            speichere(pg, "pruefung", pid, {"vo_fremd": {"datum": "2026-12-14", "von": "08:00", "bis": "", "techniker": "Bert Zwei"}, "zustand": "Anlage betriebsbereit"})
            pg.goto(U.host + "/#/pruefung/%s/abschluss" % pid); pg.wait_for_selector('[data-a="prAbschliessen"]')
            pg.click('[data-a="prAbschliessen"]'); ok(pg); unterschrift_spaeter(pg); warte(pg, "!document.querySelector('dialog[open]')")
            r = hol(pg, pid)
            L.pruefe(r["status"] == "abgeschlossen" and len(vo(r)) == 2 and geschl(r) and vo(r)["vo_fremd"]["techniker"] == "Bert Zwei", "Abschluss: auch der offene Eintrag eines anderen Technikers geschlossen", r)
        if teil("zeiten"):
            speichere(pg, "auftrag", "au1", {"vo_x1": offen, "pausiert": False})   # Stand vor dem Teil: „pausieren“ hat x1 geschlossen
            pg.goto(U.host + "/#/auftrag/au4/zeiten"); pg.wait_for_selector("#vo-zeiten-karte")
            # 30.12.2026 (gewollt): je Tag und Techniker eine Zeile, die Einträge klappen darunter auf; Summe neben der Überschrift
            T = "#vo-zeiten-karte"; tag = lambda i: pg.locator(f'{T} .vo-tag', has=pg.locator(f'[data-vo="{i}"]')); zeile = lambda i: tag(i).locator(".sl-kopf").inner_text()
            def auf(i):
                k = tag(i).locator(".sl-kopf")
                if k.get_attribute("aria-expanded") != "true": k.click()
            def stift(i): auf(i); pg.click(f'{T} [data-vo="{i}"] [data-a="voBearb"]'); pg.wait_for_selector("dialog[open] #vz-bis")
            L.pruefe([x.strip() for x in pg.locator(T + " .sl-kopfzeile span").all_inner_texts()][:6] == ["Datum", "Techniker", "Zeiten", "vor Ort", "Stunden", "Schritt"], "Spalten", pg.inner_text(T + " .sl-kopfzeile"))
            L.pruefe("läuft" in zeile("za") and "Ende fehlt" in zeile("zd") and "fehlen ⚠" in zeile("zb") and "⚠" not in zeile("zc") and "1 h" in zeile("zc"), "läuft / Ende fehlt ⚠ / fehlen ⚠ bei fehlenden Stunden", pg.inner_text(T))
            L.pruefe(tag("zd").locator(".sl-zelle b").count() == 0 and "Bert <b>Zwei</b>" in zeile("zd"), "Techniker wird maskiert ausgegeben")
            L.pruefe(tag("zd").locator(".sl-bearb").inner_text() == "Ende eintragen" and tag("zb").locator(".sl-bearb").inner_text() == "" and not pg.is_visible(T + ' [data-vo="zb"]'), "vergessenes Ende: Knopf direkt in der Zeile; Einträge sind zugeklappt")
            fuss = pg.inner_text(T + " #vo-summe")
            L.pruefe(fuss == "3:30 h · 1 h gebucht", "Summe 3:30 h · 1 h gebucht", fuss)
            stift("zb")
            L.pruefe(pg.input_value("#vz-datum") == "2026-12-05" and pg.input_value("#vz-von") == "08:00" and pg.input_value("#vz-bis") == "10:30" and pg.input_value("#vz-techniker") == "Ada Admin", "Dialog mit den Werten des Eintrags")
            pg.fill("#vz-bis", "11:30"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            pg.wait_for_function("document.querySelector('#vo-zeiten-karte [data-vo=zb]').textContent.includes('3:30')")
            au = hol(pg, "au4")
            L.pruefe(au["vo_zb"]["bis"] == "11:30" and au["vo_za"] == offen and au["vo_zc"]["bis"] == "09:00", "✎ ändert nur das eigene vo_<id>", au)
            L.pruefe("4:30 h" in pg.inner_text("#vo-summe"), "Summe neu", pg.inner_text("#vo-summe"))
            # Ende vor Beginn: im Dialog abgewiesen (27.12.2026); ältere Einträge mit solchen Zeiten bleiben als fehlerhaft gekennzeichnet
            stift("zb")
            pg.fill("#vz-bis", "07:00"); ok(pg); pg.wait_for_selector("dialog[open] p.fehler")
            L.pruefe("nach dem Beginn" in pg.inner_text("dialog[open] p.fehler") and hol(pg, "au4")["vo_zb"]["bis"] == "11:30", "Ende vor dem Beginn abgewiesen"); pg.click("dialog[open] [data-zu]")
            speichere(pg, "auftrag", "au4", {"vo_zb": {**hol(pg, "au4")["vo_zb"], "bis": "07:00"}})
            pg.wait_for_selector(f'{T} [data-vo="zb"].fehlerhaft')
            L.pruefe("1:00 h" in pg.inner_text("#vo-summe"), "fehlerhafte Zeile zählt nicht in die Summe")
            # P1.9: Eintrag löschen über ✎ (Rückfrage), Abbrechen ändert nichts
            stift("zc")
            pg.click("dialog[open] [data-zu]"); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(not hol(pg, "au4")["vo_zc"].get("weg") and pg.locator(T + ' [data-vo="zc"]').count() == 1, "Abbrechen: Eintrag bleibt")
            stift("zc")
            pg.click("dialog[open] [data-vo-loeschen]"); pg.wait_for_selector("dialog[open] .primaer:has-text('Löschen')")
            L.pruefe("Eintrag löschen?" in pg.inner_text("dialog[open] h2"), "Rückfrage „Eintrag löschen?“", pg.inner_text("dialog[open]"))
            ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            pg.wait_for_function("!document.querySelector('#vo-zeiten-karte [data-vo=zc]')")
            zc = hol(pg, "au4")["vo_zc"]
            L.pruefe(zc.get("weg") is True and zc["von"] == "08:00" and zc["techniker"] == "Ada Admin", "gelöscht: {…eintrag, weg: true}", zc)
            # Auftragsliste: Marke „dringend“ (Priorität Hoch) und Frist
            speichere(pg, "auftrag", "au3", {"prioritaet": "Hoch", "frist": "2026-12-20"})
            pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector("table.k-auftrag .za-mehr")
            zl = pg.locator("table.k-auftrag tbody tr", has_text="A-3").first.inner_text()
            L.pruefe("dringend" in zl and "20.12.2026" in zl, "Auftragsliste: Marke „dringend“ und Frist", zl)
            # Phase: Tabelle des Auftrags
            # 16.12.2026 (1.0b): Zeiten gehören dem Auftrag; der alte Abschnitt der Phase öffnet Auftrag › Zeiten (gefiltert auf die Phase)
            pg.goto(U.host + "/#/auftrag/au1/phase-pa/zeiten"); warte(pg, "location.hash === '#/auftrag/au1/zeiten/pa'")
            pg.goto(U.host + "/#/auftrag/au1/zeiten"); pg.wait_for_selector("#vo-zeiten-karte")
            L.pruefe("läuft" in pg.text_content("#vo-zeiten-karte [data-vo=x1]"), "Auftrag › Zeiten zeigt die Tabelle des Auftrags")
            # Prüfung im Auftrag: Kopfdaten
            pg.goto(U.host + "/#/auftrag/au4/phase-pw/kopf"); pg.wait_for_selector("#vo-zeiten-karte")
            L.pruefe(pg.locator("#vo-zeiten-karte [data-vo=za]").count() == 1, "Prüfung im Auftrag: Kopfdaten zeigen die Einträge des Auftrags")
            # eigenständige Prüfung: ohne Spalte „Stunden“
            pg.goto(U.host + "/#/pruefung/ps/kopf"); pg.wait_for_selector("#vo-zeiten-karte")
            L.pruefe(pg.locator("#vo-zeiten-karte [data-vo=s1]").count() == 1 and "Stunden" not in pg.inner_text("#vo-zeiten-karte .sl-kopfzeile") and "⚠" not in pg.inner_text("#vo-zeiten-karte"), "eigenständige Prüfung: keine Spalte „Stunden“", pg.inner_text("#vo-zeiten-karte"))
            stift("s1")
            pg.fill("#vz-bis", "10:30"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(hol(pg, "ps")["vo_s1"]["bis"] == "10:30", "Prüfung: ✎ schreibt am eigenen Vorgang")
            # Zeiten vor Ort auch in der Ansicht einer abgeschlossenen eigenständigen Prüfung bzw. IBN (nur lesen)
            for pid_, eid, std in (("pc", "c1", "1:30"), ("ic", "i1", "2:00")):
                pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); pg.goto(U.host + "/#/pruefung/%s" % pid_); pg.wait_for_selector("iframe.protokoll, #ib-protokoll")   # 16.12.2026 (2.6): IBN ohne altes Protokoll
                T = "#vo-zeiten-karte"; pg.wait_for_selector(T + ' [data-vo="%s"]' % eid, timeout=3000, state="attached")
                L.pruefe(std in pg.text_content(T + ' [data-vo="%s"]' % eid) and std + " h" in pg.inner_text(T + " #vo-summe") and pg.locator(T + " [data-a=voBearb]").count() == 0, "abgeschlossen (%s): Zeiten vor Ort nur lesen, ohne ✎" % pid_, pg.inner_text(T))
        if teil("prio"):
            # Dialog: vorhandene Priorität (Niedrig · Mittel · Hoch) und neue Frist, beide optional; Speichern ohne Angaben geht
            pg.goto(U.host + "/#/auftrag/au5/uebersicht"); pg.wait_for_selector("#au-auftragsdaten"); daten_auf(pg)   # 29.12.2026: Auftragsdaten sind eingeklappt, Dringendes und Frist stehen zusätzlich im Titel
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
            pg.goto(U.host + "/#/auftrag/au5/uebersicht"); pg.wait_for_selector("#au-auftragsdaten"); pg.click('[data-a="auftragBearb"]'); pg.wait_for_selector("dialog[open] #f-prioritaet")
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
            pt.wait_for_selector('#haupt [data-mein="e7"]')
            T = pt.evaluate("[...document.querySelectorAll('#haupt [data-teil]')].map(e => e.dataset.teil)")
            L.pruefe(T == ["heute", "termine", "dringend", "auftraege", "wartungen", "kunden"], "Abschnitte: Heute (seit 19.12.2026), Termine, Dringend, Aufträge (ohne „Vorgänge“ seit 29.12.2026), Wartungen, Kunden", T)   # Auftragskette Stufe 1 (19.12.2026, gewollte Änderung)
            h2 = [x.strip() for x in pt.locator("#haupt [data-teil] h2").all_inner_texts()]
            L.pruefe(h2[0].startswith("Heute") and h2[1] == "Meine nächsten Termine" and "Dringend" in h2[2] and h2[3].startswith("Meine Aufträge") and "Meine Kunden" in h2[5], "Überschriften", h2)
            L.pruefe(pt.locator('[data-teil="termine"] a[href="#/kalender"]').count() >= 1 and "BMZ Seite" in pt.inner_text('[data-teil="termine"]'), "Termin mit Anlage, „alle“ führt in den Kalender", pt.inner_text('[data-teil="termine"]'))
            L.pruefe("pausiert" in pt.inner_text('[data-mein="e7"]') and "pausiert" not in pt.inner_text('[data-mein="e8"]'), "pausierter Vorgang mit „pausiert“", [pt.inner_text('[data-mein="e7"]'), pt.inner_text('[data-mein="e8"]')])
            L.pruefe(pt.locator('[data-mein="px"] a[href="#/auftrag/-/phase-px"]').count() == 1, "verwaiste Prüfung mit Link", pt.inner_html('[data-teil="auftraege"]')[:400])
            d = pt.inner_text('[data-teil="dringend"]')
            L.pruefe("A-77" in d and "Melder tauschen" in d and "Seitenkunde AG" in d and "BMZ Seite" in d, "Dringend: Auftrag, Aufgabe, überfällige Wartung, Kunde", d)
            L.pruefe("Seitenkunde AG" in pt.inner_text('[data-teil="kunden"]') and pt.locator('[data-teil="kunden"] a[href="#/kunde/k7"]').count() == 1, "Meine Kunden über den Alias", pt.inner_text('[data-teil="kunden"]'))
            L.pruefe("A-77" in pt.inner_text('[data-teil="auftraege"]') and "Hoch" in pt.inner_text('[data-teil="auftraege"]'), "Meine Aufträge mit Priorität", pt.inner_text('[data-teil="auftraege"]'))
            # 29.12.2026: je Auftrag eine Zeile, nicht je Vorgang; Stand und Filter wie die Marke am Auftrag
            L.pruefe(pt.locator('[data-mein="au7"]').count() == 1 and pt.locator('[data-mein="p7"]').count() == 0 and pt.locator('#me-au li[data-mein]').count() == 4, "Auftrag mit laufender Wartung: eine Zeile, der Vorgang steht nicht für sich", pt.inner_text("#me-au"))
            L.pruefe("Wartung" in pt.inner_text('[data-mein="au7"] .ma-schritte') and pt.inner_text('[data-mein="au7"] .au-ablaufstand') == "läuft", "Zeile zeigt den laufenden Schritt und den Ablaufstand", pt.inner_text('[data-mein="au7"]'))
            L.pruefe(pt.evaluate("[...document.querySelectorAll('[data-c=meStand] option')].map(o => o.value)") == ["alle", "arbeit", "pausiert", "geplant", "gemeldet"] and pt.input_value('[data-c="meStand"]') == "alle", "Filter Stand wie der Ablaufstand (Vorgabe alle)")
            speichere(pt, "auftrag", "au7g", {"anlage": "a7", "anlagen": ["a7"], "nummer": "A-78", "titel": "Geplant", "datum": HEUTE, "techniker": "T. Tech", "positionen": []}); pt.wait_for_timeout(300)
            da = lambda i: pt.locator('[data-mein="%s"]' % i).count()
            pt.select_option('[data-c="meStand"]', "geplant"); pt.wait_for_timeout(300)
            L.pruefe([da(i) for i in ("au7g", "au7", "e8")] == [1, 0, 0], "Filter „Geplant“: nur nicht begonnene Aufträge", pt.inner_text("#me-au"))
            pt.select_option('[data-c="meStand"]', "pausiert"); pt.wait_for_timeout(300)
            L.pruefe([da(i) for i in ("e7", "e8", "px", "au7")] == [1, 0, 0, 0], "Filter „Pausiert“ blendet laufende aus")
            speichere(pt, "auftrag", "au7", {"pausiert": True, "vo_x": {"datum": HEUTE, "von": "07:00", "bis": "08:00", "techniker": "Tom Tech", "vorgang": "p7"}}); pt.wait_for_timeout(400)
            L.pruefe(da("au7") == 1 and "pausiert" in pt.inner_text('[data-mein="au7"]'), "pausierter Auftrag: sichtbar unter „Pausiert“", pt.inner_text("#me-au"))
            pt.select_option('[data-c="meStand"]', "alle"); pt.select_option('[data-c="meArt"]', "einsatz"); pt.wait_for_timeout(300)
            L.pruefe([da(i) for i in ("e7", "e8", "au7", "px")] == [1, 1, 0, 0], "Filter „Mit Einsatz“", pt.inner_text("#me-au"))
            pt.select_option('[data-c="meArt"]', ""); pt.wait_for_timeout(300)
            pt.locator('[data-mein="au7"] .ma-stand').click(); warte(pt, "location.hash === '#/auftrag/au7'", 3000); L.gut("Klick auf die Zeile öffnet den Auftrag")
            pt.goto(U.host + "/#/mein"); pt.wait_for_selector('#haupt [data-mein="e7"]')
            # Suche nach dem Kundennamen; Fokus bleibt im Suchfeld
            pt.click("#me-suche"); pt.keyboard.type("Anderer Kun", delay=40); pt.wait_for_timeout(600)
            L.pruefe(pt.locator('[data-mein="e8"]').count() == 1 and pt.locator('[data-mein="e7"]').count() == 0, "Suche nach dem Kundennamen findet ihn", pt.inner_text('[data-teil="auftraege"]'))
            L.pruefe(pt.evaluate("document.activeElement && document.activeElement.id") == "me-suche" and pt.input_value("#me-suche") == "Anderer Kun", "Suchfeld behält den Fokus beim Tippen", pt.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 80)"))
            # Fix-Runde 1: Suche nach dem Objektnamen (Anzeige bleibt kurz)
            pt.fill("#me-suche", "Anderes Objekt"); pt.wait_for_timeout(500)
            L.pruefe(pt.locator('[data-mein="e8"]').count() == 1 and pt.locator('[data-mein="e7"]').count() == 0, "Suche nach dem Objektnamen findet den Vorgang", pt.inner_text('[data-teil="auftraege"]'))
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
            # Abschluss-Review C: „Dringend“ und „Meine fälligen Wartungen“ höchstens 20 Einträge, dann „alle anzeigen (N)“
            viele = [{"id": "aw%d" % i, "art": "anlage", "basis": 0, "felder": {"objekt": "o7", "kunde": "k7", "typ": "BMA", "bez": "BMZ Viele %d" % i, "techniker": "T. Tech", "soll": [True] * 4, "intervall": 3, "start": 1, "gruppen": []}} for i in range(22)]
            U.sync(U.host, U.A, *viele)
            pt.reload(); pt.wait_for_selector('#haupt h1')
            for _ in range(100):
                if pt.evaluate("async () => !!(await import('./js/speicher.js')).hol('aw21')"): break
                time.sleep(0.1)
            pt.goto(U.host + "/#/"); pt.wait_for_selector("#ue-suche"); pt.goto(U.host + "/#/mein"); pt.wait_for_selector('#haupt [data-teil="wartungen"]')
            for teil_, attr in (("dringend", "data-dringend"), ("wartungen", "data-wartung")):
                n = pt.locator('[data-teil="%s"] li[%s]' % (teil_, attr)).count(); kn = pt.locator('[data-teil="%s"] [data-a="meAlle"]' % teil_)
                L.pruefe(n == 20 and kn.count() == 1, "%s: 20 Einträge und Knopf „alle anzeigen“" % teil_, n)
                m = __import__("re").search(r"alle anzeigen \((\d+)\)", kn.inner_text() if kn.count() else "")
                gesamt = int(m.group(1)) if m else 0
                L.pruefe(gesamt >= 23, "%s: Knopf nennt die Gesamtzahl" % teil_, kn.inner_text() if kn.count() else "")
                if kn.count(): kn.click(); pt.wait_for_timeout(300)
                L.pruefe(pt.locator('[data-teil="%s"] li[%s]' % (teil_, attr)).count() == gesamt and pt.locator('[data-teil="%s"] [data-a="meAlle"]' % teil_).count() == 0, "%s: aufgeklappt alle %d" % (teil_, gesamt))
            pt.goto(U.host + "/#/"); pt.wait_for_selector("#ue-suche"); pt.goto(U.host + "/#/mein"); pt.wait_for_selector('#haupt [data-teil="wartungen"]')
            L.pruefe(pt.locator('[data-teil="dringend"] [data-a="meAlle"]').count() == 0 and pt.locator('[data-teil="dringend"] li[data-dringend]').count() > 20, "aufgeklappt bleibt beim Seitenwechsel")
            # Handy: kein waagerechter Überlauf
            pt.set_viewport_size({"width": 390, "height": 844}); pt.goto(U.host + "/#/mein"); pt.wait_for_selector('#haupt [data-mein="e7"]'); pt.wait_for_timeout(300)
            w = pt.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
            L.pruefe(w[0] <= w[1], "390 px: kein waagerechter Überlauf", w)
            L.pruefe(not pt.fehler, "Mein Bereich: keine Skriptfehler", pt.fehler)
            pt.close()
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
