// Strangschema aus BuildWatch einlesen: bildAusDatei prüft und übernimmt die Datei, offene Linien heißen „Stich“ und bekommen keine Rückleitung.
// Aufruf: node tests/buildwatch_test.mjs
import { readFileSync } from 'node:fs';
import * as B from '../web/js/blockschaltbild.js';
import * as P from '../web/js/plaene.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const DATEI = readFileSync(new URL('beispieldaten/buildwatch_blockschaltbild.json', import.meta.url), 'utf8'), neu = () => JSON.parse(DATEI);
const fehler = f => { const x = neu(); const y = f(x); try { B.bildAusDatei(y === undefined ? x : y); return ''; } catch (e) { return e.message; } };

// Übernahme und Zeichnung
const bild = B.bildAusDatei(neu()), Q = neu().bild, bl = B.blaetter(bild);
t(bild.knoten.length === Q.knoten.length && bild.kanten.length === Q.kanten.length && bild.ringe.length === 3, 'alle Geräte, Kabel und Linien übernommen');
t(bl.length === 5 && bl.every(b => !b.konflikte?.length), 'fünf Blätter ohne Kreuzungen und überlappende Schrift', bl.map(b => [b.titel, b.konflikte]));
t(bild.ringe.map(r => r.name).join() === 'Ring 1,Stich 2,Stich 1' && bl.some(b => b.titel === 'Ring 1, Stich 2'), 'offene Linie heißt Stich', bl.map(b => b.titel));
t(!bild.kanten.some(k => k.rueck && bild.ringe.find(r => r.id === k.ring).offen), 'Stich ohne Rückleitung');
t(B.ringSetzen(bild, '1|2', { nr: '7' }).ringe.find(r => r.id === '1|2').name === 'Stich 7', 'neue Nummer: bleibt ein Stich');

// Nur bekannte Angaben
{ const x = neu(); x.bild.fremd = 1; Object.assign(x.bild.knoten[3], { rolle: 'unbekannt', boese: 1, name: '<img src=x onerror=alert(1)>' }); x.bild.kanten[0].farbe = 'url(x)';
  const b = B.bildAusDatei(x); t(!('fremd' in b) && !('boese' in b.knoten[3]) && b.knoten[3].rolle === 'zusatz' && b.kanten[0].farbe === '' && !B.blaetter(b).some(s => s.svg.includes('<img')), 'Unbekanntes entfällt, Text wird maskiert'); }

// Falsche Dateien
t(fehler(() => null).includes('keine Blockschaltbild-Datei') && fehler(() => ({ format: 'anders' })).includes('keine Blockschaltbild-Datei'), 'andere Datei');
t(fehler(x => { x.version = 2; }).includes('Format 2'), 'neueres Format');
t(fehler(x => { x.bild.knoten[1].id = x.bild.knoten[0].id; }).includes('doppelte'), 'doppelte Kennung');
t(fehler(x => { x.bild.knoten[4].id = 'a"><script>'; }).includes('ungültige Kennung'), 'ungültige Kennung');
t(fehler(x => { x.bild.kanten[0].nach = 'gibtsnicht'; }).includes('passen nicht zusammen'), 'Kabel ins Leere');
t(fehler(x => { x.bild.ringe[0].teilnehmer.pop(); }).includes('passen nicht zusammen'), 'Teilnehmer fehlt im Ring');
t(fehler(x => { delete x.bild.kanten; }).includes('unvollständig'), 'Kabel fehlen');
t(fehler(x => { x.bild.kanten.splice(1, 1); }).includes('passen nicht zusammen'), 'Leitung zu einem Teilnehmer fehlt');
t(fehler(x => { x.bild.ringe[0].offen = true; }).includes('passen nicht zusammen') && fehler(x => { delete x.bild.ringe[1].offen; }).includes('passen nicht zusammen'), 'Stich mit Rückleitung bzw. Ring ohne Rückleitung');
t(['knoten', 'kanten', 'ringe'].every(f => fehler(x => { x.bild[f][0] = null; }).includes('unvollständig')), 'leerer Eintrag: verständliche Meldung', ['knoten', 'kanten', 'ringe'].map(f => fehler(x => { x.bild[f][0] = null; })));
{ const x = neu(); x.bild.knoten[0].zart = 'constructor'; x.bild.kanten[0].linie = 'toString'; const b = B.bildAusDatei(x); t(!b.knoten[0].zart && b.kanten[0].linie === 'durchgehend', 'eingebaute Namen gelten nicht als Zentralenart oder Linie'); }

// Ringdaten neu einlesen: eine offene Linie bleibt offen
{ const T = ['1', '2'].map((adresse, i) => ({ zentrale: '1', ring: '2', adresse, pos: i + 1, rolle: 'melder', typ: 'ORM', mg: 1, nr: i + 1, topologieSicher: true })), b = B.ringeNeuEinlesen(bild, T).bild, r = b.ringe.find(q => q.id === '1|2');
  t(r.offen === true && r.name === 'Stich 2' && !b.kanten.some(k => k.ring === '1|2' && k.rueck), 'Ringdaten neu einlesen: Stich bleibt Stich', r); }

// Meldertypen des Programms behalten Symbol und Gruppe (Vorgabe 22.12.2026); der Gasmelder der Gefahrenwarnung hat ein eigenes Kürzel
t(P.symbolFuer('GAS') === P.symbolFuer('?') && P.symbolStandard([['GAS', 'Gasmelder']]).gruppen.find(g => g.kuerzel.includes('GAS')).name === 'Brandmelder', 'Meldertyp GAS unverändert');
{ const x = neu(); x.bild.knoten[4].symbol = 'GAS'; const k = B.bildAusDatei(x).knoten[4]; t(k.symbol === 'GWG' && P.symbolFuer('GWG') !== P.symbolFuer('?'), 'Gasmelder aus BuildWatch bekommt sein Symbol', k.symbol); }
// Vorhandene Bilder: ein Typ, der zufällig wie ein neues Kürzel heißt, bleibt ein beschrifteter Kasten; gewählt gilt das Symbol
t(['zusatz', 'standard', 'modul', 'melder'].every(rolle => ['SE', 'AM', 'IM', 'SWI'].every(typ => B.symbolVon({ rolle, typ }) !== typ)) && B.symbolVon({ rolle: 'zusatz', typ: 'NG' }) === 'NG' && B.symbolVon({ rolle: 'zusatz', typ: 'x', symbol: 'IM' }) === 'IM', 'neue Kürzel wirken nur als gewähltes Symbol');
t(fehler(x => { x.bild.kanten[2].von = 't4'; }).includes('passen nicht zusammen'), 'Leitung folgt nicht der Reihenfolge der Teilnehmer');
t(neu().bild.knoten.every(k => !k.symbol || P.symbolFuer(k.symbol) !== P.symbolFuer('?')), 'jedes Symbol der Datei ist im Programm vorhanden');
console.log(`buildwatch_test: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
