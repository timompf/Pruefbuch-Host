// Mehrere Techniker je Auftrag und Anlage, Hauptzuständiger (29.12.2026): web/js/zuweisung.js und was darauf aufbaut.
// Aufruf: node tests/zuweisung_test.mjs
import * as Z from '../web/js/zuweisung.js';
import * as RR from '../web/js/rollenrechte.js';
import * as PE from '../web/js/personen.js';
import { meineDaten } from '../web/js/meinliste.js';
import { gruppen } from '../web/js/auftragsnav.js';
import { auftragRoute } from '../web/js/phasen.js';
let ok = 0, nok = 0;
const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER ' + n, x === undefined ? '' : JSON.stringify(x)); } };
const gl = (a, b) => JSON.stringify(a) === JSON.stringify(b), s = PE.schluessel;

// Namen und Speicherform
t(gl(Z.namen('Tom Tech, Bob Bau,tom tech'), ['Tom Tech', 'Bob Bau']) && gl(Z.namen(null), []), 'Namen aus Text, ohne Doppelte');
t(Z.speicherform([]) === '' && Z.speicherform(['Tom Tech', '']) === 'Tom Tech' && gl(Z.speicherform(['Tom', 'Bob']), ['Tom', 'Bob']), 'Speicherform: leer, Text, Liste');
t(Z.namenText(['A', 'B']) === 'A, B', 'Anzeige mit Komma');

// Zuweisung je Anlage
const au = { id: 'au1', anlage: 'a1', anlagen: ['a1', 'a-2'], techniker: ['Tom Tech', 'Bob Bau'], projektleiter: 'Paula Projekt', ...Z.anlageFeld('a-2', { techniker: ['Eva Elektro'], haupt: 'Eva Elektro' }) };
t(Z.feldname('a-2') === 'at_a_2' && Z.feldname('x'.repeat(64)).length === 40, 'Feldname passt zur Serverregel (höchstens 40 Zeichen)');
t(gl(Z.fuerAnlage(au, 'a-2'), { techniker: ['Eva Elektro'], haupt: 'Eva Elektro' }) && gl(Z.fuerAnlage(au, 'a1').techniker, []), 'Techniker je Anlage');
t(gl(Z.fuerAnlage({ at_a_2: { anlage: 'a_2', techniker: ['X'] } }, 'a-2').techniker, []), 'gleicher Feldname, andere Anlage: zählt nicht');
t(gl(Z.anlageFeld('a1', { techniker: [] }), { at_a1: null }) && gl(Z.anlageFeld('a1', { techniker: ['A'], haupt: 'B' }).at_a1.techniker, ['A', 'B']), 'leer = null; der Hauptzuständige gehört zu den Technikern');
t(gl(Z.alle(au), ['Tom Tech', 'Bob Bau', 'Eva Elektro']) && !Z.alle({ ...au, anlagen: ['a1'] }).includes('Eva Elektro'), 'alle Techniker; Anlage nicht mehr im Auftrag zählt nicht');

// Zuständig, zugewiesen, Mein Bereich, Personen
t(RR.zustaendig(au, [], [s('Eva Elektro')], s) && RR.zustaendig(au, [], [s('Bob Bau')], s) && !RR.zustaendig(au, [], [s('Ute Fremd')], s), 'zuständig: zweiter Techniker und Techniker einer Anlage');
t(RR.zustaendig({ id: 'x', anlage: 'a1', hauptzustaendig: 'Ute Fremd' }, [], [s('Ute Fremd')], s), 'zuständig: Hauptzuständiger');
const MB = wer => meineDaten({ daten: { auftrag: [{ ...au, nummer: 'A-1' }], anlage: [] }, istMein: n => n === wer, heute: '2026-12-29' }).auftraege.length;
t(MB('Eva Elektro') === 1 && MB('Bob Bau') === 1 && MB('Ute Fremd') === 0, 'Mein Bereich: Auftrag bei allen Zugewiesenen');
t(PE.namenAusDaten({ auftrag: [au] }).get('Eva Elektro')?.auftrag === 1, 'Technikerliste zählt Techniker der Anlagen');
const plan = PE.zusammenfuehrenPlan('Eva Neu', ['Eva Elektro', 'Bob Bau'], { auftrag: [{ ...au, hauptzustaendig: 'Bob Bau' }] })[0]?.felder;
t(gl(plan, { techniker: ['Tom Tech', 'Eva Neu'], hauptzustaendig: 'Eva Neu', at_a_2: { anlage: 'a-2', techniker: ['Eva Neu'], haupt: 'Eva Neu' } }), 'Zusammenführen: Liste, Hauptzuständiger und Anlagen', plan);

// Verbuchen
const V = (a, b, wer, st) => Z.darfVerbuchen(a, b, [s(wer)], s, st), bA2 = { typ: 'stunde', anlage: 'a-2' }, bA1 = { typ: 'stunde', anlage: 'a1' }, bGanz = { typ: 'stunde', anlage: 'a-2', ohneAnlage: true };
t(V(au, bA2, 'Eva Elektro') && !V(au, bA2, 'Tom Tech') && !V(au, bA2, 'Bob Bau'), 'Anlage mit Hauptzuständigem: kein anderer Techniker');
t(V(au, bA2, 'Paula Projekt', 2) && V(au, bA2, 'Ada Admin', 3), 'Projektleiter und Administrator verbuchen immer (31.12.2026)');
t(V(au, bA1, 'Tom Tech') && V(au, bGanz, 'Tom Tech'), 'ohne wirksamen Hauptzuständigen gelten die übrigen Rechte');
const auH = { ...au, hauptzustaendig: 'Tom Tech' };
t(V(auH, bA2, 'Tom Tech') && V(auH, bA2, 'Eva Elektro') && V(auH, bGanz, 'Tom Tech') && !V(auH, bGanz, 'Eva Elektro') && !V(auH, bA1, 'Bob Bau'), 'Hauptzuständiger des Auftrags für alles, der der Anlage nur für sie');
t(Z.vorschlag(auH, 'a-2') === 'Eva Elektro' && Z.vorschlag(auH, 'a-2', 'Bob Bau') === 'Bob Bau' && Z.vorschlag(auH, 'a1') === 'Tom Tech' && Z.vorschlag({}, 'a1') === '', 'Vorschlag für Schritt und Termin');
t(Z.meineAnlage(au, [s('Eva Elektro')], s) === 'a-2' && Z.meineAnlage(au, [s('Tom Tech')], s) === '', 'vorbelegte Anlage beim Buchen');

// Techniker eines Termins im Auftrag (30.12.2026)
const auT = { techniker: ['Ada Admin', 'Bob Bau'], hauptzustaendig: '', anlagen: ['a1', 'a2'], at_a2: { anlage: 'a2', techniker: ['Eva Elektro', 'Tom Tech'], haupt: 'Tom Tech' } };
t(gl(Z.fuerTermin(auT, 'a1'), ['Ada Admin', 'Bob Bau']) && gl(Z.fuerTermin(auT, 'a2'), ['Tom Tech', 'Eva Elektro']) && gl(Z.fuerTermin(null, 'a1'), []), 'Termin: Zugewiesene der Anlage, sonst die des Auftrags', Z.fuerTermin(auT, 'a2'));
const hA = id => ({ au1: auT, au2: { techniker: ['Uwe Unter'] } })[id];
t(gl(Z.terminTechniker({ techniker: 'Eva Elektro', anlage: 'a1', auftrag: 'au1' }, hA), ['Eva Elektro']) && gl(Z.terminTechniker({ techniker: '', anlage: 'a2', auftrag: 'au1' }, hA), ['Tom Tech', 'Eva Elektro']) && gl(Z.terminTechniker({ techniker: '', auftrag: 'fehlt' }, hA), []), 'ohne Eintrag gilt die Zuweisung des Auftrags');
t(gl(Z.terminTechniker({ anlagen: ['a1', 'a2'], vk_a: { id: 'a', pos: 0, art: 'Montage', anlagen: ['a2'], auftrag: 'au1' }, vk_b: { id: 'b', pos: 1, art: 'Lieferung', anlagen: [], auftrag: 'au2' }, vk_c: { id: 'c', pos: 2, art: 'Wartung', anlagen: ['a1'] } }, hA), ['Tom Tech', 'Eva Elektro', 'Uwe Unter']), 'Zugewiesene aller verknüpften Aufträge');
const N = (T, alt, neu) => Z.nachZuweisung(T, alt, neu);
t(gl(N('Ada Admin', ['Ada Admin'], ['Bob Bau']), 'Bob Bau') && gl(N(['Bob Bau', 'Ada Admin'], ['Ada Admin', 'Bob Bau'], ['Bob Bau', 'Eva Elektro', 'Tom Tech']), ['Bob Bau', 'Eva Elektro', 'Tom Tech']), 'Wechsel: Termin mit allen Zugewiesenen folgt der neuen Zuweisung');
t(gl(N('Ada Admin', ['Ada Admin', 'Bob Bau'], ['Bob Bau']), 'Bob Bau') && gl(N(['Ada Admin', 'Eva Elektro'], ['Ada Admin', 'Bob Bau'], ['Bob Bau']), 'Eva Elektro'), 'entfernter Techniker fällt aus dem Termin; bleibt keiner, gilt die neue Zuweisung');
t(N('Ada Admin', ['Ada Admin', 'Bob Bau'], ['Ada Admin', 'Bob Bau', 'Tom Tech']) === null && N('', ['Ada Admin'], ['Bob Bau']) === null && N('Eva Elektro', ['Ada Admin'], ['Bob Bau']) === null && N('ada admin', ['Ada Admin'], ['Ada Admin']) === null, 'von Hand gewählte Techniker bleiben');

// Filter und Aufstellung je Anlage
const vA = id => ({ p1: 'a-2' })[id];
t(Z.passt('anlage-a-2', { vorgang: 'p1' }, vA) && !Z.passt('anlage-a1', { vorgang: 'p1' }, vA) && Z.passt('anlage-', { }, vA) && Z.passt('auftrag', {}, vA) && Z.passt('p1', { vorgang: 'p1' }, vA) && Z.passt('', {}, vA), 'Filter: Anlage, ganzer Auftrag, Schritt');
const B = [{ typ: 'stunde', techniker: 'Tom Tech', std: 4, fahrzeit: 0.5, km: 20, anlage: 'a1', nachweis: 'nachgewiesen' }, { typ: 'stunde', techniker: 'Eva Elektro', std: 3.5, vorgang: 'p1' }, { typ: 'stunde', techniker: 'Tom Tech', std: 1, anlage: 'a1', ohneAnlage: true },
  { typ: 'lieferung', pid: 'p', menge: 5, anlage: 'a-2' }, { typ: 'rueck', pid: 'p', menge: 2, anlage: 'a-2' }, { typ: 'lieferung', text: 'Dübel', einheit: 'Stk', menge: 10, anlage: 'a-2' }, { typ: 'stunde', std: 9, anlage: 'a1', weg: true }];
const J = Z.jeAnlage(au, B, vA);
t(gl(J.map(x => [x.anlage, x.stunden, x.offen]), [['a1', 4, 0], ['a-2', 3.5, 4], ['', 1, 1]]), 'je Anlage: Stunden und offene Nachweise', J);
t(gl(J[1].material.map(m => [m.pid, m.text, m.menge]), [['p', '', 3], ['', 'Dübel', 10]]) && J[0].km === 20 && J[1].je[0].techniker === 'Eva Elektro', 'je Anlage: Material abzüglich Rücklieferung, km, Techniker');
t(Z.zahlen(B.filter(b => !b.weg)).stunden === J.reduce((x, y) => x + y.stunden, 0), 'Summe der Anlagen = Summe des Auftrags');

// Navigation und Adresse
const G = m => gruppen({ auId: 'x', kette: [], aktiv: 'arbeiten', reiter: 'anlagen', mitAnlagen: m, einzel: true, abschnitteVon: () => null }).find(g => g.key === 'arbeiten').abschnitte.map(a => a.k);
t(G(true).includes('anlagen') && !G(false).includes('anlagen'), '„Je Anlage“ nur bei mehreren Anlagen');
t(auftragRoute('x', 'anlagen').reiter === 'anlagen' && auftragRoute('x', 'zeiten', 'anlage-' + 'a'.repeat(64)).abschnitt.length === 71, 'Adresse mit Filter auf eine Anlage');
console.log(`zuweisung: ${ok} ok, ${nok} Fehler`); if (nok) process.exit(1);
