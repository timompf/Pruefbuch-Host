"""Browsertest 8 (Version 1.4): interne Aufträge, Folgeschritte im selben Auftrag, Abnahme, Reiter der
Auftragsseite, EP-Positionen, Vorgänge im Auftrag, Umwandeln, Revision von Einsatz und Prüfung, Pläne als PDF, Mail mit Versandnachweis,
Datenumfang des Geräts, Kennung nachladen, Bereinigen, Rechte je Hersteller, Zugangs-QR, Live-Scan mit künstlicher Kamera, Handy-Raster.
Aufruf: python tests/browser_v14.py http://localhost:8099   (Server mit leerem Datenordner)"""
import sys, os, re, time, json, socket, socketserver, threading, tempfile, urllib.request
from playwright.sync_api import sync_playwright, expect
from vorgang_hilfe import frei, vorgang_id, abschnitt, unterschrift_spaeter
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8099"
fehler, POST = [], []


class Smtp(socketserver.StreamRequestHandler):
    def handle(self):
        w = lambda t: (self.wfile.write((t + "\r\n").encode()), self.wfile.flush())
        w("220 test"); von, an = "", []
        while True:
            z = self.rfile.readline()
            if not z: return
            b = z.decode("utf-8", "replace").strip(); u = b.upper()
            if u.startswith("EHLO") or u.startswith("HELO"): w("250 test")
            elif u.startswith("MAIL FROM"): von = b[10:]; w("250 ok")
            elif u.startswith("RCPT TO"): an.append(b[8:].strip("<> ")); w("250 ok")
            elif u == "DATA":
                w("354 los"); daten = b""
                while True:
                    z = self.rfile.readline()
                    if z in (b".\r\n", b".\n", b""): break
                    daten += z
                POST.append((von, an, daten)); von, an = "", []; w("250 ok")
            elif u == "QUIT": w("221 bye"); return
            else: w("250 ok")


with socket.socket() as s_: s_.bind(("127.0.0.1", 0)); SMTP_PORT = s_.getsockname()[1]
srv = socketserver.ThreadingTCPServer(("127.0.0.1", SMTP_PORT), Smtp); threading.Thread(target=srv.serve_forever, daemon=True).start()
TMP = tempfile.mkdtemp()
PDF = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 200 200]/Parent 2 0 R>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF"
for n, b in (("Grundriss EG.pdf", PDF), ("Laufkarten.pdf", PDF), ("Grundriss EG Index B.pdf", PDF), ("kein.pdf", b"das ist kein PDF")):
    open(os.path.join(TMP, n), "wb").write(b)
KENN1, KENN2 = "ABCDEFGH234567AB", "BBBBBBBB22222222"



def vid(pg):
    """Kennung des geöffneten Vorgangs (1.9.0: Vorgänge mit Auftrag öffnen als Phasenreiter #/auftrag/<au>/phase-<id>/…)."""
    h = pg.evaluate("location.hash")
    return h.split("phase-")[1].split("/")[0] if "/phase-" in h else h.split("/")[-1]

def ok(pg): pg.locator("dialog[open] button[value=ok]").last.click()
def toast(pg, text, t=8000): expect(pg.locator(".toast", has_text=text).last).to_be_visible(timeout=t)
def warte(bed, was, sek=20):
    for _ in range(sek * 10):
        if bed(): return
        time.sleep(0.1)
    raise AssertionError(was)
def js(pg, code, arg=None): return pg.evaluate(code, arg)
def stand(pg, code, arg, soll, was, sek=20):
    """20.12.2026: wartet, bis js(code) == soll (Abgleich/Neuzeichnen unter Last langsamer als die feste Pause davor) – sonst Fehler mit dem letzten Stand"""
    for _ in range(sek * 10):
        st = js(pg, code, arg)
        if st == soll: return
        time.sleep(0.1)
    raise AssertionError(f"{was}: {st}")
def sign(pg, name=None):
    d = pg.locator("dialog[open]").last
    if name: d.locator("#f-name").fill(name)
    bb = d.locator("#sigc").bounding_box()
    pg.mouse.move(bb["x"] + 30, bb["y"] + 30); pg.mouse.down(); pg.mouse.move(bb["x"] + 150, bb["y"] + 90, steps=4); pg.mouse.move(bb["x"] + 250, bb["y"] + 40, steps=4); pg.mouse.up()
    ok(pg); pg.wait_for_timeout(250)
def breite_ok(pg, wo):
    w = js(pg, "() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll('.kopf > *, .knopfreihe > *, .titelzeile')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className + ':' + e.textContent.slice(0, 20))]")
    assert w[0] <= w[1] + 1 and not w[2], f"ragt über den Bildschirm ({wo}): {w}"


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 1500, "height": 950})
    pg.on("pageerror", lambda e: fehler.append(f"pageerror: {e}"))
    pg.on("console", lambda m: fehler.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.goto(URL); pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    js(pg, """async ([k1, k2]) => { const S = await import('./js/speicher.js');
      S.speichere('kunde', 'k1', { name: 'Zeta GmbH', nr: '600', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' });
      S.speichere('objekt', 'o1', { kunde: 'k1', name: 'Lager', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', kontakte: [{ name: 'Herr Meier', email: 'meier@zeta.example', haupt: true }] });
      S.speichere('anlage', 'a1', { objekt: 'o1', kunde: 'k1', typ: 'BMA', bez: 'BMA Lager', anr: 'A-1', vertrag: 'Basis', hersteller: 'Hekatron', modell: 'Integral IP', techniker: 'Anna Admin', qr: k1, soll: [true, true, true, true], gruppen: [{ id: 'g1', mg: 1, typ: 'auto', art: 'ORM', melder: [{ nr: 1 }] }], steuer: [], netz: [], seiten: {} });
      S.speichere('anlage', 'a2', { objekt: 'o1', kunde: 'k1', typ: 'BMA', bez: 'BMA Halle', anr: 'A-2', vertrag: 'Basis', hersteller: 'Esser', techniker: 'Tom Tech', qr: k2, soll: [true, true, true, true], gruppen: [], steuer: [], netz: [], seiten: {} });
      await S.abgleich(); }""", [KENN1, KENN2])
    pg.wait_for_timeout(600)

    # ------------------------------------------------ Einsatz ohne Auftrag → interner Auftrag IA + JJ + KW + nnnn
    pg.goto(URL + "/#/anlage/a1/einsaetze"); pg.click("#an-vorgang > summary"); pg.click('#an-vorgang [data-art="instandsetzung"]')
    d = pg.locator("dialog[open]"); expect(d.locator("#f-art option")).to_have_count(7)      # sechs Einsatzarten (29.12.2026: mit Aufschaltung) + „bitte wählen“ (16.12.2026: Errichtung entfällt; Teil F, 19.12.2026: SV-Begleitung ist in der Sachverständigenabnahme aufgegangen)
    d.locator("#f-art").select_option("instandsetzung"); d.locator("#f-titel").fill("Neubau Halle 2"); ok(pg)
    expect(pg.locator(".phasenkopf")).to_be_visible(); expect(pg.locator("#haupt h1, .phasenkopf h2", has_text="Instandsetzung").first).to_be_visible()   # 1.9.0: Phasenreiter; seit 20.12.2026 steht der Name im internen Auftrag mit einem Vorgang nur im Seitentitel
    e1 = vid(pg)
    au = js(pg, "async id => { const S = await import('./js/speicher.js'); const e = S.hol(id); return S.hol(e.auftrag); }", e1)
    jj, kw = time.strftime("%G")[2:], time.strftime("%V")
    assert au["intern"] and re.fullmatch(rf"IA{jj}{kw}\d{{4}}", au["nummer"]) and 1001 <= int(au["nummer"][6:]) <= 9999, au
    expect(pg.locator(".esauftrag")).to_contain_text(au["nummer"] + " (intern)")
    # Folgeschritt im selben Auftrag (nicht als neuer Auftrag)
    pg.locator("#ph-folge summary").click(); pg.locator('#ph-folge [data-a="phFolge"][data-art="unterweisung"]').click()   # 16.12.2026 (1.0b): „＋ Phase“ im Phasenkopf
    d = pg.locator("dialog[open]"); expect(d.locator("h2")).to_have_text("Folgeschritt anlegen"); expect(d.locator("#es-aufest")).to_contain_text(au["nummer"]); ok(pg)
    expect(pg.locator(".phasenkopf")).to_be_visible(); expect(pg.locator("#haupt h1, .phasenkopf h2", has_text="Unterweisung").first).to_be_visible(); e2 = vid(pg)
    r = js(pg, "async ([a, b]) => { const S = await import('./js/speicher.js'); return [S.hol(a).auftrag === S.hol(b).auftrag, S.hol(b).folgeVon === a, S.liste('auftrag').length]; }", [e1, e2])
    assert r == [True, True, 1], f"Folgeschritt hängt nicht am selben Auftrag: {r}"
    expect(pg.locator("h2", has_text="Teilnehmer")).to_be_visible()   # 1.9.0: Unterweisung mit Teilnehmern
    assert pg.locator("text=Einweisung / Unterweisung").count() == 0
    # Auftragsseite: Reiter
    pg.goto(URL + "/#/auftraege"); expect(pg.locator("#vgtab a")).to_have_count(8)              # 29.12.2026: dazu „Aufschaltung“; 21.12.2026: dazu „Änderungsvorschläge“; 16.12.2026: ohne „Errichtung“; seit 1.5.3: Vorgänge mit sechs Unterreitern, seit 1.6.0 dazu „Klärungsliste“ (ab Projektleiter)
    expect(pg.locator("p.leer", has_text="Keine Aufträge")).to_be_visible()                      # interne stehen nicht bei den Aufträgen
    pg.locator('[data-c="auFilter"]').select_option("intern"); expect(pg.locator("tr", has_text=au["nummer"])).to_be_visible()
    pg.locator('#vgtab [data-t="instandsetzung"]').click(); expect(pg.locator("tr", has_text="Neubau Halle 2")).to_be_visible(); expect(pg.locator("table.liste").first.locator("tbody tr")).to_have_count(1)
    pg.locator('#vgtab [data-t="uebergabe"]').click(); expect(pg.locator("table.liste").first.locator("tbody tr")).to_have_count(1)    # Unterweisung aus dem Folgeschritt
    # ------------------------------------------------ Auftrag mit EP-Positionen und Vorgängen
    pg.locator('#vgtab [data-t="auftraege"]').click(); pg.locator('[data-c="auFilter"]').select_option("offen")
    pg.click("text=＋ Auftrag"); d = pg.locator("dialog[open]")
    d.locator('.suchwahl[data-art="anlage"] [data-a="swWahl"]').click(); pg.locator("#sw-suche").fill("zeta bma lager a-1"); pg.locator(".sw-treffer").first.click(); time.sleep(0.3)      # seit 1.5.4: Anlage über das Suchfenster
    d.locator("#f-nummer").fill("2026-0815"); d.locator("#f-titel").fill("Erweiterung Lager")
    for i, (anz, art, ep) in enumerate((("4", "Rauchmelder", ""), ("1", "Sirene", "ep"), ("2", "Handfeuermelder", "ok"))):
        d.locator("#au-posneu").click(); z = d.locator("#au-pos tr").nth(i)
        z.locator('[data-f="anz"]').fill(anz); z.locator('[data-f="artikel"]').fill(art); z.locator('[data-f="ep"]').select_option(ep)
    ok(pg); pg.wait_for_timeout(400)
    zeile = pg.locator("tr", has_text="2026-0815"); expect(zeile).to_contain_text("geplant"); zeile.locator(".za-mehr summary").click()      # 29.12.2026: Positionen stehen unter „Material“, Bearbeiten unter „⋯“
    zeile.locator('[data-a="auftragBearb"]').click(); d = pg.locator("dialog[open]")
    expect(d.locator("#auvg")).to_contain_text("Noch keine Vorgänge"); expect(d.locator('#au-pos tr').nth(1).locator('[data-f="ep"]')).to_have_value("ep")
    d.locator('[data-auvgneu="abnahme"]').click()
    d = pg.locator("dialog[open]"); expect(d.locator("#es-aufest")).to_contain_text("2026-0815"); expect(d.locator("#f-art")).to_have_value("abnahme"); ok(pg)
    expect(pg.locator(".phasenkopf")).to_be_visible(); expect(pg.locator("#haupt h1, .phasenkopf h2", has_text="Abnahme").first).to_be_visible(); e3 = vid(pg)
    assert js(pg, "async id => { const S = await import('./js/speicher.js'); return S.hol(S.hol(id).auftrag).nummer; }", e3) == "2026-0815"
    # Abnahme verlangt Sachverständigen und Datum
    pg.locator('[data-a="esSign"][data-r="techniker"]').click(); sign(pg)
    pg.locator('[data-a="esAbschluss"]').click(); expect(pg.locator("#es-fehlt")).to_contain_text("Sachverständiger")      # gewollte Änderung 19.12.2026: Liste am Knopf statt Toast
    pg.fill("#es-svName", "Dr. Prüf, TÜV"); pg.locator("#es-svName").dispatch_event("change"); pg.fill("#es-svDatum", time.strftime("%Y-%m-%d")); pg.locator("#es-svDatum").dispatch_event("change")
    pg.select_option("#es-svErgebnis", "ohne Mängel"); pg.wait_for_timeout(200)
    pg.locator('[data-a="esAbschluss"]').click(); ok(pg); toast(pg, "Einsatz abgeschlossen")
    pg.goto(URL + "/#/auftraege"); pg.locator("tr", has_text="2026-0815").locator(".za-mehr summary").click(); pg.locator("tr", has_text="2026-0815").locator('[data-a="auftragBearb"]').click()
    expect(pg.locator("dialog[open] #auvg li")).to_have_count(1); expect(pg.locator("dialog[open] #auvg")).to_contain_text("fertig"); pg.locator("dialog[open] [data-zu]").first.click()
    # Übergabe verweist auf die Abnahme
    pg.goto(URL + "/#/anlage/a1/einsaetze"); pg.click("#an-vorgang > summary"); pg.click('#an-vorgang [data-art="instandsetzung"]'); d = pg.locator("dialog[open]")
    d.locator("#f-art").select_option("uebergabe"); d.locator("#f-titel").fill("Übergabe Lager"); d.locator("#es-auftrag").select_option(label="2026-0815 · Erweiterung Lager"); ok(pg)
    expect(pg.locator("#esabn")).to_contain_text("Dr. Prüf, TÜV"); expect(pg.locator("label", has_text="Unterweisung des Betreibers")).to_have_count(0)   # eigene Checkliste aus den Vorgaben
    # internen Auftrag umwandeln
    pg.goto(URL + "/#/einsatz/" + e1); pg.locator('[data-a="auUmwandeln"]').click(); d = pg.locator("dialog[open]"); d.locator("#um-nummer").fill("IA26490001"); ok(pg)
    expect(d.locator(".fehler")).to_contain_text("echte Auftragsnummer"); d.locator("#um-nummer").fill("2026-0900"); ok(pg); toast(pg, "umgewandelt")
    expect(pg.locator(".esauftrag")).to_contain_text("2026-0900"); expect(pg.locator(".esauftrag")).not_to_contain_text("intern")
    pg.goto(URL + "/#/auftraege"); expect(pg.locator("tr", has_text="2026-0900")).to_be_visible()

    # ------------------------------------------------ Revision eines Einsatzes
    pg.goto(URL + "/#/anlage/a1/einsaetze"); pg.click("#an-vorgang > summary"); pg.click('#an-vorgang [data-art="instandsetzung"]'); d = pg.locator("dialog[open]")
    d.locator("#f-titel").fill("Störung MG 1"); ok(pg); e4 = vid(pg)
    pg.fill("#es-arbeiten", "Melder getauscht"); pg.locator("#es-arbeiten").dispatch_event("change")
    pg.locator('[data-a="esSign"][data-r="techniker"]').click(); sign(pg)
    pg.locator('[data-a="esAbschluss"]').click(); ok(pg); toast(pg, "Einsatz abgeschlossen"); pg.wait_for_timeout(1800)
    expect(pg.frame_locator("iframe.protokoll").locator("body")).to_contain_text("Melder getauscht")
    pg.locator('[data-a="revStart"]').click(); d = pg.locator("dialog[open]"); expect(d).to_contain_text("R02"); d.locator("#rv-grund").select_option("Korrektur eines Eingabefehlers"); d.locator("#rv-bem").fill("Tippfehler"); ok(pg)
    expect(pg.locator("#revbar")).to_contain_text("Revision R02"); expect(pg.locator("#revbar")).to_contain_text("Korrektur eines Eingabefehlers")
    expect(pg.locator('[data-a="scWeg"]')).to_have_count(0)                                       # in Revision nicht löschbar
    expect(pg.locator(".sig img")).to_have_count(0)                                               # alte Unterschrift zählt nicht
    pg.fill("#es-arbeiten", "Melder und Sockel getauscht"); pg.locator("#es-arbeiten").dispatch_event("change")
    pg.locator('[data-a="esAbschluss"]').click(); expect(pg.locator("#es-fehlt")).to_contain_text("neue Unterschrift des Technikers")
    pg.locator('[data-a="revAlt"]').first.click(); expect(pg.locator("dialog.vorschau h2")).to_contain_text("R01"); expect(pg.frame_locator("dialog.vorschau iframe").locator("body")).to_contain_text("Melder getauscht"); pg.locator("dialog.vorschau button[value=zu]").click()
    pg.locator('[data-a="esSign"][data-r="techniker"]').click(); sign(pg)
    pg.locator('[data-a="esAbschluss"]').click(); ok(pg); toast(pg, "Einsatz abgeschlossen"); pg.wait_for_timeout(1800)
    fr = pg.frame_locator("iframe.protokoll").locator("body"); expect(fr).to_contain_text("Melder und Sockel getauscht"); expect(fr).to_contain_text("R02 vom"); expect(fr).to_contain_text("Korrektur eines Eingabefehlers")
    expect(pg.locator(".revinfo")).to_contain_text("R02"); expect(pg.locator('.revinfo [data-a="revAlt"]')).to_have_text("R01 ansehen")
    stand(pg, "async id => { const S = await import('./js/speicher.js'); const e = S.hol(id); return [e.status, e.rev ?? null, e.rev_nr, (e.rev_alt || []).length, S.S.offen]; }", e4, ["abgeschlossen", None, 2, 1, 0], "Stand nach Revision")
    pg.goto(URL + "/#/anlage/a1/einsaetze"); expect(pg.locator("tr", has_text="Störung MG 1").locator(".marke.blau")).to_have_text("R02")
    # zweite Revision verwerfen
    pg.goto(URL + "/#/einsatz/" + e4); pg.locator('[data-a="revStart"]').click(); ok(pg); expect(pg.locator("#revbar")).to_contain_text("R03")
    pg.fill("#es-arbeiten", "soll nicht bleiben"); pg.locator("#es-arbeiten").dispatch_event("change")
    pg.locator('[data-a="revVerwerfen"]').click(); ok(pg); toast(pg, "verworfen"); pg.wait_for_timeout(1800)
    stand(pg, "async id => { const S = await import('./js/speicher.js'); const e = S.hol(id); return [e.status, e.rev ?? null, e.rev_nr, e.arbeiten]; }", e4, ["abgeschlossen", None, 2, "Melder und Sockel getauscht"], "nach Verwerfen")

    # ------------------------------------------------ Revision einer Prüfung (Wartung)
    pg.goto(URL + "/#/anlage/a1"); pg.click("#an-vorgang > summary"); pg.click('#an-vorgang [data-art="Wartung"]'); ok(pg); pid = vorgang_id(pg)
    pg.goto(URL + f"/#/pruefung/{pid}/abschluss"); pg.select_option("#ab-zustand", "Voll funktionsfähig"); pg.wait_for_timeout(300)
    pg.locator('[data-a="prAbschliessen"]').click(); ok(pg); toast(pg, "Prüfung abgeschlossen"); unterschrift_spaeter(pg); pg.wait_for_timeout(1800)
    expect(pg.locator('[data-a="revStart"]')).to_be_visible(); pg.locator('[data-a="revStart"]').click(); d = pg.locator("dialog[open]"); d.locator("#rv-grund").select_option("Nachprüfung"); ok(pg)
    expect(pg.locator("#revbar")).to_contain_text("Revision R02"); expect(pg.locator('[data-a="prAbbrechen"]')).to_have_count(0)
    pg.goto(URL + "/#/"); expect(pg.locator("table.k-ue .q.ok").first).to_be_visible()                      # zählt weiter als durchgeführt
    pg.goto(URL + f"/#/pruefung/{pid}/abschluss"); pg.fill("#ab-notiz", "MG 1 nachgeprüft"); pg.locator("#ab-notiz").dispatch_event("change")
    pg.locator('[data-a="prAbschliessen"]').click(); toast(pg, "neue Unterschrift")
    pg.locator('[data-a="prSign"][data-r="techniker"]').click(); sign(pg)
    pg.locator('[data-a="prAbschliessen"]').click(); ok(pg); toast(pg, "Prüfung abgeschlossen"); unterschrift_spaeter(pg); pg.wait_for_timeout(1800)
    fr = pg.frame_locator("iframe.protokoll").locator("body"); expect(fr).to_contain_text("MG 1 nachgeprüft"); expect(fr).to_contain_text("R02 vom"); expect(fr).to_contain_text("Nachprüfung")
    stand(pg, "async id => { const S = await import('./js/speicher.js'); const e = S.hol(id); return [e.status, e.rev ?? null, e.rev_nr, (e.rev_log || [{}])[0].grund, S.S.offen]; }", pid, ["abgeschlossen", None, 2, "Nachprüfung", 0], "Prüfung nach Revision")
    pg.goto(URL + "/#/anlage/a1/pruefungen"); expect(pg.locator("#ainhalt tbody tr").first.locator(".marke.blau")).to_have_text("R02")

    # ------------------------------------------------ Pläne als PDF
    # 31.12.2026 (gewollte Änderung): Hochgeladenes der Anlage steht unter „Anhänge“ statt unter „Dokumente“ › Pläne und Dateien
    zeile = lambda n: pg.locator("#ah-liste .ah-zeile", has_text=n)
    def aktion(n, a): zeile(n).locator("summary").click(); zeile(n).locator('.mehr-liste [data-a="%s"]' % a).click()
    def anhang(*n): pg.click('[data-a="ahNeu"]'); pg.wait_for_selector("dialog[open] #ah-wahl", state="attached"); pg.set_input_files("dialog[open] #ah-wahl", [os.path.join(TMP, x) for x in n]); return pg.locator("dialog[open]")
    pg.goto(URL + "/#/anlage/a1/anhaenge"); PLZ = pg.locator('#ah-liste [data-g="plaene"] .ah-zeile'); expect(pg.locator("#ah-liste")).to_contain_text("Wartungsprotokoll"); expect(PLZ).to_have_count(0)
    d = anhang("kein.pdf"); d.locator('[data-ah="art"]').select_option("Plan"); ok(pg); expect(d.locator(".fehler")).to_contain_text("keine lesbare PDF-Datei"); d.locator("footer [data-zu]").click()
    # Der zweite Plan braucht länger als die 1,5 s bis zum ersten Neuzeichnen: Er muss trotzdem von selbst in der Liste erscheinen (31.12.2026)
    pg.evaluate("() => { const f = window.fetch; window.fetch = async (u, o) => { if (o?.method === 'POST' && String(u).includes('name=Laufkarten')) await new Promise(z => setTimeout(z, 3000)); return f(u, o); }; }")
    d = anhang("Grundriss EG.pdf", "Laufkarten.pdf"); expect(d.locator(".ah-datei")).to_have_count(2); d.locator('[data-ah="ausw"][aria-checked="true"]').first.click()
    expect(d.locator('[data-ah="art"]').nth(1)).to_have_value("Feuerwehrlaufkarten"); d.locator(".ah-genau summary").first.click(); d.locator('.ah-genau [data-k="rev"]').first.fill("Index A"); ok(pg)
    expect(zeile("Laufkarten")).not_to_contain_text("wartet", timeout=20000); expect(zeile("Grundriss EG")).to_contain_text("Index A"); expect(PLZ).to_have_count(2)
    with pg.expect_file_chooser() as fc: aktion("Grundriss EG", "ahFassung")
    fc.value.set_files([os.path.join(TMP, "Grundriss EG Index B.pdf")]); d = pg.locator("dialog[open]"); d.locator('[data-k="rev"]').fill("Index B"); ok(pg)
    expect(zeile("Grundriss EG Index B")).not_to_contain_text("wartet", timeout=20000); expect(PLZ).to_have_count(2)
    pg.click('[data-a="ahFilterDlg"]'); pg.check('dialog[open] [data-ahf="alte"]'); ok(pg); expect(PLZ).to_have_count(3); expect(pg.locator('#ah-liste [data-g="plaene"] .ah-zeile.alt')).to_contain_text("ersetzt"); pg.click('[data-a="ahZurueck"]')

    # ------------------------------------------------ Mail: Einstellungen, Versand, Versandnachweis
    aktion("Laufkarten", "ahMail")
    expect(pg.locator("dialog[open] h2", has_text="E-Mail einrichten")).to_be_visible(); ok(pg)
    expect(pg.locator("h2", has_text="E-Mail")).to_be_visible()
    for k, v in {"absender": "anna@firma.example", "absender_name": "Anna Admin", "server": "127.0.0.1", "port": str(SMTP_PORT), "passwort": "geheim", "signatur": "Gruß Anna"}.items(): pg.fill("#ml-" + k, v)
    pg.select_option("#ml-sicherheit", "keine"); pg.click("#mlf button.primaer"); toast(pg, "gespeichert"); pg.wait_for_timeout(500)
    expect(pg.locator("#ml-passwort")).to_have_value(""); expect(pg.locator("label", has_text="Passwort (gespeichert")).to_be_visible()
    pg.click('[data-a="mlTest"]'); toast(pg, "Testmail gesendet"); assert len(POST) == 1
    pg.goto(URL + "/#/anlage/a1/anhaenge"); aktion("Laufkarten", "ahMail")
    d = pg.locator("dialog[open]"); expect(d.locator("#ma-an")).to_have_value("meier@zeta.example"); expect(d.locator("#ma-text")).to_have_value(re.compile("Gruß Anna")); expect(d).to_contain_text("Laufkarten.pdf"); ok(pg); warte(lambda: len(POST) == 2, "Mail mit Plan kam nicht an"); expect(pg.locator("dialog[open]")).to_have_count(0)
    assert POST[1][1] == ["meier@zeta.example"] and b"Laufkarten.pdf" in POST[1][2], POST[1][1]
    pg.wait_for_timeout(600); expect(zeile("Laufkarten")).to_contain_text("an meier@zeta.example")
    expect(pg.locator("#mlversand tbody tr")).to_have_count(1)
    # Protokoll als PDF (Umwandlung am Server)
    pg.goto(URL + "/#/einsatz/" + e4); pg.locator('[data-a="mailProtokoll"]').click(); d = pg.locator("dialog[open]")
    # 20.12.2026: erst entscheiden, wenn Dialog oder Hinweis da ist – der Dialog kommt erst nach der Antwort des Servers (mail/vorschlag); nach fester Pause von 1,5 s fehlte er unter Last
    expect(pg.locator("dialog[open] #ma-an, .toast:has-text('Browser')").first).to_be_visible(timeout=20000)
    if d.locator("#ma-an").count():
        expect(d).to_contain_text("R02.pdf"); ok(pg); warte(lambda: len(POST) == 3, "Mail mit Protokoll (PDF) kam nicht an", 60); assert b"application/pdf" in POST[-1][2]; expect(pg.locator("dialog[open]")).to_have_count(0, timeout=15000)
    else: toast(pg, "Browser")

    # ------------------------------------------------ Rechte je Hersteller, Zugangs-QR
    tok = js(pg, "async () => (await import('./js/speicher.js')).S.token")
    def api(pfad, daten=None, methode=None):
        r = urllib.request.Request(URL + pfad, data=json.dumps(daten).encode() if daten is not None else None, method=methode, headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json"})
        return json.loads(urllib.request.urlopen(r).read())
    api("/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"})
    pg.goto(URL + "/#/einstellungen/benutzer"); pg.locator("tr", has_text="Tom Tech").locator('[data-a="bnRechte"]').click(); d = pg.locator("dialog[open]")
    expect(d.locator("[data-rct]")).to_have_count(4); expect(d.locator("[data-rcw]")).to_have_count(10); d.locator("#rc-alle").uncheck(); d.locator('[data-rcw="abnahme"]').select_option("")   # Teil F (19.12.2026, gewollt): die Tätigkeit „Errichtung / Montage“ entfällt
    d.locator("#rc-herneu").click(); z = d.locator("#rc-her tbody tr").first; z.locator('[data-hr="h"]').fill("Hekatron"); z.locator('[data-hr="m"]').fill("Integral IP"); z.locator('[data-hr="t"][value="inspektion"]').check(); ok(pg); toast(pg, "Rechte gespeichert")
    rc = [u for u in api("/api/benutzer")["liste"] if u["login"] == "tom"][0]["rechte"]
    assert rc["taetigV"] == 4 and "abnahme" not in rc["taetig"] and rc["taetigHer"] == {"Hekatron|Integral IP": ["inspektion"]}, rc
    expect(pg.locator("tr", has_text="Tom Tech")).to_contain_text("eigene Tätigkeiten für Hekatron Integral IP")
    pg.goto(URL + "/#/einstellungen/geraete/kopplung"); pg.locator('[data-a="bnZugang"]').click();   # 22.12.2026 (gewollt): Kopplungscode unter „Kopplung“
    pg.locator("dialog[open] #kp-los").click(); expect(pg.locator("dialog[open] #kp-code")).to_be_visible()   # seit 1.5: Einmal-Code je Konto (ausführlich: browser_kopplung.py)
    if pg.locator("dialog[open] .zugangqr").count():      # Adresse im Netz vorhanden: QR-Code mit dieser Adresse, nie mit 127.0.0.1 (für andere Geräte nutzlos)
        expect(pg.locator("dialog[open] .zugangqr svg").first).to_be_visible(); assert "127.0.0.1" not in pg.locator("dialog[open] .zugangqr").inner_text()
    ok(pg)

    # ------------------------------------------------ Datenumfang, Kennung nachladen, Bereinigen
    pg.goto(URL + "/#/einstellungen/abgleich/daten"); pg.select_option("#gt-umfang", "zugewiesen"); toast(pg, "nur deine Anlagen"); pg.wait_for_timeout(800)
    stand(pg, "async () => { const S = await import('./js/speicher.js'); return [!!S.hol('a1'), !!S.hol('a2')]; }", None, [True, False], "Datenumfang")
    pg.goto(URL + "/#/"); pg.locator('[data-a="qrScannen"]').click(); d = pg.locator("dialog[open]"); d.locator("#sc-hand").fill("anlagenschildalt://a/" + KENN2); ok(pg)
    expect(pg.locator("h1", has_text="BMA Halle")).to_be_visible(); toast(pg, "nachgeladen")
    pg.goto(URL + "/#/qr/ZZZZZZZZ22222222"); expect(pg.locator("#haupt")).to_contain_text("unbekannt oder für dich nicht freigegeben")
    pg.goto(URL + "/#/einstellungen/abgleich/daten"); expect(pg.locator("#haupt")).to_contain_text("Zusätzlich nachgeladen: 1 Anlage")
    pg.locator('[data-a="gtBereinigen"]').click(); d = pg.locator("dialog[open]"); d.locator('[name="bu"][value=""]').check(); ok(pg); toast(pg, "Bereinigt"); pg.wait_for_timeout(500)
    stand(pg, "async () => { const S = await import('./js/speicher.js'); return [!!S.hol('a1'), !!S.hol('a2'), S.S.umfang, S.S.plus.length, S.liste('einsatz').length]; }", None, [True, True, "", 0, 5], "nach Bereinigen")

    # ------------------------------------------------ Handy 390 px: nichts ragt über den Bildschirm, Knopfleisten im Raster
    pg.set_viewport_size({"width": 390, "height": 800})
    for h in ("#/", "#/vorgaenge/auftraege", "#/vorgaenge/instandsetzung", "#/anlage/a1", "#/anlage/a1/anhaenge", "#/anlage/a1/dokumente", "#/anlage/a1/einsaetze", "#/einsatz/" + e4, "#/einstellungen/geraet", "#/einstellungen/mail", f"#/pruefung/{pid}", "#/kalender", "#/listen"):
        pg.goto(URL + "/" + h); pg.wait_for_timeout(350); breite_ok(pg, h)
    pg.goto(URL + "/#/anlage/a1"); pg.wait_for_timeout(300)
    kn = js(pg, "() => [...document.querySelectorAll('.titelzeile .knopfreihe')][0] ? [...document.querySelectorAll('.titelzeile .knopfreihe')][0].querySelectorAll('.b').length && [...[...document.querySelectorAll('.titelzeile .knopfreihe')][0].querySelectorAll('.b')].map(b => Math.round(b.getBoundingClientRect().height)) : []")
    assert kn and max(kn) - min(kn) <= 1 or len(set(kn)) <= 2, f"Knöpfe einer Leiste ungleich hoch: {kn}"
    ta = js(pg, "() => { const t = document.createElement('textarea'); document.querySelector('#haupt').append(t); t.value = 'a\\n'.repeat(12); t.dispatchEvent(new Event('input', { bubbles: true })); const h = t.offsetHeight, w = t.getBoundingClientRect().right <= innerWidth; t.remove(); return [h, w, getComputedStyle(document.createElement('textarea')).resize]; }")
    assert ta[0] > 150 and ta[1], f"Textfeld wächst nicht mit: {ta}"
    b.close()

    # ------------------------------------------------ Live-Scan mit künstlicher Kamera (QR der Anlage als Kamerabild)
    try:
        from PIL import Image
        b0 = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); g = b0.new_page(viewport={"width": 640, "height": 480})
        g.goto(URL); svg = g.evaluate("async k => { const Q = await import('./js/qr.js'); return Q.qrSvg(Q.qrInhalt(k), '', 60); }", KENN1)
        g = b0.new_page(viewport={"width": 640, "height": 480})      # leere Seite: die Anwendung würde den Inhalt beim Start überschreiben
        g.set_content(f'<body style="margin:0;background:#fff;display:flex;align-items:center;justify-content:center;height:100vh"><div style="width:300px">{svg.replace("width=", "data-w=").replace("height=", "data-h=")}</div></body>'); g.wait_for_selector("svg path"); g.wait_for_timeout(400); g.screenshot(path=os.path.join(TMP, "qr.png")); b0.close()
        bild = Image.open(os.path.join(TMP, "qr.png")).convert("RGB"); jp = os.path.join(TMP, "f.jpg"); bild.save(jp, quality=92)
        open(os.path.join(TMP, "kamera.mjpeg"), "wb").write(open(jp, "rb").read() * 30)
        b2 = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-video-capture=" + os.path.join(TMP, "kamera.mjpeg")])
        c2 = b2.new_context(viewport={"width": 1200, "height": 900}, permissions=["camera"]); s2 = c2.new_page()
        s2.on("pageerror", lambda e: fehler.append(f"pageerror (Scan): {e}")); s2.on("console", lambda m: fehler.append("console (Scan): " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        s2.goto(URL); s2.fill("#f-login", "anna"); s2.fill("#f-passwort", "geheim123"); s2.click("#anm button.primaer"); expect(s2.locator("h1", has_text="Mein Bereich")).to_be_visible(); s2.wait_for_timeout(1200)
        s2.goto(URL + "/#/"); s2.locator('[data-a="qrScannen"]').click(); expect(s2.locator("#sc-v")).to_be_visible()
        try: expect(s2.locator("h1", has_text="BMA Lager")).to_be_visible(timeout=20000)                 # Code erkannt → Anlage geöffnet
        except AssertionError: raise AssertionError("Live-Scan: " + s2.url + " | " + (s2.locator("#sc-st").text_content() if s2.locator("#sc-st").count() else s2.locator("#haupt").inner_text()[:300]))
        b2.close(); print("Live-Scan: Code aus dem Kamerabild gelesen")
    except ImportError:
        print("Live-Scan nicht geprüft (Pillow fehlt)")
print("Fehler:", fehler or "keine")
sys.exit(1 if fehler else 0)
