// BMA Servicebuch – Reiterleisten einpassen (Wunsch 11.12.2026): waagerechte Leisten (Seitenmenü auf schmalen Bildschirmen,
// Unterreiter, Reiterleisten) bleiben einzeilig; was nicht passt, wandert in „Mehr ▾“ wie bei den Vorgängen im Auftrag.
// Nur Einträge (a, button) wandern; jeder trägt seine ursprüngliche Stelle in data-lp (Wischen/„‹ ›“ nehmen Zeile und „Mehr“ zusammen).
export const AUSWAHL = '.seitenmenue:not(.wikinav), .unterreiter, .reiterleiste';
const EINTRAG = ':scope > a, :scope > button';
const stand = new WeakMap(), platz = new WeakMap();   // platz: Eintrag in „Mehr“ → Platzhalter (Kommentar) an seiner Stelle in der Zeile                     // Leiste → Kennung des letzten Einpassens (Breite, Einträge, aktiver Eintrag)
/** Alle Einträge einer Leiste in ursprünglicher Reihenfolge (Zeile und „Mehr“) */
export function eintraege(el) {
  if (el.id === 'ph-abschnitte') return [...[...el.querySelectorAll(':scope > .ph-leiste > a')].sort((x, y) => ordnung(x) - ordnung(y)), ...el.querySelectorAll(':scope > details.mehr .mehr-liste > a')];   // Abschnitte einer Phase: Zeile, dann „Mehr“
  const d = el.querySelector(':scope > details.mehr.auto');
  const E = [...el.querySelectorAll(EINTRAG), ...(d ? d.querySelectorAll('.mehr-liste > a, .mehr-liste > button') : [])];
  return E.sort((x, y) => (+x.dataset.lp || 0) - (+y.dataset.lp || 0));
}
/** Leiste in den Ausgangszustand (alle Einträge in der Zeile, Gruppenüberschriften sichtbar) */
function zuruecksetzen(el) {
  const d = el.querySelector(':scope > details.mehr.auto');
  if (d) { for (const x of [...d.querySelector('.mehr-liste').children]) { const pl = platz.get(x); if (pl?.parentNode === el) pl.replaceWith(x); else el.insertBefore(x, d); } d.remove(); }
  for (const n of [...el.childNodes]) if (n.nodeType === 8 && n.data === 'lp') n.remove();
  for (const g of el.querySelectorAll(':scope > .menuegruppe[data-lv]')) { g.hidden = false; delete g.dataset.lv; }
  el.classList.remove('eingepasst', 'kuerzen');
}
const waagerecht = el => { const s = getComputedStyle(el); return s.display.includes('flex') && s.flexDirection.startsWith('row') && el.offsetParent !== null; };
const zuBreit = el => el.scrollWidth > el.clientWidth + 1;
const kennung = el => { const E = eintraege(el); return (el.parentElement?.clientWidth || 0) + '|' + innerWidth + '|' + E.length + '|' + E.findIndex(x => x.classList.contains('aktiv') || x.getAttribute('aria-current')) + '|' + E.map(x => x.textContent).join('\u0001'); };
/** Eine Leiste einpassen; der aktive Eintrag bleibt sichtbar. Unverändert, offen oder fokussiert → nichts tun */
export function einpassen(el) {
  if (el?.id === 'ph-abschnitte') return phasenEinpassen(el);
  if (!el || el.closest('.mehr-liste') || el.dataset.einpassen === 'nein' || el.classList.contains('wikinav')) return;
  if (el.querySelector(':scope > details.mehr.auto[open]') || el.contains(document.activeElement) && document.activeElement !== document.body && el.querySelector(':scope > details.mehr.auto')?.contains(document.activeElement)) return;
  const k = kennung(el); if (stand.get(el) === k) return;
  zuruecksetzen(el);
  [...el.querySelectorAll(EINTRAG)].forEach((x, i) => { if (!x.dataset.lp) x.dataset.lp = String(i); });
  if (!waagerecht(el)) { stand.set(el, kennung(el)); return; }
  const gruppen = [...el.querySelectorAll(':scope > .menuegruppe')].filter(g => !g.hidden);
  for (const g of gruppen) { g.hidden = true; g.dataset.lv = '1'; }   // Gruppenüberschriften stören in der Zeile (vor dem Messen)
  el.classList.add('eingepasst');                                     // einzeilig messen (auch Leisten, die sonst umbrechen)
  if (!zuBreit(el)) { zuruecksetzen(el); stand.set(el, kennung(el)); return; }
  const d = document.createElement('details'); d.className = 'mehr auto';
  d.innerHTML = '<summary>Mehr ▾</summary><div class="mehr-liste"></div>';
  el.appendChild(d);
  const liste = d.querySelector('.mehr-liste');
  while (zuBreit(el)) {
    const E = [...el.querySelectorAll(EINTRAG)]; if (E.length <= 1) break;
    const x = [...E].reverse().find(y => !y.classList.contains('aktiv')) || E.at(-1);
    const pl = document.createComment('lp'); x.replaceWith(pl); platz.set(x, pl); liste.prepend(x);
  }
  if (liste.children.length && offenMerk && offenMerk.hash === location.hash && offenMerk.i === stelle(el)) d.open = true;   // war vor dem Neuzeichnen offen
  if (!liste.children.length) zuruecksetzen(el);
  else if (zuBreit(el)) {      // aktiver Eintrag allein zu lang (z. B. „Externe Ansteuerungen / Brandfallsteuerung · 5 offen“): mit „…“ kürzen, voller Name als Tooltip
    el.classList.add('kuerzen'); for (const x of el.querySelectorAll(EINTRAG)) if (!x.title) x.title = x.textContent.trim();
  }
  stand.set(el, kennung(el));
}
/** Abschnittsleiste einer Phase (Auftrag): Hauptabschnitte in der Zeile, der Rest unter „Mehr“ (phasen.js). Passen die Hauptabschnitte nicht
 *  (Handy), wandern die letzten – nie der aktive – an den Anfang von „Mehr“. Ist Platz übrig (Wunsch 20.12.2026, z. B. im Browser), holt die
 *  Zeile die Abschnitte aus „Mehr“ der Reihe nach herein; passen alle, verschwindet „Mehr“. Stelle = data-o (Reihenfolge der Phasenart). */
const ordnung = x => +(x.dataset.o ?? x.dataset.lp ?? 0);
function einreihen(x, wo) { const nach = [...wo.children].find(y => ordnung(y) > ordnung(x)); wo.insertBefore(x, nach || null); }
function phasenEinpassen(el) {
  const zeile = el.querySelector(':scope > .ph-leiste'); if (!zeile) return;
  let d = el.querySelector(':scope > details.mehr'); if (d?.open) return;
  [...zeile.children].forEach((x, i) => { if (!x.dataset.lp) x.dataset.lp = String(i); });
  let liste = d?.querySelector('.mehr-liste');
  for (const x of liste ? [...liste.querySelectorAll(':scope > [data-ue]')] : []) { delete x.dataset.ue; einreihen(x, zeile); }   // Ausgangszustand: zurück in die Zeile …
  for (const x of liste ? [...zeile.querySelectorAll(':scope > [data-ein]')] : []) { delete x.dataset.ein; einreihen(x, liste); }  // … bzw. zurück in „Mehr“
  if (d) d.hidden = false;
  if (d?.dataset.ue && !liste.children.length) { d.remove(); d = null; liste = null; }
  const zuBreitZ = () => zeile.scrollWidth > zeile.clientWidth + 1;
  if (!zuBreitZ()) {
    const M = liste ? [...liste.children] : []; if (!M.length) return;
    const herein = x => { x.dataset.ein = '1'; einreihen(x, zeile); };
    d.hidden = true; M.forEach(herein);                    // alle ohne „Mehr“-Knopf?
    if (!zuBreitZ()) return;
    d.hidden = false; for (const x of M) { delete x.dataset.ein; einreihen(x, liste); }
    for (const x of M) { herein(x); if (zuBreitZ()) { delete x.dataset.ein; einreihen(x, liste); break; } }   // sonst so viele wie passen, in Reihenfolge
    return;
  }
  if (!d) { d = document.createElement('details'); d.className = 'mehr'; d.dataset.ue = '1'; d.innerHTML = '<summary>Mehr ▾</summary><div class="mehr-liste"></div>'; el.appendChild(d); liste = d.querySelector('.mehr-liste'); }
  while (zuBreitZ()) { const E = [...zeile.children]; if (E.length <= 1) break;
    const x = [...E].reverse().find(y => !y.classList.contains('aktiv')) || E.at(-1); x.dataset.ue = '1'; liste.prepend(x); }
}
let lauf = 0, beob = null;
// Offenes „Mehr“ über ein Neuzeichnen hinweg (12.12.2026): der Abgleich zeichnet die Seite im Hintergrund neu, die Leiste entsteht neu und
// „Mehr“ war zu. Gemerkt wird, welche Leiste (Stelle in der Seite) auf welcher Seite offen ist; Schließen (Klick, Esc) oder Seitenwechsel löscht es.
let offenMerk = null;
const stelle = el => [...document.querySelectorAll(AUSWAHL)].indexOf(el);
document.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('details.mehr.auto') || !d.isConnected) return;
  offenMerk = d.open ? { hash: location.hash, i: stelle(d.parentElement) } : null; }, true);
addEventListener('hashchange', () => { offenMerk = null; });
export function allesEinpassen(wurzel = document) { for (const el of wurzel.querySelectorAll(AUSWAHL)) einpassen(el); }
/** Betrifft eine Änderung eine Leiste (in ihr, oder eine neue Leiste)? Fremde Änderungen (Toast, Wechselleiste) zählen nicht */
const betrifft = R => R.some(r => {
  const t = r.target; if (t.nodeType !== 1) return false;
  if (t.closest('#wechsel, .toast, .mehr-liste')) return false;
  if (t.closest(AUSWAHL)) return true;
  return [...r.addedNodes].some(n => n.nodeType === 1 && (n.matches(AUSWAHL) || n.querySelector(AUSWAHL)));
});
/** Beobachtet den Inhalt und passt nach jedem Zeichnen und bei Größenänderung ein */
export function starten(wurzel) {
  if (!wurzel || beob) return;
  const planen = () => { cancelAnimationFrame(lauf); lauf = requestAnimationFrame(() => { beob.disconnect(); try { allesEinpassen(wurzel); } finally { beob.observe(wurzel, { childList: true, subtree: true }); } }); };
  beob = new MutationObserver(R => { if (betrifft(R)) planen(); }); beob.observe(wurzel, { childList: true, subtree: true });
  addEventListener('resize', planen); planen();
}
// „Mehr“ schließt bei Klick daneben oder auf einen Eintrag und mit Esc (Fokus zurück auf „Mehr“)
document.addEventListener('click', e => { for (const m of document.querySelectorAll('details.mehr[open]')) if (!m.contains(e.target) || e.target.closest('.mehr-liste a, .mehr-liste button')) m.open = false; });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; for (const m of document.querySelectorAll('details.mehr[open]')) { m.open = false; m.querySelector('summary')?.focus(); } });
document.addEventListener('focusout', e => { const m = e.target.closest?.('details.mehr[open]'); if (m && e.relatedTarget && !m.contains(e.relatedTarget)) m.open = false; });
// Aufklappliste ganz im Bild halten (Rückmeldung 13.12.2026, App): Die Liste hängt rechts an „Mehr“ bzw. „⋯“; steht der Knopf weit links
// oder sind die Einträge lang, ragte sie links aus dem Bildschirm. Beim Öffnen messen und so weit verschieben, dass sie ganz zu sehen ist.
export function listeEinpassen(d) {
  const l = d.querySelector(':scope > .mehr-liste'); if (!l) return;
  l.style.left = ''; l.style.right = ''; l.style.maxWidth = '';
  const W = document.documentElement.clientWidth, RAND = 8; l.style.maxWidth = (W - 2 * RAND) + 'px';
  const r = l.getBoundingClientRect(), dr = d.getBoundingClientRect();
  if (r.left < RAND) { l.style.right = 'auto'; l.style.left = (RAND - dr.left) + 'px'; }
  else if (r.right > W - RAND) { l.style.right = (dr.right - (W - RAND)) + 'px'; }
}
document.addEventListener('toggle', e => { const d = e.target; if (d.matches?.('details.mehr') && d.open) listeEinpassen(d); }, true);
addEventListener('resize', () => { for (const d of document.querySelectorAll('details.mehr[open]')) listeEinpassen(d); });
