"""Browsertest – Paket C der Liste vom 14.12.2026 (Mein Bereich, Pausieren, Zeiten vor Ort, Priorität).
Aufruf: python tests/browser_mein.py [pausieren]   (weitere Teile folgen: zeiten, prio, seite)"""
import sys, os, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok

L = Lauf("Mein Bereich (Paket C)")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
HEUTE = time.strftime("%Y-%m-%d")
offen = {"datum": HEUTE, "von": "00:00", "bis": "", "techniker": "Ada Admin"}   # 00:00: die Dauer bis jetzt ist nie negativ
U = aufbauen(weitere=(
    {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "BMA", "name": "BMZ Lager", "anr": "4712", "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Lager", "melder": [{"nr": 1}]}]}},
    {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-1", "titel": "Umbau", "datum": "2026-12-01", "status": "offen", "positionen": [], "vo_x1": offen, "pausiert": False}},
    {"id": "pa", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-02"], "datum": "2026-12-02", "status": "laufend", "techniker": ["Ada Admin"]}},
    {"id": "pz", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "Wartung", "jahr": 2026, "quartal": 4, "tage": ["2026-12-03"], "datum": "2026-12-03", "status": "abgeschlossen", "techniker": ["Ada Admin"]}},
    {"id": "au3", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-3", "titel": "Zwei Techniker", "datum": "2026-12-01", "status": "offen", "positionen": [], "vo_z1": offen, "vo_z2": {"datum": HEUTE, "von": "00:00", "bis": "00:01", "techniker": "Bert Zwei"}, "pausiert": True}},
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
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
