// BMA Servicebuch – Oberfläche des Vorgangs „Aufschaltung“ (29.12.2026): Wahl Feuerwehr / NSL, Angaben, Vorbelegung. Regeln in aufschaltung.js.
import { A, UI, $$, esc, felder, frage } from './kern.js';
import { hol, liste, speichere } from './speicher.js';
import { anleitungLink } from './wiki.js';
import * as F from './fach.js';
import * as AS from './aufschaltung.js';

/** Schalter „Aufschaltung zu“ – in der Checkliste und im Bericht */
export const zielWahl = (e, ed) => `<div class="schalterreihe as-ziel" role="group" aria-label="Aufschaltung zu"><span class="pw-name">Aufschaltung zu:</span>${Object.entries(AS.ZIELE).map(([k, t]) =>
  `<button type="button" class="b schalter${e.asZiel === k ? ' an' : ''}" data-a="asZiel" data-id="${esc(e.id)}" data-ziel="${k}" aria-pressed="${e.asZiel === k}" ${ed ? '' : 'disabled'}>${esc(t)}</button>`).join('')}</div>`;
/** Checkliste, solange das Ziel fehlt */
export const ohneZiel = (e, ed) => `<div class="karte" id="ph-checkliste"><h3>Checkliste Aufschaltung</h3>${anleitungLink('bedienung-aufschaltung')}${zielWahl(e, ed)}<p class="mut">Zuerst das Ziel wählen: Zur Feuerwehr gilt die ganze Checkliste „Abnahme &amp; Aufschaltung“ mit der örtlichen TAB, zur NSL eine kurze Liste.</p></div>`;
/** Angaben im Bericht */
export const angaben = (e, ed) => `<h2>Aufschaltung</h2><div class="karte" id="es-aufschaltung">${zielWahl(e, ed)}${e.asZiel in AS.ZIELE ? `<div class="raster">${felder([...AS.FELDER[e.asZiel], ...AS.FELDER_TERMIN], e, 'es-')}</div><p class="mut klein">Die Punkte stehen im Abschnitt „Checkliste“.</p>` : ''}</div>`;
/** Vorbelegte Felder eines neuen Vorgangs; ziel = Wahl im Dialog. Zur Feuerwehr kommen die Haken der Inbetriebnahme desselben Auftrags mit. */
export function neuFelder(aid, auftrag, ziel = '') {
  const f = AS.vorgabe(liste('einsatz', e => e.anlage === aid), hol(aid)); if (ziel) f.asZiel = ziel;
  return { ...f, ...(f.asZiel === 'feuerwehr' ? AS.hakenAus(F.ibnMitCheckliste(auftrag, aid)) : {}) };
}
A.asZiel = async el => {
  const e = hol(el.dataset.id), z = el.dataset.ziel; if (!e || e.asZiel === z || !(z in AS.ZIELE)) return;
  if (e.asZiel && AS.hatHaken(e) && !await frage('Ziel wechseln', 'In dieser Checkliste sind schon Punkte bearbeitet. Für das andere Ziel gilt eine andere Liste; die bisherigen Haken bleiben bis zum Abschließen gespeichert. Wechseln?', 'Wechseln')) return;
  speichere('einsatz', e.id, { asZiel: z, ...(z === 'feuerwehr' && !AS.hatHaken(e) ? AS.hakenAus(F.ibnMitCheckliste(e.auftrag, e.anlage)) : {}) }); UI.neuZeichnen();
};
/** Zeile „Aufschaltung zu“ im Dialog „Neuer Einsatz“ – sichtbar nur bei der Art „Aufschaltung“ */
export const dialogZeile = (aid, art) => { const z = AS.vorgabe(liste('einsatz', e => e.anlage === aid), hol(aid)).asZiel || '';
  return `<label class="feld breit" id="es-zielzeile" ${art === 'aufschaltung' ? '' : 'hidden'}><span>Aufschaltung zu *</span><select id="es-ziel"><option value="">– bitte wählen –</option>${Object.entries(AS.ZIELE).map(([k, t]) => `<option value="${k}" ${k === z ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`; };
export const dialogZeigen = (d, art) => $$('#es-zielzeile', d).forEach(x => { x.hidden = art !== 'aufschaltung'; });
