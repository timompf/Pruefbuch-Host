"""Browsertest Lastenheft 16.12.2026 (2.1, C1): Reihenfolge der Melderprüfung ohne Ereignisspeicher – Klicknummer am Melder,
„✔ Alle bis hier bestätigen“, Zusammenfassung im Abschluss. Aufruf: python3 tests/browser_reihenfolge.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright, hol, ruhe, ok, vorgang_offen

L = Lauf("Reihenfolge 16.12.")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#haupt h1")
        pg.evaluate("async () => { const m = await import('./js/pruefung.js'); m.pruefungStarten('a1', 'Wartung'); }")
        pg.wait_for_selector("dialog[open]"); ok(pg); pid = vorgang_offen(pg); ruhe(pg)
        pg.goto(U.host + "/#/pruefung/%s/melder" % pid); pg.wait_for_selector('.melder-matrix [data-k="1/1"]'); ruhe(pg)
        pg.click('.melder-matrix [data-k="1/2"]'); ruhe(pg); pg.click('.melder-matrix [data-k="1/1"]'); ruhe(pg)
        k = [pg.get_attribute('.melder-matrix [data-k="1/%d"]' % n, "data-klick") for n in (1, 2, 3)]
        L.pruefe(k == ["2", "1", ""], "Klicknummer am Melder (ohne Ereignisspeicher), ungeprüft ohne Nummer", k)
        pg.click('.melder-matrix [data-k="1/1"]', button="right"); pg.click('.kontextmenue [data-mm="rbbis"]'); ruhe(pg)
        r = hol(pg, pid)
        L.pruefe(r.get("rb_1_1", {}).get("quelle") == "hand" and r.get("rb_1_2", {}).get("von") == "Ada Admin", "„Alle bis hier bestätigen“: beide Melder bis zum gewählten bestätigt (rb_<mg>_<nr>)", {k: v for k, v in r.items() if k.startswith("rb_")})
        L.pruefe("rb-bestaetigt" in pg.get_attribute('.melder-matrix [data-k="1/1"]', "class"), "bestätigte Melder markiert")
        pg.evaluate("() => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/abschluss'); }"); pg.wait_for_selector("#rb-zahlen"); ruhe(pg)
        L.pruefe("2 bestätigt" in pg.inner_text("#rb-zahlen") and "0 abweichend" in pg.inner_text("#rb-zahlen"), "Zusammenfassung: 2 bestätigt", pg.inner_text("#rb-zahlen"))
        L.pruefe(not [m for m in pg.evaluate("async () => (await import('./js/speicher.js')).liste('mangel')") if m.get("pruefung") == pid], "keine Mängel aus der Reihenfolge")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
