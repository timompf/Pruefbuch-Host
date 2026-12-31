"""Browsertest – Rolle Monteur, Vorgaben der Rollen, Stammdaten-Rechte (Auftrag Timon 20.12.2026).
Aufruf: python tests/browser_rollenrechte.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import req
from ibn_helfer import Lauf, aufbauen, browser, hol, warte, ok, expect

L = Lauf("Rollenrechte")
U = aufbauen()
SYNC = "import('./js/speicher.js').then(m => m.abgleich(true))"


def konto(login, name, rolle, pw):
    req(U.host, "/api/benutzer", {"login": login, "name": name, "rolle": rolle, "passwort": "start12345"}, U.A)
    t = req(U.host, "/api/anmelden", {"login": login, "passwort": "start12345"})[1]["token"]
    req(U.host, "/api/passwort", {"alt": "start12345", "neu": pw}, t)


def anmelden(b, login, pw, breite=1300):
    s = b.new_page(viewport={"width": breite, "height": 900}); s.fehler = []
    s.on("pageerror", lambda e: s.fehler.append("pageerror: %s" % e)); s.on("dialog", lambda d: d.accept())
    s.goto(U.host); s.fill("#f-login", login); s.fill("#f-passwort", pw); s.click("#anm button.primaer"); s.wait_for_selector("#haupt")
    return s


def knoepfe(s, *namen):
    return {n: s.locator('#haupt [data-a="%s"]' % n).count() for n in namen}


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        konto("mia", "Mia Montage", "Monteur", "miageheim12")
        konto("tom", "Tom Tech", "Techniker", "tomgeheim12")
        # ---------- Rollen-Auswahl im Benutzer-Dialog
        pg.goto(U.host + "/#/einstellungen/benutzer"); pg.wait_for_selector('[data-a="bnNeu"]'); pg.click('[data-a="bnNeu"]')
        rollen = pg.evaluate("[...document.querySelectorAll('dialog[open] select option')].map(o => o.value || o.textContent)")
        L.pruefe("Monteur" in rollen, "Benutzer anlegen: Rolle „Monteur“ wählbar", rollen)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        # ---------- Monteur: Anlage ohne Prüf-, IBN- und Stammdaten-Knöpfe, Einsatz ja
        sm = anmelden(b, "mia", "miageheim12", 390)
        sm.goto(U.host + "/#/anlage/a1"); sm.wait_for_selector("#an-vorort", state="attached")
        k = knoepfe(sm, "anHaupt", "anlageBearb", "kundeBearb", "objektBearb", "anVertragskunde", "kontaktNeu")
        L.pruefe(k["anHaupt"] == 1 and sm.locator('#an-vorgang [data-a="anVorgang"]').count() == 1, "Monteur: beginnt nur die Wartung selbst (23.12.2026)", k)
        # seit 21.12.2026: „Bearbeiten“ bleibt, wird aber zum Änderungsvorschlag; Zuordnungen („ändern“) gibt es nicht
        L.pruefe(k["anlageBearb"] == k["kundeBearb"] == k["objektBearb"] == k["kontaktNeu"] == 1 and k["anVertragskunde"] == 0, "Monteur: Bearbeiten nur als Vorschlag, kein Vertragskunde ändern", k)
        sm.locator('#an-vorort .ld-e[data-k^="kunde:"]').first.click(); sm.locator('#haupt [data-a="kundeBearb"]').click(); sm.wait_for_selector("dialog[open] .sv-dialoghinweis")
        L.pruefe("Änderung vorschlagen" in sm.inner_text("dialog[open] h2, dialog[open] header") if sm.locator("dialog[open] h2, dialog[open] header").count() else True, "Monteur: Dialog heißt „… – Änderung vorschlagen“")
        sm.keyboard.press("Escape"); sm.wait_for_timeout(300)
        sm.goto(U.host + "/#/"); sm.wait_for_selector("#haupt h1")
        L.pruefe(sm.locator('[data-a="neueAnlage"]').count() == 0, "Monteur: kein „＋ Neuer Kunde / neue Anlage“ in der Übersicht")
        r = sm.evaluate("import('./js/ibn.js').then(m => m.ibnStarten('a1'))")
        L.pruefe(r is None and sm.locator("dialog[open]").count() == 0, "Monteur: Inbetriebnahme starten über den Programmweg abgelehnt (kein Dialog)")
        # ---------- Techniker: wie bisher
        st = anmelden(b, "tom", "tomgeheim12")
        st.goto(U.host + "/#/anlage/a1"); st.wait_for_selector("#an-vorort", state="attached")
        k = knoepfe(st, "anHaupt", "anlageBearb", "kundeBearb")
        L.pruefe(k["anHaupt"] == 1 and st.evaluate("import('./js/fach.js').then(F => F.startStand('inbetriebnahme'))") == "zugewiesen" and k["anlageBearb"] == 1 and k["kundeBearb"] == 1, "Techniker: Wartung selbst, Inbetriebnahme nur zugewiesen, Bearbeiten wie bisher", k)
        # ---------- Administrator: Vorgaben der Rollen – Inbetriebnahme und Kundendaten für Techniker abschalten
        pg.goto(U.host + "/#/einstellungen/benutzer/rechte"); pg.wait_for_selector("#rollenvorgaben")
        kb = '#rollenvorgaben input[data-rolle="Techniker"][data-art="%s"][data-k="%s"]'
        ws = '#rollenvorgaben select[data-rolle="Techniker"][data-v="inbetriebnahme"]'      # seit 23.12.2026 Auswahl selbst / nur zugewiesen / nein
        L.pruefe(pg.input_value(ws) == "zugewiesen" and not pg.locator(kb % ("taetig", "auftraege")).is_checked()
                 and not pg.locator('#rollenvorgaben input[data-rolle="Monteur"][data-art="stamm"][data-k="anlage"]').is_checked(), "Tabelle zeigt die mitgelieferten Vorgaben")
        pg.select_option(ws, ""); pg.wait_for_selector(kb % ("stamm", "kunde"))
        pg.locator(kb % ("stamm", "kunde")).uncheck(); pg.wait_for_timeout(300)
        e = hol(pg, "rollenrechte") or {}
        L.pruefe("inbetriebnahme" not in e.get("Techniker", {}).get("taetig", ["inbetriebnahme"]) and "kunde" not in e.get("Techniker", {}).get("stamm", ["kunde"]), "Haken gespeichert (Einstellung „rollenrechte“)", e)
        L.pruefe(pg.locator('[data-a="rvAuslieferung"]').count() == 1, "„Auslieferungsstand wiederherstellen“ erscheint nach einer Änderung")
        for _ in range(2):
            pg.evaluate(SYNC); pg.wait_for_timeout(600); st.evaluate(SYNC); st.wait_for_timeout(600)
        st.goto(U.host + "/#/"); st.goto(U.host + "/#/anlage/a1"); st.wait_for_selector("#an-vorort", state="attached")
        k = knoepfe(st, "anHaupt", "anlageBearb", "kundeBearb")
        L.pruefe(k["anHaupt"] == 1 and st.evaluate("import('./js/fach.js').then(F => F.startStand('inbetriebnahme'))") == "" and k["anlageBearb"] == 1, "Techniker nach geänderter Vorgabe: kein „Inbetriebnahme“, Anlage weiter", k)
        L.pruefe(st.evaluate("import('./js/fach.js').then(F => F.nurVorschlag('kunde') && !F.nurVorschlag('anlage'))"), "Techniker ohne Kundendaten-Recht: Kunde nur noch als Vorschlag (seit 21.12.2026)")
        # ---------- Rechte-Dialog: eigene Stammdaten-Auswahl
        pg.goto(U.host + "/#/einstellungen/benutzer"); pg.wait_for_selector('[data-a="bnRechte"]')
        pg.locator('tr', has_text="Mia Montage").locator('[data-a="bnRechte"]').click(); pg.wait_for_selector("#rc-stamm")
        L.pruefe(pg.locator("#rc-stammalle").is_checked() and not pg.locator('[data-rcs="objekt"]').is_checked(), "Rechte-Dialog: Stammdaten zeigt die Vorgabe der Rolle (Monteur: keine)")
        pg.locator("#rc-stammalle").uncheck(); pg.locator('[data-rcs="objekt"]').check(); pg.locator("dialog[open] button.primaer").click(); pg.wait_for_timeout(600)
        x = next(u for u in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if u["login"] == "mia")
        L.pruefe(x["rechte"].get("stamm") == ["objekt", "vorschlag"], "eigene Stammdaten-Auswahl gespeichert (Vorschlagen aus der Vorgabe bleibt)", x.get("rechte"))
        L.pruefe(pg.locator('tr', has_text="Mia Montage").locator("small", has_text="Stammdaten: Objekte, Vorschläge").count() == 1, "Benutzerliste nennt die Stammdaten-Auswahl")
        # ---------- Dokument-Rechte als Vorgabe der Rolle (21.12.2026)
        pg.goto(U.host + "/#/einstellungen/benutzer/rechte"); pg.wait_for_selector("#rollenvorgaben")
        kd = '#rollenvorgaben input[data-rolle="%s"][data-art="dok"][data-k="dok_loeschen"]'
        L.pruefe(not pg.locator(kd % "Techniker").is_checked() and pg.locator(kd % "Projektleiter").is_checked(), "Tabelle: Dokument-Rechte wie bisher (löschen ab Projektleiter)")
        pg.locator(kd % "Techniker").check(); pg.wait_for_timeout(300)
        e = hol(pg, "rollenrechte") or {}
        L.pruefe("dok_loeschen" in e.get("Techniker", {}).get("dok", []) and "kunde" not in e.get("Techniker", {}).get("stamm", ["kunde"]), "Dokument-Recht gespeichert, übrige Vorgaben bleiben", e)
        # ---------- Automatisch abmelden je Rolle und Konto (21.12.2026)
        L.pruefe(pg.locator('#abmeldenvorgaben select[data-rolle]').count() == 5, "Abmelden: Auswahl für alle fünf Rollen")
        pg.locator('#abmeldenvorgaben select[data-rolle="Techniker"]').select_option("5"); pg.wait_for_timeout(300)
        e = hol(pg, "rollenrechte") or {}
        L.pruefe(e.get("Techniker", {}).get("abmelden") == 5 and "dok_loeschen" in e.get("Techniker", {}).get("dok", []), "Abmelden für Techniker gespeichert, Dokument-Recht bleibt", e)
        pg.locator('tr', has_text="Admin").first.locator('[data-a="bnRechte"]').click(); pg.wait_for_selector("#rc-abmelden")
        L.pruefe(pg.locator("dialog[open] #rc-stamm").count() == 0, "Rechte eines Administrators: nur „Automatisch abmelden“")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        for _ in range(2):
            pg.evaluate(SYNC); pg.wait_for_timeout(600); st.evaluate(SYNC); st.wait_for_timeout(600)
        st.goto(U.host + "/#/einstellungen/konto"); st.wait_for_selector('select[data-c="gtSperre"]')
        opt = st.evaluate("[...document.querySelectorAll('select[data-c=gtSperre] option')].map(o => o.value)")
        L.pruefe(opt == ["0"] and "spätestens nach 5 Minuten" in st.inner_text("#haupt"), "Techniker: Gerät zeigt die Vorgabe, längere Zeiten nicht wählbar", opt)
        w = st.evaluate("import('./js/fach.js').then(F => F.abmeldenWirksam().min)")
        L.pruefe(w == 5, "Techniker: wirksam 5 Minuten", w)
        st.evaluate("(() => { const n = Date.now() + 6 * 60000; Date.now = () => n; })()")
        st.wait_for_selector("#f-login", timeout=40000)
        L.pruefe("automatisch abgemeldet (Vorgabe des Administrators)" in st.inner_text("body"), "Techniker nach 5 Minuten ohne Eingabe abgemeldet, Hinweis nennt die Vorgabe")
        pg.goto(U.host + "/#/einstellungen/benutzer"); pg.wait_for_selector('[data-a="bnRechte"]')
        pg.locator('tr', has_text="Tom Tech").locator('[data-a="bnRechte"]').click(); pg.wait_for_selector("#rc-abmelden")
        pg.select_option("#rc-abmelden", "60"); pg.locator("dialog[open] button.primaer").click(); pg.wait_for_timeout(600)
        x = next(u for u in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if u["login"] == "tom")
        L.pruefe(x["rechte"].get("abmelden") == 60, "Rechte-Dialog: eigener Wert des Kontos gespeichert", x.get("rechte"))
        L.pruefe(pg.locator('tr', has_text="Tom Tech").locator("small", has_text="abmelden nach 1 Stunde").count() == 1, "Benutzerliste nennt den Wert")
        # ---------- Änderungsvorschlag: Monteur schlägt vor, Administrator übernimmt (21.12.2026)
        for _ in range(2):
            pg.evaluate(SYNC); pg.wait_for_timeout(600); sm.evaluate(SYNC); sm.wait_for_timeout(600)
        sm.goto(U.host + "/#/"); sm.goto(U.host + "/#/anlage/a1"); sm.wait_for_selector('#haupt [data-a="kundeBearb"]')
        sm.wait_for_selector('#an-vorort .ld-d.wahl[data-k^="kunde:"]'); sm.locator('#haupt [data-a="kundeBearb"]').click(); sm.wait_for_selector("dialog[open] .sv-dialoghinweis")
        sm.fill("dialog[open] #f-telefon", "0711 123456"); sm.locator("dialog[open] button.primaer").click(); sm.wait_for_timeout(500)
        v = sm.evaluate("import('./js/speicher.js').then(m => m.liste('stammvorschlag'))")
        L.pruefe(len(v) == 1 and v[0]["felder"] == {"telefon": "0711 123456"} and v[0]["status"] == "offen" and v[0]["namen"].get("telefon", "").startswith("Telefon"), "Vorschlag angelegt: nur das geänderte Feld, mit Bezeichnung", v)
        L.pruefe(not sm.evaluate("import('./js/speicher.js').then(m => m.hol('k1').telefon || '')"), "Kundendaten selbst unverändert")
        L.pruefe(sm.locator("#haupt .sv-hinweis").count() == 1, "Anlage zeigt den offenen Vorschlag")
        for _ in range(2):
            sm.evaluate(SYNC); sm.wait_for_timeout(600); pg.evaluate(SYNC); pg.wait_for_timeout(600)
        pg.goto(U.host + "/#/vorgaenge/vorschlaege"); pg.wait_for_selector("#sv-liste")
        L.pruefe(pg.locator("#vg-sv-zaehler").inner_text().strip() == "1", "Vorgänge › Änderungsvorschläge: Zähler 1")
        L.pruefe("0711 123456" in pg.inner_text("#sv-liste") and "Mia Montage" in pg.inner_text("#sv-liste"), "Liste zeigt Änderung und Vorschlagenden")
        pg.locator('#sv-liste [data-a="svAnnehmen"]').click(); pg.wait_for_selector("dialog[open]"); pg.locator("dialog[open] button.primaer").click(); pg.wait_for_timeout(500)
        L.pruefe(pg.evaluate("import('./js/speicher.js').then(m => m.hol('k1').telefon)") == "0711 123456", "Übernommen: Telefon am Kunden gesetzt")
        L.pruefe(pg.locator("#sv-liste").count() == 0 and pg.locator("#vg-sv-zaehler").count() == 0, "Nach dem Übernehmen keine offenen Vorschläge mehr")
        # ---------- Verwaltungsrechte und Sperrfrist je Rolle (21.12.2026)
        pg.goto(U.host + "/#/einstellungen/benutzer/rechte"); pg.wait_for_selector("#rollenvorgaben")
        kv = '#rollenvorgaben input[data-rolle="%s"][data-art="verw"][data-k="%s"]'
        L.pruefe(pg.locator(kv % ("Projektleiter", "loeschen")).is_checked() and not pg.locator(kv % ("Techniker", "wiki")).is_checked(), "Tabelle: Verwaltungsrechte wie bisher (ab Projektleiter)")
        L.pruefe(pg.locator('#sperrfristvorgaben select[data-rolle]').count() == 5, "Sperrfrist: Auswahl für alle fünf Rollen")
        pg.locator(kv % ("Techniker", "wiki")).check(); pg.wait_for_timeout(300)
        pg.locator('#sperrfristvorgaben select[data-rolle="Techniker"]').select_option("7"); pg.wait_for_timeout(300)
        e = hol(pg, "rollenrechte") or {}
        L.pruefe("wiki" in e.get("Techniker", {}).get("verw", []) and e["Techniker"].get("sperrfrist") == 7 and e["Techniker"].get("abmelden") == 5, "Verwaltungsrecht und Sperrfrist gespeichert, Abmelden bleibt", e)
        pg.locator('tr', has_text="Mia Montage").locator('[data-a="bnRechte"]').click(); pg.wait_for_selector("#rc-verw")
        L.pruefe(pg.locator("#rc-verwalle").is_checked() and pg.locator("#rc-sperrfrist").count() == 1, "Rechte-Dialog: Verwaltung (Vorgabe der Rolle) und Sperrfrist")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        st = anmelden(b, "tom", "tomgeheim12")
        for _ in range(2):
            pg.evaluate(SYNC); pg.wait_for_timeout(600); st.evaluate(SYNC); st.wait_for_timeout(600)
        st.goto(U.host + "/#/wiki"); st.wait_for_selector('[data-a="wkNeu"]')
        L.pruefe("Artikel vorschlagen" not in st.inner_text('[data-a="wkNeu"]'), "Techniker mit Recht „Wiki“: „＋ Artikel“ statt „Artikel vorschlagen“", st.inner_text('[data-a="wkNeu"]'))
        L.pruefe(not st.evaluate("import('./js/fach.js').then(F => F.darfLoeschen('kunde') || F.volleSicht())"), "Techniker: kein Löschen, kein Kundenimport")
        # ---------- Runde 3 (21.12.2026): weitere Verwaltungsrechte, Termine, eigene Fotos, Einstellungs-Reiter je Recht
        pg.goto(U.host + "/#/einstellungen/benutzer/rechte"); pg.wait_for_selector("#rollenvorgaben")
        L.pruefe(pg.locator(kv % ("Projektleiter", "personen")).is_checked() and not pg.locator(kv % ("Projektleiter", "kataloge")).is_checked()
                 and not pg.locator(kv % ("Techniker", "buchen")).is_checked(), "Tabelle: neue Verwaltungsrechte wie bisher (Technikerliste ab PL, Kataloge Administrator)")
        L.pruefe(pg.locator('#rollenvorgaben select[data-c="rvTermine"]').count() == 3 and pg.locator('#rollenvorgaben select[data-rolle="Techniker"][data-c="rvTermine"]').input_value() == "eigene",
                 "Tabelle: Termine planen je Rolle (Techniker: nur eigene)")
        L.pruefe(pg.locator('#fotofristvorgaben select[data-rolle]').count() == 3 and pg.locator('#fotofristvorgaben select[data-rolle="Techniker"]').input_value() == "24", "Eigene Fotos löschen: Auswahl je Rolle, Vorgabe 1 Tag")
        pg.locator(kv % ("Techniker", "kataloge")).check(); pg.wait_for_timeout(300)
        pg.locator('#rollenvorgaben select[data-rolle="Techniker"][data-c="rvTermine"]').select_option("alle"); pg.wait_for_timeout(300)
        pg.locator('#fotofristvorgaben select[data-rolle="Techniker"]').select_option("4"); pg.wait_for_timeout(300)
        e = hol(pg, "rollenrechte") or {}
        L.pruefe("kataloge" in e.get("Techniker", {}).get("verw", []) and e["Techniker"].get("termine") == "alle" and e["Techniker"].get("fotofrist") == 4 and e["Techniker"].get("sperrfrist") == 7,
                 "Kataloge, Termine und Fotofrist gespeichert, Sperrfrist bleibt", e)
        pg.locator('tr', has_text="Mia Montage").locator('[data-a="bnRechte"]').click(); pg.wait_for_selector("#rc-termine")
        pg.locator("#rc-termine").select_option("keine"); pg.locator("#rc-fotofrist").select_option("0")
        pg.locator("dialog[open] button.primaer").click(); pg.wait_for_timeout(600)
        x = next(b_ for b_ in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b_["login"] == "mia")
        L.pruefe(x["rechte"].get("termine") == "keine" and x["rechte"].get("fotofrist") == 0, "Rechte-Dialog: Termine und Fotofrist des Kontos gespeichert", x.get("rechte"))
        for _ in range(2):
            pg.evaluate(SYNC); pg.wait_for_timeout(600); st.evaluate(SYNC); st.wait_for_timeout(600)
        st.goto(U.host + "/#/einstellungen"); st.wait_for_selector(".seitenmenue")
        menue = st.inner_text(".seitenmenue")
        L.pruefe("Kataloge" in menue and "Dokumente" not in menue and "Server & Sicherung" not in menue and "Benutzer & Rechte" not in menue,
                 "Techniker mit Recht „Kataloge“: Reiter Kataloge; keine Dokumente, keine Sicherung, keine Technikerliste", menue)
        st.goto(U.host + "/#/einstellungen/anlagentypen"); st.wait_for_timeout(800)
        L.pruefe("Dafür fehlt dir das Recht" not in st.inner_text("#einh"), "Anlagentypen öffnen sich für den Techniker")
        L.pruefe(st.evaluate("import('./js/fach.js').then(F => F.darfTermin({ techniker: 'Bob Bau' }) && F.loeschUrteil({ kat: 'Datenblatt', von: 'Ada Admin', zeit: new Date().toISOString() }) === '' && F.loeschUrteil({ kat: 'Datenblatt', von: 'Tom Tech', zeit: new Date().toISOString() }) === 'loeschen')"),
                 "Techniker: Termin für andere planen (Rolle „alle“), eigene frische Datei löschen, fremde nicht (31.12.2026)")
        L.pruefe(st.evaluate("import('./js/fach.js').then(F => F.loeschUrteil({ kat: 'Foto', von: 'Tom Tech', zeit: new Date(Date.now() - 3600e3).toISOString().slice(0, 19) }) === 'loeschen' && F.loeschUrteil({ kat: 'Foto', von: 'Tom Tech', zeit: new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 19) }) === '')"),
                 "Techniker: eigenes Foto bis 4 Stunden löschbar, danach nicht")
        sm.evaluate(SYNC); sm.wait_for_timeout(800)
        L.pruefe(sm.evaluate("import('./js/fach.js').then(F => !F.darfTermin() && !F.darfTermin({ techniker: 'Mia Montage' }))"), "Monteurin mit „keine Termine planen“: kein Termin, auch kein eigener")
        L.pruefe(sm.evaluate("import('./js/fach.js').then(F => F.darfBuchen({ id: 'x', techniker: 'Mia Montage' }) && !F.darfBuchen({ id: 'y', techniker: 'Bob Bau', projektleiter: 'Paula' }))"),
                 "Buchen: am eigenen Auftrag ja, am fremden nein")
        for s in (pg, sm, st):
            L.pruefe(not s.fehler, "keine Skriptfehler", s.fehler)
        b.close()
finally:
    U.ende()
L.ende()
