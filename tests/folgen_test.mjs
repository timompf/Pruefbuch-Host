// Knappe Folgen-Listen („Das passiert“, Rückfragen; Auftrag 29.12.2026). Aufruf: node tests/folgen_test.mjs
import { pathToFileURL } from 'url'; import { fileURLToPath } from 'url'; import path from 'path';
const BASIS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const F = await import(pathToFileURL(BASIS + '/web/js/folgen.js').href);
let ok = 0, fehler = 0;
const pruefe = (b, was, ist) => { if (b) ok++; else { fehler++; console.log('FEHLER:', was, ist === undefined ? '' : JSON.stringify(ist)); } };

const Z = F.ordnen([['achtung', 'Prüfen', 'Freigaben'], ['geht', 'Geht über', '1 Objekt'], ['plus', 'Ergänzt', 'Telefon'], ['plus', 'Ergänzt', 'E-Mail'], null, false, ['plus', 'Ergänzt', '']]);
pruefe(Z.length === 3 && Z[1].werte.length === 2, 'gleiches Stichwort steht nur einmal, Leeres entfällt', Z);
pruefe(Z.at(-1).art === 'achtung', 'Warnungen stehen am Schluss', Z.map(z => z.art));
const h = F.folgenHtml([['weg', 'Aus<b>', '„A&B“', '3 <i>']], 'x-y');
pruefe(h.includes('id="x-y"') && h.includes('Aus&lt;b&gt;') && h.includes('A&amp;B') && h.includes('3 &lt;i&gt;'), 'alle Texte maskiert', h);
pruefe(h.includes('aria-hidden="true"'), 'Zeichen nur zur Zierde, das Stichwort trägt die Aussage');
pruefe(F.ordnen([['achtung', 'Danach', 'c'], ['ok', 'Jetzt', 'b'], ['vorher', 'Vorher', 'a']]).map(z => z.kopf).join() === 'Vorher,Jetzt,Danach', 'zeitliche Reihenfolge: vorher, jetzt, danach');
const s = F.folgenHtml([['schritt', 'Senden', 'a'], ['schritt', 'Leeren', 'b']]); pruefe(/>1<\/span><b>Senden/.test(s) && />2<\/span><b>Leeren/.test(s), 'fester Ablauf ist nummeriert', s);
pruefe(F.folgenHtml([['weg', 'Fertig', 'A', 'B']]).includes('A <small>B</small>'), 'Zusatz als eigenes Element (steht darunter)');
const m = F.folgenHtml([['geht', 'Wird übertragen', ['1 Objekt', '', '2 Anlagen'], 'Zusatz']]);
pruefe(m.includes('<span>1 Objekt</span><span>2 Anlagen <small>Zusatz</small></span>'), 'mehrere Angaben: je eine Zeile, Leeres entfällt, Zusatz am Ende', m);
pruefe(F.folgenText([['geht', 'Wird übertragen', ['1 Objekt', '', '2 Anlagen']]])[0] === 'Wird übertragen: 1 Objekt, 2 Anlagen', 'mehrere Angaben als Text mit Komma');
pruefe(F.folgenHtml([['geht', 'Wird übertragen', []]]) === '' && F.folgenHtml([['geht', 'Wird übertragen', ['', null]]]) === '', 'leere Angabenliste entfällt');
pruefe(F.zeilenListe(['a', 'b', 'c', 'd'], 2).join('|') === 'a|b|und 2 weitere' && F.zeilenListe(['a', 'b', 'c'], 2).length === 3, 'lange Listen gekürzt, nie „und 1 weitere“');
pruefe(F.folgenHtml([]) === '', 'ohne Folgen keine leere Liste');
pruefe(F.folgenText([['plus', 'Ergänzt', 'Telefon', 'aus k2'], ['weg', 'Fertig']]).join('|') === 'Ergänzt: Telefon (aus k2)|Fertig', 'als Text', F.folgenText([['plus', 'Ergänzt', 'Telefon', 'aus k2'], ['weg', 'Fertig']]));
pruefe(F.namen(['a', 'b', 'c', 'd', 'e']) === 'a, b, c und 2 weitere' && F.namen(['a', 'b', 'c', 'd']) === 'a, b, c, d' && F.namen(['a']) === 'a', 'lange Namenslisten gekürzt, nie „und 1 weitere“');
console.log(`${ok} ok, ${fehler} Fehler`); process.exit(fehler ? 1 : 0);
