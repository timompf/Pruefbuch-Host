// Katalog der IBN: Anzahlpunkte aus der Melder-Matrix, Schallpunkte aus den Messungen (Freigabe der Streichliste 10.12.2026).
// Aufruf: node tests/katalogauto_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const K = await import(pathToFileURL(BASIS + '/web/js/katalogauto.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const z = (typ, ab, x) => K.zuordnung(typ, ab, x);
// Zuordnung
t(z('BMA', 'melder', ['m08', 'Funktionsprüfung Handfeuermelder', 'a']).art === 'matrix' && z('BMA', 'melder', ['m08', 'x', 'a']).codes.join() === 'DKM', 'BMA m08 → Handfeuermelder');
t(z('BMA', 'melder', ['m11', 'Funktionsprüfung Wärmemelder', 'a']).codes.join() === 'T,TDM,TMM', 'BMA m11 → alle Wärmemelder');
t(z('BMA', 'melder', ['m15', 'Funktionsprüfung Sprinklerkontakte', 'a']).art === 'matrix' && z('BMA', 'melder', ['m15', 'x', 'a']).codes.length === 0, 'BMA m15 ohne eindeutigen Meldertyp: Haken vorhanden, nur von Hand');
t(z('EMA', 'melder', ['m02', 'Funktionsprüfung Magnetkontakte', 'a']).muster.test('Magnetkontakt Tür') && !z('EMA', 'melder', ['m02', 'Funktionsprüfung Magnetkontakte', 'a']).muster.test('Riegelkontakt'), 'EMA: Meldertyp aus dem Text des Punkts');
t(z('BMA', 'melder', ['m01', 'Melder montiert', 'p']) === null && z('SAA', 'lautsprecher', ['ls06', 'Funktionsprüfung Wandlautsprecher', 'a']) === null, 'andere Punkte unverändert');
t(z('BMA', 'alarm', ['a03', 'x', 'p']).art === 'schall' && z('SAA', 'mess', ['sm5', 'x', 'w']).regel === 'stipa_min' && z('SAA', 'mess', ['sm6', 'x', 'w']).regel === '', 'Schallpunkte (sm6 ohne Kreisangabe nur von Hand)');
t(K.schallAbschnittLeer({ id: 'mess', p: [['sm1'], ['sm6']] }, 'SAA') && !K.schallAbschnittLeer({ id: 'alarm', p: [['a01'], ['a02']] }, 'BMA'), 'Abschnitt nur aus Schallpunkten entfällt in den Prüfpunkten');
// Werte aus der Matrix
const M = [{ key: '1/1', art: 'DKM' }, { key: '1/2', art: 'DKM' }, { key: '2/1', art: 'ORM' }];
t(JSON.stringify(K.matrixWert({ codes: ['DKM'] }, M, { '1/1': { e: 'ok' }, '1/2': { e: 'ok' } })) === '{"anz":"2","e":"OK"}', 'alle geprüft → Anzahl und OK');
t(JSON.stringify(K.matrixWert({ codes: ['DKM'] }, M, { '1/1': { e: 'ok' }, '1/2': { e: 'mangel' } })) === '{"anz":"2","e":"Nicht OK"}', 'Mangel → Nicht OK');
t(JSON.stringify(K.matrixWert({ codes: ['DKM'] }, M, { '1/1': { e: 'ok' } })) === '{"anz":"2","e":""}', 'noch offen → ohne Ergebnis');
t(JSON.stringify(K.matrixWert({ codes: ['DKM'] }, M, { '1/1': { e: 'ok' }, '1/2': { e: 'np' } })) === '{"anz":"2","e":"OK"}', 'nicht prüfpflichtig zählt nicht als offen');
t(K.matrixWert({ codes: ['LRM'] }, M, {}) === null && K.matrixWert({ codes: [] }, M, {}) === null, 'kein Melder dieses Typs → kein Wert (von Hand)');
t(JSON.stringify(K.matrixWert({ codes: [], muster: /magnetkontakt/i }, [{ key: '1', art: 'Magnetkontakt' }, { key: '2', art: 'Bewegungsmelder' }], { 1: { e: 'ok' } })) === '{"anz":"1","e":"OK"}', 'EMA über den Namen');
// Werte aus den Messungen
const S = [{ nr: 1, ruhe: 50, alarm: 72 }, { nr: 2, ruhe: 40, alarm: 80, schlaf: true }], S2 = [{ nr: 1, ruhe: 66, alarm: 70 }, { nr: 2, alarm: 70, schlaf: true }];
t(K.schallWert('schall_durchgefuehrt', S, []).e === 'OK' && K.schallWert('schall_durchgefuehrt', [], []) === null, 'Schallmessung durchgeführt');
t(K.schallWert('schall_grenzen', S, []).e === 'OK' && K.schallWert('schall_grenzen', S2, []).e === 'Nicht OK' && /2/.test(K.schallWert('schall_grenzen', S2, []).bem), 'Grenzen 65/75/120 dB(A), Punkt im Hinweis');
t(K.schallWert('schall_abstand', S, []).e === 'OK' && K.schallWert('schall_abstand', S2, []).e === 'Nicht OK', '10 dB über Ruhepegel');
t(K.schallWert('schall_75', S, []).e === 'Nicht OK' && K.schallWert('schall_75', [{ alarm: 76 }], []).e === 'OK', 'über 75 dB(A)');
t(K.schallWert('stipa_durchgefuehrt', [], [{ sti: '0,6' }]).e === 'OK' && K.schallWert('stipa_min', [], [{ sti: '0,62' }, { sti: 0.48 }]).wert === '0,48', 'STIPA durchgeführt, kleinster Wert');
t(K.schallWert('stipa_min', [], []) === null && K.schallWert('', S, []) === null, 'ohne Messung bzw. ohne Regel kein Wert');
t(K.schallWert('schall_abstand', [{ nr: '3', ruhe: 58, alarm: 66, ueberschrieben: true, bem: 'Maschinen aus' }], []).e === 'OK' && K.schallWert('schall_abstand', [{ nr: '3', ruhe: 58, alarm: 66, ueberschrieben: true }], []).e === 'Nicht OK', 'überschriebener Messpunkt (mit Bemerkung) gilt als bestanden');
console.log(`Katalog automatisch: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
