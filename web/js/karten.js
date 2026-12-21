// BMA Servicebuch – Listen als Karten (seit 1.5.3). Jede Zelle einer Tabelle „liste“ trägt die Überschrift ihrer Spalte als data-l;
// mit der Klasse „karten“ zeigt app.css jede Zeile als Karte mit festem Raster (Beschriftung über dem Wert, leere Angabe „–“ an ihrem Platz).
// Karten gibt es am Handy (bis 700 px, quer gehalten: breite.js) immer, sonst nur, wenn die Tabelle nicht in ihren Platz passt (z. B. Tablet mit Seitenmenü).
// Zellen unter einer leeren Überschrift (Knöpfe) erhalten die Klasse „aktion“, Zellen über mehrere Spalten „voll“, Zellen ohne Inhalt „ohne“.
// Ausnahmen (Matrizen, Wiki, Import-Vorschauen) tragen die Klasse „breit“ und bleiben Tabellen, die in ihrem Rahmen scrollen.
// Kleine Tabellen mit der Klasse „kompakt“ werden auch am Handy nur zu Karten, wenn sie nicht passen.

import { HANDY as GRENZE } from './breite.js';
const HANDY = matchMedia(GRENZE);
const tabellen = w => w.matches?.('table.liste') ? [w] : w.querySelectorAll ? [...w.querySelectorAll('table.liste')] : [];

/** Karte oder Tabelle: am Handy immer Karten; sonst nur, wenn die Tabelle breiter wäre als ihr Platz (gemessen ohne Kartenansicht) */
export function einordnen(t) {
  let k = false;
  if (!t.classList.contains('breit')) {
    k = HANDY.matches && !t.classList.contains('kompakt');      // „kompakt“ (z. B. Statistik): auch am Handy Tabelle, solange sie passt
    if (!k && t.offsetParent && t.parentElement) {
      const y = scrollY, war = t.classList.contains('karten');
      t.classList.remove('karten'); t.parentElement.classList.remove('kartenrahmen');
      const ps = getComputedStyle(t.parentElement), platz = t.parentElement.clientWidth - (parseFloat(ps.paddingLeft) || 0) - (parseFloat(ps.paddingRight) || 0);   // Innenabstand zählt nicht als Platz
      k = t.offsetWidth > platz + 1;
      if (war && k) { t.classList.add('karten'); if (scrollY !== y) scrollTo(0, y); }      // Messen darf die Ansicht nicht verschieben
    }
  }
  t.classList.toggle('karten', k);
  if (t.parentElement?.classList.contains('tabelle-rahmen')) t.parentElement.classList.toggle('kartenrahmen', k);
}

/** Tabellen unter wurzel (oder wurzel selbst) beschriften und einordnen */
export function beschriften(wurzel = document) {
  for (const t of tabellen(wurzel)) {
    einordnen(t);
    const kopf = t.tHead?.rows[0]; if (!kopf) continue;
    const namen = [];
    for (const th of kopf.cells) for (let i = 0; i < (th.colSpan || 1); i++) namen.push(th.textContent.trim());
    for (const tb of t.tBodies) for (const tr of tb.rows) {
      let s = 0;
      for (const td of tr.cells) {
        const n = td.dataset.lf || namen[s] || '';       // data-lf: eigene Beschriftung (z. B. „1. Hj“ über zwei Quartalsspalten)
        if (td.dataset.l !== n) td.dataset.l = n;
        td.classList.toggle('aktion', !n && td.colSpan <= 1);
        td.classList.toggle('voll', td.colSpan > 1 && !td.dataset.lf);
        td.classList.toggle('ohne', !td.textContent.trim() && !td.querySelector('img,input,select,textarea,button,svg,canvas,a'));
        s += td.colSpan || 1;
      }
    }
  }
}

// Neu gezeichnete Seiten, Teil-Neuzeichnungen und Dialoge: hinzugefügte Tabellen und Zeilen beschriften
const offen = new Set();
let geplant = false;
function abarbeiten() {
  geplant = false;
  for (const n of offen) { const t = n.closest?.('table.liste'); beschriften(t || n); }
  offen.clear();
}
new MutationObserver(liste => {
  for (const m of liste) for (const n of m.addedNodes) if (n.nodeType === 1) offen.add(n);
  if (offen.size && !geplant) { geplant = true; queueMicrotask(abarbeiten); }
}).observe(document.documentElement, { childList: true, subtree: true });
beschriften(document);
// Breite geändert (Drehen, Fenster) oder aufgeklappter Abschnitt: neu einordnen
let takt = 0;
const alleNeu = () => { clearTimeout(takt); takt = setTimeout(() => tabellen(document).forEach(einordnen), 120); };
addEventListener('resize', alleNeu);
HANDY.addEventListener?.('change', alleNeu);
document.addEventListener('toggle', e => tabellen(e.target).forEach(einordnen), true);
