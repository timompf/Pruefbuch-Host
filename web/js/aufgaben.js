// BMA Servicebuch – Aufgaben eines Auftrags (1.9.0, Spec B4). Rein, ohne Imports.
// Datenart `aufgabe`: { auftrag, vorgang, anlage, titel, text, frist?, benoetigt?, material: [{ pos, menge }], termin?, erledigt, erledigtAm, erledigtVon }.
// Aufgaben erscheinen nur in ihrer Phase und im Reiter Gesamt – nicht im Kalender, nicht in Techniker-Listen.
const datumOk = s => { const m = typeof s === 'string' && /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; };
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
export const aufgabeStatus = (a, heute) => a.erledigt ? 'erledigt' : datumOk(a.frist) && a.frist < heute ? 'ueberfaellig' : 'offen';
const tagNr = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const tageBis = (frist, heute) => tagNr(frist) - tagNr(heute);
/** Abstand der Frist zu heute als Text; ab 15 Tagen und ohne Frist leer */
export function fristAbstand(frist, heute) {
  if (!datumOk(frist)) return ''; const n = tageBis(frist, heute);
  return n < 0 ? `seit ${-n} ${n === -1 ? 'Tag' : 'Tagen'} überfällig` : n === 0 ? 'heute' : n === 1 ? 'morgen' : n <= 14 ? `in ${n} Tagen` : '';
}
/** Frist für die kompakte Zeile: „22.12., seit 8 Tagen“, „heute“, „04.01., in 5 Tagen“; weit weg mit Jahr und ohne Abstand */
export function fristKurz(frist, heute) {
  if (!datumOk(frist)) return String(frist || ''); const n = tageBis(frist, heute), abstand = fristAbstand(frist, heute).replace(' überfällig', '');
  if (n === 0 || n === 1) return abstand;
  return `${frist.slice(8)}.${frist.slice(5, 7)}.${!abstand || n < -180 ? frist.slice(0, 4) : ''}${abstand && ', ' + abstand}`;
}
const GRUPPEN = [['ueberfaellig', 'Überfällig'], ['bald', 'Nächste 7 Tage'], ['spaeter', 'Später'], ['ohne', 'Ohne Frist'], ['erledigt', 'Erledigt']];
const gruppeVon = (a, heute) => { const st = aufgabeStatus(a, heute); return st !== 'offen' ? st : !datumOk(a.frist) ? 'ohne' : tageBis(a.frist, heute) <= 7 ? 'bald' : 'spaeter'; };
/** Aufgaben nach Fälligkeit gliedern (30.12.2026) → [{ key, name, aufgaben }] ohne leere Gruppen; je Gruppe nach Frist und Titel, zuletzt Erledigtes zuerst */
export function gruppieren(L, heute) {
  const s = v => String(v || ''), titel = (x, y) => s(x.titel).localeCompare(s(y.titel), 'de'), frist = (x, y) => s(x.frist).localeCompare(s(y.frist)) || titel(x, y), zuletzt = (x, y) => s(y.erledigtAm).localeCompare(s(x.erledigtAm)) || titel(x, y);
  return GRUPPEN.map(([key, name]) => ({ key, name, aufgaben: L.filter(a => gruppeVon(a, heute) === key).sort(key === 'erledigt' ? zuletzt : frist) })).filter(g => g.aufgaben.length);
}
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
