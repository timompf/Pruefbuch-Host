// Auftrag mit Phasen 1.9.0 (Spec B1–B3, B10): Phasenarten, Abschnitte, Reiter, Umleitung. Aufruf: node tests/phasen_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const P = await import(pathToFileURL(BASIS + '/web/js/phasen.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const A = P.ABSCHNITTE, j = x => (x || []).join(' ');
// Tabelle B3 (+ Überblick zuerst, + Checkliste nach Bericht bei Unterweisung/Übergabe)
const E1 = 'ueberblick bericht aufgaben zeiten material dokumente notizen bemerkungen maengel';
t(j(A.errichtung) === E1 && j(A.stoerung) === E1 && j(A.instandsetzung) === E1, 'Montage/Störung/Instandsetzung', [A.errichtung, A.stoerung]);
t(j(A.abnahme) === 'ueberblick bericht aufgaben zeiten dokumente notizen bemerkungen maengel' && j(A.sv) === j(A.abnahme), 'Abnahme, SV', A.abnahme);
t(j(A.uebergabe) === 'ueberblick bericht checkliste aufgaben zeiten dokumente notizen bemerkungen maengel', 'Übergabe mit Checkliste', A.uebergabe);
t(j(A.unterweisung) === 'ueberblick bericht checkliste aufgaben zeiten dokumente notizen bemerkungen', 'Unterweisung mit Checkliste, ohne Mängel', A.unterweisung);
t(j(A.ibn) === 'ueberblick plaene anlage pruefung pruefpunkte schallmessung checkliste dokumentation aufgaben zeiten material notizen bemerkungen maengel bericht', 'Inbetriebnahme (mit Checkliste Abnahme & Aufschaltung)', A.ibn);
t(P.abschnittZiel('ibn', 'checkliste').ziel === 'phase' && P.abschnittZiel('ibn', 'checkliste').abschnitt === 'checkliste', 'IBN-Checkliste zeichnet der Auftrag');
t(j(A.meldertausch) === 'ueberblick anlage pruefung aufgaben zeiten material dokumente notizen bemerkungen maengel bericht', 'Meldertausch', A.meldertausch);
t(j(A.wartung) === 'ueberblick schritte aufgaben zeiten material dokumente notizen bemerkungen maengel abschluss' && j(A.inspektion) === j(A.wartung), 'Wartung, Inspektion', A.wartung);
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
t(L.map(P.reiterName).join('|') === 'Errichtung / Montage|Inbetriebnahme|Wartung|Errichtung / Montage 2', 'Reitername mit laufender Nummer', L.map(P.reiterName));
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
  && z('errichtung', 'zeiten') === '{"ziel":"phase","abschnitt":"zeiten","aktiv":"zeiten"}', 'Einsatz', [z('errichtung', ''), z('errichtung', 'bericht')]);
t(z('ibn', '') === '{"ziel":"vorgang","schritt":"kopf","aktiv":"ueberblick"}' && z('ibn', 'bericht') === '{"ziel":"vorgang","schritt":"abschluss","aktiv":"bericht"}'
  && z('ibn', 'pruefpunkte') === '{"ziel":"vorgang","schritt":"__punkte","aktiv":"pruefpunkte"}' && z('ibn', 'mg_1') === '{"ziel":"vorgang","schritt":"mg_1","aktiv":"pruefpunkte"}'
  && z('ibn', 'abschluss') === '{"ziel":"vorgang","schritt":"abschluss","aktiv":"bericht"}' && z('ibn', 'kopf') === '{"ziel":"vorgang","schritt":"kopf","aktiv":"ueberblick"}'
  && z('ibn', 'aufgaben') === '{"ziel":"phase","abschnitt":"aufgaben","aktiv":"aufgaben"}', 'IBN', [z('ibn', ''), z('ibn', 'mg_1')]);
t(z('wartung', 'schritte') === '{"ziel":"vorgang","schritt":"kopf","aktiv":"schritte"}' && z('wartung', 'maengel') === '{"ziel":"vorgang","schritt":"maengel","aktiv":"maengel"}'
  && z('wartung', 'melder') === '{"ziel":"vorgang","schritt":"melder","aktiv":"schritte"}' && z('wartung', 'abschluss') === '{"ziel":"vorgang","schritt":"abschluss","aktiv":"abschluss"}'
  && z('wartung', '') === '{"ziel":"phase","abschnitt":"ueberblick","aktiv":"ueberblick"}', 'Wartung', z('wartung', 'melder'));
t(z('unterweisung', 'maengel') === '{"ziel":"phase","abschnitt":"ueberblick","aktiv":"ueberblick"}', 'Abschnitt, den die Phase nicht hat → Überblick');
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
t(P.teilen('ibn').haupt.join() === 'ueberblick,pruefung,pruefpunkte,schallmessung,checkliste,bericht', 'IBN: Hauptabschnitte', P.teilen('ibn').haupt);
t(P.teilen('errichtung').haupt.join() === 'ueberblick,bericht,aufgaben,zeiten,material' && P.teilen('abnahme').haupt.join() === 'ueberblick,bericht,aufgaben,zeiten', 'Einsatz: Hauptabschnitte (ohne fehlendes Material)');
t(P.teilen('unterweisung').haupt.join() === 'ueberblick,checkliste,bericht,aufgaben' && P.teilen('meldertausch').haupt.join() === 'ueberblick,anlage,pruefung,bericht' && P.teilen('wartung').haupt.join() === 'ueberblick,schritte,maengel,abschluss', 'weitere Phasenarten');
t(P.teilen('gibtsnicht').haupt[0] === 'ueberblick', 'unbekannte Art wie Errichtung');
// Lastenheft 16.12.2026 (1.0): Anlagenänderung als Phase – Überblick, Anlage und Abschluss sind Schritte des Vorgangs (ibn.js)
{ const z = P.abschnittZiel('aenderung', 'anlage'), z2 = P.abschnittZiel('aenderung', 'abschluss'), z3 = P.abschnittZiel('aenderung', 'ueberblick');
  t(z.ziel === 'vorgang' && z.schritt === 'anlage' && z2.ziel === 'vorgang' && z2.schritt === 'abschluss' && z3.schritt === 'kopf' && P.abschnittZiel('ibn', 'abschluss').aktiv === 'bericht', 'Anlagenänderung: Anlage/Abschluss/Überblick sind Vorgangsschritte; IBN bleibt bei „Bericht“', [z, z2, z3]); }
console.log(`Phasen: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
