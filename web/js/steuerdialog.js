// BMA Servicebuch – Dialog „Steuergruppe“ (Entwurf 29.12.2026): gegliedert in Steuergruppe, Auslösung, Ausgang, Übertragung und weitere Angaben.
// Gemeinsam für Anlagentechnik (anlage.js › listenDialog) und Vorgang (ibnanlage.js › listeDialog). Felder, die nicht zur Art bzw. zum Ausgang passen, sind ausgeblendet und werden leer gespeichert.
import { esc, felder, lesen } from './kern.js';
import * as F from './fach.js';
import * as SA from './steuerarten.js';

/** Auswahl der Steuerungsarten in Gruppen, mit eigenen Arten (Einstellungen › Kataloge › Auswahllisten) */
export const artWahl = () => SA.artenListe(F.listen().steuerart);
const jaNein = ['Ja', 'Nein'];
const teile = o => [
  ['kopf', 'Steuergruppe', [['nr', 'Nr. an der Zentrale', 'text', { max: 60, optional: 'eine der drei Angaben nötig' }], ['gruppe', 'Bezeichnung', 'text', { platz: 'leer = Name der Art', optional: 'eine der drei Angaben nötig' }], ['art', 'Steuerungsart', 'auswahl', { werte: artWahl, optional: 'eine der drei Angaben nötig' }],
    ...(o.znr ? [['znr', 'Zentrale', 'text', { max: 10 }]] : []), ['anz', 'Anzahl Einheiten', 'zahl', { optional: 'leer: 1' }]]],
  ['ausl', 'Auslösung', [['durch', 'Auslösung durch', 'text', o.kf ? { hilfe: `Laut Steuermatrix: ${o.kf}` } : {}], ['fbf', 'Am Feuerwehr-Bedienfeld abschaltbar', 'wahl', { werte: jaNein }]]],
  ['aus', 'Ausgang', [['schalt', 'Schaltet', 'wahl', { werte: SA.SCHALT }], ['strom', 'Strom je Ausgang (mA)', 'zahl'], ['kontakt', 'Kontaktart', 'wahl', { werte: SA.KONTAKT }], ['ruhe', 'Ansteuerung', 'wahl', { werte: SA.PRINZIP }],
    ['anschluss', 'Anschluss', 'text', { platz: 'z. B. Ring 2 · Adresse 13' }], ['ueberw', 'Leitung überwacht', 'wahl', { werte: jaNein }], ['rueck', 'Rückmeldung an die Zentrale', 'wahl', { werte: jaNein }]]],
  ['ue', 'Übertragung', [['ue', 'Übertragungseinrichtung', 'wahl', { werte: (o.ue || []).map(u => [u.id, u.bez || u.typ || u.id]) }], ['ziel', 'Meldung geht an', 'auswahl', { werte: SA.ZIELE }]]],
  ['mehr', 'Weitere Angaben', [['firma', 'Zuständige Fachfirma', 'text'], ['bem', 'Bemerkungen', 'textlang'], ['orte', 'Ortstexte der Einheiten (eine Zeile je Einheit)', 'textlang', { zeilen: 3, breit: true }]]]];

/** Inhalt des Dialogs (eine alte „ÜE-Meldung“ steht gleich mit ihrer Übertragungsart da); o = { ue: [Übertragungseinrichtungen], kf: Kurzfassung der Steuermatrix, znr: Zentrale abfragen } */
export const steuerHtml = (w, o = {}) => `<div class="sd">${teile(o).map(([k, titel, FL]) => `<fieldset class="sd-teil" data-teil="${k}"><legend>${esc(titel)}</legend><div class="raster">${felder(FL, { ...w, art: SA.artVon(w), nr: SA.nrVon(w), gruppe: SA.nrVon(w) === String(w.gruppe ?? '').trim() ? '' : w.gruppe })}</div></fieldset>`).join('')}</div>`;
const versteckt = x => ({ ue: !SA.istUebertragung(x), strom: !SA.mitSpannung(x), fbf: !SA.fbfFrage(x) });
/** Felder passend zu Art und Ausgang zeigen */
export function steuerBinden(d) {
  const stellen = () => { const v = versteckt(lesen(d)); d.querySelector('[data-teil="ue"]').hidden = v.ue;
    for (const k of ['strom', 'fbf']) d.querySelector(`.sd [data-k="${k}"]`).closest('.feld').hidden = v[k]; };
  d.addEventListener('change', stellen); d.addEventListener('input', e => { if (e.target.matches?.('[data-k="art"], .sd-teil[data-teil="kopf"] input')) stellen(); }); stellen();
}
/** Dialog lesen und prüfen; alt: bisheriger Eintrag (Meldungen einer Übertragung folgen der Art) */
export function steuerLesen(d, alt = {}) {
  const x = lesen(d), v = versteckt(x), n = parseInt(x.anz, 10) || 1, z = String(x.orte || '').split(/\r?\n/).filter(t => t.trim()).length;
  if (n > 200) throw new Error('Höchstens 200 Einheiten je Steuergruppe.');
  if (z > n) throw new Error(`Es sind ${z} Ortstexte eingetragen, aber nur ${n} Einheit(en). Bitte die Anzahl anpassen.`);
  if (!String(x.gruppe || '').trim()) { if (!x.nr && !x.art) throw new Error('Bitte Nummer, Bezeichnung oder Steuerungsart eintragen.'); x.gruppe = SA.nameOhne(x); }
  if (v.strom) x.strom = ''; else if (x.strom && !/^\d{1,6}([.,]\d+)?$/.test(String(x.strom).trim())) throw new Error('Der Strom je Ausgang ist eine Zahl in mA, z. B. 250.');
  if (v.fbf) x.fbf = '';
  if (v.ue) { x.ue = ''; x.ziel = ''; if (alt.meldungen) x.meldungen = []; }
  else { const m = SA.MELDUNG[x.art], M = alt.meldungen || []; if (m && (M.length ? M.length === 1 && SA.artAusMeldung(M[0]) !== x.art : x.ue)) x.meldungen = [m]; }
  return x;
}
/** Vorbelegung einer Kopie: ohne Kennung, Nummer, Anschluss, Orte und ohne Bezug zum Import bzw. zur Übertragungseinrichtung */
export function steuerKopie({ id, tnk, nr, anschluss, orte, ue, meldungen, bestand, entwurf, geaendert, ergaenzt, ersetzt, entfernen, ...r }) { return { ...r, gruppe: `${r.gruppe || 'Steuergruppe'} (Kopie)` }; }
/** Vorbelegung der nächsten Steuergruppe („Speichern und nächste“, neue Zeile): Nummer zählt hoch, Art und Ausgang bleiben */
export const steuerFolge = ({ art, schalt, kontakt, ruhe, ueberw, znr, nr }) => ({ art, schalt, kontakt, ruhe, ueberw, ...(znr ? { znr } : {}), nr: SA.naechsteNr([nr]) });
/** Zentrale abfragen? Nur, wenn es mehrere gibt oder schon eine andere eingetragen ist */
export const znrFragen = (w, geraete, steuer) => !!(w?.znr && String(w.znr) !== '1') || (geraete || []).filter(g => g?.kat === 'zentrale' && g.unterart !== 'Baugruppe').length > 1 || new Set((steuer || []).map(s => String(s?.znr || '')).filter(Boolean)).size > 1;
