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
    E("auV", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-150", "titel": "Alter Auftrag mit Abnahme", "datum": "2026-12-02", "status": "Beauftragt", "positionen": []}),
    E("eV1", "einsatz", {"anlage": "a1", "auftrag": "auV", "art": "abnahme", "titel": "Abnahme alt", "datum": "2026-12-03", "status": "offen"}),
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
        L.pruefe(pg.locator("dialog[open] #f-auart").count() == 1 and pg.evaluate("() => [...document.querySelectorAll('dialog[open] h3.au-stufe')].map(h => h.textContent.trim().slice(1).trim().replace(/ optional$/, '')).join('|')") == "Anlage und Auftragsart|Auftrag|Kunde und Ansprechpartner|Planung|Schritte|Positionen", "„Auftrag anlegen“: Anlage und Auftragsart zuerst, dann Abschnitte in fester Reihenfolge", pg.evaluate("() => [...document.querySelectorAll('dialog[open] h3.au-stufe')].map(h => h.textContent.trim()).join('|')"))
        ZAEHL = "() => { const Z = [...document.querySelectorAll('dialog[open] #sc-liste .sc-zeile')]; return [Z.filter(z => z.querySelector('[data-schritt]').checked).length, Z.filter(z => !z.querySelector('[data-schritt]').checked).length, Z.map(z => z.dataset.art).join(' ')]; }"
        pg.select_option("dialog[open] #f-auart", "neuanlage"); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate(ZAEHL) == [6, 1, "arbeiten ibn doku abnahme aufschaltung uebergabe unterweisung"], "„Neuanlage“ schlägt sechs angehakte Schritte vor", pg.evaluate(ZAEHL))
        pg.select_option("dialog[open] #f-auart", "erweiterung"); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate(ZAEHL)[:2] == [4, 3], "„Erweiterung / Änderung“: vier angehakt, drei abgewählt", pg.evaluate(ZAEHL))
        pg.select_option("dialog[open] #f-auart", "neuanlage"); pg.wait_for_timeout(200)
        pg.fill("dialog[open] #f-nummer", "A-2026-200"); pg.fill("dialog[open] #f-titel", "Neubau Lager <b>Nord</b>")
        pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(300)
        L.pruefe("Kein Techniker eingetragen" in pg.locator("dialog[open]").inner_text(), "ohne Techniker wird einmal nachgefragt")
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
        pg.select_option("dialog[open] #vg-art", "abnahme"); pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
        # Teil F (19.12.2026, gewollte Änderung): SV-Begleitung und Abnahme sind ein Schritt – der zweite kommt als weiterer Schritt „abnahme“ ans Ende
        L.pruefe(pg.evaluate(SCHRITTE, aid).endswith("unterweisung* abnahme*") and [e.get("titel") for e in liste(pg, "einsatz") if e.get("auftrag") == aid and e["art"] == "abnahme"][-1] == "Begleitung Sachverständigenabnahme",
                 "„＋ Schritt“: ein Dialog, der Schritt steht am Ende, der Einsatz ist angelegt", pg.evaluate(SCHRITTE, aid))
        # ---------- bisheriger Auftrag ohne Schritte: Bearbeiten ändert nichts an der Kette, solange keine Art gewählt ist
        pg.goto(U.host + "/#/auftrag/auA"); pg.wait_for_selector('[data-a="auftragBearb"]'); pg.locator('[data-a="auftragBearb"]').first.click(); pg.wait_for_selector("dialog[open] #f-auart")
        L.pruefe(pg.input_value("dialog[open] #f-auart") == "" and pg.locator("dialog[open] #sc-liste .sc-zeile").count() == 0, "bisheriger Auftrag: keine Art, keine Schritte vorbelegt")
        pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(400)
        L.pruefe(pg.evaluate(SCHRITTE, "auA") == "" and not hol(pg, "auA").get("art"), "bisheriger Auftrag bleibt ohne Schritte")
        # ---------- bisheriger Auftrag bekommt nachträglich eine Auftragsart: vorhandene Einsätze werden übernommen, nicht verdoppelt
        pg.goto(U.host + "/#/auftrag/auV"); pg.wait_for_selector('[data-a="auftragBearb"]'); pg.locator('[data-a="auftragBearb"]').first.click(); pg.wait_for_selector("dialog[open] #f-auart")
        pg.select_option("dialog[open] #f-auart", "neuanlage"); pg.wait_for_timeout(200); pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(600)
        AB = [e for e in liste(pg, "einsatz") if e.get("auftrag") == "auV" and e["art"] == "abnahme"]
        L.pruefe(len(AB) == 1 and AB[0]["id"] == "eV1" and pg.evaluate("() => Object.values(window.__sp.hol('auV')).some(v => v && v.art === 'abnahme' && v.vorgang === 'eV1')"), "nachträgliche Auftragsart: die vorhandene Abnahme wird zum Schritt, kein zweiter Einsatz", [e["id"] for e in AB])
        # ---------- Streichen und Umordnen im Dialog
        pg.goto(U.host + "/#/auftrag/" + aid); pg.wait_for_selector('[data-a="auftragBearb"]'); pg.locator('[data-a="auftragBearb"]').first.click(); pg.wait_for_selector("dialog[open] #sc-liste .sc-zeile")
        pg.locator('dialog[open] .sc-zeile[data-art="unterweisung"] [data-schritt]').click(); pg.get_by_role("dialog", name="Schritt löschen").get_by_role("button", name="Löschen", exact=True).click()
        pg.locator('dialog[open] .sc-zeile[data-art="doku"] [data-sc="auf"]').click()
        pg.locator("dialog[open] button[value=ok]").last.click(); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
        L.pruefe(pg.evaluate(SCHRITTE, aid) == "arbeiten doku ibn abnahme* uebergabe* abnahme*", "Schritt gestrichen und umgeordnet", pg.evaluate(SCHRITTE, aid))   # Teil F: der zweite Schritt ist eine weitere Sachverständigenabnahme
        L.pruefe(len([e for e in liste(pg, "einsatz") if e.get("auftrag") == aid and e["art"] == "unterweisung" and not e.get("geloescht")]) == 0, "der Einsatz des gestrichenen Schritts geht mit (30.12.2026)")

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
        pg.evaluate("id => { const au = window.__sp.hol(id); const k = Object.keys(au).filter(x => x.startsWith('sch_') && au[x].art === 'abnahme').sort((x, y) => au[y].pos - au[x].pos)[0]; const d = Object.keys(au).find(x => x.startsWith('sch_') && au[x].art === 'doku'); window.__sp.speichere('auftrag', id, { [k]: { ...au[k], weg: true }, [d]: { ...au[d], pos: 9 } }); }", aid)
        for seite in (pt, pg, pt, pg):
            seite.evaluate("async () => { const m = window.__sp; await m.abgleich(); }"); seite.wait_for_timeout(700)
        for seite, wer in ((pg, "Büro"), (pt, "Techniker")):
            L.pruefe(seite.evaluate(SCHRITTE, aid) == "arbeiten ibn abnahme* uebergabe* doku" and (seite.evaluate("id => window.__sp.hol(id).be_tom1?.text", aid) == "Kabel gezogen"),
                     "nach dem Abgleich (%s): Schritt gestrichen, Reihenfolge geändert, Berichtseintrag da" % wer, [seite.evaluate(SCHRITTE, aid), seite.evaluate("id => Object.keys(window.__sp.hol(id)).filter(k => k.startsWith('be_'))", aid)])

        # ================= Aufgabe 4: Ablaufleiste, Phasen öffnen in der Arbeit, Stände, Kundenübersicht
        pg.evaluate("""async () => { const m = window.__sp, A = 'a1', U = 'auR', S = (art, id, f) => m.speichere(art, id, f);
          S('kunde', 'k1', { name: 'Musterbau <b>GmbH</b>' });
          S('objekt', 'o1', { notiz: 'Schlüssel beim Pförtner', kontakte: [{ name: 'Herr Vorort', funktion: 'Hausmeister', telefon: '0511 123456', haupt: true }] });
          S('plan', 'plR', { objekt: 'o1', name: 'Grundriss EG', seiten: [] });
          S('auftrag', U, { anlage: A, anlagen: [A], nummer: '2026-0815', titel: 'Erweiterung Lagerhalle Nord', datum: '2026-12-01', status: 'Beauftragt', techniker: 'Tom Tech', positionen: [], verlauf: [] });
          const E = (id, art, titel, datum, x = {}) => S('einsatz', id, { anlage: A, auftrag: U, art, titel, datum, status: 'offen', techniker: 'Tom Tech', ...x });
          E('eR1', 'stoerung', 'Störung Ring 2', '2026-11-20', { status: 'abgeschlossen' }); E('eR2', 'errichtung', 'Kabelverlegung Halle', '2026-12-02'); E('eR3', 'errichtung', 'Melder setzen', '2026-12-05');
          E('eR4', 'instandsetzung', 'Tausch Netzteil', '2026-12-06'); E('eR5', 'abnahme', 'Abnahme', '2026-12-10'); E('eR6', 'sv', 'Wiederkehrende Prüfung', '2026-12-11');
          E('eR7', 'uebergabe', 'Übergabe', '2026-12-12'); E('eR8', 'unterweisung', 'Unterweisung', '2026-12-13');
          S('pruefung', 'pR1', { anlage: A, auftrag: U, art: 'Inbetriebnahme', jahr: 2026, tage: ['2026-12-07'], datum: '2026-12-07', status: 'laufend', techniker: ['Tom Tech'] });
          S('pruefung', 'pR2', { anlage: A, auftrag: U, art: 'Wartung', jahr: '2026', quartal: '4', datum: '2026-12-09', status: 'laufend', techniker: ['Tom Tech'] });
          S('pruefung', 'pR3', { anlage: A, auftrag: U, art: 'Meldertausch', jahr: 2026, tage: ['2026-12-08'], datum: '2026-12-08', status: 'laufend', techniker: ['Tom Tech'] });
          S('auftrag', 'auI', { anlage: A, anlagen: [A], nummer: 'I-2026-001', intern: true, titel: 'Wartung: Q4', datum: '2026-12-10', status: 'Beauftragt', positionen: [] });
          S('pruefung', 'pW', { anlage: A, auftrag: 'auI', art: 'Wartung', jahr: '2026', quartal: '4', datum: '2026-12-10', status: 'laufend', techniker: ['Ada Admin'] });
          S('auftrag', 'auN', { anlage: A, anlagen: [A], nummer: 'A-2026-300', titel: 'Noch nicht begonnen', datum: '2026-12-15', status: 'Beauftragt', techniker: 'Ada Admin', positionen: [] });
          S('auftrag', 'auX', { anlage: A, anlagen: [A], nummer: 'A-2026-400', titel: 'Vorgang fehlt', datum: '2026-12-16', status: 'Beauftragt', positionen: [], art: 'sonstiges', sch_a: { art: 'arbeiten', pos: 1 }, sch_b: { art: 'abnahme', pos: 2, vorgang: 'gibtsnicht' } });
        }""")
        pg.wait_for_timeout(400); pg.set_viewport_size({"width": 390, "height": 800})
        pg.goto(U.host + "/#/auftrag/auR"); pg.wait_for_selector("#au-ablauf", state="attached"); pg.wait_for_timeout(500)
        # Navigationsleiste links (20.12.2026, gewollte Änderung): statt der waagerechten Ablaufleiste eine Leiste mit einer Überschrift je Schritt; am Handy als Schublade
        namen = pg.locator("#au-ablauf a .al-name").evaluate_all("l => l.map(x => x.textContent)")
        L.pruefe(namen == ["Auftrag", "Arbeiten", "Störungseinsatz", "Errichtung (alt)", "Errichtung (alt) 2", "Instandsetzung", "Wartung", "Inbetriebnahme", "Meldertausch", "Dokumentation", "Begleitung Sachverständigenabnahme",
                           "Begleitung Sachverständigenabnahme 2", "Übergabe an den Betreiber", "Unterweisung", "Abschluss"], "Leiste: Auftrag, alle Schritte in fachlicher Reihenfolge, Abschluss", namen)
        L.pruefe(pg.locator("#au-ablauf details.mehr").count() == 0 and pg.locator("#au-reiter details.mehr a[data-reiter^='phase-']").count() == 0, "kein „Mehr“ in der Leiste")
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: Seite läuft nicht über", pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"))
        L.pruefe(pg.locator('#au-ablauf a[data-reiter="phase-eR1"]').get_attribute("data-stand") == "fertig" and pg.locator('#au-ablauf a[data-reiter="phase-pR1"]').get_attribute("data-stand") == "laeuft"
                 and pg.locator('#au-ablauf a[data-reiter="phase-eR5"]').get_attribute("data-stand") == "geplant", "Stände in der Leiste: fertig, läuft, geplant")
        IN_SICHT = "sel => { const n = document.querySelector('#au-ablauf'), a = document.querySelector(sel), r = a.getBoundingClientRect(), q = n.getBoundingClientRect(); return r.top >= q.top - 1 && r.bottom <= q.bottom + 1; }"
        pg.goto(U.host + "/#/auftrag/auR/phase-eR8"); warte(pg, "!!document.querySelector('#au-ablauf a.aktiv[data-reiter=\"phase-eR8\"]')"); pg.wait_for_timeout(400)
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(350)
        L.pruefe(pg.evaluate(IN_SICHT, "#au-ablauf [aria-current=page]"), "Schublade: der geöffnete Abschnitt (letzter Schritt) liegt im sichtbaren Bereich")
        sl = pg.evaluate("() => { const n = document.querySelector('#au-ablauf'); n.scrollTop = 120; return n.scrollTop; }")
        pg.evaluate("async () => { (await import('./js/kern.js')).UI.neuZeichnen(); }"); pg.wait_for_timeout(500)
        L.pruefe(sl > 0 and pg.evaluate("document.querySelector('#au-ablauf').scrollTop") == sl, "nach dem Neuzeichnen bleibt die Rollposition der Leiste", [sl, pg.evaluate("document.querySelector('#au-ablauf').scrollTop")])
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        pg.evaluate("document.querySelector('#au-ablauf a[data-reiter=\"phase-eR4\"]').click()"); warte(pg, "location.hash.includes('phase-eR4') && !!document.querySelector('#ph-abschnitte a.aktiv')")
        L.pruefe(pg.locator("#ph-abschnitte a.aktiv").text_content() == "Bericht", "Tipp auf einen Schritt öffnet ihn in der Arbeit (Bericht)", pg.locator("#ph-abschnitte a.aktiv").text_content())
        pg.goto(U.host + "/#/auftrag/auR/phase-eR4/ueberblick"); warte(pg, "(document.querySelector('#ph-abschnitte a.aktiv') || {}).textContent === 'Bericht'"); L.gut("altes Lesezeichen …/ueberblick zeigt den Bericht")
        L.pruefe("Überblick" not in pg.text_content("#ph-abschnitte") and "Angaben" not in pg.text_content("#ph-abschnitte"), "Instandsetzung ohne „Überblick“", pg.text_content("#ph-abschnitte"))
        # ---------- Kundenübersicht hinter dem Knopf „Kunde“
        kopf = pg.inner_text(".phasenkopf")
        L.pruefe("Werkweg" not in kopf and "0511" not in kopf, "ohne Tipp stehen weder Anschrift noch Telefonnummer im Kopf", kopf)
        pg.click(".phasenkopf details.mehr.punkte > summary"); kb = pg.locator("#ph-kunde").bounding_box()      # Handy seit 21.12.2026: unter „⋯“
        L.pruefe(kb and kb["height"] >= 44, "„Kunde“ im Kopf des Schritts unter „⋯“, mindestens 44 px hoch", kb)
        pg.click("#ph-kunde"); pg.wait_for_selector("#ph-kundenuebersicht")
        t = pg.inner_text("#ph-kundenuebersicht")
        L.pruefe(all(x in t for x in ("Musterbau <b>GmbH</b>", "1001", "Musterbau Halle", "Werkweg 5", "Herr Vorort", "Schlüssel beim Pförtner", "Pförtnerloge EG")), "Kundenübersicht: Kunde mit Nummer, Objekt, Anschrift, Ansprechpartner, Hinweis, Standort der Zentrale", t)
        L.pruefe(pg.locator('#ph-kundenuebersicht a[href="tel:0511123456"]').count() == 1 and pg.locator("#ph-kundenuebersicht .vo-kunde b").count() == 0, "Telefonnummer antippbar; Kundenname mit <b> erscheint als Text")
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        pg.goto(U.host + "/#/auftrag/auR/phase-eR4/maengel"); pg.wait_for_selector("#ph-inhalt"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("#ph-kunde").count() == 1, "der Knopf ist in jedem Abschnitt des Schritts da")
        pg.goto(U.host + "/#/auftrag/auR/phase-eR4/dokumente"); pg.wait_for_selector("#ph-plaene a")
        L.pruefe("vorgang=eR4" in pg.locator("#ph-plaene a").first.get_attribute("href"), "Abschnitt „Dokumente“ der Instandsetzung führt zum Plan mit den Ebenen der Phase", pg.locator("#ph-plaene a").first.get_attribute("href"))
        L.pruefe(pg.locator("#ph-kennzahlen").count() == 1 and pg.locator(".phasenkopf #ph-kennzahlen").count() == 1, "Zähler der Phase stehen in ihrer Kopfzeile")
        # ---------- interner Auftrag mit einer Wartung: Leiste mit der Wartung zuerst (20.12.2026)
        pg.goto(U.host + "/#/auftrag/auI/phase-pW"); pg.wait_for_selector("#ph-kunde", state="attached"); pg.wait_for_timeout(300)
        h1 = pg.inner_text("#haupt h1")
        L.pruefe(pg.locator("#au-ablauf .an-gruppe").first.get_attribute("data-gruppe") == "phase-pW" and h1.startswith("Wartung") and "Musterbau Halle" in h1, "interner Auftrag mit einer Wartung: Wartung zuerst in der Leiste, Titel = Vorgang und Objekt", h1)
        # ---------- Marke im Kopf und Starten
        pg.set_viewport_size({"width": 1300, "height": 900})
        pg.goto(U.host + "/#/auftrag/auN"); pg.wait_for_selector("#au-stand")
        L.pruefe(pg.inner_text("#au-stand") == "geplant", "Marke im Kopf: geplant", pg.inner_text("#au-stand"))
        pg.locator('#haupt [data-a="voWeiter"]').first.click(); warte(pg, "(document.querySelector('#au-stand') || {}).innerText === 'läuft'"); L.gut("nach „Zeit starten“: läuft")
        # ---------- Auftragsliste: Filter „Stand“ und „Techniker“
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector("#au-f-stand")
        opt = pg.locator("#au-f-stand option").all_inner_texts()
        L.pruefe(opt[1:] == ["geplant", "läuft", "pausiert", "fertig gemeldet", "abgeschlossen"] and pg.locator("#au-f-tech").count() == 1, "Auftragsliste: Filter „Stand“ mit den fünf Wörtern und Filter „Techniker“", opt)
        pg.select_option("#au-f-stand", "geplant"); pg.wait_for_timeout(400)
        t = pg.inner_text("table.k-auftrag")
        L.pruefe("A-2026-400" in t and "A-2026-300" not in t and "2026-0815" not in t, "Filter „geplant“ zeigt nur nicht begonnene Aufträge", t[:300])
        pg.select_option("#au-f-stand", ""); pg.select_option("#au-f-tech", "Tom Tech"); pg.wait_for_timeout(400)
        t = pg.inner_text("table.k-auftrag")
        L.pruefe("2026-0815" in t and "A-2026-300" not in t, "Filter „Techniker“", t[:300])
        L.pruefe("läuft" in pg.locator('table.k-auftrag tr:has(a[href="#/auftrag/auR"]) .au-ablaufstand').inner_text(), "Marke mit dem Ablaufstand in der Liste")
        pg.select_option("#au-f-tech", "")
        # ---------- Schritt mit gelöschtem Vorgang
        pg.goto(U.host + "/#/auftrag/auX"); pg.wait_for_selector("#au-ablauf")   # PC-Breite: Leiste sichtbar
        f = pg.locator('#au-ablauf a[data-stand="fehlt"]')
        L.pruefe(f.count() == 1 and "–" in f.inner_text() and "nicht verfügbar" in (f.get_attribute("title") or ""), "Schritt ohne erreichbaren Vorgang: „–“ und „nicht verfügbar“", f.count())
        f.click(); pg.wait_for_selector("#au-schritt"); L.pruefe("nicht verfügbar" in pg.inner_text("#au-schritt"), "…öffnet ohne Absturz mit Hinweis", pg.inner_text("#au-schritt"))
        L.pruefe(not pg.fehler and not pt.fehler, "keine Skriptfehler", pg.fehler + pt.fehler)
        b.close()
finally:
    U.ende()
L.ende()
