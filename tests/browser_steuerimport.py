"""Browsertest 30.12.2026: geführter Import der Steuerungen in „Import & Zentrale“ – an der Anlage und im Vorgang: eigene Angaben bleiben, Auswahl je Feld,
Zusammenfassung, „Stand davor zurückholen“. Bilder: BILDER=<Ordner>. Aufruf: python tests/browser_steuerimport.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *
from ibn_helfer import reiter as reiter_klicken

L = Lauf("Geführter Import der Steuerungen")
CSV = os.path.join(HIER, "beispieldaten", "hekatron_datacenter_bmz.csv"); BILDER = os.environ.get("BILDER", "")
H = lambda i, nr, name, art: {"id": i, "nr": nr, "gruppe": name, "art": art, "anz": 2, "orte": "Ort A\nOrt B", "schalt": "24 V schaltend", "anschluss": "Klemme X4", "firma": "Fa. Muster", "bem": "Notiz"}
ST = [H("h1", "1101", "RWA Dach", "RWA"), {"id": "h2", "nr": "1", "gruppe": "Hauptmelder", "art": "Übertragung Brand"}, H("h3", "", "Blitzleuchte Tor", "Blitzleuchte"), H("h4", "55", "Aufzug Nord", "Aufzug")]
A = {"objekt": "o1", "typ": "BMA", "anr": "9", "hersteller": "Hekatron", "modell": "Integral", "steuer": ST, "gruppen": []}
U = aufbauen(weitere=[{"id": i, "art": "anlage", "basis": 0, "felder": {**A, "name": i}} for i in ("b1", "b2")])
nach = lambda S: {x["id"]: x for x in S}


def bild(pg, name):
    if BILDER: pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def weiter(pg): pg.click("dialog[open] footer .primaer")


try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280); technik_frei(pg, "b1")
        pg.goto(U.host + "/#/anlage/b1/technik/import"); pg.wait_for_selector("#iz-datei"); pg.set_input_files("#iz-datei", CSV); pg.wait_for_selector("#iz-steuer")
        L.pruefe(pg.locator('#iz-steuer [data-a="izSteuer"]').is_enabled(), "Karte „Steuerungen“ in „Import & Zentrale“", pg.inner_text("#iz-steuer")); bild(pg, "0-karten")
        pg.click('[data-a="izSteuer"]'); pg.wait_for_selector("#si .nd-frage"); t = pg.inner_text("#si"); bild(pg, "1-zuordnen")
        L.pruefe("Erkannt" in t and "Nur in deiner Anlage" in t and "Aufzug Nord" in t and hol(pg, "b1")["steuer"] == ST, "Schritt 1: Zuordnung, noch nichts geändert", t[:700])
        weiter(pg); pg.wait_for_selector(".si-karte"); bild(pg, "2-unterschiede")
        L.pruefe(pg.locator('#si [data-si="feld"][value="datei"]:checked').count() == 0 and pg.locator('#si [data-si="feld"][value="eigen"]:checked').count() > 1, "Schritt 2: überall die eigene Angabe vorgewählt")
        an = pg.locator('#si .si-karte:has-text("RWA Dach") [data-f="anschluss"][value="datei"]'); neu = an.get_attribute("aria-label"); an.check()
        weiter(pg); pg.wait_for_selector("#si-folgen"); f = pg.inner_text("#si-folgen"); bild(pg, "3-uebernehmen")
        L.pruefe("RWA Dach: Anschluss" in f and "bisher Klemme X4" in f and "Wird neu angelegt" in f and "Aufzug Nord" in f, "Schritt 3: Zusammenfassung", f)
        pg.click('dialog[open] [data-si="zurueck"]'); pg.wait_for_selector(".si-karte"); L.pruefe(an.is_checked(), "Zurück: Auswahl bleibt"); weiter(pg); pg.wait_for_selector("#si-folgen"); weiter(pg)
        pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true"); S = nach(hol(pg, "b1")["steuer"])
        L.pruefe(all(S[i].get(k) == v for i in ("h1", "h2", "h3", "h4") for k, v in nach(ST)[i].items() if v and (i, k) != ("h1", "anschluss")), "alle eigenen Angaben unverändert", S)
        L.pruefe(S["h1"]["anschluss"] in neu and S["h1"]["anschluss"] != "Klemme X4" and S["h2"].get("anschluss") and len(S) > 4, "gewähltes Feld aus der Datei, leere gefüllt, neue angelegt", S)
        # Stand davor
        pg.wait_for_selector("#iz-verlauf"); pg.click("#iz-verlauf summary"); L.pruefe("Steuerungen" in pg.inner_text("#iz-verlauf") and "hekatron_datacenter_bmz.csv" in pg.inner_text("#iz-verlauf"), "Verlauf nennt Datei und Ergebnis", pg.inner_text("#iz-verlauf"))
        S["h4"]["bem"] = "danach geändert"; speichere(pg, "anlage", "b1", {"steuer": list(S.values())}); pg.reload(); pg.wait_for_selector("#iz-verlauf"); pg.click("#iz-verlauf summary"); bild(pg, "4-verlauf")
        pg.locator('[data-a="impZurueck"]').first.click(); pg.wait_for_selector("dialog[open]"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
        S2 = hol(pg, "b1")["steuer"]; L.pruefe(S2[:3] == ST[:3] and S2[3]["bem"] == "danach geändert" and len(S2) == 4, "Stand davor zurückgeholt, spätere Änderung bleibt", S2)
        # Vorgang am Handy: „Überall aus der Datei“
        pg.set_viewport_size({"width": 390, "height": 844})
        pg.goto(U.host + "/#/anlage/b2"); pg.wait_for_selector("h1"); pid = ibn_starten(pg, "b2"); ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter"); reiter_klicken(pg, '#ia-reiter [data-r="import"]')
        pg.wait_for_selector("#iz-datei"); pg.set_input_files("#iz-datei", CSV); pg.wait_for_selector('[data-a="izSteuer"]:not([disabled])'); pg.click('[data-a="izSteuer"]'); pg.wait_for_selector("#si .nd-frage"); bild(pg, "5-handy-zuordnen")
        weiter(pg); pg.wait_for_selector(".si-karte"); pg.click('[data-si="alle"][data-w="datei"]'); bild(pg, "6-handy-unterschiede")
        L.pruefe(pg.evaluate("document.querySelector('dialog[open] .dlg-inhalt').scrollWidth <= document.querySelector('dialog[open] .dlg-inhalt').clientWidth + 1"), "390 px: nichts ragt heraus")
        L.pruefe(pg.evaluate("[...document.querySelectorAll('.si-w, .si-alle .b')].every(e => e.getBoundingClientRect().height >= 44)"), "Tippflächen mindestens 44 px")
        weiter(pg); pg.wait_for_selector("#si-folgen"); bild(pg, "7-handy-uebernehmen"); weiter(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true"); q = hol(pg, pid); ez = q.get("ez_steuer_h1") or {}
        L.pruefe(ez.get("setzen", {}).get("anschluss", [""])[0] == "Klemme X4" and hol(pg, "b2")["steuer"] == ST, "Vorgang: Auswahl im Entwurf, Anlage unverändert", ez)
        G = pg.evaluate("async ([p, a]) => { const S = await import('./js/speicher.js'), I = await import('./js/ibnanlage.js'); return I.listenUebernahme(S.hol(p), S.hol(a)).steuer; }", [pid, "b2"]); g = nach(G)
        L.pruefe(g["h1"]["anschluss"] != "Klemme X4" and g["h1"]["bem"] == "Notiz" and g["h1"]["firma"] == "Fa. Muster" and g["h4"] == ST[3] and len(G) > 4, "Abschluss: gewählte Angaben an der Anlage, was die Datei nicht nennt, bleibt", g["h1"])
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
