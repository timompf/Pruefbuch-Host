// BMA Servicebuch – Kennzeichnung freiwilliger Felder (Vorgabe 30.12.2026): „*“ = Pflicht, „optional“ = darf leer bleiben, „leer: …“ = leer hat eine Bedeutung.
// Gilt in allen Fenstern von selbst (kern.js › dialog). „*“ und „leer: …“ setzt das Formular (pflicht bzw. optional: 'leer: …' in felder()), „optional“ ergänzt dieses Modul
// an jedem Feld, das leer bleiben darf (Entscheidung 30.12.2026: am Feld, nicht gesammelt an der Überschrift). Abschalten an einer Stelle: data-ohneopt. Ohne Imports.
const zeichen = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const optMarke = (t = true) => ` <small class="opt">${zeichen(t === true ? 'optional' : t)}</small>`;
const eigenText = b => / \*(\s|$)/.test(b.textContent) || !!b.querySelector('.opt');
/** Kann das Feld leer bleiben? Auswahl ohne leeren Eintrag, Haken und Gesperrtes haben immer einen Wert */
const kannLeer = e => !e.disabled && !e.readOnly && !/^(checkbox|radio|range|color|button)$/.test(e.type) && !(e.tagName === 'SELECT' && ![...e.options].some(o => o.value === ''));
/** Felder von b kennzeichnen und bei Änderungen am Formular nachziehen */
export function kennzeichnen(b) {
  const lauf = () => {
    for (const m of b.querySelectorAll('[data-kennz]')) m.remove();
    for (const f of b.querySelectorAll('.feld')) {
      if (f.closest('[hidden], [data-ohneopt]')) continue;
      const E = [...f.querySelectorAll('input, select, textarea')].filter(e => e.closest('.feld') === f), name = f.querySelector(':scope > span, :scope > legend');
      if (!name || !name.textContent.trim() || !E.length) continue;
      if (eigenText(name)) continue;
      const pf = E.some(e => e.required || e.getAttribute('aria-required') === 'true'); if (!pf && !E.some(kannLeer)) continue;
      const n = name.querySelector(':scope > .kf-marke');
      (n || name).insertAdjacentHTML(n ? 'beforebegin' : 'beforeend', `<span data-kennz>${pf ? ' *' : optMarke()}</span>`);
    }
  };
  const W = new MutationObserver(() => { lauf(); W.takeRecords(); });
  lauf(); W.observe(b, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'required', 'disabled'] });
}
