// BMA Servicebuch – Abschnitte eines Phasenreiters (1.9.0, Spec B3): Überblick, Dokumente, Mängel, Checkliste (Zeiten, Material, Aufgaben seit dem 16.12.2026,
// Notizen und Bemerkungen seit dem 29.12.2026 am Auftrag).
import { A, UI, $, $$, esc, escz, de, heute, jetztIso, uid, frage, toast, komma, dialog, felder, lesen } from './kern.js';
import { terminZeit } from './terminzeit.js';
import { artText } from './terminarten.js';
import * as AR from './arbeiten.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere, dateienListe, warteschlange, api } from './speicher.js';
import * as F from './fach.js';
import * as ZW from './zuweisung.js';
import * as PH from './phasen.js';
import * as AG from './aufgaben.js';
import { zeileHtml, datenHtml } from './eintragsliste.js';
import * as CL from './checklisten.js';
import * as ASU from './aufschaltungui.js';
import * as TB from './tab.js';
import * as PE from './planeditor.js';
import * as AH from './anhaenge.js';
import { menuepunkt, antragMarke, antraegeHtml, papierkorbZeigen, loeschen } from './loeschen.js';
import { kontext as anhangKontext } from './anhaengeui.js';

let PH_ = null;
let PLAENE = () => [];   // Pläne des Auftrags (planeditor.js wird beim Zeichnen nachgeladen)   // aktuelle Phase { id, quelle, art, anlage }
const art = () => PH_.quelle === 'einsatz' ? 'einsatz' : 'pruefung';
const offenePhase = v => v && v.status !== 'abgeschlossen' && v.status !== 'abgebrochen';
const darf = () => F.darf(1) && offenePhase(hol(PH_.id));

/** Abschnitt zeichnen; Rückgabe false, wenn der Abschnitt hier (noch) nicht gebaut ist */
export async function zeichnen(d, au, ph, abschnitt) {
  PH_ = ph;
  if (abschnitt === 'ueberblick') PLAENE = PE.planeDesAuftrags;
  const f = TEILE[abschnitt]; if (!f) return false;
  await f(d, au, ph); return true;
}
/** Kennzahlenzeile statt Kacheln (Spec 2026-12-11, B3): [schlüssel, wert, einzahl, mehrzahl, link, rotWennGrößerNull] */
export function kennzahlZeile(id, L) {
  return `<p class="kennzahlen" id="${id}">${L.map(([k, w, e, m, href, rot]) => { const n = Number(String(w).replace(/\./g, '').replace(',', '.')) || 0;   // „1.234,5“
    return `<a class="kz ${n ? (rot ? 'rot' : '') : 'null'}" data-k="${k}" ${href ? `href="${esc(href)}"` : ''}><b>${esc(w)}</b> ${esc(n === 1 ? e : m)}</a>`; }).join('<span class="mut"> · </span>')}</p>`;
}
/** Lastenheft 16.12.2026 (1.0b): aus einer Phase weitere Phasen desselben Auftrags anlegen (kein eigener Auftrag) */
const FOLGEARTEN = ['unterweisung', 'uebergabe', 'abnahme', 'aufschaltung', 'instandsetzung'];
export const folgeKarte = (au, ph) => { const a = hol(ph.anlage); if (!a || !F.darf(1) || F.auftragFertig(au)) return '';
  const L = FOLGEARTEN.filter(k => F.darfStarten(F.EINSATZ_TAET[k], a, au.id)); if (!L.length) return '';
  return `<details class="mehr punkte" id="ph-folge"><summary title="Weiteren Schritt in diesem Auftrag anlegen">＋ Schritt</summary><div class="mehr-liste">${L.map(k => `<button type="button" class="b klein" data-a="phFolge" data-art="${k}" data-au="${esc(au.id)}" data-ph="${esc(ph.id)}">${esc(PH.PHASENARTEN[k])}</button>`).join('')}</div></details>`; };
A.phFolge = async el => { const ph = hol(el.dataset.ph), au = hol(el.dataset.au); if (!ph || !au) return;
  (await import('./einsatz.js')).einsatzNeu(ph.anlage, { art: el.dataset.art, auftrag: au.id, folgeVon: ph.id, titel: au.titel || '', techniker: [].concat(ph.techniker || [])[0] || '' }); };
/** Zähler der Phase (Stunden, Material, Aufgaben, Mängel) – seit der Auftragskette Stufe 1 in der Kopfzeile der Phasen ohne „Überblick“ */
export function kennzahlenHtml(au, ph) {
  const B = liste('buchung', b => b.vorgang === ph.id), AU = liste('aufgabe', x => x.vorgang === ph.id && !x.weg);
  const K = PH.kennzahlen({ auftragId: au.id, phasenIds: [ph.id], buchungen: B, aufgaben: AU, dokumente: liste('dokument', () => true), maengel: liste('mangel', () => true), heute: heute(), offen: F.istOffen });
  const basis = `#/auftrag/${au.id}/phase-${ph.id}`, gibt = x => ['zeiten', 'material', 'aufgaben'].includes(x) ? `#/auftrag/${au.id}/${x}/${ph.id}` : (PH.ABSCHNITTE[ph.art] || []).includes(x) ? `${basis}/${x}` : '';
  return kennzahlZeile('ph-kennzahlen', [['stunden', komma(K.stunden, 2), 'h', 'h', gibt('zeiten')], ['material', K.positionen, 'Material', 'Material', gibt('material')], ['aufgaben', K.aufgabenOffen, 'Aufgabe offen', 'Aufgaben offen', gibt('aufgaben')],
    ...(K.aufgabenUeberfaellig ? [['ueberfaellig', K.aufgabenUeberfaellig, 'überfällig', 'überfällig', gibt('aufgaben'), true]] : []), ['maengel', K.maengelOffen, 'Mangel offen', 'Mängel offen', gibt('maengel'), true]]);
}
const plaeneKarte = (au, ph) => { const PL = PE.planeDesAuftrags(au); return PL.length ? `<div class="karte" id="ph-plaene"><h3>Pläne mit den Ebenen dieses Schritts</h3><ul class="schlicht">${PL.map(p => `<li><a href="#/plan/${esc(p.id)}?vorgang=${esc(ph.id)}&zurueck=${encodeURIComponent('#/auftrag/' + au.id + '/phase-' + ph.id)}">${esc(p.name)}</a></li>`).join('')}</ul></div>` : ''; };
const TEILE = {
  ueberblick(d, au, ph) {
    const B = liste('buchung', b => b.vorgang === ph.id), AU = liste('aufgabe', x => x.vorgang === ph.id && !x.weg);
    const K = PH.kennzahlen({ auftragId: au.id, phasenIds: [ph.id], buchungen: B, aufgaben: AU, dokumente: liste('dokument', () => true), maengel: liste('mangel', () => true), heute: heute(), offen: F.istOffen });
    const T = F.terminTeile({ auftrag: au.id, vorgang: ph.id }).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || '')));
    const offen = AU.filter(x => !x.erledigt);
    const basis = `#/auftrag/${au.id}/phase-${ph.id}`, gibt = x => ['zeiten', 'material', 'aufgaben'].includes(x) ? (au.id === '-' ? '' : `#/auftrag/${au.id}/${x}/${ph.id}`) : (PH.ABSCHNITTE[ph.art] || []).includes(x) ? `${basis}/${x}` : '';   // ohne geladenen Auftrag kein Verweis; 1.0b: am Auftrag, gefiltert auf die Phase
    d.innerHTML = `${kennzahlZeile('ph-kennzahlen', [['stunden', komma(K.stunden, 2), 'h', 'h', gibt('zeiten')], ['material', K.positionen, 'Material', 'Material', gibt('material')], ['aufgaben', K.aufgabenOffen, 'Aufgabe offen', 'Aufgaben offen', gibt('aufgaben')],
      ...(K.aufgabenUeberfaellig ? [['ueberfaellig', K.aufgabenUeberfaellig, 'überfällig', 'überfällig', gibt('aufgaben'), true]] : []), ['maengel', K.maengelOffen, 'Mangel offen', 'Mängel offen', gibt('maengel'), true]])}
      <div class="karte" id="ph-naechstes"><h3>Als Nächstes</h3>${(() => { const TT = T.filter(t => !t.erledigt).slice(0, 3), AA = offen.slice(0, 5);
        return TT.length || AA.length ? `<ul class="schlicht">${TT.map(t => `<li>📅 ${esc(terminZeit(t))} · ${esc(artText(t))}</li>`).join('')}${AA.map(x => `<li><label class="check"><input type="checkbox" data-c="agErledigt" data-id="${esc(x.id)}" ${darf() ? '' : 'disabled'}> <span>${esc(x.titel)}${x.frist ? ` <small class="${x.frist < heute() ? 'rot' : 'mut'}">bis ${de(x.frist)}</small>` : ''}</span></label></li>`).join('')}</ul>${offen.length > 5 && au.id !== '-' ? `<p class="klein"><a href="#/auftrag/${esc(au.id)}/phase-${esc(ph.id)}/aufgaben">alle ${offen.length} Aufgaben</a></p>` : ''}` : '<p class="leer">Nichts geplant.</p>'; })()}</div>
      ${(() => { const PL = PLAENE(au); return PL.length ? `<div class="karte" id="ph-plaene"><h3>Pläne mit den Ebenen dieses Schritts</h3><ul class="schlicht">${PL.map(p => `<li><a href="#/plan/${esc(p.id)}?vorgang=${esc(ph.id)}&zurueck=${encodeURIComponent('#/auftrag/' + au.id + '/phase-' + ph.id)}">${esc(p.name)}</a></li>`).join('')}</ul></div>` : ''; })()}`;
  },
  async dokumente(d, au, ph) {
    anhangKontext(au, (await import('./auftrag.js')).phasenVon(au.id));
    d.innerHTML = `<div class="karte" id="ph-dokumente"><div class="titelzeile"><h3>Dokumente</h3>${darf() ? `<button type="button" class="b klein" data-a="ahNeu" data-schritt="${esc(ph.id)}" data-anlage="${esc(ph.anlage || '')}">＋ Anhang</button>` : ''}</div><div id="ph-dokliste"><p class="mut">Lade …</p></div><p class="mut klein">Alle Dateien des Auftrags: <a href="#/auftrag/${esc(au.id)}/anhaenge">Anhänge</a></p></div>
      ${(PH.ABSCHNITTE[ph.art] || PH.ABSCHNITTE.errichtung).includes('ueberblick') ? '' : plaeneKarte(au, ph)}`;      // Phasen ohne „Überblick“: der Verweis auf die Pläne steht hier
    const bezug = 'vorgang:' + ph.id, ziel = d.querySelector('#ph-dokliste');   // vor dem Warten merken: Antwort nur in diese Phase
    const wl = (await warteschlange()).filter(f => f.bezug === bezug);
    let L = [], fehler = '';
    try { const r = await dateienListe(null, bezug); L = r.liste || []; } catch (e) { fehler = navigator.onLine === false ? 'ohne Verbindung – nur noch nicht hochgeladene Dateien' : e.message; }
    if (!ziel?.isConnected) return;   // inzwischen andere Phase oder anderer Abschnitt
    const Z = [...wl.map(f => ({ id: f.id, name: f.name, kat: f.kat, warte: true })), ...L];
    ziel.innerHTML = (fehler ? `<p class="mut klein">${esc(fehler)}</p>` : '') + (Z.length ? `<ul class="knopfspalte">${Z.map(f => `<li data-datei="${esc(f.id)}"><span><a href="#" data-a="phDateiAuf" data-id="${esc(f.id)}">${esc(f.name)}</a> <small class="mut">${esc(AH.artName(f.kat))}</small>${f.warte ? ' <span class="marke gelb">wartet auf Upload</span>' : ''}${antragMarke(f.id) && ' ' + antragMarke(f.id)}</span>${menuepunkt(f, 'datei', 'b loesch')}</li>`).join('')}</ul>` : '<p class="leer">Noch keine Dokumente.</p>');
  },
  checkliste(d, au, ph) { checkliste(d, ph); },
  maengel(d, au, ph) {
    const M = liste('mangel', m => (m.vorgang === ph.id || m.pruefung === ph.id) && F.mangelSichtbar(m));
    d.innerHTML = `<div class="karte" id="ph-maengel"><div class="titelzeile"><h3>Mängel dieses Schritts <small class="mut">${M.length}</small></h3>${anleitungLink('bedienung-maengel')}${darf() ? '<button class="b klein" data-a="phMangel">＋ Mangel</button>' : ''}</div>
      ${M.length ? `<ul class="schlicht">${M.map(m => `<li>${esc(F.mangelOrt(m))}: ${escz(m.text)} ${F.istOffen(m) ? '<span class="marke rot">offen</span>' : '<span class="marke gruen">behoben</span>'}</li>`).join('')}</ul>` : '<p class="leer">Keine Mängel.</p>'}
      <p class="mut klein">Erscheinen im Protokoll dieses Schritts und in der Mängelverfolgung der Anlage.</p></div>`;
  },
};
A.phMangel = async () => {
  const quelle = ['sv', 'abnahme'].includes(PH_.art) ? 'Sachverständigenprüfung' : PH.PHASENARTEN[PH_.art];
  const { mangelDialog } = await import('./anlage.js');
  if (await mangelDialog(PH_.anlage, null, { vorgang: PH_.id, ...(PH_.quelle === 'pruefung' ? { pruefung: PH_.id } : {}), quelle })) UI.neuZeichnen();
};
A.phDateiAuf = async el => { const name = el.textContent.trim(); await (await import('./dateifenster.js')).dateiZeigen({ id: el.dataset.id, name }); };

// ---------------------------------------------------------------- Aufgaben (B4): am Auftrag, nach Fälligkeit gegliedert (30.12.2026)
let AU_ = null;
const TAB_FOLGEN = ['In dieser Checkliste sind schon Punkte bearbeitet.', ['weg', 'Wird ausgeblendet', 'Punkte der bisherigen TAB'], ['bleibt', 'Bleibt erhalten', 'Haken an allen übrigen Punkten']];
let AG_ANLAGE = '', AG_VORGABE = '';   // Phase, mit der „＋ Aufgabe“ vorbelegt (gefilterte Liste)
/** Namen der Phasen eines Auftrags { id: Name } – Spalte und Auswahl „Phase“ */
export const phasenNamenVon = auId => { const AK = F.anlagenKennung(auId), je = F.mehrereAnlagen(hol(auId), F.verknuepft(auId)), ort = v => je && v.anlage ? ' · ' + AK.name(v.anlage) : ''; return Object.fromEntries([...liste('einsatz', e => e.auftrag === auId).map(v => [v.id, PH.PHASENARTEN[PH.phasenArt(v, 'einsatz')] + (v.titel ? ' · ' + v.titel : '') + ort(v)]), ...liste('pruefung', p => p.auftrag === auId).map(v => [v.id, PH.PHASENARTEN[PH.phasenArt(v, 'pruefung')] + ort(v)])]); };
/** Eine Aufgabe als Zeile der gemeinsamen Übersicht (eintragsliste.js), höchstens zwei Zeilen hoch (Timon, 31.12.2026): Haken, Titel, darunter Schritt und Benötigtes;
 *  die Frist steht am PC rechts, am Handy kurz vor dem Schritt. Klick zeigt alle Angaben vollständig */
function aufgabeZeile(x, { ed, P, pos, h, auId, anlageName }) {
  const t = x.termin && hol(x.termin), st = AG.aufgabeStatus(x, h), fertig = st === 'erledigt', abstand = fertig ? '' : AG.fristAbstand(x.frist, h);
  const am = fertig ? x.erledigtAm : x.frist, dazu = fertig ? x.erledigtVon : abstand, kurz = fertig ? [am && de(am), dazu].filter(Boolean).join(', ') : AG.fristKurz(x.frist, h);
  const rechts = am || dazu ? `${am ? `<span class="ag-datum">${esc(de(am))}</span> ` : ''}${dazu ? `<small>${esc(dazu)}</small>` : ''}` : '';
  const brauche = [x.benoetigt, ...(x.material || []).map(m => `${pos[m.pos]?.artikel || m.pos}: ${komma(m.menge, 3)}`)].filter(Boolean), wo = P[x.vorgang] || (anlageName ? anlageName(x) : '');
  const zeile1 = String(x.text || '').trim().split('\n')[0], anfang = zeile1.length > 120 ? zeile1.slice(0, 119) + '…' : zeile1;   // nur der Anfang: Vorlesehilfen lesen die Zeile ganz
  const rest = [wo, ...brauche].filter(Boolean).join(' · ') || anfang, unter = [antragMarke(x.id), kurz && `<span class="ag-kurz"><span class="nur-vorlesen">${fertig ? 'Erledigt' : 'Frist'}: </span>${esc(kurz)}</span>`, rest && `<span>${esc(rest)}</span>`].filter(Boolean).join(' ');
  const daten = datenHtml([['Beschreibung', x.text ? escz(x.text) : ''], ['Frist', x.frist ? esc(de(x.frist)) : ''], [P[x.vorgang] ? 'Schritt' : 'Anlage', esc(wo)], ['Benötigt', brauche.map(z => `<span class="ag-teil">${esc(z)}</span>`).join('')], ['Termin', t ? esc([terminZeit(t), artText(t)].filter(Boolean).join(' · ')) : '']]);
  const bearb = ed ? `<button type="button" class="b klein" data-a="agBearb" data-id="${esc(x.id)}" aria-label="Bearbeiten: ${esc(x.titel)}">Bearbeiten</button>` : '';
  return zeileHtml({ k: `${auId}|aufgabe|${x.id}`, did: `ag-mehr-${esc(x.id)}`, id: x.id, klasse: `ag-${st}${rest || antragMarke(x.id) ? '' : ' ag-ohne'}`, titel: esc(x.titel), unter,
    vor: `<label class="ag-haken"><input type="checkbox" data-c="agErledigt" data-id="${esc(x.id)}" ${x.erledigt ? 'checked' : ''} ${ed ? '' : 'disabled'} aria-label="Erledigt: ${esc(x.titel)}"></label>`,
    zellen: [rechts ? [fertig ? 'Erledigt' : 'Frist', rechts] : ['', '']],
    mehr: `${daten || '<p class="mut">Keine weiteren Angaben.</p>'}<div class="knopfreihe sl-knoepfe">${bearb ? `<span class="ag-schmal">${bearb}</span>` : ''}${P[x.vorgang] ? `<a class="b klein" href="#/auftrag/${esc(auId)}/phase-${esc(x.vorgang)}">Zum Schritt</a>` : ''}${menuepunkt(x, 'aufgabe', 'b loesch ag-weg', 'agWeg')}</div>`, bearb });
}
/** Aufgaben des Auftrags; filter: '' alle, 'auftrag' ohne Schritt, ein Schritt oder eine Anlage (zuweisung.js › passt) */
export function aufgabenListe(d, au, ed, filter = '') {
  AU_ = au.id; AG_ANLAGE = ZW.filterAnlage(filter) || ''; AG_VORGABE = filter && filter !== 'auftrag' && ZW.filterAnlage(filter) === null ? filter : '';
  const L = liste('aufgabe', x => x.auftrag === au.id && !x.weg && ZW.passt(filter, x, vg => hol(vg)?.anlage || '')), h = heute(), G = AG.gruppieren(L, h);
  const o = { ed, h, auId: au.id, P: phasenNamenVon(au.id), pos: Object.fromEntries((F.positionen(au) || []).map(p => [p.pid, p])) };
  if (F.mehrereAnlagen(au, F.verknuepft(au.id))) { const AK = F.anlagenKennung(au.id); o.anlageName = x => { const a = ZW.anlageVon(x); return a ? AK.name(a) : 'ganzer Auftrag'; }; }   // mehrere Anlagen: ohne Schritt steht dort die Anlage
  const n = L.filter(x => !x.erledigt).length, ueber = G.find(g => g.key === 'ueberfaellig')?.aufgaben.length || 0, zeilen = g => `<ul class="sl-liste">${g.aufgaben.map(x => aufgabeZeile(x, o)).join('')}</ul>`;
  const offen = G.filter(g => g.key !== 'erledigt'), fertig = G.find(g => g.key === 'erledigt');
  d.insertAdjacentHTML('beforeend', `<div id="ph-aufgaben"><div class="titelzeile"><p id="ag-stand">${n ? `<b>${n} offen</b>${ueber ? `, <b class="rot">${ueber} überfällig</b>` : ''}` : L.length ? 'Alles erledigt' : ''}</p>${ed ? `<button type="button" class="b" data-a="agNeu" data-vorgang="${esc(AG_VORGABE)}">＋ Aufgabe</button>` : ''}</div>
    ${L.length ? `<div class="sl ag" id="ag-liste">${offen.length ? `<div class="ag-rahmen">${offen.map(g => `<section class="sl-gruppe" data-gruppe="${g.key}"><h3>${g.name} <small>${g.aufgaben.length}</small></h3>${zeilen(g)}</section>`).join('')}</div>` : ''}
      ${fertig ? `<details class="sl-gruppe" id="ag-erledigt" data-gruppe="erledigt"><summary>${fertig.aufgaben.length} erledigt</summary>${zeilen(fertig)}</details>` : ''}</div>`
    : `<p class="leer">${filter ? (ZW.filterAnlage(filter) !== null ? 'Für diese Auswahl gibt es keine Aufgaben.' : filter === 'auftrag' ? 'Es gibt keine Aufgaben ohne Schritt.' : 'Zu diesem Schritt gibt es keine Aufgaben.') : 'Noch keine Aufgaben.'}</p>`}${antraegeHtml(au.id, 'aufgabe')}<div id="ag-korb"></div></div>`);
  papierkorbZeigen($('#ag-korb', d), au.id, 'aufgabe');
}
const matZeile = (P, m = {}) => `<div class="ag-mat"><select class="ag-pos" aria-label="Position"><option value="">– Position –</option>${P.map(p => `<option value="${esc(p.pid)}" ${p.pid === m.pos ? 'selected' : ''}>${esc(p.artikel)}</option>`).join('')}</select><input class="ag-menge" aria-label="Menge" inputmode="decimal" size="6" placeholder="Menge" value="${esc(m.menge ?? '')}"></div>`;
async function aufgabeDialog(x) {
  const au = hol(AU_), AN = F.auftragAnlagen(au), P = F.positionen(au) || [], pids = P.map(p => p.pid), PN = phasenNamenVon(AU_);
  const T = F.terminTeile({ auftrag: AU_ }).sort((a, b) => String(a.datum || '').localeCompare(String(b.datum || '')));
  const AW = AN.length > 1, werte = { ...x, anlage: x.ohneAnlage || !x.anlage ? '-' : x.anlage }, f = l => felder(l, werte, 'ag-'), schritte = Object.entries(PN);
  return dialog(x.id ? 'Aufgabe bearbeiten' : 'Neue Aufgabe', `<div class="raster">${f([['titel', 'Titel', 'text', { pflicht: true, max: 200, breit: true }], ['text', 'Beschreibung', 'textlang', { zeilen: 2 }],
      ['frist', 'Frist', 'datum', { breit: !schritte.length }], ...(schritte.length ? [['vorgang', 'Schritt', 'wahl', { werte: schritte }]] : []),
      ...(AW ? [['anlage', 'Anlage (ohne Schritt)', 'wahl', { breit: true, werte: [['-', 'ganzer Auftrag (keine einzelne Anlage)'], ...AN.map(a => [a, hol(a) ? F.anlageTitel(hol(a), true) : a])] }]] : [])])}
    <div class="ag-mitknopf">${f([['termin', 'Termin', 'wahl', { optional: true, werte: T.map(t => [t.id, `${terminZeit(t)} · ${artText(t)}`]) }]])}<button type="button" class="b" data-a="agTerminNeu" data-vorgang="${esc(x.vorgang || '')}">＋ Neuer Termin</button></div>
    ${f([['benoetigt', 'Benötigt (Material, Werkzeug, Zugang …)', 'text', { max: 500, breit: true }]])}
    ${P.length ? `<div class="feld breit"><span>Material aus den Positionen des Auftrags</span><div id="ag-material">${[...(x.material || []), {}].map(m => matZeile(P, m)).join('')}</div><button type="button" class="b klein ag-plus" data-a="agMatZeile">＋ Position</button></div>` : ''}</div>`, {
    beiOk: d => {
      const w = lesen(d), material = $$('.ag-mat', d).map(r => ({ pos: $('.ag-pos', r).value, menge: $('.ag-menge', r).value })).filter(m => m.pos || String(m.menge).trim());
      const vorgang = Object.keys(PN).length ? (w.vorgang || '') : (x.vorgang || ''), ziel = ZW.zielAnlage(vorgang || !w.anlage || w.anlage === '-' ? '' : w.anlage, vorgang && hol(vorgang)?.anlage, AN);
      const a = { ...AG.aufgabeBilden({ ...w, auftrag: AU_, vorgang, anlage: ziel.anlage || '', material, erledigt: !!x.erledigt }, pids), ...(ziel.ohneAnlage || x.ohneAnlage ? { ohneAnlage: !!ziel.ohneAnlage } : {}) };
      speichere('aufgabe', x.id || null, x.id ? a : { ...a, von: S.benutzer?.name || '' }); return true;
    } });
}
A.agMatZeile = () => $('#ag-material').insertAdjacentHTML('beforeend', matZeile(F.positionen(hol(AU_)) || []));
A.agNeu = async el => { if (await aufgabeDialog({ vorgang: el.dataset.vorgang || '', anlage: AG_ANLAGE })) UI.neuZeichnen(); };
A.agBearb = async el => { const x = hol(el.dataset.id); if (x && await aufgabeDialog(x)) UI.neuZeichnen(); };
/** Löschen (30.12.2026) nach den Regeln des laufenden Auftrags (loeschen.js); danach weiter mit der nächsten Zeile */
A.agWeg = async el => {
  const Z = () => $$('#ag-liste .sl-zeile').filter(z => z.checkVisibility()), nr = Z().indexOf(el.closest('.sl-zeile'));
  if (!await loeschen({ id: el.dataset.id }, 'aufgabe')) return;
  UI.neuZeichnen(); const R = Z(); (R[Math.min(nr, R.length - 1)]?.querySelector('.sl-kopf') || $('#ph-aufgaben [data-a="agNeu"]'))?.focus({ preventScroll: true });
};
A.agErledigt = el => {
  const id = el.dataset.id, an = el.checked, inListe = !!el.closest('#ag-liste'), OFFEN = () => $$('#ag-liste section [data-c="agErledigt"]'), nr = OFFEN().indexOf(el);
  speichere('aufgabe', id, an ? { erledigt: true, erledigtAm: heute(), erledigtVon: S.benutzer.name } : { erledigt: false, erledigtAm: '', erledigtVon: '' }); UI.neuZeichnen();
  if (!inListe) return;
  toast(`${an ? 'Erledigt' : 'Wieder offen'}: ${hol(id)?.titel || 'Aufgabe'}`);
  if (an) { const R = OFFEN(); (R[Math.min(nr, R.length - 1)] || $('#ag-erledigt > summary'))?.focus({ preventScroll: true }); }      // die Zeile steht jetzt unter „Erledigt“: weiter mit der nächsten
};
A.agTerminNeu = async el => {   // 1.9.0 (B11): Termin aus dem Aufgabendialog anlegen, Phase vorbelegt; der Aufgabendialog behält seine Eingaben
  const d = el.closest('dialog'), s = d && $('#ag-termin', d); if (!s) return;
  const tid = await (await import('./terminfenster.js')).terminDialog(null, { auftrag: AU_, aus: AU_, vorgang: el.dataset.vorgang || '' });
  const t = tid && AR.teil(hol(tid), { auftrag: AU_ }); if (!t) return;   // eine neue Serie liefert die Serie, nicht einen Termin
  s.insertAdjacentHTML('beforeend', `<option value="${esc(tid)}">${esc(terminZeit(t))} · ${esc(artText(t))}</option>`); s.value = tid;
};

// ---------------------------------------------------------------- Checkliste Unterweisung / Übergabe (B10), IBN „Abnahme & Aufschaltung“ mit TAB (Spec 2026-12-11)
export const ckListe = ph => ph.art === 'aufschaltung' ? F.ckListeVon(hol(ph.id)) : ph.art === 'unterweisung' ? 'unterweisung' : 'uebergabe';
export const ckVorgabe = ph => F.ckVon(hol(ph.id)).vorgabe;
const CK_TITEL = { unterweisung: 'Unterweisung', uebergabe: 'Übergabe', ibn: 'Abnahme & Aufschaltung', nsl: 'Aufschaltung zur NSL' };
const CK_DOK = { unterweisung: 'Unterweisungsprotokoll', uebergabe: 'Übergabebericht', aufschaltung: 'Aufschaltungsprotokoll' };
const QUELLE = { vorgang: 'nur für diesen Vorgang', objekt: 'aus dem Objekt', plz: 'aus der Postleitzahl vorgeschlagen', ort: 'aus dem Ort vorgeschlagen', keine: 'TAB nicht erkannt – bitte wählen' };
const objektVon = ph => { const a = hol(ph.anlage); return a?.objekt ? hol(a.objekt) : null; };
/** Kopf mit Auswahl der geltenden TAB (festgeschrieben: nur Anzeige) */
function tabKopf(v, ph, c, ed) {
  if (!v?.ckfest && !(F.TAB?.profile || []).length) return '<p class="ck-warnung hinweis gelb">⚠ Die Punkte der örtlichen TAB fehlen. Bitte einmal mit Verbindung zum Server öffnen.</p>';
  if (v?.ckfest) return v.cktab ? `<p class="ck-tab mut klein">Geltende TAB: <b>${esc(v.cktab.name)}</b>${v.cktab.stand ? ' · Stand ' + esc(v.cktab.stand) : ''}</p>` : '';
  const pr = c.tab.profil, ob = objektVon(ph), L = TB.profilListe(F.TAB);
  return `<div class="ck-tab knopfreihe"><label>Geltende TAB <select id="ck-tab" data-c="ckTab" ${ed ? '' : 'disabled'}>${L.map(x => `<option value="${esc(x.id)}" ${x.id === pr.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <small class="mut" id="ck-tabquelle">${esc(QUELLE[c.tab.quelle])}</small>${pr.url ? ` <a class="klein" href="${esc(pr.url)}" target="_blank" rel="noopener">Quelle ↗</a>` : ''}
    ${ed && ob && v?.tab && F.darf(1) ? '<button class="b mini" data-a="ckTabObjekt">als Standard für das Objekt</button>' : ''}${ed && v?.tab ? ' <button class="b mini" data-a="ckTabZurueck">wie Objekt/Ort</button>' : ''}</div>
    ${c.tab.hinweis ? `<p class="ck-hinweis hinweis">ℹ ${esc(c.tab.hinweis)}</p>` : ''}${pr.warnung ? `<p class="ck-warnung hinweis gelb">⚠ ${esc(pr.warnung)}</p>` : ''}`;
}
/** Aufschaltung zur Feuerwehr: Voraussetzungen aus anderen Vorgängen (nur Anzeige) */
function voraussetzungen(ph) {
  const p = hol(ph.id); if (ph.art !== 'aufschaltung' || ckListe(ph) !== 'ibn') return '';
  if (!p?.auftrag) return `<fieldset class="ck-gruppe" id="ck-voraus"><legend>Voraussetzungen aus anderen Vorgängen</legend><p class="mut klein">Ohne Auftrag – die Einweisung bitte im Betriebsbuch nachweisen.</p></fieldset>`;
  if (!hol(p.auftrag)) return `<fieldset class="ck-gruppe" id="ck-voraus"><legend>Voraussetzungen aus anderen Vorgängen</legend><p class="mut klein">Der Auftrag ist auf diesem Gerät nicht geladen. Ob die Einweisung erledigt ist, steht dort.</p></fieldset>`;
  const U = liste('einsatz', e => e.auftrag === p.auftrag && e.art === 'unterweisung' && !e.geloescht);
  const fertig = U.find(e => e.status === 'abgeschlossen'), u = fertig || U[0];
  const st = fertig ? '<span class="marke gruen">abgeschlossen ✓</span>' : u ? '<span class="marke blau">offen</span>' : '<span class="marke rot">fehlt</span>';
  return `<fieldset class="ck-gruppe" id="ck-voraus"><legend>Voraussetzungen aus anderen Vorgängen</legend><div class="ck-punkt">Einweisung der Betreiberpersonen (Vorgang Unterweisung) ${st}
    ${u ? ` <a class="klein" href="#/auftrag/${esc(p.auftrag)}/phase-${esc(u.id)}/checkliste">öffnen</a>` : ` <a class="klein" href="#/auftrag/${esc(p.auftrag)}/uebersicht">im Auftrag anlegen</a>`}</div>
    <p class="mut klein">Einige TABs (z. B. Peine, Gifhorn) verlangen die Einweisung vor der Aufschaltung.</p></fieldset>`;
}
// 29.12.2026 (Vorgabe): Die Checkliste „Abnahme & Aufschaltung“ steht nur im Vorgang „Aufschaltung“ zur Feuerwehr, nicht in der Inbetriebnahme.
/** „Liste drucken“: nur auf Wunsch, nicht Teil eines Protokolls */
A.ckDruck = () => {
  const v = hol(PH_.id), S_ = F.ckStand(v), a = hol(v.anlage), titel = esc(CK_TITEL[ckListe(PH_)]);
  const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${titel}</title><style>body{font:11pt sans-serif;margin:16mm}h1{font-size:15pt}h2{font-size:12pt;margin:12px 0 4px}li{margin:2px 0;list-style:none}</style></head><body>
    <h1>${titel}</h1><p>${esc(F.anlageTitel(a))} · ${esc(de(v.datum || heute()))}${F.ckTabText(v) ? ' · TAB: ' + esc(F.ckTabText(v)) : ''}</p>
    ${S_.map(g => `<h2>${esc(g.gruppe)}</h2><ul>${g.punkte.map(p => `<li>${p.an ? '☑' : '☐'} ${esc(p.text)}${p.wert ? ': ' + esc(p.wert) : ''}</li>`).join('')}</ul>`).join('')}</body></html>`;
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.sandbox = 'allow-same-origin allow-modals'; f.srcdoc = html; document.body.appendChild(f);
  f.onload = () => { try { f.contentWindow.print(); } catch (e) { toast('Drucken ist hier nicht möglich.', 'fehler'); } setTimeout(() => f.remove(), 60000); };
};
/** Übertragene Meldungen (31.12.2026): welche die Anlage an die NSL sendet, legt jeder Vorgang selbst fest; Haken = angekommen */
const meldungenHtml = (P, ed) => `<fieldset class="ck-gruppe" id="ck-meldungen"><legend>${CL.MELDUNGEN}</legend><p class="mut klein">Abhaken, was bei der NSL angekommen ist.</p>${P.map(p => `<div class="ck-punkt" data-punkt="${esc(p.id)}"><label class="check"><input type="checkbox" data-c="ckAn" data-id="${esc(p.id)}" ${p.an ? 'checked' : ''} ${ed ? '' : 'disabled'}> ${esc(p.text)}</label>${ed ? ` <button type="button" class="b loesch" data-a="ckMeldungWeg" data-id="${esc(p.id)}" aria-label="${esc(p.text)}: Entfernen" title="${esc(p.text)}: Entfernen">×</button>` : ''}</div>`).join('') || '<p class="leer">Noch keine Meldungen festgelegt.</p>'}${ed ? '<p class="knopfreihe links"><button type="button" class="b klein" data-a="ckMeldungNeu">＋ Meldungen</button></p>' : ''}</fieldset>`;
function checkliste(d, ph) {
  const v = hol(ph.id), ed = darf(), liste_ = ckListe(ph);
  if (ph.art === 'aufschaltung' && !liste_) { d.innerHTML = ASU.ohneZiel(v, ed); return; }
  const c = F.ckVon(v), S_ = CL.checklisteStand(v, c.vorgabe, c), z = CL.zaehlung(S_), n = z.erledigt;
  d.innerHTML = `<div class="karte" id="ph-checkliste"><div class="titelzeile"><h3>Checkliste ${CK_TITEL[liste_]} <small class="mut" id="ck-zahl">${c.offen ? `${n} von ${z.gesamt} erledigt` : `${n} angehakt`}</small></h3>${ph.art === 'aufschaltung' ? anleitungLink('bedienung-aufschaltung') : ''}${c.offen ? '<button type="button" class="b klein" data-a="ckDruck">Liste drucken</button>' : ''}</div>
    ${ph.art === 'aufschaltung' ? ASU.zielWahl(v, ed) : ''}${liste_ === 'nsl' ? '' : tabKopf(v, ph, c, ed)}
    <p class="mut klein">${c.offen ? `Kein Punkt ist vorbelegt – abhaken, was erledigt ist. Nur erledigte Punkte erscheinen im ${CK_DOK[ph.art]}. ${liste_ === 'nsl' ? '' : '<span class="marke rot">P</span> Norm-Pflicht · <span class="marke gelb">P-TAB</span> Pflicht laut TAB · '} <span class="marke grau">E</span> Empfehlung`
      : `Nur angehakte Punkte erscheinen im ${CK_DOK[liste_]}. <span class="marke rot">P</span> Norm-Pflicht (vorangekreuzt, abwählen mit Begründung) · <span class="marke gelb">P-TAB</span> Pflicht laut TAB${c.tabAktiv ? ' (vorangekreuzt)' : ''} · <span class="marke grau">E</span> Empfehlung`}</p>
    ${voraussetzungen(ph)}
    ${S_.map(gr => gr.gruppe === CL.MELDUNGEN ? meldungenHtml(gr.punkte, ed) : `<fieldset class="ck-gruppe"><legend>${esc(gr.gruppe)}</legend>${gr.punkte.map(p => `<div class="ck-punkt" data-punkt="${esc(p.id)}"><label class="check"><input type="checkbox" data-c="ckAn" data-id="${esc(p.id)}" ${p.an ? 'checked' : ''} ${ed ? '' : 'disabled'}> <span class="marke ${p.kat === 'P' ? 'rot' : p.kat === 'P-TAB' ? 'gelb' : 'grau'}">${esc(p.kat)}</span> ${esc(p.text)}</label>${p.eingabe ? ` <input class="ck-wert" aria-label="Angabe zu: ${esc(p.text)}" ${p.eingabe === 'd' ? 'type="date"' : 'maxlength="200"'} data-c="ckWert" data-id="${esc(p.id)}" value="${esc(p.wert || '')}" ${ed ? '' : 'disabled'}>` : ''}${p.tab ? ` <small class="mut ck-tabname">TAB ${esc(p.tab)}</small>` : ''}${p.norm ? ` <small class="mut">${esc(p.norm)}</small>` : ''}${p.grund && !p.an ? ` <small class="mut ck-grund">abgewählt: ${esc(p.grund)}</small>` : ''}${p.frei && ed ? ` <button class="b loesch" data-a="ckWeg" data-id="${esc(p.id)}" aria-label="${esc(p.text)}: Entfernen" title="${esc(p.text)}: Entfernen">×</button>` : ''}</div>`).join('')}</fieldset>`).join('')}
    ${ed ? `<div class="knopfreihe ck-neu"><input id="ck-neu-text" aria-label="Weiterer Punkt" maxlength="300" placeholder="Weiterer Punkt …"><select id="ck-neu-gruppe" aria-label="Gruppe des Punkts">${S_.filter(g => g.gruppe !== CL.MELDUNGEN).map(g => `<option>${esc(g.gruppe)}</option>`).join('')}${S_.some(g => g.gruppe === 'Weitere Punkte') ? '' : '<option>Weitere Punkte</option>'}</select><button class="b" data-a="ckNeu">＋ Punkt</button></div>` : ''}</div>`;
}
const ckArt = () => PH_.quelle === 'einsatz' ? 'einsatz' : 'pruefung';
const ckPunkt = id => F.ckStand(hol(PH_.id)).flatMap(g => g.punkte).find(x => x.id === id);
A.ckAn = async el => {
  const id = el.dataset.id, p = ckPunkt(id); if (!p) return;
  const alt = hol(PH_.id)?.['ck_' + id] || {}, cv = F.ckVon(hol(PH_.id)), tabAktiv = cv.tabAktiv;
  if (el.checked) { speichere(ckArt(), PH_.id, CL.punktFeld(id, { ...alt, an: true, grund: '' })); UI.neuZeichnen(); return; }
  let grund = '';
  if (!cv.offen && (p.kat === 'P' || (tabAktiv && p.kat === 'P-TAB'))) {      // ohne Vorbelegung (Abnahme & Aufschaltung) öffnet das Abwählen den Punkt nur wieder
    grund = await dialog('Pflichtpunkt abwählen', `<p>${esc(p.text)}</p>${felder([['grund', 'Begründung (erscheint nicht im Protokoll)', 'textlang', { pflicht: true, zeilen: 2, max: 300 }]], {}, 'ck-')}`, { okText: 'Abwählen', beiOk: d => { const g = lesen(d).grund; CL.abwahlPruefen(p, g, tabAktiv); return g; } });
    if (!grund) { el.checked = true; return; }
  }
  speichere(ckArt(), PH_.id, CL.punktFeld(id, { ...alt, an: false, grund })); UI.neuZeichnen();
};
A.ckWert = el => { const id = el.dataset.id, alt = hol(PH_.id)?.['ck_' + id] || {}, p = ckPunkt(id); const wert = el.value.trim().slice(0, 200); speichere(ckArt(), PH_.id, CL.punktFeld(id, { ...alt, an: wert ? true : (alt.an ?? p?.an ?? false), wert })); UI.neuZeichnen(); };   // ein eingetragener Wert hakt an
/** TAB für diesen Vorgang wählen; schon gesetzte Haken von TAB-Punkten bleiben gespeichert, erscheinen aber nur mit ihrem Profil */
A.ckTab = async el => {
  const v = hol(PH_.id), id = el.value, c = F.ckVon(v);
  if (id === c.tab.profil.id) return;
  const gesetzt = Object.keys(v || {}).some(k => k.startsWith('ck_') && v[k]);
  if (gesetzt && !await frage('TAB wechseln', TAB_FOLGEN, 'Wechseln')) { el.value = c.tab.profil.id; return; }
  speichere(ckArt(), PH_.id, { tab: id }); UI.neuZeichnen();
};
A.ckTabZurueck = async () => { const v = hol(PH_.id), gesetzt = Object.keys(v || {}).some(k => k.startsWith('ck_') && v[k]);
  if (gesetzt && !await frage('TAB wechseln', TAB_FOLGEN, 'Wechseln')) return;
  speichere(ckArt(), PH_.id, { tab: null }); UI.neuZeichnen(); };
A.ckTabObjekt = () => { const ob = objektVon(PH_), v = hol(PH_.id); if (!ob || !v?.tab) return; speichere('objekt', ob.id, { tab: v.tab }); speichere(ckArt(), PH_.id, { tab: null }); toast('TAB als Standard für das Objekt gespeichert.'); UI.neuZeichnen(); };
A.ckNeu = () => { const t = $('#ck-neu-text')?.value.trim(); if (!t) return; speichere(ckArt(), PH_.id, CL.freierPunkt(t, $('#ck-neu-gruppe')?.value || '', uid())); UI.neuZeichnen(); };
A.ckMeldungNeu = async () => {
  const W = CL.meldungenWahl(F.ckStand(hol(PH_.id)));
  const T = await dialog('Meldungen ergänzen', `${W.length ? `<fieldset class="feld"><legend>Welche Meldungen überträgt die Anlage noch?</legend>${W.map(t => `<label class="check"><input type="checkbox" name="ckm" value="${esc(t)}"> ${esc(t)}</label>`).join('')}</fieldset>` : ''}<div class="raster">${felder([['eigene', 'Eigene Meldungen, je Zeile eine', 'textlang', { zeilen: 3 }]], {}, 'ckm-')}</div>`, {
    okText: 'Hinzufügen', beiOk: d => { const x = [...$$('[name=ckm]:checked', d).map(e => e.value), ...String(lesen(d).eigene || '').split(/\r?\n/)].filter(t => t.trim()); if (!x.length) throw new Error('Bitte eine Meldung wählen oder eintragen.'); return x; } });
  if (!T) return;
  const v = hol(PH_.id), f = CL.meldungenDazu(T, F.ckStand(v), F.ckVon(v).vorgabe, uid);
  if (Object.keys(f).length) speichere(ckArt(), PH_.id, f); else toast('Diese Meldungen stehen schon in der Liste.'); UI.neuZeichnen();
};
A.ckMeldungWeg = async el => {
  const id = el.dataset.id, p = ckPunkt(id); if (!p || (p.an && !await frage('Meldung entfernen', `„${p.text}“ ist schon abgehakt. Trotzdem entfernen?`, 'Entfernen'))) return;
  speichere(ckArt(), PH_.id, { ['ck_' + id]: p.frei ? null : { ...CL.MELDUNG_WEG } }); UI.neuZeichnen();
};
A.ckWeg = async el => { if (await frage('Punkt entfernen', 'Diesen eigenen Punkt entfernen?', 'Entfernen')) { speichere(ckArt(), PH_.id, { ['ck_' + el.dataset.id]: null }); UI.neuZeichnen(); } };
