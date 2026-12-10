// Test der Leser für Herstellerformate (ohne Browser): node tests/leser_test.mjs
import { readFileSync } from 'fs';
import vm from 'vm';
const src = readFileSync(new URL('../web/js/importe.js', import.meta.url), 'utf8');
const teil = src.slice(src.indexOf('const pad = n =>'), src.indexOf('/* ===================== Ende der übernommenen Leser'));
const ctx = { TextDecoder, Uint8Array, DataView, Blob, Response, console }; vm.createContext(ctx);
vm.runInContext(teil + '\n;this.L={xCsv,hvEsserCsv,hvHekatron,hvHertekCsv,hvHertekXlsx,lgCsvH,lgParse,lgXlsx,lgZeit,lgOrt,lgServerFmt,hvTypEsser,hvTypHekatron,hvTypHertek,hvEsserMelderservice,hvHertekSemikolon};', ctx);
const L = ctx.L; let ok = 0, fehl = 0;
const pruefe = (b, t) => { if (b) ok++; else { fehl++; console.log('FEHLER:', t); } };
const bsp = n => readFileSync(new URL('beispieldaten/' + n, import.meta.url), n.includes('ereignis') ? 'latin1' : 'utf8');

// Esser Meldergruppen
let P = L.hvEsserCsv(bsp('esser_meldergruppen.csv'));
pruefe(P && P.rows.length === 4 && P.rows[1][0] === '1' && P.rows[1][1] === '5' && P.rows[2][2] === 'DKM', 'Esser: Gruppen, Anzahl, NAM → DKM');
pruefe(P.skip.some(s => /kein Brandmelder/.test(s.t) && s.mg.includes(90)), 'Esser: Signalgeber übersprungen');
// Hekatron Subscriber
P = L.hvHekatron(bsp('hekatron_subscriber.csv'), new Date(2026, 11, 4));
pruefe(P && P.rows.length === 4 && P.rows[1][0] === '10' && P.rows[1][2] === 'O/T' && P.rows[3][2] === 'DKM', 'Hekatron: MTD → O/T, MCP → DKM');
pruefe(P.rows[1][4] === '2', 'Hekatron: Ring aus TZ/Ring/Pos');
pruefe(/^\d\d\.\d\d$/.test(P.rows[1][5]), 'Hekatron: Melderalter aus Betriebszeit (MM.JJ)');
pruefe(P.skip.length === 1, 'Hekatron: Steuerung übersprungen');
// Hertek Teilnehmer-Info
const hertek = ';Teilnehmer-Info\nKnoten, Loop, Adresse, MG-Nr, Beschreibung, Teilnehmertyp, Status, Meldernr\n1, 1, 1, 5, Lager, Multisensor, ok, 1\n1, 1, 2, 5, Lager, Handmelder, ok, 2\n1, 1, 3, 6, Halle, Signalgeber, ok, 1\n\n;Meldegruppe, Beschreibung\n5, Lager Nord\n6, Halle\n';
P = L.hvHertekCsv(hertek);
pruefe(P && P.rows.length === 3 && P.rows[1][2] === 'O/T' && P.rows[2][2] === 'DKM' && P.rows[1][3] === 'Lager Nord', 'Hertek CSV: Typen und Gruppentext');
pruefe(P.skip.some(s => /Signalgeber/.test(s.t)), 'Hertek CSV: Signalgeber übersprungen');
// Hertek Excel (Zeilen wie aus xXlsx)
P = L.hvHertekXlsx([['Teilnehmer aktuell'], ['Loop', 'Adresse', 'MG', 'Meldernummer', 'Beschreibung', 'Teilnehmertyp'], ['1', '4', '7', '1', 'Küche', 'Wärmemelder'], ['1', '5', '7', '2', 'Küche', 'Optisch']]);
pruefe(P && P.rows.length === 3 && P.rows[1][2] === 'T' && P.rows[2][2] === 'ORM', 'Hertek Excel');
// Esser Ereignisspeicher (Datum ohne Jahr)
let R = L.lgCsvH(bsp('esser_ereignisspeicher.csv'));
pruefe(R && R.fmt === 'Esser Ereignisspeicher' && R.ev.length === 5 && R.ev[0].mg === 1 && R.ev[0].nr === 1, 'Esser Ereignisspeicher: Testalarme, Störung nicht');
pruefe(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(R.ev[0].ts) && R.ev[0].ts <= new Date().toISOString().slice(0, 10) + ' 99', 'Esser: Jahr ergänzt, nicht in der Zukunft');
// Esser: Jahreswechsel (Review Focus 5) – Bezugsdatum 2027-01-02, Einträge 31.12. 23:59:58 und 01.01. 00:00:02
R = L.lgCsvH('Nr.;Datum;Uhrzeit;Ereignis;Objekt 1;Objekt 2\n1;31.12.;23:59:58;TEST-ALARM;Gruppe: 1;Melder: 1\n2;01.01.;00:00:02;TEST-ALARM;Gruppe: 1;Melder: 2\n', new Date(2027, 0, 2));
pruefe(R && R.ev[0].ts === '2026-12-31 23:59:58' && R.ev[1].ts === '2027-01-01 00:00:02', 'Esser: Jahreswechsel richtig zugeordnet ' + JSON.stringify(R && R.ev.map(e => e.ts)));
// Hekatron EventBuffer
const hek = '"Lfd. Nr.";"Element";"Elementinfo";"Nummer";"Zustand";"Statusinfo";"Datum";"Bemerkung"\n1;"Melder";"x";"3/2";"Alarm";"";"2026.11.03 10:15:00";""\n2;"Melder";"x";"3/2";"Alarm zurückgesetzt";"";"2026.11.03 10:16:00";""\n3;"Meldergruppe";"x";"4";"Revisionsalarm";"";"2026.11.03 10:20:00";""\n';
R = L.lgCsvH(hek);
pruefe(R && R.fmt === 'Hekatron EventBuffer' && R.ev.length === 2 && R.ev[0].ts === '2026-11-03 10:15:00' && R.ev[1].nr === null, 'Hekatron EventBuffer: Rücksetzen zählt nicht, Gruppenmeldung ohne Melder');
// allgemeine Zeilen und Server-Formate
R = L.lgParse('03.11.2026 10:15:02 FEUERALARM MG 012 Melder 03 Flur\n03.11.2026 10:16:00 STÖRUNG MG 1 Melder 2\n03.11.2026 10:17:00 Alarm simuliert MG 2/1');
pruefe(R.ev.length === 1 && R.ev[0].mg === 12 && R.ev[0].nr === 3 && R.ev[0].ts === '2026-11-03 10:15:02', 'Allgemeine Auswertung');
pruefe(L.lgServerFmt('<?xml version="1.0"?><Revision>') && !L.lgServerFmt('Nr.;Datum;Uhrzeit'), 'Erkennung Server-Formate');
// CSV mit Anführungszeichen und Semikolon
const rows = L.xCsv('MG;Text\n1;"Flur; EG"\n2;"Sagt ""Hallo"""');
pruefe(rows[1][1] === 'Flur; EG' && rows[2][1] === 'Sagt "Hallo"', 'CSV mit Anführungszeichen');
// Allgemeine Tabelle (Spalten an der Überschrift, ohne Überschrift geraten, MG/Nr in einer Spalte, Servex-MG-Verzeichnis)
const t2 = src.slice(src.indexOf('const SPALTEN = {'), src.indexOf('// ---------- Melder importieren'));
const ctx2 = { ...ctx, F: { MELDERTYPEN: [['ORM'], ['O/T'], ['T'], ['TDM'], ['TMM'], ['DKM'], ['FSE'], ['RAS'], ['LRM'], ['LWM'], ['FM'], ['CO'], ['TM']] } }; vm.createContext(ctx2);
vm.runInContext(teil + '\n' + t2.replace(/^export /gm, '') + '\n;this.T={tabelleAllgemein,typNorm,tabelleSpalten};', ctx2);
const T = ctx2.T;
P = T.tabelleAllgemein([['Gruppen-nummer', 'Melder-Anzahl', 'Melder-Art', 'Melder-Typ', 'Meldebereich', 'Etage', 'Melder-Ort', 'Ring'], ['1', '5', 'automatisch', 'Optischer Rauchmelder', 'Büros', 'EG', 'Flur', '1'], ['2', '3', 'nicht automatisch', 'Handfeuermelder', 'Treppenhaus', '1.OG', '', '1']]);
pruefe(P && !P.einz && P.rows[1][1] === '5' && T.typNorm(P.rows[1][2]) === 'ORM' && T.typNorm(P.rows[2][2]) === 'DKM' && P.rows[1][3].startsWith('EG'), 'Servex-MG-Verzeichnis: Melder-Anzahl, Typbegriffe, Etage');
P = T.tabelleAllgemein([['MG/Melder', 'Typ', 'Ort'], ['3/1', 'O2T', 'Lager'], ['3/2', 'Wärmemelder', 'Küche'], ['4/1', 'DKM', 'Tür']]);
pruefe(P && P.einz && P.rows.length === 4 && P.rows[2][1] === '2' && T.typNorm(P.rows[1][2]) === 'O/T' && T.typNorm(P.rows[2][2]) === 'T', 'MG/Nr in einer Spalte');
P = T.tabelleAllgemein([['5', 'Optisch', 'Lager'], ['6', 'Handmelder', 'Halle'], ['7', 'Optisch', 'Büro']]);
pruefe(P && P.rows.length === 4 && P.rows[1][0] === '5' && P.rows[2][3] === 'Halle', 'ohne Überschrift geraten');
P = T.tabelleAllgemein([['MG', 'Melder', 'Typ', 'Baujahr'], ['1', '1', 'ORM', '44927'], ['1', '2', 'ORM', '2019']]);
pruefe(P && P.einz && P.rows[1][5] === '01.2023' && P.rows[2][5] === '2019', 'Excel-Datumszahl als Melderalter');
pruefe(T.typNorm('Signalgeber') === '' && T.typNorm('Freischaltelement') === 'FSE' && T.typNorm('Ansaugrauchmelder') === 'RAS', 'Typbegriffe');
// 1.7.0 (F1): Teilnehmer und Topologie aus den echten Herstellerdateien
{ const zahl = (P, r) => P.teilnehmer.filter(t => t.rolle === r).length;
  let P = L.hvHekatron(bsp('hekatron_subscriberdata.csv'), null);
  pruefe(P && P.teilnehmer && zahl(P, 'melder') === 213 && zahl(P, 'steuerung') === 17 && zahl(P, 'modul') === 1, 'Hekatron: Teilnehmer je Rolle ' + JSON.stringify(P && P.teilnehmer && ['melder', 'steuerung', 'modul', 'signalgeber'].map(r => zahl(P, r))));
  const r1 = P.teilnehmer.filter(t => t.ring === '1');
  pruefe(r1.length === 74 && r1.every(t => t.topologieSicher) && r1[0].pos === 1 && r1.every((t, i) => i === 0 || t.pos >= r1[i - 1].pos), 'Hekatron: Ring 1 mit 74 Teilnehmern, Positionen aus TZ/Ring/Pos, sicher');
  pruefe(P.rows.length === 214, 'Hekatron: Melderzeilen unverändert (' + P.rows.length + ')');
  P = L.hvEsserMelderservice(bsp('esser_melderservice.csv'));
  pruefe(P && zahl(P, 'melder') === 259 && zahl(P, 'modul') === 3 && P.teilnehmer.every(t => t.topologieSicher), 'Esser Melderservice: Teilnehmer je Rolle ' + JSON.stringify(P && ['melder', 'modul'].map(r => zahl(P, r))));
  const e = P.teilnehmer.find(t => t.ring === '113' && t.pos === 1); pruefe(e && e.mg === 87 && e.nr === 6 && e.typ === 'TDIFF', 'Esser: Leitung 113, KA 1 = MG 87/6');
  pruefe(P.rows.length > 1 && P.einz, 'Esser Melderservice auch als Melderliste lesbar');
  P = L.hvHertekSemikolon(bsp('hertek_teilnehmer.csv'));
  pruefe(P && zahl(P, 'melder') === 211 && zahl(P, 'signalgeber') === 16 && zahl(P, 'modul') === 5 && P.teilnehmer.every(t => !t.topologieSicher), 'Hertek: Teilnehmer je Rolle, Topologie aus Adressreihenfolge ' + JSON.stringify(P && ['melder', 'signalgeber', 'modul'].map(r => zahl(P, r))));
  const h = P.teilnehmer.filter(t => t.zentrale === '1' && t.ring === '1'); pruefe(h[0].adresse === '1' && h[0].pos === 1 && h[1].pos === 2, 'Hertek: pos nach Adresse');
  P = L.hvHertekSemikolon('Knoten;Loop;Adresse;MG-Nr.;Teilnehmertext;Teilnehmertyp;Teilnehmer Info;Melder-Nr.\n1;1;74;45;;opt. Rauchmelder;2;3\n1;1;74.1;45;;Signalgeber;;\n1;1;75;45;;opt. Rauchmelder;2;4\n');
  const sg = P && P.teilnehmer.find(t => t.adresse === '74.1'); pruefe(sg && sg.rolle === 'signalgeber' && sg.pos === 2, 'Hertek: Sub-Adresse 74.1 als Text erhalten, Signalgeber an 74'); }
console.log(`Lesertests: ${ok} bestanden, ${fehl} fehlgeschlagen`);
process.exit(fehl ? 1 : 0);
