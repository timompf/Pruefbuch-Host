// BMA Servicebuch – Hinweis auf neue Versionen (28.12.2026). Der Server sucht täglich bei GitHub und prüft die Unterschrift (lib/aktualisierung.py);
// hier wird nur angezeigt, für Administratoren mit dem Recht „Datensicherung“: Abschnitt in „Server & Sicherung“ und eine Karte in „Mein Bereich“.
import { A, UI, $, esc, de, toast, frage, dialog } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, api } from './speicher.js';
import * as F from './fach.js';

const STUNDE = 3600000;
let stand = null, geholt = 0;

const neuHtml = n => `${n.neuerungen.length ? `<ul class="schlicht">${n.neuerungen.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
/** In „Mein Bereich“ nur ein Knopf: Die Änderungen öffnen sich im Popup (Vorgabe 30.12.2026) */
const neuKnopf = n => n.neuerungen.length ? '<button class="b" data-a="upNeues">Was ist neu?</button> ' : '';
A.upNeues = () => { if (stand?.neu) dialog(`Neu in Version ${stand.neu.version}`, neuHtml(stand.neu), { knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' }); };
const ladenKnopf = u => u.einspielen ? `<button class="b primaer" data-a="upJetzt" ${u.wartet ? 'disabled' : ''}>Jetzt aktualisieren</button> <a class="b" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">Auf GitHub ansehen</a>`
  : `<a class="b primaer" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">Neue Version laden</a>`;
const EINSTELLUNGEN = wo => `<a class="b" href="#/einstellungen/${wo}">Einstellungen</a>`;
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

/** Abschnitt „Updates“ unter Einstellungen › Server & Sicherung › Zustand */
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
const mb = n => (n / 1e6).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Laufendes Laden (u.laeuft: phase sucht | laedt | wartet | prueft). Der Balken wird von laufZeigen an Ort und Stelle weitergestellt. */
const laufText = l => l.phase === 'laedt' && l.gesamt ? `${mb(l.geladen)} von ${mb(l.gesamt)} MB geladen`
  : l.phase === 'wartet' ? `Verbindung unterbrochen, nächster Versuch folgt. ${mb(l.geladen)} von ${mb(l.gesamt)} MB geladen` : l.phase === 'prueft' ? 'Datei wird geprüft' : 'Verbindung zu GitHub wird aufgebaut';
const balken = l => l.gesamt && l.phase !== 'sucht' ? `max="${l.gesamt}" value="${l.geladen}"` : '';
const laufHtml = u => `<div class="up-lauf"><progress ${balken(u.laeuft)} aria-label="Neue Version laden"></progress><p class="up-lauf-text" ${u.laeuft.phase === 'laedt' ? '' : 'role="status"'}>${esc(laufText(u.laeuft))}</p></div>`;
const ladenText = u => u.geladen ? 'Weiterladen' : u.groesse ? `Laden (${mb(u.groesse)} MB)` : 'Laden';
const restHtml = u => u.geladen && !u.laeuft && u.lage !== 'bereit' ? `<p class="mut klein">${mb(u.geladen)}${u.groesse ? ` von ${mb(u.groesse)}` : ''} MB sind schon geladen.</p>` : '';
const grund = u => (u.text && !u.laeuft ? `<p class="hinweis" ${gewartet ? 'role="alert"' : ''}>${esc(u.text)}</p>` : '');
const laufSatz = u => (u.laeuft.phase === 'sucht' && !gewartet ? 'ist verfügbar.' : 'wird geladen. Du kannst weiterarbeiten.');      // von selbst nachgesehen oder geladen
/** knapp (Karte in „Mein Bereich“): Änderungen hinter „Was ist neu?“, alle Knöpfe in einer Reihe */
function geraetLage(u, knapp = false) {
  const liste = knapp ? '' : neuHtml(u.neu || { neuerungen: [] }), mehr = knapp ? ` ${neuKnopf(u.neu)}${EINSTELLUNGEN('abgleich')}` : '';
  if (!u.neu) return u.laeuft ? laufHtml(u) : `<p>${u.text ? esc(u.text) : u.gekoppelt ? 'Dieses Gerät hat die Version seines Servers.' : u.geprueft ? 'Keine neuere Version verfügbar.' : 'Noch nicht gesucht.'}</p>`;
  const v = esc(u.neu.version), von = u.gekoppelt ? ' Der Server läuft schon damit.' : '';
  if (u.laeuft) return `<p><b>Version ${v}</b> ${laufSatz(u)}</p>${laufHtml(u)}${liste}${mehr && `<p>${mehr}</p>`}`;
  const app = u.art === 'apk';
  const seite = app ? '' : `<a class="b" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">${u.art && u.lage !== 'paket' ? 'Auf GitHub ansehen' : 'Neue Version laden'}</a>`;
  const holen = u.art ? `<button class="b primaer" data-a="guLaden">${ladenText(u)}</button> ` : '';
  const [satz, knopf] = { bereit: app ? appBereit(u) : ['ist geladen und wird eingespielt, sobald du das Servicebuch schließt.', NEUSTART + ' '], laeuft: ['wird installiert.', ''] }[u.lage]
    || [`ist verfügbar.${von}`, u.lage === 'paket' ? '' : holen];
  return `<p><b>Version ${v}</b> ${satz}</p>${grund(u)}${restHtml(u)}${liste}<p>${knopf}${seite}${mehr}</p>`;
}
const geraetInnen = u => `${geraetLage(u)}
    ${u.art ? `<p><label>Neue Versionen <select data-c="guModus"><option value="auto" ${u.modus === 'auto' ? 'selected' : ''}>${u.art === 'apk' ? 'automatisch im WLAN laden und installieren' : 'automatisch laden und beim Schließen einspielen'}</option><option value="melden" ${u.modus === 'melden' ? 'selected' : ''}>nur melden</option></select></label></p>` : ''}
    ${u.laeuft ? '' : '<p><button class="b" data-a="guSuchen">Jetzt prüfen</button></p>'}<p class="mut klein">Installiert: ${esc(u.version)}${u.geprueft ? ` · zuletzt geprüft: ${esc(de(u.geprueft))}` : ''}</p>`;
/** Abschnitt „Updates“ unter Einstellungen › Über das Programm (App und Laptop); gefüllt von geraetUpdateHolen */
export const geraetUpdateHtml = () => `<h3>Updates</h3>${anleitungLink('bedienung-installation')}<div id="geraet-update"><p class="mut">Lade …</p></div>`;
// Ein Stand, drei Orte: Abschnitt in den Einstellungen, Karte in „Mein Bereich“, Popup. Solange etwas läuft, wird jede Sekunde nachgefragt.
let geraetUhr = 0, gezeigt = '', gewartet = false;
const ORTE = '#geraet-update, #mein-update, #update-popup';
const bild = u => JSON.stringify([u.lage, u.text, u.neu?.version, u.modus, u.geprueft, u.geladen && !u.laeuft, u.laeuft?.phase, huelle() ? huelleStand() : 0]);
// Nur ersetzen, was sich geändert hat: Sonst verschwindet der Knopf unter dem Finger, wenn gerade eine Antwort ankommt, und das Tippen geht verloren
const setze = (el, html) => { if (el && (el._html !== html || !el.childNodes.length)) { el.innerHTML = html; el._html = html; } };
const sichtbar = e => { const r = e.getBoundingClientRect(); return e.childElementCount && r.bottom > 0 && r.top < innerHeight; };
function geraetZeigen(u, neu = true) {
  stand = u;
  if (!neu && gezeigt === bild(u)) {      // nur der Balken: Fokus und Rollposition bleiben
    document.querySelectorAll('.up-lauf').forEach(d => { const p = d.querySelector('progress'); if (u.laeuft?.gesamt) { p.max = u.laeuft.gesamt; p.value = u.laeuft.geladen; } d.querySelector('.up-lauf-text').textContent = laufText(u.laeuft); });
  } else {
    const z = $('#geraet-update'), m = $('#mein-update'), hier = [z, m].find(x => x?.contains(document.activeElement));
    setze(z, u.bereit ? geraetInnen(u) : '<p class="mut">Die Suche nach Updates ist in dieser Version noch nicht eingerichtet.</p>');
    setze(m, karte());
    popupZeichnen(u);
    if (hier && !hier.contains(document.activeElement)) { const f = hier.querySelector('.up-lauf, .b.primaer, .b'); if (f?.matches('.up-lauf')) f.tabIndex = -1; f?.focus({ preventScroll: true }); }      // der Fokus stand auf dem ersetzten Knopf
  }
  gezeigt = bild(u);
  clearTimeout(geraetUhr);
  if (u.laeuft) { if (gewartet || document.querySelector(ORTE)) geraetUhr = setTimeout(nachfragen, 1000); return; }
  if (gewartet && !neu) {                 // vom Benutzer begonnen: das Ende auch dann melden, wenn er inzwischen woanders ist
    gewartet = false;
    if (u.lage === 'bereit') toast(`Version ${u.neu.version} ist geladen.`, 'ok'); else if (u.lage === 'fehler' && ![...document.querySelectorAll(ORTE)].some(sichtbar)) toast(u.text, 'fehler');      // sonst steht es schon da
  }
}
async function nachfragen() {
  if (!S.token) return;
  try { geraetZeigen(await api('geraet/update'), false); } catch { geraetUhr = setTimeout(nachfragen, 3000); }
}
export async function geraetUpdateHolen() {
  if (!$('#geraet-update')) return;
  try { geraetZeigen(await api('geraet/update')); } catch (e) { setze($('#geraet-update'), `<p class="mut">${esc(e.message)}</p>`); }
}
const geraetSenden = async (el, daten) => {
  el.disabled = true;
  try { geraetZeigen(await api('geraet/update', { methode: 'POST', daten })); el.disabled = false; return true; } catch (e) { toast(e.message, 'fehler'); el.disabled = false; return false; }
};
A.guSuchen = el => geraetSenden(el, { aktion: 'suchen' });
A.guLaden = async el => {
  if (stand?.laeuft) return;
  if (stand?.neu) geraetZeigen({ ...stand, laeuft: { phase: 'sucht', geladen: 0, gesamt: 0 } });      // sofort zeigen, dass es losgeht
  clearTimeout(geraetUhr); gewartet = true;
  if (!await geraetSenden(el, { aktion: 'laden' })) { gewartet = false; if (stand) geraetZeigen({ ...stand, laeuft: null }); return; }
  if (!stand.laeuft) geraetZeigen(stand, false);       // schon fertig oder gescheitert
};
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
const geraetKarte = u => u.neu && u.lage !== 'laeuft' ? `<section class="karte mein-teil" data-teil="update"><div class="mein-kopf"><h2>Neue Version ${esc(u.neu.version)}</h2></div>${geraetLage(u, true)}</section>` : '';

// ---- Popup bei jedem Start (Vorgabe 30.12.2026), solange eine neue Version bereitsteht; zusätzlich zur Karte in „Mein Bereich“
const betrifft = () => (S.geraet ? !S.geraet.app || !!huelle() : F.darfVerw('sicherung'));
const ANMELDESEITE = () => !S.token || document.body.classList.contains('anmeldeseite');
/** Was das Popup sagt und welche Aktion es anbietet: [Satz, Aktion, Beschriftung] */
function popupInhalt(u) {
  if (!S.geraet) return ['ist verfügbar.', u.einspielen && !u.wartet ? 'upJetzt' : '', 'Jetzt aktualisieren'];
  if (u.laeuft) return [laufSatz(u), '', ''];
  const h = u.art === 'apk' && u.lage === 'bereit' ? huelleStand() : null;
  if (h) return [appBereit(u)[0], h.erlaubt ? 'guInstallieren' : 'guErlauben', h.erlaubt ? 'Jetzt installieren' : 'Installieren erlauben …'];
  return u.lage === 'bereit' ? ['ist geladen und wird eingespielt, sobald du das Servicebuch schließt.', 'guNeustart', 'Jetzt neu starten'] : ['ist verfügbar.', u.art && u.lage !== 'paket' ? 'guLaden' : '', ladenText(u)];
}
const popupKoerper = u => `<p><b>Version ${esc(u.neu.version)}</b> ${popupInhalt(u)[0]}</p>${u.laeuft ? laufHtml(u) : ''}${S.geraet ? grund(u) + restHtml(u) : plan(u)}${neuHtml(u.neu)}`;
/** Knöpfe: „Laden“ lässt das Popup offen (Fortschritt), alles andere schließt es und fragt bei Bedarf nach */
function popupFuss(u) {
  const [, tun, text] = popupInhalt(u), laden = !tun && !u.laeuft && !u.wartet && u.art !== 'apk';
  return `<button type="button" class="b" data-zu>${u.laeuft ? 'Weiterarbeiten' : tun || laden ? 'Später' : 'Schließen'}</button>${tun === 'guLaden' ? `<button type="button" class="b primaer" data-a="guLaden">${esc(text)}</button>`
    : tun ? `<button class="b primaer" value="ok">${esc(text)}</button>` : laden ? `<a class="b primaer" href="${esc(u.seite)}" target="_blank" rel="noopener noreferrer">Neue Version laden</a>` : ''}`;
}
function popupZeichnen(u) {
  const z = $('#update-popup'); if (!z) return;
  const d = z.closest('dialog'), fuss = d.querySelector('footer'), drin = fuss.contains(document.activeElement);
  if (!u.neu) return d._fertig(null);
  setze(z, popupKoerper(u)); setze(fuss, popupFuss(u));
  if (drin && !fuss.contains(document.activeElement)) (fuss.querySelector('.primaer') || fuss.querySelector('button')).focus({ preventScroll: true });
}
let popupOffen = false;
export async function updatePopup() {
  if (popupOffen || !betrifft()) return;
  popupOffen = true;
  try {
    let u; try { u = stand = await api(S.geraet ? 'geraet/update' : 'update'); } catch { return; }      // ohne Verbindung zum Server: nächster Start
    while (document.querySelector('dialog[open]')) await new Promise(r => setTimeout(r, 400));      // z. B. „Schneller entsperren“ nach der Anmeldung
    if (!u.neu || u.lage === 'laeuft' || ANMELDESEITE()) return;
    const w = await dialog('Neue Version', `<div id="update-popup">${popupKoerper(u)}</div>`, { knoepfe: popupFuss(u) }, d => { $('#update-popup', d)._html = popupKoerper(u); d.querySelector('footer')._html = popupFuss(u); if (S.geraet) geraetZeigen(stand); });
    if (w === 'ok') await A[popupInhalt(stand)[1]]?.({});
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
const karte = () => S.geraet ? (stand ? geraetKarte(stand) : '') : stand?.neu ? `<section class="karte mein-teil" data-teil="update"><div class="mein-kopf"><h2>Version ${esc(stand.neu.version)} ist verfügbar</h2></div>${plan(stand)}<p>${ladenKnopf(stand)} ${neuKnopf(stand.neu)}${EINSTELLUNGEN('server')}</p></section>` : '';
export async function updateHolen() {
  if (!$('#mein-update') || Date.now() - geholt < STUNDE) return;
  geholt = Date.now();
  try { stand = await api(S.geraet ? 'geraet/update' : 'update'); } catch { return; }
  if (S.geraet) return geraetZeigen(stand);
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
