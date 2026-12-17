// Bedienung (Lastenheft 16.12.2026, Schritt 1): Schlüssel für „kein Springen“, Gefahr-Dialoge, Zeilenklick. Aufruf: node tests/bedienung_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const B = await import(pathToFileURL(BASIS + '/web/js/bedienung.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };

// Task 1.1: zustandSchluessel – Reihenfolge id → data-roll/data-auf → data-a + sortierte data-* → klasse#index → summary
t(B.zustandSchluessel({ id: 'x' }) === 'id:x', 'id gewinnt', B.zustandSchluessel({ id: 'x' }));
t(B.zustandSchluessel({ a: 'netzBearb', data: { i: '3', feld: 'n' } }) === 'a:netzBearb|feld=n|i=3', 'data-a mit sortierten data-*', B.zustandSchluessel({ a: 'netzBearb', data: { i: '3', feld: 'n' } }));
t(B.zustandSchluessel({ klasse: 'tabelle-rahmen', index: 2 }) === 'k:tabelle-rahmen#2', 'Klasse und Index', B.zustandSchluessel({ klasse: 'tabelle-rahmen', index: 2 }));
t(B.zustandSchluessel({ summary: '  Ringe  ' }) === 's:Ringe', 'Text der summary, getrimmt');
t(B.zustandSchluessel({ id: 'x', roll: 'r', a: 'y' }) === 'id:x' && B.zustandSchluessel({ roll: 'r', a: 'y', klasse: 'k', index: 0 }) === 'roll:r' && B.zustandSchluessel({ auf: 'ringe-1', summary: 'Ringe' }) === 'auf:ringe-1', 'Vorrang: id vor data-roll/data-auf vor data-a');
t(B.zustandSchluessel({}) === '' && B.zustandSchluessel({ summary: '   ' }) === '', 'ohne Merkmal: leerer Schlüssel');
t(B.zustandSchluessel({ a: 'x', data: { a: 'x', k: '1' } }) === 'a:x|k=1', 'data-a steht nicht doppelt in den data-*');

// Task 1.2: Gefahr-Dialoge (Enter löscht nie)
t(B.gefahrErkannt('Löschen') && B.gefahrErkannt(' entfernen ') && B.gefahrErkannt('Speichern', 'b gefahr') && B.gefahrErkannt('Verwerfen') && B.gefahrErkannt('Zurücksetzen') && B.gefahrErkannt('Abbrechen (Vorgang)'), 'gefahrErkannt: Löschen, Entfernen, Verwerfen, Zurücksetzen, Abbrechen, Klasse gefahr');
t(!B.gefahrErkannt('Speichern') && !B.gefahrErkannt('Übernehmen') && !B.gefahrErkannt('') && !B.gefahrErkannt(undefined) && !B.gefahrErkannt('Ja', 'b primaer'), 'gefahrErkannt: Speichern, Übernehmen, leer → keine Gefahr');
t(B.gefahrErkannt('Alle löschen') === false && B.gefahrErkannt('IBN verwerfen') === false, 'gefahrErkannt prüft den Anfang (Wörter mitten im Text zählen nicht; solche Aufrufer setzen gefahr ausdrücklich)');
// Task 1.3: Zeilenklick
t(B.zeilenKlickErlaubt(['TD', 'TR'], false) === true, 'Klick in eine Zelle öffnet die Zeile');
t(B.zeilenKlickErlaubt(['INPUT', 'LABEL', 'TD', 'TR'], false) === false && B.zeilenKlickErlaubt(['SPAN', 'TD', 'TR'], true) === false, 'Klick auf Haken oder Element mit data-a öffnet nicht');
t(['BUTTON', 'A', 'SELECT', 'TEXTAREA', 'SUMMARY'].every(x => !B.zeilenKlickErlaubt([x, 'TD', 'TR'], false)), 'Knopf, Link, Auswahl, Textfeld, summary öffnen nicht');

console.log(`Bedienung: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
