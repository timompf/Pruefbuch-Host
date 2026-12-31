// BMA Servicebuch – Dokumentation (seit 1.7.0, Spec 5): Dokumente aus den Daten erzeugen, aus Vorlagen einlesen oder aus Blöcken neu
// erstellen, im Programm bearbeiten, unterschreiben (Strichdaten), fertigstellen (PDF an der Anlage, nicht bearbeitbar).
import { A, UI, $, $$, esc, de, heute, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast, blobB64, dateiWahl, combobox } from './kern.js';
import { anleitungLink } from './wiki.js';
import * as RA from './rahmen.js';
import { S, hol, liste, speichere, loesche, api, dateiAblegen, dateienListe } from './speicher.js';
import * as F from './fach.js';
import { PROTOKOLL_ARTEN } from './loeschregeln.js';
import * as LO from './loeschen.js';
import * as D from './dokument.js';
import * as G from './signatur.js';
import * as DS from './dokstand.js';
import * as DK from './dokkopf.js';
import { teilnehmerQuelle } from './ringquelle.js';
import { tnMitFeld } from './blockschaltbild.js';
import * as LS from './lautsprecher.js';
import { listeEntwurf } from './ibnanlage.js';
import * as ZA from './zentralenart.js';
import { folgenHtml } from './folgen.js';

let DID = '';
/** Dokument erzeugen; ergänzt für das Geräteverzeichnis (Liste vom 14.12.2026, D2) Typliste, Teilnehmer (Ringliste, sonst leer), Netzteile, Meldertyp-Namen */
export function dokAus(art, a, entwurf, p, c = {}) {
  if (art !== 'geraete') return D.dokumentAusDaten(art, a, entwurf, p, c);
  const rd = ringDaten(a, p, null);   // Ringliste: dieser Inbetriebnahme, der Anlage oder einer früheren
  return D.dokumentAusDaten(art, a, entwurf, p, { ...c, katalogGeraete: F.GERAETETYPEN, eigeneGeraete: F.eigeneGeraetetypen(), teilnehmer: rd.quelle === 'gruppen' ? [] : rd.T,   // nur echte Importlisten: aus Meldegruppen abgeleitete Teilnehmer haben keinen Gerätetyp
     netz: p ? listeEntwurf(p, 'netz', a) : a.netz || [], melderName: F.melderTypName });
}
/** Ringlisten (Felder tn_…) einer Inbetriebnahme, flach */
// P1.11: Teilnehmer tragen ihr Feld (_feld), damit die Zeichnung die Ringe so nennt wie die Ringliste (Verweis Netzteil → Modul)
const tnVon = p => tnMitFeld(Object.entries(p || {}).filter(([k, v]) => k.startsWith('tn_') && Array.isArray(v)).sort(([x], [y]) => x.localeCompare(y, 'de', { numeric: true })).map(([feld, liste]) => ({ feld, liste })));
/** Teilnehmer für das Blockschaltbild Ringe (Rückmeldung 13.12.2026): Ringliste der Inbetriebnahme, des Melderimports an der Anlage,
 *  einer früheren Inbetriebnahme – sonst aus den Meldegruppen (Primärleitung). → teilnehmerQuelle() */
export function ringDaten(a, p = null, entwurf = null) {
  if (a.typ === 'SAA') { const T = LS.teilnehmerLs(p ? listeEntwurf(p, 's' + LS.LISTE, a).filter(x => !x.entfernen) : a.geraete?.[LS.LISTE]);   // Lautsprecherlinien statt Ringe (29.12.2026)
    return T.length ? { T, quelle: 'lautsprecher', text: 'aus dem Lautsprecherverzeichnis', grund: '' } : { T, quelle: '', text: '', grund: 'Noch keine Lautsprecherlinien mit Lautsprechern oder Anzahl erfasst.' }; }
  const frueher = liste('pruefung', x => x.anlage === a.id && x.id !== p?.id && F.ibnArt(x.art) && x.status !== 'abgebrochen').sort((x, y) => String(y.datum || '').localeCompare(String(x.datum || ''))).map(tnVon).find(L => L.length) || [];
  return teilnehmerQuelle({ ibn: tnVon(p), anlage: a.teilnehmer || [], frueher, gruppen: entwurf ? Object.values(entwurf.gruppen || {}) : a.gruppen || [] });
}
/** Adresse eines Dokuments mit Herkunft (?zurueck=): „Zurück“ führt zur Stelle, von der aus geöffnet wurde. Aus einem Dokument heraus (Neuer Stand) bleibt dessen Herkunft. */
export function dokLink(id, hash = location.hash) {
  let von = RA.herkunftLesen(hash);       // im Dokument: dessen Herkunft (ohne URLSearchParams, das &, / und + verfälscht; Liste 15.12.2026)
  if (!/^#\/dokument\//.test(hash)) { von = hash; try { von = decodeURIComponent(hash); } catch (e) { /* fehlerhaftes % in der Adresse: unverändert lassen */ } }
  return /^#\/(anlage|ibn|pruefung|auftrag)\//.test(von) ? RA.herkunftAnhaengen(id, von) : `#/dokument/${id}`;
}
export const dokumenteVon = (aid, pid = '') => liste('dokument', d => d.anlage === aid && (!pid || d.pruefung === pid)).sort((a, b) => String(b.zeit).localeCompare(String(a.zeit)));
/** Kopfdaten aus Kunde, Objekt, Anlage und Auftrag */
export function kopfVon(a, auftrag = null, art = '') {
  const o = F.objektVon(a), k = F.dokumentKunde({ art, anlage: a, auftrag });
  return { kunde: k?.name || '', kundeAdresse: F.anschrift(k), objekt: o?.name || a?.bez || '', objektAdresse: F.anschrift(o), kundenNr: k?.nr || '', auftragsNr: auftrag?.nummer || '' };
}
// ---------------------------------------------------------------- Lastenheft 16.12.2026 (2.6, E): Siegel, Unterschrift je Rolle (us_<schlüssel>), Nachholen, PDF ersetzen
/** Protokolle: Fertigstellen fragt nach der Unterschrift; Verzeichnisse, Steuermatrix, Blockschaltbild und Pläne nicht */
export { PROTOKOLL_ARTEN };
const rollenDes = d => [...new Set((d.bloecke || []).filter(b => b.art === 'unterschrift').flatMap(b => b.rollen || ['Errichter', 'Betreiber']))];
export const istProtokoll = d => PROTOKOLL_ARTEN.includes(d.art) || (d.art === 'frei' && rollenDes(d).length > 0);
/** Feldschlüssel je Rolle: us_errichter, us_betreiber … */
export const rolleSchluessel = G.rolleSchluessel;
/** Unterschriften (neu) mit Gültigkeit: [{ rolle, schluessel, s, gueltig }] */
export const usListe = d => Object.entries(d || {}).filter(([k, v]) => k.startsWith('us_') && v && !v.weg)
  .map(([k, v]) => ({ rolle: v.rolle || k.slice(3), schluessel: k, s: v, gueltig: G.unterschriftGueltig(v, d.siegel, G.dokInhalt(d)) }));
/** Inhalt, über den eine Unterschrift gebunden wird (ohne Unterschriften selbst) */
const inhalt = d => ({ id: d.id, titel: d.titel, kopf: d.kopf, bloecke: d.bloecke });
let LOGO = null;
async function logoLaden() {
  if (LOGO !== null) return LOGO;
  try { const L = (await dateienListe(null, 'vorlage:logo')).liste || []; const f = L[L.length - 1]; if (!f) return (LOGO = ''); const b = await api('dateien/' + encodeURIComponent(f.id), { antwort: 'blob' }); LOGO = `data:${f.endung === 'svg' ? 'image/svg+xml' : 'image/png'};base64,${await blobB64(b)}`; }
  catch (e) { LOGO = ''; }
  return LOGO;
}
export const logoVergessen = () => { LOGO = null; };
/** HTML eines Dokuments; o.ohneUnterschrift: Ausdruck ohne Unterschrift */
export async function dokHtml(d, o = {}) {
  const U = {}; for (const [r, s] of Object.entries(d.unterschriften || {})) U[r] = { name: s.name, ts: s.ts, svg: G.signaturSvg(s.striche, 300, 100) };
  for (const x of usListe(d)) if (x.gueltig) U[x.rolle] = { name: x.s.name, ts: x.s.ts, svg: G.signaturSvg(x.s.striche, 300, 100) };   // 16.12.2026 (2.6): nur gültige, an das Siegel gebundene
  return D.dokumentHtml({ titel: d.titel, kopf: d.kopf, bloecke: d.bloecke, fertig: d.fertig, rev: d.rev, revisionen: d.revisionen, logo: await logoLaden(), unterschriften: U, ohneUnterschrift: !!o.ohneUnterschrift }, { druckdatum: heute() });
}

/** Reiter „Dokumentation“ (IBN) bzw. Dokumente an der Anlage */
/** auftrag (Vorgabe 19.12.2026, 22:23): Kennung des Auftrags, in dessen Schritt „Dokumentation“ erstellt wird – neue Dokumente gehören dann zu ihm;
 *  ohneListe: nur die Knöpfe zum Erstellen (die Liste der Dokumente des Auftrags zeichnet der Auftrag selbst) */
export function dokListe(el, a, { p = null, daten = p, kontext = null, auftrag = '', ohneListe = false } = {}) {   // daten: Vorgang, aus dem die Daten stammen (an der Anlage: letzte Inbetriebnahme)
  const L = dokumenteVon(a.id, p?.id || ''), ed = F.darf(1);
  el.innerHTML = `<div class="titelzeile"><h2>${ohneListe ? 'Dokument erstellen' : 'Dokumentation'}</h2>${anleitungLink('bedienung-dokumente')}<div class="knopfreihe">${ed ? '<button class="b" data-a="dkNeu">＋ Neu aus Blöcken</button><button class="b" data-a="dkVorlage">Vorlage einlesen (Word/Excel)</button><button class="b" data-a="dkBuildWatch" title="Strangschema einlesen, das BuildWatch als Datei gespeichert hat">Blockschaltbild einlesen (BuildWatch)</button>' : ''}</div></div>
    ${ed && kontext ? (() => { const info = quellenInfo(a, daten, kontext(), p), knopf = (k, n, aktion = 'dkErzeugen', extra = '') => { const q = DS.quellen(k, info); return `<button class="b klein" data-a="${aktion}" data-art="${k}"${extra} ${q.ok ? '' : `disabled title="${esc(q.grund)}"`}>${esc(n)}</button>`; };
      return `<div class="karte"><div class="titelzeile"><h3>Aus den Daten erzeugen</h3><button class="b primaer klein" data-a="dkAlle">Anlagendokumentation erstellen</button></div>
      <div class="knopfreihe" id="dk-erzeugen">${Object.entries(D.ARTEN).filter(([k]) => !['frei', 'blockschaltbild', 'pruefprotokoll'].includes(k)).map(([k, n]) => knopf(k, n)).join('')}</div><div class="knopfreihe" id="dk-bsb"><button class="b klein" data-a="dkBsb" data-art="zentrale">Blockschaltbild Zentrale/Peripherie</button><button class="b klein" data-a="dkBsb" data-art="ringe" ${info.ringe ? `title="${esc(info.ringeText)}"` : `disabled title="${esc(info.ringeGrund)}"`}>${esc(ringBild(a))}</button><button class="b klein" data-a="dkBsb" data-art="netzwerk">Blockschaltbild Netzwerk</button><button class="b klein" data-a="dkBsb" data-art="bedienteile">Blockschaltbild Bedienteile</button></div>
      ${Object.entries(D.ARTEN).filter(([k]) => !['frei', 'blockschaltbild', 'pruefprotokoll'].includes(k) && !DS.quellen(k, info).ok).length ? `<p class="mut klein" id="dk-fehlt">Noch ohne Daten: ${Object.entries(D.ARTEN).filter(([k]) => !['frei', 'blockschaltbild', 'pruefprotokoll'].includes(k) && !DS.quellen(k, info).ok).map(([k, n]) => `${esc(n)} (${esc(DS.quellen(k, info).grund)})`).join(' · ')}</p>` : ''}
      <p class="mut klein" id="dk-hinweis">${p ? 'Meldegruppen- und Geräteverzeichnis entstehen aus dem Entwurf (Bestand + neu).' : `Aus den Daten der Anlage${daten ? ` und der letzten Inbetriebnahme vom ${esc(de(daten.datum))}` : ''}.`}${info.ringe ? '' : ` ${esc(ringBild(a))}: ${esc(info.ringeGrund)}.`}</p></div>`; })() : ''}
    ${ohneListe ? '' : L.length ? `<table class="liste" id="dk-liste"><thead><tr><th>Dokument</th><th>Revision</th><th>Stand</th><th></th></tr></thead><tbody>${DS.standListe(L).map(({ neuester: d, frueher, doppelt }) => `<tr data-reihe="${esc(d.reihe || d.id)}"><td><a href="${esc(dokLink(d.id))}">${esc(d.titel)}</a>${doppelt ? ' <span class="marke rot" title="Zwei Stände derselben Revision (offline gleichzeitig angelegt)">doppelt – einen löschen</span>' : ''}
      ${frueher.length ? `<details class="dk-frueher"><summary class="mut klein">frühere Stände (${frueher.length})</summary><ul class="schlicht">${frueher.map(x => `<li><a href="${esc(dokLink(x.id))}">${esc(DS.revText(x.rev) || 'Erstausgabe')}</a> ${standMarke(x)}</li>`).join('')}</ul></details>` : ''}</td>
      <td>${esc(DS.revText(d.rev) || '–')}</td><td>${standMarke(d)}</td><td>${d.pdf ? `<button class="b mini" data-a="dkPdfAnsehen" data-id="${esc(d.pdf)}">PDF</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="leer">Noch keine Dokumente.</p>'}`;
  DOK_KONTEXT = { a, p, daten, kontext, auftrag };
}
const ringBild = a => a.typ === 'SAA' ? 'Blockschaltbild Lautsprecherlinien' : 'Blockschaltbild Ringe';
let DOK_KONTEXT = {};
/** Felder für ein neues Dokument, das im Schritt „Dokumentation“ eines Auftrags entsteht */
const auLink = () => (DOK_KONTEXT.auftrag ? { auftrag: DOK_KONTEXT.auftrag } : {});
const standMarke = d => { const st = G.dokStand(d);   // 16.12.2026 (2.6): Siegel und Unterschriften je Rolle
  if (st === 'ungueltig') return '<span class="marke rot">Unterschrift ungültig</span>';
  if (st === 'teilweise') return `<span class="marke blau">fertig ${de(d.fertig || '')}, Unterschrift ausstehend</span>`;
  return d.fertig ? `<span class="marke gruen">fertig ${de(d.fertig)}</span>` : Object.keys(d.unterschriften || {}).length ? '<span class="marke blau">unterschrieben</span>' : '<span class="marke gelb">in Bearbeitung</span>'; };
/** Datenlage für die Knöpfe (1.9.0, B9): Meldergruppen, Steuerungen, IBN, Messpunkte, Phasen des Auftrags, offene Mängel */
function quellenInfo(a, p, c = {}, besitzer = p) {
  const au = F.echterAuftrag(p), E = liste('einsatz', e => au ? e.auftrag === au : e.anlage === a.id);   // wie die Quelle des Übergabeberichts: Phasen des Auftrags, ohne Auftrag die Einsätze der Anlage
  const rd = ringDaten(a, besitzer, besitzer ? c.entwurf : null);
  return { ringe: rd.T.length > 0, ringeText: rd.text, ringeGrund: rd.grund, gruppen: Object.keys(c.entwurf?.gruppen || {}).length || F.gruppenVon(a).length, steuer: (a.steuer || []).length + (c.steuer || []).length, ibn: !!p && F.ibnArt(p.art),
    messpunkte: (c.messpunkte || []).length, uebergabe: E.some(e => e.art === 'uebergabe'), unterweisung: E.some(e => e.art === 'unterweisung'), abnahme: E.some(e => e.art === 'abnahme' || e.art === 'sv'),
    maengel: liste('mangel', m => m.anlage === a.id && F.istOffen(m)).length };
}
A.dkErzeugen = el => {
  const { a, p, daten, kontext } = DOK_KONTEXT, c = kontext();
  const d = dokAus(el.dataset.art, a, c.entwurf, daten, c);
  const id = speichere('dokument', null, { anlage: a.id, pruefung: p?.id || '', ...auLink(), ...d, zeit: jetztIso(), von: S.benutzer.name });
  location.hash = dokLink(id);
};
/** „Anlagendokumentation erstellen“ (B7): alle Dokumente mit Daten in einem Zug; nicht fertiggestellte Entwürfe werden aktualisiert, fertige und unterschriebene bleiben */
A.dkAlle = async () => {
  const { a, p, daten, kontext } = DOK_KONTEXT, c = kontext(), info = quellenInfo(a, daten, c, p), L = dokumenteVon(a.id, p?.id || ''), neu = [], akt = [], fehlt = [];
  const ARTEN = Object.keys(D.ARTEN).filter(k => !['frei', 'blockschaltbild', 'pruefprotokoll'].includes(k));
  const neuesteVon = k => DS.standListe(L.filter(d => d.art === k))[0]?.neuester;
  const hand = ARTEN.map(k => [k, neuesteVon(k)]).filter(([k, st]) => st?.vonHand && !st.fertig && !Object.keys(st.unterschriften || {}).length && DS.quellen(k, info).ok);
  let behalten = false;
  if (hand.length) {
    const w = await dialog('Von Hand geänderte Entwürfe', `<p>Diese Entwürfe wurden von Hand geändert: <b>${esc(hand.map(([k]) => D.ARTEN[k]).join(', '))}</b>. Aus den Daten neu erzeugen und die Änderungen überschreiben?</p>`,
      { knoepfe: '<button class="b" value="behalten" data-wahl="behalten">Behalten</button><button class="b primaer" value="ueberschreiben" data-wahl="ueberschreiben">Überschreiben</button>' });
    if (!w) return;
    behalten = w === 'behalten';
  }
  for (const k of ARTEN) {
    const q = DS.quellen(k, info); if (!q.ok) { fehlt.push(`${D.ARTEN[k]}: ${q.grund}`); continue; }
    const st = DS.standListe(L.filter(d => d.art === k))[0]?.neuester, d = dokAus(k, a, c.entwurf, daten, c);
    if (st && (st.fertig || Object.keys(st.unterschriften || {}).length)) continue;
    if (st && st.vonHand && behalten) continue;
    if (st) { speichere('dokument', st.id, { kopf: d.kopf, bloecke: st.handfolge ? D.handfolgeUebernehmen(st.bloecke, d.bloecke) : d.bloecke, zeit: jetztIso(), vonHand: null }); akt.push(D.ARTEN[k]); }   // 2.5 D3/D4: Handreihenfolge bleibt
    else { speichere('dokument', null, { anlage: a.id, pruefung: p?.id || '', ...auLink(), ...d, zeit: jetztIso(), von: S.benutzer.name }); neu.push(D.ARTEN[k]); }
  }
  await dialog('Anlagendokumentation', `<p>${neu.length ? `Neu angelegt: ${esc(neu.join(', '))}.` : 'Nichts neu angelegt.'}${akt.length ? ` Aktualisiert: ${esc(akt.join(', '))}.` : ''}</p>${fehlt.length ? `<p class="mut">Ohne Daten:</p><ul>${fehlt.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}`, { knoepfe: '<button class="b primaer" value="ok">OK</button>' });
  UI.neuZeichnen();
};
A.dkNeu = async () => {
  const { a, p } = DOK_KONTEXT;
  const t = await dialog('Neues Dokument', felder([['titel', 'Titel', 'text', { pflicht: true, max: 120 }]], {}, 'dn-'), { okText: 'Anlegen', beiOk: d => { pflicht(d); return lesen(d).titel; } });
  if (!t) return;
  const au = p?.auftrag && hol(p.auftrag);
  const id = speichere('dokument', null, { anlage: a.id, pruefung: p?.id || '', ...auLink(), art: 'frei', titel: t, kopf: kopfVon(a, au), bloecke: [{ art: 'kopfdaten' }], zeit: jetztIso(), von: S.benutzer.name });
  location.hash = dokLink(id);
};
A.dkVorlage = async () => {
  const { a, p } = DOK_KONTEXT, f = await dateiWahl('.docx,.xlsx'); if (!f) return;
  try {
    const buf = await f.arrayBuffer(); let ein;
    if (/\.docx$/i.test(f.name)) ein = await (await import('./word.js')).docxInhalt(buf);
    else { const { xlsxBlaetter } = await import('./importe.js'); const B = await xlsxBlaetter(buf); ein = { absaetze: [], tabellen: B.map(b => (b.rows || []).filter(r => r.some(x => String(x).trim()))).filter(t => t.length) }; }
    const au = p?.auftrag && hol(p.auftrag);
    const id = speichere('dokument', null, { anlage: a.id, pruefung: p?.id || '', ...auLink(), art: 'frei', titel: f.name.replace(/\.(docx|xlsx)$/i, ''), kopf: kopfVon(a, au), bloecke: D.vorlageZuBloecken(ein), vorlage: f.name, zeit: jetztIso(), von: S.benutzer.name });
    location.hash = dokLink(id);
  } catch (e) { toast('Die Vorlage konnte nicht gelesen werden: ' + e.message, 'fehler'); }
};
/** Blockschaltbild einlesen, das BuildWatch aus den Kabeln des Plans erzeugt hat; danach im Editor änderbar wie jedes andere */
A.dkBuildWatch = async () => {
  const { a, p } = DOK_KONTEXT, f = await dateiWahl('.json,application/json'); if (!f) return;
  try { location.hash = dokLink(await bsbAusBuildWatch(a, p, p?.auftrag && hol(p.auftrag), f, auLink())); } catch (e) { toast(e.message, 'fehler'); }
};
export async function bsbAusBuildWatch(a, p, au, datei, mehr = au ? { auftrag: au.id } : {}) {
  let x; try { x = JSON.parse(await datei.text()); } catch { throw new Error('Das ist keine Blockschaltbild-Datei aus BuildWatch.'); }
  return (await import('./bsbeditor.js')).bsbAusDatei(a, p, kopfVon(a, au), x, mehr);
}
A.dkBsb = async el => {
  const { a, p, kontext } = DOK_KONTEXT, c = kontext(), M = await import('./bsbeditor.js'), art = el.dataset.art;   // an der Anlage: p = null, Daten der Anlage
  const rd = ringDaten(a, p, p ? c.entwurf : null), netz = p ? listeEntwurf(p, 'netz', a) : a.netz || [];
  // Liste vom 14.12.2026 (D4): nur die erfassten Geräte – Entwurf (Bestand + neu) bzw. Anlage. Altgeräte ohne Kategorie: kat/unterart aus Typliste
  // bzw. Namen (Abschluss-Review 15.12.2026), nur für dieses Bild
  const G = F.fwpAbleiten(p ? listeEntwurf(p, 'geraeteliste', a) : a.geraeteliste || []), ZE = ZA.zentralenErfasst({ ...a, geraete: G });
  const BS = await import('./blockschaltbild.js'), V = ZA.vorauswahl({ typ: a.typ, erfasst: BS.fwpArten(G), ue: a.ue || (a.uegeraete || []).length > 0, netz, geraete: G });
  let o = { zentralen: ZE, fwp: G, uv: V.uv }, T = rd.T;
  // Ringe, Netzwerk und Bedienteile entstehen ohne Rückfrage (Liste 12.12.2026) und werden im Editor angepasst
  if (art === 'zentrale') {
    // 22.12.2026: angeboten wird, was zum Anlagentyp passt; vorausgewählt nur, was an der Anlage erfasst ist; andere Zentralen immer auf Wunsch
    const W = M.andereZentralen(a, G), wf = z => 'w_' + W.indexOf(z);
    const abschnitt = (titel, inhalt) => `<fieldset class="feld breit"><legend>${esc(titel)}</legend><div class="raster">${inhalt}</div></fieldset>`;
    const x = await dialog('Blockschaltbild Zentrale/Peripherie', `<p class="mut klein">Vorausgewählt ist, was an der Anlage erfasst ist. Alles lässt sich im Editor ändern.</p>
      ${abschnitt('Zentralen', `<p class="breit" id="bo-haupt"><b>${esc(ZA.zKurz({ zart: ZA.zartVonTyp(a.typ) }))}</b> – ${esc(ZE[0].name)}</p>${felder(W.map(z => [wf(z), z.text, 'wahl', { pflicht: true, werte: [['nicht', 'nicht zeichnen'], ['klein', 'kleiner Block rechts'], ['gross', 'große Zentrale links']] }]), Object.fromEntries(W.map(z => [wf(z), z.eigen ? 'gross' : 'nicht'])), 'bo-')}`)}
      ${V.fibsZeigen || V.teile.length ? abschnitt('Peripherie', felder([...(V.fibsZeigen ? [['fibs', 'FAT und FBF', 'wahl', { pflicht: true, werte: [['keine', 'nicht zeichnen'], ['gruppe', 'als Gruppe FIBS'], ['einzeln', 'als einzelne Geräte'], ['FAT', 'nur FAT'], ['FBF', 'nur FBF']], breit: true }]] : []), ...V.teile.map(t => [t.id, t.name, 'check'])], { fibs: V.fibs, ...Object.fromEntries(V.teile.map(t => [t.id, t.an])) }, 'bo-')) : ''}
      ${abschnitt('Versorgung und Netz', felder([['uv', 'Zuleitung 230 V', 'check'], ['cat7', 'Netzwerkleitung (Cat. 7)', 'check'], ['pa', 'Potentialausgleich', 'check']], { uv: V.uv }, 'bo-'))}`, { okText: 'Erzeugen', beiOk: d => { pflicht(d); return lesen(d); } });
    if (!x) return;
    const gross = z => z.eigen && x[wf(z)] === 'gross', weg = new Set(W.filter(z => z.eigen && !gross(z)).map(z => z.nr));
    o = { fibs: x.fibs, uv: x.uv, cat7: x.cat7, pa: x.pa, zentralen: [ZE[0], ...W.filter(gross)], weitere: W.filter(z => ['klein', 'gross'].includes(x[wf(z)]) && !gross(z)).map(z => ({ zart: z.zart, name: z.name, nr: z.nr, als: x[wf(z)] })),
      fwp: BS.fwpAusAuswahl([...({ gruppe: ['FIBS'], einzeln: ['FAT', 'FBF'], FAT: ['FAT'], FBF: ['FBF'] }[x.fibs] || []), ...V.teile.filter(t => x[t.id]).map(t => t.id)]) };
    T = T.filter(t => !weg.has(String(t.zentrale)));   // Ringe einer nicht groß gezeichneten Zentrale gehören nicht in dieses Bild
  }
  const id = M.bsbErzeugen(a, p, c.kopf, art, { ...o, teilnehmer: T, entwurf: c.entwurf, netz });
  if (DOK_KONTEXT.auftrag) speichere('dokument', id, auLink());
  location.hash = dokLink(id);
};
A.dkPdfAnsehen = async el => (await import('./dateifenster.js')).dateiZeigen({ id: el.dataset.id, name: 'Dokument.pdf' });

/** Editor: Blöcke bearbeiten, Vorschau, Unterschrift, Fertigstellen */
let ANSICHT_LAUF = 0;
let ANGEZEIGT = '';
export async function dokumentAnsicht(el, id, o = {}) {
  const lauf = ++ANSICHT_LAUF, d0 = hol(id);
  // Editor des Blockschaltbilds vorher laden: so entsteht beim Neuzeichnen (z. B. nach einem Abgleich) keine Lücke ohne Blätter,
  // und ein überholter Aufruf schreibt kein älteres Bild mehr in die Seite.
  const bsb = d0?.art === 'blockschaltbild' && d0.bild ? [await import('./bsbeditor.js'), await logoLaden()] : null;
  if (lauf !== ANSICHT_LAUF || !decodeURIComponent(location.hash).startsWith('#/dokument/' + id)) return;   // überholt oder weggeblättert
  const d = hol(id); DID = id;
  if (!d) { el.innerHTML = '<h1>Dokument nicht gefunden</h1>'; return; }
  const a = hol(d.anlage), gesperrt = !!d.fertig || !!d.siegel?.h || Object.keys(d.unterschriften || {}).length > 0, ed = F.darf(1) && !gesperrt;
  const H = RA.herkunft(o.zurueck, { anlage: d.anlage, pruefung: d.pruefung && F.ibnArt(hol(d.pruefung)?.art) ? d.pruefung : '', reiter: d.pruefung && F.ibnArt(hol(d.pruefung)?.art) ? 'dokumentation' : 'dokumente' }), zurueck = H.zurueck, HT = o.rahmen ? 'h2' : 'h1';
  // Liste 13.12.2026: Steht dieses Dokument schon da (Neuzeichnen nach einer Änderung oder einem Abgleich), bleiben Seite und Bildausschnitt, wo sie sind
  const merk = bsb && document.querySelector('#bsb-editor') && ANGEZEIGT === id ? { y: scrollY, x: scrollX, bild: bsb[0].ausschnitt() } : null; ANGEZEIGT = id;
  if (o.rahmen) el = o.rahmen(H);   // Rahmen der Herkunft erst jetzt zeichnen: bis hierher bleibt das alte Bild stehen (kein Flackern)
  el.innerHTML = `${o.rahmen ? '' : `<p class="pfad"><a href="#/">Übersicht</a> › <a href="${esc(zurueck)}">${a ? esc(F.anlageTitel(a)) : 'Anlage'}</a> › Dokument</p>`}
    <div class="titelzeile editorkopf"><${HT}><a class="b klein zurueck" href="${esc(zurueck)}" data-zurueck title="Zurück (Alt + ←)">← Zurück</a><span>${esc(d.titel)}${d.rev ? ` <small class="mut">${esc(DS.revText(d.rev))}</small>` : ''} ${d.fertig ? `<span class="marke gruen">fertig ${de(d.fertig)}</span>` : gesperrt ? '<span class="marke blau">unterschrieben – gesperrt</span>' : ''} ${LO.antragMarke(d.id)}</span></${HT}>
    <div class="knopfreihe">${F.darf(1) && d.kopf && !['blockschaltbild'].includes(d.art) ? '<button class="b" data-a="dkStamm" title="Stammdaten im Dokument">Stammdaten</button>' : ''}<button class="b" data-a="dkDruck" title="Vorschau zum Drucken bzw. als PDF">Vorschau</button>${F.darf(1) && !gesperrt && F.darfDok('dok_bearbeiten', d) ? '<button class="b primaer" data-a="dkFertig">Fertigstellen</button>' : F.darf(1) && DS.istNeuester(d, liste('dokument', x => !x.geloescht)) ? '<button class="b" data-a="dkAendern">Ändern …</button>' : ''}
      <details class="mehr punkte" id="dk-mehr"><summary title="Weitere Aktionen">⋯</summary><div class="mehr-liste"><button class="b" data-a="dkDruck" data-ohne="1">Ausdruck ohne Unterschrift</button>${d.pdf ? `<button class="b" data-a="dkPdfAnsehen" data-id="${esc(d.pdf)}">PDF ansehen</button>` : ''}${F.darf(1) && gesperrt && DS.istNeuester(d, liste('dokument', x => !x.geloescht)) ? '<button class="b" data-a="dkStand">Neuer Stand</button>' : ''}${dokLoeschen(d)}</div></details></div></div>
    ${usZeilen(d)}
    ${Object.entries(d.unterschriften || {}).map(([r, s]) => `<p class="mut klein dk-sig" data-rolle="${esc(r)}">Unterschrift ${esc(r)}: ${esc(s.name)} · ${esc(de(s.ts))} · Prüfsumme ${G.signaturPruefen(s, G.dokHash(inhalt(d))) ? '<span class="gruen">gültig</span>' : '<span class="rot">passt nicht zum Dokument</span>'}</p>`).join('')}
    <div id="dk-bsb-editor"></div><div class="dokeditor"><div class="dokbloecke" id="dk-bloecke">${(d.bloecke || []).map((b, i) => blockEditor(b, i, ed)).join('')}${ed ? `<div class="knopfreihe">${[['kopfdaten', 'Kopfdaten'], ['text', 'Textabschnitt'], ['tabelle', 'Tabelle'], ['unterschrift', 'Unterschriftsfeld']].map(([k, n]) => `<button class="b klein" data-a="dkBlockNeu" data-art="${k}">＋ ${n}</button>`).join('')}</div>` : ''}</div>
    <details class="karte dk-vorschau-rahmen" id="dk-vorschau-rahmen"${vorschauOffen(d) ? ' open' : ''}><summary><b>Vorschau</b> <span class="mut klein">Dokument wie gedruckt</span></summary>
    <iframe class="protokoll dokvorschau" title="Vorschau" sandbox="allow-same-origin" id="dk-vorschau"></iframe></details></div>`;
  $('#dk-vorschau-rahmen')?.addEventListener('toggle', e => { try { localStorage.setItem(VORSCHAU_MERK, e.target.open ? '1' : '0'); } catch (x) { /* ohne Speicher: nur für diese Ansicht */ } });
  if (bsb && d.art === 'blockschaltbild' && d.bild) bsb[0].bsbEditor($('#dk-bsb-editor'), d, ed, bsb[1]);
  if (merk) { bsb[0].ausschnittSetzen(merk.bild); scrollTo(merk.x, merk.y); }
  const f = $('#dk-vorschau'); if (f) f.srcdoc = await dokHtml(d);
}
/** Recht zum Unterschreiben einer Rolle: Betreiber/Kunde → „Kunden unterschreiben lassen“, sonst „als Errichter unterschreiben“ */
const rolleRecht = r => /betreiber|kunde|auftraggeber/i.test(r) ? 'dok_kunde' : 'dok_unterschreiben';
/** Zeilen je vorgesehener Rolle (16.12.2026, 2.6): gültig ✓, ungültig rot, ausstehend mit „nachholen“ */
function usZeilen(d) {
  if (!d.siegel?.h) return '';
  const U = usListe(d), R = [...new Set([...(d.rollen || rollenDes(d)), ...U.map(x => x.rolle)])], st = G.dokStand(d);
  if (!R.length) return `<p class="mut klein" id="dk-us">Fertiggestellt (versiegelt) ${esc(de(d.siegel.ts || ''))}${d.siegel.von ? ' von ' + esc(d.siegel.von) : ''}.</p>`;
  return `<div class="dk-us" id="dk-us" data-stand="${esc(st)}">${R.map(r => { const x = U.find(u => u.rolle === r);
    return `<p class="klein" data-rolle="${esc(r)}">${!x ? `○ <b>${esc(r)}</b> ausstehend ${F.darfDok(rolleRecht(r), d) ? `<button class="b mini imtext" data-a="dkSign" data-rolle="${esc(r)}">nachholen</button>` : ''}`
      : x.gueltig ? `✓ <b>${esc(r)}</b>: ${esc(x.s.name || '')} · ${esc(de(x.s.ts || ''))}` : `<span class="rot">✗ <b>${esc(r)}</b>: ungültig – Dokument geändert</span>`}</p>`; }).join('')}</div>`;
}
// 20.12.2026 (Foto „Anordnung Dokument-Editor“): Bausteine in voller Breite, Vorschau darunter einklappbar; zu (Vorgabe), außer beim Blockschaltbild
// (dort ist die Vorschau die Zeichnung). Einmal auf- oder zugeklappt, bleibt es auf diesem Gerät so.
const VORSCHAU_MERK = 'dk-vorschau-offen';
function vorschauOffen(d) { let m = null; try { m = localStorage.getItem(VORSCHAU_MERK); } catch (e) { /* kein Speicher */ } return m === null ? d.art === 'blockschaltbild' : m === '1'; }
const BN = { kopfdaten: 'Kopfdaten', text: 'Textabschnitt', tabelle: 'Tabelle', unterschrift: 'Unterschriftsfeld', svg: 'Zeichnung' };
function blockEditor(b, i, ed) {
  const dis = ed ? '' : 'disabled', kn = ed ? `<span class="knopfreihe"><button class="b mini" data-a="dkHoch" data-i="${i}" title="nach oben">↑</button><button class="b mini" data-a="dkRunter" data-i="${i}" title="nach unten">↓</button><button class="b loesch" data-a="dkBlockWeg" data-i="${i}" aria-label="Block entfernen" title="Block entfernen">×</button></span>` : '';
  let f = '';
  if (b.art === 'text') f = `<input placeholder="Überschrift (optional)" aria-label="Überschrift des Blocks" value="${esc(b.titel || '')}" data-c="dkFeld" data-i="${i}" data-f="titel" ${dis}><textarea rows="4" aria-label="Text des Blocks" data-c="dkFeld" data-i="${i}" data-f="text" ${dis}>${esc(b.text || '')}</textarea>`;
  else if (b.art === 'tabelle') {   // Liste 13.12.2026: Zellen als einzelne Felder statt einer mit ; getrennten Textliste
    const K = (b.kopf || []).length ? b.kopf : [''], Z = b.zeilen || [], n = Math.max(1, K.length, ...Z.map(z => z.length)), S_ = Array.from({ length: n }, (_, c) => c);
    const zelle = (v, r, c, platz) => `<input value="${esc(v ?? '')}" data-c="dkZelle" data-i="${i}" data-r="${r}" data-s="${c}" ${dis} placeholder="${platz}" aria-label="${r < 0 ? 'Spaltenüberschrift' : 'Zeile ' + (r + 1)}, Spalte ${c + 1}">`;
    f = `<input placeholder="Überschrift (optional)" aria-label="Überschrift des Blocks" value="${esc(b.titel || '')}" data-c="dkFeld" data-i="${i}" data-f="titel" ${dis}><div class="tabelle-rahmen"><table class="dk-tab"><colgroup>${ed ? '<col class="dk-griff">' : ''}${D.spaltenAnteile(K, Z).map(x => `<col class="dk-spalte" style="width:${x.toFixed(1)}%">`).join('')}<col class="dk-weg"></colgroup><thead><tr>${ed ? '<th class="dk-griff"></th>' : ''}${S_.map(c => `<th>${zelle(K[c], -1, c, 'Spalte ' + (c + 1))}${Z.length > 1 ? `<button type="button" class="b mini ohnerand dk-sort" data-a="dkSort" data-i="${i}" data-s="${c}" title="nach dieser Spalte sortieren (auf, ab, Original)" aria-label="nach Spalte ${c + 1} sortieren">${SORT[i]?.s === c ? (SORT[i].r > 0 ? '▲' : '▼') : '↕'}</button>` : ''}${ed && n > 1 ? `<button type="button" class="b loesch" data-a="dkSpalteWeg" data-i="${i}" data-s="${c}" aria-label="Spalte ${c + 1} entfernen" title="Spalte entfernen">×</button>` : ''}</th>`).join('')}<th></th></tr></thead>
      <tbody>${Z.map((z, r) => `<tr data-r="${r}">${ed ? `<td class="dk-griff"><span class="zieh" data-zieh data-i="${i}" data-r="${r}" title="Ziehen (am Handy lange drücken)" aria-hidden="true">⠿</span><button type="button" class="b mini ohnerand" data-a="dkZeileHoch" data-i="${i}" data-r="${r}" aria-label="Zeile ${r + 1} nach oben">▲</button><button type="button" class="b mini ohnerand" data-a="dkZeileRunter" data-i="${i}" data-r="${r}" aria-label="Zeile ${r + 1} nach unten">▼</button></td>` : ''}${S_.map(c => `<td>${zelle(z[c], r, c, '')}</td>`).join('')}<td>${ed ? `<button type="button" class="b loesch" data-a="dkZeileWeg" data-i="${i}" data-r="${r}" aria-label="Zeile ${r + 1} entfernen" title="Zeile entfernen">×</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${ed ? `<span class="knopfreihe"><button type="button" class="b klein" data-a="dkZeilePlus" data-i="${i}">＋ Zeile</button><button type="button" class="b klein" data-a="dkSpaltePlus" data-i="${i}">＋ Spalte</button></span>` : ''}`;
  }
  else if (b.art === 'unterschrift') f = `<span class="mehrfach dk-rollen">${(b.rollen || ['Errichter', 'Betreiber']).map((r, j) => `<span class="mf-eintrag"><input value="${esc(r)}" maxlength="40" data-c="dkRolle" data-i="${i}" data-j="${j}" ${dis} aria-label="Rolle ${j + 1}" placeholder="Rolle">${ed ? `<button type="button" class="b loesch" data-a="dkRolleWeg" data-i="${i}" data-j="${j}" aria-label="Rolle ${esc(r)} entfernen" title="Rolle entfernen">×</button>` : ''}</span>`).join('')}${ed ? `<button type="button" class="b klein" data-a="dkRollePlus" data-i="${i}" title="weitere Rolle (Unterschriftsfeld)" aria-label="weitere Rolle hinzufügen">＋</button>` : ''}</span>`;   // Liste 13.12.2026: je Rolle ein Feld
  else if (b.art === 'kopfdaten') f = '<small class="mut">Kunde, Objekt (je mit Adresse), Kunden- und Auftragsnummer</small>';
  else if (b.art === 'svg') f = '<small class="mut">Zeichnung (z. B. Blockschaltbild)</small>';
  return `<div class="dokblock" data-i="${i}"><div class="titelzeile"><b>${esc(BN[b.art] || b.art)}</b>${kn}</div>${f}</div>`;
}
const bloeckeSetzen = f => { for (const k in SORT) delete SORT[k]; const d = hol(DID); const B = JSON.parse(JSON.stringify(d.bloecke || [])); f(B); speichere('dokument', DID, { bloecke: B, vonHand: true }); UI.neuZeichnen(); };   // vonHand: „Anlagendokumentation erstellen“ fragt vor dem Überschreiben
A.dkFeld = el => bloeckeSetzen(B => { B[+el.dataset.i][el.dataset.f] = el.value; });
/** Blöcke ändern, ohne neu zu zeichnen – die Eingabe läuft mit Tab von Feld zu Feld weiter */
const bloeckeStill = f => { for (const k in SORT) delete SORT[k]; const d = hol(DID); const B = JSON.parse(JSON.stringify(d.bloecke || [])); f(B); speichere('dokument', DID, { bloecke: B, vonHand: true }); };
const tabForm = b => { const K = [...(b.kopf || [])], Z = (b.zeilen || []).map(z => [...z]), n = Math.max(1, K.length, ...Z.map(z => z.length)); while (K.length < n) K.push(''); for (const z of Z) while (z.length < n) z.push(''); b.kopf = K; b.zeilen = Z; return n; };
A.dkZelle = el => bloeckeStill(B => { const b = B[+el.dataset.i], r = +el.dataset.r, c = +el.dataset.s; tabForm(b); if (r < 0) b.kopf[c] = el.value.trim(); else if (b.zeilen[r]) b.zeilen[r][c] = el.value.trim(); });
A.dkZeilePlus = el => { bloeckeSetzen(B => { const b = B[+el.dataset.i], n = tabForm(b); b.zeilen.push(Array(n).fill('')); }); $$(`#dk-bloecke [data-c="dkZelle"][data-i="${el.dataset.i}"][data-s="0"]`).at(-1)?.focus(); };   // sofort: ein verzögerter Fokus spränge mitten ins Tippen
A.dkSpaltePlus = el => bloeckeSetzen(B => { const b = B[+el.dataset.i]; tabForm(b); b.kopf.push(''); for (const z of b.zeilen) z.push(''); });
// Lastenheft 16.12.2026 (2.5 D3/D4): Zeilen sortieren (Kopf: auf, ab, Original) und verschieben (▲/▼, Ziehgriff; am Handy langer Druck 400 ms)
const SORT = {};   // je Block: { s: Spalte, r: 1|-1, orig: Zeilen vor dem ersten Sortieren } – nur in dieser Ansicht
const zeilenSetzen = (i, Z) => { const d = hol(DID), B = JSON.parse(JSON.stringify(d.bloecke || [])); B[i].zeilen = Z; speichere('dokument', DID, { bloecke: B, vonHand: true, handfolge: true }); UI.neuZeichnen(); };
A.dkSort = el => { const i = +el.dataset.i, c = +el.dataset.s, b = hol(DID).bloecke[i]; tabForm(b);
  const st = SORT[i]?.s === c ? SORT[i] : { s: c, r: 0, orig: b.zeilen }; const r = st.r === 0 ? 1 : st.r === 1 ? -1 : 0;
  const Z = D.zeilenSortieren(b.zeilen, c, r, st.orig); if (r) SORT[i] = { s: c, r, orig: st.orig }; else delete SORT[i]; zeilenSetzen(i, Z); };
const schiebe = (i, von, nach) => { delete SORT[i]; zeilenSetzen(i, D.zeileVerschieben(hol(DID).bloecke[i].zeilen || [], von, nach)); };
A.dkZeileHoch = el => { const r = +el.dataset.r; if (r > 0) schiebe(+el.dataset.i, r, r - 1); };
A.dkZeileRunter = el => { const r = +el.dataset.r; if (r < (hol(DID).bloecke[+el.dataset.i].zeilen || []).length - 1) schiebe(+el.dataset.i, r, r + 1); };
let ZIEH = null;
document.addEventListener('pointerdown', e => {
  const g = e.target.closest?.('#dk-bloecke [data-zieh]'); if (!g) return;
  e.preventDefault(); const start = () => { ZIEH = { i: +g.dataset.i, von: +g.dataset.r, nach: +g.dataset.r, tab: g.closest('table') }; g.closest('tr').classList.add('dk-zieht'); };
  if (e.pointerType === 'touch') { const t = setTimeout(start, 400), ab = () => { clearTimeout(t); removeEventListener('pointerup', ab); removeEventListener('pointercancel', ab); }; addEventListener('pointerup', ab); addEventListener('pointercancel', ab); }
  else start();
});
document.addEventListener('pointermove', e => {
  if (!ZIEH) return; e.preventDefault();
  const tr = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('tr[data-r]');
  if (!tr || tr.closest('table') !== ZIEH.tab) return;
  ZIEH.tab.querySelectorAll('tr.dk-ziel').forEach(x => x.classList.remove('dk-ziel')); tr.classList.add('dk-ziel'); ZIEH.nach = +tr.dataset.r;
}, { passive: false });
document.addEventListener('pointerup', () => { if (!ZIEH) return; const z = ZIEH; ZIEH = null; z.tab.querySelectorAll('.dk-zieht,.dk-ziel').forEach(x => x.classList.remove('dk-zieht', 'dk-ziel')); if (z.nach !== z.von) schiebe(z.i, z.von, z.nach); });
A.dkZeileWeg = el => bloeckeSetzen(B => { const b = B[+el.dataset.i]; tabForm(b); b.zeilen.splice(+el.dataset.r, 1); });
A.dkSpalteWeg = el => bloeckeSetzen(B => { const b = B[+el.dataset.i], n = tabForm(b), c = +el.dataset.s; if (n < 2) return; b.kopf.splice(c, 1); for (const z of b.zeilen) z.splice(c, 1); });
const rollenVon = b => [...(b.rollen || ['Errichter', 'Betreiber'])];
A.dkRolle = el => bloeckeStill(B => { const b = B[+el.dataset.i], R = rollenVon(b); R[+el.dataset.j] = el.value.trim(); b.rollen = R.filter(Boolean); });
A.dkRollePlus = el => { bloeckeSetzen(B => { const b = B[+el.dataset.i]; b.rollen = [...rollenVon(b), 'Rolle']; }); const L = $$(`#dk-bloecke [data-c="dkRolle"][data-i="${el.dataset.i}"]`); L.at(-1)?.focus(); L.at(-1)?.select?.(); };
A.dkRolleWeg = el => bloeckeSetzen(B => { const b = B[+el.dataset.i], R = rollenVon(b); R.splice(+el.dataset.j, 1); b.rollen = R; });
A.dkBlockNeu = el => bloeckeSetzen(B => { B.push(el.dataset.art === 'tabelle' ? { art: 'tabelle', kopf: ['Spalte 1', 'Spalte 2'], zeilen: [['', '']] } : el.dataset.art === 'unterschrift' ? { art: 'unterschrift', rollen: ['Errichter', 'Betreiber'] } : { art: el.dataset.art, text: '' }); });
A.dkBlockWeg = el => bloeckeSetzen(B => { B.splice(+el.dataset.i, 1); });
A.dkHoch = el => bloeckeSetzen(B => { const i = +el.dataset.i; if (i > 0) [B[i - 1], B[i]] = [B[i], B[i - 1]]; });
A.dkRunter = el => bloeckeSetzen(B => { const i = +el.dataset.i; if (i < B.length - 1) [B[i + 1], B[i]] = [B[i], B[i + 1]]; });
/** Löschen bzw. „Löschung beantragen“ im Menü des Dokuments (30.12.2026: auch fertige und unterschriebene, solange der Auftrag läuft) */
const dokLoeschen = d => LO.menuepunkt(d, 'dokument', 'b', 'dkWeg');
A.dkWeg = async () => { const d = hol(DID); if (await LO.loeschen({ id: DID }, 'dokument')) location.hash = document.querySelector('[data-zurueck]')?.getAttribute('href') || (d.pruefung ? `#/ibn/${d.pruefung}/dokumentation` : `#/anlage/${d.anlage}`); };
A.dkDruck = async el => {
  const html = await dokHtml(hol(DID), { ohneUnterschrift: !!el.dataset.ohne });
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.sandbox = 'allow-same-origin allow-modals'; f.srcdoc = html; document.body.appendChild(f);
  f.onload = () => { try { f.contentWindow.print(); } catch (e) { toast('Drucken ist hier nicht möglich.', 'fehler'); } setTimeout(() => f.remove(), 60000); };
};
/** Unterschrift einer Rolle (16.12.2026, 2.6): an das Siegel gebunden, je Rolle ein Feld (zwei Geräte offline: verschiedene Rollen gehen beide durch).
 *  Ohne Siegel wird das Dokument zuerst fertiggestellt (versiegelt). Danach wird das PDF neu erzeugt und ersetzt das vorige. */
export async function unterschreiben(id, rolle = '') {
  let d = hol(id); const R = rollenDes(d);
  if (!R.length) { toast('Das Dokument hat kein Unterschriftsfeld. Füge zuerst den Block „Unterschriftsfeld“ hinzu.', 'fehler'); return false; }
  const offen = R.filter(r => !usListe(d).some(x => x.rolle === r && x.gueltig));
  const s = await dialog('Unterschreiben', `<div class="raster">${felder([['rolle', 'Rolle', 'wahl', { werte: R, pflicht: true, std: rolle || offen[0] || R[0] }], ['name', 'Name', 'text', { pflicht: true, std: S.benutzer.name }]], {}, 'ds-')}</div>
    <canvas id="sigc" width="600" height="200" class="sigflaeche" aria-label="Unterschriftsfeld"></canvas><button type="button" class="b klein" id="sigl">Löschen</button><p class="mut klein">Die Unterschrift gilt dem fertiggestellten Stand (Siegel). Ändert sich das Dokument danach, wird sie ungültig.</p>`, {
    okText: 'Unterschreiben', beiOk: dlg => { pflicht(dlg); if (dlg._sig.leer()) throw new Error('Bitte unterschreiben.'); const x = lesen(dlg); return { rolle: x.rolle, name: x.name, striche: dlg._sig.striche() }; }
  });
  if (!s) return false;
  if (!hol(id).siegel?.h) await dokFertigstellen(id, { ohnePdf: true });
  d = hol(id);
  speichere('dokument', id, { [rolleSchluessel(s.rolle)]: { rolle: s.rolle, name: s.name, ...G.sigBinden(s.striche, d.siegel.h) }, verlauf: [...(d.verlauf || []), { zeit: jetztIso(), von: S.benutzer.name, text: `Unterschrift ${s.rolle}: ${s.name}` }] });
  await pdfErneuern(id); return true;
}
A.dkSign = async el => { if (await unterschreiben(DID, el?.dataset?.rolle || '')) UI.neuZeichnen(); };
new MutationObserver(async () => { const c = document.querySelector('dialog #sigc'); if (c && !c.closest('dialog')._sig) { const { unterschriftFeld } = await import('./kern.js'); if (!c.closest('dialog')._sig) c.closest('dialog')._sig = unterschriftFeld(c); } }).observe(document.documentElement, { childList: true, subtree: true });
/** Fertigstellen (16.12.2026, 2.6): Datum, Siegel über den Inhalt, PDF in der Dokumentation der Anlage (Dateiname JJJJ-MM-TT-OBJEKT-DOKUMENT).
 *  o.ohnePdf: nur versiegeln (das PDF folgt nach der Unterschrift). Auch für die Ablage beim Auftragsabschluss (ohne Rückfrage). → { ok, meldung } */
export async function dokFertigstellen(id, { ohnePdf = false } = {}) {
  const d = hol(id), fertig = heute(), name = D.dokumentName(fertig, d.kopf?.objekt, d.titel, d.rev);
  const siegel = G.siegeln(G.dokInhalt(d), S.benutzer?.name || '', jetztIso());
  speichere('dokument', id, { fertig, gesperrt: true, name, siegel, rollen: rollenDes(d), verlauf: [...(d.verlauf || []), { zeit: jetztIso(), von: S.benutzer?.name || '', text: 'fertiggestellt (versiegelt)' }] });
  if (ohnePdf) return { ok: true, meldung: 'Fertiggestellt.' };
  return pdfErneuern(id, 'Fertiggestellt und als PDF abgelegt.');
}
/** PDF neu erzeugen und das vorige desselben Dokuments ersetzen (nach jeder nachgeholten Unterschrift). Je Dokument nacheinander (29.12.2026):
 *  sonst überschreibt ein langsamer früherer Auftrag das neuere PDF, und die letzte Unterschrift fehlt darin. */
const PDF_LAUF = new Map();
export function pdfErneuern(id, ok = 'PDF erneuert.') {
  const p = (PDF_LAUF.get(id) || Promise.resolve()).catch(() => {}).then(() => pdfErzeugen(id, ok)); PDF_LAUF.set(id, p);
  return p;
}
async function pdfErzeugen(id, ok) {
  const d = hol(id);   // die vorige PDF desselben Dokuments ersetzt der Server
  try {
    const html = await dokHtml(d);
    const r = await api(`dokument/pdf?${new URLSearchParams({ anlage: d.anlage, name: d.name || D.dokumentName(d.fertig || heute(), d.kopf?.objekt, d.titel, d.rev), bezug: 'dokument:' + id })}`, { methode: 'POST', roh: html, kopf: { 'Content-Type': 'text/html; charset=utf-8' } });
    speichere('dokument', id, { pdf: r.id, html });
    return { ok: true, meldung: ok };
  } catch (e) { speichere('dokument', id, { html: await dokHtml(hol(id)) }); return { ok: false, meldung: `${ok.split(' ')[0]} ${e.message}` }; }
}
A.dkFertig = async () => {
  const d = hol(DID), prot = istProtokoll(d);
  if (!await frage('Dokument fertigstellen', [['ok', 'Wird versiegelt', 'Inhalt und Datum', 'danach nur noch über eine neue Fassung (Revision) oder „Ändern“ änderbar'], ['plus', 'Wird abgelegt', 'PDF in der Dokumentation der Anlage'], prot && ['geht', 'Danach möglich', 'Unterschriften aller vorgesehenen Personen', 'auch später']], 'Fertigstellen')) return;
  const r = await dokFertigstellen(DID); toast(r.meldung, r.ok ? undefined : 'fehler');
  if (prot) await unterschreiben(DID);
  UI.neuZeichnen();
};
/** Stammdaten im Dokument (16.12.2026, 2.9 / D2): nur Felder, die im Dokument vorkommen; je Feld „nur hier“ oder „auch in den Stammdaten“.
 *  Nur hier geänderte Werte merkt sich die Anlage (kv_<id>), damit sie beim nächsten Dokument wählbar sind. */
A.dkStamm = async () => {
  const d = hol(DID); if (!d) return;
  if (d.siegel?.h || d.fertig) return A.dkAendern();
  const a = hol(d.anlage), FL = DK.kopfFelder(d.kopf);
  if (!FL.length) { toast('Das Dokument enthält keine Stammdaten.'); return; }
  const zeile = f => `<div class="ks-zeile" data-feld="${esc(f.feld)}"><label for="ks-${esc(f.feld)}">${esc(f.titel)}</label>${combobox('ks-' + f.feld, DK.gemerkt(a, f.feld), d.kopf?.[f.feld] || '', { id: 'ks-' + f.feld })}
    ${f.ziel === 'dokument' || !F.darfStamm(f.ziel) ? '<small class="mut">nur in diesem Dokument</small>' : `<select id="ksw-${esc(f.feld)}" aria-label="${esc(f.titel)}: wo ändern"><option value="hier">nur in diesem Dokument</option><option value="stamm">auch in den Stammdaten</option></select>`}</div>`;
  const x = await dialog('Stammdaten im Dokument', `<div class="raster ks-liste" id="ks-liste">${FL.map(zeile).join('')}</div><p class="mut klein">Anschriften bleiben Text des Dokuments. Werte, die nur hier geändert werden, sind beim nächsten Dokument dieser Anlage wählbar.</p>`, {
    breit: true, okText: 'Übernehmen', beiOk: dlg => { const w = {}, wahl = {}; for (const f of FL) { w[f.feld] = $('#ks-' + f.feld, dlg)?.value ?? ''; wahl[f.feld] = $('#ksw-' + f.feld, dlg)?.value || 'hier'; } return { w, wahl }; } });
  if (!x) return;
  const r = DK.kopfAenderung(d.kopf, x.w, x.wahl);
  speichere('dokument', DID, { kopf: r.kopf, vonHand: true });
  const k = F.dokumentKunde({ art: d.art, anlage: a, auftrag: d.auftrag ? hol(d.auftrag) : null }), o = F.objektVon(a);
  if (r.stamm.kunde && k?.id) speichere('kunde', k.id, r.stamm.kunde);
  if (r.stamm.objekt && o?.id) speichere('objekt', o.id, r.stamm.objekt);
  const merk = {};
  for (const f of FL) if (x.wahl[f.feld] !== 'stamm' && String(r.kopf[f.feld] ?? '') !== String(d.kopf?.[f.feld] ?? '') && r.kopf[f.feld]) merk['kv_' + uid()] = DK.merker(f.feld, r.kopf[f.feld], jetztIso(), S.benutzer.name);
  if (a && Object.keys(merk).length) speichere('anlage', a.id, merk);
  UI.neuZeichnen();
};
/** Ändern eines versiegelten Dokuments: Revision anlegen, oder ändern (Siegel und Unterschriften werden ungültig) */
A.dkAendern = async () => {
  const d = hol(DID), recht = F.darfDok('dok_siegel', d);
  const r = await dialog('Fertiggestelltes Dokument ändern', `<p>Das Dokument ist fertiggestellt${usListe(d).length ? ' und unterschrieben' : ''}. Wie soll geändert werden?</p>
    ${folgenHtml([['plus', 'Revision anlegen', 'Neuer Entwurf', 'die bisherige Fassung bleibt mit ihren Unterschriften unter „Frühere Fassungen“'], ['weg', 'Ändern', 'Siegel und Unterschriften werden entfernt', 'steht im Verlauf']])}`, {
    gefahr: true, knoepfe: `<button type="button" class="b" data-zu>Abbrechen</button>${recht ? '<button class="b gefahr" value="aendern">Ändern, Unterschriften werden ungültig</button>' : ''}<button class="b primaer" value="ok">Revision anlegen</button>` });
  if (r === true || r === 'ok') return A.dkStand();
  if (r !== 'aendern') return;
  const f = { siegel: null, fertig: '', gesperrt: false, verlauf: [...(d.verlauf || []), { zeit: jetztIso(), von: S.benutzer.name, text: 'Siegel aufgehoben, Unterschriften ungültig' }] };
  for (const x of usListe(d)) f[x.schluessel] = null;
  speichere('dokument', DID, f); UI.neuZeichnen();
};

/** „Neuer Stand“ (B9): Kopie als Entwurf mit nächster Revision; der alte Stand bleibt unverändert */
A.dkStand = async () => {
  const d = hol(DID); if (!d) return;
  const datenart = D.ARTEN[d.art] && !['frei', 'blockschaltbild'].includes(d.art) && d.pruefung && hol(d.pruefung);
  const x = await dialog(`Neuer Stand ${DS.revText((+d.rev || 0) + 1)}`, `<div class="raster">${datenart ? `<label class="check breit"><input type="radio" name="dk-quelle" value="daten" checked> aus den Daten neu erzeugen</label><label class="check breit"><input type="radio" name="dk-quelle" value="inhalt"> Inhalt übernehmen</label>` : '<p class="mut breit">Der Inhalt wird übernommen.</p>'}
    ${felder([['notiz', 'Änderung (erscheint in der Revisionstabelle)', 'textlang', { zeilen: 2, max: 500 }]], {}, 'dk-')}</div>`, { okText: 'Anlegen', beiOk: dd => ({ quelle: $('input[name=dk-quelle]:checked', dd)?.value || 'inhalt', notiz: lesen(dd).notiz }) });
  if (!x) return;
  let neuErzeugt = null;
  if (x.quelle === 'daten') { const I = await import('./ibn.js'), c = I.dokKontextVon(d.pruefung, { kopfVon }); neuErzeugt = dokAus(d.art, hol(d.anlage), c.entwurf, hol(d.pruefung), c); }
  let hand = false;   // 16.12.2026 (2.5 D3/D4): von Hand sortierte/verschobene Zeilen auf Wunsch behalten
  if (neuErzeugt && d.handfolge && await frage('Reihenfolge der Zeilen', 'Deine von Hand sortierte Reihenfolge beibehalten? Neue Zeilen kommen dann ans Ende.', 'Beibehalten')) { neuErzeugt = { ...neuErzeugt, bloecke: D.handfolgeUebernehmen(d.bloecke, neuErzeugt.bloecke) }; hand = true; }
  const id = speichere('dokument', null, { ...DS.neuerStand(d, { neuErzeugt, notiz: x.notiz, von: S.benutzer.name, datum: heute() }), ...(hand || (!neuErzeugt && d.handfolge) ? { handfolge: true } : {}), zeit: jetztIso(), von: S.benutzer.name });
  toast(`Neuer Stand ${DS.revText((+d.rev || 0) + 1)} angelegt.`); location.hash = dokLink(id);
};
