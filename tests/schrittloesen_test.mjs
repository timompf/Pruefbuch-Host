// Schritt im Auftrag löschen (30.12.2026): was bleibt am Auftrag, wann ist es gesperrt (web/js/schrittloesen.js)
import * as L from '../web/js/schrittloesen.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const AU = { id: 'au', sch_s1: { art: 'instandsetzung', pos: 1, vorgang: 'e1', anlage: 'a1' }, sch_s2: { art: 'ibn', pos: 2 },
  vo_1: { datum: '2026-12-30', von: '08:00', bis: '09:00', techniker: 'Tom', vorgang: 'e1' }, vo_2: { datum: '2026-12-30', von: '09:00', bis: '', vorgang: 'e2' },
  be_1: { text: 'Kabel', vorgang: 'e1' }, no_1: { id: '1', art: 'intern', text: 'x', schritt: 'e1' }, no_2: { id: '2', art: 'frei', text: 'y' }, titel: 'e1' };
const vorher = JSON.stringify(AU), f = L.auftragFelder(AU, 'e1');
t(Object.keys(f).sort().join() === 'be_1,no_1,vo_1', 'nur Einträge dieses Schritts', Object.keys(f));
t(!('vorgang' in f.vo_1) && f.vo_1.techniker === 'Tom' && !('vorgang' in f.be_1) && f.be_1.text === 'Kabel' && !('schritt' in f.no_1) && f.no_1.text === 'x', 'Einträge bleiben, nur der Bezug entfällt', f);
t(JSON.stringify(AU) === vorher, 'Auftrag unverändert');
const s = L.streichen(AU, 's1'); t(s.sch_s1.weg === true && s.sch_s1.pos === 1 && Object.keys(s).length === 1 && !Object.keys(L.streichen(AU, 'e9')).length, 'Schritt gestrichen; Vorgang ohne Schritt: nichts', s);
const frei = { quelle: 'einsatz', v: { status: 'offen' } };
t(L.sperre(frei) === '', 'offener Einsatz: frei');
t(/abgeschlossen/i.test(L.sperre({ ...frei, v: { status: 'abgeschlossen' } })) && /abgeschlossen/i.test(L.sperre({ ...frei, v: { status: 'offen', rev_nr: 2 } })) && /abgeschlossen/i.test(L.sperre({ ...frei, v: { status: 'offen', rev: { nr: 2 } } })), 'abgeschlossen oder in Revision: gesperrt');
t(L.sperre({ quelle: 'pruefung', v: { status: 'laufend' } }) === '' && L.sperre({ quelle: 'pruefung', v: { status: 'abgebrochen' } }) !== '' && L.sperre({ quelle: 'pruefung', v: { status: 'abgebrochen' }, darfPruefung: true }) === '', 'abgebrochene Prüfung nur mit dem Recht zu löschen (wie server.py)');
t(/Dokument/.test(L.sperre({ ...frei, dokumente: 1 })) && /Dokumente/.test(L.sperre({ ...frei, dokumente: 2 })), 'Dokumente zuerst löschen');
t(L.sperre({ ...frei, buchungen: 2, dateien: 1 }) === '' && L.sperre({ ...frei, allein: true, buchungen: 1 }) !== '' && L.sperre({ ...frei, allein: true, dateien: 1 }) !== '' && L.sperre({ ...frei, allein: true }) === '', 'einziger Vorgang eines internen Auftrags: Gebuchtes sperrt, denn der Auftrag geht mit');
const D = { stufe: 1, fertig: false, intern: false, auftraege: true, quelle: 'einsatz', geplant: true };
t(L.darf(D) && !L.darf({ ...D, stufe: 0 }) && !L.darf({ ...D, fertig: true }), 'Büro ja; ohne Schreibrecht oder bei abgeschlossenem Auftrag nein');
t(!L.darf({ ...D, auftraege: false }) && L.darf({ ...D, auftraege: false, geplant: false }) && !L.darf({ ...D, auftraege: false, geplant: false, quelle: 'pruefung' }), 'Techniker: keinen Schritt des Büros, nur einen eigenen Einsatz');
t(L.darf({ ...D, intern: true, auftraege: false, geplant: false }) && !L.darf({ ...D, intern: true, quelle: 'pruefung' }), 'interner Auftrag: Einsatz ja, Prüfung wird abgebrochen');
console.log(`Schritt löschen: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
