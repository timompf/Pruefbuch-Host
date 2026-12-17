"""Browsertest 3 (Plausibilität und Konsistenz): Hinweise mit Bestätigung, ÜE-Block, keine doppelten Mängel in der Folgeprüfung,
Akkutausch- und Meldertausch-Mangel, EMA mit Melderangaben und Übertragungsgerät, Prüfmarken aus dem Prüfbuch, Gerät leeren.
Aufruf: python tests/browser_pruefung2.py http://localhost:8093   (Server mit leerem Datenordner)"""
import sys, re, time, os
from playwright.sync_api import sync_playwright, expect
from vorgang_hilfe import unterschrift_spaeter   # 16.12.2026 (2.8)

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8093"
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

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1400, "height": 950})
    pg.on("console", lambda m: fehler.append("console: " + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: fehler.append("pageerror: " + str(e)))
    pg.goto(URL)
    pg.fill("#f-name", "Paula Prüfer"); pg.fill("#f-login", "paula"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    # Übernahme mit Prüfmarken
    pg.goto(URL + "/#/einstellungen/uebernahme")
    with pg.expect_file_chooser() as fc: pg.click("text=Sicherung wählen …")
    fc.value.set_files(os.path.join(BSP, "pruefbuch_sicherung.json"))
    pg.click("#ubjetzt"); expect(pg.locator("#ubinfo", has_text="Übernommen")).to_be_visible(); time.sleep(2)

    # Anlage a1: Hinweise der Plausibilität (Vertrag Basis mit 2 Terminen bei BMA) und Bestätigung
    pg.goto(URL + "/#/anlage/a1")
    expect(pg.locator("summary", has_text="Plausibilitätsprüfung")).to_be_visible()
    expect(pg.locator("details.plauskarte[open]")).to_be_visible()             # unbestätigte Hinweise sind aufgeklappt
    # seit der Liste vom 13.12.2026: Auswahl (offen, zulässige Abweichung, Mangel, Bemerkung) statt Häkchen
    pg.locator('[data-c="plArt"]').first.select_option("abw"); time.sleep(0.5)
    expect(pg.locator('[data-c="plArt"]').first).to_have_value("abw")
    expect(pg.locator('[data-c="plText"]').first).to_be_visible()
    pg.locator('[data-c="plText"]').first.fill("Jahreswartung nach DIN VDE 0833-1 5.3.2.2 vereinbart"); pg.locator('[data-c="plText"]').first.blur()

    # Netzteil mit überfälligem Akku anlegen
    pg.goto(URL + "/#/anlage/a1/technik/netz")
    # Lastenheft 16.12.2026 (1.0): Anlagentechnik nur über einen Vorgang – hier als Administrator „ohne Vorgang ändern“
    pg.evaluate("async () => { (await import('./js/anlage.js')).ohneVorgangFreigeben('a1'); (await import('./js/kern.js')).UI.neuZeichnen(); }")
    pg.click("text=＋ Netzteil"); d = pg.locator("dialog[open]")
    d.locator("#f-ort").fill("Unterverteiler"); d.locator("#f-ah").select_option("7"); d.locator("#f-anz").fill("2"); d.locator("#f-ub").select_option("24")
    d.locator("#f-din").select_option("72"); d.locator("#f-ir").fill("100"); d.locator("#f-ia").fill("400"); d.locator("#f-einbau").fill("2020-01-15"); ok(pg)
    expect(pg.locator("td", has_text="Akkutausch fällig").first).to_be_visible()

    # Prüfung 1: Q4, Melderprüfung zeigt Prüfmarken Q1 aus dem Prüfbuch
    pg.goto(URL + "/#/anlage/a1"); pg.click("text=Wartung / Inspektion starten"); ok(pg)
    pg.click(".seitenmenue >> text=Melderprüfung")
    expect(pg.locator('[data-k="1/1"]')).to_have_class(re.compile("frueher"))
    expect(pg.locator('[data-k="1/1"] .mzn')).to_have_text("1Q1")      # seit 13.12.2026: Symbol des Meldertyps, darunter Nummer und Stand
    expect(pg.locator('[data-k="1/1"] .mzs svg')).to_have_count(1)
    # ÜE: Abmeldung ohne Zustimmung → Hinweis
    pg.click(".seitenmenue >> text=Kopfdaten")
    pg.click("text=＋ Ab- und Anmeldung")
    expect(pg.locator("#kopfplaus", has_text="Zustimmung des Betreibers")).to_be_visible()
    pg.locator('[data-c="prUeZust"]').check(); time.sleep(0.4)
    expect(pg.locator("#kopfplaus", has_text="Zustimmung des Betreibers")).to_have_count(0)
    pg.locator('[data-c="prUeOhne"]').check(); time.sleep(0.3)
    # Prüfpunkt FBF erneut Defekt (Mangel m2 aus dem Prüfbuch ist noch offen → kein zweiter)
    pg.click(".seitenmenue >> text=Prüfpunkte")
    fbf = pg.locator(".punkt", has=pg.locator(".pname", has_text=re.compile(r"^FBF")))
    fbf.locator("select").select_option("Defekt")
    abschluss_oeffnen(pg)
    pg.locator("#ab-zustand").select_option("Voll funktionsfähig"); time.sleep(0.4)
    expect(pg.locator(".hinweis", has_text="obwohl")).to_be_visible()             # Widerspruch Zustand ↔ Mängel
    pg.click("text=Prüfung abschließen"); ok(pg); unterschrift_spaeter(pg)
    expect(pg.locator("iframe.protokoll")).to_be_visible()
    fr = pg.frame_locator("iframe.protokoll")
    expect(fr.locator("text=Die ÜE wurde nicht abgeschaltet")).to_be_visible()
    expect(fr.locator("text=ESPA 4.4.4").first).to_be_visible()                  # Fremdgeräte-Schnittstelle aus der Übernahme
    pg.goto(URL + "/#/anlage/a1/maengel")
    expect(pg.locator("td", has_text="FBF")).to_have_count(1)                     # kein doppelter Mangel
    expect(pg.locator("td", has_text="Akkutausch überfällig")).to_be_visible()
    expect(pg.locator("td", has_text="Meldertausch überfällig")).to_be_visible()  # Melderalter 05.2017 + 8 Jahre
    n1 = pg.locator("td", has_text="Akkutausch überfällig").count()
    # Prüfung 2 im selben Jahr: Akkutausch-Mangel nicht noch einmal
    pg.goto(URL + "/#/anlage/a1"); pg.click("text=Wartung / Inspektion starten")
    d = pg.locator("dialog[open]"); d.locator("#f-quartal").select_option("3"); d.locator("#f-art").select_option("Inspektion"); ok(pg)
    abschluss_oeffnen(pg); pg.locator("#ab-zustand").select_option("Eingeschränkt funktionsfähig"); time.sleep(0.3)
    pg.click("text=Prüfung abschließen"); ok(pg); unterschrift_spaeter(pg); expect(pg.locator("iframe.protokoll")).to_be_visible()
    pg.goto(URL + "/#/anlage/a1/maengel")
    expect(pg.locator("td", has_text="Akkutausch überfällig")).to_have_count(n1)

    # EMA anlegen, Übertragungsgerät, Melderangaben
    pg.goto(URL + "/#/"); pg.click("text=＋ Neuer Kunde / neue Anlage"); d = pg.locator("dialog[open]")
    for art in ("kunde", "objekt"):      # seit 1.5.4: Kunde und Objekt über das Suchfenster
        d.locator(f'.suchwahl[data-art="{art}"] [data-a="swWahl"]').click(); pg.locator(".sw-treffer").first.click(); time.sleep(0.3)
    d.locator("#a-typ").select_option("EMA"); d.locator("#a-bez").fill("EMA Haus A"); d.locator("#a-vertrag").select_option("Basis"); ok(pg)
    expect(pg.locator("h1", has_text="EMA Haus A")).to_be_visible(); frei(pg)
    pg.click("text=＋ Meldegruppe"); d = pg.locator("dialog[open]")
    expect(d.locator("#f-typ")).to_have_count(0)                                  # keine Brandmelder-Art bei der EMA
    d.locator("#mw-bis").fill("3"); d.locator("#f-text").fill("EG Fenster"); ok(pg)
    pg.locator('#at-matrix [data-a="melderEinzeln"]').first.click(); d = pg.locator("dialog[open]")   # seit der Liste vom 13.12.2026: Klick auf einen Melder der Matrix
    d.locator('[data-m="0"][data-f="atyp"]').fill("Einbruch"); d.locator('[data-m="0"][data-f="mtyp"]').fill("Magnetkontakt"); d.locator('[data-m="0"][data-f="ort"]').fill("Fenster Büro"); ok(pg)
    pg.click(".unterreiter >> text=Übertragungsgerät"); pg.click("text=＋ Übertragungsgerät")
    d = pg.locator("dialog[open]"); d.locator("#f-hersteller").fill("Telenot"); d.locator("#f-typ").fill("ComXline 1516"); ok(pg)
    pg.click("text=Wartung / Inspektion starten"); ok(pg)
    expect(pg.locator(".seitenmenue", has_text="Melderprüfung")).to_be_visible()
    expect(pg.locator("text=Ab- und Anmeldung der Übertragungseinrichtung")).to_be_visible()   # ÜE wegen Übertragungsgerät
    expect(pg.locator("label", has_text="Manuell abzuschaltende Steuerungen")).to_be_visible()  # Kopffelder der EMA
    pg.screenshot(path="/tmp/sb_ema.png")

    # Gerät leeren
    pg.goto(URL + "/#/einstellungen/geraet"); pg.click("text=Abmelden und Daten auf diesem Gerät löschen"); ok(pg)
    expect(pg.locator("button", has_text="Anmelden")).to_be_visible(timeout=10000)
    cnt = pg.evaluate("new Promise(r=>{const q=indexedDB.open('bma-servicebuch');q.onsuccess=()=>{const d=q.result;if(!d.objectStoreNames.contains('daten')){r(0);return}const t=d.transaction('daten').objectStore('daten').count();t.onsuccess=()=>r(t.result)}})")
    assert cnt == 0, cnt
    b.close()
print("Fehler:", fehler or "keine")
sys.exit(1 if fehler else 0)
