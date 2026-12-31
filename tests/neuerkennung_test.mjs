// Neues im Import erkennen (30.12.2026): Alter, Seriennummer, Bestand vor Beginn des Auftrags. Aufruf: node tests/neuerkennung_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url))), lade = m => import(pathToFileURL(BASIS + '/web/js/' + m).href);
const N = await lade('neuerkennung.js'), E = await lade('entwurf.js'), IS = await lade('importstand.js');
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Alter als Spanne in Monaten
const m = (j, mo) => j * 12 + mo - 1;
t(gleich(N.spanne('05.19'), [m(2019, 5), m(2019, 5)]) && gleich(N.spanne('5/2019'), N.spanne('2019-05')), 'Monat und Jahr', N.spanne('05.19'));
t(gleich(N.spanne('2019'), [m(2019, 1), m(2019, 12)]) && gleich(N.spanne(2019), N.spanne('2019')), 'nur Jahr: ganzes Jahr');
t(gleich(N.spanne('11.98', 2026), [m(1998, 11), m(1998, 11)]), 'zweistelliges Jahr im letzten Jahrhundert');
t([N.spanne(''), N.spanne(null), N.spanne('?'), N.spanne('13.20')].every(x => x === null), 'keine Angabe');

// Einstufung
const w = E.entwurfAusAnlage([{ id: 'g1', mg: 1, art: 'ORM', melder: [{ nr: 1, alter: '03.15' }, { nr: 2, alter: '03.15' }, { nr: 3 }, { nr: 4 }, { nr: 5, alter: '2026' }, { nr: 6 }, { nr: 7, alter: '03.15' }, { nr: 8 }, { nr: 9 }] }]);
const z = (nr, alter = '') => ({ mg: 1, nr, art: 'ORM', alter });
const o = { beginn: '2026-12-30', einz: true, sn: new Map([['1/6', 'B2'], ['1/7', 'A7'], ['1/8', '0']]), snAlt: new Map([['1/6', 'A6'], ['1/7', 'A7'], ['1/8', 'A8']]) };
const r = N.einstufen(w, [z(1, '11.26'), z(2, '01.16'), z(3, '12.26'), z(4, '05.20'), z(5, '12.26'), z(6), z(7, '12.26'), z(8), z(9), z(10, '12.26')], o);
t(r.neu.has('1/1'), 'über 12 Monate jünger → neu');
t(!r.neu.has('1/2') && !r.unklar.has('1/2'), 'höchstens 12 Monate jünger → Bestand');
t(r.neu.has('1/3'), 'bisher kein Alter, frisch datiert → neu');
t(!r.neu.has('1/4') && !r.unklar.has('1/4'), 'bisher kein Alter, alt datiert → Bestand');
t(!r.neu.has('1/5'), 'nur Jahr bekannt: gleiche Jahresangabe → Bestand');
t(r.neu.has('1/6'), 'andere Seriennummer → neu');
t(!r.neu.has('1/7'), 'gleiche Seriennummer geht vor Alter → Bestand');
t(r.unklar.has('1/8') && r.unklar.has('1/9') && r.unklar.size === 2, 'ohne Vergleich → unklar; Seriennummer „0“ ist keine Angabe', [...r.unklar]);
t(!r.neu.has('1/10'), 'unbekannte Nummer behandelt importAbgleichen');
t(N.einstufen(w, [z(1, '11.26')], { ...o, einz: false }).unklar.has('1/1'), 'Gruppenzeilen: Alter gilt nicht je Melder');
t(N.einstufen(w, [z(9)], { ...o, dazu: new Set(['1/9']) }).neu.has('1/9'), 'nach Auftragsbeginn dazugekommen → neu');
{ const w2 = E.entwurfAusAnlage([{ mg: 2, alter: '03.15', melder: [{ nr: 1 }] }]); t(N.einstufen(w2, [{ mg: 2, nr: 1, alter: '12.26' }], o).neu.has('2/1'), 'Alter der Gruppe zählt'); }

// Seriennummern aus der Ringliste, auch in Stapeln und in den Angaben
t(gleich([...N.seriennummern([{ mg: 1, nr: 1, seriennr: '11' }, { mg: 1, nr: 2, info: 'Seriennummer: 22\nSW: 1' }, { stapel: [{ mg: 2, nr: 1, seriennr: '33' }] }, { mg: 3, nr: 1, seriennr: '???' }, null])], [['1/1', '11'], ['1/2', '22'], ['2/1', '33']]), 'seriennummern');

// Bestand vor Beginn des Auftrags aus den gemerkten Ständen
const vor = { gruppen: [{ id: 'g1', mg: 1, melder: [{ nr: 1 }] }], netz: [{ id: 'n1', ort: 'alt' }], geraete: { ssaalinien: [{ id: 'l1' }] } };
const nach = { gruppen: [{ id: 'g1', mg: 1, melder: [{ nr: 1 }, { nr: 2 }] }, { id: 'g2', mg: 2, melder: [{ nr: 1 }] }], netz: [{ id: 'n1', ort: 'alt' }, { id: 'n2', ort: 'neu' }], geraete: { ssaalinien: [{ id: 'l1' }, { id: 'l2' }] } };
const a = { ...nach, imp_1: { zeit: '2026-12-20 10:00:00', stand: IS.standDavor(vor, nach) } };
const s = N.seitBeginn(a, '2026-12-10');
t(gleich([...s.melder].sort(), ['1/2', '2/1']), 'Melder seit Beginn', [...s.melder]);
t(gleich([...s.listen.netz], ['n2']) && gleich([...s.listen.sssaalinien], ['l2']), 'Listen seit Beginn', s.listen);
t(N.seitBeginn(a, '2026-12-21').melder.size === 0 && !N.seitBeginn(a, '2026-12-21').listen.netz, 'Import vor Beginn zählt nicht');
t(N.seitBeginn({ ...a, imp_1: { ...a.imp_1, zurueck: '2026-12-21' } }, '2026-12-10').melder.size === 0, 'zurückgeholter Import zählt nicht');
t(N.seitBeginn({}, '').melder.size === 0 && N.seitBeginn(null, 'x').melder.size === 0, 'ohne Angaben leer');
t(N.auftragsBeginn({ datum: '2026-12-20', verlauf: [{ zeit: '2026-12-12 08:00:00' }, { zeit: '2026-12-11 08:00:00' }] }, {}) === '2026-12-11 08:00:00', 'Beginn: erster Eintrag im Verlauf');
t(N.auftragsBeginn({ datum: '2026-12-20' }, {}) === '2026-12-20' && N.auftragsBeginn(null, { begonnen: '2026-12-30 09:00:00', datum: '2026-12-30' }) === '2026-12-30 09:00:00', 'Beginn: Datum des Auftrags, sonst der Vorgang');
{ // Seriennummern vor Beginn des Auftrags: ein Import an der Anlage nach Beginn überschreibt den Vergleich nicht
  const tA = [{ ring: '1', adresse: '1', mg: 1, nr: 1, seriennr: 'A1' }], tB = [{ ring: '1', adresse: '1', mg: 1, nr: 1, seriennr: 'B1' }], tC = [{ ring: '1', adresse: '1', mg: 1, nr: 1, seriennr: 'C1' }];
  const an = { teilnehmer: tC, imp_2: { zeit: '2026-12-22', stand: IS.standDavor({ teilnehmer: tB }, { teilnehmer: tC }) }, imp_1: { zeit: '2026-12-20', stand: IS.standDavor({ teilnehmer: tA }, { teilnehmer: tB }) } };
  t(N.ringlisteVor(an, '2026-12-10')[0].seriennr === 'A1' && N.ringlisteVor(an, '2026-12-21')[0].seriennr === 'B1' && N.ringlisteVor(an, '2026-12-23')[0].seriennr === 'C1', 'Ringliste vor Beginn', N.ringlisteVor(an, '2026-12-10'));
  t(N.ringlisteVor({ tn_1: tA }, 'x')[0].seriennr === 'A1' && N.ringlisteVor(null, '').length === 0, 'Ringliste je Ring, ohne Anlage leer');
}
console.log(`neuerkennung: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
