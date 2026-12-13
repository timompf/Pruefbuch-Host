"""Browsertest 1.7.0 (C3/C4): Plan-Editor – hochladen, abdunkeln, Marker mit Meldertyp setzen, ziehen, Darstellung, Filter, Notizmarker;
Sprung aus der Melder-Matrix per Rechtsklick ohne Änderung des Prüfstands (Wartung). Aufruf: python tests/browser_plaene.py"""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, sync_playwright, expect, HIER

L = Lauf("Pläne")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector('[data-a="plNeu"]')
        pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", "Grundriss EG"); pg.set_input_files("dialog[open] #pl-datei", os.path.join(HIER, "beispieldaten", "plan_bild.png")); ok(pg)
        pg.wait_for_selector("[data-plan]"); plan = liste(pg, "plan")[0]
        L.pruefe(len(plan["seiten"]) == 1, "PNG-Plan mit einer Seite angelegt", plan)
        pg.click("[data-plan]"); pg.wait_for_selector("#pl-svg"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0")
        pg.fill("#pl-dunkel", "50"); pg.dispatch_event("#pl-dunkel", "input")
        L.pruefe(abs(float(pg.eval_on_selector("#pl-bild", "e => e.style.opacity")) - 0.5) < 0.01, "Regler „Plan abdunkeln“ ändert die Deckkraft")
        pg.check("#pl-setzen"); pg.evaluate("scrollTo(0, document.querySelector('#pl-svg').getBoundingClientRect().top + scrollY - 80)"); box = pg.locator("#pl-svg").bounding_box()   # Plan in den sichtbaren Bereich (Werkzeug ist höher geworden)
        pg.mouse.click(box["x"] + box["width"] * 0.25, box["y"] + box["height"] * 0.5)
        pg.wait_for_selector("dialog[open]"); pg.fill("dialog[open] #mk-mg", "1"); pg.fill("dialog[open] #mk-nr", "2"); ok(pg)
        expect(pg.locator("dialog[open]")).to_contain_text("Meldertyp"); L.gut("Marker setzen verlangt den Meldertyp")
        pg.select_option("dialog[open] #mk-typ", "ORM"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        m = [x for x in liste(pg, "marker") if x.get("ref") == "1/2"][0]
        L.pruefe(abs(m["x"] - 0.25) < 0.02 and abs(m["y"] - 0.5) < 0.02 and m["typ"] == "ORM", "Marker mit Melder 1/2 und Position gespeichert", m)
        g = pg.locator('[data-marker="%s"] .symbol' % m["id"]); gb = g.bounding_box()
        pg.mouse.move(gb["x"] + gb["width"] / 2, gb["y"] + gb["height"] / 2); pg.mouse.down(); pg.mouse.move(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * 0.3, steps=8); pg.mouse.up()
        pg.wait_for_timeout(300); m2 = hol(pg, m["id"])
        L.pruefe(abs(m2["x"] - 0.6) < 0.03 and abs(m2["y"] - 0.3) < 0.03, "Marker ziehen speichert neue x, y", m2)
        pg.locator('[data-marker="%s"] .symbol' % m["id"]).click(); pg.wait_for_selector("dialog[open]"); pg.select_option("dialog[open] #md-darstellung", "ring"); ok(pg)
        expect(pg.locator('[data-marker="%s"] .ringmarke' % m["id"])).to_have_count(1); L.gut("Darstellung „Ring“ umschaltbar")
        pg.select_option("#pl-ebene", "notiz"); box = pg.locator("#pl-svg").bounding_box(); pg.mouse.click(box["x"] + box["width"] * 0.8, box["y"] + box["height"] * 0.45)
        pg.wait_for_selector("dialog[open]"); pg.fill("dialog[open] #mk-notiz", "Zugang über Keller"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
        L.pruefe(any(x["ebene"] == "notiz" and not x.get("ref") for x in liste(pg, "marker")), "Notizmarker ohne Melder möglich")
        pg.uncheck("#pl-setzen"); pg.check("#pl-ungeprueft"); pg.wait_for_timeout(200)
        L.pruefe(pg.locator('[data-marker="%s"]' % m["id"]).count() == 1, "ungeprüfter Melder bleibt bei „nur ungeprüfte“ sichtbar")
        pg.uncheck("#pl-ungeprueft"); pg.check("#pl-eigene"); pg.wait_for_timeout(200)
        L.pruefe(pg.locator("#pl-svg [data-marker]").count() == 0, "„Meine Marker aus“ zeigt den Originalplan")
        pg.uncheck("#pl-eigene")
        # ---------------- C4: Sprung aus der Matrix der Wartung
        pg.goto(U.host + "/#/anlage/a1/pruefungen"); pg.click('[data-a="pruefungNeu"][data-art="Wartung"]'); ok(pg)
        warte(pg, "location.hash.startsWith('#/pruefung/')"); pid = pg.evaluate("location.hash.split('/')[2]")
        pg.goto(U.host + "/#/pruefung/%s/melder" % pid); pg.wait_for_selector('.melder-matrix [data-k="1/2"]')
        pg.click('.melder-matrix [data-k="1/2"]', button="right")
        expect(pg.locator(".kontextmenue")).to_contain_text("Auf Plan zeigen"); L.gut("Rechtsklick öffnet das Menü „Auf Plan zeigen · Mangel · Notiz“")
        L.pruefe(not hol(pg, pid).get("m_1"), "Rechtsklick ändert den Prüfstand nicht", hol(pg, pid).get("m_1"))
        pg.click('.kontextmenue [data-mm="plan"]'); pg.wait_for_selector("#plan-popup"); pg.click('#plan-popup [data-pp="editor"]'); warte(pg, "location.hash.startsWith('#/plan/')")   # seit der Liste vom 13.12.2026 zuerst als Popup
        expect(pg.locator('[data-marker="%s"].hervor' % m["id"])).to_have_count(1); L.gut("„Auf Plan zeigen“ öffnet den Plan mit hervorgehobenem Marker")
        pg.go_back(); pg.wait_for_selector('.melder-matrix [data-k="1/3"]')
        pg.click('.melder-matrix [data-k="1/3"]', button="right"); pg.click('.kontextmenue [data-mm="plan"]')
        expect(pg.locator(".toast").last).to_contain_text("noch nicht auf einem Plan"); L.gut("ohne Marker: „noch nicht auf einem Plan“")
        pg.click('.melder-matrix [data-k="1/3"]'); pg.wait_for_timeout(200)
        L.pruefe(hol(pg, pid).get("m_1", {}).get("3", {}).get("e") == "ok", "einfacher Klick prüft weiterhin")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
