"""Suche bei großen Kundenlisten (22.12.2026): 600 erfundene Kunden/Anlagen – ein Zeichen sucht nicht, ab 2 Zeichen ohne Stocken,
lange Listen zeigen zuerst 100 Zeilen, die Import-Vorschau berechnet das Layout nicht je Zeile neu.
Die Zeitgrenzen liegen weit über dem Soll (rund 0,1 s) und weit unter dem früheren Stand (mehrere Sekunden).
Aufruf: python3 tests/browser_suche_gross.py"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte, sync_playwright

N, L = 600, Lauf("Suche bei großen Listen")
WORT = ["Nordlicht", "Bergmann", "Seeblick", "Tannenhof", "Kupfer"]
D = []
for i in range(N):
    def ds(vor, typ_, **f): D.append({"id": "%s%d" % (vor, i), "art": typ_, "basis": 0, "felder": f})
    ort = {"strasse": "Beispielweg %d" % i, "plz": str(10000 + i), "ort": "Musterstadt"}
    ds("gk", "kunde", name="%s %d GmbH" % (WORT[i % 5], i), nr=str(20000 + i), **ort)
    ds("go", "objekt", name="Standort %d" % i, kunden=[{"kunde": "gk%d" % i, "rolle": "Betreiber"}], **ort)
    ds("ga", "anlage", objekt="go%d" % i, kunde="gk%d" % i, typ="BMA", bez="BMA Haus %d" % i, anr="T-%d" % i, vertrag="Wartungsvertrag", intervall=3, techniker="Ada Admin")
    ds("gt", "termin", anlage="ga%d" % i, jahr=2026, quartal=4, datum="2026-12-28", art="Wartung", techniker="Ada Admin")
    ds("gp", "pruefung", anlage="ga%d" % i, art="Wartung", jahr=2026, quartal=1, status="abgeschlossen", datum="2026-03-10", techniker=["Tom Tech"])
    ds("gq", "pruefung", anlage="ga%d" % i, art="Wartung", jahr=2026, quartal=2, status="abgeschlossen", datum="2026-06-10", techniker=["Tom Tech"])
    ds("gu", "auftrag", anlage="ga%d" % i, nummer="A-%d" % i, titel="Melder tauschen", status="offen", datum="2026-11-01", techniker=["Ada Admin"])
    ds("ge", "einsatz", anlage="ga%d" % i, auftrag="gu%d" % i, art="instandsetzung", titel="Reparatur %d" % i, status="offen", datum="2026-11-01", techniker="Tom Tech")

U = aufbauen()
for i in range(0, len(D), 600):
    U.sync(U.host, U.A, *D[i:i + 600])
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        for _ in range(300):
            if pg.evaluate("async () => (await import('./js/speicher.js')).liste('einsatz').length") >= N: break
            time.sleep(0.2)
        pg.wait_for_timeout(500)
        zeilen = lambda sel: pg.locator(sel + " tbody tr").count()

        def gehe(h, sel):
            pg.evaluate("h => { location.hash = h; }", h); pg.wait_for_selector(sel); pg.wait_for_timeout(300)

        def dauer(js):
            return pg.evaluate("async () => { const F = await import('./js/fach.js'), S = await import('./js/speicher.js'), A = S.liste('anlage'); const t = performance.now(); %s; return performance.now() - t; }" % js)
        t = dauer("for (const a of A) F.faelligVon(a)"); L.pruefe(t < 1000, "Fälligkeit aller Anlagen unter 1 s", t)
        t = dauer("for (const a of A) { F.offeneMaengel(a.id); F.offeneAuftraege(a.id); for (const q of [1, 2, 3, 4]) F.quartalStatus(a, 2026, q); }"); L.pruefe(t < 600, "Wartungsstand aller Anlagen unter 0,6 s", t)

        # Übersicht
        gehe("#/", "#ue-suche")
        L.pruefe(zeilen("table.ue") == 100, "Übersicht zeigt zuerst 100 Zeilen", zeilen("table.ue"))
        L.pruefe("%d Anlagen" % (N + 1) in pg.inner_text(".ue-legende") or "%d Anlagen" % N in pg.inner_text(".ue-legende"), "Zahl der Anlagen zählt alle", pg.inner_text(".ue-legende"))
        pg.evaluate("() => { document.querySelector('table.ue').dataset.alt = '1'; }")
        pg.focus("#ue-suche"); pg.keyboard.type("k"); pg.wait_for_timeout(500)
        L.pruefe(pg.locator("table.ue[data-alt]").count() == 1, "ein Zeichen: Liste wird nicht neu gezeichnet")
        pg.keyboard.type("upfer 4"); warte(pg, "!document.querySelector('table.ue[data-alt]')")
        T = pg.locator("table.ue tbody tr").all_inner_texts()
        L.pruefe(0 < len(T) <= 100 and all("Kupfer" in x for x in T) and pg.evaluate("document.activeElement.id") == "ue-suche", "ab 2 Zeichen gefiltert, Fokus bleibt", len(T))
        pg.fill("#ue-suche", ""); pg.wait_for_timeout(500)
        pg.click('.mehrzeilen [data-a="ueMehr"] >> nth=0'); L.pruefe(zeilen("table.ue") == 200, "weitere 100 Zeilen", zeilen("table.ue"))
        pg.click('.mehrzeilen [data-n="alle"]'); L.pruefe(zeilen("table.ue") >= N and pg.locator(".mehrzeilen").count() == 0, "alle anzeigen", zeilen("table.ue"))
        pg.fill("#ue-suche", "GmbH"); pg.wait_for_timeout(600); L.pruefe(zeilen("table.ue") == 100, "neue Suche beginnt wieder mit 100 Zeilen", zeilen("table.ue"))

        # Vorgänge: Aufträge und Einsätze
        gehe("#/vorgaenge/auftraege", "#au-suche"); L.pruefe(zeilen("table.k-auftrag") == 100, "Aufträge: zuerst 100 Zeilen", zeilen("table.k-auftrag"))
        pg.click('.mehrzeilen [data-n="alle"]'); L.pruefe(zeilen("table.k-auftrag") == N, "Aufträge: alle anzeigen", zeilen("table.k-auftrag"))
        pg.fill("#au-suche", "A-599"); pg.wait_for_timeout(600); L.pruefe(zeilen("table.k-auftrag") == 1, "Aufträge: Suche findet auch Zeilen hinter der hundertsten", zeilen("table.k-auftrag"))
        gehe("#/vorgaenge/instandsetzung", "table.k-einsatz"); L.pruefe(zeilen("table.k-einsatz") == 100, "Einsätze: zuerst 100 Zeilen", zeilen("table.k-einsatz"))

        # Suchfenster: ein Zeichen filtert nicht, zwei schon
        pg.evaluate("async () => { (await import('./js/suchwahl.js')).waehle('kunde'); }"); pg.wait_for_selector("#sw-suche")
        erste = pg.inner_text("#sw-treffer"); pg.fill("#sw-suche", "K"); gleich = pg.locator(".sw-treffer").count() == 50 and pg.locator(".sw-treffer").first.inner_text() in erste
        pg.fill("#sw-suche", "Ku"); L.pruefe(gleich and "Kupfer" in pg.locator(".sw-treffer").first.inner_text(), "Suchfenster sucht ab 2 Zeichen")
        pg.keyboard.press("Escape")

        # Import-Vorschau: Höhen gesammelt messen statt je Zeile
        gehe("#/kundenimport", "#ki-datei")
        csv = "Kunde;KdName;Ort/PlZ;Straße;Kunden-Nr.;Typ;AdName;Anlagennummer\n" + "".join("NEU%d;Neukunde %d;%d Testdorf;Probeweg %d;%d;Brandmeldeanlage;Halle %d;N-%d\n" % (i, i, 30000 + i, i, 50000 + i, i, i) for i in range(300))
        pg.set_input_files("#ki-datei", {"name": "erfunden.csv", "mimeType": "text/csv", "buffer": csv.encode("cp1252")}); pg.wait_for_selector("table.k-imp tbody tr")
        c = pg.context.new_cdp_session(pg); c.send("Performance.enable")
        layouts = lambda: next(m["value"] for m in c.send("Performance.getMetrics")["metrics"] if m["name"] == "LayoutCount")
        pg.wait_for_timeout(500); hoehen = "() => [...document.querySelectorAll('table.k-imp tbody tr')].slice(0, 5).map(tr => ['ki-vorh', 'ki-imp', 'ki-abw'].map(k => [...tr.querySelectorAll('td.' + k + ' > .dz')].map(e => Math.round(e.getBoundingClientRect().height))))"
        H = pg.evaluate(hoehen); L.pruefe(H and all(z[0] == z[1] == z[2] for z in H), "Einträge einer Zeile gleich hoch", H[:1])
        v = layouts(); pg.evaluate("async () => { (await import('./js/importansicht.js')).dzAngleichen(document); }"); n = layouts() - v
        L.pruefe(n < 20, "Höhen angleichen: wenige Layout-Berechnungen statt einer je Eintrag", n)
        L.pruefe(pg.evaluate(hoehen) == H, "Höhen unverändert")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
