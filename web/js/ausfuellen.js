// BMA Servicebuch – Ausfüll-Vorschläge des Browsers abstellen (30.12.2026). Chrome und Edge beachten autocomplete="off" bei Adressen, E-Mail und Kundenkarten nicht:
// Der Wert zählt dort wie „nicht angegeben“, dann raten Beschriftung und Platzhalter („Kundennummer“ → „Alle Kundenkarten“). Ein eigener Wert schaltet das Ausfüllen ab.
// Damit der Browser dafür keine Eingaben in seinen Verlauf übernimmt (Kundendaten!), heißen die Felder input-<Zahl>: Solche Namen merkt er sich nicht.
// Wirkt auf jedes Eingabefeld, sobald es auf der Seite steht. Unberührt: ausdrückliche Angaben (username, current-password …) und Formulare mit Kennwort.
const CHROM = typeof navigator !== 'undefined' && /Chrom(e|ium)\//.test(navigator.userAgent);
const FELDER = 'input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]):not([type=range]):not([type=color]):not([type=password]):not([type=button]):not([type=submit])';
export const WERT = 'servicebuch';
let nr = 0;
export function kennzeichnen(el, chrom = CHROM) {
  const hat = el.getAttribute('autocomplete'); if (hat && hat !== 'off') return;
  if (el.closest('form')?.querySelector('input[type=password]')) return;      // Anmeldung, Kennwort ändern: Kennwortverwalter sollen helfen
  if (!chrom) { if (!hat) el.setAttribute('autocomplete', 'off'); return; }
  el.setAttribute('autocomplete', WERT); if (!el.name) el.name = 'input-' + (++nr);
}
const alle = w => { if (w.nodeType !== 1) return; if (w.matches(FELDER)) kennzeichnen(w); w.querySelectorAll(FELDER).forEach(e => kennzeichnen(e)); };
if (typeof document !== 'undefined') {
  new MutationObserver(L => { for (const m of L) for (const k of m.addedNodes) alle(k); }).observe(document.documentElement, { childList: true, subtree: true });
  alle(document.documentElement);
}
