// Liste vom 13.12.2026 – reine Prüfungen (docs/superpowers/plans/2026-12-13-liste-13-12-plan.md)
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
let n = 0; const ok = (b, t) => { assert.ok(b, t); n++; };
const K = JSON.parse(readFileSync(new URL('../web/katalog.json', import.meta.url)));

// B1 – Abschnitt „Meldergruppen“ entfällt, dafür ein allgemeiner Prüfpunkt unter „Melder und Module“
for (const typ of ['BMA', 'EMA']) {
  const A = K.ibn[typ].abschnitte;
  ok(A.every(a => a.t !== 'Meldergruppen' && a.liste !== 'gruppen'), `${typ}: kein Abschnitt „Meldergruppen“ je Gruppe`);
  const P = A.flatMap(a => a.p.map(x => ({ ab: a.id, id: x[0], name: x[1], art: x[2] }))).filter(x => x.name === 'Anzeige und Texte der Meldegruppen korrekt');
  ok(P.length === 1 && P[0].ab === 'melder' && P[0].art === 'p', `${typ}: Prüfpunkt „Anzeige und Texte der Meldegruppen korrekt“ unter „Melder und Module“`);
  const ids = A.find(a => a.id === 'melder').p.map(x => x[0]);
  ok(new Set(ids).size === ids.length, `${typ}: Kennungen im Abschnitt eindeutig`);
}

// A0 – Melder-Matrix im Raster: Zahl der Spalten = höchste Meldernummer
const MP = await import('../web/js/melderpruefung.js');
ok(MP.rasterSpalten([{ melder: [{ nr: 1 }, { nr: 2 }, { nr: 40 }] }, { melder: [{ nr: 3 }] }]) === 40, 'rasterSpalten: höchste Meldernummer über alle Gruppen');
ok(MP.rasterSpalten([]) === 1 && MP.rasterSpalten([{ melder: [] }, {}]) === 1, 'rasterSpalten: ohne Melder eine Spalte');
ok(MP.rasterSpalten([{ melder: [{ nr: '7' }, { nr: 'A' }, { nr: 2.5 }, { nr: 0 }] }]) === 7, 'rasterSpalten: nur ganze Nummern ab 1 zählen');

console.log(`liste1312_test: ${n} Prüfungen bestanden`);
