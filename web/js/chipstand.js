// Zustand des Abgleich-Punkts (Kopfzeile): reine Logik ohne Imports.
// k = Farbe (blau läuft · grau ohne Server · rot Fehler/Server nicht erreichbar · gelb Daten ausstehend · grün abgeglichen),
// t = langer Text, z = Kurzzeichen am Handy (höchstens drei Zeichen).
export function chipZustand({ laeuft, online, fehler, offen = 0, warte = 0, nurLokal } = {}) {
  const n = (offen || 0) + (warte || 0), zahl = n > 99 ? '99+' : String(n);
  const s = n ? ' · ' + n + ' ausstehend' : '';
  if (laeuft) return { k: 'blau', t: 'Abgleich läuft …', z: '↻' };
  if (nurLokal) return { k: 'grau', t: 'Ohne Server', z: '⦸' };
  if (online === false) return { k: 'rot', t: 'Server nicht erreichbar' + s, z: '⚠' };
  if (fehler) return { k: 'rot', t: 'Fehler beim Abgleich' + s, z: '⚠' };
  if (n) return { k: 'gelb', t: `${n} ausstehend`, z: zahl };
  return { k: 'gruen', t: 'Abgeglichen', z: '✓' };
}
