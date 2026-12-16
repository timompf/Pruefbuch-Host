// Zuordnung Hersteller → Wiki-Artikel der Import-Anleitung (Paket P3, rein). Aufruf: node tests/anleitung_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { anleitungFuer } = await import(pathToFileURL(BASIS + '/web/js/anleitung.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const ist = (h, m, soll) => { const r = anleitungFuer(h, m); t(r === soll, `${JSON.stringify(h)} / ${JSON.stringify(m)} → ${soll}`, r); };

// Hekatron; Securiton und Schrack laufen unter Hekatron (Vorgabe)
ist('Hekatron', 'Integral IP MXE', 'bedienung-import-hekatron');
ist('Hekatron Brandschutz GmbH', '', 'bedienung-import-hekatron');
ist('SECURITON', 'Integral', 'bedienung-import-hekatron');
ist('Schrack Seconet', 'Integral', 'bedienung-import-hekatron');
// Esser
ist('Esser', 'IQ8Control C', 'bedienung-import-esser');
ist('Novar GmbH a Honeywell Company (Esser)', '', 'bedienung-import-esser');
// Hertek
ist('Hertek', 'Penta', 'bedienung-import-hertek');
ist('  hertek  ', '', 'bedienung-import-hertek');
// Notifier: NF-Zentralen und INSPIRE (am Modell)
ist('Notifier', 'NF5000-PK', 'bedienung-import-notifier-nf');
ist('Notifier', '', 'bedienung-import-notifier-nf');
ist('Honeywell', 'NFS-Supra', 'bedienung-import-notifier-nf');
ist('Notifier', 'INSPIRE E10', 'bedienung-import-inspire');
ist('Honeywell Notifier', 'Inspire E15', 'bedienung-import-inspire');
// Unbekannt oder leer → Überblick
ist('Unbekannt GmbH', 'X', 'bedienung-import');
ist('', '', 'bedienung-import');
ist(undefined, undefined, 'bedienung-import');
ist(null, null, 'bedienung-import');
// Modell allein entscheidet nicht über den Hersteller
ist('Bosch', 'INSPIRE', 'bedienung-import');

// Eine Quelle: wiki.js definiert die Zuordnung nicht selbst, sondern reicht sie aus anleitung.js durch
import { readFileSync } from 'fs';
const W = readFileSync(path.join(BASIS, 'web/js/wiki.js'), 'utf8');
t(!/function anleitungFuer/.test(W) && /export \{[^}]*anleitungFuer[^}]*\} from '\.\/anleitung\.js'/.test(W), 'wiki.js reicht anleitungFuer aus anleitung.js durch');
t(!/^import /m.test(readFileSync(path.join(BASIS, 'web/js/anleitung.js'), 'utf8')), 'anleitung.js ohne Imports');

console.log(`anleitung: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
