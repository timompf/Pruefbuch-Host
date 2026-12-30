// BMA Servicebuch – Kundenseite (seit 1.5.5): Stammdaten, weitere Adressen (z. B. Rechnungsadresse), Ansprechpartner mit Firma, Position und
// Kontaktdaten, Objekte mit ihren Anlagen. Adressen und Ansprechpartner stehen im Auftrag zur Auswahl (Ansprechpartner, Rechnungsadresse).
import { seitenName } from './appleiste.js';
import { A, UI, $, $$, esc, escz, de, dialog, felder, lesen, pflicht, frage, sortDe, toast, mehrzahl, heute, karteKnopf, optMarke } from './kern.js';
import * as TZ from './terminzeit.js';
import { hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as VS from './vorschlaege.js';
import { kontaktFunktion } from './stamm.js';
import * as SS from './stammseite.js';
import { kachel, listeDetail, kontaktEintrag, kontaktNeuKnopf, punkteMenue, stern, telLink, mailLink } from './stammbausteine.js';
import { istHandy } from './breite.js';
import { darfZusammen } from './kundezusammen.js';

export const ADRESSARTEN = ['Rechnungsadresse', 'Lieferadresse', 'Sonstige'];
export const DATENARTEN = ['Telefon', 'Mobil', 'E-Mail', 'Fax', 'Sonstiges'];
let KID = '';

/** Ansprechpartner als eine Zeile, z. B. „Peter Projekt (Elektro Nord GmbH, Projektleiter) · Mobil 0171 …“ */
export const kontaktText = c => `${c.name}${c.firma || kontaktFunktion(c) ? ` (${[c.firma, kontaktFunktion(c)].filter(Boolean).join(', ')})` : ''}${(c.daten || []).length ? ' · ' + c.daten.map(d => `${d.art} ${d.wert}`).join(' · ') : ''}`;
export const adressText = (x, mitName = true) => [mitName ? x.name : '', x.strasse, [x.plz, x.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');

/** nur ehemalige Anlagen (keine gekündigte): der Filter „Ohne Wartungsvertrag“ zeigt sie nicht, wohl aber „Ehemalige Anlagen“ */
const nurEhemalig = kid => !F.anlagenVon(kid).filter(a => !a.ehemalig).length;
export function kundeAnsicht(el, kid) {
  const k = hol(kid);
  if (!k) { el.innerHTML = '<h1>Kunde nicht gefunden</h1><p><a href="#/">Zur Übersicht</a></p>'; return; }
  KID = kid;
  const ed = F.stammAenderbar('kunde'), edO = F.darf(1) && F.darfStamm('objekt'), edA = F.darf(1) && F.darfStamm('anlage'), jj = new Date().getFullYear(), AD = k.adressen || [];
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
  const te = TZ.kommende(x => AnIds.has(x.anlage))[0], teA = te && hol(te.anlage);
  // Kopf im Raster, Objekte und Ansprechpartner als Liste mit Einzelheiten (Entwurf 2026-12-25-stammseiten-raster-design.md)
  const Obj = G.filter(g => g.o), alleAn = G.flatMap(g => g.An).filter((a, i, L) => L.findIndex(x => x.id === a.id) === i), mitMg = alleAn.filter(a => F.offeneMaengel(a.id).length);
  const KK = SS.kundeKontakte(k), OK = Obj.flatMap(g => SS.objektKontakte(g.o).map(c => ({ c, o: g.o })));
  const adr = F.anschrift(k), lang = SS.langerHinweis(k.notiz), bez = a => a.bez || F.typName(a.typ);
  const adressen = AD.length || ed ? `<div class="sk" id="kd-adressen">${AD.map((x, i) => `<div class="sk-a"><span class="marke grau">${esc(x.art)}</span>${ed ? `<button class="b mini" data-a="kdAdresse" data-i="${i}" aria-label="${esc(x.art)} ${esc(x.name || '')} bearbeiten">Bearbeiten</button>` : ''}${x.name ? `<p><b>${esc(x.name)}</b></p>` : ''}<p>${esc(adressText(x, false)) || '–'}</p>${x.notiz ? `<p class="mut klein">${escz(x.notiz)}</p>` : ''}</div>`).join('')}
      ${ed ? `<button type="button" class="sk-a neu" data-a="kdAdresse">＋ Adresse${AD.length ? '' : ' (z. B. Rechnungsadresse)'}</button>` : ''}</div>` : '';
  const objektDetail = ({ o, rolle, An }) => { const h = o && SS.objektKontakte(o)[0];
    return `<div class="kd-objekt"><div class="ld-k"><h3>${o ? `<a href="#/objekt/${o.id}">${esc(o.name || '–')}</a>` : 'Ohne Objekt'} <span class="marke grau">${esc(rolle)}</span></h3>${o ? `<span class="knopfreihe">${karteKnopf(F.anschrift(o))}${F.stammAenderbar('objekt') ? `<button class="b klein" data-a="objektBearb" data-id="${o.id}" aria-label="${esc(o.name || 'Objekt')} bearbeiten">Bearbeiten</button>` : ''}</span>` : ''}</div>
      ${o ? `<p>${esc(F.anschrift(o)) || '<span class="mut">Keine Anschrift hinterlegt.</span>'}</p>` : ''}${h ? `<p>${stern(h)}${esc([h.name, h.funktion].filter(Boolean).join(' · '))}${h.daten[0] && h.daten[0].art !== 'E-Mail' ? ` · ${telLink(h.daten[0].wert)}` : ''}</p>` : ''}
      ${An.length ? `<ul class="schlicht kd-anlagen">${An.map(a => anlageZeile(a, { kid, jj })).join('')}</ul>` : '<p class="leer">Keine Anlagen.</p>'}</div>`; };
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › Kunde</p>
    <div id="kd-kopf"><div class="titelzeile"><h1>${seitenName(`${esc(k.name || '–')} <small class="mut">${esc(k.nr || '')}</small>`, { titel: k.name || '–', unter: ['Kunde', k.nr].filter(Boolean).join(' ') })}</h1><div class="knopfreihe st-knoepfe">${edA ? `<button class="b primaer" data-a="neueAnlage" data-kunde="${kid}">＋ Objekt / Anlage</button>` : ''}${ed ? `<button class="b" data-a="kundeBearb" data-id="${kid}" aria-label="Kunde bearbeiten">Bearbeiten</button>` : ''}${punkteMenue([darfZusammen() && F.kundeWaehlbar(k) && `<button type="button" data-a="kundeZusammen" data-id="${kid}">Mit anderem Kunden zusammenführen …</button>`, F.darfLoeschen('kunde') && `<button type="button" class="gefahr" data-a="kundeLoeschen" data-id="${kid}">Kunde löschen</button>`])}</div></div>
    ${k.zusammengefuehrt ? `<p class="hinweis" id="kd-zusammengefuehrt">Dieser Kunde wurde ${k.zusammengefuehrt.datum ? `am ${esc(de(k.zusammengefuehrt.datum))} ` : ''}${k.zusammengefuehrt.von ? `von ${esc(k.zusammengefuehrt.von)} ` : ''}in <a href="#/kunde/${esc(k.zusammengefuehrt.in)}">${esc(hol(k.zusammengefuehrt.in)?.name || 'einen anderen Kunden')}</a> zusammengeführt. Er ist ausgeblendet und bleibt nur für Verweise und Verlauf erhalten.</p>`
      : k.ausgeblendet ? `<p class="hinweis" id="kd-ausgeblendet">In der Klärungsliste ausgeblendet${k.ausgeblendet.behalten && hol(k.ausgeblendet.behalten) ? ` (behalten wurde <a href="#/kunde/${esc(k.ausgeblendet.behalten)}">${esc(hol(k.ausgeblendet.behalten).name)}</a>)` : ''}; seine Anlagen wurden gekündigt.</p>` : ''}
    ${k.zusammengefuehrt || k.ausgeblendet ? '' : F.ohneAnlage(kid) ? '<p class="hinweis" id="kd-ohne-anlage">Kunde ohne Anlage – in Übersicht und Suche nur mit „auch ohne Vertrag“ zu finden. Lege mit „＋ Objekt / Anlage“ eine Anlage an.</p>' : F.kundeSichtbar(kid) ? '' : `<p class="hinweis" id="kd-ohne-vertrag">Kunde ohne Wartungsvertrag – in der Übersicht nur mit dem Filter ${nurEhemalig(kid) ? '„Ehemalige Anlagen“' : '„Ohne Wartungsvertrag“'}, in der Suche nur mit „auch ohne Vertrag“ zu finden.</p>`}
    <div class="sk" id="kd-stand"><div class="sk-id"><div class="sk-z"><span class="marke blau">Hauptanschrift</span>${karteKnopf(adr, 'b mini')}</div><p>${esc(adr) || '<span class="mut">Keine Anschrift hinterlegt.</span>'}</p>
        ${k.telefon || k.email ? `<p class="sk-z links">${k.telefon ? telLink(k.telefon) : ''}${k.email ? mailLink(k.email) : ''}</p>` : ''}${k.notiz && !lang ? `<p class="notiz">${esc(k.notiz)}</p>` : ''}</div>
      ${kachel({ n: Obj.length, name: Obj.length === 1 ? 'Objekt' : 'Objekte', unter: esc(SS.aufteilung(Obj.map(g => g.rolle))), ziel: 'kd-objekte' })}
      ${kachel({ n: nAn, name: nAn === 1 ? 'Anlage' : 'Anlagen', unter: esc(SS.aufteilung(alleAn.map(a => F.typInfo(a.typ).kurz || F.typName(a.typ)))), ziel: 'kd-objekte' })}
      ${kachel({ n: AD.length + (adr ? 1 : 0), name: AD.length + (adr ? 1 : 0) === 1 ? 'Adresse' : 'Adressen', unter: esc([adr ? 'Haupt' : '', ...new Set(AD.map(x => String(x.art || '').replace(/s?adresse$/i, '')))].filter(Boolean).join(' · ')), ziel: AD.length || ed ? 'kd-adressen' : 'kd-stand' })}
      ${kachel({ n: KK.length + OK.length, name: 'Ansprechpartner', unter: `${KK.length} Kunde · ${OK.length} vor Ort`, ziel: 'kd-ansprech' })}
      ${kachel({ n: nMg, name: nMg === 1 ? 'Offener Mangel' : 'Offene Mängel', unter: nMg ? esc(mitMg.slice(0, 2).map(bez).join(' · ') + (mitMg.length > 2 ? ' · …' : '')) : 'keine', warn: nMg > 0, ...(mitMg.length === 1 ? { href: `#/anlage/${mitMg[0].id}/maengel` } : { ziel: 'kd-objekte' }) })}
      ${kachel({ n: AU.length, name: AU.length === 1 ? 'Offener Auftrag' : 'Offene Aufträge', unter: AU.length ? esc(AU.slice(0, 2).map(au => au.nummer || au.titel || 'Auftrag').join(' · ') + (AU.length > 2 ? ' · …' : '')) : 'keine', ...(AU.length ? { ziel: 'kd-auftraege' } : {}) })}
      ${kachel({ n: VA.filter(a => a.vertrag !== F.OHNE_VERTRAG).length, name: 'Verträge', unter: `an ${mehrzahl(nAn, 'Anlage', 'Anlagen')}`, ziel: 'kd-objekte' })}
      ${kachel({ name: 'Nächster Termin', unter: te ? `<span class="da">${esc(TZ.terminKurz(te))}${teA ? ' · ' + esc(bez(teA)) : ''}</span>` : 'keiner geplant', ...(te ? { href: `#/anlage/${te.anlage}/termine` } : {}) })}</div>
    ${k.notiz && lang ? `<p class="notiz">${esc(k.notiz)}</p>` : ''}${istHandy() ? '' : adressen}</div>
    ${VS.hinweisHtml(kid, ...G.map(g => g.o?.id))}
    <section class="karte ld-karte" id="kd-objekte"><div class="titelzeile"><h2>Objekte und Anlagen</h2>${edO ? '<button class="b klein" data-a="kdObjektVerbinden">Objekt verbinden</button>' : ''}</div>
      ${listeDetail('kd-objekte:' + kid, 'Objekte', [{ eintraege: G.map(g => { const n = g.An.reduce((s, a) => s + F.offeneMaengel(a.id).length, 0); return { k: (g.o?.id || '-') + ':' + g.rolle, titel: esc(g.o ? g.o.name || '–' : 'Ohne Objekt'), unter: esc(`${g.rolle} · ${mehrzahl(g.An.length, 'Anlage', 'Anlagen')}`), rechts: n ? `<span class="marke rot">${n} ${n === 1 ? 'Mangel' : 'Mängel'}</span>` : '', detail: objektDetail(g) }; }) }], 'Keine Objekte.')}</section>
    ${AU.length ? `<section class="karte" id="kd-auftraege"><h2>Offene Aufträge <span class="mut">(${AU.length})</span></h2><ul class="schlicht kd-liste">${AU.map(au => { const a = hol(F.auftragAnlagen(au)[0] || '');
      return `<li><span><a href="#/auftrag/${encodeURIComponent(au.id)}"><b>${esc([au.nummer, au.titel].filter(Boolean).join(' · ') || 'Auftrag')}</b></a><br><small class="mut">${esc([a ? a.bez || F.typName(a.typ) : '', au.datum ? de(au.datum) : '', au.status].filter(Boolean).join(' · '))}</small></span></li>`; }).join('')}</ul></section>` : ''}
    <section class="karte ld-karte" id="kd-ansprech"><div class="titelzeile"><h2>Ansprechpartner</h2>${kontaktNeuKnopf(kid, 'kunde')}</div>
      <div id="kd-kontakte">${listeDetail('kd-kontakte:' + kid, 'Ansprechpartner', [{ titel: 'Beim Kunden', leer: 'Noch keiner beim Kunden hinterlegt.', eintraege: KK.map(c => kontaktEintrag(c, 'kunde', k)) },
        { titel: 'Vor Ort an den Objekten', leer: 'Noch keiner an den Objekten hinterlegt.', eintraege: OK.map(({ c, o }) => kontaktEintrag(c, 'objekt', o, Obj.length > 1)) }], 'Noch keine Ansprechpartner. Sie sind im Auftrag auswählbar, zum Beispiel Projektleiter von Elektrofirmen.')}</div></section>
    ${istHandy() && adressen ? `<section><h2>Weitere Adressen</h2>${adressen}</section>` : ''}`;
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
    ['strasse', 'Straße und Hausnummer', 'text', { max: 120, pflicht: true, altleer: i >= 0 }], ['plz', 'PLZ', 'text', { max: 10, pflicht: true, altleer: i >= 0 }], ['ort', 'Ort', 'text', { max: 80, pflicht: true, altleer: i >= 0 }], ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 300 }]], w)}</div>`, {
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const x = lesen(d); if (i >= 0) L[i] = x; else L.push(x); VS.stammSpeichern('kunde', KID, { adressen: L }, { namen: { adressen: 'Weitere Adressen' } }); }
  });
  if (r === 'weg' && await frage('Adresse entfernen', 'Diese Adresse entfernen?', 'Entfernen')) { L.splice(i, 1); VS.stammSpeichern('kunde', KID, { adressen: L }, { namen: { adressen: 'Weitere Adressen' } }); }
  if (r) UI.neuZeichnen();
};
const datumZeile = (d = { art: 'Telefon', wert: '' }) => `<li><select aria-label="Art">${DATENARTEN.map(a => `<option ${a === d.art ? 'selected' : ''}>${a}</option>`).join('')}</select><input value="${esc(d.wert)}" aria-label="Wert" maxlength="120"><button type="button" class="b mini" data-a="kdDatumWeg" aria-label="Kontaktdatum entfernen">×</button></li>`;
A.kdKontakt = async el => {
  const kid = el.dataset.k || KID, k = hol(kid), L = [...(k.kontakte || [])], i = el.dataset.i === undefined ? -1 : +el.dataset.i, w = i >= 0 ? L[i] : {};
  const r = await dialog(i >= 0 ? 'Ansprechpartner bearbeiten' : 'Ansprechpartner', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true, max: 120 }], ['firma', 'Firma', 'text', { max: 120, platz: 'z. B. Elektrofirma' }],
    ['funktion', 'Funktion', 'text', { max: 120, platz: 'z. B. Projektleiter' }], ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 300 }]], { ...w, funktion: kontaktFunktion(w) })}</div>
    <h3>Kontaktdaten${optMarke()}</h3><ul class="schlicht kd-daten">${(w.daten || []).map(datumZeile).join('')}</ul><button type="button" class="b klein" data-a="kdDatumNeu">＋ Kontaktdaten</button>`, {
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => {
      pflicht(d); const x = lesen(d);
      x.daten = $$('.kd-daten li', d).map(li => ({ art: $('select', li).value, wert: $('input', li).value.trim() })).filter(z => z.wert);
      if (x.daten.some(z => z.art === 'E-Mail' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(z.wert))) throw new Error('Bitte eine gültige E-Mail-Adresse eintragen.');
      delete x.position; if (i >= 0) { const { position, ...alt } = L[i]; L[i] = { ...alt, ...x }; } else L.push(x); VS.stammSpeichern('kunde', kid, { kontakte: L }, { namen: { kontakte: 'Ansprechpartner' } });
    }
  });
  if (r === 'weg' && await frage('Ansprechpartner entfernen', 'Diesen Ansprechpartner entfernen?', 'Entfernen')) { L.splice(i, 1); VS.stammSpeichern('kunde', kid, { kontakte: L }, { namen: { kontakte: 'Ansprechpartner' } }); }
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
