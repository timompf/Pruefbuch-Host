// Lastenheft 16.12.2026 (2.2, C2): Prüfergebnis als Combobox – Vorschläge und Kategorie. Aufruf: node tests/pruefergebnis_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const E = await import(pathToFileURL(BASIS + '/web/js/pruefergebnis.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const L = E.ERGEBNISSE_VORGABE;
t(L.map(x => x.t).join('|') === 'i. O.|n. i. O.|Defekt|Verschmutzt|Nicht zugänglich|Prüfen nicht möglich|Ausgetauscht|Nicht vorhanden', 'Vorgabe in der Reihenfolge des Lastenhefts', L);
t(L.map(x => x.k).join() === 'ok,mangel,mangel,mangel,nicht geprueft,nicht geprueft,ok,entfaellt', 'Kategorien der Vorgabe');
t(E.normErgebnis(' I. O. ') === 'io' && E.normErgebnis('n.i.O.') === 'nio', 'Normalform: klein, ohne Leerzeichen und Punkte');
t(E.kategorie('i.o.', L) === 'ok' && E.kategorie(' I.O. ', L) === 'ok' && E.kategorie('io', L) === 'ok', 'i. O. in jeder Schreibweise → ok (Review Focus 3)');
t(E.kategorie('N.I.O', L) === 'mangel' && E.kategorie('verschmutzt', L) === 'mangel', 'n. i. O. und Verschmutzt → mangel');
t(E.kategorie('Kabel lose', L) === 'sonstiges' && E.kategorie('', L) === '', 'Freitext → sonstiges, leer → leer');
t(E.kategorie('io') === 'ok', 'ohne Liste gilt die Vorgabe');
t(E.vorschlaege('ver', L).map(x => x.t).join() === 'Verschmutzt', 'Vorschlag „ver“ → Verschmutzt', E.vorschlaege('ver', L));
t(E.vorschlaege('', L).length === L.length && E.vorschlaege('NICHT', L).map(x => x.t).join('|') === 'Nicht zugänglich|Prüfen nicht möglich|Nicht vorhanden', 'leer → alle, Teiltreffer ohne Groß-/Kleinschreibung');
t(E.vorschlaege('i.o', L).map(x => x.t).join('|') === 'i. O.|n. i. O.', 'Teiltreffer auch auf die Normalform');
t(E.listeAus([{ t: ' Klemme lose ', k: 'mangel' }, { t: '', k: 'ok' }, { t: 'X', k: 'quatsch' }]).map(x => x.t + ':' + x.k).join() === 'Klemme lose:mangel,X:sonstiges', 'Liste aus den Einstellungen bereinigt');
t(E.listeAus(null).length === L.length, 'ohne Einstellung: Vorgabe');
console.log(`Prüfergebnis: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
