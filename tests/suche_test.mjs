// Tests von web/js/suche.js (rein): Suche ab 2 Zeichen, Sammeln der Eingaben, Zeilen begrenzen (22.12.2026). Aufruf: node tests/suche_test.mjs
import { suchwort, tippen, ZEILEN, mehrZeilen } from '../web/js/suche.js';
let ok = 0, nok = 0;
const pruefe = (b, t, x) => { if (b) ok++; else { nok++; console.log('FEHLER:', t, x === undefined ? '' : JSON.stringify(x)); } };
const warte = ms => new Promise(r => setTimeout(r, ms));

pruefe(suchwort('') === '' && suchwort(null) === '' && suchwort('m') === '' && suchwort(' m ') === '', 'unter 2 Zeichen wird nicht gesucht');
pruefe(suchwort('mu') === 'mu' && suchwort(' Muster 5 ') === 'Muster 5' && suchwort('77') === '77', 'ab 2 Zeichen gilt der Text');

const Z = { suche: '' }; let n = 0; const los = () => n++;
const tipp = t => tippen(Z, t, los, 20);
tipp('m'); await warte(60);
pruefe(n === 0 && Z.suche === 'm', 'ein Zeichen: gemerkt, aber nicht gesucht', n);
tipp('mu'); tipp('mus'); tipp('must'); await warte(60);
pruefe(n === 1 && Z.suche === 'must', 'schnelles Tippen: eine Suche', n);
tipp('m'); await warte(60); pruefe(n === 2, 'zurück auf ein Zeichen: ganze Liste einmal neu', n);
tipp(''); await warte(60); pruefe(n === 2, 'geleert: Liste steht schon ganz', n);
tipp('ab'); await warte(60); tipp('abc'); tipp('ab'); await warte(60);
pruefe(n === 4, 'noch wartende Suche wird nicht verschluckt', n);
const Y = { suche: '' }; let m = 0; tippen(Y, 'xy', () => m++, 20); tipp('zz'); await warte(60);
pruefe(m === 1 && n === 5, 'zwei Suchfelder stören sich nicht', [m, n]);

pruefe(ZEILEN === 100, 'zuerst 100 Zeilen');
pruefe(mehrZeilen(100, 100, 'x', 'Anlagen') === '' && mehrZeilen(7, 100, 'x', 'Anlagen') === '', 'kein Knopf, wenn alles zu sehen ist');
const h = mehrZeilen(350, 100, 'ueMehr', 'Anlagen');
pruefe(h.includes('100 von 350 Anlagen') && h.includes('data-a="ueMehr"') && h.includes('weitere 100') && h.includes('alle anzeigen'), 'Knöpfe für weitere und alle', h);
pruefe(mehrZeilen(130, 100, 'x', 'Anlagen').includes('weitere 30') && !mehrZeilen(130, 100, 'x', 'Anlagen').includes('alle anzeigen'), 'Rest unter 100: ein Knopf genügt');
console.log(`Suche: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
