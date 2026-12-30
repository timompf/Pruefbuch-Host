"""Browsertest Lastenheft 16.12.2026 (Task 4.5): Import „DataCenter › Daten › BMZ-Elemente“ im Vorgang „Anlagenänderung“.
Ringe nach Top-Adresse, Steuergruppen-Vorschlag mit Steuerungen ohne Ring (eine als Übertragung Brand), importierte Auslöser
(Extern 500) in der Steuermatrix, Geräte-Vorschläge Zentrale, FAT und Akku; nach dem Abschluss an der Anlage.
Aufruf: python tests/browser_import_datacenter.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, speichere, warte, ruhe, ibn_zu, sync_playwright, HIER
from ibn_helfer import reiter as reiter_klicken

L = Lauf("Import DataCenter")
DATEI = os.path.join(HIER, "beispieldaten", "hekatron_datacenter_bmz.csv")
U = aufbauen(anlage={"steuer": [], "netz": []})
aktiv = lambda q, praefix: {k: v for k, v in q.items() if k.startswith(praefix) and v and not (isinstance(v, dict) and v.get("weg"))}
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
        pg.evaluate("async () => { (await import('./js/ibn.js')).aenderungStarten('a1'); }"); pg.wait_for_selector("dialog[open]"); pg.fill("dialog[open] #f-titel", "Probe"); ok(pg)
        warte(pg, "/phase-|#\\/ibn\\//.test(location.hash)"); pg.wait_for_selector("#ia-reiter")
        pid = pg.evaluate("location.hash.match(/phase-([^/?]+)/)?.[1] || location.hash.split('/')[2]")
        reiter_klicken(pg, '#ia-reiter [data-r="mg"]'); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", DATEI)
        pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true"); ruhe(pg)
        q = hol(pg, pid)

        # Ringe: Reihenfolge nach Top-Adresse (Werkstatt-Melder stehen in der Datei rückwärts)
        ringe = [v for k, v in q.items() if k.startswith("tn_") and isinstance(v, list)]
        r2 = next((r for r in ringe if any("Werkstatt" in (t.get("ort") or "") for t in r)), [])
        pos = [t.get("top", t.get("pos")) for t in r2]
        L.pruefe(len(ringe) >= 2 and pos and pos == sorted(pos) and r2[0].get("pos") <= 4, "Ringe gefüllt, Reihenfolge nach Top-Adresse", pos)

        # Steuergruppen: vier Steuerungen (auch ohne Ring), eine als Übertragung Brand
        sgv = q.get("sgv") or {}
        L.pruefe(len(sgv.get("tn", [])) == 4 and any(g.get("art") == "Übertragung Brand" for g in sgv.get("gruppen", [])), "Vorschlag: vier Steuerungen, eine als Übertragung Brand", sgv.get("gruppen"))
        reiter_klicken(pg, '#ia-reiter [data-r="steuer"]'); pg.wait_for_selector("#sg-vorschlag")
        L.pruefe("Hauptmelder Feuer" in pg.inner_text("#sg-vorschlag"), "Gegenüberstellung zeigt die Steuerung ohne Ring (Hauptmelder)")
        pg.click('#sg-vorschlag [data-a="sgUebernehmen"]'); warte(pg, "!document.querySelector('#sg-vorschlag [data-a=\"sgUebernehmen\"]')"); ruhe(pg)

        # Geräte aus dem Import übernehmen
        n = 0
        while pg.locator('#sg-geraete [data-a="sgGeraet"]').count() and n < 10:
            pg.locator('#sg-geraete [data-a="sgGeraet"]').first.click(); ruhe(pg); n += 1
        q = hol(pg, pid); G = list(aktiv(q, "el_geraeteliste_").values()); N = list(aktiv(q, "el_netz_").values())
        txt = " | ".join(f"{g.get('kat')} {g.get('unterart', '')} {g.get('bez')} {g.get('typ', '')}" for g in G)
        L.pruefe(any(g.get("kat") == "zentrale" for g in G) and any("FAT" in (g.get("typ") or "") + (g.get("unterart") or "") for g in G), "Geräte: Zentrale und FAT", txt)
        L.pruefe(any(x.get("anz") == "2" and str(x.get("ah")) == "44" for x in N), "Akku 2 × 44 Ah unter Netzteile und Akkus", N)

        # Steuermatrix: „Extern 500“ aus dem Import als Auslöser
        L.pruefe(q.get("el_aus_extern_500", {}).get("text") == "Amok-Taster OG" and not hol(pg, "a1").get("aus_extern_500"), "Auslöser im Entwurf, Anlage noch unverändert")
        reiter_klicken(pg, '#ia-reiter [data-r="steuermatrix"]'); pg.wait_for_selector("#sm-ansicht")
        pg.click('[data-a="smNeu"]'); pg.wait_for_selector("dialog[open] #sm-steuer")
        pg.locator("dialog[open] [data-sm-st]").first.check()
        pg.select_option("dialog[open] #sm-art", "extern"); pg.dispatch_event("dialog[open] #sm-art", "change")
        pg.wait_for_selector('dialog[open] [data-sm-ref="aus_extern_500"]')
        L.pruefe("Amok-Taster OG" in pg.inner_text("dialog[open] #sm-import") and pg.locator("dialog[open] [data-sm-ref]").count() == 2, "Steuermatrix bietet Extern 500 und 1001 an")
        pg.check('dialog[open] [data-sm-ref="aus_extern_500"]'); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); ruhe(pg)
        Z = list(aktiv(hol(pg, pid), "el_sm_").values())
        L.pruefe(len(Z) == 1 and Z[0].get("refs") == ["aus_extern_500"] and "Extern 500" in pg.inner_text("#sm-ansicht"), "Zuordnung mit importiertem Auslöser", Z)
        # Bearbeiten: der gewählte Auslöser ist angehakt
        pg.locator('#sm-ansicht [data-a="smBearb"]').first.click(); pg.wait_for_selector("dialog[open] #sm-steuer")
        L.pruefe(pg.locator('dialog[open] [data-sm-ref="aus_extern_500"]').is_checked(), "beim Bearbeiten bleibt der Auslöser angehakt")
        pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")

        # Abschluss: Auslöser, Zuordnung und Geräte an der Anlage
        speichere(pg, "pruefung", pid, {"abschlussBem": "Neue Melder werden bei der nächsten Begehung geprüft."})   # neue Melder sind offen
        ibn_zu(pg, "abschluss"); pg.wait_for_selector('[data-a="ibAbschliessen"]'); pg.click('[data-a="ibAbschliessen"]')
        for _ in range(5):   # „Entfallende Melder“ (MG 1 fehlt in der Datei), dann „abschließen“
            warte(pg, "document.querySelector('#ae-fertig') || document.querySelector('dialog[open]')", 10000)
            if pg.locator("dialog[open]").count(): ok(pg); ruhe(pg)
            else: break
        warte(pg, "document.querySelector('#ae-fertig')", 10000)
        a = hol(pg, "a1")
        L.pruefe((a.get("aus_extern_500") or {}).get("text") == "Amok-Taster OG" and any(k.startswith("sm_") and v for k, v in a.items()), "nach Abschluss: Auslöser und Zuordnung an der Anlage")
        L.pruefe(any(g.get("kat") == "zentrale" for g in a.get("geraeteliste", [])) and any(x.get("anz") == "2" for x in a.get("netz", [])), "nach Abschluss: Zentrale und Akku im Geräteverzeichnis")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
