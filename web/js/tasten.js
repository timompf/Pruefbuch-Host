// BMA Servicebuch – Tasten zum Wechseln des Reiters (seit 1.5.5, zusätzlich zum Wischen): am Handy bzw. auf Touch-Geräten steht unten eine
// schmale Leiste mit „‹ vorheriger Reiter“ und „nächster Reiter ›“ – nur auf Seiten mit Reiter- oder Schrittleiste, nicht bei offener Tastatur.
import { nachbarSeite, randMelden } from './wischen.js';
import { HANDY } from './breite.js';
import { leisteNeu } from './appleiste.js';

const ZEIGEN = matchMedia(`${HANDY},(pointer:coarse)`);
let leiste = null, takt = 0;

function bauen() {
  let w = document.getElementById('wechsel');
  if (!w) {
    w = document.createElement('nav'); w.id = 'wechsel'; w.setAttribute('aria-label', 'Reiter wechseln'); w.hidden = true;
    w.innerHTML = '<button type="button" class="b wz-zurueck"></button><button type="button" class="b wz-vor"></button>';
    w.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !leiste) return; const n = nachbarSeite(leiste, b.classList.contains('wz-vor') ? 1 : -1); if (n) n.eintrag.click(); });
    document.body.append(w);
  }
  return w;
}
/** Beschriftung: Name des Reiters; liegt er im Auftrag in einem anderen Schritt, der Name dieses Schritts (sonst hieße es links und rechts „Mängel“) */
const name = n => {
  if (n.eintrag.dataset.name) return n.eintrag.dataset.name;      // Pfeil der Wahl oben
  const g = n.leiste.classList.contains('auftragsnav') && n.eintrag.closest('.an-gruppe');
  const anl = g && g.closest('.an-anlage'), wechselt = anl && !anl.classList.contains('hier') ? anl.dataset.kurz : '';      // andere Anlage desselben Auftrags: ihre Kennung zuerst
  return (wechselt ? wechselt + ': ' : '') + text(g && !g.classList.contains('hier') ? g.querySelector('.al-name') : n.eintrag.querySelector('.ein-name') || n.eintrag);
};
const text = e => (e?.textContent || '').replace(/\s+\d+$/, '').replace(/^\d+\.\s*/, '').replace(/\s*(·.*|✓)$/, '').trim();
const tastatur = () => { const a = document.activeElement; return !!a && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable]') && !a.closest('#wechsel'); };

/** Leiste neu bestimmen und beschriften */
export function tastenNeu() {
  randMelden();
  leisteNeu(tastatur());      // Aufbau „Wie die App“: auf den Hauptseiten steht unten das Hauptmenü statt „weiter / zurück“
  const h = document.getElementById('haupt'), w = bauen();
  leiste = h && h.querySelector('.auftragsnav, .reiterleiste, .unterreiter, .seitenmenue:not(.wikinav)');
  const z = leiste && nachbarSeite(leiste, -1), v = leiste && nachbarSeite(leiste, 1);
  const an = !!(ZEIGEN.matches && leiste && (z || v) && !document.querySelector('dialog[open]') && !tastatur() && !document.body.classList.contains('app-haupt') && document.getElementById('menue-feld')?.hidden !== false);
  if (w.hidden !== !an) w.hidden = !an; document.body.classList.toggle('mit-wechsel', an);
  if (!an) return;
  const zb = w.querySelector('.wz-zurueck'), vb = w.querySelector('.wz-vor');
  if (zb.hidden !== !z) zb.hidden = !z; if (vb.hidden !== !v) vb.hidden = !v;
  const setze = (b, t, l) => { if (b.textContent !== t) b.textContent = t; if (b.getAttribute('aria-label') !== l) b.setAttribute('aria-label', l); };   // nur echte Änderungen (Review: keine Schleife mit leiste.js)
  if (z) setze(zb, '‹ ' + name(z), 'Zurück zu ' + name(z));
  if (v) setze(vb, name(v) + ' ›', 'Weiter zu ' + name(v));
}
const bald = () => { clearTimeout(takt); takt = setTimeout(tastenNeu, 60); };
new MutationObserver(bald).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'open', 'hidden', 'aria-current', 'data-aufbau'] });
document.addEventListener('focusin', bald); document.addEventListener('focusout', bald);
ZEIGEN.addEventListener?.('change', bald); addEventListener('resize', bald);
