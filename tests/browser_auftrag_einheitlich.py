"""Browsertest Lastenheft 16.12.2026, Schritt 1b: nur noch die Auftragsansicht. Bericht, Zeiten, Material und Aufgaben gehören dem Auftrag
(Spalte und Filter „Phase“), Phasen ohne diese Abschnitte, alte Adressen leiten in die Auftragsansicht, Vorgang ohne Auftrag ohne Schreiben.
Aufruf: python3 tests/browser_auftrag_einheitlich.py   (Server im Temp-Ordner über tests/ibn_helfer.py)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright, hol, liste, warte, ruhe, ok, ibn_starten, vorgang_offen

L = Lauf("Auftrag einheitlich 16.12.")
# eine ältere Wartung ohne Auftrag (Daten vor 1.0a)
U = aufbauen(weitere=[{"id": "w1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": 2026, "quartal": 3, "status": "abgeschlossen", "techniker": ["Ada Admin"], "tage": ["2026-09-01"]}}])
ANZAHL = "async () => { const s = await import('./js/speicher.js'); return [s.liste('auftrag').length, s.S.offen, JSON.stringify(s.hol('w1'))]; }"
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---------- IBN ohne Auftrag starten → interner Auftrag; alte Adresse leitet um
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg); ruhe(pg)
        au = hol(pg, pid)["auftrag"]
        pg.goto(U.host + "/#/ibn/%s" % pid); warte(pg, "location.hash.startsWith('#/auftrag/%s/phase-%s')" % (au, pid))
        L.gut("#/ibn/<id> landet in #/auftrag/<au>/phase-<id>")
        # ---------- Reiterleiste des Auftrags, Phase ohne Zeiten/Material/Aufgaben
        # Navigationsleiste links (20.12.2026, gewollte Änderung): interner Auftrag mit einem Vorgang – der Vorgang zuerst, dann Auftragsdaten und Arbeiten (Zeiten, Material, Aufgaben)
        pg.wait_for_selector("#au-ablauf #ph-abschnitte"); ruhe(pg)
        R = pg.locator('#au-ablauf .an-gruppe:not([data-gruppe^="phase-"]) .an-abschnitte a').evaluate_all("l => l.map(a => a.getAttribute('href').split('/').pop())")
        L.pruefe(all(x in R for x in ("uebersicht", "zeiten", "material", "aufgaben")) and pg.locator("#au-internzeile").count() == 0, "interner Auftrag mit einem Vorgang: Auftragsdaten · Zeiten · Material · Aufgaben in der Leiste erreichbar", R)
        A = pg.locator("#ph-abschnitte a[data-abschnitt]").evaluate_all("l => l.map(a => a.dataset.abschnitt)")
        L.pruefe(not any(x in A for x in ("zeiten", "material", "aufgaben")), "Phasenreiter ohne Zeiten, Material, Aufgaben", A)
        pg.evaluate("h => { location.hash = h; }", "#/auftrag/%s/phase-%s/zeiten" % (au, pid)); warte(pg, "location.hash === '#/auftrag/%s/zeiten/%s'" % (au, pid))
        L.gut("alter Abschnitt Zeiten der Phase → Auftrag › Zeiten, gefiltert auf die Phase")
        # ---------- In der IBN pausieren → Auftrag › Zeiten mit Phase „Inbetriebnahme“
        pg.goto(U.host + "/#/auftrag/%s/phase-%s" % (au, pid)); pg.wait_for_selector('.titelzeile [data-a="voPause"], #ph-knoepfe [data-a="voPause"]'); ruhe(pg)
        pg.locator('[data-a="voPause"]').first.click(); pg.wait_for_selector("dialog[open] #vs-std"); ok(pg); ruhe(pg)
        vo = {k: v for k, v in hol(pg, au).items() if k.startswith("vo_")}
        L.pruefe(len(vo) == 1 and list(vo.values())[0].get("vorgang") == pid and list(vo.values())[0].get("bis"), "Zeit vor Ort am Auftrag trägt die Phase, Pausieren behält sie", vo)
        pg.goto(U.host + "/#/auftrag/%s/zeiten" % au); pg.wait_for_selector("#vo-zeiten-karte"); ruhe(pg)
        L.pruefe("Inbetriebnahme" in pg.inner_text("#vo-zeiten-karte table.vo-zeiten tbody") and "Inbetriebnahme" in pg.inner_text("#au-stundenliste"), "Auftrag › Zeiten: Eintrag und gebuchte Stunden mit Phase „Inbetriebnahme“",
                 pg.inner_text("#au-abschnitt")[:300])
        # ---------- Störung als Phase desselben Auftrags, Material in der Phase erfassen
        pg.evaluate("async au => { const e = await import('./js/einsatz.js'); e.einsatzNeu('a1', { art: 'stoerung', auftrag: au, titel: 'Melder klemmt' }); }", au)   # nicht warten: der Dialog bleibt offen
        pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "location.hash.includes('/phase-') && !location.hash.includes('phase-%s')" % pid)
        sid = vorgang_offen(pg); ruhe(pg)
        L.pruefe(hol(pg, sid).get("auftrag") == au and len([x for x in liste(pg, "auftrag")]) == 1, "Störung als Phase desselben (internen) Auftrags, kein neuer Auftrag", hol(pg, sid).get("auftrag"))
        pg.goto(U.host + "/#/auftrag/%s/material/%s" % (au, sid)); pg.wait_for_selector('[data-a="buLieferung"]'); ruhe(pg)
        pg.locator('[data-a="buLieferung"]').first.click(); pg.wait_for_selector("dialog[open] #bl-menge")
        L.pruefe(pg.input_value("dialog[open] #bl-vorgang") == sid, "Material erfassen: Phase mit der gefilterten Phase vorbelegt", pg.input_value("dialog[open] #bl-vorgang"))
        pg.select_option("dialog[open] #bl-pid", "-") if pg.locator("dialog[open] #bl-pid option[value='-']").count() else None
        pg.fill("dialog[open] #bl-text", "Melderkopf"); pg.fill("dialog[open] #bl-menge", "2"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        B = [x for x in liste(pg, "buchung") if x.get("typ") != "stunde"]
        L.pruefe(len(B) == 1 and B[0].get("vorgang") == sid, "Buchung mit Phase der Störung", B)
        pg.goto(U.host + "/#/auftrag/%s/material" % au); pg.wait_for_selector("#au-materialliste"); ruhe(pg)
        L.pruefe("Störungseinsatz" in pg.inner_text("#au-materialliste"), "Auftrag › Material: Spalte Phase „Störungseinsatz“", pg.inner_text("#au-materialliste")[:200])
        pg.select_option("#au-phasenfilter select", pid); warte(pg, "location.hash.endsWith('/material/%s')" % pid); ruhe(pg)
        L.pruefe(pg.locator("#au-materialliste").count() == 0, "Filter Inbetriebnahme: das Material der Störung steht nicht darin")
        # ---------- Bericht: Eintrag ohne Phase steht am Auftrag
        pg.goto(U.host + "/#/auftrag/%s/bericht" % au); pg.wait_for_selector('[data-a="auBerichtNeu"]'); ruhe(pg)
        pg.click('[data-a="auBerichtNeu"]'); pg.wait_for_selector("dialog[open] #be-text"); pg.fill("dialog[open] #be-text", "Kunde informiert"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        be = [v for k, v in hol(pg, au).items() if k.startswith("be_")]
        L.pruefe(len(be) == 1 and be[0]["text"] == "Kunde informiert" and not be[0].get("vorgang"), "Bericht: neuer Eintrag ohne Phase am Auftrag (be_<id>)", be)
        L.pruefe("ohne Schritt" in pg.inner_text("#au-berichtliste") and "Kunde informiert" in pg.inner_text("#au-berichtliste"), "Bericht zeigt den Eintrag mit „ohne Phase“")
        # ---------- Aufgaben am Auftrag mit Phase
        pg.goto(U.host + "/#/auftrag/%s/aufgaben/%s" % (au, sid)); pg.wait_for_selector('[data-a="agNeu"]'); ruhe(pg)
        pg.click('[data-a="agNeu"]'); pg.wait_for_selector("dialog[open] #ag-titel"); pg.fill("dialog[open] #ag-titel", "Ersatzmelder bestellen")
        L.pruefe(pg.input_value("dialog[open] #ag-vorgang") == sid, "Aufgabe: Phase vorbelegt")
        ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        AG = liste(pg, "aufgabe")
        L.pruefe(len(AG) == 1 and AG[0].get("vorgang") == sid and AG[0].get("auftrag") == au, "Aufgabe gehört dem Auftrag, mit Phase", AG)
        # ---------- „Gesamt“ leitet auf Zeiten um
        pg.evaluate("h => { location.hash = h; }", "#/auftrag/%s/gesamt" % au); warte(pg, "location.hash === '#/auftrag/%s/zeiten'" % au); L.gut("#/auftrag/<id>/gesamt → Zeiten")
        # ---------- 1b.4: Folgephase aus der IBN, Links in die Auftragsansicht, keine Errichtung
        # Teil F (19.12.2026, gewollte Änderung): wo die Ablaufleiste steht, wird ein weiterer Schritt über ihr „＋“ angelegt (ein Weg statt zwei);
        # „＋ Schritt“ im Schrittkopf gibt es nur noch ohne Ablaufleiste. Der Schritt entsteht im Stand „geplant“, die Seite bleibt.
        pg.goto(U.host + "/#/auftrag/%s/phase-%s/ueberblick" % (au, pid)); pg.wait_for_selector('#au-ablauf #al-neu'); ruhe(pg)
        L.pruefe(pg.locator("#ph-folge").count() == 0, "Schrittkopf ohne zweites „＋ Schritt“, wenn die Ablaufleiste es anbietet")
        n_au = len(liste(pg, "auftrag"))
        pg.click('#al-neu'); pg.wait_for_selector("dialog[open] #vg-art")
        L.pruefe(pg.locator('dialog[open] #vg-art option[value="errichtung"]').count() == 0, "neuer Schritt: „Errichtung“ nicht wählbar")
        pg.select_option("dialog[open] #vg-art", "unterweisung"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        uw = [x for x in liste(pg, "einsatz") if x.get("art") == "unterweisung"]
        L.pruefe(len(uw) == 1 and uw[0].get("auftrag") == au and len(liste(pg, "auftrag")) == n_au, "Unterweisung aus der IBN: Schritt im selben Auftrag, kein neuer Auftrag", uw)
        pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#haupt h1"); ruhe(pg)
        H = pg.locator("#haupt a[href]").evaluate_all("l => l.map(a => a.getAttribute('href'))")
        L.pruefe(any(h.startswith("#/auftrag/%s" % au) for h in H) and not any(h.startswith(("#/ibn/", "#/pruefung/", "#/einsatz/")) for h in H), "Mein Bereich verlinkt den Auftrag (29.12.2026: nicht mehr je Vorgang)", [h for h in H if "phase" in h or h.startswith(("#/ibn", "#/pr", "#/ei"))])
        pg.goto(U.host + "/#/anlage/a1/pruefungen"); pg.wait_for_selector("#haupt h1"); ruhe(pg)
        H = pg.locator("#haupt a.b.mini[href]").evaluate_all("l => l.map(a => a.getAttribute('href'))")
        L.pruefe("#/auftrag/%s/phase-%s" % (au, pid) in H and "#/auftrag/-/phase-w1" in H, "Anlage › Prüfungen verlinkt in die Auftragsansicht (ohne Auftrag: Rahmen)", H)
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.select_option('[data-c="auFilter"]', "intern"); ruhe(pg)
        L.pruefe(pg.locator('#vgtab [data-t="errichtung"]').count() == 0 and pg.locator("table.k-auftrag .za-schritt .heute-kette").count() == 1 and pg.locator("table.k-auftrag .za-schritt .heute-kette > span").count() >= 3, "Vorgänge › Aufträge: Schritte als Punkte in der Zeile, kein Reiter Errichtung", pg.inner_text("table.k-auftrag"))
        # ---------- Vorgang ohne Auftrag: Rahmen, keine Schreiboperation
        vor = pg.evaluate(ANZAHL)
        pg.goto(U.host + "/#/pruefung/w1"); warte(pg, "location.hash.startsWith('#/auftrag/-/phase-w1')"); pg.wait_for_selector("#au-ohne"); ruhe(pg)
        nach = pg.evaluate(ANZAHL)
        L.pruefe(vor == nach, "älterer Vorgang ohne Auftrag: Rahmen „Vorgang ohne Auftrag“, Öffnen schreibt nichts", [vor, nach])
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
