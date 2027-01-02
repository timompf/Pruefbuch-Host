// Löschen im laufenden Auftrag, Löschantrag, Pflichtdokumente (30.12.2026): Regeln in web/js/loeschregeln.js und lib/loeschen.py müssen gleich entscheiden.
import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import * as L from '../web/js/loeschregeln.js'; import * as RR from '../web/js/rollenrechte.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = { au: { id: 'au', status: 'offen' }, zu: { id: 'zu', status: 'fertig' }, ar: { id: 'ar', archiv: true }, int: { id: 'int', intern: true }, int2: { id: 'int2', intern: true },
  e1: { id: 'e1', auftrag: 'au', status: 'abgeschlossen' }, e2: { id: 'e2', auftrag: 'zu', status: 'offen' }, w1: { id: 'w1', auftrag: 'int', status: 'laufend' }, w2: { id: 'w2', auftrag: 'int2', status: 'abgeschlossen' },
  frei: { id: 'frei', status: 'laufend' }, frei2: { id: 'frei2', status: 'abgeschlossen' }, d1: { id: 'd1', pruefung: 'w2' }, d2: { id: 'd2', auftrag: 'au' }, m1: { id: 'm1', vorgang: 'e2' }, m2: { id: 'm2', pruefung: 'frei' }, pl: { id: 'pl', auftrag: 'zu' }, an: { id: 'an' } };
const hol = id => D[id], fertig = a => !!a.archiv || a.status === 'fertig', phasen = id => Object.values(D).filter(x => x.auftrag === id && /^[ew]/.test(x.id));
const F = [['auftrag:au', 'laufend'], ['auftrag:zu', 'zu'], ['auftrag:ar', 'zu'], ['auftrag:int', 'laufend'], ['auftrag:int2', 'zu'], ['vorgang:e1', 'laufend'], ['vorgang:e2', 'zu'], ['vorgang:w1', 'laufend'], ['vorgang:w2', 'zu'],
  ['vorgang:frei', 'laufend'], ['vorgang:frei2', 'zu'], ['dokument:d1', 'zu'], ['dokument:d2', 'laufend'], ['mangel:m1', 'zu'], ['mangel:m2', 'laufend'], ['plan:pl', 'zu'], ['vorgang:unbekannt', ''], ['', ''], ['vorlage:logo', ''], ['lieferschein:nix', '']];
for (const [b, s] of F) { const r = L.stand(L.ortVon({ bezug: b }, hol), fertig, phasen); t(r === s, `Stand ${b}`, r); }
t(L.stand(L.ortVon(D.d1, hol), fertig, phasen) === 'zu' && L.stand(L.ortVon({ anlage: 'an' }, hol), fertig, phasen) === '', 'Stand eines Dokuments');
t(L.ortVon({ auftrag: 'alt', vorgang: 'v' }, i => ({ v: { id: 'v', auftrag: 'neu' }, alt: { id: 'alt' }, neu: { id: 'neu' } })[i]).auftrag.id === 'neu', 'Vorgang später einem anderen Auftrag zugeordnet: seine Unterlagen gehen mit');
const U = [['zu', { stand: 'zu', stufe: 3, recht: 'alle', eigen: true, pl: true, alt: true, antrag: true }], ['', { stand: 'laufend', stufe: 0, recht: 'alle', eigen: true }], ['loeschen', { stand: '', stufe: 1, alt: true, recht: 'keine' }], ['', { stand: '', stufe: 1, alt: false, recht: 'alle', eigen: true }],
  ['loeschen', { stand: 'laufend', stufe: 1, recht: 'alle' }], ['loeschen', { stand: 'laufend', stufe: 1, recht: 'eigene', eigen: true }], ['antrag', { stand: 'laufend', stufe: 1, recht: 'eigene' }], ['loeschen', { stand: 'laufend', stufe: 1, recht: 'keine', pl: true }],
  ['', { stand: 'laufend', stufe: 1, recht: 'keine', eigen: true }], ['loeschen', { stand: 'laufend', stufe: 1, recht: 'keine', eigen: true, antrag: true }], ['antrag', { stand: 'laufend', stufe: 1, recht: 'eigene', antrag: true }], ['', { stand: 'laufend', stufe: 1, recht: 'keine', alt: true }]];
for (const [s, x] of U) t(L.urteil(x) === s, 'Urteil ' + JSON.stringify(x), L.urteil(x));
// Pflichtdokumente
const AU = { id: 'au', dw_a: { art: 'abnahme', titel: 'Abnahme', schritt: 'e1' }, dw_b: { art: 'abnahme', titel: 'Abnahme neu', schritt: 'e1' }, dw_c: { art: 'uebergabe', titel: 'Übergabe', schritt: '' }, dw_d: null };
const DOK = [{ id: 'x1', art: 'abnahme', pruefung: 'e1' }, { id: 'x2', art: 'abnahme', pruefung: 'e2', fertig: '2026-12-30' }, { id: 'x3', art: 'uebergabe', auftrag: 'au', fertig: '2026-12-30' }];
const nam = r => r.map(x => x.titel).join();
t(nam(L.fehlendeProtokolle(AU, DOK)) === 'Abnahme neu', 'fehlt: nur einmal je Art und Schritt, Entwurf und anderer Schritt zählen nicht', L.fehlendeProtokolle(AU, DOK));
t(nam(L.fehlendeProtokolle(AU, [...DOK, { id: 'x4', art: 'abnahme', vorgang: 'e1', fertig: '2026-12-30' }])) === '' && nam(L.fehlendeProtokolle(null, DOK)) === '', 'erledigt, sobald ein fertiges da ist');
// Recht: Konto vor Rolle vor Auslieferung
const E = { Techniker: { anhaenge: 'alle' } };
t(RR.anhaengeRecht({ rolle: 'Techniker' }) === 'eigene' && RR.anhaengeRecht({ rolle: 'Projektleiter' }) === 'alle' && RR.anhaengeRecht({ rolle: 'Monteur' }) === 'eigene' && RR.anhaengeRecht({ rolle: 'Benutzer' }) === 'keine' && RR.anhaengeRecht({ rolle: 'Administrator', rechte: { anhaenge: 'keine' } }) === 'alle', 'Auslieferung je Rolle');
t(RR.anhaengeRecht({ rolle: 'Techniker' }, E) === 'alle' && RR.anhaengeRecht({ rolle: 'Techniker', rechte: { anhaenge: 'keine' } }, E) === 'keine' && RR.anhaengeRecht({ rolle: 'Techniker', rechte: { verw: ['dateien'] } }) === 'alle', 'Konto vor Rolle, Recht „dateien“ = alle');
t(RR.anhaengeRecht({ rolle: 'Techniker', rechte: { dok: ['dok_loeschen'] } }) === 'eigene' && RR.anhaengeRecht({ rolle: 'Techniker', rechte: { dok: ['dok_loeschen'] } }, null, true) === 'alle', 'Recht „Dokumente löschen“ gilt für Dokumente');
// Gleichstand mit Python
const py = JSON.parse(execFileSync('python3', ['-c', `
import sys, json; sys.path.insert(0, 'lib'); import loeschen as L
x = json.load(sys.stdin); D = x['D']; hol = D.get
fertig = lambda a: bool(a.get('archiv')) or a.get('status') == 'fertig'
ph = lambda i: [v for v in D.values() if v.get('auftrag') == i and v['id'][0] in 'ew']
print(json.dumps({'F': [L.stand(L.ort_von({'bezug': b}, hol), fertig, ph) for b, _ in x['F']], 'U': [L.urteil(**u) for _, u in x['U']], 'P': [[m['titel'] for m in L.fehlende_protokolle(x['AU'], d)] for d in x['DOK']], 'A': list(L.PROTOKOLL_ARTEN), 'T': L.PAPIERKORB_TAGE}))`],
  { cwd: fileURLToPath(new URL('..', import.meta.url)), input: JSON.stringify({ D, F, U, AU, DOK: [DOK, [...DOK, { id: 'x4', art: 'abnahme', vorgang: 'e1', fertig: '2026-12-30' }]] }), encoding: 'utf8' }));
t(py.F.join() === F.map(x => x[1]).join() && py.U.join() === U.map(x => x[0]).join() && JSON.stringify(py.P) === '[["Abnahme neu"],[]]', 'Python entscheidet gleich', py);
t(py.T.join() === L.PAPIERKORB_TAGE.join() && py.A.join() === L.PROTOKOLL_ARTEN.join(), 'Fristen und Protokollarten gleich');
t(!readFileSync(new URL('../web/js/loeschregeln.js', import.meta.url), 'utf8').includes('\nimport '), 'reines Modul ohne Imports');
console.log(`Löschregeln: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
