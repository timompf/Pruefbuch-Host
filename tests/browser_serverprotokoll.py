"""Einstellungen › Server & Sicherung › Serverprotokoll (30.12.2026): Liste mit vorher/nachher, Filter, Suche, CSV, Aufbewahrung, Rechte, Handy."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *
from sicherheit_test import req, NAMEN

L = Lauf("browser_serverprotokoll")
U = aufbauen()
BILD = os.environ.get("BILDER")


def anmelden(b, w, h, touch=False, login="admin", pw=None):
    c = b.new_context(viewport={"width": w, "height": h}, is_mobile=touch, has_touch=touch, service_workers="block", accept_downloads=True, device_scale_factor=2 if BILD else 1)
    pg = c.new_page(); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", pw or PW[login]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
    return pg


def auf(pg, adr="server/protokoll"):
    pg.goto(U.host + "/#/einstellungen/" + adr); pg.wait_for_selector("#einh h2"); pg.wait_for_selector("ul.spr, #spr-liste .leer, #spr-liste .hinweis, #einh dl"); pg.wait_for_timeout(300)


zeilen = lambda pg: pg.locator("ul.spr > li")
try:
    for login in ("tom", "paula"):
        req(U.host, "/api/benutzer", {"login": login, "name": NAMEN[login][0], "rolle": NAMEN[login][1], "passwort": "start12345"}, U.A)
    ids = {b["login"]: b["id"] for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"]}
    req(U.host, "/api/benutzer/" + ids["tom"], {"rolle": "Projektleiter", "rechte": {"verw": ["wiki", "geraete"], "abmelden": 30}}, U.A, "PUT")
    for i in range(3):
        req(U.host, "/api/anmelden", {"login": "<b>tom</b>", "passwort": "falsch"})
    req(U.host, "/api/sync", {"aenderungen": [{"id": "vorgaben", "art": "einstellung", "basis": 0, "felder": {"sperrfristTage": 14}}]}, U.A)
    req(U.host, "/api/sicherung", {}, U.A)
    c = U.hostdb()
    c.executemany("INSERT INTO verlauf(zeit,wer,aktion,ziel,bereich) VALUES('2026-01-05T08:00:00','Bert Alt','Benutzer angelegt',?,'konten')", [("Person %d" % i,) for i in range(230)]); c.commit(); c.close()
    with sync_playwright() as p:
        b, pg0 = browser(U, p); pg0.close()
        pg = anmelden(b, 1300, 900); auf(pg)
        t = pg.inner_text("#spr-liste")
        L.pruefe(pg.locator("#ein-abschnitte a").all_inner_texts() == ["Zustand", "Sicherung", "Papierkorb", "Archiv", "Aufbewahrung", "Mail-Postfach", "Serverprotokoll"] and pg.locator("#ein-abschnitte a.aktiv").inner_text() == "Serverprotokoll", "Server & Sicherung: sieben Seiten, Serverprotokoll zuletzt")
        L.pruefe("Benutzer geändert: Tom Tech" in t and "vorher" in t and "Projektleiter" in t and "durch" not in t, "Änderung mit vorher und nachher", t[:600])
        L.pruefe("„<b>tom</b>“" in t and "3-mal" in t and "127.0.0.1" in t and pg.locator(".spr-text small b").count() == 0, "Fehlversuche: eingetippter Name als Text, Anzahl, Adresse")
        L.pruefe("Person 1" not in t and pg.locator(".mehrzeilen").count() == 0, "zuerst die letzten 30 Tage")
        if BILD: pg.screenshot(path=BILD + "/pc.png")
        # Filter und Suche
        pg.select_option('[data-f="tage"]', ""); pg.wait_for_function("() => document.querySelectorAll('ul.spr>li').length===100")
        L.pruefe("100 von" in pg.inner_text(".mehrzeilen"), "alles: zuerst 100 Einträge", pg.inner_text(".mehrzeilen"))
        pg.click('.mehrzeilen [data-n="200"]'); pg.wait_for_function("() => document.querySelectorAll('ul.spr>li').length===200")
        L.pruefe(pg.evaluate("[...document.querySelectorAll('ul.spr>li')].indexOf(document.activeElement)") == 100, "nach „weitere anzeigen“ steht der Fokus auf dem ersten neuen Eintrag")
        pg.select_option("#spr-person", "Bert Alt"); pg.wait_for_function("() => document.querySelector('#spr-zahl').textContent.startsWith('230 ')")
        pg.fill('[data-i="sprSuche"]', "Person 22"); pg.wait_for_function("() => document.querySelector('#spr-zahl').textContent.startsWith('11 ')")
        L.pruefe(zeilen(pg).count() == 11 and pg.evaluate("document.activeElement.dataset.i") == "sprSuche", "Person und Suche zusammen; das Suchfeld behält den Fokus")
        with pg.expect_download() as dl:
            pg.click('[data-a="sprCsv"]')
        csv = open(dl.value.path(), encoding="utf-8").read()
        L.pruefe(dl.value.suggested_filename.endswith(".csv") and csv.count("\n") == 12 and "Person 229" in csv and csv.startswith("\ufeffZeit;"), "CSV enthält genau die gefilterten Einträge", csv[:200])
        pg.fill('[data-i="sprSuche"]', "gibtesnicht"); pg.wait_for_selector("#spr-liste .leer")
        L.pruefe("Kein Eintrag passt" in pg.inner_text("#spr-liste"), "leere Auswahl sagt es")
        pg.evaluate("import('./js/kern.js').then(m => m.UI.neuZeichnen())"); pg.wait_for_timeout(500)
        L.pruefe(pg.input_value('[data-i="sprSuche"]') == "gibtesnicht" and pg.input_value("#spr-person") == "Bert Alt", "Filter bleiben beim Neuzeichnen")
        pg.fill('[data-i="sprSuche"]', ""); pg.select_option("#spr-person", ""); pg.select_option('[data-f="bereich"]', "server"); pg.wait_for_timeout(500)
        L.pruefe(set(pg.locator("ul.spr .marke").all_inner_texts()) == {"Server"} and "Sicherung" in pg.inner_text("#spr-liste"), "Filter Bereich")
        # Aufbewahrung: kürzer nur nach Rückfrage
        pg.click('[data-a="sprFristen"]'); pg.wait_for_selector("dialog[open] [name=anmeldung]")
        L.pruefe(pg.input_value("[name=anmeldung]") == "90" and pg.input_value("[name=verwaltung]") == "730" and pg.locator("[name=verwaltung] option").all_inner_texts() == ["1 Jahr", "2 Jahre", "3 Jahre", "5 Jahre"], "Aufbewahrung: 90 Tage und 2 Jahre")
        pg.select_option("[name=anmeldung]", "30"); pg.locator("dialog[open] button.primaer").click(); pg.wait_for_timeout(400)
        L.pruefe("älter als 30 Tage" in pg.locator("dialog[open]").inner_text(), "kürzer: Rückfrage nennt, was gelöscht wird", pg.locator("dialog[open]").inner_text())
        if BILD: pg.screenshot(path=BILD + "/frage.png")
        pg.locator("dialog[open] button", has_text="Kürzer aufbewahren").click(); pg.wait_for_timeout(600)
        L.pruefe(req(U.host, "/api/protokoll", None, U.A)[1]["fristen"] == {"anmeldung": 30, "verwaltung": 730}, "Aufbewahrung gespeichert")
        pg.click('[data-anleitung="bedienung-serverprotokoll"]'); pg.wait_for_selector("dialog[open]"); L.pruefe("wer am Server wann was" in pg.locator("dialog[open]").inner_text(), "Hilfe öffnet die eigene Seite")
        auf(pg, "server"); L.pruefe("Verlauf" not in pg.locator("#einh h3").all_inner_texts(), "Zustand & Sicherung ohne den alten Verlauf")
        L.pruefe(not pg.fehler, "keine Fehler im Browser", pg.fehler)
        # Rechte
        t2 = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": PW["tom"]}, t2)
        pg = anmelden(b, 1300, 900, login="tom")
        pg.goto(U.host + "/#/einstellungen"); pg.wait_for_selector("#ein-menue"); L.pruefe("Server & Sicherung" not in pg.inner_text("#ein-menue"), "ohne Recht kein Reiter")
        req(U.host, "/api/benutzer/" + ids["tom"], {"rechte": {"verw": ["protokoll"]}}, U.A, "PUT"); pg = anmelden(b, 1300, 900, login="tom"); auf(pg, "server")
        L.pruefe(pg.locator("#einh h2").inner_text() == "Serverprotokoll" and zeilen(pg).count() > 0 and pg.locator('[data-a="sprFristen"]').count() == 0, "nur mit dem Recht: Liste ohne „Aufbewahrung“")
        # Handy hoch und quer
        for n, w, h in (("handy", 390, 844), ("quer", 844, 390)):
            pg = anmelden(b, w, h, touch=True); auf(pg)
            L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and pg.evaluate("[...document.querySelectorAll('.spr-filter select,.spr-filter input,.spr-knoepfe .b')].every(x => x.getBoundingClientRect().height >= 44)"), n + ": passt in die Breite, Tippflächen ab 44 px")
            L.pruefe(pg.evaluate("[...document.querySelectorAll('.spr-aend thead th')].filter(x => x.textContent === 'vorher').every(x => x.getBoundingClientRect().height < 30)"), n + ": „vorher“ bricht nicht im Wort um")
            if BILD: pg.screenshot(path="%s/%s.png" % (BILD, n), full_page=n == "handy")
            L.pruefe(not pg.fehler, n + ": keine Fehler im Browser", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
