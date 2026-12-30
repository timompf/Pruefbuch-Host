"""Browsertest 1.6.0: neue Importübersicht (Spec 4.6, 4.8, 4.9) – Kacheln mit Zählern als Filter, Tabelle/Karten mit festen Spalten,
Vorhanden ↔ Importiert nebeneinander, einzeln abwählbare Änderungen, Rückfragen doppelte Anlagennummer, Kündigungsliste nur bei vollständiger Liste,
Zusammenfassung vor und Ergebnis nach der Übernahme, Abbrechen ohne Änderung, Importprotokoll, Link zur Klärungsliste, Übersicht-Legende,
Layout bei 390/820/1440 px, 3 000 Zeilen (Vorschau < 5 s, Seitenwechsel).
Aufruf: python3 tests/mit_server.py tests/browser_import.py [abschnitt …]   (ohne Abschnitt: alle; Server mit leerem Datenordner)
Alle Daten sind erfunden und werden im Test erzeugt."""
import os, sys, time, json, re
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser_layout import UEBERLAUF_JS, ABSTAND_JS, KARTEN_JS, RASTER_JS   # Layoutprüfungen wie im Layouttest (nicht kopiert)

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8092"
WAHL = sys.argv[2:]
fehler, gut_n = [], [0]
TMP = "/tmp/sb-import-test"; os.makedirs(TMP, exist_ok=True)
SHOTS = "/tmp/import-shots"; os.makedirs(SHOTS, exist_ok=True)
KW = "Kein Wartungsvertrag"



def okd(o):
    """(erster) Kunde eines Objekts – seit 1.8.0 als Verbindung kr_<kunde> = {kunde, rolle, protokolle}, früher Feld kunde."""
    o = o or {}
    v = sorted(x["kunde"] for k, x in o.items() if k.startswith("kr_") and isinstance(x, dict) and x.get("kunde"))
    return v[0] if v else o.get("kunde")

def gut(text):
    gut_n[0] += 1
    print("  ok  ", text, flush=True)


def pruef(bed, text, zeig=None):
    if bed:
        gut(text)
    else:
        fehler.append(text + ("" if zeig is None else " → " + json.dumps(zeig, ensure_ascii=False, default=str)[:700]))
        print("  FEHL", fehler[-1], flush=True)


def seite(ctx, name="anna"):
    pg = ctx.new_page()
    pg.on("console", lambda m: fehler.append(f"{name} console: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.on("pageerror", lambda e: fehler.append(f"{name} pageerror: {e}"))
    return pg


# ---------------------------------------------------------------- Testdaten (erfunden)
BESTAND = """async () => { const m = await import('/js/speicher.js'), KW = 'Kein Wartungsvertrag', alle = [true, true, true, true];
  const K = (id, name, nr, strasse, plz, ort) => m.speichere('kunde', id, { name, nr, strasse, plz, ort });
  const O = (id, kunde, name, strasse, plz, ort) => m.speichere('objekt', id, { kunde, name, strasse, plz, ort, kontakte: [] });
  const A = (id, objekt, typ, anr, vertrag, x = {}) => m.speichere('anlage', id, { objekt, typ, anr, bez: typ + (anr ? ' ' + anr : ''), vertrag, techniker: 'Jörg Müller', soll: vertrag === KW ? [false, false, false, false] : alle, gruppen: [], netz: [], steuer: [], seiten: {}, ...x });
  K('ik1', 'Albers Haustechnik GmbH', '7001', 'Lindenweg 3', '30159', 'Hannover'); O('io1', 'ik1', 'Werk Nord', 'Lindenweg 3', '30159', 'Hannover');
  A('ia1', 'io1', 'BMA', '4711', 'Basis'); A('ia2', 'io1', 'RWA', '4712', 'Basis');
  K('ik2', 'Brinkmann Logistik KG', '7002', '', '', ''); O('io2', 'ik2', 'Lager Süd', '', '', '');
  A('ib1', 'io2', 'BMA', '5100', 'Basis'); A('ib2', 'io2', 'EMA', '', 'Basis');
  K('ik3', 'Cordes Bau AG', '7003', 'Am Hafen 9', '30165', 'Hannover'); O('io3', 'ik3', 'Bürohaus', 'Am Hafen 9', '30165', 'Hannover');
  A('ic1', 'io3', 'BMA', '6100', KW, { gekuendigt: { datum: '2026-01-02', datei: 'alt.xlsx', von: 'Anna Admin', vorher: { vertrag: 'Basis', soll: alle, intervall: 3, start: null } } });
  K('ik4', 'Dietrich Metallbau GmbH', '7004', 'Ringstr. 4', '31134', 'Hildesheim'); O('io4', 'ik4', 'Halle 1', 'Ringstr. 4', '31134', 'Hildesheim');
  A('id1', 'io4', 'BMA', '7100', 'Premium'); A('id2', 'io4', 'EMA', '7101', 'Premium');
  K('ik5', 'Ehlers Elektro GmbH', '7005', 'Hauptstr. 1', '30449', 'Hannover'); O('io5', 'ik5', 'Zentrale', 'Hauptstr. 1', '30449', 'Hannover'); A('ie1', 'io5', 'BMA', '8000', 'Basis');
  K('ik6', 'Fricke Getränke GmbH', '7006', 'Brunnenweg 2', '30851', 'Langenhagen'); O('io6', 'ik6', 'Abfüllung', 'Brunnenweg 2', '30851', 'Langenhagen'); A('if1', 'io6', 'BMA', '8100', 'Basis');
  K('ik7', 'Ilsemann Druck GmbH', '7007', 'Papierweg 1', '30519', 'Hannover'); O('io7', 'ik7', 'Druckerei', 'Papierweg 1', '30519', 'Hannover'); A('ig1', 'io7', 'BMA', '8200', 'Basis');
  K('ik8', 'Jacobs Kunststoff GmbH', '7008', 'Werkstr. 8', '30880', 'Laatzen'); O('io8', 'ik8', 'Spritzerei', 'Werkstr. 8', '30880', 'Laatzen'); A('ih1', 'io8', 'BMA', '8300', 'Basis');
  await m.abgleich?.(); return m.liste('anlage').length; }"""
KOPF = ["KdName", "Ort/PlZ", "Straße", "Kunden-Nr.", "Typ", "AdName", "Standort-Str.", "Standort-Ort", "Techniker", "Vertrag", "Anlagennummer"]
ZEILEN = [   # Zeile 2 … 14 der Datei; erwartetes Ergebnis je Zeile im Kommentar
    ["Albers Haustechnik GmbH", "30159 Hannover", "Lindenweg 3", "7001", "Brandmeldeanlage", "Werk Nord", "Lindenweg 3", "30159 Hannover", "Anna Admin", "Basis", "4711"],     # 2 geändert: Techniker
    ["Albers Haustechnik GmbH", "30159 Hannover", "Lindenweg 3", "7001", "RWA-Anlage", "Werk Nord", "Lindenweg 3", "30159 Hannover", "Jörg Müller", "Basis", "4712"],       # 3 vorhanden
    ["Brinkmann Logistik KG", "30453 Hannover", "Speicherstr. 5", "7002", "Brandmeldeanlage", "Lager Süd", "Speicherstr. 5", "30453 Hannover", "Jörg Müller", "Basis", "5100"],   # 4 Anschriften ergänzt
    ["Brinkmann Logistik KG", "30453 Hannover", "Speicherstr. 5", "7002", "Einbruchmeldeanlage", "Lager Süd", "Speicherstr. 5", "30453 Hannover", "Jörg Müller", "Basis", "7100"],  # 5 Rückfrage „ergänzen“
    ["Cordes Bau GmbH", "30165 Hannover", "Am Hafen 9", "7003", "Brandmeldeanlage", "Bürohaus", "Am Hafen 9", "30165 Hannover", "", "Basis", "6100"],          # 6 Umbenennung + Reaktivierung
    ["Gerdes Sicherheit GmbH", "30625 Hannover", "Messeweg 7", "7010", "Brandmeldeanlage", "Hauptgebäude", "Messeweg 7", "30625 Hannover", "Anna Admin", "Premium", "9001"],   # 7 neu
    ["Gerdes Sicherheit GmbH", "30625 Hannover", "Messeweg 7", "7010", "Einbruchmeldeanlage", "Hauptgebäude", "Messeweg 7", "30625 Hannover", "Anna Admin", "Premium", "9002"],  # 8 neu
    ["Ehlers Elektro GmbH", "31785 Hameln", "Weserstr. 8", "7005", "Brandmeldeanlage", "Zentrale", "", "", "", "Basis", "8000"],                                  # 9 Klärung Kunde (Anschrift)
    ["Fricke Getränke GmbH", "30851 Langenhagen", "Brunnenweg 2", "7006", "Brandmeldeanlage", "Abfüllung", "", "", "", KW, "8100"],                              # 10 Kündigung laut Datei
    ["Hansen Druck GmbH", "30171 Hannover", "Kanalweg 2", "7011", "Brandmeldeanlage", "Druckhaus", "", "", "", "Basis", "4711"],                                 # 11 Rückfrage „neu“
    ["", "30171 Hannover", "Kanalweg 3", "7012#!", "Brandmeldeanlage", "Ohne Namen", "", "", "", "Basis", "9100"],                                                # 12 Fehler (Kunden-Nr. unplausibel; fehlender Name allein hält seit 1.8.0 nicht mehr zurück)
    ["Dietrich Metallbau GmbH & Co. KG", "30419 Hannover", "Industrieweg 12", "7020", "Brandmeldeanlage", "Halle Neu", "", "", "", "Basis", "9200"],             # 13 neu, ähnlicher Kunde
    ["Jacobs Kunststoff GmbH", "30880 Laatzen", "Werkstr. 8", "7008", "Einbruchmeldeanlage", "Spritzerei", "", "", "", "Basis", "8300"],                           # 14 Klärung Anlage
]
# erwartete Zähler der Kacheln für diese Datei (Teilimport, Standardauswahl) – aus dem Plan bzw. aus der Änderungsliste (zahlen).
# Vorhandene Anlagen 2: Zeile 3 und Zeile 5 (deren Objektanschrift steht schon bei Zeile 4 – je Objekt nur einmal, Fix-Runde 1)
SOLL = {"alle": 13, "kundenNeu": 3, "kundenVorhanden": 5, "kundenGeaendert": 2, "kundenKlaerung": 1, "anlagenNeu": 4, "anlagenVorhanden": 2, "anlagenGeaendert": 2,   # Punkt 4: Kündigung laut Datei (Zeile 10) zählt erst nach Bestätigung
        "anlagenKlaerung": 1, "anrDoppelt": 2, "adrKonflikt": 1, "reaktivierungen": 1, "fehler": 1, "kuendigungDatei": 1, "kuendigung": 0}   # Punkt 4: laut Datei / angekreuzte Vorschläge getrennt
SPALTEN = ["Status", "Kunde", "Objekt", "ANr", "Anlage", "Vorhanden", "Importiert", "Abweichung", "Aktion", "Zuordnung"]


def datei():
    import openpyxl
    p = os.path.join(TMP, "kundenliste-test.xlsx")
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Kunden"
    ws.append(KOPF)
    for z in ZEILEN: ws.append(z)
    wb.save(p)
    return p


def oeffnen(ctx, pfad=None, breite=1440):
    pg = seite(ctx); pg.set_viewport_size({"width": breite, "height": 950})
    pg.goto(URL + "/#/kundenimport"); expect(pg.locator("h1", has_text="Kundenliste importieren")).to_be_visible()
    for _ in range(100):   # Benutzerliste geladen (Techniker-Erkennung beim Planen)
        if pg.evaluate("async () => (await import('/js/fach.js')).techniker().length >= 2"): break
        pg.wait_for_timeout(100)
    pg.locator("#ki-datei").set_input_files(pfad or datei())
    expect(pg.locator("table.k-imp")).to_be_visible()
    return pg


def kachel(pg, k): return pg.locator('#ki-kacheln .kachel[data-f="%s"]' % k)
def zahl(pg, k): return int(kachel(pg, k).locator("b").inner_text().strip())
def zeilen(pg): return [int(x) for x in pg.evaluate("[...document.querySelectorAll('table.k-imp tbody tr[data-zeile]')].map(t => t.dataset.zeile)")]
def bestand(pg):
    return pg.evaluate("""async () => { const m = await import('/js/speicher.js'), s = L => L.map(x => { const { _v, ...r } = x; return r; }).sort((a, b) => a.id < b.id ? -1 : 1);
      return JSON.stringify({ k: s(m.liste('kunde')), o: s(m.liste('objekt')), a: s(m.liste('anlage')), kl: s(m.liste('klaerung')), log: m.hol('importlog')?.liste || [] }); }""")


def einrichten(pg):
    pg.goto(URL)
    pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    import urllib.request
    def api(pfad, daten=None, token=None):
        r = urllib.request.Request(URL + "/api/" + pfad, data=json.dumps(daten).encode() if daten is not None else None, method="POST" if daten is not None else "GET")
        r.add_header("Content-Type", "application/json")
        if token: r.add_header("Authorization", "Bearer " + token)
        with urllib.request.urlopen(r) as x: return json.loads(x.read())
    T = api("anmelden", {"login": "anna", "passwort": "geheim123"})["token"]
    api("benutzer", {"login": "joerg", "name": "Jörg Müller", "rolle": "Techniker", "passwort": "start1234", "kuerzel": "JM"}, T)   # erfundener Techniker
    pg.reload(); pg.wait_for_timeout(1500)
    n = 0 if WAHL == ["testlisten"] else pg.evaluate(BESTAND)   # Abschnitt testlisten: leerer Bestand (Grundbestand kommt aus der Testlisten-Datei)
    pg.wait_for_timeout(800)
    return {"anlagen": n}


# ---------------------------------------------------------------- Abschnitte
def a_kacheln(ctx, st):
    """Kacheln mit Zählern: Zähler aus Plan bzw. Änderungsliste; Zähler folgen der Auswahl (zahlen statt P.summe)."""
    pg = oeffnen(ctx)
    ist = {k: zahl(pg, k) for k in SOLL}
    pruef(ist == SOLL, "Kacheln zeigen die erwarteten Zähler", {k: [ist.get(k), v] for k, v in SOLL.items() if ist.get(k) != v})
    labels = [x.strip() for x in pg.locator("#ki-kacheln .kachel span").all_inner_texts()]
    for t in ["Neue Kunden", "Vorhandene Kunden", "Kunden mit Änderungen", "Mögliche Kundendoppel (Klärung)", "Neue Anlagen", "Vorhandene Anlagen", "Anlagen mit Änderungen",
              "Mögliche Anlagendoppel (Klärung)", "Doppelte Anlagennummern", "Anschriftenkonflikte", "Reaktivierungen", "Fehler", "Kündigungen laut Datei (zu bestätigen)", "Kündigungsvorschläge angekreuzt"]:
        pruef(t in labels, "Kachel „%s“" % t, labels)
    s = pg.evaluate("async () => { const m = await import('/js/kundenimport.js'); const z = m.kiZustand(); return { summe: z.plan.summe, zahlen: z.zahlen }; }")
    pruef(zahl(pg, "fehler") == s["summe"]["fehler"] and zahl(pg, "kundenVorhanden") == s["summe"]["kundenVorhanden"] and zahl(pg, "anlagenVorhanden") == s["summe"]["anlagenVorhanden"]
          and zahl(pg, "anrDoppelt") == s["summe"]["rueckfragen"] and zahl(pg, "alle") == s["summe"]["zeilen"], "Zähler = P.summe (Fehler, vorhandene Kunden/Anlagen, Rückfragen, Zeilen)", s["summe"])
    pruef(zahl(pg, "kundenNeu") == s["zahlen"]["kundenNeu"] and zahl(pg, "anlagenNeu") == s["zahlen"]["anlagenNeu"] and zahl(pg, "anlagenGeaendert") == s["zahlen"]["anlagenGeaendert"]
          and zahl(pg, "kundenGeaendert") == s["zahlen"]["kundenGeaendert"] and zahl(pg, "reaktivierungen") == s["zahlen"]["reaktivierungen"], "Zähler = aenderungenAus().zahlen (neu/geändert/reaktiviert)", s["zahlen"])
    pruef(s["summe"]["anlagenGeaendert"] != s["zahlen"]["anlagenGeaendert"], "Testdatei deckt eine Abweichung P.summe ↔ zahlen ab (Objektanschrift zählt nicht als Anlagenänderung)", [s["summe"]["anlagenGeaendert"], s["zahlen"]["anlagenGeaendert"]])
    w = pg.evaluate("[...document.querySelectorAll('table.k-imp tbody tr[data-zeile]')].length")
    pruef(zahl(pg, "warnungen") >= 1 and kachel(pg, "warnungen").count() == 1, "Kachel „Mit Warnung“ vorhanden", zahl(pg, "warnungen") if kachel(pg, "warnungen").count() else None)
    sw = pg.evaluate("async () => { const z = (await import('/js/kundenimport.js')).kiZustand().plan; return z.zeilen.filter(r => r.status !== 'fehler' && r.m.some(([s]) => s === 'warnung' || s === 'konflikt')).length; }")
    pruef(zahl(pg, "warnungen") == sw, "Warnungszähler schließt „Konflikt“ ein", [zahl(pg, "warnungen"), sw])
    # Abwahl einer Änderung (Techniker in Zeile 2) → „Anlagen mit Änderungen“ zählt aus der Änderungsliste neu
    pg.locator('input[data-c="kiAend"][data-k="2|0|techniker"]').uncheck()
    pruef(zahl(pg, "anlagenGeaendert") == SOLL["anlagenGeaendert"] - 1, "Abgewählte Änderung: Zähler „Anlagen mit Änderungen“ folgt der Auswahl", zahl(pg, "anlagenGeaendert"))
    pg.locator('select[data-c="kiAus"][data-z="7"]').select_option("nein"); pg.locator('select[data-c="kiAus"][data-z="8"]').select_option("nein")
    pruef(zahl(pg, "kundenNeu") == SOLL["kundenNeu"] - 1 and zahl(pg, "anlagenNeu") == SOLL["anlagenNeu"] - 2, "Ausgelassene Zeilen: neue Kunden/Anlagen aus der Änderungsliste (Gerdes nicht angelegt)", [zahl(pg, "kundenNeu"), zahl(pg, "anlagenNeu")])
    pg.close()


def a_filter(ctx, st):
    """Kachel anklicken filtert die Tabelle; erneuter Klick bzw. „Alle Zeilen“ hebt den Filter auf; Suche; Sortierung nach Handlungsbedarf."""
    pg = oeffnen(ctx)
    alle = zeilen(pg)
    pruef(sorted(alle) == list(range(2, 15)), "alle 13 Zeilen sichtbar", alle)
    pruef(alle[0] == 12 and alle.index(9) < alle.index(7) and alle.index(14) < alle.index(3) and alle[-1] == 3, "Sortierung nach Handlungsbedarf: Fehler zuerst, Klärung vor neu, unverändert zuletzt",
          [alle, pg.evaluate("async () => (await import('/js/kundenimport.js')).kiZustand().plan.zeilen.filter(z => z.zeile === 3 || z.zeile === 7).map(z => z.m)")])
    kachel(pg, "fehler").click()
    pruef(zeilen(pg) == [12] and kachel(pg, "fehler").get_attribute("aria-pressed") == "true", "Kachel „Fehler“ filtert", zeilen(pg))
    kachel(pg, "anlagenNeu").click()
    pruef(sorted(zeilen(pg)) == [7, 8, 11, 13], "Kachel „Neue Anlagen“ filtert", zeilen(pg))
    kachel(pg, "anrDoppelt").click(); pruef(sorted(zeilen(pg)) == [5, 11], "Kachel „Doppelte Anlagennummern“", zeilen(pg))
    kachel(pg, "kundenKlaerung").click(); pruef(zeilen(pg) == [9], "Kachel „Mögliche Kundendoppel“", zeilen(pg))
    kachel(pg, "anlagenKlaerung").click(); pruef(zeilen(pg) == [14], "Kachel „Mögliche Anlagendoppel“", zeilen(pg))
    for k in ("kundenKlaerung", "anlagenKlaerung"):   # Punkt 11: Zähler = gefilterte Zeilen
        if kachel(pg, k).get_attribute("aria-pressed") != "true": kachel(pg, k).click()
        pruef(zahl(pg, k) == len(zeilen(pg)), "Kachel %s zählt die Zeilen, die ihr Filter zeigt" % k, [zahl(pg, k), zeilen(pg)])
    kachel(pg, "adrKonflikt").click(); pruef(zeilen(pg) == [9], "Kachel „Anschriftenkonflikte“", zeilen(pg))
    kachel(pg, "reaktivierungen").click(); pruef(zeilen(pg) == [6], "Kachel „Reaktivierungen“", zeilen(pg))
    kachel(pg, "kundenGeaendert").click(); pruef(sorted(zeilen(pg)) == [4, 6], "Kachel „Kunden mit Änderungen“", zeilen(pg))
    kachel(pg, "kuendigungDatei").click(); pruef(zeilen(pg) == [10], "Kachel „Kündigungen laut Datei“", zeilen(pg))
    pruef(not pg.locator('tr[data-zeile="10"] input[data-c="kiAend"][data-kd="1"]').is_checked(), "Kündigung laut Datei vorgeschlagen, aber nicht angehakt (Punkt 4)")
    kachel(pg, "kuendigungDatei").click(); pruef(len(zeilen(pg)) == 13, "erneuter Klick hebt den Filter auf", zeilen(pg))
    pg.fill("#ki-suche", "Gerdes"); pg.wait_for_timeout(500)
    pruef(sorted(zeilen(pg)) == [7, 8] and pg.evaluate("document.activeElement.id") == "ki-suche", "Suche filtert, Eingabefeld behält den Fokus", zeilen(pg))
    kachel(pg, "anlagenNeu").click(); pruef(sorted(zeilen(pg)) == [7, 8], "Suche und Kachel zusammen", zeilen(pg))
    pg.fill("#ki-suche", ""); pg.wait_for_timeout(500); kachel(pg, "alle").click()
    pruef(len(zeilen(pg)) == 13, "„Alle Zeilen“", zeilen(pg))
    pg.close()


def a_spalten(ctx, st):
    """Feste Spalten; Vorhanden und Importiert nebeneinander, Unterschiede markiert; Zuordnung mit „erkannt über“; Statusfarben."""
    pg = oeffnen(ctx)
    k = [x.strip() for x in pg.locator("table.k-imp thead th").all_inner_texts()]
    pruef(k == SPALTEN, "feste Spalten", k)
    z2 = pg.locator('table.k-imp tr[data-zeile="2"]')
    v, i = z2.locator("td.ki-vorh .dz", has_text="Techniker"), z2.locator("td.ki-imp .dz", has_text="Techniker")
    pruef(v.count() == 1 and i.count() == 1 and "Jörg Müller" in v.inner_text() and "Anna Admin" in i.inner_text() and i.locator("mark.ki-diff").count() == 1,
          "Zeile 2: Techniker vorhanden „Jörg Müller“ ↔ importiert „Anna Admin“ (markiert)", [v.all_inner_texts(), i.all_inner_texts()])
    bv, bi = v.bounding_box(), i.bounding_box()
    pruef(bv and bi and abs(bv["y"] - bi["y"]) < 2 and bi["x"] > bv["x"], "Unterschied nebeneinander (gleiche Höhe)", [bv, bi])
    pruef("sicher" in z2.locator("td.ki-zuord").inner_text() and "erkannt über" in z2.locator("td.ki-zuord").inner_text(), "Zuordnung: sicher, erkannt über …", z2.locator("td.ki-zuord").inner_text())
    pruef("neu" in pg.locator('table.k-imp tr[data-zeile="7"] td.ki-zuord').inner_text(), "Zuordnung neuer Kunde: neu")
    farbe = lambda z: pg.locator('table.k-imp tr[data-zeile="%d"] td.ki-status .marke' % z).first.get_attribute("class")
    f = {z: farbe(z) for z in (7, 2, 3, 9, 12, 10)}
    pruef("blau" in f[7] and "gelb" in f[2] and "grau" in f[3] and "lila" in f[9] and "rot" in f[12], "Statusfarben: neu blau, geändert gelb, vorhanden grau, Klärung violett, Fehler rot", f)
    pruef(pg.locator('table.k-imp tr[data-zeile="9"] td.ki-status .marke.rot', has_text="Konflikt").count() == 1, "Anschriftenkonflikt rot markiert")
    pruef(pg.locator('table.k-imp tr[data-zeile="10"] .marke.dunkel', has_text="Kündigung laut Datei").count() >= 1, "Kündigung laut Datei dunkelgrau gekennzeichnet")
    lila = pg.evaluate("getComputedStyle(document.querySelector('table.k-imp tr[data-zeile=\"9\"] td.ki-status .marke.lila')).backgroundColor")
    dunkel = pg.evaluate("getComputedStyle(document.querySelector('table.k-imp .marke.dunkel')).backgroundColor")
    pruef(lila not in ("rgba(0, 0, 0, 0)", "transparent") and dunkel not in ("rgba(0, 0, 0, 0)", "transparent") and lila != dunkel, "Violett und Dunkelgrau haben eigene Farben", [lila, dunkel])
    n = pg.locator('table.k-imp tr[data-zeile="7"] td.ki-imp').inner_text(); nv = pg.locator('table.k-imp tr[data-zeile="7"] td.ki-vorh').inner_text()
    pruef("9001" in n and "Anna Admin" in n and "9001" not in nv and "Anna Admin" not in nv and "–" in nv, "neue Anlage: Importiert mit Angaben, Vorhanden „–“", [nv, n])
    pg.close()


def a_aenderungen(ctx, st):
    """Einzeln abwählbare Änderungen (Umbenennung, Anschrift ergänzt, Reaktivierung, Kündigung laut Datei); zurückgestellte Zeilen ohne „wird übernommen“."""
    pg = oeffnen(ctx)
    for k, t in (("6|kunde|kname", "Umbenennung"), ("4|kunde|kadr", "Kundenanschrift ergänzt"), ("4|0|oadr", "Objektanschrift ergänzt"), ("6|0|reaktivieren", "Reaktivierung")):
        c = pg.locator('input[data-c="kiAend"][data-k="%s"]' % k)
        pruef(c.count() == 1 and c.is_checked(), "einzeln abwählbar (Standard an): %s" % t)
    c = pg.locator('input[data-c="kiAend"][data-k="10|0|vertrag"]')
    pruef(c.count() == 1 and not c.is_checked() and c.get_attribute("data-kd") == "1", "Kündigung laut Datei einzeln wählbar, Standard NICHT angehakt (Punkt 4)")
    pruef("Kündigung laut Datei" in pg.locator('label:has(input[data-k="10|0|vertrag"])').inner_text(), "Kündigung laut Datei gekennzeichnet", pg.locator('label:has(input[data-k="10|0|vertrag"])').inner_text())
    pruef("ergänzt" in pg.locator('label:has(input[data-k="4|kunde|kadr"])').inner_text(), "Anschrift „ergänzt“ gekennzeichnet")
    t9 = pg.locator('table.k-imp tr[data-zeile="9"]').inner_text()
    pruef("Zurückgestellt" in t9 and not re.search(r"(?<!nicht )(wird|werden) (als \S+ )?übernommen|übernommen als", t9), "zurückgestellte Zeile ohne „wird übernommen“-Meldungen", t9)
    pg.locator('input[data-c="kiAend"][data-k="6|kunde|kname"]').uncheck()
    pruef(zahl(pg, "kundenGeaendert") == SOLL["kundenGeaendert"] - 1 and not pg.locator('input[data-c="kiAend"][data-k="6|kunde|kname"]').is_checked(), "Umbenennung abgewählt", zahl(pg, "kundenGeaendert"))
    pg.locator('select[data-c="kiAus"][data-z="2"]').select_option("nein")
    pruef(pg.locator('input[data-c="kiAend"][data-k="2|0|techniker"]').is_disabled(), "ausgelassene Zeile: Einzeländerungen gesperrt")
    pg.close()


def a_rueckfragen(ctx, st):
    """Doppelte Anlagennummer: beide Arten mit Vorhanden/Importiert, Unterschieden und Wahl."""
    pg = oeffnen(ctx)
    R = pg.locator("#ki-rueckfragen tbody tr[data-rf]")
    pruef(R.count() == 2, "zwei Rückfragen", R.count())
    neu, erg = pg.locator('#ki-rueckfragen tr[data-zeile="11"]'), pg.locator('#ki-rueckfragen tr[data-zeile="5"]')
    tn, te = neu.inner_text(), erg.inner_text()
    pruef(all(x in tn for x in ("4711", "Albers Haustechnik GmbH", "Werk Nord", "Hansen Druck GmbH", "Druckhaus", "Brandmeldeanlage")) and "Kunde:" in tn and "Objekt:" in tn,
          "Rückfrage „neu“: Vorhanden (Kunde, Objekt, ANr, Typ), Importiert, Unterschiede", tn)
    pruef(all(x in te for x in ("7100", "Dietrich Metallbau GmbH", "Halle 1", "Brinkmann Logistik KG", "Lager Süd")), "Rückfrage „ergänzen“: Vorhanden und Importiert", te)
    on = [o.get_attribute("value") for o in neu.locator('select[data-c="kiRf"] option').all()]
    oe = [o.get_attribute("value") for o in erg.locator('select[data-c="kiRf"] option').all()]
    pruef(on == ["zusaetzlich", "spaeter"] and neu.locator('select[data-c="kiRf"]').input_value() == "zusaetzlich", "Wahl „zusätzliche Anlage“ (Standard) | „später klären“", on)
    pruef(oe == ["ohne_anr", "anr_ergaenzen"] and erg.locator('select[data-c="kiRf"]').input_value() == "ohne_anr", "Wahl „ohne Anlagennummer“ (Standard) | „Anlagennummer ergänzen“", oe)
    neu.locator('select[data-c="kiRf"]').select_option("spaeter")
    pruef(zahl(pg, "anlagenNeu") == SOLL["anlagenNeu"] - 1 and zahl(pg, "kundenNeu") == SOLL["kundenNeu"] - 1, "„später“: Anlage und neuer Kunde nicht angelegt (Zähler aus der Änderungsliste)", [zahl(pg, "anlagenNeu"), zahl(pg, "kundenNeu")])
    pruef(pg.locator('table.k-imp tr[data-zeile="11"] select[data-c="kiRf"]').input_value() == "spaeter", "Wahl auch in der Zeile (Aktion) sichtbar")
    pg.close()


def a_kuendigung(ctx, st):
    """Schalter „vollständig“: aus → keine Kündigungsliste (nur gezählt); an → Liste ohne Haken, alle/einzeln, Fehlerhinweis, ähnlicher Kunde markiert."""
    pg = oeffnen(ctx)
    pruef(pg.locator("#ki-kuendigen").count() == 0 and "nicht in dieser Liste: 2" in pg.locator("#ki-nicht-in-liste").inner_text(), "Teilimport: keine Kündigungsliste, nur gezählt")
    pg.locator("#ki-voll").check()
    K = pg.locator('#ki-kuendigen input[data-c="kiKuend"]')
    pruef(K.count() == 2 and pg.locator('#ki-kuendigen input[data-c="kiKuend"]:checked').count() == 0, "vollständig: 2 Anlagen vorgeschlagen, nichts angekreuzt", K.count())
    pruef(zahl(pg, "kuendigung") == 0 and zahl(pg, "kuendigungDatei") == 1, "Kacheln getrennt: angekreuzte Kündigungsvorschläge 0, Kündigungen laut Datei 1", [zahl(pg, "kuendigung"), zahl(pg, "kuendigungDatei")])
    h = pg.locator("#ki-fehlerhinweis")
    pruef(h.count() == 1 and "1 Zeile mit Fehlern" in h.inner_text() and "fälschlich vorgeschlagen" in h.inner_text(), "Hinweis über der Liste: Zeilen mit Fehlern", h.inner_text() if h.count() else None)
    d2 = pg.locator("#ki-kuendigen tr", has_text="EMA 7101")
    pruef(d2.locator(".marke", has_text="ähnlicher Kunde").count() == 1 and "Dietrich Metallbau GmbH & Co. KG" in d2.inner_text(), "nur per Hinweis „ähnlicher Kunde“ verbunden: markiert", d2.inner_text())
    pruef(pg.locator("#ki-kuendigen tr", has_text="BMA 8200").locator(".marke", has_text="ähnlicher Kunde").count() == 0, "andere Einträge nicht markiert")
    pg.locator('[data-a="kiKuendAlle"]').click(); pruef(pg.locator('#ki-kuendigen input[data-c="kiKuend"]:checked').count() == 2 and zahl(pg, "kuendigung") == 2, "„alle“ (Kachel zählt die angekreuzten)", zahl(pg, "kuendigung"))
    pg.locator('[data-a="kiKuendKeine"]').click(); pruef(pg.locator('#ki-kuendigen input[data-c="kiKuend"]:checked').count() == 0, "„keine“")
    pg.locator("#ki-kuendigen tr", has_text="BMA 8200").locator("input").check()
    pruef(pg.locator('#ki-kuendigen input[data-c="kiKuend"]:checked').count() == 1, "einzeln angekreuzt")
    pg.locator("#ki-voll").uncheck()
    pruef(pg.locator("#ki-kuendigen").count() == 0, "Schalter aus: Liste weg")
    pg.close()


def a_layout(ctx, st):
    """Layout ohne Überlauf, Abstände nach Skala, Karten mit Beschriftung und festem Raster am Handy; Bildschirmfotos."""
    pg = oeffnen(ctx)
    pg.locator("#ki-voll").check()
    for w in (390, 820, 1440):
        pg.set_viewport_size({"width": w, "height": 900}); pg.wait_for_timeout(500)
        pg.evaluate("document.querySelector('#haupt').style.minHeight = ''")   # gehaltene Höhe eines vorigen Neuzeichnens (app.js) nicht mitfotografieren
        u, a = pg.evaluate(UEBERLAUF_JS), pg.evaluate(ABSTAND_JS)
        pruef(not u, "Importübersicht ohne Überlauf bei %d px" % w, u)
        pruef(not a, "Importübersicht: Abstände nach Skala, nichts überlappt bei %d px" % w, a)
        k = pg.evaluate(KARTEN_JS)
        if w == 390:
            pruef(not k and pg.evaluate("document.querySelector('table.k-imp').classList.contains('karten')"), "Handy: Karten mit Beschriftung", k)
            r = pg.evaluate(RASTER_JS, "k-imp"); pruef(not r.get("fehlt") and not r["abw"], "Handy: festes Raster der Importkarten", r)
        if w == 1440:
            pruef(not pg.evaluate("document.querySelector('table.k-imp').classList.contains('karten')"), "PC (1440 px): Tabelle")
        pg.screenshot(path="%s/import_%d.png" % (SHOTS, w), full_page=True)
        pg.screenshot(path="%s/import_%d_oben.png" % (SHOTS, w))
    pg.set_viewport_size({"width": 1440, "height": 900})
    pg.locator('[data-a="kiImport"]').click(); pg.wait_for_timeout(300)
    for w in (390, 1440):
        pg.set_viewport_size({"width": w, "height": 900}); pg.wait_for_timeout(300)
        u = pg.evaluate(UEBERLAUF_JS); pruef(not u, "Zusammenfassung ohne Überlauf bei %d px" % w, u)
        pg.screenshot(path="%s/zusammenfassung_%d.png" % (SHOTS, w))
    pg.locator("dialog[open] [data-zu]").last.click()
    pg.close()


def a_uebernahme(ctx, st):
    """Zusammenfassung vor der Übernahme (genaue Zahlen); Abbrechen → Bestand unverändert; Übernahme → Ergebnis = tatsächlich geschrieben; Protokoll; Klärungsliste."""
    pg = oeffnen(ctx)
    vorher = bestand(pg)
    pg.locator('input[data-c="kiAend"][data-k="6|kunde|kname"]').uncheck()           # Umbenennung abgewählt
    pg.locator('#ki-rueckfragen tr[data-zeile="11"] select[data-c="kiRf"]').select_option("spaeter")   # Rückfrage: später
    pg.locator("#ki-voll").check(); pg.locator("#ki-kuendigen tr", has_text="BMA 8200").locator("input").check()
    pg.locator('tr[data-zeile="10"] input[data-c="kiAend"][data-kd="1"]').check()   # Kündigung laut Datei ausdrücklich bestätigt (Punkt 4)
    soll = pg.evaluate("async () => (await import('/js/kundenimport.js')).kiZustand().zahlen")
    pg.locator('[data-a="kiImport"]').click()
    d = pg.locator("dialog[open]")
    expect(d.locator("#ki-zusammenfassung")).to_be_visible()
    zs = {x: int(d.locator('#ki-zusammenfassung tr[data-z="%s"] td.zahl' % x).inner_text()) for x in ("kundenNeu", "objekteNeu", "anlagenNeu", "anlagenGeaendert", "kundenGeaendert", "kuendigungenDatei", "kuendigungenVorschlag", "reaktivierungen", "klaerungenNeu")}
    pruef(all(zs[k] == soll[k] for k in zs) and zs["kundenNeu"] == 2 and zs["anlagenNeu"] == 3 and zs["kuendigungenDatei"] == 1 and zs["kuendigungenVorschlag"] == 1 and zs["klaerungenNeu"] == 3,
          "Zusammenfassung: genaue Zahlen je Aktion (= Änderungsliste)", [zs, soll])
    pruef(d.locator('#ki-zusammenfassung tr[data-z="fehler"] td.zahl').inner_text().strip() == "1", "Zusammenfassung nennt nicht übernommene Fehlerzeilen")
    pruef(bestand(pg) == vorher, "vor der Bestätigung nichts geschrieben")
    d.locator("[data-zu]").last.click(); pg.wait_for_timeout(600)
    pruef(bestand(pg) == vorher and pg.locator("#ki-ergebnis").count() == 0 and pg.locator("table.k-imp").count() == 1, "Abbrechen: Bestand unverändert, Vorschau bleibt")
    pg.locator('[data-a="kiImport"]').click(); pg.locator("dialog[open] button[value=ok]").last.click()
    expect(pg.locator("#ki-ergebnis")).to_be_visible(); pg.wait_for_timeout(500)
    erg = {x: int(pg.locator('#ki-ergebnis tr[data-z="%s"] td.zahl' % x).inner_text()) for x in ("kundenNeu", "objekteNeu", "anlagenNeu", "kuendigungenDatei", "kuendigungenVorschlag", "reaktivierungen", "klaerungenNeu", "kundenUmbenannt")}
    nach = json.loads(bestand(pg)); vor = json.loads(vorher)
    tats = {"kundenNeu": len(nach["k"]) - len(vor["k"]), "objekteNeu": len(nach["o"]) - len(vor["o"]), "anlagenNeu": len(nach["a"]) - len(vor["a"]), "klaerungenNeu": len(nach["kl"]) - len(vor["kl"]),
            "kuendigungenDatei": len([a for a in nach["a"] if a.get("vertrag") == KW and (a.get("gekuendigt") or {}).get("datei") == "kundenliste-test.xlsx" and a.get("anr") == "8100"]),
            "kuendigungenVorschlag": len([a for a in nach["a"] if a.get("vertrag") == KW and (a.get("gekuendigt") or {}).get("datei") == "kundenliste-test.xlsx" and a.get("anr") != "8100"]),
            "reaktivierungen": len([a for a in nach["a"] if a["id"] == "ic1" and a.get("vertrag") == "Basis"]), "kundenUmbenannt": len([k for k in nach["k"] if k["id"] == "ik3" and k["name"] != "Cordes Bau AG"])}
    pruef(erg == tats, "Ergebnis = tatsächlich geschriebene Datensätze", [erg, tats])
    pruef(all(erg[k] == zs.get(k, erg[k]) for k in erg), "Ergebnis mit denselben Zahlen wie die Zusammenfassung", [erg, zs])
    log = nach["log"][-1] if nach["log"] else {}
    pruef(log.get("datei") == "kundenliste-test.xlsx" and log.get("von") == "Anna Admin" and all(log.get("zahlen", {}).get(k) == erg[k] for k in erg), "Importprotokoll-Eintrag mit Datei, Wer, Zahlen", log)
    kl_neu = [k for k in nach["kl"] if k["id"] not in {x["id"] for x in vor["kl"]}]
    pruef(re.match(r"^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$", str(log.get("datum"))) and kl_neu and all(re.match(r"^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$", str((k.get("verlauf") or [{}])[0].get("datum"))) for k in kl_neu),
          "Zeiten in Ortszeit wie im Klärungsverlauf (Importprotokoll, „angelegt beim Import“; nicht UTC/ISO mit Z) – Punkt 9", [log.get("datum"), [(k.get("verlauf") or [{}])[0].get("datum") for k in kl_neu]])
    pg.goto(URL + "/#/kundenimport"); pg.wait_for_timeout(400)
    p = pg.locator("#ki-protokoll")
    pruef(p.count() == 1 and "kundenliste-test.xlsx" in p.inner_text(), "„Letzte Importe“ zeigt den Import", p.inner_text() if p.count() else None)
    pg.goto(URL + "/#/x"); pg.goto(URL + "/#/kundenimport"); pg.wait_for_timeout(300)
    pg.locator("#ki-datei").set_input_files(datei()); expect(pg.locator("table.k-imp")).to_be_visible()
    l = pg.locator('#ki-klaerung-link[href="#/vorgaenge/klaerung"]')
    pruef(l.count() == 1 and "3" in l.inner_text(), "Link zur Klärungsliste mit Zähler offener Fälle", l.inner_text() if l.count() else None)
    l.click(); pg.wait_for_timeout(600)
    pruef(pg.locator("#kl-offen").count() == 1 and pg.locator("#kl-offen").inner_text().strip() == "3" and "Fehler" not in pg.locator("h1").first.inner_text(), "Klärungsliste (Platzhalter) öffnet ohne Absturz", pg.locator("#haupt").inner_text()[:200])
    pg.close()


def a_nurklaerung(ctx, st):
    """Import nur mit Klärungsfällen: Importieren-Taste aktiv; Übernahme legt nur den Klärungsfall an."""
    p = os.path.join(TMP, "nur-klaerung.csv")
    open(p, "w", encoding="utf-8").write("KdName;Kunden-Nr.;Ort/PlZ;Straße;Typ;AdName;Anlagennummer\nAlbers Haustechnik GmbH;7001;31134 Hildesheim;Marktplatz 1;Brandmeldeanlage;Filiale Markt;4800\n")
    pg = oeffnen(ctx, p)
    b = pg.locator('[data-a="kiImport"]')
    pruef(b.is_enabled(), "Importieren aktiv, obwohl nur ein Klärungsfall entsteht", b.inner_text())
    vor = json.loads(bestand(pg))
    b.click(); d = pg.locator("dialog[open]")
    pruef(d.locator('#ki-zusammenfassung tr[data-z="klaerungenNeu"] td.zahl').inner_text().strip() == "1", "Zusammenfassung: 1 Klärungsfall")
    d.locator("button[value=ok]").last.click(); expect(pg.locator("#ki-ergebnis")).to_be_visible(); pg.wait_for_timeout(400)
    nach = json.loads(bestand(pg))
    pruef(len(nach["kl"]) == len(vor["kl"]) + 1 and len(nach["a"]) == len(vor["a"]) and len(nach["k"]) == len(vor["k"]), "nur der Klärungsfall wurde geschrieben")
    pg.close()


def a_uebersicht(ctx, st):
    """Übersicht (app.js): Legende „ohne Wartungsvertrag ausgeblendet“ zählt nach Suche/Technikerfilter; Leertext mit Hinweis auf den Filter."""
    pg = seite(ctx); pg.set_viewport_size({"width": 1440, "height": 900})
    pg.goto(URL + "/#/"); pg.wait_for_timeout(400)
    pg.evaluate("""async () => { const m = await import('/js/speicher.js'), KW = 'Kein Wartungsvertrag';
      m.speichere('kunde', 'iu1', { name: 'Zetamann Ohnevertrag GmbH', nr: '7090' }); m.speichere('objekt', 'iuo1', { kunde: 'iu1', name: 'Altbau', kontakte: [] });
      m.speichere('anlage', 'iua1', { objekt: 'iuo1', typ: 'BMA', anr: '9901', bez: 'BMA 9901', vertrag: KW, techniker: 'Anna Admin', soll: [false, false, false, false], gruppen: [], netz: [], steuer: [], seiten: {} }); }""")
    pg.goto(URL + "/#/x"); pg.goto(URL + "/#/"); pg.wait_for_timeout(600)
    ohne = pg.evaluate("async () => (await import('/js/speicher.js')).liste('anlage', a => a.vertrag === 'Kein Wartungsvertrag' && !a.ehemalig).length")
    pruef(ohne >= 2, "Testbestand hat Anlagen ohne Vertrag", ohne)
    pg.fill("#ue-suche", "Zetamann"); pg.wait_for_timeout(600)
    leg = pg.locator("p.legende").inner_text()
    pruef("(1 ohne Wartungsvertrag ausgeblendet" in leg, "Legende zählt nach der Suche (1 von %d)" % ohne, leg)
    leer = pg.locator("#haupt p.leer").inner_text() if pg.locator("#haupt p.leer").count() else ""
    pruef("Ohne Wartungsvertrag" in leer and "ausgeblendet" in leer, "Leertext: Hinweis auf Filter „Ohne Wartungsvertrag“", leer)
    pg.fill("#ue-suche", "Albers"); pg.wait_for_timeout(600)
    pruef("ohne Wartungsvertrag ausgeblendet" not in pg.locator("p.legende").inner_text(), "Suche ohne ausgeblendete Treffer: keine Angabe", pg.locator("p.legende").inner_text())
    pg.fill("#ue-suche", ""); pg.wait_for_timeout(500)
    pg.locator('select[data-c="ueTech"]').select_option("Anna Admin"); pg.wait_for_timeout(400)
    t = pg.locator("p.legende").inner_text(); n = pg.evaluate("async () => (await import('/js/speicher.js')).liste('anlage', a => a.vertrag === 'Kein Wartungsvertrag' && !a.ehemalig && a.techniker === 'Anna Admin').length")
    pruef(("(%d ohne Wartungsvertrag ausgeblendet" % n in t) if n else "ausgeblendet" not in t, "Legende zählt nach dem Technikerfilter (%d)" % n, t)
    pg.close()


def a_gross(ctx, st):
    """3 000 Zeilen: Vorschau < 5 s, 300 je Seite, Seitenwechsel."""
    p = os.path.join(TMP, "gross-3000.csv")
    open(p, "w", encoding="utf-8").write("KdName;Kunden-Nr.;AdName;Typ;Ort/PlZ;Straße;Anlagennummer\n" + "".join(
        "Testkunde %04d Handel GmbH;%d;Objekt %d;%s;%05d Hannover;Teststraße %d;T%05d\n" % (i, 80000 + i // 2, i, "BMA" if i % 3 else "EMA", 30000 + i % 900, i % 200 + 1, i) for i in range(3000)))
    pg = seite(ctx); pg.set_viewport_size({"width": 1440, "height": 900})
    pg.goto(URL + "/#/kundenimport"); expect(pg.locator("h1", has_text="Kundenliste importieren")).to_be_visible()
    t0 = time.time(); pg.locator("#ki-datei").set_input_files(p)
    expect(pg.locator("#ki-seiten")).to_be_visible(timeout=20000); dt = time.time() - t0
    pruef(dt < 5, "Vorschau von 3 000 Zeilen in %.2f s (< 5 s)" % dt)
    pruef(zahl(pg, "alle") == 3000 and len(zeilen(pg)) == 300 and "Seite 1 von 10" in pg.locator("#ki-seiten").inner_text(), "300 je Seite, 10 Seiten", [zahl(pg, "alle"), len(zeilen(pg)), pg.locator("#ki-seiten").inner_text()])
    erste = zeilen(pg)
    t0 = time.time(); pg.locator('#ki-seiten [data-a="kiSeite"][data-s="1"]').click(); expect(pg.locator("#ki-seiten")).to_contain_text("Seite 2 von 10"); dt2 = time.time() - t0
    z2 = zeilen(pg)
    pruef(len(z2) == 300 and not set(z2) & set(erste), "Seitenwechsel: nächste 300 Zeilen (%.2f s)" % dt2, z2[:5])
    pg.locator('#ki-seiten [data-a="kiSeite"][data-s="-1"]').click(); expect(pg.locator("#ki-seiten")).to_contain_text("Seite 1 von 10")
    pruef(zeilen(pg) == erste, "zurück zur ersten Seite")
    pg.fill("#ki-suche", "Testkunde 2999"); pg.wait_for_timeout(700)
    pruef(zeilen(pg) == [3001] and "Seite 1 von 1" in pg.locator("#ki-seiten").inner_text(), "Suche über alle Seiten", zeilen(pg)[:5])
    pg.close()


def a_fix1(ctx, st):
    """Fix-Runde 1: Objektänderung bei zwei Anlagen eines Objekts nur einmal und wirklich abwählbar; Kündigung laut Datei ohne eigenes Häkchen
    für die Quartale (immer aus); Korrigieren setzt die Abwahl der Zeile zurück; Neuplanung, wenn die Technikerliste nachkommt; kompakte Zusammenfassung am Handy."""
    pg = seite(ctx); pg.goto(URL + "/#/"); pg.wait_for_timeout(400)
    pg.evaluate("""async () => { const m = await import('/js/speicher.js'), alle = [true, true, true, true];
      m.speichere('kunde', 'fk1', { name: 'Krüger Anlagenbau GmbH', nr: '7050', strasse: 'Ostring 1', plz: '30627', ort: 'Hannover' }); m.speichere('objekt', 'fo1', { kunde: 'fk1', name: 'Werk Ost', strasse: '', plz: '', ort: '', kontakte: [] });
      for (const [id, typ, anr] of [['fa1', 'BMA', '7501'], ['fa2', 'EMA', '7502']]) m.speichere('anlage', id, { objekt: 'fo1', typ, anr, bez: typ + ' ' + anr, vertrag: 'Basis', techniker: 'Jörg Müller', soll: alle, gruppen: [], netz: [], steuer: [], seiten: {} });
      m.speichere('kunde', 'fk2', { name: 'Lange Lager GmbH', nr: '7051', strasse: 'Hafenweg 3', plz: '30179', ort: 'Hannover' }); m.speichere('objekt', 'fo2', { kunde: 'fk2', name: 'Lager West', strasse: 'Hafenweg 3', plz: '30179', ort: 'Hannover', kontakte: [] });
      m.speichere('anlage', 'fa3', { objekt: 'fo2', typ: 'BMA', anr: '7601', bez: 'BMA 7601', vertrag: 'Basis', techniker: 'Jörg Müller', soll: alle, gruppen: [], netz: [], steuer: [], seiten: {} }); }""")
    pg.wait_for_timeout(500); pg.close()
    p = os.path.join(TMP, "fix1.csv")
    open(p, "w", encoding="utf-8").write("KdName;Kunden-Nr.;Ort/PlZ;Straße;Typ;AdName;Standort-Str.;Standort-Ort;Techniker;Vertrag;Anlagennummer;Wt-Intervall\n"
        "Krüger Anlagenbau GmbH;7050;30627 Hannover;Ostring 1;Brandmeldeanlage;Werk Ost;Werkstr. 5;30627 Hannover;Jörg Müller;Basis;7501;\n"
        "Krüger Anlagenbau GmbH;7050;30627 Hannover;Ostring 1;Einbruchmeldeanlage;Werk Ost;Werkstr. 5;30627 Hannover;Jörg Müller;Basis;7502;\n"
        "Lange Lager GmbH;7051;30179 Hannover;Hafenweg 3;Brandmeldeanlage;Lager West;;;Jörg Müller;Kein Wartungsvertrag;7601;12\n")
    pg = oeffnen(ctx, p)
    o = pg.locator('input[data-c="kiAend"][data-k$="|oadr"]')
    pruef(o.count() == 1, "Objektanschrift bei zwei Anlagen desselben Objekts nur einmal zur Wahl", o.count())
    pruef(pg.locator('input[data-c="kiAend"][data-k="4|0|soll"]').count() == 0 and pg.locator('input[data-c="kiAend"][data-k="4|0|vertrag"]').count() == 1
          and pg.locator('input[data-c="kiAend"][data-k="4|0|intervall"]').count() == 0 and "mit der Kündigung" in pg.locator('table.k-imp tr[data-zeile="4"] td.ki-abw').inner_text()
          and "keine" in pg.locator('table.k-imp tr[data-zeile="4"] td.ki-imp .dz', has_text="Wartungsquartale").inner_text(),
          "Kündigung laut Datei: Quartale („keine“) und Intervall ohne eigenes Häkchen (gehören zur Kündigung)")
    # Korrigieren setzt die Abwahl der Zeile zurück (Schlüssel hängen an der Anlagenposition)
    k = o.get_attribute("data-k"); z = k.split("|")[0]
    o.uncheck(); pruef(not pg.locator('input[data-k="%s"]' % k).is_checked(), "abgewählt")
    pg.locator('table.k-imp tr[data-zeile="%s"] [data-a="kiKorr"]' % z).click(); pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(400)
    pruef(pg.locator('input[data-k="%s"]' % k).is_checked(), "nach „Korrigieren“ ist die Abwahl der Zeile zurückgesetzt")
    pg.locator('input[data-k="%s"]' % k).uncheck()
    pg.locator('input[data-c="kiAend"][data-k="4|0|vertrag"]').check()   # Kündigung laut Datei ausdrücklich bestätigen (Punkt 4: Standard nicht angehakt)
    # Zusammenfassung am Handy kompakt (Tabelle, keine Karten)
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300)
    pg.locator('[data-a="kiImport"]').click(); pg.wait_for_timeout(300)
    pruef(not pg.evaluate("document.querySelector('#ki-zusammenfassung').classList.contains('karten')") and pg.evaluate("document.querySelector('#ki-zusammenfassung tbody tr').getBoundingClientRect().height") < 60,
          "Zusammenfassung am Handy als kompakte Tabelle", pg.evaluate("document.querySelector('#ki-zusammenfassung').className"))
    pg.screenshot(path="%s/zusammenfassung_390.png" % SHOTS)
    pg.locator("dialog[open] button[value=ok]").last.click(); expect(pg.locator("#ki-ergebnis")).to_be_visible(); pg.wait_for_timeout(500)
    b = json.loads(bestand(pg)); ob = [x for x in b["o"] if x["id"] == "fo1"][0]; a3 = [x for x in b["a"] if x["id"] == "fa3"][0]
    pruef(not ob.get("strasse") and not ob.get("plz"), "abgewählte Objektanschrift nicht geschrieben (zwei Anlagen im Objekt)", ob)
    pruef(a3["vertrag"] == KW and a3["soll"] == [False] * 4 and a3.get("gekuendigt"), "Kündigung laut Datei: Quartale aus", a3)
    pg.close()
    # Technikerliste kommt nach dem Planen: beim nächsten Zeichnen neu geplant, keine falschen „kein Benutzer“-Warnungen
    pg = oeffnen(ctx, p)
    pg.route("**/api/techniker", lambda r: r.abort())      # seit 29.12.2026 lädt jeder Abgleich die Liste neu: ohne Antwort bleibt sie hier leer
    pg.wait_for_load_state("networkidle")                  # ein schon laufender Abruf der Liste soll fertig sein, bevor sie geleert wird (sonst käme sie gleich wieder)
    pg.evaluate("async () => { const F = await import('/js/fach.js'); window.__t = F.technikerListe(); F.technikerSetzen([]); }")
    pg.locator("#ki-datei").set_input_files(p); pg.wait_for_timeout(500)
    pruef("kein Benutzer" in pg.locator("table.k-imp").inner_text(), "ohne Technikerliste: Warnung „kein Benutzer“ (Ausgangslage)")
    pg.evaluate("async () => { const F = await import('/js/fach.js'); F.technikerSetzen(window.__t); (await import('/js/kern.js')).UI.neuZeichnen(); }"); pg.wait_for_timeout(600)
    pruef("kein Benutzer" not in pg.locator("table.k-imp").inner_text(), "Technikerliste nachgekommen: neu geplant, Warnung weg")
    pg.close()


# ---------------------------------------------------------------- Klärungsliste (Spec 4.5): Liste, Fallansicht, Feldwahl, fünf Aktionen, Doppelsuche, Bearbeiten, Layout
KL_SHOTS = "/tmp/klaerung-shots"; os.makedirs(KL_SHOTS, exist_ok=True)
KL_BESTAND = """async () => { const m = await import('/js/speicher.js'), alle = [true, true, true, true];
  const K = (id, name, nr, strasse, plz, ort) => m.speichere('kunde', id, { name, nr, strasse, plz, ort });
  const O = (id, kunde, name, strasse, plz, ort) => m.speichere('objekt', id, { kunde, name, strasse, plz, ort, kontakte: [] });
  const A = (id, objekt, typ, anr, x = {}) => m.speichere('anlage', id, { objekt, typ, anr, bez: typ + (anr ? ' ' + anr : ''), vertrag: 'Basis', techniker: 'Jörg Müller', soll: alle, gruppen: [], netz: [], steuer: [], seiten: {}, ...x });
  K('kk1', 'Klaus Kälte GmbH', '8101', 'Lindenallee 5', '30159', 'Hannover'); O('ko1', 'kk1', 'Kühlhaus', 'Lindenallee 5', '30159', 'Hannover'); A('ka1', 'ko1', 'BMA', '8111');
  K('kk2', 'Kranich Bau GmbH', '', 'Am Markt 1', '31134', 'Hildesheim'); O('ko2', 'kk2', 'Bauhof', 'Am Markt 1', '31134', 'Hildesheim'); A('ka2', 'ko2', 'BMA', '8121');   // Runde-3-Ruling 1: Bestandskunde ohne Nr. – sonst wäre „Kranich Bau“ (Nr. 8192) neu mit Hinweis statt Klärungsfall „ähnlicher Name“
  K('kk3', 'Kolbe Logistik GmbH', '8103', 'Hafenstr. 2', '30179', 'Hannover'); O('ko3', 'kk3', 'Lager', 'Hafenstr. 2', '30179', 'Hannover'); A('ka3', 'ko3', 'BMA', '8131');
  K('kk4', 'Kemper Druck GmbH', '8104', 'Papierstr. 4', '30519', 'Hannover'); O('ko4', 'kk4', 'Druckerei', 'Papierstr. 4', '30519', 'Hannover'); A('ka4', 'ko4', 'BMA', '8141');
  K('kk9', 'Kuhn Bäckerei GmbH', '8109', 'Mühlenweg 9', '30625', 'Hannover'); O('ko9', 'kk9', 'Backstube', 'Mühlenweg 9', '30625', 'Hannover'); A('ka9', 'ko9', 'BMA', '8191');
  K('kk5', 'Kröger Elektro GmbH', '8105', 'Brunnenweg 7', '30851', 'Langenhagen'); O('ko5', 'kk5', 'Werkstatt', 'Brunnenweg 7', '30851', 'Langenhagen'); A('ka5', 'ko5', 'BMA', '8151');
  m.speichere('mangel', 'km5', { anlage: 'ka5', datum: '2026-11-01', von: 'Anna Admin', text: 'Melder verschmutzt', art: 'Verschmutzt', status: 'offen' });
  K('kk6', 'Kroeger Elektro', '8106', 'Brunnenweg 7', '30851', 'Langenhagen'); O('ko6', 'kk6', 'Lager Kröger', 'Brunnenweg 7', '30851', 'Langenhagen'); A('ka6', 'ko6', 'RWA', '8161');
  K('kk7', 'Kunze Metall GmbH', '8107', 'Gießereiweg 3', '30453', 'Hannover'); O('ko7', 'kk7', 'Halle', 'Gießereiweg 3', '30453', 'Hannover'); A('ka7', 'ko7', 'BMA', '8171'); A('ka7b', 'ko7', 'BMA', '8171', { bez: 'BMA Halle' });
  m.speichere('termin', 'kt7', { anlage: 'ka7', jahr: 2026, quartal: 4, datum: '2026-12-20', art: 'Wartung', techniker: 'Jörg Müller', erledigt: false });
  m.speichere('mangel', 'km7', { anlage: 'ka7b', datum: '2026-11-02', von: 'Anna Admin', text: 'Akku alt', art: 'Überaltert', status: 'offen' });
  K('kk8', 'Kaiser Textil GmbH', '8108', 'Webergasse 1', '30161', 'Hannover'); O('ko8', 'kk8', 'Weberei', 'Webergasse 1', '30161', 'Hannover'); A('ka8', 'ko8', 'BMA', '8181'); A('ka8b', 'ko8', 'BMA', '', { bez: 'BMA', hersteller: 'Esser' });
  m.speichere('termin', 'kt8', { anlage: 'ka8', jahr: 2026, quartal: 4, datum: '2026-12-21', art: 'Wartung', techniker: 'Jörg Müller', erledigt: false });
  await m.abgleich?.(); }"""
KL_CSV = ("KdName;Kunden-Nr.;Ort/PlZ;Straße;Typ;AdName;Techniker;Vertrag;Anlagennummer;Wt-Intervall\n"
    "Klaus Kälte GmbH;8101;31785 Hameln;Weserstr. 8;Brandmeldeanlage;Kühlhaus;Anna Admin;Basis;8111;\n"            # 2 Kunde: Anschrift weicht ab
    "Kranich Bau;8192;31134 Hildesheim;Am Markt 1;Brandmeldeanlage;Bauhof Süd;Anna Admin;Premium;8291;\n"           # 3 Kunde: ähnlicher Name
    "Kolbe Logistik GmbH;8103;30179 Hannover;Hafenstr. 2;Einbruchmeldeanlage;Lager;Anna Admin;Basis;8131;6\n"       # 4 Anlage: gleiche ANr, anderer Typ
    "Kemper Druck GmbH;8104;30519 Hannover;Papierstr. 4;Brandmeldeanlage;Druckerei;Jörg Müller;Basis;08141;\n"      # 5 Anlage: ANr ähnlich
    "Kuhn Bäckerei GmbH;8109;30625 Hannover;Mühlenweg 9;Brandmeldeanlage;Backstube;Jörg Müller;Basis;8199;\n")     # 6 Anlage: neue Anlagennummer?


def kl_daten(pg):
    return json.loads(pg.evaluate("""async () => { const m = await import('/js/speicher.js'), s = L => Object.fromEntries(L.map(x => { const { _v, ...r } = x; return [x.id, r]; }));
      return JSON.stringify({ k: s(m.liste('kunde')), o: s(m.liste('objekt')), a: s(m.liste('anlage')), kl: s(m.liste('klaerung')) }); }"""))


def kl_fall(pg, kand):
    """Kennung des Falls, dessen Kandidaten genau `kand` sind (Reihenfolge egal)"""
    for f in kl_daten(pg)["kl"].values():
        if sorted(f.get("kandidaten") or []) == sorted(kand):
            return f
    return None


def kl_aktion(pg, k, erwarte=None):
    """Aktion auslösen, „Das passiert“ prüfen und bestätigen → Text der Zusammenfassung"""
    pg.locator('#kl-aktionen [data-a="klAktion"][data-k="%s"]' % k).click()
    d = pg.locator("dialog[open]"); expect(d.locator("#kl-passiert")).to_be_visible()
    t = d.locator("#kl-passiert").inner_text()
    if erwarte:
        pruef(all(w in t for w in erwarte), "„Das passiert“ vor „%s“ nennt %s" % (k, ", ".join(erwarte)), t)
    d.locator("button[value=ok]").click(); pg.wait_for_timeout(500)
    return t


def kl_layout(pg, name, tabelle):
    for w in (390, 820, 1440):
        pg.set_viewport_size({"width": w, "height": 900}); pg.wait_for_timeout(450)
        pg.evaluate("document.querySelector('#haupt').style.minHeight = ''")
        u, a = pg.evaluate(UEBERLAUF_JS), pg.evaluate(ABSTAND_JS)
        pruef(not u, "%s ohne Überlauf bei %d px" % (name, w), u)
        pruef(not a, "%s: Abstände nach Skala bei %d px" % (name, w), a)
        if w == 390:
            k = pg.evaluate(KARTEN_JS); pruef(not k and pg.evaluate("document.querySelector('table.%s').classList.contains('karten')" % tabelle), "%s am Handy: Karten mit Beschriftung" % name, k)
            r = pg.evaluate(RASTER_JS, tabelle); pruef(not r.get("fehlt") and not r["abw"], "%s am Handy: festes Raster" % name, r)
        if w == 1440:
            pruef(not pg.evaluate("document.querySelector('table.%s').classList.contains('karten')" % tabelle), "%s am PC: Tabelle" % name)
        pg.screenshot(path="%s/%s_%d.png" % (KL_SHOTS, name, w), full_page=True)
    pg.set_viewport_size({"width": 1440, "height": 900}); pg.wait_for_timeout(300)


def a_klaerung(ctx, st):
    """Klärungsliste: Liste mit Filtern/Suche/Zähler, Fallansicht links vorhanden ↔ rechts importiert mit markierten Unterschieden, Feldwahl ändert die
    Ergebnis-Vorschau, alle fünf Aktionen mit Datenwirkung und Verlauf, Bearbeiten-Dialog, „Mögliche Doppel suchen“ (Kunden und Anlagen),
    Historie sperrt das Zusammenführen, Link aus Einstellungen › Datenübernahme, Layout 390/820/1440."""
    pg = seite(ctx); pg.goto(URL + "/#/"); pg.wait_for_timeout(500); pg.evaluate(KL_BESTAND); pg.wait_for_timeout(800); pg.close()
    p = os.path.join(TMP, "klaerung.csv"); open(p, "w", encoding="utf-8").write(KL_CSV)
    pg = oeffnen(ctx, p)
    pg.locator('[data-a="kiImport"]').click(); pg.locator("dialog[open] button[value=ok]").last.click(); expect(pg.locator("#ki-ergebnis")).to_be_visible(); pg.wait_for_timeout(500)
    F = {n: kl_fall(pg, [k]) for n, k in (("kaelte", "kk1"), ("kranich", "kk2"), ("kolbe", "ka3"), ("kemper", "ka4"), ("kuhn", "ka9"))}
    pruef(all(F.values()) and all(f["status"] == "offen" for f in F.values()), "Import legt fünf Klärungsfälle an", {k: (v or {}).get("grund") for k, v in F.items()})
    # --- Liste
    pg.goto(URL + "/#/vorgaenge/klaerung"); pg.wait_for_timeout(600)
    n_off = sum(1 for f in kl_daten(pg)["kl"].values() if f["status"] != "erledigt")
    pruef(pg.locator("#kl-offen").inner_text().strip() == str(n_off) and pg.locator("#vg-kl-zaehler").inner_text().strip() == str(n_off), "Zähler offener Fälle in Liste und Unterreiter", [pg.locator("#kl-offen").inner_text(), n_off])
    for f in F.values():
        pruef(pg.locator('table.k-klaer tr[data-fall="%s"]' % f["id"]).count() == 1, "Liste zeigt Fall „%s“" % f["grund"])
    k = [x.strip() for x in pg.locator("table.k-klaer thead th").all_inner_texts()]
    pruef(k[:6] == ["Status", "Art", "Grund", "Vorhanden", "Importiert / zweiter Datensatz", "Quelle"], "feste Spalten der Liste", k)
    r = pg.locator('table.k-klaer tr[data-fall="%s"]' % F["kolbe"]["id"])
    pruef("BMA" in r.locator("td").nth(3).inner_text() and "Einbruchmeldeanlage" in r.locator("td").nth(4).inner_text() and "klaerung.csv" in r.inner_text(), "Zeile: vorhanden ↔ importiert, Quelle", r.inner_text())
    pg.locator('select[data-c="klArt"]').select_option("anlage"); pg.wait_for_timeout(300)
    pruef(pg.locator('table.k-klaer tr[data-fall="%s"]' % F["kaelte"]["id"]).count() == 0 and pg.locator('table.k-klaer tr[data-fall="%s"]' % F["kolbe"]["id"]).count() == 1, "Filter Anlagen")
    pg.locator('select[data-c="klArt"]').select_option(""); pg.locator('select[data-c="klGrund"]').select_option("Anschrift weicht ab"); pg.wait_for_timeout(300)
    pruef(pg.locator('table.k-klaer tr[data-fall="%s"]' % F["kaelte"]["id"]).count() == 1 and pg.locator('table.k-klaer tr[data-fall="%s"]' % F["kolbe"]["id"]).count() == 0, "Filter Grund")
    pg.locator('select[data-c="klGrund"]').select_option(""); pg.fill("#kl-suche", "Kemper"); pg.wait_for_timeout(500)
    pruef([x.get_attribute("data-fall") for x in pg.locator("table.k-klaer tbody tr").all()] == [F["kemper"]["id"]] and pg.evaluate("document.activeElement.id") == "kl-suche", "Suche (Fokus bleibt)")
    pg.fill("#kl-suche", ""); pg.wait_for_timeout(400)
    kl_layout(pg, "liste", "k-klaer")
    # --- Fall 1: Kunde „Anschrift weicht ab“ – Gegenüberstellung, Feldwahl, Zusammenführen ohne Anschriftwahl
    pg.locator('table.k-klaer tr[data-fall="%s"] a' % F["kaelte"]["id"]).click(); pg.wait_for_timeout(500)
    zl = lambda key: pg.locator('#kl-felder tr[data-k="%s"]' % key)
    pruef([x.strip() for x in pg.locator("#kl-felder thead th").all_inner_texts()] == ["Feld", "Vorhanden", "Importiert", "Übernehmen"], "Fallansicht: Feld · Vorhanden · Importiert · Übernehmen")
    pruef("Hannover" in zl("kunde.ort").locator("td.kl-l").inner_text() and "Hameln" in zl("kunde.ort").locator("td.kl-r").inner_text() and "diff" in (zl("kunde.ort").get_attribute("class") or "")
          and zl("kunde.ort").locator("mark.ki-diff").count() == 2 and "diff" not in (zl("kunde.nr").get_attribute("class") or ""), "links vorhanden, rechts importiert, Unterschied markiert (Ort), Kunden-Nr. gleich")
    bl, br = zl("kunde.strasse").locator("td.kl-l").bounding_box(), zl("kunde.strasse").locator("td.kl-r").bounding_box()
    pruef(abs(bl["y"] - br["y"]) < 2 and br["x"] > bl["x"], "nebeneinander am PC", [bl, br])
    erg = lambda key: pg.locator('#kl-ergebnis dd[data-k="%s"]' % key).inner_text().strip()
    pruef(erg("kunde.strasse") == "Lindenallee 5" and zl("kunde.strasse").locator('input[value="links"]').is_checked(), "Anschrift standardmäßig „vorhanden“", erg("kunde.strasse"))
    zl("kunde.strasse").locator('input[value="rechts"]').check(); pg.wait_for_timeout(400)
    pruef(erg("kunde.strasse") == "Weserstr. 8" and pg.locator('#kl-ergebnis dd[data-k="kunde.strasse"] mark').count() == 1, "Feldwahl rechts ändert die Ergebnis-Vorschau", erg("kunde.strasse"))
    zl("kunde.strasse").locator('input[value="links"]').check(); pg.wait_for_timeout(400)
    pruef(erg("kunde.strasse") == "Lindenallee 5", "zurück auf vorhanden", erg("kunde.strasse"))
    pruef(not zl("kunde.kz").locator("input.kl-eigen").is_visible(), "Eingabe „eigener Wert“ erst nach Wahl sichtbar")
    zl("kunde.kz").locator('input[value="eigen"]').check(); pg.wait_for_timeout(400)
    zl("kunde.kz").locator("input.kl-eigen").fill("KLK"); pg.wait_for_timeout(500)
    pruef(erg("kunde.kz") == "KLK" and zl("kunde.kz").locator('input[value="eigen"]').is_checked() and pg.evaluate("document.activeElement.classList.contains('kl-eigen')"), "eigener Wert: Vorschau folgt beim Tippen, Fokus bleibt", erg("kunde.kz"))
    kl_layout(pg, "fall", "kl-feld")
    t = kl_aktion(pg, "zusammen", ["Bleibt gleich\nAnschrift", "Kürzel", "Techniker"])
    D = kl_daten(pg); f = D["kl"][F["kaelte"]["id"]]
    pruef(D["k"]["kk1"]["strasse"] == "Lindenallee 5" and D["k"]["kk1"]["ort"] == "Hannover" and D["k"]["kk1"].get("kz") == "KLK", "Zusammenführen: Anschrift ohne ausdrückliche Wahl unverändert, Kürzel (eigener Wert) übernommen", D["k"]["kk1"])
    pruef(D["a"]["ka1"]["techniker"] == "Anna Admin" and len([a for a in D["a"].values() if okd(D["o"].get(a.get("objekt"))) == "kk1"]) == 1, "Zeile beim vorhandenen Kunden übernommen (Techniker), keine zweite Anlage", D["a"]["ka1"])
    pruef(f["status"] == "erledigt" and f["entscheidung"]["aktion"] == "zusammen" and f["verlauf"][-1]["von"] == "Anna Admin" and "Zusammengeführt" in f["verlauf"][-1]["was"], "Fall erledigt, Verlauf (wer, was)", f["verlauf"][-1])
    pruef(pg.locator("#kl-entschieden").count() == 1 and "Zusammengeführt" in pg.locator("#kl-verlauf").inner_text() and pg.locator("#kl-aktionen").count() == 0, "Fallansicht zeigt Entscheidung und Verlauf")
    # --- Fall 2: Kunde „ähnlicher Name“ – Nur Import übernehmen
    pg.goto(URL + "/#/vorgaenge/klaerung/" + F["kranich"]["id"]); pg.wait_for_timeout(500)
    kl_aktion(pg, "rechts", ["Wird angelegt\nKunde", "Wird ausgeblendet", "gekündigt"])
    D = kl_daten(pg); kn = [k for k in D["k"].values() if k["name"] == "Kranich Bau"]
    pruef(len(kn) == 1 and kn[0]["nr"] == "8192" and any(a.get("anr") == "8291" and okd(D["o"][a["objekt"]]) == kn[0]["id"] for a in D["a"].values()), "Nur Import übernehmen: neuer Kunde mit Anlage", kn)
    pruef(D["k"]["kk2"].get("ausgeblendet", {}).get("behalten") == (kn[0]["id"] if kn else None) and D["a"]["ka2"]["vertrag"] == KW and D["a"]["ka2"].get("gekuendigt", {}).get("vorher", {}).get("vertrag") == "Basis", "vorhandener Kunde ausgeblendet, Anlage gekündigt mit Vermerk", [D["k"]["kk2"].get("ausgeblendet"), D["a"]["ka2"]["vertrag"]])
    pruef(not pg.evaluate("async () => (await import('/js/fach.js')).kundeSichtbar('kk2')"), "ausgeblendeter Kunde nicht in Übersicht/Suchfenster")
    # --- Fall 3: Anlage „gleiche ANr, anderer Typ“ – Bearbeiten-Dialog aus der Fallansicht, dann Beide behalten
    pg.goto(URL + "/#/vorgaenge/klaerung/" + F["kolbe"]["id"]); pg.wait_for_timeout(500)
    pruef(zl("anlage.typ").locator("td.kl-l").inner_text().strip() == "Brandmeldeanlage" and "Einbruchmeldeanlage" in zl("anlage.typ").locator("td.kl-r").inner_text() and "diff" in (zl("anlage.typ").get_attribute("class") or ""), "Anlage: Typ links/rechts, markiert")
    pruef("6" in zl("anlage.intervall").locator("td.kl-r").inner_text() and "Anna Admin" in zl("anlage.techniker").locator("td.kl-r").inner_text(), "Anlage: Intervall und Techniker der Datei rechts")
    pg.locator('[data-a="klBearb"][data-art="kunde"]').click()
    d = pg.locator("dialog[open]"); expect(d.locator("h2", has_text="Kunde bearbeiten")).to_be_visible()
    d.locator("#f-name").fill("Kolbe Logistik GmbH & Co. KG"); d.locator("button[value=ok]").click(); pg.wait_for_timeout(600)
    pruef("Kolbe Logistik GmbH & Co. KG" in zl("kunde.name").locator("td.kl-l").inner_text() and "/vorgaenge/klaerung/" in pg.evaluate("location.hash"), "Bearbeiten-Dialog aus der Fallansicht, Ansicht danach aktuell", zl("kunde.name").inner_text())
    kl_aktion(pg, "beide", ["Wird angelegt\nAnlage"])
    D = kl_daten(pg); ema = [a for a in D["a"].values() if a.get("objekt") == "ko3" and a.get("typ") == "EMA"]
    pruef(len(ema) == 1 and ema[0]["anr"] == "8131" and D["a"]["ka3"]["typ"] == "BMA" and D["a"]["ka3"]["vertrag"] == "Basis" and D["kl"][F["kolbe"]["id"]]["status"] == "erledigt", "Beide behalten: zusätzliche EMA, BMA unverändert", ema)
    # --- Fall 4: Anlage „ANr ähnlich“ – Später, dann Nur vorhanden behalten
    pg.goto(URL + "/#/vorgaenge/klaerung/" + F["kemper"]["id"]); pg.wait_for_timeout(500)
    vor = kl_daten(pg)
    kl_aktion(pg, "spaeter", ["Bleibt offen"])
    D = kl_daten(pg); f = D["kl"][F["kemper"]["id"]]
    pruef(f["status"] == "offen" and len(f["verlauf"]) == len(vor["kl"][F["kemper"]["id"]]["verlauf"]) + 1 and "Später" in f["verlauf"][-1]["was"] and pg.locator("#kl-aktionen").count() == 1, "Später: offen, Verlaufseintrag", f["verlauf"][-1])
    kl_aktion(pg, "links", ["Wird verworfen"])
    D = kl_daten(pg)
    pruef(D["kl"][F["kemper"]["id"]]["status"] == "erledigt" and D["a"]["ka4"] == vor["a"]["ka4"] and len(D["a"]) == len(vor["a"]), "Nur vorhanden behalten: Bestand unverändert", D["a"]["ka4"])
    # --- Fall 5: Anlage „neue Anlagennummer?“ – Zusammenführen mit ANr rechts
    pg.goto(URL + "/#/vorgaenge/klaerung/" + F["kuhn"]["id"]); pg.wait_for_timeout(500)
    zl("anlage.anr").locator('input[value="rechts"]').check(); pg.wait_for_timeout(400)
    kl_aktion(pg, "zusammen", ["Anlagennummer", "8199"])
    D = kl_daten(pg)
    pruef(D["a"]["ka9"]["anr"] == "8199" and len([a for a in D["a"].values() if a.get("objekt") == "ko9"]) == 1, "Zusammenführen Anlage: Anlagennummer übernommen, keine zweite Anlage", D["a"]["ka9"])
    # --- Mögliche Doppel suchen (Bestand)
    pg.goto(URL + "/#/vorgaenge/klaerung"); pg.wait_for_timeout(500)
    pg.locator('[data-a="klDoppel"]').click(); pg.wait_for_timeout(600)
    pruef(pg.locator("#kl-meldung").count() == 1, "Meldung der Doppelsuche", pg.locator("#haupt").inner_text()[:300])
    fk, f7, f8 = kl_fall(pg, ["kk5", "kk6"]), kl_fall(pg, ["ka7", "ka7b"]), kl_fall(pg, ["ka8", "ka8b"])
    pruef(fk and fk.get("bestand") and fk["art"] == "kunde", "„Mögliche Doppel suchen“ findet die zwei ähnlichen Bestandskunden", fk)
    pruef(f7 and f8 and f7["art"] == "anlage", "Anlagen-Doppel innerhalb eines Kunden gefunden", [f7, f8])
    pg.locator('[data-a="klDoppel"]').click(); pg.wait_for_timeout(500)
    pruef(len([f for f in kl_daten(pg)["kl"].values() if f.get("bestand")]) == len([f for f in kl_daten(pg)["kl"].values() if f.get("bestand")]) and kl_fall(pg, ["kk5", "kk6"])["id"] == fk["id"] and "keine neuen" in pg.locator("#kl-meldung").inner_text(), "zweite Suche: keine neuen Fälle")
    pg.goto(URL + "/#/vorgaenge/klaerung/" + fk["id"]); pg.wait_for_timeout(500)
    pruef([x.strip() for x in pg.locator("#kl-felder thead th").all_inner_texts()] == ["Feld", "Links (vorhanden)", "Rechts (vorhanden)", "Übernehmen"], "zwei vorhandene: links/rechts")
    L, R = fk["kandidaten"]
    kl_aktion(pg, "zusammen", ["Wird übertragen\n1 Objekt", "Wird ausgeblendet"])
    D = kl_daten(pg)
    pruef(D["k"][R].get("zusammengefuehrt", {}).get("in") == L and not any(okd(o) == R for o in D["o"].values()) and D["k"][R]["nr"] in D["k"][L].get("nrs", []), "Bestandskunden zusammengeführt: Objekte übergegangen, Nr. übernommen, Quelle markiert", [D["k"][L], D["k"][R]])
    pruef(R in D["k"] and not pg.evaluate("async ([r]) => (await import('/js/fach.js')).kundeSichtbar(r)", [R]), "zusammengeführter Kunde erhalten, aber ausgeblendet")
    pg.goto(URL + "/#/kunde/" + R); pg.wait_for_timeout(400)
    pruef(pg.locator("#kd-zusammengefuehrt a").count() == 1, "Kundenseite des zusammengeführten Kunden verweist auf das Ziel")
    # Anlagen mit Historie auf beiden Seiten: Zusammenführen gesperrt
    pg.goto(URL + "/#/vorgaenge/klaerung/" + f7["id"]); pg.wait_for_timeout(1200)
    b = pg.locator('#kl-aktionen [data-a="klAktion"][data-k="zusammen"]')
    pruef(b.is_disabled() and "Historie" in pg.locator("#kl-sperre").inner_text() and "Termin" in pg.locator("#kl-sperre").inner_text() and "Mangel" in pg.locator("#kl-sperre").inner_text(), "Historie auf beiden Seiten: Zusammenführen ausgegraut mit Erklärung", pg.locator("#kl-sperre").inner_text() if pg.locator("#kl-sperre").count() else None)
    # nur eine Seite mit Historie: Ziel ist die Anlage mit Historie
    pg.goto(URL + "/#/vorgaenge/klaerung/" + f8["id"]); pg.wait_for_timeout(1200)
    pruef(pg.locator('#kl-aktionen [data-a="klAktion"][data-k="zusammen"]').is_enabled() and pg.locator("#kl-zielfest").count() == 1, "eine Seite mit Historie: Zusammenführen möglich, Ziel festgelegt")
    kl_aktion(pg, "zusammen", ["ehemalig"])
    D = kl_daten(pg)
    pruef(D["a"]["ka8b"].get("zusammengefuehrt", {}).get("in") == "ka8" and D["a"]["ka8b"].get("ehemalig") and D["a"]["ka8"].get("hersteller") == "Esser", "historienlose Anlage in die mit Historie zusammengeführt", [D["a"]["ka8"], D["a"]["ka8b"]])
    # Fix-Runde 1: zusammengeführte Anlage nicht mehr wählbar (Suchfenster, Übersicht „Ehemalige Anlagen“), ihre Seite verweist auf das Ziel
    pg.goto(URL + "/#/"); pg.wait_for_timeout(500)
    pg.evaluate("() => { import('/js/suchwahl.js').then(m => { window.__sw = m.waehle('anlage'); }); }"); pg.wait_for_timeout(500)
    pg.locator("#sw-suche").fill("Kaiser Textil"); pg.wait_for_timeout(300)
    pruef(pg.locator(".sw-treffer").count() == 1, "Suchfenster: zusammengeführte Anlage nicht wählbar", pg.locator(".sw-treffer").all_inner_texts())
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    pg.locator('select[data-c="ueFilter"]').select_option("ehemalig"); pg.wait_for_timeout(400)
    pruef(pg.locator('tr[data-anlage="ka8b"]').count() == 0, "Übersicht „Ehemalige Anlagen“ ohne zusammengeführte Anlage")
    pg.locator('select[data-c="ueFilter"]').select_option(""); pg.wait_for_timeout(300)
    pg.goto(URL + "/#/anlage/ka8b"); pg.wait_for_timeout(500)
    pruef(pg.locator('#an-zusammengefuehrt a[href="#/anlage/ka8"]').count() == 1, "Seite der zusammengeführten Anlage verweist auf das Ziel")
    pruef(pg.evaluate("async ([l]) => (await import('/js/fach.js')).kundeFinden('8106')?.id === l", [L]) and pg.evaluate("async () => (await import('/js/fach.js')).kundeFinden('', 'Kroeger Elektro') === null"),
          "Kunde zum Laufzettel: zusammengeführter Kunde nie getroffen (Nr. führt zum Ziel)")
    # Einstellungen › Import-Begriffe verlinkt die Klärungsliste (alte Adresse …/uebernahme führt dorthin)
    pg.goto(URL + "/#/einstellungen/uebernahme"); pg.wait_for_timeout(600)
    pruef(pg.locator('#ub-klaerung a[href="#/vorgaenge/klaerung"]').count() == 1 and pg.locator("#ein-abschnitte a.aktiv").inner_text().strip() == "Import", "Einstellungen › Import-Begriffe verlinkt die Klärungsliste")
    # Fallansicht eines zweiten Kunden-Falls (zwei vorhandene) und eines Anlagen-Falls: Layout
    pg.goto(URL + "/#/vorgaenge/klaerung/" + f7["id"]); pg.wait_for_timeout(1200)
    kl_layout(pg, "fall_anlage", "kl-feld")
    pg.close()


# ---------------------------------------------------------------- Abschnitt testlisten (Task 10)
TL_ORDNER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ergebnisse", "testlisten")
TL_BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def tl_warte_ruhe(pg):
    """Hintergrund-Abgleich und Neuzeichnen abwarten (bekannte Harness-Race: #ki-datei wird sonst vor set_input_files ersetzt)."""
    for _ in range(100):
        if pg.evaluate("async () => { const s = (await import('/js/speicher.js')).S; return !s.laeuft && s.offen === 0; }"): break
        pg.wait_for_timeout(100)
    pg.wait_for_timeout(400)


def tl_kanon(b, ohne):
    """Kanonische Form eines Bestands ohne IDs: Kunden, Objekte, Anlagen (Kunde, Objekt, ANr, Typ, Vertrag, …), Kündigungen, offene Klärungsfälle.
    ohne = IDs, die nicht zum Testbestand gehören (vorher vorhanden)."""
    K = {x["id"]: x for x in b["k"] if x["id"] not in ohne}; O = {x["id"]: x for x in b["o"] if x["id"] not in ohne}
    A = [x for x in b["a"] if x["id"] not in ohne and not x.get("zusammengefuehrt")]
    def kunde(i):
        n = 0
        while i in K and K[i].get("zusammengefuehrt") and n < 10: i = K[i]["zusammengefuehrt"]["in"]; n += 1
        return K[i]["name"] if i in K else "?" + str(i)
    ks = sorted((x["name"], str(x.get("nr") or ""), ",".join(sorted(map(str, x.get("nrs") or []))), x.get("strasse") or "", x.get("plz") or "", x.get("ort") or "") for x in K.values() if not x.get("zusammengefuehrt"))
    os_ = sorted((kunde(okd(x)), x["name"], x.get("strasse") or "", x.get("plz") or "", x.get("ort") or "") for x in O.values())
    an = sorted((kunde(okd(O[x["objekt"]])) if x.get("objekt") in O else "?", O.get(x.get("objekt"), {}).get("name", "?"), str(x.get("anr") or ""), x["typ"], x.get("vertrag") or "",
                 bool(x.get("ehemalig")), bool(x.get("gekuendigt")), x.get("techniker") or "", str(x.get("intervall"))) for x in A)
    kl = sorted((x.get("art") or "", x.get("grund") or "", x.get("status") or "") for x in b["kl"] if x["id"] not in ohne and x.get("status") != "erledigt")
    return {"kunden": ks, "objekte": os_, "anlagen": an, "kuendigungen": len([x for x in A if x.get("gekuendigt")]), "klaerung": kl}


def a_testlisten(ctx, st):
    """Alle 12 Testlisten (Schema Wartungsplan_test.xlsx, 18 Spalten mit doppeltem „Typ“) nacheinander über die Oberfläche in einen mit dem Grundbestand
    gefüllten Bestand importieren (Politik des Simulators „spaeter“: Klärungsfälle bleiben offen, Rückfragen „später“ bzw. „ohne Anlagennummer“, keine Kündigung
    bestätigt, „vollständig“ nach Liste) und den Endbestand mit dem des Simulators (gleicher Seed) vergleichen."""
    import subprocess, urllib.request
    dateien = [os.path.join(TL_ORDNER, "%02d Wartungsplan Test.xlsx" % i) for i in range(1, 13)]
    grund = os.path.join(TL_ORDNER, "00 Grundbestand Servicebuch-Export.json")
    fehlt = [os.path.basename(f) for f in dateien + [grund] if not os.path.exists(f)]
    pruef(not fehlt, "Testlisten vorhanden (12 Listen + Grundbestand) – erzeugen mit: python3 tests/testlisten_erzeugen.py", fehlt)
    if fehlt: return
    # Erwartung aus einem echten Simulatorlauf (gleicher Seed, Politik „spaeter“)
    ex = os.path.join(TMP, "testlisten-export.json")
    r = subprocess.run(["node", os.path.join(TL_BASIS, "tests", "testlisten_export.mjs"), ex], capture_output=True, text=True, cwd=TL_BASIS)
    pruef(r.returncode == 0, "Simulatorlauf für die Erwartung", r.stderr[-400:])
    E = json.load(open(ex, encoding="utf-8"))
    import openpyxl
    for i, f in enumerate(dateien):   # Dateien = Generatorlisten (Kopfzeile, Blattname, Zeilen)
        ws = openpyxl.load_workbook(f).active
        rows = [[("" if c is None else str(c)) for c in z] for z in ws.iter_rows(values_only=True)]
        pruef(ws.title == "Wartungsplan" and rows[0] == E["kopf"] and len(rows[0]) == 18 and rows[0][7] == "Typ" and rows[0][17] == "Typ" and rows[1:] == [(z + [""] * 18)[:18] for z in E["listen"][i]["zeilen"]],
              "Datei %02d: Blatt „Wartungsplan“, 18 Spalten (zwei „Typ“), Zeilen wie im Generator" % (i + 1), [ws.title, rows[0], len(rows)])
    pg = seite(ctx, "testlisten"); pg.set_viewport_size({"width": 1440, "height": 950})
    pg.goto(URL); pg.wait_for_timeout(1500)
    def api(pfad, daten=None, token=None):
        rq = urllib.request.Request(URL + "/api/" + pfad, data=json.dumps(daten).encode() if daten is not None else None, method="POST" if daten is not None else "GET")
        rq.add_header("Content-Type", "application/json")
        if token: rq.add_header("Authorization", "Bearer " + token)
        with urllib.request.urlopen(rq) as x: return json.loads(x.read())
    T = api("anmelden", {"login": "anna", "passwort": "geheim123"})["token"]
    for n, u in enumerate(E["benutzer"]):
        try: api("benutzer", {"login": "tl%d" % n, "name": u["name"], "rolle": "Techniker", "passwort": "start1234", "kuerzel": u["kuerzel"]}, T)
        except Exception as e: print("  (Benutzer %s: %s)" % (u["name"], e))
    vorher = {x["id"] for art in ("k", "o", "a", "kl") for x in json.loads(bestand(pg))[art]}
    # Grundbestand wie für den Anwender: Export-Datei über „Datenübernahme › Export eines anderen Servers“ (Server-Schnittstelle)
    rb = api("import/servicebuch", json.load(open(grund, encoding="utf-8")), T)
    pruef(rb["bericht"]["anzahl"].get("kunde", 0) > 0, "Grundbestand übernommen", rb["bericht"]["anzahl"])
    pg.reload(); pg.wait_for_timeout(1500)
    for _ in range(100):
        if pg.evaluate("async () => (await import('/js/speicher.js')).liste('anlage').length") >= rb["bericht"]["anzahl"].get("anlage", 0) and pg.evaluate("async () => (await import('/js/fach.js')).techniker().length >= 5"): break
        pg.wait_for_timeout(200)
    erg = []
    for i, f in enumerate(dateien):
        L = E["listen"][i]; name = os.path.basename(f)
        pg.goto(URL + "/#/x"); pg.goto(URL + "/#/kundenimport"); expect(pg.locator("h1", has_text="Kundenliste importieren")).to_be_visible()
        gewaehlt = False
        for versuch in range(4):
            tl_warte_ruhe(pg)
            pg.locator("#ki-datei").set_input_files(f)
            try:
                expect(pg.locator(".ki-datei span", has_text="Datei: " + name)).to_be_visible(timeout=4000); gewaehlt = True; break
            except Exception: pass
        pruef(gewaehlt, "%s: Datei gewählt („Datei: …“ sichtbar)" % name)
        if not gewaehlt: break
        expect(pg.locator("table.k-imp")).to_be_visible()
        if L["vollstaendig"]: pg.locator("#ki-voll").check()
        plan = pg.evaluate("async () => { const k = (await import('/js/kundenimport.js')).kiZustand().plan; return { rf: k.rueckfragen.map(r => ({ s: r.schluessel, fall: r.fall })), kuend: k.kuendigen.map(a => a.id) }; }")
        for rf in plan["rf"]:   # Politik „spaeter“ des Simulators
            pg.evaluate("([s, v]) => { const e = [...document.querySelectorAll('select[data-c=kiRf]')].find(x => x.dataset.s === s); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }", [rf["s"], "ohne_anr" if rf["fall"] == "ergaenzen" else "spaeter"])
        z = pg.evaluate("async () => { const m = await import('/js/kundenimport.js'), s = m.kiZustand(); return { zahlen: s.zahlen, rf: s.plan.rueckfragen.length, kuend: s.plan.kuendigen.map(a => a.id), zeilen: s.plan.zeilen.length, fehler: s.plan.zeilen.filter(x => x.status === 'fehler').length }; }")
        W = L["erwartet"]; zz = z["zahlen"]
        beob = {"kundenNeu": zz["kundenNeu"], "objekteNeu": zz["objekteNeu"], "anlagenNeu": zz["anlagenNeu"], "anlagenGeaendert": zz["anlagenGeaendert"], "kundenGeaendert": zz["kundenGeaendert"], "reaktivierungen": zz["reaktivierungen"],
                "klaerungenNeu": zz["klaerungenNeu"], "rueckfragen": z["rf"], "kuendigungVorgeschlagen": len([x for x in z["kuend"] if x not in vorher]),   # Anlagen aus früheren Abschnitten (vorher) zählen nicht
                 "kuendigungLautDatei": zahl(pg, "kuendigungDatei"), "fehlerzeilen": z["fehler"]}   # Punkt 4: laut Datei vorgeschlagen (nicht angehakt, Politik „spaeter“)
        soll = {k: W[k] for k in beob}
        pruef(beob == soll, "%s: Zahlen der Vorschau = Simulator (neue Kunden/Anlagen, Klärungsfälle, Rückfragen, Kündigungsvorschläge)" % name, [beob, soll])
        erg.append({"liste": name, "erwartet": soll, "beobachtet": beob})
        pg.locator('[data-a="kiImport"]').click(); pg.locator("dialog[open] button[value=ok]").last.click()
        expect(pg.locator("#ki-ergebnis")).to_be_visible(timeout=20000)
        tl_warte_ruhe(pg)
        pruef(not [m for m in fehler if "console" in m or "pageerror" in m], "%s: übernommen ohne Konsolenfehler" % name, fehler[-2:])
    json.dump(erg, open(os.path.join(TMP, "testlisten-zahlen.json"), "w"), ensure_ascii=False, indent=1)
    nach = tl_kanon(json.loads(bestand(pg)), vorher)
    sim = tl_kanon({"k": E["endbestand"]["kunde"], "o": E["endbestand"]["objekt"], "a": E["endbestand"]["anlage"], "kl": E["endbestand"]["klaerung"]}, set())
    for teil in ("kunden", "objekte", "anlagen", "kuendigungen", "klaerung"):
        a, b = nach[teil], sim[teil]
        diff = ([x for x in a if x not in b][:3], [x for x in b if x not in a][:3]) if isinstance(a, list) else (a, b)
        pruef(a == b, "Endbestand %s: Oberfläche = Simulator (%s)" % (teil, len(a) if isinstance(a, list) else a), diff)
    print("  Endbestand: %d Kunden, %d Objekte, %d Anlagen, %d Kündigungen, %d offene Klärungsfälle" % (len(nach["kunden"]), len(nach["objekte"]), len(nach["anlagen"]), nach["kuendigungen"], len(nach["klaerung"])))
    pg.close()


ABSCHNITTE = {"kacheln": a_kacheln, "filter": a_filter, "spalten": a_spalten, "aenderungen": a_aenderungen, "rueckfragen": a_rueckfragen, "kuendigung": a_kuendigung,
              "layout": a_layout, "uebernahme": a_uebernahme, "nurklaerung": a_nurklaerung, "uebersicht": a_uebersicht, "fix1": a_fix1, "gross": a_gross, "klaerung": a_klaerung, "testlisten": a_testlisten}

if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, has_touch=True)
        pg = seite(ctx, "einrichten"); st = einrichten(pg); pg.close()
        for name, f in ABSCHNITTE.items():
            if WAHL and name not in WAHL:
                continue
            print("[%s]" % name, flush=True)
            try:
                f(ctx, st)
            except Exception as e:
                fehler.append("%s: %s" % (name, str(e).splitlines()[0][:300])); print("  FEHL", name, str(e)[:600], flush=True)
            for x in ctx.pages: x.close()
        b.close()
    print("%d ok, %d Fehler" % (gut_n[0], len(fehler)))
    for f in fehler:
        print("  -", f)
    sys.exit(1 if fehler else 0)
