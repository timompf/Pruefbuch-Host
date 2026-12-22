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
// Rückmeldung 13.12.2026: Brandmelder sind auch Meldertypen – eine Gruppe, ohne doppelte Symbole; Ordnung und Ausblenden in den Einstellungen
const MT = [['ORM', 'Optischer Rauchmelder'], ['DKM', 'Handfeuermelder'], ['FSE', 'Freischaltelement']];
const SG = PL.symbolGruppen(MT), alleK = SG.flatMap(g => g.werte.map(x => x[0]));
ok(SG.map(g => g.name).join('|') === Object.values(PL.BHE_GRUPPEN).join('|') && SG[0].name === 'Brandmelder' && SG[0].werte.slice(0, 2).map(x => x[0]).join() === 'ORM,DKM', 'Meldertypen stehen in der Gruppe „Brandmelder“ (keine eigene Gruppe), zuerst');
ok(!alleK.includes('RMO') && !alleK.includes('NAM') && alleK.includes('WMM') && new Set(alleK).size === alleK.length, 'gleiche Symbole nur einmal: RMO (= ORM) und NAM (= DKM) sind in der Vorgabe ausgeblendet', alleK.slice(0, 8));
ok(SG.find(g => g.name === PL.BHE_GRUPPEN.fw).werte.some(x => x[0] === 'FSE') && !SG[0].werte.some(x => x[0] === 'FSE'), 'ein Meldertyp, der kein Brandmelder ist (FSE), steht in seiner BHE-Gruppe');
const SO = PL.symbolOrdnung(MT), flach = SO.flatMap(g => g.werte);
ok(flach.find(x => x[0] === 'RMO')[2] === true && flach.find(x => x[0] === 'ORM')[2] === false && flach.length === PL.BHE.length + MT.filter(m => !PL.BHE.some(b => b[0] === m[0])).length, 'Ordnung für die Einstellungen: alle Symbole, ausgeblendete markiert');
const EI = { gruppen: [{ name: 'Meine Auswahl', kuerzel: ['SO', 'ORM', 'gibtsnicht', 'RMO'] }, { name: 'Brandmelder', kuerzel: ['WMM', 'DKM'] }], aus: ['WMM'] };
const SE = PL.symbolGruppen(MT, EI);
ok(SE[0].name === 'Meine Auswahl' && SE[0].werte.map(x => x[0]).join() === 'SO,ORM,RMO' && SE[1].name === 'Brandmelder' && SE[1].werte[0][0] === 'DKM' && !SE.flatMap(g => g.werte).some(x => x[0] === 'WMM'), 'eigene Ordnung: Gruppen, Reihenfolge und ausgeblendete Symbole aus den Einstellungen', SE.slice(0, 2));
const nachher = SE.flatMap(g => g.werte.map(x => x[0]));
ok(nachher.includes('WMD') && new Set(nachher).size === nachher.length && SE.find(g => g.name === PL.BHE_GRUPPEN.signal).werte.every(x => x[0] !== 'SO'), 'Symbole, die in der gespeicherten Ordnung fehlen (neu im Programm), erscheinen in ihrer Vorgabe-Gruppe; nichts doppelt');
const zurueck = PL.symbolEinstellung(PL.symbolOrdnung(MT, EI));
ok(JSON.stringify(PL.symbolGruppen(MT, zurueck)) === JSON.stringify(SE), 'Ordnung → Einstellung → Ordnung bleibt gleich');
ok(!PL.ZUSATZ.some(z => /Doppelboden/.test(z[1])) && PL.zusatzName('db') === 'ZB Zwischenboden' && PL.zusatzName('zd') === 'ZD Zwischendecke', 'Zusatz „Doppelboden“ nicht mehr wählbar, an alten Markern weiter lesbar');
ok(PL.messNr([{ nr: '1' }, { nr: 4 }, { nr: 'x' }]) === '5' && PL.messNr([]) === '1', 'nächste freie Messpunkt-Nummer');
ok(PL.messText({ mart: 'schall', ruhe: '42', alarm: '78' }) === 'Ruhe 42 · Alarm 78 dB(A)' && PL.messText({ mart: 'stipa', sti: '0,52' }) === 'STI 0,52' && PL.messText({ mart: 'schall' }) === '', 'Messwerte als Text am Marker');

// D – Blockschaltbild: zwei Dokumente, Ringdaten neu einlesen, Reihenfolge im Ring
const BS = await import('../web/js/blockschaltbild.js');
const TN = (pos, x = {}) => ({ zentrale: '1', ring: '1', pos, adresse: String(pos), rolle: 'melder', typ: 'ORM', mg: 1, nr: pos, topologieSicher: true, ...x });
const TL = [TN(1), TN(2), TN(3), TN(1, { ring: '2', mg: 2 })];
const voll = BS.bildAusAnlage({ hersteller: 'Hekatron', modell: 'Integral' }, TL, {});
const nA = BS.blaetter(voll).length, bz = BS.bildTeil(voll, 'allgemein'), br = BS.bildTeil(voll, 'ringe');
ok(bz.titel === 'Blockschaltbild Zentrale/Peripherie' && br.titel === 'Blockschaltbild Ringe' && BS.blaetter(bz).length + BS.blaetter(br).length === nA && BS.blaetter(bz).length >= 1 && BS.blaetter(br).length >= 1, 'zwei Dokumente: Zentrale/Peripherie und Ringe teilen sich die Blätter');
ok(BS.blaetter(bz).every(b => !/Ring \d/.test(b.titel)) && BS.blaetter(br).every(b => /Ring/.test(b.titel)) && BS.blaetter(voll).length === nA, 'Zentrale/Peripherie ohne Ringblätter, Ringe ohne Blatt „Allgemein“; alte Bilder zeigen weiter beides');
ok(!BS.blaetter(br)[0].svg.includes('FSD') && BS.blaetter(br)[0].svg.includes(`>1 / ${BS.blaetter(br).length}<`), 'Ringblätter zählen in ihrem Dokument ab 1');
// von Hand: Symbol, Ein-/Ausgang, Abschnitt, Ring umbenannt – dann neue Ringdaten (ein Melder mehr, einer weg, neue Reihenfolge)
const t2 = br.knoten.find(k => k.ring === '1|1' && k.nr === 2);
let hand = BS.portsSetzen(BS.knotenSetzen(BS.symbolTauschen(br, t2.id, 'DKM'), t2.id, { abschnitt: '1. OG' }), t2.id, [{ art: 'aus', text: 'Sirene' }]);
hand = BS.ringSetzen(BS.ringKabelSetzen(hand, '1|1', { kabel: 'JE-H(St)H E30', farbe: 'rot' }), '1|1', { nr: '7' });
const neu = BS.ringeNeuEinlesen(hand, [TN(1, { pos: 2 }), TN(2, { pos: 1 }), TN(4, { pos: 3 }), TN(1, { ring: '2', mg: 2 })]);
const r1 = neu.bild.ringe.find(r => r.id === '1|1'), K1 = r1.teilnehmer.map(id => neu.bild.knoten.find(k => k.id === id));
ok(K1.map(k => k.nr).join() === '2,1,4' && neu.neu === 1 && neu.weg === 1, 'neu eingelesen: Reihenfolge, neue und entfallene Teilnehmer', [K1.map(k => k.nr), neu.neu, neu.weg]);
ok(K1[0].symbol === 'DKM' && K1[0].abschnitt === '1. OG' && K1[0].ports?.[0]?.text === 'Sirene' && r1.nr === '7', 'von Hand Geändertes bleibt (Symbol, Abschnitt, Ein-/Ausgänge, Ringnummer)', K1[0]);
const RK = neu.bild.kanten.filter(k => k.ring === '1|1');
ok(RK.length === 4 && RK.every(k => k.kabel === 'JE-H(St)H E30' && k.farbe === 'rot') && RK[0].von === r1.zentrale && RK.at(-1).nach === r1.zentrale && RK.at(-1).rueck, 'Ringleitung geschlossen, Kabelangaben des Rings bleiben', RK.map(k => [k.von, k.nach]));
ok(new Set(neu.bild.knoten.map(k => k.id)).size === neu.bild.knoten.length && neu.bild.teil === 'ringe' && neu.bild.knoten.filter(k => !k.ring).length === br.knoten.filter(k => !k.ring).length, 'Kennungen eindeutig; alles außerhalb der Ringe unverändert');
const ver = BS.ringSchieben(br, t2.id, 1), o2 = ver.ringe.find(r => r.id === '1|1').teilnehmer.map(id => ver.knoten.find(k => k.id === id).nr);
ok(o2.join() === '1,3,2' && ver.kanten.filter(k => k.ring === '1|1').length === 4 && BS.ringSchieben(ver, t2.id, 1).ringe.find(r => r.id === '1|1').teilnehmer.length === 3, 'Teilnehmer im Ring um eine Stelle verschieben (am Ende bleibt er stehen)', o2);
const nw = BS.netzwerkBild([{ id: 'z1', name: 'Hekatron Integral' }, { id: 'z2', name: 'Zentrale 2' }], [{ von: 'z1', nach: 'z2' }]), bt = BS.bedienteileBild({});
ok(nw.knoten.filter(k => k.rolle === 'zentrale').length === 2 && nw.kanten.some(k => k.art === 'netz') && BS.blaetter(nw).length === 1 && bt.knoten.some(k => k.typ === 'FAT') && BS.blaetter(bt).length === 1, 'Netzwerk und Bedienteile beginnen mit einem fertigen Bild (ohne Textdialog)');
// D – Protokoll: gleiche Meldegruppen zusammenfassen
const ZF = await import('../web/js/zusammenfassung.js');
ok(ZF.bereichText([1, 2, 3, 5, 9, 10]) === '1–3, 5, 9–10' && ZF.bereichText([]) === '', 'Nummern als Bereiche');
const GR = ZF.gleicheZusammen([{ key: 'g1', nr: 1, sig: 'OK' }, { key: 'g2', nr: 2, sig: 'OK' }, { key: 'g3', nr: 3, sig: 'Nicht OK|defekt', einzeln: true }, { key: 'g4', nr: 4, sig: 'OK' }, { key: 'g5', nr: 5, sig: '' }]);
ok(GR.length === 3 && GR[0].nummern.join() === '1,2,4' && GR[1].nummern.join() === '3' && GR[1].einzeln && GR[2].nummern.join() === '5', 'Gruppen mit gleichem Ergebnis in einer Zeile, Abweichungen einzeln', GR);

// D – Schallmessprotokoll mit Prüfpunkten
const DK = await import('../web/js/dokument.js');
const sd = DK.dokumentAusDaten('schallmessung', { id: 'a1', anr: '4711' }, null, { id: 'p1' }, { messpunkte: [{ nr: 1, art: 'schall', ort: 'Büro', ruhe: '40', alarm: '78' }], schallpunkte: [['Schallmessung durchgeführt, Schallmessprotokoll erstellt', 'OK', ''], ['Alarm-Schallpegel > 65 dB', 'Nicht OK', 'Lager zu leise']] });
const tb = sd.bloecke.filter(x => x.art === 'tabelle');
ok(tb[0].titel === 'Prüfpunkte' && tb[0].zeilen.length === 2 && tb[0].zeilen[1].join('|') === 'Alarm-Schallpegel > 65 dB|Nicht OK|Lager zu leise' && tb[1].titel === 'Schallpegel', 'Schallmessprotokoll: Prüfpunkte vor den Messwerten', tb.map(x => x.titel));
ok(DK.dokumentAusDaten('schallmessung', { id: 'a1' }, null, { id: 'p1' }, { messpunkte: [] }).bloecke.filter(x => x.titel === 'Prüfpunkte').length === 0, 'ohne Prüfpunkte kein leerer Block');

// Rückmeldung 13.12.2026 (zweite Runde): Planstand mit Revisionsnummer, Meldegruppen auswählen statt eintippen
const PLr = await import('../web/js/plaene.js');
ok(PLr.planstandRev([], 'p1') === 0 && PLr.planstandRevText(0) === 'R00' && PLr.planstandRevText(3) === 'R03', 'erster Planstand eines Plans ist R00');
ok(PLr.planstandRev([{ kopieVon: 'p1', rev: 0 }, { kopieVon: 'p1', rev: 1 }, { kopieVon: 'p2', rev: 7 }], 'p1') === 2, 'Revision zählt je Plan weiter');
ok(PLr.planstandRev([{ kopieVon: 'p1', zeit: '2026-01-01' }, { kopieVon: 'p1', zeit: '2026-02-01' }], 'p1') === 2, 'ältere Planstände ohne Nummer zählen mit');
ok(PLr.planstandRev([{ kopieVon: 'p1', rev: 4 }], 'p1') === 5, 'nach einem gelöschten Stand wird keine Nummer doppelt vergeben');
const ST = [{ id: 'k2', kopieVon: 'p1', zeit: '2026-02-01' }, { id: 'k1', kopieVon: 'p1', zeit: '2026-01-01' }, { id: 'k3', kopieVon: 'p1', zeit: '2026-03-01', rev: 2 }];
ok(PLr.planstandRevVon(ST[0], ST) === 1 && PLr.planstandRevVon(ST[1], ST) === 0 && PLr.planstandRevVon(ST[2], ST) === 2, 'ältere Planstände bekommen ihre Nummer nach der Reihenfolge der Ablage');
const BERr = await import('../web/js/bereiche.js');
const GK = BERr.gruppenKacheln([{ mg: 2, text: 'Flur OG' }, { mg: 1, text: 'Flur EG' }, { mg: 3 }], [3, 20]);
ok(GK.map(k => k.mg).join() === '1,2,3,20' && GK.map(k => +k.an).join() === '0,0,1,1' && GK[3].fehlt && !GK[2].fehlt && GK[0].text === 'Flur EG', 'Kacheln: vorhandene Gruppen aufsteigend, gewählte markiert, nicht angelegte gekennzeichnet', GK);
ok(BERr.reihe('3', '6', 9999).join() === '3,4,5,6' && BERr.reihe('7', '', 9999).join() === '7' && BERr.reihe('', '', 9999).length === 0, 'Reihe „von – bis“; „bis“ leer = eine Nummer');
for (const [v, b] of [['0', '3'], ['5', '2'], ['1', '10000'], ['a', ''], ['1.5', '']]) { let f = ''; try { BERr.reihe(v, b, 9999); } catch (e) { f = e.message; } ok(/1 bis 9999/.test(f), `Reihe ${v}–${b} wird abgelehnt`, f); }

// Offline: jede Skriptdatei der Oberfläche steht in der Cache-Liste des Service Workers (sonst startet die App ohne Netz nicht)
const { readdirSync } = await import('node:fs');
const SW = readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8'), FEHLT = readdirSync(new URL('../web/js/', import.meta.url)).filter(f => f.endsWith('.js') && !SW.includes(`'js/${f}'`));
ok(FEHLT.length === 0, 'alle Dateien unter web/js stehen in web/sw.js: ' + FEHLT.join(', '));

console.log(`liste1212_test: ${n} Prüfungen bestanden`);
