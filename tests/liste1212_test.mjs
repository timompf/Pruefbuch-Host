// Liste vom 12.12.2026 – reine Prüfungen (Katalog, Bereiche als Baum, Feldart „auswahl“, Blockschaltbild-Teile, Symbolgruppen)
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
let n = 0; const ok = (b, t) => { assert.ok(b, t); n++; };
const K = JSON.parse(readFileSync(new URL('../web/katalog.json', import.meta.url)));

// A – Prüfpunkte der Inbetriebnahme BMA
const P = K.ibn.BMA.abschnitte.flatMap(s => s.p.map(x => x[1]));
ok(!P.some(t => /Isolationswiderstand/.test(t)), 'kein Prüfpunkt Isolationswiderstand');
ok(!P.some(t => /Rückmeldungen der angesteuerten Anlagen/.test(t)), 'kein Prüfpunkt „Rückmeldungen der angesteuerten Anlagen an der BMZ“');
ok(K.ibn.BMA.abschnitte.find(s => s.id === 'kabel').p.length === 12 && K.ibn.BMA.abschnitte.find(s => s.id === 'steuerung').p.length === 4, 'übrige Punkte bleiben');

// B – Bereiche als Baum
const BE = await import('../web/js/bereiche.js');
const BL = [{ id: 'a', name: 'Gebäude A' }, { id: 'c', name: 'Flur West', eltern: 'b' }, { id: 'b', name: 'Erdgeschoss', eltern: 'a' }, { id: 'd', name: 'Gebäude B' }, { id: 'e', name: 'verwaist', eltern: 'gibtsnicht' }];
ok(BE.baumListe(BL).map(b => `${b.tiefe}${b.id}`).join(' ') === '0a 1b 2c 0d 0e', 'Baumreihenfolge mit Tiefe; verwaiste Bereiche stehen oben');
ok(BE.baumListe([{ id: 'x', name: 'X', eltern: 'y' }, { id: 'y', name: 'Y', eltern: 'x' }]).length === 2, 'ein Kreis geht nicht verloren');
ok([...BE.nachfahren(BL, 'a')].sort().join('') === 'bc', 'Unterbereiche beliebig tief');
ok(BE.moeglicheEltern(BL, 'b').map(b => b.id).join('') === 'ade' && BE.moeglicheEltern(BL, '').length === 5, 'nicht unter sich selbst oder die eigenen Unterbereiche');
ok(JSON.stringify(BE.ohne(BL, 'b').find(b => b.id === 'c')) === JSON.stringify({ id: 'c', name: 'Flur West', eltern: 'a' }) && BE.ohne(BL, 'b').length === 4, 'Löschen: Unterbereiche rücken auf');
ok(BE.pfad(BL, 'c') === 'Gebäude A › Erdgeschoss › Flur West', 'Pfad eines Bereichs');
const GW = BE.geraeteWahl({ netz: [{ id: 'n1', ort: 'BMZ' }], steuer: [{ id: 's1', gruppe: 'Aufzug', art: 'Aufzug' }], geraeteliste: [{ id: 'g1', anz: '2', bez: 'Koppler' }], listen: [['sig', 'Signalgeber', [{ id: 'r1', ort: 'Halle' }], 'ort']] });
ok(GW.map(x => x[0]).join(' ') === 'netz:n1 steuer:s1 ssig:r1 gl:g1' && GW[1][1] === 'Aufzug – Aufzug' && GW[3][1] === '2 × Koppler', 'Geräte zur Zuordnung aus Netzteilen, Steuergruppen, Listen und Komponenten');
ok(BE.geraeteNamen(GW, ['steuer:s1', 'weg:1', 'netz:n1']).join('|') === 'Aufzug – Aufzug|BMZ', 'Namen der zugeordneten Geräte, Entfallenes übergangen');

// C – Pläne: Symbole in Gruppen, Zusatz ohne Doppelboden
const PL = await import('../web/js/plaene.js');
const SG = PL.symbolGruppen([['ORM', 'Optischer Rauchmelder'], ['DKM', 'Handfeuermelder']]);
ok(SG[0].name === 'Meldertypen' && SG[0].werte.map(x => x[0]).join() === 'ORM,DKM' && SG.slice(1).map(g => g.name).join('|') === Object.values(PL.BHE_GRUPPEN).join('|'), 'Symbolgruppen: Meldertypen, dann die BHE-Gruppen');
ok(SG.slice(1).every(g => g.werte.length && g.werte.every(x => x[0] !== 'ORM' && x[0] !== 'DKM')) && SG.flatMap(g => g.werte).length === 2 + PL.BHE.filter(x => !['ORM', 'DKM'].includes(x[0])).length, 'jedes Symbol steht in genau einer Gruppe');
ok(!PL.ZUSATZ.some(z => /Doppelboden/.test(z[1])) && PL.zusatzName('db') === 'Doppelboden' && PL.zusatzName('zd') === 'ZD Zwischendecke', 'Zusatz „Doppelboden“ nicht mehr wählbar, an alten Markern weiter lesbar');
ok(PL.messNr([{ nr: '1' }, { nr: 4 }, { nr: 'x' }]) === '5' && PL.messNr([]) === '1', 'nächste freie Messpunkt-Nummer');
ok(PL.messText({ mart: 'schall', ruhe: '42', alarm: '78' }) === 'Ruhe 42 · Alarm 78 dB(A)' && PL.messText({ mart: 'stipa', sti: '0,52' }) === 'STI 0,52' && PL.messText({ mart: 'schall' }) === '', 'Messwerte als Text am Marker');

console.log(`liste1212_test: ${n} Prüfungen bestanden`);
