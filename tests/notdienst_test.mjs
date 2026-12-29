// Notdienst: wirksamer Dienst, Arbeitszeiten, Feiertage, Vorplanen, Hinweise (rein). Aufruf: node tests/notdienst_test.mjs
import { readFileSync } from 'node:fs';
import * as N from '../web/js/notdienst.js';
let ok = 0, fehl = 0;
const t = (b, name, z) => { if (b) ok++; else { fehl++; console.log('FEHLER', name, z === undefined ? '' : JSON.stringify(z)); } };
const gl = (a, b, name) => t(JSON.stringify(a) === JSON.stringify(b), name, { ist: a, soll: b });
const X = JSON.parse(readFileSync(new URL('./beispieldaten/notdienst_faelle.json', import.meta.url)));
const kurz = L => L.map(s => [s.von, s.bis, s.person]);

// Gemeinsame Fälle mit dem Server
const K = N.kanon(X.personen);
for (const [a, b] of Object.entries(X.kanon)) t(K(a) === b, `kanon ${a}`, K(a));
const KZ = N.kanon(X.zuordnung.personen, X.zuordnung.konten); for (const [a, b] of Object.entries(X.zuordnung.kanon)) t(KZ(a) === b, `gleichnamiges Konto ${a}`, KZ(a));
t(KZ.namen.c1 === 'Curt Kiefer' && !('q1' in KZ.namen), 'gleichnamiges Konto: Name des Kontos', KZ.namen);
t(typeof K('p5') === 'string', 'kanon: im Kreis zusammengeführt endet trotzdem');
for (const f of X.faelle) gl(kurz(N.wirksam(X.dienste, f.wechsel, K)), f.erwartet, f.name);
const W0 = N.wirksam(X.dienste, [], K);
for (const [p, v, b, s] of X.haelt) t(N.haelt(W0, p, v, b) === s, `haelt ${p} ${v} ${b}`);
for (const [v, b, a, s] of X.ueberschneidet) t((N.ueberschneidet(X.dienste, v, b, a)?.id ?? null) === s, `ueberschneidet ${v}`);
for (const [z, s] of X.zeit) t(N.zeitOk(z) === s, `zeitOk ${z}`);
gl(N.wirksam(X.dienste, X.faelle[2].wechsel, K).map(s => [s.dienst, s.name, s.wechsel]).slice(0, 3), [['d1', 'Anna Amsel', []], ['d1', 'Clara Celle', ['w1']], ['d1', 'Anna Amsel', []]], 'wirksam: Dienst, Name, Wechsel');
// noch nicht bestätigte Zusage (ohne Zeit des Servers) zählt zuletzt
t(N.wirksam(X.dienste, [{ id: 'a', stand: 'angenommen', teile: [{ von: '2027-01-01T14:00', bis: '2027-01-08T08:00', ab: 'k4', an: 'p2' }] }, { id: 'b', stand: 'angenommen', entschieden: '2026-12-01T10:00:00', teile: [{ von: '2027-01-01T14:00', bis: '2027-01-08T08:00', ab: 'k1', an: 'k4' }] }], K)[0].person === 'p2', 'Zusage ohne Serverzeit zuletzt');

// Einstellung
const E = N.einstellung(null);
gl([E.startTag, E.startZeit, E.endeTag, E.endeZeit, E.vorlauf, E.kurz, E.land], [5, '14:00', 5, '08:00', 14, 1, 'NI'], 'Vorgabe');
gl(E.zeiten, { 1: { von: '08:00', bis: '17:00' }, 2: { von: '08:00', bis: '17:00' }, 3: { von: '08:00', bis: '17:00' }, 4: { von: '08:00', bis: '17:00' }, 5: { von: '08:00', bis: '14:00' }, 6: null, 7: null }, 'Vorgabe der Arbeitszeiten');
const E2 = N.einstellung({ startTag: 1, endeTag: 1, startZeit: '07:30', az_1: { von: '', bis: '' }, az_6: { von: '09:00', bis: '12:00' }, az_3: { von: '18:00', bis: '09:00' }, land: 'BY', vorlauf: 21, ft_20270816: { datum: '2027-08-16', name: 'Schützenfest' }, ft_20270817: null });
t(E2.startTag === 1 && E2.startZeit === '07:30' && E2.zeiten[1] === null && E2.zeiten[6].bis === '12:00' && E2.zeiten[3].bis === '17:00' && E2.land === 'BY' && E2.vorlauf === 21, 'eigene Werte; ungültige Arbeitszeit fällt auf die Vorgabe zurück', E2);
gl(E2.eigene, { '2027-08-16': 'Schützenfest' }, 'eigene Feiertage');

// Feiertage
const NI = N.feiertage(2027, 'NI');
gl(Object.keys(NI), ['2027-01-01', '2027-03-26', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-17', '2027-10-03', '2027-10-31', '2027-12-25', '2027-12-26'], 'Niedersachsen 2027');
t(NI['2027-03-26'] === 'Karfreitag' && NI['2027-05-06'] === 'Christi Himmelfahrt', 'Namen');
gl([2024, 2025, 2026, 2028, 2029, 2030].map(j => Object.entries(N.feiertage(j, 'NI')).find(x => x[1] === 'Ostermontag')[0]), ['2024-04-01', '2025-04-21', '2026-04-06', '2028-04-17', '2029-04-02', '2030-04-22'], 'Ostermontag');
const hat = (l, d, j = 2027) => `${j}-${d}` in N.feiertage(j, l);
t(hat('NW', '05-27') && !hat('NI', '05-27') && hat('BY', '01-06') && hat('BE', '03-08') && hat('MV', '03-08') && hat('SL', '08-15') && hat('TH', '09-20') && hat('SN', '11-17') && hat('BW', '11-01') && !hat('BW', '10-31') && hat('BB', '05-16'), 'Feiertage einzelner Länder');
t(Object.keys(N.LAENDER).length === 16, '16 Länder');
t(N.feiertage(2027, 'NI', E2.eigene)['2027-08-16'] === 'Schützenfest', 'eigener Feiertag dabei');

// Dienstzeiten: ohne Arbeitszeit, an Feiertagen ganz
const D = (von, bis, person = 'a', id = von) => ({ id, von, bis, person, name: person }), k = x => x;
const Z = L => N.dienstzeiten(N.wirksam(L, [], k), E).map(s => [s.von.slice(5), s.bis.slice(5), s.person]);
gl(Z([D('2027-01-15T14:00', '2027-01-22T08:00'), D('2027-01-22T14:00', '2027-01-29T08:00', 'b')]).slice(0, 6), [['01-15T14:00', '01-18T08:00', 'a'], ['01-18T17:00', '01-19T08:00', 'a'], ['01-19T17:00', '01-20T08:00', 'a'], ['01-20T17:00', '01-21T08:00', 'a'], ['01-21T17:00', '01-22T08:00', 'a'], ['01-22T14:00', '01-25T08:00', 'b']], 'normale Woche');
// Karfreitag 26.03.: Übergabe erst 14:00; Ostermontag 29.03. ganz im Dienst; Zeitumstellung 28.03. ohne Verschiebung
gl(Z([D('2027-03-19T14:00', '2027-03-26T08:00'), D('2027-03-26T14:00', '2027-04-02T08:00', 'b')]).slice(4, 7), [['03-25T17:00', '03-26T14:00', 'a'], ['03-26T14:00', '03-30T08:00', 'b'], ['03-30T17:00', '03-31T08:00', 'b']], 'Karfreitag und Ostern');
gl(Z([D('2027-12-31T14:00', '2028-01-07T08:00')]).slice(0, 2), [['12-31T14:00', '01-03T08:00', 'a'], ['01-03T17:00', '01-04T08:00', 'a']], 'Jahreswechsel');
gl(Z([D('2027-03-19T14:00', '2027-03-26T08:00')]).at(-1), ['03-25T17:00', '03-26T14:00', 'a'], 'Karfreitag ohne Nachfolger: bis zum üblichen Beginn');
gl(Z([D('2027-03-25T17:00', '2027-03-26T08:00'), D('2027-03-26T10:00', '2027-03-27T08:00', 'b')]).slice(0, 2), [['03-25T17:00', '03-26T10:00', 'a'], ['03-26T10:00', '03-27T08:00', 'b']], 'Nachfolger beginnt früher');
gl(N.dienstzeiten([], E), [], 'leer');

// Tag im Kalender
const WW = N.wirksam([D('2027-01-15T14:00', '2027-01-22T08:00'), D('2027-01-22T14:00', '2027-01-29T08:00', 'b')], [], k), ZZ = N.dienstzeiten(WW, E);
t(N.tagInfo(ZZ, '2027-01-18').haupt.person === 'a' && N.tagInfo(ZZ, '2027-01-18').teile.length === 2, 'Montag: zwei Zeiten, eine Person');
t(N.tagInfo(ZZ, '2027-01-22').haupt.person === 'b' && N.tagInfo(ZZ, '2027-01-22').teile[0].person === 'a', 'Übergabetag: der Neue vorn, beide Zeiten dabei');
t(N.tagInfo(ZZ, '2027-02-05').haupt === null, 'Tag ohne Dienst');
gl(N.tagInfo(ZZ, '2027-01-22').teile.map(x => [x.ab, x.bisUhr]), [['00:00', '08:00'], ['14:00', '24:00']], 'Zeiten des Tages');

// übliche Schicht, Wochen, Vorplanen
gl(N.schicht('2027-01-15', E), { von: '2027-01-15T14:00', bis: '2027-01-22T08:00' }, 'Schicht');
gl(N.schicht('2027-01-15', N.einstellung({ startTag: 5, endeTag: 1, endeZeit: '07:00' })), { von: '2027-01-15T14:00', bis: '2027-01-18T07:00' }, 'Schicht Freitag bis Montag');
gl([N.schichtZu('2027-01-15T13:59', E).von, N.schichtZu('2027-01-15T14:00', E).von, N.schichtZu('2027-01-14T10:00', E).von], ['2027-01-08T14:00', '2027-01-15T14:00', '2027-01-08T14:00'], 'Schicht zu einem Zeitpunkt');
t(N.wochen('2027-01-01', '2027-12-31', E).length === 53, '53 Schichten 2027', N.wochen('2027-01-01', '2027-12-31', E).length);
const V = N.vorplanen([D('2027-01-08T14:00', '2027-01-15T08:00', 'z')], '2027-01-01', '2027-01-31', ['a', 'b', 'c'], E);
gl([V.belegt, V.neu.map(x => [x.von.slice(5, 10), x.person])], [1, [['01-01', 'a'], ['01-15', 'b'], ['01-22', 'c'], ['01-29', 'a']]], 'Vorplanen reihum, Vorhandenes bleibt');
{ const X = N.vorplanen([], '2027-01-01', '2027-01-31', ['a'], { ...E, startZeit: '08:00', endeZeit: '14:00' }).neu; t(X.every((s, i) => !i || X[i - 1].bis <= s.von), 'Vorplanen erzeugt nie Überschneidungen, auch wenn das Ende nach dem Beginn liegt', X); }
gl(N.vorplanen([], '2027-01-01', '2027-01-31', [], E).neu, [], 'Vorplanen ohne Reihenfolge');

// Übergabezeiten innerhalb eines Dienstes (Auswahl beim Teilstück)
gl(N.grenzen({ von: '2027-01-15T14:00', bis: '2027-01-18T08:00' }, E), ['2027-01-15T14:00', '2027-01-16T08:00', '2027-01-17T08:00', '2027-01-18T08:00'], 'Übergabezeiten');

// nächster Dienst, Änderungen, Erinnerungen
t(N.naechster(WW, 'b', '2027-01-10T00:00').von === '2027-01-22T14:00' && N.naechster(WW, 'a', '2027-01-20T00:00').von === '2027-01-15T14:00' && N.naechster(WW, 'a', '2027-01-22T08:00') === null, 'nächster bzw. laufender Dienst');
gl(N.aenderungen([{ von: '2027-01-01T14:00', bis: '2027-01-08T08:00' }, { von: '2027-02-05T14:00', bis: '2027-02-12T08:00' }], [{ von: '2027-02-05T14:00', bis: '2027-02-12T08:00' }, { von: '2027-03-05T14:00', bis: '2027-03-12T08:00' }], '2027-01-10T00:00'), { neu: [{ von: '2027-03-05T14:00', bis: '2027-03-12T08:00' }], weg: [] }, 'Änderungen: Vergangenes zählt nicht');
gl(N.aenderungen([{ von: '2027-02-05T14:00', bis: '2027-02-12T08:00' }], [], '2027-01-10T00:00').weg.length, 1, 'Änderungen: weggefallen');
const R = N.erinnerungen(WW, 'b', E, '2027-01-07T12:00');
gl(R.map(r => r.zeit), ['2027-01-08T09:00', '2027-01-21T09:00'], 'Erinnerungen 14 Tage und 1 Tag vorher');
t(/Fr\.? 22\.01\.2027/.test(R[0].text) && !/14:00/.test(R[0].text) && !!R[0].titel, 'Text der Erinnerung', R[0]);
gl(N.erinnerungen(WW, 'b', E, '2027-01-08T09:00').length, 1, 'Vergangene Erinnerung entfällt');
gl(N.erinnerungen(WW, 'b', N.einstellung({ vorlauf: 0, kurz: 0 }), '2027-01-01T00:00'), [], 'ausgeschaltet');
gl(N.ablauf({ teile: [{ von: '2027-01-16T08:00' }, { von: '2027-01-03T08:00' }] }), '2027-01-03T08:00', 'Anfrage endet mit dem früheren Beginn');
gl(N.spanne('2027-01-15T14:00', '2027-01-22T08:00', E), 'Fr 15.01. bis Fr 22.01.2027', 'Zeitraum nur mit Wochentag und Datum');
gl(N.spanne('2026-12-25T14:00', '2027-01-01T08:00'), 'Fr 25.12.2026 bis Fr 01.01.2027', 'Zeitraum über den Jahreswechsel');
gl(N.spanne('2027-01-16T08:00', '2027-01-17T12:30', E), 'Sa 16.01. bis So 17.01.2027 12:30', 'Uhrzeit nur, wenn sie von der üblichen abweicht');
// einzelne Tage antippen: der Zeitraum bleibt zusammenhängend
const G7 = N.grenzen({ von: '2027-01-15T14:00', bis: '2027-01-22T08:00' }, E), klick = (von, bis, i) => { const r = N.tagKlick(G7, von, bis, i); return [r.von.slice(8), r.bis.slice(8)]; };
gl(N.tageVon(G7).map(x => x.text), ['Fr 15.01.', 'Sa 16.01.', 'So 17.01.', 'Mo 18.01.', 'Di 19.01.', 'Mi 20.01.', 'Do 21.01.'], 'sieben Tage zum Antippen');
gl(N.tageVon(['2027-01-16T02:00', '2027-01-16T08:00', '2027-01-17T08:00']).map(x => x.text), ['Sa 16.01. 02:00', 'Sa 16.01. 08:00'], 'zweimal derselbe Tag: mit Uhrzeit');
gl(klick('', '', 1), ['16T08:00', '17T08:00'], 'erster Tag'); gl(klick('2027-01-16T08:00', '2027-01-17T08:00', 3), ['16T08:00', '19T08:00'], 'späterer Tag erweitert');
gl(klick('2027-01-17T08:00', '2027-01-18T08:00', 0), ['15T14:00', '18T08:00'], 'früherer Tag erweitert'); gl(klick('2027-01-16T08:00', '2027-01-19T08:00', 1), ['17T08:00', '19T08:00'], 'erster Tag noch einmal: abwählen');
gl(klick('2027-01-16T08:00', '2027-01-19T08:00', 3), ['16T08:00', '18T08:00'], 'letzter Tag noch einmal: abwählen'); gl(klick('2027-01-15T14:00', '2027-01-22T08:00', 3), ['15T14:00', '19T08:00'], 'Tag in der Mitte: neues Ende');
gl(klick('2027-01-16T08:00', '2027-01-17T08:00', 1), ['', ''], 'einziger Tag noch einmal: nichts gewählt'); gl(klick('2027-01-16T10:00', '2027-01-18T12:00', 4), ['16T10:00', '20T08:00'], 'eigene Uhrzeit am Beginn bleibt');
t(N.kw('2027-01-01') === 53 && N.kw('2027-01-04') === 1 && N.kw('2026-12-31') === 53, 'Kalenderwoche');
console.log(`${ok} bestanden, ${fehl} fehlgeschlagen`); process.exit(fehl ? 1 : 0);
