// BMA Servicebuch – Oberfläche der Steuermatrix (Lastenheft 16.12.2026, 3.3 B3). Zwei Orte:
// Anlage › Anlagentechnik › Steuermatrix (Ansicht und Simulation; Bearbeiten nur im Vorgang bzw. mit „ohne Vorgang ändern“) und
// im Vorgang (IBN, Anlagenänderung) Reiter „Anlagendaten erfassen“ › Steuermatrix mit Bearbeiten im Entwurf (el_sm_<id>, Übernahme beim Abschluss).
import { A, UI, $, $$, esc, escz, zeilenFeld, uid, dialog, toast, optMarke } from './kern.js';
import { anleitungLink } from './wiki.js';
import { hol, speichere } from './speicher.js';
import * as F from './fach.js';
import * as SM from './steuermatrix.js';
import { artVon } from './steuerarten.js';
import { PAPIERKORB } from './loeschknopf.js';

let K = null;   // Kontext der aktuellen Ansicht: { aid, pid, ed, steuer }
const SICHT = { v: 'liste', st: '' };
let SIM = [{ mg: '', n: 1 }], SIMREF = new Set();

/** Wirksame Zuordnungen: Anlage sm_*, im Vorgang überlagert von el_sm_* (null = im Entwurf gelöscht) */
export function zuordnungenVon(a, p = null) {
  const M = new Map(SM.zuordnungenAus(a, 'sm_').map(z => [z.id, z]));
  for (const [k, v] of Object.entries(p || {})) if (k.startsWith('el_sm_')) { const id = k.slice(6); if (!v || v.weg) M.delete(id); else M.set(id, { ...v, id, entwurf: true }); }
  return [...M.values()];
}
/** Übernahme beim Abschluss des Vorgangs: el_sm_<id> → sm_<id> (null löscht) */
export function smUebernahme(p) {
  const out = {}; for (const [k, v] of Object.entries(p || {})) {
    if (k.startsWith('el_sm_')) { const { entwurf, ...z } = v || {}; out['sm_' + k.slice(6)] = v && !v.weg ? z : null; }
    else if (k.startsWith('el_aus_') && v) out[k.slice(3)] = v.weg ? null : v;   // 4.5: importierte Auslöser aus dem Entwurf
  } return out;
}
const sichern = (id, z) => { const f = { [(K.pid ? 'el_sm_' : 'sm_') + id]: z }; speichere(K.pid ? 'pruefung' : 'anlage', K.pid || K.aid, f); };
const mgDerAnlage = a => new Set(F.gruppenVon(a).map(g => g.mg));
/** importierte Auslöser an der Anlage: aus_<art>_<nr> = { nr, text }; im Vorgang überlagert vom Entwurf el_aus_<art>_<nr> (4.5) */
const importierte = (a, art, p = null) => {
  const M = new Map(Object.entries(a || {}).filter(([k]) => k.startsWith(`aus_${art}_`)));
  for (const [k, v] of Object.entries(p || {})) if (k.startsWith(`el_aus_${art}_`)) M.set(k.slice(3), v);
  return [...M].filter(([, v]) => v && !v.weg).map(([k, v]) => ({ id: k, nr: v.nr ?? k.split('_').pop(), text: v.text || '' }));
};

/** Ansicht (Liste | Matrix) mit Simulation; o = { aid, pid?, ed, steuer } */
export function smAnsicht(el, o) {
  K = o; const a = hol(o.aid), p = o.pid ? hol(o.pid) : null, S0 = o.steuer || a.steuer || [], fs = SICHT.st.trim().toLowerCase();
  const S_ = fs ? S0.filter(s => `${s.gruppe || ''} ${s.art || ''}`.toLowerCase().includes(fs)) : S0;   // Filter nach Steuergruppe oder Art
  let Z = zuordnungenVon(a, p); const alt = !Z.length && a.matrix && Object.values(a.matrix).some(l => (l || []).length) ? SM.ausAlterMatrix(a.matrix, S0) : [];
  const alle = [...Z, ...alt], mx = SM.matrix(S_, alle, F.gruppenVon(a).map(g => g.mg)), an = new Set(simAus(alle));
  const zText = z => `${z.art === 'mg' ? `MG ${esc(SM.spaltenText(SM.mgAusdehnen(z)))}` : esc(SM.kurzfassung(z.steuer?.[0], [{ ...z, bedingung: 'jeder' }]))} · ${esc(SM.BEDINGUNGEN[z.bedingung] || '')}${z.verz ? ` · ${esc(z.verz)} s` : ''}${z.bem ? ` <small class="mut">${escz(z.bem)}</small>` : ''}`;
  const liste = `<div id="sm-liste">${S_.map(s => { const eig = alle.filter(z => (z.steuer || []).includes(s.id)), kf = SM.kurzfassung(s.id, alle);
    return `<div class="karte sm-gruppe${an.has(s.id) ? ' sim-an' : ''}" data-s="${esc(s.id)}"><b>${esc(s.gruppe || '')}</b> <small class="mut">${esc(artVon(s))}</small>
      <div>ausgelöst durch ${kf ? esc(kf) : s.durch ? `<span class="mut">${esc(s.durch)} (Text)</span>` : '<span class="mut">–</span>'}</div>
      ${eig.length ? `<ul class="knopfspalte">${eig.map(z => `<li class="${z.alt ? 'sm-alt mut' : ''}"><span>${zText(z)}${z.alt ? ' <span class="marke grau">aus alter Matrix</span>' : ''}</span>${!z.alt && o.ed ? `<span class="knopfreihe"><button class="b mini" data-a="smBearb" data-id="${esc(z.id)}" aria-label="Zuordnung bearbeiten">✎</button><button class="b loesch" data-a="smWeg" data-id="${esc(z.id)}" aria-label="Zuordnung löschen" title="Zuordnung löschen">${PAPIERKORB}</button></span>` : ''}</li>`).join('')}</ul>` : ''}</div>`; }).join('')}</div>`;
  const mgSp = mx.spalten.filter(x => x.art === 'mg');
  const matrix = `<div class="tabelle-rahmen sm-rahmen"><table class="matrix sm-matrix" id="sm-matrix"><thead><tr><th class="sm-name">Steuergruppe</th>${mx.spalten.map(x => `<th class="${x.art === 'mg' && x.mg % 5 === 0 ? 'fuenf' : ''}${x.art !== 'mg' ? ' andere' : ''}" title="${esc(x.art === 'mg' ? 'Meldegruppe ' + x.mg : x.titel)}">${esc(x.titel)}</th>`).join('')}</tr></thead>
    <tbody>${S_.map(s => `<tr class="${an.has(s.id) ? 'sim-an' : ''}" data-s="${esc(s.id)}"><th class="sm-name">${esc(s.gruppe || '')}</th>${mx.spalten.map(x => { const w = mx.zellen[s.id]?.[x.key] || '', ids = mx.zellZuordnung[s.id]?.[x.key] || [], grau = ids.length && ids.every(i => i.startsWith('alt_'));
      return `<td class="${x.art === 'mg' && x.mg % 5 === 0 ? 'fuenf' : ''}"><button type="button" class="mz${w ? ' an' : ''}${grau ? ' sm-alt' : ''}" data-a="smZelle" data-s="${esc(s.id)}" data-k="${esc(x.key)}" aria-label="${esc((s.gruppe || '') + ' ← ' + x.titel)}">${esc(w)}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  const andere = mx.spalten.filter(x => x.art !== 'mg');
  el.innerHTML = `<div id="sm-ansicht"><div class="titelzeile"><h3>Steuermatrix</h3>${anleitungLink('bedienung-steuermatrix')}<div class="knopfreihe">${o.ed ? '<button class="b primaer" data-a="smNeu">＋ Zuordnung</button>' : ''}
      <span class="segment" role="group" aria-label="Ansicht"><button class="b${SICHT.v === 'liste' ? ' aktiv' : ''}" data-a="smSicht" data-v="liste" aria-pressed="${SICHT.v === 'liste'}">Liste</button><button class="b${SICHT.v === 'matrix' ? ' aktiv' : ''}" data-a="smSicht" data-v="matrix" aria-pressed="${SICHT.v === 'matrix'}">Matrix</button></span></div></div>
    ${alt.length ? `<p class="hinweis" id="sm-althinweis">Noch aus der alten Klick-Matrix: grau, mit „aus alter Matrix“ gekennzeichnet.${o.ed ? ' <button class="b klein imtext" data-a="smAltUebernehmen">übernehmen</button>' : ''}</p>` : ''}
    <div class="werkzeug"><input type="search" id="sm-st" placeholder="Steuergruppe oder Art" value="${esc(SICHT.st)}" data-i="smFilter" aria-label="Steuergruppen filtern"></div>
    ${S0.length ? S_.length ? '' : '<p class="leer" id="sm-kein">Keine Steuergruppe passt zum Filter.</p>' : '<p class="leer">Noch keine Steuergruppen.</p>'}
    <div class="karte simfeld" id="sm-sim"><b>Auslösung simulieren</b> ${SIM.map((z, i) => `<span class="sim-zeile"><select data-c="smSimMg" data-i="${i}" aria-label="Meldegruppe"><option value="">– Meldegruppe –</option>${[...new Set([...F.gruppenVon(a).map(g => g.mg), ...mgSp.map(x => x.mg)])].sort((x, y) => x - y).map(m => `<option value="${m}" ${+z.mg === m ? 'selected' : ''}>MG ${m}</option>`).join('')}</select>
      <input type="number" min="1" max="99" value="${esc(z.n)}" data-c="smSimN" data-i="${i}" aria-label="Zahl der Melder" class="kurz"> Melder${SIM.length > 1 ? `<button type="button" class="b loesch" data-a="smSimWeg" data-i="${i}" aria-label="Zeile entfernen" title="Zeile entfernen">×</button>` : ''}</span>`).join('')}<button class="b mini" data-a="smSimPlus">＋</button>
      ${andere.map(x => `<label class="check"><input type="checkbox" data-c="smSimRef" value="${esc(x.key)}" ${SIMREF.has(x.key) ? 'checked' : ''}> ${esc(x.titel)}</label>`).join(' ')}
      <div id="sm-simerg" aria-live="polite">${an.size ? `<b>Lösen aus:</b> ${S_.filter(s => an.has(s.id)).map(s => esc(s.gruppe)).join(', ')}` : SIM.some(z => z.mg) || SIMREF.size ? '<b>Keine Steuerung löst aus.</b>' : ''}</div></div>
    ${SICHT.v === 'matrix' ? matrix : liste}</div>`;
}
const simAus = Z => SM.simulieren(Z, { mg: SIM.reduce((o, z) => { const m = parseInt(z.mg, 10); if (m >= 0) o[m] = (o[m] || 0) + Math.max(1, parseInt(z.n, 10) || 1); return o; }, {}), refs: [...SIMREF] });
A.smSicht = el => { SICHT.v = el.dataset.v; UI.neuZeichnen(); };
A.smSimMg = el => { SIM[+el.dataset.i].mg = el.value; UI.neuZeichnen(); };
A.smSimN = el => { SIM[+el.dataset.i].n = Math.max(1, Math.min(99, parseInt(el.value, 10) || 1)); UI.neuZeichnen(); };
A.smSimPlus = () => { SIM.push({ mg: '', n: 1 }); UI.neuZeichnen(); };
A.smSimWeg = el => { SIM.splice(+el.dataset.i, 1); if (!SIM.length) SIM = [{ mg: '', n: 1 }]; UI.neuZeichnen(); };
A.smFilter = el => { SICHT.st = el.value; clearTimeout(A._smf); A._smf = setTimeout(() => { UI.neuZeichnen(); const i = $('#sm-st'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };
A.smSimRef = el => { el.checked ? SIMREF.add(el.value) : SIMREF.delete(el.value); UI.neuZeichnen(); };

/** Zuordnung anlegen/bearbeiten: ① Steuerungen ② Auslöser (getrennte Felder je Meldegruppe/Bereich) ③ Übernehmen */
async function zuordnungDialog(z = null, vor = {}) {
  const a = hol(K.aid), S_ = K.steuer || a.steuer || [], x = z || { steuer: vor.steuer || [], art: vor.art || 'mg', mg: vor.mg || [], bereiche: [], frei: [], refs: [], bedingung: 'jeder' };
  const mgFeld = v => `<span class="sm-feld"><input class="sm-mg kurz" inputmode="numeric" pattern="[0-9]*" value="${esc(v ?? '')}" aria-label="Meldegruppe" data-i="smMgPruef"><button type="button" class="b loesch" data-a="smFeldWeg" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></span>`;
  const berFeld = b => `<span class="sm-feld"><input class="sm-von kurz" inputmode="numeric" value="${esc(b?.von ?? '')}" aria-label="Bereich von" data-i="smMgPruef"> bis <input class="sm-bis kurz" inputmode="numeric" value="${esc(b?.bis ?? '')}" aria-label="Bereich bis" data-i="smMgPruef"><button type="button" class="b loesch" data-a="smFeldWeg" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></span>`;
  const freiFeld = f => `<span class="sm-feld"><input class="sm-nr kurz" value="${esc(f?.nr ?? '')}" aria-label="Nummer" maxlength="20"> <input class="sm-text" value="${esc(f?.text ?? '')}" aria-label="Text" maxlength="120" placeholder="Text"><button type="button" class="b loesch" data-a="smFeldWeg" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></span>`;
  const r = await dialog(z ? 'Zuordnung bearbeiten' : 'Zuordnung anlegen', `
    <fieldset class="feld breit"><legend>① Steuerungen *</legend><input type="search" id="sm-such" placeholder="Steuerung suchen …" data-i="smSuche" aria-label="Steuerungen suchen">
      <div id="sm-steuer" class="sm-steuer">${S_.map(s => `<label class="check" data-name="${esc((s.gruppe + ' ' + (s.art || '')).toLowerCase())}"><input type="checkbox" data-sm-st="${esc(s.id)}" ${(x.steuer || []).includes(s.id) ? 'checked' : ''}> ${esc(s.gruppe || '')} <small class="mut">${esc(s.art || '')}</small></label>`).join('')}</div></fieldset>
    <fieldset class="feld breit"><legend>② Auslöser *</legend><label class="feld"><span>Art</span><select id="sm-art" data-c="smArt">${Object.entries(SM.AUSLOESER).map(([k, n]) => `<option value="${k}" ${x.art === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <div data-fuer="mg"><div><span class="mut">Meldegruppen:</span> <span id="sm-mg-liste">${(x.mg || []).map(mgFeld).join('')}</span> <button type="button" class="b klein" data-a="smMgPlus">＋ Meldegruppe</button></div>
        <div><span class="mut">Bereiche:</span> <span id="sm-ber-liste">${(x.bereiche || []).map(berFeld).join('')}</span> <button type="button" class="b klein" data-a="smBerPlus">＋ Bereich</button></div>
        <div class="sm-bed"><span class="mut">Bedingung:</span> ${Object.entries(SM.BEDINGUNGEN).map(([k, n]) => `<label class="check"><input type="radio" name="sm-bed" value="${k}" ${(x.bedingung || 'jeder') === k ? 'checked' : ''}> ${esc(n)}</label>`).join(' ')}</div></div>
      <div data-fuer="andere"><div id="sm-import">${''}</div><div><span class="mut">Nummer und Text:</span> <span id="sm-frei-liste">${(x.frei || []).map(freiFeld).join('')}</span> <button type="button" class="b klein" data-a="smFreiPlus">＋ Auslöser</button></div></div>
      <div class="raster"><label class="feld"><span>Verzögerung (s)${optMarke('leer: sofort')}</span><input id="sm-verz" inputmode="numeric" value="${esc(x.verz ?? '')}" class="kurz"></label><label class="feld"><span>Bemerkung</span>${zeilenFeld('id="sm-bem" maxlength="200"', x.bem)}</label></div></fieldset>`, {
    breit: true, okText: 'Übernehmen',
    beiOk: d => {
      const n = v => { const i = parseInt(String(v).trim(), 10); return Number.isFinite(i) && i >= 0 ? i : null; }, art = $('#sm-art', d).value;
      const y = { steuer: $$('[data-sm-st]:checked', d).map(c => c.dataset.smSt), art,
        mg: art === 'mg' ? $$('.sm-mg', d).map(i => n(i.value)).filter(v => v !== null) : [],
        bereiche: art === 'mg' ? $$('.sm-feld', d).filter(f => $('.sm-von', f)).map(f => ({ von: n($('.sm-von', f).value), bis: n($('.sm-bis', f).value) })).filter(b => b.von !== null || b.bis !== null).map(b => ({ von: b.von ?? b.bis, bis: b.bis ?? b.von })) : [],
        refs: art === 'mg' ? [] : $$('[data-sm-ref]:checked', d).map(c => c.dataset.smRef),
        frei: art === 'mg' ? [] : $$('.sm-feld', d).filter(f => $('.sm-nr', f)).map(f => ({ nr: $('.sm-nr', f).value.trim(), text: $('.sm-text', f).value.trim() })).filter(f => f.nr || f.text),
        bedingung: art === 'mg' ? ($('input[name="sm-bed"]:checked', d)?.value || 'jeder') : 'jeder' };
      const v = n($('#sm-verz', d).value), bem = $('#sm-bem', d).value.trim(); if (v) y.verz = Math.min(3600, v); if (bem) y.bem = bem;
      const f = SM.zuordnungFehler(y); if (f) throw new Error(f); return y;
    } }, d => { d._refs = x.refs || []; artZeigen(d); mgPruefen(d); });
  if (!r) return;
  sichern(z?.id && !z.alt ? z.id : uid(), r); UI.neuZeichnen();
}
function artZeigen(d) {
  const art = $('#sm-art', d).value, a = hol(K.aid);
  $$('[data-fuer]', d).forEach(x => { x.hidden = (x.dataset.fuer === 'mg') !== (art === 'mg'); });
  const I = importierte(a, art, K.pid ? hol(K.pid) : null), z = $('#sm-import', d), an = new Set([...$$('[data-sm-ref]:checked', d).map(c => c.dataset.smRef), ...(d._refs || [])]);
  if (z) z.innerHTML = I.length ? `<span class="mut">Aus dem Import:</span> ${I.map(x => `<label class="check"><input type="checkbox" data-sm-ref="${esc(x.id)}" ${an.has(x.id) ? 'checked' : ''}> ${esc(x.nr)} ${esc(x.text)}</label>`).join(' ')}` : '';
}
function mgPruefen(d) { const G = mgDerAnlage(hol(K.aid)); $$('.sm-mg, .sm-von, .sm-bis', d).forEach(i => { const v = parseInt(i.value, 10); i.classList.toggle('unbekannt', Number.isFinite(v) && !G.has(v)); i.title = i.classList.contains('unbekannt') ? 'Diese Meldegruppe gibt es an der Anlage (noch) nicht – sie wird trotzdem gespeichert.' : ''; }); }
A.smArt = el => artZeigen(el.closest('dialog'));
A.smMgPruef = el => mgPruefen(el.closest('dialog'));
A.smSuche = el => { const s = el.value.trim().toLowerCase(); $$('#sm-steuer label', el.closest('dialog')).forEach(l => { l.hidden = !!s && !l.dataset.name.includes(s); }); };
const feldDazu = (el, liste, html) => { const d = el.closest('dialog'); $('#' + liste, d).insertAdjacentHTML('beforeend', html); const L = $$(`#${liste} input`, d); L[L.length - (liste === 'sm-ber-liste' ? 2 : liste === 'sm-frei-liste' ? 2 : 1)]?.focus(); };
A.smMgPlus = el => feldDazu(el, 'sm-mg-liste', `<span class="sm-feld"><input class="sm-mg kurz" inputmode="numeric" pattern="[0-9]*" aria-label="Meldegruppe" data-i="smMgPruef"><button type="button" class="b loesch" data-a="smFeldWeg" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></span>`);
A.smBerPlus = el => feldDazu(el, 'sm-ber-liste', `<span class="sm-feld"><input class="sm-von kurz" inputmode="numeric" aria-label="Bereich von" data-i="smMgPruef"> bis <input class="sm-bis kurz" inputmode="numeric" aria-label="Bereich bis" data-i="smMgPruef"><button type="button" class="b loesch" data-a="smFeldWeg" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></span>`);
A.smFreiPlus = el => feldDazu(el, 'sm-frei-liste', `<span class="sm-feld"><input class="sm-nr kurz" aria-label="Nummer" maxlength="20"> <input class="sm-text" aria-label="Text" maxlength="120" placeholder="Text"><button type="button" class="b loesch" data-a="smFeldWeg" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></span>`);
A.smFeldWeg = el => el.closest('.sm-feld')?.remove();
A.smNeu = () => zuordnungDialog();
const zuordnungMit = id => zuordnungenVon(hol(K.aid), K.pid ? hol(K.pid) : null).find(z => z.id === id);
A.smBearb = el => { const z = zuordnungMit(el.dataset.id); if (z) zuordnungDialog(z); };
A.smWeg = async el => { const { frage } = await import('./kern.js'); if (await frage('Zuordnung löschen', 'Diese Zuordnung löschen?', 'Löschen')) { sichern(el.dataset.id, null); UI.neuZeichnen(); } };
A.smZelle = el => {
  const a = hol(K.aid), p = K.pid ? hol(K.pid) : null, Z = zuordnungenVon(a, p), mx = SM.matrix(K.steuer || a.steuer || [], Z, []), ids = mx.zellZuordnung[el.dataset.s]?.[el.dataset.k] || [];
  if (el.classList.contains('sm-alt')) { toast('Zuordnung aus der alten Matrix – zum Bearbeiten erst „übernehmen“.'); return; }
  if (ids.length) { zuordnungDialog(Z.find(z => z.id === ids[0])); return; }
  if (!K.ed) return;
  const [art, nr] = el.dataset.k.split(':'); zuordnungDialog(null, { steuer: [el.dataset.s], art, mg: art === 'mg' ? [+nr] : [] });
};
A.smAltUebernehmen = () => {
  const a = hol(K.aid); if (!K.ed) return;
  const L = SM.ausAlterMatrix(a.matrix || {}, K.steuer || a.steuer || []), f = {};
  for (const { alt, id, ...z } of L) f[(K.pid ? 'el_sm_' : 'sm_') + uid()] = z;
  speichere(K.pid ? 'pruefung' : 'anlage', K.pid || K.aid, f); toast(`${L.length} Zuordnungen aus der alten Matrix übernommen.`); UI.neuZeichnen();
};
