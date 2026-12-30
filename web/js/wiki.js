// BMA Servicebuch – Wiki: Fachartikel mit Kategorien, Suche, Versionen, Vorschlägen der Techniker und Zuordnung zu Prüfpunkten.
// Auslieferungsstand: web/wiki.json (60 Artikel als Entwurf); eigene Artikel und Änderungen sind Datensätze „wiki“, Vorschläge „wikivorschlag“.
import { A, UI, $, esc, escz, de, heute, jetztIso, dialog, frage, felder, lesen, pflicht, toast, mehrzahl, klein, sortDe } from './kern.js';
import { S, hol, liste, speichere } from './speicher.js';
import { suchwort, tippen } from './suche.js';
import * as F from './fach.js';
import { istSchmal } from './breite.js';

let BASIS = null;
const WK = { kat: '', suche: '', id: '', archiv: false };
export async function wikiLaden() { if (!BASIS) { try { BASIS = await (await fetch('wiki.json', { cache: 'no-cache' })).json(); } catch (e) { BASIS = { kategorien: [], artikel: [], bilder: {} }; } } return BASIS; }
const STATUS = { entwurf: ['gelb', 'Entwurf – fachlich noch nicht freigegeben'], freigegeben: ['gruen', 'freigegeben'], archiviert: ['grau', 'archiviert'] };
export function artikelAlle() {
  const m = new Map((BASIS?.artikel || []).map(a => [a.id, { ...a, auslieferung: true }]));
  for (const r of liste('wiki')) m.set(r.id, { ...(m.get(r.id) || {}), ...r, auslieferung: false });
  return [...m.values()];
}
export { anleitungFuer } from './anleitung.js';
/** Link „Hilfe“ (bis 20.12.2026 „? Anleitung“) für Import-Dialoge (eigene Zeile, verschiebt keine Schaltflächen). Ein normaler Klick öffnet den Artikel als Popup über dem Dialog
 *  (anleitungPopup) – kein neuer Tab, denn die WebView der Android-App kennt keine weiteren Fenster und der offene Dialog ginge verloren. href bleibt für Mittelklick. */
export const anleitungLink = id => `<p class="anleitung-zeile">${anleitungA(id)}</p>`;
/** derselbe Link ohne eigene Zeile, z. B. am Ende eines Hinweises – wo eine zusätzliche Zeile breite Ansichten (Melder-Matrix) nach unten schöbe */
export const anleitungA = id => `<a class="anleitung" href="#/wiki/${esc(id)}" data-anleitung="${esc(id)}">Hilfe</a>`;
/** Wiki-Artikel als zweiter <dialog> über dem offenen Dialog (wie planpopup.js); Querverweise [[…]] wechseln im Popup, Schließen bzw. Escape führt zurück. */
export async function anleitungPopup(id) {
  await wikiLaden();
  const finde = x => artikelAlle().find(a => a.id === x);
  const a = finde(id);
  if (!a) { toast('Die Anleitung ist in diesem Wiki nicht vorhanden.'); return; }
  const inhalt = x => `<article class="wikitext">${markdown(x.inhalt)}</article>`;
  await dialog(a.titel, inhalt(a), { breit: true, knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' }, d => {
    d.id = 'anleitung-popup'; d.classList.add('anleitungpopup'); d.dataset.artikel = a.id;
    d.addEventListener('click', e => {
      const l = e.target.closest('.dlg-inhalt a[href^="#/wiki/"]'); if (!l) return;
      const z = finde(l.getAttribute('href').slice(7));
      if (!z) { e.preventDefault(); toast('Dieser Artikel ist in diesem Wiki nicht vorhanden.'); return; }   // K3.2: Fenster und Dialog bleiben
      e.preventDefault(); d.dataset.artikel = z.id; $('header h2', d).textContent = z.titel; const f = $('.dlg-inhalt', d); f.innerHTML = inhalt(z); f.scrollTop = 0;
    });
  });
}
if (typeof document !== 'undefined') document.addEventListener('click', e => {
  const l = e.target.closest?.('a[data-anleitung]');
  if (!l || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;   // Mittelklick und Strg-Klick: Browser öffnet href
  e.preventDefault(); anleitungPopup(l.dataset.anleitung);
});
export const kategorien = () => [...(BASIS?.kategorien || []), ...((hol('wikikat') || {}).liste || [])];
export const artikelZuPunkt = id => artikelAlle().filter(a => a.status !== 'archiviert' && (a.bezug || []).some(b => b.punkt === id));

// ---------- Markdown (Überschriften, Absätze, Listen, Tabellen, fett/kursiv/Code, Zitate, Links [[artikel]], Bilder datei:…)
const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
  .replace(/\[\[([a-z0-9\-_]+)(?:\|([^\]]+))?\]\]/gi, (_, id, t) => { const a = artikelAlle().find(x => x.id === id); return `<a href="#/wiki/${id}" class="${a ? '' : 'fehlt'}">${esc(t || a?.titel || id)}</a>`; })
  .replace(/!\[([^\]]*)\]\(datei:([\w\-]+)\)/g, (_, alt, id) => BASIS?.bilder?.[id] ? `<img src="${BASIS.bilder[id]}" alt="${alt}" class="wikibild">` : `<span class="mut">[Bild ${id}]</span>`)
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
export function markdown(t) {
  const Z = String(t || '').replace(/\r/g, '').split('\n'), out = []; let i = 0;
  while (i < Z.length) {
    const z = Z[i];
    if (!z.trim()) { i++; continue; }
    let m;
    if ((m = z.match(/^(#{1,4})\s+(.*)$/))) { const n = Math.min(6, m[1].length + 2); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^---+$/.test(z.trim())) { out.push('<hr>'); i++; continue; }
    if (z.trim().startsWith('|')) { const T = []; while (i < Z.length && Z[i].trim().startsWith('|')) T.push(Z[i++]); const zeilen = T.filter(r => !/^\s*\|[\s:\-|]+\|\s*$/.test(r)).map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      out.push(`<table class="liste eng breit"><thead><tr>${zeilen[0].map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${zeilen.slice(1).map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(z)) { const nr = /^\s*\d+\./.test(z), L = []; while (i < Z.length && /^\s*([-*]|\d+\.)\s+/.test(Z[i])) { let e = Z[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''); while (i < Z.length && /^\s{2,}\S/.test(Z[i]) && !/^\s*([-*]|\d+\.)\s+/.test(Z[i])) e += ' ' + Z[i++].trim(); L.push(`<li>${inline(e)}</li>`); } out.push(nr ? `<ol>${L.join('')}</ol>` : `<ul>${L.join('')}</ul>`); continue; }
    if (z.startsWith('>')) { const L = []; while (i < Z.length && Z[i].startsWith('>')) L.push(Z[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(L.join(' '))}</blockquote>`); continue; }
    if (/^!\[.*\]\(datei:/.test(z.trim())) { out.push(`<p>${inline(z.trim())}</p>`); i++; continue; }
    const P = []; while (i < Z.length && Z[i].trim() && !/^(#{1,4}\s|\||\s*([-*]|\d+\.)\s|>|---+$)/.test(Z[i])) P.push(Z[i++]); out.push(`<p>${inline(P.join(' '))}</p>`);
  }
  return out.join('\n');
}

// ---------- Ansicht
const darfBearbeiten = () => F.darf(1) && F.darfVerw('wiki'), darfVorschlagen = () => F.darf(1);
export async function wikiAnsicht(el, id) {
  await wikiLaden(); WK.id = id || '';
  const K = kategorien(), alle = artikelAlle(), sichtbar = alle.filter(a => WK.archiv || a.status !== 'archiviert');
  const offen = liste('wikivorschlag', v => v.status === 'offen');
  const baum = (eltern, tiefe) => K.filter(k => (k.eltern || null) === eltern).map(k => { const n = sichtbar.filter(a => a.kategorie === k.id).length;
    return `<li><a href="#/wiki" data-a="wkKat" data-k="${k.id}" class="${WK.kat === k.id ? 'aktiv' : ''}" style="padding-left:${tiefe * 12}px">${esc(k.name)}${n ? ` <small class="mut">${n}</small>` : ''}</a></li>${baum(k.id, tiefe + 1)}`; }).join('');
  let main;
  const a = id && alle.find(x => x.id === id);
  if (id && id !== 'vorschlaege' && !a) main = '<h2>Artikel nicht gefunden</h2>';
  else if (id === 'vorschlaege') main = vorschlaegeHtml();
  else if (a) main = artikelHtml(a);
  else {
    const s = klein(suchwort(WK.suche)).split(/\s+/).filter(Boolean), unter = k => [k, ...K.filter(x => x.eltern === k).flatMap(x => unter(x.id))];
    const L = sichtbar.filter(x => (!WK.kat || unter(WK.kat).includes(x.kategorie)) && s.every(w => klein([x.titel, (x.schlagworte || []).join(' '), x.inhalt].join(' ')).includes(w)))
      .sort((x, y) => (s.length ? (klein(y.titel).includes(s[0]) - klein(x.titel).includes(s[0])) : 0) || (x.sort || 0) - (y.sort || 0) || sortDe(x.titel, y.titel));
    main = `<h2>${esc(WK.kat ? K.find(k => k.id === WK.kat)?.name : suchwort(WK.suche) ? `Suche: „${WK.suche}“` : (BASIS.bereich || 'Wiki'))}</h2><p class="mut">${mehrzahl(L.length, 'Artikel', 'Artikel')}</p>
      <ul class="wikiliste">${L.map(x => `<li><a href="#/wiki/${x.id}"><b>${esc(x.titel)}</b></a> ${x.status !== 'freigegeben' ? `<span class="marke ${STATUS[x.status]?.[0] || 'grau'}">${esc(x.status)}</span>` : ''}<br><small class="mut">${esc((x.schlagworte || []).slice(0, 8).join(' · '))}</small></li>`).join('')}</ul>`;
  }
  el.innerHTML = `<div class="titelzeile"><h1>Wiki</h1><div class="knopfreihe">${darfVorschlagen() ? `<button class="b primaer" data-a="wkNeu">＋ ${darfBearbeiten() ? 'Artikel' : 'Artikel vorschlagen'}</button>` : ''}
    ${darfBearbeiten() ? `<a class="b" href="#/wiki/vorschlaege">Vorschläge${offen.length ? ` <span class="marke rot">${offen.length}</span>` : ''}</a>${F.darfVerw('wiki') ? '<button class="b" data-a="wkKatNeu">＋ Kategorie</button>' : ''}` : `<a class="b" href="#/wiki/vorschlaege">Meine Vorschläge</a>`}</div></div>
    <div class="seitenlayout"><nav class="seitenmenue wikinav"><input type="search" id="wk-suche" placeholder="Suchen …" value="${esc(WK.suche)}" data-i="wkSuche" aria-label="Wiki durchsuchen">
      <details class="wikibaum" ${istSchmal() ? '' : 'open'}><summary>Kategorien</summary><ul class="schlicht"><li><a href="#/wiki" data-a="wkKat" data-k="" class="${!WK.kat ? 'aktiv' : ''}">Alle Artikel</a></li>${baum(null, 0)}</ul>
      <label class="check"><input type="checkbox" data-c="wkArchiv" ${WK.archiv ? 'checked' : ''}> archivierte zeigen</label></details></nav><section class="inhalt wiki">${main}</section></div>`;
}
function artikelHtml(a) {
  const K = kategorien(), [f, t] = STATUS[a.status] || ['grau', a.status];
  const bez = (a.bezug || []).map(b => b.punkt ? `${esc(F.typName(b.typ))}: ${esc(b.name || b.punkt)}` : `${esc(F.typName(b.typ))}: Schritt „${esc(b.schritt)}“`);
  return `<p class="pfad"><a href="#/wiki">Wiki</a> › ${esc(K.find(k => k.id === a.kategorie)?.name || '')}</p><div class="titelzeile"><h2>${esc(a.titel)}</h2><div class="knopfreihe">
    ${darfBearbeiten() ? `<button class="b" data-a="wkBearb" data-id="${a.id}">Bearbeiten</button>${a.status !== 'freigegeben' ? `<button class="b" data-a="wkStatus" data-id="${a.id}" data-s="freigegeben">Freigeben</button>` : ''}<button class="b" data-a="wkStatus" data-id="${a.id}" data-s="${a.status === 'archiviert' ? 'entwurf' : 'archiviert'}">${a.status === 'archiviert' ? 'Zurückholen' : 'Archivieren'}</button>`
      : darfVorschlagen() ? `<button class="b" data-a="wkBearb" data-id="${a.id}">Änderung vorschlagen</button>` : ''}<button class="b" data-a="wkDruck">Drucken</button></div></div>
    <p><span class="marke ${f}">${esc(t)}</span> <small class="mut">Version ${a.version || 1} · ${de(a.geaendert)} · ${esc(a.autor || '')}</small></p>
    <article class="wikitext">${markdown(a.inhalt)}</article>
    ${(a.quellen || []).length ? `<h4 aria-level="3">Quellen</h4><ul>${a.quellen.map(q => `<li>${esc(q.titel)}${q.stelle ? ', ' + esc(q.stelle) : ''}</li>`).join('')}</ul>` : ''}
    ${bez.length ? `<h4 aria-level="3">Gehört zu</h4><ul class="schlicht">${bez.map(b => `<li>${b}</li>`).join('')}</ul>` : ''}
    ${(a.schlagworte || []).length ? `<p class="mut">Schlagworte: ${a.schlagworte.map(esc).join(', ')}</p>` : ''}
    ${(a.verlauf || []).length ? `<details><summary>Verlauf (${a.verlauf.length})</summary><ul class="knopfspalte">${a.verlauf.slice().reverse().map((v, i) => `<li><span>Version ${v.version} · ${de(v.datum)} · ${esc(v.autor || '')}${v.kommentar ? ' – ' + escz(v.kommentar) : ''}</span>${darfBearbeiten() ? `<button class="b mini" data-a="wkAlt" data-id="${a.id}" data-i="${a.verlauf.length - 1 - i}">Diese Fassung wiederherstellen</button>` : ''}</li>`).join('')}</ul></details>` : ''}`;
}
function vorschlaegeHtml() {
  const L = liste('wikivorschlag', v => darfBearbeiten() || v.von === S.benutzer.name).sort((x, y) => sortDe(y.datum, x.datum));
  return `<h2>${darfBearbeiten() ? 'Vorschläge der Techniker' : 'Meine Vorschläge'}</h2>${L.length ? '' : '<p class="leer">Keine Vorschläge.</p>'}
    ${L.map(v => `<div class="karte"><div class="titelzeile"><b>${v.typ === 'neu' ? 'Neuer Artikel' : 'Änderung'}: ${esc(v.daten?.titel || '')}</b><span class="marke ${v.status === 'offen' ? 'gelb' : v.status === 'angenommen' ? 'gruen' : 'grau'}">${esc(v.status)}</span></div>
      <p class="mut">${esc(v.von)} · ${de(v.datum)}${v.kommentar ? ' – ' + escz(v.kommentar) : ''}</p>${v.antwort ? `<p>Antwort: ${escz(v.antwort)}</p>` : ''}
      <details><summary>Inhalt ansehen</summary><article class="wikitext">${markdown(v.daten?.inhalt || '')}</article></details>
      ${darfBearbeiten() && v.status === 'offen' ? `<p><button class="b primaer" data-a="wkVAnnehmen" data-id="${v.id}">Annehmen</button> <button class="b" data-a="wkVAblehnen" data-id="${v.id}">Ablehnen</button></p>` : ''}</div>`).join('')}`;
}
A.wkKat = (el, e) => { e?.preventDefault?.(); WK.kat = el.dataset.k; WK.suche = ''; location.hash = '#/wiki'; UI.neuZeichnen(); };
A.wkSuche = el => tippen(WK, el.value, () => { if (location.hash !== '#/wiki') location.hash = '#/wiki'; else UI.neuZeichnen(); setTimeout(() => { const i = $('#wk-suche'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); }, 250);
A.wkArchiv = el => { WK.archiv = el.checked; UI.neuZeichnen(); };
A.wkDruck = () => window.print();

// ---------- Bearbeiten, Vorschlagen, Versionen
async function editor(a) {
  const K = kategorien(), neu = !a, w = a ? { ...a, schlagworte: a.schlagworte || [], quellen: (a.quellen || []).map(q => [q.titel, q.stelle].filter(Boolean).join(' | ')).join('\n') } : { kategorie: WK.kat || K[0]?.id };
  const punkte = Object.entries(F.KAT.typen).flatMap(([t, ty]) => ty.bloecke.flatMap(b => b.punkte.map(p => ({ t, id: p.id, n: p.n, typ: ty.kurz || t }))));
  const gewaehlt = new Set((a?.bezug || []).filter(b => b.punkt).map(b => b.typ + '|' + b.punkt));
  const vorschlag = !darfBearbeiten();
  const ok = await dialog(neu ? (vorschlag ? 'Neuen Artikel vorschlagen' : 'Neuer Artikel') : (vorschlag ? 'Änderung vorschlagen' : 'Artikel bearbeiten'), `<div class="raster">${felder([['titel', 'Titel', 'text', { pflicht: true, max: 150 }], ['kategorie', 'Kategorie', 'wahl', { werte: K.map(k => [k.id, k.name]), pflicht: true }],
    ['schlagworte', 'Schlagworte', 'mehrfach', { max: 60, platz: 'Schlagwort' }]], w)}
    <label class="feld breit"><span>Inhalt (Markdown: ## Überschrift, **fett**, - Liste, | Tabelle |, [[artikel-id]] verlinkt einen Artikel)</span><textarea id="wk-inhalt" rows="16" maxlength="60000">${esc(w.inhalt || '')}</textarea></label>
    ${felder([['quellen', 'Quellen (je Zeile: Titel | Stelle)', 'textlang', { zeilen: 3 }], ...(vorschlag ? [['kommentar', 'Kommentar zum Vorschlag', 'textlang', { zeilen: 2, max: 300 }]] : [['kommentar', 'Kommentar zur Änderung (Verlauf)', 'textlang', { zeilen: 2, max: 300 }]])], w)}
    <details class="breit"><summary>Zuordnung zu Prüfpunkten (${gewaehlt.size})</summary><input type="search" placeholder="Prüfpunkt suchen …" id="wk-psuche"><div class="wkpunkte" data-bereich="wkpunkte">${punkte.map(p => `<label class="check" data-pn="${esc(klein(p.n + ' ' + p.typ))}"><input type="checkbox" data-wkp="${p.t}|${p.id}" ${gewaehlt.has(p.t + '|' + p.id) ? 'checked' : ''}> <small class="mut">${esc(p.typ)}</small> ${esc(p.n)}</label>`).join('')}</div></details></div>
    <details><summary>Vorschau</summary><article class="wikitext" id="wk-vor"></article></details>`, {
    breit: true, okText: vorschlag ? 'Vorschlag senden' : 'Speichern', beiOk: d => {
      pflicht(d); const x = lesen(d), inhalt = $('#wk-inhalt', d).value.trim(); if (inhalt.length < 20) throw new Error('Bitte einen Inhalt schreiben.');
      const bezug = [...d.querySelectorAll('[data-wkp]:checked')].map(c => { const [t, id] = c.dataset.wkp.split('|'); return { typ: t, punkt: id, name: punkte.find(p => p.id === id && p.t === t)?.n }; }).concat((a?.bezug || []).filter(b => b.schritt));
      const daten = { titel: x.titel, kategorie: x.kategorie, schlagworte: [...new Set(x.schlagworte)].slice(0, 30), inhalt, quellen: x.quellen.split(/\r?\n/).filter(s => s.trim()).map(s => { const [titel, stelle] = s.split('|').map(t => t.trim()); return { titel, stelle: stelle || '' }; }), bezug };
      if (vorschlag) { speichere('wikivorschlag', null, { artikel: a?.id || null, typ: neu ? 'neu' : 'aenderung', daten, kommentar: x.kommentar, von: S.benutzer.name, datum: jetztIso(), status: 'offen' }); return 'vorschlag'; }
      return artikelSpeichern(a, daten, x.kommentar);
    }
  });
  if (ok === 'vorschlag') toast('Vorschlag gesendet. Wer das Wiki bearbeiten darf, prüft ihn.');
  else if (ok) { location.hash = '#/wiki/' + ok; UI.neuZeichnen(); }
}
document.addEventListener('input', e => {
  if (e.target.id === 'wk-psuche') { const s = klein(e.target.value); for (const l of e.target.closest('details').querySelectorAll('[data-pn]')) l.hidden = !!s && !l.dataset.pn.includes(s); }
  if (e.target.id === 'wk-inhalt') { const v = $('#wk-vor'); if (v && v.closest('details').open) v.innerHTML = markdown(e.target.value); }
});
document.addEventListener('toggle', e => { if (e.target.querySelector?.('#wk-vor') && e.target.open) $('#wk-vor').innerHTML = markdown($('#wk-inhalt')?.value); }, true);
function artikelSpeichern(a, daten, kommentar, autor = S.benutzer.name) {
  const id = a?.id || 'w' + Date.now().toString(36);
  const verlauf = [...(a?.verlauf || [])];
  if (a) verlauf.push({ version: a.version || 1, datum: a.geaendert, autor: a.autor, titel: a.titel, inhalt: a.inhalt, kategorie: a.kategorie, kommentar: '' });
  const v = (a?.version || 0) + 1;
  speichere('wiki', id, { ...daten, status: a?.status === 'freigegeben' ? 'entwurf' : (a?.status || 'entwurf'), version: v, geaendert: jetztIso(), autor, verlauf: verlauf.slice(-30), ...(kommentar ? { kommentar } : {}) });
  return id;
}
A.wkNeu = () => editor(null);
A.wkBearb = el => editor(artikelAlle().find(a => a.id === el.dataset.id));
A.wkStatus = async el => {
  const a = artikelAlle().find(x => x.id === el.dataset.id), s = el.dataset.s;
  if (s === 'freigegeben' && !await frage('Artikel freigeben', 'Ist der Artikel fachlich geprüft? Freigegebene Artikel erscheinen ohne Entwurfshinweis.', 'Freigeben')) return;
  speichere('wiki', a.id, { status: s, freigabe: s === 'freigegeben' ? { von: S.benutzer.name, datum: heute() } : null }); UI.neuZeichnen();
};
A.wkAlt = async el => {
  const a = artikelAlle().find(x => x.id === el.dataset.id), v = a.verlauf[+el.dataset.i];
  if (!await frage('Fassung wiederherstellen', [['geht', 'Gilt wieder', `Version ${v.version}`, `vom ${de(v.datum)}`], ['bleibt', 'Bleibt erhalten', 'Aktuelle Fassung', 'im Verlauf']], 'Wiederherstellen')) return;
  artikelSpeichern(a, { titel: v.titel, inhalt: v.inhalt, kategorie: v.kategorie || a.kategorie, schlagworte: a.schlagworte, quellen: a.quellen, bezug: a.bezug }, `Version ${v.version} wiederhergestellt`); UI.neuZeichnen();
};
A.wkVAnnehmen = el => {
  const v = hol(el.dataset.id), a = v.artikel ? artikelAlle().find(x => x.id === v.artikel) : null;
  const id = artikelSpeichern(a, v.daten, `Vorschlag von ${v.von}${v.kommentar ? ': ' + v.kommentar : ''}`, v.von);
  speichere('wikivorschlag', v.id, { status: 'angenommen', antwort: `angenommen von ${S.benutzer.name}`, erledigt: jetztIso(), ergebnis: id }); toast('Vorschlag übernommen.'); UI.neuZeichnen();
};
A.wkVAblehnen = async el => {
  const ok = await dialog('Vorschlag ablehnen', felder([['grund', 'Begründung für den Techniker', 'textlang', { pflicht: true, zeilen: 3 }]]), { okText: 'Ablehnen', beiOk: d => { pflicht(d); return lesen(d); } });
  if (ok) { speichere('wikivorschlag', el.dataset.id, { status: 'abgelehnt', antwort: ok.grund, erledigt: jetztIso() }); UI.neuZeichnen(); }
};
A.wkKatNeu = async () => {
  const K = kategorien();
  const ok = await dialog('Neue Kategorie', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true, max: 60 }], ['eltern', 'Gehört zu', 'wahl', { werte: [['', '– oberste Ebene –'], ...K.map(k => [k.id, k.name])] }]])}</div>`, { beiOk: d => { pflicht(d); return lesen(d); } });
  if (!ok) return;
  const e = hol('wikikat') || {}; speichere('einstellung', 'wikikat', { liste: [...(e.liste || []), { id: 'k' + Date.now().toString(36), name: ok.name, eltern: ok.eltern || null }] }); UI.neuZeichnen();
};
/** In der Prüfung: Artikel zu einem Prüfpunkt lesen */
A.wkZeigen = async el => {
  await wikiLaden(); const L = artikelZuPunkt(el.dataset.p); if (!L.length) return;
  const a = L.length === 1 ? L[0] : L.find(x => x.id === el.dataset.id) || L[0];
  await dialog(a.titel, `${L.length > 1 ? `<p>${L.map(x => `<button class="b mini" data-a="wkZeigen" data-p="${el.dataset.p}" data-id="${x.id}">${esc(x.titel)}</button>`).join(' ')}</p>` : ''}${a.status !== 'freigegeben' ? `<p><span class="marke gelb">${esc(STATUS[a.status]?.[1] || a.status)}</span></p>` : ''}<article class="wikitext">${markdown(a.inhalt)}</article>`,
    { breit: true, knoepfe: `<a class="b" href="#/wiki/${a.id}" data-zu>Im Wiki öffnen</a><button type="button" class="b primaer" data-zu>Schließen</button>` });
};
