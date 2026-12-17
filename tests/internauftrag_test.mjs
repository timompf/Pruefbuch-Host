// Interner Auftrag je Vorgang (Lastenheft 16.12.2026, Task 1.4a). Aufruf: node tests/internauftrag_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const I = await import(pathToFileURL(BASIS + '/web/js/internauftrag.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
// Vergleich mit der bisherigen Funktion aus einsatz.js (Stand vor dem Umzug, hier nachgebaut aus git: isoWoche + Zählung)
const altIso = datum => { const d = new Date(datum + 'T12:00:00'); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const j = d.getFullYear(), e = new Date(j, 0, 4, 12); e.setDate(e.getDate() + 3 - (e.getDay() + 6) % 7); return [j, 1 + Math.round((d - e) / 604800000)]; };
const alt = (datum, block, L) => { const [j, w] = altIso(datum), vor = `IA${String(j).slice(2)}${String(w).padStart(2, '0')}`, basis = block * 1000; const n = L.filter(x => x.startsWith(vor)).map(x => +x.slice(6)).filter(z => z > basis && z < basis + 1000); return vor + String(Math.max(basis, ...n) + 1).padStart(4, '0'); };
const n1 = I.internNummer('2026-12-16', 1, []);
t(n1.startsWith('IA2651') && n1 === 'IA26511001', 'Format IA + JJ + KW + nnnn im Block des Geräts', n1);
t(['2026-12-16', '2027-01-01', '2025-12-29'].every(d => I.internNummer(d, 3, []) === alt(d, 3, [])), 'gleich der bisherigen Funktion (drei Datumswerte, auch Jahreswechsel)');
t(I.internNummer('2026-12-16', 1, [n1]) === 'IA26511002' && I.internNummer('2026-12-16', 2, [n1]) === 'IA26512001', 'zweiter Aufruf: laufende Nummer +1, anderer Block unabhängig');
t(I.internNummer('2026-12-16', 1, ['IA26511005', 'IA26501009', 'A-12']) === 'IA26511006', 'nur Nummern derselben Woche und desselben Blocks zählen');
const au = I.internerAuftrag({ art: 'wartung', titel: 'Q4', anlage: 'a1', datum: '2026-12-16' }, n1, 'offen');
t(au.intern === true && au.titel === 'Wartung: Q4' && au.nummer === n1 && au.anlage === 'a1' && au.datum === '2026-12-16' && au.status === 'offen', 'internerAuftrag: intern, Titel „Wartung: Q4“', au);
t(I.internerAuftrag({ art: 'aenderung', titel: '' }, 'x').titel === 'Anlagenänderung', 'Anlagenänderung ohne Titel');
{ const I0 = { id: 'ia', intern: true, vo_1: { datum: '2026-12-16', von: '08:00' }, no_x: { text: 'n' }, positionen: [{ pid: 'p1', artikel: 'Akku' }], material: 'Kabel' };
  const Z0 = { id: 'au', nummer: 'A-1', vo_2: { datum: '2026-12-15' }, positionen: [{ pid: 'p0', artikel: 'Melder' }], status: 'offen' };
  const r = I.zuordnen(I0, Z0);
  t(r.ziel.vo_1 && r.ziel.no_x && !r.ziel.vo_2 && r.ziel.positionen.map(x => x.pid).join() === 'p0,p1' && r.ziel.material === 'Kabel' && r.intern.zusammengefuehrt === 'au', 'zuordnen: Zeiten, Notizen, Positionen und Material gehen zum echten Auftrag, der interne wird zusammengeführt', r);
  t(I.AN_AUFTRAG.includes('pruefung') && I.AN_AUFTRAG.includes('buchung'), 'AN_AUFTRAG nennt Prüfungen und Buchungen'); }
const ein = fs.readFileSync(BASIS + '/web/js/einsatz.js', 'utf8');
t(/from '\.\/internauftrag\.js'/.test(ein) && !/^export function isoWoche/m.test(ein), 'einsatz.js nutzt das gemeinsame Modul (keine zweite Zählung)');
console.log(`Interner Auftrag: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
