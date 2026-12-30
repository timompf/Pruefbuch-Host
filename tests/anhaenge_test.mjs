// Anhänge im Auftrag (Entwurf 2026-12-30-anhaenge-auftrag-design.md) – reine Regeln
import { readFileSync } from 'node:fs';
import * as A from '../web/js/anhaenge.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const PY = readFileSync(new URL('../server.py', import.meta.url), 'utf8');
const menge = (name, auf, zu) => PY.split(`${name} = ${auf}`)[1].split(zu)[0].match(/"[^"]+"/g).map(x => x.slice(1, -1)).sort();
t(menge('ENDUNGEN', '{', '}').join() === [...A.ENDUNGEN].sort().join(), 'Dateitypen wie am Server');
t(A.ARTEN.every(a => menge('KATEGORIEN', '[', ']').includes(a.k)), 'jede Art kennt der Server', A.ARTEN.map(a => a.k).filter(k => !menge('KATEGORIEN', '[', ']').includes(k)));
// Vorschlag der Art aus Name und Typ; Unklares bleibt offen
const V = [['IMG_2043.jpg', 'image/jpeg', 'Foto'], ['Grundriss EG.pdf', '', 'Plan'], ['Grundriss_EG.jpg', 'image/jpeg', 'Plan'], ['Meldegruppen Halle.xlsx', '', 'Meldegruppenverzeichnis'], ['MGV.docx', '', 'Meldegruppenverzeichnis'],
  ['Lautsprecherlinien.docx', '', 'Lautsprecherverzeichnis'], ['Blockschaltbild.pdf', '', 'Blockschaltbild'], ['ringe.json', '', 'Blockschaltbild'], ['Anlage.mdb', '', 'Zentralendatei'], ['Laufkarten.pdf', '', 'Feuerwehrlaufkarten'],
  ['Lieferschein 4488.pdf', '', 'Lieferschein'], ['Prüfbericht SV.pdf', '', 'Prüfbericht'], ['Steuermatrix.xlsx', '', 'Steuermatrix'], ['scan0001.pdf', '', ''], ['Notizen.txt', '', ''], ['Bauplanung Vertrag.pdf', '', 'Vertrag'], ['Datenblatt Melder.pdf', '', 'Datenblatt']];
for (const [n, m, k] of V) t(A.artVorschlag(n, m) === k, `Vorschlag ${n}`, A.artVorschlag(n, m));
// Auswertbar?
const BMA = { melder: true, linien: false }, SAA = { melder: false, linien: true };
t(A.auswertbar('Plan', 'EG.pdf', BMA).ja && A.auswertbar('Plan', 'EG.dwg', BMA).grund.includes('PDF, JPG oder PNG'), 'Plan: PDF und Bild ja, DWG mit Grund', A.auswertbar('Plan', 'EG.dwg', BMA));
t(A.auswertbar('Foto', 'a.jpg', BMA) === null && A.auswertbar('Lieferschein', 'a.pdf', BMA) === null && A.auswertbar('', 'a.pdf', BMA) === null, 'Foto, Lieferschein, ohne Art: nichts auszuwerten');
t(!A.auswertbar('Blockschaltbild', 'a.pdf', BMA).ja && A.auswertbar('Blockschaltbild', 'a.json', BMA).ja, 'Blockschaltbild nur aus BuildWatch');
t(A.auswertbar('Meldegruppenverzeichnis', 'a.xlsx', BMA).ja && !A.auswertbar('Meldegruppenverzeichnis', 'a.xlsx', SAA).ja && !A.auswertbar('Meldegruppenverzeichnis', 'a.jpg', BMA).ja, 'Meldegruppen nur mit Meldern und lesbarer Datei');
t(A.auswertbar('Lautsprecherverzeichnis', 'a.docx', SAA).ja && A.auswertbar('Lautsprecherverzeichnis', 'a.docx', BMA).grund.includes('Lautsprecherlinien'), 'Lautsprecher nur an der Sprachalarmanlage');
t(A.auswertbar('Meldegruppenverzeichnis', 'a.xlsx', { ...BMA, ganzerAuftrag: true }).grund.includes('Anlage') && A.auswertbar('Plan', 'a.pdf', { ...BMA, ganzerAuftrag: true }).ja, 'ganzer Auftrag: Verzeichnis braucht eine Anlage, Plan nicht');
// Bezug
t(A.bezugVon('au1', '') === 'auftrag:au1' && A.bezugVon('au1', 'p1') === 'vorgang:p1' && A.schrittVon('vorgang:p1') === 'p1' && A.schrittVon('auftrag:au1') === '', 'Bezug');
t(A.umhaengbar('vorgang:p1') && A.umhaengbar('auftrag:a') && !A.umhaengbar('mangel:m') && !A.umhaengbar('plan:p'), 'Fotos an Mängeln bleiben dort');
t(A.annehmbar('a.PDF') && !A.annehmbar('a.heic') && !A.annehmbar('ohne') && !A.annehmbar('a.exe'), 'Dateityp');
// Gruppen, Stand
const L = [{ id: 1, kat: 'Foto', name: 'a.jpg' }, { id: 2, kat: 'Plan', name: 'p.pdf' }, { id: 3, kat: 'Meldegruppenverzeichnis', name: 'm.xlsx', meta: { ausgewertet: '2026-12-30' } }, { id: 4, kat: 'Lieferschein', name: 'l.pdf' }, { id: 5, kat: 'Unbekannt', name: 'x.pdf' }];
t(A.gruppen(L).map(g => g.k + g.L.length).join() === 'fotos1,plaene1,verzeichnisse1,dokumente2', 'Gruppen, Unbekanntes unter Dokumente', A.gruppen(L));
t(A.gruppen([L[0]]).length === 1, 'nur Gruppen, die vorkommen');
t(A.stand(L[1], BMA) === 'offen' && A.stand(L[2], BMA) === 'fertig' && A.stand(L[0], BMA) === '' && A.stand({ kat: 'Plan', name: 'p.dwg' }, BMA) === '', 'Stand');
// Vorgang, in dessen Entwurf übernommen wird
const P = [{ id: 'e1', quelle: 'einsatz', art: 'errichtung', anlage: 'a1' }, { id: 'i0', quelle: 'pruefung', art: 'ibn', anlage: 'a1', status: 'abgeschlossen' }, { id: 'w1', quelle: 'pruefung', art: 'wartung', anlage: 'a1' }, { id: 'i1', quelle: 'pruefung', art: 'ibn', anlage: 'a1' }, { id: 'i2', quelle: 'pruefung', art: 'aenderung', anlage: 'a1' }, { id: 'i3', quelle: 'pruefung', art: 'ibn', anlage: 'a2', status: 'abgebrochen' }];
t(A.entwurfVorgang(P, 'a1', 'i2') === 'i2' && A.entwurfVorgang(P, 'a1', 'e1') === 'i1' && A.entwurfVorgang(P, 'a1', 'i0') === 'i1' && A.entwurfVorgang(P, 'a2', '') === '', 'Entwurf: eigener Schritt, sonst laufende Inbetriebnahme der Anlage; abgeschlossen zählt nicht');
// Ziel nach dem Auswerten
t(A.ziel('plan:pl1', 'au1').hash === '#/plan/pl1?zurueck=' + encodeURIComponent('#/auftrag/au1/anhaenge') && A.ziel('import:anlage:a1', 'au1').hash === '#/anlage/a1/technik/import' && A.ziel('mg:pruefung:p1', 'au1').hash === '#/auftrag/au1/phase-p1/anlage' && A.ziel('mg:pruefung:p1', 'au1').reiter === 'mg', 'Ziel');
t(A.ziel('', 'x') === null && A.ziel('boese:"><script>', 'x') === null && A.ziel('plan:"><b>', 'x') === null, 'unbekanntes Ziel: keins');
// Reihenfolge: Dateien der Zentrale derselben Anlage in einem Zug, am Schluss
const R = A.laufPlan([{ id: 'z1', kat: 'Zentralendatei', anlage: 'a1' }, { id: 'p', kat: 'Plan', anlage: 'a1' }, { id: 'z2', kat: 'Zentralendatei', anlage: 'a1' }, { id: 'z3', kat: 'Zentralendatei', anlage: 'a2' }]);
t(R.map(x => x.map(f => f.id).join('+')).join() === 'p,z1+z2,z3', 'Zentralendateien zusammen', R);
console.log(`Anhänge: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
