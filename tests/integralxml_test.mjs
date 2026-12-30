// Hekatron Integral Analysis „Teilnehmerdaten“ (XML) (Lastenheft 16.12.2026, 4.2). Aufruf: node tests/integralxml_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const X = await import(pathToFileURL(BASIS + '/web/js/integralxml.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const xml = fs.readFileSync(BASIS + '/tests/beispieldaten/hekatron_teilnehmerdaten.xml', 'utf8');
const P = X.integralLesen(xml), T = P?.teilnehmer || [];
t(P && /Integral Analysis/.test(P.fmt), 'erkannt', P?.fmt);
t(T.length === 5 && T.every(x => x.zentrale === '1' && Number.isInteger(x.top) && x.topologieSicher), 'fünf Teilnehmer mit Top-Adresse und Zentrale = SCU', T);
t(JSON.stringify(T.map(x => [x.ring, x.top])) === JSON.stringify([['1', 1], ['1', 3], ['2', 2], ['2', 12], ['2', 13]]), 'Ring aus LoopNumber, je Ring nach Top sortiert', T.map(x => [x.ring, x.top]));
const m = T.find(x => x.top === 3 && x.ring === '1');
t(m.rolle === 'melder' && m.mg === 2 && m.nr === 1 && m.typ === 'MTD533X-05' && m.artnr === '30-5000003-01-05' && m.seriennr === '1000000101' && /Seriennummer: 1000000101/.test(m.info) && /SW: 1/.test(m.info), 'Melder: MG/Nr, Typ, Artikel, Seriennummer, SW-Stand', m);
t(T.find(x => x.top === 1).rolle === 'melder' && T.find(x => x.top === 1).mg === 1, 'McpMelder → Melder');
t(T.find(x => x.top === 13).rolle === 'steuerung' && T.find(x => x.top === 13).nr === 1101, 'Ausgang → Steuerung (Nummer des Elements, 65535 = frei)');
t(T.find(x => x.top === 12).rolle === 'eingang', 'BxEingang → Eingang');
const asd = T.find(x => x.top === 2 && x.ring === '2');
t(asd.rolle === 'melder' && asd.mg === 5 && asd.nr === 1, 'Mehrfachgerät: erster Melder');
t(P.rows.filter(r => r[0] === '5').length === 2 && P.rows.length === 1 + 4, 'Vorschau: je Melder eine Zeile (auch beide Melder eines ASD)', P.rows);
t(JSON.stringify(P.rows.slice(1).map(r => r[2])) === JSON.stringify(T.filter(x => x.rolle === 'melder').flatMap(x => x.typ.startsWith('ASD') ? [x.typ, x.typ] : [x.typ])) && P.nurMelder === true, 'Zeile nennt den Gerätetyp, alle Zeilen sind Melder', P.rows);
{ const Q = X.integralLesen(xml.replace('<Ausgang ElementNumber="65535" relPos="1"/>', '<Ausgang ElementNumber="1101" relPos="1"/>').replace('<BxEingang ElementNumber="65535" relPos="1"/>', '<BxIomAusgang ElementNumber="1199" relPos="1"/>'));
  t(JSON.stringify(Q.steuerungen.map(s => [s.nr, s.zentrale, s.ring, s.pos, s.anschluss])) === JSON.stringify([['1101', '1', '2', 13, 'Ring 2 · Adresse 13 · BX-REL4 · Ausgang 1'], ['1102', '1', '2', 13, 'Ring 2 · Adresse 13 · BX-REL4 · Ausgang 2'], ['1200', '1', '2', 12, 'Ring 2 · Adresse 12 · BX-OI3 · Ausgang 1']]), 'jeder benutzte Ausgang ist eine Steuerung', Q.steuerungen);
  t(Q.teilnehmer.length === 5 && Q.teilnehmer.find(x => x.top === 12).rolle === 'eingang', 'Teilnehmer unverändert');
  const G = await import(pathToFileURL(BASIS + '/web/js/steuergruppen.js').href), V = G.importVorschlag(Q, { mitGruppen: true }), F = G.freigeben(V.gruppen, V.tn);
  t(JSON.stringify(F.map(g => [g.gruppe, g.nr, g.schalt || '', g.znr]).sort()) === JSON.stringify([['Steuerung 1101', '1101', 'potentialfrei', '1'], ['Steuerung 1102', '1102', 'potentialfrei', '1'], ['Steuerung 1200', '1200', '', '1']]), 'Vorschlag: drei Steuerungen nach Nummer', F); }
{ const M = '<r><SlaveeepromData LoopNumber="1" SCU="1"><BX-O2I4 TopAddress="9"><BxEingang ElementNumber="20" relPos="0"/><BxEingang ElementNumber="21" relPos="1"/><BxIomAusgang ElementNumber="65535" relPos="4"/><BxIomAusgang ElementNumber="40" relPos="5"/></BX-O2I4></SlaveeepromData></r>', Q = X.integralLesen(M);
  t(Q.teilnehmer[0].nr === 41 || Q.teilnehmer[0].nr === 21, 'Nummern zählen ab 1', Q.teilnehmer); t(Q.steuerungen.length === 1 && Q.steuerungen[0].nr === '41' && /Ausgang 2$/.test(Q.steuerungen[0].anschluss), 'Ausgang: der wievielte des Moduls, Eingänge zählen nicht mit', Q.steuerungen); }
t(X.integralLesen('<root><x/></root>') === null && X.integralLesen('Nummer;Typ') === null, 'anderes Format → null');

// Import & Zentrale (Plan 20.12.2026, Task 3): Baugruppen der Zentralen (LoopNumber 0)
{ const Z = X.integralLesen(fs.readFileSync(BASIS + '/tests/beispieldaten/hekatron_teilnehmerdaten_zentrale.xml', 'utf8'));
  t(Z?.teilnehmer?.length === 1 && Z.rows.length === 2, 'Ringteilnehmer unverändert (Loop 0 erzeugt keine Teilnehmer)', Z?.teilnehmer);
  t(JSON.stringify(Z?.zentralen?.map(z => [z.nr, z.marke, z.sn])) === JSON.stringify([['1', 'Hekatron', '1000000011'], ['2', 'Hekatron', '1000000021']]), 'zwei Zentralen aus SCU, Seriennummer der CPU', Z?.zentralen);
  const B = Z?.baugruppen || [];
  t(B.length === 7 && B.every(b => b.marke === 'Hekatron'), 'sieben Baugruppen', B);
  t(JSON.stringify(B.filter(b => b.znr === '1').map(b => b.typ)) === JSON.stringify(['B9-BCU-X2', 'B8-MMI-CIP-DE-2', 'B9-NET-FX4', 'B9-PSU']), 'Typ aus der Kurzbezeichnung (getrimmt)', B.map(b => b.typ));
  t(B.find(b => b.znr === '2' && /CII/.test(b.typ))?.typ === 'B9-CII', 'Zeilenumbruch (&#xA;) entfernt');
  const psu = B.find(b => b.znr === '1' && b.typ === 'B9-PSU');
  t(psu?.steckplatz === '10' && psu.sw === '1.2.0.0' && psu.sn === '1000000012' && psu.artnr === '20-1100006-01-01' && psu.prod === '2026-05-21', 'Steckplatz, SW, Seriennummer, Art.-Nr., Produktionsdatum', psu);
  t(B.find(b => /MMI/.test(b.typ))?.sn === '', 'Seriennummer 0 zählt nicht'); }
console.log(`Integral-XML: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
