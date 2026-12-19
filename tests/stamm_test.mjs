// Stammdaten 1.8.0 (Spec Teil A): Kunde↔Objekt n:m mit Rolle, Vertrags- und Auftragskunde, Umstellung. Aufruf: node tests/stamm_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const S = await import(pathToFileURL(BASIS + '/web/js/stamm.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const o = { id: 'o1', ...S.verbindung('k1', { rolle: 'Hausverwaltung', protokolle: true }), ...S.verbindung('k2', { rolle: 'Eigentümer', protokolle: false }), ...S.loesen('k3') };
t(S.kundenDesObjekts(o).map(x => x.kunde).join() === 'k2,k1', 'Rollenreihenfolge, gelöste übersprungen', S.kundenDesObjekts(o));
t(S.kundenDesObjekts({ id: 'o2', kunde: 'k9' })[0].rolle === 'Betreiber' && S.kundenDesObjekts({ id: 'o2', kunde: 'k9' })[0].protokolle === true, 'Altdaten lesbar');
t(JSON.stringify(S.verbindung('k1', { rolle: '  Bauherr ' })) === '{"kr_k1":{"kunde":"k1","rolle":"Bauherr","protokolle":false}}', 'freie Rolle', S.verbindung('k1', { rolle: '  Bauherr ' }));
t(S.verbindung('k1', { rolle: 'Betreiber' }).kr_k1.protokolle === true && S.verbindung('k1', {}).kr_k1.rolle === 'Sonstiges', 'Vorbelegung Protokolle, leere Rolle');
t(S.verbindung('k1', { rolle: 'x'.repeat(80) }).kr_k1.rolle.length === 60, 'Rolle gekürzt');
const lang = 'K-Ä.' + 'z'.repeat(60), v = S.verbindung(lang, { rolle: 'Mieter' }), key = Object.keys(v)[0];
t(/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(key) && v[key].kunde === lang && S.kundenDesObjekts(v)[0].kunde === lang, 'Feldname gültig auch bei fremder Kennung', key);
t(Object.keys(S.loesen(lang))[0] === key, 'lösen trifft dasselbe Feld');
t(S.objekteDesKunden('k1', [o, { id: 'o9', kunde: 'k1' }, { id: 'o8' }]).map(x => x.objekt.id).join() === 'o1,o9', 'Objekte des Kunden');
const A = [{ id: 'a1', kunde: 'k5', objekt: 'o1' }, { id: 'a2', kunde: 'k1', objekt: 'oX' }, { id: 'a3', objekt: 'oY' }];
t(S.anlagenDesKunden('k1', A, [o]).map(a => a.id).join() === 'a1,a2', 'Vertrag oder Objekt');
t(S.vertragskunde(A[0]) === 'k5' && S.vertragskunde(A[2]) === '', 'Vertragskunde');
const av = id => A.find(a => a.id === id);
t(S.auftragskunde({ kunde: 'k7', anlagen: ['a1'] }, av) === 'k7' && S.auftragskunde({ anlage: 'a1' }, av) === 'k5' && S.auftragskunde({ anlagen: [] }, av) === '', 'Auftragskunde');
const ov = id => ({ o1: o })[id];
t(S.kundeFuerDokument({ art: 'Wartung', anlage: A[0], auftrag: { kunde: 'k7' } }, ov) === 'k5', 'Wartung: Vertragskunde');
t(S.kundeFuerDokument({ art: 'errichtung', anlage: A[0], auftrag: { kunde: 'k7' } }, ov) === 'k7', 'Auftragskunde');
t(S.kundeFuerDokument({ art: 'errichtung', anlage: A[0], auftrag: {} }, ov) === 'k5', 'sonst Vertragskunde');
t(S.kundeFuerDokument({ art: 'errichtung', anlage: A[2], auftrag: {} }, id => ({ oY: S.verbindung('k4', { rolle: 'Mieter' }) })[id]) === 'k4', 'Objektkunde zuletzt');
t(S.kundeFuerDokument({ art: 'Inspektion', anlage: A[2] }, () => null) === '', 'nichts → leer');
t(S.protokollKunden(o).join() === 'k1', 'Protokoll-Kunden');
t(JSON.stringify(S.objektUmstellen({ kunde: 'k1' })) === '{"kr_k1":{"kunde":"k1","rolle":"Betreiber","protokolle":true},"kunde":null}', 'Umstellung Objekt', S.objektUmstellen({ kunde: 'k1' }));
t(S.objektUmstellen({ ...S.verbindung('k1') }) === null && S.objektUmstellen({}) === null, 'nichts umzustellen');
t(JSON.stringify(S.objektUmstellen({ kunde: 'k1', ...S.verbindung('k1', { rolle: 'Mieter' }) })) === '{"kunde":null}', 'vorhandene Verbindung bleibt');
t(S.anlageUmstellen({ kunde: '' }, { kunde: 'k1' }).kunde === 'k1' && S.anlageUmstellen({ kunde: 'k2' }, { kunde: 'k1' }) === null && S.anlageUmstellen({}, null) === null, 'Umstellung Anlage');
const au = S.auftragUmstellen({ ansprechpartner: 'Herr Meier' });
t(au.kontakte[0].name === 'Herr Meier' && au.kontakte[0].funktion === '' && au.ansprechpartner === null && S.auftragUmstellen({ kontakte: [] }) === null && S.auftragUmstellen({ ansprechpartner: '  ' }) === null, 'Umstellung Auftrag');
t(S.kontaktFunktion({ position: 'PL' }) === 'PL' && S.kontaktFunktion({ funktion: 'HT', position: 'PL' }) === 'HT' && S.kontaktFunktion({}) === '', 'Funktion');
t(S.ROLLEN.join() === 'Eigentümer,Betreiber,Hausverwaltung,Mieter,Sonstiges' && S.PROTOKOLL_VORGABE.join() === 'Betreiber,Hausverwaltung', 'Listen');
// Befunde Teil E (18.12.2026), E3: die Suche der Übersicht findet auch Ansprechpartner, Telefon, Kundenanschrift, weitere Kunden des Objekts und Hinweise
const st = S.suchtextAnlage({ typ: 'Brandmeldeanlage',
  anlage: { bez: 'BMZ Halle', anr: '4711', techniker: 'Ada Admin', hersteller: 'Hekatron', modell: 'Integral', standort: 'Pförtnerloge EG' },
  objekt: { name: 'Musterbau Halle', strasse: 'Werkweg 5', plz: '30159', ort: 'Hannover', notiz: 'Schlüssel beim Pförtner', hname: 'Herr Alt', htel: '0511 77-88',
    kontakte: [{ name: 'Herr Krause', funktion: 'Hausmeister', telefon: '0511 12 34-56', email: 'krause@musterbau.example' }] },
  kunde: { name: 'Musterbau GmbH', nr: '1001', strasse: 'Hauptstr. 1', plz: '30159', ort: 'Hannover', notiz: 'Rechnung mit Bestellnummer',
    kontakte: [{ name: 'Petra Projekt', firma: 'Elektro Nord GmbH', funktion: 'Projektleiterin', daten: [{ art: 'Mobil', wert: '0171 5550101' }, { art: 'E-Mail', wert: 'pp@elektro-nord.example' }] }] },
  kunden: [{ name: 'Musterbau GmbH', nr: '1001' }, { name: 'Hausverwaltung Nordstadt', nr: '1003' }] });
for (const w of ['Musterbau GmbH', '1001', 'Musterbau Halle', 'Werkweg 5', '30159 Hannover', 'BMZ Halle', '4711', 'Ada Admin', 'Brandmeldeanlage', 'Hekatron', 'Integral', 'Pförtnerloge EG',
  'Herr Krause', 'Hausmeister', '0511 12 34-56', '0511123456', 'krause@musterbau.example', 'Herr Alt', '05117788', 'Hauptstr. 1', 'Schlüssel beim Pförtner', 'Rechnung mit Bestellnummer',
  'Petra Projekt', 'Elektro Nord GmbH', 'Projektleiterin', '01715550101', 'pp@elektro-nord.example', 'Hausverwaltung Nordstadt', '1003'])
  t(st.includes(w), 'Suchtext enthält ' + w, st);
t(['0511 99 88-77', '0511998877', 'zentrale@stadtwerke.example'].every(w => S.suchtextAnlage({ anlage: { bez: 'X' }, kunde: { name: 'K', telefon: '0511 99 88-77', email: 'zentrale@stadtwerke.example' } }).includes(w)), 'Suchtext enthält Telefon und E-Mail des Kunden (Teil E, E9)');
t(typeof S.suchtextAnlage({ anlage: {} }) === 'string' && !/undefined|null|\[object/.test(S.suchtextAnlage({ anlage: { bez: 'X' }, objekt: null, kunde: null })), 'Suchtext ohne Objekt und Kunde bleibt sauber', S.suchtextAnlage({ anlage: { bez: 'X' } }));
t(!S.suchtextAnlage({ anlage: { bez: 'X' }, objekt: { kontakte: [{ name: 'A', telefon: null }, null] }, kunde: { kontakte: [{ name: 'B' }] } }).includes('undefined'), 'Suchtext mit lückenhaften Ansprechpartnern');
console.log(`${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
