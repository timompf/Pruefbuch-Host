// BMA Servicebuch – Hinweis auf neue Versionen (28.12.2026). Der Server sucht täglich bei GitHub und prüft die Unterschrift (lib/aktualisierung.py);
// hier wird nur angezeigt, für Administratoren mit dem Recht „Datensicherung“: Abschnitt in „Server & Sicherung“ und eine Karte in „Mein Bereich“.
import { A, UI, $, esc, de, toast } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, api } from './speicher.js';
import * as F from './fach.js';

const STUNDE = 3600000;
let stand = null, geholt = 0;

const neuHtml = n => `${n.neuerungen.length ? `<ul class="schlicht">${n.neuerungen.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
const ladenKnopf = u => `<a class="b primaer" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">Neue Version laden</a>`;

/** Abschnitt „Updates“ unter Einstellungen › Server & Sicherung */
export function updatesHtml(u) {
  if (!u.bereit) return '<h3>Updates</h3><p class="mut">Die Suche nach Updates ist in dieser Version noch nicht eingerichtet.</p>';
  const lage = u.neu ? `<p><b>Version ${esc(u.neu.version)}</b> vom ${esc(de(u.neu.datum))} ist verfügbar.</p>${neuHtml(u.neu)}` : u.fehler ? '' : `<p>${u.geprueft ? 'Keine neuere Version verfügbar.' : 'Noch nicht gesucht.'}</p>`;
  return `<h3>Updates</h3>${anleitungLink('bedienung-installation')}<div id="updates">${lage}${u.fehler ? `<p class="hinweis">${esc(u.fehler)}</p>` : ''}
    <p>${u.neu ? ladenKnopf(u) + ' ' : ''}<button class="b" data-a="upSuchen">Jetzt suchen</button></p>
    <p><label><input type="checkbox" data-c="upAn" ${u.suchen ? 'checked' : ''}> Täglich nach neuen Versionen suchen</label></p>
    ${u.geprueft ? `<p class="mut klein">Zuletzt gesucht: ${esc(de(u.geprueft))}</p>` : ''}</div>`;
}

/** Karte in „Mein Bereich“: erst Platzhalter, dann füllen – ohne Verbindung oder ohne neue Version bleibt sie weg */
export const updateKarte = () => !S.geraet && F.darfVerw('sicherung') ? `<div id="mein-update">${karte()}</div>` : '';
const karte = () => stand?.neu ? `<section class="karte mein-teil" data-teil="update"><div class="mein-kopf"><h2>Version ${esc(stand.neu.version)} ist verfügbar</h2></div>${neuHtml(stand.neu)}<p>${ladenKnopf(stand)} <a class="b" href="#/einstellungen/server">Einstellungen</a></p></section>` : '';
export async function updateHolen() {
  if (!$('#mein-update') || Date.now() - geholt < STUNDE) return;
  geholt = Date.now();
  try { stand = await api('update'); } catch { return; }
  const z = $('#mein-update'); if (z) z.innerHTML = karte();
}

const senden = async daten => { stand = await api('update', { methode: 'POST', daten }); UI.neuZeichnen(); };
A.upSuchen = async el => { el.disabled = true; try { await senden({ aktion: 'suchen' }); } catch (e) { toast(e.message, 'fehler'); el.disabled = false; } };
A.upAn = async el => { try { await senden({ suchen: el.checked }); } catch (e) { toast(e.message, 'fehler'); el.checked = !el.checked; } };
