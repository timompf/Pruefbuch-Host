// BMA Servicebuch – Statistik: Zeitraum, Gruppen und Sortierung (29.12.2026). Rein, ohne Imports.

/** Wonach sich die Auswertung gruppieren lässt */
export const NACH = [['tech', 'Techniker'], ['kunde', 'Kunde'], ['ort', 'Ort'], ['typ', 'Anlagentyp']];
/** Sortierbare Spalten der Auswertung; „name“ heißt in der Oberfläche wie die Gruppe */
export const SPALTEN = [['name', 'Name'], ['anlagen', 'Anlagen'], ['melder', 'Melder'], ['quote', 'Wartungen erledigt'], ['offen', 'Noch offen'], ['ueber', 'Überfällig'], ['mg', 'Offene Mängel'], ['au', 'Offene Aufträge']];

/** Datum im Jahr j und, wenn q gesetzt ist, im Quartal q */
export const imZeitraum = (datum, j, q) => { const d = String(datum || ''); return d.slice(0, 4) === String(j) && (!q || Math.ceil(+d.slice(5, 7) / 3) === +q); };
/** [erledigt, Soll] aus den vier Quartalsständen, wahlweise nur ein Quartal */
export function wartungen(qs, q) {
  const l = (q ? [qs[q - 1]] : qs).filter(x => x.s !== '-');
  return [l.filter(x => x.s === 'ok').length, l.length];
}
/** Zeilen (je Anlage) zu Gruppen zusammenfassen. zeile.schluessel[nach] = [Wert, Anzeigename]; Aufträge zählen je Gruppe einmal */
export function gruppiere(zeilen, nach) {
  const m = new Map();
  for (const z of zeilen) {
    const [wert, name] = z.schluessel[nach];
    if (!m.has(wert)) m.set(wert, { wert, name, anlagen: 0, melder: 0, ist: 0, soll: 0, ueber: 0, mg: 0, auf: new Set() });
    const g = m.get(wert); g.anlagen++; for (const k of ['melder', 'ist', 'soll', 'ueber', 'mg']) g[k] += z[k];
    for (const id of z.auftraege) g.auf.add(id);
  }
  return [...m.values()].map(({ auf, ...g }) => ({ ...g, offen: g.soll - g.ist, au: auf.size }));
}
/** Sortierte Kopie; Gruppen ohne Wert (z. B. ohne Techniker) stehen nach Name immer am Ende, ohne Soll bei der Quote ebenso */
export function sortiere(gruppen, spalte, ab) {
  const name = (x, y) => (x.wert === '') - (y.wert === '') || String(x.name).localeCompare(String(y.name), 'de', { numeric: true, sensitivity: 'base' }), r = ab ? -1 : 1;
  const wert = g => spalte === 'quote' ? g.ist / g.soll : g[spalte];
  return [...gruppen].sort((x, y) => spalte === 'name' ? (x.wert === '') - (y.wert === '') || r * name(x, y)
    : (spalte === 'quote' && (!x.soll) - (!y.soll)) || (spalte === 'quote' && !x.soll ? 0 : r * (wert(x) - wert(y))) || name(x, y));
}
