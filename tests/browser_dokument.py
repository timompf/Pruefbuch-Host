"""Browsertest 1.7.0 (E2–E6): Logo in der Kopfleiste, Dokument aus den Daten erzeugen, bearbeiten, unterschreiben (nur Strichdaten,
kein Bild im DOM, danach gesperrt), Ausdruck ohne Unterschrift, Fertigstellen mit PDF-Ablage. Aufruf: python tests/browser_dokument.py"""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, ibn_starten, sync_playwright, expect, HIER, req, ibn_zu

L = Lauf("Dokument")
U = aufbauen()
try:
    png = open(os.path.join(HIER, "beispieldaten", "plan_bild.png"), "rb").read()
    s, x = req(U.host, "/api/dateien?anlage=vorlagen&name=firmenlogo.png&kat=Vorlage&bezug=vorlage:logo", None, U.A, "POST", roh=png)
    L.pruefe(s == 200, "Administrator legt das Logo ab", (s, x))
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("localStorage.setItem('dk-vorschau-offen', '1')")   # 20.12.2026: Vorschau im Editor ist eingeklappt; dieser Test prüft sie
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        ibn_zu(pg, "anlage"); pg.click('#ia-reiter [data-r="mg"]'); pg.click('[data-a="iaGruppeNeu"]'); pg.fill("dialog[open] #f-mg", "2"); pg.fill("dialog[open] #mw-bis", "3"); ok(pg)
        ibn_zu(pg, "dokumentation"); pg.wait_for_selector("#dk-erzeugen")
        pg.click('#dk-erzeugen [data-art="mgverz"]'); warte(pg, "location.hash.startsWith('#/dokument/')"); did = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
        pg.wait_for_selector("#dk-vorschau"); warte(pg, "document.querySelector('#dk-vorschau').contentDocument && document.querySelector('#dk-vorschau').contentDocument.querySelector('.kachel')")
        fr = pg.frame_locator("#dk-vorschau")
        # 20.12.2026: mit expect (wartet) statt count() – die Vorschau wird nach dem Laden neu gesetzt (srcdoc); count() traf unter Last das leere Zwischendokument
        expect(fr.locator(".kachel")).to_have_count(3); L.gut("Kopf aus drei Kacheln")
        expect(fr.locator("img.logo")).to_have_count(1); L.gut("Firmenlogo im Kopf eingebettet")
        txt = fr.locator("table.daten").inner_text()
        L.pruefe("Flur EG" in txt and re.search(r"\b2\b", txt), "Meldegruppenverzeichnis aus dem Entwurf (Bestand + neu)", txt)
        L.pruefe("Musterbau GmbH" in fr.locator("table.kopfdaten").inner_text(), "Kopfdaten Kunde/Objekt")
        # bearbeiten: Textabschnitt + Unterschriftsfeld
        pg.click('[data-a="dkBlockNeu"][data-art="text"]'); pg.locator('#dk-bloecke textarea[data-f="text"]').last.fill("Hinweis zur Anlage"); pg.locator('#dk-bloecke textarea[data-f="text"]').last.dispatch_event("change")
        pg.click('[data-a="dkBlockNeu"][data-art="unterschrift"]')
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument.body?.innerText.includes('Hinweis zur Anlage')"); L.gut("Textblock bearbeitet, Vorschau aktuell")
        # Lastenheft 16.12.2026 (2.5/2.6): erst fertigstellen (Siegel), dann je Rolle unterschreiben („nachholen“)
        pg.click('[data-a="dkFertig"]'); ok(pg)
        warte(pg, "(() => { const t = document.querySelectorAll('.toast'); return t.length && /Fertiggestellt/.test(t[t.length-1].textContent); })()", 60000)
        pg.click('#dk-us p[data-rolle="Errichter"] [data-a="dkSign"]'); pg.wait_for_selector("dialog[open] #sigc"); c = pg.locator("dialog[open] #sigc").bounding_box()
        pg.mouse.move(c["x"] + 30, c["y"] + 100); pg.mouse.down(); pg.mouse.move(c["x"] + 120, c["y"] + 60, steps=6); pg.mouse.move(c["x"] + 220, c["y"] + 130, steps=6); pg.mouse.up()
        ok(pg); warte(pg, "document.querySelector('#dk-us p[data-rolle=\"Errichter\"]')?.textContent.includes('✓')")
        d = hol(pg, did); sig = d.get("us_errichter") or {}
        L.pruefe(sig.get("striche") and len(sig.get("h", "")) == 64 and "bild" not in sig, "Unterschrift als gebundene Strichdaten gespeichert", list(sig))
        L.pruefe(pg.evaluate("async id => { const G = await import('./js/signatur.js'), s = await import('./js/speicher.js'), d = s.hol(id); return G.unterschriftGueltig(d.us_errichter, d.siegel, G.dokInhalt(d)); }", did), "Prüfsumme passt zum Siegel des Dokuments")
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument?.querySelector('.ulinie svg')")
        dom = pg.evaluate("""() => { const f = document.querySelector('#dk-vorschau').contentDocument; const html = document.documentElement.outerHTML + f.documentElement.outerHTML;
            return { imgs: [...document.querySelectorAll('img'), ...f.querySelectorAll('img')].filter(i => !i.classList.contains('logo')).map(i => i.src), blob: /blob:/.test(html), data: /data:image\\/(?!png;base64,iVBOR)/.test(html), svg: f.querySelectorAll('.ulinie svg path').length }; }""")
        L.pruefe(not dom["imgs"] and not dom["blob"] and not dom["data"] and dom["svg"] >= 1, "DOM ohne Bild/Blob/Data-URL der Unterschrift, Anzeige als SVG-Pfad", dom)
        L.pruefe(pg.locator('#dk-bloecke textarea[data-f="text"]').last.is_disabled(), "fertiggestellt: gesperrt")
        L.pruefe(pg.locator('[data-a="dkBlockNeu"]').count() == 0, "keine Bearbeitung mehr möglich")
        L.pruefe(pg.evaluate("() => typeof HTMLCanvasElement.prototype.toDataURL") == "function" and "toDataURL" not in pg.evaluate("async () => (await (await fetch('js/kern.js')).text())"), "Zeichenfläche ohne toDataURL")
        html_ohne = pg.evaluate("async id => { const m = await import('./js/dokumenteditor.js'), s = await import('./js/speicher.js'); return m.dokHtml(s.hol(id), { ohneUnterschrift: true }); }", did)
        L.pruefe("<path" not in html_ohne.split("unterschriften")[-1] and "ulinie" in html_ohne, "Ausdruck ohne Unterschrift: leeres Unterschriftsfeld")
        L.pruefe(pg.evaluate("async id => { const G = await import('./js/signatur.js'), s = await import('./js/speicher.js'), d = s.hol(id); return G.dokStand({ ...d, bloecke: [...d.bloecke, { art: 'text', text: 'nachträglich' }] }); }", did) == "ungueltig",
                 "Änderung nach der Unterschrift fällt auf")
        d = hol(pg, did)
        name = "%s-Musterbau-Halle-Meldegruppenverzeichnis" % d.get("fertig", "")
        L.pruefe(d.get("fertig") and d.get("gesperrt") and d.get("name") == name, "Fertigstellen setzt Datum, sperrt, Dateiname JJJJ-MM-TT-OBJEKT-DOKUMENT", (d.get("fertig"), d.get("name")))
        L.pruefe(d.get("pdf"), "PDF an der Anlage abgelegt", pg.locator(".toast").last.inner_text())
        if d.get("pdf"):
            s, x = req(U.host, "/api/dateien?anlage=a1", None, U.A)
            f = [y for y in x["liste"] if y["id"] == d["pdf"]]
            L.pruefe(f and f[0]["kat"] == "Dokumentation" and f[0]["name"] == name + ".pdf", "Datei kat „Dokumentation“ mit Dokumentnamen", f)
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
