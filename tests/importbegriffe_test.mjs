// Import-Begriffe (20.12.2026): Begriff und Bedeutung in getrennten Feldern, mitgelieferte Begriffe geordnet. Aufruf: node tests/importbegriffe_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const B = await import(pathToFileURL(BASIS + '/web/js/importbegriffe.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
// Feld → Liste: Komma, Semikolon und Zeilenumbruch trennen; Leeres und Doppeltes fällt weg (ohne Groß-/Kleinschreibung)
t(JSON.stringify(B.begriffeLesen(' Debitor-Nr , Kd.-Nr.;kd.-nr.\n\n ')) === '["Debitor-Nr","Kd.-Nr."]', 'Begriffe lesen', B.begriffeLesen(' Debitor-Nr , Kd.-Nr.;kd.-nr.\n\n '));
t(B.begriffeText(['A', 'B']) === 'A, B' && B.begriffeText(undefined) === '', 'Begriffe als Text');
// Felder → gespeicherte Form {schlüssel: [begriffe]}; leere Bedeutungen entfallen, unbekannte bisherige Schlüssel bleiben erhalten
const alt = { nr: ['x'], fremd: ['bleibt'] };
const neu = B.bereichAusFeldern({ nr: 'Debitor, Kd-Nr', name: '', str: 'Anschrift' }, alt, ['nr', 'name', 'str']);
t(JSON.stringify(neu) === '{"nr":["Debitor","Kd-Nr"],"str":["Anschrift"],"fremd":["bleibt"]}', 'Bereich aus Feldern', neu);
t(JSON.stringify(B.bereichAusFeldern({ nr: '' }, { nr: ['weg'] }, ['nr'])) === '{}', 'geleertes Feld löscht den Eintrag');
// Kopfspalten in Gruppen: jede Spalte genau einmal
const alle = B.KOPF_GRUPPEN.flatMap(g => g.felder);
t(new Set(alle).size === alle.length && alle.includes('nr') && alle.includes('apmail') && alle.includes('anr'), 'Kopfgruppen vollständig, ohne Doppel', alle);
// mitgelieferte Begriffe lesbar je Typ / Meldertyp
t(B.TYP_MITGELIEFERT.BMA.includes('Brandmeldeanlage') && B.TYP_MITGELIEFERT.SIBE.length > 1, 'Anlagentypen mitgeliefert');
t(B.MELDER_MITGELIEFERT.ORM.includes('Rauchmelder') && B.MELDER_MITGELIEFERT.DKM.includes('Handfeuermelder'), 'Meldertypen mitgeliefert');
// Suche: Begriff → Bedeutung (Filter der Seite), ohne Groß-/Kleinschreibung, in mitgelieferten und eigenen Begriffen
t(B.passt('Debitor', ['kundennr', 'debitor'], []) && B.passt('kd', [], ['Kd-Nr']) && !B.passt('xyz', ['a'], ['b']) && B.passt('', [], []), 'Suche');
// Abgleich mit den Regeln der Kundenliste (kundenplan.js): alle Spalten in den Gruppen; jeder lesbare Typ-Begriff wird dort auch erkannt
const KP = await import(pathToFileURL(BASIS + '/web/js/kundenplan.js').href);
t(JSON.stringify([...alle].sort()) === JSON.stringify(Object.keys(KP.KOPF).sort()), 'Kopfgruppen = KOPF', Object.keys(KP.KOPF).filter(k => !alle.includes(k)));
const falsch = Object.entries(B.TYP_MITGELIEFERT).flatMap(([k, l]) => l.filter(w => KP.typBekannt(w) !== k).map(w => [k, w, KP.typBekannt(w)]));
t(!falsch.length, 'lesbare Typ-Begriffe werden erkannt', falsch);
console.log(`importbegriffe: ${ok} ok, ${nok} Fehler`); if (nok) process.exit(1);
