// Reihenfolge-Abgleich Melderprüfung ↔ Ereignisspeicher (Spec 1.4). Aufruf: node tests/reihenfolge_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const R = await import(pathToFileURL(BASIS + '/web/js/reihenfolge.js').href);
const E = await import(pathToFileURL(BASIS + '/web/js/entwurf.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const st = r => r.zeilen.filter(z => z.abgehakt).map(z => z.s);
let r = R.reihenfolgeAbgleichen(['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'd']);
t(r.muster === 'gleich' && st(r).every(s => s === 'gleich') && r.versatz === 0, 'gleich', r);
r = R.reihenfolgeAbgleichen(['a', 'b', 'c', 'd'], ['a', 'c', 'b', 'd']);
t(r.muster === 'lokal' && r.zeilen[1].s === 'vertauscht' && r.zeilen[2].s === 'vertauscht' && r.zeilen[0].s === 'gleich' && r.zeilen[3].s === 'gleich', 'lokal vertauscht (Pos. 2 und 3)', r.zeilen);
r = R.reihenfolgeAbgleichen(['a', 'b', 'c', 'd', 'e'], ['x', 'a', 'b', 'c', 'd']);
t(r.muster === 'verschoben' && r.versatz === 1, 'verschoben um 1', r);
t(r.zeilen.some(z => z.speicher === 'x' && z.s === 'extra') && r.zeilen.some(z => z.abgehakt === 'e' && z.s === 'fehlt'), 'verschoben: x extra, e fehlt', r.zeilen);
r = R.reihenfolgeAbgleichen(['a', 'b', 'c', 'd', 'e'], ['a', 'b', 'x', 'y', 'z']);
t(r.muster === 'bruch' && r.zeilen.filter(z => z.abgehakt && z.pos >= 3).every(z => z.s === 'bruch') && r.zeilen[0].s === 'gleich', 'Bruch ab Position 3', r.zeilen);
r = R.reihenfolgeAbgleichen(['a', 'b', 'c', 'd'], ['a', 'b', 'd']);
t(r.zeilen.find(z => z.abgehakt === 'c').s === 'fehlt' && r.muster !== 'bruch', 'nicht ausgelöster Melder → fehlt', r);
r = R.reihenfolgeAbgleichen(['a', 'b'], ['a', 'q', 'b']);
t(r.zeilen.find(z => z.speicher === 'q' && !z.abgehakt)?.s === 'extra', 'nur ausgelöster Melder → extra', r.zeilen);
const ev = [{ ts: '2027-01-01 00:00:02', mg: 1, nr: 2 }, { ts: '2026-12-31 23:59:58', mg: 1, nr: 1 }, { ts: '2027-01-01 00:05:00', mg: 1, nr: 1 }, { ts: '2026-12-31 23:00:00', mg: 1, nr: 2 }];
const er = R.ersteAusloesungen(ev);
t(gleich(er.map(x => x.key), ['1/2', '1/1']) && er[0].ts === '2026-12-31 23:00:00' && er[1].ts === '2026-12-31 23:59:58', 'erste Auslösung je Melder, nach Zeit sortiert', er);
t(gleich(R.ersteAusloesungen([{ ts: '2027-01-01 00:00:02', mg: 1, nr: 2 }, { ts: '2026-12-31 23:59:58', mg: 1, nr: 1 }]).map(x => x.key), ['1/1', '1/2']), '23:59:58 vor 00:00:02 im neuen Jahr');
const v = R.verschiebungAnwenden(['a', 'b', 'c', 'd', 'e'], 1);
t(gleich(v.entfallen, ['e']) && gleich(v.liste, ['a', 'b', 'c', 'd']), 'verschiebungAnwenden: Melder ohne Gegenstück entfallen', v);
t(gleich(R.verschiebungAnwenden(['a', 'b', 'c'], -1).entfallen, ['a']), 'negativer Versatz');
t(gleich(E.unsichere({ u_1: { 3: true, 4: false }, u_2: { 1: true }, m_1: {} }).sort(), ['1/3', '2/1']), 'unsichere aus u_*');
// große Liste bleibt schnell
const A = Array.from({ length: 2000 }, (_, i) => 'k' + i), S = [...A]; [S[10], S[11]] = [S[11], S[10]];
const t0 = Date.now(); r = R.reihenfolgeAbgleichen(A, S); t(r.muster === 'lokal' && Date.now() - t0 < 2000, '2000 Melder unter 2 s', Date.now() - t0);
// Lastenheft 16.12.2026 (2.1, C1): Reihenfolge je Melder – Klickfolge, erste Auslösung, Bestätigung von Hand
{ const K = [{ mg: 1, nr: 1 }, { mg: 1, nr: 2 }, { mg: 2, nr: 1 }];   // A, B, C
  const EV = [{ mg: 1, nr: 2, ts: '2026-12-17 10:00:01' }, { mg: 1, nr: 1, ts: '2026-12-17 10:00:05' }, { mg: 1, nr: 1, ts: '2026-12-17 10:00:09' }, { mg: 2, nr: 1, ts: '2026-12-17 10:00:20' }];   // B, A, A, C
  const Z = R.reihenfolgeAbgleich(K, EV), z = k => Z.find(x => `${x.mg}/${x.nr}` === k);
  t(z('1/1').klick === 1 && z('1/1').ereignis === 2 && z('1/1').stand === 'abweichend', 'A: Klick 1 / Ereignis 2 → abweichend', z('1/1'));
  t(z('1/2').klick === 2 && z('1/2').ereignis === 1 && z('1/2').stand === 'abweichend', 'B: abweichend', z('1/2'));
  t(z('2/1').stand === 'bestaetigt' && z('2/1').quelle === 'ereignis', 'C: bestätigt aus dem Ereignisspeicher', z('2/1'));
  t(Z.length === 3 && !Z.some(x => x.mangel), 'zweite Auslösung von A zählt nicht, kein Ergebnis setzt einen Mangel');
  const O = R.reihenfolgeAbgleich(K, []);
  t(O.every(x => x.stand === 'offen' && x.ereignis === null) && O.map(x => x.klick).join() === '1,2,3', 'ohne Ereignisse: offen, Nummer der Klickfolge steht');
  const H = R.reihenfolgeAbgleich(K, [], { '1/1': { ts: 't', von: 'Ada', quelle: 'hand' }, '1/2': { ts: 't', von: 'Ada', quelle: 'hand' } });
  t(H.filter(x => x.stand === 'bestaetigt' && x.quelle === 'hand').length === 2, 'von Hand bestätigt (rb_<mg>_<nr>)');
  t(JSON.stringify(R.reihenfolgeZahlen(H)) === '{"bestaetigt":2,"abweichend":0,"offen":1}' && JSON.stringify(R.reihenfolgeZahlen(Z)) === '{"bestaetigt":1,"abweichend":2,"offen":0}', 'Zusammenfassung: bestätigt, abweichend, offen');
  const M = R.reihenfolgeAbgleich(K, EV, { '1/1': { quelle: 'hand' } });
  t(M.find(x => x.mg === 1 && x.nr === 1).stand === 'bestaetigt', 'Bestätigung von Hand gilt vor der Abweichung'); }
{ const E = { '1/2': { e: 'ok', pos: 2, ts: 'b' }, '1/1': { e: 'ok', pos: 1, ts: 'a' }, '2/1': { e: 'mangel', pos: 7, ts: 'c' }, '3/1': { e: '', pos: 3 } };
  t(R.klickfolge(E).map(x => `${x.mg}/${x.nr}`).join() === '1/1,1/2,2/1', 'Klickfolge aus pos (ohne zurückgesetzte Melder)', R.klickfolge(E));
  t(JSON.stringify(R.bestaetigungen({ rb_1_2: { ts: 't', von: 'Ada', quelle: 'hand' }, rb_3_4: null, x: 1 })) === '{"1/2":{"ts":"t","von":"Ada","quelle":"hand"}}', 'Bestätigungen aus den Feldern rb_<mg>_<nr>'); }
// Teil F (19.12.2026): Reihenfolge der Auslösung als einfache Liste unter der Melder-Matrix
{
  const Erg = { '1/3': { e: 'ok', pos: 1, ts: '2026-12-19 10:01:05' }, '1/1': { e: 'ok', pos: 2, ts: '2026-12-19 10:03:40' }, '2/1': { e: 'mangel', pos: 3, ts: '2026-12-19 10:07:00' }, '3/1': { e: '', pos: 4 } };
  const Rl = R.reihenfolgeAbgleich(R.klickfolge(Erg), [{ mg: 1, nr: 3, ts: 'a' }, { mg: 2, nr: 1, ts: 'b' }, { mg: 1, nr: 1, ts: 'c' }], {});
  const Li = R.reihenfolgeListe(Rl, Erg);
  t(Li.length === 3 && Li.map(x => x.nr).join() === '1,2,3' && Li.map(x => x.key).join() === '1/3,1/1,2/1', 'eine Zeile je angehaktem Melder, in der Reihenfolge des Anhakens', Li);
  t(Li[0].zeit === '10:01' && Li[0].datum === '2026-12-19' && Li[2].e === 'mangel' && Li[0].mg === 1 && Li[0].melder === 3, 'Zeile trägt Uhrzeit, Ergebnis, Meldegruppe und Melder', Li[0]);
  t(Li[0].stand === 'bestaetigt' && Li[1].stand === 'abweichend' && Li[1].ereignis === 3 && Li[1].abgleich === 'weicht ab – im Ereignisspeicher an Stelle 3' && Li[0].abgleich === 'stimmt mit dem Ereignisspeicher', 'Abgleich mit dem Ereignisspeicher je Zeile', Li.map(x => x.abgleich));
  const ohne = R.reihenfolgeListe(R.reihenfolgeAbgleich(R.klickfolge(Erg), [], { '1/3': { quelle: 'hand' } }), Erg);
  t(ohne[0].abgleich === 'von Hand bestätigt' && ohne[1].abgleich === 'noch nicht abgeglichen', 'ohne Ereignisspeicher: von Hand bestätigt bzw. noch nicht abgeglichen', ohne.map(x => x.abgleich));
  t(R.reihenfolgeListe([], {}).length === 0 && R.reihenfolgeListe(null).length === 0, 'leer ohne Klicks');
}
console.log(`Reihenfolge: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
