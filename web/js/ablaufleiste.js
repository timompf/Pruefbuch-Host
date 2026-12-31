// BMA Servicebuch – Bedienung der Navigationsleiste links im Auftrag (Entwurf 2026-12-20-vorgangsnavigation-design.md; HTML: auftragsnav.js).
// Gruppen auf- und zuklappen (je Auftrag auf dem Gerät gemerkt), Rollposition der Leiste über das Neuzeichnen, am Handy Schublade mit ☰.
// Bis 1.18.0 stand hier die waagerechte Ablaufleiste (Auftragskette Stufe 1).
import { A } from './kern.js';
export { schrittZiel, schrittReiter } from './auftragsnav.js';

const SCHLUESSEL = id => 'sb-nav-' + id;
/** Gemerkter Klappzustand eines Auftrags { gruppe: true|false } */
export function merk(auId) { try { return JSON.parse(localStorage.getItem(SCHLUESSEL(auId)) || '{}') || {}; } catch { return {}; } }
function merkSetzen(auId, gruppe, auf) { try { const m = merk(auId); m[gruppe] = auf; localStorage.setItem(SCHLUESSEL(auId), JSON.stringify(m)); } catch { /* ohne Speicher: nur bis zum Neuzeichnen */ } }

/** Gruppe im DOM auf- oder zuklappen (ohne Neuzeichnen: kein Springen) */
function klappen(g, auf) {
  const b = g.querySelector(':scope > .an-kopf > .an-pf[aria-expanded]'), l = b && document.getElementById(b.getAttribute('aria-controls'));
  if (!b || !l) return;
  b.setAttribute('aria-expanded', String(auf)); b.textContent = auf ? '▾' : '▸';
  b.setAttribute('aria-label', `${g.querySelector('.al-name')?.textContent || ''} ${auf ? 'einklappen' : 'aufklappen'}`); l.hidden = !auf;
}
A.navKlappen = el => {
  const g = el.closest('.an-gruppe'), nav = el.closest('#au-ablauf'); if (!g || !nav) return;
  const auf = el.getAttribute('aria-expanded') !== 'true'; klappen(g, auf); merkSetzen(nav.dataset.au, g.dataset.gruppe, auf);
};
/** Block einer Anlage (mehrere Anlagen im Auftrag, 30.12.2026) auf- oder zuklappen */
function anlageKlappen(b, auf) { b.querySelector('.an-anl')?.setAttribute('aria-expanded', String(auf)); const l = b.querySelector('.an-schritte'); if (l) l.hidden = !auf; }
A.navAnlage = el => {
  const b = el.closest('.an-anlage'), nav = el.closest('#au-ablauf'); if (!b || !nav) return;
  const auf = el.getAttribute('aria-expanded') !== 'true'; anlageKlappen(b, auf); merkSetzen(nav.dataset.au, 'anl-' + b.dataset.anlage, auf);
};
// Klick auf den Namen einer Gruppe öffnet sie: sie bleibt dann auch aufgeklappt, wenn sie vorher zugeklappt gemerkt war
document.addEventListener('click', e => {
  const a = e.target.closest?.('#au-ablauf a.an-name'); if (!a) return;
  const nav = a.closest('#au-ablauf'), g = a.closest('.an-gruppe');
  if (g?.querySelector('.an-abschnitte')) merkSetzen(nav.dataset.au, g.dataset.gruppe, true);
}, true);

// Schublade am Handy
/** Navigation, die als Schublade aufgeht: Leiste im Auftrag oder Menü der Einstellungen (seit 21.12.2026) */
const SCHUBLADE = '#au-ablauf, #ein-menue';
export const offen = () => document.body.classList.contains('nav-offen');
export function schublade(auf) {
  document.body.classList.toggle('nav-offen', auf);
  const knopf = document.getElementById('an-handy')?.querySelector('.an-auf'), s = document.querySelector('.an-schleier');
  if (knopf) knopf.setAttribute('aria-expanded', String(auf));
  if (s) s.hidden = !auf;
  if (auf) { const n = document.querySelector(SCHUBLADE); if (n?.id === 'au-ablauf') nurHier(n);
    const z = n?.querySelector('[aria-current="page"]') || n?.querySelector('a.aktiv') || n?.querySelector('a');
    if (z) { z.focus({ preventScroll: true }); z.scrollIntoView({ block: 'nearest' }); } }
}
/** Seitenmenü, das hier als Schublade liegt (schmaler Bildschirm) – sonst null */
export const schubladeDa = () => { const n = document.querySelector(SCHUBLADE); return n && getComputedStyle(n).position === 'fixed' ? n : null; };
/** Beim Öffnen ist nur der Überpunkt aufgeklappt, in dem man ist (Auftraggeber 30.12.2026): Schritt und Anlage. Der Zustand ersetzt den gemerkten,
 *  damit ein Neuzeichnen bei offener Schublade (Abgleich) dasselbe zeigt; von Hand Aufgeklapptes gilt bis zum nächsten Öffnen */
function nurHier(n) {
  const m = {}, hier = x => x.classList.contains('hier');
  for (const g of n.querySelectorAll('.an-gruppe')) klappen(g, m[g.dataset.gruppe] = hier(g));
  for (const b of n.querySelectorAll('.an-anlage')) anlageKlappen(b, m['anl-' + b.dataset.anlage] = hier(b));
  try { localStorage.setItem(SCHLUESSEL(n.dataset.au), JSON.stringify(m)); } catch { /* ohne Speicher: nur bis zum Neuzeichnen */ }
}
A.navAuf = () => schublade(!offen());
A.navZu = () => { schublade(false); document.querySelector('#an-handy .an-auf')?.focus(); };
document.addEventListener('click', e => { if (offen() && e.target.closest?.(SCHUBLADE)?.contains(e.target.closest('a'))) schublade(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && offen()) { e.preventDefault(); A.navZu(); } });
addEventListener('hashchange', () => { if (offen()) schublade(false); });

let MERK = { id: '', aktiv: '', oben: 0 };
const aktuell = n => n.querySelector('[aria-current="page"]') || n.querySelector('a.aktiv');
/** Vor dem Neuzeichnen: Rollposition der Leiste merken */
export function merken(auId) {
  const n = typeof document !== 'undefined' && document.getElementById('au-ablauf');
  if (n && n.dataset.au === auId) MERK = { id: auId, aktiv: aktuell(n)?.getAttribute('href') || '', oben: n.scrollTop };
}
/** Nach dem Zeichnen: gleiche Seite (Abgleich, Neuzeichnen) → Rollposition wie vorher; sonst die Rollposition des Auftrags und den geöffneten Eintrag in Sicht holen */
export function inSichtHolen(n, auId) {
  if (!n) return;
  const z = aktuell(n), k = z?.getAttribute('href') || '';
  const zu = z?.closest('.an-anlage');      // Schritt über einen Link außerhalb der Leiste geöffnet: seine Anlage aufklappen
  if (zu?.querySelector('.an-schritte[hidden]') && !(MERK.id === auId && MERK.aktiv === k)) { anlageKlappen(zu, true); merkSetzen(auId, 'anl-' + zu.dataset.anlage, true); }
  if (MERK.id === auId) n.scrollTop = MERK.oben;
  if (!(MERK.id === auId && MERK.aktiv === k) && z && n.scrollHeight > n.clientHeight + 1) {
    const r = z.getBoundingClientRect(), q = n.getBoundingClientRect();
    if (r.top < q.top || r.bottom > q.bottom) n.scrollTop += r.top - q.top - Math.max(0, (q.height - r.height) / 2);
  }
  MERK = { id: auId, aktiv: k, oben: n.scrollTop };
}
