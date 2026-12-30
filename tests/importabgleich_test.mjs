// Abgleich des Imports mit dem Bestand – Import & Zentrale (Plan 20.12.2026, Task 6). Aufruf: node tests/importabgleich_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const A = await import(pathToFileURL(BASIS + '/web/js/importabgleich.js').href), Z = await import(pathToFileURL(BASIS + '/web/js/importzusammen.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const st = r => r.map(x => x.status).join(',');
const BG = ['typ', 'artnr', 'sn', 'sw', 'steckplatz', 'znr', 'prod'];

// zweimal derselbe Import → nur gleich
const neu = [{ znr: '1', typ: 'B9-PSU', sn: '111', steckplatz: '10', sw: '1.2' }, { znr: '1', typ: 'B9-BCU-X2', sn: '112', steckplatz: '1', sw: '8.4' }];
t(st(A.abgleichen('baugruppe', neu.map(x => ({ ...x, id: 'g' + x.sn })), neu, { felder: BG })) === 'gleich,gleich', 'gleicher Import → gleich');
// Seriennummer gleich, SW anders → abweichend mit Unterschied
{ const r = A.abgleichen('baugruppe', [{ id: 'a', znr: '1', typ: 'B9-PSU', sn: '111', steckplatz: '10', sw: '1.1' }], [neu[0]], { felder: BG });
  t(r[0].status === 'abweichend' && JSON.stringify(r[0].unterschiede) === JSON.stringify([{ feld: 'sw', alt: '1.1', neu: '1.2' }]) && r[0].bestand.id === 'a', 'abweichend: SW-Version', r); }
// ohne Seriennummer: Zentrale + Steckplatz
{ const r = A.abgleichen('baugruppe', [{ id: 'a', znr: '1', typ: 'B9-PSU', steckplatz: '10' }], [{ znr: '1', typ: 'B9-PSU', sn: '0', steckplatz: '10' }], { felder: BG });
  t(r.length === 1 && r[0].status === 'gleich', 'Seriennummer 0 zählt nicht, Steckplatz erkennt', r); }
// gleiche Seriennummer an anderem Steckplatz bleibt dasselbe Teil
t(A.abgleichen('baugruppe', [{ id: 'a', znr: '1', typ: 'B8-DXI2', sn: '9', steckplatz: '3' }], [{ znr: '1', typ: 'B8-DXI2', sn: '9', steckplatz: '4' }], { felder: BG })[0].status === 'abweichend', 'Seriennummer vor Steckplatz');
// Bestand ohne znr = Zentrale 1
{ const r = A.abgleichen('zentrale', [{ id: 'z', typ: 'IQ8Control-M' }], [{ znr: '1', typ: 'IQ8Control-M' }, { znr: '2', typ: 'IQ8Control-C' }], { felder: ['typ', 'znr'] });
  t(st(r) === 'gleich,neu', 'Bestandszentrale ohne Nummer gilt als Zentrale 1', r); }
// Bestand nicht mehr in der Datei → fehlt (nie automatisch löschen)
{ const r = A.abgleichen('baugruppe', [{ ...neu[0], id: 'a' }, { id: 'b', znr: '1', typ: 'B9-CII', sn: '200' }], [neu[0]], { felder: BG });
  t(st(r) === 'gleich,fehlt' && r[1].bestand.id === 'b' && !r[1].neu, 'fehlt', r); }
// von Hand geänderte Felder geschützt
{ const r = A.abgleichen('geraet', [{ id: 'a', znr: '1', typ: 'FBF', unterart: 'FBF', kat: 'fwp', bez: 'FBF Eingang', hand: ['bez'] }], [{ znr: '1', typ: 'FBF', unterart: 'FBF', kat: 'fwp', bez: 'Feuerwehr-Bedienfeld' }], { felder: ['bez', 'typ'] });
  t(r[0].status === 'abweichend' && r[0].unterschiede[0].geschuetzt === true, 'Handfeld geschützt', r);
  t(A.uebernehmen(r[0]).bez === 'FBF Eingang', 'Übernehmen lässt geschützte Felder stehen'); }
{ const r = A.abgleichen('baugruppe', [{ id: 'a', znr: '1', typ: 'B9-PSU', sn: '111', sw: '1.1', bem: 'Notiz' }], [{ znr: '1', typ: 'B9-PSU', sn: '111', sw: '1.2' }], { felder: BG });
  const b = A.uebernehmen(r[0]); t(b.sw === r[0].bestand.sw && A.ergaenzbar(r[0]) === false && A.konflikte(r[0]).length === 1, 'ohne Auswahl bleibt ein ausgefülltes Feld', b);
  const u = A.uebernehmen(r[0], true); t(u.sw === '1.2' && u.id === 'a' && u.bem === 'Notiz', 'Übernehmen: neue Werte, Id und übrige Felder bleiben', u); }
// leere Importwerte überschreiben nichts
t(A.abgleichen('baugruppe', [{ id: 'a', znr: '1', typ: 'B9-PSU', sn: '111', sw: '1.1' }], [{ znr: '1', typ: 'B9-PSU', sn: '111', sw: '' }], { felder: BG })[0].status === 'gleich', 'leere Importwerte zählen nicht');
// Melder, Teilnehmer, Netzteile, FWP
t(st(A.abgleichen('melder', [{ mg: 5, nr: 1, typ: 'ORM' }], [{ mg: 5, nr: 1, typ: 'ORM' }, { mg: 5, nr: 2, typ: 'ORM' }], { felder: ['typ'] })) === 'gleich,neu', 'Melder über MG/Nr.');
t(st(A.abgleichen('teilnehmer', [{ zentrale: '1', ring: '1', adresse: '3' }], [{ zentrale: '1', ring: '1', adresse: '3' }], { felder: [] })) === 'gleich', 'Teilnehmer über Zentrale/Ring/Adresse');
t(st(A.abgleichen('netz', [{ id: 'n', znr: '1', typ: 'B9-PSU', ort: 'BMZ' }], [{ znr: '1', typ: 'B9-PSU' }], { felder: ['typ'] })) === 'gleich', 'Netzteil über Zentrale + Typ');
t(st(A.abgleichen('fwp', [{ id: 'f', znr: '2', unterart: 'ÜE' }], [{ znr: '2', unterart: 'ÜE' }, { znr: '1', unterart: 'ÜE' }], { felder: [] })) === 'gleich,neu', 'FWP über Unterart + Zentrale');
t(st(A.abgleichen('steuer', [{ id: 's', nr: '14', text: 'Start ELA' }], [{ nr: '14', text: 'Start ELA' }], { felder: ['text'] })) === 'gleich', 'Steuergruppe über Nummer');
// ein Bestandseintrag wird nur einmal zugeordnet
t(st(A.abgleichen('netz', [{ id: 'n', znr: '1', typ: 'B9-PSU' }], [{ znr: '1', typ: 'B9-PSU' }, { znr: '1', typ: 'B9-PSU' }], { felder: [] })) === 'gleich,neu', 'Bestand nur einmal zugeordnet');
// große Änderung
t(A.grosseAenderung({ baugruppe: [{ status: 'neu' }], geraet: [{ status: 'fehlt' }], melder: [{ status: 'gleich' }, { status: 'abweichend' }] }) === false, 'nur Baugruppen/Geräte neu, Melder abweichend → keine große Änderung');
t(A.grosseAenderung({ melder: [{ status: 'neu' }] }) && A.grosseAenderung({ zentrale: [{ status: 'neu' }] }) && A.grosseAenderung({ steuer: [{ status: 'fehlt' }] }) && A.grosseAenderung({ teilnehmer: [{ status: 'neu' }] }), 'Melder/Zentrale/Steuergruppe/Teilnehmer neu oder weg → große Änderung');
// Zusammenführen mehrerer Dateien: Zentralen und Baugruppen nur einmal
{ const p1 = { fmt: 'A', rows: [[]], teilnehmer: [], zentralen: [{ nr: '1', marke: 'Hekatron', typ: '', sn: '5' }], baugruppen: [{ znr: '1', typ: 'B8-PSU', sn: '7', steckplatz: '10' }], geraete: [{ kat: 'fwp', unterart: 'FBF', znr: '1', typ: '' }] };
  const p2 = { fmt: 'B', rows: [[]], teilnehmer: [], zentralen: [{ nr: '1', marke: 'Hekatron', typ: 'Integral EvoxX MF', sn: '' }], baugruppen: [{ znr: '1', typ: 'B8-PSU', sn: '', steckplatz: '10' }, { znr: '1', typ: 'B8-BAF', sn: '', steckplatz: '9' }], geraete: [{ kat: 'fwp', unterart: 'FBF', znr: '1', typ: '' }] };
  const { P } = Z.importeZusammen([p1, p2]);
  t(JSON.stringify(P.zentralen) === JSON.stringify([{ nr: '1', marke: 'Hekatron', typ: 'Integral EvoxX MF', sn: '5' }]), 'Zentralen zusammengeführt', P.zentralen);
  t(JSON.stringify(P.baugruppen.map(b => [b.typ, b.sn])) === JSON.stringify([['B8-PSU', '7'], ['B8-BAF', '']]), 'Baugruppen einmal (Steckplatz erkennt)', P.baugruppen);
  t(P.geraete.length === 1, 'Geräte einmal', P.geraete); }
// ---------- Task 9: Geräte aus dem Import, Melderliste, Zähler
{ const zu = e => ({ treffer: /psu/i.test(e.typ || '') ? { marke: 'Hekatron', typ: 'B9-PSU', bez: 'Netzgerät', artnr: '20-1' } : /scu|mf/i.test(e.typ || '') ? { marke: 'Hekatron', typ: 'B8-SCU-2', bez: 'Integral EvoxX M', vds: 'G 1' } : null });
  const P = { zentralen: [{ nr: '1', marke: 'Hekatron', typ: 'Integral EvoxX MF', sn: '0' }, { nr: '2', marke: 'Hekatron', typ: 'Unbekannt', sw: '5.1' }], baugruppen: [{ znr: '2', marke: 'Hekatron', typ: 'B9-PSU', steckplatz: '0', sn: '77', prod: '2019-05-01' }, { znr: '1', typ: 'X9' }] };
  const G = A.geraeteAusImport(P, zu, '2');
  t(G.zentralen[0].typ === 'B8-SCU-2' && G.zentralen[0].vds === 'G 1' && !('sn' in G.zentralen[0]) && !('haupt' in G.zentralen[0]) && G.zentralen[0].znr === '1', 'Zentrale mit Katalogtyp, SN 0 entfällt', G.zentralen[0]);
  t(G.zentralen[1].typ === 'Unbekannt' && G.zentralen[1].haupt === true && G.zentralen[1].sw === '5.1' && G.zentralen[1].bez === 'Brandmelderzentrale', 'Zentrale ohne Katalog; Hauptzentrale gesetzt', G.zentralen[1]);
  t(G.baugruppen[0].unterart === 'Baugruppe' && G.baugruppen[0].artnr === '20-1' && G.baugruppen[0].prod === '2019-05-01' && G.baugruppen[0].steckplatz === '0' && G.baugruppen[1].bez === 'X9' && G.baugruppen[1].znr === '1', 'Baugruppen mit Art.-Nr. aus dem Katalog', G.baugruppen);
  t(A.geraeteAusImport(null, zu).zentralen.length === 0, 'ohne Import leer');
  const M = A.melderAusImport({ rows: [['MG'], [1, 3, 'O'], [2, 1, 'O'], ['x', 1]], einz: false });
  t(M.length === 4 && M[2].mg === 1 && M[2].nr === 3, 'Melder aus Gruppenzeilen (Anzahl)', M);
  t(A.melderAusImport({ rows: [['MG'], [1, 5], [1, 5], [1, 7]], einz: true }).length === 2, 'Melder je Zeile, doppelte einmal');
  const E = A.abgleichen('melder', [{ mg: 1, nr: 1 }, { mg: 9, nr: 1 }], M);
  const z = A.zaehlen(E);
  t(z.gleich === 1 && z.neu === 3 && z.fehlt === 1 && z.abweichend === 0, 'Zähler', z); }
{ const r = A.abgleichen('baugruppe', [{ id: 'a', znr: '1', typ: 'B9-PSU', sn: '9', sw: '', artnr: 'eigen' }], [{ znr: '1', typ: 'B9-PSU', sn: '9', sw: '2.0', artnr: 'datei' }], { felder: ['sw', 'artnr'] })[0], u = A.uebernehmen(r);
  t(A.ergaenzbar(r) && u.sw === '2.0' && u.artnr === 'eigen', 'leeres Feld gefüllt, eigenes bleibt', u); }
console.log(`importabgleich: ${ok} ok, ${nok} Fehler`);
if (nok) process.exit(1);
