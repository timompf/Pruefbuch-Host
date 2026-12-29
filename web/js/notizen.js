// BMA Servicebuch – Notizen und Bemerkungen der Vorgänge (seit 1.7.0, Spec 1.6; in allen Schritten seit 29.12.2026). Rein, ohne Imports.
// Drei Arten: frei (Freitext), todo (abhaken; offene erscheinen beim Abschluss als Erinnerung), protokoll (Vermerke, die in die
// Bemerkungen des Protokolls übernommen werden). Jede Notiz ist ein eigenes Feld no_<id>, damit zwei Geräte sich nicht überschreiben.
export const ARTEN = { frei: 'Freitext', todo: 'To-do', protokoll: 'Fürs Protokoll' };
export function notizFelder(art, text, ts, id) {
  if (!ARTEN[art]) throw new Error('Unbekannte Notizart: ' + art);
  const sid = String(id).replace(/[^A-Za-z0-9_]/g, '').slice(0, 37);
  return { ['no_' + sid]: { id: sid, art, text: String(text || '').trim(), ts, ...(art === 'todo' ? { erledigt: false } : {}) } };
}
export const notizenAusPruefung = p => Object.entries(p || {}).filter(([k, v]) => k.startsWith('no_') && v && !v.weg).map(([, v]) => v).sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
export const offeneTodos = n => (n || []).filter(x => x.art === 'todo' && !x.erledigt);
export const protokollText = n => (n || []).filter(x => x.art === 'protokoll' && String(x.text || '').trim()).map(x => String(x.text).trim()).join('\n');

// ---------------------------------------------------------------- 29.12.2026: Bemerkungen (gemeinsam) und Notizen „nur für mich“
export const TEXT_MAX = 2000;
/** Haken „ins Protokoll“ einer Bemerkung setzen bzw. entfernen (To-dos bleiben, wie sie sind) */
export const mitProtokoll = (n, an) => n.art === 'todo' ? n : { ...n, art: an ? 'protokoll' : 'frei' };
/** Text ändern: Verfasser und Zeitpunkt bleiben, die Änderung wird vermerkt */
export const mitText = (n, text, ts, von) => ({ ...n, text: String(text || '').trim().slice(0, TEXT_MAX), bearb: ts, ...(von && von !== n.von ? { bearbVon: von } : {}) });
/** Hat dieser Vorgang ein Protokoll, in das Bemerkungen gehen? (Auftrag und Anlagenänderung haben keins) */
export const hatProtokoll = (quelle, v) => quelle === 'einsatz' || (quelle === 'pruefung' && String(v?.art || '').toLowerCase() !== 'anlagenänderung');
/** Felder einer Notiz „nur für mich“ (Datensatzart eigennotiz) */
export function eigenFelder({ konto, bezug, bezugArt, anlage = '', text, ab = '', ts }) {
  return { konto, bezug, bezugArt, anlage: anlage || '', text: String(text || '').trim().slice(0, TEXT_MAX), ab, ts };
}
/** Notizen „nur für mich“ eines Kontos zu den genannten Vorgängen, älteste zuerst */
export const eigeneVon = (L, konto, bezuege) => (L || []).filter(n => !!konto && n.konto === konto && bezuege.includes(n.bezug) && String(n.text || '').trim()).sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
