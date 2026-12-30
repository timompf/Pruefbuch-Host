// BMA Servicebuch – abgebrochene Inbetriebnahme, Meldertausch, Anlagenänderung fortsetzen (30.12.2026): Karte auf der Seite des Vorgangs,
// Knopf in Anlage › Prüfungen, Angebot im Startdialog. Regeln: wiederaufnahme.js.
import { A, UI, esc, de, frage, jetztIso, toast } from './kern.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as W from './wiederaufnahme.js';
import { vorgangStarten, internerAuftragOeffnen } from './vorortui.js';

export const moeglich = W.moeglich;
const link = p => PH.vorgangLink({ id: p.id, auftrag: p.auftrag && hol(p.auftrag) ? p.auftrag : '' });
/** Was steht dem Fortsetzen im Weg? → null oder { text, vorgang? } */
function sperreVon(p) {
  const anlage = hol(p.anlage) || null, auftrag = p.auftrag ? hol(p.auftrag) : null;
  return W.sperre(p, { anlage, auftrag, auftragZu: !!auftrag && F.auftragFertig(auftrag), laufend: F.laufende().find(x => x.anlage === p.anlage && x.id !== p.id) || null, darf: F.darfTaetig(F.PRUEF_TAET[p.art], anlage) });
}
const datum = z => de(String(z || '').slice(0, 10)), tag = z => esc(datum(z));      // de() lässt Unbekanntes stehen, daher esc
const wann = p => `Abgebrochen${p.abgebrochen?.zeit ? ' am ' + tag(p.abgebrochen.zeit) : ''}`;
const grundText = x => x?.grund && x.grund !== '–' ? x.grund : '';
/** Frühere Unterbrechungen (wer, wann, Grund); leer ohne */
export const abbruchVerlauf = p => (p.abbrueche || []).length ? `<details class="mut klein" id="ib-abbrueche"><summary>Unterbrechungen (${p.abbrueche.length})</summary><ul>${p.abbrueche.map(x => `<li>abgebrochen${x.zeit ? ' am ' + tag(x.zeit) : ''} von ${esc(x.von || '–')}${grundText(x) ? ` („${esc(grundText(x))}“)` : ''}, fortgesetzt am ${tag(x.weiterZeit)} von ${esc(x.weiterVon || '–')}</li>`).join('')}</ul></details>` : '';
/** Karte oben auf der Seite eines abgebrochenen Vorgangs */
export function karte(p) {
  if (!W.moeglich(p)) return '';
  const s = sperreVon(p), g = grundText(p.abgebrochen);
  return `<div class="karte au-weiter" id="ib-abgebrochen"><div><small>${wann(p)}${p.abgebrochen?.von ? ' von ' + esc(p.abgebrochen.von) : ''}</small><b>${g ? esc(g) : 'Ohne Angabe eines Grundes'}</b>
      <small>Zählt nicht, die Anlage ist unverändert. Alle Eingaben sind gespeichert.</small>${s && F.darf(1) ? `<small class="aw-sperre" id="ib-sperre">Fortsetzen geht gerade nicht: ${esc(s.text)}${s.vorgang ? ` <a href="${esc(link(hol(s.vorgang) || { id: s.vorgang }))}">Dorthin wechseln</a>` : ''}</small>` : ''}</div>
    ${F.darf(1) ? `<button type="button" class="b primaer" data-a="ibFortsetzen" data-id="${esc(p.id)}"${s ? ' disabled aria-describedby="ib-sperre"' : ''}>${esc(p.art)} fortsetzen</button>` : ''}</div>`;
}
/** „Fortsetzen“ in einer Zeile (Anlage › Prüfungen); gesperrte zeigen den Grund auf ihrer Seite */
export const zeilenKnopf = p => W.moeglich(p) && F.darf(1) && !sperreVon(p) ? `<button type="button" class="b mini" data-a="ibFortsetzen" data-id="${esc(p.id)}" aria-label="${esc(p.art)} vom ${esc(de(p.datum))} fortsetzen">Fortsetzen</button>` : '';
/** Angebot im Startdialog → { html, opt } (opt für dialog()); stand(p) → { alle, offen } der Prüfpunkte, sonst null */
export function startAngebot(aid, art, auftrag = '', stand = () => null) {
  const p = W.angebot(liste('pruefung', x => x.anlage === aid), { anlage: aid, art, auftrag, frei: x => !sperreVon(x) });
  if (!p) return { html: '', opt: {} };
  const z = stand(p), g = grundText(p.abgebrochen);
  return { html: `<div class="karte au-weiter" id="ib-angebot"><div><small>${wann(p)}${z?.alle ? ` · ${z.alle - z.offen} von ${z.alle} Prüfpunkten beantwortet` : ''}</small><b>${art === 'Meldertausch' ? 'Angefangener' : 'Angefangene'} ${esc(art)} vorhanden</b>${g ? `<small>${esc(g)}</small>` : ''}</div>
      <button type="button" class="b primaer" id="ib-weiter" data-a="ibFortsetzen" data-id="${esc(p.id)}">Fortsetzen</button></div><h3>Oder neu beginnen</h3>`,
    opt: { start: '#ib-weiter', knoepfe: '<button type="button" class="b" data-zu>Schließen</button><button class="b" value="ok">Neu beginnen</button>' } };
}

A.ibFortsetzen = async el => {
  const p = hol(el.dataset.id); if (!W.moeglich(p) || !F.darf(1)) return;
  const s = sperreVon(p); if (s) { toast(s.text, 'fehler'); return; }
  const N = W.seither(p, [...liste('pruefung', x => x.anlage === p.anlage), ...liste('einsatz', x => x.anlage === p.anlage)]);
  if (N.length && !await frage(`${p.art} fortsetzen?`, [['achtung', 'Seither abgeschlossen', N.slice(-5).map(v => `${PH.reiterName(v)} am ${datum(v.abgeschlossen)}`)],
    ['bleibt', 'Deine Eingaben', 'Stand vor dem Abbruch', 'bitte prüfen, ob sie noch stimmen'], ['geht', 'Beim Abschluss', 'Übernahme auf den heutigen Stand der Anlage']], 'Fortsetzen', 'Schließen')) return;
  el.closest('dialog')?._fertig?.({ weiter: p.id });      // aus dem Startdialog
  internerAuftragOeffnen(p.id);
  speichere('pruefung', p.id, W.fortsetzenFelder(p, { name: S.benutzer?.name || '', zeit: jetztIso() }));
  vorgangStarten('pruefung', p.id);      // Zeit vor Ort und heutiger Tag
  toast(`${p.art} fortgesetzt.`);
  const z = link(hol(p.id)); if (location.hash === z) UI.neuZeichnen(); else location.hash = z;
};
