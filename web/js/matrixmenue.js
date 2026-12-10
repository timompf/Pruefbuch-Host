// BMA Servicebuch – Menü an einem Melder der Melder-Matrix (seit 1.7.0, Spec 3): Langdruck (App) bzw. Rechtsklick (PC) öffnet
// „Auf Plan zeigen · Mangel · Notiz“; ein einfacher Klick prüft weiterhin. Gilt in Inbetriebnahme und Wartung.
import { $, esc, dialog, felder, lesen, pflicht, toast, jetztIso, heute, uid, UI } from './kern.js';
import { S, hol, speichere } from './speicher.js';
import * as F from './fach.js';

const LANG = 500;
let timer = null, unterdruecken = false, start = null;
const zelle = el => el?.closest?.('.melder-matrix .mz[data-k]');
const kontext = () => { const [seite, id] = (location.hash.replace(/^#\/?/, '') || '').split('/'); return { seite, pid: (id || '').split('?')[0], p: hol((id || '').split('?')[0]) }; };
function menueZu() { document.querySelector('.kontextmenue')?.remove(); }
function menueAuf(el, x, y) {
  menueZu();
  const k = el.dataset.k, m = document.createElement('div');
  m.className = 'kontextmenue'; m.setAttribute('role', 'menu'); m.dataset.k = k;
  m.innerHTML = `<small class="mut" style="padding:4px 12px">MG ${esc(k.replace('/', ' / Melder '))}</small><button type="button" data-mm="plan" role="menuitem">Auf Plan zeigen</button><button type="button" data-mm="mangel" role="menuitem">Mangel</button><button type="button" data-mm="notiz" role="menuitem">Notiz</button>`;
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, innerWidth - r.width - 8) + 'px'; m.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
}
async function aktion(art, k) {
  menueZu();
  const { seite, p } = kontext(); if (!p) return;
  const aid = p.anlage, [mg, nr] = k.split('/').map(Number);
  if (art === 'plan') {
    const PE = await import('./planeditor.js');
    if (seite === 'ibn') (await import('./ibn.js')).planKontext(PE, p);
    else PE.kontextSetzen({ melder: a => F.melderVon(hol(a)).map(x => ({ key: x.key, art: x.art, ort: x.ort })), geprueft: a => { const s = new Set(F.jahresStand(a, p.jahr || +heute().slice(0, 4), p.id).keys()); for (const [f, v] of Object.entries(hol(p.id) || {})) if (f.startsWith('m_') && v) for (const [n2, e] of Object.entries(v)) if (e?.e === 'ok') s.add(`${f.slice(2)}/${n2}`); return s; } });
    PE.zumPlan(aid, k, location.hash);
    return;
  }
  if (art === 'mangel') { const { mangelDialog } = await import('./anlage.js'); if (await mangelDialog(aid, null, { pruefung: p.id, bezug: { typ: 'melder', mg, nr }, art: 'Defekt' })) UI.neuZeichnen(); return; }
  const t = await dialog(`Notiz zu MG ${mg} / Melder ${nr}`, `<div class="raster">${felder([['text', 'Notiz', 'textlang', { pflicht: true }]], {}, 'mn-')}</div>`, { beiOk: d => { pflicht(d); return lesen(d).text; } });
  if (!t) return;
  const text = `MG ${mg} / Melder ${nr}: ${t}`;
  if (seite === 'ibn') { const id = uid(); speichere('pruefung', p.id, { ['no_' + id]: { id, art: 'frei', text, ts: jetztIso(), von: S.benutzer.name } }); }
  else speichere('notiz', null, { anlage: aid, art: 'Notiz', text, datum: heute(), von: S.benutzer.name, pruefung: p.id });
  toast('Notiz gespeichert.'); UI.neuZeichnen();
}
document.addEventListener('contextmenu', e => { const el = zelle(e.target); if (!el) return; e.preventDefault(); menueAuf(el, e.clientX, e.clientY); });
document.addEventListener('pointerdown', e => {
  const mm = e.target.closest?.('.kontextmenue'); if (!mm) menueZu();
  const el = zelle(e.target); if (!el || e.pointerType === 'mouse') return;
  start = { x: e.clientX, y: e.clientY }; clearTimeout(timer);
  timer = setTimeout(() => { unterdruecken = true; menueAuf(el, start.x, start.y); }, LANG);
});
document.addEventListener('pointermove', e => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) { clearTimeout(timer); start = null; } });
document.addEventListener('pointerup', () => { clearTimeout(timer); start = null; });
document.addEventListener('pointercancel', () => { clearTimeout(timer); start = null; });
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-mm]'); if (b) { e.preventDefault(); e.stopImmediatePropagation(); aktion(b.dataset.mm, b.closest('.kontextmenue').dataset.k); return; }
  if (unterdruecken && zelle(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }      // Langdruck: der Klick danach prüft nicht
  unterdruecken = false;
}, true);
