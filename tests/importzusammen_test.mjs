// Mehrere Import-Dateien zusammenführen (Lastenheft 16.12.2026, 4.2/4.3 F1). Aufruf: node tests/importzusammen_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url))), BSP = BASIS + '/tests/beispieldaten/';
const Z = await import(pathToFileURL(BASIS + '/web/js/importzusammen.js').href), D = await import(pathToFileURL(BASIS + '/web/js/datacenter.js').href), X = await import(pathToFileURL(BASIS + '/web/js/integralxml.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const dc = D.datacenterLesen(D.zeilenAusText(fs.readFileSync(BSP + 'hekatron_datacenter_bmz.csv', 'utf8'))), ix = X.integralLesen(fs.readFileSync(BSP + 'hekatron_teilnehmerdaten.xml', 'utf8'));
for (const x of ix.teilnehmer) if (x.ring === '2' && x.top === 2) x.mg = 6;   // Widerspruch: das DataCenter hat dort MG 5
const r = Z.importeZusammen([dc, ix]), T = r.P.teilnehmer;
const m = T.find(x => x.ring === '1' && x.top === 3);
t(m && m.ort === 'Flur EG West 1' && m.seriennr === '1000000101' && m.typ === 'MTD-533X-05' && /Seriennummer/.test(m.info), 'DataCenter + Integral: Teilnehmer mit Text und Seriennummer', m);
t(T.length === dc.teilnehmer.length + 0 || T.length === dc.teilnehmer.length + ix.teilnehmer.filter(x => !dc.teilnehmer.some(y => y.ring === x.ring && y.top === x.top)).length, 'keine doppelten Teilnehmer', [T.length, dc.teilnehmer.length]);
t(r.widersprueche.length === 1 && r.widersprueche[0].ort.includes('Ring 2') && r.widersprueche[0].ort.includes('2'), 'abweichende MG an gleicher Position → ein Widerspruch (nicht geraten)', r.widersprueche);
t(r.P.steuerungen.length === 4 && r.P.zentrale.typ && r.P.akku.ah === 44, 'Steuerungen, Zentrale und Akku aus dem DataCenter bleiben');
t(r.P.rows.length === dc.rows.length && /DataCenter/.test(r.P.fmt) && /Integral Analysis/.test(r.P.fmt), 'Melderliste aus der ausführlicheren Datei, Format nennt beide', r.P.fmt);
t(r.P.hin.some(h => /Widerspr/.test(h)), 'Widerspruch als Hinweis in der Vorschau');
// ohne Topologie: über MG/Nr
const a = { fmt: 'A', rows: [['MG'], ['1', '1']], teilnehmer: [{ zentrale: '1', ring: '1', mg: 1, nr: 1, ort: 'Flur', rolle: 'melder' }], hin: [], skip: [], mg: {} };
const b = { fmt: 'B', rows: [['MG']], teilnehmer: [{ zentrale: '1', ring: '1', mg: 1, nr: 1, seriennr: 'S9', rolle: 'melder' }], hin: [], skip: [], mg: {} };
const r2 = Z.importeZusammen([a, b]);
t(r2.P.teilnehmer.length === 1 && r2.P.teilnehmer[0].seriennr === 'S9' && r2.P.teilnehmer[0].ort === 'Flur', 'ohne Top-Adresse über MG/Nr', r2.P.teilnehmer);
t(Z.importeZusammen([a]).P === a, 'eine Datei: unverändert');
console.log(`Import zusammenführen: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
