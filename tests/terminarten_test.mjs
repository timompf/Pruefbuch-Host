// Gemeinsame Terminart-Liste und mehrtägige eigene Termine (28.12.2026) – reine Regeln in web/js/terminarten.js
import assert from 'node:assert/strict';
import * as T from '../web/js/terminarten.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('  ok  ' + name); };

t('Vorgabe: eine Liste für alle Termine, „Sonstiges“ am Ende, nichts doppelt', () => {
  const L = T.terminarten({}); assert.equal(L.at(-1), 'Sonstiges'); assert.equal(new Set(L).size, L.length);
  for (const a of ['Wartung', 'Inspektion', 'Montage', 'Besprechung', 'Schulung', 'Werkstatt', 'Urlaub / Abwesenheit']) assert.ok(L.includes(a), a);
});
t('eigene Terminzwecke aus älteren Ständen bleiben, eigene Termine kommen dazu', () => {
  assert.deepEqual(T.terminarten({ terminzweck: ['Wartung', 'Nachschau', 'Sonstiges'] }), ['Wartung', 'Nachschau', 'Besprechung', 'Schulung', 'Werkstatt', 'Urlaub / Abwesenheit', 'Sonstiges']);
});
t('gespeicherte Terminarten gelten genau so', () => assert.deepEqual(T.terminarten({ terminzweck: ['Alt'], terminart: ['Wartung', 'Urlaub'] }), ['Wartung', 'Urlaub']));
t('angeboten wird, was zum Termin passt', () => {
  const L = ['Wartung', 'Wartung BMA', 'Inspektion', 'Montage', 'Urlaub / Abwesenheit', 'Krankheit', 'Sonstiges'];
  assert.deepEqual(T.artenFuer(L, 'anlage'), ['Wartung', 'Wartung BMA', 'Inspektion', 'Montage', 'Sonstiges']);
  assert.deepEqual(T.artenFuer(L, 'eigen'), ['Montage', 'Urlaub / Abwesenheit', 'Krankheit', 'Sonstiges']);
});
t('Enddatum: vor dem Beginn ist ein Fehler, sehr lang eine Rückfrage, gleicher Tag = eintägig', () => {
  assert.match(T.bisFehler('2027-01-10', '2027-01-09'), /vor dem/); assert.equal(T.bisFehler('2027-01-10', '2027-01-10'), ''); assert.equal(T.bisFehler('2027-01-10', ''), '');
  assert.equal(T.bisFrage('2027-01-10', '2027-01-24'), ''); assert.match(T.bisFrage('2027-01-10', '2028-01-24'), /380 Tage/);
});
t('mehrtägig: letzter Tag, Tage dazwischen, Überschneidung mit einem Zeitraum', () => {
  const u = { datum: '2026-12-28', bisDatum: '2027-01-04' }, e = { datum: '2026-12-28' };
  assert.equal(T.letzterTag(u), '2027-01-04'); assert.equal(T.letzterTag(e), '2026-12-28'); assert.equal(T.letzterTag({}), '');
  assert.ok(T.amTag(u, '2027-01-01') && T.amTag(u, '2027-01-04') && !T.amTag(u, '2027-01-05') && !T.amTag(e, '2026-12-29') && !T.amTag({}, '2026-12-29'));
  assert.ok(T.imMonat(u, '2027-01') && T.imMonat(u, '2026-12') && !T.imMonat(u, '2027-02') && !T.imMonat({}, '2027-01'));
  assert.ok(T.imMonat({ datum: '2026-11-20', bisDatum: '2027-01-04' }, '2026-12'), 'Monat liegt ganz im Zeitraum');
});
console.log(`terminarten: ${n} Prüfungen in Ordnung`);
