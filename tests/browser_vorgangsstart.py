#!/usr/bin/env python3
"""Vorgänge starten (23.12.2026): Kopf der Anlage je Rolle, Startrechte in der Rechteverwaltung (Rolle und Konto), Vermerk „ohne Zuweisung“.
Aufruf: python3 tests/browser_vorgangsstart.py   (optional BILD=<Ordner> für Bildschirmfotos)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from sicherheit_test import req
from ibn_helfer import aufbauen, browser

ok = fehl = 0


def pruefe(b, n, x=""):
    global ok, fehl
    if b:
        ok += 1; print("  ok  " + n)
    else:
        fehl += 1; print("  FEHLER " + n, str(x)[:400])


HEUTE = __import__("datetime").date.today().isoformat()
U = aufbauen(weitere=[{"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "2026-100", "titel": "Erweiterung Halle", "datum": HEUTE, "status": "offen",
                                                                            "techniker": "Tom Tech", "sch_s1": {"art": "ibn", "pos": 1, "anlage": "a1"}}}])


def konto(l, n, r):
    req(U.host, "/api/benutzer", {"login": l, "name": n, "rolle": r, "passwort": "start12345"}, U.A)
    t = req(U.host, "/api/anmelden", {"login": l, "passwort": "start12345"})[1]["token"]
    req(U.host, "/api/passwort", {"alt": "start12345", "neu": l + "geheim1234"}, t)
    return req(U.host, "/api/anmelden", {"login": l, "passwort": l + "geheim1234"})[1]["token"]


KOPF = """() => { const h = document.querySelector('#an-haupt'), m = document.querySelector('#an-vorgang');
  return { text: h?.innerText.trim(), aus: h?.disabled, stand: document.querySelector('#an-stand')?.innerText || '', menue: m ? [...m.querySelectorAll('.mehr-liste > *')].map(e => e.textContent.trim() + (e.disabled ? ' (gesperrt)' : '')) : null,
    rechts: !!m && m.getBoundingClientRect().left >= h.getBoundingClientRect().right, breite: Math.round(h?.getBoundingClientRect().width || 0), hoch: [h, m?.querySelector('summary')].filter(Boolean).map(e => Math.round(e.getBoundingClientRect().height)),
    zeile: !m || Math.abs(m.getBoundingClientRect().top - h.getBoundingClientRect().top) < 3, breit: document.documentElement.scrollWidth <= innerWidth }; }"""


def bild(s, n):
    if os.environ.get("BILD"):
        s.screenshot(path=os.path.join(os.environ["BILD"], n + ".png"))


try:
    for l, n, r in (("mia", "Mia Montage", "Monteur"), ("tom", "Tom Tech", "Techniker"), ("bob", "Bob Bau", "Techniker"), ("lea", "Lea Leser", "Benutzer")):
        konto(l, n, r)
    with sync_playwright() as p:
        b, pg = browser(U, p)
        fehler = []; pg.set_default_timeout(8000)

        def seite(l, handy=False):
            s = b.new_page(viewport={"width": 390, "height": 844} if handy else {"width": 1300, "height": 900}, device_scale_factor=2)
            s.set_default_timeout(8000); s.on("pageerror", lambda e: fehler.append(str(e)))
            s.goto(U.host); s.fill("#f-login", l); s.fill("#f-passwort", l + "geheim1234"); s.click("#anm button.primaer")
            s.wait_for_selector("#haupt"); s.wait_for_timeout(2300)
            return s

        def anlage(s, r="uebersicht"):
            s.goto(U.host + "/#/anlage/a1/" + r); s.wait_for_selector("#ainhalt > *"); s.wait_for_timeout(300)
            return s.evaluate(KOPF)

        mia = seite("mia"); k = anlage(mia)
        pruefe(k["text"] == "Wartung starten" and k["menue"] == ["Prüfen", "Wartung / Inspektion"], "Monteur: Wartung selbst, sonst nichts", k)
        pruefe(k["rechts"] and k["zeile"] and k["hoch"][0] == k["hoch"][1], "„＋ Vorgang“ rechts neben dem Hauptknopf, gleich hoch", k)
        mia.goto(U.host + "/#/vorgaenge/instandsetzung"); mia.wait_for_selector("#au-suche")
        pruefe(mia.locator('[data-a="vgNeu"]').count() == 0, "Monteur: unter Vorgänge keine Startknöpfe für Zugewiesenes")
        mia.goto(U.host + "/#/anlage/a1/technik"); mia.wait_for_selector("#an-technikkopf")
        pruefe(mia.locator('[data-a="anlAendern"]').count() == 0, "Monteur: kein „✎ Ändern“ ohne Recht auf die Anlagenänderung")
        lea = seite("lea"); k = anlage(lea)
        pruefe(k["text"] is None and k["menue"] is None, "Benutzer: keine Startknöpfe", k); lea.close()

        bob = seite("bob"); k = anlage(bob)
        pruefe(k["text"] == "Wartung starten" and k["menue"] == ["Prüfen", "Wartung / Inspektion", "Meldertausch", "Arbeiten", "Störungseinsatz", "Anlagenänderung"], "Techniker ohne Auftrag: Alltägliches im Menü", k)
        pruefe(bob.locator('#haupt >> text="＋ Einsatz"').count() == 0, "kein zweiter Weg „＋ Einsatz“"); w1 = k["breite"]
        bob.goto(U.host + "/#/auftrag/au1/schritt-s1"); bob.wait_for_selector("#au-schritt")
        pruefe(bob.locator('[data-a="scBeginnen"]').count() == 0 and "nur mit Zuweisung" in bob.inner_text("#sc-nurzu"), "fremder Auftrag: Hinweis statt „beginnen“")

        tom = seite("tom"); k = anlage(tom)
        pruefe(k["text"] == "Inbetriebnahme beginnen" and k["stand"] == "Zugewiesen: Auftrag 2026-100" and k["breite"] == w1, "Techniker mit Auftrag: Zugewiesenes zuerst, Knopf gleich breit", k)
        bild(tom, "pc-techniker"); tom.click("#an-vorgang > summary"); tom.wait_for_timeout(200); bild(tom, "pc-menue"); tom.keyboard.press("Escape")
        h = seite("tom", True); k = anlage(h)
        pruefe(k["zeile"] and k["rechts"] and k["breit"] and min(k["hoch"]) >= 44, "Handy: eine Zeile, Tippflächen ab 44 px, nichts breiter als der Schirm", k); bild(h, "handy")
        h.click("#an-vorgang > summary"); h.wait_for_timeout(200)
        r = h.evaluate("(() => { const r = document.querySelector('#an-vorgang .mehr-liste').getBoundingClientRect(); return [r.left, r.right, innerWidth]; })()")
        pruefe(r[0] >= 0 and r[1] <= r[2], "Handy: Menü bleibt im Bild", r); bild(h, "handy-menue"); h.close()
        tom.click("#an-vorgang > summary"); tom.click('#an-vorgang button[data-art="stoerung"]'); tom.wait_for_selector("dialog[open] #f-art")
        werte = tom.evaluate("[...document.querySelectorAll('#f-art option')].map(o => o.value).filter(Boolean)")
        pruefe(tom.input_value("#f-art") == "stoerung" and "instandsetzung" in werte, "Störungseinsatz vorgewählt; Instandsetzung im zugewiesenen Auftrag möglich", werte)
        tom.select_option("#f-art", "instandsetzung"); tom.select_option("#es-auftrag", ""); tom.click("dialog[open] button.primaer"); tom.wait_for_timeout(300)
        pruefe("Zuweisung" in tom.inner_text("dialog[open]"), "Instandsetzung ohne Auftrag: abgelehnt mit Hinweis"); tom.keyboard.press("Escape"); tom.wait_for_timeout(200)
        tom.click("#an-haupt"); tom.wait_for_selector("dialog[open]")
        pruefe("Inbetriebnahme starten" in tom.inner_text("dialog[open]") and "2026-100" in tom.inner_text("dialog[open]"), "Hauptknopf startet die Inbetriebnahme im Auftrag")
        tom.click("dialog[open] button.primaer"); tom.wait_for_timeout(1200); k = anlage(tom)
        pruefe(k["text"] == "Inbetriebnahme fortsetzen" and k["stand"].startswith("Läuft") and "Meldertausch (gesperrt)" in k["menue"] and "Störungseinsatz" in k["menue"], "laufende Inbetriebnahme: fortsetzen, weitere Prüfungen ausgegraut", k)
        tom.wait_for_timeout(1500)

        # Rechteverwaltung: Rolle
        pg.goto(U.host + "/#/einstellungen/benutzer/rechte"); pg.wait_for_selector("#rollenvorgaben")
        wahl = '#rollenvorgaben select[data-rolle="Monteur"][data-v="%s"]'
        pruefe([pg.input_value(wahl % v) for v in ("wartung", "stoerung", "inbetriebnahme")] == ["selbst", "zugewiesen", ""], "Rechteverwaltung: Vorgaben des Monteurs")
        pruefe(pg.evaluate("(() => { const r = document.querySelector('#rollenvorgaben').closest('.tabelle-rahmen'); return r.scrollWidth <= r.clientWidth + 1; })()"), "Rechtetabelle passt in die Breite")
        pg.locator("#rv-titel").scroll_into_view_if_needed(); bild(pg, "rechte-rolle")
        pg.select_option(wahl % "stoerung", "selbst"); pg.wait_for_timeout(300); pg.select_option(wahl % "wartung", ""); pg.wait_for_timeout(300); pg.select_option(wahl % "inspektion", ""); pg.wait_for_timeout(2500)
        mia.reload(); mia.wait_for_timeout(2500); k = anlage(mia)
        pruefe(k["menue"] == ["Arbeiten", "Störungseinsatz"], "Rolle umgestellt: Menü des Monteurs folgt", k)
        # Konto
        pg.goto(U.host + "/#/einstellungen/benutzer"); pg.wait_for_selector('[data-a="bnRechte"]')
        pg.click('tr:has-text("Bob Bau") [data-a="bnRechte"]'); pg.wait_for_selector("#rc-start"); pg.locator("#rc-start").scroll_into_view_if_needed()
        pruefe(pg.is_checked("#rc-alle") and pg.input_value('[data-rcw="inbetriebnahme"]') == "zugewiesen", "Konto: Vorgabe der Rolle vorbelegt")
        pg.select_option('[data-rcw="inbetriebnahme"]', "selbst"); pg.select_option('[data-rcw="meldertausch"]', ""); bild(pg, "rechte-konto")
        pruefe(not pg.is_checked("#rc-alle"), "Konto: eigene Auswahl hebt „Vorgabe der Rolle“ auf")
        pg.click('dialog[open] button.primaer'); pg.wait_for_timeout(800)
        R = next(x for x in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if x["login"] == "bob")["rechte"]
        pruefe("inbetriebnahme" in R["selbst"] and "meldertausch" not in R["taetig"] and R["taetigV"] == 3, "Konto: Startrechte gespeichert", R)
        pg.click('tr:has-text("Bob Bau") [data-a="bnRechte"]'); pg.wait_for_selector("#rc-start")
        pruefe(pg.input_value('[data-rcw="inbetriebnahme"]') == "selbst" and pg.input_value('[data-rcw="meldertausch"]') == "" and not pg.is_checked("#rc-alle"), "Konto: Auswahl steht beim nächsten Öffnen"); pg.keyboard.press("Escape")

        # Vermerk „ohne Zuweisung“
        T = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1234"})[1]["token"]
        req(U.host, "/api/sync", {"seit": 0, "geraet": "t", "aenderungen": [{"id": "eOZ", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "art": "instandsetzung", "titel": "Ohne", "datum": HEUTE, "status": "offen", "techniker": "Tom Tech"}}]}, T)
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.reload(); pg.wait_for_selector("#ohne-zuweisung", timeout=15000)
        pruefe("Instandsetzung" in pg.inner_text("#ohne-zuweisung") and "Tom Tech" in pg.inner_text("#ohne-zuweisung"), "Büro sieht: ohne Zuweisung begonnen"); bild(pg, "ohne-zuweisung")
        pg.click('[data-a="ozGesehen"]'); pg.wait_for_timeout(500)
        pruefe(pg.locator("#ohne-zuweisung").count() == 0, "zur Kenntnis genommen: Hinweis verschwindet")
        tom.goto(U.host + "/#/vorgaenge/auftraege"); tom.wait_for_selector("#au-suche")
        pruefe(tom.locator("#ohne-zuweisung").count() == 0, "Techniker sieht den Hinweis nicht")
        # Anlagenänderung mit getauschtem Melder
        txt = pg.evaluate("""async () => { const m = await import('./js/ibnanlage.js'), E = await import('./js/entwurf.js'), s = await import('./js/speicher.js'); const a = s.hol('a1');
          const p = { id: 'x', art: 'Anlagenänderung', anlage: 'a1' }; const leer = m.melderHinweis(p, a); const w = m.entwurfVon(p, a), g = Object.values(w.gruppen)[0]; if (!g) return ['', 'keine Gruppe'];
          Object.values(g.melder)[0].status = 'getauscht'; Object.assign(p, E.gruppenFeld(w, g.mg)); return [leer, m.melderHinweis(p, a)]; }""")
        pruefe(txt[0] == "" and "1 getauschter Melder → Meldertausch" in txt[1], "Anlagenänderung: Hinweis bei getauschten Meldern", txt)
        pruefe(not fehler, "keine Skriptfehler", fehler)
        b.close()
finally:
    U.ende()
print("\nVorgangsstart (Browser): %d bestanden, %d Fehler" % (ok, fehl))
sys.exit(1 if fehl else 0)
