"""Browsertest 2: Datenübernahme Prüfbuch, Melder-Import (Esser, Hekatron), Ereignisspeicher in der Prüfung, Inbetriebnahme,
Einsatz mit Unterschrift, RWA-Wartung mit Geräteliste, Rollen, Offline-Betrieb und gleichzeitige Änderungen.
Aufruf: python tests/browser_weitere.py http://localhost:8092   (Server mit leerem Datenordner)"""
import sys, re, time, json, os, urllib.request
from playwright.sync_api import sync_playwright, expect
from vorgang_hilfe import frei, vorgang_id, abschnitt, zentrale, unterschrift_spaeter

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8092"
BSP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten")
fehler = []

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

def ok(pg):
    pg.locator("dialog[open] button[value=ok]").last.click()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1400, "height": 900})
    pg = seite(ctx, "admin")
    pg.goto(URL)
    pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()

    # --- Datenübernahme
    pg.goto(URL + "/#/einstellungen/uebernahme")
    with pg.expect_file_chooser() as fc: pg.click("text=Sicherung wählen …")
    fc.value.set_files(os.path.join(BSP, "pruefbuch_sicherung.json"))
    expect(pg.locator("#ubinfo", has_text="2 Anlagen")).to_be_visible()
    pg.click("#ubjetzt")
    expect(pg.locator("#ubinfo", has_text="Übernommen")).to_be_visible()
    time.sleep(2)
    pg.goto(URL + "/#/")
    expect(pg.locator("a", has_text="BMA Haus A")).to_be_visible()
    expect(pg.locator("table.k-ue .q.ok").first).to_be_visible()          # Q1 aus dem Quartalsstand
    pg.goto(URL + "/#/anlage/a1/maengel")
    expect(pg.locator("td", has_text="Melder verschmutzt")).to_be_visible()
    pg.click('[data-a="fotoZeigen"]'); expect(pg.locator("dialog[open] img.foto-gross")).to_be_visible(); pg.keyboard.press("Escape")

    # --- Melder-Import Esser (neue Anlage aus Übernahme: a1 hat Gruppen 1,2 → Esser ergänzt 3; Hekatron 10, 11)
    pg.goto(URL + "/#/anlage/a1/technik"); frei(pg, "a1")
    pg.click("text=Melder importieren")
    pg.set_input_files("#mi-datei", os.path.join(BSP, "esser_meldergruppen.csv"))
    expect(pg.locator("#mi-vorschau", has_text="Esser")).to_be_visible()
    expect(pg.locator("#mi-vorschau", has_text="kein Brandmelder")).to_be_visible()
    ok(pg)
    expect(pg.locator("#at-matrix .mkopf", has_text="Technik").first).to_be_visible()
    pg.click("text=Melder importieren")
    pg.set_input_files("#mi-datei", os.path.join(BSP, "hekatron_subscriber.csv"))
    expect(pg.locator("#mi-vorschau", has_text="Hekatron")).to_be_visible()
    ok(pg)
    expect(pg.locator('#at-matrix .mzeile[data-mg="10"]').first).to_be_visible()

    # --- Wartung mit Ereignisspeicher
    pg.click("text=Wartung / Inspektion starten"); ok(pg)
    pg.click(".seitenmenue >> text=Melderprüfung")
    pg.click("text=Geprüfte Melder aus Ereignisspeicher")
    # Die Beispieldatei trägt ein festes Datum (04.12.); übernommen werden nur Ereignisse der Wartungstage → Datum auf heute setzen
    import time as _t, tempfile as _tf
    heute_csv = os.path.join(_tf.mkdtemp(), "esser_ereignisspeicher.csv")
    open(heute_csv, "wb").write(open(os.path.join(BSP, "esser_ereignisspeicher.csv"), "rb").read().replace(b"04.12.", _t.strftime("%d.%m.").encode()))
    pg.set_input_files("#ei-datei", heute_csv)
    expect(pg.locator("#ei-info", has_text="Esser Ereignisspeicher")).to_be_visible()
    ok(pg)
    expect(pg.locator('[data-k="1/3"]')).to_have_class(re.compile("ok"))
    expect(pg.locator('[data-k="3/1"]')).to_have_class(re.compile("ok"))
    abschnitt(pg, "abschluss")
    expect(pg.locator("text=Ereignisabgleich")).to_be_visible()
    pg.locator("#ab-zustand").select_option("Voll funktionsfähig")
    pg.click("text=Prüfung abschließen"); ok(pg); unterschrift_spaeter(pg)
    expect(pg.locator("iframe.protokoll")).to_be_visible()
    expect(pg.frame_locator("iframe.protokoll").locator("text=aus Schnittstelle/Ereignisspeicher übernommen")).to_be_visible()

    # --- Inbetriebnahme
    pg.goto(URL + "/#/anlage/a1")
    pg.click(".knopfreihe >> text=Inbetriebnahme"); zentrale(pg); ok(pg)
    expect(pg.locator("h3", has_text="Angaben zur Anlage")).to_be_visible()
    pg.locator('select[data-id="k01"]').select_option(index=1)
    abschnitt(pg, "pruefpunkte"); pg.click("#ph-inhalt .seitenmenue >> text=Zentrale")   # 16.12.2026 (1.0a): IBN als Phase, Katalog unter „Prüfpunkte“
    pg.click("text=Alle offenen Prüfpunkte: OK")
    pg.locator('[data-a="ibOk"][data-e="Nicht OK"]').first.click()
    abschnitt(pg, "bericht")
    pg.locator("#ia-ergebnis").select_option(index=1)
    expect(pg.locator("text=Mängel, die beim Abschließen angelegt werden (1)")).to_be_visible()
    pg.click("text=Inbetriebnahme abschließen"); ok(pg)
    expect(pg.locator("#ib-protokoll")).to_be_visible()   # 16.12.2026 (2.6, E1): Protokoll ist das Dokument der IBN

    # --- Einsatz mit Unterschrift und Mangel freimelden
    pg.goto(URL + "/#/anlage/a1")
    pg.click(".knopfreihe >> text=Einsatz")
    pg.locator("dialog[open] #f-titel").fill("Melder MG 1 getauscht"); ok(pg)
    pg.fill("#es-arbeiten", "Melder 3 in MG 1 getauscht"); pg.locator("#es-arbeiten").blur()
    pg.locator('[data-c="esMangel"]').first.check()
    pg.click("text=Techniker unterschreibt")
    c = pg.locator("dialog[open] canvas")
    bx = c.bounding_box()
    pg.mouse.move(bx["x"] + 20, bx["y"] + 40); pg.mouse.down(); pg.mouse.move(bx["x"] + 200, bx["y"] + 80, steps=8); pg.mouse.up()
    ok(pg)
    pg.click("text=Abschließen"); ok(pg)
    expect(pg.frame_locator("iframe.protokoll").locator("text=Behobene Mängel")).to_be_visible()

    # --- RWA-Wartung mit Geräteliste
    pg.goto(URL + "/#/anlage/a2/technik"); frei(pg, "a2")
    pg.click(".unterreiter >> text=Geräte")
    pg.click("text=＋ Gerät")
    pg.locator("dialog[open] #f-rwa-gbez").fill("Antrieb Dach"); ok(pg)
    pg.click("text=Wartung / Inspektion starten"); ok(pg)
    pg.click(".seitenmenue >> text=Geräteprüfung")
    pg.locator('select[data-c="prGeraet"]').first.select_option("Austausch erforderlich")
    abschnitt(pg, "abschluss")
    pg.locator("#ab-zustand").select_option("Eingeschränkt funktionsfähig")
    pg.click("text=Prüfung abschließen"); ok(pg); unterschrift_spaeter(pg)
    expect(pg.frame_locator("iframe.protokoll").locator("td", has_text="Antrieb Dach").first).to_be_visible()
    pg.screenshot(path="/tmp/sb_rwa.png", full_page=False)

    # --- Rollen: Techniker anlegen, anmelden, Rechte prüfen
    time.sleep(2)
    s, x = api("anmelden", {"login": "anna", "passwort": "geheim123"})
    tok = x["token"]
    s, x = api("benutzer", {"login": "tom", "name": "Tom Technik", "rolle": "Techniker", "passwort": "start1234"}, tok)
    assert s == 200, x
    s, x = api("anmelden", {"login": "tom", "passwort": "start1234"})
    t2 = x["token"]
    s, x = api("sync?seit=0", token=t2); assert s == 403 and x.get("wechseln"), (s, x)       # erst eigenes Passwort
    s, x = api("passwort", {"alt": "start1234", "neu": "tomtom123"}, t2); t2 = x["token"]
    s, x = api("sync", {"aenderungen": [{"id": "listen", "art": "einstellung", "basis": 0, "felder": {"zone": ["X"]}}]}, t2)
    assert x["fehler"] and x["fehler"][0]["code"] == 403, x
    s, x = api("sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": 0, "weg": True}]}, t2)
    assert x["fehler"] and x["fehler"][0]["code"] == 403, x                                  # Techniker darf keine Anlage löschen
    s, x = api("benutzer", token=t2); assert s == 403
    # abgeschlossene Prüfung unveränderlich
    s, x = api("sync?seit=0", token=tok)
    pr = [e for e in x["eintraege"] if e["art"] == "pruefung" and e["d"].get("status") == "abgeschlossen" and not e["d"].get("importiert")][0]
    s, x = api("sync", {"aenderungen": [{"id": pr["id"], "art": "pruefung", "basis": pr["v"], "felder": {"zustand": "geändert"}}]}, tok)
    assert x["fehler"] and x["fehler"][0]["code"] == 409, x

    # --- Offline und gleichzeitige Änderung (zwei Geräte)
    ctx2 = b.new_context(viewport={"width": 1200, "height": 850})
    pg2 = seite(ctx2, "tom")
    pg2.goto(URL); pg2.fill("#f-login", "tom"); pg2.fill("#f-passwort", "tomtom123"); pg2.click("button:has-text('Anmelden')"); pg2.locator("h1", has_text="Mein Bereich").wait_for(); pg2.goto(URL + "/#/")
    expect(pg2.locator("a", has_text="BMA Haus A")).to_be_visible()
    expect(pg2.locator('[data-a="neueAnlage"]')).to_be_visible()
    time.sleep(1.5)
    ctx.set_offline(True); ctx2.set_offline(True)
    for pgx, wert in ((pg, "Keller links"), (pg2, "Keller rechts")):
        pgx.goto(URL + "/#/anlage/a1")
        pgx.click("text=Bearbeiten >> nth=2") if False else pgx.click('[data-a="anlageBearb"]')
        pgx.locator("dialog[open] #f-standort").fill(wert); ok(pgx)
        expect(pgx.locator("dd", has_text=wert)).to_be_visible()
    expect(pg.locator("#chip")).to_contain_text("Server nicht erreichbar")   # Liste 14.12.2026 (A1): ohne Netz ist der Chip rot, nicht mehr „Offline“ (grau nur ohne eingetragenen Server)
    pg.reload()                                                        # Neustart ohne Netz (Service Worker)
    expect(pg.locator("dd", has_text="Keller links")).to_be_visible()
    ctx.set_offline(False); pg.evaluate("dispatchEvent(new Event('online'))"); time.sleep(2.5)
    ctx2.set_offline(False); pg2.evaluate("dispatchEvent(new Event('online'))"); time.sleep(2.5)
    pg.click("#chip"); time.sleep(2)
    expect(pg.locator("dd", has_text="Keller rechts")).to_be_visible(timeout=10000)      # spätere Änderung gewinnt
    pg.goto(URL + "/#/einstellungen/konflikte")   # seit 20.12.2026 eigener Reiter „Gleichzeitige Änderungen“
    expect(pg.locator("td", has_text="standort")).to_be_visible()
    pg.screenshot(path="/tmp/sb_server.png", full_page=True)

    # --- Mobil
    m = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pm = seite(m, "mobil")
    pm.goto(URL); pm.fill("#f-login", "tom"); pm.fill("#f-passwort", "tomtom123"); pm.click("button:has-text('Anmelden')"); pm.locator("h1", has_text="Mein Bereich").wait_for(); pm.goto(URL + "/#/")
    expect(pm.locator("a", has_text="BMA Haus A")).to_be_visible()
    pm.goto(URL + "/#/anlage/a1/technik"); time.sleep(0.5)
    pm.screenshot(path="/tmp/sb_mobil.png", full_page=False)
    b.close()

print("Fehler:", fehler or "keine")
sys.exit(1 if fehler else 0)
