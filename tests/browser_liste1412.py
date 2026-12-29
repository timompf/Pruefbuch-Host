"""Browsertest – Liste vom 14.12.2026 (docs/superpowers/plans/2026-12-14-liste-14-12-plan.md, im Git-Verlauf).
Aufruf: python tests/browser_liste1412.py [Teile: planeditor|leiste|mail|dokument|wiederherstellen]"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import ruhe, Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, ibn_starten, expect, HIER, req, reiter, stabil, technik_frei
from sicherheit_test import PW

L = Lauf("Liste 14.12.")
TEIL = sys.argv[1:] or ["alle"]
teil = lambda t: "alle" in TEIL or t in TEIL
U = aufbauen(weitere=(
    {"id": "au9", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Neubau Halle", "datum": "2026-12-01", "status": "offen"}},
    {"id": "p96", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au9", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-06"], "datum": "2026-12-06", "status": "laufend", "techniker": ["Ada Admin"]}},
    {"id": "p97", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Inbetriebnahme", "jahr": 2026, "tage": ["2026-12-07"], "datum": "2026-12-07", "status": "laufend", "techniker": ["Ada Admin"]}},
))
def plan_anlegen(pg, name="Grundriss EG"):
    """Plan (Bild) an der Anlage a1 hochladen; liefert die Kennung"""
    vorher = {x["id"] for x in liste(pg, "plan")}
    pg.goto(U.host + "/#/anlage/a1/plaene"); pg.wait_for_selector('[data-a="plNeu"]')
    pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", name); pg.set_input_files("dialog[open] #pl-datei", os.path.join(HIER, "beispieldaten", "plan_bild.png")); ok(pg)
    pg.wait_for_selector("[data-plan]"); warte(pg, "!document.querySelector('dialog[open]')")
    return [x for x in liste(pg, "plan") if x["id"] not in vorher and not x.get("kopieVon")][0]["id"]
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        technik_frei(pg, "a1")   # Lastenheft 16.12.2026 (1.0): Dialoge der Anlagentechnik ohne Vorgang prüfen (Administrator)
        if teil("planeditor"):
            # A1/A2 – Planeditor springt beim Schalten nicht; Schalter „⚠ doppelte Adr./SN“ so hoch wie die anderen
            pid = plan_anlegen(pg)
            pg.set_viewport_size({"width": 1280, "height": 800})
            pg.goto(U.host + "/#/plan/" + pid); pg.wait_for_selector("#pl-bild"); warte(pg, "document.querySelector('#pl-bild').complete && document.querySelector('#pl-bild').naturalWidth > 0")
            pg.evaluate("() => window.scrollTo(0, 400)"); ruhe(pg)
            y0 = pg.evaluate("scrollY"); h0 = pg.evaluate("document.querySelector('#pl-flaeche').getBoundingClientRect().height")
            L.pruefe(abs(y0 - 400) <= 2, "Ausgangslage: Fenster auf 400 gerollt", y0)
            for sel in ("#pl-ungeprueft", "#pl-z-typ", "#pl-adrhinweis"):
                # Zwischenzustand: Klick und Messung im selben Zug, bevor das Bild neu geladen ist
                z = pg.evaluate("s => { document.querySelector(s).click(); const f = document.querySelector('#pl-flaeche'); return [scrollY, f.getBoundingClientRect().height, !!document.querySelector('#pl-bild').getAttribute('src')]; }", sel)
                L.pruefe(z[2], "%s: Bild hat sofort ein src" % sel, z)
                L.pruefe(abs(z[0] - 400) <= 2 and abs(z[1] - h0) <= 2, "%s: sofort nach dem Klick weder Sprung noch eingefallene Planfläche" % sel, [z[0], z[1], h0])
                ruhe(pg)
                y = pg.evaluate("scrollY"); h = pg.evaluate("document.querySelector('#pl-flaeche').getBoundingClientRect().height")
                L.pruefe(abs(y - 400) <= 2, "%s: Fenster springt nicht" % sel, y)
                L.pruefe(abs(h - h0) <= 2, "%s: Höhe der Planfläche bleibt" % sel, [h0, h])
            t = pg.inner_text("#pl-adrhinweis").strip()
            L.pruefe(t == "⚠ doppelte Adr./SN", "Schalter heißt „⚠ doppelte Adr./SN“", t)
            ha, hu = [pg.evaluate("s => document.querySelector(s).getBoundingClientRect().height", s) for s in ("#pl-adrhinweis", "#pl-ungeprueft")]
            L.pruefe(abs(ha - hu) <= 1, "Schalter doppelte Adr./SN so hoch wie „nur ungeprüfte“", [ha, hu])
            # Liste 15.12. (P1.5 A2): lädt das Planbild nie, bleibt keine Mindesthöhe an der Planfläche stehen
            MH = "() => document.querySelector('#pl-flaeche').style.minHeight"
            # a) Bild selbst meldet error (Adresse ungültig geworden), nach einem Neuzeichnen mit gemerkter Höhe
            pg.evaluate("() => { const i = document.querySelector('#pl-bild'); if (i.src.startsWith('blob:')) URL.revokeObjectURL(i.src); }")
            pg.evaluate("() => document.querySelector('#pl-ungeprueft').click()")
            warte(pg, "document.querySelector('#pl-bild') && document.querySelector('#pl-bild').complete")
            ruhe(pg)
            L.pruefe(pg.evaluate(MH) == "", "Bild mit error: #pl-flaeche ohne min-height", pg.evaluate(MH))
            # b) Planbild-Route antwortet 404 (frisch geladen, nichts zwischengespeichert)
            pg.route("**/api/dateien/**", lambda r: r.fulfill(status=404, content_type="application/json", body='{"fehler": "nicht gefunden"}'))
            pg.goto(U.host + "/#/plan/" + pid); pg.reload(); pg.wait_for_selector("#pl-flaeche")
            ruhe(pg)
            pg.evaluate("() => document.querySelector('#pl-ungeprueft').click()")
            ruhe(pg)
            L.pruefe(pg.evaluate(MH) == "", "Planbild-Route 404: #pl-flaeche hat nach dem Fehler kein min-height", pg.evaluate(MH))
            pg.unroute("**/api/dateien/**")
        if teil("leiste"):
            # A3 – Leiste der Sammelaktionen: Auswahl → Bearbeiten → Löschen (ganz rechts, abgesetzt)
            pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector("#mg-auswahl")
            N = [x.strip() for x in pg.locator("#mg-auswahl .mgl-name").all_inner_texts()]
            L.pruefe(N == ["Auswahl", "Bearbeiten", "Löschen"], "Leiste: Abschnitte Auswahl, Bearbeiten, Löschen in dieser Reihenfolge", N)
            B = pg.locator("#mg-auswahl [data-a=mgAktion]").evaluate_all("L => L.map(b => [b.dataset.w, !!b.closest('.mgl-bearb')])")
            L.pruefe([w for w, i in B if i] == ["ring", "typ", "alter", "frist"] and [w for w, i in B if not i] == ["weg"], "Primärleitung, Art / Meldertyp, Melderalter, Austauschfrist unter „Bearbeiten“, Löschen getrennt", B)
            L.pruefe(B[-1][0] == "weg", "Löschen ist die letzte Schaltfläche", B)
            r = pg.evaluate("() => { const l = document.querySelector('#mg-auswahl [data-w=weg]').getBoundingClientRect(), a = document.querySelector('#mg-auswahl [data-w=frist]').getBoundingClientRect(), k = document.querySelector('#mg-auswahl').getBoundingClientRect(); return [l.left, a.right, k.right]; }")
            L.pruefe(r[0] > r[1] + 20 and r[2] - r[0] < 200, "Löschen steht abgesetzt am rechten Rand der Leiste", r)
            # Zähler „n Gruppe(n) gewählt“ hat feste Breite: die Schaltfläche „Auswahl aufheben“ wandert bei Auswahl nicht (CI-Schrift ist breiter als lokal)
            v0 = pg.viewport_size
            pg.set_viewport_size({"width": 390, "height": 844}); stabil(pg, "document.querySelector('#mg-auswahl').getBoundingClientRect().width")
            # rechte Kante von Löschen = rechte Kante des Inhalts der Leiste (ohne Rand und Innenabstand von #mg-auswahl) ± 2 px
            RK = """() => { const l = document.querySelector('#mg-auswahl [data-w=weg]').getBoundingClientRect(), K = document.querySelector('#mg-auswahl'), k = K.getBoundingClientRect(), s = getComputedStyle(K);
              return [l.right, k.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight)]; }"""
            am_rand = lambda r: abs(r[0] - r[1]) <= 2
            r = pg.evaluate(RK)
            L.pruefe(am_rand(r), "bei 390 px: rechte Kante von Löschen = rechte Kante der Leiste (Inhalt) ± 2 px", r)
            # Gegenprobe: um 10 px nach links verschobenes Löschen muss die Prüfung erkennen
            r2 = pg.evaluate("rk => { const b = document.querySelector('#mg-auswahl [data-w=weg]'); b.style.marginRight = '10px'; const r = (" + RK + ")(); b.style.marginRight = ''; return r; }", None)
            L.pruefe(not am_rand(r2), "Gegenprobe: Löschen mit margin-right 10 px fällt in der Prüfung auf", r2)
            XK = "() => document.querySelector('#mg-auswahl [data-a=mgKeine]').getBoundingClientRect().left"
            x0 = pg.evaluate(XK)
            for txt in ("0 Gruppen gewählt", "1 Gruppe gewählt", "999 Gruppen gewählt"):
                pg.evaluate("t => { document.querySelector('#mg-anz').textContent = t; }", txt)
                w = pg.evaluate("() => { const e = document.querySelector('#mg-anz'); return [e.getBoundingClientRect().width, e.scrollWidth]; }")
                x1 = pg.evaluate(XK)
                L.pruefe(abs(x1 - x0) <= 1 and w[0] >= w[1] - 1, "Zähler „%s“: „Auswahl aufheben“ wandert nicht (390 px)" % txt, [x0, x1, w])
            pg.set_viewport_size(v0)   # vorige Fenstergröße
        if teil("mail"):
            # A4 – Mail-Schaltflächen groß genug zum Antippen
            s, x = req(U.host, "/api/dateien?anlage=a1&name=Bericht.pdf&kat=Protokoll", None, U.A, "POST", roh=b"%PDF-1.4 test")
            pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector('[data-dt="dok"]'); pg.click('[data-dt="dok"]')
            pg.wait_for_selector('[data-a="dokMail"]')
            M = pg.locator('[data-a="dokMail"]')
            L.pruefe(M.count() >= 1, "mindestens ein Mail-Knopf am Dokument", [s, x])
            G = M.evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [b.classList.contains('mailknopf'), r.width, r.height]; })")
            L.pruefe(all(k and w >= 36 and h >= 36 for k, w, h in G), "jeder Mail-Knopf hat die Klasse mailknopf und mindestens 36 x 36 px", G)
            FS = "() => { const w = parseFloat(getComputedStyle(document.documentElement).fontSize); return [...document.querySelectorAll('[data-a=dokMail]')].map(b => [parseFloat(getComputedStyle(b).fontSize), w * 1.25]); }"
            F1 = pg.evaluate(FS)
            L.pruefe(all(abs(f - e) < 0.5 for f, e in F1), "Mail-Knopf: Schrift 1,25 x Wurzelschrift (nicht von .b.mini überschrieben)", F1)
            pg.set_viewport_size({"width": 390, "height": 844}); ruhe(pg)
            G2 = M.evaluate_all("L => L.map(b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; })"); F2 = pg.evaluate(FS)
            L.pruefe(all(w >= 36 and h >= 36 for w, h in G2) and all(abs(f - e) < 0.5 for f, e in F2), "Mail-Knopf am Handy (390 x 844): mindestens 36 x 36 px, Schrift 1,25 x Wurzelschrift", [G2, F2])
            pg.set_viewport_size({"width": 1280, "height": 950})
        if teil("dokument"):
            # A6 – Dokument-Ansichten bei 390 px ohne waagerechten Überlauf; A7 – „Zurück“ führt zur Herkunft
            pg.set_viewport_size({"width": 390, "height": 844})
            wende = lambda: warte(pg, "(() => { const f = document.querySelector('#dk-vorschau'); return f && f.contentDocument && f.contentDocument.readyState === 'complete' && f.contentDocument.querySelector('main'); })()")   # Vorschau fertig geladen (statt fester Wartezeit)
            MESS = """() => { const f = document.querySelector('#dk-vorschau'), D = f.contentDocument;
              const ts = [...document.querySelectorAll('#haupt table')].concat([...D.querySelectorAll('table')]);
              const lose = ts.filter(t => { let e = t.parentElement; while (e && e.tagName !== 'BODY' && e.id !== 'haupt') { if (/auto|scroll/.test(getComputedStyle(e).overflowX)) return false; e = e.parentElement; } return true; }).length;
              return [document.documentElement.scrollWidth, D.documentElement.scrollWidth, f.clientWidth, lose]; }"""
            pg.goto(U.host + "/#/anlage/a1/dokumente"); reiter(pg, '#doktab [data-dt="dk"]'); pg.wait_for_selector("#dk-erzeugen")
            arten = pg.locator("#dk-erzeugen [data-art]:not([disabled])").evaluate_all("L => L.map(b => b.dataset.art)")
            L.pruefe(len(arten) >= 2, "mindestens zwei Dokumentarten mit Daten erzeugbar", arten)
            for art in arten:
                pg.goto(U.host + "/#/anlage/a1/dokumente"); reiter(pg, '#doktab [data-dt="dk"]'); pg.wait_for_selector("#dk-erzeugen")
                pg.click('#dk-erzeugen [data-art="%s"]' % art); warte(pg, "location.hash.startsWith('#/dokument/')"); wende()
                m = pg.evaluate(MESS)
                L.pruefe(m[0] <= 390 and m[1] <= m[2] and m[3] == 0, "%s: bei 390 px kein Überlauf der Seite, Tabellen im rollbaren Rahmen" % art, m)
            # breite Tabelle und lange Wörter in einem eigenen Dokument
            kopf = {"kunde": "Musterbau GmbH", "kundeAdresse": "Hauptstr. 1", "objekt": "Halle", "objektAdresse": "Werkweg 5", "kundenNr": "1001", "auftragsNr": "A-1"}
            wid = speichere(pg, "dokument", None, {"anlage": "a1", "pruefung": "", "art": "frei", "titel": "Breit Breit Breit Breit Breit Breit Breit", "kopf": kopf, "zeit": "2026-12-14T10:00:00", "von": "t",
                "bloecke": [{"art": "kopfdaten"}, {"art": "tabelle", "titel": "Breit", "kopf": ["Spalte %d" % i for i in range(12)], "zeilen": [["Wert%02d-langerlangerText" % i for i in range(12)]]}]})
            pg.goto(U.host + "/#/dokument/" + wid); wende()
            m = pg.evaluate(MESS)
            L.pruefe(m[0] <= 390 and m[1] <= m[2] and m[3] == 0, "breite Tabelle: kein Überlauf der Seite, Tabellen rollen im Rahmen", m)
            # alle übrigen Arten aus ARTEN: Dokument aus Beispieldaten (dokumentAusDaten) anlegen und gleich messen
            REST = ["steuermatrix", "schallmessung", "uebergabe", "unterweisung", "abnahme", "maengelbericht"]
            ids = pg.evaluate("""async arten => {
              const D = await import('./js/dokument.js'), S = await import('./js/speicher.js'), F = await import('./js/fach.js'), E = await import('./js/dokumenteditor.js');
              const a = S.hol('a1'), lang = 'Sehr langer Text im Feld ohne Leerzeichen-Umbruch-Test-Testtest', out = {};
              const ctx = { steuer: [{ gruppe: 'Aufzug ' + lang, art: 'Aufzug', anz: '2', durch: 'MG 1 ' + lang }], messpunkte: [1, 2].map(n => ({ art: 'schall', nr: n, ort: lang, etage: 'EG', bereich: 'Flur', ruhe: 40, alarm: 70 })),
                schallpunkte: [['Punkt', 'ok', lang]], maengel: [{ id: 'm1', anlage: 'a1', text: lang, status: 'offen' }], ibnMaengel: [], abnahme: { datum: '2026-12-01', svName: lang, maengel: [] }, unterweisung: { datum: '2026-12-01', unterweisender: lang, punkte: [{ gruppe: 'Gruppe', punkte: [lang] }], personen: [{ name: lang, funktion: lang, telefon: '0511 123456789' }] }, uebergabe: {}, kopf: {} };
              for (const art of arten) { try { const d = D.dokumentAusDaten(art, a, null, { datum: '2026-12-01' }, ctx); out[art] = S.speichere('dokument', null, { anlage: 'a1', pruefung: '', ...d, zeit: '2026-12-14T10:00:00', von: 't' }); } catch (e) { out[art] = 'FEHLER ' + e.message; } }
              return out; }""", REST)
            for art in REST:
                L.pruefe(not str(ids[art]).startswith("FEHLER"), "%s: Dokument aus Beispieldaten erzeugt" % art, ids[art])
                if str(ids[art]).startswith("FEHLER"): continue
                pg.goto(U.host + "/#/dokument/" + ids[art]); wende()
                m = pg.evaluate(MESS)
                L.pruefe(m[0] <= 390 and m[1] <= m[2] and m[3] == 0, "%s: bei 390 px kein Überlauf der Seite, Tabellen im rollbaren Rahmen" % art, m)
            # Blockschaltbild (Anlage › Dokumente › Dokumentation erstellen): eigene Ansicht ohne Vorschau-Rahmen, am Handy ohne Überlauf der Seite
            pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-bsb"); pg.click('#dk-bsb [data-art="zentrale"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
            warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#bsb-svg svg"); warte(pg, "document.querySelector('#bsb-svg svg').getBoundingClientRect().width > 0")
            m = pg.evaluate("""() => [document.documentElement.scrollWidth, document.body.scrollWidth, document.documentElement.clientWidth,
              [...document.querySelectorAll('#haupt table')].filter(t => !t.closest('.kartenrahmen') && (() => { let e = t.parentElement; while (e && e.id !== 'haupt') { if (/auto|scroll/.test(getComputedStyle(e).overflowX)) return false; e = e.parentElement; } return true; })()).length]""")  # Tabellen als Karten (.kartenrahmen) stapeln sich am Handy und laufen nicht über
            L.pruefe(m[0] <= 390 and m[1] <= 390 and m[3] == 0, "blockschaltbild: bei 390 px kein Überlauf der Seite", m)
            pg.goto(U.host + "/#/dokument/" + wid); wende()
            kf = pg.evaluate("() => { const D = document.querySelector('#dk-vorschau').contentDocument; return [...D.querySelectorAll('header.dokkopf .kachel')].map(k => k.getBoundingClientRect().right <= D.documentElement.clientWidth + 1); }")
            L.pruefe(kf and all(kf), "Kopfkacheln bleiben im Bild", kf)
            # A7 – Zurück: Dokumentliste der Anlage
            pg.set_viewport_size({"width": 1280, "height": 950})
            pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.wait_for_selector("#dk-liste a[href*='#/dokument/']")
            pg.click("#dk-liste tbody tr >> nth=0 >> a"); warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#haupt [data-zurueck]")
            h = pg.locator("#haupt [data-zurueck]").get_attribute("href")
            L.pruefe(h == "#/anlage/a1/dokumente" and "zurueck=" in pg.evaluate("location.hash"), "aus der Dokumentliste der Anlage geöffnet: Zurück zur Dokumentliste", [h, pg.evaluate("location.hash")])
            pg.click("#haupt [data-zurueck]"); warte(pg, "location.hash === '#/anlage/a1/dokumente'")
            # A7 – Zurück: IBN › Dokumentation (neu erzeugt) und Phase eines Auftrags
            ph_dok = "#/auftrag/au9/phase-p96/dokumentation"
            pg.goto(U.host + "/" + ph_dok); pg.wait_for_selector("#dk-erzeugen [data-art]:not([disabled])")
            pg.click("#dk-erzeugen [data-art]:not([disabled]) >> nth=0"); warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#haupt [data-zurueck]")
            h = pg.locator("#haupt [data-zurueck]").get_attribute("href")
            L.pruefe(h == ph_dok, "neu in einer Auftragsphase erzeugt: Zurück zur Phase (Dokumentation)", [h, ph_dok])
            pg.click("#haupt [data-zurueck]"); warte(pg, "location.hash === %s" % __import__("json").dumps(ph_dok))
            pg.wait_for_selector("#dk-liste a[href*='#/dokument/']"); pg.click("#dk-liste tbody tr >> nth=0 >> a"); warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#haupt [data-zurueck]")
            L.pruefe(pg.locator("#haupt [data-zurueck]").get_attribute("href") == ph_dok, "aus der Dokumentliste der Phase geöffnet: Zurück zur Phase")
            pg.goto(U.host + "/#/ibn/p97/dokumentation"); pg.wait_for_selector("#dk-erzeugen [data-art]:not([disabled])")
            pg.click("#dk-erzeugen [data-art]:not([disabled]) >> nth=0"); warte(pg, "location.hash.startsWith('#/dokument/')"); pg.wait_for_selector("#haupt [data-zurueck]")
            h = pg.locator("#haupt [data-zurueck]").get_attribute("href")
            L.pruefe(h == "#/auftrag/-/phase-p97/dokumentation",   # 16.12.2026 (1.0b): Rahmen „Vorgang ohne Auftrag“
              "neu in IBN › Dokumentation erzeugt: Zurück zum Reiter Dokumentation", h)
        if teil("wiederherstellen"):
            # P1.2 (Auftrag 15.12.2026) – Änderung ohne Verbindung an einem inzwischen gelöschten Mangel: Konflikt mit „Eintrag wiederherstellen“
            def konto(login, name, rolle):
                req(U.host, "/api/benutzer", {"login": login, "name": name, "rolle": rolle, "passwort": "start12345"}, U.A)
                t = req(U.host, "/api/anmelden", {"login": login, "passwort": "start12345"})[1]["token"]
                req(U.host, "/api/passwort", {"alt": "start12345", "neu": PW[login]}, t)
            def anmelden(login):
                ctx = b.new_context(viewport={"width": 1280, "height": 950}); s = ctx.new_page(); s.fehler = []
                s.on("pageerror", lambda e: s.fehler.append("pageerror: %s" % e))
                s.goto(U.host); s.fill("#f-login", login); s.fill("#f-passwort", PW[login]); s.click("#anm button.primaer"); s.wait_for_selector("#haupt")
                return ctx, s
            def warte_sp(seite, bedingung):
                """warten, bis bedingung (JavaScript mit S = speicher.js) wahr ist – warte() aus ibn_helfer wartet nicht auf Promises"""
                import time
                from browser import TEST_ZEIT
                ende = time.time() + TEST_ZEIT / 1000
                while time.time() < ende:
                    if seite.evaluate("async () => { const S = await import('./js/speicher.js'); return !!(%s); }" % bedingung):
                        return True
                    time.sleep(0.1)
                raise TimeoutError("Bedingung nicht erfüllt: " + bedingung)
            konto("paula", "Paula Projekt", "Projektleiter"); konto("tom", "Tom Tech", "Techniker")
            U.sync(U.host, U.A, {"id": "mw1", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "text": "Melder verschmutzt", "status": "offen"}})
            cp, pp = anmelden("paula")
            warte_sp(pp, "S.hol('mw1')?.text === 'Melder verschmutzt'")
            cp.set_offline(True)
            v = U.hol(U.host, U.A, "mw1")["v"]
            U.sync(U.host, U.A, {"id": "mw1", "art": "mangel", "basis": v, "weg": True, "felder": {}})       # Administrator löscht am Server
            speichere(pp, "mangel", "mw1", {"text": "Melder gereinigt"})                                     # Projektleiterin ändert ohne Verbindung
            cp.set_offline(False)
            pp.evaluate("async () => (await import('./js/speicher.js')).abgleich()")
            warte_sp(pp, "S.hol('mw1') === null && !S.istLokal('mw1')")
            r = U.hostdb().execute("SELECT weg FROM daten WHERE id='mw1'").fetchone()
            L.pruefe(r and r[0] == 1, "Änderung ohne Verbindung belebt den gelöschten Mangel nicht", r)
            pp.goto(U.host + "/#/einstellungen/konflikte"); pp.wait_for_selector('#ab-konflikte [data-a="kfWiederherstellen"][data-ds="mw1"]')
            zeile = pp.locator('#ab-konflikte tr:has([data-ds="mw1"])')
            L.pruefe(zeile.count() == 1 and zeile.locator('[data-a="kfUebernehmen"]').count() == 0 and zeile.locator('[data-a="kfWiederherstellen"]').inner_text().strip() == "Eintrag wiederherstellen",
                     "Konfliktzeile: „Eintrag wiederherstellen“ statt „Verworfenen übernehmen“", zeile.count())
            ct, tp = anmelden("tom")
            tp.goto(U.host + "/#/einstellungen/konflikte"); tp.wait_for_selector("#haupt h2")
            warte(tp, "document.querySelector('#haupt h2')?.textContent.includes('Abgleich')")   # Techniker: der Abschnitt fehlt, die Adresse öffnet „Geräte & Abgleich“
            L.pruefe(tp.locator('[data-a="kfWiederherstellen"]').count() == 0 and tp.locator('#ein-abschnitte a[href="#/einstellungen/abgleich/konflikte"]').count() == 0, "Techniker: kein Abschnitt „Konflikte“, kein Knopf „Eintrag wiederherstellen“")
            ct.close()
            pp.click('#ab-konflikte [data-a="kfWiederherstellen"][data-ds="mw1"]'); ok(pp)
            warte_sp(pp, "S.hol('mw1')?.text === 'Melder gereinigt'")
            pp.evaluate("async () => (await import('./js/speicher.js')).abgleich()")
            warte_sp(pp, "!S.istLokal('mw1')")
            r = U.hostdb().execute("SELECT weg, d FROM daten WHERE id='mw1'").fetchone()
            L.pruefe(r and r[0] == 0 and "Melder gereinigt" in r[1], "nach dem Klick: Mangel am Server wieder sichtbar mit dem Text", r)
            kf = [z for z in req(U.host, "/api/konflikte", None, U.A)[1]["liste"] if z["datensatz"] == "mw1"]
            L.pruefe(not kf, "Konflikte des Mangels sind erledigt", kf)
            pp.goto(U.host + "/#/anlage/a1/maengel"); warte(pp, "document.body.innerText.includes('Melder gereinigt')")
            L.pruefe(True, "Mangel in der Oberfläche wieder sichtbar")
            # Anforderung am Einsatz, deren Termin anderswo gelöscht wurde: Bearbeiten legt einen neuen Termin an statt in den gelöschten zu schreiben
            pg.evaluate("""async () => { const S = await import('./js/speicher.js');
              S.speichere('termin', 'tw1', { anlage: 'a1', datum: '2027-01-10', art: 'Montage', notiz: 'Aufzug' }); S.loesche('tw1');
              S.speichere('einsatz', 'ew1', { anlage: 'a1', art: 'errichtung', datum: '2027-01-05', status: 'offen',
                anforderungen: [{ t: 'Aufzug', art: 'Ansteuerung', termin: '2027-01-10', terminId: 'tw1', status: 'offen' }] }); }""")
            pg.goto(U.host + "/#/einsatz/ew1"); pg.wait_for_selector('[data-a="esAfBearb"][data-i="0"]')
            pg.click('[data-a="esAfBearb"][data-i="0"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            e = hol(pg, "ew1"); tid = (e.get("anforderungen") or [{}])[0].get("terminId")
            L.pruefe(tid and tid != "tw1" and (hol(pg, tid) or {}).get("datum") == "2027-01-10" and hol(pg, "tw1") is None, "Anforderung mit gelöschtem Termin: neuer Termin, der gelöschte bleibt gelöscht", [tid, e.get("anforderungen")])
            L.pruefe(not pp.fehler, "keine Skriptfehler (Projektleiterin)", pp.fehler)
            cp.close()
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
