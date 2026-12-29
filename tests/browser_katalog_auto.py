"""Browsertest – Freigabe der Streichliste (10.12.2026): Anzahlpunkte je Meldertyp aus der Melder-Matrix mit Haken „manuell erfassen“,
Schallpunkte im Reiter Schallmessung aus den Messungen. Aufruf: python tests/browser_katalog_auto.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, speichere, warte, ok, ibn_starten, ibn_zu

L = Lauf("Katalog automatisch")
U = aufbauen(weitere=({"id": "a3", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "SAA", "name": "SAA Halle", "anr": "4713"}},))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#haupt h1"); pid = ibn_starten(pg)
        ibn_zu(pg, "anlage"); pg.click('#ia-reiter [data-r="mg"]'); pg.click('[data-a="iaGruppeNeu"]'); pg.fill("dialog[open] #f-mg", "2"); pg.fill("dialog[open] #mw-bis", "3"); ok(pg)
        speichere(pg, "pruefung", pid, {"m_2": {"1": {"e": "ok"}, "2": {"e": "ok"}, "3": {"e": "ok"}}})
        pg.goto(U.host + "/#/ibn/%s/melder" % pid); pg.wait_for_selector('[data-auto="m10"]')
        L.pruefe("3 ×" in pg.inner_text('[data-auto="m10"]') and "OK" in pg.inner_text('[data-auto="m10"]') and "Melder-Matrix" in pg.inner_text('[data-auto="m10"]'), "Rauchmelder: Anzahl und Ergebnis aus der Matrix", pg.inner_text('[data-auto="m10"]'))
        W = hol(pg, pid)["i_melder"]
        L.pruefe(W["m10"] == {"anz": "3", "e": "OK", "auto": True}, "automatischer Wert gespeichert (Protokoll)", W.get("m10"))
        L.pruefe("keine Melder dieses Typs" in pg.inner_text('[data-auto="m08"]') and "nicht eindeutig" in pg.inner_text('[data-auto="m15"]'), "ohne Melder bzw. ohne eindeutigen Typ: Hinweis auf manuell")
        L.pruefe(pg.locator('[data-auto="m10"] input.anz').count() == 0, "ohne Haken keine Eingabefelder")
        pg.click('[data-auto="m10"] input[data-c="ibManuell"]'); pg.wait_for_selector('[data-manuell="m10"] input.anz')
        L.pruefe(pg.input_value('[data-manuell="m10"] input.anz') == "3" and pg.locator('[data-manuell="m10"] button.gruen', has_text="OK").count() == 1, "Haken: automatische Werte werden Eingabefelder")
        pg.fill('[data-manuell="m10"] input.anz', "5"); pg.locator('[data-manuell="m10"] input.anz').blur(); warte(pg, "true"); pg.wait_for_timeout(400)
        W = hol(pg, pid)["i_melder"]
        L.pruefe(W["m10"]["anz"] == "5" and W["m10"]["manuell"] is True and "auto" not in W["m10"], "von Hand eingetragen, ersetzt die Matrix", W["m10"])
        speichere(pg, "pruefung", pid, {"m_2": {"1": {"e": "mangel"}, "2": {"e": "ok"}, "3": {"e": "ok"}}})
        pg.goto(U.host + "/#/ibn/%s/melder" % pid); pg.wait_for_selector('[data-manuell="m10"]')
        L.pruefe(hol(pg, pid)["i_melder"]["m10"]["anz"] == "5", "manueller Wert bleibt, auch wenn sich die Matrix ändert")
        pg.click('[data-manuell="m10"] input[data-c="ibManuell"]'); pg.wait_for_selector('[data-auto="m10"]')
        L.pruefe(hol(pg, pid)["i_melder"]["m10"] == {"anz": "3", "e": "Nicht OK", "auto": True}, "Haken weg: wieder aus der Matrix (Mangel → Nicht OK)", hol(pg, pid)["i_melder"]["m10"])
        # Schallpunkte
        pg.goto(U.host + "/#/ibn/%s/alarm" % pid); pg.wait_for_selector("#iinhalt h2")
        L.pruefe("Schallmessung durchgeführt" not in pg.inner_text("#iinhalt") and "akustische Signalgeber" in pg.inner_text("#iinhalt"), "Abschnitt Alarmierung ohne Schallpunkte")
        speichere(pg, "messpunkt", "mp1", {"pruefung": pid, "art": "schall", "nr": "1", "ort": "Flur", "ruhe": "50", "alarm": "72"})
        speichere(pg, "messpunkt", "mp2", {"pruefung": pid, "art": "schall", "nr": "2", "ort": "Schlafraum", "ruhe": "40", "alarm": "70", "schlaf": True})
        pg.goto(U.host + "/#/ibn/%s/schallmessung" % pid); pg.wait_for_selector("#ib-schallpunkte")
        t = pg.inner_text("#ib-schallpunkte")
        W = hol(pg, pid)["i_alarm"]
        L.pruefe(W["a02"]["e"] == "OK" and W["a03"]["e"] == "Nicht OK" and "2" in W["a03"]["bem"] and W["a04"]["e"] == "OK", "Schallpunkte aus den Messpunkten (Schlafraum 70 < 75 dB(A))", W)
        L.pruefe("Schallmessung durchgeführt" in t and "aus der Messung" in t, "Reiter Schallmessung zeigt die Schallpunkte", t[:200])
        # SAA: Abschnitt Schallmessung/STIPA nur noch im Reiter Schallmessung
        pg.goto(U.host + "/#/anlage/a3"); pg.wait_for_selector("#haupt h1"); pid3 = ibn_starten(pg, "a3")
        # 16.12.2026 (1.0a): jede IBN liegt als Phasenreiter; Abschnitte der Phase plus Katalogabschnitte unter „Prüfpunkte“
        pg.wait_for_selector("#ph-abschnitte"); r = pg.locator("#ph-abschnitte a").all_inner_texts()
        pg.evaluate("() => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/pruefpunkte'); }"); pg.wait_for_selector("#ph-inhalt .seitenmenue a")
        r += pg.locator("#ph-inhalt .seitenmenue a").all_inner_texts()
        L.pruefe(not any("STIPA" in x for x in r) and any("Schallmessung" in x for x in r), "SAA: kein Prüfpunkt-Abschnitt Schallmessung/STIPA, dafür Reiter Schallmessung", r)
        speichere(pg, "messpunkt", "mp3", {"pruefung": pid3, "art": "stipa", "nr": "1", "ort": "Halle", "sti": "0,62"})
        speichere(pg, "messpunkt", "mp4", {"pruefung": pid3, "art": "stipa", "nr": "2", "ort": "Büro", "sti": "0,48"})
        pg.goto(U.host + "/#/ibn/%s/schallmessung" % pid3); pg.wait_for_selector("#ib-schallpunkte")
        W = hol(pg, pid3)["i_mess"]
        L.pruefe(W["sm4"]["e"] == "OK" and W["sm5"]["wert"] == "0,48" and ("sm6" not in W or not W.get("sm6", {}).get("auto")), "SAA: STIPA durchgeführt und kleinster Wert aus der Messung, Kreis A/B von Hand", W)
        L.pruefe(pg.locator('[data-auto="sm6"]').count() == 1 and "nicht aus der Messung ableitbar" in pg.inner_text('[data-auto="sm6"]'), "sm6 mit Hinweis „manuell erfassen“")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
