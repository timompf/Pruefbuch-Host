"""Browsertest – Reiterleisten überall wie bei den Vorgängen: eine Zeile, Überzähliges unter „Mehr ▾“ (Wunsch 11.12.2026).
Aufruf: python tests/browser_leisten.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Reiterleisten")
U = aufbauen(weitere=({"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Halle", "datum": "2026-12-01", "status": "offen"}},
                      {"id": "e92", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "datum": "2026-12-05", "status": "offen"}}))
passt = lambda pg, sel: pg.evaluate("s => { const e = document.querySelector(s); return !!e && e.scrollWidth <= e.clientWidth + 1; }", sel)
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.set_viewport_size({"width": 412, "height": 900})
        for name, hash_, sel in (("Anlage", "/#/anlage/a1", ".seitenmenue"), ("Anlagentechnik", "/#/anlage/a1/technik", ".unterreiter"), ("Vorgänge", "/#/vorgaenge", "#vgtab")):
            pg.goto(U.host + hash_); pg.wait_for_selector(sel + " details.mehr summary", timeout=8000)
            L.pruefe(passt(pg, sel) and pg.evaluate("document.documentElement.scrollWidth") <= 412 and pg.locator(sel + " details.mehr summary").is_visible(), name + ": eine Zeile, „Mehr“ sichtbar")
        # Auftragskette Stufe 1 (19.12.2026, gewollte Änderung): der Auftrag hat die Ablaufleiste – eine Zeile zum Wischen, ohne „Mehr“
        pg.goto(U.host + "/#/auftrag/au9"); pg.wait_for_selector("#au-ablauf")
        L.pruefe(pg.locator("#au-ablauf details.mehr").count() == 0 and pg.evaluate("document.documentElement.scrollWidth") <= 412 and pg.evaluate("getComputedStyle(document.querySelector('#au-ablauf')).overflowX") == "auto", "Auftrag: Ablaufleiste in einer Zeile, wischbar, ohne „Mehr“")
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector(".seitenmenue details.mehr summary")
        lage = pg.evaluate("() => { const n = document.querySelector('.seitenmenue'), c = n.nextElementSibling; return [getComputedStyle(n).top, n.getBoundingClientRect().bottom <= c.getBoundingClientRect().top + 1]; }")
        L.pruefe(lage[1], "eingepasste Leiste verdeckt den Inhalt nicht (Suite: browser_layout dialoge)", lage)
        pg.click(".seitenmenue details.mehr summary"); bb = pg.locator(".seitenmenue .mehr-liste").bounding_box()
        L.pruefe(bb["x"] >= 0 and bb["x"] + bb["width"] <= 412, "Mehr-Liste im Bild", bb)
        pg.locator(".seitenmenue .mehr-liste a").last.click(); warte(pg, "location.hash.split('/').length > 3")
        pg.wait_for_selector(".seitenmenue a.aktiv"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator(".seitenmenue > a.aktiv").count() == 1 and passt(pg, ".seitenmenue"), "gewählter Reiter aus „Mehr“ steht sichtbar in der Leiste", pg.evaluate("location.hash"))
        pg.keyboard.press("Escape")
        # Review 11.12.: ruhig im Leerlauf, „Mehr“ bleibt bei fremden Änderungen offen, Wischen kennt die Reiter in „Mehr“, Wiki unberührt
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector(".seitenmenue details.mehr summary"); pg.wait_for_timeout(500)
        n = pg.evaluate("""() => new Promise(r => { let n = 0; const o = new MutationObserver(R => { n += R.length; }); o.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] }); setTimeout(() => { o.disconnect(); r(n); }, 2000); })""")
        L.pruefe(n <= 2, "Leerlauf: keine Dauerschleife von Änderungen (Review Important 2)", n)
        pg.click(".seitenmenue details.mehr summary")
        pg.evaluate("() => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = 'x'; document.body.appendChild(d); setTimeout(() => d.remove(), 50); }"); pg.wait_for_timeout(400)
        L.pruefe(pg.locator(".seitenmenue details.mehr[open]").count() == 1, "„Mehr“ bleibt offen bei fremder Änderung")
        # 12.12.: Neuzeichnen im Hintergrund (Abgleich) baut die Leiste neu – „Mehr“ blieb dabei nicht offen (wackeliger Test oben, Klick in die Liste ging ins Leere)
        pg.evaluate("async () => { const A = await import('./js/app.js'); A.neuZeichnen(); }"); pg.wait_for_timeout(500)
        L.pruefe(pg.locator(".seitenmenue details.mehr[open]").count() == 1 and pg.locator(".seitenmenue .mehr-liste a").last.is_visible(), "„Mehr“ bleibt offen, wenn die Seite im Hintergrund neu gezeichnet wird")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        pg.evaluate("async () => { const A = await import('./js/app.js'); A.neuZeichnen(); }"); pg.wait_for_timeout(500)
        L.pruefe(pg.locator(".seitenmenue details.mehr[open]").count() == 0, "geschlossenes „Mehr“ bleibt nach dem Neuzeichnen zu")
        pg.click(".seitenmenue details.mehr summary"); pg.goto(U.host + "/#/anlage/a1/technik"); pg.wait_for_timeout(400); pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector(".seitenmenue details.mehr summary"); pg.wait_for_timeout(400)
        L.pruefe(pg.locator(".seitenmenue details.mehr[open]").count() == 0, "nach einem Seitenwechsel ist „Mehr“ wieder zu")
        vor = pg.evaluate("""async () => { const w = await import('./js/wischen.js'); let l = document.querySelector('.seitenmenue');
          const R = [...l.querySelectorAll(':scope > a')], ziel = R.at(-1); ziel.click(); await new Promise(r => setTimeout(r, 700)); l = document.querySelector('.seitenmenue');
          const zeile = [...l.querySelectorAll(':scope > a')].map(a => a.textContent), mehr = [...l.querySelectorAll('.mehr-liste a')].map(a => a.textContent);
          return [w.nachbar(l, 1)?.textContent || '', zeile, mehr]; }""")
        L.pruefe(vor[0] and vor[0] not in vor[1] and vor[0] in vor[2], "Wischen/„›“: nächster Reiter auch aus „Mehr“", vor)
        letzter = pg.evaluate("async () => { const w = await import('./js/wischen.js'), l = document.querySelector('.seitenmenue'); const E = [...l.querySelectorAll('a')]; E.at(-1).click(); await new Promise(r => setTimeout(r, 600)); const l2 = document.querySelector('.seitenmenue'); return [w.nachbar(l2, 1) === null, w.nachbar(l2, -1)?.textContent || '']; }")
        L.pruefe(letzter[0] and letzter[1], "letzter Reiter: kein „›“, „‹“ vorhanden", letzter)
        pg.goto(U.host + "/#/wiki"); pg.wait_for_selector(".wikinav"); pg.wait_for_timeout(400)
        L.pruefe(pg.locator(".wikinav details.mehr.auto").count() == 0, "Wiki-Navigation wird nicht eingepasst (Review Important 4)")
        pg.set_viewport_size({"width": 1280, "height": 900}); pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector(".seitenmenue a"); pg.wait_for_timeout(400)
        L.pruefe(pg.locator(".seitenmenue details.mehr").count() == 0, "breiter Bildschirm: Seitenleiste vollständig, ohne „Mehr“")
        # Wunsch 20.12.2026: Abschnitte eines Schritts im Auftrag nicht hinter „Mehr“ verstecken, wenn die Zeile Platz hat
        ZEILE = "#ph-abschnitte .ph-leiste > a"
        mehr_sichtbar = lambda: pg.evaluate("() => { const d = document.querySelector('#ph-abschnitte > details.mehr'); return !!d && !d.hidden && d.offsetParent !== null; }")
        pg.goto(U.host + "/#/auftrag/au9/phase-e92"); pg.wait_for_selector(ZEILE); pg.wait_for_timeout(400)
        R = [x.strip() for x in pg.locator(ZEILE).all_inner_texts()]
        L.pruefe(R == ["Angaben", "Bericht", "Dokumente", "Notizen", "Bemerkungen", "Mängel"] and not mehr_sichtbar() and passt(pg, "#ph-abschnitte .ph-leiste"), "Auftrag, breit: alle Abschnitte in der Zeile, kein „Mehr“", R)
        pg.goto(U.host + "/#/auftrag/au9/phase-e92/bemerkungen"); pg.wait_for_selector("#ph-abschnitte a.aktiv"); pg.wait_for_timeout(400)
        R = [x.strip() for x in pg.locator(ZEILE).all_inner_texts()]
        L.pruefe(R == ["Angaben", "Bericht", "Dokumente", "Notizen", "Bemerkungen", "Mängel"] and not mehr_sichtbar(), "Auftrag, breit: Reihenfolge bleibt, auch wenn ein Abschnitt aus „Mehr“ aktiv ist", R)
        nb = pg.evaluate("async () => { const w = await import('./js/wischen.js'); return w.nachbar(document.querySelector('#ph-abschnitte'), 1)?.textContent || ''; }")
        L.pruefe(nb == "Mängel", "Wischen/„›“: Nachbar nach der sichtbaren Reihenfolge", nb)
        pg.set_viewport_size({"width": 360, "height": 900}); pg.wait_for_timeout(500)
        R = [x.strip() for x in pg.locator(ZEILE).all_inner_texts()]
        L.pruefe(mehr_sichtbar() and len(R) < 6 and "Bemerkungen" in R and passt(pg, "#ph-abschnitte .ph-leiste") and pg.evaluate("document.documentElement.scrollWidth") <= 360, "Auftrag, schmal: Überzähliges wieder unter „Mehr“, aktiver Abschnitt sichtbar", R)
        M = pg.eval_on_selector_all("#ph-abschnitte .mehr-liste a", "l => l.map(x => x.textContent.trim())")
        L.pruefe(sorted(R + M) == sorted(["Angaben", "Bericht", "Dokumente", "Notizen", "Bemerkungen", "Mängel"]), "schmal: jeder Abschnitt genau einmal (Zeile oder „Mehr“)", [R, M])
        pg.set_viewport_size({"width": 1280, "height": 900}); pg.wait_for_timeout(500)
        L.pruefe(not mehr_sichtbar() and len(pg.locator(ZEILE).all_inner_texts()) == 6, "wieder breit: „Mehr“ verschwindet")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
