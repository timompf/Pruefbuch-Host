// Notizen der Inbetriebnahme (Spec 1.6): frei, To-do, fürs Protokoll. Aufruf: node tests/notizen_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const N = await import(pathToFileURL(BASIS + '/web/js/notizen.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const f1 = N.notizFelder('frei', 'Schlüssel beim Hausmeister', '2026-12-08 08:00:00', 'a1');
const f2 = N.notizFelder('todo', 'Sockel nachrüsten', '2026-12-08 08:05:00', 'a2');
const f3 = N.notizFelder('protokoll', 'Melder 3/4 neu beschriftet', '2026-12-08 08:10:00', 'a3');
t(Object.keys(f1).length === 1 && Object.keys(f1)[0] === 'no_a1', 'genau ein Feld no_<id>', f1);
t(Object.keys(f1).every(k => /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(k)), 'Feldname gültig (≤ 40 Zeichen)');
const p = { ...f3, ...f1, ...f2, x: 1 };
const n = N.notizenAusPruefung(p);
t(n.length === 3 && n[0].id === 'a1' && n[2].id === 'a3', 'nach ts sortiert', n.map(x => x.id));
t(N.offeneTodos(n).length === 1, 'ein offenes To-do');
t(N.offeneTodos(n.map(x => x.art === 'todo' ? { ...x, erledigt: true } : x)).length === 0, 'erledigtes To-do nicht offen');
t(N.protokollText(n) === 'Melder 3/4 neu beschriftet', 'protokollText', N.protokollText(n));
t(N.protokollText([...n, { id: 'b', art: 'protokoll', text: 'Zweiter Vermerk', ts: '2026-12-08 09:00:00' }]) === 'Melder 3/4 neu beschriftet\nZweiter Vermerk', 'mehrere Vermerke je Zeile');
t(N.notizenAusPruefung({ no_x: null, no_y: { id: 'y', art: 'frei', text: 'a', ts: '1', weg: true } }).length === 0, 'gelöschte Notizen ausgeblendet');
let w = false; try { N.notizFelder('quatsch', 'x', '1', 'z'); } catch (e) { w = true; } t(w, 'unbekannte Art wirft');
// 29.12.2026: Bemerkungen mit Haken „ins Protokoll“, Notizen „Intern“
{ const b = n[0], an = N.mitProtokoll(b, true);
  t(an.art === 'protokoll' && an.id === b.id && N.mitProtokoll(an, false).art === 'frei' && b.art === 'frei', 'Haken setzt und entfernt „ins Protokoll“', an);
  t(N.mitProtokoll(n[1], true).art === 'todo', 'To-do kommt nicht ins Protokoll');
  t(N.protokollText([an, n[1]]) === 'Schlüssel beim Hausmeister', 'nur angehakte Bemerkungen im Protokoll');
  const m = N.mitText({ ...an, von: 'Tom' }, ' neu ', '2026-12-29 10:00:00', 'Eva'); t(m.text === 'neu' && m.von === 'Tom' && m.bearbVon === 'Eva' && m.ts === b.ts, 'bearbeitet von anderem', m);
  t(!('bearbVon' in N.mitText({ ...an, von: 'Tom' }, 'x', '1', 'Tom')), 'eigene Bearbeitung ohne Namen');
  t(N.hatProtokoll('einsatz', {}) && N.hatProtokoll('pruefung', { art: 'Wartung' }) && !N.hatProtokoll('pruefung', { art: 'Anlagenänderung' }) && !N.hatProtokoll('auftrag', {}), 'Haken nur, wo es ein Protokoll gibt');
  const I = { ...N.notizFelder('intern', 'b', '2', 'b'), ...N.notizFelder('intern', 'a', '1', 'a'), ...N.notizFelder('frei', 'Bemerkung', '0', 'c') }; I.no_a.schritt = 'e1';
  t(N.interneVon(I).map(x => x.text).join() === 'a,b' && N.interneVon(I, 'e1').map(x => x.text).join() === 'a', 'interne Notizen, auch je Schritt', N.interneVon(I));
  t(N.mitProtokoll(I.no_a, true).art === 'intern' && N.protokollText(N.notizenAusPruefung(I)) === '', 'interne Notiz kommt nie ins Protokoll'); }
console.log(`Notizen: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
