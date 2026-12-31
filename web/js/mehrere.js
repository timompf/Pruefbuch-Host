// BMA Servicebuch – mehrere Einträge auf einmal anlegen (Entwurf 29.12.2026, Anlage schneller anlegen): Tabelle mit einer Zeile je Eintrag. Enter führt zur nächsten Zeile,
// gleichbleibende Angaben kommen mit, Zeilen aus Excel lassen sich einfügen. Gemeinsam für Anlagentechnik und Vorgang; Meldegruppen: anlage.js › gruppenSchnellDialog.
import { $, $$, esc, dialog, mehrzahl, listenAttr } from './kern.js';

const flach = W => W.flatMap(x => x && typeof x === 'object' && !Array.isArray(x) ? x.werte : [x]);
const wertOpt = (x, v) => { const [w, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(w)}"${String(w) === String(v ?? '') ? ' selected' : ''}>${esc(t)}</option>`; };
const feld = ([k, titel, art = 'text', o = {}], v) => art === 'wahl'
  ? `<select data-f="${k}" aria-label="${esc(titel)}"><option value="">–</option>${v && !flach(o.werte).some(x => String(Array.isArray(x) ? x[0] : x) === String(v)) ? wertOpt(v, v) : ''}${o.werte.map(x => x && typeof x === 'object' && !Array.isArray(x) ? `<optgroup label="${esc(x.name)}">${x.werte.map(y => wertOpt(y, v)).join('')}</optgroup>` : wertOpt(x, v)).join('')}</select>`
  : art === 'textlang' ? `<textarea data-f="${k}" rows="1" aria-label="${esc(titel)}" maxlength="${o.max || 2000}">${esc(v ?? '')}</textarea>`
  : `<input data-f="${k}" value="${esc(v ?? '')}" aria-label="${esc(titel)}" ${art === 'datum' ? 'type="date"' : `maxlength="${o.max || 120}"`}${art === 'zahl' ? ' inputmode="decimal"' : ''}${o.platz ? ` placeholder="${esc(o.platz)}"` : ''}${o.werte ? ' ' + listenAttr('mz-' + k) : ''}>`;
/** „30.11.2026“ → 2026-11-30; anderes unverändert */
const datumAus = v => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(v); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : v; };

const zeile = (S, x = {}, an = false) => `<tr${an ? ' data-an="1"' : ''}>${S.map(s => `<td data-l="${esc(s[1])}"${s[3]?.breit ? ' class="breit"' : ''}>${feld(s, x[s[0]])}</td>`).join('')}<td class="weg"><button type="button" class="b loesch" data-mzweg aria-label="Zeile entfernen" title="Zeile entfernen">×</button></td></tr>`;
const lesenZ = tr => Object.fromEntries($$('[data-f]', tr).map(f => [f.dataset.f, f.value.trim()]));
/** Eingabetabelle, auch in anderen Dialogen (Lautsprecher einer Linie, 29.12.2026). S: Spalten wie in mehrereDialog, X: vorhandene Zeilen, leer: Vorbelegung der ersten freien Zeile */
export const eingabeHtml = (S, X = [], leer = {}) => `${S.filter(s => s[2] !== 'wahl' && s[3]?.werte).map(s => `<datalist id="mz-${s[0]}">${s[3].werte.map(w => `<option value="${esc(w)}">`).join('')}</datalist>`).join('')}
    <p class="mut klein">Enter führt zur nächsten Zeile. Zeilen aus Excel lassen sich einfügen.</p>
    <table class="liste eng gs-tabelle mz-tabelle"><thead><tr>${S.map(s => `<th class="${s[3]?.breit ? 'breit' : s[3]?.schmal ? 'schmal' : s[2]}">${esc(s[1])}</th>`).join('')}<th><span class="nur-vorlesen">Entfernen</span></th></tr></thead><tbody id="mz-zeilen">${X.map(x => zeile(S, x, true)).join('')}${zeile(S, leer)}</tbody></table>
    <p class="knopfreihe links"><button type="button" class="b klein" data-mzplus>＋ Zeile</button><small class="mut" id="mz-stand" role="status"></small></p>`;
/** Ausgefüllte Zeilen → [{ …Werte, zeile }] */
export const eingabeLesen = d => $$('#mz-zeilen tr', d).map((tr, i) => ({ tr, i })).filter(({ tr }) => tr.dataset.an).map(({ tr, i }) => ({ ...lesenZ(tr), zeile: i + 1 }));

/** o = { titel, spalten: [[Schlüssel, Titel, 'text'|'textlang'|'zahl'|'datum'|'wahl', { werte, breit, max, platz }]], erste: {…}, folge: x → Vorbelegung der nächsten Zeile, start: Schlüssel des ersten Felds einer neuen Zeile, anfang: abweichend für die allererste,
 *  fertig: (Zeilen, d) → speichern; wirft bei Fehlern (Zeilen tragen zeile = Nummer in der Tabelle), einzahl, mehrzahl } → Zahl der Einträge oder null */
export async function mehrereDialog(o) {
  const S = o.spalten;
  return dialog(o.titel, eingabeHtml(S, [], o.erste || {}), {
    breit: true, okText: 'Anlegen', start: `#mz-zeilen [data-f="${o.anfang || o.start || S[0][0]}"]`, beiOk: async d => {
      const R = eingabeLesen(d); if (!R.length) throw new Error('Bitte mindestens eine Zeile ausfüllen.');
      await o.fertig(R, d); return R.length;
    }
  }, d => eingabeBinden(d, o));
}
/** Verhalten der Eingabetabelle; o wie in mehrereDialog */
export function eingabeBinden(d, o) {
  const S = o.spalten;
  const tb = $('#mz-zeilen', d), stand = () => { const n = $$('tr[data-an]', tb).length; $('#mz-stand', d).textContent = n ? mehrzahl(n, o.einzahl, o.mehrzahl) : ''; };
  const neu = (nach, x) => { nach.insertAdjacentHTML('afterend', zeile(S, x ?? o.folge?.(lesenZ(nach)) ?? {})); return nach.nextElementSibling; };
  const hin = tr => { $(`[data-f="${o.start || S[0][0]}"]`, tr).focus(); };
  tb.addEventListener('input', e => { const tr = e.target.closest('tr'); if (tr) { tr.dataset.an = '1'; stand(); } });
  tb.addEventListener('change', e => { const tr = e.target.closest('tr'); if (tr) { tr.dataset.an = '1'; stand(); } });
  tb.addEventListener('keydown', e => {   // Enter bestätigt die Zeile; Strg+Enter legt alles an (bedienung.js)
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.isComposing || e.target.tagName === 'BUTTON' || e.shiftKey && e.target.tagName === 'TEXTAREA') return;   // Umschalt+Enter: Umbruch in der Notiz
    e.preventDefault(); const tr = e.target.closest('tr');
    if (!tr.dataset.an && !Object.keys(lesenZ(tr)).some(k => lesenZ(tr)[k])) return;   // ganz leere Zeile
    tr.dataset.an = '1'; stand(); hin(tr.nextElementSibling || neu(tr)); });
  tb.addEventListener('paste', e => {   // Zeilen aus Excel ab dem Feld mit dem Fokus eintragen
    const t = e.clipboardData?.getData('text') || ''; if (!/[\t\n]/.test(t.trim()) || !e.target.dataset?.f || e.target.tagName === 'TEXTAREA' && !t.includes('\t')) return;
    e.preventDefault(); const ab = S.findIndex(s => s[0] === e.target.dataset.f); let tr = e.target.closest('tr');
    const Z = t.replace(/\r/g, '').split('\n').filter(z => z.trim()).slice(0, 300);
    Z.forEach((z, n) => { if (n) tr = tr.nextElementSibling && !tr.nextElementSibling.dataset.an ? tr.nextElementSibling : neu(tr);
      z.split('\t').forEach((v, j) => { const s = S[ab + j], f = s && $(`[data-f="${s[0]}"]`, tr); if (!f) return; v = v.trim();
        if (f.tagName === 'SELECT') { const p = [...f.options].find(x => x.value.toLowerCase() === v.toLowerCase() || x.textContent.trim().toLowerCase() === v.toLowerCase()); if (p) f.value = p.value; } else f.value = s[2] === 'datum' ? datumAus(v) : v; });
      tr.dataset.an = '1'; });
    stand(); });
  d.addEventListener('click', e => {
    if (e.target.closest('[data-mzweg]')) { const tr = e.target.closest('tr'), n = tr.nextElementSibling || tr.previousElementSibling; tr.remove(); if (!n) tb.insertAdjacentHTML('beforeend', zeile(S, o.erste || {})); stand(); hin(n || tb.firstElementChild); }
    else if (e.target.closest('[data-mzplus]')) { tb.lastElementChild.dataset.an = '1'; stand(); hin(neu(tb.lastElementChild)); }
  });
  stand();
}
