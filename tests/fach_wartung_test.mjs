// Wartungsanrechnung (Spec 1.4, A8): getauschte Melder gelten als ungeprüft, Meldertausch/IBN zählen im Jahresstand, nicht im Quartalsstand.
// Aufruf: node tests/fach_wartung_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let src = fs.readFileSync(BASIS + '/web/js/fach.js', 'utf8').replace(/^import .*$/gm, '');
src = fs.readFileSync(BASIS + '/web/js/vertrag.js', 'utf8').replace(/^export /gm, '') + '\n' + src;
const kern = fs.readFileSync(BASIS + '/web/js/kern.js', 'utf8'), zahlSrc = kern.match(/export (const zahl[^\n]*)/);
const pre = `const RR = await import('${pathToFileURL(BASIS + '/web/js/rollenrechte.js').href}');
const AR = await import('${pathToFileURL(BASIS + '/web/js/arbeiten.js').href}');
const { terminarten, artenFuer, letzterTag } = await import('${pathToFileURL(BASIS + '/web/js/terminarten.js').href}');
const VG = {}; const DBT = {}; const hol = id => id === 'vorgaben' ? VG : Object.values(DBT).flat().find(x => x.id === id) || null; const liste = (art, f) => (DBT[art] || []).filter(x => !f || f(x)); const listeVon = (art, feld, wert, f) => liste(art, x => (x[feld] === wert || (x.anlagen || []).includes(wert)) && (!f || f(x))); const S = { benutzer: { rolle: 'Administrator' } };
const sortDe = (a, b) => String(a||'').localeCompare(String(b||'')); const klein = s => String(s||'').toLowerCase(); const heute = () => '2026-12-08';
const jahrVon = d => +String(d).slice(0,4); const quartalVon = d => Math.ceil(+String(d).slice(5,7)/3); const esc = s => s; const de = s => s;
${zahlSrc[1]}
`;
const MOD = path.join(BASIS, 'tests', '.fach_wartung_mod.mjs'); fs.writeFileSync(MOD, pre + src + '\nexport { VG, DBT, S };');
globalThis.fetch = async () => ({ json: async () => JSON.parse(fs.readFileSync(BASIS + '/web/katalog.json', 'utf8')) });
const F = await import(pathToFileURL(MOD).href + '?' + Date.now()); await F.katalogLaden();
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const a = { id: 'a1', soll: [true, true, true, true], gruppen: [{ mg: 1, melder: [{ nr: 1, tauschTs: '2026-06-01 08:00:00' }, { nr: 2 }] }] };
const wartung = { id: 'p1', anlage: 'a1', art: 'Wartung', status: 'abgeschlossen', jahr: 2026, quartal: 1, datum: '2026-03-10', m_1: { 1: { e: 'ok', ts: '2026-03-10 09:00:00' }, 2: { e: 'ok', ts: '2026-03-10 09:01:00' } } };
F.DBT.anlage = [a]; F.DBT.pruefung = [wartung];
let js = F.jahresStand('a1', 2026);
t(!js.has('1/1') && js.has('1/2'), 'Prüfung vor dem Tausch zählt für den getauschten Melder nicht', [...js.keys()]);
const tausch = { id: 'p2', anlage: 'a1', art: 'Meldertausch', status: 'abgeschlossen', jahr: 2026, datum: '2026-07-02', m_1: { 1: { e: 'ok', ts: '2026-07-02 10:00:00' } } };
F.DBT.pruefung = [wartung, tausch];
js = F.jahresStand('a1', 2026);
t(js.has('1/1'), 'Meldertausch im Juli mit ok zählt', [...js.keys()]);
t(F.quartalStatus(a, 2026, 3).s !== 'ok', 'Quartalsstand ignoriert die Prüfungsart Meldertausch', F.quartalStatus(a, 2026, 3));
const tausch3 = { ...tausch, id: 'p3', quartal: 3 }; F.DBT.pruefung = [wartung, tausch3];
t(F.quartalStatus(a, 2026, 3).s !== 'ok', 'auch mit Quartal gesetzt kein Wartungsnachweis', F.quartalStatus(a, 2026, 3));
t(F.quartalStatus(a, 2026, 1).s === 'ok', 'Wartung Q1 weiter ok');
// Review-Fixe: Quartal bei IBN/Meldertausch aus dem Datum; übernommene Prüfmarken nur im Tauschjahr verworfen
F.DBT.pruefung = [wartung, tausch]; js = F.jahresStand('a1', 2026);
t(js.get('1/1')?.q === 3, 'Meldertausch im Juli zählt als Q3 (kein „Qundefined“)', js.get('1/1'));
const a2 = { id: 'a2', soll: [true, true, true, true], marken: { 2026: { '1/1': 2 }, 2027: { '1/1': 1 } }, gruppen: [{ mg: 1, melder: [{ nr: 1, tauschTs: '2027-02-01 08:00:00' }] }] };
F.DBT.anlage = [a, a2]; F.DBT.pruefung = [];
t(F.jahresStand('a2', 2026).has('1/1') && !F.jahresStand('a2', 2027).has('1/1'), 'übernommene Prüfmarken nur im Tauschjahr verworfen');
// Quartal nur bei Prüfungsterminen (27.12.2026): nur Wartung und Inspektion planen das Quartal
{
  const an = { id: 'a9', soll: [true, true, true, true], gruppen: [] }, T = (id, art, x = {}) => ({ id, anlage: 'a9', art, jahr: 2027, quartal: 2, datum: '2027-05-04', ...x });
  F.DBT.anlage = [an]; F.DBT.pruefung = [];
  F.DBT.termin = [T('t1', 'Instandsetzung'), T('t2', 'Begehung', { quartal: '' })];
  t(F.quartalStatus(an, 2027, 2).s === 'offen', 'Instandsetzung und Begehung planen keine Wartung', F.quartalStatus(an, 2027, 2));
  t(F.quartalsTermine('a9', 2027, 2).length === 0, 'Abschluss der Wartung erledigt keine Instandsetzung', F.quartalsTermine('a9', 2027, 2));
  t(F.terminQuartal(T('t1', 'Instandsetzung')) === '' && F.terminQuartal(T('t3', 'Wartung')) === 'Q2/2027', 'Anzeige des Quartals nur bei Prüfungen');
  t(F.terminQuartal(T('t4', 'Instandsetzung', { datum: '' })) === 'Q2/2027', 'früherer Termin ohne Datum: Quartal bleibt sichtbar');
  for (const art of ['Wartung', 'Inspektion', '']) {
    F.DBT.termin = [T('t5', art)];
    t(F.quartalStatus(an, 2027, 2).s === 'plan' && F.quartalsTermine('a9', 2027, 2).length === 1, `„${art}“ plant das Quartal`, F.quartalStatus(an, 2027, 2));
  }
}
console.log(`Wartungsanrechnung: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
