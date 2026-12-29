// Test der Leser für Herstellerformate (ohne Browser): node tests/leser_test.mjs
import { readFileSync } from 'fs';
import vm from 'vm';
const src = readFileSync(new URL('../web/js/importe.js', import.meta.url), 'utf8');
const teil = src.slice(src.indexOf('const pad = n =>'), src.indexOf('/* ===================== Ende der übernommenen Leser'));
const DC = await import(new URL('../web/js/datacenter.js', import.meta.url)), IX = await import(new URL('../web/js/integralxml.js', import.meta.url));   // 16.12.2026 (4.1/4.2): neue reine Leser
const EB = await import(new URL('../web/js/esserbericht.js', import.meta.url));   // Import & Zentrale (20.12.2026)
const ctx = { TextDecoder, TextEncoder, Uint8Array, DataView, Blob, Response, console, DC, IX, EB }; vm.createContext(ctx);
vm.runInContext(teil + '\n;this.L={xCsv,hvEsserCsv,hvHekatron,hvHertekCsv,hvHertekXlsx,lgCsvH,lgParse,lgXlsx,lgZeit,lgOrt,lgServerFmt,hvTypEsser,hvTypHekatron,hvTypHertek,hvEsserMelderservice,hvEsserBericht,hvHertekSemikolon,hvTab,hvTabFmt,importHinweis,lgAccess};', ctx);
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
pruefe(P.steuerungen?.length === 1 && P.steuerungen[0].rolle === 'signalgeber' && P.steuerungen[0].ring === '1' && P.steuerungen[0].adresse === '3' && P.steuerungen[0].text === 'Halle', 'Hertek CSV: Signalgeber als Steuerung ' + JSON.stringify(P.steuerungen));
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
vm.runInContext(teil + '\n' + t2.replace(/^export /gm, '') + '\n;this.T={tabelleAllgemein,typNorm,tabelleSpalten,melderAusText};', ctx2);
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
  { const B = P.baugruppen || [], f = ty => B.find(b => b.typ === ty) || {};   // Import & Zentrale (20.12.2026): Baugruppen aus TZ/00000
    pruefe(B.length === 8 && B.every(b => b.znr === '1' && b.marke === 'Hekatron'), 'Hekatron: acht Baugruppen der Zentrale 1 ' + JSON.stringify(B.map(b => b.typ)));
    pruefe(f('B8-BAF').steckplatz === '9' && f('B8-BAF').artnr === '20-1000011-01-04' && f('B8-BAF').sn === '1178133203' && f('B3-MMI-FAT').steckplatz === '9.1' && f('B3-MMI-FAT').sn === '' && f('B8-DXI2A').steckplatz === '', 'Hekatron: Steckplatz, Art.-Nr., Seriennummer ' + JSON.stringify(B));
    pruefe(JSON.stringify(P.zentralen) === JSON.stringify([{ nr: '1', marke: 'Hekatron', typ: '', bez: '', sn: '2823159273' }]), 'Hekatron: Zentrale 1 mit Seriennummer der MCU ' + JSON.stringify(P.zentralen)); }
  { const t = P.teilnehmer.find(x => x.ort === 'Gruppe 206/1') || {};   // Lastenheft 16.12. (A3): nicht zugeordnete Spalten → info
    pruefe(/^Betriebszeit: 2,2 Monate$/m.test(t.info || '') && /^Seriennummer: 5883912860$/m.test(t.info || '') && /^Temperatur: 33 /m.test(t.info || '') && !/^(Nummer|Typ|TZ\/Ring\/Pos):/m.test(t.info || '') && !/: $/m.test(t.info || ''), 'Hekatron: Zusatzinfo aus den übrigen Spalten (A3) ' + JSON.stringify(t.info)); }
  P = L.hvEsserMelderservice(bsp('esser_melderservice.csv'));
  pruefe(P && zahl(P, 'melder') === 259 && zahl(P, 'modul') === 3 && P.teilnehmer.every(t => t.topologieSicher), 'Esser Melderservice: Teilnehmer je Rolle ' + JSON.stringify(P && ['melder', 'modul'].map(r => zahl(P, r))));
  const e = P.teilnehmer.find(t => t.ring === '113' && t.pos === 1); pruefe(e && e.mg === 87 && e.nr === 6 && e.typ === 'TDIFF', 'Esser: Leitung 113, KA 1 = MG 87/6');
  pruefe(P.rows.length > 1 && P.einz, 'Esser Melderservice auch als Melderliste lesbar');
  P = L.hvHertekSemikolon(bsp('hertek_teilnehmer.csv'));
  pruefe(P && zahl(P, 'melder') === 211 && zahl(P, 'signalgeber') === 16 && zahl(P, 'steuerung') === 3 && zahl(P, 'eingang') === 2 && zahl(P, 'modul') === 0 && P.teilnehmer.every(t => !t.topologieSicher), 'Hertek: Teilnehmer je Rolle, Topologie aus Adressreihenfolge ' + JSON.stringify(P && ['melder', 'signalgeber', 'steuerung', 'eingang', 'modul'].map(r => zahl(P, r))));
  const h = P.teilnehmer.filter(t => t.zentrale === '1' && t.ring === '1'); pruefe(h[0].adresse === '1' && h[0].pos === 1 && h[1].pos === 2, 'Hertek: pos nach Adresse');
  P = L.hvHertekSemikolon('Knoten;Loop;Adresse;MG-Nr.;Teilnehmertext;Teilnehmertyp;Teilnehmer Info;Melder-Nr.\n1;1;74;45;;opt. Rauchmelder;2;3\n1;1;74.1;45;;Signalgeber;;\n1;1;75;45;;opt. Rauchmelder;2;4\n');
  const sg = P && P.teilnehmer.find(t => t.adresse === '74.1'); pruefe(sg && sg.rolle === 'signalgeber' && sg.pos === 2, 'Hertek: Sub-Adresse 74.1 als Text erhalten, Signalgeber an 74'); }
// P3.2 (Spec P3 „Erkennung toleranter machen“): Tabulator-Fassungen von Hekatron und Hertek, hilfreiche Fehlermeldung
{ const tabH = bsp('hekatron_subscriber_tab.txt'), wr = new Date(2026, 11, 4);
  pruefe(L.hvTab(tabH) !== null && L.hvHekatron(tabH, wr) === null, 'hvTab: Hekatron mit Tabulator wird umgesetzt, hvHekatron allein erkennt ihn nicht');
  const a = L.hvHekatron(L.hvTab(tabH), wr), b = L.hvHekatron(bsp('hekatron_subscriber.csv'), wr);
  pruefe(a && b && JSON.stringify(a.rows) === JSON.stringify(b.rows) && JSON.stringify(a.teilnehmer) === JSON.stringify(b.teilnehmer), 'Hekatron Tabulator: dieselben Zeilen und Teilnehmer wie die ;-Fassung', a && a.rows);
  const tabT = bsp('hertek_teilnehmer_tab.txt');
  const semi = 'Knoten;Loop;Adresse;MG-Nr.;Teilnehmertext;Teilnehmertyp;Teilnehmer Info;Melder-Nr.\n1;1;1;5;Lager Nord;opt. Rauchmelder;2;1\n1;1;2;5;Lager Nord;Handmelder;6;2\n1;1;3;6;Halle;Wärmemelder;2;1\n1;1;3.1;6;Halle;Signalgeber;;\n1;2;1;7;"Büro; EG";opt. Rauchmelder;2;1\n';
  const c = L.hvHertekSemikolon(L.hvTab(tabT)), d = L.hvHertekSemikolon(semi);
  pruefe(L.hvHertekSemikolon(tabT) === null && c && d && JSON.stringify(c.rows) === JSON.stringify(d.rows) && JSON.stringify(c.teilnehmer) === JSON.stringify(d.teilnehmer), 'Hertek Tabulator: dieselben Zeilen wie die ;-Fassung', c && c.rows);
  pruefe(c && c.rows.some(r => r[3] === 'Büro; EG'), 'Hertek Tabulator: Semikolon im Text bleibt erhalten', c && c.rows);
  pruefe(L.hvTab('MG;Text\tx\n1;a') === null && L.hvTab('Nummer,Typ\n1,2') === null && L.hvTab('') === null, 'hvTab: Kopfzeile mit Semikolon oder ohne Tabulator → null');
  { const mitTitel = 'Teilnehmerdaten Export vom 04.12.2026\n\n' + tabH, o = L.hvTab(mitTitel), e = L.hvHekatron(o, wr), a2 = L.hvHekatron(L.hvTab(tabH), wr);
    pruefe(o !== null && e && a2 && JSON.stringify(e.rows) === JSON.stringify(a2.rows), 'hvTab: Titelzeile (ohne Tabulator) vor der Kopfzeile → Datei wird trotzdem umgesetzt', e && e.rows); }
  // K3.1: Titelzeilen vor der Kopfzeile bleiben unverändert (Tabulatoren dort werden nicht umgesetzt); Vorschau nennt „(Tabulator)“
  { const o = L.hvTab('Export;Stand\t04.12.2026\n' + tabH), z = o && o.split('\n')[0];
    pruefe(z === 'Export;Stand\t04.12.2026' && L.hvHekatron(o, wr) && JSON.stringify(L.hvHekatron(o, wr).rows) === JSON.stringify(a.rows), 'K3.1: hvTab erst ab der Kopfzeile – Titelzeile davor unverändert', z); }
  pruefe(L.hvTabFmt({ fmt: 'Hekatron – Subscriber data (CSV)' }).fmt === 'Hekatron – Subscriber data (Tabulator)' && L.hvTabFmt({ fmt: 'Hertek – Teilnehmer' }).fmt === 'Hertek – Teilnehmer (Tabulator)', 'K3.1: Vorschau-Format „(Tabulator)“', L.hvTabFmt({ fmt: 'Hekatron – Subscriber data (CSV)' }));
  // K3.1: fremde Dateien mit einem einzelnen Stichwort bekommen keinen falschen Hersteller
  for (const [txt, n] of [['Knoten;Kante;Gewicht\n1;2;3', 'graph.csv'], ['Integral der Kurve;Wert\n1;2', 'mathe.csv'], ['Ring;Größe\n1;2', 'schmuck.csv']])
    pruefe(/^Das Format wurde nicht erkannt/.test(L.importHinweis(txt, n)), 'K3.1: fremde Datei mit „' + txt.split(';')[0] + '“ → allgemeiner Hinweis ohne Hersteller', L.importHinweis(txt, n));
  pruefe(/Wiki › Import: Hertek/.test(L.importHinweis('Knoten;Loop;Adresse', '')) && /Wiki › Import: Hekatron/.test(L.importHinweis('Integral Teilnehmer', '')) && /Wiki › Import: Hekatron/.test(L.importHinweis('Integral Analysis\nBericht ohne Tabelle', '')), 'K3.1: echte Merkmale weiter erkannt (auch Programmname Integral Analysis)');
  // hilfreiche Fehlermeldung
  let h = L.importHinweis('Integral Daten Meldergruppe\nMG\tText', 'x.csv');
  pruefe(/Teilnehmerdaten/.test(h) && /Wiki › Import: Hekatron/.test(h), 'importHinweis: Hekatron-Spur nennt den Teilnehmerdaten-Export', h);
  pruefe(h === 'Die Datei sieht nach Hekatron aus, ist aber keine Teilnehmerliste. Erwartet: Integral Analysis › Teilnehmerdaten › als CSV speichern. Anleitung: Wiki › Import: Hekatron.', 'importHinweis: Wortlaut wie im Entwurf', h);
  pruefe(/Hekatron/.test(L.importHinweis('a;b;TZ/Ring\n', 'x.csv')), 'importHinweis: Spur TZ/Ring');
  pruefe(/Esser/.test(L.importHinweis('Export aus tools 8000\n', 'x.csv')) && /Wiki › Import: Esser/.test(L.importHinweis('tools 8000', '')), 'importHinweis: Esser-Spur');
  pruefe(/Wiki › Import: Hertek/.test(L.importHinweis('Penta ConfigTool', '')) && /Wiki › Import: Hertek/.test(L.importHinweis('Knoten,Loop', '')), 'importHinweis: Hertek-Spuren Penta, Knoten');
  pruefe(/Wiki › Import: Notifier INSPIRE/.test(L.importHinweis('INSPIRE', '')) && /Wiki › Import: Notifier NF/.test(L.importHinweis('NF5000', '')), 'importHinweis: Notifier-Spuren');
  h = L.importHinweis('irgendwas\nohne Spur', 'liste.csv');
  pruefe(/Esser/.test(h) && /INSPIRE/.test(h) && /Hekatron/.test(h) && /Hertek/.test(h) && /Anleitung: Wiki › Anlagendaten importieren/.test(h), 'importHinweis ohne Spur: Kurzliste aller Exporte und Verweis auf den Überblick', h);
  pruefe(L.importHinweis('x'.repeat(4000) + 'Integral', '').startsWith('Das Format wurde nicht erkannt.'), 'importHinweis: nur die ersten 4000 Zeichen');
  // Access-Datenbank am Kopf erkannt (Ereignisspeicher-Dialog: hilfreiche Meldung statt allgemeiner Zeilenauswertung)
  const mdb = new Uint8Array(32); mdb.set([0, 1, 0, 0]); mdb.set([...'Standard Jet DB'].map(z => z.charCodeAt(0)), 4);
  pruefe(L.lgAccess(mdb) && !L.lgAccess(new Uint8Array([0, 1, 0, 0, 65])) && !L.lgAccess(new TextEncoder().encode('Nr.;Datum')), 'lgAccess erkennt die Access-Datenbank');
  // Melder-Import aus Text: Tabulator-Fassungen, Rückfall Tabelle mit Hinweis bei Integral-Spur, sonst null
  let P = T.melderAusText(tabH, wr);
  pruefe(P && /Hekatron/.test(P.fmt) && P.rows.length === 4, 'melderAusText: Hekatron mit Tabulator', P && P.fmt);
  P = T.melderAusText(tabT, null);
  pruefe(P && /Hertek/.test(P.fmt) && P.teilnehmer.length === 5, 'melderAusText: Hertek mit Tabulator', P && P.fmt);
  P = T.melderAusText('MG\tText\tAnzahl\tQuelle\n1\tFlur EG\t3\tIntegralDataCenter\n2\tBüro\t2\tIntegralDataCenter\n', null);
  pruefe(P && /Tabelle/.test(P.fmt) && P.rows.length === 3 && P.hin.includes('Hekatron-Meldergruppenexport: Spalten bitte prüfen'), 'melderAusText: Integral-Meldergruppenexport als Tabelle mit Hinweis', P && P.hin);
  P = T.melderAusText('MG;Text\n1;Flur\n', null);
  pruefe(P && !P.hin.includes('Hekatron-Meldergruppenexport: Spalten bitte prüfen'), 'melderAusText: ohne Integral-Spur kein Hekatron-Hinweis');
  pruefe(T.melderAusText('Hallo Welt\nnichts', null) === null, 'melderAusText: unbekannt → null');
  pruefe(T.melderAusText(bsp('esser_meldergruppen.csv'), null)?.fmt === L.hvEsserCsv(bsp('esser_meldergruppen.csv')).fmt, 'melderAusText: Esser wie bisher'); }
// Lastenheft 16.12. (A3): auch Esser-Melderservice und Hertek-Teilnehmer schreiben nicht zugeordnete Spalten in info
{ const E = L.hvEsserMelderservice(bsp('esser_melderservice.csv')), H = L.hvHertekSemikolon(bsp('hertek_teilnehmer.csv'));
  pruefe(E.teilnehmer.some(t => /^Seriennummer: \S+/m.test(t.info || '')) && !E.teilnehmer.some(t => /^(Ltg|KA|Typ)/m.test(t.info || '')), 'Esser: Seriennummer als Zusatzinfo ' + JSON.stringify(E.teilnehmer[0]?.info));
  pruefe(H.teilnehmer.every(t => !/^(Knoten|Loop|Adresse);?:/m.test(t.info || '')), 'Hertek: Knoten/Loop/Adresse nicht doppelt in info ' + JSON.stringify(H.teilnehmer[0]?.info)); }
// Import & Zentrale (20.12.2026): Esser-Anlagenreport mit Meldertypen wie die Esser-CSV, Koppler übersprungen; TAL im Melderservice ist ein Modul
{ const P = L.hvEsserBericht(readFileSync(new URL('beispieldaten/esser_anlagenreport.txt', import.meta.url), 'utf8').split('\n'));
  pruefe(P && JSON.stringify(P.rows.slice(1).map(r => [r[0], r[1], r[2]])) === JSON.stringify([['9', '1', 'DKM'], ['24', '1', 'O/T'], ['24', '2', 'ORM']]) && P.skip.some(s => /4Gr\/2Rel/.test(s.t)) && P.zentralen.length === 2, 'Esser-Anlagenreport: Meldertypen, Koppler übersprungen ' + JSON.stringify(P && P.rows));
  const M = L.hvEsserMelderservice('Ltg.:;KA;Seriennummer;Typ;Gr/Mel\n133;1;1;TAL;98/2\n133;2;2;O;5/1\n');
  pruefe(M.teilnehmer[0].rolle === 'modul' && M.teilnehmer[1].rolle === 'melder', 'Esser Melderservice: TAL ist ein Modul'); }
console.log(`Lesertests: ${ok} bestanden, ${fehl} fehlgeschlagen`);
process.exit(fehl ? 1 : 0);
