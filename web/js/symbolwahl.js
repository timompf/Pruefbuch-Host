// BMA Servicebuch – Auswahlfenster für Symbole (Liste vom 12.12.2026): alle Symbole als Bild, nach Gruppen, mit Suche.
// Ein Knopf <button data-symwahl="<id der Auswahlliste>"> öffnet das Fenster; gewählt wird nur, was die Liste anbietet.
import { $, $$, esc, dialog, feldSetzen } from './kern.js';
import { hol } from './speicher.js';
import * as F from './fach.js';
import * as P from './plaene.js';

/** Gruppen für Auswahllisten: [{ name, werte: [[kürzel, 'KÜRZEL – Bezeichnung']] }] */
/** Gruppen der sichtbaren Symbole in der Ordnung aus Einstellungen › Listen & Symbole › Plansymbole (sonst Vorgabe) */
export const symbolGruppen = () => P.symbolGruppen(F.MELDERTYPEN, hol('listen')?.symbole || null);
export const symbolListe = () => symbolGruppen().map(g => ({ ...g, werte: g.werte.map(([k, t]) => [k, `${k} – ${t}`]) }));
/** Fenster öffnen → Kürzel oder null; nur: Menge erlaubter Kürzel (sonst alle) */
export async function symbolWaehlen(aktuell = '', nur = null) {
  const G = symbolGruppen().map(g => ({ ...g, werte: g.werte.filter(x => !nur || nur.has(x[0])) })).filter(g => g.werte.length);
  const r = await dialog('Symbol wählen', `<input type="search" id="sw-suche" placeholder="Suchen: Kürzel oder Bezeichnung" aria-label="Symbole durchsuchen">
    ${G.map(g => `<section class="symgruppe"><h3>${esc(g.name)}</h3><div class="symraster">${g.werte.map(([k, t]) => `<button class="symkachel${k === aktuell ? ' aktiv' : ''}" value="sym:${esc(k)}" data-text="${esc((k + ' ' + t).toLowerCase())}" title="${esc(t)}"><svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">${P.symbolFuer(k)}</svg><b>${esc(k)}</b><small>${esc(t)}</small></button>`).join('')}</div></section>`).join('')}
    <p class="leer" id="sw-leer" hidden>Kein Symbol gefunden.</p>`, { breit: true, knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button>' }, d => {
    d.classList.add('symwahl');
    $('#sw-suche', d).addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase(); let n = 0;
      for (const s of $$('.symgruppe', d)) { let m = 0; for (const b of $$('.symkachel', s)) { const z = !q || b.dataset.text.includes(q); b.hidden = !z; if (z) m++; } s.hidden = !m; n += m; }
      $('#sw-leer', d).hidden = n > 0;
    });
    $('#sw-suche', d).addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
  });
  return typeof r === 'string' && r.startsWith('sym:') ? r.slice(4) : null;
}
if (typeof document !== 'undefined') document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-symwahl]'); if (!b) return;
  const sel = document.getElementById(b.dataset.symwahl); if (!sel) return;
  const nur = sel.tagName === 'SELECT' ? new Set([...sel.options].map(o => o.value).filter(Boolean)) : null;
  const k = await symbolWaehlen(sel.value, nur); if (!k) return;
  feldSetzen(sel, k); sel.dispatchEvent(new Event('change', { bubbles: true }));
});
