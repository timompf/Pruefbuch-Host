"""Browsertest Lastenheft 16.12.2026 (3.4 B4): Übertragungseinrichtung – Block „Übertragene Meldungen“ im Geräte-Dialog (Vorgang),
jede Meldung wird eine Steuerung („ÜE <Name>: <Meldung>“), „Brand“ mit Vorgabe-Zuordnung „alle Meldegruppen, jeder Melder“,
Zusammenführen zweier ÜE-Steuerungen, Entfernen einer Meldung fragt nach dem Löschen der Steuerung. Aufruf: python tests/browser_ue.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, ok, ibn_starten, ibn_zu, sync_playwright, ruhe
from ibn_helfer import reiter as reiter_klicken

L = Lauf("ÜE-Meldungen")
MG = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur", "ring": "1", "melder": [{"nr": 1}]},
      {"id": "g2", "mg": 2, "typ": "auto", "art": "ORM", "text": "Lager", "ring": "1", "melder": [{"nr": 1}]}]
U = aufbauen(anlage={"gruppen": MG, "steuer": []})
aktiv = lambda p_, praefix: {k: v for k, v in p_.items() if k.startswith(praefix) and v and not v.get("weg")}
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        ibn_zu(pg, "anlage"); reiter_klicken(pg, '#ia-reiter [data-r="geraeteliste"]')
        pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
        L.pruefe(pg.locator("dialog[open] #ue-meldungen").is_hidden(), "Block nur bei einer ÜE")
        pg.select_option("dialog[open] #f-kat", "fwp"); pg.locator("dialog[open] #f-unterart").select_option("ÜE"); pg.dispatch_event("dialog[open] #f-unterart", "change")
        pg.fill("dialog[open] #f-bez", "TUE Siemens")
        pg.wait_for_selector("dialog[open] #ue-meldungen:not([hidden])")
        L.pruefe(pg.locator('dialog[open] [data-a="ueVorschlag"]').all_inner_texts() == ["Brand/Feuer", "Störung", "Abschaltung/Revision", "Sabotage", "Technische Meldung"], "Vorschläge als Schaltflächen")
        for m in ("Brand/Feuer", "Störung", "Abschaltung/Revision"): pg.click('dialog[open] [data-a="ueVorschlag"][data-m="%s"]' % m)
        pg.click('dialog[open] [data-a="ueMeldungPlus"]'); pg.locator("dialog[open] .ue-m").last.fill("Brandfallsteuerung aktiv")
        L.pruefe(pg.locator("dialog[open] .ue-m").count() == 4, "je Meldung ein eigenes Feld")
        pg.locator("dialog[open] .ue-m").last.fill(""); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); ruhe(pg)
        q = hol(pg, pid); G = aktiv(q, "el_geraeteliste_"); g = next(v for v in G.values() if v.get("unterart") == "ÜE")   # die IBN legt auch die Zentrale an
        ST = [v for v in aktiv(q, "el_steuer_").values() if v.get("ue")]
        L.pruefe(g.get("meldungen") == ["Brand/Feuer", "Störung", "Abschaltung/Revision"], "Meldungen am Gerät (leeres Feld zählt nicht)", g)
        L.pruefe(len(ST) == 3 and all(s["ue"] == g["id"] for s in ST) and any(s["gruppe"] == "ÜE TUE Siemens: Störung" for s in ST) and sorted(s["art"] for s in ST) == ["Übertragung Abschaltung", "Übertragung Brand", "Übertragung Störung"], "jede Meldung eine Steuerung „ÜE <Name>: <Meldung>“ mit eigener Übertragungsart (29.12.2026)", ST)
        brand = next((s for s in ST if s["meldungen"] == ["Brand/Feuer"]), {})
        SM = [z for z in aktiv(q, "el_sm_").values() if z["steuer"] == [brand.get("id")]]; SS = [z for z in aktiv(q, "el_sm_").values() if z not in SM]
        L.pruefe(len(SM) == 1 and SM[0]["steuer"] == [brand.get("id")] and SM[0]["mg"] == [1, 2] and SM[0]["bedingung"] == "jeder", "„Brand“: Vorgabe-Zuordnung alle Meldegruppen, jeder Melder", SM)
        L.pruefe(len(SS) == 1 and SS[0]["art"] == "stoerung" and SS[0]["steuer"] == [next(s["id"] for s in ST if s["meldungen"] == ["Störung"])], "„Störung“: Vorgabe-Zuordnung Störung", SS)
        # zusammenführen
        reiter_klicken(pg, '#ia-reiter [data-r="steuer"]'); pg.click('[data-a="ueZusammen"]'); pg.wait_for_selector("dialog[open] [data-ue-st]")
        stoer = next(s for s in ST if s["meldungen"] == ["Störung"]); ab = next(s for s in ST if s["meldungen"] == ["Abschaltung/Revision"])
        pg.check('dialog[open] [data-ue-st="%s"]' % stoer["id"]); pg.check('dialog[open] [data-ue-st="%s"]' % ab["id"]); ok(pg); ruhe(pg)
        ST2 = [v for v in aktiv(hol(pg, pid), "el_steuer_").values() if v.get("ue")]
        L.pruefe(len(ST2) == 2 and any(s.get("meldungen") == ["Störung", "Abschaltung/Revision"] and s["gruppe"] == "ÜE TUE Siemens: Störung + Abschaltung/Revision" for s in ST2), "zwei ÜE-Steuerungen zu einer Gruppe zusammengeführt", ST2)
        # Meldung entfernen → Rückfrage, Steuerung löschen
        reiter_klicken(pg, '#ia-reiter [data-r="geraeteliste"]'); pg.click('[data-a="iaListeBearb"][data-l="geraeteliste"][data-id="%s"]' % g["id"]); pg.wait_for_selector("dialog[open] .ue-m")
        pg.locator('dialog[open] .ue-zeile', has=pg.locator('input[value="Brand/Feuer"]')).locator('[data-a="ueMeldungWeg"]').click(); ok(pg)
        pg.wait_for_selector("dialog[open][data-gefahr]"); L.pruefe("Brand/Feuer" in pg.inner_text("dialog[open]"), "Entfernen fragt, ob die Steuerung gelöscht wird"); ok(pg); ruhe(pg)
        ST3 = [v for v in aktiv(hol(pg, pid), "el_steuer_").values() if v.get("ue")]
        L.pruefe(len(ST3) == 1 and not any("Brand" in s["gruppe"] for s in ST3), "Steuerung „Brand“ gelöscht", ST3)
        # Import: „Hauptmelder Feuer zu …“ wird als Übertragung Brand vorgeschlagen, Zuordnung zur ÜE per Auswahl
        reiter_klicken(pg, '#ia-reiter [data-r="mg"]'); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten", "ue_hauptmelder_hekatron.csv"))
        pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); ruhe(pg)
        V = (hol(pg, pid).get("sgv") or {}).get("gruppen", []); hm = next((v for v in V if "Hauptmelder" in v["gruppe"]), {})
        L.pruefe(hm.get("art") == "Übertragung Brand", "Import schlägt „Hauptmelder Feuer zu …“ als Übertragung Brand vor", V)
        reiter_klicken(pg, '#ia-reiter [data-r="steuer"]'); pg.wait_for_selector("#sg-vorschlag")
        pg.select_option('#sg-vorschlag select[data-f="ue"][data-id="%s"]' % hm.get("id"), g["id"]); ruhe(pg)
        pg.click('#sg-vorschlag [data-a="sgUebernehmen"]'); ruhe(pg)
        ST4 = [v for v in aktiv(hol(pg, pid), "el_steuer_").values() if "Hauptmelder" in v.get("gruppe", "")]
        L.pruefe(len(ST4) == 1 and ST4[0].get("ue") == g["id"] and ST4[0].get("art") == "Übertragung Brand", "übernommene Steuerung gehört zur gewählten ÜE", ST4)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
