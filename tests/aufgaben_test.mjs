// Aufgaben 1.9.0 (Spec B4): Bilden, Status, Umstellung der To-do-Notizen. Aufruf: node tests/aufgaben_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const G = await import(pathToFileURL(BASIS + '/web/js/aufgaben.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const wirft = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };
const P = ['p1', 'p2'];
const a = G.aufgabeBilden({ auftrag: 'au1', vorgang: 'e1', anlage: 'a1', titel: '  Kabel ziehen ', text: 'Flur', frist: '2026-12-20', benoetigt: 'Leiter', material: [{ pos: 'p1', menge: '3' }], termin: 't1' }, P);
t(a.titel === 'Kabel ziehen' && a.frist === '2026-12-20' && a.benoetigt === 'Leiter' && a.material[0].pos === 'p1' && a.material[0].menge === 3 && a.termin === 't1' && a.erledigt === false, 'Aufgabe bilden', a);
t(wirft(() => G.aufgabeBilden({ auftrag: 'au1', vorgang: 'e1', titel: ' ' }, P), /Titel/), 'Titel Pflicht');
t(wirft(() => G.aufgabeBilden({ auftrag: 'au1', vorgang: 'e1', titel: 'x', frist: '2026-02-30' }, P), /Frist/), 'ungültige Frist');
t(wirft(() => G.aufgabeBilden({ auftrag: 'au1', vorgang: 'e1', titel: 'x', material: [{ pos: 'pX', menge: 1 }] }, P), /Position/), 'Material nur Positionen des Auftrags');
t(wirft(() => G.aufgabeBilden({ auftrag: 'au1', vorgang: 'e1', titel: 'x', material: [{ pos: 'p1', menge: 0 }] }, P), /Menge/), 'Menge > 0');
t(wirft(() => G.aufgabeBilden({ titel: 'x' }, P), /Auftrag/), 'Auftrag Pflicht');
const b = G.aufgabeBilden({ auftrag: 'au1', vorgang: '', titel: 'ohne' }, P);
t(b.frist === '' && b.material.length === 0 && b.termin === '' && b.vorgang === '', 'leere Optionen');
t(G.aufgabeStatus({ erledigt: false, frist: '2026-12-01' }, '2026-12-10') === 'ueberfaellig' && G.aufgabeStatus({ erledigt: false, frist: '2026-12-10' }, '2026-12-10') === 'offen'
  && G.aufgabeStatus({ erledigt: true, frist: '2026-01-01' }, '2026-12-10') === 'erledigt' && G.aufgabeStatus({ erledigt: false }, '2026-12-10') === 'offen', 'Status');
// Umstellung: To-dos eines Vorgangs mit Auftrag → Aufgaben; Notizfeld wird null; andere Notizen bleiben
const v = { id: 'e1', auftrag: 'au1', anlage: 'a1', no_n1: { id: 'n1', art: 'todo', text: 'Melder tauschen', ts: '2026-12-01 10:00:00', erledigt: false, von: 'Anna' },
  no_n2: { id: 'n2', art: 'todo', text: 'Abnahme anmelden', ts: '2026-12-02 10:00:00', erledigt: true, erledigtTs: '2026-12-03 09:00:00' },
  no_n3: { id: 'n3', art: 'frei', text: 'Notiz' }, no_n4: { id: 'n4', art: 'todo', text: 'weg', weg: true } };
const u = G.todosZuAufgaben(v);
t(u.aufgaben.length === 2 && u.aufgaben[0].id === 'ag_e1_n1' && u.aufgaben[0].titel === 'Melder tauschen' && u.aufgaben[0].vorgang === 'e1' && u.aufgaben[0].auftrag === 'au1' && u.aufgaben[0].anlage === 'a1' && u.aufgaben[0].erledigt === false
  && u.aufgaben[1].erledigt === true && u.aufgaben[1].erledigtAm === '2026-12-03', 'To-dos → Aufgaben', u.aufgaben);
t(JSON.stringify(u.felder) === '{"no_n1":null,"no_n2":null}', 'Notizfelder der To-dos werden null', u.felder);
t(G.todosZuAufgaben({ id: 'e2', no_n1: { id: 'n1', art: 'todo', text: 'x' } }).aufgaben.length === 0, 'ohne Auftrag bleibt das To-do');
console.log(`Aufgaben: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
