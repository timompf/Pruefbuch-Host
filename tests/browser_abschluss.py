"""Browsertest P4.4 (Auftrag 15.12.2026, Entscheidung B2): zweiter Abschluss derselben Wartung wird Revision – Oberfläche am Gerät.
Zwei Sitzungen (Administrator A, Projektleiterin B) schließen dieselbe Wartung ohne Verbindung mit verschiedenen Meldern ab. A gleicht zuerst ab,
B danach: Toast „… als Revision R02 zusammengeführt“, Revisionszeile und frühere Fassung R01. Eine dritte Sitzung ohne Schreibrecht (Benutzer)
sieht „Revision R02 wird gerade erstellt“ mit gesperrtem Drucken/PDF und E-Mail, bis B das Protokoll neu erzeugt hat (protokoll mit den Meldern
beider Sitzungen, protokoll_neu weg). Einstellungen › Konflikte zeigt den abweichenden Melder; „Verworfenen übernehmen“ öffnet „Protokoll
bearbeiten“ und mischt den Teilwert in die Revision R03 ein. Aufruf: python3 tests/browser_abschluss.py"""
import os, sys, time
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, ruhig, warte, req, reiter, PW, TEST_ZEIT, unterschrift_spaeter

L = Lauf("Zweiter Abschluss wird Revision (P4.4)")
PW = dict(PW, lea="leageheim1")
U = aufbauen(weitere=({"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": 2026, "quartal": 4, "datum": "2026-12-16", "status": "laufend"}},))


def konto(login, name, rolle):
    req(U.host, "/api/benutzer", {"login": login, "name": name, "rolle": rolle, "passwort": "start12345"}, U.A)
    t = req(U.host, "/api/anmelden", {"login": login, "passwort": "start12345"})[1]["token"]
    req(U.host, "/api/passwort", {"alt": "start12345", "neu": PW[login]}, t)


def sp(seite, bedingung):
    """warten, bis bedingung (JavaScript mit S = speicher.js) wahr ist"""
    ende = time.time() + TEST_ZEIT / 1000
    while time.time() < ende:
        if seite.evaluate("async () => { const S = await import('./js/speicher.js'); return !!(%s); }" % bedingung):
            return True
        time.sleep(0.1)
    raise TimeoutError("Bedingung nicht erfüllt: " + bedingung)


def abgleich(seite):
    seite.evaluate("async () => { const S = await import('./js/speicher.js'); await S.abgleich(); }")
    ruhig(seite, TEST_ZEIT * 3)   # 5.0: nach einem zweiten Abschluss entsteht ein neuer Dokumentstand mit Siegel und PDF – in CI langsamer


def server(rid):
    return U.hol(U.host, U.A, rid)["d"]


def melder(seite, key, e, ts):
    seite.evaluate("async ([k, e, ts]) => { const P = await import('./js/pruefung.js'); P.melderSetzen('p1', k, e, { ts }); }", [key, e, ts])


def abschliessen(seite):
    seite.goto(U.host + "/#/pruefung/p1"); seite.wait_for_selector("#pp-abschnitt")
    reiter(seite, '#ph-abschnitte a[data-abschnitt="abschluss"]'); seite.locator("#ab-zustand").select_option("Voll funktionsfähig"); time.sleep(0.3)
    seite.click("text=Prüfung abschließen"); ok(seite); unterschrift_spaeter(seite)   # 16.12.2026 (2.8)
    expect(seite.locator("#pr-protokoll")).to_be_visible()   # 5.0: Protokoll ist das Dokument „Prüf- und Wartungsprotokoll“


def dok_html(rid):
    """Inhalt (Block „html“) eines Dokuments am Server"""
    d = U.hol(U.host, U.A, rid)
    return "".join(b.get("html", "") for b in ((d or {}).get("d") or {}).get("bloecke", []) if b.get("art") == "html") if d else ""


def doks(pruefung):
    """Kennungen der Protokoll-Dokumente einer Prüfung am Server (über die Sitzung von A)"""
    return pa.evaluate("async pid => { const S = await import('./js/speicher.js'); return S.liste('dokument', d => d.pruefung === pid && d.art === 'pruefprotokoll').map(d => d.id); }", pruefung)


try:
    konto("paula", "Paula Projekt", "Projektleiter"); konto("lea", "Lea Lesen", "Benutzer")
    with sync_playwright() as p:
        b, pa = browser(U, p)

        def anmelden(login):
            ctx = b.new_context(viewport={"width": 1300, "height": 950}); s = ctx.new_page(); s.fehler = []
            s.on("pageerror", lambda e: s.fehler.append("pageerror: %s %s" % (e, (getattr(e, "stack", "") or "")[:400])))
            s.on("dialog", lambda d: d.accept())
            s.goto(U.host); s.fill("#f-login", login); s.fill("#f-passwort", PW[login]); s.click("#anm button.primaer"); s.wait_for_selector("#haupt")
            return ctx, s

        cb, pb = anmelden("paula")
        for s in (pa, pb):
            sp(s, "S.hol('p1')?.status === 'laufend' && S.hol('a1')")
            ruhig(s)
        # ---- beide ohne Verbindung: dieselbe Wartung mit verschiedenen Meldern abschließen; Melder 2 auf beiden Seiten verschieden (B später)
        pa.context.set_offline(True); cb.set_offline(True)
        pa.goto(U.host + "/#/pruefung/p1"); pa.wait_for_selector("#pp-abschnitt")
        melder(pa, "1/1", "ok", "2026-12-16T08:00:00"); melder(pa, "1/2", "ok", "2026-12-16T09:00:00")
        abschliessen(pa)
        pb.goto(U.host + "/#/pruefung/p1"); pb.wait_for_selector("#pp-abschnitt")
        melder(pb, "1/3", "ok", "2026-12-16T09:30:00"); melder(pb, "1/2", "mangel", "2026-12-16T10:00:00")
        abschliessen(pb)
        L.pruefe(server("p1")["status"] == "laufend", "ohne Verbindung: am Server noch laufend")
        # ---- A gleicht zuerst ab (erster Abschluss), dann B (zweiter Abschluss → Revision)
        pa.goto(U.host + "/#/"); pa.context.set_offline(False); abgleich(pa)
        x = server("p1")
        D1 = doks("p1")
        L.pruefe(x["status"] == "abgeschlossen" and not x.get("rev_nr") and not x.get("protokoll") and len(D1) == 1 and "2 geprüft · 0 mit Mangel" in dok_html(D1[0]),
                 "A abgeglichen: R01 am Server, Protokoll als Dokument (kein HTML an der Prüfung)", {k: x.get(k) for k in ("status", "rev_nr")})
        pb.goto(U.host + "/#/"); pb.wait_for_selector("#haupt h1")
        pb.evaluate("() => { window.__toasts = []; new MutationObserver(m => m.forEach(r => r.addedNodes.forEach(n => n.classList?.contains('toast') && window.__toasts.push(n.textContent)))).observe(document.body, { childList: true, subtree: true }); }")
        cb.set_offline(False); abgleich(pb)
        txt = "Die Prüfung war auf einem anderen Gerät schon abgeschlossen. Deine Ergebnisse sind als Revision R02 zusammengeführt."
        warte(pb, "(window.__toasts || []).includes(%r)" % txt, 10000)   # mitgeschnitten: der Abgleich kann länger dauern als der Toast steht
        L.gut("Hinweis „als Revision R02 zusammengeführt“")
        # ---- K1.3: B erzeugt das Protokoll gleich nach dem Abgleich neu – ohne die Ansicht zu öffnen (B steht auf der Startseite)
        ende = time.time() + TEST_ZEIT / 1000
        while time.time() < ende and server("p1").get("protokoll_neu"):
            time.sleep(0.2)
        x = server("p1")
        L.pruefe(x.get("rev_nr") == 2 and not x.get("protokoll_neu") and set(x.get("m_1", {})) == {"1", "2", "3"} and pb.url.endswith("/#/"),
                 "Server: R02 mit Meldern beider Sitzungen, Protokoll nach dem Abgleich neu erzeugt (ohne Öffnen der Ansicht)",
                 {k: x.get(k) for k in ("rev_nr", "protokoll_neu", "m_1")})
        # ---- dritte Sitzung ohne Schreibrecht (p2: zweiter Abschluss direkt am Server, keine schreibberechtigte Sitzung online):
        # Hinweis, Drucken/PDF und E-Mail gesperrt; erzeugt nichts. Danach gleicht B ab → Protokoll ohne Öffnen neu erzeugt.
        pa.context.set_offline(True); cb.set_offline(True)
        tp = req(U.host, "/api/anmelden", {"login": "paula", "passwort": PW["paula"]})[1]["token"]
        req(U.host, "/api/sync", {"aenderungen": [{"id": "p2", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": 2026, "quartal": 4, "datum": "2026-12-16", "status": "laufend"}}]}, U.A)
        v0 = U.hol(U.host, U.A, "p2")["v"]
        req(U.host, "/api/sync", {"aenderungen": [{"id": "p2", "art": "pruefung", "basis": v0, "felder": {"status": "abgeschlossen", "protokoll": "<p>R01</p>", "m_1": {"1": {"e": "ok", "ts": "2026-12-16T08:00:00", "pos": 1, "h": "h1"}}}}]}, U.A)
        req(U.host, "/api/sync", {"aenderungen": [{"id": "p2", "art": "pruefung", "basis": v0, "felder": {"status": "abgeschlossen", "m_1": {"3": {"e": "ok", "ts": "2026-12-16T09:00:00", "pos": 1, "h": "h3"}}}}]}, tp)
        L.pruefe(server("p2").get("protokoll_neu") is True and server("p2").get("rev_nr") == 2, "p2: zweiter Abschluss am Server → R02, protokoll_neu", server("p2").get("rev_nr"))
        cc, pc = anmelden("lea")
        sp(pc, "S.hol('p2')?.protokoll_neu === true")
        pc.goto(U.host + "/#/pruefung/p2"); pc.wait_for_selector("#protokoll-neu")
        L.pruefe("Revision R02 wird gerade erstellt" in pc.inner_text("#protokoll-neu"), "Benutzer: Hinweis „Revision R02 wird gerade erstellt“", pc.inner_text("#protokoll-neu"))
        L.pruefe(pc.locator('[data-a="prDruck"]').is_disabled() and pc.locator('[data-a="mailProtokoll"]').is_disabled(), "Benutzer: Drucken/PDF und E-Mail gesperrt")
        abgleich(pc)
        L.pruefe(server("p2").get("protokoll_neu") is True and not pc.evaluate("async () => (await import('./js/speicher.js')).istLokal('p2')"), "Benutzer ohne Schreibrecht erzeugt das Protokoll nicht")
        pa.context.set_offline(False); cb.set_offline(False)
        pb.goto(U.host + "/#/"); pb.wait_for_selector("#haupt h1"); abgleich(pb)
        ende = time.time() + TEST_ZEIT / 1000
        while time.time() < ende and server("p2").get("protokoll_neu"):
            time.sleep(0.2)
        L.pruefe(not server("p2").get("protokoll_neu") and pb.url.endswith("/#/"), "p2: B erzeugt das Protokoll nach dem Abgleich neu, ohne die Ansicht zu öffnen")
        # ---- B zeigt die Prüfung: Revisionszeile, frühere Fassung R01, Protokoll wird neu erzeugt
        pb.goto(U.host + "/#/pruefung/p1"); pb.wait_for_selector(".revinfo")
        z = pb.inner_text(".revinfo")
        L.pruefe("R02 vom" in z and "Zusammenführung zweier Abschlüsse" in z and "ersetzt R01" in z, "Revisionszeile „R02 vom … – Zusammenführung zweier Abschlüsse · ersetzt R01“", z)
        L.pruefe(pb.locator('.revinfo [data-a="revAlt"][data-nr="1"]').count() == 1 and "R01 ansehen" in z, "frühere Fassung R01", z)
        pb.click('.revinfo [data-a="revAlt"][data-nr="1"]'); warte(pb, "location.hash.includes('dokument')")
        L.pruefe(D1[0] in pb.evaluate("location.hash"), "„R01 ansehen“ öffnet den ersten Stand des Protokoll-Dokuments", pb.evaluate("location.hash"))
        pb.goto(U.host + "/#/pruefung/p1"); pb.wait_for_selector(".revinfo")
        ruhig(pb)
        ende = time.time() + TEST_ZEIT / 1000
        while time.time() < ende and server("p1").get("protokoll_neu"):
            time.sleep(0.2)
        x = server("p1")
        neu = dok_html("p1-r2")
        L.pruefe(not x.get("protokoll_neu") and not x.get("protokoll") and "2 geprüft · 1 mit Mangel" in neu, "neuer Stand des Protokoll-Dokuments (p1-r2) mit Meldern beider Sitzungen, protokoll_neu weg",
                 {"protokoll_neu": x.get("protokoll_neu"), "melder": neu.count("geprüft")})
        L.pruefe("2 geprüft · 0 mit Mangel" in dok_html(D1[0]) and (U.hol(U.host, U.A, "p1-r2")["d"].get("reihe")), "R01 bleibt als früherer Stand des Dokuments")
        L.pruefe(pb.locator("#protokoll-neu").count() == 0 and not pb.locator('[data-a="prDruck"]').is_disabled(), "B: kein Hinweis mehr, Drucken/PDF frei")
        L.pruefe("zusammengeführt" in neu and "R0" in pb.inner_text("#pr-protokoll"), "Protokoll: Prüfkette mit Vermerk „zusammengeführt“, Karte zeigt den neuen Stand", pb.inner_text("#pr-protokoll"))
        abgleich(pc); pc.goto(U.host + "/#/"); pc.goto(U.host + "/#/pruefung/p2"); pc.wait_for_selector(".revinfo")
        L.pruefe(pc.locator("#protokoll-neu").count() == 0 and not pc.locator('[data-a="prDruck"]').is_disabled(), "Benutzer nach dem Abgleich: Hinweis weg, Drucken/PDF frei")
        cc.close()
        # ---- Einstellungen › Konflikte (Projektleiterin): abweichender Melder; „Verworfenen übernehmen“ → Revision R03 mit eingemischtem Teilwert
        pb.goto(U.host + "/#/einstellungen/konflikte"); pb.wait_for_selector("#ab-konflikte table")
        zeile = pb.locator("#ab-konflikte tr", has=pb.locator("td", has_text="Meldegruppe 1"))
        zeile.first.wait_for()   # die Liste kann direkt nach dem Öffnen noch einmal neu gezeichnet werden (Marken der Konflikte)
        L.pruefe(zeile.count() >= 1, "Konflikte: Eintrag zum Melderfeld, Spalte „Feld“ lesbar (Meldegruppe 1)", pb.inner_text("#ab-konflikte"))
        zeile.first.locator('[data-a="kfUebernehmen"]').click()
        d = pb.locator("dialog[open]")
        expect(d.locator("h2", has_text="Protokoll bearbeiten")).to_be_visible(); L.gut("„Verworfenen übernehmen“ öffnet „Protokoll bearbeiten“")
        ok(pb)
        sp(pb, "S.hol('p1')?.rev?.nr === 3 && S.hol('p1')?.status === 'laufend'")
        y = hol(pb, "p1")
        L.pruefe(set(y.get("m_1", {})) == {"1", "2", "3"} and y["m_1"]["2"]["e"] == "ok" and y["m_1"]["3"]["e"] == "ok", "Teilwert eingemischt (Melder 2 = ok), Melder 1 und 3 bleiben", y.get("m_1"))
        L.pruefe("phase-p1" in pb.evaluate("location.hash") and "Revision R03" in pb.inner_text("#revbar"), "Prüfung in Revision R03", pb.evaluate("location.hash"))
        abgleich(pb)
        x = server("p1")
        L.pruefe((x.get("rev") or {}).get("nr") == 3 and x["m_1"]["2"]["e"] == "ok", "Server: Revision R03 mit dem übernommenen Wert", {k: x.get(k) for k in ("rev", "m_1")})

        def konflikt_offen():
            k = req(U.host, "/api/konflikte", None, U.A)[1]["liste"]
            return any(z["feld"] == "m_1" and '"2"' in z["verworfen"] for z in k)
        L.pruefe(konflikt_offen(), "Konflikt bleibt offen, solange die Revision läuft")
        # ---- Bearbeitung verwerfen: der Konflikt ist noch da
        pb.goto(U.host + "/#/pruefung/p1"); pb.wait_for_selector('[data-a="revVerwerfen"]')
        pb.click('[data-a="revVerwerfen"]'); ok(pb)
        sp(pb, "!S.hol('p1')?.rev?.nr && S.hol('p1')?.status === 'abgeschlossen'")
        abgleich(pb)
        x = server("p1")
        L.pruefe(x["status"] == "abgeschlossen" and not x.get("rev") and x.get("rev_nr") == 2 and x["m_1"]["2"]["e"] == "mangel", "Bearbeitung verworfen: wieder R02 ohne den Teilwert", {k: x.get(k) for k in ("status", "rev", "rev_nr")})
        L.pruefe(konflikt_offen(), "Nach „Bearbeitung verwerfen“ ist der Konflikt weiter offen")
        # ---- noch einmal übernehmen und die Revision abschließen: erst dann ist der Konflikt erledigt
        pb.goto(U.host + "/#/einstellungen/konflikte"); pb.wait_for_selector("#ab-konflikte table")
        pb.locator("#ab-konflikte tr", has=pb.locator("td", has_text="Meldegruppe 1")).first.locator('[data-a="kfUebernehmen"]').click()
        L.pruefe("Meldegruppe 1" in pb.inner_text("dialog[open]") and "m_1" not in pb.inner_text("dialog[open]"), "Dialog nennt „Meldegruppe 1“ statt m_1", pb.inner_text("dialog[open]")[:300])
        ok(pb)
        sp(pb, "S.hol('p1')?.rev?.nr === 3")
        pb.goto(U.host + "/#/pruefung/p1"); pb.wait_for_selector("#revbar")
        reiter(pb, '#ph-abschnitte a[data-abschnitt="abschluss"]'); pb.wait_for_selector('[data-a="prSign"][data-r="techniker"]')
        pb.click('[data-a="prSign"][data-r="techniker"]')
        bx = pb.locator("dialog[open] canvas").bounding_box()
        pb.mouse.move(bx["x"] + 20, bx["y"] + 40); pb.mouse.down(); pb.mouse.move(bx["x"] + 200, bx["y"] + 80, steps=8); pb.mouse.up(); ok(pb)
        pb.click("text=Prüfung abschließen"); ok(pb); unterschrift_spaeter(pb)
        expect(pb.locator("#pr-protokoll")).to_be_visible()
        ende = time.time() + TEST_ZEIT / 1000
        while time.time() < ende and konflikt_offen():
            abgleich(pb); time.sleep(0.3)
        x = server("p1")
        L.pruefe(x.get("rev_nr") == 3 and not x.get("rev") and x["m_1"]["2"]["e"] == "ok", "R03 abgeschlossen, Teilwert gilt", {k: x.get(k) for k in ("rev", "rev_nr")})
        L.pruefe(not konflikt_offen(), "Konflikt erst mit dem Abschluss der Revision erledigt")
        f = pa.fehler + pb.fehler + pc.fehler
        L.pruefe(not f, "keine Skriptfehler", f)
        b.close()
finally:
    U.ende()
L.ende()
