// Tests der Übernahme eines Kundenlisten-Imports (Node, ohne Browser): node tests/import_uebernahme_test.mjs
// Änderungsliste (aenderungenAus, rein) und Anwenden über einen austauschbaren Speicher (anwenden) – ganz oder gar nicht, mit Rücksetzen.
// Geprüft auch gegen die echten Hilfen aus speicher.js (schnappschuss, zuruecksetzen, verwerfeNeu), ohne IndexedDB.
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
import { kundenPlanen } from '../web/js/kundenplan.js';
import { aenderungenAus, WAHL_KUNDE } from '../web/js/importaenderungen.js';
import { anwenden, FEHLER_STAND } from '../web/js/importuebernahme.js';
import { speicherNeu, zustand } from './helfer/speicher.mjs';
import * as ST from '../web/js/stamm.js';

const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let ok = 0, nok = 0;
const pruefe = (b, t, x) => { if (b) ok++; else { nok++; console.log('FEHLER:', t, x === undefined ? '' : JSON.stringify(x)); } };
const H = ['Kunde', 'KdName', 'Ort/PlZ', 'Straße', 'Kunden-Nr.', 'Zone', 'Wt-Intervall', 'Typ', 'AdName', 'Standort-Str.', 'Standort-Ort', 'Techniker', 'Vertrag', 'Zeit pro Jahr', 'Zeit pro Wartung', 'Anlagennummer', 'Fabrikat', 'Typ'];
const z = (name, nr, bez, o = {}) => [o.kz || '', name, o.ort ?? '30159 Hannover', o.str ?? 'Weg 1', nr, o.zone || '', o.wint ?? '', o.typ ?? 'Brandmeldeanlage', bez, o.sstr || '', o.sort || '', o.tech || '', o.vertrag || '', o.wzj ?? '', o.wz ?? '', o.anr || '', o.fab || '', o.ztyp || ''];
const TYPEN = { BMA: { name: 'Brandmeldeanlage', kurz: 'BMA' }, EMA: { name: 'Einbruchmeldeanlage', kurz: 'EMA' }, RWA: { name: 'RWA-Anlage', kurz: 'RWA' }, SIBE: { name: 'Sicherheitsbeleuchtung', kurz: 'SIBE' } };
const VERTRAEGE = ['Basis', 'Premium', 'Kein Wartungsvertrag'];
const BENUTZER = [{ name: 'Jörg Müller', kuerzel: 'JM' }, { name: 'Anna Fischer', kuerzel: 'AF' }];
const OHNE = 'Kein Wartungsvertrag';
const klon = x => JSON.parse(JSON.stringify(x));

// ---------- In-Memory-Speicher mit demselben Vertrag wie der Adapter über speicher.js (gemeinsam mit dem Simulator: tests/helfer/speicher.mjs)
/** Bestand für kundenPlanen wie dbStand() in kundenimport.js */
const dbAus = (s, typen = TYPEN) => ({
  kunden: s.alle('kunde'), objekte: s.alle('objekt').map(o => ({ ...o, kunden: ST.kundenDesObjekts(o).map(v => v.kunde) })), anlagen: s.alle('anlage').map(a => ({ ...a, ehemalig: !!a.ehemalig, gekuendigt: a.gekuendigt || null })),
  benutzer: BENUTZER, vertraege: VERTRAEGE, hersteller: [], typen: { ...typen, ...((s.hol('katalog') || {}).typen || {}) },
});
let zaehler = 0;
const ctxFuer = (s, x = {}) => ({ hol: s.hol, alle: s.alle, uid: art => `${art[0]}${++zaehler}`, datei: 'liste.xlsx', datum: '2026-12-06', zeit: '2026-12-06T10:00:00.000Z', von: 'Anna Admin',
  typen: { ...TYPEN, ...((s.hol('katalog') || {}).typen || {}) }, eigenerTyp: name => ({ name, kurz: name.slice(0, 12), eigen: true, bloecke: [] }), darfTypen: true, protokoll: false, ...x });
const wahlStandard = (P, x = {}) => ({ aus: new Set(), rueckfragen: {}, kuendigen: new Set(), aenderungAus: new Set(), ...x });
const planen = (s, rows, opt = {}) => kundenPlanen([H, ...rows], { einheit: 'min', ...opt }, dbAus(s));
/** planen + Änderungsliste + anwenden */
function importiere(s, rows, { opt = {}, wahl = {}, ctx = {} } = {}) {
  const P = planen(s, rows, opt), A = aenderungenAus(P, wahlStandard(P, wahl), ctxFuer(s, ctx));
  return { P, A, r: anwenden(A.ops, s, { stand: A.stand }) };
}
const anlagenVon = (s, kid) => ST.anlagenDesKunden(kid, s.alle('anlage'), s.alle('objekt'));   // 1.8.0: Vertragskunde oder über Objekt verbunden

// ---------- 1.8.0 Kundenliste mit Lücken (Vorgabe Auftraggeber): leere Angaben werden weggelassen, die Zeile legt trotzdem Kunde, Objekt und Anlage an
{
  const s = speicherNeu();
  const { r } = importiere(s, [
    z('Lücke Ort GmbH', '7101', 'Halle', { ort: '', str: '' }),
    z('Lücke Objekt AG', '7102', '  ', { tech: '', vertrag: '' }),
    z('Lücke Zeit KG', '7103', 'Werk', { wint: '', wzj: '', wz: '', anr: '' })]);
  pruefe(r.ok && s.alle('kunde').length === 3 && s.alle('objekt').length === 3 && s.alle('anlage').length === 3, '1.8.0: drei Zeilen mit Lücken → drei Kunden, Objekte, Anlagen', [s.alle('kunde').length, s.alle('objekt').length, s.alle('anlage').length]);
  pruefe(s.alle('anlage').every(a => a.kunde && ST.verbunden(s.hol(a.objekt), a.kunde)), '1.8.0: jede Anlage mit Vertragskunde, Objekt mit dem Kunden verbunden');
  pruefe(s.alle('objekt').some(o => o.name === 'Lücke Objekt AG'), '1.8.0: fehlende Objektbezeichnung → Kundenname');
}
// ---------- 1. Neue Kunden/Objekte/Anlagen entstehen; neuer eigener Typ; IDs aus dem eingespeisten Erzeuger
{
  const s = speicherNeu();
  const { A, r } = importiere(s, [
    z('Alpha GmbH', '100', 'Haus A', { wint: '12', wzj: '120', tech: 'MUELLER JOERG', vertrag: 'Basis', anr: '10357', fab: 'Esser', ztyp: 'IQ8' }),
    z('Beta AG', '200', 'Werk', { str: 'Ring 2', typ: 'BMA, Videoüberwachung', anr: '20001', vertrag: 'Premium' })]);
  pruefe(r.ok, 'Import 1 ok', r);
  pruefe(s.alle('kunde').length === 2 && s.alle('objekt').length === 2 && s.alle('anlage').length === 3, 'zwei Kunden, zwei Objekte, drei Anlagen', [s.alle('kunde').length, s.alle('objekt').length, s.alle('anlage').length]);
  { const kA = s.alle('kunde').find(k => k.name === 'Alpha GmbH'), oA = s.alle('objekt').find(o => o.name === 'Haus A'), aA = s.alle('anlage').find(a => a.anr === '10357');
    pruefe(ST.kundenDesObjekts(oA)[0]?.kunde === kA.id && ST.kundenDesObjekts(oA)[0]?.rolle === 'Betreiber' && !oA.kunde && aA.kunde === kA.id, '1.8.0: neues Objekt mit Verbindung (Betreiber), neue Anlage mit Vertragskunde', [oA, aA.kunde]); }
  pruefe(A.ops.every(o => o.op === 'neu' || o.id === 'katalog'), 'nur neue Datensätze (und Katalog)', A.ops.map(o => o.op + ':' + o.art));
  pruefe(A.ops.every(o => o.op && o.art && o.id && o.felder && typeof o.grund === 'string'), 'op-Format {op, art, id, felder, grund}');
  const kat = s.hol('katalog');
  const xk = Object.keys(kat?.typen || {})[0];
  pruefe(xk && kat.typen[xk].name === 'Videoüberwachung' && kat.typen[xk].eigen, 'eigener Anlagentyp im Katalog', kat);
  const alpha = s.alle('kunde').find(k => k.name === 'Alpha GmbH'), aA = anlagenVon(s, alpha.id)[0];
  pruefe(alpha.nr === '100' && alpha.strasse === 'Weg 1' && alpha.plz === '30159' && alpha.ort === 'Hannover', 'Kunde mit Anschrift', alpha);
  pruefe(aA.anr === '10357' && aA.bez === 'BMA 10357' && aA.techniker === 'Jörg Müller' && aA.vertrag === 'Basis' && aA.zeit === 2 && aA.hersteller === 'Esser' && aA.modell === 'IQ8'
    && JSON.stringify({ ...aA.importiert, fp: undefined }) === JSON.stringify({ datei: 'liste.xlsx', datum: '2026-12-06', zeile: 2 }) && /^[0-9a-z]+$/.test(aA.importiert.fp || ''), 'Anlage mit Feldern und importiert {datei, datum, zeile, fp (Runde 5: Inhalts-Fingerabdruck)}', aA);
  const vid = s.alle('anlage').find(a => a.typ === xk);
  pruefe(vid && vid.bez === 'Videoüberwac' && vid.anr === '' , 'Bezeichnung der Anlage aus dem Kürzel des neuen Typs', vid);
  pruefe(JSON.stringify(r.zahlen) === JSON.stringify({ ...r.zahlen, kundenNeu: 2, objekteNeu: 2, anlagenNeu: 3, typen: 1, kundenGeaendert: 0, anlagenGeaendert: 0 }), 'zahlen = geschriebene Datensätze', r.zahlen);
  pruefe(JSON.stringify(A.zahlen) === JSON.stringify(r.zahlen), 'vorhergesagte Zahlen = geschriebene', [A.zahlen, r.zahlen]);
  pruefe(s.alle('kunde').every(k => /^k\d+$/.test(k.id)) && s.alle('anlage').every(a => /^a\d+$/.test(a.id)), 'Kennungen aus dem eingespeisten uid');
  // 2. zweimal dieselbe Liste → zweites Mal keine Änderungen
  const vorher = zustand(s);
  const P2 = planen(s, [
    z('Alpha GmbH', '100', 'Haus A', { wint: '12', wzj: '120', tech: 'MUELLER JOERG', vertrag: 'Basis', anr: '10357', fab: 'Esser', ztyp: 'IQ8' }),
    z('Beta AG', '200', 'Werk', { str: 'Ring 2', typ: 'BMA, Videoüberwachung', anr: '20001', vertrag: 'Premium' })]);
  const A2 = aenderungenAus(P2, wahlStandard(P2), ctxFuer(s, { protokoll: true }));
  pruefe(A2.ops.length === 1 && A2.ops[0].art === 'einstellung' && A2.ops[0].id === 'importlog' && A2.ops[0].protokoll, 'Wiederholung derselben Liste: keine Daten-ops, nur das Importprotokoll (Spec 4.8)', A2.ops.map(o => [o.op, o.art, o.id, o.felder]));
  pruefe(Object.values(A2.zahlen).every(n => n === 0), 'Wiederholung: alle Zahlen 0', A2.zahlen);
  const sP = speicherNeu([...s.recs.values()].map(r => ({ ...r, d: r.d })));
  const rP = anwenden(A2.ops, sP, { stand: A2.stand }), logP = sP.hol('importlog')?.liste;
  pruefe(rP.ok && logP?.length === 1 && logP[0].datei === 'liste.xlsx' && Object.values(logP[0].zahlen).every(n => n === 0), 'Import ohne Datenänderung: Protokolleintrag mit Zahlen 0', logP);
  // dieselbe Änderungsliste ein zweites Mal anwenden → abgelehnt, nichts geschrieben
  const r3 = anwenden(A.ops, s, { stand: A.stand });
  pruefe(!r3.ok && r3.fehler === FEHLER_STAND && zustand(s) === vorher, 'gleiche Änderungsliste zweimal: abgelehnt, nichts geschrieben', r3);
}

// ---------- 3. Vorhandene nur geändert; importiert.zuletzt; Objekt nach Name wiederverwendet; nichts gelöscht
{
  const s = speicherNeu([
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', nrs: [], kz: '', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', zone: '' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '10357', bez: 'BMA 10357', techniker: 'Anna Fischer', vertrag: 'Basis', soll: [true, true, true, true], zeit: 2, importiert: { datei: 'alt.xlsx', datum: '2026-01-01', zeile: 2 } } },
    { id: 'a9', art: 'anlage', d: { objekt: 'o1', typ: 'RWA', anr: '', bez: 'RWA', vertrag: 'Basis' } }]);
  const ids = [...s.recs.keys()];
  const { A, r } = importiere(s, [z('Alpha GmbH', '100', 'Haus A', { tech: 'MUELLER JOERG', wzj: '120', anr: '10357', zone: '7' }), z('Alpha GmbH', '100', 'haus a.', { typ: 'EMA', anr: '30001' })]);
  pruefe(r.ok, 'Import 3 ok', r);
  pruefe(s.alle('kunde').length === 1 && s.alle('objekt').length === 1, 'kein neuer Kunde, Objekt „haus a.“ = „Haus A“ wiederverwendet', s.alle('objekt'));
  const a1 = s.hol('a1');
  pruefe(a1.techniker === 'Jörg Müller' && a1.importiert.datei === 'alt.xlsx' && JSON.stringify({ ...a1.importiert.zuletzt, fp: undefined }) === JSON.stringify({ datei: 'liste.xlsx', datum: '2026-12-06', zeile: 2 }) && !!a1.importiert.zuletzt.fp, 'vorhandene Anlage geändert, importiert.zuletzt ergänzt (mit fp, Runde 5)', a1);
  pruefe(s.hol('o1').zone === '7', 'Zone am vorhandenen Objekt', s.hol('o1'));
  pruefe(A.ops.filter(o => o.op === 'aendern').map(o => o.id).sort().join() === 'a1,o1', 'geändert nur a1 und o1', A.ops.map(o => o.op + ':' + o.id));
  pruefe(Object.keys(A.stand).sort().join() === 'a1,k1,o1', 'stand: berührte und vorausgesetzte Datensätze (Kunde, Objekt, Anlage)', A.stand);
  pruefe(ids.every(id => s.hol(id)), 'nichts aus dem Bestand gelöscht');
  pruefe(r.zahlen.anlagenGeaendert === 1 && r.zahlen.objekteGeaendert === 1 && r.zahlen.anlagenNeu === 1 && r.zahlen.objekteNeu === 0 && r.zahlen.kundenNeu === 0, 'zahlen bei Änderungen', r.zahlen);
}

// ---------- 4. Anschriften: vorhandene nie geändert, leere ergänzt (abwählbar); Schutz auch bei manipuliertem Plan
{
  const start = [
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', nrs: [], kz: '', strasse: 'Weg 1', plz: '', ort: '' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', zone: '' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '10357', vertrag: 'Basis' } }];
  let s = speicherNeu(start);
  const rows = [z('Alpha GmbH', '100', 'Haus A', { anr: '10357', sstr: 'Weg 1', sort: '30159 Hannover' })];
  const { r } = importiere(s, rows);
  const k = s.hol('k1');
  pruefe(r.ok && k.strasse === 'Weg 1' && k.plz === '30159' && k.ort === 'Hannover', 'leere Kundenanschrift ergänzt, Straße unverändert', k);
  s = speicherNeu(start);
  const P = planen(s, rows);
  importiere(s, rows, { wahl: { aenderungAus: new Set([`${P.zeilen[0].zeile}|${WAHL_KUNDE}|kadr`]) } });
  pruefe(s.hol('k1').plz === '', 'Ergänzung der Anschrift abwählbar', s.hol('k1'));
  // manipulierter Plan: Änderung einer vorhandenen Anschrift darf nie als op entstehen
  s = speicherNeu(start);
  const P2 = planen(s, rows), z0 = P2.zeilen[0];
  z0.kdiff.push({ k: 'kadr', feld: 'Kundenanschrift', wert: { strasse: 'Andere Str. 9', plz: '99999', ort: 'Anderswo' }, art: 'ergaenzt' });
  z0.ob[0].diff.push({ k: 'oadr', feld: 'Objektanschrift', wert: { strasse: 'Andere Str. 9', plz: '99999', ort: 'Anderswo' }, ziel: 'objekt', art: 'ergaenzt' });
  const A2 = aenderungenAus(P2, wahlStandard(P2), ctxFuer(s));
  const adrOps = A2.ops.filter(o => (o.art === 'kunde' || o.art === 'objekt') && o.op === 'aendern');
  pruefe(adrOps.every(o => o.felder.strasse === undefined || o.felder.strasse === 'Weg 1'), 'Straße (vorhanden) nie geändert', adrOps);
  pruefe(!A2.ops.some(o => o.id === 'o1' && ['strasse', 'plz', 'ort'].some(f => f in o.felder)), 'vorhandene Objektanschrift nie geändert', A2.ops);
  const kOp = A2.ops.find(o => o.id === 'k1');
  pruefe(!kOp || !['strasse', 'plz', 'ort'].some(f => f in kOp.felder), 'vorhandene Anschrift weicht ab: alle drei Anschriftsfelder verworfen (keine Mischanschrift)', kOp);
  // teilweise befüllte Anschrift, eine abweichende Angabe (PLZ) → auch die sonst ergänzbare Angabe (Ort) wird nicht geschrieben
  s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: '' } }, ...start.slice(1)]);
  const P3 = planen(s, rows), z3 = P3.zeilen[0];
  z3.kdiff = [{ k: 'kadr', feld: 'Kundenanschrift', wert: { strasse: 'Weg 1', plz: '30160', ort: 'Hannover' }, art: 'ergaenzt' }];
  z3.ob[0].diff.push({ k: 'oadr', feld: 'Objektanschrift', wert: { strasse: 'Weg 1', plz: '30159', ort: 'Linden' }, ziel: 'objekt', art: 'ergaenzt' });
  const A3 = aenderungenAus(P3, wahlStandard(P3), ctxFuer(s)), k3 = A3.ops.find(o => o.id === 'k1'), o3 = A3.ops.find(o => o.id === 'o1');
  pruefe((!k3 || !['strasse', 'plz', 'ort'].some(f => f in k3.felder)) && (!o3 || !['strasse', 'plz', 'ort'].some(f => f in o3.felder)), 'eine Angabe weicht ab: keine der drei Angaben geschrieben (Kunde und Objekt)', [k3, o3]);
  // gleiche Angaben + leere ergänzen bleibt erlaubt
  z3.kdiff = [{ k: 'kadr', feld: 'Kundenanschrift', wert: { strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }, art: 'ergaenzt' }];
  const k4 = aenderungenAus(P3, wahlStandard(P3), ctxFuer(s)).ops.find(o => o.id === 'k1');
  pruefe(k4 && k4.felder.ort === 'Hannover' && k4.felder.plz === '30159', 'gleiche Angaben, leerer Ort: Ort ergänzt', k4);
  // Widerspruch in der Anschrift → Klärungsfall, Anschrift bleibt
  s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }]);
  const vor = s.hol('k1');
  const x = importiere(s, [z('Alpha GmbH', '100', 'Haus A', { str: 'Markt 5', ort: '31134 Hildesheim' })], { opt: {} });
  pruefe(x.r.ok && JSON.stringify(s.hol('k1')) === JSON.stringify(vor) && s.alle('klaerung').length === 1, 'Anschrift-Widerspruch: Klärungsfall, Kunde unverändert', s.alle('klaerung'));
}

// ---------- 5. Fehler bei op 7 von 10 (Speicher wirft) → alles zurück, Bestand identisch (auch „dirty“), neue Datensätze spurlos weg
{
  const s = speicherNeu([
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', nrs: [], kz: '', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }, dirty: { name: 1 } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A', zone: '' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '1', techniker: 'Anna Fischer', vertrag: 'Basis' }, dirty: { vertrag: 1 } },
    { id: 'a2', art: 'anlage', d: { objekt: 'o1', typ: 'EMA', anr: '2', techniker: 'Anna Fischer', vertrag: 'Basis' } },
    { id: 'a3', art: 'anlage', d: { objekt: 'o1', typ: 'RWA', anr: '3', techniker: 'Anna Fischer', vertrag: 'Basis' } }]);
  const rows = [z('Alpha GmbH', '100', 'Haus A', { kz: 'ALPHA', anr: '1', tech: 'JM' }), z('Alpha GmbH', '100', 'Haus A', { typ: 'EMA', anr: '2', tech: 'JM' }), z('Alpha GmbH', '100', 'Haus A', { typ: 'RWA', anr: '3', tech: 'JM' }),
    z('Gamma KG', '300', 'Halle', { anr: '4' }), z('Delta OHG', '400', 'Lager', { str: 'Allee 3', anr: '5' })];
  const P = planen(s, rows), A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(A.ops.length === 10, 'Plan mit 10 Änderungen', A.ops.map(o => o.op + ':' + o.art + ':' + o.id));
  const vorher = zustand(s);
  s.wirfBei = 7;
  const r = anwenden(A.ops, s, { stand: A.stand });
  pruefe(!r.ok && /Speicher voll/.test(r.fehler) && /nichts/.test(r.fehler), 'Fehler gemeldet', r);
  pruefe(zustand(s) === vorher, 'Bestand nach Rücksetzen identisch (Tiefenvergleich inkl. dirty)', [JSON.parse(zustand(s)).length, JSON.parse(vorher).length]);
  pruefe(s.schreibAufrufe() === 7, 'nach dem Fehler nichts weiter geschrieben', s.schreibAufrufe());
  // ohne Fehler: alle 10
  s.wirfBei = 0;
  const r2 = anwenden(A.ops, s, { stand: A.stand });
  pruefe(r2.ok && s.alle('kunde').length === 3 && s.hol('a1').techniker === 'Jörg Müller', 'danach ohne Fehler vollständig übernommen', r2);
}

// ---------- 6. Geänderter Stand → ok:false, nichts geschrieben; fehlender Datensatz ebenso
{
  const s = speicherNeu([
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '1', techniker: 'Anna Fischer', vertrag: 'Basis' } }]);
  const P = planen(s, [z('Alpha GmbH', '100', 'Haus A', { anr: '1', tech: 'JM' }), z('Alpha GmbH', '100', 'Haus B', { anr: '2' })]);
  const A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  s.recs.get('a1').v = 2;   // inzwischen vom Server geändert
  const vorher = zustand(s);
  const r = anwenden(A.ops, s, { stand: A.stand });
  pruefe(!r.ok && r.fehler === 'Daten haben sich geändert, bitte neu prüfen' && zustand(s) === vorher && s.schreibAufrufe() === 0, 'geänderter Stand: abgelehnt, nichts geschrieben', r);
  s.recs.get('a1').v = 1; s.recs.get('k1').weg = true;   // Kunde inzwischen gelöscht (neues Objekt hängt an ihm)
  const r2 = anwenden(A.ops, s, { stand: A.stand });
  pruefe(!r2.ok && r2.fehler === FEHLER_STAND && s.schreibAufrufe() === 0, 'vorausgesetzter Datensatz fehlt: abgelehnt', r2);
  // Version aus der Planung (ctx.version) zählt, nicht die beim Erzeugen der Änderungsliste
  s.recs.get('k1').weg = false;
  const A3 = aenderungenAus(P, wahlStandard(P), ctxFuer(s, { version: id => id === 'a1' ? 0 : undefined }));
  pruefe(A3.stand.a1 === 0 && !anwenden(A3.ops, s, { stand: A3.stand }).ok, 'Stand aus der Planung', A3.stand);
}

// ---------- 7. Klärungsfall: stabiler Schlüssel, zweiter Import aktualisiert statt neu; erledigt nur bei abweichenden Daten wieder offen
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }]);
  const zeile = (o = {}) => z('Alpha GmbH', '100', 'Haus A', { str: 'Markt 5', ort: '31134 Hildesheim', anr: '20001', ...o });
  let x = importiere(s, [zeile()]);
  const K = () => s.alle('klaerung');
  pruefe(x.r.ok && K().length === 1 && x.r.zahlen.klaerungenNeu === 1, 'Klärungsfall angelegt', x.r);
  const f = K()[0];
  pruefe(f.status === 'offen' && f.art === 'kunde' && f.schluessel === x.P.klaerungen[0].schluessel && f.grund === 'Anschrift weicht ab' && f.kandidaten.join() === 'k1'
    && JSON.stringify(f.quelle) === JSON.stringify({ datei: 'liste.xlsx', datum: '2026-12-06', zeile: 2, von: 'Anna Admin' }) && f.import.kunde.strasse === 'Markt 5' && f.verlauf.length === 1 && f.entscheidung === null,
  'Klärungsfall {quelle, art, grund, import, kandidaten, status, entscheidung, verlauf}', f);
  const id = f.id;
  // gleiche Zeile noch einmal: keine op
  let P = planen(s, [zeile()]); let A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(A.ops.length === 0, 'gleicher Klärungsfall erneut: keine op', A.ops);
  // andere Werte, gleicher Schlüssel: vorhandenen Fall aktualisieren
  x = importiere(s, [zeile({ anr: '20002' })], { ctx: { datei: 'liste2.xlsx' } });
  pruefe(x.r.ok && K().length === 1 && K()[0].id === id && K()[0].verlauf.length === 2 && K()[0].quelle.datei === 'liste2.xlsx' && K()[0].import.zeilen[0].anr === '20002' && x.r.zahlen.klaerungenAktualisiert === 1 && x.r.zahlen.klaerungenNeu === 0,
    'zweiter Import aktualisiert den Fall (kein zweiter)', K());
  // erledigt: gleiche Daten (auch andere Zeilennummer) → nichts; abweichende Daten → wieder offen, derselbe Datensatz
  s.speichere('klaerung', id, { status: 'erledigt', entscheidung: { aktion: 'vorhanden', von: 'Anna Admin' } });
  P = planen(s, [z('Andere', '999', 'X'), zeile({ anr: '20002' })]); A = aenderungenAus(P, wahlStandard(P, { aus: new Set([2]) }), ctxFuer(s));
  pruefe(!A.ops.some(o => o.art === 'klaerung'), 'erledigter Fall mit gleichen Daten wird nicht wieder geöffnet', A.ops.filter(o => o.art === 'klaerung'));
  x = importiere(s, [zeile({ anr: '20003' })]);
  pruefe(x.r.ok && K().length === 1 && K()[0].status === 'offen' && K()[0].entscheidung === null && K()[0].verlauf.at(-1).entscheidung?.aktion === 'vorhanden', 'erledigter Fall mit neuen Daten wieder offen (Entscheidung im Verlauf)', K()[0]);
}

// ---------- 8. Kündigung: Schreib-Gate (nur vorgeschlagen, nur mit „vollständig“, inzwischen gekündigt → übersprungen), Vermerk
{
  const start = [
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'k2', art: 'kunde', d: { name: 'Beta AG', nr: '200', strasse: 'Ring 2', plz: '30161', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A' } }, { id: 'o2', art: 'objekt', d: { kunde: 'k2', name: 'Werk' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '1', vertrag: 'Basis' } },
    { id: 'a2', art: 'anlage', d: { objekt: 'o2', typ: 'BMA', anr: '2', vertrag: 'Premium', soll: [false, true, false, true], intervall: 6, start: 3 } },
    { id: 'a3', art: 'anlage', d: { objekt: 'o2', typ: 'EMA', anr: '3', vertrag: 'Basis' } }];
  const rows = [z('Alpha GmbH', '100', 'Haus A', { anr: '1' })];
  let s = speicherNeu(start);
  let P = planen(s, rows, { vollstaendig: true });
  pruefe(P.kuendigen.map(a => a.id).sort().join() === 'a2,a3', 'vorgeschlagen a2, a3', P.kuendigen);
  let A = aenderungenAus(P, wahlStandard(P, { kuendigen: new Set(['a2', 'a1', 'fremd']) }), ctxFuer(s));
  pruefe(A.ops.filter(o => o.felder.gekuendigt).map(o => o.id).join() === 'a2', 'nur angekreuzte und vorgeschlagene Anlage (nicht a1, nicht fremde Kennung)', A.ops);
  let r = anwenden(A.ops, s, { stand: A.stand });
  const a2 = s.hol('a2');
  pruefe(r.ok && a2.vertrag === OHNE && JSON.stringify(a2.soll) === '[false,false,false,false]' && !a2.ehemalig
    && JSON.stringify(a2.gekuendigt) === JSON.stringify({ datum: '2026-12-06', datei: 'liste.xlsx', von: 'Anna Admin', vorher: { vertrag: 'Premium', soll: [false, true, false, true], intervall: 6, start: 3 } }) && s.hol('a3').vertrag === 'Basis',
  'Kündigung mit Vermerk {datum, datei, von, vorher}', a2);
  pruefe(r.zahlen.kuendigungenVorschlag === 1 && r.zahlen.kuendigungenDatei === 0 && !('kuendigungen' in r.zahlen), 'zahlen.kuendigungenVorschlag (angekreuzte Vorschläge) getrennt von „laut Datei“', r.zahlen);
  // Schalter aus → kuendigen leer, nichts gekündigt
  s = speicherNeu(start);
  P = planen(s, rows, { vollstaendig: false });
  A = aenderungenAus(P, wahlStandard(P, { kuendigen: new Set(['a2', 'a3']) }), ctxFuer(s));
  pruefe(P.kuendigen.length === 0 && !A.ops.some(o => o.felder.gekuendigt), 'ohne „vollständig“: keine Kündigung', A.ops);
  // inzwischen gekündigt → übersprungen
  s = speicherNeu(start);
  P = planen(s, rows, { vollstaendig: true });
  s.recs.get('a2').d.vertrag = OHNE; s.recs.get('a3').d.ehemalig = true;
  A = aenderungenAus(P, wahlStandard(P, { kuendigen: new Set(['a2', 'a3']) }), ctxFuer(s));
  pruefe(!A.ops.some(o => o.felder.gekuendigt), 'inzwischen gekündigte/ehemalige Anlage übersprungen', A.ops);
  // Kündigung laut Datei (Vertrag „Kein Wartungsvertrag“): Vermerk; abwählbar
  s = speicherNeu(start);
  P = planen(s, [z('Beta AG', '200', 'Werk', { str: 'Ring 2', ort: '30161 Hannover', anr: '2', vertrag: 'ohne' })]);
  const zl = P.zeilen[0].zeile;
  // Abschluss 1.6.0 (Punkt 4, Nutzerentscheidung 07.12.): vorgeschlagen, aber NICHT angehakt – erst die ausdrückliche Bestätigung (wahl.kuendigungDatei) kündigt
  A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.some(o => o.id === 'a2' && (o.felder.gekuendigt || o.felder.vertrag || o.felder.soll)) && A.zahlen.kuendigungenDatei === 0, 'P4: Kündigung laut Datei ohne Bestätigung nicht ausgeführt (Standard: nicht angehakt)', A.ops);
  A = aenderungenAus(P, wahlStandard(P, { kuendigungDatei: new Set([`${zl}|0|vertrag`]) }), ctxFuer(s));
  const kop = A.ops.find(o => o.id === 'a2');
  pruefe(kop && kop.felder.vertrag === OHNE && kop.felder.gekuendigt?.vorher?.vertrag === 'Premium' && A.zahlen.kuendigungenDatei === 1 && A.zahlen.kuendigungenVorschlag === 0, 'P4: bestätigte Kündigung laut Datei mit Vermerk, eigene Kennzahl', [kop, A.zahlen]);
  A = aenderungenAus(P, wahlStandard(P, { kuendigungDatei: new Set([`${zl}|0|vertrag`]), aenderungAus: new Set([`${zl}|0|vertrag`]) }), ctxFuer(s));
  pruefe(!A.ops.some(o => o.id === 'a2' && (o.felder.gekuendigt || o.felder.vertrag || o.felder.soll)), 'Kündigung laut Datei abwählbar (auch die abgeschalteten Wartungsquartale)', A.ops);
  // auch mit „vollständig“ nicht vorausgewählt
  P = planen(s, [z('Beta AG', '200', 'Werk', { str: 'Ring 2', ort: '30161 Hannover', anr: '2', vertrag: 'ohne' })], { vollstaendig: true });
  A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.some(o => o.id === 'a2' && (o.felder.gekuendigt || o.felder.vertrag)), 'P4: mit „vollständig“ ebenfalls nicht vorausgewählt', A.ops);
}

// ---------- 9. Reaktivierung (abwählbar), einzelne Änderung abwählbar
{
  const start = [
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '1', vertrag: OHNE, soll: [false, false, false, false], techniker: 'Anna Fischer',
      gekuendigt: { datum: '2026-01-01', datei: 'x', von: 'y', vorher: { vertrag: 'Basis', soll: [false, false, false, true], intervall: 12, start: 5 } } } }];
  let s = speicherNeu(start);
  const rows = [z('Alpha GmbH', '100', 'Haus A', { anr: '1', tech: 'JM' })];
  let { r, P } = importiere(s, rows);
  const a = s.hol('a1');
  pruefe(r.ok && a.vertrag === 'Basis' && JSON.stringify(a.soll) === '[false,false,false,true]' && a.intervall === 12 && a.start === 5 && a.gekuendigt?.vorher && r.zahlen.reaktivierungen === 1 && a.techniker === 'Jörg Müller', 'Reaktivierung aus gekuendigt.vorher', [a, r.zahlen]);
  s = speicherNeu(start);
  P = planen(s, rows); const zl = P.zeilen[0].zeile;
  ({ r } = importiere(s, rows, { wahl: { aenderungAus: new Set([`${zl}|0|reaktivieren`]) } }));
  pruefe(r.ok && s.hol('a1').vertrag === OHNE && s.hol('a1').techniker === 'Jörg Müller' && r.zahlen.reaktivierungen === 0, 'Reaktivierung einzeln abwählbar, Techniker trotzdem', s.hol('a1'));
  s = speicherNeu(start);
  ({ r } = importiere(s, rows, { wahl: { aenderungAus: new Set([`${zl}|0|techniker`]) } }));
  pruefe(r.ok && s.hol('a1').techniker === 'Anna Fischer' && s.hol('a1').vertrag === 'Basis', 'Techniker einzeln abwählbar', s.hol('a1'));
  // abgewählte Zeile: nichts
  s = speicherNeu(start);
  const A = aenderungenAus(P, wahlStandard(P, { aus: new Set([zl]) }), ctxFuer(s));
  pruefe(A.ops.length === 0, 'abgewählte Zeile erzeugt keine op', A.ops);
}

// ---------- 10. Rückfragen doppelte ANr: neu (zusätzlich | später), ergänzen (ohne_anr | anr_ergaenzen)
{
  const start = [
    { id: 'kA', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'kB', art: 'kunde', d: { name: 'Beta AG', nr: '200', strasse: 'Ring 2', plz: '30161', ort: 'Hannover' } },
    { id: 'oA', art: 'objekt', d: { kunde: 'kA', name: 'Haus A' } }, { id: 'oB', art: 'objekt', d: { kunde: 'kB', name: 'Werk' } },
    { id: 'aA', art: 'anlage', d: { objekt: 'oA', typ: 'BMA', anr: '', vertrag: 'Basis' } }, { id: 'aB', art: 'anlage', d: { objekt: 'oB', typ: 'BMA', anr: '555', vertrag: 'Basis' } }];
  const rows = [z('Alpha GmbH', '100', 'Haus A', { anr: '555' }), z('Alpha GmbH', '100', 'Haus B', { anr: '555', typ: 'EMA' })];
  let s = speicherNeu(start);
  const P = planen(s, rows), rfE = P.rueckfragen.find(x => x.fall === 'ergaenzen'), rfN = P.rueckfragen.find(x => x.fall === 'neu');
  pruefe(rfE && rfN, 'Rückfragen ergänzen und neu vorhanden', P.rueckfragen);
  let A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.some(o => o.id === 'aA') && A.ops.some(o => o.op === 'neu' && o.art === 'anlage' && o.felder.anr === '555' && o.felder.typ === 'EMA'), 'Standard: ANr nicht ergänzt, zusätzliche Anlage', A.ops);
  A = aenderungenAus(P, wahlStandard(P, { rueckfragen: { [rfE.schluessel]: 'anr_ergaenzen', [rfN.schluessel]: 'spaeter' } }), ctxFuer(s));
  pruefe(A.ops.some(o => o.id === 'aA' && o.felder.anr === '555'), 'anr_ergaenzen schreibt die ANr', A.ops);
  pruefe(!A.ops.some(o => o.op === 'neu' && o.art === 'anlage') && !A.ops.some(o => o.op === 'neu' && o.art === 'objekt'), 'später: keine Anlage, kein leeres Objekt', A.ops);
  const kop = A.ops.find(o => o.art === 'klaerung');
  pruefe(kop && kop.felder.schluessel === rfN.schluessel && kop.felder.art === 'anlage' && kop.felder.kandidaten.join() === 'aB' && kop.felder.status === 'offen' && kop.felder.import.anlage?.anr === '555', 'später: Klärungsfall mit Schlüssel der Rückfrage', kop);
  const r = anwenden(A.ops, s, { stand: A.stand });
  pruefe(r.ok && s.hol('aA').anr === '555' && s.alle('klaerung').length === 1 && r.zahlen.klaerungenNeu === 1, 'Rückfragen angewendet', r);
}

// ---------- 11. zahlen = tatsächlich geschriebene Datensätze (op ohne Wirkung zählt nicht); Importprotokoll (letzte 50)
{
  const s = speicherNeu([{ id: 'a1', art: 'anlage', d: { techniker: 'X' } }, { id: 'importlog', art: 'einstellung', d: { liste: Array.from({ length: 50 }, (_, i) => ({ datum: 'alt' + i })) } }]);
  const ops = [
    { op: 'aendern', art: 'anlage', id: 'a1', felder: { techniker: 'X' }, grund: 'gleich', zaehlt: { anlagenGeaendert: 1 } },
    { op: 'neu', art: 'kunde', id: 'kn', felder: { name: 'N' }, grund: 'neu', zaehlt: { kundenNeu: 1 } },
    { op: 'aendern', art: 'einstellung', id: 'importlog', felder: {}, grund: 'Importprotokoll', protokoll: { datum: '2026-12-06T10:00:00.000Z', datei: 'liste.xlsx', von: 'Anna Admin' } }];
  const r = anwenden(ops, s, { stand: { a1: 1 } });
  pruefe(r.ok && r.zahlen.anlagenGeaendert === 0 && r.zahlen.kundenNeu === 1, 'op ohne Wirkung zählt nicht', r.zahlen);
  const L = s.hol('importlog').liste;
  pruefe(L.length === 50 && L[0].datum === 'alt1' && L.at(-1).datei === 'liste.xlsx' && L.at(-1).von === 'Anna Admin' && L.at(-1).zahlen.kundenNeu === 1, 'Importprotokoll: letzte 50, mit tatsächlichen Zahlen', L.at(-1));
  // Protokoll über aenderungenAus
  const s2 = speicherNeu();
  const { A, r: r2 } = importiere(s2, [z('Alpha GmbH', '100', 'Haus A')], { ctx: { protokoll: true } });
  pruefe(A.ops.at(-1).id === 'importlog' && A.ops.at(-1).art === 'einstellung' && r2.ok && s2.hol('importlog').liste.length === 1 && s2.hol('importlog').liste[0].zahlen.anlagenNeu === 1, 'Importprotokoll als letzte op', A.ops.at(-1));
}

// ---------- 12. echte Hilfen aus speicher.js (schnappschuss, zuruecksetzen, verwerfeNeu) – Rücksetzen hinterlässt nichts zum Abgleichen
{
  let src = fs.readFileSync(BASIS + '/web/js/speicher.js', 'utf8').replace(/^import .*$/gm, '');
  const pre = `import * as AR from '../web/js/arbeiten.js';\nlet __n = 0; const sha256 = x => x, toast = () => {}, uid = p => p + 'u' + (++__n);\n`;
  const MOD = path.join(BASIS, 'tests', '.speicher_mod.mjs'); fs.writeFileSync(MOD, pre + src + '\nexport const __version = (id, v) => { alle.get(id).v = v; };   // nur im Test: Datensatz als abgeglichen kennzeichnen\n');
  if (!globalThis.navigator) globalThis.navigator = { onLine: false };
  let SP; try { SP = await import(pathToFileURL(MOD).href + '?' + Date.now()); } finally { fs.unlinkSync(MOD); }
  SP.S.geraet = { geraet: true };   // ohne IndexedDB (wie auf einem Gerät: nur Arbeitsspeicher)
  pruefe(typeof SP.schnappschuss === 'function' && typeof SP.zuruecksetzen === 'function' && typeof SP.verwerfeNeu === 'function', 'speicher.js: schnappschuss, zuruecksetzen, verwerfeNeu');
  SP.speichere('kunde', 'k1', { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' });   // noch nicht abgeglichen (dirty)
  SP.speichere('objekt', 'o1', { kunde: 'k1', name: 'Haus A' });
  SP.speichere('anlage', 'a1', { objekt: 'o1', typ: 'BMA', anr: '1', techniker: 'Anna Fischer', vertrag: 'Basis' });
  const adapter = { hol: SP.hol, alle: art => SP.liste(art), speichere: SP.speichere, schnappschuss: SP.schnappschuss, zuruecksetzen: SP.zuruecksetzen, entferne: SP.verwerfeNeu };
  const P = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '1', tech: 'JM' }), z('Gamma KG', '300', 'Halle', { anr: '4' })], { einheit: 'min' },
    { kunden: SP.liste('kunde'), objekte: SP.liste('objekt'), anlagen: SP.liste('anlage'), benutzer: BENUTZER, vertraege: VERTRAEGE, typen: TYPEN });
  const A = aenderungenAus(P, wahlStandard(P), { ...ctxFuer(speicherNeu()), hol: SP.hol, alle: art => SP.liste(art) });
  const bild = () => JSON.stringify(['k1', 'o1', 'a1', ...A.ops.map(o => o.id)].map(id => [id, SP.schnappschuss(id)]));
  const vorher = bild(), offen = SP.S.offen;
  let n = 0; const wirft = { ...adapter, speichere: (...x) => { if (++n === 3) throw new Error('kaputt'); return SP.speichere(...x); } };
  const r = anwenden(A.ops, wirft, { stand: A.stand });
  pruefe(!r.ok && bild() === vorher && SP.S.offen === offen, 'speicher.js: Rücksetzen stellt d und dirty wieder her, neue Datensätze verworfen', [bild(), vorher]);
  pruefe(A.ops.filter(o => o.op === 'neu').every(o => SP.hol(o.id) === null && !SP.istLokal(o.id)), 'verworfene neue Datensätze stehen nicht zum Abgleich an');
  const r2 = anwenden(A.ops, adapter, { stand: A.stand });
  pruefe(r2.ok && SP.hol('a1').techniker === 'Jörg Müller', 'speicher.js: Übernahme ohne Fehler', r2);
  // verwerfeNeu nur für nie abgeglichene Datensätze
  pruefe(SP.verwerfeNeu('a1') === true && SP.hol('a1') === null, 'verwerfeNeu entfernt nie abgeglichenen Datensatz');
  pruefe(SP.verwerfeNeu('gibtsnicht') === false, 'verwerfeNeu ohne Datensatz: false');
  SP.speichere('anlage', 'av', { objekt: 'o1', typ: 'EMA' }); SP.__version('av', 3);
  pruefe(SP.verwerfeNeu('av') === false && SP.hol('av')?.typ === 'EMA', 'verwerfeNeu: abgeglichener Datensatz (v > 0) bleibt erhalten, false');
  // stapel: eine Meldung mit allen Kennungen; auch bei Ausnahme (nach dem Rücksetzen) gebündelt
  const meld = []; const ab = SP.beobachte((ids, q) => { if (q === 'lokal') meld.push([...ids]); });
  const A2 = aenderungenAus(kundenPlanen([H, z('Epsilon SE', '500', 'Turm', { anr: '9' }), z('Zeta AG', '600', 'Bau', { anr: '8' })], { einheit: 'min' }, { kunden: SP.liste('kunde'), objekte: SP.liste('objekt'), anlagen: SP.liste('anlage'), benutzer: BENUTZER, vertraege: VERTRAEGE, typen: TYPEN }),
    wahlStandard(), { ...ctxFuer(speicherNeu()), hol: SP.hol, alle: art => SP.liste(art) });
  const offen1 = SP.S.offen, r3 = SP.stapel(() => anwenden(A2.ops, adapter, { stand: A2.stand }));
  pruefe(r3.ok && meld.length === 1 && meld[0].length === A2.ops.length && A2.ops.every(o => meld[0].includes(o.id)) && SP.S.offen === offen1 + A2.ops.length,
    'stapel: eine Meldung mit allen Kennungen, offen gezählt', [meld, SP.S.offen]);
  meld.length = 0; const offen2 = SP.S.offen, vorher2 = JSON.stringify(SP.liste('kunde'));
  let m = 0; const wirft2 = { ...adapter, speichere: (...x) => { if (++m === 4) throw new Error('kaputt'); return SP.speichere(...x); } };
  const A3 = aenderungenAus(kundenPlanen([H, z('Eta KG', '700', 'Hof', { anr: '7' }), z('Theta AG', '800', 'Feld', { anr: '6' })], { einheit: 'min' }, { kunden: SP.liste('kunde'), objekte: SP.liste('objekt'), anlagen: SP.liste('anlage'), benutzer: BENUTZER, vertraege: VERTRAEGE, typen: TYPEN }),
    wahlStandard(), { ...ctxFuer(speicherNeu()), hol: SP.hol, alle: art => SP.liste(art) });
  const r4 = SP.stapel(() => anwenden(A3.ops, wirft2, { stand: A3.stand }));
  pruefe(!r4.ok && meld.length === 1 && SP.S.offen === offen2 && JSON.stringify(SP.liste('kunde')) === vorher2 && A3.ops.every(o => SP.hol(o.id) === null), 'stapel mit Ausnahme: zurückgesetzt, eine Meldung', [meld, SP.S.offen, offen2]);
  pruefe(SP.stapel(() => SP.stapel(() => 42)) === 42, 'stapel: Ergebnis von fn, verschachtelt');
  ab();
}

// ---------- 13. Task 5b: Kündigungsgate, kein leerer Neukunde, offene Klärungsfälle ohne Zeilennummern
{
  // Kündigung nur mit P.optionen.vollstaendig === true (Plan mit kuendigen, Option fehlt oder false → keine Kündigungs-op)
  const start = [
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '1', vertrag: 'Basis' } }, { id: 'a2', art: 'anlage', d: { objekt: 'o1', typ: 'EMA', anr: '2', vertrag: 'Basis' } }];
  let s = speicherNeu(start);
  const P = planen(s, [z('Alpha GmbH', '100', 'Haus A', { anr: '1' })], { vollstaendig: true });
  pruefe(P.kuendigen.map(a => a.id).join() === 'a2' && P.optionen.vollstaendig === true, 'Plan schlägt a2 zur Kündigung vor', P.kuendigen);
  const kW = wahlStandard(P, { kuendigen: new Set(['a2']) });
  pruefe(aenderungenAus(P, kW, ctxFuer(s)).ops.some(o => o.id === 'a2' && o.felder.gekuendigt), 'mit vollstaendig: Kündigung');
  for (const opt of [undefined, {}, { vollstaendig: false }, { vollstaendig: 'ja' }]) {
    const Px = { ...P, optionen: opt };
    pruefe(!aenderungenAus(Px, kW, ctxFuer(s)).ops.some(o => o.id === 'a2'), `ohne optionen.vollstaendig === true keine Kündigung (${JSON.stringify(opt)})`);
  }
  // Neuer Kunde, dessen einzige Anlage auf „später“ steht: kein Kunde, Klärungsfall trägt die Importdaten
  const st2 = [{ id: 'kB', art: 'kunde', d: { name: 'Beta AG', nr: '200', strasse: 'Ring 2', plz: '30161', ort: 'Hannover' } }, { id: 'oB', art: 'objekt', d: { kunde: 'kB', name: 'Werk' } },
    { id: 'aB', art: 'anlage', d: { objekt: 'oB', typ: 'BMA', anr: '555', vertrag: 'Basis' } }];
  s = speicherNeu(st2);
  let P2 = planen(s, [z('Neu GmbH', '900', 'Halle', { str: 'Allee 3', anr: '555' })]);
  let rf = P2.rueckfragen[0];
  pruefe(rf?.fall === 'neu' && P2.zeilen[0].status === 'neu' && !P2.zeilen[0].kundeDb, 'neuer Kunde mit Rückfrage doppelte ANr', P2.rueckfragen);
  let A2 = aenderungenAus(P2, wahlStandard(P2, { rueckfragen: { [rf.schluessel]: 'spaeter' } }), ctxFuer(s));
  let kl = A2.ops.find(o => o.art === 'klaerung');
  pruefe(!A2.ops.some(o => o.art === 'kunde' || o.art === 'objekt' || o.art === 'anlage') && A2.zahlen.kundenNeu === 0, 'alle Anlagen zurückgestellt: kein leerer Neukunde', A2.ops.map(o => o.op + ':' + o.art));
  pruefe(kl && kl.felder.import.kunde.name === 'Neu GmbH' && kl.felder.import.kunde.nr === '900' && kl.felder.import.kunde.strasse === 'Allee 3' && !kl.felder.import.kunde.dbId && kl.felder.import.zeilen[0].name === 'Neu GmbH',
    'Klärungsfall trägt die Importdaten (Kunde ohne Kennung)', kl?.felder.import);
  const rN = anwenden(A2.ops, s, { stand: A2.stand });
  pruefe(rN.ok && s.alle('kunde').length === 1 && s.alle('klaerung').length === 1, 'angewendet: nur der Klärungsfall', rN);
  // derselbe neue Kunde mit einer weiteren, übernommenen Anlage: Kunde wird angelegt, der Klärungsfall verweist auf ihn
  s = speicherNeu(st2);
  P2 = planen(s, [z('Neu GmbH', '900', 'Halle', { str: 'Allee 3', anr: '555' }), z('Neu GmbH', '900', 'Halle', { str: 'Allee 3', typ: 'EMA', anr: '901' })]);
  rf = P2.rueckfragen[0];
  A2 = aenderungenAus(P2, wahlStandard(P2, { rueckfragen: { [rf.schluessel]: 'spaeter' } }), ctxFuer(s));
  const kop = A2.ops.filter(o => o.art === 'kunde'); kl = A2.ops.find(o => o.art === 'klaerung');
  pruefe(kop.length === 1 && kop[0].op === 'neu' && kl?.felder.import.kunde.dbId === kop[0].id && A2.ops.filter(o => o.art === 'anlage').length === 1, 'Kunde mit übernommener Anlage: angelegt, Klärungsfall verweist auf ihn', A2.ops.map(o => [o.op, o.art, o.id, o.felder.import?.kunde?.dbId]));
  // offener Klärungsfall: umsortierte Datei (nur andere Zeilennummern) → keine op, kein neuer Verlaufseintrag
  s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }, { id: 'k5', art: 'kunde', d: { name: 'Omega KG', nr: '555', strasse: 'Weg 5', plz: '30159', ort: 'Hannover' } }]);
  const fall = (anr, typ = 'Brandmeldeanlage') => z('Alpha GmbH', '100', 'Haus A', { str: 'Markt 5', ort: '31134 Hildesheim', anr, typ });
  const andere = z('Omega KG', '555', 'Lager', { str: 'Weg 5' });
  let x = importiere(s, [andere, fall('20001'), fall('20002', 'EMA')]);
  const K = s.alle('klaerung');
  pruefe(x.r.ok && K.length === 1 && K[0].zeilen.join() === '3,4' && K[0].verlauf.length === 1, 'offener Fall aus Zeilen 3 und 4', K);
  const P5 = planen(s, [fall('20002', 'EMA'), fall('20001'), andere]), A5 = aenderungenAus(P5, wahlStandard(P5), ctxFuer(s));
  pruefe(P5.klaerungen[0]?.schluessel === K[0].schluessel && P5.klaerungen[0].zeilen.join() === '2,3' && !A5.ops.some(o => o.art === 'klaerung'), 'umsortierte Datei: offener Fall unverändert (keine op, kein Verlaufseintrag)', A5.ops.filter(o => o.art === 'klaerung'));
  const P6 = planen(s, [fall('20002', 'EMA'), fall('20009'), andere]), A6 = aenderungenAus(P6, wahlStandard(P6), ctxFuer(s));
  pruefe(A6.ops.some(o => o.art === 'klaerung' && o.felder.verlauf?.length === 2), 'andere Daten: offener Fall aktualisiert', A6.ops.filter(o => o.art === 'klaerung'));
}

// ---------- 14. Task 6: nie ein Objekt/eine Anlage ohne Kunde (objekt { kunde: undefined }), auch wenn der Plan inkonsistent ist
{
  const s = speicherNeu([]);
  const P = planen(s, [z('Neu GmbH', '900', 'Haus N', { anr: '1' })]);
  const zl = P.zeilen[0]; let n = 0;
  Object.defineProperty(zl, 'gk', { get() { return n++ ? 'andere' : 'ursprung'; } });   // Kundenschlüssel „wackelt“: neuNoetig kennt ihn beim Schreiben nicht mehr
  const A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.some(o => o.art === 'objekt' || o.art === 'anlage'), 'ohne Kunde keine Objekt-/Anlagen-op', A.ops.map(o => o.art));
  pruefe(!A.ops.some(o => o.art === 'objekt' && o.felder.kunde === undefined), 'kein objekt { kunde: undefined }');
}

// ---------- Task 7 Fix-Runde 1: Objektänderung bei mehreren Anlagen eines Objekts einzeln abwählbar; Kündigung laut Datei immer ohne Wartungsquartale
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Gamma GmbH', nr: '300', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Halle', strasse: '', plz: '', ort: '' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '501', bez: 'BMA 501', vertrag: 'Basis', soll: [true, true, true, true] } },
    { id: 'a2', art: 'anlage', d: { objekt: 'o1', typ: 'EMA', anr: '502', bez: 'EMA 502', vertrag: 'Basis', soll: [true, true, true, true] } }]);
  const rows = [z('Gamma GmbH', '300', 'Halle', { anr: '501', vertrag: 'Basis', sstr: 'Werkstr. 5', sort: '30159 Hannover' }),
    z('Gamma GmbH', '300', 'Halle', { typ: 'Einbruchmeldeanlage', anr: '502', vertrag: 'Basis', sstr: 'Werkstr. 5', sort: '30159 Hannover' })];
  const P = planen(s, rows), oadr = P.zeilen.flatMap(z => z.ob.flatMap((o, i) => o.diff.filter(d => d.k === 'oadr').map(() => `${z.zeile}|${i}|oadr`)));
  pruefe(oadr.length === 1, 'Objektanschrift bei zwei Anlagen desselben Objekts nur einmal vorgeschlagen', oadr);
  const A = aenderungenAus(P, wahlStandard(P, { aenderungAus: new Set(oadr) }), ctxFuer(s));
  pruefe(!A.ops.some(o => o.id === 'o1'), 'abgewählte Objektanschrift wird nicht geschrieben', A.ops.map(o => o.id + ':' + JSON.stringify(o.felder)));
  const A2 = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(A2.ops.filter(o => o.id === 'o1').length === 1 && A2.ops.find(o => o.id === 'o1').felder.strasse === 'Werkstr. 5', 'nicht abgewählt: Objektanschrift einmal ergänzt', A2.ops.filter(o => o.id === 'o1'));
}
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Delta GmbH', nr: '400', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Lager', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '601', bez: 'BMA 601', vertrag: 'Basis', soll: [true, true, true, true] } }]);
  const P = planen(s, [z('Delta GmbH', '400', 'Lager', { anr: '601', vertrag: OHNE })]);
  const z0 = P.zeilen[0], sollD = z0.ob[0].diff.find(d => d.k === 'soll');
  pruefe(z0.ob[0].diff.some(d => d.k === 'vertrag' && d.kuendigung) && sollD, 'Kündigung laut Datei mit Quartals-Änderung im Plan', z0.ob[0].diff);
  const A = aenderungenAus(P, wahlStandard(P, { aenderungAus: new Set([`${z0.zeile}|0|soll`]), kuendigungDatei: new Set([`${z0.zeile}|0|vertrag`]) }), ctxFuer(s));   // Punkt 4: bestätigt
  const op = A.ops.find(o => o.id === 'a1');
  pruefe(op && op.felder.vertrag === OHNE && op.felder.gekuendigt && JSON.stringify(op.felder.soll) === JSON.stringify([false, false, false, false]), 'Kündigung laut Datei: Wartungsquartale immer aus, auch wenn „soll“ abgewählt', op && op.felder);
  const A2 = aenderungenAus(P, wahlStandard(P, { aenderungAus: new Set([`${z0.zeile}|0|vertrag`]) }), ctxFuer(s));
  pruefe(!A2.ops.some(o => o.id === 'a1'), 'Kündigung abgewählt: Anlage unverändert (Quartale bleiben)', A2.ops.map(o => o.id));
}
// ---------- Task 7 Fix-Runde 2: Träger einer Objekt-/Kundenänderung nie eine Fehlerzeile; Kündigung mit Intervall vollständig abwählbar
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Epsilon GmbH', nr: '500', strasse: '', plz: '', ort: '' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Halle', strasse: '', plz: '', ort: '' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '701', bez: 'BMA 701', vertrag: 'Basis', soll: [true, true, true, true] } },
    { id: 'a2', art: 'anlage', d: { objekt: 'o1', typ: 'EMA', anr: '702', bez: 'EMA 702', vertrag: 'Basis', soll: [true, true, true, true] } }]);
  const rows = [z('Epsilon GmbH', '500', 'Halle', { anr: '701', vertrag: 'Basis', wint: '999', str: 'Ring 9', ort: '30159 Hannover', sstr: 'Werkstr. 7', sort: '30159 Hannover' }),
    z('Epsilon GmbH', '500', 'Halle', { typ: 'Einbruchmeldeanlage', anr: '702', vertrag: 'Basis', str: 'Ring 9', ort: '30159 Hannover', sstr: 'Werkstr. 7', sort: '30159 Hannover' })];
  const P = planen(s, rows), st = P.zeilen.map(z => [z.zeile, z.status, z.kdiff.map(d => d.k), z.ob.flatMap(o => o.diff.map(d => d.k))]);
  pruefe(P.zeilen[0].status === 'fehler' && P.zeilen[1].ob[0].diff.some(d => d.k === 'oadr') && P.zeilen[1].kdiff.some(d => d.k === 'kadr'), 'Fehlerzeile zuerst: Objekt- und Kundenänderung bei der gültigen Zeile', st);
  const A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(A.ops.filter(o => o.id === 'o1').length === 1 && A.ops.find(o => o.id === 'o1').felder.strasse === 'Werkstr. 7', 'genau eine Objekt-op (Anschrift ergänzt)', A.ops.map(o => o.id));
  pruefe(A.ops.filter(o => o.id === 'k1').length === 1 && A.ops.find(o => o.id === 'k1').felder.strasse === 'Ring 9', 'genau eine Kunden-op (Anschrift ergänzt)', A.ops.map(o => o.id));
}
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Zeta GmbH', nr: '600', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Lager', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '801', bez: 'BMA 801', vertrag: 'Basis', soll: [true, true, true, true], intervall: 3 } }]);
  const P = planen(s, [z('Zeta GmbH', '600', 'Lager', { anr: '801', vertrag: OHNE, wint: '12' })]), z0 = P.zeilen[0];
  pruefe(z0.ob[0].diff.some(d => d.k === 'vertrag' && d.kuendigung) && z0.ob[0].diff.some(d => d.k === 'soll') && z0.ob[0].diff.some(d => d.k === 'intervall'), 'Kündigung mit Wt-Intervall: soll und intervall im Plan', z0.ob[0].diff.map(d => d.k));
  const A = aenderungenAus(P, wahlStandard(P, { aenderungAus: new Set([`${z0.zeile}|0|vertrag`]) }), ctxFuer(s));
  pruefe(!A.ops.some(o => o.id === 'a1'), 'Kündigung abgewählt: weder Quartale noch Intervall geschrieben', A.ops.filter(o => o.id === 'a1').map(o => o.felder));
  const A2 = aenderungenAus(P, wahlStandard(P, { kuendigungDatei: new Set([`${z0.zeile}|0|vertrag`]) }), ctxFuer(s)), f = A2.ops.find(o => o.id === 'a1')?.felder || {};   // Punkt 4: bestätigt
  pruefe(f.vertrag === OHNE && JSON.stringify(f.soll) === '[false,false,false,false]' && f.intervall === 12 && f.gekuendigt, 'Kündigung angenommen: Quartale aus, Intervall aus der Datei mit der Kündigung', f);
}
// ---------- Task 9 (Simulator-Befund B5): Klärungsfall aus Rückfrage „später“ bleibt bei Wiederholung unverändert, auch wenn sich nur die
// Anzeigeangaben des Gegenstücks (Kunden-/Objektname im Bestand) geändert haben – entscheidend sind die Zeilen der Datei
{
  const s = speicherNeu([
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }, { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '777', vertrag: 'Basis' } },
    { id: 'k2', art: 'kunde', d: { name: 'Beta AG', nr: '200', strasse: 'Ring 2', plz: '30159', ort: 'Hannover' } }, { id: 'o2', art: 'objekt', d: { kunde: 'k2', name: 'Werk' } },
    { id: 'a2', art: 'anlage', d: { objekt: 'o2', typ: 'EMA', anr: '201', vertrag: 'Basis' } }]);
  const rows = [z('Beta AG', '200', 'Werk', { str: 'Ring 2', typ: 'EMA', anr: '201' }), z('Beta AG', '200', 'Werk', { str: 'Ring 2', anr: '777' })];
  let P = planen(s, rows); const rf = P.rueckfragen.find(r => r.fall === 'neu');
  let A = aenderungenAus(P, wahlStandard(P, { rueckfragen: { [rf.schluessel]: 'spaeter' } }), ctxFuer(s));
  const r = anwenden(A.ops, s, { stand: A.stand });
  pruefe(r.ok && s.alle('klaerung').length === 1, 'B5 Rückfrage „später“ → Klärungsfall', r);
  s.speichere('objekt', 'o1', { name: 'Haus A (Altbau)' }); s.speichere('kunde', 'k1', { name: 'Alpha Gebäudetechnik GmbH' });
  P = planen(s, rows); const rf2 = P.rueckfragen.find(r => r.fall === 'neu');
  A = aenderungenAus(P, wahlStandard(P, { rueckfragen: { [rf2.schluessel]: 'spaeter' } }), ctxFuer(s));
  pruefe(!A.ops.length, 'B5 Wiederholung: Gegenstück nur umbenannt → keine Änderung am Klärungsfall', A.ops.map(o => `${o.op} ${o.art}: ${o.grund}`));
}
// ---------- Task 9 (B8/B9): Objektangaben aus allen Zeilen – Wiederholung ändert nichts
{
  const start = () => speicherNeu([
    { id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }, { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A', strasse: '', plz: '', ort: '', zone: '' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '1', vertrag: 'Basis' } }]);
  const s = start();
  const rows = [z('Alpha GmbH', '100', 'Haus A', { typ: 'EMA', anr: '2', sstr: 'Gartenweg 4', sort: '30159 Hannover', zone: '4' }),
    z('Beta AG', '200', 'Werk', { str: 'Ring 2', anr: '21' }), z('Beta AG', '200', 'Werk', { str: 'Ring 2', typ: 'EMA', anr: '22', zone: '7', sstr: 'Ring 2', sort: '30159 Hannover' })];
  const { r } = importiere(s, rows);
  const o1 = s.hol('o1'), werk = s.alle('objekt').find(o => o.name === 'Werk');
  pruefe(r.ok && o1.strasse === 'Gartenweg 4' && o1.zone === '4' && werk?.zone === '7', 'B8/B9 Objekt: leere Anschrift/Zone aus der Zeile der neuen Anlage bzw. aus späterer Zeile ergänzt', [o1, werk]);
  const P = planen(s, rows), A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.length, 'B8/B9 Wiederholung: keine Änderung', A.ops.map(o => `${o.op} ${o.art} ${o.id}: ${JSON.stringify(o.felder)}`));
  const s2 = start(), P2 = planen(s2, [rows[0]]);
  const A2 = aenderungenAus(P2, wahlStandard(P2, { aenderungAus: new Set([`${P2.zeilen[0].zeile}|0|oadr`, `${P2.zeilen[0].zeile}|0|zone`]) }), ctxFuer(s2));
  const A3 = aenderungenAus(P2, wahlStandard(P2, { aenderungAus: new Set([`${P2.zeilen[0].zeile}|0|zone`]) }), ctxFuer(s2)), fo = A3.ops.find(o => o.id === 'o1')?.felder || {};
  pruefe(!A2.ops.some(o => o.art === 'objekt') && fo.strasse === 'Gartenweg 4' && !('zone' in fo), 'B8 Ergänzung einzeln abwählbar', [A2.ops, fo]);
}
// ---------- Task 9 (B10): Rückfrage „später“ zu einer ANr, die weiter oben in derselben Datei neu angelegt wird: Kandidat ist die neue Anlage
{
  const s = speicherNeu([]);
  const rows = [z('Gamma KG', '300', 'Halle', { str: 'Allee 3', anr: '555' }), z('Delta OHG', '400', 'Lager', { str: 'Ring 4', typ: 'EMA', anr: '555' })];
  let P = planen(s, rows); const rf = P.rueckfragen[0];
  let A = aenderungenAus(P, wahlStandard(P, { rueckfragen: { [rf.schluessel]: 'spaeter' } }), ctxFuer(s));
  const r = anwenden(A.ops, s, { stand: A.stand }), neu555 = s.alle('anlage').find(a => a.anr === '555'), f = s.alle('klaerung')[0];
  pruefe(r.ok && rf.quelle === 'datei' && neu555 && JSON.stringify(f?.kandidaten) === JSON.stringify([neu555.id]), 'B10 Kandidat = in diesem Import angelegte Anlage', [rf.quelle, f?.kandidaten, neu555?.id]);
  P = planen(s, rows); const rf2 = P.rueckfragen.find(x => x.fall === 'neu');
  A = aenderungenAus(P, wahlStandard(P, { rueckfragen: rf2 ? { [rf2.schluessel]: 'spaeter' } : {} }), ctxFuer(s));
  pruefe(!A.ops.length, 'B10 Wiederholung: Klärungsfall unverändert', A.ops.map(o => `${o.op} ${o.art}: ${o.grund}`));
}
// B10b: dasselbe, wenn die obere Zeile einer vorhandenen Anlage ohne ANr zugeordnet wird (ANr wird ergänzt)
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }, { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '', vertrag: 'Basis' } }]);
  const rows = [z('Alpha GmbH', '100', 'Haus A', { anr: '555' }), z('Delta OHG', '400', 'Lager', { str: 'Ring 4', typ: 'EMA', anr: '555' })];
  let P = planen(s, rows); const rf = P.rueckfragen.find(x => x.fall === 'neu');
  let A = aenderungenAus(P, wahlStandard(P, { rueckfragen: { [rf.schluessel]: 'spaeter' } }), ctxFuer(s));
  const r = anwenden(A.ops, s, { stand: A.stand }), f = s.alle('klaerung')[0];
  pruefe(r.ok && s.hol('a1').anr === '555' && JSON.stringify(f?.kandidaten) === '["a1"]', 'B10b Kandidat = zugeordnete Anlage der oberen Zeile', [s.hol('a1').anr, f?.kandidaten]);
  P = planen(s, rows); const rf2 = P.rueckfragen.find(x => x.fall === 'neu');
  A = aenderungenAus(P, wahlStandard(P, { rueckfragen: rf2 ? { [rf2.schluessel]: 'spaeter' } : {} }), ctxFuer(s));
  pruefe(!A.ops.length, 'B10b Wiederholung: Klärungsfall unverändert', A.ops.map(o => `${o.op} ${o.art}: ${o.grund}`));
}
// ---------- Fix-Runde 1 (Review Task 9, Punkt 3): Objektanschrift von der Kundenanschrift abgeleitet (objekt.adresseVomKunden)
{
  const s = speicherNeu([]);
  const r1 = importiere(s, [z('Alpha GmbH', '100', 'Halle', { anr: '1' })]).r;   // kein Standort → Kundenanschrift, als abgeleitet markiert
  const o = s.alle('objekt')[0];
  pruefe(r1.ok && o.strasse === 'Weg 1' && o.adresseVomKunden === true, 'abgeleitete Objektanschrift markiert', o);
  const rows2 = [z('Alpha GmbH', '100', 'Halle', { anr: '1', sstr: 'Gartenweg 4', sort: '30449 Hannover' })];
  let P = planen(s, rows2), d = P.zeilen[0].ob[0].diff.find(x => x.k === 'oadr');
  pruefe(P.zeilen[0].ob[0].dbId && d && d.art === 'ergaenzt' && d.wert.strasse === 'Gartenweg 4' && !P.zeilen[0].m.some(([t]) => t === 'konflikt'), 'echter Standort ersetzt abgeleitete Anschrift (ergänzt, kein Konflikt)', [P.zeilen[0].ob[0].diff, P.zeilen[0].m]);
  const Aab = aenderungenAus(P, wahlStandard(P, { aenderungAus: new Set([`${P.zeilen[0].zeile}|0|oadr`]) }), ctxFuer(s));
  pruefe(!Aab.ops.some(x => x.art === 'objekt'), 'Ersetzen abwählbar', Aab.ops);
  const r2 = importiere(s, rows2).r, o2 = s.hol(o.id);
  pruefe(r2.ok && o2.strasse === 'Gartenweg 4' && o2.plz === '30449' && o2.adresseVomKunden === false, 'nach Übernahme: echte Anschrift, nicht mehr abgeleitet', o2);
  P = planen(s, rows2); const A3 = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A3.ops.length, 'Wiederholung: keine Änderung', A3.ops);
  P = planen(s, [z('Alpha GmbH', '100', 'Halle', { anr: '1', sstr: 'Ring 9', sort: '30449 Hannover' })]);
  pruefe(!P.zeilen[0].ob[0].diff.some(x => x.k === 'oadr') && !P.zeilen[0].ob[0].dbId && !!P.zeilen[0].ob[0].rueckfrage, 'eigene (nicht abgeleitete) Anschrift wird nie überschrieben (Runde-3-Ruling 2: ANr gleich, Standort widerspricht → Rückfrage)', P.zeilen[0].m);
  // neues Objekt: erste Zeile ohne Standort, spätere Zeile desselben Objekts mit Standort → echte Anschrift, nicht abgeleitet
  const s2 = speicherNeu([]);
  importiere(s2, [z('Beta AG', '200', 'Werk', { anr: '21' }), z('Beta AG', '200', 'Werk', { typ: 'EMA', anr: '22', sstr: 'Ring 2', sort: '30161 Hannover' })]);
  const w = s2.alle('objekt')[0];
  pruefe(w.strasse === 'Ring 2' && w.plz === '30161' && !w.adresseVomKunden, 'neues Objekt: Standort aus späterer Zeile ersetzt abgeleitete Anschrift', w);
}
// ---------- Fix-Runde 1 (B10c, Simulator Seed 101 groß): Klärungsfall „doppelte Anlagennummer“ führt alle Anlagen mit dieser ANr als Kandidaten –
// auch die, die derselbe Import (andere Zeile, „zusätzliche Anlage“) anlegt; sonst wechselt der Kandidat bei der Wiederholung
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }, { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus A' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '555', vertrag: 'Basis' } }]);
  const rows = [z('Delta OHG', '400', 'Lager', { str: 'Ring 4', typ: 'EMA', anr: '555' }), z('Delta OHG', '400', 'Lager', { str: 'Ring 4', typ: 'Feststellanlage', anr: '555' })];
  const wahlV = P => Object.fromEntries(P.rueckfragen.map(r => [r.schluessel, P.zeilen.find(x => x.zeile === r.zeile).ob[r.ob].typ === 'EMA' ? 'spaeter' : 'zusaetzlich']));
  let P = planen(s, rows), A = aenderungenAus(P, wahlStandard(P, { rueckfragen: wahlV(P) }), ctxFuer(s));
  const r = anwenden(A.ops, s, { stand: A.stand }), f = s.alle('klaerung')[0], neu = s.alle('anlage').find(a => a.typ === 'FSA');
  pruefe(r.ok && f && neu && JSON.stringify(f.kandidaten) === JSON.stringify(['a1', neu.id].sort()), 'B10c Kandidaten = alle Anlagen mit der ANr (auch neu angelegte)', [f?.kandidaten, neu?.id]);
  P = planen(s, rows); A = aenderungenAus(P, wahlStandard(P, { rueckfragen: wahlV(P) }), ctxFuer(s));
  pruefe(!A.ops.length, 'B10c Wiederholung: Klärungsfall unverändert', A.ops.map(o => `${o.op} ${o.art}: ${o.grund} ${JSON.stringify(o.felder.kandidaten)}`));
}
// ---------- Fix-Runde 1 (Punkt 6): neue Anlage ohne ANr unter abgekürzter Objektbezeichnung kommt ins einzige ähnliche Objekt des Kunden (kein Objektdoppel);
// die Schreibweise der Datei wird als Alias gemerkt (objekt.aliase), damit die Wiederholung nichts ändert; anderer Standort → neues Objekt mit Hinweis
{
  const start = () => speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Gebäude C', strasse: 'Gartenstraße 17b', plz: '21680', ort: 'Stade' } }, { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '1', vertrag: 'Basis' } }]);
  const s = start(), rows = [z('Alpha GmbH', '100', 'Geb. C', { typ: 'Sicherheitsbeleuchtung', sstr: 'Gartenstraße 17b', sort: '21680 Stade' })];
  const { r, P } = importiere(s, rows), neu = s.alle('anlage').find(a => a.typ === 'SIBE');
  pruefe(r.ok && s.alle('objekt').length === 1 && neu?.objekt === 'o1' && JSON.stringify(s.hol('o1').aliase) === '["Geb. C"]', 'P6 neue Anlage im ähnlichen Objekt, Alias gemerkt', [s.alle('objekt').map(o => o.name), neu?.objekt, s.hol('o1').aliase, P.zeilen[0].m]);
  const P2 = planen(s, rows), A2 = aenderungenAus(P2, wahlStandard(P2), ctxFuer(s));
  pruefe(!A2.ops.length && P2.zeilen[0].ob[0].dbId === neu?.id, 'P6 Wiederholung: Anlage erkannt, keine Änderung', [A2.ops.map(o => o.grund), P2.zeilen[0].ob[0].zuordnung]);
  const s2 = start(), rows2 = [z('Alpha GmbH', '100', 'Geb. C', { typ: 'Sicherheitsbeleuchtung', sstr: 'Ring 9', sort: '30159 Hannover' })];
  const x = importiere(s2, rows2);
  pruefe(x.r.ok && s2.alle('objekt').length === 2 && x.P.zeilen[0].m.some(([t, m]) => t === 'warnung' && /ähnliches Objekt/.test(m)), 'P6 anderer Standort: neues Objekt mit Hinweis', x.P.zeilen[0].m);
}
// ---------- Fix-Runde 1 (F3, Klasse „gleichnamige Objekte“): neue Anlage nie in ein gleichnamiges Objekt mit eigener, widersprechender Anschrift
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus 4', strasse: 'Birkenallee 27c', plz: '30890', ort: 'Barsinghausen', zone: '2' } }, { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '1', vertrag: 'Basis' } }]);
  const rows = [z('Alpha GmbH', '100', 'Haus 4', { typ: 'EMA', anr: '2', sstr: 'Gartenstraße 32', sort: '31515 Wunstorf', zone: '8' })];
  const { r, P } = importiere(s, rows), ema = s.alle('anlage').find(a => a.typ === 'EMA');
  pruefe(r.ok && ema && ema.objekt !== 'o1' && s.hol('o1').zone === '2' && s.hol(ema.objekt)?.strasse === 'Gartenstraße 32', 'F3 anderer Standort: neues Objekt, Zone des vorhandenen bleibt', [ema?.objekt, s.hol('o1'), P.zeilen[0].m]);
  const P2 = planen(s, rows), A2 = aenderungenAus(P2, wahlStandard(P2), ctxFuer(s));
  pruefe(!A2.ops.length, 'F3 Wiederholung: keine Änderung', A2.ops.map(o => o.grund));
  // im selben Import: zwei gleichnamige neue Objekte an verschiedenen Standorten
  const s2 = speicherNeu([]);
  importiere(s2, [z('Beta AG', '200', 'Haus 4', { anr: '21', sstr: 'Ring 2', sort: '30161 Hannover', zone: '1' }), z('Beta AG', '200', 'Haus 4', { anr: '22', sstr: 'Gartenstraße 32', sort: '31515 Wunstorf', zone: '5' })]);
  const ob2 = s2.alle('objekt');
  pruefe(ob2.length === 2 && ob2.map(o => o.zone).sort().join() === '1,5', 'F3 zwei gleichnamige neue Objekte an verschiedenen Standorten', ob2);
}
// ---------- Fix-Runde 2 (Simulator Seed 9, Liste 7): Objekt umgezogen – neue Anlage kommt ins Objekt der zugeordneten Anlage (Plan: objektDb), Wiederholung ohne Änderung
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus 2', strasse: 'Mittelweg 13', plz: '31134', ort: 'Hildesheim', zone: '1' } }, { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'EMA', anr: 'X1', vertrag: 'Basis' } }]);
  const NEU = { sstr: 'Mittelweg 267', sort: '31134 Hildesheim', zone: '1' };
  const rows = [z('Alpha GmbH', '100', 'Haus 2', { typ: 'EMA', anr: 'X1', ...NEU }), z('Alpha GmbH', '100', 'Haus 2', { typ: 'RWA', anr: '', ...NEU })];
  const { r } = importiere(s, rows), rwa = s.alle('anlage').find(a => a.typ === 'RWA');
  const ema2 = s.alle('anlage').find(a => a.typ === 'EMA' && a.id !== 'a1');   // Runde-3-Ruling 2: ANr gleich + Standort widerspricht → Rückfrage (Standard „zusätzliche Anlage“)
  pruefe(r.ok && rwa && ema2 && rwa.objekt === ema2.objekt && rwa.objekt !== 'o1' && s.hol('o1').strasse === 'Mittelweg 13', 'D/R3-2 Objekt umgezogen: Rückfrage, Standard legt beide im weiteren Objekt an', [rwa, ema2, s.alle('objekt')]);
  const P2 = planen(s, rows), A2 = aenderungenAus(P2, wahlStandard(P2), ctxFuer(s));
  pruefe(!A2.ops.length, 'D Objekt umgezogen: Wiederholung ohne Änderung', A2.ops.map(o => o.grund));
}
// ---------- Runde 3, D7 (Simulator 101/102 Liste 4: Wiederholung): Kandidaten eines offenen Klärungsfalls, die aus derselben Datei angelegt wurden, ändern den Fall nicht
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus 1', strasse: 'Ring 1', plz: '30159', ort: 'Hannover' } }, { id: 'o2', art: 'objekt', d: { kunde: 'k1', name: 'Haus 1', strasse: 'Ring 2', plz: '30159', ort: 'Hannover' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '100', vertrag: 'Basis' } }, { id: 'a2', art: 'anlage', d: { objekt: 'o2', typ: 'BMA', anr: '100', vertrag: 'Basis' } }]);
  const rows = [z('Alpha GmbH', '100', 'Haus 1', { anr: '100' })];
  const { r, P } = importiere(s, rows);
  pruefe(r.ok && P.zeilen[0].ob[0].zuordnung.stufe === 'klaerung' && s.alle('klaerung').length === 1, 'D7 Vorbedingung: Klärungsfall angelegt', P.zeilen[0].ob[0].zuordnung);
  // dieselbe Datei hat (in einer anderen Zeile) eine weitere BMA 100 in „Haus 1“ angelegt
  s.speichere?.('anlage', 'a3', { objekt: 'o1', typ: 'BMA', anr: '100', importiert: { datei: 'liste.xlsx', zeile: 9 } }) ?? null;
  if (!s.hol('a3')) { const A0 = { ops: [{ op: 'neu', art: 'anlage', id: 'a3', felder: { objekt: 'o1', typ: 'BMA', anr: '100', importiert: { datei: 'liste.xlsx', zeile: 9 } } }], stand: {} }; anwenden(A0.ops, s, { stand: {} }); }
  const P2 = planen(s, rows), A2 = aenderungenAus(P2, wahlStandard(P2), ctxFuer(s));
  pruefe(s.hol('a3') && P2.zeilen[0].ob[0].zuordnung.kandidaten.includes('a3') && !A2.ops.some(o => o.art === 'klaerung'), 'D7 Kandidat aus derselben Datei: Klärungsfall unverändert', [P2.zeilen[0].ob[0].zuordnung, A2.ops.map(o => o.grund)]);
}
// ---------- Runde 4, C1 (Ruling: Datenfelder entscheiden nie; Wiederholung trotzdem ohne Änderung): zwei Zeilen eines neuen Kunden mit gleichem Objekt, Typ und ANr,
// aber verschiedenen Daten (Simulator 102 Liste 1 Z. 2054/2055). Erster Import: Rückfrage „doppelte ANr“ (Standard zusätzlich bzw. später). Wiederholung derselben Datei
// am selben Tag: Herkunft (Datei, Importdatum, Zeile) der aus genau dieser Zeile angelegten Anlage bestimmt sie – 0 Änderungen. Andere Datei/anderer Tag: Klärungsfall.
{
  const rows = [z('Alpha GmbH', '100', 'Haus 3', { anr: '31420', tech: 'MUELLER JOERG', wint: '12' }), z('Alpha GmbH', '100', 'Haus 3', { anr: '31420', tech: 'FISCHER ANNA', wint: '6' })];
  for (const rw of ['zusaetzlich', 'spaeter']) {
    const s = speicherNeu([]), ctx = { datei: 'c1.xlsx', datum: '2026-12-07' }, opt = { herkunft: { datei: 'c1.xlsx', datum: '2026-12-07' } };
    const wahlRf = P => ({ rueckfragen: Object.fromEntries(P.rueckfragen.map(r => [r.schluessel, rw])) });
    let P = planen(s, rows, opt), A = aenderungenAus(P, wahlStandard(P, wahlRf(P)), ctxFuer(s, ctx)); const r = anwenden(A.ops, s, { stand: A.stand });
    pruefe(r.ok && s.alle('anlage').length === (rw === 'zusaetzlich' ? 2 : 1), `C1 ${rw}: erster Import legt an`, s.alle('anlage').length);
    P = planen(s, rows, opt); A = aenderungenAus(P, wahlStandard(P, wahlRf(P)), ctxFuer(s, ctx));
    pruefe(!A.ops.length, `C1 ${rw}: Wiederholung derselben Datei ohne Änderung`, [A.ops.map(o => `${o.op} ${o.art}: ${o.grund}`), P.zeilen.map(x => x.ob[0].zuordnung)]);
    // andere Datei (oder anderer Tag): keine Herkunft → mehrdeutig bleibt Klärungsfall
    for (const h of [{ datei: 'c2.xlsx', datum: '2026-12-07' }, { datei: 'c1.xlsx', datum: '2026-12-08' }]) {
      P = planen(s, rows, { herkunft: h });
      const st = P.zeilen.map(x => x.ob[0].zuordnung.stufe);
      pruefe(rw === 'zusaetzlich' ? st.every(x => x === 'klaerung') : st.every(x => x === 'klaerung'), `C1 ${rw}: ohne passende Herkunft (${h.datei}, ${h.datum}) Klärungsfall`, P.zeilen.map(x => x.ob[0].zuordnung));
    }
  }
}
// ---------- Runde 4, I2 (Simulator Seed 11 Liste 3 Zeile 96): neuer Kunde mit eigener Nr. 73999 und der Nr. 22502 eines Bestandskunden (die die Datei auch dort führt) –
// der neue Kunde erhält nur 73999, die Schlüssel (Rückfrage „später“ → Klärungsfall) bleiben vor und nach dem Anlegen gleich: Wiederholung ohne Änderung
{
  const s = speicherNeu([{ id: 'kM', art: 'kunde', d: { name: 'Kunststofftechnik Mahnke UG', nr: '22502', strasse: 'Ringstraße 173', plz: '49074', ort: 'Osnabrück' } }]);
  const DM = { str: 'Bahnhofstraße 59', ort: '31134 Hildesheim' };
  const rows = [z('Steinkamp Logistik GmbH', '24667', 'Werkstatt', { str: 'Wiesenweg 75', ort: '30173 Hannover', anr: '29721' }), z('Kunststofftechnik Mahnke UG', '22502', 'Seniorenwohnen', { str: 'Ringstraße 173', ort: '49074 Osnabrück', anr: '31103' }),
    z('Druckerei Meinecke e.V.', '22502', 'Druckerei', { ...DM, typ: 'SIBE', anr: '77233' }), z('Druckerei Meinecke e.V.', '73999', 'Druckerei', { ...DM, anr: '29721' })];
  const wahlS = P => ({ rueckfragen: Object.fromEntries(P.rueckfragen.map(r => [r.schluessel, 'spaeter'])) });
  let P = planen(s, rows), A = aenderungenAus(P, wahlStandard(P, wahlS(P)), ctxFuer(s)); const r = anwenden(A.ops, s, { stand: A.stand });
  const kD = s.alle('kunde').find(k => /Meinecke/.test(k.name));
  pruefe(r.ok && kD && kD.nr === '73999' && !(kD.nrs || []).includes('22502'), 'I2 neuer Kunde ohne die Nr. des Bestandskunden', kD);
  P = planen(s, rows); A = aenderungenAus(P, wahlStandard(P, wahlS(P)), ctxFuer(s));
  pruefe(!A.ops.length, 'I2 Wiederholung ohne Änderung (Schlüssel mit allen Nrn. der Zeile)', A.ops.map(o => `${o.op} ${o.art}: ${o.grund} ${o.felder?.schluessel || ''}`));
}
// ---------- Runde 4, I1 (Simulator Seed 8 Liste 12): Zeile ohne Nr. „Immobilien Pieper OHG“ (Name+Anschrift = Bestandskunde k87) neben einer ähnlich benannten Gruppe
// derselben Datei an derselben Anschrift mit eigener, neuer Nr. („Immobilien Pieper Betrieb GmbH“ 93005). Nach Ruling I1 ist der Kunde dieser Gruppe – sobald er im
// Bestand ist – Kandidat; damit Import 1 und Wiederholung gleich sind, ist die Zeile schon im ersten Import Klärungsfall (ähnlicher Kunde in derselben Datei);
// der aus dieser Datei am selben Tag angelegte Kunde der anderen Gruppe ändert den Fall nicht.
{
  const s = speicherNeu([{ id: 'k87', art: 'kunde', d: { name: 'Immobilien Pieper OHG', nr: '27026', strasse: 'Birkenallee 82', plz: '31134', ort: 'Hildesheim' } }]);
  const BA = { str: 'Birkenallee 82', ort: '31134 Hildesheim' }, opt = { herkunft: { datei: 'liste.xlsx', datum: '2026-12-06' } };
  const rows = [z('Immobilien Pieper Betrieb GmbH', '93005', 'Lager', { ...BA, anr: 'P1' }), z('Immobilien Pieper OHG', '', 'Gebäude B', { ...BA, anr: 'P2' })];
  let P = planen(s, rows, opt), A = aenderungenAus(P, wahlStandard(P), ctxFuer(s)); const r = anwenden(A.ops, s, { stand: A.stand });
  pruefe(r.ok && P.zeilen[1].kunde.stufe === 'klaerung' && JSON.stringify(P.zeilen[1].kunde.kandidaten) === '["k87"]', 'I1/Seed 8: ähnliche Gruppe derselben Datei an derselben Anschrift → Klärungsfall schon im ersten Import', P.zeilen[1].kunde);
  P = planen(s, rows, opt); A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.length && P.zeilen[0].kunde.stufe === 'sicher', 'I1/Seed 8: Wiederholung ohne Änderung', [A.ops.map(o => `${o.op} ${o.art}: ${o.grund} ${JSON.stringify(o.felder?.kandidaten)}`), P.zeilen.map(x => x.kunde)]);
  P = planen(s, [rows[1], rows[0]], opt); A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));   // Runde 5: dieselbe Datei umsortiert
  pruefe(!A.ops.length, 'I1/Seed 8: umsortierte Wiederholung ohne Änderung (Herkunft der Geschwistergruppe über den Inhalt)', A.ops.map(o => `${o.op} ${o.art}: ${o.grund} ${JSON.stringify(o.felder?.kandidaten)}`));
}
// ---------- Runde 4 (Simulator 101 Liste 4 Zeile 2853, Standardantwort = Programmentscheidung): Objekt „Werk 2“ umgezogen; SiBe-Zeile mit gleicher ANr am neuen Standort →
// Rückfrage (Ruling 2), Standard „zusätzliche Anlage“ legt „Werk 2“ am neuen Standort an; BMA-Zeile mit gewechselter ANr am neuen Standort → Klärungsfall „Objekt ähnlich“.
// Wiederholung: das heute aus dieser Datei angelegte Objekt ist kein Grund, die BMA-Zeile als neue Anlage anzulegen – Klärungsfall unverändert, 0 Änderungen.
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Bergkamp Gebäudeservice GmbH', nr: '59753', strasse: 'Hauptstraße 115', plz: '30173', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Werk 2', strasse: 'Hauptstraße 115', plz: '30173', ort: 'Hannover' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: 'A14659', vertrag: 'Basis' } }, { id: 'a2', art: 'anlage', d: { objekt: 'o1', typ: 'SIBE', anr: 'A38117', vertrag: 'Basis' } }]);
  const WW = { str: 'Hauptstraße 115', ort: '30173 Hannover', sstr: 'Wiesenweg 246', sort: '30173 Hannover' }, opt = { herkunft: { datei: 'liste.xlsx', datum: '2026-12-06' } };
  const rows = [z('Bergkamp Gebäudeservice GmbH', '59753', 'Werk 2', { ...WW, typ: 'Sicherheitsbeleuchtung', anr: 'A38117' }), z('Bergkamp Gebäudeservice GmbH', '59753', 'Werk 2', { ...WW, anr: 'A146598' })];
  let P = planen(s, rows, opt), A = aenderungenAus(P, wahlStandard(P), ctxFuer(s)); const r = anwenden(A.ops, s, { stand: A.stand });
  pruefe(r.ok && P.zeilen[1].ob[0].zuordnung.stufe === 'klaerung' && s.alle('objekt').length === 2, 'R4/101-2853 erster Import: Klärungsfall, Objekt am neuen Standort aus der Rückfrage', [P.zeilen.map(x => x.ob[0].zuordnung), s.alle('objekt').length]);
  P = planen(s, rows, opt); A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.length, 'R4/101-2853 Wiederholung ohne Änderung', [A.ops.map(o => `${o.op} ${o.art}: ${o.grund}`), P.zeilen.map(x => x.ob[0].zuordnung)]);
}
// ---------- Runde 5, C-1 (Sonden a_herk/a2 des Re-Reviews): Herkunft nur mit gleichem Inhalts-Fingerabdruck der Zeile (importiert.fp); Zeilennummer nachrangig.
// Dieselbe Datei am selben Tag umsortiert → 0 Änderungen; eingefügte bzw. geänderte Zeile → Klärungsfall, nie eine fremde Anlage überschreiben, kein stilles Doppel.
{
  const opt = { herkunft: { datei: 'c1.xlsx', datum: '2026-12-07' } }, ctx = { datei: 'c1.xlsx', datum: '2026-12-07' };
  const wahlRf = P => ({ rueckfragen: Object.fromEntries(P.rueckfragen.map(r => [r.schluessel, 'zusaetzlich'])) });
  const tech = s => s.alle('anlage').map(a => `${a.techniker}/${a.intervall}`).sort().join(',');
  for (const anr of ['31420', '']) {
    const r1 = z('Alpha GmbH', '100', 'Haus 3', { anr, tech: 'MUELLER JOERG', wint: '12' }), r2 = z('Alpha GmbH', '100', 'Haus 3', { anr, tech: 'FISCHER ANNA', wint: '6' }), r0 = z('Alpha GmbH', '100', 'Haus 3', { anr, tech: 'SCHULZ PETER', wint: '3' });
    const basis = rows => { const s = speicherNeu([]); const P = planen(s, rows, opt), A = aenderungenAus(P, wahlStandard(P, wahlRf(P)), ctxFuer(s, ctx)); anwenden(A.ops, s, { stand: A.stand }); return s; };
    let s = basis([r1, r2]); const vor = tech(s);
    let P = planen(s, [r2, r1], opt), A = aenderungenAus(P, wahlStandard(P, wahlRf(P)), ctxFuer(s, ctx));
    pruefe(!A.ops.length, `C-1 anr='${anr}' umsortiert: 0 Änderungen`, [A.ops.map(o => `${o.op} ${o.art}: ${o.grund}`), P.zeilen.map(x => x.ob[0].zuordnung)]);
    s = basis([r1, r2]);
    P = planen(s, [r0, r1, r2], opt); A = aenderungenAus(P, wahlStandard(P, wahlRf(P)), ctxFuer(s, ctx)); anwenden(A.ops, s, { stand: A.stand });
    pruefe(tech(s) === vor && s.alle('anlage').length === 2 && P.zeilen[0].ob[0].zuordnung.stufe === 'klaerung', `C-1 anr='${anr}' Zeile davor eingefügt: keine Anlage überschrieben, eingefügte Zeile Klärungsfall`, [tech(s), vor, P.zeilen.map(x => x.ob[0].zuordnung)]);
    for (const rows of [[r1, r0], [r0, r1]]) {   // Sonde a2: eine Anlage (aus r1), eine weitere Zeile r0 eingefügt
      s = basis([r1]); const v1 = tech(s);
      P = planen(s, rows, opt); A = aenderungenAus(P, wahlStandard(P, wahlRf(P)), ctxFuer(s, ctx)); anwenden(A.ops, s, { stand: A.stand });
      const z0 = P.zeilen.find(x => x.w.tech === 'SCHULZ PETER');
      pruefe(tech(s) === v1 && s.alle('anlage').length === 1 && z0.ob[0].zuordnung.stufe === 'klaerung', `C-1 anr='${anr}' eine Anlage + eingefügte Zeile (${rows[0] === r1 ? 'danach' : 'davor'}): weder überschrieben noch stilles Doppel`, [tech(s), v1, s.alle('anlage').length, P.zeilen.map(x => x.ob[0].zuordnung)]);
    }
  }
}
// ---------- Runde 5 (Simulator-Szenario „gleiche Datei umsortiert“, Seed 1 Liste 2/4): die Reihenfolge der Kunden-Nrn. im Import eines Klärungsfalls folgt der Zeilenfolge –
// umsortierte Datei darf den Fall nicht ändern
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Müller GmbH', nr: '100', nrs: ['200'], strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }]);
  const rows = [z('Müller GmbH', '100', 'Haus A', { str: 'Allee 9', ort: '31134 Hildesheim', anr: '1' }), z('Müller GmbH', '200', 'Haus B', { str: 'Allee 9', ort: '31134 Hildesheim', anr: '2' })];
  const r = importiere(s, rows).r;
  pruefe(r.ok && s.alle('klaerung').length === 1, 'R5 Vorbedingung: Klärungsfall mit zwei Nrn.', s.alle('klaerung').map(k => k.grund));
  const P = planen(s, [rows[1], rows[0]]), A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.length, 'R5 umsortierte Datei: Klärungsfall mit mehreren Nrn. unverändert', A.ops.map(o => `${o.op} ${o.art}: ${o.grund}`));
}
// ---------- Runde 5 (Szenario „gleiche Datei umsortiert“): Kundenangaben eines Falls (Anschrift, Name) stammen aus der ersten Zeile – verschiedene Schreibweisen
// derselben Anschrift in mehreren Zeilen dürfen den Fall bei umsortierter Datei nicht ändern
{
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Logistik Sander KG', nr: '92763', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }]);
  const rows = [z('Logistik Sander KG', '92763', 'Haus A', { str: 'Hauptstraße 183', ort: '31134 Hildesheim', anr: '1' }), z('Logistik Sander KG', '92763', 'Haus B', { str: 'Hauptstr. 183', ort: '31134 Hildesheim', anr: '2' })];
  importiere(s, rows);
  const P = planen(s, [rows[1], rows[0]]), A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(s.alle('klaerung').length === 1 && !A.ops.length, 'R5 umsortierte Datei: Fall mit Anschrift in zwei Schreibweisen unverändert', A.ops.map(o => `${o.op} ${o.art}: ${o.grund}`));
}
// ---------- Runde 5, I-1 (Sonde i2c): Klärungsgruppe „Alpah Bau GmbH“ 555 und neuer Kunde „Zeta Handel AG“ 555 in derselben Datei – Hinweis auf die mehrfach vergebene Nr.
// (nicht blockierend), und die Klärung übernimmt die Nr. nie (sonst zwei Kunden mit Nr. 555)
{
  const KL = await import('../web/js/klaerung.js'); let n = 0;
  for (const umgekehrt of [false, true]) {
    const s = speicherNeu([{ id: 'k9', art: 'kunde', d: { name: 'Alpha Bau GmbH', nr: '', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } }]);
    let rows = [z('Alpah Bau GmbH', '555', 'Halle', { anr: 'X1' }), z('Zeta Handel AG', '555', 'Lager', { str: 'Allee 7', ort: '31134 Hildesheim', anr: 'Y1' })]; if (umgekehrt) rows = rows.reverse();
    const P = planen(s, rows), zA = P.zeilen.find(x => /Alpah/.test(x.w.name)), zZ = P.zeilen.find(x => /Zeta/.test(x.w.name));
    pruefe(P.konflikte.some(k => k.nr === '555') && zA.m.some(([t, m]) => t === 'warnung' && /555/.test(m)) && zZ.status === 'neu' && !P.glob.some(([t]) => t === 'fehler'), `I-1 mehrfach vergebene Nr. mit Klärungsgruppe: Hinweis, nicht blockierend (${umgekehrt ? 'umgekehrt' : 'vorwärts'})`, [P.konflikte, zA.m, zZ.status, P.glob]);
    const A = aenderungenAus(P, wahlStandard(P), ctxFuer(s)); anwenden(A.ops, s, { stand: A.stand });
    const f = s.alle('klaerung').find(x => x.art === 'kunde');
    const e = KL.entscheiden(f, 'zusammen', { links: 'k9' }, s, { uid: a => `${a[0]}x${++n}`, von: 'T', datum: '2026-12-07', zeit: '2026-12-07T10:00:00Z', db: { benutzer: BENUTZER, vertraege: VERTRAEGE, hersteller: [], typen: TYPEN, vorlagen: {} }, darfTypen: false });
    const mit555 = s.alle('kunde').filter(k => [k.nr, ...(k.nrs || [])].includes('555'));
    pruefe(e.ok && mit555.length === 1 && mit555[0].name === 'Zeta Handel AG', `I-1 Klärung übernimmt die mehrfach vergebene Nr. nicht (${umgekehrt ? 'umgekehrt' : 'vorwärts'})`, [e.fehler, s.alle('kunde').map(k => [k.name, k.nr, k.nrs])]);
  }
}
// ---------- Runde 5 (Endlauf 102 zufällig Liste 4 Zeile 319): Bestandskunde ohne Nr., Zeile mit eigener Nr. und anderer Schreibweise desselben Namens (gleicher Schlüssel),
// gleiche Anschrift → sicher über Name+Anschrift, die Nr. wird ergänzt; die Wiederholung (jetzt über die Nr.) darf nicht erst dann umbenennen → Umbenennung schon im ersten Import
{
  const s = speicherNeu([{ id: 'kw', art: 'kunde', d: { name: 'Weserbogen Partner e.K.', nr: '', strasse: 'Industriestraße 12', plz: '30173', ort: 'Hannover' } }]);
  const rows = [z('Weserbogenpartner e.K.', '18291', 'Seniorenwohnen', { str: 'Industriestraße 12', ort: '30173 Hannover', anr: 'W1' })];
  const { r } = importiere(s, rows), k = s.hol('kw');
  const P = planen(s, rows), A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(r.ok && [k.nr, ...(k.nrs || [])].includes('18291') && !A.ops.length, 'R5 Nr. ergänzt bei Name+Anschrift-Treffer: Wiederholung ohne Änderung', [k, A.ops.map(o => `${o.op} ${o.art}: ${o.grund} ${JSON.stringify(o.felder)}`)]);
}
// ---------- Abschluss 1.6.0, Punkt 13
{ // T4: ehemalige Anlage, Datei „Kein Wartungsvertrag“ → bestätigt: ehemalig:false + Kündigungsvermerk; unbestätigt: nichts (bleibt ehemalig, kein Vertrag reaktiviert)
  const start = () => speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Delta GmbH', nr: '400', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Lager', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '601', bez: 'BMA 601', vertrag: 'Basis', ehemalig: true, soll: [true, true, true, true] } }]);
  let s = start(); const rows = [z('Delta GmbH', '400', 'Lager', { anr: '601', vertrag: OHNE })], zl = planen(s, rows).zeilen[0].zeile;
  let x = importiere(s, rows, { wahl: { kuendigungDatei: new Set([`${zl}|0|vertrag`]) } }), a = s.hol('a1');
  pruefe(x.r.ok && a.ehemalig === false && a.vertrag === OHNE && a.gekuendigt?.vorher?.vertrag === 'Basis' && JSON.stringify(a.soll) === '[false,false,false,false]', 'T4: ehemalige Anlage + Datei „Kein Wartungsvertrag“ (bestätigt) → ehemalig:false + Kündigungsvermerk', a);
  s = start(); x = importiere(s, rows); a = s.hol('a1');
  pruefe(x.r.ok && a.ehemalig === true && a.vertrag === 'Basis' && !a.gekuendigt, 'T4: unbestätigt → Anlage bleibt ehemalig (kein stilles Zurückholen unter Vertrag)', a);
}
{ // T9: Herkunftstreffer im ANr-Pfad, während eine andere Zeile derselben Datei mit derselben Anlage als Kandidat Klärungsfall ist – Verhalten festgehalten:
  // die Zeile mit gleichem Inhalt wie bei der Anlage (Herkunft, gleiche Datei, gleicher Tag) ist sicher; die andere bleibt Klärungsfall mit beiden Anlagen; keine Datenänderung
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Herkunft GmbH', nr: '500', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Halle', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '700', bez: 'BMA 700', vertrag: 'Basis', techniker: 'Jörg Müller', soll: [true, true, true, true] } },
    { id: 'a2', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '700', bez: 'BMA 700', vertrag: 'Basis', techniker: 'Jörg Müller', soll: [true, true, true, true] } }]);
  const rows = [z('Herkunft GmbH', '500', 'Halle', { anr: '700', vertrag: 'Basis', tech: 'Jörg Müller' }), z('Herkunft GmbH', '500', 'Halle', { anr: '700', vertrag: 'Basis', tech: 'Anna Fischer' })];
  const fp = planen(s, rows).zeilen[0].fp;
  s.speichere('anlage', 'a1', { importiert: { datei: 'liste.xlsx', datum: '2026-12-06', zeile: 2, fp } });
  const P = planen(s, rows, { herkunft: { datei: 'liste.xlsx', datum: '2026-12-06' } }), [z1, z2] = P.zeilen;
  pruefe(z1.ob[0].zuordnung.stufe === 'sicher' && z1.ob[0].dbId === 'a1' && /Herkunft/.test(z1.ob[0].zuordnung.erkanntUeber || ''), 'T9: Zeile mit gleichem Inhalt (Herkunft) → sicher a1', z1.ob[0].zuordnung);
  pruefe(z2.ob[0].zuordnung.stufe === 'klaerung' && z2.ob[0].zuordnung.kandidaten.includes('a1') && z2.ob[0].zuordnung.kandidaten.includes('a2'), 'T9: andere Zeile Klärungsfall mit beiden Anlagen (auch der per Herkunft zugeordneten)', z2.ob[0].zuordnung);
  const A = aenderungenAus(P, wahlStandard(P), ctxFuer(s));
  pruefe(!A.ops.some(o => o.art !== 'klaerung'), 'T9: keine Datenänderung (nur der Klärungsfall)', A.ops.map(o => `${o.op} ${o.art} ${o.id}`));
}
{ // Vorbedingung T11, I2 (Zwillinge, Seed 104): genau ein Treffer im exakt gleichnamigen Objekt („Haus 6“), daneben eine Anlage mit gleicher ANr und gleichem Typ
  // in einem ähnlichen Objekt („Hs. 6“) desselben Kunden → nicht sicher, Klärungsfall „mehrere mögliche Anlagen“ mit beiden; die Herkunft (gleiche Datei,
  // gleicher Tag, gleicher Fingerabdruck) entscheidet Wiederholungen wie bisher
  const s = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Zwilling GmbH', nr: '600', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus 6', strasse: '', plz: '', ort: '' } },
    { id: 'o2', art: 'objekt', d: { kunde: 'k1', name: 'Hs. 6', strasse: '', plz: '', ort: '' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '24925', bez: 'BMA 24925', vertrag: 'Basis', soll: [true, true, true, true] } },
    { id: 'a2', art: 'anlage', d: { objekt: 'o2', typ: 'BMA', anr: '24925', bez: 'BMA 24925', vertrag: 'Basis', soll: [true, true, true, true] } }]);
  const rows = [z('Zwilling GmbH', '600', 'Haus 6', { anr: '24925', vertrag: 'Basis' })];
  let P = planen(s, rows), zo = P.zeilen[0].ob[0].zuordnung;
  pruefe(zo.stufe === 'klaerung' && zo.grund === 'mehrere mögliche Anlagen' && zo.kandidaten.includes('a1') && zo.kandidaten.includes('a2') && !P.zeilen[0].ob[0].dbId,
    'I2: exakter Objekttreffer neben Zwilling (gleiche ANr/Typ, ähnliches Objekt) → Klärungsfall mit beiden', zo);
  pruefe(!(P.kuendigen || []).some(k => k.id === 'a1' || k.id === 'a2'), 'I2: Kandidaten nicht zur Kündigung vorgeschlagen', P.kuendigen);
  const fp = P.zeilen[0].fp;
  s.speichere('anlage', 'a1', { importiert: { datei: 'liste.xlsx', datum: '2026-12-06', zeile: 2, fp } });
  P = planen(s, rows, { herkunft: { datei: 'liste.xlsx', datum: '2026-12-06' } }); zo = P.zeilen[0].ob[0].zuordnung;
  pruefe(zo.stufe === 'sicher' && P.zeilen[0].ob[0].dbId === 'a1' && /Herkunft/.test(zo.erkanntUeber || ''), 'I2: Herkunft (gleiche Zeile derselben Datei) entscheidet → sicher a1', zo);
  // ohne Zwilling bleibt der exakte Treffer sicher (keine Verschärfung darüber hinaus)
  const s2 = speicherNeu([{ id: 'k1', art: 'kunde', d: { name: 'Zwilling GmbH', nr: '600', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' } },
    { id: 'o1', art: 'objekt', d: { kunde: 'k1', name: 'Haus 6', strasse: '', plz: '', ort: '' } },
    { id: 'o2', art: 'objekt', d: { kunde: 'k1', name: 'Hs. 6', strasse: '', plz: '', ort: '' } },
    { id: 'a1', art: 'anlage', d: { objekt: 'o1', typ: 'BMA', anr: '24925', bez: 'BMA 24925', vertrag: 'Basis', soll: [true, true, true, true] } },
    { id: 'a2', art: 'anlage', d: { objekt: 'o2', typ: 'EMA', anr: '24925', bez: 'EMA 24925', vertrag: 'Basis', soll: [true, true, true, true] } }]);
  P = planen(s2, rows); zo = P.zeilen[0].ob[0].zuordnung;
  pruefe(zo.stufe === 'sicher' && P.zeilen[0].ob[0].dbId === 'a1', 'I2: gleiche ANr im ähnlichen Objekt, aber anderer Typ → exakter Treffer bleibt sicher', zo);
}

// ---------- Lastenheft 16.12.2026 (G3): neuer Kunde am bekannten Objekt (Kundenwechsel) – Anlage bleibt mit Historie, wechselt zum neuen Kunden
{
  const s = speicherNeu();
  importiere(s, [z('Alt Verwaltung GmbH', '8101', 'Rathaus', { sstr: 'Markt 1', sort: '30159 Hannover', vertrag: 'Basis' })]);
  const a0 = s.alle('anlage')[0], o0 = s.alle('objekt')[0], kAlt = s.alle('kunde')[0];
  const { P, r } = importiere(s, [z('Neu Facility AG', '8202', 'Rathaus Hannover', { str: 'Bahnweg 9', sstr: 'Markt 1', sort: '30159 Hannover', vertrag: 'Premium' })], { opt: { vollstaendig: true } });
  const kNeu = s.alle('kunde').find(k => k.name === 'Neu Facility AG'), A = s.alle('anlage');
  pruefe(r.ok && A.length === 1 && A[0].id === a0.id && A[0].kunde === kNeu?.id, 'G3: gleiche Objektanschrift + Typ, anderer Kunde → dieselbe Anlage, Vertragskunde ist der neue Kunde', { A, kNeu });
  pruefe(!(P.kuendigen || []).some(x => x.id === a0.id) && P.zeilen[0].ob[0].kundenwechsel?.anlage === a0.id && P.zeilen[0].status !== 'fehler', 'G3: keine Kündigung, Plan zeigt den Kundenwechsel', P.zeilen[0].ob[0]);
  const o1 = s.hol(o0.id);
  pruefe(ST.verbunden(o1, kNeu.id) && ST.verbunden(o1, kAlt.id) && s.alle('objekt').length === 1, 'G3: neuer Kunde am Objekt verknüpft, alter Kunde bleibt verbunden (ohne Vertrag)', o1);
  pruefe(A[0].vertrag === 'Premium', 'G3: Vertrag aus der neuen Zeile', A[0].vertrag);
}
{ // zwei BMA am Objekt → nicht eindeutig: Klärungsfall „Kundenwechsel am Objekt?“
  const s = speicherNeu();
  importiere(s, [z('Alt Verwaltung GmbH', '8101', 'Rathaus', { sstr: 'Markt 1', sort: '30159 Hannover', anr: '1' }), z('Alt Verwaltung GmbH', '8101', 'Rathaus', { sstr: 'Markt 1', sort: '30159 Hannover', anr: '2' })]);
  const n0 = s.alle('anlage').length;
  const { P } = importiere(s, [z('Neu Facility AG', '8202', 'Rathaus', { sstr: 'Markt 1', sort: '30159 Hannover' })]);
  const ob = P.zeilen[0].ob[0];
  pruefe(n0 === 2 && ob.zuordnung?.stufe === 'klaerung' && ob.zuordnung?.art === 'kundenwechsel?' && s.alle('anlage').length === 2, 'G3: zwei BMA am Objekt → Klärungsfall „kundenwechsel?“, keine neue Anlage', ob.zuordnung);
}

console.log(`Übernahme: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
