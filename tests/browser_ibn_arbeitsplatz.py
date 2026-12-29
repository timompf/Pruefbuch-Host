"""Browsertest 1.7.0: Inbetriebnahme als Arbeitsplatz – Reiter, Entwurf (A2), Notizen (A4), Prüfung per Matrix (A5), Abschluss (A7).
Aufruf: python tests/browser_ibn_arbeitsplatz.py"""
import os, sys, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, ibn_starten, sync_playwright, expect, ibn_zu

L = Lauf("IBN-Arbeitsplatz")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        pid = ibn_starten(pg)
        # ---------------- A2: Reiter und Entwurf
        pg.wait_for_selector("#ph-abschnitte a")   # 16.12.2026 (1.0a): IBN als Phase des internen Auftrags
        nav = " ".join(pg.locator("#ph-abschnitte a").evaluate_all("l => l.map(e => e.textContent)"))
        L.pruefe(all(x in nav for x in ("Angaben", "Anlage", "Bericht")), "Abschnitte Angaben (bisher „Überblick“, Auftragskette Stufe 1 (19.12.2026, gewollte Änderung)) · Anlage · Bericht vorhanden", nav)
        ibn_zu(pg, "anlage"); pg.click('#ia-reiter [data-r="mg"]'); pg.wait_for_selector("#ia-matrix")
        L.pruefe(pg.locator('#ia-matrix .mzeile[data-mg="1"] .marke').first.inner_text() == "Bestand", "MG 1 mit Marke „Bestand“")
        L.pruefe(pg.locator('#ia-matrix .mz.ent-bestand').count() == 3, "drei Bestandsmelder gesperrt")
        pg.click('[data-a="iaGruppeNeu"]'); pg.fill("dialog[open] #f-mg", "2"); pg.fill("dialog[open] #mw-bis", "4"); ok(pg)
        expect(pg.locator('#ia-matrix .mzeile[data-mg="2"] .mz.ent-neu')).to_have_count(4); L.gut("Gruppe 2 im Entwurf mit vier neuen Meldern")
        pg.click('#ia-matrix [data-k="1/2"]')
        expect(pg.locator('#ia-matrix [data-k="1/2"]')).to_have_class(re.compile("ent-umbau")); L.gut("„in Inbetriebnahme holen“ an 1/2 → in Umbau")
        a = hol(pg, "a1"); pr = hol(pg, pid)
        L.pruefe([g["mg"] for g in a["gruppen"]] == [1] and len(a["gruppen"][0]["melder"]) == 3, "a.gruppen bleibt unverändert", a["gruppen"])
        L.pruefe("eg_1" in pr and "eg_2" in pr and pr["eg_1"]["melder"]["2"]["status"] == "umbau" and len(pr["eg_2"]["melder"]) == 4, "IBN hat getrennte Felder eg_1 und eg_2", list(k for k in pr if k.startswith("eg_")))
        pg.click('#ia-reiter [data-r="netz"]'); pg.click('[data-a="iaListeNeu"][data-l="netz"]'); pg.fill("dialog[open] #f-ort", "UV 2. OG"); ok(pg)
        expect(pg.locator('.sl[data-liste="netz"]')).to_contain_text("UV 2. OG"); L.gut("Netzteil im Entwurf angezeigt"); pg.click('#ia-reiter [data-r="mg"]')
        L.pruefe(len(hol(pg, "a1")["netz"]) == 1, "Netzteil im Entwurf nicht in a.netz")
        pg.click('[data-a="iaHolen"]'); pg.click('dialog[open] .gwchip[data-mg="1"]'); pg.check('dialog[open] input[name="ih-melder"][value="nur"]'); pg.fill("dialog[open] #ih-von", "3"); pg.select_option("dialog[open] #f-art", "getauscht"); ok(pg)
        expect(pg.locator('#ia-matrix [data-k="1/3"]')).to_have_class(re.compile("ent-getauscht")); L.gut("Melder per Dialog als getauscht gekennzeichnet")
        if os.environ.get("IBN_TEIL") == "A2":
            raise SystemExit
        # ---------------- A4: Notizen
        ibn_zu(pg, "kopf"); L.pruefe(pg.locator("#ib-notizen").count() == 0, "IBN mit Auftrag: keine Notizkarte in den Angaben (29.12.2026)"); pg.evaluate("() => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/notizen'); }"); pg.wait_for_selector("#au-notizen")
        # 16.12.2026 (1.0a): die IBN hat einen (internen) Auftrag – To-dos stehen dort unter „Aufgaben“, die Notiz-Art „To-do“ entfällt hier
        L.pruefe(pg.locator('#au-notizen [name=nz-art][value="todo"]').count() == 0, "IBN mit Auftrag: keine Notiz-Art To-do (Aufgaben im Auftrag)")
        for art, text in (("frei", "Schlüssel beim Hausmeister"), ("protokoll", "Melder 3/4 neu beschriftet")):
            pg.check('#au-notizen [name=nz-art][value="bem"]'); pg.fill("#au-notizen .nz-text", text); pg.click('#au-notizen [data-a="nzNeu"]')
            expect(pg.locator("#au-notizen .nz-listen")).to_contain_text(text)
            if art == "protokoll":      # 29.12.2026 (gewollte Änderung): Bemerkung mit Haken „ins Protokoll“ statt eigener Notizart
                pg.check("#au-notizen li:has-text('%s') [data-c=\"nzProt\"]" % text)
        L.gut("zwei Notizen angelegt")
        pr = hol(pg, pid); no = [v for k, v in pr.items() if k.startswith("no_")]
        L.pruefe(len(no) == 2 and {n.get("art") for n in no} == {"frei", "protokoll"}, "Notizen als eigene Felder no_<id>", no)
        if os.environ.get("IBN_TEIL") == "A4":
            raise SystemExit
        # ---------------- A5: Prüfung über die Melder-Matrix (Prüfumfang)
        pg.evaluate("p => { location.hash = '#/ibn/' + p + '/pruefung'; }", pid); pg.wait_for_selector("#ip-matrix")
        n = pg.locator("#ip-matrix .mz").count()
        L.pruefe(n == 6, "Prüfliste zeigt nur den Prüfumfang (4 neu + 1 Umbau + 1 getauscht)", n)
        pg.click('#ip-matrix [data-a="ibGruppeAlle"][data-mg="2"]')
        expect(pg.locator("dialog[open]")).to_contain_text("Erfasst wird die Nummernfolge"); ok(pg)
        pr = hol(pg, pid); m2 = pr.get("m_2", {})
        L.pruefe([m2[str(i)]["pos"] for i in range(1, 5)] == sorted(m2[str(i)]["pos"] for i in range(1, 5)) and len(m2) == 4, "Sammelhaken setzt pos aufsteigend in m_2", m2)
        pg.click('#ip-matrix [data-k="1/2"]')
        L.pruefe(hol(pg, pid).get("m_1", {}).get("2", {}).get("e") == "ok", "Klick prüft Melder 1/2")
        if os.environ.get("IBN_TEIL") == "A5":
            raise SystemExit
        # ---------------- A7: Abschluss und Übernahme
        ibn_zu(pg, "abschluss"); pg.wait_for_selector("#ibab")
        pg.select_option("#ia-ergebnis", index=1)
        # Teil F (19.12.2026, gewollte Änderung): Hinweis und Protokoll nennen die Anzahl, nicht jeden Melder
        expect(pg.locator("#ib-offen")).to_contain_text("Meldern sind noch zu prüfen"); L.pruefe("1/3" not in pg.inner_text("#ib-vorab"), "Bericht nennt die Zahl der noch zu prüfenden Melder, nicht jeden einzeln", pg.inner_text("#ib-vorab"))
        pg.click('[data-a="ibAbschliessen"]')
        expect(pg.locator(".toast").last).to_contain_text("Bemerkung", timeout=5000); L.gut("Abschluss mit offenen Meldern ohne Bemerkung abgelehnt")
        pg.fill("#ia-abschlussBem", "1/3 nicht erreichbar, Hubsteiger fehlte"); pg.dispatch_event("#ia-abschlussBem", "change")
        pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
        warte(pg, "document.querySelector('iframe.protokoll, #ib-protokoll')", 10000)   # 16.12.2026 (2.6): IBN verlinkt das Protokolldokument
        a = hol(pg, "a1"); g = {x["mg"]: x for x in a["gruppen"]}
        L.pruefe(2 in g and len(g[2]["melder"]) == 4, "neue Gruppe 2 in a.gruppen übernommen", a["gruppen"])
        m3 = [m for m in g[1]["melder"] if m["nr"] == 3][0]
        L.pruefe(m3.get("tauschTs"), "getauschter Melder trägt tauschTs", m3)
        L.pruefe(any(n["ort"] == "UV 2. OG" for n in a.get("netz", [])), "Netzteil aus dem Entwurf übernommen", a.get("netz"))
        # Lastenheft 16.12.2026 (2.6, E1): das Protokoll ist das Dokument „Inbetriebnahmeprotokoll“ (kein p.protokoll mehr)
        did = pg.evaluate("async pid => (await import('./js/ibn.js')).ibnProtokollAnlegen(pid)", pid)
        prot = json.dumps(hol(pg, did).get("bloecke"), ensure_ascii=False)
        L.pruefe("Noch zu prüfende Melder vorhanden: 1 von" in prot and "Hubsteiger fehlte" in prot, "Protokoll: pauschaler Hinweis auf noch zu prüfende Melder mit Bemerkung", prot[:300])
        L.pruefe("Melder 3/4 neu beschriftet" in prot, "Vermerk „fürs Protokoll“ steht im Protokoll")
        L.pruefe(re.search(r"[Dd]avon \d+ in Betrieb genommen", prot), "Protokoll nennt die in Betrieb genommenen Melder je Typ")
        # Abbrechen einer zweiten IBN lässt den Bestand unberührt
        pg.goto(U.host + "/#/anlage/a1"); pid2 = ibn_starten(pg)
        ibn_zu(pg, "anlage"); pg.click('[data-a="iaGruppeNeu"]'); pg.fill("dialog[open] #f-mg", "9"); ok(pg)
        pg.locator('#ph-knoepfe details.mehr').evaluate("d => { d.open = true; }"); pg.click('[data-a="ibVerwerfen"]'); ok(pg); warte(pg, "location.hash.includes('/pruefungen')")   # Phasenkopf: unter „⋯“
        L.pruefe(9 not in [x["mg"] for x in hol(pg, "a1")["gruppen"]], "abgebrochene IBN ändert den Bestand nicht")
        # entfällt-Melder: Rückfrage beim Abschluss
        pg.goto(U.host + "/#/anlage/a1"); pid3 = ibn_starten(pg)
        e = hol(pg, pid3)
        speichere(pg, "pruefung", pid3, {"eg_1": {"mg": 1, "art": "ORM", "typ": "auto", "text": "Flur EG", "ring": "1", "bestand": True, "melder": {"1": {"nr": 1, "status": "entfaellt"}, "2": {"nr": 2, "status": "bestand"}, "3": {"nr": 3, "status": "bestand", "tauschTs": m3.get("tauschTs")}}}})
        pg.goto(U.host + "/#/ibn/%s/abschluss" % pid3); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
        pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]")
        expect(pg.locator("dialog[open]")).to_contain_text("fehlt in der importierten Liste"); L.gut("Rückfrage zu entfallenden Meldern")
        pg.locator("dialog[open] [data-entf]").first.check(); ok(pg)
        pg.wait_for_selector("dialog[open]"); ok(pg)
        warte(pg, "document.querySelector('iframe.protokoll, #ib-protokoll')", 10000)   # 16.12.2026 (2.6): IBN verlinkt das Protokolldokument
        L.pruefe(1 not in [m["nr"] for m in [x for x in hol(pg, "a1")["gruppen"] if x["mg"] == 1][0]["melder"]], "entfallender Melder nach Rückfrage entfernt")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
except SystemExit:
    pass
finally:
    U.ende()
L.ende()
