// BMA Servicebuch – Abschnitte eines Phasenreiters (1.9.0, Spec B3): Überblick, Zeiten, Material, Dokumente, Notizen, Bemerkungen, Mängel.
// Notizen und Bemerkungen sind Notizen am Vorgang (je Notiz ein Feld no_<id>; Bemerkungen = Art „fürs Protokoll“).
import { A, UI, $, $$, esc, de, heute, jetztIso, uid, frage, toast, komma, dialog, felder, lesen } from './kern.js';
import { S, hol, liste, speichere, dateiAblegen, dateiUrl, dateienListe, warteschlange, api } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as NO from './notizen.js';
import * as AG from './aufgaben.js';
import * as CL from './checklisten.js';
import * as PE from './planeditor.js';
import * as AB from './auftragsbuch.js';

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
const TEILE = {
  ueberblick(d, au, ph) {
    const B = liste('buchung', b => b.vorgang === ph.id), AU = liste('aufgabe', x => x.vorgang === ph.id && !x.weg);
    const K = PH.kennzahlen({ auftragId: au.id, phasenIds: [ph.id], buchungen: B, aufgaben: AU, dokumente: liste('dokument', () => true), maengel: liste('mangel', () => true), heute: heute(), offen: F.istOffen });
    const T = liste('termin', t => t.vorgang === ph.id).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || '')));
    const offen = AU.filter(x => !x.erledigt);
    d.innerHTML = `<div class="kacheln" id="ph-kennzahlen">${[['Stunden', komma(K.stunden, 2)], ['Materialbuchungen', K.positionen], ['Aufgaben offen', K.aufgabenOffen], ['davon überfällig', K.aufgabenUeberfaellig], ['Mängel offen', K.maengelOffen]]
      .map(([n, w]) => `<div class="kachel"><b>${esc(w)}</b><span>${esc(n)}</span></div>`).join('')}</div>
      <div class="karte" id="ph-termine"><h3>Termine dieser Phase</h3>${T.length ? `<ul class="schlicht">${T.map(t => `<li>${de(t.datum)}${t.zeit ? ' ' + esc(t.zeit) : ''} · ${esc(t.art || '')}${t.notiz ? ` <small class="mut">${esc(t.notiz)}</small>` : ''}${t.erledigt ? ' <span class="marke grau">erledigt</span>' : ''}</li>`).join('')}</ul>` : '<p class="leer">Keine Termine.</p>'}</div>
      ${(() => { const PL = PLAENE(au); return PL.length ? `<div class="karte" id="ph-plaene"><h3>Pläne mit den Ebenen dieser Phase</h3><ul class="schlicht">${PL.map(p => `<li><a href="#/plan/${esc(p.id)}?vorgang=${esc(ph.id)}&zurueck=${encodeURIComponent('#/auftrag/' + au.id + '/phase-' + ph.id)}">${esc(p.name)}</a></li>`).join('')}</ul></div>` : ''; })()}
            <div class="karte" id="ph-offen"><h3>Offene Aufgaben</h3>${offen.length ? `<ul class="schlicht">${offen.map(x => `<li>${esc(x.titel)}${x.frist ? ` <small class="mut">bis ${de(x.frist)}</small>` : ''}</li>`).join('')}</ul>` : '<p class="leer">Keine offenen Aufgaben.</p>'}</div>`;
  },
  zeiten(d, au, ph) { d.innerHTML = ''; AB.phasenBuch(d, au.id, ph.id, [0]); if (!darf()) nurLesen(d); },
  material(d, au, ph) { d.innerHTML = ''; AB.phasenBuch(d, au.id, ph.id, [1, 2]); if (!darf()) nurLesen(d); },
  async dokumente(d, au, ph) {
    d.innerHTML = `<div class="karte" id="ph-dokumente"><div class="titelzeile"><h3>Dokumente</h3>${darf() ? `<div class="knopfreihe"><select id="ph-kat"></select><label class="b klein">＋ Datei<input type="file" id="ph-datei" hidden data-c="phDatei"></label></div>` : ''}</div><div id="ph-dokliste"><p class="mut">Lade …</p></div></div>`;
    const bezug = 'vorgang:' + ph.id;
    const wl = (await warteschlange()).filter(f => f.bezug === bezug);
    let L = [], kat = ['Dokumentation', 'Foto', 'Protokoll', 'Prüfbericht', 'Lieferschein', 'Sonstiges'], fehler = '';
    try { const r = await dateienListe(null, bezug); L = r.liste || []; if (r.kategorien?.length) kat = r.kategorien; } catch (e) { fehler = navigator.onLine === false ? 'ohne Verbindung – nur noch nicht hochgeladene Dateien' : e.message; }
    if (!$('#ph-dokliste')) return;
    const s = $('#ph-kat'); if (s) s.innerHTML = kat.map(k => `<option>${esc(k)}</option>`).join('');
    const Z = [...wl.map(f => ({ id: f.id, name: f.name, kat: f.kat, warte: true })), ...L];
    $('#ph-dokliste').innerHTML = (fehler ? `<p class="mut klein">${esc(fehler)}</p>` : '') + (Z.length ? `<ul class="schlicht">${Z.map(f => `<li data-datei="${esc(f.id)}"><a href="#" data-a="phDateiAuf" data-id="${esc(f.id)}">${esc(f.name)}</a> <small class="mut">${esc(f.kat || '')}</small>${f.warte ? ' <span class="marke gelb">wartet auf Upload</span>' : ''}${darf() && !f.warte ? ` <button class="b mini gefahr" data-a="phDateiWeg" data-id="${esc(f.id)}">entfernen</button>` : ''}</li>`).join('')}</ul>` : '<p class="leer">Noch keine Dokumente.</p>');
  },
  aufgaben(d, au, ph) { aufgabenListe(d, au, ph.id, darf()); },
  checkliste(d, au, ph) { checkliste(d, ph); },
  notizen(d) { notizen(d, 'frei', 'Notizen', 'Freitext, erscheint nicht im Protokoll.'); },
  bemerkungen(d) { notizen(d, 'protokoll', 'Bemerkungen', 'Erscheinen im Protokoll dieser Phase unter „Bemerkungen“.'); },
  maengel(d, au, ph) {
    const M = liste('mangel', m => (m.vorgang === ph.id || m.pruefung === ph.id) && m.status !== 'geloescht');
    d.innerHTML = `<div class="karte" id="ph-maengel"><div class="titelzeile"><h3>Mängel dieser Phase <small class="mut">${M.length}</small></h3>${darf() ? '<button class="b klein" data-a="phMangel">＋ Mangel</button>' : ''}</div>
      ${M.length ? `<ul class="schlicht">${M.map(m => `<li>${esc(F.mangelOrt(m))}: ${esc(m.text)} ${F.istOffen(m) ? '<span class="marke rot">offen</span>' : '<span class="marke gruen">behoben</span>'}</li>`).join('')}</ul>` : '<p class="leer">Keine Mängel.</p>'}
      <p class="mut klein">Erscheinen im Protokoll dieser Phase und in der Mängelverfolgung der Anlage.</p></div>`;
  },
};
const nurLesen = d => d.querySelectorAll('button, input, select').forEach(x => { if (x.tagName === 'BUTTON' && !/Nachweis|PDF/.test(x.textContent)) x.remove(); else x.disabled = true; });
function notizen(d, nart, titel, hilfe) {
  const v = hol(PH_.id), N = NO.notizenAusPruefung(v).filter(n => n.art === nart || (nart === 'frei' && n.art === 'todo')), ed = darf();   // To-dos (z. B. von Geräten vor 1.9.0) bleiben unter Notizen sichtbar
  d.innerHTML = `<div class="karte" id="ph-${nart}"><h3>${esc(titel)} <small class="mut">${N.length}</small></h3><p class="mut klein">${esc(hilfe)}</p>
    ${N.length ? `<ul class="notizliste">${N.map(n => `<li>${n.art === 'todo' ? `<span class="marke gelb">To-do${n.erledigt ? ' erledigt' : ''}</span> ` : ''}${esc(n.text)} <small class="mut">${esc(n.von || '')} ${de(n.ts)}</small>${ed ? ` <button class="b mini" data-a="phNotizWeg" data-id="${esc(n.id)}">löschen</button>` : ''}</li>`).join('')}</ul>` : '<p class="leer">Noch nichts eingetragen.</p>'}
    ${ed ? `<div class="notizneu"><textarea id="ph-notiz" rows="2" maxlength="2000" placeholder="${nart === 'protokoll' ? 'Bemerkung fürs Protokoll …' : 'Notiz …'}"></textarea><button class="b" data-a="phNotiz" data-art="${nart}">＋ Eintragen</button></div>` : ''}</div>`;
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
/** Liste der Aufgaben einer Phase (vorgang) bzw. aller Phasen (vorgang = null, Reiter Gesamt) */
export function aufgabenListe(d, au, vorgang, ed) {
  AU_ = au.id;
  const L = liste('aufgabe', x => x.auftrag === au.id && !x.weg && (vorgang === null || x.vorgang === vorgang))
    .sort((x, y) => (x.erledigt - y.erledigt) || String(x.frist || '9999').localeCompare(String(y.frist || '9999')) || String(x.titel).localeCompare(String(y.titel)));
  const P = Object.fromEntries([...liste('einsatz', e => e.auftrag === au.id).map(v => [v.id, PH.PHASENARTEN[PH.phasenArt(v, 'einsatz')] + (v.titel ? ' · ' + v.titel : '')]), ...liste('pruefung', p => p.auftrag === au.id).map(v => [v.id, PH.PHASENARTEN[PH.phasenArt(v, 'pruefung')]])]);
  const pos = Object.fromEntries((F.positionen(au) || []).map(p => [p.pid, p]));
  const h = heute();
  d.insertAdjacentHTML('beforeend', `<div class="karte" id="ph-aufgaben"><div class="titelzeile"><h3>Aufgaben <small class="mut">${L.filter(x => !x.erledigt).length} offen</small></h3>${ed ? `<button class="b klein" data-a="agNeu" data-vorgang="${esc(vorgang || '')}">＋ Aufgabe</button>` : ''}</div>
    ${L.length ? `<table class="liste eng" id="ag-liste"><thead><tr><th></th><th>Aufgabe</th><th>Frist</th>${vorgang === null ? '<th>Phase</th>' : ''}<th>Benötigt</th><th>Termin</th><th>Status</th><th></th></tr></thead><tbody>${L.map(x => { const st = AG.aufgabeStatus(x, h), t = x.termin && hol(x.termin);
      return `<tr data-aufgabe="${esc(x.id)}" class="${st === 'ueberfaellig' ? 'rot' : ''}"><td><input type="checkbox" data-c="agErledigt" data-id="${esc(x.id)}" ${x.erledigt ? 'checked' : ''} ${ed ? '' : 'disabled'} aria-label="erledigt"></td>
        <td><b>${esc(x.titel)}</b>${x.text ? `<br><small>${esc(x.text)}</small>` : ''}</td><td>${x.frist ? de(x.frist) : '–'}</td>${vorgang === null ? `<td>${P[x.vorgang] ? `<a href="#/auftrag/${esc(au.id)}/phase-${esc(x.vorgang)}/aufgaben">${esc(P[x.vorgang])}</a>` : '<span class="mut">ohne Phase</span>'}</td>` : ''}
        <td>${esc(x.benoetigt || '')}${(x.material || []).map(m => `<br><small>${esc(pos[m.pos]?.artikel || m.pos)}: ${komma(m.menge, 3)}</small>`).join('')}</td><td>${t ? de(t.datum) + (t.zeit ? ' ' + esc(t.zeit) : '') : '–'}</td><td>${STATUSMARKE[st]}${x.erledigt && x.erledigtVon ? ` <small class="mut">${esc(x.erledigtVon)}</small>` : ''}</td>
        <td>${ed ? `<button class="b mini" data-a="agBearb" data-id="${esc(x.id)}">bearbeiten</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="leer">Keine Aufgaben.</p>'}</div>`);
}
async function aufgabeDialog(x) {
  const au = hol(AU_), P = F.positionen(au) || [], pids = P.map(p => p.pid), vorgang = x.vorgang;
  const T = liste('termin', t => t.auftrag === AU_).sort((a, b) => String(a.datum || '').localeCompare(String(b.datum || '')));
  const zeile = (m = {}) => `<div class="ag-mat knopfreihe"><select class="ag-pos"><option value="">– Position –</option>${P.map(p => `<option value="${esc(p.pid)}" ${p.pid === m.pos ? 'selected' : ''}>${esc(p.artikel)}</option>`).join('')}</select><input class="ag-menge" inputmode="decimal" size="6" placeholder="Menge" value="${esc(m.menge ?? '')}"></div>`;
  return dialog(x.id ? 'Aufgabe bearbeiten' : 'Aufgabe', `<div class="raster">${felder([['titel', 'Titel', 'text', { pflicht: true, max: 200 }], ['frist', 'Frist (optional)', 'datum'], ['text', 'Beschreibung', 'textlang', { zeilen: 2 }],
      ['benoetigt', 'Benötigt (Material, Werkzeug, Zugang …)', 'text', { max: 500 }], ['termin', 'Termin (optional)', 'wahl', { werte: T.map(t => [t.id, `${de(t.datum)}${t.zeit ? ' ' + t.zeit : ''} · ${t.art || ''}`]) }]], x, 'ag-')}<div class="feld"><span>&nbsp;</span><button type="button" class="b klein" data-a="agTerminNeu" data-vorgang="${esc(vorgang || '')}">＋ Neuer Termin</button></div>
    ${P.length ? `<div class="feld breit"><span>Material aus den Positionen des Auftrags</span><div id="ag-material">${[...(x.material || []), {}].map(zeile).join('')}</div><button type="button" class="b klein" data-a="agMatZeile">＋ Position</button></div>` : ''}</div>`, {
    beiOk: d => {
      const w = lesen(d), material = $$('.ag-mat', d).map(r => ({ pos: $('.ag-pos', r).value, menge: $('.ag-menge', r).value })).filter(m => m.pos || String(m.menge).trim());
      const a = AG.aufgabeBilden({ ...w, auftrag: AU_, vorgang, anlage: vorgang ? hol(vorgang)?.anlage || '' : F.auftragAnlagen(au)[0] || '', material, erledigt: !!x.erledigt }, pids);
      speichere('aufgabe', x.id || null, a); return true;
    } });
}
A.agMatZeile = el => { const P = F.positionen(hol(AU_)) || []; $('#ag-material').insertAdjacentHTML('beforeend', `<div class="ag-mat knopfreihe"><select class="ag-pos"><option value="">– Position –</option>${P.map(p => `<option value="${esc(p.pid)}">${esc(p.artikel)}</option>`).join('')}</select><input class="ag-menge" inputmode="decimal" size="6" placeholder="Menge"></div>`); };
A.agNeu = async el => { if (await aufgabeDialog({ vorgang: el.dataset.vorgang || '' })) UI.neuZeichnen(); };
A.agBearb = async el => { const x = hol(el.dataset.id); if (x && await aufgabeDialog(x)) UI.neuZeichnen(); };
A.agErledigt = el => { speichere('aufgabe', el.dataset.id, el.checked ? { erledigt: true, erledigtAm: heute(), erledigtVon: S.benutzer.name } : { erledigt: false, erledigtAm: '', erledigtVon: '' }); UI.neuZeichnen(); };
A.agTerminNeu = async el => {   // 1.9.0 (B11): Termin aus dem Aufgabendialog anlegen, Phase vorbelegt; der Aufgabendialog behält seine Eingaben
  const d = el.closest('dialog'), s = d && $('#ag-termin', d); if (!s) return;
  const tid = await (await import('./termine.js')).terminDialog(null, { auftrag: AU_, vorgang: el.dataset.vorgang || '' });
  const t = tid && hol(tid); if (!t) return;   // eine neue Serie liefert die Serie, nicht einen Termin
  s.insertAdjacentHTML('beforeend', `<option value="${esc(tid)}">${de(t.datum)}${t.zeit ? ' ' + esc(t.zeit) : ''} · ${esc(t.art || '')}</option>`); s.value = tid;
};

// ---------------------------------------------------------------- Checkliste Unterweisung / Übergabe (B10)
export const ckListe = ph => ph.art === 'unterweisung' ? 'unterweisung' : 'uebergabe';
export const ckVorgabe = ph => CL.vorgabeFuer(ckListe(ph), CL.anlagenart(hol(ph.anlage)), hol('checklisten') || {});
function checkliste(d, ph) {
  const v = hol(ph.id), ed = darf(), S_ = CL.checklisteStand(v, ckVorgabe(ph)), n = S_.flatMap(g => g.punkte).filter(p => p.an).length;
  d.innerHTML = `<div class="karte" id="ph-checkliste"><div class="titelzeile"><h3>Checkliste ${ph.art === 'unterweisung' ? 'Unterweisung' : 'Übergabe'} <small class="mut">${n} angehakt</small></h3></div>
    <p class="mut klein">Nur angehakte Punkte erscheinen im ${ph.art === 'unterweisung' ? 'Unterweisungsprotokoll' : 'Übergabebericht'}. <span class="marke rot">P</span> Norm-Pflicht (vorangekreuzt, abwählen mit Begründung) · <span class="marke gelb">P-TAB</span> Pflicht laut TAB · <span class="marke grau">E</span> Empfehlung</p>
    ${S_.map(gr => `<fieldset class="ck-gruppe"><legend>${esc(gr.gruppe)}</legend>${gr.punkte.map(p => `<div class="ck-punkt" data-punkt="${esc(p.id)}"><label class="check"><input type="checkbox" data-c="ckAn" data-id="${esc(p.id)}" ${p.an ? 'checked' : ''} ${ed ? '' : 'disabled'}> <span class="marke ${p.kat === 'P' ? 'rot' : p.kat === 'P-TAB' ? 'gelb' : 'grau'}">${esc(p.kat)}</span> ${esc(p.text)}</label>${p.norm ? ` <small class="mut">${esc(p.norm)}</small>` : ''}${p.grund && !p.an ? ` <small class="mut ck-grund">abgewählt: ${esc(p.grund)}</small>` : ''}${p.frei && ed ? ` <button class="b mini" data-a="ckWeg" data-id="${esc(p.id)}">entfernen</button>` : ''}</div>`).join('')}</fieldset>`).join('')}
    ${ed ? `<div class="knopfreihe ck-neu"><input id="ck-neu-text" maxlength="300" placeholder="Weiterer Punkt …"><select id="ck-neu-gruppe">${S_.map(g => `<option>${esc(g.gruppe)}</option>`).join('')}${S_.some(g => g.gruppe === 'Weitere Punkte') ? '' : '<option>Weitere Punkte</option>'}</select><button class="b" data-a="ckNeu">＋ Punkt</button></div>` : ''}</div>`;
}
const ckArt = () => PH_.quelle === 'einsatz' ? 'einsatz' : 'pruefung';
A.ckAn = async el => {
  const id = el.dataset.id, p = CL.checklisteStand(hol(PH_.id), ckVorgabe(PH_)).flatMap(g => g.punkte).find(x => x.id === id); if (!p) return;
  const alt = hol(PH_.id)?.['ck_' + id] || {};
  if (el.checked) { speichere(ckArt(), PH_.id, CL.punktFeld(id, { ...alt, an: true, grund: '' })); UI.neuZeichnen(); return; }
  let grund = '';
  if (p.kat === 'P') {
    grund = await dialog('Pflichtpunkt abwählen', `<p>${esc(p.text)}</p>${felder([['grund', 'Begründung (erscheint nicht im Protokoll)', 'textlang', { pflicht: true, zeilen: 2, max: 300 }]], {}, 'ck-')}`, { okText: 'Abwählen', beiOk: d => { const g = lesen(d).grund; CL.abwahlPruefen(p, g); return g; } });
    if (!grund) { el.checked = true; return; }
  }
  speichere(ckArt(), PH_.id, CL.punktFeld(id, { ...alt, an: false, grund })); UI.neuZeichnen();
};
A.ckNeu = () => { const t = $('#ck-neu-text')?.value.trim(); if (!t) return; speichere(ckArt(), PH_.id, CL.freierPunkt(t, $('#ck-neu-gruppe')?.value || '', uid())); UI.neuZeichnen(); };
A.ckWeg = async el => { if (await frage('Punkt entfernen', 'Diesen eigenen Punkt entfernen?', 'Entfernen')) { speichere(ckArt(), PH_.id, { ['ck_' + el.dataset.id]: null }); UI.neuZeichnen(); } };
