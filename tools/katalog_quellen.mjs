// Quellen der Prüfpunkte bereinigen (Wunsch 11.12.2026): nur Normen und offizielle Dokumente (DIN, EN, VDE, VdS, AMEV, TAB, MLAR, EU-Richtlinien).
// Firmenformulare (Servex), Herstellerangaben, Fachbücher, Vorschläge und Webseiten entfallen; „Esser (DIN EN 14637)“ → „DIN EN 14637“.
// Aufruf: node tools/katalog_quellen.mjs   (schreibt web/katalog.json kompakt)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const DATEI = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'web', 'katalog.json');
const ERLAUBT = /^(DIN|EN|VDE|VdS|ISO|IEC|AMEV|TAB|MLAR|Maschinenrichtlinie)\b/;
export function bereinigen(q) {
  const out = [];
  for (let teil of String(q || '').split(' / ').map(x => x.trim()).filter(Boolean)) {
    const inner = /\(([^)]+)\)/.exec(teil)?.[1]?.trim();
    teil = teil.replace(/\s*\([^)]*\)/g, '').trim();
    if (!ERLAUBT.test(teil) && inner && ERLAUBT.test(inner)) teil = inner;
    if (!ERLAUBT.test(teil) && /^(Region|Schaumburg)\b/.test(teil) && out.at(-1)?.startsWith('TAB')) teil = 'TAB ' + (teil === 'Region' ? 'Region Hannover' : teil);
    if (!ERLAUBT.test(teil) && /^(G\.\d|\d)/.test(teil) && out.length) teil = out.at(-1).replace(/\s+\S+$/, '') + ' ' + teil;   // „DIN 14675-1 8.2 / G.1.5“
    if (ERLAUBT.test(teil) && !out.includes(teil)) out.push(teil);
  }
  return out.join(' / ');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const K = JSON.parse(fs.readFileSync(DATEI, 'utf8')); let n = 0, weg = 0;
  const geh = o => { if (Array.isArray(o)) o.forEach(geh); else if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (k === 'q' && typeof o[k] === 'string') { const b = bereinigen(o[k]); if (b !== o[k]) n++; if (b) o[k] = b; else { delete o[k]; weg++; } } else geh(o[k]); } };
  geh(K); fs.writeFileSync(DATEI, JSON.stringify(K)); console.log(`${n} Quellen geändert, davon ${weg} entfernt.`);
}
