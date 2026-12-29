"""Browsertest: Einrichtung, Anlage anlegen, Meldegruppen, Wartung mit Melder-Matrix, Abschluss, Protokoll.
Aufruf: python tests/browser_ablauf.py http://localhost:8091   (Server mit leerem Datenordner)"""
import sys, re, time
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8091"
fehler = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1400, "height": 900}, locale="de-DE")
    pg = ctx.new_page()
    pg.on("console", lambda m: fehler.append("console: " + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: fehler.append("pageerror: " + str(e)))
    pg.goto(URL)
    # Einrichtung
    pg.fill("#f-name", "Erika Muster"); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", "geheim123")
    pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    # Kunde / Anlage
    pg.goto(URL + "/#/"); pg.click("text=＋ Neuer Kunde / neue Anlage")
    d = pg.locator("dialog[open]")
    for k, v in {"k-name": "Stadtwerke Muster", "k-nr": "10001", "k-strasse": "Hauptstr. 1", "k-plz": "30159", "k-ort": "Hannover",
                 "o-name": "Verwaltung", "o-strasse": "Hauptstr. 1", "o-plz": "30159", "o-ort": "Hannover", "o-hname": "Herr Meier", "o-htel": "0511 123",
                 "a-bez": "BMA Verwaltung", "a-anr": "A-1"}.items():
        d.locator("#" + k).fill(v)
    d.locator("#a-vertrag").select_option("Premium")
    d.locator("button[value=ok]").click()
    expect(pg.locator("h1", has_text="BMA Verwaltung")).to_be_visible()
    # Lastenheft 16.12.2026 (1.0): Anlagentechnik nur über einen Vorgang – hier als Administrator „ohne Vorgang ändern“ (Erfassung einer Bestandsanlage)
    pg.evaluate("async () => { const id = location.hash.split('/')[2]; (await import('./js/anlage.js')).ohneVorgangFreigeben(id); (await import('./js/kern.js')).UI.neuZeichnen(); }")
    # Meldegruppen (erster Reiter ist seit 29.12.2026 „Geräte“)
    pg.click('.unterreiter a[href$="/gruppen"]'); pg.click("[data-a=gruppenSchnell]")      # seit 13.12.2026 eine Tabelle statt Textzeilen
    for i, (mg, anz, art, text, ring) in enumerate(((1, 5, "ORM", "Flur EG", "1"), (2, 3, "DKM", "Treppenhaus", "1"), (3, 4, "O/T", "Büros 1.OG", "2"))):
        if i: pg.locator("dialog[open] [data-gsplus]").click()
        z = pg.locator("dialog[open] #gs-zeilen tr").nth(i)
        z.locator('[data-f="mg"]').fill(str(mg)); z.locator('[data-f="anz"]').fill(str(anz)); z.locator('[data-f="art"]').select_option(art); z.locator('[data-f="text"]').fill(text); z.locator('[data-f="ring"]').fill(ring)
    pg.locator("dialog[open] button[value=ok]").click()
    expect(pg.locator("#at-matrix .mkopf", has_text="Flur EG")).to_be_visible()   # seit der Liste vom 13.12.2026: Matrix statt Tabelle
    # Netzteil
    pg.click(".unterreiter >> text=Netzteile und Akkus")
    pg.click("text=＋ Netzteil")
    d = pg.locator("dialog[open]")
    d.locator("#f-ort").fill("BMZ"); d.locator("#f-ah").select_option("12"); d.locator("#f-anz").fill("2"); d.locator('[name="nt-ub"][value="24"]').check()
    d.locator("#f-din").select_option("30"); d.locator("#f-ir").fill("150"); d.locator("#f-ia").fill("600"); d.locator("#f-einbau").fill("2024-03-01")
    d.locator("button[value=ok]").click()
    expect(pg.locator(".sl-name", has_text="BMZ")).to_be_visible()
    # Steuergruppe
    pg.click(".unterreiter >> text=Steuergruppen")
    pg.click("text=＋ Steuergruppe")
    pg.locator("dialog[open] #f-gruppe").fill("Aufzug A")
    pg.locator("dialog[open] button[value=ok]").click()
    # Steuermatrix
    pg.click(".seitenmenue >> text=Anlagentechnik"); pg.click(".unterreiter >> text=Steuermatrix")   # seit der Liste vom 13.12.2026 ein Reiter der Anlagentechnik
    pg.wait_for_selector("#sm-ansicht")   # 16.12.2026 (3.3): Steuermatrix aus Zuordnungen, an der Anlage nur Ansicht und Simulation
    # Wartung starten
    pg.click("#an-haupt")
    pg.locator("dialog[open] button[value=ok]").click()
    expect(pg.locator("h1", has_text="Wartung")).to_be_visible()
    pg.fill("#kf-gruppen", "keine"); pg.locator("#kf-gruppen").blur()
    pg.fill("#kf-zaehler", "1234"); pg.locator("#kf-zaehler").blur()
    pg.click("text=＋ Ab- und Anmeldung")
    # Prüfpunkte
    pg.click(".seitenmenue >> text=Prüfpunkte")
    n = pg.locator('[data-a="prBlockOk"]').count()
    for i in range(n):
        pg.locator('[data-a="prBlockOk"]').nth(i).click()
        time.sleep(0.15)
    pg.locator('select[data-c="prPunkt"]').first.select_option("Defekt")
    # Melderprüfung
    pg.click(".seitenmenue >> text=Melderprüfung")
    pg.locator('[data-a="prGruppeOk"]').first.click()
    pg.locator('[data-k="2/1"]').click()
    # seit 13.12.2026 ohne Vorauswahl: Mangel mit Beschreibung über das Menü (Rechtsklick), Mangel ohne Fenster über zwei Klicks
    expect(pg.locator('input[name=mkm]')).to_have_count(0)
    pg.locator('[data-k="2/2"]').click(button="right"); pg.locator('.kontextmenue [data-mm="e:mangel"]').click()
    d = pg.locator("dialog[open]")
    d.locator("#f-text").fill("Glas gebrochen")
    d.locator("button[value=ok]").click()
    expect(pg.locator('[data-k="2/2"]')).to_have_class(re.compile("mangel"))
    pg.locator('[data-k="3/1"]').click(); expect(pg.locator('[data-k="3/1"]')).to_have_class(re.compile(r"\bok\b"))
    pg.locator('[data-k="3/1"]').click(); expect(pg.locator('[data-k="3/1"]')).to_have_class(re.compile("mangel"))
    expect(pg.locator("dialog[open]")).to_have_count(0)
    # Netzteile
    pg.click(".seitenmenue >> text=Netzteile und Akkus")
    for k, v in {"ul": "27,3", "ua": "26,1", "ir": "150", "ia": "600", "temp": "21"}.items():
        loc = pg.locator(f'[id$="-{k}"][data-k="{k}"]').first
        loc.fill(v); loc.blur(); time.sleep(0.1)
    # Steuergruppen
    pg.click(".seitenmenue >> text=Steuergruppen")
    pg.locator('#sg-pruefung input[data-c="prSgErg"]').first.fill("Geprüft"); pg.keyboard.press("Enter"); time.sleep(0.3)   # 16.12.2026 (3.2 B2): Combobox je Gruppe
    # Abschluss
    # 16.12.2026 (1.0a): die Wartung hängt an einem internen Auftrag – „Abschluss“ ist ein Abschnitt der Phase
    pg.evaluate("() => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/abschluss'); }")
    pg.locator("#ab-zustand").select_option("Voll funktionsfähig")
    pg.locator("#ab-maengel").fill("Feuerwehrlaufkarte veraltet"); pg.locator("#ab-maengel").blur()
    pg.click("text=Prüfung abschließen")
    pg.locator("dialog[open] button[value=ok]").click()
    expect(pg.locator("iframe.protokoll")).to_be_visible()
    fr = pg.frame_locator("iframe.protokoll")
    expect(fr.locator("h1", has_text="Wartungsprotokoll")).to_be_visible()
    expect(fr.locator("text=Glas gebrochen").first).to_be_visible()      # seit 13.12.2026 auch in der Tabelle der Bemerkungen zur Melderprüfung
    pg.screenshot(path="/tmp/sb_protokoll.png", full_page=True)
    # Übersicht: Quartal grün
    pg.goto(URL + "/#/")
    expect(pg.locator("table.k-ue .q.ok").first).to_be_visible()
    pg.screenshot(path="/tmp/sb_uebersicht.png")
    # Mängel
    pg.goto(URL + "/#/maengel")                       # seit 1.5.3: weiter zu Listen › Offene Mängel
    expect(pg.locator("td", has_text="Glas gebrochen")).to_be_visible()
    expect(pg.locator("td", has_text="MG 3 / Melder 1: Mangel bei der Wartung")).to_be_visible()   # per Klick eingetragen: der Mangel entsteht beim Abschließen
    m = pg.locator("table.liste tbody tr").count()
    # Abgleich abwarten
    time.sleep(2.5)
    chip = pg.locator("#chip").inner_text()
    print("Mängel:", m, "| Chip:", chip)
    b.close()

print("Fehler:", fehler or "keine")
sys.exit(1 if fehler else 0)
