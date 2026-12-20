"""Browsertest 5: Kundenliste importieren (Servex-Kundenliste .xlsx und CSV), Vorschau mit Fehlern/Warnungen, Korrigieren, Zusammenführen,
Techniker zuordnen, Import, Zweitimport mit Änderungen, Ausgabe als Excel-Datei.
Aufruf: python tests/browser_kundenimport.py http://localhost:8095   (Server mit leerem Datenordner)"""
import sys, time, os, json, re, urllib.request
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8095"
BSP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten")
fehler = []
def kachel(pg, t): return pg.locator(".kachel", has=pg.locator("span", has_text=re.compile("^" + t + "$")))
def ok(pg): pg.locator("dialog[open] button[value=ok]").last.click()
def datei(pg, pfad):
    """Datei wählen ohne Zeitrennen (Abschluss 1.6.0, Punkt 7): erst Hintergrund-Abgleich und Neuzeichnen abwarten (sonst ersetzt ein Neuzeichnen
    #ki-datei vor set_input_files), dann prüfen, dass die Vorschau „Datei: …“ zeigt; sonst erneut wählen."""
    name = os.path.basename(pfad)
    for _ in range(4):
        for _ in range(100):
            if pg.evaluate("async () => { const s = (await import('/js/speicher.js')).S; return !s.laeuft && s.offen === 0; }"): break
            pg.wait_for_timeout(100)
        pg.wait_for_timeout(300)
        pg.locator("#ki-datei").set_input_files(pfad)
        try:
            expect(pg.locator(".ki-datei span", has_text="Datei: " + name)).to_be_visible(timeout=4000); return
        except Exception: pass
    raise AssertionError("Datei %s nicht gewählt („Datei: …“ fehlt)" % name)
def api(pfad, daten=None, token=None):
    r = urllib.request.Request(URL + "/api/" + pfad, data=json.dumps(daten).encode() if daten is not None else None, method="POST" if daten is not None else "GET")
    r.add_header("Content-Type", "application/json")
    if token: r.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(r) as x: return json.loads(x.read())

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1500, "height": 950}, accept_downloads=True)
    pg = ctx.new_page()
    pg.on("console", lambda m: fehler.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.on("pageerror", lambda e: fehler.append("pageerror: " + str(e)))
    pg.goto(URL)
    pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    T = api("anmelden", {"login": "anna", "passwort": "geheim123"})["token"]
    api("benutzer", {"login": "joerg", "name": "Jörg Müller", "rolle": "Techniker", "passwort": "start1234", "kuerzel": "JM"}, T)
    pg.reload(); time.sleep(1.5)

    pg.goto(URL + "/#/"); pg.click("text=Kundenliste importieren")
    expect(pg.locator("h1", has_text="Kundenliste importieren")).to_be_visible()
    datei(pg, os.path.join(BSP, "servex_kundenliste.xlsx"))
    expect(kachel(pg, "Alle Zeilen")).to_contain_text("8")   # 1.6.0: Kacheln der neuen Importübersicht
    # Erkennung: Intervall in Monaten, Minuten, Techniker, Typen
    zeile2 = pg.locator("tr", has=pg.locator("td", has_text="Verwaltung Ihmeplatz")).first
    expect(zeile2).to_contain_text("Jörg Müller")
    expect(pg.locator(".marke", has_text="BMA 10357")).to_be_visible()   # 1.6.0: Kurzzeichen in der Marke, Typname darunter
    expect(pg.locator("tr", has_text="Haus C").locator(".marke", has_text="EMA")).to_be_visible()
    expect(pg.locator("td.meld", has_text="nur 4 Ziffern").first).to_be_visible()                  # 1067 Dresden
    expect(pg.locator("td.meld", has_text="KdName (Kundenname) fehlt")).to_be_visible()
    expect(pg.locator("td.meld", has_text="Wt-Intervall 7 Monate")).to_be_visible()
    expect(pg.locator(".marke", has_text="doppelt")).to_be_visible()
    expect(pg.locator("h2", has_text="Ähnliche Schreibweisen")).to_be_visible()
    expect(pg.locator("text=Neue eigene Anlagentypen")).to_contain_text("Videoüberwachung")
    # 1.8.0: fehlender Name hält die Zeile nicht zurück (Ersatzname aus Kürzel/Objekt, Hinweis); trotzdem korrigierbar
    expect(pg.locator("td.meld", has_text="„FALSCH“ wird als Kundenname übernommen")).to_be_visible()   # Kürzel als Ersatzname (Zeile bleibt wegen „abc“ fehlerhaft)
    pg.locator("tr", has_text="KdName (Kundenname) fehlt").locator('[data-a="kiKorr"]').click()
    pg.locator("dialog[open] #kk-name").fill("Falsch & Co"); pg.locator("dialog[open] #kk-wzj").fill("120"); ok(pg)
    expect(pg.locator("td.meld", has_text="KdName (Kundenname) fehlt")).to_have_count(0)
    # Festes Raster (20.12.2026): Zusammenführen-Knöpfe und Auswahl stehen je Liste genau untereinander
    expect(pg.locator("#ki-aehnlich")).to_be_visible()
    for r in ("#ki-konflikte", "#ki-aehnlich"):
        xs = pg.evaluate("s => [...document.querySelectorAll(s + ' [data-a=kiZusammen], ' + s + ' select')].map(e => [e.tagName, Math.round(e.getBoundingClientRect().left)])", r)
        for tag in ("BUTTON", "SELECT"):
            l = {x for t, x in xs if t == tag}
            assert len(l) <= 1, "%s: %s nicht untereinander %s" % (r, tag, xs)
    # Ähnliche Schreibweisen zusammenführen
    pg.locator('[data-a="kiZusammen"][data-q="a"]').first.click()
    expect(pg.locator("text=Zusammengeführt:")).to_be_visible()
    # Techniker ohne Benutzer: Schulze als Text, Fischer → Anna Admin? (nein: als Text lassen)
    expect(pg.locator("h2", has_text="Techniker ohne Benutzer")).to_be_visible()
    pg.locator('select[data-c="kiTech"][data-t="fischer anna"]').select_option("Anna Admin")
    expect(pg.locator("tr", has_text="Haus C")).to_contain_text("Anna Admin")
    pg.locator('[data-a="kiImport"]').click(); ok(pg)
    expect(pg.locator(".karte.ok", has_text="Übernommen")).to_be_visible()
    expect(pg.locator(".karte.ok")).to_contain_text("5 neue Kunden, 6 neue Objekte, 8 neue Anlagen")
    time.sleep(1)
    # Übersicht: Anlagen sichtbar, Intervall
    pg.goto(URL + "/#/")
    expect(pg.locator("a", has_text="BMA 10357")).to_be_visible()
    expect(pg.locator("tr", has=pg.locator("a", has_text="RWA 10358")).locator("td", has_text="12 Monate")).to_be_visible()
    expect(pg.locator("tr", has=pg.locator("a", has_text="BMA 10357")).locator("td", has_text="3 Monate")).to_be_visible()
    # Zweitimport mit Änderungen (CSV): Techniker und Intervall geändert, neue Anlage
    csv = "Kunde;KdName;Ort/PlZ;Straße;Kunden-Nr.;Zone;Wt-Intervall;Typ;AdName;Standort-Str.;Standort-Ort;Techniker;Vertrag;Zeit pro Jahr;Zeit pro Wartung;Anlagennummer;Fabrikat;Typ\n" \
          "STADTWERKE;Stadtwerke Hannover AG;30169 Hannover;Ihmeplatz 2;10001;0001;6;Brandmeldeanlage;Verwaltung Ihmeplatz;Ihmeplatz 2;30169 Hannover;ADMIN ANNA;Premiumvertrag;240;120;10357;Esser;IQ8Control M\n" \
          "STADTWERKE;Stadtwerke Hannover AG;30169 Hannover;Ihmeplatz 2;10001;0001;12;Feststellanlage;Verwaltung Ihmeplatz;Ihmeplatz 2;30169 Hannover;MUELLER JOERG;Basisvertrag;30;30;10359;GEZE;\n"
    open("/tmp/zweit.csv", "w", encoding="cp1252").write(csv)
    pg.goto(URL + "/#/kundenimport")
    datei(pg, "/tmp/zweit.csv")
    expect(kachel(pg, "Anlagen mit Änderungen")).to_contain_text("1")
    expect(kachel(pg, "Neue Anlagen")).to_contain_text("1")
    expect(pg.locator("td.ki-imp .dz", has_text="Techniker").first).to_contain_text("Anna Admin")   # 1.6.0: Importiert-Spalte statt Änderungsliste
    # 1.6.0 (Spec 4.6): Teilimport zählt fehlende Anlagen nur; „Diese Liste ist vollständig“ schlägt sie zur Kündigung vor (nichts angekreuzt)
    expect(pg.locator("#ki-nicht-in-liste")).to_contain_text(re.compile(r"nicht in dieser Liste: \d+"))
    expect(pg.locator("#ki-kuendigen")).to_have_count(0)
    pg.locator("#ki-voll").check()
    expect(pg.locator("#ki-kuendigen")).to_contain_text("Sollen sie auf gekündigt (Kein Wartungsvertrag) gesetzt werden?")
    expect(pg.locator("#ki-nicht-in-liste")).to_have_count(0)
    expect(pg.locator("#ki-kuendigen th", has_text="Kunden ohne Zeile in der Datei")).to_have_count(1)
    expect(pg.locator("#ki-kuendigen th", has_text="Kunden in der Datei")).to_have_count(1)
    assert pg.locator('#ki-kuendigen input[data-c="kiKuend"]').count() >= 2 and pg.locator('#ki-kuendigen input[data-c="kiKuend"]:checked').count() == 0
    pg.locator('[data-a="kiKuendAlle"]').click(); assert pg.locator('#ki-kuendigen input[data-c="kiKuend"]:not(:checked)').count() == 0
    pg.locator('[data-a="kiKuendKeine"]').click(); assert pg.locator('#ki-kuendigen input[data-c="kiKuend"]:checked').count() == 0
    pg.locator("#ki-kuendigen tr", has_text="Doppelt KG").locator("input").check()
    expect(pg.locator('[data-a="kiImport"]')).to_contain_text("1 gekündigt")
    pg.locator('[data-a="kiImport"]').click(); ok(pg)
    expect(pg.locator(".karte.ok")).to_contain_text("1 neue Anlage")
    expect(pg.locator(".karte.ok")).to_contain_text("1 Anlage gekündigt")
    time.sleep(0.5)
    st = pg.evaluate("""async () => { const m = await import('/js/speicher.js'), o = m.liste('objekt'), k = n => m.liste('kunde', x => x.name === n)[0].id;
      const an = n => m.liste('anlage', a => Object.entries(o.find(x => x.id === a.objekt) || {}).some(([f, v]) => (f.startsWith('kr_') && v?.kunde === k(n)) || (f === 'kunde' && v === k(n)))); return { d: an('Doppelt KG')[0], s: an('Stadtwerke Hannover AG').find(a => a.typ === 'RWA') }; }""")
    d = st["d"]
    assert d["vertrag"] == "Kein Wartungsvertrag" and d["soll"] == [False] * 4 and not d.get("ehemalig") and d["gekuendigt"]["vorher"]["vertrag"] == "Basis" \
        and d["gekuendigt"]["vorher"]["soll"] == [False, False, False, True] and d["gekuendigt"]["datei"] == "zweit.csv" and d["gekuendigt"]["von"] == "Anna Admin", d
    assert st["s"]["vertrag"] == "Basis", st["s"]   # nicht angekreuzt: unverändert
    pg.goto(URL + "/#/"); time.sleep(0.5)
    expect(pg.locator("table.k-ue a", has_text="Doppelt KG")).to_have_count(0)
    pg.locator('select[data-c="ueFilter"]').select_option("ohnevertrag")
    expect(pg.locator("table.k-ue a", has_text="Doppelt KG")).to_have_count(1)
    pg.locator('select[data-c="ueFilter"]').select_option("")
    pg.goto(URL + "/#/kundenimport")
    # Ausgabe als Excel
    with pg.expect_download() as dl: pg.click("text=Kundenliste als Excel-Datei ausgeben")
    pfad = "/tmp/ausgabe_kl.xlsx"; dl.value.save_as(pfad)
    import openpyxl
    ws = openpyxl.load_workbook(pfad).active
    kopf = [c.value for c in ws[1]]
    assert kopf[:7] == ['Kunde', 'KdName', 'Ort/PlZ', 'Straße', 'Kunden-Nr.', 'Zone', 'Wt-Intervall'], kopf
    zeilen = [[c.value for c in r] for r in ws.iter_rows(min_row=2)]
    bma = [r for r in zeilen if r[15] == "10357"][0]
    assert bma[6] == 6 and bma[11] == "ADMIN ANNA" and bma[13] == 240 and bma[5] == "0001", bma
    # 1.6.0: gleiche Kunden-Nr., andere Kundenanschrift → Klärungsfall, Zeile zurückgestellt (wird nicht übernommen), Anschrift bleibt
    csv3 = "Kunde;KdName;Ort/PlZ;Straße;Kunden-Nr.;Typ;AdName;Anlagennummer\nSTADTWERKE;Stadtwerke Hannover AG;31134 Hildesheim;Am Markt 5;10001;Brandmeldeanlage;Neubau Markt;20001\n"
    open("/tmp/dritt.csv", "w", encoding="cp1252").write(csv3)
    pg.goto(URL + "/#/kundenimport")
    datei(pg, "/tmp/dritt.csv")
    expect(pg.locator("tr", has_text="Neubau Markt").locator(".marke", has_text="Klärung")).to_be_visible()   # 1.6.0: Status „Klärung“ (zurückgestellt)
    expect(pg.locator("td.meld", has_text="Anschrift weicht ab").first).to_be_visible()
    expect(pg.locator('[data-a="kiImport"]')).to_be_enabled()   # 1.6.0: auch ein Import nur mit Klärungsfall ist ein Import (Klärungsfall wird angelegt)
    pg.locator('[data-a="kiVerwerfen"]').click()
    # 1.6.0 (Tabelle 4.4): „EMA, SIBE“ mit ANr 10357 – EMA hat die ANr der vorhandenen BMA → nur diese Anlage zurückgestellt, die SIBE wird übernommen
    csv4 = "Kunde;KdName;Ort/PlZ;Straße;Kunden-Nr.;Typ;AdName;Anlagennummer\nSTADTWERKE;Stadtwerke Hannover AG;30169 Hannover;Ihmeplatz 2;10001;EMA, SIBE;Verwaltung Ihmeplatz;10357\n"
    open("/tmp/viert.csv", "w", encoding="cp1252").write(csv4)
    pg.goto(URL + "/#/kundenimport")
    datei(pg, "/tmp/viert.csv")
    expect(pg.locator(".marke", has_text="(zurückgestellt)")).to_contain_text("EMA 10357")
    expect(pg.locator("td.meld", has_text="gleiche Anlagennummer, anderer Typ").first).to_be_visible()
    expect(kachel(pg, "Neue Anlagen")).to_contain_text("1")
    pg.locator('[data-a="kiImport"]').click(); ok(pg)
    expect(pg.locator(".karte.ok")).to_contain_text(re.compile(r"\b1 neue Anlage(?!n)"))
    pg.goto(URL + "/#/")
    expect(pg.locator("a", has_text="EMA 10357")).to_have_count(0)
    # 1.6.0: gekündigte Anlage steht wieder in einer Liste → „wieder unter Vertrag“ mit dem Vertrag von vor der Kündigung, Hinweis „wieder sichtbar“
    # Intervall aus der Datei: Startmonat wird geleert (nicht der alte behalten); Vertrag wie vor der Kündigung
    pg.evaluate("""async () => { const m = await import('/js/speicher.js'), k = m.liste('kunde', x => x.name === 'Doppelt KG')[0].id, o = m.liste('objekt', x => Object.entries(x).some(([f, v]) => (f.startsWith('kr_') && v?.kunde === k) || (f === 'kunde' && v === k))).map(x => x.id);
      m.speichere('anlage', m.liste('anlage', a => o.includes(a.objekt))[0].id, { start: 11 }); }""")
    csv5 = "Kunde;KdName;Ort/PlZ;Straße;Kunden-Nr.;Wt-Intervall;Typ;AdName\nDOPPELT;Doppelt KG;30159 Hannover;Weg 1;10005;6;Brandmeldeanlage;Halle\n"
    open("/tmp/fuenft.csv", "w", encoding="cp1252").write(csv5)
    pg.goto(URL + "/#/kundenimport")
    datei(pg, "/tmp/fuenft.csv")
    expect(pg.locator("td.ki-imp .dz", has_text="Wieder unter Vertrag")).to_contain_text("Basis")   # 1.6.0: Importiert-Spalte
    expect(pg.locator("td.meld", has_text="wieder sichtbar").first).to_be_attached()
    pg.locator('[data-a="kiImport"]').click(); ok(pg)
    expect(pg.locator(".karte.ok")).to_contain_text("1 Anlage wieder unter Vertrag")
    time.sleep(0.5)
    d = pg.evaluate("""async () => { const m = await import('/js/speicher.js'), k = m.liste('kunde', x => x.name === 'Doppelt KG')[0].id, o = m.liste('objekt', x => Object.entries(x).some(([f, v]) => (f.startsWith('kr_') && v?.kunde === k) || (f === 'kunde' && v === k))).map(x => x.id);
      return m.liste('anlage', a => o.includes(a.objekt))[0]; }""")
    assert d["vertrag"] == "Basis" and d["soll"] == [False, True, False, True] and d["intervall"] == 6 and d.get("start") is None and "start" in d and d["gekuendigt"]["vorher"]["vertrag"] == "Basis", d
    pg.goto(URL + "/#/"); time.sleep(0.5)
    expect(pg.locator("table.k-ue a", has_text="Doppelt KG")).to_have_count(1)
    # Abschluss 1.6.0 (Punkt 10): dieselbe Datei noch einmal – keine Datenänderung, Importieren trotzdem möglich: nur Protokolleintrag „keine Änderungen“
    n_log = pg.evaluate("async () => ((await import('/js/speicher.js')).hol('importlog')?.liste || []).length")
    pg.goto(URL + "/#/kundenimport")
    datei(pg, "/tmp/fuenft.csv")
    expect(pg.locator('[data-a="kiImport"]')).to_be_enabled(); expect(pg.locator('[data-a="kiImport"]')).to_contain_text("keine Änderungen")
    pg.locator('[data-a="kiImport"]').click()
    expect(pg.locator("dialog[open]", has_text="nur ein Eintrag im Importprotokoll")).to_be_visible(); ok(pg)
    expect(pg.locator(".karte.ok", has_text="Übernommen")).to_be_visible(); time.sleep(0.5)
    lg = pg.evaluate("async () => (await import('/js/speicher.js')).hol('importlog')?.liste || []")
    assert len(lg) == n_log + 1 and lg[-1]["datei"] == "fuenft.csv" and not any(lg[-1]["zahlen"].values()), lg[-1:]
    expect(pg.locator("#ki-protokoll")).to_contain_text("keine Änderungen")
    # Fix-Runde 1: Datei setzt eine Anlage mit Vertrag auf „Keine Wartung“ → Kündigung mit Vermerk (bisheriger Stand gemerkt), Warnung in der Zeile
    csv6 = "Kunde;KdName;Ort/PlZ;Straße;Kunden-Nr.;Typ;AdName;Anlagennummer;Vertrag\nSTADTWERKE;Stadtwerke Hannover AG;30169 Hannover;Ihmeplatz 2;10001;RWA-Anlage;Verwaltung Ihmeplatz;10358;Keine Wartung\n"
    open("/tmp/sechst.csv", "w", encoding="cp1252").write(csv6)
    pg.goto(URL + "/#/kundenimport")
    datei(pg, "/tmp/sechst.csv")
    expect(pg.locator("td.meld", has_text="wird laut Datei gekündigt (ausgeblendet)").first).to_be_visible()
    kd = pg.locator('input[data-c="kiAend"][data-kd="1"]')   # Abschluss 1.6.0 (Punkt 4): Kündigung laut Datei vorgeschlagen, aber nicht angehakt
    expect(kd).to_have_count(1); expect(kd).not_to_be_checked(); expect(pg.locator('[data-a="kiImport"]')).to_contain_text("keine Änderungen")
    kd.check(); expect(pg.locator('[data-a="kiImport"]')).to_be_enabled()
    pg.locator('[data-a="kiImport"]').click(); ok(pg)
    expect(pg.locator(".karte.ok", has_text="Übernommen")).to_be_visible(); time.sleep(0.5)
    r = pg.evaluate("""async () => { const m = await import('/js/speicher.js'), k = m.liste('kunde', x => x.name === 'Stadtwerke Hannover AG')[0].id, o = m.liste('objekt', x => Object.entries(x).some(([f, v]) => (f.startsWith('kr_') && v?.kunde === k) || (f === 'kunde' && v === k))).map(x => x.id);
      return m.liste('anlage', a => o.includes(a.objekt) && a.anr === '10358')[0]; }""")
    g = r.get("gekuendigt") or {}
    assert r["vertrag"] == "Kein Wartungsvertrag" and r["soll"] == [False] * 4 and not r.get("ehemalig") and g.get("datei") == "sechst.csv" and g.get("von") == "Anna Admin" and g.get("datum") \
        and g["vorher"]["vertrag"] == "Basis" and g["vorher"]["soll"] == [False, False, False, True] and g["vorher"]["intervall"] == 12, r
    # Abschluss 1.6.0 (Vorbedingung T11, I1): eingeschränkte Projektleiterin – Kundenimport und Klärungsliste nicht angeboten, Hinweis „nur mit uneingeschränkter Sicht“
    kid = pg.evaluate("async () => (await import('/js/speicher.js')).liste('kunde', x => x.name === 'Stadtwerke Hannover AG')[0].id")
    pid = api("benutzer", {"login": "petra", "name": "Petra Plan", "rolle": "Projektleiter", "passwort": "start1234"}, T)["id"]
    rq = urllib.request.Request(URL + "/api/benutzer/" + pid, data=json.dumps({"rechte": {"kunden": [kid]}}).encode(), method="PUT")
    rq.add_header("Content-Type", "application/json"); rq.add_header("Authorization", "Bearer " + T); urllib.request.urlopen(rq).read()
    tp = api("anmelden", {"login": "petra", "passwort": "start1234"})["token"]; api("passwort", {"alt": "start1234", "neu": "petra12345"}, tp)
    ctx2 = b.new_context(viewport={"width": 1500, "height": 950}); p2 = ctx2.new_page()
    p2.on("pageerror", lambda e: fehler.append("pageerror (petra): " + str(e)))
    p2.goto(URL); p2.fill("#f-login", "petra"); p2.fill("#f-passwort", "petra12345"); p2.locator("form button.primaer").click()
    expect(p2.locator("h1", has_text="Mein Bereich")).to_be_visible(); time.sleep(1)
    p2.goto(URL + "/#/"); expect(p2.locator("h1", has_text="Übersicht")).to_be_visible()
    expect(p2.locator('[data-a="kundenImport"]')).to_have_count(0)
    p2.goto(URL + "/#/kundenimport"); expect(p2.locator("#ki-nur-voll")).to_contain_text("nur mit uneingeschränkter Sicht"); expect(p2.locator("#ki-datei")).to_have_count(0)
    p2.goto(URL + "/#/vorgaenge/auftraege"); expect(p2.locator("#vgtab")).to_be_visible(); expect(p2.locator('#vgtab a[data-t="klaerung"]')).to_have_count(0)
    p2.goto(URL + "/#/vorgaenge/klaerung"); expect(p2.locator("#kl-nur-voll")).to_contain_text("nur mit uneingeschränkter Sicht")
    ctx2.close()
    pg.goto(URL + "/#/"); expect(pg.locator('[data-a="kundenImport"]')).to_have_count(1)   # Administratorin weiter mit Import
    b.close()
print("Fehler:", "keine" if not fehler else "\n".join(fehler))
sys.exit(1 if fehler else 0)
