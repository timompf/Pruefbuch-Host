// Dokumentstände 1.9.0 (Spec B9): Revisionen R01 …, Reihen, doppelte Stände, Quellen je Dokument. Aufruf: node tests/dokstand_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const D = await import(pathToFileURL(BASIS + '/web/js/dokstand.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
t(D.revText(0) === '' && D.revText(undefined) === '' && D.revText(1) === 'R01' && D.revText(12) === 'R12', 'Revision: Erstausgabe ohne Nummer, dann R01 …');
const d0 = { id: 'd0', art: 'mgverz', titel: 'Meldegruppenverzeichnis', anlage: 'a1', pruefung: 'p1', kopf: { objekt: 'Halle' }, bloecke: [{ art: 'text', text: 'alt' }], fertig: '2026-12-01', gesperrt: true, pdf: 'f1', name: 'x', unterschriften: { Errichter: { s: 1 } } };
const n1 = D.neuerStand(d0, { notiz: 'MG 4 ergänzt', von: 'Anna', datum: '2026-12-10' });
t(n1.rev === 1 && n1.reihe === 'd0' && n1.vorgaenger === 'd0' && n1.fertig === '' && n1.gesperrt === false && n1.pdf === '' && JSON.stringify(n1.unterschriften) === '{}', 'neuer Stand: Entwurf, R01, Reihe = Erstausgabe', n1);
t(n1.bloecke[0].text === 'alt' && n1.art === 'mgverz' && n1.anlage === 'a1' && n1.titel === 'Meldegruppenverzeichnis', 'Inhalt übernommen');
t(n1.revisionen.length === 1 && n1.revisionen[0].rev === 1 && n1.revisionen[0].notiz === 'MG 4 ergänzt' && n1.revisionen[0].von === 'Anna', 'Änderungsnotiz als Revisionseintrag', n1.revisionen);
const n2 = D.neuerStand({ ...n1, id: 'd1', fertig: '2026-12-11' }, { neuErzeugt: { bloecke: [{ art: 'text', text: 'neu' }], kopf: { objekt: 'Halle 2' } }, notiz: '', von: 'Tom', datum: '2026-12-12' });
t(n2.rev === 2 && n2.reihe === 'd0' && n2.vorgaenger === 'd1' && n2.bloecke[0].text === 'neu' && n2.kopf.objekt === 'Halle 2' && n2.revisionen.length === 2, 'aus den Daten neu erzeugt, Reihe bleibt', n2);
t(d0.fertig === '2026-12-01' && d0.bloecke[0].text === 'alt', 'alter Stand unverändert');
const L = D.standListe([d0, { ...n1, id: 'd1', zeit: '1' }, { ...n2, id: 'd2', zeit: '2' }, { ...n2, id: 'd3', zeit: '3' }, { id: 'x1', titel: 'Frei' }]);
const r = L.find(x => x.reihe === 'd0');
t(L.length === 2 && ['d2', 'd3'].includes(r.neuester.id) && r.doppelt === true && r.frueher.map(x => x.id).join() === (r.neuester.id === 'd3' ? 'd2' : 'd3') + ',d1,d0', 'Reihe: neuester Stand, frühere (auch der doppelte), doppelt', r.frueher.map(x => x.id));
t(D.standListe([d0, { ...n1, id: 'd1' }]).find(x => x.reihe === 'd0').doppelt === false, 'nicht doppelt');
t(D.dateiname('2026-12-10', 'Halle/Süd', 'Meldegruppenverzeichnis', 0) === '2026-12-10-Halle-Sued-Meldegruppenverzeichnis', 'Dateiname Erstausgabe ohne Zusatz', D.dateiname('2026-12-10', 'Halle/Süd', 'Meldegruppenverzeichnis', 0));
t(D.dateiname('2026-12-10', 'Halle', 'Meldegruppenverzeichnis', 1).endsWith('-R01'), 'Dateiname mit -R01');
// Quellen je Dokument (Knopf ausgegraut mit Grund)
const q = (art, i) => D.quellen(art, i);
t(q('mgverz', { gruppen: 2 }).ok && !q('mgverz', { gruppen: 0 }).ok && /Meldergruppen/.test(q('mgverz', {}).grund), 'Meldegruppenverzeichnis braucht Meldergruppen');
t(!q('uebergabe', {}).ok && /Übergabe|Unterweisung/.test(q('uebergabe', {}).grund) && q('uebergabe', { uebergabe: true }).ok, 'Übergabebericht braucht Phase Übergabe oder Unterweisung');
t(!q('unterweisung', {}).ok && q('unterweisung', { unterweisung: true }).ok && /Unterweisung/.test(q('unterweisung', {}).grund), 'Unterweisungsprotokoll braucht Phase Unterweisung');
t(!q('schallmessung', { messpunkte: 0 }).ok && !q('steuermatrix', {}).ok && !q('maengelbericht', { maengel: 0 }).ok && q('maengelbericht', { maengel: 1 }).ok && q('ibnprotokoll', { ibn: true }).ok, 'übrige Quellen');
{ const A = { id: 'd1', rev: 0 }, B = { id: 'd2', rev: 1, reihe: 'd1' }, C = { id: 'd3', rev: 2, reihe: 'd1' }, X = { id: 'x1', rev: 0 }, C2 = { id: 'd4', rev: 2, reihe: 'd1' };
  t(!D.istNeuester(A, [A, B, C, X]) && !D.istNeuester(B, [A, B, C, X]) && D.istNeuester(C, [A, B, C, X]) && D.istNeuester(X, [A, B, C, X]), '„Neuer Stand“ nur am neuesten Stand der Reihe (Nacharbeit 1.9.0)');
  t(D.istNeuester(C, [A, C, C2]) && D.istNeuester(C2, [A, C, C2]), 'zwei gleich neue Stände (offline): beide gelten als neuester'); }
t(D.neuerStand({ id: 'd1', vonHand: true, bloecke: [] }).vonHand === true && D.neuerStand({ id: 'd1', vonHand: true, bloecke: [] }, { neuErzeugt: { bloecke: [] } }).vonHand === undefined, 'neuer Stand mit übernommenem Inhalt bleibt „von Hand“ (Review Important 6)');
{ const n = D.neuerStand({ id: 'd1', art: 'blockschaltbild', bild: { knoten: [{ id: 'BMZ' }], kanten: [], ringe: [] }, bloecke: [] }), q = { id: 'd1', bild: { knoten: [{ id: 'BMZ' }] } }; const m = D.neuerStand(q); m.bild.knoten[0].id = 'x';
  t(n.bild?.knoten[0].id === 'BMZ' && q.bild.knoten[0].id === 'BMZ' && !('bild' in D.neuerStand({ id: 'd2' })), 'neuer Stand eines Blockschaltbilds behält das bearbeitbare Bild (Kopie)'); }
{ const q = { id: 'd1', art: 'blockschaltbild', bild: { knoten: [{ id: 'FSD', pos: { blatt: 0, x: 300, y: 450 } }], kanten: [], ringe: [] }, bloecke: [] }, n = D.neuerStand(q);   // P5.2: feste Positionen gehen in den neuen Stand
  t(JSON.stringify(n.bild.knoten[0].pos) === '{"blatt":0,"x":300,"y":450}' && n.bild.knoten[0] !== q.bild.knoten[0], 'neuer Stand kopiert knoten[].pos'); }
{ const q = { id: 'd2', art: 'blockschaltbild', bild: { knoten: [{ id: 'FSD' }, { id: 'UE', pos: { blatt: 0, x: 1, y: 1 } }], kanten: [], ringe: [] }, bloecke: [], bpos_FSD: { blatt: 0, x: 300, y: 450 }, bpos_UE: null }, n = D.neuerStand(q);   // K2.2
  t(JSON.stringify(n.bpos_FSD) === '{"blatt":0,"x":300,"y":450}' && n.bpos_UE === null && n.bpos_FSD !== q.bpos_FSD, 'K2.2: neuer Stand kopiert die Positionsfelder bpos_*', n); }
// Lastenheft 16.12.2026 (2.6, 1): zwei Geräte legen offline je ein IBN-Protokoll zur selben IBN an → das spätere wird R02 derselben Reihe
{ const A = { id: 'dA', art: 'ibnprotokoll', pruefung: 'p1', rev: 1, zeit: '2026-12-17 10:00:00', siegel: { h: 'a' }, us_errichter: { h: 'x' } };
  const B = { id: 'dB', art: 'ibnprotokoll', pruefung: 'p1', rev: 1, zeit: '2026-12-17 11:00:00' };
  const z = D.zweiteFassung(A, B);
  t(z && z.haupt.id === 'dB' && z.frueher.id === 'dA' && z.felder.rev === 2 && z.felder.reihe === 'dA' && z.felder.vorgaenger === 'dA', 'das spätere wird R02 der Reihe des früheren', z);
  t(z.frueher.us_errichter.h === 'x' && !('us_errichter' in z.felder), 'das frühere behält seine Unterschriften, das spätere übernimmt keine');
  t(JSON.stringify(D.zweiteFassung(B, A)) === JSON.stringify(z), 'Reihenfolge der Argumente egal');
  t(D.zweiteFassung(A, { ...B, pruefung: 'p2' }) === null && D.zweiteFassung(A, { ...B, art: 'mgverz' }) === null && D.zweiteFassung(A, { ...B, reihe: 'dA', rev: 2 }) === null, 'nur gleiche Art und IBN, nur unabhängig angelegte');
  t(D.zweiteFassung(A, A) === null, 'dasselbe Dokument: nichts'); }
// 20.12.2026: zwei Fassungen in derselben Sekunde (zeit hat nur Sekunden) – die Reihenfolge darf nicht vom Zufall abhängen (wackeliger Test browser_abschluss)
{ const A = { id: 'dZ', art: 'pruefprotokoll', pruefung: 'p1', zeit: '2026-12-17 10:00:00', angelegt: 1000 };
  const B = { id: 'dA', art: 'pruefprotokoll', pruefung: 'p1', zeit: '2026-12-17 10:00:00', angelegt: 1500 };
  const z = D.zweiteFassung(A, B), y = D.zweiteFassung(B, A);
  t(z && z.frueher.id === 'dZ' && y && y.frueher.id === 'dZ', 'gleiche Sekunde: das früher angelegte (angelegt in ms) bleibt R01, egal in welcher Reihenfolge', [z, y]);
  const C = { ...A, angelegt: undefined }, E = { ...B, angelegt: undefined };
  t(D.zweiteFassung(C, E).frueher.id === D.zweiteFassung(E, C).frueher.id, 'ohne angelegt: trotzdem auf jedem Gerät dieselbe Entscheidung (Kennung)');
  t([B, A].sort(D.nachZeit).map(d => d.id).join() === 'dZ,dA' && [A, B].sort(D.nachZeit).map(d => d.id).join() === 'dZ,dA', 'nachZeit: zeit, dann angelegt, dann Kennung'); }
console.log(`Dokumentstände: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
