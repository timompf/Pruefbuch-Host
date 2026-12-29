// BMA Servicebuch – Schritt „Abschluss“ eines Auftrags (Auftragskette Stufe 1, Entwurf 18.12.2026, Abschnitt 4):
// Prüfliste, „Fertig melden“ (Techniker, geführtes Fenster), „Zurückgeben“ und „Auftrag abschließen“ (Büro), Revision der Dokumentation nach der Abnahme.
import { A, UI, esc, escz, de, jetztIso, dialog, frage, toast } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as K from './kette.js';
import * as V from './vorort.js';
import * as PE from './personen.js';
import * as PH from './phasen.js';
import { fuehrung } from './fuehrung.js';

import { hatSig } from './signatur.js';
import * as VO from './vorortui.js';
const gleich = (a, b) => PE.schluessel(a) === PE.schluessel(b);
const ZURUECK = 'servicebuch-fu-zurueck';
/** Prüfliste des Auftrags aus den lokalen Daten */
export function prueflisteVon(au, kette, P) {
  const B = liste('buchung', x => x.auftrag === au.id && !x.weg), tage = new Map();
  for (const e of V.eintraege(au)) if (e.bis && V.fehlenStunden(au, B, e.techniker, e.datum, gleich)) tage.set(e.datum + '|' + PE.schluessel(e.techniker), { datum: e.datum, techniker: e.techniker });
  const US = P.filter(p => p.quelle === 'einsatz').map(p => ({ p, e: hol(p.id) })).filter(({ e }) => e && e.us_spaeter_kunde && !e.us_papier_kunde && !e.unterschriften?.kunde && !(e.personen || []).some(hatSig))
    .map(({ p }) => ({ name: `${p.art === 'uebergabe' ? 'Betreiber' : 'Kunde'} (${PH.reiterName(p)})`, vorgang: p.id }));
  return K.pruefliste({ kette, aufgaben: liste('aufgabe', x => x.auftrag === au.id && !x.erledigt && !x.weg), tageOhneStunden: [...tage.values()], offeneNachweise: B.filter(b => b.nachweis !== 'nachgewiesen').length, offeneUnterschriften: US, termine: VO.termineVon('auftrag', au.id).offen });
}
const zielAdresse = (au, z) => z ? `#/auftrag/${au.id}/${z}` : '';
/** Seite des Schritts „Abschluss“ */
export function abschlussZeichnen(c, au, P, kette, standMarke) {
  sessionStorage.removeItem(ZURUECK);
  const L = prueflisteVon(au, kette, P), offen = L.filter(x => !x.ok), fertig = F.auftragFertig(au), gem = K.istGemeldet(au), buero = F.darfTaetig('auftraege') && !au.intern;
  c.innerHTML = `<div class="karte" id="au-schritt"><h2>Abschluss ${standMarke}</h2>${anleitungLink('bedienung-auftrag')}
    ${fertig ? '<p class="hinweis">Der Auftrag ist abgeschlossen.</p>' : gem ? `<p class="hinweis" id="ab-gemeldet"><b>Fertig gemeldet</b>${au.gemeldet.zeit ? ' am ' + de(String(au.gemeldet.zeit).slice(0, 10)) : ''}${au.gemeldet.von ? ' von ' + esc(au.gemeldet.von) : ''}${au.gemeldet.hinweis ? `: ${escz(au.gemeldet.hinweis)}` : '.'}</p>` : ''}
    <ul class="schlicht ab-liste" id="ab-liste">${L.map(x => `<li class="${x.ok ? 'ok' : 'offen'}"><span aria-hidden="true">${x.ok ? '✓' : '○'}</span> ${!x.ok && x.ziel ? `<a href="${esc(zielAdresse(au, x.ziel))}" data-a="abDorthin" data-au="${esc(au.id)}" title="dorthin springen">${esc(x.text)}</a>` : esc(x.text)}</li>`).join('')}</ul>
    <div class="knopfreihe" id="ab-aktionen">${fertig || !F.darf(1) ? '' : `${gem ? '' : `<button class="b ${buero ? '' : 'primaer'}" data-a="abMelden" data-au="${esc(au.id)}">Fertig melden</button>`}
      ${buero ? `${gem ? `<button class="b" data-a="abZurueck" data-au="${esc(au.id)}">Zurückgeben</button>` : ''}<button class="b primaer" data-a="abAbschliessen" data-au="${esc(au.id)}">Auftrag abschließen</button>` : ''}`}</div>
    ${fertig || buero ? '' : `<p class="mut klein">${offen.length ? 'Offene Punkte kannst du erledigen oder beim Melden dem Büro erklären. ' : ''}Abgeschlossen wird der Auftrag vom Büro.</p>`}</div>`;
}
/** Merker „← Zurück zum Abschluss“: nach einem Sprung „dorthin“ zeigt die Zielseite den Rückweg */
export const zurueckZeile = au => sessionStorage.getItem(ZURUECK) === au.id ? `<p id="fu-zurueckzeile"><a class="b klein" id="fu-zurueck" href="#/auftrag/${esc(au.id)}/schritt-abschluss">← Zurück zum Abschluss</a></p>` : '';
A.abDorthin = el => { sessionStorage.setItem(ZURUECK, el.dataset.au); location.hash = el.getAttribute('href'); };      // offener Punkt der Prüfliste: zur Stelle springen, dort führt „← Zurück zum Abschluss“ zurück
async function daten(id) { const m = await import('./auftrag.js'), au = hol(id), P = m.phasenVon(id), kette = m.ketteVon(au, P); return { au, P, kette, L: prueflisteVon(au, kette, P) }; }
A.abMelden = async el => {
  const id = el.dataset.au, { au, L } = await daten(id), offen = () => L.filter(x => !x.ok);
  const punkte = L.map((x, i) => ({ id: 'p' + i, name: x.text, kurz: x.text.split(':')[0].slice(0, 28), halt: () => !x.ok, dorthin: x.ziel || '',
    zeichnen: e => { e.innerHTML = '<p class="mut">Dieser Punkt ist noch offen. Du kannst ihn jetzt erledigen („dorthin“) oder weitergehen und dem Büro am Ende einen Hinweis geben.</p>'; } }));
  const erg = await fuehrung({ titel: 'Fertig melden', unter: `Auftrag ${au.nummer || ''} · ${au.titel || ''}`, punkte, ende: { text: 'Fertig melden',
    zeichnen: e => { const O = offen(); e.innerHTML = `<h3>${O.length ? `Noch ${O.length} ${O.length === 1 ? 'Punkt' : 'Punkte'} offen` : 'Alles erledigt'}</h3>${O.length ? `<ul class="schlicht ab-liste">${O.map(x => `<li class="offen">○ ${esc(x.text)}</li>`).join('')}</ul>` : '<p>Der Auftrag kann dem Büro gemeldet werden.</p>'}
      <label class="feld breit"><span>Hinweis ans Büro${O.length ? ' *' : ' (optional)'}</span><textarea id="fu-hinweis" rows="3" maxlength="2000" ${O.length ? 'required' : ''} placeholder="${O.length ? 'Warum sind Punkte offen? Was ist noch zu tun?' : ''}"></textarea></label>
      <p class="mut klein">Mit dem Melden endet deine laufende Zeit vor Ort. Abgeschlossen wird der Auftrag vom Büro.</p>`; },
    fertig: e => { const h = e.querySelector('#fu-hinweis').value.trim(); if (offen().length && !h) { e.querySelector('#fu-hinweis').focus(); return 'Bitte einen Hinweis ans Büro eintragen – es sind noch Punkte offen.'; }
      const d = new Date(), hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      speichere('auftrag', id, { ...V.offeneSchliessen(hol(id), hhmm), gemeldet: { zeit: jetztIso(), von: S.benutzer?.name || '', hinweis: h } }); } } });
  if (erg && erg.dorthin) { sessionStorage.setItem(ZURUECK, id); location.hash = zielAdresse(au, erg.dorthin); return; }
  if (erg === true) { toast('Auftrag fertig gemeldet.'); UI.neuZeichnen(); }
};
A.abZurueck = async el => {
  const id = el.dataset.au, au = hol(id);
  const ok = await dialog('Auftrag zurückgeben', `<p>Der Auftrag ${esc(au.nummer || '')} geht zurück an den Techniker und steht wieder „in Arbeit“. Es wird nichts gelöscht.</p>
    <label class="feld breit"><span>Hinweis an den Techniker *</span><textarea id="zr-hinweis" rows="3" maxlength="2000" required></textarea></label>`, { okText: 'Zurückgeben',
    beiOk: d => { const h = d.querySelector('#zr-hinweis').value.trim(); if (!h) { d.querySelector('#zr-hinweis').focus(); throw new Error('Bitte einen Hinweis an den Techniker eintragen.'); }
      speichere('auftrag', id, { zurueck: { zeit: jetztIso(), von: S.benutzer?.name || '', hinweis: h } }); } });
  if (ok) UI.neuZeichnen();
};
/** Teil F (19.12.2026): Stand direkt in der Übersicht des Auftrags weiterschalten – speichert sofort, mit Verlauf.
 *  Der letzte Stand der Liste schließt den Auftrag ab; dafür gilt die Rückfrage von „Auftrag abschließen“. → true, wenn der Stand gesetzt wurde */
export async function statusSetzen(id, status) {
  const au = hol(id); if (!au || !status || status === au.status) return false;
  if (!F.darfTaetig('auftraege')) { toast('Den Stand zu ändern ist für dich nicht freigegeben.', 'fehler'); return false; }
  if (status === F.listen().auftragstatus.at(-1)) { await A.abAbschliessen({ dataset: { au: id } }); return hol(id)?.status === status; }
  speichere('auftrag', id, { status, verlauf: [...(au.verlauf || []), { stand: status, zeit: jetztIso(), von: S.benutzer?.name || '' }] });
  toast(`Stand: ${status}`);
  return true;
}
A.auStatus = async el => { await statusSetzen(el.dataset.id, el.value); UI.neuZeichnen(); };
A.auStatusWeiter = async el => { const L = F.listen().auftragstatus, i = L.indexOf(hol(el.dataset.id)?.status); if (i >= 0 && i < L.length - 1) await statusSetzen(el.dataset.id, L[i + 1]); UI.neuZeichnen(); };
A.abAbschliessen = async el => {
  const id = el.dataset.au, { au, L } = await daten(id), offen = L.filter(x => !x.ok), letzter = F.listen().auftragstatus.at(-1);
  if (!await frage('Auftrag abschließen', `${offen.length ? `Es ${offen.length === 1 ? 'ist noch 1 Punkt' : `sind noch ${offen.length} Punkte`} offen: ${offen.map(x => x.text).join('; ')}. ` : ''}Der Auftrag ${au.nummer || ''} bekommt den Stand „${letzter}“.`, 'Abschließen')) return;
  speichere('auftrag', id, { status: letzter, verlauf: [...(au.verlauf || []), { stand: letzter, zeit: jetztIso(), von: S.benutzer?.name || '' }], ...V.offeneSchliessen(hol(id), new Date().toTimeString().slice(0, 5)), pausiert: false });
  VO.termineErledigen('auftrag', id);
  UI.neuZeichnen();
  await (await import('./auftragablage.js')).auftragAblegen(id);      // Dokumente und Pläne an der Anlage ablegen – nach Rückfrage (Liste 12.12.2026)
};
/** Hinweis im Schritt „Dokumentation“: nach der Abnahme prüfen, ob die Dokumentation eine Revision braucht */
export const revisionHinweis = (au, kette) => kette.some(s => s.art === 'doku' && s.stand === 'revision') ? `<div class="hinweis" id="doku-revision"><p><b>Die Abnahme ist abgeschlossen.</b> Entspricht die Dokumentation noch dem abgenommenen Stand, oder gab es danach Änderungen?</p>
  ${F.darf(1) ? `<div class="knopfreihe"><button class="b primaer" data-a="dokuBleibt" data-au="${esc(au.id)}" data-wahl="bleibt">bleibt wie zur Abnahme</button><button class="b" data-a="dokuBleibt" data-au="${esc(au.id)}" data-wahl="neu" title="Erst die neue Revision des Dokuments anlegen, dann hier bestätigen">neue Revision ist erstellt</button></div>` : ''}</div>` : '';
A.dokuBleibt = el => { speichere('auftrag', el.dataset.au, { dokuRev: { zeit: jetztIso(), von: S.benutzer?.name || '', wahl: el.dataset.wahl === 'neu' ? 'neu' : 'bleibt' } }); UI.neuZeichnen(); };
