// Fachlogik-Tests (Akku-Überbrückung, Akku- und Meldertausch, Datumsformate, Lebensdauer, Steuergruppen, Ruhestrom). Aufruf: node tests/fach_test.mjs
// Rechenlogik aus fach.js ohne Browser: Abhängigkeiten werden durch Platzhalter ersetzt
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let src = fs.readFileSync(BASIS + '/web/js/fach.js', 'utf8').replace(/^import .*$/gm, '');
src = fs.readFileSync(BASIS + '/web/js/vertrag.js', 'utf8').replace(/^export /gm, '') + '\n' + src;   // reine Regeln aus vertrag.js (fach.js importiert sie)
const kern = fs.readFileSync(BASIS + '/web/js/kern.js', 'utf8');
const zahlSrc = kern.match(/export (const zahl[^\n]*|function zahl[\s\S]*?\n})/);
const pre = `const RR = await import('${pathToFileURL(BASIS + '/web/js/rollenrechte.js').href}');
const ST = await import('${pathToFileURL(BASIS + '/web/js/stamm.js').href}');
const PG = await import('${pathToFileURL(BASIS + '/web/js/punktgeraete.js').href}');
const { nennSpannung, ladeGrenzen, ladeAusserhalb } = await import('${pathToFileURL(BASIS + '/web/js/angaben.js').href}');
const AR = await import('${pathToFileURL(BASIS + '/web/js/arbeiten.js').href}');
const { terminarten, artenFuer, letzterTag } = await import('${pathToFileURL(BASIS + '/web/js/terminarten.js').href}');
const VG = {}; const DBT = { objekt: [], anlage: [] }; const hol = id => id === 'vorgaben' ? VG : Object.values(DBT).flat().find(x => x && x.id === id) || null; const liste = (art, f) => (DBT[art] || []).filter(x => !f || f(x)); const listeVon = (art, feld, wert, f) => liste(art, x => (x[feld] === wert || (x.anlagen || []).includes(wert)) && (!f || f(x))); const S = { benutzer: { rolle: 'Administrator' } };
const sortDe = (a, b) => String(a||'').localeCompare(String(b||'')); const klein = s => String(s||'').toLowerCase(); const heute = () => '2026-12-04';
const jahrVon = d => +String(d).slice(0,4); const quartalVon = d => Math.ceil(+String(d).slice(5,7)/3); const esc = s => s; const de = s => s;
${zahlSrc ? zahlSrc[0].replace(/^export /, '') : 'const zahl = v => parseFloat(String(v).replace(",", "."));'}
`;
const MOD = path.join(BASIS, 'tests', '.fach_mod.mjs'); fs.writeFileSync(MOD, pre + src + '\nexport { VG, DBT, S };');
globalThis.fetch = async () => ({ json: async () => JSON.parse(fs.readFileSync(BASIS + '/web/katalog.json', 'utf8')) });
const F = await import(pathToFileURL(MOD).href + '?' + Date.now()); await F.katalogLaden();
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x ?? ''); } };
// Akku: 2× 12 V 12 Ah an 24 V, Ruhestrom 200 mA, Alarm 800 mA, Faktor 1,25 → (12/1,25 − 0,4)/0,2 = 46 h
t(Math.abs(F.stunden({ ah: '12', anz: '2', ub: '24', ir: '200', ia: '800', bf: '1,25' }) - 46) < 1e-9, 'Überbrückung 24 V', F.stunden({ ah: '12', anz: '2', ub: '24', ir: '200', ia: '800', bf: '1,25' }));
t(Math.abs(F.stunden({ ah: '7,2', anz: '2', ub: '12', ir: '100', ia: '500', bf: '1,25' }) - (14.4/1.25-0.25)/0.1) < 1e-9, 'zwei parallel an 12 V');
t(F.stunden({ ah: '12', anz: '1', ub: '24', ir: '200' }) === 0, 'ein Akku an 24 V = keine Kapazität');
// 27.12.2026: Ladespannung – eine Grenze, Netzteil mit hoher Ladespannung (14,4 bis 14,6 V) ohne Hinweis
t(F.messHinweise({ ub: '24', ul: '28,2' }).some(x => x.includes('26,8 bis 27,8')), 'Ladespannung 28,2 V an 24 V gemeldet', F.messHinweise({ ub: '24', ul: '28,2' }));
t(!F.messHinweise({ ub: '12', ul: '14,5', ua: '14,5', ulv: '14,4–14,6' }).length, 'hohe Ladespannung laut Hersteller ohne Hinweis', F.messHinweise({ ub: '12', ul: '14,5', ua: '14,5', ulv: '14,4–14,6' }));
t(!F.messHinweise({ ub: '24', ul: '28,2' }, false).length, 'Ladespannung in der Wartung nur einmal gemeldet');
// Lastenheft 16.12. (1.6, A2): Überbrückungszeit mit Richtwert (fehlender Alarmstrom = 2 × Ruhestrom, nur auf Wunsch)
{ const N = { ah: '12', anz: '2', ub: '24', ir: '200', bf: '1,25' }, mit = F.ueberbrueckung({ ...N, ia: '800' });
  t(mit.richtwert === false && Math.abs(mit.h - F.stunden({ ...N, ia: '800' })) < 1e-9, 'A2: mit Alarmstrom → Wert wie stunden, kein Richtwert', mit);
  const ohne = F.ueberbrueckung(N); t(ohne.h === null && ohne.grund === 'alarmstrom fehlt' && !ohne.richtwert, 'A2: ohne Alarmstrom und ohne Richtwert → nicht berechenbar', ohne);
  const rw = F.ueberbrueckung({ ...N, richtwert: true }); t(rw.richtwert === true && Math.abs(rw.h - F.stunden({ ...N, ia: '400' })) < 1e-9, 'A2: Richtwert → Alarmstrom = 2 × Ruhestrom', rw);
  const rw2 = F.ueberbrueckung({ ...N, ia: '800', richtwert: true }); t(rw2.richtwert === false && Math.abs(rw2.h - mit.h) < 1e-9, 'A2: eingetragener Alarmstrom geht dem Richtwert vor', rw2);
  t(F.ueberbrueckung({ ...N, ir: '', ia: '800' }).h === null, 'A2: ohne Ruhestrom nicht berechenbar');
  t(F.ueberbrueckungText({ ...N, richtwert: true }).includes('Richtwert (Alarmstrom = 2 × Ruhestrom)') && F.ueberbrueckungText(N) === 'nicht berechenbar – Alarmstrom fehlt' && /^\d/.test(F.ueberbrueckungText({ ...N, ia: '800' })), 'A2: Kennzeichnung im Text', [F.ueberbrueckungText({ ...N, richtwert: true }), F.ueberbrueckungText(N)]); }
t(F.stunden({ ah: '12', anz: '2', ub: '24', ir: '0' }) === null, 'ohne Ruhestrom keine Rechnung');
t(Math.abs(F.stunden({ ah: '12', anz: '4', ub: '24', ir: '200', ia: '0' }) - 96) < 1e-9, 'zwei Stränge an 24 V');
// Akkutausch
t(F.tauschAm('2022-05-14') === '2026-05-14', 'Tausch ISO', F.tauschAm('2022-05-14'));
t(F.tauschAm('14.05.2022') === '2026-05-14', 'Tausch deutsches Datum', F.tauschAm('14.05.2022'));
t(F.tauschAm('05/2022') === '2026-05-01', 'Tausch MM/JJJJ');
t(F.tauschAm('05.22') === '2026-05-01', 'Tausch MM.JJ');
t(F.tauschAm('2022') === '2026-12-31', 'Tausch nur Jahr');
t(F.tauschAm('') === '' && F.tauschAm('unbekannt') === '', 'Tausch ohne Angabe');
F.VG.akkuJahre = 5; t(F.tauschAm('2022-05-14') === '2027-05-14', 'Akkujahre aus Vorgaben'); delete F.VG.akkuJahre;
t(F.akkuFaellig({ einbau: '2022-12-04' }, '2026-12-04') && !F.akkuFaellig({ einbau: '2022-12-05' }, '2026-12-04'), 'Fälligkeit taggenau');
// Melder
t(F.melderTausch('05.2017', 8) === '2025-05-01', 'Meldertausch MM.JJJJ');
t(F.melderTausch('2017', 8) === '2025-12-31', 'Meldertausch Jahr');
t(F.melderTausch('2017', 0) === '', 'ohne Frist kein Tausch');
t(F.alterJahr('05.19') === 2019 && F.alterJahr('2019') === 2019 && F.alterJahr('14.05.2019') === 2019 && F.alterJahr('2019-05-01') === 2019, 'Melderalter-Formate');
t(F.alterJahr('7') === new Date().getFullYear() - 7, 'Alter in Jahren');
t(F.alterJahr('13/2019') === null, 'Monat 13 ungültig');
t(F.grenzeMG({ typ: 'hand' }) === 10 && F.grenzeMG({ typ: 'auto' }) === 32, 'Gruppengrenzen 10/32');
// Lebensdauer aus Vorgaben
t(F.fristVon({ art: 'ORM' }, {}, null) === 8 && F.fristVon({ frist: '6', art: 'ORM' }, {}, null) === 6 && F.fristVon({ art: 'XYZ' }, {}, null) === 0, 'Austauschfrist');
t(F.fristVon({ art: 'O/T' }, {}, null) === 8 && F.fristVon({ art: 'RAS' }, {}, null) === 8, 'Auslieferung: 8 Jahre für punktförmige optische Melder (ORM, O/T) und Ansaugrauchmelder');
t(F.fristVon({ art: 'LRM' }, {}, null) === 0 && F.fristVon({ art: 'T' }, {}, null) === 0 && F.vorgaben().lebensdauer.map(x => x.typ).join() === 'ORM,O/T,RAS', 'Auslieferung: keine Frist für linienförmige Rauchmelder (30.12.2026) und Wärmemelder');
F.VG.lebensdauer = [{ typ: 'ORM', her: 'Esser', j: 10 }, { typ: 'ORM', her: '', j: 8 }];
t(F.fristVon({ art: 'orm' }, { hersteller: 'esser' }, null) === 10 && F.fristVon({ art: 'ORM' }, { hersteller: 'Hekatron' }, null) === 8, 'Hersteller vor allgemein');
// Steuergruppen
t(F.steuerEinheiten({ anz: '3', orte: 'A\nB' }).map(x => x.ort).join('|') === 'A|B|', 'Einheiten mit Orten');
t(F.steuerEinheiten({ anz: '0' }).length === 1 && F.steuerEinheiten({ anz: '9999' }).length === 200, 'Einheiten begrenzt');
// Ruhestrom-Abweichung
t(F.netzAbweichung({ ref: { ir: '100' } }, { ir: '121' }).includes('21 %') && F.netzAbweichung({ ref: { ir: '100' } }, { ir: '119' }) === '', '20-%-Grenze');
t(F.netzAbweichung({ ref: { ir: '0' } }, { ir: '50' }) === '', 'Referenz 0 ohne Division');
// Wartungsintervall statt Quartalshaken (1.5.4)
const B = l => l.map(x => !!x), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
t(eq(F.sollAus(3, 1), B([1, 1, 1, 1])) && eq(F.sollAus(1, 5), B([1, 1, 1, 1])), 'Intervall bis 3 Monate: alle Quartale');
t(eq(F.sollAus(6, 4), B([0, 1, 0, 1])) && eq(F.sollAus(6, 1), B([1, 0, 1, 0])), 'Intervall 6 Monate: zwei Quartale ab Startmonat');
t(eq(F.sollAus(12, 7), B([0, 0, 1, 0])) && eq(F.sollAus(24, 2), B([1, 0, 0, 0])), 'ab 12 Monaten: nur das Startquartal');
t(eq(F.sollAus(4, 1), B([1, 1, 1, 0])) && eq(F.sollAus(0, 1), B([0, 0, 0, 0])), '4 Monate: drei Quartale; ohne Intervall keines');
t(eq(F.planVon({ soll: B([0, 1, 0, 1]) }), { iv: 6, start: 4 }) && eq(F.planVon({ soll: B([1, 1, 1, 1]) }), { iv: 3, start: 1 }), 'Plan aus Bestand (Soll-Quartale)');
t(eq(F.planVon({ soll: B([0, 0, 1, 0]), intervall: 24 }), { iv: 24, start: 7 }) && eq(F.planVon({ soll: B([0, 0, 0, 0]) }), { iv: 0, start: 1 }), 'Plan: 24 Monate, ohne Wartung');
t(eq(F.planVon({ soll: B([0, 1, 0, 1]), intervall: 6, start: 5 }), { iv: 6, start: 5 }), 'Plan: gespeicherter Startmonat');
for (const a of [{ soll: B([0, 1, 0, 1]) }, { soll: B([1, 1, 1, 1]) }, { soll: B([0, 0, 1, 0]), intervall: 24 }, { soll: B([1, 0, 0, 0]) }, { soll: B([1, 1, 1, 0]) }]) { const p = F.planVon(a); t(eq(F.sollAus(p.iv, p.start), a.soll), 'Bestand bleibt beim Speichern gleich: ' + JSON.stringify(a.soll)); }
// Felder je Intervall (1.5.5)
const FL = a => F.felderVon(a).map(f => [f.t, f.q]);
t(eq(FL({ soll: B([1, 1, 1, 1]), intervall: 1, start: 1 }), [['monatlich', 0]]), '1 Monat: ein Feld „monatlich“');
t(eq(FL({ soll: B([1, 1, 1, 1]) }), [['Q1', 1], ['Q2', 2], ['Q3', 3], ['Q4', 4]]), '3 Monate: Q1–Q4');
t(eq(FL({ soll: B([1, 1, 1, 0]), intervall: 4, start: 1 }), [['Jan–Apr', 1], ['Mai–Aug', 2], ['Sep–Dez', 3]]), '4 Monate ab Januar: drei Felder');
t(eq(FL({ soll: B([1, 0, 1, 1]), intervall: 4, start: 3 }), [['Jan–Apr', 1], ['Mai–Aug', 3], ['Sep–Dez', 4]]), '4 Monate ab März: Quartale der Wartungsmonate');
t(eq(FL({ soll: B([0, 1, 0, 1]) }), [['1. Halbjahr', 2], ['2. Halbjahr', 4]]), '6 Monate: zwei Halbjahre');
t(eq(FL({ soll: B([0, 0, 1, 0]) }), [['jährlich', 3]]) && eq(FL({ soll: B([0, 0, 1, 0]), intervall: 24 }), [['2-jährlich', 3]]) && eq(FL({ soll: B([1, 0, 0, 0]), intervall: 36 }), [['3-jährlich', 1]]), '12/24/36 Monate: ein Feld');
t(eq(FL({ soll: B([1, 1, 0, 0]) }).map(x => x[0]), ['Q1', 'Q2', 'Q3', 'Q4']) && F.felderVon({ soll: B([0, 0, 0, 0]) }).length === 4, 'unregelmäßig / ohne: Q1–Q4');
t(F.planText({ soll: B([0, 1, 0, 1]) }) === '6 Monate' && F.planText({ soll: B([1, 1, 1, 1]) }) === '3 Monate' && F.planText({ soll: B([1, 1, 1, 1]), intervall: 1 }) === '1 Monat' && F.planText({ soll: B([0, 0, 0, 0]) }) === 'keine Wartung' && F.planText({ soll: B([0, 0, 1, 0]), intervall: 24 }) === '24 Monate', 'Text zum Wartungsintervall ohne „alle“');
// Fälligkeit (1.5.5, Variante A: Termin, sonst 1. des Wartungsmonats; überfällig, wenn Monat vorbei bzw. Termin vor heute)
const FA = (a, h) => F.faelligVon({ id: 'x', ...a }, h);
let fz = FA({ soll: B([0, 1, 0, 1]), intervall: 6, start: 4, stand: { 2025: ['', '2025-04-02', '', '2025-10-05'], 2026: ['', '2026-04-10', '', ''] } }, '2026-12-04');
t(fz.ueber.length === 1 && fz.ueber[0] === '2026-10-01' && fz.naechste === '2027-04-01', 'Halbjahr: Oktober offen = überfällig, nächste April 2027', fz);
fz = FA({ soll: B([0, 0, 0, 1]), intervall: 12, start: 12, stand: { 2025: ['', '', '', '2025-12-01'] } }, '2026-12-04');
t(!fz.ueber.length && fz.naechste === '2026-12-01' && F.faelligIn(fz, '2026-12-04', 30) && F.faelligIn(fz, '2026-12-04', 90), 'Wartungsmonat läuft noch: nicht überfällig, fällig in 30 Tagen', fz);
fz = FA({ soll: B([1, 0, 0, 0]), intervall: 12, start: 1, stand: { 2025: ['2025-01-03', '', '', ''], 2026: ['2026-01-07', '', '', ''] } }, '2026-12-04');
t(!fz.ueber.length && fz.naechste === '2027-01-01' && F.faelligIn(fz, '2026-12-04', 30) && !F.faelligIn(fz, '2026-12-04', 20), 'über den Jahreswechsel: Januar 2027 in 30 Tagen', fz);
fz = FA({ soll: B([0, 1, 0, 0]), intervall: 12, start: 5, stand: { 2025: ['', '2025-05-02', '', ''], 2026: ['', '2026-05-03', '', ''] } }, '2026-12-04');
t(!fz.ueber.length && fz.naechste === '2027-05-01' && !F.faelligIn(fz, '2026-12-04', 90), 'Mai 2027: nicht in 90 Tagen', fz);
fz = FA({ soll: B([0, 0, 0, 0]) }, '2026-12-04'); t(!fz.ueber.length && !fz.naechste, 'ohne Wartung: nie fällig');
// Prüfpunkte nicht vorhandener Geräte (1.5.4)
t(F.istUePunkt({ n: 'Übertragungseinheit' }) && F.istUePunkt({ n: 'Übertragung Störung' }) && F.istUePunkt({ n: 'Sonstige Übertragungen' }) && F.istUePunkt({ n: 'ÜE: Leitungsüberwachung' }) && !F.istUePunkt({ n: 'Übertragungswege (Ringe, Stichleitungen) einzeln geprüft' }) && !F.istUePunkt({ n: 'Betriebsbuch' }), 'Punkte zur Übertragungseinrichtung erkannt');
t(F.punktFehlt({ typ: 'BMA', ohne: ['p1'] }, { id: 'p1', n: 'FAT' }) === 'ohne' && F.punktFehlt({ typ: 'BMA', ue: false }, { id: 'p2', n: 'Übertragung Feuer' }) === 'ue' && F.punktFehlt({ typ: 'BMA' }, { id: 'p2', n: 'Übertragung Feuer' }) === '' && F.punktFehlt({ typ: 'BMA' }, { id: 'p3', n: 'FBF' }) === '', 'Punkt fehlt an der Anlage: gemerkt / keine ÜE / vorhanden');
// 29.12.2026: Prüfpunkte folgen der Geräteliste; in einer Prüfung einblendbar (pe_<id>)
{ const A = { typ: 'BMA', geraeteliste: [{ kat: 'fwp', unterart: 'FAT' }] }, fsd = { id: 'p9439806a', n: 'FSD' }, ids = (o) => F.bloecke(A, 'Wartung', o).flatMap(b => b.punkte).map(x => x.id);
  t(F.punktFehlt(A, fsd) === 'geraet' && F.punktFehlt(A, { id: 'p5b5fb1c9', n: 'FAT' }) === '' && F.punktFehlt({ typ: 'BMA', geraeteliste: [] }, fsd) === '', 'Punkt fehlt: Gerät nicht in der Geräteliste');
  t(!ids().includes(fsd.id) && ids({ alle: true }).includes(fsd.id) && ids({ p: { pe_p9439806a: true } }).includes(fsd.id) && ids({ p: { punkte: { p9439806a: { e: 'Geprüft' } } } }).includes(fsd.id) && !ids({ p: { punkte: { p9439806a: { e: 'Nicht vorhanden' } } } }).includes(fsd.id), 'in dieser Prüfung eingeblendet oder beantwortet: Punkt ist da');
  const f = F.fehlendePunkte(A, 'Wartung'); t(f.find(x => x.id === fsd.id)?.geraet === 'FSD' && !F.fehlendePunkte(A, 'Wartung', { pe_p9439806a: true }).some(x => x.id === fsd.id) && F.fehltText(f.find(x => x.id === fsd.id)) === 'nicht in der Geräteliste', 'fehlende Punkte nennen das Gerät', f.map(x => x.n)); }
// Kündigung je Anlage (1.6.0, Spec 4.6): „mit Vertrag“ = Vertrag nicht „Kein Wartungsvertrag“ und nicht ehemalig (leer = mit Vertrag)
t(F.mitVertrag({ vertrag: '' }) && F.mitVertrag({}) && F.mitVertrag({ vertrag: 'Basis' }) && !F.mitVertrag({ vertrag: 'Kein Wartungsvertrag' }) && !F.mitVertrag({ vertrag: 'Basis', ehemalig: true }) && !F.mitVertrag({ vertrag: 'Kein Wartungsvertrag', gekuendigt: { datum: '2026-12-01' } }), 'mitVertrag: leer/Basis ja, Kein Wartungsvertrag/ehemalig nein');
F.DBT.objekt.push({ id: 'o1', kunde: 'k1' }, { id: 'o2', kunde: 'k2' }, { id: 'o3', kunde: 'k3' }, { id: 'o4', kunde: 'k4' }, { id: 'o5', kunde: 'k5' });
F.DBT.anlage.push({ id: 'a1', objekt: 'o1', vertrag: 'Kein Wartungsvertrag', gekuendigt: { datum: '2026-12-01' } }, { id: 'a2', objekt: 'o1', vertrag: 'Kein Wartungsvertrag' },
  { id: 'a3', objekt: 'o2', vertrag: 'Kein Wartungsvertrag' }, { id: 'a4', objekt: 'o2', vertrag: '' }, { id: 'a5', objekt: 'o3', vertrag: 'Basis', ehemalig: true }, { id: 'a6', objekt: 'o5', vertrag: 'Premium' });
t(!F.kundeSichtbar('k1'), 'kundeSichtbar: nur gekündigte Anlagen → ausgeblendet');
t(F.kundeSichtbar('k2'), 'kundeSichtbar: eine Anlage mit (leerem) Vertrag genügt');
t(!F.kundeSichtbar('k3'), 'kundeSichtbar: nur ehemalige Anlagen → ausgeblendet');
t(!F.kundeSichtbar('k4') && !F.kundeSichtbar('k9'), 'kundeSichtbar: Kunde ganz ohne Anlagen ausgeblendet wie ohne Vertrag (Abschluss 1.6.0, Punkt 5)');
F.NEU_IN_SITZUNG?.add('k9'); t(F.kundeSichtbar('k9') && !F.kundeSichtbar('k4'), 'kundeSichtbar: in dieser Sitzung neu angelegter Kunde ohne Anlage bleibt erreichbar'); F.NEU_IN_SITZUNG?.delete('k9');
t(typeof F.ohneAnlage === 'function' && F.ohneAnlage('k4') && !F.ohneAnlage('k1'), 'ohneAnlage: Kunde ohne jede Anlage');
t(F.kundeSichtbar('k5'), 'kundeSichtbar: Anlage mit Vertrag');
const KV = F.kundenVertrag(); t(KV.get('k1') === false && KV.get('k2') === true && !KV.has('k4') && F.kundeSichtbar('k1', KV) === false && F.kundeSichtbar('k4', KV) === false, 'kundenVertrag: einmal gerechnet, für viele Kunden wiederverwendbar');
F.DBT.objekt.length = 0; F.DBT.anlage.length = 0;
// Abschluss 1.6.0 (Punkt 2): ausgeblendete Kunden – kundeFinden bevorzugt den behaltenen; bewusste Reaktivierung hebt die Ausblendung auf
F.DBT.kunde = [{ id: 'kh', name: 'Otte Glas', nr: '4', nrs: [], ausgeblendet: { behalten: 'kb' } }, { id: 'kb', name: 'Otte Glas GmbH', nr: '3', nrs: [] }, { id: 'kz', name: 'Solo', nr: '9', nrs: [], ausgeblendet: { behalten: '' } }, { id: 'kz2', name: 'Solo', nr: '', nrs: [] }];
t(F.kundeFinden('4')?.id === 'kb', 'kundeFinden: Nr. eines ausgeblendeten Kunden → der behaltene', F.kundeFinden('4')?.id);
t(F.kundeFinden('', 'Otte Glas')?.id === 'kb', 'kundeFinden: Name eines ausgeblendeten Kunden → der behaltene', F.kundeFinden('', 'Otte Glas')?.id);
t(F.kundeFinden('9', 'Solo')?.id === 'kz2', 'kundeFinden: ausgeblendet ohne behaltenen → nicht gefunden über die Nr., gleichnamiger sichtbarer über den Namen', F.kundeFinden('9', 'Solo')?.id);
t(typeof F.ausblendungAufheben === "function" && F.ausblendungAufheben(F.DBT.kunde[0], { vertrag: 'Basis' }) && !F.ausblendungAufheben(F.DBT.kunde[0], { vertrag: 'Kein Wartungsvertrag' }) && !F.ausblendungAufheben(F.DBT.kunde[1], { vertrag: 'Basis' }), 'ausblendungAufheben: nur ausgeblendeter Kunde und Anlage wieder mit Vertrag');
// Punkt 12: gemeinsame Regeln – kundeAktiv (nicht zusammengeführt), kundeWaehlbar (+ nicht ausgeblendet), kundeSichtbar (+ Anlage mit Vertrag)
F.DBT.objekt.push({ id: 'oh', kunde: 'kh' }); F.DBT.anlage.push({ id: 'ah', objekt: 'oh', vertrag: 'Basis' });
t(typeof F.kundeWaehlbar === 'function' && !F.kundeWaehlbar(F.DBT.kunde[0]) && F.kundeWaehlbar(F.DBT.kunde[1]) && !F.kundeWaehlbar({ id: 'x', zusammengefuehrt: { in: 'kb' } }) && F.kundeAktiv(F.DBT.kunde[0]), 'kundeWaehlbar: ohne ausgeblendete und zusammengeführte; kundeAktiv nur ohne zusammengeführte');
t(!F.kundeSichtbar('kh'), 'kundeSichtbar: ausgeblendeter Kunde nie sichtbar, auch mit Anlage mit Vertrag');
F.DBT.objekt.length = 0; F.DBT.anlage.length = 0;
F.DBT.kunde = [];
// Abschluss 1.6.0 (Vorbedingung T11, I1): Kundenimport und Klärungsliste nur mit uneingeschränkter Sicht (wie der Server: Rolle ≥ Projektleiter, keine Freigabeliste, nicht „zugewiesen“, Gerät mit vollem Umfang)
{
  const vs = (benutzer, mehr = {}) => { Object.assign(F.S, { benutzer, umfang: '', geraet: null }, mehr); const r = F.volleSicht(); Object.assign(F.S, { benutzer: { rolle: 'Administrator' }, umfang: '', geraet: null }); return r; };
  t(vs({ rolle: 'Administrator' }) === true, 'volleSicht: Administrator');
  t(vs({ rolle: 'Projektleiter', rechte: {} }) === true, 'volleSicht: Projektleiter ohne Einschränkung');
  t(vs({ rolle: 'Techniker' }) === false, 'volleSicht: Techniker nein');
  t(vs({ rolle: 'Projektleiter', rechte: { kunden: ['k1'] } }) === false, 'volleSicht: Projektleiter mit Kundenfreigabe nein');
  t(vs({ rolle: 'Projektleiter', rechte: { typen: ['bma'] } }) === false && vs({ rolle: 'Projektleiter', rechte: { zugewiesen: true } }) === false, 'volleSicht: Typfreigabe / zugewiesen nein');
  t(vs({ rolle: 'Projektleiter', rechte: { kunden: [] } }) === true, 'volleSicht: leere Freigabeliste = keine Einschränkung');
  t(vs({ rolle: 'Administrator' }, { umfang: 'zugewiesen' }) === false, 'volleSicht: Browser mit Umfang „zugewiesen“ nein');
  t(vs({ rolle: 'Administrator' }, { geraet: { geraet: true, umfang: 'zugewiesen' } }) === false && vs({ rolle: 'Administrator' }, { geraet: { geraet: true, umfang: 'nichts' } }) === false, 'volleSicht: Gerät mit eingeschränktem Umfang nein');
  t(vs({ rolle: 'Administrator' }, { geraet: { geraet: true, umfang: '' } }) === true, 'volleSicht: Gerät mit vollem Umfang');
}
// 1.7.0 (B1): Auftrag mit mehreren Anlagen, Positionskennungen
t(JSON.stringify(F.auftragAnlagen({ anlage: 'a1' })) === '["a1"]' && JSON.stringify(F.auftragAnlagen({ anlage: 'a1', anlagen: ['a1', 'a2'] })) === '["a1","a2"]' && F.auftragAnlagen({}).length === 0, 'auftragAnlagen');
t(F.auftragHat({ anlage: 'a1', anlagen: ['a1', 'a2'] }, 'a2') && !F.auftragHat({ anlage: 'a1' }, 'a2'), 'auftragHat');
t(JSON.stringify(F.positionen({ positionen: [{ anz: '2', artikel: 'X' }, { pid: 'p7', anz: '1', artikel: 'Y' }] }).map(p => p.pid)) === '["p0","p7"]', 'Positionen ohne pid bekommen p+Index');
// 1.7.0 (B2): verknüpfte Vorgänge eines Auftrags
F.DBT.pruefung = [{ id: 'pi1', anlage: 'a1', art: 'Inbetriebnahme', auftrag: 'au1', status: 'laufend', datum: '2026-12-08' }, { id: 'pw', anlage: 'a1', art: 'Wartung', status: 'laufend' }];
F.DBT.einsatz = [{ id: 'eu1', anlage: 'a2', art: 'unterweisung', auftrag: 'au1', status: 'offen', datum: '2026-12-09' }];
{ const v = F.verknuepft('au1'); t(v.length === 2 && v.some(x => x.anlage === 'a1' && x.art === 'Inbetriebnahme' && x.typ === 'pruefung') && v.some(x => x.anlage === 'a2' && x.art === 'unterweisung' && x.typ === 'einsatz'), 'verknuepft liefert IBN der Anlage 1 und Unterweisung der Anlage 2', v); }
delete F.DBT.pruefung; delete F.DBT.einsatz;
// Stammdaten 1.8.0: Wrapper über stamm.js
{ const D = F.DBT; const altK = D.kunde, altO = D.objekt, altA = D.anlage, altAu = D.auftrag;
  D.kunde = [{ id: 'kA', name: 'A' }, { id: 'kB', name: 'B' }, { id: 'kC', name: 'C' }];
  D.objekt = [{ id: 'o1', name: 'Haus', kr_kA: { kunde: 'kA', rolle: 'Eigentümer', protokolle: false }, kr_kB: { kunde: 'kB', rolle: 'Hausverwaltung', protokolle: true } }, { id: 'o2', name: 'Alt', kunde: 'kC' }];
  D.anlage = [{ id: 'x1', objekt: 'o1', kunde: 'kA', typ: 'BMA', vertrag: 'Vollwartung' }, { id: 'x2', objekt: 'o1', typ: 'BMA' }, { id: 'x3', objekt: 'o2', typ: 'BMA', vertrag: 'Vollwartung' }];
  D.auftrag = [{ id: 'q1', anlage: 'x1', kunde: 'kC' }, { id: 'q2', anlage: 'x1' }, { id: 'q3', anlagen: ['x3'] }];
  t(F.kundenVon(D.objekt[0]).map(x => x.kunde).join() === 'kA,kB', 'kundenVon');
  t(F.objekteVon('kB').map(x => x.objekt.id).join() === 'o1' && F.anlagenVon('kB').map(a => a.id).join() === 'x1,x2', 'objekteVon/anlagenVon über Rolle');
  t(F.vertragskundeVon(D.anlage[0])?.id === 'kA' && F.vertragskundeVon(D.anlage[1]) === null, 'Vertragskunde');
  t(F.kundeVon(D.anlage[1])?.id === 'kA' && F.kundeVon(D.anlage[2])?.id === 'kC', 'kundeVon: Vertrag, sonst erster Objektkunde (auch Altdaten)');
  t(F.auftragskundeVon(D.auftrag[0])?.id === 'kC' && F.auftragskundeVon(D.auftrag[1])?.id === 'kA' && F.auftragskundeVon(D.auftrag[2])?.id === 'kC', 'Auftragskunde (ohne Vertragskunde: Objektkunde)');
  t(F.dokumentKunde({ art: 'Wartung', anlage: D.anlage[0], auftrag: D.auftrag[0] })?.id === 'kA' && F.dokumentKunde({ art: 'stoerung', anlage: D.anlage[0], auftrag: D.auftrag[0] })?.id === 'kC', 'Dokumentkunde');
  const m = F.kundenVertrag(); t(m.get('kA') === true && !m.has('kB') && m.get('kC') === true, 'Vertrag nur über Vertragskunden (Altdaten: Objektkunde)', [...m]);
  t(F.anlageTitel(D.anlage[0]).startsWith('A › Haus'), 'Anlagentitel mit Vertragskunde');
  D.kunde = altK; D.objekt = altO; D.anlage = altA; if (altAu) D.auftrag = altAu; else delete D.auftrag; }
// Löschrecht wie am Server (P1.2): F.LOESCHEN gleicht LOESCHEN = {…} in server.py; darfLoeschen(art) für den Knopf „Eintrag wiederherstellen“
{ const srv = fs.readFileSync(BASIS + '/server.py', 'utf8').match(/^LOESCHEN = \{([\s\S]*?)\}/m);
  const L = {}; for (const m of (srv ? srv[1] : '').matchAll(/"(\w+)":\s*(\d+)/g)) L[m[1]] = +m[2];
  t(srv && F.LOESCHEN && JSON.stringify(Object.entries(F.LOESCHEN).sort()) === JSON.stringify(Object.entries(L).sort()), 'F.LOESCHEN gleicht LOESCHEN in server.py', [F.LOESCHEN, L]);
  const alt = F.S.benutzer;
  F.S.benutzer = { rolle: 'Techniker' };
  t(F.darfLoeschen('mangel') === false && F.darfLoeschen('pruefung') === false && F.darfLoeschen('buchung') === true && F.darfLoeschen('notiz') === true, 'Techniker: Mangel/Prüfung nicht, Buchung und Art ohne Eintrag (Stufe 1) ja');
  F.S.benutzer = { rolle: 'Projektleiter' };
  t(F.darfLoeschen('mangel') === true && F.darfLoeschen('person') === true && F.darfLoeschen('einstellung') === false, 'Projektleiter: Mangel und Person ja (Rechte „Dateien“, „Technikerliste“ seit 21.12.2026), Einstellung nicht');
  F.S.benutzer = alt;
  // Felder für „Eintrag wiederherstellen“ aus den Konflikten eines Datensatzes: älteste zuerst (jüngste gewinnt), ohne „weg“
  const K = [{ id: 7, art: 'mangel', feld: 'text', verworfen: '"neu"' }, { id: 3, art: 'mangel', feld: 'text', verworfen: '"alt"' }, { id: 5, art: 'mangel', feld: 'weg', verworfen: 'true' }, { id: 4, art: 'mangel', feld: 'x', verworfen: '{kaputt' }];
  const W = F.wiederherstellFelder(K);
  t(W.art === 'mangel' && JSON.stringify(W.felder) === '{"text":"neu"}', 'wiederherstellFelder: jüngste Fassung, ohne weg und Unlesbares', W);
  t(Object.keys(F.wiederherstellFelder([{ id: 1, art: 'mangel', feld: 'weg', verworfen: 'true' }]).felder).length === 0, 'wiederherstellFelder: nur weg → keine Felder'); }
// P4.4 (Ruling 3): doppelter Mangel aus zwei Abschlüssen zählt nicht als offen
t(F.MANGEL_DOPPELT === 'erledigt (doppelt)', 'MANGEL_DOPPELT = Server');
t(!F.istOffen({ status: 'erledigt (doppelt)', doppelt: 'm1' }) && F.istOffen({ status: 'offen' }) && !F.istOffen({ status: 'behoben' }), 'istOffen: „erledigt (doppelt)“ ist nicht offen');
t(F.mangelStatusHtml({ status: 'erledigt (doppelt)', doppelt: 'm1' }).includes('doppelt') && !F.mangelStatusHtml({ status: 'erledigt (doppelt)' }).includes('offen'), 'mangelStatusHtml: doppelt statt offen', F.mangelStatusHtml({ status: 'erledigt (doppelt)' }));
t(F.mangelSichtbar({ status: 'offen' }) && F.mangelSichtbar({ status: 'behoben' }) && !F.mangelSichtbar({ status: 'geloescht' }) && !F.mangelSichtbar({ status: 'erledigt (doppelt)' }), 'mangelSichtbar: ohne gelöschte und doppelte');

// Lastenheft 16.12.2026 (2.6, 7): Dokument-Rechte wie am Server
{ const m = fs.readFileSync(BASIS + '/server.py', 'utf8').match(/^DOK_RECHTE = (\{[^}]*\})/m);
  t(m && JSON.stringify(JSON.parse(m[1])) === JSON.stringify(F.DOK_RECHTE), 'F.DOK_RECHTE gleicht DOK_RECHTE in server.py', m && m[1]);
  const n = fs.readFileSync(BASIS + '/server.py', 'utf8').match(/^DOK_RECHT_NAMEN = (\{[\s\S]*?\})\n/m);
  t(n && JSON.stringify(JSON.parse(n[1].replace(/\n\s*/g, ' '))) === JSON.stringify(F.DOK_RECHT_NAMEN), 'F.DOK_RECHT_NAMEN gleicht server.py', n && n[1]);
  const T = { rolle: 'Techniker', name: 'Tom' }, P = { rolle: 'Projektleiter', name: 'Paula' }, A = { rolle: 'Administrator', name: 'Ada' };
  t(F.darfDok('dok_bearbeiten', null, T) && !F.darfDok('dok_siegel', { ersteller: 'Ada' }, T) && F.darfDok('dok_siegel', { ersteller: 'Tom' }, T) && F.darfDok('dok_siegel', null, P) && F.darfDok('dok_loeschen', null, A), 'Vorgaben nach Rolle, Ersteller darf Siegel aufheben');
  t(F.darfDok('dok_siegel', null, { ...T, rechte: { dok: ['dok_siegel'] } }) && !F.darfDok('dok_bearbeiten', null, { ...T, rechte: { dok: ['dok_siegel'] } }), 'Einzelrechte gelten genau'); }
// Auftrag als Kette, Stufe 1 (Entwurf 18.12.2026): „Aufträge anlegen und ändern“ gilt ohne eingetragene Liste erst ab Projektleiter
{ const alt = F.S.benutzer;
  F.S.benutzer = { rolle: 'Techniker' };
  t(F.darfTaetig('auftraege') === false && F.darfTaetig('wartung') === true && F.darfTaetig('instandsetzung') === true, 'Techniker ohne Liste: Aufträge nein, andere Tätigkeiten ja');
  F.S.benutzer = { rolle: 'Techniker', rechte: { taetig: ['auftraege', 'wartung'] } };
  t(F.darfTaetig('auftraege') === true && F.darfTaetig('inbetriebnahme') === false, 'Techniker mit Liste: wie eingetragen');
  F.S.benutzer = { rolle: 'Projektleiter' };
  t(F.darfTaetig('auftraege') === true, 'Projektleiter ohne Liste: Aufträge ja');
  F.S.benutzer = { rolle: 'Projektleiter', rechte: { taetig: ['wartung'] } };
  t(F.darfTaetig('auftraege') === false, 'Projektleiter mit eigener Liste ohne Aufträge: nein');
  F.S.benutzer = alt; }
// 30.12.2026: mehrtägige Termine, Folgetermine und mehrere Arten in Quartal und Fälligkeit (heute = 2026-12-04)
{ const a = { id: 'mt1', techniker: 'X', soll: [false, false, false, true], intervall: 12 }, W = { anlage: 'mt1', art: 'Wartung', jahr: 2026, quartal: 4 }, da = T => { F.DBT.termin = T; return F.faelligVon(a, '2026-12-04'); };
  let r = da([{ id: '1', ...W, datum: '2026-12-02', bisDatum: '2026-12-08' }]); t(!r.ueber.includes('2026-12-02') && r.naechste === '2026-12-04', 'laufender mehrtägiger Termin ist nicht überfällig', r);
  r = da([{ id: '1', ...W, datum: '2026-12-01' }, { id: '2', ...W, datum: '2026-12-15' }]); t(!r.ueber.includes('2026-12-01') && r.naechste === '2026-12-15', 'Folgetermin steht aus: nicht überfällig', r);
  r = da([{ id: '1', ...W, datum: '2026-12-01' }]); t(r.ueber.includes('2026-12-01'), 'vergangener Termin allein bleibt überfällig', r);
  da([{ id: '1', ...W, datum: '2026-12-01' }, { id: '2', ...W, datum: '2026-12-01', weitereArten: ['Inbetriebnahme'] }]);
  t(F.quartalsTermine('mt1', 2026, 4).map(x => x.id).join() === '1,2' && F.quartalsArbeiten(F.DBT.termin[1], 'mt1', 2026, 4).map(x => x.art).join() === 'Wartung', 'Abschluss der Wartung erledigt nur die Wartung im Termin');
  const vk = o => ({ id: '3', anlagen: ['mt1', 'mt2'], datum: '2026-12-15', vk_a: { id: 'a', pos: 0, art: 'Montage', anlagen: [], auftrag: 'au1' }, vk_b: { id: 'b', pos: 1, art: 'Wartung', anlagen: ['mt1'], jahr: 2026, quartal: 4, ...o } });
  t(da([vk()]).naechste === '2026-12-15' && da([vk({ erledigt: true })]).naechste !== '2026-12-15' && F.quartalsTermine('mt2', 2026, 4).length === 0, 'Wartung als weitere Arbeit plant das Quartal ihrer Anlage'); F.DBT.termin = []; }
console.log(`Fachlogik: ${ok} bestanden, ${nok} fehlgeschlagen`);
fs.unlinkSync(MOD);
process.exit(nok ? 1 : 0);
