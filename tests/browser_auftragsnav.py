"""Browsertest – Navigationsleiste links im Auftrag (Entwurf 2026-12-20-vorgangsnavigation-design.md):
Gruppen je Schritt mit Abschnitten, Einklappen (gemerkt), interner Auftrag, Handy als Schublade mit ☰, Blättern.
Aufruf: python tests/browser_auftragsnav.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Navigationsleiste links im Auftrag")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(weitere=(
    E("auR", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-500", "titel": "Erweiterung Halle", "datum": "2026-12-01", "status": "Beauftragt", "positionen": []}),
    E("eS", "einsatz", {"anlage": "a1", "auftrag": "auR", "art": "stoerung", "titel": "Störung", "datum": "2026-12-02", "status": "abgeschlossen"}),
    E("pI", "pruefung", {"anlage": "a1", "auftrag": "auR", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-05"], "datum": "2026-12-05", "status": "laufend", "techniker": ["Ada Admin"]}),
    E("eA", "einsatz", {"anlage": "a1", "auftrag": "auR", "art": "abnahme", "titel": "Abnahme", "datum": "2026-12-10", "status": "offen"}),
    E("auI", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "I-2026-001", "intern": True, "titel": "Wartung Q4", "datum": "2026-12-10", "status": "Beauftragt", "positionen": []}),
    E("pW", "pruefung", {"anlage": "a1", "auftrag": "auI", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "status": "laufend", "techniker": ["Ada Admin"]}),
))
AUF = "k => document.querySelector(`#au-ablauf .an-gruppe[data-gruppe=\"${k}\"] .an-pf`)?.getAttribute('aria-expanded')"
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/auftrag/auR/phase-pI"); pg.wait_for_selector("#au-ablauf #ph-abschnitte"); pg.wait_for_timeout(400)
        nb, ib = pg.locator("#au-ablauf").bounding_box(), pg.locator("#au-inhalt").bounding_box()
        L.pruefe(nb["x"] + nb["width"] <= ib["x"] and nb["width"] < 260 and pg.locator(".ablaufleiste, #ph-abschnitte details.mehr, #au-reiter.unterreiter").count() == 0,
                 "PC: Leiste links neben dem Inhalt, keine waagerechten Leisten und kein „Mehr“", [nb, ib])
        G = pg.locator("#au-ablauf .an-gruppe").evaluate_all("l => l.map(g => g.dataset.gruppe)")
        L.pruefe(G[0] == "uebersicht" and "arbeiten" in G and G.index("phase-eS") < G.index("phase-pI") < G.index("phase-eA") and G[-1] == "schritt-abschluss", "Gruppen: Auftrag, Arbeiten, Schritte in Reihenfolge, Abschluss", G)
        A = pg.locator("#ph-abschnitte a").evaluate_all("l => l.map(a => a.firstChild.textContent.trim() + (a.classList.contains('neben') ? '°' : ''))")
        L.pruefe(A[:2] == ["Angaben", "Anlagendaten erfassen"] and "Melder prüfen" in A and not any("Notizen" in x or "Bemerkungen" in x for x in A) and "Bericht" in A, "Abschnitte der Inbetriebnahme untereinander, Nebenabschnitte grau unter dem Trennstrich", A)
        L.pruefe(pg.evaluate(AUF, "phase-pI") == "true" and pg.evaluate(AUF, "phase-eA") == "false" and pg.evaluate(AUF, "uebersicht") == "false", "geöffnete Phase aufgeklappt, übrige zu")
        L.pruefe(pg.locator("#au-ablauf [aria-current=page]").count() == 1 and pg.locator("#au-ablauf [aria-current=page]").evaluate("a => a.firstChild.textContent") == "Angaben", "genau ein aktueller Eintrag (erster Abschnitt)")
        L.pruefe(pg.locator('#au-ablauf a[data-reiter="phase-eS"]').get_attribute("data-stand") == "fertig" and "✓" in pg.inner_text('#au-ablauf a[data-reiter="phase-eS"]'), "Standzeichen an der Überschrift")
        pg.click('#ph-abschnitte a[data-abschnitt="pruefung"]'); warte(pg, "location.hash === '#/auftrag/auR/phase-pI/pruefung'"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("#ph-abschnitte a.aktiv").evaluate("a => a.firstChild.textContent") == "Melder prüfen", "Klick auf einen Abschnitt öffnet ihn")
        L.pruefe(pg.locator("#ph-abschnitte a").evaluate_all("l => l.every(a => a.scrollWidth <= a.clientWidth)"), "alle Namen passen ungekürzt in die Leiste")
        # Einklappen: ohne Springen, auf dem Gerät gemerkt
        pg.evaluate("scrollTo(0, 60)"); y = pg.evaluate("scrollY")
        pg.click('#au-ablauf .an-gruppe[data-gruppe="phase-eA"] .an-pf'); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate(AUF, "phase-eA") == "true" and pg.locator('#au-ablauf .an-gruppe[data-gruppe="phase-eA"] .an-abschnitte').is_visible() and pg.evaluate("scrollY") == y, "Pfeil klappt eine andere Phase auf, ohne zu springen")
        pg.click('#au-ablauf .an-gruppe[data-gruppe="phase-pI"] .an-pf'); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate(AUF, "phase-pI") == "false" and pg.locator("#ph-abschnitte").is_hidden() and "auR/phase-pI/pruefung" in pg.evaluate("location.hash"), "Pfeil klappt die geöffnete Phase zu, die Seite bleibt")
        pg.reload(); pg.wait_for_selector("#au-ablauf"); pg.wait_for_timeout(400)
        L.pruefe(pg.evaluate(AUF, "phase-eA") == "true" and pg.evaluate(AUF, "phase-pI") == "false", "nach dem Neuladen: Klappzustand gemerkt")
        pg.click('#au-ablauf a[data-reiter="phase-pI"]'); pg.wait_for_timeout(500)
        L.pruefe(pg.evaluate(AUF, "phase-pI") == "true", "Klick auf den Namen öffnet und klappt die Gruppe auf")
        pg.click('#au-ablauf .an-gruppe[data-gruppe="arbeiten"] a.an-name'); pg.wait_for_selector("#au-reiter a.aktiv")
        L.pruefe(pg.locator("#au-reiter a").all_inner_texts() == ["Bericht", "Zeiten", "Material", "Aufgaben"] and pg.evaluate("location.hash") == "#/auftrag/auR/bericht", "Arbeiten: Name öffnet den Bericht, vier Abschnitte")
        pg.screenshot(path="/tmp/nav_pc.png")
        # interner Auftrag mit einem Vorgang
        pg.goto(U.host + "/#/auftrag/auI/phase-pW"); pg.wait_for_selector("#au-ablauf"); pg.wait_for_timeout(400)
        G = pg.locator("#au-ablauf .an-gruppe").evaluate_all("l => l.map(g => g.dataset.gruppe)")
        L.pruefe(G == ["phase-pW", "uebersicht", "arbeiten"] and pg.inner_text("#haupt h1").startswith("Wartung") and pg.locator("#au-internzeile, #al-neu").count() == 0,
                 "interner Auftrag: Wartung zuerst, dann Auftrag und Arbeiten; keine Sonderzeile, kein „＋“", G)
        HOEHEN = "() => [...document.querySelectorAll('.pk-knoepfe .b, .pk-knoepfe details.mehr > summary')].filter(x => x.checkVisibility()).map(x => Math.round(x.getBoundingClientRect().height))"
        h = pg.evaluate(HOEHEN)
        L.pruefe(pg.locator(".phasenkopf h2").count() == 0 and len(h) >= 2 and len(set(h)) == 1 and pg.locator(".pk-knoepfe .pk-neben #ph-kunde").count() == 1,
                 "Kopf (Rückmeldung 20.12.2026): Name nicht doppelt, eine Knopfzeile, alle Knöpfe gleich hoch", h)
        L.pruefe(pg.locator('#au-ablauf .an-gruppe[data-gruppe="uebersicht"] a').evaluate_all("l => l.map(a => a.textContent.trim())")[1:] == ["Auftragsdaten", "Notizen", "Anhänge", "Dokumente", "Termine"], "interner Auftrag: Auftragsdaten, Notizen, Anhänge, Dokumente, Termine", pg.locator('#au-ablauf .an-gruppe[data-gruppe="uebersicht"] a').all_text_contents())
        # Handy: Schublade
        pg.set_viewport_size({"width": 390, "height": 800}); pg.goto(U.host + "/#/auftrag/auR/phase-pI/pruefung"); pg.wait_for_selector("#an-handy"); pg.wait_for_timeout(500)
        L.pruefe(pg.locator("#an-handy").is_visible() and not pg.locator("#au-ablauf").is_visible() and "Melder" in pg.inner_text("#an-handy") and "Inbetriebnahme" in pg.inner_text("#an-handy"),
                 "Handy: Leiste zu, Kopfzeile „Inbetriebnahme › Melder“", pg.inner_text("#an-handy"))
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: Seite läuft nicht über")
        kb = pg.locator("#an-handy .an-auf").bounding_box(); L.pruefe(kb["height"] >= 44 and kb["width"] >= 300, "Knopf der Leiste: ganze Zeile, mindestens 44 px hoch", kb)
        h = pg.evaluate("[document.querySelector('.phasenkopf details.mehr.punkte > summary').offsetHeight, document.querySelector('.phasenkopf .pk-kopf').offsetHeight]"); L.pruefe(h == [44, 44] and pg.locator(".phasenkopf h2").count() == 1, "Handy: Kopf in einer Zeile, „⋯“ mit 44 px; Name der Phase im Kopf (kein interner Auftrag)", h)   # seit 21.12.2026 liegen die Knöpfe am Handy unter „⋯“
        pg.screenshot(path="/tmp/nav_handy_zu.png")
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(350)
        L.pruefe(pg.locator("#au-ablauf").is_visible() and pg.evaluate("document.activeElement?.getAttribute('aria-current')") == "page", "☰ öffnet die Schublade, Fokus auf dem geöffneten Abschnitt")
        pg.screenshot(path="/tmp/nav_handy_auf.png")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        L.pruefe(not pg.locator("#au-ablauf").is_visible() and pg.evaluate("document.activeElement?.classList.contains('an-auf')"), "Esc schließt, Fokus zurück auf ☰")
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(300); pg.click('#ph-abschnitte a[data-abschnitt="schallmessung"]'); warte(pg, "location.hash.endsWith('/schallmessung')"); pg.wait_for_timeout(400)
        L.pruefe(not pg.locator("#au-ablauf").is_visible() and "Schallmessung" in pg.inner_text("#an-handy"), "Tipp auf einen Abschnitt öffnet ihn und schließt die Schublade")
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(300); pg.mouse.click(380, 400); pg.wait_for_timeout(300)
        L.pruefe(not pg.locator("#au-ablauf").is_visible(), "Tipp neben die Schublade schließt sie")
        # Schublade (Auftraggeber 30.12.2026): offen ist nur der Überpunkt, in dem man ist – auch wenn andere früher aufgeklappt wurden
        OFFEN = "() => [...document.querySelectorAll('#au-ablauf .an-gruppe')].filter(g => g.querySelector('.an-abschnitte')?.checkVisibility()).map(g => g.dataset.gruppe)"
        auf = lambda: (pg.click("#an-handy .an-auf"), pg.wait_for_timeout(300))
        pg.evaluate("localStorage.setItem('sb-nav-auR', JSON.stringify({ 'phase-eA': true, arbeiten: true, 'phase-pI': false }))"); pg.reload(); pg.wait_for_selector("#an-handy"); pg.wait_for_timeout(400); auf()
        L.pruefe(pg.evaluate(OFFEN) == ["phase-pI"], "Schublade: nur der geöffnete Schritt ist aufgeklappt, früher Aufgeklapptes ist zu", pg.evaluate(OFFEN))
        pg.click('#au-ablauf .an-gruppe[data-gruppe="phase-eA"] .an-pf')
        L.pruefe(pg.evaluate(OFFEN) == ["phase-pI", "phase-eA"], "Schublade: ein anderer Überpunkt lässt sich von Hand aufklappen", pg.evaluate(OFFEN))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200); auf()
        L.pruefe(pg.evaluate(OFFEN) == ["phase-pI"], "Schublade: beim nächsten Öffnen ist er wieder zu", pg.evaluate(OFFEN))
        pg.click('#au-ablauf a[data-reiter="arbeiten"]'); warte(pg, "location.hash.endsWith('/bericht')"); pg.wait_for_timeout(500); auf()
        L.pruefe(pg.evaluate(OFFEN) == ["arbeiten"], "Schublade: nach dem Wechsel ist der neue Überpunkt offen, der alte zu", pg.evaluate(OFFEN))
        pg.keyboard.press("Escape"); pg.goto(U.host + "/#/auftrag/auR/phase-pI/schallmessung"); pg.wait_for_selector("#ph-abschnitte", state="attached"); pg.wait_for_timeout(500)
        warte(pg, "!!document.querySelector('#wechsel:not([hidden]) .wz-vor')")
        L.pruefe("Mängel" in pg.inner_text("#wechsel .wz-vor") and "Melder" in pg.inner_text("#wechsel .wz-zurueck"), "Blättern unten: vorheriger und nächster Abschnitt", pg.inner_text("#wechsel"))
        pg.click("#wechsel .wz-vor"); warte(pg, "location.hash.endsWith('/maengel')"); L.gut("„Mängel ›“ blättert weiter")
        # Wischen vom linken Rand (30.12.2026): echte Berührungen über CDP; die App-Hülle (Rand für die Geste freihalten) ist nachgestellt
        c = pg.context.new_cdp_session(pg); c.send("Emulation.setTouchEmulationEnabled", {"enabled": True})
        def zug(x, y, dx, dy=0, halten=False):
            c.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
            for i in range(1, 9): c.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * i / 8, "y": y + dy * i / 8}]}); pg.wait_for_timeout(16)
            if halten: pg.wait_for_timeout(300); auf = pg.locator("body.nav-offen").count() == 1
            c.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(350)
            return halten and auf
        pg.evaluate("() => { window.RAND = []; window.SBAndroid = { ...(window.SBAndroid || {}), randWischen: an => window.RAND.push(an) }; }")
        for name, adresse, nav in (("Auftrag", "#/auftrag/auR/phase-pI/schallmessung", "#au-ablauf"), ("Einstellungen", "#/einstellungen", "#ein-menue")):
            pg.evaluate("a => { location.hash = a; }", adresse); pg.wait_for_selector(nav, state="attached"); pg.wait_for_timeout(500)
            wo = pg.evaluate("location.hash"); da = lambda: pg.locator(nav).is_visible()
            L.pruefe(zug(3, 450, 120, 10, halten=True) and da() and pg.evaluate("location.hash") == wo, f"{name}: Wischen vom Rand öffnet das Seitenmenü schon während der Bewegung, kein Reiterwechsel")
            L.pruefe(pg.evaluate("RAND.at(-1)") is False, f"{name}: bei offenem Menü gehört der Rand wieder „Zurück“", pg.evaluate("RAND"))
            zug(250, 450, -120); L.pruefe(not da() and pg.evaluate("location.hash") == wo, f"{name}: Wischen nach links schließt es, die Seite bleibt")
            zug(3, 400, 20, 160); L.pruefe(not da(), f"{name}: Rollen am Rand öffnet nichts")
            L.pruefe(pg.evaluate("RAND.at(-1)") is True, f"{name}: bei geschlossenem Menü hält die App den Rand frei", pg.evaluate("RAND"))
        pg.evaluate("a => { location.hash = a; }", "#/auftrag/auR/phase-pI/schallmessung"); pg.wait_for_selector("#au-ablauf", state="attached"); pg.wait_for_timeout(500)
        zug(200, 450, 120); L.pruefe(pg.locator("body.nav-offen").count() == 0 and not pg.evaluate("location.hash").endswith("/schallmessung"), "Wischen in der Seitenmitte wechselt weiter den Abschnitt", pg.evaluate("location.hash"))
        pg.evaluate("location.hash = '#/mein'"); pg.wait_for_selector("#au-ablauf", state="detached"); pg.wait_for_timeout(400)
        zug(3, 450, 120); L.pruefe(pg.locator("body.nav-offen").count() == 0 and pg.evaluate("RAND.at(-1)") is False, "Seite ohne Seitenmenü: nichts geht auf, der Rand bleibt frei für „Zurück“")
        pg.set_viewport_size({"width": 1280, "height": 800}); pg.goto(U.host + "/#/auftrag/auR/phase-pI/schallmessung"); pg.wait_for_selector("#au-ablauf"); pg.wait_for_timeout(500)
        zug(3, 450, 120); L.pruefe(pg.locator("body.nav-offen").count() == 0, "breiter Bildschirm: Leiste steht fest, keine Schublade")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
