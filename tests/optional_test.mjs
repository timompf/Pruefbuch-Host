// Kennzeichnung freiwilliger Felder (web/js/optional.js); das Setzen in den Fenstern prüft tests/browser_pflichtfelder.py
import { optMarke, NEBENSACHE } from '../web/js/optional.js';
let ok = 0, schlecht = 0; const t = (b, n, z = '') => { b ? ok++ : schlecht++; console.log(`${b ? 'ok     ' : 'FEHLER '} ${n}${b ? '' : ' ' + JSON.stringify(z)}`); };
t(optMarke() === ' <small class="opt">optional</small>', 'Zusatz „optional“', optMarke());
t(optMarke('leer: <1>') === ' <small class="opt">leer: &lt;1&gt;</small>', 'eigener Text (maskiert)', optMarke('leer: <1>'));
t(NEBENSACHE.has('Bemerkung') && NEBENSACHE.has('Kürzel'), 'Nebensächliches ist eingestuft');
t(!['Akku-Hersteller', 'Akkutyp', 'Hersteller', 'Typ', 'Seriennummer', 'Standort', 'Telefon', 'Techniker', 'Einbaudatum'].some(x => NEBENSACHE.has(x)), 'Akkudaten, Gerätedaten, Techniker sollten hinein: nie „optional“');
console.log(`\n${ok} ok, ${schlecht} Fehler`); process.exit(schlecht ? 1 : 0);
