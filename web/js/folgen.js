// BMA Servicebuch – Folgen einer Aktion knapp darstellen (Auftrag 29.12.2026): je Zeile ein Zeichen, ein Stichwort und eine kurze Angabe
// statt ausformulierter Sätze. Für „Das passiert“ und Rückfragen (kern.js frage). Rein, ohne Imports.
// Zeile: [art, stichwort, angabe, zusatz] – zusatz steht klein dahinter (z. B. Namen); leere Zeilen (null, false, ohne Stichwort) entfallen.
export const ARTEN = { geht: '→', plus: '+', anders: '↻', bleibt: '=', weg: '−', ok: '✓', achtung: '!' };
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Namen aufzählen, ab fünf gekürzt */
export const namen = (L, n = 3) => L.length <= n + 1 ? L.join(', ') : `${L.slice(0, n).join(', ')} und ${L.length - n} weitere`;
/** gleiches Stichwort zusammenfassen, Warnungen ans Ende → [{ art, kopf, werte: [{ wert, mehr }] }] */
export function ordnen(Z) {
  const M = new Map();
  for (const z of Z || []) {
    if (!z || !z[1] || (z.length > 2 && !z[2] && !z[3])) continue;
    const [art, kopf, wert = '', mehr = ''] = z, k = art + '|' + kopf;
    if (!M.has(k)) M.set(k, { art, kopf, werte: [] });
    if (wert || mehr) M.get(k).werte.push({ wert, mehr });
  }
  const L = [...M.values()]; return [...L.filter(z => z.art !== 'achtung'), ...L.filter(z => z.art === 'achtung')];
}
export function folgenHtml(Z, id = '') {
  const L = ordnen(Z); if (!L.length) return '';
  return `<ul class="folgen"${id ? ` id="${esc(id)}"` : ''}>${L.map(z => `<li class="fo-${esc(z.art)}"><span class="fo-z" aria-hidden="true">${ARTEN[z.art] || '·'}</span><b>${esc(z.kopf)}</b><span class="fo-w">${z.werte.map(w => `<span>${esc(w.wert)}${w.mehr ? ` <small>${esc(w.mehr)}</small>` : ''}</span>`).join('')}</span></li>`).join('')}</ul>`;
}
/** dieselben Zeilen als Text */
export const folgenText = Z => ordnen(Z).flatMap(z => z.werte.length ? z.werte.map(w => `${z.kopf}: ${w.wert}${w.mehr ? ` (${w.mehr})` : ''}`) : [z.kopf]);
