// BMA Servicebuch – Aufgaben eines Auftrags (1.9.0, Spec B4). Rein, ohne Imports.
// Datenart `aufgabe`: { auftrag, vorgang, anlage, titel, text, frist?, benoetigt?, material: [{ pos, menge }], termin?, erledigt, erledigtAm, erledigtVon }.
// Aufgaben erscheinen nur in ihrer Phase und im Reiter Gesamt – nicht im Kalender, nicht in Techniker-Listen.
const datumOk = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; };
const txt = (v, n) => String(v ?? '').trim().slice(0, n);
/** Aufgabe prüfen und bilden; pids = Positionen des Auftrags */
export function aufgabeBilden(x, pids = []) {
  if (!x?.auftrag) throw new Error('Auftrag fehlt.');
  const titel = txt(x.titel, 200); if (!titel) throw new Error('Bitte einen Titel eingeben.');
  const frist = txt(x.frist, 10); if (frist && !datumOk(frist)) throw new Error('Die Frist ist kein gültiges Datum.');
  const material = (x.material || []).filter(m => m && (m.pos || m.menge !== undefined)).map(m => {
    if (!pids.includes(m.pos)) throw new Error('Material: nur Positionen des Auftrags wählbar.');
    const menge = +String(m.menge ?? '').replace(',', '.'); if (!(menge > 0)) throw new Error('Material: Menge muss größer als 0 sein.');
    return { pos: m.pos, menge };
  });
  return { auftrag: x.auftrag, vorgang: x.vorgang || '', anlage: x.anlage || '', titel, text: txt(x.text, 2000), frist, benoetigt: txt(x.benoetigt, 500), material, termin: x.termin || '', erledigt: !!x.erledigt };
}
export const aufgabeStatus = (a, heute) => a.erledigt ? 'erledigt' : a.frist && a.frist < heute ? 'ueberfaellig' : 'offen';
/** Umstellung 1.9.0: To-do-Notizen eines Vorgangs mit Auftrag → Aufgaben (feste Kennung ag_<vorgang>_<notiz>); die Notizfelder werden null */
export function todosZuAufgaben(v) {
  const aufgaben = [], felder = {};
  if (!v?.auftrag) return { aufgaben, felder };
  for (const [k, n] of Object.entries(v)) {
    if (!k.startsWith('no_') || !n || n.art !== 'todo' || n.weg) continue;
    aufgaben.push({ id: `ag_${v.id}_${n.id}`.slice(0, 64), auftrag: v.auftrag, vorgang: v.id, anlage: v.anlage || '', titel: txt(n.text, 200) || 'Aufgabe', text: '', frist: '', benoetigt: '', material: [], termin: '',
      erledigt: !!n.erledigt, erledigtAm: n.erledigt ? String(n.erledigtTs || '').slice(0, 10) : '', erledigtVon: n.erledigt ? n.von || '' : '' });
    felder[k] = null;
  }
  return { aufgaben, felder };
}
