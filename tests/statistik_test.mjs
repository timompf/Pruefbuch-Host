// Statistik: gruppieren, sortieren, Zeitraum (web/js/statistik.js). Aufruf: node tests/statistik_test.mjs
import * as T from '../web/js/statistik.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const z = (tech, x = {}) => ({ schluessel: { tech: [tech, tech || 'ohne Techniker'] }, melder: 10, ist: 1, soll: 2, ueber: 0, mg: 0, auftraege: [], ...x });

const G = T.gruppiere([z('Berta', { auftraege: ['u1', 'u2'] }), z('Anton', { ueber: 1, mg: 3, auftraege: ['u1'] }), z('Berta', { auftraege: ['u1'], ist: 2 }), z('')], 'tech');
const von = n => G.find(g => g.wert === n);
t(G.length === 3, 'eine Gruppe je Techniker, dazu „ohne“', G);
t(von('Berta').anlagen === 2 && von('Berta').melder === 20 && von('Berta').ist === 3 && von('Berta').soll === 4 && von('Berta').offen === 1, 'Summen je Gruppe', von('Berta'));
t(von('Berta').au === 2, 'Auftrag über mehrere Anlagen zählt je Gruppe einmal', von('Berta').au);
t(von('Anton').ueber === 1 && von('Anton').mg === 3, 'überfällig und Mängel', von('Anton'));
t(von('').name === 'ohne Techniker', 'leerer Wert behält seinen Namen');

const namen = (s, ab) => T.sortiere(G, s, ab).map(g => g.name).join();
t(namen('name', false) === 'Anton,Berta,ohne Techniker', 'nach Name', namen('name', false));
t(namen('name', true) === 'Berta,Anton,ohne Techniker', 'absteigend: „ohne“ bleibt am Ende', namen('name', true));
t(namen('anlagen', true) === 'Berta,Anton,ohne Techniker', 'nach Zahl, bei Gleichstand nach Name', namen('anlagen', true));
t(namen('mg', true).startsWith('Anton'), 'nach Mängeln');
t(T.sortiere(G, 'quote', false)[0].name === 'Anton' && T.sortiere([...G, { wert: 'x', name: 'X', ist: 0, soll: 0 }], 'quote', false).at(-1).name === 'X', 'Quote: ohne Soll ans Ende');
t(G[0].name === 'Berta', 'sortiere verändert die Eingabe nicht');

t(T.imZeitraum('2026-05-03', 2026, 0) && T.imZeitraum('2026-05-03', 2026, 2) && !T.imZeitraum('2026-05-03', 2026, 1) && !T.imZeitraum('2025-05-03', 2026, 0) && !T.imZeitraum('', 2026, 0) && !T.imZeitraum(undefined, 2026, 2), 'Zeitraum Jahr und Quartal');
t(T.wartungen([{ s: 'ok' }, { s: 'plan' }, { s: '-' }, { s: 'offen' }], 0).join() === '1,3' && T.wartungen([{ s: 'ok' }, { s: 'plan' }, { s: '-' }, { s: 'offen' }], 2).join() === '0,1' && T.wartungen([{ s: 'ok' }, { s: 'plan' }, { s: '-' }, { s: 'offen' }], 3).join() === '0,0', 'Wartungen erledigt/Soll je Zeitraum');
console.log(`statistik_test: ${ok} bestanden, ${nok} Fehler`); process.exit(nok ? 1 : 0);
