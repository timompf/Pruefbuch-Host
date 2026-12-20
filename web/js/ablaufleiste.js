// BMA Servicebuch – Ablaufleiste eines Auftrags (Auftragskette Stufe 1, Entwurf 18.12.2026, Abschnitt 3):
// „Auftrag“, die Schritte in ihrer Reihenfolge mit Stand, „Abschluss“. Eine Zeile, wischbar – kein „Mehr“.
import { esc } from './kern.js';
import * as K from './kette.js';

const STANDTEXT = { ...K.STAND_NAMEN, fehlt: 'nicht verfügbar' };
/** Adresse eines Eintrags der Kette: Vorgang → Phasenreiter; Arbeiten → Bericht; Dokumentation → Dokumente; sonst die Schrittseite */
export const schrittZiel = (auId, s) => s.stand !== 'fehlt' && s.vorgang ? `phase-${s.vorgang}` : s.art === 'arbeiten' ? 'bericht' : s.art === 'doku' ? 'dokumente' : `schritt-${s.id}`;
/** Kennung des Eintrags in der Leiste (data-reiter) */
export const schrittReiter = s => s.stand !== 'fehlt' && s.vorgang ? `phase-${s.vorgang}` : s.art === 'arbeiten' ? 'arbeiten' : s.art === 'doku' ? 'dokumente' : `schritt-${s.id}`;
/** Leiste zeichnen. kette = [{ id, art, name, stand, vorgang }], aktiv = Kennung des geöffneten Eintrags ('uebersicht', 'arbeiten', 'phase-<id>' …);
 *  neu = true (Teil F, 19.12.2026): letzter Eintrag ist „＋“ – Schritt anlegen, für alle, die Aufträge ändern dürfen */
export function leisteHtml({ auftrag, kette = [], aktiv = '', neu = false } = {}) {
  const id = esc(auftrag.id), a = (k, href, innen, extra = '') => `<a href="#/auftrag/${id}${href ? '/' + esc(href) : ''}" data-reiter="${esc(k)}" class="${k === aktiv ? 'aktiv' : ''}"${k === aktiv ? ' aria-current="page"' : ''}${extra}>${innen}</a>`;
  return `<nav class="ablaufleiste" id="au-ablauf" aria-label="Ablauf des Auftrags">${a('uebersicht', '', '<span class="al-name">Auftrag</span>')}${kette.map(s => {
    const st = STANDTEXT[s.stand] || s.stand;
    return a(schrittReiter(s), schrittZiel(auftrag.id, s), `<span class="al-z" aria-hidden="true">${esc(K.STAND_ZEICHEN[s.stand] || '○')}</span><span class="al-name">${esc(s.name)}</span>`, ` data-stand="${esc(s.stand)}" data-art="${esc(s.art)}" title="${esc(s.name)} – ${esc(st)}" aria-label="${esc(s.name)}, ${esc(st)}"`);
  }).join('')}${neu ? `<button type="button" class="al-neu" id="al-neu" data-a="auVorgang" data-au="${id}" aria-label="Schritt anlegen" title="Schritt anlegen (Inbetriebnahme, Sachverständigenabnahme, Unterweisung …)">＋</button>` : ''}</nav>`;
}
let MERK = { id: '', aktiv: '', links: 0 };
/** Vor dem Neuzeichnen: Rollposition der Leiste merken */
export function merken(auId) {
  const n = typeof document !== 'undefined' && document.getElementById('au-ablauf');
  if (n && n.dataset.au === auId) MERK = { id: auId, aktiv: n.querySelector('a.aktiv')?.dataset.reiter || '', links: n.scrollLeft };
}
/** Nach dem Zeichnen: gleiche Seite → Rollposition wie vorher; sonst den geöffneten bzw. den laufenden Schritt in Sicht holen */
export function inSichtHolen(n, auId) {
  if (!n) return;
  n.dataset.au = auId;
  const akt = n.querySelector('a.aktiv'), k = akt?.dataset.reiter || '';
  if (MERK.id === auId && MERK.aktiv === k) { n.scrollLeft = MERK.links; return; }
  const ziel = akt && k !== 'uebersicht' ? akt : n.querySelector('a[data-stand="laeuft"]') || n.querySelector('a[data-stand="pausiert"]') || akt;
  if (!ziel) return;
  const r = ziel.getBoundingClientRect(), q = n.getBoundingClientRect();
  if (r.left < q.left || r.right > q.right) n.scrollLeft += r.left - q.left - Math.max(0, (q.width - r.width) / 2);
  MERK = { id: auId, aktiv: k, links: n.scrollLeft };
}
