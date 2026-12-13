// BMA Servicebuch – gemeinsame Teile der Melder-Matrix (Auftrag vom 13.12.2026): Zelle mit dem Symbol des Meldertyps,
// freier Filter über der Matrix, Zusammenfassungen darunter (nach Meldertyp und Primärleitung). Die Logik steht in melderpruefung.js.
import { A, $, $$, esc } from './kern.js';
import { symbolFuer } from './plaene.js';
import * as MP from './melderpruefung.js';

const FILTER = { ort: '', text: '', status: '', typ: '', ring: '' };
let MELDER = [], OPT = {};
const MARKE = { ok: '✓', mangel: '✗', pnm: '–', np: '–' };
/** Zeichen des Stands in der Zelle (frueher: { q } = früher im Jahr geprüft) */
export const marke = (z, frueher) => MARKE[z] || (z === 'frueher' && frueher ? 'Q' + frueher.q : '');
/** Inhalt einer Zelle: Symbol des Meldertyps auf weißem Grund, darunter Nummer und Zeichen des Stands */
export const zelleInhalt = (art, nr, zeichen = '') => `<span class="mzs"><svg viewBox="0 0 24 24" aria-hidden="true">${symbolFuer(art || '?')}</svg></span><span class="mzn">${esc(nr)}${zeichen ? `<i>${esc(zeichen)}</i>` : ''}</span>`;

const wahl = (id, leer, W, akt) => `<select id="${id}" data-mx="${id.slice(3)}" aria-label="${esc(leer)}"><option value="">${esc(leer)}</option>${W.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(akt) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
/** Filterleiste über der Matrix. ort: Kennung der Seite (wechselt sie, beginnt der Filter leer) · M: Melder { key, mg, nr, art, artName, ort, text, ring, zustand, bem }
    o.stand: wählbare Stände (Vorgabe: alle) · o.frueher: Spalte „früher im Jahr“ in der Zusammenfassung */
export function filterLeiste(ort, M, o = {}) {
  if (FILTER.ort !== ort) Object.assign(FILTER, { ort, text: '', status: '', typ: '', ring: '' });
  MELDER = M; OPT = o;
  const T = new Map(), R = new Set(); for (const m of M) { if (m.art) T.set(m.art, m.artName || m.art); R.add(m.ring ? String(m.ring) : '-'); }
  if (FILTER.typ && !T.has(FILTER.typ)) FILTER.typ = ''; if (FILTER.ring && !R.has(FILTER.ring)) FILTER.ring = '';
  const ringe = [...R].sort((a, b) => (a === '-') - (b === '-') || a.localeCompare(b, 'de', { numeric: true })), stand = MP.FILTER_STAND.filter(s => !o.stand || o.stand.includes(s[0]));
  return `<div class="mxfilter" id="mx-filter" role="search">
    <input type="search" id="mx-text" data-mx="text" value="${esc(FILTER.text)}" placeholder="Filtern: Gruppe (3 oder 1-5), Melder (3/2), Typ, Ort, Text …" aria-label="Melder filtern" autocomplete="off">
    ${wahl('mx-status', 'jeder Stand', stand, FILTER.status)}${T.size > 1 ? wahl('mx-typ', 'alle Meldertypen', [...T].sort((a, b) => a[1].localeCompare(b[1], 'de')).map(([k, n]) => [k, `${k} – ${n}`]), FILTER.typ) : ''}${ringe.length > 1 ? wahl('mx-ring', 'alle Primärleitungen', ringe.map(r => [r, r === '-' ? 'ohne Angabe' : 'Primärleitung ' + r]), FILTER.ring) : ''}
    <button type="button" class="b klein" data-a="mxLeer" id="mx-leer">Filter löschen</button><span class="mut" id="mx-treffer" aria-live="polite"></span></div>`;
}
const zahl = (n, cls = '') => `<td class="zahl${n && cls ? ' ' + cls : ''}">${n || '–'}</td>`;
function tabelle(titel, kopf, L, ges, frueher, sym) {
  const zeile = (z, name, s) => `<tr><td>${s ? `<span class="mx-name"><svg class="mx-sym" viewBox="0 0 24 24" aria-hidden="true">${symbolFuer(z.schluessel === '-' ? '?' : z.schluessel)}</svg><span>${name}</span></span>` : name}</td>${zahl(z.n)}${zahl(z.ok)}${zahl(z.mangel, 'rot')}${zahl(z.nicht)}${frueher ? zahl(z.frueher) : ''}${zahl(z.offen, 'offen')}</tr>`;
  return `<div class="tabelle-rahmen"><table class="liste eng mx-tab ${sym ? 'mx-typ' : 'mx-ring'}"><caption>${esc(titel)}</caption><thead><tr><th>${esc(kopf)}</th><th class="zahl">Melder</th><th class="zahl">geprüft</th><th class="zahl">Mangel</th><th class="zahl" title="Prüfen nicht möglich oder nicht prüfpflichtig">nicht prüfbar</th>${frueher ? '<th class="zahl" title="in einer früheren Prüfung dieses Jahres geprüft">früher im Jahr</th>' : ''}<th class="zahl">offen</th></tr></thead>
    <tbody>${L.map(z => zeile(z, sym && z.schluessel !== '-' ? `<b>${esc(z.schluessel)}</b> ${esc(z.name)}` : esc(z.name), sym)).join('')}${zeile(ges, 'Summe', false).replace('<tr>', '<tr class="summe">')}</tbody></table></div>`;   // Summe als Zeile: am Handy wird die Tabelle zu Karten
}
/** Zusammenfassung unter der Matrix */
export function auswertungHtml(M, o = {}, gefiltert = false, alle = M.length) {
  const AW = MP.auswertung(M), fr = !!o.frueher;
  if (!alle) return '';
  return `<h3>Zusammenfassung <small class="mut">${gefiltert ? `gefiltert: ${M.length} von ${alle} Meldern` : `${alle} Melder`}</small></h3>
    ${M.length ? `<div class="mx-tabellen">${tabelle('Nach Meldertyp', 'Meldertyp', AW.typen, AW.gesamt, fr, true)}${tabelle('Nach Primärleitung', 'Primärleitung', AW.ringe, AW.gesamt, fr, false)}</div>` : '<p class="leer">Kein Melder passt zum Filter.</p>'}`;
}
/** Filter auf die gezeichnete Matrix anwenden: Zellen und leere Gruppen ausblenden, Trefferzahl und Zusammenfassung nachziehen */
export function anwenden(c = document) {
  const akt = MP.filterAktiv(FILTER), nach = new Map(MELDER.map(m => [m.key, m])), T = MELDER.filter(m => MP.passt(m, FILTER)), ja = new Set(T.map(m => m.key));
  for (const z of $$('.melder-matrix .mzeile', c)) { let n = 0; for (const b of $$('.mz[data-k]', z)) { const an = !nach.has(b.dataset.k) || ja.has(b.dataset.k); b.hidden = !an; if (an) n++; } z.hidden = akt && !n; }
  const tr = $('#mx-treffer', c); if (tr) tr.textContent = akt ? `${T.length} von ${MELDER.length} Meldern` : '';
  const l = $('#mx-leer', c); if (l) l.disabled = !akt;
  const aw = $('#mx-auswertung', c); if (aw) aw.innerHTML = auswertungHtml(T, OPT, akt, MELDER.length);
  const kein = $('#mx-kein', c); if (kein) kein.hidden = !(akt && !T.length);
}
if (typeof document !== 'undefined') {
  const lies = e => { const el = e.target?.closest?.('#mx-filter [data-mx]'); if (!el) return; FILTER[el.dataset.mx] = el.value; anwenden(); };
  document.addEventListener('input', lies); document.addEventListener('change', lies);
}
A.mxLeer = () => { Object.assign(FILTER, { text: '', status: '', typ: '', ring: '' }); for (const el of $$('#mx-filter [data-mx]')) el.value = ''; anwenden(); $('#mx-text')?.focus(); };
