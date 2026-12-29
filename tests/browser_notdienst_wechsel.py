"""Notdienst wechseln mit Kollegen, deren Konto fehlt, neu oder nicht verknüpft ist (29.12.2026, Meldung: „Beim Tauschen kann ich keinen Notdienst von meinem
Kollegen auswählen“): Konto erst nach dem Start der App angelegt, importierter Techniker mit gleichnamigem Konto, Techniker ganz ohne Konto. Alle Namen sind erfunden.
Start: python3 tests/browser_notdienst_wechsel.py · Bilder: BILDER=<Ordner>"""
from playwright.sync_api import sync_playwright
from ibn_helfer import Lauf, aufbauen, browser, liste
from sicherheit_test import PW, req
from browser_notdienst import freitag, zeit, anmelden, abgleich, geh, jahr, bild, dlg, ja, weiter, tag, breite

L = Lauf("browser_notdienst_wechsel")


def konto(U, login, name, rolle="Techniker"):
    PW[login] = login + "geheim1"
    r = req(U.host, "/api/benutzer", {"login": login, "name": name, "rolle": rolle, "passwort": "start12345"}, U.tok["admin"])[1]
    t = req(U.host, "/api/anmelden", {"login": login, "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": PW[login]}, t)
    return r["id"]


def setze(U, *saetze):
    x = req(U.host, "/api/sync", {"aenderungen": [{"id": i, "art": a, "basis": 0, "felder": f} for i, a, f in saetze]}, U.tok["admin"])[1]
    assert not x.get("fehler"), x


def dienst(i, n, person, name):
    return (i, "notdienst", {"von": zeit(freitag(n), "14:00"), "bis": zeit(freitag(n + 1), "08:00"), "person": person, "name": name, "quelle": "import"})


def woche(pg, n):
    """Dienst dieser Woche öffnen, am PC über den Tag, am Handy über die Liste"""
    if pg.locator(".nd-liste").count():
        pg.locator('.nd-woche[data-von="%s"]' % zeit(freitag(n), "14:00")).click(); return dlg(pg)
    return tag(pg, freitag(n))


def oeffne(pg, d, a):
    d.locator("[data-a=%s]" % a).click(); pg.wait_for_selector("dialog[open] .nd-frage"); return dlg(pg)


def waehlbar(d, n):
    r = d.locator('[data-w="dienst"][value="%s"]' % zeit(freitag(n), "14:00"))
    return r.count() == 1 and r.is_enabled()


def main():
    U = aufbauen()
    try:
        berta = konto(U, "berta", "Berta Birke")
        setze(U, ("peCurt", "person", {"name": "Kiefer Curt", "aliase": [], "aktiv": True}), ("peDora", "person", {"name": "Dora Damm", "aliase": [], "aktiv": True}), ("peBerta", "person", {"name": "Birke Berta", "aliase": [], "aktiv": True}),
              dienst("n0", 0, "peBerta", "Birke Berta"), dienst("n1", 1, "peCurt", "Kiefer Curt"), dienst("n2", 2, "peDora", "Dora Damm"), dienst("n3", 3, berta, "Berta Birke"))
        with sync_playwright() as p:
            b, erst = browser(U, p); erst.close()
            be = anmelden(b, U, "berta", 390, 844, True); geh(be, "#/notdienst"); jahr(be)
            L.pruefe(be.locator("#nd-mein [data-a=ndTauschen]").count() == 1 and be.locator(".nd-woche.mein").count() == 2, "importierter eigener Dienst gehört zum gleichnamigen Konto", be.inner_text("#haupt")[:400])

            # --- Berta hat die App offen; erst jetzt bekommen Curt und Emil ein Konto
            curt = konto(U, "curt", "Curt Kiefer"); emil = konto(U, "emil", "Emil Esche"); setze(U, dienst("n4", 4, emil, "Emil Esche"))
            abgleich(be); geh(be, "#/notdienst"); jahr(be)
            d = oeffne(be, woche(be, 0), "ndTauschen"); weiter(be); d = dlg(be); t = d.inner_text()
            L.pruefe(waehlbar(d, 4), "Kollege mit neuem Konto ist ohne Neustart wählbar", t)
            L.pruefe(waehlbar(d, 1), "importierter Dienst: der Kollege hat ein gleichnamiges Konto und ist wählbar", t)
            L.pruefe("Dora Damm" in t and not waehlbar(d, 2) and "kein Konto, kann nicht zusagen" in t and "wer Notdienste vergibt" in t, "Kollege ohne Konto steht da, mit Grund", t); bild(be, "handy-tausch-ohne-konto")
            L.pruefe(breite(be) <= 0 and be.evaluate("(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth - d.clientWidth; })()") <= 1, "Handy ohne Überbreite")
            d.locator('[data-w="dienst"][value="%s"]' % zeit(freitag(1), "14:00")).check(); weiter(be); L.pruefe("sobald Curt Kiefer zusagt" in d.inner_text(), "Anfrage an das Konto des Kollegen", d.inner_text()); L.pruefe(ja(be), "Anfrage gestellt"); abgleich(be)
            w = liste(be, "notdiensttausch"); L.pruefe(len(w) == 1 and w[0]["partner"] == curt and w[0]["antrag"] == berta, "Server nimmt die Anfrage an", w)
            cu = anmelden(b, U, "curt"); cu.locator("#mein-notdienst [data-a=ndZusagen]").click(); dlg(cu); ja(cu); abgleich(cu); geh(cu, "#/notdienst"); jahr(cu)
            wirk = cu.evaluate("async () => (await import('./js/notdiensthinweise.js')).stand().W.map(s => [s.von.slice(0, 10), s.person])")
            L.pruefe(wirk[:2] == [[freitag(0).isoformat(), curt], [freitag(1).isoformat(), berta]], "nach der Zusage sind die Wochen getauscht", wirk)

            # --- fremder Dienst ohne Konto, abgeben
            abgleich(be); geh(be, "#/notdienst"); jahr(be); d = woche(be, 2); L.pruefe(d.locator("[data-a=ndTauschen],[data-a=ndUebernehmen]").count() == 0 and "kein Konto" in d.inner_text(), "Dienst eines Kollegen ohne Konto nennt den Weg statt toter Knöpfe", d.inner_text()); d.locator("[data-zu]").last.click()
            d = oeffne(be, woche(be, 3), "ndAbgeben"); weiter(be); d = dlg(be); L.pruefe(d.locator('[data-w="partner"]:enabled').count() >= 2 and d.locator('[data-w="partner"][value="peDora"]').is_disabled() and d.locator('[data-w="partner"]').count() == d.locator(".nd-wahl li").count() and d.inner_text().count("Kiefer") == 1, "Abgeben: jeder Kollege einmal, ohne Konto gesperrt", d.inner_text()); bild(be, "handy-abgeben-ohne-konto"); d.locator("[data-zu]").first.click()

            # --- wer Notdienste vergibt, trägt den Tausch mit dem Kollegen ohne Konto selbst ein
            admin = [k["id"] for k in cu.evaluate("async () => (await import('./js/fach.js')).technikerKonten()") if k["rolle"] == "Administrator"][0]
            setze(U, dienst("n5", 5, admin, "Admin"))
            pg = anmelden(b, U, "admin"); geh(pg, "#/notdienst"); jahr(pg); d = oeffne(pg, woche(pg, 5), "ndTauschen"); weiter(pg); d = dlg(pg)
            L.pruefe(waehlbar(d, 2) and "kein Konto" in d.inner_text(), "mit Vergaberecht ist auch der Kollege ohne Konto wählbar", d.inner_text()); d.locator('[data-w="dienst"][value="%s"]' % zeit(freitag(2), "14:00")).check(); weiter(pg)
            L.pruefe("gilt der Wechsel sofort" in d.inner_text() and d.locator("footer .primaer").inner_text() == "Eintragen" and d.locator("#nw-text").count() == 0, "Zusammenfassung sagt, dass es sofort gilt", d.inner_text()); bild(pg, "pc-tausch-eintragen"); L.pruefe(ja(pg), "Tausch eingetragen"); abgleich(pg)
            wirk = pg.evaluate("async () => (await import('./js/notdiensthinweise.js')).stand().W.map(s => [s.von.slice(0, 10), s.person])")
            L.pruefe([freitag(2).isoformat(), admin] in wirk and [freitag(5).isoformat(), "peDora"] in wirk and pg.evaluate("async () => (await import('./js/speicher.js')).S.offen") == 0, "beide Wochen getauscht, vom Server bestätigt", wirk)
            d = woche(pg, 2); L.pruefe("Tausch zwischen" in d.inner_text(), "Dienst nennt den Tausch", d.inner_text()); d.locator("[data-zu]").last.click()
            d = oeffne(pg, woche(pg, 0), "ndVertretung"); weiter(pg); d = dlg(pg); L.pruefe(d.locator('[data-w="partner"]:disabled').count() == 0, "Vertretung: alle wählbar, auch ohne Konto"); d.locator("[data-zu]").first.click()

            # --- Tausch vom Dienst des Kollegen aus, einzelne Tage auf beiden Seiten, zurückziehen
            abgleich(be); geh(be, "#/notdienst"); jahr(be); d = oeffne(be, woche(be, 4), "ndTauschen"); bild(be, "handy-von-kollege-1")
            L.pruefe(d.locator('[data-w="dienst"]').count() == 2 and d.locator('[data-w="dienst"]:checked').count() == 0, "vom Dienst des Kollegen aus: erst den eigenen Dienst wählen", d.inner_text())
            d.locator('[data-w="dienst"][value="%s"]' % zeit(freitag(3), "14:00")).check(); d.locator('[data-w="tage"]').click(); d.locator('[data-w="tag"][data-i="1"]').tap(); d.locator('[data-w="tag"][data-i="2"]').tap(); weiter(be)
            L.pruefe(d.locator('[data-w="dienst"]:checked').input_value() == zeit(freitag(4), "14:00"), "Dienst des Kollegen ist schon gewählt"); d.locator('[data-w="tage"]').click(); d.locator('[data-w="tag"][data-i="1"]').tap(); bild(be, "handy-tage-2"); weiter(be)
            L.pruefe(d.locator(".nd-danach li").count() >= 5, "Vorschau zeigt beide geteilten Wochen", d.inner_text()); bild(be, "handy-tage-3"); L.pruefe(ja(be), "Tausch einzelner Tage angefragt"); abgleich(be); bild(be, "handy-anfrage-offen")
            em = anmelden(b, U, "emil", 390, 844, True); L.pruefe("Berta Birke fragt dich" in em.inner_text("#mein-notdienst"), "Kollege mit neuem Konto bekommt die Anfrage"); bild(em, "handy-anfrage-an-mich")
            be.locator("[data-a=ndZurueck]").first.click(); abgleich(be); abgleich(em); L.pruefe("fragt dich" not in em.inner_text("#haupt"), "zurückgezogene Anfrage verschwindet beim Kollegen")

            # --- ohne Verbindung anfragen; der Dienst des Kollegen ist inzwischen vergeben
            be.context.set_offline(True); d = oeffne(be, woche(be, 4), "ndUebernehmen"); weiter(be); L.pruefe(ja(be) and "noch nicht" in be.inner_text("#nd-anfragen"), "Anfrage ohne Verbindung wartet auf den Abgleich", be.inner_text("#haupt")[:500])
            setze(U, ("n4", "notdienst", {"person": curt, "name": "Curt Kiefer"})); be.context.set_offline(False); abgleich(be); bild(be, "handy-konflikt")
            L.pruefe("hat den Notdienst vom" in be.inner_text("body") or be.locator("#nd-anfragen").count() == 0, "nicht mehr mögliche Anfrage wird gemeldet", be.inner_text("body")[:900])
            for n, x in (("emil", em), ("berta", be), ("curt", cu), ("admin", pg)):
                L.pruefe(not x.fehler, "keine Skriptfehler: " + n, x.fehler)
            b.close()
    finally:
        U.ende()
    L.ende()


if __name__ == "__main__":
    main()
