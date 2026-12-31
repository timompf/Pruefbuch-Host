"""Browsertest „Seite springt beim Abgleich“ (30.12.2026): Zeichnet ein Abgleich die Seite neu, bleibt die Melder-Matrix am Handy stehen –
auch wenn darüber etwas dazukommt. Solange der Finger wischt oder die Seite ausrollt, wird nicht neu gezeichnet, danach schon.
Aufruf: python3 tests/browser_springen.py   (Server im Temp-Ordner über tests/ibn_helfer.py)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, starten, sync_playwright, req, warte, PW

L = Lauf("Springen beim Abgleich")
GR = [{"id": "g%d" % i, "mg": i, "typ": "auto", "art": "ORM", "text": "Bereich %d" % i, "ring": "1", "melder": [{"nr": n} for n in range(1, 13)]} for i in range(10, 60)]
U = aufbauen({"gruppen": GR}, weitere=[{"id": "p1", "art": "pruefung", "basis": 0, "felder": {"art": "Wartung", "anlage": "a1", "status": "laufend", "datum": "2026-12-30", "jahr": 2026, "quartal": 4}}])
OBEN = "mg => Math.round(document.querySelector(`#pr-matrix .mzeile[data-mg=\"${mg}\"]`).getBoundingClientRect().top)"


def fern(rid, art, felder):
    """Änderung eines Kollegen über den Server"""
    v = req(U.host, "/api/daten/" + rid, None, U.A)[1].get("v", 0)
    U.sync(U.host, U.A, {"id": rid, "art": art, "basis": v, "felder": felder})


try:
    with sync_playwright() as p:
        b = starten(p); c = b.new_context(viewport={"width": 390, "height": 800}, has_touch=True, is_mobile=True)
        pg = c.new_page(); fehler = []; pg.on("pageerror", lambda e: fehler.append(str(e)))
        pg.goto(U.host); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", PW["admin"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
        pg.goto(U.host + "/#/pruefung/p1/melder"); pg.wait_for_selector("#pr-matrix .mzeile[data-mg='30']"); pg.wait_for_timeout(1500)
        cdp = c.new_cdp_session(pg)
        finger = lambda art, y=None: cdp.send("Input.dispatchTouchEvent", {"type": art, "touchPoints": [] if y is None else [{"x": 200, "y": y}]})
        merke = lambda: pg.evaluate("() => { window.ALT = document.querySelector('#pr-matrix'); }")
        abgleich = lambda: pg.evaluate("async () => { await (await import('./js/speicher.js')).abgleich(); }")
        neu = "window.ALT !== document.querySelector('#pr-matrix') && !!document.querySelector('#pr-matrix .mzeile')"
        rolle = lambda mg: (pg.evaluate("mg => scrollTo(0, document.querySelector(`#pr-matrix .mzeile[data-mg=\"${mg}\"]`).getBoundingClientRect().top + scrollY - 300)", mg), pg.wait_for_timeout(700))

        # ---------- 1. Der Kollege legt darüber drei Meldegruppen an
        rolle(30); y0 = pg.evaluate(OBEN, 30); merke()
        fern("a1", "anlage", {"gruppen": [{**GR[0], "id": "n%d" % i, "mg": i, "text": "Neu %d" % i} for i in (1, 2, 3)] + GR}); abgleich()
        warte(pg, neu); pg.wait_for_timeout(900); y1 = pg.evaluate(OBEN, 30)
        L.pruefe(pg.locator("#pr-matrix .mzeile[data-mg='2']").count() == 1, "neue Gruppen des Kollegen stehen in der Matrix")
        L.pruefe(abs(y1 - y0) <= 2, "Gruppe im Blick bleibt an ihrer Stelle, wenn darüber Gruppen dazukommen", [y0, y1])

        # ---------- 2. Wischen: kein Neuzeichnen unter dem Finger, danach schon
        rolle(30); merke(); finger("touchStart", 600)
        for y in range(590, 440, -10): finger("touchMove", y)
        fern("p1", "pruefung", {"m_30": {"1": {"e": "ok", "ts": "2026-12-30T08:01:00", "pos": 1}}}); abgleich(); pg.wait_for_timeout(1500)
        L.pruefe(not pg.evaluate(neu), "Finger auf dem Bildschirm: die Matrix wird nicht neu gezeichnet")
        y0 = pg.evaluate(OBEN, 30)
        finger("touchMove", 430); pg.wait_for_timeout(100); finger("touchMove", 420); pg.wait_for_timeout(300); finger("touchEnd")      # ohne Schwung
        warte(pg, neu); warte(pg, "document.querySelector('#pr-matrix .mz[data-k=\"30/1\"]').dataset.z === 'ok'")
        L.pruefe(True, "nach dem Loslassen kommt der Stand des Kollegen")
        pg.wait_for_timeout(700); y1 = pg.evaluate(OBEN, 30)
        L.pruefe(-40 <= y1 - y0 <= -10, "Seite steht da, wohin der Finger sie geschoben hat", [y0, y1])

        # ---------- 3. Wischen während des Neuzeichnens: die gemerkte Stelle gilt nicht mehr
        rolle(40); y0 = pg.evaluate("scrollY")
        pg.evaluate("""async () => { const k = await import('./js/kern.js'); k.UI.neuZeichnen();      // im selben Zug, vor dem nächsten Bild: Finger schiebt weiter
            dispatchEvent(new Event('touchstart')); scrollBy(0, 120); setTimeout(() => dispatchEvent(new Event('touchend')), 200); }"""); pg.wait_for_timeout(400)
        y1 = pg.evaluate("scrollY"); L.pruefe(abs(y1 - y0 - 120) <= 2, "neue Lage bleibt, wenn der Benutzer während des Neuzeichnens weiterrollt", [y0, y1])

        # ---------- 4. Ganz oben bleibt oben
        pg.evaluate("scrollTo(0, 0)"); pg.wait_for_timeout(700); merke()
        fern("p1", "pruefung", {"m_31": {"1": {"e": "ok", "ts": "2026-12-30T08:02:00", "pos": 2}}}); abgleich(); warte(pg, neu); pg.wait_for_timeout(700)
        L.pruefe(pg.evaluate("scrollY") == 0, "Seite am Anfang bleibt am Anfang", pg.evaluate("scrollY"))
        L.pruefe(not fehler, "keine Seitenfehler", fehler)
        b.close()
finally:
    U.ende()
L.ende()
