// Lasttest Kundenlisten-Planung (nur erfundene Testdaten, Seeds fest): drei Formen je 5000 Zeilen
//   a) Wiederholungsimport: ~1700 Kunden, ~3 Anlagen je Kunde, Bestand ähnlich groß, 5–10 % Abweichungen (Schreibweisen, neue/entfallene Anlagen, geänderte ANr)
//   b) Erstimport derselben Zeilen gegen leeren Bestand
//   c) Form aus tests/anlagen_last.mjs: 1 Kunde, 1500 Objekte, 4500 Anlagen (Seed 7)
//   d) gleichförmige Namen („Kunde 17 GmbH“) mit vielen Kunden-Nr.-Konflikten, Bestand 1700 Kunden (nachgestellt nach Bericht Task 5, dort ≈ 31 s)
// Aufruf: node tests/import_last.mjs [Grenze in Sekunden, Standard 10] [--abdruck Datei]
//   Gibt je Form die Zeit und einen Fingerabdruck (SHA-256) des Planergebnisses aus: Status, Zuordnungen, Klärungs- und Rückfrageschlüssel,
//   Meldungen, Summen. Gleicher Fingerabdruck vor/nach einer Änderung = unverändertes Ergebnis. --abdruck schreibt die verglichenen Daten als JSON.
//   Exit-Code ≠ 0, wenn eine Form länger als die Grenze braucht.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { kundenPlanen } from '../web/js/kundenplan.js';

const arg = process.argv.slice(2), ai = arg.indexOf('--abdruck'), abdruckDatei = ai >= 0 ? arg.splice(ai, 2)[1] : '';
const grenze = +(arg[0] || 10);
const H = ['Kunde', 'KdName', 'Ort/PlZ', 'Straße', 'Kunden-Nr.', 'Zone', 'Wt-Intervall', 'Typ', 'AdName', 'Standort-Str.', 'Standort-Ort', 'Techniker', 'Vertrag', 'Zeit pro Jahr', 'Zeit pro Wartung', 'Anlagennummer', 'Fabrikat', 'Typ'];
const TYPEN = { BMA: { name: 'Brandmeldeanlage', kurz: 'BMA' }, EMA: { name: 'Einbruchmeldeanlage', kurz: 'EMA' }, SIBE: { name: 'Sicherheitsbeleuchtung', kurz: 'SIBE' }, RWA: { name: 'RWA-Anlage', kurz: 'RWA' } };
const zufall = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------- Form a/b: viele Kunden
function formViele(seed) {
  const r = zufall(seed), wahl = l => l[Math.floor(r() * l.length)];
  const NN = ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann',
    'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hofmann', 'Hartmann', 'Lange', 'Schmitt', 'Werner', 'Schmitz', 'Krause', 'Meier', 'Lehmann', 'Schmid', 'Schulze', 'Maier', 'Köhler', 'Herrmann',
    'König', 'Walter', 'Mayer', 'Huber', 'Kaiser', 'Fuchs', 'Peters', 'Lang', 'Scholz', 'Möller', 'Weiß', 'Jung', 'Hahn', 'Schubert'];
  const BR = ['Immobilien', 'Hausverwaltung', 'Logistik', 'Metallbau', 'Kliniken', 'Wohnbau', 'Autohaus', 'Druckerei', 'Lebensmittel', 'Elektro', 'Maschinenbau', 'Holzbau', 'Spedition', 'Pflegedienst',
    'Hotel', 'Bäckerei', 'Kunststofftechnik', 'Verpackung', 'Gebäudeservice', 'Steuerberatung'];
  const RF = ['GmbH', 'GmbH & Co. KG', 'AG', 'KG', 'e.K.', ''];
  const STR = ['Hauptstraße', 'Bahnhofstraße', 'Gartenweg', 'Industriestraße', 'Lindenallee', 'Am Markt', 'Schulstraße', 'Ringstraße', 'Mühlenweg', 'Kirchplatz', 'Waldweg', 'Feldstraße'];
  const ORT = [['30159', 'Hannover'], ['30449', 'Hannover'], ['30974', 'Wennigsen'], ['31515', 'Wunstorf'], ['30880', 'Laatzen'], ['31157', 'Sarstedt'], ['38100', 'Braunschweig'], ['31134', 'Hildesheim']];
  const OB = ['Verwaltung', 'Halle', 'Lager', 'Werkstatt', 'Wohnanlage', 'Hauptgebäude', 'Haus', 'Gebäude', 'Tiefgarage', 'Kantine'];
  const TECH = ['MUELLER JOERG', 'FISCHER ANNA', 'SCHULZE PETER', 'BRAUN KLAUS'], VERTR = ['Basis', 'Premium', 'Instandhaltung'];
  const TY = ['BMA', 'EMA', 'SIBE', 'RWA'], TT = { BMA: 'Brandmeldeanlage', EMA: 'Einbruchmeldeanlage', SIBE: 'SIBE', RWA: 'RWA-Anlage' };
  const kunden = [], objekte = [], anlagen = [], namen = new Set();
  let anr = 500000;
  for (let i = 0; i < 1700; i++) {
    let name; do name = `${wahl(NN)} ${wahl(BR)} ${wahl(RF)}`.trim(); while (namen.has(name)); namen.add(name);
    const [plz, ort] = wahl(ORT), k = { id: 'k' + i, name, nr: String(10000 + i), strasse: `${wahl(STR)} ${1 + Math.floor(r() * 150)}`, plz, ort };
    kunden.push(k);
    const no = r() < 0.6 ? 1 : 2;
    for (let j = 0; j < no; j++) {
      const oname = no === 1 && r() < 0.5 ? name : `${wahl(OB)} ${1 + Math.floor(r() * 20)}`, eigen = j > 0 || r() < 0.3;
      const [splz, sort] = eigen ? wahl(ORT) : [plz, ort];
      const o = { id: `o${i}_${j}`, kunde: k.id, name: oname, strasse: eigen ? `${wahl(STR)} ${1 + Math.floor(r() * 150)}` : k.strasse, plz: splz, ort: sort, zone: String(1 + Math.floor(r() * 9)) };
      objekte.push(o);
      const typen = [...TY].sort(() => r() - 0.5).slice(0, j === 0 ? (no === 1 ? 3 : 2) : 1);
      for (const t of typen) anlagen.push({ id: `a${anlagen.length}`, objekt: o.id, typ: t, anr: r() < 0.8 ? String(anr++) : '', bez: `${t} ${o.name}`, techniker: technikerName(wahl(TECH)), vertrag: wahl(VERTR), zeit: 2, soll: [false, false, false, true], intervall: 12 });
    }
  }
  function technikerName(t) { const [n, v] = t.split(' '); return v[0] + v.slice(1).toLowerCase() + ' ' + n[0] + n.slice(1).toLowerCase(); }
  // Zeilen: je Bestandsanlage eine Zeile, 5–10 % Abweichungen
  const kIdx = new Map(kunden.map(k => [k.id, k])), oIdx = new Map(objekte.map(o => [o.id, o]));
  const variante = n => { const x = r(); return x < 0.3 ? n.replace(/ü/g, 'ue').replace(/ö/g, 'oe').replace(/ä/g, 'ae') : x < 0.6 ? n.replace('GmbH', 'Gmbh') : x < 0.8 ? n.replace(' & ', ' und ') : n.toUpperCase(); };
  const kAbw = new Map(kunden.map(k => [k.id, { name: r() < 0.04 ? variante(k.name) : k.name, str: r() < 0.03 ? k.strasse.replace('straße', 'str.') : k.strasse }]));
  const zeile = (k, o, typ, nr, techniker, vertrag) => { const a = kAbw.get(k.id);
    return ['', a.name, `${k.plz} ${k.ort}`, a.str, k.nr, o.zone || '', '12', TT[typ], o.name, o.strasse, `${o.plz} ${o.ort}`, techniker, vertrag, '120', '120', nr, '', '']; };
  const rows = [H];
  let neuKunde = 0;
  for (const a of anlagen) {
    const o = oIdx.get(a.objekt), k = kIdx.get(o.kunde), x = r();
    if (x < 0.03) continue;   // entfallen
    const nr = x < 0.06 ? String(900000 + Math.floor(r() * 99999)) : a.anr;   // geänderte ANr
    rows.push(zeile(k, o, a.typ, nr, wahl(TECH), x > 0.97 ? wahl(VERTR) : a.vertrag));
    if (r() < 0.025) rows.push(zeile(k, o, TY.find(t => t !== a.typ), String(800000 + rows.length), wahl(TECH), wahl(VERTR)));   // neue Anlage
    if (r() < 0.01) {   // neuer Kunde
      const nk = { id: 'n' + neuKunde, name: `${wahl(NN)} ${wahl(BR)} Neu ${neuKunde}`, nr: String(70000 + neuKunde++), strasse: `${wahl(STR)} 5`, plz: '30159', ort: 'Hannover' };
      kAbw.set(nk.id, { name: nk.name, str: nk.strasse });
      rows.push(zeile(nk, { name: 'Neubau', strasse: nk.strasse, plz: nk.plz, ort: nk.ort, zone: '1' }, 'BMA', String(700000 + neuKunde), wahl(TECH), 'Basis'));
    }
  }
  rows.length = Math.min(rows.length, 5001);
  return { rows, db: { kunden, objekte, anlagen, benutzer: [{ name: 'Jörg Müller', kuerzel: 'JM' }, { name: 'Anna Fischer', kuerzel: 'AF' }, { name: 'Peter Schulze', kuerzel: 'PS' }], vertraege: VERTR, hersteller: [], typen: TYPEN } };
}

// ---------- Form c: wie tests/anlagen_last.mjs (1 Kunde, 4500 Anlagen)
function formEinKunde() {
  const TY = ['BMA', 'EMA', 'SIBE'], TT = ['Brandmeldeanlage', 'Einbruchmeldeanlage', 'SIBE'];
  const W = ['Nord', 'Sued', 'Ost', 'West', 'Lager', 'Verwaltung', 'Halle', 'Werkstatt', 'Kantine', 'Labor', 'Archiv', 'Technikum'];
  const r = zufall(7);
  const oName = i => i % 2 ? `Gebäude ${i}` : `${W[i % 12]} ${W[Math.floor(i / 12) % 12]} ${W[Math.floor(i / 144) % 12]} ${W[Math.floor(i / 1728) % 12]}`;
  const kunden = [{ id: 'k1', name: 'Muster Liegenschaften GmbH', nr: '10001', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }], objekte = [], anlagen = [];
  for (let i = 0; i < 1500; i++) { objekte.push({ id: 'o' + i, kunde: 'k1', name: oName(i), strasse: `Weg ${i}`, plz: '30159', ort: 'Hannover' });
    for (let j = 0; j < 3; j++) anlagen.push({ id: `a${i}_${j}`, objekt: 'o' + i, typ: TY[j], anr: r() < 0.2 ? '' : String(50000 + i * 3 + j), bez: `${TY[j]} ${50000 + i * 3 + j}` }); }
  const rows = [H];
  for (let n = 0; n < 5000; n++) { const i = Math.floor(r() * 1700), j = n % 3, x = r();
    rows.push(['', kunden[0].name, '30159 Hannover', 'Weg 1', '10001', '', '12', TT[j], i < 1500 ? (x < 0.1 ? oName(i).replace('Gebäude', 'Geb.') : oName(i)) : `Neubau ${i}`, '', '', '', '', '', '',
      x < 0.3 ? '' : String(50000 + i * 3 + j + (x > 0.97 ? 1 : 0)), '', '']); }
  return { rows, db: { kunden, objekte, anlagen, benutzer: [], vertraege: [], hersteller: [], typen: TYPEN } };
}

// ---------- Form d: gleichförmige Namen, 300 Kunden-Nrn. für 5000 Namen (Konflikte), Bestand 1700 Kunden mit je 3 Anlagen
function formGleichfoermig() {
  const kunden = [], objekte = [], anlagen = [], rows = [H], TT = ['Brandmeldeanlage', 'Einbruchmeldeanlage', 'SIBE'];
  for (let i = 0; i < 1700; i++) {
    kunden.push({ id: 'k' + i, name: `Kunde ${i} GmbH`, nr: String(10000 + i), strasse: `Weg ${i}`, plz: '30159', ort: 'Hannover' });
    objekte.push({ id: 'o' + i, kunde: 'k' + i, name: `Objekt ${i}`, strasse: `Weg ${i}`, plz: '30159', ort: 'Hannover' });
    for (const t of ['BMA', 'EMA', 'SIBE']) anlagen.push({ id: `a${i}${t}`, objekt: 'o' + i, typ: t, anr: String(50000 + anlagen.length) });
  }
  for (let n = 0; n < 5000; n++) { const i = n % 1700; rows.push(['', `Kunde ${n} GmbH`, '30159 Hannover', `Weg ${i}`, String(10000 + (n % 300)), '', '12', TT[n % 3], `Objekt ${i}`, '', '', '', '', '', '', '', '', '']); }
  return { rows, db: { kunden, objekte, anlagen, benutzer: [], vertraege: [], hersteller: [], typen: TYPEN } };
}

/** Vergleichbare Daten eines Plans (ohne Objektverweise) */
const abdruck = p => ({
  zeilen: p.zeilen.map(z => [z.zeile, z.status, z.kunde.stufe, z.kundeDb, z.kunde.kandidaten, z.kunde.grund, z.m,
    z.ob.map(o => [o.typ, o.anr, o.doppelt, o.dbId, o.vorhanden, o.imObjekt, o.rueckfrage || '', o.zuordnung && [o.zuordnung.stufe, o.zuordnung.kandidaten, o.zuordnung.grund, o.zuordnung.erkanntUeber, o.zuordnung.hinweise], o.diff]), z.kdiff]),
  klaerungen: p.klaerungen.map(k => [k.schluessel, k.grund, k.zeilen, k.kandidaten]), rueckfragen: p.rueckfragen.map(r => [r.schluessel, r.fall, r.wahl, r.vorhanden.id]),
  aehnlich: p.aehnlich, konflikte: p.konflikte, nichtInListeAnlagen: p.nichtInListeAnlagen.map(a => a.id), kuendigen: p.kuendigen.map(a => a.id), wiederSichtbar: p.wiederSichtbar, summe: p.summe, glob: p.glob,
});

const a = formViele(11), c = formEinKunde(), d = formGleichfoermig();
const formen = [
  ['a Wiederholungsimport (1700 Kunden)', a.rows, { vollstaendig: true }, a.db],
  ['b Erstimport (leerer Bestand)', a.rows, {}, { ...a.db, kunden: [], objekte: [], anlagen: [] }],
  ['c ein Kunde, 4500 Anlagen', c.rows, {}, c.db],
  ['d gleichförmige Namen, Nummernkonflikte', d.rows, { vollstaendig: true }, d.db],
];
let schlecht = false; const alle = {};
for (const [name, rows, opt, db] of formen) {
  const t = performance.now();
  const p = kundenPlanen(rows, opt, db);
  const sek = (performance.now() - t) / 1000, d = abdruck(p), j = JSON.stringify(d);
  alle[name] = d;
  if (sek > grenze) schlecht = true;
  console.log(`${name}: ${sek.toFixed(2)} s (Grenze ${grenze} s), ${rows.length - 1} Zeilen, Fingerabdruck ${createHash('sha256').update(j).digest('hex').slice(0, 16)}`,
    JSON.stringify({ kundenNeu: p.summe.kundenNeu, kundenVorhanden: p.summe.kundenVorhanden, neu: p.summe.anlagenNeu, geaendert: p.summe.anlagenGeaendert, vorhanden: p.summe.anlagenVorhanden, klaerung: p.summe.anlagenKlaerung, klaerungen: p.klaerungen.length, rueckfragen: p.summe.rueckfragen, kuendigen: p.summe.kuendigen, fehler: p.summe.fehler }));
}
if (abdruckDatei) writeFileSync(abdruckDatei, JSON.stringify(alle));
process.exit(schlecht ? 1 : 0);
