// BMA Servicebuch – Gerätelisten unter dem Plan (Liste 13.12.2026, D6): links geplant (Marker der Ebene Melder dieses Plans), rechts angelegt
// (Melder der Anlage; Geräte ohne MG/Nr. aus der Geräteaufstellung samt Vormerkungen), zeilenweise zugeordnet. Die Zuordnung rechnet planabgleich.js.
import { A, UI, $, $$, esc, escz, dialog, frage, felder, lesen, toast, jetztIso } from './kern.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as P from './plaene.js';
import * as PA from './planabgleich.js';

const Z = { plan: '', alle: true, sel: new Set(), letzte: '' };
const istMelder = m => (m.art || m.ebene) === 'melder';
const melderVon = a => F.gruppenVon(a).flatMap(g => (g.melder || []).map(m => ({ key: `${g.mg}/${m.nr}`, mg: g.mg, nr: m.nr, art: m.art || g.art || '', adresse: m.adresse || '', ort: m.ort || g.text || '' })));
/** Geräte ohne MG/Nr.: Einträge der Geräteaufstellung, die aus einem Marker stammen, und die Vormerkungen (gv_<marker>) */
const geraeteVon = a => [...(a.geraeteliste || []).filter(g => g.marker).map(g => ({ id: g.id, name: g.bez || '', typ: g.typ || '', adr: g.adr || '', marker: g.marker })),
  ...Object.entries(a).filter(([k, v]) => k.startsWith('gv_') && v).map(([k, v]) => ({ id: k, name: v.name || '', typ: v.typ || '', adr: v.adr || '', vorgemerkt: true, marker: k.slice(3) }))];
const zeilen = planId => { const p = hol(planId), a = hol(p?.anlage) || {}, M = liste('marker', m => m.plan === planId && istMelder(m));
  const kopien = new Set(liste('plan', q => q.kopieVon).map(q => q.id));
  const andere = Z.alle ? new Set(liste('marker', m => m.plan !== planId && !kopien.has(m.plan) && (m.anlage || hol(m.plan)?.anlage) === p?.anlage && istMelder(m) && m.ref).map(m => m.ref)) : new Set();
  return PA.abgleich(M.map(m => ({ id: m.id, ref: m.ref || '', adr: m.adr || '', typ: m.typ || '', notiz: m.notiz || '', seite: m.seite || 1 })), melderVon(a), geraeteVon(a), { andere }); };
const kennung = z => z.marker ? z.marker.id : 'a:' + z.geraet.key;
const STAND = { passt: ['passt', 'gruen'], abweichend: ['weicht ab', 'gelb'], plan: ['nur im Plan', 'blau'], anlage: ['nur in der Anlage', 'grau'] };
const schalter = (id, aktion, an, text, titel) => `<button type="button" class="b klein schalter${an ? ' an' : ''}" id="${id}" role="switch" aria-checked="${an ? 'true' : 'false'}" data-a="${aktion}" title="${esc(titel)}">${esc(text)}</button>`;
/** Tabelle unter dem Plan. zeigen: Beschriftungsschalter des Planeditors { nr, typ, adr, notiz } – die Spalten folgen ihnen */
export function geraeteHtml(planId, zeigen, ed) {
  if (Z.plan !== planId) { Z.plan = planId; Z.sel = new Set(); Z.letzte = ''; }
  const L = zeilen(planId), ids = new Set(L.filter(z => z.marker).map(z => z.marker.id)); for (const s of [...Z.sel]) if (!ids.has(s)) Z.sel.delete(s);
  const SP = [['nr', 'MG/Nr.'], ['typ', 'Meldertyp'], ['adr', 'Adresse/SN'], ['notiz', 'Notiz']].filter(([k]) => zeigen[k] !== false), AN = [['nr', 'MG/Nr. oder Gerät'], ['typ', 'Meldertyp'], ['adr', 'Adresse/SN']].filter(([k]) => zeigen[k] !== false);
  const n = st => L.filter(z => z.stand === st).length, aus = Z.sel.size ? '' : 'disabled';
  const plan = (z, k) => { const m = z.marker; return !m ? '' : k === 'nr' ? esc(m.ref || '–') : k === 'typ' ? (m.typ ? `<b title="${esc(F.melderTypName(m.typ))}">${esc(m.typ)}</b>` : '–') : k === 'adr' ? esc(m.adr || '–') : escz(m.notiz || ''); };
  const anl = (z, k) => { const g = z.geraet; return !g ? '' : k === 'nr' ? (g.key ? esc(g.key) : `${esc(g.name || 'Gerät')}${g.vorgemerkt ? ' <span class="marke gelb" title="steht unter Anlagentechnik › Geräteaufstellung im Block „Aus dem Plan vorgemerkt“">vorgemerkt</span>' : ''}`) : k === 'typ' ? esc(g.art ?? g.typ ?? '') || '–' : esc(g.adresse ?? g.adr ?? '') || '–'; };
  const knopf = (a, t, titel, cls = '') => `<button class="b mini ${cls}" data-a="${a}" title="${esc(titel)}" aria-label="${esc(titel)}">${t}</button>`;
  const akt = z => !ed ? (z.marker ? knopf('plGZeig', 'Zeigen', 'Marker auf dem Plan hervorheben') : '') : [
    z.marker || z.geraet?.key ? knopf('plGBearb', '✎', z.marker && z.geraet?.key ? 'Marker bearbeiten – Meldertyp und Adresse/SN gehen auch an den Melder der Anlage' : z.marker ? 'Marker bearbeiten' : 'Melder der Anlage bearbeiten') : '',
    z.marker ? knopf('plGZeig', 'Zeigen', 'Marker auf dem Plan hervorheben') : '',
    z.stand === 'plan' ? knopf('plGUeber', 'Übernehmen', z.marker.ref ? 'Melder in seiner Meldegruppe der Anlage anlegen' : 'Für die Geräteaufstellung vormerken') : '',
    z.stand === 'abweichend' ? knopf('plGPA', '→ Anlage', 'Plan → Anlage: Meldertyp und Adresse/SN des Markers in den Melder der Anlage schreiben') + knopf('plGAP', '→ Plan', 'Anlage → Plan: Meldertyp und Adresse/SN des Melders in den Marker schreiben') : '',
    z.marker ? `<button class="b mini gefahr" data-a="plGWeg" title="Marker vom Plan entfernen; der Eintrag der Anlage bleibt" aria-label="Marker entfernen">×</button>` : ''].join('');
  return `<details class="karte plgeraete" id="pl-geraete" open><summary>Geräte: geplant und angelegt <small class="mut">${n('passt')} passen · ${n('abweichend')} weichen ab · ${n('plan')} nur im Plan · ${n('anlage')} nur in der Anlage</small></summary>
    <div class="werkzeug pg-leiste">${schalter('pl-galle', 'plGAlle', Z.alle, 'alle Pläne der Anlage berücksichtigen', 'An: Ein Melder, der auf einem anderen Plan der Anlage liegt, gilt hier nicht als fehlend')}
      ${ed ? `<span id="pl-ganz" class="${Z.sel.size ? '' : 'mut'}">${Z.sel.size} gewählt</span><button class="b klein" data-a="plGSelUeber" ${aus}>Auswahl übernehmen</button><button class="b klein gefahr" data-a="plGSelWeg" ${aus}>Auswahl entfernen</button><button class="b klein" data-a="plGKeine" ${aus}>Auswahl aufheben</button>` : ''}</div>
    ${L.length ? `<div class="tabelle-rahmen hoch"><table class="liste eng pg-tab"><thead><tr class="pg-gruppen"><th colspan="${ed ? 2 : 1}"></th><th class="pg-p" colspan="${SP.length + 1}">geplant (Plan)</th><th class="pg-a pg-grenze" colspan="${AN.length + 1}">angelegt (Anlage)</th><th></th></tr>
      <tr>${ed ? '<th><input type="checkbox" data-c="plGAlleWahl" aria-label="alle Marker wählen"' + (ids.size && Z.sel.size === ids.size ? ' checked' : '') + '></th>' : ''}<th>Stand</th>${SP.map(s => `<th class="pg-p">${s[1]}</th>`).join('')}<th class="pg-p">Seite</th>${AN.map((s, n) => `<th class="pg-a${n ? '' : ' pg-grenze'}">${s[1]}</th>`).join('')}<th class="pg-a${AN.length ? '' : ' pg-grenze'}">Ort</th><th></th></tr></thead>
      <tbody>${L.map(z => { const id = kennung(z), [t, f] = STAND[z.stand];
        return `<tr data-z="${esc(id)}" class="pg-${z.stand}${z.marker && Z.sel.has(z.marker.id) ? ' gewaehlt' : ''}">${ed ? `<td>${z.marker ? `<input type="checkbox" data-c="plGWahl" aria-label="Zeile wählen" ${Z.sel.has(z.marker.id) ? 'checked' : ''}>` : ''}</td>` : ''}
          <td data-lf="Stand"><span class="marke ${f} pg-stand">${t}</span>${z.unterschiede.length ? ` <small class="pg-unt">${esc(z.unterschiede.join(', '))}</small>` : ''}</td>${SP.map(([k, n]) => `<td class="pg-p" data-lf="Plan ${n}">${plan(z, k)}</td>`).join('')}<td class="pg-p" data-lf="Plan Seite">${z.marker ? z.marker.seite : ''}</td>${AN.map(([k, n], i) => `<td class="pg-a${i ? '' : ' pg-grenze'}" data-lf="Anlage ${n}">${anl(z, k)}</td>`).join('')}<td class="pg-a${AN.length ? '' : ' pg-grenze'}" data-lf="Anlage Ort">${esc(z.geraet?.ort || '')}</td><td class="aktion">${akt(z)}</td></tr>`; }).join('')}</tbody></table></div>`
    : '<p class="leer">Auf diesem Plan liegen keine Melder-Marker und die Anlage hat keine Melder.</p>'}</details>`;
}
const zeileVon = el => { const id = el.closest('tr[data-z]')?.dataset.z || ''; return zeilen(Z.plan).find(z => kennung(z) === id); };
const anlage = () => hol(hol(Z.plan)?.anlage);
/** Melder der Anlage ändern: fn(melder, gruppe) → neuer Melder */
function melderSchreiben(key, fn) { const a = anlage(), T = PA.refTeile(key); if (!a || !T) return false;
  const G = (a.gruppen || []).map(g => ({ ...g, melder: (g.melder || []).map(m => ({ ...m })) })), g = G.find(x => +x.mg === T.mg), i = g ? g.melder.findIndex(m => +m.nr === T.nr) : -1; if (i < 0) return false;
  g.melder[i] = fn(g.melder[i], g); speichere('anlage', a.id, { gruppen: G }); return true; }
function uebernehmen(m) { const a = anlage(), u = PA.uebernahme(m, a.gruppen || [], { auto: F.istAuto });
  if (u.vormerkung) { speichere('anlage', a.id, { ['gv_' + m.id]: { ...u.vormerkung, plan: Z.plan, zeit: jetztIso(), von: S.benutzer?.name || '' } }); return 'vor'; }
  if (u.neu) speichere('anlage', a.id, { gruppen: u.gruppen }); return u.neu ? 'neu' : 'da'; }
A.plGAlle = () => { Z.alle = !Z.alle; UI.neuZeichnen(); };
if (typeof document !== 'undefined') document.addEventListener('click', e => { if (e.target?.matches?.('input[data-c="plGWahl"]')) Z.shift = e.shiftKey; }, true);
A.plGWahl = el => { const id = el.closest('tr[data-z]').dataset.z, R = $$('#pl-geraete tbody tr[data-z]').filter(r => r.querySelector('input[data-c="plGWahl"]')).map(r => r.dataset.z);
  if (Z.shift && Z.letzte && R.includes(Z.letzte)) { const [i, j] = [R.indexOf(Z.letzte), R.indexOf(id)].sort((a, b) => a - b); for (const r of R.slice(i, j + 1)) Z.sel.add(r); } else if (el.checked) Z.sel.add(id); else Z.sel.delete(id);
  Z.letzte = id; UI.neuZeichnen(); };
A.plGAlleWahl = el => { Z.sel = new Set(el.checked ? zeilen(Z.plan).filter(z => z.marker).map(z => z.marker.id) : []); UI.neuZeichnen(); };
A.plGKeine = () => { Z.sel = new Set(); Z.letzte = ''; UI.neuZeichnen(); };
A.plGUeber = el => { const z = zeileVon(el); if (!z?.marker) return; const r = uebernehmen(z.marker); toast(r === 'vor' ? 'Für die Geräteaufstellung vorgemerkt (Anlagentechnik › Geräteaufstellung).' : r === 'neu' ? `Melder ${z.marker.ref} in der Anlage angelegt.` : 'Der Melder ist in der Anlage schon vorhanden.'); UI.neuZeichnen(); };
A.plGSelUeber = () => { let n = 0, v = 0; for (const z of zeilen(Z.plan)) if (z.marker && Z.sel.has(z.marker.id) && z.stand === 'plan') { const r = uebernehmen(z.marker); if (r === 'vor') v++; else if (r === 'neu') n++; }
  toast(n || v ? [n ? `${n} Melder in der Anlage angelegt` : '', v ? `${v} für die Geräteaufstellung vorgemerkt` : ''].filter(Boolean).join(', ') + '.' : 'In der Auswahl ist nichts, das nur im Plan steht.'); UI.neuZeichnen(); };
A.plGWeg = async el => { const z = zeileVon(el); if (!z?.marker) return; if (await frage('Marker entfernen', [['weg', 'Wird entfernt', `Marker ${z.marker.ref || z.marker.typ || ''}`.trim(), 'vom Plan'], z.geraet && ['bleibt', 'Bleibt erhalten', 'Eintrag in der Anlage']], 'Entfernen')) { loesche(z.marker.id); Z.sel.delete(z.marker.id); UI.neuZeichnen(); } };
A.plGSelWeg = async () => { const L = [...Z.sel]; if (!L.length) return; if (await frage('Marker entfernen', `${L.length} gewählte Marker vom Plan entfernen? Die Einträge der Anlage bleiben bestehen.`, 'Entfernen')) { for (const id of L) loesche(id); Z.sel = new Set(); UI.neuZeichnen(); } };
A.plGPA = el => { const z = zeileVon(el); if (z?.marker && z.geraet?.key && melderSchreiben(z.geraet.key, (m, g) => PA.planZuAnlage(z.marker, m, g.art || ''))) UI.neuZeichnen(); };
A.plGAP = el => { const z = zeileVon(el); if (!z?.marker || !z.geraet?.key) return; speichere('marker', z.marker.id, PA.anlageZuPlan({ art: z.geraet.art, adresse: z.geraet.adresse })); UI.neuZeichnen(); };
A.plGZeig = async el => { const z = zeileVon(el); if (z?.marker) (await import('./planeditor.js')).markerHervor(z.marker.id); };
A.plGBearb = async el => { const z = zeileVon(el); if (!z) return;
  if (z.marker) { await (await import('./planeditor.js')).markerOeffnen(z.marker.id); const m = hol(z.marker.id);   // Gleichstand: Meldertyp und Adresse/SN des Markers auch am Melder
    if (m && m.ref && melderSchreiben(m.ref, (x, g) => PA.planZuAnlage({ typ: m.typ || '', adr: m.adr || '' }, x, g.art || ''))) UI.neuZeichnen(); return; }
  const g = z.geraet, x = await dialog(`Melder ${g.key} der Anlage`, `<div class="raster">${felder([['art', 'Meldertyp', 'wahl', { optional: 'leer: wie die Gruppe', werte: F.MELDERTYPEN.map(([k, n]) => [k, `${k} – ${n}`]) }], ['adresse', 'Adresse/SN', 'text', { max: 20 }], ['ort', 'Einbauort / Text', 'text', { max: 80 }]], { art: g.art, adresse: g.adresse, ort: hol(hol(Z.plan).anlage) ? g.ort : '' }, 'pm-')}</div>`, { beiOk: d => lesen(d) });
  if (x && melderSchreiben(g.key, (m, gr) => { const n = { ...m }; if (x.art && x.art !== gr.art) n.art = x.art; else delete n.art; for (const f of ['adresse', 'ort']) { if (String(x[f] || '').trim() && !(f === 'ort' && x.ort === gr.text && !m.ort)) n[f] = String(x[f]).trim(); else delete n[f]; } return n; })) UI.neuZeichnen(); };
