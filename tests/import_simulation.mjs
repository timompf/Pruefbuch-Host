// Simulator der Abschlussprüfung (Spec 1.6.0, Abschnitt 8): Planung (kundenPlanen) + Änderungsliste (aenderungenAus) + Übernahme (anwenden)
// Liste für Liste über einen In-Memory-Speicher, mit festgelegten Benutzerentscheidungen (Klärung, Rückfragen, Kündigung), und Soll-Prüfung nach
// jedem Schritt. Nur erfundene Testdaten aus tests/import_generator.mjs.
//
// Aufruf: node tests/import_simulation.mjs [--seed N] [--laeufe K] [--gross] [--listen n] [--still] [--politik richtig,spaeter,zufaellig] [--bis k]
//   ohne Angaben: Seeds 1–20 (Standard-Seed 1, 20 Läufe); --seed N allein: nur Seed N; --seed N --laeufe K: Seeds N … N+K−1
//   --politik: nur diese Politiken; --bis k: nur die ersten k Listen (Fehlersuche; Umgebungsvariable SIM_DEBUG=seed:politik:liste:zeile[:zeile…] zeigt Zeilen)
//   Konvergenz: jede Liste wird ein zweites Mal übernommen (0 Änderungen einschl. Klärungsfälle, nur Importprotokoll) und ein drittes Mal geplant (0).
//   --gross: drei große Läufe (Seeds 101–103; 1 450 Kunden + Klassen, vollständige Listen ≈ 4 500–4 950 Zeilen, ein Kunde mit 100 Anlagen); --listen n: Listen je Lauf (Standard 12, groß 4)
// Ergebnis je Seed: tests/ergebnisse/import-<seed>.json; Ausgabe je Liste und Summe. Exit 1 bei Falschzusammenführung (durch das Programm)
// oder Integritätsfehler; Fehlentscheidungen der Zufallspolitik werden getrennt gezählt (Benutzerfehler, kein Programmfehler).
//
// Je Seed drei Politiken auf demselben Grundbestand und denselben Listen:
//   richtig   – Klärung nach Soll (Zusammenführen mit dem richtigen Kandidaten, „Beide behalten“ wenn neu, sonst „Später“), Rückfragen nach Soll,
//               Kündigung: genau die laut Soll gekündigten Anlagen der Vorschlagsliste ankreuzen
//   spaeter   – alle Klärungsfälle „Später“, Rückfragen „später“, nie eine Kündigung bestätigen
//   zufaellig – Klärung: zufällige der fünf Aktionen (Seed), Rückfragen zufällig, Kündigung: zufällige Teilmenge der laut Soll richtigen
// Zusätzlich je Seed: Wiederholung jeder Liste (0 Datenänderungen), Fehlerinjektion beim Schreiben (Bestand unverändert), veralteter Stand,
// Reihenfolgetest A-B-C / C-A-B / B-C-A (gleicher Endbestand bis auf IDs).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as ST from '../web/js/stamm.js';
import { kundenPlanen, FELDER_EDIT, KOPF, MAX_ZEILEN } from '../web/js/kundenplan.js';
import { aenderungenAus } from '../web/js/importaenderungen.js';
import { anwenden, FEHLER_STAND } from '../web/js/importuebernahme.js';
import * as KL from '../web/js/klaerung.js';
import { nameSchluessel, nameVergleich, adresse, anrKern } from '../web/js/abgleich.js';
import * as G from './import_generator.mjs';
import { speicherNeu, zustand } from './helfer/speicher.mjs';

const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OHNE = G.OHNE;
const DB = { benutzer: G.BENUTZER, vertraege: G.VERTRAEGE, hersteller: G.HERSTELLER, typen: G.TYPEN, vorlagen: {} };
const POLITIKEN = ['richtig', 'spaeter', 'zufaellig'];
const GROSS_KUNDEN = 1450;   // große Läufe: vollständige Listen bleiben auch nach 12 Listen unter MAX_ZEILEN (bei 1 650 Kunden und den Klassen aus Fix-Runde 1 bis 5 557 Zeilen)
const ms = t0 => Math.round((performance.now() - t0) * 10) / 10;
const txt = v => String(v ?? '').replace(/\s+/g, ' ').trim();

/** Bestand für kundenPlanen wie dbStand() in kundenimport.js (zusammengeführte Anlagen nehmen nicht teil) */
const dbAus = s => ({ kunden: s.alle('kunde'), objekte: s.alle('objekt').map(o => ({ ...o, kunden: ST.kundenDesObjekts(o).map(v => v.kunde) })), anlagen: s.alle('anlage').filter(a => !a.zusammengefuehrt).map(a => ({ ...a, ehemalig: !!a.ehemalig, gekuendigt: a.gekuendigt || null })), klaerungen: s.alle('klaerung'), ...DB });   // wie dbStand im Browser (Klärungsfälle: Punkt 1)
const aktivK = k => k && !k.zusammengefuehrt && !k.ausgeblendet;
const aktivA = a => a && !a.zusammengefuehrt && !a.ehemalig;

// ---------------------------------------------------------------- Soll-Zuordnung (Ist-Datensatz → wahre Identität)
class Soll {
  constructor(welt, s) {
    this.welt = welt; this.s = s;
    this.wA = new Map(welt.anlagen.map(a => [a.id, a])); this.wK = new Map(welt.kunden.map(k => [k.id, k]));
    this.K = new Map(); this.A = new Map();          // ist → Map(soll → Herkunft 'bestand'|'system'|'nutzer')
    this.nutzerDoppel = new Map();                   // Soll-Anlage → Set(Ist-Datensätze, die als Doppel durch eine falsche Benutzerentscheidung entstanden sind)
    this.rK = new Map(); this.rA = new Map();        // soll → Set(ist)
    this.listen = new Map();                         // Dateiname → Map(zeile → soll)
    this.ursache = new Map();                        // `${datei}|${zeile}|${typ}` → Einordnung beim Planen ('FN', 'neu', 'rueckfrage-nutzer', …)
    for (const k of s.alle('kunde')) this.setzK(k.id, k.id, 'bestand');
    for (const a of s.alle('anlage')) this.setzA(a.id, a.id, 'bestand');
  }
  setz(M, R, ist, soll, her) { if (!M.has(ist)) M.set(ist, new Map()); if (!M.get(ist).has(soll)) M.get(ist).set(soll, her); if (!R.has(soll)) R.set(soll, new Set()); R.get(soll).add(ist); }
  setzK(ist, soll, her) { this.setz(this.K, this.rK, ist, soll, her); }
  setzA(ist, soll, her) { this.setz(this.A, this.rA, ist, soll, her); }
  hatK(ist, soll) { return !!this.K.get(ist)?.has(soll); }
  hatA(ist, soll) { return !!this.A.get(ist)?.has(soll); }
  /** aktive Ist-Datensätze zu einer Soll-Identität */
  istK(soll) { return [...(this.rK.get(soll) || [])].filter(id => aktivK(this.s.hol(id))); }
  istA(soll) { return [...(this.rA.get(soll) || [])].filter(id => aktivA(this.s.hol(id))); }
  /** wie istK/istA, ohne Zuordnungen, die nur durch eine falsche Benutzerentscheidung (Politik zufällig) entstanden sind */
  istKsys(soll) { return this.istK(soll).filter(id => this.K.get(id)?.get(soll) !== 'nutzer'); }
  istAsys(soll) { return this.istA(soll).filter(id => this.A.get(id)?.get(soll) !== 'nutzer'); }
  /** Runde 4 (Punkt 5): Benutzerfolge nur, solange der durch die Fehlentscheidung entstandene Doppel-Datensatz besteht (aktiv ist) */
  merkeNutzerDoppel(S, ids) { if (!this.nutzerDoppel.has(S)) this.nutzerDoppel.set(S, new Set()); for (const id of ids) this.nutzerDoppel.get(S).add(id); }
  nutzerDoppelAktiv(S) { return [...(this.nutzerDoppel.get(S) || [])].some(id => aktivA(this.s.hol(id))); }
  /** Kunde einer Anlage im Bestand (über Objekt, zusammengeführte Kunden verfolgt) */
  kundeVon(aid) { const a = this.s.hol(aid); const o = a?.objekt ? this.s.hol(a.objekt) : null; let k = this.s.hol(a?.kunde || ST.kundenDesObjekts(o)[0]?.kunde), n = 0; while (k?.zusammengefuehrt && n++ < 10) k = this.s.hol(k.zusammengefuehrt.in); return k; }
  /** Soll-Anlage zu Zeile und Typ */
  sollAnlage(zs, typ) { if (!zs) return null; const L = zs.anlageIds.filter(id => this.wA.get(id)?.typ === typ); return L.length === 1 ? L[0] : null; }
  /** neue Datensätze (nach einem Schreibschritt) zuordnen: Anlage über importiert {datei, zeile} und Typ, Kunde über seine Anlagen */
  registrieren(kontext, F, M, her = 'system') {
    const neuA = this.s.alle('anlage').filter(a => !this.A.has(a.id));
    for (const a of neuA) {
      const q = a.importiert || {}, zs = this.listen.get(q.datei)?.get(q.zeile), S = this.sollAnlage(zs, a.typ);
      if (!S) { F.push(`Anlage ${a.id} (Datei ${q.datei}, Zeile ${q.zeile}, Typ ${a.typ}) lässt sich keiner Soll-Anlage zuordnen`); continue; }
      const vorher = this.istA(S);
      this.setzA(a.id, S, her);
      if (vorher.length) {
        const u = kontext === 'entscheidung' ? (her === 'nutzer' ? 'entscheidung-nutzer' : 'entscheidung') : this.ursache.get(`${q.datei}|${q.zeile}|${a.typ}`) || 'unbekannt';
        M.doppelEntstanden.push({ art: 'anlage', soll: S, ist: a.id, ursache: u, datei: q.datei, zeile: q.zeile });
        if (/nutzer/.test(u)) this.merkeNutzerDoppel(S, [a.id]);   // Doppel aus einer ausdrücklich zufällig gewählten, falschen Benutzerentscheidung (Runde 4: Standardantworten zählen nicht)
        if ((u === 'unbekannt' || u === 'neu') && !this.istAsys(S).filter(id => id !== a.id).length) { M.doppelEntstanden.at(-1).ursache = 'frueher-nutzer'; this.merkeNutzerDoppel(S, vorher.filter(id => this.A.get(id)?.get(S) === 'nutzer')); }   // Gegenstück nur durch frühere Fehlentscheidung
        else if (u === 'unbekannt' || u === 'neu') F.push(`Doppel Anlage ${S} (${a.id} neben ${vorher.join(', ')}) ohne erkannten Grund (Datei ${q.datei}, Zeile ${q.zeile}, Einordnung ${u})`);
      }
    }
    const neuK = this.s.alle('kunde').filter(k => !this.K.has(k.id));
    for (const k of neuK) {
      const ob = new Set(this.s.alle('objekt').filter(o => ST.verbunden(o, k.id)).map(o => o.id));
      const S = new Set(this.s.alle('anlage').filter(a => ob.has(a.objekt)).flatMap(a => [...(this.A.get(a.id)?.keys() || [])]).map(id => this.wA.get(id)?.kunde).filter(Boolean));
      if (!S.size) { F.push(`Kunde ${k.id} „${k.name}“ ohne Anlage mit Soll-Zuordnung`); continue; }
      const vorher = [...S].flatMap(x => this.istK(x)).filter(id => id !== k.id);
      for (const x of S) this.setzK(k.id, x, her);
      if (S.size > 1) { M.fpKunde.push({ quelle: her === 'nutzer' ? 'nutzer' : kontext, ist: k.id, soll: [...S], grund: 'neuer Kunde aus Zeilen verschiedener Firmen' }); }
      if (vorher.length) { let u = kontext === 'entscheidung' ? (her === 'nutzer' ? 'entscheidung-nutzer' : 'entscheidung') : (M.fnKundeIds.has([...S][0]) ? 'FN' : 'unbekannt');
        if (u === 'unbekannt' && ![...S].flatMap(x => this.istKsys(x)).filter(id => id !== k.id).length) u = 'frueher-nutzer';   // Gegenstück nur durch frühere Fehlentscheidung
        M.doppelEntstanden.push({ art: 'kunde', soll: [...S], ist: k.id, ursache: u });   // Runde 4 (Punkt 5): wieder wirksam (stand im Kommentar)
        if (u === 'unbekannt') F.push(`Doppel Kunde ${[...S].join('/')} (${k.id} neben ${vorher.join(', ')}) ohne erkannten Grund`); }
    }
  }
}

// ---------------------------------------------------------------- Bewertung eines Plans (Kunden je Dateigruppe, Anlagen je Typ einer Zeile)
function neueKennzahlen() {
  const k = () => ({ verarbeitet: 0, sicher: 0, sicherRichtig: 0, neu: 0, neuRichtig: 0, klaerung: 0, klaerungRichtig: 0, klaerungUnnoetig: 0, klaerungFalsch: 0, klaerungGemischt: 0, fp: 0, fn: 0 });
  return { kunden: k(), anlagen: { ...k(), fnFolge: 0, fnKlaerung: 0, rueckfragen: 0, rueckfragenRichtig: 0, dateiDoppelt: 0 }, fehlerzeilen: { gesamt: 0, absichtlich: 0, ohneNrNeu: 0, unerwartet: [] },
    fpKunde: [], fpAnlage: [], fnKunde: [], fnAnlage: [], fnKundeIds: new Set(), doppelEntstanden: [], kuendigung: { vorgeschlagen: 0, bestaetigt: 0, falschVorgeschlagen: [], falschSystem: [], lautDatei: 0, ausEntscheidung: 0 },
    gruende: { kunde: {}, anlage: {} }, reaktivierungen: 0, entscheidungen: { zusammen: 0, links: 0, rechts: 0, beide: 0, spaeter: 0, nichtAusfuehrbar: [], nutzerFalsch: 0, nutzerFalschZusammen: 0 }, ergaenzt: { kunde: 0, objekt: 0 } };
}
/** P bewerten (vor dem Schreiben). quelle: 'import' | 'klaerung' (Zeilen eines Kunden-Falls, Kunde fest entschieden) */
function bewerten(P, L, T, M, quelle) {
  const LS = T.listen.get(L.name), fp = quelle === 'import' ? 'system' : 'klaerung-auto';
  const gruppen = new Map();
  for (const z of P.zeilen) {
    const zs = LS.get(z.zeile);
    if (z.status === 'fehler') {
      const fm = z.m.filter(([s]) => s === 'fehler').map(([, t]) => t);
      if (quelle === 'import') { for (const id of zs?.anlageIds || []) T.fehlerzeilenSoll.add(id); M.fehlerzeilen.gesamt++; if (zs?.defekt) M.fehlerzeilen.absichtlich++; else if (zs?.abw?.includes('kundennr_leer') && fm.every(t => t === 'Kunden-Nr. fehlt.')) M.fehlerzeilen.ohneNrNeu++; else M.fehlerzeilen.unerwartet.push({ zeile: z.zeile, meldung: z.m.filter(([s]) => s === 'fehler').map(([, t]) => t).join(' ') }); }
      continue;
    }
    if (quelle === 'import' && z.m.some(([st, t]) => st === 'warnung' && /^(Kunden-Nr\. fehlt|KdName \(Kundenname\) fehlt)/.test(t))) { for (const id of zs?.anlageIds || []) T.fehlerzeilenSoll.add(id); if (zs?.kundeId) T.lueckenKunden.add(zs.kundeId); }   // 1.8.0: Lückenzeile wird übernommen – Reihenfolge-Ausnahme (b) wie früher die Fehlerzeile
    if (zs?.defekt && quelle === 'import') M.fehlerzeilen.unerwartet.push({ zeile: z.zeile, meldung: `absichtlich defekte Zeile (${zs.defekt}) nicht als Fehler erkannt` });
    if (!zs || zs.leer || z.status === 'entfaellt') continue;
    if (!gruppen.has(z.gk)) gruppen.set(z.gk, []); gruppen.get(z.gk).push(z);
  }
  // Kunden
  for (const [, Z] of gruppen) {
    const z0 = Z[0], S = [...new Set(Z.map(z => LS.get(z.zeile).kundeId))], st = z0.kunde.stufe;
    if (quelle === 'import') M.kunden.verarbeitet++;
    const vorh = S.filter(x => T.istKsys(x).length);
    if (st === 'sicher') {
      if (quelle === 'import') M.kunden.sicher++;
      const falsch = S.filter(x => !T.hatK(z0.kundeDb, x));
      if (falsch.length) M.fpKunde.push({ quelle: fp, liste: L.name, zeile: z0.zeile, ist: z0.kundeDb, soll: falsch, istSoll: [...(T.K.get(z0.kundeDb)?.keys() || [])], name: z0.w.name, grund: z0.kunde.erkanntUeber });
      else if (quelle === 'import') M.kunden.sicherRichtig++;
    } else if (st === 'klaerung') {
      M.kunden.klaerung++; M.gruende.kunde[z0.kunde.grund] = (M.gruende.kunde[z0.kunde.grund] || 0) + 1;
      const kand = z0.kunde.kandidaten;
      if (S.length > 1) M.kunden.klaerungGemischt++;
      else if (kand.some(c => T.hatK(c, S[0]))) M.kunden.klaerungRichtig++;
      else if (!vorh.length) M.kunden.klaerungUnnoetig++;
      else M.kunden.klaerungFalsch++;
    } else {   // neu
      if (quelle === 'import') M.kunden.neu++;
      if (S.length > 1) M.fpKunde.push({ quelle: fp, liste: L.name, zeile: z0.zeile, ist: null, soll: S, name: z0.w.name, grund: 'Zeilen verschiedener Firmen in der Datei als ein neuer Kunde gebündelt' });
      if (vorh.length) { M.kunden.fn++; for (const x of vorh) M.fnKundeIds.add(x); M.fnKunde.push({ liste: L.name, zeile: z0.zeile, soll: vorh, ist: vorh.flatMap(x => T.istK(x)), name: z0.w.name, meldungen: z0.m.filter(([s]) => s !== 'info').map(([, t]) => t).slice(0, 4) }); }
      else if (S.length === 1 && quelle === 'import') M.kunden.neuRichtig++;
    }
  }
  // Anlagen
  for (const [, Z] of gruppen) for (const z of Z) {
    if (z.kunde.stufe === 'klaerung') continue;
    const zs = LS.get(z.zeile);
    z.ob.forEach((ob, i) => {
      if (ob.doppelt) { M.anlagen.dateiDoppelt++; return; }
      const S = T.sollAnlage(zs, ob.typ), zo = ob.zuordnung || {}, key = `${L.name}|${z.zeile}|${ob.typ}`;
      M.anlagen.verarbeitet++;
      if (!S) { M.fpAnlage.push({ quelle: fp, liste: L.name, zeile: z.zeile, grund: `kein Soll für Typ ${ob.typ}` }); return; }
      const vorh = T.istAsys(S);
      if (ob.dbId) {
        M.anlagen.sicher++;
        // Abschluss 1.6.0: zugeordnete Anlage besteht nur durch Fehlentscheidungen der Zufallspolitik (alle Herkünfte „nutzer“, z. B. „Nur Import übernehmen“ statt
        // „Zusammenführen“ bei zwei Bestandszwillingen) – Folge der Benutzerentscheidung (Ruling „zufaellig-Zuordnung … solange der verursachte Doppel-Datensatz besteht“),
        // getrennt ausgewiesen (quelle „nutzer“), nicht als Programmfehler gezählt.
        // T11 (I2, eingeengt): nur, wenn der Datensatz als Doppel einer falschen Benutzerentscheidung vermerkt ist (T.nutzerDoppel seines Soll) UND dieses Soll mit dem
        // Soll der Zeile in Anlagennummer und Typ übereinstimmt (Zwillinge, die das Programm nicht unterscheiden kann) – sonst zählt die Zuordnung als Programmfehler
        const her = [...(T.A.get(ob.dbId)?.values() || [])], wS = T.wA.get(S);
        const zwilling = x => { const wx = T.wA.get(x); return !!(wx && wS && wx.typ === wS.typ && anrKern(wx.anr) && anrKern(wx.anr) === anrKern(wS.anr)); };
        const nutzerDoppel = her.length > 0 && her.every(h => h === 'nutzer') && aktivA(T.s.hol(ob.dbId))
          && [...(T.A.get(ob.dbId)?.keys() || [])].some(x => T.nutzerDoppel.get(x)?.has(ob.dbId) && zwilling(x));
        if (!T.hatA(ob.dbId, S)) M.fpAnlage.push({ quelle: nutzerDoppel ? 'nutzer' : fp, liste: L.name, zeile: z.zeile, ist: ob.dbId, soll: S, istSoll: [...(T.A.get(ob.dbId)?.keys() || [])], istHerkunft: her, grund: zo.erkanntUeber });
        else { M.anlagen.sicherRichtig++; if (ob.diff?.some(d => d.k === 'reaktivieren')) M.reaktivierungen++; if (ob.diff?.some(d => d.kuendigung)) M.kuendigung.lautDatei++; }
        T.ursache.set(key, 'sicher');
      } else if (zo.stufe === 'klaerung') {
        M.anlagen.klaerung++; if (quelle === 'import') M.gruende.anlage[zo.grund] = (M.gruende.anlage[zo.grund] || 0) + 1;
        if (zo.kandidaten.some(c => T.hatA(c, S))) M.anlagen.klaerungRichtig++; else if (!vorh.length) M.anlagen.klaerungUnnoetig++; else M.anlagen.klaerungFalsch++;
        T.ursache.set(key, 'klaerung');
      } else {
        M.anlagen.neu++;
        const rf = ob.rueckfrage ? P.rueckfragen.find(r => r.schluessel === ob.rueckfrage) : null;
        if (rf) {
          M.anlagen.rueckfragen++;
          const vid = rf.vorhanden?.id, vz = rf.vorhanden?.zeile;
          const gleich = vid ? T.hatA(vid, S) : vz ? LS.get(vz)?.anlageIds.includes(S) : false;
          if (gleich) { M.anlagen.rueckfragenRichtig++; T.ursache.set(key, 'rueckfrage-gleich'); return; }
        }
        if (vorh.length) {
          const folge = !z.kundeDb || !vorh.some(id => T.kundeVon(id)?.id === z.kundeDb);
          M.anlagen.fn++; if (folge) M.anlagen.fnFolge++;
          M.fnAnlage.push({ quelle, liste: L.name, zeile: z.zeile, soll: S, ist: vorh, folge, anr: ob.anr, typ: ob.typ, objekt: z.w.bez, meldungen: z.m.filter(([s]) => s !== 'info').map(([, t]) => t).slice(0, 4) });
          T.ursache.set(key, 'FN');
        } else { M.anlagen.neuRichtig++; T.ursache.set(key, rf ? 'rueckfrage-anders' : 'neu'); }
      }
    });
  }
}

// ---------------------------------------------------------------- Entscheidungen (Politiken)
function rueckfrageWahl(P, L, T, politik, r) {
  const LS = T.listen.get(L.name), w = {};
  for (const rf of P.rueckfragen) {
    if (rf.fall === 'ergaenzen') { w[rf.schluessel] = politik === 'zufaellig' && r() < 0.5 ? 'anr_ergaenzen' : 'ohne_anr'; continue; }
    if (politik === 'spaeter') { w[rf.schluessel] = 'spaeter'; continue; }
    if (politik === 'zufaellig') { w[rf.schluessel] = r() < 0.5 ? 'spaeter' : 'zusaetzlich'; continue; }
    const z = P.zeilen.find(x => x.zeile === rf.zeile), S = T.sollAnlage(LS.get(rf.zeile), z.ob[rf.ob].typ);
    const gleich = rf.vorhanden?.id ? T.hatA(rf.vorhanden.id, S) : LS.get(rf.vorhanden?.zeile)?.anlageIds.includes(S);
    w[rf.schluessel] = gleich ? 'spaeter' : 'zusaetzlich';
  }
  return w;
}
/** gleiche Soll-Anlage oder Zwilling (gleicher ANr-Kern und Typ in der wahren Welt) */
function zwillingSoll(T, x, s) {
  if (x === s) return true;
  const wx = T.wA.get(x), ws = T.wA.get(s);
  return !!(wx && ws && wx.typ === ws.typ && anrKern(wx.anr) && anrKern(wx.anr) === anrKern(ws.anr));
}
function kuendigWahl(P, L, T, politik, r, M) {
  const gek = new Set(L.gekuendigt), inListe = new Set(L.soll.flatMap(s => s.anlageIds)), wahl = new Set();
  M.kuendigung.vorgeschlagen += P.kuendigen.length;
  // Runde 5 (I-2): „gekündigt, nicht vorgeschlagen“ – als mögliches Doppel aufgeführte Anlage, deren Soll laut Liste wirklich gekündigt ist (Kennzahl, kein Fehler)
  if (L.vollstaendig) for (const a of P.nichtVorgeschlagen || []) { const S = [...(T.A.get(a.id)?.keys() || [])]; M.kuendigung.nichtVorgeschlagen = (M.kuendigung.nichtVorgeschlagen || 0) + 1; if (S.length && S.every(x => gek.has(x))) M.kuendigung.gekuendigtNichtVorgeschlagen = (M.kuendigung.gekuendigtNichtVorgeschlagen || 0) + 1; }
  const zugeordnet = new Set(P.zeilen.flatMap(z => z.ob.map(o => o.dbId).filter(Boolean)));   // in diesem Import zugeordnete Bestandsanlagen
  for (const a of P.kuendigen) {
    const S = [...(T.A.get(a.id)?.keys() || [])], wirklich = S.length > 0 && S.every(x => gek.has(x));
    // Fix-Runde 2 (Ruling C): falscher Kündigungsvorschlag zählt wie eine Falschzusammenführung – außer als Folge einer früheren falschen Benutzerentscheidung
    // (Ist-Datensatz oder ein Gegenstück derselben Soll-Anlage nur durch eine Entscheidung „nutzer“ entstanden/zugeordnet)
    // T11 Fix-Runde 1 (eingeengt wie die FP-Regel): nur, wenn der Vorschlag auf ein vermerktes Doppel aus einer falschen Benutzerentscheidung zurückgeht –
    // die Anlage ist selbst ein solches Doppel, oder ein aktives solches Doppel derselben Soll-Anlage bzw. eines Zwillings (gleicher ANr-Kern und Typ) besteht
    // (a) die vorgeschlagene Anlage ist selbst ein solches Doppel; (b) die Zeile der Soll-Anlage ist in diesem Import einem solchen (aktiven) Doppel zugeordnet
    const grund = { selbst: false, zugeordnet: false, zwilling: false };
    for (const s of S) for (const [x, ids] of T.nutzerDoppel) { if (!zwillingSoll(T, x, s)) continue;
      for (const id of ids) { const g = id === a.id ? 'selbst' : zugeordnet.has(id) && aktivA(T.s.hol(id)) ? 'zugeordnet' : null; if (g) { grund[g] = true; if (x !== s) grund.zwilling = true; } } }
    const nutzerFolge = grund.selbst || grund.zugeordnet;
    if (!wirklich && nutzerFolge) { const g = M.kuendigung.nutzerFolgeGrund = M.kuendigung.nutzerFolgeGrund || { selbst: 0, zugeordnet: 0, nurZwilling: 0 };
      if (grund.selbst) g.selbst++; else g.zugeordnet++; if (grund.zwilling && !S.some(s => (T.nutzerDoppel.get(s) || new Set()).size)) g.nurZwilling++; }
    const nutzerFolgeAlt = S.some(x => T.nutzerDoppelAktiv(x) || T.A.get(a.id)?.get(x) === 'nutzer' || T.istA(x).some(id => T.A.get(id)?.get(x) === 'nutzer'));   // bisherige, breite Regel (nur Kennzahl)
    if (!wirklich && nutzerFolgeAlt && !nutzerFolge) M.kuendigung.nurAlteRegel = (M.kuendigung.nurAlteRegel || 0) + 1;
    if (!wirklich) { M.kuendigung.falschVorgeschlagen.push({ liste: L.name, ist: a.id, soll: S, inListe: S.some(x => inListe.has(x)), nutzerFolge });
      if (!nutzerFolge) M.kuendigung.falschSystem.push({ ist: a.id, soll: S, inListe: S.some(x => inListe.has(x)), objekt: a.objekt, anr: a.anr, typ: a.typ }); }
    if (politik === 'richtig' && wirklich) wahl.add(a.id);
    if (politik === 'zufaellig' && wirklich && r() < 0.5) wahl.add(a.id);
  }
  return wahl;
}
/** Kündigungen laut Datei (Abschluss 1.6.0, Punkt 4: vorgeschlagen, Standard nicht angehakt) – Politik: „richtig“ bestätigt alle (die Datei sagt „Kein Wartungsvertrag“,
 *  das ist der Wille des Nutzers), „zufaellig“ jede zweite (Zufall), „spaeter“ keine (bewusst nicht bestätigt: Anlage bleibt unter Vertrag, kein Fehler) */
function kuendDateiWahl(P, politik, r, M) {
  const w = new Set();
  for (const z of P.zeilen) { if (z.status === 'fehler' || z.status === 'klaerung') continue; z.ob.forEach((o, i) => { if (!o.dbId || !o.diff?.some(d => d.k === 'vertrag' && d.kuendigung)) return;
    if (politik === 'richtig' || (politik === 'zufaellig' && r() < 0.5)) w.add(`${z.zeile}|${i}|vertrag`); }); }
  M.kuendigung.lautDateiBestaetigt = (M.kuendigung.lautDateiBestaetigt || 0) + w.size;
  return w;
}
/** Soll eines Klärungsfalls: { art, S (Soll-ID), gemischt } */
function fallSoll(f, T) {
  const LS = T.listen.get(f.quelle?.datei);
  if (!LS) return null;
  if (f.art === 'kunde') { const S = [...new Set((f.zeilen || []).map(z => LS.get(z)?.kundeId).filter(Boolean))]; return { art: 'kunde', S: S.length === 1 ? S[0] : null, gemischt: S.length > 1 }; }
  const an = f.import?.anlage || {}; return { art: 'anlage', S: T.sollAnlage(LS.get(an.zeile), an.typ) };
}
function orakel(f, T, s) {
  const fs_ = fallSoll(f, T); if (!fs_ || !fs_.S) return { aktion: 'spaeter', grund: fs_?.gemischt ? 'Zeilen verschiedener Firmen' : 'Soll unbekannt' };
  const kand = (f.kandidaten || []).filter(id => { const x = s.hol(id); return x && !x.zusammengefuehrt; });
  const hat = fs_.art === 'kunde' ? id => T.hatK(id, fs_.S) : id => T.hatA(id, fs_.S);
  const c = kand.find(hat);
  // Zeile mit der Kunden-Nr. einer anderen Firma (Fehler in der Liste): Kunden-Nrn. nicht übernehmen bzw. Importdaten verwerfen
  const LS = T.listen.get(f.quelle?.datei), fremd = (f.zeilen || []).some(z => LS?.get(z)?.abw?.includes('nr_fremd'));
  if (c) return { aktion: 'zusammen', links: c, S: fs_.S, ...(fremd && fs_.art === 'kunde' ? { wahl: { 'kunde.nrs': 'links' } } : {}) };
  if (fremd) return { aktion: 'links', grund: 'Kunden-Nr. einer anderen Firma in der Datei', S: fs_.S };
  const vorh = fs_.art === 'kunde' ? T.istK(fs_.S) : T.istA(fs_.S);
  if (!vorh.length) return { aktion: 'beide', S: fs_.S };
  return { aktion: 'spaeter', grund: 'richtiger Datensatz nicht unter den Kandidaten', S: fs_.S };
}
/** Zeilen eines Kunden-Falls so planen wie klaerung.js (zeilenPlanen), um die Anlagenzuordnung der Übernahme zu bewerten */
function fallZeilenPlanen(f, s, kundeFest) {
  const KOPFZEILE = FELDER_EDIT.map(x => KOPF[x][0]), rows = [KOPFZEILE];
  (f.import?.zeilen || []).forEach((r, i) => { const n = Number.isInteger(r.zeile) && r.zeile > 1 && r.zeile <= 5001 ? r.zeile : i + 2; rows[n - 1] = FELDER_EDIT.map(x => String(r[x] ?? '')); });
  for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
  const o = f.optionen || {};
  return kundenPlanen(rows, { einheit: o.einheit || 'min', techniker: o.techniker || 'auto', technikerWahl: o.technikerWahl || {}, unbekannteTypen: 'auslassen', kundeFest }, dbAus(s));
}
function entscheidenAlle(s, T, L, politik, r, M, F, ctxK) {
  const behandelt = new Set();
  for (let runde = 0; runde < 8; runde++) {
    const offen = s.alle('klaerung').filter(k => k.status === 'offen' && !k.bestand && !behandelt.has(k.id)).sort((a, b) => a.id.localeCompare(b.id));
    if (!offen.length) break;
    for (const f0 of offen) {
      behandelt.add(f0.id);
      const f = s.hol(f0.id); if (!f || f.status !== 'offen') continue;
      const o = orakel(f, T, s);
      let aktion = o.aktion, links = o.links || '';
      if (politik === 'spaeter') aktion = 'spaeter';
      if (politik === 'zufaellig') {
        aktion = KL.AKTIONEN[Math.floor(r() * KL.AKTIONEN.length)];
        const kand = (f.kandidaten || []).filter(id => s.hol(id) && !s.hol(id).zusammengefuehrt);
        links = kand.length ? kand[Math.floor(r() * kand.length)] : '';
      }
      // Fehlentscheidung: andere Aktion/anderer Kandidat als das Orakel – oder dessen nötige Feldwahl (fremde Kunden-Nr. abwählen) nicht getroffen
      const nutzerFalsch = politik === 'zufaellig' && ((!(aktion === o.aktion && (aktion !== 'zusammen' || links === o.links)) && aktion !== 'spaeter' && aktion !== 'links') || (aktion === 'zusammen' && !!o.wahl) || (aktion !== 'links' && aktion !== 'spaeter' && o.grund === 'Kunden-Nr. einer anderen Firma in der Datei'));
      if (nutzerFalsch && f.art === 'kunde' && links) T.nutzerKunden.add(links);
      // Bewertung der automatischen Zuordnung bei „Zusammenführen“ eines Kunden-Falls (Zeilen werden mit dem gewählten Kunden geplant)
      if (aktion === 'zusammen' && f.art === 'kunde' && links) {
        try { const P = fallZeilenPlanen(f, s, links); const M2 = neueKennzahlen(); bewerten(P, { name: f.quelle.datei }, T, M2, 'klaerung');
          if (!nutzerFalsch) { M.fpAnlage.push(...M2.fpAnlage); M.fpKunde.push(...M2.fpKunde); }
          for (const x of M2.fnAnlage) M.fnAnlage.push({ ...x, quelle: nutzerFalsch ? 'klaerung-nutzer' : 'klaerung' });
          M.anlagen.fnKlaerung += M2.anlagen.fn;   // nicht erkannte Anlagen beim Übernehmen der Zeilen eines Kunden-Falls (getrennt vom Import gezählt)
        } catch (e) { F.push(`Fall ${f.id}: Zeilen nicht planbar (${e.message})`); }
      }
      // „Später“: Fall bleibt offen. Ausgeführt (Verlaufseintrag) nur einmal je Fall und nur in den Politiken richtig/zufällig – in der Politik „spaeter“
      // bleibt der Fall ohne Aufruf offen (gleiche Datenwirkung, spart bei großen Läufen viel Zeit)
      if (aktion === 'spaeter' && (politik === 'spaeter' || f.verlauf?.at(-1)?.aktion === 'spaeter')) { M.entscheidungen.spaeter++; continue; }
      const vorher = new Map(s.alle('anlage').map(a => [a.id, a.vertrag]));
      const e = KL.entscheiden(f, aktion, { links, ...(politik !== 'zufaellig' && o.wahl ? { wahl: o.wahl } : {}) }, s, ctxK);
      if (process.env.SIM_FALL && f.zeilen?.includes(+process.env.SIM_FALL)) console.log('FALL', f.quelle?.datei, f.art, f.grund, JSON.stringify(f.kandidaten), aktion, links, JSON.stringify(o), e.ok, e.fehler || '', (e.texte || []).join(' / ').slice(0, 600));
      if (!e.ok) { M.entscheidungen.nichtAusfuehrbar.push({ fall: f.id, art: f.art, grund: f.grund, aktion, fehler: e.fehler });
        // Runde 4/5 (I3, M-3): scheitert eine Entscheidung nur an „Kunden-Nr. fehlt.“ in Zeilen des Falls (z. B. „Beide behalten“ für einen neuen Kunden ohne Nr.), sind diese
        // Zeilen wie Fehlerzeilen des Imports nicht übernehmbar – genehmigte Reihenfolge-Ausnahme (b). Jeder andere Fehler einer Entscheidung der Politik „richtig“ ist ein Fehler.
        const LSf = T.listen.get(f.quelle?.datei), teile = String(e.fehler || '').split(/(?=Zeile \d+: )/).map(t => t.trim()).filter(Boolean);
        if (LSf && teile.length && teile.every(t => /^Zeile \d+: Kunden-Nr\. fehlt\.$/.test(t))) { for (const t of teile) for (const id of LSf.get(+t.match(/^Zeile (\d+)/)[1])?.anlageIds || []) T.fehlerzeilenSoll.add(id); }
        else if (politik === 'richtig') F.push(`Entscheidung „${aktion}“ für Fall ${f.id} („${f.grund}“) nicht ausführbar: ${e.fehler}`);
        continue; }
      M.entscheidungen[aktion]++;
      if (nutzerFalsch) { M.entscheidungen.nutzerFalsch++; if (aktion === 'zusammen') M.entscheidungen.nutzerFalschZusammen++; }
      const fs_ = fallSoll(f, T);
      if (aktion === 'zusammen' && links && f.art === 'kunde' && fs_?.gemischt && nutzerFalsch) {   // Zeilen verschiedener Firmen in einen Kunden: Fehlentscheidung
        const LS = T.listen.get(f.quelle?.datei); for (const x of new Set((f.zeilen || []).map(z => LS?.get(z)?.kundeId).filter(Boolean))) if (!T.hatK(links, x)) T.setzK(links, x, 'nutzer');
      }
      if (aktion === 'zusammen' && links && fs_?.S) {   // Zuordnung durch die Entscheidung
        const her = nutzerFalsch ? 'nutzer' : 'system';
        if (f.art === 'kunde') { if (!T.hatK(links, fs_.S)) T.setzK(links, fs_.S, her); }
        else {   // Anlage: auch der Kunde der Ziel-Anlage steht danach für die Soll-Firma der Zeile (Kundenfelder werden mit zusammengeführt)
          if (!T.hatA(links, fs_.S)) T.setzA(links, fs_.S, her);
          const kk = T.kundeVon(links), sk = T.wA.get(fs_.S)?.kunde; if (her === 'nutzer' && kk && sk && !T.hatK(kk.id, sk)) T.setzK(kk.id, sk, her);   // nur bei Fehlentscheidung (sonst würde ein Fehler verdeckt)
        }
      }
      for (const a of s.alle('anlage')) if (vorher.has(a.id) && vorher.get(a.id) !== OHNE && a.vertrag === OHNE) { M.kuendigung.ausEntscheidung++; T.erlaubtKuendigung.add(a.id); }
      T.registrieren('entscheidung', F, M, nutzerFalsch ? 'nutzer' : 'system');
    }
  }
}

// ---------------------------------------------------------------- Prüfungen nach jedem Schritt
function pruefen(s, T, L, F, M, ADR, HIST, stufe) {
  const alle = art => s.alle(art), hol = s.hol;
  // Anschriften: vorhandene Angaben bleiben, leere dürfen ergänzt werden
  for (const art of ['kunde', 'objekt']) for (const x of alle(art)) {
    const alt = ADR.get(x.id);
    if (!alt) { ADR.set(x.id, { strasse: x.strasse || '', plz: x.plz || '', ort: x.ort || '', abgeleitet: !!x.adresseVomKunden }); continue; }
    if (alt.abgeleitet) {   // abgeleitete Objektanschrift (Kundenanschrift) darf durch den echten Standort ersetzt werden; danach gilt sie als eigene
      if (['strasse', 'plz', 'ort'].some(f => (x[f] || '') !== alt[f])) M.ergaenzt.ersetzt = (M.ergaenzt.ersetzt || 0) + 1;
      ADR.set(x.id, { strasse: x.strasse || '', plz: x.plz || '', ort: x.ort || '', abgeleitet: !!x.adresseVomKunden }); continue;
    }
    if (x.adresseVomKunden) F.push(`${stufe}: ${art} ${x.id} mit eigener Anschrift wurde als abgeleitet markiert`);
    for (const f of ['strasse', 'plz', 'ort']) {
      const n = x[f] || '';
      if (alt[f] && n !== alt[f]) F.push(`${stufe}: Anschrift ${art} ${x.id} geändert: ${f} „${alt[f]}“ → „${n}“`);
      else if (!alt[f] && n) { alt[f] = n; M.ergaenzt[art]++; }
    }
  }
  // verwaiste Verweise
  for (const o of alle('objekt')) { const KL = ST.kundenDesObjekts(o); if (!KL.length) F.push(`${stufe}: Objekt ${o.id} ohne Kunden`); for (const v of KL) if (!hol(v.kunde)) F.push(`${stufe}: Objekt ${o.id} verweist auf fehlenden Kunden ${v.kunde}`); }   // 1.8.0: Verbindungen kr_
  for (const a of alle('anlage')) {
    if (!hol(a.objekt)) F.push(`${stufe}: Anlage ${a.id} verweist auf fehlendes Objekt ${a.objekt}`);
    if (a.zusammengefuehrt && !hol(a.zusammengefuehrt.in)) F.push(`${stufe}: Anlage ${a.id} zusammengeführt in fehlende ${a.zusammengefuehrt.in}`);
  }
  for (const k of alle('kunde')) if (k.zusammengefuehrt && !hol(k.zusammengefuehrt.in)) F.push(`${stufe}: Kunde ${k.id} zusammengeführt in fehlenden ${k.zusammengefuehrt.in}`);
  for (const k of alle('klaerung')) {
    for (const id of k.kandidaten || []) if (!hol(id)) F.push(`${stufe}: Klärungsfall ${k.id} verweist auf fehlenden Kandidaten ${id}`);
    if (k.import?.kunde?.dbId && !hol(k.import.kunde.dbId)) F.push(`${stufe}: Klärungsfall ${k.id} verweist auf fehlenden Kunden ${k.import.kunde.dbId}`);
    if (k.entscheidung?.ziel && !hol(k.entscheidung.ziel)) F.push(`${stufe}: Klärungsfall ${k.id}: Ziel ${k.entscheidung.ziel} fehlt`);
  }
  // Historie: Prüfungen/Mängel unverändert, gleiche Anlage, Anlage am selben Objekt, Kunde passt zum Soll
  for (const art of ['pruefung', 'mangel']) for (const x of alle(art)) {
    const h = HIST.get(x.id);
    if (!h) { F.push(`${stufe}: unbekannter Historieneintrag ${x.id}`); continue; }
    if (JSON.stringify({ ...x, _v: 0 }) !== h.json) F.push(`${stufe}: Historieneintrag ${x.id} verändert`);
    const a = hol(x.anlage);
    if (!a) { F.push(`${stufe}: ${art} ${x.id} verweist auf fehlende Anlage ${x.anlage}`); continue; }
    if (a.objekt !== h.objekt) F.push(`${stufe}: Anlage ${a.id} (mit Historie) hat ihr Objekt gewechselt (${h.objekt} → ${a.objekt})`);
    if (x.pruefung && !hol(x.pruefung)) F.push(`${stufe}: Mangel ${x.id} verweist auf fehlende Prüfung ${x.pruefung}`);
    if (x.kunde && !hol(x.kunde)) F.push(`${stufe}: ${art} ${x.id} verweist auf fehlenden Kunden ${x.kunde}`);
    const k = T.kundeVon(a.id);
    if (!k || !T.hatK(k.id, T.wA.get(x.anlage).kunde)) F.push(`${stufe}: Historie ${x.id}: Anlage ${a.id} hängt an Kunde ${k?.id} (Soll ${T.wA.get(x.anlage).kunde})`);
  }
  for (const [id, h] of HIST) if (!hol(id)) F.push(`${stufe}: Historieneintrag ${id} fehlt`);
  // Anlage ↔ Kunde passt zum Soll (nur vom Programm hergestellte Zuordnungen)
  for (const a of alle('anlage')) {
    if (!aktivA(a)) continue;
    const k = T.kundeVon(a.id);
    for (const [S, her] of T.A.get(a.id) || []) if (her !== 'nutzer' && k && !T.hatK(k.id, T.wA.get(S)?.kunde) && ![...(T.K.get(k.id)?.values() || [])].includes('nutzer'))
      F.push(`${stufe}: Anlage ${a.id} (Soll ${S}) hängt an Kunde ${k.id} (Soll ${[...(T.K.get(k.id)?.keys() || [])].join('/')}), Soll-Kunde ${T.wA.get(S)?.kunde}`);
  }
  // Kunden-Nrn.: nur Nummern der Soll-Firma(n)
  for (const k of alle('kunde')) {
    if (!aktivK(k)) continue;
    const S = [...(T.K.get(k.id)?.keys() || [])], erlaubt = new Set(S.flatMap(x => [T.wK.get(x)?.nr, ...(T.wK.get(x)?.nrs || [])]).filter(Boolean).map(x => x.toLowerCase()));
    if ([...(T.K.get(k.id)?.values() || [])].includes('nutzer') || T.nutzerKunden?.has(k.id)) continue;
    for (const n of [k.nr, ...(k.nrs || [])].filter(Boolean)) if (!erlaubt.has(String(n).toLowerCase())) if (T.fremdNr?.get(String(n).toLowerCase()) === false) { (M.nrAusDateifehler = M.nrAusDateifehler || new Set()).add(`${k.id}:${n}`); } else F.push(`${stufe}: Kunde ${k.id} „${k.name}“ hat fremde/ungültige Kunden-Nr. „${n}“ (Soll ${S.join('/')})`);
  }
  // Doppel (gleiche Soll-Identität mehrfach aktiv)
  const doppel = { kunden: 0, anlagen: 0 };
  for (const [S] of T.rK) if (T.istK(S).length > 1) doppel.kunden++;
  for (const [S] of T.rA) if (T.istA(S).length > 1) doppel.anlagen++;
  // Objektdoppel (nur Kennzahl): wahres Objekt mit mehreren Objekten im Bestand (z. B. neue Anlage unter abgekürzter Bezeichnung → neues Objekt)
  const wo = new Map();
  for (const a of alle('anlage')) { if (!aktivA(a)) continue; for (const S of T.A.get(a.id)?.keys() || []) { const w = T.wA.get(S)?.objekt; if (!w) continue; if (!wo.has(w)) wo.set(w, new Set()); wo.get(w).add(a.objekt); } }
  doppel.objekte = [...wo.values()].filter(x => x.size > 1).length;
  return doppel;
}

/** geänderte Felder einer Schreiboperation gegenüber dem Bestand (für Befunde) */
function feldDiff(a, b, p = '', out = []) {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) feldDiff(a[k], b[k], p ? p + '.' + k : k, out); return out; }
  out.push(`${p}: ${JSON.stringify(a)?.slice(0, 80)} → ${JSON.stringify(b)?.slice(0, 80)}`); return out;
}
const opDiff = (s, o) => o.op === 'neu' ? JSON.stringify(o.felder).slice(0, 200) : Object.keys(o.felder).filter(k => !['verlauf', 'quelle', 'importiert'].includes(k)).flatMap(k => feldDiff(s.hol(o.id)?.[k], o.felder[k], k)).join('; ').slice(0, 400);

// Fehlersuche (SIM_DEBUG/SIM_DUMP): Liste als Nummer (Listen „Liste-…“) oder als „Reihenfolge-B@C-A-B“ (Liste im Reihenfolgelauf mit dieser Ordnung)
let ordnungJetzt = '';
const listeTrifft = (dl, L, i) => dl.includes('@') ? dl === `${L.name.replace(/\.xlsx$/, '')}@${ordnungJetzt}` : +dl === i + 1 && /^Liste/.test(L.name);
// ---------------------------------------------------------------- ein Lauf (eine Politik über alle Listen)
function lauf(welt, listen, politik, seed, { injektion = false, still = true, roh = false } = {}) {
  const s = speicherNeu(G.bestandDatensaetze(welt), { schnell: true }), T = new Soll(welt, s), r = G.zufall(seed * 4099 + POLITIKEN.indexOf(politik));
  T.erlaubtKuendigung = new Set(); T.fremdNr = new Map(); T.nutzerKunden = new Set(); T.fehlerzeilenSoll = new Set(); T.lueckenKunden = new Set();
  for (const L of listen) T.listen.set(L.name, new Map(L.soll.map(x => [x.zeile, x])));
  const ADR = new Map(), HIST = new Map();
  for (const art of ['pruefung', 'mangel']) for (const x of s.alle(art)) HIST.set(x.id, { json: JSON.stringify({ ...x, _v: 0 }), objekt: s.hol(x.anlage)?.objekt });
  const F0 = []; pruefen(s, T, null, F0, neueKennzahlen(), ADR, HIST, 'Start');
  let zaehler = 0;
  const uid = art => `${art[0]}${politik[0]}${++zaehler}`;
  const ergebnis = { politik, listen: [], fehler: [...F0] };
  for (const [i, L] of listen.entries()) {
    const M = neueKennzahlen(), F = [], Z = {}, datum = `2027-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`;
    const ctx = { hol: s.hol, alle: s.alle, uid, datei: L.name, datum, zeit: `${datum}T10:00:00.000Z`, von: 'Simulator', typen: G.TYPEN, eigenerTyp: n => ({ name: n, kurz: n.slice(0, 12), eigen: true }), darfTypen: false, protokoll: true };
    const ctxK = { uid, von: 'Simulator', datum, zeit: `${datum}T11:00:00.000Z`, db: DB, darfTypen: false };
    const opt = { einheit: 'min', vollstaendig: L.vollstaendig, herkunft: { datei: L.name, datum } };   // herkunft wie kundenimport.js (Runde 4, C1)
    // Zeilen mit der Kunden-Nr. einer anderen Firma: erkennbar nur, wenn diese Firma im Bestand oder (mit eigener Zeile) in derselben Datei steht
    for (const zs of L.soll) if (zs.abw?.includes('nr_fremd')) { const n = String(L.zeilen[zs.zeile - 2][0]).toLowerCase(), X = welt.kunden.find(k => [k.nr, ...k.nrs].some(x => String(x).toLowerCase() === n));
      const erkennbar = !!X && (T.istK(X.id).length > 0 || L.soll.some(r => r.kundeId === X.id && !r.abw?.includes('nr_fremd'))); T.fremdNr.set(n, (T.fremdNr.get(n) || false) || erkennbar); }
    let t0 = performance.now();
    if (process.env.SIM_DUMP) { const [ds, dp, dl, datei] = process.env.SIM_DUMP.split(':'); if (+ds === seed && dp === politik && listeTrifft(dl, L, i)) fs.writeFileSync(datei || '/tmp/sim_dump.json', JSON.stringify({ rows: G.tabelle(L), opt, db: dbAus(s) })); }   // Fehlersuche: Bestand vor dem Planen
    const P = kundenPlanen(G.tabelle(L), opt, dbAus(s)); Z.planen = ms(t0);
    if (!L.vollstaendig && P.kuendigen.length) F.push(`Teilliste schlägt ${P.kuendigen.length} Kündigungen vor`);
    bewerten(P, L, T, M, 'import');
    // Kündigungsvorschläge dürfen keine Gegenstücke zurückgestellter Zeilen enthalten (Spec 4.5)
    const zurueck = new Set(P.zeilen.flatMap(z => [...(z.kunde.stufe === 'klaerung' ? z.kunde.kandidaten.flatMap(kid => s.alle('objekt').filter(o => o.kunde === kid).flatMap(o => s.alle('anlage').filter(a => a.objekt === o.id).map(a => a.id))) : []), ...z.ob.flatMap(o => o.zuordnung?.stufe === 'klaerung' ? o.zuordnung.kandidaten : [])]));
    for (const a of P.kuendigen) if (zurueck.has(a.id)) F.push(`Kündigung vorgeschlagen für Gegenstück eines zurückgestellten Falls: ${a.id}`);
    const wahl = { aus: new Set(), rueckfragen: rueckfrageWahl(P, L, T, politik, r), kuendigen: kuendigWahl(P, L, T, politik, r, M), aenderungAus: new Set(), kuendigungDatei: kuendDateiWahl(P, politik, r, M) };
    // Runde 4 (Punkt 5): eine Rückfrage-Antwort zählt nur als Benutzerentscheidung, wenn sie ausdrücklich zufällig vom Standard abweicht; der Standard
    // („zusätzliche Anlage“ bzw. „ohne Anlagennummer“) ist eine Programmentscheidung – ein daraus entstehendes Doppel ist ein Programmfehler (einheitlich, auch 102 Z1199)
    for (const rf of P.rueckfragen) if (politik === 'zufaellig' && wahl.rueckfragen[rf.schluessel] === 'zusaetzlich' && rf.wahl !== 'zusaetzlich') { const z = P.zeilen.find(x => x.zeile === rf.zeile); const key = `${L.name}|${rf.zeile}|${z.ob[rf.ob].typ}`; if (T.ursache.get(key) === 'rueckfrage-gleich') T.ursache.set(key, 'rueckfrage-nutzer'); }
    t0 = performance.now();
    const A = aenderungenAus(P, wahl, ctx); Z.aenderungen = ms(t0);
    const datenOps = A.ops.filter(o => !o.protokoll).length;
    // Fehlerinjektion beim Schreiben: Bestand bleibt unverändert
    let inj = null;
    if (injektion && datenOps > 0) {
      const vor = zustand(s), k = 1 + Math.floor(r() * A.ops.length);
      s.wirfBei = s.schreibAufrufe() + k;
      const ri = anwenden(A.ops, s, { stand: A.stand }); s.wirfBei = 0;
      inj = { schreibvorgang: k, von: A.ops.length, abgelehnt: !ri.ok, unveraendert: zustand(s) === vor };
      if (ri.ok || !inj.unveraendert) F.push(`Fehlerinjektion (Schreibvorgang ${k}/${A.ops.length}): ${ri.ok ? 'nicht abgelehnt' : 'Bestand verändert'}`);
    }
    // veralteter Stand (zweite Liste): Übernahme verweigert, nichts geschrieben
    let stand = null;
    if (injektion && i === 1) {
      const id = Object.keys(A.stand)[0];
      if (id) { const vor = zustand(s); s.recs.get(id).v++; s.neuLesen(); const rs = anwenden(A.ops, s, { stand: A.stand }); s.recs.get(id).v--; s.neuLesen(); stand = { id, abgelehnt: !rs.ok && rs.fehler === FEHLER_STAND, unveraendert: zustand(s) === vor };
        if (!stand.abgelehnt || !stand.unveraendert) F.push(`Veralteter Stand nicht abgelehnt bzw. Bestand verändert (${JSON.stringify(stand)})`); }
    }
    const vorV = new Map(s.alle('anlage').map(a => [a.id, a.vertrag]));
    t0 = performance.now();
    const R = anwenden(A.ops, s, { stand: A.stand }); Z.anwenden = ms(t0);
    if (!R.ok) { F.push(`Übernahme fehlgeschlagen: ${R.fehler}`); ergebnis.listen.push({ liste: L.name, fehler: F }); ergebnis.fehler.push(...F.map(x => `${L.name}: ${x}`)); continue; }
    M.kuendigung.bestaetigt = wahl.kuendigen.size;
    T.registrieren('import', F, M);
    // Kündigungen nur mit vollständiger Liste und Bestätigung bzw. laut Datei
    const lautDatei = new Set(P.zeilen.flatMap(z => z.ob.filter(o => o.dbId && o.diff?.some(d => d.kuendigung)).map(o => o.dbId)));
    for (const a of s.alle('anlage')) if (vorV.has(a.id) && vorV.get(a.id) !== OHNE && a.vertrag === OHNE && !(L.vollstaendig && wahl.kuendigen.has(a.id)) && !lautDatei.has(a.id))
      F.push(`Anlage ${a.id} gekündigt ohne vollständige Liste und Bestätigung bzw. ohne Angabe in der Datei`);
    // Wiederholung derselben Liste unmittelbar danach: keine Datenänderung
    t0 = performance.now();
    const gleicheWahl = P_ => ({ ...rueckfrageWahl(P_, L, T, politik, G.zufall(seed + i)), ...Object.fromEntries(P_.rueckfragen.filter(x => x.schluessel in wahl.rueckfragen).map(x => [x.schluessel, wahl.rueckfragen[x.schluessel]])) });
    if (process.env.SIM_DUMP_WDH) { const [ds, dp, dl, datei] = process.env.SIM_DUMP_WDH.split(':'); if (+ds === seed && dp === politik && listeTrifft(dl, L, i)) fs.writeFileSync(datei || '/tmp/sim_dump_wdh.json', JSON.stringify({ rows: G.tabelle(L), opt, db: dbAus(s) })); }   // Fehlersuche: Bestand vor der Wiederholung
    const P2 = kundenPlanen(G.tabelle(L), opt, dbAus(s)), w2 = { aus: new Set(), rueckfragen: gleicheWahl(P2), kuendigen: new Set([...wahl.kuendigen].filter(id => P2.kuendigen.some(a => a.id === id))), aenderungAus: new Set() };
    const A2 = aenderungenAus(P2, w2, { ...ctx, uid: art => `w${art[0]}${++zaehler}` });
    if (process.env.SIM_DEBUG) { const [ds, dp, dl, ...dz] = process.env.SIM_DEBUG.split(':'); if (+ds === seed && dp === politik && listeTrifft(dl, L, i)) for (const [tag, PP] of [['ERST', P], ['WDH ', P2]]) for (const z of PP.zeilen.filter(z => dz.map(Number).includes(z.zeile)))
      console.log(tag, z.zeile, z.status, z.w.bez, z.w.name, JSON.stringify([...(T.K.get(z.kundeDb) || new Map())]), JSON.stringify(z.stand), JSON.stringify(z.ob.map(o => o.dbId && s.hol(s.hol(o.dbId)?.objekt))), JSON.stringify(z.kunde), z.kundeDb, JSON.stringify(z.ob.map(o => ({ typ: o.typ, anr: o.anr, dbId: o.dbId, zu: o.zuordnung && [o.zuordnung.stufe, o.zuordnung.grund, o.zuordnung.kandidaten.map(id => `${id}:${s.hol(id)?.objekt}:${s.hol(s.hol(id)?.objekt)?.name}:${s.hol(id)?.anr}`)] }))), JSON.stringify(T.listen.get(L.name).get(z.zeile))); }
    // Wiederholung: Stammdaten (Kunde, Objekt, Anlage, Katalog) müssen unverändert bleiben (Integritätsfehler); Änderungen nur an Klärungsfällen
    // werden getrennt als nicht bestandene Teilprüfung „Wiederholung Klärungsfälle“ gezählt (kein Programm- oder Datenfehler, siehe Bericht)
    const wdh = A2.ops.filter(o => !o.protokoll), wdhStamm = wdh.filter(o => o.art !== 'klaerung'), wdhKl = wdh.filter(o => o.art === 'klaerung');
    const wdhText = L_ => L_.slice(0, 5).map(o => `${o.op} ${o.art} ${o.id}: ${o.grund} ${opDiff(s, o)}`).join(' | ');
    if (wdhStamm.length) F.push(`Wiederholung: ${wdhStamm.length} Stammdatenänderungen (${wdhText(wdhStamm)})`);
    if (wdhKl.length) F.push(`Wiederholung: ${wdhKl.length} Klärungsfall-Änderungen (${wdhText(wdhKl)})`);   // Fix-Runde 1: Konvergenz einschließlich Klärungsfälle
    const wdhKlaerung = wdhKl.map(o => `${o.op} ${o.grund}: ${opDiff(s, o)}`.slice(0, 300));
    // Konvergenz: die zweite Übernahme wird angewendet (falls sie doch etwas enthält), eine dritte muss ebenfalls 0 Änderungen ergeben
    let dritte = 0;
    if (wdh.length) {
      const R2 = anwenden(A2.ops, s, { stand: A2.stand }); if (!R2.ok) F.push(`zweite Übernahme fehlgeschlagen: ${R2.fehler}`); else T.registrieren('import', F, M);
      const P3x = kundenPlanen(G.tabelle(L), opt, dbAus(s)), A3x = aenderungenAus(P3x, { ...w2, rueckfragen: gleicheWahl(P3x), kuendigen: new Set() }, { ...ctx, uid: art => `w${art[0]}${++zaehler}` });
      dritte = A3x.ops.filter(o => !o.protokoll).length;
      if (dritte) F.push(`Dritte Übernahme: ${dritte} Änderungen (${wdhText(A3x.ops.filter(o => !o.protokoll))})`);
    }
    Z.wiederholung = ms(t0);
    // Runde 5 (C-1): dieselbe Datei am selben Tag erneut – (1) umsortiert: 0 Datenänderungen, keine Falschzuordnung; (2) mit einer eingefügten Zeile (Kopie einer
    // Zeile mit anderem Techniker, oben eingefügt – alle Zeilennummern verschieben sich): keine Falschzuordnung (Soll der Kopie = Soll der Vorlage). Nur Politik „richtig“.
    let gleicheDatei = null;
    if (injektion) {
      const LS0 = T.listen.get(L.name), idx = L.zeilen.map((_, j) => j), rg = G.zufall(seed * 7919 + i);
      for (let j = idx.length - 1; j > 0; j--) { const k = Math.floor(rg() * (j + 1)); [idx[j], idx[k]] = [idx[k], idx[j]]; }
      const varianten = [['umsortiert', idx.map(j => L.zeilen[j]), idx.map(j => LS0.get(j + 2))]];
      const kand = L.soll.filter(x => !x.defekt && !x.leer && x.anlageIds?.length && (L.zeilen[x.zeile - 2] || []).length >= 18);
      if (kand.length) { const q = kand[Math.floor(rg() * kand.length)], roh = [...L.zeilen[q.zeile - 2]]; roh[11] = /SCHULZE/.test(roh[11]) ? 'BRANDT KLAUS' : 'SCHULZE PETER';
        varianten.push(['eingefügt', [roh, ...L.zeilen], [q, ...L.zeilen.map((_, j) => LS0.get(j + 2))]]); }
      gleicheDatei = {};
      for (const [art, zeilen, soll] of varianten) {
        const Lv = { ...L, zeilen }, LSv = new Map(soll.map((x, j) => [j + 2, x ? { ...x, zeile: j + 2 } : undefined]).filter(([, x]) => x));
        const Pv = kundenPlanen(G.tabelle(Lv), opt, dbAus(s)), Mv = neueKennzahlen();
        T.listen.set(L.name, LSv); try { bewerten(Pv, L, T, Mv, 'klaerung'); } finally { T.listen.set(L.name, LS0); }
        const Av = aenderungenAus(Pv, { aus: new Set(), rueckfragen: gleicheWahl(Pv), kuendigen: new Set(), aenderungAus: new Set() }, { ...ctx, uid: art2 => `g${art2[0]}${++zaehler}` });
        const ops = Av.ops.filter(o => !o.protokoll), stamm = ops.filter(o => o.art !== 'klaerung');
        // Abschluss 1.6.0 (Punkt 8): eingefügte Kopie – keine stille Dublette: die Kopie (Zeile 2) legt keine Anlage an, ohne als doppelt, Rückfrage oder Klärungsfall
        // gekennzeichnet zu sein (eine stillschweigend neu angelegte zweite Anlage wäre eine Falschanlage ohne Hinweis)
        let still = 0;
        if (art === 'eingefügt') { const zc = Pv.zeilen.find(x => x.zeile === 2);
          if (zc && zc.status !== 'fehler' && zc.status !== 'klaerung') still = zc.ob.filter(o => !o.vorhanden && !o.doppelt && !o.rueckfrage && o.zuordnung?.stufe !== 'klaerung').length;
          if (still) F.push(`Gleiche Datei mit eingefügter Kopie: stille Dublette – Zeile 2 legt ${still} Anlage(n) ohne Kennzeichnung an (${JSON.stringify(zc.ob.map(o => [o.typ, o.anr, o.zuordnung?.stufe, o.zuordnung?.grund]))})`); }
        gleicheDatei[art] = { fp: Mv.fpKunde.length + Mv.fpAnlage.length, ops: ops.length, stamm: stamm.length, ...(art === 'eingefügt' ? { stilleDublette: still } : {}) };
        for (const x of [...Mv.fpKunde, ...Mv.fpAnlage]) (x.ist && Mv.fpKunde.includes(x) ? M.fpKunde : M.fpAnlage).push({ ...x, quelle: `gleiche Datei (${art})` });
        if (art === 'umsortiert' && ops.length) F.push(`Gleiche Datei umsortiert: ${ops.length} Änderungen (${wdhText(ops)})`);
        if (art === 'umsortiert' && ops.length && process.env.SIM_GLEICH) for (const o of ops) { console.log('GLEICH', JSON.stringify(o.felder).slice(0, 3000)); console.log('ALT', JSON.stringify(s.hol(o.id) || null).slice(0, 3000));
          for (const zn of o.felder?.zeilen || []) { const zz = Pv.zeilen.find(x => x.zeile === zn); console.log('ZEILE', zn, JSON.stringify(zz?.ob.map(ob => [ob.typ, ob.anr, ob.dbId, ob.zuordnung?.stufe, ob.zuordnung?.grund, ob.zuordnung?.kandidaten, ob.doppelt]))); } }
      }
    }
    const F1 = []; pruefen(s, T, L, F1, M, ADR, HIST, 'nach Import'); F.push(...F1);
    // Klärungsfälle entscheiden
    t0 = performance.now();
    entscheidenAlle(s, T, L, politik, r, M, F, ctxK); Z.entscheiden = ms(t0);
    for (const a of s.alle('anlage')) if (vorV.has(a.id) && vorV.get(a.id) !== OHNE && a.vertrag === OHNE && !(L.vollstaendig && wahl.kuendigen.has(a.id)) && !lautDatei.has(a.id) && !T.erlaubtKuendigung.has(a.id))
      F.push(`Anlage ${a.id} gekündigt ohne Bestätigung (nach Klärung)`);
    t0 = performance.now();
    const doppel = pruefen(s, T, L, F, M, ADR, HIST, 'nach Klärung'); Z.pruefen = ms(t0);
    // Wiederholung nach den Entscheidungen (Kennzahl)
    const P3 = kundenPlanen(G.tabelle(L), opt, dbAus(s));
    const A3 = aenderungenAus(P3, { aus: new Set(), rueckfragen: gleicheWahl(P3), kuendigen: new Set(), aenderungAus: new Set() }, { ...ctx, uid: art => `w${art[0]}${++zaehler}` });
    const wdh3 = A3.ops.filter(o => !o.protokoll);
    const offen = s.alle('klaerung').filter(k => k.status === 'offen');
    const sysFp = { kunden: M.fpKunde.filter(x => x.quelle !== 'nutzer').length, anlagen: M.fpAnlage.filter(x => x.quelle !== 'nutzer').length };
    for (const x of M.fpKunde) F.push(`FALSCHZUSAMMENFÜHRUNG Kunde (${x.quelle}): ${JSON.stringify(x)}`);
    for (const x of M.fpAnlage) F.push(`FALSCHZUSAMMENFÜHRUNG Anlage (${x.quelle}): ${JSON.stringify(x)}`);
    for (const x of M.kuendigung.falschSystem) F.push(`KÜNDIGUNG FALSCH VORGESCHLAGEN (Programm): ${JSON.stringify(x)}`);
    const zeile = { liste: L.name, vollstaendig: L.vollstaendig, zeilen: L.zeilen.length, ops: datenOps, zahlen: R.zahlen, kunden: M.kunden, anlagen: M.anlagen, fpKunden: sysFp.kunden, fpAnlagen: sysFp.anlagen,
      fnKunden: M.kunden.fn, fnAnlagen: M.anlagen.fn, fnDetails: { kunden: M.fnKunde, anlagen: M.fnAnlage }, fehlerzeilen: M.fehlerzeilen, kuendigung: M.kuendigung, reaktivierungen: M.reaktivierungen,
      entscheidungen: M.entscheidungen, klaerungGruende: M.gruende, doppelEntstanden: M.doppelEntstanden, doppel, offeneKlaerungen: { kunde: offen.filter(k => k.art === 'kunde').length, anlage: offen.filter(k => k.art === 'anlage').length },
      nrAusDateifehler: [...(M.nrAusDateifehler || [])], klaerungenGesamt: s.alle('klaerung').length, ergaenzt: M.ergaenzt, wiederholungOps: wdhStamm.length, wiederholungKlaerungOps: wdhKl.length, wiederholungKlaerung: wdhKlaerung, dritteUebernahmeOps: dritte, wiederholungNachKlaerungOps: wdh3.length,
      wiederholungNachKlaerung: wdh3.slice(0, 5).map(o => `${o.op} ${o.art} ${o.id}: ${o.grund}`), gleicheDatei, fehlerinjektion: inj, veralteterStand: stand, zeitenMs: Z, fehler: F };
    ergebnis.listen.push(zeile);
    ergebnis.fehler.push(...F.map(x => `${L.name}: ${x}`));
    if (!still) console.log(`  ${politik.padEnd(9)} ${L.name.padEnd(28)} Zeilen ${String(L.zeilen.length).padStart(4)} | K sicher ${M.kunden.sicher}/neu ${M.kunden.neu}/kl ${M.kunden.klaerung} FP ${sysFp.kunden} FN ${M.kunden.fn} | A sicher ${M.anlagen.sicher}/neu ${M.anlagen.neu}/kl ${M.anlagen.klaerung}/rf ${M.anlagen.rueckfragen} FP ${sysFp.anlagen} FN ${M.anlagen.fn} | Fehler ${F.length} | ${Z.planen} ms`);
  }
  ergebnis.endbestand = kanon(s, T);
  if (roh) ergebnis.roh = Object.fromEntries(['kunde', 'objekt', 'anlage', 'klaerung'].map(a => [a, s.alle(a)]));   // Rohdatensätze für den Browsertest „testlisten“ (Vergleich ohne IDs)
  // Soll-Anlagen, die ein offener Klärungsfall betrifft (Zeile des Falls oder Kandidat): ihre Felder können je nach Reihenfolge aus verschiedenen Listen stammen
  ergebnis.fehlerzeilenSoll = [...T.fehlerzeilenSoll]; ergebnis.lueckenKunden = [...T.lueckenKunden];   // Soll-Anlagen mit einer Fehlerzeile (nicht übernommen) in diesem Lauf
  ergebnis.offen = [...new Set(s.alle('klaerung').filter(k => k.status !== 'erledigt').flatMap(k => { const f = fallSoll(k, T); return [...(f?.art === 'anlage' && f.S ? [f.S] : []),
    ...(k.art === 'kunde' ? (k.zeilen || []).flatMap(z => T.listen.get(k.quelle?.datei)?.get(z)?.anlageIds || []) : []), ...(k.kandidaten || []).flatMap(id => [...(T.A.get(id)?.keys() || [])])]; }))];
  ergebnis.summe = summe(ergebnis.listen);
  return ergebnis;
}
function summe(L) {
  const S = { listen: L.length, zeilen: 0, kunden: {}, anlagen: {}, fpKunden: 0, fpAnlagen: 0, fnKunden: 0, fnAnlagen: 0, fnAnlagenFolge: 0, fnAnlagenKlaerung: 0, fehlerzeilenAbsichtlich: 0, fehlerzeilenOhneNrNeu: 0, fehlerzeilenUnerwartet: 0,
    kuendigungVorgeschlagen: 0, kuendigungBestaetigt: 0, kuendigungFalschVorgeschlagen: 0, kuendigungLautDatei: 0, reaktivierungen: 0, wiederholungOps: 0, wiederholungKlaerungOps: 0, wiederholungNachKlaerungOps: 0,
    entscheidungen: {}, klaerungGruende: { kunde: {}, anlage: {} }, nutzerFalsch: 0, doppelEntstanden: 0, fehler: 0, zeitPlanenMs: 0, zeitGesamtMs: 0 };
  const add = (o, x) => { for (const [k, v] of Object.entries(x)) if (typeof v === 'number') o[k] = (o[k] || 0) + v; };
  for (const x of L) {
    if (!x.kunden) { S.fehler += x.fehler.length; continue; }
    S.zeilen += x.zeilen; add(S.kunden, x.kunden); add(S.anlagen, x.anlagen);
    S.fpKunden += x.fpKunden; S.fpAnlagen += x.fpAnlagen; S.fnKunden += x.fnKunden; S.fnAnlagen += x.fnAnlagen; S.fnAnlagenFolge += x.anlagen.fnFolge; S.fnAnlagenKlaerung += x.anlagen.fnKlaerung;
    S.fehlerzeilenAbsichtlich += x.fehlerzeilen.absichtlich; S.fehlerzeilenOhneNrNeu += x.fehlerzeilen.ohneNrNeu; S.fehlerzeilenUnerwartet += x.fehlerzeilen.unerwartet.length;
    S.kuendigungVorgeschlagen += x.kuendigung.vorgeschlagen; S.kuendigungBestaetigt += x.kuendigung.bestaetigt; S.kuendigungFalschVorgeschlagen += x.kuendigung.falschVorgeschlagen.length; S.kuendigungFalschSystem = (S.kuendigungFalschSystem || 0) + x.kuendigung.falschSystem.length; { const g = x.kuendigung.nutzerFolgeGrund || {}; S.kuendigungNutzerFolgeSelbst = (S.kuendigungNutzerFolgeSelbst || 0) + (g.selbst || 0); S.kuendigungNutzerFolgeZugeordnet = (S.kuendigungNutzerFolgeZugeordnet || 0) + (g.zugeordnet || 0); S.kuendigungNutzerFolgeNurZwilling = (S.kuendigungNutzerFolgeNurZwilling || 0) + (g.nurZwilling || 0); S.kuendigungNurAlteRegel = (S.kuendigungNurAlteRegel || 0) + (x.kuendigung.nurAlteRegel || 0); } S.kuendigungLautDatei += x.kuendigung.lautDatei; S.kuendigungNichtVorgeschlagen = (S.kuendigungNichtVorgeschlagen || 0) + (x.kuendigung.nichtVorgeschlagen || 0); S.gekuendigtNichtVorgeschlagen = (S.gekuendigtNichtVorgeschlagen || 0) + (x.kuendigung.gekuendigtNichtVorgeschlagen || 0);
    for (const a of ['kunde', 'anlage']) add(S.klaerungGruende[a], x.klaerungGruende[a]);
    S.reaktivierungen += x.reaktivierungen; S.wiederholungOps += x.wiederholungOps; S.wiederholungKlaerungOps += x.wiederholungKlaerungOps; S.wiederholungNachKlaerungOps += x.wiederholungNachKlaerungOps;
    add(S.entscheidungen, { ...x.entscheidungen, nichtAusfuehrbar: x.entscheidungen.nichtAusfuehrbar.length }); S.doppelEntstanden += x.doppelEntstanden.length;
    S.fehler += x.fehler.length; S.zeitPlanenMs += x.zeitenMs.planen; S.zeitGesamtMs += Object.values(x.zeitenMs).reduce((a, b) => a + b, 0);
  }
  S.zeitPlanenMs = Math.round(S.zeitPlanenMs); S.zeitGesamtMs = Math.round(S.zeitGesamtMs);
  return S;
}

// ---------------------------------------------------------------- kanonischer Endbestand (bis auf IDs; Schreibweisen normalisiert)
const objKanon = n => UMLk(n).replace(/\bgeb\b\.?/g, 'gebaeude').replace(/\bhs\b\.?/g, 'haus').replace(/^tg$/, 'tiefgarage').replace(/[^a-z0-9]/g, '');
function UMLk(s) { return String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss'); }
const adrK = x => { const a = adresse(x?.strasse, x?.plz, x?.ort); return `${a.str}|${a.nr}|${a.plz}|${a.ort}`; };
function kanon(s, T) {
  const K = {}, A = {};
  // Kundenname (Runde 4, I3 iii): zwischen den Reihenfolgen verglichen, nicht mit dem Soll-Namen – siehe reihenfolge() (Namen paarweise über nameVergleich)
  for (const [S] of T.rK) { const ist = T.istK(S); if (!ist.length) continue; K[S] = ist.map(id => { const k = s.hol(id); return { name: txt(k.name), nrs: [k.nr, ...(k.nrs || [])].filter(Boolean).map(x => String(x).toLowerCase()).sort().join(','), adr: adrK(k) }; }).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))); }
  for (const [S] of T.rA) { const ist = T.istA(S); if (!ist.length) continue; A[S] = ist.map(id => { const a = s.hol(id), o = s.hol(a.objekt) || {}, k = T.kundeVon(id);
    return { typ: a.typ, anr: anrKern(a.anr), vertrag: a.vertrag || '', techniker: a.techniker || '', intervall: a.intervall ?? null, zeit: a.zeit ?? null, soll: (a.soll || []).join(''), hersteller: a.hersteller || '', modell: a.modell || '',
      kunde: [...(T.K.get(k?.id)?.keys() || [])].sort().join('/'), objekt: objKanon(o.name), objektAdr: adrK(o) }; }).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))); }
  const sortiert = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
  return { kunden: sortiert(K), anlagen: sortiert(A) };
}
function unterschiede(a, b, max = 8) {
  const out = [];
  for (const teil of ['kunden', 'anlagen']) { const ks = new Set([...Object.keys(a[teil]), ...Object.keys(b[teil])]); for (const k of [...ks].sort()) { const x = JSON.stringify(a[teil][k]), y = JSON.stringify(b[teil][k]); if (x !== y && out.length < max) out.push(`${teil} ${k}: ${x} ≠ ${y}`); } }
  return out;
}

// ---------------------------------------------------------------- Reihenfolgetest
function reihenfolge(welt, seed) {
  const [A, B, C] = G.erzeugeReihenfolgeListen(welt, seed), ord = { 'A-B-C': [A, B, C], 'C-A-B': [C, A, B], 'B-C-A': [B, C, A] }, out = { zeilen: [A, B, C].map(l => l.zeilen.length), politiken: {} };
  for (const pol of ['richtig', 'spaeter']) {
    const erg = {};
    for (const [n, L] of Object.entries(ord)) { ordnungJetzt = n; const e = lauf(welt, L, pol, seed); erg[n] = { kanon: e.endbestand, offen: e.offen, fehlerzeilenSoll: e.fehlerzeilenSoll, lueckenKunden: e.lueckenKunden || [], fehler: e.fehler, fp: e.summe.fpKunden + e.summe.fpAnlagen, fn: e.summe.fnKunden + e.summe.fnAnlagen }; }
    // Felder von Anlagen mit offenem Klärungsfall (nur „spaeter“) dürfen abweichen: die zurückgestellte Zeile ist je nach Reihenfolge eine andere.
    // Identität (Anzahl, Typ, Kunde, Objekt) muss immer gleich sein.
    // Fix-Runde 2: eine Soll-Anlage, deren Zeile in einer Ordnung zurückgestellt ist (offener Fall), fehlt dort noch ganz – welche von zwei Zeilen mit
    // derselben ANr zurückgestellt wird, hängt bei „spaeter“ von der Reihenfolge ab. Sie (und ein Kunde, der nur über solche Anlagen besteht) wird dann nicht
    // verglichen; gezählt als fehlendBeiOffenenFaellen. In allen Ordnungen vorhandene Anlagen werden weiter mit Identität verglichen.
    // Fehlerzeile (Spec: z. B. „Kunden-Nr. fehlt“ bei noch unbekanntem Kunden) wird nicht übernommen; ist sie in einer anderen Ordnung übernehmbar (Kunde
    // inzwischen angelegt), fehlen nur ihre Feldwerte – Felder dieser Soll-Anlagen dürfen abweichen (Identität wird verglichen), gezählt als feldUnterschiedeBeiFehlerzeilen
    // Runde 4 (I3): Ausnahmen für offene Fälle – (i) nur Identität statt Feldwerte, (ii) fehlende zurückgestellte Anlage nicht verglichen – nur unter „spaeter“
    // (Politik „richtig“ entscheidet jeden Fall; dort gilt nur die genehmigte Ausnahme (b) für Fehlerzeilen: Feldwerte frei, Identität verglichen)
    const fz = new Set(Object.values(erg).flatMap(x => x.fehlerzeilenSoll || []));
    // 1.8.0: Kunden aus Zeilen ohne Kunden-Nr. oder ohne Kundennamen (Lückenzeilen, werden übernommen): welche Nr./Anschrift zuerst ankommt, hängt von der Reihenfolge ab – nur die Anzahl wird verglichen
    const lk = new Set(Object.values(erg).flatMap(x => x.lueckenKunden || []));
    const offenF = pol === 'spaeter' ? new Set(Object.values(erg).flatMap(x => x.offen)) : new Set();
    const offen = new Set([...offenF, ...fz]), feldfrei = new Set();
    const fehltIrgendwo = S => Object.values(erg).some(x => !x.kanon.anlagen[S]), ausgelassen = new Set([...offenF].filter(fehltIrgendwo));
    const kundeNurOffen = pol !== 'spaeter' ? new Set() : new Set(Object.values(erg).flatMap(x => Object.keys(x.kanon.kunden)).filter(K => Object.values(erg).some(x => !x.kanon.kunden[K]) &&
      Object.values(erg).every(x => Object.entries(x.kanon.anlagen).filter(([, L]) => L.some(a => a.kunde.split('/').includes(K))).every(([S]) => ausgelassen.has(S)))));
    // Runde 4 (I3 iii): Kundennamen zwischen den Reihenfolgen – je Soll-Kunde paarweise (nach Nrn./Anschrift geordnet) nameVergleich ≠ „verschieden“. Gleichheit
    // der Schreibweise ist nicht verlangt: Umbenennung über die Kunden-Nr. ist gewollt (Spec 4.3, letzte Schreibweise gilt), die drei Listen schreiben Namen
    // verschieden (alle Abweichungen, Fix-Runde 1); gezählt als namenSchreibweiseAbweichend
    const ohneName = L => L.map(x => ({ ...x, name: '' })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    const namenNach = (k, K) => [...(k.kunden[K] || [])].sort((a, b) => JSON.stringify({ ...a, name: '' }).localeCompare(JSON.stringify({ ...b, name: '' }))).map(x => x.name);
    // Schreibweisen je Soll-Kunde aus den drei Listen und dem Bestand: zwei verschiedene Tippfehler derselben Firma (z. B. „Logitsik“/„Loigstik“) sind nach nameVergleich
    // „verschieden“, stammen aber beide aus den Listen dieser Firma (letzte Schreibweise gilt) – das ist keine Falschumbenennung
    const sw = new Map(); for (const L of [A, B, C]) for (const x of L.soll) { if (!sw.has(x.kundeId)) sw.set(x.kundeId, new Set()); sw.get(x.kundeId).add(txt(L.zeilen[x.zeile - 2]?.[2])); }
    for (const k of welt.kunden) { if (!sw.has(k.id)) sw.set(k.id, new Set()); sw.get(k.id).add(txt(k.bestandName)); sw.get(k.id).add(txt(k.name)); }
    const namenUnterschiede = [], namenSchreibweise = new Set(), E0 = Object.values(erg);
    for (const K of new Set(E0.flatMap(x => Object.keys(x.kanon.kunden)))) { if (kundeNurOffen.has(K)) continue; const N = E0.map(x => namenNach(x.kanon, K));
      for (let i = 1; i < N.length; i++) for (let j = 0; j < Math.min(N[0].length, N[i].length); j++) { if (N[0][j] === N[i][j]) continue; namenSchreibweise.add(K); if (nameVergleich(N[0][j], N[i][j]).stufe === 'verschieden' && !(sw.get(K)?.has(N[0][j]) && sw.get(K)?.has(N[i][j]))) namenUnterschiede.push(`kunden ${K}: Name „${N[0][j]}“ ≠ „${N[i][j]}“`); } }
    const vgl = k => JSON.stringify(vglO(k)), vglO = k => ({ kunden: Object.fromEntries(Object.entries(k.kunden).filter(([K]) => !kundeNurOffen.has(K)).map(([K, L]) => [K, lk.has(K) ? L.length : ohneName(L)])), anlagen: Object.fromEntries(Object.entries(k.anlagen).filter(([S]) => !ausgelassen.has(S)).map(([S, L]) => [S, offen.has(S) ? L.map(a => ({ n: 1, typ: a.typ, kunde: a.kunde, objekt: a.objekt })) : L])) });
    const ref = vgl(erg['A-B-C'].kanon), gleich = Object.values(erg).every(x => vgl(x.kanon) === ref) && !namenUnterschiede.length;
    for (const S of offen) { const v = Object.values(erg).map(x => JSON.stringify(x.kanon.anlagen[S])); if (new Set(v).size > 1) feldfrei.add(S); }
    out.politiken[pol] = { gleich, namenSchreibweiseAbweichend: namenSchreibweise.size, namenUnterschiede, feldUnterschiedeBeiOffenenFaellen: [...feldfrei].filter(S => !fz.has(S)).length, feldUnterschiedeBeiFehlerzeilen: [...feldfrei].filter(S => fz.has(S)), fehlendBeiOffenenFaellen: { anlagen: [...ausgelassen], kunden: [...kundeNurOffen] }, unterschiede: gleich ? [] : [...namenUnterschiede, ...unterschiede(vglO(erg['A-B-C'].kanon), vglO(erg['C-A-B'].kanon)), ...unterschiede(vglO(erg['A-B-C'].kanon), vglO(erg['B-C-A'].kanon))].slice(0, 16),
      kunden: Object.keys(erg['A-B-C'].kanon.kunden).length, anlagen: Object.keys(erg['A-B-C'].kanon.anlagen).length, fehler: Object.fromEntries(Object.entries(erg).map(([n, x]) => [n, x.fehler])), fpfn: Object.fromEntries(Object.entries(erg).map(([n, x]) => [n, { fp: x.fp, fn: x.fn }])) };
  }
  out.gleich = Object.values(out.politiken).every(x => x.gleich);
  out.unterschiede = Object.entries(out.politiken).flatMap(([p, x]) => x.unterschiede.map(u => `${p}: ${u}`));
  return out;
}

// ---------------------------------------------------------------- Szenario: vollständige Datei über MAX_ZEILEN (Fix-Runde 2, Punkt E; Defekt behoben in c21eec9)
// Vor die erste vollständige Liste kommen MAX_ZEILEN Füllzeilen erfundener Firmen; die echten Zeilen werden abgeschnitten. Erwartet: keine
// Kündigungsvorschläge und der Hinweis „abgeschnitten“. Vergleich: dieselbe Datei ohne Füllzeilen (zeigt, dass die Liste sonst Vorschläge hätte).
function szenarioAbgeschnitten(welt, listen) {
  const L = listen.find(x => x.vollstaendig); if (!L) return { bestanden: false, grund: 'keine vollständige Liste' };
  const db = dbAus(speicherNeu(G.bestandDatensaetze(welt), { schnell: true }));
  const fuell = Array.from({ length: MAX_ZEILEN }, (_, i) => { const r = [...L.zeilen[i % L.zeilen.length]]; r[0] = String(900000 + i); r[1] = ''; r[2] = `Füllfirma ${i} GmbH`; r[15] = `F-${i}`; return r; });
  const P = kundenPlanen([G.KOPF18, ...fuell, ...L.zeilen], { einheit: 'min', vollstaendig: true }, db);
  const Pv = kundenPlanen(G.tabelle(L), { einheit: 'min', vollstaendig: true }, db);
  const hinweis = P.glob.some(([s, t]) => s === 'warnung' && /abgeschnitten/.test(t));
  // ohne die Korrektur würden alle Bestandsanlagen mit Vertrag vorgeschlagen (keine echte Zeile gelesen): P.nichtInListe zeigt diese Zahl
  return { liste: L.name, zeilen: fuell.length + L.zeilen.length, kuendigen: P.kuendigen.length, nichtInListe: P.nichtInListe, kuendigenOhneFuellzeilen: Pv.kuendigen.length, hinweis,
    bestanden: P.kuendigen.length === 0 && hinweis && P.nichtInListe > Pv.kuendigen.length };
}

// ---------------------------------------------------------------- Seed
/** Lauf mit Politik „spaeter“ (Klärungsfälle später, Rückfragen später bzw. „ohne Anlagennummer“, nie eine Kündigung bestätigen) für Testlisten (tests/testlisten_erzeugen.py, Browsertest „testlisten“) */
export function testlistenLauf(seed = G.STANDARD_SEED, n = 12) {
  const welt = G.erzeugeGrundbestand(seed), listen = G.erzeugeListen(welt, seed, n), e = lauf(welt, listen, 'spaeter', seed, { roh: true });
  return { welt, listen, lauf: e };
}
export function seedLaufen(seed, { gross = false, nListen, still = true, politiken = POLITIKEN, bis = 0 } = {}) {
  const t0 = performance.now();
  const welt = gross ? G.erzeugeGrundbestand(seed, { kunden: GROSS_KUNDEN, anlagenJeKunde: 3, grossKunde: 100 }) : G.erzeugeGrundbestand(seed);
  const n = nListen || (gross ? 4 : 12), alleListen = G.erzeugeListen(welt, seed, n), listen = bis ? alleListen.slice(0, bis) : alleListen;
  listen.verlauf = alleListen.verlauf;
  // Testaufbau: eine Liste über MAX_ZEILEN würde vom Programm abgeschnitten – die Kennzahlen gälten dann nicht für die ganze Liste
  const zuLang = listen.filter(L => L.zeilen.length + 1 > MAX_ZEILEN).map(L => `${L.name} (${L.zeilen.length} Zeilen)`);
  const abw = {}; for (const L of listen) for (const [k, v] of Object.entries(L.abweichungen)) abw[k] = (abw[k] || 0) + v;
  const E = { seed, gross, befehl: `node tests/import_simulation.mjs --seed ${seed}${gross ? ' --gross' : ''}${nListen ? ' --listen ' + nListen : ''}`,
    welt: { kunden: welt.kunden.length, objekte: welt.objekte.length, anlagen: welt.anlagen.length, imBestand: { kunden: welt.kunden.filter(k => k.imBestand).length, anlagen: welt.anlagen.filter(a => a.imBestand).length },
      grossKunde: welt.grossKundeId ? welt.anlagen.filter(a => a.kunde === welt.grossKundeId).length : 0, merkmale: welt.merkmale },
    listen: listen.map(L => ({ name: L.name, vollstaendig: L.vollstaendig, zeilen: L.zeilen.length })), abweichungen: abw, verlauf: listen.verlauf, laeufe: {} };
  for (const p of politiken) { const e = lauf(welt, listen, p, seed, { injektion: p === 'richtig', still }); delete e.endbestand; E.laeufe[p] = e; }
  E.reihenfolge = gross ? { nichtDurchgefuehrt: 'nur bei normalen Seeds' } : reihenfolge(welt, seed);
  E.abgeschnitten = szenarioAbgeschnitten(welt, listen);
  // Fix-Runde 2: Falschzusammenführungen der Reihenfolgeläufe zählen mit (vorher nur ausgewiesen)
  const sysRf = E.reihenfolge.politiken ? Object.values(E.reihenfolge.politiken).reduce((a, p) => a + Object.values(p.fpfn).reduce((b, v) => b + v.fp, 0), 0) : 0;
  const sys = Object.values(E.laeufe).reduce((a, l) => a + l.summe.fpKunden + l.summe.fpAnlagen, 0) + sysRf;
  if (!E.abgeschnitten.bestanden) E.testaufbauFehler = `Szenario „Datei über ${MAX_ZEILEN} Zeilen“ nicht bestanden: ${JSON.stringify(E.abgeschnitten)}`;
  if (zuLang.length) E.testaufbauFehler = `Liste(n) über ${MAX_ZEILEN} Zeilen: ${zuLang.join(', ')}`;
  const integ = Object.values(E.laeufe).reduce((a, l) => a + l.fehler.filter(x => !/FALSCHZUSAMMENFÜHRUNG/.test(x)).length, 0) + (E.reihenfolge.gleich === false ? 1 : 0) + (zuLang.length ? 1 : 0) + (E.abgeschnitten.bestanden ? 0 : 1);
  const wdhKl = Object.values(E.laeufe).reduce((a, l) => a + l.summe.wiederholungKlaerungOps, 0);
  E.ergebnis = { falschzusammenfuehrungen: sys, integritaetsfehler: integ, bestanden: sys === 0 && integ === 0, wiederholungKlaerungsfaelle: wdhKl, dauerMs: Math.round(performance.now() - t0) };
  return E;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv.slice(2), wert = (n, d) => { const i = arg.indexOf(n); return i >= 0 ? +arg[i + 1] : d; };
  const gross = arg.includes('--gross'), still = arg.includes('--still');
  const pi = arg.indexOf('--politik'), politiken = pi >= 0 ? arg[pi + 1].split(',') : POLITIKEN;
  const seed0 = wert('--seed', gross ? 101 : 1), laeufe = wert('--laeufe', arg.includes('--seed') ? 1 : gross ? 3 : 20), nListen = wert('--listen', 0) || undefined;
  const dir = path.join(BASIS, 'tests', 'ergebnisse'); fs.mkdirSync(dir, { recursive: true });
  let schlecht = 0; const tab = [];
  for (let sd = seed0; sd < seed0 + laeufe; sd++) {
    const E = seedLaufen(sd, { gross, nListen, still, politiken, bis: wert('--bis', 0) });
    fs.writeFileSync(path.join(dir, `import-${sd}.json`), JSON.stringify(E, null, 1));
    const l = E.laeufe;
    tab.push([sd, ...POLITIKEN.map(p => l[p] ? `${l[p].summe.fpKunden}/${l[p].summe.fpAnlagen}/${l[p].summe.fnKunden}/${l[p].summe.fnAnlagen}` : '-'), E.reihenfolge.gleich ?? '-', E.ergebnis.integritaetsfehler, E.ergebnis.wiederholungKlaerungsfaelle, E.ergebnis.dauerMs]);
    console.log(`Seed ${sd}${gross ? ' (groß)' : ''}: ${E.welt.kunden} Kunden, ${E.welt.anlagen} Anlagen, ${E.listen.length} Listen (${E.listen.reduce((a, x) => a + x.zeilen, 0)} Zeilen) | `
      + POLITIKEN.map(p => l[p] ? `${p}: FP K/A ${l[p].summe.fpKunden}/${l[p].summe.fpAnlagen}, FN K/A ${l[p].summe.fnKunden}/${l[p].summe.fnAnlagen}, Wdh ${l[p].summe.wiederholungOps}+Kl ${l[p].summe.wiederholungKlaerungOps}, Fehler ${l[p].fehler.length}` : '').join(' · ')
      + ` | Reihenfolge ${E.reihenfolge.gleich ?? '–'}${E.reihenfolge.politiken ? ` [ausgewiesen, nicht verglichen: ${Object.entries(E.reihenfolge.politiken).map(([p, x]) => `${p} offen-fehlend ${x.fehlendBeiOffenenFaellen.anlagen.length}/offen-Felder ${x.feldUnterschiedeBeiOffenenFaellen}/Fehlerzeilen-Felder ${x.feldUnterschiedeBeiFehlerzeilen.length}/Namen-Schreibweise ${x.namenSchreibweiseAbweichend}`).join(', ')}]` : ''}`
      + ` | ${E.ergebnis.bestanden ? 'BESTANDEN' : 'NICHT BESTANDEN'} (${E.ergebnis.dauerMs} ms)`);
    if (E.testaufbauFehler) console.log(`   TESTAUFBAU: ${E.testaufbauFehler}`);
    if (!E.ergebnis.bestanden) { schlecht++; for (const p of POLITIKEN) for (const f of (l[p]?.fehler || []).slice(0, 6)) console.log(`   ${p}: ${f.slice(0, 400)}`); if (E.reihenfolge.unterschiede?.length) console.log('   Reihenfolge:', E.reihenfolge.unterschiede.slice(0, 4).join(' | ')); }
  }
  console.log(`\nSumme: ${tab.length} Seeds, ${tab.length - schlecht} bestanden, ${schlecht} nicht bestanden. Spalten: Seed | FP K/A/FN K/A je Politik ${POLITIKEN.join(', ')} | Reihenfolge gleich | Integritätsfehler | Wiederholung: Klärungsfall-Änderungen | Dauer ms`);
  for (const t of tab) console.log('  ' + t.join(' | '));
  process.exit(schlecht ? 1 : 0);
}
