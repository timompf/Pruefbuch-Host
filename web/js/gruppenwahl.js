// BMA Servicebuch – Meldegruppen auswählen (Rückmeldung 13.12.2026): Kacheln zum Antippen und eine Reihe „von – bis“ statt einer Nummernliste
// (Bereich einer Anlage, „In Inbetriebnahme holen“). Ein Feldblock je Dialog.
import { $, $$, esc } from './kern.js';
import { gruppenKacheln, reihe } from './bereiche.js';

const HOECHSTENS = 300;   // so viele noch nicht angelegte Gruppen lassen sich auf einmal vormerken
const kachel = k => `<button type="button" class="gwchip${k.an ? ' an' : ''}${k.fehlt ? ' fehlt' : ''}" data-mg="${k.mg}" aria-pressed="${k.an ? 'true' : 'false'}" title="Meldegruppe ${k.mg}${k.text ? ' – ' + esc(k.text) : ''}${k.fehlt ? ' (noch nicht angelegt)' : ''}">${k.mg}</button>`;
const anzahlText = n => (n ? `${n} gewählt` : 'keine gewählt');
/** Feldblock. alle: vorhandene Gruppen [{ mg, text? }], gewaehlt: Nummern.
    o.frei: auch noch nicht angelegte Nummern lassen sich vormerken · o.titel · o.bereiche: { Bereichs-ID: [Nummern] } für die Auswahl „#f-bereich“ im selben Dialog */
export function gruppenWahlHtml(alle = [], gewaehlt = [], o = {}) {
  const K = gruppenKacheln(alle, o.frei ? gewaehlt : (gewaehlt || []).filter(n => alle.some(g => +g.mg === +n)));
  return `<fieldset class="feld breit gruppenwahl" id="gw" data-max="${o.max || 9999}"${o.frei ? ' data-frei="1"' : ''}${o.bereiche ? ` data-bereiche="${esc(JSON.stringify(o.bereiche))}"` : ''}>
    <legend>${esc(o.titel || 'Meldegruppen')}${o.pflicht ? ' *' : ''} <small class="mut" id="gw-anz">${anzahlText(K.filter(k => k.an).length)}</small></legend>
    <div class="gw-chips" id="gw-chips">${K.map(kachel).join('')}</div>${alle.length ? '' : `<p class="leer gw-leer">${o.frei ? 'Noch keine Meldegruppen angelegt – Nummern lassen sich über „von – bis“ vormerken.' : 'Keine Meldegruppen vorhanden.'}</p>`}
    <div class="gw-reihe"><span class="gw-vb"><label>Gruppe von <input id="gw-von" inputmode="numeric" maxlength="4"></label><label>bis <input id="gw-bis" inputmode="numeric" maxlength="4"></label></span>
      <span class="gw-vb"><button type="button" class="b klein" data-gwplus>Auswählen</button>${alle.length > 1 ? '<button type="button" class="b klein" data-gwalle>Alle</button>' : ''}<button type="button" class="b klein" data-gwkeine>Keine</button></span></div>
    <small class="mut">Gruppen antippen, um sie zu wählen oder abzuwählen. Für viele auf einmal die Reihe „von – bis“ („bis“ leer = eine Gruppe).</small></fieldset>`;
}
const zaehlen = d => { const z = $('#gw-anz', d); if (z) z.textContent = anzahlText($$('#gw-chips .gwchip.an', d).length); };
const setze = (c, an) => { c.classList.toggle('an', an); c.setAttribute('aria-pressed', an ? 'true' : 'false'); };
/** Gruppen im Feldblock wählen (an = false: abwählen); noch nicht angelegte nur, wenn der Block sie zulässt → Anzahl der betroffenen Gruppen */
export function gruppenWahlSetzen(d, mgs, an = true) {
  const box = $('#gw-chips', d), frei = !!$('#gw', d)?.dataset.frei; let n = 0, neu = 0;
  for (const mg of [...new Set((mgs || []).map(Number))]) {
    let c = $(`.gwchip[data-mg="${mg}"]`, box);
    if (!c && an && frei) { if (++neu > HOECHSTENS) throw new Error(`Höchstens ${HOECHSTENS} noch nicht angelegte Gruppen auf einmal.`); box.insertAdjacentHTML('beforeend', kachel({ mg, an: true, fehlt: true })); n++; continue; }
    if (!c) continue;
    if (!an && c.classList.contains('fehlt')) c.remove(); else setze(c, an);
    n++;
  }
  if (neu) { $('.gw-leer', d)?.remove(); [...box.children].sort((x, y) => x.classList.contains('fehlt') - y.classList.contains('fehlt') || x.dataset.mg - y.dataset.mg).forEach(c => box.append(c)); }
  zaehlen(d); return n;
}
/** offene Reihe „von – bis“ übernehmen → Anzahl gewählter Gruppen (0, wenn nichts eingetragen ist) */
function reiheAnwenden(d) {
  const von = $('#gw-von', d), bis = $('#gw-bis', d); if (!von) return 0;
  const R = reihe(von.value, bis.value, +$('#gw', d).dataset.max || 9999); if (!R.length) return 0;
  const n = gruppenWahlSetzen(d, R);
  if (!n) throw new Error(R.length > 1 ? `Im Bereich ${R[0]}–${R[R.length - 1]} gibt es keine Meldegruppe.` : `Die Meldegruppe ${R[0]} gibt es nicht.`);
  von.value = ''; bis.value = ''; return n;
}
/** gewählte Gruppennummern, aufsteigend; eine noch offene Reihe „von – bis“ zählt mit */
export function gruppenWahlLesen(d) {
  if (!$('#gw', d)) return [];
  reiheAnwenden(d);
  return $$('#gw-chips .gwchip.an', d).map(c => +c.dataset.mg).sort((x, y) => x - y);
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const c = e.target?.closest?.('.gwchip'), k = e.target?.closest?.('[data-gwplus],[data-gwalle],[data-gwkeine]'); if (!c && !k) return;
    const d = (c || k).closest('dialog') || document, f = d.querySelector?.('.fehler'); if (f) f.textContent = '';
    if (c) { if (c.classList.contains('fehlt')) c.remove(); else setze(c, !c.classList.contains('an')); zaehlen(d); return; }
    try {
      if (k.hasAttribute('data-gwplus')) { if (!reiheAnwenden(d)) throw new Error('Bitte „von“ eintragen.'); }
      else gruppenWahlSetzen(d, $$('#gw-chips .gwchip', d).map(x => +x.dataset.mg), k.hasAttribute('data-gwalle'));
    } catch (err) { if (f) f.textContent = err.message; }
  });
  document.addEventListener('change', e => {   // „Bereich“ wählen markiert dessen Meldegruppen
    const s = e.target?.closest?.('#f-bereich'), g = s && (s.closest('dialog') || document).querySelector('#gw[data-bereiche]'); if (!g || !s.value) return;
    let B = {}; try { B = JSON.parse(g.dataset.bereiche); } catch (err) { /* ohne Zuordnung */ }
    gruppenWahlSetzen(s.closest('dialog') || document, B[s.value] || []);
  });
}
