"""Browsertest Lastenheft 16.12.2026 (2.2, C2): Prüfergebnis als Combobox im Melder-Menü – Vorschlag mit Enter wählen (Dialog bleibt offen),
Kategorie bestimmt das Ergebnis, freier Text wird beim Abschluss als Sonderfall abgefragt; Vorschlagsliste in Einstellungen › Kataloge › Prüfregeln.
Aufruf: python3 tests/browser_pruefergebnis.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright, hol, warte, ruhe, ok, vorgang_offen, speichere

L = Lauf("Prüfergebnis 16.12.")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#haupt h1")
        pg.evaluate("async () => { const m = await import('./js/pruefung.js'); m.pruefungStarten('a1', 'Wartung'); }")
        pg.wait_for_selector("dialog[open]"); ok(pg); pid = vorgang_offen(pg); ruhe(pg)
        pg.goto(U.host + "/#/pruefung/%s/melder" % pid); pg.wait_for_selector('.melder-matrix [data-k="1/1"]'); ruhe(pg)
        # Vorschlag mit Enter wählen
        pg.click('.melder-matrix [data-k="1/1"]', button="right"); pg.click('.kontextmenue [data-mm="erg"]'); pg.wait_for_selector("dialog[open] #me-erg")
        pg.fill("dialog[open] #me-erg", "zug"); pg.wait_for_selector("dialog[open] .fl [role=option]")
        L.pruefe(pg.locator("dialog[open] .fl [role=option]").all_inner_texts() == ["Nicht zugänglich"], "Vorschläge nach Teiltreffer", pg.locator("dialog[open] .fl [role=option]").all_inner_texts())
        pg.keyboard.press("Escape")
        L.pruefe(pg.locator("dialog[open]").count() == 1 and pg.locator("dialog[open] .fl").is_hidden(), "Esc schließt bei offener Liste nur die Vorschläge")
        pg.fill("dialog[open] #me-erg", "zugä"); pg.wait_for_selector("dialog[open] .fl [role=option]"); pg.keyboard.press("Enter")
        L.pruefe(pg.input_value("dialog[open] #me-erg") == "Nicht zugänglich" and pg.locator("dialog[open]").count() == 1, "Enter wählt den Vorschlag, der Dialog bleibt offen")
        pg.keyboard.press("Enter"); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        e = (hol(pg, pid).get("m_1") or {}).get("1", {})
        L.pruefe(e.get("e") == "pnm" and e.get("erg") == "Nicht zugänglich" and not e.get("sonst"), "Kategorie „nicht geprüft“ → „nicht möglich“ mit Ergebnistext", e)
        # freier Text → Sonderfall
        pg.click('.melder-matrix [data-k="1/2"]', button="right"); pg.click('.kontextmenue [data-mm="erg"]'); pg.wait_for_selector("dialog[open] #me-erg")
        pg.fill("dialog[open] #me-erg", "Kabel lose")
        ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        e = (hol(pg, pid).get("m_1") or {}).get("2", {})
        L.pruefe(e.get("sonst") is True and e.get("erg") == "Kabel lose", "freier Text → Sonderfall (sonst)", e)
        # übrigen Melder prüfen, Abschluss fragt den Sonderfall ab
        pg.click('.melder-matrix [data-k="1/3"]'); ruhe(pg)
        speichere(pg, "pruefung", pid, {"zustand": "Voll funktionsfähig"}); ruhe(pg)
        pg.evaluate("() => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/abschluss'); }"); pg.wait_for_selector('[data-a="prAbschliessen"]'); ruhe(pg)
        pg.click('[data-a="prAbschliessen"]'); pg.wait_for_selector("dialog[open] #sf-liste")
        L.pruefe("Kabel lose" in pg.inner_text("dialog[open] #sf-liste") and "1 / Melder 2" in pg.inner_text("dialog[open] #sf-liste"), "Abschluss fragt den Sonderfall ab", pg.inner_text("dialog[open]"))
        pg.select_option('dialog[open] [data-sf="1/2"]', "ok"); ok(pg); pg.wait_for_selector("dialog[open]")
        e = (hol(pg, pid).get("m_1") or {}).get("2", {})
        L.pruefe(e.get("e") == "ok" and not e.get("sonst") and e.get("bem") == "Kabel lose", "Sonderfall als „in Ordnung“ übernommen, Text bleibt als Bemerkung", e)
        pg.locator("dialog[open] [data-zu]").first.click()
        # Vorgaben: eigene Zeile anlegen
        pg.goto(U.host + "/#/einstellungen/pruefung"); pg.wait_for_selector("#vg-pe"); ruhe(pg)
        L.pruefe(pg.locator("#vg-pe .vgpe").count() == 8, "Vorgaben: acht Prüfergebnisse vorbelegt")
        pg.click('[data-a="vgPeNeu"]'); pg.fill('#vg-pe [data-n="8"][data-f="t"]', "Kopf fehlt"); pg.select_option('#vg-pe select[data-n="8"]', "mangel")
        pg.click('[data-a="vgSpeichern"]'); ruhe(pg)
        L.pruefe(pg.evaluate("async () => (await import('./js/fach.js')).pruefergebnisse().some(e => e.t === 'Kopf fehlt' && e.k === 'mangel')"), "eigene Zeile mit Kategorie gespeichert")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
