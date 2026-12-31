// BMA Servicebuch – Ansprechpartner (seit 1.8.0): einheitlich mit Funktion (Freitext), Auswahl für den Auftrag aus Auftragskunde,
// Vertragskunde und Objekt, Dialog für einen neuen Ansprechpartner. Kunden-Kontakte haben daten [{art, wert}], Objekt-Kontakte telefon/mobil/email.
import { A, $, esc, dialog, felder, lesen, pflicht } from './kern.js';
import { hol } from './speicher.js';
import * as F from './fach.js';
import { kontaktFunktion } from './stamm.js';

/** Kontaktdaten eines Ansprechpartners → [{art, wert}] (aus daten oder telefon/mobil/email) */
export function kontaktDaten(c) {
  if (!c) return [];
  if (Array.isArray(c.daten) && c.daten.length) return c.daten.filter(d => d && d.wert);
  return [['Telefon', c.telefon], ['Mobil', c.mobil], ['E-Mail', c.email]].filter(([, w]) => w).map(([art, wert]) => ({ art, wert }));
}
/** Text „Name (Funktion) · Telefon …“ */
export const kontaktZeile = c => `${c.name}${kontaktFunktion(c) ? ` (${kontaktFunktion(c)})` : ''}${kontaktDaten(c).map(d => ` · ${d.art} ${d.wert}`).join('')}`;
export { auftragKontakteText } from './stamm.js';

/** Auswahl für den Auftrag: Ansprechpartner von Auftragskunde, Vertragskunde und Objekt der Anlage → [{name, funktion, daten, quelle, text}] */
export function kontaktAuswahl({ kunde = '', anlage = '' } = {}) {
  const a = hol(anlage), o = a && F.objektVon(a), K = [...new Set([kunde, a?.kunde].filter(Boolean))].map(hol).filter(Boolean), out = [], gesehen = new Set();
  const dazu = (c, quelle, wo) => {
    if (!c?.name || c.name.toLowerCase() === 'keine') return;
    const s = c.name.toLowerCase() + '|' + kontaktFunktion(c).toLowerCase(); if (gesehen.has(s)) return; gesehen.add(s);
    out.push({ name: c.name, funktion: kontaktFunktion(c), daten: kontaktDaten(c), quelle, text: `${kontaktZeile(c)} – ${wo}` });
  };
  for (const k of K) for (const c of k.kontakte || []) dazu(c, 'kunde:' + k.id, k.name);
  if (o) for (const c of o.kontakte || []) dazu(c, 'objekt:' + o.id, o.name || 'Objekt');
  return out;
}

/** Dialog „Neuer Ansprechpartner“ → { name, funktion, daten, quelle: '' } oder null */
export async function kontaktDialog(vorgabe = {}) {
  let x = null;
  const r = await dialog('Neuer Ansprechpartner', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true, max: 120 }], ['funktion', 'Funktion', 'text', { max: 120, platz: 'z. B. Haustechnik, Schlüssel' }],
    ['telefon', 'Telefon', 'tel'], ['email', 'E-Mail', 'email']], vorgabe, 'kt-')}</div>`, {
    beiOk: d => { pflicht(d); const v = lesen(d); if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) throw new Error('Bitte eine gültige E-Mail-Adresse eintragen.');
      x = { name: v.name.trim(), funktion: (v.funktion || '').trim(), daten: [['Telefon', v.telefon], ['E-Mail', v.email]].filter(([, w]) => w).map(([art, wert]) => ({ art, wert })), quelle: '' }; }
  });
  return r ? x : null;
}

// ---------- Ansprechpartner im Auftragsdialog: Liste #au-kontakte (Daten im Attribut data-kontakt), Auswahl #au-kontakt-wahl
const zeile = c => `<li data-kontakt="${esc(JSON.stringify(c))}"><span><b>${esc(c.name)}</b>${c.funktion ? ` <small class="mut">${esc(c.funktion)}</small>` : ''}${(c.daten || []).map(d => ` <small>· ${esc(d.art)} ${esc(d.wert)}</small>`).join('')}</span><button type="button" class="b loesch" data-a="auKontaktWeg" aria-label="Kontakt entfernen" title="Kontakt entfernen">×</button></li>`;
export const kontakteFeld = (L = [], auswahl = []) => `<div class="feld breit"><span>Ansprechpartner</span><ul class="schlicht" id="au-kontakte">${L.map(zeile).join('')}</ul>
  <div class="knopfreihe"><select id="au-kontakt-wahl" aria-label="Ansprechpartner wählen">${optionen(auswahl)}</select><button type="button" class="b klein" data-a="auKontaktDazu">Hinzufügen</button><button type="button" class="b klein" data-a="auKontaktNeu">＋ Neu</button></div></div>`;
const optionen = L => `<option value="">– aus Kunde oder Objekt wählen –</option>${L.map(c => `<option value="${esc(JSON.stringify({ name: c.name, funktion: c.funktion, daten: c.daten, quelle: c.quelle }))}">${esc(c.text)}</option>`).join('')}`;
/** Auswahl neu füllen (z. B. nach Wechsel des Kunden) */
export function auswahlErneuern(d, auswahl) { const s = $('#au-kontakt-wahl', d); if (s) s.innerHTML = optionen(auswahl); }
export const kontakteLesen = d => [...d.querySelectorAll('#au-kontakte li')].map(li => JSON.parse(li.dataset.kontakt));
A.auKontaktDazu = el => { const d = el.closest('dialog'), s = $('#au-kontakt-wahl', d); if (!s.value) return; $('#au-kontakte', d).insertAdjacentHTML('beforeend', zeile(JSON.parse(s.value))); s.value = ''; };
A.auKontaktNeu = async el => { const d = el.closest('dialog'), c = await kontaktDialog(); if (c) $('#au-kontakte', d).insertAdjacentHTML('beforeend', zeile(c)); };
A.auKontaktWeg = el => el.closest('li').remove();
