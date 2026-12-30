// BMA Servicebuch – Vorschlagsliste unter Textfeldern (30.12.2026): eine Anzeige für alle Felder mit Vorschlägen statt der Liste des Browsers (<datalist>).
// Felder: <input ${listenAttr('id-der-datalist')}> oder combobox() (kern.js). Regeln (Treffer, Vorauswahl): vorschlagsliste.js. Die Gerätetabelle hat eigene
// Einträge und Regeln (geraetetabelle.js), nutzt aber dieselbe Lage (platziere) und dieselben Formen (.fl in app.css).
import { esc, mehrzahl } from './kern.js';
import { treffer, vorgewaehlt, letzteAngabe } from './vorschlagsliste.js';

const FELD = 'input[data-liste],input[data-cb]';
let AUF = null, NR = 0, STUMM = false;      // AUF = { el, box, liste, akt, gegangen, uhr }
const feld = t => t?.matches?.(FELD) && !t.disabled && !t.readOnly ? t : null;

/** Vorschläge eines Felds: Werte am Feld (combobox) oder <datalist>; steht im Eintrag ein anderer Text als der Wert (Mailadresse → Name), ist er die zweite Zeile */
function eintraege(el) {
  if (el.dataset.cb !== undefined) { try { return JSON.parse(el.dataset.cb); } catch { return []; } }
  return [...document.getElementById(el.dataset.liste)?.options || []].map(o => ({ wert: o.value, unter: o.textContent && o.textContent !== o.value ? o.textContent : '' }));
}
/** Kasten unter (bei Platzmangel über) das Feld legen: im sichtbaren Bereich, auch über der Bildschirmtastatur */
export function platziere(el, box, mindestens = 200) {
  const r = el.getBoundingClientRect(), v = window.visualViewport, ob = v?.offsetTop || 0, un = ob + (v?.height || innerHeight), breit = document.documentElement.clientWidth;
  const b = Math.min(Math.max(r.width, mindestens), breit - 16), unten = un - r.bottom - 12, oben = r.top - ob - 12, hoch = unten < 220 && oben > unten;
  Object.assign(box.style, { width: b + 'px', left: Math.max(8, Math.min(r.left, breit - b - 8)) + 'px', maxHeight: Math.max(96, Math.min(380, hoch ? oben : unten)) + 'px',
    top: hoch ? 'auto' : r.bottom + 4 + 'px', bottom: hoch ? innerHeight - r.top + 4 + 'px' : 'auto' });
}
/** Feld aus dem sichtbaren Teil seines Rahmens gerollt? */
const verdeckt = el => { const r = el.getBoundingClientRect(); for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { if (!/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) continue; const q = p.getBoundingClientRect(); if (r.bottom < q.top + 4 || r.top > q.bottom - 4) return true; } return false; };
function legen() { if (!AUF) return; if (!AUF.el.isConnected || verdeckt(AUF.el)) return schliessen(); platziere(AUF.el, AUF.box); }

/** Ansage für Vorlesehilfen: ein bleibender Bereich je Fenster (neu eingefügte Bereiche werden nicht vorgelesen) */
const ansageIn = el => { const w = el.closest('dialog') || document.body; let s = w.querySelector(':scope > .fl-ansage'); if (!s) { s = document.createElement('div'); s.className = 'fl-ansage nur-vorlesen'; s.setAttribute('role', 'status'); w.append(s); } return s; };
const name = el => el.getAttribute('aria-label') || [...el.closest('label')?.querySelector('span')?.childNodes || []].filter(n => n.nodeType === 3).map(n => n.data).join('').replace(/\s*\*\s*$/, '').trim() || 'Vorschläge';

function schliessen() {
  if (!AUF) return; const { el, box, uhr } = AUF; AUF = null; clearInterval(uhr); box.remove();
  el.setAttribute('aria-expanded', 'false'); el.removeAttribute('aria-controls'); el.removeAttribute('aria-activedescendant');
}
function markiere(i, rollen = true) {
  AUF.akt = i; const { el, box } = AUF;
  for (const o of box.querySelectorAll('[role=option]')) { const an = +o.dataset.i === i; o.classList.toggle('akt', an); o.setAttribute('aria-selected', an); if (an && rollen) o.scrollIntoView({ block: 'nearest' }); }
  if (i >= 0) el.setAttribute('aria-activedescendant', `${box.id}-${i}`); else el.removeAttribute('aria-activedescendant');
}
/** Liste zeigen; alle: ohne Filter (Klick, ↓), sonst passend zum Text */
function oeffnen(el, alle = false) {
  const E = eintraege(el), [, text] = letzteAngabe(el.value, el.dataset.trenner), jetzt = text.trim(), { liste, mehr } = treffer(E, alle ? '' : text);
  if (!alle && (!liste.length || (liste.length === 1 && liste[0].wert === jetzt))) { schliessen(); ansageIn(el).textContent = liste.length || !jetzt ? '' : 'Kein Vorschlag. Deine Eingabe wird so übernommen.'; return; }
  if (AUF?.el !== el) {
    schliessen(); const box = document.createElement('div'); box.className = 'fl'; box.id = 'fl-' + (++NR); (el.closest('dialog') || document.body).append(box);
    AUF = { el, box, uhr: setInterval(legen, 250) };      // Neuzeichnen oder verschobenes Layout: Liste folgt dem Feld bzw. verschwindet mit ihm
    box.addEventListener('mousedown', e => e.preventDefault());      // Fokus bleibt im Feld
    box.addEventListener('click', e => { e.stopPropagation(); const o = e.target.closest('[data-i]'); if (o) nehmen(+o.dataset.i); });
  }
  const { box } = AUF; Object.assign(AUF, { liste, gegangen: false });
  box.innerHTML = liste.length ? `<ul role="listbox" id="${box.id}-l" aria-label="${esc(name(el))}">${liste.map((e, i) => `<li role="option" id="${box.id}-${i}" data-i="${i}" data-wert="${esc(e.wert)}" class="fl-eintrag${e.wert === jetzt ? ' ist' : ''}" aria-selected="false"><span>${e.teile.map(([t, g]) => g ? `<b>${esc(t)}</b>` : esc(t)).join('')}</span>${e.unter ? `<small>${esc(e.unter)}</small>` : ''}</li>`).join('')}</ul>${mehr ? `<p class="fl-mehr">${mehr} weitere. Tippe, um einzugrenzen.</p>` : ''}`
    : '<p class="fl-mehr">Noch keine Vorschläge. Deine Eingabe wird so übernommen.</p>';
  el.setAttribute('aria-expanded', 'true'); if (liste.length) el.setAttribute('aria-controls', box.id + '-l');
  platziere(el, box); markiere(alle ? -1 : vorgewaehlt(text, liste, el.dataset.cb !== undefined));
  if (alle) box.querySelector('.ist')?.scrollIntoView({ block: 'nearest' });
  ansageIn(el).textContent = liste.length ? mehrzahl(liste.length + mehr, 'Vorschlag', 'Vorschläge') : 'Noch keine Vorschläge.';
}
function nehmen(i) {
  const { el, liste } = AUF, e = liste[i]; if (!e) return; const [davor] = letzteAngabe(el.value, el.dataset.trenner); schliessen();
  el.value = davor + e.wert; el.focus({ preventScroll: true }); el.setSelectionRange?.(el.value.length, el.value.length);
  STUMM = true; try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } finally { STUMM = false; }
}

document.addEventListener('click', e => { const el = feld(e.target); if (!el) return;
  const pfeil = e.detail && e.clientX > el.getBoundingClientRect().right - 30;      // Klick auf den Pfeil klappt auch wieder zu
  if (AUF?.el !== el) oeffnen(el, true); else if (pfeil) schliessen(); });
document.addEventListener('focusin', e => { const el = feld(e.target); if (el) ansageIn(el).textContent = ''; if (AUF && e.target !== AUF.el) schliessen(); });
document.addEventListener('focusout', e => { if (AUF?.el === e.target) schliessen(); });
document.addEventListener('input', e => { const el = feld(e.target); if (el && !STUMM && document.activeElement === el) oeffnen(el, !el.value.trim()); });
document.addEventListener('keydown', e => {
  const el = feld(e.target); if (!el || e.isComposing || e.ctrlKey || e.metaKey) return; const auf = AUF?.el === el, halt = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!auf) { if (e.key === 'ArrowDown' && (e.altKey || !el.closest('table'))) { halt(); oeffnen(el, true); const i = AUF?.liste.findIndex(x => x.wert === el.value.trim()) ?? -1; if (AUF?.liste.length) { AUF.gegangen = true; markiere(Math.max(0, i)); } } return; }
    halt(); if (e.altKey && e.key === 'ArrowUp') return schliessen(); const n = AUF.liste.length; if (!n) return;
    AUF.gegangen = true; markiere(e.key === 'ArrowDown' ? (AUF.akt + 1) % n : AUF.akt <= 0 ? n - 1 : AUF.akt - 1);
  } else if (!auf) return;
  else if (e.key === 'Escape') { halt(); schliessen(); }
  else if (e.key === 'Enter') { if (AUF.akt >= 0) { halt(); nehmen(AUF.akt); } else schliessen(); }
  else if (e.key === 'Tab' && AUF.gegangen && AUF.akt >= 0) nehmen(AUF.akt);      // nur mit den Pfeiltasten Gewähltes; sonst gilt der Text
}, true);
addEventListener('scroll', e => { if (AUF && !AUF.box.contains(e.target)) legen(); }, true);
addEventListener('resize', legen); window.visualViewport?.addEventListener('resize', legen); window.visualViewport?.addEventListener('scroll', legen); addEventListener('hashchange', schliessen);
