// BMA Servicebuch – „Melder erkennen“ (23.12.2026): Beschriftungen des Plans mit den angelegten Meldern verknüpfen und fehlende Melder vorschlagen.
// Gelesen wird der Text der PDF am Server (lib/pdfwandler.py); er steht am Plan (Feld texte), die Auswertung läuft deshalb auch offline. Rechnen: planerkennung.js.
import { A, UI, $, $$, esc, dialog, toast } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as P from './plaene.js';
import * as PA from './planabgleich.js';
import * as E from './planerkennung.js';
import * as PB from './planbild.js';

const TYPEN = () => F.MELDERTYPEN.map(m => m[0]);
const istMelder = m => (m.art || m.ebene) === 'melder';
const zahl = (n, ein, mehr) => `${n} ${n === 1 ? ein : mehr}`;
/** Melder der Anlage samt Entwurf einer laufenden Inbetriebnahme (kontext), Adresse aus der Anlage */
const melderVon = (a, kontext) => { const AN = F.gruppenVon(a).flatMap(g => (g.melder || []).map(m => ({ key: `${g.mg}/${m.nr}`, art: m.art || g.art || '', adresse: m.adresse || '' }))), da = new Set(AN.map(m => m.key)); return [...AN, ...kontext.filter(m => !da.has(m.key))]; };
const stand = (planId, kontext, stil) => { const p = hol(planId), a = hol(p.anlage) || {};
  const T = E.treffer(E.texteVon(p), stil, TYPEN()), aufPlan = new Set(liste('marker', m => m.plan === planId && istMelder(m) && m.ref).map(m => m.ref)), sicher = t => (t.sicher ?? 1) >= PB.SICHER;
  return { ...E.vorschlag(T.filter(t => sicher(t) || aufPlan.has(t.ref)), melderVon(a, kontext), aufPlan, a.gruppen || []), unsicher: T.filter(t => !sicher(t) && !aufPlan.has(t.ref)) }; };
/** Steht im Plan überhaupt eine Beschriftung aus MG und Nr.? */
export const erkannt = planId => !!E.stileFinden(E.texteVon(hol(planId)), TYPEN()).wahl;
/** Gibt es im Plan etwas zu tun (verknüpfen oder vorschlagen)? */
export function lohnt(planId, kontext) { const p = hol(planId), { wahl } = E.stileFinden(E.texteVon(p), TYPEN(), new Set(melderVon(hol(p?.anlage) || {}, kontext).map(m => m.key))); if (!wahl) return false; const V = stand(planId, kontext, wahl); return V.verknuepfen.length + V.neu.length + V.unsicher.length > 0; }

const typwahl = (wert, erste, name) => `<select data-pe="typ" aria-label="${esc(name)}">${erste}${F.melderTypGruppen().map(g => `<optgroup label="${esc(g.name)}">${g.werte.map(([k, t]) => `<option value="${esc(k)}" ${wert === k ? 'selected' : ''}>${esc(k)} – ${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select>`;
const jeGruppe = T => { const G = new Map(); for (const t of T) G.set(t.mg, [...(G.get(t.mg) || []), t.nr]); return [...G].map(([mg, N]) => `MG ${mg}: ${E.bereiche(N)}`).join(' · '); };
function inhalt(V) {
  const unsicher = V.unsicher, n = V.neu.reduce((s, g) => s + g.melder.length, 0), alle = [...V.verknuepfen, ...V.neu.flatMap(g => g.melder)], mehr = alle.filter(t => t.mehrfach > 1), ohne = V.verknuepfen.filter(t => !t.typ && !t.melder.art);
  if (!alle.length && !unsicher.length) return `<p class="leer">${V.liegt.length ? `Alle ${V.liegt.length} erkannten Melder liegen schon auf dem Plan.` : 'In dieser Schreibweise wurde nichts erkannt.'}</p>`;
  return `${V.liegt.length ? `<p class="mut">${zahl(V.liegt.length, 'Melder liegt', 'Melder liegen')} schon auf dem Plan.</p>` : ''}
    ${mehr.length ? `<p class="hinweis">${zahl(mehr.length, 'Nummer steht', 'Nummern stehen')} mehrfach im Plan. Der Marker kommt an die erste Stelle.</p>` : ''}
    ${PB.unsicherHtml(unsicher)}${unsicher.length ? `<label class="feld" id="pe-unsichertyp"><span>Meldertyp für unsicher gelesene Melder, wenn er nicht bekannt ist</span>${typwahl('', '<option value="">– bitte wählen –</option>', 'Meldertyp für unsicher gelesene Melder')}</label>` : ''}
    ${V.verknuepfen.length ? `<h3>Angelegt – wird verknüpft <small class="mut">${V.verknuepfen.length}</small></h3>
      <label class="check"><input type="checkbox" id="pe-verk" checked> ${zahl(V.verknuepfen.length, 'Marker', 'Marker')} mit dem vorhandenen Melder setzen</label><p class="mut klein pe-nummern">${esc(jeGruppe(V.verknuepfen))}</p>
      ${ohne.length ? `<label class="feld" id="pe-ohne"><span>Meldertyp für ${zahl(ohne.length, 'Melder', 'Melder')} ohne Angabe</span>${typwahl('', '<option value="">– bitte wählen –</option>', 'Meldertyp für Melder ohne Angabe')}</label>` : ''}` : ''}
    ${n ? `<h3>Noch nicht angelegt – Vorschlag <small class="mut" id="pe-anzahl"></small></h3>
      <ul class="pe-gruppen">${V.neu.map(g => { const laut = Object.entries(g.laut).map(([k, c]) => `${k} ${c}`).join(', '), alleTyp = g.melder.every(m => m.typ);
        return `<li data-mg="${g.mg}"><label class="check"><input type="checkbox" data-pe="gruppe" checked> <span><b>MG ${g.mg}</b> <small class="mut">${g.vorhanden ? 'ergänzen' : 'neue Gruppe'} · ${zahl(g.melder.length, 'Melder', 'Melder')}</small></span></label>
          ${typwahl('', g.ersatz ? `<option value="plan" selected>${laut ? `laut Plan: ${esc(laut)}${alleTyp ? '' : `, sonst ${esc(g.ersatz)}`}` : `wie die Gruppe: ${esc(g.ersatz)}`}</option>` : '<option value="">– Meldertyp wählen –</option>', `Meldertyp der Meldegruppe ${g.mg}`)}
          <details><summary>Nr. ${esc(E.bereiche(g.melder.map(m => m.nr)))}</summary><div class="pe-melder">${g.melder.map(m => `<label class="check"><input type="checkbox" data-pe="melder" value="${esc(m.ref)}" checked> ${m.nr}${m.typ ? ` <small class="mut">${esc(m.typ)}</small>` : ''}</label>`).join('')}</div></details></li>`; }).join('')}</ul>` : ''}`;
}
/** Dialog „Melder erkennen“ → true, wenn etwas übernommen wurde. kontext = Melder für die Auswahl (Anlage bzw. Entwurf der Inbetriebnahme) */
export async function erkennen(planId, kontext) {
  if (!erkannt(planId) && !await PB.texteHolen(planId, 'Melder erkennen')) return false;
  const p = hol(planId), { stile, wahl } = E.stileFinden(E.texteVon(p), TYPEN(), new Set(melderVon(hol(p.anlage) || {}, kontext).map(m => m.key)));
  if (!wahl) { await dialog('Melder erkennen', `<p>Es wurde keine Beschriftung aus Meldegruppe und Meldernummer erkannt (z. B. 3/12).</p>${p.texteBild ? '<p class="mut klein">Ein größeres oder schärferes Bild des Plans kann helfen.</p>' : ''}${anleitungLink('bedienung-plaene')}`, { okText: 'Schließen', abbrechen: '' }); return false; }
  let stil = wahl, V = stand(planId, kontext, stil);
  const zaehlen = d => { for (const li of $$('.pe-gruppen li', d)) { const M = $$('[data-pe="melder"]', li), an = M.filter(x => x.checked).length, g = $('[data-pe="gruppe"]', li); g.checked = an > 0; g.indeterminate = an > 0 && an < M.length; }
    const z = $('#pe-anzahl', d); if (z) z.textContent = `${$$('[data-pe="melder"]:checked', d).length} von ${$$('[data-pe="melder"]', d).length} gewählt`; };
  const fuellen = d => { $('#pe-inhalt', d).innerHTML = inhalt(V); PB.unsicherBinden(d, planId, V.unsicher); zaehlen(d); };
  return !!await dialog('Melder erkennen', `<p class="mut">Nichts wird ohne „Übernehmen“ gespeichert. ${anleitungLink('bedienung-plaene')}</p>
    <div class="raster"><label class="feld"><span>Schreibweise im Plan (MG/Nr.)</span><select id="pe-stil">${stile.map(s => `<option value="${s.stil}" ${s.stil === stil ? 'selected' : ''}>${esc(E.STILE[s.stil])} (${s.n})</option>`).join('')}</select></label>
    <label class="feld"><span>Darstellung der Marker</span><select id="pe-darstellung">${Object.entries(P.DARSTELLUNG).map(([k, t]) => `<option value="${k}" ${k === 'original' ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div><div id="pe-inhalt"></div>`, {
    breit: true, okText: 'Übernehmen', beiOk: d => {
      const verk = $('#pe-verk', d)?.checked ? V.verknuepfen : [], typOhne = $('#pe-ohne select', d)?.value || '', neu = [];
      if (verk.some(t => !t.typ && !t.melder.art) && !typOhne) throw new Error('Bitte den Meldertyp für die Melder ohne Angabe wählen.');
      for (const g of V.neu) {
        const li = $(`.pe-gruppen li[data-mg="${g.mg}"]`, d), an = new Set($$('[data-pe="melder"]:checked', li).map(x => x.value)); if (!an.size) continue;
        const w = $('[data-pe="typ"]', li).value; if (!w) throw new Error(`Bitte den Meldertyp der Meldegruppe ${g.mg} wählen (oder die Gruppe abwählen).`);
        const L = g.melder.filter(m => an.has(m.ref)).map(m => ({ ...m, typ: w === 'plan' ? m.typ || g.ersatz : w }));
        neu.push(...(w === 'plan' ? [...L].sort((x, y) => (y.typ === g.ersatz) - (x.typ === g.ersatz)) : L));   // zuerst der häufigste Typ: er wird die Art einer neuen Gruppe
      }
      const M = new Map(melderVon(hol(p.anlage) || {}, kontext).map(m => [m.key, m])), schon = new Set([...V.liegt, ...verk, ...neu].map(t => t.ref));
      for (const [t, text] of PB.unsicherLesen(d, V.unsicher)) {
        const l = E.lesen(text, 'beide', TYPEN()) || E.lesen(text, 'punkt', TYPEN()); if (!l) throw new Error(`„${text}“ ist keine Nummer wie 3/12.`);
        const ref = `${l.mg}/${l.nr}`; if (schon.has(ref)) throw new Error(`Melder ${ref} ist doppelt gewählt oder liegt schon auf dem Plan.`); schon.add(ref);
        const g = (hol(p.anlage)?.gruppen || []).find(x => +x.mg === l.mg), typ = t.typ || g?.art || V.neu.find(x => x.mg === l.mg)?.ersatz || $(`.pe-gruppen li[data-mg="${l.mg}"] [data-pe="typ"]`, d)?.value.replace(/^plan$/, '') || $('#pe-unsichertyp select', d)?.value || '';
        const m = M.get(ref); if (!m && !typ) throw new Error(`Bitte den Meldertyp für die unsicher gelesenen Melder wählen (${ref}).`);
        if (m) verk.push({ ...t, ref, mg: l.mg, nr: l.nr, melder: m, typ: t.typ || m.art || typ }); else neu.push({ ...t, ref, mg: l.mg, nr: l.nr, typ });
      }
      if (!verk.length && !neu.length) throw new Error('Es ist nichts ausgewählt.');
      return uebernehmen(planId, verk.map(t => ({ ...t, typ: t.typ || t.melder.art || typOhne })), neu, $('#pe-darstellung', d).value);
    }
  }, d => {
    fuellen(d);
    d.addEventListener('change', e => { const t = e.target;
      if (t.id === 'pe-stil') { stil = t.value; V = stand(planId, kontext, stil); fuellen(d); }
      else if (t.dataset.pe === 'gruppe') { for (const x of $$('[data-pe="melder"]', t.closest('li'))) x.checked = t.checked; zaehlen(d); }
      else if (t.dataset.pe === 'melder') zaehlen(d); });
  });
}
function uebernehmen(planId, verk, neu, darstellung) {
  const p = hol(planId), a = hol(p.anlage), eb = P.ebenenVon(p).find(e => e.art === 'melder');
  if (!eb) throw new Error('Der Plan hat keine Ebene der Art „Melder“. Bitte zuerst eine anlegen (＋ Ebene).');
  let G = a.gruppen || [], n = 0, k = 0;
  for (const m of neu) { const u = PA.uebernahme({ ref: m.ref, typ: m.typ }, G, { auto: F.istAuto }); G = u.gruppen; if (u.neu) n++; }
  if (n) speichere('anlage', a.id, { gruppen: G });
  const da = new Set(liste('marker', m => m.plan === planId && istMelder(m) && m.ref).map(m => m.ref));
  for (const t of [...verk, ...neu]) {
    if (da.has(t.ref)) continue; da.add(t.ref);
    let adr = ''; try { adr = P.adrPruefen(t.melder?.adresse); } catch (e) { /* längere Seriennummern stehen nur am Melder */ }
    speichere('marker', null, P.markerBilden({ plan: planId, anlage: p.anlage, seite: t.seite, x: t.x, y: t.y, ebene: eb.id, darstellung, ref: t.ref, typ: t.typ, adr, von: S.benutzer.name }, 'melder')); k++;
  }
  toast([n ? `${n} Melder angelegt` : '', k ? `${k} Marker gesetzt` : ''].filter(Boolean).join(', ') + '.');
  return true;
}
A.plErkennen = async el => { const PE = await import('./planeditor.js'), id = el.dataset.plan; if (await erkennen(id, PE.melderKontext(hol(id)?.anlage))) UI.neuZeichnen(); };
