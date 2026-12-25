// Seiten Kunde, Objekt, Anlage (Entwurf 2026-12-25-stammseiten-raster-design.md) – reine Logik
import * as S from '../web/js/stammseite.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const gleich = (a, b, n) => t(JSON.stringify(a) === JSON.stringify(b), n, a);

// Aufschlüsselung der Kacheln
gleich(S.aufteilung(['BMA', 'SAA', 'BMA', 'EMA', 'BMA']), '3 BMA · 1 EMA · 1 SAA', 'häufigste zuerst, dann nach Name');
gleich(S.aufteilung(['', null, undefined]), '', 'leere Werte zählen nicht');
gleich(S.aufteilung(['A', 'B', 'C', 'D', 'E'], 3), '1 A · 1 B · 1 C · …', 'höchstens drei, danach Auslassung');

// Telefonnummern
gleich(S.telNr('+49 (511) 12 34-56'), '+495111234-56'.replace('-', ''), 'nur Ziffern und führendes +');
gleich(S.telNr(null), '', 'ohne Nummer leer');

// Kontakte des Objekts: Stelle in objekt.kontakte bleibt richtig, auch wenn leere Einträge davor stehen
const o = { id: 'o1', name: 'Halle', kontakte: [{}, { name: 'Frau Demir', telefon: '1' }, { name: 'Herr Krause', haupt: true, funktion: 'Hausmeister', telefon: '0511 1', mobil: '0171 2', email: 'k@example.org' }] };
const K = S.objektKontakte(o);
gleich(K.map(c => [c.name, c.i, c.haupt]), [['Herr Krause', 2, true], ['Frau Demir', 1, false]], 'Hauptansprechpartner zuerst, Stelle aus der Liste des Objekts');
gleich(K[0].daten, [{ art: 'Telefon', wert: '0511 1' }, { art: 'Mobil', wert: '0171 2' }, { art: 'E-Mail', wert: 'k@example.org' }], 'Telefon, Mobil und E-Mail als Kontaktdaten');
gleich(S.objektKontakte({ id: 'o2', hname: 'Alt', htel: '9' }).map(c => [c.name, c.i, c.daten.length]), [['Alt', -1, 1]], 'Angaben aus älteren Ständen erscheinen, sind aber nicht einzeln bearbeitbar');
gleich(S.objektKontakte({ id: 'o3', hname: 'keine' }), [], '„keine“ ist kein Ansprechpartner');
gleich(S.objektKontakte(null), [], 'ohne Objekt leer');
gleich(S.objektKontakte({ id: 'o4', kontakte: [{ telefon: '0511 7' }] }).map(c => c.name), ['ohne Namen'], 'Eintrag nur mit Nummer bleibt sichtbar');

// Kontakte des Kunden: bisherige „position“ zählt als Funktion
const kk = S.kundeKontakte({ id: 'k1', kontakte: [{ name: 'Petra', firma: 'Elektro', position: 'Projektleiterin', daten: [{ art: 'Mobil', wert: '1' }, { art: 'Fax', wert: '' }], notiz: 'x' }] });
gleich([kk[0].funktion, kk[0].firma, kk[0].daten, kk[0].i, kk[0].notiz, kk[0].bei], ['Projektleiterin', 'Elektro', [{ art: 'Mobil', wert: '1' }], 0, 'x', 'k1'], 'Kundenkontakt vereinheitlicht');

// Beteiligte der Anlage: Objekt, Vertragskunde, weitere Kunden – jeder einmal, mit allen Rollen
const B = S.beteiligte({ objekt: 'o1', vertragskunde: 'k1', kunden: [{ kunde: 'k1', rolle: 'Betreiber', protokolle: true }, { kunde: 'k3', rolle: 'Hausverwaltung', protokolle: false }] });
gleich(B, [{ art: 'objekt', id: 'o1', rollen: ['Objekt'], protokolle: false }, { art: 'kunde', id: 'k1', rollen: ['Vertragskunde', 'Betreiber'], protokolle: true }, { art: 'kunde', id: 'k3', rollen: ['Hausverwaltung'], protokolle: false }], 'Objekt, Vertragskunde mit zweiter Rolle, Hausverwaltung');
gleich(S.beteiligte({ objekt: '', vertragskunde: 'k9', kunden: [] }).map(x => x.id), ['k9'], 'ohne Objekt nur der Vertragskunde');
gleich(S.beteiligte({}), [], 'nichts zugeordnet: leer');

// Langer Hinweis steht unter dem Kopf, damit die Kacheln nicht mitwachsen
t(!S.langerHinweis('Schlüssel beim Pförtner, Zugang nur mit Sicherheitsschuhen') && S.langerHinweis('x'.repeat(200)) && S.langerHinweis('a\nb\nc\nd') && !S.langerHinweis(''), 'langer Hinweis erkannt');

// Auswahl: gemerkter Eintrag, sonst der erste
gleich([S.auswahl(['a', 'b'], 'b'), S.auswahl(['a', 'b'], 'weg'), S.auswahl([], 'b')], ['b', 'a', ''], 'Auswahl fällt auf den ersten Eintrag zurück');

console.log(`stammseite: ${ok} bestanden, ${nok} Fehler`); process.exit(nok ? 1 : 0);
