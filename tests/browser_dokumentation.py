"""Browsertest 1.9.0 – Dokumentation: Knöpfe je Dokument mit Datenlage, „Anlagendokumentation erstellen“, weitere Stände R01 …
(Spec B7, B9). Aufruf: python tests/browser_dokumentation.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten

L = Lauf("Dokumentation 1.9.0")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#haupt h1"); pid = ibn_starten(pg)
        pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.wait_for_selector("#dk-erzeugen")
        st = pg.locator('#dk-erzeugen [data-art="steuermatrix"]')
        L.pruefe(st.is_disabled() and "Steuerungen" in (st.get_attribute("title") or ""), "Knopf ohne Daten ausgegraut mit Grund", st.get_attribute("title"))
        L.pruefe(pg.locator('#dk-erzeugen [data-art="mgverz"]').is_enabled() and pg.locator('#dk-erzeugen [data-art="uebergabe"]').is_disabled(), "Meldegruppenverzeichnis frei, Übergabebericht ohne Phase gesperrt")
        L.pruefe("Schallmessprotokoll" in pg.inner_text("#dk-fehlt"), "Liste der fehlenden Quellen", pg.inner_text("#dk-fehlt"))
        pg.click('[data-a="dkAlle"]'); pg.wait_for_selector("dialog[open]")
        t = pg.inner_text("dialog[open]"); ok(pg)
        D = [d for d in liste(pg, "dokument") if d.get("pruefung") == pid]
        L.pruefe("Neu angelegt" in t and {d["art"] for d in D} == {"mgverz", "geraete", "ibnprotokoll"}, "Anlagendokumentation: alle Dokumente mit Daten", (t, [d["art"] for d in D]))
        pg.wait_for_selector("#dk-erzeugen"); pg.click('[data-a="dkAlle"]'); pg.wait_for_selector("dialog[open]")
        t = pg.inner_text("dialog[open]"); ok(pg)
        L.pruefe("Aktualisiert" in t and len([d for d in liste(pg, "dokument") if d.get("pruefung") == pid]) == 3, "zweiter Lauf aktualisiert die Entwürfe, nichts doppelt", t)
        mg = [d for d in liste(pg, "dokument") if d.get("pruefung") == pid and d["art"] == "mgverz"][0]
        speichere(pg, "dokument", mg["id"], {"fertig": "2026-12-10", "gesperrt": True})
        pg.goto(U.host + "/#/dokument/" + mg["id"]); pg.wait_for_selector('[data-a="dkStand"]')
        pg.click('[data-a="dkStand"]'); pg.wait_for_selector("dialog[open] #dk-notiz")
        pg.fill("dialog[open] #dk-notiz", "MG 2 ergänzt"); ok(pg); warte(pg, "location.hash !== '#/dokument/%s'" % mg["id"])
        nid = pg.evaluate("location.hash.split('/')[2]"); n = hol(pg, nid)
        L.pruefe(n["rev"] == 1 and n["reihe"] == mg["id"] and n["vorgaenger"] == mg["id"] and not n.get("fertig") and n["revisionen"][0]["notiz"] == "MG 2 ergänzt", "Neuer Stand R01 als Entwurf", n)
        L.pruefe(hol(pg, mg["id"]).get("fertig") == "2026-12-10", "alter Stand unverändert")
        pg.wait_for_selector("#dk-vorschau")
        warte(pg, "(document.querySelector('#dk-vorschau').srcdoc || '').includes('Revisionen')")
        sd = pg.evaluate("document.querySelector('#dk-vorschau').srcdoc")
        L.pruefe("R01" in sd and "MG 2 ergänzt" in sd, "Dokument zeigt R01 und die Revisionstabelle")
        name = pg.evaluate("async () => (await import('./js/dokument.js')).dokumentName('2026-12-11', 'Musterbau Halle', 'Meldegruppenverzeichnis', 1)")
        L.pruefe(name == "2026-12-11-Musterbau-Halle-Meldegruppenverzeichnis-R01", "Dateiname mit -R01", name)
        pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.wait_for_selector("#dk-liste")
        z = pg.locator('#dk-liste tr[data-reihe="%s"]' % mg["id"])
        L.pruefe(z.count() == 1 and "R01" in z.inner_text() and "frühere Stände (1)" in z.inner_text(), "Liste: je Reihe der neueste Stand, frühere aufklappbar", z.inner_text())
        speichere(pg, "dokument", "dDoppelt", {"anlage": "a1", "pruefung": pid, "art": "mgverz", "titel": "Meldegruppenverzeichnis", "rev": 1, "reihe": mg["id"], "bloecke": [], "zeit": "2026-12-12 10:00:00"})
        pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.wait_for_selector("#dk-liste")
        L.pruefe("doppelt" in pg.locator('#dk-liste tr[data-reihe="%s"]' % mg["id"]).inner_text(), "zwei Stände derselben Revision: Hinweis doppelt")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
