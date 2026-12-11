// BMA Servicebuch – Reiterleisten einpassen (Wunsch 11.12.2026): waagerechte Leisten (Seitenmenü auf schmalen Bildschirmen,
// Unterreiter, Reiterleisten) bleiben einzeilig; was nicht passt, wandert in „Mehr ▾“ wie bei den Vorgängen im Auftrag.
const AUSWAHL = '.seitenmenue, .unterreiter, .reiterleiste';
/** Leiste in den Ausgangszustand (alle Einträge in der Zeile) */
function zuruecksetzen(el) {
  const d = el.querySelector(':scope > details.mehr.auto'); if (!d) return;
  for (const x of [...d.querySelector('.mehr-liste').children]) el.insertBefore(x, d);
  d.remove(); el.classList.remove('eingepasst');
}
const waagerecht = el => { const s = getComputedStyle(el); return s.display.includes('flex') && s.flexDirection.startsWith('row') && el.offsetParent !== null; };
const zuBreit = el => el.scrollWidth > el.clientWidth + 1;
/** Eine Leiste einpassen; der aktive Eintrag bleibt sichtbar */
export function einpassen(el) {
  if (!el || el.id === 'ph-abschnitte' || el.closest('.mehr-liste') || el.dataset.einpassen === 'nein') return;
  zuruecksetzen(el);
  if (!waagerecht(el)) return;
  el.classList.add('eingepasst');                                     // einzeilig messen (auch Leisten, die sonst umbrechen)
  if (!zuBreit(el)) { el.classList.remove('eingepasst'); return; }
  const d = document.createElement('details'); d.className = 'mehr auto';
  d.innerHTML = '<summary>Mehr ▾</summary><div class="mehr-liste"></div>';
  el.appendChild(d);
  const liste = d.querySelector('.mehr-liste');
  const eintraege = () => [...el.children].filter(x => x !== d && !x.classList.contains('menuegruppe'));
  while (zuBreit(el)) {
    const E = eintraege(); if (E.length <= 1) break;
    const x = [...E].reverse().find(y => !y.classList.contains('aktiv')) || E.at(-1);
    liste.prepend(x);
  }
  for (const g of el.querySelectorAll(':scope > .menuegruppe')) g.hidden = true;   // Gruppenüberschriften stören in der Zeile
  if (!liste.children.length) zuruecksetzen(el);
}
let lauf = 0, beob = null;
export function allesEinpassen(wurzel = document) { for (const el of wurzel.querySelectorAll(AUSWAHL)) einpassen(el); }
/** Beobachtet den Inhalt und passt nach jedem Zeichnen und bei Größenänderung ein */
export function starten(wurzel) {
  if (!wurzel || beob) return;
  const planen = () => { cancelAnimationFrame(lauf); lauf = requestAnimationFrame(() => { beob.disconnect(); try { allesEinpassen(wurzel); } finally { beob.observe(wurzel, { childList: true, subtree: true }); } }); };
  beob = new MutationObserver(planen); beob.observe(wurzel, { childList: true, subtree: true });
  addEventListener('resize', planen); planen();
}
// „Mehr“ schließt bei Klick daneben oder auf einen Eintrag und mit Esc (Fokus zurück auf „Mehr“)
document.addEventListener('click', e => { for (const m of document.querySelectorAll('details.mehr[open]')) if (!m.contains(e.target) || e.target.closest('.mehr-liste a, .mehr-liste button')) m.open = false; });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; for (const m of document.querySelectorAll('details.mehr[open]')) { m.open = false; m.querySelector('summary')?.focus(); } });
document.addEventListener('focusout', e => { const m = e.target.closest?.('details.mehr[open]'); if (m && e.relatedTarget && !m.contains(e.relatedTarget)) m.open = false; });
