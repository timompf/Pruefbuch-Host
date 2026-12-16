"""Browsertest P4.4 (Auftrag 15.12.2026, Entscheidung B2): zweiter Abschluss derselben Wartung wird Revision – Oberfläche am Gerät.
Zwei Sitzungen (Administrator A, Projektleiterin B) schließen dieselbe Wartung ohne Verbindung mit verschiedenen Meldern ab. A gleicht zuerst ab,
B danach: Toast „… als Revision R02 zusammengeführt“, Revisionszeile und frühere Fassung R01. Eine dritte Sitzung ohne Schreibrecht (Benutzer)
sieht „Revision R02 wird gerade erstellt“ mit gesperrtem Drucken/PDF und E-Mail, bis B das Protokoll neu erzeugt hat (protokoll mit den Meldern
beider Sitzungen, protokoll_neu weg). Einstellungen › Konflikte zeigt den abweichenden Melder; „Verworfenen übernehmen“ öffnet „Protokoll
bearbeiten“ und mischt den Teilwert in die Revision R03 ein. Aufruf: python3 tests/browser_abschluss.py"""
import os, sys, time
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, ruhig, warte, req, PW, TEST_ZEIT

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
    ruhig(seite)


def server(rid):
    return U.hol(U.host, U.A, rid)["d"]


def melder(seite, key, e, ts):
    seite.evaluate("async ([k, e, ts]) => { const P = await import('./js/pruefung.js'); P.melderSetzen('p1', k, e, { ts }); }", [key, e, ts])


def abschliessen(seite):
    seite.goto(U.host + "/#/pruefung/p1"); seite.wait_for_selector(".seitenmenue")
    seite.click(".seitenmenue >> text=Abschluss"); seite.locator("#ab-zustand").select_option("Voll funktionsfähig"); time.sleep(0.3)
    seite.click("text=Prüfung abschließen"); ok(seite)
    expect(seite.locator("iframe.protokoll")).to_be_visible()


try:
    konto("paula", "Paula Projekt", "Projektleiter"); konto("lea", "Lea Lesen", "Benutzer")
    with sync_playwright() as p:
        b, pa = browser(U, p)

        def anmelden(login):
            ctx = b.new_context(viewport={"width": 1300, "height": 950}); s = ctx.new_page(); s.fehler = []
            s.on("pageerror", lambda e: s.fehler.append("pageerror: %s" % e))
            s.on("dialog", lambda d: d.accept())
            s.goto(U.host); s.fill("#f-login", login); s.fill("#f-passwort", PW[login]); s.click("#anm button.primaer"); s.wait_for_selector("#haupt")
            return ctx, s

        cb, pb = anmelden("paula")
        for s in (pa, pb):
            sp(s, "S.hol('p1')?.status === 'laufend' && S.hol('a1')")
            ruhig(s)
        # ---- beide ohne Verbindung: dieselbe Wartung mit verschiedenen Meldern abschließen; Melder 2 auf beiden Seiten verschieden (B später)
        pa.context.set_offline(True); cb.set_offline(True)
        pa.goto(U.host + "/#/pruefung/p1"); pa.wait_for_selector(".seitenmenue")
        melder(pa, "1/1", "ok", "2026-12-16T08:00:00"); melder(pa, "1/2", "ok", "2026-12-16T09:00:00")
        abschliessen(pa)
        pb.goto(U.host + "/#/pruefung/p1"); pb.wait_for_selector(".seitenmenue")
        melder(pb, "1/3", "ok", "2026-12-16T09:30:00"); melder(pb, "1/2", "mangel", "2026-12-16T10:00:00")
        abschliessen(pb)
        L.pruefe(server("p1")["status"] == "laufend", "ohne Verbindung: am Server noch laufend")
        # ---- A gleicht zuerst ab (erster Abschluss), dann B (zweiter Abschluss → Revision)
        pa.goto(U.host + "/#/"); pa.context.set_offline(False); abgleich(pa)
        x = server("p1")
        L.pruefe(x["status"] == "abgeschlossen" and not x.get("rev_nr") and "2 geprüft · 0 mit Mangel" in (x.get("protokoll") or ""), "A abgeglichen: R01 am Server", {k: x.get(k) for k in ("status", "rev_nr")})
        pb.goto(U.host + "/#/"); pb.wait_for_selector("#haupt h1")
        cb.set_offline(False); abgleich(pb)
        expect(pb.locator(".toast", has_text="Die Prüfung war auf einem anderen Gerät schon abgeschlossen. Deine Ergebnisse sind als Revision R02 zusammengeführt.").last).to_be_visible()
        L.gut("B: Toast „… als Revision R02 zusammengeführt“")
        x = server("p1")
        L.pruefe(x.get("rev_nr") == 2 and x.get("protokoll_neu") is True and set(x.get("m_1", {})) == {"1", "2", "3"}, "Server: R02, protokoll_neu, Melder beider Sitzungen",
                 {k: x.get(k) for k in ("rev_nr", "protokoll_neu", "m_1")})
        # ---- dritte Sitzung ohne Schreibrecht: Hinweis, Drucken/PDF und E-Mail gesperrt; erzeugt nichts
        cc, pc = anmelden("lea")
        sp(pc, "S.hol('p1')?.protokoll_neu === true")
        pc.goto(U.host + "/#/pruefung/p1"); pc.wait_for_selector("#protokoll-neu")
        L.pruefe("Revision R02 wird gerade erstellt" in pc.inner_text("#protokoll-neu"), "Benutzer: Hinweis „Revision R02 wird gerade erstellt“", pc.inner_text("#protokoll-neu"))
        L.pruefe(pc.locator('[data-a="prDruck"]').is_disabled() and pc.locator('[data-a="mailProtokoll"]').is_disabled(), "Benutzer: Drucken/PDF und E-Mail gesperrt")
        time.sleep(1)
        L.pruefe(server("p1").get("protokoll_neu") is True and not pc.evaluate("async () => (await import('./js/speicher.js')).istLokal('p1')"), "Benutzer ohne Schreibrecht erzeugt das Protokoll nicht")
        # ---- B zeigt die Prüfung: Revisionszeile, frühere Fassung R01, Protokoll wird neu erzeugt
        pb.goto(U.host + "/#/pruefung/p1"); pb.wait_for_selector(".revinfo")
        z = pb.inner_text(".revinfo")
        L.pruefe("R02 vom" in z and "Zusammenführung zweier Abschlüsse" in z and "ersetzt R01" in z, "Revisionszeile „R02 vom … – Zusammenführung zweier Abschlüsse · ersetzt R01“", z)
        L.pruefe(pb.locator('.revinfo [data-a="revAlt"][data-nr="1"]').count() == 1 and "R01 ansehen" in z, "frühere Fassung R01", z)
        ruhig(pb)
        ende = time.time() + TEST_ZEIT / 1000
        while time.time() < ende and server("p1").get("protokoll_neu"):
            time.sleep(0.2)
        x = server("p1")
        L.pruefe(not x.get("protokoll_neu") and "2 geprüft · 1 mit Mangel" in (x.get("protokoll") or ""), "Protokoll mit Meldern beider Sitzungen neu erzeugt, protokoll_neu weg",
                 {"protokoll_neu": x.get("protokoll_neu"), "melder": (x.get("protokoll") or "").count("geprüft")})
        L.pruefe("2 geprüft · 0 mit Mangel" in ((x.get("rev_alt") or [{}])[0].get("html") or ""), "R01 bleibt als frühere Fassung")
        L.pruefe(pb.locator("#protokoll-neu").count() == 0 and not pb.locator('[data-a="prDruck"]').is_disabled(), "B: kein Hinweis mehr, Drucken/PDF frei")
        fr = pb.frame_locator("iframe.protokoll")
        expect(fr.locator("text=zusammengeführt").first).to_be_visible()
        L.gut("Protokoll: Prüfkette mit Vermerk „zusammengeführt“")
        abgleich(pc); pc.goto(U.host + "/#/"); pc.goto(U.host + "/#/pruefung/p1"); pc.wait_for_selector(".revinfo")
        L.pruefe(pc.locator("#protokoll-neu").count() == 0 and not pc.locator('[data-a="prDruck"]').is_disabled(), "Benutzer nach dem Abgleich: Hinweis weg, Drucken/PDF frei")
        cc.close()
        # ---- Einstellungen › Konflikte (Projektleiterin): abweichender Melder; „Verworfenen übernehmen“ → Revision R03 mit eingemischtem Teilwert
        pb.goto(U.host + "/#/einstellungen/abgleich"); pb.wait_for_selector("#ab-konflikte table")
        zeile = pb.locator("#ab-konflikte tr", has=pb.locator("td", has_text="m_1"))
        L.pruefe(zeile.count() >= 1, "Konflikte: Eintrag zum Melderfeld m_1", pb.inner_text("#ab-konflikte"))
        zeile.first.locator('[data-a="kfUebernehmen"]').click()
        d = pb.locator("dialog[open]")
        expect(d.locator("h2", has_text="Protokoll bearbeiten")).to_be_visible(); L.gut("„Verworfenen übernehmen“ öffnet „Protokoll bearbeiten“")
        ok(pb)
        sp(pb, "S.hol('p1')?.rev?.nr === 3 && S.hol('p1')?.status === 'laufend'")
        y = hol(pb, "p1")
        L.pruefe(set(y.get("m_1", {})) == {"1", "2", "3"} and y["m_1"]["2"]["e"] == "ok" and y["m_1"]["3"]["e"] == "ok", "Teilwert eingemischt (Melder 2 = ok), Melder 1 und 3 bleiben", y.get("m_1"))
        L.pruefe(pb.evaluate("location.hash") == "#/pruefung/p1" and "Revision R03" in pb.inner_text("#revbar"), "Prüfung in Revision R03", pb.evaluate("location.hash"))
        abgleich(pb)
        x = server("p1")
        L.pruefe((x.get("rev") or {}).get("nr") == 3 and x["m_1"]["2"]["e"] == "ok", "Server: Revision R03 mit dem übernommenen Wert", {k: x.get(k) for k in ("rev", "m_1")})
        k = req(U.host, "/api/konflikte", None, U.A)[1]["liste"]
        L.pruefe(not any(z["feld"] == "m_1" and '"2"' in z["verworfen"] for z in k), "Konflikt erledigt", [(z["feld"], z["von"]) for z in k])
        f = pa.fehler + pb.fehler + pc.fehler
        L.pruefe(not f, "keine Skriptfehler", f)
        b.close()
finally:
    U.ende()
L.ende()
