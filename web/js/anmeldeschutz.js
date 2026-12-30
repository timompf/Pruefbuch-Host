// BMA Servicebuch – Anmeldeschutz in der Oberfläche (30.12.2026): Restzeit auf der Anmeldeseite, Hinweis auf fremde Fehlversuche,
// Zeile für Administratoren in „Mein Bereich“. Regeln: lib/anmeldeschutz.py, Entwurf docs/superpowers/specs/2026-12-30-anmeldesicherheit-design.md
import { A, $, esc, de, dialog, frage, toast, mehrzahl } from './kern.js';
import { S, api, browserKennung, browserMerken } from './speicher.js';
import * as F from './fach.js';
import { protokollZeigen } from './serverprotokoll.js';
import { anleitungLink } from './wiki.js';

const zwei = n => String(n).padStart(2, '0');
export const restText = s => s >= 3600 ? `${Math.floor(s / 3600)}:${zwei(Math.floor(s / 60) % 60)}:${zwei(s % 60)} Std.` : `${Math.floor(s / 60)}:${zwei(s % 60)} Min.`;
let uhr = 0;
/** Restzeit unter dem Anmeldeformular; der Text der Meldung wird einmal vorgelesen, die laufende Zeit nicht */
export function restzeit(ziel, sekunden) {
  clearInterval(uhr); ziel.textContent = '';
  if (!(sekunden > 0)) return;
  const ende = Date.now() + sekunden * 1000;
  const zeig = () => {
    const s = Math.ceil((ende - Date.now()) / 1000);
    if (!ziel.isConnected) return clearInterval(uhr);
    if (s <= 0) { clearInterval(uhr); ziel.textContent = 'Du kannst es jetzt erneut versuchen.'; const f = $('#anm .fehler'); if (f) f.textContent = ''; return; }
    ziel.textContent = `Noch ${restText(s)}`;
  };
  zeig(); uhr = setInterval(zeig, 1000);
}

/** Nach der Anmeldung einmalig: fremde Fehlversuche seit der letzten Anmeldung */
export async function fehlversucheZeigen(h) {
  if (!h?.anzahl) return;
  const w = await dialog('Fehlversuche mit deinem Anmeldenamen', `<p><b>${mehrzahl(h.anzahl, 'Fehlversuch', 'Fehlversuche')}</b> seit deiner letzten Anmeldung.</p>
    <dl class="daten"><dt>Zuletzt</dt><dd>${esc(de(h.zeit))}</dd><dt>Adresse</dt><dd>${esc(h.adresse)}</dd></dl><p>Warst du das nicht, ändere dein Passwort.</p>`,
    { knoepfe: '<button class="b" value="ok">Das war ich</button><button class="b primaer" value="pw">Passwort ändern</button>' });
  if (w === 'pw') location.hash = '#/einstellungen/konto';
}

/** Schon angemeldete Browser ohne Kennung (Anmeldung vor dem Update) einmal bekannt machen */
export async function browserBekannt() {
  if (S.geraet || !S.token || browserKennung()) return;
  try { browserMerken((await api('browser', { methode: 'POST', daten: {} })).browser); } catch (e) { /* ohne Verbindung: beim nächsten Start */ }
}

// ---------------------------------------------------------------- „Mein Bereich“ (Administrator)
let L = [];
const zeile = x => `<li data-login="${esc(x.login)}"><b>${esc(x.name)}</b> ${x.bis ? '<span class="marke rot nowrap">unbekannte Browser gesperrt</span>' : ''}
  <br><small class="mut">${mehrzahl(x.anzahl, 'Fehlversuch', 'Fehlversuche')} in 24 Stunden, zuletzt ${esc(de(x.zuletzt))}${x.bis ? `, gesperrt bis ${esc(de(x.bis))}` : ''}</small>
  <p class="knopfreihe links">${x.bis ? `<button type="button" class="b" data-a="asFrei" data-login="${esc(x.login)}">Freigeben</button>` : ''}<button type="button" class="b" data-a="asProtokoll" data-login="${esc(x.login)}">Im Serverprotokoll ansehen</button></p></li>`;
const karte = () => L.length ? `<section class="karte mein-teil" data-teil="anmeldeschutz"><div class="mein-kopf"><h2>Viele Fehlversuche bei der Anmeldung</h2></div>${anleitungLink('bedienung-anmeldung')}<ul class="mein-liste">${L.map(zeile).join('')}</ul></section>` : '';
export const schutzKarte = () => !S.geraet && F.darf(3) ? `<div id="mein-anmeldeschutz">${karte()}</div>` : '';
export async function schutzHolen() {
  if (!$('#mein-anmeldeschutz')) return;
  try { L = (await api('anmeldeschutz')).liste; } catch { return; }
  const z = $('#mein-anmeldeschutz'), neu = karte(); if (z && z.innerHTML !== neu) z.innerHTML = neu;
}
A.asFrei = async el => {
  const x = L.find(y => y.login === el.dataset.login); if (!x) return;
  if (!await frage('Anmeldung freigeben', [['anders', x.name, 'Anmelden geht wieder an jedem Browser', 'die Zählung beginnt von vorn']], 'Freigeben')) return;
  try { await api('anmeldeschutz/freigeben', { methode: 'POST', daten: { login: x.login } }); toast('Freigegeben.'); await schutzHolen(); } catch (e) { toast(e.message, 'fehler'); }
};
A.asProtokoll = el => protokollZeigen({ bereich: 'anmeldung', suche: el.dataset.login });
