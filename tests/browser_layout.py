"""Browsertest 1.5.3: Oberfläche – Hauptmenü, Vorgänge, Meine Geräte, Karten am Handy, feste Raster, keine überstehende Schrift,
Menü und Kalender am Handy, Wischen. Aufruf: python tests/mit_server.py tests/browser_layout.py [abschnitt …]
(ohne Abschnitt: alle). Server mit leerem Datenordner."""
import os, sys, time, json, re
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vorgang_hilfe import beispielbestand

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8092"
WAHL = sys.argv[2:]
BSP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten")
fehler, gut_n = [], [0]
LANG = "Kunde mit einem sehr langen Namen für die Prüfung der Kartenansicht GmbH"
WORT = "Brandmeldeanlagenhauptverteilerschrank"


def gut(text):
    gut_n[0] += 1
    print("  ok  ", text, flush=True)


def pruef(bed, text, zeig=None):
    if bed:
        gut(text)
    else:
        fehler.append(text + ("" if zeig is None else " → " + json.dumps(zeig, ensure_ascii=False)[:600]))
        print("  FEHL", fehler[-1], flush=True)


def seite(ctx, name="anna"):
    pg = ctx.new_page()
    pg.on("console", lambda m: fehler.append(f"{name} console: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.on("pageerror", lambda e: fehler.append(f"{name} pageerror: {e}"))
    return pg


def gehe(pg, h, warte=0.5):
    pg.goto(URL + "/" + h)
    pg.wait_for_timeout(int(warte * 1000))


def einrichten(pg):
    """Administrator, Datenübernahme der Beispieldaten und eigene Testdaten mit langen Namen und leeren Feldern."""
    pg.goto(URL)
    pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    beispielbestand(pg, os.path.join(BSP, "beispielbestand.json")); pg.reload(); pg.wait_for_selector("#haupt")
    ids = pg.evaluate("""async ([lang, wort]) => {
      const m = await import('/js/speicher.js'), h = new Date().toISOString().slice(0, 10);
      const kid = m.speichere('kunde', null, { name: lang, nr: '99001' });
      const oid = m.speichere('objekt', null, { kunde: kid, name: 'Objekt ohne Straße', plz: '30159', ort: 'Hannover', kontakte: [] });
      const aid = m.speichere('anlage', null, { objekt: oid, kunde: kid, typ: 'BMA', bez: wort, soll: [1, 1, 1, 1], gruppen: [], netz: [], steuer: [], seiten: {}, angelegt: h,
        // 02.01.2027: ein erledigtes Quartal im laufenden Jahr (nicht das des Termins) – sonst gibt es in der Übersicht ab Neujahr kein grünes Feld
        stand: { [h.slice(0, 4)]: [0, 1, 2, 3].map(i => i === Math.ceil(+h.slice(5, 7) / 3) % 4 ? h : '') } });
      const tid = m.speichere('termin', null, { anlage: aid, jahr: +h.slice(0, 4), quartal: Math.ceil(+h.slice(5, 7) / 3), datum: h, art: 'Wartung', techniker: 'Anna Admin', notiz: wort, erledigt: false });
      m.speichere('mangel', null, { anlage: aid, datum: h, von: 'Anna Admin', text: 'Mangel mit ' + wort, art: 'Defekt', status: 'offen' });
      m.speichere('mangel', null, { anlage: aid, datum: h, von: 'Anna Admin', text: 'Mangel aus dem Bericht', art: 'Defekt', status: 'offen', quelle: 'Sachverständigenprüfung durch die Prüforganisation Nord' });
      const au = m.speichere('auftrag', null, { anlage: aid, nummer: '2026-7777', datum: h, titel: 'Auftrag ' + wort, status: 'offen', positionen: [], verlauf: [] });
      const eid = m.speichere('einsatz', null, { anlage: aid, art: 'instandsetzung', titel: 'Instandsetzung Test', datum: h, techniker: 'Anna Admin', auftrag: au, status: 'offen' });
      // 1.6.0: ein offener Klärungsfall (Import, Kunde mit langem Namen) für die Fallansicht der Klärungsliste
      const klid = m.speichere('klaerung', 'kllayout', { schluessel: 'kunde|99001|layout', art: 'kunde', grund: 'Anschrift weicht ab', status: 'offen', zeilen: [2], kandidaten: [kid],
        quelle: { datei: 'kundenliste-layout.xlsx', datum: h, zeile: 2, von: 'Anna Admin' }, optionen: { einheit: 'min', techniker: 'auto' },
        import: { kunde: { name: lang, nr: '99001', nrs: [], kz: '', strasse: 'Langer Straßenname für die Prüfung 123', plz: '30159', ort: 'Hannover' },
          zeilen: [{ zeile: 2, name: lang, kz: '', nr: '99001', str: 'Langer Straßenname für die Prüfung 123', ortplz: '30159 Hannover', bez: wort, aart: 'Brandmeldeanlage', sstr: '', sort: '', anr: '', her: '', typ: '', tech: '', wtyp: '', wint: '', wpj: '', fz: '', wzj: '', wz: '' }] },
        verlauf: [{ datum: h, von: 'Anna Admin', was: 'angelegt beim Import' }] });
      await m.abgleich?.();
      const pid = (m.liste('pruefung')[0] || {}).id || '';
      return { kid, oid, aid, tid, au, eid, pid, klid, tag: h };
    }""", [LANG, WORT])
    pg.wait_for_timeout(1500)
    return ids


def a_start(ctx, ids):
    pg = seite(ctx); gehe(pg, "#/")
    pruef(pg.locator("h1", has_text="Übersicht").is_visible(), "Startseite Übersicht")
    pg.close()


def a_kopplung(ctx, ids):
    """Smartphone koppeln (1.5.5): Abschnitt mit Schritten und Verbindungswegen; Code immer mit QR-Code; Adresse und Port wählbar."""
    pg = seite(ctx); gehe(pg, "#/einstellungen/geraet", 1.2)
    sk = pg.locator("#sm-koppeln")
    pruef(sk.count() == 1 and pg.locator("#einh h3", has_text="Smartphone koppeln").count() == 1, "Meine Geräte: Abschnitt „Smartphone koppeln“")
    t = sk.inner_text() if sk.count() else ""
    pruef(all(w in t for w in ("Adresse", "Port", "QR-Code scannen", "15 Minuten")), "Schritte, Adresse, Port, Gültigkeit beschrieben", t[:300])
    pruef(sk.locator('select[data-k="adresse"] option').count() >= 1 and sk.locator('select[data-k="port"] option').count() >= 2, "Adresse und Port auswählbar")
    pg.locator('[data-a="kcNeu"]').click()
    pg.locator("dialog[open] input").first.fill("Testhandy"); pg.locator("dialog[open] button[value=ok]").last.click()
    pg.locator("dialog[open] button[value=ok]", has_text="Anzeigen").click()
    expect(pg.locator("#kp-code")).to_be_visible(timeout=5000)
    pruef(len(pg.locator("#kp-code").inner_text().replace("-", "")) == 8, "Administrator erhält den Kopplungscode sofort")
    d = pg.locator("dialog[open]").last
    pruef(d.locator(".zugangqr svg").count() == 1, "Kopplungscode mit QR-Code (auch am Server-PC über localhost)")
    d.locator('select[data-k="port"]').select_option("eigen"); d.locator('input[data-k="eigen"]').fill("9443"); d.locator('input[data-k="eigen"]').dispatch_event("input"); pg.wait_for_timeout(200)
    url = d.locator(".koppel-url").inner_text()
    pruef(url.endswith(":9443") and d.locator(".zugangqr svg").count() == 1, "eigener Port: Adresse im QR-Code folgt", url)
    pg.keyboard.press("Escape")
    gehe(pg, "#/einstellungen/geraete/kopplung", 1); pg.locator('[data-a="bnZugang"]').click(); pg.locator("#kp-los").click(); pg.wait_for_timeout(500)
    d = pg.locator("dialog[open]").last
    pruef(d.locator("#kp-code").count() == 1 and d.locator(".zugangqr svg").count() >= 1 and d.locator('select[data-k="port"]').count() == 1, "Administrator-Dialog „Gerät koppeln“ mit gleichen Angaben")
    pg.keyboard.press("Escape"); pg.close()


MENUE = ["Mein Bereich", "Kalender", "Termine", "Notdienst", "Übersicht", "Vorgänge", "Wiki", "Listen", "Statistik", "Einstellungen"]
VGTAB = ["Aufträge", "Instandsetzung", "Inbetriebnahme", "Sachverständigenabnahme", "Aufschaltung", "Übergabe / Unterweisung", "Klärung", "Änderungsvorschläge"]   # 21.12.2026: „Änderungsvorschläge“; 1.6.0: Unterreiter „Klärung“ (Spec 4.5/6, ab Projektleiter); 16.12.2026: ohne „Errichtung“


def a_navigation(ctx, ids):
    pg = seite(ctx); gehe(pg, "#/")
    t = [x.strip() for x in pg.locator(".kopf nav a").all_inner_texts()]
    pruef(t == MENUE, "Hauptmenü in neuer Reihenfolge, ohne Mängel", t)
    gehe(pg, "#/vorgaenge")
    pruef(pg.evaluate("location.hash").startswith("#/vorgaenge/auftraege"), "Vorgänge öffnet den Unterreiter Aufträge", pg.evaluate("location.hash"))
    pruef([re.sub(r"\s*\d+$", "", x.strip()) for x in pg.locator("#vgtab a").all_inner_texts()] == VGTAB, "Unterreiter (sechs Vorgangsarten + Klärung mit Zähler)", pg.locator("#vgtab a").all_inner_texts())
    pruef(pg.locator('#vgtab a[aria-current="page"]').inner_text().strip() == "Aufträge", "Aufträge als aktiv markiert")
    pruef(pg.locator(".kopf nav a.aktiv").inner_text().strip() == "Vorgänge", "Menüpunkt Vorgänge aktiv")
    pruef(pg.evaluate("getComputedStyle(document.querySelector('#vgtab a')).textDecorationLine") == "none", "Unterreiter sehen aus wie Reiter (nicht unterstrichen)")
    pruef(pg.locator("table.k-auftrag", has_text="2026-7777").count() == 1, "Aufträge-Liste zeigt den Testauftrag")
    gehe(pg, "#/vorgaenge/instandsetzung")
    pruef(pg.locator("table.liste tr", has_text="Instandsetzung Test").count() == 1, "Instandsetzung listet den Test-Einsatz")
    gehe(pg, "#/vorgaenge/errichtung")   # Teil F (19.12.2026, gewollte Änderung): Errichtung / Montage entfällt – die alte Adresse führt zu den Aufträgen
    pruef(pg.evaluate("location.hash") != "#/vorgaenge/errichtung" and pg.locator('#vgtab [data-t="errichtung"]').count() == 0, "Vorgänge › Errichtung gibt es nicht mehr (führt zum zuletzt gewählten Reiter)", pg.evaluate("location.hash"))
    gehe(pg, "#/vorgaenge/ibn")
    pruef(pg.locator("h2", has_text="Inbetriebnahme-Prüfungen").count() + pg.locator("p.leer").count() >= 1, "Inbetriebnahme zeigt Prüfungen oder Leerhinweis")
    for alt, neu in (("#/auftraege", "#/vorgaenge/auftraege"), ("#/einsaetze", "#/vorgaenge/instandsetzung"), ("#/maengel", "#/listen")):
        gehe(pg, "#/"); n = pg.evaluate("history.length"); pg.evaluate("h => { location.hash = h; }", alt); pg.wait_for_timeout(500)
        pruef(pg.evaluate("location.hash") == neu and pg.evaluate("history.length") == n + 1, "Weiterleitung %s → %s ohne zusätzlichen Verlaufseintrag" % (alt, neu), [pg.evaluate("location.hash"), pg.evaluate("history.length"), n])
    pruef(pg.locator("select option:checked", has_text="Offene Mängel").count() >= 1 or pg.locator("[aria-pressed=true], .aktiv", has_text="Offene Mängel").count() >= 1, "Listen zeigt Offene Mängel")
    gehe(pg, "#/einsatz/" + ids["eid"])
    pruef(pg.locator(".kopf nav a.aktiv").inner_text().strip() == "Vorgänge", "Einsatz markiert Vorgänge")
    pg.close()


def a_meinegeraete(ctx, ids):
    """Einstellungen (Neuordnung 20.12.2026): Reiter in Gruppen, Inhalte nach Thema getrennt; Anlagentypen umbenannt."""
    pg = seite(ctx)
    def kopf(tab):
        gehe(pg, "#/einstellungen/" + tab, 1.2)
        return [x.strip() for x in pg.locator("#einh h2, #einh h3").all_inner_texts()]
    gehe(pg, "#/einstellungen", 0.6)
    t = [x.strip() for x in pg.locator(".seitenmenue a").all_inner_texts()]
    # Gliederung vom Auftraggeber vorgegeben (22.12.2026, „Abgleich“ und „Geräte“ getrennt am 30.12.2026): Reiter mit Abschnitten (Unterreiter), „Über das Programm“ am Ende
    pruef(t == ["Mein Konto", "Abgleich", "Dokumente", "Benutzer & Rechte", "Kataloge", "Geräte", "Server & Sicherung", "Über das Programm"], "Reiter der Einstellungen", t)
    ab = lambda: [x.strip() for x in pg.locator("#ein-abschnitte a").all_inner_texts()]
    for tab, soll in (("", ["Anmeldung", "E-Mail", "Meine Geräte", "Darstellung"]), ("dokumente", ["Logo", "Vorlagen"]), ("benutzer", ["Benutzer", "Rechte"]),
                      ("kataloge", ["Anlagentypen", "Hersteller & Typen", "Symbole", "Auswahllisten", "Prüfregeln", "Checklisten & TAB", "Arbeitszeit & Notdienst", "Import"]), ("abgleich", ["Stand", "Daten auf dem Gerät", "Konflikte"]), ("geraete", ["Alle Geräte", "Kopplung", "Vorgaben"])):
        gehe(pg, "#/einstellungen/" + tab, 0.8); pruef(ab() == soll, "Abschnitte von %s" % (tab or "Mein Konto"), ab())
    for alt, reiter, abschnitt in (("mail", "Mein Konto", "E-Mail"), ("techniker", "Benutzer & Rechte", "Benutzer"), ("symbole", "Kataloge", "Symbole"), ("hersteller", "Kataloge", "Hersteller & Typen"), ("listen", "Kataloge", "Auswahllisten"),
                                   ("darstellung", "Mein Konto", "Darstellung"), ("dieses/abgleich", "Abgleich", "Stand"), ("abgleich/darstellung", "Mein Konto", "Darstellung"), ("geraet", "Mein Konto", "Meine Geräte"),
                                   ("anlagentypen", "Kataloge", "Anlagentypen"), ("pruefung", "Kataloge", "Prüfregeln"), ("vorgaben", "Kataloge", "Prüfregeln"), ("checklisten", "Kataloge", "Checklisten & TAB"), ("importvorlagen", "Kataloge", "Import"),
                                   ("uebernahme", "Kataloge", "Import"), ("konflikte", "Abgleich", "Konflikte"), ("geraete", "Geräte", "Alle Geräte"), ("abgleich/geraete", "Geräte", "Alle Geräte"), ("abgleich/kopplung", "Geräte", "Kopplung"), ("firma", "Dokumente", "Logo")):
        gehe(pg, "#/einstellungen/" + alt, 0.8)
        pruef(pg.locator(".seitenmenue a.aktiv").inner_text().strip() == reiter and pg.locator("#ein-abschnitte a.aktiv").inner_text().strip() == abschnitt, "alte Adresse …/%s → %s › %s" % (alt, reiter, abschnitt))
    gehe(pg, "#/einstellungen/listen", 0.8); pg.locator("#ein-abschnitte a", has_text="Symbole").click(); pg.wait_for_timeout(600)
    pruef("/einstellungen/kataloge/symbole" in pg.url and pg.locator("#le-s").count() == 1, "Klick auf einen Abschnitt öffnet ihn", pg.url)
    k = kopf(""); pruef(k == ["Mein Konto", "Passwort ändern", "Automatisch abmelden"], "Mein Konto: Konto, Passwort, Abmelden – ohne Geräte", k)
    k = kopf("konto/geraete"); pruef(pg.locator("#ein-abschnitte a.aktiv").inner_text().strip() == "Meine Geräte" and k[0] == "Meine Geräte" and all(x in k for x in ("Smartphone koppeln", "Meine gekoppelten Geräte", "Meine angemeldeten Geräte", "Dieses Gerät weitergeben")), "Meine Geräte: koppeln, gekoppelte und angemeldete Geräte, weitergeben", k)
    k = kopf("darstellung"); pruef(k == ["Darstellung"] and pg.locator('#einh [data-c="gtDesign"]').count() == 4 and pg.locator("#einh select, #einh button").count() == 4 and pg.locator("#ds-gilt input").count() == 2, "Darstellung: Farbmodus, Design, Form, Aufbau und wofür sie gilt", k)
    k = kopf("abgleich"); pruef(k == ["Abgleich", "Stand auf diesem Gerät", "Abgleich ohne Netz"], "Abgleich › Stand: nur dieses Gerät", k)
    k = kopf("abgleich/daten"); pruef(k == ["Daten auf dem Gerät", "Datenumfang dieses Geräts"], "Abgleich › Daten auf dem Gerät: Umfang", k)
    k = kopf("geraete/kopplung"); pruef(k == ["Kopplung", "Kopplungsanfragen", "Abgleich über Bluetooth"], "Kopplung: Anfragen und Bluetooth", k)
    pruef(pg.locator('#hubanfragen [data-a="kcNeu"]').count() == 0, "Kopplung: keine eigene Code-Anfrage (die steht unter Meine Geräte)")
    k = kopf("geraete"); pruef(k == ["Alle Geräte", "Gekoppelte Geräte", "Angemeldete Browser und Geräte"], "Geräte: gekoppelte und angemeldete", k)
    k = kopf("geraete/vorgaben"); pruef(k == ["Vorgaben"], "Geräte › Vorgaben: eigene Seite", k)
    pg.fill("#ab-frist", "9"); pg.select_option("#vg-umfang", "zugewiesen"); pg.locator('[data-a="abFrist"]').click(); pg.wait_for_timeout(400)
    v = pg.evaluate("async () => (await import('/js/speicher.js')).hol('vorgaben')")
    pruef(v.get("sperrfristTage") == 9 and v.get("umfang") == "zugewiesen", "Vorgaben für alle Geräte: Sperrfrist und Datenumfang gespeichert", v)
    k = kopf("benutzer"); pruef(k[0] == "Benutzer" and "Selbst registrieren" in k and any(x.startswith("Mit Konto") for x in k) and "Vorgaben der Rollen" not in k, "Benutzer: Personen und Selbstregistrierung, ohne Rollen", k)
    k = kopf("benutzer/rechte"); pruef(k[:3] == ["Rechte", "Rechte je Benutzer", "Vorgaben der Rollen"], "Rechte: je Benutzer, je Rolle", k)
    k = kopf("konflikte"); pruef(k and k[0].startswith("Konflikte"), "Konflikte: eigener Abschnitt", k)
    for ab, soll in (("", ["Zustand", "Updates"]), ("/sicherung", ["Sicherung", "Zweiter Ablageort", "Letzte Sicherungen", "Alle Daten exportieren"]), ("/papierkorb", ["Papierkorb"]), ("/archiv", ["Archiv"]), ("/aufbewahrung", ["Aufbewahrung", "Papierkorb", "Archiv", "Endgültig löschen"]), ("/postfach", ["Allgemeines Mail-Postfach"]), ("/protokoll", ["Serverprotokoll"])):
        k = kopf("server" + ab); pruef(k == soll, "Server & Sicherung › %s: ein Thema je Seite" % soll[0], k)
    k = kopf("vorgaben"); pruef(pg.locator("#ein-abschnitte a.aktiv").inner_text().strip() == "Prüfregeln" and pg.locator("#vg-frist, #vg-ueb, #vg-firma").count() == 0, "alte Adresse …/vorgaben zeigt Prüfregeln (ohne Sperrfrist, Firma, Übergabe-Checkliste)", k)
    k = kopf("dokumente"); pruef(k == ["Logo", "Firmenlogo", "Firma"], "Dokumente › Logo: Firmenlogo und Firma", k)
    k = kopf("dokumente/vorlagen"); pruef(k == ["Vorlagen", "Word-Vorlagen"], "Dokumente › Vorlagen", k)
    k = kopf("hersteller"); pruef(pg.locator("#le-h, #le-a, #le-gt").count() == 3 and pg.locator("#le-l, #le-s").count() == 0, "Hersteller & Typen: Anlagen, Akkus, Gerätetypen", k)
    k = kopf("listen"); pruef(pg.locator("#le-ll > b").count() >= 5 and pg.locator("#le-h, #le-s").count() == 0, "Auswahllisten nach Thema gruppiert", k)
    # Import-Begriffe (20.12.2026, gewollt): je Bedeutung eine Zeile mit „erkennt schon“ und eigenem Feld statt Textfeldern „Schlüssel = Begriffe“
    k = kopf("importvorlagen"); pruef(k == ["Import", "Spalten der Kundenliste", "Anlagentypen", "Verträge", "Meldertypen"] and pg.locator("#iv-wort, #iv-kopf").count() == 0, "Import-Begriffe in vier Bereichen, ohne Word-Vorlagen", k)
    z = pg.locator('tr[data-ibz="kopf"]', has=pg.locator('input[data-k="nr"]'))
    pruef("kundennr" in z.inner_text() and pg.locator("#ib-kopf tr.ib-gruppe").count() == 4, "Spalten der Kundenliste in Gruppen, mitgelieferte Begriffe sichtbar", z.inner_text())
    z.locator("input").first.fill("Debitor-Konto"); z.locator('[data-a="ibNeu"]').click(); z.locator("input").nth(1).fill("Kd-Konto")   # je Begriff ein Feld (Vorgabe: keine Komma-Listen)
    pg.locator('tr[data-ibz="melder"]', has=pg.locator('input[data-k="ORM"]')).locator("input").first.fill("Rauchsensor")
    pg.locator('[data-a="ivSpeichern"]').click(); pg.wait_for_timeout(400)
    iv = pg.evaluate("async () => (await import('/js/speicher.js')).hol('importvorlagen')")
    pruef(iv.get("kopf", {}).get("nr") == ["Debitor-Konto", "Kd-Konto"] and iv.get("melder", {}).get("ORM") == ["Rauchsensor"], "eigene Begriffe je Bedeutung gespeichert", iv)
    gehe(pg, "#/einstellungen/importvorlagen", 1.0); z = pg.locator('tr[data-ibz="kopf"]', has=pg.locator('input[data-k="nr"]'))
    pruef([z.locator("input").nth(i).input_value() for i in range(3)] == ["Debitor-Konto", "Kd-Konto", ""], "gespeicherte Begriffe je in einem Feld, dazu ein leeres")
    pg.locator("#ib-suche input").fill("rauchsensor"); pg.wait_for_timeout(200)
    sicht = pg.locator("tr[data-ibz]:visible").count()
    pruef(sicht == 1 and pg.locator('tr[data-ibz="melder"]:visible input[data-k="ORM"]').count() >= 1 and pg.locator("#ib-kopf tr.ib-gruppe:visible").count() == 0, "Suche findet eigenen Begriff, blendet Rest aus", sicht)
    pg.locator("#ib-suche input").fill("")
    # Anleitungen stehen im Wiki (Bedienung des Servicebuchs); die Einstellungen verlinken sie mit dem Link „Hilfe“ (20.12.2026)
    for tab, art in (("geraet", "bedienung-koppeln"), ("geraete", "bedienung-koppeln"), ("abgleich", "bedienung-abgleich"), ("benutzer", "bedienung-benutzer"), ("techniker", "bedienung-benutzer"),
                     ("checklisten", "bedienung-checklisten"), ("importvorlagen", "bedienung-importbegriffe"), ("anlagentypen", "bedienung-pruefvorgaben"), ("pruefung", "bedienung-pruefvorgaben"), ("firma", "bedienung-firma"), ("listen/symbole", "bedienung-listen"), ("abgleich/kopplung", "bedienung-koppeln"), ("benutzer/rechte", "bedienung-benutzer"), ("dokumente/vorlagen", "bedienung-firma"), ("konflikte", "bedienung-abgleich")):
        gehe(pg, "#/einstellungen/" + tab, 0.3)
        try: pg.wait_for_selector('#einh a[data-anleitung="%s"]' % art, timeout=5000)   # Seiten wie „Meine Geräte“ zeichnen erst nach dem Laden (async)
        except Exception: pass
        pruef(pg.locator('#einh a[data-anleitung="%s"]' % art).count() >= 1, "Einstellungen › %s verlinkt die Anleitung %s" % (tab, art))
    gehe(pg, "#/einstellungen/checklisten", 1.0); pg.locator('#einh a[data-anleitung="bedienung-checklisten"]').first.click()
    pruef(pg.locator("dialog#anleitung-popup[open]").count() == 1 and "Pflicht laut TAB" in pg.inner_text("dialog#anleitung-popup"), "„Hilfe“ öffnet den Wiki-Artikel als Fenster"); pg.keyboard.press("Escape")
    pruef(pg.evaluate("(() => { const m = document.querySelector('.seitenmenue'); return getComputedStyle(m).overflowY === 'auto' && m.offsetHeight <= innerHeight - 64 && m.scrollHeight >= m.clientHeight; })()"), "lange Seitenleiste passt ins Fenster (eigene Bildlaufleiste)")
    namen = pg.evaluate("async () => { const F = await import('/js/fach.js'); return ['RWA', 'SAA', 'SIBE'].map(k => [F.typName(k), F.typInfo(k).kurz]); }")
    pruef(namen == [["Rauch-Wärme-Abzug", "RWA"], ["Sprachalarmierungsanlage", "SAA"], ["Sicherheitsbeleuchtung", "SiBe"]], "Anlagentypen umbenannt", namen)
    pg.close()


EINST = ["", "abgleich", "abgleich/daten", "geraete/vorgaben", "mail", "darstellung", "benutzer", "benutzer/rechte", "abgleich/kopplung", "abgleich/geraete", "dokumente", "dokumente/vorlagen", "listen", "anlagentypen", "vorgaben", "importvorlagen", "server", "server/protokoll", "info"]
REITER = ["uebersicht", "technik", "matrix", "pruefungen", "maengel", "termine", "vorgaenge", "anhaenge", "dokumente", "ereignisse"]


def seiten(ids):
    l = ["#/mein", "#/kalender", "#/termine", "#/", "#/wiki", "#/listen", "#/statistik"] + ["#/vorgaenge/" + k for k in ("auftraege", "instandsetzung", "errichtung", "ibn", "abnahme", "uebergabe", "klaerung")]
    l += ["#/vorgaenge/klaerung/" + ids["klid"]] if ids.get("klid") else []   # 1.6.0: Klärungsliste und Fallansicht
    l += ["#/einstellungen/" + k for k in EINST] + ["#/anlage/a1/" + r for r in REITER] + ["#/anlage/%s/%s" % (ids["aid"], r) for r in REITER]
    l += ["#/kunde/" + ids["kid"], "#/einsatz/" + ids["eid"]] + (["#/pruefung/" + ids["pid"]] if ids.get("pid") else [])
    return l


KARTEN_JS = """() => { const r = [];
  for (const t of document.querySelectorAll('#haupt table.liste:not(.breit), dialog[open] table.liste:not(.breit)')) {
    if (!t.offsetParent || !t.tHead) continue;
    const name = (t.id || t.className) + ' [' + [...t.tHead.querySelectorAll('th')].map(x => x.textContent.trim()).join('|').slice(0, 60) + ']';
    if (t.scrollWidth > t.clientWidth + 1) r.push(name + ' scrollt seitlich ' + t.scrollWidth + '/' + t.clientWidth);
    for (const tr of t.tBodies[0]?.rows || []) {
      if (!tr.cells.length) continue;
      if (getComputedStyle(tr).display !== 'grid' && !(t.classList.contains('kompakt') && t.offsetWidth <= t.parentElement.clientWidth)) { r.push(name + ' Zeile nicht als Karte'); break; }   // „kompakt“ (12.12.2026): kleine Tabelle bleibt Tabelle, solange sie passt
      const ohne = [...tr.cells].filter(td => !td.hasAttribute('data-l')); if (ohne.length) { r.push(name + ' Zelle ohne Beschriftung'); break; }
    } }
  return r; }"""


def a_karten(ctx, ids):
    pg = seite(ctx); pg.set_viewport_size({"width": 390, "height": 844})
    for h in seiten(ids):
        gehe(pg, h, 0.6)
        r = pg.evaluate(KARTEN_JS)
        pruef(not r, "Karten am Handy: " + h, r)
    gehe(pg, "#/vorgaenge/auftraege"); pg.fill("#au-suche", "7777"); pg.wait_for_timeout(600)
    pruef(not pg.evaluate(KARTEN_JS) and pg.locator("table.k-auftrag tbody tr").count() >= 1, "nach dem Suchen (Teil-Neuzeichnen) wieder Karten")
    pg.evaluate("""() => document.querySelector('#haupt').insertAdjacentHTML('beforeend', '<table class="liste" id="t-test"><thead><tr><th>Alpha</th><th>Beta</th><th></th></tr></thead><tbody><tr><td>1</td><td></td><td><button class="b">x</button></td></tr><tr><td>2</td><td><small></small></td><td></td></tr><tr><td colspan="3">Keine Einträge</td></tr></tbody></table>')""")
    pg.wait_for_timeout(200)
    z = pg.evaluate("""() => { const t = document.querySelector('#t-test'), c = t.tBodies[0].rows[0].cells, v = t.tBodies[0].rows[1].cells[0];
      const w = t.tBodies[0].rows[1].cells[1], v2 = t.tBodies[0].rows[2].cells[0];
      return { l: [c[0].dataset.l, c[1].dataset.l], aktion: c[2].classList.contains('aktion'), voll: v2.classList.contains('voll'), leer: getComputedStyle(c[1], '::after').content, leer2: getComputedStyle(w, '::after').content }; }""")
    pg.set_viewport_size({"width": 1400, "height": 900}); gehe(pg, "#/", 0.6)
    pruef(pg.evaluate("!document.querySelector('table.k-ue').classList.contains('karten')"), "am PC bleibt die Übersicht eine Tabelle")
    pg.set_viewport_size({"width": 1024, "height": 900}); gehe(pg, "#/anlage/a1/maengel", 0.6)
    pg.evaluate("""() => document.querySelector('#haupt').insertAdjacentHTML('beforeend', '<table class="liste" id="t-breit"><thead><tr>' + 'x'.repeat(12).split('').map((_, i) => '<th>Spalte ' + i + '</th>').join('') + '</tr></thead><tbody><tr>' + 'x'.repeat(12).split('').map(() => '<td>Brandmeldeanlagenhauptverteilerschrank</td>').join('') + '</tr></tbody></table>')""")
    pg.wait_for_timeout(200)
    pruef(pg.evaluate("document.querySelector('#t-breit').classList.contains('karten') && document.documentElement.scrollWidth <= document.documentElement.clientWidth"), "Tablet: zu breite Tabelle wird zu Karten, Seite scrollt nicht")
    pg.set_viewport_size({"width": 390, "height": 844}); gehe(pg, "#/vorgaenge/auftraege", 0.4)
    pruef(z["l"] == ["Alpha", "Beta"] and z["aktion"] and z["voll"] and "–" in z["leer"] and "–" in z["leer2"], "eingefügte Tabelle: Beschriftung, Aktionszelle, volle Zeile, leere Zelle (auch mit leerem Element) zeigt –", z)
    pg.close()


def a_bilder(ctx, ids):
    """Kein Test: Bildschirmfotos zur Sichtprüfung nach /tmp/sb_bilder (nur auf Anforderung: Abschnitt „bilder“)."""
    os.makedirs("/tmp/sb_bilder", exist_ok=True)
    pg = seite(ctx)
    for w in (390, 1024):
        pg.set_viewport_size({"width": w, "height": 844})
        for h in ["#/", "#/vorgaenge/auftraege", "#/termine", "#/anlage/a1/maengel", "#/anlage/a1/technik", "#/anlage/%s/uebersicht" % ids["aid"], "#/kalender", "#/einstellungen/benutzer", "#/listen"]:
            gehe(pg, h, 0.6); pg.screenshot(path="/tmp/sb_bilder/%d_%s.png" % (w, h.strip("#/").replace("/", "_")[:40] or "start"), full_page=True)
    pg.set_viewport_size({"width": 390, "height": 844}); gehe(pg, "#/termine"); pg.click("#menue-knopf"); pg.wait_for_timeout(200)
    pg.screenshot(path="/tmp/sb_bilder/390_menue_offen.png")
    pg.close()


RASTER_JS = """k => { const t = document.querySelector('#haupt table.' + k); if (!t) return { fehlt: true };
  const pos = {}, abw = [];
  for (const tr of t.tBodies[0].rows) {
    const tops = [...new Set([...tr.cells].filter(c => c.offsetParent).map(c => c.offsetTop))].sort((a, b) => a - b);
    for (const c of tr.cells) { if (!c.offsetParent || c.classList.contains('voll')) continue;
      const p = Math.round(c.offsetLeft) + '/' + tops.indexOf(c.offsetTop), l = c.dataset.l || '#' + c.cellIndex;
      if (l in pos && pos[l] !== p) abw.push(l + ': ' + pos[l] + ' ≠ ' + p); else pos[l] = p; } }
  return { zeilen: t.tBodies[0].rows.length, abw }; }"""


def a_raster(ctx, ids):
    pg = seite(ctx); pg.set_viewport_size({"width": 390, "height": 844})
    aid = ids["aid"]
    for h, k in (("#/", "k-ue"), ("#/termine", "k-termin"), ("#/anlage/%s/termine" % aid, "k-termin"), ("#/anlage/a1/maengel", "k-mangel"),
                 ("#/vorgaenge/instandsetzung", "k-einsatz"), ("#/anlage/%s/einsaetze" % aid, "k-einsatz"), ("#/vorgaenge/auftraege", "k-auftrag"),
                 ("#/anlage/%s/notizen" % aid, "k-auftrag"), ("#/anlage/a1/pruefungen", "k-pruef"), ("#/einstellungen/benutzer", "k-benutzer")):
        gehe(pg, h, 0.6)
        r = pg.evaluate(RASTER_JS, k)
        pruef(not r.get("fehlt") and not r["abw"], "eigenes Raster %s auf %s: gleiche Angabe an gleicher Stelle (%s Karten)" % (k, h, r.get("zeilen")), r)
    gehe(pg, "#/", 0.6)
    q = pg.evaluate("""() => [...document.querySelectorAll('table.liste.k-ue tbody tr')].map(tr => { const c = [...tr.querySelectorAll('.qfelder .q')];
      return { n: c.length, tops: new Set(c.map(x => x.offsetTop)).size, breiten: new Set(c.map(x => Math.round(x.offsetWidth))).size }; })""")
    pruef(q and all(x["tops"] == 1 and (x["n"] != 4 or x["breiten"] == 1) for x in q) and any(x["n"] == 4 for x in q), "Übersicht: Q1–Q4 als Leiste mit vier gleich breiten Feldern", q)
    bg = pg.evaluate("getComputedStyle(document.querySelector('table.k-ue .q.ok')).backgroundColor")
    pruef(bg not in ("rgba(0, 0, 0, 0)", "transparent"), "Quartalsfelder behalten ihre Farbe", bg)
    pg.close()


UEBERLAUF_JS = """() => { const D = document.documentElement, W = D.clientWidth, r = [];
  if (D.scrollWidth > W + 1) r.push('Seite scrollt seitlich +' + (D.scrollWidth - W));
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/)[0] : '') + ' „' + (e.textContent || '').trim().slice(0, 30) + '“';
  const rollt = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
  for (const e of document.querySelectorAll('#haupt *, .kopf *, dialog[open] *')) {
    if (e.children.length || !e.offsetParent || e.closest('.breit, table.matrix, .mzeile, option, select, svg, .sigflaeche, canvas')) continue;
    const cs = getComputedStyle(e), b = e.getBoundingClientRect();
    if (cs.overflowX === 'visible' && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && !rollt(e)) r.push('Schrift ragt heraus: ' + name(e) + ' ' + e.scrollWidth + '>' + e.clientWidth);
    if (b.width > 0 && b.right > W + 1 && !rollt(e)) r.push('ragt über den Rand: ' + name(e) + ' rechts ' + Math.round(b.right));
    if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && !e.closest('.kopf') && !e.title) r.push('Text abgeschnitten: ' + name(e));
  }
  for (const e of document.querySelectorAll('#haupt h1, #haupt h2, #haupt h3, dialog[open] h2, dialog[open] h3')) { if (e.offsetParent && !e.closest('.nur-vorlesen') && (e.textContent || '').trim().length > 10 && e.offsetWidth < 70) r.push('Überschrift zusammengedrückt: ' + name(e) + ' ' + e.offsetWidth + ' px'); }
  return [...new Set(r)].slice(0, 8); }"""


def a_ueberlauf(ctx, ids):
    pg = seite(ctx)
    for w in (360, 390, 768, 820, 1024, 1180, 1400):
        pg.set_viewport_size({"width": w, "height": 900})
        schlecht = {}
        for h in seiten(ids):
            gehe(pg, h, 0.45)
            r = pg.evaluate(UEBERLAUF_JS)
            if r:
                schlecht[h] = r
        if schlecht:
            json.dump(schlecht, open("/tmp/sb_ueberlauf_%d.json" % w, "w"), ensure_ascii=False, indent=1)
        pruef(not schlecht, "keine überstehende Schrift, nichts über den Rand bei %d px" % w, sorted(schlecht))
    pg.close()


def a_datenblock(ctx, ids):
    pg = seite(ctx)
    # seit 25.12.2026: Angaben der Anlage im Kopf (dl.sk-dl) und unter „Weitere Angaben zur Anlage“ (dl.st-felder)
    karte = """s => [...document.querySelectorAll(s + ' dt')].map(dt => [dt.textContent.trim(), dt.nextElementSibling?.textContent.trim()])"""
    L = ("#an-kennzahlen dl.sk-dl", "#an-weitere dl.st-felder")
    gehe(pg, "#/anlage/a1/uebersicht", 0.6); a1 = {t: pg.evaluate(karte, t) for t in L}
    gehe(pg, "#/anlage/%s/uebersicht" % ids["aid"], 0.6); te = {t: pg.evaluate(karte, t) for t in L}
    for t in a1:
        pruef(a1[t] and te[t] and [x[0] for x in a1[t]] == [x[0] for x in te[t]], "Datenblock %s: gleiche Zeilen bei beiden Anlagen" % t, [a1[t], te[t]])
    o = dict(te["#an-weitere dl.st-felder"])
    pruef(o.get("Firmware") == "–" and o.get("Bemerkung zur Zentrale") == "–", "fehlende Angaben zeigen „–“ an ihrem Platz", o)
    pg.close()


def a_menue(ctx, ids):
    """Handy (1.5.5): Abgleich-Punkt links (gleich groß, gedrückt halten → Einstellungen › Abgleich), Menü-Knopf rechts, Menü als Überlagerung mit Abmelden."""
    pg = seite(ctx); pg.set_viewport_size({"width": 390, "height": 844}); gehe(pg, "#/")
    k, c = pg.locator("#menue-knopf"), pg.locator("#chip")
    lage = pg.evaluate("(() => { const r = e => document.querySelector(e).getBoundingClientRect(); return { chip: r('#chip').left, marke: r('.kopf .marke').left, knopf: r('#menue-knopf').right, W: innerWidth }; })()")
    pruef(lage["chip"] < lage["marke"] and lage["knopf"] > lage["W"] - 20, "Kopfzeile Handy: Abgleich links, Menü-Knopf rechts", lage)
    pruef(not pg.locator('.kopf [data-a="abmelden"]').is_visible() and not pg.locator(".kopf nav").is_visible(), "Abmelden und Menüleiste nicht in der Kopfzeile")
    groessen = set()
    for zustand in ("{laeuft:true}", "{online:false, offen:3}", "{fehler:'x'}", "{offen:1234}", "{}"):
        groessen.add(tuple(pg.evaluate("""async z => { const S = (await import('/js/speicher.js')).S, alt = { laeuft: S.laeuft, online: S.online, offen: S.offen, fehler: S.fehler, warte: S.warte };
          Object.assign(S, { laeuft: false, online: true, offen: 0, fehler: '', warte: 0 }, z); window.dispatchEvent(new Event('sb-status')); (await import('/js/app.js')).chipNeu?.();
          const b = document.querySelector('#chip').getBoundingClientRect(), t = document.querySelector('#chip .kurz').textContent.trim(); Object.assign(S, alt); return [Math.round(b.width), Math.round(b.height), t.length <= 3]; }""", zustand)))
    pruef(len(groessen) == 1 and list(groessen)[0][2], "Abgleich-Punkt bei jedem Zustand gleich groß, Kurzzeichen", sorted(groessen))
    k.click(); pg.wait_for_timeout(250)
    m = pg.locator("#menue-feld")
    box = pg.evaluate("(() => { const b = document.querySelector('#menue-feld').getBoundingClientRect(); const l = [...document.querySelectorAll('#menue-feld nav a')].map(a => a.getBoundingClientRect()); return { w: b.width, h: b.height, min: Math.min(...l.map(x => x.height)), oben: Math.min(...l.map(x => x.top)), sp: getComputedStyle(document.querySelector('#menue-feld nav')).gridTemplateColumns.split(' ').length }; })()")
    pruef(m.is_visible() and box["w"] >= 389 and box["h"] >= 843 and k.get_attribute("aria-expanded") == "true", "Menü legt sich über den ganzen Bildschirm", box)
    pruef(pg.locator("#menue-feld nav a").count() == len(MENUE) and box["min"] >= 48 and box["oben"] > 844 * 0.3 and box["sp"] == 2, "große Einträge in 2 Spalten im unteren Bereich", box)
    pruef(pg.locator('#menue-feld [data-a="abmelden"]').is_visible() and "Anna Admin" in m.inner_text(), "Menü: Name und Abmelden")
    pruef(pg.evaluate("getComputedStyle(document.body).overflow") == "hidden", "Seite dahinter scrollt nicht")
    pg.locator("#menue-feld nav a", has_text="Vorgänge").click(); pg.wait_for_timeout(400)
    pruef(pg.evaluate("location.hash").startswith("#/vorgaenge") and not m.is_visible(), "Auswahl führt zur Seite und schließt das Menü")
    k.click(); pg.keyboard.press("Escape"); pg.wait_for_timeout(200); pruef(not m.is_visible(), "Escape schließt das Menü")
    k.click(); pg.locator('#menue-feld [data-a="menueZu"]').click(); pg.wait_for_timeout(200); pruef(not m.is_visible(), "„Schließen“ schließt das Menü")
    gehe(pg, "#/", 0.4)
    pg.evaluate("""async () => { const c = document.querySelector('#chip'), b = c.getBoundingClientRect(), o = { bubbles: true, pointerType: 'touch', clientX: b.x + 5, clientY: b.y + 5, pointerId: 3 };
      c.dispatchEvent(new PointerEvent('pointerdown', o)); await new Promise(r => setTimeout(r, 750)); c.dispatchEvent(new PointerEvent('pointerup', o)); c.click(); }""")
    pg.wait_for_timeout(500)
    pruef(pg.evaluate("location.hash") == "#/einstellungen/abgleich", "Abgleich-Punkt gedrückt halten → Einstellungen › Abgleich", pg.evaluate("location.hash"))
    pg.set_viewport_size({"width": 1400, "height": 900}); gehe(pg, "#/", 0.4)
    pruef(not k.is_visible() and pg.locator(".kopf nav").is_visible() and pg.locator('.kopf [data-a="abmelden"]').is_visible() and "Abgeglichen" in c.inner_text() + (c.get_attribute("title") or ""), "PC: Menüleiste, Abmelden und Abgleich-Text wie bisher")
    pg.close()


def a_kalender(ctx, ids):
    pg = seite(ctx); pg.set_viewport_size({"width": 390, "height": 844}); gehe(pg, "#/kalender", 0.6)
    w = pg.evaluate("(() => { const t = document.querySelector('table.kalender'); return [t.scrollWidth, t.parentElement.clientWidth, document.documentElement.scrollWidth, document.documentElement.clientWidth]; })()")
    pruef(w[0] <= w[1] + 1 and w[2] <= w[3], "Handy: Monat passt in sieben Spalten", w)
    tag = pg.locator('.kaltag[data-d="%s"]' % ids["tag"])      # Tag des Testtermins (nicht „heute“: Lauf über Mitternacht)
    pruef(tag.count() == 1 and tag.locator(".kpunkt").count() >= 1, "Tag mit Termin zeigt eine Markierung")
    pruef(pg.locator("table.kalender .kterm").first.is_visible() is False, "Handy: Terminknöpfe nicht im Monatsraster")
    tag.click(); pg.wait_for_timeout(300)
    pruef(pg.locator("#ka-tag .kterm", has_text=WORT[:20]).count() >= 1, "Antippen des Tages zeigt seine Termine darunter")
    pg.set_viewport_size({"width": 1400, "height": 900}); gehe(pg, "#/kalender", 0.6)
    pruef(pg.locator("table.kalender .kterm", has_text=WORT[:20]).first.is_visible() and not pg.locator(".kaltag").first.is_visible() and not pg.locator("#ka-tag").is_visible(), "PC: Termine stehen wie bisher im Tag")
    pg.close()


def wisch(pg, sel, dx, dy=0, dauer=120):
    """Wischgeste (Touch-Ereignisse mit Zwischenschritten) auf dem ersten passenden Element; dx < 0 = nach links."""
    pg.evaluate("""async ([sel, dx, dy, dauer]) => { const el = document.querySelector(sel); el.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 60));
      const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + Math.min(b.height / 2, 40);
      const t = (cx, cy) => new Touch({ identifier: 7, target: el, clientX: cx, clientY: cy });
      el.dispatchEvent(new TouchEvent('touchstart', { touches: [t(x, y)], changedTouches: [t(x, y)], bubbles: true, cancelable: true }));
      for (let i = 1; i <= 4; i++) { await new Promise(r => setTimeout(r, dauer / 5)); el.dispatchEvent(new TouchEvent('touchmove', { touches: [t(x + dx * i / 5, y + dy * i / 5)], changedTouches: [t(x + dx * i / 5, y + dy * i / 5)], bubbles: true, cancelable: true })); }
      await new Promise(r => setTimeout(r, dauer / 5));
      el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(x + dx, y + dy)], bubbles: true, cancelable: true })); }""", [sel, dx, dy, dauer])
    pg.wait_for_timeout(450)


def a_wischen(ctx, ids):
    pg = seite(ctx); pg.set_viewport_size({"width": 390, "height": 844})
    gehe(pg, "#/anlage/a1/uebersicht", 0.6)
    wisch(pg, "#an-kennzahlen", -120); pruef(pg.evaluate("location.hash") == "#/anlage/a1/technik", "nach links wischen: nächster Reiter", pg.evaluate("location.hash"))
    wisch(pg, "#haupt h1", 120); pruef(pg.evaluate("location.hash") == "#/anlage/a1/uebersicht", "nach rechts wischen: vorheriger Reiter", pg.evaluate("location.hash"))
    wisch(pg, "#haupt h1", 120); pruef(pg.evaluate("location.hash") == "#/anlage/a1/uebersicht", "am ersten Reiter: kein Umlauf")
    wisch(pg, "#haupt h1", -30, 200); pruef(pg.evaluate("location.hash") == "#/anlage/a1/uebersicht", "senkrechte Bewegung wechselt nicht")
    wisch(pg, "#haupt h1", -40); pruef(pg.evaluate("location.hash") == "#/anlage/a1/uebersicht", "kurze Bewegung wechselt nicht")
    gehe(pg, "#/anlage/a1/technik/steuermatrix", 0.6)   # seit der Liste vom 13.12.2026 ein Reiter der Anlagentechnik
    if pg.locator("table.matrix").count():
        wisch(pg, "table.matrix", -120); pruef(pg.evaluate("location.hash") == "#/anlage/a1/technik/steuermatrix", "Wischen auf der Steuermatrix wechselt nicht")
    gehe(pg, "#/anlage/a1/uebersicht", 0.6)
    # Die Prüfung „Wischen in einem Eingabefeld wechselt nicht“ an dieser Stelle war wirkungslos: Sie traf ein Häkchen (auf dem das Wischen laut wischen.js zählt) und
    # galt als bestanden, weil die Folgeseite kein Feld hatte. Seit dem 13.12.2026 hat „Meldegruppen“ Felder – deshalb hier die tatsächliche Regel; Textfelder prüft „Start im Eingabefeld mit Schreibmarke“.
    if pg.locator('#haupt input[type=checkbox]').count():
        wisch(pg, "#haupt input[type=checkbox]", -120); pruef(pg.evaluate("location.hash") == "#/anlage/a1/technik", "Start auf einem Häkchen zählt (nächster Reiter)", pg.evaluate("location.hash"))
    gehe(pg, "#/vorgaenge/auftraege", 0.5)
    wisch(pg, "#haupt h1", -120); pruef(pg.evaluate("location.hash") == "#/vorgaenge/instandsetzung", "Vorgänge: Wischen wechselt den Unterreiter", pg.evaluate("location.hash"))
    gehe(pg, "#/anlage/a1/uebersicht", 0.5); wisch(pg, "#haupt h1", -110, 70, dauer=850)
    pruef(pg.evaluate("location.hash") == "#/anlage/a1/technik", "langsame, schräge Geste (0,85 s, 110/70 px) zählt", pg.evaluate("location.hash"))
    gehe(pg, "#/anlage/a1/maengel", 0.5); wisch(pg, "#ainhalt table.liste tbody tr td", -120)
    pruef(pg.evaluate("location.hash") == "#/anlage/a1/termine", "Start auf einer Karte der Liste zählt", pg.evaluate("location.hash"))
    pid = pruefung_starten(pg, "a1"); gehe(pg, "#/pruefung/%s/kopf" % pid, 0.6)
    h0 = pg.evaluate("location.hash"); wisch(pg, "#haupt #kopff select", -120)
    pruef(pg.evaluate("location.hash") != h0, "Prüfung: Start auf einer Auswahlliste zählt (Schritt wechselt)", [h0, pg.evaluate("location.hash")])
    gehe(pg, "#/pruefung/%s/kopf" % pid, 0.5); pg.locator("#haupt #kopff input:not([type=checkbox])").first.focus(); wisch(pg, "#haupt #kopff input:not([type=checkbox])", -120)
    pruef(pg.evaluate("location.hash") == h0, "Start im Eingabefeld mit Schreibmarke wechselt nicht")
    pg.evaluate("document.activeElement.blur()"); gehe(pg, "#/anlage/a1/uebersicht", 0.5); h0 = pg.evaluate("location.hash"); wisch(pg, "#haupt .seitenmenue", -120)      # 30.12.2026: die Wartung hat keine Reiterleiste mehr
    pruef(pg.evaluate("location.hash") == h0 or pg.evaluate("(() => { const l = document.querySelector('#haupt .seitenmenue'); return l.scrollWidth <= l.clientWidth + 1; })()"), "Start auf der scrollenden Reiterleiste wechselt nicht")
    gehe(pg, "#/einstellungen", 0.8)
    wisch(pg, "#haupt h2", -120); pruef(pg.evaluate("location.hash") == "#/einstellungen/konto/mail", "Einstellungen: Wischen wechselt den Abschnitt (Anmeldung → E-Mail)", pg.evaluate("location.hash"))
    pg.close()


def anlage(pg, aid):
    return pg.evaluate("async id => { const m = await import('/js/speicher.js'); return m.hol(id); }", aid)


def a_intervall(ctx, ids):
    """Wartungsintervall (1.5.4) und Felder je Intervall in der Übersicht (1.5.5)."""
    pg = seite(ctx); aid = ids["aid"]
    def bearbeiten(iv=None, start=None):
        gehe(pg, "#/anlage/%s/uebersicht" % aid, 0.5); pg.locator('[data-a="anlageBearb"]').click()
        d = pg.locator("dialog[open]")
        d.evaluate("d => d.querySelectorAll('[required]').forEach(e => { if (!e.value) { if (e.tagName === 'SELECT') e.selectedIndex = 1; else e.value = 'keine'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } })")
        if iv is not None: d.locator('[data-plan="iv"]').select_option(iv)
        if start is not None: d.locator('[data-plan="start"]').select_option(start)
        return d
    d = bearbeiten()
    pruef(d.locator("[data-soll]").count() == 0 and d.locator('[data-plan="iv"]').input_value() == "3", "Dialog: keine Quartalshaken, Bestand vierteljährlich = 3 Monate")
    pruef("alle" not in " ".join(d.locator('[data-plan="iv"] option').all_inner_texts()), "Auswahl ohne „alle“")
    d.locator("button[value=ok]").last.click(); pg.wait_for_timeout(400)
    pruef(anlage(pg, aid)["soll"] == [True] * 4, "Speichern ohne Änderung lässt die Soll-Quartale gleich", anlage(pg, aid)["soll"])
    def felder_ue():
        gehe(pg, "#/", 0.6)
        return pg.evaluate("""w => { const tr = [...document.querySelectorAll('table.k-ue tbody tr')].find(r => r.textContent.includes(w)); const c = [...tr.querySelectorAll('.qfelder .q')];
          return { l: c.map(x => x.dataset.lf), tops: new Set(c.map(x => x.offsetTop)).size, breiten: new Set(c.map(x => Math.round(x.offsetWidth / 3))).size,
                   iv: tr.querySelector('td[data-l="Intervall"]')?.textContent.trim() }; }""", WORT)
    for iv, start, l, txt in (("6", "4", ["1. Halbjahr", "2. Halbjahr"], "6 Monate"), ("12", "7", ["jährlich"], "12 Monate"), ("1", None, ["monatlich"], "1 Monat"),
                              ("4", "1", ["Jan–Apr", "Mai–Aug", "Sep–Dez"], "4 Monate"), ("24", "10", ["2-jährlich"], "24 Monate"), ("36", "2", ["3-jährlich"], "36 Monate"), ("3", None, ["Q1", "Q2", "Q3", "Q4"], "3 Monate")):
        bearbeiten(iv, start).locator("button[value=ok]").last.click(); pg.wait_for_timeout(400)
        f = felder_ue(); pruef(f["l"] == l and f["tops"] == 1 and f["breiten"] == 1 and f["iv"].startswith(txt), "Intervall %s Monate → Felder %s, gleich breit in einer Zeile" % (iv, l), f)
    a = anlage(pg, aid); pruef(a["soll"] == [True] * 4, "zurück auf 3 Monate")
    gehe(pg, "#/anlage/%s/uebersicht" % aid, 0.5)
    pruef("3 Monate" in pg.locator("#haupt").inner_text() and "alle 3 Monate" not in pg.locator("#haupt").inner_text(), "Anlage: Intervall ohne „alle“")
    pg.set_viewport_size({"width": 390, "height": 844}); f = felder_ue()
    pruef(f["l"] == ["Q1", "Q2", "Q3", "Q4"] and f["tops"] == 1 and f["breiten"] == 1, "Handy: Felder gleich breit in einer Zeile", f)
    pg.close()


def a_uebersicht2(ctx, ids):
    """Kundenliste: Filter fällig/überfällig, Sortieren ohne „nach“, ganze Zeile anklickbar, Kundenname → Kundenseite; Titelzeilen wie im Kalender."""
    mctx = ctx.browser.new_context(viewport={"width": 1400, "height": 900}); pg = seite(mctx, "maus")
    pg.goto(URL); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
    gehe(pg, "#/", 0.6); pg.wait_for_selector("table.k-ue tbody tr[data-anlage]")
    # Markierung der Zeile unter dem Mauszeiger (eigener Kontext ohne Berührung, sonst gilt „hover:hover“ nicht): durchgehend über alle Zellen (auch die Wartungsfelder), Quartalsfelder heben sich weiter ab
    HG = """() => { const tr = document.querySelector('table.k-ue tbody tr[data-anlage]'), f = x => getComputedStyle(x).backgroundColor;
      return { zellen: [...new Set([...tr.cells].map(f))], q: [...new Set([...tr.querySelectorAll('.qfelder .q')].map(f))].concat(['ok', 'plan', 'offen'].map(k => { const t = document.createElement('span'); t.className = 'q ' + k; tr.querySelector('.qfelder').append(t); const r = f(t); t.remove(); return r; })) }; }"""
    for modus in ("hell", "dunkel"):
        pg.evaluate("m => document.documentElement.dataset.modus = m", modus)
        pg.mouse.move(5, 5); pg.wait_for_timeout(150); vor = pg.evaluate(HG)
        pg.locator("table.k-ue tbody tr[data-anlage]").first.locator("td").nth(4).hover(); pg.wait_for_timeout(150); auf = pg.evaluate(HG)
        pruef(len(auf["zellen"]) == 1 and auf["zellen"] != vor["zellen"], "Übersicht (%s): Markierung der Zeile durchgehend, eine Farbe über alle Zellen" % modus, [vor, auf])
        pruef(auf["q"] == vor["q"] and not set(auf["q"]) & set(auf["zellen"]), "Übersicht (%s): Quartalsfelder behalten ihre Farbe und heben sich von der Markierung ab" % modus, [vor, auf])
    mctx.close()
    pg = seite(ctx); gehe(pg, "#/", 0.6)
    o = [x.strip() for x in pg.locator('select[data-c="ueFilter"] option').all_inner_texts()]
    pruef(o[:4] == ["Alle Anlagen", "Überfällig", "Fällig in 30 Tagen", "Fällig in 90 Tagen"], "Filter: überfällig, fällig in 30/90 Tagen", o)
    so = [x.strip() for x in pg.locator('select[data-c="ueSort"] option').all_inner_texts()]
    pruef(so and not any(x.lower().startswith(("nach", "sortiert")) for x in so) and so[0] == "Kunde", "Sortieren ohne „nach“", so)
    pruef(pg.locator('select[data-c="ueSort"]').get_attribute("aria-label") == "Sortieren", "Feld beschriftet „Sortieren“")
    erwartet = pg.evaluate("""async () => { const F = await import('/js/fach.js'), h = new Date().toISOString().slice(0, 10), r = {};
      for (const a of F.anlagen(a => !a.ehemalig)) { const f = F.faelligVon(a, h); r[a.id] = [f.ueber.length > 0, F.faelligIn(f, h, 30), F.faelligIn(f, h, 90)]; } return r; }""")
    for i, (wert, name) in enumerate((("ueber", "Überfällig"), ("f30", "Fällig in 30 Tagen"), ("f90", "Fällig in 90 Tagen"))):
        pg.locator('select[data-c="ueFilter"]').select_option(wert); pg.wait_for_timeout(400)
        da = set(pg.evaluate("[...document.querySelectorAll('table.k-ue tbody tr[data-anlage]')].map(t => t.dataset.anlage)"))
        soll = {k for k, v in erwartet.items() if v[i]}
        pruef(da == soll, "Filter „%s“ zeigt genau die passenden Anlagen" % name, [sorted(da), sorted(soll)])
    pg.locator('select[data-c="ueFilter"]').select_option(""); pg.wait_for_timeout(300)
    z = pg.locator('table.k-ue tbody tr[data-anlage="%s"]' % ids["aid"])
    z.locator('td[data-l="Techniker"]').click(); pg.wait_for_timeout(400)
    pruef(pg.evaluate("location.hash").startswith("#/anlage/%s" % ids["aid"]), "Klick auf die Zeile öffnet die Anlage", pg.evaluate("location.hash"))
    gehe(pg, "#/", 0.6); z.locator('a[href^="#/kunde/"]').click(); pg.wait_for_timeout(400)
    pruef(pg.evaluate("location.hash") == "#/kunde/" + ids["kid"], "Klick auf den Kundennamen öffnet die Kundenseite", pg.evaluate("location.hash"))
    def kopf(h):
        gehe(pg, h, 0.6)
        return pg.evaluate("""() => { const t = document.querySelector('#haupt .titelzeile'), w = t.nextElementSibling, fs = [...w.querySelectorAll('input, select, .b')].filter(e => e.offsetParent);
          return { w: w.className, hoehen: [...new Set(fs.map(e => Math.round(e.getBoundingClientRect().height)))], letzter: [...t.querySelectorAll('.knopfreihe > .b')].pop()?.classList.contains('primaer') }; }""")
    for w in (1400, 390):
        pg.set_viewport_size({"width": w, "height": 900})
        ue, ka = kopf("#/"), kopf("#/kalender")
        pruef(ue["w"] == ka["w"] == "werkzeug" and len(ue["hoehen"]) == 1 and ue["hoehen"] == ka["hoehen"] and ue["letzter"] and ka["letzter"], "Übersicht und Kalender: gleiche Titel- und Werkzeugzeile bei %d px" % w, [ue, ka])
    pg.close()


def suche(pg, text, klick=True):
    """Suchfenster (oberster Dialog): Text eingeben, ersten Treffer wählen."""
    d = pg.locator("dialog[open]").last
    d.locator("#sw-suche").fill(text); pg.wait_for_timeout(250)
    n = d.locator(".sw-treffer").count()
    if klick and n: d.locator(".sw-treffer").first.click(); pg.wait_for_timeout(300)
    return n


def a_suchwahl(ctx, ids):
    pg = seite(ctx); gehe(pg, "#/kalender", 0.6)
    n0 = pg.evaluate("async id => (await import('/js/speicher.js')).liste('termin', t => t.anlage === id).length", ids["aid"])
    pg.locator('.titelzeile [data-a="kaNeu"]').click()
    pg.wait_for_selector("dialog[open] #te-objekt", state="attached"); d = pg.locator("dialog[open]").last
    pruef(d.locator('[data-a="swWahl"]', has_text="Objekt auswählen").count() == 1, "Termin: Knopf „Objekt auswählen“")
    d.locator('[data-a="swWahl"]').click(); pg.wait_for_timeout(300)
    pruef(suche(pg, "gibtesnicht", False) == 0 and pg.locator("dialog[open] .sw-leer").last.is_visible(), "Suchfenster: Hinweis bei keinem Treffer")
    pruef(suche(pg, "ohne OBJEKT") == 1, "Suchfenster: alle Wörter, Groß-/Kleinschreibung egal → ein Treffer")
    d = pg.locator("dialog[open]").last
    pruef(WORT in d.inner_text() and pg.locator("dialog[open]").count() == 1, "nach der Wahl: Termin beim gewählten Objekt planen", d.inner_text()[:120])
    d.evaluate("d => d.querySelectorAll('[required]').forEach(e => { if (!e.value) { if (e.tagName === 'SELECT') e.selectedIndex = 1; else e.value = 'keine'; } })")
    d.locator("button[value=ok]").last.click(); pg.wait_for_timeout(500)
    n1 = pg.evaluate("async id => (await import('/js/speicher.js')).liste('termin', t => t.anlage === id).length", ids["aid"])
    pruef(n1 == n0 + 1, "Termin mit Anlage gespeichert", [n0, n1])
    # Neuer Kunde / neue Anlage: Kunde und Objekt über das Suchfenster, „wie Kunde“
    gehe(pg, "#/", 0.5); pg.locator('[data-a="neueAnlage"]').click()
    d = pg.locator("dialog[open]").last
    pruef(d.locator("select#nk-k, select#nk-o").count() == 0 and d.locator('[data-a="swWahl"]').count() == 2, "Neue Anlage: Kunde und Objekt über Suchfenster statt Liste")
    d.locator("#k-name").fill("Neu AG"); d.locator("#k-strasse").fill("Weg 1"); d.locator("#k-plz").fill("30159"); d.locator("#k-ort").fill("Hannover")
    d.locator('[data-a="wieKunde"]').click()
    w = [d.locator("#o-" + f).input_value() for f in ("name", "strasse", "plz", "ort")]
    pruef(w == ["Neu AG", "Weg 1", "30159", "Hannover"], "„wie Kunde“ übernimmt Name und Anschrift", w)
    d.locator('.suchwahl[data-art="kunde"] [data-a="swWahl"]').click(); pg.wait_for_timeout(300)
    n = suche(pg, "99001"); d = pg.locator("dialog[open]").last
    pruef(n == 1 and d.locator("#nk-k").input_value() == ids["kid"] and not d.locator("#nk-kf").is_visible(), "Kunde über Kundennummer gefunden und gewählt", [n, d.locator("#nk-k").input_value(), ids["kid"], d.evaluate("d => [d.querySelector('#nk-kf').hidden, getComputedStyle(d.querySelector('#nk-kf')).display, d.querySelector('#nk-ow').hidden]")])
    d.locator('.suchwahl[data-art="objekt"] [data-a="swWahl"]').click(); pg.wait_for_timeout(300)
    pruef(suche(pg, "ohne straße") == 1 and d.locator("#nk-o").input_value() == ids["oid"], "Objekt: nur Objekte des gewählten Kunden")
    pg.keyboard.press("Escape")
    # Auftrag anlegen (Vorgänge) und Listenfilter
    gehe(pg, "#/vorgaenge/auftraege", 0.5); pg.locator('[data-a="auftragNeuGlobal"]').click()
    d = pg.locator("dialog[open]").last; d.locator('.suchwahl[data-art="anlage"] [data-a="swWahl"]').click(); pg.wait_for_timeout(300)
    pruef(suche(pg, "kartenansicht") == 1 and d.locator("#au-anlage").input_value() == ids["aid"], "Auftrag: Anlage über Suchfenster")
    pg.keyboard.press("Escape")
    gehe(pg, "#/listen", 0.5)
    pruef(pg.locator('select[data-c="liKunde"]').count() == 0 and pg.locator('.suchwahl[data-art="kunde"]').count() == 1, "Listen: Kundenfilter über Suchfenster")
    pg.set_viewport_size({"width": 390, "height": 844}); pg.locator('.suchwahl [data-a="swWahl"]').click(); pg.wait_for_timeout(300)
    pruef(not pg.evaluate(UEBERLAUF_JS), "Suchfenster am Handy ohne Überlauf", pg.evaluate(UEBERLAUF_JS))
    pg.close()


def a_navigation2(ctx, ids):
    """„Mein Bereich“ als Startseite (Liste 14.12.2026, vorher Kalender), Anlage-Reiter Vorgänge, Anlegen in den Unterreitern von Vorgänge."""
    c2 = ctx.browser.new_context(viewport={"width": 1400, "height": 900}); pg = seite(c2, "start")
    pg.goto(URL); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("#anm button.primaer")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    pruef(pg.evaluate("location.hash") == "#/mein", "nach der Anmeldung: Mein Bereich", pg.evaluate("location.hash"))
    gehe(pg, "#/", 0.4); pruef(pg.locator("h1", has_text="Übersicht").is_visible(), "#/ bleibt die Übersicht")
    pg.locator(".kopf a.marke").click(); pg.wait_for_timeout(300); pruef(pg.evaluate("location.hash") == "#/mein", "Klick auf „BMA Servicebuch“ → Mein Bereich")
    c2.close()
    pg = seite(ctx); gehe(pg, "#/anlage/%s/vorgaenge" % ids["aid"], 0.6)
    t = [x.strip().split("\n")[0] for x in pg.locator(".seitenmenue a").all_inner_texts()]
    pruef("Vorgänge" in t and "Einsätze" not in t and "Notizen und Aufträge" not in t, "Anlage: ein Reiter „Vorgänge“", t)
    h2 = [x.strip() for x in pg.locator("#ainhalt h2").all_inner_texts()]
    pruef(h2 == ["Notizen und Bemerkungen", "Aufträge", "Einsätze"], "Reiter Vorgänge: Notizen, Aufträge, Einsätze", h2)
    for alt in ("einsaetze", "notizen"):
        gehe(pg, "#/anlage/%s/%s" % (ids["aid"], alt), 0.4)
        pruef(pg.locator(".seitenmenue a.aktiv").inner_text().strip().startswith("Vorgänge") and pg.locator("#ainhalt h2").count() == 3, "alte Adresse …/%s zeigt den Reiter Vorgänge" % alt)
    gehe(pg, "#/vorgaenge/instandsetzung", 0.5)
    k = [x.strip() for x in pg.locator('.titelzeile [data-a="vgNeu"]').all_inner_texts()]
    pruef(k == ["＋ Instandsetzung", "＋ Störungseinsatz"], "Vorgänge › Instandsetzung: Knöpfe zum Anlegen", k)
    pg.locator('[data-a="vgNeu"][data-art="stoerung"]').click(); pg.wait_for_timeout(300)
    suche(pg, "kartenansicht"); d = pg.locator("dialog[open]").last
    pruef(d.locator("#f-art").input_value() == "stoerung", "nach der Anlagenwahl: Dialog mit vorgewählter Art")
    d.locator("#f-titel").fill("Störung aus Vorgänge"); d.locator("button[value=ok]").last.click(); pg.wait_for_timeout(600)
    pruef(pg.evaluate("location.hash").startswith("#/einsatz/") or "/phase-" in pg.evaluate("location.hash"), "Einsatz angelegt und geöffnet (1.9.0: als Phasenreiter)", pg.evaluate("location.hash"))
    gehe(pg, "#/vorgaenge/instandsetzung", 0.5); pruef(pg.locator("table.liste tr", has_text="Störung aus Vorgänge").count() == 1, "neuer Einsatz steht in der Liste")
    gehe(pg, "#/vorgaenge/abnahme", 0.4); k = [x.strip() for x in pg.locator('.titelzeile [data-a="vgNeu"]').all_inner_texts()]
    pruef(k == ["＋ Sachverständigenabnahme"], "Vorgänge › Sachverständigenabnahme: ein Knopf (Teil F, 19.12.2026: Abnahme und SV-Begleitung sind ein Schritt)", k)
    gehe(pg, "#/vorgaenge/ibn", 0.4); pruef(pg.locator('.titelzeile [data-a="vgIbn"]').count() == 1, "Vorgänge › Inbetriebnahme: „Inbetriebnahme starten“")
    pg.close()


def pruefung_starten(pg, aid):
    gehe(pg, "#/anlage/%s/uebersicht" % aid, 0.5); pg.locator('#an-vorgang > summary').click(); pg.locator('#an-vorgang [data-art="Wartung"]').first.click()   # 23.12.2026 (gewollt): der Hauptknopf führt bei laufendem Auftrag dorthin
    d = pg.locator("dialog[open]").last
    d.evaluate("d => d.querySelectorAll('[required]').forEach(e => { if (!e.value) { if (e.tagName === 'SELECT') e.selectedIndex = 1; else e.value = 'keine'; } })")
    d.locator("button[value=ok]").last.click(); pg.wait_for_timeout(700)
    while pg.locator("dialog[open]").count(): pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(400)
    # 16.12.2026 (1.0a): die Wartung hängt an einem internen Auftrag und öffnet als Phase (#/auftrag/<au>/phase-<id>)
    pg.wait_for_function("() => location.hash.includes('/phase-') || location.hash.startsWith('#/pruefung/')")
    h = pg.evaluate("location.hash"); return h.split("phase-")[1].split("/")[0] if "/phase-" in h else h.split("/")[2]


def a_ohne(ctx, ids):
    """Prüfpunkte nicht vorhandener Geräte: einmal „Nicht vorhanden“ → künftig ausgeblendet, im Protokoll weiter genannt."""
    pg = seite(ctx); aid = ids["aid"]
    pid = pruefung_starten(pg, aid); gehe(pg, "#/pruefung/%s/punkte" % pid, 0.6)
    fat = pg.locator(".punkt", has=pg.locator(".pname", has_text=re.compile(r"^FAT")))
    offen0 = pg.evaluate("document.querySelectorAll('#haupt .punkt select').length")
    pruef(fat.count() == 1 and pg.locator("#pr-fehlend").count() == 0, "neue Prüfung: FAT in der Liste, nichts ausgeblendet")
    fat.locator("select").select_option("Nicht vorhanden"); pg.wait_for_timeout(500)
    a = anlage(pg, aid); pruef(len(a.get("ohne") or []) == 1, "Anlage merkt sich den Punkt", a.get("ohne"))
    pruef(fat.count() == 0 and pg.locator("#pr-fehlend li", has_text="FAT").count() == 1 and pg.evaluate("document.querySelectorAll('#haupt .punkt select').length") == offen0 - 1, "Punkt steht jetzt eingeklappt unter „Nicht vorhanden an dieser Anlage“")
    pid2 = pruefung_starten(pg, aid) if False else pid
    html = pg.evaluate("""async id => { const P = await import('/js/protokoll.js'), S = await import('/js/speicher.js'); return P.pruefungHtml(S.hol(id)); }""", pid)
    pruef(re.search(r"<td>FAT</td><td[^>]*>Nicht vorhanden</td>", html) is not None, "Protokoll nennt den Punkt mit „Nicht vorhanden“")
    gehe(pg, "#/anlage/%s/technik/ohne" % aid, 0.5)
    pruef(pg.locator("#tinhalt li", has_text="FAT").count() == 1, "Anlage › Technik: Liste der nicht vorhandenen Prüfpunkte")
    gehe(pg, "#/pruefung/%s/punkte" % pid, 0.6); pg.locator("#pr-fehlend summary").click(); pg.locator('#pr-fehlend [data-a="prEinblenden"]').click(); pg.wait_for_timeout(400)
    pruef(fat.count() == 1 and fat.locator("select").input_value() == "" and not (anlage(pg, aid).get("ohne") or []), "„wieder einblenden“ holt den Punkt zurück (offen)")
    ue = pg.locator(".punkt .pname", has_text=re.compile(r"^Übertragung Feuer")).count()
    pg.evaluate("async id => { const S = await import('/js/speicher.js'); S.speichere('anlage', id, { ue: false }); }", aid)
    gehe(pg, "#/", 0.3); gehe(pg, "#/pruefung/%s/punkte" % pid, 0.6)
    pruef(ue == 1 and pg.locator(".punkt .pname", has_text=re.compile(r"^Übertragung Feuer")).count() == 0 and pg.locator("#pr-fehlend li", has_text="Übertragung Feuer").count() == 1 and pg.locator(".punkt .pname", has_text="Übertragungswege").count() == 1, "ohne ÜE entfallen die Punkte zur Übertragung, die Ringleitungen bleiben", [ue, pg.locator(".punkt .pname", has_text=re.compile(r"^Übertragung Feuer")).count(), pg.locator("#pr-fehlend li", has_text="Übertragung Feuer").count(), pg.locator(".punkt .pname", has_text="Übertragungswege").count()])
    pg.evaluate("async id => { const S = await import('/js/speicher.js'); S.speichere('anlage', id, { ue: true }); }", aid)
    pg.close()


def a_position(ctx, ids):
    """Die Ansicht springt nicht nach oben: Neuzeichnen (auch mit nachgeladenen Abschnitten) und Wechsel des Unterreiters halten die Position."""
    pg = seite(ctx); pg.set_viewport_size({"width": 390, "height": 700})
    for h in ("#/einstellungen/geraet", "#/einstellungen/server", "#/einstellungen/benutzer", "#/anlage/a1/maengel", "#/"):
        if h == "#/": pg.set_viewport_size({"width": 390, "height": 420})      # Teil E, Paket 2: die Karten der Übersicht sind kürzer – niedrigeres Fenster, damit die Seite weiter rollt
        gehe(pg, h, 0.9)
        y = pg.evaluate("async () => { scrollTo(0, Math.min(500, document.documentElement.scrollHeight - innerHeight)); await new Promise(r => setTimeout(r, 100)); const y0 = scrollY; (await import('/js/kern.js')).UI.neuZeichnen(); await new Promise(r => setTimeout(r, 60)); const y1 = scrollY; await new Promise(r => setTimeout(r, 1900)); return [y0, y1, scrollY]; }")
        pruef(y[0] > 100 and abs(y[1] - y[0]) <= 2 and abs(y[2] - y[0]) <= 2, "Position bleibt beim Neuzeichnen: " + h, y)
    gehe(pg, "#/anlage/a1/technik", 0.6)
    y = pg.evaluate("async () => { const l = [...document.querySelectorAll('.unterreiter a')]; l[0].scrollIntoView({ block: 'start' }); await new Promise(r => setTimeout(r, 100)); const y0 = scrollY; l[1].click(); await new Promise(r => setTimeout(r, 400)); return [y0, scrollY, location.hash]; }")
    pruef(y[0] > 50 and abs(y[1] - y[0]) <= 2, "Wechsel des Unterreiters (Anlagentechnik) hält die Position", y)
    gehe(pg, "#/anlage/a1/maengel", 0.5); pg.evaluate("scrollTo(0, 300)"); pg.wait_for_timeout(150); pg.evaluate("document.querySelector('.seitenmenue a[href$=\"/termine\"]').click()"); pg.wait_for_timeout(400)
    pruef(pg.evaluate("scrollY") == 0, "Wechsel des Reiters beginnt oben", pg.evaluate("[scrollY, location.hash]"))
    pg.close()


DIALOGE = [("#/", '[data-a="neueAnlage"]'), ("#/kalender", '.titelzeile [data-a="kaNeu"]'), ("#/vorgaenge/auftraege", '[data-a="auftragNeuGlobal"]'), ("#/vorgaenge/instandsetzung", '[data-a="vgNeu"]'),
           ("#/anlage/a1/uebersicht", '[data-a="anlageBearb"]'), ("#/anlage/a1/uebersicht", '[data-a="objektBearb"]'), ("#/anlage/a1/maengel", '#ainhalt .titelzeile [data-a]'),
           ("#/anlage/a1/termine", '#ainhalt .titelzeile [data-a]'), ("#/anlage/a1/vorgaenge", '[data-a="notizNeu"]'), ("#/anlage/a1/vorgaenge", '[data-a="auftragNeu"]'), ("#/anlage/a1", '#an-vorgang [data-art="stoerung"]'),
           ("#/anlage/a1/technik", '#tinhalt [data-a="glNeu"]'), ("#/anlage/a1/technik/gruppen", '#tinhalt [data-a="gruppeNeu"]'), ("#/einstellungen/benutzer", '[data-a="bnNeu"]'), ("#/einstellungen/benutzer", '[data-a="bnBearb"]'), ("#/einstellungen/geraet", '[data-a="kcNeu"]')]


def a_dialoge(ctx, ids):
    """Dialoge ohne Überlauf und innerhalb des Fensters – Handy, Tablet, Desktop."""
    pg = seite(ctx)
    # Lastenheft 16.12.2026 (1.0): die Dialoge der Anlagentechnik gibt es ohne Vorgang nur nach „ohne Vorgang ändern“ (Administrator)
    gehe(pg, "#/anlage/a1/uebersicht", 0.6)
    pg.evaluate("async () => { (await import('./js/anlage.js')).ohneVorgangFreigeben('a1'); }")
    for w in (390, 820, 1440):
        pg.set_viewport_size({"width": w, "height": 900}); schlecht = {}
        for h, sel in DIALOGE:
            gehe(pg, "#/x", 0.05); gehe(pg, h, 0.8)
            if not pg.locator(sel).count(): schlecht[h + " " + sel] = ["Knopf fehlt"]; continue
            if sel.startswith("#an-vorgang"): pg.locator("#an-vorgang > summary").click()      # 23.12.2026: Eintrag im Menü „＋ Vorgang“
            pg.locator(sel).first.click(); pg.wait_for_timeout(350)
            if pg.locator("#sw-suche").count(): suche(pg, "klinik"); pg.wait_for_timeout(300)
            r = pg.evaluate(UEBERLAUF_JS) if pg.locator("dialog[open]").count() else ["kein Dialog"]
            r += pg.evaluate("(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (!d) return []; const b = d.getBoundingClientRect(); return b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 ? ['Dialog ragt aus dem Fenster ' + [b.left, b.right, b.top, b.bottom].map(Math.round)] : []; })()")
            if r: schlecht[h + " " + sel] = r
            pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d._fertig ? d._fertig(null) : d.close())")
        if schlecht: json.dump(schlecht, open("/tmp/sb_dialoge_%d.json" % w, "w"), ensure_ascii=False, indent=1)
        pruef(not schlecht, "Dialoge ohne Überlauf bei %d px" % w, sorted(schlecht))
    pg.close()


def a_tasten(ctx, ids):
    """Tasten unten zum Wechseln des Reiters (1.5.5): nur am Handy/Touch, mit Namen der Nachbarn, verdecken nichts, aus bei offener Tastatur."""
    pg = seite(ctx); pg.set_viewport_size({"width": 390, "height": 844})
    gehe(pg, "#/anlage/a1/uebersicht", 0.7); w = pg.locator("#wechsel")
    pruef(w.is_visible() and pg.locator("#wechsel .wz-zurueck").is_hidden() and "Anlagentechnik" in pg.locator("#wechsel .wz-vor").inner_text(), "erster Reiter: nur „Anlagentechnik ›“")
    pg.locator("#wechsel .wz-vor").click(); pg.wait_for_timeout(500)
    pruef(pg.evaluate("location.hash") == "#/anlage/a1/technik" and "Übersicht" in pg.locator("#wechsel .wz-zurueck").inner_text(), "Taste wechselt den Reiter, links steht der vorherige", pg.evaluate("location.hash"))
    pg.locator("#wechsel .wz-zurueck").click(); pg.wait_for_timeout(500); pruef(pg.evaluate("location.hash") == "#/anlage/a1/uebersicht", "zurück zum vorherigen Reiter")
    frei = pg.evaluate("(() => { const b = document.querySelector('#wechsel').getBoundingClientRect(); scrollTo(0, document.documentElement.scrollHeight); const l = [...document.querySelectorAll('#haupt *')].filter(e => e.offsetParent && !e.children.length).pop(); return [b.height, l.getBoundingClientRect().bottom <= b.top + 1, b.height <= 60]; })()")
    pg.wait_for_timeout(200)
    pruef(frei[1] and frei[2], "Leiste ist schmal und verdeckt am Seitenende nichts", frei)
    gehe(pg, "#/vorgaenge/instandsetzung", 0.6); pruef(w.is_visible() and "Aufträge" in pg.locator("#wechsel .wz-zurueck").inner_text(), "auch unter Vorgänge")
    pg.locator("#au-suche").focus(); pg.wait_for_timeout(250); pruef(w.is_hidden(), "bei offener Tastatur ausgeblendet")
    pg.evaluate("document.activeElement.blur()"); pg.wait_for_timeout(250); pruef(w.is_visible(), "danach wieder da")
    gehe(pg, "#/kalender", 0.5); pruef(w.is_hidden(), "Seite ohne Reiter: keine Leiste")
    pg.close()
    c2 = ctx.browser.new_context(viewport={"width": 1400, "height": 900}, storage_state=ctx.storage_state()); p2 = seite(c2, "pc")
    p2.goto(URL + "/#/anlage/a1/uebersicht"); p2.wait_for_timeout(1500)
    pruef(p2.locator("h1").count() and p2.locator("#wechsel").is_hidden(), "PC mit Maus: keine Leiste"); c2.close()


def a_kunde(ctx, ids):
    """Kundenseite (1.5.5): Stammdaten, weitere Adressen, Ansprechpartner (Firma, Position, Kontaktdaten), Objekte und Anlagen; Nutzung im Auftrag."""
    pg = seite(ctx); gehe(pg, "#/kunde/" + ids["kid"], 0.7)
    h = [x.strip() for x in pg.locator("#haupt h1, #haupt h2").all_inner_texts()]
    pruef(h[0].startswith("Kunde mit einem sehr langen") and [x.split(" (")[0] for x in h[1:] if not x.startswith("Offene Aufträge")] == ["Objekte und Anlagen", "Ansprechpartner"] and "Mängel" not in " ".join(h), "Kundenseite: Objekte und Anlagen zuerst (darunter ggf. offene Aufträge), dann Stammdaten, Adressen, Ansprechpartner (Teil E vom 18.12.2026) – keine Mängel", h)
    pruef(pg.locator("#haupt .kd-objekt", has_text="Objekt ohne Straße").locator("a", has_text=WORT).count() == 1, "Objekt mit seiner Anlage aufgelistet")
    pruef(pg.locator("#haupt .kd-objekt .qfelder .q").count() >= 1, "Anlage mit Wartungsfeldern")
    pg.locator('[data-a="kdAdresse"]').first.click(); d = pg.locator("dialog[open]").last
    d.locator("#f-art").select_option("Rechnungsadresse"); d.locator("#f-name").fill("Buchhaltung Langname GmbH"); d.locator("#f-strasse").fill("Postfach 12"); d.locator("#f-plz").fill("30001"); d.locator("#f-ort").fill("Hannover")
    d.locator("button[value=ok]").last.click(); pg.wait_for_timeout(400)
    pruef(pg.locator("#kd-adressen .sk-a", has_text="Postfach 12").count() == 1, "Rechnungsadresse angelegt")
    pg.locator('[data-a="kdKontakt"]').first.click(); d = pg.locator("dialog[open]").last
    d.locator("#f-name").fill("Peter Projekt"); d.locator("#f-firma").fill("Elektro Nord GmbH"); d.locator("#f-funktion").fill("Projektleiter")
    d.locator('[data-a="kdDatumNeu"]').click(); d.locator('[data-a="kdDatumNeu"]').click()
    z = d.locator(".kd-daten li"); z.nth(0).locator("select").select_option("Mobil"); z.nth(0).locator("input").fill("0171 1234567")
    z.nth(1).locator("select").select_option("E-Mail"); z.nth(1).locator("input").fill("p.projekt@example.org")
    d.locator("button[value=ok]").last.click(); pg.wait_for_timeout(400)
    k = pg.locator("#kd-kontakte .ld-d.wahl", has_text="Peter Projekt")
    pruef(k.count() == 1 and "Elektro Nord GmbH" in k.inner_text() and "Projektleiter" in k.inner_text() and k.locator('a[href^="tel:"]').count() == 1 and k.locator('a[href^="mailto:"]').count() == 1, "Ansprechpartner mit Firma, Funktion und Kontaktdaten (antippbar)")
    kd = pg.evaluate("async id => (await import('/js/speicher.js')).hol(id)", ids["kid"])
    pruef(kd["kontakte"][0]["daten"] == [{"art": "Mobil", "wert": "0171 1234567"}, {"art": "E-Mail", "wert": "p.projekt@example.org"}] and kd["adressen"][0]["art"] == "Rechnungsadresse", "gespeichert am Kunden", [kd.get("kontakte"), kd.get("adressen")])
    gehe(pg, "#/anlage/%s/vorgaenge" % ids["aid"], 0.6); pg.locator('[data-a="auftragNeu"]').click(); pg.locator("dialog[open] #f-nummer").wait_for(); d = pg.locator("dialog[open]").last
    pruef(d.locator("#au-kontakt-wahl option", has_text="Peter Projekt").count() == 1, "Auftrag: Ansprechpartner aus dem Kunden zur Auswahl (1.8.0: Liste mit Funktion)", d.locator("#au-kontakt-wahl").inner_text())
    o = [x.strip() for x in d.locator("#f-rechnung option").all_inner_texts()]
    pruef(any("Postfach 12" in x for x in o), "Auftrag: Rechnungsadresse auswählbar", o)
    d.locator("#f-nummer").fill("2026-5555"); d.locator("#f-titel").fill("Erweiterung"); d.locator("#f-techniker").fill("Anna Admin"); d.locator("#au-kontakt-wahl").select_option(label=d.locator("#au-kontakt-wahl option", has_text="Peter Projekt").inner_text()); d.locator('[data-a="auKontaktDazu"]').click()
    d.locator("#f-rechnung").select_option(index=[i for i, x in enumerate(o) if "Postfach 12" in x][0]); d.locator("button[value=ok]").last.click(); pg.wait_for_timeout(500)
    au = pg.evaluate("async () => (await import('/js/speicher.js')).liste('auftrag', a => a.nummer === '2026-5555')[0]")
    pruef(any(c.get("name") == "Peter Projekt" and c.get("funktion") == "Projektleiter" for c in au.get("kontakte") or []) and "Postfach 12" in (au.get("rechnung") or ""), "Auftrag speichert Ansprechpartner und Rechnungsadresse", au)
    gehe(pg, "#/anlage/%s/uebersicht" % ids["aid"], 0.5); pruef(pg.locator('#haupt a[href="#/kunde/%s"]' % ids["kid"]).count() >= 1, "Anlage verlinkt die Kundenseite")
    pg.set_viewport_size({"width": 390, "height": 844}); gehe(pg, "#/kunde/" + ids["kid"], 0.6)
    pruef(not pg.evaluate(UEBERLAUF_JS), "Kundenseite am Handy ohne Überlauf", pg.evaluate(UEBERLAUF_JS))
    pg.close()


ABSTAND_JS = """() => { const r = [], SK = [0, 4, 8, 12, 16, 24], sicht = e => e.offsetParent && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden';
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '') + ' „' + (e.textContent || '').trim().slice(0, 18) + '“';
  const KASTEN = '.karte, .kachel, .b, input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, textarea, .reiterleiste, .unterreiter, .seitenmenue, table, .qfelder .q, .chip, .suchwahl, .werkzeug, .titelzeile, details.block';
  const alle = [...document.querySelectorAll('#haupt :is(' + KASTEN + '), .kopf :is(' + KASTEN + ')')].filter(sicht);
  const eltern = new Map(); for (const e of alle) { const p = e.parentElement; if (!eltern.has(p)) eltern.set(p, []); eltern.get(p).push(e); }
  for (const [p, L] of eltern) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i].getBoundingClientRect(), b = L[j].getBoundingClientRect(), x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (x > 1.5 && y > 1.5) r.push('überlappt: ' + name(L[i]) + ' / ' + name(L[j]) + ' ' + Math.round(x) + '×' + Math.round(y)); }
  for (const p of document.querySelectorAll('#haupt, #haupt .inhalt, #haupt .spalten > *, #einh, #ainhalt, #tinhalt')) {
    const V = [...p.children].filter(sicht), ist = e => e.matches('.karte, section, .kachel, details.block, .tabelle-rahmen');
    for (let i = 1; i < V.length; i++) { if (!ist(V[i]) || !ist(V[i - 1])) continue; const K = V, a = K[i - 1].getBoundingClientRect(), b = K[i].getBoundingClientRect();
      if (Math.abs(a.left - b.left) > 1 || b.top < a.bottom - 1) continue; const g = Math.round(b.top - a.bottom);
      if (!SK.some(s => Math.abs(s - g) <= 1)) r.push('Abstand ' + g + ' px zwischen ' + name(K[i - 1]) + ' und ' + name(K[i])); } }
  return [...new Set(r)].slice(0, 6); }"""


def a_abstaende(ctx, ids):
    """Keine Kästen übereinander, Abstände zwischen Karten/Abschnitten nur aus der Skala 0/4/8/12/16/24 px (1.5.5)."""
    pg = seite(ctx)
    for w in (390, 820, 1440):
        pg.set_viewport_size({"width": w, "height": 900}); schlecht = {}
        for h in seiten(ids):
            gehe(pg, "#/x", 0.05); gehe(pg, h, 0.5)
            r = pg.evaluate(ABSTAND_JS)
            if r: schlecht[h] = r
        if schlecht: json.dump(schlecht, open("/tmp/sb_abstand_%d.json" % w, "w"), ensure_ascii=False, indent=1)
        pruef(not schlecht, "keine überlappenden Kästen, regelmäßige Abstände bei %d px" % w, sorted(schlecht))
    pg.close()


def a_verwaist(ctx, ids):
    """To-Do-Fehler: Kunde/Anlage während einer laufenden Prüfung gelöscht → „Laufende Prüfung: Unbekannte Anlage“ ließ sich nicht beenden."""
    pg = seite(ctx); gehe(pg, "#/", 0.5)
    # 1. Löschen der Anlage mit laufender Prüfung wird verhindert
    aid = pg.evaluate("""async () => { const m = await import('/js/speicher.js'), h = new Date().toISOString().slice(0, 10);
      const k = m.speichere('kunde', null, { name: 'Löschkunde', nr: '99777' }), o = m.speichere('objekt', null, { kunde: k, name: 'Löschobjekt', plz: '1', ort: 'X', kontakte: [] });
      return m.speichere('anlage', null, { objekt: o, kunde: k, typ: 'BMA', bez: 'Löschanlage', soll: [true, true, true, true], gruppen: [], netz: [], steuer: [], seiten: {}, angelegt: h }); }""")
    pid = pruefung_starten(pg, aid)
    gehe(pg, "#/anlage/%s/uebersicht" % aid, 0.5); pg.locator("#an-kennzahlen .st-mehr > summary").click(); pg.locator('[data-a="anlageLoeschen"]').click(); pg.wait_for_timeout(400)
    pruef(pg.locator("dialog[open]").count() == 0 and pg.evaluate("async id => !!(await import('/js/speicher.js')).hol(id)", aid) and "läuft noch" in pg.locator("#toasts, .toast").last.inner_text(), "Anlage mit laufender Prüfung lässt sich nicht löschen")
    # 2. Bestand: Anlage und Kunde schon gelöscht (z. B. auf einem anderen Gerät oder vor 1.5.5) → Prüfung lässt sich beenden
    pg.evaluate("""async id => { const m = await import('/js/speicher.js'), a = m.hol(id); m.loesche(id); m.loesche(a.objekt); m.loesche(a.kunde); }""", aid)
    gehe(pg, "#/", 0.6)
    # Liste 14.12.2026 (Spec C): der gelbe Hinweis „Laufende Prüfungen“ in der Übersicht entfällt – die Prüfung wird direkt geöffnet
    pruef(pg.locator("#haupt .karte.hinweis", has_text="Laufende Prüfungen").count() == 0, "Übersicht ohne Hinweis „Laufende Prüfungen“ (entfällt, Liste 14.12.)")
    gehe(pg, "#/pruefung/%s" % pid, 0.5)
    pruef(pg.locator('[data-a="prVerwaistBeenden"]').count() == 1, "Prüfung ohne Anlage: Knopf zum Beenden")
    pg.locator('[data-a="prVerwaistBeenden"]').click(); pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(500)
    st = pg.evaluate("async id => (await import('/js/speicher.js')).hol(id)", pid)
    pruef(st["status"] == "abgebrochen" and "gelöscht" in st["abgebrochen"]["grund"], "Prüfung als abgebrochen beendet (nachvollziehbar)", st.get("status"))
    gehe(pg, "#/", 0.6); pruef(pg.locator("#haupt .karte.hinweis", has_text="Löschanlage").count() + pg.locator("#haupt .karte.hinweis", has_text="Anlage gelöscht").count() == 0, "Hinweis „Laufende Prüfungen“ verschwindet")
    pg.close()


def a_vertrag(ctx, ids):
    """1.6.0 (Spec 4.6): Kunde nur mit Anlagen „Kein Wartungsvertrag“ fehlt in Übersicht und Suchfenster; Filter „Ohne Wartungsvertrag“ bzw. Schalter
    „auch ohne Vertrag“ zeigen ihn; Kundenseite mit Hinweis; Kunde ohne Anlagen bleibt auffindbar."""
    pg = seite(ctx); gehe(pg, "#/", 0.5)
    v = pg.evaluate("""async () => { const m = await import('/js/speicher.js'), h = new Date().toISOString().slice(0, 10), A = (o, k, bez, vertrag, x = {}) => m.speichere('anlage', null, { objekt: o, kunde: k, typ: 'BMA', bez, vertrag, soll: vertrag === 'Kein Wartungsvertrag' ? [false, false, false, false] : [true, true, true, true], gruppen: [], netz: [], steuer: [], seiten: {}, angelegt: h, ...x });
      const k1 = m.speichere('kunde', null, { name: 'Nurinstand Testbau GmbH', nr: '99300' }), o1 = m.speichere('objekt', null, { kunde: k1, name: 'Halle Nurinstand', plz: '30159', ort: 'Hannover', kontakte: [] });
      const a1 = A(o1, k1, 'BMA Nurinstand', 'Kein Wartungsvertrag', { gekuendigt: { datum: h, datei: 'test.xlsx', von: 'Anna Admin', vorher: { vertrag: 'Basis', soll: [true, true, true, true], intervall: 3, start: 1 } } });
      const k2 = m.speichere('kunde', null, { name: 'Teilvertrag Testbau KG', nr: '99301' }), o2 = m.speichere('objekt', null, { kunde: k2, name: 'Halle Teilvertrag', plz: '30159', ort: 'Hannover', kontakte: [] });
      const a2 = A(o2, k2, 'BMA Teilvertrag mit', 'Basis'), a3 = A(o2, k2, 'BMA Teilvertrag ohne', 'Kein Wartungsvertrag');
      const k3 = m.speichere('kunde', null, { name: 'Ohneanlage Testbau AG', nr: '99302' });
      const k4 = m.speichere('kunde', null, { name: 'Nurehemalig Testbau GmbH', nr: '99303' }), o4 = m.speichere('objekt', null, { kunde: k4, name: 'Halle Nurehemalig', plz: '30159', ort: 'Hannover', kontakte: [] });
      A(o4, k4, 'BMA Nurehemalig', 'Basis', { ehemalig: true });
      return { k1, a1, k2, a2, a3, k3, k4 }; }""")
    gehe(pg, "#/x", 0.05); gehe(pg, "#/", 0.6)
    da = lambda: set(pg.evaluate("[...document.querySelectorAll('table.k-ue tbody tr[data-anlage]')].map(t => t.dataset.anlage)"))
    d0 = da()
    pruef(v["a2"] in d0 and v["a1"] not in d0 and v["a3"] not in d0, "Übersicht: Anlagen ohne Wartungsvertrag standardmäßig ausgeblendet", sorted(d0))
    o = [x.strip() for x in pg.locator('select[data-c="ueFilter"] option').all_inner_texts()]
    pruef("Ohne Wartungsvertrag" in o, "Filter „Ohne Wartungsvertrag“ vorhanden", o)
    pg.locator('select[data-c="ueFilter"]').select_option(label="Ohne Wartungsvertrag"); pg.wait_for_timeout(400)
    d1 = da(); soll = set(pg.evaluate("async () => (await import('/js/speicher.js')).liste('anlage', a => a.vertrag === 'Kein Wartungsvertrag' && !a.ehemalig).map(a => a.id)"))
    pruef(d1 == soll and v["a1"] in d1 and v["a3"] in d1 and v["a2"] not in d1, "Filter „Ohne Wartungsvertrag“ zeigt genau diese Anlagen", [sorted(d1), sorted(soll)])
    pg.locator('select[data-c="ueFilter"]').select_option(""); pg.wait_for_timeout(300)
    # Suchfenster (Kunde): ausgeblendet, Schalter „auch ohne Vertrag“ zeigt den Kunden; Kunde ohne Anlagen ebenso (seit Punkt 5 nur mit Schalter)
    gehe(pg, "#/listen", 0.5); pg.locator('.suchwahl[data-art="kunde"] [data-a="swWahl"]').click(); pg.wait_for_timeout(300)
    d = pg.locator("dialog[open]").last
    pruef(d.locator("#sw-ohne").count() == 1 and not d.locator("#sw-ohne").is_checked() and "auch ohne Vertrag" in d.inner_text(), "Suchfenster: Schalter „auch ohne Vertrag“, Standard aus")
    pruef(suche(pg, "99300", False) == 0, "Suchfenster: Kunde nur mit Anlagen ohne Vertrag ausgeblendet")
    pruef(suche(pg, "99301", False) == 1 and suche(pg, "99302", False) == 0, "Suchfenster: Kunde mit einer Anlage mit Vertrag sichtbar, Kunde ohne Anlagen ausgeblendet (Abschluss 1.6.0, Punkt 5)")
    d.locator("#sw-ohne").check(); pg.wait_for_timeout(250)
    pruef(suche(pg, "99302", False) == 1 and "ohne Anlage" in d.locator(".sw-treffer").first.inner_text(), "Schalter an: Kunde ohne Anlagen erscheint, gekennzeichnet „ohne Anlage“", d.locator("#sw-treffer").inner_text()[:200])
    pruef(suche(pg, "99300", False) == 1 and "ohne Wartungsvertrag" in d.locator(".sw-treffer").first.inner_text(), "Schalter an: Kunde erscheint, gekennzeichnet „ohne Wartungsvertrag“", d.locator("#sw-treffer").inner_text()[:200])
    d.locator("[data-zu]").last.click(); pg.wait_for_timeout(200)
    # Suchfenster (Anlage): Anlagen des ausgeblendeten Kunden ebenfalls erst mit dem Schalter
    gehe(pg, "#/vorgaenge/auftraege", 0.5); pg.locator('[data-a="auftragNeuGlobal"]').click()
    d = pg.locator("dialog[open]").last; d.locator('.suchwahl[data-art="anlage"] [data-a="swWahl"]').click(); pg.wait_for_timeout(300)
    d = pg.locator("dialog[open]").last
    pruef(suche(pg, "Nurinstand", False) == 0, "Suchfenster (Anlage): Anlage des ausgeblendeten Kunden standardmäßig nicht gelistet")
    d.locator("#sw-ohne").check(); pg.wait_for_timeout(250)
    pruef(suche(pg, "Nurinstand", False) == 1, "Suchfenster (Anlage): mit Schalter gelistet")
    d.locator("[data-zu]").last.click(); pg.wait_for_timeout(200); pg.locator("dialog[open] [data-zu]").last.click(); pg.wait_for_timeout(200)
    # Kundenseite: Hinweis „ohne Wartungsvertrag“ nur beim ausgeblendeten Kunden
    gehe(pg, "#/kunde/" + v["k1"], 0.6)
    pruef(pg.locator("#haupt .hinweis", has_text="ohne Wartungsvertrag").count() == 1, "Kundenseite: Hinweis „ohne Wartungsvertrag“")
    gehe(pg, "#/kunde/" + v["k2"], 0.6)
    pruef(pg.locator("#haupt .hinweis", has_text="ohne Wartungsvertrag").count() == 0, "Kundenseite mit Vertrag: kein Hinweis")
    gehe(pg, "#/kunde/" + v["k4"], 0.6); t4 = pg.evaluate("document.querySelector('#kd-ohne-vertrag')?.textContent || ''")
    pruef("„Ehemalige Anlagen“" in t4 and "„Ohne Wartungsvertrag“" not in t4, "Kundenseite nur mit ehemaligen Anlagen: Hinweis auf den Filter „Ehemalige Anlagen“", t4)
    gehe(pg, "#/kunde/" + v["k1"], 0.6); t1 = pg.evaluate("document.querySelector('#kd-ohne-vertrag')?.textContent || ''")
    pruef("„Ohne Wartungsvertrag“" in t1, "Kundenseite mit gekündigten Anlagen: Hinweis auf den Filter „Ohne Wartungsvertrag“", t1)
    for w in (390, 1400):
        pg.set_viewport_size({"width": w, "height": 900}); gehe(pg, "#/kunde/" + v["k1"], 0.5)
        pruef(not pg.evaluate(UEBERLAUF_JS) and not pg.evaluate(ABSTAND_JS), "Kundenseite mit Hinweis ohne Überlauf, Abstände nach Skala bei %d px" % w, [pg.evaluate(UEBERLAUF_JS), pg.evaluate(ABSTAND_JS)])
    pg.set_viewport_size({"width": 390, "height": 844}); gehe(pg, "#/listen", 0.5); pg.locator('.suchwahl [data-a="swWahl"]').click(); pg.wait_for_timeout(300)
    pruef(not pg.evaluate(UEBERLAUF_JS), "Suchfenster mit Schalter am Handy ohne Überlauf", pg.evaluate(UEBERLAUF_JS))
    pg.close()


NUR_AUF_WUNSCH = {"bilder": a_bilder}
ABSCHNITTE = {"start": a_start, "kopplung": a_kopplung, "navigation": a_navigation, "meinegeraete": a_meinegeraete, "karten": a_karten, "raster": a_raster, "datenblock": a_datenblock, "ueberlauf": a_ueberlauf, "menue": a_menue, "kalender": a_kalender, "wischen": a_wischen, "intervall": a_intervall, "suchwahl": a_suchwahl, "navigation2": a_navigation2, "ohne": a_ohne, "position": a_position, "dialoge": a_dialoge, "uebersicht2": a_uebersicht2, "tasten": a_tasten, "kunde": a_kunde, "abstaende": a_abstaende, "verwaist": a_verwaist, "vertrag": a_vertrag}

if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1400, "height": 900}, has_touch=True)
        pg = seite(ctx, "einrichten"); ids = einrichten(pg); pg.close()
        for name, f in list(ABSCHNITTE.items()) + list(NUR_AUF_WUNSCH.items()):
            if (WAHL and name not in WAHL) or (not WAHL and name in NUR_AUF_WUNSCH):
                continue
            print("[%s]" % name, flush=True)
            try:
                f(ctx, ids)
            except Exception as e:
                fehler.append("%s: %s" % (name, e)); print("  FEHL", name, e, flush=True)
            ctx.pages and [x.set_viewport_size({"width": 1400, "height": 900}) for x in ctx.pages]
        b.close()
    print("%d ok, %d Fehler" % (gut_n[0], len(fehler)))
    for f in fehler:
        print("  -", f)
    sys.exit(1 if fehler else 0)
