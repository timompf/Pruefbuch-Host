"""Browsertest – Plausibilität bei vorhandenen Daten, Revision und fehlenden Rechten (Gegenprüfung 27.12.2026):
Prüfungen der Eingaben sperren keine älteren Datensätze, abgeschlossene Vorgänge behalten ihr Datum, Zusammengehöriges endet auch ohne Terminrecht zusammen.
Aufruf: python tests/browser_plausi_altdaten.py"""
import sys, os, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, technik_frei
from plausi_helfer import abschnitt_fuer, auf, fehler, zu, fuell

L = Lauf("Plausibilität bei vorhandenen Daten")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
HEUTE = datetime.date.today(); T = lambda n: (HEUTE + datetime.timedelta(days=n)).isoformat()
au = lambda nr, **f: {"anlage": "a1", "anlagen": ["a1"], "nummer": nr, "titel": "Auftrag " + nr, "datum": T(-20), "status": "Beauftragt", "techniker": "Ada Admin", "positionen": [], **f}
es = lambda auid, **f: {"anlage": "a1", "auftrag": auid, "art": "instandsetzung", "titel": "Instandsetzung", "datum": T(-6), "techniker": "Ada Admin", "status": "offen", "arbeiten": "Melder getauscht", "ergebnis": "Anlage voll funktionsfähig",
    "us_papier_techniker": {"zeit": T(0), "von": "Ada Admin"}, "us_papier_kunde": {"zeit": T(0), "von": "Ada Admin"}, **f}
melder = lambda n: [{"nr": i} for i in range(1, n + 1)]
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "melder": melder(20)}, {"id": "g2", "mg": 2, "typ": "hand", "art": "DKM", "melder": melder(2)}],
                     "netz": [{"id": "n1", "ort": "Technik", "anz": "2", "ah": "17 Ah", "einbau": "2020-01-01"}]}, weitere=(
    E("k2", "kunde", {"name": "Altkunde GmbH", "nr": "77", "strasse": "Weg 2", "plz": "1234", "ort": "Ort", "email": "keine"}),
    E("o2", "objekt", {"name": "Altobjekt", "kunde": "k2", "strasse": "Weg 2", "plz": "12345", "ort": "Ort", "hname": "Paul Pförtner", "htel": "0123 4"}),
    E("a3", "anlage", {"objekt": "o2", "kunde": "k2", "typ": "BMA", "bez": "Halle 1", "anr": "X-1", "gruppen": []}),
    E("auA", "auftrag", au("P-1", vo_x1={"datum": T(-1), "von": "10:00", "bis": "10:00", "techniker": "Ada Admin"})), E("auB", "auftrag", au("P-2")),
    E("eZu", "einsatz", es("auA", geplantAm=T(-6), status="abgeschlossen", protokoll="<p>x</p>")),
    E("eRev", "einsatz", es("auA", geplantAm=T(-6), status="abgeschlossen", protokoll="<p>x</p>")),
    E("eOff", "einsatz", es("auA", geplantAm=T(-6), behoben=["mNeu"])),
    E("mNeu", "mangel", {"anlage": "a1", "text": "Melder lose", "art": "Defekt", "datum": T(-2), "status": "offen", "bezug": {"typ": "frei"}}),
    E("tV", "termin", {"anlage": "a1", "auftrag": "auA", "vorgang": "eOff", "art": "Instandsetzung", "datum": T(-1), "techniker": "Tom Tech"}),
    E("tA", "termin", {"anlage": "a1", "auftrag": "auB", "art": "Besprechung", "datum": T(-1), "techniker": "Ada Admin"}),
    E("pL", "pruefung", {"anlage": "a1", "art": "Wartung", "jahr": HEUTE.year, "quartal": 1, "datum": T(0), "tage": [T(0)], "techniker": ["Ada Admin"], "status": "laufend", "kopf": {}, "punkte": {}, "netz": {}, "steuer": {}, "geraete": {}, "abgestellt": {}}),
))
abschnitt = abschnitt_fuer(L)
START = "async id => (await import('./js/vorortui.js')).vorgangStarten('einsatz', id)"

try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)
        gehe = lambda h, s: (zu(pg), pg.goto(U.host + "/#" + h), pg.wait_for_selector(s))

        with abschnitt(pg, "Datum eines Schritts"):
            for eid, was in (("eZu", "abgeschlossener Einsatz"), ("eRev", "Einsatz in Revision")):
                if eid == "eRev": speichere(pg, "einsatz", eid, {"status": "offen", "rev": {"nr": 2, "grund": "", "von": "Ada Admin", "basis": {}}})
                pg.evaluate(START, eid); L.pruefe(hol(pg, eid)["datum"] == T(-6), was + " behält beim Starten sein Datum", hol(pg, eid)["datum"])
        with abschnitt(pg, "Einsatz abschließen ohne Terminrecht"):
            gehe("/auftrag/auA/phase-eOff/bericht", '[data-a="esAbschluss"]')
            pg.evaluate("async () => { const S = (await import('./js/speicher.js')).S; S.benutzer.rolle = 'Techniker'; S.benutzer.rechte = { termine: 'keine' }; }")
            pg.locator('[data-a="esAbschluss"]').last.click(); pg.wait_for_selector("dialog[open]"); t = pg.inner_text("dialog[open]")
            L.pruefe("Tag, an dem der Schritt angelegt wurde" in t, "Rückfrage weist auf das Datum der Planung hin", t)
            ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
            L.pruefe(hol(pg, "eOff")["status"] == "abgeschlossen" and hol(pg, "tV").get("erledigt") is True, "Termin des Schritts ist auch ohne Terminrecht erledigt", hol(pg, "tV").get("erledigt"))
            L.pruefe(hol(pg, "mNeu")["behoben"]["datum"] == T(-2), "Mangel nicht vor dem Feststellen behoben", hol(pg, "mNeu").get("behoben"))
            pg.evaluate("async () => { const S = (await import('./js/speicher.js')).S; S.benutzer.rolle = 'Administrator'; S.benutzer.rechte = null; }")
        with abschnitt(pg, "Auftrag über „Bearbeiten“ abschließen"):
            gehe("/auftrag/auB", "#au-kennzahlen"); auf(pg, ["anlage.js:auftragDialog", ["auB", "a1"]])
            s = pg.locator('dialog[open] [data-k="status"]'); s.select_option(index=s.locator("option").count() - 1); f = fehler(pg); pg.wait_for_timeout(700); zu(pg)
            L.pruefe(hol(pg, "tA").get("erledigt") is True, "vergangener Termin erledigt, wenn der Auftrag über „Bearbeiten“ fertig wird", [f, hol(pg, "auB")["status"]])
        with abschnitt(pg, "Kunde und Objekt aus älteren Beständen"):
            auf(pg, ["app.js:kundeBearbeiten", ["k2"]]); fuell(pg, telefon="0123 5") if pg.locator('dialog[open] [data-k="telefon"]').count() else fuell(pg, ort="Neuort"); f = fehler(pg); zu(pg)
            L.pruefe(not f, "unveränderte E-Mail „keine“ und PLZ sperren das Speichern nicht", f)
            auf(pg, ["app.js:kundeBearbeiten", ["k2"]]); fuell(pg, plz="12345", email="a@example.org; b@example.org"); f = fehler(pg); zu(pg); L.pruefe(not f and "b@" in hol(pg, "k2")["email"], "mehrere E-Mail-Adressen erlaubt", f)
            auf(pg, ["app.js:kontaktDialog", ["o2", -1]]); fuell(pg, nachname="Pforte"); pg.locator('dialog[open] [data-k="haupt"]').uncheck(); f = fehler(pg); zu(pg)
            L.pruefe(hol(pg, "o2").get("hname") == "Paul Pförtner" and len(hol(pg, "o2")["kontakte"]) == 1, "vorhandener Hauptansprechpartner bleibt, wenn eine weitere Person dazukommt", [f, hol(pg, "o2").get("hname")])
        with abschnitt(pg, "Wartung: Ladespannung"):
            N = {"id": "n1", "ort": "Technik", "anz": "1", "ub": "12", "einbau": T(-30)}
            speichere(pg, "anlage", "a1", {"netz": [N]}); speichere(pg, "pruefung", "pL", {"netz": {"n1": {"ul": "14,5"}}}); gehe("/pruefung/pL/netz", ".karte.netzteil"); t = pg.inner_text(".karte.netzteil")
            L.pruefe(t.count("Ladespannung 14,5") == 1 and "13,4 bis 13,9" in t, "Ladespannung wird einmal und mit einer Grenze gemeldet", t)
            speichere(pg, "anlage", "a1", {"netz": [{**N, "ulv": "14,4–14,6"}]}); pg.wait_for_timeout(200); t = pg.inner_text(".karte.netzteil")
            L.pruefe("Ladespannung 14,5" not in t, "eingetragene Ladespannung laut Hersteller: kein Hinweis", t)
            speichere(pg, "anlage", "a1", {"netz": [{"id": "n1", "ort": "Technik", "anz": "2", "ah": "17 Ah", "einbau": "2020-01-01"}]})
        with abschnitt(pg, "Wartung: Vertragsjahr"):
            gehe("/pruefung/pL/kopf", '#kopff [data-k="jahr"]'); s = pg.locator('#kopff [data-k="jahr"]')
            if s.locator('option[value=""]').count(): s.select_option("")
            pg.wait_for_timeout(200); L.pruefe(hol(pg, "pL")["jahr"] == HEUTE.year, "Vertragsjahr lässt sich nicht leeren", hol(pg, "pL")["jahr"]); speichere(pg, "pruefung", "pL", {"status": "abgebrochen"})
        with abschnitt(pg, "Zeit vor Ort mit gleichem Beginn und Ende"):
            auf(pg, ["A.voBearb", {"art": "auftrag", "id": "auA", "e": "x1"}]); f = fehler(pg); zu(pg); L.pruefe(not f, "unveränderte Zeiten sperren das Speichern nicht", f)
            auf(pg, ["A.voBearb", {"art": "auftrag", "id": "auA", "e": "x1"}]); fuell(pg, bis="09:00"); f = fehler(pg); zu(pg); L.pruefe("Ende" in f, "geändertes Ende vor dem Beginn weiter abgewiesen", f)
        with abschnitt(pg, "Technik aus älteren Beständen"):
            gehe("/anlage/a1/technik/netz", "#an-haupt"); technik_frei(pg, "a1"); auf(pg, ["anlage.js:listenDialog", ["netz", "Netzteil", [["ort", "Ort", "text"], ["anz", "Anzahl", "text"], ["ah", "Nennkapazität", "text"]], 0]])
            fuell(pg, ort="Technik EG"); f = fehler(pg); L.pruefe(not f and hol(pg, "a1")["netz"][0]["ort"] == "Technik EG", "unveränderter Altwert „17 Ah“ sperrt das Speichern nicht", f); zu(pg)
            auf(pg, ["anlage.js:listenDialog", ["netz", "Netzteil", [["ah", "Nennkapazität", "text"]], 0]]); fuell(pg, ah="viel"); L.pruefe("Zahl" in fehler(pg), "geänderter Wert wird weiter geprüft"); zu(pg)
            gehe("/anlage/a1/technik/gruppen", '#mg-auswahl [data-w="typ"], [data-c="mgAlle"]'); pg.locator('[data-c="mgAlle"]').check()
            pg.click('#mg-auswahl [data-w="typ"]'); pg.wait_for_selector("dialog[open]"); pg.locator("dialog[open] #ma-typ").select_option("hand"); f = fehler(pg)
            L.pruefe("Normgrenze" in f or "MG 1" in f, "Sammeländerung fragt bei unpassender Art nach", f); f = fehler(pg)
            L.pruefe("Normgrenze" in f and "MG 1" in f, "Sammeländerung fragt bei überschrittener Normgrenze nach", f); zu(pg)
            pg.click('#mg-auswahl [data-w="typ"]'); pg.wait_for_selector("dialog[open]"); pg.locator("dialog[open] #ma-art").select_option("ORM"); f = fehler(pg); pg.wait_for_timeout(200); zu(pg)
            L.pruefe(not f and [g["typ"] for g in hol(pg, "a1")["gruppen"]] == ["auto", "auto"], "Sammeländerung: Art der Gruppe folgt dem Meldertyp", [f, [g["typ"] for g in hol(pg, "a1")["gruppen"]]])
        with abschnitt(pg, "Dokument aus Vorlage"):
            import io, zipfile
            w = io.BytesIO(); z = zipfile.ZipFile(w, "w"); z.writestr("word/document.xml", '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Hinweis aus der Vorlage</w:t></w:r></w:p></w:body></w:document>'); z.close()
            tabelle = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten", "servex_kundenliste.xlsx"), "rb").read()
            for name, inhalt in (("Muster.docx", w.getvalue()), ("Liste.xlsx", tabelle)):
                gehe("/anlage/a1/dokumente", '[data-a="dkVorlage"]')
                with pg.expect_file_chooser() as fc: pg.click('[data-a="dkVorlage"]')
                fc.value.set_files({"name": name, "mimeType": "application/octet-stream", "buffer": inhalt}); pg.wait_for_timeout(1200)
                dk = [d for d in liste(pg, "dokument") if d.get("vorlage") == name]
                L.pruefe(len(dk) == 1 and dk[0]["bloecke"], f"„Vorlage einlesen“ legt aus {name} ein Dokument an", [dk, pg.fehler[-1:]])
        L.pruefe(not pg.fehler, "keine Fehler im Browser", pg.fehler[:3])
        b.close()
finally:
    U.ende()
L.ende()
