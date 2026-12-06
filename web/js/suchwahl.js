// BMA Servicebuch – Auswahl von Kunde, Objekt oder Anlage über ein Suchfenster (seit 1.5.4 statt langer Auswahllisten, auch in der App).
// wahlFeld() liefert das Feld (verstecktes Eingabefeld mit der Kennung, Anzeige, Knopf „… auswählen“); waehle() öffnet das Suchfenster.
import { A, $, esc, klein, dialog, sortDe } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';

const NAME = { anlage: 'Anlage', kunde: 'Kunde', objekt: 'Objekt' };
const MAX = 50;

/** Einträge einer Art als { id, titel, unter, such } (unter: zweite Zeile, such: Text für die Suche) */
function eintraege(art, kunde = '') {
  if (art === 'kunde') return liste('kunde').map(k => ({ id: k.id, titel: k.name || '–', unter: [k.nr, F.anschrift(k)].filter(Boolean).join(' · '), such: [k.name, k.nr, ...(k.nrs || []), F.anschrift(k)].join(' ') }));
  if (art === 'objekt') return liste('objekt', o => !kunde || o.kunde === kunde).map(o => { const k = hol(o.kunde); return { id: o.id, titel: o.name || '–', unter: [kunde ? '' : k?.name, F.anschrift(o)].filter(Boolean).join(' · '), such: [o.name, F.anschrift(o), k?.name, k?.nr].join(' ') }; });
  return F.anlagen().filter(a => !kunde || a.kunde === kunde).map(a => { const o = hol(a.objekt), k = hol(a.kunde); return { id: a.id, titel: k?.name || '–', unter: [o?.name, F.anschrift(o), a.bez || F.typName(a.typ), a.anr].filter(Boolean).join(' · '), such: [k?.name, k?.nr, o?.name, F.anschrift(o), a.bez, F.typName(a.typ), a.anr, a.techniker].join(' ') }; });
}
export function text(art, id) {
  const x = id && hol(id); if (!x) return '';
  return art === 'anlage' ? F.anlageTitel(x) : art === 'objekt' ? [x.name, F.anschrift(x)].filter(Boolean).join(' – ') : [x.name, x.nr ? `(${x.nr})` : ''].filter(Boolean).join(' ');
}

/** Suchfenster öffnen → Kennung des gewählten Eintrags oder null */
export async function waehle(art, { titel = '', kunde = '' } = {}) {
  const E = eintraege(art, kunde).map(e => ({ ...e, such: klein(e.such) })).sort((a, b) => sortDe(a.titel + a.unter, b.titel + b.unter));
  const zeichne = d => {
    const w = klein($('#sw-suche', d).value).split(/\s+/).filter(Boolean), T = E.filter(e => w.every(x => e.such.includes(x)));
    $('#sw-treffer', d).innerHTML = T.length ? T.slice(0, MAX).map(e => `<button class="sw-treffer" value="${esc(e.id)}"><b>${esc(e.titel)}</b><small>${esc(e.unter)}</small></button>`).join('')
      + (T.length > MAX ? `<p class="mut sw-mehr">${T.length - MAX} weitere Treffer – bitte die Suche eingrenzen.</p>` : '')
      : `<p class="leer sw-leer">${E.length ? 'Kein Treffer. Suche nach Name, Kundennummer, Ort oder Anlage.' : `Noch nichts angelegt.`}</p>`;
  };
  const r = await dialog(titel || `${NAME[art]} auswählen`, `<input type="search" id="sw-suche" placeholder="Suchen: Name, Kundennummer, Ort, Anlage …" aria-label="Suchen" autocomplete="off" enterkeyhint="search">
    <div id="sw-treffer" class="sw-liste" aria-live="polite"></div>`, { knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button>' }, d => {
    d.classList.add('sw-dialog'); zeichne(d);
    $('#sw-suche', d).addEventListener('input', () => zeichne(d));
    $('#sw-suche', d).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const t = d.querySelectorAll('.sw-treffer'); if (t.length === 1) t[0].click(); } });
    if (matchMedia('(min-width:701px)').matches) $('#sw-suche', d).focus();      // am Handy erst beim Antippen (Tastatur)
  });
  return r && r !== true ? r : null;
}

/** Feld mit Suchfenster: verstecktes Eingabefeld (id, Wert = Kennung; data-c = Aktion bei Änderung), Anzeige und Knöpfe.
 *  leer: Text ohne Auswahl (dann lässt sich die Auswahl auch wieder leeren); kunde: Objekte/Anlagen nur dieses Kunden */
export function wahlFeld(id, art, wert = '', { leer = '', aktion = '', kunde = '', pflicht = false, knopf = '' } = {}) {
  return `<div class="suchwahl" data-art="${art}" data-kunde="${esc(kunde)}" data-leer="${esc(leer)}"><input type="hidden" id="${id}" value="${esc(wert || '')}"${aktion ? ` data-c="${aktion}"` : ''}${pflicht ? ' data-pflicht="1"' : ''}>
    <span class="sw-anzeige ${wert ? '' : 'mut'}">${esc(text(art, wert) || leer || 'nichts gewählt')}</span>
    <button type="button" class="b" data-a="swWahl">${esc(knopf || NAME[art] + ' auswählen')}</button><button type="button" class="b mini" data-a="swLeer" aria-label="Auswahl aufheben" ${wert && leer ? '' : 'hidden'}>✕</button></div>`;
}
/** Auswahl eines Feldes setzen (auch von außen, z. B. beim Wechsel des Kunden) */
export function setze(feld, id) {
  const i = $('input', feld), art = feld.dataset.art;
  i.value = id || ''; const a = $('.sw-anzeige', feld); a.textContent = text(art, id) || feld.dataset.leer || 'nichts gewählt'; a.classList.toggle('mut', !id);
  $('[data-a="swLeer"]', feld).hidden = !(id && feld.dataset.leer);
  i.dispatchEvent(new Event('change', { bubbles: true }));
}
A.swWahl = async el => { const f = el.closest('.suchwahl'), id = await waehle(f.dataset.art, { kunde: f.dataset.kunde }); if (id) setze(f, id); };
A.swLeer = el => setze(el.closest('.suchwahl'), '');
