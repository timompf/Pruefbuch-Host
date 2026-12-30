"""Layoutprüfung im Browser (seit 1.11.0): sucht auf der sichtbaren Seite bzw. im obersten offenen Dialog
- Überlappungen: Text, Knöpfe, Eingabefelder und Bilder, die sich gegenseitig verdecken,
- abgeschnittenen Text (Element mit overflow hidden/clip, Text breiter oder höher als das Element; mit „…“ gesondert),
- waagerechten Überlauf der Seite (Seite breiter als das Fenster) und Elemente, die rechts aus dem Fenster ragen,
- zu kleine Schrift (unter 11 px).
Zeichnungen (SVG) zählen als ein Kasten; Markierungen auf großen Bildern/Zeichnungen (Plan, Blockschaltbild) sind gewollt."""

JS = r"""
() => {
  const W = document.documentElement.clientWidth, Hh = innerHeight;
  const dlg = [...document.querySelectorAll('dialog[open]')].pop(), wurzel = dlg || document.querySelector('body');
  const stil = new Map(), st = el => { let s = stil.get(el); if (!s) { s = getComputedStyle(el); stil.set(el, s); } return s; };
  const unsichtbar = el => { if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true })) return true; for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = st(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || e.hidden) return true; if (e === wurzel) break; } return false; };
  const name = el => { if (!el || !el.tagName) return '?'; let n = el.tagName.toLowerCase(); if (el.id) n += '#' + el.id; else if (el.classList.length) n += '.' + [...el.classList].slice(0, 3).join('.');
    const p = el.parentElement; if (p && !el.id) { const pn = p.id ? '#' + p.id : p.classList.length ? '.' + [...p.classList][0] : p.tagName.toLowerCase(); n = pn + ' > ' + n; }
    const t = (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40); return t ? `${n} „${t}“` : n; };
  // sichtbarer Ausschnitt: Schnitt mit allen Vorfahren, die abschneiden (overflow ≠ visible)
  const clipVon = (el, selbst) => { let r = { l: -1e9, t: -1e9, r: 1e9, b: 1e9 };
    for (let e = selbst ? el : el.parentElement; e && e !== document.documentElement; e = e.parentElement) { const s = st(e);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = e.getBoundingClientRect(); if (s.overflowX !== 'visible') { r.l = Math.max(r.l, q.left); r.r = Math.min(r.r, q.right); } if (s.overflowY !== 'visible') { r.t = Math.max(r.t, q.top); r.b = Math.min(r.b, q.bottom); } }
      if (s.position === 'fixed') break; }
    return r; };
  const schneide = (a, c) => ({ l: Math.max(a.left, c.l), t: Math.max(a.top, c.t), r: Math.min(a.right, c.r), b: Math.min(a.bottom, c.b) });
  const LEAF = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'IMG', 'CANVAS', 'VIDEO', 'IFRAME', 'svg']);
  const K = [], klein = [], gekuerzt = [], abgeschnitten = [];
  const alle = [...wurzel.querySelectorAll('*')];
  for (const el of alle) {
    if (el.closest('svg') && el.tagName !== 'svg') continue;
    if (!dlg && el.closest('dialog')) continue;
    if (el.closest('.toast, .sprung, #menue-feld, template, script, style, option, datalist, .mehr-liste')) continue;   // Aufklappmenüs liegen gewollt über dem Inhalt
    if (unsichtbar(el)) continue;
    if (el.tagName === 'INPUT' && ['hidden'].includes(el.type)) continue;
    const clip = clipVon(el), clipText = clipVon(el, true);   // Text wird auch vom eigenen Element abgeschnitten (overflow, „…“)
    const fest = (() => { for (let e = el; e && e !== wurzel; e = e.parentElement) { const p = st(e).position; if (p === 'fixed' || p === 'sticky') return p; } return ''; })();
    const neu = (r, art) => { const s = schneide(r, art === 'text' ? clipText : clip); if (s.r - s.l < 1 || s.b - s.t < 1) return; K.push({ el, art, l: s.l, t: s.t, r: s.r, b: s.b, gross: r.width > 150 && r.height > 150, fest }); };
    if (LEAF.has(el.tagName)) { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) neu(r, el.tagName); }
    else {
      let hatText = false;
      for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { hatText = true; const rg = document.createRange(); rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) if (r.width > 0.5 && r.height > 0.5) neu(r, 'text'); }
      if (!hatText) continue;
      const s = st(el), fs = parseFloat(s.fontSize); if (fs < 11 && !el.closest('.blatt, .svgblock')) klein.push(name(el) + ' ' + fs + 'px');
    }
    // abgeschnittener Text
    if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA' && el.tagName !== 'SELECT' && el.tagName !== 'svg' && (el.innerText || '').trim()) {
      const s = st(el); const zuBreit = el.scrollWidth > el.clientWidth + 2 && ['hidden', 'clip'].includes(s.overflowX), zuHoch = el.scrollHeight > el.clientHeight + 2 && ['hidden', 'clip'].includes(s.overflowY) && el.clientHeight > 0;
      if ((zuBreit || zuHoch) && !el.closest('.nur-vorlesen') && !(el.matches('.sl-titel') && el.clientWidth <= 1)) { /* nur für Vorlesehilfen: absichtlich 1 px groß */ if (s.textOverflow === 'ellipsis' || parseInt(s.webkitLineClamp) > 0) gekuerzt.push(name(el)); else abgeschnitten.push(name(el) + (zuBreit ? ' (Breite ' + el.scrollWidth + '>' + el.clientWidth + ')' : ' (Höhe ' + el.scrollHeight + '>' + el.clientHeight + ')')); }
    }
  }
  // Überlappungen (Sweep über x)
  K.sort((a, b) => a.l - b.l);
  const enthalt = (a, b) => a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el);
  const ueber = [], gesehen = new Set();
  for (let i = 0; i < K.length; i++) { const a = K[i];
    for (let j = i + 1; j < K.length && K[j].l < a.r - 1; j++) { const b = K[j];
      const dx = Math.min(a.r, b.r) - Math.max(a.l, b.l), dy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (dx <= 2 || dy <= 2) continue;
      if (enthalt(a, b)) continue;
      if (a.gross && ['IMG', 'CANVAS', 'svg', 'IFRAME', 'VIDEO'].includes(a.art) || b.gross && ['IMG', 'CANVAS', 'svg', 'IFRAME', 'VIDEO'].includes(b.art)) continue;   // Markierungen auf Plänen/Zeichnungen
      if (a.fest !== b.fest && (a.fest === 'sticky' || b.fest === 'sticky' || a.fest === 'fixed' || b.fest === 'fixed')) continue;   // feste Leisten über gescrolltem Inhalt
      const k = name(a.el) + ' ⟷ ' + name(b.el); if (gesehen.has(k)) continue; gesehen.add(k);
      ueber.push(k + ` [${Math.round(dx)}×${Math.round(dy)} bei ${Math.round(Math.max(a.l, b.l))},${Math.round(Math.max(a.t, b.t) + scrollY)}]`); } }
  // waagerechter Überlauf
  const breit = document.documentElement.scrollWidth > W + 1 ? document.documentElement.scrollWidth : 0, raus = [];
  if (breit || dlg) for (const k of K) if (k.r > (dlg ? dlg.getBoundingClientRect().right : W) + 1 && !k.fest) raus.push(name(k.el) + ' bis ' + Math.round(k.r));
  return { ueber, breit, raus: [...new Set(raus)].slice(0, 8), klein: [...new Set(klein)].slice(0, 10), abgeschnitten: [...new Set(abgeschnitten)], gekuerzt: [...new Set(gekuerzt)], dialog: !!dlg, kaesten: K.length };
}
"""


def pruefe(pg):
    """Prüfung der aktuellen Ansicht → dict mit Listen ueber, raus, klein, abgeschnitten, gekuerzt und breit (Seitenbreite bei Überlauf, sonst 0)."""
    return pg.evaluate(JS)


def befunde(e):
    """Anzahl der echten Befunde (Überlappung, Überlauf, abgeschnitten)."""
    return len(e["ueber"]) + (1 if e["breit"] else 0) + len(e["abgeschnitten"]) + (len(e["raus"]) if e["dialog"] else 0) + len(e.get("abst", [])) + len(e.get("doppelt", [])) + len(e.get("zeilen", []))



# Abstände von Schaltflächen (12.12.2026): Knöpfe, die in einer Zeile nebeneinander stehen (gleicher Elternteil), sollen gleich hoch sein,
# auf einer Linie stehen und gleiche Abstände haben; umbrochene Zeilen derselben Gruppe gleichen Zeilenabstand; kein Knopf klebt am Nachbarn.
ABSTAND_JS = r"""
() => {
  const dlg = [...document.querySelectorAll('dialog[open]')].pop(), wurzel = dlg || document.body, out = [];
  const sicht = el => el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : el.offsetParent !== null;
  const name = el => { let n = el.tagName.toLowerCase(); if (el.id) n += '#' + el.id; else if (el.classList.length) n += '.' + [...el.classList].slice(0, 3).join('.'); return n; };
  const txt = el => (el.innerText || el.value || el.title || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 22);
  const KN = 'button, a.b, input[type=submit], input[type=button], summary.b, label.b';
  const gruppen = new Map();
  for (const k of wurzel.querySelectorAll(KN)) {
    if (!dlg && k.closest('dialog')) continue;
    if (k.closest('svg, .mehr-liste, #menue-feld, .toast, table.matrix, .kalender, .kal, .monat, .wikitext') || !sicht(k)) continue;
    if (k.matches('.ld-e, .ld-g')) continue;   // Zeilen einer Auswahlliste (stammbausteine.js): durch Linien getrennt, liegen wie Tabellenzeilen aneinander
    const r = k.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const p = k.parentElement; if (!gruppen.has(p)) gruppen.set(p, []); gruppen.get(p).push({ k, r });
  }
  for (const [p, L] of gruppen) {
    if (L.length < 2) continue;
    const zeilen = [];
    for (const x of L.sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)) { const m = x.r.top + x.r.height / 2; let z = zeilen.find(q => Math.abs(q.m - m) < Math.max(q.h, x.r.height) / 2); if (!z) { z = { m, h: x.r.height, L: [] }; zeilen.push(z); } z.L.push(x); }
    const wo = `${name(p.parentElement || p)} > ${name(p)}`;
    for (const z of zeilen) { z.L.sort((a, b) => a.r.left - b.r.left); if (z.L.length < 2) continue;
      const hs = z.L.map(x => Math.round(x.r.height)), ms = z.L.map(x => Math.round(x.r.top + x.r.height / 2));
      const gl = (a, b) => a.k.className === b.k.className && a.k.tagName === b.k.tagName;
      for (let i = 1; i < z.L.length; i++) { const a = z.L[i - 1], b = z.L[i];
        if (gl(a, b) && Math.abs(a.r.height - b.r.height) > 1.5) out.push(`HÖHE ${wo}: „${txt(a.k)}“ ${hs[i - 1]} / „${txt(b.k)}“ ${hs[i]}`);
        if (Math.abs(ms[i] - ms[i - 1]) > 2) out.push(`LINIE ${wo}: „${txt(a.k)}“ / „${txt(b.k)}“ um ${Math.abs(ms[i] - ms[i - 1])} px versetzt`);
        const g = b.r.left - a.r.right; if (g < 3.5 && g > -50 && !a.k.closest('.zoomwahl, .gruppe, .segment, .stepper, .paar, .umschalter')) out.push(`ENG ${wo}: „${txt(a.k)}“ | „${txt(b.k)}“ Abstand ${Math.round(g)} px`); }
      // gleiche Abstände, wenn nichts anderes dazwischen steht (direkt benachbarte Knöpfe im DOM)
      const gaps = []; for (let i = 1; i < z.L.length; i++) { const a = z.L[i - 1], b = z.L[i]; let n = a.k.nextSibling, rein = true; while (n && n !== b.k) { if (n.nodeType === 1 && sicht(n) || n.nodeType === 3 && n.textContent.trim()) { rein = false; break; } n = n.nextSibling; } if (rein && n === b.k) gaps.push(Math.round(b.r.left - a.r.right)); }
      const st = getComputedStyle(p); if (gaps.length > 1 && Math.max(...gaps) - Math.min(...gaps) > 2 && !/space-between|space-around|space-evenly/.test(st.justifyContent) && !z.L.some(x => getComputedStyle(x.k).marginLeft === 'auto' || parseFloat(getComputedStyle(x.k).marginLeft) > 20)) out.push(`UNGLEICH ${wo}: Abstände ${gaps.join(', ')} px („${txt(z.L[0].k)}“ …)`);
    }
    if (zeilen.length > 1) { zeilen.sort((a, b) => a.m - b.m); for (let i = 1; i < zeilen.length; i++) { const o = Math.max(...zeilen[i - 1].L.map(x => x.r.bottom)), u = Math.min(...zeilen[i].L.map(x => x.r.top)); if (u - o < 3.5 && u - o > -6) out.push(`ZEILE ${wo}: umbrochene Knopfzeilen nur ${Math.round(u - o)} px auseinander („${txt(zeilen[i].L[0].k)}“)`); } }
  }
  // Knopf klebt direkt an Text/Feld davor oder am Kasten darunter
  for (const k of wurzel.querySelectorAll(KN)) { if (!dlg && k.closest('dialog')) continue; if (!sicht(k) || k.closest('svg, .mehr-liste, #menue-feld, table.matrix, .kalender, .kal, .zoomwahl, td, th, .wikitext, .reiterleiste, nav')) continue;
    const r = k.getBoundingClientRect(), v = k.previousElementSibling; if (!v || !sicht(v) || r.width < 2) continue; const q = v.getBoundingClientRect();
    if (v.matches('input:not([type=checkbox]):not([type=radio]), select, textarea') && Math.abs((q.top + q.height / 2) - (r.top + r.height / 2)) < q.height / 2 && r.left - q.right < 3.5 && r.left - q.right > -4 && !k.closest('.paar, .gruppe')) out.push(`ENG ${name(k.parentElement)}: Feld | „${txt(k)}“ Abstand ${Math.round(r.left - q.right)} px`); }
  return [...new Set(out)];
}
"""


def abstaende(pg):
    """Ungleichmäßige Schaltflächen der aktuellen Ansicht bzw. des obersten Dialogs → Liste von Texten."""
    return pg.evaluate(ABSTAND_JS)


ZUSTAND_JS = """(sel) => [...document.querySelectorAll(sel)].flatMap((z, zi) => [...z.querySelectorAll('button, a.b, select, input, summary')].filter(e => e.checkVisibility()).map(e => {
  const r = e.getBoundingClientRect(), k = e.id ? '#' + e.id : [e.dataset.a || e.dataset.c || e.dataset.i || e.tagName.toLowerCase(), e.dataset.d || e.dataset.k || e.dataset.w || e.dataset.id || '', e.dataset.a || e.dataset.c ? '' : (e.getAttribute('aria-label') || '')].join('|');
  return [zi + ':' + k, Math.round(r.left + scrollX), Math.round(r.top + scrollY)]; }))"""


def zustandswechsel(pg, zeile_selektor, aktion, warten=350):
    """Feste Raster (Liste 13.12.2026): Position aller Bedienelemente der Zeile(n) vor und nach einer Aktion (Auswahl, Zoom, Aufklappen, Filter).
    Meldet jedes Element, das um mehr als 1 px gewandert oder in eine andere Zeile umgebrochen ist → Liste von Texten. Elemente, die neu
    erscheinen oder verschwinden, zählen nicht – wohl aber, was sie dabei verschieben. Findet der Selektor kein sichtbares Bedienelement,
    ist das selbst ein Befund."""
    lesen = lambda: {k: (x, y) for k, x, y in pg.evaluate(ZUSTAND_JS, zeile_selektor)}
    vor = lesen()
    if not vor:  # ein Selektor ohne Treffer darf die Prüfung nicht still bestehen lassen (Review P1.12)
        return ["Selektor ohne sichtbares Bedienelement: " + zeile_selektor]
    aktion(); pg.wait_for_timeout(warten); nach = lesen()
    return ["%s: (%d, %d) → (%d, %d)" % (k, x, y, nach[k][0], nach[k][1]) for k, (x, y) in vor.items() if k in nach and (abs(nach[k][0] - x) > 1 or abs(nach[k][1] - y) > 1)]


SPRUNG_JS = """() => ({ y: Math.round(scrollY), auf: [...document.querySelectorAll('#haupt details[open]')].filter(d => d.checkVisibility()).map(d => d.id || d.dataset.auf || (d.querySelector(':scope > summary')?.textContent || '').trim()).sort() })"""


def springen(pg, vorbereiten, aktion, warten=600, anker=None):
    """Lastenheft 16.12.2026 (1.1, kein Springen): vorbereiten() rollt bzw. klappt auf, aktion() zeichnet neu. Danach muss die Rollposition
    des Fensters ± 2 px gleich sein und jeder vorher offene Abschnitt (<details>) offen bleiben → Liste von Befunden.
    anker (Selektor): statt der Rollposition zählt, wo dieses Element am Bildschirm steht (± 2 px) – so zählt ein Ausgleich des Browsers
    (scroll anchoring, z. B. wenn darüber eine Reiterleiste ihre Höhe ändert) nicht als Sprung, ein sichtbarer Sprung aber schon."""
    vorbereiten(); pg.wait_for_timeout(250); vor = pg.evaluate(SPRUNG_JS); groesse = None
    if vor["y"] < 50:   # Seite zu kurz für diese Fensterhöhe: niedrigeres Fenster, damit sich rollen lässt
        groesse = pg.viewport_size; pg.set_viewport_size({"width": groesse["width"], "height": 420}); vorbereiten(); pg.wait_for_timeout(250); vor = pg.evaluate(SPRUNG_JS)
    if vor["y"] < 50:
        if groesse: pg.set_viewport_size(groesse)
        return ["Seite ließ sich nicht rollen (y=%d) – Prüfung ohne Aussage" % vor["y"]]
    oben = lambda: pg.evaluate("s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : null; }", anker) if anker else None
    a0 = oben(); aktion(); pg.wait_for_timeout(warten); nach = pg.evaluate(SPRUNG_JS); a1 = oben()
    if groesse: pg.set_viewport_size(groesse)
    if anker and a0 is not None:
        F = [] if a1 is not None and abs(a1 - a0) <= 2 else ["%s springt am Bildschirm: %s → %s (Fenster %d → %d)" % (anker, a0, a1, vor["y"], nach["y"])]
    else:
        F = [] if abs(nach["y"] - vor["y"]) <= 2 else ["Fenster springt: %d → %d" % (vor["y"], nach["y"])]
    return F + ["zugeklappt: " + k for k in vor["auf"] if k not in nach["auf"]]


# Doppelte Schaltflächen (P1.12, Liste 13.12.2026): derselbe Knopf (gleiche Beschriftung, gleiche data-*-Werte) darf in einer Ansicht
# bzw. im obersten Dialog nicht zweimal sichtbar sein. Ausnahmen: Beschriftungen, die je Zeile wiederkehren dürfen.
AUSNAHMEN = {"▲", "▼", "×", "✎"}
DOPPELT_JS = r"""
(ausnahmen) => {
  const dlg = [...document.querySelectorAll('dialog[open]')].pop(), wurzel = dlg || document.body, z = new Map();
  const sicht = el => el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : el.offsetParent !== null;
  for (const k of wurzel.querySelectorAll('[data-a]')) {
    if (!dlg && k.closest('dialog')) continue;
    if (k.closest('template, svg, tr[hidden]') || !sicht(k)) continue;
    const r = k.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const t = (k.innerText || k.value || k.getAttribute('aria-label') || k.title || '').trim().replace(/\s+/g, ' ');
    if (ausnahmen.includes(t)) continue;
    const d = Object.keys(k.dataset).sort().map(n => 'data-' + n.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + '=' + k.dataset[n]).join(' ');
    const key = t + '\u0000' + d; z.set(key, [...(z.get(key) || []), k]);
  }
  return [...z].filter(([, L]) => L.length > 1).map(([key, L]) => { const [t, d] = key.split('\u0000'); return `${location.hash || '#/'}: ${t || '(ohne Text)'} (${d}) ${L.length === 2 ? 'zweimal' : L.length + 'mal'}`; });
}
"""


def doppelte_knoepfe(pg, ausnahmen=AUSNAHMEN):
    """Schaltflächen mit gleichem Text und gleichen data-*-Werten, die in der Ansicht (bzw. im obersten Dialog) mehrfach sichtbar sind
    → Liste „<Seite>: <Text> (data-a=…) zweimal“. Ausnahmen: Beschriftungen aus `ausnahmen` (▲/▼ je Zeile)."""
    return pg.evaluate(DOPPELT_JS, sorted(ausnahmen))


# Schaltflächen im Text (30.12.2026): Steht ein Knopf im selben Absatz wie Text, darf er dessen Zeile nicht höher machen – sonst werden die
# Zeilenabstände ungleich. Dafür gibt es `.b.imtext` (web/app.css); Hauptaktionen stehen in einer eigenen Zeile unter dem Text.
ZEILEN_JS = r"""
() => {
  const dlg = [...document.querySelectorAll('dialog[open]')].pop(), wurzel = dlg || document.body, out = [];
  const KN = 'button, .b, summary, a, input[type=submit], input[type=button]';
  const block = el => { let e = el.parentElement; while (e && ['inline', 'contents'].includes(getComputedStyle(e).display)) e = e.parentElement; return e; };
  const name = el => { let n = el.tagName.toLowerCase(); if (el.id) n += '#' + el.id; if (el.classList.length) n += '.' + [...el.classList].slice(0, 3).join('.'); return n; };
  for (const k of wurzel.querySelectorAll(KN)) {
    if (!dlg && k.closest('dialog')) continue;
    if (k.closest('svg, .mehr-liste, .toast') || k.parentElement.closest(KN) || !k.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const s = getComputedStyle(k); if (!s.display.startsWith('inline') || s.display === 'inline' && k.tagName !== 'BUTTON' || ['absolute', 'fixed'].includes(s.position) || s.float !== 'none') continue;
    const b = block(k); if (!b) continue;
    // nur Text derselben Zeilenfolge: ein Absatz oder Kasten dazwischen trennt; bei schlichten Verweisen nur Text neben dem Verweis (nicht nach <br>)
    let lauf = 0, meiner = -1; const T = [], w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => {
      if (n === k) { meiner = lauf; return NodeFilter.FILTER_REJECT; }
      if (n.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
      const d = getComputedStyle(n).display; if (d === 'none') return NodeFilter.FILTER_REJECT;
      if (d === 'inline' || d === 'contents') return n.matches('script, style, select, textarea, ' + KN) && !n.matches('a:not(.b)') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      if (!d.startsWith('inline')) lauf++; return NodeFilter.FILTER_REJECT; } });
    for (let t; (t = w.nextNode());) if (t.nodeType === 3 && /[\p{L}\d]/u.test(t.data)) T.push([lauf, t]);
    const q = k.getBoundingClientRect(), neben = t => { const r = document.createRange(); r.selectNodeContents(t); return [...r.getClientRects()].some(x => x.width > 1 && x.top < q.bottom - 2 && x.bottom > q.top + 2); };
    const text = T.filter(([l, t]) => l === meiner && (k.matches('button, .b') || neben(t))).map(x => x[1].data).join('');
    if (!text) continue;
    const sb = getComputedStyle(b), zeile = parseFloat(sb.lineHeight) || parseFloat(sb.fontSize) * 1.2, hoch = k.getBoundingClientRect().height + parseFloat(s.marginTop) + parseFloat(s.marginBottom);
    if (hoch > zeile + 1) out.push(`ZEILE ${name(b.parentElement || b)} > ${name(b)}: „${(k.innerText || k.getAttribute('aria-label') || '').trim().slice(0, 30)}“ (${k.dataset.a || name(k)}) ${Math.round(hoch)} px in Zeile von ${Math.round(zeile)} px, Text „${text.trim().replace(/\s+/g, ' ').slice(0, 60)}“`);
  }
  return [...new Set(out)];
}
"""


def zeilen(pg):
    """Schaltflächen, die im Fließtext die Zeile höher machen → Liste von Texten."""
    return pg.evaluate(ZEILEN_JS)


def messen(pg):
    """Layoutprüfung, Abstände der Schaltflächen („abst“) und Schaltflächen im Text („zeilen“) in einem Ergebnis."""
    e = pruefe(pg); e["abst"] = abstaende(pg); e["doppelt"] = doppelte_knoepfe(pg); e["zeilen"] = zeilen(pg)
    return e
