// Fachlogik-Tests (Akku-Überbrückung, Akku- und Meldertausch, Datumsformate, Lebensdauer, Steuergruppen, Ruhestrom). Aufruf: node tests/fach_test.mjs
// Rechenlogik aus fach.js ohne Browser: Abhängigkeiten werden durch Platzhalter ersetzt
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let src = fs.readFileSync(BASIS + '/web/js/fach.js', 'utf8').replace(/^import .*$/gm, '');
const kern = fs.readFileSync(BASIS + '/web/js/kern.js', 'utf8');
const zahlSrc = kern.match(/export (const zahl[^\n]*|function zahl[\s\S]*?\n})/);
const pre = `const VG = {}; const hol = id => id === 'vorgaben' ? VG : null; const liste = () => []; const S = { benutzer: { rolle: 'Administrator' } };
const sortDe = (a, b) => String(a||'').localeCompare(String(b||'')); const klein = s => String(s||'').toLowerCase(); const heute = () => '2026-12-04';
const jahrVon = d => +String(d).slice(0,4); const quartalVon = d => Math.ceil(+String(d).slice(5,7)/3); const esc = s => s; const de = s => s;
${zahlSrc ? zahlSrc[0].replace(/^export /, '') : 'const zahl = v => parseFloat(String(v).replace(",", "."));'}
`;
const MOD = path.join(BASIS, 'tests', '.fach_mod.mjs'); fs.writeFileSync(MOD, pre + src + '\nexport { VG };');
globalThis.fetch = async () => ({ json: async () => JSON.parse(fs.readFileSync(BASIS + '/web/katalog.json', 'utf8')) });
const F = await import(pathToFileURL(MOD).href + '?' + Date.now()); await F.katalogLaden();
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x ?? ''); } };
// Akku: 2× 12 V 12 Ah an 24 V, Ruhestrom 200 mA, Alarm 800 mA, Faktor 1,25 → (12/1,25 − 0,4)/0,2 = 46 h
t(Math.abs(F.stunden({ ah: '12', anz: '2', ub: '24', ir: '200', ia: '800', bf: '1,25' }) - 46) < 1e-9, 'Überbrückung 24 V', F.stunden({ ah: '12', anz: '2', ub: '24', ir: '200', ia: '800', bf: '1,25' }));
t(Math.abs(F.stunden({ ah: '7,2', anz: '2', ub: '12', ir: '100', ia: '500', bf: '1,25' }) - (14.4/1.25-0.25)/0.1) < 1e-9, 'zwei parallel an 12 V');
t(F.stunden({ ah: '12', anz: '1', ub: '24', ir: '200' }) === 0, 'ein Akku an 24 V = keine Kapazität');
t(F.stunden({ ah: '12', anz: '2', ub: '24', ir: '0' }) === null, 'ohne Ruhestrom keine Rechnung');
t(Math.abs(F.stunden({ ah: '12', anz: '4', ub: '24', ir: '200', ia: '0' }) - 96) < 1e-9, 'zwei Stränge an 24 V');
// Akkutausch
t(F.tauschAm('2022-05-14') === '2026-05-14', 'Tausch ISO', F.tauschAm('2022-05-14'));
t(F.tauschAm('14.05.2022') === '2026-05-14', 'Tausch deutsches Datum', F.tauschAm('14.05.2022'));
t(F.tauschAm('05/2022') === '2026-05-01', 'Tausch MM/JJJJ');
t(F.tauschAm('05.22') === '2026-05-01', 'Tausch MM.JJ');
t(F.tauschAm('2022') === '2026-12-31', 'Tausch nur Jahr');
t(F.tauschAm('') === '' && F.tauschAm('unbekannt') === '', 'Tausch ohne Angabe');
F.VG.akkuJahre = 5; t(F.tauschAm('2022-05-14') === '2027-05-14', 'Akkujahre aus Vorgaben'); delete F.VG.akkuJahre;
t(F.akkuFaellig({ einbau: '2022-12-04' }, '2026-12-04') && !F.akkuFaellig({ einbau: '2022-12-05' }, '2026-12-04'), 'Fälligkeit taggenau');
// Melder
t(F.melderTausch('05.2017', 8) === '2025-05-01', 'Meldertausch MM.JJJJ');
t(F.melderTausch('2017', 8) === '2025-12-31', 'Meldertausch Jahr');
t(F.melderTausch('2017', 0) === '', 'ohne Frist kein Tausch');
t(F.alterJahr('05.19') === 2019 && F.alterJahr('2019') === 2019 && F.alterJahr('14.05.2019') === 2019 && F.alterJahr('2019-05-01') === 2019, 'Melderalter-Formate');
t(F.alterJahr('7') === new Date().getFullYear() - 7, 'Alter in Jahren');
t(F.alterJahr('13/2019') === null, 'Monat 13 ungültig');
t(F.grenzeMG({ typ: 'hand' }) === 10 && F.grenzeMG({ typ: 'auto' }) === 32, 'Gruppengrenzen 10/32');
// Lebensdauer aus Vorgaben
t(F.fristVon({ art: 'ORM' }, {}, null) === 8 && F.fristVon({ frist: '6', art: 'ORM' }, {}, null) === 6 && F.fristVon({ art: 'XYZ' }, {}, null) === 0, 'Austauschfrist');
F.VG.lebensdauer = [{ typ: 'ORM', her: 'Esser', j: 10 }, { typ: 'ORM', her: '', j: 8 }];
t(F.fristVon({ art: 'orm' }, { hersteller: 'esser' }, null) === 10 && F.fristVon({ art: 'ORM' }, { hersteller: 'Hekatron' }, null) === 8, 'Hersteller vor allgemein');
// Steuergruppen
t(F.steuerEinheiten({ anz: '3', orte: 'A\nB' }).map(x => x.ort).join('|') === 'A|B|', 'Einheiten mit Orten');
t(F.steuerEinheiten({ anz: '0' }).length === 1 && F.steuerEinheiten({ anz: '9999' }).length === 200, 'Einheiten begrenzt');
// Ruhestrom-Abweichung
t(F.netzAbweichung({ ref: { ir: '100' } }, { ir: '121' }).includes('21 %') && F.netzAbweichung({ ref: { ir: '100' } }, { ir: '119' }) === '', '20-%-Grenze');
t(F.netzAbweichung({ ref: { ir: '0' } }, { ir: '50' }) === '', 'Referenz 0 ohne Division');
console.log(`Fachlogik: ${ok} bestanden, ${nok} fehlgeschlagen`);
fs.unlinkSync(MOD);
process.exit(nok ? 1 : 0);
