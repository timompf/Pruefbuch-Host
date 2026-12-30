"""Browsertest 4 (Version 1.2): Aufträge mit Positionen und Verlauf, Auftragsliste, Übersicht mit Ansprechpartner/Intervall/Sortierung,
Listen und Auswertungen (Druck, CSV), Kalender mit eigenem Termin, Statistik, Steuergruppe mit Einheiten und funktionaler Kette,
Primärleitungen und Melderalter schnell, Matrixfilter, Akku-Referenzwerte, Aufbewahrung, Geräteverwaltung mit Fernlöschung, Offline-Frist.
Aufruf: python tests/browser_neu12.py http://localhost:8094   (Server mit leerem Datenordner)"""
import sys, time, os, json, urllib.request
from playwright.sync_api import sync_playwright, expect
from vorgang_hilfe import unterschrift_spaeter, beispielbestand   # 16.12.2026 (2.8)

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8094"
BSP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten")
fehler = []
def ok(pg): pg.locator("dialog[open] button[value=ok]").last.click()
def frei(pg, aid=None):
    """Lastenheft 16.12.2026 (1.0): Anlagentechnik nur über einen Vorgang – Test als Administrator mit „ohne Vorgang ändern“ (aid: sonst die Anlage der Adresse)"""
    pg.evaluate("async aid => { aid = aid || location.hash.split('/')[2]; (await import('./js/anlage.js')).ohneVorgangFreigeben(aid); (await import('./js/kern.js')).UI.neuZeichnen(); }", aid)
def abschluss_oeffnen(pg):
    """Abschluss der laufenden Wartung: seit dem Lastenheft 16.12.2026 (1.0a) hängt sie an einem internen Auftrag, „Abschluss“ ist ein Abschnitt der Phase"""
    pg.wait_for_function("() => location.hash.includes('/phase-')")
    pg.evaluate("() => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/abschluss'); }"); pg.wait_for_selector("#ab-zustand")

def api(pfad, daten=None, token=None):
    r = urllib.request.Request(URL + "/api/" + pfad, data=json.dumps(daten).encode() if daten is not None else None, method="POST" if daten is not None else "GET")
    r.add_header("Content-Type", "application/json")
    if token: r.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")

def neue_seite(ctx, name):
    pg = ctx.new_page()
    pg.on("console", lambda m: fehler.append(f"{name} console: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.on("pageerror", lambda e: fehler.append(f"{name} pageerror: {e}"))
    return pg

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1500, "height": 950}, accept_downloads=True)
    pg = neue_seite(ctx, "admin")
    pg.goto(URL)
    pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    beispielbestand(pg, os.path.join(BSP, "beispielbestand.json")); pg.reload(); pg.wait_for_selector("#haupt")

    # Zusatzdaten über die Schnittstelle: Steuergruppe mit 3 Einheiten, Netzteil mit Referenzwerten
    s, x = api("anmelden", {"login": "anna", "passwort": "geheim123", "geraet": "Testskript"}); T = x["token"]
    s, x = api("daten/a1", token=T); a1 = x["d"]
    netz = a1.get("netz") or []
    netz.append({"id": "nref", "ort": "Referenz-NT", "anz": "2", "ah": "12", "ub": "24", "din": "30", "einbau": "2025-02-01", "ref": {"ir": "100", "ul": "27,3", "datum": "2025-02-10"}})
    s, x = api("sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": 0, "felder": {
        "steuer": [{"id": "s1", "gruppe": "SG 1", "art": "Brandschutzklappe", "anz": "3", "orte": "Klappe Flur\nKlappe Treppe\nKlappe Keller"}],
        "netz": netz}}]}, T)
    assert not x["fehler"], x
    pg.goto(URL + "/#/einstellungen/abgleich"); pg.click("text=Alles neu vom Server laden"); time.sleep(2)

    # Übersicht: Ansprechpartner, Intervall, offene Aufträge, Sortierung
    pg.goto(URL + "/#/")
    expect(pg.locator("th", has_text="Intervall")).to_be_visible()
    expect(pg.locator("td", has_text="Monate").first).to_be_visible()
    pg.locator('select[data-c="ueSort"]').select_option("faellig"); time.sleep(0.3)
    expect(pg.locator('select[data-c="ueSort"]')).to_have_value("faellig")

    # Auftrag mit Positionen, eindeutiger Nummer und Verlauf
    pg.goto(URL + "/#/anlage/a1/notizen")
    pg.click("text=＋ Auftrag"); d = pg.locator("dialog[open]")
    d.locator("#f-nummer").fill("AU-2026-001"); d.locator("#f-titel").fill("Melder MG 2 tauschen")
    d.locator("#au-posneu").click(); d.locator("#au-posneu").click()
    d.locator('[data-pos="0"][data-f="anz"]').fill("4"); d.locator('[data-pos="0"][data-f="artikel"]').fill("Rauchmelder O200")
    d.locator('[data-pos="1"][data-f="anz"]').fill("1,5"); d.locator('[data-pos="1"][data-f="einheit"]').select_option("h"); d.locator('[data-pos="1"][data-f="artikel"]').fill("Montage")
    ok(pg); expect(pg.locator("td", has_text="Rauchmelder O200")).to_be_visible()
    pg.click("text=＋ Auftrag"); d = pg.locator("dialog[open]")
    d.locator("#f-nummer").fill("au-2026-001"); d.locator("#f-titel").fill("Doppelt"); ok(pg)
    expect(pg.locator("dialog[open] .fehler", has_text="gibt es schon")).to_be_visible()
    pg.locator("dialog[open] [data-zu]").first.click()
    pg.locator('[data-a="auftragBearb"]').first.click(); d = pg.locator("dialog[open]")
    d.locator("#f-status").select_option("Beauftragt"); ok(pg)
    pg.locator('[data-a="auftragBearb"]').first.click()
    expect(pg.locator("dialog[open] li", has_text="Beauftragt")).to_be_visible()
    pg.locator("dialog[open] [data-zu]").first.click()
    pg.goto(URL + "/#/auftraege")
    expect(pg.locator("td", has_text="AU-2026-001")).to_be_visible()
    pg.goto(URL + "/#/")
    expect(pg.locator("a.marke.gelb[title='offene Aufträge']").first).to_be_visible()

    # Listen und Auswertungen
    pg.goto(URL + "/#/listen")
    for v in ["maengel", "wartung", "auftraege", "ungeprueft", "meldertausch", "akkutausch", "protokolle"]:
        pg.locator('select[data-c="liBericht"]').select_option(v); time.sleep(0.2)
        expect(pg.locator("h1", has_text="Listen und Auswertungen")).to_be_visible()
    pg.locator('select[data-c="liBericht"]').select_option("auftraege")
    expect(pg.locator("td", has_text="AU-2026-001")).to_be_visible()
    with pg.expect_download() as dl: pg.click("text=CSV-Datei")
    inhalt = open(dl.value.path(), encoding="utf-8-sig").read()
    assert "AU-2026-001" in inhalt and ";" in inhalt, inhalt[:200]
    pg.locator('select[data-c="liBericht"]').select_option("ungeprueft")
    expect(pg.locator("p b", has_text="noch nicht geprüft")).to_be_visible()
    pg.click("text=Drucken"); time.sleep(0.5)

    # Kalender mit eigenem Termin
    pg.goto(URL + "/#/kalender")
    pg.click(".titelzeile >> text=＋ Termin"); d = pg.locator("dialog[open]")
    d.locator("#te-titel").fill("Schulung Hekatron"); ok(pg)
    expect(pg.locator(".kterm.eigen", has_text="Schulung Hekatron")).to_be_visible()
    pg.goto(URL + "/#/termine")
    expect(pg.locator("b", has_text="Schulung Hekatron")).to_be_visible()

    # Statistik
    pg.goto(URL + "/#/statistik")
    expect(pg.locator(".kachel", has_text="Anlagen")).to_be_visible()
    expect(pg.locator(".kachel", has_text="offene Aufträge")).to_contain_text("1")

    # Primärleitungen, Melderalter, Matrixfilter
    pg.goto(URL + "/#/anlage/a1/technik/gruppen"); frei(pg, "a1")
    # seit 13.12.2026: Gruppen wählen (MG von – bis), dann Sammelaktion – keine Textzeilen „Ring 1 = 1-12“ mehr
    pg.fill("#mg-von", "99"); pg.click('[data-a="mgBereich"]'); expect(pg.locator(".toast", has_text="gibt es keine Meldegruppe")).to_have_count(1)
    pg.fill("#mg-von", "1"); pg.fill("#mg-bis", "2"); pg.click('[data-a="mgBereich"]'); pg.click('#mg-auswahl [data-w="ring"]')
    pg.locator("dialog[open] #ma-ring").select_option(label="anderer Wert …"); pg.locator("dialog[open] #ma-ring").fill("Ring A"); ok(pg)
    expect(pg.locator("#mx-k-ring", has_text="Ring A")).to_be_visible()   # seit 20.12.2026: Primärleitungen als Vorschau-Kachel unter der Matrix
    pg.click('[data-a="mgKeine"]'); pg.fill("#mg-von", "1"); pg.fill("#mg-bis", ""); pg.click('[data-a="mgBereich"]'); pg.click('#mg-auswahl [data-w="alter"]'); d = pg.locator("dialog[open]")
    d.locator("#ma-monat").select_option("03"); d.locator("#ma-jahr").fill("2199"); ok(pg)
    expect(pg.locator("dialog[open] .fehler")).to_be_visible()
    d.locator("#ma-jahr").fill("2024"); ok(pg)
    pg.click("#mx-k-alter"); expect(pg.locator("dialog[open] #mx-alter tbody tr", has_text="2024").first).to_be_visible(); pg.click("dialog[open] footer button")   # seit 20.12.2026 steht das Melderalter in der Übersicht unter der Matrix (nicht mehr als Spalte rechts)
    pg.goto(URL + "/#/anlage/a1/matrix")
    pg.locator("#sm-st").fill("Klappe"); time.sleep(0.6)   # 16.12.2026 (3.3): neue Steuermatrix, Filter nach Steuergruppe
    expect(pg.locator("#sm-liste .sm-gruppe")).to_have_count(1)
    pg.locator("#sm-st").fill("gibtsnicht"); time.sleep(0.6)
    expect(pg.locator("#sm-liste .sm-gruppe")).to_have_count(0); expect(pg.locator("#sm-kein")).to_be_visible()
    pg.locator("#sm-st").fill(""); time.sleep(0.6)

    # Wartung: Steuergruppe mit Einheiten, funktionale Kette, Referenzwerte
    pg.goto(URL + "/#/anlage/a1"); pg.click("#an-vorgang > summary"); pg.click('#an-vorgang [data-art="Wartung"]'); ok(pg)
    pg.click(".seitenmenue >> text=Steuergruppen")
    pg.locator('[data-a="prSgAuf"]').first.click()   # 16.12.2026 (3.2 B2): Einheiten erst mit ⌄
    expect(pg.locator(".einheiten tr")).to_have_count(3)
    pg.locator('[data-c="prSteuerE"][data-n="2"]').select_option("Defekt"); time.sleep(0.3)
    expect(pg.locator(".punkt.mangel", has_text="SG 1")).to_be_visible()
    pg.click("text=Offene Einheiten: Geprüft"); time.sleep(0.3)
    pg.locator('[data-c="prSteuerKette"]').check(); time.sleep(0.3)
    pg.click(".seitenmenue >> text=Netzteile")
    expect(pg.locator(".vergleich", has_text="Referenz Inbetriebnahme").first).to_be_visible()
    pg.locator('[id="nt-nref-ir"]').fill("150"); pg.locator('[id="nt-nref-ir"]').blur(); time.sleep(0.5)
    expect(pg.locator(".vergleich b.rot", has_text="weicht um 50 %")).to_be_visible()
    abschluss_oeffnen(pg)
    pg.locator("#ab-zustand").select_option("Eingeschränkt funktionsfähig"); time.sleep(0.3)
    pg.click("text=Prüfung abschließen"); ok(pg); unterschrift_spaeter(pg)
    fr = pg.frame_locator("iframe.protokoll")
    expect(fr.locator("text=Klappe Treppe: Defekt").first).to_be_visible()
    expect(fr.locator("text=Funktionale Kette vollständig geprüft")).to_be_visible()
    pg.goto(URL + "/#/anlage/a1/maengel")
    expect(pg.locator("td", has_text="Einheit 2 (Klappe Treppe): Defekt")).to_be_visible()
    pg.goto(URL + "/#/anlage/a1/technik/steuer")
    pg.locator("#sg-uebersicht .sl-kopf").first.click()   # 29.12.2026: Übersicht statt Karten, Einzelheiten aufklappen
    expect(pg.locator("#sg-uebersicht .sl-mehr dd", has_text="zuletzt").first).to_be_visible()

    # Begleitung Sachverständigenabnahme (Teil F, 19.12.2026: Abnahme und SV-Begleitung sind ein Schritt): Mängel mit Herkunft „Sachverständigenprüfung“
    pg.goto(URL + "/#/anlage/a1")
    pg.click("#an-vorgang > summary"); pg.click('#an-vorgang [data-art="instandsetzung"]'); d = pg.locator("dialog[open]")
    d.locator("#f-art").select_option("abnahme"); d.locator("#f-titel").fill("Prüfung durch Sachverständigen"); ok(pg)
    pg.locator("#es-svName").fill("Dipl.-Ing. Muster, TÜV"); pg.locator("#es-svName").blur()
    pg.locator("#es-svDatum").fill("2026-12-10"); pg.locator("#es-svDatum").blur()   # Teil F: der eine Schritt verlangt wie die Abnahme auch das Datum des SV-Berichts
    pg.locator("#es-svErgebnis").select_option("geringfügige Mängel")
    # 1.9.0: Mängel aus dem SV-Bericht im Abschnitt „Mängel“ der Phase (statt Textfeld „Neue Mängel“)
    pg.click('#ph-abschnitte a[data-abschnitt="maengel"]'); pg.click('[data-a="phMangel"]')   # Mängel in der Leiste links (bis 20.12.2026 unter „Mehr“)
    pg.locator("dialog[open] #f-text").fill("Laufkarte MG 2 veraltet"); ok(pg)
    expect(pg.locator("#ph-maengel")).to_contain_text("Laufkarte MG 2 veraltet")
    pg.click('#ph-abschnitte a[data-abschnitt="bericht"]'); pg.wait_for_selector("#esf")
    pg.click("text=Techniker unterschreibt")
    c = pg.locator("dialog[open] canvas"); bx = c.bounding_box()
    pg.mouse.move(bx["x"] + 20, bx["y"] + 40); pg.mouse.down(); pg.mouse.move(bx["x"] + 200, bx["y"] + 80, steps=8); pg.mouse.up(); ok(pg)
    pg.click("[data-a=\"esAbschluss\"]"); ok(pg)
    expect(pg.frame_locator("iframe.protokoll").locator("text=Mängel aus dem SV-Bericht")).to_be_visible()
    pg.goto(URL + "/#/anlage/a1/maengel")
    expect(pg.locator("tr", has_text="Laufkarte MG 2 veraltet").locator(".marke.blau", has_text="Sachverständigenprüfung")).to_be_visible()

    # Automatisch abmelden ist je Gerät einstellbar
    pg.goto(URL + "/#/einstellungen")
    pg.locator('select[data-c="gtSperre"]').select_option("15")
    assert pg.evaluate("() => localStorage.getItem('servicebuch-sperre')") == "15"
    pg.locator('select[data-c="gtSperre"]').select_option("0")

    # Aufbewahrung: Anlage mit jungem Protokoll nicht löschbar, ehemalig setzen
    pg.goto(URL + "/#/anlage/a1")
    pg.click("#an-kennzahlen .st-mehr > summary"); pg.click("text=Anlage löschen")
    expect(pg.locator("dialog[open]", has_text="10 Jahre aufbewahrt")).to_be_visible()
    ok(pg)

    # Geräte: zweites Gerät des Admins wird ferngelöscht
    ctx2 = b.new_context(viewport={"width": 1200, "height": 900})
    pg2 = neue_seite(ctx2, "tablet")
    pg2.goto(URL); pg2.fill("#f-login", "anna"); pg2.fill("#f-passwort", "geheim123"); pg2.locator("form button.primaer").click()
    expect(pg2.locator("h1", has_text="Mein Bereich")).to_be_visible(); time.sleep(2)
    pg.goto(URL + "/#/einstellungen/geraete")   # 20.12.2026 (gewollt): Geräte stehen gesammelt unter „Geräte & Abgleich“
    expect(pg.locator("h3", has_text="Angemeldete Browser und Geräte")).to_be_visible(); pg.wait_for_selector("#bn-geraete table")
    n = pg.locator('[data-a="gtFernLoeschen"]').count()
    assert n >= 2, n
    pg.locator('[data-a="gtFernLoeschen"]').last.click(); ok(pg)   # ältestes fremdes Gerät (Testskript) – danach das Tablet
    time.sleep(0.5)
    pg.locator('[data-a="gtFernLoeschen"]').first.click(); ok(pg)
    expect(pg.locator(".marke.rot", has_text="wird gelöscht").first).to_be_visible()
    # 20.12.2026: Abgleich anstoßen statt neu laden. Der Takt des Tablets (20 s) kann die Fernlöschung schon bemerkt und die Seite mit dem Hinweis
    # neu geladen haben; ein weiteres reload() verwarf dann den Hinweis (einmalig in sessionStorage) – der Test wackelte.
    try:
        pg2.evaluate("() => { if (!document.querySelector('#f-login')) dispatchEvent(new Event('online')); }")
    except Exception:
        pass   # Seite lädt gerade selbst neu (Fernlöschung schon bemerkt)
    expect(pg2.locator("body", has_text="vom Administrator abgemeldet").first).to_be_visible(timeout=15000)
    expect(pg2.locator("#f-login")).to_be_visible()
    leer = pg2.evaluate("() => new Promise(r => { const q = indexedDB.open('bma-servicebuch'); q.onsuccess = () => { const db = q.result; try { const t = db.transaction('daten').objectStore('daten').count(); t.onsuccess = () => r(t.result); } catch (e) { r(0); } }; q.onerror = () => r(0); })")
    assert leer == 0, leer

    # Offline-Frist: Kontaktzeit künstlich 30 Tage zurücksetzen → Offline-Anmeldung verweigert
    pg.goto(URL + "/#/einstellungen/geraet"); time.sleep(0.5)
    pg.evaluate("""() => new Promise(r => { const q = indexedDB.open('bma-servicebuch'); q.onsuccess = () => { const db = q.result, t = db.transaction('meta', 'readwrite'), s = t.objectStore('meta');
      const g = s.get('offline'); g.onsuccess = () => { const o = g.result || {}; for (const k in o) o[k].kontakt = Date.now() - 30 * 86400000; s.put(o, 'offline'); t.oncomplete = () => r(1); }; }; })""")
    pg.click('[data-a="abmelden"]'); time.sleep(0.5)
    if pg.locator("dialog[open]").count(): ok(pg)
    expect(pg.locator("#f-login")).to_be_visible()
    ctx.set_offline(True)
    pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.locator("form button.primaer").click()
    expect(pg.locator(".fehler", has_text="Tage nach dem letzten Kontakt")).to_be_visible(timeout=8000)
    ctx.set_offline(False)
    b.close()

fehler = [f for f in fehler if "Keine Verbindung" not in f and "410" not in f and "401" not in f]
print("Fehler:", "keine" if not fehler else "\n".join(fehler))
sys.exit(1 if fehler else 0)
