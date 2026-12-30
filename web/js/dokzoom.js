// BMA Servicebuch – Protokolle und Dokumentvorschauen zoomen und bewegen (30.12.2026). Jeder Rahmen iframe.protokoll bekommt die Zoomleiste von selbst;
// die Seiten, die ihn zeichnen, müssen nichts tun. Vergrößert wird wie mit einer Lupe: Zeilen brechen nicht neu um.
import { zoomFlaeche, leiste } from './zoomflaeche.js';

let MERK = null;   // Ausschnitt des zuletzt gezoomten bzw. gerollten Rahmens: bleibt beim Neuzeichnen derselben Seite (Abgleich im Hintergrund)
const schluessel = f => f.closest('dialog') ? '' : location.hash + '|' + (f.id || f.title);   // Fenster: jedes beginnt von vorn

function einrichten(f) {
  f.dataset.zoom = '1'; f.insertAdjacentHTML('beforebegin', leiste());
  const L = f.previousElementSibling; let gedreht = () => {}; L.classList.add('am-rahmen');
  f.addEventListener('load', () => {
    const D = f.contentDocument, B = D?.body, H = D?.scrollingElement; if (!B || !H || !B.childElementCount) return;
    D.documentElement.style.touchAction = 'pan-x pan-y'; let z = 1, breit = 0, voll = 0;
    const messen = () => { if (z === 1) { breit = H.clientWidth; voll = Math.max(breit, H.scrollWidth); } };   // Breite bei 100 %: eingeklappt 0, dann später
    messen();
    const setzen = x => Object.assign(B.style, x === 1 ? { zoom: '', width: '', boxSizing: '' } : { zoom: x, width: breit + 'px', boxSizing: 'border-box' });
    const ZF = zoomFlaeche({ fl: H, ziel: D, leiste: L, max: 6, maus: x => x > 1, min: () => { messen(); return voll ? Math.max(0.3, Math.min(1, breit / voll)) : 1; },
      rahmen: () => ({ left: 0, top: 0, width: H.clientWidth, height: H.clientHeight }),
      inhalt: () => ({ left: -H.scrollLeft, top: -H.scrollTop, width: H.scrollWidth, height: H.scrollHeight }),
      groesse: x => { messen(); z = x; setzen(x); },
      nach: () => merken() });
    const merken = () => { if (schluessel(f)) MERK = { k: schluessel(f), z, l: H.scrollLeft, t: H.scrollTop }; };
    if (MERK && MERK.k === schluessel(f)) { const m = MERK; if (m.z !== 1) ZF.setze(m.z); H.scrollLeft = m.l; H.scrollTop = m.t; }
    D.addEventListener('scroll', merken, { passive: true }); D.addEventListener('keydown', ZF.taste);
    gedreht = () => { if (!f.isConnected || !H.clientWidth || H.clientWidth === breit) return;   // ersetzt oder eingeklappt: Merker nicht überschreiben
      setzen(1); z = 1; messen(); ZF.neu(); };
  });
  new ResizeObserver(() => gedreht()).observe(f);   // gedreht, aufgeklappt oder Fenster geändert: Breite bei 100 % neu bestimmen
}
const pruefen = () => {
  for (const f of document.querySelectorAll('iframe.protokoll:not([data-zoom])')) einrichten(f);
  for (const l of document.querySelectorAll('.zoomleiste.am-rahmen')) if (!l.nextElementSibling?.matches('iframe.protokoll')) l.remove();   // Rahmen durch etwas anderes ersetzt
};
new MutationObserver(pruefen).observe(document.documentElement, { childList: true, subtree: true });
addEventListener('hashchange', () => { MERK = null; });
