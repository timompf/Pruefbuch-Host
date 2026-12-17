"""Browsertest Lastenheft 16.12.2026 (2.8): Wartungsprotokoll als Dokument – Abschluss legt das Dokument „Prüf- und Wartungsprotokoll“
versiegelt an (PDF an der Anlage, kein p.protokoll), fragt nach der Unterschrift; Storno erzeugt einen neuen Stand; alte Prüfung mit
p.protokoll zeigt es wie bisher. Aufruf: python tests/browser_wartung_dokument.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright, hol, liste, warte, ruhe, ok, vorgang_offen, speichere

L = Lauf("Wartungsprotokoll als Dokument")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#haupt h1")
        pg.evaluate("async () => { const m = await import('./js/pruefung.js'); m.pruefungStarten('a1', 'Wartung'); }")
        pg.wait_for_selector("dialog[open]"); ok(pg); pid = vorgang_offen(pg); ruhe(pg)
        speichere(pg, "pruefung", pid, {"zustand": "Voll funktionsfähig"}); ruhe(pg)
        pg.evaluate("() => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/abschluss'); }"); pg.wait_for_selector('[data-a="prAbschliessen"]'); ruhe(pg)
        pg.click('[data-a="prAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
        pg.wait_for_selector("dialog[open] #sigc", timeout=90000)
        L.pruefe(pg.locator("dialog[open] #ds-rolle").input_value() == "Prüfer", "Abschluss fragt nach der Unterschrift (Prüfer)")
        c = pg.locator("dialog[open] #sigc").bounding_box()
        pg.mouse.move(c["x"] + 30, c["y"] + 100); pg.mouse.down(); pg.mouse.move(c["x"] + 200, c["y"] + 60, steps=6); pg.mouse.up(); ok(pg)
        warte(pg, "!document.querySelector('dialog[open]')", 90000)
        q = hol(pg, pid); D = [d for d in liste(pg, "dokument") if d.get("pruefung") == pid and d["art"] == "pruefprotokoll"]
        L.pruefe(q.get("status") == "abgeschlossen" and not q.get("protokoll"), "Prüfung abgeschlossen, kein p.protokoll", (q.get("status"), bool(q.get("protokoll"))))
        L.pruefe(len(D) == 1 and D[0].get("siegel", {}).get("h") and D[0].get("us_pruefer"), "Dokument versiegelt und vom Prüfer unterschrieben", D and list(D[0]))
        L.pruefe(D and D[0].get("pdf"), "PDF an der Anlage", D and D[0].get("pdf"))
        L.pruefe(D and any(x.get("art") == "html" and "Prüfpunkte" in x.get("html", "") for x in D[0]["bloecke"]), "Inhalt aus den Prüfdaten")
        pg.goto(U.host + "/#/pruefung/" + pid); pg.wait_for_selector("#pr-protokoll")
        L.pruefe("unterschrieben" in pg.inner_text("#pr-protokoll") or "Unterschriften" in pg.inner_text("#pr-protokoll"), "Abschlussseite verlinkt das Dokument", pg.inner_text("#pr-protokoll"))
        # Storno → neuer Stand mit Vermerk
        pg.click('[data-a="prStorno"]'); pg.wait_for_selector("dialog[open]"); pg.locator("dialog[open] input, dialog[open] textarea").first.fill("falsche Anlage"); ok(pg)
        for _ in range(120):
            D = sorted([d for d in liste(pg, "dokument") if d.get("pruefung") == pid and d["art"] == "pruefprotokoll"], key=lambda d: d.get("rev") or 0)
            if len(D) == 2 and D[1].get("siegel"): break
            pg.wait_for_timeout(500)
        L.pruefe(len(D) == 2 and D[1].get("rev") == 1 and "STORNIERT" in str(D[1]["bloecke"]) and D[0].get("us_pruefer"), "Storno: neuer Stand R01 mit Vermerk, alte Fassung bleibt mit Unterschrift", [(d.get("rev"), bool(d.get("siegel"))) for d in D])
        # alte Prüfung mit p.protokoll: Anzeige wie bisher
        alt = speichere(pg, "pruefung", None, {"anlage": "a1", "art": "Wartung", "jahr": 2025, "quartal": 1, "datum": "2025-02-01", "status": "abgeschlossen", "abgeschlossen": "2025-02-01T10:00:00Z", "protokoll": "<html><body><p>ALTES PROTOKOLL</p></body></html>"})
        pg.goto(U.host + "/#/pruefung/" + alt); pg.wait_for_selector("iframe.protokoll")
        warte(pg, "document.querySelector('iframe.protokoll').contentDocument?.body?.innerText.includes('ALTES PROTOKOLL')"); L.gut("alte Prüfung zeigt p.protokoll wie bisher")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
