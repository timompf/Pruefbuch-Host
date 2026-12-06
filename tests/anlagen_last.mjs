// Lasttest Anlagenerkennung (nur erfundene Testdaten): 1 Kunde, 1500 Objekte, 4500 Anlagen, 5000 Zeilen.
// Aufruf: node tests/anlagen_last.mjs [Pfad zum Projekt] [Grenze in Sekunden, Standard 15] [ohne-nummer]  – Seed fest (7)
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const pfad = resolve(process.argv[2] || fileURLToPath(new URL('..', import.meta.url))), grenze = +(process.argv[3] || 15);
const { kundenPlanen } = await import(pathToFileURL(pfad + '/web/js/kundenplan.js').href);
const H = ['Kunde', 'KdName', 'Ort/PlZ', 'Straße', 'Kunden-Nr.', 'Zone', 'Wt-Intervall', 'Typ', 'AdName', 'Standort-Str.', 'Standort-Ort', 'Techniker', 'Vertrag', 'Zeit pro Jahr', 'Zeit pro Wartung', 'Anlagennummer', 'Fabrikat', 'Typ'];
const TYPEN = { BMA: { name: 'Brandmeldeanlage', kurz: 'BMA' }, EMA: { name: 'Einbruchmeldeanlage', kurz: 'EMA' }, SIBE: { name: 'Sicherheitsbeleuchtung', kurz: 'SIBE' }, RWA: { name: 'RWA-Anlage', kurz: 'RWA' } };
const TY = ['BMA', 'EMA', 'SIBE'], TT = ['Brandmeldeanlage', 'Einbruchmeldeanlage', 'SIBE'];
const W = ['Nord', 'Sued', 'Ost', 'West', 'Lager', 'Verwaltung', 'Halle', 'Werkstatt', 'Kantine', 'Labor', 'Archiv', 'Technikum'];
let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
const ohneNr = process.argv[4] === 'ohne-nummer';   // schwerster Fall der Vorauswahl: keine Bezeichnung mit Nummer/Kennbuchstabe
const oName = i => !ohneNr && i % 2 ? `Gebäude ${i}` : `${W[i % 12]} ${W[Math.floor(i / 12) % 12]} ${W[Math.floor(i / 144) % 12]} ${W[Math.floor(i / 1728) % 12]}`;   // mit und ohne Nummer
const kunden = [{ id: 'k1', name: 'Muster Liegenschaften GmbH', nr: '10001', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }], objekte = [], anlagen = [];
for (let i = 0; i < 1500; i++) { objekte.push({ id: 'o' + i, kunde: 'k1', name: oName(i), strasse: `Weg ${i}`, plz: '30159', ort: 'Hannover' });
  for (let j = 0; j < 3; j++) anlagen.push({ id: `a${i}_${j}`, objekt: 'o' + i, typ: TY[j], anr: r() < 0.2 ? '' : String(50000 + i * 3 + j), bez: `${TY[j]} ${50000 + i * 3 + j}` }); }
const rows = [H];
for (let n = 0; n < 5000; n++) { const i = Math.floor(r() * 1700), j = n % 3, x = r();
  rows.push(['', kunden[0].name, '30159 Hannover', 'Weg 1', '10001', '', '12', TT[j], i < 1500 ? (x < 0.1 ? oName(i).replace('Gebäude', 'Geb.') : oName(i)) : `Neubau ${i}`, '', '', '', '', '', '',
    x < 0.3 ? '' : String(50000 + i * 3 + j + (x > 0.97 ? 1 : 0)), '', '']); }
const t = performance.now();
const p = kundenPlanen(rows, {}, { kunden, objekte, anlagen, benutzer: [], vertraege: [], hersteller: [], typen: TYPEN });
const sek = (performance.now() - t) / 1000;
console.log(`Lasttest Anlagen: ${sek.toFixed(2)} s (Grenze ${grenze} s)`, JSON.stringify({ neu: p.summe.anlagenNeu, geaendert: p.summe.anlagenGeaendert, vorhanden: p.summe.anlagenVorhanden, klaerung: p.summe.anlagenKlaerung, rueckfragen: p.summe.rueckfragen }));
process.exit(sek <= grenze ? 0 : 1);
