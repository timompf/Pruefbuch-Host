// BMA Servicebuch – Abschnitte eines Phasenreiters (1.9.0, Spec B3): Überblick, Dokumente, Notizen, Bemerkungen, Mängel, Checkliste (Zeiten, Material, Aufgaben seit dem 16.12.2026 am Auftrag).
// Notizen und Bemerkungen sind Notizen am Vorgang (je Notiz ein Feld no_<id>; Bemerkungen = Art „fürs Protokoll“).
import { A, UI, $, $$, esc, de, heute, jetztIso, uid, frage, toast, komma, dialog, felder, lesen } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere, dateiAblegen, dateiUrl, dateienListe, warteschlange, api } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as NO from './notizen.js';
import * as AG from './aufgaben.js';
import * as CL from './checklisten.js';
import * as ASU from './aufschaltungui.js';
import * as TB from './tab.js';
import * as PE from './planeditor.js';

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
    const T = liste('termin', t => t.vorgang === ph.id).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || '')));
    const offen = AU.filter(x => !x.erledigt);
    const basis = `#/auftrag/${au.id}/phase-${ph.id}`, gibt = x => ['zeiten', 'material', 'aufgaben'].includes(x) ? `#/auftrag/${au.id}/${x}/${ph.id}` : (PH.ABSCHNITTE[ph.art] || []).includes(x) ? `${basis}/${x}` : '';   // 1.0b: am Auftrag, gefiltert auf die Phase
    d.innerHTML = `${kennzahlZeile('ph-kennzahlen', [['stunden', komma(K.stunden, 2), 'h', 'h', gibt('zeiten')], ['material', K.positionen, 'Material', 'Material', gibt('material')], ['aufgaben', K.aufgabenOffen, 'Aufgabe offen', 'Aufgaben offen', gibt('aufgaben')],
      ...(K.aufgabenUeberfaellig ? [['ueberfaellig', K.aufgabenUeberfaellig, 'überfällig', 'überfällig', gibt('aufgaben'), true]] : []), ['maengel', K.maengelOffen, 'Mangel offen', 'Mängel offen', gibt('maengel'), true]])}
      <div class="karte" id="ph-naechstes"><h3>Als Nächstes</h3>${(() => { const TT = T.filter(t => !t.erledigt).slice(0, 3), AA = offen.slice(0, 5);
        return TT.length || AA.length ? `<ul class="schlicht">${TT.map(t => `<li>📅 ${de(t.datum)}${t.zeit ? ' ' + esc(t.zeit) : ''} · ${esc(t.art || '')}${t.notiz ? ` <small class="mut">${esc(t.notiz)}</small>` : ''}</li>`).join('')}${AA.map(x => `<li>☐ ${esc(x.titel)}${x.frist ? ` <small class="${x.frist < heute() ? 'rot' : 'mut'}">bis ${de(x.frist)}</small>` : ''}</li>`).join('')}</ul>${offen.length > 5 ? `<p class="klein"><a href="#/auftrag/${esc(au.id)}/phase-${esc(ph.id)}/aufgaben">alle ${offen.length} Aufgaben</a></p>` : ''}` : '<p class="leer">Nichts geplant.</p>'; })()}</div>
      ${(() => { const PL = PLAENE(au); return PL.length ? `<div class="karte" id="ph-plaene"><h3>Pläne mit den Ebenen dieses Schritts</h3><ul class="schlicht">${PL.map(p => `<li><a href="#/plan/${esc(p.id)}?vorgang=${esc(ph.id)}&zurueck=${encodeURIComponent('#/auftrag/' + au.id + '/phase-' + ph.id)}">${esc(p.name)}</a></li>`).join('')}</ul></div>` : ''; })()}`;
  },
  async dokumente(d, au, ph) {
    d.innerHTML = `<div class="karte" id="ph-dokumente"><div class="titelzeile"><h3>Dokumente</h3>${darf() ? `<div class="knopfreihe"><select id="ph-kat" aria-label="Kategorie der Datei"></select><label class="b klein">＋ Datei<input type="file" id="ph-datei" hidden data-c="phDatei"></label></div>` : ''}</div><div id="ph-dokliste"><p class="mut">Lade …</p></div></div>
      ${(PH.ABSCHNITTE[ph.art] || PH.ABSCHNITTE.errichtung).includes('ueberblick') ? '' : plaeneKarte(au, ph)}`;      // Phasen ohne „Überblick“: der Verweis auf die Pläne steht hier
    const bezug = 'vorgang:' + ph.id, ziel = d.querySelector('#ph-dokliste'), katSel = d.querySelector('#ph-kat');   // vor dem Warten merken: Antwort nur in diese Phase
    const wl = (await warteschlange()).filter(f => f.bezug === bezug);
    let L = [], kat = ['Dokumentation', 'Foto', 'Protokoll', 'Prüfbericht', 'Lieferschein', 'Sonstiges'], fehler = '';
    try { const r = await dateienListe(null, bezug); L = r.liste || []; if (r.kategorien?.length) kat = r.kategorien; } catch (e) { fehler = navigator.onLine === false ? 'ohne Verbindung – nur noch nicht hochgeladene Dateien' : e.message; }
    if (!ziel?.isConnected) return;   // inzwischen andere Phase oder anderer Abschnitt
    if (katSel) katSel.innerHTML = kat.map(k => `<option>${esc(k)}</option>`).join('');
    const Z = [...wl.map(f => ({ id: f.id, name: f.name, kat: f.kat, warte: true })), ...L];
    ziel.innerHTML = (fehler ? `<p class="mut klein">${esc(fehler)}</p>` : '') + (Z.length ? `<ul class="schlicht">${Z.map(f => `<li data-datei="${esc(f.id)}"><a href="#" data-a="phDateiAuf" data-id="${esc(f.id)}">${esc(f.name)}</a> <small class="mut">${esc(f.kat || '')}</small>${f.warte ? ' <span class="marke gelb">wartet auf Upload</span>' : ''}${F.darfDateiLoeschen(f) && !f.warte ? ` <button class="b mini gefahr" data-a="phDateiWeg" data-id="${esc(f.id)}">entfernen</button>` : ''}</li>`).join('')}</ul>` : '<p class="leer">Noch keine Dokumente.</p>');
  },
  checkliste(d, au, ph) { checkliste(d, ph); },
  notizen(d) { notizen(d, 'frei', 'Notizen', 'Freitext, erscheint nicht im Protokoll.'); },
  bemerkungen(d) { notizen(d, 'protokoll', 'Bemerkungen', 'Erscheinen im Protokoll dieses Schritts unter „Bemerkungen“.'); },
  maengel(d, au, ph) {
    const M = liste('mangel', m => (m.vorgang === ph.id || m.pruefung === ph.id) && F.mangelSichtbar(m));
    d.innerHTML = `<div class="karte" id="ph-maengel"><div class="titelzeile"><h3>Mängel dieses Schritts <small class="mut">${M.length}</small></h3>${darf() ? '<button class="b klein" data-a="phMangel">＋ Mangel</button>' : ''}</div>${anleitungLink('bedienung-maengel')}
      ${M.length ? `<ul class="schlicht">${M.map(m => `<li>${esc(F.mangelOrt(m))}: ${esc(m.text)} ${F.istOffen(m) ? '<span class="marke rot">offen</span>' : '<span class="marke gruen">behoben</span>'}</li>`).join('')}</ul>` : '<p class="leer">Keine Mängel.</p>'}
      <p class="mut klein">Erscheinen im Protokoll dieses Schritts und in der Mängelverfolgung der Anlage.</p></div>`;
  },
};
function notizen(d, nart, titel, hilfe) {
  const v = hol(PH_.id), N = NO.notizenAusPruefung(v).filter(n => n.art === nart || (nart === 'frei' && n.art === 'todo')), ed = darf();   // To-dos (z. B. von Geräten vor 1.9.0) bleiben unter Notizen sichtbar
  d.innerHTML = `<div class="karte" id="ph-${nart}"><h3>${esc(titel)} <small class="mut">${N.length}</small></h3><p class="mut klein">${esc(hilfe)}</p>
    ${N.length ? `<ul class="notizliste">${N.map(n => `<li>${n.art === 'todo' ? `<span class="marke gelb">To-do${n.erledigt ? ' erledigt' : ''}</span> ` : ''}${esc(n.text)} <small class="mut">${esc(n.von || '')} ${de(n.ts)}</small>${ed ? ` <button class="b mini" data-a="phNotizWeg" data-id="${esc(n.id)}">löschen</button>` : ''}</li>`).join('')}</ul>` : '<p class="leer">Noch nichts eingetragen.</p>'}
    ${ed ? `<div class="notizneu"><textarea id="ph-notiz" aria-label="${nart === 'protokoll' ? 'Bemerkung fürs Protokoll' : 'Notiz'}" rows="2" maxlength="2000" placeholder="${nart === 'protokoll' ? 'Bemerkung fürs Protokoll …' : 'Notiz …'}"></textarea><button class="b" data-a="phNotiz" data-art="${nart}">＋ Eintragen</button></div>` : ''}</div>`;
}
A.phNotiz = el => {
  const t = $('#ph-notiz')?.value.trim(); if (!t) return;
  const f = NO.notizFelder(el.dataset.art, t, jetztIso(), uid()); f[Object.keys(f)[0]].von = S.benutzer.name;
  speichere(art(), PH_.id, f); UI.neuZeichnen();
};
A.phNotizWeg = async el => {
  const k = 'no_' + el.dataset.id, n = hol(PH_.id)?.[k];
  if (n && await frage('Eintrag löschen', 'Diesen Eintrag löschen?', 'Löschen')) { speichere(art(), PH_.id, { [k]: { ...n, weg: true } }); UI.neuZeichnen(); }
};
A.phMangel = async () => {
  const quelle = ['sv', 'abnahme'].includes(PH_.art) ? 'Sachverständigenprüfung' : PH.PHASENARTEN[PH_.art];
  const { mangelDialog } = await import('./anlage.js');
  if (await mangelDialog(PH_.anlage, null, { vorgang: PH_.id, ...(PH_.quelle === 'pruefung' ? { pruefung: PH_.id } : {}), quelle })) UI.neuZeichnen();
};
A.phDatei = async el => {
  const f = el.files[0]; if (!f) return;
  await dateiAblegen({ anlage: PH_.anlage, name: f.name, kat: $('#ph-kat')?.value || 'Dokumentation', bezug: 'vorgang:' + PH_.id, blob: f });
  toast('Datei abgelegt' + (navigator.onLine === false ? ' – wird hochgeladen, sobald eine Verbindung besteht.' : '.')); UI.neuZeichnen();
};
A.phDateiAuf = async el => { try { window.open(await dateiUrl(el.dataset.id), '_blank'); } catch (e) { toast(e.message, 'fehler'); } };
A.phDateiWeg = async el => {
  if (!await frage('Datei entfernen', 'Datei in den Papierkorb des Servers verschieben?', 'Entfernen')) return;
  try { await api('dateien/' + el.dataset.id, { methode: 'DELETE' }); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); }
};

// ---------------------------------------------------------------- Aufgaben (B4): nur in ihrer Phase und im Reiter Gesamt
let AU_ = null;
const STATUSMARKE = { erledigt: '<span class="marke gruen">erledigt</span>', ueberfaellig: '<span class="marke rot">überfällig</span>', offen: '<span class="marke blau">offen</span>' };
let AG_VORGABE = '';   // Phase, mit der „＋ Aufgabe“ vorbelegt (gefilterte Liste)
/** Namen der Phasen eines Auftrags { id: Name } – Spalte und Auswahl „Phase“ */
export const phasenNamenVon = auId => Object.fromEntries([...liste('einsatz', e => e.auftrag === auId).map(v => [v.id, PH.PHASENARTEN[PH.phasenArt(v, 'einsatz')] + (v.titel ? ' · ' + v.titel : '')]), ...liste('pruefung', p => p.auftrag === auId).map(v => [v.id, PH.PHASENARTEN[PH.phasenArt(v, 'pruefung')]])]);
/** Liste der Aufgaben einer Phase (vorgang) bzw. aller Phasen (vorgang = null, Reiter Gesamt) */
export function aufgabenListe(d, au, vorgang, ed, filter = '') {   // filter (nur bei vorgang = null): Phase, 'auftrag' = ohne Phase (Lastenheft 16.12., 1.0b)
  AU_ = au.id; AG_VORGABE = vorgang || (filter && filter !== 'auftrag' ? filter : '');
  const L = liste('aufgabe', x => x.auftrag === au.id && !x.weg && (vorgang === null ? (!filter || (filter === 'auftrag' ? !x.vorgang : x.vorgang === filter)) : x.vorgang === vorgang))
    .sort((x, y) => (x.erledigt - y.erledigt) || String(x.frist || '9999').localeCompare(String(y.frist || '9999')) || String(x.titel).localeCompare(String(y.titel)));
  const P = phasenNamenVon(au.id);
  const pos = Object.fromEntries((F.positionen(au) || []).map(p => [p.pid, p]));
  const h = heute();
  d.insertAdjacentHTML('beforeend', `<div class="karte" id="ph-aufgaben"><div class="titelzeile"><h3>Aufgaben <small class="mut">${L.filter(x => !x.erledigt).length} offen</small></h3>${ed ? `<button class="b klein" data-a="agNeu" data-vorgang="${esc(AG_VORGABE)}">＋ Aufgabe</button>` : ''}</div>
    ${L.length ? `<table class="liste eng k-aufgabe" id="ag-liste"><thead><tr><th></th><th>Aufgabe</th><th>Frist</th>${vorgang === null ? '<th>Schritt</th>' : ''}<th>Benötigt</th><th>Termin</th><th>Status</th><th></th></tr></thead><tbody>${L.map(x => { const st = AG.aufgabeStatus(x, h), t = x.termin && hol(x.termin);
      return `<tr data-aufgabe="${esc(x.id)}" class="${st === 'ueberfaellig' ? 'rot' : ''}"><td><input type="checkbox" data-c="agErledigt" data-id="${esc(x.id)}" ${x.erledigt ? 'checked' : ''} ${ed ? '' : 'disabled'} aria-label="erledigt"></td>
        <td><b>${esc(x.titel)}</b>${x.text ? `<br><small>${esc(x.text)}</small>` : ''}</td><td>${x.frist ? de(x.frist) : '–'}</td>${vorgang === null ? `<td>${P[x.vorgang] ? `<a href="#/auftrag/${esc(au.id)}/aufgaben/${esc(x.vorgang)}">${esc(P[x.vorgang])}</a>` : '<span class="mut">ohne Schritt</span>'}</td>` : ''}
        <td>${esc(x.benoetigt || '')}${(x.material || []).map(m => `<br><small>${esc(pos[m.pos]?.artikel || m.pos)}: ${komma(m.menge, 3)}</small>`).join('')}</td><td>${t ? de(t.datum) + (t.zeit ? ' ' + esc(t.zeit) : '') : '–'}</td><td>${STATUSMARKE[st]}${x.erledigt && x.erledigtVon ? ` <small class="mut">${esc(x.erledigtVon)}</small>` : ''}</td>
        <td>${ed ? `<button class="b mini" data-a="agBearb" data-id="${esc(x.id)}">bearbeiten</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="leer">Keine Aufgaben.</p>'}</div>`);
}
async function aufgabeDialog(x) {
  const au = hol(AU_), P = F.positionen(au) || [], pids = P.map(p => p.pid), PN = phasenNamenVon(AU_);
  const T = liste('termin', t => t.auftrag === AU_).sort((a, b) => String(a.datum || '').localeCompare(String(b.datum || '')));
  const zeile = (m = {}) => `<div class="ag-mat knopfreihe"><select class="ag-pos" aria-label="Position"><option value="">– Position –</option>${P.map(p => `<option value="${esc(p.pid)}" ${p.pid === m.pos ? 'selected' : ''}>${esc(p.artikel)}</option>`).join('')}</select><input class="ag-menge" aria-label="Menge" inputmode="decimal" size="6" placeholder="Menge" value="${esc(m.menge ?? '')}"></div>`;
  return dialog(x.id ? 'Aufgabe bearbeiten' : 'Aufgabe', `<div class="raster">${felder([['titel', 'Titel', 'text', { pflicht: true, max: 200 }], ['frist', 'Frist (optional)', 'datum'], ['text', 'Beschreibung', 'textlang', { zeilen: 2 }],
      ['benoetigt', 'Benötigt (Material, Werkzeug, Zugang …)', 'text', { max: 500 }], ['termin', 'Termin (optional)', 'wahl', { werte: T.map(t => [t.id, `${de(t.datum)}${t.zeit ? ' ' + t.zeit : ''} · ${t.art || ''}`]) }],
      ...(Object.keys(PN).length ? [['vorgang', 'Schritt (optional)', 'wahl', { werte: Object.entries(PN) }]] : [])], x, 'ag-')}<div class="feld"><span class="leerlabel">&nbsp;</span><button type="button" class="b klein" data-a="agTerminNeu" data-vorgang="${esc(x.vorgang || '')}">＋ Neuer Termin</button></div>
    ${P.length ? `<div class="feld breit"><span>Material aus den Positionen des Auftrags</span><div id="ag-material">${[...(x.material || []), {}].map(zeile).join('')}</div><button type="button" class="b klein" data-a="agMatZeile">＋ Position</button></div>` : ''}</div>`, {
    beiOk: d => {
      const w = lesen(d), material = $$('.ag-mat', d).map(r => ({ pos: $('.ag-pos', r).value, menge: $('.ag-menge', r).value })).filter(m => m.pos || String(m.menge).trim());
      const vorgang = Object.keys(PN).length ? (w.vorgang || '') : (x.vorgang || ''), a = AG.aufgabeBilden({ ...w, auftrag: AU_, vorgang, anlage: vorgang ? hol(vorgang)?.anlage || '' : F.auftragAnlagen(au)[0] || '', material, erledigt: !!x.erledigt }, pids);
      speichere('aufgabe', x.id || null, a); return true;
    } });
}
A.agMatZeile = el => { const P = F.positionen(hol(AU_)) || []; $('#ag-material').insertAdjacentHTML('beforeend', `<div class="ag-mat knopfreihe"><select class="ag-pos" aria-label="Position"><option value="">– Position –</option>${P.map(p => `<option value="${esc(p.pid)}">${esc(p.artikel)}</option>`).join('')}</select><input class="ag-menge" aria-label="Menge" inputmode="decimal" size="6" placeholder="Menge"></div>`); };
A.agNeu = async el => { if (await aufgabeDialog({ vorgang: el.dataset.vorgang || '' })) UI.neuZeichnen(); };
A.agBearb = async el => { const x = hol(el.dataset.id); if (x && await aufgabeDialog(x)) UI.neuZeichnen(); };
A.agErledigt = el => { speichere('aufgabe', el.dataset.id, el.checked ? { erledigt: true, erledigtAm: heute(), erledigtVon: S.benutzer.name } : { erledigt: false, erledigtAm: '', erledigtVon: '' }); UI.neuZeichnen(); };
A.agTerminNeu = async el => {   // 1.9.0 (B11): Termin aus dem Aufgabendialog anlegen, Phase vorbelegt; der Aufgabendialog behält seine Eingaben
  const d = el.closest('dialog'), s = d && $('#ag-termin', d); if (!s) return;
  const tid = await (await import('./termine.js')).terminDialog(null, { auftrag: AU_, vorgang: el.dataset.vorgang || '' });
  const t = tid && hol(tid); if (!t) return;   // eine neue Serie liefert die Serie, nicht einen Termin
  s.insertAdjacentHTML('beforeend', `<option value="${esc(tid)}">${de(t.datum)}${t.zeit ? ' ' + esc(t.zeit) : ''} · ${esc(t.art || '')}</option>`); s.value = tid;
};

// ---------------------------------------------------------------- Checkliste Unterweisung / Übergabe (B10), IBN „Abnahme & Aufschaltung“ mit TAB (Spec 2026-12-11)
export const ckListe = ph => ph.art === 'aufschaltung' ? F.ckListeVon(hol(ph.id)) : ph.art === 'ibn' ? 'ibn' : ph.art === 'unterweisung' ? 'unterweisung' : 'uebergabe';
export const ckVorgabe = ph => F.ckVon(hol(ph.id)).vorgabe;
const CK_TITEL = { unterweisung: 'Unterweisung', uebergabe: 'Übergabe', ibn: 'Abnahme & Aufschaltung', nsl: 'Aufschaltung zur NSL' };
const CK_DOK = { unterweisung: 'Unterweisungsprotokoll', uebergabe: 'Übergabebericht', ibn: 'Inbetriebnahmeprotokoll', aufschaltung: 'Aufschaltungsprotokoll' };
const QUELLE = { vorgang: 'nur für diesen Vorgang', objekt: 'aus dem Objekt', plz: 'aus der Postleitzahl vorgeschlagen', ort: 'aus dem Ort vorgeschlagen', keine: 'TAB nicht erkannt – bitte wählen' };
const objektVon = ph => { const a = hol(ph.anlage); return a?.objekt ? hol(a.objekt) : null; };
/** Kopf mit Auswahl der geltenden TAB (festgeschrieben: nur Anzeige) */
function tabKopf(v, ph, c, ed) {
  if (!v?.ckfest && !(F.TAB?.profile || []).length) return '<p class="ck-warnung hinweis gelb">⚠ TAB-Datei nicht geladen (ohne Verbindung beim ersten Start?) – die Punkte der örtlichen TAB fehlen. Bitte einmal mit Verbindung öffnen.</p>';
  if (v?.ckfest) return v.cktab ? `<p class="ck-tab mut klein">Geltende TAB: <b>${esc(v.cktab.name)}</b>${v.cktab.stand ? ' · Stand ' + esc(v.cktab.stand) : ''}</p>` : '';
  const pr = c.tab.profil, ob = objektVon(ph), L = TB.profilListe(F.TAB);
  return `<div class="ck-tab knopfreihe"><label>Geltende TAB <select id="ck-tab" data-c="ckTab" ${ed ? '' : 'disabled'}>${L.map(x => `<option value="${esc(x.id)}" ${x.id === pr.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <small class="mut" id="ck-tabquelle">${esc(QUELLE[c.tab.quelle])}</small>${pr.url ? ` <a class="klein" href="${esc(pr.url)}" target="_blank" rel="noopener">Quelle ↗</a>` : ''}
    ${ed && ob && v?.tab && F.darf(1) ? '<button class="b mini" data-a="ckTabObjekt">als Standard für das Objekt</button>' : ''}${ed && v?.tab ? ' <button class="b mini" data-a="ckTabZurueck">wie Objekt/Ort</button>' : ''}</div>
    ${c.tab.hinweis ? `<p class="ck-hinweis hinweis">ℹ ${esc(c.tab.hinweis)}</p>` : ''}${pr.warnung ? `<p class="ck-warnung hinweis gelb">⚠ ${esc(pr.warnung)}</p>` : ''}`;
}
/** IBN: Voraussetzungen aus anderen Vorgängen (nur Anzeige) */
function voraussetzungen(ph) {
  const p = hol(ph.id); if (!['ibn', 'aufschaltung'].includes(ph.art) || ckListe(ph) !== 'ibn') return '';
  if (!p?.auftrag) return `<fieldset class="ck-gruppe" id="ck-voraus"><legend>Voraussetzungen aus anderen Vorgängen</legend><p class="mut klein">Ohne Auftrag – die Einweisung bitte im Betriebsbuch nachweisen.</p></fieldset>`;
  const U = liste('einsatz', e => e.auftrag === p.auftrag && e.art === 'unterweisung' && !e.geloescht);
  const fertig = U.find(e => e.status === 'abgeschlossen'), u = fertig || U[0];
  const st = fertig ? '<span class="marke gruen">abgeschlossen ✓</span>' : u ? '<span class="marke blau">offen</span>' : '<span class="marke rot">fehlt</span>';
  return `<fieldset class="ck-gruppe" id="ck-voraus"><legend>Voraussetzungen aus anderen Vorgängen</legend><div class="ck-punkt">Einweisung der Betreiberpersonen (Vorgang Unterweisung) ${st}
    ${u ? ` <a class="klein" href="#/auftrag/${esc(p.auftrag)}/phase-${esc(u.id)}/checkliste">öffnen</a>` : ` <a class="klein" href="#/auftrag/${esc(p.auftrag)}/uebersicht">im Auftrag anlegen</a>`}</div>
    <p class="mut klein">Einige TABs (z. B. Peine, Gifhorn) verlangen die Einweisung vor der Aufschaltung.</p></fieldset>`;
}
// Teil F (19.12.2026): Die Checkliste „Abnahme & Aufschaltung“ gibt es nur noch an einer Stelle – im Reiter „Checkliste“. Auf „Angaben“ steht ein Verweis (ibn.js).
/** „Liste drucken“: nur auf Wunsch, nicht Teil eines Protokolls */
A.ckDruck = () => {
  const v = hol(PH_.id), S_ = F.ckStand(v), a = hol(v.anlage), titel = esc(CK_TITEL[ckListe(PH_)]);
  const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${titel}</title><style>body{font:11pt sans-serif;margin:16mm}h1{font-size:15pt}h2{font-size:12pt;margin:12px 0 4px}li{margin:2px 0;list-style:none}</style></head><body>
    <h1>${titel}</h1><p>${esc(F.anlageTitel(a))} · ${esc(de(v.datum || heute()))}${F.ckTabText(v) ? ' · TAB: ' + esc(F.ckTabText(v)) : ''}</p>
    ${S_.map(g => `<h2>${esc(g.gruppe)}</h2><ul>${g.punkte.map(p => `<li>${p.an ? '☑' : '☐'} ${esc(p.text)}${p.wert ? ': ' + esc(p.wert) : ''}</li>`).join('')}</ul>`).join('')}</body></html>`;
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.sandbox = 'allow-same-origin allow-modals'; f.srcdoc = html; document.body.appendChild(f);
  f.onload = () => { try { f.contentWindow.print(); } catch (e) { toast('Drucken ist hier nicht möglich.', 'fehler'); } setTimeout(() => f.remove(), 60000); };
};
function checkliste(d, ph) {
  const v = hol(ph.id), ed = darf(), liste_ = ckListe(ph);
  if (ph.art === 'aufschaltung' && !liste_) { d.innerHTML = ASU.ohneZiel(v, ed); return; }
  const bei = F.ckBeiAufschaltung(v);      // nur eine Stelle: Mit einer Aufschaltung zur Feuerwehr im Auftrag führt die Checkliste dort weiter
  if (bei) { const z = CL.zaehlung(F.ckStand(bei)); d.innerHTML = `<div class="karte" id="ph-checkliste"><h3>Checkliste Abnahme & Aufschaltung</h3><p id="ck-verweis">Die Checkliste liegt im Vorgang „Aufschaltung“ dieses Auftrags: <b>${z.erledigt} von ${z.gesamt} erledigt</b>.</p><p><a class="b primaer" href="${esc(PH.vorgangLink(bei))}/checkliste">Checkliste öffnen</a></p></div>`; return; }
  if (ph.art === 'ibn' && !v?.ckab) { d.innerHTML = `<div class="karte" id="ph-checkliste"><h3>Checkliste Abnahme & Aufschaltung</h3><p class="leer">Diese Inbetriebnahme wurde vor der Checkliste angelegt – die Punkte stehen in den Prüfpunkten.</p></div>`; return; }
  const c = F.ckVon(v), S_ = CL.checklisteStand(v, c.vorgabe, { tabAktiv: c.tabAktiv, offen: c.offen }), z = CL.zaehlung(S_), n = z.erledigt;
  d.innerHTML = `<div class="karte" id="ph-checkliste"><div class="titelzeile"><h3>Checkliste ${CK_TITEL[liste_]} <small class="mut" id="ck-zahl">${c.offen ? `${n} von ${z.gesamt} erledigt` : `${n} angehakt`}</small></h3>${c.offen ? '<button type="button" class="b klein" data-a="ckDruck">Liste drucken</button>' : ''}</div>
    ${ph.art === 'aufschaltung' ? anleitungLink('bedienung-aufschaltung') + ASU.zielWahl(v, ed) : ''}${liste_ === 'nsl' ? '' : tabKopf(v, ph, c, ed)}
    <p class="mut klein">${c.offen ? `Kein Punkt ist vorbelegt – abhaken, was erledigt ist. Nur erledigte Punkte erscheinen im ${CK_DOK[ph.art]}. ${liste_ === 'nsl' ? '' : '<span class="marke rot">P</span> Norm-Pflicht · <span class="marke gelb">P-TAB</span> Pflicht laut TAB · '} <span class="marke grau">E</span> Empfehlung`
      : `Nur angehakte Punkte erscheinen im ${CK_DOK[liste_]}. <span class="marke rot">P</span> Norm-Pflicht (vorangekreuzt, abwählen mit Begründung) · <span class="marke gelb">P-TAB</span> Pflicht laut TAB${c.tabAktiv ? ' (vorangekreuzt)' : ''} · <span class="marke grau">E</span> Empfehlung`}</p>
    ${voraussetzungen(ph)}
    ${S_.map(gr => `<fieldset class="ck-gruppe"><legend>${esc(gr.gruppe)}</legend>${gr.punkte.map(p => `<div class="ck-punkt" data-punkt="${esc(p.id)}"><label class="check"><input type="checkbox" data-c="ckAn" data-id="${esc(p.id)}" ${p.an ? 'checked' : ''} ${ed ? '' : 'disabled'}> <span class="marke ${p.kat === 'P' ? 'rot' : p.kat === 'P-TAB' ? 'gelb' : 'grau'}">${esc(p.kat)}</span> ${esc(p.text)}</label>${p.eingabe ? ` <input class="ck-wert" aria-label="Angabe zu: ${esc(p.text)}" ${p.eingabe === 'd' ? 'type="date"' : 'maxlength="200"'} data-c="ckWert" data-id="${esc(p.id)}" value="${esc(p.wert || '')}" ${ed ? '' : 'disabled'}>` : ''}${p.tab ? ` <small class="mut ck-tabname">TAB ${esc(p.tab)}</small>` : ''}${p.norm ? ` <small class="mut">${esc(p.norm)}</small>` : ''}${p.grund && !p.an ? ` <small class="mut ck-grund">abgewählt: ${esc(p.grund)}</small>` : ''}${p.frei && ed ? ` <button class="b mini" data-a="ckWeg" data-id="${esc(p.id)}">entfernen</button>` : ''}</div>`).join('')}</fieldset>`).join('')}
    ${ed ? `<div class="knopfreihe ck-neu"><input id="ck-neu-text" aria-label="Weiterer Punkt" maxlength="300" placeholder="Weiterer Punkt …"><select id="ck-neu-gruppe" aria-label="Gruppe des Punkts">${S_.map(g => `<option>${esc(g.gruppe)}</option>`).join('')}${S_.some(g => g.gruppe === 'Weitere Punkte') ? '' : '<option>Weitere Punkte</option>'}</select><button class="b" data-a="ckNeu">＋ Punkt</button></div>` : ''}</div>`;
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
  if (gesetzt && !await frage('TAB wechseln', 'In dieser Checkliste sind schon Punkte bearbeitet. Punkte der bisherigen TAB werden ausgeblendet, die übrigen Haken bleiben. Wechseln?', 'Wechseln')) { el.value = c.tab.profil.id; return; }
  speichere(ckArt(), PH_.id, { tab: id }); UI.neuZeichnen();
};
A.ckTabZurueck = async () => { const v = hol(PH_.id), gesetzt = Object.keys(v || {}).some(k => k.startsWith('ck_') && v[k]);
  if (gesetzt && !await frage('TAB wechseln', 'In dieser Checkliste sind schon Punkte bearbeitet. Punkte der bisherigen TAB werden ausgeblendet, die übrigen Haken bleiben. Wechseln?', 'Wechseln')) return;
  speichere(ckArt(), PH_.id, { tab: null }); UI.neuZeichnen(); };
A.ckTabObjekt = () => { const ob = objektVon(PH_), v = hol(PH_.id); if (!ob || !v?.tab) return; speichere('objekt', ob.id, { tab: v.tab }); speichere(ckArt(), PH_.id, { tab: null }); toast('TAB als Standard für das Objekt gespeichert.'); UI.neuZeichnen(); };
A.ckNeu = () => { const t = $('#ck-neu-text')?.value.trim(); if (!t) return; speichere(ckArt(), PH_.id, CL.freierPunkt(t, $('#ck-neu-gruppe')?.value || '', uid())); UI.neuZeichnen(); };
A.ckWeg = async el => { if (await frage('Punkt entfernen', 'Diesen eigenen Punkt entfernen?', 'Entfernen')) { speichere(ckArt(), PH_.id, { ['ck_' + el.dataset.id]: null }); UI.neuZeichnen(); } };
