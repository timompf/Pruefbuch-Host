"""Browsertest 1.7.0 (A8): Meldertausch als eigener Vorgang an der Anlage – Reiter, Tausch kennzeichnen, prüfen, abschließen.
Aufruf: python tests/browser_meldertausch.py"""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, ok, sync_playwright, expect, ibn_zu, vorgang_offen

L = Lauf("Meldertausch")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1/pruefungen"); pg.click('#an-vorgang > summary'); pg.click('#an-vorgang [data-art="Meldertausch"]'); ok(pg)
        pid = vorgang_offen(pg)
        pg.wait_for_selector("#ph-abschnitte a")   # 16.12.2026 (1.0a): als Phasenreiter des internen Auftrags; seit 20.12.2026 in der Leiste links
        nav = [x.strip().split(" · ")[0].removesuffix(" ✓") for x in pg.locator("#ph-abschnitte a:not(.neben)").all_inner_texts()]
        L.pruefe(nav == ["Angaben", "Anlagendaten erfassen", "Melder prüfen", "Mängel", "Bericht"], "Abschnitte Angaben · Anlagendaten erfassen · Melder prüfen · Mängel · Bericht (Namen und Mängel seit 30.12.2026)", nav)
        ibn_zu(pg, "anlage")
        # Schalter „alle“ je Gruppe (20.12.2026): ganze Gruppe getauscht und zurück; „holen“ (Umbau) entfällt im Meldertausch
        alle = '#ia-matrix .mzeile[data-mg="1"] [data-a="iaGruppeTausch"]'
        L.pruefe(pg.locator('#ia-matrix [data-a="iaGruppeHolen"]').count() == 0 and pg.locator('#ia-matrix [data-a="iaGruppeTausch"]').count() == pg.locator('#ia-matrix .mzeile').count(), "je Gruppe ein Schalter „alle“, kein „holen“")
        pg.click(alle); pg.wait_for_selector(alle + '[aria-pressed="true"]')
        n1 = pg.locator('#ia-matrix .mzeile[data-mg="1"] .mz[data-k]').count()
        L.pruefe(n1 > 0 and pg.locator('#ia-matrix .mzeile[data-mg="1"] .mz.ent-getauscht').count() == n1, "„alle“: ganze MG 1 getauscht, Schalter aktiv", n1)
        pg.click(alle); pg.wait_for_selector(alle + '[aria-pressed="false"]')
        L.pruefe(pg.locator('#ia-matrix .mzeile[data-mg="1"] .mz.ent-getauscht').count() == 0, "„alle“ erneut: Tausch der MG 1 zurückgenommen")
        pg.click('#ia-matrix [data-k="1/1"]', button="right"); pg.click('.kontextmenue [data-mm="s:getauscht"]')   # seit 13.12.2026 über das Menü statt Vorauswahl
        expect(pg.locator('#ia-matrix [data-k="1/1"]')).to_have_class(re.compile("ent-getauscht")); L.gut("Melder 1/1 als getauscht gekennzeichnet")
        ibn_zu(pg, "pruefung"); pg.click('#ip-matrix [data-k="1/1"]')
        ibn_zu(pg, "abschluss"); pg.select_option("#ia-ergebnis", index=1); pg.click('[data-a="ibAbschliessen"]'); ok(pg)
        warte(pg, "document.querySelector('iframe.protokoll')", 10000)
        m1 = [m for m in hol(pg, "a1")["gruppen"][0]["melder"] if m["nr"] == 1][0]
        L.pruefe(m1.get("tauschTs") and re.match(r"^\d\d\.\d\d$", m1.get("alter", "")), "tauschTs gesetzt, Melderalter neu", m1)
        pr = hol(pg, pid); L.pruefe(pr["art"] == "Meldertausch" and pr["status"] == "abgeschlossen" and "Protokoll Meldertausch" in pr.get("protokoll", ""), "Protokoll Meldertausch abgeschlossen")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
