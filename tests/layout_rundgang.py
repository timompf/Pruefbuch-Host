"""Rundgang durch die ganze Oberfläche mit der Layoutprüfung (tests/layout_pruefer.py) bei Handy-, Tablet- und PC-Breite.
Folgt allen Verweisen „#/…“ (je Seitenart höchstens zwei Datensätze) und klickt Reiter ohne eigenen Verweis.
Aufruf: python tests/mit_server.py tests/layout_rundgang.py [--bericht datei.json] [--breiten 390,820,1366] [--max 200] [--schnell] [--ohne-dialoge]
--schnell (für tests/alle.sh): je Seitenart ein Datensatz, Handy- und PC-Breite, Dialoge nur am Handy und höchstens zwei je Seitenart.
Exit-Code 1, wenn Überlappungen, Überlauf oder abgeschnittener Text gefunden wurden."""
import os, sys, json, re, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import browser_layout as BL
from layout_pruefer import pruefe, befunde, messen, zustandswechsel, springen
from playwright.sync_api import sync_playwright

ARG = sys.argv[2:]
def opt(n, d):
    return ARG[ARG.index(n) + 1] if n in ARG else d
BERICHT = opt("--bericht", "")
SCHNELL = "--schnell" in ARG
BREITEN = [int(x) for x in opt("--breiten", "390,1366" if SCHNELL else "390,820,1366").split(",")]
JE_MUSTER = 1 if SCHNELL else 2
MAX = int(opt("--max", "200"))
START = ["#/mein", "#/kalender", "#/termine", "#/", "#/vorgaenge", "#/wiki", "#/listen", "#/statistik", "#/einstellungen", "#/kundenimport"]


def muster(h):
    """Seitenart eines Verweises: Kennungen (Ziffern/Zufallszeichen) durch * ersetzen."""
    t = h.split("?")[0].split("/")
    if t[1:2] == ["wiki"] and len(t) > 2:
        return "#/wiki/*"
    return "/".join(x if (re.fullmatch(r"[a-zäöüß\-]+", x) and len(x) < 24) else "*" for x in t)


def laden(pg, h):
    pg.goto(BL.URL + "/" + h); pg.wait_for_timeout(700)
    # 29.12.2026: Der Rundgang drückt „＋ Zeile“ u. Ä. und lässt Ungespeichertes zurück – Rückfrage mit „Verwerfen“ beantworten, sonst bliebe er auf der Seite stehen
    fr = pg.locator("dialog[open]", has_text="Nicht gespeichert")
    if fr.count():
        fr.last.locator("button[value=ok]").click(); pg.wait_for_timeout(700)
    try:
        pg.wait_for_load_state("networkidle", timeout=3000)
    except Exception:
        pass
    pg.wait_for_timeout(300)


# Auftrag „auR“ mit allen Phasenarten, Buchungen, Aufgaben, Mängeln und Terminen – für die verschachtelten Ansichten der Vorgänge (12.12.2026)
VORGAENGE_JS = r"""async () => {
  const m = await import('/js/speicher.js'); const A = 'a1', U = 'auR';
  const S = (art, id, f) => m.speichere(art, id, f);
  S('auftrag', U, { anlage: A, anlagen: [A], nummer: '2026-0815', titel: 'Erweiterung Lagerhalle Nord mit Löschsteuerung', datum: '2026-12-01', status: 'offen', besteller: 'Herr Mustermann', bestellnr: 'B-4711-22',
    positionen: [{ pid: 'p1', artikel: 'Rauchmelder optisch', anz: '10', einheit: 'Stk.' }, { pid: 'p2', artikel: 'Brandmeldekabel J-Y(St)Y 2×2×0,8 rot', anz: '250', einheit: 'm' }, { pid: 'p3', artikel: 'Koppler 4 Ein-/2 Ausgänge', anz: '2', einheit: 'Stk.' }], verlauf: [] });
  const E = (id, art, titel, datum, x = {}) => S('einsatz', id, { anlage: A, auftrag: U, art, titel, datum, status: 'offen', techniker: 'Anna Admin', ...x });
  E('eR1', 'stoerung', 'Störung Ring 2 Drahtbruch', '2026-11-20', { zeit: '4', material: '2 Melder', meldung: 'Kunde meldet Störung an der Zentrale, Ring 2 offen', arbeiten: 'Leitung geprüft, Klemme im Verteiler nachgezogen' });
  E('eR2', 'errichtung', 'Kabelverlegung Halle', '2026-12-02', { arbeiten: 'Kabel in Halle Nord verlegt, 12 Melder gesetzt.', no_n1: { id: 'n1', art: 'notiz', text: 'Hubsteiger für Mittelgang bestellen', von: 'Anna Admin', ts: '2026-12-02T08:00:00.000Z' }, no_n2: { id: 'n2', art: 'bemerkung', text: 'Zugang nur mit Sicherheitsschuhen', von: 'Anna Admin', ts: '2026-12-02T09:00:00.000Z' } });
  E('eR3', 'errichtung', 'Melder setzen', '2026-12-05');
  E('eR4', 'instandsetzung', 'Tausch Netzteil', '2026-12-06');
  E('eR5', 'abnahme', 'Abnahme durch den Sachverständigen', '2026-12-10');
  E('eR6', 'sv', 'Wiederkehrende Prüfung', '2026-12-11');
  E('eR7', 'uebergabe', 'Übergabe an den Betreiber', '2026-12-12');
  E('eR8', 'unterweisung', 'Unterweisung Betreiberpersonal', '2026-12-13');
  S('pruefung', 'pR1', { anlage: A, auftrag: U, art: 'Inbetriebnahme', jahr: 2026, tage: ['2026-12-07'], datum: '2026-12-07', status: 'laufend', techniker: ['Anna Admin'] });
  S('pruefung', 'pR2', { anlage: A, auftrag: U, art: 'Wartung', jahr: '2026', quartal: '4', datum: '2026-12-09', status: 'laufend', techniker: ['Anna Admin'] });
  S('pruefung', 'pR3', { anlage: A, auftrag: U, art: 'Meldertausch', jahr: 2026, tage: ['2026-12-08'], datum: '2026-12-08', status: 'laufend', techniker: ['Anna Admin'] });
  const B = (id, f) => S('buchung', id, { auftrag: U, anlage: A, nachweis: 'offen', von: 'Anna Admin', ...f });
  B('bR1', { vorgang: 'eR2', typ: 'stunde', datum: '2026-12-02', techniker: 'Anna Admin', std: 7.5, fahrzeit: 1, km: 42 });
  B('bR2', { vorgang: 'eR2', typ: 'stunde', datum: '2026-12-03', techniker: 'Bernd Beispiel', std: 8 });
  B('bR3', { vorgang: 'eR3', typ: 'stunde', datum: '2026-12-05', techniker: 'Anna Admin', std: 2, nachweis: 'nachgewiesen' });
  B('bR4', { vorgang: 'eR2', typ: 'lieferung', datum: '2026-12-02', pid: 'p2', menge: 120, lieferschein: 'LS-1001' });
  B('bR5', { vorgang: 'eR2', typ: 'lieferung', datum: '2026-12-02', pid: 'p1', menge: 6 });
  B('bR6', { vorgang: 'eR2', typ: 'lieferung', datum: '2026-12-03', text: 'Kabelschellen', menge: 200 });
  B('bR7', { vorgang: 'eR2', typ: 'rueck', datum: '2026-12-04', pid: 'p2', menge: 15 });
  const G = (id, f) => S('aufgabe', id, { auftrag: U, anlage: A, text: '', frist: '', benoetigt: '', material: [], termin: '', erledigt: false, ...f });
  G('gR1', { vorgang: 'eR2', titel: 'Brandschott Durchführung Achse C verschließen', text: 'Mit Brandschutzmörtel, Kennzeichnungsschild anbringen', frist: '2026-12-01', benoetigt: 'Brandschutzmörtel, Schild' });
  G('gR2', { vorgang: 'eR2', titel: 'Melderbeschriftung drucken', frist: '2099-01-10', material: [{ pos: 'p1', menge: 4 }] });
  G('gR3', { vorgang: 'eR2', titel: 'Kabelliste aktualisieren', erledigt: true, erledigtAm: '2026-12-03', erledigtVon: 'Anna Admin' });
  G('gR4', { vorgang: 'eR8', titel: 'Feuerwehrlaufkarten übergeben' });
  S('mangel', 'mR1', { anlage: A, vorgang: 'eR2', text: 'Melder 3/4 ohne Sockelbeschriftung', art: 'Defekt', status: 'offen', datum: '2026-12-02', von: 'Anna Admin' });
  S('mangel', 'mR2', { anlage: A, vorgang: 'eR5', text: 'Feuerwehrschlüsseldepot: Heizung ohne Funktion', art: 'Defekt', status: 'offen', datum: '2026-12-10', von: 'Anna Admin' });
  S('termin', 'tR1', { anlage: A, auftrag: U, vorgang: 'eR8', art: 'Unterweisung', datum: '2099-01-15', zeit: '09:00', techniker: 'Anna Admin' });
  S('termin', 'tR2', { anlage: A, auftrag: U, vorgang: 'eR3', art: 'Montage', datum: '2026-12-05', zeit: '08:00', techniker: 'Anna Admin' });
  S('termin', 'tR3', { anlage: A, auftrag: U, vorgang: 'eR5', art: 'Abnahme', datum: '2099-01-20', zeit: '10:00', techniker: 'Anna Admin', notiz: 'Sachverständiger kommt mit zwei Personen' });
  // Vorgänge ohne Auftrag (eigene Seiten)
  S('einsatz', 'eS1', { anlage: A, art: 'stoerung', titel: 'Störung ohne Auftrag', datum: '2026-12-03', status: 'offen', techniker: 'Anna Admin' });
  S('einsatz', 'eS2', { anlage: A, art: 'unterweisung', titel: 'Unterweisung ohne Auftrag', datum: '2026-12-04', status: 'offen', techniker: 'Anna Admin' });
  S('auftrag', 'auI', { intern: true, nummer: 'I-1', titel: 'Lager aufräumen', datum: '2026-12-01', status: 'offen', positionen: [], verlauf: [] });
  await m.abgleich?.(); return 1; }"""
VORGANG_SEITEN = ["#/auftrag/auR", "#/auftrag/auR/zeiten", "#/auftrag/auR/material", "#/auftrag/auR/aufgaben", "#/auftrag/auR/bericht", "#/auftrag/auR/phase-eR2/bericht", "#/auftrag/auR/phase-pR1/pruefung", "#/auftrag/auR/phase-pR2/schritte", "#/auftrag/auR/phase-pR3/anlage",
                  "#/auftrag/auR/phase-eR8/checkliste", "#/auftrag/auR/phase-eR5/bericht", "#/einsatz/eS1", "#/einsatz/eS2", "#/auftrag/auI", "#/vorgaenge/klaerung/kllayout"]


def mehr_daten(pg):
    """Zusätzlich: Plan mit Bild und Marker, Inbetriebnahme, Blockschaltbild – damit Plan-Editor, IBN-Reiter und Dokumenteditor geprüft werden."""
    aid = pg.evaluate("async () => { const m = await import('/js/speicher.js'); return (m.liste('anlage').find(a => (a.gruppen || []).length) || m.liste('anlage')[0]).id; }")
    pg.goto(BL.URL + "/#/anlage/%s/plaene" % aid); pg.wait_for_timeout(800)
    seiten = []
    try:
        pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", "Erdgeschoss mit langem Namen"); pg.set_input_files("dialog[open] #pl-datei", os.path.join(BL.BSP, "plan_bild.png"))
        pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_selector("[data-plan]"); pg.click("[data-plan]"); pg.wait_for_selector("#pl-svg"); pg.wait_for_timeout(800)
        seiten.append(pg.evaluate("location.hash"))
    except Exception as e:
        print("Plan:", e)
    try:
        pg.evaluate("async aid => { const m = await import('/js/ibn.js'); m.ibnStarten(aid); }", aid); pg.wait_for_selector("dialog[open]")
        pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(1500); seiten.append(pg.evaluate("location.hash"))
    except Exception as e:
        print("IBN:", e)
    try:
        pg.goto(BL.URL + "/#/anlage/%s/dokumente" % aid); pg.wait_for_timeout(800)
        for art in ("zentrale", "ringe"):   # seit der Liste vom 12.12.2026 zwei Dokumente statt eines (vorher data-art="anlage")
            pg.goto(BL.URL + "/#/anlage/%s/dokumente" % aid); pg.wait_for_timeout(800)
            b = pg.locator('#dk-bsb [data-art="%s"]:not([disabled])' % art)
            if b.count():
                b.first.click(); pg.wait_for_timeout(600)
                if pg.locator("dialog[open]").count(): pg.locator("dialog[open] button[value=ok]").last.click()
                pg.wait_for_timeout(1500)
                if pg.evaluate("location.hash").startswith("#/dokument/"): seiten.append(pg.evaluate("location.hash"))
    except Exception as e:
        print("Blockschaltbild:", e)
    try:
        pg.evaluate(VORGAENGE_JS); pg.wait_for_timeout(1500); seiten = VORGANG_SEITEN + seiten
    except Exception as e:
        print("Vorgänge:", e)
    print("zusätzlich:", seiten, flush=True)
    return seiten


def dialoge(pg, w, erg):
    """Knöpfe „＋ …“ und „Neu …“ der Ansicht öffnen (höchstens vier, schnell zwei), Dialog prüfen, mit Escape schließen."""
    n = 0
    for i in range(pg.locator("button[data-a]:visible").count()):
        if n >= (2 if SCHNELL else 4):
            break
        k = pg.locator("button[data-a]:visible").nth(i)
        try:
            t = k.inner_text(timeout=500).strip()
        except Exception:
            continue
        if not (t.startswith("＋") or t.startswith("+") or t.lower().startswith("neu")):
            continue
        try:
            k.click(timeout=1500); pg.wait_for_timeout(400)
        except Exception:
            continue
        if pg.locator("dialog[open]").count():
            e = messen(pg); e.update(seite=pg.evaluate("location.hash"), breite=w, reiter="Dialog " + t[:30]); erg.append(e); n += 1
            for _ in range(3):
                if not pg.locator("dialog[open]").count():
                    break
                pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    return sum(befunde(e) for e in erg[-n:]) if n else 0


def gezielt(pg, extra):
    """Gleichmäßigkeit, die keine Überlappung ist (Layoutprüfung 12.12.2026) → Liste der Fehler."""
    F = []
    def p(bed, text, zeig=None):
        print(("  ok    " if bed else "  FEHLER ") + text + ("" if bed or zeig is None else " → %r" % (zeig,)), flush=True)
        if not bed:
            F.append(text)
    pg.set_viewport_size({"width": 1366, "height": 1000})
    laden(pg, "#/einstellungen")
    tops = pg.eval_on_selector_all("#pwf input", "L => L.map(x => Math.round(x.getBoundingClientRect().top))")
    p(len(set(tops)) == 1, "Formularraster: Eingabefelder einer Zeile auf gleicher Höhe, auch bei zweizeiliger Beschriftung", tops)
    aid = pg.evaluate("async () => { const m = await import('/js/speicher.js'); return (m.liste('anlage').find(a => (a.gruppen || []).length) || m.liste('anlage')[0]).id; }")
    laden(pg, "#/anlage/%s/uebersicht" % aid)
    r = pg.evaluate("(() => { const k = document.querySelector('#an-kennzahlen'), L = [...k.children]; return [Math.round(L.at(-1).getBoundingClientRect().right), Math.round(k.getBoundingClientRect().right)]; })()")
    p(abs(r[0] - r[1]) <= 2, "Kacheln füllen die Zeile (keine leere Spalte rechts)", r)
    w = pg.evaluate("(() => [...document.querySelectorAll('.daten dd, .sk-dl dd, .st-felder dd')].filter(d => d.offsetParent && d.textContent.trim() && !/\\s/.test(d.textContent.trim())).filter(d => { const r = document.createRange(); r.selectNodeContents(d); return new Set([...r.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top))).size > 1; }).map(d => d.textContent.trim()))()")
    p(not w, "Angaben (dt/dd): ein einzelnes Wort wird nicht mitten im Wort umbrochen", w)
    pg.set_viewport_size({"width": 390, "height": 844})
    laden(pg, "#/anlage/%s/dokumente" % aid)
    t = pg.evaluate("(() => { const tr = document.querySelector('table.liste.karten tbody tr'); if (!tr) return null; const g = tr.querySelector('td[data-l=\"Größe\"]'), h = tr.querySelector('td[data-l=\"Hochgeladen\"]'); return g && h ? [Math.round(g.getBoundingClientRect().top), Math.round(h.getBoundingClientRect().top)] : null; })()")
    p(t is None or t[0] == t[1], "Dokumentkarte am Handy: Angaben einer Zeile beginnen oben gleich", t)
    hs = pg.eval_on_selector_all("#haupt .b.klein:visible, #haupt .b.mini:visible", "L => L.map(b => Math.round(b.getBoundingClientRect().height))")
    p(hs and min(hs) >= 31, "Kleine Knöpfe am Handy mindestens 32 px hoch (gut antippbar)", hs[:12])
    laden(pg, "#/wiki/bma-fristen")
    d = pg.evaluate("(() => { const n = document.querySelector('.wikinav'); return [getComputedStyle(n).flexDirection, n.scrollWidth <= n.clientWidth + 1, !!document.querySelector('.wikibaum:not([open])')]; })()")
    p(d == ["column", True, True], "Wiki am Handy: Navigation untereinander, Kategorien beim Lesen eines Artikels eingeklappt", d)
    tb = pg.evaluate("(() => { const t = document.querySelector('.wikitext table'); return t ? [t.scrollWidth, t.clientWidth] : null; })()")
    p(tb is None or tb[0] <= tb[1] + 1, "Wiki-Tabelle am Handy ohne Querscrollen (Text bricht um)", tb)
    # Vorgänge, Auftrag und Phasen (12.12.2026, zweite Prüfung)
    laden(pg, "#/auftrag/auR/phase-eR2/maengel")   # 16.12.2026 (1.0b): Zeiten gehören dem Auftrag; seit 20.12.2026 Leiste links, am Handy als Schublade
    v = pg.evaluate("(() => { const h = document.querySelector('#an-handy'), n = document.querySelector('#au-ablauf'); return [h.querySelector('b').textContent, h.checkVisibility() && !n.checkVisibility({ visibilityProperty: true }), document.documentElement.scrollWidth <= innerWidth, new Set([...document.querySelectorAll('#ph-abschnitte a[data-abschnitt]')].map(x => x.dataset.abschnitt)).size]; })()")
    p(v == ["Mängel", True, True, 4], "Phase am Handy: Zeile mit ☰ nennt den Abschnitt, Leiste als Schublade zu, nichts läuft über, alle 4 Abschnitte erreichbar (Notizen seit 29.12.2026 beim Auftrag)", v)
    laden(pg, "#/auftrag/auR/phase-eR2/bericht")
    v = pg.evaluate("(() => { const s = q => [...document.querySelectorAll(q)].filter(x => x.checkVisibility()).length; const ab = document.querySelector('#ph-inhalt [data-a=esAbschluss]'), weg = document.querySelector('.phasenkopf .mehr-liste [data-a=esWeg]'); return [s('#ph-inhalt .vorgangstitel'), s('#ph-inhalt .esauftrag'), s('#esfolge li'), s('#esfolge [data-a=esFolge]') > 0, ab.getBoundingClientRect().top > document.querySelector('.sigs').getBoundingClientRect().top, !!weg && !weg.checkVisibility()]; })()")
    p(v == [0, 0, 0, True, True, True], "Bericht in der Phase: Titel und Auftrag nicht doppelt, andere Phasen nur in den Reitern; „Abschließen“ hinter den Unterschriften, „Löschen“ unter „⋯“", v)
    laden(pg, "#/auftrag/auR/uebersicht")
    v = pg.evaluate("(() => [document.querySelectorAll('#au-verknuepft').length, document.querySelectorAll('#haupt [data-a=auVorgang]').length, document.querySelectorAll('#au-phasen tbody tr').length, [...document.querySelectorAll('#au-phasen tbody td.leerwert')].filter(x => x.checkVisibility()).length, Math.min(...[...document.querySelectorAll('#au-phasen tbody tr')].map(r => [...r.cells].filter(x => x.checkVisibility()).length))])()")
    p(v[:2] == [0, 1] and v[2] == 14 and v[3] == 0 and v[4] >= 2, "Auftrag Übersicht: eine Liste aller Schritte statt zusätzlich „Verknüpft“, kompakte Karten am Handy", v)
    laden(pg, "#/auftrag/auR/phase-pR2/maengel")
    v = pg.evaluate("(() => [[...document.querySelectorAll('#ph-inhalt .seitenmenue, #ph-inhalt .melder-matrix, #ph-inhalt .knopfreihe')].filter(x => x.checkVisibility() && !x.children.length && !x.textContent.trim()).length, [...document.querySelectorAll('table.k-abstell tbody tr')].map(r => { const o = r.querySelector('td[data-l=Ort]').getBoundingClientRect(), a = r.querySelector('td:first-child').getBoundingClientRect(), f = r.querySelector('td[data-l=Festgestellt]').getBoundingClientRect(); return o.top < a.top && Math.abs(a.top - f.top) < 2; }).every(Boolean)])()")
    p(v == [0, True], "Wartung › Mängel: kein leerer Kasten, Karten mit Ort als Titel und „Abgestellt“ neben „Festgestellt“", v)
    laden(pg, "#/vorgaenge/klaerung/kllayout")
    v = pg.evaluate("(() => [...document.querySelectorAll('table.karten.kl-feld tr.diff > td.kl-feldname')].map(x => getComputedStyle(x).boxShadow))()")
    p(len(v) > 0 and all(x == "none" for x in v), "Klärungsfall als Karte: kein Strich durch den Feldnamen", v)
    laden(pg, "#/vorgaenge/auftraege")
    v = pg.evaluate("(() => [...document.querySelectorAll('table.k-auftrag tbody tr')].map(r => r.getBoundingClientRect().height <= 200 && r.querySelector('.za-mehr summary').offsetHeight >= 44 ? 1 : 0))()")
    p(len(v) > 0 and all(x == 1 for x in v), "Auftragskarten: auch mit sehr langen Namen höchstens 200 px hoch, „⋯“ in Daumengröße", v)
    laden(pg, "#/auftrag/auR/phase-eR8/checkliste")
    v = pg.evaluate("(() => [...document.querySelectorAll('#ph-inhalt .marke')].filter(m => m.checkVisibility() && m.getBoundingClientRect().height > 30).map(m => m.textContent))()")
    p(not v, "Checkliste: Marken (z. B. „P-TAB“) brechen nicht buchstabenweise um", v[:4])
    laden(pg, "#/auftrag/auR/phase-eR2/aufgaben"); pg.click('#haupt [data-a="agNeu"]'); pg.wait_for_selector("dialog[open] footer .b")
    v = pg.evaluate("(() => [...document.querySelectorAll('dialog[open] footer .b')].map(b => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), q = b.getBoundingClientRect(); return Math.round(Math.abs((t.left + t.right) / 2 - (q.left + q.right) / 2)); }))()")
    p(all(x <= 2 for x in v), "Dialog: Beschriftung der Fußknöpfe mittig", v); pg.keyboard.press("Escape")
    laden(pg, "#/statistik")
    z = pg.evaluate("(() => { const L = [...document.querySelectorAll('.zahlkacheln > .kachel')]; return new Set(L.map(x => Math.round(x.getBoundingClientRect().top))).size; })()")
    p(z <= 3, "Statistik am Handy: Kennzahlen mehrspaltig", z)
    return F


def zustaende(pg, extra):
    """Feste Raster (Liste 13.12.2026, F2): Bedienelemente springen nicht, wenn sich der Zustand ändert (Auswahl, Zoom, Schalter, Aufklappen, Filter) → Liste der Fehler."""
    F = []
    def p(funde, text):
        print(("  ok    " if not funde else "  FEHLER ") + text + ("" if not funde else " → %r" % (funde[:4],)), flush=True)
        if funde:
            F.append(text)
    aid = pg.evaluate("async () => { const m = await import('/js/speicher.js'); return (m.liste('anlage').find(a => (a.gruppen || []).length) || m.liste('anlage')[0]).id; }")
    plan = next((x for x in extra if x.startswith("#/plan/")), None); doks = [x for x in extra if x.startswith("#/dokument/")]
    # Lastenheft 16.12.2026 (1.0): Anlagentechnik ist nur über einen Vorgang änderbar – für die Bedienprüfungen gibt der Administrator sie frei
    pg.evaluate("async aid => { const m = await import('/js/anlage.js'); m.ohneVorgangFreigeben(aid); }", aid)
    # Anlass für „kein Springen“ in Ringliste und Dokumenteditor: laufende IBN mit einem langen Ring, Dokument mit langer Tabelle
    kz = pg.evaluate("""async aid => { const m = await import('/js/speicher.js'), T = Array.from({ length: 40 }, (_, i) => ({ zentrale: '1', ring: '1', adresse: String(i + 1), rolle: 'melder', typ: 'ORM', ort: 'Raum ' + (i + 1), pos: i + 1, topologieSicher: true }));
      const pid = m.speichere('pruefung', null, { anlage: aid, art: 'Inbetriebnahme', jahr: 2026, tage: ['2026-12-16'], datum: '2026-12-16', techniker: ['Ada Admin'], status: 'laufend', begonnen: '2026-12-16T08:00:00', ibk: {}, tn_1_1: T });
      const did = m.speichere('dokument', null, { anlage: aid, art: 'frei', titel: 'Rundgang Tabelle', kopf: {}, bloecke: [{ art: 'tabelle', kopf: ['A', 'B', 'C'], zeilen: Array.from({ length: 40 }, (_, i) => [String(i + 1), 'x', 'y']) }], zeit: '2026-12-16T08:00:00', von: 'Ada Admin' });
      return { pid, did }; }""", aid)
    for w in (1366, 390):
        pg.set_viewport_size({"width": w, "height": 1000 if w > 600 else 844}); n = " @%d" % w
        laden(pg, "#/anlage/%s/technik/gruppen" % aid)
        if pg.locator('input[data-c="mgWahl"]').count():
            p(zustandswechsel(pg, "#mg-auswahl .mgl-zeile, #haupt .titelzeile", lambda: pg.locator('input[data-c="mgWahl"]').first.click()), "Meldegruppen: Auswahl einer Gruppe verschiebt keine Schaltfläche der Auswahlleiste und der Titelzeile" + n)
            p(zustandswechsel(pg, "#mg-auswahl .mgl-zeile, #mx-filter", lambda: (pg.fill("#mx-text", "1"), pg.wait_for_timeout(200))), "Meldegruppen: Filtern verschiebt nichts in Auswahl- und Filterleiste" + n)
        if plan:
            laden(pg, plan); pg.wait_for_selector("#pl-ansicht"); Z = "#pl-ansicht, #pl-filter, #pl-zeigen, #pl-ebenen, #pl-vor"
            p(zustandswechsel(pg, Z, lambda: pg.locator('[data-a="plZoom"][data-d="1"]:not([disabled]), [data-a="plZoom"][data-d="-1"]:not([disabled])').first.click()), "Planleiste: Zoom verschiebt keine Schaltfläche" + n)
            p(zustandswechsel(pg, Z, lambda: pg.click("#pl-z-notiz")), "Planleiste: Beschriftungsschalter verschiebt nichts" + n)
            p(zustandswechsel(pg, Z, lambda: pg.click("#pl-ungeprueft")), "Planleiste: Filter „nur ungeprüfte“ verschiebt nichts" + n)
            if pg.locator("#pl-vmelder summary:visible").count():
                p(zustandswechsel(pg, "#pl-ansicht, #pl-filter, #pl-zeigen, #pl-ebenen, #pl-vor > :not(details)", lambda: pg.click("#pl-vmelder summary")), "Planleiste: Auf- und Zuklappen der Voreinstellungen verschiebt nichts darüber" + n)
            if pg.locator('#pl-geraete tbody input[data-c="plGWahl"]').count():
                p(zustandswechsel(pg, "#pl-geraete .pg-leiste", lambda: pg.locator('#pl-geraete tbody input[data-c="plGWahl"]').first.click()), "Geräteliste am Plan: Auswahl verschiebt keine Schaltfläche der Leiste" + n)
        for dok in doks:
            laden(pg, dok)
            if pg.locator(".bsbzoom").count():
                p(zustandswechsel(pg, ".bsbzoom, #bsb-editor .titelzeile", lambda: pg.locator('[data-a="bsbZoom"][data-d="1"]:not([disabled]), [data-a="bsbZoom"][data-d="-1"]:not([disabled])').first.click()), "Blockschaltbild: Zoom verschiebt keine Schaltfläche" + n)
            if pg.locator(".bsb-tnliste > summary").count():
                p(zustandswechsel(pg, ".bsbzoom, #bsb-editor .titelzeile", lambda: pg.locator(".bsb-tnliste > summary").first.click()), "Blockschaltbild: Aufklappen der Teilnehmerliste verschiebt nichts darüber" + n)
        # P1.12 (Liste 13.12.2026, P1.7): weitere Ansichten. Fehlt der Anlass in den Beispieldaten, wird das gemeldet und gilt als Fehler.
        def da(sel, text):
            if pg.locator(sel).count():
                return True
            p(["Anlass fehlt: " + sel], text + " – übersprungen" + n); return False
        def zu():
            pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        laden(pg, "#/anlage/%s/technik/steuer" % aid)
        if da('#tinhalt [data-a="steuerBearb"]', "Steuergruppen"):
            pg.locator('#tinhalt [data-a="steuerBearb"]').first.click(); pg.wait_for_selector("dialog[open]")
            p(zustandswechsel(pg, "#tinhalt .titelzeile, .unterreiter", zu), "Steuergruppen: Schließen des Bearbeiten-Dialogs verschiebt keine Schaltfläche" + n)
        laden(pg, "#/anlage/%s/technik/netz" % aid)
        if da('#tinhalt [data-a="netzBearb"]', "Netzteile"):
            pg.locator('#tinhalt [data-a="netzBearb"]').first.click(); pg.wait_for_selector("dialog[open]")
            p(zustandswechsel(pg, "#tinhalt .titelzeile, .unterreiter, #tinhalt .sl-bearb", zu), "Netzteile: Zeile bearbeiten und schließen verschiebt keine Schaltfläche" + n)
        ibn = next((x for x in extra if x.startswith("#/ibn/")), None)
        if ibn:
            laden(pg, "#/ibn/%s/kopf" % ibn.split("/")[2])
            if da('#haupt a[data-abschnitt="anlage"]', "IBN › Anlage"):
                # Reiter kann (breitere Schrift auf GitHub Actions) in „Mehr ▾“ liegen: dann vorher öffnen (wie ibn_helfer.reiter)
                pg.locator('#haupt a[data-abschnitt="anlage"]').first.evaluate("e => { const m = e.closest('details.mehr:not([open])'); if (m) m.open = true; }")
                p(zustandswechsel(pg, "#haupt .titelzeile, #haupt .seitenmenue, #haupt .pfad", lambda: pg.locator('#haupt a[data-abschnitt="anlage"]').first.click()), "IBN: Wechsel auf den Reiter „Anlage“ verschiebt keine Schaltfläche in Titelzeile und Seitenleiste" + n)
        laden(pg, "#/mein")
        if da('#haupt select[data-c="meStand"]', "Mein Bereich"):
            p(zustandswechsel(pg, "#haupt .werkzeug, #haupt .titelzeile", lambda: pg.select_option('#haupt select[data-c="meStand"]', "alle")), "Mein Bereich: Filter „Stand“ verschiebt keine Schaltfläche der Werkzeugzeile" + n)
        laden(pg, "#/kalender")
        if da('#haupt [data-a="kaMonat"][data-s="1"]', "Kalender"):
            p(zustandswechsel(pg, "#haupt .titelzeile, #haupt .werkzeug", lambda: pg.click('#haupt [data-a="kaMonat"][data-s="1"]')), "Kalender: Monat vor verschiebt keine Schaltfläche" + n)
            p(zustandswechsel(pg, "#haupt .titelzeile, #haupt .werkzeug", lambda: pg.click('#haupt [data-a="kaMonat"][data-s="-1"]')), "Kalender: Monat zurück verschiebt keine Schaltfläche" + n)
        laden(pg, "#/wiki")
        if da('#haupt [data-a="wkKat"][data-k]:not([data-k=""])', "Wiki"):
            # am Handy sind die Kategorien seit 1.24.0 eingeklappt: vorher aufklappen, wie ein Benutzer es täte
            if pg.locator("#haupt .wikibaum:not([open]) > summary").count():
                pg.click("#haupt .wikibaum > summary"); pg.wait_for_timeout(200)
            p(zustandswechsel(pg, "#haupt .titelzeile, #haupt .wikinav", lambda: pg.locator('#haupt [data-a="wkKat"]:not([data-k=""])').first.click()), "Wiki: Kategorie wählen verschiebt keine Schaltfläche in Titelzeile und Navigation" + n)
        laden(pg, "#/einstellungen/techniker")
        if da('#haupt input[data-pe]', "Einstellungen › Techniker"):
            p(zustandswechsel(pg, "#haupt .titelzeile, #haupt .knopfreihe, #haupt .werkzeug", lambda: pg.locator('#haupt input[data-pe]').first.click()), "Einstellungen › Benutzer › Techniker: Auswahl verschiebt keine Schaltfläche der Leiste" + n)
        for dok in doks:
            laden(pg, dok)
            if pg.locator('[data-a="bsbTnSchieb"][data-d="1"]:not([disabled])').count():
                p(zustandswechsel(pg, ".bsbzoom, #bsb-editor .titelzeile", lambda: pg.locator('[data-a="bsbTnSchieb"][data-d="1"]:not([disabled])').first.click()), "Ringliste: ▼ verschiebt keine Schaltfläche darüber" + n)
                p(zustandswechsel(pg, ".bsbzoom, #bsb-editor .titelzeile", lambda: pg.locator('[data-a="bsbTnSchieb"][data-d="-1"]:not([disabled])').first.click()), "Ringliste: ▲ verschiebt keine Schaltfläche darüber" + n)
                break
        # Lastenheft 16.12.2026 (1.1): kein Springen – nach unten rollen, Aktion auslösen, Rollposition ± 2 px gleich, offene Abschnitte bleiben offen
        unten = lambda sel: pg.locator(sel).last.evaluate("e => { scrollTo(0, Math.max(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.6)); }")
        laden(pg, "#/ibn/%s/anlage" % kz["pid"])
        if pg.locator('#ia-reiter [data-r="ringe"]').count():
            pg.click('#ia-reiter [data-r="ringe"]'); pg.wait_for_timeout(500)
        if da('#ringliste details [data-a="rlVerschiebe"]', "Ringliste (kein Springen)"):
            def vor_ring():
                pg.locator("#ringliste details").first.evaluate("d => { d.open = true; }"); pg.wait_for_timeout(400); unten('#ringliste tbody tr:nth-child(21)')
            # Klick per Skript: Playwright würde das Element vorher selbst in den Blick rollen; gemessen wird, wo Zeile 21 am Bildschirm steht
            p(springen(pg, vor_ring, lambda: pg.locator('#ringliste [data-a="rlVerschiebe"][data-d="1"][data-i="20"]').evaluate("e => e.click()"), anker="#ringliste tbody tr:nth-child(21)"), "kein Springen: Ringliste ↓ (Lage am Bildschirm, offener Ring)" + n)
        laden(pg, "#/anlage/%s/technik/steuer" % aid)
        if da('#tinhalt [data-a="steuerBearb"]', "Steuergruppen (kein Springen)"):
            def steuer_aendern():
                pg.locator('#tinhalt [data-a="steuerBearb"]').last.click(); pg.wait_for_selector("dialog[open]")
                f = pg.locator("dialog[open] input[type=text], dialog[open] textarea").first; f.fill((f.input_value() or "") + " ."); pg.locator("dialog[open] button[value=ok]").last.click()
            p(springen(pg, lambda: unten('#tinhalt [data-a="steuerBearb"]'), steuer_aendern), "kein Springen: Steuergruppe bearbeiten und speichern" + n)
        laden(pg, "#/vorgaenge/klaerung/kllayout")
        if da('#haupt input[data-c="klWahl"]:not([checked]):not([disabled])', "Klärungsliste (kein Springen)"):
            p(springen(pg, lambda: unten('#haupt input[data-c="klWahl"]:not([checked]):not([disabled])'), lambda: pg.locator('#haupt input[data-c="klWahl"]:not([checked]):not([disabled])').last.click()), "kein Springen: Klärungsfall – Wahl je Feld" + n)
        laden(pg, "#/dokument/%s" % kz["did"])
        if da('#haupt [data-c="dkZelle"]', "Dokumenteditor (kein Springen)"):
            def zelle_aendern():
                pg.locator('#haupt [data-c="dkZelle"]').nth(90).evaluate("z => { z.value = (z.value || '') + '1'; z.dispatchEvent(new Event('change', { bubbles: true })); }")
            p(springen(pg, lambda: pg.locator('#haupt [data-c="dkZelle"]').nth(90).evaluate("e => scrollTo(0, Math.max(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.6))"), zelle_aendern), "kein Springen: Dokumenteditor – Zelle ändern" + n)
        laden(pg, "#/vorgaenge/auftraege")
        if pg.locator("#haupt input[type=search]:visible").count():
            p(zustandswechsel(pg, "#haupt .titelzeile, #haupt .werkzeug", lambda: (pg.locator("#haupt input[type=search]:visible").first.fill("zzz"), pg.wait_for_timeout(300))), "Auftragsliste: Filtern verschiebt keine Schaltfläche in Titel- und Werkzeugzeile" + n)
    return F


def main():
    erg, gesamt = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1366, "height": 900}, has_touch=True)
        pg = BL.seite(ctx, "einrichten"); ids = BL.einrichten(pg); extra = mehr_daten(pg); pg.close()
        START.extend(extra)
        pg = BL.seite(ctx, "rundgang")
        if "--nur-zustand" in ARG:   # nur die Prüfung „Zustandswechsel“ (schnell)
            laden(pg, "#/"); F = zustaende(pg, START); b.close(); print("\nZustandswechsel: %d Befunde" % len(F)); sys.exit(1 if F else 0)
        # Seiten sammeln (PC-Breite)
        offen, gesehen, je_muster, seiten = list(START), set(), {}, []
        while offen and len(seiten) < MAX:
            h = offen.pop(0)
            if h in gesehen:
                continue
            gesehen.add(h); m = muster(h)
            if je_muster.get(m, 0) >= JE_MUSTER:
                continue
            je_muster[m] = je_muster.get(m, 0) + 1
            laden(pg, h); seiten.append(h)
            for x in pg.eval_on_selector_all('a[href^="#/"]', "L => L.map(a => a.getAttribute('href'))"):
                if x not in gesehen and "abmelden" not in x:
                    offen.append(x)
        print("%d Seiten" % len(seiten), flush=True)
        for w in BREITEN:
            pg.set_viewport_size({"width": w, "height": 844 if w < 600 else 1000})
            dlg_muster = set()
            for h in seiten:
                laden(pg, h)
                e = messen(pg); e.update(seite=h, breite=w, reiter=""); erg.append(e); gesamt += befunde(e)
                # eingeklappte Bereiche (details) aufklappen und noch einmal prüfen
                if pg.evaluate("(() => { const D = [...document.querySelectorAll('#haupt details:not(.mehr):not([open])')].filter(d => d.checkVisibility()); D.forEach(d => { d.open = true; }); return D.length; })()"):
                    pg.wait_for_timeout(250); e = messen(pg); e.update(seite=h, breite=w, reiter="aufgeklappt"); erg.append(e); gesamt += befunde(e)
                # Reiter ohne Verweis (Knöpfe data-reiter; Verweise besucht der Rundgang ohnehin)
                RS = '[data-reiter]:not(a[href^="#/"]):visible'
                n = pg.locator(RS).count()
                for i in range(min(n, 4 if SCHNELL else 12)):
                    r = pg.locator(RS).nth(i)
                    try:
                        name = r.get_attribute("data-reiter"); r.click(timeout=2000); pg.wait_for_timeout(400)
                    except Exception:
                        continue
                    e = messen(pg); e.update(seite=pg.evaluate("location.hash"), breite=w, reiter=name); erg.append(e); gesamt += befunde(e)
                    if pg.locator("dialog[open]").count():
                        pg.keyboard.press("Escape")
                if muster(h) not in dlg_muster and "--ohne-dialoge" not in ARG and not (SCHNELL and w != BREITEN[0]):
                    dlg_muster.add(muster(h)); laden(pg, h); gesamt += dialoge(pg, w, erg)
            print("Breite %d fertig" % w, flush=True)
        print("[gezielt]", flush=True)
        gz = gezielt(pg, START)
        print("[Zustandswechsel]", flush=True)
        gz += zustaende(pg, START)
        gesamt += len(gz)
        b.close()
    if BERICHT:
        json.dump(erg, open(BERICHT, "w"), ensure_ascii=False, indent=1)
    for e in erg:
        if befunde(e):
            print("\n== %s %s @%d" % (e["seite"], e["reiter"], e["breite"]))
            for k in ("ueber", "abgeschnitten", "raus", "abst", "doppelt", "zeilen"):
                for x in e[k][:12]:
                    print("  %-6s %s" % (k[:6], x))
            if e["breit"]:
                print("  BREITE %d" % e["breit"])
    kl = sorted({x.split(" „")[0] for e in erg for x in e["klein"]})
    if kl:
        print("\nSchrift unter 11 px (nur Hinweis):", "; ".join(kl[:15]))
    for x in gz:
        print("  GEZIELT " + x)
    print("\n%d Ansichten, %d Befunde" % (len(erg), gesamt))
    sys.exit(1 if gesamt else 0)


if __name__ == "__main__":
    main()
