"""Wartung und übrige Vorgänge angleichen (Auftrag 30.12.2026, Entwurf 2026-12-30-wartung-ansichten-design.md): Prüfschritte oben wählen statt in einer dritten Spalte,
offene Punkte in der Auftragsleiste, dieselbe Reihenfolge der Abschnitte, „‹ ›“ am Handy durch alle Schritte.
Aufruf: python3 tests/browser_wartung_ansichten.py"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from ibn_helfer import Lauf, aufbauen, browser, ruhe

L = Lauf("browser_wartung_ansichten")
E = lambda i, art, f: {"id": i, "art": art, "basis": 0, "felder": f}
AN = {"objekt": "o1", "typ": "BMA", "soll": [True] * 4, "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur", "melder": [{"nr": n} for n in range(1, 5)]}],
      "netz": [{"id": "n1", "ort": "Zentrale", "ah": "24", "anz": "2"}], "steuer": [{"id": "s1", "gruppe": "1", "text": "Aufzug"}], "bereiche": [{"id": "b1", "name": "Halle"}]}
W = {"datum": "2026-12-10", "tage": ["2026-12-10"], "techniker": ["Ada Admin"], "jahr": 2026, "quartal": 4, "status": "laufend"}
AU = lambda i, a, **f: E(i, "auftrag", {"anlage": a, "anlagen": [a], "nummer": i.upper(), "titel": "Service", "datum": "2026-12-01", "status": "Beauftragt", "positionen": [], **f})
U = aufbauen(weitere=(
    *(E("b%d" % n, "anlage", {**AN, "name": "BMZ %d" % n, "anr": "480%d" % n}) for n in range(1, 7)),
    AU("aw", "b1"), E("bm", "anlage", {**AN, "typ": "EMA", "name": "EMZ", "anr": "4900"}), AU("am", "bm"), E("pm", "pruefung", {**W, "anlage": "bm", "auftrag": "am", "art": "Wartung"}), AU("ai", "b2", intern=True), AU("ae", "b3"),
    E("pw", "pruefung", {**W, "anlage": "b1", "auftrag": "aw", "art": "Wartung"}),
    E("pi", "pruefung", {**W, "anlage": "b2", "auftrag": "ai", "art": "Inspektion", "quartal": 1}),
    E("po", "pruefung", {**W, "anlage": "b4", "art": "Wartung"}),
    E("pf", "pruefung", {**W, "anlage": "b1", "auftrag": "aw", "art": "Wartung", "quartal": 3, "datum": "2026-09-10", "status": "abgeschlossen", "protokoll": "<p>fertig</p>"}),
    E("pc", "pruefung", {**W, "anlage": "b5", "auftrag": "ae", "art": "Anlagenänderung"}),
    E("pn", "pruefung", {**W, "anlage": "b6", "auftrag": "ae", "art": "Inbetriebnahme"}),
    *(E("e" + k[:2], "einsatz", {"anlage": "b3", "auftrag": "ae", "art": k, "datum": "2026-12-28", "status": "laufend", "techniker": ["Ada Admin"], **f})
      for k, f in (("aufschaltung", {"asZiel": "feuerwehr"}), ("uebergabe", {}), ("stoerung", {}))),
))
STAND = "k => document.querySelector(`#ph-abschnitte a[data-abschnitt=\"${k}\"] .stand`)?.textContent || ''"
OFFEN = "() => [...document.querySelectorAll('#pp-abschnitt option')].reduce((s, o) => s + +(/ (\\d+) offen/.exec(o.textContent)?.[1] || 0), 0)"
SPALTEN = "() => [...document.querySelectorAll('#ph-inhalt .seitenmenue, #ph-inhalt nav')].filter(x => x.checkVisibility()).length"
S1 = "#/auftrag/aw/phase-pw/"

try:
    with sync_playwright() as p:
        b, pg = browser(U, p, 1440)
        def geh(z, w="#ph-inhalt > *"):
            pg.evaluate("z => { location.hash = z; }", z); pg.wait_for_selector(w); ruhe(pg)
        geh(S1 + "schritte", "#pinhalt h2")
        L.pruefe(pg.evaluate(SPALTEN) == 0 and pg.locator("#pp-abschnitt").count() == 1, "Wartung: Prüfschritte oben wählen, keine dritte Spalte")
        N = [re.sub(r"( · \d+ offen| ✓)$", "", x) for x in pg.locator("#pp-abschnitt option").all_text_contents()]
        L.pruefe(N == ["1/6 Kopfdaten", "2/6 Prüfpunkte", "3/6 Melderprüfung", "4/6 Netzteile und Akkus", "5/6 Steuergruppen", "6/6 Bauliche Änderungen"], "alle Prüfschritte in der Auswahl", N)
        x = pg.evaluate("[document.querySelector('#pinhalt').getBoundingClientRect().left, document.querySelector('.phasenkopf').getBoundingClientRect().left]")
        L.pruefe(abs(x[0] - x[1]) < 2, "Inhalt beginnt am Kopf des Schritts, volle Breite", x)
        o = pg.evaluate(OFFEN)
        L.pruefe(o > 40 and pg.evaluate(STAND, "schritte") == " · %d offen" % o, "Leiste: Prüfschritte zählen wie die Auswahl", [o, pg.evaluate(STAND, "schritte")])
        L.pruefe(pg.evaluate(STAND, "abschluss") == " · 1 offen" and pg.evaluate(STAND, "maengel") == "", "Leiste: Abschluss wartet auf den Anlagenzustand", pg.evaluate(STAND, "abschluss"))
        # Wechseln und Zählen ohne Neuzeichnen
        pg.select_option("#pp-abschnitt", "punkte"); pg.wait_for_selector("#pinhalt [data-c=prPunkt]"); ruhe(pg)
        L.pruefe(pg.evaluate("location.hash").endswith("/phase-pw/punkte"), "Auswahl öffnet den Prüfschritt", pg.evaluate("location.hash"))
        pg.evaluate("() => { window.FELD = document.querySelector('#pinhalt [data-c=prPunkt]'); window.LEISTE = document.querySelector('#au-ablauf'); }")
        pg.locator("#pinhalt [data-c=prPunkt]").first.select_option("Geprüft"); pg.wait_for_function("t => document.querySelector('#ph-abschnitte a[data-abschnitt=schritte] .stand').textContent === t", arg=" · %d offen" % (o - 1))
        L.pruefe(pg.evaluate(OFFEN) == o - 1 and re.match(r"1 von \d+ erledigt", pg.inner_text("#pp-text")) and pg.evaluate("document.querySelector('.pp-stand progress').value") == 1, "Antwort zählt in Leiste, Auswahl und Fortschritt", pg.inner_text("#pp-text"))
        L.pruefe(pg.evaluate("window.FELD.isConnected && window.LEISTE.isConnected"), "dabei wird nichts neu gezeichnet")
        geh(S1 + "kopf", "#kopff"); pg.fill('#kopff [data-k="gruppen"]', "keine"); pg.locator('#kopff [data-k="gruppen"]').blur()
        pg.wait_for_function("t => document.querySelector('#ph-abschnitte a[data-abschnitt=schritte] .stand').textContent === t", arg=" · %d offen" % (o - 2)); L.gut("Kopfdaten zählen beim Ausfüllen mit")
        geh(S1 + "melder", "#pinhalt .melder-matrix"); L.pruefe(pg.evaluate(SPALTEN) == 0 and pg.locator("#pinhalt .mz[data-a=prMelder]").count() == 4, "Melderprüfung: Matrix mit der ganzen Breite")
        pg.locator("#pinhalt .mz[data-a=prMelder]").first.click(); pg.wait_for_function("t => document.querySelector('#ph-abschnitte a[data-abschnitt=schritte] .stand').textContent === t", arg=" · %d offen" % (o - 3)); L.gut("Melder zählen mit")
        for k in ("maengel", "abschluss", "dokumente"):
            geh(S1 + k); L.pruefe(pg.locator("#pp-abschnitt").count() == 0 and pg.evaluate(SPALTEN) == 0, "Abschnitt „%s“: keine Wahl oben, keine Spalte" % k)
        geh(S1 + "abschluss", "#absf"); pg.select_option('#absf [data-k="zustand"]', index=1); ruhe(pg); L.pruefe(pg.evaluate(STAND, "abschluss") == " ✓", "Abschluss: Zustand gewählt, nichts mehr offen", pg.evaluate(STAND, "abschluss"))
        geh("#/pruefung/pw/netz", "#pp-abschnitt"); L.pruefe(pg.evaluate("document.querySelector('#pp-abschnitt').value") == "netz" and pg.evaluate("location.hash") == S1 + "netz", "alte Adresse öffnet den Prüfschritt", pg.evaluate("location.hash"))
        geh("#/auftrag/aw/phase-pf", "#ph-inhalt iframe.protokoll"); L.pruefe(pg.locator('.an-gruppe[data-gruppe="phase-pf"] .stand').count() == 0, "abgeschlossene Wartung: keine offenen Punkte")
        geh("#/auftrag/ai/phase-pi/melder", "#pp-abschnitt"); t = pg.locator("#pp-abschnitt option:checked").text_content()
        L.pruefe(t.endswith("Melderprüfung") and pg.evaluate(STAND, "schritte") == " · %d offen" % pg.evaluate(OFFEN), "Inspektion im 1. Quartal: Melder sind noch keine Pflicht und zählen nicht", t)
        geh("#/auftrag/-/phase-po", "#pp-abschnitt"); L.pruefe(pg.evaluate(STAND, "schritte") == " · %d offen" % pg.evaluate(OFFEN) and pg.evaluate(SPALTEN) == 0, "Wartung ohne Auftrag: derselbe Aufbau")
        # Zahlen auf der Seite laufen mit, ohne Neuzeichnen
        geh(S1 + "punkte", "#pinhalt details.block"); Z = "document.querySelector('#pinhalt details.block:last-of-type > summary .mut').textContent"; v = pg.evaluate(Z)
        pg.locator("#pinhalt details.block").last.locator("select[data-c=prPunkt]").last.select_option("Geprüft"); n = pg.evaluate(Z)
        L.pruefe(int(n.split("/")[0]) == int(v.split("/")[0]) + 1, "Prüfpunkte: Zähler in der Überschrift des Blocks zählt mit", [v, n])
        geh("#/auftrag/am/phase-pm/abschluss", "#absf"); pg.select_option('#absf [data-k="zustand"]', index=1); ruhe(pg); f = pg.locator("#zu-ema-hinw, [data-zusatz=abschluss] input, [data-zusatz=abschluss] textarea").first
        f.fill("keine"); f.blur(); ruhe(pg); L.pruefe(pg.evaluate(STAND, "abschluss") == " ✓" and "Abschluss:" not in pg.inner_text("#noch-offen"), "Abschluss: Liste „Noch offen“ und Leiste stimmen nach einem Zusatzfeld überein", [pg.evaluate(STAND, "abschluss"), pg.inner_text("#noch-offen")])
        # Tastatur: nach dem Wechsel bleibt der Fokus auf der Wahl; mit der Maus gewählt, beginnt er am Inhalt
        geh(S1 + "kopf", "#pp-abschnitt"); pg.focus("#pp-abschnitt"); pg.keyboard.press("2"); pg.wait_for_function("() => location.hash.endsWith('/punkte')"); ruhe(pg)
        L.pruefe(pg.evaluate("document.activeElement?.id") == "pp-abschnitt", "Tastatur: Fokus bleibt nach dem Wechsel auf der Wahl", pg.evaluate("document.activeElement?.outerHTML.slice(0, 80)"))
        # Übrige Vorgänge
        geh("#/auftrag/ae/phase-eau/checkliste", "#ph-checkliste"); n = pg.locator("#ph-checkliste input[type=checkbox]:not(:checked)").count()
        L.pruefe(n > 5 and pg.evaluate(STAND, "checkliste") == " · %d offen" % n, "Aufschaltung: offene Punkte der Checkliste in der Leiste", [n, pg.evaluate(STAND, "checkliste")])
        geh("#/auftrag/ae/phase-eue/checkliste", "#ph-checkliste"); L.pruefe(pg.evaluate(STAND, "checkliste") == "", "Übergabe: vorangehakte Punkte zählen nicht als offen")
        for v, soll in (("pc", ["Angaben", "Anlage", "Abschluss"]), ("eue", ["Checkliste", "Mängel", "Bericht"]), ("est", ["Bericht", "Mängel"])):
            geh("#/auftrag/ae/phase-" + v, '.an-gruppe[data-gruppe="phase-%s"].hier' % v); H = pg.evaluate("[...document.querySelectorAll('#ph-abschnitte a:not(.neben)')].map(a => a.dataset.abschnitt)")
            M = pg.evaluate("[...document.querySelectorAll('#ph-abschnitte a.neben')].map(a => a.dataset.abschnitt)")
            L.pruefe(len(H) == len(soll) and M == ["dokumente"], "Vorgang %s: Arbeit oben, Dokumente unter dem Strich" % v, [H, M])
        # Handy: „‹ ›“ geht Schritt für Schritt
        pg.set_viewport_size({"width": 390, "height": 844})
        geh(S1 + "kopf", "#pp-abschnitt"); B = pg.evaluate("[document.documentElement.scrollWidth, document.querySelector('#pp-abschnitt').getBoundingClientRect().height]")
        L.pruefe(B[0] <= 390 and B[1] >= 44, "Handy: Wahl passt und ist 44 px hoch", B)
        geh(S1 + "netz", "#pp-abschnitt"); L.pruefe(pg.locator(".pp-hier").is_visible() and pg.inner_text(".pp-stand").startswith("Hier 1 offen"), "Handy: offene Punkte des Schritts stehen auch bei langem Namen lesbar unter der Wahl", pg.inner_text(".pp-stand"))
        geh(S1 + "bau", "#pp-abschnitt"); pg.evaluate("document.documentElement.style.fontSize = '130%'"); pg.evaluate("dispatchEvent(new Event('resize'))"); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth") <= 390, "Handy, große Schrift: „Bauliche Änderungen“ passt in die Breite", pg.evaluate("document.documentElement.scrollWidth"))
        geh("#/auftrag/ae/phase-pn/anlage", "#ph-inhalt .unterreiter"); pg.evaluate("dispatchEvent(new Event('resize'))"); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth") <= 390, "Handy, große Schrift: „Anlage“ der Inbetriebnahme passt in die Breite", pg.evaluate("document.documentElement.scrollWidth"))
        pg.evaluate("document.documentElement.style.fontSize = ''; dispatchEvent(new Event('resize'))"); geh(S1 + "kopf", "#pp-abschnitt")
        weg = []
        for _ in range(6):
            pg.evaluate("document.activeElement.blur()"); pg.wait_for_selector("#wechsel:not([hidden]) .wz-vor:not([hidden])"); weg.append(pg.inner_text("#wechsel .wz-vor")); h = pg.evaluate("location.hash")
            pg.click("#wechsel .wz-vor"); pg.wait_for_function("h => location.hash !== h", arg=h); ruhe(pg); pg.wait_for_timeout(150)
        L.pruefe(weg == ["Prüfpunkte ›", "Melderprüfung ›", "Netzteile und Akkus ›", "Steuergruppen ›", "Bauliche Änderungen ›", "Mängel ›"], "Handy: „›“ geht durch alle Prüfschritte, danach zu den Mängeln", weg)
        zur = pg.inner_text("#wechsel .wz-zurueck"); pg.click("#wechsel .wz-zurueck"); pg.wait_for_selector("#pp-abschnitt"); ruhe(pg)
        L.pruefe(zur == "‹ Bauliche Änderungen" and pg.evaluate("location.hash") == S1 + "bau", "Handy: „‹“ von den Mängeln zurück in den letzten Prüfschritt", [zur, pg.evaluate("location.hash")])
        geh("#/auftrag/ae/phase-pn/pruefpunkte", "#pp-abschnitt"); pg.wait_for_timeout(200); z = pg.locator("#pp-abschnitt option").nth(1).text_content()
        L.pruefe(pg.inner_text("#wechsel .wz-vor").removesuffix(" ›") in z, "Handy, Inbetriebnahme: „›“ geht zum nächsten Abschnitt der Prüfpunkte", [pg.inner_text("#wechsel .wz-vor"), z])
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
