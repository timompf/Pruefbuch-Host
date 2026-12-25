"""Browsertest 20.12.2026 (Foto „Anordnung Dokument-Editor“): Bausteine des Dokument-Editors in voller Breite, Vorschau darunter einklappbar
(zu, außer beim Blockschaltbild; Zustand bleibt auf dem Gerät), Tabellenspalten nach Inhalt breit (Prüfpunkt breit, Ergebnis schmal).
Aufruf: python tests/browser_dokumenteditor_anordnung.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, speichere, sync_playwright

L = Lauf("Dokument-Editor: Anordnung")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1490)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        Z = [["Zentrale in eigenem, trockenem Raum, frei zugänglich", "OK", ""], ["BMZ fachgerecht montiert, Zuleitung gekennzeichnet", "OK", ""], ["Datum und Uhrzeit eingestellt", "OK", ""]]
        did = speichere(pg, "dokument", None, {"anlage": "a1", "art": "ibnprotokoll", "titel": "Inbetriebnahmeprotokoll", "kopf": {"kunde": "Musterbau GmbH"},
                                               "bloecke": [{"art": "kopfdaten"}, {"art": "tabelle", "titel": "Zentrale", "kopf": ["Prüfpunkt", "Ergebnis", "Bemerkung"], "zeilen": Z}]})
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector("#dk-bloecke .dk-tab")
        m = pg.evaluate("""() => { const e = document.querySelector('.dokeditor').getBoundingClientRect(), bl = document.querySelector('#dk-bloecke').getBoundingClientRect(),
            th = [...document.querySelectorAll('#dk-bloecke .dk-tab thead th')].map(t => t.getBoundingClientRect().width),
            inp = [...document.querySelectorAll('#dk-bloecke .dk-tab tbody tr:first-child input')][0];
            return { voll: bl.width >= e.width - 2, th, ganz: inp.scrollWidth <= inp.clientWidth + 1, offen: document.querySelector('#dk-vorschau-rahmen').open }; }""")
        L.pruefe(m["voll"], "Bausteine in voller Breite", m)
        L.pruefe(m["th"][1] > 2 * m["th"][2] and m["th"][2] < .2 * sum(m["th"]), "Spalte „Prüfpunkt“ breit, „Ergebnis“ schmal", m["th"])
        L.pruefe(m["ganz"], "Prüfpunkt-Text ohne Abschneiden lesbar", m)
        L.pruefe(not m["offen"], "Vorschau zunächst eingeklappt", m)
        bl = pg.locator("#dk-bloecke").bounding_box(); pg.click("#dk-vorschau-rahmen > summary")
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument?.body?.innerText.includes('Zentrale in eigenem')")
        v = pg.locator("#dk-vorschau").bounding_box()
        L.pruefe(v["y"] >= bl["y"] + bl["height"] - 1 and v["height"] > 300, "aufgeklappt: Vorschau unter den Bausteinen", (bl, v))
        pg.reload(); pg.wait_for_selector("#dk-vorschau-rahmen")
        L.pruefe(pg.evaluate("document.querySelector('#dk-vorschau-rahmen').open"), "Zustand bleibt nach Neuladen (Gerät)")
        pg.evaluate("localStorage.removeItem('dk-vorschau-offen')")
        bsb = speichere(pg, "dokument", None, {"anlage": "a1", "art": "blockschaltbild", "titel": "Blockschaltbild", "bloecke": [{"art": "text", "text": "x"}]})
        pg.goto(U.host + "/#/dokument/" + bsb); pg.wait_for_selector("#dk-vorschau-rahmen")
        L.pruefe(pg.evaluate("document.querySelector('#dk-vorschau-rahmen').open"), "Blockschaltbild: Vorschau (Zeichnung) offen")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
