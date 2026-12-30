"""Browsertest – Eingabefelder heben sich vom Hintergrund ab: Rahmen (oder Feldfläche) mindestens 3 : 1 zur Umgebung (WCAG 1.4.11),
in allen Designs, hell und dunkel, auf der Seite und im Fenster. Die Felder der Melder-Matrix bleiben, wie sie sind.
Aufruf: python tests/browser_feldrahmen.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser

L = Lauf("Feldrahmen")
U = aufbauen()
MESSEN = r"""() => {
  const P = c => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const t = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat); return [t[0], t[1], t[2], t.length > 3 ? t[3] : 1]; };
  const misch = (v, h) => [0, 1, 2].map(i => v[i] * v[3] + h[i] * (1 - v[3])).concat(1);
  const hell = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const K = (a, b) => { const x = hell(a), y = hell(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const grund = e => { const st = []; for (let x = e; x; x = x.parentElement) { const c = P(getComputedStyle(x).backgroundColor); if (c && c[3] > 0) { st.push(c); if (c[3] >= 0.999) break; } }
    let h = st.length && st[st.length - 1][3] >= 0.999 ? st.pop() : [255, 255, 255, 1]; while (st.length) h = misch(st.pop(), h); return h; };
  const wurzel = [...document.querySelectorAll('dialog[open]')].pop() || document.body, aus = [];
  for (const e of wurzel.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]), select, textarea')) {
    if (!e.checkVisibility() || e.disabled || e.closest('.melder-matrix, .matrix')) continue;
    const rahmen = e.closest('.mf-eintrag') || e;      // Mehrfachfeld: der Rahmen liegt um Feld und „×“
    const s = getComputedStyle(rahmen), aussen = grund(rahmen.parentElement); let r = P(s.borderBottomColor); if (r && r[3] < 1) r = misch(r, aussen);
    const kr = parseFloat(s.borderBottomWidth) > 0 && r ? K(r, aussen) : 1, f = P(s.backgroundColor), kf = f && f[3] > 0 ? K(misch(f, aussen), aussen) : 1;
    aus.push({ feld: e.id || e.name || e.type, k: +Math.max(kr, kf).toFixed(2) }); }
  return aus; }"""
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        for farbe in ("", "marine", "gruen", "apricot", "papier"):
            for modus in ("hell", "dunkel"):
                pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector('[data-a="anlageBearb"]')
                pg.evaluate("async ([f, m]) => { const K = await import('/js/kern.js'); K.designSetzen({ gilt: 'geraet', farbe: f, modus: m }); }", [farbe, modus])
                pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche"); pg.wait_for_timeout(150)
                seite = pg.evaluate(MESSEN)
                pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector('[data-a="anlageBearb"]'); pg.click('[data-a="anlageBearb"]'); pg.wait_for_selector("dialog[open] #f-modell"); pg.wait_for_timeout(150)
                fenster = pg.evaluate(MESSEN); pg.keyboard.press("Escape")
                for wo, M in (("Übersicht", seite), ("Fenster „Anlage bearbeiten“", fenster)):
                    schwach = [x for x in M if x["k"] < 3]
                    L.pruefe(len(M) >= 2 and not schwach, "%s %s, %s: %d Felder mit mindestens 3 : 1" % (farbe or "Standard", modus, wo, len(M)), schwach[:4])
        # Mehrfachfeld (Wiki › ＋ Artikel) und die Statusauswahl im Auftrag am Handy
        for modus in ("hell", "dunkel"):
            pg.evaluate("async m => { const K = await import('/js/kern.js'); K.designSetzen({ gilt: 'geraet', farbe: '', modus: m }); }", modus)
            pg.goto(U.host + "/#/wiki"); pg.wait_for_selector('[data-a="wkNeu"]'); pg.click('[data-a="wkNeu"]'); pg.wait_for_selector("dialog[open] .mf-eintrag input"); pg.wait_for_timeout(150)
            M = [x for x in pg.evaluate(MESSEN)]; schwach = [x for x in M if x["k"] < 3]
            L.pruefe(len(M) >= 3 and not schwach, "Standard %s, Fenster „Artikel“ mit Mehrfachfeld: %d Felder mit mindestens 3 : 1" % (modus, len(M)), schwach[:4]); pg.keyboard.press("Escape")
        pg.evaluate("async () => { const m = await import('/js/speicher.js'); m.speichere('auftrag', 'auT', { anlage: 'a1', anlagen: ['a1'], nummer: 'T-1', titel: 'Testauftrag', datum: '2026-12-01', status: 'offen' }); }")
        pg.set_viewport_size({"width": 390, "height": 844}); pg.goto(U.host + "/#/auftrag/auT"); pg.wait_for_selector("#au-status select", state="attached")
        h = pg.evaluate("() => { const e = document.querySelector('#au-status select'); for (let d = e.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; return e.getBoundingClientRect().height; }")
        L.pruefe(h >= 44, "Handy: Auswahl „Status“ im Auftrag mindestens 44 px hoch", h)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
