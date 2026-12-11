"""Browsertest 1.7.0 (F5, G1, G2) und Blattform (11.12.2026): Ringliste aus dem Melderimport, Blockschaltbild in Blättern (Zentrale links,
Schriftfeld), Kabel per Klick (Typ, Linie, Farbe, Kommentar, E30, ganzer Ring, mehrere Kabel an der Feuerwehrperipherie), Geräte (BHE-Symbol,
Ein-/Ausgänge), Zentrale (Nummer),
Modul mit zwei Ausgängen, Symbol tauschen mit Rückfrage zum Entwurf, Zusatzgerät, Druck mit Kopf; Netzwerk und Bedienteile.
Aufruf: python tests/browser_blockschaltbild.py"""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, ok, ibn_starten, sync_playwright, expect, HIER

L = Lauf("Blockschaltbild")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1400)
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        pg.click('[data-reiter="anlage"]'); pg.click('[data-a="iaImport"]')
        pg.set_input_files("dialog[open] #mi-datei", os.path.join(HIER, "beispieldaten", "hekatron_subscriberdata.csv")); pg.wait_for_selector("#mi-ibn"); ok(pg)
        pg.wait_for_selector("#ringliste"); pr = hol(pg, pid)
        rings = [k for k in pr if k.startswith("tn_")]
        L.pruefe(len(rings) == 6 and len(pr["tn_1_1"]) == 74, "Teilnehmer je Ring in der IBN (6 Ringe, Ring 1 mit 74)", rings)
        # Ringliste: verschieben und stapeln
        pg.locator('#ringliste details[data-feld="tn_1_1"] summary').click()
        pg.locator('#ringliste details[data-feld="tn_1_1"] [data-a="rlVerschiebe"][data-d="1"]').first.click(); pg.wait_for_timeout(200)
        L.pruefe(hol(pg, pid)["tn_1_1"][0]["pos"] == 2, "Verschieben ändert die Reihenfolge")
        pg.locator('#ringliste details[data-feld="tn_1_1"] summary').click()
        pg.locator('#ringliste details[data-feld="tn_1_1"] [data-a="rlStapeln"]').first.click(); pg.wait_for_timeout(200)
        L.pruefe(len(hol(pg, pid)["tn_1_1"]) == 73 and hol(pg, pid)["tn_1_1"][0].get("stapel"), "Stapeln nur auf Klick (zwei Teilnehmer an einer Position)")
        # Blockschaltbild erzeugen
        pg.click('[data-reiter="dokumentation"]'); pg.click('#dk-bsb [data-art="anlage"]'); ok(pg)
        warte(pg, "location.hash.startsWith('#/dokument/')"); did = pg.evaluate("location.hash.split('/')[2]"); pg.wait_for_selector("#bsb-svg svg")
        n = pg.locator("#bsb-svg .geraet").count(); L.pruefe(n > 200, "jedes Gerät einzeln gezeichnet", n)
        bild = lambda: hol(pg, did)["bild"]
        kante = lambda kid: [x for x in bild()["kanten"] if x["id"] == kid][0]
        klick = lambda kid: pg.locator('#bsb-svg .kante[data-id="%s"] path.treffer' % kid).first.dispatch_event("click")
        blaetter = pg.locator("#bsb-svg svg.blatt").count()
        L.pruefe(blaetter >= 7 and "Allgemein" in pg.locator("#bsb-svg svg.blatt").first.inner_html() and pg.locator("#bsb-svg svg.blatt .schriftfeld").count() == blaetter, "Blätter mit Schriftfeld: Allgemein und je Ring", blaetter)
        L.pruefe(pg.locator("#bsb-svg svg.blatt").nth(1).locator(".zentrale").count() == 1 and "BMZ 1" in pg.locator("#bsb-svg svg.blatt").nth(1).inner_html(), "Ringblatt: Zentrale links mit Nummer")
        fibs = lambda: [x for x in bild()["kanten"] if x["von"] == "BMZ" and x["nach"] == "FIBS"]
        L.pruefe(len(fibs()) == 2 and pg.locator('#bsb-svg .geraet[data-id="FIBS"]').count() == 1, "Feuerwehrperipherie: FIBS mit zwei Kabeln zur Zentrale")
        kid = fibs()[0]["id"]; klick(kid)
        pg.wait_for_selector("dialog[open] #bk-kabel"); pg.fill("dialog[open] #bk-kabel", "NYM-J 3×2,5"); pg.select_option("dialog[open] #bk-farbe", "rot"); pg.select_option("dialog[open] #bk-linie", "gestrichelt"); pg.fill("dialog[open] #bk-text", "Zuleitung UV-BMA"); ok(pg)
        pg.wait_for_selector("#bsb-svg svg"); k = kante(kid)
        L.pruefe(k["kabel"] == "NYM-J 3×2,5" and k["farbe"] == "rot" and k["linie"] == "gestrichelt" and k["text"] == "Zuleitung UV-BMA", "Kabeltyp, Farbe rot, gestrichelt und Kommentar eines Kabels", k)
        h = pg.locator('#bsb-svg .kante[data-id="%s"]' % kid).inner_html()
        L.pruefe('stroke="#c62828"' in h and "stroke-dasharray" in h and "Zuleitung UV-BMA" in h, "Kabel rot gestrichelt mit Kommentar gezeichnet")
        klick(kid); pg.wait_for_selector("dialog[open] #bk-kabel"); pg.click('dialog[open] button[value="mehr"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        L.pruefe(len(fibs()) == 3, "weiteres Kabel zwischen Zentrale und FIBS", len(fibs()))
        neu = fibs()[1]["id"]; klick(neu); pg.wait_for_selector("dialog[open] #bk-kabel"); pg.click('dialog[open] [data-bk="e30"]'); ok(pg); pg.wait_for_timeout(300)
        L.pruefe(kante(neu)["farbe"] == "rot" and kante(neu)["linie"] == "durchgehend" and "E30" in kante(neu)["kabel"] and kante(fibs()[2]["id"])["farbe"] == "" and kante(kid)["linie"] == "gestrichelt", "jedes Kabel einzeln bearbeitbar, Schnellwahl E30", kante(neu))
        klick(neu); pg.wait_for_selector("dialog[open] #bk-kabel"); pg.click('dialog[open] button[value="weniger"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        L.pruefe(len(fibs()) == 2 and not any(x["id"] == neu for x in bild()["kanten"]), "Kabel wieder entfernt")
        # Kabelführung: von/nach je Kabel wählbar, neues Kabel zwischen beliebigen Komponenten (Nachtrag 11.12.2026)
        kfsd = [x for x in bild()["kanten"] if x["nach"] == "FSD"][0]["id"]; klick(kfsd); pg.wait_for_selector("dialog[open] #bk-von")
        L.pruefe(pg.input_value("dialog[open] #bk-von") == "BMZ" and pg.input_value("dialog[open] #bk-nach") == "FSD" and pg.locator('dialog[open] button[value="weniger"]').count() == 0, "Kabelmenü zeigt Anfang und Ende; einziges Kabel eines Geräts nicht entfernbar")
        pg.select_option("dialog[open] #bk-von", "FIBS"); ok(pg); pg.wait_for_timeout(300)
        L.pruefe(kante(kfsd)["von"] == "FIBS" and kante(kfsd)["nach"] == "FSD", "Kabel umgeführt: FSD an die FIBS", kante(kfsd))
        kue = [x for x in bild()["kanten"] if x["nach"] == "UE"][0]["id"]; klick(kue); pg.wait_for_selector("dialog[open] #bk-nach"); pg.select_option("dialog[open] #bk-nach", "FSE"); ok(pg)
        expect(pg.locator("dialog[open] .fehler")).to_contain_text("nicht mehr angeschlossen"); L.gut("Umführen, das die ÜG ohne Kabel ließe, wird abgelehnt"); pg.click("dialog[open] [data-zu]")
        nk = len(bild()["kanten"]); pg.click('[data-a="bsbKabel"]'); pg.wait_for_selector("dialog[open] #bn2-von"); pg.select_option("dialog[open] #bn2-von", "FSE"); pg.select_option("dialog[open] #bn2-nach", "FSD"); pg.fill("dialog[open] #bn2-kabel", "J-Y(St)Y 2×2×0,8"); pg.fill("dialog[open] #bn2-text", "Blitzleuchte"); ok(pg); pg.wait_for_timeout(300)
        quer = [x for x in bild()["kanten"] if x["von"] == "FSE" and x["nach"] == "FSD"]
        L.pruefe(len(bild()["kanten"]) == nk + 1 and len(quer) == 1 and "Blitzleuchte" in pg.locator('#bsb-svg .kante[data-id="%s"]' % quer[0]["id"]).inner_html(), "＋ Kabel: Querverbindung FSE–FSD gezeichnet")
        klick(quer[0]["id"]); pg.wait_for_selector("dialog[open] #bk-von"); pg.click('dialog[open] button[value="weniger"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        L.pruefe(len(bild()["kanten"]) == nk, "Querverbindung wieder entfernt")
        rk = [x for x in bild()["kanten"] if x.get("ring") == "1|2" and not x.get("rueck")][3]; klick(rk["id"])
        pg.wait_for_selector("dialog[open] #bk-ring"); pg.select_option("dialog[open] #bk-farbe", "gruen"); pg.select_option("dialog[open] #bk-linie", "durchgehend"); pg.fill("dialog[open] #bk-text", "Trasse"); pg.check("dialog[open] #bk-ring"); ok(pg); pg.wait_for_timeout(300)
        r2 = [x for x in bild()["kanten"] if x.get("ring") == "1|2"]; r1 = [x for x in bild()["kanten"] if x.get("ring") == "1|1"]
        L.pruefe(all(x["farbe"] == "gruen" and x["linie"] == "durchgehend" for x in r2) and not any(x.get("farbe") for x in r1) and [x["id"] for x in r2 if x.get("text") == "Trasse"] == [rk["id"]], "Ring: Linie und Farbe für alle Verbindungen, Kommentar nur am gewählten Kabel")
        pg.locator('#bsb-svg .zentrale[data-id="BMZ"]').first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bzt-nr"); pg.fill("dialog[open] #bzt-nr", "7"); pg.fill("dialog[open] #bzt-zusatz", "im Brandschutzgehäuse"); ok(pg); pg.wait_for_timeout(300)
        L.pruefe("BMZ 7" in pg.locator("#bsb-svg svg.blatt").nth(1).inner_html() and "im Brandschutzgehäuse" in pg.locator("#bsb-svg svg.blatt").first.inner_html(), "Zentrale: Nummer und Zusatz änderbar")
        mo = [x for x in bild()["knoten"] if x.get("rolle") == "modul" and x.get("ring")][0]
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % mo["id"]).dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-ein")
        pg.select_option("dialog[open] #bg-symbol", "STR"); pg.fill("dialog[open] #bg-ein", "Rückmeldung RWA"); pg.fill("dialog[open] #bg-aus", "RWA AUF\nAufzug Brandfall"); ok(pg); pg.wait_for_timeout(300)
        mo2 = [x for x in bild()["knoten"] if x["id"] == mo["id"]][0]
        L.pruefe(mo2.get("symbol") == "STR" and [p["art"] for p in mo2["ports"]] == ["ein", "aus", "aus"] and pg.locator('#bsb-svg .geraet[data-id="%s"] .port' % mo["id"]).count() == 3 and "Aufzug Brandfall" in pg.locator('#bsb-svg .geraet[data-id="%s"]' % mo["id"]).inner_html(), "Modul: BHE-Symbol, Ein-/Ausgänge als Pfeile mit Kommentar", mo2)
        pg.click('[data-a="bsbModul"]'); pg.fill("dialog[open] #bm-name", "Koppler Lüftung"); pg.fill("dialog[open] #bm-aus", "Lüftung AUS\nKlappe ZU"); ok(pg); pg.wait_for_selector("#bsb-svg svg")
        m = [x for x in hol(pg, did)["bild"]["knoten"] if x["name"] == "Koppler Lüftung"][0]
        L.pruefe(len(m["ports"]) == 2 and "Klappe ZU" in pg.locator("#bsb-svg").inner_html(), "Modul mit zwei Ausgängen im gleichen Schema gezeichnet und beschriftet")
        g = [x for x in hol(pg, did)["bild"]["knoten"] if x.get("mg") == 206 and x.get("nr") == 1][0]
        art206 = pg.evaluate("async id => { const s = await import('./js/speicher.js'), e = await import('./js/entwurf.js'); const p = s.hol(id), a = s.hol(p.anlage); return e.entwurfMitBestand(p, a.gruppen).gruppen['206'].melder['1'].art; }", pid)
        L.pruefe(art206 and g.get("symbol") == art206, "Symbol der Melder aus dem Entwurf (Meldertyp des Imports)", [g, art206])
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % g["id"]).dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-symbol"); ok(pg); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("dialog[open]").count() == 0, "Speichern ohne Änderung des Symbols: keine Rückfrage zum Entwurf")
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % g["id"]).dispatch_event("click"); pg.select_option("dialog[open] #bg-symbol", "ORM"); ok(pg)
        expect(pg.locator("dialog[open]")).to_contain_text("im Entwurf"); L.gut("Rückfrage, ob der Typ im Entwurf mitgeändert wird"); ok(pg); pg.wait_for_timeout(300)
        L.pruefe([x for x in hol(pg, did)["bild"]["knoten"] if x["id"] == g["id"]][0].get("symbol") == "ORM", "Symbol des Geräts getauscht")
        L.pruefe(hol(pg, pid)["eg_206"]["melder"]["1"].get("art") == "ORM", "Meldertyp im Entwurf mitgeändert", hol(pg, pid)["eg_206"]["melder"]["1"])
        pg.click('[data-a="bsbGeraet"]'); pg.fill("dialog[open] #bz-name", "Blitzleuchte FSD"); ok(pg); pg.wait_for_selector("#bsb-svg svg")
        L.pruefe(any(x["name"] == "Blitzleuchte FSD" for x in hol(pg, did)["bild"]["knoten"]), "Zusatzgerät aufgenommen")
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument && document.querySelector('#dk-vorschau').contentDocument.querySelectorAll('.kachel').length === 3")
        fr = pg.frame_locator("#dk-vorschau")
        L.pruefe(fr.locator(".svgblock.blatt svg").count() == pg.locator("#bsb-svg svg.blatt").count() and "rotate(90" in fr.locator(".svgblock.blatt svg").first.inner_html() and fr.locator("table.kopfdaten").count() == 0, "Druck: je Blatt eine Seite, gedreht, ohne Kopfdaten-Tabelle (Schriftfeld)")
        # G1/G2
        pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.click('#dk-bsb [data-art="netzwerk"]'); pg.fill("dialog[open] #bn-z", "BMZ Haus A\nBMZ Haus B\nBMZ Haus C"); pg.fill("dialog[open] #bn-l", "1-2 LWL\n2-3 Cat. 7"); ok(pg)
        warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#bsb-svg svg"); nid = pg.evaluate("location.hash.split('/')[2]")
        bn = hol(pg, nid)["bild"]; L.pruefe(len([k for k in bn["knoten"] if k["rolle"] == "zentrale"]) == 3 and len([k for k in bn["kanten"] if k["art"] == "netz"]) == 2, "Netzwerk aus drei Zentralen mit zwei Verbindungen")
        pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.click('#dk-bsb [data-art="bedienteile"]'); pg.fill("dialog[open] #bb-b", "ABF EG\nABF 1.OG"); pg.check("dialog[open] #bb-ring"); ok(pg)
        warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#bsb-svg svg"); bid = pg.evaluate("location.hash.split('/')[2]")
        bb = hol(pg, bid)["bild"]; L.pruefe(any(k.get("rueck") for k in bb["kanten"]) and {"FAT", "FBF"} <= {k["id"] for k in bb["knoten"]}, "Bedienteile mit FAT/FBF auf einem BUS als Ringleitung")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
