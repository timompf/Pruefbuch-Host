"""Ansichten der Inbetriebnahme angleichen (Auftrag 30.12.2026): Jeder Weg in einen Vorgang zeigt denselben Aufbau – Leiste und Kopf des Auftrags,
darunter der Kopf des Schritts. Plan, Blockschaltbild und Dokument bleiben beim Abschnitt, aus dem sie kommen; offene Punkte stehen in der Leiste.
Aufruf: python3 tests/browser_ibn_ansichten.py  (Vergleich mit dem Schritt im Auftrag, damit Umbenennungen der Abschnitte nichts brechen)"""
import os, sys
from urllib.parse import quote
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from ibn_helfer import Lauf, aufbauen, browser, hol, ruhe

L = Lauf("browser_ibn_ansichten")
E = lambda i, art, f: {"id": i, "art": art, "basis": 0, "felder": f}
MG = [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur", "melder": [{"nr": 1}, {"nr": 2}]}]
IBN = {"art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-30"], "datum": "2026-12-30", "status": "laufend", "techniker": ["Ada Admin"]}
U = aufbauen(weitere=(
    E("a2", "anlage", {"objekt": "o1", "typ": "BMA", "name": "BMZ Alt", "anr": "4712", "gruppen": MG}),
    E("a3", "anlage", {"objekt": "o1", "typ": "BMA", "name": "BMZ Süd", "anr": "4713", "gruppen": MG}),
    E("au1", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-1", "titel": "Neuanlage", "datum": "2026-12-01", "status": "Beauftragt", "positionen": []}),
    E("auI", "auftrag", {"anlage": "a3", "anlagen": ["a3"], "nummer": "I-1", "intern": True, "titel": "Wartung Q4", "datum": "2026-12-10", "status": "Beauftragt", "positionen": []}),
    E("p1", "pruefung", {**IBN, "anlage": "a1", "auftrag": "au1", "eg_7": {"mg": 7, "art": "ORM", "typ": "auto", "text": "Neubau", "ring": "1", "melder": {str(n): {"nr": n, "status": "neu"} for n in (1, 2, 3)}}}),
    E("pf", "pruefung", {**IBN, "anlage": "a1", "auftrag": "au1", "datum": "2026-12-01", "tage": ["2026-12-01"], "status": "abgeschlossen", "abgeschlossen": "2026-12-01", "protokoll": "<p>fertig</p>"}),
    E("po", "pruefung", {**IBN, "anlage": "a2"}),
    E("px", "pruefung", {**IBN, "anlage": "a2", "auftrag": "fern", "status": "abgeschlossen", "protokoll": "<p>fertig</p>"}),
    E("pw", "pruefung", {"anlage": "a3", "auftrag": "auI", "art": "Wartung", "jahr": "2026", "quartal": "4", "datum": "2026-12-10", "status": "laufend", "techniker": ["Ada Admin"]}),
    E("ee", "einsatz", {"anlage": "a2", "art": "errichtung", "titel": "Errichtung", "datum": "2026-12-10", "status": "laufend", "techniker": ["Ada Admin"]}),
    E("ef", "einsatz", {"anlage": "a2", "auftrag": "fern", "art": "aufschaltung", "asZiel": "feuerwehr", "titel": "Aufschaltung", "datum": "2026-12-10", "status": "laufend", "techniker": ["Ada Admin"]}),
    E("pl1", "plan", {"anlage": "a1", "name": "Erdgeschoss", "seiten": [{"nr": 1, "b": 1200, "h": 700}], "ebenen": []}),
    E("pl2", "plan", {"anlage": "a2", "name": "Keller", "seiten": [{"nr": 1, "b": 1200, "h": 700}], "ebenen": []}),
    E("pl3", "plan", {"anlage": "a3", "name": "Süd", "seiten": [{"nr": 1, "b": 1200, "h": 700}], "ebenen": []}),
    E("d1", "dokument", {"anlage": "a1", "pruefung": "p1", "art": "frei", "titel": "Aktennotiz", "bloecke": [{"art": "text", "titel": "Text", "text": "Beispiel"}]}),
    E("df", "dokument", {"anlage": "a1", "pruefung": "pf", "art": "frei", "titel": "Notiz fertig", "bloecke": [{"art": "text", "titel": "Text", "text": "Beispiel"}]}),
    E("do", "dokument", {"anlage": "a2", "pruefung": "po", "art": "frei", "titel": "Notiz ohne Auftrag", "bloecke": [{"art": "text", "titel": "Text", "text": "Beispiel"}]}),
))
VON = lambda z: "?zurueck=" + quote(z, safe="")
# Aufbau einer Seite: Titel, Einträge der Leiste, Kopf des Schritts, markierter Abschnitt; alt = Reste der früheren Vorgangsseite
BILD = """() => { const t = s => document.querySelector(s)?.innerText.replace(/\\s+/g, ' ').trim() || '';
  return { titel: t('#haupt h1'), leiste: [...document.querySelectorAll('#au-ablauf a')].map(a => a.getAttribute('href') + '|' + a.textContent), kopf: t('.phasenkopf'),
    aktiv: document.querySelector('#au-ablauf a[aria-current=page]')?.dataset.abschnitt || '', alt: [...document.querySelectorAll('#haupt .seitenmenue')].filter(x => !x.closest('#ph-inhalt')).length,
    h1: document.querySelectorAll('#haupt h1').length, pfad: [...document.querySelectorAll('#haupt .pfad')].filter(x => x.getClientRects().length).length, hash: location.hash }; }"""
STAND = "k => document.querySelector(`#ph-abschnitte a[data-abschnitt=\"${k}\"] .stand`)?.textContent || ''"
ANZAHL = "async () => { const s = await import('./js/speicher.js'); return ['auftrag', 'pruefung', 'einsatz'].map(a => s.liste(a).length + ':' + s.liste(a).map(x => JSON.stringify(x).length).join('+')).join(); }"

try:
    with sync_playwright() as p:
        b, pg = browser(U, p, 1440)
        def geh(ziel, warten):
            pg.evaluate("z => { location.hash = z; }", ziel); pg.wait_for_selector(warten); ruhe(pg); return pg.evaluate(BILD)
        def gleich(name, schritt, ziel, warten, abschnitt):
            """ziel zeigt denselben Rahmen wie der Abschnitt des Schritts"""
            soll, ist = geh(schritt, "#ph-inhalt > *"), geh(ziel, warten)
            ab = [k for k in ("titel", "leiste", "kopf") if soll[k] != ist[k]]
            L.pruefe(soll["leiste"] and soll["kopf"] and not ab, name + ": Titel, Leiste und Kopf wie im Auftrag", {k: [soll[k], ist[k]] for k in ab} or soll)
            L.pruefe(ist["aktiv"] == abschnitt and ist["alt"] == 0 and ist["h1"] == 1 and pg.locator("#ph-inhalt").locator(warten).count() == 1, name + ": Abschnitt der Herkunft markiert, Inhalt im Schritt, keine alte Leiste", ist)
            L.pruefe(ist["hash"] == ziel, name + ": Adresse bleibt", ist["hash"])
        S1, SF, SO, SW = "#/auftrag/au1/phase-p1", "#/auftrag/au1/phase-pf", "#/auftrag/-/phase-po", "#/auftrag/auI/phase-pw"
        gleich("Plan aus der Inbetriebnahme", S1 + "/plaene", "#/plan/pl1" + VON("#/ibn/p1/plaene"), "#pl-flaeche", "plaene")
        L.pruefe(pg.locator("#haupt [data-zurueck]").get_attribute("href") == "#/ibn/p1/plaene", "„← Zurück“ führt weiter zu den Plänen der Inbetriebnahme")
        gleich("Plan aus dem Schritt", S1 + "/ueberblick", "#/plan/pl1?vorgang=p1&zurueck=" + quote(S1, safe=""), "#pl-flaeche", "ueberblick")
        gleich("Dokument aus dem Schritt", S1 + "/dokumentation", "#/dokument/d1" + VON(S1 + "/dokumentation"), "#dk-bloecke", "dokumentation")
        gleich("Dokument ohne Herkunft", S1 + "/dokumentation", "#/dokument/d1", "#dk-bloecke", "dokumentation")
        gleich("Dokument einer abgeschlossenen Inbetriebnahme", SF + "/dokumentation", "#/dokument/df", "#dk-bloecke", "dokumentation")
        gleich("Plan aus der Wartung", SW + "/melder", "#/plan/pl3" + VON("#/pruefung/pw/melder"), "#pl-flaeche", "schritte")
        # Vorgang ohne Auftrag: derselbe Aufbau mit einer Gruppe, Öffnen schreibt nichts
        vor = pg.evaluate(ANZAHL)
        i = geh(SO + "/anlage", "#au-ohne")
        L.pruefe(i["alt"] == 0 and i["h1"] == 1 and i["pfad"] == 1 and i["kopf"] and i["aktiv"] == "anlage" and pg.locator("#au-ablauf .an-gruppe").count() == 1, "ohne Auftrag: Leiste mit einer Gruppe, Kopf des Schritts, ein Titel", i)
        L.pruefe([x.split("|")[0].split("/")[-1] for x in i["leiste"][1:]] == [x.split("|")[0].split("/")[-1] for x in geh(S1, "#ph-inhalt > *")["leiste"] if "phase-p1/" in x], "ohne Auftrag: dieselben Abschnitte in derselben Reihenfolge")
        gleich("Plan, Vorgang ohne Auftrag", SO + "/plaene", "#/plan/pl2" + VON("#/ibn/po/plaene"), "#pl-flaeche", "plaene")
        gleich("Plan, Herkunft „ohne Auftrag“", SO + "/plaene", "#/plan/pl2" + VON(SO + "/plaene"), "#pl-flaeche", "plaene")
        gleich("Dokument, Vorgang ohne Auftrag", SO + "/dokumentation", "#/dokument/do", "#dk-bloecke", "dokumentation")
        for k in ("maengel", "bericht", "pruefpunkte", "pruefung", "ueberblick"):
            i = geh(SO + "/" + k, "#ph-inhalt > *"); L.pruefe(i["aktiv"] == k and i["kopf"], "ohne Auftrag: Abschnitt „%s“ öffnet" % k, i)
        i = geh("#/auftrag/-/phase-px", "#ph-inhalt iframe.protokoll"); L.pruefe(i["alt"] == 0 and "nicht geladen" in pg.inner_text("#au-ohne") and pg.locator('.phasenkopf [data-a="ibDruck"]').count() == 1, "Auftrag nicht geladen, abgeschlossen: Protokoll und Knöpfe im Kopf", i)
        L.pruefe(pg.evaluate(ANZAHL) == vor, "Öffnen schreibt nichts", [vor, pg.evaluate(ANZAHL)])
        L.pruefe(pg.locator('#haupt a[href*="/-/zeiten"], #haupt a[href*="/-/material"], #haupt a[href*="/-/aufgaben"], #ph-folge').count() == 0, "ohne Auftrag: keine Wege in einen fehlenden Auftrag")
        # Offene Punkte in der Leiste, beim Ausfüllen nachgeführt
        geh(S1 + "/pruefpunkte", "#pp-abschnitt")
        L.pruefe(pg.evaluate(STAND, "pruefung") == " · 3 offen", "Leiste: offene Melder", pg.evaluate(STAND, "pruefung"))
        offen = pg.evaluate("() => { const m = /(\\d+) von (\\d+)/.exec(document.querySelector('#pp-text').textContent); return m[2] - m[1]; }")
        L.pruefe(offen > 5 and pg.evaluate(STAND, "pruefpunkte") == " · %d offen" % offen, "Leiste: Prüfpunkte zählen wie die Auswahl oben", [offen, pg.evaluate(STAND, "pruefpunkte")])
        pg.evaluate("() => { window.LEISTE = document.querySelector('#au-ablauf'); }")
        pg.locator('#iinhalt button[data-a="ibOk"][data-e="OK"]').first.click(); pg.wait_for_function("n => document.querySelector('#ph-abschnitte a[data-abschnitt=\"pruefpunkte\"] .stand').textContent === ` · ${n} offen`", arg=offen - 1)
        L.gut("Antwort zählt sofort in der Leiste mit")
        L.pruefe(pg.evaluate("window.LEISTE === document.querySelector('#au-ablauf')"), "die Leiste wird dabei nicht neu gezeichnet")
        L.pruefe(pg.evaluate(STAND, "anlage") == "" and pg.evaluate(STAND, "maengel") == "", "Abschnitte ohne Zählung bleiben ohne Zahl")
        geh(SO, "#ph-inhalt > *"); L.pruefe(pg.evaluate(STAND, "pruefung") == "", "kein Melder im Prüfumfang: kein Haken an „Melder“", pg.evaluate(STAND, "pruefung"))
        geh(SF, "#ph-inhalt > *"); L.pruefe(pg.locator('.an-gruppe[data-gruppe="phase-pf"] .stand').count() == 0, "abgeschlossene Inbetriebnahme: keine offenen Punkte")
        for k, feld in (("ueberblick", '#ph-inhalt [data-c="ibKopf"]'), ("bericht", "#ibab select")):      # ein Feld ausfüllen
            geh(S1 + "/" + k, feld); n0 = pg.evaluate(STAND, k)
            pg.evaluate("""s => { for (const i of document.querySelectorAll(s)) { if (i.value) continue; if (i.tagName === 'SELECT') i.selectedIndex = [...i.options].findIndex(o => o.value); else i.value = i.type === 'date' ? '2026-12-30' : i.type === 'number' ? '1' : 'Beispiel';
              i.dispatchEvent(new Event('change', { bubbles: true })); } }""", feld)
            ruhe(pg); n1 = pg.evaluate(STAND, k); geh(S1 + "/plaene", "#ph-inhalt > *"); n2 = pg.evaluate(STAND, k)
            L.pruefe("offen" in n0 and n1 != n0 and n1 == n2, "Leiste: „%s“ zählt beim Ausfüllen mit" % k, [n0, n1, n2])
        # Einsätze ohne geladenen Auftrag: keine Verweise in einen fehlenden Auftrag
        geh("#/auftrag/-/phase-ee", "#ph-naechstes")
        T = pg.evaluate("[...document.querySelectorAll('#haupt a[href]')].map(a => a.getAttribute('href')).filter(h => /^#\\/auftrag\\/-\\/(?!phase-)|\\/aufgaben$/.test(h))")
        L.pruefe(not T and pg.locator("#ph-kennzahlen .kz").count() >= 3, "Einsatz ohne Auftrag: Kennzahlen führen nicht ins Leere", T)
        geh("#/auftrag/-/phase-ef/checkliste", "#ck-voraus")
        L.pruefe(pg.locator("#ck-voraus a").count() == 0 and "fehlt" not in pg.inner_text("#ck-voraus") and "nicht geladen" in pg.inner_text("#ck-voraus"), "Aufschaltung, Auftrag nicht geladen: keine falsche Aussage zur Einweisung", pg.inner_text("#ck-voraus"))
        # Prüfung der Oberfläche 30.12.2026
        geh(S1 + "/ueberblick", "#ph-inhalt h2, #ph-inhalt h3")
        N = pg.evaluate("[document.querySelector('#ph-inhalt :is(h2,h3)').textContent, document.querySelector('#au-ablauf a[aria-current=page]').firstChild.textContent]")
        L.pruefe(N[0] == N[1], "Überschrift des ersten Abschnitts heißt wie in der Leiste", N)
        pg.evaluate("document.documentElement.dataset.aufbau = 'app'"); pg.set_viewport_size({"width": 1366, "height": 900}); geh(S1 + "/plaene", "#ph-inhalt > *")
        H = pg.evaluate("(() => { const h = document.querySelector('.phasenkopf h2'); return [h.getBoundingClientRect().height, parseFloat(getComputedStyle(h).fontSize)]; })()")
        L.pruefe(H[0] < 2 * H[1], "Aufbau „Wie die App“: „Inbetriebnahme“ bricht im Kopf nicht mitten im Wort um", H)
        pg.evaluate("delete document.documentElement.dataset.aufbau")
        geh("#/dokument/d1", "#dk-bloecke textarea")
        L.pruefe(pg.evaluate("[...document.querySelectorAll('#dk-bloecke [data-f=text], #dk-bloecke [data-f=titel]')].every(x => x.getAttribute('aria-label') || x.closest('label'))"), "Dokument: Felder der Textblöcke haben einen Namen")
        # Handy: dieselbe Leiste als Schublade, auch im Plan; kein Überlauf
        pg.set_viewport_size({"width": 390, "height": 844})
        for n, z, w in (("Plan", "#/plan/pl1" + VON("#/ibn/p1/plaene"), "#pl-flaeche"), ("ohne Auftrag", SO + "/anlage", "#au-ohne")):
            geh(z, w)
            L.pruefe(pg.locator("#an-handy .an-auf").is_visible() and not pg.locator("#au-ablauf").is_visible() and pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy, %s: Leiste „Abschnitte“, kein Überlauf" % n)
            pg.click("#an-handy .an-auf"); L.pruefe(pg.locator("#ph-abschnitte a").first.is_visible(), "Handy, %s: Schublade zeigt die Abschnitte" % n); pg.keyboard.press("Escape")
        for n, z, w in (("Wartung, Prüfpunkte", SW + "/punkte", "#pinhalt summary"), ("Statistik", "#/statistik", ".sortkopf"), ("Auftrag, Fotos", "#/auftrag/au1", "#haupt summary"), ("Dokument, Vorschau", "#/dokument/d1", "#dk-bloecke")):
            geh(z, w)
            K = pg.evaluate("[...document.querySelectorAll('#haupt summary, #haupt .sortkopf')].filter(x => x.checkVisibility()).map(x => [x.textContent.trim().slice(0, 30), Math.round(x.getBoundingClientRect().height)]).filter(x => x[1] < 44)")
            L.pruefe(not K, "Handy, %s: aufklappbare Zeilen und Spaltenköpfe mindestens 44 px" % n, K)
        geh(S1 + "/plaene", "#ph-inhalt > *")
        L.pruefe("✓" not in (pg.text_content("#wechsel") or "") and "offen" not in (pg.text_content("#wechsel") or ""), "Handy: „‹ ›“ nennt nur die Namen der Abschnitte", pg.text_content("#wechsel"))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
