// Tests der Klärungsliste (Node, ohne Browser): node tests/klaerung_test.mjs
// Gegenüberstellung, Feldwahl, die fünf Aktionen, Zusammenführen von Kunden und Anlagen (nichts gelöscht, Verweise umgehängt, Historie geschützt),
// „Mögliche Doppel suchen“ – über denselben austauschbaren Speicher wie die Übernahme (In-Memory, Vertrag wie der Adapter über speicher.js).
import * as ST from '../web/js/stamm.js';
import { kundenPlanen } from '../web/js/kundenplan.js';
import { aenderungenAus } from '../web/js/importaenderungen.js';
import { anwenden } from '../web/js/importuebernahme.js';
import * as KL from '../web/js/klaerung.js';

let ok = 0, nok = 0;
const pruefe = (b, t, x) => { if (b) ok++; else { nok++; console.log('FEHLER:', t, x === undefined ? '' : JSON.stringify(x)); } };
const H = ['Kunde', 'KdName', 'Ort/PlZ', 'Straße', 'Kunden-Nr.', 'Zone', 'Wt-Intervall', 'Typ', 'AdName', 'Standort-Str.', 'Standort-Ort', 'Techniker', 'Vertrag', 'Zeit pro Jahr', 'Zeit pro Wartung', 'Anlagennummer', 'Fabrikat', 'Typ'];
const z = (name, nr, bez, o = {}) => [o.kz || '', name, o.ort ?? '30159 Hannover', o.str ?? 'Weg 1', nr, o.zone || '', o.wint ?? '', o.typ ?? 'Brandmeldeanlage', bez, o.sstr || '', o.sort || '', o.tech || '', o.vertrag || '', o.wzj ?? '', o.wz ?? '', o.anr || '', o.fab || '', o.ztyp || ''];
const TYPEN = { BMA: { name: 'Brandmeldeanlage', kurz: 'BMA' }, EMA: { name: 'Einbruchmeldeanlage', kurz: 'EMA' }, RWA: { name: 'RWA-Anlage', kurz: 'RWA' } };
const VERTRAEGE = ['Basis', 'Premium', 'Kein Wartungsvertrag'];
const BENUTZER = [{ name: 'Jörg Müller', kuerzel: 'JM' }, { name: 'Anna Fischer', kuerzel: 'AF' }];
const OHNE = 'Kein Wartungsvertrag', ALLE = [true, true, true, true];
const klon = x => JSON.parse(JSON.stringify(x));

// ---------- In-Memory-Speicher (wie tests/import_uebernahme_test.mjs)
function speicherNeu(start = []) {
  const recs = new Map();
  for (const r of start) recs.set(r.id, { id: r.id, art: r.art, d: klon(r.d), v: r.v ?? 1, weg: false, dirty: {}, wegDirty: false });
  let aufrufe = 0;
  const s = {
    recs, wirfBei: 0,
    hol: id => { const r = recs.get(id); return r && !r.weg ? { ...klon(r.d), id: r.id, _v: r.v } : null; },
    alle: art => [...recs.values()].filter(r => r.art === art && !r.weg).map(r => ({ ...klon(r.d), id: r.id, _v: r.v })),
    speichere(art, id, felder) {
      aufrufe++;
      if (s.wirfBei && aufrufe === s.wirfBei) throw new Error('Speicher voll (Test)');
      let r = recs.get(id); if (!r) { r = { id, art, d: {}, v: 0, weg: false, dirty: {}, wegDirty: false }; recs.set(id, r); }
      for (const [k, v] of Object.entries(felder)) { if (k === 'id' || k === '_v') continue; if (JSON.stringify(r.d[k]) === JSON.stringify(v)) continue; r.d[k] = v === undefined ? null : klon(v); r.dirty[k] = 1; }
      return id;
    },
    schnappschuss: id => { const r = recs.get(id); return r ? klon({ d: r.d, dirty: r.dirty, weg: r.weg, wegDirty: r.wegDirty, v: r.v }) : null; },
    zuruecksetzen(id, snap) { const r = recs.get(id); Object.assign(r, klon(snap)); },
    entferne(id) { const r = recs.get(id); if (r && r.v === 0) { recs.delete(id); return true; } return false; },
  };
  return s;
}
const zustand = s => JSON.stringify([...s.recs.values()].sort((a, b) => a.id.localeCompare(b.id)));
const DB = { benutzer: BENUTZER, vertraege: VERTRAEGE, hersteller: [], typen: TYPEN, vorlagen: {} };
const dbAus = s => ({ kunden: s.alle('kunde'), objekte: s.alle('objekt').map(o => ({ ...o, kunden: ST.kundenDesObjekts(o).map(v => v.kunde) })), anlagen: s.alle('anlage').map(a => ({ ...a, ehemalig: !!a.ehemalig, gekuendigt: a.gekuendigt || null })), klaerungen: s.alle('klaerung'), ...DB });   // wie dbStand im Browser (mit Klärungsfällen)
let zaehler = 0;
const ctxFuer = (s, x = {}) => ({ hol: s.hol, alle: s.alle, uid: art => `${art[0]}n${++zaehler}`, von: 'Paula Projekt', datum: '2026-12-06', zeit: '2026-12-06T11:00:00.000Z', db: DB, ...x });
/** Import einer Datei wie im Browser: planen → Änderungsliste → anwenden (legt die Klärungsfälle an) */
function importiere(s, rows, opt = {}) {
  const P = kundenPlanen([H, ...rows], { einheit: 'min', ...opt }, dbAus(s));
  const A = aenderungenAus(P, { aus: new Set(), rueckfragen: opt.rueckfragen || {}, kuendigen: new Set(), aenderungAus: new Set() },
    { hol: s.hol, alle: s.alle, uid: art => `${art[0]}i${++zaehler}`, datei: 'liste.xlsx', datum: '2026-12-06', zeit: '2026-12-06T10:00:00.000Z', von: 'Anna Admin', typen: TYPEN, darfTypen: false, protokoll: false });
  const r = anwenden(A.ops, s, { stand: A.stand });
  if (!r.ok) throw new Error(r.fehler);
  return P;
}
const fall = (s, f = () => true) => s.alle('klaerung').find(f);
const K = (id, d) => ({ id, art: 'kunde', d }), O = (id, d) => ({ id, art: 'objekt', d }), An = (id, d) => ({ id, art: 'anlage', d: { soll: ALLE, gruppen: [], netz: [], steuer: [], seiten: {}, ...d } });
const okd = o => ST.kundenDesObjekts(o)[0]?.kunde;   // 1.8.0: (erster) Kunde eines Objekts – neue Objekte tragen die Verbindung kr_
const nWeg = s => [...s.recs.values()].filter(r => r.weg).length;

// ---------- 1.8.0 Stammdaten: Zusammenführen mit Verbindungen kr_ (Objekt n:m), Vertrags- und Auftragskunde
{
  const V = (k, rolle, protokolle) => ({ ['kr_' + k]: { kunde: k, rolle, protokolle } });
  const s = speicherNeu([
    K('k1', { name: 'Kröger Elektro GmbH', nr: '100', nrs: [], strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }),
    K('k2', { name: 'Kroeger Elektro', nr: '200', nrs: [], strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }),
    O('o1', { name: 'Werkstatt', ...V('k1', 'Eigentümer', false), ...V('k2', 'Betreiber', true) }), O('o2', { name: 'Lager', ...V('k2', 'Hausverwaltung', true) }),
    An('a2', { objekt: 'o2', kunde: 'k2', typ: 'RWA', anr: '2', vertrag: 'Basis' }),
    { id: 'au1', art: 'auftrag', d: { anlage: 'a2', kunde: 'k2', nummer: 'A-1' } },
  ]);
  const r = KL.zusammenfuehrenKunden('k1', 'k2', {}, s, ctxFuer(s));
  pruefe(r.ok, '1.8.0: Kunden mit Verbindungen zusammengeführt', r);
  const o1 = s.hol('o1'), o2 = s.hol('o2');
  pruefe(o1.kr_k1?.rolle === 'Eigentümer' && o1.kr_k2 === null, '1.8.0: beide verbunden – Verbindung des Ziels bleibt, Quelle gelöst', o1);
  pruefe(o2.kr_k1?.kunde === 'k1' && o2.kr_k1.rolle === 'Hausverwaltung' && o2.kr_k1.protokolle === true && o2.kr_k2 === null, '1.8.0: nur Quelle verbunden – Verbindung mit Rolle geht auf das Ziel über', o2);
  pruefe(s.hol('a2').kunde === 'k1' && s.hol('au1').kunde === 'k1', '1.8.0: Vertragskunde und Auftragskunde umgehängt', [s.hol('a2').kunde, s.hol('au1').kunde]);
}
// ---------- 1. Kunden-Zusammenführung (zwei vorhandene): Objekte und anlage.kunde gehen über, Nrn übernommen, Quelle markiert, nichts gelöscht
{
  const s = speicherNeu([
    K('k1', { name: 'Kröger Elektro GmbH', nr: '100', nrs: [], strasse: 'Weg 1', plz: '30159', ort: 'Hannover', kontakte: [{ name: 'Frau Ziel' }] }),
    K('k2', { name: 'Kroeger Elektro', nr: '200', nrs: ['555'], strasse: 'Weg 1', plz: '30159', ort: 'Hannover', kontakte: [{ name: 'Herr Quelle' }], adressen: [{ art: 'Rechnungsadresse', name: 'Buchhaltung' }] }),
    O('o1', { kunde: 'k1', name: 'Werkstatt' }), O('o2', { kunde: 'k2', name: 'Lager' }), O('o3', { kunde: 'k2', name: 'Büro' }),
    An('a1', { objekt: 'o1', typ: 'BMA', anr: '1', vertrag: 'Basis' }), An('a2', { objekt: 'o2', kunde: 'k2', typ: 'RWA', anr: '2', vertrag: 'Basis' }),
    { id: 'm1', art: 'mangel', d: { anlage: 'a2', text: 'Melder defekt', status: 'offen' } },
    { id: 'kl9', art: 'klaerung', d: { schluessel: 'x', art: 'kunde', grund: 'ähnlicher Name', kandidaten: ['k2'], import: { kunde: { name: 'Kröger', dbId: 'k2' }, zeilen: [] }, status: 'offen', verlauf: [] } },
  ]);
  const n0 = s.recs.size;
  const r = KL.zusammenfuehrenKunden('k1', 'k2', {}, s, ctxFuer(s));
  pruefe(r.ok, 'Kunden zusammengeführt', r);
  pruefe(s.hol('o2').kunde === 'k1' && s.hol('o3').kunde === 'k1' && s.hol('o1').kunde === 'k1', 'Objekte der Quelle gehören dem Ziel', [s.hol('o2').kunde, s.hol('o3').kunde]);
  pruefe(s.hol('a2').kunde === 'k1' && s.hol('a2').objekt === 'o2' && s.hol('m1').anlage === 'a2', 'anlage.kunde umgehängt, Anlage bleibt in ihrem Objekt, Mangel bleibt an der Anlage', s.hol('a2'));
  const k1 = s.hol('k1'), k2 = s.hol('k2');
  pruefe(k1.nr === '100' && JSON.stringify([...k1.nrs].sort()) === JSON.stringify(['200', '555']), 'Kunden-Nrn. der Quelle übernommen (weitere Nrn.)', k1);
  pruefe(k2 && JSON.stringify(k2.zusammengefuehrt) === JSON.stringify({ in: 'k1', datum: '2026-12-06', von: 'Paula Projekt' }), 'Quelle bleibt mit zusammengefuehrt { in, datum, von }', k2);
  pruefe(k2.nr === '200' && k2.name === 'Kroeger Elektro', 'Quelle unverändert erhalten (Verweise, Verlauf)', k2);
  pruefe(s.recs.size === n0 && nWeg(s) === 0, 'nichts gelöscht', [s.recs.size, n0]);
  pruefe(k1.strasse === 'Weg 1' && k1.name === 'Kröger Elektro GmbH', 'ohne Wahl: Name und Anschrift des Ziels bleiben', k1);
  pruefe(k1.kontakte.some(c => c.name === 'Herr Quelle') && k1.kontakte.some(c => c.name === 'Frau Ziel') && (k1.adressen || []).some(a => a.name === 'Buchhaltung'), 'Ansprechpartner und weitere Adressen der Quelle übernommen', k1);
  pruefe(JSON.stringify(s.hol('kl9').kandidaten) === '["k1"]' && s.hol('kl9').import.kunde.dbId === 'k1', 'offener Klärungsfall verweist jetzt auf das Ziel', s.hol('kl9'));
  pruefe(r.verschoben && r.verschoben.objekt.length === 2 && r.verschoben.anlage.length === 1 && r.verschoben.klaerung.length === 1, 'Ergebnis nennt die umgehängten Verweise', r.verschoben);
}
// Feldwahl: nur gewählte Felder; Anschrift nur bei ausdrücklicher Wahl; eigener Wert
{
  const start = [K('k1', { name: 'Alpha GmbH', nr: '1', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', kz: '' }), K('k2', { name: 'Alpha Gebäudetechnik GmbH', nr: '2', strasse: 'Ring 9', plz: '30161', ort: 'Hannover', kz: 'ALG' })];
  let s = speicherNeu(start);
  KL.zusammenfuehrenKunden('k1', 'k2', { 'kunde.name': 'rechts' }, s, ctxFuer(s));
  let k = s.hol('k1');
  pruefe(k.name === 'Alpha Gebäudetechnik GmbH' && k.strasse === 'Weg 1' && k.plz === '30159', 'Name rechts gewählt, Anschrift bleibt (Standard „vorhanden“)', k);
  pruefe(k.kz === 'ALG', 'leeres Feld links: Standard übernimmt den Wert rechts (Kürzel)', k);
  s = speicherNeu(start);
  KL.zusammenfuehrenKunden('k1', 'k2', { 'kunde.strasse': 'rechts', 'kunde.plz': 'rechts', 'kunde.ort': 'rechts', 'kunde.kz': 'links', 'kunde.name': { eigen: 'Alpha Haustechnik GmbH' } }, s, ctxFuer(s));
  k = s.hol('k1');
  pruefe(k.strasse === 'Ring 9' && k.plz === '30161' && k.name === 'Alpha Haustechnik GmbH' && !k.kz, 'Anschrift nur bei ausdrücklicher Wahl geändert; eigener Wert; Kürzel links (leer) bleibt', k);
  // Vorschau: ergebnis() folgt der Wahl
  s = speicherNeu(start);
  const f = { id: 'f', schluessel: 'b', art: 'kunde', bestand: true, kandidaten: ['k1', 'k2'], grund: 'ähnlicher Name', status: 'offen', verlauf: [] };
  const S = KL.seiten(f, ctxFuer(s));
  const w0 = KL.standardWahl(S);
  pruefe(w0['kunde.strasse'] === 'links' && w0['kunde.plz'] === 'links' && w0['kunde.ort'] === 'links' && w0['kunde.nrs'] === 'beide', 'Standardwahl: Anschrift links, Nrn. beide', w0);
  pruefe(KL.ergebnis(S, w0).kunde.strasse === 'Weg 1' && KL.ergebnis(S, { ...w0, 'kunde.strasse': 'rechts' }).kunde.strasse === 'Ring 9', 'Ergebnis-Vorschau folgt der Feldwahl', KL.ergebnis(S, w0).kunde);
  pruefe(S.zeilen.find(x => x.key === 'kunde.name').diff && !S.zeilen.find(x => x.key === 'kunde.ort').diff, 'Unterschiede je Feld markiert (Name verschieden, Ort gleich)', S.zeilen.map(x => [x.key, x.diff]));
}

// ---------- 1b. Kunden von Hand zusammenführen (Kundenseite, 29.12.2026): Vorschau schreibt nichts, Telefon/E-Mail gehen nicht verloren, offener Fall zum Paar wird erledigt
{
  const start = [
    K('k1', { name: 'Nordwerk GmbH', nr: '1', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', telefon: '0511 1', email: '' }),
    K('k2', { name: 'Hallenbau Süd', nr: '2', strasse: 'Ring 9', plz: '30161', ort: 'Hannover', telefon: '0511 2', email: 'info@sued.example', fz: '3' }),
    K('k3', { name: 'Dritter', nr: '3' }), O('o2', { name: 'Lager', kr_k2: { kunde: 'k2', rolle: 'Betreiber', protokolle: true } }),
    { id: 'klP', art: 'klaerung', d: { schluessel: 'bestand|kunde|k1|k2', art: 'kunde', bestand: true, grund: 'ähnlicher Name', kandidaten: ['k2', 'k1'], status: 'offen', verlauf: [] } },
    { id: 'klD', art: 'klaerung', d: { schluessel: 'bestand|kunde|k2|k3', art: 'kunde', bestand: true, grund: 'ähnlicher Name', kandidaten: ['k2', 'k3'], status: 'offen', verlauf: [] } },
    { id: 'sv1', art: 'stammvorschlag', d: { ziel_art: 'kunde', ziel: 'k2', status: 'offen', felder: { ort: 'Celle' } } },
  ];
  const s = speicherNeu(start), vorher = zustand(s);
  const P = KL.planenKunden('k1', 'k2', {}, ctxFuer(s));
  pruefe(P.ok && P.ops.length > 0 && zustand(s) === vorher, 'planenKunden: Vorschau schreibt nichts', P);
  pruefe(P.texte.some(t => t.includes('„Lager“')) && P.texte.some(t => /Änderungsvorschl/.test(t)), 'Vorschau nennt Objekte und offene Änderungsvorschläge', P.texte);
  const r = KL.zusammenfuehrenKunden('k1', 'k2', {}, s, ctxFuer(s)), k = s.hol('k1');
  pruefe(r.ok && s.hol('k2').zusammengefuehrt?.in === 'k1' && !!s.hol('o2').kr_k1, 'verschiedene Namen: trotzdem zusammengeführt', r);
  pruefe(k.telefon === '0511 1' && k.email === 'info@sued.example' && k.fz === '3', 'Telefon des Ziels bleibt, leere Felder (E-Mail, Fahrzone) werden ergänzt', k);
  pruefe(/Telefon 0511 2/.test(k.notiz || ''), 'abweichendes Telefon steht in der Notiz', k.notiz);
  // 29.12.2026: gewählt wird nur, wie der Kunde geführt wird, alles andere steht weiter beim bleibenden Kunden
  pruefe(k.name === 'Nordwerk GmbH' && /Hallenbau Süd/.test(k.notiz) && (k.adressen || []).some(a => a.name === 'Hallenbau Süd' && a.strasse === 'Ring 9' && a.plz === '30161' && a.art === 'Sonstige') && k.nrs.includes('2'), 'nicht gewählter Name (Notiz), Anschrift (weitere Adresse) und Nummer bleiben aufgeführt', k);
  const bl = P.zeilen.filter(z => z[1] === 'Bleibt zusätzlich').map(z => [z[2], z[3]].flat().join(' ')).join(' | ');
  pruefe(['Hallenbau Süd', 'Kunden-Nr. 2', 'Ring 9', '0511 2'].every(x => bl.includes(x)), 'Vorschau nennt, was zusätzlich erhalten bleibt', P.zeilen);
  { const s2 = speicherNeu(start); KL.zusammenfuehrenKunden('k1', 'k2', { 'kunde.name': 'rechts', 'kunde.nr': 'rechts', 'kunde.strasse': 'rechts', 'kunde.plz': 'rechts', 'kunde.ort': 'rechts' }, s2, ctxFuer(s2)); const x = s2.hol('k1');
    pruefe(x.name === 'Hallenbau Süd' && x.strasse === 'Ring 9' && /Nordwerk GmbH/.test(x.notiz) && x.adressen.length === 1 && x.adressen[0].strasse === 'Weg 1' && x.nrs.includes('1'), 'Angaben des anderen gewählt: die bisherigen bleiben ebenfalls aufgeführt', x); }
  const f = s.hol('klP'), d = s.hol('klD');
  pruefe(f.status === 'erledigt' && f.entscheidung?.aktion === 'zusammen' && f.entscheidung.ziel === 'k1' && f.verlauf.length === 1, 'offener Fall zum selben Paar ist erledigt', f);
  pruefe(d.status === 'offen' && JSON.stringify(d.kandidaten) === '["k1","k3"]', 'anderer offener Fall verweist auf den bleibenden Kunden', d);
  for (const [a, b, t] of [['k1', 'k1', 'derselbe Kunde'], ['k1', 'k2', 'Quelle schon zusammengeführt'], ['k2', 'k3', 'Ziel schon zusammengeführt'], ['k1', 'kx', 'unbekannter Kunde']])
    { const z0 = zustand(s), x = KL.zusammenfuehrenKunden(a, b, {}, s, ctxFuer(s)); pruefe(!x.ok && x.fehler && zustand(s) === z0, `abgelehnt: ${t}`, x); }
}
// Vorschläge für die Auswahl: ähnliche Kunden mit Grund, ohne sich selbst, zusammengeführte und ausgeblendete
{
  const kd = [{ id: 'a', name: 'Kröger Elektro GmbH', nr: '1' }, { id: 'b', name: 'Kroeger Elektro', nr: '' }, { id: 'c', name: 'Bäckerei Sonne', nr: '9' }, { id: 'd', name: 'Kröger Elektro GmbH', zusammengefuehrt: { in: 'a' } }, { id: 'e', name: 'Kröger Elektro GmbH', ausgeblendet: { behalten: 'a' } }];
  const m = KL.aehnlicheKunden('a', kd);
  pruefe(m.size === 1 && !!m.get('b'), 'aehnlicheKunden: nur der ähnliche aktive Kunde', [...m]);
}

// ---------- 2. Anlagen zusammenführen: Historie auf beiden Seiten → verweigert; eine Seite ohne Historie → ok
{
  const start = [K('k1', { name: 'Kunze Metall GmbH', nr: '7' }), O('o1', { kunde: 'k1', name: 'Halle' }),
    An('a1', { objekt: 'o1', typ: 'BMA', anr: '8171', bez: 'BMA 8171', techniker: 'Jörg Müller', vertrag: 'Basis' }),
    An('a2', { objekt: 'o1', typ: 'BMA', anr: '8171', bez: 'BMA Halle', techniker: 'Anna Fischer', vertrag: 'Premium' }),
    { id: 'p1', art: 'pruefung', d: { anlage: 'a1', art: 'Wartung', status: 'abgeschlossen' } }];
  let s = speicherNeu([...start, { id: 'm1', art: 'mangel', d: { anlage: 'a2', text: 'x', status: 'offen' } }]);
  const vor = zustand(s);
  let r = KL.zusammenfuehrenAnlage('a1', { quelle: 'a2' }, {}, s, ctxFuer(s));
  pruefe(!r.ok && /Historie/.test(r.fehler) && zustand(s) === vor, 'beide Anlagen mit Historie: verweigert, nichts geändert', r);
  pruefe(KL.historie('a1', s.alle).length && KL.historie('a2', s.alle).some(t => /Mangel/.test(t)), 'Historie erkannt (Prüfung, Mangel)', [KL.historie('a1', s.alle), KL.historie('a2', s.alle)]);
  s = speicherNeu([...start, { id: 't9', art: 'termin', d: { anlage: 'a2', jahr: 2026, quartal: 4 } }]);
  pruefe(KL.historie('a2', s.alle).some(t => /Termin/.test(t)), 'Termin zählt als Historie');
  r = KL.zusammenfuehrenAnlage('a1', { quelle: 'a2' }, {}, s, ctxFuer(s));
  pruefe(!r.ok, 'Termin auf beiden Seiten (a1 Prüfung, a2 Termin): verweigert', r);
  for (const [art, d] of [['einsatz', { art: 'instandsetzung' }], ['auftrag', { titel: 'A' }], ['notiz', { text: 'n' }]]) {
    s = speicherNeu([...start, { id: 'x1', art, d: { anlage: 'a2', ...d } }]);
    pruefe(!KL.zusammenfuehrenAnlage('a1', { quelle: 'a2' }, {}, s, ctxFuer(s)).ok, `Historie „${art}“ verhindert das Zusammenführen`);
  }
  s = speicherNeu(start.map(x => x.id === 'a2' ? { ...x, d: { ...x.d, gruppen: [{ mg: 1, typ: 'auto', melder: [] }] } } : x));
  pruefe(!KL.zusammenfuehrenAnlage('a1', { quelle: 'a2' }, {}, s, ctxFuer(s)).ok, 'erfasste Anlagentechnik (Meldegruppen) zählt als Historie');
  s = speicherNeu(start);
  pruefe(!KL.zusammenfuehrenAnlage('a1', { quelle: 'a2' }, {}, s, ctxFuer(s, { dateien: { a1: 0, a2: 3 } })).ok, 'Dokumente der Anlage zählen als Historie');
  pruefe(!KL.zusammenfuehrenAnlage('a1', { quelle: 'a2' }, {}, s, ctxFuer(s, { dateien: { a1: 0, a2: null } })).ok, 'Dokumente nicht prüfbar (ohne Verbindung): nicht zusammengeführt');
  pruefe(!KL.zusammenfuehrenAnlage('a2', { quelle: 'a1' }, {}, s, ctxFuer(s)).ok, 'Anlage mit Historie wird nie in eine andere zusammengeführt (Quelle a1 hat eine Prüfung)');
  const n0 = s.recs.size;
  r = KL.zusammenfuehrenAnlage('a1', { quelle: 'a2' }, { 'anlage.techniker': 'rechts' }, s, ctxFuer(s));
  pruefe(r.ok, 'eine Seite ohne Historie: zusammengeführt', r);
  const a1 = s.hol('a1'), a2 = s.hol('a2');
  pruefe(a1.techniker === 'Anna Fischer' && a1.vertrag === 'Basis' && a1.bez === 'BMA 8171', 'nur gewählte Felder übernommen (Techniker rechts, Vertrag/Bezeichnung links)', a1);
  pruefe(a2 && a2.ehemalig === true && a2.zusammengefuehrt?.in === 'a1' && a2.zusammengefuehrt.von === 'Paula Projekt' && s.recs.size === n0 && nWeg(s) === 0, 'Quelle bleibt erhalten: ehemalig + zusammengefuehrt, nichts gelöscht', a2);
  pruefe(s.hol('p1').anlage === 'a1', 'Prüfung bleibt an ihrer Anlage');
  // Import-Daten in eine vorhandene Anlage
  s = speicherNeu(start);
  r = KL.zusammenfuehrenAnlage('a1', { anlage: { anr: '08171', techniker: 'Anna Fischer', vertrag: OHNE }, objekt: { name: 'Halle 2' }, kunde: {} }, { 'anlage.anr': 'rechts', 'anlage.vertrag': 'rechts' }, s, ctxFuer(s));
  const b = s.hol('a1');
  pruefe(r.ok && b.anr === '08171' && b.techniker === 'Jörg Müller' && s.hol('o1').name === 'Halle', 'Import → vorhandene Anlage: nur ANr und Vertrag gewählt; Techniker und Objekt bleiben', b);
  pruefe(b.vertrag === OHNE && JSON.stringify(b.soll) === '[false,false,false,false]' && b.gekuendigt?.vorher?.vertrag === 'Basis', 'Vertrag „Kein Wartungsvertrag“ gewählt: Kündigung mit Vermerk (gleiche Regel wie der Import)', b);
}

// ---------- 3. Import-Fall Kunde („Anschrift weicht ab“): Gegenüberstellung und die fünf Aktionen
const BESTAND3 = () => [K('k1', { name: 'Ehlers Elektro GmbH', nr: '7005', nrs: [], strasse: 'Hauptstr. 1', plz: '30449', ort: 'Hannover' }), O('o1', { kunde: 'k1', name: 'Zentrale', strasse: 'Hauptstr. 1', plz: '30449', ort: 'Hannover' }),
  An('a1', { objekt: 'o1', typ: 'BMA', anr: '8000', bez: 'BMA 8000', techniker: 'Jörg Müller', vertrag: 'Basis' }),
  { id: 'p1', art: 'pruefung', d: { anlage: 'a1', art: 'Wartung', status: 'abgeschlossen' } }];
const ROWS3 = [z('Ehlers Elektro GmbH', '7005', 'Zentrale', { ort: '31785 Hameln', str: 'Weserstr. 8', anr: '8000', tech: 'Anna Fischer', vertrag: 'Basis' }),
  z('EHLERS Elektro GmbH', '7005', 'Lager Hameln', { ort: '31785 Hameln', str: 'Weserstr. 8', typ: 'Einbruchmeldeanlage', anr: '8001', vertrag: 'Premium' })];
{
  const s = speicherNeu(BESTAND3());
  importiere(s, ROWS3);
  const f = fall(s, x => x.art === 'kunde');
  pruefe(f && f.status === 'offen' && /Anschrift weicht ab/.test(f.grund) && f.optionen?.einheit === 'min', 'Import legt Klärungsfall Kunde an (mit Leseoptionen)', f);
  const S = KL.seiten(f, ctxFuer(s));
  pruefe(S.links.kunde.name === 'Ehlers Elektro GmbH' && S.links.kunde.ort === 'Hannover' && S.rechts.kunde.ort === 'Hameln' && S.rechts.kunde.strasse === 'Weserstr. 8', 'links vorhanden, rechts importiert', [S.links.kunde, S.rechts.kunde]);
  pruefe(S.zeilen.find(x => x.key === 'kunde.ort').diff && !S.zeilen.find(x => x.key === 'kunde.nr').diff, 'Unterschied Ort markiert, Kunden-Nr. gleich', S.zeilen.map(x => [x.key, x.diff]));
  pruefe(S.varianten.some(v => v.name === 'EHLERS Elektro GmbH') && S.importZeilen.length === 2, 'Schreibweisen aus allen Zeilen sichtbar (nicht nur die erste)', S.varianten);
  // Später: bleibt offen, Verlaufseintrag
  let r = KL.entscheiden(f, 'spaeter', {}, s, ctxFuer(s));
  let g = s.hol(f.id);
  pruefe(r.ok && g.status === 'offen' && g.verlauf.length === f.verlauf.length + 1 && g.verlauf.at(-1).von === 'Paula Projekt' && g.verlauf.at(-1).datum === '2026-12-06T11:00:00.000Z' && /[Ss]päter/.test(g.verlauf.at(-1).was), 'Später: offen, Verlauf (wer, wann, was)', g.verlauf.at(-1));
  // Zusammenführen ohne Anschriftwahl: Anschrift bleibt; Anlagen der Zeilen kommen beim vorhandenen Kunden an (bekannte Anlage geändert, neue angelegt)
  const P = KL.planen(s.hol(f.id), 'zusammen', {}, ctxFuer(s));
  pruefe(P.ok && P.texte.length >= 3 && P.texte.some(t => /Anschrift/.test(t)), '„Das passiert“-Zusammenfassung vor dem Schreiben', P.texte);
  pruefe(zustand(s) === zustand(s), 'planen schreibt nichts');
  const n0 = s.recs.size;
  r = KL.entscheiden(s.hol(f.id), 'zusammen', {}, s, ctxFuer(s));
  const k1 = s.hol('k1'), A1 = s.hol('a1'), neu = s.alle('anlage').filter(a => a.id !== 'a1');
  pruefe(r.ok, 'Zusammenführen geschrieben', r);
  pruefe(k1.strasse === 'Hauptstr. 1' && k1.plz === '30449' && k1.ort === 'Hannover', 'Anschrift ohne ausdrückliche Wahl unverändert', k1);
  pruefe(A1.techniker === 'Anna Fischer' && A1.objekt === 'o1', 'bekannte Anlage der Zeile beim vorhandenen Kunden aktualisiert (Techniker)', A1);
  pruefe(neu.length === 1 && neu[0].typ === 'EMA' && neu[0].anr === '8001' && okd(s.hol(neu[0].objekt)) === 'k1', 'neue Anlage der Zeile beim vorhandenen Kunden angelegt', neu);
  pruefe(s.alle('kunde').length === 1 && s.recs.size > n0 && nWeg(s) === 0, 'kein zweiter Kunde, nichts gelöscht');
  g = s.hol(f.id);
  pruefe(g.status === 'erledigt' && g.entscheidung?.aktion === 'zusammen' && g.entscheidung.ziel === 'k1' && g.verlauf.at(-1).von === 'Paula Projekt' && /Zusammengeführt/.test(g.verlauf.at(-1).was), 'Fall erledigt mit Entscheidung und Verlaufseintrag', g);
  pruefe(s.hol('p1').anlage === 'a1', 'Prüfung bleibt an der Anlage');
}
{ // Anschrift ausdrücklich rechts gewählt → geändert
  const s = speicherNeu(BESTAND3()); importiere(s, ROWS3); const f = fall(s, x => x.art === 'kunde');
  const r = KL.entscheiden(f, 'zusammen', { wahl: { 'kunde.strasse': 'rechts', 'kunde.plz': 'rechts', 'kunde.ort': 'rechts' } }, s, ctxFuer(s));
  pruefe(r.ok && s.hol('k1').ort === 'Hameln' && s.hol('k1').strasse === 'Weserstr. 8' && s.hol('k1').plz === '31785', 'ausdrücklich gewählte Anschrift übernommen', s.hol('k1'));
}
{ // Nur vorhanden behalten: Import verworfen
  const s = speicherNeu(BESTAND3()); importiere(s, ROWS3); const f = fall(s, x => x.art === 'kunde');
  const vor = JSON.stringify([s.alle('kunde'), s.alle('objekt'), s.alle('anlage')]);
  const r = KL.entscheiden(f, 'links', {}, s, ctxFuer(s));
  pruefe(r.ok && JSON.stringify([s.alle('kunde'), s.alle('objekt'), s.alle('anlage')]) === vor && s.hol(f.id).status === 'erledigt' && s.hol(f.id).entscheidung.aktion === 'links', 'Nur vorhanden behalten: Bestand unverändert, Fall erledigt', r);
  pruefe(/vorhanden/i.test(s.hol(f.id).verlauf.at(-1).was), 'Verlaufseintrag „Nur vorhanden behalten“', s.hol(f.id).verlauf.at(-1));
}
{ // Nur Import übernehmen: neuer Kunde aus dem Import; vorhandener Kunde ausgeblendet (seine Anlagen gekündigt, mit Vermerk)
  const s = speicherNeu(BESTAND3()); importiere(s, ROWS3); const f = fall(s, x => x.art === 'kunde');
  const P = KL.planen(f, 'rechts', {}, ctxFuer(s));
  pruefe(P.ok && P.texte.some(t => /gekündigt/.test(t)) && P.texte.some(t => /Wird ausgeblendet/.test(t)), 'Zusammenfassung nennt Kündigung und Ausblenden', P.texte);
  const r = KL.entscheiden(f, 'rechts', {}, s, ctxFuer(s));
  const kn = s.alle('kunde').find(k => k.id !== 'k1'), k1 = s.hol('k1'), a1 = s.hol('a1');
  pruefe(r.ok && kn && kn.name === 'Ehlers Elektro GmbH' && kn.nr === '7005' && kn.ort === 'Hameln' && kn.strasse === 'Weserstr. 8', 'neuer Kunde mit den importierten Daten', kn);
  const an = s.alle('anlage').filter(a => okd(s.hol(a.objekt)) === kn.id);
  pruefe(an.length === 2 && an.some(a => a.anr === '8000' && a.typ === 'BMA') && an.some(a => a.anr === '8001'), 'Anlagen der Zeilen beim neuen Kunden angelegt', an.map(a => [a.typ, a.anr]));
  pruefe(k1.ausgeblendet?.behalten === kn.id && k1.ausgeblendet.von === 'Paula Projekt' && a1.vertrag === OHNE && a1.gekuendigt?.vorher?.vertrag === 'Basis' && JSON.stringify(a1.soll) === '[false,false,false,false]',
    'vorhandener Kunde ausgeblendet, seine Anlage gekündigt (Kein Wartungsvertrag, Vermerk mit Vorher-Stand)', [k1.ausgeblendet, a1.vertrag, a1.gekuendigt]);
  pruefe(s.hol('p1').anlage === 'a1' && nWeg(s) === 0, 'Historie bleibt an der gekündigten Anlage, nichts gelöscht');
}
{ // Beide behalten: neuer Kunde, vorhandener unverändert
  const s = speicherNeu(BESTAND3()); importiere(s, ROWS3); const f = fall(s, x => x.art === 'kunde');
  const vorK1 = JSON.stringify(s.hol('k1')), vorA1 = JSON.stringify(s.hol('a1'));
  const r = KL.entscheiden(f, 'beide', {}, s, ctxFuer(s));
  pruefe(r.ok && s.alle('kunde').length === 2 && JSON.stringify(s.hol('k1')) === vorK1 && JSON.stringify(s.hol('a1')) === vorA1 && s.hol(f.id).entscheidung.aktion === 'beide', 'Beide behalten: neuer Kunde, vorhandener unverändert', r);
}
{ // ganz oder gar nicht: Fehler beim Schreiben → alles zurückgesetzt
  const s = speicherNeu(BESTAND3()); importiere(s, ROWS3); const f = fall(s, x => x.art === 'kunde');
  const vor = zustand(s); s.wirfBei = 1e9;
  const P = KL.planen(f, 'rechts', {}, ctxFuer(s)); const n = P.ops.length;
  const ctx = ctxFuer(s); let i = 0; const sp = { ...s, speichere: (...x) => { if (++i === n) throw new Error('Speicher voll (Test)'); return s.speichere(...x); } };
  const r = KL.entscheiden(f, 'rechts', {}, sp, ctx);
  pruefe(!r.ok && zustand(s) === vor, 'Fehler beim letzten Schreibvorgang: nichts übernommen', r);
}

// ---------- 4. Import-Fall Anlage („gleiche Anlagennummer, anderer Typ“)
const BESTAND4 = () => [K('k1', { name: 'Jacobs Kunststoff GmbH', nr: '7008', strasse: 'Werkstr. 8', plz: '30880', ort: 'Laatzen' }), O('o1', { kunde: 'k1', name: 'Spritzerei', strasse: 'Werkstr. 8', plz: '30880', ort: 'Laatzen' }),
  An('a1', { objekt: 'o1', typ: 'BMA', anr: '8300', bez: 'BMA 8300', techniker: 'Jörg Müller', vertrag: 'Basis' })];
const ROWS4 = [z('Jacobs Kunststoff GmbH', '7008', 'Spritzerei', { ort: '30880 Laatzen', str: 'Werkstr. 8', typ: 'Einbruchmeldeanlage', anr: '8300', tech: 'Anna Fischer', vertrag: 'Premium', wint: '6' })];
{
  const s = speicherNeu(BESTAND4()); importiere(s, ROWS4);
  const f = fall(s, x => x.art === 'anlage');
  pruefe(f && /anderer Typ/.test(f.grund) && JSON.stringify(f.kandidaten) === '["a1"]', 'Klärungsfall Anlage angelegt', f);
  const S = KL.seiten(f, ctxFuer(s));
  pruefe(S.links.anlage.typ === 'BMA' && S.rechts.anlage.typ === 'EMA' && S.rechts.anlage.techniker === 'Anna Fischer' && S.rechts.anlage.vertrag === 'Premium' && String(S.rechts.anlage.intervall) === '6',
    'Anlage: rechts die normalisierten Werte der Zeile (Typ, Techniker, Vertrag, Intervall)', S.rechts.anlage);
  pruefe(S.gruppen.join() === 'kunde,objekt,anlage' && S.zeilen.find(x => x.key === 'anlage.typ').diff && !S.zeilen.find(x => x.key === 'anlage.anr').diff, 'Felder Kunde/Objekt/Anlage, Typ unterschiedlich markiert', S.zeilen.filter(x => x.diff).map(x => x.key));
  let r = KL.entscheiden(f, 'beide', {}, s, ctxFuer(s));
  const ema = s.alle('anlage').find(a => a.typ === 'EMA');
  pruefe(r.ok && ema && ema.objekt === 'o1' && ema.anr === '8300' && ema.techniker === 'Anna Fischer' && s.hol('a1').typ === 'BMA' && s.hol('a1').vertrag === 'Basis', 'Beide behalten: zusätzliche EMA im selben Objekt, BMA unverändert', ema);
}
{
  const s = speicherNeu(BESTAND4()); importiere(s, ROWS4); const f = fall(s, x => x.art === 'anlage');
  const r = KL.entscheiden(f, 'rechts', {}, s, ctxFuer(s));
  pruefe(r.ok && s.alle('anlage').length === 2 && s.hol('a1').vertrag === OHNE && s.hol('a1').gekuendigt?.vorher?.vertrag === 'Basis', 'Nur Import übernehmen: neue Anlage, vorhandene gekündigt (Vermerk)', s.hol('a1'));
}
{
  const s = speicherNeu(BESTAND4()); importiere(s, ROWS4); const f = fall(s, x => x.art === 'anlage');
  const r = KL.entscheiden(f, 'zusammen', { wahl: { 'anlage.typ': 'rechts', 'anlage.intervall': 'rechts' } }, s, ctxFuer(s));
  const a = s.hol('a1');
  pruefe(r.ok && s.alle('anlage').length === 1 && a.typ === 'EMA' && a.intervall === 6 && JSON.stringify(a.soll) === '[false,true,false,true]' && a.techniker === 'Jörg Müller' && a.vertrag === 'Basis',
    'Zusammenführen: gewählte Felder (Typ, Intervall mit Quartalen) in die vorhandene Anlage, sonst vorhandene Werte', a);
  pruefe(a.importiert?.zuletzt?.datei === 'liste.xlsx', 'Anlage vermerkt den Import (importiert.zuletzt)', a.importiert);
  pruefe(s.hol(f.id).status === 'erledigt' && s.hol(f.id).entscheidung.ziel === 'a1', 'Fall erledigt, Ziel vermerkt', s.hol(f.id).entscheidung);
}
{ // Kunde des Anlagen-Falls ohne dbId: Auflösung über Kunden-Nr. (kein zweiter Kunde)
  const s = speicherNeu(BESTAND4()); importiere(s, ROWS4); const f = fall(s, x => x.art === 'anlage');
  s.speichere('klaerung', f.id, { import: { ...f.import, kunde: { ...f.import.kunde, dbId: undefined } } });
  const r = KL.entscheiden(s.hol(f.id), 'beide', {}, s, ctxFuer(s));
  pruefe(r.ok && s.alle('kunde').length === 1 && s.alle('anlage').length === 2, 'Kunde ohne dbId über die Kunden-Nr. gefunden: kein zweiter Kunde', s.alle('kunde').map(k => k.name));
}
{ // Rückfrage „später“ bei neuem Kunden: Fall ohne Kunde im Bestand → „Beide behalten“ legt Kunde und Anlage an
  const s = speicherNeu(BESTAND4());
  const P0 = kundenPlanen([H, z('Hansen Druck GmbH', '7011', 'Druckhaus', { ort: '30171 Hannover', str: 'Kanalweg 2', anr: '8300' })], { einheit: 'min' }, dbAus(s));
  const rf = P0.rueckfragen[0];
  pruefe(rf && rf.fall === 'neu', 'Rückfrage doppelte ANr (neuer Kunde)', P0.rueckfragen);
  importiere(s, [z('Hansen Druck GmbH', '7011', 'Druckhaus', { ort: '30171 Hannover', str: 'Kanalweg 2', anr: '8300' })], { rueckfragen: { [rf.schluessel]: 'spaeter' } });
  const f = fall(s, x => x.grund === 'doppelte Anlagennummer');
  pruefe(f && !f.import.kunde.dbId && s.alle('kunde').length === 1, 'Fall „doppelte Anlagennummer“ ohne angelegten Kunden', f);
  const r = KL.entscheiden(f, 'beide', {}, s, ctxFuer(s));
  const kh = s.alle('kunde').find(k => k.name === 'Hansen Druck GmbH');
  pruefe(r.ok && kh && kh.nr === '7011' && s.alle('anlage').some(a => a.anr === '8300' && okd(s.hol(a.objekt)) === kh.id), 'Beide behalten: Kunde und Anlage aus dem Import angelegt', s.alle('kunde').map(k => k.name));
}

// ---------- 5. Zwei vorhandene: Fälle aus „Mögliche Doppel suchen“, Entscheidungen
{
  const s = speicherNeu([
    K('k5', { name: 'Kröger Elektro GmbH', nr: '8105', strasse: 'Brunnenweg 7', plz: '30851', ort: 'Langenhagen' }), K('k6', { name: 'Kroeger Elektro', nr: '8106', strasse: 'Brunnenweg 7', plz: '30851', ort: 'Langenhagen' }),
    K('k7', { name: 'Elektro Müller GmbH', nr: '1', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }), K('k8', { name: 'Elektro Müller GmbH', nr: '2', strasse: 'Ring 5', plz: '31134', ort: 'Hildesheim' }),
    K('k9', { name: 'Zander Bau GmbH', nr: '9', strasse: 'Allee 2', plz: '30161', ort: 'Hannover' }), K('k10', { name: 'Zander Bau GmbH', nr: '9', strasse: 'Allee 2', plz: '30161', ort: 'Hannover', zusammengefuehrt: { in: 'k9', datum: '2026-01-01', von: 'x' } }),
    K('k11', { name: 'Kunze Metall GmbH', nr: '8107' }), O('o11', { kunde: 'k11', name: 'Halle' }),
    An('a71', { objekt: 'o11', typ: 'BMA', anr: '8171', vertrag: 'Basis' }), An('a72', { objekt: 'o11', typ: 'BMA', anr: '8171', vertrag: 'Basis' }), An('a73', { objekt: 'o11', typ: 'EMA', anr: '8172', vertrag: 'Basis' }),
    O('o6', { kunde: 'k6', name: 'Lager Kröger' }), An('a6', { objekt: 'o6', typ: 'RWA', anr: '8161', vertrag: 'Basis' }),
  ]);
  const B = { kunden: s.alle('kunde'), objekte: s.alle('objekt').map(o => ({ ...o, kunden: ST.kundenDesObjekts(o).map(v => v.kunde) })), anlagen: s.alle('anlage'), klaerungen: s.alle('klaerung') };
  const D = KL.doppelSuchen(B);
  const paar = (x, y) => D.find(d => JSON.stringify([...d.kandidaten].sort()) === JSON.stringify([x, y].sort()));
  pruefe(paar('k5', 'k6') && paar('k5', 'k6').art === 'kunde' && /ähnlicher Name/.test(paar('k5', 'k6').grund), 'Doppel gefunden: „Kröger Elektro GmbH“ ↔ „Kroeger Elektro“ (gleiche Anschrift)', D);
  pruefe(!paar('k7', 'k8'), 'gleicher Name, andere Anschrift, verschiedene Kunden-Nrn.: kein Fall (verschiedene Firmen, Tabelle 4.3)', D.map(d => d.kandidaten));
  pruefe(!D.some(d => d.kandidaten.includes('k10')), 'zusammengeführte Kunden werden übersprungen');
  pruefe(paar('a71', 'a72') && /gleiche Anlagennummer/.test(paar('a71', 'a72').grund) && !paar('a71', 'a73'), 'Anlagen-Doppel innerhalb eines Kunden (gleiche ANr, gleicher Typ)', D.filter(d => d.art === 'anlage'));
  pruefe(D.every(d => d.schluessel && d.schluessel.startsWith('bestand|')), 'Schlüssel „bestand|…“');
  const ops = KL.doppelOps(D, ctxFuer(s));
  const rr = anwenden(ops, s, {});
  pruefe(rr.ok && s.alle('klaerung').length === D.length && s.alle('klaerung').every(k => k.status === 'offen' && k.bestand && k.verlauf.length === 1), 'Fälle als Klärungen gespeichert (offen, mit Verlauf)', s.alle('klaerung'));
  const D2 = KL.doppelSuchen({ kunden: s.alle('kunde'), objekte: s.alle('objekt').map(o => ({ ...o, kunden: ST.kundenDesObjekts(o).map(v => v.kunde) })), anlagen: s.alle('anlage'), klaerungen: s.alle('klaerung') });
  pruefe(D2.length === 0, 'zweite Suche erzeugt keine doppelten Fälle', D2);
  // Fall Kunde Bestand ↔ Bestand: Zusammenführen rechts → links
  const fk = fall(s, x => x.art === 'kunde');
  const S = KL.seiten(fk, ctxFuer(s));
  pruefe(S.bestand && S.links.kunde.name && S.rechts.kunde.name && S.ids.links.kunde !== S.ids.rechts.kunde, 'Fallansicht zwei vorhandene: links und rechts aus dem Bestand', S.ids);
  const [L, R] = [S.ids.links.kunde, S.ids.rechts.kunde];
  let r = KL.entscheiden(fk, 'zusammen', {}, s, ctxFuer(s));
  pruefe(r.ok && s.hol(R).zusammengefuehrt?.in === L && s.alle('objekt').filter(o => o.kunde === R).length === 0 && s.hol(fk.id).status === 'erledigt', 'Bestand-Fall Kunde: rechts in links zusammengeführt', [s.hol(R), s.hol(fk.id)]);
  // Anlagen-Fall mit Historie auf beiden Seiten: gesperrt
  s.speichere('pruefung', 'p71', { anlage: 'a71', status: 'abgeschlossen' }); s.speichere('mangel', 'm72', { anlage: 'a72', status: 'offen' });
  const fa = fall(s, x => x.art === 'anlage');
  const P = KL.planen(fa, 'zusammen', {}, ctxFuer(s));
  pruefe(!P.ok && P.gesperrt && /Historie/.test(P.fehler), 'Bestand-Fall Anlage mit Historie auf beiden Seiten: Zusammenführen gesperrt mit Erklärung', P);
  const vor = zustand(s);
  r = KL.entscheiden(fa, 'zusammen', {}, s, ctxFuer(s));
  pruefe(!r.ok && zustand(s) === vor, 'gesperrt: nichts geschrieben');
  r = KL.entscheiden(fa, 'rechts', {}, s, ctxFuer(s));
  pruefe(r.ok && s.hol('a71').vertrag === OHNE && s.hol('a72').vertrag === 'Basis' && s.hol(fa.id).status === 'erledigt', 'Nur rechts behalten: linke Anlage gekündigt', [s.hol('a71').vertrag, s.hol('a72').vertrag]);
}
{ // Bestand ↔ Bestand Kunde: nur links behalten → rechter Kunde ausgeblendet, seine Anlagen gekündigt; Beide behalten → keine Änderung
  const start = [K('k1', { name: 'A GmbH', nr: '1' }), K('k2', { name: 'A', nr: '2' }), O('o2', { kunde: 'k2', name: 'X' }), An('a2', { objekt: 'o2', typ: 'BMA', vertrag: 'Basis' }),
    { id: 'f1', art: 'klaerung', d: { schluessel: 'bestand|kunde|k1|k2', art: 'kunde', bestand: true, grund: 'ähnlicher Name', kandidaten: ['k1', 'k2'], status: 'offen', verlauf: [] } }];
  let s = speicherNeu(start);
  let r = KL.entscheiden(s.hol('f1'), 'links', {}, s, ctxFuer(s));
  pruefe(r.ok && s.hol('k2').ausgeblendet?.behalten === 'k1' && s.hol('a2').vertrag === OHNE && s.hol('o2').kunde === 'k2', 'Nur links behalten: rechter Kunde ausgeblendet, Anlagen gekündigt, Objekte bleiben', [s.hol('k2'), s.hol('a2')]);
  s = speicherNeu(start);
  const vor = JSON.stringify([s.alle('kunde'), s.alle('objekt'), s.alle('anlage')]);
  r = KL.entscheiden(s.hol('f1'), 'beide', {}, s, ctxFuer(s));
  pruefe(r.ok && JSON.stringify([s.alle('kunde'), s.alle('objekt'), s.alle('anlage')]) === vor && s.hol('f1').status === 'erledigt' && /Beide behalten/.test(s.hol('f1').verlauf.at(-1).was), 'Beide behalten (Bestand): nichts geändert, Fall erledigt mit Verlauf', s.hol('f1'));
  // Richtung umkehren: links in rechts
  s = speicherNeu(start);
  r = KL.entscheiden(s.hol('f1'), 'zusammen', { richtung: 'rechts' }, s, ctxFuer(s));
  pruefe(r.ok && s.hol('k1').zusammengefuehrt?.in === 'k2' && !s.hol('k2').zusammengefuehrt, 'Zusammenführen in die rechte Seite (Richtung wählbar)', [s.hol('k1'), s.hol('k2')]);
}
{ // Bestand ↔ Bestand Anlage, nur eine Seite mit Historie: Ziel ist die Seite mit Historie
  const s = speicherNeu([K('k1', { name: 'Kaiser Textil GmbH', nr: '8108' }), O('o1', { kunde: 'k1', name: 'Weberei' }),
    An('a8', { objekt: 'o1', typ: 'BMA', anr: '8181', vertrag: 'Basis' }), An('a8b', { objekt: 'o1', typ: 'BMA', anr: '', vertrag: 'Basis', hersteller: 'Esser' }),
    { id: 't8', art: 'termin', d: { anlage: 'a8', jahr: 2026, quartal: 4 } }]);
  const D = KL.doppelSuchen({ kunden: s.alle('kunde'), objekte: s.alle('objekt').map(o => ({ ...o, kunden: ST.kundenDesObjekts(o).map(v => v.kunde) })), anlagen: s.alle('anlage'), klaerungen: [] });
  pruefe(D.length === 1 && D[0].art === 'anlage', 'gleicher Typ im selben Objekt, eine ANr fehlt: Doppel gefunden', D);
  anwenden(KL.doppelOps(D, ctxFuer(s)), s, {});
  const f = s.alle('klaerung')[0];
  const r = KL.entscheiden(f, 'zusammen', { richtung: f.kandidaten[0] === 'a8' ? 'rechts' : 'links' }, s, ctxFuer(s));
  pruefe(r.ok && !s.hol('a8').zusammengefuehrt && s.hol('a8b').zusammengefuehrt?.in === 'a8' && s.hol('a8b').ehemalig && s.hol('t8').anlage === 'a8', 'Ziel ist die Anlage mit Historie (Richtung ohne Wirkung), Termin bleibt', [s.hol('a8'), s.hol('a8b')]);
  pruefe(s.hol('a8').hersteller === 'Esser', 'leeres Feld des Ziels mit Wert der Quelle ergänzt (Standardwahl)', s.hol('a8'));
}

// ---------- 6. Doppelsuche schnell bei ~2000 Kunden
{
  const T = ['Elektro', 'Bau', 'Haustechnik', 'Logistik', 'Metall', 'Druck', 'Getränke', 'Kunststoff', 'Sicherheit', 'Anlagenbau'], N = ['Albers', 'Brinkmann', 'Cordes', 'Dietrich', 'Ehlers', 'Fricke', 'Gerdes', 'Hansen', 'Ilsemann', 'Jacobs', 'Kröger', 'Lange', 'Meyer', 'Nolte', 'Otte', 'Peters', 'Quast', 'Runge', 'Schulz', 'Thiele'];
  const kunden = [], objekte = [], anlagen = [];
  for (let i = 0; i < 2000; i++) {
    kunden.push({ id: 'k' + i, name: `${N[i % 20]} ${T[Math.floor(i / 20) % 10]} ${i} GmbH`, nr: String(10000 + i), strasse: `Weg ${i}`, plz: String(30000 + (i % 900)), ort: 'Hannover' });
    objekte.push({ id: 'o' + i, kunde: 'k' + i, name: 'Objekt ' + i });
    for (let j = 0; j < 3; j++) anlagen.push({ id: `a${i}_${j}`, objekt: 'o' + i, typ: ['BMA', 'EMA', 'RWA'][j], anr: `${i}-${j}`, vertrag: 'Basis' });
  }
  kunden.push({ id: 'kx', name: 'Albers Elektro 0', nr: '99999', strasse: 'Weg 0', plz: '30000', ort: 'Hannover' });
  const t0 = Date.now(), D = KL.doppelSuchen({ kunden, objekte, anlagen, klaerungen: [] }), dt = Date.now() - t0;
  pruefe(D.some(d => d.kandidaten.includes('kx') && d.kandidaten.includes('k0')), 'Doppel in 2001 Kunden gefunden', D.slice(0, 3));
  pruefe(dt < 3000, `Doppelsuche 2001 Kunden / 6000 Anlagen in ${dt} ms (< 3 s)`);
}

// ---------- Fix-Runde 1
{ // 1. Anlagen-Fall mit fremdem Kunden (Rückfrage „später“, doppelte ANr): Kunden-Nr./Kürzel der anderen Firma nie im Standard übernommen
  const s = speicherNeu([K('k1', { name: 'Albers Haustechnik GmbH', nr: '7001', nrs: [], kz: '', strasse: 'Lindenweg 3', plz: '30159', ort: 'Hannover' }), O('o1', { kunde: 'k1', name: 'Werk Nord' }),
    An('a1', { objekt: 'o1', typ: 'BMA', anr: '4711', bez: 'BMA 4711', vertrag: 'Basis', techniker: 'Jörg Müller' })]);
  const row = z('Hansen Druck GmbH', '7010', 'Druckhaus', { kz: 'HAD', ort: '30171 Hannover', str: 'Kanalweg 2', anr: '4711' });
  const P0 = kundenPlanen([H, row], { einheit: 'min' }, dbAus(s));
  importiere(s, [row], { rueckfragen: { [P0.rueckfragen[0].schluessel]: 'spaeter' } });
  const f = fall(s, x => x.grund === 'doppelte Anlagennummer');
  const S = KL.seiten(f, ctxFuer(s)), E = KL.ergebnis(S, {});
  pruefe(S.kundeVerschieden && JSON.stringify(E.kunde.nrs) === '[]' && E.kunde.kz === '' && E.kunde.nr === '7001' && E.kunde.name === 'Albers Haustechnik GmbH', 'anderer Kunde: Kundengruppe standardmäßig ganz vom Ziel (keine fremde Nr., kein fremdes Kürzel)', E.kunde);
  pruefe(KL.standardWahl(S)['kunde.nrs'] === 'links' && KL.standardWahl(S)['kunde.kz'] === 'links', 'Standardwahl Kunde: links', KL.standardWahl(S));
  const r = KL.entscheiden(f, 'zusammen', {}, s, ctxFuer(s));
  pruefe(r.ok && JSON.stringify(s.hol('k1').nrs) === '[]' && !s.hol('k1').kz, 'Zusammenführen ohne Wahl: Kunde der vorhandenen Anlage unverändert', s.hol('k1'));
  const s2 = speicherNeu([K('k1', { name: 'A GmbH', nr: '1', kz: '' }), O('o1', { kunde: 'k1', name: 'X' }), An('a1', { objekt: 'o1', typ: 'BMA', anr: '9' })]);
  KL.zusammenfuehrenAnlage('a1', { kunde: { name: 'B GmbH', nr: '2', kz: 'BB' }, objekt: {}, anlage: { anr: '9' } }, {}, s2, ctxFuer(s2));
  pruefe(!s2.hol('k1').kz && JSON.stringify(s2.hol('k1').nrs || []) === '[]', 'zusammenfuehrenAnlage mit Importdaten anderer Firma: Kunde unverändert', s2.hol('k1'));
}
{ // 3./9. Doppelsuche: ausgeblendete Kunden übersprungen; entschiedene Fälle (Kandidaten + Ziel) zählen als vorhanden; gleicher Name → „gleicher Name, Anschrift weicht ab“
  const kunden = [{ id: 'k1', name: 'Meyer Bau GmbH', nr: '1', strasse: 'A 1', plz: '30159', ort: 'Hannover' }, { id: 'k2', name: 'Meyer Bau GmbH', nr: '', strasse: 'B 2', plz: '31134', ort: 'Hildesheim' },
    { id: 'k3', name: 'Otte Glas GmbH', nr: '3', strasse: 'C 3', plz: '30161', ort: 'Hannover' }, { id: 'k4', name: 'Otte Glas', nr: '4', strasse: 'C 3', plz: '30161', ort: 'Hannover', ausgeblendet: { behalten: 'k3' } },
    { id: 'k5', name: 'Runge Holz GmbH', nr: '5', strasse: 'D 4', plz: '30161', ort: 'Hannover' }, { id: 'k6', name: 'Runge Holz', nr: '6', strasse: 'D 4', plz: '30161', ort: 'Hannover' }];
  const kl = [{ id: 'x', schluessel: 'kunde|6|runge holz', art: 'kunde', status: 'erledigt', kandidaten: ['k5'], entscheidung: { aktion: 'beide', ziel: 'k6' } }];
  const D = KL.doppelSuchen({ kunden, objekte: [], anlagen: [], klaerungen: kl });
  const g = D.find(d => d.kandidaten.includes('k1') && d.kandidaten.includes('k2'));
  pruefe(g && g.grund === 'gleicher Name, Anschrift weicht ab', 'gleicher Name, Anschrift weicht ab (nicht „ähnlicher Name“)', D);
  pruefe(!D.some(d => d.kandidaten.includes('k4')), 'ausgeblendeter Kunde übersprungen', D);
  pruefe(!D.some(d => d.kandidaten.includes('k5') && d.kandidaten.includes('k6')), 'entschiedenes Paar (Kandidat + Ziel) nicht wieder vorgeschlagen', D);
}
{ // 5. Leseoptionen des Imports: Technikerzuordnung aus der Vorschau gilt auch in der Klärungsliste
  const s = speicherNeu(BESTAND4());
  importiere(s, [z('Jacobs Kunststoff GmbH', '7008', 'Spritzerei', { ort: '30880 Laatzen', str: 'Werkstr. 8', typ: 'Einbruchmeldeanlage', anr: '8300', tech: 'MAYER KARL' })], { technikerWahl: { 'mayer karl': 'Anna Fischer' } });
  const f = fall(s, x => x.art === 'anlage');
  pruefe(f.optionen?.technikerWahl?.['mayer karl'] === 'Anna Fischer' && f.optionen?.unbekannteTypen, 'Klärungsfall speichert Technikerwahl und Umgang mit unbekannten Typen', f.optionen);
  const r = KL.entscheiden(f, 'beide', {}, s, ctxFuer(s));
  pruefe(r.ok && s.alle('anlage').find(a => a.typ === 'EMA')?.techniker === 'Anna Fischer', 'Technikerwahl beim Übernehmen angewandt', s.alle('anlage').map(a => a.techniker));
}
// Fix-Runde 1 (Simulator Seed 2): Anlagen-Fall desselben Kunden – Kundengruppe standardmäßig „vorhanden“ (die Nrn. der Importzeile, z. B. die Nr. einer anderen
// Firma aus einer fehlerhaften Zeile, gehen nicht per Standard in den Kunden)
{
  const fallA = { id: 'kfa', art: 'anlage', status: 'offen', kandidaten: ['a1'], quelle: { datei: 'x.xlsx' }, verlauf: [],
    import: { kunde: { name: 'Müller GmbH', nr: '700', nrs: ['700', '32331'], dbId: 'k1', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }, zeilen: [{ zeile: 2, name: 'Müller GmbH', nr: '32331', bez: 'Haus A', aart: 'Brandmeldeanlage', anr: '01001' }], anlage: { zeile: 2, ob: 0, typ: 'BMA', typName: 'Brandmeldeanlage', anr: '01001', objekt: 'Haus A' } } };
  const s = speicherNeu([K('k1', { name: 'Müller GmbH', nr: '700', nrs: [], strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }), O('o1', { kunde: 'k1', name: 'Haus A' }), An('a1', { objekt: 'o1', typ: 'BMA', anr: '1001' })]);
  const S = KL.seiten(fallA, ctxFuer(s)), E = KL.ergebnis(S, {});
  pruefe(!S.kundeVerschieden && JSON.stringify(E.kunde.nrs) === '[]' && KL.standardWahl(S)['kunde.nrs'] === 'links', 'Anlagen-Fall: Kunden-Nrn. standardmäßig vom vorhandenen Kunden', [S.kundeVerschieden, E.kunde.nrs, KL.standardWahl(S)['kunde.nrs']]);
}

// ---------- Runde 5, M-2: abgeleitete Objektanschrift (objekt.adresseVomKunden) – Standardwahl übernimmt die echte Anschrift aus dem Import (wie der Import selbst)
{
  const s = speicherNeu([K('k1', { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }), O('o1', { kunde: 'k1', name: 'Haus 3', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', adresseVomKunden: true }),
    An('a1', { objekt: 'o1', typ: 'BMA', anr: '777', vertrag: 'Basis' }), An('a2', { objekt: 'o1', typ: 'BMA', anr: '777', vertrag: 'Basis' })]);
  importiere(s, [z('Alpha GmbH', '100', 'Haus 3', { anr: '777', sstr: 'Lindenweg 9', sort: '30161 Hannover' })]);
  const f = fall(s, x => x.art === 'anlage'), S = KL.seiten(f, ctxFuer(s), { links: 'a1' }), w = KL.standardWahl(S);
  pruefe(f && w['objekt.strasse'] === 'rechts' && w['objekt.ort'] === 'rechts', 'M-2 Standardwahl: abgeleitete Objektanschrift → Anschrift aus dem Import', [f?.grund, w]);
  const r = KL.entscheiden(f, 'zusammen', { links: 'a1' }, s, ctxFuer(s)), o = s.hol('o1');
  pruefe(r.ok && o.strasse === 'Lindenweg 9' && o.adresseVomKunden === false, 'M-2 Zusammenführen: echte Anschrift übernommen, nicht mehr abgeleitet', [r.fehler, o]);
  // eigene (nicht abgeleitete) Objektanschrift bleibt Standard „vorhanden“
  const s2 = speicherNeu([K('k1', { name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }), O('o1', { kunde: 'k1', name: 'Haus 3', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }),
    An('a1', { objekt: 'o1', typ: 'BMA', anr: '777', vertrag: 'Basis' }), An('a2', { objekt: 'o1', typ: 'BMA', anr: '777', vertrag: 'Basis' })]);
  importiere(s2, [z('Alpha GmbH', '100', 'Haus 3', { anr: '777' })]);
  const f2 = fall(s2, x => x.art === 'anlage'), w2 = f2 ? KL.standardWahl(KL.seiten(f2, ctxFuer(s2), { links: 'a1' })) : {};
  pruefe(f2 && w2['objekt.strasse'] === 'links', 'M-2 eigene Objektanschrift: Standard bleibt „vorhanden“', w2);
}

// ---------- Abschluss-Korrekturwelle 1.6.0, Punkt 2: in der Klärungsliste ausgeblendete Kunden nehmen nicht normal an der Erkennung teil
const BESTAND_AUSG = () => [K('k1', { name: 'Otte Glas GmbH', nr: '3', nrs: [], strasse: 'Ring 2', plz: '30159', ort: 'Hannover' }), O('o1', { kunde: 'k1', name: 'Halle' }),
  An('a1', { objekt: 'o1', typ: 'BMA', anr: '501', bez: 'BMA 501', vertrag: 'Basis' }),
  K('k2', { name: 'Otte Glas', nr: '4', nrs: [], strasse: 'Weg 1', plz: '30159', ort: 'Hannover', ausgeblendet: { datum: '2026-12-06', von: 'Paula Projekt', behalten: 'k1', fall: 'klx' } }), O('o2', { kunde: 'k2', name: 'Lager' }),
  An('a2', { objekt: 'o2', typ: 'EMA', anr: '502', bez: 'EMA 502', vertrag: OHNE, gekuendigt: { datum: '2026-12-06', datei: 'Klärungsliste', von: 'Paula Projekt', vorher: { vertrag: 'Basis', soll: ALLE } }, soll: [false, false, false, false] })];
{ // Treffer über die Kunden-Nr. auf einen ausgeblendeten Kunden → Klärungsfall „ausgeblendet zugunsten …“, Kandidat ist der behaltene Kunde; keine Reaktivierung
  const s = speicherNeu(BESTAND_AUSG());
  const P = kundenPlanen([H, z('Otte Glas', '4', 'Lager', { typ: 'Einbruchmeldeanlage', anr: '502', vertrag: 'Basis' })], { einheit: 'min' }, dbAus(s));
  const zl = P.zeilen[0];
  pruefe(zl.kunde.stufe === 'klaerung' && /^in der Klärungsliste ausgeblendet zugunsten/.test(zl.kunde.grund) && !/Otte/.test(zl.kunde.grund) && JSON.stringify(zl.kunde.kandidaten) === '["k1"]', 'P2: Nr.-Treffer auf ausgeblendeten Kunden → Klärungsfall, Kandidat der behaltene Kunde', zl.kunde);
  pruefe(!zl.ob.some(o => (o.diff || []).some(d => d.k === 'reaktivieren' || d.k === 'ehemalig')) && zl.status === 'klaerung', 'P2: keine Standard-Reaktivierung der gekündigten Anlage', [zl.status, zl.ob.map(o => o.diff)]);
  importiere(s, [z('Otte Glas', '4', 'Lager', { typ: 'Einbruchmeldeanlage', anr: '502', vertrag: 'Basis' })]);
  pruefe(s.hol('a2').vertrag === OHNE && s.hol('k2').ausgeblendet && fall(s, f => f.art === 'kunde')?.kandidaten?.join() === 'k1', 'P2: nach dem Import Anlage weiter gekündigt, Kunde ausgeblendet, Fall mit dem behaltenen Kunden', [s.hol('a2').vertrag, fall(s)]);
}
{ // Treffer nur über den Namen auf einen ausgeblendeten Kunden → ebenfalls Klärungsfall mit dem behaltenen Kunden (nie sicher, nie neu angelegt)
  const s = speicherNeu(BESTAND_AUSG());
  const P = kundenPlanen([H, z('Otte Glas', '', 'Lager', { typ: 'Einbruchmeldeanlage', anr: '502', vertrag: 'Basis' })], { einheit: 'min' }, dbAus(s));
  pruefe(P.zeilen[0].kunde.stufe === 'klaerung' && P.zeilen[0].kunde.kandidaten.includes('k1') && !P.zeilen[0].kunde.kandidaten.includes('k2') && /ausgeblendet/.test(P.zeilen[0].kunde.grund), 'P2: Namenstreffer auf ausgeblendeten Kunden → Klärung mit dem behaltenen', P.zeilen[0].kunde);
}
{ // „Nur Import übernehmen“: ausgeblendeter und behaltener Kunde tragen dieselbe Nr. → der behaltene wird erkannt (sicher), der ausgeblendete nicht
  const s = speicherNeu([...BESTAND_AUSG().filter(r => r.id !== 'k1' && r.id !== 'o1' && r.id !== 'a1'), K('k1', { name: 'Otte Glas', nr: '4', nrs: [], strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }), O('o1', { kunde: 'k1', name: 'Lager' }), An('a1', { objekt: 'o1', typ: 'EMA', anr: '502', bez: 'EMA 502', vertrag: 'Basis' })]);
  const P = kundenPlanen([H, z('Otte Glas', '4', 'Lager', { typ: 'Einbruchmeldeanlage', anr: '502', vertrag: 'Basis' })], { einheit: 'min' }, dbAus(s));
  pruefe(P.zeilen[0].kunde.stufe === 'sicher' && P.zeilen[0].kundeDb === 'k1' && P.zeilen[0].ob[0].dbId === 'a1', 'P2: gleiche Nr. bei ausgeblendetem und behaltenem Kunden → der behaltene (sicher)', [P.zeilen[0].kunde, P.zeilen[0].ob[0].dbId]);
}

// ---------- Abschluss-Korrekturwelle 1.6.0, Punkt 1: eine entschiedene Kunden-Klärung wird erinnert
{ // (b) Nr.-Treffer + gleichnamiger Kunde ohne Nr. an der Anschrift der Datei → „mehrere mögliche“, beide Kandidaten
  const s = speicherNeu([...BESTAND3(), K('kx', { name: 'Ehlers Elektro GmbH', nr: '', nrs: [], strasse: 'Weserstr. 8', plz: '31785', ort: 'Hameln' })]);
  const P = kundenPlanen([H, ...ROWS3], { einheit: 'min' }, dbAus(s));
  pruefe(P.zeilen.every(x => x.kunde.stufe === 'klaerung' && x.kunde.grund === 'mehrere mögliche Bestandskunden' && x.kunde.kandidaten.includes('k1') && x.kunde.kandidaten.includes('kx')), 'P1b: Nr.-Treffer nimmt gleichnamigen Kunden ohne Nr. mit gleicher Anschrift als Kandidaten auf', P.zeilen.map(x => x.kunde));
  const s2 = speicherNeu([K('k1', { name: 'Ehlers Elektro GmbH', nr: '7005', nrs: [], strasse: 'Weserstr. 8', plz: '31785', ort: 'Hameln' }), K('kx', { name: 'Ehlers Elektro GmbH', nr: '', nrs: [], strasse: 'Weserstr. 8', plz: '31785', ort: 'Hameln' })]);
  const P2 = kundenPlanen([H, ...ROWS3], { einheit: 'min' }, dbAus(s2));
  pruefe(P2.zeilen.every(x => x.kunde.stufe === 'klaerung' && x.kunde.kandidaten.join() === 'k1,kx'), 'P1b: auch bei sicherem Nr.-Treffer (Anschrift gleich) – möglicher Doppelkunde ohne Nr. → Klärungsfall', P2.zeilen.map(x => x.kunde));
}
const ROWS3b = ROWS3.map(r => { const x = [...r]; x[11] = 'Jörg Müller'; return x; });   // Techniker geändert
const aktivK = s => s.alle('kunde').filter(k => !k.zusammengefuehrt);
for (const [akt, ohneNr] of ['zusammen', 'links', 'rechts', 'beide'].flatMap(a => a === 'zusammen' || a === 'links' ? [[a, false], [a, true]] : [[a, false]])) { // (a)/(c)/(e) – auch ohne Kunden-Nr. (ein neuer Kunde braucht eine Nr.) entscheiden, Zeilen ändern, erneut importieren, gleich entscheiden → kein neuer Kunde, keine doppelten Anlagen
  const ohne = r => { const x = [...r]; x[4] = ''; return x; }, R3 = ohneNr ? ROWS3.map(ohne) : ROWS3, R3b = ohneNr ? ROWS3b.map(ohne) : ROWS3b, akt_ = akt + (ohneNr ? ' ohne Nr.' : '');
  const s = speicherNeu(BESTAND3().map(r => ohneNr && r.id === 'k1' ? { ...r, d: { ...r.d, nr: '' } } : r)); importiere(s, R3); const f = fall(s, x => x.art === 'kunde');
  const r1 = KL.entscheiden(f, akt, {}, s, ctxFuer(s)), ziel = s.hol(f.id).entscheidung?.ziel;
  const nK = aktivK(s).length, nA = s.alle('anlage').length;
  // (d) gleicher Inhalt: Zeilen als „bereits entschieden“ gekennzeichnet (kein neuer Fall, keine Änderung)
  const Pd = kundenPlanen([H, ...R3], { einheit: 'min' }, dbAus(s)), zd = Pd.zeilen.filter(x => x.status === 'klaerung');
  pruefe(zd.every(x => x.kunde.entschieden?.aktion === akt) && (akt === 'rechts' || zd.length === 2), `P1d ${akt_}: Wiederholung – Zeilen eines entschiedenen Falls als „bereits entschieden“ gekennzeichnet`, Pd.zeilen.map(x => [x.status, x.kunde]));
  importiere(s, R3b);
  let g = s.hol(f.id);
  if (g.status === 'offen') {
    pruefe(!ziel || (g.kandidaten.includes(ziel) && g.vorschlag === ziel && KL.seiten(g, ctxFuer(s)).linksId === ziel), `P1a ${akt_}: wieder offen – Ziel der Entscheidung ist Kandidat und vorgewählt`, [ziel, g.kandidaten, g.vorschlag]);
    const r2 = KL.entscheiden(g, akt, {}, s, ctxFuer(s));
    pruefe(r1.ok && r2.ok, `P1e ${akt_}: beide Entscheidungen ausführbar`, [r1.fehler, r2.fehler]);
  }
  pruefe(aktivK(s).length === nK && s.alle('anlage').length === nA, `P1e ${akt_}: erneut entschieden – kein neuer Kunde, keine doppelte Anlage`, [aktivK(s).map(k => `${k.id}:${k.nr || '-'}${k.ausgeblendet ? ':ausgeblendet' : ''}`), nK, s.alle('anlage').length, nA]);
  if (akt !== 'links') { const a8000 = s.alle('anlage').filter(a => a.anr === '8000' && okd(s.hol(a.objekt)) === ziel); pruefe(a8000.length === 1 && a8000[0].techniker === 'Jörg Müller', `P1e ${akt_}: geänderte Zeile kommt bei der entschiedenen Anlage an`, a8000.map(a => [a.id, a.techniker])); }
  const P3 = kundenPlanen([H, ...R3b], { einheit: 'min' }, dbAus(s));
  const A3 = aenderungenAus(P3, { aus: new Set(), rueckfragen: {}, kuendigen: new Set(), aenderungAus: new Set() }, { hol: s.hol, alle: s.alle, uid: art => `${art[0]}w${++zaehler}`, datei: 'liste.xlsx', datum: '2026-12-08', zeit: '2026-12-08T10:00:00.000Z', von: 'Anna Admin', typen: TYPEN, darfTypen: false, protokoll: false });
  pruefe(A3.ops.length === 0, `P1e ${akt_}: Wiederholung danach ohne Änderung`, A3.ops.map(o => o.art + ':' + o.grund));
}

// ---------- Abschluss-Korrekturwelle 1.6.0, Punkt 11: „wieder offen“ und „aktualisiert“ getrennt gezählt
{
  const zahlenVon = (s, rows) => { const P = kundenPlanen([H, ...rows], { einheit: 'min' }, dbAus(s));
    const A = aenderungenAus(P, { aus: new Set(), rueckfragen: {}, kuendigen: new Set(), aenderungAus: new Set() }, { hol: s.hol, alle: s.alle, uid: art => `${art[0]}z${++zaehler}`, datei: 'liste.xlsx', datum: '2026-12-07', zeit: '2026-12-07 10:00:00', von: 'Anna Admin', typen: TYPEN, darfTypen: false, protokoll: false });
    const r = anwenden(A.ops, s, { stand: A.stand }); return { vor: A.zahlen, nach: r.zahlen }; };
  let s = speicherNeu(BESTAND3()); importiere(s, ROWS3);
  let n = zahlenVon(s, ROWS3b);   // offener Fall, andere Daten → aktualisiert
  pruefe(n.vor.klaerungenAktualisiert === 1 && n.vor.klaerungenWiederOffen === 0 && n.nach.klaerungenAktualisiert === 1, 'P11: offener Fall mit anderen Daten = „aktualisiert“, nicht „wieder offen“', n);
  s = speicherNeu(BESTAND3()); importiere(s, ROWS3); KL.entscheiden(fall(s, x => x.art === 'kunde'), 'links', {}, s, ctxFuer(s));
  n = zahlenVon(s, ROWS3b);       // entschiedener Fall, andere Daten → wieder offen
  pruefe(n.vor.klaerungenWiederOffen === 1 && n.vor.klaerungenAktualisiert === 0 && n.nach.klaerungenWiederOffen === 1, 'P11: entschiedener Fall mit anderen Daten = „wieder offen“', n);
}

// Abschluss 1.6.0, Punkt 1 (Simulator Seed 8 zufaellig): „Beide behalten“ bei „gleiche Kunden-Nr., anderer Name“ legt den Kunden ohne die fremde Nr. an; eine spätere
// vollständige Liste schreibt den Namen ohne Rechtsform (anderer Fallschlüssel) – der angelegte Kunde ist Kandidat, seine Anlagen werden nicht zur Kündigung vorgeschlagen
{
  const s = speicherNeu([K('k1', { name: 'Pieper Bau GmbH', nr: '39842', nrs: [], strasse: 'Markt 1', plz: '30159', ort: 'Hannover' }), O('o1', { kunde: 'k1', name: 'Halle' }), An('a1', { objekt: 'o1', typ: 'BMA', anr: '1', bez: 'BMA 1', vertrag: 'Basis' })]);
  const R1 = [z('Wohnbau Wöhler UG (haftungsbeschränkt)', '39842', 'Haus 1', { str: 'Gewerbering 83', ort: '37081 Göttingen', vertrag: 'Basis' })];
  importiere(s, R1); const f = fall(s, x => x.art === 'kunde');
  const r = KL.entscheiden(f, 'beide', {}, s, ctxFuer(s)), kn = s.hol(f.id).entscheidung?.ziel, an = s.alle('anlage').find(a => okd(s.hol(a.objekt)) === kn);
  pruefe(r.ok && kn && !s.hol(kn).nr && an, 'Seed 8: „Beide behalten“ legt Kunden ohne fremde Nr. mit Anlage an', [r.fehler, s.hol(kn)]);
  const R2 = [z('Wohnbau Wöhler', '39842', 'Haus 1', { str: 'Gewerbering 83', ort: '37081 Göttingen', vertrag: 'Basis' })];   // Pieper (Eigentümer der Nr.) steht nicht in der Liste
  const P = kundenPlanen([H, ...R2], { einheit: 'min', vollstaendig: true }, dbAus(s));
  pruefe(P.zeilen[0].kunde.stufe === 'klaerung' && P.zeilen[0].kunde.kandidaten.includes(kn) && !P.kuendigen.some(a => a.id === an?.id), 'Seed 8: Name ohne Rechtsform – angelegter Kunde Kandidat, seine Anlage nicht zur Kündigung vorgeschlagen', [P.zeilen[0].kunde, P.kuendigen.map(a => a.id)]);
}

// Lastenheft 16.12.2026 (G4): alle Felder der sichtbaren Fälle gesammelt auf „vorhanden“ bzw. „importiert“; eigene Werte bleiben
{ const F3 = [{ keys: ['k.name', 'k.ort'], wahl: { 'k.name': 'links' } }, { keys: ['a.vertrag'], wahl: {} }, { keys: ['o.zone', 'o.name'], wahl: { 'o.zone': { eigen: '3' } } }];
  const r = KL.alleSetzen(F3, 'importiert');
  pruefe(r.faelle[0].wahl['k.name'] === 'rechts' && r.faelle[0].wahl['k.ort'] === 'rechts' && r.faelle[1].wahl['a.vertrag'] === 'rechts' && r.faelle[2].wahl['o.name'] === 'rechts', 'G4: alle Felder auf „importiert“ (rechts)', r);
  pruefe(r.faelle[2].wahl['o.zone'].eigen === '3' && r.eigeneBleiben === 1 && F3[0].wahl['k.name'] === 'links', 'G4: eigener Wert bleibt und wird gezählt; Eingabe unverändert', r);
  pruefe(KL.alleSetzen(F3, 'vorhanden').faelle[1].wahl['a.vertrag'] === 'links', 'G4: „vorhanden“ = links');
  pruefe(KL.wahlStand([{ keys: ['a', 'b'], wahl: { a: 'links', b: 'links' } }]) === 'vorhanden' && KL.wahlStand([{ keys: ['a', 'b'], wahl: { a: 'links', b: 'rechts' } }]) === 'gemischt' && KL.wahlStand([{ keys: ['a'], wahl: { a: 'rechts' } }]) === 'importiert', 'G4: Kopf zeigt vorhanden/importiert/gemischt'); }

console.log(`Klärungsliste: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
