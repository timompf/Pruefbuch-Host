"""Browsertest – Unterreiter „Import & Zentrale“ (Plan 20.12.2026, Task 9): Datei lesen, Zentralen und Baugruppen je Zentrale, Hauptzentrale,
Übernahme in den Entwurf, erneuter Import legt nichts doppelt an; an der Anlage: kleinere Änderungen direkt, neue Melder → Anlagenänderung; Handy-Raster.
Aufruf: python tests/browser_import_zentrale.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, warte, ibn_starten, sync_playwright, HIER, ibn_zu
from ibn_helfer import reiter as reiter_klicken

L = Lauf("Import & Zentrale")
BSP = os.path.join(HIER, "beispieldaten")
XML = os.path.join(BSP, "hekatron_teilnehmerdaten_zentrale.xml")
A2 = {"objekt": "o1", "typ": "BMA", "name": "BMZ Lager", "anr": "4712", "hersteller": "Hekatron", "modell": "Integral",
      "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 3}]}]}
U = aufbauen(weitere=[{"id": "a2", "art": "anlage", "basis": 0, "felder": A2}, {"id": "a3", "art": "anlage", "basis": 0, "felder": {**A2, "name": "BMZ Neubau", "anr": "4713", "gruppen": []}}])
zen = lambda d, pid: [v for k, v in d.items() if k.startswith("el_geraeteliste_") and v and v.get("kat") == "zentrale" and not v.get("weg")]
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        pid = ibn_starten(pg)
        ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
        R = pg.locator("#ia-reiter a").all_inner_texts()
        L.pruefe(R[0].startswith("Geräte") and R[1] == "Import & Zentrale", "„Geräte“ ist der erste Unterreiter, „Import & Zentrale“ der zweite", R)
        L.pruefe(pg.locator('#ia-reiter a.aktiv').inner_text().startswith("Geräte"), "der Vorgang öffnet die Geräte")
        reiter_klicken(pg, '#ia-reiter [data-r="import"]'); pg.wait_for_selector("#iz-leer")
        pg.set_input_files("#iz-datei", XML); pg.wait_for_selector("#iz-zentrale")
        L.pruefe(pg.locator("#iz-zentrale .iz-zentrale").count() == 2, "zwei Zentralen in der Karte", pg.inner_text("#iz-zentrale")[:300])
        L.pruefe(pg.is_checked('#iz-zentrale input[name="iz-haupt"][value="1"]'), "Hauptzentrale vorgeschlagen: Zentrale 1")
        t = pg.inner_text("#iz-zentrale")
        L.pruefe("B9-PSU" in t and "B9-NET-FX4" in t and "✓" in t, "Baugruppen mit Katalogstatus", t[:500])
        pg.click('#iz-zentrale input[name="iz-haupt"][value="2"]'); warte(pg, "document.querySelector('#iz-zentrale input[name=\"iz-haupt\"][value=\"2\"]')?.checked")
        pg.wait_for_timeout(300); knopf = pg.locator('#iz-zentrale [data-a="izUebernehmen"]'); rel = lambda e: (lambda k, c: {"x": k["x"] - c["x"], "unten": round(c["y"] + c["height"] - k["y"] - k["height"])})(e.bounding_box(), pg.locator("#iz-zentrale").bounding_box()); box0 = rel(pg.locator('#iz-zentrale .iz-fuss'))   # Knopfzeile (bricht je nach Breite und Knopftext um – ihre Unterkante bleibt)
        L.pruefe("Typ ES Line → Integral EvoxX CX" in " ".join(t.split()), "abweichender Typ der vorhandenen Zentrale steht zur Auswahl", t[:400])
        pg.locator('#iz-zentrale [data-izk]').first.check()
        knopf.click(); warte(pg, "document.querySelector('#iz-zentrale .iz-fuss button')?.disabled")
        Z = zen(hol(pg, pid), pid)
        zentralen = [g for g in Z if g.get("unterart") != "Baugruppe" and not g.get("bestandteil")]; bg = [g for g in Z if g.get("unterart") == "Baugruppe"]
        L.pruefe(len(zentralen) == 2 and len(bg) == 7, "Entwurf: 2 Zentralen und 7 Baugruppen", [(g.get("bez"), g.get("znr"), g.get("typ")) for g in Z])
        L.pruefe([g.get("znr") for g in zentralen if g.get("haupt")] == ["2"], "gewählte Hauptzentrale 2 gesetzt", [(g.get("znr"), g.get("haupt")) for g in zentralen])
        L.pruefe(all(g.get("typ") == "Integral EvoxX CX" for g in zentralen), "Zentralentyp aus der Hauptrechner-Baugruppe (B9 → Integral EvoxX CX)", [g.get("typ") for g in zentralen])
        psu = [g for g in bg if g.get("typ") == "B9-PSU" and g.get("znr") == "1"]
        L.pruefe(psu and psu[0].get("sn") == "1000000012" and psu[0].get("steckplatz") == "10" and psu[0].get("prod") == "2026-05-21", "Baugruppe mit SN, Steckplatz, Produktionsdatum", psu)
        pg.wait_for_timeout(300); box1 = rel(pg.locator('#iz-zentrale .iz-fuss'))
        L.pruefe(box1["unten"] == box0["unten"] and box1["x"] == box0["x"], "Knopfzeile bleibt nach der Übernahme unten links in der Karte", (box0, box1))
        # Netzteile: Netzgeräte der Zentralen mit Akkus aus dem Katalog
        pg.click('#iz-netz [data-a="izUebernehmen"]'); warte(pg, "document.querySelector('#iz-netz .iz-fuss button')?.disabled")
        N = [v for k, v in hol(pg, pid).items() if k.startswith("el_netz_") and v and v.get("bg")]
        L.pruefe(len(N) == 2 and all(n.get("anz") == "2" and n.get("ah") == "18" for n in N), "zwei Netzgeräte als Netzteile mit 2 × 18 Ah", N)
        # dieselbe Datei erneut: nichts doppelt
        vorher = (len(zen(hol(pg, pid), pid)), len(N))
        pg.set_input_files("#iz-datei", XML); warte(pg, "document.querySelector('#iz-zentrale')")
        pg.wait_for_timeout(300)
        nachher = (len(zen(hol(pg, pid), pid)), len([v for k, v in hol(pg, pid).items() if k.startswith("el_netz_") and v and v.get("bg")]))
        L.pruefe(vorher == nachher, "erneuter Import: keine neuen Einträge", (vorher, nachher))
        t = pg.inner_text("#iz-zentrale")
        L.pruefe("0 neu" in t.replace("\n", " ") and pg.locator('#iz-zentrale [data-a="izUebernehmen"]').is_disabled(), "erneuter Import: Karte zeigt 0 neu, nichts zu übernehmen", t[:300])
        # Melder über den bisherigen Dialog – mit der schon gelesenen Datei
        pg.set_input_files("#iz-datei", os.path.join(BSP, "erweiterung_hekatron.csv")); pg.wait_for_selector('#iz-melder [data-a="izMelder"]:not([disabled])')
        pg.click('#iz-melder [data-a="izMelder"]'); pg.wait_for_selector("dialog[open] #mi-ibn")
        t = pg.inner_text("dialog[open] #mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe("1 neu" in t and hol(pg, pid)["eg_1"]["melder"]["4"]["status"] == "neu", "„Ansehen und übernehmen“: Vorschau sofort, Melder 1/4 neu im Entwurf", t)
        # an der Anlage (ohne Vorgang): Zentrale und Baugruppen direkt (Anlage ohne Melder), neue Melder an einer Anlage mit Meldern → Anlagenänderung
        pg.goto(U.host + "/#/anlage/a3/technik/import"); pg.wait_for_selector("#iz-leer")
        pg.set_input_files("#iz-datei", XML); pg.wait_for_selector("#iz-zentrale")
        L.pruefe(pg.locator("#iz-gross").count() == 0, "nur Zentrale/Baugruppen: keine größere Änderung")
        pg.click('#iz-zentrale [data-a="izUebernehmen"]'); warte(pg, "document.querySelector('#iz-zentrale .iz-fuss button')?.disabled")
        a2 = hol(pg, "a3"); GL = a2.get("geraeteliste", [])
        L.pruefe(len([g for g in GL if g.get("kat") == "zentrale"]) == 9 and [g.get("znr") for g in GL if g.get("haupt")] == ["1"], "Anlage: 9 Einträge direkt, Hauptzentrale 1", [(g.get("bez"), g.get("haupt")) for g in GL])
        L.pruefe(a2.get("modell") == "Integral EvoxX CX" and any(k.startswith("imp_") for k in a2), "Anlage: Modell aus der Hauptzentrale, Verlaufseintrag", (a2.get("modell"), [k for k in a2 if k.startswith("imp_")]))
        pg.goto(U.host + "/#/anlage/a2/technik/import"); pg.wait_for_selector("#iz-leer")
        pg.set_input_files("#iz-datei", os.path.join(BSP, "erweiterung_hekatron.csv")); pg.wait_for_selector("#iz-gross")
        L.pruefe(pg.locator('#iz-melder [data-a="izAenderung"]').count() == 1 and pg.locator('#iz-melder [data-a="izMelder"]').count() == 0, "neuer Melder an der Anlage → „Anlagenänderung starten“")
        L.pruefe(len(hol(pg, "a2")["gruppen"][0]["melder"]) == 3, "Melder der Anlage unverändert")
        pg.click('#iz-melder [data-a="izAenderung"]'); pg.wait_for_selector("dialog[open] #f-techniker")
        pg.fill("dialog[open] #f-techniker", "Ada Admin"); ok(pg); warte(pg, "location.hash.includes('/ibn/') || location.hash.includes('phase-')", 15000)
        pg.wait_for_selector("#iz-zentrale"); L.pruefe(pg.locator('#ia-reiter a.aktiv').inner_text() == "Import & Zentrale", "Anlagenänderung öffnet „Import & Zentrale“ mit dem Vorschlag")
        L.pruefe(pg.locator('#iz-melder [data-a="izMelder"]').count() == 1, "im Vorgang: Melder übernehmbar (Datei dieser Sitzung)")
        pg.goto(U.host + "/#/anlage/a2/technik/import"); pg.wait_for_selector("#iz-melder")
        # Handy: Karten untereinander
        pg.set_viewport_size({"width": 390, "height": 900}); pg.wait_for_timeout(200)
        k = [pg.locator(s).bounding_box() for s in ("#iz-melder", "#iz-zentrale")]
        L.pruefe(abs(k[0]["x"] - k[1]["x"]) < 2 and k[1]["y"] > k[0]["y"] and k[0]["width"] <= 390, "390 px: Karten untereinander", k)
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "390 px: kein waagerechtes Scrollen der Seite")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
