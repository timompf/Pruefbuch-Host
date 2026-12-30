// Plausibilität der Eingaben (27.12.2026) – reine Regeln in web/js/angaben.js
import assert from 'node:assert/strict';
import * as G from '../web/js/angaben.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('  ok  ' + name); };
const H = '2026-12-27';

t('Datum: nur echte Kalendertage', () => {
  assert.equal(G.istDatum('2026-02-28'), true); assert.equal(G.istDatum('2026-02-30'), false); assert.equal(G.istDatum('2026-13-01'), false); assert.equal(G.istDatum(''), false);
});
t('Zukunft: erst ab morgen, leeres Datum nie', () => {
  assert.equal(G.inZukunft('2026-12-27', H), false); assert.equal(G.inZukunft('2026-12-28', H), true); assert.equal(G.inZukunft('', H), false); assert.equal(G.inZukunft(undefined, H), false);
});
t('Zahl: leer = null, Komma erlaubt, sonst Fehler mit Feldname und Grenzen', () => {
  assert.equal(G.zahlAngabe('', 'Wartungszeit'), null); assert.equal(G.zahlAngabe('7,5', 'Wartungszeit'), 7.5);
  assert.throws(() => G.zahlAngabe('2h', 'Wartungszeit'), /Wartungszeit.*Zahl/); assert.throws(() => G.zahlAngabe('-1', 'Wartungszeit', { min: 0, max: 2000 }), /Wartungszeit.*0 bis 2\.?000/);
});
t('Zeitraum: Ende nach Beginn, kein Ende ohne Beginn', () => {
  assert.equal(G.zeitraumFehler('08:00', '09:00'), ''); assert.equal(G.zeitraumFehler('08:00', ''), ''); assert.equal(G.zeitraumFehler('', ''), '');
  assert.match(G.zeitraumFehler('08:00', '08:00'), /nach/); assert.match(G.zeitraumFehler('09:00', '08:00'), /nach/); assert.match(G.zeitraumFehler('', '08:00'), /Beginn/);
});
t('E-Mail und Postleitzahl', () => {
  assert.equal(G.mailOk('a@example.org'), true); assert.equal(G.mailOk(''), true); assert.equal(G.mailOk('a@example'), false); assert.equal(G.mailOk('a example.org'), false);
  assert.equal(G.mailOk('a@example.org; b@example.org'), true); assert.equal(G.mailOk('a@example.org, b'), false);
  assert.equal(G.plzOk('30159'), true); assert.equal(G.plzOk(''), true); assert.equal(G.plzOk('3015'), false); assert.equal(G.plzOk('D-30159'), false);
});
t('Vertrag und Intervall', () => {
  const ohne = 'Kein Wartungsvertrag';
  assert.equal(G.vertragFrage('Vollwartung', [true, true, true, true], ohne), ''); assert.equal(G.vertragFrage(ohne, [false, false, false, false], ohne), '');
  assert.match(G.vertragFrage(ohne, [true, false, false, false], ohne), /keine Wartung/); assert.equal(G.vertragFrage(ohne, null, ohne), '');
});
t('Meldergruppen: Art der Gruppe zum Meldertyp', () => {
  assert.equal(G.gruppenArt('DKM'), 'hand'); assert.equal(G.gruppenArt('TM'), 'tech'); assert.equal(G.gruppenArt('ORM'), 'auto'); assert.equal(G.gruppenArt('FSE'), 'hand');
  assert.equal(G.gruppenFrage('hand', 'DKM'), ''); assert.equal(G.gruppenFrage('auto', 'ORM'), ''); assert.equal(G.gruppenFrage('auto', ''), ''); assert.equal(G.gruppenFrage('', 'ORM'), '');
  assert.equal(G.gruppenFrage('tech', 'FSE'), '');
  assert.match(G.gruppenFrage('auto', 'DKM'), /nicht automatisch/); assert.match(G.gruppenFrage('hand', 'ORM'), /automatisch/); assert.match(G.gruppenFrage('auto', 'TM'), /technisch/);
});
t('Melderalter: unlesbar oder in der Zukunft', () => {
  assert.equal(G.alterFehler('', null, H), ''); assert.equal(G.alterFehler('05.19', { j: 2019, m: 5, t: 1 }, H), ''); assert.equal(G.alterFehler('2026', { j: 2026, m: 12, t: 31, nurJahr: true }, H), '');
  assert.match(G.alterFehler('05.29', { j: 2029, m: 5, t: 1 }, H), /Zukunft/); assert.match(G.alterFehler('neu', null, H), /MM\.JJ/); assert.equal(G.alterFehler('7', null, H), '');   // 7 = Alter in Jahren
  assert.match(G.alterFehler('31.02.2020', { j: 2020, m: 2, t: 31 }, H), /gibt es nicht/);
});
t('Betriebsspannung: Angabe, sonst Messwert, sonst 24 V', () => {
  assert.equal(G.nennSpannung({ ub: '12' }), 12); assert.equal(G.nennSpannung({ ub: '24' }), 24); assert.equal(G.nennSpannung({}), 24); assert.equal(G.nennSpannung({ ul: '13,7' }), 12); assert.equal(G.nennSpannung({ ul: '27,3' }), 24); assert.equal(G.nennSpannung({ ua: '12,9' }), 12);
});
t('Ladespannung: eine Grenze je 12 V, abweichende Angabe am Netzteil', () => {
  assert.deepEqual(G.ladeGrenzen({ ub: '24' }), { von: 26.8, bis: 27.8, eigen: false }); assert.deepEqual(G.ladeGrenzen({ ub: '12' }), { von: 13.4, bis: 13.9, eigen: false });
  for (const v of ['14,4–14,6', '14.4 - 14.6', '14,4 bis 14,6 V']) assert.deepEqual(G.ladeGrenzen({ ub: '12', ulv: v }), { von: 14.4, bis: 14.6, eigen: true }, v);
  assert.deepEqual(G.ladeGrenzen({ ub: '12', ulv: '14,5' }), { von: 14.3, bis: 14.7, eigen: true });
  assert.equal(G.ladeAusserhalb({ ub: '12', ul: '14,5' }), true); assert.equal(G.ladeAusserhalb({ ub: '12', ul: '14,5', ulv: '14,4–14,6' }), false); assert.equal(G.ladeAusserhalb({ ub: '12', ul: '13,6', ulv: '14,4–14,6' }), true);
  assert.equal(G.ladeAusserhalb({ ub: '24', ul: '28,2' }), true); assert.equal(G.ladeAusserhalb({ ub: '24', ul: '27,8' }), false); assert.equal(G.ladeAusserhalb({ ub: '24', ul: '' }), false);
  assert.throws(() => G.netzZahlen({ ulv: 'hoch' }), /Hersteller/); assert.throws(() => G.netzZahlen({ ulv: '14,6–14,4' }), /Hersteller/); G.netzZahlen({ ulv: '14,4–14,6' }); G.netzZahlen({ ulv: '' });
});
t('Netzteil: Rückfragen und Fehler', () => {
  assert.deepEqual(G.netzFragen({ ub: '24', anz: '2', einbau: '2024-01-01' }, H), []); assert.deepEqual(G.netzFragen({}, H), []);
  assert.deepEqual(G.netzFehlt({}), ['Anzahl Akkus', 'Kapazität', 'Ruhestrom', 'Alarmstrom']); assert.deepEqual(G.netzFehlt({ anz: '2', ah: '7,2', ir: '100', ia: '0' }), []);
  assert.deepEqual(G.netzFehlt({ anz: '2', ah: '7', ir: '100', richtwert: true }), []); assert.deepEqual(G.netzFehlt({ anz: '0', ah: '7', ir: 'x', ia: '1' }), ['Anzahl Akkus', 'Ruhestrom']);
  assert.match(G.netzFragen({ ub: '24', anz: '3' }, H)[0], /24 V/); assert.match(G.netzFragen({ einbau: '2027-01-01' }, H)[0], /Zukunft/);
  assert.throws(() => G.netzZahlen({ ir: '12mA' }), /Ruhestrom.*Zahl/); assert.throws(() => G.netzZahlen({ anz: '1,5' }), /Anzahl Akkus.*ganze/); assert.throws(() => G.netzZahlen({ ia: '-3' }), /Alarmstrom/); G.netzZahlen({ temp: '-5', ul: '27,3', anz: '2' });
});
t('Tagessumme je Techniker über alle Aufträge: Stunden und Fahrzeit', () => {
  const B = [{ typ: 'stunde', datum: H, techniker: 'A', std: 8, fahrzeit: 1 }, { typ: 'stunde', datum: H, techniker: 'B', std: 5 }, { typ: 'stunde', datum: '2026-12-26', techniker: 'A', std: 5 }, { typ: 'stunde', datum: H, techniker: 'A', std: 3, weg: true }, { typ: 'lieferung', datum: H, menge: 3 }];
  assert.equal(G.tagesSumme(B, H, 'A'), 9); assert.equal(G.tagesSumme(B, H, 'a', (x, y) => x.toLowerCase() === y.toLowerCase()), 9); assert.equal(G.tagesSumme([], H, 'A'), 0);
});
t('Arbeitszeit: ab 10 h am Tag wird nachgefragt', () => {
  assert.equal(G.langerTag('Ada', '28.12.2026', 9.75), ''); assert.match(G.langerTag('Ada', '28.12.2026', 10), /Ada.*28\.12\.2026.*10 h/); assert.match(G.langerTag('Ada', '28.12.2026', 11.5), /11,5 h/);
});
t('Rücklieferung: höchstens, was geliefert ist', () => {
  const B = [{ typ: 'lieferung', pid: 'p1', menge: 10 }, { typ: 'rueck', pid: 'p1', menge: 4 }, { typ: 'lieferung', text: 'Kabel', menge: 5 }, { typ: 'lieferung', pid: 'p1', menge: 9, weg: true }];
  assert.equal(G.nochGeliefert(B, { pid: 'p1' }), 6); assert.equal(G.nochGeliefert(B, { text: ' kabel ' }), 5); assert.equal(G.nochGeliefert(B, { pid: 'p2' }), 0);
});
t('Ergebnis „ohne Einschränkung“ und Mängel widersprechen sich', () => {
  assert.equal(G.mangelWiderspruch('gut', 'gut', 0), ''); assert.match(G.mangelWiderspruch('gut', 'gut', 1), /„gut“.*1 Mangel/); assert.match(G.mangelWiderspruch('gut', 'gut', 3), /3 Mängel/);
  assert.match(G.mangelWiderspruch('gut', 'schlecht', 0), /„schlecht“.*kein Mangel/); assert.equal(G.mangelWiderspruch('gut', 'schlecht', 2), ''); assert.equal(G.mangelWiderspruch('gut', '', 2), '');
});
t('Termine beim Abschluss: vergangene erledigt, künftige bleiben', () => {
  const T = [{ id: '1', datum: '2026-12-01' }, { id: '2', datum: H }, { id: '3', datum: '2027-01-05' }, { id: '4', datum: '2026-12-01', erledigt: true }, { id: '5', datum: '' }];
  const r = G.termineBeimAbschluss(T, H); assert.deepEqual(r.erledigt.map(x => x.id), ['1', '2']); assert.deepEqual(r.offen.map(x => x.id), ['3', '5']);
});
t('Schritt fertig: ein Termin mit weiteren Gründen bleibt offen, mit dem Auftrag endet er', () => {
  const T = [{ id: '1', datum: H, art: 'Wartung', weitereArten: ['Inbetriebnahme'] }, { id: '2', datum: H, art: 'Wartung', weitereArten: [] }], ids = L => L.map(x => x.id).join();
  const s = G.termineBeimAbschluss(T, H, true), a = G.termineBeimAbschluss(T, H); assert.equal(ids(s.erledigt), '2'); assert.equal(ids(s.offen), '1'); assert.equal(ids(a.erledigt), '1,2');
});
console.log(`angaben: ${n} Prüfungen in Ordnung`);
