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

// Fix P4, Befund 2: Unterschriften aus einem Konflikt werden an abgeschlossenen Protokollen nicht übernommen (a); ersetzte Unterschriften
// (sig_frueher, vom Server gesetzt) zählen in einer Revision nicht als neu (b)
{ const p = { status: 'abgeschlossen' };
  const h = AB.uebernahmeHinweis({ art: 'pruefung', feld: 'unterschriften' }, p);
  t(typeof h === 'string' && h.includes('Unterschriften werden nicht übernommen') && h.includes('neu unterschreiben'), 'uebernahmeHinweis: Unterschriften an abgeschlossener Prüfung', h);
  t(!!AB.uebernahmeHinweis({ art: 'einsatz', feld: 'personen' }, p), 'uebernahmeHinweis: Personen (Unterschriften) am Einsatz');
  t(AB.uebernahmeHinweis({ art: 'pruefung', feld: 'm_1' }, p) === '', 'uebernahmeHinweis: Melder werden übernommen');
  t(AB.uebernahmeHinweis({ art: 'pruefung', feld: 'unterschriften' }, { status: 'laufend' }) === '', 'uebernahmeHinweis: laufende Prüfung normal');
  t(AB.uebernahmeHinweis({ art: 'mangel', feld: 'unterschriften' }, p) === '', 'uebernahmeHinweis: andere Arten normal'); }
{ const x = { unterschriften: { techniker: { sid: 's2' }, betreiber: { ts: 't9' } }, personen: [{ sid: 'p1' }], sig_frueher: ['s1'] };
  t(gleich(AB.sigZeiten(x).sort(), ['p1', 's1', 's2', 't9']), 'sigZeiten: aktuelle Unterschriften und sig_frueher', AB.sigZeiten(x));
  t(gleich(AB.sigZeiten({}), []) && AB.sigKennung({ ts: 'a' }) === 'a' && AB.sigKennung({ sid: 'b', ts: 'a' }) === 'b', 'sigZeiten leer, sigKennung'); }
t(/sigZeiten[^\n]*from '\.\/abschluss\.js'|import \{[^}]*sigZeiten[^}]*\} from '\.\/abschluss\.js'/.test(fs.readFileSync(BASIS + '/web/js/revision.js', 'utf8')), 'revision.js nimmt sigZeiten aus abschluss.js');
// M3: Konflikt erst erledigen, wenn der übernommene Wert im Datensatz steht
{ const teil = { feld: 'm_1', wert: { '1': { e: 'ok', ts: 'a', pos: 3 } }, teil: true };
  t(AB.wertEingemischt(teil, { m_1: { '1': { e: 'ok', ts: 'a', pos: 1 }, '2': { e: 'ok' } } }), 'wertEingemischt: Teilwert eingemischt (pos egal)');
  t(!AB.wertEingemischt(teil, { m_1: { '1': { e: 'mangel', ts: 'b', pos: 1 } } }), 'wertEingemischt: Teilwert fehlt');
  t(!AB.wertEingemischt(teil, {}), 'wertEingemischt: Feld fehlt');
  t(AB.wertEingemischt({ feld: 'bem', wert: 'x' }, { bem: 'x' }) && !AB.wertEingemischt({ feld: 'bem', wert: 'x' }, { bem: 'y' }), 'wertEingemischt: ganzer Wert');
  t(AB.wertEingemischt({ feld: 'punkte', wert: { a: { e: 1 }, b: 2 } }, { punkte: { b: 2, a: { e: 1 } } }), 'wertEingemischt: Reihenfolge der Schlüssel egal'); }

// K1.3: Hinweis „… als Revision zusammengeführt“, wenn erst der Server (über das gekoppelte Gerät bzw. die Abgleichsdatei) zusammengeführt hat
{ const G = 'Zusammenführung zweier Abschlüsse';
  const x = { rev_nr: 2, rev_log: [{ nr: 2, grund: G, von: 'Paula Projekt' }] };
  t(AB.zusammenMeldung({ nr: 1 }, x, 'Paula Projekt') === 2, 'zusammenMeldung: Revision nach dem gesendeten Abschluss, von mir → 2', AB.zusammenMeldung({ nr: 1 }, x, 'Paula Projekt'));
  t(AB.zusammenMeldung({ nr: 1 }, x, 'Tom Techniker') === null, 'zusammenMeldung: Revision eines anderen (ich war der erste Abschluss) → kein Hinweis');
  t(AB.zusammenMeldung({ nr: 2 }, x, 'Paula Projekt') === null, 'zusammenMeldung: schon bekannte Revision → kein Hinweis');
  t(AB.zusammenMeldung({ nr: 1 }, { rev_nr: 2, rev_log: [{ nr: 2, grund: 'Korrektur eines Eingabefehlers', von: 'Paula Projekt' }] }, 'Paula Projekt') === null, 'zusammenMeldung: normale Revision → kein Hinweis');
  t(AB.zusammenMeldung(null, x, 'Paula Projekt') === null && AB.zusammenMeldung({ nr: 1 }, null, 'Paula Projekt') === null, 'zusammenMeldung: fehlende Angaben → null');
  t(/^Die Prüfung war auf einem anderen Gerät schon abgeschlossen\. Deine Ergebnisse sind als Revision R02 zusammengeführt\.$/.test(AB.zusammenText('pruefung', 2))
    && AB.zusammenText('einsatz', 3).startsWith('Der Einsatz war'), 'zusammenText: Prüfung/Einsatz, R0n', AB.zusammenText('pruefung', 2)); }

// K2.1: Konflikt je Id („Verworfenen übernehmen“ setzt nur den einen Eintrag ein; gleich wie eintrag_einsetzen in lib/listen.py)
{ const L = [{ id: 'sX', g: 'A' }, { id: 'sY', g: 'B' }];
  const z = v => ({ verworfen: JSON.stringify(v), von: 'Tom' });
  t(JSON.stringify(AB.verworfenenWert(z({ je_id: 'sX', aktion: 'ersetzen', eintrag: { id: 'sX', g: 'A2' } }), L)) === JSON.stringify([{ id: 'sX', g: 'A2' }, { id: 'sY', g: 'B' }]), 'je Id: ersetzen nur diesen Eintrag');
  t(JSON.stringify(AB.verworfenenWert(z({ je_id: 'sX', aktion: 'entfernen', eintrag: null }), L)) === JSON.stringify([{ id: 'sY', g: 'B' }]), 'je Id: entfernen');
  t(JSON.stringify(AB.verworfenenWert(z({ je_id: 'sZ', aktion: 'anhaengen', eintrag: { id: 'sZ', g: 'C' } }), L)) === JSON.stringify([...L, { id: 'sZ', g: 'C' }]), 'je Id: anhängen');
  t(JSON.stringify(AB.verworfenenWert(z({ je_id: 'sZ', aktion: 'anhaengen', eintrag: { id: 'sZ' } }), null)) === JSON.stringify([{ id: 'sZ' }]), 'je Id: ohne Liste');
  t(JSON.stringify(AB.verworfenenWert(z([{ id: 'alt' }]), L)) === JSON.stringify([{ id: 'alt' }]), 'alte Konfliktzeile (ganze Liste) ersetzt wie bisher das Feld'); }

console.log(`${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
