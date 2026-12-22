// BMA Servicebuch – gemeinsame Regeln der Suchfelder über lange Listen (22.12.2026), rein, ohne Imports.
// Gesucht wird ab 2 Zeichen, kurz nach der letzten Eingabe; lange Listen zeigen zuerst ZEILEN Zeilen.

export const AB_ZEICHEN = 2, ZEILEN = 100;
/** Text, nach dem wirklich gesucht wird: unter 2 Zeichen '' (= ganze Liste) */
export const suchwort = t => { const s = String(t ?? '').trim(); return s.length >= AB_ZEICHEN ? s : ''; };

const WARTET = new Map();   // Zustand der Ansicht → Zeitgeber der noch ausstehenden Suche
/** Eingabe im Suchfeld: Text in Z.suche merken und los() kurz nach der letzten Eingabe aufrufen – nur, wenn sich das Suchwort ändert */
export function tippen(Z, text, los, ms = 200) {
  const vorher = suchwort(Z.suche); Z.suche = text;
  if (!WARTET.has(Z) && suchwort(text) === vorher) return;   // die Liste zeigt schon den richtigen Stand
  clearTimeout(WARTET.get(Z));
  WARTET.set(Z, setTimeout(() => { WARTET.delete(Z); los(); }, ms));
}

/** Zeile unter einer gekürzten Liste ('' wenn alles zu sehen ist); aktion: data-a, data-n = neue Höchstzahl bzw. „alle“ */
export function mehrZeilen(gesamt, max, aktion, name) {
  const rest = gesamt - max; if (rest <= 0) return '';
  const knopf = (n, t) => `<button type="button" class="b klein" data-a="${aktion}" data-n="${n}">${t}</button>`;
  return `<p class="mehrzeilen"><span class="mut">${max} von ${gesamt} ${name} angezeigt</span> ${knopf(max + ZEILEN, `weitere ${Math.min(rest, ZEILEN)} anzeigen`)}${rest > ZEILEN ? ' ' + knopf('alle', 'alle anzeigen') : ''}</p>`;
}
/** Neue Höchstzahl aus dem angetippten Knopf */
export const neueZahl = el => el.dataset.n === 'alle' ? Infinity : +el.dataset.n;
