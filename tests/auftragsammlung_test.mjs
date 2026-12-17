// Lastenheft 16.12.2026 (1.0b, Task 1b.2): Bericht, Zeiten, Material und Aufgaben des Auftrags aus Auftrag und Phasen sammeln. Aufruf: node tests/auftragsammlung_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const S = await import(pathToFileURL(BASIS + '/web/js/auftragsammlung.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const au = { id: 'au1', vo_a: { datum: '2026-12-01', von: '08:00', bis: '10:30', techniker: 'Ada', vorgang: 'p1' }, vo_b: { datum: '2026-12-02', von: '09:00', bis: '', techniker: 'Ada' },
  vo_c: { weg: true }, be_x: { datum: '2026-12-03', zeit: '10:00', techniker: 'Ada', text: 'Kabel gezogen' }, be_y: { datum: '2026-12-01', zeit: '07:30', techniker: 'Bo', text: 'Baustelle besichtigt', vorgang: 'e1' } };
const phasen = [{ id: 'p1', name: 'Inbetriebnahme' }, { id: 's1', name: 'Störungseinsatz' }, { id: 'e1', name: 'Errichtung (alt)' }];
const buchungen = [{ id: 'b1', auftrag: 'au1', vorgang: 'p1', typ: 'stunde', std: 2, datum: '2026-12-01' }, { id: 'b2', auftrag: 'au1', vorgang: 's1', typ: 'stunde', std: 1.5, datum: '2026-12-04' },
  { id: 'b3', auftrag: 'au1', typ: 'stunde', std: 1, datum: '2026-12-05' }, { id: 'b4', auftrag: 'au1', vorgang: 's1', typ: 'lieferung', pid: 'x', menge: 3, datum: '2026-12-04' },
  { id: 'b5', auftrag: 'au2', vorgang: 'p9', typ: 'stunde', std: 9 }, { id: 'b6', auftrag: 'au1', typ: 'stunde', std: 4, weg: true }, { id: 'b7', auftrag: 'au1', vorgang: 'e1', typ: 'lieferung', menge: 2, datum: '2026-11-30' }];
const aufgaben = [{ id: 'a1', auftrag: 'au1', vorgang: 'p1', titel: 'Sockel' }, { id: 'a2', auftrag: 'au1', titel: 'Schlüssel' }, { id: 'a3', auftrag: 'au1', weg: true }, { id: 'a4', auftrag: 'au9' }];
const berichte = [{ vorgang: 's1', datum: '2026-12-04', zeit: '12:00', techniker: 'Bo', text: 'Melder getauscht' }];
const D = { auftrag: au, phasen, buchungen, aufgaben, berichte };
// Zeiten: 2 Einträge vor Ort am Auftrag (einer mit Phase) + 3 Stundenbuchungen (gelöschte, fremde nicht)
const Z = S.sammeln(D, 'zeiten');
t(Z.length === 5, 'Zeiten: vo-Einträge und Stundenbuchungen', Z);
t(Z.filter(z => z.quelle === 'p1').length === 2 && Z.filter(z => z.quelle === 's1').length === 1 && Z.filter(z => z.quelle === 'auftrag').length === 2, 'Zeiten je richtige Phase', Z.map(z => z.quelle));
t(Z.find(z => z.quelle === 'p1').phaseName === 'Inbetriebnahme' && Z.find(z => z.quelle === 'auftrag').phaseName === '', 'Name der Phase, am Auftrag leer');
t(S.filtern(Z, 'p1').length === 2 && S.filtern(Z, null).length === 5 && S.filtern(Z, 'auftrag').length === 2, 'Filter nach Phase, ohne Phase, alle');
t(S.summe(Z, 'zeiten') === 7, 'Summe Stunden: Buchungen 2 + 1,5 + 1 + vor Ort 2,5 (offener Eintrag zählt nicht)', S.summe(Z, 'zeiten'));
// Material
const M = S.sammeln(D, 'material');
t(M.length === 2 && M.find(m => m.quelle === 'e1').phaseName === 'Errichtung (alt)' && S.summe(M, 'material') === 5, 'Material mit Phase, Errichtungsphase als „Errichtung (alt)“', M);
// Aufgaben
const A = S.sammeln(D, 'aufgaben');
t(A.length === 2 && A.find(a => a.eintrag.id === 'a1').quelle === 'p1' && A.find(a => a.eintrag.id === 'a2').quelle === 'auftrag', 'Aufgaben des Auftrags mit Phase', A);
// Bericht chronologisch: be_y (01.12. 07:30, Errichtung) · be_x (03.12.) · Einsatzbericht der Störung (04.12.)
const B = S.sammeln(D, 'bericht');
t(B.map(b => b.eintrag.text).join('|') === 'Baustelle besichtigt|Kabel gezogen|Melder getauscht', 'Bericht chronologisch', B.map(b => b.eintrag.text));
t(B[0].phaseName === 'Errichtung (alt)' && B[1].quelle === 'auftrag' && B[2].quelle === 's1' && B[2].phaseName === 'Störungseinsatz', 'Bericht: Phase je Eintrag', B);
// Zeiten ebenfalls chronologisch
t(Z.map(z => z.eintrag.datum).join() === [...Z.map(z => z.eintrag.datum)].sort().join(), 'Zeiten nach Datum', Z.map(z => z.eintrag.datum));
t(S.sammeln({ auftrag: null }, 'zeiten').length === 0 && S.sammeln(D, 'quatsch').length === 0, 'ohne Auftrag bzw. unbekannte Art: leer');
console.log(`Auftragsammlung: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
