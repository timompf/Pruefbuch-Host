// Melderalter-Übersicht (Auftrag 20.12.2026): Melder nach Herstellungsjahr, Austausch fällig / im nächsten Jahr fällig, Kurzfassung.
// Aufruf: node tests/melderalter_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MA = await import(pathToFileURL(BASIS + '/web/js/melderalter.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };

const H = '2026-12-20';
const L = [
  { mg: 1, jahr: 2014, tausch: '2022-12-31' }, { mg: 1, jahr: 2014, tausch: '2022-12-31' }, { mg: 2, jahr: 2014, tausch: '2022-12-31' },
  { mg: 3, jahr: 2018, tausch: '2026-12-31' }, { mg: 4, jahr: 2018, tausch: '2027-06-01' },
  { mg: 5, jahr: 2021, tausch: '2029-03-01' },
  { mg: 6, jahr: null, tausch: '' }, { mg: 7, jahr: null, tausch: '' },
];
const U = MA.alterUebersicht(L, H);
t(U.zeilen.map(z => z.jahr).join() === '2014,2018,2021', 'Zeilen nach Herstellungsjahr, älteste zuerst', U.zeilen.map(z => z.jahr));
const z14 = U.zeilen[0];
t(z14.n === 3 && z14.alter === 12 && z14.faellig === 3 && z14.bald === 0 && z14.tausch === '2022-12-31', 'Jahr 2014: 3 Melder, 12 Jahre, alle fällig', z14);
t(z14.gruppen.join() === '1,2', 'Gruppen je Jahr ohne Doppelte, sortiert', z14.gruppen);
const z18 = U.zeilen[1];
t(z18.faellig === 0 && z18.bald === 2 && z18.tausch === '2026-12-31', 'Jahr 2018: beide im nächsten Jahr fällig (bis heute + 1 Jahr)', z18);
t(U.zeilen[2].faellig === 0 && U.zeilen[2].bald === 0, 'Jahr 2021: nicht fällig', U.zeilen[2]);
t(U.ohne.n === 2 && U.ohne.gruppen.join() === '6,7', 'Melder ohne Angabe', U.ohne);
t(U.n === 8 && U.mitAlter === 6 && U.faellig === 3 && U.bald === 2 && U.aeltestes === 2014 && U.juengstes === 2021, 'Summen', U);
t(U.schnitt === 10, 'Durchschnittsalter gerundet ((12·3 + 8·2 + 5) / 6 = 9,5 → 10)', U.schnitt);

const leer = MA.alterUebersicht([], H);
t(leer.n === 0 && !leer.zeilen.length && leer.schnitt === null && leer.aeltestes === null, 'leere Liste', leer);
const nurOhne = MA.alterUebersicht([{ mg: 1, jahr: null, tausch: '' }], H);
t(nurOhne.mitAlter === 0 && nurOhne.ohne.n === 1 && nurOhne.schnitt === null, 'nur Melder ohne Angabe', nurOhne);
t(MA.alterUebersicht([{ mg: 1, jahr: 2020, tausch: '2026-12-20' }], H).faellig === 1, 'Austausch genau heute zählt als fällig');
t(MA.alterUebersicht([{ mg: 1, jahr: 2020, tausch: '2027-12-21' }], H).bald === 0 && MA.alterUebersicht([{ mg: 1, jahr: 2020, tausch: '2027-12-20' }], H).bald === 1, 'Grenze „im nächsten Jahr“: heute + 1 Jahr');

t(MA.gruppenKurz([1, 2, 3, 5, 7, 8]) === 'MG 1–3, 5, 7, 8', 'Gruppen kurz: Bereiche ab drei', MA.gruppenKurz([1, 2, 3, 5, 7, 8]));
t(MA.gruppenKurz(['10', '2', '3', '4']) === 'MG 2–4, 10', 'Gruppen kurz: Text und Zahlen, numerisch sortiert', MA.gruppenKurz(['10', '2', '3', '4']));
t(MA.gruppenKurz([]) === '', 'Gruppen kurz: leer');
t(MA.gruppenKurz(Array.from({ length: 30 }, (_, i) => i * 2 + 1), 4) === 'MG 1, 3, 5, 7 und 26 weitere', 'Gruppen kurz: begrenzt', MA.gruppenKurz(Array.from({ length: 30 }, (_, i) => i * 2 + 1), 4));

console.log(`Melderalter: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
