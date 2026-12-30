// BMA Servicebuch – Aufbau „Wie die App“ am Handy (22.12.2026, Entwurf 2026-12-22-nebeneinander-app-darstellung-design.md, Teil 4):
// Auf den Hauptseiten steht das Hauptmenü unten im Daumenbereich; in Anlage, Auftrag, Kunde und Objekt stehen oben Zurück-Pfeil und Name, unten „weiter / zurück“ (tasten.js).
// ☰ und die Leiste „Abschnitte ›“ bleiben, wo sie sind (Vorgabe). Im Aufbau „Klassisch“ und über der Handygrenze tut dieses Modul nichts.
import { istHandy } from './breite.js';

/** Hauptseiten (Ziele des Hauptmenüs); alles andere ist eine Seite darunter */
export const HAUPT = ['', 'mein', 'kalender', 'termine', 'notdienst', 'vorgaenge', 'wiki', 'listen', 'statistik', 'einstellungen'];
/** Direkte Ziele unten; „Mehr“ öffnet das gewohnte Menüfeld mit allen Einträgen */
export const FUSS = ['#/mein', '#/termine', '#/', '#/vorgaenge'];
/** Zwei Ansichten auf einem Platz unten: ist eine davon offen, wechselt nochmal antippen zur anderen (30.12.2026) */
const WECHSEL = { '#/termine': '#/kalender' };
/** Eintrag unten auf der offenen Seite: zeigt = Ansicht, deren Name und Symbol dasteht; ziel = wohin Antippen führt; an = markiert */
export function fusspunkt(h, seite) {
  const offen = '#/' + (seite || ''), w = WECHSEL[h];
  return w && offen === w ? { zeigt: w, ziel: h, an: true } : { zeigt: h, ziel: w && offen === h ? w : h, an: offen === h };
}
/** Was steht wo? menue: Hauptmenü unten, kopf: Zurück-Pfeil und Name oben. Bei offener Tastatur bleibt unten frei. */
export function lage({ aufbau = '', handy = false, seite = '', tastatur = false } = {}) {
  const an = aufbau === 'app' && handy, haupt = HAUPT.includes(seite || '');
  return { an, haupt: an && haupt, menue: an && haupt && !tastatur, kopf: an && !haupt };
}
/** Aufträge in der Kartenform der Listenspalte statt als Tabelle? */
export const kompakt = () => document.documentElement.dataset.aufbau === 'app' && istHandy();
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Name der Seite in der Überschrift. html ist fertig maskiert; titel/unter/zu/zuText (Klartext) braucht die Leiste oben. Marken stehen außerhalb und bleiben sichtbar. */
export const seitenName = (html, { titel = '', unter = '', zu = '#/', zuText = 'Übersicht' } = {}) =>
  `<span class="h1-text" data-titel="${e(titel)}" data-unter="${e(unter)}" data-zu="${e(zu)}" data-zutext="${e(zuText)}">${html}</span>`;
const inhalt = ([, t, s]) => `${s}<span>${e(t)}</span>`;
let PUNKTE = [];      // Menüeinträge für den Wechsel von Name und Symbol
/** Hauptmenü unten: M = [Adresse, Name, Symbol-HTML] */
export const fussmenue = M => (PUNKTE = M, `<nav id="fussmenue" class="fussmenue" aria-label="Hauptmenü unten">${FUSS.map(h => M.find(x => x[0] === h)).filter(Boolean).map(x => `<a href="${e(x[0])}" data-nav="${e(x[0])}" data-zeigt="${e(x[0])}">${inhalt(x)}</a>`).join('')}`
  + '<button type="button" id="fuss-mehr" data-a="menueUmschalten" aria-controls="menue-feld" aria-label="Mehr: ganzes Menü"><svg class="mi" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>Mehr</span></button></nav>');

const setze = (el, k, w) => { if (el.getAttribute(k) !== w) el.setAttribute(k, w); };
const text = (el, w) => { if (el.textContent !== w) el.textContent = w; };
const klasse = (k, an) => { if (document.body.classList.contains(k) !== an) document.body.classList.toggle(k, an); };
/** Zurück-Ziel: Name der Seite, Herkunft eines Plans oder Dokuments, sonst der letzte Verweis im Pfad */
function zurueck(n, adresse) {
  const h = /[?&]zurueck=([^&]*)/.exec(adresse); if (h) try { const z = decodeURIComponent(h[1]); if (z.startsWith('#/')) return [z, 'zurück']; } catch (x) { /* unlesbare Herkunft */ }
  if (/^#\/(plan|dokument)\//.test(adresse)) { const t = n?.dataset.zu, basis = n && document.querySelector('.auftragsnav a[href^="#/auftrag/"], .seitenmenue a[href^="#/anlage/"]')?.getAttribute('href').replace(/^(#\/auftrag\/-\/[^/]+|#\/[^/]+\/[^/]+).*$/, '$1'); if (basis) return [basis, n.dataset.titel || 'zurück']; if (t) return [t, n.dataset.zutext]; }
  if (n) return [n.dataset.zu || '#/', n.dataset.zutext || 'Übersicht'];
  const p = [...document.querySelectorAll('#haupt .pfad a')].at(-1);
  return p ? [p.getAttribute('href'), p.textContent.trim()] : ['#/', 'Übersicht'];
}
/** Leisten an die geöffnete Seite anpassen (nur echte Änderungen, weil tasten.js Änderungen beobachtet) */
export function leisteNeu(tastatur = false) {
  const f = document.getElementById('fussmenue'); if (!f) { klasse('app-haupt', false); klasse('app-detail', false); return; }
  const seite = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0], l = lage({ aufbau: document.documentElement.dataset.aufbau || '', handy: istHandy(), seite, tastatur });
  if (f.hidden !== !l.menue) f.hidden = !l.menue;
  klasse('app-haupt', l.haupt); klasse('app-detail', l.kopf);
  if (l.haupt) {
    let da = false; const eintrag = h => PUNKTE.find(x => x[0] === h);
    for (const a of f.querySelectorAll('a')) {
      const { zeigt, ziel, an } = fusspunkt(a.dataset.nav, seite), z = eintrag(zeigt), n = eintrag(ziel); da = da || an;
      setze(a, 'href', ziel);
      if (z && a.dataset.zeigt !== zeigt) { a.dataset.zeigt = zeigt; a.innerHTML = inhalt(z); }
      if (an && z && n && ziel !== zeigt) setze(a, 'aria-label', `${z[1]}, nochmal antippen: ${n[1]}`); else a.removeAttribute('aria-label');
      if (an) setze(a, 'aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    const m = f.querySelector('#fuss-mehr'); if (m.classList.contains('aktiv') === da) m.classList.toggle('aktiv', !da);
  }
  if (l.kopf) {
    const z = document.getElementById('kopf-zurueck'), t = document.getElementById('kopf-titel'), n = document.querySelector('#haupt h1 .h1-text'), [zu, wort] = zurueck(n, location.hash);
    setze(z, 'href', zu); setze(z, 'aria-label', wort === 'zurück' ? 'Zurück' : `Zurück zu ${wort}`);
    text(t.firstElementChild, n ? n.dataset.titel : 'BMA Servicebuch'); text(t.lastElementChild, n ? n.dataset.unter : '');
  }
}
