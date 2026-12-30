"""Browsertest Lastenheft 16.12.2026 (2.5/2.6, D1, E): Kopf des Dokumenteditors in einer Zeile, Fertigstellen versiegelt,
Protokolle fragen nach der Unterschrift, Unterschrift je Rolle nachholen, PDF an der Anlage genau einmal (ersetzt),
Verzeichnisse ohne Unterschriftsfrage, Ändern eines versiegelten Dokuments (Revision / Unterschriften ungültig), Stammdaten-Popup.
Aufruf: python tests/browser_dokument_siegel.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, speichere, ok, sync_playwright, req

L = Lauf("Dokument: Siegel und Unterschrift")
U = aufbauen()


def zeichne(pg):
    pg.wait_for_selector("dialog[open] #sigc"); c = pg.locator("dialog[open] #sigc").bounding_box()
    pg.mouse.move(c["x"] + 30, c["y"] + 100); pg.mouse.down(); pg.mouse.move(c["x"] + 140, c["y"] + 50, steps=6); pg.mouse.move(c["x"] + 240, c["y"] + 120, steps=6); pg.mouse.up()


def pdfs(did):
    s, x = req(U.host, "/api/dateien?anlage=a1", None, U.A)
    return [f for f in (x if isinstance(x, list) else x.get("liste", [])) if f.get("bezug") == "dokument:" + did]


def abgelegt(pg, did, unterschriften, alt=None):
    """Wartet, bis das PDF zu diesem Stand liegt: Die Unterschrift steht schon am Dokument, bevor das PDF dazu erzeugt ist → Kennung oder None"""
    for _ in range(120):
        d = hol(pg, did)
        if d.get("pdf") and d["pdf"] != alt and (d.get("html") or "").count("<svg") == unterschriften and [f["id"] for f in pdfs(did)] == [d["pdf"]]: return d["pdf"]
        pg.wait_for_timeout(500)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("localStorage.setItem('dk-vorschau-offen', '1')")   # 20.12.2026: Vorschau im Editor ist eingeklappt; dieser Test prüft sie
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        kopf = {"kunde": "Musterbau GmbH", "kundeAdresse": "Hauptstr. 1", "objekt": "Halle", "objektAdresse": "", "kundenNr": "", "auftragsNr": "A-1"}
        did = speichere(pg, "dokument", None, {"anlage": "a1", "art": "ibnprotokoll", "titel": "Inbetriebnahmeprotokoll", "kopf": kopf,
                                               "bloecke": [{"art": "kopfdaten"}, {"art": "text", "text": "Anlage in Betrieb genommen"}, {"art": "unterschrift", "rollen": ["Errichter", "Betreiber"]}]})
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector("#dk-vorschau")
        reihe = pg.evaluate("() => [...document.querySelectorAll('.editorkopf > .knopfreihe > [data-a], .editorkopf > .knopfreihe > details')].map(e => e.dataset.a || e.id)")
        L.pruefe(reihe == ["dkStamm", "dkDruck", "dkFertig", "dk-mehr"], "Kopf: Stammdaten · Vorschau · Fertigstellen · ⋯", reihe)
        L.pruefe(pg.evaluate("() => { const k = document.querySelector('.editorkopf'); const t = k.querySelector('h1,h2').getBoundingClientRect(), f = k.querySelector('[data-a=dkFertig]').getBoundingClientRect(); return Math.abs(t.top - f.top) < 40; }"),
                 "Titel und Knöpfe in einer Zeile")
        # Stammdaten-Popup: nur Felder des Dokuments, „nur hier“ merkt sich die Anlage
        pg.click('[data-a="dkStamm"]'); pg.wait_for_selector("dialog[open] #ks-liste")
        felder = pg.evaluate("() => [...document.querySelectorAll('dialog[open] .ks-zeile')].map(z => z.dataset.feld)")
        L.pruefe(felder == ["kunde", "kundeAdresse", "objekt", "auftragsNr"], "Popup nur mit Feldern, die im Dokument vorkommen", felder)
        pg.fill("dialog[open] #ks-objekt", "Halle Nord"); ok(pg)
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument?.body?.innerText.includes('Halle Nord')")
        a = hol(pg, "a1"); kv = [v for k, v in a.items() if k.startswith("kv_")]
        L.pruefe(hol(pg, did)["kopf"]["objekt"] == "Halle Nord" and hol(pg, "o1")["name"] != "Halle Nord" and kv and kv[0]["wert"] == "Halle Nord", "„nur hier“ ändert das Dokument, nicht das Objekt; Wert gemerkt", kv)
        pg.click('[data-a="dkStamm"]'); pg.wait_for_selector("dialog[open] #ks-liste"); pg.fill("dialog[open] #ks-objekt", ""); pg.click("dialog[open] #ks-objekt")
        L.pruefe(pg.locator("dialog[open] .fl [role=option]", has_text="Halle Nord").count() >= 1, "gemerkter Wert beim nächsten Öffnen wählbar")
        pg.keyboard.press("Escape"); pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")
        # Fertigstellen → Siegel, Unterschriftsfrage
        pg.click('[data-a="dkFertig"]'); ok(pg); zeichne(pg)
        L.pruefe(pg.locator("dialog[open] #ds-rolle").input_value() == "Errichter", "Unterschrift fragt zuerst die offene Rolle Errichter")
        ok(pg); pg.wait_for_selector('#dk-us p[data-rolle="Betreiber"] [data-a="dkSign"]')
        warte(pg, "(document.querySelector('#dk-us p[data-rolle=\"Errichter\"]')?.textContent || '').includes('✓')", 10000)   # CI: Zwischenstand nach dem Siegel, bevor die Unterschrift gezeichnet ist
        d = hol(pg, did)
        L.pruefe(d.get("siegel", {}).get("h") and d.get("us_errichter", {}).get("h") and d.get("fertig"), "Fertigstellen versiegelt, Unterschrift Errichter an das Siegel gebunden", list(d))
        L.pruefe("✓" in pg.locator('#dk-us p[data-rolle="Errichter"]').inner_text() and "ausstehend" in pg.locator('#dk-us p[data-rolle="Betreiber"]').inner_text(), "Errichter ✓, Betreiber ausstehend mit „nachholen“")
        pdf1 = abgelegt(pg, did, 1)
        L.pruefe(pdf1 and len(pdfs(did)) == 1, "PDF an der Anlage abgelegt", pdfs(did))
        L.pruefe(pg.locator('[data-a="dkBlockNeu"]').count() == 0 and pg.locator('[data-a="dkFertig"]').count() == 0 and pg.locator('[data-a="dkAendern"]').count() == 1, "versiegelt: keine Bearbeitung, „Ändern …“ statt Fertigstellen")
        # nachholen → PDF ersetzt
        pg.click('#dk-us p[data-rolle="Betreiber"] [data-a="dkSign"]'); zeichne(pg)
        L.pruefe(pg.locator("dialog[open] #ds-rolle").input_value() == "Betreiber", "nachholen wählt die Rolle Betreiber")
        pg.fill("dialog[open] #ds-name", "Bernd Betreiber"); ok(pg)
        warte(pg, "document.querySelector('#dk-us')?.dataset.stand === 'vollstaendig'")
        pdf2 = abgelegt(pg, did, 2, pdf1); P = pdfs(did)
        L.pruefe(pdf2 and len(P) == 1 and P[0]["id"] == pdf2, "nachgeholte Unterschrift: PDF neu, genau einmal an der Anlage", P)
        dom = pg.evaluate("() => { const f = document.querySelector('#dk-vorschau').contentDocument; return { img: [...f.querySelectorAll('img')].filter(i => !i.classList.contains('logo')).length, svg: f.querySelectorAll('.ulinie svg').length, txt: f.body.innerText }; }")
        L.pruefe(dom["img"] == 0 and dom["svg"] == 2 and "Bernd Betreiber" in dom["txt"], "beide Unterschriften als SVG im Dokument, kein Bild", dom)
        # zwei Unterschriften kurz nacheinander, das erste PDF braucht länger: das abgelegte PDF zeigt trotzdem den letzten Stand
        html = pg.evaluate("""async id => { const s = await import('./js/speicher.js'), m = await import('./js/dokumenteditor.js'), f = window.fetch; let n = 0;
            window.fetch = async (...a) => { if (String(a[0]).includes('dokument/pdf') && !n++) await new Promise(r => setTimeout(r, 5000)); return f(...a); };
            const vor = s.hol(id).us_betreiber, eins = m.pdfErneuern(id); await new Promise(r => setTimeout(r, 300));
            s.speichere('dokument', id, { us_betreiber: { ...vor, name: 'Berta Betreiber' } }); await Promise.all([eins, m.pdfErneuern(id)]); window.fetch = f; return s.hol(id).html; }""", did)
        L.pruefe("Berta Betreiber" in html and abgelegt(pg, did, 2), "zwei PDF-Aufträge gleichzeitig: der letzte Stand gewinnt")
        # Verzeichnis: keine Unterschriftsfrage
        mg = speichere(pg, "dokument", None, {"anlage": "a1", "art": "mgverz", "titel": "Meldegruppenverzeichnis", "kopf": kopf,
                                              "bloecke": [{"art": "kopfdaten"}, {"art": "tabelle", "kopf": ["MG", "Text"], "zeilen": [["1", "Flur"]]}]})
        pg.goto(U.host + "/#/dokument/" + mg); pg.wait_for_selector('[data-a="dkFertig"]'); pg.click('[data-a="dkFertig"]'); ok(pg)
        pg.wait_for_selector('[data-a="dkAendern"]'); pg.wait_for_timeout(500)
        L.pruefe(pg.locator("dialog[open] #sigc").count() == 0 and hol(pg, mg).get("siegel", {}).get("h"), "Meldegruppenverzeichnis: versiegelt ohne Unterschriftsfrage")
        # Ändern → „Unterschriften werden ungültig“ (Administrator)
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector('[data-a="dkAendern"]'); pg.click('[data-a="dkAendern"]')
        pg.wait_for_selector("dialog[open] button[value=aendern]")
        L.pruefe(pg.locator("dialog[open] button[value=ok]").inner_text() == "Revision anlegen", "Gefahr-Dialog bietet „Revision anlegen“")
        # Revision anlegen: neuer Stand R01 als Entwurf, die unterschriebene Fassung bleibt unverändert
        pg.click("dialog[open] button[value=ok]"); pg.wait_for_selector("dialog[open] #dk-notiz"); pg.fill("dialog[open] #dk-notiz", "Melder ergänzt"); ok(pg)
        warte(pg, "location.hash.startsWith('#/dokument/') && !location.hash.includes(%r)" % did)
        neu = pg.evaluate("location.hash.split('/')[2].split('?')[0]"); dn, da = hol(pg, neu), hol(pg, did)
        L.pruefe(dn.get("rev") == 1 and not dn.get("siegel") and not any(k.startswith("us_") for k in dn) and da.get("us_betreiber") and da.get("siegel"), "Revision: neuer Entwurf ohne Siegel, alte Fassung mit Unterschriften", (dn.get("rev"), list(dn)))
        pg.wait_for_selector('[data-a="dkBlockNeu"]'); L.gut("neuer Stand ist bearbeitbar")
        # „Ändern, Unterschriften werden ungültig“ am alten Stand ist nicht mehr möglich (nicht der neueste) – am Verzeichnis prüfen
        pg.goto(U.host + "/#/dokument/" + mg); pg.wait_for_selector('[data-a="dkAendern"]'); pg.click('[data-a="dkAendern"]'); pg.click("dialog[open] button[value=aendern]")
        pg.wait_for_selector('[data-a="dkFertig"]')
        L.pruefe(not hol(pg, mg).get("siegel") and not hol(pg, mg).get("fertig"), "„Ändern“ hebt das Siegel auf (im Verlauf vermerkt)", hol(pg, mg).get("verlauf"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
