// Termine über mehrere Tage, Folgetermine, mehrere Arten (30.12.2026) – Rechenregeln in web/js/terminplan.js und terminarten.js
import assert from 'node:assert/strict';
import * as P from '../web/js/terminplan.js';
import * as T from '../web/js/terminarten.js';
import { einstellung } from '../web/js/notdienst.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('  ok  ' + name); };
const E = einstellung({}), kurz = L => L.map(x => x.an ? `${x.tag.slice(8)} ${x.von}-${x.bis}` : `${x.tag.slice(8)} frei: ${x.grund}`);
const W = { datum: '2027-01-14', bisDatum: '2027-01-19', tage: 'arbeit' };      // Do bis Di

t('Arbeitstage: Zeiten je Wochentag, Wochenende frei', () => {
  assert.deepEqual(kurz(P.tagesplan(W, E)), ['14 08:00-17:00', '15 08:00-14:00', '16 frei: Wochenende', '17 frei: Wochenende', '18 08:00-17:00', '19 08:00-17:00']);
  assert.deepEqual(P.summe(P.tagesplan(W, E)), { tage: 4, stunden: 33 });
});
t('Feiertag ist frei und nennt seinen Namen; auch ein eigener freier Tag', () => {
  assert.deepEqual(kurz(P.tagesplan({ datum: '2026-12-31', bisDatum: '2027-01-02', tage: 'arbeit' }, E)), ['31 08:00-17:00', '01 frei: Neujahr', '02 frei: Wochenende']);
  const e = einstellung({ ft_20270118: { datum: '2027-01-18', name: 'Betriebsausflug' } }); assert.equal(P.amTagPlan(W, '2027-01-18', e), null);
});
t('Werktag ohne Arbeitszeit ist frei', () => { const e = einstellung({ az_5: { von: '', bis: '' } }); assert.equal(P.tagesplan(W, e)[1].grund, 'keine Arbeitszeit'); });
t('Abweichung je Tag geht vor: Zeit, frei, Samstag dazu', () => {
  const x = { ...W, tg_20270114: { von: '10:00', bis: '17:00' }, tg_20270116: { von: '09:00', bis: '12:00' }, tg_20270119: { frei: true } }, L = P.tagesplan(x, E);
  assert.deepEqual(kurz(L), ['14 10:00-17:00', '15 08:00-14:00', '16 09:00-12:00', '17 frei: Wochenende', '18 08:00-17:00', '19 frei: abgewählt']);
  assert.deepEqual(L.map(z => z.eigen), [true, false, true, false, false, true]);
});
t('Uhrzeit des Termins gilt für jeden nicht geänderten Tag', () => {
  assert.deepEqual(kurz(P.tagesplan({ ...W, zeit: '07:00', bis: '12:00', tg_20270115: { von: '09:00', bis: '10:00' } }, E)).slice(0, 2), ['14 07:00-12:00', '15 09:00-10:00']);
  assert.equal(P.summe(P.tagesplan({ ...W, zeit: '07:00' }, E)).stunden, null, 'ohne Ende keine Stundensumme');
});
t('Alle Tage: auch Wochenende, mit üblicher Arbeitszeit', () => assert.deepEqual(kurz(P.tagesplan({ ...W, tage: 'alle' }, E)).slice(1, 4), ['15 08:00-14:00', '16 08:00-17:00', '17 08:00-17:00']));
t('Bestand und Urlaub ohne Tagesplan: jeder Tag, keine Zeit', () => {
  const u = { datum: '2027-01-15', bisDatum: '2027-01-18' };
  assert.deepEqual(kurz(P.tagesplan(u, E)), ['15 -', '16 -', '17 -', '18 -']); assert.ok(P.amTagPlan(u, '2027-01-17', E)); assert.equal(P.amTagPlan(u, '2027-01-19', E), null);
});
t('eintägig: Zeit des Termins, auch am Sonntag; ohne Datum nichts', () => {
  assert.deepEqual(kurz(P.tagesplan({ datum: '2027-01-17', zeit: '08:00', bis: '12:00', tage: 'arbeit' }, E)), ['17 08:00-12:00']); assert.deepEqual(P.tagesplan({}, E), []);
});
t('nächster Tag ab heute überspringt freie Tage', () => {
  assert.equal(P.naechsterTag(W, '2027-01-16', E), '2027-01-18'); assert.equal(P.naechsterTag(W, '2027-01-01', E), '2027-01-14'); assert.equal(P.naechsterTag(W, '2027-01-20', E), '');
});
t('Speichern: Ränder rücken auf gewählte Tage, Überflüssiges fällt weg', () => {
  const f = P.planFelder({ datum: '2027-01-16', bisDatum: '2027-01-24', zeit: '', bis: '', tage: 'arbeit', tg_20270118: { von: '08:00', bis: '17:00' }, tg_20270119: { frei: true }, tg_20270301: { frei: true } }, E);
  assert.equal(f.datum, '2027-01-18'); assert.equal(f.bisDatum, '2027-01-22'); assert.equal(f.tage, 'arbeit');
  assert.deepEqual([f.tg_20270118, f.tg_20270119, f.tg_20270301], [null, { frei: true }, null], 'gleich der Vorgabe oder außerhalb: entfernt');
});
t('Speichern: bleibt ein Tag übrig, ist der Termin eintägig mit dessen Zeit', () => {
  const f = P.planFelder({ datum: '2027-01-15', bisDatum: '2027-01-17', zeit: '', bis: '', tage: 'arbeit' }, E);
  assert.deepEqual([f.datum, f.bisDatum, f.tage, f.zeit, f.bis], ['2027-01-15', '', '', '08:00', '14:00']);
});
t('Speichern: Fehler nennen den Tag', () => {
  assert.throws(() => P.planFelder({ datum: '2027-01-16', bisDatum: '2027-01-17', tage: 'arbeit' }, E), /mindestens einen Tag/);
  assert.throws(() => P.planFelder({ ...W, tg_20270118: { von: '12:00', bis: '10:00' } }, E), /Mo 18\.01\..*nach dem Beginn/);
  assert.throws(() => P.planFelder({ ...W, bisDatum: '2027-01-10' }, E), /vor dem ersten/); assert.throws(() => P.planFelder({ datum: '2027-01-14', bis: '10:00' }, E), /Beginn/);
});
t('Überschneidung: gleicher Techniker, Zeit berührt; Abwesenheit immer', () => {
  const L = [{ id: 'a', techniker: 'Ada Admin', datum: '2027-01-18', zeit: '08:00', bis: '10:00', art: 'Wartung' }, { id: 'b', techniker: 'Tom', datum: '2027-01-18', zeit: '08:00', bis: '10:00' },
    { id: 'c', techniker: 'ada admin', datum: '2027-01-18', bisDatum: '2027-01-20', art: 'Urlaub / Abwesenheit' }, { id: 'd', techniker: 'Ada Admin', datum: '2027-01-18', art: 'Lieferung' }, { id: 'e', techniker: 'Ada Admin', datum: '2027-01-18', zeit: '09:00', bis: '11:00', erledigt: true }];
  const s = x => x.toLowerCase(), f = (von, bis, id = '') => P.belegt(L, { techniker: 'Ada Admin', id, tag: '2027-01-18', von, bis }, E, s).map(x => x.t.id);
  assert.deepEqual(f('09:00', '12:00'), ['a', 'c']); assert.deepEqual(f('10:00', '12:00'), ['c'], 'direkt danach ist frei'); assert.deepEqual(f('', ''), ['c']); assert.deepEqual(f('09:00', '12:00', 'a'), ['c']);
  const zwei = P.belegt([{ id: 'x', datum: '2027-01-18', zeit: '08:00', bis: '10:00', art: 'Montage', techniker: ['Bob Bau', 'Ada Admin'] }], { techniker: ['Ada Admin', 'Tom Tech'], tag: '2027-01-18', von: '09:00', bis: '11:00' }, E, s);
  assert.deepEqual(zwei.map(x => [x.t.id, x.wer]), [['x', ['Ada Admin']]]);      // mehrere Techniker: genannt wird, wer doppelt eingetragen ist
  assert.deepEqual(P.belegt(L, { techniker: '', tag: '2027-01-18', von: '08:00', bis: '09:00' }, E, s), []);
});
t('Folgetermine: „2 von 3“ nach Datum, allein keine Angabe', () => {
  const m = P.folgeStand([{ id: 'x', folge: 'x', datum: '2027-02-01' }, { id: 'y', folge: 'x', datum: '2027-03-01' }, { id: 'z', folge: 'x', datum: '2027-02-10' }, { id: 'q', folge: 'q', datum: '2027-02-10' }, { id: 'r', datum: '2027-02-10' }]);
  assert.deepEqual([...m], [['x', { nr: 1, von: 3 }], ['z', { nr: 2, von: 3 }], ['y', { nr: 3, von: 3 }]]);
});
t('mehrere Arten: Wartung führt, nichts doppelt, Text', () => {
  assert.deepEqual(T.artenOrdnen(['Inbetriebnahme', 'Wartung', '', 'Wartung']), { art: 'Wartung', weitereArten: ['Inbetriebnahme'] }); assert.deepEqual(T.artenOrdnen(['Montage']), { art: 'Montage', weitereArten: [] });
  assert.equal(T.artText({ art: 'Wartung', weitereArten: ['Inbetriebnahme'] }), 'Wartung, Inbetriebnahme'); assert.equal(T.artText({ titel: 'Schulung X' }), 'Schulung X'); assert.deepEqual(T.artenVon({}), []);
  assert.deepEqual(T.artenVon({ art: 'Montage', weitereArten: 'kaputt' }), ['Montage']);
});
t('verschieben: Dauer bleibt, Tagesänderungen entfallen, unpassendes Ende wird leer', () => {
  const m = { datum: '2027-01-21', bisDatum: '2027-01-26', tage: 'arbeit', zeit: '08:00', bis: '12:00', tg_20270122: { frei: true } };
  assert.deepEqual(P.verschieben(m, '2027-01-14', '08:00'), { datum: '2027-01-14', bisDatum: '2027-01-19', tg_20270122: null });
  assert.deepEqual(P.verschieben(m, '2027-01-21', '14:00'), { zeit: '14:00', bis: '' });
  assert.deepEqual(P.verschieben(m, '2027-01-21', '08:00'), {});
  assert.deepEqual(P.verschieben({ datum: '2027-01-21', zeit: '' }, '2027-01-22', '09:00'), { datum: '2027-01-22', zeit: '09:00' });
});
t('zu langer Zeitraum: Meldung statt stillem Kürzen', () => assert.throws(() => P.planFelder({ datum: '2027-01-04', bisDatum: '2031-01-20', tage: 'arbeit' }, E), /drei Jahre/));
console.log(`terminplan: ${n} Prüfungen in Ordnung`);
