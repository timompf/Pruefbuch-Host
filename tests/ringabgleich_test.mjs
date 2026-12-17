// Ringe an der Anlage und im Vorgang (Lastenheft 16.12.2026, Task 1.8). Aufruf: node tests/ringabgleich_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const R = await import(pathToFileURL(BASIS + '/web/js/ringabgleich.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const h = L => JSON.stringify(L || []);   // Hash im Test: der Text genügt
const T = (a, ort = '') => ({ zentrale: '1', ring: '1', adresse: String(a), rolle: 'melder', ort });
const R1 = [T(1), T(2), T(3)], R2 = [{ ...T(1), ring: '2' }];
const A = { id: 'a1', tn_1_1: R1, tn_1_2: R2, name: 'x' };

const s = R.ringeStart(A, h);
t(Object.keys(s.felder).sort().join() === 'tn_1_1,tn_1_2' && s.felder.tn_1_1 !== R1 && h(s.felder.tn_1_1) === h(R1), 'Start kopiert zwei Ringe (Kopie, nicht dieselbe Liste)', Object.keys(s.felder));
t(s.start.tnStart_1_1 === h(R1) && s.start.tnStart_1_2 === h(R2) && Object.keys(s.start).length === 2, 'Start merkt je Ring den Hash', s.start);
t(Object.keys(R.ringeStart({ id: 'a2' }, h).felder).length === 0, 'Anlage ohne Ringe → nichts');
const alt = R.ringeStart({ id: 'a3', teilnehmer: R1 }, h, a => ({ tn_1_1: a.teilnehmer }));
t(h(alt.felder.tn_1_1) === h(R1) && alt.start.tnStart_1_1 === h(R1), 'ohne tn_* liest der Start die flache Liste a.teilnehmer (über die übergebene Umwandlung)', alt);

const P = { ...s.felder, ...s.start, tn_1_1: [R1[1], R1[0], R1[2]] };   // Ring 1 im Vorgang umgestellt
const u = R.ringeUebernehmen(A, P, h);
t(Object.keys(u.setzen).join() === 'tn_1_1' && h(u.setzen.tn_1_1) === h(P.tn_1_1) && !u.konflikte.length, 'Ring 1 im Vorgang geändert, Anlage unverändert → nur Ring 1 setzen', u);
const A2 = { ...A, tn_1_1: [...R1, T(4)] };   // zweiter Vorgang hat Ring 1 an der Anlage seit dem Start geändert
const k = R.ringeUebernehmen(A2, P, h);
t(k.konflikte.length === 1 && k.konflikte[0].feld === 'tn_1_1' && h(k.konflikte[0].anlage) === h(A2.tn_1_1) && h(k.konflikte[0].vorgang) === h(P.tn_1_1) && !Object.keys(k.setzen).length, 'Review Focus 4: Ring an der Anlage seit dem Start geändert → Gegenüberstellung, nichts still überschreiben', k);
const N = { ...P, tn_2_1: [{ ...T(9), zentrale: '2' }] };   // neuer Ring im Vorgang
t(Object.keys(R.ringeUebernehmen(A, N, h).setzen).sort().join() === 'tn_1_1,tn_2_1', 'neuer Ring im Vorgang, an der Anlage keiner → setzen');
const A3 = { ...A, tn_2_1: [{ ...T(8), zentrale: '2' }] };
t(R.ringeUebernehmen(A3, N, h).konflikte.some(x => x.feld === 'tn_2_1'), 'neuer Ring im Vorgang, an der Anlage inzwischen ein anderer → Gegenüberstellung');
const A4 = { ...A, tn_1_1: P.tn_1_1 };
t(!Object.keys(R.ringeUebernehmen(A4, P, h).setzen).length && !R.ringeUebernehmen(A4, P, h).konflikte.length, 'Anlage hat schon denselben Stand → nichts zu tun');
t(!Object.keys(R.ringeUebernehmen(A, { ...s.felder, ...s.start }, h).setzen).length, 'Vorgang ohne Änderung → nichts');
t(R.startFeld('tn_1_1') === 'tnStart_1_1', 'startFeld');

console.log(`Ringabgleich: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
