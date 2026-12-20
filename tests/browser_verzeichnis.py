"""Browsertest Lastenheft 16.12.2026 (2.5 D3/D4, Task 2.10): Verzeichnisse – oben „Angaben“, unten die Protokollansicht in voller Breite,
Zeilen per Ziehgriff verschieben, ▲/▼, Sortieren nach Spalte (auf, ab, Original), Leerzeilen trennen Abschnitte; bei 1280 px keine
waagerechte Rollleiste. Aufruf: python tests/browser_verzeichnis.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, speichere, ok, sync_playwright

L = Lauf("Verzeichnisse: Zeilen verschieben und sortieren")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        pg.evaluate("localStorage.setItem('dk-vorschau-offen', '1')")   # 20.12.2026: Vorschau im Editor ist eingeklappt; dieser Test prüft sie
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        kopf = ["MG", "Melder", "Art", "Ort", "Etage", "Bereich", "Ring", "Bemerkung"]
        Z = [["10", "1-3", "OM", "Flur Nord mit langem Text der umbrechen muss", "EG", "A", "1", ""], ["9", "1-2", "HFM", "Treppe", "EG", "A", "1", ""],
             ["", "", "", "", "", "", "", ""], ["2", "1", "OM", "Lager", "OG", "B", "2", ""], ["1", "1-4", "OM", "Büro", "OG", "B", "2", "Zwischendecke"]]
        did = speichere(pg, "dokument", None, {"anlage": "a1", "art": "mgverz", "titel": "Meldegruppenverzeichnis", "kopf": {"kunde": "Musterbau GmbH"},
                                               "bloecke": [{"art": "kopfdaten"}, {"art": "tabelle", "kopf": kopf, "zeilen": Z}]})
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector("#dk-vorschau")
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument?.querySelector('table.daten')")
        lage = pg.evaluate("() => { const a = document.querySelector('#dk-bloecke').getBoundingClientRect(), v = document.querySelector('#dk-vorschau').getBoundingClientRect(); return [a.bottom <= v.top + 1, v.width, document.querySelector('.dokeditor').getBoundingClientRect().width]; }")
        L.pruefe(lage[0] and lage[1] >= lage[2] - 40, "Angaben oben, Protokollansicht darunter in voller Breite", lage)
        roll = pg.evaluate("() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('#dk-bloecke .tabelle-rahmen')].map(r => r.scrollWidth - r.clientWidth), (f => f.scrollWidth - f.clientWidth)(document.querySelector('#dk-vorschau').contentDocument.documentElement)]")
        L.pruefe(all(x <= 1 for x in roll), "1280 px: keine waagerechte Rollleiste (Seite, Angaben, Vorschau)", roll)
        mg = lambda: [z[0] for z in hol(pg, did)["bloecke"][1]["zeilen"]]
        # Sortieren nach MG: auf, ab, Original; die Leerzeile bleibt Abschnittstrenner
        pg.click('#dk-bloecke [data-a="dkSort"][data-s="0"]'); warte(pg, "true"); pg.wait_for_timeout(300)
        L.pruefe(mg() == ["9", "10", "", "1", "2"], "Sortieren aufsteigend je Abschnitt, „10“ nach „9“", mg())
        pg.click('#dk-bloecke [data-a="dkSort"][data-s="0"]'); pg.wait_for_timeout(300)
        L.pruefe(mg() == ["10", "9", "", "2", "1"], "zweiter Klick: absteigend", mg())
        pg.click('#dk-bloecke [data-a="dkSort"][data-s="0"]'); pg.wait_for_timeout(300)
        L.pruefe(mg() == [z[0] for z in Z], "dritter Klick: Originalreihenfolge", mg())
        # ▲/▼
        pg.click('#dk-bloecke [data-a="dkZeileRunter"][data-r="0"]'); pg.wait_for_timeout(300)
        L.pruefe(mg() == ["9", "10", "", "2", "1"], "▼ verschiebt eine Zeile", mg())
        # Ziehen: Zeile 5 (MG 1) an Position 1
        g = pg.locator('#dk-bloecke [data-zieh][data-r="4"]').bounding_box(); t = pg.locator('#dk-bloecke tr[data-r="0"]').bounding_box()
        pg.mouse.move(g["x"] + g["width"] / 2, g["y"] + g["height"] / 2); pg.mouse.down()
        pg.mouse.move(t["x"] + 40, t["y"] + 4, steps=8); pg.mouse.up(); pg.wait_for_timeout(400)
        L.pruefe(mg() == ["1", "9", "10", "", "2"], "Ziehen am Griff ⠿ verschiebt die Zeile (Leerzeile wandert mit)", mg())
        warte(pg, "[...document.querySelector('#dk-vorschau').contentDocument.querySelectorAll('table.daten tbody tr')].map(r => r.cells[0].textContent.trim()).join(',') === '1,9,10,,2'")
        L.gut("Vorschau zeigt dieselbe Reihenfolge")
        L.pruefe(hol(pg, did).get("handfolge") is True, "Handreihenfolge am Dokument vermerkt")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
