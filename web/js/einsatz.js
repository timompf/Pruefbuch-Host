// BMA Servicebuch – Einsätze: Instandsetzung, Störungseinsatz, Errichtung mit Montageplanung, Abnahme,
// Übergabe an den Betreiber, Unterweisung – mit Unterschriften und unveränderlichem Protokoll nach dem Abschluss (Änderung nur als Revision).
// Jeder Einsatz hängt an einem Auftrag; ohne Auftrag entsteht ein interner Auftrag (IA + Jahr + Kalenderwoche + laufende Nummer).
// Folgeschritte (Unterweisung, Abnahme, Übergabe) werden im selben Auftrag angelegt, nicht als neuer Auftrag.
import { zeilenListe } from './folgen.js';
import { A, UI, nurLesen, $, $$, esc, escz, de, heute, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast, sortDe, bestaetigen, optMarke } from './kern.js';
import { internNummer } from './vorgangauftrag.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as AR from './arbeiten.js';
import * as ZW from './zuweisung.js';
import { mehrZeilen } from './suche.js';
import * as F from './fach.js';
import * as NU from './notizenui.js';
import * as PH from './phasen.js';
import * as SST from './schrittstand.js';
import { sigHtml, hatSig, sigBinden, ohneUnterschrift } from './signatur.js';
import { einsatzHtml, drucken } from './protokoll.js';
import * as CL from './checklisten.js';
import * as AS from './aufschaltung.js';
import * as ASU from './aufschaltungui.js';
import { inRev, revZeile, revKnopf, revFassungen, revSigFehlt, revAbschlussFelder, sigAlt, revMarke, protokollNeuHinweis, protokollSperre, protokollGesperrt, protokollNeuErzeugen } from './revision.js';
import { verschieben } from './terminplan.js';
import { voKnopf, startenBeimAnlegen, vorgangBeenden, internerAuftragFertig, termineZeile, termineErledigen } from './vorortui.js';
import { inZukunft, mangelWiderspruch } from './angaben.js';
import * as VB from './vorbelegung.js';

export const EARTEN = { instandsetzung: 'Instandsetzung', stoerung: 'Störungseinsatz', errichtung: 'Errichtung (alt)', abnahme: 'Begleitung Sachverständigenabnahme', aufschaltung: 'Aufschaltung', uebergabe: 'Übergabe an den Betreiber', unterweisung: 'Unterweisung', sv: 'Begleitung Sachverständigenabnahme' };
/** Schritte, die nach einer Errichtung im selben Auftrag folgen */
export const FOLGE = ['unterweisung', 'abnahme', 'aufschaltung', 'uebergabe'];
export const UEBERGABE = ['Unterweisung des Betreibers durchgeführt', 'Betriebs- und Bedienungsanleitung übergeben', 'Betriebsbuch angelegt und übergeben', 'Zugangsmittel (Schlüssel, Passwörter) übergeben',
  'Revisionsunterlagen / Dokumentation übergeben', 'Feuerwehrlaufkarten übergeben', 'Instandhaltungsvertrag angeboten'];
const AF_ART = ['Ring / Primärleitung', 'Ansteuerung', 'Meldergruppe', 'Sonstiges'];
let EID = '';

// ---------- interne Aufträge (Logik in internauftrag.js, Anlegen in vorgangauftrag.js)
export { isoWoche } from './internauftrag.js';
export { internNummer } from './vorgangauftrag.js';
export const auftragText = au => au ? `${au.nummer || ''}${au.intern ? ' (intern)' : ''}` : '';

/** Einsatz zu einem Schritt eines Auftrags im Stand „geplant“ anlegen (Stufe 1 der Auftragskette): ohne Dialog, ohne Zeit vor Ort – die entsteht erst mit „Starten“ */
/** Sachverständigenabnahme: der Sachverständige der letzten Abnahme an dieser Anlage steht schon da (Vorgabe 19.12.2026, änderbar) */
const svVorgabe = (aid, art) => { const n = art === 'abnahme' ? VB.letzterSachverstaendiger(liste('einsatz', e => e.anlage === aid), aid) : ''; return n ? { svName: n } : {}; };
export function einsatzGeplant(aid, art, auftrag, { techniker = '', titel = '' } = {}) {
  return speichere('einsatz', null, { anlage: aid, art, titel: titel || EARTEN[art] || art, datum: heute(), geplantAm: heute(), techniker, auftrag, artName: EARTEN[art] || art, status: 'offen', angelegt: jetztIso(), ...svVorgabe(aid, art), ...(art === 'aufschaltung' ? ASU.neuFelder(aid, auftrag) : {}), ...(art === 'uebergabe' ? { checkliste: F.vorgaben().uebergabe } : {}) });
}
/** neuer Einsatz an einer Anlage. vor = {art, titel, auftrag (Kennung), techniker, folgeVon}: z. B. aus einem Auftrag oder als Folgeschritt */
export async function einsatzNeu(aid, vor = {}) {
  const a = hol(aid);
  if (vor.art === 'aufschaltung' && !vor.auftrag) {      // läuft an der Anlage eine Inbetriebnahme, gehört die Aufschaltung in deren Auftrag (kein zweiter interner Auftrag)
    const ib = liste('pruefung', p => p.anlage === aid && p.art === 'Inbetriebnahme' && p.status === 'laufend' && p.auftrag && hol(p.auftrag))[0];
    if (ib && F.darfStarten('aufschaltung', a, ib.auftrag)) vor = { ...vor, auftrag: ib.auftrag, folgeVon: ib.id };
  }
  const arten = Object.entries(EARTEN).filter(([k]) => k !== 'errichtung' && k !== 'sv' && (vor.auftrag ? F.darfStarten(F.EINSATZ_TAET[k], a, vor.auftrag) : F.startAuswahl(F.EINSATZ_TAET[k], a).ok));   // Startrecht (23.12.2026)   // 1.0b: Errichtung entfällt (Bericht, Zeiten, Material am Auftrag)
  if (!arten.length) { toast('An dieser Anlage darfst du keinen Einsatz beginnen (nicht freigegeben oder nicht zugewiesen).', 'fehler'); return; }
  if (vor.art && !arten.some(([k]) => k === vor.art)) { toast(F.startText(F.EINSATZ_TAET[vor.art], a), 'fehler'); return; }
  const AU = liste('auftrag', x => F.auftragHat(x, aid) && !x.intern && (!F.auftragFertig(x) || x.id === vor.auftrag)).sort((x, y) => sortDe(y.datum, x.datum));
  const fest = vor.auftrag && hol(vor.auftrag), vorwahl = VB.einzigerAuftrag(AU);      // Entscheidung 20.12.2026: der einzige offene Auftrag der Anlage ist vorgewählt (änderbar)
  const id = await dialog(vor.folgeVon ? 'Folgeschritt anlegen' : 'Neuer Einsatz', `<p class="mut">${esc(F.anlageTitel(a))}</p><div class="raster">${felder([['art', 'Art', 'wahl', { werte: arten, pflicht: true }], ['titel', 'Titel', 'text', { pflicht: true, platz: 'z. B. Störung Meldegruppe 12' }],
    ['datum', 'Datum', 'datum', { pflicht: true }], ['techniker', 'Techniker', 'liste', { pflicht: true, altleer: true, werte: F.techniker }]], { art: vor.art || arten[0][0], titel: vor.titel || EARTEN[vor.art || arten[0][0]] || '', datum: heute(), techniker: vor.techniker || S.benutzer.name })}${ASU.dialogZeile(aid, vor.art || arten[0][0])}
    ${fest ? `<label class="feld breit"><span>Auftrag</span><output id="es-aufest">${esc(auftragText(fest))} · ${esc(fest.titel || '')}</output><small class="mut">Der ${vor.folgeVon ? 'Folgeschritt' : 'Einsatz'} entsteht an der Anlage und wird mit diesem Auftrag verknüpft.</small></label>`
      : `<label class="feld breit"><span>Auftrag${optMarke('leer: interner Auftrag')}</span><select id="es-auftrag"><option value="">– ohne Auftrag (interner Auftrag wird angelegt) –</option>${AU.map(x => `<option value="${x.id}" ${x.id === vorwahl ? 'selected' : ''}>${esc(x.nummer || '')} · ${esc(x.titel || '')}</option>`).join('')}</select>${vorwahl ? '<small class="mut" id="es-auhinweis">Vorgewählt: der einzige offene Auftrag dieser Anlage. Stunden und Material laufen auf diesen Auftrag.</small>' : ''}</label>${F.darfTaetig('auftraege', a) ? `<div class="feld breit"><button type="button" class="b klein" data-a="auNeuInWahl" data-ziel="es-auftrag" data-anlage="${esc(aid)}">＋ Neuer Auftrag</button></div>` : ''}`}</div>`, {
    okText: 'Anlegen', beiOk: d => {
      pflicht(d); const x = lesen(d);
      bestaetigen(d, inZukunft(x.datum, heute()) ? `Das Datum ${de(x.datum)} liegt in der Zukunft. Für einen geplanten Besuch reicht ein Termin.` : '');
      const ziel = x.art === 'aufschaltung' ? $('#es-ziel', d).value : ''; if (x.art === 'aufschaltung' && !ziel) throw new Error('Bitte wählen, wohin aufgeschaltet wird: Feuerwehr oder NSL.');
      let au = fest ? fest.id : $('#es-auftrag', d)?.value || '';
      if (!F.darfStarten(F.EINSATZ_TAET[x.art], a, au)) throw new Error(F.startStand(F.EINSATZ_TAET[x.art], a) ? `„${EARTEN[x.art]}“ beginnst du nur mit Zuweisung: bitte den Auftrag wählen, in dem du stehst.` : F.startText(F.EINSATZ_TAET[x.art], a));
      // ohne Auftrag: interner Auftrag mit eigener Nummer (steht nicht im Reiter „Aufträge“, lässt sich später in einen echten umwandeln)
      if (!au) au = speichere('auftrag', null, { anlage: aid, nummer: internNummer(x.datum), intern: true, datum: x.datum, titel: `${EARTEN[x.art]}: ${x.titel}`, status: F.listen().auftragstatus[0], techniker: x.techniker, positionen: [], verlauf: [{ stand: F.listen().auftragstatus[0], zeit: jetztIso(), von: S.benutzer.name }] });
      const id = speichere('einsatz', null, { anlage: aid, ...x, auftrag: au, ...(vor.folgeVon ? { folgeVon: vor.folgeVon } : {}), artName: EARTEN[x.art], status: 'offen', angelegt: jetztIso(), ...svVorgabe(aid, x.art), ...(ziel ? ASU.neuFelder(aid, au, ziel) : {}), ...(x.art === 'uebergabe' ? { checkliste: F.vorgaben().uebergabe } : {}) });
      startenBeimAnlegen('einsatz', id, x.datum); return id;   // Vor-Ort-Eintrag am Auftrag (Spec C)
    }
  }, d => {      // Vorgabe 19.12.2026 (22:20): der Titel ist mit dem Namen der Art vorbelegt und folgt ihr, bis ihn jemand selbst schreibt
    let vorschlag = vor.titel ? '' : EARTEN[vor.art || arten[0][0]] || '';
    d.addEventListener('change', e => { if (e.target.id !== 'f-art') return; ASU.dialogZeigen(d, e.target.value); const t = $('#f-titel', d), neu = EARTEN[e.target.value] || ''; t.value = VB.folgtArt(t.value, vorschlag, neu); vorschlag = neu; });
  });
  if (id) location.hash = PH.vorgangLink(hol(id)) + (hol(id).art === 'aufschaltung' ? '/checkliste' : '/bericht');   // 1.0b: Auftragsansicht, gleich im Einsatzbericht (wie bisher)
  return id;
}

const standMarke = e => inRev(e) ? revMarke(e) : SST.standMarke(e) + (e.status === 'abgeschlossen' ? revMarke(e) : '');
/** Tabelle der Einsätze aller Anlagen; filter(e) grenzt ein (Reiter der Auftragsseite), suche = Suchtext */
/** max: höchstens so viele Zeilen; der Rest über den Knopf mit data-a = mehr */
export function einsaetzeTabelle(filter = null, suche = '', { max = Infinity, mehr = '', leer = 'Keine Einsätze.' } = {}) {
  const w = suche.toLowerCase().split(/\s+/).filter(Boolean);
  const L = liste('einsatz', filter || undefined).map(e => ({ e, a: hol(e.anlage), au: e.auftrag && hol(e.auftrag) }))
    .filter(({ e, a, au }) => { if (!w.length) return true; const text = [e.art === 'aufschaltung' ? AS.name(e) : EARTEN[e.art], e.titel, e.techniker, F.anlageTitel(a), au?.nummer].join(' ').toLowerCase(); return w.every(t => text.includes(t)); })
    .sort((x, y) => (x.e.status === 'abgeschlossen') - (y.e.status === 'abgeschlossen') || sortDe(y.e.datum, x.e.datum));
  return `<table class="liste k-einsatz"><thead><tr><th>Datum</th><th>Art</th><th>Titel</th><th>Anlage</th><th>Auftrag</th><th>Techniker</th><th>Stand</th></tr></thead><tbody>
    ${L.slice(0, max).map(({ e, a, au }) => `<tr><td>${de(e.datum)}</td><td>${esc(e.art === 'aufschaltung' ? AS.name(e) : EARTEN[e.art] || e.art)}</td><td><a href="#/einsatz/${e.id}">${esc(e.titel || '(ohne Titel)')}</a></td><td>${esc(F.anlageTitel(a))}</td><td class="ganz">${esc(auftragText(au))}</td><td class="ganz">${esc(e.techniker || '')}</td>
    <td>${standMarke(e)}</td></tr>`).join('')}</tbody></table>${mehrZeilen(L.length, max, mehr, 'Einsätzen')}${L.length ? '' : `<p class="leer">${esc(leer)}</p>`}`;
}

/** 1.9.0: Arbeitszeit, Material und „Neue Mängel“ werden in den Abschnitten Zeiten, Material und Mängel erfasst; Altwerte bleiben sichtbar */
const bisher = e => { const L = [['zeit', 'Arbeitszeit (h)'], ['material', 'Material'], ['neueMaengel', 'Neue Mängel']].filter(([k]) => String(e[k] ?? '').trim());
  return L.length ? `<div class="karte" id="es-bisher"><h3>Bisherige Angaben</h3><p class="mut klein">Stunden, Material und Mängel werden in den Abschnitten Zeiten, Material und Mängel des Schritts erfasst.</p>${L.map(([k, t]) => `<p><b>${t} – bisherige Angabe:</b> ${esc(e[k]).replace(/\n/g, '<br>')}</p>`).join('')}</div>` : ''; };
/** Knöpfe des Einsatzes (Seite und Kopf des Schritts im Auftrag): Löschen liegt unter „⋯“, Abschließen steht hinter den Unterschriften (21.12.2026) */
export function einsatzKnoepfe(e) {
  if (!e) return '';
  EID = e.id;      // Aktionen des Kopfs gelten diesem Einsatz, auch in Abschnitten, die einsatzAnsicht nicht zeichnet
  const fertig = e.status === 'abgeschlossen';
  return `<button class="b" data-a="esDruck"${fertig ? protokollSperre(e) : ''}>${fertig ? 'Drucken / PDF' : 'Protokoll ansehen'}</button>${fertig ? `<button class="b" data-a="mailProtokoll" data-art="einsatz" data-id="${e.id}"${protokollSperre(e)}>Per E-Mail …</button>${revKnopf('einsatz', e)}` : ''}${F.darf(1) && !fertig && !inRev(e) ? '<details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen">⋯</summary><div class="mehr-liste"><a href="#" data-a="esWeg">Einsatz löschen</a></div></details>' : ''}`;
}
export function einsatzAnsicht(el, id, { eingebettet = false } = {}) {
  const e = hol(id); EID = id;
  if (!e) { el.innerHTML = '<h1>Einsatz nicht gefunden</h1>'; return; }
  const a = hol(e.anlage), fertig = e.status === 'abgeschlossen', ed = F.darf(1) && !fertig, au = e.auftrag && hol(e.auftrag);
  const kopf = `${eingebettet ? '' : `<p class="pfad"><a href="#/">Übersicht</a> › <a href="#/anlage/${a?.id}/vorgaenge">${esc(F.anlageTitel(a))}</a> › Einsatz</p>
    <div class="titelzeile"><h1>${esc(EARTEN[e.art] || e.art)} <small class="mut">${esc(e.titel || '')}</small></h1><div class="knopfreihe">${!fertig && !au ? voKnopf('einsatz', e.id) : ''}${einsatzKnoepfe(e)}</div></div>`}
    <dl class="daten esauftrag${au?.intern ? ' intern' : ''}"><dt>Auftrag</dt><dd>${au ? `<b>${esc(auftragText(au))}</b> · ${esc(au.titel || '')}${au.intern ? '' : ` <a class="b mini imtext" href="#/auftrag/${esc(au.id)}">Auftrag öffnen</a>`}${F.darf(1) && au.intern ? ` <button class="b mini imtext" data-a="auUmwandeln" data-id="${au.id}">In Auftrag umwandeln</button>` : ''}` : '<span class="mut">ohne Auftrag (vor Version 1.4 angelegt)</span>'}</dd></dl>
    ${fertig ? revFassungen('einsatz', e) + protokollNeuHinweis(e) : revZeile('einsatz', e)}${folge(e)}`;
  if (fertig) { el.innerHTML = kopf + '<iframe class="protokoll" title="Protokoll" sandbox="allow-same-origin"></iframe>'; $('iframe.protokoll').srcdoc = e.protokoll || einsatzHtml(e); protokollNeuErzeugen('einsatz', e); return; }
  const om = liste('mangel', m => m.anlage === e.anlage && F.istOffen(m));
  el.innerHTML = kopf + `<div class="karte raster" id="esf">${felder([['titel', 'Titel', 'text'], ['datum', 'Datum', 'datum'], ['techniker', 'Techniker', 'liste', { werte: F.techniker }],
    ['grund', e.art === 'stoerung' ? 'Gemeldete Störung' : 'Auftrag / Grund des Einsatzes', 'textlang'], ['arbeiten', 'Durchgeführte Arbeiten', 'textlang', { zeilen: 4 }],
    ['ergebnis', 'Ergebnis', 'wahl', { werte: ['Anlage voll funktionsfähig', 'Eingeschränkt funktionsfähig', 'Nicht funktionsfähig', 'Weitere Arbeiten erforderlich'] }]], e, 'es-')}</div>
    ${e.art === 'sv' || e.art === 'abnahme' ? `<h2>Sachverständigenabnahme</h2><p class="mut">Mängel aus dem Bericht unten eintragen, je Zeile einen. Den Bericht als PDF unter Anlage › Dokumente ablegen.</p>
      <div class="karte raster" id="essv">${felder([['svName', 'Sachverständiger / Prüforganisation', 'text'], ['svDatum', 'Datum des SV-Berichts', 'datum'], ['svErgebnis', 'Ergebnis laut Bericht', 'wahl', { werte: ['ohne Mängel', 'geringfügige Mängel', 'wesentliche Mängel', 'gefährliche Mängel'] }]], e, 'es-')}</div>` : ''}
    ${e.art === 'aufschaltung' ? ASU.angaben(e, ed) : ''}
    ${e.art === 'errichtung' ? montage(e) : ''}
    ${e.art === 'uebergabe' ? `<h2>Übergabe</h2>${abnahmen(e)}<div class="karte raster" id="es-uebergabe">${felder([['uebergebender', 'Übergebender (Errichter)', 'liste', { werte: F.techniker }], ['uebernehmender', 'Übernehmender (Betreiber oder Beauftragter)', 'text', { max: 120 }]], { uebergebender: e.techniker, ...e }, 'es-')}</div>
      ${altCheckliste(e) ? `<div class="karte"><p class="mut klein">Bisherige Übergabe-Checkliste (vor 1.9.0):</p>${(e.checkliste || UEBERGABE).map((t, i) => `<label class="check"><input type="checkbox" data-c="esCheck" data-i="${i}" ${(e.checks || [])[i] ? 'checked' : ''}> ${esc(t)}</label>`).join('<br>')}</div>` : '<p class="mut klein">Die Punkte der Übergabe stehen im Abschnitt „Checkliste“.</p>'}` : ''}
    ${e.art === 'unterweisung' ? `<h2>Unterweisung</h2><div class="karte raster" id="es-unterweisung">${felder([['dauer', 'Dauer (h)', 'zahl'], ['unterweisender', 'Unterweisender', 'liste', { werte: F.techniker }], ['qualifikation', 'Qualifikation des Unterweisenden', 'text', { max: 120, platz: 'z. B. Fachkraft DIN 14675' }]], { unterweisender: e.techniker, ...e }, 'es-')}</div><p class="mut klein">Die Inhalte stehen im Abschnitt „Checkliste“.</p>` : ''}
    ${e.art === 'unterweisung' || e.art === 'uebergabe' ? personen(e) : ''}
    <h2>Mängel</h2><p class="mut">Hier ankreuzen, was bei diesem Einsatz behoben wurde. Beim Abschließen gilt es als abgestellt.</p>
    <div class="karte">${om.map(m => `<label class="check"><input type="checkbox" data-c="esMangel" data-id="${m.id}" ${(e.behoben || []).includes(m.id) ? 'checked' : ''}> ${esc(F.mangelOrt(m))}: ${escz(m.text)}</label>`).join('<br>') || '<span class="mut">keine offenen Mängel</span>'}</div>
    ${bisher(e)}
    ${NU.abschlussKarte('einsatz', e.id)}
    <h2>Unterschriften${inRev(e) ? ' zur Revision (Techniker ist Pflicht)' : ''}</h2><div class="sigs">${[['techniker', 'Techniker'], ['kunde', 'Betreiber / Kunde']].map(([r, t]) => `<div class="sig">${e.unterschriften?.[r] && !sigAlt(e, e.unterschriften[r]) ? `${sigHtml(e.unterschriften[r])}<small>${esc(e.unterschriften[r].name)} · ${esc(e.unterschriften[r].ts)}</small>` : '<div class="sigleer"></div>'}
      <button class="b klein" data-a="esSign" data-r="${r}">${t} unterschreibt</button>
      ${inRev(e) ? '' : `<label class="check es-papier"><input type="checkbox" data-c="esPapier" data-f="us_papier_${r}" ${papier(e, r) ? 'checked' : ''}> auf Papier unterschrieben</label>${r === 'kunde' ? `<label class="check es-papier"><input type="checkbox" data-c="esPapier" data-f="us_spaeter_kunde" ${e.us_spaeter_kunde ? 'checked' : ''}> unterschreibt später</label>` : ''}`}</div>`).join('')}</div>
    ${inRev(e) ? '' : `<p class="mut klein" id="es-zettel">Nachweis auf Papier: Der Abschluss braucht dann keine Unterschrift am Gerät. <label class="b klein imtext">Foto des Zettels anhängen<input type="file" accept="image/*" hidden data-c="esZettel"></label></p>`}
    ${ed ? `<div class="abschlusszeile">${FEHLT.id === e.id && fehltVor(e).length ? `<div class="fehler" id="es-fehlt" role="alert"><b>Vor dem Abschließen fehlt noch:</b><ul>${fehltVor(e).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}<button class="b primaer" data-a="esAbschluss">Abschließen</button></div>` : ''}`;
  $$('#haupt [id^="es-"][data-k]').forEach(i => i.addEventListener('change', () => speichere('einsatz', EID, { [i.dataset.k]: i.value })));
  if (!F.darf(1)) nurLesen(el); else if (!ed) $$('#haupt input,#haupt select,#haupt textarea').forEach(i => { i.disabled = true; });
}
/** Folgeschritte nach einer Errichtung (seit 1.7.0): entstehen an der Anlage und sind mit dem Auftrag verknüpft – kein neuer Auftrag */
function folge(e) {
  if (e.art !== 'errichtung') return '';
  const a = hol(e.anlage), L = liste('einsatz', x => x.id !== e.id && e.auftrag && x.auftrag === e.auftrag);
  const offen = FOLGE.filter(k => F.darf(1) && F.darfStarten(F.EINSATZ_TAET[k], a, e.auftrag));
  return `<div class="karte" id="esfolge"><b>Folgeschritte</b> <span class="mut">an der Anlage, mit dem Auftrag verknüpft</span>
    ${L.length ? `<ul class="schlicht">${L.map(x => `<li><a href="#/einsatz/${x.id}">${esc(EARTEN[x.art] || x.art)}: ${esc(x.titel || '')}</a> ${standMarke(x)}</li>`).join('')}</ul>` : ''}
    <div class="knopfreihe">${offen.map(k => `<button class="b klein" data-a="esFolge" data-art="${k}">＋ ${esc(EARTEN[k])}</button>`).join('')}</div></div>`;
}
/** Die Übergabe verweist auf jede Abnahme der Anlage */
function abnahmen(e) {
  const L = liste('einsatz', x => x.anlage === e.anlage && (x.art === 'abnahme' || x.art === 'sv')).sort((x, y) => sortDe(x.datum, y.datum));
  return L.length ? `<p class="mut" id="esabn">Abnahme: ${L.map(x => `<a href="#/einsatz/${x.id}">${de(x.svDatum || x.datum)} ${esc(x.svName || x.titel || '')}${x.svErgebnis ? ' – ' + esc(x.svErgebnis) : ''}</a> ${standMarke(x)}`).join(' · ')}</p>` : '<p class="mut" id="esabn">Zu dieser Anlage ist noch keine Abnahme erfasst.</p>';
}
A.esFolge = el => { const e = hol(EID); einsatzNeu(e.anlage, { art: el.dataset.art, auftrag: e.auftrag, folgeVon: e.id, techniker: e.techniker, titel: `${EARTEN[el.dataset.art]} ${F.anlageTitel(hol(e.anlage), true)}` }); };
function montage(e) {
  const L = [...(e.anforderungen || [])].sort((x, y) => (x.status !== 'offen') - (y.status !== 'offen') || sortDe(x.termin, y.termin));
  return `<h2>1 · Montage: Anforderungen und Zeitplan</h2><p class="mut">Z. B. Aufzugsfirma zur Ansteuerung, Ring im EG. Ein Termin erscheint als Termin der Art „Montage“.</p>
    <table class="liste eng"><thead><tr><th>Anforderung</th><th>Art</th><th>Termin</th><th>Beteiligte</th><th>Zuständig</th><th>Status</th><th></th></tr></thead><tbody>
    ${L.map(x => { const i = (e.anforderungen || []).indexOf(x); return `<tr><td>${esc(x.t)}</td><td>${esc(x.art)}</td><td>${de(x.termin)}</td><td>${esc(x.beteiligte || '')}</td><td>${esc(x.zustaendig || '')}</td>
      <td><select data-c="esAfStatus" data-i="${i}">${['offen', 'erledigt', 'entfällt'].map(s => `<option ${x.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><button class="b mini" data-a="esAfBearb" data-i="${i}">Bearbeiten</button>${x.art === 'Ansteuerung' && x.status === 'offen' ? ` <button class="b mini" data-a="esAfAnsteuerung" data-i="${i}">Ansteuerung anlegen</button>` : ''}</td></tr>`; }).join('')}</tbody></table>
    <button class="b klein" data-a="esAfNeu">＋ Anforderung</button>`;
}
/** Übergabe vor 1.9.0: Checkliste als Liste mit Haken (checks) – bleibt sichtbar, solange sie benutzt wurde und keine neuen Punkte (ck_) gesetzt sind */
export const altCheckliste = e => (e.checks || []).some(Boolean) && !Object.keys(e).some(k => k.startsWith('ck_'));
const ja = b => b ? 'ja' : '–';
function personen(e) {
  const L = e.personen || [];
  return `<h2>${e.art === 'unterweisung' ? 'Teilnehmer' : 'Unterwiesene Personen'}</h2><div class="karte">${e.thema ? felder([['thema', 'Inhalte der Unterweisung (bisherige Angabe)', 'textlang', { zeilen: 2 }]], e, 'es-') : ''}
    <table class="liste eng" id="es-personen"><thead><tr><th>Name</th><th>Funktion</th><th>Telefon</th><th>schlüssel&shy;berechtigt</th><th>entscheidungs&shy;berechtigt</th><th>Unterschrift</th><th></th></tr></thead><tbody>
    ${L.map((p, i) => `<tr><td>${esc(p.name)}</td><td>${esc(p.funktion || '')}</td><td>${esc(p.telefon || '')}</td><td>${ja(p.schluessel)}</td><td>${ja(p.entscheidung)}</td><td>${hatSig(p) ? `${sigHtml(p)}` : `<button class="b mini" data-a="esPersonSign" data-i="${i}">Unterschreiben</button>`}</td><td><button class="b loesch" data-a="esPersonWeg" data-i="${i}" aria-label="Person entfernen" title="Person entfernen">×</button></td></tr>`).join('')}</tbody></table>
    <button class="b klein" data-a="esPersonNeu">＋ Person</button><p class="mut klein">Wer nicht unterschreibt, bekommt im Ausdruck eine leere Unterschriftszeile.</p></div>`;
}
const setz = f => speichere('einsatz', EID, f);
A.esCheck = el => { const c = [...(hol(EID).checks || [])]; c[+el.dataset.i] = el.checked; setz({ checks: c }); };
A.esMangel = el => { const s = new Set(hol(EID).behoben || []); el.checked ? s.add(el.dataset.id) : s.delete(el.dataset.id); setz({ behoben: [...s] }); };
/** Arbeit einer Anforderung im Termin: die dieses Schritts, sonst (ohne Auftrag) die der Anlage */
const afArbeit = (e, t) => (AR.arbeitenFuer(t, { vorgang: e.id }).length ? { vorgang: e.id } : { anlage: e.anlage, ids: AR.arbeitenVon(t).filter(a => !a.auftrag && !F.terminMitQuartal(a.art)).map(a => a.id) });
async function afDialog(i) {
  const e = hol(EID), L = [...(e.anforderungen || [])], w = i >= 0 ? { ...L[i] } : { art: AF_ART[0], status: 'offen' }, T = hol(w.terminId);
  if (T?.datum) { w.termin = T.datum; w.zeit = T.zeit || ''; }      // im Kalender verlegt: Der Termin gilt
  const ok = await dialog(i >= 0 ? 'Anforderung bearbeiten' : 'Anforderung', `<div class="raster">${felder([['t', 'Bezeichnung', 'text', { pflicht: true, platz: 'z. B. Steuerung Aufzug' }], ['art', 'Art', 'wahl', { pflicht: true, altleer: true, werte: AF_ART }], ['termin', 'Termin', 'datum'], ['zeit', 'Uhrzeit', 'zeit'],
    ['beteiligte', 'Beteiligte (z. B. Aufzugsfirma)', 'text'], ['zustaendig', 'Zuständig', 'liste', { werte: F.techniker }], ['notiz', 'Notiz', 'textlang', { zeilen: 2 }]], w)}</div>`, {
    beiOk: d => {
      pflicht(d); const x = { ...w, ...lesen(d) };
      // Termin anderswo gelöscht: neuer Termin statt Schreiben in den gelöschten (der bliebe gelöscht, P1.2)
      // Vorhandener Termin: nur Geändertes schreiben, damit Arten, Uhrzeit bis und Tagesplan stehen bleiben (30.12.2026)
      const v = T ? verschieben(T, x.termin, x.zeit) : null, eigen = T && AR.arbeitenVon(T).length < 2, q = { jahr: +x.termin.slice(0, 4), quartal: Math.ceil(+x.termin.slice(5, 7) / 3) };
      if (x.termin) x.terminId = speichere('termin', T ? w.terminId : null, T ? { ...v, ...(v.datum && !T.anlagen ? q : {}), ...(eigen ? { techniker: x.zustaendig, notiz: `${x.t}${x.beteiligte ? ' – ' + x.beteiligte : ''}` } : ZW.namen(F.terminTechniker(T)).includes(x.zustaendig) || !x.zustaendig ? {} : { techniker: ZW.speicherform([...F.terminTechniker(T), x.zustaendig]) }), ...AR.erledigen(T, afArbeit(e, T), x.status !== 'offen') }
        : { anlage: e.anlage, datum: x.termin, zeit: x.zeit, ...q, art: 'Montage', ...(e.auftrag ? { auftrag: e.auftrag, vorgang: e.id } : {}), techniker: x.zustaendig, notiz: `${x.t}${x.beteiligte ? ' – ' + x.beteiligte : ''}`, erledigt: x.status !== 'offen' });
      else if (w.terminId) { const f = T && AR.loesen(T, afArbeit(e, T)); if (f) speichere('termin', T.id, f); else loesche(w.terminId); x.terminId = null; }      // andere Arbeiten am selben Termin bleiben
      if (i >= 0) L[i] = x; else L.push(x); setz({ anforderungen: L });
    }
  });
  if (ok) UI.neuZeichnen();
}
A.esAfNeu = () => afDialog(-1);
A.esAfBearb = el => afDialog(+el.dataset.i);
A.esAfStatus = el => { const L = [...hol(EID).anforderungen], x = L[+el.dataset.i]; x.status = el.value; if (x.terminId && hol(x.terminId)) speichere('termin', x.terminId, AR.erledigen(hol(x.terminId), afArbeit(hol(EID), hol(x.terminId)), el.value !== 'offen')); setz({ anforderungen: L }); };
A.esAfAnsteuerung = el => {
  const e = hol(EID), L = [...e.anforderungen], x = L[+el.dataset.i], a = hol(e.anlage);
  speichere('anlage', a.id, { steuer: [...(a.steuer || []), { id: 's' + Date.now().toString(36), gruppe: x.t, art: 'Sonstiges', bem: x.beteiligte || '' }] });
  x.status = 'erledigt'; setz({ anforderungen: L }); toast('Ansteuerung in der Anlage angelegt.'); UI.neuZeichnen();
};
A.esPersonNeu = async () => { const x = await dialog('Person', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true }], ['funktion', 'Funktion', 'text'], ['telefon', 'Telefon', 'tel'], ['schluessel', 'schlüsselberechtigt', 'check'], ['entscheidung', 'entscheidungsberechtigt', 'check']])}</div>`, { beiOk: d => { pflicht(d); return lesen(d); } }); if (x) { setz({ personen: [...(hol(EID).personen || []), x] }); UI.neuZeichnen(); } };
A.esPersonWeg = async el => { const L = [...(hol(EID).personen || [])], p = L[+el.dataset.i]; if (!p) return;
  if (hatSig(p) && !await frage('Person entfernen', `${p.name || 'Die Person'} hat schon unterschrieben. Die Unterschrift geht mit verloren.`, 'Entfernen')) return;
  L.splice(+el.dataset.i, 1); setz({ personen: L }); UI.neuZeichnen(); };
async function signieren(titel, name) {
  return dialog(titel, `${felder([['name', 'Name', 'text', { pflicht: true, std: name }]])}<canvas id="sigc" width="600" height="200" class="sigflaeche" aria-label="Unterschriftsfeld"></canvas><button type="button" class="b klein" id="sigl">Löschen</button>`, {
    beiOk: d => { pflicht(d); if (d._sig.leer()) throw new Error('Bitte unterschreiben.'); return { name: lesen(d).name, ...sigBinden(d._sig.striche(), 'einsatz:' + EID), sid: uid('u') }; }
  });
}
A.esPersonSign = async el => { const L = [...(hol(EID).personen || [])], p = L[+el.dataset.i], s = await signieren('Unterschrift ' + p.name, p.name); if (s) { L[+el.dataset.i] = { ...p, striche: s.striche, h: s.h, geraet: s.geraet, ts: s.ts, sid: s.sid }; setz({ personen: L }); UI.neuZeichnen(); } };
A.esSign = async el => { const r = el.dataset.r, s = await signieren(r === 'techniker' ? 'Unterschrift Techniker' : 'Unterschrift Betreiber', r === 'techniker' ? S.benutzer.name : ''); if (s) { setz({ unterschriften: { ...(hol(EID).unterschriften || {}), [r]: s } }); UI.neuZeichnen(); } };
A.esDruck = () => { const e = hol(EID); if (e.status === 'abgeschlossen' && protokollGesperrt(e)) return; drucken((e.status === 'abgeschlossen' && e.protokoll) || einsatzHtml(e)); };
A.esWeg = async () => { const e = hol(EID); if (e.rev || e.rev_nr) { toast('Ein schon einmal abgeschlossener Einsatz wird nicht gelöscht.', 'fehler'); return; } if (await frage('Einsatz löschen', 'Diesen Einsatz löschen?', 'Löschen')) { loesche(EID); for (const t of F.terminTeile({ vorgang: EID })) speichere('termin', t.id, AR.aendern(hol(t.id), { vorgang: EID }, { vorgang: '' })); for (const g of liste('aufgabe', x => x.vorgang === EID)) speichere('aufgabe', g.id, { vorgang: '' });   /* 1.9.0: Termine und Aufgaben bleiben ohne Phase */ const au = e.auftrag && hol(e.auftrag); if (au?.intern && !liste('einsatz', x => x.auftrag === au.id && x.id !== e.id).length) { for (const t of F.terminTeile({ auftrag: au.id })) speichere('termin', t.id, AR.umhaengen(hol(t.id), au.id)); loesche(au.id); } location.hash = `#/anlage/${e.anlage}/vorgaenge`; } };
/** Nachweis auf Papier (Vorgabe 18.12.2026): us_papier_<rolle> = { zeit, von } am Einsatz; ohne eigene Angabe gilt die Vorgabe „Nachweise üblicherweise auf Papier“ */
const papier = (e, r) => e['us_papier_' + r] !== undefined ? !!e['us_papier_' + r] : F.vorgaben().nachweis === 'papier' && !inRev(e) && !(e.unterschriften?.[r] && !sigAlt(e, e.unterschriften[r]));
let FEHLT = { id: '' };      // Einsatz, an dem der letzte Abschluss verweigert wurde: die fehlenden Punkte bleiben als Liste am Knopf stehen
A.esPapier = el => { setz({ [el.dataset.f]: el.checked ? { zeit: jetztIso(), von: S.benutzer?.name || '' } : null }); UI.neuZeichnen(); };
A.esZettel = async el => { const f = el.files[0], e = hol(EID); if (!f) return;
  await (await import('./speicher.js')).dateiAblegen({ anlage: e.anlage, name: f.name, kat: 'Unterschrift', bezug: 'vorgang:' + EID, blob: f });
  toast('Foto abgelegt' + (navigator.onLine === false ? ' – wird hochgeladen, sobald eine Verbindung besteht.' : '.')); };
/** Was vor dem Abschließen fehlt (Texte für die Liste am Knopf) */
function fehltVor(e) {
  const fehlt = [];
  const gilt = s => s && !sigAlt(e, s);       // in der Revision zählen Unterschriften der früheren Fassung nicht
  if (!e.arbeiten?.trim() && !['unterweisung', 'sv', 'abnahme', 'aufschaltung'].includes(e.art)) fehlt.push('Durchgeführte Arbeiten');
  if (e.art === 'aufschaltung') fehlt.push(...AS.fehlt(e, heute()));
  if ((e.art === 'sv' || e.art === 'abnahme') && !e.svErgebnis) fehlt.push('Ergebnis laut SV-Bericht');
  if (e.art === 'abnahme' && !e.svName?.trim()) fehlt.push('Sachverständiger');
  if (e.art === 'abnahme' && !e.svDatum) fehlt.push('Datum des SV-Berichts');
  if (!gilt(e.unterschriften?.techniker) && (inRev(e) || !papier(e, 'techniker'))) fehlt.push(inRev(e) ? 'neue Unterschrift des Technikers (Revision)' : 'Unterschrift des Technikers – am Gerät oder Haken „auf Papier unterschrieben“');
  if ((e.art === 'uebergabe' || e.art === 'unterweisung') && !gilt(e.unterschriften?.kunde) && !(e.personen || []).some(p => hatSig(p) && !sigAlt(e, p)) && (inRev(e) || !(papier(e, 'kunde') || e.us_spaeter_kunde)))
    fehlt.push('Unterschrift des Betreibers oder einer unterwiesenen Person – am Gerät, „auf Papier unterschrieben“ oder „unterschreibt später“');
  if ((e.anforderungen || []).some(x => x.status === 'offen')) fehlt.push('offene Montage-Anforderungen');
  return fehlt;
}
/** Neue Mängel aus dem Textfeld, eine Zeile je Mangel; „keine“ legt keinen an */
const neueZeilen = e => String(e.neueMaengel || '').split(/\r?\n/).map(z => z.trim()).filter(z => z && !F.NICHTS.test(z));
/** Passen Ergebnis und Mängel zusammen? Nur ein Hinweis in der Rückfrage; „Weitere Arbeiten erforderlich“ sagt nichts über Mängel */
function ergebnisHinweis(e) {
  const offen = liste('mangel', m => m.anlage === e.anlage && F.istOffen(m) && !(e.behoben || []).includes(m.id)), n = offen.length + neueZeilen(e).filter(z => !offen.some(m => m.text === z)).length;
  if (e.art === 'sv' || e.art === 'abnahme') return e.svErgebnis === 'ohne Mängel' ? '' : mangelWiderspruch('', e.svErgebnis, n);      // „ohne Mängel“ gilt für den SV-Bericht, nicht für alte Mängel der Anlage
  return e.ergebnis === 'Weitere Arbeiten erforderlich' ? '' : mangelWiderspruch('Anlage voll funktionsfähig', e.ergebnis, n);
}
A.esAbschluss = async () => {
  const e = hol(EID);
  if (fehltVor(e).length) { FEHLT = { id: e.id }; UI.neuZeichnen(); requestAnimationFrame(() => $('.abschlusszeile')?.scrollIntoView({ block: 'center' })); return; }      // Liste am Knopf, bleibt stehen (kein Toast)
  FEHLT = { id: '' };
  if (revSigFehlt(e)) { toast('Die Revision braucht eine neue Unterschrift des Technikers.', 'fehler'); return; }
  const offenA = liste('aufgabe', x => x.vorgang === e.id && !x.erledigt && !x.weg);   // 1.9.0: Erinnerung an offene Aufgaben der Phase
  const widerspruch = ergebnisHinweis(e);
  if (!await frage('Einsatz abschließen', [['ok', 'Wird gesperrt', 'Protokoll', 'danach nur noch als neue Fassung (Revision) änderbar'],
    e.geplantAm && e.datum === e.geplantAm && e.datum < heute() && !inRev(e) && ['vorher', 'Datum prüfen', `Eingetragen ist der ${de(e.datum)}`, 'das ist noch der Tag, an dem der Schritt angelegt wurde'],
    widerspruch && ['vorher', 'Ergebnis prüfen', widerspruch], e.art === 'aufschaltung' && ['vorher', 'Checkliste', AS.offenText(F.ckStand(e)).replace('Checkliste: ', '').trim()], termineZeile(e.id), offenA.length && ['vorher', offenA.length === 1 ? 'Aufgabe noch offen' : 'Aufgaben noch offen', zeilenListe(offenA.map(x => x.titel))]], 'Abschließen')) return;
  for (const mid of e.behoben || []) if (hol(mid)) speichere('mangel', mid, { status: 'behoben', behoben: { datum: [e.datum, hol(mid).datum].filter(Boolean).sort().at(-1), von: e.techniker, bem: `${EARTEN[e.art]}: ${e.titel || ''}`, einsatz: e.id } });
  const schon = new Set((e.neueMaengelIds || []).map(i => hol(i)?.text).filter(Boolean));     // Revision: beim ersten Abschluss angelegte Mängel nicht doppelt
  const neu = String(e.neueMaengel || '').split(/\r?\n/).filter(z => z.trim() && !F.NICHTS.test(z.trim()) && !schon.has(z.trim())).map(z => speichere('mangel', null, { anlage: e.anlage, datum: e.datum, von: e.techniker, text: z.trim(), art: 'Defekt', bezug: { typ: 'frei' }, status: 'offen', quelle: e.art === 'sv' || e.art === 'abnahme' ? 'Sachverständigenprüfung' : EARTEN[e.art], fotos: [] }));
  // Abschluss ganz oder gar nicht: Status, Unterschriften und Protokoll gehen als eine Änderung an den Server
  const pap = inRev(e) ? {} : Object.fromEntries(['techniker', 'kunde'].filter(r => e['us_papier_' + r] === undefined && papier(e, r)).map(r => ['us_papier_' + r, { zeit: jetztIso(), von: S.benutzer?.name || '' }]));   // Vorgabe „Papier“ festschreiben
  const ende = { ...revAbschlussFelder(e), ...pap, ...(e.geplantAm ? { geplantAm: '' } : {}), status: 'abgeschlossen', abgeschlossen: jetztIso(), neueMaengelIds: [...(inRev(e) ? e.neueMaengelIds || [] : []), ...neu] };
  if (e.art === 'aufschaltung') { const c = F.ckVon(e); Object.assign(ende, CL.festschreiben(e, c.vorgabe, c.tabAktiv ? c.tab.profil : null, { offen: c.offen })); }
  if ((e.art === 'unterweisung' || e.art === 'uebergabe') && !altCheckliste(e)) { const c = F.ckVon(e); Object.assign(ende, CL.festschreiben(e, c.vorgabe, c.tabAktiv ? c.tab.profil : null)); }   // 1.9.0: Haken und Texte der Checkliste festschreiben
  if (inRev(e)) { const U = { ...(e.unterschriften || {}) }; for (const r of Object.keys(U)) if (sigAlt(e, U[r])) delete U[r]; ende.unterschriften = U; ende.personen = (e.personen || []).map(p => sigAlt(e, p) ? ohneUnterschrift(p) : p); }
  speichere('einsatz', EID, { ...ende, protokoll: einsatzHtml({ ...e, ...ende }) }); vorgangBeenden('einsatz', EID);   // eigenständig: Vor-Ort-Eintrag schließen
  const au = e.auftrag && hol(e.auftrag);       // interner Auftrag: erledigt, wenn alle seine Einsätze abgeschlossen sind
  termineErledigen('vorgang', e.id);
  internerAuftragFertig(e.id);   // letzter Vorgang des internen Auftrags: Auftrag fertig, Zeiten vor Ort beendet (vorortui.js)
  let nw = 0; if (e.auftrag && !inRev(e)) nw = (await import('./auftragsbuch.js')).nachweiseAusBericht(e.auftrag, { anlage: e.anlage, tage: [], nr: e.id });   // 1.9.0: Buchungen dieser Phase nachgewiesen
  toast('Einsatz abgeschlossen.' + (nw ? ` ${nw === 1 ? '1 Buchung' : nw + ' Buchungen'} als nachgewiesen markiert.` : '')); UI.neuZeichnen();
};
