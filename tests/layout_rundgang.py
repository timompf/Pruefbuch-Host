"""Rundgang durch die ganze Oberfläche mit der Layoutprüfung (tests/layout_pruefer.py) bei Handy-, Tablet- und PC-Breite.
Folgt allen Verweisen „#/…“ (je Seitenart höchstens zwei Datensätze) und klickt Reiter ohne eigenen Verweis.
Aufruf: python tests/mit_server.py tests/layout_rundgang.py [--bericht datei.json] [--breiten 390,820,1366] [--max 200] [--schnell] [--ohne-dialoge]
--schnell (für tests/alle.sh): je Seitenart ein Datensatz, Handy- und PC-Breite, Dialoge nur am Handy und höchstens zwei je Seitenart.
Exit-Code 1, wenn Überlappungen, Überlauf oder abgeschnittener Text gefunden wurden."""
import os, sys, json, re, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import browser_layout as BL
from layout_pruefer import pruefe, befunde
from playwright.sync_api import sync_playwright

ARG = sys.argv[2:]
def opt(n, d):
    return ARG[ARG.index(n) + 1] if n in ARG else d
BERICHT = opt("--bericht", "")
SCHNELL = "--schnell" in ARG
BREITEN = [int(x) for x in opt("--breiten", "390,1366" if SCHNELL else "390,820,1366").split(",")]
JE_MUSTER = 1 if SCHNELL else 2
MAX = int(opt("--max", "200"))
START = ["#/kalender", "#/termine", "#/", "#/vorgaenge", "#/wiki", "#/listen", "#/statistik", "#/einstellungen", "#/kundenimport"]


def muster(h):
    """Seitenart eines Verweises: Kennungen (Ziffern/Zufallszeichen) durch * ersetzen."""
    t = h.split("?")[0].split("/")
    if t[1:2] == ["wiki"] and len(t) > 2:
        return "#/wiki/*"
    return "/".join(x if (re.fullmatch(r"[a-zäöüß\-]+", x) and len(x) < 24) else "*" for x in t)


def laden(pg, h):
    pg.goto(BL.URL + "/" + h); pg.wait_for_timeout(700)
    try:
        pg.wait_for_load_state("networkidle", timeout=3000)
    except Exception:
        pass
    pg.wait_for_timeout(300)


def mehr_daten(pg):
    """Zusätzlich: Plan mit Bild und Marker, Inbetriebnahme, Blockschaltbild – damit Plan-Editor, IBN-Reiter und Dokumenteditor geprüft werden."""
    aid = pg.evaluate("async () => { const m = await import('/js/speicher.js'); return (m.liste('anlage').find(a => (a.gruppen || []).length) || m.liste('anlage')[0]).id; }")
    pg.goto(BL.URL + "/#/anlage/%s/plaene" % aid); pg.wait_for_timeout(800)
    seiten = []
    try:
        pg.click('[data-a="plNeu"]'); pg.fill("dialog[open] #pl-name", "Erdgeschoss mit langem Namen"); pg.set_input_files("dialog[open] #pl-datei", os.path.join(BL.BSP, "plan_bild.png"))
        pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_selector("[data-plan]"); pg.click("[data-plan]"); pg.wait_for_selector("#pl-svg"); pg.wait_for_timeout(800)
        seiten.append(pg.evaluate("location.hash"))
    except Exception as e:
        print("Plan:", e)
    try:
        pg.evaluate("async aid => { const m = await import('/js/ibn.js'); m.ibnStarten(aid); }", aid); pg.wait_for_selector("dialog[open]")
        pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(1500); seiten.append(pg.evaluate("location.hash"))
    except Exception as e:
        print("IBN:", e)
    try:
        pg.goto(BL.URL + "/#/anlage/%s/dokumente" % aid); pg.wait_for_timeout(800)
        b = pg.locator('#dk-bsb [data-art="anlage"]')
        if b.count():
            b.first.click(); pg.wait_for_selector("dialog[open]"); pg.locator("dialog[open] button[value=ok]").last.click(); pg.wait_for_timeout(1500); seiten.append(pg.evaluate("location.hash"))
    except Exception as e:
        print("Blockschaltbild:", e)
    print("zusätzlich:", seiten, flush=True)
    return seiten


def dialoge(pg, w, erg):
    """Knöpfe „＋ …“ und „Neu …“ der Ansicht öffnen (höchstens vier, schnell zwei), Dialog prüfen, mit Escape schließen."""
    n = 0
    for i in range(pg.locator("button[data-a]:visible").count()):
        if n >= (2 if SCHNELL else 4):
            break
        k = pg.locator("button[data-a]:visible").nth(i)
        try:
            t = k.inner_text(timeout=500).strip()
        except Exception:
            continue
        if not (t.startswith("＋") or t.startswith("+") or t.lower().startswith("neu")):
            continue
        try:
            k.click(timeout=1500); pg.wait_for_timeout(400)
        except Exception:
            continue
        if pg.locator("dialog[open]").count():
            e = pruefe(pg); e.update(seite=pg.evaluate("location.hash"), breite=w, reiter="Dialog " + t[:30]); erg.append(e); n += 1
            for _ in range(3):
                if not pg.locator("dialog[open]").count():
                    break
                pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    return sum(befunde(e) for e in erg[-n:]) if n else 0


def gezielt(pg, extra):
    """Gleichmäßigkeit, die keine Überlappung ist (Layoutprüfung 12.12.2026) → Liste der Fehler."""
    F = []
    def p(bed, text, zeig=None):
        print(("  ok    " if bed else "  FEHLER ") + text + ("" if bed or zeig is None else " → %r" % (zeig,)), flush=True)
        if not bed:
            F.append(text)
    pg.set_viewport_size({"width": 1366, "height": 1000})
    laden(pg, "#/einstellungen")
    tops = pg.eval_on_selector_all("#pwf input", "L => L.map(x => Math.round(x.getBoundingClientRect().top))")
    p(len(set(tops)) == 1, "Formularraster: Eingabefelder einer Zeile auf gleicher Höhe, auch bei zweizeiliger Beschriftung", tops)
    aid = pg.evaluate("async () => { const m = await import('/js/speicher.js'); return (m.liste('anlage').find(a => (a.gruppen || []).length) || m.liste('anlage')[0]).id; }")
    laden(pg, "#/anlage/%s/uebersicht" % aid)
    r = pg.evaluate("(() => { const k = document.querySelector('.kacheln'), L = [...k.children]; return [Math.round(L.at(-1).getBoundingClientRect().right), Math.round(k.getBoundingClientRect().right)]; })()")
    p(abs(r[0] - r[1]) <= 2, "Kacheln füllen die Zeile (keine leere Spalte rechts)", r)
    w = pg.evaluate("(() => [...document.querySelectorAll('.daten dd')].filter(d => d.offsetParent && d.textContent.trim() && !/\\s/.test(d.textContent.trim())).filter(d => { const r = document.createRange(); r.selectNodeContents(d); return new Set([...r.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top))).size > 1; }).map(d => d.textContent.trim()))()")
    p(not w, "Angaben (dt/dd): ein einzelnes Wort wird nicht mitten im Wort umbrochen", w)
    pg.set_viewport_size({"width": 390, "height": 844})
    laden(pg, "#/anlage/%s/dokumente" % aid)
    t = pg.evaluate("(() => { const tr = document.querySelector('table.liste.karten tbody tr'); if (!tr) return null; const g = tr.querySelector('td[data-l=\"Größe\"]'), h = tr.querySelector('td[data-l=\"Hochgeladen\"]'); return g && h ? [Math.round(g.getBoundingClientRect().top), Math.round(h.getBoundingClientRect().top)] : null; })()")
    p(t is None or t[0] == t[1], "Dokumentkarte am Handy: Angaben einer Zeile beginnen oben gleich", t)
    hs = pg.eval_on_selector_all("#haupt .b.klein:visible, #haupt .b.mini:visible", "L => L.map(b => Math.round(b.getBoundingClientRect().height))")
    p(hs and min(hs) >= 31, "Kleine Knöpfe am Handy mindestens 32 px hoch (gut antippbar)", hs[:12])
    laden(pg, "#/wiki/bma-fristen")
    d = pg.evaluate("(() => { const n = document.querySelector('.wikinav'); return [getComputedStyle(n).flexDirection, n.scrollWidth <= n.clientWidth + 1, !!document.querySelector('.wikibaum:not([open])')]; })()")
    p(d == ["column", True, True], "Wiki am Handy: Navigation untereinander, Kategorien beim Lesen eines Artikels eingeklappt", d)
    tb = pg.evaluate("(() => { const t = document.querySelector('.wikitext table'); return t ? [t.scrollWidth, t.clientWidth] : null; })()")
    p(tb is None or tb[0] <= tb[1] + 1, "Wiki-Tabelle am Handy ohne Querscrollen (Text bricht um)", tb)
    laden(pg, "#/statistik")
    z = pg.evaluate("(() => { const L = [...document.querySelectorAll('.zahlkacheln > .kachel')]; return new Set(L.map(x => Math.round(x.getBoundingClientRect().top))).size; })()")
    p(z <= 3, "Statistik am Handy: Kennzahlen mehrspaltig", z)
    return F


def main():
    erg, gesamt = [], 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1366, "height": 900}, has_touch=True)
        pg = BL.seite(ctx, "einrichten"); ids = BL.einrichten(pg); extra = mehr_daten(pg); pg.close()
        START.extend(extra)
        pg = BL.seite(ctx, "rundgang")
        # Seiten sammeln (PC-Breite)
        offen, gesehen, je_muster, seiten = list(START), set(), {}, []
        while offen and len(seiten) < MAX:
            h = offen.pop(0)
            if h in gesehen:
                continue
            gesehen.add(h); m = muster(h)
            if je_muster.get(m, 0) >= JE_MUSTER:
                continue
            je_muster[m] = je_muster.get(m, 0) + 1
            laden(pg, h); seiten.append(h)
            for x in pg.eval_on_selector_all('a[href^="#/"]', "L => L.map(a => a.getAttribute('href'))"):
                if x not in gesehen and "abmelden" not in x:
                    offen.append(x)
        print("%d Seiten" % len(seiten), flush=True)
        for w in BREITEN:
            pg.set_viewport_size({"width": w, "height": 844 if w < 600 else 1000})
            dlg_muster = set()
            for h in seiten:
                laden(pg, h)
                e = pruefe(pg); e.update(seite=h, breite=w, reiter=""); erg.append(e); gesamt += befunde(e)
                # Reiter ohne Verweis (Knöpfe data-reiter)
                n = pg.locator("[data-reiter]:visible").count()
                for i in range(min(n, 4 if SCHNELL else 12)):
                    r = pg.locator("[data-reiter]:visible").nth(i)
                    try:
                        name = r.get_attribute("data-reiter"); r.click(timeout=2000); pg.wait_for_timeout(400)
                    except Exception:
                        continue
                    e = pruefe(pg); e.update(seite=pg.evaluate("location.hash"), breite=w, reiter=name); erg.append(e); gesamt += befunde(e)
                    if pg.locator("dialog[open]").count():
                        pg.keyboard.press("Escape")
                if muster(h) not in dlg_muster and "--ohne-dialoge" not in ARG and not (SCHNELL and w != BREITEN[0]):
                    dlg_muster.add(muster(h)); laden(pg, h); gesamt += dialoge(pg, w, erg)
            print("Breite %d fertig" % w, flush=True)
        print("[gezielt]", flush=True)
        gz = gezielt(pg, START)
        gesamt += len(gz)
        b.close()
    if BERICHT:
        json.dump(erg, open(BERICHT, "w"), ensure_ascii=False, indent=1)
    for e in erg:
        if befunde(e):
            print("\n== %s %s @%d" % (e["seite"], e["reiter"], e["breite"]))
            for k in ("ueber", "abgeschnitten", "raus"):
                for x in e[k][:12]:
                    print("  %-6s %s" % (k[:6], x))
            if e["breit"]:
                print("  BREITE %d" % e["breit"])
    kl = sorted({x.split(" „")[0] for e in erg for x in e["klein"]})
    if kl:
        print("\nSchrift unter 11 px (nur Hinweis):", "; ".join(kl[:15]))
    for x in gz:
        print("  GEZIELT " + x)
    print("\n%d Ansichten, %d Befunde" % (len(erg), gesamt))
    sys.exit(1 if gesamt else 0)


if __name__ == "__main__":
    main()
