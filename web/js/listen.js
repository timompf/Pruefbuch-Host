// BMA Servicebuch – Listen und Auswertungen (Druck/CSV), Monatskalender mit eigenen Terminen, Statistik
// Auswertungen, Kalender, Statistik, Wartungsverzeichnis, Akku-/Meldertausch.
import { A, UI, $, esc, de, heute, dialog, felder, lesen, pflicht, toast, sortDe, bereiche, mehrzahl, herunterladen, pad, frage, bestaetigen } from './kern.js';
import { hol, liste, speichere, loesche, S } from './speicher.js';
import * as F from './fach.js';
import { wahlFeld } from './suchwahl.js';
import { letzterTag, amTag, imMonat, bisFehler, bisFrage } from './terminarten.js';
import { HANDY as GRENZE } from './breite.js';
import { kalenderZeilen } from './notdiensthinweise.js';
import { seite, drucken, pruefungHtml, ibnHtml, einsatzHtml } from './protokoll.js';

const jj = () => new Date().getFullYear();
const LI = { bericht: 'maengel', kunde: '', tech: '', jahr: jj(), stichtag: `${jj()}-12-31`, von: `${jj()}-01-01`, bis: heute() };
const BERICHTE = [['maengel', 'Offene Mängel'], ['wartung', 'Wartungsstand je Quartal'], ['auftraege', 'Offene Aufträge'], ['ungeprueft', 'Im Jahr noch nicht geprüfte Melder'],
  ['meldertausch', 'Meldertausch bis Stichtag'], ['akkutausch', 'Akkutausch bis Stichtag'], ['protokolle', 'Protokolle im Zeitraum']];

function anlagenGefiltert() {
  return F.anlagen(a => !a.ehemalig && (!LI.tech || a.techniker === LI.tech) && (!LI.kunde || F.anlagenVon(LI.kunde).some(x => x.id === a.id)));
}
const kundeVon = a => F.kundeVon(a);
const anl = a => [kundeVon(a)?.name || '–', F.objektVon(a)?.name || '', a?.bez || F.typName(a?.typ)];
const QT = { ok: 'durchgeführt', plan: 'geplant', offen: 'offen', '-': '–' };

/** Liefert { kopf: [...], zeilen: [[...]], summen?: {titel, kopf, zeilen}, links?: [href je Zeile] } */
function bericht() {
  const AL = anlagenGefiltert(), ids = new Set(AL.map(a => a.id));
  const r = { kopf: [], zeilen: [], links: [] };
  if (LI.bericht === 'maengel') {
    r.kopf = ['Kunde', 'Objekt', 'Anlage', 'Ort', 'Mangel', 'Art', 'Herkunft', 'Festgestellt'];
    for (const m of liste('mangel', m => ids.has(m.anlage) && F.istOffen(m)).sort((x, y) => sortDe(F.anlageTitel(hol(x.anlage)), F.anlageTitel(hol(y.anlage))) || sortDe(x.datum, y.datum))) {
      r.zeilen.push([...anl(hol(m.anlage)), F.mangelOrt(m), m.text, m.art || '', m.quelle || 'Eigene Prüfung', de(m.datum)]); r.links.push(`#/anlage/${m.anlage}/maengel`);
    }
  } else if (LI.bericht === 'wartung') {
    r.kopf = ['Kunde', 'Objekt', 'Anlage', 'Techniker', 'Q1', 'Q2', 'Q3', 'Q4', 'Erledigt / Soll'];
    let ist = 0, soll = 0;
    for (const a of AL) {
      const qs = [1, 2, 3, 4].map(q => F.quartalStatus(a, LI.jahr, q));
      const s = qs.filter(q => q.s !== '-').length, i = qs.filter(q => q.s === 'ok').length; ist += i; soll += s;
      r.zeilen.push([...anl(a), a.techniker || '', ...qs.map(q => QT[q.s] + (q.t?.datum ? ' ' + de(q.t.datum) : q.p?.datum ? ' ' + de(q.p.datum) : '')), `${i} / ${s}`]); r.links.push(`#/anlage/${a.id}/pruefungen`);
    }
    r.fuss = `Gesamt ${ist} von ${soll} Wartungen im Jahr ${LI.jahr} durchgeführt${soll ? ` (${Math.round(ist / soll * 100)} %)` : ''}.`;
  } else if (LI.bericht === 'auftraege') {
    r.kopf = ['Kunde', 'Objekt', 'Anlage', 'Datum', 'Nummer', 'Titel', 'Stand', 'Positionen'];
    for (const x of F.offeneAuftraege().filter(x => F.auftragAnlagen(x).some(i => ids.has(i))).sort((p, q) => sortDe(p.datum, q.datum))) {
      const an = F.auftragAnlagen(x).find(i => ids.has(i));
      r.zeilen.push([...anl(hol(an)), de(x.datum), x.nummer || '', x.titel || '', x.status || '', (x.positionen || []).map(p => `${p.anz} ${p.einheit} ${p.artikel}`).join('; ')]); r.links.push(`#/auftrag/${x.id}`);
    }
  } else if (LI.bericht === 'ungeprueft') {
    r.kopf = ['Kunde', 'Objekt', 'Anlage', 'Melder gesamt', 'Geprüft', 'Ungeprüft', 'Ungeprüfte Melder (MG/Nr.)'];
    let su = 0;
    for (const a of AL) {
      const M = F.melderVon(a); if (!M.length) continue;
      const st = F.jahresStand(a.id, LI.jahr), offen = M.filter(m => !st.has(m.key)); su += offen.length;
      const je = new Map(); for (const m of offen) { if (!je.has(m.mg)) je.set(m.mg, []); je.get(m.mg).push(+m.nr); }
      r.zeilen.push([...anl(a), M.length, M.length - offen.length, offen.length, [...je].map(([mg, l]) => `${mg}/${bereiche(l)}`).join(' · ')]); r.links.push(`#/anlage/${a.id}/technik/gruppen`);
    }
    r.fuss = `${mehrzahl(su, 'Melder ist', 'Melder sind')} im Jahr ${LI.jahr} noch nicht geprüft.`;
  } else if (LI.bericht === 'meldertausch') {
    r.kopf = ['Kunde', 'Objekt', 'Anlage', 'MG', 'Melderart', 'Frist', 'Melder', 'Anzahl', 'Fällig ab'];
    const je = {};
    for (const a of AL) for (const g of F.gruppenVon(a)) {
      const l = (g.melder || []).map(m => [m.nr, F.melderTausch(m.alter || g.alter, F.fristVon(g, a, m))]).filter(([, d]) => d && d <= LI.stichtag);
      if (!l.length) continue;
      for (const [, d] of l) { const j = Math.max(+d.slice(0, 4), jj()); je[j] = (je[j] || 0) + 1; }
      r.zeilen.push([...anl(a), g.mg, g.art || '', g.frist ? g.frist + ' J.' : '', bereiche(l.map(x => +x[0])), l.length, de(l.map(x => x[1]).sort()[0])]); r.links.push(`#/anlage/${a.id}/technik/gruppen`);
    }
    r.summen = { titel: 'Summen je Jahr (bereits Fällige im laufenden Jahr)', kopf: ['Jahr', 'Melder'], zeilen: Object.entries(je).sort().map(([j, n]) => [j, n]) };
  } else if (LI.bericht === 'akkutausch') {
    r.kopf = ['Kunde', 'Objekt', 'Anlage', 'Netzteil', 'Akkus', 'Einbau', 'Tausch fällig'];
    const je = {};
    for (const a of AL) for (const n of F.notstromDa(a) ? a.netz || [] : []) {
      const t = F.tauschAm(n.einbau); if (!t || t > LI.stichtag) continue;
      const anz = +n.anz || 1, j = Math.max(+t.slice(0, 4), jj()); je[j] = (je[j] || 0) + anz;
      r.zeilen.push([...anl(a), n.ort || '', `${n.anz ? n.anz + ' × ' : ''}${n.ah ? n.ah + ' Ah' : ''} ${n.akku || ''}`.trim(), de(n.einbau), de(t)]); r.links.push(`#/anlage/${a.id}/technik/netz`);
    }
    r.summen = { titel: 'Summen je Jahr (bereits Fällige im laufenden Jahr)', kopf: ['Jahr', 'Akkus'], zeilen: Object.entries(je).sort().map(([j, n]) => [j, n]) };
  } else if (LI.bericht === 'protokolle') {
    r.kopf = ['Datum', 'Kunde', 'Objekt', 'Anlage', 'Art', 'Techniker'];
    r.docs = [];
    const imZeitraum = d => d && d >= LI.von && d <= LI.bis;
    const P = liste('pruefung', p => ids.has(p.anlage) && F.gueltig(p) && imZeitraum(p.datum || p.tage?.[0])).map(p => ({ d: p.datum || p.tage?.[0], a: hol(p.anlage), art: p.art + (p.quartal ? ` Q${p.quartal}/${p.jahr}` : ''), t: p.techniker || p.pruefer || '', html: () => p.protokoll || (F.ibnArt(p.art) ? ibnHtml(p) : pruefungHtml(p)), href: `#/${F.ibnArt(p.art) ? 'ibn' : 'pruefung'}/${p.id}` }));
    const E = liste('einsatz', e => ids.has(e.anlage) && e.status === 'abgeschlossen' && !e.storno && imZeitraum(e.datum)).map(e => ({ d: e.datum, a: hol(e.anlage), art: e.titel || 'Einsatz', t: e.techniker || '', html: () => e.protokoll || einsatzHtml(e), href: `#/einsatz/${e.id}` }));
    for (const x of [...P, ...E].sort((p, q) => sortDe(p.d, q.d))) { r.zeilen.push([de(x.d), ...anl(x.a), x.art, x.t]); r.links.push(x.href); r.docs.push(x.html); }
  }
  return r;
}

const tabelle = (kopf, zeilen, links) => `<table class="liste"><thead><tr>${kopf.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>
  ${zeilen.map((z, i) => `<tr>${z.map((c, j) => `<td>${j === 0 && links?.[i] ? `<a href="${links[i]}">${esc(c)}</a>` : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

/** Bericht vorwählen (z. B. „Offene Mängel“ für alte Lesezeichen auf #/maengel) */
export function berichtWaehlen(k) { if (BERICHTE.some(b => b[0] === k)) LI.bericht = k; }
export function listenAnsicht(el) {
  const tech = [...new Set(F.anlagen().map(a => a.techniker).filter(Boolean))].sort(sortDe);
  const r = bericht(), titel = BERICHTE.find(b => b[0] === LI.bericht)[1];
  const extra = LI.bericht === 'wartung' || LI.bericht === 'ungeprueft' ? `<select data-c="liJahr" aria-label="Jahr">${[jj() - 2, jj() - 1, jj(), jj() + 1].map(j => `<option ${j === LI.jahr ? 'selected' : ''}>${j}</option>`).join('')}</select>`
    : /tausch/.test(LI.bericht) ? `<label>Stichtag <input type="date" value="${LI.stichtag}" data-c="liStich"></label>`
      : LI.bericht === 'protokolle' ? `<label>von <input type="date" value="${LI.von}" data-c="liVon"></label><label>bis <input type="date" value="${LI.bis}" data-c="liBis"></label>` : '';
  el.innerHTML = `<div class="titelzeile"><h1>Listen und Auswertungen</h1><div class="knopfreihe"><button class="b" data-a="liCsv">CSV-Datei</button><button class="b" data-a="liDruck">Drucken</button>${LI.bericht === 'protokolle' && r.zeilen.length ? '<button class="b primaer" data-a="liAlle">Alle Protokolle drucken</button>' : ''}</div></div>
    <div class="werkzeug"><select data-c="liBericht" aria-label="Liste">${BERICHTE.map(([v, t]) => `<option value="${v}" ${v === LI.bericht ? 'selected' : ''}>${t}</option>`).join('')}</select>
    ${wahlFeld('li-kunde', 'kunde', LI.kunde, { leer: 'Alle Kunden', aktion: 'liKunde', knopf: 'Kunde auswählen' })}
    <select data-c="liTech" aria-label="Techniker"><option value="">Alle Techniker</option>${tech.map(t => `<option ${t === LI.tech ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>${extra}</div>
    <p class="mut">${esc(titel)} · ${mehrzahl(r.zeilen.length, 'Eintrag', 'Einträge')}</p>
    <div class="tabelle-rahmen">${tabelle(r.kopf, r.zeilen, r.links)}</div>${r.zeilen.length ? '' : '<p class="leer">Keine Einträge.</p>'}
    ${r.fuss ? `<p><b>${esc(r.fuss)}</b></p>` : ''}${r.summen?.zeilen.length ? `<h2>${esc(r.summen.titel)}</h2>${tabelle(r.summen.kopf, r.summen.zeilen)}` : ''}`;
}
const zeichne = () => listenAnsicht($('#haupt'));
A.liBericht = el => { LI.bericht = el.value; zeichne(); };
A.liKunde = el => { LI.kunde = el.value; zeichne(); };
A.liTech = el => { LI.tech = el.value; zeichne(); };
A.liJahr = el => { LI.jahr = +el.value; zeichne(); };
A.liStich = el => { LI.stichtag = el.value || `${jj()}-12-31`; zeichne(); };
A.liVon = el => { LI.von = el.value || '2000-01-01'; zeichne(); };
A.liBis = el => { LI.bis = el.value || heute(); zeichne(); };
function filterText() {
  const k = LI.kunde && hol(LI.kunde);
  return [k ? `Kunde: ${k.name}` : '', LI.tech ? `Techniker: ${LI.tech}` : '', LI.bericht === 'wartung' || LI.bericht === 'ungeprueft' ? `Jahr ${LI.jahr}` : '', /tausch/.test(LI.bericht) ? `Stichtag ${de(LI.stichtag)}` : '', LI.bericht === 'protokolle' ? `${de(LI.von)} bis ${de(LI.bis)}` : ''].filter(Boolean).join(' · ');
}
A.liDruck = () => {
  const r = bericht(), titel = BERICHTE.find(b => b[0] === LI.bericht)[1];
  const tab = (kopf, zeilen) => `<table><thead><tr>${kopf.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${zeilen.map(z => `<tr>${z.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  drucken(seite(titel, `<div class="kopf"><div><h1>${esc(titel)}</h1><small>${esc(filterText())}</small></div><div><small>Stand ${de(heute())}</small></div></div>${tab(r.kopf, r.zeilen)}${r.fuss ? `<p><b>${esc(r.fuss)}</b></p>` : ''}${r.summen?.zeilen.length ? `<h2>${esc(r.summen.titel)}</h2>${tab(r.summen.kopf, r.summen.zeilen)}` : ''}`));
};
const csvZelle = v => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
export const csvText = (kopf, zeilen) => '﻿' + [kopf, ...zeilen].map(z => z.map(csvZelle).join(';')).join('\r\n');
A.liCsv = () => { const r = bericht(); herunterladen(`${LI.bericht}-${heute()}.csv`, csvText(r.kopf, r.zeilen), 'text/csv;charset=utf-8'); };
A.liAlle = () => {
  const r = bericht(); if (!r.docs?.length) return;
  if (r.docs.length > 60) toast(`${r.docs.length} Protokolle – das Erstellen kann etwas dauern.`);
  const P = new DOMParser(); let css = '';
  const koerper = r.docs.map(f => { const d = P.parseFromString(f(), 'text/html'); if (!css) css = d.querySelector('style')?.textContent || ''; d.querySelectorAll('script').forEach(s => s.remove()); return `<section style="break-after:page">${d.body.innerHTML}</section>`; });
  drucken(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Protokolle</title><style>${css}</style></head><body>${koerper.join('')}</body></html>`);
};

// ---------------------------------------------------------------- Monatskalender (Termine mit und ohne Anlage)
const KA = { monat: heute().slice(0, 7), tech: '', tag: '' };      // tag: am Handy gewählter Tag (Liste unter dem Monat)
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const HANDY = matchMedia(GRENZE);
HANDY.addEventListener?.('change', () => { if (location.hash.startsWith('#/kalender')) kalenderAnsicht(document.getElementById('haupt')); });
const kterm = (t, tag = t.datum) => { const a = hol(t.anlage); return `<button class="kterm ${t.erledigt ? 'erledigt' : ''} ${a ? '' : 'eigen'}" data-a="kaTermin" data-id="${t.id}" title="${esc(t.notiz || '')}">${esc(tag === t.datum ? t.zeit || '' : '')} ${esc(a ? F.anlageTitel(a) : t.titel || 'Termin')}<small>${esc(t.art || '')}${t.techniker ? ' · ' + esc(t.techniker) : ''}${letzterTag(t) > tag ? ' · bis ' + esc(de(t.bisDatum)) : ''}</small></button>`; };
/** Notdienst und Feiertag des gewählten Tages (Handy) */
const tagNotdienst = n => `${n.feiertag ? `<p class="kft">${esc(n.feiertag)}</p>` : ''}${n.wer.length ? `<a class="knd${n.mein ? ' mein' : ''}" href="#/notdienst">Notdienst${n.getauscht ? ' ⇄' : ''}<br>${esc(n.wer.join(', dann '))}</a>` : ''}`;
export function kalenderAnsicht(el) {
  const [y, m] = KA.monat.split('-').map(Number), erster = new Date(y, m - 1, 1), tage = new Date(y, m, 0).getDate(), vorlauf = (erster.getDay() + 6) % 7;
  if (!KA.tag.startsWith(KA.monat)) KA.tag = heute().startsWith(KA.monat) ? heute() : KA.monat + '-01';
  const handy = HANDY.matches;      // Handy: Tage mit Punkten, Termine des gewählten Tages darunter; PC: Termine im Tag
  const T = liste('termin', t => imMonat(t, KA.monat) && (!KA.tech || t.techniker === KA.tech)).sort((a, b) => sortDe(a.datum + (a.zeit || ''), b.datum + (b.zeit || '')));
  const ohneDatum = liste('termin', t => !t.datum && !t.erledigt && (!KA.tech || t.techniker === KA.tech) && +t.jahr === y && +t.quartal === Math.ceil(m / 3));
  const tech = [...new Set(liste('termin').map(t => t.techniker).filter(Boolean))].sort(sortDe), ed = F.darf(1), h = heute(), ND = kalenderZeilen(KA.tech);
  const zellen = [];
  for (let i = 0; i < vorlauf; i++) zellen.push('<td class="leer"></td>');
  for (let d = 1; d <= tage; d++) {
    const ds = `${KA.monat}-${pad(d)}`, l = T.filter(t => amTag(t, ds)), nd = ND(ds);
    zellen.push(handy ? `<td class="${ds === h ? 'heute' : ''} ${ds === KA.tag ? 'gewaehlt' : ''}"><button type="button" class="kaltag" data-a="kaTag" data-d="${ds}" aria-label="${d}. ${MONATE[m - 1]}: ${l.length === 1 ? '1 Termin' : l.length + ' Termine'}${nd.name ? ', Notdienst ' + esc(nd.name) : ''}${nd.feiertag ? ', ' + esc(nd.feiertag) : ''}" aria-pressed="${ds === KA.tag}"><span class="kz${nd.feiertag ? ' ft' : ''}">${d}</span><span class="kpunkte">${nd.mein ? '<span class="kpunkt notdienst"></span>' : ''}${l.slice(0, 3).map(t => `<span class="kpunkt ${t.erledigt ? 'erledigt' : ''} ${hol(t.anlage) ? '' : 'eigen'}"></span>`).join('')}${l.length > 3 ? `<small>+${l.length - 3}</small>` : ''}</span></button></td>`
      : `<td class="${ds === h ? 'heute' : ''}"><div class="tag">${d}${ed ? ` <button class="b mini" data-a="kaNeu" data-d="${ds}" aria-label="Termin am ${d}. anlegen">＋</button>` : ''}</div>
      ${nd.feiertag ? `<div class="kft">${esc(nd.feiertag)}</div>` : ''}${nd.name ? `<a class="knd${nd.mein ? ' mein' : ''}" href="#/notdienst" title="${esc(nd.wer.join(', dann '))}">Notdienst ${esc(nd.name)}${nd.getauscht ? ' ⇄' : ''}${nd.offen ? ' (noch nicht bestätigt)' : ''}</a>` : ''}${l.map(t => kterm(t, ds)).join('')}</td>`);
  }
  while (zellen.length % 7) zellen.push('<td class="leer"></td>');
  const wochen = []; for (let i = 0; i < zellen.length; i += 7) wochen.push(`<tr>${zellen.slice(i, i + 7).join('')}</tr>`);
  el.innerHTML = `<div class="titelzeile"><h1>Kalender</h1><div class="knopfreihe"><a class="b" href="#/termine">Terminliste</a>${ed ? '<button class="b primaer" data-a="kaNeu">＋ Termin</button>' : ''}</div></div>
    <div class="werkzeug"><button class="b" data-a="kaMonat" data-s="-1" aria-label="Vormonat">‹</button><b class="monat">${MONATE[m - 1]} ${y}</b><button class="b" data-a="kaMonat" data-s="1" aria-label="Nächster Monat">›</button>
    <button class="b" data-a="kaMonat" data-s="0">Heute</button><select data-c="kaTech" aria-label="Techniker"><option value="">Alle Techniker</option>${tech.map(t => `<option ${t === KA.tech ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    <div class="tabelle-rahmen"><table class="kalender"><thead><tr>${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${wochen.join('')}</tbody></table></div>
    ${handy ? `<div id="ka-tag" class="ka-tagliste"><h2>Termine am ${de(KA.tag)}</h2>${tagNotdienst(ND(KA.tag))}${T.filter(t => amTag(t, KA.tag)).map(t => kterm(t, KA.tag)).join('') || '<p class="leer">Keine Termine.</p>'}${ed ? `<p><button class="b" data-a="kaNeu" data-d="${KA.tag}">＋ Termin an diesem Tag</button></p>` : ''}</div>` : ''}
    ${ohneDatum.length ? `<h2>Im Quartal geplant, noch ohne Datum</h2><ul class="schlicht">${ohneDatum.map(t => `<li><button class="b mini" data-a="kaTermin" data-id="${t.id}">Öffnen</button> ${esc(F.anlageTitel(hol(t.anlage)) || t.titel || '')} · ${esc(t.art || '')} · ${esc(t.techniker || '')}</li>`).join('')}</ul>` : ''}`;
}
A.kaMonat = el => {
  const s = +el.dataset.s; if (!s) KA.monat = heute().slice(0, 7);
  else { const [y, m] = KA.monat.split('-').map(Number), d = new Date(y, m - 1 + s, 1); KA.monat = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
  kalenderAnsicht($('#haupt'));
};
A.kaTech = el => { KA.tech = el.value; kalenderAnsicht($('#haupt')); };
A.kaTag = el => { KA.tag = el.dataset.d; kalenderAnsicht($('#haupt')); $('#ka-tag')?.scrollIntoView({ block: 'nearest' }); };
export async function eigenerTermin(t = null, datum = '') {
  const w = t || { datum: datum || heute(), techniker: S.benutzer.name, art: 'Sonstiges' };
  const ok = await dialog(t ? 'Eigenen Termin bearbeiten' : 'Eigener Termin', `${t ? '' : `<div class="feld breit"><span>Termin an einer Anlage (Wartung, Instandsetzung …)</span>${wahlFeld('et-anlage', 'anlage', '', { aktion: 'etAnlage' })}</div>`}<p class="mut">${t ? 'Ein' : 'Oder ein'} Termin ohne Anlage, z. B. Schulung, Besprechung, Urlaub oder Werkstatt:</p><div class="raster">${felder([
    ['titel', 'Titel', 'text', { pflicht: true, max: 120 }], ['datum', 'Datum (erster Tag)', 'datum', { pflicht: true }], ['bisDatum', 'Letzter Tag (nur bei mehreren Tagen)', 'datum'], ['zeit', 'Uhrzeit', 'zeit'],
    ['art', 'Art', 'wahl', { werte: F.terminArten('eigen') }], ['techniker', 'Techniker', 'liste', { werte: F.techniker }],
    ['notiz', 'Notiz', 'textlang', { zeilen: 2 }]], w)}</div>`, {
    knoepfe: `${t ? '<button class="b gefahr" value="weg">Löschen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => {
      pflicht(d); const x = lesen(d), f = bisFehler(x.datum, x.bisDatum); if (f) throw new Error(f);
      if (x.bisDatum === x.datum) x.bisDatum = '';
      if (!F.darfTermin({ techniker: x.techniker }) || (t && !F.darfTermin(t))) throw new Error('Diesen Termin darfst du nicht planen: nur eigene Termine (als Techniker eingetragen). Einstellungen › Benutzer & Rechte › Rechte.');
      if (x.datum !== t?.datum || x.bisDatum !== (t?.bisDatum || '')) bestaetigen(d, bisFrage(x.datum, x.bisDatum));
      speichere('termin', t?.id, { anlage: '', ...x, jahr: +x.datum.slice(0, 4), quartal: Math.ceil(+x.datum.slice(5, 7) / 3), erledigt: t?.erledigt || false });
    }
  });
  if (ok === 'weg' && await frage('Termin löschen', 'Diesen Termin löschen?', 'Löschen')) loesche(t.id);
  if (ok) UI.neuZeichnen();
}
A.kaNeu = el => eigenerTermin(null, el.dataset.d || '');
// Anlage im Termin-Dialog gewählt: weiter mit dem Termin der Anlage (Datum bleibt)
A.etAnlage = el => { const d = el.closest('dialog'), aid = el.value, datum = $('#f-datum', d)?.value || ''; if (!aid) return; d._fertig(null); import('./app.js').then(m => m.terminDialog(aid, null, datum)); };
A.kaTermin = el => { const t = hol(el.dataset.id); if (!t) return; if (!F.darf(1)) return; if (t.anlage) A.terminBearbeiten(el); else eigenerTermin(t); };

// ---------------------------------------------------------------- Statistik
export function statistikAnsicht(el) {
  const j = LI.jahr, AL = F.anlagen(a => !a.ehemalig);
  const typen = {}; for (const a of AL) typen[a.typ] = (typen[a.typ] || 0) + 1;
  const melder = AL.reduce((s, a) => s + F.melderVon(a).length, 0);
  const P = liste('pruefung', p => F.gueltig(p) && +p.jahr === j);
  const proQ = [1, 2, 3, 4].map(q => {
    let soll = 0, ist = 0; for (const a of AL) { const s = F.quartalStatus(a, j, q).s; if (s !== '-') soll++; if (s === 'ok') ist++; }
    return { q, soll, ist, pr: P.filter(p => +p.quartal === q && !F.KEINE_WARTUNG.has(p.art)).length };
  });
  const E = liste('einsatz', e => (e.datum || '').startsWith(String(j)));
  const proTech = {}; for (const p of P) { const T = [].concat(p.techniker || p.pruefer || []).filter(Boolean); for (const t of T.length ? new Set(T) : ['–']) proTech[t] = (proTech[t] || 0) + 1; }      // mehrere Techniker: je Person gezählt
  const M = liste('mangel'), neu = M.filter(m => F.mangelSichtbar(m) && (m.datum || '').startsWith(String(j))).length, ab = M.filter(m => m.status === 'behoben' && (m.behoben?.datum || '').startsWith(String(j))).length;
  const kachel = (zahl, text) => `<div class="kachel"><b>${zahl}</b><span>${esc(text)}</span></div>`;
  const balken = (wert, max) => `<span class="balken"><i style="width:${max ? Math.round(wert / max * 100) : 0}%"></i></span>`;
  const maxT = Math.max(0, ...Object.values(typen));
  el.innerHTML = `<div class="titelzeile"><h1>Statistik</h1><select data-c="stJahr" aria-label="Jahr">${[jj() - 3, jj() - 2, jj() - 1, jj()].map(x => `<option ${x === j ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="kacheln zahlkacheln">${kachel(liste('kunde', F.kundeWaehlbar).length, 'Kunden')}${kachel(liste('objekt').length, 'Objekte')}${kachel(AL.length, 'Anlagen')}${kachel(melder, 'Melder')}
    ${kachel(liste('mangel', F.istOffen).length, 'offene Mängel')}${kachel(F.offeneAuftraege().length, 'offene Aufträge')}</div>
    <div class="spalten dicht"><div class="karte"><h2>Anlagen nach Typ</h2><table class="liste eng kompakt">${Object.entries(typen).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<tr><td>${esc(F.typName(t))}</td><td class="zahl">${n}</td><td>${balken(n, maxT)}</td></tr>`).join('') || '<tr><td class="leer">Keine Anlagen</td></tr>'}</table></div>
    <div class="karte"><h2>Wartungen ${j}</h2><table class="liste eng kompakt"><thead><tr><th>Quartal</th><th>Erledigt / Soll</th><th></th><th>Protokolle</th></tr></thead>${proQ.map(x => `<tr><td>Q${x.q}</td><td class="zahl">${x.ist} / ${x.soll}</td><td>${balken(x.ist, x.soll)}</td><td class="zahl">${x.pr}</td></tr>`).join('')}</table>
    <p class="mut">Inbetriebnahmen: ${P.filter(p => p.art === 'Inbetriebnahme').length} · Einsätze: ${E.length}</p></div>
    <div class="karte"><h2>Mängel ${j}</h2><p>Neu festgestellt: <b>${neu}</b><br>Abgestellt: <b>${ab}</b></p></div>
    <div class="karte"><h2>Prüfungen je Techniker ${j}</h2><table class="liste eng kompakt">${Object.entries(proTech).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<tr><td>${esc(t)}</td><td class="zahl">${n}</td></tr>`).join('') || '<tr><td class="leer">Keine Prüfungen</td></tr>'}</table></div></div>`;
}
A.stJahr = el => { LI.jahr = +el.value; statistikAnsicht($('#haupt')); };
