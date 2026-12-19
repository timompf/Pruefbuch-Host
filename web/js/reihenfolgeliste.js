// BMA Servicebuch – „Reihenfolge der Auslösung“ als einfache Liste unter der Melder-Matrix (Vorgabe 19.12.2026, Teil F):
// je angehaktem Melder eine nummerierte Zeile zum Einsehen und zum Abgleich mit dem Ereignisspeicher der Zentrale; „Alle anzeigen“ öffnet sie als Fenster.
import { A, UI, esc, dialog } from './kern.js';
import { hol } from './speicher.js';
import * as F from './fach.js';
import * as RF from './reihenfolge.js';
import * as MP from './melderpruefung.js';

const KURZ = 3;      // eingeklappt stehen die letzten drei Auslösungen – daran arbeitet man gerade
let LETZTE = { pid: '', Z: [], ed: false };
// Die Zeilen tragen data-rk (nicht data-k): data-k bleibt den Kacheln der Matrix vorbehalten.
const zeile = (z, ed) => `<li value="${z.nr}" data-rk="${esc(z.key)}" data-stand="${esc(z.stand)}"><button type="button" class="rf-zeile" data-a="rfZu" data-rk="${esc(z.key)}" title="Zum Melder ${esc(z.key)} in der Matrix springen">
  <span class="rf-nr">${z.nr}.</span><b>MG ${z.mg} / ${z.melder}</b><span>${esc(z.zeit || '–')}</span><span>${esc(MP.ZUSTAND_TEXT[z.e] || z.e || '')}</span><span class="rf-ab">${esc(z.abgleich)}</span></button>${ed && z.stand !== 'bestaetigt' ? `<button type="button" class="b klein" data-a="rfBis" data-rk="${esc(z.key)}" title="Reihenfolge bis zu dieser Zeile als abgeglichen bestätigen" aria-label="Reihenfolge bis Melder ${esc(z.key)} bestätigen">✔ bis hier</button>` : ''}</li>`;
const listeHtml = (Z, ed) => `<ol class="rf-liste">${Z.map(z => zeile(z, ed)).join('')}</ol>`;
/** Karte unter der Matrix. p = Prüfung, R = Ergebnis von reihenfolgeAbgleich (pruefung.js: reihenfolgeVon), E = Melderergebnisse */
export function reihenfolgeKarte(p, R, E) {
  const Z = RF.reihenfolgeListe(R, E), ed = F.darf(1) && p.status !== 'abgeschlossen' && p.status !== 'abgebrochen';
  LETZTE = { pid: p.id, Z, ed };
  if (!Z.length) return '<div class="karte rf-karte" id="rf-karte"><h3>Reihenfolge der Auslösung</h3><p class="mut klein">Es ist noch kein Melder angehakt. Die Liste füllt sich in der Reihenfolge des Anhakens – zum Abgleich mit dem Ereignisspeicher der Zentrale.</p></div>';
  const kurz = Z.length > KURZ;
  return `<div class="karte rf-karte" id="rf-karte"><div class="titelzeile"><h3>Reihenfolge der Auslösung <small class="mut">${Z.length}</small></h3><button type="button" class="b klein" data-a="rfAlle">Alle anzeigen</button></div>
    ${kurz ? `<p class="mut klein">Die letzten ${KURZ} von ${Z.length}:</p>` : ''}<div id="rf-liste">${listeHtml(kurz ? Z.slice(-KURZ) : Z, ed)}</div>
    <p class="mut klein">Zum Abgleich mit dem Ereignisspeicher der Zentrale. Tippen springt zum Melder.</p></div>`;
}
/** „Alle anzeigen“: die ganze Liste als Fenster */
A.rfAlle = () => dialog('Reihenfolge der Auslösung', `<p class="mut">${LETZTE.Z.length} Melder in der Reihenfolge des Anhakens.</p>${listeHtml(LETZTE.Z, LETZTE.ed)}`, { breit: true, knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' });
/** Zeile angetippt: Fenster schließen, Melder in der Matrix in Sicht holen und markieren */
A.rfZu = el => {
  const k = el.dataset.rk; el.closest('dialog')?.querySelector('[data-zu]')?.click();
  const m = [...document.querySelectorAll('.melder-matrix .mz[data-k]')].find(x => x.dataset.k === k); if (!m) return;
  m.scrollIntoView({ block: 'center', inline: 'center' }); m.focus({ preventScroll: true });
};
/** „✔ bis hier“: Reihenfolge bis zu dieser Zeile von Hand bestätigen (Felder rb_<mg>_<nr>, wie im Menü der Matrix) */
A.rfBis = async el => {
  const k = el.dataset.rk, p = hol(LETZTE.pid); if (!p) return;
  el.closest('dialog')?.querySelector('[data-zu]')?.click();
  if ((await import('./pruefung.js')).reihenfolgeBestaetigen(p.id, k, true)) UI.neuZeichnen();
};
