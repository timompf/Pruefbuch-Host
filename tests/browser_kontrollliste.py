"""Browsertest 1.7.0 (A6): Kontrollliste – abgehakte Reihenfolge gegen den Ereignisspeicher (von Hand), Abweichungen markieren
(kein Mangel), unsichere Melder neu prüfen. Aufruf: python tests/browser_kontrollliste.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, ok, ibn_starten, sync_playwright, expect

L = Lauf("Kontrollliste")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        pid = ibn_starten(pg)
        speichere(pg, "pruefung", pid, {"eg_1": {"mg": 1, "art": "ORM", "typ": "auto", "text": "Flur EG", "ring": "1", "bestand": True,
                                               "melder": {"1": {"nr": 1, "status": "bestand"}, "2": {"nr": 2, "status": "bestand"}, "3": {"nr": 3, "status": "bestand"},
                                                          "4": {"nr": 4, "status": "neu"}, "5": {"nr": 5, "status": "neu"}, "6": {"nr": 6, "status": "neu"}}}})
        pg.goto(U.host + "/#/ibn/%s/pruefung" % pid); pg.wait_for_selector("#ip-matrix")
        for k in ("1/4", "1/5", "1/6"):
            pg.click('#ip-matrix [data-k="%s"]' % k)
        pg.click('[data-a="klHand"]'); pg.wait_for_selector("dialog[open] .kl-zeile")   # seit der Liste vom 13.12.2026: je Melder eine Zeile (MG · Nr.) statt einer mit Komma getrennten Liste
        for i, (mg, nr) in enumerate([(1, 4), (1, 5), (1, 6)]):
            if i: pg.click('dialog[open] [data-kl="plus"]')
            pg.locator("dialog[open] .kl-zeile .kl-mg").nth(i).fill(str(mg)); pg.locator("dialog[open] .kl-zeile .kl-nr").nth(i).fill(str(nr))
        pg.locator('dialog[open] .kl-zeile [data-kl="hoch"]').nth(1).click()   # 1/5 vor 1/4
        L.pruefe(pg.locator("dialog[open] textarea:visible").count() == 0 and "Komma" not in pg.inner_text("dialog[open]"), "Reihenfolge von Hand: Zeilen mit MG und Nr., ▲ ordnet um, kein Textfeld mit Komma-Liste")
        ok(pg)
        expect(pg.locator("#kl-muster")).to_contain_text("lokal vertauscht"); L.gut("Muster „lokal vertauscht“")
        L.pruefe(pg.locator('#kl-tabelle tr[data-s="vertauscht"]').count() == 2, "zwei Zeilen vertauscht")
        n_maengel = len(liste(pg, "mangel"))
        pg.click('[data-a="klMarkieren"]'); pg.wait_for_timeout(300)
        pr = hol(pg, pid)
        L.pruefe(pr.get("u_1") == {"4": True, "5": True}, "Abweichungen als u_1 markiert", pr.get("u_1"))
        L.pruefe(len(liste(pg, "mangel")) == n_maengel, "kein Mangel durch Abweichung")
        expect(pg.locator('#ip-matrix [data-k="1/4"]')).to_have_class(__import__("re").compile("unsicher")); L.gut("unsicherer Melder in der Matrix markiert")
        pg.click('#ip-matrix [data-k="1/4"]'); pg.wait_for_timeout(300)
        pr = hol(pg, pid)
        L.pruefe(pr["m_1"]["4"]["e"] == "ok" and "4" not in (pr.get("u_1") or {}), "Neuprüfung setzt geprüft und löscht die Markierung", (pr.get("m_1"), pr.get("u_1")))
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
