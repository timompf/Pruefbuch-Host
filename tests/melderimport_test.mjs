// Melderimport: vorhandene Melder und eigene Angaben bleiben, Ringe kommen an (30.12.2026). Aufruf: node tests/melderimport_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const M = await import(pathToFileURL(BASIS + '/web/js/melderimport.js').href), E = await import(pathToFileURL(BASIS + '/web/js/entwurf.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const typ = x => ({ ORM: 'ORM', DKM: 'DKM', 'O/T': 'O/T' }[x] || '');
const K = ['MG', 'Nr', 'Typ', 'Text', 'Ring', 'Alter'], P = (rows, einz = true) => ({ einz, rows: [K, ...rows] });
const bestand = () => [{ id: 'g1', mg: 1, typ: 'auto', art: 'ORM', text: 'Halle', ring: '', melder: [{ nr: 1, ort: 'Tor', alter: '05.20', lage: { x: 1 } }, { nr: 2, ort: 'Büro' }] }, { id: 'g2', mg: 2, typ: 'hand', art: 'DKM', text: 'Flur', ring: '4', melder: [{ nr: 1, ort: 'Ausgang' }] }];
const DA = M.vorhandeneMelder(bestand());

// ---- Zeilen: ein unbekannter Typ lässt nie einen vorhandenen Melder weg
{ const r = M.importZeilen(P([['1', '1', 'XY', '', '3', ''], ['1', '3', 'XY', '', '3', ''], ['9', '1', 'ORM', '', '3', '']]), { typ, std: '-', da: DA });
  t(JSON.stringify(r.zeilen.map(z => [z.mg, z.nr, z.art, z.ring])) === JSON.stringify([[1, 1, '', '3'], [9, 1, 'ORM', '3']]), 'vorhandener Melder bleibt dabei, neuer ohne Typ wird ausgelassen', r.zeilen);
  t(r.ausgelassen === 1, 'Ausgelassene werden gezählt', r.ausgelassen); }
t(M.importZeilen(P([['9', '1', 'XY', '', '', '']]), { typ, std: '?', da: DA }).zeilen[0].art === '', 'ohne Typ übernehmen');
t(M.importZeilen(P([['9', '1', 'XY', '', '', '']]), { typ, std: 'ORM', da: DA }).zeilen[0].art === 'ORM', 'gewählter Typ für unbekannte');
t(M.importZeilen(P([['9', '3', 'ORM', '', '', '']], false), { typ, std: '-', da: DA }).zeilen.length === 3, 'Zeile je Meldegruppe: Anzahl → Melder');
t(M.importZeilen(P([['1', '1', 'ORM', '', '', '']]), { typ, std: '-', da: DA, aus: new Set([1]) }).zeilen.length === 0, 'abgewählte Gruppe');

// ---- Anlage: Ringe füllen, Eigenes behalten
const zeilen = L => M.importZeilen(P(L), { typ, std: '-', da: DA }).zeilen;
{ const vorher = bestand(), r = M.gruppenAbgleichen(vorher, zeilen([['1', '1', '', '', '3', '11.99'], ['1', '2', '', 'Datei', '3', ''], ['2', '1', '', '', '5', '']])), g = r.gruppen;
  t(g[0].ring === '3' && g[0].text === 'Halle' && g[0].art === 'ORM', 'leerer Ring gefüllt, Text und Typ bleiben', g[0]);
  t(JSON.stringify(g[0].melder) === JSON.stringify(bestand()[0].melder), 'Melder samt Ort, Alter und Lage unverändert', g[0].melder);
  t(g[1].ring === '4', 'abweichender Ring bleibt ohne Auswahl', g[1]);
  t(JSON.stringify(vorher) === JSON.stringify(bestand()) && r.neuG === 0 && r.neuM === 0, 'Bestand nicht verändert, nichts Neues', r); }
{ const g = M.gruppenAbgleichen(bestand(), zeilen([['1', '1', 'ORM', 'Datei', '3', ''], ['1', '4', 'DKM', '', '3', ''], ['2', '1', '', '', '5', '']]), { ersetzen: new Set([1, 2]) }).gruppen;
  t(g[1].ring === '5' && g[1].art === 'DKM' && g[1].text === 'Flur' && g[1].melder[0].ort === 'Ausgang', 'Auswahl „aus der Datei“: Ring neu, was die Datei nicht nennt, bleibt', g[1]);
  t(g[0].text === 'Datei' && g[0].melder.map(m => m.nr).join() === '1,4' && g[0].melder[0].ort === 'Tor' && g[0].melder[0].alter === '05.20' && g[0].melder[0].lage?.x === 1, 'Melder wie in der Datei, Angaben der verbleibenden bleiben', g[0]); }
{ const r = M.gruppenAbgleichen(bestand(), zeilen([['1', '1', '', '', '', ''], ['7', '1', 'DKM', 'Neu', '2', '03.21']]), { nurDatei: true });
  t(r.gruppen.map(g => g.mg).join() === '1,7' && r.neuG === 1 && r.neuM === 1 && r.gruppen[1].typ === 'hand' && r.gruppen[1].ring === '2' && r.gruppen[1].melder[0].alter === '03.21', 'nur Gruppen der Datei behalten; neue Gruppe mit Typ, Ring und Alter', r);
  t(r.gruppen[0].melder[0].ort === 'Tor', 'Einbauort bleibt auch dabei', r.gruppen[0]); }
{ const g = M.gruppenAbgleichen([{ mg: 1, art: 'DKM', typ: 'hand', melder: [{ nr: 1 }] }], M.importZeilen(P([['1', '2', 'ORM', '', '', '04.22']], false), { typ, std: '-' }).zeilen, { einz: false }).gruppen[0];
  t(g.melder.length === 2 && (g.melder[0].art || g.art) === 'DKM' && (g.melder[1].art || g.art) === 'ORM' && g.alter === '04.22', 'Zeile je Gruppe: eigener Typ vorhandener Melder bleibt', g); }

// ---- Unterschiede für die Vorschau
{ const D = M.unterschiede(bestand(), zeilen([['1', '1', 'DKM', 'Datei', '3', ''], ['2', '1', 'DKM', 'Flur', '4', '']]));
  t(!D[2] && JSON.stringify(D[1].map(u => u.feld)) === JSON.stringify(['melder', 'art', 'text', 'ring']), 'je Gruppe die abweichenden Felder', D);
  t(D[1].find(u => u.feld === 'ring').leer === true && !D[1].find(u => u.feld === 'text').leer, 'leeres Feld wird gefüllt, belegtes ist zu entscheiden', D); }

t(M.unterschiede(bestand(), zeilen([['2', '1', 'DKM', '', '', ''], ['2', '2', 'DKM', '', '', '']]))[2]?.[0].leer === true && !M.unterschiede(bestand(), zeilen([['1', '1', '', '', '', ''], ['1', '3', 'ORM', '', '', '']]))[1][0].leer, 'nur zusätzliche Melder: keine Entscheidung; fehlende Melder: ja');

// ---- Vorgang: Ring kommt mit dem Abschluss an der Anlage an
{ const e0 = E.entwurfAusAnlage(bestand()), Z = zeilen([['1', '1', '', '', '3', ''], ['1', '2', '', '', '3', ''], ['2', '1', '', '', '5', '']]);
  const r = E.importAbgleichen(e0, Z), G = E.uebernehmen(bestand(), r.entwurf);
  t(r.entfaellt.length === 0 && r.bestand.length === 3, 'kein Bestandsmelder entfällt', r.entfaellt);
  t(G[0].ring === '3' && G[1].ring === '4', 'Abschluss: leerer Ring gefüllt, eigener bleibt', G);
  const r2 = E.importAbgleichen(e0, Z, { ersetzen: new Set([2]) }), G2 = E.uebernehmen(bestand(), r2.entwurf);
  t(G2[1].ring === '5' && G2[1].text === 'Flur' && G2[1].melder[0].ort === 'Ausgang', 'Abschluss: gewählter Ring aus der Datei', G2[1]);
  const spaeter = bestand(); spaeter[1].ring = '6'; t(E.uebernehmen(spaeter, r.entwurf)[1].ring === '6', 'inzwischen geänderter Ring bleibt'); }
console.log(`Melderimport: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
