// Steuerungsarten und Ausgänge (Entwurf 29.12.2026, rein). Aufruf: node tests/steuerarten_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const A = await import(pathToFileURL(path.dirname(path.dirname(fileURLToPath(import.meta.url))) + '/web/js/steuerarten.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const alle = A.GRUPPEN.flatMap(g => g.werte);
// Alte Arten bleiben wählbar, nichts doppelt
for (const x of ['Sirene/Akustik', 'Blitzleuchte', 'Brandschutzklappe', 'Aufzug', 'Lüftung', 'RWA', 'Feststellanlage', 'Löschanlage', 'ÜE-Meldung', 'Sonstiges']) t(alle.includes(x), 'Art ' + x);
t(new Set(alle.map(x => x.toLowerCase())).size === alle.length, 'keine Art doppelt');
t(A.artenListe(['Kühlung', 'aufzug', '']).at(-1).werte.join() === 'Kühlung' && A.artenListe().length === A.GRUPPEN.length, 'eigene Arten, keine Dopplung');
// Meldungen → Übertragungsart
for (const [m, a] of [['Störung', 'Übertragung Störung'], ['Brand/Feuer', 'Übertragung Brand'], ['Abschaltung/Revision', 'Übertragung Abschaltung'], ['Sabotage', 'Übertragung Sabotage'], ['Technische Meldung', 'Übertragung Technik'], ['Wasserstand', 'ÜE-Meldung'], ['Störung Brandmeldeanlage', 'Übertragung Störung']]) t(A.artAusMeldung(m) === a, `Meldung ${m}`, A.artAusMeldung(m));
for (const [a, m] of Object.entries(A.MELDUNG)) t(A.artAusMeldung(m) === a, 'Meldung ↔ Art ' + a);
t(A.artAusMeldungen(['Störung', 'Störung Netz']) === 'Übertragung Störung' && A.artAusMeldungen(['Störung', 'Brand/Feuer']) === 'ÜE-Meldung' && A.artAusMeldungen([]) === 'ÜE-Meldung', 'mehrere Meldungen');
t(A.artVon({ art: 'ÜE-Meldung', meldungen: ['Störung'] }) === 'Übertragung Störung' && A.artVon({ art: 'ÜE-Meldung' }) === 'ÜE-Meldung' && A.artVon({ art: 'Aufzug' }) === 'Aufzug', 'Altbestand zeigt die Übertragung');
t(A.istUebertragung('ÜE-Meldung') && A.istUebertragung({ art: 'Übertragung Störung' }) && !A.istUebertragung('Aufzug') && !A.istUebertragung({}) && !A.istUebertragung('constructor'), 'istUebertragung');
t(A.gruppeVon({ art: 'Aufzug' }) === 'Aufzüge' && A.gruppeVon({ art: 'Kühlung' }) === 'Eigene Arten' && A.gruppeVon({}) === 'Technik', 'gruppeVon');
// Text → Art
for (const [x, a] of [['Lüftung Aufzugsraum', 'Lüftung'], ['Aufzug 1 Maschinenraum', 'Aufzug'], ['BSK 3 OG', 'Brandschutzklappe'], ['Klappe 1 Flur', 'Brandschutzklappe'], ['Entrauchungsklappe KG', 'Entrauchungsklappe'], ['Entrauchung Halle', 'RWA'], ['RWA Treppenhaus', 'RWA'], ['FSA Tür 12', 'Feststellanlage'],
  ['FSD Entriegelung', 'Feuerwehr-Schlüsseldepot'], ['FBL Zufahrt', 'Feuerwehr-Blitzleuchte'], ['Feuerwehraufzug', 'Feuerwehraufzug'], ['Sprinklerpumpe', 'Löschanlage'], ['Gasventil Küche', 'Gaszufuhr'], ['Gaslöschanlage Archiv', 'Löschanlage'], ['Rolltor Halle 2', 'Tor/Schranke'], ['Motorraum', ''],
  ['Fluchttür Süd', 'Fluchttür'], ['GLT Sammelmeldung', 'Gebäudeleittechnik (GLT)'], ['Rauchschutzvorhang Foyer', 'Rauchschürze/Vorhang'], ['Büro 12', ''], ['Sirene KG', 'Sirene/Akustik'], ['Treppenhauslicht', ''], ['Licht Flur ein', 'Beleuchtung']]) t(A.artAusText(x) === a, `Text „${x}“`, A.artAusText(x));
// Import
const st = x => ({ rolle: 'steuerung', ...x });
for (const [x, a] of [[st({ ort: 'ÜE Störung' }), 'Übertragung Störung'], [st({ ort: 'TUE Feuer' }), 'Übertragung Brand'], [st({ ort: 'Leitung 1', zweck: 'FRE' }), 'Übertragung Störung'], [st({ ort: 'Leitung 1', zweck: 'FARE' }), 'Übertragung Brand'], [st({ ort: 'Siemens', subtyp: 'Hauptmelder' }), 'Übertragung Brand'],
  [st({ ort: 'Störung zu Wachdienst' }), 'Übertragung Störung'], [st({ ort: 'Sammelstörung' }), 'Sammelstörung'], [st({ ort: 'Sammelalarm Pforte' }), 'Sammelalarm'], [st({ ort: 'Steuerung 7' }), ''], [st({ ort: 'Raum 1', zweck: 'KEYSAFE' }), 'Feuerwehr-Schlüsseldepot'],
  [{ rolle: 'signalgeber', ort: 'Lüftungsraum' }, 'Sirene/Akustik'], [{ rolle: 'signalgeber', ort: 'Flur', typ: 'Blitzleuchte' }, 'Blitzleuchte'], [{ rolle: 'signalgeber', ort: 'Flur', typ: 'Sirene mit Blitz' }, 'Sirene/Akustik'], [{ rolle: 'signalgeber', ort: 'FBL Zufahrt' }, 'Feuerwehr-Blitzleuchte']]) t(A.artAusImport(x) === a, `Import ${JSON.stringify(x)}`, A.artAusImport(x));
// Ausgang
t(A.schaltAusTyp('BX-REL4') === 'potentialfrei' && A.schaltAusTyp('IQ8FCT') === 'potentialfrei' && A.schaltAusTyp('esserbus-Koppler 4Gr/2Rel') === 'potentialfrei' && A.schaltAusTyp('BX-O2I4') === '' && A.schaltAusTyp() === '', 'Ausgang nur bei Relaismodulen');
t(A.ausgangText({ schalt: '24 V schaltend', kontakt: 'Schließer', ruhe: 'Ruhestrom', ueberw: 'Ja' }) === '24 V schaltend · Schließer · Ruhestrom · überwacht' && A.ausgangText({}) === '', 'ausgangText');
t(A.mitSpannung({ schalt: '12 V schaltend' }) && !A.mitSpannung({ schalt: 'potentialfrei' }) && !A.mitSpannung({}), 'mitSpannung');
t(A.fbfFrage({ art: 'Aufzug' }) && !A.fbfFrage({ art: 'Übertragung Brand' }) && !A.fbfFrage({ art: 'Feuerwehr-Schlüsseldepot' }), 'FBF nur bei Brandfallsteuerungen');
t(A.fehlt({}).join() === 'Auslöser,Ausgang' && A.fehlt({ schalt: 'x' }, true).length === 0 && A.fehlt({ durch: 'a', schalt: 'x' }).length === 0, 'fehlt');
console.log(`steuerarten_test: ${ok} Prüfungen bestanden`); if (nok) { console.log(nok + ' FEHLER'); process.exit(1); }
