"""Browsertest 1.7.0 (A3): Melderimport in den Entwurf der Inbetriebnahme – Vorschau Bestand/neu/entfällt, Anlage bleibt unverändert,
wiederholter Import ändert nichts. Aufruf: python tests/browser_ibn_import.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, ibn_starten, sync_playwright, expect, HIER, ibn_zu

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
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
