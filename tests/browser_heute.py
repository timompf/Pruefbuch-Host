"""Browsertest – „Heute“ im Mein Bereich, Kennzeichen „neu“, Auftragskarte (Auftragskette Stufe 1, Abschnitt 5).
Aufruf: python tests/browser_heute.py"""
import sys, os, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte
from sicherheit_test import req

L = Lauf("Heute im Mein Bereich")
HEUTE = datetime.date.today().isoformat()
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
AU = lambda rid, nr, titel, x=None: E(rid, "auftrag", dict({"anlage": "a1", "anlagen": ["a1"], "nummer": nr, "titel": titel, "datum": "2026-12-01", "status": "Beauftragt", "techniker": "Tom Tech", "positionen": []}, **(x or {})))
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "techniker": "Tom Tech"}, weitere=(
    AU("auH", "A-2026-800", "Netzteil tauschen", {"vo_1": {"datum": HEUTE, "von": "07:30", "bis": "", "techniker": "Tom Tech", "vorgang": "eH1"}}),
    E("eH1", "einsatz", {"anlage": "a1", "auftrag": "auH", "art": "instandsetzung", "titel": "Tausch Netzteil", "datum": HEUTE, "status": "offen", "techniker": "Tom Tech"}),
    AU("auH2", "A-2026-801", "Melder ergänzen <b>x</b>"), AU("auH3", "A-2026-802", "Ohne Termin, nicht begonnen"),
    E("tH1", "termin", {"anlage": "a1", "auftrag": "auH", "datum": HEUTE, "zeit": "09:00", "art": "Einsatz", "techniker": "Tom Tech", "erledigt": False}),
    E("tH2", "termin", {"anlage": "a1", "auftrag": "auH2", "datum": HEUTE, "zeit": "07:00", "art": "Einsatz", "techniker": "Tom Tech", "erledigt": False}),
))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
        tk = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, tk)
        pt = b.new_page(viewport={"width": 390, "height": 800}); pt.fehler = []; pt.on("pageerror", lambda e: pt.fehler.append("pageerror: %s" % e)); pt.on("dialog", lambda d: d.accept())
        pt.goto(U.host); pt.fill("#f-login", "tom"); pt.fill("#f-passwort", "tomgeheim1"); pt.click("#anm button.primaer"); pt.wait_for_selector("#haupt")
        pt.goto(U.host + "/#/mein"); pt.wait_for_selector("#mein-heute .heute-karte")
        L.pruefe(pt.evaluate("() => { const h = document.querySelector('#mein-heute'), d = document.querySelector('[data-teil=dringend]'); return !!(h.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING); }"), "„Heute“ steht über „Dringend“")
        K = pt.locator("#mein-heute .heute-karte").evaluate_all("l => l.map(k => k.dataset.auftrag)")
        L.pruefe(K == ["auH2", "auH"], "Termine von heute nach Uhrzeit; nicht begonnene Aufträge ohne Termin fehlen", K)
        t = pt.inner_text('.heute-karte[data-auftrag="auH"]')
        L.pruefe(all(x in t for x in ("09:00", "Musterbau Halle", "Werkweg 5", "A-2026-800", "Instandsetzung", "Weiterarbeiten", "neu")), "Karte: Uhrzeit, Objekt, Ort, Auftrag, laufender Schritt, Knopf, „neu“", t)
        L.pruefe((pt.locator('.heute-karte[data-auftrag="auH"] a[data-karte]').get_attribute("href") or "").startswith("geo:") and pt.locator('.heute-karte[data-auftrag="auH"] .heute-kette [data-stand="laeuft"]').count() == 1, "Ort mit „Karte“; kleine Leiste mit dem Stand der Schritte")
        L.pruefe("Melder ergänzen <b>x</b>" in pt.inner_text('.heute-karte[data-auftrag="auH2"]') and "Öffnen" in pt.inner_text('.heute-karte[data-auftrag="auH2"]'), "nicht begonnener Auftrag: Knopf „Öffnen“; Titel als Text")
        kb = pt.locator('.heute-karte[data-auftrag="auH"] .heute-knopf').bounding_box()
        L.pruefe(kb["height"] >= 44 and pt.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Knopf mindestens 44 px hoch; nichts läuft über", kb)
        pt.click('.heute-karte[data-auftrag="auH"] .heute-knopf'); warte(pt, "location.hash === '#/auftrag/auH/phase-eH1'")
        warte(pt, "(document.querySelector('#haupt .pfad')?.textContent || '').includes('A-2026-800')"); L.gut("„Weiterarbeiten“ öffnet genau den laufenden Schritt")
        # 20.12.2026: erst weiter, wenn die Auftragsseite gezeichnet ist und „gesehen“ gemerkt hat – unter Last kam goto sonst davor (wackelte)
        warte(pt, "JSON.parse(localStorage.getItem('servicebuch-gesehen') || '[]').includes('auH')")
        pt.goto(U.host + "/#/mein"); pt.wait_for_selector("#mein-heute .heute-karte")
        L.pruefe(pt.locator('.heute-karte[data-auftrag="auH"] .heute-neu').count() == 0 and pt.locator('.heute-karte[data-auftrag="auH2"] .heute-neu').count() == 1, "nach dem Öffnen ist „neu“ weg (nur bei diesem Auftrag)")
        pt.locator('.heute-karte[data-auftrag="auH2"] .heute-objekt').click(); warte(pt, "location.hash.startsWith('#/auftrag/auH2')"); L.gut("die ganze Karte ist tippbar")
        # ---------- Termin öffnet das Auftragsblatt
        pt.goto(U.host + "/#/mein"); pt.wait_for_selector('[data-teil="termine"] a')
        L.pruefe(pt.locator('[data-teil="termine"] a[href="#/auftrag/auH"]').count() >= 1, "Termin in „Meine nächsten Termine“ öffnet das Auftragsblatt", pt.locator('[data-teil="termine"] a').evaluate_all("l => l.map(a => a.getAttribute('href'))"))
        # ---------- Wartung starten
        pt.click('#mein-heute [data-a="meWartung"]'); pt.wait_for_selector("dialog[open] input[type=search], dialog[open] input")
        L.pruefe("Anlage" in pt.inner_text("dialog[open]"), "„Wartung starten“ öffnet die Anlagensuche", pt.inner_text("dialog[open]")[:200])
        pt.keyboard.press("Escape"); warte(pt, "!document.querySelector('dialog[open]')")
        # ---------- Auftragsliste als Techniker: Karte tippbar, keine Verwaltungsknöpfe
        pt.goto(U.host + "/#/vorgaenge/auftraege"); pt.wait_for_selector("table.k-auftrag tbody tr")
        L.pruefe(pt.locator('table.k-auftrag [data-a="auftragBearb"], table.k-auftrag [data-a="auftragArchiv"], table.k-auftrag [data-a="laufzettelWord"]').count() == 0, "Techniker: kein „Bearbeiten“, „Archivieren“, „Laufzettel“ in der Liste")
        pt.locator('table.k-auftrag tbody tr[data-auftrag="auH3"] small').first.click(); warte(pt, "location.hash === '#/auftrag/auH3'"); L.gut("Tipp auf die Karte öffnet den Auftrag")
        # ---------- Büro sieht die Knöpfe weiter
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector("table.k-auftrag .za-mehr summary"); pg.locator("table.k-auftrag .za-mehr summary").first.click(); pg.wait_for_selector('table.k-auftrag [data-a="auftragBearb"]')
        L.pruefe(pg.locator('table.k-auftrag [data-a="laufzettelWord"]').count() >= 1, "Büro: Bearbeiten, Archivieren, Laufzettel unter „⋯“")
        L.pruefe(not pg.fehler and not pt.fehler, "keine Skriptfehler", pg.fehler + pt.fehler)
        b.close()
finally:
    U.ende()
L.ende()
