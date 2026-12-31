// Entwurf der Inbetriebnahme (Spec 1.3–1.5): Bestandsabgleich, Import, Umbau, Tausch, Übernahme. Aufruf: node tests/entwurf_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const E = await import(pathToFileURL(BASIS + '/web/js/entwurf.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const bestand = [{ id: 'g1', mg: 1, typ: 'auto', art: 'ORM', text: 'Flur EG', ring: '1', melder: [{ nr: 1 }, { nr: 2, alter: '03.15' }, { nr: 3 }] }];
const kopie = JSON.stringify(bestand);
t(gleich(E.STATUS, ['bestand', 'neu', 'umbau', 'getauscht', 'entfaellt']), 'STATUS');
t(E.schluessel(3, 12) === '3/12', 'schluessel');
const w0 = E.entwurfAusAnlage(bestand);
t(Object.values(w0.gruppen['1'].melder).every(m => m.status === 'bestand'), 'Bestand gesperrt als bestand');
t(w0.gruppen['1'].text === 'Flur EG' && w0.gruppen['1'].art === 'ORM', 'Gruppendaten übernommen');
const zeilen = [1, 2, 3, 4].map(nr => ({ mg: 1, nr }));
const r1 = E.importAbgleichen(w0, zeilen);
t(gleich(r1.bestand, ['1/1', '1/2', '1/3']) && gleich(r1.neu, ['1/4']) && gleich(r1.entfaellt, []), 'erster Import', r1);
t(r1.entwurf.gruppen['1'].melder['4'].status === 'neu', 'Status neu');
const r2 = E.importAbgleichen(r1.entwurf, zeilen);
t(r2.neu.length === 0 && gleich(r2.entwurf, r1.entwurf), 'zweiter identischer Import ändert nichts', r2.neu);
const r3 = E.importAbgleichen(r1.entwurf, zeilen.filter(z => z.nr !== 3));
t(gleich(r3.entfaellt, ['1/3']) && r3.entwurf.gruppen['1'].melder['3'].status === 'entfaellt', 'Import ohne 1/3 → entfällt', r3.entfaellt);
const r4 = E.importAbgleichen(r3.entwurf, zeilen);
t(r4.entwurf.gruppen['1'].melder['3'].status === 'bestand', 'Import mit 1/3 stellt bestand wieder her');
t(r1.entwurf.gruppen['1'].melder['3'].status === 'bestand', 'Argument unverändert (r1)');
// neue Gruppe im Import
const r5 = E.importAbgleichen(w0, [...zeilen.slice(0, 3), { mg: 2, nr: 1, art: 'DKM', ort: 'Ausgang' }]);
t(r5.entwurf.gruppen['2']?.melder['1']?.status === 'neu' && r5.entwurf.gruppen['2'].melder['1'].art === 'DKM', 'neue Gruppe aus Import', r5.entwurf.gruppen['2']);
// Umbau und Tausch
const w1 = E.holeInUmbau(r1.entwurf, ['1/2']);
t(w1.gruppen['1'].melder['2'].status === 'umbau' && r1.entwurf.gruppen['1'].melder['2'].status === 'bestand', 'holeInUmbau');
t(gleich(E.pruefumfang(w1), ['1/2', '1/4']), 'pruefumfang', E.pruefumfang(w1));
const w2 = E.markiereGetauscht(w1, ['1/2'], '2026-12-08 10:00:00');
t(w2.gruppen['1'].melder['2'].status === 'getauscht' && w2.gruppen['1'].melder['2'].tauschTs === '2026-12-08 10:00:00', 'markiereGetauscht');
t(gleich(E.holeInUmbau(w0, ['9/9']), w0), 'unbekannter Melder ignoriert');
// „alle“ je Gruppe beim Meldertausch (20.12.2026): ganze Gruppe getauscht?
t(E.gruppeGetauscht(w0, 1) === false && E.gruppeGetauscht(w0, 9) === false, 'gruppeGetauscht: Bestand / unbekannte Gruppe → nein');
{ const g = E.markiereGetauscht(r1.entwurf, ['1/1', '1/2', '1/3', '1/4'], '2026-12-20 10:00:00');
  t(g.gruppen['1'].melder['4'].status === 'neu' && E.gruppeGetauscht(g, 1) === true, 'gruppeGetauscht: alle Bestandsmelder getauscht (neue zählen nicht)');
  t(E.gruppeGetauscht(E.zurueckInBestand(g, ['1/2']), 1) === false, 'gruppeGetauscht: einer zurück → nein'); }
// Feld je Gruppe
const f = E.gruppenFeld(w2, 1);
t(gleich(Object.keys(f), ['eg_1']) && f.eg_1.melder['4'].status === 'neu', 'gruppenFeld');
t(gleich(E.entwurfAusPruefung({ eg_1: f.eg_1, x: 1 }).gruppen['1'], f.eg_1), 'entwurfAusPruefung');
// Übernahme
const w3 = E.importAbgleichen(w2, zeilen.filter(z => z.nr !== 3)).entwurf;
const neu = E.uebernehmen(bestand, w3, { ts: '2026-12-08 10:00:00', entfernen: ['1/3'] });
const g = neu.find(x => x.mg === 1);
t(g.melder.some(m => m.nr === 4) && !g.melder.some(m => m.nr === 3), 'neu angelegt, entfällt entfernt', g.melder);
const m2 = g.melder.find(m => m.nr === 2);
t(m2.tauschTs === '2026-12-08 10:00:00' && m2.alter === '12.26', 'getauscht: tauschTs und Alter neu', m2);
t(JSON.stringify(bestand) === kopie, 'Eingabe-Arrays unverändert');
const behalten = E.uebernehmen(bestand, w3, { ts: '2026-12-08 10:00:00' });
t(behalten.find(x => x.mg === 1).melder.some(m => m.nr === 3), 'entfällt ohne Auswahl bleibt');
// Umbau ersetzt Daten
const w4 = E.holeInUmbau(w0, ['1/1']); w4.gruppen['1'].melder['1'].ort = 'Neu Raum 5';
t(E.uebernehmen(bestand, w4, { ts: 'x' })[0].melder.find(m => m.nr === 1).ort === 'Neu Raum 5', 'Umbau ersetzt Daten');

// 30.12.2026: Neues aus dem Import direkt in die Inbetriebnahme – auch an bekannter Stelle, Alter aus der Datei
{ const TS = '2026-12-30 09:00:00', best = [{ id: 'g1', mg: 1, art: 'ORM', melder: [{ nr: 1, ort: 'Raum 1', lage: 'zd' }, { nr: 2, alter: '03.15', ort: 'Raum 2', lage: 'zd' }, { nr: 3 }] }], b0 = E.entwurfAusAnlage(best);
  const Z = [{ mg: 1, nr: 1 }, { mg: 1, nr: 2, art: 'O/T', alter: '11.26' }, { mg: 1, nr: 3 }, { mg: 1, nr: 4, alter: '10.26' }], neuHier = new Set(['1/2']);
  const r = E.importAbgleichen(b0, Z, { neuHier, ts: TS, einz: true }), m = r.entwurf.gruppen['1'].melder;
  t(gleich(r.neu, ['1/2', '1/4']) && gleich(r.ersetzt, ['1/2']) && gleich(r.bestand, ['1/1', '1/3']), 'erkannter Melder ist neu, der Rest Bestand', r);
  t(m['2'].status === 'neu' && m['2'].alter === '11.26' && m['2'].art === 'O/T' && m['2'].ort === 'Raum 2' && m['2'].lage === 'zd', 'neu: Alter und Typ aus der Datei, Ort und Lage bleiben', m['2']);
  t(m['4'].alter === '10.26', 'neue Nummer: Alter aus der Datei', m['4']);
  t(gleich(E.pruefumfang(r.entwurf), ['1/2', '1/4']), 'im Prüfumfang');
  const r2 = E.importAbgleichen(r.entwurf, Z, { neuHier, ts: 'später', einz: true }); t(gleich(r2.entwurf, r.entwurf) && gleich(r2.schon, ['1/2', '1/4']), 'zweiter Import ändert nichts');
  const u = E.uebernehmen(best, r.entwurf, { ts: '2026-12-31 10:00:00' })[0].melder;
  t(gleich(u.find(x => x.nr === 2), { nr: 2, alter: '11.26', ort: 'Raum 2', lage: 'zd', tauschTs: TS, art: 'O/T' }), 'Übernahme ohne Vermerke, frühere Prüfungen zählen nicht', u.find(x => x.nr === 2));
  t(u.find(x => x.nr === 4).alter === '10.26' && !u.find(x => x.nr === 4).tauschTs, 'Übernahme neue Nummer');
  const zur = E.zurueckInBestand(r.entwurf, ['1/2', '1/4']), zm = zur.gruppen['1'].melder;
  t(zm['2'].status === 'bestand' && zm['2'].alter === '03.15' && !zm['2'].art && !zm['2'].tauschTs && !zm['2'].ersetzt && zm['2'].nichtNeu, 'zurück: alter Stand', zm['2']);
  t(zm['4'].status === 'neu', 'wirklich neue Nummer lässt sich nicht in den Bestand setzen');
  t(!E.uebernehmen(best, E.holeInUmbau(zur, ['1/2']), { ts: TS })[0].melder.find(x => x.nr === 2).nichtNeu, 'Vermerk geht nicht in die Anlage');
  const mt = E.importAbgleichen(b0, Z, { neuHier, als: 'getauscht', ts: TS, einz: true }).entwurf, mu = E.uebernehmen(best, mt, { ts: TS })[0].melder.find(x => x.nr === 2);
  t(mt.gruppen['1'].melder['2'].status === 'getauscht' && mu.alter === '11.26' && mu.tauschTs === TS && !mu.alterDatei, 'Meldertausch: getauscht, Alter aus der Datei', mu);
  t(E.zurueckInBestand(mt, ['1/2']).gruppen['1'].melder['2'].alterDatei === undefined, 'Meldertausch zurück');
  t(E.importAbgleichen(b0, [{ mg: 1, nr: 9, alter: '10.26' }], {}).entwurf.gruppen['1'].melder['9'].alter === undefined, 'Gruppenzeilen: kein Alter je Melder');
}

// A5: Zählung geprüfter Melder je Typ (Typ des Melders, sonst der Gruppe)
{ const w = E.importAbgleichen(w0, [...zeilen, { mg: 1, nr: 5, art: 'O/T' }]).entwurf;
  const z = E.typZaehlung(w, { '1/4': { e: 'ok' }, '1/5': { e: 'ok' }, '1/1': { e: 'mangel' }, '1/2': { e: 'ok' } });
  t(z.geprueft === 3 && z.nachTyp.ORM === 2 && z.nachTyp['O/T'] === 1, 'typZaehlung zählt nur ok je Typ', z);
  const zu = E.typZaehlung(w, { '1/4': { e: 'ok' }, '1/5': { e: 'ok' } }, E.pruefumfang(w));
  t(zu.geprueft === 2 && zu.nachTyp.ORM === 1, 'typZaehlung beschränkt auf Prüfumfang', zu); }
// A7: offene Melder und Übernahme auf einen geänderten Anlagenstand (Review Focus 2)
{ let w = E.importAbgleichen(w0, zeilen).entwurf; w = E.markiereGetauscht(w, ['1/3'], '2026-12-08 10:00:00'); w = E.holeInUmbau(w, ['1/2']);
  const off = E.offeneMelder(w, { '1/4': { e: 'ok' } }, ['1/1']);
  t(JSON.stringify(off) === JSON.stringify(['1/1', '1/3']), 'offeneMelder: getauscht ohne Ergebnis + Unsichere (Umbau nur empfohlen)', off);
  t(JSON.stringify(E.neupruefungEmpfohlen(w, {})) === JSON.stringify(['1/2']), 'Neuprüfung empfohlen für versetzte Melder', E.neupruefungEmpfohlen(w, {}));
  const geaendert = [{ ...bestand[0], melder: [...bestand[0].melder, { nr: 9 }] }];
  const r = E.uebernehmen(geaendert, w, { ts: '2026-12-08 10:00:00' });
  t(r[0].melder.some(m => m.nr === 9) && r[0].melder.some(m => m.nr === 4) && r[0].melder.find(m => m.nr === 3).tauschTs, 'fremde Änderung 1/9 bleibt, eigene werden angewendet', r[0].melder); }
// Review-Fix 1: abgewählte Gruppen im Import werden übersprungen, nicht „entfällt“
{ const r = E.importAbgleichen(w0, [], { ausgenommen: [1] });
  t(r.entfaellt.length === 0 && r.entwurf.gruppen['1'].melder['1'].status === 'bestand', 'abgewählte Gruppe nicht entfällt', r.entfaellt); }
// Review-Fix 3: in einer Revision keine erneute Übernahme in die Anlage
{ const w = E.importAbgleichen(w0, zeilen).entwurf, spaeter = [{ ...bestand[0], melder: [...bestand[0].melder, { nr: 4, tauschTs: '2027-03-01 08:00:00', alter: '03.27' }] }];
  t(E.abschlussUebernahme({ rev: { nr: 2 } }, spaeter, w, { ts: '2027-04-01 08:00:00' }) === null, 'Revision: keine erneute Übernahme');
  t(E.abschlussUebernahme({ rev: { nr: 2, verwerfen: true } }, bestand, w, { ts: 'x' })[0].melder.some(m => m.nr === 4) && E.abschlussUebernahme({}, bestand, w, { ts: 'x' })[0].melder.some(m => m.nr === 4), 'ohne Revision: Übernahme'); }
{ // Durchsicht 30.12.2026
  const A = [{ id: 'g1', mg: 1, art: 'ORM', melder: [{ nr: 1, alter: '03.15' }, { nr: 2, alter: '03.15' }] }], z = [{ mg: 1, nr: 1, art: 'ORM', alter: '11.26' }, { mg: 1, nr: 2, art: 'ORM' }], o = { neuHier: new Set(['1/1']), einz: true, als: 'neu', ts: '2026-12-30' };
  const r1 = E.importAbgleichen(E.entwurfAusAnlage(A), z, o), nach = E.uebernehmen([{ ...A[0], melder: [{ ...A[0].melder[0], ort: 'Flur', lage: 'Decke' }, A[0].melder[1]] }], r1.entwurf, { ts: '2026-12-31 10:00:00' })[0].melder[0];
  t(nach.ort === 'Flur' && nach.lage === 'Decke' && nach.alter === '11.26', 'an der Anlage nachgetragener Einbauort bleibt beim Abschluss', nach);
  const r2 = E.importAbgleichen(r1.entwurf, z, o); t(JSON.stringify(r2.entwurf) === JSON.stringify(r1.entwurf), 'zweiter Import ändert nichts', r2.entwurf);
  const g1 = E.importAbgleichen(E.entwurfAusAnlage(A), [{ mg: 1, nr: 2, art: 'ORM' }], { ...o, neuHier: new Set(['1/2']), als: 'getauscht' }), m = E.zurueckInBestand(g1.entwurf, ['1/2']).gruppen['1'].melder['2'];
  t(m.status === 'bestand' && m.nichtNeu === true && !m.ausImport, 'Meldertausch: nur an der Seriennummer Erkanntes kommt nach dem Zurücksetzen nicht wieder', m);
  t(!('nichtNeu' in E.zurueckInBestand(E.markiereGetauscht(E.entwurfAusAnlage(A), ['1/2'], 'x'), ['1/2']).gruppen['1'].melder['2']), 'von Hand durchgeschaltet: der nächste Import darf ihn erkennen');
  t(!('ausImport' in E.uebernehmen(A, g1.entwurf, { ts: '2026-12-31' })[0].melder[1]), 'Vermerk gehört nicht in die Anlage');
}
console.log(`Entwurf: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
