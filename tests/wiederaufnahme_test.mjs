// Regeln für das Fortsetzen abgebrochener Vorgänge (30.12.2026). Aufruf: node tests/wiederaufnahme_test.mjs
import assert from 'node:assert/strict';
import * as W from '../web/js/wiederaufnahme.js';
let n = 0; const gleich = (a, b, t) => { assert.deepEqual(a, b, t); n++; };
const AB = { grund: 'Melder fehlen', zeit: '2026-12-10T09:00:00', von: 'Tom Tech' };
const p = (x = {}) => ({ id: 'p1', anlage: 'a1', art: 'Inbetriebnahme', status: 'abgebrochen', abgebrochen: AB, auftrag: 'u1', ...x });
const frei = { anlage: { id: 'a1' }, laufend: null, auftrag: { id: 'u1' }, auftragZu: false, darf: true };

for (const art of ['Inbetriebnahme', 'Meldertausch', 'Anlagenänderung']) gleich(W.moeglich(p({ art })), true, art);
for (const x of [{ art: 'Wartung' }, { art: 'Inspektion' }, { status: 'laufend' }, { status: 'abgeschlossen' }]) gleich(W.moeglich(p(x)), false, JSON.stringify(x));
gleich(W.moeglich(null), false);

gleich(W.sperre(p(), frei), null, 'nichts im Weg');
gleich(W.sperre(p(), { ...frei, auftrag: null }), null, 'älterer Vorgang ohne Auftrag');
gleich(W.sperre(p({ storno: { grund: 'x' } }), frei).text, 'Der Vorgang ist storniert.');
gleich(W.sperre(p(), { ...frei, anlage: null }).text, 'Die Anlage gibt es nicht mehr.');
gleich(W.sperre(p(), { ...frei, darf: false }).text, 'Die Tätigkeit „Inbetriebnahme“ ist für dich nicht freigegeben.');
gleich(W.sperre(p(), { ...frei, laufend: { id: 'p2', art: 'Wartung', auftrag: 'u2' } }), { text: 'An der Anlage läuft gerade: Wartung.', vorgang: 'p2' });
gleich(W.sperre(p(), { ...frei, auftragZu: true }).text, 'Der Auftrag ist abgeschlossen.');
gleich(W.sperre(p(), { ...frei, auftrag: { intern: true }, auftragZu: true }), null, 'internen Auftrag hat der Abbruch geschlossen');
gleich(W.sperre(p(), { ...frei, auftrag: { intern: true, archiv: true }, auftragZu: true }).text, 'Der Auftrag ist archiviert.');

gleich(W.fortsetzenFelder(p(), { name: 'Bob', zeit: '2026-12-30T08:00:00' }), { status: 'laufend', abgebrochen: null, abbrueche: [{ ...AB, weiterVon: 'Bob', weiterZeit: '2026-12-30T08:00:00' }] });
gleich(W.fortsetzenFelder(p({ abbrueche: [{ grund: 'alt' }] }), { name: 'Bob', zeit: 'z' }).abbrueche.length, 2, 'frühere bleiben');
gleich(W.fortsetzenFelder(p({ abgebrochen: { grund: '–' } }), { name: '', zeit: 'z' }).abbrueche, [{ grund: '–', weiterVon: '–', weiterZeit: 'z' }], 'alter Eintrag ohne Zeit, Konto ohne Namen');

const V = [{ id: 'x1', anlage: 'a1', art: 'Wartung', status: 'abgeschlossen', abgeschlossen: '2026-12-20T10:00:00' }, { id: 'x2', anlage: 'a1', art: 'Inbetriebnahme', status: 'abgeschlossen', abgeschlossen: '2026-12-01T10:00:00' },
  { id: 'x3', anlage: 'a2', art: 'Wartung', status: 'abgeschlossen', abgeschlossen: '2026-12-20T10:00:00' }, { id: 'x4', anlage: 'a1', art: 'Wartung', status: 'laufend' }, { id: 'x5', anlage: 'a1', art: 'Wartung', status: 'abgeschlossen', abgeschlossen: '2026-12-21T10:00:00', storno: {} },
  { id: 'x6', anlage: 'a1', art: 'instandsetzung', status: 'abgeschlossen', abgeschlossen: '2026-12-15T10:00:00' }];
gleich(W.seither(p(), V).map(v => v.id), ['x6', 'x1'], 'nur dieselbe Anlage, abgeschlossen nach dem Abbruch, nicht storniert; nach Zeit');

const spaeter = p({ id: 'p3', abgebrochen: { ...AB, zeit: '2026-12-12T09:00:00' } });
gleich(W.angebot([p(), spaeter], { anlage: 'a1', art: 'Inbetriebnahme' })?.id, 'p3', 'die jüngste');
gleich(W.angebot([p(), spaeter], { anlage: 'a1', art: 'Meldertausch' }), null);
gleich(W.angebot([p()], { anlage: 'a2', art: 'Inbetriebnahme' }), null);
gleich(W.angebot([p()], { anlage: 'a1', art: 'Inbetriebnahme', auftrag: 'u9' }), null, 'im Auftrag nur dessen eigene');
gleich(W.angebot([p(), spaeter], { anlage: 'a1', art: 'Inbetriebnahme', frei: x => x.id !== 'p3' }), null, 'jüngste gesperrt: keine ältere anbieten');
gleich(W.angebot([p(), { id: 'n', anlage: 'a1', art: 'Inbetriebnahme', status: 'abgeschlossen', abgeschlossen: '2026-12-20T10:00:00' }], { anlage: 'a1', art: 'Inbetriebnahme' }), null, 'inzwischen neu abgeschlossen: überholt');
console.log(`Wiederaufnahme: ${n} Prüfungen bestanden`);
