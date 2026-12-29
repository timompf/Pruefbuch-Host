// Melder aus der Beschriftung eines Plans erkennen (23.12.2026). Aufruf: node tests/planerkennung_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const E = await import(pathToFileURL(BASIS + '/web/js/planerkennung.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const TYPEN = ['ORM', 'O/T', 'ION', 'T', 'TDM', 'TMM', 'RAS', 'LRM', 'LWM', 'FM', 'DKM', 'TM'], h = 0.01, S = (...t) => [{ r: 0.7, t }];
const l = (s, stil = 'schraeg') => { const x = E.lesen(s, stil, TYPEN); return x ? `${x.mg}/${x.nr}${x.typ ? ' ' + x.typ : ''}` : null; };
// Text der PDF und aus dem Bild Gelesenes zusammen: an derselben Stelle gilt die PDF, Übriges ergänzt
{ const p = { texte: [{ r: 0.7, t: [['3/1', 0.2, 0.2, 0.01], ['Flur', 0.5, 0.5, 0.01]] }], texteBild: [{ r: 0.7, t: [['3/7', 0.201, 0.2, 0.01, 'rot', 0.9], ['3/2', 0.5, 0.505, 0.01, 'rot', 0.9]] }] };
  t(JSON.stringify(E.texteVon(p)[0].t.map(x => x[0])) === '["3/1","Flur","3/2"]', 'PDF und Bild zusammengeführt', E.texteVon(p));
  t(E.texteVon({ texte: p.texte }) === p.texte && E.texteVon(null).length === 0 && E.texteVon({ texteBild: p.texteBild })[0].t.length === 2, 'nur eine Quelle'); }
for (const [s, soll] of [['3/12', '3/12'], ['003/012', '3/12'], ['3 / 12', '3/12'], ['MG 3/12', '3/12'], ['MG: 3/12', '3/12'], ['ORM 3/12', '3/12 ORM'], ['3/12 O/T', '3/12 O/T'], ['3/12 NAM', '3/12 DKM'], ['O/T 3/12', '3/12 O/T']]) t(l(s) === soll, `gelesen: ${s}`, l(s));
for (const s of ['Blatt 1/2', 'M 1/100', '1/100', '0/3', '3/0', '12/2026', '12/24 V', '1/2/3', '3/1-5', 'ORM', '3', '3,5/2']) t(l(s) === null, `nicht als Melder gelesen: ${s}`, l(s));
t(l('3-12', 'strich') === '3/12' && l('3.12', 'punkt') === '3/12' && l('23.12.2026', 'punkt') === null && l('2.75 m', 'punkt') === null, 'Strich und Punkt; Datum und Maß nicht');
for (const x of ['3 - 12', '3 – 12', '3 — 12', '3 − 12', '003 - 012', 'MG 3 - 12']) t(l(x, 'strich') === '3/12', `Strich mit Leerzeichen: ${x}`, l(x, 'strich'));
for (const [stil, z] of [['schraeg', '/'], ['strich', '-'], ['punkt', '.'], ['beide', '/'], ['beide', '-']]) for (const x of [`3${z}12`, `3 ${z} 12`, `3${z} 12`, `3 ${z}12`, `3   ${z}   12`, `3\u00a0${z}\u00a012`, `MG3${z}12`, `MG 3 ${z} 12`]) t(l(x, stil) === '3/12', `${stil}, mit und ohne Leerzeichen: „${x}“`, l(x, stil));
t(l('3/12ORM') === '3/12 ORM' && l('ORM3 / 12') === '3/12 ORM' && l('12/24V') === null, 'Kürzel mit und ohne Leerzeichen');
t(l('3 - 12 ORM', 'strich') === '3/12 ORM' && l('08 - 16 Uhr', 'strich') === null && l('3 - 12 - 4', 'strich') === null, 'Strich mit Kürzel; Uhrzeit und Mehrfachangaben nicht');
{ const T = E.treffer(S(['3/1', 0.1, 0.1, h], ['3 - 2', 0.2, 0.1, h], ['3.3', 0.3, 0.1, h]), 'beide', TYPEN);
  t(T.map(x => x.ref).join() === '3/1,3/2', 'beide Schreibweisen im selben Plan', T); }
{ const T = E.treffer(S(['3/2', 0.5, 0.5, h], ['3/1', 0.2, 0.2, h], ['ORM', 0.2, 0.22, h], ['T', 0.9, 0.9, h], ['Büro 12', 0.4, 0.4, h]), 'schraeg', TYPEN);
  t(T.map(x => x.ref + x.typ).join() === '3/1ORM,3/2' && T[0].seite === 1 && T[0].x === 0.2 && T[0].mehrfach === 1, 'Lage, Reihenfolge, Typ aus dem Text daneben; entfernte Kürzel zählen nicht', T); }
{ const T = E.treffer(S(['1/1', 0.2, 0.2, h], ['1/2', 0.24, 0.2, h], ['DKM', 0.24, 0.215, h]), 'schraeg', TYPEN);
  t(T[0].typ === '' && T[1].typ === 'DKM', 'Kürzel gehört zur nächstgelegenen Beschriftung', T); }
{ const T = E.treffer([{ r: 0.7, t: [['1/1', 0.2, 0.2, h], ['1/1', 0.201, 0.2, h], ['1/2', 0.3, 0.3, h]] }, { r: 0.7, t: [['1/2 T', 0.5, 0.5, h]] }], 'schraeg', TYPEN);
  t(T[0].mehrfach === 1 && T[1].mehrfach === 2 && T[1].seite === 1 && T[1].typ === 'T', 'doppelt gezeichnet zählt einmal, zweite Stelle wird gemeldet, erste Stelle gilt', T); }
{ const T = E.treffer(S(['3', 0.5, 0.5, h], ['12', 0.501, 0.518, h], ['7', 0.8, 0.5, h], ['9', 0.8, 0.6, h]), 'unter', TYPEN);
  t(T.length === 1 && T[0].ref === '3/12', 'Gruppe über Nummer', T); }
{ const X = S(['3/1', 0.1, 0.1, h], ['4-1', 0.2, 0.1, h], ['4-2', 0.3, 0.1, h]);
  t(E.stileFinden(X, TYPEN).wahl === 'beide' && E.stileFinden(X, TYPEN).stile.map(s => s.stil + s.n).join() === 'beide3,schraeg1,strich2', 'gemischter Plan: beide Schreibweisen vorausgewählt', E.stileFinden(X, TYPEN));
  t(E.stileFinden(S(['3 - 1', 0.1, 0.1, h], ['2.7', 0.2, 0.1, h], ['2.8', 0.3, 0.1, h]), TYPEN).wahl === 'strich', 'nur Striche: „3 - 12“ geht vor „3.12“');
  t(E.stileFinden(S(['3/1', 0.1, 0.1, h], ['4.1', 0.2, 0.1, h]), TYPEN, new Set(['4/1'])).wahl === 'punkt', 'mit Bestand: die Schreibweise, die zu den angelegten Meldern passt');
  t(E.stileFinden(S(['Büro', 0.1, 0.1, h]), TYPEN).wahl === '' && E.stileFinden([], TYPEN).stile.length === 0 && E.stileFinden(undefined, TYPEN).wahl === '', 'nichts erkannt'); }
{ const T = E.treffer(S(['1/1', 0.1, 0.1, h], ['1/2', 0.2, 0.1, h], ['1/9 T', 0.3, 0.1, h], ['5/1 DKM', 0.4, 0.1, h], ['6/1', 0.5, 0.1, h]), 'schraeg', TYPEN);
  const V = E.vorschlag(T, [{ key: '1/1', art: 'ORM' }, { key: '1/2', art: 'ORM' }], new Set(['1/1', '6/1']), [{ mg: 1, art: 'ORM' }]);
  t(V.liegt.map(x => x.ref).join() === '1/1' && V.verknuepfen.map(x => x.ref + x.melder.art).join() === '1/2ORM', 'liegt schon · wird verknüpft', V);
  t(V.neu.map(g => `${g.mg}:${g.vorhanden}:${g.ersatz}:${g.melder.length}`).join() === '1:true:ORM:1,5:false:DKM:1,6:false::1', 'fehlende Melder je Gruppe mit Vorschlag für den Typ', V.neu);
  t(V.neu[2].melder[0].aufPlan === true, 'fehlender Melder mit vorhandenem Marker: kein zweiter Marker'); }
t(E.bereiche([5, 1, 2, 3, 8, 9]) === '1–3, 5, 8, 9', 'Nummernbereiche', E.bereiche([5, 1, 2, 3, 8, 9]));
console.log(`planerkennung: ${ok} bestanden, ${nok} Fehler`); process.exit(nok ? 1 : 0);
