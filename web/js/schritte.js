// BMA Servicebuch – Auftrag als Kette, Stufe 1 (Entwurf 18.12.2026, Abschnitt 1): Auftragsart und Schritte im Auftragsdialog, „＋ Schritt“.
// Das Büro (wer „Aufträge anlegen und ändern“ darf) legt die Schritte fest. Je Schritt ein Feld sch_<id> am Auftrag; gestrichen wird mit weg = true,
// sein Vorgang wird dabei gelöscht (schrittloeschen.js, 30.12.2026) – sonst käme der Schritt über den Vorgang gleich wieder.
import { A, UI, $, $$, esc, uid, dialog, felder, lesen, pflicht, toast, optMarke } from './kern.js';
import { hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as ZW from './zuweisung.js';
import * as K from './kette.js';
import * as SL from './schrittloeschen.js';

/** Schritte, die das Büro anlegen kann (ohne „abschluss“, der steht immer am Ende) */
const WAHL = K.SCHRITTE_NEU;
const OHNE = K.OHNE_VORGANG, kurz = aid => hol(aid) ? F.anlageTitel(hol(aid), true) : 'Anlage nicht verfügbar';
/** Mehrere Anlagen im Auftrag (30.12.2026): neuer Schritt mit einem Haken je Anlage, vorhandener Schritt nennt seine Anlage; Arbeiten und Dokumentation gelten für den ganzen Auftrag */
const anlagenHaken = (s, AN, ab = []) => OHNE.includes(s.art) || AN.length < 2 ? '' : s.id ? `<small class="mut">${esc(kurz(s.anlage || AN[0]))}</small>`
  : `<span role="group" aria-label="Anlagen für ${esc(K.SCHRITTNAMEN[s.art] || s.art)}">${(s.nur || AN).map(a => `<label class="check"><input type="checkbox" data-scanlage value="${esc(a)}" ${ab.includes(a) ? '' : 'checked'}> ${esc(kurz(a))}</label>`).join('')}</span>`;
const zeile = (s, AN) => `<li class="sc-zeile" data-art="${esc(s.art)}" data-sid="${esc(s.id || '')}" data-vorgang="${esc(s.vorgang || '')}" data-anlage="${esc(s.anlage || '')}" ${s.fest ? ` title="${esc(s.fest)}"` : ''}>
  <label class="check"><input type="checkbox" data-schritt ${s.an ? 'checked' : ''}${s.fest ? ' disabled' : ''}> ${esc(K.SCHRITTNAMEN[s.art] || s.art)}</label>
  <span class="sc-knoepfe"><button type="button" class="b mini" data-sc="auf" aria-label="${esc(K.SCHRITTNAMEN[s.art] || s.art)} nach oben" title="nach oben">↑</button><button type="button" class="b mini" data-sc="ab" aria-label="${esc(K.SCHRITTNAMEN[s.art] || s.art)} nach unten" title="nach unten">↓</button></span><span class="sc-anlagen">${anlagenHaken(s, AN)}</span></li>`;
/** Zeilen der Liste: vorhandene Schritte (angehakt) oder – ohne Schritte – die Vorschläge der Auftragsart; `weitere` = alle übrigen Arten, abgewählt */
function zeilenFuer(auftrag, art, AN = []) {
  const vorh = K.schritteVon(auftrag).filter(s => s.art !== 'abschluss').map(s => { const vid = SL.vorgangZu(auftrag, s.id); return { ...s, vorgang: vid, an: true, fest: !vid ? '' : F.auftragFertig(auftrag) ? 'Der Auftrag ist abgeschlossen.' : SL.gesperrt(vid) }; });
  const haupt = vorh.length ? vorh : art ? K.vorschlag(art) : [], hat = new Set(haupt.map(s => s.art));
  // Anlagen, an denen es diesen Schritt noch nicht gibt: dort lässt er sich ergänzen, auch wenn ihn eine andere Anlage schon hat
  const nur = a => OHNE.includes(a) || !vorh.length ? AN : AN.filter(x => !vorh.some(s => s.art === a && (s.anlage || AN[0]) === x));
  return { haupt, weitere: WAHL.filter(a => !hat.has(a) || vorh.length && AN.length > 1 && !OHNE.includes(a) && nur(a).length).map(a => ({ art: a, an: false, nur: nur(a) })) };
}
const listen = (auftrag, art, AN) => { const z = zeilenFuer(auftrag, art, AN);
  return `<ul class="schlicht sc-liste" id="sc-liste">${z.haupt.map(s => zeile(s, AN)).join('')}</ul>
    <details class="sc-weitere"><summary>Weitere Schritte ergänzen</summary><ul class="schlicht sc-liste" id="sc-weitere">${z.weitere.map(s => zeile(s, AN)).join('')}</ul></details>`; };
const startArt = auftrag => auftrag?.art || (auftrag?.id ? '' : 'sonstiges');      // neuer Auftrag: „Sonstiges“ vorbelegt (ein Schritt „Arbeiten“ – wie bisher)
/** Auswahl „Auftragsart“ – steht im Auftragsdialog ganz oben (20.12.2026: geführtes Anlegen), weil Titel, Grund des Besuches und Schritte daraus folgen */
export function artFeld(auftrag) {
  const a = startArt(auftrag);
  return `<label class="feld"><span>Auftragsart${auftrag?.id && !auftrag.art ? optMarke('fehlt noch') : ' *'}</span><select id="f-auart" data-c="scArt">${auftrag?.id && !auftrag.art ? '<option value="">– keine (bisheriger Auftrag) –</option>' : ''}
      ${Object.entries(K.AUFTRAGSARTEN).map(([k, n]) => `<option value="${k}" ${k === a ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
}
/** Abschnitt „Schritte“ im Auftragsdialog (Vorschläge der Auftragsart) */
export function schritteHtml(auftrag, AN = []) {
  const ohne = !K.schritteVon(auftrag).length;
  return `<div class="feld breit" id="au-schritte" ${ohne ? 'data-ohne="1"' : ''} data-anlagen="${esc(JSON.stringify(AN))}">
    <p class="mut klein">Vorschlag nach Auftragsart. Haken weg löscht einen Schritt, die Pfeile ändern die Reihenfolge.<span id="sc-mehrere"${AN.length > 1 ? '' : ' hidden'}> Je Schritt die Anlagen anhaken, für die er gilt.</span></p>
    <div id="sc-listen">${listen(auftrag, startArt(auftrag), AN)}</div></div>`;
}
/** Auftragsart gewechselt: ohne vorhandene Schritte die Vorschläge neu setzen; vorhandene Schritte bleiben */
A.scArt = el => { const f = $('#au-schritte', el.closest('dialog') || document); if (f?.dataset.ohne) $('#sc-listen', f).innerHTML = listen(null, el.value, JSON.parse(f.dataset.anlagen || '[]')); };      // solange es noch keine Schritte gibt: Vorschläge der gewählten Art
/** Anlagen im Dialog geändert: Haken je Anlage nachziehen; Reihenfolge und gesetzte Haken der Schritte bleiben */
export function anlagenSetzen(d, auftrag, AN) {
  const f = $('#au-schritte', d); if (!f) return;
  f.dataset.anlagen = JSON.stringify(AN); $('#sc-mehrere', f).hidden = AN.length < 2;
  const ab = li => $$('[data-scanlage]', li).filter(c => !c.checked).map(c => c.value), an = new Map($$('#sc-weitere .sc-zeile', f).filter(li => li.querySelector('[data-schritt]').checked).map(li => [li.dataset.art, ab(li)]));
  for (const li of $$('#sc-liste .sc-zeile', f)) {
    const s = { id: li.dataset.sid, art: li.dataset.art, anlage: li.dataset.anlage };
    li.hidden = !!s.id && !!s.anlage && !AN.includes(s.anlage); $('.sc-anlagen', li).innerHTML = anlagenHaken(s, AN, ab(li));      // Schritt einer entfernten Anlage
  }
  const da = f.dataset.ohne ? new Set($$('#sc-liste .sc-zeile', f).map(li => li.dataset.art)) : new Set();
  $('#sc-weitere', f).innerHTML = zeilenFuer(auftrag, startArt(auftrag), AN).weitere.concat(f.dataset.ohne ? K.vorschlag(startArt(auftrag)).map(s => ({ art: s.art, an: false })) : []).filter((s, i, L) => !da.has(s.art) && L.findIndex(x => x.art === s.art) === i).map(s => zeile({ ...s, an: an.has(s.art) }, AN)).join('');
  for (const li of $$('#sc-weitere .sc-zeile', f)) for (const c of $$('[data-scanlage]', li)) if (an.get(li.dataset.art)?.includes(c.value)) c.checked = false;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sc]'); if (!b) return;
  const li = b.closest('.sc-zeile'), nb = b.dataset.sc === 'auf' ? li.previousElementSibling : li.nextElementSibling;
  if (nb) { if (b.dataset.sc === 'auf') nb.before(li); else nb.after(li); b.focus(); }
});
document.addEventListener('change', async e => {
  const c = e.target.closest?.('.sc-zeile[data-sid] [data-schritt]'), li = c?.closest('.sc-zeile'), vid = li?.dataset.vorgang; if (!vid || c.checked) return;
  // Haken weg bei einem Schritt mit Vorgang: Rückfrage wie bei „Schritt löschen“; gelöscht wird erst beim Speichern. Bis zur Antwort bleibt der Haken.
  c.checked = true; const v = hol(vid), au = v && hol(v.auftrag); if (!au) return;
  c.disabled = true; const ja = await SL.fragen(au, vid, li.dataset.sid); c.disabled = false; c.checked = !ja; c.focus();
});
/** Liste im Dialog lesen → { art, felder: { sch_<id>: {…} }, neu: [{ sid, art, anlage }] } – AN = Anlagen des Auftrags; neu = Schritte, für die ein Einsatz (geplant) anzulegen ist; loeschen = abgewählte Schritte mit Vorgang [{ sid, vid }] */
export function schritteLesen(d, auftrag, AN = []) {
  const art = $('#f-auart', d)?.value || '', felder = {}, neu = [], loeschen = [], erste = F.auftragAnlagen(auftrag)[0] || AN[0]; let pos = 0;
  if (!$('#sc-liste', d)) return { art: auftrag?.art || '', felder, neu, loeschen };
  for (const li of $$('#sc-liste .sc-zeile, #sc-weitere .sc-zeile', d)) {
    const an = li.querySelector('[data-schritt]').checked && !li.hidden, sid = li.dataset.sid, a = li.dataset.art, alt = sid ? auftrag?.['sch_' + sid] : null;
    if (!an) { if (alt && li.dataset.vorgang) loeschen.push({ sid, vid: li.dataset.vorgang }); else if (alt) felder['sch_' + sid] = { ...alt, weg: true }; continue; }
    const haken = $$('[data-scanlage]', li), ohne = OHNE.includes(a), ziele = sid || ohne ? [alt?.anlage || (ohne ? '' : erste)] : haken.length ? haken.filter(c => c.checked).map(c => c.value) : AN.slice(0, 1);
    if (!ziele.length && haken.length) throw new Error(`Schritt „${K.SCHRITTNAMEN[a] || a}“: Bitte mindestens eine Anlage anhaken.`);
    for (const aid of ziele.length ? ziele : ['']) {      // je Anlage ein eigener Schritt
      const id = sid || uid('s').slice(0, 12), f = { ...(alt || {}), art: a, pos: ++pos, ...(aid ? { anlage: aid } : {}) }; delete f.weg;
      if (!alt || alt.pos !== f.pos || alt.weg || (alt.anlage || '') !== (f.anlage || '')) felder['sch_' + id] = f;
      if (!f.vorgang && K.EINSATZ_SCHRITTE.includes(a)) neu.push({ sid: id, art: a, anlage: aid });
    }
  }
  return { art, felder, neu, loeschen };
}
/** Einsätze für neue Schritte im Stand „geplant“ anlegen (ohne Zeit vor Ort) und am Schritt eintragen */
export async function einsaetzeAnlegen(auftragId, anlageId, neu, uebernehmen = true) {      // uebernehmen = false („＋ Schritt“): immer ein neuer Einsatz
  if (!neu.length) return;
  const E = await import('./einsatz.js'), au = hol(auftragId), patch = {}, belegt = new Set(K.schritteVon(au).map(s => s.vorgang).filter(Boolean));
  for (const n of neu) {
    const an = n.anlage || anlageId;
    // bisheriger Auftrag bekommt nachträglich Schritte: ein vorhandener Einsatz dieser Art (noch in keinem Schritt) wird übernommen statt verdoppelt
    const vorh = !uebernehmen ? null : liste('einsatz', e => e.auftrag === auftragId && e.art === n.art && !e.geloescht && !belegt.has(e.id) && (!an || e.anlage === an)).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || '')))[0];
    const eid = vorh ? vorh.id : E.einsatzGeplant(an, n.art, auftragId, { techniker: ZW.vorschlag(au, an) }); belegt.add(eid); patch['sch_' + n.sid] = { ...(au?.['sch_' + n.sid] || { art: n.art, pos: 99 }), vorgang: eid, anlage: an }; }
  speichere('auftrag', auftragId, patch);
}
/** Weitere Anlage im Auftrag: geplante Schritte ohne eigene Anlage gehören zur bisherigen ersten – sonst zählte eine Prüfung der neuen Anlage für sie → Felder */
export const schritteFestlegen = au => { const erste = F.auftragAnlagen(au)[0]; return Object.fromEntries(!erste ? [] : K.schritteVon(au).filter(s => !s.anlage && !OHNE.includes(s.art)).map(s => ['sch_' + s.id, { ...au['sch_' + s.id], anlage: erste }])); };
/** Anlage aus dem Auftrag genommen: ihre geplanten Schritte (ohne Vorgang) entfallen → Felder */
export const schritteStreichen = (au, aid) => Object.fromEntries(K.schritteVon(au).filter(s => s.anlage === aid && !s.vorgang).map(s => ['sch_' + s.id, { ...au['sch_' + s.id], weg: true }]));
/** „＋ Schritt“ (Büro): ein Dialog – Anlage und Art; der Schritt steht danach am Ende der Kette, vor „Abschluss“ */
export async function schrittDialog(auftragId, anlage = '') {
  const au = hol(auftragId); if (!au) return null;
  if (!F.darfTaetig('auftraege')) { toast('Schritte anlegen ist für dich nicht freigegeben.', 'fehler'); return null; }
  const AN = F.auftragAnlagen(au).filter(hol), vor = K.vorschlag(au.art || 'sonstiges').map(s => s.art), hat = new Set(K.schritteVon(au).map(s => s.art));
  const arten = [...new Set([...vor, ...WAHL])].filter(a => !['arbeiten', 'doku'].includes(a) || !hat.has(a)).map(a => [a, K.SCHRITTNAMEN[a]]);
  const x = await dialog('Schritt anlegen', `<p class="mut">Neuer Schritt im Auftrag ${esc(au.nummer || '')}. Er steht am Ende der Kette, vor „Abschluss“.</p><div class="raster">${felder([['anlage', 'Anlage', 'wahl', { werte: AN.map(a => [a, F.anlageTitel(hol(a))]), pflicht: true, std: AN.length === 1 ? AN[0] : AN.includes(anlage) ? anlage : '' }],
    ['art', 'Schritt', 'wahl', { werte: arten, pflicht: true }]], {}, 'vg-')}</div>`, { okText: 'Anlegen', beiOk: d => { pflicht(d); return lesen(d); } });
  if (!x) return null;
  // Auftrag ohne Schritte (bisheriger Auftrag): die abgeleitete Kette bleibt, der neue Schritt kommt dazu
  const pos = Math.max(0, ...K.schritteVon(au).map(s => s.pos)) + 1, sid = uid('s').slice(0, 12);
  speichere('auftrag', auftragId, { ['sch_' + sid]: { art: x.art, pos, anlage: x.anlage } });
  if (K.EINSATZ_SCHRITTE.includes(x.art)) await einsaetzeAnlegen(auftragId, x.anlage, [{ sid, art: x.art }], false);
  UI.neuZeichnen();
  return sid;
}
