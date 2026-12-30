"""Browsertest – Bedienbarkeit Teil F (19.12.2026): Schritt anlegen in der Ablaufleiste, Stand im Auftrag weiterschalten, Stunden aus Zeiten vor Ort,
Sachverständigenabnahme als ein Schritt, keine Errichtung mehr, Inbetriebnahme mit Vorbelegung, Checkliste ohne Vorbelegung und nur einmal,
Reiterfolge, kurze Hinweise im Bericht, Reihenfolge der Auslösung als Liste unter der Melder-Matrix.
Aufruf: python3 tests/browser_teil_f.py"""
import sys, os, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, daten_auf, aufbauen, browser, hol, liste, warte, ok, ruhe, ibn_zu, vorgang_offen
from sicherheit_test import req

L = Lauf("Bedienbarkeit Teil F")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"firmware": "3.12", "techniker": "Tom Tech"}, weitere=(
    E("auF", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-700", "titel": "Erweiterung Lager", "datum": "2026-12-01", "status": "Beauftragt", "techniker": "Tom Tech", "positionen": [],
                         "vo_a": {"datum": "2026-12-14", "von": "08:00", "bis": "12:10", "techniker": "Tom Tech"}, "vo_b": {"datum": "2026-12-14", "von": "13:00", "bis": "16:05", "techniker": "Tom Tech"},
                         "vo_c": {"datum": "2026-12-15", "von": "08:00", "bis": "10:00", "techniker": "Tom Tech"}}),
    E("eF1", "einsatz", {"anlage": "a1", "auftrag": "auF", "art": "unterweisung", "titel": "Unterweisung", "datum": "2026-12-12", "status": "offen", "techniker": "Tom Tech"}),
    E("eF2", "einsatz", {"anlage": "a1", "auftrag": "auF", "art": "sv", "titel": "Wiederkehrende Prüfung", "datum": "2026-12-11", "status": "abgeschlossen", "techniker": "Tom Tech"}),
    E("pAlt", "pruefung", {"anlage": "a1", "art": "Inbetriebnahme", "status": "abgeschlossen", "datum": "2025-06-01", "jahr": 2025, "tage": ["2025-06-01"], "techniker": ["Tom Tech"],
                           "ibk": {"k01": "Neuanlage", "k03": "12.03.2024, Bauamt Hannover", "k06": "1 Vollschutz", "k07": "Hekatron Integral, SN 4711", "k11": "Feuerwehr Hannover"}}),
))
TEXTE = "els => els.map(e => e.textContent.trim())"

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
        tk = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, tk)

        # ---------- F2: „＋“ als letzter Eintrag der Ablaufleiste; Sachverständigenabnahme als ein Schritt
        pg.goto(U.host + "/#/auftrag/auF"); pg.wait_for_selector("#au-ablauf"); ruhe(pg)
        neu = pg.locator("#au-ablauf #al-neu")
        L.pruefe(neu.count() == 1 and neu.get_attribute("aria-label") == "Schritt anlegen" and pg.evaluate("() => { const n = document.querySelector('#au-ablauf'); return n.lastElementChild.id === 'al-neu'; }"),
                 "Leiste endet mit „＋ Schritt anlegen“")
        L.pruefe(pg.locator('#haupt [data-a="auVorgang"]').count() == 1, "Schritt anlegen gibt es an genau einer Stelle", pg.locator('#haupt [data-a="auVorgang"]').count())
        sv = pg.locator('#au-ablauf a[data-art="sv"]')
        L.pruefe(sv.count() == 1 and "Begleitung Sachverständigenabnahme" in (sv.get_attribute("aria-label") or ""), "früherer SV-Einsatz steht als „Begleitung Sachverständigenabnahme“ in der Kette", sv.get_attribute("aria-label") if sv.count() else None)
        neu.click(); pg.wait_for_selector("dialog[open] #vg-art")
        opt = pg.eval_on_selector_all("dialog[open] #vg-art option", "els => els.map(e => [e.value, e.textContent.trim()])")
        L.pruefe(["abnahme", "Begleitung Sachverständigenabnahme"] in opt and not [o for o in opt if o[0] == "sv"] and not [o for o in opt if "Errichtung" in o[1]], "Dialog: ein Schritt „Begleitung Sachverständigenabnahme“, keine SV-Begleitung, keine Errichtung", opt)
        pg.select_option("dialog[open] #vg-art", "abnahme"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_selector('#au-ablauf a[data-art="abnahme"]')
        L.pruefe([e for e in liste(pg, "einsatz") if e.get("auftrag") == "auF" and e["art"] == "abnahme" and e.get("titel") == "Begleitung Sachverständigenabnahme"], "der neue Schritt legt den Einsatz „Begleitung Sachverständigenabnahme“ an")
        bx = pg.locator("#al-neu").bounding_box()
        L.pruefe(bx and bx["height"] >= 36 and bx["width"] >= 36, "„＋“ ist groß genug zum Tippen", bx)

        # ---------- F10: Stand direkt im Auftrag weiterschalten
        daten_auf(pg); pg.wait_for_selector('#au-status select[data-c="auStatus"]')
        L.pruefe(pg.input_value('#au-status select[data-c="auStatus"]') == "Beauftragt", "Übersicht: Auswahl „Status“ zeigt den Stand")
        L.pruefe("Material vorhanden" in pg.inner_text('#au-status [data-a="auStatusWeiter"]'), "Knopf nennt den nächsten Stand", pg.inner_text('#au-status [data-a="auStatusWeiter"]'))
        pg.click('#au-status [data-a="auStatusWeiter"]'); warte(pg, "document.querySelector('#au-status select')?.value === 'Material vorhanden'")
        a = hol(pg, "auF")
        L.pruefe(a["status"] == "Material vorhanden" and a.get("verlauf", [])[-1].get("stand") == "Material vorhanden" and a["verlauf"][-1].get("von") == "Ada Admin", "„→ nächster Stand“ speichert sofort, mit Verlauf", a.get("verlauf"))
        pg.select_option('#au-status select[data-c="auStatus"]', "Auftrag begonnen"); warte(pg, "document.querySelector('#au-status select')?.value === 'Auftrag begonnen'")
        L.pruefe(hol(pg, "auF")["status"] == "Auftrag begonnen" and len(hol(pg, "auF")["verlauf"]) == len(a["verlauf"]) + 1, "Auswahl speichert ebenfalls sofort")
        L.pruefe(pg.locator("#au-daten dt", has_text="Fahrzone").count() == 1, "Übersicht nennt die Fahrzone nur einmal", pg.locator("#au-daten dt", has_text="Fahrzone").count())
        zeilen = pg.locator("#au-phasen tbody tr").count()
        L.pruefe(re.search(r"Schritte\s*%d\b" % zeilen, pg.inner_text("#au-phasen h3")), "Karte „Schritte“ zählt ihre Zeilen", (pg.inner_text("#au-phasen h3"), zeilen))
        karte = pg.eval_on_selector_all("#au-phasen tbody a[data-vg]", TEXTE); leiste = pg.eval_on_selector_all('#au-ablauf a[data-reiter^="phase-"] .al-name', TEXTE)
        L.pruefe(len(karte) == 3 and karte == leiste and "Unterweisung Unterweisung" not in pg.inner_text("#au-phasen"), "Schritte in der Reihenfolge der Ablaufleiste, Titel nicht doppelt", (karte, leiste))

        # ---------- F1: aus Zeiten vor Ort Stunden erstellen (halbe Stunden)
        pg.goto(U.host + "/#/auftrag/auF/zeiten"); pg.wait_for_selector("#vo-zeiten-karte"); ruhe(pg)
        kn = pg.locator('#vo-zeiten-karte [data-a="voStundenAus"]')
        L.pruefe(kn.count() == 1 and "2" in kn.inner_text(), "Zeiten vor Ort: Knopf „Stunden übernehmen“ nennt die Zahl der Tage ohne Stunden", kn.inner_text() if kn.count() else None)
        kn.click(); pg.wait_for_selector("dialog[open] #vs-liste")
        W = pg.eval_on_selector_all("dialog[open] #vs-liste tr[data-zeile]", "els => els.map(e => [e.dataset.datum, e.querySelector('input[data-std]').value, e.querySelector('input[data-an]').checked, e.textContent.includes('Tom Tech')])")
        L.pruefe(W == [["2026-12-14", "7,5", True, True], ["2026-12-15", "2", True, True]], "Dialog: je Tag und Techniker eine Zeile, Vorschlag auf halbe Stunden gerundet (7:15 → 7,5)", W)
        pg.fill('dialog[open] tr[data-datum="2026-12-15"] input[data-std]', "2,5"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        BU = sorted([(x["datum"], x["std"], x.get("techniker"), x.get("nachweis")) for x in liste(pg, "buchung") if x.get("auftrag") == "auF" and x.get("typ") == "stunde"])
        L.pruefe(BU == [("2026-12-14", 7.5, "Tom Tech", "offen"), ("2026-12-15", 2.5, "Tom Tech", "offen")], "Stundenbuchungen entstehen je Tag – der Vorschlag ließ sich ändern", BU)
        L.pruefe(pg.locator('#vo-zeiten-karte [data-a="voStundenAus"]').count() == 0, "danach ist nichts mehr zu übernehmen")

        # ---------- Vorgabe 19.12.2026 (22:08): Klick auf einen Block öffnet den Auftrag – nicht den Dialog „Auftrag bearbeiten“
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector('tr[data-auftrag="auF"]'); ruhe(pg)
        pg.locator('tr[data-auftrag="auF"] td').nth(3).click(); warte(pg, "location.hash === '#/auftrag/auF'")
        L.pruefe(pg.locator("dialog[open]").count() == 0, "Vorgänge › Aufträge: Klick in die Zeile öffnet den Auftrag, kein Bearbeiten-Fenster")
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector('tr[data-auftrag="auF"]'); ruhe(pg)
        pg.locator('tr[data-auftrag="auF"]').focus(); pg.keyboard.press("Enter"); warte(pg, "location.hash === '#/auftrag/auF'"); L.gut("Tab auf die Zeile + Enter öffnet den Auftrag ebenso")
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector('tr[data-auftrag="auF"]'); ruhe(pg)
        pg.click('tr[data-auftrag="auF"] .za-mehr summary'); pg.click('tr[data-auftrag="auF"] [data-a="auftragBearb"]'); pg.wait_for_selector("dialog[open] #f-auart")
        L.pruefe(pg.evaluate("location.hash") == "#/vorgaenge/auftraege", "der Knopf „Bearbeiten“ öffnet weiter den Dialog"); pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        pg.goto(U.host + "/#/anlage/a1/notizen"); pg.wait_for_selector("table.k-auftrag tbody tr"); ruhe(pg)
        pg.locator("table.k-auftrag tbody tr", has_text="A-2026-700").locator("td").nth(2).click(); warte(pg, "location.hash === '#/auftrag/auF'")
        L.pruefe(pg.locator("dialog[open]").count() == 0, "Anlage › Aufträge: Klick in die Zeile öffnet den Auftrag")
        pg.set_viewport_size({"width": 390, "height": 844}); pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector('tr[data-auftrag="auF"]'); ruhe(pg)
        bx = pg.locator('tr[data-auftrag="auF"]').bounding_box(); pg.mouse.click(bx["x"] + bx["width"] - 12, bx["y"] + bx["height"] - 8); warte(pg, "location.hash === '#/auftrag/auF'")
        L.pruefe(pg.locator("dialog[open]").count() == 0, "am Handy: Tippen auf die Karte des Auftrags öffnet den Auftrag"); pg.set_viewport_size({"width": 1300, "height": 950})

        # ---------- Vorgabe 19.12.2026 (22:20): bei Aufträgen so viel wie möglich selbst ausfüllen
        pg.goto(U.host + "/#/anlage/a1/notizen"); pg.wait_for_selector('[data-a="auftragNeu"]'); ruhe(pg)
        pg.click('[data-a="auftragNeu"]'); pg.wait_for_selector("dialog[open] #f-auart")
        L.pruefe(pg.input_value("dialog[open] #f-techniker") == "Tom Tech", "Auftrag anlegen: der zuständige Techniker der Anlage steht schon da", pg.input_value("dialog[open] #f-techniker"))
        pg.select_option("dialog[open] #f-auart", "erweiterung")
        L.pruefe(pg.input_value("dialog[open] #f-titel") == "Erweiterung Musterbau Halle", "Titel aus Auftragsart und Objekt vorgeschlagen", pg.input_value("dialog[open] #f-titel"))
        pg.select_option("dialog[open] #f-auart", "stoerung")
        L.pruefe(pg.input_value("dialog[open] #f-titel") == "Störung Musterbau Halle" and pg.locator('dialog[open] [data-augrund="Störungsbeseitigung"]').is_checked(), "Vorschlag folgt der Auftragsart; Störung hakt „Störungsbeseitigung“ an", pg.input_value("dialog[open] #f-titel"))
        pg.fill("dialog[open] #f-titel", "Melder Lager Nord"); pg.select_option("dialog[open] #f-auart", "erweiterung")
        L.pruefe(pg.input_value("dialog[open] #f-titel") == "Melder Lager Nord", "ein selbst geschriebener Titel bleibt")
        pg.fill("dialog[open] #f-nummer", "A-2026-701"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        neuAu = [x for x in liste(pg, "auftrag") if x.get("nummer") == "A-2026-701"][0]
        L.pruefe(neuAu.get("techniker") == "Tom Tech" and neuAu.get("art") == "erweiterung", "der neue Auftrag trägt Techniker und Auftragsart", (neuAu.get("techniker"), neuAu.get("art")))
        # 20.12.2026: geführtes Anlegen im Reiter Aufträge – Anlage zuerst, alles an der Anlage Hängende zieht nach
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector('[data-a="auftragNeuGlobal"]'); ruhe(pg)
        pg.click('[data-a="auftragNeuGlobal"]'); pg.wait_for_selector("dialog[open] #au-anlage", state="attached")
        st = pg.evaluate("() => [...document.querySelectorAll('dialog[open] h3.au-stufe')].map(h => h.textContent.trim().slice(1).trim())")
        L.pruefe(st[:2] == ["Anlage und Auftragsart", "Auftrag"] and pg.input_value("dialog[open] #f-techniker") == "", "Aufträge › ＋ Auftrag: zuerst Anlage und Auftragsart, Techniker noch leer", st)
        pg.select_option("dialog[open] #f-auart", "erweiterung")
        pg.evaluate("async () => { const S = await import('./js/suchwahl.js'); S.setze(document.querySelector('dialog[open] #au-anlage').closest('.suchwahl'), 'a1'); }"); pg.wait_for_timeout(200)
        L.pruefe(pg.input_value("dialog[open] #f-techniker") == "Tom Tech" and pg.input_value("dialog[open] #f-titel") == "Erweiterung Musterbau Halle", "nach der Anlage: Techniker und Titel mit Objekt nachgezogen", [pg.input_value("dialog[open] #f-techniker"), pg.input_value("dialog[open] #f-titel")])
        L.pruefe(pg.get_attribute("dialog[open] #f-zone", "placeholder").startswith("aus Objekt") and pg.locator("dialog[open] #f-rechnung option").count() >= 1, "Fahrzone und Rechnungsadressen aus der gewählten Anlage", pg.get_attribute("dialog[open] #f-zone", "placeholder"))
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        # Inbetriebnahme in diesem Auftrag (Erweiterung): „Art der Arbeit“ kommt aus der Auftragsart
        pg.evaluate("async id => { const m = await import('./js/ibn.js'); m.ibnStarten('a1', { auftrag: id }); }", neuAu["id"]); pg.wait_for_selector("dialog[open] #ib-zentrale"); ok(pg)
        warte(pg, "location.hash.includes('/phase-')"); ruhe(pg); pe = pg.evaluate("location.hash.split('phase-')[1].split('/')[0]")
        ie = hol(pg, pe)
        L.pruefe(ie.get("ibk", {}).get("k01") == "Erweiterung" and ie.get("ibkAus", {}).get("k01") == "auftrag" and ie["ibk"].get("k07") == "Hekatron Integral, SN 4711", "Inbetriebnahme einer Erweiterung: „Art der Arbeit“ und die Angaben zur Anlage sind vorausgefüllt", ie.get("ibk"))
        pg.evaluate("async id => { (await import('./js/speicher.js')).speichere('pruefung', id, { status: 'abgebrochen' }); }", pe); ruhe(pg)
        # Termin aus einem Schritt: Zweck und Anlage vorbelegt
        tw = pg.evaluate("async () => { const m = await import('./js/terminfenster.js'); m.terminDialog(null, { auftrag: 'auF', vorgang: 'eF1' }); await new Promise(r => setTimeout(r, 400)); const d = document.querySelector('dialog[open]'); return [d.querySelector('#te-0-art').value, d.querySelector('.tf-anlagen input:checked').value, d.querySelector('#te-techniker').value]; }")
        L.pruefe(tw == ["Unterweisung", "a1", "Tom Tech"], "Termin aus dem Schritt Unterweisung: Zweck, Anlage und Techniker stehen schon da", tw)
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        # Einsatz anlegen: Titel folgt der Art
        pg.goto(U.host + "/#/anlage/a1/einsaetze"); pg.wait_for_selector('#an-vorgang'); pg.click('#an-vorgang > summary'); pg.click('#an-vorgang [data-art="instandsetzung"]'); pg.wait_for_selector("dialog[open] #f-art")
        t1 = pg.input_value("dialog[open] #f-titel"); pg.select_option("dialog[open] #f-art", "unterweisung"); t2 = pg.input_value("dialog[open] #f-titel")
        L.pruefe(t1 == "Instandsetzung" and t2 == "Unterweisung", "Neuer Einsatz: der Titel ist mit dem Namen der Art vorbelegt und folgt ihr", (t1, t2))
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        # Neues Objekt zu einem Kunden: Anschrift und Fahrzone des Kunden
        ow = pg.evaluate("async () => { const m = await import('./js/app.js'); m.objektDialog({ kunde: 'k1' }); await new Promise(r => setTimeout(r, 400)); const d = document.querySelector('dialog[open]'), w = k => d.querySelector('#nd-' + k)?.value; return [w('strasse'), w('plz'), w('ort'), w('zone')]; }")
        L.pruefe(ow == ["Hauptstr. 1", "30159", "Hannover", "2"], "Neues Objekt: Anschrift und Fahrzone des Kunden stehen schon da", ow)
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        aw = pg.evaluate("async () => { const m = await import('./js/app.js'); m.anlageDialog({ objekt: 'o1', kunde: 'k1' }); await new Promise(r => setTimeout(r, 400)); const d = document.querySelector('dialog[open]'), b = d.querySelector('#nd-bez'), t = d.querySelector('#nd-typ'); const v1 = b.value; t.value = 'EMA'; t.dispatchEvent(new Event('change', { bubbles: true })); return [v1, b.value]; }")
        L.pruefe(aw[0] == "Brandmeldeanlage" and aw[1] and aw[1] != aw[0], "Neue Anlage: die Bezeichnung ist mit dem Anlagentyp vorbelegt und folgt ihm", aw)
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")

        # ---------- F3: Errichtung / Montage entfällt
        pg.goto(U.host + "/#/vorgaenge/errichtung"); warte(pg, "location.hash.startsWith('#/vorgaenge/') && location.hash !== '#/vorgaenge/errichtung'")
        L.pruefe(pg.locator('#vgtab [data-t="errichtung"]').count() == 0 and pg.locator('[data-a="vgNeu"][data-art="errichtung"]').count() == 0, "Vorgänge › Errichtung gibt es nicht mehr (die Adresse führt zum zuletzt gewählten Reiter)", pg.evaluate("location.hash"))
        L.pruefe(pg.inner_text('#vgtab [data-t="abnahme"]').strip() == "Sachverständigenabnahme", "Reiter heißt „Sachverständigenabnahme“", pg.inner_text('#vgtab [data-t="abnahme"]'))
        pg.goto(U.host + "/#/vorgaenge/abnahme"); pg.wait_for_selector('[data-a="vgNeu"]')
        L.pruefe(pg.eval_on_selector_all('[data-a="vgNeu"]', TEXTE) == ["＋ Sachverständigenabnahme"] and "Wiederkehrende Prüfung" in pg.inner_text("#haupt"), "ein Anlegen-Knopf; frühere SV-Begleitungen bleiben in der Liste", pg.eval_on_selector_all('[data-a="vgNeu"]', TEXTE))
        T = pg.evaluate("async () => Object.keys((await import('./js/fach.js')).TAETIGKEITEN)")
        L.pruefe("errichtung" not in T and "abnahme" in T, "Rechte: Tätigkeit „Errichtung / Montage“ entfällt", T)

        # ---------- F4/B9: Inbetriebnahme an bestehender Anlage – Felder aus den vorliegenden Daten
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#haupt h1")
        warte(pg, "window.__bereit !== false"); pg.evaluate("async () => { const m = await import('./js/ibn.js'); m.ibnStarten('a1'); }"); pg.wait_for_selector("dialog[open] #ib-zentrale")
        zw = pg.evaluate("() => { const d = document.querySelector('dialog[open]'), w = k => d.querySelector(`[data-k=\"${k}\"]`)?.value || ''; return [w('zhersteller'), w('ztyp') || w('ztypfrei'), d.querySelector('footer button[value=ok]').disabled, d.textContent.includes('nicht freigegeben')]; }")
        L.pruefe(zw[0] == "Hekatron" and zw[1] == "Integral" and zw[2] is False, "Startdialog: Hersteller und Zentralentyp stehen aus der Anlage schon da – Starten ohne Eingabe möglich", zw)
        L.pruefe(zw[3] is False, "Startdialog ohne Entwicklerhinweis zur Freigabe der Prüfpunkte")
        ok(pg); pid = vorgang_offen(pg); ruhe(pg)
        ibk = hol(pg, pid).get("ibk", {})
        L.pruefe(ibk.get("k03") == "12.03.2024, Bauamt Hannover" and ibk.get("k06") == "1 Vollschutz" and ibk.get("k11") == "Feuerwehr Hannover" and ibk.get("k07") == "Hekatron Integral, SN 4711" and ibk.get("k08") == "3.12" and "k01" not in ibk,
                 "Angaben aus der letzten Inbetriebnahme und der Anlage sind vorbelegt – „Art der Arbeit“ nicht", ibk)
        ibn_zu(pg, "kopf"); pg.wait_for_selector("#ib-vorbelegt")
        L.pruefe(re.search(r"\d+ Angaben", pg.inner_text("#ib-vorbelegt")) and "01.06.2025" in pg.inner_text("#ib-vorbelegt") and pg.locator(".ibzeile .ib-aus").count() >= 4, "Angaben: Hinweis nennt die Herkunft, übernommene Felder sind gekennzeichnet", pg.inner_text("#ib-vorbelegt"))

        # ---------- F6: Checkliste nur einmal – auf „Angaben“ steht nur noch eine Zeile mit Verweis
        L.pruefe(pg.locator("#ph-ckkarte").count() == 0 and pg.locator('#iinhalt input[data-c="ckAn"], #ph-inhalt input[data-c="ckAn"]').count() == 0, "Angaben: keine aufgeklappte Checkliste mehr")
        L.pruefe(pg.locator("#ib-cklink").count() == 0, "29.12.2026: kein Verweis auf die Checkliste – sie steht im Vorgang „Aufschaltung“")
        hoehe = pg.evaluate("document.documentElement.scrollHeight")

        # ---------- F7: Reihenfolge der Reiter
        # Navigationsleiste links (20.12.2026, gewollte Änderung): kein „Mehr“ – die Nebenabschnitte stehen grau unter einem Trennstrich
        R = pg.eval_on_selector_all("#ph-abschnitte a:not(.neben)", "l => l.map(a => a.firstChild.textContent.trim())")
        L.pruefe(R == ["Angaben", "Anlagendaten erfassen", "Prüfpunkte", "Melder prüfen", "Schallmessung", "Mängel", "Bericht"], "Reiter: Angaben · Anlagendaten erfassen · Prüfpunkte · Melder prüfen · Schallmessung · Mängel · Bericht", R)
        M = pg.eval_on_selector_all("#ph-abschnitte a.neben", TEXTE)
        L.pruefe(M == ["Pläne", "Dokumentation"] and pg.locator("#ph-abschnitte hr.an-trenner").count() == 1, "unter dem Trennstrich: Pläne · Dokumentation (Notizen seit 29.12.2026 beim Auftrag)", M)

        # ---------- F5: Checkliste – nichts vorbelegt, Abwählen ohne Begründung
        # 29.12.2026: im Vorgang „Aufschaltung“ zur Feuerwehr
        ibn = pid; ibn_url = pg.url; pid = pg.evaluate("async a => { const s = await import('./js/speicher.js'); return s.speichere('einsatz', null, { anlage: a.anlage, auftrag: a.auftrag, art: 'aufschaltung', asZiel: 'feuerwehr', titel: 'Aufschaltung', datum: a.datum, techniker: 'Ada', status: 'offen' }); }", hol(pg, ibn))
        pg.goto(U.host + "/#/auftrag/%s/phase-%s/checkliste" % (hol(pg, ibn)["auftrag"], pid)); pg.wait_for_selector("#ph-checkliste"); ruhe(pg)
        n_an = pg.locator('#ph-checkliste input[data-c="ckAn"]:checked').count(); n_alle = pg.locator('#ph-checkliste input[data-c="ckAn"]').count()
        L.pruefe(n_an == 0 and n_alle > 10 and "0 von %d erledigt" % n_alle in pg.inner_text("#ph-checkliste h3"), "Checkliste beginnt bei 0 – kein Punkt vorbelegt", (n_an, n_alle, pg.inner_text("#ph-checkliste h3")))
        L.pruefe("vorangekreuzt" not in pg.inner_text("#ph-checkliste"), "Erklärtext spricht nicht mehr von „vorangekreuzt“")
        pfl = pg.locator('#ph-checkliste .ck-punkt:has(.marke.rot) input[data-c="ckAn"]').first; pkt = pfl.get_attribute("data-id")
        pfl.click(); warte(pg, "document.querySelectorAll('#ph-checkliste input[data-c=\"ckAn\"]:checked').length === 1")
        pg.locator('#ph-checkliste input[data-c="ckAn"][data-id="%s"]' % pkt).click(); pg.wait_for_timeout(400)
        L.pruefe(pg.locator("dialog[open]").count() == 0 and pg.locator('#ph-checkliste input[data-c="ckAn"]:checked').count() == 0 and hol(pg, pid).get("ck_" + pkt, {}).get("an") is False,
                 "Pflichtpunkt lässt sich ohne Begründung wieder öffnen", hol(pg, pid).get("ck_" + pkt))

        pid = ibn; pg.goto(ibn_url); pg.wait_for_selector(".phasenkopf"); ruhe(pg)

        # ---------- F9: Bericht – ein Kasten mit kurzen Zeilen statt Aufzählungen
        ibn_zu(pg, "abschluss"); pg.wait_for_selector("#ibab")
        V = pg.eval_on_selector_all("#ib-vorab li", "els => els.map(e => [e.dataset.h, e.textContent.trim().replace(/\\s+/g, ' '), e.querySelector('a')?.getAttribute('href') || ''])")
        t = {v[0]: v for v in V}
        L.pruefe("checkliste" not in t, "Bericht der Inbetriebnahme nennt keine Checkliste", V)
        L.pruefe("punkte" in t and re.search(r"\d+ Prüfpunkte in \d+ Abschnitten sind unbeantwortet", t["punkte"][1]) and t["punkte"][2], "unbeantwortete Prüfpunkte: Anzahl statt Liste der Abschnitte", t.get("punkte"))
        L.pruefe(pg.locator("#ph-inhalt .hinweis").count() <= 1 and all(len(v[1]) <= 110 for v in V), "ein Hinweiskasten, jede Zeile kurz", [len(v[1]) for v in V])

        # ---------- Handy: Angaben-Seite ist deutlich kürzer, nichts ragt über den Rand
        pt = b.new_page(viewport={"width": 390, "height": 844}); pt.fehler = []; pt.on("pageerror", lambda e: pt.fehler.append("pageerror: %s" % e)); pt.on("dialog", lambda d: d.accept())
        pt.goto(U.host); pt.fill("#f-login", "tom"); pt.fill("#f-passwort", "tomgeheim1"); pt.click("#anm button.primaer"); pt.wait_for_selector("#haupt")
        pt.goto(U.host + "/#/auftrag/auF"); pt.wait_for_selector("#au-ablauf", state="attached"); ruhe(pt)
        L.pruefe(pt.locator("#al-neu").count() == 0 and pt.locator('#au-status select').count() == 0 and "Auftrag begonnen" in pt.text_content("#au-status"), "Techniker: kein „＋“, Stand nur zum Lesen", pt.inner_text("#au-status") if pt.locator("#au-status").count() else None)

        # ---------- F8: Reihenfolge der Auslösung als Liste unter der Melder-Matrix (Wartung, am Handy)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#haupt h1")
        pg.evaluate("async () => { const q = (await import('./js/speicher.js')); q.speichere('pruefung', '%s', { status: 'abgebrochen' }); }" % pid); ruhe(pg)
        pg.evaluate("async () => { const m = await import('./js/pruefung.js'); m.pruefungStarten('a1', 'Wartung'); }"); pg.wait_for_selector("dialog[open]"); ok(pg); wid = vorgang_offen(pg); ruhe(pg)
        pg.set_viewport_size({"width": 390, "height": 844})
        pg.goto(U.host + "/#/pruefung/%s/melder" % wid); pg.wait_for_selector('.melder-matrix [data-k="1/1"]'); ruhe(pg)
        L.pruefe(pg.locator("#rf-karte").count() == 1 and "Noch kein Melder" in pg.inner_text("#rf-karte") and pg.evaluate("() => !!(document.querySelector('.melder-matrix').compareDocumentPosition(document.querySelector('#rf-karte')) & Node.DOCUMENT_POSITION_FOLLOWING)"),
                 "Karte „Reihenfolge der Auslösung“ steht unter der Melder-Matrix", pg.inner_text("#rf-karte") if pg.locator("#rf-karte").count() else None)
        for k in ("1/2", "1/1", "1/3"):
            pg.click('.melder-matrix [data-k="%s"]' % k); ruhe(pg)
        L.pruefe(pg.locator('[data-k="1/2"]').count() == 1, "die Liste stört die Auswahl der Melderkacheln nicht ([data-k] bleibt eindeutig)", pg.locator('[data-k="1/2"]').count())
        Z = pg.eval_on_selector_all("#rf-liste li", "els => els.map(e => [e.dataset.rk, e.value, /\\d\\d:\\d\\d/.test(e.textContent), e.textContent.includes('geprüft'), e.textContent.includes('noch nicht abgeglichen')])")
        L.pruefe(Z == [["1/2", 1, True, True, True], ["1/1", 2, True, True, True], ["1/3", 3, True, True, True]], "Liste: je angehaktem Melder eine nummerierte Zeile mit Uhrzeit, Ergebnis und Abgleich – in der Reihenfolge des Anhakens", Z)
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "am Handy ragt nichts über den Rand", pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]"))
        pg.click('#rf-liste [data-a="rfBis"][data-rk="1/1"]'); ruhe(pg)
        r = hol(pg, wid)
        L.pruefe(r.get("rb_1_1", {}).get("quelle") == "hand" and r.get("rb_1_2", {}).get("quelle") == "hand" and not r.get("rb_1_3"), "„bis hier bestätigen“ gleicht die Reihenfolge bis zu dieser Zeile ab", {k: v for k, v in r.items() if k.startswith("rb_")})
        L.pruefe("von Hand bestätigt" in pg.inner_text('#rf-liste li[data-rk="1/2"]') and "noch nicht abgeglichen" in pg.inner_text('#rf-liste li[data-rk="1/3"]'), "die Liste zeigt den Abgleich je Zeile")
        pg.click('#rf-karte [data-a="rfAlle"]'); pg.wait_for_selector("dialog[open] .rf-liste")
        bb = pg.locator("dialog[open]").bounding_box()
        L.pruefe(pg.locator("dialog[open] .rf-liste li").count() == 3 and bb["width"] >= 370, "„Alle anzeigen“ öffnet die Liste als Fenster (am Handy bildschirmbreit)", bb)
        # Befund 20.12.2026: Anklicken im Fenster schließt es nicht mehr – erst „Schließen“ (bzw. ×/Esc)
        pg.click('dialog[open] [data-a="rfZu"][data-rk="1/2"]'); ruhe(pg)
        L.pruefe(pg.locator("dialog[open] .rf-liste").count() == 1 and pg.evaluate("document.querySelector('dialog[open] li[data-rk=\"1/2\"]')?.getAttribute('aria-current') === 'true'"),
                 "Tippen auf eine Zeile im Fenster lässt das Fenster offen und markiert die Zeile", pg.locator("dialog[open]").count())
        pg.click('dialog[open] [data-a="rfBis"][data-rk="1/3"]'); ruhe(pg)
        r = hol(pg, wid)
        L.pruefe(pg.locator("dialog[open] .rf-liste").count() == 1 and r.get("rb_1_3", {}).get("quelle") == "hand" and "von Hand bestätigt" in pg.inner_text('dialog[open] li[data-rk="1/3"]')
                 and pg.locator('dialog[open] [data-a="rfBis"]').count() == 0,
                 "„✔ bis hier“ im Fenster bestätigt, aktualisiert die Liste im Fenster und lässt es offen", pg.inner_text("dialog[open]") if pg.locator("dialog[open]").count() else None)
        L.pruefe("von Hand bestätigt" in pg.inner_text('#rf-liste li[data-rk="1/3"]'), "die Karte unter der Matrix ist ebenfalls aktuell")
        pg.click('dialog[open] footer [data-zu]'); warte(pg, "!document.querySelector('dialog[open]') && document.activeElement?.dataset?.k === '1/2'")
        L.gut("nach dem Schließen steht der zuletzt angetippte Melder in der Matrix im Fokus")
        pg.click('#rf-liste [data-a="rfZu"][data-rk="1/1"]'); warte(pg, "document.activeElement?.dataset?.k === '1/1'")
        L.gut("Tippen auf eine Zeile der Karte springt zum Melder in der Matrix")
        L.pruefe(not pg.fehler and not pt.fehler, "keine Skriptfehler", pg.fehler + pt.fehler)
        b.close()
finally:
    U.ende()
L.ende()
