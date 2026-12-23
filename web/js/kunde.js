// BMA Servicebuch – Kundenseite (seit 1.5.5): Stammdaten, weitere Adressen (z. B. Rechnungsadresse), Ansprechpartner mit Firma, Position und
// Kontaktdaten, Objekte mit ihren Anlagen. Adressen und Ansprechpartner stehen im Auftrag zur Auswahl (Ansprechpartner, Rechnungsadresse).
import { seitenName } from './appleiste.js';
import { A, UI, $, $$, esc, de, dialog, felder, lesen, pflicht, frage, sortDe, toast, mehrzahl, heute } from './kern.js';
import { hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as VS from './vorschlaege.js';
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
  const ed = F.stammAenderbar('kunde'), edO = F.darf(1) && F.darfStamm('objekt'), edA = F.darf(1) && F.darfStamm('anlage'), jj = new Date().getFullYear(), AD = k.adressen || [], KO = k.kontakte || [];
  // Befunde Teil E vom 18.12.2026 (E6, E7): Objekte mit ihren Anlagen stehen oben, jede Anlage genau einmal. Der Wartungsvertrag steht als Marke an der
  // Anlage; ein Objekt, an dem der Kunde nur Vertragskunde einer Anlage ist, erscheint mit „Vertragskunde“ und nur dieser Anlage.
  const Ob = F.objekteVon(kid).sort((x, y) => sortDe(x.objekt.name, y.objekt.name)), verbunden = new Set(Ob.map(x => x.objekt.id));
  const VA = F.anlagen(a => a.kunde === kid && !a.ehemalig), fremd = VA.filter(a => !verbunden.has(a.objekt));
  const G = [...Ob.map(({ objekt, rolle }) => ({ o: objekt, rolle, An: F.anlagen(a => a.objekt === objekt.id && !a.ehemalig) })),
    ...[...new Set(fremd.map(a => a.objekt || ''))].map(oid => ({ o: hol(oid) || null, rolle: 'Vertragskunde', An: fremd.filter(a => (a.objekt || '') === oid) }))
      .sort((x, y) => sortDe(x.o?.name || '\uffff', y.o?.name || '\uffff'))];
  const AnIds = new Set(G.flatMap(g => g.An.map(a => a.id))), nAn = AnIds.size;
  // Befunde Teil E vom 18.12.2026 (E8): Stand des Kunden im Kopf – offene Mängel und Aufträge, nächster Termin; darunter die offenen Aufträge.
  const nMg = [...AnIds].reduce((n, id) => n + F.offeneMaengel(id).length, 0);
  const AU = F.offeneAuftraege().filter(au => F.auftragskundeVon(au)?.id === kid).sort((x, y) => sortDe(y.datum, x.datum) || sortDe(x.nummer, y.nummer));
  const te = liste('termin', x => AnIds.has(x.anlage) && !x.erledigt && x.datum >= heute()).sort((x, y) => sortDe(x.datum, y.datum))[0], teA = te && hol(te.anlage);
  const stand = [mehrzahl(G.filter(g => g.o).length, 'Objekt', 'Objekte'), mehrzahl(nAn, 'Anlage', 'Anlagen'),
    nMg ? `<b>${nMg} ${nMg === 1 ? 'offener Mangel' : 'offene Mängel'}</b>` : '', AU.length ? `<b>${AU.length} ${AU.length === 1 ? 'offener Auftrag' : 'offene Aufträge'}</b>` : '',
    te ? `nächster Termin <a href="#/anlage/${esc(te.anlage)}/termine">${de(te.datum)}${teA ? ' · ' + esc(teA.bez || F.typName(teA.typ)) : ''}</a>` : ''].filter(Boolean).join(' · ');
  const nr = x => String(x || '').replace(/[^\d+]/g, '');
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › Kunde</p>
    <div id="kd-kopf"><div class="titelzeile"><h1>${seitenName(`${esc(k.name || '–')} <small class="mut">${esc(k.nr || '')}</small>`, { titel: k.name || '–', unter: ['Kunde', k.nr].filter(Boolean).join(' ') })}</h1>${edA ? `<div class="knopfreihe"><button class="b primaer" data-a="neueAnlage" data-kunde="${kid}">＋ Objekt / Anlage</button></div>` : ''}</div>
    ${F.anschrift(k) || k.telefon || k.email ? `<p class="mut" id="kd-anschrift">${[esc(F.anschrift(k)), k.telefon ? `<a href="tel:${esc(nr(k.telefon))}">${esc(k.telefon)}</a>` : '', k.email ? `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>` : ''].filter(Boolean).join(' · ')}</p>` : ''}
    <p id="kd-stand">${stand}</p></div>
    ${k.zusammengefuehrt ? `<p class="hinweis" id="kd-zusammengefuehrt">Dieser Kunde wurde ${k.zusammengefuehrt.datum ? `am ${esc(de(k.zusammengefuehrt.datum))} ` : ''}${k.zusammengefuehrt.von ? `von ${esc(k.zusammengefuehrt.von)} ` : ''}in der Klärungsliste in <a href="#/kunde/${esc(k.zusammengefuehrt.in)}">${esc(hol(k.zusammengefuehrt.in)?.name || 'einen anderen Kunden')}</a> zusammengeführt. Er ist ausgeblendet und bleibt nur für Verweise und Verlauf erhalten.</p>`
      : k.ausgeblendet ? `<p class="hinweis" id="kd-ausgeblendet">In der Klärungsliste ausgeblendet${k.ausgeblendet.behalten && hol(k.ausgeblendet.behalten) ? ` (behalten wurde <a href="#/kunde/${esc(k.ausgeblendet.behalten)}">${esc(hol(k.ausgeblendet.behalten).name)}</a>)` : ''}; seine Anlagen wurden gekündigt.</p>` : ''}
    ${k.zusammengefuehrt || k.ausgeblendet ? '' : F.ohneAnlage(kid) ? '<p class="hinweis" id="kd-ohne-anlage">Kunde ohne Anlage – in Übersicht und Suche nur mit „auch ohne Vertrag“ zu finden. Lege mit „＋ Objekt / Anlage“ eine Anlage an.</p>' : F.kundeSichtbar(kid) ? '' : `<p class="hinweis" id="kd-ohne-vertrag">Kunde ohne Wartungsvertrag: Keine seiner Anlagen hat einen Wartungsvertrag. Er erscheint deshalb nicht in der Übersicht und im Suchfenster (dort über den Filter ${nurEhemalig(kid) ? '„Ehemalige Anlagen“' : '„Ohne Wartungsvertrag“'} bzw. den Schalter „auch ohne Vertrag“).</p>`}
    <div class="titelzeile"><h2>Objekte und Anlagen <span class="mut">(${mehrzahl(G.filter(g => g.o).length, 'Objekt', 'Objekte')} · ${mehrzahl(nAn, 'Anlage', 'Anlagen')}${VA.length ? `, ${VA.length} mit Vertrag bei diesem Kunden` : ''})</span></h2>${edO ? `<div class="knopfreihe"><button class="b klein" data-a="kdObjektVerbinden">Objekt verbinden</button></div>` : ''}</div>
    <div id="kd-objekte">${G.map(({ o, rolle, An }) => `<section class="karte kd-objekt"><div class="titelzeile"><h3>${o ? `<a href="#/objekt/${o.id}">${esc(o.name || '–')}</a>` : 'Ohne Objekt'} <span class="marke grau">${esc(rolle)}</span></h3>${F.stammAenderbar('objekt') && o ? `<button class="b klein" data-a="objektBearb" data-id="${o.id}">Bearbeiten</button>` : ''}</div>${o ? `<p class="mut">${esc(F.anschrift(o)) || '–'}</p>` : ''}
        ${An.length ? `<ul class="schlicht kd-anlagen">${An.map(a => anlageZeile(a, { kid, jj })).join('')}</ul>` : '<p class="leer">Keine Anlagen.</p>'}</section>`).join('') || '<p class="leer">Keine Objekte.</p>'}</div>
    ${AU.length ? `<section class="karte" id="kd-auftraege"><h2>Offene Aufträge <span class="mut">(${AU.length})</span></h2><ul class="schlicht kd-liste">${AU.map(au => { const a = hol(F.auftragAnlagen(au)[0] || '');
      return `<li><span><a href="#/auftrag/${encodeURIComponent(au.id)}"><b>${esc([au.nummer, au.titel].filter(Boolean).join(' · ') || 'Auftrag')}</b></a><br><small class="mut">${esc([a ? a.bez || F.typName(a.typ) : '', au.datum ? de(au.datum) : '', au.status].filter(Boolean).join(' · '))}</small></span></li>`; }).join('')}</ul></section>` : ''}
    ${VS.hinweisHtml(kid, ...G.map(g => g.o?.id))}<div class="spalten dicht">
    <section class="karte" id="kd-stammdaten"><div class="titelzeile"><h2>Stammdaten</h2>${ed ? `<button class="b klein" data-a="kundeBearb" data-id="${kid}">Bearbeiten</button>` : ''}</div>
      <dl class="daten">${[['Name', k.name], ['Kundennummer', k.nr], ['Anschrift', F.anschrift(k)], ['Telefon', k.telefon], ['E-Mail', k.email]].map(([t, v]) => `<dt>${t}</dt><dd>${esc(v || '–')}</dd>`).join('')}</dl>${k.notiz ? `<p class="notiz">${esc(k.notiz)}</p>` : ''}
      ${F.darfLoeschen('kunde') ? `<p><button class="b mini gefahr" data-a="kundeLoeschen" data-id="${kid}">Kunde löschen</button></p>` : ''}</section>
    <section class="karte"><div class="titelzeile"><h2>Weitere Adressen</h2>${ed ? '<button class="b klein" data-a="kdAdresse">＋ Adresse</button>' : ''}</div>
      <ul class="schlicht kd-liste" id="kd-adressen">${AD.map((x, i) => `<li><span><b>${esc(x.art)}</b><br>${esc(adressText(x))}${x.notiz ? `<br><small class="mut">${esc(x.notiz)}</small>` : ''}</span>${ed ? `<button class="b mini" data-a="kdAdresse" data-i="${i}">Bearbeiten</button>` : ''}</li>`).join('') || '<li class="mut">Keine weiteren Adressen (z. B. Rechnungsadresse).</li>'}</ul></section>
    </div>
    <section class="karte"><div class="titelzeile"><h2>Ansprechpartner</h2>${ed ? '<button class="b klein" data-a="kdKontakt">＋ Ansprechpartner</button>' : ''}</div>
      ${KO.length ? '' : '<p class="mut klein">Zum Beispiel Projektleiter von Elektrofirmen; im Auftrag als Ansprechpartner auswählbar. Ansprechpartner vor Ort stehen am Objekt.</p>'}
      <ul class="schlicht kd-liste" id="kd-kontakte">${KO.map((c, i) => `<li><span><b>${esc(c.name)}</b>${c.firma || kontaktFunktion(c) ? `<br>${esc([c.firma, kontaktFunktion(c)].filter(Boolean).join(' · '))}` : ''}${(c.daten || []).map(d => `<br><small class="mut">${esc(d.art)}</small> ${datumHtml(d)}`).join('')}${c.notiz ? `<br><small class="mut">${esc(c.notiz)}</small>` : ''}</span>${ed ? `<button class="b mini" data-a="kdKontakt" data-i="${i}">Bearbeiten</button>` : ''}</li>`).join('') || '<li class="mut">Noch keine Ansprechpartner.</li>'}</ul></section>`;
}
/** Kleine Kundenübersicht (Vorgabe vom 18.12.2026; Befunde Teil E, E13/E14): die wichtigen Angaben für vor Ort – Objekt mit Anschrift und Fahrzone,
 *  Hinweis zum Objekt, Ansprechpartner (Hauptansprechpartner zuerst) mit antippbarer Telefonnummer, Standort der Zentrale, Kunde mit Nummer.
 *  Derselbe Baustein steht in Anlage › Übersicht („Vor Ort“) und ist für die Vorgänge vorgesehen. Leere Angaben erscheinen nicht.
 *  kontaktKnopf(x, i) → HTML: zusätzlicher Knopf je Ansprechpartner (z. B. „Bearbeiten“), i = Stelle in objekt.kontakte */
export function kundenteilHtml({ anlage: a, objekt: o, kunde: k, kontaktKnopf = null } = {}) {
  const nr = t => String(t || '').replace(/[^\d+]/g, '');
  let L = (o?.kontakte || []).map((x, i) => ({ x, i })).filter(({ x }) => x && (x.name || x.telefon || x.email));
  L = [...L.filter(c => c.x.haupt), ...L.filter(c => !c.x.haupt)];
  if (!L.length && o?.hname && String(o.hname).trim().toLowerCase() !== 'keine') L = [{ x: { name: o.hname, telefon: o.htel, email: o.hmail }, i: -1 }];      // Angaben aus älteren Ständen
  return `<p class="vo-objekt">${o ? `<a href="#/objekt/${esc(o.id)}"><b>${esc(o.name || '–')}</b></a>` : '<span class="mut">Kein Objekt zugeordnet.</span>'}${F.anschrift(o) ? `<br>${esc(F.anschrift(o))}` : ''}${o?.zone ? ` <span class="mut">· Fahrzone ${esc(o.zone)}</span>` : ''}</p>
    ${o?.notiz ? `<p class="notiz vo-hinweis">${esc(o.notiz)}</p>` : ''}
    ${L.length ? `<ul class="kontakte vo-kontakte">${L.map(({ x, i }) => `<li><span class="vo-name"><b>${x.haupt ? '★ ' : ''}${esc(x.name || '')}</b>${x.funktion ? ` <small class="mut">${esc(x.funktion)}</small>` : ''}</span>${x.telefon ? `<a class="vo-tel" href="tel:${esc(nr(x.telefon))}">${esc(x.telefon)}</a>` : ''}${x.email ? `<a class="vo-mail" href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}${kontaktKnopf && i >= 0 ? kontaktKnopf(x, i) : ''}</li>`).join('')}</ul>` : ''}
    ${a?.standort ? `<p class="vo-zentrale"><span class="mut">Zentrale:</span> ${esc(a.standort)}</p>` : ''}
    ${k ? `<p class="vo-kunde"><span class="mut">Kunde:</span> <a href="#/kunde/${esc(k.id)}">${esc(k.name || '–')}</a>${k.nr ? ` <small class="mut">${esc(k.nr)}</small>` : ''}</p>` : ''}`;
}
/** Anlage als Zeile mit Wartungsfeldern – dieselbe Darstellung auf Kunden- und Objektseite (Teil E, E5/E7).
 *  kid: Kunde der Seite → Marke „Vertrag“ bzw. „Vertrag bei …“; ohne kid (Objektseite) steht der Vertragskunde im Zusatz. */
export function anlageZeile(a, { kid = '', jj = new Date().getFullYear() } = {}) {
  const qs = [1, 2, 3, 4].map(q => F.quartalStatus(a, jj, q)), vk = F.vertragskundeVon(a), ohne = a.vertrag === F.OHNE_VERTRAG;
  const zusatz = [F.typName(a.typ), a.anr, F.planText(a), !kid && !ohne ? (vk ? 'Vertrag: ' + vk.name : 'ohne Vertragskunde') : ''].filter(Boolean).join(' · ');
  const marke = ohne ? ' <span class="marke grau">ohne Wartungsvertrag</span>' : !kid ? '' : vk?.id === kid ? ' <span class="marke gruen">Vertrag</span>' : vk ? ` <span class="marke grau">Vertrag bei ${esc(vk.name)}</span>` : '';
  const mg = F.offeneMaengel(a.id).length, au = F.offeneAuftraege(a.id).length;      // Teil E (E8, E12): Stand der Anlage als Marken, wie in der Übersicht
  const stand = `${mg ? ` <a class="marke rot" href="#/anlage/${a.id}/maengel" title="offene Mängel">${mg} ${mg === 1 ? 'Mangel' : 'Mängel'}</a>` : ''}${au ? ` <a class="marke gelb" href="#/anlage/${a.id}/vorgaenge" title="offene Aufträge">${au} ${au === 1 ? 'Auftrag' : 'Aufträge'}</a>` : ''}`;
  return `<li><span class="az"><a href="#/anlage/${a.id}"><b>${esc(a.bez || F.typName(a.typ))}</b> <small class="mut">${esc(zusatz)}</small></a>${marke}${stand}</span><div class="qfelder" style="--n:${F.felderVon(a).length}">${F.felderVon(a).map(f => UI.qFeld ? UI.qFeld(f, qs, jj) : '').join('')}</div></li>`;
}

A.kundeLoeschen = A.kundeLoeschen || (async el => (await import('./objekt.js')).loeschenMitVerweisen('kunde', el.dataset.id));
A.kdObjektVerbinden = async () => (await import('./objekt.js')).verbindenDialog({ kid: KID });
A.kdAdresse = async el => {
  const k = hol(KID), L = [...(k.adressen || [])], i = el.dataset.i === undefined ? -1 : +el.dataset.i, w = i >= 0 ? L[i] : { art: 'Rechnungsadresse' };
  const r = await dialog(i >= 0 ? 'Adresse bearbeiten' : 'Weitere Adresse', `<div class="raster">${felder([['art', 'Art', 'wahl', { werte: ADRESSARTEN, pflicht: true }], ['name', 'Name / Firma', 'text', { pflicht: true, max: 120 }],
    ['strasse', 'Straße und Hausnummer', 'text', { max: 120 }], ['plz', 'PLZ', 'text', { max: 10 }], ['ort', 'Ort', 'text', { max: 80 }], ['notiz', 'Notiz', 'text', { max: 300 }]], w)}</div>`, {
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const x = lesen(d); if (i >= 0) L[i] = x; else L.push(x); VS.stammSpeichern('kunde', KID, { adressen: L }, { namen: { adressen: 'Weitere Adressen' } }); }
  });
  if (r === 'weg' && await frage('Adresse entfernen', 'Diese Adresse entfernen?', 'Entfernen')) { L.splice(i, 1); VS.stammSpeichern('kunde', KID, { adressen: L }, { namen: { adressen: 'Weitere Adressen' } }); }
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
      delete x.position; if (i >= 0) { const { position, ...alt } = L[i]; L[i] = { ...alt, ...x }; } else L.push(x); VS.stammSpeichern('kunde', KID, { kontakte: L }, { namen: { kontakte: 'Ansprechpartner' } });
    }
  });
  if (r === 'weg' && await frage('Ansprechpartner entfernen', 'Diesen Ansprechpartner entfernen?', 'Entfernen')) { L.splice(i, 1); VS.stammSpeichern('kunde', KID, { kontakte: L }, { namen: { kontakte: 'Ansprechpartner' } }); }
  if (r) UI.neuZeichnen();
};
A.kdDatumNeu = el => { const u = $('.kd-daten', el.closest('dialog')); u.insertAdjacentHTML('beforeend', datumZeile()); $('li:last-child input', u).focus(); };
A.kdDatumWeg = el => el.closest('li').remove();

/** Vorschläge für den Auftrag: Ansprechpartner des Kunden und des Objekts; Rechnungsadressen (Kundenanschrift zuerst) */
export function auftragAuswahl(aid) {
  const a = hol(aid), k = a && (hol(a.kunde) || F.kundeVon(a)), o = a && hol(a.objekt);      // 20.12.2026: auch ohne eigenen Kunden an der Anlage (Vertragskunde bzw. Kunde des Objekts)
  const ap = [...(k?.kontakte || []).map(kontaktText), ...(o?.kontakte || []).filter(c => c.name && c.name.toLowerCase() !== 'keine').map(c => `${c.name}${c.funktion ? ` (${c.funktion})` : ''}${c.telefon ? ' · Telefon ' + c.telefon : ''}${c.email ? ' · E-Mail ' + c.email : ''}`)];
  const re = k ? [`Kunde: ${adressText({ name: k.name, strasse: k.strasse, plz: k.plz, ort: k.ort })}`, ...(k.adressen || []).map(x => `${x.art}: ${adressText(x)}`)] : [];
  return { ap, re };
}
