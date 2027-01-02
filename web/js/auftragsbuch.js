// BMA Servicebuch – Auftragsseite (seit 1.7.0, Spec 1.1/2): mehrere Anlagen, verknüpfte Vorgänge je Anlage, „＋ Vorgang“,
// Stunden, Material, Lieferscheine, Aufmaß und Nachweis-Stand. Die Kopfdaten bearbeitet weiter der Auftragsdialog (anlage.js).
import { A, UI, $, $$, esc, de, heute, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast, komma, zahl, mehrzahl, bestaetigen } from './kern.js';
import { inZukunft, nochGeliefert } from './angaben.js';
import { tagPruefen } from './vorortui.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import { loeschKnopf, PAPIERKORB } from './loeschknopf.js';
import * as BU from './buchung.js';
import { aufmassZeilen } from './aufmass.js';
import * as VO from './vorort.js';
import { standMarke } from './schrittstand.js';
import * as PE from './personen.js';
import * as ZW from './zuweisung.js';
import { istHandy } from './breite.js';
import { zuweisungHtml, zuweisungLesen, technikerZeile } from './zuweisungui.js';
import { termineNachziehen } from './terminzeit.js';

let AUID = '';
const VG_NAME = v => v.typ === 'pruefung' ? v.art : ({ instandsetzung: 'Instandsetzung', stoerung: 'Störungseinsatz', errichtung: 'Errichtung (alt)', abnahme: 'Begleitung Sachverständigenabnahme', uebergabe: 'Übergabe', aufschaltung: 'Aufschaltung', unterweisung: 'Unterweisung', sv: 'Begleitung Sachverständigenabnahme' }[v.art] || v.art);
const VG_HREF = v => v.typ === 'pruefung' ? `#/${F.ibnArt(v.art) ? 'ibn' : 'pruefung'}/${v.id}` : `#/einsatz/${v.id}`;
/** Abschnitte der Auftragsseite nach den Vorgängen (Stunden, Material …): (el, au) */
export const ABSCHNITTE = [];

/** Karte „Anlagen“ für den Reiter Übersicht (bis 1.11.0 auch „Verknüpft“; dieselben Vorgänge stehen in der Phasenliste) */
/** Mehrere Anlagen (30.12.2026): die Übersicht zeigt je Anlage eine eigene Karte; hier Techniker und Knöpfe dafür */
export function anlageKopf(au, aid) {
  AUID = au.id; const { zuwEd, neuS } = anlagenRechte(au);
  return { techniker: technikerZeile(ZW.fuerAnlage(au, aid)).replace(/^<br>/, ''), knoepfe: `${neuS && hol(aid) ? `<button class="b klein" data-a="auVorgang" data-au="${esc(au.id)}" data-anlage="${esc(aid)}" title="Schritt an dieser Anlage anlegen">＋ Schritt</button>` : ''}${zuwEd ? `<button class="b klein" data-a="auAnlageTechniker" data-id="${esc(aid)}" title="Techniker dieser Anlage zuweisen">Techniker</button><button class="b loesch" data-a="auAnlageWeg" data-id="${esc(aid)}" aria-label="Anlage aus dem Auftrag entfernen" title="Anlage aus dem Auftrag entfernen">×</button>` : ''}` };
}
export const anlageNeuKnopf = au => { AUID = au.id; return anlagenRechte(au).anEd ? '<button class="b klein" data-a="auAnlageNeu">＋ Anlage</button>' : ''; };
/** Wie am Server: Anlagen ändert, wer Aufträge ändern darf */
function anlagenRechte(au) {
  const zuw = F.auftragAnlagen(au).length > 1, anEd = F.darf(1) && (F.darfTaetig('auftraege') || !!au.intern), zuwEd = zuw && anEd;
  return { zuw, anEd, zuwEd, neuS: zuwEd && !au.intern && !F.auftragFertig(au) };
}
export function anlagenKarte(id) { const ziel = document.createElement('div'); auftragAnsicht(ziel, id, { ohneBuch: true }); return ziel.querySelector('#au-anlagen')?.outerHTML || ''; }
export function auftragAnsicht(el, id, { ohneBuch = false } = {}) {
  const au = hol(id); AUID = id; VORG = ''; PHN = null;
  if (!au) { el.innerHTML = '<h1>Auftrag nicht gefunden</h1><p><a href="#/vorgaenge">Zu den Vorgängen</a></p>'; return; }
  const AN = F.auftragAnlagen(au), ed = F.darf(1), V = F.verknuepft(id), { zuw, zuwEd, neuS } = anlagenRechte(au);
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › <a href="#/vorgaenge">Vorgänge</a> › Auftrag</p>
    <div class="titelzeile"><h1>Auftrag ${esc(au.nummer || '')} <small class="mut">${esc(au.titel || '')}</small></h1><div class="knopfreihe">${ed && (F.darfTaetig('auftraege') || au.intern) ? `<button class="b" data-a="auftragBearb" data-id="${id}">Bearbeiten</button>` : ''}${au.intern ? '' : `<button class="b" data-a="laufzettelWord" data-id="${id}">Laufzettel</button>`}</div></div>
    <p class="mut">${de(au.datum)} · ${esc(au.status || '')}${ZW.alle(au).length ? ' · ' + esc(ZW.namenText(ZW.alle(au))) : ''}${au.zone ? ` · Fahrzone ${esc(au.zone)}` : ''}</p>
    <div class="karte" id="au-anlagen"><div class="titelzeile"><h2>Anlagen <small class="mut">${AN.length}</small></h2>${anlageNeuKnopf(au)}</div>
      <ul class="schlicht">${AN.map((aid, i) => { const a = hol(aid); const kn = `${neuS ? `<button class="b mini" data-a="auVorgang" data-au="${esc(id)}" data-anlage="${esc(aid)}" title="Schritt an dieser Anlage anlegen">＋ Schritt</button> ` : ''}${zuwEd ? `<button class="b mini" data-a="auAnlageTechniker" data-id="${esc(aid)}" title="Techniker dieser Anlage zuweisen">Techniker</button>` : ''}${zuwEd ? ` <button class="b loesch" data-a="auAnlageWeg" data-id="${esc(aid)}" aria-label="Anlage aus dem Auftrag entfernen" title="Anlage aus dem Auftrag entfernen">×</button>` : ''}`;
        return `<li data-anlage="${esc(aid)}"${kn ? ' class="mit-zuw"' : ''}><span><a href="#/anlage/${esc(aid)}">${a ? esc(F.anlageTitel(a)) : 'Anlage nicht verfügbar'}</a>${i === 0 && zuw ? ' <small class="mut">(erste Anlage)</small>' : ''}${zuw ? technikerZeile(ZW.fuerAnlage(au, aid)) : ''}</span>${kn ? `<span class="knopfreihe">${kn}</span>` : ''}</li>`; }).join('')}</ul></div>
    <div class="karte" id="au-verknuepft"><div class="titelzeile"><h2>Verknüpft</h2>${ed ? '<button class="b primaer klein" data-a="auVorgang">＋ Vorgang</button>' : ''}</div>
      ${AN.map(aid => { const L = V.filter(v => v.anlage === aid), a = hol(aid); return `<div class="vk-gruppe" data-anlage="${esc(aid)}"><h3>${a ? esc(F.anlageTitel(a)) : esc(aid)}</h3>${L.length ? `<ul class="schlicht">${L.map(v => `<li><a href="${VG_HREF(v)}" data-vg="${esc(v.id)}">${de(v.datum)} · ${esc(VG_NAME(v))}</a> ${standMarke(v)}</li>`).join('')}</ul>` : '<p class="mut klein">keine Vorgänge</p>'}</div>`; }).join('')}
      ${(() => { const fremd = V.filter(v => !AN.includes(v.anlage)); return fremd.length ? `<div class="vk-gruppe"><h3>Andere Anlagen</h3><ul class="schlicht">${fremd.map(v => `<li><a href="${VG_HREF(v)}">${de(v.datum)} · ${esc(VG_NAME(v))}</a> ${standMarke(v)}</li>`).join('')}</ul></div>` : ''; })()}
      <p class="mut klein">Diese Vorgänge entstehen an der Anlage und sind hier nur verknüpft.</p></div>
    <div id="au-buch"></div>`;
  if (!ohneBuch) for (const f of ABSCHNITTE) f($('#au-buch', el), au);
}
/** Suchfenster „weitere Anlage“: ohne die schon gewählten; Anlagen desselben Objekts und Kunden stehen oben */
export async function weitereAnlage(AN) {
  const { waehle } = await import('./suchwahl.js'), G = AN.map(hol).filter(Boolean), OB = new Set(G.map(a => a.objekt).filter(Boolean)), KU = new Set(G.map(a => F.kundeVon(a)?.id).filter(Boolean));
  const grund = a => OB.has(a.objekt) ? 'gleiches Objekt' : KU.size && KU.has(F.kundeVon(a)?.id) ? 'gleicher Kunde' : '';
  return waehle('anlage', { titel: 'Anlage zum Auftrag hinzufügen', aus: AN, vorne: new Map(F.anlagen(a => !a.ehemalig && !a.zusammengefuehrt && grund(a)).map(a => [a.id, grund(a)])) });
}
const HAENGT = 'An dieser Anlage hängen Vorgänge des Auftrags; sie bleibt im Auftrag.';
export const anlageHaengt = (auId, aid) => F.verknuepft(auId).some(v => v.anlage === aid) ? HAENGT : '';
A.auAnlageNeu = async () => {
  const id = AUID, aid = await weitereAnlage(F.auftragAnlagen(hol(id))); if (!aid) return;
  const au = hol(id), AN = F.auftragAnlagen(au); if (AN.includes(aid)) { toast('Diese Anlage gehört schon zum Auftrag.'); return; }
  const { schritteFestlegen } = await import('./schritte.js');
  speichere('auftrag', id, { ...schritteFestlegen(au), anlagen: [...AN, aid], anlage: AN[0] || aid }); UI.neuZeichnen();
  if (!au.intern && !F.auftragFertig(au)) toast('Anlage hinzugefügt. Schritte dafür legt „＋ Schritt“ an.');
};
A.auAnlageWeg = async el => {
  const au = hol(AUID), aid = el.dataset.id;
  if (anlageHaengt(AUID, aid)) { toast(HAENGT, 'fehler'); return; }
  const weg = (await import('./schritte.js')).schritteStreichen(au, aid), n = Object.keys(weg).length;
  if (!await frage('Anlage entfernen', `Diese Anlage aus dem Auftrag entfernen?${n ? ` ${mehrzahl(n, 'geplanter Schritt entfällt', 'geplante Schritte entfallen')}.` : ''}`, 'Entfernen')) return;
  const AN = F.auftragAnlagen(au).filter(x => x !== aid); speichere('auftrag', AUID, { ...weg, anlagen: AN, anlage: AN[0], ...(au[ZW.feldname(aid)] ? ZW.anlageFeld(aid) : {}) }); UI.neuZeichnen();
};
/** Techniker einer Anlage zuweisen (29.12.2026), mit Hauptzuständigem dieser Anlage */
A.auAnlageTechniker = async el => {
  const au = hol(AUID), aid = el.dataset.id, a = hol(aid);
  const ok = await dialog('Techniker der Anlage', `<p class="mut">${a ? esc(F.anlageTitel(a, true)) : ''}</p><div class="raster">${zuweisungHtml(ZW.fuerAnlage(au, aid), { werte: F.techniker, id: 'at-techniker', hilfe: 'Zusätzlich zu den Technikern des Auftrags. Der Hauptzuständige kennzeichnet Stunden und Material dieser Anlage als nachgewiesen (verbucht), ebenso Projektleiter und Administrator.' })}</div>`, {
    beiOk: d => { const vorher = { ...hol(AUID) }; speichere('auftrag', AUID, ZW.anlageFeld(aid, zuweisungLesen(d))); termineNachziehen(vorher, hol(AUID)); } });
  if (ok) UI.neuZeichnen();
};
/** „＋ Schritt“ (Stufe 1 der Auftragskette): ein Dialog – Anlage und Schritt; legt das Büro an. Einsätze entstehen im Stand „geplant“, Prüfungen erst beim Starten */
A.auVorgang = async el => (await import('./schritte.js')).schrittDialog(el?.dataset.au || AUID, el?.dataset.anlage || '');

// ---------------------------------------------------------------- Stunden, Material, Lieferscheine, Aufmaß, Nachweis (Spec 2)
let VORG = '';   // 1.9.0: Abschnitte Zeiten/Material eines Phasenreiters zeigen und buchen nur diese Phase
let PHN = null;   // Lastenheft 16.12.2026 (1.0b): Phasen des Auftrags { id: Name } → Spalte „Phase“ und Auswahl beim Erfassen
/** Abschnitte Zeiten/Material des Auftrags: filter = Kennung der Phase, 'auftrag' (ohne Phase) oder '' (alle) */
export function auftragAbschnitt(el, auId, teile, { filter = '', phasen = {} } = {}) { const au = hol(auId); AUID = auId; VORG = filter; PHN = phasen; if (au) for (const i of teile) ABSCHNITTE[i](el, au); }   // PHN bleibt für die Dialoge dieser Seite
const phaseSp = x => PHN ? `<td>${esc(PHN[x.vorgang] || '')}</td>` : '';
const phaseKopf = () => PHN ? '<th>Schritt</th>' : '';
const phaseFeld = () => PHN && Object.keys(PHN).length ? [['vorgang', 'Schritt', 'wahl', { werte: Object.entries(PHN) }]] : [];
const phaseAus = x => VORG === 'auftrag' ? {} : PHN ? (x.vorgang ? { vorgang: x.vorgang } : {}) : phasenFelder();
const buchungen = id => liste('buchung', x => x.auftrag === id && !x.weg && ZW.passt(VORG, x, schrittAnlage));
const schrittFilter = () => VORG && VORG !== 'auftrag' && ZW.filterAnlage(VORG) === null ? VORG : '';      // Filter auf einen Schritt (nicht auf eine Anlage)
const phasenFelder = () => schrittFilter() ? { vorgang: schrittFilter() } : {};
const lieferscheine = id => liste('lieferschein', x => x.auftrag === id).sort((x, y) => String(x.datum).localeCompare(String(y.datum)));
const kundeVon = au => F.auftragskundeVon(au);
const fahrtAn = au => au.fahrtErfassen ?? ((au.grund || []).includes('Störungsbeseitigung') || F.verknuepft(au.id).some(v => v.art === 'stoerung'));
const anlName = aid => { const a = hol(aid); return a ? F.anlageTitel(a, true) : ''; };
const schrittAnlage = id => hol(id)?.anlage || '';
/** Anlage einer Buchung für die Tabelle: „ganzer Auftrag“ bei Buchungen ohne eigene Anlage (29.12.2026) */
const anlZelle = x => x.ohneAnlage ? '<span class="mut">ganzer Auftrag</span>' : esc(anlName(x.anlage));
/** Feld „Anlage“ beim Buchen (ab zwei Anlagen) und seine Auswertung: gewählt, sonst die des Schritts, sonst der ganze Auftrag */
const GANZ = '-', anlageFeld = AN => AN.length > 1 ? [['anlage', 'Anlage', 'wahl', { werte: [[GANZ, 'ganzer Auftrag (keine einzelne Anlage)'], ...AN.map(a => [a, anlName(a)])] }]] : [];
const anlageVorgabe = (au, AN) => AN.length < 2 ? {} : { anlage: ZW.filterAnlage(VORG) || (VORG ? schrittAnlage(schrittFilter()) : '') || (VORG ? '' : F.meineAnlage(au)) || GANZ };
/** gewählte Anlage + Schritt → { anlage, ohneAnlage? } einer Buchung */
const anlageAus = (wahl, vorgang, AN) => ZW.zielAnlage(wahl === GANZ ? '' : wahl, vorgang && schrittAnlage(vorgang), AN);
const nurHaupt = x => { const au = hol(x.auftrag); return au && F.darf(1) && !F.darfVerbuchen(au, x) ? `Nur ${ZW.hauptFuer(au, x).join(' oder ')} (hauptzuständig) oder ein Projektleiter kennzeichnet diese Zeile als nachgewiesen (verbucht)` : ''; };
const gesperrt = x => x.nachweis === 'nachgewiesen' && !!nurHaupt(x);      // verbuchte Zeile: ändern und löschen nur der Hauptzuständige und Projektleiter
const nachweisZelle = x => `<label class="check${nurHaupt(x) ? ' mut' : ''}" title="${nurHaupt(x) ? esc(nurHaupt(x)) + ' – ' : ''}${x.nachweis === 'nachgewiesen' ? `nachgewiesen ${esc(de(x.nachweisTs || ''))} (${x.nachweisQuelle === 'programm' ? 'im Programm' : 'von Hand'})` : 'noch nachzuweisen'}"><input type="checkbox" data-c="buNachweis" data-id="${x.id}" ${x.nachweis === 'nachgewiesen' ? 'checked' : ''} ${nurHaupt(x) ? 'disabled' : ''}> ${x.nachweis === 'nachgewiesen' ? 'nachgewiesen' : 'offen'}</label>`;
/** Lastenheft 16.12.2026 (1.14): Objekt der ersten Anlage des Auftrags bzw. der Anlage einer Stundenzeile – dessen Fahrzone gilt vor der des Kunden */
export const objektVonAuftrag = au => F.objektVon(hol(F.auftragAnlagen(au)[0])) || null;
const zoneQ = (au, x = null) => ({ kunde: kundeVon(au), auftrag: au, objekt: objektVonAuftrag(au), ...(x ? { zeile: x, zeileObjekt: x.anlage ? F.objektVon(hol(x.anlage)) : null } : {}) });
/** Objekte der Anlagen des Auftrags mit verschiedenen Fahrzonen → Hinweistext oder '' */
const zonenHinweis = au => { const Z = [...new Map(F.auftragAnlagen(au).map(id => F.objektVon(hol(id))).filter(o => o && String(o.zone || '').trim()).map(o => [o.id, o])).values()];
  return new Set(Z.map(o => String(o.zone).trim())).size > 1 ? `Objekte mit verschiedenen Fahrzonen: ${Z.map(o => `${o.name || 'Objekt'} (${o.zone})`).join(', ')}` : ''; };
/** wirksame Fahrzone je Stundenzeile (Zeile → Auftrag → Objekt → Kunde) */
const mitZone = (au, B) => B.map(x => x.typ === 'stunde' ? { ...x, zone: BU.fahrzoneFuer(zoneQ(au, x)) } : x);
const posName = (au, pid) => F.positionen(au).find(p => p.pid === pid)?.artikel || '';
/** Eventualpositionen (EP): beauftragte tragen im Aufmaß den Zusatz, nicht beauftragte zählen dort nicht mit und stehen als Zeile darunter */
const epText = (au, pid) => { const p = F.positionen(au).find(x => x.pid === pid); return p?.ep && p.ep_ok ? ' <small class="mut">(EP beauftragt)</small>' : ''; };
const epZeile = au => { const E = F.posEp(au); return E.length ? `<p class="mut klein" id="au-ep">Eventualpositionen, nicht beauftragt: ${E.map(p => esc([p.anz, p.einheit, p.artikel].filter(Boolean).join(' '))).join(' · ')}</p>` : ''; };
/** Handy (29.12.2026): eine Buchung ist eine Zeile – antippen öffnet die Einzelheiten, rechts der Haken „nachgewiesen“ in Daumengröße */
const zeileText = x => [de(x.datum), x.ohneAnlage || F.auftragAnlagen(hol(x.auftrag)).length > 1 ? (x.ohneAnlage ? 'ganzer Auftrag' : anlName(x.anlage)) : '', PHN?.[x.vorgang] || ''].filter(Boolean).join(' · ');
const buchungName = (au, x) => x.typ === 'stunde' ? x.techniker : `${x.typ === 'rueck' ? 'Rücklieferung ' : ''}${x.pid ? posName(au, x.pid) : x.text || ''}`;
const buchungMenge = x => x.typ === 'stunde' ? `${komma(x.std, 2)} h` : `${x.typ === 'rueck' ? '− ' : ''}${komma(x.menge, 3)}${x.einheit ? ' ' + x.einheit : ''}`;
const zeilenListe = (au, L, id) => `<p class="bu-kopf mut klein" aria-hidden="true">nachgewiesen</p><ul class="bu-zeilen" id="${id}">${L.map(x => `<li class="${x.typ === 'rueck' ? 'mut' : ''}"><button type="button" class="bu-auf" data-a="buDetails" data-id="${esc(x.id)}"><b>${esc(buchungName(au, x))}</b><small class="mut">${esc(zeileText(x))}${x.typ !== 'stunde' && !x.pid ? ' · nicht beauftragt' : ''}</small></button><b class="bu-menge">${esc(buchungMenge(x))}</b>
  <label class="bu-haken" title="${esc(nurHaupt(x) || 'nachgewiesen')}"><input type="checkbox" data-c="buNachweis" data-id="${esc(x.id)}" aria-label="${esc(`nachgewiesen: ${buchungName(au, x)}, ${de(x.datum)}`)}" ${x.nachweis === 'nachgewiesen' ? 'checked' : ''} ${nurHaupt(x) ? 'disabled' : ''}></label></li>`).join('')}</ul>`;
/** Einzelheiten einer Buchung (Handy): alles, was am PC in der Tabelle steht, und Löschen */
A.buDetails = async el => {
  const x = hol(el.dataset.id), au = x && hol(x.auftrag); if (!x) return;
  const st = x.typ === 'stunde', eigen = st && PE.schluessel(x.techniker) === PE.schluessel(S.benutzer.name), weg = (F.darfBuchen(au) || F.darf(1) && eigen) && !gesperrt(x);
  const Z = [['Datum', de(x.datum)], [st ? 'Techniker' : 'Material', esc(buchungName(au, x))], [st ? 'Stunden' : 'Menge', esc(buchungMenge(x))], ...(st ? [['Fahrzone', esc(BU.fahrzoneFuer(zoneQ(au, x)) || '')], ['Fahrzeit', x.fahrzeit != null ? komma(x.fahrzeit, 2) + ' h' : ''], ['Kilometer', esc(x.km ?? '')]] : [['Lieferschein', esc(lieferscheine(au.id).find(l => l.id === x.lieferschein)?.nummer || '')]]),
    ['Anlage', x.ohneAnlage ? 'ganzer Auftrag' : esc(anlName(x.anlage))], ['Schritt', esc(PHN?.[x.vorgang] || '')], ['Nachweis', x.nachweis === 'nachgewiesen' ? `nachgewiesen ${esc(de(x.nachweisTs || ''))}` : 'noch nachzuweisen'], ['Gebucht von', esc(x.von || '')]].filter(([, v]) => v);
  await dialog(st ? 'Stunden' : x.typ === 'rueck' ? 'Rücklieferung' : 'Lieferung', `<dl class="daten">${Z.map(([n, v]) => `<dt>${n}</dt><dd>${v}</dd>`).join('')}</dl>${nurHaupt(x) ? `<p class="mut klein">${esc(nurHaupt(x))}.</p>` : ''}`,
    { knoepfe: `${weg ? `<button type="button" class="b gefahr" data-a="buWeg" data-id="${esc(x.id)}">Löschen</button>` : ''}<button type="button" class="b primaer" data-zu>Schließen</button>` });
};
ABSCHNITTE.push((el, au) => {
  const B = buchungen(au.id), S_ = B.filter(x => x.typ === 'stunde').sort((x, y) => String(x.datum).localeCompare(String(y.datum)) || String(x.techniker).localeCompare(String(y.techniker))), ed = F.darfBuchen(au), eigen = x => F.darf(1) && x.typ === 'stunde' && PE.schluessel(x.techniker) === PE.schluessel(S.benutzer.name), fa = fahrtAn(au);
  const ohneHand = { ...zoneQ(au), auftrag: { ...au, zone: '' } }, kz = BU.fahrzoneFuer(ohneHand), kq = BU.fahrzoneQuelle(ohneHand), zh = zonenHinweis(au);
  el.insertAdjacentHTML('beforeend', `<div class="karte" id="au-stunden"><div class="titelzeile"><h2>Stunden <small class="mut">${komma(S_.reduce((s, x) => s + (+x.std || 0), 0), 2)} h</small></h2>${F.darf(1) ? '<button class="b klein" data-a="buStunde">＋ Stunden</button>' : ''}</div>
    <details class="bu-fahrt"${istHandy() ? '' : ' open'}><summary>Fahrzone, Fahrzeit, Kilometer</summary><div class="werkzeug"><label>Fahrzone für alle Nachweise <input id="au-zone" size="4" value="${esc(au.zone || '')}" placeholder="${esc(kz ? `aus ${kq === 'objekt' ? 'Objekt' : 'Kunde'}: ${kz}` : '–')}" data-c="auZone" ${ed ? '' : 'disabled'}></label>${ed && au.zone ? '<button type="button" class="b mini" data-a="auZoneAusObjekt" title="Überschriebene Fahrzone entfernen">↺ aus Objekt</button>' : ''}<small class="mut">${kz ? `${kq === 'objekt' ? 'Objekt' : 'Kunde'}: Zone ${esc(kz)}` : 'bei Objekt und Kunde keine Fahrzone hinterlegt'}${zh ? ` · ${esc(zh)}` : ''}</small>
      <label class="check"><input type="checkbox" id="au-fahrt" data-c="auFahrt" ${fa ? 'checked' : ''} ${ed ? '' : 'disabled'}> Fahrzeit und Kilometer erfassen</label></div></details>
    ${S_.length && istHandy() ? zeilenListe(au, S_, 'au-stundenliste') : S_.length ? `<table class="liste eng k-stunden" id="au-stundenliste"><thead><tr><th>Datum</th><th>Techniker</th><th>Stunden</th><th>Fahrzone</th>${fa ? '<th>Fahrzeit</th><th>km</th>' : ''}<th>Anlage</th>${phaseKopf()}<th>Nachweis</th><th></th></tr></thead><tbody>
      ${S_.map(x => `<tr><td>${de(x.datum)}</td><td>${esc(x.techniker)}</td><td>${komma(x.std, 2)}</td><td>${esc(BU.fahrzoneFuer(zoneQ(au, x)) || '–')}</td>${fa ? `<td>${x.fahrzeit != null ? komma(x.fahrzeit, 2) + ' h' : ''}</td><td>${x.km ?? ''}</td>` : ''}<td>${anlZelle(x)}</td>${phaseSp(x)}<td>${nachweisZelle(x)}</td><td>${(ed || eigen(x)) && !gesperrt(x) ? `<button class="b loesch" data-a="buWeg" data-id="${x.id}" aria-label="${esc(`${buchungName(au, x)}, ${de(x.datum)}`)}: Buchung löschen" title="Buchung löschen">${PAPIERKORB}</button>` : ''}</td></tr>`).join('')}</tbody></table>` : `<p class="leer klein">Noch keine Stunden. Eine Zeile je Tag und Techniker${F.auftragAnlagen(au).length > 1 ? ' und Anlage' : ''}.</p>`}</div>`);
}, (el, au) => {
  const B = buchungen(au.id).filter(x => x.typ !== 'stunde').sort((x, y) => String(x.datum).localeCompare(String(y.datum))), ed = F.darfBuchen(au), LS = lieferscheine(au.id);
  el.insertAdjacentHTML('beforeend', `<div class="karte" id="au-material"><div class="titelzeile"><h2>Material</h2>${ed ? '<div class="knopfreihe"><button class="b klein" data-a="buLieferung">＋ Lieferung</button><button class="b klein" data-a="buLieferung" data-rueck="1">＋ Rücklieferung</button></div>' : ''}</div>
    ${B.length && istHandy() ? zeilenListe(au, B, 'au-materialliste') : B.length ? `<table class="liste eng k-buchung" id="au-materialliste"><thead><tr><th>Datum</th><th>Position / Material</th><th>Menge</th><th>Lieferschein</th><th>Anlage</th>${phaseKopf()}<th>Nachweis</th><th></th></tr></thead><tbody>
      ${B.map(x => `<tr class="${x.typ === 'rueck' ? 'mut' : ''}"><td>${de(x.datum)}</td><td>${x.pid ? esc(posName(au, x.pid)) : `${esc(x.text || '')} <span class="marke gelb">nicht beauftragt</span>`}</td><td>${x.typ === 'rueck' ? '− ' : ''}${komma(x.menge, 3)}${x.einheit ? ' ' + esc(x.einheit) : ''}</td><td>${esc(LS.find(l => l.id === x.lieferschein)?.nummer || '')}</td><td>${anlZelle(x)}</td>${phaseSp(x)}<td>${nachweisZelle(x)}</td><td>${ed && !gesperrt(x) ? `<button class="b loesch" data-a="buWeg" data-id="${x.id}" aria-label="${esc(`${buchungName(au, x)}, ${de(x.datum)}`)}: Buchung löschen" title="Buchung löschen">${PAPIERKORB}</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="leer klein">Noch keine Lieferungen.</p>'}</div>
    <div class="karte" id="au-lieferscheine"><div class="titelzeile"><h2>Lieferscheine <small class="mut">${LS.length}</small></h2>${ed ? '<button class="b klein" data-a="lsNeu">＋ Lieferschein</button>' : ''}</div>
    ${LS.length ? `<ul class="schlicht ls-liste">${LS.map(l => { const n = buchungen(au.id).filter(x => x.lieferschein === l.id).length; return `<li data-ls="${l.id}"><span><b>${esc(l.nummer)}</b> · ${de(l.datum)}${l.anlage ? ' · ' + esc(anlName(l.anlage)) : ''} · ${mehrzahl(n, 'Zeile', 'Zeilen')}${l.datei ? ` · <button class="b mini imtext" data-a="lsDatei" data-id="${esc(l.datei)}">Beleg ansehen</button>` : ''}</span>${ed && !F.auftragFertig(au) ? loeschKnopf(`data-a="lsWeg" data-id="${esc(l.id)}"`, `Lieferschein ${l.nummer}: Löschen`) : ''}</li>`; }).join('')}</ul>` : '<p class="leer klein">Nur zur Übersicht, nicht zur Abrechnung. Foto oder PDF anhängbar.</p>'}</div>`);
}, (el, au) => {
  const Z = aufmassZeilen(au, mitZone(au, buchungen(au.id)), { gezaehlt: au.gezaehlt || {} }), ed = F.darf(1);
  el.insertAdjacentHTML('beforeend', `<div class="karte" id="au-aufmass"><h2>Aufmaß</h2><p class="mut klein">Verbraucht = geliefert − zurück, oder von Hand gezählt. Fahrzone = Techniker × Tage je Zone.</p>
    ${Z.length ? `<div class="tabelle-rahmen"><table class="liste eng k-aufmass" id="au-aufmassliste"><thead><tr><th>Position</th><th>Einheit</th><th>beauftragt</th><th>geliefert</th><th>zurück</th><th>verbraucht</th><th>gezählt</th><th>geleistet</th></tr></thead><tbody>
      ${Z.map(z => `<tr data-pid="${esc(z.pid)}" class="${z.zusatz ? 'warn' : ''}"><td>${esc(z.text)}${z.zusatz ? ' <span class="marke gelb">nicht beauftragt</span>' : ''}${epText(au, z.pid)}</td><td>${esc(z.einheit)}</td><td>${z.zusatz || z.fahrzone ? '' : komma(z.beauftragt, 3)}</td><td>${z.fahrzone ? '' : komma(z.geliefert, 3)}</td><td>${z.fahrzone ? '' : komma(z.zurueck, 3)}</td><td class="${!z.zusatz && !z.fahrzone && z.beauftragt && z.verbraucht > z.beauftragt ? 'rot' : ''}"><b>${komma(z.verbraucht, 3)}</b></td>
        <td>${z.fahrzone ? '' : `<input size="6" inputmode="decimal" data-c="auGezaehlt" data-pid="${esc(z.pid)}" value="${z.gezaehlt ? esc(String(au.gezaehlt[z.pid])) : ''}" placeholder="–" ${ed ? '' : 'disabled'} aria-label="gezählt">`}</td><td>${z.geleistet ? komma(z.geleistet, 2) + ' h' : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="leer klein">Keine Positionen und keine Buchungen.</p>'}${epZeile(au)}</div>`);
}, (el, au) => {
  const O = BU.offeneNachweise(buchungen(au.id)), nZ = O.filter(x => x.typ === 'stunde').length, nM = O.length - nZ, HZ = [...(au.hauptzustaendig ? [`${esc(au.hauptzustaendig)} (ganzer Auftrag)`] : []), ...F.auftragAnlagen(au).filter(a => ZW.fuerAnlage(au, a).haupt).map(a => `${esc(ZW.fuerAnlage(au, a).haupt)} (${esc(anlName(a))})`)];
  el.insertAdjacentHTML('beforeend', `<div class="karte" id="au-nachweis"><h2>Noch nachzuweisen <small class="mut">${O.length}</small></h2>${O.length && istHandy() ? `<p>${[nZ ? mehrzahl(nZ, 'Zeit', 'Zeiten') : '', nM ? `<a href="#/auftrag/${esc(au.id)}/material">${mehrzahl(nM, 'Materialbuchung', 'Materialbuchungen')}</a>` : ''].filter(Boolean).join(' und ')}</p>` : O.length ? `<ul class="schlicht">${O.map(x => `<li>${de(x.datum)} · ${x.typ === 'stunde' ? `${esc(x.techniker)} ${komma(x.std, 2)} h` : `${x.typ === 'rueck' ? 'Rücklieferung' : 'Lieferung'} ${komma(x.menge, 3)} ${esc(x.pid ? posName(au, x.pid) : x.text || '')}`} ${nachweisZelle(x)}</li>`).join('')}</ul>` : '<p class="mut klein">Alles nachgewiesen.</p>'}${HZ.length ? `<p class="klein" id="au-haupt">Als nachgewiesen (verbucht) kennzeichnet nur, wer hauptzuständig ist: ${HZ.join(' · ')}</p>` : ''}<p class="mut klein">Haken von Hand setzen; der Bericht einer Inbetriebnahme setzt sie für seine Tage selbst.</p></div>`);
});
A.auZone = el => { speichere('auftrag', AUID, { zone: el.value.trim() }); UI.neuZeichnen(); };
A.auZoneAusObjekt = () => { speichere('auftrag', AUID, { zone: '' }); UI.neuZeichnen(); };   // Lastenheft 16.12. (1.14): Überschreiben zurücknehmen
A.auFahrt = el => { speichere('auftrag', AUID, { fahrtErfassen: el.checked }); UI.neuZeichnen(); };
A.auGezaehlt = el => { const au = hol(AUID), G = { ...(au.gezaehlt || {}) }, v = el.value.trim(); if (v) { const z = zahl(v); if (!(z >= 0)) { toast('Bitte eine Zahl eintragen.', 'fehler'); return; } G[el.dataset.pid] = String(v); } else delete G[el.dataset.pid]; speichere('auftrag', AUID, { gezaehlt: G }); UI.neuZeichnen(); };
A.buNachweis = el => { const b = hol(el.dataset.id); if (!b) return; if (nurHaupt(b)) { toast(nurHaupt(b) + '.', 'fehler'); UI.neuZeichnen(); return; } speichere('buchung', b.id, el.checked ? BU.nachweisSetzen({}, { ts: jetztIso(), quelle: 'hand' }) : { nachweis: 'offen', nachweisTs: '', nachweisQuelle: '' }); UI.neuZeichnen(); };
A.buWeg = async el => { const b = hol(el.dataset.id); if (b && gesperrt(b)) { toast(nurHaupt(b) + '.', 'fehler'); return; } if (await frage('Buchung löschen', 'Diese Zeile löschen?', 'Löschen')) { loesche(el.dataset.id); el.closest('dialog')?.querySelector('[data-zu]')?.click(); UI.neuZeichnen(); } };
/** Vorgabe 19.12.2026 (22:20): „Stunden buchen“ schlägt für heute die eigene Zeit vor Ort vor (halbe Stunden), solange dafür noch keine Stunden gebucht sind */
const stundenHeute = au => { const z = VO.stundenVorschlaege(au, liste('buchung', x => x.auftrag === au.id && !x.weg), (a, b) => PE.schluessel(a) === PE.schluessel(b)).find(x => x.datum === heute() && PE.schluessel(x.techniker) === PE.schluessel(S.benutzer.name)); return z ? { std: komma(z.std, 2) } : {}; };
A.buStunde = async () => {
  const au = hol(AUID), AN = F.auftragAnlagen(au), fa = fahrtAn(au), zone = BU.fahrzoneFuer(zoneQ(au));
  const ok = await dialog('Stunden buchen', `<p class="mut">Eine Zeile je Tag und Techniker${AN.length > 1 ? ' und Anlage' : ''}. Die Fahrzone ist vorbelegt und je Zeile änderbar.</p><div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['techniker', 'Techniker', 'liste', { werte: F.techniker, pflicht: true }], ['std', 'Stunden', 'zahl', { pflicht: true, platz: 'z. B. 7,5' }], ['zone', 'Fahrzone', 'text', { max: 10 }],
    ...anlageFeld(AN), ...(fa ? [['fahrzeit', 'Fahrzeit (h)', 'zahl'], ['km', 'Kilometer', 'zahl']] : []), ...phaseFeld()], { datum: heute(), techniker: S.benutzer.name, zone, vorgang: schrittFilter(), ...anlageVorgabe(au, AN), ...stundenHeute(au) }, 'bs-')}</div>`, {
    beiOk: d => {
      pflicht(d); const x = lesen(d), vg = phaseAus(x), an = anlageAus(x.anlage, vg.vorgang, AN), z = BU.stundenZeile({ ...x, anlage: an.anlage, zone: x.zone && x.zone !== zone ? x.zone : '' });   // Zone nur speichern, wenn sie von Auftrag/Kunde abweicht
      if (!F.darfBuchen(au) && PE.schluessel(z.techniker) !== PE.schluessel(S.benutzer.name)) throw new Error('An diesem Auftrag buchst du nur deine eigenen Stunden: andere buchen der Projektleiter und die Techniker des Auftrags (Einstellungen › Benutzer & Rechte › Rechte).');
      if (liste('buchung', y => y.auftrag === AUID && !y.weg && (ZW.filterAnlage(VORG) !== null || ZW.passt(VORG, y, schrittAnlage))).some(y => y.typ === 'stunde' && y.datum === z.datum && y.techniker === z.techniker && (AN.length < 2 || (y.anlage === an.anlage && !!y.ohneAnlage === !!an.ohneAnlage)))) throw new Error(`Für ${z.techniker} am ${de(z.datum)} gibt es ${AN.length > 1 ? (an.ohneAnlage ? 'für den ganzen Auftrag' : 'an dieser Anlage') + ' ' : ''}schon eine Zeile. Bitte diese löschen und neu buchen.`);
      tagPruefen([z], d);
      speichere('buchung', null, { ...z, auftrag: AUID, ...an, ...vg, nachweis: 'offen', von: S.benutzer.name, erfasst: jetztIso() });
    }
  });
  if (ok) UI.neuZeichnen();
};
A.buLieferung = async el => {
  const au = hol(AUID), AN = F.auftragAnlagen(au), rueck = !!el.dataset.rueck, P = F.positionen(au), LS = lieferscheine(AUID);
  const ok = await dialog(rueck ? 'Rücklieferung' : 'Lieferung', `<div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['pid', 'Position', 'wahl', { werte: [...P.map(p => [p.pid, `${p.artikel} (${p.anz} ${p.einheit || ''})`]), ['-', '– Material ohne Position (nicht beauftragt) –']], pflicht: true }],
    ['text', 'Material', 'text', { max: 150, optional: 'nur ohne Position, dann nötig' }], ['menge', 'Menge', 'zahl', { pflicht: true }], ['einheit', 'Einheit', 'text', { max: 10, optional: 'nur ohne Position' }],
    ['lieferschein', 'Lieferschein', 'wahl', { werte: LS.map(l => [l.id, `${l.nummer} · ${de(l.datum)}`]) }], ...anlageFeld(AN), ...phaseFeld()], { datum: heute(), vorgang: schrittFilter(), ...anlageVorgabe(au, AN) }, 'bl-')}
    <div class="feld breit knopfreihe"><button type="button" class="b klein" data-a="blPosNeu">＋ Neue Position</button><button type="button" class="b klein" data-a="blLsNeu">＋ Neuer Lieferschein</button></div></div>`, {
    beiOk: d => {
      pflicht(d); const x = lesen(d);
      if (inZukunft(x.datum, heute())) throw new Error('Das Datum darf nicht in der Zukunft liegen.');
      if (x.pid !== '-' && String(x.text || '').trim()) throw new Error('Material nur ohne Position eintragen: Position „– Material ohne Position –“ wählen oder das Feld „Material“ leeren.');
      const z = BU.lieferungZeile({ ...x, anlage: '', pid: x.pid === '-' ? '' : x.pid, rueck });
      if (rueck) { const da = nochGeliefert(buchungen(AUID), { pid: z.pid || '', text: z.text || '' }); if (z.menge > da) bestaetigen(d, `Bisher ${da > 0 ? `sind nur ${komma(da, 2)}` : 'ist nichts'} geliefert, zurück gehen ${komma(z.menge, 2)}.`); }
      const vg = phaseAus(x); speichere('buchung', null, { ...z, auftrag: AUID, ...anlageAus(x.anlage, vg.vorgang, AN), ...vg, nachweis: 'offen', von: S.benutzer.name, erfasst: jetztIso() }); }
  });
  if (ok) UI.neuZeichnen();
};
/** Lieferschein anlegen → Kennung oder null (auch aus dem Lieferungsdialog: „＋ Neuer Lieferschein“) */
async function lieferscheinDialog() {
  const au = hol(AUID), AN = F.auftragAnlagen(au); let neu = null;
  await dialog('Lieferschein', `<div class="raster">${felder([['nummer', 'Lieferschein-Nr.', 'text', { pflicht: true, max: 40 }], ['datum', 'Datum', 'datum', { pflicht: true }], ...(AN.length > 1 ? [['anlage', 'Anlage', 'wahl', { werte: AN.map(a => [a, anlName(a)]) }]] : [])], { datum: heute() }, 'ls-')}
    <label class="feld breit"><span>Foto oder PDF</span><input type="file" id="ls-datei" accept="image/*,.pdf"></label></div>`, {
    beiOk: async d => { pflicht(d); const x = lesen(d), f = $('#ls-datei', d).files[0], id = 'ls' + uid(); const anlage = x.anlage || AN[0];
      let datei = ''; if (f) { const { dateiAblegen } = await import('./speicher.js'); datei = await dateiAblegen({ anlage, name: f.name, kat: 'Lieferschein', bezug: 'lieferschein:' + id, blob: f }); }
      speichere('lieferschein', id, { auftrag: AUID, nummer: x.nummer, datum: x.datum, anlage, ...(datei ? { datei } : {}) }); neu = id; return 'ok'; }
  });
  return neu;
}
A.lsNeu = async () => { if (await lieferscheinDialog()) UI.neuZeichnen(); };
A.blLsNeu = async el => {
  const d = el.closest('dialog'), id = await lieferscheinDialog(); if (!id) return;
  const l = hol(id), s = $('#bl-lieferschein', d); s.insertAdjacentHTML('beforeend', `<option value="${esc(id)}">${esc(l.nummer)} · ${esc(de(l.datum))}</option>`); s.value = id;
};
A.blPosNeu = async el => {
  const d = el.closest('dialog'); let pos = null;
  await dialog('Neue Position im Auftrag', `<div class="raster">${felder([['artikel', 'Artikel / Leistung', 'text', { pflicht: true, max: 150 }], ['anz', 'Anzahl (beauftragt)', 'zahl', { pflicht: true }], ['einheit', 'Einheit', 'text', { max: 10, pflicht: true, std: 'Stk.' }]], {}, 'np-')}</div>`, {
    beiOk: d2 => { pflicht(d2); const x = lesen(d2), z = zahl(x.anz); if (!(z > 0 && z <= 1e6)) throw new Error('Anzahl als Zahl größer 0.');
      const au = hol(AUID); pos = { pid: 'p' + Date.now().toString(36), anz: String(x.anz), einheit: x.einheit || '', artikel: x.artikel.trim() }; speichere('auftrag', AUID, { positionen: [...F.positionen(au), pos] }); }
  });
  if (!pos) return;
  const s = $('#bl-pid', d); s.insertAdjacentHTML('afterbegin', `<option value="${esc(pos.pid)}">${esc(pos.artikel)} (${esc(pos.anz)} ${esc(pos.einheit)})</option>`); s.value = pos.pid;
};
A.lsWeg = async el => {
  const l = hol(el.dataset.id); if (!l) return; const n = buchungen(l.auftrag).filter(x => x.lieferschein === l.id).length;
  if (await (await import('./loeschen.js')).satzLoeschen(l.id, 'Lieferschein', l.nummer, [...(l.datei ? [['weg', 'Geht mit', 'Beleg']] : []), ...(n ? [['bleibt', 'Bleibt', `${mehrzahl(n, 'Buchung', 'Buchungen')}, ohne Lieferschein`]] : [])])) UI.neuZeichnen();
};
A.lsDatei = async el => (await import('./dateifenster.js')).dateiZeigen({ id: el.dataset.id, name: 'Lieferschein' });
/** Nachweis im Programm: Buchungen eines Auftrags an den Tagen eines Berichts (IBN) als nachgewiesen kennzeichnen */
export function nachweiseAusBericht(auftragId, { anlage, tage, nr = '' }) {
  const T = new Set(tage || []), ts = jetztIso(), au = hol(auftragId); let n = 0;
  // 1.9.0: Buchungen dieser Phase (vorgang = nr) immer; Buchungen ohne Phase wie bisher über Tag und Anlage; Buchungen anderer Phasen nie
  for (const b of liste('buchung', x => x.auftrag === auftragId && !x.weg)) if (b.nachweis !== 'nachgewiesen' && F.darfVerbuchen(au, b) && (nr && b.vorgang === nr || !b.vorgang && T.has(b.datum) && (!b.anlage || !anlage || (b.anlage === anlage && !b.ohneAnlage)))) { speichere('buchung', b.id, BU.nachweisSetzen({}, { ts, nr, quelle: 'programm' })); n++; }
  return n;
}
