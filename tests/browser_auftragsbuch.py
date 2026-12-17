"""Browsertest 1.7.0 (B4–B7): Stunden mit Fahrzone, Material mit Rücklieferung und Zusatzposition, Lieferschein, Aufmaß, Nachweis-Stand.
Aufruf: python tests/browser_auftragsbuch.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, ok, sync_playwright, expect

L = Lauf("Auftragsbuch")
U = aufbauen(weitere=({"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-200", "titel": "Erweiterung", "datum": "2026-12-08", "status": "Offen",
                                                                        "positionen": [{"pid": "p1", "anz": "40", "einheit": "Stk.", "artikel": "Rauchmelder"}, {"pid": "p2", "anz": "24", "einheit": "h", "artikel": "Montage"}]}},))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/auftrag/au1/zeiten"); pg.wait_for_selector("#au-stunden")   # 16.12.2026 (1.0b): Reiter Zeiten bzw. Material des Auftrags
        L.pruefe("Zone 2" in pg.locator("#au-stunden").inner_text(), "Fahrzone des Kunden angezeigt")
        pg.click('[data-a="buStunde"]'); L.pruefe(pg.input_value("dialog[open] #bs-zone") == "2", "Fahrzone vorbelegt (Kunde)")
        pg.fill("dialog[open] #bs-techniker", "Tom Tech"); pg.fill("dialog[open] #bs-std", "7,5"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        pg.click('[data-a="buStunde"]'); pg.fill("dialog[open] #bs-techniker", "Tom Tech"); pg.fill("dialog[open] #bs-std", "2"); ok(pg)
        expect(pg.locator("dialog[open]")).to_contain_text("schon eine Zeile"); L.gut("eine Zeile je Tag und Techniker"); pg.keyboard.press("Escape")
        pg.goto(U.host + "/#/auftrag/au1/material"); pg.wait_for_selector("#au-material")
        pg.click('[data-a="buLieferung"]:not([data-rueck])'); pg.select_option("dialog[open] #bl-pid", "p1"); pg.fill("dialog[open] #bl-menge", "42"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        pg.click('[data-a="buLieferung"][data-rueck]'); pg.select_option("dialog[open] #bl-pid", "p1"); pg.fill("dialog[open] #bl-menge", "2"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        pg.click('[data-a="buLieferung"]:not([data-rueck])'); pg.select_option("dialog[open] #bl-pid", "-"); pg.fill("dialog[open] #bl-text", "Dübel"); pg.fill("dialog[open] #bl-menge", "100"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        z = pg.locator('#au-aufmassliste tr[data-pid="p1"]').inner_text()
        L.pruefe("40" in z and "42" in z, "Aufmaß Rauchmelder: geliefert 42, verbraucht 40", z)
        L.pruefe("7,5 h" in pg.locator('#au-aufmassliste tr[data-pid="p2"]').inner_text(), "Stundenposition zeigt geleistete Stunden")
        L.pruefe("nicht beauftragt" in pg.locator("#au-aufmassliste").inner_text() and "Dübel" in pg.locator("#au-aufmassliste").inner_text(), "Material ohne Position als Zusatzposition")
        L.pruefe("Anfahrt Zone 2" in pg.locator("#au-aufmassliste").inner_text(), "Fahrzone als eigene Position")
        pg.fill('#au-aufmassliste [data-pid="p1"] input', "39"); pg.dispatch_event('#au-aufmassliste [data-pid="p1"] input', "change"); pg.wait_for_timeout(300)
        L.pruefe(hol(pg, "au1").get("gezaehlt", {}).get("p1") == "39", "gezählt von Hand überschreibt verbraucht")
        pg.click('[data-a="lsNeu"]'); pg.fill("dialog[open] #ls-nummer", "LS-77"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        expect(pg.locator("#au-lieferscheine")).to_contain_text("LS-77"); L.gut("Lieferschein angelegt")
        pg.goto(U.host + "/#/auftrag/au1/zeiten"); pg.wait_for_selector("#au-nachweis")
        n_offen = pg.locator("#au-nachweis li").count(); L.pruefe(n_offen == 4, "vier Buchungen noch nachzuweisen", n_offen)
        pg.locator('#au-stundenliste [data-c="buNachweis"]').first.check(); pg.wait_for_timeout(300)
        bu = [x for x in liste(pg, "buchung") if x["typ"] == "stunde"][0]
        L.pruefe(bu.get("nachweis") == "nachgewiesen" and bu.get("nachweisQuelle") == "hand", "Nachweis von Hand gesetzt", bu)
        L.pruefe(pg.locator("#au-nachweis li").count() == 3, "Ansicht „noch nachzuweisen“ ohne die nachgewiesene Zeile")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
