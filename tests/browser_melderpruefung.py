"""Browsertest – Melderprüfung (Auftrag vom 13.12.2026): Klickfolge ohne Vorauswahl, Menü mit Ergebnissen und Bemerkung,
ganze Gruppen, Symbole in der Melder-Matrix, Filter und Zusammenfassungen.
Aufruf: python tests/browser_melderpruefung.py [wartung|gruppe|filter|ibn|entwurf|anlage]"""
import sys, os, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten, expect, technik_frei

L = Lauf("Melderprüfung")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
G = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "melder": [{"nr": 1, "ort": "Eingang"}, {"nr": 2, "ort": "Lager"}, {"nr": 3}]},
     {"id": "g2", "mg": 2, "typ": "hand", "art": "DKM", "text": "Treppenhaus", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}]},
     {"id": "g3", "mg": 3, "typ": "auto", "art": "ORM", "text": "Büros OG", "ring": "2", "melder": [{"nr": 1}, {"nr": 2, "art": "T", "ort": "Küche"}]},
     {"id": "g4", "mg": 12, "typ": "auto", "art": "ORM", "text": "Keller", "melder": [{"nr": 1}]}]
U = aufbauen(anlage={"gruppen": G}, weitere=({"id": "pw", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "tage": ["2026-12-10"], "status": "laufend", "techniker": ["Ada Admin"]}},))
erg = lambda pg, pid, k: (hol(pg, pid).get("m_" + k.split("/")[0]) or {}).get(k.split("/")[1]) or {}
zelle = lambda pg, k: pg.locator('.melder-matrix .mz[data-k="%s"]' % k)
klasse = lambda pg, k: zelle(pg, k).get_attribute("class")
def menue(pg, k, mm):
    zelle(pg, k).click(button="right"); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="%s"]' % mm)
def gmenue(pg, mg, mm):
    pg.click('.melder-matrix .mkopf [data-gm="%s"]' % mg); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="%s"]' % mm)
maengel = lambda pg, **b: [m for m in liste(pg, "mangel") if m.get("status") == "offen" and all((m.get("bezug") or {}).get(k) == v for k, v in b.items())]
sichtbar = lambda pg: pg.locator(".melder-matrix .mz[data-k]").evaluate_all("L => L.filter(b => b.offsetParent !== null).map(b => b.dataset.k)")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        technik_frei(pg, "a1")   # Lastenheft 16.12.2026 (1.0): Dialoge der Anlagentechnik ohne Vorgang prüfen (Administrator)
        if TEIL in ("alle", "wartung"):
            pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix .mz")
            L.pruefe(pg.locator('input[name="mkm"]').count() == 0 and "Klick setzt" not in pg.inner_text("#haupt") and "geprüft → Mangel → nicht möglich → offen" in pg.inner_text("#mx-hinweis"), "keine Vorauswahl „Klick setzt“ mehr; Hinweis auf Klickfolge und Menü")
            # Symbol des Meldertyps in der Zelle
            z = zelle(pg, "3/2")
            L.pruefe(z.locator(".mzs svg").count() == 1 and z.locator(".mzn").inner_text().strip() == "2" and "Wärme" in z.get_attribute("title"), "Zelle zeigt das Symbol des Meldertyps und die Nummer", z.get_attribute("title"))
            sym = lambda k: zelle(pg, k).locator(".mzs svg").inner_html()
            L.pruefe(sym("1/1") == sym("1/2") and sym("1/1") != sym("2/1") and sym("3/1") != sym("3/2"), "gleicher Typ gleiches Symbol, anderer Typ anderes (auch bei eigenem Typ des Melders)")
            # einfacher Klick schaltet um – ohne Fenster
            folge = []
            for _ in range(4):
                zelle(pg, "1/1").click(); pg.wait_for_timeout(250); folge.append([erg(pg, "pw", "1/1").get("e", ""), zelle(pg, "1/1").get_attribute("data-z"), pg.locator("dialog[open]").count()])
            L.pruefe(folge == [["ok", "ok", 0], ["mangel", "mangel", 0], ["pnm", "pnm", 0], ["", "offen", 0]], "Klickfolge geprüft → Mangel → nicht möglich → offen, ohne Fenster", folge)
            L.pruefe(maengel(pg, mg=1, nr=1) == [], "ein Mangel per Klick legt noch keinen Mangel an (erst beim Abschließen)")
            zelle(pg, "1/1").click(); pg.wait_for_timeout(200)
            L.pruefe(re.search(r"\bok\b", klasse(pg, "1/1")) and "✓" in zelle(pg, "1/1").locator(".mzn").inner_text(), "geprüfter Melder grün mit Haken", klasse(pg, "1/1"))
            # Menü: alle Ergebnisse, Bemerkung erst mit Ergebnis
            zelle(pg, "1/2").click(button="right"); pg.wait_for_selector(".kontextmenue")
            punkte = pg.locator(".kontextmenue [data-mm]").evaluate_all("L => L.map(b => b.dataset.mm)")
            L.pruefe(punkte == ["e:ok", "e:mangel", "e:pnm", "e:np", "e:", "erg", "bem", "plan", "notiz"] and pg.locator('.kontextmenue [data-mm="bem"]').is_disabled() and pg.locator('.kontextmenue [data-mm="e:"]').get_attribute("aria-checked") == "true", "Menü: Ergebnisse, Bemerkung, Plan, Notiz; „Bemerkung“ erst mit Ergebnis", punkte)
            pg.keyboard.press("Escape"); L.pruefe(pg.locator(".kontextmenue").count() == 0, "Escape schließt das Menü")
            # Mangel über das Menü: Beschreibung wie bisher, Mangel sofort angelegt
            menue(pg, "1/2", "e:mangel"); d = pg.locator("dialog[open]")
            L.pruefe("Mangel aufnehmen" in d.inner_text() and d.locator("#m-mg").input_value() == "1" and d.locator("#m-nr").input_value() == "2", "Menü „Mangel …“ öffnet die Mangelaufnahme für den Melder")
            d.locator("#f-text").fill("Sockel lose"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe(erg(pg, "pw", "1/2").get("e") == "mangel" and erg(pg, "pw", "1/2").get("bem") == "Sockel lose" and len(maengel(pg, mg=1, nr=2)) == 1 and "mit-bem" in klasse(pg, "1/2") and "Sockel lose" in zelle(pg, "1/2").get_attribute("title"), "Mangel mit Beschreibung eingetragen, Zelle zeigt die Bemerkung", erg(pg, "pw", "1/2"))
            menue(pg, "1/2", "bem"); d = pg.locator("dialog[open]")
            L.pruefe("Mangel bearbeiten" in d.inner_text() and d.locator("#f-text").input_value() == "Sockel lose", "„Mangel beschreiben …“ öffnet den vorhandenen Mangel"); d.locator("#f-text").fill("Sockel lose, Melder hängt"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe(erg(pg, "pw", "1/2").get("bem") == "Sockel lose, Melder hängt" and len(maengel(pg, mg=1, nr=2)) == 1, "Beschreibung geändert, kein zweiter Mangel")
            # weiterklicken nimmt den Mangel dieser Prüfung zurück – ohne Rückfrage
            zelle(pg, "1/2").click(); pg.wait_for_timeout(300)
            L.pruefe(erg(pg, "pw", "1/2").get("e") == "pnm" and maengel(pg, mg=1, nr=2) == [] and pg.locator("dialog[open]").count() == 0, "Klick weiter: Mangel zurückgenommen, kein Fenster", erg(pg, "pw", "1/2"))
            # nicht möglich über das Menü: Bemerkung
            menue(pg, "1/3", "e:pnm"); d = pg.locator("dialog[open]"); d.locator("#mb-bem").fill("Raum verschlossen"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe(erg(pg, "pw", "1/3") .get("e") == "pnm" and erg(pg, "pw", "1/3").get("bem") == "Raum verschlossen" and "np" in klasse(pg, "1/3"), "„Prüfen nicht möglich …“ mit Bemerkung", erg(pg, "pw", "1/3"))
            menue(pg, "1/3", "e:pnm"); pg.click("dialog[open] [data-zu]"); pg.wait_for_timeout(200)
            L.pruefe(erg(pg, "pw", "1/3").get("bem") == "Raum verschlossen", "abgebrochener Dialog ändert nichts")
            # per Klick eingetragen, Bemerkung nachträglich
            zelle(pg, "3/1").click(); pg.wait_for_timeout(200); menue(pg, "3/1", "bem"); d = pg.locator("dialog[open]"); d.locator("#mb-bem").fill("Sockel getauscht"); ok(pg); pg.wait_for_timeout(300)
            e = erg(pg, "pw", "3/1"); L.pruefe(e.get("e") == "ok" and e.get("bem") == "Sockel getauscht" and e.get("h") and "mit-bem" in klasse(pg, "3/1"), "Bemerkung nachträglich zu einem per Klick geprüften Melder", e)
            zelle(pg, "3/1").click(); pg.wait_for_timeout(200)
            L.pruefe(erg(pg, "pw", "3/1").get("e") == "mangel" and erg(pg, "pw", "3/1").get("bem") == "Sockel getauscht", "beim Weiterklicken bleibt die Bemerkung am Melder")
            zelle(pg, "2/1").click(); zelle(pg, "2/1").click(); pg.wait_for_timeout(200); menue(pg, "2/1", "bem"); d = pg.locator("dialog[open]")
            L.pruefe("Mangel aufnehmen" in d.inner_text() and d.locator("#m-nr").input_value() == "1", "Mangel per Klick: „Mangel beschreiben …“ öffnet die Mangelaufnahme"); d.locator("#f-text").fill("Glas gebrochen"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe(erg(pg, "pw", "2/1").get("bem") == "Glas gebrochen" and len(maengel(pg, mg=2, nr=1)) == 1, "nachträglich beschriebener Mangel ist angelegt")
            menue(pg, "12/1", "e:np"); pg.wait_for_timeout(200)
            L.pruefe(erg(pg, "pw", "12/1").get("e") == "np" and pg.locator("dialog[open]").count() == 0, "„nicht prüfpflichtig“ steht im Menü")
            zelle(pg, "12/1").click(); pg.wait_for_timeout(200); L.pruefe(erg(pg, "pw", "12/1") == {}, "Klick auf „nicht prüfpflichtig“ → offen")
            # Tastatur: Menütaste am Melder
            zelle(pg, "12/1").focus(); pg.keyboard.press("ContextMenu"); pg.wait_for_selector(".kontextmenue")
            f = pg.evaluate("document.activeElement?.dataset.mm"); pg.keyboard.press("ArrowDown"); f2 = pg.evaluate("document.activeElement?.dataset.mm"); pg.keyboard.press("Escape")
            L.pruefe(f == "e:ok" and f2 == "e:mangel" and pg.evaluate("document.activeElement?.dataset.k") == "12/1", "Menü mit der Tastatur: Fokus im Menü, Pfeiltasten, Escape zurück zum Melder", [f, f2])
            # Protokoll nennt Bemerkungen und „nicht möglich“
            html = pg.evaluate("async id => { const P = await import('./js/protokoll.js'), S = await import('./js/speicher.js'); return P.pruefungHtml(S.hol(id)); }", "pw")
            L.pruefe("Raum verschlossen" in html and "MG 1 / Melder 2–3" not in html and "Prüfen nicht möglich" in html and "Glas gebrochen" in html, "Protokoll: Tabelle mit Bemerkungen und nicht prüfbaren Meldern")
        if TEIL in ("alle", "gruppe"):
            pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix .mz")
            pg.click('.melder-matrix .mkopf [data-gm="2"]'); pg.wait_for_selector(".kontextmenue")
            punkte = pg.locator(".kontextmenue [data-mm]").evaluate_all("L => L.map(b => b.dataset.mm)")
            L.pruefe(punkte == ["g:ok", "g:mangel", "g:pnm", "g:np", "g:"] and "MG 2" in pg.inner_text(".kontextmenue") and "2 Melder" in pg.inner_text(".kontextmenue"), "Menü der Gruppe („⋯“)", punkte)
            pg.click('.kontextmenue [data-mm="g:mangel"]'); d = pg.locator("dialog[open]")
            L.pruefe(d.locator("#m-mg").input_value() == "2" and d.locator("#m-nr").input_value() == "", "ganze Gruppe als Mangel: Mangelaufnahme für die Gruppe")
            d.locator("#f-text").fill("Leitung unterbrochen"); ok(pg); pg.wait_for_timeout(400)
            E2 = [erg(pg, "pw", "2/1"), erg(pg, "pw", "2/2")]
            L.pruefe(all(e.get("e") == "mangel" and e.get("bem") == "Leitung unterbrochen" for e in E2) and len(maengel(pg, typ="gruppe", mg=2)) == 1 and maengel(pg, typ="melder", mg=2) == [], "alle Melder der Gruppe tragen Mangel und Bemerkung; ein Mangel für die Gruppe (ersetzt den einzelnen)", E2)
            pg.locator('#pr-matrix .mzeile[data-mg="3"] .mkopf').click(button="right", position={"x": 20, "y": 8}); pg.wait_for_selector(".kontextmenue"); pg.click('.kontextmenue [data-mm="g:pnm"]')
            d = pg.locator("dialog[open]"); d.locator("#mb-bem").fill("Etage gesperrt"); ok(pg); pg.wait_for_timeout(400)
            L.pruefe(all(erg(pg, "pw", k).get("e") == "pnm" and erg(pg, "pw", k).get("bem") == "Etage gesperrt" for k in ("3/1", "3/2")), "Rechtsklick auf den Gruppenkopf: ganze Gruppe „nicht möglich“ mit Bemerkung")
            gmenue(pg, 2, "g:"); pg.wait_for_selector("dialog[open]"); L.pruefe("zurücksetzen" in pg.inner_text("dialog[open]").lower(), "Zurücksetzen fragt nach"); ok(pg); pg.wait_for_timeout(400)
            L.pruefe(erg(pg, "pw", "2/1") == {} and erg(pg, "pw", "2/2") == {} and maengel(pg, typ="gruppe", mg=2) == [], "Gruppe zurückgesetzt, ihr Mangel zurückgenommen")
            gmenue(pg, 12, "g:ok"); pg.wait_for_timeout(300); L.pruefe(erg(pg, "pw", "12/1").get("e") == "ok", "„alle offenen: geprüft“ im Menü der Gruppe")
        if TEIL in ("alle", "filter"):
            pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#pr-matrix .mz")   # erst wenn die Daten da sind
            for k, e in (("1/1", "ok"), ("1/2", "mangel"), ("2/1", "pnm")):
                speichere(pg, "pruefung", "pw", {"m_" + k.split("/")[0]: dict((hol(pg, "pw").get("m_" + k.split("/")[0]) or {}), **{k.split("/")[1]: {"e": e, "ts": "2026-12-10T10:00:00", "pos": 1, "h": "x", "bem": "Leiter fehlt" if e == "pnm" else ""}})})
            for mg, nr in ((1, 3), (2, 2), (3, 1), (3, 2), (12, 1)):
                f = dict(hol(pg, "pw").get("m_%d" % mg) or {}); f.pop(str(nr), None); speichere(pg, "pruefung", "pw", {"m_%d" % mg: f})
            pg.goto(U.host + "/#/pruefung/pw/schritte"); pg.goto(U.host + "/#/pruefung/pw/melder"); pg.wait_for_selector("#mx-filter")
            L.pruefe(len(sichtbar(pg)) == 8 and pg.inner_text("#mx-treffer").strip() == "" and pg.locator("#mx-leer").is_disabled(), "ohne Filter alle Melder sichtbar")
            L.pruefe(pg.locator("#mx-auswertung .mx-k").count() == 3 and pg.locator("#mx-auswertung table").count() == 0 and "1 Mangel" in " ".join(pg.inner_text("#mx-k-stand").split()) and "ORM 5" in " ".join(pg.inner_text("#mx-k-typ").split()), "Zusammenfassung als feste Vorschau-Kacheln ohne Tabellen (20.12.2026)", pg.inner_text("#mx-auswertung"))
            pg.click("#mx-k-stand"); pg.wait_for_selector("dialog[open] table.mx-tab")
            T = pg.locator("dialog[open] table.mx-tab")
            zeile = lambda t, name: [x.strip() for x in T.nth(t).locator("tbody tr", has_text=name).first.locator("td").all_inner_texts()]
            L.pruefe(T.count() == 2 and zeile(0, "ORM")[1:] == ["5", "1", "1", "–", "–", "3"] and zeile(0, "DKM")[1:] == ["2", "–", "–", "1", "–", "1"], "Zusammenfassung nach Meldertyp: Melder, geprüft, Mangel, nicht prüfbar, früher im Jahr, offen", [zeile(0, "ORM"), zeile(0, "DKM")])
            L.pruefe(zeile(1, "1")[1:] == ["5", "1", "1", "1", "–", "2"] and zeile(1, "ohne Angabe")[1:] == ["1", "–", "–", "–", "–", "1"] and [x.strip() for x in T.nth(1).locator("tbody tr.summe td").all_inner_texts()][1:] == ["8", "1", "1", "1", "–", "5"], "Zusammenfassung nach Primärleitung mit Summe", zeile(1, "1"))
            L.pruefe(T.nth(0).locator("tbody tr").first.locator("svg").count() == 1, "Zeile des Meldertyps mit Symbol")
            pg.click("dialog[open] footer button"); pg.wait_for_selector("dialog[open]", state="detached")
            pg.fill("#mx-text", "1"); pg.wait_for_timeout(200)
            L.pruefe(sichtbar(pg) == ["1/1", "1/2", "1/3"] and pg.inner_text("#mx-treffer").strip() == "3 von 8 Meldern" and pg.locator('#pr-matrix .mzeile[data-mg="2"]').is_hidden() and "gefiltert: 3 von 8" in pg.inner_text("#mx-auswertung") and pg.evaluate("document.activeElement.id") == "mx-text", "freier Filter „1“ = Meldegruppe 1; Gruppen ohne Treffer ausgeblendet; Zusammenfassung folgt; Fokus bleibt im Feld", sichtbar(pg))
            pg.fill("#mx-text", "küche"); pg.wait_for_timeout(200); L.pruefe(sichtbar(pg) == ["3/2"], "freier Text findet den Ort", sichtbar(pg))
            pg.fill("#mx-text", "2-3 dkm"); pg.wait_for_timeout(200); L.pruefe(sichtbar(pg) == ["2/1", "2/2"], "Bereich von Gruppen und Typ kombiniert", sichtbar(pg))
            pg.fill("#mx-text", ""); pg.select_option("#mx-status", "offen"); pg.wait_for_timeout(200)
            L.pruefe(sichtbar(pg) == ["1/3", "2/2", "3/1", "3/2", "12/1"], "Filter „offen“", sichtbar(pg))
            pg.select_option("#mx-status", "bem"); pg.wait_for_timeout(200); L.pruefe(sichtbar(pg) == ["2/1"], "Filter „mit Bemerkung“", sichtbar(pg))
            pg.select_option("#mx-status", ""); pg.select_option("#mx-typ", "T"); pg.wait_for_timeout(200); L.pruefe(sichtbar(pg) == ["3/2"], "Filter nach Meldertyp", sichtbar(pg))
            pg.select_option("#mx-typ", ""); pg.select_option("#mx-ring", "2"); pg.wait_for_timeout(200); L.pruefe(sichtbar(pg) == ["3/1", "3/2"], "Filter nach Primärleitung", sichtbar(pg))
            zelle(pg, "3/1").click(); pg.wait_for_timeout(300)
            L.pruefe(sichtbar(pg) == ["3/1", "3/2"] and pg.locator("#mx-ring").input_value() == "2" and erg(pg, "pw", "3/1").get("e") == "ok", "der Filter bleibt nach einem Klick auf einen Melder bestehen", sichtbar(pg))
            pg.select_option("#mx-ring", ""); pg.fill("#mx-text", "gibtsnicht"); pg.wait_for_timeout(200)
            L.pruefe(sichtbar(pg) == [] and pg.locator("#mx-kein").is_visible(), "kein Treffer: Hinweis statt leerer Matrix")
            pg.click("#mx-leer"); pg.wait_for_timeout(200); L.pruefe(len(sichtbar(pg)) == 8 and pg.locator("#mx-text").input_value() == "", "„Filter löschen“ zeigt wieder alles")
            # Layout: Filterleiste, Matrix und Zusammenfassung überlappen nicht – auch am Handy
            for breite in (1280, 390):
                pg.set_viewport_size({"width": breite, "height": 900}); pg.wait_for_timeout(250)
                B = [pg.locator(s).bounding_box() for s in ("#mx-filter", "#pr-matrix", "#mx-auswertung")]
                zb = pg.locator("#pr-matrix .mz[data-k]").evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })")
                ueber = [(i, j) for i in range(len(zb)) for j in range(i + 1, len(zb)) if zb[i][0] < zb[j][2] - 0.5 and zb[j][0] < zb[i][2] - 0.5 and zb[i][1] < zb[j][3] - 0.5 and zb[j][1] < zb[i][3] - 0.5]
                L.pruefe(B[0]["y"] + B[0]["height"] <= B[1]["y"] + 1 and B[1]["y"] + B[1]["height"] <= B[2]["y"] + 1 and not ueber and pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "Breite %d: nichts überlappt, kein Querrollen" % breite, [B, ueber])
            pg.set_viewport_size({"width": 1280, "height": 950})
        if TEIL in ("alle", "ibn"):
            pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
            pg.goto(U.host + "/#/ibn/%s/anlage" % pid); pg.click('#ia-reiter [data-r="mg"]'); pg.wait_for_selector("#ia-matrix")
            L.pruefe(pg.locator('#ia-matrix .mz[data-k="1/1"] .mzs svg').count() == 1, "Inbetriebnahme › Anlage: Melder mit Symbol")
            pg.click('[data-a="iaGruppeHolen"][data-mg="1"]'); pg.click('[data-a="iaGruppeHolen"][data-mg="2"]'); pg.wait_for_timeout(300)
            pg.goto(U.host + "/#/ibn/%s/pruefung" % pid); pg.wait_for_selector("#ip-matrix .mz")
            L.pruefe(pg.locator('input[name="ipm"]').count() == 0 and pg.locator("#ip-matrix .mz").count() == 5 and pg.locator('#ip-matrix .mz[data-k="2/1"] .mzs svg').count() == 1, "Inbetriebnahme: keine Vorauswahl, Melder mit Symbol")
            folge = []
            for _ in range(4):
                pg.click('#ip-matrix [data-k="1/1"]'); pg.wait_for_timeout(250); folge.append(erg(pg, pid, "1/1").get("e", ""))
            L.pruefe(folge == ["ok", "mangel", "pnm", ""] and pg.locator("dialog[open]").count() == 0, "Inbetriebnahme: dieselbe Klickfolge, ohne Fenster", folge)
            pg.click('#ip-matrix [data-k="1/2"]', button="right"); pg.wait_for_selector(".kontextmenue")
            punkte = pg.locator(".kontextmenue [data-mm]").evaluate_all("L => L.map(b => b.dataset.mm)")
            L.pruefe(punkte == ["e:ok", "e:mangel", "e:pnm", "e:", "erg", "bem", "plan", "notiz"], "Inbetriebnahme: Menü ohne „nicht prüfpflichtig“", punkte)
            pg.click('.kontextmenue [data-mm="e:pnm"]'); pg.fill("dialog[open] #mb-bem", "Decke noch offen"); ok(pg); pg.wait_for_timeout(300)
            L.pruefe(erg(pg, pid, "1/2").get("e") == "pnm" and erg(pg, pid, "1/2").get("bem") == "Decke noch offen" and "nicht möglich" in pg.inner_text(".kennzahlen"), "Inbetriebnahme: „nicht möglich“ mit Bemerkung, eigene Kennzahl")
            gmenue(pg, 2, "g:mangel"); pg.fill("dialog[open] #f-text", "Glasscheiben fehlen"); ok(pg); pg.wait_for_timeout(400)
            L.pruefe(all(erg(pg, pid, k).get("e") == "mangel" for k in ("2/1", "2/2")) and len(maengel(pg, typ="gruppe", mg=2)) == 1, "Inbetriebnahme: ganze Gruppe als Mangel")
            n = pg.evaluate("async id => { const I = await import('./js/ibn.js'), S = await import('./js/speicher.js'); const p = S.hol(id); return I.ibnMaengel(p, S.hol(p.anlage)).filter(m => /^MG /.test(m.text)).map(m => m.text); }", pid)
            L.pruefe(n == [], "beim Abschließen kein zweiter Mangel für die Gruppe", n)
            pg.click('#ip-matrix [data-k="1/3"]'); pg.click('#ip-matrix [data-k="1/3"]'); pg.wait_for_timeout(300)
            n = pg.evaluate("async id => { const I = await import('./js/ibn.js'), S = await import('./js/speicher.js'); const p = S.hol(id); return I.ibnMaengel(p, S.hol(p.anlage)).filter(m => /^MG /.test(m.text)).map(m => m.text); }", pid)
            L.pruefe(n == ["MG 1 / Melder 3: Mangel bei der Inbetriebnahme"], "Mangel per Klick entsteht beim Abschließen", n)
            L.pruefe(pg.locator("#mx-auswertung .mx-k").count() == 3 and "früher im Jahr" not in pg.inner_text("#mx-auswertung") and pg.locator("#mx-filter").count() == 1, "Inbetriebnahme: Filter und Zusammenfassung (ohne Spalte „früher im Jahr“)")
            html = pg.evaluate("async id => { const P = await import('./js/protokoll.js'), S = await import('./js/speicher.js'); return P.ibnHtml(S.hol(id)); }", pid)
            L.pruefe("Decke noch offen" in html and "Prüfung der Melder – Bemerkungen" in html, "Inbetriebnahmeprotokoll nennt die Bemerkungen")
        if TEIL in ("alle", "entwurf"):
            # Antwort vom 13.12.2026: auch im Entwurf (Inbetriebnahme › Anlage) Klickfolge und Menü statt Vorauswahl
            pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
            pg.goto(U.host + "/#/ibn/%s/anlage" % pid); pg.click('#ia-reiter [data-r="mg"]'); pg.wait_for_selector("#ia-matrix .mz")
            st = lambda k: zelle(pg, k).get_attribute("data-status")
            L.pruefe(pg.locator('input[name="iam"]').count() == 0 and "Klick auf einen Melder:" not in pg.inner_text("#haupt") and "getauscht" in pg.inner_text("#ia-hinweis"), "Entwurf: keine Vorauswahl mehr, Hinweis auf Klickfolge")
            folge = []
            for _ in range(3):
                zelle(pg, "1/1").click(); pg.wait_for_timeout(250); folge.append(st("1/1"))
            L.pruefe(folge == ["umbau", "getauscht", "bestand"] and pg.locator("dialog[open]").count() == 0, "Klick: in Umbau → getauscht → zurück in den Bestand", folge)
            menue(pg, "1/2", "s:getauscht"); pg.wait_for_timeout(250)
            L.pruefe(st("1/2") == "getauscht", "Menü: „als getauscht kennzeichnen“ direkt", st("1/2"))
            zelle(pg, "1/2").click(button="right"); pg.wait_for_selector(".kontextmenue")
            L.pruefe(pg.locator('.kontextmenue [data-mm="s:getauscht"]').get_attribute("aria-checked") == "true" and pg.locator('.kontextmenue [data-mm="mb"]').count() == 1, "Menü zeigt den aktuellen Stand", pg.inner_text(".kontextmenue"))
            pg.click('.kontextmenue [data-mm="s:bestand"]'); pg.wait_for_timeout(250); L.pruefe(st("1/2") == "bestand", "Menü: zurück in den Bestand")
            gmenue(pg, 3, "gs:umbau"); pg.wait_for_timeout(300)
            L.pruefe(st("3/1") == "umbau" and st("3/2") == "umbau" and st("2/1") == "bestand", "Menü der Gruppe: ganze Gruppe in die Inbetriebnahme holen", [st("3/1"), st("3/2")])
            gmenue(pg, 3, "gs:getauscht"); pg.wait_for_timeout(300)
            L.pruefe(st("3/1") == "getauscht" and st("3/2") == "getauscht", "Menü der Gruppe: ganze Gruppe getauscht")
            gmenue(pg, 3, "gs:bestand"); pg.wait_for_timeout(300); L.pruefe(st("3/1") == "bestand", "Menü der Gruppe: ganze Gruppe zurück")
            # Lage am Melder: kein „Doppelboden“ mehr (= ZB); alte Angabe erscheint als ZB
            pg.click('#ia-matrix [data-a="iaMelderBearb"][data-mg="1"]'); d = pg.locator("dialog[open]")
            opts = d.locator('select[data-f="lage"]').first.locator("option").all_inner_texts()
            L.pruefe(not any("Doppelboden" in o for o in opts) and any("ZB" in o for o in opts), "Inbetriebnahme › Melder bearbeiten: Lage ohne „Doppelboden“", opts); pg.click("dialog[open] [data-zu]")
            a = hol(pg, "a1"); G2 = a["gruppen"]; G2[0]["melder"][0]["lage"] = "db"; speichere(pg, "anlage", "a1", {"gruppen": G2})
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector('[data-a="melderEinzeln"]'); pg.locator('[data-a="melderEinzeln"][data-mg="1"]').first.click(); d = pg.locator("dialog[open]")
            sel = d.locator('select[data-f="lage"]').first
            L.pruefe(sel.input_value() == "zb" and not any("Doppelboden" in o for o in sel.locator("option").all_inner_texts()), "Anlagentechnik: alte Lage „Doppelboden“ steht als ZB, Auswahl ohne Doppelboden", sel.input_value()); pg.click("dialog[open] [data-zu]")
        if TEIL in ("alle", "anlage"):
            pg.goto(U.host + "/#/anlage/a1/technik/matrix"); pg.wait_for_selector("#at-matrix .mz")
            L.pruefe(pg.locator("#at-matrix .mz .mzs svg").count() == 8 and pg.locator("#mx-auswertung .mx-k").count() == 4, "Anlagentechnik › Melder-Matrix: Symbole und Zusammenfassung (Kacheln mit Melderalter)")
            pg.fill("#mx-text", "wärme"); pg.wait_for_timeout(200); L.pruefe(sichtbar(pg) == ["3/2"], "Anlagentechnik: freier Filter", sichtbar(pg))
            pg.locator('#at-matrix .mz[data-k="3/2"]').click(button="right"); pg.wait_for_timeout(200)
            L.pruefe(pg.locator(".kontextmenue").count() == 1 and "geprüft" not in pg.inner_text(".kontextmenue") and "Mangel" not in pg.inner_text(".kontextmenue"), "Anlagentechnik: Menü ohne Prüfstände (hier wird nicht geprüft)"); pg.keyboard.press("Escape")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
