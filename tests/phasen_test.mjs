// Auftrag mit Phasen 1.9.0 (Spec B1–B3, B10): Phasenarten, Abschnitte, Reiter, Umleitung. Aufruf: node tests/phasen_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const P = await import(pathToFileURL(BASIS + '/web/js/phasen.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const A = P.ABSCHNITTE, j = x => (x || []).join(' ');
// Lastenheft 16.12.2026 (1.0b): Zeiten, Material und Aufgaben gehören dem Auftrag; „Bericht“ bleibt in der Phase, wo er Teil des Protokolls ist
// (Einsatzbericht mit Unterschrift bzw. Abschluss der IBN)
// Auftragskette Stufe 1 (19.12.2026, gewollte Änderung): Einsätze, Wartung und Inspektion ohne „Überblick“ – sie öffnen in der Arbeit;
// die Kundendaten stehen hinter dem Knopf „Kunde“ im Kopf. Die Errichtung (alt, nicht mehr anlegbar) behält ihn; IBN, Meldertausch, Änderung als „Angaben“.
const E1 = 'bericht dokumente maengel';
t(j(A.errichtung) === 'ueberblick ' + E1 && j(A.stoerung) === E1 && j(A.instandsetzung) === E1, 'Montage (alt)/Störung/Instandsetzung', [A.errichtung, A.stoerung]);
t(P.ABSCHNITT_NAMEN.ueberblick === 'Angaben', 'der verbliebene Überblick heißt „Angaben“', P.ABSCHNITT_NAMEN.ueberblick);
t(j(A.abnahme) === E1 && j(A.sv) === j(A.abnahme), 'Abnahme, SV', A.abnahme);
t(j(A.uebergabe) === 'checkliste bericht dokumente maengel', 'Übergabe: Checkliste zuerst', A.uebergabe);
t(j(A.unterweisung) === 'checkliste bericht dokumente', 'Unterweisung: Checkliste zuerst, ohne Mängel', A.unterweisung);
t(j(A.ibn) === 'ueberblick anlage pruefpunkte pruefung schallmessung maengel bericht plaene dokumentation', 'Inbetriebnahme: Reihenfolge nach Teil F (19.12.2026) – Angaben · Anlage · Prüfpunkte · Melder · Schallmessung · Mängel · Checkliste · Bericht, danach „Mehr“', A.ibn);
t(P.ABSCHNITT_NAMEN.pruefung === 'Melder prüfen' && P.ABSCHNITT_NAMEN.anlage === 'Anlagendaten erfassen', 'Abschnitte heißen „Anlagendaten erfassen“ und „Melder prüfen“ (30.12.2026)', P.ABSCHNITT_NAMEN.pruefung);
t(P.abschnittZiel('ibn', 'checkliste').aktiv !== 'checkliste' && P.abschnittZiel('aufschaltung', 'checkliste').abschnitt === 'checkliste', '29.12.2026: Checkliste in der Aufschaltung, nicht in der Inbetriebnahme – alter Link öffnet den Hauptabschnitt', P.abschnittZiel('ibn', 'checkliste'));
t(j(A.meldertausch) === 'ueberblick anlage pruefung dokumente maengel bericht', 'Meldertausch', A.meldertausch);
t(j(A.wartung) === 'schritte dokumente maengel abschluss' && j(A.inspektion) === j(A.wartung), 'Wartung, Inspektion', A.wartung);
t(j(A.aenderung) === 'ueberblick anlage dokumente abschluss', 'Anlagenänderung', A.aenderung);
t(Object.values(A).every(L => !L.some(k => ['zeiten', 'material', 'aufgaben', 'notizen', 'bemerkungen'].includes(k))), 'keine Phase führt Zeiten, Material, Aufgaben oder Notizen');
// Auftraggeber 29.12.2026: Notizen sind ein eigener Punkt beim Auftrag, nicht in den Schritten; alte Adressen führen dorthin
t(P.abschnittZiel('ibn', 'notizen').ebene === 'auftrag' && P.abschnittZiel('stoerung', 'bemerkungen').abschnitt === 'notizen' && P.auftragRoute('au1', 'notizen', 'p1').reiter === 'notizen' && P.auftragRoute('au1', 'notizen', 'p1').abschnitt === 'p1', 'Notizen und Bemerkungen eines Schritts → „Notizen“ des Auftrags');
t(P.AUFTRAG_ABSCHNITTE.join() === 'uebersicht,bericht,zeiten,material,aufgaben', 'Abschnitte des Auftrags', P.AUFTRAG_ABSCHNITTE);
t(!('errichtung' in P.PHASENARTEN_NEU) && P.PHASENARTEN_NEU.aenderung === 'Anlagenänderung' && P.PHASENARTEN.errichtung === 'Errichtung (alt)', 'Errichtung nicht mehr neu anlegbar, alt lesbar', P.PHASENARTEN_NEU);
{ const z = P.abschnittZiel('stoerung', 'zeiten');
  t(JSON.stringify(z) === '{"ebene":"auftrag","abschnitt":"zeiten","phase":true}' && P.abschnittZiel('ibn', 'material').ebene === 'auftrag' && P.abschnittZiel('wartung', 'aufgaben').abschnitt === 'aufgaben', 'Zeiten/Material/Aufgaben einer Phase → Abschnitt des Auftrags', z); }
t(P.vorgangLink({ id: 'p1', auftrag: 'au1' }) === '#/auftrag/au1/phase-p1' && P.vorgangLink({ id: 'p2' }) === '#/auftrag/-/phase-p2', 'Link auf einen Vorgang: immer die Auftragsansicht');
t(P.auftragRoute('au1', 'zeiten').reiter === 'zeiten' && P.auftragRoute('au1', 'zeiten', 'p1').abschnitt === 'p1' && P.auftragRoute('au1', 'bericht').reiter === 'bericht', 'Reiter Bericht/Zeiten mit Phasenfilter');
t(Object.keys(A).every(k => A[k].every(x => P.ABSCHNITT_NAMEN[x])), 'jeder Abschnitt hat einen Namen');
// Phasenart aus dem Vorgang
t(P.phasenArt({ art: 'errichtung' }, 'einsatz') === 'errichtung' && P.phasenArt({ art: 'Inbetriebnahme' }, 'pruefung') === 'ibn' && P.phasenArt({ art: 'Meldertausch' }, 'pruefung') === 'meldertausch'
  && P.phasenArt({ art: 'Wartung' }, 'pruefung') === 'wartung' && P.phasenArt({ art: 'Inspektion' }, 'pruefung') === 'inspektion', 'Phasenart');
t(P.phasenArt({ art: 'Unbekannt' }, 'pruefung') === 'wartung', 'unbekannte Prüfart → Prüfabschnitte wie Wartung');
// Phasen des Auftrags: Datum, laufende Nummer je Art
const V = [
  { quelle: 'einsatz', id: 'e2', auftrag: 'au1', art: 'errichtung', datum: '2026-12-05', titel: 'Halle', status: 'offen' },
  { quelle: 'einsatz', id: 'e1', auftrag: 'au1', art: 'errichtung', datum: '2026-12-01', status: 'abgeschlossen' },
  { quelle: 'pruefung', id: 'p1', auftrag: 'au1', art: 'Inbetriebnahme', datum: '2026-12-03', status: 'laufend' },
  { quelle: 'einsatz', id: 'e9', auftrag: 'au2', art: 'stoerung', datum: '2026-12-02' },
  { quelle: 'pruefung', id: 'p2', auftrag: 'au1', art: 'Wartung', jahr: 2026, tage: ['2026-12-04'] },
];
const L = P.phasenDesAuftrags('au1', V);
t(L.map(x => x.id).join() === 'e1,p1,p2,e2', 'nach Datum sortiert, nur dieser Auftrag', L.map(x => x.id));
t(L.map(P.reiterName).join('|') === 'Errichtung (alt)|Inbetriebnahme|Wartung|Errichtung (alt) 2', 'Reitername mit laufender Nummer', L.map(P.reiterName));
t(L[0].quelle === 'einsatz' && L[1].quelle === 'pruefung' && L[1].art === 'ibn' && L[3].titel === 'Halle', 'Felder der Phase', L);
t(P.phasenDesAuftrags('', V).length === 0 && P.phasenDesAuftrags('au1', []).length === 0, 'leer');
// Umleitung alter Links
t(P.zielRoute({ id: 'e1', auftrag: 'au1' }) === '#/auftrag/au1/phase-e1', 'Einsatz mit Auftrag');
t(P.zielRoute({ id: 'p1', auftrag: 'au1', art: 'Inbetriebnahme' }) === '#/auftrag/au1/phase-p1', 'Prüfung mit Auftrag');
t(P.zielRoute({ id: 'p3', art: 'Wartung' }) === null && P.zielRoute(null) === null, 'Wartung ohne Auftrag bleibt eigene Seite');
// Route des Auftrags zerlegen
t(JSON.stringify(P.auftragRoute('au1')) === '{"reiter":"uebersicht","abschnitt":""}' && JSON.stringify(P.auftragRoute('au1', 'phase-e1', 'zeiten')) === '{"reiter":"phase-e1","abschnitt":"zeiten","vorgang":"e1"}'
  && P.auftragRoute('au1', 'quatsch').reiter === 'uebersicht', 'Route', P.auftragRoute('au1', 'phase-e1', 'zeiten'));
t(P.auftragRoute('au1', 'phase-p1', 'mg_1').abschnitt === 'mg_1' && P.auftragRoute('au1', 'phase-p1', '<x>').abschnitt === '', 'Abschnitt aus alten Schrittlinks (Katalogabschnitt) durchreichen, unsicher → leer');
// Abschnitt → eigene Darstellung des Auftrags oder Ansicht des Vorgangs (bisherige Schritte)
const z = (art, ab) => JSON.stringify(P.abschnittZiel(art, ab));
t(z('errichtung', '') === '{"ziel":"phase","abschnitt":"ueberblick","aktiv":"ueberblick"}' && z('errichtung', 'bericht') === '{"ziel":"vorgang","schritt":"","aktiv":"bericht"}'
  && z('errichtung', 'dokumente') === '{"ziel":"phase","abschnitt":"dokumente","aktiv":"dokumente"}', 'Einsatz', [z('errichtung', ''), z('errichtung', 'bericht')]);
t(z('ibn', '') === '{"ziel":"vorgang","schritt":"kopf","aktiv":"ueberblick"}' && z('ibn', 'bericht') === '{"ziel":"vorgang","schritt":"abschluss","aktiv":"bericht"}'
  && z('ibn', 'pruefpunkte') === '{"ziel":"vorgang","schritt":"__punkte","aktiv":"pruefpunkte"}' && z('ibn', 'mg_1') === '{"ziel":"vorgang","schritt":"mg_1","aktiv":"pruefpunkte"}'
  && z('ibn', 'abschluss') === '{"ziel":"vorgang","schritt":"abschluss","aktiv":"bericht"}' && z('ibn', 'kopf') === '{"ziel":"vorgang","schritt":"kopf","aktiv":"ueberblick"}', 'IBN', [z('ibn', ''), z('ibn', 'mg_1')]);
t(z('wartung', 'schritte') === '{"ziel":"vorgang","schritt":"kopf","aktiv":"schritte"}' && z('wartung', 'maengel') === '{"ziel":"vorgang","schritt":"maengel","aktiv":"maengel"}'
  && z('wartung', 'melder') === '{"ziel":"vorgang","schritt":"melder","aktiv":"schritte"}' && z('wartung', 'abschluss') === '{"ziel":"vorgang","schritt":"abschluss","aktiv":"abschluss"}'
  && z('wartung', '') === '{"ziel":"vorgang","schritt":"kopf","aktiv":"schritte"}' && z('wartung', 'ueberblick') === z('wartung', ''), 'Wartung öffnet in den Prüfschritten', z('wartung', ''));
t(z('unterweisung', 'maengel') === '{"ziel":"phase","abschnitt":"checkliste","aktiv":"checkliste"}' && z('unterweisung', '') === z('unterweisung', 'maengel'), 'Abschnitt, den die Phase nicht hat → Hauptabschnitt (Unterweisung: Checkliste)', z('unterweisung', ''));
t(z('instandsetzung', 'ueberblick') === '{"ziel":"vorgang","schritt":"","aktiv":"bericht"}' && z('stoerung', '') === z('instandsetzung', 'ueberblick'), 'altes Lesezeichen …/ueberblick eines Einsatzes → Bericht', z('instandsetzung', 'ueberblick'));
t(P.auftragRoute('au1', 'schritt-s1').schritt === 's1' && P.auftragRoute('au1', 'schritt-s1').reiter === 'schritt-s1' && !P.auftragRoute('au1', 'schritt-<x>').schritt, 'Route eines Schritts ohne Vorgang', P.auftragRoute('au1', 'schritt-s1'));
// Kennzahlen des Auftrags (B1): über alle Phasen, Buchungen einmal (gezählt über den Auftrag, nicht je Phase)
{ const B = [{ typ: 'stunde', std: 2.5, auftrag: 'au1', vorgang: 'e1', nachweis: 'nachgewiesen' }, { typ: 'stunde', std: 1, auftrag: 'au1', nachweis: 'offen' },
    { typ: 'lieferung', pid: 'x', menge: 3, auftrag: 'au1', vorgang: 'e1', nachweis: 'offen' }, { typ: 'rueck', pid: 'x', menge: 1, auftrag: 'au1' }, { typ: 'stunde', std: 9, auftrag: 'au2' }, { typ: 'stunde', std: 4, auftrag: 'au1', weg: true }];
  const AU = [{ auftrag: 'au1', erledigt: false, frist: '2026-12-01' }, { auftrag: 'au1', erledigt: false, frist: '2026-12-31' }, { auftrag: 'au1', erledigt: true, frist: '2026-11-01' }, { auftrag: 'au1', erledigt: false }];
  const D = [{ pruefung: 'p1' }, { vorgang: 'e1' }, { auftrag: 'au1' }, { pruefung: 'pX' }];
  const M = [{ vorgang: 'e1', status: 'offen' }, { pruefung: 'p1', status: 'behoben' }, { pruefung: 'p1', status: 'offen' }, { vorgang: 'eX', status: 'offen' }];
  const k = P.kennzahlen({ auftragId: 'au1', phasenIds: ['e1', 'p1'], buchungen: B, aufgaben: AU, dokumente: D, maengel: M, heute: '2026-12-10', offen: m => m.status === 'offen' });
  t(JSON.stringify(k) === '{"stunden":3.5,"positionen":2,"offeneNachweise":3,"aufgabenOffen":3,"aufgabenUeberfaellig":1,"dokumente":3,"maengelOffen":2}', 'Kennzahlen', k); }
// Haupt- und Mehr-Abschnitte (Plan Oberfläche, Task 1)
for (const art of Object.keys(P.ABSCHNITTE)) { const T = P.teilen(art), alle = [...T.haupt, ...T.mehr];
  t(alle.length === P.ABSCHNITTE[art].length && P.ABSCHNITTE[art].every(k => alle.includes(k)) && new Set(alle).size === alle.length, 'teilen vollständig und disjunkt: ' + art, T);
  t(T.mehr.join() === P.ABSCHNITTE[art].filter(k => T.mehr.includes(k)).join(), 'Mehr in der Reihenfolge der Abschnitte: ' + art); }
t(P.teilen('ibn').haupt.join() === 'ueberblick,anlage,pruefpunkte,pruefung,schallmessung,maengel,bericht' && P.teilen('ibn').mehr.join() === 'plaene,dokumentation', 'IBN: Hauptabschnitte und „Mehr“ (Teil F)', P.teilen('ibn'));
t(P.teilen('stoerung').haupt.join() === 'bericht,maengel' && P.teilen('abnahme').haupt.join() === 'bericht,maengel' && P.teilen('errichtung').haupt.join() === 'ueberblick,bericht,maengel', 'Einsatz: Hauptabschnitte', P.teilen('stoerung').haupt);
t(P.teilen('unterweisung').haupt.join() === 'checkliste,bericht' && P.teilen('uebergabe').haupt.join() === 'checkliste,maengel,bericht' && P.teilen('meldertausch').haupt.join() === 'ueberblick,anlage,pruefung,maengel,bericht' && P.teilen('wartung').haupt.join() === 'schritte,maengel,abschluss', 'weitere Phasenarten');
t(P.teilen('aenderung').haupt.join() === 'ueberblick,anlage,abschluss', 'Anlagenänderung: „Anlage“ und „Abschluss“ sind Hauptabschnitte (30.12.2026)', P.teilen('aenderung'));
t(Object.keys(P.ABSCHNITTE).every(k => P.teilen(k).mehr.every(x => ['dokumente', 'plaene', 'dokumentation'].includes(x))), 'unter dem Strich stehen überall nur Pläne und Dokumente (30.12.2026)');
t(P.teilen('gibtsnicht').haupt[0] === 'ueberblick', 'unbekannte Art wie Errichtung');
// Lastenheft 16.12.2026 (1.0): Anlagenänderung als Phase – Überblick, Anlage und Abschluss sind Schritte des Vorgangs (ibn.js)
{ const z = P.abschnittZiel('aenderung', 'anlage'), z2 = P.abschnittZiel('aenderung', 'abschluss'), z3 = P.abschnittZiel('aenderung', 'ueberblick');
  t(z.ziel === 'vorgang' && z.schritt === 'anlage' && z2.ziel === 'vorgang' && z2.schritt === 'abschluss' && z3.schritt === 'kopf' && P.abschnittZiel('ibn', 'abschluss').aktiv === 'bericht', 'Anlagenänderung: Anlage/Abschluss/Überblick sind Vorgangsschritte; IBN bleibt bei „Bericht“', [z, z2, z3]); }
// Teil F (19.12.2026): frühere SV-Begleitungen heißen wie die Sachverständigenabnahme – sie werden gemeinsam durchgezählt, damit jeder Schritt einen eigenen Namen hat
// Mehrere Anlagen (30.12.2026): gezählt wird je Anlage, Listen nennen ihre Kennung
{ const V3 = [['e1', 'a'], ['e2', 'b'], ['e3', 'b'], ['e4', '']].map(([id, anlage], i) => ({ id, anlage, quelle: 'einsatz', auftrag: 'au', art: 'uebergabe', datum: `2026-12-0${i + 1}` })), name = x => ({ a: '4711', b: '4712' })[x];
  const M = P.phasenDesAuftrags('au', V3, { ids: ['a', 'b'], name }), N = P.phasenDesAuftrags('au', V3.filter(v => v.anlage === 'b'), { ids: ['b'], name });
  t(M.map(P.listenName).join('|') === 'Übergabe an den Betreiber · 4711|Übergabe an den Betreiber · 4712|Übergabe an den Betreiber 2 · 4712|Übergabe an den Betreiber', 'mehrere Anlagen: Nummer je Anlage, Kennung in Listen', M.map(P.listenName));
  t(N.map(P.listenName).join('|') === 'Übergabe an den Betreiber|Übergabe an den Betreiber 2', 'eine Anlage: Namen wie bisher', N.map(P.listenName)); }
{ const Z = P.phasenDesAuftrags('au', [{ id: 'e1', quelle: 'einsatz', auftrag: 'au', art: 'abnahme', datum: '2026-12-10' }, { id: 'e2', quelle: 'einsatz', auftrag: 'au', art: 'sv', datum: '2026-12-11' }, { id: 'e3', quelle: 'einsatz', auftrag: 'au', art: 'unterweisung', datum: '2026-12-12' }]);
  t(Z.map(P.reiterName).join(' | ') === 'Begleitung Sachverständigenabnahme | Begleitung Sachverständigenabnahme 2 | Unterweisung', 'Abnahme und frühere SV-Begleitung werden gemeinsam gezählt', Z.map(P.reiterName)); }
console.log(`Phasen: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
