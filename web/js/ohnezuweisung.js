// BMA Servicebuch – Vermerk „ohne Zuweisung begonnen“ (23.12.2026): Der Server nimmt Vorgänge an, die ein Konto nur mit Zuweisung beginnen durfte, und
// setzt am Vorgang ohne_zuweisung = { von, zeit }. Wer Aufträge anlegen darf (Büro), sieht sie am Auftrag und unter Vorgänge › Aufträge und nimmt sie zur Kenntnis.
import { A, UI, esc, de } from './kern.js';
import { hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';

const name = v => F.VORGAENGE[v.anlass] || v.art;
/** Vorgänge mit Vermerk (eines Auftrags oder alle), jüngste zuerst; leer für alle, die keine Aufträge anlegen dürfen */
export function offene(auftrag = '') {
  if (!F.darf(1) || !F.darfTaetig('auftraege')) return [];
  const w = v => v.ohne_zuweisung && !v.weg && (!auftrag || v.auftrag === auftrag);
  return [...liste('einsatz', w).map(e => ({ ...e, quelle: 'einsatz', anlass: F.EINSATZ_TAET[e.art] })), ...liste('pruefung', w).map(p => ({ ...p, quelle: 'pruefung', anlass: F.PRUEF_TAET[p.art] }))]
    .sort((x, y) => String(y.ohne_zuweisung.zeit || '').localeCompare(String(x.ohne_zuweisung.zeit || '')));
}
/** Hinweiskasten; auftrag = Kennung (am Auftrag) oder '' (Liste aller) */
export function hinweis(auftrag = '') {
  const L = offene(auftrag); if (!L.length) return '';
  return `<div class="hinweis" id="ohne-zuweisung"><b>Ohne Zuweisung begonnen</b><ul class="knopfspalte">${L.map(v => `<li><span>${auftrag ? esc(name(v)) : `<a href="${esc(PH.vorgangLink({ id: v.id, auftrag: v.auftrag && hol(v.auftrag) ? v.auftrag : '' }))}">${esc(name(v))}</a> · ${esc(F.anlageTitel(hol(v.anlage)))}`} · ${esc(v.ohne_zuweisung.von || '')}, ${de(String(v.ohne_zuweisung.zeit || '').slice(0, 10))}</span>
    <button type="button" class="b klein" data-a="ozGesehen" data-id="${esc(v.id)}" data-quelle="${v.quelle}">Zur Kenntnis genommen</button></li>`).join('')}</ul></div>`;
}
A.ozGesehen = el => { speichere(el.dataset.quelle, el.dataset.id, { ohne_zuweisung: null }); UI.neuZeichnen(); };
