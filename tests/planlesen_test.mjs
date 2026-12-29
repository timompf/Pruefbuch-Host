// Beschriftungen aus einem Planbild lesen (web/js/planlesen.js, 29.12.2026) an einem erfundenen Plan: aufrecht und um 90° gedreht.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pngLesen } from './helfer/png.mjs';
import { seiteLesen, netzLaden, vorlageFinden, vorlage, ZEICHEN } from '../web/js/planlesen.js';
import { NETZ } from '../web/js/planschrift.js';
import { treffer } from '../web/js/planerkennung.js';
import { trefferLs } from '../web/js/lautsprecher.js';

const netz = netzLaden(NETZ), B = pngLesen(readFileSync(new URL('./beispieldaten/plan_schilder.png', import.meta.url)));
const gedreht = ({ px, b, h }) => { const q = new Uint8ClampedArray(px.length); for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) for (let k = 0; k < 4; k++) q[(x * h + (h - 1 - y)) * 4 + k] = px[(y * b + x) * 4 + k]; return { px: q, b: h, h: b }; };
const MELDER = ['1/2', '3/1', '3/2', '3/3', '12/7', '12/8'], LS = ['3A/1', '3A/2', '3B/1', '3B/2', '4A/1', '4A/2', '4B/1', '4B/2'];
for (const [name, bild] of [['aufrecht', B], ['gedreht', gedreht(B)]]) {
  let anteil = 0; const t = seiteLesen(bild, netz, x => { assert.ok(x >= anteil && x <= 1); anteil = x; }), S = [{ r: bild.h / bild.b, t }];
  const M = treffer(S, 'schraeg', ['ORM', 'DKM']), refs = M.map(m => m.ref);
  for (const m of MELDER) assert.ok(refs.includes(m), `${name}: Melder ${m} gelesen (${refs})`);
  assert.ok(refs.every(r => MELDER.includes(r) || r === '5/14'), `${name}: nichts Falsches (${refs})`);
  assert.equal(M.find(m => m.ref === '1/2').typ, 'DKM', `${name}: rotes Schild = Handfeuermelder`);
  const L = trefferLs(S); assert.deepEqual(L.map(l => l.ref), LS, `${name}: Lautsprecher`);
  assert.equal(L.find(l => l.ref === '3A/1').zu, '3B/1', `${name}: A und B gehören zusammen`);
  const m = M.find(x => x.ref === '3/1'), [x, y] = name === 'aufrecht' ? [0.09, 0.115] : [0.885, 0.09];
  assert.ok(Math.abs(m.x - x) < 0.015 && Math.abs(m.y - y) < 0.015, `${name}: Lage ${m.x}/${m.y}`);
}
// Schreibweise der Mehrheit: einzelne Lesefehler und andere Schilder („FES“) ändern sie nicht
const T = (...L) => L.map(text => ({ text, sicher: 0.8 }));
assert.deepEqual(vorlageFinden(T('K3A/1', 'K3A/2', 'K3B2', 'FES', 'K4A/1', '3A/7')), { art: 'ls', stellen: 2, vor: 'K', tz: '/' });
assert.deepEqual(vorlageFinden(T('01/01', '01/02', '12-7', '35/031', '12/3')), { art: 'mg', stellen: 2, vor: '', tz: '/' }, 'eine dreistellige Nummer ist ein Lesefehler');
assert.equal(vorlageFinden(T('FES', 'SAA', '1/2')), null, 'zu wenige Nummern: keine Vorlage');
const folge = vorlage({ vor: 'K', art: 'ls', tz: '/', stellen: 2 }), P = s => [...s].map(c => ZEICHEN.indexOf(c) + 1);
assert.ok(folge(P('K3A/2')).ende && !folge(P('K3A/')).ende && !folge(P('K3A/0')).ende && !folge(P('K0')).S.includes(P('A')[0]), 'Linie und Nummer 0 gibt es nicht');
console.log('planlesen_test: ok');
