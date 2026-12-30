"""Browsertest 1.7.0 (A3): Melderimport in den Entwurf der Inbetriebnahme – Vorschau Bestand/neu/entfällt, Anlage bleibt unverändert,
wiederholter Import ändert nichts. Aufruf: python tests/browser_ibn_import.py"""
import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, ibn_starten, sync_playwright, expect, HIER, ibn_zu, speichere

TMP = tempfile.mkdtemp()
L = Lauf("IBN-Import")
U = aufbauen()
BSP = os.path.join(HIER, "beispieldaten")
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        pid = ibn_starten(pg)
        ibn_zu(pg, "anlage"); pg.click('#ia-reiter [data-r="mg"]'); pg.wait_for_selector("#ia-matrix")

        def importieren(datei):
            pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", os.path.join(BSP, datei))
            pg.wait_for_selector("#mi-ibn"); t = pg.locator("#mi-ibn").inner_text(); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); return t

        t = importieren("erweiterung_hekatron.csv")
        L.pruefe("3 Bestand" in t and "1 neu" in t and "0 entfällt" in t, "Vorschau „3 Bestand · 1 neu“", t)
        L.pruefe(len(hol(pg, "a1")["gruppen"][0]["melder"]) == 3, "a.gruppen bleibt unverändert")
        pr = hol(pg, pid); L.pruefe(pr["eg_1"]["melder"]["4"]["status"] == "neu", "Melder 1/4 als neu im Entwurf")
        vorher = hol(pg, pid)["eg_1"]
        t = importieren("erweiterung_hekatron.csv")
        L.pruefe("0 neu" in t, "zweiter Import → 0 neu", t)
        L.pruefe(hol(pg, pid)["eg_1"] == vorher, "zweiter Import ändert den Entwurf nicht")
        t = importieren("erweiterung_hekatron_ohne3.csv")
        L.pruefe("1 entfällt" in t, "Datei ohne einen Bestandsmelder → 1 entfällt", t)
        expect(pg.locator('#ia-matrix [data-k="1/3"]')).to_have_class(__import__("re").compile("ent-entfaellt")); L.gut("Melder 1/3 als entfällt markiert")

        # 30.12.2026: Neues an bekannter Stelle kommt ohne Kennzeichnung in die Inbetriebnahme, Bestand bleibt draußen
        def datei(name, zeilen):
            f = os.path.join(TMP, name); open(f, "w", encoding="utf-8").write('"Nummer";"Typ";"TZ/Ring/Pos";"Betriebszeit";"Seriennummer"\n' + "\n".join('"Gruppe 1/%d";"MTD 533X";"1/1/%d";"%s";"%s"' % z for z in zeilen)); return f
        speichere(pg, "anlage", "a1", {"gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "melder": [{"nr": 1, "alter": "03.15", "ort": "Raum 1"}, {"nr": 2, "alter": "03.15"}, {"nr": 3}, {"nr": 5}]}],
                                       "teilnehmer": [{"zentrale": "1", "ring": "1", "pos": 3, "adresse": "3", "rolle": "melder", "mg": 1, "nr": 3, "seriennr": "A3"}]})
        speichere(pg, "pruefung", pid, {"eg_1": None}); pg.reload(); pg.wait_for_selector("#ia-reiter"); pg.click('#ia-reiter [data-r="mg"]'); pg.wait_for_selector("#ia-matrix")
        neu = datei("tausch.csv", [(1, 1, "0 Jahre", ""), (2, 2, "11 Jahre", ""), (3, 3, "", "B3"), (4, 4, "0 Jahre", ""), (5, 5, "", "")])
        pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", neu); pg.wait_for_selector("#mi-ibn"); t = pg.inner_text("#mi-ibn")
        L.pruefe("2 Bestand" in t and "3 neu" in t and "davon 2 an bekannter Stelle" in t, "Alter und Seriennummer: zwei Melder an bekannter Stelle als neu erkannt", t)
        L.pruefe("1 Melder ohne Vergleich" in pg.inner_text("#mi-vorschau") and not pg.is_checked("#mi-neu"), "ohne Vergleich bleibt Bestand vorgewählt")
        pg.check("#mi-neu"); pg.wait_for_function("document.querySelector('#mi-ibn').innerText.includes('0 Bestand')"); L.pruefe(pg.is_checked('[data-mineu="1"]'), "Haken für alle wählt die Gruppe mit")
        pg.uncheck('[data-mineu="1"]'); pg.wait_for_function("document.querySelector('#mi-ibn').innerText.includes('2 Bestand')"); L.pruefe(not pg.is_checked("#mi-neu"), "Haken der Gruppe entfernt, Haken für alle folgt")
        ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); m = hol(pg, pid)["eg_1"]["melder"]
        L.pruefe([m[k]["status"] for k in "12345"] == ["neu", "bestand", "neu", "neu", "bestand"] and m["1"]["ort"] == "Raum 1" and m["1"]["alter"] != "03.15" and m["4"].get("alter"), "Entwurf: neu statt getauscht, Ort bleibt, Alter aus der Datei", m)
        pg.click('#ia-matrix [data-k="1/1"]'); expect(pg.locator('#ia-matrix [data-k="1/1"]')).to_have_attribute("data-status", "bestand"); L.pruefe(hol(pg, pid)["eg_1"]["melder"]["1"]["alter"] == "03.15", "Klick setzt zurück in den Bestand")
        pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", neu); pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe(hol(pg, pid)["eg_1"]["melder"]["1"]["status"] == "bestand", "zweiter Import holt Zurückgesetztes nicht wieder")
        ibn_zu(pg, "pruefung"); pg.wait_for_selector("#ip-matrix"); L.pruefe(pg.locator("#ip-matrix .mz").count() == 2, "Melder prüfen zeigt nur die neuen", pg.locator("#ip-matrix .mz").count())
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
