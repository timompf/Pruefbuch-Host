// BMA Servicebuch – Geräte wie im Geräteverzeichnis: eine Tabelle, oben die Eingabezeile, darunter die erfassten Geräte in denselben Spalten (Entwurf 29.12.2026, Gerätetabelle).
// Jede Spalte hat eine Auswahl, die sich nach den übrigen richtet (geraetewahl.js); freie Eingaben bleiben erlaubt. Am PC klappt sie unter dem Feld auf, am Handy öffnet sich eine
// Auswahl über die ganze Höhe. Dieselben Felder stehen im Geräte-Dialog (dialogBinden). Gemeinsam für Anlagentechnik (anlage.js) und Vorgang (ibnanlage.js).
import { A, UI, $, $$, esc, klein, dialog, mehrzahl, toast, feldSetzen } from './kern.js';
import * as F from './fach.js';
import * as W from './geraetewahl.js';
import * as PG from './punktgeraete.js';
import * as NZ from './netzzentrale.js';
import { istHandy } from './breite.js';
import { zeileHtml, kopfzeileHtml, datenHtml, text } from './eintragsliste.js';

const MAX = 60, NAME = Object.fromEntries(W.SPALTEN);
const ZEILEN = new Map();                      // Schlüssel → { z, anlegen(z), geaendert(z) } – die Eingabe übersteht das Neuzeichnen (Abgleich)
const LEER = () => W.zeileAus(null);
let HAUS = '';                                 // Hersteller der zuletzt gezeigten Anlage (Reihenfolge der Vorschläge, auch im Dialog)
let NR = 0, OFFEN = null, STUMM = false, NEU = '';      // OFFEN: aufgeklappte Auswahl { el, box, liste, akt }

/** Herstellerliste für Geräte und Netzteile: Auswahlliste „Hersteller“ plus Marken und unabhängige Hersteller der Typliste */
export function geraetHersteller() {
  const da = new Set(), r = [];
  for (const h of [...F.herstellerListe(), ...Object.keys(F.GERAETETYPEN.marken || {}), ...(F.GERAETETYPEN.unabhaengig || [])]) { const m = String(h || '').trim(); if (m && !da.has(m.toLowerCase())) { da.add(m.toLowerCase()); r.push(m); } }
  return r;
}
/** Name des Reiters: „Geräte“; hat der Anlagentyp eine eigene Prüfliste „Geräte“ (z. B. RWA), „Geräteaufstellung“ */
export const reiterTitel = t => (t.seiten || []).some(s => s.titel === 'Geräte') ? 'Geräteaufstellung' : 'Geräte';
const kat = () => F.GERAETETYPEN;
const opt = () => ({ katalog: kat(), typen: W.alleTypen(kat(), F.eigeneGeraetetypen()), hersteller: geraetHersteller() });
const anzeige = (z, sp) => sp === 'art' ? W.artName(z.art, kat()) : z[sp] || '';
const PLATZ = { art: 'z. B. FSD', hersteller: 'z. B. Hekatron', typ: 'Typ oder Art.-Nr.', bez: 'Bezeichnung', anz: '1', vds: 'G …' };

// ---------- Eingabezeile
const feldHtml = (sp, z, id) => `<label class="gt-feld gt-${sp}"><span${id === 'gt' ? ' class="sl-titel"' : ''}>${esc(NAME[sp])}</span><input id="${id}-${sp}" data-gt="${sp}" value="${esc(anzeige(z, sp))}" placeholder="${esc(PLATZ[sp])}" maxlength="${sp === 'anz' ? 4 : 200}" autocomplete="off" spellcheck="false"${sp === 'anz' ? ' inputmode="numeric"' : ' role="combobox" aria-expanded="false" aria-autocomplete="list" aria-haspopup="listbox"'}></label>`;
/** Eingabezeile am Kopf der Tabelle; anlegen(z) speichert und liefert die Kennung des neuen Geräts (wirft bei Fehlern) */
function eingabeHtml(key, anlegen) {
  const x = ZEILEN.get(key) || { z: LEER() }; ZEILEN.set(key, { ...x, anlegen });
  return `<div class="gt-zeile gt-neu" data-key="${esc(key)}" role="group" aria-label="Gerät eintragen"><div class="gt-felder">${W.SPALTEN.map(([sp]) => feldHtml(sp, x.z, 'gt')).join('')}
      <span class="gt-aktion"><button type="button" class="b primaer" data-a="gzAnlegen">Anlegen</button><button type="button" class="b mini gt-leeren" data-a="gzLeeren" aria-label="Eingabe leeren" title="Eingabe leeren">×</button></span></div>
    <p class="gt-stand klein" role="status">${standText(x.z)}</p></div>`;
}
function standText(z) {
  const o = opt(), t = W.typDerZeile(z, o.katalog, o.typen);
  if (t?.unsicher && t.vds && z.vds === t.vds) return '<span class="rot">VdS-Nummer unsicher, bitte am Typschild prüfen.</span>';
  if (t || !['art', 'hersteller', 'typ', 'bez', 'vds'].some(k => z[k])) return '';
  const { typen, filter } = W.passende(o.typen, o.katalog, z); if (!filter.length) return '';
  return `<span class="mut">${typen.length ? `${mehrzahl(typen.length, 'passender Typ', 'passende Typen')} für ${esc(filter.join(', '))}` : 'Kein Typ in der Liste. Die Angaben werden so übernommen.'}</span>`;
}
const behaelter = el => el?.closest?.('.gt-zeile'), zu = el => ZEILEN.get(behaelter(el)?.dataset.key);
function setze(b, z, ausser = null) {
  const x = ZEILEN.get(b.dataset.key); x.z = z;
  for (const i of $$('[data-gt]', b)) if (i !== ausser && i.value !== anzeige(z, i.dataset.gt)) i.value = anzeige(z, i.dataset.gt);
  const s = $('.gt-stand', b); if (s) s.innerHTML = standText(z);
  x.geaendert?.(z);
}
/** Text eines Felds übernehmen (Verlassen, Enter): bei der Art zählt nur eine bekannte */
function festlegen(el) {
  const b = behaelter(el), x = zu(el); if (!x) return; const sp = el.dataset.gt, v = el.value.trim();
  if (v === anzeige(x.z, sp)) return;
  if (sp !== 'art') return setze(b, sp === 'anz' ? { ...x.z, anz: v } : W.nehmen(x.z, sp, v, opt()));
  const id = v ? W.artFinden(v, kat()) : ''; setze(b, v && !id ? x.z : W.nehmen(x.z, 'art', id, opt()));
}

// ---------- Auswahl
const eintragHtml = e => `<b>${esc(e.titel)}${e.unsicher ? ' <span class="marke gelb">unsicher</span>' : ''}</b>${e.neben || e.zahl ? `<span class="gt-neben">${esc(e.neben || mehrzahl(e.zahl, 'Typ', 'Typen'))}</span>` : ''}${e.unter ? `<small>${esc(e.unter)}</small>` : ''}`;
const trenner = (L, i) => L[i].fremd && !L[i - 1]?.fremd ? 'andere Hersteller' : '';
/** ohne gewählten Hersteller stehen Typen vom Hersteller der Zentrale bzw. Anlage vorn */
function vorschlaege(x, sp, q, z) {
  const v = W.vorschlaege(sp, q, z, opt()), m = !z.hersteller && ['typ', 'bez', 'vds'].includes(sp) && x.haus ? klein(F.markeVon(x.haus)) : '';
  return m ? { ...v, liste: [...v.liste.filter(e => klein(e.marke || '') === m), ...v.liste.filter(e => klein(e.marke || '') !== m)] } : v;
}
const filterText = f => f.length ? `passend zu ${f.map(esc).join(', ')}` : '';
const suchtext = (el, x) => el.value.trim() === anzeige(x.z, el.dataset.gt) ? '' : el.value;      // unverändert: ganze Auswahl zeigen
function oeffnen(el, frei = false) {
  const x = zu(el), sp = el.dataset.gt; if (!x || sp === 'anz') return;
  const q = suchtext(el, x), { liste, filter } = vorschlaege(x, sp, q, frei ? { ...LEER(), [sp]: x.z[sp] } : x.z);
  if (OFFEN?.el !== el) { schliessen(); const box = document.createElement('div'); box.className = 'gt-auswahl'; box.id = 'gt-auswahl-' + (++NR); (el.closest('dialog') || document.body).append(box); OFFEN = { el, box }; el.setAttribute('aria-controls', box.id + '-l'); el.setAttribute('aria-expanded', 'true');
    box.addEventListener('mousedown', e => e.preventDefault());      // Fokus bleibt im Feld
    box.addEventListener('click', e => { if (e.target.closest('[data-gtfrei]')) return oeffnen(el, true); const o = e.target.closest('[data-i]'); if (o) waehlen(+o.dataset.i); }); }
  const L = liste.slice(0, MAX), vorn = q && (sp === 'art' || sp === 'hersteller') && L.length ? 0 : -1; Object.assign(OFFEN, { liste: L, akt: -1 });
  OFFEN.box.innerHTML = `${filter.length ? `<p class="gt-filter"><span>${filterText(filter)}</span><button type="button" class="b mini" data-gtfrei tabindex="-1">Alle zeigen</button></p>` : ''}
    ${L.length ? `<ul role="listbox" id="${OFFEN.box.id}-l" aria-label="${esc(NAME[sp])}">${L.map((e, i) => `${trenner(L, i) ? `<li class="gt-trenner" role="presentation">${trenner(L, i)}</li>` : ''}<li role="option" id="${OFFEN.box.id}-${i}" data-i="${i}" class="gt-eintrag" aria-selected="false">${eintragHtml(e)}</li>`).join('')}</ul>` : `<p class="mut klein gt-nichts">${sp === 'art' ? 'Diese Art gibt es nicht.' : 'Nichts Passendes in der Liste. Deine Eingabe wird so übernommen.'}</p>`}
    ${liste.length > MAX ? `<p class="mut klein gt-nichts">${liste.length - MAX} weitere. Tippe, um einzugrenzen.</p>` : ''}`;
  if (vorn >= 0) markiere(0); else el.removeAttribute('aria-activedescendant');
  legen();
}
function legen() {
  if (!OFFEN) return; const { el, box } = OFFEN; if (!el.isConnected) return schliessen();
  const r = el.getBoundingClientRect(), b = Math.min(Math.max(r.width, 420), innerWidth - 16), unten = innerHeight - r.bottom - 12, oben = r.top - 12, hoch = unten < 220 && oben > unten;
  box.style.width = b + 'px'; box.style.left = Math.max(8, Math.min(r.left, innerWidth - b - 8)) + 'px'; box.style.maxHeight = Math.min(380, hoch ? oben : unten) + 'px';
  box.style.top = hoch ? 'auto' : r.bottom + 4 + 'px'; box.style.bottom = hoch ? innerHeight - r.top + 4 + 'px' : 'auto';
}
function schliessen() { if (!OFFEN) return; const { el, box } = OFFEN; OFFEN = null; box.remove(); el.setAttribute('aria-expanded', 'false'); el.removeAttribute('aria-controls'); el.removeAttribute('aria-activedescendant'); }
function markiere(i) {
  const { el, box, liste } = OFFEN; if (!liste.length) return; OFFEN.akt = (i + liste.length) % liste.length;
  for (const o of $$('[data-i]', box)) { const an = +o.dataset.i === OFFEN.akt; o.classList.toggle('akt', an); o.setAttribute('aria-selected', an); if (an) { o.scrollIntoView({ block: 'nearest' }); el.setAttribute('aria-activedescendant', o.id); } }
}
function uebernehmen(b, sp, e) { setze(b, W.nehmen(ZEILEN.get(b.dataset.key).z, sp, e.wert, { ...opt(), e: ['typ', 'bez', 'vds'].includes(sp) ? (sp === 'typ' ? { ...e, typ: e.wert } : e) : null })); }
function waehlen(i) { const { el, liste } = OFFEN, e = liste[i]; if (!e) return; schliessen(); uebernehmen(behaelter(el), el.dataset.gt, e); el.focus(); el.setSelectionRange?.(el.value.length, el.value.length); }
/** Auswahl am Handy: eigenes Fenster mit Suche oben, Einträge zweizeilig */
async function blatt(el) {
  const b = behaelter(el), x = zu(el), sp = el.dataset.gt; if (!x) return; let L = [], frei = false;
  const r = await dialog(NAME[sp] + ' wählen', `<input type="search" id="gt-suche" placeholder="Suchen oder eingeben" aria-label="${esc(NAME[sp])} suchen oder eingeben" autocomplete="off" enterkeyhint="done"><div id="gt-treffer" class="gt-blatt" aria-live="polite"></div>`,
    { knoepfe: `<button type="button" class="b" data-zu>Zurück</button>${anzeige(x.z, sp) ? '<button class="b" value="leer">Feld leeren</button>' : ''}` }, d => {
      d.classList.add('sw-dialog', 'gt-dialogwahl'); const s = $('#gt-suche', d);
      const zeichne = () => { const q = s.value.trim(), v = vorschlaege(x, sp, q, frei ? { ...LEER(), [sp]: x.z[sp] } : x.z); L = v.liste.slice(0, MAX);
        const genau = L.some(e => klein(e.titel) === klein(q));
        $('#gt-treffer', d).innerHTML = `${v.filter.length ? `<p class="gt-filter"><span>${filterText(v.filter)}</span><button type="button" class="b" data-gtfrei>Alle zeigen</button></p>` : ''}${q && sp !== 'art' && !genau ? `<button class="sw-treffer gt-eigen" value="frei"><b>„${esc(q)}“ übernehmen</b><small>eigene Angabe, nicht aus der Liste</small></button>` : ''}
          ${L.map((e, i) => `${trenner(L, i) ? `<p class="gt-trenner">${trenner(L, i)}</p>` : ''}<button class="sw-treffer gt-treffer" value="i${i}">${eintragHtml(e)}</button>`).join('')}${!L.length && (!q || sp === 'art') ? '<p class="leer">Kein Treffer.</p>' : ''}${v.liste.length > MAX ? `<p class="mut klein">${v.liste.length - MAX} weitere. Suche eingrenzen.</p>` : ''}`; };
      zeichne(); s.addEventListener('input', zeichne);
      s.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const t = $$('#gt-treffer button[value]', d); if (t.length === 1) t[0].click(); else s.blur(); } });
      d.addEventListener('click', e => { if (e.target.closest('[data-gtfrei]')) { frei = true; zeichne(); } }, true);
      d.addEventListener('submit', () => { x.eingabe = s.value.trim(); }, true);
    });
  if (r === 'leer') setze(b, W.nehmen(x.z, sp, '', opt())); else if (r === 'frei') setze(b, W.nehmen(x.z, sp, x.eingabe, opt())); else if (/^i\d+$/.test(r || '')) uebernehmen(b, sp, L[+r.slice(1)]);
}

// ---------- Ereignisse (auch in Dialogen; Erfassung vor den Tasten des Dialogs)
const feld = e => e.target?.matches?.('.gt-zeile [data-gt]') ? e.target : null;
document.addEventListener('focusin', e => { const el = feld(e); if (!el) { if (OFFEN && !OFFEN.box.contains(e.target)) schliessen(); return; }
  if (el.dataset.gt === 'anz') return schliessen(); el.readOnly = istHandy(); if (el.readOnly || STUMM) return;
  const z = zu(el)?.z || {}, sp = el.dataset.gt; if (!z[sp] && W.SPALTEN.some(([k]) => k !== sp && k !== 'anz' && z[k] && !z.auto?.[k])) oeffnen(el); });
document.addEventListener('focusout', e => { const el = feld(e); if (!el) return; if (OFFEN?.el === el) schliessen(); if (el.isConnected && !STUMM) festlegen(el); });   // beim Neuzeichnen verschwindet das Feld – kein Übernehmen
document.addEventListener('pointerdown', e => { const el = feld(e); if (el && el.dataset.gt !== 'anz') el.readOnly = istHandy(); }, true);
document.addEventListener('click', e => { const el = feld(e); if (!el || el.dataset.gt === 'anz') return; if (el.readOnly) { e.preventDefault(); el.blur(); blatt(el); } else if (OFFEN?.el !== el) oeffnen(el); }, true);
document.addEventListener('input', e => { const el = feld(e); if (el) oeffnen(el); });
document.addEventListener('keydown', e => {
  const el = feld(e); if (!el || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return; const auf = OFFEN?.el === el;
  if (el.readOnly && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); return blatt(el); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (el.dataset.gt === 'anz') return; e.preventDefault(); if (!auf) oeffnen(el); if (OFFEN) markiere(e.key === 'ArrowDown' ? OFFEN.akt + 1 : OFFEN.akt < 0 ? -1 : OFFEN.akt - 1); }
  else if (e.key === 'Escape' && auf) { e.preventDefault(); e.stopPropagation(); schliessen(); }
  else if (e.key === 'Tab' && auf && OFFEN.akt >= 0) { const { liste, akt } = OFFEN, sp = el.dataset.gt, b = behaelter(el); schliessen(); uebernehmen(b, sp, liste[akt]); }
  else if (e.key === 'Enter') { if (auf && OFFEN.akt >= 0) { e.preventDefault(); e.stopPropagation(); return waehlen(OFFEN.akt); }
    schliessen(); festlegen(el); if (el.closest('.gt-neu')) { e.preventDefault(); e.stopPropagation(); A.gzAnlegen(el); } }
}, true);
addEventListener('scroll', e => { if (OFFEN && !OFFEN.box.contains(e.target)) legen(); }, true); addEventListener('resize', () => legen()); addEventListener('hashchange', schliessen);

const fokus = (key, sp, stumm = true) => { const f = $(`.gt-neu[data-key="${CSS.escape(key)}"] [data-gt="${sp}"]`); if (!f) { STUMM = false; return; } STUMM = stumm; f.focus({ preventScroll: true }); STUMM = false; };
A.gzAnlegen = async el => {
  const b = behaelter(el), x = zu(el), s = $('.gt-stand', b); schliessen(); const f = W.fehlt(x.z);
  if (f) { s.innerHTML = `<span class="rot">${esc(f)}</span>`; return fokus(b.dataset.key, 'art'); }
  try { const key = b.dataset.key; NEU = await x.anlegen(W.eintrag(x.z, kat())); ZEILEN.set(key, { ...x, z: W.naechste(x.z, kat()) }); STUMM = true; UI.neuZeichnen(); fokus(key, 'art'); NEU = ''; }
  catch (err) { STUMM = false; s.innerHTML = `<span class="rot">${esc(err.message || err)}</span>`; }
};
A.gzLeeren = el => { const b = behaelter(el); setze(b, LEER()); fokus(b.dataset.key, 'art'); };
/** Eingabezeile mit einer Art beginnen (Knopf „＋ FSD“); am Handy öffnet sich der Geräte-Dialog */
A.gzArt = el => { const key = el.dataset.key, t = W.artTeile(el.dataset.art), x = ZEILEN.get(key);
  if (istHandy() || !x || !$(`.gt-neu[data-key="${CSS.escape(key)}"]`)) return x?.dialog?.({ ...t });
  ZEILEN.set(key, { ...x, z: W.nehmen(x.z, 'art', el.dataset.art, opt()) }); const b = $(`.gt-neu[data-key="${CSS.escape(key)}"]`); setze(b, ZEILEN.get(key).z); b.scrollIntoView({ block: 'center' }); fokus(key, 'typ', false); };
A.gzKeine = el => ZEILEN.get(el.dataset.key)?.keine?.(el.dataset.g, el.dataset.an !== '1');
/** begonnene Eingabe als Vorbelegung des Dialogs („Mit Einzelheiten …“); geleert wird sie erst mit dem Speichern */
export function eingabeNehmen(key) { const x = ZEILEN.get(key); if (!x || !['art', 'typ', 'bez', 'vds'].some(k => x.z[k])) return x?.z.hersteller ? { hersteller: x.z.hersteller } : {}; return W.eintrag(x.z, kat()); }
export const eingabeLeeren = key => { const x = ZEILEN.get(key); if (x) ZEILEN.set(key, { ...x, z: LEER() }); };

// ---------- Tabelle der erfassten Geräte
const ORDNUNG = ['zentrale', 'fwp', 'sonder', 'modul', 'signalgeber', 'melder', 'netzteil', 'sonstige'];
const abschnitt = g => ORDNUNG.includes(g.kat) ? g.kat : 'sonstige';
const abschnittName = k => (kat().kategorien || {})[k] || 'Sonstige';
/** o = { key, netz, zentrale: g → Text, bearb, knoepfe, klasse, stand, anlegen (nur mit Recht), dialog(vor), keine(gruppe, an), anlage: Anlage bzw. Anlage mit Entwurf } */
export function tabelleHtml(L, o) {
  const titel = ['Hersteller', 'Typ', 'Bezeichnung', 'Anzahl', 'VdS-Nummer'], G = ORDNUNG.map(k => [k, L.filter(g => abschnitt(g) === k)]).filter(([, l]) => l.length);
  const zeile = (g, i) => { const kn = o.knoepfe ? o.knoepfe(g) : '', art = W.artName(W.artVon(g), kat()), zg = text(o.zentrale(g));
    return zeileHtml({ k: `${o.key}|geraeteliste|${g.id ?? i}`, did: `gt-mehr-${g.id ?? 'x' + i}`, id: g.id, attr: g.id && g.id === NEU ? 'data-neu="1"' : '', klasse: o.klasse ? o.klasse(g) : '',
      titel: `${esc(art)}${g.haupt ? ' <span class="marke gruen">Hauptzentrale</span>' : ''}`, unter: [o.stand ? o.stand(g) : '', PG.ueFehltMeldung(g) && o.anlegen ? '<span class="sl-offen">Übertragene Meldungen fehlen</span>' : ''].filter(Boolean).join(' '),
      zellen: [[titel[0], text(g.hersteller)], [titel[1], text(g.typ)], [titel[2], text(g.bez)], [titel[3], esc(g.anz || 1)], [titel[4], text(g.vds)]].map(([t, h]) => h ? [t, h] : ['', '']),
      mehr: `${datenHtml([['Kategorie', esc(abschnittName(abschnitt(g)))], ['Angaben zur Zentrale', zg], ['Netzteil', NZ.zentralen([g]).length ? text(NZ.belegtVon(g.id, o.netz)?.ort) : ''], ['Übertragene Meldungen', text((g.meldungen || []).join(', '))], ['Adresse/SN', text(g.adr)], ['Bemerkung', text(g.bem)]])}${kn ? `<div class="knopfreihe sl-knoepfe">${kn}</div>` : ''}`,
      bearb: o.bearb ? o.bearb(g) : '' }); };
  HAUS = NZ.zentralen(L)[0]?.hersteller || o.anlage?.hersteller || '';
  if (o.anlegen) ZEILEN.set(o.key, { z: LEER(), ...(ZEILEN.get(o.key) || {}), dialog: o.dialog, keine: o.keine, haus: HAUS });
  return `<div class="sl gt" data-liste="geraeteliste">${kopfzeileHtml('Art', titel)}${o.anlegen ? eingabeHtml(o.key, o.anlegen) : ''}
    ${G.map(([k, l]) => `<section class="sl-gruppe"><h3>${esc(abschnittName(k))} <small class="mut">${l.reduce((n, g) => n + (parseInt(g.anz, 10) || 1), 0)}</small></h3><ul class="sl-liste">${l.map(zeile).join('')}</ul></section>`).join('')}
    ${L.length ? '' : `<p class="leer">Noch keine Geräte.${o.anlegen ? ' Beginne mit der Zentrale, dann Feuerwehrperipherie, Module und Signalgeber.' : ''}</p>`}</div>${folgenHtml(o)}`;
}
/** Was die Geräteliste für die Prüfung bedeutet: nicht erfasste Geräte und Gruppen, zu denen noch nichts steht */
function folgenHtml({ anlage, key, anlegen }) {
  const st = PG.geraeteStand(anlage); if (!st) return ''; const offen = Object.entries(PG.GRUPPEN).filter(([g]) => st.gruppen[g] === 'offen'), keine = Object.entries(PG.GRUPPEN).filter(([g]) => st.gruppen[g] === 'keine'), F_ = st.fehlt.filter(r => st.gruppen[r.gruppe] !== 'keine');
  if (!offen.length && !keine.length && !F_.length) return '';
  const k = `data-key="${esc(key)}"`;
  return `<section class="karte" id="gt-folgen"><h3>Prüfpunkte</h3>
    ${F_.length ? `<p>Nicht in der Liste, deshalb in der Prüfung ausgeblendet und im Protokoll „Nicht vorhanden“:</p><div class="gt-fehlt">${F_.map(r => anlegen ? `<button type="button" class="b" data-a="gzArt" ${k} data-art="${esc(r.art)}" title="${esc(r.lang || r.name)}" aria-label="＋ ${esc(r.name)}${r.lang && r.lang !== r.name ? ` (${esc(r.lang)})` : ''} eintragen">＋ ${esc(r.name)}</button>` : `<span class="marke grau">${esc(r.name)}</span>`).join('')}</div>` : ''}
    ${offen.length || keine.length ? `<ul class="schlicht fehlend">${offen.map(([g, n]) => `<li><span>${esc(n)}<small class="mut">noch nichts erfasst, alle Prüfpunkte bleiben sichtbar</small></span>${anlegen ? `<button type="button" class="b" data-a="gzKeine" ${k} data-g="${g}" aria-label="${esc(n)}: keine vorhanden">Keine vorhanden</button>` : ''}</li>`).join('')}
      ${keine.map(([g, n]) => `<li><span>${esc(n)}<small class="mut">keine vorhanden, Prüfpunkte ausgeblendet</small></span>${anlegen ? `<button type="button" class="b" data-a="gzKeine" ${k} data-g="${g}" data-an="1" aria-label="${esc(n)}: Prüfpunkte wieder zeigen">Wieder zeigen</button>` : ''}</li>`).join('')}</ul>` : ''}
    <p class="mut klein">In jeder Prüfung lassen sich ausgeblendete Punkte einzeln einblenden und ausfüllen.</p></section>`;
}
/** Meldung nach dem Anlegen: was an anderer Stelle ergänzt wurde */
export const ergaenztText = (g, { netz = false, punkte = false, ue = false } = {}) => [`${g.bez} angelegt.`, netz ? 'Netzteil dazu unter „Netzteile und Akkus“ ergänzt.' : '', punkte ? 'Prüfpunkte wieder sichtbar.' : '', ue ? 'Übertragene Meldungen unter „Bearbeiten“ wählen.' : ''].filter(Boolean).join(' ');
export const melden = (g, o) => toast(ergaenztText(g, o));

// ---------- Geräte-Dialog: dieselben Felder. Die bisherigen Auswahlfelder tragen weiter die Werte (lesen, Regeln in anlage.js), sind aber nicht mehr zu sehen
export function dialogBinden(d, danach) {
  const r = $('#f-kat', d)?.closest('.raster'); if (!r || r.dataset.key) return;
  const key = 'dialog' + (++NR), W_ = k => $('#f-' + k, d), aus = () => ({ ...W.zeileAus({ kat: W_('kat').value, unterart: W_('unterart').value, hersteller: W_('hersteller').value, typ: W_('typ').value, bez: W_('bez').value, anz: W_('anz').value, vds: W_('vds').value }), auto: { ...(W_('bez').dataset.auto ? { bez: true } : {}), ...(W_('vds').dataset.auto ? { vds: true } : {}) } });
  const z = aus(), neu = !W_('bez').value && !W_('typ').value && W_('kat').value === 'sonstige'; if (neu) z.art = '';
  r.classList.add('gt-zeile', 'gt-imdialog'); r.dataset.key = key;
  r.insertAdjacentHTML('afterbegin', ['art', 'hersteller', 'typ'].map(sp => feldHtml(sp, z, 'gd').replace('class="gt-feld', 'class="feld gt-feld')).join(''));
  const hin = W_('kat').closest('label').querySelector('small'); if (hin) $('.gt-art', r).append(hin);
  for (const k of ['kat', 'unterart', 'hersteller', 'typsuche', 'typ']) { const i = W_(k), l = i?.closest('label'); if (!l) continue; l.classList.add('gt-alt'); l.setAttribute('aria-hidden', 'true'); i.tabIndex = -1; }
  for (const sp of ['bez', 'vds']) W_(sp).addEventListener('input', e => { delete e.target.dataset.auto; });   // Bezeichnung und VdS-Nummer: freie Felder, der Typ füllt sie
  for (const k of ['bez', 'anz', 'vds'].reverse()) { const l = W_(k).closest('label'); $('.gt-typ', r).after(l); }
  let still = false;
  ZEILEN.set(key, { z, haus: HAUS, geaendert: n => { still = true; const t = W.artTeile(n.art); W_('kat').value = t.kat; if (W_('kat').value !== t.kat) feldSetzen(W_('kat'), t.kat); feldSetzen(W_('unterart'), t.unterart); feldSetzen(W_('hersteller'), n.hersteller); feldSetzen(W_('typ'), n.typ);
    for (const sp of ['bez', 'vds']) { W_(sp).value = n[sp]; if (n.auto?.[sp]) W_(sp).dataset.auto = '1'; else delete W_(sp).dataset.auto; } danach?.(d); still = false; } });
  d.addEventListener('change', e => { if (still || e.target.matches('[data-gt]')) return; setTimeout(() => { if (!d.isConnected) return; const x = ZEILEN.get(key); x.z = { ...aus(), ...(x.z.art === '' && W_('kat').value === 'sonstige' ? { art: '' } : {}) }; for (const i of $$('[data-gt]', r)) if (i !== document.activeElement) i.value = anzeige(x.z, i.dataset.gt); }, 0); });
  d.addEventListener('close', () => { ZEILEN.delete(key); schliessen(); });
}
