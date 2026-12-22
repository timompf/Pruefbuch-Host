// BMA Servicebuch – Importübersicht (Spec 4.8, seit 1.6.0): Kacheln mit Zählern als Filter, Tabelle bzw. Karten mit festen Spalten
// (Status · Kunde · Objekt · ANr · Anlage · Vorhanden · Importiert · Abweichung · Aktion · Zuordnung), Rückfragen doppelte Anlagennummer,
// Kündigungsliste, Zusammenfassung/Ergebnis und Importprotokoll. Nur HTML aus Plan (kundenplan.js) und Zahlen (importaenderungen.js); Zustand
// und Aktionen liegen in kundenimport.js.
import { esc, mehrzahl, de } from './kern.js';
import { istSchmal } from './breite.js';
import { hol } from './speicher.js';
import * as F from './fach.js';

export const JE_SEITE = 300;
const ST = { neu: ['blau', 'neu'], geaendert: ['gelb', 'geändert'], vorhanden: ['grau', 'vorhanden'], doppelt: ['grau', 'doppelt'], fehler: ['rot', 'Fehler'], entfaellt: ['grau', 'entfällt'], klaerung: ['lila', 'Klärung'] };
export const STUFE = { fehler: '⛔', warnung: '⚠️', konflikt: '⚠️', info: 'ℹ️' };   // Zeichen je Meldungsstufe (auch kundenimport.js)
const zurueck = o => o.zuordnung?.stufe === 'klaerung';
const ENTSCHIEDEN = { zusammen: 'zusammengeführt', links: 'nur vorhanden behalten', rechts: 'nur Import übernommen', beide: 'beide behalten' };
/** Zeile eines schon entschiedenen Klärungsfalls mit gleichem Inhalt (Abschluss 1.6.0, Punkt 1d) */
export const entschiedenText = e => `bereits entschieden (${ENTSCHIEDEN[e.aktion] || e.aktion}${e.datum ? ', ' + de(String(e.datum).slice(0, 10)) : ''}${e.von ? ', ' + e.von : ''})`;
const kurz = o => F.KAT.typen[o.typ]?.kurz || o.typName || o.typ;   // Kurzzeichen des Anlagentyps (BMA, EMA …) für schmale Spalten
const schreibt = z => z.status === 'neu' || z.status === 'geaendert';
const kuendDatei = z => z.status !== 'fehler' && z.ob.some(o => o.diff.some(d => d.k === 'vertrag' && d.kuendigung));
const warnt = z => z.status !== 'fehler' && z.m.some(([s]) => s === 'warnung' || s === 'konflikt');
const KURZ = 120;   // lange Meldungen (Warnungen, Hinweise) in der Zeile gekürzt, ganz zum Aufklappen; Fehler und Konflikte immer ganz
const meldung = (s, x) => s === 'fehler' || s === 'konflikt' || x.length <= KURZ + 20 ? `<div class="${s}">${STUFE[s]} ${esc(x)}</div>`
  : `<details class="${s} lang"><summary>${STUFE[s]} ${esc(x.slice(0, x.lastIndexOf(' ', KURZ) > 60 ? x.lastIndexOf(' ', KURZ) : KURZ))} …</summary>${esc(x)}</details>`;

/** Kacheln (Spec 4.8): [Schlüssel, Beschriftung, Statusfarbe, Zähler(P, zahlen), Filter(z)] – Zähler aus der Änderungsliste, wo sie vom Plan abweichen */
export const KACHELN = [
  ['alle', 'Alle Zeilen', '', P => P.summe.zeilen, () => true],
  ['kundenNeu', 'Neue Kunden', 'blau', (P, n) => n.kundenNeu, z => !z.kundeDb && schreibt(z) && z.kunde.stufe !== 'klaerung'],
  ['kundenVorhanden', 'Vorhandene Kunden', 'grau', P => P.summe.kundenVorhanden, z => !!z.kundeDb && z.status !== 'fehler'],
  ['kundenGeaendert', 'Kunden mit Änderungen', 'gelb', (P, n) => n.kundenGeaendert, z => z.kdiff.length > 0 && z.status !== 'fehler'],
  // Punkt 11: Zähler = Zahl der Zeilen, die der Filter zeigt (nicht die Zahl der Fälle – ein Fall kann mehrere Zeilen haben)
  ['kundenKlaerung', 'Mögliche Kundendoppel (Klärung)', 'lila', P => P.zeilen.filter(z => z.kunde.stufe === 'klaerung').length, z => z.kunde.stufe === 'klaerung'],
  ['anlagenNeu', 'Neue Anlagen', 'blau', (P, n) => n.anlagenNeu, z => schreibt(z) && z.ob.some(o => !o.vorhanden && !o.doppelt && !zurueck(o))],
  ['anlagenVorhanden', 'Vorhandene Anlagen', 'grau', P => P.summe.anlagenVorhanden, z => z.status !== 'fehler' && z.status !== 'klaerung' && z.ob.some(o => o.vorhanden && !o.diff.length)],
  ['anlagenGeaendert', 'Anlagen mit Änderungen', 'gelb', (P, n) => n.anlagenGeaendert, z => z.status !== 'fehler' && z.ob.some(o => o.diff.some(d => d.ziel !== 'objekt'))],
  ['anlagenKlaerung', 'Mögliche Anlagendoppel (Klärung)', 'lila', P => P.zeilen.filter(z => z.status !== 'fehler' && z.kunde.stufe !== 'klaerung' && z.ob.some(o => !o.doppelt && zurueck(o))).length, z => z.status !== 'fehler' && z.kunde.stufe !== 'klaerung' && z.ob.some(o => !o.doppelt && zurueck(o))],
  ['anrDoppelt', 'Doppelte Anlagennummern', 'gelb', P => P.rueckfragen.length, z => z.status !== 'fehler' && z.ob.some(o => o.rueckfrage)],
  ['adrKonflikt', 'Anschriftenkonflikte', 'rot', P => P.zeilen.filter(z => z.m.some(([s]) => s === 'konflikt')).length, z => z.m.some(([s]) => s === 'konflikt')],
  ['reaktivierungen', 'Reaktivierungen', 'blau', (P, n) => n.reaktivierungen, z => z.status !== 'fehler' && z.ob.some(o => o.diff.some(d => d.k === 'reaktivieren'))],
  ['fehler', 'Fehler', 'rot', P => P.summe.fehler, z => z.status === 'fehler'],
  // Abschluss 1.6.0 (Punkt 4): Kündigungen laut Datei (vorgeschlagen, erst nach Bestätigung je Zeile) und angekreuzte Kündigungsvorschläge (vollständige Liste) getrennt
  ['kuendigungDatei', 'Kündigungen laut Datei (zu bestätigen)', 'dunkel', P => P.zeilen.filter(kuendDatei).reduce((s, z) => s + z.ob.filter(o => o.diff.some(d => d.k === 'vertrag' && d.kuendigung)).length, 0), kuendDatei],
  ['kuendigung', 'Kündigungsvorschläge angekreuzt', 'dunkel', (P, n) => n.kuendigungenVorschlag, () => false],
  ['warnungen', 'Mit Warnung', 'gelb', P => P.zeilen.filter(warnt).length, warnt]
];
export const filterVon = k => (KACHELN.find(x => x[0] === k) || KACHELN[0])[4];

export function kachelnHtml(P, zahlen, filter) {
  return `<div class="kacheln ki-kacheln" id="ki-kacheln" role="group" aria-label="Filter">${KACHELN.map(([k, t, f, n]) => { const z = n(P, zahlen);
    return `<button type="button" class="kachel${f ? ' st-' + f : ''}${z ? '' : ' null'}${filter === k ? ' aktiv' : ''}" data-a="kiKachel" data-f="${k}" aria-pressed="${filter === k}"><b>${z}</b><span>${t}</span></button>`; }).join('')}</div>`;
}

// Handlungsbedarf: Fehler · Klärung · Konflikt · Rückfrage · Warnung · geändert · neu · doppelt/entfällt · vorhanden
const rang = z => z.status === 'fehler' ? 0 : z.status === 'klaerung' ? 1 : z.m.some(([s]) => s === 'konflikt') ? 2 : z.ob.some(o => o.rueckfrage) ? 3 : z.m.some(([s]) => s === 'warnung') ? 4
  : z.status === 'geaendert' ? 5 : z.status === 'neu' ? 6 : z.status === 'vorhanden' ? 8 : 7;
const SORT = new WeakMap(), SUCH = new WeakMap();
export function sortiert(P) { if (!SORT.has(P)) SORT.set(P, [...P.zeilen].sort((a, b) => rang(a) - rang(b) || a.zeile - b.zeile)); return SORT.get(P); }
const suchText = z => { let t = SUCH.get(z); if (t === undefined) { t = [z.w.name, z.knr, ...(z.nrs || []), z.w.bez, z.objAdr?.ort, z.techniker, ...z.ob.flatMap(o => [o.anr, o.typName])].filter(Boolean).join(' ').toLocaleLowerCase('de'); SUCH.set(z, t); } return t; };
export const passtSuche = (z, s) => !s || s.split(/\s+/).every(w => suchText(z).includes(w));

const adr = a => esc(F.anschrift(a));
const zuordText = (stufe, ueber, grund) => stufe === 'sicher' ? `<span class="marke grau">sicher</span>${ueber ? ` <small class="mut">erkannt über ${esc(ueber)}</small>` : ''}`
  : stufe === 'klaerung' ? `<span class="marke lila">möglich</span> <small class="mut">${esc(grund || 'Klärung')}</small>` : '<span class="marke blau">neu</span>';
/** Gegenüberstellung einer Zeile: [{feld, alt, neu, art, key?, label?, marke?}] – je Zeile gleich viele Einträge in Vorhanden, Importiert und Abweichung */
function gegenueber(z) {
  const L = [], viele = z.ob.length > 1;
  for (const d of z.kdiff) L.push({ feld: d.feld, alt: d.alt, neu: d.neu, art: d.art, key: `${z.zeile}|kunde|${d.k}`, label: d.k === 'kname' ? 'Umbenennung' : `${d.feld} ${d.art === 'ergaenzt' ? 'ergänzt' : 'geändert'}` });
  if (z.kunde.stufe === 'klaerung') {
    const k = z.kunde.kandidaten.map(id => hol(id)).filter(Boolean);
    L.push({ feld: 'Kunde', alt: k.map(x => `${x.name}${x.nr ? ' (' + x.nr + ')' : ''}: ${F.anschrift(x) || 'ohne Anschrift'}`).join(' · '), neu: `${z.w.name}${z.knr ? ' (' + z.knr + ')' : ''}: ${F.anschrift(z.adr) || 'ohne Anschrift'}`, art: 'klaerung', label: z.kunde.entschieden ? `Klärung: ${entschiedenText(z.kunde.entschieden)}` : `Klärung: ${z.kunde.grund}` });
  }
  z.ob.forEach((o, i) => {
    const vor = viele ? `${o.typName}${o.anr ? ' ' + o.anr : ''} · ` : '';
    if (o.doppelt) { L.push({ feld: vor + 'Anlage', alt: '', neu: `doppelt (wie Zeile ${o.doppelt})`, art: 'gleich', label: 'nicht doppelt angelegt' }); return; }
    if (z.kunde.stufe === 'klaerung') { L.push({ feld: vor + 'Anlage', alt: '', neu: `${o.typName}${o.anr ? ', ' + o.anr : ''}`, art: 'klaerung' }); return; }   // Teil des Kunden-Klärungsfalls
    if (zurueck(o)) { L.push({ feld: vor + 'Anlage', alt: o.zuordnung.kandidaten.map(id => hol(id)).filter(Boolean).map(a => `${a.bez || F.typName(a.typ)} (${F.typName(a.typ)}${a.anr ? ', ' + a.anr : ''})`).join(' · '), neu: `${o.typName}${o.anr ? ', ' + o.anr : ''}`, art: 'klaerung', label: `Klärung: ${o.zuordnung.grund}` }); return; }
    if (!o.vorhanden) {
      if (z.status === 'entfaellt') return;   // (Kunden-Klärungsfall ist oben schon behandelt)
      L.push({ feld: vor + 'Neue Anlage', alt: '', neu: [`${o.typName}${o.anr ? ' ' + o.anr : ''}`, z.vertrag, z.techniker, z.intervall ? `${z.intervall} Monate` : ''].filter(Boolean).join(' · '), art: 'neu',
        label: z.status === 'fehler' ? 'nicht übernommen (Fehler)' : o.rueckfrage ? 'Anlagennummer gibt es schon' : 'wird angelegt' });
      for (const d of o.diff) if (d.ziel === 'objekt') L.push({ feld: vor + d.feld, alt: d.alt, neu: d.neu, art: d.art, key: `${z.zeile}|${i}|${d.k}`, label: `${d.feld} ${d.art === 'ergaenzt' ? 'ergänzt' : 'geändert'}` });   // vorhandenes Objekt der neuen Anlage
      return;
    }
    if (!o.diff.length) { const a = hol(o.dbId) || {}; L.push({ feld: vor + 'Anlage', alt: [a.bez || o.typName, a.vertrag].filter(Boolean).join(' · '), neu: 'unverändert', art: 'gleich' }); }
    const kuend = o.diff.some(d => d.k === 'vertrag' && d.kuendigung);
    for (const d of o.diff) {
      if (kuend && (d.k === 'soll' || d.k === 'intervall' || d.k === 'ehemalig')) { L.push({ feld: vor + d.feld, alt: d.alt, neu: d.k === 'soll' ? 'keine' : d.neu, art: 'kuendigung', label: 'mit der Kündigung (folgt dem Häkchen „Kündigung laut Datei“)' }); continue; }   // Quartale (immer aus) und Intervall gehören zur Kündigung laut Datei
      const label = d.k === 'reaktivieren' ? 'wieder unter Vertrag' : d.k === 'vertrag' && d.kuendigung ? 'Kündigung laut Datei – nur angehakt ausgeführt' : `${d.feld} ${d.art === 'ergaenzt' ? 'ergänzt' : 'geändert'}`;
      L.push({ feld: vor + d.feld, alt: d.alt, neu: d.neu, art: d.k === 'vertrag' && d.kuendigung ? 'kuendigung' : d.art, key: `${z.zeile}|${i}|${d.k}`, label, marke: d.k === 'vertrag' && d.kuendigung ? 'dunkel' : d.k === 'reaktivieren' ? 'blau' : '' });
    }
  });
  return L;
}

/** Lastenheft 16.12.2026 (G1): festes Raster – die Einträge einer Zeile stehen in Vorhanden, Importiert und Abweichung auf gleicher Höhe
 *  (je Index die größte Höhe der drei Spalten). Am Handy (Karten) liegen die Spalten untereinander: dann ohne Angleichen. */
export function dzAngleichen(w = document) {
  if (typeof window === 'undefined' || istSchmal()) return;
  // Erst alles zurücksetzen, dann alles messen, dann alles setzen (22.12.2026): im Wechsel berechnete der Browser das Layout für jeden Eintrag neu
  const R = [];
  for (const tr of w.querySelectorAll('table.k-imp tbody tr')) {
    const S = ['td.ki-vorh', 'td.ki-imp', 'td.ki-abw'].map(q => [...(tr.querySelector(q)?.querySelectorAll(':scope > .dz') || [])]);
    const n = Math.max(...S.map(x => x.length)); for (let i = 0; i < n; i++) R.push(S.map(x => x[i]).filter(Boolean));
  }
  for (const E of R) for (const e of E) e.style.minHeight = '';
  const H = R.map(E => Math.max(...E.map(e => e.getBoundingClientRect().height)));
  R.forEach((E, i) => E.forEach(e => { e.style.minHeight = H[i] + 'px'; }));
}
/** Eine Zeile der Übersicht. W = { aus:Set, aenderungAus:Set, kuendDatei:Set (bestätigte Kündigungen laut Datei), rueckfragen:{} } */
export function zeileHtml(z, W, P) {
  const [f, t] = ST[z.status] || ['grau', z.status], an = schreibt(z) && !W.aus.has(z.zeile), G = gegenueber(z);
  const konf = z.m.some(([s]) => s === 'konflikt'), rf = z.ob.filter(o => o.rueckfrage && z.status !== 'fehler');
  const mf = z.m.filter(([s]) => s !== 'info'), mi = z.status === 'klaerung' ? [] : z.m.filter(([s]) => s === 'info');   // zurückgestellt: keine „wird übernommen“-Hinweise
  const zeigeM = z.status === 'klaerung' ? mf.filter(([s, x]) => s !== 'warnung' || /^Zurückgestellt/.test(x) || !/übernommen|angelegt|verknüpft/.test(x)) : mf;
  const dz = (x, inhalt) => `<div class="dz${x.art ? ' ' + x.art : ''}">${inhalt}</div>`;
  const vorh = G.map(x => dz(x, `<small class="mut">${esc(x.feld)}</small>${x.alt ? `<span>${esc(x.alt)}</span>` : '<span class="mut">–</span>'}`)).join('');
  const imp = G.map(x => dz(x, `<small class="mut">${esc(x.feld)}</small>${x.art === 'gleich' ? `<span class="mut">${esc(x.neu)}</span>` : `<mark class="ki-diff ${x.art}">${esc(x.neu)}</mark>`}`)).join('');
  const an1 = x => x.art === 'kuendigung' ? !!W.kuendDatei?.has(x.key) && !W.aenderungAus.has(x.key) : !W.aenderungAus.has(x.key);   // Kündigung laut Datei: Standard nicht angehakt
  const abw = G.map(x => dz(x, x.key ? `<label class="check"><input type="checkbox" data-c="kiAend" data-k="${esc(x.key)}"${x.art === 'kuendigung' ? ' data-kd="1"' : ''} ${an1(x) ? 'checked' : ''} ${an ? '' : 'disabled'}> ${x.marke ? `<span class="marke ${x.marke}">${esc(x.label)}</span>` : esc(x.label)}</label>`
    : x.label ? `<span class="mut">${esc(x.label)}</span>` : '')).join('');
  const rfWahl = o => { const r = P.rueckfragen.find(x => x.schluessel === o.rueckfrage); if (!r) return ''; return rfSelect(r, W.rueckfragen[r.schluessel] || r.wahl, `Zeile ${z.zeile} Anlagennummer ${o.anr}`, true); };
  const aktion = z.status === 'fehler' ? '<span class="rot">nicht übernommen – bitte korrigieren</span>' : z.status === 'klaerung' ? (z.kunde.entschieden ? `<span class="mut ki-entschieden">${esc(entschiedenText(z.kunde.entschieden))} – nicht übernommen</span>` : 'Klärungsfall anlegen') : z.status === 'vorhanden' ? '<span class="mut">keine Änderung</span>'
    : z.status === 'doppelt' ? '<span class="mut">nicht doppelt anlegen</span>' : z.status === 'entfaellt' ? '<span class="mut">entfällt</span>'
    : `<select data-c="kiAus" data-z="${z.zeile}" aria-label="Zeile ${z.zeile}"><option value="ja" ${an ? 'selected' : ''}>${z.status === 'neu' ? (z.ob.some(o => o.vorhanden) ? 'anlegen und ändern' : 'anlegen') : 'ändern'}</option><option value="nein" ${an ? '' : 'selected'}>nicht übernehmen</option></select>`;
  const zuord = [`<div><small class="mut">Kunde</small> ${zuordText(z.kunde.stufe, z.kunde.erkanntUeber, z.kunde.grund)}</div>`,
    ...(z.kunde.stufe === 'klaerung' ? [] : z.ob.filter(o => !o.doppelt).map(o => `<div><small class="mut">${esc(kurz(o))}${o.anr ? ' ' + esc(o.anr) : ''}</small> ${zuordText(o.zuordnung?.stufe || 'neu', o.zuordnung?.erkanntUeber, o.zuordnung?.grund)}</div>`))].join('');
  const obMarke = o => `<span class="marke ${o.doppelt ? 'grau' : zurueck(o) ? 'lila' : o.vorhanden ? (o.diff.length ? 'gelb' : 'grau') : 'blau'}" title="${esc(o.typName)}">${esc(kurz(o))}${o.anr ? ' ' + esc(o.anr) : ''}${zurueck(o) && z.status !== 'klaerung' ? ' (zurückgestellt)' : ''}</span>`;
  return `<tr data-zeile="${z.zeile}" class="${z.status === 'fehler' ? 'warn' : ''}${an || !schreibt(z) ? '' : ' aus'}">
    <td class="ki-status"><span class="marke ${f}"${z.status === 'klaerung' ? ' title="zurückgestellt: Klärungsfall"' : ''}>${t}</span>${konf ? ' <span class="marke rot">Konflikt</span>' : ''}${rf.length ? ' <span class="marke gelb">Rückfrage</span>' : ''}${kuendDatei(z) ? ' <span class="marke dunkel nowrap">Kündigung laut Datei</span>' : ''}<br><small class="mut">Zeile ${z.zeile}</small>${z.status === 'klaerung' ? '<br><small class="mut">zurückgestellt</small>' : ''}</td>
    <td><b>${esc(z.w.name || '–')}</b><br><small class="mut">${esc(z.knr || '')}${z.kundeDb ? ' · vorhanden' : ''}</small></td>
    <td>${esc(z.w.bez || '')}<br><small class="mut">${adr(z.objAdr)}</small></td>
    <td>${z.ob.map(o => `<div>${esc(o.anr || '–')}</div>`).join('')}</td>
    <td>${z.ob.map(o => `<div>${obMarke(o)}<br><small class="mut">${esc(o.typName)}${o.vorhanden && hol(o.dbId)?.bez ? ' · ' + esc(hol(o.dbId).bez) : ''}</small></div>`).join('')}${z.techniker ? `<small class="mut">Techniker: ${esc(z.techniker)}</small>` : ''}</td>
    <td class="ki-vorh">${vorh}</td><td class="ki-imp">${imp}</td>
    <td class="ki-abw meld">${abw}${zeigeM.map(([s, x]) => meldung(s, x)).join('')}${mi.length ? `<details><summary>${mehrzahl(mi.length, 'Hinweis', 'Hinweise')}</summary>${mi.map(([, x]) => `<div class="mut">${esc(x)}</div>`).join('')}</details>` : ''}</td>
    <td class="ki-aktion">${aktion}${rf.map(o => `<div>${rfWahl(o)}</div>`).join('')}<div><button class="b mini" data-a="kiKorr" data-z="${z.zeile}">Korrigieren</button></div></td>
    <td class="ki-zuord">${zuord}</td></tr>`;
}
export const KOPF = ['Status', 'Kunde', 'Objekt', 'ANr', 'Anlage', 'Vorhanden', 'Importiert', 'Abweichung', 'Aktion', 'Zuordnung'];
export const tabelleHtml = (Z, W, P) => `<div class="tabelle-rahmen"><table class="liste k-imp"><thead><tr>${KOPF.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>
  ${Z.length ? Z.map(z => zeileHtml(z, W, P)).join('') : `<tr><td colspan="${KOPF.length}" class="leer">Keine Zeile passt zu Filter und Suche.</td></tr>`}</tbody></table></div>`;

const RF_TEXT = { zusaetzlich: 'zusätzliche Anlage (eigene Anlage mit derselben Nummer)', spaeter: 'später klären (Klärungsfall, Anlage nicht anlegen)', ohne_anr: 'ohne Anlagennummer zuordnen', anr_ergaenzen: 'Anlagennummer trotzdem ergänzen' };
const RF_KURZ = { zusaetzlich: 'zusätzlich', spaeter: 'später klären', ohne_anr: 'ohne Anl.-Nr.', anr_ergaenzen: 'Anl.-Nr. ergänzen' };
const rfSelect = (r, w, label, kurz = false) => `<select data-c="kiRf" data-s="${esc(r.schluessel)}" aria-label="${esc(label)}" title="${esc(RF_TEXT[w])}">${(r.fall === 'ergaenzen' ? ['ohne_anr', 'anr_ergaenzen'] : ['zusaetzlich', 'spaeter']).map(v => `<option value="${v}" ${w === v ? 'selected' : ''}>${(kurz ? RF_KURZ : RF_TEXT)[v]}</option>`).join('')}</select>`;
const seiteA = (a, quelle) => `<div><small class="mut">Kunde:</small> ${esc(a.kunde || '–')}</div><div><small class="mut">Objekt:</small> ${esc(a.objekt || '–')}</div><div><small class="mut">Anlage:</small> ${esc(a.bez || '–')} (${esc(F.typName(a.typ))})</div><div><small class="mut">Anl.-Nr.:</small> ${esc(a.anr || '–')}</div>${quelle ? `<small class="mut">${esc(quelle)}</small>` : ''}`;
/** Rückfragen doppelte Anlagennummer (beide Arten) mit Vorhanden, Importiert, Unterschieden und Wahl */
export function rueckfragenHtml(P, wahl) {
  if (!P.rueckfragen.length) return '';
  return `<div class="karte" id="ki-rueckfragen"><h2>Doppelte Anlagennummern <span class="mut">(${P.rueckfragen.length})</span></h2>
    <p class="mut">Nie zusammengeführt. „Neu“: Die Anlage würde mit einer schon vergebenen Nummer angelegt. „Ergänzen“: Die Anlage ist zugeordnet, ihre Nummer aus der Datei gehört im Bestand einer anderen Anlage.</p>
    <div class="tabelle-rahmen"><table class="liste k-rf"><thead><tr><th>Zeile</th><th>Vorhanden</th><th>Importiert</th><th>Unterschiede</th><th>Entscheidung</th></tr></thead><tbody>
    ${P.rueckfragen.map(r => `<tr data-rf="${esc(r.schluessel)}" data-zeile="${r.zeile}"><td>Zeile ${r.zeile}<br><span class="marke gelb nowrap">${r.fall === 'ergaenzen' ? 'ergänzen' : 'neu'}</span></td>
      <td>${seiteA(r.vorhanden, r.quelle === 'datei' ? `Zeile ${r.vorhanden.zeile} dieser Datei` : 'im Bestand')}</td><td>${seiteA(r.importiert, `Zeile ${r.zeile}`)}</td>
      <td>${r.unterschiede.length ? `<ul class="schlicht">${r.unterschiede.map(u => `<li>${esc(u)}</li>`).join('')}</ul>` : '<span class="mut">keine</span>'}</td>
      <td>${rfSelect(r, wahl[r.schluessel] || r.wahl, `Rückfrage Zeile ${r.zeile}`)}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/** Kündigungsliste (Spec 4.6): nur mit „vollständig“, Standard ohne Haken; Hinweis bei Fehlerzeilen; nur per Hinweis „ähnlicher Kunde“ verbundene markiert */
export function kuendigungHtml(P, gewaehlt, vollstaendig) {
  if (!vollstaendig) return P.nichtInListe ? `<p class="hinweis" id="ki-nicht-in-liste">ℹ️ nicht in dieser Liste: ${P.nichtInListe} <small class="mut">(vorhandene Anlagen mit Vertrag; zur Kündigung nur bei vollständiger Liste)</small></p>` : '';
  // Runde 5 (I-2): mögliche Doppel (gleiche ANr/gleichnamiges Objekt in dieser Liste) – sichtbar, ohne Ankreuzfeld, nicht vorgeschlagen
  const nv = P.nichtVorgeschlagen || [];
  const nvHtml = nv.length ? `<div class="karte" id="ki-nicht-vorgeschlagen"><h2>Nicht vorgeschlagen – mögliches Doppel <span class="mut">(${nv.length})</span></h2>
    <p class="mut">Diese bisherigen Anlagen fehlen in der Liste, gehören aber möglicherweise zu einer Anlage dieser Liste. Sie werden nicht zur Kündigung vorgeschlagen; bitte prüfen und ggf. von Hand kündigen.</p>
    <div class="tabelle-rahmen"><table class="liste eng k-kuend-nv"><thead><tr><th>Kunde</th><th>Objekt</th><th>ANr</th><th>Typ</th><th>Grund</th></tr></thead><tbody>${nv.map(a => `<tr><td>${esc(a.kunde)}</td><td>${esc(a.objekt)}</td><td>${esc(a.anr || '–')}</td><td>${esc(F.typName(a.typ))}</td><td><small>${esc(a.grund)}</small></td></tr>`).join('')}</tbody></table></div></div>` : '';
  if (!P.kuendigen.length) return (nv.length ? '' : '<p class="mut" id="ki-kuendigen-leer">Vollständige Liste: Es fehlen keine bisherigen Anlagen mit Vertrag.</p>') + nvHtml;
  const gruppe = (t, L) => L.length ? `<tr><th colspan="6">${t}</th></tr>${L.map(a => `<tr><td><input type="checkbox" data-c="kiKuend" data-id="${esc(a.id)}" ${gewaehlt.has(a.id) ? 'checked' : ''} aria-label="${esc(a.kunde)} ${esc(a.anr)} kündigen"></td>
    <td>${esc(a.kunde)}${(a.aehnlich || []).length ? `<br><span class="marke gelb">ähnlicher Kunde in der Datei</span> <small>${a.aehnlich.map(n => `„${esc(n)}“`).join(', ')}</small>` : ''}</td><td>${esc(a.objekt)}</td><td>${esc(a.anr || '–')}</td>
    <td>${esc(F.typName(a.typ))}${a.bez ? `<br><small class="mut">${esc(a.bez)}</small>` : ''}</td><td>${esc(a.vertrag || '–')}</td></tr>`).join('')}` : '';
  return `<div class="karte" id="ki-kuendigen"><h2>Zur Kündigung vorgeschlagen <span class="mut">(${P.kuendigen.length})</span></h2>
    ${P.summe.fehler ? `<p class="hinweis" id="ki-fehlerhinweis">⚠️ ${mehrzahl(P.summe.fehler, 'Zeile mit Fehlern', 'Zeilen mit Fehlern')} – zugehörige Anlagen könnten fälschlich vorgeschlagen werden. Bitte die Fehler zuerst beheben.</p>` : ''}
    <p>In der neuen Kundenliste fehlen folgende bisherige Anlagen. Sollen sie auf gekündigt (Kein Wartungsvertrag) gesetzt werden?</p>
    <p class="mut">Nur angekreuzte Anlagen werden gekündigt (Vertrag „Kein Wartungsvertrag“, keine Wartungsquartale; der bisherige Vertrag wird gemerkt). Protokolle und Verlauf bleiben erhalten.</p>
    <div class="knopfreihe links"><button class="b klein" data-a="kiKuendAlle">alle</button><button class="b klein" data-a="kiKuendKeine">keine</button><small class="mut">${gewaehlt.size ? `${gewaehlt.size} angekreuzt` : 'nichts angekreuzt'}</small></div>
    <div class="tabelle-rahmen"><table class="liste eng k-kuend"><thead><tr><th></th><th>Kunde</th><th>Objekt</th><th>ANr</th><th>Typ</th><th>Vertrag</th></tr></thead><tbody>
    ${gruppe('Kunden ohne Zeile in der Datei', P.kuendigen.filter(a => !a.kundeInListe))}${gruppe('Kunden in der Datei', P.kuendigen.filter(a => a.kundeInListe))}</tbody></table></div></div>${nvHtml}`;
}

/** Zahlen je Aktion (Zusammenfassung vor und Ergebnis nach der Übernahme, gleiche Zeilen) */
export const AKTIONEN = [['kundenNeu', 'Neue Kunden'], ['kundenGeaendert', 'Kunden ergänzt/geändert'], ['kundenUmbenannt', 'davon umbenannt'], ['objekteNeu', 'Neue Objekte'], ['objekteGeaendert', 'Objekte ergänzt/geändert'],
  ['anlagenNeu', 'Neue Anlagen'], ['anlagenGeaendert', 'Anlagen ergänzt/geändert'], ['reaktivierungen', 'Anlagen wieder unter Vertrag'], ['kuendigungenDatei', 'Kündigungen laut Datei (bestätigt)'], ['kuendigungenVorschlag', 'Angekreuzte Kündigungsvorschläge (vollständige Liste)'],
  ['klaerungenNeu', 'Neue Klärungsfälle'], ['klaerungenAktualisiert', 'Offene Klärungsfälle aktualisiert'], ['klaerungenWiederOffen', 'Entschiedene Klärungsfälle wieder offen (andere Daten)'], ['typen', 'Eigene Anlagentypen']];
export const NICHT = [['fehler', 'Zeilen mit Fehler (nicht übernommen)'], ['aus', 'Zeilen abgewählt'], ['klaerung', 'Zeilen zurückgestellt (Klärung)']];
export function zahlenHtml(n, nicht = null, id = '') {
  const zeile = ([k, t]) => `<tr data-z="${k}" class="${n[k] || nicht?.[k] ? '' : 'null'}"><td>${t}</td><td class="zahl">${n[k] ?? nicht?.[k] ?? 0}</td></tr>`;
  return `<table class="liste eng k-zahlen breit"${id ? ` id="${id}"` : ''}><thead><tr><th>Aktion</th><th>Anzahl</th></tr></thead><tbody>${AKTIONEN.map(zeile).join('')}${nicht ? NICHT.map(([k, t]) => zeile([k, t])).join('') : ''}</tbody></table>`;
}

/** Importprotokoll (einstellung „importlog“): letzte Importe */
export function protokollHtml(offen = false) {
  const L = (hol('importlog')?.liste || []).slice(-10).reverse();
  if (!L.length) return '';
  const kurz = z => [...AKTIONEN, ['kuendigungen', 'Anlagen gekündigt']].filter(([k]) => z?.[k]).map(([k, t]) => `${t}: ${z[k]}`).join(' · ') || 'keine Änderungen';   // „kuendigungen“: Einträge vor der Aufteilung
  return `<details class="karte" id="ki-protokoll"${offen ? ' open' : ''}><summary>Letzte Importe <span class="mut">(${L.length})</span></summary><div class="tabelle-rahmen"><table class="liste eng k-log"><thead><tr><th>Datum</th><th>Datei</th><th>Von</th><th>Ergebnis</th></tr></thead><tbody>
    ${L.map(x => `<tr><td>${esc(de(String(x.datum || '').replace('T', ' ').slice(0, 16)))}</td><td>${esc(x.datei || '–')}</td><td>${esc(x.von || '')}</td><td><small>${esc(kurz(x.zahlen))}</small></td></tr>`).join('')}</tbody></table></div></details>`;
}
if (typeof window !== 'undefined') { let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (document.querySelector('table.k-imp')) { for (const e of document.querySelectorAll('table.k-imp .dz')) e.style.minHeight = ''; dzAngleichen(document); } }, 150); }); }   // G1: nach Breitenwechsel neu angleichen
