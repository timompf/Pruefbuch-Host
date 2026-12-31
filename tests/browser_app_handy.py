"""Aufbau „Wie die App“ am Handy und Tablet (22.12.2026, Entwurf 2026-12-22-nebeneinander-app-darstellung-design.md, Teil 4):
„Klassisch“ unverändert; Hauptmenü unten auf den Hauptseiten, ☰ und die Leiste „Abschnitte ›“ bleiben, in Anlage und Auftrag Zurück-Pfeil und Name oben,
kompakte Auftragsliste ohne verlorene Aktionen, Arbeitselemente unverändert; Tablet quer ab 1000 px nebeneinander."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *

L = Lauf("browser_app_handy")
U = aufbauen(weitere=({"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "A-2026-001", "titel": "Melder tauschen", "datum": "2026-12-01", "status": "offen"}},
                      {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "Wartung", "quartal": 4, "jahr": 2026, "datum": "2026-12-22", "status": "laufend", "techniker": ["Ada Admin"]}}))
AN = "a => { const d = document.documentElement; if (a) d.dataset.aufbau = a; else delete d.dataset.aufbau; }"
KONTRAST = """s => { const e = document.querySelector(s), z = document.createElement('canvas').getContext('2d');
  const rgb = f => { z.fillStyle = '#000'; z.fillStyle = f; z.fillRect(0, 0, 1, 1); return [...z.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  let h = e; while (h && /rgba?\\(0, 0, 0, 0\\)|transparent/.test(getComputedStyle(h).backgroundColor)) h = h.parentElement;
  const lum = v => { const [r, g, b] = v.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const a = lum(rgb(getComputedStyle(e).color)), b = lum(rgb(getComputedStyle(h).backgroundColor)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }"""
MASS = "s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }"
BREIT = "document.documentElement.scrollWidth - innerWidth"


def neu(b, w, h, **x):
    c = b.new_context(viewport={"width": w, "height": h}, has_touch=True, is_mobile=True, **x); pg = c.new_page(); pg.fehler = []
    pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", PW["admin"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
    pg.evaluate("async () => { const m = await import('./js/speicher.js'); for (let i = 0; i < 300 && !m.hol('a1'); i++) await new Promise(r => setTimeout(r, 100)); }")
    return c, pg


def geh(pg, h, warte="#haupt h1"):
    pg.evaluate("h => { location.hash = h; }", h); pg.wait_for_timeout(150); pg.wait_for_selector(warte, state="attached"); pg.wait_for_timeout(450)


try:
    with sync_playwright() as p:
        b, pc = browser(U, p, 1440); pc.close()
        c, pg = neu(b, 390, 844)
        # ---- Klassisch: wie bisher
        geh(pg, "#/")
        L.pruefe(not pg.is_visible("#fussmenue") and not pg.is_visible("#kopf-zurueck") and pg.is_visible("#menue-knopf"), "Klassisch: kein Menü unten, ☰ wie bisher")
        geh(pg, "#/vorgaenge/auftraege")
        L.pruefe(pg.locator("#haupt table.k-auftrag").count() == 1 and pg.is_visible("#wechsel"), "Klassisch: Auftragstabelle und „weiter / zurück“ wie bisher")
        geh(pg, "#/anlage/a1")
        L.pruefe(pg.is_visible("#haupt h1 .h1-text") and pg.is_visible("#haupt > .pfad"), "Klassisch: Pfad und Überschrift in der Seite")
        geh(pg, "#/auftrag/au1"); L.pruefe(not pg.is_visible("#haupt .au-aus-liste"), "Klassisch: Auftrag ohne zusätzliche Knöpfe")
        geh(pg, "#/auftrag/au1/phase-p1/pruefpunkte"); ARBEIT = "[...document.querySelectorAll('#ph-inhalt button, #ph-inhalt select, #ph-inhalt input')].slice(0, 25).map(e => { const c = getComputedStyle(e); return [c.fontSize, c.color, c.backgroundColor, c.borderRadius, e.offsetHeight].join(); })"
        vor, leiste = pg.evaluate(ARBEIT), pg.evaluate(MASS, "#an-handy")
        # ---- Wie die App
        pg.evaluate(AN, "app"); geh(pg, "#/")
        f = pg.locator("#fussmenue > *")
        L.pruefe([x.strip() for x in f.all_inner_texts()] == ["Mein Bereich", "Termine", "Übersicht", "Vorgänge", "Mehr"] and pg.is_visible("#fussmenue"), "Hauptmenü unten mit fünf Einträgen", f.all_inner_texts())
        L.pruefe(pg.locator("#fussmenue [aria-current=page]").inner_text().strip() == "Übersicht" and pg.is_visible("#menue-knopf"), "Übersicht markiert, ☰ bleibt oben")
        m = pg.evaluate("[...document.querySelectorAll('#fussmenue > *')].map(e => [e.offsetHeight, e.offsetWidth, parseFloat(getComputedStyle(e).fontSize), e.querySelector('span').scrollWidth - e.querySelector('span').clientWidth])")
        L.pruefe(all(x[0] >= 44 and x[1] >= 44 and x[2] >= 12 and x[3] <= 0 for x in m), "Einträge unten: Tippfläche ≥ 44 px, Schrift ≥ 12 px, nichts abgeschnitten", m)
        L.pruefe(pg.evaluate(BREIT) <= 0, "keine Überbreite")
        for modus in ("hell", "dunkel"):
            pg.evaluate("m => { document.documentElement.dataset.modus = m; }", modus); pg.wait_for_timeout(250)
            k = [round(pg.evaluate(KONTRAST, s), 2) for s in (".kopf .marke", ".kopf .menueknopf", "#fussmenue [aria-current]", "#fuss-mehr")]
            L.pruefe(min(k) >= 4.5, f"Kontrast {modus} ≥ 4,5", k)
        pg.evaluate("delete document.documentElement.dataset.modus")
        pg.tap("#fussmenue a[href='#/vorgaenge']"); pg.wait_for_timeout(600)
        L.pruefe(pg.locator("#haupt .nb-eintraege a").count() == 1 and pg.locator("#haupt table.k-auftrag").count() == 0 and "A-2026-001" in pg.inner_text(".nb-eintraege") and pg.locator("#haupt .reiterleiste").count() == 1, "Vorgänge: Aufträge als kompakte Karten, Reiter bleiben")
        L.pruefe(not pg.is_visible("#wechsel") and pg.evaluate("innerHeight - document.querySelector('#fussmenue').getBoundingClientRect().bottom") <= 1, "unten nur das Hauptmenü, nicht zusätzlich „weiter / zurück“")
        pg.focus("#au-suche"); pg.wait_for_timeout(250); zu = not pg.is_visible("#fussmenue") and not pg.is_visible("#wechsel")
        pg.evaluate("document.activeElement.blur()"); pg.wait_for_timeout(250)
        L.pruefe(zu and pg.is_visible("#fussmenue"), "offene Tastatur: Menü unten weicht und kommt wieder")
        pg.tap("#fuss-mehr"); pg.wait_for_timeout(200); auf = pg.is_visible("#menue-feld") and pg.locator("#menue-feld nav a").count() == 10
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        L.pruefe(auf and not pg.is_visible("#menue-feld") and pg.evaluate("document.activeElement.id") == "fuss-mehr", "„Mehr“ öffnet das gewohnte Menüfeld, Fokus kehrt zurück")
        pg.tap("#menue-knopf"); pg.wait_for_timeout(200); L.pruefe(pg.is_visible("#menue-feld"), "☰ öffnet dasselbe Menüfeld"); pg.tap("[data-a=menueZu]"); pg.wait_for_timeout(300)
        geh(pg, "#/wiki"); L.pruefe("aktiv" in (pg.get_attribute("#fuss-mehr", "class") or "") and pg.locator("#fussmenue [aria-current]").count() == 0, "Seite aus dem Menüfeld: „Mehr“ markiert")
        # Termine und Kalender: nochmal antippen wechselt, unten steht das nächste Ziel (Symbol und Name)
        TERM, UNTEN = "#fussmenue > :nth-child(2)", "[location.hash, document.querySelector('#haupt h1').innerText.trim(), document.querySelector('#fussmenue .aktiv').innerText.trim(), document.querySelectorAll('#fussmenue .aktiv').length]"
        SYMBOL = "h => document.querySelector('#fussmenue > :nth-child(2) path').getAttribute('d') === document.querySelector(`#hauptmenue a[href='${h}'] path`).getAttribute('d')"
        folge = []
        for _ in range(3): pg.tap(TERM); pg.wait_for_timeout(600); folge.append(pg.evaluate(UNTEN) + [pg.evaluate(SYMBOL, pg.get_attribute(TERM, "href"))])
        L.pruefe(folge == [["#/termine", "Termine", "Kalender", 1, True], ["#/kalender", "Kalender", "Termine", 1, True], ["#/termine", "Termine", "Kalender", 1, True]], "unten steht jeweils die andere Ansicht, nochmal antippen wechselt", folge)
        L.pruefe(pg.get_attribute(TERM, "aria-current") is None, "Vorleseprogramm: Verweis auf die andere Ansicht gilt nicht als offene Seite")
        pg.set_viewport_size({"width": 360, "height": 740}); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate("Math.max(...[...document.querySelectorAll('#fussmenue span')].map(e => e.scrollWidth - e.clientWidth))") <= 0, "360 px: „Kalender“ passt unten")
        pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300)
        pg.tap("#fussmenue a[href='#/']"); pg.wait_for_timeout(600); pg.tap(TERM); pg.wait_for_timeout(600)
        L.pruefe(pg.evaluate("location.hash") == "#/termine", "von einer anderen Seite immer zuerst zu den Terminen")
        # Anlage
        geh(pg, "#/anlage/a1")
        L.pruefe(not pg.is_visible("#fussmenue") and pg.is_visible("#wechsel") and pg.is_visible("#menue-knopf") and pg.is_visible("#chip"), "Anlage: unten „weiter / zurück“, oben ☰ und Abgleich")
        L.pruefe(len(pg.inner_text("#kopf-titel b")) > 2 and pg.inner_text("#kopf-titel small") != "" and pg.locator("#haupt h1").count() == 1 and not pg.is_visible("#haupt > .pfad"), "Name und Kunde stehen in der Leiste oben", pg.inner_text("#kopf-titel"))
        L.pruefe(pg.evaluate(MASS, "#kopf-zurueck")[2] >= 44 and pg.evaluate(BREIT) <= 0, "Zurück-Pfeil ≥ 44 px, keine Überbreite")
        pg.tap("#kopf-zurueck"); pg.wait_for_timeout(500); L.pruefe(pg.evaluate("location.hash") == "#/", "Zurück-Pfeil führt aus der Anlage in die Übersicht")
        # Auftrag und Schritt
        geh(pg, "#/auftrag/au1")
        L.pruefe("A-2026-001" in pg.inner_text("#kopf-titel") and pg.is_visible("#an-handy .an-auf") and pg.is_visible("#haupt h1 .marke"), "Auftrag: Name oben, Leiste „Abschnitte“ und Stand bleiben")
        pg.click("#au-auftragsdaten details.mehr > summary")
        L.pruefe(pg.is_visible("#haupt [data-a=laufzettelWord]") and pg.is_visible("#haupt [data-a=auftragArchiv]"), "„Laufzettel“ und „Archivieren“ liegen im Auftrag")
        pg.tap("#an-handy .an-auf"); pg.wait_for_timeout(350); d = pg.evaluate(MASS, "#au-ablauf")
        L.pruefe(pg.evaluate("document.body.classList.contains('nav-offen')") and d[0] >= 0 and d[2] > 200, "Leiste „Abschnitte“ klappt das Seitenmenü auf", d)
        pg.keyboard.press("Escape"); pg.evaluate("document.querySelector('.an-schleier')?.click()"); pg.wait_for_timeout(300)
        geh(pg, "#/auftrag/au1/phase-p1/pruefpunkte")
        L.pruefe(len(vor) > 3 and pg.evaluate(ARBEIT) == vor and pg.evaluate(MASS, "#an-handy")[2:] == leiste[2:], "Prüfpunkte und Leiste „Abschnitte“ sehen aus wie im klassischen Aufbau")
        pg.tap("#kopf-zurueck"); pg.wait_for_timeout(500); L.pruefe(pg.evaluate("location.hash") == "#/auftrag/au1", "aus dem Schritt zurück in den Auftrag")
        for h in ("#/kunde/" + pg.evaluate("async () => (await import('./js/speicher.js')).hol('a1').kunde || (await import('./js/speicher.js')).hol('o1')?.kunde || 'k1'"), "#/objekt/o1"):
            geh(pg, h); L.pruefe(len(pg.inner_text("#kopf-titel b")) > 1 and pg.inner_text("#kopf-titel b") != "BMA Servicebuch" and pg.evaluate(BREIT) <= 0, "Name oben: " + h, pg.inner_text("#kopf-titel"))
        # quer = Handy, 360 px
        pg.set_viewport_size({"width": 844, "height": 390}); geh(pg, "#/"); L.pruefe(pg.is_visible("#fussmenue") and pg.evaluate(BREIT) <= 0, "Handy quer: Menü unten, keine Überbreite")
        pg.set_viewport_size({"width": 360, "height": 740}); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate("Math.max(...[...document.querySelectorAll('#fussmenue span')].map(e => e.scrollWidth - e.clientWidth))") <= 0 and pg.evaluate(BREIT) <= 0, "360 px: Beschriftung unten passt")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler); c.close()
        # ---- Tablet quer: nebeneinander ab 1000 px, hochkant einspaltig
        c, pg = neu(b, 1024, 768); pg.evaluate(AN, "app"); pg.evaluate("localStorage.setItem('servicebuch-ansicht', 'nb')"); geh(pg, "#/anlage/a1")
        x = pg.evaluate("[document.querySelector('#nb-liste').getBoundingClientRect().right, document.querySelector('#haupt').getBoundingClientRect().left, document.querySelector('#haupt').offsetWidth]")
        L.pruefe(pg.is_visible("#nb-liste") and x[0] <= x[1] + 1 and x[2] >= 560 and pg.evaluate(BREIT) <= 0 and not pg.is_visible("#fussmenue"), "Tablet quer (1024 px): Liste und Seite nebeneinander, kein Menü unten", x)
        z = pg.evaluate("[...document.querySelectorAll('#nb-liste .nb-e3 > .mut')].map(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length; })")
        L.pruefe(z and max(z) <= 2, "Name der Anlage bricht nicht mitten im Wort um", z)
        pg.set_viewport_size({"width": 768, "height": 1024}); pg.wait_for_timeout(500); L.pruefe(not pg.is_visible("#nb-liste"), "Tablet hochkant: einspaltig")
        L.pruefe(not pg.fehler, "keine Skriptfehler (Tablet)", pg.fehler); c.close()
        b.close()
finally:
    U.ende() if hasattr(U, "ende") else None
L.ende()
