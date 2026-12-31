"""Browsertest 1.9.0 – Auftrag mit Phasen (Spec B1–B3): Reiter, Phasenreiter, Abschnitte, Umleitung alter Links.
Aufruf: python tests/browser_auftrag_phasen.py [teil]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, daten_auf, aufbauen, browser, hol, liste, speichere, warte, ok

L = Lauf("Auftrag mit Phasen 1.9.0")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
U = aufbauen(weitere=(
    {"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Neubau Halle", "datum": "2026-12-01", "status": "offen", "positionen": [{"pid": "p1", "artikel": "Rauchmelder", "anz": "10", "einheit": "Stk."}]}},
    {"id": "e91", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "titel": "Kabel", "datum": "2026-12-02", "status": "offen", "techniker": "Anna Admin"}},
    {"id": "e92", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "titel": "Melder", "datum": "2026-12-05", "status": "offen"}},
    {"id": "e93", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "unterweisung", "titel": "Betreiber", "datum": "2026-12-08", "status": "offen"}},
    {"id": "p91", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-09", "status": "laufend"}},
    {"id": "b91", "art": "buchung", "basis": 0, "felder": {"auftrag": "au9", "vorgang": "e91", "anlage": "a1", "typ": "stunde", "datum": "2026-12-02", "techniker": "Anna Admin", "std": 3.5, "nachweis": "offen"}},
    {"id": "e94", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "stoerung", "titel": "Alt", "datum": "2026-11-20", "status": "offen", "zeit": "4", "material": "2 Melder"}},
    {"id": "e95", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "auFehlt", "art": "stoerung", "titel": "fremder Auftrag", "datum": "2026-12-03", "status": "offen"}},
    {"id": "p96", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-06"], "datum": "2026-12-06", "status": "laufend", "techniker": ["Anna Admin"]}},
    {"id": "b92", "art": "buchung", "basis": 0, "felder": {"auftrag": "au9", "vorgang": "e92", "anlage": "a1", "typ": "stunde", "datum": "2026-12-05", "techniker": "Anna Admin", "std": 2, "nachweis": "offen"}},
    {"id": "m91", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "vorgang": "e92", "text": "Melder fehlt", "status": "offen"}},
    {"id": "t92", "art": "termin", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "vorgang": "e93", "art": "Unterweisung", "datum": "2099-01-15", "zeit": "09:00"}},
    {"id": "t91", "art": "termin", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "vorgang": "e92", "art": "Montage", "datum": "2026-12-05", "zeit": "08:00"}},
))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        if TEIL in ("alle", "reiter"):
            pg.goto(U.host + "/#/auftrag/au9"); pg.wait_for_selector("#au-reiter")
            daten_auf(pg); pg.wait_for_selector("#au-inhalt #au-anlagen")
            # Auftragskette Stufe 1 (19.12.2026, gewollte Änderung): Ablaufleiste (Auftrag · Schritte in fachlicher Reihenfolge · Abschluss) statt der Reiterliste;
            # Bericht, Zeiten, Material, Aufgaben stehen unter „Arbeiten“, Pläne und Termine unter „Auftrag“
            r = pg.locator("#au-ablauf a .al-name").all_inner_texts()
            L.pruefe(r == ["Auftrag", "Arbeiten", "Störungseinsatz", "Errichtung (alt)", "Errichtung (alt) 2", "Inbetriebnahme", "Dokumentation", "Unterweisung", "Abschluss"],
                     "Ablaufleiste in fachlicher Reihenfolge, gleiche Phasen mit laufender Nummer", r)
            L.pruefe(pg.locator("#au-reiter a").all_inner_texts() == ["Übersicht", "Notizen", "Anhänge", "Pläne", "Termine"] and pg.locator("#au-reiter a.aktiv").inner_text() == "Übersicht" and pg.locator("#au-inhalt #au-anlagen").count() == 1, "Übersicht ist Startreiter", pg.locator("#au-reiter a").all_inner_texts())
            pg.click('#au-reiter a[data-reiter="termine"]'); pg.wait_for_selector("#au-termine")
            L.pruefe("Errichtung (alt) 2" in pg.inner_text("#au-termine"), "Termine mit Phase", pg.inner_text("#au-termine"))
            pg.click('#au-ablauf a[data-reiter="phase-e92"]'); warte(pg, "(document.querySelector('.phasenkopf h2') || {}).innerText?.startsWith('Errichtung (alt) 2')")
            a = pg.locator("#ph-abschnitte a").evaluate_all("l => l.map(x => x.textContent.trim())")
            L.pruefe(a == ["Angaben", "Bericht", "Mängel", "Dokumente"], "Abschnitte der Montage (alt): Zeiten, Material, Aufgaben am Auftrag", a)
            L.pruefe("Melder" in pg.inner_text(".phasenkopf") and "A-9" not in pg.inner_text(".phasenkopf"), "Phasenkopf ohne Auftragsdaten", pg.inner_text(".phasenkopf"))
            pg.click('#ph-abschnitte a[data-abschnitt="bericht"]'); pg.wait_for_selector("#ph-inhalt #esf")
            L.pruefe(pg.locator("#ph-abschnitte a.aktiv").inner_text() == "Bericht" and pg.locator("#ph-inhalt .pfad").is_hidden(), "Bericht = bisheriges Einsatzformular, ohne eigenen Pfad")
            pg.click('#au-ablauf a[data-reiter="phase-e93"]'); warte(pg, "(document.querySelector('.phasenkopf h2') || {}).innerText?.startsWith('Unterweisung')")
            a = pg.locator("#ph-abschnitte a").evaluate_all("l => l.map(x => x.textContent.trim())")
            L.pruefe("Checkliste" in a and "Mängel" not in a, "Unterweisung: Checkliste, keine Mängel", a)
        if TEIL in ("alle", "uebersicht"):
            pg.goto(U.host + "/#/auftrag/au9/uebersicht"); daten_auf(pg)
            d = pg.inner_text("#au-daten")
            L.pruefe("Musterbau GmbH" in d and "Musterbau Halle" in d and "4711" in d and "01.12.2026" in d and "A-9" in pg.inner_text("h1") and "Neubau Halle" in pg.inner_text("h1"), "Übersicht: Kunde, Objekt, Anlage; Nummer und Titel im Seitentitel", d)
            L.pruefe(pg.locator("#au-daten dd", has_text="–").count() >= 2 and pg.locator("#au-daten input").count() == 0, "Übersicht nur lesen, leere Werte als „–“", d)
            k = pg.inner_text("#au-kennzahlen")
            L.pruefe("5,5" in k and "Mangel offen" in k, "Kennzahlen: Stunden über alle Phasen (3,5 + 2)", k)
            L.pruefe(pg.locator('#au-kennzahlen [data-k="maengel"] b').inner_text() == "1", "1 offener Mangel (Phase Montage 2)", k)
            ph = pg.inner_text("#au-phasen")
            L.pruefe("Unterweisung" in ph and "15.01.2099" in ph and "Errichtung (alt) 2" in ph, "Phasenliste mit nächstem Termin", ph)
            L.pruefe("15.01.2099" in pg.inner_text('#au-kennzahlen [data-k="termine"]') and pg.locator("#au-anlagen").count() == 1, "Kachel nennt den nächsten Termin, Anlagenkarte bleibt", pg.inner_text("#au-kennzahlen"))
            pg.click('#au-ablauf a[data-reiter="arbeiten"]'); pg.click('#au-reiter a[data-reiter="zeiten"]'); pg.wait_for_selector("#au-inhalt #au-stunden")
            L.pruefe("3,5" in pg.inner_text("#au-stunden"), "Auftrag › Zeiten: Stunden über alle Phasen", pg.inner_text("#au-stunden"))
            pg.click('#au-reiter a[data-reiter="material"]'); pg.wait_for_selector("#au-inhalt #au-material"); L.gut("Auftrag › Material")
            pg.goto(U.host + "/#/auftrag/au9/uebersicht"); pg.wait_for_selector("#au-phasen")
            # Auftragskette Stufe 1 (gewollte Änderung): „＋ Schritt“ ist ein Dialog; der Einsatz entsteht im Stand „geplant“, die Seite bleibt
            vorher = {x["id"] for x in liste(pg, "einsatz")}
            # Teil F (19.12.2026, gewollte Änderung): „＋“ steht am Ende der Ablaufleiste; SV-Begleitung und Abnahme sind ein Schritt
            pg.click('#au-ablauf [data-a="auVorgang"]'); pg.wait_for_selector("dialog[open] #vg-art")
            pg.select_option("dialog[open] #vg-art", "abnahme"); ok(pg)
            warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(400)
            neu = [x for x in liste(pg, "einsatz") if x["id"] not in vorher]
            L.pruefe(len(neu) == 1 and neu[0].get("auftrag") == "au9" and neu[0].get("art") == "abnahme" and neu[0].get("status") == "offen", "＋ Schritt: Einsatz am Auftrag im Stand „geplant“", neu)
            L.pruefe("Begleitung Sachverständigenabnahme" in pg.inner_text("#au-ablauf"), "neuer Schritt erscheint in der Ablaufleiste", pg.inner_text("#au-ablauf"))
        if TEIL in ("alle", "abschnitte"):
            B = U.host + "/#/auftrag/au9/phase-e91"
            pg.goto(B + "/ueberblick"); pg.wait_for_selector("#ph-kennzahlen")
            L.pruefe("3,5" in pg.inner_text("#ph-kennzahlen"), "Überblick der Phase: Stunden nur dieser Phase", pg.inner_text("#ph-kennzahlen"))
            pg.goto(B + "/zeiten"); pg.wait_for_selector("#au-inhalt #au-stunden")
            t = pg.inner_text("#au-inhalt #au-stunden")
            L.pruefe("3,5" in t and "2,0" not in t and "2 h" not in t, "Zeiten: nur Buchungen dieser Phase", t)
            pg.click('#au-inhalt [data-a="buStunde"]'); pg.wait_for_selector("dialog[open] #bs-std")
            pg.fill("dialog[open] #bs-datum", "2026-12-03"); pg.fill("dialog[open] #bs-std", "1,5"); ok(pg)
            warte(pg, "document.querySelector('#au-inhalt #au-stunden') && document.querySelector('#au-inhalt #au-stunden').innerText.includes('03.12.2026')")
            nb = [x for x in liste(pg, "buchung") if x.get("datum") == "2026-12-03"]
            L.pruefe(len(nb) == 1 and nb[0].get("vorgang") == "e91" and nb[0].get("auftrag") == "au9", "Stunden aus der Phase tragen die Phase", nb)
            pg.goto(B + "/material"); pg.wait_for_selector("#au-inhalt #au-material")
            L.pruefe(pg.locator("#au-inhalt #au-aufmass").count() == 1, "Material mit Aufmaß der Phase")
            # 29.12.2026 (gewollte Änderung): Notizen „Intern“ nie im Protokoll, Bemerkungen nur mit Haken
            pg.goto(B + "/notizen"); pg.wait_for_selector("#au-notizen")
            pg.fill("#au-notizen .nz-text", "Schlüssel beim Hausmeister"); pg.click('#au-notizen [data-a="nzNeu"]'); warte(pg, "document.querySelector('#au-notizen .nz-listen').innerText.includes('Hausmeister')")
            pg.check("#au-notizen [name=nz-art][value=bem]")
            pg.fill("#au-notizen .nz-text", "Kabelweg geändert"); pg.click('#au-notizen [data-a="nzNeu"]'); pg.check("#au-notizen li:has-text('Kabelweg') [data-c=\"nzProt\"]")
            pg.goto(B + "/maengel"); pg.wait_for_selector("#ph-maengel")
            pg.click('[data-a="phMangel"]'); pg.wait_for_selector("dialog[open] #f-text"); pg.fill("dialog[open] #f-text", "Brandschott offen"); ok(pg)
            warte(pg, "document.querySelector('#ph-maengel') && document.querySelector('#ph-maengel').innerText.includes('Brandschott')")
            mm = [m for m in liste(pg, "mangel") if m.get("text") == "Brandschott offen"]
            L.pruefe(len(mm) == 1 and mm[0].get("vorgang") == "e91" and mm[0].get("anlage") == "a1", "Mangel der Phase mit Bezug vorgang", mm)
            html = pg.evaluate("async () => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.einsatzHtml(s.hol('e91')); }")
            L.pruefe("Kabelweg geändert" in html and "Hausmeister" not in html and "Brandschott offen" in html, "Protokoll: Bemerkungen und Mängel der Phase, keine Notizen", None)
            pg.goto(B + "/dokumente"); pg.wait_for_selector("#ph-dokliste ul, #ph-dokliste .leer")
            pg.click('#ph-dokumente [data-a="ahNeu"]'); pg.set_input_files("dialog[open] #ah-wahl", files=[{"name": "Foto-Schott.png", "mimeType": "image/png", "buffer": open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten", "plan_bild.png"), "rb").read()}]); ok(pg)
            warte(pg, "document.querySelector('#ph-dokliste') && document.querySelector('#ph-dokliste').innerText.includes('Foto-Schott.png')", 15000)
            L.pruefe(True, "Dokument hochgeladen und in der Phase gelistet")
            pg.goto(U.host + "/#/auftrag/au9/phase-e94/bericht"); pg.wait_for_selector("#ph-inhalt #esf")
            L.pruefe(pg.locator("#es-zeit").count() == 0 and pg.locator("#es-material").count() == 0 and pg.locator("#es-neueMaengel").count() == 0, "Bericht ohne Arbeitszeit, Material, Neue Mängel")
            L.pruefe("Arbeitszeit (h) – bisherige Angabe: 4" in pg.inner_text("#es-bisher") and "2 Melder" in pg.inner_text("#es-bisher"), "Altwerte als bisherige Angabe", pg.inner_text("#es-bisher"))
            html = pg.evaluate("async () => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m.einsatzHtml(s.hol('e94')); }")
            L.pruefe("Material (bisherige Angabe)" in html and "Arbeitszeit (bisherige Angabe)" in html, "Altwerte im Protokoll als bisherige Angabe", None)
            n = pg.evaluate("async () => { const m = await import('./js/auftragsbuch.js'); return m.nachweiseAusBericht('au9', { anlage: 'a1', tage: [], nr: 'e91' }); }")
            L.pruefe(n == 2 and hol(pg, "b91")["nachweis"] == "nachgewiesen" and hol(pg, "b92")["nachweis"] == "offen", "Abschluss weist nur Buchungen dieser Phase nach", [n, hol(pg, "b92")])
            speichere(pg, "einsatz", "e91", {"status": "abgeschlossen"})
            pg.goto(B + "/bemerkungen"); pg.wait_for_selector("#au-notizen")
            L.pruefe(pg.locator("#au-notizen [name=nz-art][value=bem]").is_disabled(), "abgeschlossene Phase: Bemerkungen nur lesen")
            pg.goto(B + "/zeiten"); warte(pg, "location.hash.endsWith('/zeiten/e91')"); pg.wait_for_selector("#au-inhalt #au-stunden")
            L.gut("Zeiten der Phase → Auftrag › Zeiten, gefiltert auf die Phase (16.12.2026, 1.0b)")
        if TEIL in ("alle", "aufgaben"):
            pg.goto(U.host + "/#/auftrag/au9/phase-e92/aufgaben"); pg.wait_for_selector("#ph-aufgaben")
            pg.click('[data-a="agNeu"]'); pg.wait_for_selector("dialog[open] #ag-titel")
            pg.fill("dialog[open] #ag-titel", "Melder MG 3 setzen"); pg.fill("dialog[open] #ag-frist", "2026-12-01"); pg.fill("dialog[open] #ag-benoetigt", "Hubsteiger")
            pg.select_option("dialog[open] #ag-termin", "t91"); pg.select_option("dialog[open] .ag-pos", "p1"); pg.fill("dialog[open] .ag-menge", "4"); ok(pg)
            warte(pg, "document.querySelector('#ag-liste') && document.querySelector('#ag-liste').innerText.includes('Melder MG 3')")
            ag = [x for x in liste(pg, "aufgabe") if x.get("titel") == "Melder MG 3 setzen"]
            L.pruefe(len(ag) == 1 and ag[0]["vorgang"] == "e92" and ag[0]["auftrag"] == "au9" and ag[0]["termin"] == "t91" and ag[0]["material"] == [{"pos": "p1", "menge": 4}] and ag[0]["anlage"] == "a1", "Aufgabe der Phase mit Frist, Termin, Material", ag)
            z = pg.locator('#ag-liste .sl-zeile', has_text="Melder MG 3"); z.locator(".sl-kopf").click()   # 30.12.2026: Zeile statt Tabelle, Termin in den Einzelheiten
            L.pruefe("überfällig" in z.inner_text() and "Rauchmelder: 4" in z.inner_text() and "05.12.2026" in z.inner_text(), "Liste: überfällig, Material, Termin", z.inner_text())
            pg.goto(U.host + "/#/auftrag/au9/phase-e92/ueberblick"); pg.wait_for_selector("#ph-naechstes")
            L.pruefe("Melder MG 3" in pg.inner_text("#ph-naechstes") and pg.locator('#ph-kennzahlen [data-k="ueberfaellig"] b').inner_text() == "1", "Überblick: offene und überfällige Aufgabe", pg.inner_text("#ph-kennzahlen"))
            pg.goto(U.host + "/#/auftrag/au9/aufgaben"); pg.wait_for_selector("#au-inhalt #ag-liste")
            L.pruefe("Errichtung (alt) · Melder" in pg.inner_text("#au-inhalt #ag-liste"), "Auftrag › Aufgaben: Aufgabe mit Phase", pg.inner_text("#au-inhalt #ag-liste"))
            pg.goto(U.host + "/#/auftrag/au9/phase-e92/aufgaben"); pg.wait_for_selector("#ag-liste")
            pg.check('#ag-liste input[data-c="agErledigt"]'); warte(pg, "true"); pg.wait_for_timeout(300)
            ag = [x for x in liste(pg, "aufgabe") if x.get("titel") == "Melder MG 3 setzen"][0]
            L.pruefe(ag["erledigt"] is True and ag.get("erledigtVon") and ag.get("erledigtAm"), "abhaken setzt erledigt, von, am", ag)
            # Abschlussprüfung I6: mit Auftrag keine neuen To-dos (Aufgaben); vorhandene To-dos bleiben sichtbar
            pg.goto(U.host + "/#/auftrag/au9/phase-p96/notizen"); pg.wait_for_selector("#au-notizen")
            L.pruefe(pg.locator('#au-notizen [name=nz-art][value="todo"]').count() == 0, "IBN mit Auftrag: Notizart To-do nicht mehr angeboten")
            speichere(pg, "einsatz", "e92", {"no_alt1": {"id": "alt1", "art": "todo", "text": "Spätes To-do von 1.8", "ts": "2026-12-10 10:00:00"}})
            pg.goto(U.host + "/#/auftrag/au9/phase-e92/bemerkungen"); pg.wait_for_selector("#au-notizen")
            L.pruefe("Spätes To-do von 1.8" in pg.inner_text("#au-notizen") and "To-do erledigt" in pg.inner_text("#au-notizen"), "To-do eines alten Geräts unter Bemerkungen sichtbar", pg.inner_text("#au-notizen"))
            # Abschlussprüfung I5: gelöschte Phase – Aufgaben bleiben ohne Phase bearbeitbar
            speichere(pg, "einsatz", "e97", {"anlage": "a1", "auftrag": "au9", "art": "instandsetzung", "titel": "wird gelöscht", "datum": "2026-12-04", "status": "offen"})
            speichere(pg, "aufgabe", "ag97", {"auftrag": "au9", "vorgang": "e97", "anlage": "a1", "titel": "Aufgabe der gelöschten Phase", "erledigt": False})
            pg.goto(U.host + "/#/auftrag/au9/phase-e97/bericht"); pg.wait_for_selector('.phasenkopf [data-a="scWeg"]', state="attached")
            pg.click(".phasenkopf details.mehr.punkte > summary"); pg.click('.phasenkopf [data-a="scWeg"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "true"); pg.wait_for_timeout(400)
            L.pruefe(hol(pg, "ag97").get("vorgang") == "", "Phase gelöscht: Aufgabe ohne Phase", hol(pg, "ag97"))
            pg.goto(U.host + "/#/kalender"); pg.wait_for_timeout(800)
            L.pruefe("Melder MG 3" not in pg.inner_text("#haupt"), "Aufgaben nicht im Kalender")
        if TEIL in ("alle", "umleitung"):
            pg.goto(U.host + "/#/einsatz/e91"); warte(pg, "location.hash === '#/auftrag/au9/phase-e91/bericht'")
            L.pruefe(pg.evaluate("location.hash") == "#/auftrag/au9/phase-e91/bericht", "alter Einsatzlink → Phasenreiter, Abschnitt Bericht", pg.evaluate("location.hash"))
            pg.goto(U.host + "/#/pruefung/p91"); pg.wait_for_selector("#pinhalt")
            L.pruefe(pg.evaluate("location.hash").startswith("#/auftrag/-/phase-p91"), "Wartung ohne Auftrag: Rahmen „Vorgang ohne Auftrag“ (16.12.2026, 1.0b)", pg.evaluate("location.hash"))
            speichere(pg, "pruefung", "p91", {"auftrag": "au9"})
            pg.goto(U.host + "/#/pruefung/p91/maengel"); warte(pg, "location.hash.startsWith('#/auftrag/')")
            pg.wait_for_selector("#ph-inhalt #pinhalt")
            L.pruefe(pg.evaluate("location.hash") == "#/auftrag/au9/phase-p91/maengel" and pg.locator("#ph-abschnitte a.aktiv").inner_text() == "Mängel", "Wartung mit Auftrag: Schrittlink → Phasenreiter, Abschnitt Mängel", pg.evaluate("location.hash"))
            pg.click('#ph-abschnitte a[data-abschnitt="schritte"]'); pg.wait_for_selector("#pp-abschnitt")
            pg.select_option("#pp-abschnitt", index=1); warte(pg, "location.hash.startsWith('#/auftrag/au9/phase-p91/') && !location.hash.endsWith('/schritte')")
            pg.wait_for_selector("#ph-abschnitte a.aktiv")
            L.pruefe(pg.evaluate("location.hash").startswith("#/auftrag/au9/phase-p91/") and pg.locator("#ph-abschnitte a.aktiv").inner_text().startswith("Prüfschritte"), "Schritt der Prüfung bleibt im Auftrag (Wahl oben ohne Mängel/Abschluss)", pg.evaluate("location.hash"))
            pg.click('#ph-abschnitte a[data-abschnitt="abschluss"]'); warte(pg, "location.hash === '#/auftrag/au9/phase-p91/abschluss'")
            pg.goto(U.host + "/#/einsatz/e95"); pg.wait_for_selector("#esf")
            L.pruefe(pg.evaluate("location.hash").startswith("#/auftrag/-/phase-e95"),   # 16.12.2026 (1.0b): Rahmen „Vorgang ohne Auftrag“
                     "Einsatz, dessen Auftrag hier fehlt (beschränkte Sicht): bisherige Seite statt „Auftrag nicht gefunden“", pg.evaluate("location.hash"))
            pg.set_viewport_size({"width": 390, "height": 800}); pg.goto(U.host + "/#/auftrag/au9"); pg.wait_for_selector("#an-handy")
            bb = pg.locator("#an-handy").bounding_box(); ib = pg.locator("#au-inhalt").bounding_box()
            # Navigationsleiste links (20.12.2026, gewollte Änderung): am Handy eine Zeile mit ☰ über dem Inhalt, die Leiste als Schublade
            L.pruefe(bb["y"] < ib["y"] and bb["height"] < 70 and not pg.locator("#au-ablauf").is_visible(), "Handy: Zeile mit ☰ über dem Inhalt, Leiste zu", [bb, ib])
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
