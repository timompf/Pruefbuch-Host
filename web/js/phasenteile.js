// BMA Servicebuch – Abschnitte eines Phasenreiters (1.9.0, Spec B3): Überblick, Zeiten, Material, Dokumente, Notizen, Bemerkungen, Mängel.
// Notizen und Bemerkungen sind Notizen am Vorgang (je Notiz ein Feld no_<id>; Bemerkungen = Art „fürs Protokoll“).
import { A, UI, $, esc, de, heute, jetztIso, uid, frage, toast, komma } from './kern.js';
import { S, hol, liste, speichere, dateiAblegen, dateiUrl, dateienListe, warteschlange, api } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as NO from './notizen.js';

let PH_ = null;   // aktuelle Phase { id, quelle, art, anlage }
const art = () => PH_.quelle === 'einsatz' ? 'einsatz' : 'pruefung';
const offenePhase = v => v && v.status !== 'abgeschlossen' && v.status !== 'abgebrochen';
const darf = () => F.darf(1) && offenePhase(hol(PH_.id));

/** Abschnitt zeichnen; Rückgabe false, wenn der Abschnitt hier (noch) nicht gebaut ist */
export async function zeichnen(d, au, ph, abschnitt) {
  PH_ = ph;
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
      <div class="karte" id="ph-offen"><h3>Offene Aufgaben</h3>${offen.length ? `<ul class="schlicht">${offen.map(x => `<li>${esc(x.titel)}${x.frist ? ` <small class="mut">bis ${de(x.frist)}</small>` : ''}</li>`).join('')}</ul>` : '<p class="leer">Keine offenen Aufgaben.</p>'}</div>`;
  },
  async zeiten(d, au, ph) { d.innerHTML = ''; (await import('./auftragsbuch.js')).phasenBuch(d, au.id, ph.id, [0]); if (!darf()) nurLesen(d); },
  async material(d, au, ph) { d.innerHTML = ''; (await import('./auftragsbuch.js')).phasenBuch(d, au.id, ph.id, [1, 2]); if (!darf()) nurLesen(d); },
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
  const v = hol(PH_.id), N = NO.notizenAusPruefung(v).filter(n => n.art === nart), ed = darf();
  d.innerHTML = `<div class="karte" id="ph-${nart}"><h3>${esc(titel)} <small class="mut">${N.length}</small></h3><p class="mut klein">${esc(hilfe)}</p>
    ${N.length ? `<ul class="notizliste">${N.map(n => `<li>${esc(n.text)} <small class="mut">${esc(n.von || '')} ${de(n.ts)}</small>${ed ? ` <button class="b mini" data-a="phNotizWeg" data-id="${esc(n.id)}">löschen</button>` : ''}</li>`).join('')}</ul>` : '<p class="leer">Noch nichts eingetragen.</p>'}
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
