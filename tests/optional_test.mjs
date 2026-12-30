// Kennzeichnung freiwilliger Felder (web/js/optional.js): einmal je freiem Abschnitt bzw. Fenster, sonst am Feld
import { einteilung, optMarke } from '../web/js/optional.js';
let ok = 0, schlecht = 0; const t = (b, n, z = '') => { b ? ok++ : schlecht++; console.log(`${b ? 'ok     ' : 'FEHLER '} ${n}${b ? '' : ' ' + JSON.stringify(z)}`); };
const e = (L, m) => JSON.stringify(einteilung(L.map(([abschnitt, frei]) => ({ abschnitt, frei })), m));
const s = (alle, abschnitte, felder) => JSON.stringify({ alle, abschnitte, felder });
t(e([[0, false], [0, true], [1, true], [1, true]], true) === s(false, [1], [1]), 'gemischter Abschnitt: am Feld, freier Abschnitt: an der Überschrift', e([[0, false], [0, true], [1, true], [1, true]], true));
t(e([[-1, true], [-1, true]], true) === s(true, [], []), 'alles frei: einmal oben');
t(e([[-1, true]], true) === s(false, [], [0]), 'ein einzelnes Feld: am Feld');
t(e([[-1, false], [-1, true]], true) === s(false, [], [1]), 'ohne Überschrift: am Feld');
t(e([[0, false], [1, true], [1, true]], false) === s(false, [], [1, 2]), 'Schalter: an jedem Feld');
t(e([], true) === s(false, [], []), 'ohne Felder');
t(optMarke() === ' <small class="opt">optional</small>' && optMarke('leer: <1>') === ' <small class="opt">leer: &lt;1&gt;</small>', 'Zusatz und eigener Text (maskiert)');
console.log(`\n${ok} ok, ${schlecht} Fehler`); process.exit(schlecht ? 1 : 0);
