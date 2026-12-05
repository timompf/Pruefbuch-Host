// BMA Servicebuch – seitliches Wischen wechselt den Reiter bzw. Schritt (seit 1.5.3): nach links = nächster, nach rechts = vorheriger Eintrag
// der ersten Leiste auf der Seite (Anlage, Vorgänge, Einstellungen, Prüfung, Inbetriebnahme, Dokumente). Kein Umlauf am Ende.
// Nicht in Eingabefeldern, Unterschriftfeld, Matrizen, Dialogen und allem, was selbst seitlich scrollt.

const AUS = 'input, textarea, select, canvas, .sigflaeche, table.matrix, .mzeile, .breit, dialog[open], .kopf, [contenteditable]';
const AKTIV = '.aktiv, [aria-current="page"], [aria-selected="true"]';

/** Leiste, deren Reiter das Wischen ab start wechselt – oder null, wenn dort nicht gewischt werden soll */
export function ziel(start) {
  const h = document.getElementById('haupt');
  if (!h || !start || !h.contains(start) || start.closest(AUS)) return null;
  for (let e = start; e && e !== h; e = e.parentElement) {
    const o = getComputedStyle(e).overflowX;
    if ((o === 'auto' || o === 'scroll') && e.scrollWidth > e.clientWidth + 1) return null;
  }
  return h.querySelector('.reiterleiste, .unterreiter, .seitenmenue:not(.wikinav)');
}

/** Nachbar des aktiven Eintrags (richtung +1 / -1) oder null */
export function nachbar(leiste, richtung) {
  const E = [...leiste.children].filter(e => e.matches('a, button'));
  const i = E.findIndex(e => e.matches(AKTIV));
  return i < 0 ? null : E[i + richtung] || null;
}

let start = null;
document.addEventListener('touchstart', e => {
  const t = e.touches[0];
  start = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, zeit: Date.now(), el: e.target } : null;
}, { passive: true });
document.addEventListener('touchcancel', () => { start = null; }, { passive: true });
document.addEventListener('touchend', e => {
  const s = start; start = null;
  if (!s || e.changedTouches.length !== 1) return;
  const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
  if (Math.abs(dx) < 60 || Math.abs(dx) <= 2 * Math.abs(dy) || Date.now() - s.zeit > 600) return;
  const l = ziel(s.el), n = l && nachbar(l, dx < 0 ? 1 : -1);
  if (n) n.click();
}, { passive: true });
