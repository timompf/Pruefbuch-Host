"""Pläne, Dokumente und Fotos zoomen und bewegen (30.12.2026, Entwurf 2026-12-30-zoom-ansichten-design.md): Maus am PC, echte Berührungen am Handy.
Aufruf: python tests/browser_zoom.py [pc|handy]   (BILDER=<Ordner> legt Bildschirmfotos ab)"""
import os, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, speichere, ruhe, sync_playwright, HIER, PW

L = Lauf("Zoomen und Bewegen")
U = aufbauen()
TEILE = sys.argv[1:] or ["pc", "handy"]
BILDER = os.environ.get("BILDER")
PLAN_BILD = os.path.join(HIER, "beispieldaten", "plan_bild.png")
DATEI = """async ([name, kat, bezug, quer]) => { const c = document.createElement('canvas'); c.width = quer ? 1600 : 900; c.height = quer ? 1000 : 1400; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#333'; g.lineWidth = 6; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) g.strokeRect(60 + i * c.width / 5.5, 60 + j * c.height / 3.4, c.width / 6, c.height / 4);
  const b = await new Promise(r => c.toBlob(r, 'image/png')); return (await import('./js/speicher.js')).dateiAblegen({ anlage: 'a1', name, kat, bezug, blob: b }); }"""
FL = "#plan-popup .zoomflaeche"


def bild(pg, name):
    if BILDER:
        os.makedirs(BILDER, exist_ok=True); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def lage(pg, sel):
    return pg.evaluate("s => { const e = document.querySelector(s); return { l: e.scrollLeft, t: e.scrollTop, w: e.scrollWidth, h: e.scrollHeight, cw: e.clientWidth, ch: e.clientHeight }; }", sel)


class Finger:
    """Berührungen wie vom Bildschirm: der Browser rollt selbst, wenn das Programm ihn lässt"""
    def __init__(self, pg):
        self.c = pg.context.new_cdp_session(pg); self.pg = pg

    def _(self, art, punkte):
        self.c.send("Input.dispatchTouchEvent", {"type": art, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(punkte)]}); self.pg.wait_for_timeout(16)

    def zug(self, von, nach, schritte=10):
        self._("touchStart", [von])
        for i in range(1, schritte + 1):
            self._("touchMove", [(von[0] + (nach[0] - von[0]) * i / schritte, von[1] + (nach[1] - von[1]) * i / schritte)])
        self._("touchEnd", []); self.pg.wait_for_timeout(250)

    def zwei(self, m, d0, d1, versatz=(0, 0), schritte=10, vorher=0):
        """zwei Finger um m, Abstand d0 → d1, Mitte wandert um versatz; vorher: der erste Finger rollt schon so weit"""
        self._("touchStart", [(m[0] - d0 / 2, m[1] + vorher)])
        for i in range(1, 5):
            if vorher: self._("touchMove", [(m[0] - d0 / 2, m[1] + vorher * (1 - i / 4))])
        self._("touchStart", [(m[0] - d0 / 2, m[1]), (m[0] + d0 / 2, m[1])])
        for i in range(1, schritte + 1):
            f = i / schritte; d = d0 + (d1 - d0) * f; x, y = m[0] + versatz[0] * f, m[1] + versatz[1] * f
            self._("touchMove", [(x - d / 2, y), (x + d / 2, y)])
        self._("touchEnd", []); self.pg.wait_for_timeout(250)


def maus(pg, von, nach, schritte=5):
    """Ziehen mit der Maus in einem Rahmen ohne Skripte: pg.mouse.move wertet beim Ziehen in jedem Rahmen Skript aus und hängt dort"""
    c = pg.context.new_cdp_session(pg)
    for i in range(schritte + 2):
        f = min(i, schritte) / schritte; c.send("Input.dispatchMouseEvent", {"type": "mousePressed" if not i else "mouseReleased" if i > schritte else "mouseMoved", "x": von[0] + (nach[0] - von[0]) * f, "y": von[1] + (nach[1] - von[1]) * f, "button": "left", "buttons": 0 if i > schritte else 1, "clickCount": 1})
    c.detach(); pg.wait_for_timeout(50)


def mitte(pg, sel):
    r = pg.locator(sel).first.bounding_box(); return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2


def wert(pg, wo="#plan-popup"):
    return int(pg.inner_text(wo + " .zoomwert").replace("%", "").strip())


def popup(pg):
    pg.evaluate("async () => { (await import('./js/planpopup.js')).planPopup('a1', { melder: '1/2' }); }")
    pg.wait_for_selector("#plan-popup"); warte(pg, "document.querySelector('#pp-bild').naturalWidth > 0"); ruhe(pg)


def ansichten(pg, handy):
    n = "handy-" if handy else "pc-"
    F = Finger(pg) if handy else None
    # ---------------- Plan aus der Melder-Matrix
    pg.goto(U.host + "/#/anlage/a1"); ruhe(pg); popup(pg); g = lage(pg, FL)
    L.pruefe(g["w"] <= g["cw"] + 1 and g["h"] <= g["ch"] + 1 and wert(pg) == 100, n + "Plan-Fenster: beim Öffnen ist der ganze Plan zu sehen", g); bild(pg, n + "plan-ganz")
    s = pg.evaluate("() => { const e = document.querySelector('#plan-popup .dlg-inhalt'); return [e.scrollHeight, e.clientHeight, document.activeElement.id]; }"); L.pruefe(s[0] <= s[1] + 1 and s[2] == 'pp-flaeche', n + 'Plan-Fenster: Leiste und Plan passen ohne Rollen, Tasten wirken sofort', s)
    # breite Systemschrift: die Leiste bricht um, Leiste und Plan müssen trotzdem ohne Rollen passen (30.12.2026)
    weit = pg.add_style_tag(content="#plan-popup .zoomleiste .b{letter-spacing:.3em}#plan-popup footer .b{padding-top:22px;padding-bottom:22px}"); pg.wait_for_timeout(200)
    s = pg.evaluate("() => { const e = document.querySelector('#plan-popup .dlg-inhalt'), f = document.querySelector('#pp-flaeche'); return [e.scrollHeight, e.clientHeight, f.offsetHeight]; }"); L.pruefe(s[0] <= s[1] + 1 and s[2] >= 140, n + "Plan-Fenster: passt auch bei breiter Schrift ohne Rollen", s)
    weit.evaluate("e => e.remove()"); pg.wait_for_timeout(200)
    x, y = mitte(pg, FL)
    if handy:
        F.zwei((x, y), 80, 240); z = wert(pg); L.pruefe(200 < z < 400, "handy-Plan: zwei Finger zoomen", z)
        v = lage(pg, FL); F.zug((x + 60, y + 40), (x - 40, y - 40)); w = lage(pg, FL); L.pruefe(w["l"] > v["l"] + 40, "handy-Plan: ein Finger bewegt den Plan", [v, w])
        F.zwei((x, y), 100, 100, versatz=(70, 0)); u = lage(pg, FL); L.pruefe(abs(wert(pg) - z) < 8 and u["l"] < w["l"] - 40, "handy-Plan: zwei Finger schieben ohne zu zoomen", [w, u, wert(pg)])
        F.zwei((x, y), 80, 160, vorher=60); L.pruefe(wert(pg) > z * 1.5, "handy-Plan: zweiter Finger setzt auf, während der erste schon rollt", [z, wert(pg)])
        L.pruefe(pg.evaluate("visualViewport.scale") == 1, "handy-Seite selbst zoomt nicht mit")
    else:
        pg.mouse.move(x + 100, y); p0 = pg.evaluate("x => { const r = document.querySelector('#pp-inhalt').getBoundingClientRect(); return (x - r.left) / r.width; }", x + 100)
        for _ in range(6): pg.mouse.wheel(0, -100)
        ruhe(pg); z = wert(pg); p1 = pg.evaluate("x => { const r = document.querySelector('#pp-inhalt').getBoundingClientRect(); return (x - r.left) / r.width; }", x + 100)
        L.pruefe(z > 200 and abs(p0 - p1) < 0.02, "pc-Plan: Mausrad zoomt um den Punkt unter der Maus", [z, p0, p1])
        v = lage(pg, FL); pg.mouse.down(); pg.mouse.move(x - 50, y - 60, steps=6); pg.mouse.up(); w = lage(pg, FL)
        L.pruefe(abs(w["l"] - v["l"] - 150) < 3, "pc-Plan: Ziehen mit der Maus bewegt den Plan", [v, w])
        pg.keyboard.press("0"); L.pruefe(wert(pg) == 100, "pc-Plan: Taste 0 passt ein"); pg.keyboard.press("+"); L.pruefe(wert(pg) == 150, "pc-Plan: Taste + vergrößert")
        pg.mouse.dblclick(x, y); ruhe(pg); L.pruefe(wert(pg) == 100, "pc-Plan: Doppelklick geht zurück", wert(pg)); pg.mouse.dblclick(x, y); L.pruefe(wert(pg) == 300, "pc-Plan: Doppelklick zoomt hinein")
    h0 = pg.locator(FL).bounding_box()["height"]; pg.click('#plan-popup [data-pp="ziel"]'); ruhe(pg); bild(pg, n + "plan-melder")
    m = pg.locator("#plan-popup .hervorring").bounding_box(); f = pg.locator(FL).bounding_box()
    L.pruefe(abs(m["x"] + m["width"] / 2 - x) < 25 and abs(m["y"] + m["height"] / 2 - y) < 25 and m["width"] >= 28 and f["height"] == h0, n + "Plan: „Zum Melder“ holt den Marker groß in die Mitte, die Fläche bleibt gleich hoch", [m, f])
    if handy:
        vor = wert(pg); pg.set_viewport_size({"width": 780, "height": 390}); ruhe(pg); q = pg.locator("#plan-popup .hervorring").bounding_box(); mx, my = mitte(pg, FL); L.pruefe(wert(pg) == vor and abs(q["x"] + q["width"] / 2 - mx) < 25 and abs(q["y"] + q["height"] / 2 - my) < 25, "handy-Plan: Drehen behält Zoom und Ausschnitt", [q, mx, my]); bild(pg, "handy-quer-plan"); pg.set_viewport_size({"width": 390, "height": 780}); ruhe(pg)
    pg.click('#plan-popup [data-zoom="0"]'); L.pruefe(wert(pg) == 100 and pg.is_disabled('#plan-popup [data-zoom="-1"]'), n + "Plan: Einpassen"); pg.keyboard.press("Escape"); pg.wait_for_selector("#plan-popup", state="detached")
    # ---------------- Plan-Editor
    pg.goto(U.host + "/#/plan/zp1"); pg.wait_for_selector("#pl-svg"); warte(pg, "document.querySelector('#pl-bild').naturalWidth > 0"); ruhe(pg)
    if handy:
        pg.evaluate("document.querySelector('#pl-flaeche').scrollIntoView({ block: 'center' })"); ruhe(pg); a = mitte(pg, "#pl-flaeche"); F.zwei(a, 80, 240); ruhe(pg); v = lage(pg, "#pl-flaeche")
        a = mitte(pg, "#pl-flaeche"); F.zwei(a, 100, 100, versatz=(60, 0)); ruhe(pg); w = lage(pg, "#pl-flaeche"); L.pruefe(v["w"] > v["cw"] * 2 and w["l"] < v["l"] - 30, "handy-Plan-Editor: zwei Finger zoomen und schieben", [v, w])
    # ---------------- Blockschaltbild (gesperrt: ansehen geht trotzdem)
    pg.goto(U.host + "/#/dokument/zb1"); pg.wait_for_selector("#bsb-svg .bsbblatt svg"); ruhe(pg); pg.evaluate("document.querySelector('.bsbzoom').scrollIntoView()"); ruhe(pg); bz = lambda: int(pg.inner_text("#bsb-zoomwert").replace("%", "")); a = mitte(pg, "#bsb-svg")
    if handy:
        a = (a[0], pg.locator("#bsb-svg").bounding_box()["y"] + 120); F.zwei(a, 80, 200); z = bz(); L.pruefe(z > 180, "handy-Blockschaltbild: zwei Finger zoomen", z)
        v = lage(pg, "#bsb-svg"); F.zug((a[0] + 60, a[1]), (a[0] - 60, a[1])); L.pruefe(lage(pg, "#bsb-svg")["l"] > v["l"] + 50, "handy-Blockschaltbild: ein Finger bewegt")
        pg.click('[data-a="bsbZoom"][data-d="0"]'); ruhe(pg); g = lage(pg, "#bsb-svg"); L.pruefe(g["w"] <= g["cw"] + 1, "handy-Blockschaltbild: Einpassen zeigt die ganze Breite", [g, bz()])
    else:
        pg.mouse.move(*a); pg.keyboard.down("Control"); pg.mouse.wheel(0, -300); pg.keyboard.up("Control"); ruhe(pg); L.pruefe(bz() > 130, "pc-Blockschaltbild: Strg + Rad zoomt auch im gesperrten Dokument", bz())
        v = lage(pg, "#bsb-svg"); pg.mouse.down(); pg.mouse.move(a[0] - 90, a[1], steps=5); pg.mouse.up(); L.pruefe(lage(pg, "#bsb-svg")["l"] > v["l"] + 60, "pc-Blockschaltbild: Ziehen bewegt")
    bild(pg, n + "blockschaltbild")
    # ---------------- Protokoll auf der Seite
    pg.goto(U.host + "/#/pruefung/zw1"); pg.wait_for_selector("iframe.protokoll"); warte(pg, "document.querySelector('iframe.protokoll').contentDocument?.body?.innerText.includes('Prüfzeile 60')"); ruhe(pg); pg.evaluate("document.querySelector('.am-rahmen').scrollIntoView()"); ruhe(pg); bild(pg, n + "protokoll")
    D = "() => { const h = document.querySelector('iframe.protokoll').contentDocument.scrollingElement; return { l: h.scrollLeft, t: h.scrollTop, w: h.scrollWidth, cw: h.clientWidth }; }"; pz = lambda: wert(pg, ".am-rahmen"); a = mitte(pg, "iframe.protokoll")
    L.pruefe(pg.locator(".am-rahmen").count() == 1 and pz() == 100, n + "Protokoll: Zoomleiste über dem Blatt")
    if handy:
        a = (a[0], pg.locator("iframe.protokoll").bounding_box()["y"] + 200); F.zug((a[0], a[1] + 80), (a[0], a[1] - 60)); L.pruefe(pg.evaluate(D)["t"] > 60, "handy-Protokoll: ein Finger rollt", pg.evaluate(D))
        F.zwei(a, 80, 200); L.pruefe(pz() > 180 and pg.evaluate(D)["w"] > pg.evaluate(D)["cw"] * 1.7, "handy-Protokoll: zwei Finger zoomen", [pz(), pg.evaluate(D)])
        v = pg.evaluate(D); F.zug((a[0] + 60, a[1]), (a[0] - 60, a[1])); L.pruefe(pg.evaluate(D)["l"] > v["l"] + 50, "handy-Protokoll: ein Finger bewegt seitlich", [v, pg.evaluate(D)])
    else:
        pg.mouse.move(*a); pg.mouse.wheel(0, 200); ruhe(pg); L.pruefe(pg.evaluate(D)["t"] > 100 and pz() == 100, "pc-Protokoll: Rad ohne Strg rollt weiter")
        pg.keyboard.down("Control"); pg.mouse.wheel(0, -300); pg.keyboard.up("Control"); ruhe(pg); L.pruefe(pz() > 130, "pc-Protokoll: Strg + Rad zoomt", pz())
        v = pg.evaluate(D); maus(pg, a, (a[0] - 80, a[1] - 40)); w = pg.evaluate(D); L.pruefe(abs(w["l"] - v["l"] - 80) < 3 and abs(w["t"] - v["t"] - 40) < 3, "pc-Protokoll: vergrößert bewegt Ziehen das Blatt", [v, w])
    vor, zv = pg.evaluate(D), pz(); bild(pg, n + "protokoll-gross"); pg.evaluate("async () => (await import('./js/kern.js')).UI.neuZeichnen()"); ruhe(pg); pg.wait_for_timeout(300); nach = pg.evaluate(D)
    L.pruefe(pz() == zv and abs(nach["l"] - vor["l"]) < 4 and abs(nach["t"] - vor["t"]) < 4, n + "Protokoll: Neuzeichnen behält Zoom und Ausschnitt", [zv, pz(), vor, nach])
    pg.click('.am-rahmen [data-zoom="0"]'); L.pruefe(pz() <= 100 and pg.evaluate(D)["w"] <= pg.evaluate(D)["cw"] + 1, n + "Protokoll: Einpassen", pg.evaluate(D))
    # ---------------- Vorschau im Fenster
    pg.evaluate("async () => { const P = await import('./js/protokoll.js'); P.vorschau(P.seite('Probe', '<h1>Probe</h1><table>' + '<tr><td>Zeile</td><td>Wert</td></tr>'.repeat(80) + '</table>')); }"); pg.wait_for_selector("dialog.vorschau .zoomleiste"); ruhe(pg)
    pg.click('dialog.vorschau [data-zoom="1"]'); L.pruefe(wert(pg, "dialog.vorschau") == 150, n + "Vorschau-Fenster: Zoom"); bild(pg, n + "vorschau"); pg.locator("dialog.vorschau footer button").first.click(); pg.wait_for_selector("dialog.vorschau", state="detached")
    # ---------------- Bilddatei: eigenes Fenster statt neuer Seite
    for name, quer in (("Detail Brandabschnitt.png", True), ("Aushang.png", False)):
        fid = pg.evaluate(DATEI, [name, "Foto", "", quer]); offen = len(pg.context.pages)
        pg.evaluate("async ([id, name]) => { (await import('./js/dateifenster.js')).dateiZeigen({ id, name }); }", [fid, name]); pg.wait_for_selector("dialog.zoomfenster img"); ruhe(pg)
        g = lage(pg, "dialog.zoomfenster .zoomflaeche"); L.pruefe(g["w"] <= g["cw"] + 1 and g["h"] <= g["ch"] + 1 and len(pg.context.pages) == offen, n + "Bild „%s“: ganz zu sehen, im Fenster" % name, g); bild(pg, n + "bild-" + ("quer" if quer else "hoch"))
        a = mitte(pg, "dialog.zoomfenster .zoomflaeche")
        if handy: F.zwei(a, 80, 200)
        else: pg.mouse.move(*a); pg.mouse.wheel(0, -300)
        ruhe(pg); L.pruefe(wert(pg, "dialog.zoomfenster") > 130, n + "Bild: zoomt", wert(pg, "dialog.zoomfenster")); pg.keyboard.press("Escape"); pg.wait_for_selector("dialog.zoomfenster", state="detached")
    ueber = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); L.pruefe(ueber <= 0, n + "Seite läuft nicht über den Rand", ueber)


def laden(pg, n):
    """Plan ist noch nicht auf dem Gerät: Hinweis statt kaputtem Bild, danach erscheint er von selbst"""
    sichtbar = "s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).visibility === 'visible' && e.naturalWidth > 0; }"
    fid = "fspaet" + n.strip("-"); pid = "zp" + n.strip("-")
    speichere(pg, "plan", pid, {"anlage": "a1", "name": "Grundriss OG", "seiten": [fid], "ebenen": ["melder"]})
    speichere(pg, "marker", "m" + pid, {"plan": pid, "anlage": "a1", "seite": 1, "x": 0.5, "y": 0.5, "ebene": "melder", "ref": "1/9", "typ": "ORM", "darstellung": "symbol"})
    auf = lambda: (pg.evaluate("async m => { (await import('./js/planpopup.js')).planPopup('a1', { marker: m }); }", "m" + pid), pg.wait_for_selector("#plan-popup"))
    # langsam: erst „wird geladen“
    pg.goto(U.host + "/#/anlage/a1"); ruhe(pg); tor = []
    pg.route("**/api/dateien/" + fid, lambda r: tor.append(r)); auf(); warte(pg, "document.querySelector('.ladehinweis')?.dataset.grund === 'laedt'")
    L.pruefe("Der Plan wird geladen" in pg.inner_text(".ladehinweis") and not pg.evaluate(sichtbar, "#pp-bild") and not pg.locator("#pp-svg").is_visible() and pg.evaluate("document.querySelector('#plan-popup .zoomleiste').inert"), n + "Laden: „wird geladen“, kein Bild, keine Marker, Zoom gesperrt"); bild(pg, n + "laedt")
    # noch nicht am Server angekommen
    for r in tor: r.continue_()
    pg.unroute("**/api/dateien/" + fid); warte(pg, "document.querySelector('.ladehinweis')?.dataset.grund === 'unterwegs'"); bild(pg, n + "unterwegs")
    L.pruefe("noch nicht angekommen" in pg.inner_text(".ladehinweis"), n + "Laden: Datei liegt noch auf einem anderen Gerät", pg.inner_text(".ladehinweis"))
    if n.startswith("handy"): b = pg.locator(".ladehinweis button").bounding_box(); L.pruefe(b["height"] >= 44, "handy-Laden: Knopf ist groß genug", b)
    # ohne Verbindung
    pg.context.set_offline(True); pg.click(".ladehinweis [data-nochmal]"); warte(pg, "document.querySelector('.ladehinweis')?.dataset.grund === 'offline'"); L.pruefe("noch nicht auf diesem Gerät" in pg.inner_text(".ladehinweis"), n + "Laden: ohne Verbindung"); bild(pg, n + "offline")
    # Editor zeigt denselben Hinweis
    pg.keyboard.press("Escape"); pg.wait_for_selector("#plan-popup", state="detached"); pg.evaluate("p => { location.hash = '#/plan/' + p; }", pid); pg.wait_for_selector("#pl-flaeche .ladehinweis"); warte(pg, "document.querySelector('#pl-flaeche .ladehinweis').dataset.grund === 'offline'")
    L.pruefe(not pg.locator("#pl-svg").is_visible(), n + "Laden: Plan-Editor zeigt den Hinweis"); pg.locator("#pl-flaeche").scroll_into_view_if_needed(); bild(pg, n + "editor-offline")
    # Datei kommt an, Verbindung ist wieder da: erscheint von selbst
    hoch(fid)
    pg.evaluate("() => { const i = document.createElement('input'); i.id = 'tipp'; document.querySelector('#haupt').append(i); i.focus(); i.value = 'angefangen'; }")   # jemand tippt gerade in ein Feld der Seite
    pg.context.set_offline(False); warte(pg, "document.querySelector('#pl-bild')?.naturalWidth > 0 && !document.querySelector('.ladehinweis')", 20000)
    pg.wait_for_timeout(600); L.pruefe(pg.evaluate("document.querySelector('#tipp')?.value") == "angefangen", n + "Laden: angefangene Eingabe bleibt, wenn der Plan kommt")
    L.pruefe(pg.evaluate(sichtbar, "#pl-bild") and pg.locator("#pl-svg").is_visible(), n + "Laden: Plan erscheint ohne Neuladen, sobald er da ist")
    # Datei ist kein Bild
    kid = pg.evaluate("async () => (await import('./js/speicher.js')).dateiAblegen({ anlage: 'a1', name: 'kaputt.png', kat: 'Plan', bezug: '', blob: new Blob(['kein Bild'], { type: 'image/png' }) })")
    speichere(pg, "plan", pid, {"seiten": [kid]}); pg.goto(U.host + "/#/anlage/a1"); ruhe(pg); auf(); warte(pg, "document.querySelector('.ladehinweis')?.dataset.grund === 'kaputt'"); L.pruefe("lässt sich nicht anzeigen" in pg.inner_text(".ladehinweis"), n + "Laden: beschädigte Datei"); pg.keyboard.press("Escape"); pg.wait_for_selector("#plan-popup", state="detached")


def hoch(fid):
    r = urllib.request.Request(U.host + "/api/dateien?id=%s&anlage=a1&name=plan.png&kat=Plan" % fid, data=open(PLAN_BILD, "rb").read(), method="POST", headers={"Authorization": "Bearer " + U.tok["admin"], "Content-Type": "application/octet-stream"}); urllib.request.urlopen(r).read()


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        sid = pg.evaluate("""async b64 => { const b = await (await import('./js/speicher.js')).dateiAblegen({ anlage: 'a1', name: 'plan.png', kat: 'Plan', bezug: 'plan:zp1', blob: new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/png' }) }); return b; }""", __import__("base64").b64encode(open(PLAN_BILD, "rb").read()).decode())
        speichere(pg, "plan", "zp1", {"anlage": "a1", "name": "Grundriss EG", "seiten": [sid], "ebenen": ["melder", "messpunkt", "notiz"]})
        for ref, x, y in (("1/2", 0.62, 0.34), ("1/1", 0.2, 0.25), ("1/3", 0.4, 0.7)):
            speichere(pg, "marker", "zm" + ref.replace("/", "_"), {"plan": "zp1", "anlage": "a1", "seite": 1, "x": x, "y": y, "ebene": "melder", "ref": ref, "typ": "ORM", "darstellung": "symbol"})
        speichere(pg, "pruefung", "zw1", {"anlage": "a1", "art": "Wartung", "status": "abgeschlossen", "datum": "2026-12-01", "abgeschlossen": "2026-12-01", "jahr": 2026, "quartal": 4,
                  "protokoll": "<!DOCTYPE html><html lang='de'><head><meta charset='utf-8'><title>P</title><style>body{font:10pt sans-serif;margin:0;padding:12px}table{border-collapse:collapse;width:100%}td{border:1px solid #999;padding:3px}</style></head><body><h1>Wartungsprotokoll</h1><table>" + "".join("<tr><td>Prüfzeile %d</td><td>in Ordnung</td><td>ohne Bemerkung</td></tr>" % i for i in range(1, 61)) + "</table></body></html>"})
        pg.evaluate("""async () => { const SP = await import('./js/speicher.js'), a = SP.hol('a1'); const id = (await import('./js/bsbeditor.js')).bsbErzeugen(a, null, { kunde: 'Muster', objekt: 'Halle' }, 'zentrale', { fibs: 'gruppe', uv: true, teilnehmer: [], netz: [] });
          const d = SP.hol(id); SP.speichere('dokument', 'zb1', { anlage: 'a1', art: d.art, titel: d.titel, kopf: d.kopf, bild: d.bild, bloecke: d.bloecke, fertig: '2026-12-01' }); }""")
        ruhe(pg); fehler = pg.fehler
        if "pc" in TEILE: ansichten(pg, False); laden(pg, "pc-")
        if "handy" in TEILE:
            # ---------------- Handy: eigener Browser-Rahmen mit Berührung, gleiche Anmeldung
            k = b.new_context(viewport={"width": 390, "height": 780}, device_scale_factor=2, has_touch=True, is_mobile=True)
            h = k.new_page(); h.fehler = []; h.on("pageerror", lambda e: h.fehler.append(str(e)))
            h.goto(U.host); h.fill("#f-login", "admin"); h.fill("#f-passwort", PW["admin"]); h.click("#anm button.primaer")
            h.wait_for_selector("#haupt h1, #haupt h2", timeout=15000); warte(h, "true"); h.wait_for_timeout(1500)
            ansichten(h, True); laden(h, "handy-")
            # ---------------- App: Bilder im Fenster, anderes an Android
            h.evaluate("() => { window.AN = []; window.SBAndroid = { speichern: (n, b, t, o) => window.AN.push([n, b.length, t, o]) }; }")
            fid = h.evaluate("async () => (await import('./js/speicher.js')).dateiAblegen({ anlage: 'a1', name: 'Bericht.pdf', kat: 'Protokoll', bezug: '', blob: new Blob(['%PDF-1.4 Probe'], { type: 'application/pdf' }) })")
            h.evaluate("async id => (await import('./js/dateifenster.js')).dateiZeigen({ id, name: 'Bericht.pdf' })", fid)
            an = h.evaluate("window.AN"); L.pruefe(len(an) == 1 and an[0][0] == "Bericht.pdf" and an[0][1] > 10 and an[0][3] is True, "App: PDF geht an das PDF-Programm des Handys", an)
            h.evaluate("async id => (await import('./js/dateifenster.js')).dateiZeigen({ id: 'gibtesnicht', name: 'x.pdf' })", fid); L.pruefe("noch nicht angekommen" in h.inner_text("#toasts"), "fehlende Datei: Hinweis", h.inner_text("#toasts"))
            fehler = fehler + h.fehler
        L.pruefe(not fehler, "keine Seitenfehler", fehler)
        b.close()
finally:
    U.ende()
L.ende()
