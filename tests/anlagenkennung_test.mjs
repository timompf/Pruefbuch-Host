// QR-Anlagenkennung: Inhalt des QR-Codes und Erkennen gescannter Texte. Aufruf: node tests/anlagenkennung_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const K = await import(pathToFileURL(BASIS + '/web/js/anlagenkennung.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const k = 'ABCDEFGHJKLMNPQR';
t(K.qrInhalt(k) === k, 'QR-Code enthält nur die Kennung, keinen Link', K.qrInhalt(k));
t(K.kennungAus(k) === k && K.kennungAus(' ' + k.toLowerCase() + ' ') === k, 'reine Kennung (auch klein, mit Leerzeichen)');
t(K.kennungAus('https://server:8443/#/qr/' + k) === k && K.kennungAus('http://192.168.1.5:8000/index.html#/qr/' + k) === k, 'alte Codes mit Link werden weiter erkannt');
t(K.kennungAus('BMASB:' + k) === k && K.kennungAus('altschild://a/' + k) === k && K.kennungAus('anlagenschildalt://a/' + k) === k, 'alte Codes BMASB: und …://a/ (auch mit langem Vorsatz)');
t(K.kennungAus('ABC') === '' && K.kennungAus('') === '' && K.kennungAus(null) === '' && K.kennungAus('ABCDEFGHJKLMNPQRS') === '', 'keine Kennung');
t(K.istKennung(k) && !K.istKennung('abc') && !K.istKennung(undefined), 'istKennung');
console.log(`Anlagenkennung: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
