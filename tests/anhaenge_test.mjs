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
t(A.gruppen(L).map(g => g.k + g.L.length).join() === 'plaene1,verzeichnisse1,dokumente2,fotos1', 'Gruppen, Unbekanntes unter Unterlagen, Fotos zuletzt', A.gruppen(L));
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
// ---- Alles unter „Anhänge“ (Entwurf 2026-12-31-anhaenge-buendeln-design.md)
// Vorgabe 31.12.2026: Blockschaltbilder und Übersichtspläne getrennt voneinander
const GR = A.gruppen([{ kat: 'Blockschaltbild' }, { kat: 'Übersichtsplan' }, { kat: 'Plan' }, { kat: 'Feuerwehrlaufkarten' }, { kat: 'Prüfbericht' }, { g: 'protokolle', kat: 'x' }]);
t(GR.map(g => g.name + g.L.length).join() === 'Pläne2,Übersichtspläne1,Blockschaltbilder1,Protokolle und Berichte2', 'Übersichtspläne und Blockschaltbilder sind eigene Gruppen', GR.map(g => g.name));
t(A.artVorschlag('Übersichtsplan Halle.pdf') === 'Übersichtsplan' && A.artVorschlag('Uebersichtsplan.pdf') === 'Übersichtsplan' && A.artVorschlag('Anlagenübersicht.pdf') === 'Übersichtsplan' && A.artVorschlag('Lageplan.pdf') === 'Plan', 'Vorschlag Übersichtsplan');
t(A.auswertbar('Übersichtsplan', 'a.pdf', BMA).ja && A.istPlan('Übersichtsplan') && A.istPlan('Plan') && !A.istPlan('Blockschaltbild'), 'Übersichtsplan lässt sich wie ein Plan auswerten');
t(A.dokGruppe('blockschaltbild') === 'schaltbilder' && A.dokGruppe('mgverz') === 'verzeichnisse' && A.dokGruppe('ibnprotokoll') === 'protokolle' && A.dokGruppe('frei') === 'dokumente', 'erstellte Dokumente nach Typ');
// Suche
const Z1 = { id: 'z1', name: 'Grundriss Halle.pdf', art: 'Plan / Grundriss', wo: 'Inbetriebnahme', notiz: 'mit Gerüst', von: 'Ada Admin', ort: 'Anlage 7', nummer: '2026-118', kat: 'Plan', zeit: '2026-12-20T10:00:00' }, Z2 = { id: 'z2', name: 'Übersicht.pdf', art: 'Übersichtsplan', kat: 'Übersichtsplan', wo: '', von: 'Tom Tech', zeit: '2026-12-30T10:00:00' };
const Z3 = { id: 'z3', name: 'Foto.jpg', art: 'Foto', kat: 'Foto', von: 'Tom Tech', zeit: '2026-12-01T10:00:00', wo: 'Inbetriebnahme', alt: true, bewertung: 1 }, ALLE = [Z1, Z2, Z3];
const nur = z => A.filtern(ALLE, z).map(x => x.id).join();
t(A.worte(' a ').length === 0 && A.worte('halle pdf').join() === 'halle,pdf', 'Suche ab 2 Zeichen, mehrere Wörter');
t(nur({ suche: 'halle PDF' }) === 'z1' && nur({ suche: 'ada gerüst' }) === 'z1' && nur({ suche: '118' }) === 'z1' && nur({ suche: 'halle xyz' }) === '', 'alle Wörter müssen passen, auch in Notiz, Nummer und Name');
t(nur({ suche: 'uebersicht' }) === 'z2' && nur({ suche: 'ÜBERSICHT' }) === 'z2' && nur({ suche: 'U\u0308bersicht' }) === 'z2', 'Umlaute: ü = ue, auch zerlegt');
// Filter
t(nur({}) === 'z1,z2' && nur({ alte: true }) === 'z1,z2,z3', 'ältere Fassungen nur auf Wunsch');
t(nur({ alte: true, wo: 'Inbetriebnahme' }) === 'z1,z3' && nur({ von: 'Tom Tech' }) === 'z2' && nur({ ab: '2026-12-21' }) === 'z2' && nur({ bis: '2026-12-20' }) === 'z1' && nur({ ort: 'Anlage 7' }) === 'z1', 'Schritt, wer, Zeitraum, Anlage');
t(A.filtern([{ id: 1, offen: true }, { id: 2 }], { offen: true }).length === 1 && A.filterZahl({ wo: 'x', ab: '2026-01-01', suche: 'nein', k: 'plaene', sort: 'name' }) === 2 && A.filterZahl({}) === 0, 'nur nicht Ausgewertetes; Anzahl gesetzter Filter');
// Sortierung
const S = k => A.sortieren(ALLE, k).map(x => x.id).join();
t(S('neu') === 'z2,z1,z3' && S('name') === 'z3,z1,z2' && S('art') === 'z3,z1,z2' && A.sortieren([Z1, { id: 'w', warte: true, zeit: 5 }], 'neu')[0].id === 'w', 'Sortierung; Wartendes zuerst');
// Hervorheben: erst schützen, dann markieren
t(A.hervorheben('Halle <b>.pdf', ['halle']) === '<mark>Halle</mark> &lt;b&gt;.pdf' && A.hervorheben('a&b', ['amp']) === 'a&amp;b' && A.hervorheben('Übersicht', ['uebersicht']) === '<mark>Übersicht</mark>' && A.hervorheben('x', []) === 'x', 'Treffer hervorgehoben', A.hervorheben('Halle <b>.pdf', ['halle']));
// Fassungen: an der Anlage gilt die bisherige, bis der Auftrag der neuen abgeschlossen ist
const alt = { id: 'a', meta: { gueltig: false, ersetztDurch: 'n' } };
t(A.gueltig({ id: 'x' }) && A.gueltig(alt, null) && A.gueltig(alt, { id: 'n', hier: false }) && !A.gueltig(alt, { id: 'n', hier: true }) && !A.gueltig({ id: 'y', meta: { gueltig: false } }), 'neue Fassung zählt erst, wenn sie hier zu sehen ist');
// Doppelte Dateien
t(A.doppelt([{ name: 'A.pdf', groesse: 5 }], { name: 'a.PDF', size: 5 }) && !A.doppelt([{ name: 'A.pdf', groesse: 5 }], { name: 'A.pdf', size: 6 }), 'gleicher Name und gleiche Größe');
// Ziel ohne Auftrag führt an die Anlage zurück
t(A.ziel('plan:pl1', '', 'a1').hash === '#/plan/pl1?zurueck=' + encodeURIComponent('#/anlage/a1/anhaenge'), 'Ziel an der Anlage');
t(A.kachelText({ name: 'x.docx' }) === 'DOCX' && A.kachelText({ quelle: 'plan', name: 'Halle 2.OG' }) === 'PLAN' && A.kachelText({ quelle: 'dokument', g: 'schaltbilder' }) === 'BSB' && A.kachelText({ quelle: 'dokument' }) === 'DOK' && A.kachelText({ name: 'ohne' }) === '–', 'Dateityp der Zeile');
console.log(`Anhänge: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
