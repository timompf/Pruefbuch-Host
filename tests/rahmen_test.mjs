// Herkunft einer Editor-Ansicht (?zurueck=) – Liste 15.12.2026, P1.5 A4. Aufruf: node tests/rahmen_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const R = await import(pathToFileURL(BASIS + '/web/js/rahmen.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
let r = R.herkunftAnhaengen('d1', '#/anlage/a&b+c/x');
t(r === '#/dokument/d1?zurueck=' + encodeURIComponent('#/anlage/a&b+c/x'), 'herkunftAnhaengen: Adresse mit encodeURIComponent', r);
r = R.herkunftLesen(R.herkunftAnhaengen('d1', '#/anlage/a&b+c/x'));
t(r === '#/anlage/a&b+c/x', '&, / und + bleiben erhalten', r);
r = R.herkunftLesen('#/dokument/d1?zurueck=%E0');
t(r === '', 'fehlerhaftes % → leer statt URIError', r);
t(R.herkunftLesen('#/dokument/d1') === '' && R.herkunftLesen('') === '' && R.herkunftLesen() === '', 'ohne Herkunft → leer');
r = R.herkunftLesen('#/plan/p1?vorgang=v1&zurueck=' + encodeURIComponent('#/auftrag/a1/phase-v1') + '&melder=x');
t(r === '#/auftrag/a1/phase-v1', 'zurueck zwischen anderen Angaben (Plan)', r);
r = R.herkunftLesen('#/plan/p1?melder=1%2F2&zurueck=%23%2Fibn%2Fp%2Fdokumentation');
t(r === '#/ibn/p/dokumentation', 'zurueck nach anderer Angabe', r);
t(R.herkunftLesen('#/plan/p1?xzurueck=%23%2Fanlage%2Fa') === '', 'nur der Name „zurueck“ zählt');
t(R.herkunft(R.herkunftLesen(R.herkunftAnhaengen('d1', '#/ibn/p1/dokumentation'))).art === 'ibn', 'Rundweg mit herkunft()');
console.log(`rahmen_test: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
