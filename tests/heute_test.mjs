// „Heute“ im Mein Bereich (Auftragskette Stufe 1, Entwurf 18.12.2026, Abschnitt 5) – reine Logik
import * as H from '../web/js/heute.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const K = (...s) => s.map(([id, art, stand, vorgang]) => ({ id, art, name: { arbeiten: 'Arbeiten', ibn: 'Inbetriebnahme', abnahme: 'Abnahme', doku: 'Dokumentation', abschluss: 'Abschluss' }[art], stand, vorgang: vorgang || '' }));
const AU = [{ id: 'u1', nummer: 'A-1', titel: 'Halle', objekt: 'Musterbau Halle', ort: 'Werkweg 5, 30159 Hannover', stand: 'arbeit' }, { id: 'u2', nummer: 'A-2', titel: 'Lager', objekt: 'Lager Süd', ort: '', stand: 'geplant' },
  { id: 'u3', nummer: 'A-3', titel: 'Büro', objekt: 'Büro', ort: 'Am Markt 1', stand: 'pausiert' }, { id: 'u4', nummer: 'A-4', titel: 'gemeldet', objekt: 'X', ort: '', stand: 'gemeldet' },
  { id: 'u5', nummer: 'A-5', titel: 'fertig', objekt: 'Y', ort: '', stand: 'abgeschlossen' }, { id: 'u6', nummer: 'A-6', titel: 'später', objekt: 'Z', ort: '', stand: 'geplant' }];
const ketten = { u1: K(['arbeiten', 'arbeiten', 'fertig'], ['s1', 'ibn', 'laeuft', 'p1'], ['s2', 'abnahme', 'geplant', 'e2'], ['abschluss', 'abschluss', 'geplant']),
  u2: K(['arbeiten', 'arbeiten', 'geplant'], ['abschluss', 'abschluss', 'geplant']), u3: K(['arbeiten', 'arbeiten', 'pausiert'], ['doku', 'doku', 'geplant'], ['abschluss', 'abschluss', 'geplant']) };
const termine = [{ id: 't2', datum: '2026-12-19', zeit: '13:00', auftrag: 'u1' }, { id: 't1', datum: '2026-12-19', zeit: '08:00', auftrag: 'u2' }, { id: 't3', datum: '2026-12-20', zeit: '08:00', auftrag: 'u6' },
  { id: 't4', datum: '2026-12-19', zeit: '09:00', auftrag: 'u4' }, { id: 't5', datum: '2026-12-19', zeit: '15:00', auftrag: 'u1' }];
const L = H.heuteKarten({ termine, auftraege: AU, ketten, heute: '2026-12-19', gesehen: new Set(['u1']) });
t(L.map(x => x.auftrag).join() === 'u2,u1,u3', 'Termine von heute nach Uhrzeit, danach laufende und pausierte ohne Termin; jeder Auftrag einmal; gemeldet/abgeschlossen/morgen fehlen', L.map(x => x.auftrag));
t(L[0].zeit === '08:00' && L[1].zeit === '13:00' && L[2].zeit === '', 'Uhrzeit des (ersten) Termins', L.map(x => x.zeit));
t(L[1].ziel === 'phase-p1' && L[1].schritt === 'Inbetriebnahme' && L[1].knopf === 'Weiterarbeiten', 'Ziel = laufender Schritt, Knopf „Weiterarbeiten“', L[1]);
t(L[0].ziel === 'bericht' && L[0].schritt === 'Arbeiten' && L[0].knopf === 'Öffnen', 'nichts läuft → nächster geplanter Schritt, Knopf „Öffnen“', L[0]);
t(L[2].ziel === 'bericht' && L[2].knopf === 'Weiterarbeiten', 'pausierter Schritt zählt als begonnen', L[2]);
t(L[0].neu === true && L[1].neu === false && L[2].neu === true, '„neu“ nur, solange nicht gesehen', L.map(x => x.neu));
t(L[1].objekt === 'Musterbau Halle' && L[1].ort === 'Werkweg 5, 30159 Hannover' && L[1].nummer === 'A-1' && L[1].kette.length === 4, 'Karte trägt Objekt, Ort, Auftrag und Kette', L[1]);
t(H.heuteKarten().length === 0 && H.heuteKarten({ termine: [{ datum: '2026-12-19', auftrag: 'fehlt' }], auftraege: [], heute: '2026-12-19' }).length === 0, 'leere Eingaben und Termin ohne bekannten Auftrag stürzen nicht ab');
t(H.gesehenLesen('["u1","u2"]').has('u2') && H.gesehenLesen('kaputt').size === 0 && H.gesehenLesen(null).size === 0 && JSON.parse(H.gesehenMit(new Set(['a']), 'b')).join() === 'a,b', 'Merker „gesehen“ lesen und ergänzen');
{ const M = new Map(), sp = { getItem: k => M.get(k) ?? null, setItem: (k, v) => M.set(k, v) };      // sofort und ohne Umweg gespeichert (Browsertest wackelte, solange der Merker erst nach einem dynamischen Import geschrieben wurde)
  H.gesehenMerken('u1', sp); H.gesehenMerken('u2', sp); H.gesehenMerken('u1', sp);
  t(JSON.parse(M.get(H.GESEHEN)).join() === 'u1,u2' && H.gesehenMerken('x', null) === undefined, 'gesehenMerken schreibt in den Speicher, ohne Speicher kein Fehler', M.get(H.GESEHEN)); }
console.log(`Heute: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
