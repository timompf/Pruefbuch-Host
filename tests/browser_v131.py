"""Browsertest 7 (Version 1.3.1): Wt-Intervall über 12 Monate (Anlagendialog, Übersicht, Kundenliste), Plausibilität der Auslösebedingung k aus n,
Rückfrage beim Löschen eines Anlagentermins, seitenweise Vorschau großer Kundenlisten.
Aufruf: python tests/browser_v131.py http://localhost:8098   (Server mit leerem Datenordner)"""
import sys, os, time, json, urllib.request
from playwright.sync_api import sync_playwright, expect
from vorgang_hilfe import frei, vorgang_id, abschnitt
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8098"
fehler = []
def ok(pg): pg.locator("dialog[open] button[value=ok]").last.click()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 1500, "height": 950})
    pg.on("pageerror", lambda e: fehler.append(f"pageerror: {e}"))
    pg.on("console", lambda m: fehler.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.goto(URL); pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    jahr = time.localtime().tm_year
    pg.evaluate("""async (j) => { const S = await import('./js/speicher.js');
      S.speichere('kunde', 'k1', { name: 'Zeta GmbH', nr: '600' }); S.speichere('objekt', 'o1', { kunde: 'k1', name: 'Lager' });
      S.speichere('anlage', 'a1', { objekt: 'o1', typ: 'BMA', bez: 'BMA Lager', vertrag: 'Basis', soll: [true, true, true, true], gruppen: [{ id: 'g1', mg: 1, typ: 'auto', melder: [{ nr: 1 }] }, { id: 'g2', mg: 2, typ: 'auto', melder: [{ nr: 1 }] }],
        steuer: [{ id: 's1', gruppe: 'Lüftung', anz: '1' }], matrix: { s1: [1, 2] } });
      S.speichere('pruefung', 'p1', { anlage: 'a1', art: 'Wartung', status: 'abgeschlossen', jahr: j - 1, quartal: 4, datum: (j - 1) + '-11-10' }); }""", jahr)
    pg.wait_for_timeout(500)
    # Intervall im Anlagendialog
    pg.goto(URL + "/#/anlage/a1"); pg.locator("[data-a=anlageBearb]").first.click()
    d = pg.locator("dialog[open]"); d.locator('[data-plan="iv"]').select_option("24"); d.locator('[data-plan="start"]').select_option("10")     # seit 1.5.4: Intervall + erste Wartung (Oktober = Q4)
    ok(pg); pg.wait_for_timeout(300)
    pg.goto(URL + "/#/")
    zeile = pg.locator("tr", has_text="BMA Lager")
    expect(zeile).to_contain_text("24 Monate")
    expect(zeile.locator(".qfelder .q").first).to_have_attribute("title", f"2-jährlich (Q4): Nicht erforderlich – nächste Wartung {jahr + 1} (alle 24 Monate)")
    # Kundenliste gibt 24 aus
    pg.goto(URL + "/#/kundenimport")
    with pg.expect_download() as dl: pg.click("text=Kundenliste als Excel-Datei ausgeben")
    dl.value.save_as("/tmp/kl131.xlsx")
    import openpyxl
    ws = openpyxl.load_workbook("/tmp/kl131.xlsx").active; kopf = [c.value for c in ws[1]]
    wert = ws.cell(row=2, column=kopf.index("Wt-Intervall") + 1).value
    assert str(wert) == "24", wert
    # Zuordnung der Steuermatrix prüft vor dem Speichern (16.12.2026, 3.3; „k aus n“ der alten Matrix entfällt)
    pg.goto(URL + "/#/anlage/a1/matrix"); frei(pg, "a1")
    pg.click('[data-a="smNeu"]'); d = pg.locator("dialog[open]"); ok(pg)
    expect(pg.locator("dialog[open] .fehler", has_text="Steuerung")).to_be_visible()
    d.locator('[data-sm-st="s1"]').check(); ok(pg)
    expect(pg.locator("dialog[open] .fehler", has_text="Meldegruppe")).to_be_visible()
    d.locator('[data-a="smMgPlus"]').click(); d.locator(".sm-mg").last.fill("1"); d.locator("#sm-verz").fill("10"); ok(pg); pg.wait_for_timeout(300)
    expect(pg.locator("#sm-liste .sm-gruppe", has_text="Lüftung")).to_contain_text("MG 1")
    # Termin löschen fragt nach
    pg.goto(URL + "/#/anlage/a1"); pg.click("#an-kennzahlen [data-a=terminPlanen]"); ok(pg); pg.wait_for_timeout(300)
    pg.goto(URL + "/#/termine"); pg.locator('[data-a="terminBearbeiten"]').first.click()
    pg.locator("dialog[open] button[value=weg]").click()
    expect(pg.locator("dialog[open] h2", has_text="Termin löschen")).to_be_visible()
    pg.locator("dialog[open] [data-zu]").last.click(); pg.wait_for_timeout(300)
    expect(pg.locator('[data-a="terminBearbeiten"]')).to_have_count(1)
    # große Kundenliste: seitenweise
    open("/tmp/gross.csv", "w", encoding="utf-8").write("KdName;Kunden-Nr.;AdName;Typ;Ort/PlZ;Straße\n" + "".join(f"Kunde {i};{5000+i};Objekt {i};BMA;30159 Hannover;Weg {i}\n" for i in range(900)))
    pg.goto(URL + "/#/kundenimport"); pg.locator("#ki-datei").set_input_files("/tmp/gross.csv"); pg.wait_for_timeout(2500)
    # 1.6.0 (Spec 4.8): seitenweise 300 je Seite statt „Weitere 500 anzeigen“
    expect(pg.locator("#ki-seiten")).to_contain_text("Seite 1 von 3 · 900 Zeilen")
    assert pg.locator("table.k-imp tbody tr[data-zeile]").count() == 300
    pg.click("#ki-seiten >> text=Weiter"); pg.wait_for_timeout(800)
    expect(pg.locator("#ki-seiten")).to_contain_text("Seite 2 von 3")
    assert pg.locator("table.k-imp tbody tr[data-zeile]").count() == 300
    b.close()
print("Fehler:", "keine" if not fehler else "\n".join(fehler))
sys.exit(1 if fehler else 0)
