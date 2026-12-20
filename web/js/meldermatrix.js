// BMA Servicebuch – gemeinsame Teile der Melder-Matrix (Auftrag vom 13.12.2026): Zelle mit dem Symbol des Meldertyps,
// freier Filter über der Matrix, Zusammenfassungen darunter (nach Meldertyp und Primärleitung). Die Logik steht in melderpruefung.js.
import { A, $, $$, esc, heute, dialog } from './kern.js';
import { symbolFuer } from './plaene.js';
import * as MP from './melderpruefung.js';
import { istAuto } from './fach.js';
import { alterUebersicht, gruppenKurz } from './melderalter.js';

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
/** Melderalter-Übersicht (Auftrag 20.12.2026, ersetzt die Spalten „Art“ und „Melderalter“ rechts): Kennzahlen und Tabelle nach Herstellungsjahr
    mit Alter, Meldergruppen, frühestem Austausch, fällig und im nächsten Jahr fällig. Steht im Popup „Melderalter“. M: Melder mit { mg, jahr, tausch } */
export function alterHtml(M, tag = heute()) {
  const U = alterUebersicht(M, tag); if (!U.n) return '<p class="leer">Keine Melder.</p>';
  const z = (n, cls) => `<td class="zahl${n && cls ? ' ' + cls : ''}">${n || '–'}</td>`;
  const zeile = (r, jahr, alter, cls = '') => `<tr${cls ? ` class="${cls}"` : ''}><td>${jahr}</td><td class="zahl">${alter}</td>${z(r.n)}<td>${esc(gruppenKurz(r.gruppen))}</td><td>${r.tausch ? esc(r.tausch.split('-').reverse().join('.')) : '–'}</td>${z(r.faellig, 'rot')}${z(r.bald, 'offen')}</tr>`;
  return `<section class="mx-alter" id="mx-alter">
    ${U.mitAlter ? `<div class="kennzahlen"><span>Ø <b>${U.schnitt}</b> ${U.schnitt === 1 ? 'Jahr' : 'Jahre'}</span><span>ältester Jahrgang <b>${U.aeltestes}</b></span><span><b class="${U.faellig ? 'rot' : ''}">${U.faellig}</b> Austausch fällig</span><span><b>${U.bald}</b> im nächsten Jahr fällig</span>${U.ohne.n ? `<span><b>${U.ohne.n}</b> ohne Angabe</span>` : ''}</div>` : '<p class="mut">Bei keinem Melder ist ein Melderalter eingetragen.</p>'}
    ${U.mitAlter ? `<div class="tabelle-rahmen"><table class="liste eng mx-tab mx-alter-tab"><caption>Nach Herstellungsjahr</caption><thead><tr><th>Herstellungsjahr</th><th class="zahl">Alter (Jahre)</th><th class="zahl">Melder</th><th>Meldergruppen</th><th title="frühester Austausch im Jahrgang (Melderalter plus Frist)">Austausch ab</th><th class="zahl">fällig</th><th class="zahl" title="Austausch innerhalb der nächsten zwölf Monate">nächstes Jahr</th></tr></thead>
    <tbody>${U.zeilen.map(r => zeile(r, r.jahr, r.alter, r.faellig ? 'faellig' : '')).join('')}${U.ohne.n ? zeile({ ...U.ohne, faellig: 0, bald: 0, tausch: '' }, '<span class="mut">ohne Angabe</span>', '–') : ''}${zeile({ n: U.n, gruppen: [], faellig: U.faellig, bald: U.bald, tausch: '' }, 'Summe', '–', 'summe')}</tbody></table></div>` : ''}</section>`;
}
// Vorschau unter der Matrix (Auftraggeber 20.12.2026): statt der Tabellen nebeneinander (große Lücken, wenn eine Tabelle zu Karten wird) feste Kacheln
// mit grober Übersicht; ein Tipp auf die Kachel öffnet die genauen Tabellen im Popup. Die Kacheln folgen dem Filter über der Matrix.
let LETZTE = { M: [], o: {}, titel: '' };
const kachel = (w, titel, inhalt) => `<button type="button" class="kachel mx-k" data-a="mxDetails" data-w="${w}" id="mx-k-${w}" title="Details: ${esc(titel)}"><h3>${esc(titel)}</h3><span class="mx-kz">${inhalt}</span><span class="mx-mehr">Details ›</span></button>`;
const teil = (n, text, cls = '') => `<span class="${cls}"><b>${n}</b> ${esc(text)}</span>`;
const erste = (L, max, f) => L.slice(0, max).map(f).join('') + (L.length > max ? `<span class="mut">+ ${L.length - max} weitere</span>` : '');
function vorschauHtml(M, o) {
  const AW = MP.auswertung(M), g = AW.gesamt, K = [];
  K.push(kachel('stand', 'Prüfstand', [teil(g.n, 'Melder'), g.ok ? teil(g.ok, 'geprüft') : '', g.mangel ? teil(g.mangel, 'Mangel', 'rot') : '', g.nicht ? teil(g.nicht, 'nicht prüfbar') : '', o.frueher && g.frueher ? teil(g.frueher, 'früher im Jahr') : '', teil(g.offen, 'offen', g.offen ? 'offen' : '')].join('')));
  K.push(kachel('typ', 'Meldertypen', erste(AW.typen, 3, z => `<span><svg class="mx-sym" viewBox="0 0 24 24" aria-hidden="true">${symbolFuer(z.schluessel === '-' ? '?' : z.schluessel)}</svg>${esc(z.schluessel === '-' ? 'ohne Typ' : z.schluessel)} <b>${z.n}</b></span>`)));
  K.push(kachel('ring', 'Primärleitungen', erste(AW.ringe, 4, z => `<span>${z.schluessel === '-' ? 'ohne Angabe' : esc(/^\d/.test(z.name) ? 'Ltg. ' + z.name : z.name)} <b>${z.n}</b></span>`)));
  if (o.alter) { const U = alterUebersicht(M, heute());
    K.push(kachel('alter', 'Melderalter', U.mitAlter ? [`<span>Ø <b>${U.schnitt}</b> ${U.schnitt === 1 ? 'Jahr' : 'Jahre'}</span>`, teil(U.faellig, 'Austausch fällig', U.faellig ? 'rot' : ''), U.bald ? teil(U.bald, 'im nächsten Jahr') : '', U.ohne.n ? teil(U.ohne.n, 'ohne Angabe', 'mut') : ''].join('') : '<span class="mut">nicht eingetragen</span>')); }
  return `<div class="mx-vorschau">${K.join('')}</div>`;
}
/** Zusammenfassung unter der Matrix: Vorschau-Kacheln, Details im Popup · o.alter: zusätzlich die Kachel „Melderalter“ (Melder brauchen dann jahr und tausch) */
export function auswertungHtml(M, o = {}, gefiltert = false, alle = M.length) {
  if (!alle) return '';
  const titel = gefiltert ? `gefiltert: ${M.length} von ${alle} Meldern` : `${alle} Melder`;
  LETZTE = { M, o, titel };
  return `<h3>Zusammenfassung <small class="mut">${titel}</small></h3>
    ${M.length ? vorschauHtml(M, o) : '<p class="leer">Kein Melder passt zum Filter.</p>'}`;
}
/** Popup mit den genauen Tabellen der Zusammenfassung (w: stand | typ | ring | alter) */
export function detailsHtml(w, M = LETZTE.M, o = LETZTE.o) {
  if (w === 'alter') return alterHtml(M);
  const AW = MP.auswertung(M), fr = !!o.frueher;
  const typ = () => tabelle('Nach Meldertyp', 'Meldertyp', AW.typen, AW.gesamt, fr, true), ring = () => tabelle('Nach Primärleitung', 'Primärleitung', AW.ringe, AW.gesamt, fr, false);
  return `<div class="mx-tabellen">${w === 'typ' ? typ() : w === 'ring' ? ring() : typ() + ring()}</div>`;
}
const DETAIL_TITEL = { stand: 'Zusammenfassung', typ: 'Nach Meldertyp', ring: 'Nach Primärleitung', alter: 'Melderalter' };
A.mxDetails = el => dialog(`${DETAIL_TITEL[el.dataset.w] || 'Zusammenfassung'} · ${LETZTE.titel}`, detailsHtml(el.dataset.w), { breit: true, knoepfe: '<button class="b primaer" value="ok">Schließen</button>' });
// ---------- Raster wie im Service Assistant (Liste 13.12.2026): jeder Melder steht in der Spalte seiner Nummer, darüber die Nummern,
// links die Gruppe (bleibt beim seitlichen Rollen stehen), rechts die Zahlen der Gruppe. Die Zellen selbst erzeugen weiter die Ansichten.
const einzig = L => [...new Set(L.filter(Boolean).map(String))];
const kurzListe = (W, viele) => W.length > 2 ? `${W.length} ${viele}` : W.join(', ');
/** rechte Spalten: Kennung → [Titel, (Melder der Gruppe, Zeile) → Text, Klasse bei Wert] */
export const RECHTS = {
  gesamt: ['Gesamt', (L, z) => L.length || z.querySelectorAll('.mz[data-k]').length],
  ok: ['Geprüft', L => L.filter(m => m.zustand === 'ok').length],
  mangel: ['Mängel', L => L.filter(m => m.zustand === 'mangel').length, 'rot'],
  offen: ['Offen', L => L.filter(m => m.zustand === 'offen').length, 'offen'],
  ring: ['Primärleitung', L => kurzListe(einzig(L.map(m => m.ring)), 'Leitungen')],
  typ: ['Typ', L => kurzListe(einzig(L.map(m => m.art)), 'Typen')],
};
/** Angaben, die im Gruppenkopf stehen (Typ · geprüft/von · Ring) – sie erscheinen nicht noch einmal als Spalte rechts */
const IM_KOPF = new Set(['gesamt', 'ok', 'ring', 'typ']);
const zwei = n => String(n).padStart(2, '0');
/** Gruppenkopf als festes Raster (Auftraggeber 13.12.2026, 19:59): MG über dem Text, daneben klein untereinander Typ · geprüft/von · Ring, Schaltflächen untereinander.
    Typ: einheitlicher Meldertyp, bei verschiedenen automatischen Typen „autom.“, sonst „gemischt“ · geprüft: geprüft, Mangel oder früher im Jahr geprüft */
function kopfRaster(z, L, o) {
  const k = z.querySelector(':scope > .mkopf'); if (!k) return;
  const A = einzig(L.map(m => m.art)), R = einzig(L.map(m => m.ring)), n = L.length || z.querySelectorAll('.mz[data-k]').length;
  const typ = A.length === 1 ? A[0] : !A.length ? '–' : A.every(istAuto) ? 'autom.' : 'gemischt', gepr = L.filter(m => ['ok', 'mangel', 'frueher'].includes(m.zustand)).length;
  const ring = R.length === 1 ? (R[0].replace(/^(ring|loop|primärleitung)\s*/i, '') || R[0]) : R.length ? R.length + ' Ltg.' : '–';   // „Ring 7“ → 7: die Zeile ist die Primärleitung, der volle Name steht im Hinweis
  const M = [...k.querySelectorAll(':scope > .marke')]; if (M.length) { const w = document.createElement('span'); w.className = 'mmarken'; k.querySelector(':scope > b').after(w); w.append(...M); }
  k.classList.toggle('mm', !!k.querySelector(':scope > .mmarken')); k.classList.toggle('mc', !!k.querySelector(':scope > input[type=checkbox]'));
  k.querySelector(':scope > .minfo')?.remove();
  const html = `<span class="minfo"><span data-i="typ" title="Meldertyp${A.length > 1 ? ': ' + esc(A.join(', ')) : ''}">${esc(typ)}</span><span data-i="stand" title="${o.ohneStand ? 'Melder in der Gruppe' : (o.standTitel || 'geprüft') + ' / Melder in der Gruppe'}">${o.ohneStand ? zwei(n) : zwei(gepr) + '/' + zwei(n)}</span><span data-i="ring" title="Primärleitung${R.length ? ': ' + esc(R.join(', ')) : ''}">${esc(ring)}</span></span>`;
  (k.querySelector(':scope > small') || k.querySelector(':scope > b')).insertAdjacentHTML('afterend', html);
  const K = [...k.querySelectorAll(':scope > .b')]; k.classList.toggle('kb2', K.length > 2);
  K.forEach((b, i) => { b.dataset.kp = (i >> 1) + '' + (i & 1); });   // Platz der Schaltfläche: Spalte, Zeile
}
const ROLL = new Map();
/** Matrix ins Raster setzen. o.rechts: Kennungen aus RECHTS oder eigene Spalten [kennung, titel, (mg, Melder) → Text] · o.melder: Melder, falls keine Filterleiste sie liefert */
export function raster(c = document, o = OPT) {
  const M = o.melder || MELDER, SP = (o.rechts || ['mangel', 'offen']).filter(s => !IM_KOPF.has(Array.isArray(s) ? s[0] : s)).map(s => Array.isArray(s) ? { k: s[0], t: s[1], f: (L, z) => s[2](z.dataset.mg, L) } : { k: s, t: RECHTS[s][0], f: RECHTS[s][1], cls: RECHTS[s][2] });
  for (const mx of $$('.melder-matrix', c)) {
    const Z = $$(':scope > .mzeile', mx); if (!Z.length) { mx.classList.remove('raster'); continue; }
    const B = $$('.mz[data-k]', mx), max = MP.rasterSpalten([{ melder: B.map(b => ({ nr: b.dataset.k.split('/')[1] })) }]);
    mx.classList.add('raster'); mx.style.setProperty('--mx-max', max);
    const nach = new Map(M.map(m => [m.key, m])), lagen = new Set(); let eigen = false;
    for (const b of B) { const nr = +b.dataset.k.split('/')[1], m = nach.get(b.dataset.k) || {}; if (Number.isInteger(nr) && nr >= 1) b.style.gridColumn = nr;
      const q = b.classList.contains('frueher') && /Q([1-4])/.exec(b.querySelector('.mzn i')?.textContent || ''); if (q) b.classList.add('qf' + q[1]);
      // zusätzliche Markierungen wie im Service Assistant: Ecke für die Lage, eigene Angaben am Melder, Ergebnis früherer Prüfung
      // (der Farbstreifen für die Art des Melders wird nicht übernommen – Auftraggeber 13.12.2026, 17:39; die Art zeigt das Symbol)
      const lage = MP.lageWert(m.lage);
      if (lage) { b.classList.add(lage); lagen.add(lage); b.title += ' · ' + (lage === 'zd' ? 'Zwischendecke' : 'Zwischenboden'); }
      if (m.eigen) { b.classList.add('eigen'); eigen = true; b.title += ' · ' + m.eigen; }
      if (m.fe === 'mangel') b.classList.add('fm'); }
    mx.parentElement?.querySelector(':scope > .mx-zeichen')?.remove();
    if (lagen.size || eigen) mx.insertAdjacentHTML('afterend', `<p class="legende mx-zeichen">${lagen.has('zd') ? ' <span class="lg"><span class="mz zd"></span> Zwischendecke</span>' : ''}${lagen.has('zb') ? ' <span class="lg"><span class="mz zb"></span> Zwischenboden</span>' : ''}${eigen ? ' <span class="lg"><span class="mz eigen"></span> eigene Primärleitung oder eigenes Melderalter</span>' : ''}</p>`);
    mx.querySelector(':scope > .mxkopfz')?.remove();
    mx.insertAdjacentHTML('afterbegin', `<div class="mxkopfz" aria-hidden="true"><div class="mkopf"><b>MG</b><span class="minfo-k">${o.ohneStand ? 'Typ · Melder · Ring' : 'Typ · geprüft/von · Ring'}</span></div><div class="mzellen">${Array.from({ length: max }, (_, i) => `<span class="mxnr" style="grid-column:${i + 1}">${i + 1}</span>`).join('')}</div><div class="mrechts">${SP.map(s => `<span data-s="${esc(s.k)}">${esc(s.t)}</span>`).join('')}</div></div>`);
    for (const z of Z) {
      const L = M.filter(m => String(m.mg) === String(z.dataset.mg)), t = z.querySelector('.mkopf > small'); if (t && !t.title) t.title = t.textContent;
      kopfRaster(z, L, o);
      z.querySelector(':scope > .mrechts')?.remove();
      z.insertAdjacentHTML('beforeend', `<div class="mrechts">${SP.map(s => { const w = s.f(L, z); return `<span data-s="${esc(s.k)}" data-t="${esc(s.t)}" class="${w && s.cls ? s.cls : ''}" title="${esc(s.t)}">${esc(w === 0 || w === '' || w == null ? '–' : w)}</span>`; }).join('')}</div>`);
    }
    rechtsFest(mx);
    const r = ROLL.get(mx.id); if (r) mx.scrollLeft = r;
  }
}
/** Die rechten Spalten bleiben beim Rollen nur stehen, wenn zwischen Gruppe und Zahlen noch mindestens zwölf Melder Platz haben */
function rechtsFest(mx) {
  mx.classList.toggle('ziehbar', mx.scrollWidth > mx.clientWidth + 1);
  const k = mx.querySelector('.mzeile .mkopf'), r = mx.querySelector('.mzeile .mrechts'), z = mx.querySelector('.mzeile .mz[data-k]'); if (!k || !r || !z) return;
  mx.classList.toggle('rfest', innerWidth > 820 && mx.clientWidth - k.offsetWidth - r.offsetWidth >= 12 * (z.offsetWidth + 4));
}
if (typeof document !== 'undefined') {
  // Rollposition merken (jede Eingabe zeichnet die Matrix neu) und seitlich Ziehen mit der Maus
  addEventListener('resize', () => { for (const mx of $$('.melder-matrix.raster')) rechtsFest(mx); });
  document.addEventListener('scroll', e => { const m = e.target; if (m?.classList?.contains('melder-matrix') && m.id) ROLL.set(m.id, m.scrollLeft); }, true);
  let zieh = null;
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; const mx = e.target.closest?.('.melder-matrix.raster'); if (mx && mx.scrollWidth > mx.clientWidth) zieh = { mx, x: e.clientX, l: mx.scrollLeft, weit: false }; });
  document.addEventListener('pointermove', e => { if (!zieh) return; const d = e.clientX - zieh.x; if (!zieh.weit && Math.abs(d) < 6) return; zieh.weit = true;
    if (!zieh.mx.isConnected && zieh.mx.id) zieh.mx = document.getElementById(zieh.mx.id) || zieh.mx;   // ein Abgleich hat die Matrix neu gezeichnet: an der neuen weiterziehen
    zieh.mx.classList.add('zieht'); zieh.mx.scrollLeft = zieh.l - d; if (zieh.mx.id) ROLL.set(zieh.mx.id, zieh.mx.scrollLeft); });
  document.addEventListener('pointerup', () => { if (!zieh) return; const z = zieh; zieh = null; z.mx.classList.remove('zieht');
    if (z.weit) { const halt = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', halt, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', halt, true), 0); } });
}
/** Filter auf die gezeichnete Matrix anwenden: Zellen und leere Gruppen ausblenden, Trefferzahl und Zusammenfassung nachziehen */
export function anwenden(c = document) {
  const akt = MP.filterAktiv(FILTER), nach = new Map(MELDER.map(m => [m.key, m])), T = MELDER.filter(m => MP.passt(m, FILTER)), ja = new Set(T.map(m => m.key));
  for (const z of $$('.melder-matrix .mzeile', c)) { let n = 0; for (const b of $$('.mz[data-k]', z)) { const an = !nach.has(b.dataset.k) || ja.has(b.dataset.k); b.hidden = !an; if (an) n++; } z.hidden = akt && !n; }
  const tr = $('#mx-treffer', c); if (tr) tr.textContent = akt ? `${T.length} von ${MELDER.length} Meldern` : '';
  const l = $('#mx-leer', c); if (l) l.disabled = !akt;
  const aw = $('#mx-auswertung', c); if (aw) aw.innerHTML = auswertungHtml(T, OPT, akt, MELDER.length);
  const kein = $('#mx-kein', c); if (kein) kein.hidden = !(akt && !T.length);
  raster(c);
}
if (typeof document !== 'undefined') {
  const lies = e => { const el = e.target?.closest?.('#mx-filter [data-mx]'); if (!el) return; FILTER[el.dataset.mx] = el.value; anwenden(); };
  document.addEventListener('input', lies); document.addEventListener('change', lies);
}
A.mxLeer = () => { Object.assign(FILTER, { text: '', status: '', typ: '', ring: '' }); for (const el of $$('#mx-filter [data-mx]')) el.value = ''; anwenden(); $('#mx-text')?.focus(); };
