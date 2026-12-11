// Abhängige Auswahllisten: Hersteller → Typ (Wunsch 11.12.2026). Aufruf: node tests/listenwahl_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const W = await import(pathToFileURL(BASIS + '/web/js/listenwahl.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const G = [['Esser', ['IQ8-C', '8000']], ['Hekatron', ['Integral', 'BMC']], ['Notifier', ['NF-30', '8000']]];
t(W.werteNach(G, 'Hekatron').join() === 'Integral,BMC', 'Hekatron → nur Hekatron-Typen');
t(W.werteNach(G, '  hekatron ').join() === 'Integral,BMC', 'ohne Groß/Klein und Leerzeichen');
t(W.werteNach(G, '').join() === 'IQ8-C,8000,Integral,BMC,NF-30', 'ohne Hersteller: alle Typen, doppelte einmal');
t(W.werteNach(G, 'Unbekannt').join() === 'IQ8-C,8000,Integral,BMC,NF-30', 'unbekannter Hersteller: alle Typen');
t(W.werteNach([], 'x').length === 0 && W.werteNach(null, 'x').length === 0, 'leere Gruppen');
t(W.werteNach([{ n: 'Yuasa', t: [{ t: 'NP 7-12' }] }], 'Yuasa', { name: g => g.n, werte: g => g.t.map(x => x.t) }).join() === 'NP 7-12', 'andere Form der Gruppen (Akkuliste)');
console.log(`Listenwahl: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
