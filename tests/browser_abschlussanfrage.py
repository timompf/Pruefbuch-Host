"""Browsertest: Monteur fragt den Abschluss einer Inbetriebnahme beim Projektleiter an (30.12.2026, Entwurf 2026-12-30-ibn-abschluss-anfrage-design.md).
BILDER=<Ordner> legt Bilder ab. Aufruf: python tests/browser_abschlussanfrage.py"""
from ibn_helfer import *

L = Lauf("Abschluss anfragen")
BILDER = os.environ.get("BILDER")
X = "" if BILDER else " <b>x</b>"      # auf Bildern ohne die HTML-Probe
HEUTE = time.strftime("%Y-%m-%d")
E = lambda i, art, f: {"id": i, "art": art, "basis": 0, "felder": f}
ibn = lambda au, **m: dict({"art": "Inbetriebnahme", "jahr": int(HEUTE[:4]), "tage": [HEUTE], "datum": HEUTE, "status": "laufend", "techniker": ["Mia Montage"], "anlage": "a1", "auftrag": au}, **m)
auftrag = lambda nr, titel, **m: dict({"anlage": "a1", "anlagen": ["a1"], "nummer": nr, "titel": titel, "datum": HEUTE, "status": "Beauftragt", "kunde": "k1", "techniker": "Mia Montage"}, **m)
U = aufbauen(weitere=(E("a2", "anlage", {"objekt": "o1", "typ": "BMA", "name": "Lager", "anr": "4712"}),
                      E("au1", "auftrag", auftrag("26-0418", "Erweiterung Halle", projektleiter="Paula Plan")), E("p1", "pruefung", ibn("au1", bem="Schleife 1 geprüft, Zentrale läuft im Normalbetrieb.", abschlussBem="Lüftungsabschaltung noch nicht prüfbar")),
                      E("au2", "auftrag", auftrag("26-0431", "Neuanlage Lager", anlage="a2", anlagen=["a2"])), E("p2", "pruefung", ibn("au2", anlage="a2", ergebnis="x"))))
for l_, n, r in (("mia", "Mia Montage", "Monteur"), ("paula", "Paula Plan", "Projektleiter"), ("udo", "Udo Umsicht", "Projektleiter")):
    assert req(U.host, "/api/benutzer", {"login": l_, "name": n, "rolle": r, "passwort": "start12345"}, U.A)[0] == 200
    t_ = req(U.host, "/api/anmelden", {"login": l_, "passwort": "start12345"})[1]["token"]
    req(U.host, "/api/passwort", {"alt": "start12345", "neu": l_ + "geheim12"}, t_)


def bild(pg, name):
    if BILDER:
        pg.evaluate("() => document.querySelectorAll('.toast').forEach(x => x.remove())"); pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def seite(b, login, breite=1300, hoehe=900):
    handy = breite < 600
    pg = b.new_context(viewport={"width": breite, "height": hoehe}, has_touch=handy, is_mobile=handy, device_scale_factor=2 if BILDER else 1).new_page()
    pg.set_default_timeout(TEST_ZEIT or 12000); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", login + "geheim12"); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
    pg.evaluate("async () => { const m = await import('./js/speicher.js'); for (let i = 0; i < 300 && !m.hol('p2'); i++) await new Promise(r => setTimeout(r, 100)); }")
    return pg


def geh(pg, ziel, sel):
    pg.evaluate("z => { location.hash = z; }", "#/wiki"); pg.wait_for_timeout(150); pg.evaluate("z => { location.hash = z; }", ziel); pg.wait_for_selector(sel); pg.wait_for_timeout(250)


def abgleich(*S):
    for pg in S:
        pg.evaluate("async () => { const m = await import('./js/speicher.js'); await m.abgleich(); }"); ruhig(pg)


srv = lambda rid: next(e["d"] for e in req(U.host, "/api/sync?seit=0", None, U.A)[1]["eintraege"] if e["id"] == rid)
B1, B2 = "#/auftrag/au1/phase-p1/bericht", "#/auftrag/au2/phase-p2/bericht"
KN = "[...document.querySelectorAll('#iinhalt .knopfreihe .b')].map(x => x.textContent.trim())"
zu = lambda pg: warte(pg, "!document.querySelector('dialog[open]')")
try:
    with sync_playwright() as p:
        b = starten(p)
        m, q, u = seite(b, "mia", 390, 844), seite(b, "paula"), seite(b, "udo")
        # ---------------- Monteur am Handy fragt an
        geh(m, B1, "#ibab")
        L.pruefe("Abschluss anfragen" in m.evaluate(KN) and "Inbetriebnahme abschließen" not in m.evaluate(KN), "Monteur: „Abschluss anfragen“ statt „abschließen“", m.evaluate(KN))
        L.pruefe("Du kannst den Abschluss trotzdem anfragen" in m.inner_text("#ib-vorab"), "Kasten „Vor dem Abschließen“ nennt das Anfragen")
        m.click("[data-a=ibAbschliessen]"); m.wait_for_timeout(300); L.pruefe(m.locator("dialog[open]").count() == 0, "ohne Ergebnis kein Dialog")
        m.select_option("#ibab [data-k=ergebnis]", index=1);
        speichere(m, "auftrag", "au1", {"vo_t1": {"datum": HEUTE, "von": "00:01", "techniker": "Mia Montage", "vorgang": "p1"}})
        geh(m, B1, "#ibab"); m.click("[data-a=ibAbschliessen]"); m.wait_for_selector("dialog[open] #ab-hinweis")
        t = m.inner_text("dialog[open]"); L.pruefe("Paula Plan (Projektleiter) prüft und schließt ab." in t and "Noch offen" in t and "unbeantwortet" in t and "Hinweis an den Projektleiter *" in t, "Dialog nennt Projektleiter und offene Punkte", t)
        L.pruefe(m.input_value("#ab-hinweis") == "Lüftungsabschaltung noch nicht prüfbar", "Bemerkung zu den Meldern ist vorbelegt")
        bild(m, "1-anfragen-handy")
        m.fill("#ab-hinweis", " "); m.click("dialog[open] button[value=ok]"); m.wait_for_timeout(200)
        L.pruefe(m.locator("dialog[open]").count() == 1 and "Hinweis eintragen" in m.inner_text("dialog[open] .fehler"), "offene Punkte: Hinweis ist Pflicht")
        m.fill("#ab-hinweis", "Lüftungsabschaltung noch nicht prüfbar, Lüftungsbauer kommt am 08.01." + X); m.click('dialog[open] button[value="ok"]'); zu(m); m.wait_for_selector("#ab-kasten")
        t = m.inner_text("#ab-kasten"); L.pruefe("Abschluss angefragt" in t and "bei Paula Plan" in t and "kommt am 08.01." + X in t, "wartet: bei wem, wann, Hinweis (ohne HTML)", t)
        L.pruefe(m.inner_text(".phasenkopf .marke") == "Abschluss angefragt" and m.locator("#ibab :enabled").count() == 0 and m.evaluate(KN) == ["Anfrage zurückziehen"], "gesperrt, nur „Anfrage zurückziehen“", m.evaluate(KN))
        L.pruefe(m.locator("[data-a=ibVerwerfen], [data-a=ibSpaeter], .vo-knopf[data-q=pruefung]").count() == 0, "kein Abbrechen, keine Zeit")
        a = hol(m, "au1"); L.pruefe(a["vo_t1"].get("bis"), "die laufende Zeit vor Ort endet", a["vo_t1"])
        m.wait_for_selector("#ab-lokal", state="detached", timeout=20000); L.pruefe(m.locator("#ab-kasten").count() == 1, "nach dem Senden verschwindet „Wird noch gesendet“ von selbst")
        L.pruefe(m.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy ohne Überlauf"); bild(m, "2-wartet-handy")
        geh(m, "#/auftrag/au1/phase-p1/ueberblick", "#ab-gesperrt"); L.pruefe(m.locator("#iinhalt input:enabled, #iinhalt select:enabled").count() == 0, "andere Abschnitte gesperrt, mit Grund")
        geh(m, "#/auftrag/au1/phase-p1/pruefpunkte", "#ab-gesperrt"); L.pruefe(m.locator("#iinhalt [data-a]").count() == 0, "Prüfpunkte gesperrt")
        # ---------------- ohne Projektleiter am PC-Weg: zweite Anfrage
        geh(m, B2, "#ibab"); m.click("[data-a=ibAbschliessen]"); m.wait_for_selector("#ab-hinweis"); m.fill("#ab-hinweis", "Rest folgt")
        L.pruefe("Ein Projektleiter prüft und schließt ab." in m.inner_text("#ab-wer"), "ohne eingetragenen Projektleiter"); m.click('dialog[open] button[value="ok"]'); zu(m)
        # ---------------- Projektleiter
        abgleich(m, q, u); geh(q, "#/mein", "#mein-anfragen"); t = q.inner_text("#mein-anfragen")
        L.pruefe("Abschluss angefragt 2" in t and "26-0418 Erweiterung Halle" in t and "Mia Montage" in t and "heute" in t and "Lüftungsbauer" in t and t.count("ohne Projektleiter") == 1, "„Mein Bereich“ der Projektleiterin: beide Anfragen", t)
        bild(q, "3-mein-bereich-pc")
        geh(u, "#/mein", "#mein-anfragen"); t = u.inner_text("#mein-anfragen"); L.pruefe("26-0418" not in t and "26-0431" in t, "ein anderer Projektleiter sieht nur die ohne Projektleiter", t)
        L.pruefe(m.evaluate("async () => (await import('./js/abschlussanfrageui.js')).meinBereichKarten()") == "", "Monteur: keine Karte zum Entscheiden")
        q.click("#mein-anfragen a >> nth=0"); q.wait_for_selector("#ab-kasten"); t = q.inner_text("#ab-kasten")
        L.pruefe("Mia Montage fragt den Abschluss an" in t and "Lüftungsbauer" in t and q.evaluate(KN)[-2:] == ["Zurückgeben", "Inbetriebnahme abschließen"], "Bericht: wer fragt, zwei Knöpfe", (t, q.evaluate(KN)))
        L.pruefe(q.locator("#ibab select:enabled").count() == 1, "die Projektleiterin kann ergänzen"); bild(q, "4-entscheiden-pc")
        q.click("[data-a=ibZurueckgeben]"); q.wait_for_selector("#ab-bem"); q.click('dialog[open] button[value="ok"]'); q.wait_for_timeout(200)
        L.pruefe(q.locator("dialog[open]").count() == 1, "Zurückgeben braucht eine Bemerkung"); q.fill("#ab-bem", "Bitte Melder 7/2 noch einmal auslösen."); bild(q, "5-zurueckgeben-pc"); q.click('dialog[open] button[value="ok"]'); zu(q)
        # ---------------- zurück beim Monteur
        abgleich(q, m); geh(m, "#/mein", "#mein-zurueckgegeben"); t = m.inner_text("#mein-zurueckgegeben"); L.pruefe("Melder 7/2" in t and "Paula Plan" in t, "Monteur sieht die Rückgabe in „Mein Bereich“", t); bild(m, "6-mein-bereich-handy")
        m.click("#mein-zurueckgegeben a"); m.wait_for_selector("#ab-kasten"); L.pruefe("Zurückgegeben von Paula Plan" in m.inner_text("#ab-kasten") and "Erneut anfragen" in m.evaluate(KN) and m.locator("#ibab select:enabled").count() == 1, "läuft weiter: „Erneut anfragen“", m.evaluate(KN))
        L.pruefe(m.inner_text(".phasenkopf .marke") in ("läuft", "pausiert"), "Stand wieder läuft bzw. pausiert"); bild(m, "7-zurueckgegeben-handy")
        # ---------------- ohne Verbindung erneut anfragen und zurückziehen
        m.context.set_offline(True); m.click("[data-a=ibAbschliessen]"); m.wait_for_selector("#ab-hinweis"); m.click('dialog[open] button[value="ok"]'); zu(m); m.wait_for_selector("#ab-lokal")
        L.pruefe("noch gesendet" in m.inner_text("#ab-kasten"), "ohne Verbindung: „Wird noch gesendet“")
        m.click("[data-a=ibZurueckziehen]"); warte(m, "!document.querySelector('#ab-kasten')"); L.pruefe("Abschluss anfragen" in m.evaluate(KN), "zurückgezogen: wieder frei", m.evaluate(KN))
        m.click("[data-a=ibAbschliessen]"); m.wait_for_selector("#ab-hinweis"); m.click('dialog[open] button[value="ok"]'); zu(m)
        m.context.set_offline(False); abgleich(m, u); d = srv("p1"); L.pruefe(d["ab_anfrage"]["von"] == "Mia Montage" and (d.get("ab_antwort") or {}).get("zu") != d["ab_anfrage"]["id"], "nach dem Abgleich am Server offen", d.get("ab_antwort"))
        # ---------------- Vertretung schließt ab, Rücknahme kommt zu spät
        m.context.set_offline(True)
        L.pruefe(srv("a1").get("firmware") is None and not [x for x in liste(u, "mangel")], "vor dem Abschluss: Anlage unverändert, keine Mängel")
        geh(u, B1, "#ab-kasten"); u.click("[data-a=ibAbschliessen]"); u.wait_for_selector("dialog[open]"); u.click('dialog[open] button[value="ok"]'); u.wait_for_selector("#ab-verlauf")
        t = u.inner_text("#ab-verlauf"); L.pruefe("angefragt von Mia Montage" in t and "abgeschlossen von Udo Umsicht" in t, "ein anderer Projektleiter schließt ab; beides steht dort", t); bild(u, "8-abgeschlossen-pc")
        abgleich(u); geh(m, B1, "#ab-kasten"); m.click("[data-a=ibZurueckziehen]"); m.wait_for_timeout(300); m.context.set_offline(False); abgleich(m, m); L.pruefe(srv("p1")["status"] == "abgeschlossen" and srv("p1")["ab_antwort"]["art"] == "abgeschlossen", "Rücknahme zu spät: der Abschluss gilt")
        geh(m, "#/mein", "#mein-schonzu"); L.pruefe("Udo Umsicht hat abgeschlossen" in m.inner_text("#mein-schonzu"), "Monteur bekommt den Hinweis", m.inner_text("#mein-schonzu"))
        # ---------------- Rechteverwaltung
        c = b.new_page(viewport={"width": 1300, "height": 950}); c.goto(U.host); c.fill("#f-login", "admin"); c.fill("#f-passwort", PW["admin"]); c.click("#anm button.primaer"); c.wait_for_selector("#haupt"); ruhig(c)
        c.goto(U.host + "/#/einstellungen/benutzer/rechte"); c.wait_for_timeout(1500)
        if c.locator("[data-c=rvAbschluss]").count():
            s = c.locator("[data-c=rvAbschluss]"); L.pruefe(s.count() == 2 and s.nth(0).input_value() == "anfrage" and s.nth(1).input_value() == "selbst", "Rechte: Monteur auf Anfrage, Techniker selbst")
            s.nth(0).scroll_into_view_if_needed(); bild(c, "9-rechte-pc"); s.nth(0).select_option("selbst"); ruhig(c); L.pruefe(srv("rollenrechte")["Monteur"]["abschluss"] == "selbst", "Rolle umgestellt")
            abgleich(m); speichere(m, "pruefung", "p2", {"ab_antwort": {"zu": srv("p2")["ab_anfrage"]["id"], "art": "zurueckgezogen", "zeit": HEUTE, "hinweis": ""}}); geh(m, B2, "#ibab")
            L.pruefe("Inbetriebnahme abschließen" in m.evaluate(KN), "Monteur mit „selbst“ schließt ab", m.evaluate(KN))
        else:
            L.pruefe(False, "Seite Rechte gefunden", c.inner_text("#haupt")[:300])
        for n, s in (("Monteur", m), ("Projektleiterin", q), ("Vertretung", u)): L.pruefe(not s.fehler, "keine Seitenfehler: " + n, s.fehler)
        b.close()
finally:
    U.ende()
L.ende()
