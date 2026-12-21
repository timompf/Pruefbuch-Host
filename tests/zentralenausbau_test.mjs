// Import & Zentrale (Plan 20.12.2026, Task 2): Katalogstatus, Zentrale aus Baugruppen, Hauptzentrale, Netzteilbedarf, Akkus. Aufruf: node tests/zentralenausbau_test.mjs
import path from 'path'; import { readFileSync } from 'fs'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const Z = await import(pathToFileURL(BASIS + '/web/js/zentralenausbau.js').href), G = await import(pathToFileURL(BASIS + '/web/js/geraete.js').href);
const K = JSON.parse(readFileSync(BASIS + '/web/geraetetypen.json', 'utf8')), zu = e => G.artikelZuordnen(e, K);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

// katalogStatus
t(Z.katalogStatus({ marke: 'Hekatron', typ: 'B9-PSU' }, zu).status === 'ok', 'Typ gefunden → ok');
t(Z.katalogStatus({ marke: 'Hekatron', typ: 'B9-NET-FX4', artnr: '20-1000030-01-01' }, zu).status === 'unsicher', 'Art.-Nr. und Typ widersprechen sich → unsicher');
t(Z.katalogStatus({ marke: 'Hekatron', typ: 'B9-NET-FX4', artnr: '20-1000030-01-01' }, zu).typ?.typ === 'B9-NET-FX4', 'bei Widerspruch gilt die Kurzbezeichnung');
t(Z.katalogStatus({ marke: 'Hekatron', typ: 'B5-MCUA' }, zu).status === 'unsicher', 'Katalogeintrag mit unsicher → unsicher');
t(Z.katalogStatus({ marke: 'Esser', typ: '12 Relais' }, zu).status === 'ok', 'Synonym → ok');
t(Z.katalogStatus({ marke: 'Esser', typ: 'Gibtsnicht 9000' }, zu).status === 'fehlt' && Z.katalogStatus({ marke: 'Esser', typ: 'Gibtsnicht 9000' }, zu).typ === null, 'unbekannt → fehlt');
t(Z.katalogStatus({}, zu).status === 'fehlt', 'leer → fehlt');

// zentraleAusBaugruppen
const r1 = Z.zentraleAusBaugruppen([{ typ: 'B9-PSU' }, { typ: 'B9-BCU-X2' }], K, zu);
t(r1?.marke === 'Hekatron' && r1?.typ === 'Integral EvoxX CX' && r1?.akku?.ah === 18, 'B9-BCU-X2 → Integral EvoxX CX', r1);
t(Z.zentraleAusBaugruppen([{ typ: 'B9-BCU-X1F' }], K, zu)?.typ === 'Integral EvoxX CX', 'B9-BCU-X1F → Integral EvoxX CX (CA ist eine Teilzentrale der CX)');
t(Z.zentraleAusBaugruppen([{ typ: 'B8-MCU' }], K, zu)?.typ === 'Integral EvoxX MX', 'B8-MCU → Integral EvoxX MX');
t(Z.zentraleAusBaugruppen([{ typ: 'B8-DXI2' }], K, zu) === null, 'ohne CPU → null');

// hauptzentraleVorschlag
t(Z.hauptzentraleVorschlag([{ nr: '1' }, { nr: '2', fbf: true }]) === '2', 'Zentrale mit FBF');
t(Z.hauptzentraleVorschlag([{ nr: '2' }, { nr: '10' }, { nr: '1' }]) === '1', 'ohne FBF: kleinste Nummer');
t(Z.hauptzentraleVorschlag([{ nr: '1' }, { nr: '2' }], [{ kat: 'fwp', unterart: 'ÜE', znr: '2' }]) === '2', 'ÜE an Zentrale 2');
t(Z.hauptzentraleVorschlag([]) === null, 'keine Zentrale → null');

// netzteilBedarf
const B = Z.netzteilBedarf([{ zentrale: '1', ring: '133', adresse: '2', typ: '4Gr/2Rel' }, { zentrale: '1', ring: '133', adresse: '6', typ: 'O2T' }, { zentrale: '1', ring: '131', adresse: '9', typ: 'Alarm.' }], 'Esser', zu);
t(B.length === 2 && B[0].adresse === '2' && B[0].grund === 'Fremdversorgung' && B[1].typ === 'Alarm.', 'Koppler mit Fremdversorgung', B);
t(Z.netzteilBedarf(null, 'Esser', zu).length === 0, 'ohne Teilnehmer leer');
{ const TN = [{ zentrale: '1', ring: '131', adresse: '9', typ: 'Alarm.' }, { zentrale: '1', ring: '131', adresse: '12', typ: 'Alarm.' }];
  const B2 = Z.netzteilBedarf(TN, 'Esser', zu, [{ ort: 'UV', modul: 'tn_1_131#9' }]);
  t(B2.length === 1 && B2[0].adresse === '12', 'Koppler mit Netzteil am Modul → kein Bedarf', B2); }

// akkuVorbelegung
t(JSON.stringify(Z.akkuVorbelegung('B9-X2-2', K)) === '{"anz":2,"ah":18}', 'Akkus EvoxX C');
t(Z.akkuVorbelegung('IQ8Control M', K) === null, 'ohne Angabe → null');
{ const Zx = Z.zentraleAusBaugruppen([{ marke: 'Hekatron', typ: 'B9-BCU-X2', artnr: '20-1100004-01-01' }], K, zu);
  t(Zx?.typ === 'Integral EvoxX CX', 'Art.-Nr. widerspricht dem Typ (B6-Nummer an B9-BCU-X2) → Typ gilt', Zx); }
// zentraleTyp: Teilzentrale, Generation oder Text aus Exporten → Zentrale des Katalogs
{ const zt = e => Z.zentraleTyp(e, K, zu)?.typ;
  t(zt({ marke: 'Hekatron', typ: 'B9-X2-2' }) === 'Integral EvoxX CX', 'Teilzentrale B9-X2-2 → EvoxX CX');
  t(zt({ marke: 'Hekatron', typ: 'Integral EvoxX MF - B8-SCU-C' }) === 'Integral EvoxX MX', 'DataCenter-Text EvoxX MF → EvoxX MX');
  t(zt({ marke: 'Hekatron', typ: 'Integral IP CXF' }) === 'Integral CX' && zt({ marke: 'Hekatron', typ: 'Integral BX' }) === 'Integral BX', 'Integral IP CXF → Integral CX');
  t(zt({ marke: 'Hekatron', typ: 'Integral EvoxX MX' }) === 'Integral EvoxX MX' && zt({ marke: 'Hekatron', typ: 'Unbekannt' }) === undefined, 'Zentrale bleibt; Unbekanntes → nichts'); }
console.log(`zentralenausbau: ${ok} ok, ${nok} Fehler`);
if (nok) process.exit(1);
