// Aufräumen (30.12.2026): Was ein Modul der Oberfläche nach außen gibt, wird auch verwendet – im Programm oder in einem Test.
// Gezählt wird der Name als ganzes Wort in web/js, web/*.html und tests; steht er nur an seiner eigenen Stelle, ist er übrig.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const B = join(dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, fehler = 0;
const t = (b, text, mehr) => { if (b) ok++; else { fehler++; console.log('FEHLER', text, mehr ?? ''); } };

const lies = (ordner, muster) => readdirSync(join(B, ordner)).filter(f => muster.test(f)).map(f => [ordner + '/' + f, readFileSync(join(B, ordner, f), 'utf8')]);
const MODULE = lies('web/js', /\.js$/);
const UEBRIGE = [...lies('web', /\.html$/), ...lies('tests', /\.(mjs|py)$/).filter(([f]) => !f.endsWith('unbenutzt_test.mjs'))];

// Vorkommen je Wort über alle Dateien
const ZAHL = new Map();
for (const [, s] of [...MODULE, ...UEBRIGE]) for (const w of s.match(/[A-Za-z_$][\w$]*/g) || []) ZAHL.set(w, (ZAHL.get(w) || 0) + 1);

const EXPORT = /^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm;
const LISTE = /^export\s*\{([^}]*)\}/gm;
const uebrig = [];
let anzahl = 0;
for (const [datei, s] of MODULE) {
  const namen = [...s.matchAll(EXPORT)].map(m => m[1]);
  for (const m of s.matchAll(LISTE)) for (const teil of m[1].split(',')) { const n = teil.trim().split(/\s+as\s+/).pop(); if (n) namen.push(n); }
  for (const n of namen) { anzahl++; if ((ZAHL.get(n) || 0) < 2) uebrig.push(datei.replace('web/js/', '') + ': ' + n); }
}
t(MODULE.length > 100 && anzahl > 1000, 'Module und ihre Ausgaben gefunden', [MODULE.length, anzahl]);
t(uebrig.length === 0, 'jede Ausgabe eines Moduls wird verwendet (sonst entfernen oder das „export“ weglassen)', uebrig);

console.log(`Unbenutztes: ${ok} bestanden, ${fehler} fehlgeschlagen`);
process.exit(fehler ? 1 : 0);
