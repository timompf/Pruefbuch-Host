// Serientermine 1.9.0 (Spec B5): Vorkommen, Grenzen, Teilen. Aufruf: node tests/serie_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const R = await import(pathToFileURL(BASIS + '/web/js/serie.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const wirft = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };
const j = x => x.join(' ');
t(j(R.vorkommen({ art: 'taeglich', ende: { anzahl: 3 } }, '2026-12-30')) === '2026-12-30 2026-12-31 2027-01-01', 'täglich, über Jahreswechsel');
t(j(R.vorkommen({ art: 'woechentlich', tage: [1, 4], ende: { datum: '2027-01-08' } }, '2026-12-29')) === '2026-12-31 2027-01-04 2027-01-07', 'wöchentlich Mo+Do ab Dienstag, Ende inklusive', R.vorkommen({ art: 'woechentlich', tage: [1, 4], ende: { datum: '2027-01-08' } }, '2026-12-29'));
t(j(R.vorkommen({ art: 'woechentlich', ende: { anzahl: 2 } }, '2026-12-10')) === '2026-12-10 2026-12-17', 'wöchentlich ohne Wochentage: Wochentag des Starts');
t(j(R.vorkommen({ art: 'nwochen', n: 2, tage: [3], ende: { anzahl: 3 } }, '2026-12-07')) === '2026-12-09 2026-12-23 2027-01-06', 'alle 2 Wochen mittwochs', R.vorkommen({ art: 'nwochen', n: 2, tage: [3], ende: { anzahl: 3 } }, '2026-12-07'));
t(j(R.vorkommen({ art: 'monatlich', ende: { anzahl: 4 } }, '2027-01-31')) === '2027-01-31 2027-03-31 2027-05-31 2027-07-31', 'monatlich am 31.: kürzere Monate entfallen (bestätigt)', R.vorkommen({ art: 'monatlich', ende: { anzahl: 4 } }, '2027-01-31'));
t(j(R.vorkommen({ art: 'monatlich', ende: { datum: '2027-03-15' } }, '2027-01-15')) === '2027-01-15 2027-02-15 2027-03-15', 'monatlich bis Datum');
t(wirft(() => R.vorkommen({ art: 'taeglich', ende: {} }, '2026-12-10'), /Ende/), 'Ende Pflicht');
t(wirft(() => R.vorkommen({ art: 'taeglich', ende: { anzahl: 367 } }, '2026-12-10'), /366/), 'höchstens 366 Vorkommen');
t(R.vorkommen({ art: 'taeglich', ende: { anzahl: 366 } }, '2026-12-10').length === 366, '366 erlaubt');
t(wirft(() => R.vorkommen({ art: 'woechentlich', ende: { datum: '2028-12-11' } }, '2026-12-10'), /2 Jahre/), 'höchstens 2 Jahre');
t(R.vorkommen({ art: 'woechentlich', ende: { datum: '2028-12-10' } }, '2026-12-10').length === 105, 'genau 2 Jahre erlaubt');
t(wirft(() => R.vorkommen({ art: 'nwochen', n: 0, ende: { anzahl: 2 } }, '2026-12-10'), /Wochen/) && wirft(() => R.vorkommen({ art: 'quatsch', ende: { anzahl: 2 } }, '2026-12-10'), /Regel/), 'ungültige Regel');
t(wirft(() => R.vorkommen({ art: 'taeglich', ende: { datum: '2026-12-01' } }, '2026-12-10'), /Ende/), 'Ende vor Beginn');
t(j(R.vorkommen({ art: 'taeglich', ende: { anzahl: 4 } }, '2026-12-10', ['2026-12-11'])) === '2026-12-10 2026-12-12 2026-12-13', 'abgesagte Vorkommen zählen mit (Ende bleibt), werden aber nicht erzeugt');
// Teilen „dieser und alle folgenden“: erledigte und einzeln geänderte Vorkommen bleiben, nichts doppelt
const serie = { id: 's1', regel: { art: 'woechentlich', ende: { anzahl: 5 } }, ab: '2026-12-01', zweck: 'Montage' };
const T = R.vorkommen(serie.regel, serie.ab).map((d, i) => ({ id: 't' + i, serie: 's1', datum: d, serieDatum: d }));
T[3].erledigt = true; T[2].ausnahme = true; T[2].datum = '2026-12-16';
const neu = { art: 'woechentlich', tage: [5], ende: { datum: '2027-01-08' } };
const s = R.serieTeilen(serie, T, '2026-12-15', neu);
t(s.alteSerie.regel.ende.datum === '2026-12-14' && s.alteSerie.regel.ende.anzahl === undefined, 'alte Serie endet am Vortag', s.alteSerie);
t(s.neueSerie.ab === '2026-12-15' && s.neueSerie.regel.tage[0] === 5 && s.neueSerie.zweck === 'Montage' && !s.neueSerie.id, 'neue Serie ab dem Datum, übernimmt Felder', s.neueSerie);
t(j(s.loeschen) === 't4', 'nur offene, nicht geänderte Vorkommen ab dem Datum entfallen', s.loeschen);
t(j(s.anlegen) === '2026-12-18 2026-12-25 2027-01-01 2027-01-08', 'neue Vorkommen', s.anlegen);

const s2 = R.serieTeilen(serie, T, '2026-12-15', null);
t(j(s2.anlegen) === '2026-12-29' && j(s2.loeschen) === 't4', 'ohne neue Regel: alte Regel ab dem Datum, ohne Doppel zu erledigt/geändert', s2);
t(R.auslassFeld('2026-12-11') === 'al_20261211' && j(R.ausgelassen({ al_20261211: true, al_20261218: false, x: 1 })) === '2026-12-11', 'abgesagte Vorkommen je Feld');
{ const se = { id: 's2', regel: { art: 'woechentlich', tage: [1, 4], ende: { anzahl: 4 } }, ab: '2027-01-04' };
  const r = R.serieTeilen(se, [], '2027-01-04', null, ['2027-01-14']);
  t(j(r.anlegen) === '2027-01-04 2027-01-07 2027-01-11', 'Teilen nach Absage: Serie endet wie vorher, kein Ersatztermin', r.anlegen); }
// Abschlussprüfung I1: „dieser und alle folgenden“ mit neuem Datum – Wochentag wandert mit, nichts doppelt, nichts verloren; gebliebene Vorkommen hängen an der neuen Serie
{ const se = { id: 's3', regel: { art: 'woechentlich', tage: [1], ende: { anzahl: 6 } }, ab: '2027-01-04' };
  const T3 = R.vorkommen(se.regel, se.ab).map((d, i) => ({ id: 'v' + i, serie: 's3', datum: d, serieDatum: d }));
  T3[4].ausnahme = true; T3[4].datum = '2027-02-02';
  const r = R.serieTeilen(se, T3, '2027-01-18', null, [], { neuAb: '2027-01-20', ohne: 'v2' });
  t(j(r.loeschen) === 'v2 v3 v5' && j(r.anlegen) === '2027-01-20 2027-01-27 2027-02-10', 'verschoben: Termine der neuen Serie ohne Doppel zur Ausnahme', [r.loeschen, r.anlegen]);
  t(JSON.stringify(r.umhaengen) === '[{"id":"v4","serieDatum":"2027-02-03"}]' && r.neueSerie.regel.tage[0] === 3 && r.neueSerie.ab === '2027-01-20' && r.neueSerie.regel.ende.datum === '2027-02-10', 'Ausnahme hängt an der neuen Serie, Wochentag und Ende verschoben', [r.umhaengen, r.neueSerie]);
  const r2 = R.serieTeilen(se, T3, '2027-01-18', null);
  t(JSON.stringify(r2.umhaengen) === '[{"id":"v4","serieDatum":"2027-02-01"}]', 'ohne neues Datum: gebliebene Vorkommen hängen ebenfalls um', r2.umhaengen);
  t(j(R.vorkommen({ art: 'woechentlich', tage: [0, 8, 2], ende: { anzahl: 2 } }, '2027-01-04')) === '2027-01-05 2027-01-12', 'ungültige Wochentage verworfen'); }
console.log(`Serien: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
