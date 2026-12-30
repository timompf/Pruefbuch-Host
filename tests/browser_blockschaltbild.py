"""Browsertest 1.7.0 (F5, G1, G2) und Blattform (11.12.2026): Ringliste aus dem Melderimport, Blockschaltbild in Blättern (Zentrale links,
Schriftfeld), Kabel per Klick (Typ, Linie, Farbe, Kommentar, E30, ganzer Ring, mehrere Kabel an der Feuerwehrperipherie), Geräte (BHE-Symbol,
Ein-/Ausgänge), Zentrale (Nummer),
Modul mit zwei Ausgängen, Symbol tauschen mit Rückfrage zum Entwurf, Zusatzgerät, Druck mit Kopf; Netzwerk und Bedienteile.
Rückmeldung 11./12.12.2026: Vorgabe der Feuerwehrperipherie (FSD-Adapter, FSD-Heizung, Blitzleuchte, ÜE an der Zentrale), FIBS als Gruppe oder einzeln,
Ein-/Ausgänge an der Zentrale, weitere Zentrale und Ringzuordnung von Hand, Abschnitte, Reihenfolge, Zoom, „＋ weiteres Kabel“ behält Eingaben.
Aufruf: python tests/browser_blockschaltbild.py"""
import os, sys, re, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import ruhe, box, warte, Lauf, aufbauen, browser, hol, liste, ok, ibn_starten, sync_playwright, expect, HIER, speichere, TEST_ZEIT, ibn_zu
from layout_pruefer import zustandswechsel


def bis(f, zeit=None):
    """Wartet, bis f() wahr ist (höchstens TEST_ZEIT); liefert, ob es eintrat – die folgende Prüfung meldet den Fehler"""
    ende = time.time() + (zeit or TEST_ZEIT) / 1000
    while time.time() < ende:
        try:
            if f():
                return True
        except Exception:
            pass
        time.sleep(0.1)
    return False

L = Lauf("Blockschaltbild")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1400)
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        ibn_zu(pg, "anlage"); pg.click('#ia-reiter [data-r="mg"]'); pg.click('[data-a="iaImport"]')   # erster Reiter ist seit 29.12.2026 „Geräte“
        pg.set_input_files("dialog[open] #mi-datei", os.path.join(HIER, "beispieldaten", "hekatron_subscriberdata.csv")); pg.wait_for_selector("#mi-ibn"); ok(pg)
        pg.click('#ia-reiter [data-r="ringe"]'); pg.wait_for_selector("#ringliste"); pr = hol(pg, pid)   # seit der Liste vom 12.12.2026 ein eigener Reiter
        rings = [k for k in pr if k.startswith("tn_")]
        L.pruefe(len(rings) == 6 and len(pr["tn_1_1"]) == 74, "Teilnehmer je Ring in der IBN (6 Ringe, Ring 1 mit 74)", rings)
        # Ringliste: verschieben und stapeln
        pg.locator('#ringliste details[data-feld="tn_1_1"]').first.evaluate("d => { d.open = true; }")
        pg.locator('#ringliste details[data-feld="tn_1_1"] [data-a="rlVerschiebe"][data-d="1"]').first.click(); pg.wait_for_timeout(200)
        L.pruefe(hol(pg, pid)["tn_1_1"][0]["pos"] == 2, "Verschieben ändert die Reihenfolge")
        pg.locator('#ringliste details[data-feld="tn_1_1"]').evaluate("d => { d.open = true; }")   # bleibt seit 16.12. (1.1) beim Neuzeichnen offen
        pg.locator('#ringliste details[data-feld="tn_1_1"] [data-a="rlStapeln"]').first.click(); pg.wait_for_timeout(200)   # Vorschlag Melder + Signalgeber
        L.pruefe(len(hol(pg, pid)["tn_1_1"]) == 73 and hol(pg, pid)["tn_1_1"][0].get("stapel"), "Stapeln nur auf Klick (zwei Teilnehmer an einer Position)")
        # Blockschaltbild erzeugen – seit der Liste vom 14.12.2026 nur mit der erfassten Feuerwehrperipherie (hier ein FSD im Entwurf)
        speichere(pg, "pruefung", pid, {"el_geraeteliste_gfsd": {"id": "gfsd", "kat": "fwp", "unterart": "FSD", "bez": "Schlüsseldepot", "anz": "1"}})
        ibn_zu(pg, "dokumentation"); pg.click('#dk-bsb [data-art="zentrale"]'); pg.wait_for_selector("dialog[open] #bo-cat7")
        L.pruefe(pg.locator("dialog[open] #bo-fibs").count() == 1 and pg.input_value("dialog[open] #bo-fibs") == "keine" and pg.is_checked("dialog[open] #bo-FSD") and not pg.is_checked("dialog[open] #bo-FSE") and pg.locator('dialog[open] #bo-fibs option[value="einzeln"]').count() == 1, "Erzeugen: FIBS wählbar, aber nicht vorausgewählt; vorausgewählt nur das erfasste FSD (22.12.2026)"); ok(pg)
        warte(pg, "location.hash.startsWith('#/dokument/')"); zid = pg.evaluate("location.hash.split('/')[2].split('?')[0]"); pg.wait_for_selector("#bsb-svg svg")
        # Liste 12.12.2026: zwei Dokumente – Zentrale/Peripherie und Ringe
        dz = hol(pg, zid); L.pruefe(dz["titel"] == "Blockschaltbild Zentrale/Peripherie" and dz["bild"].get("teil") == "allgemein" and pg.locator("#bsb-svg .ringname").count() == 0 and pg.locator('#bsb-svg .geraet[data-id="FSD"]').count() == 1, "Blockschaltbild Zentrale/Peripherie: nur die Blätter „Allgemein“", dz["titel"])
        pg.go_back(); pg.wait_for_selector("#dk-bsb"); pg.click('#dk-bsb [data-art="ringe"]'); warte(pg, "location.hash.startsWith('#/dokument/') && !location.hash.includes('%s')" % zid); rid = pg.evaluate("location.hash.split('/')[2].split('?')[0]"); pg.wait_for_selector("#bsb-svg .ringname")
        dr = hol(pg, rid); L.pruefe(dr["titel"] == "Blockschaltbild Ringe" and dr["bild"].get("teil") == "ringe" and pg.locator('#bsb-svg .geraet[data-id="FSD"]').count() == 0 and pg.locator("dialog[open]").count() == 0, "Blockschaltbild Ringe: ohne Rückfrage, nur Ringblätter", dr["titel"])
        L.pruefe(pg.locator('[data-a="bsbRingeNeu"]').count() == 1 and pg.locator('[data-a="bsbGeraet"]').count() == 0 and pg.locator("#bsb-editor details:not(.bsb-tnliste)").count() == 0, "Editor der Ringe: „Ringdaten neu einlesen“, keine Knöpfe und Kabelliste der Peripherie")   # die Teilnehmerliste je Ring ist seit der Liste vom 13.12.2026 gewollt
        r0 = dr["bild"]["ringe"][0]; t0 = r0["teilnehmer"][1]
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % t0).dispatch_event("click"); pg.wait_for_selector('dialog[open] button[value="spaeter"]'); pg.click('dialog[open] button[value="spaeter"]'); warte(pg, "!document.querySelector('dialog[open]')")
        L.pruefe(hol(pg, rid)["bild"]["ringe"][0]["teilnehmer"][2] == t0, "Ringteilnehmer über sein Menü eine Stelle später")
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % t0).dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-symbol"); pg.select_option("dialog[open] #bg-symbol", "DKM"); pg.fill("dialog[open] #bg-aus", "Sirene Halle"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        pg.click('[data-a="bsbRingeNeu"]'); pg.wait_for_selector("dialog[open]"); L.pruefe("keiner neu oder entfallen" in pg.inner_text("dialog[open]"), "Ringdaten neu einlesen: Rückfrage nennt neue und entfallene Teilnehmer", pg.inner_text("dialog[open]")[:160]); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        dn = hol(pg, rid)["bild"]; tn = [k for k in dn["knoten"] if k["id"] == t0][0]
        L.pruefe(dn["ringe"][0]["teilnehmer"][1] == t0 and tn.get("symbol") == "DKM" and tn["ports"][0]["text"] == "Sirene Halle", "neu eingelesen: Reihenfolge wieder wie in der Ringliste, Symbol und Ausgang von Hand bleiben", tn)
        html = pg.evaluate("async id => { const M = await import('./js/dokumenteditor.js'), S = await import('./js/speicher.js'); return M.dokHtml(S.hol(id)); }", rid)
        L.pruefe("dokkopf" not in html.split("</style>")[1] and "dokfuss" not in html.split("</style>")[1] and "<table" not in html.split("</style>")[1] and html.count("svgblock blatt") == len(hol(pg, rid)["bloecke"]), "Druck des Blockschaltbilds: nur die Blätter, ohne Kopfleiste, Fuß und Tabellen")
        # bisheriger Aufbau (beide Teile in einem Dokument, bis 1.11.0) für die folgenden Prüfungen
        did = pg.evaluate("async pid => { const S = await import('./js/speicher.js'), M = await import('./js/bsbeditor.js'), D = await import('./js/dokumenteditor.js'); const p = S.hol(pid), a = S.hol(p.anlage); return M.bsbErzeugen(a, p, D.kopfVon(a), 'anlage', { fibs: 'gruppe', fwp: [...['FIBS', 'ÜE', 'SDA', 'FSD', 'FSD-Heizung', 'FSE'].map(u => ({ kat: 'fwp', unterart: u })), { kat: 'signalgeber', bez: 'Feuerwehr-Blitzleuchte' }] }); }", pid)   # P1.10: ohne o.fwp keine Vorgabekette mehr – die Kette kommt als erfasste Geräte
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector("#bsb-svg svg")
        n = pg.locator("#bsb-svg .geraet").count(); L.pruefe(n > 200, "jedes Gerät einzeln gezeichnet", n)
        # K2.2: feste Positionen stehen in den Feldern bpos_<id> des Dokuments – das Bild mit ihnen zusammen lesen (wie der Editor)
        bild = lambda: pg.evaluate("async id => { const S = await import('./js/speicher.js'), B = await import('./js/blockschaltbild.js'), d = S.hol(id); return B.posAusFeldern(B.bildUmstellen(d.bild), d); }", did)
        kante = lambda kid: [x for x in bild()["kanten"] if x["id"] == kid][0]
        klick = lambda kid: pg.locator('#bsb-svg .kante[data-id="%s"] path.treffer' % kid).first.dispatch_event("click")
        blaetter = pg.locator("#bsb-svg svg.blatt").count()
        L.pruefe(blaetter >= 7 and "Allgemein" in pg.locator("#bsb-svg svg.blatt").first.inner_html() and pg.locator("#bsb-svg svg.blatt .schriftfeld").count() == blaetter, "Blätter mit Schriftfeld: Allgemein und je Ring", blaetter)
        L.pruefe(pg.locator("#bsb-svg svg.blatt").nth(1).locator(".zentrale").count() == 1 and "BMZ 1" in pg.locator("#bsb-svg svg.blatt").nth(1).inner_html(), "Ringblatt: Zentrale links mit Nummer")
        fibs = lambda: [x for x in bild()["kanten"] if x["von"] == "BMZ" and x["nach"] == "FIBS"]
        L.pruefe(len(fibs()) == 2 and pg.locator('#bsb-svg .geraet[data-id="FIBS"]').count() == 1, "Feuerwehrperipherie: FIBS mit zwei Kabeln zur Zentrale")
        paar = lambda a, b_: [x for x in bild()["kanten"] if x["von"] == a and x["nach"] == b_]
        L.pruefe(len(paar("BMZ", "SDA")) == 1 and len(paar("SDA", "FSD")) == 1 and len(paar("FSDH", "SDA")) == 1 and len(paar("BMZ", "FSE")) == 1 and len(paar("BMZ", "FBL")) == 1 and len(paar("BMZ", "UE")) == 1 and not paar("UE", "SDA") and not paar("SDA", "UE"),
                 "Vorgabe: BMZ–FSD-Adapter–FSD, Heizung–Adapter, BMZ–FSE, BMZ–Blitzleuchte, ÜE direkt an der Zentrale, keine Rückmeldung ÜE–Adapter")
        L.pruefe(all(pg.locator('#bsb-svg .geraet[data-id="%s"] svg, #bsb-svg .geraet[data-id="%s"] g' % (i, i)).count() >= 1 for i in ("SDA", "FSD", "FSDH", "FSE", "FBL")), "FSD, FSE, FSD-Adapter, FSD-Heizung und Feuerwehr-Blitzleuchte mit Symbol gezeichnet")
        # FIBS einzeln / wieder als Gruppe
        pg.locator('#bsb-svg .geraet[data-id="FIBS"]').first.dispatch_event("click"); pg.wait_for_selector('dialog[open] button[value="einzeln"]'); pg.click('dialog[open] button[value="einzeln"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        ids = {x["id"] for x in bild()["knoten"]}
        L.pruefe("FIBS" not in ids and {"FAT", "FBF"} <= ids and len(paar("BMZ", "FAT")) == 1 and len(paar("BMZ", "FBF")) == 1 and pg.locator('#bsb-svg .geraet[data-id="FAT"]').count() == 1, "FIBS einzeln dargestellt: FAT und FBF mit je einem Kabel zur Zentrale")
        pg.click('[data-a="bsbFibs"]'); pg.wait_for_timeout(300)
        L.pruefe(len(fibs()) == 3 and fibs()[2].get("text") == "Prüfmelder" and "FAT" not in {x["id"] for x in bild()["knoten"]} and pg.locator('[data-a="bsbFibs"]').count() == 0, "FIBS wieder als Gruppe zusammengefasst (kein Kabel geht verloren: FAT, FBF, Prüfmelder)", fibs())
        klick(fibs()[2]["id"]); pg.wait_for_selector("dialog[open] #bk-kabel"); pg.click('dialog[open] button[value="weniger"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        sicht = pg.locator('#bsb-svg .kante[data-id="%s"] path.sicht' % fibs()[1]["id"]); sicht.scroll_into_view_if_needed(); bb = sicht.bounding_box(); mx, my = bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2 + 4
        pg.mouse.move(mx, my); pg.wait_for_timeout(200); pg.mouse.click(mx, my)
        try: pg.wait_for_selector("dialog[open] #bk-kabel", timeout=3000); treffer = "FIBS" in pg.inner_text("dialog[open] h2")
        except Exception: treffer = False
        L.pruefe(treffer, "Kabel mit der Maus 4 px neben der Linie getroffen (Trefferlinie bleibt beim Überfahren breit – Review Important 2)")
        if pg.locator("dialog[open]").count(): pg.click("dialog[open] [data-zu]")
        kid = fibs()[0]["id"]; klick(kid)
        pg.wait_for_selector("dialog[open] #bk-kabel"); pg.locator("dialog[open] #bk-kabel").select_option(label="anderer Wert …"); pg.evaluate("async ([s, w]) => { const K = await import('./js/kern.js'); K.feldSetzen(document.querySelector(s), w); }", ["dialog[open] #bk-kabel", "NYM-J 3×2,5"]); pg.select_option("dialog[open] #bk-farbe", "rot"); pg.select_option("dialog[open] #bk-linie", "gestrichelt"); pg.fill("dialog[open] #bk-text", "Zuleitung UV-BMA"); ok(pg)
        pg.wait_for_selector("#bsb-svg svg"); k = kante(kid)
        L.pruefe(k["kabel"] == "NYM-J 3×2,5" and k["farbe"] == "rot" and k["linie"] == "gestrichelt" and k["text"] == "Zuleitung UV-BMA", "Kabeltyp, Farbe rot, gestrichelt und Kommentar eines Kabels", k)
        h = pg.locator('#bsb-svg .kante[data-id="%s"]' % kid).inner_html()
        L.pruefe('stroke="#c62828"' in h and "stroke-dasharray" in h and "Zuleitung UV-BMA" in h, "Kabel rot gestrichelt mit Kommentar gezeichnet")
        klick(kid); pg.wait_for_selector("dialog[open] #bk-kabel"); pg.fill("dialog[open] #bk-text", "Zuleitung FAT"); pg.click('dialog[open] button[value="mehr"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        L.pruefe(len(fibs()) == 3, "weiteres Kabel zwischen Zentrale und FIBS", len(fibs()))
        L.pruefe(kante(kid)["text"] == "Zuleitung FAT" and kante(kid)["farbe"] == "rot", "„＋ weiteres Kabel“ speichert vorher die Eingaben des offenen Menüs", kante(kid))
        neu = fibs()[1]["id"]; klick(neu); pg.wait_for_selector("dialog[open] #bk-kabel"); pg.click('dialog[open] [data-bk="e30"]'); ok(pg); pg.wait_for_timeout(300)
        L.pruefe(kante(neu)["farbe"] == "rot" and kante(neu)["linie"] == "durchgehend" and "E30" in kante(neu)["kabel"] and kante(fibs()[2]["id"])["farbe"] == "" and kante(kid)["linie"] == "gestrichelt", "jedes Kabel einzeln bearbeitbar, Schnellwahl E30", kante(neu))
        klick(neu); pg.wait_for_selector("dialog[open] #bk-kabel"); pg.click('dialog[open] button[value="weniger"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        L.pruefe(len(fibs()) == 2 and not any(x["id"] == neu for x in bild()["kanten"]), "Kabel wieder entfernt")
        # Kabelführung: von/nach je Kabel wählbar, neues Kabel zwischen beliebigen Komponenten (Nachtrag 11.12.2026)
        kfsd = [x for x in bild()["kanten"] if x["nach"] == "FSD"][0]["id"]; klick(kfsd); pg.wait_for_selector("dialog[open] #bk-von")
        L.pruefe(pg.input_value("dialog[open] #bk-von") == "SDA" and pg.input_value("dialog[open] #bk-nach") == "FSD" and pg.locator('dialog[open] button[value="weniger"]').count() == 0, "Kabelmenü zeigt Anfang und Ende; einziges Kabel eines Geräts nicht entfernbar")
        pg.select_option("dialog[open] #bk-von", "FIBS"); ok(pg); pg.wait_for_timeout(300)
        L.pruefe(kante(kfsd)["von"] == "FIBS" and kante(kfsd)["nach"] == "FSD", "Kabel umgeführt: FSD an die FIBS", kante(kfsd))
        kue = [x for x in bild()["kanten"] if x["nach"] == "UE"][0]["id"]; klick(kue); pg.wait_for_selector("dialog[open] #bk-nach"); pg.select_option("dialog[open] #bk-nach", "FSE"); ok(pg)
        expect(pg.locator("dialog[open] .fehler")).to_contain_text("nicht mehr angeschlossen"); L.gut("Umführen, das die ÜG ohne Kabel ließe, wird abgelehnt"); pg.click("dialog[open] [data-zu]")
        nk = len(bild()["kanten"]); pg.click('[data-a="bsbKabel"]'); pg.wait_for_selector("dialog[open] #bn2-von"); pg.select_option("dialog[open] #bn2-von", "FSE"); pg.select_option("dialog[open] #bn2-nach", "FSD"); pg.evaluate("async ([s, w]) => { const K = await import('./js/kern.js'); K.feldSetzen(document.querySelector(s), w); }", ["dialog[open] #bn2-kabel", "J-Y(St)Y 2×2×0,8"]); pg.fill("dialog[open] #bn2-text", "Blitzleuchte"); ok(pg); pg.wait_for_timeout(300)
        quer = [x for x in bild()["kanten"] if x["von"] == "FSE" and x["nach"] == "FSD"]
        L.pruefe(len(bild()["kanten"]) == nk + 1 and len(quer) == 1 and "Blitzleuchte" in pg.locator('#bsb-svg .kante[data-id="%s"]' % quer[0]["id"]).first.inner_html() and pg.locator('#bsb-svg .kante[data-id="%s"]' % quer[0]["id"]).count() in (1, 2), "＋ Kabel: Querverbindung FSE–FSD gezeichnet (geführt oder – wenn sie andere Leitungen kreuzen würde – an beiden Geräten abgekürzt)")
        klick(quer[0]["id"]); pg.wait_for_selector("dialog[open] #bk-von"); pg.click('dialog[open] button[value="weniger"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        L.pruefe(len(bild()["kanten"]) == nk, "Querverbindung wieder entfernt")
        rk = [x for x in bild()["kanten"] if x.get("ring") == "1|2" and not x.get("rueck")][3]; klick(rk["id"])
        pg.wait_for_selector("dialog[open] #bk-ring"); pg.select_option("dialog[open] #bk-farbe", "gruen"); pg.select_option("dialog[open] #bk-linie", "durchgehend"); pg.fill("dialog[open] #bk-text", "Trasse"); pg.check("dialog[open] #bk-ring"); ok(pg); pg.wait_for_timeout(300)
        r2 = [x for x in bild()["kanten"] if x.get("ring") == "1|2"]; r1 = [x for x in bild()["kanten"] if x.get("ring") == "1|1"]
        L.pruefe(all(x["farbe"] == "gruen" and x["linie"] == "durchgehend" for x in r2) and not any(x.get("farbe") for x in r1) and [x["id"] for x in r2 if x.get("text") == "Trasse"] == [rk["id"]], "Ring: Linie und Farbe für alle Verbindungen, Kommentar nur am gewählten Kabel")
        pg.locator('#bsb-svg .zentrale[data-id="BMZ"]').first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bzt-nr"); pg.fill("dialog[open] #bzt-nr", "7"); pg.fill("dialog[open] #bzt-zusatz", "im Brandschutzgehäuse"); ok(pg); pg.wait_for_timeout(300)
        L.pruefe("BMZ 7" in pg.locator("#bsb-svg svg.blatt").nth(1).inner_html() and "im Brandschutzgehäuse" in pg.locator("#bsb-svg svg.blatt").first.inner_html(), "Zentrale: Nummer und Zusatz änderbar")
        # Ein-/Ausgänge direkt an der Zentrale
        pg.locator('#bsb-svg .zentrale[data-id="BMZ"]').first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bzt-ein"); pg.fill("dialog[open] #bzt-ein", "Störung Sprinkler"); pg.fill("dialog[open] #bzt-aus", "Aufzug Brandfall\nLüftung AUS")
        L.pruefe(pg.locator('dialog[open] button[value="weg"]').count() == 0, "Zentrale mit Ringen ist nicht entfernbar"); ok(pg); pg.wait_for_timeout(300)
        zp = [x for x in bild()["knoten"] if x["id"] == "BMZ"][0].get("ports") or []
        L.pruefe([q["art"] for q in zp] == ["ein", "aus", "aus"] and pg.locator('#bsb-svg svg.blatt').first.locator('.zentrale-ports[data-id="BMZ"] .port').count() == 3 and "Lüftung AUS" in pg.locator("#bsb-svg svg.blatt").first.inner_html(), "Ein-/Ausgänge direkt an der Zentrale als Pfeile mit Kommentar", zp)
        # weitere Zentrale, Ring von Hand zuordnen und umnummerieren
        pg.click('[data-a="bsbZentrale"]'); pg.wait_for_selector("dialog[open] #bzn-nr"); pg.fill("dialog[open] #bzn-nr", "2"); ok(pg); pg.wait_for_timeout(300)
        z2 = [x for x in bild()["knoten"] if x["rolle"] == "zentrale" and x["id"] != "BMZ"]
        L.pruefe(len(z2) == 1 and z2[0]["nr"] == "2", "＋ Zentrale legt eine zweite Zentrale an", z2)
        pg.locator('#bsb-svg .zentrale[data-id="%s"]' % z2[0]["id"]).first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bzt-nr")
        L.pruefe(pg.locator('dialog[open] button[value="weg"]').count() == 1, "leere Zentrale ist entfernbar"); pg.click("dialog[open] [data-zu]")
        nbl = pg.locator("#bsb-svg svg.blatt").count()
        pg.locator('#bsb-svg .ringname[data-ring="1|6"]').first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #br-zentrale")
        L.pruefe(pg.input_value("dialog[open] #br-zentrale") == "BMZ" and pg.input_value("dialog[open] #br-nr") == "6", "Ringmenü zeigt Zentrale und Nummer aus dem Import")
        pg.select_option("dialog[open] #br-zentrale", z2[0]["id"]); pg.fill("dialog[open] #br-nr", "201"); ok(pg); pg.wait_for_timeout(300)
        r6 = [x for x in bild()["ringe"] if x["id"] == "1|6"][0]; letztes = pg.locator("#bsb-svg svg.blatt").last.inner_html()
        L.pruefe(r6.get("zentrale") == z2[0]["id"] and r6["nr"] == "201" and "BMZ 2" in letztes and "Ring 201" in letztes and all(x["von"] == z2[0]["id"] or x["nach"] == z2[0]["id"] for x in bild()["kanten"] if x.get("ring") == "1|6" and (x["von"].startswith("BMZ") or x["nach"].startswith("BMZ"))), "Ring von Hand einer anderen Zentrale zugeordnet und umnummeriert: eigenes Blatt an BMZ 2", r6)
        # Abschnitt im Ring, Melder nur mit MG/Nr.
        ab = [x for x in bild()["knoten"] if x.get("ring") == "1|2" and x.get("rolle") == "melder"][3]
        gh = pg.locator('#bsb-svg .geraet[data-id="%s"]' % ab["id"]).inner_html()
        L.pruefe("%s/%s" % (ab["mg"], ab["nr"]) in gh and (not ab.get("name") or ab["name"] in ("", "%s/%s" % (ab["mg"], ab["nr"])) or (">%s<" % ab["name"]) not in gh), "Melder im Ring nur mit MG/Nr. beschriftet", ab)
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % ab["id"]).dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-abschnitt"); pg.fill("dialog[open] #bg-abschnitt", "1. Obergeschoss"); ok(pg); pg.wait_for_timeout(300)
        if pg.locator("dialog[open]").count(): pg.click("dialog[open] [data-zu]")
        L.pruefe([x for x in bild()["knoten"] if x["id"] == ab["id"]][0].get("abschnitt") == "1. Obergeschoss" and pg.locator("#bsb-svg .abschnitt").count() == 1 and "1. Obergeschoss" in pg.locator("#bsb-svg .abschnitt").inner_html(), "Abschnitt ab einem Ringteilnehmer: Trennlinie mit Überschrift")
        # Reihenfolge der Peripherie
        yv = box(pg, pg.locator('#bsb-svg .geraet[data-id="FSE"]').first)["y"]; ys = box(pg, pg.locator('#bsb-svg .geraet[data-id="SDA"]').first)["y"]
        pg.locator('#bsb-svg .geraet[data-id="FSE"]').first.dispatch_event("click"); pg.wait_for_selector('dialog[open] button[value="hoch"]'); pg.click('dialog[open] button[value="hoch"]'); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(300)
        yn = box(pg, pg.locator('#bsb-svg .geraet[data-id="FSE"]').first)["y"]; ys2 = box(pg, pg.locator('#bsb-svg .geraet[data-id="SDA"]').first)["y"]
        L.pruefe(yv > ys and yn < ys2, "Gerät in der Reihenfolge nach oben geschoben (FSE vor den FSD-Adapter)", [yv, ys, yn, ys2])
        # Zoom der Blätter
        bw = box(pg, pg.locator("#bsb-svg .bsbblatt").first)["width"]; pg.click('[data-a="bsbZoom"][data-d="1"]'); ruhe(pg)
        L.pruefe("150" in pg.inner_text("#bsb-zoomwert") and box(pg, pg.locator("#bsb-svg .bsbblatt").first)["width"] > bw * 1.4, "Blätter vergrößern (150 %)")
        pg.click('[data-a="bsbZoom"][data-d="0"]'); ruhe(pg)
        L.pruefe("100" in pg.inner_text("#bsb-zoomwert") and abs(box(pg, pg.locator("#bsb-svg .bsbblatt").first)["width"] - bw) < 3, "Einpassen stellt 100 % wieder her")
        mo = [x for x in bild()["knoten"] if x.get("rolle") == "modul" and x.get("ring")][0]
        pg.locator('#bsb-svg .geraet[data-id="%s"]' % mo["id"]).dispatch_event("click"); pg.wait_for_selector("dialog[open] #bg-ein")
        pg.select_option("dialog[open] #bg-symbol", "STR"); pg.fill("dialog[open] #bg-ein", "Rückmeldung RWA"); pg.fill("dialog[open] #bg-aus", "RWA AUF\nAufzug Brandfall"); ok(pg)
        expect(pg.locator('#bsb-svg .geraet[data-id="%s"] .port' % mo["id"])).to_have_count(3)
        mo2 = [x for x in bild()["knoten"] if x["id"] == mo["id"]][0]
        L.pruefe(pg.evaluate("async () => { const k = await import('./js/kern.js'); k.UI.neuZeichnen(); return document.querySelectorAll('#bsb-svg .geraet').length; }") > 0, "Neuzeichnen ohne Lücke: die Blätter bleiben stehen, bis das neue Bild da ist")
        expect(pg.locator('#bsb-svg .geraet[data-id="%s"] .port' % mo["id"])).to_have_count(3)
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
        pg.click('[data-a="bsbGeraet"]'); pg.fill("dialog[open] #bz-name", "Blitzleuchte Halle")
        L.pruefe(pg.locator('dialog[open] #bz-symbol option[value="BL"]').count() == 1 and pg.locator('dialog[open] #bz-symbol option[value="FBL"]').count() == 1 and pg.locator('dialog[open] #bz-symbol option[value="SDA"]').count() == 1, "Symbolwahl: allgemeine Blitzleuchte neben der Feuerwehr-Blitzleuchte, FSD-Adapter")
        pg.select_option("dialog[open] #bz-symbol", "BL"); ok(pg); pg.wait_for_selector("#bsb-svg svg"); pg.wait_for_timeout(300)
        blh = [x for x in hol(pg, did)["bild"]["knoten"] if x["name"] == "Blitzleuchte Halle"]
        L.pruefe(len(blh) == 1 and blh[0].get("symbol") == "BL" and pg.locator('#bsb-svg .geraet[data-id="%s"] circle' % blh[0]["id"]).count() >= 1, "Zusatzgerät mit allgemeiner Blitzleuchte aufgenommen", blh)
        pg.click('[data-a="bsbGeraet"]'); pg.fill("dialog[open] #bz-name", "Bedienfeld Pforte"); pg.select_option("dialog[open] #bz-symbol", "ABF"); ok(pg); pg.wait_for_timeout(300)
        abf = [x for x in hol(pg, did)["bild"]["knoten"] if x["name"] == "Bedienfeld Pforte"][0]
        L.pruefe(abf.get("symbol") == "ABF" and pg.locator('#bsb-svg .geraet[data-id="%s"] circle' % abf["id"]).count() == 2, "Gerät mit frei gewähltem BHE-Symbol (ABF – Abgesetztes Bedienfeld)", abf)
        warte(pg, "document.querySelector('#dk-vorschau').contentDocument && document.querySelector('#dk-vorschau').contentDocument.querySelectorAll('.svgblock.blatt svg').length > 0")
        fr = pg.frame_locator("#dk-vorschau"); ruhe(pg)
        bis(lambda: fr.locator(".svgblock.blatt svg").count() == pg.locator("#bsb-svg svg.blatt").count())   # die Vorschau zeichnet nach dem Editor
        DRUCK = lambda: fr.locator(".svgblock.blatt svg").count() == pg.locator("#bsb-svg svg.blatt").count() and "rotate(90" in fr.locator(".svgblock.blatt svg").first.inner_html() and fr.locator("table.kopfdaten").count() == 0 and fr.locator(".kachel, footer").count() == 0
        bis(lambda: DRUCK())   # die Vorschau lädt nach Änderungen neu: nicht mitten im Neuladen lesen
        L.pruefe(fr.locator(".svgblock.blatt svg").count() == pg.locator("#bsb-svg svg.blatt").count() and "rotate(90" in fr.locator(".svgblock.blatt svg").first.inner_html() and fr.locator("table.kopfdaten").count() == 0 and fr.locator(".kachel, footer").count() == 0, "Druck: je Blatt eine Seite, gedreht, ohne Kopfdaten-Tabelle, Kopfleiste und Fuß (Schriftfeld)",
                 [fr.locator(".svgblock.blatt svg").count(), pg.locator("#bsb-svg svg.blatt").count(), "rotate(90" in fr.locator(".svgblock.blatt svg").first.inner_html(), fr.locator("table.kopfdaten").count(), fr.locator(".kachel, footer").count()])
        # Bild im alten Aufbau (eine Zentrale für Ringe zweier Zentralen): wird umgestellt gezeigt und beim Bearbeiten so gespeichert (Review Important 3)
        alt = {"titel": "Blockschaltbild", "knoten": [{"id": "BMZ", "name": "Alt", "rolle": "zentrale"}, {"id": "t1", "rolle": "melder", "typ": "ORM", "mg": 1, "nr": 1, "ring": "1|101"}, {"id": "t2", "rolle": "melder", "typ": "ORM", "mg": 2, "nr": 1, "ring": "3|201"}],
               "kanten": [{"id": "k1", "von": "BMZ", "nach": "t1", "farbe": "rot", "art": "ring", "ring": "1|101"}, {"id": "k2", "von": "t1", "nach": "BMZ", "farbe": "rot", "art": "ring", "ring": "1|101", "rueck": True}, {"id": "k3", "von": "BMZ", "nach": "t2", "farbe": "rot", "art": "ring", "ring": "3|201"}, {"id": "k4", "von": "t2", "nach": "BMZ", "farbe": "rot", "art": "ring", "ring": "3|201", "rueck": True}],
               "ringe": [{"id": "1|101", "name": "Zentrale 1 · Ring 101", "sicher": True, "teilnehmer": ["t1"]}, {"id": "3|201", "name": "Zentrale 3 · Ring 201", "sicher": True, "teilnehmer": ["t2"]}]}
        did2 = pg.evaluate("async b => { const s = await import('./js/speicher.js'); return s.speichere('dokument', null, { anlage: 'a1', art: 'blockschaltbild', titel: 'Blockschaltbild alt', kopf: {}, bild: b, bloecke: [{ art: 'kopfdaten' }, { art: 'text', text: 'Hinweis von Hand' }] }); }", alt)
        pg.goto(U.host + "/#/dokument/%s" % did2); pg.wait_for_selector('#bsb-svg .zentrale[data-id="BMZ_3"]'); expect(pg.locator("#bsb-svg svg.blatt")).to_have_count(3); pg.wait_for_timeout(300)   # alle Blätter gezeichnet (wackelte unter Last)
        L.pruefe(pg.locator("#bsb-svg svg.blatt").count() == 3 and "Ring 201" not in pg.locator("#bsb-svg svg.blatt").nth(1).inner_html() and "BMZ 3" in pg.locator("#bsb-svg svg.blatt").nth(2).inner_html(), "altes Bild: Ringe zweier Zentralen auf getrennten Blättern")
        pg.locator('#bsb-svg .zentrale[data-id="BMZ_3"]').last.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bzt-zusatz"); pg.fill("dialog[open] #bzt-zusatz", "Halle 2"); ok(pg); pg.wait_for_timeout(300)
        d2 = hol(pg, did2)
        L.pruefe(d2["bild"].get("form") == 2 and [k["id"] for k in d2["bild"]["knoten"] if k["rolle"] == "zentrale"] == ["BMZ", "BMZ_3"] and [x["art"] for x in d2["bloecke"]] == ["svg", "svg", "svg", "text"] and d2["bloecke"][3]["text"] == "Hinweis von Hand" and [k for k in d2["bild"]["kanten"] if k["id"] == "k3"][0]["von"] == "BMZ_3", "altes Bild wird beim Bearbeiten umgestellt gespeichert; von Hand ergänzter Textblock bleibt, alte Kopfdaten-Tabelle entfällt", d2["bild"]["knoten"][:3])
        # Regeln der Zeichnung (Rückmeldung 13.12.2026): zweites Kabel von der Unterverteilung wird am Gerät abgekürzt, nichts kreuzt sich
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector("#bsb-svg svg"); pg.click('[data-a="bsbKabel"]'); pg.select_option("dialog[open] #bn2-von", "NETZ"); pg.select_option("dialog[open] #bn2-nach", "FSDH"); pg.evaluate("async ([s, w]) => { const K = await import('./js/kern.js'); K.feldSetzen(document.querySelector(s), w); }", ["dialog[open] #bn2-kabel", "NYM-J 3×1,5"]); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        expect(pg.locator("#bsb-svg .kante.stich")).to_have_count(1)
        st = pg.locator("#bsb-svg .kante.stich").first.inner_html(); kf = pg.evaluate("async id => { const S = await import('./js/speicher.js'), B = await import('./js/blockschaltbild.js'); return B.blaetter(S.hol(id).bild).map(b => b.konflikte.kreuzungen.length + b.konflikte.schriften.length); }", did)
        L.pruefe("NYM-J 3×1,5" in st and "von Unterverteilung" in st and sum(kf) == 0 and pg.locator("#bsb-regel").count() == 0, "zweites Kabel Unterverteilung → FSD-Heizung: Pfeil mit Kommentar am Gerät, keine Kreuzung, keine überlappende Schrift", [st[:200], kf])
        pg.locator("#bsb-svg .kante.stich .treffer").first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bk-kabel")
        L.pruefe(pg.input_value("dialog[open] #bk-kabel") == "NYM-J 3×1,5", "das abgekürzte Kabel lässt sich antippen und bearbeiten"); pg.click("dialog[open] [data-zu]")
        # P5.3 (Paket P5): Geräte frei verschieben – Ziehen mit der Maus, langer Druck mit dem Finger, Tastatur, „Automatisch setzen“, „Alle automatisch“
        pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector('#bsb-svg .geraet[data-id="FSE"]')
        pos = lambda gid: [k for k in bild()["knoten"] if k["id"] == gid][0].get("pos")
        alle_pos = lambda: {k["id"]: k.get("pos") for k in bild()["knoten"] if k.get("pos")}
        raster = lambda v: math.floor(v / 15 + 0.5) * 15
        ORT_JS = """async ([id, rollen]) => { const S = await import('./js/speicher.js'), B = await import('./js/blockschaltbild.js'), d = S.hol(location.hash.split('/')[2].split('?')[0]);
          const g = document.querySelector('#bsb-svg .geraet[data-id="' + id + '"]'); if (rollen) g.scrollIntoView({ block: 'center', inline: 'center' });
          const sv = g.ownerSVGElement, bi = +sv.closest('.bsbblatt').dataset.blatt - 1, o = B.blaetter(B.posAusFeldern(B.bildUmstellen(d.bild), d))[bi].orte[id], m = sv.getScreenCTM(), p = sv.createSVGPoint();
          p.x = o.x + o.b / 2; p.y = o.y + o.h / 2; const q = p.matrixTransform(m), t = document.elementFromPoint(q.x, q.y);
          return { x: q.x, y: q.y, s: m.a, o, bi, trifft: t?.closest('.geraet')?.dataset.id || '' }; }"""
        ort = lambda gid, rollen=True: pg.evaluate(ORT_JS, [gid, rollen])
        def ort_fest(gid):   # Ort erst nehmen, wenn das Gerät getroffen wird und nichts mehr rollt oder neu zeichnet
            bis(lambda: (lambda o: o["trifft"] == gid and o == ort(gid, False))(ort(gid)))
            return ort(gid, False)
        m = ort("FSE"); L.pruefe(m["trifft"] == "FSE", "Mitte des Geräts FSE liegt auf dem Gerät (Treffer für die Maus)", m)
        soll = [raster(m["o"]["x"] + 100 / m["s"]), raster(m["o"]["y"] + 50 / m["s"])]
        pg.mouse.move(m["x"], m["y"]); pg.mouse.down(); pg.mouse.move(m["x"] + 30, m["y"] + 15, steps=3); pg.mouse.move(m["x"] + 100, m["y"] + 50, steps=6)
        sch = pg.evaluate("() => { const r = document.querySelectorAll('#bsb-svg .bsb-schatten'); return r.length === 1 ? [+r[0].getAttribute('x'), +r[0].getAttribute('y')] : r.length; }")
        L.pruefe(sch == soll and pos("FSE") is None, "Ziehen: Schatten am Rasterpunkt, gespeichert wird erst beim Loslassen", [sch, soll, pos("FSE")])
        pg.mouse.up(); bis(lambda: pos("FSE") == {"blatt": m["bi"], "x": soll[0], "y": soll[1]})
        L.pruefe(pos("FSE") == {"blatt": m["bi"], "x": soll[0], "y": soll[1]} and pg.locator("dialog[open]").count() == 0, "Gerät mit der Maus um (100, 50) gezogen: pos = gerundete Zielkoordinate, kein Dialog", [pos("FSE"), soll])
        pg.reload(); pg.wait_for_selector('#bsb-svg .geraet[data-id="FSE"]'); m2 = ort("FSE")
        L.pruefe(pos("FSE") == {"blatt": m["bi"], "x": soll[0], "y": soll[1]} and [m2["o"]["x"], m2["o"]["y"]] == soll and m2["bi"] == m["bi"], "nach Neuladen: pos bleibt, Gerät an derselben Stelle", [pos("FSE"), m2["o"]])
        # Tastatur: Pfeil ± 15, Umschalt + Pfeil ± 75, Pos1 = automatisch; der Fokus bleibt nach dem Neuzeichnen am Gerät
        pg.locator('#bsb-svg .geraet[data-id="FSE"]').focus(); pg.keyboard.press("ArrowRight"); bis(lambda: pos("FSE") == {"blatt": m["bi"], "x": soll[0] + 15, "y": soll[1]})
        L.pruefe(pos("FSE") == {"blatt": m["bi"], "x": soll[0] + 15, "y": soll[1]}, "Pfeil rechts: pos.x + 15", pos("FSE"))
        bis(lambda: pg.evaluate("document.activeElement?.closest?.('.geraet')?.dataset.id") == "FSE")
        pg.evaluate("() => { const g = document.activeElement; for (let i = 0; i < 3; i++) g.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); }")   # Tastenwiederholung vor dem Neuzeichnen
        bis(lambda: pos("FSE") == {"blatt": m["bi"], "x": soll[0] + 60, "y": soll[1]})
        L.pruefe(pos("FSE") == {"blatt": m["bi"], "x": soll[0] + 60, "y": soll[1]}, "Tastenwiederholung: drei Pfeile vor dem Neuzeichnen ergeben + 45 (kein Schritt geht verloren)", pos("FSE"))
        bis(lambda: pg.evaluate("document.activeElement?.closest?.('.geraet')?.dataset.id") == "FSE")
        pg.keyboard.press("Shift+ArrowDown"); bis(lambda: pos("FSE") == {"blatt": m["bi"], "x": soll[0] + 60, "y": soll[1] + 75})
        L.pruefe(pos("FSE") == {"blatt": m["bi"], "x": soll[0] + 60, "y": soll[1] + 75}, "Umschalt + Pfeil unten: pos.y + 75 (Fokus blieb nach dem Neuzeichnen am Gerät)", pos("FSE"))
        # K2.2: Positionen stehen je Gerät im Feld bpos_<id>, das Bild selbst ändert sich beim Verschieben nicht; die Blätter folgen gesammelt
        roh = hol(pg, did)
        bpos = pg.evaluate("async () => (await import('./js/blockschaltbild.js')).bposFeld('FSE')")
        L.pruefe(roh.get(bpos) == {"blatt": m["bi"], "x": soll[0] + 60, "y": soll[1] + 75}, "K2.2: Position im Feld %s des Dokuments" % bpos, roh.get(bpos))
        pg.evaluate("() => { const g = document.activeElement; for (let i = 0; i < 10; i++) g.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); }")
        L.pruefe(bis(lambda: pos("FSE") == {"blatt": m["bi"], "x": soll[0] + 210, "y": soll[1] + 75}), "K2.2: gehaltene Pfeiltaste (10 Drücke) → +150, nichts verloren", pos("FSE"))
        BL_JS = """async id => { const S = await import('./js/speicher.js'), B = await import('./js/blockschaltbild.js'), E = await import('./js/bsbeditor.js'), d = S.hol(id);
          const soll = E.bsbBloecke(B.posAusFeldern(B.bildUmstellen(d.bild), d), d).map(b => b.svg), ist = (d.bloecke || []).filter(b => b.art === 'svg').map(b => b.svg);
          return JSON.stringify(soll) === JSON.stringify(ist); }"""
        L.pruefe(bis(lambda: pg.evaluate(BL_JS, did)), "K2.2: gespeicherte Blätter folgen der Position (gesammelt nach der letzten Taste)")
        bis(lambda: pg.evaluate("document.activeElement?.closest?.('.geraet')?.dataset.id") == "FSE")
        pg.keyboard.press("Home"); bis(lambda: pos("FSE") is None and pg.evaluate("document.activeElement?.closest?.('.geraet')?.dataset.id") == "FSE")
        L.pruefe(pos("FSE") is None and pg.evaluate("document.activeElement?.closest?.('.geraet')?.dataset.id") == "FSE", "Pos1: keine pos mehr (automatisch), Fokus am Gerät", pos("FSE"))
        # K4.3: roving tabindex – nur das gewählte Gerät ist per Tab erreichbar, Strg + Pfeil wechselt das Gerät, Tab verlässt die Zeichnung
        AKT = "document.activeElement?.closest?.('#bsb-svg .geraet')?.dataset.id || ''"
        T0 = "[...document.querySelectorAll('#bsb-svg .geraet[tabindex=\"0\"]')].map(g => g.dataset.id)"
        L.pruefe(pg.evaluate(T0) == ["FSE"] and pg.locator('#bsb-svg .geraet[tabindex="-1"]').count() >= 1, "K4.3: genau ein Gerät (das gewählte) hat tabindex 0, die übrigen -1", pg.evaluate(T0))
        MITTE = "id => { const r = document.querySelector('#bsb-svg .geraet[data-id=\"' + CSS.escape(id) + '\"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }"
        rechts = pg.evaluate("() => { const m = g => { const r = g.getBoundingClientRect(); return r.x + r.width / 2; }, f = document.querySelector('#bsb-svg .geraet[data-id=\"FSE\"]'); return [...document.querySelectorAll('#bsb-svg .geraet')].some(g => g !== f && m(g) > m(f) + 1); }")
        taste, richtung = ("Control+ArrowRight", 1) if rechts else ("Control+ArrowLeft", -1)
        p0, c0 = pos("FSE"), pg.evaluate(MITTE, "FSE")
        pg.keyboard.press(taste); bis(lambda: pg.evaluate(AKT) not in ("", "FSE"))
        neu = pg.evaluate(AKT); c1 = pg.evaluate(MITTE, neu) if neu else [0, 0]
        L.pruefe(neu not in ("", "FSE") and (c1[0] - c0[0]) * richtung > 0 and pos("FSE") == p0, "K4.3: %s fokussiert das nächste Gerät in dieser Richtung, ohne zu verschieben" % taste, [neu, c0, c1])
        L.pruefe(pg.evaluate(T0) == [neu], "K4.3: der tabindex 0 wandert mit zum neuen Gerät", pg.evaluate(T0))
        pg.keyboard.press("Tab")
        L.pruefe(pg.evaluate("!document.activeElement?.closest?.('#bsb-svg')"), "K4.3: Tab vom Gerät springt aus der Zeichnung", pg.evaluate("document.activeElement?.outerHTML?.slice(0, 80)"))
        pg.keyboard.press("Shift+Tab"); bis(lambda: pg.evaluate(AKT) == neu)
        L.pruefe(pg.evaluate(AKT) == neu, "K4.3: Umschalt + Tab kehrt zum zuletzt gewählten Gerät zurück", pg.evaluate(AKT))
        pn = pos(neu); pg.keyboard.press("ArrowDown"); bis(lambda: pos(neu) is not None and pos(neu) != pn)
        L.pruefe(pos(neu) is not None and pos(neu) != pn, "K4.3: Pfeil allein verschiebt das Gerät weiterhin", [pn, pos(neu)])
        pg.keyboard.press("Home"); bis(lambda: pos(neu) is None)
        # Ziehen um 4 px ist ein Klick und öffnet den Gerätedialog – mit „Automatisch setzen“ und „Auf Blatt …“
        bis(lambda: pg.evaluate(BL_JS, did)); ruhe(pg)   # gesammeltes Speichern der Blätter abwarten, sonst zeichnet es zwischen Drücken und Loslassen neu
        m = ort_fest("FSE"); pg.mouse.move(m["x"], m["y"]); pg.mouse.down(); pg.mouse.move(m["x"] + 4, m["y"], steps=2); pg.mouse.up()
        pg.wait_for_selector("dialog[open] #bg-name")
        L.pruefe(pos("FSE") is None and pg.locator('dialog[open] button[value="auto"]').count() == 1 and pg.locator('dialog[open] button[value="blatt"]').count() == 1, "Ziehen um 4 px öffnet den Gerätedialog (ohne pos) mit „Automatisch setzen“ und „Auf Blatt …“")
        pg.click('dialog[open] button[value="blatt"]'); pg.wait_for_selector("dialog[open] #bb-blatt")
        werte = pg.locator("dialog[open] #bb-blatt option").evaluate_all("O => O.map(o => o.value).filter(Boolean)"); pg.select_option("dialog[open] #bb-blatt", werte[-1]); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); bis(lambda: pos("FSE") is not None)
        L.pruefe(pos("FSE") is not None and pos("FSE")["blatt"] == int(werte[-1]) and all(int(w) < len([1 for x in pg.locator("#bsb-svg svg.blatt").all()]) for w in werte), "„Auf Blatt …“: Blatt aus den Blättern „Allgemein“ gewählt, pos.blatt gesetzt", [pos("FSE"), werte])
        pg.locator('#bsb-svg .geraet[data-id="FSE"]').first.dispatch_event("click"); pg.wait_for_selector('dialog[open] button[value="auto"]'); pg.click('dialog[open] button[value="auto"]'); warte(pg, "!document.querySelector('dialog[open]')"); bis(lambda: pos("FSE") is None)
        L.pruefe(pos("FSE") is None, "„Automatisch setzen“ im Gerätedialog entfernt pos")
        # Ziehen auf freier Fläche verschiebt weiter den Ausschnitt
        pg.click('[data-a="bsbZoom"][data-d="1"]'); bis(lambda: "150" in pg.inner_text("#bsb-zoomwert"))
        frei = pg.evaluate("""() => { const sv = document.querySelector('#bsb-svg svg.blatt'), p = sv.createSVGPoint(), fl = document.querySelector('#bsb-svg'); fl.scrollTo(0, 0); fl.scrollIntoView({ block: 'center' }); p.x = 30; p.y = 30; const q = p.matrixTransform(sv.getScreenCTM()), t = document.elementFromPoint(q.x, q.y); return { x: q.x, y: q.y, geraet: !!t?.closest('.geraet'), sl: document.querySelector('#bsb-svg').scrollLeft }; }""")
        vorher = alle_pos(); pg.mouse.move(frei["x"], frei["y"]); pg.mouse.down(); pg.mouse.move(frei["x"] - 150, frei["y"], steps=6); pg.mouse.up(); bis(lambda: pg.evaluate("document.querySelector('#bsb-svg').scrollLeft") > frei["sl"] + 50)
        L.pruefe(not frei["geraet"] and pg.evaluate("document.querySelector('#bsb-svg').scrollLeft") > frei["sl"] + 50 and alle_pos() == vorher and pg.locator("dialog[open]").count() == 0, "Ziehen auf freier Fläche ändert scrollLeft des #bsb-svg, nicht pos", [frei, pg.evaluate("document.querySelector('#bsb-svg').scrollLeft")])
        pg.click('[data-a="bsbZoom"][data-d="0"]'); bis(lambda: "100" in pg.inner_text("#bsb-zoomwert"))
        # Finger: erst nach langem Druck (400 ms); ein kurzes Wischen verschiebt kein Gerät
        # Ereignisse gehen wie im Browser an das Element unter dem Finger – zeichnet ein Abgleich die Blätter neu, ist das alte Element weg
        TOUCH_JS = """async ([x, y, dx, dy, warten]) => { const g = document.elementFromPoint(x, y), w = ms => new Promise(r => setTimeout(r, ms)), ev = (art, ziel, px, py) => (document.elementFromPoint(px, py) || document.body).dispatchEvent(new PointerEvent(art, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 7, isPrimary: true, clientX: px, clientY: py }));
          ev('pointerdown', g, x, y); await w(warten); let schatten = 0; for (let i = 1; i <= 5; i++) { ev('pointermove', g, x + dx * i / 5, y + dy * i / 5); schatten = Math.max(schatten, document.querySelectorAll('#bsb-svg .bsb-schatten').length); await w(20); } ev('pointerup', g, x + dx, y + dy); return schatten; }"""
        m = ort_fest("FSE"); n = pg.evaluate(TOUCH_JS, [m["x"], m["y"], 80, 0, 100])   # das Wischen läuft im Skript bis zum pointerup
        L.pruefe(n == 0 and pos("FSE") is None, "Finger: kurzes Wischen (100 ms) verschiebt kein Gerät", [n, pos("FSE")])
        if pg.locator("dialog[open]").count(): pg.click("dialog[open] [data-zu]")
        m = ort_fest("FSE"); n = pg.evaluate(TOUCH_JS, [m["x"], m["y"], 80, 40, 480]); bis(lambda: pos("FSE") is not None)   # 480 ms: bewusst länger als der lange Druck (400 ms)
        L.pruefe(n == 1 and pos("FSE") == {"blatt": m["bi"], "x": raster(m["o"]["x"] + 80 / m["s"]), "y": raster(m["o"]["y"] + 40 / m["s"])} and pg.locator("dialog[open]").count() == 0, "Finger: nach langem Druck (400 ms) wird das Gerät gezogen", [n, pos("FSE")])
        L.pruefe(pg.evaluate("getComputedStyle(document.querySelector('#bsb-svg')).webkitUserSelect || getComputedStyle(document.querySelector('#bsb-svg')).userSelect") == "none", "langer Druck markiert keinen Text (user-select: none)")
        # feste Leiste: Ziehen verschiebt keine Schaltfläche der Werkzeug- und Zoomleiste (R14: Selektor des echten Editors)
        def ziehen():
            q = ort_fest("FSE"); pg.mouse.move(q["x"], q["y"]); pg.mouse.down(); pg.mouse.move(q["x"] + 45, q["y"], steps=5); pg.mouse.up()
        zw = zustandswechsel(pg, "#bsb-editor .titelzeile .knopfreihe, #bsb-editor .bsbzoom", ziehen)
        L.pruefe(not zw and pos("FSE") is not None, "Ziehen eines Geräts verschiebt keine Schaltfläche der Werkzeug- und Zoomleiste", [zw, pg.locator("#bsb-regel").count()])
        # Lastenheft 16.12.2026 (D5): Ablegen auf der Gerätereihe ändert die Reihenfolge (und das Gerät steht wieder automatisch)
        REIHE_JS = """async () => { const S = await import('./js/speicher.js'), B = await import('./js/blockschaltbild.js'), d = S.hol(location.hash.split('/')[2].split('?')[0]), b = B.posAusFeldern(B.bildUmstellen(d.bild), d);
          return (B.baum(b).kinder.get('BMZ') || []).filter(x => x !== 'NETZ'); }"""
        vor = pg.evaluate(REIHE_JS); m = ort_fest("FSE"); ue = ort("UE", False)
        ziel = [ue["x"], ue["y"] - ue["o"]["h"] * ue["s"] * 0.6]   # knapp über UE, in der Spalte
        pg.mouse.move(m["x"], m["y"]); pg.mouse.down(); pg.mouse.move(m["x"] + 20, m["y"] - 20, steps=3); pg.mouse.move(ziel[0], ziel[1], steps=8); pg.mouse.up()
        bis(lambda: pos("FSE") is None and pg.evaluate(REIHE_JS).index("FSE") < pg.evaluate(REIHE_JS).index("UE"))
        nach = pg.evaluate(REIHE_JS)
        L.pruefe(pos("FSE") is None and nach.index("FSE") == vor.index("UE") and pg.locator("dialog[open]").count() == 0, "D5: Gerät auf der Reihe vor UE abgelegt → Reihenfolge geändert, keine feste Position", [vor, nach])
        pg.reload(); pg.wait_for_selector('#bsb-svg .geraet[data-id="FSE"]')
        L.pruefe(pg.evaluate(REIHE_JS) == nach and pos("FSE") is None, "D5: Reihenfolge nach Neuladen erhalten", pg.evaluate(REIHE_JS))
        # D5: „＋ Geräte“ mit zwei Zeilen (2 × FSD, 1 × Bedienfeld) → drei Geräte
        n0 = len(bild()["knoten"]); pg.click('[data-a="bsbGeraete"]'); pg.wait_for_selector("dialog[open] #bg-tabelle")
        z = pg.locator("dialog[open] .bg-zeile").first; z.locator(".bg-typ").fill("FSD"); z.locator(".bg-anz").fill("2"); z.locator(".bg-name").fill("Schlüsseldepot")
        pg.click('dialog[open] [data-a="bsbGeraeteZeile"]'); z2 = pg.locator("dialog[open] .bg-zeile").nth(1); z2.locator(".bg-name").fill("Bedienfeld Halle")
        ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); bis(lambda: len(bild()["knoten"]) == n0 + 3)
        namen = [k["name"] for k in bild()["knoten"]]
        L.pruefe(len(bild()["knoten"]) == n0 + 3 and "Schlüsseldepot 1" in namen and "Schlüsseldepot 2" in namen and "Bedienfeld Halle" in namen, "D5: „＋ Geräte“ legt aus zwei Zeilen drei Geräte an", namen[-4:])
        # Warnung bei Geräten in Leitungen: der Editor nennt die Konflikte und den Weg zurück
        konf = pg.evaluate("""async () => { const S = await import('./js/speicher.js'), B = await import('./js/blockschaltbild.js'), d = S.hol(location.hash.split('/')[2].split('?')[0]), o = B.blaetter(B.posAusFeldern(B.bildUmstellen(d.bild), d))[0].orte;
          for (const id of Object.keys(o)) for (const z of Object.keys(o)) if (id !== z) { const b = B.posSetzen(d.bild, id, { blatt: 0, x: o[z].x, y: o[z].y }), k = B.blaetter(b)[0].konflikte; if (k.kreuzungen.length + k.schriften.length) return [id, o[z].x, o[z].y]; } return null; }""")
        if konf:
            pg.evaluate("""async ([id, x, y]) => { const S = await import('./js/speicher.js'), B = await import('./js/blockschaltbild.js'), M = await import('./js/bsbeditor.js'), K = await import('./js/kern.js'), did = location.hash.split('/')[2].split('?')[0], d = S.hol(did), b = B.posSetzen(d.bild, id, { blatt: 0, x, y }); S.speichere('dokument', did, { bild: b, bloecke: M.bsbBloecke(b, d) }); K.UI.neuZeichnen(); }""", konf)
            pg.wait_for_selector("#bsb-regel")
            L.pruefe("Pos1" in pg.inner_text("#bsb-regel") and "Automatisch setzen" in pg.inner_text("#bsb-regel") and pg.locator("#bsb-editor .bsbzoom #bsb-konflikt").count() == 1, "Gerät in Leitungen geschoben: Warnung unter der Zeichnung nennt den Weg zurück (Pos1, „Automatisch setzen“), Marke in der Zoomleiste", pg.inner_text("#bsb-regel"))
        else:
            L.pruefe(False, "Aufbau: keine Lage mit Konflikt gefunden")
        # „Alle automatisch“ nach Rückfrage: keine pos mehr auf dem Blatt
        L.pruefe(any(p_["blatt"] == 0 for p_ in alle_pos().values()), "Aufbau: feste Positionen auf Blatt 1", alle_pos())
        pg.click('[data-a="bsbAlleAuto"]'); pg.wait_for_selector("dialog[open]"); L.pruefe("Blatt 1" in pg.inner_text("dialog[open]"), "„Alle automatisch“ fragt nach (mit Blatt)", pg.inner_text("dialog[open]")); ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); bis(lambda: not any(p_["blatt"] == 0 for p_ in alle_pos().values()))
        L.pruefe(not any(p_["blatt"] == 0 for p_ in alle_pos().values()) and pg.locator('[data-a="bsbAlleAuto"][disabled]').count() == (0 if alle_pos() else 1), "„Alle automatisch“: keine pos auf dem Blatt", alle_pos())
        # Fix-Runde 1: Ein Zug ohne pointerup (Fenster verliert den Fokus, Systemdialog) bleibt nicht hängen; der nächste Druck bewegt nur sein Gerät
        a_ = ort_fest("FSE"); b_ = ort("SDA", False); L.pruefe(a_["trifft"] == "FSE" and b_["trifft"] == "SDA" and pos("FSE") is None and pos("SDA") is None, "Aufbau: FSE und SDA sichtbar und automatisch gesetzt", [a_, b_])
        h = pg.evaluate("""async ([a, b]) => { const w = ms => new Promise(r => setTimeout(r, ms)), Z = () => [document.querySelectorAll('#bsb-svg .bsb-schatten').length, document.querySelectorAll('#bsb-svg .wird-gezogen').length];
          const ev = (art, x, y, knoepfe = 1) => (document.elementFromPoint(x, y) || document.body).dispatchEvent(new PointerEvent(art, { bubbles: true, cancelable: true, pointerType: 'mouse', pointerId: 1, isPrimary: true, button: art === 'pointermove' ? -1 : 0, buttons: knoepfe, clientX: x, clientY: y }));
          ev('pointerdown', a.x, a.y); ev('pointermove', a.x + 40, a.y + 20); const vor = Z(); await w(30);
          window.dispatchEvent(new Event('blur')); await w(30); const nach = Z();
          ev('pointerdown', b.x, b.y); ev('pointermove', b.x + 40, b.y); ev('pointermove', b.x + 60, b.y); ev('pointerup', b.x + 60, b.y, 0); return { vor, nach }; }""", [a_, b_])
        bis(lambda: pos("SDA") is not None)
        L.pruefe(h["vor"] == [1, 1] and h["nach"] == [0, 0], "Fenster verliert den Fokus mitten im Ziehen: kein Schatten, kein gezogenes Gerät mehr", h)
        L.pruefe(pos("SDA") is not None and pos("FSE") is None, "neuer Druck nach dem abgebrochenen Zug bewegt nur das neue Gerät", [pos("FSE"), pos("SDA")])
        # Fix-Runde 2: Zeichnet ein Abgleich die Blätter mitten im Zug neu, läuft der Zug am neuen Gerät weiter (Zweig isConnected in bsbeditor.js)
        m = ort_fest("FSE"); z0 = pos("FSE")
        h = pg.evaluate("""async ([m, dx, dy]) => { const w = ms => new Promise(r => setTimeout(r, ms)), K = await import('./js/kern.js'), Z = () => [document.querySelectorAll('#bsb-svg .bsb-schatten').length, document.querySelectorAll('#bsb-svg .wird-gezogen').length];
          const ev = (art, x, y, knoepfe = 1) => (document.elementFromPoint(x, y) || document.body).dispatchEvent(new PointerEvent(art, { bubbles: true, cancelable: true, pointerType: 'mouse', pointerId: 1, isPrimary: true, button: art === 'pointermove' ? -1 : 0, buttons: knoepfe, clientX: x, clientY: y }));
          const alt = document.elementFromPoint(m.x, m.y).closest('.geraet'); ev('pointerdown', m.x, m.y); ev('pointermove', m.x + 20, m.y + 10); const vor = Z();
          K.UI.neuZeichnen(); for (let i = 0; i < 200 && alt.isConnected; i++) await w(10);   // bis das alte Gerät aus dem Dokument ist
          const neu = !alt.isConnected; ev('pointermove', m.x + dx / 2, m.y + dy / 2); ev('pointermove', m.x + dx, m.y + dy); const mitten = Z(); ev('pointerup', m.x + dx, m.y + dy, 0); return { vor, neu, mitten }; }""", [m, 80, 40])
        bis(lambda: pos("FSE") is not None); bis(lambda: pg.evaluate("[document.querySelectorAll('#bsb-svg .bsb-schatten').length, document.querySelectorAll('#bsb-svg .wird-gezogen').length]") == [0, 0])
        L.pruefe(h["vor"] == [1, 1] and h["neu"] and h["mitten"] == [1, 1], "Neuzeichnen mitten im Zug: der Zug läuft am neuen Gerät weiter", h)
        L.pruefe(pos("FSE") == {"blatt": m["bi"], "x": raster(m["o"]["x"] + 80 / m["s"]), "y": raster(m["o"]["y"] + 40 / m["s"])}, "Neuzeichnen mitten im Zug: das Gerät liegt an der Zielposition", [z0, pos("FSE")])
        L.pruefe(pg.evaluate("[document.querySelectorAll('#bsb-svg .bsb-schatten').length, document.querySelectorAll('#bsb-svg .wird-gezogen').length]") == [0, 0], "Neuzeichnen mitten im Zug: kein Schatten und kein gezogenes Gerät bleibt zurück")
        # G1/G2
        pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.click('#dk-bsb [data-art="netzwerk"]')
        warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#bsb-svg svg"); nid = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
        bn = hol(pg, nid)["bild"]; L.pruefe(pg.locator("dialog[open]").count() == 0 and len([k for k in bn["knoten"] if k["rolle"] == "zentrale"]) == 1, "Netzwerk: ohne Textdialog, Startbild nur mit der erfassten Zentrale")
        pg.click('[data-a="bsbZentrale"]'); pg.fill("dialog[open] #bzn-name", "BMZ Haus B"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        pg.click('[data-a="bsbZentrale"]'); pg.fill("dialog[open] #bzn-name", "BMZ Haus C"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        z3 = [k for k in hol(pg, nid)["bild"]["knoten"] if k["rolle"] == "zentrale"]
        pg.click('[data-a="bsbKabel"]'); pg.select_option("dialog[open] #bn2-von", z3[1]["id"]); pg.select_option("dialog[open] #bn2-nach", z3[2]["id"]); pg.evaluate("async ([s, w]) => { const K = await import('./js/kern.js'); K.feldSetzen(document.querySelector(s), w); }", ["dialog[open] #bn2-kabel", "Cat. 7"]); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        bn = hol(pg, nid)["bild"]; L.pruefe(len(z3) == 3 and len([k for k in bn["kanten"] if {k["von"], k["nach"]} == {z3[1]["id"], z3[2]["id"]}]) == 1 and pg.locator("#bsb-svg .zentrale").count() >= 3, "Netzwerk im Editor erweitert: dritte Zentrale und Kabel")
        speichere(pg, "pruefung", pid, {"el_geraeteliste_gfat": {"id": "gfat", "kat": "fwp", "unterart": "FAT", "bez": "FAT", "anz": "1"}, "el_geraeteliste_gfbf": {"id": "gfbf", "kat": "fwp", "unterart": "FBF", "bez": "FBF", "anz": "1"}})
        pg.goto(U.host + "/#/ibn/%s/dokumentation" % pid); pg.click('#dk-bsb [data-art="bedienteile"]')
        warte(pg, "location.hash.startsWith('#/dokument/') && !location.hash.includes('%s')" % nid); pg.wait_for_selector("#bsb-svg svg"); bid = pg.evaluate("location.hash.split('/')[2].split('?')[0]")
        bb = hol(pg, bid)["bild"]; L.pruefe(pg.locator("dialog[open]").count() == 0 and {"FAT", "FBF"} <= {k["id"] for k in bb["knoten"]}, "Bedienteile: ohne Textdialog, Startbild mit den erfassten FAT und FBF am BUS")
        pg.click('[data-a="bsbGeraet"]'); pg.fill("dialog[open] #bz-name", "ABF 1. OG"); pg.select_option("dialog[open] #bz-symbol", "ABF"); pg.select_option("dialog[open] #bz-an", "FBF"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        bb = hol(pg, bid)["bild"]; L.pruefe(any(k["name"] == "ABF 1. OG" for k in bb["knoten"]) and any(k["von"] == "FBF" or k["nach"] == "FBF" for k in bb["kanten"] if k.get("art") == "zusatz"), "Bedienteile im Editor erweitert: weiteres Bedienteil hinter dem FBF")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
