// Katalog der Inbetriebnahme (Spec 1.7, A9): Struktur, eindeutige IDs, Streichliste gültig; nach Freigabe: keine gestrichenen IDs
// und keine doppelten Texte mehr. Aufruf: node tests/katalog_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const K = JSON.parse(fs.readFileSync(BASIS + '/web/katalog.json', 'utf8')), L = JSON.parse(fs.readFileSync(BASIS + '/docs/superpowers/specs/katalog-streichliste.json', 'utf8'));
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-zäöüß0-9]+/g, ' ').trim();
for (const [typ, T] of Object.entries(K.ibn)) {
  t(typeof T.form === 'string' && Array.isArray(T.kopf) && Array.isArray(T.abschnitte), `${typ}: Struktur form/kopf/abschnitte`);
  const ids = new Set(); let doppelt = [];
  for (const s of T.abschnitte) { t(s.id && s.t && Array.isArray(s.p), `${typ}/${s.id}: Abschnitt gültig`); for (const x of s.p) { const k = s.id + '|' + x[0]; if (ids.has(k)) doppelt.push(k); ids.add(k); t(Array.isArray(x) && x[0] && x[1] && x[2], `${typ}/${k}: Punkt gültig`); } }
  t(!doppelt.length, `${typ}: IDs je Abschnitt eindeutig`, doppelt);
  for (const e of L.typen[typ] || []) t(L.freigegeben ? !ids.has(e.abschnitt + '|' + e.id) : ids.has(e.abschnitt + '|' + e.id), `${typ}: Streich-ID ${e.abschnitt}|${e.id} ${L.freigegeben ? 'entfernt' : 'vorhanden (noch nicht freigegeben)'}`);
  if (L.freigegeben) { const tx = new Map(); for (const s of T.abschnitte) for (const x of s.p) { const n = String(x[1]).toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim(); t(!tx.has(n), `${typ}: Text doppelt „${x[1]}“`, tx.get(n)); tx.set(n, s.id + '|' + x[0]); } }
}
t(typeof L.freigegeben === 'boolean' && (L.freigegeben ? /freigegeben am/.test(L.hinweis) : /nicht freigegeben/.test(L.hinweis)), 'Streichliste trägt Freigabestand und Vermerk', L.hinweis);
// Freigabe 10.12.2026: Anzahlpunkte je Meldertyp bleiben (aus der Matrix oder von Hand), Schallpunkte bleiben (Reiter Schallmessung, aus den Messungen)
const hat = (typ, ab, id) => K.ibn[typ].abschnitte.some(s => s.id === ab && s.p.some(x => x[0] === id));
t(['m08', 'm10', 'm17'].every(id => hat('BMA', 'melder', id)) && ['m02', 'm09'].every(id => hat('EMA', 'melder', id)), 'Anzahlpunkte je Meldertyp bleiben im Katalog');
t(['a02', 'a03', 'a04'].every(id => hat('BMA', 'alarm', id)) && ['sm1', 'sm4', 'sm6'].every(id => hat('SAA', 'mess', id)), 'Schallpunkte bleiben im Katalog');
t(!Object.values(L.typen).flat().some(e => /Anzahlpunkt|Schallpegel/.test(e.grund)), 'Streichliste ohne Anzahl- und Schallpunkte');
// Checkliste „Abnahme & Aufschaltung“ (Spec 2026-12-11, A4): die vier organisatorischen Abschnitte sind markiert
{ const CK = ['unterlagen', 'aufschaltung', 'uebergabe', 'doku'];
  for (const [typ, v] of Object.entries(K.ibn)) for (const s of v.abschnitte) t(!!s.checkliste === CK.includes(s.id), `${typ}/${s.id}: Merkmal checkliste ${CK.includes(s.id)}`);
  t(CK.every(id => K.ibn.BMA.abschnitte.some(s => s.id === id && s.checkliste)), 'BMA hat alle vier Checklisten-Abschnitte'); }
// Quellen nur aus Normen und offiziellen Dokumenten (Wunsch 11.12.2026): keine Firmenformulare, Hersteller, Webseiten, Fachbücher
{ const ERLAUBT = /^(DIN|EN|VDE|VdS|ISO|IEC|AMEV|TAB|MLAR|Maschinenrichtlinie)\b/, Q = [];
  const geh = o => { if (Array.isArray(o)) o.forEach(geh); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'q') Q.push(v); geh(v); } };
  geh(K);
  const schlecht = Q.filter(q => typeof q !== 'string' || !q.trim() || q.split(' / ').some(x => !ERLAUBT.test(x.trim())));
  t(!schlecht.length, 'Quellen nur Normen/offizielle Dokumente', [...new Set(schlecht)].slice(0, 12));
  t(Q.includes('DIN 14675-1 8.3') && Q.includes('DIN EN 14637'), 'Normquellen bleiben erhalten (auch aus „Esser (DIN EN 14637)“)'); }
console.log(`Katalog: ${ok} bestanden, ${nok} fehlgeschlagen${L.freigegeben ? '' : ' (Streichliste wartet auf Freigabe)'}`); process.exit(nok ? 1 : 0);
