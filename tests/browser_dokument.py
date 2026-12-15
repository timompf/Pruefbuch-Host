"""Browsertest 1.7.0 (E2–E6): Logo in der Kopfleiste, Dokument aus den Daten erzeugen, bearbeiten, unterschreiben (nur Strichdaten,
kein Bild im DOM, danach gesperrt), Ausdruck ohne Unterschrift, Fertigstellen mit PDF-Ablage. Aufruf: python tests/browser_dokument.py"""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, ibn_starten, sync_playwright, expect, HIER, req

L = Lauf("Dokument")
U = aufbauen()
try:
    png = open(os.path.join(HIER, "beispieldaten", "plan_bild.png"), "rb").read()
    s, x = req(U.host, "/api/dateien?anlage=vorlagen&name=firmenlogo.png&kat=Vorlage&bezug=vorlage:logo", None, U.A, "POST", roh=png)
    L.pruefe(s == 200, "Administrator legt das Logo ab", (s, x))
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        pg.click('[data-reiter="anlage"]'); pg.click('[data-a="iaGruppeNeu"]'); pg.fill("dialog[open] #f-mg", "2"); pg.fill("dialog[open] #mw-bis", "3"); ok(pg)
        pg.click('[data-reiter="dokumentation"]'); pg.wait_for_selector("#dk-erzeugen")
        pg.click('#dk-erzeugen [data-art="mgverz"]'); warte(pg, "location.hash.startsWith('#/dokument/')"); did = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
        pg.wait_for_selector("#dk-vorschau"); warte(pg, "document.querySelector('#dk-vorschau').contentDocument && document.querySelector('#dk-vorschau').contentDocument.querySelector('.kachel')")
        fr = pg.frame_locator("#dk-vorschau")
        L.pruefe(fr.locator(".kachel").count() == 3, "Kopf aus drei Kacheln")
        L.pruefe(fr.locator("img.logo").count() == 1, "Firmenlogo im Kopf eingebettet")
        txt = fr.locator("table.daten").inner_text()
        L.pruefe("Flur EG" in txt and re.search(r"\b2\b", txt), "Meldegruppenverzeichnis aus dem Entwurf (Bestand + neu)", txt)
        L.pruefe("Musterbau GmbH" in fr.locator("table.kopfdaten").inner_text(), "Kopfdaten Kunde/Objekt")
        # bearbeiten: Textabschnitt + Unterschriftsfeld
        pg.click('[data-a="dkBlockNeu"][data-art="text"]'); pg.locator('#dk-bloecke textarea[data-f="text"]').last.fill("Hinweis zur Anlage"); pg.locator('#dk-bloecke textarea[data-f="text"]').last.dispatch_event("change")
        pg.click('[data-a="dkBlockNeu"][data-art="unterschrift"]')
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument.body.innerText.includes('Hinweis zur Anlage')"); L.gut("Textblock bearbeitet, Vorschau aktuell")
        # unterschreiben
        pg.click('[data-a="dkSign"]'); pg.wait_for_selector("dialog[open] #sigc"); c = pg.locator("dialog[open] #sigc").bounding_box()
        pg.mouse.move(c["x"] + 30, c["y"] + 100); pg.mouse.down(); pg.mouse.move(c["x"] + 120, c["y"] + 60, steps=6); pg.mouse.move(c["x"] + 220, c["y"] + 130, steps=6); pg.mouse.up()
        ok(pg); pg.wait_for_selector(".dk-sig")
        d = hol(pg, did); sig = list(d["unterschriften"].values())[0]
        L.pruefe(sig.get("striche") and len(sig["h"]) == 64 and "bild" not in sig, "Unterschrift als gebundene Strichdaten gespeichert", sig.keys())
        L.pruefe("gültig" in pg.locator(".dk-sig").inner_text(), "Prüfsumme passt zum Dokument")
        dom = pg.evaluate("""() => { const f = document.querySelector('#dk-vorschau').contentDocument; const html = document.documentElement.outerHTML + f.documentElement.outerHTML;
            return { imgs: [...document.querySelectorAll('img'), ...f.querySelectorAll('img')].filter(i => !i.classList.contains('logo')).map(i => i.src), blob: /blob:/.test(html), data: /data:image\\/(?!png;base64,iVBOR)/.test(html) || /src="data:image\\/png[^"]*"[^>]*alt="Unterschrift"/.test(html), svg: f.querySelectorAll('.ulinie svg path').length }; }""")
        L.pruefe(not dom["imgs"] and not dom["blob"] and not dom["data"] and dom["svg"] >= 1, "DOM ohne Bild/Blob/Data-URL der Unterschrift, Anzeige als SVG-Pfad", dom)
        L.pruefe(pg.locator('#dk-bloecke textarea[data-f="text"]').last.is_disabled(), "nach der Unterschrift gesperrt")
        L.pruefe(pg.locator('[data-a="dkBlockNeu"]').count() == 0, "keine Bearbeitung mehr möglich")
        L.pruefe(pg.evaluate("() => typeof HTMLCanvasElement.prototype.toDataURL") == "function" and "toDataURL" not in pg.evaluate("async () => (await (await fetch('js/kern.js')).text())"), "Zeichenfläche ohne toDataURL")
        html_ohne = pg.evaluate("async id => { const m = await import('./js/dokumenteditor.js'), s = await import('./js/speicher.js'); return m.dokHtml(s.hol(id), { ohneUnterschrift: true }); }", did)
        L.pruefe("<path" not in html_ohne.split("unterschriften")[-1] and "ulinie" in html_ohne, "Ausdruck ohne Unterschrift: leeres Unterschriftsfeld")
        # Veränderung nach der Unterschrift fällt auf
        speichere(pg, "dokument", did, {"bloecke": d["bloecke"] + [{"art": "text", "text": "nachträglich"}]})
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector(".dk-sig")
        L.pruefe("passt nicht zum Dokument" in pg.locator(".dk-sig").inner_text(), "Änderung nach der Unterschrift fällt auf")
        speichere(pg, "dokument", did, {"bloecke": d["bloecke"]})
        # fertigstellen
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector('[data-a="dkFertig"]'); pg.click('[data-a="dkFertig"]'); ok(pg)
        warte(pg, "(() => { const t = document.querySelectorAll('.toast'); return t.length && /Fertiggestellt/.test(t[t.length-1].textContent); })()", 60000)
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
