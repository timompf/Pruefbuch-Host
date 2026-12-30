// BMA Servicebuch – Kennzeichnung freiwilliger Felder (Vorgabe 30.12.2026): „*“ = Pflicht, „optional“ = darf leer bleiben, „leer: …“ = leer hat eine Bedeutung.
// Gilt in allen Fenstern von selbst (kern.js › dialog). „*“ und „leer: …“ setzt das Formular (pflicht bzw. optional: 'leer: …' in felder()), „optional“ ergänzt dieses Modul:
// ganz freiwillige Abschnitte einmal an der Überschrift, ganz freiwillige Fenster einmal oben. Abschalten an einer Stelle: data-ohneopt. Ohne Imports.
/** true: freiwillige Abschnitte und Fenster nur einmal kennzeichnen; false: „optional“ an jedem Feld */
export const EINMAL = true;
const zeichen = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const optMarke = (t = true) => ` <small class="opt">${zeichen(t === true ? 'optional' : t)}</small>`;
/** L = [{ abschnitt: Nummer | -1, frei }] in Reihenfolge (frei = weder Pflicht noch eigene Angabe) → { alle, abschnitte: [Nummern], felder: [Index] } */
export function einteilung(L, einmal = EINMAL) {
  const frei = L.map((x, i) => i).filter(i => L[i].frei);
  if (!einmal) return { alle: false, abschnitte: [], felder: frei };
  if (L.length > 1 && frei.length === L.length) return { alle: true, abschnitte: [], felder: [] };
  const A = [...new Set(L.map(x => x.abschnitt))].filter(a => a >= 0 && L.every(x => x.abschnitt !== a || x.frei));
  return { alle: false, abschnitte: A, felder: frei.filter(i => !A.includes(L[i].abschnitt)) };
}
const eigenText = b => / \*(\s|$)/.test(b.textContent) || !!b.querySelector('.opt');
/** Überschrift eines Abschnitts mit „*“: darin muss etwas gewählt sein */
const pflichtKopf = k => / \*(\s|$)/.test(k.textContent);
/** Kann das Feld leer bleiben? Auswahl ohne leeren Eintrag, Haken und Gesperrtes haben immer einen Wert */
const kannLeer = e => !e.disabled && !e.readOnly && !/^(checkbox|radio|range|color|button)$/.test(e.type) && !(e.tagName === 'SELECT' && ![...e.options].some(o => o.value === ''));
/** Felder von b kennzeichnen und bei Änderungen am Formular nachziehen */
export function kennzeichnen(b) {
  const lauf = () => {
    for (const m of b.querySelectorAll('[data-kennz]')) m.remove();
    const da = x => !x.closest('[hidden]'), K = [...b.querySelectorAll('h3, fieldset > legend')].filter(da), F = [];
    for (const f of b.querySelectorAll('.feld')) {
      if (!da(f) || f.closest('[data-ohneopt]')) continue;
      const E = [...f.querySelectorAll('input, select, textarea')].filter(e => e.closest('.feld') === f), name = f.querySelector(':scope > span, :scope > legend');
      if (!name || !name.textContent.trim() || !E.length) continue;
      const pf = E.some(e => e.required || e.getAttribute('aria-required') === 'true') || eigenText(name);
      if (!pf && !E.some(kannLeer)) continue;
      if (E.some(e => e.required) && !eigenText(name)) name.insertAdjacentHTML('beforeend', '<span data-kennz> *</span>');      // Pflichtfeld in eigenem HTML ohne „*“
      const fs = f.parentElement.closest('fieldset'), k = fs && b.contains(fs) ? fs.querySelector(':scope > legend') : K.filter(h => h.tagName === 'H3' && h.compareDocumentPosition(f) & 4).at(-1);
      F.push({ name, abschnitt: k && !pflichtKopf(k) ? K.indexOf(k) : -1, frei: !pf });
    }
    // Pflicht am Abschnitt (Auswahl aus Kacheln oder Haken): das Fenster ist dann nicht „ganz freiwillig“
    const T = einteilung([...F.map(x => ({ abschnitt: x.abschnitt, frei: x.frei })), ...(K.some(pflichtKopf) ? [{ abschnitt: -1, frei: false }] : [])]), marke = x => { if (!eigenText(x)) { const n = x.querySelector(':scope > .kf-marke'); (n || x).insertAdjacentHTML(n ? 'beforebegin' : 'beforeend', `<span data-kennz>${optMarke()}</span>`); } };
    if (T.alle) { let e = F[0].name; while (e.parentElement !== b) e = e.parentElement; e.insertAdjacentHTML('beforebegin', '<p class="opt opt-alle" data-kennz>Alle Angaben sind optional.</p>'); }
    for (const a of T.abschnitte) marke(K[a]);
    for (const i of T.felder) marke(F[i].name);
  };
  const W = new MutationObserver(() => { lauf(); W.takeRecords(); });
  lauf(); W.observe(b, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'required', 'disabled'] });
}
