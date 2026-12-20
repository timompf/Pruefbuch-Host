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
/** „Alle anzeigen“: die ganze Liste als Fenster. Befund 20.12.2026: Anklicken im Fenster schließt es nicht – erst „Schließen“, × oder Esc.
 *  Danach steht der zuletzt angetippte Melder in der Matrix im Fokus (solange das Fenster offen ist, liegt die Seite dahinter still). */
let gewaehlt = '';
A.rfAlle = async () => {
  gewaehlt = '';
  await dialog('Reihenfolge der Auslösung', `<p class="mut">${LETZTE.Z.length} Melder in der Reihenfolge des Anhakens. Tippen auf eine Zeile markiert sie; das Fenster bleibt offen, bis du es schließt.</p><div class="rf-fenster">${listeHtml(LETZTE.Z, LETZTE.ed)}</div>`, { breit: true, knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' });
  if (gewaehlt) zumMelder(gewaehlt, true);
};
const melderKachel = k => [...document.querySelectorAll('.melder-matrix .mz[data-k]')].find(x => x.dataset.k === k);
function zumMelder(k, fokus) {
  const m = melderKachel(k); if (!m) return;
  m.scrollIntoView({ block: 'center', inline: 'center' }); if (fokus) m.focus({ preventScroll: true });
}
/** Zeile im Fenster als gewählt markieren */
function markieren(d, k) {
  for (const li of d.querySelectorAll('.rf-liste > li')) li.toggleAttribute('aria-current', false);
  d.querySelector(`.rf-liste > li[data-rk="${CSS.escape(k)}"]`)?.setAttribute('aria-current', 'true');
}
/** Zeile angetippt: in der Karte zum Melder springen; im Fenster bleibt das Fenster offen, die Zeile wird markiert und die Matrix dahinter zum Melder gerollt */
A.rfZu = el => {
  const k = el.dataset.rk, d = el.closest('dialog');
  if (!d) return zumMelder(k, true);
  gewaehlt = k; markieren(d, k); zumMelder(k, false);
};
/** „✔ bis hier“: Reihenfolge bis zu dieser Zeile von Hand bestätigen (Felder rb_<mg>_<nr>, wie im Menü der Matrix); im Fenster wird die Liste dort aktualisiert */
A.rfBis = async el => {
  const k = el.dataset.rk, p = hol(LETZTE.pid), d = el.closest('dialog'); if (!p) return;
  if (!(await import('./pruefung.js')).reihenfolgeBestaetigen(p.id, k, true)) return;
  UI.neuZeichnen();          // zeichnet die Karte neu und setzt dabei LETZTE
  const box = d?.querySelector('.rf-fenster'); if (!box) return;
  box.innerHTML = listeHtml(LETZTE.Z, LETZTE.ed);
  if (gewaehlt) markieren(d, gewaehlt);
  box.querySelector(`li[data-rk="${CSS.escape(k)}"] .rf-zeile`)?.focus({ preventScroll: true });
};
