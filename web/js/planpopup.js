// BMA Servicebuch – Plan als Popup (Liste 13.12.2026): „Auf Plan zeigen“ aus einer Melder-Matrix oder der Messliste öffnet den Plan in einem Fenster,
// ohne die Ansicht dahinter zu verlassen. Nur Anzeige: Seite mit dem gesuchten Marker (hervorgehoben), Zoom und Verschieben über zoomflaeche.js.
import { $, $$, dialog, toast } from './kern.js';
import { hol } from './speicher.js';
import * as P from './plaene.js';
import { zoomFlaeche, leiste } from './zoomflaeche.js';
import { bildLaden } from './bildladen.js';

const NAH = 1400;   // „Zum Melder“: Plan mindestens so breit zeichnen (Bildpunkte), damit Symbol und Umgebung lesbar sind
/** aid: Anlage · melder: 'mg/nr' oder marker: Kennung des Markers. Liefert false (mit Hinweis), wenn nichts auf einem Plan liegt. */
export async function planPopup(aid, { melder = '', marker = '' } = {}) {
  const PE = await import('./planeditor.js');
  const pl = marker ? hol(hol(marker)?.plan) : PE.planeVon(aid).find(p => P.markerFuerMelder(PE.markerVon(p.id), melder));
  if (!pl) { toast(melder ? `Melder ${melder} ist noch nicht auf einem Plan.` : 'Dieser Punkt ist noch nicht auf einem Plan.'); return false; }
  const ziel = marker ? hol(marker) : P.markerFuerMelder(PE.markerVon(pl.id), melder), seite = ziel?.seite || 1, n = (pl.seiten || []).length;
  let waechter = null, ladenAus = null;
  const erg = await dialog(`${pl.name}${melder ? ` – Melder ${melder}` : ziel?.nr ? ` – Messpunkt ${ziel.nr}` : ''}`, `${leiste(`${ziel ? `<button type="button" class="b klein" data-pp="ziel">${melder ? 'Zum Melder' : 'Zum Messpunkt'}</button>` : ''}${n > 1 ? `<span class="mut">Seite ${seite} / ${n}</span>` : ''}`)}
    <div class="planflaeche zoomflaeche" id="pp-flaeche" tabindex="0" role="group" aria-label="Plan, mit den Pfeiltasten verschieben"><div class="planinhalt" id="pp-inhalt"><img id="pp-bild" alt="Plan" draggable="false"><svg id="pp-svg" viewBox="0 0 1000 700"></svg></div></div>`, {
    breit: true, knoepfe: '<button type="button" class="b" data-pp="editor">Im Planeditor öffnen</button><button type="button" class="b primaer" data-zu>Schließen</button>' }, d => {
    d.id = 'plan-popup'; d.classList.add('zoomfenster');
    const fl = $('#pp-flaeche', d), inh = $('#pp-inhalt', d), bild = $('#pp-bild', d), svg = $('#pp-svg', d); let r = 0.7;
    const ganz = () => Math.floor(Math.min(fl.offsetWidth - 2, (fl.offsetHeight - 2) / r));   // Breite, bei der der ganze Plan zu sehen ist
    const zeichnen = () => { r = bild.naturalWidth ? bild.naturalHeight / bild.naturalWidth : 0.7; svg.setAttribute('viewBox', `0 0 1000 ${Math.round(1000 * r)}`); svg.innerHTML = PE.markerBild(pl.id, seite, r, ziel?.id || ''); ZF.neu(); };
    const ZF = zoomFlaeche({ fl, leiste: $('.zoomleiste', d), rad: 'immer', doppelt: true, inhalt: () => inh.getBoundingClientRect(),
      groesse: z => { inh.style.width = ganz() * z + 'px'; const k = Math.round(1000 / Math.sqrt(z)) / 1000; for (const g of $$('[data-marker]', svg)) g.setAttribute('transform', g.getAttribute('transform').replace(/scale\([^)]*\)/, `scale(${k})`)); } });   // Marker wachsen nur mäßig mit, wie im Editor
    zeichnen(); waechter = new ResizeObserver(() => ZF.neu()); waechter.observe(fl);
    const sid = (pl.seiten || [])[seite - 1]; if (sid) ladenAus = bildLaden({ id: sid, bild, kasten: fl, sperren: [$('.zoomleiste', d)], da: zeichnen });
    d.addEventListener('click', e => { const w = e.target.closest('[data-pp]')?.dataset.pp;
      if (w === 'editor') d._fertig('editor'); else if (w === 'ziel') { const g = svg.querySelector('.hervor .hervorring'); if (g) ZF.zeige(g, NAH / ganz()); } });
    d.addEventListener('keydown', ZF.taste); fl.focus({ preventScroll: true });   // Tasten wirken sofort
  });
  waechter?.disconnect(); ladenAus?.();
  if (erg === 'editor') location.hash = `#/plan/${pl.id}?${melder ? 'melder=' + encodeURIComponent(melder) : 'marker=' + encodeURIComponent(ziel?.id || '')}&zurueck=${encodeURIComponent(location.hash)}`;
  return true;
}
