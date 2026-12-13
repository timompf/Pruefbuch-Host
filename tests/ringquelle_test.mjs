// Blockschaltbild Ringe aus vorhandenen Daten (Rückmeldung 13.12.2026): Ringliste aus dem Import (IBN oder Anlage),
// sonst aus den Meldegruppen der Anlage – je Primärleitung, nach Top-Adresse, Kurzadresse, Adresse, sonst nach MG/Nr.
import assert from 'node:assert/strict';
let n = 0; const ok = (b, t, x) => { assert.ok(b, t + (x !== undefined ? ' → ' + JSON.stringify(x) : '')); n++; };
const RQ = await import('../web/js/ringquelle.js');

ok(JSON.stringify(RQ.ringAusText('1')) === '{"zentrale":"1","ring":"1"}' && JSON.stringify(RQ.ringAusText('Ring 3')) === '{"zentrale":"1","ring":"3"}', 'Primärleitung „1“ und „Ring 3“');
ok(JSON.stringify(RQ.ringAusText('2.4')) === '{"zentrale":"2","ring":"4"}' && JSON.stringify(RQ.ringAusText('2/4')) === '{"zentrale":"2","ring":"4"}', 'Zentrale und Ring „2.4“ bzw. „2/4“');
ok(JSON.stringify(RQ.ringAusText('Loop A')) === '{"zentrale":"1","ring":"Loop A"}' && RQ.ringAusText('') === null && RQ.ringAusText('  ') === null, 'andere Bezeichnung bleibt, leer = kein Ring');

const G = [
  { mg: 2, art: 'ORM', ring: '1', text: 'Flur', melder: [{ nr: 2 }, { nr: 1, ort: 'Treppe' }] },
  { mg: 1, art: 'DKM', ring: '1', melder: [{ nr: 1 }] },
  { mg: 3, art: 'ORM', ring: '2', melder: [{ nr: 1, top: 7 }, { nr: 2, top: 3 }, { nr: 3, kurz: 5 }] },
  { mg: 4, art: 'ORM', ring: '', melder: [{ nr: 1 }] },
  { mg: 5, art: 'ORM', ring: '1', melder: { 1: { nr: 1, status: 'entfaellt' }, 2: { nr: 2, status: 'neu', art: 'T', ring: '2' } } },
];
const T = RQ.teilnehmerAusGruppen(G);
const ring = r => T.filter(t => t.ring === r).map(t => `${t.mg}/${t.nr}`).join();
ok(ring('1') === '1/1,2/1,2/2', 'ohne Adressen: nach MG und Nummer', ring('1'));
ok(ring('2') === '3/2,3/1,3/3,5/2', 'mit Top-Adresse zuerst danach, dann Kurzadresse, dann MG/Nr; eigener Ring am Melder zählt', ring('2'));
ok(!T.some(t => t.mg === 4) && !T.some(t => t.mg === 5 && t.nr === 1), 'ohne Primärleitung und entfallende Melder nicht im Ring');
const t21 = T.find(t => t.mg === 2 && t.nr === 1), t31 = T.find(t => t.mg === 3 && t.nr === 1);
ok(t21.rolle === 'melder' && t21.typ === 'ORM' && t21.ort === 'Treppe' && t21.adresse === '2/1' && t21.zentrale === '1' && t21.pos === 2, 'Teilnehmer mit Typ, Ort, Adresse (MG/Nr) und Position', t21);
ok(t31.adresse === '7' && t31.topologieSicher === true && T.find(t => t.mg === 3 && t.nr === 3).topologieSicher === false, 'Top-Adresse gilt als Topologie, sonst nicht');
ok(T.find(t => t.mg === 5 && t.nr === 2).typ === 'T', 'Typ des Melders vor dem der Gruppe');

// Quelle wählen
const imp = [{ zentrale: '1', ring: '1', pos: 1, adresse: '1', rolle: 'melder' }];
ok(RQ.teilnehmerQuelle({ ibn: imp, anlage: [{ x: 1 }], gruppen: G }).quelle === 'ibn', 'Ringliste der Inbetriebnahme zuerst');
ok(RQ.teilnehmerQuelle({ ibn: [], anlage: imp, gruppen: G }).quelle === 'anlage', 'dann der Melderimport an der Anlage');
ok(RQ.teilnehmerQuelle({ ibn: [], anlage: [], frueher: imp, gruppen: G }).quelle === 'frueher', 'dann eine frühere Inbetriebnahme');
const q = RQ.teilnehmerQuelle({ gruppen: G });
ok(q.quelle === 'gruppen' && q.T.length === 7 && /Primärleitung/.test(q.text), 'sonst aus den Meldegruppen (Primärleitung)', q);
const leer = RQ.teilnehmerQuelle({ gruppen: [{ mg: 1, ring: '', melder: [{ nr: 1 }] }] });
ok(leer.quelle === '' && leer.T.length === 0 && /Primärleitung/.test(leer.grund), 'ohne Primärleitung: Grund für den gesperrten Knopf', leer);

// Jede Datei der Oberfläche ist als Modul lesbar (ein auskommentiertes Zeilenende legte am 13.12.2026 die ganze App lahm, node --check merkt das nicht)
const { readdirSync, readFileSync } = await import('node:fs'), { spawnSync } = await import('node:child_process');
const kaputt = readdirSync(new URL('../web/js/', import.meta.url)).filter(f => f.endsWith('.js')).filter(f => spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(new URL('../web/js/' + f, import.meta.url)) }).status !== 0);
ok(kaputt.length === 0, 'alle Dateien unter web/js lassen sich als Modul lesen: ' + kaputt.join(', '));

console.log(`ringquelle_test: ${n} Prüfungen bestanden`);
