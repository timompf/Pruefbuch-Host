"""Browsertest – geführtes Fenster, Fertig melden, Zurückgeben, Abschließen, Revision der Dokumentation (Auftragskette Stufe 1, Abschnitt 4).
Aufruf: python tests/browser_fertigmelden.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, warte
from sicherheit_test import req

L = Lauf("Fertig melden und abschließen")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "techniker": "Tom Tech"}, weitere=(
    E("auF", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-600", "titel": "Erweiterung Lager", "datum": "2026-12-01", "status": "Beauftragt", "techniker": "Tom Tech", "positionen": []}),
    E("eF1", "einsatz", {"anlage": "a1", "auftrag": "auF", "art": "instandsetzung", "titel": "Tausch", "datum": "2026-12-05", "status": "abgeschlossen", "techniker": "Tom Tech"}),
    E("eF2", "einsatz", {"anlage": "a1", "auftrag": "auF", "art": "abnahme", "titel": "Abnahme", "datum": "2026-12-10", "status": "abgeschlossen", "techniker": "Tom Tech"}),
    E("gF1", "aufgabe", {"auftrag": "auF", "titel": "Schild anbringen", "erledigt": False}),
    E("dF1", "dokument", {"auftrag": "auF", "anlage": "a1", "titel": "Anlagendokumentation", "art": "doku", "fertig": "2026-12-08", "zeit": "2026-12-08T10:00:00"}),
))
SYNC = "async () => { await (await import('./js/speicher.js')).abgleich(); (await import('./js/kern.js')).UI.neuZeichnen(); }"


def beide(*seiten):
    for s in seiten + seiten:
        s.evaluate(SYNC); s.wait_for_timeout(500)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
        tk = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, tk)
        pt = b.new_page(viewport={"width": 390, "height": 800}); pt.fehler = []; pt.on("pageerror", lambda e: pt.fehler.append("pageerror: %s" % e)); pt.on("dialog", lambda d: d.accept())
        pt.goto(U.host); pt.fill("#f-login", "tom"); pt.fill("#f-passwort", "tomgeheim1"); pt.click("#anm button.primaer"); pt.wait_for_selector("#haupt")
        # ---------- Techniker: Abschluss → Fertig melden
        pt.goto(U.host + "/#/auftrag/auF"); pt.wait_for_selector("#au-ablauf", state="attached"); pt.locator('#haupt [data-a="voWeiter"]').first.click(); pt.wait_for_timeout(400)
        L.pruefe(pt.locator('#au-ablauf a[data-art="doku"]').get_attribute("data-stand") == "revision", "nach abgeschlossener Abnahme zeigt die Dokumentation „Revision prüfen“ (↻)", pt.locator('#au-ablauf a[data-art="doku"]').get_attribute("data-stand"))
        pt.goto(U.host + "/#/auftrag/auF/schritt-abschluss"); pt.wait_for_selector('[data-a="abMelden"]')
        L.pruefe(pt.locator('[data-a="abAbschliessen"]').count() == 0, "Techniker: kein „Auftrag abschließen“")
        pt.locator('#ab-liste li.offen a[data-a="abDorthin"]').first.click(); warte(pt, "location.hash.endsWith('/dokumente')"); pt.wait_for_selector("#fu-zurueck"); pt.click("#fu-zurueck"); pt.wait_for_selector('[data-a="abMelden"]')
        L.gut("offener Punkt der Prüfliste ist ein Verweis zur Stelle – und zurück")
        pt.click('[data-a="abMelden"]'); pt.wait_for_selector("#fuehrung")
        L.pruefe(pt.locator("#fuehrung .fu-punkt.ok").count() >= 2 and "Revision prüfen" in pt.inner_text("#fu-inhalt"), "Fenster: erledigte Punkte abgehakt, hält am ersten offenen (Dokumentation)", pt.inner_text("#fu-inhalt"))
        bb = pt.locator("#fuehrung").bounding_box()
        L.pruefe(bb["width"] >= 388 and bb["height"] >= 780, "am Handy bildschirmfüllend", bb)
        pt.click('#fuehrung [data-fu="dorthin"]'); warte(pt, "location.hash.endsWith('/dokumente') && !document.querySelector('#fuehrung')")
        pt.wait_for_selector("#fu-zurueck"); pt.click("#fu-zurueck"); warte(pt, "location.hash.endsWith('/schritt-abschluss')"); L.gut("„dorthin“ springt zur Stelle, „← Zurück zum Abschluss“ führt zurück")
        pt.wait_for_selector('[data-a="abMelden"]'); pt.click('[data-a="abMelden"]'); pt.wait_for_selector("#fuehrung")
        pt.evaluate("history.back()"); warte(pt, "!document.querySelector('#fuehrung')")
        L.pruefe(pt.evaluate("location.hash").endswith("/schritt-abschluss"), "Zurück-Taste schließt das Fenster, die Seite dahinter bleibt", pt.evaluate("location.hash"))
        pt.click('[data-a="abMelden"]'); pt.wait_for_selector("#fuehrung")
        for _ in range(12):
            if pt.locator("#fu-hinweis").count():
                break
            pt.click('#fuehrung [data-fu="weiter"]'); pt.wait_for_timeout(150)
        L.pruefe(pt.locator("#fu-hinweis").count() == 1 and "Schild anbringen" in pt.inner_text("#fuehrung"), "am Ende: offene Punkte genannt, Feld „Hinweis ans Büro“", pt.inner_text("#fuehrung")[:400])
        pt.click('#fuehrung [data-fu="fertig"]'); pt.wait_for_timeout(300)
        L.pruefe(pt.locator("#fuehrung").count() == 1 and "Hinweis" in pt.inner_text("#fuehrung .fehler"), "mit offenen Punkten ist der Hinweis ans Büro Pflicht (Meldung am Feld)", pt.inner_text("#fuehrung .fehler"))
        pt.fill("#fu-hinweis", "Schild wird nachgeliefert <b>!</b>"); pt.click('#fuehrung [data-fu="fertig"]'); warte(pt, "!document.querySelector('#fuehrung')")
        warte(pt, "(document.querySelector('#au-stand') || {}).innerText === 'fertig gemeldet'"); L.gut("Marke „fertig gemeldet“")
        au = hol(pt, "auF")
        L.pruefe(au["gemeldet"]["hinweis"].startswith("Schild wird") and au["gemeldet"]["von"] == "Tom Tech" and all(v.get("bis") for k, v in au.items() if k.startswith("vo_")), "Meldung gespeichert, laufende Zeit vor Ort beendet", {k: v for k, v in au.items() if k.startswith("vo_") or k == "gemeldet"})
        pt.goto(U.host + "/#/mein"); pt.wait_for_selector("#me-au"); pt.wait_for_timeout(300)
        L.pruefe("fertig gemeldet" in pt.inner_text('#me-au li[data-mein="auF"]') and pt.locator("#mein-gemeldet").count() == 0, "der Auftrag steht in „Meine Aufträge“ als „fertig gemeldet“; Techniker sieht keinen Abschnitt „Fertig gemeldet“", pt.inner_text("#me-au")[:200])
        # ---------- Büro: Mein Bereich, Zurückgeben
        beide(pt, pg)
        pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#mein-gemeldet")
        t = pg.inner_text("#mein-gemeldet")
        L.pruefe("Fertig gemeldet" in t and "1" in pg.inner_text("#mein-gemeldet h2") and "A-2026-600" in t and "Schild wird nachgeliefert <b>!</b>" in t, "Büro: „Fertig gemeldet 1“ mit Hinweis des Technikers (als Text)", t)
        pg.click('#mein-gemeldet a[href^="#/auftrag/auF"]'); pg.wait_for_selector('[data-a="abZurueck"]')
        pg.click('[data-a="abZurueck"]'); pg.wait_for_selector("dialog[open] #zr-hinweis"); pg.locator("dialog[open] button[value=ok]").click(); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("dialog[open]").count() == 1, "Zurückgeben verlangt einen Hinweis")
        pg.fill("dialog[open] #zr-hinweis", "Bitte Schild noch anbringen"); pg.locator("dialog[open] button[value=ok]").click(); warte(pg, "!document.querySelector('dialog[open]')")
        beide(pg, pt)
        pt.goto(U.host + "/#/auftrag/auF"); pt.wait_for_selector("#au-zurueck")
        L.pruefe(pt.inner_text("#au-stand") == "in Arbeit" and "Bitte Schild noch anbringen" in pt.inner_text("#au-zurueck"), "Techniker sieht „in Arbeit“ und den Hinweis oben im Blatt", pt.inner_text("#au-zurueck"))
        # ---------- Revision der Dokumentation: bleibt wie zur Abnahme
        pt.goto(U.host + "/#/auftrag/auF/dokumente"); pt.wait_for_selector("#doku-revision"); pt.click('[data-a="dokuBleibt"]'); pt.wait_for_timeout(500)
        L.pruefe(hol(pt, "auF").get("dokuRev", {}).get("wahl") == "bleibt" and pt.locator('#au-ablauf a[data-art="doku"]').get_attribute("data-stand") == "fertig" and pt.locator("#doku-revision").count() == 0, "„bleibt wie zur Abnahme“ setzt dokuRev, Stand wieder ✓", hol(pt, "auF").get("dokuRev"))
        # ---------- erneut melden (ohne offene Punkte kein Pflichthinweis), Büro schließt ab
        pt.evaluate("async () => { const m = await import('./js/speicher.js'), k = await import('./js/kern.js'); m.speichere('aufgabe', 'gF1', { erledigt: true }); m.speichere('buchung', 'bF1', { auftrag: 'auF', anlage: 'a1', typ: 'stunde', datum: k.heute(), techniker: 'Tom Tech', std: 1, nachweis: 'nachgewiesen', von: 'Tom Tech' }); }")
        pt.goto(U.host + "/#/auftrag/auF/schritt-abschluss"); pt.wait_for_selector('[data-a="abMelden"]'); pt.click('[data-a="abMelden"]'); pt.wait_for_selector("#fuehrung")
        for _ in range(12):
            if pt.locator("#fu-hinweis").count():
                break
            pt.click('#fuehrung [data-fu="weiter"]'); pt.wait_for_timeout(150)
        L.pruefe("Alles erledigt" in pt.inner_text("#fuehrung") and pt.locator("#fuehrung .fu-punkt.offen").count() == 0, "alles erledigt: jeder Punkt abgehakt, das Fenster steht gleich am Ende", pt.inner_text("#fuehrung")[:300])
        pt.click('#fuehrung [data-fu="fertig"]'); warte(pt, "!document.querySelector('#fuehrung')"); L.gut("ohne offene Punkte ist der Hinweis nicht nötig")
        beide(pt, pg)
        pg.goto(U.host + "/#/auftrag/auF/schritt-abschluss"); pg.wait_for_selector('[data-a="abAbschliessen"]'); pg.click('[data-a="abAbschliessen"]')
        pg.wait_for_selector("dialog[open]"); pg.locator("dialog[open] button[value=ok]").click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
        while pg.locator("dialog[open]").count():      # Ablage der Dokumente nach dem Abschluss (Rückfrage) schließen
            pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        au = hol(pg, "auF"); letzter = pg.evaluate("async () => (await import('./js/fach.js')).listen().auftragstatus.at(-1)")
        pg.goto(U.host + "/#/auftrag/auF"); pg.wait_for_selector("#au-stand")
        L.pruefe(au["status"] == letzter and pg.inner_text("#au-stand") == "abgeschlossen", "„Auftrag abschließen“: Marke „abgeschlossen“, Statusliste auf ihrem letzten Wert", [au["status"], letzter])
        L.pruefe(not pg.fehler and not pt.fehler, "keine Skriptfehler", pg.fehler + pt.fehler)
        b.close()
finally:
    U.ende()
L.ende()
