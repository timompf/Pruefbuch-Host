// BMA Servicebuch – Pläne, Zeichnungen, Dokumente und Fotos zoomen und bewegen (30.12.2026, Entwurf 2026-12-30-zoom-ansichten-design.md).
// Ein Baustein für alle Ansichten: zwei Finger zoomen und schieben, ein Finger rollt (Browser), Maus zieht, Rad bzw. Strg + Rad zoomt. Ohne Imports.
const STUFEN = [1, 1.5, 2, 3, 4, 6, 8];
/** Nächste Zoomstufe: r = 1 größer, -1 kleiner, 0 einpassen (kleinster Wert zeigt alles) */
export const naechste = (z, r, min, max) => {
  if (!r) return min;
  const S = [min, ...STUFEN.filter(s => s > min + 0.01 && s < max - 0.01), max];
  return r > 0 ? S.find(s => s > z + 0.01) ?? max : S.reverse().find(s => s < z - 0.01) ?? min;
};
/** Faktor einer Raddrehung; Touchpads melden zwei Finger als Strg + kleine Werte */
export const radFaktor = e => {
  const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), k = e.ctrlKey && Math.abs(d) < 50 ? 0.01 : 0.0016;
  return Math.exp(Math.max(-0.4, Math.min(0.4, -d * k)));
};
/** Bedienleiste in fester Reihenfolge; mehr = weitere Knöpfe (HTML) */
export const leiste = (mehr = '') => `<div class="zoomleiste" role="group" aria-label="Zoom"><button type="button" class="b klein" data-zoom="-1" title="Verkleinern (−)" aria-label="Verkleinern">−</button><span class="zoomwert" aria-live="polite">100 %</span><button type="button" class="b klein" data-zoom="1" title="Vergrößern (+)" aria-label="Vergrößern">＋</button><button type="button" class="b klein" data-zoom="0" title="Alles zeigen (0)">Einpassen</button>${mehr}</div>`;

/** Rollfläche zoombar machen.
 *  fl: rollt · groesse(z): Inhalt auf z bringen · inhalt(): Rechteck des Inhalts im Fenster der Ereignisse · ziel: Element bzw. Dokument mit den Ereignissen
 *  rahmen(): Rechteck der Fläche im selben Fenster · min(), max · z: Anfang · rad: 'immer' | 'strg' · maus(z): darf die Maus ziehen? · doppelt: Doppeltipp zoomt
 *  leiste: Element mit den Knöpfen · nach(z): nach jeder Änderung · zweiFinger(): Geste beginnt */
export function zoomFlaeche({ fl, groesse, inhalt, ziel = fl, rahmen = () => fl.getBoundingClientRect(), min = () => 1, max = 8, z = 1, rad = 'strg', maus = () => true, doppelt = false, leiste: L = null, nach = null, zweiFinger = null }) {
  const grenze = x => Math.min(max, Math.max(min(), x));
  const mitte = () => { const r = rahmen(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const anteil = (x, y) => { const r = inhalt(); return [(x - r.left) / (r.width || 1), (y - r.top) / (r.height || 1)]; };
  const knoepfe = () => {
    const m = min(); fl.classList.toggle('ziehbar', maus(z)); if (!L) return;
    L.querySelector('.zoomwert').textContent = Math.round(z * 100) + ' %';
    for (const [r, aus] of [['-1', z <= m + 0.005], ['0', Math.abs(z - m) < 0.005], ['1', z >= max - 0.005]]) { const b = L.querySelector(`[data-zoom="${r}"]`); if (b) b.disabled = aus; }
  };
  /** Punkt a (Anteile des Inhalts) steht danach bei (x, y) */
  const setze = (neu, x, y, a) => {
    if (x === undefined) [x, y] = mitte();
    a = a || anteil(x, y); z = grenze(neu); groesse(z);
    const r = inhalt(); fl.scrollLeft += r.left + a[0] * r.width - x; fl.scrollTop += r.top + a[1] * r.height - y;
    merke(true); knoepfe(); nach?.(z);
  };
  // Punkt in der Mitte der Fläche: bleibt dort, wenn sie eine andere Größe bekommt (Handy gedreht)
  let mit = null, breite = 0, hoehe = 0;
  const merke = immer => { if (!immer && (fl.clientWidth !== breite || fl.clientHeight !== hoehe)) return; breite = fl.clientWidth; hoehe = fl.clientHeight; mit = anteil(...mitte()); };
  ziel.addEventListener('scroll', () => merke(false), { passive: true });
  const stufe = r => setze(naechste(z, r, min(), max));
  const zwischen = T => ({ x: (T[0].clientX + T[1].clientX) / 2, y: (T[0].clientY + T[1].clientY) / 2, d: Math.hypot(T[0].clientX - T[1].clientX, T[0].clientY - T[1].clientY) || 1 });
  let zwei = null, zieh = null;
  // Zwei Finger über touch-Ereignisse: Sie kommen weiter an, wenn der Browser mit dem ersten Finger schon rollt (pointer-Ereignisse brechen dann ab)
  ziel.addEventListener('touchstart', e => {
    if (e.touches.length !== 2) { zwei = null; return; }
    if (e.cancelable) e.preventDefault(); zweiFinger?.(); const p = zwischen(e.touches); zwei = { d: p.d, z, a: anteil(p.x, p.y) };
  }, { passive: false });
  ziel.addEventListener('touchmove', e => {
    if (!zwei || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault(); const p = zwischen(e.touches); setze(zwei.z * p.d / zwei.d, p.x, p.y, zwei.a);
  }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) ziel.addEventListener(ev, () => { zwei = null; });
  ziel.addEventListener('wheel', e => {
    if (e.shiftKey || (rad !== 'immer' && !e.ctrlKey)) return;
    e.preventDefault(); setze(z * radFaktor(e), e.clientX, e.clientY);
  }, { passive: false });
  ziel.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button || !maus(z)) return;
    zieh = { x: e.clientX, y: e.clientY, l: fl.scrollLeft, t: fl.scrollTop }; e.target.setPointerCapture?.(e.pointerId); fl.classList.add('zieht');
  });
  ziel.addEventListener('pointermove', e => { if (zieh) { fl.scrollLeft = zieh.l - (e.clientX - zieh.x); fl.scrollTop = zieh.t - (e.clientY - zieh.y); } });
  for (const ev of ['pointerup', 'pointercancel']) ziel.addEventListener(ev, () => { zieh = null; fl.classList.remove('zieht'); });
  ziel.addEventListener('selectstart', e => { if (zieh) e.preventDefault(); });   // Ziehen bewegt, es markiert nicht
  if (doppelt) ziel.addEventListener('dblclick', e => { e.preventDefault(); setze(z > min() * 1.05 ? min() : Math.min(max, min() * 3), e.clientX, e.clientY); });
  L?.addEventListener('click', e => { const b = e.target.closest('[data-zoom]'); if (b) stufe(+b.dataset.zoom); });
  const taste = e => { if (e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, textarea, select')) return; const r = { '+': 1, '-': -1, 0: 0 }[e.key]; if (r !== undefined) { e.preventDefault(); stufe(r); } };
  knoepfe();
  return { get z() { return z; }, setze, stufe, taste,
    /** Element in die Mitte holen, dabei mindestens auf z zoomen */
    zeige(el, zMin = 0) { if (zMin > z) setze(zMin); const r = el.getBoundingClientRect(), [x, y] = mitte(); fl.scrollLeft += r.left + r.width / 2 - x; fl.scrollTop += r.top + r.height / 2 - y; },
    /** Fläche hat eine andere Größe (Fenster gedreht, Bild geladen) */
    neu() { setze(z, ...mitte(), mit); } };
}
