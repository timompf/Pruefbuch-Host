// TAB-Profile um Hannover: Zuordnung aus dem Ort, geltende TAB, Profil-Datei (Spec 2026-12-11, A1).
// Aufruf: node tests/tab_test.mjs
import path from 'path'; import fs from 'fs'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const T = await import(pathToFileURL(BASIS + '/web/js/tab.js').href);
const P = JSON.parse(fs.readFileSync(BASIS + '/web/tab.json', 'utf8'));
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const o = (ort, eig) => T.profilAusOrt(ort, P, eig);

// Zuordnung aus dem Ort
for (const [ort, id] of [['Wennigsen (Deister)', 'region-hannover'], ['30974 Wennigsen', 'region-hannover'], ['Hannover-Linden', 'hannover-stadt'], ['Hannover', 'hannover-stadt'],
  ['Neustadt a. Rbge.', 'region-hannover'], ['Neustadt am Rübenberge', 'region-hannover'], ['Burgwedel', 'region-hannover'], ['Bad Pyrmont', 'hameln-pyrmont'], ['Hameln', 'hameln-stadt'],
  ['Stadthagen', 'schaumburg'], ['Bad Münder am Deister', 'hameln-pyrmont'], ['Stadt Peine', 'peine'], ['Winsen (Aller)', 'celle'], ['Hildesheim', 'hildesheim-stadt'], ['Sarstedt', 'hildesheim-lk'],
  ['Lehrte OT Ahlten', 'region-hannover'], ['LAATZEN', 'region-hannover'], ['Nienburg/Weser', 'nienburg']])
  t(o(ort) === id, `Ort ${ort} → ${id}`, o(ort));
t(o('Timbuktu') === null && o('') === null && o(undefined) === null, 'unbekannter oder leerer Ort → null');

// eigene Zuordnung geht vor
t(o('Holzminden', { o_holzminden: { ort: 'Holzminden', tab: 'hameln-pyrmont' } }) === 'hameln-pyrmont', 'eigene Zuordnung: neuer Ort');
t(o('Laatzen', { [T.ortFeld('Laatzen')]: { ort: 'Laatzen', tab: 'keine' } }) === 'keine', 'eigene Zuordnung schaltet den Vorschlag ab');
t(o('Wennigsen (Deister)', { [T.ortFeld('Wennigsen')]: { ort: 'Wennigsen', tab: 'peine' } }) === 'peine', 'eigene Zuordnung greift auch mit Zusatz im Ort');
t(o('Laatzen', { [T.ortFeld('Laatzen')]: null }) === 'region-hannover', 'entfernter eigener Eintrag (null) wird ignoriert');
t(o('Laatzen', { [T.ortFeld('Laatzen')]: { ort: 'Laatzen', tab: 'gibtsnicht' } }) === 'region-hannover', 'eigener Eintrag mit unbekanntem Profil wird ignoriert');
for (const x of ['Bad Münder am Deister', 'Neustadt a. Rbge.', 'Winsen (Aller)', 'Ein sehr langer Ortsname mit vielen Teilen und noch mehr Wörtern'])
  t(/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(T.ortFeld(x)) && T.ortFeld(x).startsWith('o_'), 'ortFeld passt zu FELD_OK: ' + x, T.ortFeld(x));
t(T.ortFeld('Bad Münder') === T.ortFeld('bad münder'), 'ortFeld ohne Groß/Klein');

// geltende TAB
const g = (v, ob, ers, eig) => { const r = T.geltendeTab(v, ob, P, ers, eig); return r.profil.id + '/' + r.quelle; };
t(g({ tab: 'peine' }, { tab: 'celle', ort: 'Hannover' }) === 'peine/vorgang', 'Vorgang vor Objekt');
t(g({}, { tab: 'celle', ort: 'Hannover' }) === 'celle/objekt', 'Objekt vor Ort');
t(g({}, { ort: 'Laatzen' }) === 'region-hannover/ort', 'Vorschlag aus dem Ort');
t(g({}, {}) === 'keine/keine' && g(null, null) === 'keine/keine', 'nichts → keine');
t(g({}, {}, 'Gifhorn') === 'gifhorn/ort', 'Ersatzort (Kunde)');
t(g({}, { ort: 'Holzminden' }, 'Hannover') === 'keine/keine', 'unbekannter Objektort: kein Rückfall auf den Kundenort (Review Important 2)');
t(g({ tab: 'xyz' }, { tab: 'xyz2', ort: 'Laatzen' }) === 'region-hannover/ort', 'unbekannte IDs fallen weiter');
t(g({}, { ort: 'Holzminden' }, '', { o_holzminden: { ort: 'Holzminden', tab: 'celle' } }) === 'celle/ort', 'eigene Zuordnung in geltendeTab');
t(T.profilListe(P)[0].id === 'keine' && T.profilListe(P).length === 15, 'Profilliste: keine zuerst, 15 Profile');

// Datei
const IDS = ['keine', 'hannover-stadt', 'region-hannover', 'schaumburg', 'hameln-pyrmont', 'hameln-stadt', 'peine', 'braunschweig', 'celle', 'gifhorn', 'hildesheim-stadt', 'hildesheim-lk', 'salzgitter', 'wolfsburg', 'nienburg'];
const pid = P.profile.map(x => x.id);
t(IDS.every(i => pid.includes(i)) && new Set(pid).size === pid.length && pid.length === IDS.length, 'alle 15 Profile, eindeutig', pid);
const orte = {}; for (const p of P.profile) for (const x of p.orte || []) { const k = T.ortSchluessel(x); t(!orte[k], 'Ort nur in einem Profil: ' + x, orte[k]); orte[k] = p.id; }
const GR = ['Unterlagen vor Beginn', 'Abnahme', 'Aufschaltung', 'Feuerwehrperipherie', 'Dokumentation an der Anlage'];
const alle = new Set();
for (const p of P.profile) {
  for (const l of ['ibn', 'uebergabe', 'unterweisung']) for (const [gr, id, text] of (p.punkte?.[l] || [])) {
    t(id.startsWith('t_') && /^[A-Za-z][A-Za-z0-9_]{0,36}$/.test(id) && !alle.has(id), 'Punkt-ID ' + id); alle.add(id);
    t(typeof text === 'string' && text.length > 5 && text.length <= 300, 'Punkttext ' + id);
    if (l === 'ibn') t(GR.includes(gr), 'IBN-Gruppe ' + id, gr);
  }
  if (!['keine', 'nienburg'].includes(p.id)) t(p.url && /^https:\/\//.test(p.url) && p.stand, 'Quelle und Stand: ' + p.id);
}
for (const i of ['celle', 'hildesheim-lk', 'wolfsburg', 'hildesheim-stadt', 'hameln-pyrmont', 'hameln-stadt', 'nienburg']) t(!!P.profile.find(x => x.id === i)?.warnung, 'Warnung: ' + i);
t(!P.profile.find(x => x.id === 'region-hannover').warnung, 'Region ohne Warnung');
t(P.profile.find(x => x.id === 'peine').punkte.ibn.some(x => /Einweisung.*Feuerwehr/i.test(x[2])), 'Peine: Einweisungsprotokoll der Feuerwehr');
t(P.profile.find(x => x.id === 'celle').punkte.ibn.some(x => /zwei Sätze/.test(x[2])), 'Celle: zwei Laufkartensätze');

console.log(`TAB-Profile: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
