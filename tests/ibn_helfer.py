"""Gerüst für die Browsertests der Version 1.7.0 (Inbetriebnahme als Arbeitsplatz, Aufträge, Pläne, Messungen, Dokumente):
Server in einem Temp-Ordner (wie tests/sicherheit_test.py), Administrator, Kunde/Objekt/Anlage a1 mit MG 1 (Melder 1–3), Browser angemeldet.
Daten liest der Test über die Seite selbst (speicher.js) oder über die API des Servers."""
import os, sys, json, time, re
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW
from vorgang_hilfe import waehle
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "helfer"))
from browser import starten, TEST_ZEIT   # gemeinsamer Browser-Helfer (Chrome-Schalter, Wartezeit aus TEST_ZEIT)

HIER = os.path.dirname(os.path.abspath(__file__))


class Lauf:
    def __init__(self, titel):
        self.titel, self.fehler, self.n = titel, [], 0

    def gut(self, t):
        self.n += 1; print("  ok  " + t)

    def pruefe(self, bed, t, zeig=None):
        if bed:
            self.gut(t)
        else:
            self.fehler.append(t + (" → %r" % (zeig,) if zeig is not None else "")); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])

    def ende(self):
        print("%s: %d bestanden, %d Fehler" % (self.titel, self.n, len(self.fehler)))
        for f in self.fehler:
            print("   - " + f)
        sys.exit(1 if self.fehler else 0)


def aufbauen(anlage=None, weitere=()):
    """Server starten, Administrator einrichten, Kunde k1/Objekt o1/Anlage a1 (BMA, MG 1 mit Meldern 1–3)."""
    U = Umgebung(); U.start_host()
    U.tok["admin"] = req(U.host, "/api/einrichten", {"login": "admin", "name": "Ada Admin", "passwort": PW["admin"]})[1]["token"]
    a = {"objekt": "o1", "typ": "BMA", "name": "BMZ Halle", "anr": "4711", "hersteller": "Hekatron", "modell": "Integral",
         "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur EG", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}, {"nr": 3}]}],
         "netz": [{"id": "n1", "ort": "BMZ", "ah": "12", "anz": "2"}]}
    a.update(anlage or {})
    U.sync(U.host, U.A, {"id": "k1", "art": "kunde", "basis": 0, "felder": {"name": "Musterbau GmbH", "nr": "1001", "strasse": "Hauptstr. 1", "plz": "30159", "ort": "Hannover", "fz": "2"}},
           {"id": "o1", "art": "objekt", "basis": 0, "felder": {"name": "Musterbau Halle", "kunde": "k1", "strasse": "Werkweg 5", "plz": "30159", "ort": "Hannover"}},
           {"id": "a1", "art": "anlage", "basis": 0, "felder": a}, *weitere)
    return U


def browser(U, p, breite=1300, zusatz=()):
    """Chrome über tests/helfer/browser.py starten (zusatz: weitere Chrome-Schalter), angemeldet als Administrator"""
    b = starten(p, *zusatz)   # setzt auch die Wartezeit von expect (TEST_ZEIT; GitHub Actions: 20000)
    pg = b.new_page(viewport={"width": breite, "height": 950})
    pg.fehler = []
    pg.on("pageerror", lambda e: pg.fehler.append("pageerror: %s" % e))
    pg.on("dialog", lambda d: d.accept())
    pg.goto(U.host); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", PW["admin"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
    # erster Abgleich: Kommt er auf langsamen Rechnern spät, zeigt die Seite „Anlage nicht gefunden“ (auch eine h1) und Dokumente ohne Rahmen der Anlage
    # (kein wait_for_function: das wertet das Promise einer async-Funktion sofort als „wahr“)
    da = pg.evaluate("async () => { const m = await import('./js/speicher.js'); for (let i = 0; i < 300 && !m.hol('a1'); i++) await new Promise(r => setTimeout(r, 100)); return !!m.hol('a1'); }")
    assert da, "Anlage a1 kam nicht mit dem ersten Abgleich"
    return b, pg


def hol(pg, rid):
    return pg.evaluate("async id => { const m = await import('./js/speicher.js'); return JSON.parse(JSON.stringify(m.hol(id))); }", rid)


def liste(pg, art):
    return pg.evaluate("async art => { const m = await import('./js/speicher.js'); return JSON.parse(JSON.stringify(m.liste(art))); }", art)


def speichere(pg, art, rid, felder):
    return pg.evaluate("async ([art, id, f]) => { const m = await import('./js/speicher.js'); const r = m.speichere(art, id, f); (await import('./js/kern.js')).UI.neuZeichnen(); return r; }", [art, rid, felder])


def unterschrift_spaeter(pg, warten=4000):
    """Lastenheft 16.12.2026 (2.8): Nach dem Abschluss einer Prüfung fragt das Programm nach der Unterschrift – im Test später nachholen."""
    try:
        pg.wait_for_selector("dialog[open] #sigc", timeout=warten)
        pg.locator("dialog[open] [data-zu]").last.click(); pg.wait_for_selector("dialog[open] #sigc", state="detached")
    except Exception:
        pass


def daten_auf(pg):
    """Übersicht des Auftrags: eingeklappte Auftragsdaten öffnen (seit 29.12.2026)"""
    pg.wait_for_selector("#au-details")
    if not pg.evaluate("document.querySelector('#au-details').open"): pg.click("#au-details > summary")
    pg.wait_for_selector("#au-daten")


def ok(pg):
    # Lastenheft 16.12.2026 (1.9): eine IBN an einer Anlage ohne Zentrale verlangt Hersteller und Typ – „Starten“ ist bis dahin gesperrt
    if pg.locator("dialog[open] #ib-zentrale").count() and pg.locator("dialog[open] button[value=ok]").last.is_disabled(): zentrale_waehlen(pg)
    pg.locator("dialog[open] button[value=ok]").last.click()


def zentrale_waehlen(pg, hersteller="Esser", typ=None):
    """Im Dialog „Inbetriebnahme starten“ Hersteller und Zentralentyp setzen (erster Katalogtyp des Herstellers, sonst Freitext)"""
    pg.locator('dialog[open] [data-k="zhersteller"]').fill(hersteller) if pg.locator('dialog[open] input[data-k="zhersteller"]').count() else pg.select_option('dialog[open] [data-k="zhersteller"]', label=hersteller)
    pg.locator('dialog[open] [data-k="zhersteller"]').dispatch_event("change")
    t = typ or pg.evaluate("""() => { const s = document.querySelector('dialog[open] [data-k="ztyp"]'); const o = s && [...((s.dataset.liste ? document.getElementById(s.dataset.liste) : s).options)].map(x => x.value).find(v => v && !v.startsWith('\\u0001')); return o || ''; }""")
    if t:
        f = pg.locator('dialog[open] [data-k="ztyp"]')
        if f.evaluate("e => e.tagName") == "SELECT": pg.select_option('dialog[open] [data-k="ztyp"]', t)
        else: f.fill(t)
        f.dispatch_event("change")
    else:
        pg.locator('dialog[open] [data-k="ztypfrei"]').fill("Testzentrale"); pg.locator('dialog[open] [data-k="ztypfrei"]').dispatch_event("input")
    return t or "Testzentrale"


def ibn_starten(pg, aid="a1", url=None):
    """IBN über die Oberfläche der Anlage starten → Kennung der Prüfung."""
    for _ in range(100):   # Anlage geladen (sonst öffnet ibnStarten keinen Dialog)
        if pg.evaluate("async aid => !!(await import('./js/speicher.js')).hol(aid)", aid):
            break
        time.sleep(0.1)
    pg.evaluate("async aid => { const m = await import('./js/ibn.js'); m.ibnStarten(aid); }", aid)
    pg.wait_for_selector("dialog[open]")
    if pg.locator("dialog[open] #ib-zentrale").count():   # Lastenheft 16.12. (1.9): Anlage ohne Zentrale → Hersteller und Typ sind Pflicht
        zentrale_waehlen(pg)
    ok(pg)
    warte(pg, "location.hash.startsWith('#/ibn/') || location.hash.includes('/phase-')")   # 1.9.0: IBN mit Auftrag öffnet als Phasenreiter
    return pg.evaluate("location.hash.includes('/phase-') ? location.hash.split('phase-')[1].split('/')[0] : location.hash.split('/')[2]")


def eigene_liste(pg, gruppe, punkte):
    """Checklisten-Editor (Einstellungen): alle Gruppen entfernen und eine neue mit punkte = [(Kennzeichen, Text, Normbezug)] anlegen"""
    while pg.locator('[data-a="ceGWeg"]').count():
        n = pg.locator('[data-a="ceGWeg"]').count(); pg.locator('[data-a="ceGWeg"]').first.click(); pg.locator("dialog[open] button[value=ok]").click()
        pg.wait_for_function("n => document.querySelectorAll('[data-a=ceGWeg]').length < n", arg=n)
    pg.click('[data-a="ceGNeu"]'); pg.wait_for_selector(".ketitel"); pg.wait_for_timeout(100); pg.fill(".ketitel", gruppe)
    for i, (kat, text, norm) in enumerate(punkte):
        if i: pg.click('[data-a="ceNeu"]'); pg.wait_for_selector('.ck-block textarea[data-p="%d"]' % i); pg.wait_for_timeout(100)
        z = '[data-p="%d"][data-f="%%s"]' % i
        pg.fill(z % "text", text); pg.select_option(z % "kat", kat); pg.fill(z % "norm", norm)


def warte(pg, ausdruck, timeout=None):
    """Wartet, bis ausdruck (JavaScript) im Browser wahr ist. Ersatz für wait_for_function: die Oberfläche verbietet eval (CSP).
    Ohne timeout: TEST_ZEIT (ms)."""
    timeout = timeout or TEST_ZEIT
    ende = time.time() + timeout / 1000
    while time.time() < ende:
        if pg.evaluate("() => !!(%s)" % ausdruck):
            return True
        time.sleep(0.1)
    raise TimeoutError("Bedingung nicht erfüllt: " + ausdruck)


def reiter(pg, sel):
    """Reiter einer Leiste anklicken, auch wenn leiste.js ihn in „Mehr ▾“ verschoben hat (schmaler Bildschirm, breitere Schrift
    auf GitHub Actions): dann zuerst „Mehr“ öffnen. Zeichnet ein Abgleich die Leiste dazwischen neu (Reiter wieder im
    geschlossenen „Mehr“), wird erneut geöffnet und geklickt."""
    ende = time.time() + TEST_ZEIT / 1000
    while True:
        pg.wait_for_selector(sel, state="attached")
        try:
            pg.locator(sel).evaluate("e => { const d = e.closest('details.mehr:not([open])'); if (d) d.open = true; }")
            pg.click(sel, timeout=2000)
            return
        except Exception:
            if time.time() > ende:
                raise


def ruhig(pg, timeout=None):
    """Wartet, bis kein Abgleich läuft und nichts mehr auf das Senden wartet (danach zeichnet kein Abgleich die Seite im Hintergrund neu)."""
    ende = time.time() + (timeout or TEST_ZEIT) / 1000
    while time.time() < ende:
        if pg.evaluate("async () => { const m = await import('./js/speicher.js'); return !m.S.laeuft && !m.S.offen; }"):
            return True
        time.sleep(0.1)
    raise TimeoutError("Abgleich kommt nicht zur Ruhe")


RUHE_JS = """async still => {
  const w = window;
  if (!w.__sbBeob) {
    w.__sbZuletzt = performance.now();
    w.__sbBeob = new MutationObserver(() => { w.__sbZuletzt = performance.now(); });
    w.__sbBeob.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    document.addEventListener('scroll', () => { w.__sbZuletzt = performance.now(); }, true);   // sanftes Rollen ändert kein DOM, zählt aber als Bewegung
  }
  if (w.__sbNeu) { w.__sbZuletzt = performance.now(); w.__sbNeu = false; }
  const m = await import('./js/speicher.js');
  const bilder = [...document.images].every(i => i.complete);
  return !m.S.laeuft && !m.S.offen && bilder && performance.now() - (w.__sbZuletzt || 0) >= still;
}"""


def ruhe(pg, still=150, timeout=None):
    """Ersatz für feste Wartezeiten nach einer Aktion: wartet, bis kein Abgleich läuft, nichts auf das Senden wartet,
    alle Bilder geladen sind und die Seite still ms lang unverändert blieb und nichts rollte (gemessen ab dem Aufruf, nie kürzer als still)"""
    ende = time.time() + (timeout or TEST_ZEIT) / 1000
    pg.evaluate("() => { window.__sbNeu = true; }")
    while time.time() < ende:
        try:
            if pg.evaluate(RUHE_JS, still):
                return True
        except Exception as e:                     # Seite wechselt gerade (Navigation): nochmals versuchen
            if "context was destroyed" not in str(e) and "navigation" not in str(e).lower():
                raise
        time.sleep(0.05)
    raise TimeoutError("Seite kommt nicht zur Ruhe")


def box(pg, loc, timeout=None):
    """bounding_box() erst, wenn die Seite ruht und das Element sichtbar ist: nach einem Neuzeichnen lädt z. B. das Planbild neu,
    die Fläche ist dann kurz 0 hoch und Playwright liefert None. Wartet, statt mit None weiterzurechnen."""
    ende = time.time() + (timeout or TEST_ZEIT) / 1000
    while time.time() < ende:
        ruhe(pg)
        b = loc.bounding_box()
        if b and b["width"] > 0 and b["height"] > 0:
            return b
        time.sleep(0.1)
    raise TimeoutError("Element nicht sichtbar: %s" % loc)


def stabil(pg, ausdruck, timeout=None):
    """Wartet, bis der Wert von ausdruck (JavaScript) über drei Abfragen im Abstand von 100 ms gleich bleibt (z. B. sanftes Rollen); liefert ihn"""
    ende, alt, n = time.time() + (timeout or TEST_ZEIT) / 1000, object(), 0
    while time.time() < ende:
        w = pg.evaluate("() => (%s)" % ausdruck); n = n + 1 if w == alt else 0; alt = w
        if n >= 2:
            return w
        time.sleep(0.1)
    raise TimeoutError("Wert kommt nicht zur Ruhe: " + ausdruck)


def steht(pg, sel, timeout=None):
    """Wartet, bis das Element sel nicht mehr durch Neuzeichnen ersetzt wird (dasselbe Element über drei Abfragen)"""
    return stabil(pg, "(() => { const e = document.querySelector(%r); return e ? (e.dataset.testKennung ||= String(Math.random())) : ''; })()" % sel, timeout)


FREI_JS = "async aid => { const m = await import('./js/anlage.js'); return m.ohneVorgangFreigeben(aid); }"
def technik_frei(pg, *aids):
    """Lastenheft 16.12.2026 (1.0): Anlagentechnik ist ohne Vorgang schreibgeschützt. Tests, die Dialoge der Anlagentechnik prüfen (nicht den Vorgang),
    geben die Anlage als Administrator frei („Ohne Vorgang ändern“, gilt für die Sitzung des Tabs)."""
    for aid in aids:
        for _ in range(200):   # Anlage geladen (Abgleich nach der Anmeldung)
            if pg.evaluate("async aid => !!(await import('./js/speicher.js')).hol(aid)", aid): break
            time.sleep(0.1)
        assert pg.evaluate(FREI_JS, aid), "Freigabe ohne Vorgang nur als Administrator: " + aid
    pg.evaluate("async () => { const k = await import('./js/kern.js'); k.UI.neuZeichnen(); }")


def ibn_zu(pg, schritt):
    """Schritt einer IBN öffnen (anlage, pruefung, schallmessung, dokumentation, abschluss, kopf …). Seit dem Lastenheft 16.12.2026 (1.0a) hat
    jede IBN einen (internen) Auftrag und liegt als Phasenreiter; app.js leitet #/ibn/<id>/<schritt> in den passenden Abschnitt um.
    So ist es gleich, ob der Abschnitt in der Leiste oder unter „Mehr ▾“ steht."""
    h = pg.evaluate("location.hash")
    m = re.search(r"phase-([^/?]+)", h) or re.search(r"#/ibn/([^/?]+)", h)
    assert m, "keine IBN offen: " + h
    pg.evaluate("h => { location.hash = h; }", "#/ibn/%s/%s" % (m.group(1), schritt))
    warte(pg, "!location.hash.startsWith('#/ibn/')"); pg.wait_for_selector("#ph-inhalt")
    if pg.evaluate("navigator.onLine"): ruhe(pg)   # ohne Netz bleiben Änderungen offen – ruhe() wartete vergeblich


def vorgang_offen(pg):
    """Wartet, bis eine gestartete Wartung bzw. IBN offen ist → ihre Kennung. Seit dem Lastenheft 16.12.2026 (1.0a) hat jeder Vorgang einen
    (internen) Auftrag und öffnet als Phasenreiter (#/auftrag/<au>/phase-<id>/…), früher als #/pruefung/<id> bzw. #/ibn/<id>."""
    warte(pg, "location.hash.includes('/phase-') || /^#\\/(ibn|pruefung)\\/[^/]+/.test(location.hash)")
    return pg.evaluate("location.hash.includes('/phase-') ? location.hash.split('phase-')[1].split('/')[0] : location.hash.split('/')[2]")


def steuer_uebernehmen(pg, wahl=None, alle="", oeffnen='#sg-vorschlag [data-a="sgUebernehmen"]'):
    """Geführter Import der Steuerungen (30.12.2026): öffnen, je Vorschlag zuordnen (wahl = {vid: "neu" | "ignorieren" | "zu:<id>"}), Unterschiede (alle = "eigen" | "datei"), übernehmen."""
    pg.click(oeffnen); pg.wait_for_selector("dialog[open] #si .nd-frage")
    for vid, w in (wahl or {}).items(): pg.select_option(f'dialog[open] [data-si="ziel"][data-id="{vid}"]', w)
    for _ in range(3):
        if alle and pg.locator('dialog[open] [data-si="alle"]').count(): pg.click(f'dialog[open] [data-si="alle"][data-w="{alle}"]')
        fertig = pg.inner_text("dialog[open] footer .primaer") == "Übernehmen"
        pg.click("dialog[open] footer .primaer")
        if fertig: break
    pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
