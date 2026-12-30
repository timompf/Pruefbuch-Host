// BMA Servicebuch – „Lautsprecher erkennen“ (29.12.2026): Nummern der Lautsprecher aus dem Plan („K 3A/2“) in das Lautsprecherverzeichnis der Sprachalarmanlage übernehmen
// und Marker setzen. Vorschlag, der vor dem Übernehmen angepasst wird; Vorhandenes bleibt. Rechnen: lautsprecher.js, Lesen des Bildes: planbild.js.
import { A, UI, $, $$, esc, dialog, toast, uid } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as P from './plaene.js';
import * as L from './lautsprecher.js';
import * as PB from './planbild.js';
import { bereiche, texteVon } from './planerkennung.js';

const zahl = n => `${n} Lautsprecher`, istLs = m => (m.art || m.ebene) === 'lautsprecher';
export const hatLinien = a => (F.typInfo(a?.typ)?.seiten || []).some(s => s.id === L.LISTE);
/** Sprachalarmanlagen, zu denen der Plan gehören kann: die Anlage des Plans, sonst die am selben Objekt */
export function saaVon(planId) {
  const p = hol(planId), a = hol(p?.anlage); if (a && hatLinien(a)) return [a];
  const ob = p?.objekt || a?.objekt; return ob ? liste('anlage', x => x.objekt === ob && hatLinien(x)) : [];
}
const treffer = (p, ohneAB) => L.trefferLs(texteVon(p), ohneAB);
/** Schreibweise: mit A/B, wenn eine solche Nummer vorkommt, sonst „3/2“ nur für Pläne der Sprachalarmanlage selbst */
const ohneABVon = p => { const a = hol(p?.anlage); return !treffer(p, false).length && !!a && hatLinien(a); };
export const erkannt = planId => { const p = hol(planId); return treffer(p, ohneABVon(p)).length; };
const linienVon = a => (a.geraete || {})[L.LISTE] || [];
const ETAGE = /(?:^|[^\p{L}\d])((?:\d{1,2}\.?\s*)?(?:EG|OG|UG|KG|DG|TG))(?![\p{L}\d])/u;
const etageAus = name => (ETAGE.exec(String(name || '')) || [])[1] || '';

const gruppeHtml = k => {
  const T = [...k.neu, ...k.da].sort((a, b) => a.nr - b.nr);
  return `<li data-kreis="${esc(k.kreis)}"><label class="check"><input type="checkbox" data-pe="gruppe" checked> <span><b>Linie ${esc(k.kreis)}</b> <small class="mut">${k.vorhanden ? 'ergänzen' : 'neue Linie'} · ${zahl(T.length)}</small></span></label>
    <select data-pe="typ" aria-label="Lautsprechertyp der Linie ${esc(k.kreis)}"><option value="">– Typ offen –</option>${L.TYPEN.map(t => `<option>${esc(t)}</option>`).join('')}</select>
    <details><summary>Nr. ${esc(bereiche(T.map(t => t.nr)))}${k.luecken.length ? ` <span class="marke gelb">nicht gefunden: ${esc(bereiche(k.luecken))}</span>` : ''}</summary>
      <div class="pe-melder">${T.map(t => `<label class="check"><input type="checkbox" data-pe="melder" value="${esc(t.ref)}" checked> ${t.nr}${t.zu ? ` <small class="mut">auch ${esc(t.zu)}</small>` : ''}</label>`).join('')}</div></details></li>`;
};
function inhalt(V) {
  const K = V.K.filter(k => k.neu.length + k.da.length), liegt = V.K.reduce((s, k) => s + k.liegt, 0), doppelt = V.sicher.filter(t => t.mehrfach > 1);
  if (!K.length && !V.unsicher.length) return `<p class="leer">${liegt ? `Alle ${zahl(liegt)} liegen schon auf dem Plan und stehen im Verzeichnis.` : 'In dieser Schreibweise wurde nichts erkannt.'}</p>`;
  return `${liegt ? `<p class="mut">${zahl(liegt)} ${liegt === 1 ? 'liegt' : 'liegen'} schon auf dem Plan.</p>` : ''}
    ${doppelt.length ? `<p class="hinweis">Mehrfach im Plan: ${esc(doppelt.slice(0, 12).map(t => t.ref).join(', '))}${doppelt.length > 12 ? ' …' : ''}. Der Marker kommt an eine der Stellen.</p>` : ''}
    ${PB.unsicherHtml(V.unsicher)}${K.length ? `<h3>Vorschlag <small class="mut" id="pe-anzahl"></small></h3><ul class="pe-gruppen">${K.map(gruppeHtml).join('')}</ul>` : ''}`;
}
function zaehlen(d) {
  for (const li of $$('.pe-gruppen li', d)) { const M = $$('[data-pe="melder"]', li), an = M.filter(x => x.checked).length, g = $('[data-pe="gruppe"]', li); g.checked = an > 0; g.indeterminate = an > 0 && an < M.length; }
  const z = $('#pe-anzahl', d); if (z) z.textContent = `${$$('[data-pe="melder"]:checked', d).length} von ${$$('[data-pe="melder"]', d).length} gewählt`;
}
/** Dialog → Id der Sprachalarmanlage, wenn etwas übernommen wurde, sonst '' */
export async function erkennen(planId) {
  const AN = saaVon(planId); if (!AN.length) { toast('Am Objekt ist keine Sprachalarmanlage angelegt.', 'fehler'); return ''; }
  if (!erkannt(planId) && !await PB.texteHolen(planId, 'Lautsprecher erkennen')) return '';
  const p = hol(planId);
  if (!erkannt(planId)) {
    await dialog('Lautsprecher erkennen', `<p>Es wurde keine Nummer eines Lautsprechers erkannt (z. B. K 3A/2).</p>${p.texteBild ? '<p class="mut klein">Ein größeres oder schärferes Bild des Plans kann helfen.</p>' : ''}${anleitungLink('bedienung-lautsprecherverzeichnis')}`, { okText: 'Schließen', abbrechen: '' });
    return '';
  }
  let ohneAB = ohneABVon(p), aid = AN[0].id, V;
  const fuellen = d => {
    const T = treffer(p, ohneAB), aufPlan = new Set(liste('marker', m => m.plan === planId && istLs(m)).map(m => m.ref)), sicher = T.filter(t => t.sicher >= PB.SICHER || aufPlan.has(t.ref));
    V = { sicher, aufPlan, unsicher: T.filter(t => !sicher.includes(t)), K: L.vorschlagLs(sicher, linienVon(hol(aid)), aufPlan) };
    $('#pe-inhalt', d).innerHTML = inhalt(V); PB.unsicherBinden(d, planId, V.unsicher); zaehlen(d);
  };
  const mitAB = treffer(p, false).length, alle = treffer(p, true).length;
  const ok = await dialog('Lautsprecher erkennen', `<p class="mut">Entwurf für das Lautsprecherverzeichnis. Nichts wird ohne „Übernehmen“ gespeichert. ${anleitungLink('bedienung-lautsprecherverzeichnis')}</p>
    <div class="raster">${AN.length > 1 ? `<label class="feld"><span>Sprachalarmanlage</span><select id="lp-anlage">${AN.map(a => `<option value="${esc(a.id)}">${esc([a.bez, a.anr].filter(Boolean).join(' · ') || F.typName(a.typ))}</option>`).join('')}</select></label>` : ''}
    <label class="feld"><span>Schreibweise im Plan</span><select id="lp-stil">${mitAB ? `<option value="ab">K 3A/2 (${mitAB})</option>` : ''}${alle > mitAB || !mitAB ? `<option value="alle" ${ohneAB ? 'selected' : ''}>auch 3/2 ohne A oder B (${alle})</option>` : ''}</select></label>
    <label class="feld"><span>Etage der neuen Lautsprecher</span><input type="text" id="lp-etage" maxlength="40" value="${esc(etageAus(p.name))}"></label></div><div id="pe-inhalt"></div>`, {
    breit: true, okText: 'Übernehmen', beiOk: d => {
      const etage = $('#lp-etage', d).value.trim(), wahl = [], J = new Map(V.sicher.map(t => [t.ref, t])), da = new Set(V.aufPlan);
      for (const li of $$('.pe-gruppen li', d)) { const typ = $('[data-pe="typ"]', li).value; for (const x of $$('[data-pe="melder"]:checked', li)) { da.add(x.value); wahl.push({ ...J.get(x.value), typ }); } }
      for (const [t, text] of PB.unsicherLesen(d, V.unsicher)) {
        const l = L.lesenLs(text, true); if (!l) throw new Error(`„${text}“ ist keine Nummer wie 3A/2.`);
        const ref = `${l.kreis}/${l.nr}`; if (da.has(ref)) throw new Error(`Lautsprecher ${ref} ist doppelt gewählt oder liegt schon auf dem Plan.`);
        da.add(ref); wahl.push({ ...t, ...l, ref, zu: ref === t.ref ? t.zu : '' });   // berichtigte Nummer: das gelesene A/B-Paar gehörte zur falschen
      }
      if (!wahl.length) throw new Error('Es ist nichts ausgewählt.');
      return uebernehmen(planId, aid, wahl.map(t => ({ ...t, etage })));
    }
  }, d => {
    fuellen(d);
    d.addEventListener('change', e => { const t = e.target;
      if (t.id === 'lp-stil') { ohneAB = t.value === 'alle'; fuellen(d); } else if (t.id === 'lp-anlage') { aid = t.value; fuellen(d); }
      else if (t.dataset.pe === 'gruppe') { for (const x of $$('[data-pe="melder"]', t.closest('li'))) x.checked = t.checked; zaehlen(d); } else if (t.dataset.pe === 'melder') zaehlen(d); });
  });
  return ok ? aid : '';
}
/** Lautsprecher in das Verzeichnis der Anlage übernehmen (Vorhandenes bleibt) */
export function insVerzeichnis(planId, E, aid = saaVon(planId)[0]?.id) {
  const a = hol(aid); if (!a) return null; const u = L.uebernehmenLs(linienVon(a), E, () => 'r' + uid());
  if (u.neu || u.ergaenzt || u.linienNeu || u.linienErgaenzt) speichere('anlage', aid, { geraete: { ...(a.geraete || {}), [L.LISTE]: u.linien } });
  // Hat ein laufender Vorgang die Linie geändert, ersetzt sein Abschluss sie: dort ebenso nachtragen
  for (const p of liste('pruefung', x => x.anlage === aid && !['abgeschlossen', 'abgebrochen'].includes(x.status))) { const f = L.entwurfErgaenzen(p, u.linien, E); if (Object.keys(f).length) speichere('pruefung', p.id, f); }
  return u;
}
function uebernehmen(planId, aid, T) {
  const u = insVerzeichnis(planId, T.map(({ kreis, nr, zu, typ, etage }) => ({ kreis, nr, zu, typ, etage })), aid);
  const ebene = () => P.ebenenVon(hol(planId)).find(e => e.art === 'lautsprecher');
  if (!ebene()) speichere('plan', planId, P.ebeneBilden({ name: P.EBENENARTEN.lautsprecher, art: 'lautsprecher', farbe: P.FARBE.lautsprecher }, 'e' + uid().slice(0, 12)));
  const eb = ebene(), da = new Set(liste('marker', m => m.plan === planId && istLs(m)).map(m => m.ref)); let k = 0;
  for (const t of T) {
    if (da.has(t.ref)) continue; da.add(t.ref); k++;
    speichere('marker', null, P.markerBilden({ plan: planId, anlage: aid, seite: t.seite, x: t.x, y: t.y, ebene: eb.id, ref: t.ref, typ: 'LSP', zu: t.zu, von: S.benutzer.name }, 'lautsprecher'));
  }
  toast([u.neu ? `${zahl(u.neu)} ins Verzeichnis übernommen` : '', k ? `${k} Marker gesetzt` : ''].filter(Boolean).join(', ') + '.');
  return true;
}
A.lpErkennen = async el => { if (await erkennen(el.dataset.plan)) UI.neuZeichnen(); };
