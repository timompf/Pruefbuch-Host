// BMA Servicebuch – kleine Hilfen für die Oberfläche (ohne Fremdbibliotheken)
import { werteNach } from './listenwahl.js';
import { zustandSchluessel, gefahrErkannt, ruheMerker } from './bedienung.js';
import { folgenHtml } from './folgen.js';
import { markeHtml } from './konfliktmarke.js';
import { kennzeichnen, optMarke } from './optional.js';
export { kennzeichnen, optMarke };
/** Aktionen der Oberfläche: data-a="name" (Klick), data-c (Änderung), data-i (Eingabe) → A.name(element, ereignis) */
export const A = {};
/** von app.js gesetzt: aktuelle Seite neu zeichnen */
// dialogHinweis: Zeile über dem Inhalt der Dialoge, z. B. welcher Anhang gerade ausgewertet wird; neuZeichnenBald: wartet, bis niemand mehr in ein Feld tippt
export const UI = { neuZeichnen: () => {}, neuZeichnenBald: () => {}, dialogHinweis: '' };
export const $ = (s, w = document) => w.querySelector(s);
export const $$ = (s, w = document) => [...w.querySelectorAll(s)];
/** wie esc(), Zeilenumbrüche bleiben sichtbar – für Notizen, Bemerkungen und andere Texte mit mehreren Zeilen */
export const escz = v => esc(v).replace(/\r?\n/g, '<br>');
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Knopf „Karte“: öffnet die Anschrift in der Karten-App (geo:; die Android-App reicht den Verweis weiter). Ohne Anschrift leer. */
export const karteKnopf = (adr, kl = 'b klein') => adr ? `<a class="${kl}" data-karte href="geo:0,0?q=${encodeURIComponent(adr)}" title="In der Karten-App öffnen">Karte</a>` : '';
export const pad = n => String(n).padStart(2, '0');
export const uid = (p = '') => p + (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 20) : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
/** Restzeit der Sperrfrist (Sekunden) → „noch 9 Tage“, „noch 1 Tag und 5 Std.“, „noch 7 Std.“; unter 2 Tagen als Warnung (rot) */
export const fristRest = sek => {
  if (sek == null) return '';
  const t = Math.floor(sek / 86400), h = Math.floor((sek % 86400) / 3600);
  const txt = sek <= 0 ? 'abgelaufen' : t >= 2 ? `noch ${t} Tage` : t === 1 ? `noch 1 Tag und ${h} Std.` : `noch ${Math.max(1, h)} Std.`;
  return sek < 2 * 86400 ? `<span class="fehler">${txt} ohne Server</span>` : `${txt} ohne Server`;
};
export const heute = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const jetztIso = () => { const d = new Date(); return `${heute()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
export const de = s => { const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d:\d\d))?/); return m ? `${m[3]}.${m[2]}.${m[1]}${m[4] ? ' ' + m[4] : ''}` : (s || ''); };
export const quartalVon = s => { const m = String(s || '').match(/^\d{4}-(\d\d)/); return m ? Math.ceil(+m[1] / 3) : 0; };
export const jahrVon = s => +(String(s || '').slice(0, 4)) || 0;
export const zahl = v => { if (v === '' || v == null) return NaN; return +String(v).replace(',', '.'); };
export const komma = (v, st = 2) => isFinite(v) ? (Math.round(v * 10 ** st) / 10 ** st).toLocaleString('de-DE') : '';
export const mehrzahl = (n, e, m) => `${n} ${n === 1 ? e : m}`;
export const klein = s => String(s || '').toLocaleLowerCase('de');
const ORDNUNG = new Intl.Collator('de', { numeric: true });   // einmal anlegen: localeCompare mit Optionen ist bei langen Listen ein Vielfaches langsamer
export const sortDe = (a, b) => ORDNUNG.compare(String(a || ''), String(b || ''));

/** Bereichsliste „1-12, 15“ → [1..12, 15] */
export function nummern(t, max = 999) {
  const out = new Set();
  for (const teil of String(t || '').split(/[,;\s]+/)) {
    const m = teil.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!m) continue;
    const a = +m[1], b = m[2] ? +m[2] : a;
    for (let i = Math.min(a, b); i <= Math.max(a, b) && i <= max; i++) out.add(i);
  }
  return [...out].sort((a, b) => a - b);
}
/** [1,2,3,5] → „1–3, 5“ */
export const bereiche = l => [...l].sort((a, b) => a - b).reduce((r, n) => { const x = r[r.length - 1]; if (x && n === x[1] + 1) x[1] = n; else r.push([n, n]); return r; }, [])
  .map(([a, b]) => a === b ? String(a) : `${a}–${b}`).join(', ');

/** mehrzeilige Felder wachsen mit dem Text (nur in der Höhe; Breite bleibt im Raster) */
export function taWachs(t) { if (!t || t.tagName !== 'TEXTAREA') return; t.style.height = 'auto'; t.style.height = Math.min(Math.max(t.scrollHeight + 2, 40), Math.round(innerHeight * 0.7)) + 'px'; }
document.addEventListener('input', e => taWachs(e.target));
document.addEventListener('focusin', e => taWachs(e.target));

// ---------- Meldungen
export function toast(text, art = '') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const t = document.createElement('div'); t.className = 'toast ' + art; t.textContent = text; box.append(t);
  setTimeout(() => t.classList.add('weg'), art === 'fehler' ? 6000 : 3200); setTimeout(() => t.remove(), art === 'fehler' ? 6600 : 3800);
}

// ---------- Dialoge (Popup-Fenster)
let offen = [];
let DLG_NR = 0;   // eindeutige Kennung der Überschrift: Vorlesehilfen nennen den Titel des Dialogs
export function dialog(titel, inhalt, { breit = false, knoepfe = null, beiOk = null, okText = 'Speichern', abbrechen = 'Abbrechen', schliessbar = true, gefahr, start: erstes = '' } = {}, nachOeffnen = null) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.className = 'dlg' + (breit ? ' breit' : ''); const tid = 'dlg-titel-' + (++DLG_NR); d.setAttribute('aria-labelledby', tid);
    d.innerHTML = `<form method="dialog" novalidate><header><h2 id="${tid}">${esc(titel)}</h2>${schliessbar ? '<button type="button" class="x" aria-label="Schließen" data-zu>×</button>' : ''}</header>
      <div class="dlg-inhalt">${UI.dialogHinweis ? `<p class="mut klein dlg-lauf">${esc(UI.dialogHinweis)}</p>` : ''}${inhalt}</div><p class="fehler" aria-live="polite"></p>
      <footer>${knoepfe ?? `${abbrechen ? `<button type="button" class="b" data-zu>${esc(abbrechen)}</button>` : ''}<button class="b primaer" value="ok">${esc(okText)}</button>`}</footer></form>`;
    const hilfe = d.querySelector('.dlg-inhalt>.anleitung-zeile'); if (hilfe) d.querySelector('header h2').after(hilfe);      // „Hilfe“ steht rechts neben dem Titel (30.12.2026)
    document.body.append(d); offen.push(d);
    // Aus einem Menü „⋯“ geöffnet: Der Eintrag ist beim Schließen verborgen, der Fokus ginge verloren – zurück auf „⋯“ (30.12.2026)
    const menue = document.activeElement?.closest?.('details.mehr')?.querySelector('summary');
    const fertig = v => { offen = offen.filter(x => x !== d); d.close(); d.remove(); if (menue?.isConnected && (document.activeElement === document.body || !document.activeElement?.checkVisibility?.())) menue.focus({ preventScroll: true }); res(v); };
    d.addEventListener('cancel', e => { e.preventDefault(); if (schliessbar) fertig(null); });
    d.addEventListener('click', e => { if (e.target.closest('[data-zu]')) fertig(null); });
    d.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      const wert = e.submitter?.value || 'ok';
      if ((wert !== 'ok' && wert !== 'weiter') || !beiOk) return fertig(wert);
      const f = d.querySelector('.fehler'); f.textContent = '';
      try { const r = await beiOk(d); if (r === false) return; fertig(wert === 'weiter' ? 'weiter' : r === undefined ? true : r); }   // „Speichern und nächstes“ (29.12.2026)
      catch (err) { f.textContent = err.message || String(err); }
    });
    // Lastenheft 16.12.2026 (1.2): Ohne Gefahr hat „OK“ den Fokus und Enter (auch im einzeiligen Feld) bestätigt; mit Gefahr (Löschen, Verwerfen …)
    // hat „Abbrechen“ den Fokus, Enter löst nichts aus, Strg+Enter bestätigt (bedienung.js). In textarea bleibt Enter ein Zeilenumbruch.
    const okKnopf = d.querySelector('footer button[value="ok"]'), istGefahr = gefahr ?? gefahrErkannt(okKnopf ? okKnopf.textContent : okText, okKnopf?.className);
    d.dataset.gefahr = istGefahr ? '1' : '';
    d.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.isComposing) return;
      const t = e.target; if (t.tagName === 'TEXTAREA' || t.isContentEditable) return;
      if (istGefahr && (t.tagName !== 'BUTTON' || t.value === 'ok')) e.preventDefault();
      // ohne Gefahr bestätigt Enter im Eingabefeld immer „OK“ – nicht den ersten Absende-Knopf des Formulars (das wäre z. B. „Löschen“ im Netzteil-Dialog)
      else if (!istGefahr && okKnopf && t.tagName === 'INPUT' && !/^(button|submit|reset|file)$/.test(t.type)) { e.preventDefault(); d.querySelector('form').requestSubmit(okKnopf); }
    });
    d.setAttribute('tabindex', '-1');
    kennzeichnen(d.querySelector('.dlg-inhalt'));
    d.showModal();
    // erstes (29.12.2026): beim Neuanlegen am PC gleich ins erste Feld
    const start = istGefahr ? d.querySelector('footer [data-zu]') : (erstes && matchMedia('(hover:hover) and (pointer:fine)').matches && d.querySelector(erstes)) || okKnopf;
    (start || d).focus({ preventScroll: true });      // nicht ins erste Textfeld springen (am Handy ginge sofort die Tastatur auf); Tab bzw. Antippen führt hinein
    d._fertig = fertig;
    if (nachOeffnen) nachOeffnen(d);
    // Inhalt ohne bedienbares Feld (nur Text oder gesperrte Felder): mit der Tastatur erreichbar, sonst ließe er sich nicht rollen
    // (erst nach dem Zeichnen messen: Tabellen werden am Handy noch zu Karten)
    requestAnimationFrame(() => setTimeout(() => { const feld = d.querySelector('.dlg-inhalt');
      if (feld && feld.scrollHeight > feld.clientHeight + 1 && !feld.querySelector('a[href],button:enabled,input:enabled:not([type=hidden]),select:enabled,textarea:enabled,summary,[tabindex="0"]')) feld.tabIndex = 0; }));
  });
}
/** Ungewöhnliche, aber mögliche Angabe im Dialog: der Text erscheint als Rückfrage, ein weiterer Klick auf „Speichern“ bestätigt ihn.
 *  Bestätigt ist nur genau dieser Text – nach einer geänderten Angabe wird neu gefragt. Leerer Text: nichts zu fragen. */
export function bestaetigen(d, text) {
  if (!text) return;
  const da = d._bestaetigt ??= new Set(); if (da.has(text)) return;
  da.add(text); throw new Error(`${text} Stimmt das, noch einmal auf „${d.querySelector('footer button[value="ok"]')?.textContent.trim() || 'Speichern'}“ klicken.`);
}
/** Lastenheft 16.12.2026 (1.1, kein Springen): container mit html neu füllen, ohne dass die Seite springt.
 *  Gemerkt und wiederhergestellt werden Rollposition des Fensters und aller gerollten Nachfahren, offene <details> und der Fokus
 *  samt Cursor. Für den ersten Aufbau einer Seite (Adresswechsel) bleibt container.innerHTML = … */
const datenVon = el => { const { lp, testKennung, ...d } = el.dataset || {}; return d; };   // lp: Lage in der Reiterleiste (leiste.js), ändert sich beim Neuzeichnen
const schluesselVon = (el, c) => {
  const d = el.dataset || {}, kl = (el.classList && el.classList[0]) || '';
  const index = kl ? [...c.querySelectorAll('.' + CSS.escape(kl))].indexOf(el) : 0;
  const summary = el.tagName === 'DETAILS' ? el.querySelector(':scope > summary')?.textContent : '';
  return zustandSchluessel({ id: el.id, roll: d.roll, auf: d.auf, a: d.a || d.c || d.i, data: datenVon(el), klasse: kl, index, summary });
};
function finde(c, key) {
  if (!key) return null;
  const [art, rest] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (art === 'id') return c.querySelector('#' + CSS.escape(rest)) || (c.id === rest ? c : null);
  if (art === 'roll') return c.querySelector(`[data-roll="${CSS.escape(rest)}"]`);
  if (art === 'auf') return c.querySelector(`[data-auf="${CSS.escape(rest)}"]`);
  if (art === 'k') { const i = rest.lastIndexOf('#'); return c.querySelectorAll('.' + CSS.escape(rest.slice(0, i)))[+rest.slice(i + 1)] || null; }
  if (art === 's') return [...c.querySelectorAll('details')].find(d => d.querySelector(':scope > summary')?.textContent.trim() === rest) || null;
  if (art === 'a') { const name = rest.split('|')[0]; return [...c.querySelectorAll(`[data-a="${CSS.escape(name)}"], [data-c="${CSS.escape(name)}"], [data-i="${CSS.escape(name)}"]`)].find(e => schluesselVon(e, c) === key) || null; }
  return null;
}
/** Bewegt der Benutzer gerade die Seite? (bedienung.js: ruheMerker) */
export const RUHE = ruheMerker();
if (typeof document !== 'undefined') {
  const o = { passive: true, capture: true };
  for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(ev, e => RUHE.finger(ev === 'touchstart' ? 1 : e.touches?.length || 0, Date.now()), o);
  addEventListener('scroll', () => RUHE.bewegt(Date.now()), o);      // Seite und innere Bereiche (Matrix seitlich)
  for (const ev of ['wheel', 'keydown', 'pointerdown']) addEventListener(ev, () => RUHE.eingriff(), o);
}
// Anker (30.12.2026): Kommt beim Abgleich über der sichtbaren Stelle etwas dazu oder fällt weg, hilft die alte Rollposition nicht. Gemerkt wird, wo sichtbare
// Einträge stehen; nach dem Neuzeichnen rollt die Seite so, dass der erste wiedergefundene an seiner Stelle bleibt.
const ANKER_DATEN = ['data-k', 'data-mg', 'data-id'];
const ankerName = el => { if (el.id) return '#' + CSS.escape(el.id); const n = ANKER_DATEN.find(x => el.getAttribute(x)); return n ? `${el.localName}${el.classList[0] ? '.' + CSS.escape(el.classList[0]) : ''}[${n}="${CSS.escape(el.getAttribute(n))}"]` : ''; };
/** sichtbare Einträge in c mit ihrer Lage: [[Selektor, oben]], von oben nach unten; am Seitenanfang keine (dort bleibt die Seite oben) */
export function ankerSichern(c) {
  const L = new Map(); if (!c || scrollY < 2) return [];
  for (let y = 60; y < innerHeight && L.size < 6; y += 40) for (const x of [innerWidth * .5, innerWidth * .8]) {
    let gut = null;
    for (let el = document.elementFromPoint(x, y); el && el !== c; el = el.parentElement) {
      if (!c.contains(el)) { gut = null; break; }
      if (/^(sticky|fixed)$/.test(getComputedStyle(el).position)) { gut = null; continue; }      // bleibt beim Rollen stehen: kein Anhalt
      if (gut) continue;
      const s = ankerName(el); if (s && !L.has(s) && el.getBoundingClientRect().top >= 0 && c.querySelectorAll(s).length === 1) gut = [s, el.getBoundingClientRect().top];
    }
    if (gut) L.set(...gut);
  }
  return [...L];
}
/** Um wie viel hat sich der erste wiedergefundene Eintrag verschoben? */
export function ankerVersatz(c, L) {
  for (const [s, oben] of L) { const E = c.querySelectorAll(s); if (E.length === 1 && E[0].getClientRects().length) return E[0].getBoundingClientRect().top - oben; }
  return 0;
}
/** Zustand eines Bereichs vor dem Neuzeichnen merken (siehe neuZeichnen) */
export function zustandSichern(c) {
  if (!c) return null;
  const rollen = [], auf = [];
  for (const el of [c, ...c.querySelectorAll('*')]) if (el.scrollTop || el.scrollLeft) rollen.push([el === c ? '' : schluesselVon(el, c), el.scrollTop, el.scrollLeft]);
  for (const d of c.querySelectorAll('details')) { const k = schluesselVon(d, c); if (k) auf.push([k, d.open]); }
  const ak = document.activeElement, fokus = ak && ak !== c && c.contains(ak) ? { key: schluesselVon(ak, c), a: ak.selectionStart, e: ak.selectionEnd } : null;
  return { fx: window.scrollX, fy: window.scrollY, rollen, auf, fokus };
}
/** gemerkten Zustand wiederherstellen: sofort und noch einmal im nächsten Animationsschritt (Layout, nachgeladene Abschnitte) */
export function zustandHerstellen(c, z) {
  if (!c || !z) return;
  const rollen = () => {
    for (const [k, t, l] of z.rollen) { const el = k === '' ? c : finde(c, k); if (el) { if (el.scrollTop !== t) el.scrollTop = t; if (el.scrollLeft !== l) el.scrollLeft = l; } }
    if (window.scrollX !== z.fx || window.scrollY !== z.fy) window.scrollTo(z.fx, z.fy);
  };
  for (const [k, o] of z.auf) { const d = finde(c, k); if (d && d.tagName === 'DETAILS' && d.open !== o) d.open = o; }
  const ae = document.activeElement;
  if (z.fokus && (!ae || ae === document.body)) { const el = finde(c, z.fokus.key); if (el) { el.focus({ preventScroll: true }); try { if (z.fokus.a != null && el.setSelectionRange) el.setSelectionRange(z.fokus.a, z.fokus.e); } catch { /* Feldart ohne Cursor */ } } }
  rollen(); const hand = RUHE.hand(); requestAnimationFrame(() => { if (RUHE.hand() === hand) rollen(); });      // rollt der Benutzer inzwischen selbst, gilt seine Lage
}
// Angefangene Eingaben (29.12.2026): Felder, die erst ein Knopf speichert (ohne eigene Aktion data-c/data-i), verlieren ihren Text nicht, wenn die Seite
// ohne Zutun des Benutzers neu gezeichnet wird – z. B. nach dem Tippen neben das Feld, sobald ein Abgleich wartet.
const GETIPPT = new WeakSet();
const eingabeFeld = e => e?.matches?.('textarea, select, input:not([type=file]):not([type=password]):not([type=button]):not([type=submit]):not([type=radio])') && !e.dataset.c && !e.dataset.i && !e.closest('dialog');
if (typeof document !== 'undefined') for (const ev of ['input', 'change']) document.addEventListener(ev, e => { if (e.isTrusted !== false && eingabeFeld(e.target)) GETIPPT.add(e.target); }, true);
const feldWert = e => e.type === 'checkbox' ? e.checked : e.value;
const vorgabeWert = e => e.type === 'checkbox' ? e.defaultChecked : e.tagName === 'SELECT' ? ([...e.options].find(o => o.defaultSelected) || e.options[0])?.value ?? '' : e.defaultValue;
const feldSchluessel = e => e.id ? '#' + CSS.escape(e.id) : e.dataset.k ? `[data-k="${CSS.escape(e.dataset.k)}"]` : '';
/** getippte, noch nicht gespeicherte Werte eines Bereichs → [[Selektor, Wert, gespeicherter Wert beim Zeichnen]] */
export const eingabenSichern = c => c ? [...c.querySelectorAll('textarea, select, input')].filter(e => GETIPPT.has(e) && feldWert(e) !== vorgabeWert(e)).map(e => [feldSchluessel(e), feldWert(e), vorgabeWert(e)]).filter(([k]) => k && c.querySelectorAll(k).length === 1) : [];
/** Werte nach dem Neuzeichnen zurücksetzen; Ansichten, die nachladen, bekommen sie etwas später. Was der Benutzer inzwischen selbst ändert, bleibt;
 *  steht im Feld inzwischen ein anderer gespeicherter Wert (selbst gespeichert oder vom Abgleich), gilt dieser. */
export function eingabenHerstellen(c, L) {
  if (!c || !L?.length) return;
  const ort = location.hash, setzen = () => { if (location.hash !== ort) return; for (const [k, w, alt] of L) { const e = c.querySelector(k); if (!e || GETIPPT.has(e) || vorgabeWert(e) !== alt) continue; if (e.type === 'checkbox') e.checked = w; else e.value = w; GETIPPT.add(e); taWachs(e); } };
  setzen(); for (const ms of [0, 150, 600]) setTimeout(setzen, ms);
}
export function neuZeichnen(c, html) {
  if (!c) return;
  const z = zustandSichern(c); c.innerHTML = html; zustandHerstellen(c, z);
}
/** Textfelder, die mit ihrem Inhalt wachsen (<textarea class="wachs" rows="1">, einzeiliger Wert ohne Umbruch): nach dem Zeichnen aufrufen */
const FELD_WAECHST = typeof CSS !== 'undefined' && !!CSS.supports?.('field-sizing', 'content');
const hoehe = t => { if (FELD_WAECHST) return; t.style.height = 'auto'; if (t.scrollHeight) t.style.height = t.scrollHeight + t.offsetHeight - t.clientHeight + 'px'; };
export const wachsen = c => c.querySelectorAll('textarea.wachs').forEach(hoehe);
/** Liste zum Antippen statt <select size> (29.12.2026): Android zeigt mehrzeilige Auswahlfelder nur als Aufklappfeld.
 *  eintraege: [wert, text] oder { gruppe }; gewaehlt(wert) → true; attr: Attribute je Eintrag (z. B. data-c); mehrfach: Haken statt Auswahlpunkt, ab 13 Einträgen mit Suche */
export function wahlliste(id, name, eintraege, gewaehlt, { attr = '', mehrfach = false } = {}) {
  let n = 0;
  return `${mehrfach && eintraege.length > 12 ? `<input type="search" class="wl-suche" data-wl="${id}" placeholder="Suchen" aria-label="${esc(name)} suchen">` : ''}<div class="wahlliste" id="${id}" role="${mehrfach ? 'group' : 'radiogroup'}" aria-label="${esc(name)}">${eintraege.map(e => e.gruppe ? `<b>${esc(e.gruppe)}</b>`
    : `<label><input type="${mehrfach ? 'checkbox' : 'radio'}" id="${id}-${n++}" name="${id}" value="${esc(e[0])}" ${gewaehlt(e[0]) ? 'checked' : ''} ${attr}><span>${esc(e[1])}</span></label>`).join('') || '<span class="mut">Keine Einträge.</span>'}</div>`;
}
export const wahllisteWerte = (id, c = document) => [...c.querySelectorAll(`#${id} input:checked`)].map(i => i.value);
/** gewählten Eintrag jeder Liste in ihren sichtbaren Bereich rollen (die Seite bleibt stehen) */
export const wahllisteZeigen = c => c.querySelectorAll('.wahlliste').forEach(w => { const l = w.querySelector('input[type=radio]:checked')?.parentElement; if (!l) return;
  const o = l.offsetTop, u = o + l.offsetHeight; if (o < w.scrollTop) w.scrollTop = o; else if (u > w.scrollTop + w.clientHeight) w.scrollTop = u - w.clientHeight; });
if (typeof document !== 'undefined') {
  document.addEventListener('input', e => {
    const el = e.target; if (el.matches?.('textarea.wachs')) { hoehe(el); return; }
    if (el.dataset?.wl) { const s = klein(el.value.trim()); document.getElementById(el.dataset.wl)?.querySelectorAll('label').forEach(l => { l.hidden = !!s && !klein(l.textContent).includes(s); }); }
  });
  // einzeiliger Wert: Zeilenumbrüche (auch eingefügte) werden zu Leerzeichen, bevor die Aktion des Felds läuft
  document.addEventListener('input', e => { const el = e.target; if (el.matches?.('textarea.wachs') && /[\r\n]/.test(el.value)) { const p = el.selectionStart; el.value = el.value.replace(/\r\n|[\r\n]/g, ' '); el.setSelectionRange(p, p); } }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.ctrlKey && e.target.matches?.('textarea.wachs')) e.preventDefault(); });
  let breite = 0; addEventListener('resize', () => { if (breite !== innerWidth) { breite = innerWidth; wachsen(document); } });
}
/** Ja/Nein-Frage. Lösch-Fragen („Daten löschen“, „Löschen lassen“ …) gelten als Gefahr, auch wenn das Wort nicht vorn steht (Lastenheft 16.12., 1.2) */
// text: ein Satz oder eine Liste von Folgen (folgen.js: [art, stichwort, angabe, zusatz]) – ein Satz als erster Eintrag steht darüber
const frageHtml = t => !Array.isArray(t) ? `<p>${esc(t)}</p>` : (typeof t[0] === 'string' ? `<p>${esc(t[0])}</p>` : '') + folgenHtml(t.filter(Array.isArray), 'folgen');
export const frage = (titel, text, ja = 'Ja', nein = 'Abbrechen') => dialog(titel, frageHtml(text), { okText: ja, abbrechen: nein, gefahr: gefahrErkannt(ja) || /lösch|entfern|verwerf|stornier|leeren/i.test(ja) }).then(Boolean);
export const hinweis = (titel, html) => dialog(titel, html, { knoepfe: '<button class="b primaer" value="ok">OK</button>' });

/** Formularfelder: [schlüssel, beschriftung, art, optionen] → HTML; art: text|zahl|datum|zeit|textlang|wahl|janein|check */
// Abhängige Auswahllisten: Unterliste folgt dem Oberfeld im selben Dialog bzw. Formular
const NACH = new Map();
const nachAbgleich = e => {
  const el = e.target; if (!el?.dataset?.k) return;
  const box = el.closest('dialog') || el.closest('.raster') || document;
  for (const f of box.querySelectorAll(`input[data-nach="${el.dataset.k}"]`)) {
    const lid = f.dataset.liste, n = NACH.get(lid), dl = lid && document.getElementById(lid);
    if (n && dl) dl.innerHTML = werteNach(n.G, el.value, n.form).map(x => `<option value="${esc(x)}">`).join('');
  }
};
if (typeof document !== 'undefined') { document.addEventListener('input', nachAbgleich); document.addEventListener('change', nachAbgleich); }
// Feldart „auswahl“ (Liste 12.12.2026): Auswahlliste; „anderer Wert …“ macht daraus ein Textfeld. Abhängige Listen (opt.nach) folgen dem Oberfeld.
const FREI = '\u0001frei';
// Einträge: 'wert' · [wert, text, { daten }] (data-* am Eintrag) · { name, werte: [...] } als Gruppe (optgroup)
const wertVon = x => String(Array.isArray(x) ? x[0] : x);
const flach = W => W.flatMap(x => x && typeof x === 'object' && !Array.isArray(x) ? x.werte || [] : [x]);
const auswahlOption = (x, v) => { const [w, t, d] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(w)}"${Object.entries(d || {}).map(([k, y]) => ` data-${k}="${esc(y)}"`).join('')} ${String(w) === String(v) ? 'selected' : ''}>${esc(t ?? w)}</option>`; };
const auswahlOptionen = (W, v) => { let erst = true; const o = x => { const h = auswahlOption(x, erst ? v : '\u0002'); if (String(wertVon(x)) === String(v)) erst = false; return h; };   // gleicher Wert mehrfach: nur der erste ist gewählt
  return `<option value="">– bitte wählen –</option>${v && !flach(W).some(x => wertVon(x) === String(v)) ? `<option selected>${esc(v)}</option>` : ''}${W.map(x => x && typeof x === 'object' && !Array.isArray(x) ? `<optgroup label="${esc(x.name)}">${(x.werte || []).map(o).join('')}</optgroup>` : o(x)).join('')}<option value="${FREI}">anderer Wert …</option>`; };
/** Werte einer abhängigen Auswahl: nach.optionen(werte der Oberfelder) oder Gruppen nach dem einen Oberfeld */
const nachWerte = (n, wert, box) => n.optionen ? n.optionen(Object.fromEntries(n.felder.map(f => [f, typeof box === 'function' ? box(f) : box?.querySelector(`[data-k="${f}"]`)?.value ?? '']))) : werteNach(n.G, wert, n.form);
const nachFelder = nach => Array.isArray(nach.feld) ? nach.feld : [nach.feld];
/** Wert in ein Formularfeld setzen; eine Auswahlliste bekommt den Wert als Eintrag, wenn er fehlt */
export function feldSetzen(el, v) {
  if (el?.tagName === 'SELECT' && v && ![...el.options].some(o => o.value === String(v))) el.insertAdjacentHTML('afterbegin', `<option>${esc(v)}</option>`);
  if (el) el.value = v;
}
if (typeof document !== 'undefined') document.addEventListener('change', e => {
  const el = e.target;
  if (el?.tagName === 'SELECT' && el.dataset.frei && el.value === FREI) {   // „anderer Wert …“: Textfeld an derselben Stelle
    const i = document.createElement('input'); i.id = el.id; i.dataset.k = el.dataset.k; i.maxLength = 200; i.placeholder = 'Wert eingeben'; if (el.required) i.required = true; if (el.dataset.nach) i.dataset.nachfrei = el.dataset.nach;
    el.replaceWith(i); i.focus(); return;
  }
  if (!el?.dataset?.k) return;
  const box = el.closest('dialog') || el.closest('.raster') || document;
  for (const f of box.querySelectorAll(`select[data-frei][data-nach~="${el.dataset.k}"]`)) { const n = NACH.get(f.id); if (n) { const W = nachWerte(n, el.value, box); f.innerHTML = auswahlOptionen(W, flach(W).some(x => wertVon(x) === f.value) ? f.value : ''); } }
});
const mfEintrag = (x, max, platz, name) => `<span class="mf-eintrag"><input value="${esc(x)}" maxlength="${max}" placeholder="${esc(platz)}" aria-label="${esc(name)}"><button type="button" class="b mini ohnerand" data-mfweg title="Eintrag entfernen" aria-label="Eintrag entfernen">×</button></span>`;
if (typeof document !== 'undefined') document.addEventListener('click', e => {
  const plus = e.target.closest?.('[data-mfplus]'), weg = e.target.closest?.('[data-mfweg]');
  if (plus) { const m = plus.closest('[data-mehrfach]'); plus.insertAdjacentHTML('beforebegin', mfEintrag('', m.dataset.max, m.dataset.platz, m.dataset.name)); plus.previousElementSibling.querySelector('input').focus(); }
  else if (weg) { const m = weg.closest('[data-mehrfach]'), E = m.querySelectorAll('.mf-eintrag'); if (E.length > 1) weg.closest('.mf-eintrag').remove(); else weg.closest('.mf-eintrag').querySelector('input').value = ''; m.querySelector('input')?.focus(); }
});
// ---------- Textfelder mit Vorschlägen (Lastenheft 16.12.2026, 2.2; vereinheitlicht 30.12.2026): Anzeige und Tasten in feldliste.js, Regeln in vorschlagsliste.js.
// Freier Text bleibt erlaubt. Nie list="…": Das zeigt die Liste des Browsers, die sich nicht gestalten lässt.
const FELD_ROLLE = 'autocomplete="off" role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false"';
/** Attribute eines <input>, dessen Vorschläge im <datalist id="lid"> stehen; trenner: mehrere Angaben in einem Feld (z. B. „;“ bei Mailadressen) */
export const listenAttr = (lid, trenner = '') => `data-liste="${esc(lid)}"${trenner ? ` data-trenner="${esc(trenner)}"` : ''} ${FELD_ROLLE}`;
/** Feld mit festen Werten (Prüfergebnis, Dokumentkopf): Enter nimmt gleich den ersten Treffer */
export function combobox(name, werte, wert = '', { id = '', max = 120, platz = '' } = {}) {
  return `<div class="combobox"><input id="${esc(id || 'cb-' + name)}" data-k="${esc(name)}" value="${esc(wert)}" maxlength="${max}" ${FELD_ROLLE}
    data-cb='${esc(JSON.stringify(werte || []))}' ${platz ? `placeholder="${esc(platz)}"` : ''}></div>`;
}
/** Offene Konflikte (Datensatz → Feld → Konflikte) für die Marke „⚠“ an Feldern (21.12.2026); gesetzt von konfliktui.js */
let KONFLIKTE = new Map();
export const konflikteSetzen = m => { KONFLIKTE = m instanceof Map ? m : new Map(); };
export const konflikteHol = () => KONFLIKTE;
/** Marke „⚠“ für ein Feld eines Datensatzes ('' ohne offenen Konflikt) – für Formulare außerhalb von felder() */
export const konfliktMarke = (id, feld, feldName = '') => (id ? markeHtml(id, feld, KONFLIKTE.get(id)?.get(feld), feldName, esc) : '');
export function felder(liste, werte = {}, praefix = 'f-') {
  // Marke nur für ganze Datensätze (aus hol()/liste(), erkennbar an _v) – nicht für Teilobjekte wie Adressen, die eigene Kennungen tragen
  const ds = werte && werte._v !== undefined && typeof werte.id === 'string' ? werte.id : '';
  return liste.map(([k, name, art = 'text', opt = {}]) => {
    const km = ds ? konfliktMarke(ds, k, name) : '', fuer = km ? ` for="${praefix + k}"` : '';   // for: die Beschriftung bleibt beim Feld, nicht beim Knopf der Marke
    const v = werte[k] ?? opt.std ?? '', altleer = !!opt.altleer && !String(v).trim(), id = praefix + k, pf = opt.pflicht && !altleer ? ' required' : opt.stern ? ' aria-required="true"' : '', ro = opt.nurLesen ? ' disabled' : '';
    const hilfe = opt.hilfe ? `<small class="mut">${esc(opt.hilfe)}</small>` : '';
    const breit = art === 'textlang' || opt.breit ? ' breit' : '';
    if (art === 'mehrfach') {   // Liste 13.12.2026: mehrere Einträge als einzelne Felder mit ＋ / × statt einer durch Komma getrennten Liste; lesen() liefert string[]
      const L = (Array.isArray(v) ? v : String(v || '').split(',')).map(x => String(x).trim()).filter(Boolean);
      return `<div class="feld breit"><span>${esc(name)}${km}</span><span class="mehrfach" id="${id}" data-mehrfach="${k}" data-max="${opt.max || 60}" data-platz="${esc(opt.platz || '')}" data-name="${esc(name)}">${(L.length ? L : ['']).map(x => mfEintrag(x, opt.max || 60, opt.platz || '', name)).join('')}<button type="button" class="b klein" data-mfplus title="weiteren Eintrag hinzufügen" aria-label="${esc(name)}: weiteren Eintrag hinzufügen">＋</button></span>${hilfe}</div>`;
    }
    if (art === 'check') return `<label class="check${breit}"${fuer}><input type="checkbox" id="${id}" data-k="${k}" ${v ? 'checked' : ''}${ro}> ${esc(name)}${km}</label>`;
    let feld;
    if (art === 'textlang') feld = `<textarea id="${id}" data-k="${k}" rows="${opt.zeilen || 3}" maxlength="${opt.max || 4000}"${pf}${ro}>${esc(v)}</textarea>`;
    else if (art === 'wahl' || art === 'janein') {
      const w = art === 'janein' ? ['Ja', 'Nein'] : (typeof opt.werte === 'function' ? opt.werte() : opt.werte || []);
      const GR = opt.gruppen || null, alle = GR ? GR.flatMap(g => g.werte) : w;   // opt.gruppen = [{ name, werte }]: Liste mit Gruppenüberschriften
      const hat = alle.some(x => (Array.isArray(x) ? x[0] : x) === v);
      const o1 = x => { const [wv, wt] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(wv)}" ${String(wv) === String(v) ? 'selected' : ''}>${esc(wt)}</option>`; };
      feld = `<select id="${id}" data-k="${k}"${pf}${ro}><option value="">${esc(opt.leer || '– bitte wählen –')}</option>${!hat && v ? `<option selected>${esc(v)}</option>` : ''}${GR ? GR.map(g => `<optgroup label="${esc(g.name)}">${g.werte.map(o1).join('')}</optgroup>`).join('') : w.map(o1).join('')}</select>${opt.symbolwahl ? `<button type="button" class="b klein symwahl" data-symwahl="${id}">Symbol wählen …</button>` : ''}`;
    } else if (art === 'auswahl') {
      // nach = { feld, gruppen, form } (eine Oberliste) oder { feld: [felder], optionen: werte => Einträge } (mehrere Oberfelder, Gruppen möglich)
      const nach = opt.nach; let W = typeof opt.werte === 'function' ? opt.werte() : opt.werte || [];
      if (nach) { const G = typeof nach.gruppen === 'function' ? nach.gruppen() : nach.gruppen, n = { G, form: nach.form, optionen: nach.optionen, felder: nachFelder(nach) }; NACH.set(id, n); W = nachWerte(n, werte[n.felder[0]], f => werte[f] ?? liste.find(x => x[0] === f)?.[3]?.std ?? ''); }
      feld = `<select id="${id}" data-k="${k}" data-frei="1"${nach ? ` data-nach="${esc(nachFelder(nach).join(' '))}"` : ''}${pf}${ro}>${auswahlOptionen(W, v)}</select>`;
    } else if (art === 'liste') {
      const lid = id + '-l', nach = opt.nach;   // nach = { feld, gruppen, form? }: Werte abhängig vom Feld „feld“ (z. B. Typen des gewählten Herstellers)
      let W = typeof opt.werte === 'function' ? opt.werte() : opt.werte || [];
      if (nach) { const G = typeof nach.gruppen === 'function' ? nach.gruppen() : nach.gruppen; NACH.set(lid, { G, form: nach.form }); W = werteNach(G, werte[nach.feld], nach.form); }
      feld = `<input id="${id}" data-k="${k}" ${listenAttr(lid)} value="${esc(v)}" maxlength="${opt.max || 200}"${nach ? ` data-nach="${esc(nach.feld)}"` : ''}${pf}${ro}><datalist id="${lid}">${W.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
    } else {
      const typ = { zahl: 'text', datum: 'date', zeit: 'time', email: 'email', tel: 'tel' }[art] || 'text';
      const im = art === 'zahl' ? ' inputmode="decimal"' : '';
      feld = `<input id="${id}" data-k="${k}" type="${typ}"${im} value="${esc(v)}" maxlength="${opt.max || 200}"${pf}${ro}${opt.platz ? ` placeholder="${esc(opt.platz)}"` : ''}>`;
    }
    return `<label class="feld${breit}"${fuer}><span>${esc(name)}${altleer ? optMarke('fehlt noch') : opt.pflicht || opt.stern ? ' *' : opt.optional ? optMarke(opt.optional) : ''}${km}</span>${feld}${hilfe}</label>`;   // pflicht = „*“ · altleer = ältere Datensätze ohne Wert bleiben speicherbar · optional = true oder Text („leer: …“); ohne Zusatz = sollte ausgefüllt werden; Nebensächliches kennzeichnet optional.js (30.12.2026)
  }).join('');
}
/** Bemerkungsfeld in einer Zeile oder Tabelle: eine Zeile hoch, Enter macht einen Umbruch, wächst mit dem Text (taWachs; attr: fertige Attribute, wert: Text) */
export const zeilenFeld = (attr, wert) => `<textarea rows="1" data-waechst ${attr}>${esc(wert)}</textarea>`;
/** Feld im Dialog nur zeigen, solange die Auswahl einen der Werte hat (Felder nur, wo sie gelten) */
export function nurBei(d, feld, wahl, ...werte) {
  const f = $(feld, d).closest('label'), s = $(wahl, d), stand = () => { f.hidden = !werte.includes(s.value); };
  stand(); s.addEventListener('change', stand);
}
/** liest Felder mit data-k aus einem Bereich */
export function lesen(bereich) {
  const o = {};
  for (const el of $$('[data-k]', bereich)) o[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value.trim();
  for (const m of $$('[data-mehrfach]', bereich)) o[m.dataset.mehrfach] = $$('input', m).map(i => i.value.trim()).filter(Boolean);
  return o;
}
/** Feld als fehlerhaft kennzeichnen (sichtbar und für Vorleseprogramme), bis es geändert wird */
export function feldFalsch(el) {
  el.setAttribute('aria-invalid', 'true');
  const weg = () => { el.removeAttribute('aria-invalid'); el.removeEventListener('input', weg); el.removeEventListener('change', weg); };
  el.addEventListener('input', weg); el.addEventListener('change', weg);
}
export function pflicht(bereich) {
  for (const el of $$('[required]', bereich)) if (!el.value.trim()) { feldFalsch(el); el.focus(); throw new Error(`Bitte „${el.closest('label,.feld')?.querySelector('span')?.textContent.replace(' *', '') || 'Pflichtfeld'}“ ausfüllen.`); }
}

// ---------- SHA-256 (für Prüfreihenfolge und Offline-Anmeldung; läuft auch ohne https)
const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
export function sha256(text) {
  const b = typeof text === 'string' ? new TextEncoder().encode(text) : text;
  const l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n); m.set(b); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8); dv.setUint32(n - 8, Math.floor(l / 2 ** 29));
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), W = new Uint32Array(64);
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) W[i] = (r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3)) + W[i - 16] + (r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10)) + W[i - 7];
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
}

// ---------- Unterschrift (Zeichenfläche)
export function unterschriftFeld(canvas) {
  // seit 1.7.0: nur Strichdaten (relativ 0…1), kein Bild – die Anzeige ist ein SVG-Pfad (signatur.js)
  const ctx = canvas.getContext('2d'); let an = false, S = [];
  // Lastenheft 16.12.2026 (2.6): am Handy hochkant das Unterschriftsfeld quer – Vollbild mit Querformat-Sperre, sonst der Dialog um 90° gedreht;
  // die Striche werden in Feldkoordinaten zurückgerechnet (drehePunkt in signatur.js), gespeichert wird immer „von links nach rechts“
  const dlg = canvas.closest('dialog'), mq = matchMedia('(max-width: 700px) and (orientation: portrait)');
  let gedreht = false;
  const lage = () => { if (an) return; gedreht = !!dlg && mq.matches && !dlg.classList.contains('sig-gesperrt'); dlg?.classList.toggle('sig-gedreht', gedreht); };
  if (dlg && matchMedia('(max-width: 700px)').matches) {
    dlg.classList.add('sig-quer'); canvas.insertAdjacentHTML('beforebegin', '<p class="sig-hinweis klein mut">Handy quer halten – oder hier quer unterschreiben.</p>');
    (async () => { try { await dlg.requestFullscreen?.(); await screen.orientation.lock('landscape'); dlg.classList.add('sig-gesperrt'); } catch (e) { /* nicht möglich: gedrehte Darstellung */ } lage(); })();
    mq.addEventListener?.('change', lage);
    dlg.addEventListener('close', () => { mq.removeEventListener?.('change', lage); try { screen.orientation.unlock?.(); } catch (e) { /* */ } if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); });
    lage();
  }
  const pos = e => { const r = canvas.getBoundingClientRect(), p = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; return gedreht ? [p[1], 1 - p[0]] : p; };
  const px = ([x, y]) => [x * canvas.width, y * canvas.height];
  ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.strokeStyle = '#111';
  canvas.addEventListener('pointerdown', e => { an = true; canvas.setPointerCapture(e.pointerId); const p = pos(e); S.push([p]); ctx.beginPath(); ctx.moveTo(...px(p)); });
  canvas.addEventListener('pointermove', e => { if (!an) return; const p = pos(e); S[S.length - 1].push(p); ctx.lineTo(...px(p)); ctx.stroke(); });
  canvas.addEventListener('pointerup', () => { an = false; });
  return { leer: () => !S.some(s => s.length > 1), loeschen: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); S = []; }, striche: () => S.map(s => s.map(p => [...p])) };
}

/** Bild verkleinern (Fotos an Mängeln: 1280 px) */
export async function verkleinern(datei, max = 1280) {
  if (!/^image\/(jpeg|png|webp)/.test(datei.type)) return datei;
  const bmp = await createImageBitmap(datei).catch(() => null);
  if (!bmp) return datei;
  const f = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise(r => c.toBlob(b => r(b || datei), 'image/jpeg', 0.85));
}
export const dateiWahl = (accept = '', mehrere = false) => new Promise(res => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = mehrere;
  i.addEventListener('change', () => res(mehrere ? [...i.files] : i.files[0] || null)); i.click();
});
/** Blob → Base64 (für die Übergabe an die Android-App) */
export const blobB64 = async b => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export function herunterladen(name, inhalt, typ = 'application/json') {
  const blob = inhalt instanceof Blob ? inhalt : new Blob([inhalt], { type: typ });
  // Android-App: Die WebView kann keine blob:-Adressen herunterladen – die App legt die Datei im Ordner „Downloads“ ab
  if (window.SBAndroid?.speichern) { blobB64(blob).then(b => window.SBAndroid.speichern(name, b, blob.type || typ, false)); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(inhalt instanceof Blob ? inhalt : new Blob([inhalt], { type: typ }));
  a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

/** Schlüssel der Darstellung; aufbau = '' (klassisch, Menü oben) oder 'app' (wie die App, Menü links – 22.12.2026) */
export const DESIGN_TEILE = ['modus', 'farbe', 'form', 'aufbau'];
/** Darstellung: Farbmodus (auto/hell/dunkel), Farbe, Form, Aufbau – gemerkt im Browser, damit sie schon vor der Anmeldung stimmt.
 *  gilt = 'konto': Kopie der Darstellung des Kontos (alle Geräte), 'geraet': nur hier (22.12.2026) */
const designLesen = () => { try { return JSON.parse(localStorage.getItem('servicebuch-design') || '{}') || {}; } catch (e) { return {}; } };
/** Ohne Angabe: eine schon früher am Gerät gewählte Darstellung bleibt am Gerät, sonst gilt die des Kontos */
export const designGilt = (d = designLesen()) => d.gilt || (DESIGN_TEILE.some(k => d[k]) ? 'geraet' : 'konto');
export function designAnwenden() {
  const d = designLesen(); if (d.farbe === 'assistant') return designSetzen({ farbe: 'papier' });   // alter Name des Designs „Papier“
  const h = document.documentElement; for (const k of DESIGN_TEILE) { if (d[k]) h.dataset[k] = d[k]; else delete h.dataset[k]; } return d; }
export function designSetzen(x) { const alt = designLesen(), d = { ...alt, gilt: designGilt(alt), ...x }; try { localStorage.setItem('servicebuch-design', JSON.stringify(d)); } catch (e) { /* ohne Speicher */ } return designAnwenden(); }
/** Darstellung des angemeldeten Kontos übernehmen (nach Anmeldung und Abgleich); alle = Einstellung „darstellung“ */
export function designVomKonto(alle, kontoId) {
  if (!alle || !kontoId || designGilt() !== 'konto') return;
  const w = alle['b_' + kontoId] || {}, d = designLesen();
  if (DESIGN_TEILE.some(k => (d[k] || '') !== (w[k] || ''))) designSetzen({ gilt: 'konto', ...Object.fromEntries(DESIGN_TEILE.map(k => [k, w[k] || ''])) });
}
designAnwenden();

// ---------- Bluetooth (nur in der Android-App): Auswahl des PCs für den Abgleich ohne Netzwerk
/** In Android gekoppelte Bluetooth-Geräte (nur in der App) → {geraete:[{name, adresse}]} | {fehler} | null (kein Bluetooth-Weg, z. B. am Laptop) */
export function btListe() { try { return window.SBAndroid?.btGeraete ? JSON.parse(window.SBAndroid.btGeraete()) : null; } catch (e) { return { fehler: 'Bluetooth nicht verfügbar.' }; } }
/** Auswahlfeld für den PC; fehlt die Berechtigung „Geräte in der Nähe“, wird sie erfragt und die Liste danach neu aufgebaut */
export function btAuswahl(id, gewaehlt = '') {
  const l = btListe(); if (!l) return '';
  if (l.fehler === 'berechtigung') return `<span id="${id}-ber">Die App braucht dafür die Berechtigung „Geräte in der Nähe“. <button type="button" class="b mini imtext" data-a="btBerechtigung">Erlauben</button></span>`;
  if (l.fehler) return `<span class="fehler">${esc(l.fehler)}</span> <button type="button" class="b mini imtext" data-a="btEinst">Bluetooth-Einstellungen</button>`;
  return `<select id="${id}" aria-label="PC für Bluetooth"><option value="">– PC wählen –</option>${l.geraete.map(d => `<option value="${esc(d.adresse)}" ${d.adresse === gewaehlt ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select> <button type="button" class="b mini" data-a="btEinst">PC fehlt? Bluetooth-Einstellungen</button>`;
}
export const btGewaehlt = id => { const el = $('#' + id); return el?.value ? { adresse: el.value, name: el.selectedOptions[0].textContent, kanal: parseInt($('#' + id + '-kanal')?.value, 10) || 22 } : null; };
A.btEinst = () => window.SBAndroid?.btEinstellungen?.();
A.btBerechtigung = () => { window.btBerErgebnis = () => { if (document.body.classList.contains('anmeldeseite')) A.geraetKoppeln(); else UI.neuZeichnen(); }; window.SBAndroid?.btBerechtigung?.(); };

// ---------- Reiterleisten: beim Wechsel des Reiters bleibt die Leiste an ihrer Stelle (statt an den Anfang zu springen), der gewählte Reiter bleibt sichtbar
const LEISTEN = '.seitenmenue, .reiterleiste, .unterreiter, .kopf nav', leistenStand = new Map();
const leistenKey = e => (location.hash.split('/')[1] || '') + '|' + (e.id || e.className);
document.addEventListener('scroll', e => { const t = e.target; if (t instanceof Element && t.matches(LEISTEN)) leistenStand.set(leistenKey(t), t.scrollLeft); }, true);
function leistenRichten() {
  for (const e of document.querySelectorAll(LEISTEN)) {
    if (e.dataset.sl) continue;
    e.dataset.sl = '1';
    if (e.scrollWidth <= e.clientWidth) continue;
    const x = leistenStand.get(leistenKey(e)); if (x) e.scrollLeft = x;
    const a = e.querySelector('.aktiv, [aria-current]'); if (!a) continue;
    const r = a.getBoundingClientRect(), R = e.getBoundingClientRect();
    if (r.left < R.left) e.scrollLeft -= R.left - r.left + 12; else if (r.right > R.right) e.scrollLeft += r.right - R.right + 12;
  }
}
new MutationObserver(leistenRichten).observe(document.documentElement, { childList: true, subtree: true });

/** Lesezugriff in einem laufenden Vorgang (30.12.2026): Felder gesperrt, Knöpfe zum Ändern weg. Es bleibt nur, was etwas zeigt; der Server lehnt Änderungen ohnehin ab */
const ZEIGT = ['wkZeigen', 'mxDetails', 'prSgAuf', 'iaReiter', 'ckDruck', 'prProtokollAuf', 'ibProtokollAuf', 'ibZurueckziehen', 'dokOeffnen'];
export function nurLesen(w) {
  if (!w) return;
  w.querySelectorAll('input,select,textarea,button.mz').forEach(x => { x.disabled = true; });
  w.querySelectorAll('[data-a]:not(.mz)').forEach(x => { if (!ZEIGT.includes(x.dataset.a)) x.remove(); });
}
