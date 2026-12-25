"""Browsertest – Rückmeldung 13.12.2026 (App): Aufklapplisten bleiben im Bild; Dokumentation an der Anlage ohne Vorgang und im Nachhinein;
Blockschaltbild Ringe aus den vorhandenen Daten (Import an der Anlage, frühere Inbetriebnahme, Meldegruppen).
Aufruf: python tests/browser_doku_anlage.py [liste|doku|ringe]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten, technik_frei

L = Lauf("Dokumentation an der Anlage")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
G = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 3}]},
     {"id": "g2", "mg": 2, "typ": "hand", "art": "DKM", "text": "Treppenhaus", "ring": "1", "melder": [{"nr": 1}]},
     {"id": "g3", "mg": 3, "typ": "auto", "art": "ORM", "text": "Büros OG", "ring": "2", "melder": [{"nr": 1}, {"nr": 2}]}]
U = aufbauen(anlage={"gruppen": G, "steuer": [{"id": "s1", "gruppe": "Aufzug", "art": "Aufzug"}]})
docs = lambda pg: [d for d in liste(pg, "dokument") if d.get("anlage") == "a1"]
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        technik_frei(pg, "a1")   # Lastenheft 16.12.2026 (1.0): Dialoge der Anlagentechnik ohne Vorgang prüfen (Administrator)
        if TEIL in ("alle", "doku"):
            # ohne jeden Vorgang: Anlage › Übersicht und Anlage › Dokumente
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector('[data-a="dokErstellen"]')
            L.pruefe(not liste(pg, "pruefung"), "Ausgangslage: kein Vorgang an der Anlage")
            pg.click('#an-kennzahlen [data-a="dokErstellen"]'); warte(pg, "location.hash.endsWith('/dokumente')"); pg.wait_for_selector("#dk-erzeugen")
            L.pruefe(pg.locator('#doktab [data-dt="dk"]').get_attribute("class") == "aktiv" and pg.locator('[data-a="dokHoch"]').count() == 0, "„Dokumentation erstellen“ öffnet Anlage › Dokumente › Dokumentation erstellen")
            an = lambda art: pg.locator('#dk-erzeugen [data-art="%s"]' % art).is_enabled()
            L.pruefe(an("mgverz") and an("geraete") and an("steuermatrix") and not an("ibnprotokoll"), "ohne Vorgang erzeugbar: Meldegruppen-, Geräteverzeichnis, Steuermatrix; Inbetriebnahmeprotokoll nicht")
            pg.click('#dk-erzeugen [data-art="mgverz"]'); warte(pg, "location.hash.startsWith('#/dokument/')"); did = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
            d = hol(pg, did); tb = [x for x in d["bloecke"] if x["art"] == "tabelle"][0]
            L.pruefe(d.get("pruefung") == "" and d.get("anlage") == "a1" and [z[0] for z in tb["zeilen"]] == ["1", "2", "3"], "Meldegruppenverzeichnis aus den Meldegruppen der Anlage, ohne Vorgang", [d.get("pruefung"), tb["zeilen"]])
            L.pruefe(pg.locator("#haupt [data-zurueck]").get_attribute("href") == "#/anlage/a1/dokumente" and pg.locator(".seitenmenue a.aktiv").inner_text().strip() == "Dokumente", "zurück führt zur Dokumentation der Anlage (seit der Liste vom 13.12.2026: Zurück-Schaltfläche im Rahmen der Anlage)")
            pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-liste")
            L.pruefe(pg.locator("#dk-liste tbody tr").count() == 1 and "Meldegruppenverzeichnis" in pg.inner_text("#dk-liste"), "die Anlage listet das erstellte Dokument")
            pg.click('#doktab [data-dt="dok"]'); pg.wait_for_selector('[data-a="dokHoch"]')
            L.pruefe(pg.locator('[data-a="dokHoch"]').count() == 1, "Reiter „Dateien“: hochgeladene Dateien wie bisher"); pg.click('#doktab [data-dt="dk"]'); pg.wait_for_selector("#dk-erzeugen")
            pg.click("#dk-erzeugen ~ * [data-a='dkAlle'], [data-a='dkAlle']"); pg.wait_for_selector("dialog[open]")
            L.pruefe("Neu angelegt" in pg.inner_text("dialog[open]") and "Geräteverzeichnis" in pg.inner_text("dialog[open]"), "„Anlagendokumentation erstellen“ auch ohne Vorgang", pg.inner_text("dialog[open]")[:200]); ok(pg)
        if TEIL in ("alle", "ringe"):
            # Blockschaltbild Ringe ohne Import: aus den Meldegruppen (Primärleitung), nach MG/Nr.
            pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-bsb")
            k = pg.locator('#dk-bsb [data-art="ringe"]')
            L.pruefe(k.is_enabled() and "Meldegruppen" in (k.get_attribute("title") or ""), "Blockschaltbild Ringe ist ohne Import erzeugbar (aus den Meldegruppen)", k.get_attribute("title"))
            k.click(); warte(pg, "location.hash.startsWith('#/dokument/')"); bid = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
            bild = hol(pg, bid)["bild"]; R = {r["nr"]: [next(x for x in bild["knoten"] if x["id"] == t) for t in r["teilnehmer"]] for r in bild["ringe"]}
            L.pruefe(sorted(R) == ["1", "2"] and [(x["mg"], x["nr"]) for x in R["1"]] == [(1, 1), (1, 2), (1, 3), (2, 1)] and [(x["mg"], x["nr"]) for x in R["2"]] == [(3, 1), (3, 2)], "Ringe nach Primärleitung, Melder nach MG/Nr.", {k_: [(x["mg"], x["nr"]) for x in v] for k_, v in R.items()})
            L.pruefe(next(x for x in R["1"] if x["mg"] == 2)["symbol"] == "DKM" and hol(pg, bid).get("pruefung") == "", "Symbol aus dem Meldertyp; Dokument ohne Vorgang")
            L.pruefe(pg.locator('#bsb-editor [data-a="bsbRingeNeu"]').is_enabled() and pg.locator('#bsb-editor [data-a="bsbMeldergruppen"]').count() == 1, "„Ringdaten neu einlesen“ möglich; statt Ringliste der Inbetriebnahme „Meldegruppen / Import …“")
            # Ringliste aus dem Melderimport an der Anlage hat Vorrang (Reihenfolge der Adressen)
            T = [{"zentrale": "1", "ring": "1", "pos": i + 1, "adresse": str(i + 1), "rolle": "melder", "typ": "ORM", "mg": 1, "nr": nr, "ort": "", "topologieSicher": True} for i, nr in enumerate((3, 1, 2))]
            speichere(pg, "anlage", "a1", {"teilnehmer": T}); pg.goto(U.host + "/#/anlage/a1/uebersicht"); pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-bsb")
            L.pruefe("Melderimport der Anlage" in (pg.locator('#dk-bsb [data-art="ringe"]').get_attribute("title") or ""), "mit Ringliste an der Anlage: Quelle ist der Melderimport")
            pg.click('#dk-bsb [data-art="ringe"]'); warte(pg, "location.hash.startsWith('#/dokument/') && location.hash.split('/')[2].split('?')[0] !== '%s'" % bid); b2 = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
            bild = hol(pg, b2)["bild"]; r1 = bild["ringe"][0]
            L.pruefe(len(bild["ringe"]) == 1 and [next(x for x in bild["knoten"] if x["id"] == t)["nr"] for t in r1["teilnehmer"]] == [3, 1, 2], "Reihenfolge der Ringliste aus dem Import", r1)
            # Import über Anlagentechnik speichert die Ringliste an der Anlage
            speichere(pg, "anlage", "a1", {"teilnehmer": []})
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.click('[data-a="melderImport"]')
            pg.set_input_files("dialog[open] #mi-datei", os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten", "hekatron_subscriberdata.csv")); pg.wait_for_selector("dialog[open] #mi-vorschau table"); ok(pg); pg.wait_for_timeout(400)
            Ta = hol(pg, "a1").get("teilnehmer") or []
            L.pruefe(len(Ta) > 0 and all(t.get("ring") and t.get("adresse") for t in Ta), "Import über Anlagentechnik behält die Ringliste an der Anlage", len(Ta))
            speichere(pg, "anlage", "a1", {"teilnehmer": [], "gruppen": G})   # für die folgenden Prüfungen wieder ohne Ringliste
            # in der Inbetriebnahme: Knopf nicht mehr gesperrt, wenn keine eigene Ringliste da ist
            pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
            pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.wait_for_selector("#dk-bsb")
            k = pg.locator('#dk-bsb [data-art="ringe"]')
            L.pruefe(k.is_enabled() and "Meldegruppen" in (k.get_attribute("title") or ""), "Inbetriebnahme ohne eigene Ringliste: Ringe aus den Meldegruppen statt gesperrt", k.get_attribute("title"))
            pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-hinweis")
            L.pruefe("letzten Inbetriebnahme" in pg.inner_text("#dk-hinweis"), "an der Anlage: Daten der letzten Inbetriebnahme werden genutzt", pg.inner_text("#dk-hinweis"))
            gesperrt = speichere(pg, "anlage", "a1", {"gruppen": [dict(g, ring="") for g in G]})
            pg.goto(U.host + "/#/anlage/a1/uebersicht"); pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-bsb")
            k = pg.locator('#dk-bsb [data-art="ringe"]')
            L.pruefe(not k.is_enabled() and "Primärleitung" in (k.get_attribute("title") or ""), "ohne jede Ringangabe gesperrt, mit Grund", k.get_attribute("title"))
        if TEIL in ("alle", "liste"):
            # Aufklapplisten („Mehr ▾“, „⋯“) bleiben am Handy ganz im Bild
            pg.set_viewport_size({"width": 360, "height": 800})
            pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg) if not [x for x in liste(pg, "pruefung") if x.get("status") == "laufend"] else [x for x in liste(pg, "pruefung") if x.get("status") == "laufend"][0]["id"]
            for s in ("uebersicht", "energie", "pruefung", "anlage"):
                pg.goto(U.host + "/#/ibn/%s/%s" % (pid, s)); pg.wait_for_timeout(600)
                M = pg.locator("details.mehr:visible")
                for i in range(M.count()):
                    d = M.nth(i); d.locator("summary").click(); pg.wait_for_timeout(150)
                    r = pg.evaluate("e => { const l = e.querySelector('.mehr-liste'), q = l.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.right), innerWidth, [...l.children].every(c => { const x = c.getBoundingClientRect(); return x.left >= 0 && x.right <= innerWidth; })]; }", d.element_handle())
                    L.pruefe(r[0] >= 0 and r[1] <= r[2] and r[3], "Breite 360, %s: „%s“-Liste ganz im Bild" % (s, d.locator("summary").inner_text().strip()), r)
                    d.locator("summary").click(); pg.wait_for_timeout(100)
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
