"""Browsertest – Befunde der Oberfläche (30.12.2026): ein Stand, ein Wort, eine Farbe in allen Listen; nichts ragt bei 320 px über den Rand; aktive Seite im
Hauptmenü gekennzeichnet; „Hilfe“ rechts neben der Überschrift; Haken unter „Als Nächstes“; Feiertage beim Antippen; fehlerhafte Pflichtfelder.
Aufruf: python tests/browser_befunde.py"""
import sys, os, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, warte

L = Lauf("Befunde der Oberfläche")
E = lambda i, art, f: {"id": i, "art": art, "basis": 0, "felder": f}
LANG = "Hauptverwaltung Musterstadt Sachverständigenabnahme"
U = aufbauen(weitere=(
    E("au9", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "2026-0815-Nord", "titel": "Erweiterung", "datum": "2026-12-01", "status": "offen", "frist": "2099-12-01", "techniker": "Annemarie Musterfrau-Beispiel",
                         "vo_1": {"datum": "2026-12-02", "von": "08:00", "bis": "", "techniker": "Ada Admin", "vorgang": "eL"}, "vo_2": {"datum": "2026-12-02", "von": "08:00", "bis": "09:00", "techniker": "Ada Admin", "vorgang": "eP"}}),
    E("eG", "einsatz", {"anlage": "a1", "auftrag": "au9", "art": "instandsetzung", "titel": "Geplant", "datum": "2026-12-05", "status": "offen", "techniker": "Annemarie Musterfrau-Beispiel"}),
    E("eL", "einsatz", {"anlage": "a1", "auftrag": "au9", "art": "instandsetzung", "titel": "Laufend", "datum": "2026-12-04", "status": "offen", "techniker": "Ada Admin"}),
    E("eP", "einsatz", {"anlage": "a1", "auftrag": "au9", "art": "instandsetzung", "titel": "Pausiert", "datum": "2026-12-03", "status": "offen"}),
    E("eF", "einsatz", {"anlage": "a1", "auftrag": "au9", "art": "instandsetzung", "titel": "Erledigt", "datum": "2026-12-02", "status": "abgeschlossen", "protokoll": "<p>x</p>"}),
    E("eS", "einsatz", {"anlage": "a1", "auftrag": "au9", "art": "abnahme", "titel": LANG, "datum": "2026-12-02", "status": "offen"}),
    E("pI", "pruefung", {"anlage": "a1", "auftrag": "au9", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-06"], "datum": "2026-12-06", "status": "laufend", "techniker": ["Ada Admin"]}),
    E("eE", "einsatz", {"anlage": "a1", "auftrag": "au9", "art": "errichtung", "titel": "Kabel", "datum": "2026-12-05", "status": "offen"}),
    *[E("eX%d" % i, "einsatz", {"anlage": "a1", "auftrag": "au9", "art": "stoerung", "titel": "Störung %d" % i, "datum": "2026-12-09", "status": "offen"}) for i in range(8)],      # lange Kette für die Auftragsliste
    E("ag1", "aufgabe", {"auftrag": "au9", "vorgang": "eE", "anlage": "a1", "titel": "Melder bestellen", "erledigt": False}),
    E("pl1", "plan", {"anlage": "a1", "name": "EG", "seiten": [{"w": 800, "h": 600}], "ebenen": [{"id": "m", "name": "Melder", "art": "melder", "farbe": "#c00"}, {"id": "p", "name": "Messpunkte", "art": "messung", "farbe": "#00c"}]}),
))
MARKEN = {"Geplant": ("geplant", "grau"), "Laufend": ("läuft", "blau"), "Pausiert": ("pausiert", "gelb"), "Erledigt": ("fertig", "gruen")}
def marken(pg, wo):
    for t, (wort, farbe) in MARKEN.items():
        m = pg.locator("table.k-einsatz tr", has_text=t).locator(".marke").first
        L.pruefe(m.inner_text() == wort and farbe in m.get_attribute("class"), "%s: „%s“ heißt „%s“ (%s)" % (wo, t, wort, farbe), [m.inner_text(), m.get_attribute("class")])
# „Hilfe“ steht rechts neben der Überschrift: gleiche Zeile, höchstens 40 px Abstand
HILFE = """() => [...document.querySelectorAll('#haupt .anleitung-zeile')].filter(p => p.checkVisibility()).map(p => { const h = p.previousElementSibling; if (!h || !/^H[1-3]$/.test(h.tagName)) return 'ohne Überschrift davor: ' + (h?.tagName || p.parentElement.className);
  const r = document.createRange(); r.selectNodeContents(h); const a = [...r.getClientRects()].pop(), b = p.querySelector('a').getBoundingClientRect(); return b.left >= a.right - 1 && b.left - a.right < 40 && b.top < a.bottom && b.bottom > a.top ? '' : h.textContent.trim() + ' ' + JSON.stringify([a.right, b.left, a.top, b.top]); }).filter(Boolean)"""
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1366)
        geh = lambda h, sel: (pg.goto(U.host + "/" + h), pg.wait_for_selector(sel), pg.wait_for_timeout(250))
        geh("#/vorgaenge/instandsetzung", "table.k-einsatz"); marken(pg, "Vorgänge")
        # in einem Zug gemessen: zeichnet der Abgleich die Tabelle zwischen Suchen und Messen neu, hat das alte Feld keine Zeilen mehr
        z = pg.evaluate("""() => [...document.querySelectorAll('table.k-einsatz tr')].filter(x => x.textContent.includes('Geplant')).flatMap(x => [...x.querySelectorAll('td.ganz')]).map(e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; })""")
        L.pruefe(z == [1, 1], "Auftragsnummer und Techniker stehen in einer Zeile", z)
        geh("#/vorgaenge/ibn", "table.k-pruef"); m = pg.locator("table.k-pruef .marke").first
        L.pruefe(m.inner_text() == "läuft" and "blau" in m.get_attribute("class"), "Inbetriebnahmen: „läuft“ ist blau", m.get_attribute("class"))
        geh("#/vorgaenge/aufschaltung", "p.leer"); L.pruefe(pg.inner_text("p.leer") == "Keine Aufschaltungen.", "leere Liste nennt die Art", pg.inner_text("p.leer"))
        geh("#/anlage/a1/vorgaenge", "table.k-einsatz"); marken(pg, "Anlage")
        # Hauptmenü
        geh("#/termine", "h1")
        pg.locator('#hauptmenue a[data-nav="#/kalender"]').focus(); pg.keyboard.press("Enter"); warte(pg, "location.hash === '#/kalender'"); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate("[...document.querySelectorAll('#hauptmenue [aria-current=page]')].map(a => a.dataset.nav).join()") == "#/kalender", "Hauptmenü: nur die offene Seite ist gekennzeichnet")
        L.pruefe(pg.evaluate("!!document.activeElement.closest('main,#haupt')"), "Fokus steht nach dem Seitenwechsel im neuen Inhalt", pg.evaluate("document.activeElement.outerHTML.slice(0, 80)"))
        # „Hilfe“ an einem festen Platz
        for breite in (1366, 390):
            pg.set_viewport_size({"width": breite, "height": 900})
            for h in ("mein", "notdienst", "statistik", "anlage/a1/maengel", "anlage/a1/plaene", "anlage/a1/technik/steuer", "anlage/a1/technik/geraeteliste", "anlage/a1/dokumente", "vorgaenge/klaerung", "kundenimport",
                      "einstellungen/benutzer", "einstellungen/benutzer/rechte", "einstellungen/kataloge", "einstellungen/kataloge/listen", "einstellungen/kataloge/import", "einstellungen/kataloge/notdienst", "einstellungen/checklisten", "einstellungen/darstellung", "einstellungen/abgleich", "einstellungen/abgleich/daten", "einstellungen/geraete/vorgaben", "einstellungen/geraete/kopplung", "einstellungen/abgleich/geraete",
                      "auftrag/au9/phase-eG/maengel", "auftrag/au9/phase-pI/ueberblick", "auftrag/au9/phase-pI/anlage", "auftrag/au9/phase-pI/pruefung", "auftrag/au9/phase-pI/bericht"):
                pg.goto(U.host + "/#/" + h); pg.wait_for_timeout(650)
                f = [x for x in pg.evaluate(HILFE) if not x.startswith("ohne Überschrift davor") or h != "kundenimport"]
                L.pruefe(not f, "%d px, %s: „Hilfe“ rechts neben der Überschrift (%d)" % (breite, h, pg.locator("#haupt a.anleitung").count()), f)
        pg.set_viewport_size({"width": 1366, "height": 900})
        # Kataloge: Hauptaktion rechts oben
        geh("#/einstellungen/kataloge", '[data-a="keNeu"]'); L.pruefe(pg.locator('.titelzeile > [data-a="keNeu"]').count() == 1, "„＋ Eigener Anlagentyp“ steht in der Titelzeile")
        # Als Nächstes: echter Haken
        geh("#/auftrag/au9/phase-eE/ueberblick", "#ph-naechstes"); k = pg.locator("#ph-naechstes input[type=checkbox]")
        L.pruefe(k.count() == 1, "„Als Nächstes“: Aufgabe hat einen echten Haken")
        if k.count():
            k.click(); warte(pg, "!document.querySelector('#ph-naechstes input')"); L.pruefe(hol(pg, "ag1").get("erledigt") is True, "Haken erledigt die Aufgabe")
        # Leiste im Auftrag: Strich der Auswahl am Rand der Zeile
        geh("#/auftrag/au9/dokumente", "#au-ablauf"); x = pg.evaluate("""() => { const a = document.querySelector('#au-ablauf .an-name[aria-current=page]'); if (!a) return null; const k = a.parentElement; return [getComputedStyle(k).boxShadow.includes('inset'), getComputedStyle(a).boxShadow]; }""")
        L.pruefe(x and x[0] and x[1] == "none", "Leiste: Strich der Auswahl am linken Rand der Zeile", x)
        # Planeditor: Name der Ebene ganz lesbar
        geh("#/plan/pl1", "#pl-ebenen"); x = pg.evaluate("[...document.querySelectorAll('#pl-ebenen .b.schalter')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)")
        L.pruefe(x == [], "Planeditor: Namen der Ebenen nicht abgeschnitten", x)
        # Notdienst: Feiertag beim Antippen
        geh("#/notdienst", "table.nd-jahr"); pg.locator('table.nd-jahr td.ft').first.click(); pg.wait_for_selector("dialog[open]")
        L.pruefe("Neujahr" in pg.inner_text("dialog[open]"), "Antippen eines Feiertags nennt seinen Namen", pg.inner_text("dialog[open]")[:120])
        # Pflichtfeld
        pg.click("dialog[open] button[value=ok]"); f = pg.locator("dialog[open] [aria-invalid=true]")
        L.pruefe(f.count() == 1 and pg.evaluate("document.activeElement.getAttribute('aria-invalid')") == "true", "leeres Pflichtfeld ist gekennzeichnet und hat den Fokus", f.count())
        if f.count():
            f.select_option(index=1); L.pruefe(pg.locator("dialog[open] [aria-invalid=true]").count() == 0, "nach der Eingabe ist die Kennzeichnung weg")
        pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")
        # Fenster: „Hilfe“ in der Kopfzeile
        geh("#/anlage/a1", "h1"); pg.evaluate("import('./js/kern.js').then(k => { k.dialog('Probe', '<p class=\"anleitung-zeile\"><a class=\"anleitung\" href=\"#/wiki/x\">Hilfe</a></p><p>Text</p>'); })"); pg.wait_for_selector("dialog[open]")
        L.pruefe(pg.locator("dialog[open] header h2 + .anleitung-zeile").count() == 1, "Fenster: „Hilfe“ rechts neben dem Titel")
        pg.keyboard.press("Escape")
        # 320 px
        pg.set_viewport_size({"width": 320, "height": 640})
        for h in ("vorgaenge/auftraege", "auftrag/au9/notizen", "auftrag/au9", "vorgaenge/abnahme", "anlage/a1/vorgaenge"):
            pg.goto(U.host + "/#/" + h); pg.wait_for_timeout(700); x = pg.evaluate("document.documentElement.scrollWidth"); L.pruefe(x <= 320, "320 px, %s: nichts ragt über den Rand" % h, x)
        pg.goto(U.host + "/#/vorgaenge/abnahme"); pg.wait_for_selector("table.karten"); L.pruefe(pg.locator("table.karten td").first.evaluate("e => getComputedStyle(e).hyphens") == "auto", "Karten: lange Wörter mit Silbentrennung")
        # Kopf eines Schritts am Handy: Nummer in der Leiste, Name und Stand nur einmal, „Zeit“ neben „Notizen“
        for breite in (390, 320):
            pg.set_viewport_size({"width": breite, "height": 844}); pg.goto(U.host + "/#/auftrag/au9/phase-eE"); pg.wait_for_selector(".phasenkopf.kompakt")
            kasten = lambda w: pg.locator(w).first.bounding_box()
            L.pruefe((pg.inner_text("#an-handy small").strip()).endswith("Auftrag 2026-0815-Nord") if breite == 390 else "Auftrag" in pg.inner_text("#an-handy small"), "%d px: Leiste nennt den Auftrag" % breite, pg.inner_text("#an-handy small"))
            L.pruefe(kasten(".auftragsseite-titel")["height"] <= 1 and kasten(".phasenkopf h2")["height"] <= 1 and pg.locator("#haupt h1").count() == 1, "%d px: Titel des Auftrags und Name des Schritts nur noch zum Vorlesen" % breite)
            K = [kasten(".pk-kopf > " + w) for w in (".marke", ".vo-knopf", ".nz-knopf", "details.mehr.punkte > summary")]
            L.pruefe(all(a["x"] + a["width"] <= n["x"] + .5 for a, n in zip(K, K[1:])) and K[-1]["x"] + K[-1]["width"] <= breite and all(k["height"] >= 43.5 for k in K[1:]) and len({round(k["y"]) for k in K[1:]}) == 1, "%d px: Stand, Zeit, Notizen, ⋯ nebeneinander in einer Zeile" % breite, K)
            if os.environ.get("BILD"): pg.screenshot(path=os.environ["BILD"] + "-%d.png" % breite)
            x = pg.evaluate("document.documentElement.scrollWidth"); L.pruefe(x <= breite, "%d px, Schritt: nichts ragt über den Rand" % breite, x)
        pg.locator(".pk-kopf .vo-knopf").click(); pg.wait_for_selector('.pk-kopf [data-a="voPause"]'); L.gut("Zeit startet im Kopf des Schritts, danach „Zeit pausieren“")
        pg.set_viewport_size({"width": 1366, "height": 900}); pg.wait_for_selector('.titelzeile [data-a="voPause"]')
        L.pruefe(pg.locator(".phasenkopf h2").bounding_box()["height"] > 10 and pg.locator("#haupt h1").bounding_box()["height"] > 10, "PC: Titel des Auftrags und Name des Schritts bleiben")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
