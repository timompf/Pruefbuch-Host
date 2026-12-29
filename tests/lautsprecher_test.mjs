// Lautsprecherverzeichnis (web/js/lautsprecher.js): Beschriftung lesen, A/B-Lautsprecher, Abgleich, Tabelle ein und aus. Alle Daten erfunden.
import assert from 'node:assert/strict';
import * as L from '../web/js/lautsprecher.js';

// Beschriftungen
for (const [t, k, n] of [['K 3A /2', '3A', 2], ['K3A/2', '3A', 2], ['3A/2', '3A', 2], ['LS03B-12', '3B', 12], ['3a.4', '3A', 4], ['LK 12 B / 07', '12B', 7], ['Linie 4/3', '4', 3], ['K3A5', '3A', 5]]) assert.deepEqual([L.lesenLs(t)?.kreis, L.lesenLs(t)?.nr], [k, n], t);
for (const t of ['12/24 V', '1/100', 'EG', '', 'MG 3/2', '3/2', 'K 0A/1', '3A/0', 'Blatt 3A/2', '3A']) assert.equal(L.lesenLs(t), null, t);
assert.deepEqual(L.lesenLs('3/2', true), { kreis: '3', nr: 2 });   // ohne A/B nur, wenn der Plan zur SAA gehört
assert.equal(L.kreisAus('Linie 03A'), '3A'); assert.equal(L.kreisAus('K 3a'), '3A'); assert.equal(L.kreisAus('Foyer'), 'FOYER');

// A und B unmittelbar beieinander = ein Lautsprecher, weit auseinander = zwei
const seite = t => [{ r: 0.7, t }];
let T = L.trefferLs(seite([['K 3A/1', 0.2, 0.3, 0.01, 'gruen', 0.9], ['K 3B/1', 0.2, 0.3243, 0.01, 'gruen', 0.8], ['K 3A/2', 0.5, 0.3, 0.01, 'gruen', 0.9], ['K 3B/2', 0.8, 0.3, 0.01, 'gruen', 0.3], ['K 3A/2', 0.9, 0.9, 0.01, 'gruen', 0.9], ['Flur', 0.1, 0.1, 0.01]]));
assert.deepEqual(T.map(t => [t.ref, t.zu, t.mehrfach]), [['3A/1', '3B/1', 1], ['3A/2', '', 2], ['3B/1', '3A/1', 1], ['3B/2', '', 1]]);
assert.equal(T[3].sicher, 0.3);

// Vorschlag: neue Kreise, Ergänzung, Lücken
const da = [{ id: 'x1', 'saa-lnr': 'Linie 3A', 'saa-lber': 'Halle', 'saa-lanz': '1', ls: [{ nr: 1, ort: 'von Hand' }] }, { id: 'x2', 'saa-lnr': '7', 'saa-lanz': '12', 'saa-ltyp': 'Wand' }];
let V = L.vorschlagLs([...T, { ref: '4A/5', kreis: '4A', nr: 5, zu: '', x: 0, y: 0, seite: 1, sicher: 1, mehrfach: 1 }], da, new Set(['3A/1']));
assert.deepEqual(V.map(v => [v.kreis, v.vorhanden, v.neu.map(t => t.nr), v.da.map(t => t.nr), v.liegt, v.luecken]), [['3A', true, [2], [], 1, []], ['3B', false, [1, 2], [], 0, []], ['4A', false, [5], [], 0, [1, 2, 3, 4]]]);

// Übernehmen: nichts doppelt, von Hand Angelegtes bleibt
let n = 0; const id = () => 'n' + (++n);
const E = [{ kreis: '3A', nr: 1, zu: '3B/1', ort: 'aus dem Plan', etage: 'EG' }, { kreis: '3A', nr: 2 }, { kreis: '3B', nr: 1, zu: '3A/1' }];
const U = L.uebernehmenLs(da, E, id);
assert.equal(da[0].ls.length, 1, 'Eingabe unverändert');
assert.deepEqual(U.linien.map(l => [l.id, l['saa-lnr'], l['saa-lanz'], l['saa-lab'], (l.ls || []).length]), [['x1', 'Linie 3A', '2', 'A', 2], ['n1', '3B', '1', 'B', 1], ['x2', '7', '12', undefined, 0]]);
assert.equal(U.linien[0].ls[0].ort, 'von Hand'); assert.equal(U.linien[0].ls[0].zu, '3B/1'); assert.equal(U.linien[0].ls[0].etage, 'EG');
assert.deepEqual([U.neu, U.ergaenzt], [2, 1]);
const U2 = L.uebernehmenLs(U.linien, E, id); assert.deepEqual(U2.linien, U.linien); assert.deepEqual([U2.neu, U2.ergaenzt, U2.linienNeu, U2.linienErgaenzt], [0, 0, 0, 0]);
assert.equal(L.geraeteZahl(U.linien), 14);   // 3A/1 und 3B/1 sind ein Gerät: 2 + 1 − 1 + 12

// Tabelle: eine Zeile je Linie
assert.ok(L.geraeteZahl([{ 'saa-lnr': '3A', ls: [{ nr: 1, zu: '3B/1' }] }, { 'saa-lnr': '3B', ls: [{ nr: 1 }, { nr: 2 }] }]) === 2, 'Paar nur an einer Seite eingetragen zählt einmal');
assert.ok(L.anzahlNach({ 'saa-lanz': '3', ls: [1, 2, 3] }, { 'saa-lanz': '3', ls: [1, 2] }) === '2' && L.anzahlNach({ 'saa-lanz': '9', ls: [1] }, { 'saa-lanz': '9', ls: [1, 2] }) === '9' && L.anzahlNach({}, { 'saa-lanz': '', ls: [1, 2] }) === '2' && L.anzahlNach({}, { 'saa-lanz': '7' }) === '7', 'Anzahl folgt der Liste, bewusst Größeres bleibt');
assert.ok(JSON.stringify(L.lsPruefen([{ nr: '2', ort: ' Flur ' }, { nr: '' }, { nr: '01', zu: '3b.1' }], '3A')) === '[{"nr":1,"zu":"3B/1"},{"nr":2,"ort":"Flur"}]', 'Zeilen geprüft und sortiert');
for (const Z of [[{ nr: '1' }, { nr: '01' }], [{ nr: '', ort: 'Flur' }], [{ nr: '0' }], [{ nr: '1', zu: 'x' }]]) { let f = ''; try { L.lsPruefen(Z, '3A'); } catch (e) { f = e.message; } assert.ok(f, 'Fehler gemeldet: ' + f); }
const EF = L.entwurfsFelder([{ id: 'a', 'saa-lnr': '1A', bestand: true }, { id: 'b', 'saa-lnr': '2A', entwurf: true }, { id: 'c', 'saa-lnr': '3A', bestand: true }], [{ id: 'a', 'saa-lnr': '1A', 'saa-lanz': '2', bestand: true }, { id: 'b', 'saa-lnr': '2A', entwurf: true, ls: [{ nr: 1 }] }, { id: 'c', 'saa-lnr': '3A', bestand: true }, { id: 'n', 'saa-lnr': '4A' }]);
assert.deepEqual(EF, { el_sssaalinien_a: { id: 'a', 'saa-lnr': '1A', 'saa-lanz': '2', ersetzt: true }, el_sssaalinien_b: { id: 'b', 'saa-lnr': '2A', ls: [{ nr: 1 }] }, el_sssaalinien_n: { id: 'n', 'saa-lnr': '4A' } });
let R = L.tabelleLs([['Linien-nummer', 'Lautsprecher-Anzahl', 'A/B', 'Lautsprecher-Typ', 'Etage', 'Lautsprecher-Ort', 'Verstärker'], ['3A', '12', 'A', 'Deckenlautsprecher', 'EG', 'Verkauf', 'V1.1'], ['3B', '12', 'B', 'Decke', 'EG', 'Verkauf', 'V1.2'], ['', '', '', '', '', '', '']]);
assert.deepEqual(R.L[0], { kreis: '3A', anz: 12, ab: 'A', typ: 'Decke', etage: 'EG', bereich: 'Verkauf', ver: 'V1.1' }); assert.equal(R.L.length, 2); assert.equal(R.einzeln, false);
// je Lautsprecher, zusammen oder in zwei Spalten, auch als Bereich
R = L.tabelleLs([['Lautsprecher', 'Raum', 'Bauform'], ['K 3A/1', 'Flur', 'Wand'], ['K 3A/2', 'Lager', 'Horn'], ['ohne', 'x', '']]);
assert.deepEqual(R.L.map(x => [x.kreis, x.nr, x.ort, x.typ]), [['3A', 1, 'Flur', 'Wand'], ['3A', 2, 'Lager', 'Druckkammer']]); assert.equal(R.uebersprungen, 1);
R = L.tabelleLs([['Kreis', 'Nr.', 'Ort'], ['3A', '1', 'Flur'], ['', '2', 'Lager']]); assert.deepEqual(R.L.map(x => [x.kreis, x.nr]), [['3A', 1], ['3A', 2]]);
R = L.tabelleLs([['Linie', 'Ort'], ['3A/1–4', 'Flur']]); assert.deepEqual(R.L.map(x => x.nr), [1, 2, 3, 4]);
assert.equal(L.tabelleLs([['Datum', 'Text'], ['1.1.2026', 'x']]), null);
assert.equal(L.tabelleLs([]), null);
// ohne Überschrift
R = L.tabelleLs([['3A/1', 'Flur'], ['3A/2', 'Lager']]); assert.deepEqual(R.L.map(x => [x.kreis, x.nr, x.ort]), [['3A', 1, 'Flur'], ['3A', 2, 'Lager']]);

// Ausgegebenes ist wieder einlesbar und ändert nichts – je Linie und je Lautsprecher
const voll = L.uebernehmenLs([], [...L.tabelleLs([['Linie', 'Anzahl', 'Typ', 'Etage', 'Bereich', 'Verstärker'], ['5', '3', 'Säule', 'OG', 'Halle', 'V2']]).L, { kreis: '3A', nr: 1, ort: 'Flur', etage: 'EG', typ: 'Wand', zu: '3B/1' }, { kreis: '3B', nr: 1, ort: 'Flur', etage: 'EG', typ: 'Wand', zu: '3A/1' }], id).linien;
for (const einzeln of [false, true]) { const W = L.tabelleLs(L.zeilenLs(voll, einzeln)); assert.ok(W, 'einlesbar'); assert.deepEqual(L.uebernehmenLs(voll, W.L, id).linien, voll, 'unverändert'); }

// Blockschaltbild: Teilnehmer je Linie in der Reihenfolge der Nummern; nur Anzahl → so viele Lautsprecher
const TN = L.teilnehmerLs(voll);
assert.deepEqual(TN.map(t => [t.ring, t.adresse, t.pos, t.rolle, t.offen]), [['3A', '3A/1', 1, 'lautsprecher', true], ['3B', '3B/1', 1, 'lautsprecher', true], ['5', '5/1', 1, 'lautsprecher', true], ['5', '5/2', 2, 'lautsprecher', true], ['5', '5/3', 3, 'lautsprecher', true]]);
assert.ok(TN.every(t => !t.topologieSicher)); assert.equal(TN[0].ort, 'Flur');
assert.deepEqual(L.teilnehmerLs([{ 'saa-lnr': '9' }]), []);

// laufende Nummer vor der Linie ist keine Lautsprechernummer; „Lautsprecher“ ohne wiederholte Linie ist die Anzahl
R = L.tabelleLs([['Nr.', 'Linie', 'Anzahl'], ['1', '3A', '12'], ['2', '3B', '9']]); assert.deepEqual(R.L.map(x => [x.kreis, x.nr, x.anz]), [['3A', undefined, 12], ['3B', undefined, 9]]);
R = L.tabelleLs([['Nr.', 'Linie', 'Ort'], ['1', '3A', 'EG'], ['2', '3B', 'OG']]); assert.deepEqual(R.L.map(x => [x.kreis, x.nr]), [['3A', undefined], ['3B', undefined]]);
R = L.tabelleLs([['Linie', 'Lautsprecher', 'Ort'], ['3A', '12', 'EG'], ['3B', '9', 'OG']]); assert.deepEqual(R.L.map(x => [x.kreis, x.nr, x.anz]), [['3A', undefined, 12], ['3B', undefined, 9]]);
R = L.tabelleLs([['Linie', 'Lautsprecher', 'Ort'], ['3A', '1', 'Flur'], ['', '2', 'Lager'], ['3B', '1', 'Bad']]); assert.deepEqual(R.L.map(x => [x.kreis, x.nr]), [['3A', 1], ['3A', 2], ['3B', 1]]);

// Laufender Vorgang: was inzwischen aus dem Plan in die Anlage kam, geht beim Abschluss nicht verloren
{ const E2 = [{ kreis: '3A', nr: 7, zu: '', etage: 'OG' }], bestand = [{ id: 'x1', 'saa-lnr': '3A', 'saa-lanz': '1', ls: [{ nr: 1 }] }], u = L.uebernehmenLs(bestand, E2, id);
  const p = { el_sssaalinien_x1: { id: 'x1', 'saa-lnr': '3A', 'saa-lanz': '1', 'saa-lber': 'geändert', ls: [{ nr: 1, ort: 'Neu' }], ersetzt: true }, el_sssaalinien_x9: { id: 'x9', weg: true, ersetzt: true }, el_steuer_x1: { id: 'x1' } };
  const f = L.entwurfErgaenzen(p, u.linien, E2); assert.deepEqual(Object.keys(f), ['el_sssaalinien_x1']); assert.deepEqual(f.el_sssaalinien_x1.ls, [{ nr: 1, ort: 'Neu' }, { nr: 7, etage: 'OG' }]); assert.equal(f.el_sssaalinien_x1.ersetzt, true); assert.equal(f.el_sssaalinien_x1['saa-lber'], 'geändert');
  assert.deepEqual(L.entwurfErgaenzen({}, u.linien, E2), {});
  // neue Linie im Entwurf, die es in der Anlage inzwischen gibt: zusammengeführt statt doppelt
  const Z = L.linienDazu([{ id: 'x1', 'saa-lnr': '3A', 'saa-lanz': '1', ls: [{ nr: 2 }] }], [{ id: 'y1', 'saa-lnr': 'Linie 3A', 'saa-lanz': '2', 'saa-lber': 'Halle', ls: [{ nr: 1, ort: 'Tor' }] }, { id: 'y2', 'saa-lnr': 'EG Flur', 'saa-lanz': '4' }]);
  assert.deepEqual(Z, [{ id: 'x1', 'saa-lnr': '3A', 'saa-lanz': '2', 'saa-lab': 'A', 'saa-lber': 'Halle', ls: [{ nr: 1, ort: 'Tor' }, { nr: 2 }] }, { id: 'y2', 'saa-lnr': 'EG Flur', 'saa-lanz': '4' }]); }
console.log('lautsprecher_test: ok');
