// Kurze, pauschale Hinweise (Vorgabe 19.12.2026, Teil F). Aufruf: node tests/kurzhinweis_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const H = await import(pathToFileURL(BASIS + '/web/js/kurzhinweis.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
t(H.offeneMelderText(33, 40) === 'Noch zu prüfende Melder vorhanden: 33 von 40.' && H.offeneMelderText(2) === 'Noch zu prüfende Melder vorhanden: 2.' && H.offeneMelderText(0, 40) === '', 'pauschaler Satz fürs Protokoll – ohne einzelne Melder', H.offeneMelderText(33, 40));
const Z = H.vorAbschluss({ offeneMelder: 33, melderGesamt: 40, neupruefung: 1, todos: 2, punkte: 68, abschnitte: 8, checkOffen: 36, checkGesamt: 36, zentrale: 'Bestandteile und Akku der Zentrale sind nicht eingetragen' });
t(Z.map(z => z.id).join() === 'offen,neupruefung,punkte,checkliste,zentralteile,todos', 'Reihenfolge der Zeilen: erst was den Abschluss berührt', Z.map(z => z.id));
t(Z[0].text === '33 von 40 Meldern sind noch zu prüfen – Abschluss nur mit Bemerkung' && Z[0].ziel === 'pruefung', 'offene Melder: Anzahl statt Aufzählung', Z[0]);
t(Z[1].text === '1 versetzter Melder: Neuprüfung empfohlen (kein Zwang)' && H.vorAbschluss({ neupruefung: 3 })[0].text === '3 versetzte Melder: Neuprüfung empfohlen (kein Zwang)', 'Neuprüfung: Einzahl und Mehrzahl', Z[1]);
t(Z[2].text === '68 Prüfpunkte in 8 Abschnitten sind unbeantwortet' && H.vorAbschluss({ punkte: 1, abschnitte: 1 })[0].text === '1 Prüfpunkt in 1 Abschnitt ist unbeantwortet' && Z[2].ziel === 'pruefpunkte', 'unbeantwortete Punkte', Z[2]);
t(Z[3].text === 'Checkliste „Abnahme & Aufschaltung“: 36 von 36 Punkten offen' && Z[3].ziel === 'checkliste', 'Checkliste', Z[3]);
t(Z[4].text === 'Bestandteile und Akku der Zentrale sind nicht eingetragen' && Z[4].ziel === 'anlage' && Z[5].text === '2 offene To-dos' && Z[5].ziel === 'notizen' && H.vorAbschluss({ todos: 1 })[0].text === '1 offenes To-do', 'Zentrale und To-dos', Z.slice(4));
t(H.vorAbschluss({}).length === 0 && H.vorAbschluss().length === 0, 'nichts offen: keine Zeilen');
t(Z.every(z => z.text.length <= 80 && z.zielText), 'jede Zeile ist kurz und hat einen Verweis', Z.map(z => z.text.length));
console.log(`Kurzhinweis: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
