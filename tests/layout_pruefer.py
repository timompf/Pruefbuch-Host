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
      if (zuBreit || zuHoch) { if (s.textOverflow === 'ellipsis' || parseInt(s.webkitLineClamp) > 0) gekuerzt.push(name(el)); else abgeschnitten.push(name(el) + (zuBreit ? ' (Breite ' + el.scrollWidth + '>' + el.clientWidth + ')' : ' (Höhe ' + el.scrollHeight + '>' + el.clientHeight + ')')); }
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
    return len(e["ueber"]) + (1 if e["breit"] else 0) + len(e["abgeschnitten"]) + (len(e["raus"]) if e["dialog"] else 0)
