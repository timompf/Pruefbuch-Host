"""Browsertest: Blockschaltbild aus einer Datei von BuildWatch einlesen (Dokumentation der Anlage), im Editor ändern, falsche Datei abweisen.
Aufruf: python tests/browser_buildwatch.py"""
import os, sys, json, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, liste, sync_playwright, HIER

L = Lauf("Blockschaltbild aus BuildWatch")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1400)
        pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector('[data-a="dkBuildWatch"]')

        def waehlen(datei):
            with pg.expect_file_chooser() as fc:
                pg.click('[data-a="dkBuildWatch"]')
            fc.value.set_files(datei)
        falsch = os.path.join(tempfile.mkdtemp(), "x.json")
        with open(falsch, "w") as f:
            json.dump({"format": "anders"}, f)
        waehlen(falsch); pg.wait_for_selector("text=keine Blockschaltbild-Datei aus BuildWatch")
        L.pruefe(not [d for d in liste(pg, "dokument") if d.get("art") == "blockschaltbild"], "falsche Datei wird abgewiesen, kein Dokument")
        waehlen(os.path.join(HIER, "beispieldaten", "buildwatch_blockschaltbild.json")); pg.wait_for_selector("#bsb-svg svg")
        D = [d for d in liste(pg, "dokument") if d.get("art") == "blockschaltbild"]
        L.pruefe(len(D) == 1 and D[0]["titel"] == "Strangschema" and len(D[0]["bloecke"]) == 5, "Dokument mit fünf Blättern", D and len(D[0]["bloecke"]))
        text = pg.locator("#bsb-svg").inner_text() + pg.locator("#bsb-svg").inner_html()
        L.pruefe(all(x in text for x in ("Ring 1", "Stich 2", "KO01", "EMZ 1", "Integral IP MX")), "Ringe, Stiche und Geräte stehen im Bild")
        pg.locator('#bsb-svg .ringname[data-ring="1|2"]').click(); pg.wait_for_selector("dialog[open]")
        L.pruefe("Stich 2" in pg.inner_text("dialog[open]") and "Nummer des Stichs" in pg.inner_text("dialog[open]"), "offene Linie lässt sich als Stich bearbeiten", pg.inner_text("dialog[open]")[:200])
        pg.fill('dialog[open] [name="nr"], dialog[open] #br-nr', "7"); pg.click('dialog[open] button[value="ok"]'); pg.wait_for_selector(".ringname >> text=Stich 7", state="attached")
        B = [d for d in liste(pg, "dokument") if d.get("art") == "blockschaltbild"][0]["bild"]
        L.pruefe(not [k for k in B["kanten"] if k.get("ring") == "1|2" and k.get("rueck")], "nach dem Ändern weiter ohne Rückleitung")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        if len(sys.argv) > 1:
            pg.screenshot(path=sys.argv[1])
        b.close()
finally:
    U.ende() if hasattr(U, "ende") else None
sys.exit(L.ende() if hasattr(L, "ende") else 0)
