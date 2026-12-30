// BMA Servicebuch – Hinweis auf neue Versionen (28.12.2026). Der Server sucht täglich bei GitHub und prüft die Unterschrift (lib/aktualisierung.py);
// hier wird nur angezeigt, für Administratoren mit dem Recht „Datensicherung“: Abschnitt in „Server & Sicherung“ und eine Karte in „Mein Bereich“.
import { A, UI, $, esc, de, toast, frage, dialog } from './kern.js';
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
const DOCKER = '<p id="up-docker">Von selbst einspielen: Zeitplan nach docker/LIESMICH.md einrichten.</p>';
const wahl = u => !u.einspielen ? (u.docker ? DOCKER : '') : `<p><label>Neue Versionen <select data-c="upModus" ${u.suchen ? '' : 'disabled'}><option value="auto" ${u.wunsch.modus === 'auto' ? 'selected' : ''}>automatisch einspielen</option><option value="melden" ${u.wunsch.modus === 'melden' ? 'selected' : ''}>nur melden</option></select></label></p>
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

// ---- Laptop: eigene Updates (lib/geraetupdate.py), nie neuer als der Server
// Android: Installieren macht die App-Hülle (window.SBAndroid.update…); sie braucht einmal die Erlaubnis „Unbekannte Apps installieren“
const huelle = () => (window.SBAndroid?.updateStand ? window.SBAndroid : null);
const huelleStand = () => { try { return JSON.parse(huelle().updateStand()); } catch { return { erlaubt: false, still: false }; } };
const appBereit = u => { const h = huelleStand();
  return !h.erlaubt ? ['ist geladen. Android fragt vor der Installation einmal um Erlaubnis.', '<button class="b primaer" data-a="guErlauben">Installieren erlauben …</button> ']
    : [h.still && u.modus === 'auto' ? 'ist geladen und wird installiert, wenn die App eine halbe Stunde nicht benutzt wird.' : 'ist geladen.', '<button class="b primaer" data-a="guInstallieren">Jetzt installieren</button> ']; };
const NEUSTART = '<button class="b primaer" data-a="guNeustart">Jetzt neu starten</button>';
function geraetLage(u) {
  if (!u.neu) return `<p>${u.text ? esc(u.text) : u.gekoppelt ? 'Dieses Gerät hat die Version seines Servers.' : u.geprueft ? 'Keine neuere Version verfügbar.' : 'Noch nicht gesucht.'}</p>`;
  const v = esc(u.neu.version), von = u.gekoppelt ? ' Der Server läuft schon damit.' : '';
  const app = u.art === 'apk';
  const seite = app ? '' : `<a class="b" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">${u.art && u.lage !== 'paket' ? 'Auf GitHub ansehen' : 'Neue Version laden'}</a>`;
  const holen = u.art ? `<button class="b primaer" data-a="guLaden">${u.lage === 'fehler' ? 'Noch einmal versuchen' : 'Laden'}</button> ` : '';
  const [satz, knopf] = { laedt: ['wird geladen. Du kannst weiterarbeiten.', ''], bereit: app ? appBereit(u) : ['ist geladen und wird eingespielt, sobald du das Servicebuch schließt.', NEUSTART + ' '], laeuft: ['wird installiert.', ''] }[u.lage]
    || [`ist verfügbar.${von}`, u.lage === 'paket' ? '' : holen];
  return `<p><b>Version ${v}</b> ${satz}</p>${neuHtml(u.neu)}${u.text ? `<p class="hinweis">${esc(u.text)}</p>` : ''}<p>${knopf}${seite}</p>`;
}
const geraetInnen = u => `${geraetLage(u)}
    ${u.art ? `<p><label>Neue Versionen <select data-c="guModus"><option value="auto" ${u.modus === 'auto' ? 'selected' : ''}>${u.art === 'apk' ? 'automatisch im WLAN laden und installieren' : 'automatisch laden und beim Schließen einspielen'}</option><option value="melden" ${u.modus === 'melden' ? 'selected' : ''}>nur melden</option></select></label></p>` : ''}
    <p><button class="b" data-a="guSuchen">Jetzt prüfen</button></p><p class="mut klein">Installiert: ${esc(u.version)}${u.geprueft ? ` · zuletzt geprüft: ${esc(de(u.geprueft))}` : ''}</p>`;
/** Abschnitt „Updates“ unter Einstellungen › Geräte & Abgleich auf dem Laptop; gefüllt von geraetUpdateHolen */
export const geraetUpdateHtml = () => `<h3>Updates</h3>${anleitungLink('bedienung-installation')}<div id="geraet-update"><p class="mut">Lade …</p></div>`;
let geraetUhr = 0;
function geraetZeigen(u) {
  stand = u;
  const z = $('#geraet-update'); if (z) z.innerHTML = u.bereit ? geraetInnen(u) : '<p class="mut">Die Suche nach Updates ist in dieser Version noch nicht eingerichtet.</p>';
  clearTimeout(geraetUhr);
  if (z && u.lage === 'laedt') geraetUhr = setTimeout(geraetUpdateHolen, 3000);
}
export async function geraetUpdateHolen() {
  if (!$('#geraet-update')) return;
  try { geraetZeigen(await api('geraet/update')); } catch (e) { const z = $('#geraet-update'); if (z) z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; }
}
const geraetSenden = async (el, daten) => {
  el.disabled = true;
  try { const u = await api('geraet/update', { methode: 'POST', daten }); geraetZeigen(u); const m = $('#mein-update'); if (m) m.innerHTML = karte(); return true; } catch (e) { toast(e.message, 'fehler'); el.disabled = false; return false; }
};
A.guSuchen = el => geraetSenden(el, { aktion: 'suchen' });
A.guLaden = el => geraetSenden(el, { aktion: 'laden' });
A.guModus = el => geraetSenden(el, { modus: el.value });
A.guNeustart = async el => {
  if (!await frage('Jetzt neu starten', [['vorher', 'Vorher', 'Offene Eingaben abschließen'], ['anders', 'Startet neu', 'Das Servicebuch schließt sich und öffnet sich mit der neuen Version wieder']], 'Neu starten')) return;
  if (await geraetSenden(el, { aktion: 'neustart' })) toast('Das Servicebuch startet neu …');
};
A.guErlauben = () => { window.updateErgebnis = () => { geraetUpdateHolen(); UI.neuZeichnen(); }; huelle()?.updateErlauben(); };
A.guInstallieren = async () => {
  if (!await frage('Jetzt installieren', [['vorher', 'Vorher', 'Offene Eingaben abschließen'], ['anders', 'App schließt sich', 'Android installiert die neue Version', 'danach die App wieder öffnen'], ['bleibt', 'Bleibt erhalten', 'Daten und Kopplung']], 'Installieren')) return;
  window.updateErgebnis = text => { if (text) toast(text, 'fehler'); geholt = 0; geraetUpdateHolen(); updateHolen(); };
  huelle()?.updateInstallieren();
};
/** Laptop: in „Mein Bereich“ nur, was der Benutzer wissen oder tun muss */
const geraetKarte = u => u.neu && u.lage !== 'laedt' && u.lage !== 'laeuft' ? `<section class="karte mein-teil" data-teil="update"><div class="mein-kopf"><h2>Neue Version ${esc(u.neu.version)}</h2></div>${geraetLage(u)}<p><a class="b" href="#/einstellungen/abgleich">Einstellungen</a></p></section>` : '';

// ---- Popup bei jedem Start (Vorgabe 30.12.2026), solange eine neue Version bereitsteht; zusätzlich zur Karte in „Mein Bereich“
const betrifft = () => (S.geraet ? !S.geraet.app || !!huelle() : F.darfVerw('sicherung'));
const ANMELDESEITE = () => !S.token || document.body.classList.contains('anmeldeseite');
/** Was das Popup sagt und welche Aktion es anbietet: [Satz, Aktion, Beschriftung] */
function popupInhalt(u) {
  if (!S.geraet) return ['ist verfügbar.', u.einspielen && !u.wartet ? 'upJetzt' : '', 'Jetzt aktualisieren'];
  const h = u.art === 'apk' && u.lage === 'bereit' ? huelleStand() : null;
  if (h) return [appBereit(u)[0], h.erlaubt ? 'guInstallieren' : 'guErlauben', h.erlaubt ? 'Jetzt installieren' : 'Installieren erlauben …'];
  return { laedt: ['wird gerade geladen. Du kannst weiterarbeiten.', '', ''], bereit: ['ist geladen und wird eingespielt, sobald du das Servicebuch schließt.', 'guNeustart', 'Jetzt neu starten'] }[u.lage]
    || ['ist verfügbar.', u.art && u.lage !== 'paket' ? 'guLaden' : '', u.lage === 'fehler' ? 'Noch einmal versuchen' : 'Laden'];
}
let popupOffen = false;
export async function updatePopup() {
  if (popupOffen || !betrifft()) return;
  popupOffen = true;
  try {
    let u; try { u = stand = await api(S.geraet ? 'geraet/update' : 'update'); } catch { return; }      // ohne Verbindung zum Server: nächster Start
    while (document.querySelector('dialog[open]')) await new Promise(r => setTimeout(r, 400));      // z. B. „Schneller entsperren“ nach der Anmeldung
    if (!u.neu || u.lage === 'laeuft' || ANMELDESEITE()) return;
    const [satz, tun, text] = popupInhalt(u), laden = !tun && u.lage !== 'laedt' && !u.wartet && u.art !== 'apk';
    const w = await dialog('Neue Version', `<div id="update-popup"><p><b>Version ${esc(u.neu.version)}</b> ${satz}</p>${neuHtml(u.neu)}${S.geraet ? (u.text ? `<p class="hinweis">${esc(u.text)}</p>` : '') : plan(u)}</div>`, {
      knoepfe: `<button type="button" class="b" data-zu>${tun || laden ? 'Später' : 'Schließen'}</button>${tun ? `<button class="b primaer" value="ok">${esc(text)}</button>`
        : laden ? `<a class="b primaer" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">Neue Version laden</a>` : ''}` });
    if (w !== 'ok') return;
    await A[tun]({});
    if (tun === 'guLaden') toast(stand?.lage === 'fehler' ? stand.text || 'Laden fehlgeschlagen.' : 'Die neue Version wird geladen.', stand?.lage === 'fehler' ? 'fehler' : '');
  } finally { popupOffen = false; }
}
// Android beendet die App selten: Wer sie nach einer halben Stunde wieder öffnet, startet sie aus seiner Sicht neu
let verdeckt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { verdeckt = Date.now(); return; }
  if (huelle() && verdeckt && Date.now() - verdeckt > STUNDE / 2 && !ANMELDESEITE()) updatePopup();
});

/** Karte in „Mein Bereich“: erst Platzhalter, dann füllen – ohne Verbindung oder ohne neue Version bleibt sie weg */
export const updateKarte = () => betrifft() ? `<div id="mein-update">${karte()}</div>` : '';
const karte = () => S.geraet ? (stand ? geraetKarte(stand) : '') : stand?.neu ? `<section class="karte mein-teil" data-teil="update"><div class="mein-kopf"><h2>Version ${esc(stand.neu.version)} ist verfügbar</h2></div>${neuHtml(stand.neu)}${plan(stand)}<p>${ladenKnopf(stand)} <a class="b" href="#/einstellungen/server">Einstellungen</a></p></section>` : '';
export async function updateHolen() {
  if (!$('#mein-update') || Date.now() - geholt < STUNDE) return;
  geholt = Date.now();
  try { stand = await api(S.geraet ? 'geraet/update' : 'update'); } catch { return; }
  const z = $('#mein-update'); if (z) z.innerHTML = karte();
}

const senden = async daten => { stand = await api('update', { methode: 'POST', daten }); UI.neuZeichnen(); };
A.upJetzt = async el => {
  if (!await frage('Jetzt aktualisieren', [['anders', 'Startet neu', 'Der Server ist kurz nicht erreichbar', stand?.docker ? 'mit Docker beginnt es innerhalb von 10 Minuten und dauert einige Minuten' : ''], ['bleibt', 'Bleibt erhalten', 'Noch nicht gesendete Eingaben', 'sie werden danach von selbst gesendet']], 'Aktualisieren')) return;
  el.disabled = true; try { await senden({ aktion: 'einspielen' }); } catch (e) { toast(e.message, 'fehler'); el.disabled = false; }
};
A.upModus = async el => { try { await senden({ modus: el.value }); } catch (e) { toast(e.message, 'fehler'); UI.neuZeichnen(); } };
A.upZeit = async () => { const von = $('#up-von').value, bis = $('#up-bis').value; if (!von || !bis) return; try { await senden({ von, bis }); toast('Zeitfenster gespeichert.'); } catch (e) { toast(e.message, 'fehler'); UI.neuZeichnen(); } };
A.upSuchen = async el => { el.disabled = true; try { await senden({ aktion: 'suchen' }); } catch (e) { toast(e.message, 'fehler'); el.disabled = false; } };
A.upAn = async el => { try { await senden({ suchen: el.checked }); } catch (e) { toast(e.message, 'fehler'); el.checked = !el.checked; } };
