// BMA Servicebuch – Revisionen der Prüf- und Einsatzprotokolle (aus dem Service Assistant v89): ein abgeschlossenes Protokoll wieder öffnen,
// ändern, neu unterschreiben und abschließen. Die frühere Fassung bleibt erhalten (R01, R02 …). Der Server sichert die gültige Fassung selbst
// (rev.basis) und vergibt die Nummern; ohne Verbindung arbeitet das Gerät mit seiner eigenen Sicherung weiter.
import { A, UI, esc, de, dialog, frage, felder, lesen, toast, jetztIso, pad, uid } from './kern.js';
import { S, hol, speichere, api, liste, NACH_ABGLEICH, abschluesseLesen, abschluesseSchreiben } from './speicher.js';
import * as F from './fach.js';
import { sigHtml, hatSig, sigBinden } from './signatur.js';
// Zweiter Abschluss wird Revision (P4.1): reine Regeln der Zusammenführung, gleich wie lib/revision2.py am Server
export { abschluesseZusammenfuehren, MANGELSTATUS, KETTE_ZUSAMMEN, ZUSAMMEN_VON, ketteText, verworfenenWert, feldLesbar, uebernahmeHinweis } from './abschluss.js';
import { sigKennung, sigZeiten, wertEingemischt, zusammenMeldung, zusammenText } from './abschluss.js';
export { sigKennung, sigZeiten };

export const REV_GRUENDE = ['Nachprüfung', 'Anpassung', 'Korrektur eines Eingabefehlers', 'Nachtrag fehlender Angaben', 'Änderung auf Wunsch des Betreibers', 'Sonstiges',
  'Zusammenführung zweier Abschlüsse'];   // letzter Grund setzt nur der Server (P4.2), nicht zur Auswahl
export const ZUSAMMEN_GRUND = REV_GRUENDE[REV_GRUENDE.length - 1];
const OFFEN = { pruefung: 'laufend', einsatz: 'offen' };
/** läuft gerade eine Bearbeitung (Revision)? */
export const inRev = x => !!x?.rev && !x.rev.verwerfen && !x.rev.fertig;
/** Nummer der Fassung: 1 = Erstfassung; während der Bearbeitung und bis der Server bestätigt hat die neue Nummer */
export const revNr = x => (x?.rev && !x.rev.verwerfen ? +x.rev.nr : +x?.rev_nr) || 1;
export const revName = n => 'R' + pad(n);
/** Zeile für den Protokollkopf, ab R02: „R02 vom 05.12.2026 – Nachprüfung (MG 3 nachgeprüft)“ */
export function revText(x) {
  const n = revNr(x); if (n < 2) return '';
  const e = x.rev && !x.rev.verwerfen ? { zeit: jetztIso(), grund: x.rev.grund, bem: x.rev.bem } : (x.rev_log || []).find(l => +l.nr === n) || {};
  return `${revName(n)} vom ${de(String(e.zeit || '').slice(0, 10))}${e.grund ? ' – ' + e.grund : ''}${e.bem ? ' (' + e.bem + ')' : ''} · ersetzt ${revName(n - 1)}`;
}
/** Unterschrift aus der früheren Fassung? Sie zählt in der Revision nicht – es muss neu unterschrieben werden. */
// sigKennung, sigZeiten (mit sig_frueher: von einem zweiten Abschluss ersetzte Unterschriften, Fix P4) stehen in abschluss.js
export const sigAlt = (x, sig) => inRev(x) && !!sigKennung(sig) && (x.rev.sigAlt || []).includes(sigKennung(sig));
/** darf dieser Benutzer das Protokoll nachträglich bearbeiten? */
export const revErlaubt = x => F.darf(1) && F.darfTaetig('revision', hol(x.anlage)) && x.status === 'abgeschlossen' && !x.storno && !x.importiert && !x.rev && !x.protokoll_neu;   // P4.4: erst wenn das Protokoll neu erzeugt ist

/** Knopf „Protokoll bearbeiten“ für die Ansicht eines abgeschlossenen Protokolls */
export const revKnopf = (art, x) => revErlaubt(x) ? `<button class="b" data-a="revStart" data-art="${art}" data-id="${x.id}">Protokoll bearbeiten</button>` : '';
/** Hinweisleiste in der Bearbeitung */
export function revZeile(art, x) {
  if (!inRev(x)) return '';
  return `<div class="karte hinweis revbar" id="revbar"><b>Protokoll in Bearbeitung – Revision ${revName(revNr(x))}</b>${x.rev.grund ? ' · ' + esc(x.rev.grund) : ''}${x.rev.bem ? ' · ' + esc(x.rev.bem) : ''}
    <br><span class="mut">Begonnen ${de(x.rev.seit)} von ${esc(x.rev.von || '')}. Bis zum erneuten Abschließen gilt die bisherige Fassung ${revName(revNr(x) - 1)}. Zum Abschließen muss der Techniker neu unterschreiben.</span>
    <div class="knopfreihe"><button class="b klein" data-a="revAlt" data-art="${art}" data-id="${x.id}" data-nr="${revNr(x) - 1}">Bisherige Fassung ansehen</button>
    <button class="b klein gefahr" data-a="revVerwerfen" data-art="${art}" data-id="${x.id}">Bearbeitung verwerfen</button></div></div>`;
}
/** frühere Fassungen in der Ansicht des abgeschlossenen Protokolls */
export function revFassungen(art, x) {
  const L = x.rev_alt || []; if (revNr(x) < 2 && !L.length) return '';
  return `<p class="revinfo"><span class="marke blau">${revName(revNr(x))}</span> ${esc(revText(x))}${L.length ? ' · Frühere Fassungen: ' + L.map(f => f.nicht_erzeugt ? `<span class="mut" title="Das Protokoll dieser Fassung wurde nie erzeugt (gleich danach erneut zusammengeführt)">${revName(f.nr)} (nicht erzeugt)</span>` : `<button class="b mini" data-a="revAlt" data-art="${art}" data-id="${x.id}" data-nr="${f.nr}">${revName(f.nr)} ansehen</button>`).join(' ') : ''}</p>`;
}
/** Marke für Listen: „R02“ bzw. „in Bearbeitung (R02)“ */
export const revMarke = x => inRev(x) ? ` <span class="marke gelb">in Bearbeitung (${revName(revNr(x))})</span>` : revNr(x) > 1 ? ` <span class="marke blau" title="${esc(revText(x))}">${revName(revNr(x))}</span>` : '';

A.revStart = async el => { await revBeginnen(el.dataset.art, hol(el.dataset.id)); };
/** Revision beginnen (Dialog „Protokoll bearbeiten“). vorbelegt: Felder, die gleich in die Revision geschrieben werden (z. B. ein übernommener
 *  Wert aus Einstellungen › Gleichzeitige Änderungen, P4.4); hinweis: Zeile im Dialog dazu. → true, wenn begonnen */
export async function revBeginnen(art, x, { vorbelegt = null, hinweis = '', bem = '', konflikt = null } = {}) {
  if (!x || !revErlaubt(x)) return false;
  const n = revNr(x) + 1;
  const w = await dialog('Protokoll bearbeiten', `<p>Das abgeschlossene Protokoll wird wieder geöffnet. Beim erneuten Abschließen entsteht die Fassung <b>${revName(n)}</b>; dafür ist eine neue Unterschrift des Technikers nötig.
    Die bisherige Fassung ${revName(n - 1)} bleibt erhalten und gilt bis dahin weiter. „Bearbeitung verwerfen“ stellt sie wieder her.</p>${hinweis ? `<p class="hinweis">${esc(hinweis)}</p>` : ''}
    <div class="raster">${felder([['grund', 'Begründung (freiwillig)', 'wahl', { werte: REV_GRUENDE.filter(g => g !== ZUSAMMEN_GRUND) }], ['bem', 'Bemerkung (freiwillig)', 'text', { max: 500, breit: true }]], { bem }, 'rv-')}</div>`, { okText: 'Bearbeiten', beiOk: d => lesen(d) });
  if (!w) return false;
  const basis = { ...x }; delete basis.id; delete basis._v; delete basis.rev;
  // html immer mitsenden: nach einem zweiten Abschluss hat der Server evtl. noch das Protokoll der Fassung davor (P4.4)
  speichere(art, x.id, { status: OFFEN[art], rev: { nr: n, grund: w.grund || '', bem: w.bem || '', von: S.benutzer.name, seit: jetztIso(), sigAlt: sigZeiten(x), basis, html: x.protokoll || await altHtml(art, x) } });
  if (vorbelegt) speichere(art, x.id, vorbelegt);
  if (konflikt) konfliktMerken(x.id, n, konflikt);   // konflikt = { id, feld, wert, teil } (M3)
  toast(`Bearbeitung begonnen (${revName(n)}).`);
  if (art === 'pruefung') location.hash = `#/${x.art === 'Inbetriebnahme' ? 'ibn' : 'pruefung'}/${x.id}`; else if (vorbelegt) location.hash = `#/einsatz/${x.id}`;   // aus Einstellungen › Gleichzeitige Änderungen zum Einsatz
  UI.neuZeichnen();
  return true;
}
async function altHtml(art, x) {
  const P = await import('./protokoll.js');
  return art === 'einsatz' ? P.einsatzHtml(x) : F.ibnArt(x.art) ? P.ibnHtml(x) : P.pruefungHtml(x);
}

// ---------------------------------------------------------------- Protokoll nach einem zweiten Abschluss neu erzeugen (P4.3/P4.4)
/** Hinweis in der Ansicht, solange der Server protokoll_neu führt (das gespeicherte HTML gehört noch zur Fassung davor) */
export const protokollNeuHinweis = x => x?.protokoll_neu ? `<p class="hinweis" id="protokoll-neu">Revision ${revName(revNr(x))} wird gerade erstellt. Drucken, PDF und E-Mail sind bis dahin gesperrt.</p>` : '';
/** Attribute für Drucken/PDF und E-Mail: gesperrt, solange das Protokoll neu erstellt wird */
export const protokollSperre = x => x?.protokoll_neu ? ' disabled title="Protokoll wird neu erstellt – bitte einen Moment"' : '';
/** gesperrt? (für die Aktionen selbst) – mit Meldung */
export function protokollGesperrt(x) { if (!x?.protokoll_neu) return false; toast('Protokoll wird neu erstellt – bitte einen Moment.', 'fehler'); return true; }
const erzeugt = new Set();
/** Protokoll aus den zusammengeführten Daten erzeugen und als {protokoll, protokoll_neu: null} speichern – nur mit Schreibrecht, einmal je
 *  Datensatz, Revision und Sitzung (Schutz gegen doppeltes Senden). Erzeugt ein anderes Gerät es gleichzeitig, antwortet der Server dem
 *  zweiten mit 409; speicher.js holt dann ohne Meldung den Stand des Servers. */
export async function protokollNeuErzeugen(art, x) {
  if (!x?.protokoll_neu || x.status !== 'abgeschlossen' || !F.darf(1)) return;
  const k = `${x.id}:${revNr(x)}`; if (erzeugt.has(k)) return; erzeugt.add(k);
  try {
    const y = hol(x.id); if (!y?.protokoll_neu) return;
    if (art === 'pruefung' && !String(y.protokoll || '').trim()) {   // Lastenheft 16.12.2026 (5.0): Protokoll ist ein Dokument → neuer Stand R+1
      await dokumentNachZusammenfuehrung(y);
      if (!hol(x.id)?.protokoll_neu) return;
      speichere(art, x.id, { protokoll_neu: null });
      UI.neuZeichnen(); return;
    }
    const html = await altHtml(art, y);
    if (!hol(x.id)?.protokoll_neu) return;   // inzwischen vom Server gekommen
    speichere(art, x.id, { protokoll: html, protokoll_neu: null });
    UI.neuZeichnen();
  } catch (e) {
    erzeugt.delete(k);   // ein späterer Versuch (nächstes Öffnen der Ansicht) bleibt möglich; kein Dialog
    console.warn('Protokoll neu erzeugen fehlgeschlagen:', e);
  }
}
/** 5.0: neuer Stand des Protokoll-Dokuments nach einem zweiten Abschluss. Feste Kennung je Prüfung und Revision (<id>-r<n>), damit zwei Geräte,
 *  die gleichzeitig neu erzeugen, denselben Datensatz schreiben statt zwei Stände. Ohne Dokument (IBN, deren Protokoll noch nicht angelegt ist) nichts. */
export async function dokumentNachZusammenfuehrung(p) {
  const nr = revNr(p), id = `${p.id}-r${nr}`; if (hol(id)) return id;
  const notiz = `Revision ${revName(nr)}: zwei Abschlüsse zusammengeführt`;
  if (p.art === 'Inbetriebnahme') {
    const I = await import('./ibn.js'), alt = I.ibnProtokollVon(p.id); if (!alt) return '';
    return I.ibnProtokollNeuerStand(p.id, { id, notiz });
  }
  const PR = await import('./pruefung.js'); if (!PR.pruefprotokollVon(p.id)) return '';
  return PR.pruefprotokollAblegen(p.id, { id, notiz });
}
/** K1.3: nach jedem Abgleich – (1) Protokolle mit protokoll_neu gleich neu erzeugen (nicht erst beim Öffnen der Ansicht);
 *  (2) Hinweis „… als Revision R0n zusammengeführt“, wenn der Server einen hier gesendeten Abschluss erst später zusammengeführt hat
 *  (gekoppeltes Gerät, Abgleichsdatei). Einträge älter als 14 Tage verfallen. */
export async function abschlussNachAbgleich() {
  // 5.0: zuerst der Hinweis, dann neu erzeugen – ein neuer Dokumentstand (Siegel, PDF) dauert länger als früher das HTML
  const o = abschluesseLesen(); let geaendert = false;
  for (const [id, m] of Object.entries(o)) {
    const x = hol(id), nr = zusammenMeldung(m, x, S.benutzer?.name);
    if (nr) toast(zusammenText(m.art, nr));
    if (nr || !x || Date.now() - (+m.zeit || 0) > 14 * 864e5) { delete o[id]; geaendert = true; }
  }
  if (geaendert) abschluesseSchreiben(o);
  for (const art of ['pruefung', 'einsatz']) for (const x of liste(art, y => y.protokoll_neu && y.status === 'abgeschlossen')) await protokollNeuErzeugen(art, x);
}
NACH_ABGLEICH.push(abschlussNachAbgleich);
A.revVerwerfen = async el => {
  const art = el.dataset.art, x = hol(el.dataset.id); if (!inRev(x)) return;
  if (!await frage('Bearbeitung verwerfen', `Alle Änderungen seit dem ${de(x.rev.seit)} gehen verloren; es gilt wieder die Fassung ${revName(revNr(x) - 1)}.`, 'Verwerfen')) return;
  const basis = x.rev.basis || {}, f = {};
  for (const k of Object.keys(x)) if (k !== 'id' && k !== '_v' && !(k in basis)) f[k] = null;
  speichere(art, x.id, { ...f, ...basis, rev: { verwerfen: true } });
  toast('Bearbeitung verworfen.'); UI.neuZeichnen();
};
A.revAlt = async el => {
  const x = hol(el.dataset.id), nr = +el.dataset.nr; if (!x) return;
  const f = (x.rev_alt || []).find(y => +y.nr === nr);
  const html = f?.html || (inRev(x) && nr === revNr(x) - 1 ? x.rev.html || x.rev.basis?.protokoll : '') || '';
  if (!html && !f?.nicht_erzeugt) {   // 5.0: Protokoll als Dokument – die frühere Fassung ist ein früherer Stand des Dokuments
    if (x.art === 'Inbetriebnahme') (await import('./ibn.js')).ibnProtokollVon(x.id); else (await import('./pruefung.js')).pruefprotokollVon(x.id);   // zwei Erstfassungen erst zu einer Reihe
    const D = liste('dokument', d => d.pruefung === x.id && (d.art === 'pruefprotokoll' || d.art === 'ibnprotokoll') && !d.geloescht).sort((a, b) => (+a.rev || 0) - (+b.rev || 0) || String(a.zeit || '').localeCompare(String(b.zeit || '')));
    const erster = D.filter(d => !d.vorgaenger).sort((a, b) => String(a.zeit || '').localeCompare(String(b.zeit || '')))[0];
    if (D.length) { location.hash = (await import('./dokumenteditor.js')).dokLink((nr <= 1 && erster ? erster : D[Math.min(nr, D.length) - 1]).id); return; }
  }
  if (!html) { toast('Diese Fassung ist auf dem Gerät nicht vorhanden.', 'fehler'); return; }
  const P = await import('./protokoll.js');
  P.vorschau(html, `Protokoll ${revName(nr)} (ersetzt durch ${revName(nr + 1)})`);
};
/** Unterschrift des Technikers für Protokolle ohne eigenes Unterschriftsfeld (Inbetriebnahme): data-art, data-id */
A.revSign = async el => {
  const art = el.dataset.art, x = hol(el.dataset.id); if (!x) return;
  const s = await dialog('Unterschrift Techniker', `${felder([['name', 'Name', 'text', { pflicht: true, std: S.benutzer.name }]])}<canvas id="sigc" width="600" height="200" class="sigflaeche" aria-label="Unterschriftsfeld"></canvas><button type="button" class="b klein" id="sigl">Löschen</button>`, {
    beiOk: d => { if (!lesen(d).name) throw new Error('Bitte den Namen angeben.'); if (d._sig.leer()) throw new Error('Bitte unterschreiben.'); return { name: lesen(d).name, ...sigBinden(d._sig.striche(), art + ':' + x.id), sid: uid('u') }; }
  });
  if (s) { speichere(art, x.id, { unterschriften: { ...(x.unterschriften || {}), techniker: s } }); UI.neuZeichnen(); }
};
/** Unterschriftsblock für die Revision eines Protokolls ohne eigenes Unterschriftsfeld */
export function revSigBlock(art, x) {
  if (!inRev(x)) return '';
  const s = x.unterschriften?.techniker, neu = s && !sigAlt(x, s);
  return `<h3>Unterschrift zur Revision ${revName(revNr(x))}</h3><div class="sigs"><div class="sig">${neu ? `${sigHtml(s)}<small>${esc(s.name)} · ${esc(s.ts)}</small>` : '<div class="sigleer"></div>'}
    <button class="b klein" data-a="revSign" data-art="${art}" data-id="${x.id}">Techniker unterschreibt</button></div></div>`;
}
/** Felder für das Abschließen in der Revision: Der Server setzt Nummer, Verlauf und frühere Fassung; bis er bestätigt, weiß das Gerät es selbst. */
export function revAbschlussFelder(x) {
  if (!inRev(x)) return {};
  return { rev: { nr: x.rev.nr, grund: x.rev.grund, bem: x.rev.bem, html: x.rev.html || x.rev.basis?.protokoll || '', fertig: true } };
}
// ---------------------------------------------------------------- Konflikt erst mit dem Abschluss der Revision erledigen (P4.5)
// Einstellungen › Gleichzeitige Änderungen › „Verworfenen übernehmen“ beginnt eine Revision. Der Konflikt gilt erst als erledigt, wenn der Server sie abgeschlossen
// hat; wird die Bearbeitung verworfen, bleibt er offen. Die Zuordnung steht nur auf diesem Gerät (abgeschlossene Protokolle sind am Server unveränderlich).
const KF_SCHLUESSEL = 'servicebuch-rev-konflikte';
const kfLesen = () => { try { return JSON.parse(localStorage.getItem(KF_SCHLUESSEL) || '{}') || {}; } catch { return {}; } };
const kfSchreiben = o => { try { localStorage.setItem(KF_SCHLUESSEL, JSON.stringify(o)); } catch { /* ohne Speicher: Konflikt bleibt offen */ } };
function konfliktMerken(id, nr, k) {
  const o = kfLesen();
  o[id] = typeof k === 'object' ? { nr, konflikt: k.id, feld: k.feld, wert: k.wert, teil: !!k.teil } : { nr, konflikt: k };
  kfSchreiben(o);
}
/** nach jedem Abgleich: Revision abgeschlossen (rev_nr ≥ nr, keine laufende Bearbeitung) und der übernommene Wert steht im Datensatz (M3) →
 *  Konflikt erledigen; sonst (verworfen, abgelehnt, Wert nicht angekommen) nur die Zuordnung löschen – der Konflikt bleibt offen */
export async function konflikteNachAbgleich() {
  const o = kfLesen(), ids = Object.keys(o); if (!ids.length) return;
  let geaendert = false;
  for (const id of ids) {
    const x = hol(id), m = o[id], { nr, konflikt } = m;
    if (!x) { delete o[id]; geaendert = true; continue; }
    if (x.rev || x.status !== 'abgeschlossen') continue;   // läuft noch
    if (+x.rev_nr >= nr && (!m.feld || wertEingemischt(m, x))) { try { await api('konflikte/' + konflikt, { methode: 'POST' }); } catch (e) { if (e?.code !== 404) { console.warn('Konflikt nicht erledigt:', e); continue; } } }
    delete o[id]; geaendert = true;
  }
  if (geaendert) kfSchreiben(o);
}
NACH_ABGLEICH.push(konflikteNachAbgleich);
/** vor dem Abschließen: fehlt die neue Unterschrift des Technikers? */
export const revSigFehlt = x => inRev(x) && (!x.unterschriften?.techniker || sigAlt(x, x.unterschriften.techniker));
