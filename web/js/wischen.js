// BMA Servicebuch – seitliches Wischen wechselt den Reiter bzw. Schritt (seit 1.5.3): nach links = nächster, nach rechts = vorheriger Eintrag
// der ersten Leiste auf der Seite (Anlage, Vorgänge, Einstellungen, Prüfung, Inbetriebnahme, Dokumente). Kein Umlauf am Ende.
// Nicht im Eingabefeld mit Schreibmarke, im Unterschriftfeld, auf Matrizen, in Dialogen und in allem, was selbst in Wischrichtung scrollen kann.
// Seit 1.5.4 großzügiger: bis 1 Sekunde, auch schräg (waagerecht mindestens das 1,2-Fache der senkrechten Bewegung), Start auch auf
// Auswahllisten, Knöpfen, Haken und Eingabefeldern ohne Schreibmarke – vorher griff die Geste auf Seiten mit vielen Feldern oft nicht.
// Seit 30.12.2026: Wischen vom linken Rand öffnet das Seitenmenü (Schublade im Auftrag und in den Einstellungen), Wischen nach links schließt es.
// Dort ist der Rand vor dem Reiterwechsel dran; Seiten ohne Schublade und breite Bildschirme verhalten sich wie bisher.
import * as LE from './leiste.js';
import { offen, schublade, schubladeDa } from './ablaufleiste.js';

const AUS = 'textarea, canvas, input[type=range], .sigflaeche, table.matrix, .melder-matrix, .mzeile, .breit, dialog[open], .kopf, .fussmenue, [contenteditable], .reiterleiste, .unterreiter, .seitenmenue, .auftragsnav, .an-handy';
const AKTIV = '.aktiv, [aria-current="page"], [aria-selected="true"]';
const WEG = 60, ZEIT = 1000, SCHRAEG = 1.2;
const RAND = 40, ZUG = 40;      // Randstreifen etwas breiter als der von Androids „Zurück“-Geste: knapp daneben angesetzt klappt es auf ganzer Höhe
const KEINRAND = 'canvas, input[type=range], .sigflaeche, .planflaeche, .zoomflaeche, dialog[open], #menue-feld';

/** Leiste, deren Reiter das Wischen ab start wechselt – oder null, wenn dort nicht gewischt werden soll (richtung: +1 = nach links gewischt) */
export function ziel(start, richtung = 0) {
  const h = document.getElementById('haupt');
  if (!h || !start || !h.contains(start) || start.closest(AUS)) return null;
  if (start === document.activeElement && start.matches('input:not([type=checkbox]):not([type=radio]):not([type=button])')) return null;      // Schreibmarke: Text markieren, nicht blättern
  for (let e = start; e && e !== h; e = e.parentElement) {
    const o = getComputedStyle(e).overflowX;
    if ((o !== 'auto' && o !== 'scroll') || e.scrollWidth <= e.clientWidth + 1) continue;
    const links = e.scrollLeft > 1, rechts = e.scrollLeft < e.scrollWidth - e.clientWidth - 1;
    if (!richtung || (richtung > 0 ? rechts : links)) return null;      // kann in Wischrichtung selbst noch scrollen
  }
  return h.querySelector('.auftragsnav, .reiterleiste, .unterreiter, .seitenmenue:not(.wikinav)');      // im Auftrag blättert die Geste die Abschnitte der Navigationsleiste der Reihe nach
}

/** Nachbar des aktiven Eintrags (richtung +1 / -1) oder null */
export function nachbar(leiste, richtung) {
  const E = LE.eintraege(leiste);                                         // Zeile und „Mehr“ in ursprünglicher Reihenfolge
  const i = E.findIndex(e => e.matches(AKTIV));
  return i < 0 ? null : E[i + richtung] || null;
}

/** Rückwärts in einen Abschnitt mit mehreren Schritten: zu seinem letzten Schritt statt zum ersten */
function zumLetzten(e) {
  const a = document.createElement('a'), g = e.closest('.an-gruppe'); a.href = e.getAttribute('href').replace(/[^/]+$/, e.dataset.letzter);
  a.dataset.name = g?.classList.contains('hier') ? e.dataset.letzterName : g?.querySelector('.al-name')?.textContent || e.dataset.letzterName; return a;
}

/** Nächster Eintrag auf der Seite (Wischen und Tasten „‹ ›“): zuerst durch die Schritte im Abschnitt (Prüfschritte der Wartung und Prüfpunkte der Inbetriebnahme über die Wahl oben, Abschnitte eines Reiters der Einstellungen),
 *  erst an deren Ende weiter in der Leiste der Seite. → { eintrag, leiste } oder null */
export function nachbarSeite(leiste, richtung) {
  const pfeil = leiste?.classList.contains('auftragsnav') && document.querySelector(`#ph-inhalt .pp-pfeil[data-richtung="${richtung}"]`);
  if (pfeil) return { eintrag: pfeil, leiste: pfeil.parentElement };
  const innen = leiste?.classList.contains('einstellnav') ? document.querySelector('#ein-abschnitte') : null;      // Einstellungen: erst die Abschnitte des Reiters
  for (const l of [innen, leiste]) { const eintrag = l && nachbar(l, richtung); if (eintrag) return { eintrag: richtung < 0 && eintrag.dataset.letzter ? zumLetzten(eintrag) : eintrag, leiste: l }; }
  return null;
}

/** Kann ein Zug ab x auf el das Seitenmenü öffnen? */
const vomRand = (x, el) => x <= RAND && !offen() && !el.closest?.(KEINRAND) && !document.querySelector('dialog[open]') && !!schubladeDa();
/** Seitenmenü öffnen oder schließen, sobald der Zug weit genug ist → true, wenn die Geste damit verbraucht ist */
function menueZug(s, t) {
  const dx = t.clientX - s.x, dy = t.clientY - s.y;
  if (Math.abs(dx) < ZUG || Math.abs(dx) < SCHRAEG * Math.abs(dy)) return false;
  if (s.rand && dx > 0) { schublade(true); return true; }
  if (s.offen && dx < 0 && offen()) { schublade(false); return true; }
  return false;
}
let randStand = null;
/** App-Hülle: den linken Rand für diese Geste freihalten, solange ein geschlossenes Seitenmenü da ist (sonst nimmt Android ihn für „Zurück“); Aufruf aus tasten.js */
export function randMelden() {
  if (!window.SBAndroid?.randWischen) return;
  const an = !offen() && !document.querySelector('dialog[open]') && document.getElementById('menue-feld')?.hidden !== false && !!schubladeDa();
  if (an !== randStand) { randStand = an; window.SBAndroid.randWischen(an); }
}

let start = null;
document.addEventListener('touchstart', e => {
  const t = e.touches[0];
  start = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, zeit: Date.now(), ab: e.timeStamp, el: e.target, scroll: scrollY, rand: vomRand(t.clientX, e.target), offen: offen() } : null;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (e.touches.length !== 1) start = null;      // Zoomen mit zwei Fingern ist kein Wischen
  else if (start && e.timeStamp >= start.ab && (start.rand || start.offen) && menueZug(start, e.touches[0])) start = null;
}, { passive: true });      // ältere Zeitstempel: Chromium reicht beim Rollen die letzte Bewegung der vorigen Berührung nach
document.addEventListener('touchcancel', () => { start = null; }, { passive: true });
document.addEventListener('touchend', e => {
  const s = start; start = null;
  if (!s || e.changedTouches.length !== 1) return;
  const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
  if ((s.rand || s.offen) && menueZug(s, t) || s.offen) return;      // bei offenem Seitenmenü blättert nichts dahinter
  if (Math.abs(dx) < WEG || Math.abs(dx) < SCHRAEG * Math.abs(dy) || Date.now() - s.zeit > ZEIT) return;
  if (Math.abs(scrollY - s.scroll) > 40) return;      // die Seite ist dabei deutlich gescrollt: das war Blättern nach unten/oben
  const r = dx < 0 ? 1 : -1, l = ziel(s.el, r), n = l && nachbarSeite(l, r);
  if (n) n.eintrag.click();
}, { passive: true });
