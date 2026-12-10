"""Browsertest 1.7.0 (F5, G1, G2): Ringliste aus dem Melderimport, Blockschaltbild erzeugen, Verbindung (Kabel, rot, Beschriftung),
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
        k0 = pg.locator("#bsb-svg .kante").first; kid = k0.get_attribute("data-id"); k0.locator("path").dispatch_event("click")
        pg.wait_for_selector("dialog[open] #bk-kabel"); pg.fill("dialog[open] #bk-kabel", "NYM-J 3×2,5"); pg.select_option("dialog[open] #bk-farbe", "rot"); pg.fill("dialog[open] #bk-text", "Zuleitung UV-BMA"); ok(pg)
        pg.wait_for_selector("#bsb-svg svg"); k = [x for x in hol(pg, did)["bild"]["kanten"] if x["id"] == kid][0]
        L.pruefe(k["kabel"] == "NYM-J 3×2,5" and k["farbe"] == "rot" and k["text"] == "Zuleitung UV-BMA", "Kabeltyp, Farbe rot und Beschriftung einer Verbindung", k)
        L.pruefe('stroke="#c62828"' in pg.locator('#bsb-svg .kante[data-id="%s"]' % kid).inner_html(), "Verbindung rot gezeichnet")
        pg.click('[data-a="bsbModul"]'); pg.fill("dialog[open] #bm-name", "Koppler Lüftung"); pg.fill("dialog[open] #bm-aus", "Lüftung AUS\nKlappe ZU"); ok(pg); pg.wait_for_selector("#bsb-svg svg")
        m = [x for x in hol(pg, did)["bild"]["knoten"] if x["name"] == "Koppler Lüftung"][0]
        L.pruefe(len(m["ports"]) == 2 and "Klappe ZU" in pg.locator("#bsb-svg").inner_html(), "Modul mit zwei Ausgängen im gleichen Schema gezeichnet und beschriftet")
        g = [x for x in hol(pg, did)["bild"]["knoten"] if x.get("mg") == 206 and x.get("nr") == 1][0]
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % g["id"]).click(); pg.select_option("dialog[open] #bg-symbol", "ORM"); ok(pg)
        expect(pg.locator("dialog[open]")).to_contain_text("im Entwurf"); L.gut("Rückfrage, ob der Typ im Entwurf mitgeändert wird"); ok(pg); pg.wait_for_timeout(300)
        L.pruefe([x for x in hol(pg, did)["bild"]["knoten"] if x["id"] == g["id"]][0].get("symbol") == "ORM", "Symbol des Geräts getauscht")
        L.pruefe(hol(pg, pid)["eg_206"]["melder"]["1"].get("art") == "ORM", "Meldertyp im Entwurf mitgeändert", hol(pg, pid)["eg_206"]["melder"]["1"])
        pg.click('[data-a="bsbGeraet"]'); pg.fill("dialog[open] #bz-name", "Blitzleuchte FSD"); ok(pg); pg.wait_for_selector("#bsb-svg svg")
        L.pruefe(any(x["name"] == "Blitzleuchte FSD" for x in hol(pg, did)["bild"]["knoten"]), "Zusatzgerät aufgenommen")
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument && document.querySelector('#dk-vorschau').contentDocument.querySelectorAll('.kachel').length === 3")
        L.pruefe(pg.frame_locator("#dk-vorschau").locator(".svgblock svg").count() >= 2, "als Dokument mit Kopf druckbar, mehrere Seiten (Ringe)")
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
