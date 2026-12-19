// BMA Servicebuch – Tasten zum Wechseln des Reiters (seit 1.5.5, zusätzlich zum Wischen): am Handy bzw. auf Touch-Geräten steht unten eine
// schmale Leiste mit „‹ vorheriger Reiter“ und „nächster Reiter ›“ – nur auf Seiten mit Reiter- oder Schrittleiste, nicht bei offener Tastatur.
import { nachbar } from './wischen.js';

const ZEIGEN = matchMedia('(max-width:700px), (pointer: coarse)');
let leiste = null, takt = 0;

function bauen() {
  let w = document.getElementById('wechsel');
  if (!w) {
    w = document.createElement('nav'); w.id = 'wechsel'; w.setAttribute('aria-label', 'Reiter wechseln'); w.hidden = true;
    w.innerHTML = '<button type="button" class="b wz-zurueck"></button><button type="button" class="b wz-vor"></button>';
    w.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !leiste) return; const n = nachbar(leiste, b.classList.contains('wz-vor') ? 1 : -1); if (n) n.click(); });
    document.body.append(w);
  }
  return w;
}
const name = e => (e?.textContent || '').replace(/\s+\d+$/, '').replace(/^\d+\.\s*/, '').replace(/\s*·.*$/, '').trim();
const tastatur = () => { const a = document.activeElement; return !!a && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable]') && !a.closest('#wechsel'); };

/** Leiste neu bestimmen und beschriften */
export function tastenNeu() {
  const h = document.getElementById('haupt'), w = bauen();
  leiste = h && h.querySelector('.ablaufleiste, .reiterleiste, .unterreiter, .seitenmenue:not(.wikinav)');
  const z = leiste && nachbar(leiste, -1), v = leiste && nachbar(leiste, 1);
  const an = !!(ZEIGEN.matches && leiste && (z || v) && !document.querySelector('dialog[open]') && !tastatur() && document.getElementById('menue-feld')?.hidden !== false);
  if (w.hidden !== !an) w.hidden = !an; document.body.classList.toggle('mit-wechsel', an);
  if (!an) return;
  const zb = w.querySelector('.wz-zurueck'), vb = w.querySelector('.wz-vor');
  if (zb.hidden !== !z) zb.hidden = !z; if (vb.hidden !== !v) vb.hidden = !v;
  const setze = (b, t, l) => { if (b.textContent !== t) b.textContent = t; if (b.getAttribute('aria-label') !== l) b.setAttribute('aria-label', l); };   // nur echte Änderungen (Review: keine Schleife mit leiste.js)
  if (z) setze(zb, '‹ ' + name(z), 'Zurück zu ' + name(z));
  if (v) setze(vb, name(v) + ' ›', 'Weiter zu ' + name(v));
}
const bald = () => { clearTimeout(takt); takt = setTimeout(tastenNeu, 60); };
new MutationObserver(bald).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'open', 'hidden', 'aria-current'] });
document.addEventListener('focusin', bald); document.addEventListener('focusout', bald);
ZEIGEN.addEventListener?.('change', bald);
