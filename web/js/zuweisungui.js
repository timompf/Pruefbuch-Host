// BMA Servicebuch – Eingabe „Techniker“ mit mehreren Namen und Schalter „Hauptzuständig“ (29.12.2026): je Techniker eine Zeile, darunter „＋ Techniker“.
// Genutzt im Auftragsdialog (anlage.js) und je Anlage im Auftrag (auftragsbuch.js); ohne „Hauptzuständig“ in den Termin-Fenstern (30.12.2026). Regeln: zuweisung.js.
import { esc, listenAttr, optMarke } from './kern.js';
import { namen, speicherform } from './zuweisung.js';

const zeile = (name, haupt, id, erste, ohne = false, pf = false) => `<div class="zuw-zeile"><input${erste ? ` id="${esc(id)}"${pf ? ' required' : ''}` : ''} data-zuwname ${listenAttr(id + '-l')} value="${esc(name)}" maxlength="200" aria-label="Techniker">`
  + (ohne ? '' : `<button type="button" class="b klein zuw-haupt" data-zuwhaupt aria-pressed="${haupt ? 'true' : 'false'}" title="Kennzeichnet als einziger Techniker Stunden und Material als nachgewiesen (verbucht)">Hauptzuständig</button>`)
  + `<button type="button" class="b loesch zuw-weg" data-zuwweg aria-label="Techniker entfernen" title="Techniker entfernen">×</button></div>`;
/** Feld; z = { techniker: [] | Text, haupt }. Die erste Eingabe trägt die Kennung id */
export function zuweisungHtml(z, { werte = [], id = 'f-techniker', hilfe = '', optional = '' } = {}) {
  const L = namen([z.haupt && !namen(z.techniker).some(n => n === z.haupt) ? z.haupt : '', z.techniker].flat()), W = typeof werte === 'function' ? werte() : werte;
  return `<div class="feld breit zuw" data-zuw="${esc(id)}"><span>Techniker${optional ? optMarke(optional) : ''}</span>${(L.length ? L : ['']).map((n, i) => zeile(n, !!z.haupt && n === z.haupt, id, i === 0)).join('')}
    <div><button type="button" class="b klein" data-zuwplus>＋ Techniker</button></div><datalist id="${esc(id)}-l">${W.map(x => `<option value="${esc(x)}">`).join('')}</datalist>${hilfe ? `<small class="mut">${esc(hilfe)}</small>` : ''}</div>`;
}
/** Techniker eines Termins: mehrere Namen ohne Hauptzuständigen; pflicht = mindestens einer */
export function technikerFeld(wert, { werte = [], id, pflicht = false } = {}) {
  const L = namen(wert);
  return `<div class="feld zuw ohne-haupt" data-zuw="${esc(id)}"><span>Techniker${pflicht ? ' *' : ''}</span>${(L.length ? L : ['']).map((n, i) => zeile(n, false, id, i === 0, true, pflicht)).join('')}
    <div><button type="button" class="b klein" data-zuwplus>＋ Techniker</button></div><datalist id="${esc(id)}-l">${werte.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>`;
}
/** Vorschlag im Termin-Fenster austauschen (andere Anlage) */
export function technikerSetzen(d, wert) {
  const box = d.querySelector('.zuw.ohne-haupt'), L = namen(wert), pf = box.querySelector('[data-zuwname]').required; box.querySelectorAll('.zuw-zeile').forEach(z => z.remove());
  box.querySelector('[data-zuwplus]').parentElement.insertAdjacentHTML('beforebegin', (L.length ? L : ['']).map((n, i) => zeile(n, false, box.dataset.zuw, i === 0, true, pf)).join(''));
  box.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Techniker eines Termin-Fensters in Speicherform */
export const technikerLesen = d => speicherform([...d.querySelectorAll('[data-zuwname]')].map(i => i.value));
/** → { techniker: [], haupt } */
export function zuweisungLesen(bereich) {
  const Z = [...bereich.querySelectorAll('[data-zuw] .zuw-zeile')], wert = z => z.querySelector('[data-zuwname]').value.trim();
  const h = Z.find(z => z.querySelector('[data-zuwhaupt]').getAttribute('aria-pressed') === 'true');
  return { techniker: namen(Z.map(wert)), haupt: h ? wert(h) : '' };
}
/** Anzeige einer Zuweisung unter der Anlage: „Bob Bau (hauptzuständig), Tom Tech“ ('' ohne Techniker) */
export const technikerZeile = z => { const L = [...new Set([z.haupt, ...z.techniker])].filter(Boolean); return L.length ? `<br><small class="zuw-anzeige">Techniker: ${L.map(n => `${esc(n)}${n === z.haupt ? ' <b>(hauptzuständig)</b>' : ''}`).join(', ')}</small>` : ''; };
/** Techniker des Auftrags für die Übersicht */
export const technikerText = au => { const L = namen([au.hauptzustaendig, au.techniker].flat()); return L.length ? L.map(n => `${esc(n)}${n === au.hauptzustaendig ? ' <small class="mut">(hauptzuständig)</small>' : ''}`).join(', ') : ''; };

document.addEventListener('click', e => {
  const plus = e.target.closest?.('[data-zuwplus]'), weg = e.target.closest?.('[data-zuwweg]'), h = e.target.closest?.('[data-zuwhaupt]'), box = (plus || weg || h)?.closest('[data-zuw]'); if (!box) return;
  if (plus) { plus.parentElement.insertAdjacentHTML('beforebegin', zeile('', false, box.dataset.zuw, false, box.classList.contains('ohne-haupt'))); plus.parentElement.previousElementSibling.querySelector('input').focus(); return; }
  if (h) { const an = h.getAttribute('aria-pressed') === 'true'; box.querySelectorAll('[data-zuwhaupt]').forEach(b => b.setAttribute('aria-pressed', 'false')); h.setAttribute('aria-pressed', an ? 'false' : 'true'); return; }
  const Z = [...box.querySelectorAll('.zuw-zeile')], z = weg.closest('.zuw-zeile');
  const pf = box.querySelector('[data-zuwname]').required;
  if (Z.length > 1) { z.remove(); const e1 = box.querySelector('[data-zuwname]'); e1.id = box.dataset.zuw; e1.required = pf; e1.focus(); } else { z.querySelector('input').value = ''; z.querySelector('[data-zuwhaupt]')?.setAttribute('aria-pressed', 'false'); z.querySelector('input').focus(); }
  box.dispatchEvent(new Event('change', { bubbles: true }));
});
