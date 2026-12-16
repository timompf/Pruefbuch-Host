"""Browsertest P3.2 (Auftrag 15.12.2026, Spec P3 „Erkennung toleranter machen“): Melder-Import erkennt Hekatron und Hertek mit Tabulator,
nicht erkannte Dateien bekommen eine Meldung mit dem erwarteten Export und dem Verweis aufs Wiki (auch die Meldung des Servers);
eine .mdb im Dialog „Ereignisspeicher importieren“ nennt, wohin sie gehört (Review P3.1).
Aufruf: python3 tests/browser_import_hilfe.py   (Server im Temp-Ordner über tests/ibn_helfer.py; alle Dateien erfunden)"""
import sys, os, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright, HIER

L = Lauf("Import-Hilfe")
BSP = os.path.join(HIER, "beispieldaten")
TMP = tempfile.mkdtemp()


def datei(name, inhalt):
    p = os.path.join(TMP, name)
    open(p, "wb").write(inhalt if isinstance(inhalt, bytes) else inhalt.encode("utf-8"))
    return p


def vorschau(pg, pfad):
    pg.locator("dialog[open] #mi-vorschau").evaluate("e => e.innerHTML = ''")
    pg.set_input_files("dialog[open] #mi-datei", pfad)
    pg.wait_for_selector("dialog[open] #mi-vorschau > *")
    return pg.locator("dialog[open] #mi-vorschau").inner_text()


U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1/technik"); pg.wait_for_selector("#tinhalt")
        pg.evaluate("async () => { (await import('./js/importe.js')).melderImportDialog('a1'); }"); pg.wait_for_selector("dialog[open] #mi-datei")
        t = vorschau(pg, os.path.join(BSP, "hekatron_subscriber_tab.txt"))
        L.pruefe("Hekatron" in t and "MG" in t, "Hekatron-Teilnehmerdaten mit Tabulator erkannt", t[:200])
        t = vorschau(pg, os.path.join(BSP, "hertek_teilnehmer_tab.txt"))
        L.pruefe("Hertek" in t, "Hertek-Teilnehmer mit Tabulator erkannt", t[:200])
        t = vorschau(pg, datei("integral.txt", "Integral Analysis\nBericht ohne Tabelle\n"))
        L.pruefe("Integral Analysis › Teilnehmerdaten" in t and "Wiki › Import: Hekatron" in t, "Hekatron-Spur: Meldung nennt den Teilnehmerdaten-Export", t)
        t = vorschau(pg, datei("liste.txt", "Hallo\nnichts Bekanntes\n"))
        L.pruefe("Esser" in t and "INSPIRE" in t and "Anleitung: Wiki › Anlagendaten importieren" in t, "ohne Spur: Kurzliste der Exporte und Verweis auf den Überblick", t)
        t = vorschau(pg, datei("notifier.xls", '"Adresse:"\t"Gruppennummer:"\nkaputt\n'))
        L.pruefe("Anleitung: Wiki › Anlagendaten importieren" in t, "Meldung des Servers (melderquelle) mit Verweis aufs Wiki", t)
        pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")
        # Ereignisspeicher-Dialog: .mdb → eigene Meldung statt zeilenweiser Auswertung
        pg.evaluate("async () => { (await import('./js/importe.js')).ereignisImportDialog('a1'); }"); pg.wait_for_selector("dialog[open] #ei-datei")
        L.pruefe(".mdb" in (pg.get_attribute("dialog[open] #ei-datei", "accept") or ""), "Dateiauswahl im Ereignisspeicher-Dialog bietet .mdb an")
        pg.set_input_files("dialog[open] #ei-datei", datei("projekt.mdb", b"\x00\x01\x00\x00Standard Jet DB\x00" + b"\x00" * 200))
        pg.wait_for_selector("dialog[open] #ei-info .fehler")
        t = pg.locator("dialog[open] #ei-info").inner_text()
        L.pruefe("Access-Datenbank" in t and "keine Ereignisse" in t, ".mdb im Ereignisspeicher-Dialog: Meldung „Access-Datenbank … keine Ereignisse“", t)
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
