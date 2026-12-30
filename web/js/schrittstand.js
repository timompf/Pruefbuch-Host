// BMA Servicebuch – Stand eines Schritts (Einsatz oder Prüfung) in Listen: dieselben Wörter und Farben wie im Auftrag (30.12.2026).
// Regel „Ein Stand, ein Wort, eine Farbe“ (docs/VORGABEN.md); Namen und Farben kommen aus kette.js.
import { esc } from './kern.js';
import { hol } from './speicher.js';
import * as K from './kette.js';
import * as AF from './abschlussanfrage.js';

/** Phase mit dem, was die Kette für ihren Stand braucht: aktiv (Zeit vor Ort oder Bericht erfasst), pausiert, ende; VO = Zeiten vor Ort des Auftrags */
export const zeitenVorOrt = au => Object.keys(au || {}).filter(k => k.startsWith('vo_') && au[k] && !au[k].weg).map(k => au[k]);
export function mitStand(p, VO) {
  const v = hol(p.id) || {}, E = VO.filter(e => e.vorgang === p.id), offen = E.some(e => !e.bis);
  return { ...p, anfrage: AF.offen(v), aktiv: E.length > 0 || !!String(v.arbeiten || '').trim(), pausiert: !offen && (E.length > 0 || !!v.pausiert) && p.status !== 'abgeschlossen', ende: v.ende || v.abgeschlossen || '' };
}
/** Stand eines Vorgangs, auch ohne Auftrag (dann stehen die Zeiten am Vorgang selbst) */
export function standVon(v) {
  if (v.status === 'abgebrochen') return 'abgebrochen';
  const au = v.auftrag && hol(v.auftrag), VO = au ? zeitenVorOrt(au) : zeitenVorOrt(v).map(x => ({ ...x, vorgang: v.id }));
  return K.phasenStand(mitStand(v, VO));
}
export const standMarke = v => { const s = standVon(v); return `<span class="marke ${K.STAND_FARBE[s] || 'grau'}" data-stand="${s}">${esc(K.STAND_NAMEN[s] || s)}</span>`; };
