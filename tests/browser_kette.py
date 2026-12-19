"""Browsertest – Auftrag als Kette von Schritten, Stufe 1 (Entwurf 18.12.2026), Pull Request 1a:
Auftragsart schlägt Schritte vor, „＋ Schritt“, Rechte des Technikers, Abgleich zweier Geräte; Ablaufleiste, Stände, Kundenübersicht im Schritt.
Aufruf: python tests/browser_kette.py"""
import sys, os, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte
from sicherheit_test import req

L = Lauf("Auftrag als Kette (Stufe 1, Teil 1a)")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "standort": "Pförtnerloge EG"}, weitere=(
    E("auA", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-100", "titel": "Alter Auftrag", "datum": "2026-12-01", "status": "Beauftragt", "techniker": "Tom Tech", "positionen": []}),
))
SCHRITTE = "id => { const m = window.__sp; const au = m.hol(id); return Object.entries(au).filter(([k, v]) => k.startsWith('sch_') && v && !v.weg).sort((a, b) => a[1].pos - b[1].pos).map(([k, v]) => v.art + (v.vorgang ? '*' : '')).join(' '); }"


def anmelden(b, login, pw, breite=1300):
    pt = b.new_page(viewport={"width": breite, "height": 900}); pt.fehler = []; pt.on("pageerror", lambda e: pt.fehler.append("pageerror: %s" % e)); pt.on("dialog", lambda d: d.accept())
    pt.goto(U.host); pt.fill("#f-login", login); pt.fill("#f-passwort", pw); pt.click("#anm button.primaer"); pt.wait_for_selector("#haupt")
    pt.evaluate("async () => { window.__sp = await import('./js/speicher.js'); }")
    return pt


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("async () => { window.__sp = await import('./js/speicher.js'); }")
        req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
        tk = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, tk)

        # ---------- Aufgabe 3: Auftragsart und Schritte im Dialog
        pg.goto(U.host + "/#/anlage/a1/notizen"); pg.click('[data-a="auftragNeu"]'); pg.wait_for_selector("dialog[open] #f-nummer")
        L.pruefe(pg.locator("dialog[open] #f-auart").count() == 1 and "Auftragsart" in pg.inner_text("dialog[open] #au-schritte"), "„Auftrag anlegen“ zeigt die Auftragsart")
        ZAEHL = "() => { const Z = [...document.querySelectorAll('dialog[open] #sc-liste .sc-zeile')]; return [Z.filter(z => z.querySelector('[data-schritt]').checked).length, Z.filter(z => !z.querySelector('[data-schritt]').checked).length, Z.map(z => z.dataset.art).join(' ')]; }"
        pg.select_option("dialog[open] #f-auart", "neuanlage"); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate(ZAEHL) == [6, 0, "arbeiten ibn doku abnahme uebergabe unterweisung"], "„Neuanlage“ schlägt sechs angehakte Schritte vor", pg.evaluate(ZAEHL))
        pg.select_option("dialog[open] #f-auart", "erweiterung"); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate(ZAEHL)[:2] == [4, 2], "„Erweiterung / Änderung“: vier angehakt, zwei abgewählt", pg.evaluate(ZAEHL))
        pg.select_option("dialog[open] #f-auart", "neuanlage"); pg.wait_for_timeout(200)
        pg.fill("dialog[open] #f-nummer", "A-2026-200"); pg.fill("dialog[open] #f-titel", "Neubau Lager <b>Nord</b>")
        pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(600)
        au = [x for x in liste(pg, "auftrag") if x.get("nummer") == "A-2026-200"]
        L.pruefe(len(au) == 1 and au[0].get("art") == "neuanlage", "Auftrag gespeichert mit der Auftragsart", au)
        aid = au[0]["id"] if au else ""
        L.pruefe(pg.evaluate(SCHRITTE, aid) == "arbeiten ibn doku abnahme* uebergabe* unterweisung*", "sechs Schritte; Abnahme, Übergabe, Unterweisung mit Vorgang", pg.evaluate(SCHRITTE, aid))
        ES = [e for e in liste(pg, "einsatz") if e.get("auftrag") == aid]
        L.pruefe(sorted(e["art"] for e in ES) == ["abnahme", "uebergabe", "unterweisung"] and all(e.get("status") == "offen" and not any(k.startswith("vo_") for k in e) for e in ES)
                 and not any(k.startswith("vo_") for k in hol(pg, aid)), "drei Einsätze im Stand „geplant“ (offen, ohne Zeit vor Ort – auch am Auftrag keine)", ES)
        L.pruefe(not [x for x in liste(pg, "pruefung") if x.get("auftrag") == aid], "für die Inbetriebnahme entsteht noch keine Prüfung")
        L.pruefe([e.get("titel") for e in ES if e["art"] == "uebergabe"] == ["Übergabe an den Betreiber"] and [bool(e.get("checkliste")) for e in ES if e["art"] == "uebergabe"] == [True], "Einsatz heißt wie sein Schritt; die Übergabe hat ihre Checkliste", ES)
        # ---------- „＋ Schritt“: ein Dialog
        pg.goto(U.host + "/#/auftrag/" + aid); pg.wait_for_selector('[data-a="auVorgang"]')
        pg.locator('[data-a="auVorgang"]').first.click(); pg.wait_for_selector("dialog[open] #vg-art")
        pg.select_option("dialog[open] #vg-art", "sv"); pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
        L.pruefe(pg.evaluate(SCHRITTE, aid).endswith("unterweisung* sv*") and [e.get("titel") for e in liste(pg, "einsatz") if e.get("auftrag") == aid and e["art"] == "sv"] == ["Begleitung Sachverständigenprüfung"],
                 "„＋ Schritt“: ein Dialog, der Schritt steht am Ende, der Einsatz ist angelegt", pg.evaluate(SCHRITTE, aid))
        # ---------- bisheriger Auftrag ohne Schritte: Bearbeiten ändert nichts an der Kette, solange keine Art gewählt ist
        pg.goto(U.host + "/#/auftrag/auA"); pg.wait_for_selector('[data-a="auftragBearb"]'); pg.locator('[data-a="auftragBearb"]').first.click(); pg.wait_for_selector("dialog[open] #f-auart")
        L.pruefe(pg.input_value("dialog[open] #f-auart") == "" and pg.locator("dialog[open] #sc-liste .sc-zeile").count() == 0, "bisheriger Auftrag: keine Art, keine Schritte vorbelegt")
        pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(400)
        L.pruefe(pg.evaluate(SCHRITTE, "auA") == "" and not hol(pg, "auA").get("art"), "bisheriger Auftrag bleibt ohne Schritte")
        # ---------- Streichen und Umordnen im Dialog
        pg.goto(U.host + "/#/auftrag/" + aid); pg.wait_for_selector('[data-a="auftragBearb"]'); pg.locator('[data-a="auftragBearb"]').first.click(); pg.wait_for_selector("dialog[open] #sc-liste .sc-zeile")
        pg.locator('dialog[open] .sc-zeile[data-art="unterweisung"] [data-schritt]').uncheck()
        pg.locator('dialog[open] .sc-zeile[data-art="doku"] [data-sc="auf"]').click()
        pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
        L.pruefe(pg.evaluate(SCHRITTE, aid) == "arbeiten doku ibn abnahme* uebergabe* sv*", "Schritt gestrichen und umgeordnet", pg.evaluate(SCHRITTE, aid))
        L.pruefe(len([e for e in liste(pg, "einsatz") if e.get("auftrag") == aid and e["art"] == "unterweisung" and not e.get("geloescht")]) == 1, "der Einsatz des gestrichenen Schritts bleibt bestehen")

        # ---------- Techniker ohne Recht „Aufträge“
        pt = anmelden(b, "tom", "tomgeheim1")
        pt.goto(U.host + "/#/auftrag/" + aid); pt.wait_for_selector("#au-inhalt"); pt.wait_for_timeout(600)
        L.pruefe(pt.locator('[data-a="auftragBearb"]').count() == 0 and pt.locator('[data-a="auVorgang"]').count() == 0, "Techniker: kein „＋ Schritt“, kein „Bearbeiten“")
        L.pruefe(pt.locator('#haupt [data-a="voWeiter"]').count() >= 1, "Techniker: „Starten“ ist da", pt.inner_text("#haupt .titelzeile"))
        pt.goto(U.host + "/#/anlage/a1/notizen"); pt.wait_for_selector("#ainhalt h2"); pt.wait_for_timeout(300)
        L.pruefe(pt.locator('[data-a="auftragNeu"]').count() == 0, "Techniker: kein „＋ Auftrag“ an der Anlage")
        pt.goto(U.host + "/#/vorgaenge/auftraege"); pt.wait_for_timeout(700)
        L.pruefe(pt.locator('[data-a="auftragNeuGlobal"]').count() == 0, "Techniker: kein „＋ Auftrag“ in der Auftragsliste")
        # ---------- zwei Geräte: Büro streicht und ordnet um, Techniker schreibt gleichzeitig einen Berichtseintrag
        pt.evaluate("id => window.__sp.speichere('auftrag', id, { be_tom1: { datum: '2026-12-18', zeit: '10:00', techniker: 'Tom Tech', text: 'Kabel gezogen', von: 'Tom Tech' } })", aid)
        pg.evaluate("id => { const au = window.__sp.hol(id); const k = Object.keys(au).find(x => x.startsWith('sch_') && au[x].art === 'sv'); const d = Object.keys(au).find(x => x.startsWith('sch_') && au[x].art === 'doku'); window.__sp.speichere('auftrag', id, { [k]: { ...au[k], weg: true }, [d]: { ...au[d], pos: 9 } }); }", aid)
        for seite in (pt, pg, pt, pg):
            seite.evaluate("async () => { const m = window.__sp; await m.abgleich(); }"); seite.wait_for_timeout(700)
        for seite, wer in ((pg, "Büro"), (pt, "Techniker")):
            L.pruefe(seite.evaluate(SCHRITTE, aid) == "arbeiten ibn abnahme* uebergabe* doku" and (seite.evaluate("id => window.__sp.hol(id).be_tom1?.text", aid) == "Kabel gezogen"),
                     "nach dem Abgleich (%s): Schritt gestrichen, Reihenfolge geändert, Berichtseintrag da" % wer, [seite.evaluate(SCHRITTE, aid), seite.evaluate("id => Object.keys(window.__sp.hol(id)).filter(k => k.startsWith('be_'))", aid)])
        L.pruefe(not pg.fehler and not pt.fehler, "keine Skriptfehler", pg.fehler + pt.fehler)
        b.close()
finally:
    U.ende()
L.ende()
