// BMA Servicebuch – Verlauf der Importe (30.12.2026): je Import ein Feld imp_<Zeit> an Anlage bzw. Vorgang, dazu der Stand davor (importstand.js) zum Zurückholen.
import { A, UI, $, esc, de, frage, jetztIso, mehrzahl, toast } from './kern.js';
import { S, hol, speichere } from './speicher.js';
import * as F from './fach.js';
import { standDavor, zurueckholen } from './importstand.js';

const MIT_STAND = 3;   // so viele Importe lassen sich zurückholen, ältere behalten nur den Eintrag
const liste = r => Object.entries(r || {}).filter(([k, v]) => k.startsWith('imp_') && v).sort((x, y) => String(y[1].zeit).localeCompare(String(x[1].zeit)));
/** Vor dem Import aufrufen; ende({ dateien, was }) schreibt den Eintrag mit dem Stand davor (nichts geändert: kein Eintrag) */
export function beginne(id) {
  const vorher = structuredClone(hol(id) || {});
  return { ende({ art, dateien = [], was = '' }) {
    const stand = standDavor(vorher, hol(id)); if (!stand) return;
    const f = { [`imp_${Date.now().toString(36)}`]: { zeit: jetztIso(), von: S.benutzer?.name || '', dateien, was: [was], stand } };
    liste(hol(id)).filter(([, v]) => v.stand).slice(MIT_STAND - 1).forEach(([k, v]) => { const { stand: _, ...rest } = v; f[k] = rest; });
    speichere(art, id, f);
  } };
}
/** Liste „Bisherige Importe“ zu Anlage a und (im Vorgang) Prüfung p */
export function verlaufHtml(a, p, darf) {
  const V = [...liste(p).map(x => [...x, 'pruefung', p.id]), ...liste(a).map(x => [...x, 'anlage', a.id])].slice(0, 10);
  if (!V.length) return '';
  return `<details class="klein" id="iz-verlauf"><summary>Bisherige Importe (${V.length})</summary><ul class="knopfspalte">${V.map(([k, v, art, id]) => `<li><span>${esc(de(v.zeit))}${v.von ? ` · ${esc(v.von)}` : ''}${(v.dateien || []).length ? ` · ${esc(v.dateien.join(', '))}` : ''}<br><small class="mut">${esc((v.was || []).join(', '))}${v.zurueck ? ` · zurückgeholt ${esc(de(v.zurueck))}` : ''}</small></span>
    ${v.stand && darf && (art === 'pruefung' || !p) ? `<button class="b mini" data-a="impZurueck" data-art="${art}" data-id="${esc(id)}" data-k="${esc(k)}">Stand davor zurückholen</button>` : ''}</li>`).join('')}</ul></details>`;
}
A.impZurueck = async el => {
  const { art, id, k } = el.dataset, v = hol(id)?.[k]; if (!v?.stand || !F.darf(1)) return;
  const n = zurueckholen(v.stand, hol(id));
  if (!n.zurueck) { toast('Alles, was dieser Import geändert hat, wurde danach weiter bearbeitet. Es gibt nichts zurückzuholen.', 'fehler'); return; }
  if (!await frage('Stand vor dem Import zurückholen', [['anders', 'Wird zurückgeholt', mehrzahl(n.zurueck, 'Eintrag', 'Einträge'), `Stand vor ${de(v.zeit)}`], n.behalten && ['bleibt', 'Bleibt', mehrzahl(n.behalten, 'Eintrag', 'Einträge'), 'nach dem Import geändert']], 'Zurückholen')) return;
  const r = zurueckholen(v.stand, hol(id)), { stand, ...rest } = v;
  speichere(art, id, { ...r.felder, [k]: { ...rest, zurueck: jetztIso() } });
  toast(`Stand davor zurückgeholt: ${mehrzahl(r.zurueck, 'Eintrag', 'Einträge')}.`); UI.neuZeichnen(); setTimeout(() => $('#iz-verlauf')?.setAttribute('open', ''));
};
