// BMA Servicebuch – Plan als Popup (Liste 13.12.2026): „Auf Plan zeigen“ aus einer Melder-Matrix oder der Messliste öffnet den Plan in einem Fenster,
// ohne die Ansicht dahinter zu verlassen. Nur Anzeige: Seite mit dem gesuchten Marker (hervorgehoben, in der Mitte), Zoom und Verschieben.
import { $, esc, dialog, toast } from './kern.js';
import { hol, dateiUrl } from './speicher.js';
import * as P from './plaene.js';

const STUFEN = [1, 1.5, 2, 3, 4, 6];
/** aid: Anlage · melder: 'mg/nr' oder marker: Kennung des Markers. Liefert false (mit Hinweis), wenn nichts auf einem Plan liegt. */
export async function planPopup(aid, { melder = '', marker = '' } = {}) {
  const PE = await import('./planeditor.js');
  const pl = marker ? hol(hol(marker)?.plan) : PE.planeVon(aid).find(p => P.markerFuerMelder(PE.markerVon(p.id), melder));
  if (!pl) { toast(melder ? `Melder ${melder} ist noch nicht auf einem Plan.` : 'Dieser Punkt ist noch nicht auf einem Plan.'); return false; }
  const ziel = marker ? hol(marker) : P.markerFuerMelder(PE.markerVon(pl.id), melder), seite = ziel?.seite || 1, n = (pl.seiten || []).length;
  let zoom = 1;
  const erg = await dialog(`${pl.name}${melder ? ` – Melder ${melder}` : ziel?.nr ? ` – Messpunkt ${ziel.nr}` : ''}`, `<p class="knopfreihe pp-leiste"><button type="button" class="b klein" data-pp="minus" title="Verkleinern (−)" disabled>−</button><span id="pp-zoom">100 %</span><button type="button" class="b klein" data-pp="plus" title="Vergrößern (+)">＋</button><button type="button" class="b klein" data-pp="null" title="Ganzen Plan zeigen (0)" disabled>Einpassen</button>${n > 1 ? `<span class="mut">Seite ${seite} / ${n}</span>` : ''}<span class="mut klein">Verschieben: auf dem Plan ziehen</span></p>
    <div class="planflaeche pp-flaeche" id="pp-flaeche"><div class="planinhalt" id="pp-inhalt" style="width:100%"><img id="pp-bild" alt="Plan" draggable="false"><svg id="pp-svg" viewBox="0 0 1000 700"></svg></div></div>`, {
    breit: true, knoepfe: '<button type="button" class="b" data-pp="editor">Im Planeditor öffnen</button><button type="button" class="b primaer" data-zu>Schließen</button>' }, d => {
    d.id = 'plan-popup'; d.classList.add('planpopup');
    const fl = $('#pp-flaeche', d), inh = $('#pp-inhalt', d), bild = $('#pp-bild', d), svg = $('#pp-svg', d);
    const mitte = () => { const g = svg.querySelector('.hervor'); if (!g) return; const r = g.getBoundingClientRect(), f = fl.getBoundingClientRect(); fl.scrollLeft += r.left + r.width / 2 - f.left - f.width / 2; fl.scrollTop += r.top + r.height / 2 - f.top - f.height / 2; };
    const zeichnen = () => { const r = bild.naturalWidth ? bild.naturalHeight / bild.naturalWidth : 0.7; svg.setAttribute('viewBox', `0 0 1000 ${Math.round(1000 * r)}`); svg.innerHTML = PE.markerBild(pl.id, seite, r, ziel?.id || ''); };
    const setze = z => { const cx = (fl.scrollLeft + fl.clientWidth / 2) / fl.scrollWidth, cy = (fl.scrollTop + fl.clientHeight / 2) / fl.scrollHeight; zoom = z; inh.style.width = zoom * 100 + '%';
      $('#pp-zoom', d).textContent = Math.round(zoom * 100) + ' %'; $('[data-pp="minus"]', d).disabled = $('[data-pp="null"]', d).disabled = zoom <= 1; $('[data-pp="plus"]', d).disabled = zoom >= STUFEN.at(-1);
      requestAnimationFrame(() => { fl.scrollLeft = cx * fl.scrollWidth - fl.clientWidth / 2; fl.scrollTop = cy * fl.scrollHeight - fl.clientHeight / 2; }); };
    const stufe = r => setze(r === 0 ? 1 : STUFEN[Math.max(0, Math.min(STUFEN.length - 1, STUFEN.indexOf(zoom) + r))]);
    bild.onload = () => { zeichnen(); requestAnimationFrame(mitte); }; zeichnen();
    const sid = (pl.seiten || [])[seite - 1]; if (sid) dateiUrl(sid).then(u => { bild.src = u; }).catch(() => { bild.alt = 'Seite nicht verfügbar (offline)'; });
    d.addEventListener('click', e => { const b = e.target.closest('[data-pp]'); if (!b) return; const w = b.dataset.pp;
      if (w === 'editor') { d._fertig('editor'); return; } stufe(w === 'plus' ? 1 : w === 'minus' ? -1 : 0); });
    d.addEventListener('keydown', e => { if (e.target.matches('input, textarea, select')) return; if (e.key === '+') stufe(1); else if (e.key === '-') stufe(-1); else if (e.key === '0') stufe(0); });
    fl.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); stufe(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    let zieh = null;   // Verschieben durch Ziehen (Maus; am Handy rollt der Finger von selbst)
    fl.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; zieh = { x: e.clientX, y: e.clientY, l: fl.scrollLeft, t: fl.scrollTop }; fl.classList.add('zieht'); });
    d.addEventListener('pointermove', e => { if (!zieh) return; fl.scrollLeft = zieh.l - (e.clientX - zieh.x); fl.scrollTop = zieh.t - (e.clientY - zieh.y); });
    d.addEventListener('pointerup', () => { zieh = null; fl.classList.remove('zieht'); });
  });
  if (erg === 'editor') location.hash = `#/plan/${pl.id}?${melder ? 'melder=' + encodeURIComponent(melder) : 'marker=' + encodeURIComponent(ziel?.id || '')}&zurueck=${encodeURIComponent(location.hash)}`;
  return true;
}
