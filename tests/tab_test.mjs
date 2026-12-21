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

// Postleitzahl (Recherche 11.12.2026): PLZ vor Ort; unklare PLZ fallen auf den Ort zurück
const z = (plz, eig) => T.profilAusPlz(plz, P, eig);
for (const [plz, id] of [['30159', 'hannover-stadt'], ['30657', 'hannover-stadt'], ['30974', 'region-hannover'], ['30669', 'region-hannover'], ['31812', 'hameln-pyrmont'], ['31785', 'hameln-stadt'],
  ['37603', 'holzminden'], ['31655', 'schaumburg'], ['31224', 'peine'], ['38100', 'braunschweig'], ['29221', 'celle'], ['38518', 'gifhorn'], ['31134', 'hildesheim-stadt'], ['31157', 'hildesheim-lk'],
  ['38226', 'salzgitter'], ['38440', 'wolfsburg'], ['31582', 'nienburg']]) t(z(plz)?.id === id, `PLZ ${plz} → ${id}`, z(plz));
t(z('30669').hinweis && /Langenhagen/.test(z('30669').hinweis), 'PLZ 30669: Hinweis Flughafen = Langenhagen');
t(z('31139') === null && z('31141') === null && T.plzPruefen('31139', P), 'unklare PLZ (Hildesheim/Diekholzen): keine Zuordnung, Hinweis');
t(z('12345') === null && z('') === null && z('3097') === null, 'unbekannte oder ungültige PLZ → null');
t(z('30974', { p_30974: { plz: '30974', tab: 'peine' } })?.id === 'peine', 'eigene PLZ-Zuordnung geht vor');
t(z('30974', { p_30974: null })?.id === 'region-hannover', 'entfernte eigene PLZ-Zuordnung');
t(T.ortFeld('30974') === 'p_30974' && T.ortFeld(' 30974 ') === 'p_30974', 'Feld der eigenen Zuordnung: PLZ → p_<plz>');
t(o('Isernhagen-Süd') === 'hannover-stadt' && o('Hannover-Flughafen') === 'region-hannover', 'Namensfallen Isernhagen-Süd (Hannover) und Hannover-Flughafen (Langenhagen)');
const gp = (v, ob, ers, eig) => { const r = T.geltendeTab(v, ob, P, ers, eig); return r.profil.id + '/' + r.quelle; };
t(gp({}, { plz: '30657', ort: 'Isernhagen' }) === 'hannover-stadt/plz', 'PLZ vor Ort');
t(gp({}, { plz: '31139', ort: 'Diekholzen' }) === 'hildesheim-lk/ort', 'unklare PLZ: Ort entscheidet');
t(gp({ tab: 'celle' }, { plz: '30657' }) === 'celle/vorgang' && gp({}, { tab: 'celle', plz: '30657' }) === 'celle/objekt', 'manuelle Wahl geht vor');
t(gp({}, {}, { plz: '31224', ort: 'Peine' }) === 'peine/plz', 'Objekt ohne Adresse: PLZ des Kunden');
t(gp({}, { plz: '30974', ort: 'Wennigsen' }, null, { o_wennigsen: { ort: 'Wennigsen', tab: 'peine' } }) === 'peine/ort', 'eigene Ortszuordnung geht der mitgelieferten PLZ vor');
t(gp({}, { plz: '30974', ort: 'Wennigsen' }, null, { o_wennigsen: { ort: 'Wennigsen', tab: 'peine' }, p_30974: { plz: '30974', tab: 'celle' } }) === 'celle/plz', 'eigene PLZ vor eigenem Ort');
// geltende TAB
const g = (v, ob, ers, eig) => { const r = T.geltendeTab(v, ob, P, ers, eig); return r.profil.id + '/' + r.quelle; };
t(g({ tab: 'peine' }, { tab: 'celle', ort: 'Hannover' }) === 'peine/vorgang', 'Vorgang vor Objekt');
t(g({}, { tab: 'celle', ort: 'Hannover' }) === 'celle/objekt', 'Objekt vor Ort');
t(g({}, { ort: 'Laatzen' }) === 'region-hannover/ort', 'Vorschlag aus dem Ort');
t(g({}, {}) === 'keine/keine' && g(null, null) === 'keine/keine', 'nichts → keine');
t(g({}, {}, { ort: 'Gifhorn' }) === 'gifhorn/ort', 'Ersatzort (Kunde)');
t(g({}, { ort: 'Timbuktu' }, { ort: 'Hannover' }) === 'keine/keine', 'unbekannter Objektort: kein Rückfall auf den Kundenort (Review Important 2)');
t(g({ tab: 'xyz' }, { tab: 'xyz2', ort: 'Laatzen' }) === 'region-hannover/ort', 'unbekannte IDs fallen weiter');
t(g({}, { ort: 'Holzminden' }, null, { o_holzminden: { ort: 'Holzminden', tab: 'celle' } }) === 'celle/ort', 'eigene Zuordnung in geltendeTab');
t(T.profilListe(P)[0].id === 'keine' && T.profilListe(P).length === 16, 'Profilliste: keine zuerst, 16 Profile');

// Datei
const IDS = ['holzminden', 'keine', 'hannover-stadt', 'region-hannover', 'schaumburg', 'hameln-pyrmont', 'hameln-stadt', 'peine', 'braunschweig', 'celle', 'gifhorn', 'hildesheim-stadt', 'hildesheim-lk', 'salzgitter', 'wolfsburg', 'nienburg'];
const pid = P.profile.map(x => x.id);
t(IDS.every(i => pid.includes(i)) && new Set(pid).size === pid.length && pid.length === IDS.length, 'alle 16 Profile, eindeutig', pid);
{ const PL = {}; for (const p of P.profile) for (const x of p.plz || []) { t(/^\d{5}$/.test(x) && !PL[x], 'PLZ nur in einem Profil: ' + x, PL[x]); PL[x] = p.id; } t(Object.keys(PL).length > 250, 'über 250 PLZ hinterlegt', Object.keys(PL).length); }
const orte = {}; for (const p of P.profile) for (const x of p.orte || []) { const k = T.ortSchluessel(x); t(!orte[k], 'Ort nur in einem Profil: ' + x, orte[k]); orte[k] = p.id; }
// Auftrag 20.12.2026: TAB-Punkte, die einen allgemeinen Punkt nur genauer fassen, nennen ihn als Ziel ({ ziel, alt }) und werden dort zusammengeführt
const CL = await import(pathToFileURL(BASIS + '/web/js/checklisten.js').href), KAT = JSON.parse(fs.readFileSync(BASIS + '/web/katalog.json', 'utf8'));
const GR = CL.IBN_BMA_GRUPPEN, GRUND = { ibn: CL.ibnGrundliste(KAT.ibn.BMA), uebergabe: CL.VORGABE.uebergabe.bma, unterweisung: CL.VORGABE.unterweisung.bma };
const alle = new Set();
for (const p of P.profile) {
  t(!Object.keys(p.ersetzt || {}).length, 'keine alten Textersetzungen (ersetzt) mehr: ' + p.id);
  for (const l of ['ibn', 'uebergabe', 'unterweisung']) { const ziele = new Set(); for (const [gr, id, text, o] of (p.punkte?.[l] || [])) {
    t(id.startsWith('t_') && /^[A-Za-z][A-Za-z0-9_]{0,36}$/.test(id) && !alle.has(id), 'Punkt-ID ' + id); alle.add(id);
    for (const a of o?.alt || []) { t(a.startsWith('t_') && !alle.has(a), 'alte Kennung ' + a); alle.add(a); }
    t(typeof text === 'string' && text.length > 5 && text.length <= 300, 'Punkttext ' + id);
    if (l === 'ibn') t(GR.includes(gr), 'IBN-Gruppe ' + id, gr);
    if (o?.ziel) { const z = GRUND[l].find(g => g.punkte.some(x => x.id === o.ziel)); t(!!z && z.gruppe === gr && !ziele.has(o.ziel), 'Ziel vorhanden, in derselben Gruppe, je Profil einmal: ' + id, [o.ziel, z?.gruppe, gr]); ziele.add(o.ziel); }
  } }
  if (!['keine', 'nienburg'].includes(p.id)) t(p.url && /^https:\/\//.test(p.url) && p.stand, 'Quelle und Stand: ' + p.id);
}
for (const i of ['celle', 'hildesheim-lk', 'wolfsburg', 'hildesheim-stadt', 'hameln-pyrmont', 'hameln-stadt', 'nienburg']) t(!!P.profile.find(x => x.id === i)?.warnung, 'Warnung: ' + i);
t(!P.profile.find(x => x.id === 'region-hannover').warnung, 'Region ohne Warnung');
t(P.profile.find(x => x.id === 'peine').punkte.ibn.some(x => /Einweisung.*Feuerwehr/i.test(x[2])), 'Peine: Einweisungsprotokoll der Feuerwehr');
t(P.profile.find(x => x.id === 'celle').punkte.ibn.some(x => /zwei Sätze/.test(x[2])), 'Celle: zwei Laufkartensätze');

console.log(`TAB-Profile: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
