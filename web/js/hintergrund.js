// BMA Servicebuch – Abgleich der Android-App im Hintergrund (30.12.2026). Entwurf: docs/superpowers/specs/2026-12-30-hintergrundabgleich-design.md
// Läuft nur, solange die App geöffnet und jemand angemeldet ist; der Gerätedienst (lib/kopplung.py) führt ihn aus, die App (Hintergrund.kt) stößt ihn an.
import { A, UI, esc, de, toast } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, api } from './speicher.js';
import * as F from './fach.js';

const GRUND = { netz: 'Server nicht erreichbar', zu: 'niemand angemeldet', zeit: 'von Android abgebrochen, der Rest folgt beim nächsten Mal', fehler: 'Fehler, siehe Hinweis oben' };
/** Hat der Benutzer dieser App in Android die Arbeit im Hintergrund verboten? */
const gesperrt = () => { try { return !!JSON.parse(window.SBAndroid.hintergrundStand()).gesperrt; } catch { return false; } };

/** Abschnitt unter Einstellungen › Geräte & Abgleich › Abgleich; gd = Stand des Geräts */
export function hintergrundHtml(gd) {
  const h = gd?.hintergrund;
  if (!gd?.gekoppelt || !h?.moeglich) return '';
  const min = F.abmeldenWirksam().min;
  return `<section id="gt-hintergrund"><h3 id="gt-hg-titel">Abgleich im Hintergrund</h3><p class="mut">Etwa alle 15 Minuten, solange die App im Hintergrund geöffnet oder das Handy gesperrt ist. Nicht, wenn die App geschlossen oder niemand angemeldet ist.</p>${anleitungLink('bedienung-abgleich')}
    <p><button type="button" class="b schalter" role="switch" aria-checked="${h.an}" aria-labelledby="gt-hg-titel" data-a="hgSchalten">${h.an ? 'Eingeschaltet' : 'Ausgeschaltet'}</button></p>
    ${h.an ? `<dl class="daten"><dt>Zuletzt im Hintergrund</dt><dd>${h.gut ? esc(de(h.gut)) : 'noch nicht'}${h.grund ? `<br><small>Letzter Versuch ${esc(de(h.zeit))}: ${esc(GRUND[h.grund] || GRUND.fehler)}</small>` : ''}</dd>${min ? `<dt>Endet</dt><dd>${esc(F.abmeldenText(min))} nach der letzten Eingabe (automatisches Abmelden)</dd>` : ''}</dl>
    ${gesperrt() ? '<p class="hinweis">Android erlaubt dieser App keine Arbeit im Hintergrund. Unter „Akku“ lässt es sich ändern.</p><p><button type="button" class="b" data-a="hgAndroid">Einstellungen des Handys</button></p>' : ''}` : ''}</section>`;
}
A.hgSchalten = async el => {
  const an = el.getAttribute('aria-checked') !== 'true';
  el.disabled = true;
  try {
    const gd = await api('geraet/hintergrund', { methode: 'POST', daten: { an } }), z = document.querySelector('#gt-hintergrund');
    if (z) { z.outerHTML = hintergrundHtml(gd); document.querySelector('[data-a="hgSchalten"]').focus(); }
    toast(`Abgleich im Hintergrund ${an ? 'eingeschaltet' : 'ausgeschaltet'}.`);
  } catch (e) { el.disabled = false; toast(e.message, 'fehler'); }
};
A.hgAndroid = () => window.SBAndroid?.hintergrundEinstellungen?.();

/** Das automatische Abmelden gilt auch, wenn Android die Oberfläche anhält: Beim Verlassen der App die restliche Zeit an den Gerätedienst melden. */
export function hintergrundStarten(letzteEingabe) {
  const melden = () => {
    if (!S.geraet?.hintergrund?.moeglich || !S.token) return;
    const min = document.hidden && S.benutzer ? F.abmeldenWirksam().min : 0;
    api('geraet/abmelden_in', { methode: 'POST', daten: { sek: min ? Math.max(1, Math.round((letzteEingabe() + min * 60000 - Date.now()) / 1000)) : 0 } }).catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    melden();
    if (!document.hidden && document.querySelector('#gt-hintergrund')) UI.neuZeichnen();       // Zeit bzw. Erlaubnis kann sich geändert haben
  });
  melden();
}
