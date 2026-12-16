// Zwei Abschlüsse derselben Prüfung: Regeln der Zusammenführung am Gerät (P4.1, Entscheidung B2; web/js/abschluss.js, rein).
// Dieselben Fälle wie tests/revision2_test.py (lib/revision2.py) aus tests/beispieldaten/abschluesse_faelle.json. Aufruf: node tests/abschluss_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const AB = await import(pathToFileURL(BASIS + '/web/js/abschluss.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 800)); } };
const kanon = v => Array.isArray(v) ? v.map(kanon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, kanon(v[k])])) : v;
const gleich = (a, b) => JSON.stringify(kanon(a)) === JSON.stringify(kanon(b));

const { faelle } = JSON.parse(fs.readFileSync(BASIS + '/tests/beispieldaten/abschluesse_faelle.json', 'utf8'));
const KAT = JSON.parse(fs.readFileSync(BASIS + '/web/katalog.json', 'utf8'));
t(gleich(AB.MANGELSTATUS, KAT.mangelstatus) && gleich(AB.MANGELSTATUS, ['Defekt', 'Eingeschränkt funktionsfähig', 'Austausch erforderlich']), 'MANGELSTATUS = katalog.json', AB.MANGELSTATUS);

for (const fall of faelle) {
  const n = fall.name, er = fall.erwartet, s0 = JSON.stringify(kanon(fall.server)), g0 = JSON.stringify(kanon(fall.geraet));
  const r = AB.abschluesseZusammenfuehren(fall.server, fall.geraet);
  for (const [k, v] of Object.entries(er.felder)) t(gleich(r.felder[k], v), `${n}: Feld ${k}`, r.felder[k]);
  for (const k of er.fehlt) t(!(k in r.felder), `${n}: ${k} fehlt`, r.felder[k]);
  t(gleich(r.konflikte, er.konflikte), `${n}: Konflikte`, r.konflikte);
  t(r.zusammenfassung === er.zusammenfassung, `${n}: Zusammenfassung`, r.zusammenfassung);
  t(JSON.stringify(kanon(fall.server)) === s0 && JSON.stringify(kanon(fall.geraet)) === g0, `${n}: Eingaben unverändert`);
}
let r = AB.abschluesseZusammenfuehren({}, {});
t(gleich(r.felder, {}) && r.konflikte.length === 0 && r.zusammenfassung === 'keine neuen Ergebnisse vom zweiten Gerät', 'leer', r);
r = AB.abschluesseZusammenfuehren({ status: 'abgeschlossen', x: 1 }, { x: 2, status: 'abgeschlossen' });
t(gleich(r.felder, { x: 2, status: 'abgeschlossen' }), 'übrige Felder vom Gerät', r.felder);
r = AB.abschluesseZusammenfuehren({ punkte: 'kaputt' }, { punkte: { p1: { e: 'ok' } } });
t(gleich(r.felder.punkte, { p1: { e: 'ok' } }) && r.konflikte.length === 0, 'Server-Wert kein Objekt → Gerät', r);
// revision.js reicht die Regeln weiter (ohne Browser nur als Text prüfbar)
t(/export \{[^}]*abschluesseZusammenfuehren[^}]*\} from '\.\/abschluss\.js'/.test(fs.readFileSync(BASIS + '/web/js/revision.js', 'utf8')), 'revision.js exportiert abschluss.js weiter');
t(fs.readFileSync(BASIS + '/web/sw.js', 'utf8').includes("'js/abschluss.js'"), 'sw.js enthält js/abschluss.js');
// rein: keine Imports
t(!/^\s*import\s/m.test(fs.readFileSync(BASIS + '/web/js/abschluss.js', 'utf8')), 'abschluss.js ohne Imports');

// P4.4: Anzeige der Prüfkette mit Vermerk (Ruling 1) – Text ohne HTML, die Ausgabe escapt der Aufrufer
t(AB.ketteText({}) === '', 'ketteText: ohne Kette leer');
t(AB.ketteText({ kette: 'a'.repeat(64) }) === 'Prüfsumme der Melderreihenfolge (SHA-256): ' + 'a'.repeat(32) + '…', 'ketteText: eine Kette wie bisher', AB.ketteText({ kette: 'a'.repeat(64) }));
{ const x = AB.ketteText({ kette: 'k'.repeat(64), kette_vermerk: { server: 's'.repeat(64), geraet: 'g'.repeat(64), art: 'zusammengeführt' } });
  t(x.includes('zusammengeführt') && x.includes('s'.repeat(32) + '…') && x.includes('g'.repeat(32) + '…') && x.includes('erster Abschluss') && x.includes('zweiter Abschluss') && !x.includes('k'.repeat(10)),
    'ketteText: mit Vermerk beide Ketten und „zusammengeführt“', x); }
{ const x = AB.ketteText({ kette_vermerk: { server: '', geraet: '<b>', art: 'zusammengeführt' } });
  t(x.includes('zusammengeführt') && x.includes('<b>') && !x.includes('erster Abschluss'), 'ketteText: leere Kette entfällt, Text unverändert (esc beim Aufrufer)', x); }
// P4.4: „Verworfenen übernehmen“ bei Teilwerten (Ruling 2): einmischen statt ersetzen
t(AB.ZUSAMMEN_VON === 'zweiter Abschluss', 'ZUSAMMEN_VON = Server');
{ const ist = { 1: { e: 'ok', ts: '1' }, 2: { e: 'mangel', ts: '3' }, 3: { e: 'ok', ts: '2' } };
  const w = AB.verworfenenWert({ von: 'zweiter Abschluss', verworfen: JSON.stringify({ 2: { e: 'ok', ts: '2' } }) }, ist);
  t(gleich(w, { 1: { e: 'ok', ts: '1' }, 2: { e: 'ok', ts: '2' }, 3: { e: 'ok', ts: '2' } }), 'verworfenenWert: Teilwert {nr} eingemischt', w);
  t(gleich(ist[2], { e: 'mangel', ts: '3' }), 'verworfenenWert: vorhandener Wert unverändert'); }
t(gleich(AB.verworfenenWert({ von: 'zweiter Abschluss', verworfen: '{"p1":{"e":"ok"}}' }, undefined), { p1: { e: 'ok' } }), 'verworfenenWert: ohne vorhandenen Wert');
t(gleich(AB.verworfenenWert({ von: 'Ada Admin', verworfen: '{"2":{"e":"ok"}}' }, { 1: 1 }), { 2: { e: 'ok' } }), 'verworfenenWert: normaler Konflikt ersetzt das ganze Feld');
t(AB.verworfenenWert({ von: 'zweiter Abschluss', verworfen: '"alt"' }, 'neu') === 'alt', 'verworfenenWert: einfacher Wert (bem) ersetzt');
t(AB.verworfenenWert({ von: 'zweiter Abschluss', verworfen: '{"2":1}' }, 'Text') !== 'Text' && gleich(AB.verworfenenWert({ von: 'zweiter Abschluss', verworfen: '{"2":1}' }, 'Text'), { 2: 1 }), 'verworfenenWert: vorhandener Wert kein Objekt → Teilwert');

// feldLesbar: Feldnamen im Dialog „Protokoll bearbeiten“ (Einstellungen › Konflikte)
t(AB.feldLesbar('m_1') === 'Meldegruppe 1' && AB.feldLesbar('m_12') === 'Meldegruppe 12', 'feldLesbar: m_<mg> → Meldegruppe <mg>');
t(AB.feldLesbar('u_3') === 'Meldegruppe 3 (unsichere Melder)', 'feldLesbar: u_<mg>', AB.feldLesbar('u_3'));
t(AB.feldLesbar('bem') === 'Bemerkung' && AB.feldLesbar('arbeiten') === 'Arbeiten' && AB.feldLesbar('unterschriften') === 'Unterschriften', 'feldLesbar: bekannte einfache Felder');
t(AB.feldLesbar('punkte') === 'Prüfpunkte' && AB.feldLesbar('i_netz') === 'Abschnitt netz', 'feldLesbar: Prüfpunkte, i_<abschnitt>', [AB.feldLesbar('punkte'), AB.feldLesbar('i_netz')]);
t(AB.feldLesbar('irgendwas') === 'irgendwas', 'feldLesbar: Unbekanntes bleibt wie es ist');

console.log(`${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
