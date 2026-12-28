// „Mein Bereich“ (Spec C): meine Daten, Dringend, Vorgänge, Filter. Aufruf: node tests/meinliste_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const M = await import(pathToFileURL(BASIS + '/web/js/meinliste.js').href);
const P = await import(pathToFileURL(BASIS + '/web/js/personen.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const namen = new Set([P.schluessel('Hans Müller')]);
const istMein = n => P.istMein(n, namen);
const heute = '2026-12-14';
const daten = {
  anlage: [{ id: 'a1', techniker: 'MÜLLER HANS', bez: 'BMZ Halle', kunde: 'k1' }, { id: 'a2', techniker: 'Eva Alt', bez: 'BMZ Fremd', kunde: 'k2' }, { id: 'a3', techniker: 'hans müller ', bez: 'BMZ Spät', kunde: 'k1' }, { id: 'a4', techniker: 'Hans Müller', bez: 'BMZ Bald', kunde: 'k3' }],
  termin: [
    { id: 't0', techniker: 'Hans Müller', datum: '2026-12-13' }, { id: 't1', techniker: 'Hans Müller', datum: '2026-12-20', zeit: '09:00' },
    { id: 't2', techniker: 'Eva Alt', datum: '2026-12-15' }, { id: 't3', techniker: 'hans müller', datum: '2026-12-14', zeit: '10:00' }, { id: 't4', techniker: 'Hans Müller', datum: '2026-12-16', erledigt: true },
    ...Array.from({ length: 12 }, (_, i) => ({ id: 'tx' + i, techniker: 'Hans Müller', datum: '2027-01-' + String(i + 1).padStart(2, '0') })),
  ],
  auftrag: [
    { id: 'u1', nummer: 'A-1', titel: 'Eigener', techniker: 'Hans Müller', kunde: 'k1', prioritaet: 'Hoch' },
    { id: 'u2', nummer: 'A-2', titel: 'Fremd', techniker: 'Eva Alt', kunde: 'k2', prioritaet: 'Hoch', frist: '2026-12-10' },
    { id: 'u3', nummer: 'A-3', titel: 'Über Phase', techniker: 'Eva Alt', kunde: 'k1', frist: '2026-12-21', pausiert: true },
    { id: 'u4', nummer: 'A-4', titel: 'Fertig', techniker: 'Hans Müller', status: 'Abgeschlossen', prioritaet: 'Hoch' },
    { id: 'u5', nummer: 'A-5', titel: 'Spät', techniker: 'Hans Müller', frist: '2026-12-22', prioritaet: 'Mittel' },
    { id: 'u6', nummer: 'A-6', titel: 'Überfällig', techniker: 'Hans Müller', frist: '2026-12-01' },
    { id: 'u7', nummer: 'A-7', titel: 'Gleiche Frist Mittel', techniker: 'Hans Müller', frist: '2026-12-18', prioritaet: 'Mittel' },
    { id: 'u8', nummer: 'A-8', titel: 'Gleiche Frist Hoch', techniker: 'Hans Müller', frist: '2026-12-18', prioritaet: 'Hoch' },
  ],
  pruefung: [
    { id: 'p1', anlage: 'a1', status: 'laufend', techniker: ['Eva Alt', 'MÜLLER HANS'], auftrag: 'u3' },
    { id: 'p2', anlage: 'a2', status: 'laufend', techniker: ['Eva Alt'] },
    { id: 'p3', anlage: 'a1', status: 'abgeschlossen', techniker: ['Hans Müller'] },
    { id: 'p4', anlage: 'weg', status: 'laufend', techniker: ['Hans Müller'] },
    { id: 'p5', status: 'laufend', techniker: ['Hans Müller'] },
  ],
  einsatz: [{ id: 'e1', anlage: 'a4', status: 'offen', techniker: 'Hans Müller' }, { id: 'e2', anlage: 'a4', status: 'abgeschlossen', techniker: 'Hans Müller' }, { id: 'e3', anlage: 'a2', status: 'offen', techniker: 'Eva Alt' }],
  aufgabe: [
    { id: 'g1', auftrag: 'u1', vorgang: '', titel: 'Morgen', frist: '2026-12-15' },
    { id: 'g2', auftrag: 'u1', vorgang: '', titel: 'In 10 Tagen', frist: '2026-12-24' },
    { id: 'g3', auftrag: 'u3', vorgang: 'p1', titel: 'Über Phase, gestern', frist: '2026-12-13' },
    { id: 'g4', auftrag: 'u2', titel: 'Fremder Auftrag', frist: '2026-12-15' },
    { id: 'g5', auftrag: 'u1', titel: 'Erledigt', frist: '2026-12-15', erledigt: true },
    { id: 'g6', auftrag: 'u1', titel: 'Ohne Frist' },
  ],
};
const kunden = { k1: { id: 'k1', name: 'Bäckerei Schmidt' }, k2: { id: 'k2', name: 'Fremd GmbH' }, k3: { id: 'k3', name: 'Rathaus' } };
const faelligT = { a1: { datum: '2026-12-05', ueberfaellig: true }, a2: { datum: '2026-12-01', ueberfaellig: true }, a3: { datum: '2027-01-20', ueberfaellig: false }, a4: { datum: '2027-01-10', ueberfaellig: false } };
const eing = { daten, istMein, heute, faellig: a => faelligT[a.id] || null, kundeVon: a => kunden[a.kunde] || null, kundeName: id => (kunden[id] || {}).name, anlageTitel: a => a.bez, phaseName: v => 'Prüfung' };
const r = M.meineDaten(eing);
const ids = L => L.map(x => x.id);
// Termine
{ const T = (id, datum, x = {}) => ({ id, techniker: 'Hans Müller', datum, anlage: 'a1', ...x });
  const o = M.meineDaten({ ...eing, daten: { ...daten, termin: [T('v1', '2026-12-01'), T('v2', '2026-12-10', { erledigt: true }), T('v3', '2026-12-12', { techniker: 'Eva Alt' }), T('v4', '2026-12-13', { anlage: '' }), T('v5', '2026-12-11', { auftrag: 'u4' }), T('v6', '2026-12-11', { vorgang: 'p3' }),
    T('v7', '2026-12-14'), ...[2, 3, 4, 5, 6].map(i => T('w' + i, '2026-12-0' + i))] } });
  t(ids(o.termineOffen).join() === 'w2,w3,w4,w5,w6' && ids(o.termine).join() === 'v7', 'vergangene, nicht erledigte Termine: die 5 neuesten; ohne erledigte, fremde, eigene ohne Anlage und solche beendeter Aufträge und Vorgänge', [ids(o.termineOffen), ids(o.termine)]); }
{ const o = M.meineDaten({ ...eing, daten: { ...daten, termin: [{ id: 'u', techniker: 'Hans Müller', titel: 'Urlaub', datum: '2026-12-10', bisDatum: '2026-12-14' }, { id: 'alt', techniker: 'Hans Müller', titel: 'Urlaub', datum: '2026-12-01', bisDatum: '2026-12-13' }] } });
  t(ids(o.termine).join() === 'u' && !o.termineOffen.length, 'mehrtägiger eigener Termin steht bis zu seinem letzten Tag da', ids(o.termine)); }
t(JSON.stringify(ids(r.termine).slice(0, 3)) === JSON.stringify(['t3', 't1', 'tx0']) && r.termine.length === 10, 'Termine: ab heute, aufsteigend, höchstens 10, ohne fremde/erledigte/vergangene', ids(r.termine));
// Auftraege
t(ids(r.auftraege).includes('u1') && ids(r.auftraege).includes('u3') && !ids(r.auftraege).includes('u2') && !ids(r.auftraege).includes('u4'), 'Aufträge: eigene und über Phase, ohne fremde und abgeschlossene', ids(r.auftraege));
t(r.auftraege.find(a => a.id === 'u1').prio === 'Hoch' && r.auftraege.find(a => a.id === 'u5').frist === '2026-12-22' && r.auftraege.find(a => a.id === 'u1').kunde === 'Bäckerei Schmidt', 'Aufträge: Felder');
t(r.auftraege.find(a => a.id === 'u5').prio === 'Mittel' && r.auftraege.find(a => a.id === 'u5').nummer === 'A-5', 'Aufträge: Priorität, Nummer', r.auftraege);
// Dringend
const D = r.dringend, dk = D.map(x => x.art + ':' + x.id);
t(dk.includes('aufgabe:g1') && !dk.includes('aufgabe:g2') && !dk.includes('aufgabe:g4') && !dk.includes('aufgabe:g5') && !dk.includes('aufgabe:g6'), 'Aufgaben: morgen ja; 10 Tage, fremd, erledigt, ohne Frist nein', dk);
const g1 = D.find(x => x.id === 'g1');
t(g1.bezug.auftrag === 'u1' && g1.bezug.nummer === 'A-1' && g1.bezug.kunde === 'Bäckerei Schmidt' && g1.frist === '2026-12-15' && g1.ueberfaellig === false, 'Aufgabe morgen mit Auftragsnummer', g1);
const g3 = D.find(x => x.id === 'g3');
t(g3 && g3.bezug.auftrag === 'u3' && g3.bezug.nummer === 'A-3' && g3.bezug.phase === 'p1' && g3.bezug.phaseName === 'Prüfung' && g3.ueberfaellig === true, 'Aufgabe in Auftrag über Phase: Nummer, Phase, überfällig', g3);
t(dk.includes('auftrag:u1') && dk.includes('auftrag:u3') && dk.includes('auftrag:u6') && !dk.includes('auftrag:u5') && !dk.includes('auftrag:u2') && !dk.includes('auftrag:u4'), 'Aufträge dringend: Hoch oder Frist ≤ +7; Frist +8 nein; fremd/fertig nein', dk);
t(dk.includes('wartung:a1') && !dk.includes('wartung:a2') && !dk.includes('wartung:a3') && !dk.includes('wartung:a4'), 'Wartungen dringend: nur überfällige eigener Anlagen', dk);
const w1 = D.find(x => x.id === 'a1');
t(w1.frist === '2026-12-05' && w1.ueberfaellig === true && w1.bezug.kunde === 'Bäckerei Schmidt', 'Wartung-Eintrag', w1);
// Sortierung: überfällig zuerst (nach Frist), dann Frist, dann Hoch vor Mittel
const ord = D.map(x => x.id);
t(D.slice(0, 3).every(x => x.ueberfaellig) && D.slice(3).every(x => !x.ueberfaellig), 'Sortierung: überfällige zuerst', ord);
t(ord.slice(0, 3).join() === 'u6,a1,g3', 'Sortierung: überfällig nach Frist aufsteigend', ord);
t(ord.indexOf('g1') < ord.indexOf('u8') && ord.indexOf('u8') < ord.indexOf('u7') && ord.indexOf('u7') < ord.indexOf('u3') && ord.indexOf('u3') < ord.indexOf('u1'), 'Sortierung: Frist, bei gleicher Frist Hoch vor Mittel, ohne Frist zuletzt', ord);
// Vorgänge
const V = r.vorgaenge, vk = V.map(x => x.art + ':' + x.id);
t(vk.includes('pruefung:p1') && vk.includes('pruefung:p4') && vk.includes('pruefung:p5') && vk.includes('einsatz:e1') && vk.includes('auftrag:u1') && vk.includes('auftrag:u3'), 'Vorgänge: eigene laufende/offene', vk);
t(!vk.includes('pruefung:p2') && !vk.includes('pruefung:p3') && !vk.includes('einsatz:e2') && !vk.includes('einsatz:e3') && !vk.includes('auftrag:u2') && !vk.includes('auftrag:u4'), 'Vorgänge: fremd/abgeschlossen fehlen', vk);
t(V.find(x => x.id === 'p1').stand === 'pausiert' && V.find(x => x.id === 'e1').stand === 'laufend', 'Stand aus pausiert', V);
t(V.find(x => x.id === 'p4').titel === 'Prüfung ohne Anlage' && V.find(x => x.id === 'p5').titel === 'Prüfung ohne Anlage', 'Verwaiste Prüfung bleibt sichtbar', V);
t(V.find(x => x.id === 'p1').suchtext.includes('bäckerei schmidt') && V.find(x => x.id === 'p1').suchtext.includes('bmz halle') && V.find(x => x.id === 'u1').suchtext.includes('a-1'), 'Suchtext: Kunde, Anlage, Nummer', V.map(x => x.suchtext));
// Wartungen
t(JSON.stringify(ids(r.wartungen)) === JSON.stringify(['a1', 'a4']) && r.wartungen[0].ueberfaellig === true, 'Wartungen: überfällig oder in 30 Tagen, aufsteigend (a3 in 37 Tagen nein)', r.wartungen);
// Kunden
t(JSON.stringify(r.kunden.map(k => k.name)) === JSON.stringify(['Bäckerei Schmidt', 'Rathaus']), 'Kunden meiner Anlagen, einmal, nach Namen', r.kunden);
// Fremde Namen gesamt
t(!JSON.stringify(r).includes('Fremd'), 'Fremde Datensätze fehlen überall', r);
// filtern
const F = M.filtern;
t(JSON.stringify(ids(F(V, { stand: 'pausiert' })).sort()) === '["p1","u3"]', 'filtern: pausiert', ids(F(V, { stand: 'pausiert' })));
t(ids(F(V, { suche: 'schmidt' })).includes('p1') && ids(F(V, { suche: 'schmidt' })).includes('u1') && !ids(F(V, { suche: 'schmidt' })).includes('e1'), 'filtern: Suche im Kundennamen', ids(F(V, { suche: 'schmidt' })));
t(F(V, { suche: 'SCHMIDT halle' }).every(x => x.id === 'p1') && F(V, { suche: 'SCHMIDT halle' }).length === 1, 'filtern: Suche ohne Groß/Klein, alle Wörter');
t(F(V, { art: 'einsatz' }).length === 1 && F(V, {}).length === V.length && F(V, { stand: 'alle', art: '' }).length === V.length && F(V).length === V.length, 'filtern: Art, ohne Filter');
t(F(V, { stand: 'laufend' }).every(x => x.stand === 'laufend') && F(V, { stand: 'laufend' }).length === V.filter(x => x.stand === 'laufend').length && F(V, { stand: 'laufend' }).length < V.length - 2, 'filtern: laufend (ohne pausierte und offene)');
// Abschluss-Review C: Auftrag ohne Vor-Ort-Eintrag und nicht pausiert = „offen“ (noch nie gestartet); mit Eintrag „laufend“
t(V.find(x => x.id === 'u1').stand === 'offen', 'Auftrag ohne vo_ und nicht pausiert: offen', V.find(x => x.id === 'u1'));
t(F(V, { stand: 'offen' }).length > 0 && F(V, { stand: 'offen' }).every(x => x.stand === 'offen' && x.art === 'auftrag') && ids(F(V, { stand: 'offen' })).includes('u1') && !ids(F(V, { stand: 'laufend' })).includes('u1'), 'filtern: offen', ids(F(V, { stand: 'offen' })));
const d5 = { ...daten, auftrag: [{ id: 'uv', nummer: 'A-V', techniker: 'Hans Müller', vo_1: { datum: '2026-12-13', von: '08:00', bis: '12:00', techniker: 'Hans Müller' }, pausiert: false }, { id: 'uo', nummer: 'A-O', techniker: 'Hans Müller', pausiert: false }, { id: 'uq', nummer: 'A-Q', techniker: 'Hans Müller', pausiert: true }],
  pruefung: [{ id: 'pq', anlage: 'a1', status: 'laufend', techniker: ['Hans Müller'], auftrag: 'uo' }], einsatz: [] };
const V5 = M.meineDaten({ ...eing, daten: d5 }).vorgaenge, st5 = id => V5.find(x => x.id === id)?.stand;
t(st5('uv') === 'laufend' && st5('uo') === 'offen' && st5('uq') === 'pausiert' && st5('pq') === 'laufend', 'Stand Auftrag: mit Eintrag laufend, ohne offen, pausiert; laufende Phase bleibt laufend', V5.map(x => [x.id, x.stand]));
// auftragFertig als Parameter, interne Aufträge, Phase macht fremden Auftrag zu meinem
const d2 = { ...daten, auftrag: [...daten.auftrag, { id: 'u9', nummer: 'A-9', titel: 'Erledigt', techniker: 'Hans Müller', status: 'Erledigt', prioritaet: 'Hoch' }, { id: 'u10', nummer: 'A-10', titel: 'Intern', techniker: 'Hans Müller', intern: true, prioritaet: 'Hoch' }, { id: 'u11', nummer: 'A-11', titel: 'Fremd mit meiner Phase', techniker: 'Eva Alt' }],
  einsatz: [...daten.einsatz, { id: 'e9', anlage: 'a4', status: 'offen', techniker: 'Hans Müller', auftrag: 'u10' }], pruefung: [...daten.pruefung, { id: 'p9', anlage: 'a1', status: 'abgeschlossen', techniker: ['Hans Müller'], auftrag: 'u11' }] };
const r2 = M.meineDaten({ ...eing, daten: d2, auftragFertig: a => a.status === 'Erledigt' || a.status === 'Abgeschlossen' });
const alle2 = JSON.stringify([r2.auftraege, r2.dringend, r2.vorgaenge.filter(v => v.art === 'auftrag')]);
t(!alle2.includes('"u9"') && !alle2.includes('"u4"'), 'auftragFertig-Parameter: Erledigt erscheint nirgends', alle2);
t(M.meineDaten({ ...eing, daten: d2 }).auftraege.some(a => a.id === 'u9'), 'Standard ohne Parameter: „Erledigt“ bleibt offen (erscheint)');
t(JSON.stringify(M.meineDaten(eing).auftraege.map(a => a.id)) === JSON.stringify(M.meineDaten({ ...eing, daten: d2 }).auftraege.map(a => a.id).filter(i => i !== 'u9' && i !== 'u11')), 'Standard ohne Parameter: übrige Aufträge unverändert (ohne u9, u11)');
t(!r2.auftraege.some(a => a.id === 'u10') && !r2.dringend.some(x => x.id === 'u10') && !r2.vorgaenge.some(v => v.art === 'auftrag' && v.id === 'u10'), 'Intern: nicht in Aufträge, Dringend, Auftrags-Vorgängen');
t(r2.vorgaenge.some(v => v.art === 'einsatz' && v.id === 'e9'), 'Intern: Einsatz bleibt Vorgang');
t(r2.auftraege.some(a => a.id === 'u11') && r2.vorgaenge.some(v => v.art === 'auftrag' && v.id === 'u11'), 'Abgeschlossene eigene Phase macht fremden offenen Auftrag zu meinem (gewollt)');
// Fix-Runde 1 (Review C6): Stand einer Phase = Stand ihres Auftrags; eigenes Feld am Vorgang zählt dann nicht
const d3 = { ...daten, auftrag: [{ id: 'up', nummer: 'A-P', titel: 'Pausiert', techniker: 'Hans Müller', pausiert: true }, { id: 'ul', nummer: 'A-L', titel: 'Läuft', techniker: 'Hans Müller', pausiert: false }],
  pruefung: [{ id: 'pp', anlage: 'a1', status: 'laufend', techniker: ['Hans Müller'], auftrag: 'up', pausiert: false }, { id: 'pl', anlage: 'a1', status: 'laufend', techniker: ['Hans Müller'], auftrag: 'ul', pausiert: true }, { id: 'po', anlage: 'a1', status: 'laufend', techniker: ['Hans Müller'], pausiert: true }],
  einsatz: [{ id: 'ep', anlage: 'a4', status: 'offen', techniker: 'Hans Müller', auftrag: 'up' }] };
const V3 = M.meineDaten({ ...eing, daten: d3 }).vorgaenge, st = id => V3.find(x => x.id === id)?.stand;
t(st('pp') === 'pausiert' && st('ep') === 'pausiert' && st('pl') === 'laufend' && st('po') === 'pausiert', 'Phase eines pausierten Auftrags: pausiert; ohne Auftrag: eigenes Feld', V3.map(x => [x.id, x.stand]));
// Fix-Runde 1: Suchtext über suchtextAnlage (z. B. langer Titel mit Objekt), Anzeige bleibt kurz
const V4 = M.meineDaten({ ...eing, daten: { ...daten, auftrag: daten.auftrag.map(x => x.id === 'u1' ? { ...x, anlagen: ['a1'] } : x) }, suchtextAnlage: a => 'Objekt ' + a.bez + ' Hauptstraße' }).vorgaenge;
t(ids(F(V4, { suche: 'hauptstraße' })).includes('p1') && ids(F(V4, { suche: 'hauptstraße' })).includes('e1') && ids(F(V4, { suche: 'hauptstraße' })).includes('u1') && V4.find(x => x.id === 'p1').titel === 'BMZ Halle', 'suchtextAnlage: Objekt findbar (auch Auftrag über seine Anlage), Titel kurz', V4.map(x => [x.id, x.titel, x.suchtext]));
// leere Eingabe
const leer = M.meineDaten({ daten: {}, istMein, heute, faellig: () => null, kundeVon: () => null });
t(leer.termine.length === 0 && leer.dringend.length === 0 && leer.vorgaenge.length === 0 && leer.kunden.length === 0 && leer.wartungen.length === 0 && leer.auftraege.length === 0, 'Leere Daten: kein Absturz', leer);
t(M.istDringend({ prioritaet: 'Hoch' }, '2026-12-15') && M.istDringend({ frist: '2026-12-22' }, '2026-12-15') && M.istDringend({ frist: '2026-12-01' }, '2026-12-15') && !M.istDringend({ frist: '2026-12-23' }, '2026-12-15') && !M.istDringend({ prioritaet: 'Mittel' }, '2026-12-15') && !M.istDringend(null, '2026-12-15'), 'istDringend: Hoch, Frist <= 7 Tage, überfällig; sonst nicht');
{ const dw = { ...daten, auftrag: [{ id: 'uw', nummer: 'A-W', titel: 'Gelöscht', techniker: 'Hans Müller', vo_a: { datum: '2026-12-10', von: '08:00', bis: '09:00', techniker: 'Hans Müller', weg: true } }, { id: 'ul', nummer: 'A-L', titel: 'Läuft', techniker: 'Hans Müller', vo_a: { datum: '2026-12-10', von: '08:00', bis: '', techniker: 'Hans Müller' } }], pruefung: [], einsatz: [] };
  const sw = id => M.meineDaten({ ...eing, daten: dw }).vorgaenge.find(x => x.id === id)?.stand;
  t(sw('uw') === 'offen' && sw('ul') === 'laufend', 'Stand Auftrag: nur gelöschte Einträge (weg) → offen', [sw('uw'), sw('ul')]); }
// Auftragskette Stufe 1: fertig gemeldete Aufträge stehen nicht mehr unter „Meine Vorgänge“, dafür in „gemeldet“ (für das Büro: alle, nicht nur eigene); zurückgegeben → wieder Vorgang
{ const G = { id: 'ug', nummer: 'A-G', titel: 'Gemeldet', techniker: 'Hans Müller', kunde: 'k1', vo_1: { datum: '2026-12-10', von: '08:00', bis: '10:00', techniker: 'Hans Müller' }, gemeldet: { zeit: '2026-12-18T15:00', von: 'Hans Müller', hinweis: 'Schild fehlt noch' } };
  const F2 = { id: 'uf', nummer: 'A-F', titel: 'Fremd gemeldet', techniker: 'Jemand Anders', gemeldet: { zeit: '2026-12-17T09:00', von: 'Jemand Anders' } };
  const dg = { ...daten, auftrag: [...daten.auftrag, G, F2, { ...G, id: 'uz', nummer: 'A-Z', zurueck: { zeit: '2026-12-19T08:00', von: 'Büro', hinweis: 'bitte Schild' } }] };
  const rg = M.meineDaten({ ...eing, daten: dg });
  t(!rg.vorgaenge.some(v => v.id === 'ug') && rg.vorgaenge.some(v => v.id === 'uz'), 'gemeldeter Auftrag ist kein Vorgang mehr; zurückgegebener wieder', rg.vorgaenge.map(v => v.id));
  t(rg.gemeldet.map(x => x.id).join() === 'uf,ug' && rg.gemeldet[1].hinweis === 'Schild fehlt noch' && rg.gemeldet[1].von === 'Hans Müller' && rg.gemeldet[1].nummer === 'A-G', 'gemeldet: alle gemeldeten Aufträge, älteste Meldung zuerst, mit Hinweis', rg.gemeldet);
  t(Array.isArray(r.gemeldet) && r.gemeldet.length === 0 && Array.isArray(leer.gemeldet), 'ohne Meldungen: leere Liste'); }
// Fehler 21.12.2026: Vorgänge eines abgeschlossenen Auftrags stehen nicht mehr unter „Meine Vorgänge“ (auch nicht als pausiert)
{ const df = { ...daten, auftrag: [{ id: 'uf', nummer: 'A-F', techniker: 'Hans Müller', status: 'Abgeschlossen', pausiert: true }, { id: 'ua', nummer: 'A-A', techniker: 'Hans Müller', archiv: true }],
    pruefung: [{ id: 'pf', anlage: 'a1', status: 'laufend', techniker: ['Hans Müller'], auftrag: 'uf' }], einsatz: [{ id: 'ef', anlage: 'a4', status: 'offen', techniker: 'Hans Müller', auftrag: 'ua' }] };
  const rf = M.meineDaten({ ...eing, daten: df });
  t(!rf.vorgaenge.some(v => ['pf', 'ef', 'uf', 'ua'].includes(v.id)), 'Phasen abgeschlossener/archivierter Aufträge: kein Vorgang', rf.vorgaenge.map(v => [v.id, v.stand]));
  const rx = M.meineDaten({ ...eing, daten: df, auftragFertig: a => a.id === 'uf' });
  t(!rx.vorgaenge.some(v => v.id === 'pf') && rx.vorgaenge.some(v => v.id === 'ef'), 'auftragFertig der Oberfläche entscheidet auch für Phasen', rx.vorgaenge.map(v => v.id)); }
console.log(`meinliste_test: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
