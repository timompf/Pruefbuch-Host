"""Browsertest – Statistik mit Filtern, Sortierung und Sprung in die Übersicht (29.12.2026). Alle Daten erfunden.
Aufruf: python3 tests/browser_statistik.py"""
import os, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright

L, J = Lauf("Statistik: Filter, Sortierung, Sprung"), datetime.date.today().year
E = lambda rid, sorte, **f: {"id": rid, "art": sorte, "basis": 0, "felder": f}
V = dict(vertrag="Wartungsvertrag", intervall=3, start=1, soll=[True] * 4)
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "techniker": "Ada Admin", **V}, weitere=(
    E("k2", "kunde", name="Seeblick AG", nr="1002"), E("o2", "objekt", name="Hotel Seeblick", kunde="k2", ort="Kiel"),
    E("a2", "anlage", objekt="o2", kunde="k2", typ="BMA", bez="BMA Hotel", techniker="Tom Tech", **V),
    E("a3", "anlage", objekt="o2", kunde="k2", typ="RWA", bez="RWA Treppe", techniker="Tom Tech", vertrag="Wartungsvertrag", intervall=12, start=1, soll=[True, False, False, False]),
    E("a4", "anlage", objekt="o2", kunde="k2", typ="BMA", bez="BMA Anbau", techniker="Tom Tech", vertrag="Kein Wartungsvertrag", soll=[False] * 4),
    E("a5", "anlage", objekt="o2", kunde="k2", typ="BMA", bez="BMA alt", techniker="Tom Tech", ehemalig=True, vertrag="Kein Wartungsvertrag", soll=[False] * 4),
    E("a6", "anlage", objekt="o1", kunde="k1", typ="BMA", bez="BMA Lager", **V),
    # Ada prüft auch an Toms Anlage a2
    E("p1", "pruefung", anlage="a1", art="Wartung", jahr=J, quartal=1, status="abgeschlossen", datum=f"{J}-02-03", techniker=["Ada Admin"]),
    E("p2", "pruefung", anlage="a2", art="Wartung", jahr=J, quartal=1, status="abgeschlossen", datum=f"{J}-02-04", techniker=["Ada Admin", "Tom Tech"]),
    E("p3", "pruefung", anlage="a5", art="Wartung", jahr=J, quartal=2, status="abgeschlossen", datum=f"{J}-05-04", techniker=["Tom Tech"]),
    E("m1", "mangel", anlage="a2", text="Melder verschmutzt", datum=f"{J}-02-04", status="offen"), E("m2", "mangel", anlage="a2", text="Schild fehlt", datum=f"{J}-02-04", status="offen"),
    E("u1", "auftrag", anlage="a2", anlagen=["a2", "a3"], nummer="A-1", titel="Melder tauschen", status="offen", datum=f"{J}-02-10"),
))
ZEILE = "n => { const t = [...document.querySelectorAll('#se-auswertung tbody tr')].find(t => t.cells[0].textContent === n); return t ? [...t.cells].map(c => c.textContent.trim()) : null; }"

try:
    with sync_playwright() as p:
        b, pg = browser(U, p, 1366)
        stat = lambda: (pg.evaluate("() => { location.hash = '#/statistik'; }"), pg.wait_for_selector("#se-auswertung"), pg.wait_for_timeout(200))
        zeile = lambda n: pg.evaluate(ZEILE, n)
        namen = lambda: pg.locator("#se-auswertung tbody tr td:first-child").all_inner_texts()
        uebersicht = lambda: (pg.wait_for_selector("#ue-wahl"), sorted(pg.evaluate("[...document.querySelectorAll('table.ue tbody tr')].map(t => t.dataset.anlage)")))[1]
        wert = lambda c: pg.input_value(f'#ue-werkzeug [data-c="{c}"]')
        spalte = lambda n, i: (pg.locator("#se-auswertung tbody tr", has=pg.locator("td:first-child", has_text=n)).locator("td").nth(i).locator("a").click())
        kachel = lambda t: pg.locator(".kachel", has_text=t).locator("b").inner_text()

        stat()
        L.pruefe(zeile("Tom Tech") == ["Tom Tech", "3", "0", "1 / 5", "4", zeile("Tom Tech")[5], "2", "1"], "Zeile je Techniker: Anlagen, Wartungen, offen, Mängel, Auftrag über zwei Anlagen einmal", zeile("Tom Tech"))
        L.pruefe(zeile("ohne Techniker") and kachel("Anlagen") == "5", "Anlagen ohne Techniker erscheinen, ehemalige zählen nicht", [namen(), kachel("Anlagen")])

        # Sortieren über den Spaltenkopf und das Auswahlfeld
        pg.click('.sortkopf[data-s="name"]'); L.pruefe(namen() == ["Ada Admin", "Tom Tech", "ohne Techniker"], "Klick auf „Techniker“ sortiert A–Z", namen())
        pg.click('.sortkopf[data-s="name"]'); L.pruefe(namen() == ["Tom Tech", "Ada Admin", "ohne Techniker"] and pg.locator('th[aria-sort="descending"]').count() == 1, "zweiter Klick dreht die Richtung", namen())
        pg.select_option('[data-c="seSort"]', "mg"); L.pruefe(namen()[0] == "Tom Tech", "nach offenen Mängeln", namen())
        pg.select_option('[data-c="seNach"]', "ort"); L.pruefe(set(namen()) == {"Kiel", "Hannover"}, "nach Ort gruppiert", namen())
        pg.select_option('[data-c="seNach"]', "tech")

        # Sprünge: Die Übersicht zeigt genau die gezählten Anlagen
        spalte("Tom Tech", 1); L.pruefe(uebersicht() == ["a2", "a3", "a4"] and wert("ueTech") == "Tom Tech", "Techniker → seine Anlagen, auch ohne Vertrag", uebersicht())
        pg.click('#ue-wahl a'); pg.wait_for_selector("#se-auswertung"); spalte("Tom Tech", 4)
        L.pruefe(uebersicht() == ["a2", "a3"] and "noch offen" in pg.inner_text("#ue-wahl"), "„Noch offen“ → Anlagen mit offener Wartung", [uebersicht(), pg.inner_text("#ue-wahl")])
        pg.select_option('#ue-werkzeug [data-c="ueTyp"]', "RWA"); L.pruefe(uebersicht() == ["a3"], "in der Übersicht weiter filterbar (Anlagentyp)", uebersicht())
        stat(); spalte("Tom Tech", 6); L.pruefe(uebersicht() == ["a2"] and wert("ueFilter") == "maengel" and wert("ueTyp") == "", "Mängel → Filter „Mit offenen Mängeln“", uebersicht())
        stat(); spalte("Tom Tech", 7); L.pruefe(uebersicht() == ["a2", "a3"], "Aufträge → beide Anlagen des Auftrags", uebersicht())
        stat(); spalte("ohne Techniker", 1); L.pruefe(uebersicht() == ["a6"], "ohne Techniker → nur diese Anlagen", uebersicht())
        pg.click('[data-a="ueWahlWeg"]'); L.pruefe(pg.locator("#ue-wahl").count() == 0 and pg.locator("table.ue tbody tr").count() == 4, "Auswahl aufheben → normale Übersicht (mit Vertrag)", pg.locator("table.ue tbody tr").count())

        # Filter der Statistik
        stat(); pg.select_option('[data-c="seTech"]', "Ada Admin")
        L.pruefe(kachel("Anlagen") == "1" and namen() == ["Ada Admin"], "Technikerfilter gilt für Kacheln und Tabelle", [kachel("Anlagen"), namen()])
        L.pruefe(" ".join(pg.inner_text("#se-geprueft tbody").split()) == "Ada Admin 2", "Durchgeführte Prüfungen: auch an fremden Anlagen", pg.inner_text("#se-geprueft"))
        pg.click("#se-geprueft tbody a"); L.pruefe(uebersicht() == ["a1", "a2"] and wert("ueTech") == "", "… und der Sprung zeigt beide Anlagen", uebersicht())
        stat(); L.pruefe(pg.input_value('[data-c="seTech"]') == "Ada Admin", "Filter bleiben beim Zurückkommen")
        pg.click('[data-a="seZurueck"]'); pg.select_option('[data-c="seQuartal"]', "2")
        L.pruefe(zeile("Tom Tech")[3] == "0 / 1" and f"Q2/{J}" in pg.inner_text("#se-auswertung h2"), "Zeitraum Quartal 2", zeile("Tom Tech"))
        pg.locator("#se-geprueft tbody a").first.click(); L.pruefe(uebersicht() == ["a5"], "Prüfung an einer ehemaligen Anlage bleibt auffindbar", uebersicht())
        stat(); pg.click('[data-a="seZurueck"]'); pg.select_option('[data-c="seTyp"]', "RWA"); L.pruefe(kachel("Anlagen") == "1", "Anlagentyp", kachel("Anlagen"))
        pg.click('[data-a="seZurueck"]'); pg.click('#se-werkzeug [data-a="swWahl"]'); pg.locator(".sw-treffer", has_text="Seeblick").first.click(); pg.wait_for_selector('#se-werkzeug .sw-anzeige:has-text("Seeblick")')
        L.pruefe(kachel("Anlagen") == "3", "Kunde", kachel("Anlagen"))
        pg.locator("a.kachel", has_text="Anlagen").first.click(); L.pruefe("Seeblick AG" in pg.inner_text("#ue-wahl") and uebersicht() == ["a2", "a3", "a4"], "Kunde steht über der Übersicht", pg.inner_text("#ue-wahl"))

        ziel = os.environ.get("BILDER")
        def bild(n):
            if ziel: pg.wait_for_timeout(400); pg.screenshot(path=f"{ziel}/{n}.png", full_page=True)
        bild("uebersicht"); stat(); pg.click('[data-a="seZurueck"]'); bild("statistik")
        for br, h in ((390, 844), (844, 390), (820, 1180)):
            pg.set_viewport_size({"width": br, "height": h}); stat(); pg.wait_for_timeout(300)
            L.pruefe(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f"Statistik {br}×{h}: nichts läuft über den Rand")
            if br == 390: bild("statistik-handy")
            spalte("Tom Tech", 4); uebersicht(); pg.wait_for_timeout(300)
            L.pruefe(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0 and pg.locator("#ue-wahl").is_visible(), f"Übersicht {br}×{h}: Auswahl sichtbar, nichts läuft über")
            if br == 390: bild("uebersicht-handy")
        L.pruefe(not pg.fehler, "keine Fehler im Browser", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
