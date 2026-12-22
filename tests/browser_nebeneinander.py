"""Ansicht „Liste | Nebeneinander“ und Aufbau „Wie die App“ (22.12.2026, Entwurf 2026-12-22-nebeneinander-app-darstellung-design.md):
Voreinstellung unverändert; breit steht die Liste links und die gewählte Seite rechts, die Navigation der Seite als Reiterzeile darüber (nie drei Spalten);
im Schritt eines Auftrags keine Liste; schmal einspaltig. Aufbau „Wie die App“: Menü links, Leiste oben mit genug Kontrast, Arbeitselemente unverändert."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *

L = Lauf("browser_nebeneinander")
WEITERE = ({"id": "k2", "art": "kunde", "basis": 0, "felder": {"name": "Nordlicht Logistik", "nr": "1002", "ort": "Bremen"}},
           {"id": "o2", "art": "objekt", "basis": 0, "felder": {"name": "Lager Nord", "kunde": "k2", "plz": "28195", "ort": "Bremen"}},
           {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o2", "typ": "BMA", "name": "BMZ Lager", "gruppen": []}},
           {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "A-2026-001", "titel": "Melder tauschen", "datum": "2026-12-01", "status": "offen"}},
           {"id": "au2", "art": "auftrag", "basis": 0, "felder": {"anlage": "a2", "nummer": "A-2026-002", "titel": "Störung Ring 2", "datum": "2026-12-02", "status": "offen"}})
U = aufbauen(weitere=WEITERE)

# Lage der drei Bereiche; „spalten“ zählt, was nebeneinander steht (Liste, Navigation, Inhalt)
LAGE = """() => { const r = s => { const e = document.querySelector(s); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const b = e.getBoundingClientRect(); return b.width ? { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) } : null; };
  return { liste: r('#nb-liste'), haupt: r('#haupt'), nav: r('#haupt .seitenmenue') || r('#haupt .auftragsnav'), inhalt: r('#ainhalt') || r('#au-inhalt') || r('.au-rechts'), breit: document.documentElement.scrollWidth - innerWidth }; }"""
KONTRAST = """s => { const e = document.querySelector(s), c = getComputedStyle(e); const z = document.createElement('canvas').getContext('2d');
  const rgb = f => { z.fillStyle = '#000'; z.fillStyle = f; z.fillRect(0, 0, 1, 1); return [...z.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  let h = e; while (h && /rgba?\\(0, 0, 0, 0\\)|transparent/.test(getComputedStyle(h).backgroundColor)) h = h.parentElement;
  const lum = v => { const [r, g, b] = v.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const a = lum(rgb(c.color)), b = lum(rgb(getComputedStyle(h).backgroundColor)); return Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 100) / 100; }"""


def geh(pg, h, warte="#haupt h1"):
    pg.evaluate("h => { location.hash = h; }", h); pg.wait_for_selector(warte); pg.wait_for_timeout(250)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p, 1440)
        # ---- Voreinstellung: alles wie bisher
        geh(pg, "#/")
        L.pruefe(pg.locator("#haupt table.liste.k-ue tbody tr").count() == 2 and not pg.is_visible("#nb-liste"), "Voreinstellung „Liste“: Übersicht als Tabelle, keine Listenspalte")
        L.pruefe(pg.evaluate("getComputedStyle(document.querySelector('#hauptmenue')).position") != "fixed" and pg.locator("#hauptmenue .mi").first.is_hidden(), "Klassischer Aufbau: Menü oben, ohne Symbole")
        L.pruefe([x.strip() for x in pg.locator("#hauptmenue a").all_inner_texts()][:4] == ["Mein Bereich", "Kalender", "Termine", "Übersicht"], "Hauptmenü unverändert beschriftet")
        s = pg.locator("#ue-werkzeug .nb-wahl")
        L.pruefe(s.is_visible() and s.locator("button[aria-pressed=true]").inner_text().strip() == "Liste", "Schalter „Liste | Nebeneinander“ steht in der Übersicht, „Liste“ gedrückt")
        f = pg.evaluate("(() => { const b = document.querySelector('.nb-wahl [aria-pressed=true]'), c = getComputedStyle(b), a = getComputedStyle(document.documentElement).getPropertyValue('--akzent-h').trim(); const t = document.createElement('i'); t.style.color = a; document.body.append(t); const r = getComputedStyle(t).color; t.remove(); return [c.backgroundColor, r, b.offsetHeight]; })()")
        L.pruefe(f[0] == f[1] and f[2] >= 32, "aktiver Knopf des Schalters in der hellen Akzentfarbe hinterlegt (Bild „Nachher“)", f)
        geh(pg, "#/anlage/a1"); l = pg.evaluate(LAGE)
        L.pruefe(l["liste"] is None and l["nav"]["r"] <= l["inhalt"]["l"], "Anlage wie bisher: Bereiche links, Inhalt rechts", l)
        L.pruefe(pg.evaluate("h => { window.__e = 0; const o = Element.prototype.animate; Element.prototype.animate = function (...x) { window.__e++; return o.apply(this, x); }; location.hash = h; return new Promise(r => setTimeout(() => { Element.prototype.animate = o; r(window.__e); }, 300)); }", "#/anlage/a2") == 0, "Voreinstellung bleibt ohne Effekte")
        # ---- Nebeneinander: Übersicht
        geh(pg, "#/"); pg.click("#ue-werkzeug .nb-wahl [data-wert=nb]"); pg.wait_for_selector("#nb-liste .nb-eintraege a")
        L.pruefe(pg.locator("#nb-liste .nb-eintraege a").count() == 2 and pg.locator("#haupt table.liste").count() == 0 and "Wähle links eine Anlage" in pg.inner_text("#haupt"), "Nebeneinander: Liste links, rechts der Hinweis")
        L.pruefe(pg.is_visible("#nb-liste [data-a=qrScannen]") and pg.is_visible("#nb-liste [data-a=kundenImport]") and pg.is_visible("#nb-liste [data-a=neueAnlage]") and pg.locator("#haupt h1").count() == 1, "Knöpfe der Übersicht stehen über der Liste, eine Überschrift 1")
        L.pruefe(pg.locator("#nb-liste .qfelder .q").count() >= 2 and pg.locator("#nb-allein").is_hidden(), "Wartungsfelder in der Liste; „Seite allein öffnen“ erst mit Auswahl")
        pg.click("#nb-liste a[data-nb=a1]"); pg.wait_for_selector("#haupt .seitenmenue"); pg.wait_for_timeout(250); l = pg.evaluate(LAGE)
        L.pruefe(pg.evaluate("location.hash") == "#/anlage/a1" and pg.get_attribute("#nb-liste a[data-nb=a1]", "aria-current") == "true" and pg.get_attribute("#nb-liste a[data-nb=a2]", "aria-current") is None, "Klick öffnet die Anlage rechts, Eintrag markiert")
        L.pruefe(l["liste"]["r"] <= l["haupt"]["l"] + 1 and l["nav"]["b"] <= l["inhalt"]["t"] and l["nav"]["l"] >= l["haupt"]["l"], "nie drei Spalten: Bereiche der Anlage als Zeile über dem Inhalt", l)
        n = pg.evaluate("[...document.querySelectorAll('#haupt .seitenmenue a')].map(a => Math.round(a.getBoundingClientRect().top))")
        L.pruefe(len(n) == 9 and len(set(n)) == 1 and pg.locator("#haupt .seitenmenue [data-mehr], #haupt .seitenmenue details").count() == 0, "alle 9 Bereiche in einer Zeile, nichts hinter „Mehr“ (1440 px)", n)
        L.pruefe(l["breit"] <= 0, "keine Überbreite", l["breit"])
        L.pruefe(pg.locator("#hauptmenue a.aktiv").inner_text().strip() == "Übersicht", "Menüpunkt „Übersicht“ bleibt markiert, solange eine Anlage offen ist")
        s = pg.evaluate("(() => { const r = s => document.querySelector(s).getBoundingClientRect(), a = r('#nb-allein button'), k = r('#haupt .titelzeile .knopfreihe'), p = r('#haupt .pfad'), h = r('#haupt'); return { frei: a.bottom <= k.top, mitte: Math.abs((a.top + a.bottom) / 2 - (p.top + p.bottom) / 2) < 6, rand: Math.round(h.right - a.right), reihe: new Set([...document.querySelectorAll('.an-kennzahlen .kachel')].map(e => e.offsetTop)).size, strich: getComputedStyle(document.querySelector('#haupt .seitenmenue a.aktiv'), '::after').height, q: [...document.querySelectorAll('#nb-liste .qfelder')].map(e => Math.round(e.getBoundingClientRect().right)) }; })()")
        L.pruefe(s["frei"] and s["mitte"] and s["rand"] >= 0, "„Seite allein öffnen“ steht rechts in der Pfadzeile, ohne die Knöpfe der Seite zu verdecken", s)
        L.pruefe(s["reihe"] == 2 and s["strich"] == "3px" and len(set(s["q"])) == 1, "Kennzahlen drei je Zeile, aktiver Bereich unterstrichen, Wartungsfelder der Liste untereinander", s)
        # leichte Effekte: beim Wechsel ja, beim Neuzeichnen nein, bei „Bewegung reduzieren“ nein
        lauf = "h => { window.__e = 0; const o = Element.prototype.animate; Element.prototype.animate = function (...x) { window.__e++; return o.apply(this, x); }; location.hash = h; return new Promise(r => setTimeout(() => { Element.prototype.animate = o; r(window.__e); }, 300)); }"
        L.pruefe(pg.evaluate(lauf, "#/anlage/a2") >= 1, "Effekt: andere Anlage blendet weich ein")
        L.pruefe(pg.evaluate("async () => { const a = await import('/js/app.js'); let n = 0; const o = Element.prototype.animate; Element.prototype.animate = function (...x) { n++; return o.apply(this, x); }; a.neuZeichnen(); await new Promise(r => setTimeout(r, 200)); Element.prototype.animate = o; return n; }") == 0, "Neuzeichnen an Ort und Stelle: kein Effekt")
        pg.emulate_media(reduced_motion="reduce")
        L.pruefe(pg.evaluate(lauf, "#/anlage/a1") == 0 and pg.evaluate("getComputedStyle(document.querySelector('.nb-eintraege a')).transitionDuration") == "0s", "„Bewegung reduzieren“: keine Effekte")
        pg.emulate_media(reduced_motion="no-preference")
        pg.fill("#ue-suche", "Nordlicht"); pg.wait_for_timeout(600)
        L.pruefe(pg.locator("#nb-liste .nb-eintraege a").count() == 1 and pg.evaluate("document.activeElement?.id") == "ue-suche" and pg.locator("#haupt .seitenmenue").count() == 1, "Suche filtert die Liste, die Seite rechts bleibt stehen, Fokus im Suchfeld")
        pg.fill("#ue-suche", ""); pg.wait_for_timeout(600)
        geh(pg, "#/anlage/a1/technik", "#haupt .seitenmenue a.aktiv")
        L.pruefe(pg.locator("#nb-liste .nb-eintraege a").count() == 2 and pg.get_attribute("#nb-liste a[data-nb=a1]", "aria-current") == "true", "Wechsel des Bereichs: Liste bleibt")
        pg.focus("#nb-liste a[data-nb=a2]"); pg.keyboard.press("Enter"); pg.wait_for_timeout(400)
        L.pruefe(pg.evaluate("location.hash") == "#/anlage/a2" and pg.evaluate("document.activeElement?.dataset.nb") == "a2", "Tastatur: Enter öffnet, Fokus bleibt in der Liste")
        # ---- Seite allein öffnen
        pg.click("#nb-allein button"); pg.wait_for_timeout(300); l = pg.evaluate(LAGE)
        L.pruefe(l["liste"] is None and l["nav"]["r"] <= l["inhalt"]["l"] and pg.evaluate("location.hash") == "#/anlage/a2", "„Seite allein öffnen“: Liste weg, Bereiche wieder links", l)
        geh(pg, "#/"); L.pruefe(pg.is_visible("#nb-liste .nb-eintraege"), "zurück zur Übersicht: wieder nebeneinander")
        # ---- Vorgänge und Auftrag
        geh(pg, "#/vorgaenge/auftraege")
        L.pruefe(pg.locator("#nb-liste a[data-nb]").count() == 2 and pg.is_visible("#nb-liste #vgtab") and pg.locator("#vgtab").count() == 1 and "Wähle links einen Auftrag" in pg.inner_text("#haupt"), "Aufträge: Liste mit den Reitern der Vorgänge links, Hinweis rechts")
        geh(pg, "#/vorgaenge/instandsetzung"); L.pruefe(not pg.is_visible("#nb-liste") and pg.is_visible("#haupt #au-suche"), "andere Vorgangslisten wie bisher")
        geh(pg, "#/vorgaenge/auftraege"); pg.click("#nb-liste a[data-nb=au1]"); pg.wait_for_selector("#haupt .auftragsnav"); pg.wait_for_timeout(300); l = pg.evaluate(LAGE)
        L.pruefe(l["nav"]["b"] <= l["inhalt"]["t"] + 1 and l["liste"]["r"] <= l["nav"]["l"], "Auftrag: Navigation als Zeilen über der Seite", l)
        z = pg.evaluate("(() => { const t = s => [...document.querySelectorAll(s)].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().top)); return { k: t('.auftragsnav .an-name'), a: t('.auftragsnav .an-gruppe.hier .an-abschnitte a'), pf: t('.auftragsnav .an-pf').length, neu: t('.auftragsnav .an-neu') }; })()")
        L.pruefe(len(set(z["k"])) == 1 and z["pf"] == 0 and (not z["a"] or min(z["a"]) > z["k"][0]) and z["neu"] and z["neu"][0] <= z["k"][0] + 6, "oben die Schritte mit „＋ Schritt anlegen“, darunter die Abschnitte, keine Klapp-Pfeile", z)
        L.pruefe(pg.evaluate(LAGE)["breit"] <= 0, "Auftrag ohne Überbreite")
        pg.evaluate("async () => { const S = await import('/js/speicher.js'); await S.speichere('pruefung', 'p1', { anlage: 'a1', auftrag: 'au1', art: 'Wartung', datum: '2026-12-03', status: 'offen', techniker: ['Ada Admin'] }); }")
        geh(pg, "#/auftrag/au1/phase-p1", "#haupt .auftragsnav"); l = pg.evaluate(LAGE)
        L.pruefe(l["liste"] is None and not pg.evaluate("document.body.classList.contains('nb-an')") and l["haupt"]["l"] < 200, "im Schritt (Wartung) keine Liste: Arbeitsfläche so breit wie bisher", l)
        geh(pg, "#/auftrag/au1"); L.pruefe(pg.is_visible("#nb-liste") and pg.get_attribute("#nb-liste a[data-nb=au1]", "aria-current") == "true", "zurück im Auftrag: Liste wieder da")
        # ---- schmal und Handy: einspaltig
        pg.set_viewport_size({"width": 1100, "height": 900}); pg.wait_for_timeout(400); geh(pg, "#/")
        L.pruefe(not pg.is_visible("#nb-liste") and pg.locator("#haupt table.liste.k-ue").count() == 1 and not pg.is_visible(".nb-wahl"), "1100 px: einspaltig, kein Schalter")
        pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(400); geh(pg, "#/anlage/a1")
        L.pruefe(not pg.is_visible("#nb-liste") and pg.evaluate(LAGE)["breit"] <= 0, "Handy: einspaltig, keine Überbreite")
        pg.set_viewport_size({"width": 1440, "height": 950}); pg.wait_for_timeout(400)
        L.pruefe(pg.is_visible("#nb-liste"), "wieder breit: die Wahl „Nebeneinander“ ist gemerkt")
        # ---- Aufbau „Wie die App“
        qvor = pg.evaluate("(() => { const q = document.querySelector('#nb-liste .qfelder .q'), c = getComputedStyle(q); return [c.backgroundColor, c.color, c.borderRadius, c.fontSize]; })()")
        geh(pg, "#/einstellungen/konto/darstellung", "#einh h2")
        L.pruefe([o.strip() for o in pg.locator('[data-k="aufbau"] option').all_inner_texts()] == ["Klassisch (Menü oben)", "Wie die App (Menü links)"] and pg.input_value('[data-k="aufbau"]') == "", "Darstellung: Aufbau wählbar, Voreinstellung „Klassisch“")
        pg.select_option('[data-k="aufbau"]', "app"); pg.wait_for_timeout(400)
        m = pg.evaluate("(() => { const n = document.querySelector('#hauptmenue').getBoundingClientRect(), h = document.querySelector('#haupt').getBoundingClientRect(), k = document.querySelector('.kopf').getBoundingClientRect(); return { nl: n.left, nr: Math.round(n.right), nt: Math.round(n.top), kb: Math.round(k.bottom), hl: Math.round(h.left), sym: [...document.querySelectorAll('#hauptmenue .mi')].filter(e => e.getBoundingClientRect().width).length, breit: document.documentElement.scrollWidth - innerWidth }; })()")
        L.pruefe(pg.evaluate("document.documentElement.dataset.aufbau") == "app" and m["nl"] == 0 and m["nt"] == m["kb"] and m["hl"] >= m["nr"] and m["sym"] == 9 and m["breit"] <= 0, "Wie die App: Menü links unter der Leiste mit 9 Symbolen, Seite daneben", m)
        L.pruefe(min(pg.evaluate("[...document.querySelectorAll('#hauptmenue a')].map(a => a.offsetHeight)")) >= 40 and pg.locator("#hauptmenue a.aktiv").inner_text().strip() == "Einstellungen", "Menüeinträge mindestens 40 px hoch, aktiver Eintrag markiert")
        pg.emulate_media(reduced_motion="reduce")      # Kontrast im Endzustand messen, nicht mitten im Farbübergang
        for farbe in ("", "marine", "gruen", "apricot", "papier"):
            for modus in ("hell", "dunkel"):
                pg.evaluate("([f, m]) => { const h = document.documentElement; if (f) h.dataset.farbe = f; else delete h.dataset.farbe; h.dataset.modus = m; }", [farbe, modus])
                k = [pg.evaluate(KONTRAST, s) for s in (".kopf .marke", ".kopf .wer", ".kopf .wer small", ".kopf .abmelden", "#hauptmenue a.aktiv", "#hauptmenue a:not(.aktiv)")]
                L.pruefe(min(k) >= 4.5, "Kontrast Leiste und Menü mindestens 4,5:1 (%s, %s)" % (farbe or "Standard", modus), k)
        pg.evaluate("() => { const h = document.documentElement; delete h.dataset.farbe; delete h.dataset.modus; }"); pg.emulate_media(reduced_motion="no-preference")
        geh(pg, "#/"); pg.wait_for_selector("#nb-liste .nb-eintraege a"); pg.click("#nb-liste a[data-nb=a1]"); pg.wait_for_selector("#haupt .seitenmenue"); pg.wait_for_timeout(300)
        l = pg.evaluate(LAGE); m = pg.evaluate("(() => { const n = document.querySelector('#hauptmenue').getBoundingClientRect(); return [Math.round(n.right), Math.min(...[...document.querySelectorAll('#hauptmenue a span')].map(s => parseFloat(getComputedStyle(s).fontSize)))]; })()")
        L.pruefe(m[0] <= l["liste"]["l"] and l["liste"]["r"] <= l["haupt"]["l"] + 1 and l["nav"]["b"] <= l["inhalt"]["t"] and m[1] >= 12 and l["breit"] <= 0, "Wie die App + Nebeneinander: schmales Menü, Liste, Seite; Schrift mindestens 12 px", [m, l])
        qnach = pg.evaluate("(() => { const q = document.querySelector('#nb-liste .qfelder .q'), c = getComputedStyle(q); return [c.backgroundColor, c.color, c.borderRadius, c.fontSize]; })()")
        r = pg.evaluate("[...document.querySelectorAll('.b, .an-name, .an-neu')].filter(e => e.offsetParent).map(e => Math.max(...getComputedStyle(e).borderRadius.split(/[ \\/]+/).map(parseFloat)))")
        L.pruefe(len(r) > 5 and max(r) <= 8, "Wie die App: Schaltflächen nur leicht abgerundet (Vorgabe 22.12.2026)", max(r or [0]))
        L.pruefe(qvor == qnach, "Wartungsfelder sehen in beiden Aufbauten gleich aus", [qvor, qnach])
        pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(400)
        L.pruefe(pg.is_visible("#menue-knopf") and not pg.is_visible("#hauptmenue") and pg.evaluate("getComputedStyle(document.querySelector('.kopf')).backgroundColor") == pg.evaluate("(() => { const t = document.createElement('i'); t.style.color = 'var(--flaeche)'; document.body.append(t); const r = getComputedStyle(t).color; t.remove(); return r; })()"), "Handy: Aufbau wirkt nicht, Kopf und Menüknopf wie bisher")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        # ---- Touch-Gerät ab 1180 px: die Leiste „weiter / zurück“ unten verdeckt weder Liste noch Menü
        c = b.new_context(viewport={"width": 1280, "height": 800}, has_touch=True, is_mobile=True); pt = c.new_page()
        pt.goto(U.host); pt.fill("#f-login", "admin"); pt.fill("#f-passwort", PW["admin"]); pt.click("#anm button.primaer"); pt.wait_for_selector("#haupt")
        pt.evaluate("async () => { const m = await import('./js/speicher.js'); for (let i = 0; i < 300 && !m.hol('a1'); i++) await new Promise(r => setTimeout(r, 100)); localStorage.setItem('servicebuch-ansicht', 'nb'); }")
        geh(pt, "#/anlage/a1", "#haupt .seitenmenue"); pt.wait_for_selector("#wechsel"); w = pt.evaluate("[document.querySelector('#wechsel').getBoundingClientRect().left, document.querySelector('#nb-liste').getBoundingClientRect().right]")
        L.pruefe(w[0] >= w[1] - 1, "Touch: Leiste „weiter / zurück“ nur unter der Seite, die Liste bleibt frei", w)
        c.close()
        b.close()
finally:
    U.ende() if hasattr(U, "ende") else None
L.ende()
