// BMA Servicebuch – Notizen der Inbetriebnahme (seit 1.7.0, Spec 1.6). Rein, ohne Imports.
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
