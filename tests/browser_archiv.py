"""Browsertest Archiv (Entwurf 2026-12-30-archiv-endgueltig-loeschen-design.md): Papierkorb, Archiv und Aufbewahrung unter „Server & Sicherung“, Suche, Löschsperre, vorzeitig löschen,
Export, Bestätigen und Zurücknehmen, Fristen, Hinweis in „Mein Bereich“, Handy. Alle Daten erfunden. Aufruf: python tests/browser_archiv.py (BILDER=<Ordner> legt Bildschirmfotos ab)"""
import datetime, os, subprocess, sys, zipfile
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, browser, hol, ok
from sicherheit_test import Umgebung, req, PW

L = Lauf("Archiv und endgültiges Löschen")
E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
W = lambda i, a_: {"id": i, "art": a_, "basis": 0, "felder": {}, "weg": True}
U = Umgebung(); D = "dialog[open] "


def bild(pg, n):
    if os.environ.get("BILDER"):
        pg.evaluate("document.getElementById('toasts')?.replaceChildren()"); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(os.environ["BILDER"], n + ".png"), full_page=not pg.locator("dialog[open]").count())


def sql(*b):
    c = U.hostdb()
    try:
        r = c.execute(*b).fetchall(); c.commit(); return r
    finally:
        c.close()


def nacht():
    p = subprocess.run([sys.executable, "-c", "import server as S; S.cfg.update(S.einstellungen_laden()); S.papierkorb_leeren()"], cwd=U.tmp, capture_output=True, text=True); assert p.returncode == 0, p.stderr


vor = lambda n: (datetime.datetime.now() - datetime.timedelta(days=n)).isoformat(timespec="seconds")
try:
    U.start_host(); U.einrichten(("tom",)); H, A = U.host, U.A
    U.sync(H, A, *[E("q%d" % i, "termin", anlage="a1", titel="Ortstermin %d" % i, datum="2024-03-0%d" % (i + 4)) for i in range(5)], E("au1", "auftrag", anlage="a1", nummer="A-1", titel="Halle umrüsten", status="offen", datum="2017-05-04"),
           E("l1", "lieferschein", anlage="a1", nummer="LS-88120", datum="2016-05-04"), E("tk", "termin", anlage="a1", titel="Noch im Papierkorb", datum="2026-01-01"))
    req(H, "/api/dateien?name=Baustelle.jpg&anlage=a1&kat=Foto", None, A, "POST", roh=b"erfunden"); FO = sql("SELECT id FROM dateien")[0][0]
    U.sync(H, A, *[W("q%d" % i, "termin") for i in range(5)], W("au1", "auftrag"), W("l1", "lieferschein"), W("tk", "termin")); req(H, "/api/dateien/" + FO, None, A, "DELETE")
    sql("UPDATE daten SET zeit=? WHERE weg=1 AND id NOT IN ('tk','q4')", (vor(500),)); sql("UPDATE daten SET zeit=? WHERE id='q4'", (vor(60),)); sql("UPDATE dateien SET weg_am=?", (vor(60),)); nacht()
    sql("UPDATE archiv SET vorgang='2017-05-04' WHERE id='au1'"); sql("UPDATE archiv SET vorgang='2016-05-04' WHERE id='l1'"); sql("DELETE FROM meta WHERE k='archiv_hinweis'"); nacht()
    L.pruefe(len(sql("SELECT 1 FROM archiv WHERE zu IS NULL")) == 8, "Vorbereitung: 8 Einträge im Archiv", sql("SELECT id,klasse,vorgang,geloescht FROM archiv"))
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---- Mein Bereich
        pg.goto(H + "/#/mein"); z = pg.locator("#mein-archiv"); expect(z).to_contain_text("6 Einträge haben die Aufbewahrungsfrist hinter sich"); bild(pg, "30-mein-bereich-pc"); z.locator("a").click()
        # ---- Übersicht
        expect(pg.locator("#ein-abschnitte a.aktiv")).to_have_text("Archiv"); expect(pg.locator("#gz-liste h3")).to_contain_text("(8)"); expect(pg.locator("#gz-faellig h3")).to_contain_text("(6)"); L.gut("Hinweis führt direkt ins Archiv: 8 Einträge, bei 6 Frist abgelaufen")
        expect(pg.locator("#gz-faellig li")).to_have_count(3); expect(pg.locator("#gz-treffer li[data-archiv]")).to_have_count(8); bild(pg, "31-uebersicht-pc")
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "PC: nichts ragt über den Rand")
        # ---- Suche
        s = pg.locator('[data-i="arSuche"]'); s.fill("lieferschein"); expect(pg.locator("#gz-treffer li[data-archiv]")).to_have_count(1); s.fill(""); expect(pg.locator("#gz-treffer li[data-archiv]")).to_have_count(8); pg.wait_for_timeout(300); pg.select_option('[data-c="arNur"]', "faellig"); expect(pg.locator("#gz-treffer li[data-archiv]")).to_have_count(6); pg.select_option('[data-c="arNur"]', ""); expect(pg.locator("#gz-treffer li[data-archiv]")).to_have_count(8); L.gut("Suche und Auswahl")
        menue = lambda i, a_: (pg.locator('[data-archiv="%s"] summary' % i).click(), pg.locator('[data-archiv="%s"] [data-a="%s"]' % (i, a_)).click())
        L.pruefe(pg.locator('[data-archiv="l1"] [data-a="arVorzeitig"]').count() == 0 and pg.locator('[data-archiv="q4"] [data-a="arVorzeitig"]').count() == 1, "vorzeitig nur ohne gesetzliche Frist")
        # ---- Löschsperre
        menue("q0", "arSperren"); ok(pg); expect(pg.locator(D + ".fehler")).to_contain_text("Grund"); pg.fill("#ar-grund", "Rechtsstreit"); ok(pg); expect(pg.locator('[data-archiv="q0"]')).to_contain_text("Rechtsstreit"); expect(pg.locator("#gz-faellig h3")).to_contain_text("(5)"); L.gut("Löschsperre: nicht mehr fällig")
        # ---- Export
        pg.click('[data-a="arExport"]'); bild(pg, "32-export-pc"); pg.select_option("#ar-umfang", label="Testkunde (8)")
        with pg.expect_download() as dl: ok(pg)
        f = os.path.join(U.tmp, "x.zip"); dl.value.save_as(f); L.pruefe("Testkunde" in dl.value.suggested_filename and {"uebersicht.html", "eintraege.csv", "daten.json", "dateien/Baustelle.jpg"} == set(zipfile.ZipFile(f).namelist()), "Export für einen Kunden", dl.value.suggested_filename)
        if os.environ.get("BILDER"):
            zipfile.ZipFile(f).extractall(os.path.join(U.tmp, "aus")); q = b.new_page(viewport={"width": 1300, "height": 700}); q.goto("file://" + os.path.join(U.tmp, "aus", "uebersicht.html")); q.screenshot(path=os.path.join(os.environ["BILDER"], "33-export-uebersicht.png")); q.close()
        # ---- Bestätigen, zurücknehmen
        pg.click('[data-a="arPruefen"]'); L.pruefe(pg.input_value("#ar-tage") == "30" and pg.is_checked("#ar-vorher") and pg.evaluate("document.activeElement.textContent") == "Abbrechen", "30 Tage und Export vorausgewählt, Fokus auf „Abbrechen“"); bild(pg, "34-bestaetigen-pc")
        pg.locator(D + '[value="auftrag"]').uncheck(); pg.fill("#ar-kennwort", "kurz"); ok(pg); expect(pg.locator(D + ".fehler")).to_contain_text("10 Zeichen"); pg.fill("#ar-kennwort", "lang genug 1")
        with pg.expect_download() as dl: ok(pg)
        dl.value.save_as(f); L.pruefe(zipfile.ZipFile(f).namelist() == ["Archiv.zip"], "vorher exportiert, mit Kennwort")
        am = (datetime.date.today() + datetime.timedelta(days=30)).strftime("%d.%m.%Y"); expect(pg.locator("#gz-geplant")).to_contain_text("4 Einträge am " + am); expect(pg.locator("#gz-faellig li")).to_have_count(1); expect(pg.locator('[data-archiv="q1"]')).to_contain_text("Löschung geplant"); bild(pg, "35-geplant-pc"); L.gut("vorgemerkt in 30 Tagen")
        pg.click('[data-a="arZuruecknehmen"]'); ok(pg); expect(pg.locator("#gz-geplant")).to_have_count(0); expect(pg.locator("#gz-faellig li")).to_have_count(3); L.gut("zurückgenommen")
        # ---- vorzeitig, Wiederherstellen, Fristen
        menue("q4", "arVorzeitig"); pg.select_option("#ar-grund", "Doppelt vorhanden"); ok(pg); expect(pg.locator("#gz-geplant")).to_contain_text("Doppelt vorhanden"); L.gut("vorzeitig: nächste Nacht")
        menue("q1", "arZurueck"); expect(pg.locator('[data-archiv="q1"]')).to_have_count(0); L.pruefe(hol(pg, "q1")["titel"] == "Ortstermin 1", "wiederhergestellt, gleich im Browser da")
        pg.goto(H + "/#/einstellungen/server/aufbewahrung"); w = pg.locator('[data-feld="archivBeleg"]'); expect(w).to_have_value("8j"); L.pruefe(w.locator("option").all_text_contents() == ["8 Jahre", "10 Jahre"], "Belege: nie unter 8 Jahre", w.locator("option").all_text_contents()); w.select_option("10j"); expect(pg.locator(".toast").last).to_contain_text("Gespeichert"); L.pruefe(hol(pg, "vorgaben")["archivBeleg"] == "10j", "Frist gespeichert"); bild(pg, "39-aufbewahrung-pc")
        L.pruefe(pg.evaluate("""async () => { const { S } = await import('/js/speicher.js'), m = await import('/js/archivui.js'), alt = S.benutzer, z = document.createElement('div'); S.benutzer = { ...alt, rolle: 'Projektleiter' }; try { m.aufbewahrungAnsicht(z); } finally { S.benutzer = alt; } return [...z.querySelectorAll('h2,h3')].map(x => x.textContent); }""") == ["Aufbewahrung", "Papierkorb"], "Aufbewahrung ohne Administrator: nur der Papierkorb")
        # ---- Papierkorb, direkt aufgerufen: Gründe für „Vorzeitig löschen“ sind auch ohne vorherigen Besuch im Archiv da
        pg.goto(H + "/#/einstellungen/server/papierkorb"); pg.reload(); expect(pg.locator("#pk-liste")).to_contain_text("Noch im Papierkorb"); bild(pg, "38-papierkorb-pc"); pg.locator('#pk-liste [data-a="arVorzeitig"]').click(); expect(pg.locator("#ar-grund option").nth(1)).to_be_attached(); L.gut("Papierkorb: Gründe zur Auswahl"); pg.keyboard.press("Escape"); expect(pg.locator("dialog[open]")).to_have_count(0)
        pg.locator('#pk-liste [data-a="loZurueck"]').click(); expect(pg.locator("#pk-liste")).to_contain_text("Der Papierkorb ist leer"); L.gut("Termin aus dem Papierkorb geholt")
        for ab, weg, kopf in (("", "serverinfo", "Zustand"), ("/sicherung", "sicherung", "Sicherung"), ("/papierkorb", "papierkorb", "Papierkorb"), ("/archiv", "archiv", "Archiv"), ("/aufbewahrung", "archiv", "Aufbewahrung"), ("/postfach", "mail/allgemein", "Allgemeines Mail-Postfach"), ("/protokoll", "protokoll?*", "Serverprotokoll")):
            pg.route("**/api/" + weg, lambda r: r.fulfill(status=500, content_type="application/json", body='{"fehler": "Testfehler"}')); pg.goto(H + "/#/einstellungen/server" + ab); expect(pg.locator("#einh h2")).to_have_text(kopf); expect(pg.locator("#einh")).to_contain_text("Testfehler"); expect(pg.locator("#einh")).not_to_contain_text("Lade …"); pg.unroute("**/api/" + weg)
        L.gut("Server antwortet nicht: jede Seite behält ihre Überschrift und nennt den Grund")
        # ---- Projektleiter bzw. Techniker sehen nichts davon
        L.pruefe(req(H, "/api/archiv", None, U.tok["tom"])[0] == 403, "Techniker: gesperrt")
        # ---- Handy
        c = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, storage_state=pg.context.storage_state()); m = c.new_page(); m.fehler = []; m.on("pageerror", lambda e: m.fehler.append(str(e)))
        m.goto(H); m.fill("#f-login", "admin"); m.fill("#f-passwort", PW["admin"]); m.click("#anm button.primaer"); m.wait_for_selector("#haupt"); m.goto(H + "/#/einstellungen/server/archiv"); expect(m.locator("#gz-treffer li[data-archiv]").first).to_be_visible(); bild(m, "36-uebersicht-handy")
        L.pruefe(m.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: nichts ragt über den Rand", m.evaluate("document.documentElement.scrollWidth"))
        m.click('[data-a="arPruefen"]'); bild(m, "37-bestaetigen-handy"); L.pruefe(m.evaluate("(d => d.scrollWidth <= d.clientWidth + 1)(document.querySelector('dialog[open]'))"), "Handy: Dialog passt")
        L.pruefe(not pg.fehler and not m.fehler, "keine Skriptfehler", (pg.fehler, m.fehler)); b.close()
finally:
    U.ende()
L.ende()
