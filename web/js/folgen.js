// BMA Servicebuch – Folgen einer Aktion knapp darstellen (Auftrag 29.12.2026): je Zeile ein Zeichen, ein Stichwort und eine kurze Angabe
// statt ausformulierter Sätze. Für „Das passiert“ und Rückfragen (kern.js frage). Rein, ohne Imports.
// Sprachregeln (Prüfung auf Verständlichkeit, 29.12.2026): Das Stichwort sagt, was geschieht („Wird übertragen“, „Bleibt gleich“), die Angabe nennt die Sache;
// beides zusammen muss ohne Vorwissen verständlich sein. Jeder Punkt hat eine eigene Zeile, der Zusatz steht gedämpft darunter: Übersicht geht vor
// Fensterhöhe (Vorgabe 29.12.2026).
// Reihenfolge = zeitlich: vorher zu erledigen – was geschieht (bei festem Ablauf nummeriert: schritt) – danach zu beachten.
// Zeile: [art, stichwort, angabe | [angaben], zusatz] – Zusatz = Grund, Einzelheit oder wo es steht; leere Zeilen (null, false, ohne Stichwort) entfallen.
export const ARTEN = { vorher: '!', geht: '→', plus: '+', anders: '↻', bleibt: '=', weg: '−', ok: '✓', achtung: '!' };
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** lange Liste für einzelne Zeilen kürzen: höchstens n + 1 Zeilen, nie „und 1 weitere“ */
export const zeilenListe = (L, n = 5) => L.length <= n + 1 ? L : [...L.slice(0, n), `und ${L.length - n} weitere`];
const voll = w => Array.isArray(w) ? w.some(Boolean) : !!w;
/** Namen aufzählen, ab fünf gekürzt */
export const namen = (L, n = 3) => L.length <= n + 1 ? L.join(', ') : `${L.slice(0, n).join(', ')} und ${L.length - n} weitere`;
/** gleiches Stichwort zusammenfassen, „vorher“ nach oben, Warnungen ans Ende → [{ art, kopf, werte: [{ wert, mehr }] }] */
export function ordnen(Z) {
  const M = new Map();
  for (const z of Z || []) {
    if (!z || !z[1] || (z.length > 2 && !voll(z[2]) && !z[3])) continue;
    const [art, kopf, wert = '', mehr = ''] = z, k = art + '|' + kopf;
    if (!M.has(k)) M.set(k, { art, kopf, werte: [] });
    if (voll(wert) || mehr) M.get(k).werte.push({ wert, mehr });
  }
  const L = [...M.values()], rang = z => z.art === 'vorher' ? 0 : z.art === 'achtung' ? 2 : 1;
  return L.sort((a, b) => rang(a) - rang(b));
}
export function folgenHtml(Z, id = '') {
  const L = ordnen(Z); if (!L.length) return ''; let nr = 0;
  return `<ul class="folgen"${id ? ` id="${esc(id)}"` : ''}>${L.map(z => `<li class="fo-${esc(z.art)}"><span class="fo-z" aria-hidden="true">${z.art === 'schritt' ? ++nr : ARTEN[z.art] || '·'}</span><b>${esc(z.kopf)}</b><span class="fo-w">${z.werte.map(w => { const W = [w.wert].flat().filter(Boolean); if (!W.length) W.push(''); return W.map((t, i) => `<span>${esc(t)}${w.mehr && i === W.length - 1 ? ` <small>${esc(w.mehr)}</small>` : ''}</span>`).join(''); }).join('')}</span></li>`).join('')}</ul>`;
}
/** dieselben Zeilen als Text */
export const folgenText = Z => ordnen(Z).flatMap(z => z.werte.length ? z.werte.map(w => `${z.kopf}: ${[w.wert].flat().filter(Boolean).join(', ').replace(':, ', ': ')}${w.mehr ? ` (${w.mehr})` : ''}`) : [z.kopf]);
