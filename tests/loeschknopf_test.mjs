// Lösch-Schaltflächen (Vorgabe 31.12.2026): jede Schaltfläche in Zeilen und Listen nutzt den Baustein „.b.loesch“ und nennt ihre Aktion.
import { readdirSync, readFileSync } from 'node:fs';
import * as LK from '../web/js/loeschknopf.js';
let n = 0, f = 0; const t = (ok, name, mehr = '') => { ok ? n++ : f++; console.log(ok ? 'ok  ' : 'FEHLER', name, ok ? '' : mehr); };
t(/class="b loesch" data-a="x" aria-label="Plan „A &amp; &lt;B&gt;“ löschen" title="Plan/.test(LK.loeschKnopf('data-a="x"', 'Plan „A & <B>“ löschen')) && /<svg aria-hidden="true"/.test(LK.loeschKnopf('', 'x')), 'loeschKnopf: Zeichen, Name, maskiert');
t(/>×<\/button>$/.test(LK.wegKnopf('', 'Zeile entfernen')), 'wegKnopf: ×');
const dir = new URL('../web/js/', import.meta.url), D = readdirSync(dir).filter(x => x.endsWith('.js') && x !== 'loeschknopf.js').map(x => [x, readFileSync(new URL(x, dir), 'utf8')]);
// × und ✕ stehen nur im Baustein. Ausnahmen: Fenster schließen, Feld leeren, Datei vor dem Hochladen aus der Auswahl nehmen
const FREI = /class="x"|swLeer|gzLeeren|class="ah-x"/, X = [], OHNE = [], ROT = [], LIT = [];
const KNOPF = /<button(?:\$\{(?:[^{}`]|\{[^{}]*\}|`[^`]*`)*\}|[^<>`$]|\$(?!\{))*>(?:[^<>`]*|\$\{PAPIERKORB\})<\/button>/g;
for (const [name, s] of D) {
  s.split('\n').forEach((z, i) => { if (/>(×|✕)<\/button>/.test(z)) for (const b of z.split('<button').slice(1).map(x => x.split('</button>')[0])) if (/>(×|✕)$/.test(b) && !/\bb loesch\b/.test(b) && !FREI.test(b)) X.push(`${name}:${i + 1}`); });
  if (/['"](×|✕)['"]/.test(s.replace(/\+ '×'/g, ''))) LIT.push(name);
  for (const [b] of s.matchAll(KNOPF)) {
    if (/\bb loesch\b/.test(b) && !(/aria-label="[^"]/.test(b) && /title="[^"]/.test(b))) OHNE.push(name + ' ' + b.slice(0, 90));
    if (/class="b (klein |mini )?gefahr"/.test(b) && /<button[^>]*(mini)/.test(b) && />(Löschen|Entfernen|löschen|entfernen)</.test(b)) ROT.push(name + ' ' + b.slice(0, 90));
    if (/class="b (mini|klein)"/.test(b) && />(Löschen|Entfernen|löschen|entfernen)</.test(b) && !/id="sigl"/.test(b)) ROT.push(name + ' ' + b.slice(0, 90));
  }
}
t(!LIT.length, 'kein × als Knopftext über Umwege', LIT.join(', ')); t(!X.length, '× nur im Baustein', X.join(', ')); t(!OHNE.length, 'jede Lösch-Schaltfläche nennt ihre Aktion', OHNE.join('\n')); t(!ROT.length, 'keine Textknöpfe „Löschen“ oder „Entfernen“ in Zeilen', ROT.join('\n'));
t(D.reduce((s, [, x]) => s + (x.match(/b loesch/g) || []).length, 0) >= 55, 'Fundstellen gelesen');
console.log(`${n} ok, ${f} Fehler`); process.exit(f ? 1 : 0);
