"""Notdienst in der Oberfläche (27.12.2026): vergeben, vorplanen, importieren, anfragen, zusagen, einzelne Tage abgeben, aufheben, Vertretung,
Arbeitszeiten in den Einstellungen, Kalender, Mein Bereich, Handy ohne Überbreite, Konto „Benutzer“ nur lesend. Alle Namen sind erfunden.
Start: python3 tests/browser_notdienst.py · Bilder: BILDER=<Ordner>"""
import datetime, os, re, sys
from playwright.sync_api import sync_playwright
from ibn_helfer import Lauf, aufbauen, browser, liste, speichere, HIER
from sicherheit_test import PW, req

L = Lauf("browser_notdienst"); BILDER = os.environ.get("BILDER", "")
J = datetime.date.today().year + 1       # immer ein ganzes Jahr in der Zukunft
ERSTER = next(datetime.date(J, 1, t) for t in range(1, 8) if datetime.date(J, 1, t).weekday() == 4)      # erster Freitag


def freitag(n):
    return ERSTER + datetime.timedelta(7 * n)


def zeit(d, u):
    return "%sT%s" % (d.isoformat(), u)


def anmelden(b, U, login, w=1400, h=1000, handy=False, dunkel=False):
    c = b.new_context(viewport={"width": w, "height": h}, is_mobile=handy, has_touch=handy, service_workers="block", device_scale_factor=2 if BILDER else 1, color_scheme="dark" if dunkel else "light")
    pg = c.new_page(); pg.set_default_timeout(12000); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", PW.get(login, PW["admin"])); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
    abgleich(pg)
    return pg


def abgleich(pg):
    """Alles senden und den Stand des Servers holen"""
    pg.wait_for_timeout(150)
    pg.evaluate("async () => { const m = await import('./js/speicher.js'); for (let i = 0; i < 40; i++) { await m.abgleich(); if (!m.S.offen) break; await new Promise(r => setTimeout(r, 150)); } (await import('./js/kern.js')).UI.neuZeichnen(); }")


def geh(pg, h):
    pg.goto(pg.url.split("#")[0] + h); pg.wait_for_selector("#haupt h1"); pg.wait_for_timeout(200)


def jahr(pg):
    while int(pg.inner_text(".werkzeug .monat")) < J:
        pg.click("[data-a=ndJahr][data-s='1']")


def bild(pg, name):
    if BILDER:
        os.makedirs(BILDER, exist_ok=True); pg.wait_for_timeout(250); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def dlg(pg):
    pg.wait_for_selector("dialog[open]"); return pg.locator("dialog[open]").last


def ja(pg):
    n = pg.locator("dialog[open]").count(); pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(200)
    return pg.locator("dialog[open]").count() < n


def tag(pg, d):
    """Tag der Jahresübersicht öffnen"""
    pg.click('.nd-jahr td[data-d="%s"]' % d.isoformat()); return dlg(pg)


def ohne_uhr(pg, sel="#haupt"):
    """Vorgabe 27.12.2026: Notdienste stehen nur mit Wochentag und Datum da"""
    return not re.search(r"\d\d:\d\d", pg.inner_text(sel))


def weiter(pg):
    pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(120)


def breite(pg):
    return pg.evaluate("document.documentElement.scrollWidth - innerWidth")


def main():
    U = aufbauen()
    try:
        ids = {}
        for login, name, rolle in (("berta", "Berta Birke", "Techniker"), ("curt", "Curt Kiefer", "Techniker"), ("lena", "Lena Leser", "Benutzer")):
            PW[login] = login + "geheim1"
            req(U.host, "/api/benutzer", {"login": login, "name": name, "rolle": rolle, "passwort": "start12345"}, U.tok["admin"])
            t = req(U.host, "/api/anmelden", {"login": login, "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": PW[login]}, t)
        with sync_playwright() as p:
            b, erst = browser(U, p); erst.close()
            pg = anmelden(b, U, "admin")
            ids = {k["name"]: k["id"] for k in pg.evaluate("async () => (await import('./js/fach.js')).technikerKonten()")}
            geh(pg, "#/notdienst"); jahr(pg)
            L.pruefe("Noch keine Notdienste" in pg.inner_text("#haupt"), "leere Seite sagt, was zu tun ist")

            # --- vergeben
            pg.click('.nd-jahr td[data-d="%s"]' % freitag(0).isoformat()); d = dlg(pg)
            L.pruefe([d.locator('[data-k="%s"]' % k).input_value() for k in ("von", "vonUhr", "bis", "bisUhr")] == [freitag(0).isoformat(), "14:00", freitag(1).isoformat(), "08:00"] and ohne_uhr(pg, "dialog[open]"), "neuer Dienst: Freitag 14 Uhr bis Freitag 8 Uhr vorbelegt, sichtbar sind nur die Tage")
            d.locator('[data-k="person"]').select_option(ids["Berta Birke"]); ja(pg)
            D = liste(pg, "notdienst"); L.pruefe(len(D) == 1 and D[0]["person"] == ids["Berta Birke"] and D[0]["von"] == zeit(freitag(0), "14:00"), "Dienst gespeichert", D)
            pg.click("[data-a=ndNeu]"); d = dlg(pg); d.locator('[data-k="person"]').select_option(ids["Curt Kiefer"]); d.locator('[data-k="von"]').fill(freitag(0).isoformat()); d.locator('[data-k="von"]').dispatch_event("change"); d.locator(".nd-genau summary").click(); d.locator('[data-k="vonUhr"]').fill("15:00"); d.locator('[data-k="vonUhr"]').dispatch_event("change"); L.pruefe(d.locator('[data-k="bis"]').input_value() == freitag(1).isoformat() and "15:00" in d.locator("#nd-spanne").inner_text(), "Ende zieht nach; abweichende Uhrzeit steht dabei", d.locator("#nd-spanne").inner_text())
            L.pruefe(not ja(pg) and "Überschneidet sich" in d.inner_text(), "Überschneidung wird im Dialog abgelehnt", d.inner_text()[-200:]); d.locator("[data-zu]").first.click()

            # --- vorplanen: reihum, belegte Woche bleibt
            pg.click("[data-a=ndVorplanen]"); d = dlg(pg)
            pg.fill("#vp-ab", freitag(0).isoformat()); pg.locator("#vp-ab").dispatch_event("change"); pg.fill("#vp-bis", freitag(6).isoformat()); pg.locator("#vp-bis").dispatch_event("change")
            L.pruefe([x.strip() for x in d.locator(".nd-reihe li>span").all_inner_texts()] == ["Berta Birke"], "Reihenfolge beginnt mit den bisherigen Diensthabenden")
            d.locator('[data-r="dazu"]').select_option(ids["Curt Kiefer"]); d.locator('[data-r="hoch"][data-i="1"]').click()
            L.pruefe([x.strip() for x in d.locator(".nd-reihe li>span").all_inner_texts()] == ["Curt Kiefer", "Berta Birke"], "Reihenfolge änderbar")
            t = d.locator("#vp-vor").inner_text(); L.pruefe("6 Dienste werden angelegt" in t and "1 Woche ist schon vergeben" in t, "Vorschau nennt neue und vergebene Wochen", t[:200]); bild(pg, "pc-vorplanen")
            ja(pg); abgleich(pg); D = sorted(liste(pg, "notdienst"), key=lambda x: x["von"])
            L.pruefe([x["name"] for x in D] == ["Berta Birke"] + ["Curt Kiefer", "Berta Birke"] * 3, "sieben Dienste reihum am Server", [x["name"] for x in D])
            L.pruefe(pg.locator(".nd-frei").count() > 40, "Lücken im Plan sind als offen markiert")
            L.pruefe(breite(pg) <= 0, "PC ohne Überbreite", breite(pg)); bild(pg, "pc-jahr")

            # --- Berta: sieht ihren Dienst, fragt Curt nach einem Tausch
            be = anmelden(b, U, "berta"); L.pruefe("Dein nächster Dienst" in be.inner_text("#mein-notdienst") and "neue Dienste für dich" in be.inner_text("#mein-notdienst"), "Mein Bereich: eigener Dienst und Neuigkeit", be.inner_text("#haupt")[:300])
            L.pruefe(be.locator('#hauptmenue [data-nav="#/notdienst"] .nav-zahl').count() == 1, "Zahl am Menüpunkt"); bild(be, "pc-mein-bereich")
            be.click("[data-a=ndGesehen]"); be.wait_for_timeout(200); L.pruefe("neue Dienste" not in be.inner_text("#mein-notdienst") and be.locator('#hauptmenue .nav-zahl').count() == 0, "„Gesehen“ räumt Hinweis und Zahl weg")
            geh(be, "#/notdienst"); jahr(be); L.pruefe(be.locator("[data-a=ndVorplanen],[data-a=ndNeu],[data-a=ndImport]").count() == 0, "ohne Recht keine Knöpfe zum Vergeben")
            L.pruefe("C. Kiefer" in be.inner_text(".nd-jahr"), "jeder sieht die Dienste der anderen")
            tag(be, freitag(0) + datetime.timedelta(2)).locator("[data-a=ndTauschen]").click(); be.wait_for_timeout(150); d = dlg(be)
            L.pruefe(d.locator(".nd-schritte li").count() == 3 and "Welchen Dienst gibst du ab" in d.inner_text() and d.locator('[data-w="dienst"]:checked').input_value() == zeit(freitag(0), "14:00"), "Schritt 1: eigener Dienst vorgewählt", d.inner_text()[:300]); bild(be, "pc-tausch-1")
            weiter(be); L.pruefe("Welchen Dienst bekommst du dafür" in d.inner_text() and "Du gibst ab" in d.inner_text() and be.evaluate("document.activeElement.classList.contains('nd-frage')"), "Schritt 2: Dienst des Kollegen, eigener bleibt sichtbar", d.inner_text()[:300])
            weiter(be); L.pruefe("Bitte einen Dienst wählen" in d.inner_text(), "ohne Auswahl geht es nicht weiter"); d.locator('[data-w="dienst"][value="%s"]' % zeit(freitag(1), "14:00")).check(); bild(be, "pc-tausch-2")
            d.locator('[data-w="zurueck"]').click(); L.pruefe("Welchen Dienst gibst du ab" in d.inner_text(), "Zurück führt zum Schritt davor"); weiter(be); L.pruefe(d.locator('[data-w="dienst"]:checked').count() == 1, "Auswahl bleibt nach Zurück erhalten")
            weiter(be); t = d.inner_text(); L.pruefe("Du gibst ab" in t and "Du bekommst dafür" in t and "an Curt Kiefer" in t and "sobald Curt Kiefer zusagt" in t and ohne_uhr(be, "dialog[open]"), "Schritt 3 fasst den Tausch zusammen, ohne Uhrzeiten", t); d.locator("#nw-text").fill("Passt das?"); bild(be, "pc-tausch-3")
            L.pruefe(ja(be), "Anfrage gestellt", d.inner_text()[-200:] if be.locator("dialog[open]").count() else None); abgleich(be)
            L.pruefe("wartet auf Antwort" in be.inner_text("#nd-anfragen"), "eigene Anfrage steht offen auf der Seite")

            # --- Curt sagt zu (Handy)
            cu = anmelden(b, U, "curt", 390, 844, True); L.pruefe(all(x in cu.inner_text("#mein-notdienst") for x in ("Berta Birke fragt dich", "Du gibst ab", "Du bekommst dafür", "Passt das?")) and ohne_uhr(cu, "#mein-notdienst"), "Anfrage steht in Mein Bereich", cu.inner_text("#haupt")[:300]); bild(cu, "handy-mein-bereich")
            cu.context.set_offline(True); cu.locator("#mein-notdienst [data-a=ndZusagen]").click(); dlg(cu); ja(cu); geh(cu, "#/notdienst"); jahr(cu)
            L.pruefe("noch nicht bestätigt" in cu.locator(".nd-woche").first.inner_text(), "Zusage ohne Verbindung steht als „noch nicht bestätigt“ da", cu.locator(".nd-woche").first.inner_text())
            cu.context.set_offline(False); abgleich(cu); L.pruefe("noch nicht bestätigt" not in cu.inner_text(".nd-liste"), "nach dem Abgleich bestätigt")
            geh(cu, "#/notdienst"); jahr(cu); L.pruefe(cu.locator(".nd-liste").count() == 1 and breite(cu) <= 0, "Handy: Wochenliste ohne Überbreite", breite(cu)); L.pruefe(ohne_uhr(cu), "Seite nennt nur Wochentag und Datum", cu.inner_text("#haupt")[:400]); bild(cu, "handy-liste")
            L.pruefe(min(cu.evaluate("[...document.querySelectorAll('#haupt button')].filter(x=>x.offsetParent).map(x=>x.offsetHeight)")) >= 43, "Handy: Tippflächen mindestens 44 px")
            erster = cu.locator(".nd-woche").first.inner_text(); L.pruefe("Curt Kiefer" in erster and "getauscht" in erster, "Tausch gilt mit der Zusage", erster)
            abgleich(be); L.pruefe("hat deine Anfrage angenommen" in be.inner_text(".nd-neu"), "Antragsteller sieht die Antwort", be.inner_text("#haupt")[:400])
            abgleich(pg); L.pruefe("Tausch zwischen Berta Birke und Curt Kiefer" in pg.inner_text(".nd-neu"), "Vergabeberechtigter bekommt einen Hinweis")

            # --- Curt gibt zwei Tage ab, ohne Gegentausch
            geh(cu, "#/notdienst"); jahr(cu); cu.locator('.nd-woche[data-von="%s"]' % zeit(freitag(3), "14:00")).click(); d = dlg(cu); bild(cu, "handy-dienst"); d.locator("[data-a=ndAbgeben]").click(); cu.wait_for_timeout(150); d = dlg(cu); von, bis = zeit(freitag(3) + datetime.timedelta(1), "08:00"), zeit(freitag(3) + datetime.timedelta(3), "08:00")
            d.locator('[data-w="tage"]').click(); weiter(cu); L.pruefe("mindestens einen Tag" in d.inner_text(), "ohne Tag geht es nicht weiter"); L.pruefe(d.locator('[data-w="tag"]').count() == 7, "sieben Tage zum Antippen")
            d.locator('[data-w="tag"][data-i="1"]').tap(); d.locator('[data-w="tag"][data-i="2"]').tap(); L.pruefe(d.locator('[data-w="tag"][aria-pressed=true]').count() == 2 and ohne_uhr(cu, "dialog[open]"), "zwei Tage angetippt", d.locator(".nd-auswahl").inner_text()); bild(cu, "handy-abgeben-1")
            L.pruefe(min(cu.evaluate("[...document.querySelectorAll('dialog[open] .dlg-inhalt button, dialog[open] footer button, dialog[open] .nd-wahl label')].filter(x=>x.offsetParent).map(x=>x.offsetHeight)")) >= 43, "Dialog: Tippflächen mindestens 44 px")
            weiter(cu); L.pruefe("Wer soll übernehmen" in d.inner_text() and "Lena Leser" not in d.inner_text(), "Konten ohne Techniker-Rolle stehen nicht zur Wahl"); d.locator('[data-w="partner"][value="%s"]' % ids["Berta Birke"]).check(); bild(cu, "handy-abgeben-2"); weiter(cu)
            L.pruefe(d.locator(".nd-danach li").count() == 3, "Vorschau zeigt den geteilten Dienst", d.locator("#nw").inner_text()); L.pruefe(cu.evaluate("(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth - d.clientWidth; })()") <= 1, "Dialog am Handy ohne Überbreite"); bild(cu, "handy-abgeben-3")
            L.pruefe(ja(cu), "einzelne Tage angefragt"); abgleich(cu); abgleich(be); geh(be, "#/notdienst"); be.locator("#nd-anfragen [data-a=ndZusagen]").click(); dlg(be); ja(be); abgleich(be); abgleich(pg)
            wirk = pg.evaluate("async () => (await import('./js/notdiensthinweise.js')).stand().W.map(s => [s.von, s.bis, s.name])")
            L.pruefe([von, bis, "Berta Birke"] in [list(x) for x in wirk] and len(wirk) == 9, "zwei Tage übernommen, Rest bleibt", wirk)
            L.pruefe(len(liste(be, "notdiensttausch")) == 2 and be.locator("#nd-anfragen").count() == 0, "keine offene Anfrage mehr")

            # --- Übernehmen und ablehnen
            tag(be, freitag(5) + datetime.timedelta(1)).locator("[data-a=ndUebernehmen]").click(); be.wait_for_timeout(150); weiter(be); L.pruefe("von Curt Kiefer" in dlg(be).inner_text() and ja(be), "Dienst eines Kollegen angefragt"); abgleich(be); abgleich(cu); geh(cu, "#/notdienst"); cu.locator("#nd-anfragen [data-a=ndAblehnen]").click(); abgleich(cu); abgleich(be)
            L.pruefe("abgelehnt" in be.inner_text(".nd-neu"), "Ablehnung kommt an", be.inner_text("#haupt")[:300])

            # --- aufheben und Vertretung durch den Vergabeberechtigten
            geh(pg, "#/notdienst"); jahr(pg); d = tag(pg, freitag(3) + datetime.timedelta(1)); bild(pg, "pc-dienst"); d.locator("[data-a=ndAufheben]").first.click(); pg.wait_for_timeout(150); dlg(pg); ja(pg); abgleich(pg)
            L.pruefe(len(pg.evaluate("async () => (await import('./js/notdiensthinweise.js')).stand().W")) == 7, "aufgehobener Wechsel stellt den Dienst davor wieder her"); abgleich(cu); L.pruefe("aufgehoben" in cu.inner_text(".nd-neu"), "Techniker sieht die Aufhebung")
            tag(pg, freitag(4) + datetime.timedelta(1)).locator("[data-a=ndVertretung]").click(); pg.wait_for_timeout(150); d = dlg(pg); weiter(pg); d.locator('[data-w="partner"][value="%s"]' % ids["Curt Kiefer"]).check(); weiter(pg); L.pruefe("gilt sofort" in d.inner_text(), "Vertretung: Zusammenfassung"); ja(pg); abgleich(pg)
            L.pruefe(any(w.get("direkt") and w["stand"] == "angenommen" for w in liste(pg, "notdiensttausch")), "Vertretung gilt sofort")

            # --- Arbeitszeiten und Feiertage in den Einstellungen
            geh(pg, "#/einstellungen/kataloge/notdienst"); L.pruefe(pg.locator('#ne-zeiten li[data-tag="5"] [data-e=bis]').input_value() == "14:00" and pg.locator('#ne-zeiten li[data-tag="1"] [data-e=bis]').input_value() == "17:00", "Arbeitszeiten vorbelegt: Mo–Do bis 17 Uhr, Fr bis 14 Uhr"); bild(pg, "pc-einstellungen")
            f = pg.locator('#ne-zeiten li[data-tag="1"] [data-e=von]'); f.fill("07:30"); f.dispatch_event("change"); pg.wait_for_timeout(200); pg.locator('#ne-zeiten li[data-tag="4"] input[type=checkbox]').click(); pg.wait_for_timeout(200); abgleich(pg)
            e = pg.evaluate("async () => JSON.parse(JSON.stringify((await import('./js/speicher.js')).hol('notdienst')))"); L.pruefe(e.get("az_1") == {"von": "07:30", "bis": "17:00"} and e.get("az_4") == {"von": "", "bis": ""}, "Arbeitszeiten änderbar und am Server", e)
            pg.click("[data-a=neFtNeu]"); d = dlg(pg); d.locator('[data-k="datum"]').fill("%d-06-15" % J); d.locator('[data-k="name"]').fill("Betriebsausflug"); ja(pg); L.pruefe("Betriebsausflug" in pg.inner_text("#ne-feiertage"), "eigener freier Tag eingetragen")

            # --- Import der erfundenen Jahresübersicht (Jahr der Vorlage: 2027)
            geh(pg, "#/notdienst"); pg.locator(".titelzeile details summary").click()
            with pg.expect_file_chooser() as fc:
                pg.click("[data-a=ndImport]")
            fc.value.set_files(os.path.join(HIER, "beispieldaten", "notdienst_jahr.pdf")); d = dlg(pg); L.pruefe("2027 importieren" in d.inner_text() and d.locator(".nd-zuordnung label").count() >= 5, "Import liest Jahr und Namen", d.inner_text()[:200])
            L.pruefe(not ja(pg), "ohne Zuordnung wird nichts übernommen"); w = d.locator(".nd-zuordnung select")
            w.nth(0).select_option(ids["Berta Birke"]); w.nth(1).select_option("+"); bild(pg, "pc-import"); vor = len(liste(pg, "notdienst")); L.pruefe(ja(pg), "Import übernommen", d.inner_text()[-300:] if pg.locator("dialog[open]").count() else None); abgleich(pg)
            D = liste(pg, "notdienst"); L.pruefe(len(D) > vor + 5 and any(x.get("quelle") == "import" for x in D) and len(liste(pg, "person")) == 1, "importierte Dienste und neuer Techniker am Server", [vor, len(D)])
            with pg.expect_file_chooser() as fc:
                pg.locator(".titelzeile details summary").click(); pg.click("[data-a=ndImport]")
            fc.value.set_files(os.path.join(HIER, "beispieldaten", "notdienst_jahr.xlsx")); d = dlg(pg); L.pruefe("schon vorhanden" in d.inner_text() or d.locator(".nd-zuordnung").count() == 1, "Excel-Vorlage wird ebenso gelesen"); d.locator("[data-zu]").first.click()

            # --- Monatskalender
            geh(be, "#/kalender"); abgleich(be)
            while str(J) not in be.inner_text(".werkzeug .monat"):
                be.click("[data-a=kaMonat][data-s='1']")
            L.pruefe(be.locator(".knd").count() > 15 and be.locator(".knd.mein").count() > 0 and "Neujahr" in be.inner_text(".kalender") and not any(re.search(r"\d\d:\d\d", x) for x in be.eval_on_selector_all(".knd", "L => L.map(x => x.title + x.textContent)")), "Monatskalender zeigt Notdienst und Feiertag"); bild(be, "pc-kalender")
            geh(cu, "#/kalender"); L.pruefe(breite(cu) <= 0, "Kalender am Handy ohne Überbreite")

            # --- Benutzer: nur ansehen
            le = anmelden(b, U, "lena"); geh(le, "#/notdienst"); jahr(le); d = tag(le, freitag(1) + datetime.timedelta(1)); L.pruefe(d.locator(".nd-aktionen button").count() == 0 and le.locator("#nd-mein").count() == 0, "Benutzer sieht den Plan, ohne Knöpfe"); d.locator("[data-zu]").first.click()

            # --- Android-App: Erinnerungen übergeben, Meldungen erlauben (Brücke nachgestellt)
            cu.evaluate("() => { window.SBAndroid = { plan: null, an: false, notdienstPlanen(s) { this.plan = JSON.parse(s); }, meldungenErlaubt() { return this.an; }, meldungenErlauben() { this.an = true; window.meldungenErgebnis(true); } }; }")
            abgleich(cu); plan = cu.evaluate("window.SBAndroid.plan"); L.pruefe(plan and all(x["zeit"] > 1.7e12 and x["titel"] and x["text"] and ":" not in x["text"] for x in plan) and any("Morgen" in x["titel"] for x in plan), "App bekommt die Erinnerungen als Liste", plan)
            geh(cu, "#/notdienst"); cu.click("[data-a=ndMeldungen]"); cu.wait_for_timeout(200); L.pruefe(cu.locator("[data-a=ndMeldungen]").count() == 0, "Knopf verschwindet, sobald Meldungen erlaubt sind")

            # --- dunkel, Handy, alle Seiten
            dk = anmelden(b, U, "admin", 390, 844, True, True)
            for h in ("#/notdienst", "#/einstellungen/kataloge/notdienst"):
                geh(dk, h); L.pruefe(breite(dk) <= 0, "Handy %s ohne Überbreite" % h, breite(dk)); bild(dk, "handy-dunkel-" + h.split("/")[1])
            for n, x in (("admin", pg), ("berta", be), ("curt", cu), ("lena", le), ("dunkel", dk)):
                L.pruefe(not x.fehler, "keine Skriptfehler: " + n, x.fehler)
            b.close()
    finally:
        U.ende()
    L.ende()


if __name__ == "__main__":
    main()
