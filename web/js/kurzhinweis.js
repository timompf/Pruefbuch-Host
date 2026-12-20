// BMA Servicebuch – kurze, pauschale Hinweise (Vorgabe 19.12.2026, Teil F): eine Zeile mit Anzahl und Verweis statt einer Aufzählung. Rein, ohne Imports.
const mz = (n, ein, mehr) => `${n} ${n === 1 ? ein : mehr}`;
/** Pauschaler Satz fürs Protokoll: nennt keine einzelnen Melder */
export const offeneMelderText = (n, gesamt = 0) => n > 0 ? `Noch zu prüfende Melder vorhanden: ${gesamt ? `${n} von ${gesamt}` : n}.` : '';
/** Zeilen des Kastens „Vor dem Abschließen“ einer Inbetriebnahme: [{ id, text, ziel, zielText }] – nur, was offen ist.
 *  ziel = Reiter des Vorgangs (pruefung, pruefpunkte, checkliste, anlage, notizen); zentrale = fertiger Satz oder '' */
export function vorAbschluss({ offeneMelder = 0, melderGesamt = 0, neupruefung = 0, todos = 0, punkte = 0, abschnitte = 0, checkOffen = 0, checkGesamt = 0, zentrale = '' } = {}) {
  const Z = [];
  if (offeneMelder > 0) Z.push({ id: 'offen', text: `${melderGesamt ? `${offeneMelder} von ${melderGesamt} Meldern` : mz(offeneMelder, 'Melder', 'Melder')} ${offeneMelder === 1 && !melderGesamt ? 'ist' : 'sind'} noch zu prüfen – Abschluss nur mit Bemerkung`, ziel: 'pruefung', zielText: 'anzeigen' });
  if (neupruefung > 0) Z.push({ id: 'neupruefung', text: `${mz(neupruefung, 'versetzter Melder', 'versetzte Melder')}: Neuprüfung empfohlen (kein Zwang)`, ziel: 'pruefung', zielText: 'anzeigen' });
  if (punkte > 0) Z.push({ id: 'punkte', text: `${mz(punkte, 'Prüfpunkt', 'Prüfpunkte')} in ${mz(abschnitte, 'Abschnitt', 'Abschnitten')} ${punkte === 1 ? 'ist' : 'sind'} unbeantwortet`, ziel: 'pruefpunkte', zielText: 'anzeigen' });
  if (checkOffen > 0) Z.push({ id: 'checkliste', text: `Checkliste „Abnahme & Aufschaltung“: ${checkOffen} von ${checkGesamt} Punkten offen`, ziel: 'checkliste', zielText: 'öffnen' });
  if (zentrale) Z.push({ id: 'zentralteile', text: zentrale, ziel: 'anlage', zielText: 'zur Anlage' });
  if (todos > 0) Z.push({ id: 'todos', text: mz(todos, 'offenes To-do', 'offene To-dos'), ziel: 'notizen', zielText: 'anzeigen' });
  return Z;
}
