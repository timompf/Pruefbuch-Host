// Fremde Bausteine der Bauabläufe stehen mit Prüfsumme da (30.12.2026): jede GitHub-Aktion mit der vollen Kennung ihres Standes (40 Zeichen)
// und der Version als Kommentar, das Docker-Grundabbild mit seinem sha256-Wert. Neue Versionen schlägt Dependabot vor (.github/dependabot.yml).
// Aufruf: node tests/lieferkette_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const lies = p => fs.readFileSync(path.join(BASIS, p), 'utf8');
const WF = fs.readdirSync(path.join(BASIS, '.github/workflows')).filter(f => /\.ya?ml$/.test(f));
t(WF.length > 0, 'Bauabläufe gefunden');
let n = 0;
for (const f of WF) lies('.github/workflows/' + f).split('\n').forEach((z, i) => {
  const m = z.match(/^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/); if (!m || m[1].startsWith('./')) return;
  n++;
  t(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/.test(m[1]), `${f}:${i + 1}: Aktion mit voller Kennung statt Versionsmarke`, m[1]);
  t(/#\s*v\d+(\.\d+){0,2}\b/.test(m[2]), `${f}:${i + 1}: Version als Kommentar dahinter`, z.trim());
});
t(n > 0, 'fremde Aktionen gefunden', n);
const von = lies('Dockerfile').split('\n').filter(z => /^FROM\s/.test(z));
t(von.length > 0 && von.every(z => /^FROM\s+\S+@sha256:[0-9a-f]{64}(\s|$)/.test(z)), 'Dockerfile: Grundabbild mit sha256-Wert', von);
let db = ''; try { db = lies('.github/dependabot.yml'); } catch { /* fehlt */ }
t(/package-ecosystem:\s*"?github-actions"?/.test(db) && /package-ecosystem:\s*"?docker"?/.test(db), 'Dependabot schlägt neue Versionen der Aktionen und des Grundabbilds vor');
console.log(`Lieferkette: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
