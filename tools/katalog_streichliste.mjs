// Streichliste für web/katalog.json (Spec 1.7) erzeugen bzw. nach Freigabe anwenden.
//   node tools/katalog_streichliste.mjs erzeugen   → docs/superpowers/specs/katalog-streichliste.{json,md} (freigegeben: false)
//   node tools/katalog_streichliste.mjs anwenden   → entfernt die freigegebenen IDs aus web/katalog.json (nur wenn freigegeben: true)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const KF = BASIS + '/web/katalog.json', JF = BASIS + '/docs/superpowers/specs/katalog-streichliste.json', MF = BASIS + '/docs/superpowers/specs/katalog-streichliste.md';
const norm = t => String(t || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-zäöüß0-9]+/g, ' ').trim();
const K = JSON.parse(fs.readFileSync(KF, 'utf8'));
if (process.argv[2] === 'anwenden') {
  const L = JSON.parse(fs.readFileSync(JF, 'utf8'));
  if (!L.freigegeben) { console.error('Die Streichliste ist noch nicht freigegeben (freigegeben: false).'); process.exit(1); }
  let n = 0;
  for (const [typ, E] of Object.entries(L.typen)) { const T = K.ibn[typ]; if (!T) continue; const weg = new Set(E.map(e => e.abschnitt + '|' + e.id));
    for (const s of T.abschnitte) { const v = s.p.length; s.p = s.p.filter(x => !weg.has(s.id + '|' + x[0])); n += v - s.p.length; }
    T.abschnitte = T.abschnitte.filter(s => s.p.length || s.liste); }
  fs.writeFileSync(KF, JSON.stringify(K, null, 1)); console.log(`${n} Prüfpunkte entfernt.`); process.exit(0);
}
const out = { freigegeben: false, hinweis: 'Fachlich noch nicht freigegeben – die Endfassung nimmt der Auftraggeber ab (Spec 1.7).', typen: {} };
const MELDERTYPEN = new Set(['BMA', 'EMA']);
for (const [typ, T] of Object.entries(K.ibn)) {
  const E = [], netz = T.abschnitte.find(s => s.liste === 'netzteile'), netzTexte = new Set((netz?.p || []).map(x => norm(x[1])));
  const add = (s, x, grund, ziel) => { if (!E.some(e => e.abschnitt === s.id && e.id === x[0])) E.push({ abschnitt: s.id, id: x[0], text: x[1], grund, ziel }); };
  for (const s of T.abschnitte) for (const x of s.p) {
    const t = norm(x[1]);
    if (s.id === 'energie' && (netzTexte.has(t) || [...netzTexte].some(n => n.slice(0, 35) === t.slice(0, 35)))) add(s, x, 'doppelt zu „' + netz.t + '“', 'Netzteile und Akkus');
    if (/schallpegel|schallmessung durchgef|schallmessprotokoll|\bdb\b|stipa/.test(t) && !s.liste) add(s, x, 'Schallpegel/Sprachverständlichkeit', 'Reiter Schallmessung (Messung)');
    if (MELDERTYPEN.has(typ) && s.id === 'melder' && x[2] === 'a') add(s, x, 'Anzahlpunkt je Meldertyp', 'Melder-Matrix (Anzahl abgeleitet)');
    if (/reihenfolge der ausl/.test(t)) add(s, x, 'Reihenfolge mit Ereignisspeicher', 'Kontrollliste (Abgleich)');
    if (s.id === 'doku' && /(verzeichnis|blockschaltbild|übersicht ansteuerungen|dokumentation) erstellt/.test(t)) add(s, x, 'Dokument erstellt', 'Reiter Dokumentation');
    if (s.id === 'doku' && /verteilerpläne erstellt/.test(t) && T.abschnitte.some(y => y.id === 'kabel' && y.p.some(z => norm(z[1]) === t))) add(s, x, 'doppelt zu „Kabelnetz“', 'Kabelnetz');
    if (s.id === 'uebergabe' && /^unterweisung durchgef|^unterwiesene personen|prüfsachverständ/.test(t)) add(s, x, 'durch verknüpften Vorgang belegt', 'Vorgänge Unterweisung / Abnahme / SV');
  }
  out.typen[typ] = E;
}
fs.writeFileSync(JF, JSON.stringify(out, null, 1));
let md = `# Streichliste Katalog Inbetriebnahme (Spec 1.7)\n\nStand: erzeugt aus \`web/katalog.json\`. **Status: zur Freigabe – noch nicht angewendet.**\n\nNach der Freigabe: in \`katalog-streichliste.json\` \`"freigegeben": true\` setzen (einzelne Zeilen vorher löschen, wenn sie bleiben sollen) und \`node tools/katalog_streichliste.mjs anwenden\` ausführen. \`node tests/katalog_test.mjs\` prüft danach, dass keine gestrichene ID und keine doppelten Texte mehr vorhanden sind.\n\n`;
for (const [typ, E] of Object.entries(out.typen)) { md += `## ${typ} (${E.length})\n\n| Abschnitt | ID | Text | Grund | Ziel |\n|---|---|---|---|---|\n` + E.map(e => `| ${e.abschnitt} | ${e.id} | ${e.text.replace(/\|/g, '/')} | ${e.grund} | ${e.ziel} |`).join('\n') + '\n\n'; }
fs.writeFileSync(MF, md); console.log(Object.entries(out.typen).map(([t, E]) => `${t}: ${E.length}`).join(', '));
