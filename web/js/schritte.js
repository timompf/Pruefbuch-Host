// BMA Servicebuch – Auftrag als Kette, Stufe 1 (Entwurf 18.12.2026, Abschnitt 1): Auftragsart und Schritte im Auftragsdialog, „＋ Schritt“.
// Das Büro (wer „Aufträge anlegen und ändern“ darf) legt die Schritte fest. Je Schritt ein Feld sch_<id> am Auftrag; gestrichen wird mit weg = true,
// der Vorgang eines gestrichenen Schritts bleibt bestehen.
import { A, UI, $, $$, esc, uid, dialog, felder, lesen, pflicht, frage, toast, optMarke } from './kern.js';
import { hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as ZW from './zuweisung.js';
import * as K from './kette.js';

/** Schritte, die das Büro anlegen kann (ohne „abschluss“, der steht immer am Ende) */
const WAHL = K.SCHRITTE_NEU;
const zeile = (s, i) => `<li class="sc-zeile" data-art="${esc(s.art)}" data-sid="${esc(s.id || '')}" data-vorgang="${esc(s.vorgang || '')}" ${s.inhalt ? 'data-inhalt="1"' : ''}>
  <label class="check"><input type="checkbox" data-schritt ${s.an ? 'checked' : ''}> ${esc(K.SCHRITTNAMEN[s.art] || s.art)}</label>
  <span class="sc-knoepfe"><button type="button" class="b mini" data-sc="auf" aria-label="${esc(K.SCHRITTNAMEN[s.art] || s.art)} nach oben" title="nach oben">↑</button><button type="button" class="b mini" data-sc="ab" aria-label="${esc(K.SCHRITTNAMEN[s.art] || s.art)} nach unten" title="nach unten">↓</button></span></li>`;
/** Hat der Vorgang eines Schritts schon Inhalt (Zeit vor Ort, Bericht, abgeschlossen)? Dann fragt das Streichen nach. */
function hatInhalt(vid) {
  const v = vid && hol(vid); if (!v) return false;
  return String(v.status || '').toLowerCase() === 'abgeschlossen' || !!String(v.arbeiten || '').trim() || Object.keys(v).some(k => k.startsWith('vo_') && v[k]);
}
/** Zeilen der Liste: vorhandene Schritte (angehakt) oder – ohne Schritte – die Vorschläge der Auftragsart; `weitere` = alle übrigen Arten, abgewählt */
function zeilenFuer(auftrag, art) {
  const vorh = K.schritteVon(auftrag).filter(s => s.art !== 'abschluss').map(s => ({ ...s, an: true, inhalt: hatInhalt(s.vorgang) }));
  const haupt = vorh.length ? vorh : art ? K.vorschlag(art) : [], hat = new Set(haupt.map(s => s.art));
  return { haupt, weitere: WAHL.filter(a => !hat.has(a)).map(a => ({ art: a, an: false })) };
}
const listen = (auftrag, art) => { const z = zeilenFuer(auftrag, art);
  return `<ul class="schlicht sc-liste" id="sc-liste">${z.haupt.map(zeile).join('')}</ul>
    <details class="sc-weitere"><summary>Weitere Schritte ergänzen</summary><ul class="schlicht sc-liste" id="sc-weitere">${z.weitere.map(zeile).join('')}</ul></details>`; };
const startArt = auftrag => auftrag?.art || (auftrag?.id ? '' : 'sonstiges');      // neuer Auftrag: „Sonstiges“ vorbelegt (ein Schritt „Arbeiten“ – wie bisher)
/** Auswahl „Auftragsart“ – steht im Auftragsdialog ganz oben (20.12.2026: geführtes Anlegen), weil Titel, Grund des Besuches und Schritte daraus folgen */
export function artFeld(auftrag) {
  const a = startArt(auftrag);
  return `<label class="feld"><span>Auftragsart${auftrag?.id && !auftrag.art ? optMarke('fehlt noch') : ' *'}</span><select id="f-auart" data-c="scArt">${auftrag?.id && !auftrag.art ? '<option value="">– keine (bisheriger Auftrag) –</option>' : ''}
      ${Object.entries(K.AUFTRAGSARTEN).map(([k, n]) => `<option value="${k}" ${k === a ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
}
/** Abschnitt „Schritte“ im Auftragsdialog (Vorschläge der Auftragsart) */
export function schritteHtml(auftrag) {
  const ohne = !K.schritteVon(auftrag).length;
  return `<div class="feld breit" id="au-schritte" ${ohne ? 'data-ohne="1"' : ''}>
    <p class="mut klein">Vorschlag nach Auftragsart. Haken weg streicht einen Schritt, die Pfeile ändern die Reihenfolge.</p>
    <div id="sc-listen">${listen(auftrag, startArt(auftrag))}</div></div>`;
}
/** Auftragsart gewechselt: ohne vorhandene Schritte die Vorschläge neu setzen; vorhandene Schritte bleiben */
A.scArt = el => { const f = $('#au-schritte', el.closest('dialog') || document); if (f?.dataset.ohne) $('#sc-listen', f).innerHTML = listen(null, el.value); };      // solange es noch keine Schritte gibt: Vorschläge der gewählten Art
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sc]'); if (!b) return;
  const li = b.closest('.sc-zeile'), nb = b.dataset.sc === 'auf' ? li.previousElementSibling : li.nextElementSibling;
  if (nb) { if (b.dataset.sc === 'auf') nb.before(li); else nb.after(li); b.focus(); }
});
document.addEventListener('change', async e => {
  const c = e.target.closest?.('.sc-zeile[data-inhalt] [data-schritt]'); if (!c || c.checked) return;
  // Streichen eines Schritts, dessen Vorgang schon Inhalt hat: nachfragen (Gefahr-Dialog, Fokus auf „Abbrechen“); der Vorgang bleibt in jedem Fall
  if (!await frage('Schritt streichen', ['Zu diesem Schritt ist schon etwas erfasst.', ['weg', 'Wird entfernt', 'Schritt im Auftrag'], ['bleibt', 'Bleibt erhalten', 'Vorgang mit seinen Einträgen']], 'Schritt entfernen')) c.checked = true;
});
/** Liste im Dialog lesen → { art, felder: { sch_<id>: {…} }, neu: [{ sid, art }] } – neu = Schritte, für die ein Einsatz (geplant) anzulegen ist */
export function schritteLesen(d, auftrag) {
  const art = $('#f-auart', d)?.value || '', felder = {}, neu = []; let pos = 0;
  if (!$('#sc-liste', d)) return { art: auftrag?.art || '', felder, neu };
  for (const li of $$('#sc-liste .sc-zeile, #sc-weitere .sc-zeile', d)) {
    const an = li.querySelector('[data-schritt]').checked, sid = li.dataset.sid, a = li.dataset.art, alt = sid ? auftrag?.['sch_' + sid] : null;
    if (!an) { if (alt) felder['sch_' + sid] = { ...alt, weg: true }; continue; }
    const id = sid || uid('s').slice(0, 12), f = { ...(alt || {}), art: a, pos: ++pos }; delete f.weg;
    if (!alt || alt.pos !== f.pos || alt.weg) felder['sch_' + id] = f;
    if (!f.vorgang && K.EINSATZ_SCHRITTE.includes(a)) neu.push({ sid: id, art: a });
  }
  return { art, felder, neu };
}
/** Einsätze für neue Schritte im Stand „geplant“ anlegen (ohne Zeit vor Ort) und am Schritt eintragen */
export async function einsaetzeAnlegen(auftragId, anlageId, neu, uebernehmen = true) {      // uebernehmen = false („＋ Schritt“): immer ein neuer Einsatz
  if (!neu.length) return;
  const E = await import('./einsatz.js'), au = hol(auftragId), patch = {}, belegt = new Set(K.schritteVon(au).map(s => s.vorgang).filter(Boolean));
  for (const n of neu) {
    // bisheriger Auftrag bekommt nachträglich Schritte: ein vorhandener Einsatz dieser Art (noch in keinem Schritt) wird übernommen statt verdoppelt
    const vorh = !uebernehmen ? null : liste('einsatz', e => e.auftrag === auftragId && e.art === n.art && !e.geloescht && !belegt.has(e.id) && (!anlageId || e.anlage === anlageId)).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || '')))[0];
    const eid = vorh ? vorh.id : E.einsatzGeplant(anlageId, n.art, auftragId, { techniker: ZW.vorschlag(au, anlageId) }); belegt.add(eid); patch['sch_' + n.sid] = { ...(au?.['sch_' + n.sid] || { art: n.art, pos: 99 }), vorgang: eid, anlage: anlageId }; }
  speichere('auftrag', auftragId, patch);
}
/** „＋ Schritt“ (Büro): ein Dialog – Anlage und Art; der Schritt steht danach am Ende der Kette, vor „Abschluss“ */
export async function schrittDialog(auftragId) {
  const au = hol(auftragId); if (!au) return null;
  if (!F.darfTaetig('auftraege')) { toast('Schritte anlegen ist für dich nicht freigegeben.', 'fehler'); return null; }
  const AN = F.auftragAnlagen(au).filter(hol), vor = K.vorschlag(au.art || 'sonstiges').map(s => s.art), hat = new Set(K.schritteVon(au).map(s => s.art));
  const arten = [...new Set([...vor, ...WAHL])].filter(a => !['arbeiten', 'doku'].includes(a) || !hat.has(a)).map(a => [a, K.SCHRITTNAMEN[a]]);
  const x = await dialog('Schritt anlegen', `<p class="mut">Neuer Schritt im Auftrag ${esc(au.nummer || '')}. Er steht am Ende der Kette, vor „Abschluss“.</p><div class="raster">${felder([['anlage', 'Anlage', 'wahl', { werte: AN.map(a => [a, F.anlageTitel(hol(a))]), pflicht: true, std: AN.length === 1 ? AN[0] : '' }],
    ['art', 'Schritt', 'wahl', { werte: arten, pflicht: true }]], {}, 'vg-')}</div>`, { okText: 'Anlegen', beiOk: d => { pflicht(d); return lesen(d); } });
  if (!x) return null;
  // Auftrag ohne Schritte (bisheriger Auftrag): die abgeleitete Kette bleibt, der neue Schritt kommt dazu
  const pos = Math.max(0, ...K.schritteVon(au).map(s => s.pos)) + 1, sid = uid('s').slice(0, 12);
  speichere('auftrag', auftragId, { ['sch_' + sid]: { art: x.art, pos, anlage: x.anlage } });
  if (K.EINSATZ_SCHRITTE.includes(x.art)) await einsaetzeAnlegen(auftragId, x.anlage, [{ sid, art: x.art }], false);
  UI.neuZeichnen();
  return sid;
}
