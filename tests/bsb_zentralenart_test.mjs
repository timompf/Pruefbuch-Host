// Blockschaltbild (22.12.2026): Art der Zentrale nach Anlagentyp, Vorauswahl nur aus erfassten Geräten, weitere Zentralen als kleiner Block oder groß,
// Schriftfeld im Editor änderbar. Aufruf: node tests/bsb_zentralenart_test.mjs
import * as B from '../web/js/blockschaltbild.js';
import * as Z from '../web/js/zentralenart.js';
import { neuerStand } from '../web/js/dokstand.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const svg = (b, o) => B.blaetter(b, o).map(x => x.svg).join(''), ids = b => b.knoten.map(k => k.id), fw = u => ({ kat: 'fwp', unterart: u });
const vor = (typ, geraete, x = {}) => Z.vorauswahl({ typ, geraete, erfasst: B.fwpArten(geraete), ...x });

// Vorauswahl
{ const v = vor('BMA', []); t(v.fibs === 'keine' && v.fibsZeigen && v.teile.length === 8 && !v.teile.some(x => x.an) && !v.uv, 'BMA ohne Geräte: alles angeboten, nichts vorausgewählt', v); }
{ const v = vor('BMA', [fw('FIBS'), fw('FSD')], { netz: [{ id: 'n' }] }); t(v.fibs === 'gruppe' && v.teile.filter(x => x.an).map(x => x.id).join() === 'FSD' && v.uv, 'erfasste FIBS, FSD und Netzteil vorausgewählt', v); }
t(vor('BMA', [fw('FAT'), fw('FBF')]).fibs === 'einzeln' && vor('BMA', [fw('FAT')]).fibs === 'FAT' && vor('BMA', [fw('FBF')]).fibs === 'FBF', 'FAT und FBF ohne FIBS: einzeln');
{ const v = vor('EMA', []); t(!v.fibsZeigen && v.teile.map(x => x.id).join() === 'UE' && !v.teile[0].an && vor('EMA', [], { ue: true }).teile[0].an, 'EMA: keine Feuerwehrperipherie, nur die Übertragungseinrichtung', v); }
t(vor('RWA', []).teile.length === 0 && vor('RWA', [fw('FSE')]).teile.map(x => x.id).join() === 'FSE', 'RWA: nur, was erfasst ist');
// Zentralen
{ const L = Z.zentralenErfasst({ typ: 'BMA', geraete: [{ kat: 'zentrale', znr: '1', typ: 'A' }, { kat: 'zentrale', znr: '2', typ: 'B', haupt: true }, { kat: 'zentrale', unterart: 'Baugruppe', typ: 'Karte' }] });
  t(L.map(z => z.nr + z.name).join() === '2B,1A', 'erfasste Zentralen, Hauptzentrale zuerst, ohne Baugruppen', L);
  t(Z.zentralenErfasst({ typ: 'EMA' })[0].name === 'Einbruchmelderzentrale' && Z.zentralenErfasst({ typ: 'EMA', hersteller: 'Muster', modell: 'X1' })[0].name === 'Muster X1', 'ohne erfasste Zentrale: Name aus Hersteller/Modell bzw. Art');
  t(Z.zentralenErfasst({ geraete: [{ kat: 'zentrale', typ: 'A' }, { kat: 'zentrale', typ: 'B' }] }).map(z => z.nr).join() === '1,2', 'zwei Zentralen ohne Nummer bekommen verschiedene'); }
t(Z.zartVonTyp('') === 'BMA' && Z.zartVonTyp('EIGEN') === 'SONST' && Z.zartId({}) === 'BMA', 'ohne Angabe BMA (ältere Bilder), eigene Anlagentypen „Zentrale“');
// Bild nach Anlagentyp
{ const b = B.bildAusAnlage({ typ: 'EMA' }, [], { fwp: [], uv: false }), s = svg(b);
  t(ids(b).join() === 'BMZ' && b.knoten[0].name === 'Einbruchmelderzentrale' && !b.hinweise && s.includes('EMZ 1') && !/Brandmelde|BMZ/.test(s.replace(/data-id="[^"]*"/g, '')), 'EMA: Einbruchmelderzentrale, nirgends Brandmelder', b);
  const m = B.bildAusAnlage({ typ: 'EMA', hersteller: 'Muster', modell: 'X1' }, [], {}); t(svg(m).includes('>Einbruchmeldeanlage Muster X1<'), 'Schriftfeld nennt die Einbruchmeldeanlage'); }
{ const b = B.bildAusAnlage({ typ: 'BMA', hersteller: 'M', modell: '1' }, [], { fwp: [] }); t(ids(b).join() === 'BMZ,NETZ' && svg(b).includes('Brandmelderanlage M 1') && b.hinweise.length === 1, 'BMA wie bisher'); }
{ const b = B.bildAusAnlage({ typ: 'BMA' }, [], { fwp: [], zentralen: [{ nr: '1', name: 'Haus A' }, { nr: '2', name: 'Haus B' }] }); t(b.knoten.filter(k => k.rolle === 'zentrale').map(k => k.nr + k.name).join() === '1Haus A,2Haus B', 'alle erfassten Zentralen der Anlage im Bild'); }
{ const T = [{ zentrale: '5', ring: '1', pos: 1, adresse: '1', rolle: 'melder', typ: 'ORM', mg: 1, nr: 1 }], b = B.bildAusAnlage({ typ: 'BMA' }, T, { fwp: [], zentralen: [{ nr: '1', name: 'Haus A' }] }); t(b.knoten.filter(k => k.rolle === 'zentrale').map(k => k.nr + k.name).join() === '5Haus A', 'Zentrale ohne passende Nummer: Nummer aus den Ringen, keine doppelte', b.knoten); }
// weitere Zentralen: optional, groß oder klein
{ const b = B.bildAusAnlage({ typ: 'BMA' }, [], { fwp: [], weitere: [{ zart: 'EMA', name: 'Muster X1', als: 'klein' }, { zart: 'SAA', name: 'Sprach 1', als: 'gross' }] });
  const e = b.knoten.find(k => k.zart === 'EMA'), s = b.knoten.find(k => k.zart === 'SAA');
  t(e.rolle === 'standard' && e.typ === 'EMZ' && b.kanten.some(k => k.von === 'BMZ' && k.nach === e.id) && s.rolle === 'zentrale' && s.nr === '' && !b.kanten.some(k => k.von === s.id), 'EMA als kleiner Block an der BMZ, SAA groß links', [e, s]);
  t(/>EMZ</.test(svg(b)) && svg(b).includes('Sprachalarmanlage'), 'beide gezeichnet');
  const g = B.blockAlsZentrale(b, e.id), eg = g.knoten.find(k => k.id === e.id); t(eg.rolle === 'zentrale' && g.kanten.length === b.kanten.length && B.blaetter(g).some(x => x.zentralen.includes(e.id)), 'kleiner Block → große Zentrale, Kabel bleibt');
  const r = B.zentraleAlsBlock(g, e.id); t(r.knoten.find(k => k.id === e.id).rolle === 'standard' && r.kanten.length === b.kanten.length, 'und zurück');
  const s2 = B.zentraleAlsBlock(b, s.id); t(s2.kanten.some(k => k.nach === s.id && k.von === 'BMZ'), 'ohne Kabel: bekommt eines zur ersten Zentrale'); }
{ const T = [{ zentrale: '1', ring: '1', pos: 1, adresse: '1', rolle: 'melder', typ: 'ORM', mg: 1, nr: 1 }], b = B.zentraleHinzu(B.bildAusAnlage({ typ: 'BMA' }, T, { fwp: [] }), { zart: 'EMA', nr: '2' });
  t(!B.zentraleBlockMoeglich(b, 'BMZ') && B.zentraleBlockMoeglich(b, b.knoten.find(k => k.zart === 'EMA').id) && !B.zentraleBlockMoeglich(B.bildAusAnlage({}, [], {}), 'BMZ'), 'mit Ringen bzw. als einzige Zentrale nicht verkleinerbar');
  const n = B.ringeNeuEinlesen(b, [...T, { ...T[0], zentrale: '2' }]).bild, z = n.knoten.find(k => k.id === n.ringe.find(r => r.id === '2|1').zentrale); t(Z.zartId(z) === 'BMA' && b.knoten.find(k => k.zart === 'EMA').name === 'Einbruchmelderzentrale', 'Ring der BMZ 2 landet nicht an der EMZ 2', z); }
// Netzwerk und Bedienteile nur aus Erfasstem
{ const n1 = B.netzwerkBild([{ id: 'z1', name: 'A', zart: 'EMA' }], [], { uv: false }); t(ids(n1).join() === 'z1' && n1.knoten[0].zart === 'EMA', 'Netzwerk: nur die erfasste Zentrale');
  const b0 = B.bedienteileBild({ zart: 'EMA', teile: [], bus: [] }), b1 = B.bedienteileBild({ teile: ['FAT'], bus: [{ name: 'ABF' }] });
  t(ids(b0).join() === 'BMZ' && b0.knoten[0].name === 'Einbruchmelderzentrale' && ids(b1).join() === 'BMZ,FAT,BT0', 'Bedienteile: nur erfasste', [ids(b0), ids(b1)]);
  t(Z.bedienfelderErfasst([{ kat: 'modul', bez: 'Abgesetztes Bedienfeld', anz: '2' }, fw('FBF'), { bez: 'Feuerwehr-Bedienfeld' }]).map(x => x.name).join() === 'Abgesetztes Bedienfeld 1,Abgesetztes Bedienfeld 2', 'abgesetzte Bedienfelder je Stück, ohne FBF'); }
// Schriftfeld
{ const o = { kopf: { kunde: 'Kunde A', kundeAdresse: 'Weg 1', objekt: 'Halle', kundenNr: '7', auftragsNr: '9' }, datum: '01.02.2026', name: 'Ada', firma: 'Firma F' }, b = B.bildAusAnlage({ typ: 'BMA', modell: 'X' }, [], { fwp: [] }), s0 = B.schriftStandard(b, o);
  t(s0.kunde === 'Kunde A, Weg 1' && s0.objektZeile === 'Halle' && s0.anlage === 'Brandmelderanlage X' && s0.auftragsNr === '9', 'Vorgabe aus Kunde, Objekt, Auftrag', s0);
  const g = B.schriftSetzen(b, { ...s0, kunde: 'Hausverwaltung <B>', kundenNr: '', aendName: 'Tom' }, o); t(JSON.stringify(g.schrift) === JSON.stringify({ aendName: 'Tom', kunde: 'Hausverwaltung <B>', kundenNr: '' }), 'gespeichert wird nur Geändertes', g.schrift);
  const s = svg(g, o); t(s.includes('Hausverwaltung &lt;B&gt;') && !s.includes('Kunde A') && s.includes('Kd-Nr.: <') && s.includes('>Tom<') && s.includes('Auftrag: 9'), 'geändert, geleert und unverändert gezeichnet');
  t(!B.schriftSetzen(g, s0, o).schrift && !b.schrift, 'zurück auf die Vorgabe: Angabe entfällt');
  t(B.SCHRIFTFELDER.every(([k]) => s.includes(`data-feld="${k}"`)), 'jedes Feld einzeln antippbar');
  t(neuerStand({ id: 'd', bild: g }).bild.schrift.aendName === 'Tom', 'ein neuer Stand behält das Schriftfeld'); }
console.log(`Blockschaltbild – Zentralenart und Schriftfeld: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
