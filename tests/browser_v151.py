"""Browsertest 10 (Version 1.5.1): Auswahllisten und Vorgaben (Hersteller/Typen und Akkus als zwei Listen mit
Neu/Umbenennen/Entfernen, „Liste speichern“; Lebensdauer der Melder als Zeilen), Akkutyp setzt die Kapazität am Netzteil, Popups springen nicht
ins Textfeld, Reiterleiste bleibt beim Wechsel an ihrer Stelle (Handy-Breite).
Aufruf: python tests/browser_v151.py http://localhost:8098   (Server mit leerem Datenordner)"""
import sys
from playwright.sync_api import sync_playwright, expect
from vorgang_hilfe import waehle, frei, vorgang_id, abschnitt
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8098"
fehler, n = [], 0
def ok(pg): pg.locator("dialog[open] button[value=ok]").last.click()
def gut(t):
    global n
    n += 1; print("  ok  " + t)
def toast(pg, text): expect(pg.locator(".toast", has_text=text).last).to_be_visible(timeout=8000)
def fa(pg, ausdruck): return pg.evaluate("async () => { const F = await import('./js/fach.js'); return %s; }" % ausdruck)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 1400, "height": 950})
    pg.on("pageerror", lambda e: fehler.append(f"pageerror: {e}"))
    pg.on("console", lambda m: fehler.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.goto(URL); pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    pg.evaluate("""async () => { const S = await import('./js/speicher.js');
      S.speichere('kunde', 'k1', { name: 'Zeta GmbH', nr: '600' }); S.speichere('objekt', 'o1', { kunde: 'k1', name: 'Lager' });
      S.speichere('anlage', 'a1', { objekt: 'o1', typ: 'BMA', bez: 'BMA Lager', hersteller: 'Esser', modell: 'IQ8-C', vertrag: 'Basis', soll: [true, true, true, true] }); }""")
    pg.wait_for_timeout(400)

    # ---- Auswahllisten: Anlagen – Hersteller und Typen
    # seit 20.12.2026: Hersteller und Typen (Anlagen, Akkus) unter „Hersteller & Typen“, übrige Listen unter „Auswahllisten“
    pg.goto(URL + "/#/einstellungen/listen"); expect(pg.locator("#le-l h3")).to_have_text("Listen nach Thema"); assert pg.locator("#haupt textarea").count() == 0
    pg.goto(URL + "/#/einstellungen/hersteller")
    for k, t in (("#le-h", "Anlagen: Hersteller und Typen"), ("#le-a", "Akkus: Hersteller und Typen")): expect(pg.locator(k + " h3")).to_have_text(t)
    assert pg.locator("#haupt textarea").count() == 0; gut("Auswahllisten: Karten mit Listen statt Textfeldern")
    expect(pg.locator("#le-hh label", has_text="Esser")).to_contain_text("(1)"); gut("Hersteller mit Anzahl der Anlagen")
    pg.locator('#le-h [data-w="neu"]').click(); d = pg.locator("dialog[open]"); expect(d).to_be_visible()
    # seit dem Lastenheft 16.12.2026 (1.2) liegt der Fokus auf „OK“ (Enter bestätigt) – weiterhin nicht im Textfeld
    assert pg.evaluate("(() => { const e = document.activeElement; return !!e.closest('dialog[open]') && !/INPUT|TEXTAREA|SELECT/.test(e.tagName); })()"); gut("Popup öffnet, ohne ins Textfeld zu springen")
    d.locator("#f-n").fill("Esser"); ok(pg); expect(d.locator(".fehler")).to_contain_text("steht schon in der Liste"); gut("doppelter Hersteller wird abgewiesen")
    d.locator("#f-n").fill("Testfirma"); ok(pg); expect(pg.locator("#le-hh label:has(:checked)")).to_have_text("Testfirma"); gut("Hersteller hinzugefügt und gewählt")
    assert pg.locator('#le-h [data-w="tum"]').is_disabled(); pg.locator('#le-h [data-w="tneu"]').click(); pg.locator("dialog[open] #f-n").fill("Zentrale X1"); ok(pg)
    pg.locator('#le-h [data-w="tneu"]').click(); pg.locator("dialog[open] #f-n").fill("Zentrale X2"); ok(pg); expect(pg.locator("#le-ht label")).to_have_count(2)
    pg.locator('#le-h [data-w="tum"]').click(); toast(pg, "zuerst einen Typ"); waehle(pg, "#le-ht", index=1); pg.locator('#le-h [data-w="tum"]').click(); pg.locator("dialog[open] #f-n").fill("Zentrale X3"); ok(pg)
    expect(pg.locator("#le-ht label").nth(1)).to_have_text("Zentrale X3"); gut("Typen: Neu und Umbenennen")
    assert not fa(pg, "F.herstellerListe().includes('Testfirma')"); gut("noch nichts gespeichert (Arbeitskopie)")
    pg.locator('#le-h [data-a="leSpeichern"]').click(); toast(pg, "Auswahllisten gespeichert"); expect(pg.locator("#le-m-h")).to_have_text("Gespeichert.")
    assert fa(pg, "JSON.stringify(F.modelleVon('Testfirma'))") == '["Zentrale X1","Zentrale X3"]'; gut("„Liste speichern“ übernimmt Hersteller und Typen")
    waehle(pg, "#le-hh", label="Esser (1)"); pg.locator('#le-h [data-w="weg"]').click(); expect(pg.locator("dialog[open]")).to_contain_text("Bleibt gleich"); expect(pg.locator("dialog[open]")).to_contain_text("1 Anlage"); pg.locator("dialog[open] [data-zu]").first.click(); gut("Entfernen warnt bei benutztem Hersteller")
    pg.select_option('#le-h [data-c="leGruppe"]', "emaHersteller"); expect(pg.locator("#le-hh label", has_text="Telenot")).to_have_count(1); gut("auch Einbruchmeldeanlagen und Übertragungseinrichtungen")

    # ---- Akkus: Hersteller und Typen mit Kapazität
    expect(pg.locator("#le-ah label")).to_have_count(4); waehle(pg, "#le-ah", label="Long"); expect(pg.locator("#le-at label", has_text="WP7.2-12")).to_have_text("WP7.2-12 – 7,2 Ah"); gut("Akkuliste mit Typen und Kapazität (Vorgabe)")
    pg.locator('#le-a [data-w="tneu"]').click(); d = pg.locator("dialog[open]"); d.locator("#f-t").fill("WP9-12"); ok(pg); expect(pg.locator("#le-at label", has_text="WP9-12")).to_have_text("WP9-12 – 9 Ah"); gut("Kapazität aus der Bezeichnung erkannt")
    pg.locator('#le-a [data-w="tneu"]').click(); d = pg.locator("dialog[open]"); d.locator("#f-t").fill("Sondertyp"); d.locator("#f-kap").fill("abc"); ok(pg); expect(d.locator(".fehler")).to_contain_text("Kapazität"); d.locator("#f-kap").fill("13,5"); ok(pg)
    expect(pg.locator("#le-at label", has_text="Sondertyp")).to_have_text("Sondertyp – 13,5 Ah"); pg.locator('#le-a [data-a="leSpeichern"]').click(); toast(pg, "Auswahllisten gespeichert"); gut("Akkutyp mit eigener Kapazität gespeichert")

    # ---- Weitere Auswahllisten: Einträge, Reihenfolge
    pg.goto(URL + "/#/einstellungen/listen"); waehle(pg, "#le-ll", "vertrag"); pg.locator('#le-l [data-w="neu"]').click(); pg.locator("dialog[open] #f-n").fill("Vollwartung"); ok(pg)
    expect(pg.locator("#le-le label").last).to_have_text("Vollwartung"); waehle(pg, "#le-le", index=pg.locator("#le-le label").count() - 1); pg.locator('#le-l [data-w="auf"]').click()
    assert pg.locator("#le-le label").nth(pg.locator("#le-le label").count() - 2).text_content() == "Vollwartung"; pg.locator('#le-l [data-a="leSpeichern"]').click(); toast(pg, "Auswahllisten gespeichert")
    assert fa(pg, "F.listen().vertrag.at(-2)") == "Vollwartung"; gut("weitere Listen: Neu, Reihenfolge, Speichern")

    # ---- Netzteil: Akkutyp setzt Hersteller und Kapazität
    pg.goto(URL + "/#/anlage/a1/technik/netz"); frei(pg, "a1"); pg.locator('[data-a="netzNeu"]').click(); d = pg.locator("dialog[open]"); d.locator("#f-ort").fill("Zentrale")
    d.locator("#f-akkutyp").select_option("Sondertyp")   # seit der Liste vom 12.12.2026 eine Auswahlliste
    assert d.locator("#f-ah").input_value() == "13,5" and d.locator("#f-akku").input_value() == "Long"; ok(pg); expect(pg.locator("#haupt")).to_contain_text("Long Sondertyp"); gut("Netzteil: Akkutyp trägt Hersteller und Kapazität ein")

    # ---- Vorgaben (Lebensdauer als Zeilen)
    pg.goto(URL + "/#/einstellungen/vorgaben"); expect(pg.locator("#ein-abschnitte a.aktiv")).to_have_text("Prüfregeln"); expect(pg.locator("#vgbc h3").first).to_have_text("Lebensdauer der Melder"); z0 = pg.locator("#vg-ml .vgmat").count(); assert z0 == 3      # ORM, O/T, RAS (30.12.2026: ohne linienförmige Rauchmelder)
    pg.locator('[data-a="vgMlNeu"]').click(); expect(pg.locator("#vg-ml .vgmat")).to_have_count(4); r = pg.locator("#vg-ml .vgmat").last
    r.locator("select").select_option("TDM"); r.locator('input[data-f="her"]').fill("Esser"); r.locator('input[data-f="j"]').fill("12"); gut("Lebensdauer als Zeilen: „＋ Zeile“, Typ, Hersteller, Jahre")
    pg.locator("#vg-ml .vgmat").first.locator('[data-a="vgMlWeg"]').click(); expect(pg.locator("#vg-ml .vgmat")).to_have_count(3); assert pg.locator("#vg-ml .vgmat").last.locator('input[data-f="j"]').input_value() == "12"
    assert pg.locator("#vg-ueb").count() == 0; gut("die nicht mehr verwendete Übergabe-Checkliste der Vorgaben ist entfallen (Punkte unter Checklisten & TAB)")
    pg.fill("#vg-akku", "5"); pg.locator('[data-a="vgSpeichern"]').click(); toast(pg, "Fristen und Prüfergebnisse gespeichert")
    pg.goto(URL + "/#/einstellungen/firma"); pg.fill("#vg-firma", "Servex"); pg.locator('[data-a="vgFirma"]').click(); toast(pg, "Angaben der Firma gespeichert")
    v = fa(pg, "JSON.stringify(F.vorgaben())"); assert '"typ":"TDM","her":"Esser","j":12' in v and '"akkuJahre":5' in v and '"firma":"Servex"' in v and v.count('"typ"') == 3, v; gut("„Speichern“ übernimmt Fristen; Firmenname unter Dokumente")
    pg.goto(URL + "/#/einstellungen/pruefung")
    pg.locator('[data-a="vgMlNeu"]').click(); pg.locator("#vg-ml .vgmat").last.locator('input[data-f="j"]').fill("99"); pg.locator('[data-a="vgSpeichern"]').click(); toast(pg, "1 bis 40 Jahre"); gut("unzulässige Jahre werden gemeldet")
    # 29.12.2026: Verlassen mit ungespeicherter Zeile fragt nach
    pg.evaluate("() => { location.hash = '#/einstellungen'; }"); pg.locator("dialog[open]", has_text="Nicht gespeichert").locator("button[value=ok]").click(); expect(pg.locator("#pwf")).to_be_visible()

    # ---- T11 Fix-Runde 1: Hintergrund-Neuzeichnen während Konto & Geräte bzw. E-Mail noch lädt – kein Seitenfehler, genau ein Formular
    for hash_, form in (("/#/einstellungen", "#pwf"), ("/#/einstellungen/mail", "#mlf")):
        pg.goto(URL + hash_); expect(pg.locator(form)).to_be_visible(); n0 = len(fehler)
        pg.evaluate("async () => { const A = await import('./js/app.js'); A.neuZeichnen(); A.neuZeichnen(); }")
        expect(pg.locator(form)).to_have_count(1, timeout=10000); pg.wait_for_timeout(800)   # langsame Rechner (CI): Konto lädt noch – auf das Formular warten statt fester Wartezeit
        assert len(fehler) == n0 and pg.locator(form).count() == 1, (hash_, fehler[n0:], pg.locator(form).count()); gut("doppeltes Neuzeichnen von %s: kein Seitenfehler, ein Formular" % hash_)

    # ---- Handy: Reiterleiste bleibt an ihrer Stelle, kein Textfeld aktiv
    pg.set_viewport_size({"width": 390, "height": 800}); pg.goto(URL + "/#/einstellungen/listen")      # seit 21.12.2026: Reiter am Handy in der Schublade, die Leiste sind die Abschnitte
    # T11 Fix-Runde 1: erst warten, bis Abgleich und Hintergrund-Neuzeichnen fertig sind (sonst ersetzt ein Neuzeichnen die Leiste während des Scrollens)
    for _ in range(100):
        if pg.evaluate("async () => { const s = (await import('./js/speicher.js')).S; return !s.laeuft && s.offen === 0; }"): break
        pg.wait_for_timeout(100)
    pg.wait_for_timeout(500); m = pg.locator("#ein-abschnitte")
    # seit den Nacharbeiten 1.10.0: Leiste einzeilig, Überzähliges unter „Mehr“ (leiste.js) – gewählter Reiter steht in der Zeile
    assert m.evaluate("e => e.scrollWidth <= e.clientWidth + 1") and m.locator("details.mehr summary").is_visible(); m.locator("details.mehr summary").click()
    letzte = m.locator(".mehr-liste a").last; ziel = letzte.text_content(); letzte.click(); pg.wait_for_timeout(500); m = pg.locator("#ein-abschnitte")
    assert m.locator(":scope > a.aktiv").text_content() == ziel, ziel; gut("Reiter aus „Mehr“ gewählt: steht danach in der Leiste")
    assert m.evaluate("e => { const a = e.querySelector('.aktiv').getBoundingClientRect(), r = e.getBoundingClientRect(); return a.left >= r.left - 1 && a.right <= r.right + 1; }"); gut("der gewählte Reiter bleibt sichtbar")
    pg.goto(URL + "/#/einstellungen/vorgaben"); pg.wait_for_timeout(300); m = pg.locator("#ein-abschnitte")
    assert m.evaluate("e => { const a = e.querySelector('.aktiv').getBoundingClientRect(), r = e.getBoundingClientRect(); return a.left >= r.left - 1 && a.right <= r.right + 1; }"); gut("direkt geöffneter Reiter wird in die Leiste geholt")
    assert pg.evaluate("!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)"); gut("beim Öffnen eines Reiters ist kein Textfeld aktiv")
    pg.focus("#vg-akku"); a = pg.locator('.seitenmenue a', has_text="Dokumente"); (a.is_visible() or pg.locator("#an-handy .an-auf").click()); a.click(); pg.wait_for_timeout(300)   # 20.12.2026 (gewollt): seit 22.12.2026 liegen alle Listen in einem Reiter; gewechselt wird deshalb zu „Dokumente“
    assert pg.evaluate("!/INPUT|TEXTAREA/.test(document.activeElement.tagName)"); gut("Reiterwechsel nimmt den Fokus aus dem Textfeld")
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"); gut("Dokumente passen auf 390 px")
    b.close()
print("Browsertest 1.5.1: %d Prüfungen" % n)
print("Fehler:", "keine" if not fehler else "\n".join(fehler))
sys.exit(1 if fehler else 0)
