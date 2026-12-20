"""Browsertest 6 (Version 1.3): Wiki mit Prüfpunkt-Zuordnung, Anlagentypen-Editor, Bereiche und bauliche Änderungen, Auslösebedingungen mit Simulation,
Zuweisen-Modus, Word-Ausgabe und -Einlesen (Meldegruppenverzeichnis, Laufzettel), QR-Kennung, Rechte (nur zugewiesene Anlagen), Registrierung mit Freigabe,
Vorgaben, Übernahme der Service-Assistant-Datenbank (bma.enc), Design, Dokumentversionen.
Aufruf: python tests/browser_v13.py http://localhost:8096   (Server mit leerem Datenordner)"""
import sys, time, os, json, re, zipfile, urllib.request
from playwright.sync_api import sync_playwright, expect
from vorgang_hilfe import frei, vorgang_id, abschnitt, unterschrift_spaeter

import tempfile
TMP = tempfile.mkdtemp(prefix="sb_v13_")   # eigene Dateien je Lauf: parallele Läufe überschreiben sich nicht
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8096"
BSP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten")
fehler = []
def ok(pg): pg.locator("dialog[open] button[value=ok]").last.click()
DATEIEN = "async () => { const m = await import('./js/speicher.js'); const l = await m.dateienListe('a1'); return (l.liste || []).length; }"
def hochgeladen(pg, vorher, sek=60):
    """Wartet, bis der Server mehr Dateien der Anlage a1 kennt als vorher (die Dateiliste kommt vom Server, nicht aus dem Gerät)"""
    ende = time.time() + sek
    while time.time() < ende:
        if pg.evaluate(DATEIEN) > vorher: return
        time.sleep(0.2)
    raise TimeoutError("Datei kommt nicht am Server an")
def api(pfad, daten=None, token=None, methode=None):
    r = urllib.request.Request(URL + "/api/" + pfad, data=json.dumps(daten).encode() if daten is not None else None, method=methode or ("POST" if daten is not None else "GET"))
    r.add_header("Content-Type", "application/json")
    if token: r.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")
def seite(ctx, name):
    pg = ctx.new_page()
    pg.on("console", lambda m: fehler.append(f"{name} console: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.on("pageerror", lambda e: fehler.append(f"{name} pageerror: {e}"))
    return pg
def docx_text(pfad):
    x = zipfile.ZipFile(pfad).read("word/document.xml").decode()
    return re.sub(r"<[^>]+>", "", x)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1500, "height": 950}, accept_downloads=True)
    pg = seite(ctx, "admin")
    pg.goto(URL)
    pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    pg.goto(URL + "/#/einstellungen/uebernahme")
    with pg.expect_file_chooser() as fc: pg.click("text=Sicherung wählen …")
    fc.value.set_files(os.path.join(BSP, "pruefbuch_sicherung.json"))
    pg.click("#ubjetzt"); expect(pg.locator("#ubinfo", has_text="Übernommen")).to_be_visible(); time.sleep(1)
    s, x = api("anmelden", {"login": "anna", "passwort": "geheim123"}); T = x["token"]
    s, x = api("daten/a1", token=T)
    api("sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": 0, "felder": {"steuer": [{"id": "s1", "gruppe": "Lüftung", "art": "Lüftung", "anz": "1"}, {"id": "s2", "gruppe": "FSE", "art": "Feuerwehrperipherie", "anz": "1"}], "matrix": {"s1": [1, 2]}}}]}, T)
    pg.goto(URL + "/#/einstellungen/abgleich"); pg.click("text=Alles neu vom Server laden"); time.sleep(1.5)

    # --- Wiki
    pg.goto(URL + "/#/wiki")
    expect(pg.locator("a", has_text="Aufbau einer Brandmeldeanlage")).to_be_visible()
    pg.locator("#wk-suche").fill("Ringbus"); time.sleep(0.6)
    pg.goto(URL + "/#/wiki/bma-aufbau")
    expect(pg.locator(".wikitext img.wikibild")).to_be_visible()
    expect(pg.locator(".marke", has_text="Entwurf")).to_be_visible()
    pg.click("text=Bearbeiten"); pg.locator("#wk-inhalt").fill("## Neu\n\nDie **Brandmelderzentrale** ist das Herz. Siehe [[fs-ringbus]].\n\n| A | B |\n|---|---|\n| 1 | 2 |"); ok(pg)
    expect(pg.locator(".wikitext h4", has_text="Neu")).to_be_visible()
    expect(pg.locator("small", has_text="Version 2")).to_be_visible()
    pg.click("text=Freigeben"); ok(pg)
    expect(pg.locator(".marke", has_text="freigegeben")).to_be_visible()

    # --- Anlagentypen-Editor
    pg.goto(URL + "/#/einstellungen/anlagentypen")
    pg.click("text=＋ Eigener Anlagentyp"); pg.locator("dialog[open] #f-name").fill("Videoüberwachung"); pg.locator("dialog[open] #f-kurz").fill("VÜA"); ok(pg)
    pg.locator('[data-a="kePNeu"]').first.click()
    pg.locator('[data-c="kePunkt"][data-f="n"]').last.fill("Kameras ausgerichtet und scharf"); pg.locator('[data-c="kePunkt"][data-f="n"]').last.blur()
    pg.click('[data-a="keSpeichern"]'); time.sleep(0.5)
    pg.click("text=Zurück")
    expect(pg.locator("tr", has_text="Videoüberwachung")).to_contain_text("eigener Typ")
    expect(pg.locator("tr", has_text="Videoüberwachung").locator("td").nth(2)).to_have_text("7")

    # --- Bereiche, Auslösebedingung, Simulation, Zuweisen-Modus
    pg.goto(URL + "/#/anlage/a1/technik/bereiche"); frei(pg, "a1")
    pg.click("text=＋ Bereich"); pg.locator("dialog[open] #f-name").fill("Erdgeschoss"); pg.locator("dialog[open] #gw-von").fill("1"); pg.locator("dialog[open] #gw-bis").fill("2"); ok(pg)
    expect(pg.locator("td", has_text="Erdgeschoss")).to_be_visible()
    pg.goto(URL + "/#/anlage/a1/matrix")
    # 16.12.2026 (3.3): Zuordnung statt Klick-Matrix; 2-Gruppen-Abhängigkeit statt UND
    pg.click('[data-a="smNeu"]'); d = pg.locator("dialog[open]"); d.locator('[data-sm-st="s1"]').check(); d.locator('[data-a="smMgPlus"]').click(); d.locator(".sm-mg").last.fill("1")
    d.locator('[data-a="smMgPlus"]').click(); d.locator(".sm-mg").last.fill("2"); d.locator('input[name="sm-bed"][value="2g"]').check(); ok(pg); time.sleep(0.4)
    expect(pg.locator("#sm-liste .sm-gruppe", has_text="Lüftung")).to_contain_text("MG 1, 2 (2G)")
    pg.locator("#sm-sim .sim-zeile select").first.select_option("1"); time.sleep(0.3); expect(pg.locator("#sm-simerg")).to_contain_text("Keine Steuerung löst aus")
    pg.click('#sm-sim [data-a="smSimPlus"]'); pg.locator("#sm-sim .sim-zeile select").nth(1).select_option("2"); time.sleep(0.3); expect(pg.locator("#sm-simerg")).to_contain_text("Lüftung")
    pg.goto(URL + "/#/anlage/a1/technik/gruppen")
    pg.locator('input[data-c="mgWahl"]').first.click(); pg.click('#mg-auswahl [data-w="ring"]')      # seit 13.12.2026: Auswahl und Sammelaktion statt Zuweisen-Modus
    pg.locator("dialog[open] #ma-ring").select_option(label="anderer Wert …"); pg.locator("dialog[open] #ma-ring").fill("Ring Z"); ok(pg); time.sleep(0.4)
    expect(pg.locator("td", has_text="Ring Z").first).to_be_visible()
    pg.click('[data-a="mgKeine"]')

    # --- Word: Meldegruppenverzeichnis ausgeben und wieder einlesen
    with pg.expect_download() as dl: pg.click("text=Meldegruppenverzeichnis (Word)")
    mgpfad = os.path.join(TMP, "mgverz.docx"); dl.value.save_as(mgpfad)
    t = docx_text(mgpfad); assert "Stadtwerke" in t or "Anlagennummer" in t, t[:300]
    pg.click("text=Melder importieren"); pg.locator("#mi-datei").set_input_files(mgpfad)
    expect(pg.locator("dialog[open] h3", has_text="Meldegruppenverzeichnis (Word)")).to_be_visible()
    expect(pg.locator("dialog[open] .marke", has_text="gleich").first).to_be_visible()
    pg.locator("dialog[open] [data-zu]").first.click()

    # --- Geräteaufstellung, Laufzettel ausgeben und einlesen
    pg.goto(URL + "/#/anlage/a1/technik/geraeteliste")
    pg.click("text=＋ Gerät"); d = pg.locator("dialog[open]"); d.locator("#f-anz").fill("1"); d.locator("#f-bez").fill("Brandmelderzentrale"); d.locator("#f-hersteller").select_option("Esser"); d.locator("#f-vds").fill("G 208045"); ok(pg)   # Hersteller seit 14.12.2026 Auswahlliste
    with pg.expect_download() as dl: pg.click("text=Geräteaufstellung (Word)")
    dl.value.save_as(os.path.join(TMP, "geraete.docx")); assert "G 208045" in docx_text(os.path.join(TMP, "geraete.docx"))
    pg.goto(URL + "/#/anlage/a1/notizen")
    pg.click("text=＋ Auftrag"); d = pg.locator("dialog[open]")
    d.locator("#f-nummer").fill("L-1"); d.locator("#f-titel").fill("Melder tauschen"); d.locator("#f-prioritaet").select_option("Hoch"); d.locator("#f-massnahme").fill("Melder MG 2 verschmutzt")
    d.locator("#f-text").fill("3 Melder tauschen"); d.locator('[data-augrund="Störungsbeseitigung"]').check(); ok(pg)
    with pg.expect_download() as dl: pg.locator('[data-a="laufzettelWord"]').first.click()
    dl.value.save_as(os.path.join(TMP, "lz.docx")); t = docx_text(os.path.join(TMP, "lz.docx")); assert "Melder MG 2 verschmutzt" in t and "3 Melder tauschen" in t, t[:400]
    pg.goto(URL + "/#/auftraege")
    with pg.expect_file_chooser() as fc: pg.click('[data-a="laufzettelEinlesen"]')
    fc.value.set_files(os.path.join(TMP, "lz.docx"))
    d = pg.locator("dialog[open]")
    expect(d.locator("#f-massnahme")).to_have_value("Melder MG 2 verschmutzt")
    expect(d.locator("#f-prioritaet")).to_have_value("Hoch")
    expect(d.locator('[data-augrund="Störungsbeseitigung"]')).to_be_checked()
    d.locator("[data-zu]").first.click()

    # --- QR-Kennung
    pg.goto(URL + "/#/anlage/a1")
    pg.click("text=QR-Kennung"); expect(pg.locator("dialog[open] .qrbild svg")).to_be_visible()
    kenn = pg.locator("dialog[open] code").inner_text(); pg.locator("dialog[open] [data-zu]").last.click()
    assert pg.evaluate("async k => (await import('./js/qr.js')).qrInhalt(k)", kenn) == kenn, "QR-Code enthält nur die Kennung, keinen Link"
    assert "#/qr/" not in pg.content()
    pg.goto(URL + "/#/qr/" + kenn)
    try: pg.wait_for_url("**/#/anlage/a1", timeout=5000)
    except Exception: raise AssertionError(pg.url + " " + pg.locator("main").inner_text()[:300])

    # --- Wartung: Wiki am Prüfpunkt, bauliche Änderungen, FSE-Kopplung
    pg.goto(URL + "/#/anlage/a1"); pg.click("text=Wartung / Inspektion starten"); ok(pg)
    pg.click(".seitenmenue >> text=Prüfpunkte")
    pg.locator(".wikiknopf").first.click(); expect(pg.locator("dialog[open] .wikitext")).to_be_visible(); pg.locator("dialog[open] [data-zu]").last.click()
    pg.click(".seitenmenue >> text=Bauliche Änderungen")
    pg.locator('[data-c="prBau"]').first.select_option("m"); pg.locator('[data-c="prBauN"]').first.fill("Neue Trennwand im Flur"); pg.locator('[data-c="prBauN"]').first.blur(); time.sleep(0.3)
    abschnitt(pg, "abschluss"); pg.locator("#ab-zustand").select_option("Eingeschränkt funktionsfähig"); time.sleep(0.3)
    pg.click("text=Prüfung abschließen"); ok(pg); unterschrift_spaeter(pg)
    expect(pg.frame_locator("iframe.protokoll").locator("text=Neue Trennwand im Flur").first).to_be_visible()
    pg.goto(URL + "/#/anlage/a1/maengel"); expect(pg.locator("td", has_text="Bauliche Änderung im Bereich Erdgeschoss")).to_be_visible()

    # --- Vorgaben und Registrierung
    pg.goto(URL + "/#/einstellungen/firma"); pg.locator("#vg-firma").fill("Servex Sicherheitstechnik"); pg.click('[data-a="vgFirma"]')
    pg.goto(URL + "/#/einstellungen/pruefung"); pg.locator("#vg-akku").fill("5"); pg.click('[data-a="vgSpeichern"]')
    pg.goto(URL + "/#/einstellungen/benutzer"); pg.locator("#vg-reg").check(); time.sleep(1.5); pg.goto(URL + "/#/einstellungen")   # weg von der Seite, damit „Benutzer & Rechte“ unten neu geladen wird
    ctx2 = b.new_context(viewport={"width": 1200, "height": 900}); pg2 = seite(ctx2, "neu")
    pg2.goto(URL); pg2.click("text=Noch kein Zugang? Registrieren")
    d = pg2.locator("dialog[open]"); d.locator("#rg-name").fill("Nina Neu"); d.locator("#rg-login").fill("nina"); d.locator("#rg-passwort").fill("ninapasswort"); ok(pg2)
    expect(pg2.locator(".toast, [role=status], body", has_text="Antrag gesendet").first).to_be_visible()
    pg2.fill("#f-login", "nina"); pg2.fill("#f-passwort", "ninapasswort"); pg2.locator("form button.primaer").click()
    expect(pg2.locator(".fehler", has_text="noch nicht freigegeben")).to_be_visible()
    pg.goto(URL + "/#/einstellungen/benutzer")
    expect(pg.locator("h3", has_text="Offene Registrierungen")).to_be_visible()
    pg.locator('[data-a="rgFrei"]').click(); time.sleep(0.8)
    pg2.locator("form button.primaer").click()
    expect(pg2.locator("h1", has_text="Mein Bereich")).to_be_visible()

    # --- Rechte: Nina sieht nur zugewiesene Anlagen
    api("sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": 0, "felder": {"techniker": "Nina Neu"}}]}, T)
    pg.goto(URL + "/#/einstellungen/benutzer"); time.sleep(0.5)
    pg.locator("table.k-benutzer tr", has_text="Nina Neu").locator('[data-a="bnRechte"]').click()
    pg.locator("#rc-zug").check(); pg.locator("#rc-alle").uncheck(); pg.locator('[data-rct="auftraege"]').uncheck(); ok(pg); time.sleep(0.5)
    expect(pg.locator("table.k-benutzer tr", has_text="Nina Neu")).to_contain_text("nur zugewiesene Anlagen")
    pg2.goto(URL + "/#/einstellungen/abgleich"); pg2.click("text=Jetzt abgleichen"); time.sleep(2); pg2.goto(URL + "/#/")
    expect(pg2.locator("a", has_text="BMA Haus A")).to_be_visible()
    expect(pg2.locator("a", has_text="RWA")).to_have_count(0)
    pg2.goto(URL + "/#/auftraege"); pg2.wait_for_selector("#au-suche")
    expect(pg2.locator("text=＋ Auftrag")).to_have_count(0)      # Auftragskette Stufe 1 (19.12.2026, gewollte Änderung): ohne die Tätigkeit „Aufträge“ gibt es den Knopf nicht mehr (bisher: Meldung „nicht freigegeben“)

    # --- Service-Assistant-Datenbank
    pg.goto(URL + "/#/einstellungen/uebernahme")
    pg.locator("#sa-datei").set_input_files(os.path.join(BSP, "sa_beispiel.enc")); pg.locator("#sa-pw").fill("falsch")
    # ein Abgleich zeichnet die Seite neu: gewählte Datei, Passwort und Ergebnis dürfen dabei nicht verloren gehen (CI 17.12.2026)
    pg.evaluate("async () => { const k = await import('./js/kern.js'); k.UI.neuZeichnen(); }"); pg.wait_for_timeout(300)
    pg.click("text=Prüfen")
    expect(pg.locator("#sainfo .fehler", has_text="Passwort ist falsch")).to_be_visible(timeout=20000)
    pg.locator("#sa-pw").fill("Test-Passwort1!"); pg.click("text=Prüfen")
    expect(pg.locator("#sainfo", has_text="2 Anlagen")).to_be_visible(timeout=20000)
    pg.evaluate("async () => { const k = await import('./js/kern.js'); k.UI.neuZeichnen(); }"); pg.wait_for_timeout(300)
    expect(pg.locator("#sainfo", has_text="2 Anlagen")).to_be_visible()
    pg.click("#sajetzt"); expect(pg.locator("#sainfo .ok, .toast", has_text="Übernommen").first).to_be_visible(timeout=20000); time.sleep(2)   # Meldung in der Karte oder als Hinweis (die Karte wird beim Abgleich neu gezeichnet)
    pg.goto(URL + "/#/qr/ABCDEFGHJKLMNPQR"); time.sleep(0.8)
    expect(pg.locator(".pfad", has_text="Verwaltung Ihmeplatz")).to_be_visible()
    pg.goto(URL + "/#/anlage/sa-a1/technik/gruppen"); expect(pg.locator("#at-matrix .mkopf", has_text="Flur EG")).to_be_visible()

    # --- Dokumentversionen
    open(os.path.join(TMP, "plan.pdf"), "wb").write(b"%PDF-1.4 Plan A")
    pg.goto(URL + "/#/anlage/a1/dokumente"); pg.click('#doktab [data-dt="dok"]')   # seit 13.12.2026 eigener Reiter „Dateien“
    with pg.expect_file_chooser() as fc: pg.click("text=＋ Dateien hochladen")
    fc.value.set_files(os.path.join(TMP, "plan.pdf")); d = pg.locator("dialog[open]"); d.locator("#f-kat").select_option("Plan"); d.locator("#f-rev").fill("A"); n0 = pg.evaluate(DATEIEN); ok(pg); hochgeladen(pg, n0)
    pg.goto(URL + "/#/anlage/a1/uebersicht"); pg.goto(URL + "/#/anlage/a1/dokumente")
    expect(pg.locator("td", has_text="A").first).to_be_visible()
    open(os.path.join(TMP, "plan2.pdf"), "wb").write(b"%PDF-1.4 Plan B")
    with pg.expect_file_chooser() as fc: pg.click("text=Neue Version")
    fc.value.set_files(os.path.join(TMP, "plan2.pdf")); pg.locator("dialog[open] #f-rev").fill("B"); n0 = pg.evaluate(DATEIEN); ok(pg); hochgeladen(pg, n0)
    pg.goto(URL + "/#/anlage/a1/uebersicht"); pg.goto(URL + "/#/anlage/a1/dokumente")
    expect(pg.locator('[data-c="dokAlte"]')).to_be_visible(); pg.locator('[data-c="dokAlte"]').check(); time.sleep(1)
    expect(pg.locator(".marke", has_text="ersetzt")).to_be_visible()

    # --- Design
    pg.goto(URL + "/#/einstellungen/darstellung")
    pg.locator('[data-c="gtDesign"][data-k="modus"]').select_option("dunkel")
    assert pg.evaluate("document.documentElement.dataset.modus") == "dunkel"
    pg.locator('[data-c="gtDesign"][data-k="modus"]').select_option("")
    b.close()

print("Fehler:", "keine" if not fehler else "\n".join(fehler))
sys.exit(1 if fehler else 0)
