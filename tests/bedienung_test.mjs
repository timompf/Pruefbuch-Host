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

// Befunde Teil E (18.12.2026), E4: Rollposition je Verlaufseintrag – neue Seite oben, zurück/vor an der alten Stelle
const R = B.rollMerker();
const e1 = R.wechsel('', 1000); R.merke(900);
const e2 = R.wechsel('', 1000); R.merke(250);
t(e1.neu && e1.y === 0 && e2.neu && e2.y === 0 && e1.kennung && e2.kennung && e1.kennung !== e2.kennung, 'neue Einträge beginnen oben und bekommen verschiedene Kennungen', [e1, e2]);
t(R.wechsel(e1.kennung).y === 900 && R.wechsel(e1.kennung).neu === false, 'zurück: gemerkte Position', R.wechsel(e1.kennung));
t(R.wechsel(e2.kennung).y === 250, 'vor: gemerkte Position');
R.merke(40); t(R.wechsel(e1.kennung).y === 900 && R.wechsel(e2.kennung).y === 40, 'gemerkt wird für den gerade gezeigten Eintrag');
t(R.wechsel('fremd-7').y === 0 && R.wechsel('fremd-7').neu === false, 'unbekannte Kennung (nach dem Neuladen): oben, Kennung bleibt');
const R2 = B.rollMerker(); R2.merke(77); t(R2.wechsel('', 5).y === 0, 'merken ohne Eintrag stört nicht');
// Vorgabe 19.12.2026: Ein Klick auf einen Block öffnet den Eintrag selbst (seine Seite), nicht den Bearbeiten-Dialog; ohne eigene Seite bleibt es der Dialog
t(B.zeilenSeite('auftragBearb', 'au1') === '#/auftrag/au1' && B.zeilenSeite('kundeBearb', 'k1') === '#/kunde/k1' && B.zeilenSeite('objektBearb', 'o1') === '#/objekt/o1' && B.zeilenSeite('anlageBearb', 'a1') === '#/anlage/a1', 'Auftrag, Kunde, Objekt, Anlage haben eine eigene Seite');
t(B.zeilenSeite('netzBearb', 'n1') === '' && B.zeilenSeite('kontaktBearb', 'x') === '' && B.zeilenSeite('auftragBearb', '') === '' && B.zeilenSeite('', 'a') === '' && B.zeilenSeite() === '', 'ohne eigene Seite oder ohne Kennung: kein Ziel (der Dialog bleibt)');
// 30.12.2026: Neuzeichnen nach dem Abgleich wartet, solange der Benutzer wischt oder die Seite ausrollt
const W = B.ruheMerker(500, 15000);
t(W.warten(1000) === 0 && W.hand() === 0, 'ruheMerker: ohne Bewegung sofort zeichnen');
W.finger(1, 1000); t(W.warten(1100) > 0 && W.warten(9000) > 0 && W.hand() === 1, 'Finger auf dem Bildschirm: warten, auch wenn er still liegt');
W.finger(0, 9000); t(W.warten(9100) === 400 && W.warten(9500) === 0, 'losgelassen: noch 500 ms warten', [W.warten(9100), W.warten(9500)]);
W.bewegt(9600); W.bewegt(9900); t(W.warten(10000) === 400 && W.warten(10400) === 0 && W.hand() === 1, 'Seite rollt aus: 500 ms nach der letzten Bewegung; zählt nicht als Eingriff');
W.finger(1, 20000); t(W.warten(34000) > 0 && W.warten(35001) === 0, 'Loslassen nie gemeldet (Element verschwunden): nach 15 s wird trotzdem gezeichnet');
W.eingriff(); t(W.hand() === 3, 'Taste, Klick, Mausrad zählen als Eingriff', W.hand());
console.log(`Bedienung: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
