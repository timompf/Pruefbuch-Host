// BMA Servicebuch – Reiter „Schallmessung“ der Inbetriebnahme (seit 1.7.0, Spec 4): Messpunkte (Datensatz „messpunkt“) als Liste,
// nummeriert, gruppierbar nach Alarmierungsbereich, als Ebene auf einem Plan; Messart Schallpegel oder STIPA bestimmt Spalten und Regeln.
import { A, UI, $, $$, esc, escz, zeilenFeld, de, jetztIso, dialog, frage, felder, lesen, pflicht, toast, komma } from './kern.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as ME from './messung.js';
import { zahlAngabe } from './angaben.js';

let PID = '';
const MS = { art: 'schall', gruppiert: false, markiert: '' };
export const messpunkte = (pid, art = null) => liste('messpunkt', m => m.pruefung === pid && !m.weg && (!art || m.art === art)).sort((a, b) => (+a.nr || 0) - (+b.nr || 0));
export const bewertung = m => m.art === 'stipa' ? (isFinite(+String(m.sti).replace(',', '.')) && String(m.sti ?? '') !== '' ? { ok: +String(m.sti).replace(',', '.') >= ME.GRENZEN.stiPunkt, gruende: +String(m.sti).replace(',', '.') >= ME.GRENZEN.stiPunkt ? [] : ['STI unter 0,45'] } : null) : (String(m.alarm ?? '') === '' ? null : ME.bewerteSchall(m));
const gilt = m => { const b = bewertung(m); return b && (b.ok || (m.ueberschrieben && String(m.bem || '').trim())); };
/** Mängel aus der Messung beim Abschluss: nicht bestandene Schallpunkte (nicht überschrieben) */
export function messMaengel(pid) {
  return messpunkte(pid, 'schall').filter(m => { const b = bewertung(m); return b && !b.ok && !(m.ueberschrieben && String(m.bem || '').trim()); })
    .map(m => ({ text: `Schallpegel zu gering bzw. unzulässig: Messpunkt ${m.nr}${m.ort ? ' (' + m.ort + ')' : ''} – ${bewertung(m).gruende.join('; ')}`, bezug: { typ: 'frei', label: 'Schallmessung' } }));
}
const markerVon = (aid, nr, art = '') => { for (const pl of liste('plan', p => p.anlage === aid && !p.kopieVon)) { const m = liste('marker', x => x.plan === pl.id && (x.art || x.ebene) === 'messpunkt' && String(x.nr) === String(nr) && (!x.pruefung || x.pruefung === PID) && (!art || (x.mart || 'schall') === art))[0]; if (m) return m; } return null; };

export function messAnsicht(el, pid) {
  PID = pid; const p = hol(pid), a = hol(p.anlage), L = messpunkte(pid, MS.art), ed = F.darf(1) && p.status === 'laufend';
  const st = MS.art === 'stipa' ? ME.bewerteStipa(L.filter(m => String(m.sti ?? '') !== '')) : null;
  const gruppen = MS.gruppiert ? [...new Set(L.map(m => m.bereich || ''))].sort() : [null];
  const zeile = m => { const b = bewertung(m), mk = markerVon(a.id, m.nr, m.art);
    return `<tr id="mp-${esc(m.nr)}" data-mp="${m.id}" class="${MS.markiert === String(m.nr) ? 'markiert' : ''} ${b ? (gilt(m) ? '' : 'warn') : ''}"><td><b>${esc(m.nr)}</b></td><td>${esc(m.ort || '')}</td><td>${esc(m.etage || '')}</td><td>${esc(m.bereich || '')}</td>
      ${MS.art === 'schall' ? `<td>${m.schlaf ? 'ja' : ''}</td><td>${esc(m.ruhe ?? '')}</td><td>${esc(m.alarm ?? '')}</td>` : `<td>${esc(m.sti ?? '')}</td>`}
      <td>${b ? (b.ok ? '<span class="marke gruen">bestanden</span>' : m.ueberschrieben && m.bem ? '<span class="marke gelb">überschrieben</span>' : `<span class="marke rot" title="${esc(b.gruende.join('; '))}">nicht bestanden</span>`) : '<span class="mut">–</span>'}${m.bem ? `<br><small class="mut">${escz(m.bem)}</small>` : ''}</td>
      <td class="aktionen"><button class="b mini" data-a="mpPlan" data-nr="${esc(m.nr)}" data-art="${esc(m.art)}">${mk ? 'Auf Plan zeigen' : 'Auf Plan setzen'}</button>${ed ? `<button class="b mini" data-a="mpBearb" data-id="${m.id}">Bearbeiten</button>` : ''}</td></tr>`; };
  el.innerHTML = `<div class="titelzeile"><h2>Schallmessung</h2>${ed ? `<button class="b primaer" data-a="mpNeu">＋ Messpunkt</button>` : ''}</div>
    <div class="werkzeug"><span>Messart:</span>${[['schall', 'Schallpegel'], ['stipa', 'STIPA (Sprachverständlichkeit)']].map(([k, t]) => `<label class="radio"><input type="radio" name="msart" value="${k}" data-c="mpArt" ${MS.art === k ? 'checked' : ''}> ${t}</label>`).join('')}<label class="check"><input type="checkbox" data-c="mpGruppe" ${MS.gruppiert ? 'checked' : ''}> nach Alarmierungsbereich gruppieren</label></div>
    <p class="mut klein">${MS.art === 'schall' ? 'Bewertung: Alarm ≥ 65 dB(A), Schlafraum ≥ 75 dB(A), mindestens 10 dB(A) über dem Ruhepegel, unter 120 dB(A). Überschreiben nur mit Bemerkung; ein zu geringer Pegel wird beim Abschluss ein Mangel.' : 'Bewertung: je Punkt STI ≥ 0,45; der Mittelwert über die gesamte Messung muss über 0,5 liegen (genau 0,50 reicht nicht).'}</p>
    ${st ? `<p id="mp-stipa" class="${st.ok ? '' : 'rot'}"><b>STIPA gesamt: ${isFinite(st.mittel) ? komma(st.mittel, 3) : '–'} ${st.ok ? '– bestanden' : '– nicht bestanden'}</b>${st.einzelUnter.length ? ` (${st.einzelUnter.length} Punkt(e) unter 0,45)` : ''}</p>` : ''}
    ${L.length ? gruppen.map(g => `${g !== null ? `<h3>${esc(g || 'ohne Alarmierungsbereich')}</h3>` : ''}<div class="tabelle-rahmen"><table class="liste eng mpliste"><thead><tr><th>Nr.</th><th>Ort</th><th>Etage</th><th>Bereich</th>${MS.art === 'schall' ? '<th>Schlafraum</th><th>Ruhepegel dB(A)</th><th>Alarm dB(A)</th>' : '<th>STI</th>'}<th>Bewertung</th><th></th></tr></thead><tbody>${L.filter(m => g === null || (m.bereich || '') === g).map(zeile).join('')}</tbody></table></div>`).join('') : '<p class="leer">Noch keine Messpunkte.</p>'}`;
  if (MS.markiert) setTimeout(() => $(`#mp-${CSS.escape(MS.markiert)}`)?.scrollIntoView?.({ block: 'center' }), 50);
}
A.mpArt = el => { MS.art = el.value; UI.neuZeichnen(); };
A.mpGruppe = el => { MS.gruppiert = el.checked; UI.neuZeichnen(); };
async function mpDialog(id) {
  const p = hol(PID), a = hol(p.anlage), m = id ? hol(id) : { art: MS.art, nr: String(Math.max(0, ...messpunkte(PID, MS.art).map(x => +x.nr || 0)) + 1) }, art = m.art;
  const bereiche = [...new Set([...(a.bereiche || []).map(b => b.name), ...messpunkte(PID).map(x => x.bereich).filter(Boolean)])];
  // Liste 13.12.2026 (Foto „Schallmessung – anordnung“): zwei Spalten ohne Lücke – Nr. | Ort · Etage | Bereich · Messwerte · Häkchen · Bemerkung über die volle Breite
  const FL = [['nr', 'Nr.', 'zahl', { pflicht: true }], ['ort', 'Ort / Raum', 'text', { max: 120 }], ['etage', 'Etage', 'text', { max: 30 }], ['bereich', 'Alarmierungsbereich', 'liste', { werte: bereiche }],
    ...(art === 'schall' ? [['ruhe', 'Ruhepegel (Betriebsschall) dB(A)', 'zahl'], ['alarm', 'Alarmschallpegel dB(A)', 'zahl'], ['schlaf', 'Schlafraum', 'check']] : [['sti', 'STI-Wert', 'zahl', { platz: 'z. B. 0,52' }]]),
    ['ueberschrieben', 'Bewertung überschreiben', 'check', { titel: 'nur mit Bemerkung' }], ['bem', 'Bemerkung', 'textlang', { zeilen: 2, max: 300, optional: 'nötig, wenn die Bewertung überschrieben wird' }]];
  const ok = await dialog(`${art === 'stipa' ? 'STIPA-' : 'Schall-'}Messpunkt ${id ? 'bearbeiten' : 'anlegen'}`, `<div class="raster mp-raster">${felder(FL, m, 'mp-')}</div>`, {
    knoepfe: `${id ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => {
      pflicht(d); const x = lesen(d);
      if (messpunkte(PID, art).some(y => y.id !== id && String(y.nr) === String(x.nr))) throw new Error(`Messpunkt ${x.nr} gibt es schon.`);
      zahlAngabe(x.ruhe, 'Ruhepegel', { min: 0, max: 140 }); zahlAngabe(x.alarm, 'Alarmschallpegel', { min: 0, max: 140 }); zahlAngabe(x.sti, 'STI-Wert', { min: 0, max: 1 });
      if (x.ueberschrieben && !x.bem) throw new Error('Zum Überschreiben der Bewertung bitte eine Bemerkung eintragen.');
      speichere('messpunkt', id || null, { ...x, art, pruefung: PID, anlage: p.anlage, ...(id ? {} : { von: S.benutzer.name, zeit: jetztIso() }) });
    }
  });
  if (ok === 'weg' && await frage('Messpunkt entfernen', 'Diesen Messpunkt entfernen?', 'Entfernen')) loesche(id);
  if (ok) UI.neuZeichnen();
}
A.mpNeu = () => mpDialog(null);
A.mpBearb = el => mpDialog(el.dataset.id);
/** Klick auf eine Zeile: zum Marker springen bzw. auf einem Plan setzen (gleiche Nummer) */
A.mpPlan = async el => {
  const p = hol(PID), nr = el.dataset.nr, mk = markerVon(p.anlage, nr, el.dataset.art), PE = await import('./planeditor.js');
  const zurueck = `#/ibn/${PID}/schallmessung`;
  if (mk) { (await import('./ibn.js')).planKontext?.(PE, p); await (await import('./planpopup.js')).planPopup(p.anlage, { marker: mk.id }); return; }   // Liste 13.12.2026: als Popup
  const P = PE.planeVon(p.anlage);
  if (!P.length) { toast('Für diese Anlage gibt es noch keinen Plan. Lege ihn im Reiter „Pläne“ an (auch ein leerer Grundriss genügt).', 'fehler'); return; }
  const pl = P.length === 1 ? P[0].id : await dialog('Plan wählen', felder([['plan', 'Plan', 'wahl', { werte: P.map(x => [x.id, x.name]), pflicht: true }]], {}, 'mpp-'), { okText: 'Weiter', beiOk: d => { pflicht(d); return lesen(d).plan; } });
  if (!pl) return;
  PE.messpunktSetzen({ nr, pruefung: PID, art: el.dataset.art || '' });
  location.hash = `#/plan/${pl}?zurueck=${encodeURIComponent(zurueck)}`;
};
/** Sprung vom Marker zur Zeile der Liste */
// ---------- Liste 13.12.2026 (D8): Tabelle der Messpunkte unter „Pläne“ und unter dem geöffneten Plan – Werte in der Zeile eintragbar.
// Es sind dieselben Datensätze wie im Reiter Schallmessung (messpunkt der laufenden Inbetriebnahme) bzw. die Angaben am Marker.
const MT_ART = { schall: 'Schallpegel', stipa: 'STIPA' };
const mtZeilen = ({ anlage, pruefung, plan }) => {
  const kopien = new Set(liste('plan', p => p.kopieVon).map(p => p.id));
  const MK = liste('marker', m => (m.art || m.ebene) === 'messpunkt' && !kopien.has(m.plan) && (plan ? m.plan === plan : (m.anlage || hol(m.plan)?.anlage) === anlage));
  const S_ = pruefung ? messpunkte(pruefung) : [], mitSatz = new Set(), Z = [];
  const mkVon = s => MK.find(m => String(m.nr) === String(s.nr) && (!m.mart || m.mart === s.art) && (!m.pruefung || m.pruefung === pruefung));
  for (const s of S_) { const mk = mkVon(s); if (mk) mitSatz.add(mk.id); if (plan && !mk) continue; Z.push({ q: 'satz', id: s.id, art: s.art || 'schall', w: s, plan: mk ? hol(mk.plan)?.name || '' : '', ed: hol(pruefung)?.status === 'laufend' }); }
  for (const m of MK) if (!mitSatz.has(m.id)) Z.push({ q: 'marker', id: m.id, art: m.mart || 'schall', w: m, plan: hol(m.plan)?.name || '', ed: !hol(m.plan)?.gesperrt });
  return Z.sort((a, b) => a.art.localeCompare(b.art) || (+a.w.nr || 0) - (+b.w.nr || 0));
};
const mtBew = z => { const b = bewertung({ ...z.w, art: z.art }); return b ? (b.ok ? '<span class="marke gruen">bestanden</span>' : z.w.ueberschrieben && z.w.bem ? '<span class="marke gelb">überschrieben</span>' : `<span class="marke rot" title="${esc(b.gruende.join('; '))}">nicht bestanden</span>`) : '<span class="mut">–</span>'; };
/** Tabelle als HTML. o: { anlage, pruefung? (laufende Inbetriebnahme), plan? (nur die Messpunkte dieses Plans) } */
export function messTabelleHtml(o) {
  const Z = mtZeilen(o), darf = F.darf(1); if (!Z.length) return '';
  const ein = (z, f, typ = 'text', extra = '') => `<input class="mt-${f}" data-c="mtWert" data-f="${f}" ${typ === 'zahl' ? 'inputmode="decimal" size="5"' : 'maxlength="80"'} value="${esc(z.w[f] ?? '')}" aria-label="${esc({ ort: 'Ort', etage: 'Etage', bereich: 'Bereich', ruhe: 'Ruhepegel dB(A)', alarm: 'Alarm dB(A)', sti: 'STI' }[f])}" ${darf && z.ed ? '' : 'disabled'} ${extra}>`;
  return `<div class="karte" id="mess-tabelle" data-anlage="${esc(o.anlage || '')}" data-pruefung="${esc(o.pruefung || '')}"><h3>Schallpegel- und STIPA-Messpunkte <small class="mut">${Z.length}${o.plan ? ' auf diesem Plan' : ''}${o.pruefung ? ' · Messliste der laufenden Inbetriebnahme' : ' · Werte am Marker'}</small></h3>
    <div class="tabelle-rahmen hoch"><table class="liste eng breit mt-tab"><thead><tr><th>Nr.</th><th>Messart</th><th>Ort</th><th>Etage</th><th>Bereich</th><th>Schlafraum</th><th>Ruhe dB(A)</th><th>Alarm dB(A)</th><th>STI</th><th>Bewertung</th><th>Bemerkung</th>${o.plan ? '' : '<th>Plan</th>'}</tr></thead>
    <tbody>${Z.map(z => { const st = z.art === 'stipa', satz = z.q === 'satz';
      return `<tr data-mt="${esc(z.id)}" data-q="${z.q}" data-art="${z.art}"><td><b>${esc(z.w.nr ?? '')}</b></td><td>${MT_ART[z.art] || esc(z.art)}</td><td>${ein(z, 'ort')}</td><td>${satz ? ein(z, 'etage') : ''}</td><td>${satz ? ein(z, 'bereich') : ''}</td>
        <td>${st ? '' : `<input type="checkbox" data-c="mtWert" data-f="schlaf" aria-label="Schlafraum" ${z.w.schlaf ? 'checked' : ''} ${darf && z.ed ? '' : 'disabled'}>`}</td><td>${st ? '' : ein(z, 'ruhe', 'zahl')}</td><td>${st ? '' : ein(z, 'alarm', 'zahl')}</td><td>${st ? ein(z, 'sti', 'zahl') : ''}</td>
        <td class="mt-bew">${mtBew(z)}</td><td>${zeilenFeld(`class="mt-bem" data-c="mtWert" data-f="bem" maxlength="300" aria-label="Bemerkung" ${darf && z.ed ? '' : 'disabled'}`, z.w.bem)}</td>${o.plan ? '' : `<td class="mut">${esc(z.plan)}</td>`}</tr>`; }).join('')}</tbody></table></div></div>`;
}
/** Wert einer Zeile speichern; nur die Bewertung der Zeile wird nachgezogen, damit die Eingabe mit Tab weiterläuft */
A.mtWert = el => { const tr = el.closest('tr[data-mt]'), f = el.dataset.f, id = tr.dataset.mt; let v = el.type === 'checkbox' ? el.checked : el.value.trim();
  if (['ruhe', 'alarm', 'sti'].includes(f)) { const ok = v === '' || isFinite(+v.replace(',', '.')); el.classList.toggle('ungueltig', !ok); el.title = ok ? '' : 'Messwerte bitte als Zahl (Komma erlaubt).'; if (!ok) { toast('Messwerte bitte als Zahl (Komma erlaubt).', 'fehler'); return; } }
  speichere(tr.dataset.q === 'satz' ? 'messpunkt' : 'marker', id, { [f]: v });
  const w = hol(id), z = tr.querySelector('.mt-bew'); if (z && w) z.innerHTML = mtBew({ w, art: tr.dataset.art }); };
export function zurZeile(pid, nr) { MS.markiert = String(nr); const m = liste('messpunkt', x => x.pruefung === pid && String(x.nr) === String(nr))[0]; if (m) MS.art = m.art; location.hash = `#/ibn/${pid}/schallmessung`; }
/** Protokoll: Schallmessprotokoll bzw. STIPA */
export function messHtml(p) {
  let h = '';
  for (const art of ['schall', 'stipa']) {
    const L = messpunkte(p.id, art); if (!L.length) continue;
    if (art === 'schall') h += `<h2>Schallmessung</h2><table><tr><th>Nr.</th><th>Ort</th><th>Etage</th><th>Bereich</th><th>Schlafraum</th><th>Ruhepegel dB(A)</th><th>Alarm dB(A)</th><th>Bewertung</th></tr>${L.map(m => { const b = bewertung(m); return `<tr><td>${esc(m.nr)}</td><td>${esc(m.ort || '')}</td><td>${esc(m.etage || '')}</td><td>${esc(m.bereich || '')}</td><td>${m.schlaf ? 'ja' : ''}</td><td>${esc(m.ruhe ?? '')}</td><td class="${b && !b.ok ? 'rot' : ''}">${esc(m.alarm ?? '')}</td><td>${b ? (b.ok ? 'bestanden' : m.ueberschrieben && m.bem ? 'überschrieben: ' + escz(m.bem) : 'nicht bestanden: ' + esc(b.gruende.join('; '))) : '–'}</td></tr>`; }).join('')}</table>`;
    else { const st = ME.bewerteStipa(L.filter(m => String(m.sti ?? '') !== '')); h += `<h2>Sprachverständlichkeit (STIPA)</h2><table><tr><th>Nr.</th><th>Ort</th><th>Etage</th><th>Bereich</th><th>STI</th></tr>${L.map(m => `<tr><td>${esc(m.nr)}</td><td>${esc(m.ort || '')}</td><td>${esc(m.etage || '')}</td><td>${esc(m.bereich || '')}</td><td class="${+String(m.sti).replace(',', '.') < 0.45 ? 'rot' : ''}">${esc(m.sti ?? '')}</td></tr>`).join('')}</table><p><b>Mittelwert über die gesamte Messung: ${isFinite(st.mittel) ? komma(st.mittel, 3) : '–'} – ${st.ok ? 'bestanden' : 'nicht bestanden'}</b></p>`; }
  }
  return h;
}
