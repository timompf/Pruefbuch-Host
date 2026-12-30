// BMA Servicebuch – Eingabe „Techniker“ mit mehreren Namen und Schalter „Hauptzuständig“ (29.12.2026): je Techniker eine Zeile, darunter „＋ Techniker“.
// Genutzt im Auftragsdialog (anlage.js) und je Anlage im Auftrag (auftragsbuch.js). Regeln: zuweisung.js.
import { esc, listenAttr } from './kern.js';
import { namen } from './zuweisung.js';

const zeile = (name, haupt, id, erste) => `<div class="zuw-zeile"><input${erste ? ` id="${esc(id)}"` : ''} data-zuwname ${listenAttr(id + '-l')} value="${esc(name)}" maxlength="200" aria-label="Techniker">`
  + `<button type="button" class="b klein zuw-haupt" data-zuwhaupt aria-pressed="${haupt ? 'true' : 'false'}" title="Kennzeichnet als Einziger Stunden und Material als nachgewiesen (verbucht)">Hauptzuständig</button>`
  + `<button type="button" class="b klein zuw-weg" data-zuwweg title="Techniker entfernen" aria-label="Techniker entfernen">×</button></div>`;
/** Feld; z = { techniker: [] | Text, haupt }. Die erste Eingabe trägt die Kennung id */
export function zuweisungHtml(z, { werte = [], id = 'f-techniker', hilfe = '' } = {}) {
  const L = namen([z.haupt && !namen(z.techniker).some(n => n === z.haupt) ? z.haupt : '', z.techniker].flat()), W = typeof werte === 'function' ? werte() : werte;
  return `<div class="feld breit zuw" data-zuw="${esc(id)}"><span>Techniker</span>${(L.length ? L : ['']).map((n, i) => zeile(n, !!z.haupt && n === z.haupt, id, i === 0)).join('')}
    <div><button type="button" class="b klein" data-zuwplus>＋ Techniker</button></div><datalist id="${esc(id)}-l">${W.map(x => `<option value="${esc(x)}">`).join('')}</datalist>${hilfe ? `<small class="mut">${esc(hilfe)}</small>` : ''}</div>`;
}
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
  if (plus) { plus.parentElement.insertAdjacentHTML('beforebegin', zeile('', false, box.dataset.zuw, false)); plus.parentElement.previousElementSibling.querySelector('input').focus(); return; }
  if (h) { const an = h.getAttribute('aria-pressed') === 'true'; box.querySelectorAll('[data-zuwhaupt]').forEach(b => b.setAttribute('aria-pressed', 'false')); h.setAttribute('aria-pressed', an ? 'false' : 'true'); return; }
  const Z = [...box.querySelectorAll('.zuw-zeile')], z = weg.closest('.zuw-zeile');
  if (Z.length > 1) { z.remove(); const e1 = box.querySelector('[data-zuwname]'); e1.id = box.dataset.zuw; e1.focus(); } else { z.querySelector('input').value = ''; z.querySelector('[data-zuwhaupt]').setAttribute('aria-pressed', 'false'); z.querySelector('input').focus(); }
});
