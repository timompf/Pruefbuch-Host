// BMA Servicebuch – Auswahl von Kunde, Objekt oder Anlage über ein Suchfenster (seit 1.5.4 statt langer Auswahllisten, auch in der App).
// wahlFeld() liefert das Feld (verstecktes Eingabefeld mit der Kennung, Anzeige, Knopf „… auswählen“); waehle() öffnet das Suchfenster.
import { A, $, esc, klein, dialog, sortDe } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';
import { istHandy } from './breite.js';
import { suchwort } from './suche.js';

const NAME = { anlage: 'Anlage', kunde: 'Kunde', objekt: 'Objekt' };
const MAX = 50;

/** Einträge einer Art als { id, titel, unter, such, ohne } (unter: zweite Zeile, such: Text für die Suche, ohne: Kunde ohne Anlage mit Vertrag –
 *  seit 1.6.0 (Spec 4.6) standardmäßig ausgeblendet, Schalter „auch ohne Vertrag“; Objekte/Anlagen dieses Kunden ebenso) */
function eintraege(art, kunde = '') {
  const KV = F.kundenVertrag(), ohne = kid => !F.kundeSichtbar(kid, KV), OV_ = ' · ohne Wartungsvertrag', OA = ' · ohne Anlage';
  if (art === 'kunde') return liste('kunde', F.kundeAktiv).map(k => ({ id: k.id, titel: k.name || '–', unter: [k.nr, F.anschrift(k)].filter(Boolean).join(' · ') + (ohne(k.id) ? (k.ausgeblendet ? ' · in der Klärungsliste ausgeblendet' : F.ohneAnlage(k.id, KV) ? OA : OV_) : ''), such: [k.name, k.nr, ...(k.nrs || []), F.anschrift(k)].join(' '), ohne: ohne(k.id) }));
  if (art === 'objekt') { const nur = kunde ? new Set(F.objekteVon(kunde).map(x => x.objekt.id)) : null;   // Objekte eines Kunden über die Verbindung (1.8.0)
    return liste('objekt', o => !nur || nur.has(o.id)).map(o => { const KL = F.kundenVon(o), kid = KL[0]?.kunde || '', K = KL.map(v => hol(v.kunde)).filter(Boolean);
      return { id: o.id, titel: o.name || '–', unter: [kunde ? '' : K.map(k => k.name).join(', '), F.anschrift(o)].filter(Boolean).join(' · ') + (kid && ohne(kid) ? (F.ohneAnlage(kid, KV) ? OA : OV_) : ''), such: [o.name, F.anschrift(o), ...K.flatMap(k => [k.name, k.nr])].join(' '), ohne: !!kid && ohne(kid) }; }); }
  const nurA = kunde ? new Set(F.anlagenVon(kunde).map(a => a.id)) : null;   // Vertragskunde oder über das Objekt verbunden (1.8.0)
  return F.anlagen(a => !a.zusammengefuehrt).map(a => { const o = hol(a.objekt), kid = F.kundeVon(a)?.id || ''; return { a, o, kid }; }).filter(x => !nurA || nurA.has(x.a.id)).map(({ a, o, kid }) => { const k = hol(kid);
    return { id: a.id, titel: k?.name || '–', unter: [o?.name, F.anschrift(o), a.bez || F.typName(a.typ), a.anr].filter(Boolean).join(' · ') + (ohne(kid) ? OV_ : ''), such: [k?.name, k?.nr, o?.name, F.anschrift(o), a.bez, F.typName(a.typ), a.anr, a.techniker].join(' '), ohne: ohne(kid) }; });
}
export function text(art, id) {
  const x = id && hol(id); if (!x) return '';
  return art === 'anlage' ? F.anlageTitel(x) : art === 'objekt' ? [x.name, F.anschrift(x)].filter(Boolean).join(' – ') : [x.name, x.nr ? `(${x.nr})` : ''].filter(Boolean).join(' ');
}

/** Suchfenster öffnen → Kennung des gewählten Eintrags oder null. aus: Kennungen, die nicht wählbar sind; neu: false = ohne „＋ Neu“;
 *  auchOhne: Schalter „auch ohne Vertrag“ schon an; vorne: Map(Kennung → Grund) – diese Einträge stehen oben mit dem Grund, auch ohne Vertrag */
export async function waehle(art, { titel = '', kunde = '', aus = [], neu = true, auchOhne = false, vorne = new Map() } = {}) {
  // mit vorgegebenem Kunden (z. B. Objekte des gewählten Kunden) wird nichts ausgeblendet: der Kunde ist schon ausdrücklich gewählt
  const E = eintraege(art, kunde).filter(e => !aus.includes(e.id)).map(e => ({ ...e, ohne: !kunde && !vorne.has(e.id) && e.ohne, such: klein(e.such) })).sort((a, b) => vorne.has(b.id) - vorne.has(a.id) || sortDe(a.titel + a.unter, b.titel + b.unter)), nOhne = E.filter(e => e.ohne).length;
  let suchText = '';
  const neuKnopf = () => neu && F.darf(1) ? `<button class="sw-neu" value="__neu"><b>＋ Neu: ${suchText ? `„${esc(suchText)}“` : `${esc(NAME[art])}`} anlegen</b><small>wenn es den passenden Eintrag noch nicht gibt</small></button>` : '';   // „＋ Neu“ (1.8.0, Spec A5)
  const zeichne = d => {
    suchText = $('#sw-suche', d).value.trim();
    const w = klein(suchwort($('#sw-suche', d).value)).split(/\s+/).filter(Boolean), auch = !!$('#sw-ohne', d)?.checked, T = E.filter(e => (auch || !e.ohne) && w.every(x => e.such.includes(x)));
    $('#sw-treffer', d).innerHTML = T.length ? T.slice(0, MAX).map(e => `<button class="sw-treffer" value="${esc(e.id)}"><b>${esc(e.titel)}${vorne.has(e.id) ? ` <span class="marke lila">${esc(vorne.get(e.id))}</span>` : ''}</b><small>${esc(e.unter)}</small></button>`).join('')
      + (T.length > MAX ? `<p class="mut sw-mehr">${T.length - MAX} weitere Treffer – bitte die Suche eingrenzen.</p>` : '') + neuKnopf()
      : `<p class="leer sw-leer">${E.length ? `Kein Treffer. Suche nach Name, Kundennummer, Ort oder Anlage.${nOhne && !auch ? ' Kunden ohne Wartungsvertrag bzw. ohne Anlage zeigt der Schalter „auch ohne Vertrag“.' : ''}` : `Noch nichts angelegt.`}</p>` + neuKnopf();
  };
  const r = await dialog(titel || `${NAME[art]} auswählen`, `<input type="search" id="sw-suche" placeholder="Suchen ab 2 Zeichen: Name, Kundennummer, Ort, Anlage …" aria-label="Suchen" autocomplete="off" enterkeyhint="search">
    ${nOhne ? `<label class="check sw-ohne"><input type="checkbox" id="sw-ohne" ${auchOhne ? 'checked' : ''}> auch ohne Vertrag <small class="mut">(${nOhne} ${NAME[art] === 'Kunde' ? (nOhne === 1 ? 'Kunde' : 'Kunden') : 'Einträge'} ohne Wartungsvertrag bzw. ohne Anlage)</small></label>` : ''}
    <div id="sw-treffer" class="sw-liste" aria-live="polite"></div>`, { knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button>' }, d => {
    d.classList.add('sw-dialog'); zeichne(d);
    $('#sw-suche', d).addEventListener('input', () => zeichne(d));
    $('#sw-ohne', d)?.addEventListener('change', () => zeichne(d));
    $('#sw-suche', d).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const t = d.querySelectorAll('.sw-treffer'); if (t.length === 1) t[0].click(); } });
    if (!istHandy()) $('#sw-suche', d).focus();      // am Handy erst beim Antippen (Tastatur)
  });
  if (r === '__neu') return (await import('./app.js')).neuAnlegen(art, { name: suchText, kunde });   // neuer Eintrag ist danach gewählt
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
