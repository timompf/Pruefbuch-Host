// BMA Servicebuch – Hinweis auf neue Versionen (28.12.2026). Der Server sucht täglich bei GitHub und prüft die Unterschrift (lib/aktualisierung.py);
// hier wird nur angezeigt, für Administratoren mit dem Recht „Datensicherung“: Abschnitt in „Server & Sicherung“ und eine Karte in „Mein Bereich“.
import { A, UI, $, esc, de, toast, frage } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, api } from './speicher.js';
import * as F from './fach.js';

const STUNDE = 3600000;
let stand = null, geholt = 0;

const neuHtml = n => `${n.neuerungen.length ? `<ul class="schlicht">${n.neuerungen.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
const ladenKnopf = u => u.einspielen ? `<button class="b primaer" data-a="upJetzt" ${u.wartet ? 'disabled' : ''}>Jetzt aktualisieren</button> <a class="b" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">Auf GitHub ansehen</a>`
  : `<a class="b primaer" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">Neue Version laden</a>`;
const auto = u => u.einspielen && u.suchen && u.wunsch.modus === 'auto';

/** Was mit der neuen Version geschieht (ein Satz) */
function plan(u) {
  if (!u.einspielen) return '';
  if (u.wartet) return '<p class="hinweis">Das Update beginnt in den nächsten Minuten. Der Server startet dabei kurz neu.</p>';
  const e = u.ergebnis, dies = e.version === u.neu.version;
  if (dies && e.ergebnis === 'laeuft') return '<p class="hinweis">Das Update wird gerade eingespielt.</p>';
  const nochmal = u.ergebnis.gescheitert === u.neu.version ? ' Diese Version wird nachts nicht noch einmal versucht.' : '';
  return (dies && e.ergebnis === 'fehler' ? `<p class="hinweis">Letzter Versuch am ${esc(de(e.zeit))}: ${esc(e.text)}${nochmal}</p>` : '')
    + (auto(u) && !nochmal ? `<p>Wird automatisch zwischen ${esc(u.wunsch.von)} und ${esc(u.wunsch.bis)} Uhr eingespielt.</p>` : '');
}
const wahl = u => !u.einspielen ? '' : `<p><label>Neue Versionen <select data-c="upModus" ${u.suchen ? '' : 'disabled'}><option value="auto" ${u.wunsch.modus === 'auto' ? 'selected' : ''}>automatisch einspielen</option><option value="melden" ${u.wunsch.modus === 'melden' ? 'selected' : ''}>nur melden</option></select></label></p>
    ${auto(u) ? `<p>Zeitfenster: <label>von <input type="time" id="up-von" data-c="upZeit" value="${esc(u.wunsch.von)}"></label> <label>bis <input type="time" id="up-bis" data-c="upZeit" value="${esc(u.wunsch.bis)}"></label></p>` : ''}`;

/** Abschnitt „Updates“ unter Einstellungen › Server & Sicherung */
export function updatesHtml(u) {
  if (!u.bereit) return '<h3>Updates</h3><p class="mut">Die Suche nach Updates ist in dieser Version noch nicht eingerichtet.</p>';
  const lage = u.neu ? `<p><b>Version ${esc(u.neu.version)}</b> vom ${esc(de(u.neu.datum))} ist verfügbar.</p>${neuHtml(u.neu)}${plan(u)}` : u.fehler ? '' : `<p>${u.geprueft ? 'Keine neuere Version verfügbar.' : 'Noch nicht gesucht.'}</p>`;
  return `<h3>Updates</h3>${anleitungLink('bedienung-installation')}<div id="updates">${lage}${u.fehler ? `<p class="hinweis">${esc(u.fehler)}</p>` : ''}
    <p>${u.neu ? ladenKnopf(u) + ' ' : ''}<button class="b" data-a="upSuchen">Jetzt suchen</button></p>
    <p><label><input type="checkbox" data-c="upAn" ${u.suchen ? 'checked' : ''}> Täglich nach neuen Versionen suchen</label></p>${wahl(u)}
    ${u.geprueft ? `<p class="mut klein">Zuletzt gesucht: ${esc(de(u.geprueft))}</p>` : ''}</div>`;
}

/** Karte in „Mein Bereich“: erst Platzhalter, dann füllen – ohne Verbindung oder ohne neue Version bleibt sie weg */
export const updateKarte = () => !S.geraet && F.darfVerw('sicherung') ? `<div id="mein-update">${karte()}</div>` : '';
const karte = () => stand?.neu ? `<section class="karte mein-teil" data-teil="update"><div class="mein-kopf"><h2>Version ${esc(stand.neu.version)} ist verfügbar</h2></div>${neuHtml(stand.neu)}${plan(stand)}<p>${ladenKnopf(stand)} <a class="b" href="#/einstellungen/server">Einstellungen</a></p></section>` : '';
export async function updateHolen() {
  if (!$('#mein-update') || Date.now() - geholt < STUNDE) return;
  geholt = Date.now();
  try { stand = await api('update'); } catch { return; }
  const z = $('#mein-update'); if (z) z.innerHTML = karte();
}

const senden = async daten => { stand = await api('update', { methode: 'POST', daten }); UI.neuZeichnen(); };
A.upJetzt = async el => {
  if (!await frage('Jetzt aktualisieren', 'Der Server wird aktualisiert und startet dabei neu. Er ist kurz nicht erreichbar; nicht gesendete Eingaben bleiben auf den Geräten und gehen danach hinaus.', 'Aktualisieren')) return;
  el.disabled = true; try { await senden({ aktion: 'einspielen' }); } catch (e) { toast(e.message, 'fehler'); el.disabled = false; }
};
A.upModus = async el => { try { await senden({ modus: el.value }); } catch (e) { toast(e.message, 'fehler'); UI.neuZeichnen(); } };
A.upZeit = async () => { const von = $('#up-von').value, bis = $('#up-bis').value; if (!von || !bis) return; try { await senden({ von, bis }); toast('Zeitfenster gespeichert.'); } catch (e) { toast(e.message, 'fehler'); UI.neuZeichnen(); } };
A.upSuchen = async el => { el.disabled = true; try { await senden({ aktion: 'suchen' }); } catch (e) { toast(e.message, 'fehler'); el.disabled = false; } };
A.upAn = async el => { try { await senden({ suchen: el.checked }); } catch (e) { toast(e.message, 'fehler'); el.checked = !el.checked; } };
