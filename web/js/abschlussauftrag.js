// BMA Servicebuch – Schritt „Abschluss“ eines Auftrags (Auftragskette Stufe 1, Entwurf 18.12.2026, Abschnitt 4):
// Prüfliste, „Fertig melden“ (Techniker, geführtes Fenster), „Zurückgeben“ und „Auftrag abschließen“ (Büro), Revision der Dokumentation nach der Abnahme.
import { A, UI, esc, escz, de, heute, jetztIso, dialog, frage, hinweis, toast, optMarke, mehrzahl } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as K from './kette.js';
import * as LO from './loeschen.js';
import { fehlendeProtokolle } from './loeschregeln.js';
import * as V from './vorort.js';
import * as PE from './personen.js';
import * as PH from './phasen.js';
import { fuehrung } from './fuehrung.js';
import { zeilenListe } from './folgen.js';

import { hatSig } from './signatur.js';
import * as VO from './vorortui.js';
const gleich = (a, b) => PE.schluessel(a) === PE.schluessel(b);
const ZURUECK = 'servicebuch-fu-zurueck';
/** Gelöschte Protokolle, die vor dem Abschluss neu zu erstellen sind (30.12.2026; nicht für gelöschte Schritte), mit dem Ort zum Erstellen */
export const protokolleFehlen = au => au ? fehlendeProtokolle(au, LO.dokumenteVon(au.id)).filter(x => !x.schritt || hol(x.schritt)).map(x => { const v = x.schritt && hol(x.schritt); return { ...x, ziel: v && F.ibnArt(v.art) ? `phase-${v.id}/dokumentation` : 'dokumente' }; }) : [];
const SPERRE = L => `Abschließen geht, sobald ${L.length === 1 ? 'das Protokoll wieder da ist' : 'die Protokolle wieder da sind'}.`;
/** Prüfliste des Auftrags aus den lokalen Daten */
export function prueflisteVon(au, kette, P) {
  const B = liste('buchung', x => x.auftrag === au.id && !x.weg), tage = new Map(), O = B.filter(b => b.nachweis !== 'nachgewiesen');
  for (const e of V.eintraege(au)) if (e.bis && V.fehlenStunden(au, B, e.techniker, e.datum, gleich)) tage.set(e.datum + '|' + PE.schluessel(e.techniker), { datum: e.datum, techniker: e.techniker });
  const US = P.filter(p => p.quelle === 'einsatz').map(p => ({ p, e: hol(p.id) })).filter(({ e }) => e && e.us_spaeter_kunde && !e.us_papier_kunde && !e.unterschriften?.kunde && !(e.personen || []).some(hatSig))
    .map(({ p }) => ({ name: `${p.art === 'uebergabe' ? 'Betreiber' : 'Kunde'} (${PH.listenName(p)})`, vorgang: p.id }));
  return K.pruefliste({ kette, protokolle: protokolleFehlen(au), loeschantraege: LO.offeneAntraege(au.id).length, aufgaben: liste('aufgabe', x => x.auftrag === au.id && !x.erledigt && !x.weg), tageOhneStunden: [...tage.values()], offeneNachweise: O.length, nachweise: { stunden: O.filter(b => b.typ === 'stunde').length, material: O.filter(b => b.typ !== 'stunde').length }, heute: heute(), offeneUnterschriften: US, termine: VO.termineVon('auftrag', au.id).offen });
}
const zielAdresse = (au, z) => z ? `#/auftrag/${au.id}/${z}` : '';
/** Seite des Schritts „Abschluss“ */
export function abschlussZeichnen(c, au, P, kette, standMarke) {
  sessionStorage.removeItem(ZURUECK);
  const L = prueflisteVon(au, kette, P), offen = L.filter(x => !x.ok), fertig = F.auftragFertig(au), gem = K.istGemeldet(au), noetig = offen.filter(x => x.sperrt), buero = F.darfTaetig('auftraege') && !au.intern;
  const ok = L.filter(x => x.ok), punkt = x => { const z = zielAdresse(au, x.ziel); return `<li class="offen"><span><b>${esc(x.titel || x.text)}</b>${x.zusatz ? `<small class="${x.dringend ? 'fehler' : 'mut'}">${esc(x.zusatz)}</small>` : ''}</span>${z ? `<a class="b" href="${esc(z)}" data-a="abDorthin" data-au="${esc(au.id)}" data-ziel="${esc(z)}|${esc(x.titel || x.text)}" aria-label="${esc(`${x.titel || x.text}: ${x.knopf || 'Öffnen'}`)}">${esc(x.knopf || 'Öffnen')}</a>` : ''}</li>`; };
  const gruppe = (name, l) => l.length ? `<h3>${name}</h3><ul class="schlicht ab-liste">${l.map(punkt).join('')}</ul>` : '';
  // Hauptaktion (29.12.2026): solange Punkte offen sind „Fertig melden“; ist alles erledigt oder schon gemeldet, für das Büro „Auftrag abschließen“. Gesperrt ist nichts.
  const melden = !gem, schliessen = buero, vorn = melden && (offen.length || !buero) ? 'melden' : 'schliessen';
  const kMelden = melden ? `<button class="b${vorn === 'melden' ? ' primaer' : ''}" data-a="abMelden" data-au="${esc(au.id)}">Fertig melden</button>` : '', kZu = schliessen ? `<button class="b${vorn === 'schliessen' ? ' primaer' : ''}" data-a="abAbschliessen" data-au="${esc(au.id)}"${noetig.length ? ' disabled aria-describedby="ab-sperre"' : ''}>${offen.length && !noetig.length ? 'Trotzdem abschließen …' : 'Auftrag abschließen'}</button>` : '';
  const zurueck = gem && buero ? `<button class="b" data-a="abZurueck" data-au="${esc(au.id)}">Zurückgeben</button>` : '';
  c.innerHTML = `<div class="karte" id="au-schritt"><h2>${fertig ? 'Abschluss' : offen.length ? `Noch ${offen.length} ${offen.length === 1 ? 'Punkt' : 'Punkte'} offen` : 'Alles erledigt'} ${standMarke}</h2>${anleitungLink('bedienung-auftrag')}
    ${fertig ? '<p class="hinweis">Der Auftrag ist abgeschlossen.</p>' : gem ? `<p class="hinweis" id="ab-gemeldet"><b>Fertig gemeldet</b>${au.gemeldet.zeit ? ' am ' + de(String(au.gemeldet.zeit).slice(0, 10)) : ''}${au.gemeldet.von ? ' von ' + esc(au.gemeldet.von) : ''}${au.gemeldet.hinweis ? `: ${escz(au.gemeldet.hinweis)}` : '.'}</p>` : ''}
    <div id="ab-liste">${gruppe('Für den Abschluss nötig', noetig)}${gruppe('Schritte', offen.filter(x => x.gruppe === 'schritte'))}${gruppe('Aufgaben, Nachweise, Termine', offen.filter(x => x.gruppe === 'arbeit'))}
      ${ok.length ? `<details id="ab-erledigt"${offen.length ? '' : ' open'}><summary>${ok.length} ${ok.length === 1 ? 'Punkt' : 'Punkte'} erledigt</summary><ul class="schlicht ab-liste">${ok.map(x => `<li class="ok"><span><i aria-hidden="true">✓</i> ${esc(x.text)}</span></li>`).join('')}</ul></details>` : ''}</div>
    ${!fertig && noetig.length && buero && F.darf(1) ? `<p class="mut" id="ab-sperre">${SPERRE(noetig)}</p>` : ''}<div class="knopfreihe" id="ab-aktionen">${fertig || !F.darf(1) ? '' : vorn === 'melden' ? kZu + kMelden : zurueck + kMelden + kZu}</div>
    ${fertig || buero ? '' : '<p class="mut klein">Abgeschlossen wird der Auftrag vom Büro.</p>'}</div>`;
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
      <label class="feld breit"><span>Hinweis ans Büro${O.length ? ' *' : optMarke()}</span><textarea id="fu-hinweis" rows="3" maxlength="2000" ${O.length ? 'required' : ''} placeholder="${O.length ? 'Warum sind Punkte offen? Was ist noch zu tun?' : ''}"></textarea></label>
      <p class="mut klein">Mit dem Melden endet deine laufende Zeit vor Ort. Abgeschlossen wird der Auftrag vom Büro.</p>`; },
    fertig: e => { const h = e.querySelector('#fu-hinweis').value.trim(); if (offen().length && !h) { e.querySelector('#fu-hinweis').focus(); return 'Bitte einen Hinweis ans Büro eintragen – es sind noch Punkte offen.'; }
      const d = new Date(), hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      speichere('auftrag', id, { ...V.offeneSchliessen(hol(id), hhmm), gemeldet: { zeit: jetztIso(), von: S.benutzer?.name || '', hinweis: h } }); } } });
  if (erg && erg.dorthin) { sessionStorage.setItem(ZURUECK, id); location.hash = zielAdresse(au, erg.dorthin); return; }
  if (erg === true) { toast('Auftrag fertig gemeldet.'); UI.neuZeichnen(); }
};
A.abZurueck = async el => {
  const id = el.dataset.au, au = hol(id);
  const ok = await dialog('Auftrag zurückgeben', `<p>Der Auftrag ${esc(au.nummer || '')} geht zurück an den Techniker und läuft dort weiter. Es wird nichts gelöscht.</p>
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
  const id = el.dataset.au, { au, L } = await daten(id), offen = L.filter(x => !x.ok), letzter = F.listen().auftragstatus.at(-1), N = offen.filter(x => x.sperrt);
  if (N.length) { await hinweis('Noch nicht abschließbar', `<p>${SPERRE(N)}</p><ul>${N.map(x => `<li><b>${esc(x.titel)}</b> (${esc(x.zusatz)})</li>`).join('')}</ul><p>Neu erstellen: <a href="#/auftrag/${esc(id)}/schritt-abschluss" data-zu>Schritt „Abschluss“</a></p>`); return; }
  const A_ = await Promise.race([(await import('./anhangdaten.js')).uebergang(au).catch(() => null), new Promise(r => setTimeout(r, 3000, null))]), nA = A_ && A_.geht + A_.bleibt;
  if (!await frage('Auftrag abschließen', [['vorher', 'Noch offen', zeilenListe(offen.map(x => x.text), 8)], ['ok', 'Neuer Stand', `„${letzter}“`, au.nummer && `Auftrag ${au.nummer}`],
    ...(au.intern || A_ && !nA ? [] : A_ ? [['ok', 'Zur Anlage', A_.geht ? mehrzahl(A_.geht, 'Anhang', 'Anhänge') : 'keine Anhänge', A_.bleibt && `${A_.bleibt} ${A_.bleibt === 1 ? 'bleibt' : 'bleiben'} im Auftrag`]] : [['ok', 'Zur Anlage', 'die Anhänge dieses Auftrags']])], 'Abschließen')) return;
  speichere('auftrag', id, { status: letzter, verlauf: [...(au.verlauf || []), { stand: letzter, zeit: jetztIso(), von: S.benutzer?.name || '' }], ...V.offeneSchliessen(hol(id), new Date().toTimeString().slice(0, 5)), pausiert: false });
  VO.termineErledigen('auftrag', id);
  UI.neuZeichnen();
  await (await import('./auftragablage.js')).auftragAblegen(id);      // Dokumente und Pläne an der Anlage ablegen – nach Rückfrage (Liste 12.12.2026)
};
/** Hinweis im Schritt „Dokumentation“: nach der Abnahme prüfen, ob die Dokumentation eine Revision braucht */
export const revisionHinweis = (au, kette) => kette.some(s => s.art === 'doku' && s.stand === 'revision') ? `<div class="hinweis" id="doku-revision"><p><b>Die Abnahme ist abgeschlossen.</b> Entspricht die Dokumentation noch dem abgenommenen Stand, oder gab es danach Änderungen?</p>
  ${F.darf(1) ? `<div class="knopfreihe"><button class="b primaer" data-a="dokuBleibt" data-au="${esc(au.id)}" data-wahl="bleibt">bleibt wie zur Abnahme</button><button class="b" data-a="dokuBleibt" data-au="${esc(au.id)}" data-wahl="neu" title="Erst die neue Revision des Dokuments anlegen, dann hier bestätigen">neue Revision ist erstellt</button></div>` : ''}</div>` : '';
A.dokuBleibt = el => { speichere('auftrag', el.dataset.au, { dokuRev: { zeit: jetztIso(), von: S.benutzer?.name || '', wahl: el.dataset.wahl === 'neu' ? 'neu' : 'bleibt' } }); UI.neuZeichnen(); };
