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
t(D.flatMap(d => (d.aufgaben || []).map(g => g.id)).sort().join() === 'g1,g3' && !dk.some(k => k.startsWith('aufgabe')) && new Set(dk).size === dk.length, 'Aufgaben stehen beim Auftrag: morgen ja; 10 Tage, fremd, erledigt, ohne Frist nein; je Auftrag eine Zeile', dk);
const g1 = D.find(x => x.id === 'u1');
t(g1.bezug.nummer === 'A-1' && g1.bezug.kunde === 'Bäckerei Schmidt' && g1.aufgaben[0].frist === '2026-12-15' && g1.aufgaben[0].ueberfaellig === false, 'Aufgabe morgen beim Auftrag', g1);
const g3 = D.find(x => x.id === 'u3').aufgaben[0];
t(g3.id === 'g3' && g3.phase === 'p1' && g3.phaseName === 'Prüfung' && g3.ueberfaellig === true, 'Aufgabe in Auftrag über Phase: Phase, überfällig', g3);
{ const o = M.meineDaten({ ...eing, daten: { ...daten, aufgabe: [{ id: 'gx', auftrag: 'u5', titel: 'Nur die Aufgabe eilt', frist: '2026-12-15' }] } }).dringend.filter(d => d.id === 'u5');
  t(o.length === 1 && o[0].aufgaben.length === 1 && o[0].prio === 'Mittel' && !o[0].ueberfaellig, 'Auftrag ohne eigene Dringlichkeit steht wegen seiner Aufgabe da', o); }
t(dk.includes('auftrag:u1') && dk.includes('auftrag:u3') && dk.includes('auftrag:u6') && !dk.includes('auftrag:u5') && !dk.includes('auftrag:u2') && !dk.includes('auftrag:u4'), 'Aufträge dringend: Hoch oder Frist ≤ +7; Frist +8 nein; fremd/fertig nein', dk);
t(dk.includes('wartung:a1') && !dk.includes('wartung:a2') && !dk.includes('wartung:a3') && !dk.includes('wartung:a4'), 'Wartungen dringend: nur überfällige eigener Anlagen', dk);
const w1 = D.find(x => x.id === 'a1');
t(w1.frist === '2026-12-05' && w1.ueberfaellig === true && w1.bezug.kunde === 'Bäckerei Schmidt', 'Wartung-Eintrag', w1);
// Sortierung: überfällig zuerst, nach der frühesten Frist (Auftrag oder Aufgabe), dann Hoch vor Mittel
const ord = D.map(x => x.id);
t(ord.join() === 'u6,a1,u3,u1,u8,u7', 'Sortierung: überfällig (auch durch eine Aufgabe) zuerst, dann früheste Frist, bei gleicher Frist Hoch vor Mittel', ord);
// Meine Aufträge (29.12.2026): je Auftrag ein Eintrag, nie einer je Vorgang
const V = r.auftraege, v = id => V.find(x => x.id === id);
t(!('vorgaenge' in r) && ids(V).slice().sort().join() === 'e1,p4,p5,u1,u3,u5,u6,u7,u8', 'je Auftrag ein Eintrag; Vorgang p1 steckt in u3; Vorgänge ohne Auftrag für sich; fremde und abgeschlossene fehlen', ids(V));
t(v('u3').vorgaenge.join() === 'p1' && v('u3').arten.join() === 'pruefung' && v('u3').stand === 'pausiert' && v('e1').stand === 'arbeit' && v('e1').auftrag === '', 'Vorgänge am Auftrag; Stand', [v('u3'), v('e1')]);
t(v('p4').titel === 'Prüfung ohne Anlage' && v('p5').titel === 'Prüfung ohne Anlage' && v('e1').titel === 'Prüfung – BMZ Bald', 'Vorgang ohne Auftrag: Art und Anlage im Titel', V);
t(v('u3').suchtext.includes('bäckerei schmidt') && v('u3').suchtext.includes('bmz halle') && v('u1').suchtext.includes('a-1'), 'Suchtext: Kunde, Anlage des Vorgangs, Nummer', V.map(x => x.suchtext));
// Wartungen
t(JSON.stringify(ids(r.wartungen)) === JSON.stringify(['a1', 'a4']) && r.wartungen[0].ueberfaellig === true, 'Wartungen: überfällig oder in 30 Tagen, aufsteigend (a3 in 37 Tagen nein)', r.wartungen);
// Kunden
t(JSON.stringify(r.kunden.map(k => k.name)) === JSON.stringify(['Bäckerei Schmidt', 'Rathaus']), 'Kunden meiner Anlagen, einmal, nach Namen', r.kunden);
// Fremde Namen gesamt
t(!JSON.stringify(r).includes('Fremd'), 'Fremde Datensätze fehlen überall', r);
// filtern
const F = M.filtern;
t(ids(F(V, { stand: 'pausiert' })).join() === 'u3', 'filtern: pausiert', ids(F(V, { stand: 'pausiert' })));
t(ids(F(V, { suche: 'schmidt' })).includes('u3') && ids(F(V, { suche: 'schmidt' })).includes('u1') && !ids(F(V, { suche: 'schmidt' })).includes('e1'), 'filtern: Suche im Kundennamen');
t(ids(F(V, { suche: 'SCHMIDT halle' })).join() === 'u3', 'filtern: Suche ohne Groß/Klein, alle Wörter');
t(ids(F(V, { art: 'einsatz' })).join() === 'e1' && ids(F(V, { art: 'pruefung' })).slice().sort().join() === 'p4,p5,u3' && F(V, { stand: 'alle', art: '' }).length === V.length && F(V).length === V.length, 'filtern: Art = Aufträge mit so einem Vorgang; ohne Filter alle');
// Stand kommt von der Oberfläche (Ablaufstand, dieselbe Marke wie am Auftrag); Reihenfolge: in Arbeit, pausiert, geplant, gemeldet, darin nach Frist
{ const st = { u1: 'geplant', u3: 'pausiert', u5: 'arbeit', u6: 'gemeldet', u7: 'arbeit', u8: 'geplant' }, L = M.meineDaten({ ...eing, daten: { ...daten, pruefung: [daten.pruefung[0]], einsatz: [] }, standVon: a => st[a.id] }).auftraege;
  t(ids(L).join() === 'u7,u5,u3,u8,u1,u6' && ids(F(L, { stand: 'geplant' })).join() === 'u8,u1', 'Reihenfolge nach Stand und Frist; Filter „geplant“', L.map(x => [x.id, x.stand])); }
// mehrere eigene Vorgänge in einem Auftrag: trotzdem ein Eintrag
{ const L = M.meineDaten({ ...eing, daten: { ...daten, pruefung: [...daten.pruefung, { id: 'p1b', anlage: 'a3', status: 'laufend', techniker: ['Hans Müller'], auftrag: 'u3' }], einsatz: [{ id: 'e1b', anlage: 'a4', status: 'offen', techniker: 'Hans Müller', auftrag: 'u3' }] } }).auftraege.filter(x => x.auftrag === 'u3');
  t(L.length === 1 && L[0].vorgaenge.join() === 'p1,p1b,e1b' && L[0].arten.join() === 'pruefung,einsatz' && L[0].suchtext.includes('bmz bald'), 'drei Vorgänge, ein Eintrag; Suche findet jede Anlage', L); }
// auftragFertig als Parameter, interne Aufträge, Phase macht fremden Auftrag zu meinem
const d2 = { ...daten, auftrag: [...daten.auftrag, { id: 'u9', nummer: 'A-9', titel: 'Erledigt', techniker: 'Hans Müller', status: 'Erledigt', prioritaet: 'Hoch' }, { id: 'u10', nummer: 'A-10', titel: 'Intern', techniker: 'Hans Müller', intern: true, prioritaet: 'Hoch' }, { id: 'u11', nummer: 'A-11', titel: 'Fremd mit meiner Phase', techniker: 'Eva Alt' }],
  einsatz: [...daten.einsatz, { id: 'e9', anlage: 'a4', status: 'offen', techniker: 'Hans Müller', auftrag: 'u10' }], pruefung: [...daten.pruefung, { id: 'p9', anlage: 'a1', status: 'abgeschlossen', techniker: ['Hans Müller'], auftrag: 'u11' }] };
const r2 = M.meineDaten({ ...eing, daten: d2, auftragFertig: a => a.status === 'Erledigt' || a.status === 'Abgeschlossen' });
const alle2 = JSON.stringify([r2.auftraege, r2.dringend]);
t(!alle2.includes('"u9"') && !alle2.includes('"u4"'), 'auftragFertig-Parameter: Erledigt erscheint nirgends', alle2);
t(M.meineDaten({ ...eing, daten: d2 }).auftraege.some(a => a.id === 'u9'), 'Standard ohne Parameter: „Erledigt“ bleibt offen (erscheint)');
t(JSON.stringify(M.meineDaten(eing).auftraege.map(a => a.id)) === JSON.stringify(M.meineDaten({ ...eing, daten: d2 }).auftraege.map(a => a.id).filter(i => !['u9', 'u10', 'u11'].includes(i))), 'Standard ohne Parameter: übrige Aufträge unverändert (ohne u9, u10, u11)');
{ const i = r2.auftraege.find(a => a.id === 'u10');
  t(i && i.intern && i.vorgaenge.join() === 'e9' && i.titel === 'Prüfung – BMZ Bald' && !r2.auftraege.some(a => a.id === 'e9') && !r2.dringend.some(x => x.id === 'u10'), 'interner Auftrag mit offenem Vorgang: ein Eintrag, benannt nach Vorgang und Anlage; nicht in Dringend', i);
  t(!M.meineDaten({ ...eing, daten: { ...d2, einsatz: [] } }).auftraege.some(a => a.id === 'u10'), 'interner Auftrag ohne eigenen offenen Vorgang: kein Eintrag'); }
t(r2.auftraege.some(a => a.id === 'u11'), 'Abgeschlossene eigene Phase macht fremden offenen Auftrag zu meinem (gewollt)');
// Fix-Runde 1: Suchtext über suchtextAnlage (z. B. langer Titel mit Objekt), Anzeige bleibt kurz
const V4 = M.meineDaten({ ...eing, daten: { ...daten, auftrag: daten.auftrag.map(x => x.id === 'u1' ? { ...x, anlagen: ['a1'] } : x) }, suchtextAnlage: a => 'Objekt ' + a.bez + ' Hauptstraße' }).auftraege;
t(ids(F(V4, { suche: 'hauptstraße' })).includes('u3') && ids(F(V4, { suche: 'hauptstraße' })).includes('e1') && ids(F(V4, { suche: 'hauptstraße' })).includes('u1') && V4.find(x => x.id === 'e1').titel === 'Prüfung – BMZ Bald', 'suchtextAnlage: Objekt findbar (auch Auftrag über seine Anlage), Titel kurz', V4.map(x => [x.id, x.titel, x.suchtext]));
// leere Eingabe
const leer = M.meineDaten({ daten: {}, istMein, heute, faellig: () => null, kundeVon: () => null });
{ const o = M.meineDaten({ daten: { auftrag: [{ id: 'k1', techniker: ['Tom', 'Bob'] }, { id: 'k2', techniker: 'Bob' }], termin: [{ id: 'm1', auftrag: 'k1', datum: '2099-01-01', techniker: '' }, { id: 'm2', auftrag: 'k2', datum: '2099-01-02', techniker: '' }, { id: 'm3', auftrag: 'k2', datum: '2099-01-03', techniker: ['Bob', 'Tom'] }] }, istMein: n => n === 'Tom', heute: '2026-12-30' });
  t(o.termine.map(x => x.id).join() === 'm1,m3', 'Termin im Auftrag: mehrere Techniker; ohne Eintrag gilt die Zuweisung des Auftrags', o.termine); }
t(leer.termine.length === 0 && leer.dringend.length === 0 && leer.kunden.length === 0 && leer.wartungen.length === 0 && leer.auftraege.length === 0, 'Leere Daten: kein Absturz', leer);
t(M.istDringend({ prioritaet: 'Hoch' }, '2026-12-15') && M.istDringend({ frist: '2026-12-22' }, '2026-12-15') && M.istDringend({ frist: '2026-12-01' }, '2026-12-15') && !M.istDringend({ frist: '2026-12-23' }, '2026-12-15') && !M.istDringend({ prioritaet: 'Mittel' }, '2026-12-15') && !M.istDringend(null, '2026-12-15'), 'istDringend: Hoch, Frist <= 7 Tage, überfällig; sonst nicht');
// Auftragskette Stufe 1: fertig gemeldete Aufträge stehen am Ende von „Meine Aufträge“ und in „gemeldet“ (für das Büro: alle, nicht nur eigene); zurückgegeben → wieder in Arbeit
{ const G = { id: 'ug', nummer: 'A-G', titel: 'Gemeldet', techniker: 'Hans Müller', kunde: 'k1', vo_1: { datum: '2026-12-10', von: '08:00', bis: '10:00', techniker: 'Hans Müller' }, gemeldet: { zeit: '2026-12-18T15:00', von: 'Hans Müller', hinweis: 'Schild fehlt noch' } };
  const F2 = { id: 'uf', nummer: 'A-F', titel: 'Fremd gemeldet', techniker: 'Jemand Anders', gemeldet: { zeit: '2026-12-17T09:00', von: 'Jemand Anders' } };
  const dg = { ...daten, auftrag: [...daten.auftrag, G, F2, { ...G, id: 'uz', nummer: 'A-Z', zurueck: { zeit: '2026-12-19T08:00', von: 'Büro', hinweis: 'bitte Schild' } }] };
  const rg = M.meineDaten({ ...eing, daten: dg });
  t(rg.auftraege.at(-1).id === 'ug' && rg.auftraege.at(-1).stand === 'gemeldet' && rg.auftraege.find(v => v.id === 'uz').stand === 'arbeit', 'gemeldeter Auftrag steht am Ende; zurückgegebener wieder in Arbeit', rg.auftraege.map(v => [v.id, v.stand]));
  t(rg.gemeldet.map(x => x.id).join() === 'uf,ug' && rg.gemeldet[1].hinweis === 'Schild fehlt noch' && rg.gemeldet[1].von === 'Hans Müller' && rg.gemeldet[1].nummer === 'A-G', 'gemeldet: alle gemeldeten Aufträge, älteste Meldung zuerst, mit Hinweis', rg.gemeldet);
  t(Array.isArray(r.gemeldet) && r.gemeldet.length === 0 && Array.isArray(leer.gemeldet), 'ohne Meldungen: leere Liste'); }
// Fehler 21.12.2026: Vorgänge eines abgeschlossenen Auftrags stehen nicht mehr in „Mein Bereich“ (auch nicht als pausiert)
{ const df = { ...daten, auftrag: [{ id: 'uf', nummer: 'A-F', techniker: 'Hans Müller', status: 'Abgeschlossen', pausiert: true }, { id: 'ua', nummer: 'A-A', techniker: 'Hans Müller', archiv: true }],
    pruefung: [{ id: 'pf', anlage: 'a1', status: 'laufend', techniker: ['Hans Müller'], auftrag: 'uf' }], einsatz: [{ id: 'ef', anlage: 'a4', status: 'offen', techniker: 'Hans Müller', auftrag: 'ua' }] };
  const rf = M.meineDaten({ ...eing, daten: df });
  t(!rf.auftraege.some(v => ['pf', 'ef', 'uf', 'ua'].includes(v.id)), 'Phasen abgeschlossener/archivierter Aufträge: kein Vorgang', rf.auftraege.map(v => [v.id, v.stand]));
  const rx = M.meineDaten({ ...eing, daten: df, auftragFertig: a => a.id === 'uf' });
  t(!rx.auftraege.some(v => v.id === 'pf') && rx.auftraege.some(v => v.id === 'ua'), 'auftragFertig der Oberfläche entscheidet auch für Phasen', rx.auftraege.map(v => v.id)); }
{ const T = [{ id: 'mt', techniker: 'Hans Müller', anlage: 'a1', datum: '2026-12-10', bisDatum: '2026-12-16', tage: 'arbeit' }, { id: 'vb', techniker: 'Hans Müller', anlage: 'a1', datum: '2026-12-08', bisDatum: '2026-12-10', tage: 'arbeit' }];
  const o = M.meineDaten({ ...eing, daten: { ...daten, termin: T } }), ids = L => L.map(x => x.id).join();
  t(ids(o.termine) === 'mt' && ids(o.termineOffen) === 'vb', 'laufender mehrtägiger Termin ist nicht „nicht erledigt“, ein vorbeier schon', [ids(o.termine), ids(o.termineOffen)]); }
console.log(`meinliste_test: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
