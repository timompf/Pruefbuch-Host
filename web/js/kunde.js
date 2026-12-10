// BMA Servicebuch – Kundenseite (seit 1.5.5): Stammdaten, weitere Adressen (z. B. Rechnungsadresse), Ansprechpartner mit Firma, Position und
// Kontaktdaten, Objekte mit ihren Anlagen. Adressen und Ansprechpartner stehen im Auftrag zur Auswahl (Ansprechpartner, Rechnungsadresse).
import { A, UI, $, $$, esc, de, dialog, felder, lesen, pflicht, frage, sortDe, toast } from './kern.js';
import { hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import { kontaktFunktion } from './stamm.js';

export const ADRESSARTEN = ['Rechnungsadresse', 'Lieferadresse', 'Sonstige'];
export const DATENARTEN = ['Telefon', 'Mobil', 'E-Mail', 'Fax', 'Sonstiges'];
let KID = '';

const telLink = w => `<a href="tel:${esc(String(w).replace(/[^\d+]/g, ''))}">${esc(w)}</a>`;
const datumHtml = d => d.art === 'E-Mail' ? `<a href="mailto:${esc(d.wert)}">${esc(d.wert)}</a>` : /Telefon|Mobil|Fax/.test(d.art) ? telLink(d.wert) : esc(d.wert);
/** Ansprechpartner als eine Zeile, z. B. „Peter Projekt (Elektro Nord GmbH, Projektleiter) · Mobil 0171 …“ */
export const kontaktText = c => `${c.name}${c.firma || kontaktFunktion(c) ? ` (${[c.firma, kontaktFunktion(c)].filter(Boolean).join(', ')})` : ''}${(c.daten || []).length ? ' · ' + c.daten.map(d => `${d.art} ${d.wert}`).join(' · ') : ''}`;
export const adressText = (x, mitName = true) => [mitName ? x.name : '', x.strasse, [x.plz, x.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');

/** nur ehemalige Anlagen (keine gekündigte): der Filter „Ohne Wartungsvertrag“ zeigt sie nicht, wohl aber „Ehemalige Anlagen“ */
const nurEhemalig = kid => !F.anlagenVon(kid).filter(a => !a.ehemalig).length;
export function kundeAnsicht(el, kid) {
  const k = hol(kid);
  if (!k) { el.innerHTML = '<h1>Kunde nicht gefunden</h1><p><a href="#/">Zur Übersicht</a></p>'; return; }
  KID = kid;
  const ed = F.darf(1), Ob = F.objekteVon(kid).sort((x, y) => sortDe(x.objekt.name, y.objekt.name)), VA = F.anlagen(a => a.kunde === kid && !a.ehemalig), jj = new Date().getFullYear();
  const AD = k.adressen || [], KO = k.kontakte || [];
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › Kunde</p>
    <div class="titelzeile"><h1>${esc(k.name || '–')} <small class="mut">${esc(k.nr || '')}</small></h1>${ed ? `<div class="knopfreihe"><button class="b primaer" data-a="neueAnlage" data-kunde="${kid}">＋ Objekt / Anlage</button>${F.darf(2) ? `<button class="b gefahr" data-a="kundeLoeschen" data-id="${kid}">Kunde löschen</button>` : ''}</div>` : ''}</div>
    ${k.zusammengefuehrt ? `<p class="hinweis" id="kd-zusammengefuehrt">Dieser Kunde wurde ${k.zusammengefuehrt.datum ? `am ${esc(de(k.zusammengefuehrt.datum))} ` : ''}${k.zusammengefuehrt.von ? `von ${esc(k.zusammengefuehrt.von)} ` : ''}in der Klärungsliste in <a href="#/kunde/${esc(k.zusammengefuehrt.in)}">${esc(hol(k.zusammengefuehrt.in)?.name || 'einen anderen Kunden')}</a> zusammengeführt. Er ist ausgeblendet und bleibt nur für Verweise und Verlauf erhalten.</p>`
      : k.ausgeblendet ? `<p class="hinweis" id="kd-ausgeblendet">In der Klärungsliste ausgeblendet${k.ausgeblendet.behalten && hol(k.ausgeblendet.behalten) ? ` (behalten wurde <a href="#/kunde/${esc(k.ausgeblendet.behalten)}">${esc(hol(k.ausgeblendet.behalten).name)}</a>)` : ''}; seine Anlagen wurden gekündigt.</p>` : ''}
    ${k.zusammengefuehrt || k.ausgeblendet ? '' : F.ohneAnlage(kid) ? '<p class="hinweis" id="kd-ohne-anlage">Kunde ohne Anlage – in Übersicht und Suche nur mit „auch ohne Vertrag“ zu finden. Lege mit „＋ Objekt / Anlage“ eine Anlage an.</p>' : F.kundeSichtbar(kid) ? '' : `<p class="hinweis" id="kd-ohne-vertrag">Kunde ohne Wartungsvertrag: Keine seiner Anlagen hat einen Wartungsvertrag. Er erscheint deshalb nicht in der Übersicht und im Suchfenster (dort über den Filter ${nurEhemalig(kid) ? '„Ehemalige Anlagen“' : '„Ohne Wartungsvertrag“'} bzw. den Schalter „auch ohne Vertrag“).</p>`}
    <div class="spalten">
    <section class="karte"><div class="titelzeile"><h2>Stammdaten</h2>${ed ? `<button class="b klein" data-a="kundeBearb" data-id="${kid}">Bearbeiten</button>` : ''}</div>
      <dl class="daten">${[['Name', k.name], ['Kundennummer', k.nr], ['Anschrift', F.anschrift(k)]].map(([t, v]) => `<dt>${t}</dt><dd>${esc(v || '–')}</dd>`).join('')}</dl>${k.notiz ? `<p class="notiz">${esc(k.notiz)}</p>` : ''}</section>
    <section class="karte"><div class="titelzeile"><h2>Weitere Adressen</h2>${ed ? '<button class="b klein" data-a="kdAdresse">＋ Adresse</button>' : ''}</div>
      <ul class="schlicht kd-liste" id="kd-adressen">${AD.map((x, i) => `<li><span><b>${esc(x.art)}</b><br>${esc(adressText(x))}${x.notiz ? `<br><small class="mut">${esc(x.notiz)}</small>` : ''}</span>${ed ? `<button class="b mini" data-a="kdAdresse" data-i="${i}">Bearbeiten</button>` : ''}</li>`).join('') || '<li class="mut">Keine weiteren Adressen (z. B. Rechnungsadresse).</li>'}</ul></section>
    </div>
    <section class="karte"><div class="titelzeile"><h2>Ansprechpartner</h2>${ed ? '<button class="b klein" data-a="kdKontakt">＋ Ansprechpartner</button>' : ''}</div>
      <p class="mut klein">Zum Beispiel Projektleiter von Elektrofirmen; im Auftrag als Ansprechpartner auswählbar. Ansprechpartner vor Ort stehen am Objekt.</p>
      <ul class="schlicht kd-liste" id="kd-kontakte">${KO.map((c, i) => `<li><span><b>${esc(c.name)}</b>${c.firma || kontaktFunktion(c) ? `<br>${esc([c.firma, kontaktFunktion(c)].filter(Boolean).join(' · '))}` : ''}${(c.daten || []).map(d => `<br><small class="mut">${esc(d.art)}</small> ${datumHtml(d)}`).join('')}${c.notiz ? `<br><small class="mut">${esc(c.notiz)}</small>` : ''}</span>${ed ? `<button class="b mini" data-a="kdKontakt" data-i="${i}">Bearbeiten</button>` : ''}</li>`).join('') || '<li class="mut">Noch keine Ansprechpartner.</li>'}</ul></section>
    <div class="titelzeile"><h2>Objekte <span class="mut">(${Ob.length})</span></h2>${ed ? `<div class="knopfreihe"><button class="b klein" data-a="kdObjektVerbinden">Objekt verbinden</button></div>` : ''}</div>
    <div id="kd-objekte">${Ob.map(({ objekt: o, rolle }) => { const An = F.anlagen(a => a.objekt === o.id && !a.ehemalig);
      return `<section class="karte kd-objekt"><div class="titelzeile"><h3><a href="#/objekt/${o.id}">${esc(o.name || '–')}</a> <span class="marke grau">${esc(rolle)}</span></h3>${ed ? `<button class="b klein" data-a="objektBearb" data-id="${o.id}">Bearbeiten</button>` : ''}</div><p class="mut">${esc(F.anschrift(o)) || '–'}</p>
        ${An.length ? `<ul class="schlicht kd-anlagen">${An.map(a => anlageZeile(a, kid, jj)).join('')}</ul>` : '<p class="leer">Keine Anlagen.</p>'}</section>`; }).join('') || '<p class="leer">Keine Objekte.</p>'}</div>
    <h2>Anlagen mit Wartungsvertrag <span class="mut">(${VA.length})</span></h2>
    <section class="karte" id="kd-vertraege">${VA.length ? `<ul class="schlicht kd-anlagen">${VA.map(a => anlageZeile(a, kid, jj, true)).join('')}</ul>` : '<p class="leer">Keine Anlage mit Wartungsvertrag bei diesem Kunden.</p>'}</section>`;
}
/** Anlage in der Kundenseite; vk: Vertragskunde zeigen, wenn es ein anderer ist (bzw. mit Objekt bei der Vertragsliste) */
function anlageZeile(a, kid, jj, mitObjekt = false) {
  const qs = [1, 2, 3, 4].map(q => F.quartalStatus(a, jj, q)), vk = F.vertragskundeVon(a), o = F.objektVon(a);
  const zusatz = [F.typName(a.typ), F.planText(a), a.vertrag === F.OHNE_VERTRAG ? 'ohne Wartungsvertrag' : '', mitObjekt && o ? o.name : '', !mitObjekt && vk && vk.id !== kid ? `Vertrag bei ${vk.name}` : ''].filter(Boolean).join(' · ');
  return `<li><a href="#/anlage/${a.id}"><b>${esc(a.bez || F.typName(a.typ))}</b> <small class="mut">${esc(zusatz)}</small></a><div class="qfelder" style="--n:${F.felderVon(a).length}">${F.felderVon(a).map(f => UI.qFeld ? UI.qFeld(f, qs, jj) : '').join('')}</div></li>`;
}

A.kundeLoeschen = A.kundeLoeschen || (async el => (await import('./objekt.js')).loeschenMitVerweisen('kunde', el.dataset.id));
A.kdObjektVerbinden = async () => (await import('./objekt.js')).verbindenDialog({ kid: KID });
A.kdAdresse = async el => {
  const k = hol(KID), L = [...(k.adressen || [])], i = el.dataset.i === undefined ? -1 : +el.dataset.i, w = i >= 0 ? L[i] : { art: 'Rechnungsadresse' };
  const r = await dialog(i >= 0 ? 'Adresse bearbeiten' : 'Weitere Adresse', `<div class="raster">${felder([['art', 'Art', 'wahl', { werte: ADRESSARTEN, pflicht: true }], ['name', 'Name / Firma', 'text', { pflicht: true, max: 120 }],
    ['strasse', 'Straße und Hausnummer', 'text', { max: 120 }], ['plz', 'PLZ', 'text', { max: 10 }], ['ort', 'Ort', 'text', { max: 80 }], ['notiz', 'Notiz', 'text', { max: 300 }]], w)}</div>`, {
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const x = lesen(d); if (i >= 0) L[i] = x; else L.push(x); speichere('kunde', KID, { adressen: L }); }
  });
  if (r === 'weg' && await frage('Adresse entfernen', 'Diese Adresse entfernen?', 'Entfernen')) { L.splice(i, 1); speichere('kunde', KID, { adressen: L }); }
  if (r) UI.neuZeichnen();
};
const datumZeile = (d = { art: 'Telefon', wert: '' }) => `<li><select aria-label="Art">${DATENARTEN.map(a => `<option ${a === d.art ? 'selected' : ''}>${a}</option>`).join('')}</select><input value="${esc(d.wert)}" aria-label="Wert" maxlength="120"><button type="button" class="b mini" data-a="kdDatumWeg" aria-label="Kontaktdatum entfernen">×</button></li>`;
A.kdKontakt = async el => {
  const k = hol(KID), L = [...(k.kontakte || [])], i = el.dataset.i === undefined ? -1 : +el.dataset.i, w = i >= 0 ? L[i] : {};
  const r = await dialog(i >= 0 ? 'Ansprechpartner bearbeiten' : 'Ansprechpartner', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true, max: 120 }], ['firma', 'Firma', 'text', { max: 120, platz: 'z. B. Elektrofirma' }],
    ['funktion', 'Funktion', 'text', { max: 120, platz: 'z. B. Projektleiter' }], ['notiz', 'Notiz', 'text', { max: 300 }]], { ...w, funktion: kontaktFunktion(w) })}</div>
    <h3>Kontaktdaten</h3><ul class="schlicht kd-daten">${(w.daten || []).map(datumZeile).join('')}</ul><button type="button" class="b klein" data-a="kdDatumNeu">＋ Kontaktdaten</button>`, {
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => {
      pflicht(d); const x = lesen(d);
      x.daten = $$('.kd-daten li', d).map(li => ({ art: $('select', li).value, wert: $('input', li).value.trim() })).filter(z => z.wert);
      if (x.daten.some(z => z.art === 'E-Mail' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(z.wert))) throw new Error('Bitte eine gültige E-Mail-Adresse eintragen.');
      delete x.position; if (i >= 0) { const { position, ...alt } = L[i]; L[i] = { ...alt, ...x }; } else L.push(x); speichere('kunde', KID, { kontakte: L });
    }
  });
  if (r === 'weg' && await frage('Ansprechpartner entfernen', 'Diesen Ansprechpartner entfernen?', 'Entfernen')) { L.splice(i, 1); speichere('kunde', KID, { kontakte: L }); }
  if (r) UI.neuZeichnen();
};
A.kdDatumNeu = el => { const u = $('.kd-daten', el.closest('dialog')); u.insertAdjacentHTML('beforeend', datumZeile()); $('li:last-child input', u).focus(); };
A.kdDatumWeg = el => el.closest('li').remove();

/** Vorschläge für den Auftrag: Ansprechpartner des Kunden und des Objekts; Rechnungsadressen (Kundenanschrift zuerst) */
export function auftragAuswahl(aid) {
  const a = hol(aid), k = a && hol(a.kunde), o = a && hol(a.objekt);
  const ap = [...(k?.kontakte || []).map(kontaktText), ...(o?.kontakte || []).filter(c => c.name && c.name.toLowerCase() !== 'keine').map(c => `${c.name}${c.funktion ? ` (${c.funktion})` : ''}${c.telefon ? ' · Telefon ' + c.telefon : ''}${c.email ? ' · E-Mail ' + c.email : ''}`)];
  const re = k ? [`Kunde: ${adressText({ name: k.name, strasse: k.strasse, plz: k.plz, ort: k.ort })}`, ...(k.adressen || []).map(x => `${x.art}: ${adressText(x)}`)] : [];
  return { ap, re };
}
