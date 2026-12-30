// BMA Servicebuch – Menü an einem Melder der Melder-Matrix (seit 1.7.0, Spec 3): Langdruck (App) bzw. Rechtsklick (PC).
// Auftrag vom 13.12.2026: In der Prüfung (Wartung, Inbetriebnahme, Meldertausch) stehen hier alle Ergebnisse – ein einfacher Klick schaltet nur
// weiter (geprüft → Mangel → nicht möglich → offen) und öffnet kein Fenster. „Mangel …“ und „Prüfen nicht möglich …“ fragen im Menü nach einer
// Beschreibung bzw. Bemerkung; „Bemerkung …“ ergänzt sie nachträglich. Dasselbe für die ganze Gruppe („⋯“ am Gruppenkopf oder Rechtsklick darauf).
import { A, $$, esc, escz, dialog, felder, lesen, pflicht, toast, jetztIso, heute, uid, UI } from './kern.js';
import { S, hol, speichere } from './speicher.js';
import * as F from './fach.js';

const LANG = 500;
let timer = null, unterdruecken = false, start = null, zurueck = null;
const zelle = el => el?.closest?.('.melder-matrix .mz[data-k]');
const gkopf = el => el?.closest?.('#pr-matrix .mkopf, #ip-matrix .mkopf, #ia-matrix .mkopf, #at-matrix .mkopf');
const ENTWURF = [['umbau', 'in Inbetriebnahme holen (in Umbau)'], ['getauscht', 'als getauscht kennzeichnen'], ['bestand', 'zurück in den Bestand']];
// Vorgang der Seite: #/pruefung/<id>, #/ibn/<id> oder als Phase eines Auftrags #/auftrag/<au>/phase-<id>/… (seit 1.9.0; seit dem Lastenheft 16.12.2026
// hat jeder Vorgang einen Auftrag, das Menü der Matrix fehlte dort)
const kontext = () => { const [seite, id, reiter] = (location.hash.replace(/^#\/?/, '') || '').split('/').map(x => (x || '').split('?')[0]);
  if (seite === 'auftrag' && (reiter || '').startsWith('phase-')) { const pid = reiter.slice(6), p = hol(pid); return { seite: p && F.ibnArt(p.art) ? 'ibn' : 'pruefung', pid, p }; }
  return { seite, pid: id, p: hol(id) }; };
const pruefbar = (p, el) => F.darf(1) && !!p?.anlage && p.status === 'laufend' && !!el.closest('#pr-matrix, #ip-matrix');
function menueZu(fokus = false) { const m = document.querySelector('.kontextmenue'); if (!m) return; m.remove(); if (fokus) zurueck?.focus?.(); zurueck = null; }
function zeigen(html, daten, el, x, y) {
  menueZu();
  const m = document.createElement('div'); m.className = 'kontextmenue'; m.setAttribute('role', 'menu'); Object.assign(m.dataset, daten); m.innerHTML = html;
  document.body.appendChild(m); zurueck = el;
  if (!x && !y) { const q = el.getBoundingClientRect(); x = q.left + 8; y = q.bottom - 4; }   // Menütaste der Tastatur
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  m.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}
const punkt = (mm, text, o = {}) => `<button type="button" data-mm="${mm}" role="${o.an === undefined ? 'menuitem' : 'menuitemradio'}"${o.an === undefined ? '' : ` aria-checked="${o.an ? 'true' : 'false'}"`}${o.aus ? ' disabled' : ''}>${text}</button>`;
function menueAuf(el, x, y) {
  const k = el.dataset.k, { seite, p } = kontext();
  let h = `<small class="mut kopf">MG ${esc(k.replace('/', ' / Melder '))}</small>`;
  if (el.closest('#at-matrix')) {   // Anlagentechnik (Liste 13.12.2026): alles außer Prüfen
    if (seite !== 'anlage' || !p) return false;
    zeigen(h + (F.darf(1) ? punkt('am:bearb', 'Melder bearbeiten …') : '') + punkt('plan', 'Auf Plan zeigen') + (F.darf(1) ? punkt('notiz', 'Notiz') : ''), { k, mg: k.split('/')[0] }, el, x, y); return true;
  }
  if (!p?.anlage) return false;
  if (el.closest('#ia-matrix')) {   // Entwurf der Inbetriebnahme (Antwort vom 13.12.2026): Stand des Melders statt Prüfergebnis
    if (p.status !== 'laufend' || !F.darf(1)) return false;
    const st = el.dataset.status;
    if (el.dataset.ersetzt) h += '<small class="mut bem">vom Import als neu erkannt</small>' + punkt('s:bestand', 'zurück in den Bestand');
    else if (st === 'neu') h += '<small class="mut bem">neuer Melder – bearbeiten über „Melder bearbeiten“</small>';
    else h += ENTWURF.map(([v, t]) => punkt('s:' + v, t, { an: st === v, aus: v === 'bestand' && st === 'entfaellt' })).join('');
    h += '<hr>' + punkt('mb', 'Melder der Gruppe bearbeiten …') + punkt('plan', 'Auf Plan zeigen');
    zeigen(h, { k, mg: k.split('/')[0] }, el, x, y); return true;
  }
  if (pruefbar(p, el)) {
    const e = (p['m_' + k.split('/')[0]] || {})[k.split('/')[1]] || {}, cur = e.e || '';
    h += punkt('e:ok', '✓ geprüft', { an: cur === 'ok' }) + punkt('e:mangel', '✗ Mangel …', { an: cur === 'mangel' }) + punkt('e:pnm', '– Prüfen nicht möglich …', { an: cur === 'pnm' })
      + (seite === 'ibn' ? '' : punkt('e:np', '– nicht prüfpflichtig', { an: cur === 'np' })) + punkt('e:', '○ offen (zurücksetzen)', { an: !cur }) + punkt('erg', '✎ Ergebnis eingeben …') + (cur ? '<hr>' + punkt('rb', '✔ Reihenfolge bestätigt') + punkt('rbbis', '✔ Alle bis hier bestätigen') : '')
      + '<hr>' + punkt('bem', cur === 'mangel' ? 'Mangel beschreiben …' : e.bem ? 'Bemerkung ändern …' : 'Bemerkung …', { aus: !cur }) + (e.bem ? `<small class="mut bem">${escz(e.bem)}</small>` : '') + '<hr>';
    h += punkt('plan', 'Auf Plan zeigen') + punkt('notiz', 'Notiz');
  } else h += punkt('plan', 'Auf Plan zeigen') + (F.darf(1) ? punkt('mangel', 'Mangel') + punkt('notiz', 'Notiz') : '');
  zeigen(h, { k }, el, x, y); return true;
}
function gruppenMenue(el, x, y) {
  const z = el.closest('.mzeile'), mg = z?.dataset.mg, { seite, p } = kontext();
  if (mg && el.closest('#at-matrix')) { if (seite !== 'anlage' || !F.darf(1)) return false; const n = $$('.mz[data-k]', z).length;
    zeigen(`<small class="mut kopf">MG ${esc(mg)} · ${n} Melder</small>${punkt('ag:bearb', 'Bearbeiten …')}${punkt('ag:melder', 'Einzelne Melder …')}<hr>${punkt('ag:weg', 'Löschen …')}`, { mg }, el, x, y); return true; }
  if (mg && el.closest('#ia-matrix') && F.darf(1) && p?.status === 'laufend') { const n = $$('.mz[data-k]', z).length;
    zeigen(`<small class="mut kopf">MG ${esc(mg)} · ${n} Melder (ganze Gruppe)</small>${ENTWURF.map(([v, t]) => punkt('gs:' + v, t)).join('')}`, { mg }, el, x, y); return true; }
  if (!mg || !pruefbar(p, el)) return false;
  const n = $$('.mz[data-k]', z).length, t = z.querySelector('.mkopf small')?.textContent || '';
  zeigen(`<small class="mut kopf">MG ${esc(mg)}${t ? ' · ' + esc(t) : ''} · ${n} Melder</small>${punkt('g:ok', 'alle offenen: ✓ geprüft')}${punkt('g:mangel', 'ganze Gruppe: ✗ Mangel …')}${punkt('g:pnm', 'ganze Gruppe: Prüfen nicht möglich …')}${seite === 'ibn' ? '' : punkt('g:np', 'ganze Gruppe: nicht prüfpflichtig')}<hr>${punkt('g:', 'Gruppe zurücksetzen (offen) …')}`, { mg }, el, x, y);
  return true;
}
async function aktion(art, daten) {
  const quelle = zurueck; menueZu();
  const { seite, p, pid } = kontext(); if (!p) return;
  if (art.startsWith('ag:') || art === 'am:bearb') {   // Anlagentechnik: Gruppe bearbeiten, einzelne Melder, löschen
    await import('./anlage.js'); const el = { dataset: { mg: daten.mg } };
    return (art === 'ag:bearb' ? A.gruppeBearb : art === 'ag:weg' ? A.gruppeLoeschen : A.melderEinzeln)(el);
  }
  if (art.startsWith('s:') || art.startsWith('gs:')) {   // Entwurf der Inbetriebnahme
    const IA = await import('./ibnanlage.js'), keys = art.startsWith('s:') ? [daten.k] : IA.entwurfGruppenMelder(p.id, +daten.mg);
    IA.entwurfSetzen(p.id, keys, art.split(':')[1]); UI.neuZeichnen(); return;
  }
  if (art === 'mb') { document.querySelector(`#ia-matrix .mzeile[data-mg="${CSS.escape(daten.mg)}"] [data-a="iaMelderBearb"]`)?.click(); return; }
  if (art.startsWith('g:')) {   // ganze Gruppe
    const was = art.slice(2), mg = daten.mg;
    if (was === 'ok') { document.querySelector(`.mzeile[data-mg="${CSS.escape(mg)}"] [data-a="prGruppeOk"], .mzeile[data-mg="${CSS.escape(mg)}"] [data-a="ibGruppeAlle"]`)?.click(); return; }
    if (await (await import('./pruefung.js')).gruppeErgebnis(p.id, +mg, was)) UI.neuZeichnen();
    return;
  }
  const technik = seite === 'anlage', k = daten.k, aid = technik ? pid : p.anlage, [mg, nr] = k.split('/').map(Number);
  if (art === 'rb' || art === 'rbbis') { if ((await import('./pruefung.js')).reihenfolgeBestaetigen(p.id, k, art === 'rbbis')) UI.neuZeichnen(); return; }   // 16.12.2026 (2.1)
  if (art === 'erg') { if (await (await import('./pruefung.js')).melderErgebnisFrei(p.id, k)) UI.neuZeichnen(); return; }   // 16.12.2026 (2.2): Ergebnis mit Vorschlägen
  if (art.startsWith('e:')) { if (await (await import('./pruefung.js')).melderErgebnis(p.id, k, art.slice(2), { mitDialog: true })) UI.neuZeichnen(); return; }
  if (art === 'bem') { if (await (await import('./pruefung.js')).melderBemerkung(p.id, k)) UI.neuZeichnen(); return; }
  if (art === 'plan') {
    const PE = await import('./planeditor.js');
    if (seite === 'ibn') (await import('./ibn.js')).planKontext(PE, p);
    else if (technik) PE.kontextSetzen({ melder: a => F.melderVon(hol(a)).map(x => ({ key: x.key, art: x.art, ort: x.ort })), geprueft: a => new Set(F.jahresStand(a, +heute().slice(0, 4)).keys()) });
    else PE.kontextSetzen({ melder: a => F.melderVon(hol(a)).map(x => ({ key: x.key, art: x.art, ort: x.ort })), geprueft: a => { const s = new Set(F.jahresStand(a, p.jahr || +heute().slice(0, 4), p.id).keys()); for (const [f, v] of Object.entries(hol(p.id) || {})) if (f.startsWith('m_') && v) for (const [n2, e] of Object.entries(v)) if (e?.e === 'ok') s.add(`${f.slice(2)}/${n2}`); return s; } });
    await (await import('./planpopup.js')).planPopup(aid, { melder: k });   // Liste 13.12.2026: Plan als Popup, die Matrix bleibt stehen
    return;
  }
  if (art === 'mangel') { const { mangelDialog } = await import('./anlage.js'); if (await mangelDialog(aid, null, { pruefung: p.id, bezug: { typ: 'melder', mg, nr }, art: 'Defekt' })) UI.neuZeichnen(); return; }
  const t = await dialog(`Notiz zu MG ${mg} / Melder ${nr}`, `<div class="raster">${felder([['text', 'Notiz', 'textlang', { pflicht: true }]], {}, 'mn-')}</div>`, { beiOk: d => { pflicht(d); return lesen(d).text; } });
  if (!t) { quelle?.focus?.(); return; }
  const text = `MG ${mg} / Melder ${nr}: ${t}`;
  if (seite === 'ibn') { const id = uid(); speichere('pruefung', p.id, { ['no_' + id]: { id, art: 'frei', text, ts: jetztIso(), von: S.benutzer.name } }); }
  else speichere('notiz', null, { anlage: aid, art: 'Notiz', text, datum: heute(), von: S.benutzer.name, ...(technik ? {} : { pruefung: p.id }) });
  toast('Notiz gespeichert.'); UI.neuZeichnen();
}
const auf = (ziel, x, y) => { const el = zelle(ziel); if (el) return menueAuf(el, x, y); const g = gkopf(ziel); return g ? gruppenMenue(g, x, y) : false; };
document.addEventListener('contextmenu', e => { if (!zelle(e.target) && !gkopf(e.target)) return; if (auf(e.target, e.clientX, e.clientY)) e.preventDefault(); });
document.addEventListener('pointerdown', e => {
  const mm = e.target.closest?.('.kontextmenue'); if (!mm) menueZu();
  if (e.pointerType === 'mouse' || (!zelle(e.target) && !gkopf(e.target)) || e.target.closest?.('.mkopf .b')) return;
  const ziel = e.target; start = { x: e.clientX, y: e.clientY }; clearTimeout(timer);
  timer = setTimeout(() => { if (auf(ziel, start.x, start.y)) unterdruecken = true; }, LANG);
});
document.addEventListener('pointermove', e => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) { clearTimeout(timer); start = null; } });
document.addEventListener('pointerup', () => { clearTimeout(timer); start = null; });
document.addEventListener('pointercancel', () => { clearTimeout(timer); start = null; });
document.addEventListener('keydown', e => {
  const m = document.querySelector('.kontextmenue'); if (!m) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); menueZu(true); return; }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const B = [...m.querySelectorAll('button:not(:disabled)')], i = B.indexOf(document.activeElement); e.preventDefault();
  B[(i + (e.key === 'ArrowDown' ? 1 : B.length - 1)) % B.length]?.focus();
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-mm]'); if (b) { e.preventDefault(); e.stopImmediatePropagation(); aktion(b.dataset.mm, { ...b.closest('.kontextmenue').dataset }); return; }
  const g = e.target.closest?.('.mkopf [data-gm]'); if (g) { e.preventDefault(); e.stopImmediatePropagation(); const r = g.getBoundingClientRect(); gruppenMenue(g, r.left, r.bottom + 2); return; }
  if (unterdruecken && (zelle(e.target) || gkopf(e.target))) { e.preventDefault(); e.stopImmediatePropagation(); }      // Langdruck: der Klick danach prüft nicht
  unterdruecken = false;
}, true);
