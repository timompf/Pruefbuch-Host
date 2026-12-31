// BMA Servicebuch – Löschen im laufenden Auftrag (30.12.2026): gemeinsame Menüpunkte und Rückfragen für Anhänge, Dokumente und Aufgaben, „Löschung beantragen“, Papierkorb.
// „Löschen“ gilt für alle und geht in den Papierkorb; „vom Gerät entfernen“ (Einstellungen › Abgleich › Daten auf dem Gerät) betrifft nur die Kopie auf dem Gerät.
// Regeln: loeschregeln.js (rein) und fach.js › loeschUrteil; der Server prüft selbst (lib/loeschen.py).
import { A, UI, $, esc, de, dialog, frage, toast, jetztIso, optMarke } from './kern.js';
import { S, hol, liste, speichere, loesche, api, abgleich, warteschlangeWeg } from './speicher.js';
import * as F from './fach.js';
import * as D from './dokument.js';
import * as AH from './anhaenge.js';
import { PAPIERKORB } from './loeschknopf.js';
import { PROTOKOLL_ARTEN, fehlendeProtokolle, schrittVon } from './loeschregeln.js';

const lauscher = new Set();
/** Seite, die gelöschte Dateien selbst aus ihrer Liste nimmt (Anhänge merken sich die letzte Liste): f(id) */
export const nachLoeschen = f => lauscher.add(f);
const ich = () => S.benutzer?.name || '';
const tage = () => hol('vorgaben')?.papierkorbTage || S.server?.papierkorb_tage || 30;
const mitDatum = z => de(String(z || '').slice(0, 10));

// ---------------------------------------------------------------- Löschanträge
/** Wer entscheidet, wenn der Name fehlt */
const eignerText = (name, art) => name || (art === 'aufgabe' ? 'wer sie angelegt hat' : 'wer es hochgeladen hat');
const SEITE = { dokument: 'dokumente', aufgabe: 'aufgaben' };      // Seite des Auftrags, auf der ein Eintrag steht
const gibtsNoch = x => x.ziel_art === 'datei' || !!hol(x.ziel);
export const offenerAntrag = id => liste('loeschantrag', x => x.ziel === id && x.status === 'offen')[0];
export const offeneAntraege = auId => liste('loeschantrag', x => x.auftrag === auId && x.status === 'offen' && gibtsNoch(x));
/** Darf das Konto über diesen Antrag entscheiden? (Projektleiter des Auftrags, Recht „alle“ oder wer den Eintrag hochgeladen bzw. erstellt hat) */
export function darfEntscheiden(x) {
  const ziel = x.ziel_art !== 'datei' ? hol(x.ziel) : { id: x.ziel, von: x.eigner, bezug: x.vorgang ? 'vorgang:' + x.vorgang : 'auftrag:' + x.auftrag };
  return !!ziel && F.loeschUrteil(ziel, x.ziel_art, true) === 'loeschen';
}
/** „Mein Bereich“: offene, über die ich entscheide; meine offenen; meine in den letzten 14 Tagen abgelehnten */
export function meineAntraege() {
  const ab = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10), L = liste('loeschantrag', gibtsNoch);
  return { entscheiden: L.filter(x => x.status === 'offen' && x.von !== ich() && darfEntscheiden(x)), eigene: L.filter(x => x.von === ich() && (x.status === 'offen' || x.status === 'abgelehnt' && String(x.erledigt || x.zeit || '') >= ab)) };
}
export const antragMarke = id => offenerAntrag(id) ? '<span class="marke gelb">Löschung beantragt</span>' : '';
/** Zeile eines Antrags mit Knöpfen; ort = Auftrag nennen (Mein Bereich) */
export function antragZeile(x, ort = false) {
  const au = ort && hol(x.auftrag), offen = x.status === 'offen', ent = offen && darfEntscheiden(x), t = `data-id="${esc(x.id)}"`;
  return `<li class="lo-antrag" data-antrag="${esc(x.id)}"><span><b>${esc(x.titel || 'Eintrag')}</b><small class="mut">${esc(x.von === ich() ? 'von dir beantragt' : `beantragt von ${x.von || '–'}`)} am ${mitDatum(x.zeit)}${x.grund ? `: ${esc(x.grund)}` : ''}${au ? `<br><a href="#/auftrag/${esc(au.id)}/${SEITE[x.ziel_art] || 'anhaenge'}">Auftrag ${esc(au.nummer || au.titel || '')}</a>` : ''}${
    offen ? (ent ? '' : `<br>Es entscheidet der Projektleiter oder ${esc(eignerText(x.eigner, x.ziel_art))}.`) : `<br><span class="fehler">Abgelehnt von ${esc(x.durch || '–')}${x.antwort ? `: ${esc(x.antwort)}` : ''}</span>`}</small></span>
    ${!offen ? '' : `<span class="knopfreihe">${ent ? `<button type="button" class="b" data-a="loAblehnen" ${t}>Ablehnen</button><button type="button" class="b gefahr" data-a="loAnnehmen" ${t}>Löschen</button>` : x.von === ich() ? `<button type="button" class="b" data-a="loZurueckziehen" ${t}>Zurückziehen</button>` : ''}</span>`}</li>`;
}
/** Block „Löschung beantragt“ auf den Seiten des Auftrags; leer, wenn nichts offen ist. art: nur Einträge dieser Art */
export function antraegeHtml(auId, art = '') {
  const L = offeneAntraege(auId).filter(x => !art || x.ziel_art === art);
  return L.length ? `<section class="karte" id="lo-antraege"><h3>Löschung beantragt <small class="mut">${L.length}</small></h3><ul class="lo-liste">${L.map(x => antragZeile(x)).join('')}</ul></section>` : '';
}

// ---------------------------------------------------------------- Menüpunkte
/** Menüpunkt zum Löschen: „Löschen“, „Löschung beantragen“, „Antrag zurückziehen“ oder nichts. art: 'datei' | 'dokument' | 'aufgabe'; klasse = Klasse des Knopfs ('b loesch': kleines Zeichen am Ende einer Zeile), aktion = eigene Aktion der Seite */
export function menuepunkt(x, art = 'datei', klasse = '', aktion = 'loWeg') {
  const u = F.loeschUrteil(x, art), an = u === 'antrag' && offenerAntrag(x.id), zeichen = !an && /\bloesch\b/.test(klasse), k = (a, t, mehr = '', id = x.id) => `<button type="button"${klasse ? ` class="${an && /\bloesch\b/.test(klasse) ? 'b mini' : klasse}"` : ''} data-a="${a}" data-id="${esc(id)}" data-art="${art}" data-name="${esc(x.name || x.titel || '')}"${art === 'aufgabe' && !zeichen ? ` aria-label="${t}: ${esc(x.titel || '')}"` : ''}${mehr}${zeichen ? ` aria-label="${esc(`${x.name || x.titel || 'Eintrag'}: ${t}`)}" title="${t}"` : ''}>${zeichen ? PAPIERKORB : t}</button>`;
  if (u === 'loeschen') return k(aktion, 'Löschen', `${x.meta?.ausgewertet ? ' data-ausgewertet="1"' : ''}${x.warte ? ' data-warte="1"' : ''}`);
  if (u !== 'antrag') return '';
  if (an) return an.von === ich() ? k('loZurueckziehen', 'Löschantrag zurückziehen', '', an.id) : '';
  const v = art === 'datei' ? /^vorgang:(.+)$/.exec(x.bezug || '')?.[1] || '' : schrittVon(x);
  return k('loAntrag', 'Löschung beantragen', ` data-eigner="${esc(x.von || x.ersteller || '')}" data-anlage="${esc(x.anlage || '')}" data-vorgang="${esc(v)}" data-auftrag="${esc(F.loeschOrt(x).auftrag?.id || '')}"`);
}

// ---------------------------------------------------------------- Löschen
/** Rückfrage und Löschen → true, wenn gelöscht. x = { id, name, warte, ausgewertet } */
export async function loeschen(x, art = 'datei', bestaetigt = '') {
  const d = art !== 'datei' ? hol(x.id) : null, was = { dokument: 'Dokument', aufgabe: 'Aufgabe' }[art] || 'Anhang', name = d ? d.titel || was : x.name, Z = [];
  if (x.warte) Z.push(['weg', 'Noch nicht hochgeladen', 'wird sofort verworfen, nicht wiederherstellbar']);
  else Z.push(['weg', 'Papierkorb', `${tage()} Tage lang wiederherstellbar, danach im Archiv`]);
  if (d && art === 'dokument') {
    const { auftrag } = F.loeschOrt(d), pflicht = d.fertig && PROTOKOLL_ARTEN.includes(d.art) && auftrag && !auftrag.intern && fehlendeProtokolle({ dw_x: { art: d.art, schritt: schrittVon(d) } }, dokumenteVon(auftrag.id).filter(y => y.id !== d.id)).length;
    if (pflicht) Z.push(['achtung', 'Nötig zum Abschluss', 'muss davor neu erstellt werden']);
    if (Object.keys(d).some(k => k.startsWith('us_') && d[k]?.name) || Object.keys(d.unterschriften || {}).length) Z.push(['achtung', 'Unterschriften', 'müssen dann neu eingeholt werden']);
  }
  if (x.ausgewertet) Z.push(['bleibt', 'Bleibt', 'Was beim Auswerten übernommen wurde']);
  if (!await frage(`${was} löschen`, [`„${name}“ wird für alle gelöscht.${bestaetigt ? ` Beantragt von ${bestaetigt}.` : ''}`, ...Z], 'Löschen')) return false;
  try {
    if (x.warte) await warteschlangeWeg(x.id); else if (d) loesche(x.id); else await api('dateien/' + encodeURIComponent(x.id), { methode: 'DELETE' });
  } catch (e) { toast(e.message, 'fehler'); return false; }
  for (const f of lauscher) f(x.id);
  await abgleich().catch(() => {});      // Antrag, Vermerk für den Abschluss und Papierkorb setzt der Server
  if (d && hol(x.id)) return false;      // vom Server abgelehnt (inzwischen abgeschlossen): die Meldung kommt vom Abgleich
  toast(x.warte ? 'Anhang verworfen.' : 'In den Papierkorb gelegt.');
  return true;
}
/** Übriger Eintrag (Plan, Lieferschein): Rückfrage, löschen, abgleichen → true, wenn gelöscht. was = „Plan“, folgen = weitere Zeilen der Rückfrage (folgen.js) */
export async function satzLoeschen(id, was, name, folgen = []) {
  if (!await frage(`${was} löschen`, [`„${name}“ wird für alle gelöscht.`, ['weg', 'Papierkorb', `${tage()} Tage lang wiederherstellbar, danach im Archiv`], ...folgen], 'Löschen')) return false;
  loesche(id); await abgleich().catch(() => {});      // was mitgeht (Seiten, Marker, Beleg), bestimmt der Server
  if (hol(id)) return false;      // vom Server abgelehnt: die Meldung kommt vom Abgleich
  toast('In den Papierkorb gelegt.'); return true;
}
/** Firmenlogo bzw. eigene Vorlage entfernen: alle Fassungen, sonst gälte wieder die vorige */
export async function vorlageLeeren(bezug) { for (const f of (await api('dateien?bezug=' + encodeURIComponent(bezug))).liste || []) await api('dateien/' + encodeURIComponent(f.id), { methode: 'DELETE' }); }
const standNeu = () => document.dispatchEvent(new Event('sb-loeschstand'));      // offene Fenster mit Lösch-Zeichen zeichnen ihre Liste neu
export const dokumenteVon = auId => { const V = new Set([...liste('einsatz', e => e.auftrag === auId), ...liste('pruefung', p => p.auftrag === auId)].map(x => x.id)); return liste('dokument', d => d.auftrag === auId || V.has(schrittVon(d))); };
A.loWeg = async el => { const s = el.dataset; if (await loeschen({ id: s.id, name: s.name, warte: !!s.warte, ausgewertet: !!s.ausgewertet }, s.art)) UI.neuZeichnen(); };
A.loAntrag = async el => {
  const s = el.dataset;
  const g = await dialog('Löschung beantragen', `<p>„${esc(s.name)}“ bleibt, bis der Projektleiter oder ${esc(eignerText(s.eigner, s.art))} die Löschung bestätigt.</p>
    <label class="feld breit"><span>Grund${optMarke()}</span><textarea id="lo-grund" rows="3" maxlength="500"></textarea></label>`, { okText: 'Beantragen', gefahr: false, beiOk: d => ({ grund: $('#lo-grund', d).value.trim() }) });
  if (!g) return;
  speichere('loeschantrag', null, { ziel: s.id, ziel_art: s.art, status: 'offen', titel: s.name, anlage: s.anlage, auftrag: s.auftrag, vorgang: s.vorgang, eigner: s.eigner, von: ich(), zeit: jetztIso(), grund: g.grund });
  toast('Löschung beantragt.'); UI.neuZeichnen(); standNeu();
};
A.loAnnehmen = async el => { const x = hol(el.dataset.id); if (x && await loeschen({ id: x.ziel, name: x.titel }, x.ziel_art, x.von)) UI.neuZeichnen(); };
A.loAblehnen = async el => {
  const x = hol(el.dataset.id); if (!x) return;
  const g = await dialog('Löschung ablehnen', `<p>„${esc(x.titel)}“ bleibt. ${esc(x.von)} sieht deine Antwort.</p><label class="feld breit"><span>Antwort${optMarke()}</span><textarea id="lo-antwort" rows="3" maxlength="500"></textarea></label>`, { okText: 'Ablehnen', gefahr: false, beiOk: d => ({ antwort: $('#lo-antwort', d).value.trim() }) });
  if (!g) return;
  speichere('loeschantrag', x.id, { status: 'abgelehnt', antwort: g.antwort }); toast('Löschung abgelehnt.'); UI.neuZeichnen();
};
A.loZurueckziehen = el => { speichere('loeschantrag', el.dataset.id, { status: 'zurueckgezogen' }); toast('Löschantrag zurückgezogen.'); UI.neuZeichnen(); standNeu(); };

// ---------------------------------------------------------------- Papierkorb
let KORB = null;      // zuletzt gezeigte Liste { ziel, auftrag, L }
let AUF = false;
const artName = e => !['datei', 'dokument'].includes(e.art) ? e.artname : e.art === 'dokument' ? D.ARTEN[e.kat] && D.ARTEN[e.kat] !== e.name ? D.ARTEN[e.kat] : 'Dokument' : AH.artName(e.kat);
export const papierkorbZeile = (e, { ort = false, vorzeitig = false } = {}) => `<li data-korb="${esc(e.id)}"><span><b>${esc(e.name)}</b><small class="mut">${esc(artName(e))}, gelöscht ${mitDatum(e.am)}${e.von ? ` von ${esc(e.von)}` : ''}${ort ? `<br>${e.auftrag ? `<a href="#/auftrag/${esc(e.auftrag)}/${SEITE[e.art] || 'anhaenge'}">Auftrag ${esc(e.nummer || '')}</a>` : hol(e.anlage) ? esc(F.anlageTitel(hol(e.anlage))) : ''}` : ''}<br>ins Archiv am ${de(e.bis)}</small></span>
  <span class="knopfreihe">${vorzeitig && e.frei ? `<button type="button" class="b" data-a="arVorzeitig" data-id="${esc(e.id)}" data-typ="${e.art === 'datei' ? 'datei' : 'satz'}" data-name="${esc(e.name)}">Vorzeitig löschen …</button>` : ''}${e.darf ? `<button type="button" class="b" data-a="loZurueck" data-id="${esc(e.id)}" data-art="${e.art}" aria-label="${esc(e.name)} wiederherstellen">Wiederherstellen</button>` : ''}</span></li>`;
/** Aufklappbarer Block unter Anhängen, Dokumenten und Aufgaben eines Auftrags; nur sichtbar, wenn etwas im Papierkorb liegt (braucht den Server). art: nur Einträge dieser Art */
export async function papierkorbZeigen(ziel, auId, art = '') {
  if (!ziel) return;
  const zeigen = alle => { const L = alle.filter(e => !art || e.art === art); ziel.innerHTML = L.length ? `<details class="karte" id="lo-papierkorb"${AUF ? ' open' : ''}><summary><b>Papierkorb</b> <span class="mut">${L.length}</span></summary><ul class="lo-liste">${L.map(e => papierkorbZeile(e)).join('')}</ul></details>` : '';
    $('details', ziel)?.addEventListener('toggle', e => { AUF = e.target.open; }); };
  if (KORB?.auftrag === auId) zeigen(KORB.L);
  try { const r = await api('papierkorb?auftrag=' + encodeURIComponent(auId)); if (!ziel.isConnected) return; KORB = { auftrag: auId, L: r.liste || [] }; zeigen(KORB.L); } catch { if (ziel.isConnected && KORB?.auftrag !== auId) ziel.innerHTML = ''; }
}
A.loZurueck = async el => {
  try { await api('papierkorb', { methode: 'POST', daten: { art: el.dataset.art, id: el.dataset.id, was: 'zurueck' } }); await abgleich().catch(() => {}); toast('Wiederhergestellt.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); }
};
