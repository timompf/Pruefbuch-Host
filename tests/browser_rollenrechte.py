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
        k = knoepfe(sm, "pruefungNeu", "einsatzNeu", "anlageBearb", "kundeBearb", "objektBearb", "anVertragskunde", "kontaktNeu")
        L.pruefe(k["pruefungNeu"] == 0 and k["einsatzNeu"] == 1, "Monteur: kein „Wartung starten“/„Inbetriebnahme“, aber „Einsatz“", k)
        L.pruefe(k["anlageBearb"] == k["kundeBearb"] == k["objektBearb"] == k["anVertragskunde"] == k["kontaktNeu"] == 0, "Monteur: keine Bearbeiten-Knöpfe für Anlagen-, Kunden- und Objektdaten", k)
        sm.goto(U.host + "/#/"); sm.wait_for_selector("#haupt h1")
        L.pruefe(sm.locator('[data-a="neueAnlage"]').count() == 0, "Monteur: kein „＋ Neuer Kunde / neue Anlage“ in der Übersicht")
        r = sm.evaluate("import('./js/ibn.js').then(m => m.ibnStarten('a1'))")
        L.pruefe(r is None and sm.locator("dialog[open]").count() == 0, "Monteur: Inbetriebnahme starten über den Programmweg abgelehnt (kein Dialog)")
        # ---------- Techniker: wie bisher
        st = anmelden(b, "tom", "tomgeheim12")
        st.goto(U.host + "/#/anlage/a1"); st.wait_for_selector("#an-vorort", state="attached")
        k = knoepfe(st, "pruefungNeu", "anlageBearb", "kundeBearb")
        L.pruefe(k["pruefungNeu"] == 2 and k["anlageBearb"] == 1 and k["kundeBearb"] == 1, "Techniker: Wartung, Inbetriebnahme und Bearbeiten wie bisher", k)
        # ---------- Administrator: Vorgaben der Rollen – Inbetriebnahme und Kundendaten für Techniker abschalten
        pg.goto(U.host + "/#/einstellungen/benutzer"); pg.wait_for_selector("#rollenvorgaben")
        kb = '#rollenvorgaben input[data-rolle="Techniker"][data-art="%s"][data-k="%s"]'
        L.pruefe(pg.locator(kb % ("taetig", "inbetriebnahme")).is_checked() and not pg.locator(kb % ("taetig", "auftraege")).is_checked()
                 and not pg.locator('#rollenvorgaben input[data-rolle="Monteur"][data-art="stamm"][data-k="anlage"]').is_checked(), "Tabelle zeigt die mitgelieferten Vorgaben")
        pg.locator(kb % ("taetig", "inbetriebnahme")).uncheck(); pg.wait_for_selector(kb % ("stamm", "kunde"))
        pg.locator(kb % ("stamm", "kunde")).uncheck(); pg.wait_for_timeout(300)
        e = hol(pg, "rollenrechte") or {}
        L.pruefe("inbetriebnahme" not in e.get("Techniker", {}).get("taetig", ["inbetriebnahme"]) and "kunde" not in e.get("Techniker", {}).get("stamm", ["kunde"]), "Haken gespeichert (Einstellung „rollenrechte“)", e)
        L.pruefe(pg.locator('[data-a="rvAuslieferung"]').count() == 1, "„Auslieferungsstand wiederherstellen“ erscheint nach einer Änderung")
        for _ in range(2):
            pg.evaluate(SYNC); pg.wait_for_timeout(600); st.evaluate(SYNC); st.wait_for_timeout(600)
        st.goto(U.host + "/#/"); st.goto(U.host + "/#/anlage/a1"); st.wait_for_selector("#an-vorort", state="attached")
        k = knoepfe(st, "pruefungNeu", "anlageBearb", "kundeBearb")
        L.pruefe(k["pruefungNeu"] == 1 and k["anlageBearb"] == 1 and k["kundeBearb"] == 0, "Techniker nach geänderter Vorgabe: kein „Inbetriebnahme“, kein Kunde bearbeiten, Anlage weiter", k)
        # ---------- Rechte-Dialog: eigene Stammdaten-Auswahl
        pg.goto(U.host + "/#/einstellungen/benutzer"); pg.wait_for_selector('[data-a="bnRechte"]')
        pg.locator('tr', has_text="Mia Montage").locator('[data-a="bnRechte"]').click(); pg.wait_for_selector("#rc-stamm")
        L.pruefe(pg.locator("#rc-stammalle").is_checked() and not pg.locator('[data-rcs="objekt"]').is_checked(), "Rechte-Dialog: Stammdaten zeigt die Vorgabe der Rolle (Monteur: keine)")
        pg.locator("#rc-stammalle").uncheck(); pg.locator('[data-rcs="objekt"]').check(); pg.locator("dialog[open] button.primaer").click(); pg.wait_for_timeout(600)
        x = next(u for u in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if u["login"] == "mia")
        L.pruefe(x["rechte"].get("stamm") == ["objekt"], "eigene Stammdaten-Auswahl gespeichert", x.get("rechte"))
        L.pruefe(pg.locator('tr', has_text="Mia Montage").locator("small", has_text="Stammdaten: Objekte").count() == 1, "Benutzerliste nennt die Stammdaten-Auswahl")
        for s in (pg, sm, st):
            L.pruefe(not s.fehler, "keine Skriptfehler", s.fehler)
        b.close()
finally:
    U.ende()
L.ende()
