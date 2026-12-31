"""Browsertest Löschen im laufenden Auftrag (Entwurf 2026-12-30-loeschen-geraetespeicher-design.md): Löschen, „Löschung beantragen“, Papierkorb,
Pflichtdokumente im Abschluss, Sperre nach dem Abschluss, Einstellungen, Speicher auf dem Gerät. Alle Daten erfunden.
Aufruf: python tests/browser_loeschen.py (BILDER=<Ordner> legt Bildschirmfotos ab)"""
import os, sys
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, ok, HIER
from sicherheit_test import req, PW, NAMEN

L = Lauf("Löschen im Auftrag")
E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
PROT = dict(anlage="a1", auftrag="au1", pruefung="p1", art="ibnprotokoll", titel="IBN-Protokoll", kopf={}, bloecke=[{"art": "text", "titel": "Ergebnis", "text": "in Ordnung"}], von="Ada Admin", zeit="2026-12-20T10:00:00")
U = aufbauen(weitere=(
    E("au1", "auftrag", anlage="a1", anlagen=["a1"], nummer="2026-118", titel="Erweiterung Halle", datum="2026-12-01", status="offen", techniker="Tom Tech", projektleiter="Paula Plan"),
    E("p1", "pruefung", anlage="a1", auftrag="au1", art="Inbetriebnahme", jahr=2026, datum="2026-12-20", tage=["2026-12-20"], status="abgeschlossen", techniker=["Tom Tech"]),
    E("d1", "dokument", fertig="2026-12-20", **PROT), E("d2", "dokument", **dict(PROT, art="frei", titel="Aktennotiz", von="Tom Tech"))))
H, A = U.host, U.tok["admin"]
for n in ("tom", "paula"):
    req(H, "/api/benutzer", {"login": n, "name": NAMEN[n][0], "rolle": NAMEN[n][1], "passwort": "start12345"}, A)
    t = req(H, "/api/anmelden", {"login": n, "passwort": "start12345"})[1]["token"]; U.tok[n] = req(H, "/api/passwort", {"alt": "start12345", "neu": PW[n]}, t)[1]["token"]
U.id = {b["login"]: b["id"] for b in req(H, "/api/benutzer", None, A)[1]["liste"]}
PLN = NAMEN["paula"][0]
U.sync(H, A, E("au1", "auftrag", projektleiter=PLN))
hoch = lambda tok, name, roh=b"%PDF-1.4 erfunden", **q: req(H, "/api/dateien?" + "&".join("%s=%s" % x for x in dict(dict(anlage="a1", bezug="auftrag:au1", kat="Lieferschein"), name=name, **q).items()), None, tok, "POST", roh=roh)[1]["id"]
BILD = open(os.path.join(HIER, "beispieldaten", "foto_mangel.png"), "rb").read()
hoch(U.tok["tom"], "Lieferschein.pdf"); hoch(A, "Datenblatt.pdf", kat="Datenblatt"); hoch(A, "Grundriss.pdf", kat="Plan"); hoch(U.tok["tom"], "Foto.png", BILD, kat="Foto", bezug="vorgang:p1")
D = "dialog[open] "
SYNC = "import('./js/speicher.js').then(m => m.abgleich())"
zeile = lambda pg, n: pg.locator("#ah-liste li", has=pg.locator('[data-name="%s"]' % n))
auf = lambda pg, r="anhaenge": (pg.goto(H + "/#/mein"), pg.evaluate(SYNC), pg.goto(H + "/#/auftrag/au1/" + r), pg.wait_for_selector("#au-inhalt h2"))
menue = lambda z: (z.locator("summary").click(), z.locator(".mehr-liste").inner_text().split("\n"))[1]


def bild(pg, n):
    if os.environ.get("BILDER"):
        pg.evaluate("document.getElementById('toasts')?.replaceChildren()"); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(os.environ["BILDER"], n + ".png"), full_page=pg.viewport_size["width"] < 700)


def konto(b, n, breite=1300, hoehe=950):
    c = b.new_context(viewport={"width": breite, "height": hoehe}); g = c.new_page(); g.fehler = []; g.on("pageerror", lambda e: g.fehler.append(str(e)))
    g.goto(H); g.fill("#f-login", n); g.fill("#f-passwort", PW[n]); g.click("#anm button.primaer"); g.wait_for_selector("#haupt"); g.wait_for_timeout(1200); return g


try:
    with sync_playwright() as p:
        b, pg = browser(U, p); tom = konto(b, "tom"); pl = konto(b, "paula")
        # ---- Techniker: eigenes löschen, Papierkorb, wiederherstellen
        auf(tom); z = zeile(tom, "Lieferschein.pdf"); expect(z).to_be_visible(); L.pruefe("Löschen" in menue(z), "Techniker: eigener Anhang hat „Löschen“"); bild(tom, "1-anhaenge-menue-pc")
        z.locator('[data-a="loWeg"]').click(); t = tom.inner_text(D); L.pruefe("Papierkorb" in t and "30 Tage" in t, "Rückfrage nennt Papierkorb und Frist", t); bild(tom, "2-loeschen-pc")
        tom.keyboard.press("Escape"); L.pruefe("Lieferschein.pdf" in (tom.evaluate("document.activeElement.getAttribute('aria-label')") or ""), "abgebrochen: Fokus wieder auf „⋯“"); menue(z); z.locator('[data-a="loWeg"]').click(); ok(tom); expect(z).to_have_count(0)
        expect(tom.locator("#lo-papierkorb summary")).to_contain_text("1"); tom.click("#lo-papierkorb summary"); t = tom.inner_text("#lo-papierkorb"); L.pruefe("Lieferschein.pdf" in t and "von Tom Tech" in t and "ins Archiv am" in t, "Papierkorb: was, wer, bis wann", t)
        tom.click('[data-a="loZurueck"]'); expect(zeile(tom, "Lieferschein.pdf")).to_be_visible(); expect(tom.locator("#lo-papierkorb")).to_have_count(0); L.gut("wiederhergestellt, leerer Papierkorb verschwindet")
        # ---- Aufgaben: eigene löschen, fremde beantragen, Projektleiter entscheidet auf der Seite „Aufgaben“
        U.sync(H, A, E("ag1", "aufgabe", auftrag="au1", anlage="a1", vorgang="", titel="Gerüst bestellen", material=[], erledigt=False)); U.sync(H, U.tok["tom"], E("ag2", "aufgabe", auftrag="au1", anlage="a1", vorgang="", titel="Akku tauschen", material=[], erledigt=False))
        ag = lambda g, i: g.locator('#ag-liste .sl-zeile[data-id="%s"]' % i); auf(tom, "aufgaben"); expect(ag(tom, "ag1")).to_be_visible()
        for i in ("ag1", "ag2"): ag(tom, i).locator(".sl-kopf").click()
        L.pruefe(ag(tom, "ag2").locator('[data-a="agWeg"]').count() == 1 and ag(tom, "ag1").locator('[data-a="agWeg"]').count() == 0, "Aufgabe: eigene löschen, fremde nicht")
        ag(tom, "ag1").locator('[data-a="loAntrag"]').click(); L.pruefe("Ada Admin" in tom.inner_text(D), "Antrag nennt, wer entscheidet"); ok(tom); expect(ag(tom, "ag1")).to_contain_text("Löschung beantragt"); expect(tom.locator("#ph-aufgaben #lo-antraege")).to_contain_text("Gerüst bestellen"); bild(tom, "aufgabe-antrag-pc")
        tom.evaluate(SYNC); tom.wait_for_timeout(500); auf(pl, "aufgaben"); pl.click('#ph-aufgaben [data-a="loAnnehmen"]'); ok(pl); expect(ag(pl, "ag1")).to_have_count(0); expect(pl.locator("#ag-korb summary")).to_contain_text("1"); L.gut("Projektleiter löscht auf Antrag")
        auf(tom, "aufgaben"); expect(ag(tom, "ag1")).to_have_count(0); L.pruefe(tom.locator("#lo-antraege").count() == 0, "Antrag erledigt")
        pl.click("#ag-korb summary"); pl.click('#ag-korb [data-a="loZurueck"]'); expect(ag(pl, "ag1")).to_have_count(1); pl.evaluate("Promise.all(['ag1','ag2'].map(i => import('./js/speicher.js').then(m => m.loesche(i))))"); pl.evaluate(SYNC); pl.wait_for_timeout(500)
        # ---- Techniker: fremdes nur beantragen; Projektleiter entscheidet
        auf(tom); z = zeile(tom, "Datenblatt.pdf"); M = menue(z); L.pruefe("Löschung beantragen" in M and "Löschen" not in M, "fremder Anhang: „Löschung beantragen“", M)
        z.locator('[data-a="loAntrag"]').click(); L.pruefe("Ada Admin" in tom.inner_text(D), "Dialog nennt, wer entscheidet"); tom.fill("#lo-grund", "Falscher Melder"); bild(tom, "3-beantragen-pc"); ok(tom)
        expect(zeile(tom, "Datenblatt.pdf")).to_contain_text("Löschung beantragt"); expect(tom.locator("#lo-antraege")).to_contain_text("Falscher Melder"); bild(tom, "4-antrag-techniker-pc")
        z = zeile(tom, "Datenblatt.pdf"); L.pruefe("Löschantrag zurückziehen" in menue(z), "zurückziehen im Menü"); tom.evaluate(SYNC); tom.wait_for_timeout(500)
        pl.evaluate(SYNC); pl.goto(H + "/#/mein"); pl.wait_for_selector("#mein-loeschantraege"); t = pl.inner_text("#mein-loeschantraege"); L.pruefe("Datenblatt.pdf" in t and "Tom Tech" in t and "2026-118" in t, "Projektleiter sieht den Antrag in „Mein Bereich“", t); bild(pl, "5-mein-bereich-pc")
        pl.click('#mein-loeschantraege [data-a="loAblehnen"]'); pl.fill("#lo-antwort", "Wird noch gebraucht"); ok(pl); expect(pl.locator("#mein-loeschantraege")).to_have_count(0); pl.evaluate(SYNC); pl.wait_for_timeout(500)
        tom.goto(H + "/#/mein"); tom.evaluate(SYNC); expect(tom.locator("#mein-loeschantraege")).to_contain_text("Abgelehnt von " + PLN + ": Wird noch gebraucht"); L.gut("Techniker sieht die Ablehnung mit Antwort")
        auf(tom); z = zeile(tom, "Datenblatt.pdf"); expect(z).to_be_visible(); menue(z); z.locator('[data-a="loAntrag"]').click(); ok(tom); expect(z).to_contain_text("Löschung beantragt"); tom.evaluate(SYNC); tom.wait_for_timeout(500)
        auf(pg); pg.click('#lo-antraege [data-a="loAnnehmen"]'); L.pruefe("Tom Tech" in pg.inner_text(D), "Bestätigen nennt den Antragsteller"); ok(pg); expect(zeile(pg, "Datenblatt.pdf")).to_have_count(0); expect(pg.locator("#lo-antraege")).to_have_count(0); L.gut("wer hochgeladen hat, bestätigt: Anhang ist gelöscht")
        # ---- fertiges Protokoll löschen: Pflicht zum Abschluss
        auf(tom, "dokumente"); z = tom.locator("#au-dokumente tr", has_text="IBN-Protokoll"); L.pruefe(menue(z) == ["Löschung beantragen"], "Techniker: fremdes Protokoll nur beantragen")
        auf(pg, "dokumente"); z = pg.locator("#au-dokumente tr", has_text="IBN-Protokoll"); menue(z); z.locator('[data-a="loWeg"]').click(); t = pg.inner_text(D); L.pruefe("Nötig zum Abschluss" in t, "Rückfrage: vor dem Abschluss neu erstellen", t); bild(pg, "6-protokoll-loeschen-pc"); ok(pg)
        expect(z).to_have_count(0); expect(pg.locator("#lo-papierkorb")).to_be_visible()
        auf(pg, "schritt-abschluss"); expect(pg.locator("#ab-liste")).to_contain_text("Für den Abschluss nötig"); L.pruefe(pg.locator('[data-a="abAbschliessen"]').is_disabled() and "Protokoll" in pg.inner_text("#ab-sperre"), "Abschließen gesperrt, Grund steht daneben"); bild(pg, "7-abschluss-pc")
        L.pruefe(pg.locator('#ab-liste a', has_text="Neu erstellen").get_attribute("href") == "#/auftrag/au1/phase-p1/dokumentation", "„Neu erstellen“ führt zur Dokumentation des Schritts")
        pg.locator('#ab-liste a', has_text="Neu erstellen").click(); pg.wait_for_selector("#fu-zurueckzeile"); L.pruefe("IBN-Protokoll" in pg.inner_text("#au-inhalt") or "nbetriebnahmeprotokoll" in pg.inner_text("#au-inhalt"), "dort lässt es sich erstellen", pg.inner_text("#au-inhalt")[:300])
        U.sync(H, A, E("d3", "dokument", fertig="2026-12-30", **PROT)); auf(pg, "schritt-abschluss"); expect(pg.locator("#ab-liste")).not_to_contain_text("Für den Abschluss nötig"); L.pruefe(pg.locator('[data-a="abAbschliessen"]').is_enabled(), "neues Protokoll: Abschließen geht wieder")
        # ---- Dokument selbst: fertiges löschen, zurück zur Herkunft
        pg.goto(H + "/#/dokument/d3?zurueck=%23%2Fauftrag%2Fau1%2Fdokumente"); pg.wait_for_selector("#dk-mehr"); pg.click("#dk-mehr summary"); L.pruefe(pg.locator('[data-a="dkWeg"]').count() == 1, "fertiges Dokument: „Löschen“ im Menü")
        # ---- Handy
        h = konto(b, "tom", 390, 844); auf(h); z = zeile(h, "Grundriss.pdf"); expect(z).to_be_visible(); expect(h.locator("#lo-papierkorb")).to_be_visible(); h.click("#lo-papierkorb summary"); bild(h, "8-anhaenge-handy")
        L.pruefe(h.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: nichts ragt hinaus")
        menue(z); z.locator('[data-a="loAntrag"]').click(); bild(h, "9-beantragen-handy"); h.locator(D + "footer [data-zu]").click()
        # ---- nach dem Abschluss: nichts mehr zu löschen
        s = req(H, "/api/sync", {"aenderungen": [E("au1", "auftrag", status="abgeschlossen")]}, A); L.pruefe(s[0] == 200 and not s[1].get("fehler"), "Auftrag abgeschlossen", s)
        auf(pg); z = zeile(pg, "Grundriss.pdf"); expect(z).to_be_visible(); M = menue(z); L.pruefe("Löschen" not in M and "Löschung beantragen" not in M, "abgeschlossen: kein Löschen, auch nicht für den Administrator", M)
        for g, n in ((pg, "Administrator"), (tom, "Techniker"), (pl, "Projektleiter"), (h, "Handy")): L.pruefe(not g.fehler, "keine Skriptfehler: " + n, g.fehler)
        b.close()
finally:
    U.ende()
L.ende()
