// BMA Servicebuch – Anhänge: die Seite „Anhänge“ im Auftrag (30.12.2026) und an der Anlage (31.12.2026).
// Im Auftrag steht alles, was zu ihm und seinen Schritten hochgeladen, gezeichnet oder erstellt wurde. An der Anlage steht, was dort direkt abgelegt wurde,
// und die Unterlagen von Aufträgen erst, wenn sie abgeschlossen sind. Liste: anhangliste.js, Zeilen: anhangdaten.js, Dialoge: anhangdialoge.js
import { A, $, esc, mehrzahl } from './kern.js';
import { anleitungA } from './wiki.js';
import { warteschlange } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as AD from './anhangdaten.js';
import * as LI from './anhangliste.js';
import * as LO from './loeschen.js';
import { auswerten } from './anhangauswertung.js';
import { anhangDialog, angabenDialog, fassungDialog } from './anhangdialoge.js';

const { ANS } = LI, ed = () => F.darf(1);
let K = null;                 // Auftrag { au, P } bzw. Anlage { a }, zu der „＋ Anhang“ gehört
const ZAHL = new Map();       // Auftrag → Anzahl am Punkt „Anhänge“ der Leiste
/** Aus einem Schritt (Schritt › Dokumente): Auftrag für „＋ Anhang“ merken */
export const kontext = (au, P) => { K = { au, P }; };
export const zahl = auId => ZAHL.get(auId) || 0;
function zahlZeigen(au, P, L) {
  const n = AD.zeilenAuftrag(au, P, L).filter(z => !z.alt).length, l = document.querySelector('#au-ablauf'); ZAHL.set(au.id, n); if (l?.dataset.au !== au.id) return;
  const x = l.querySelector('[data-reiter="anhaenge"]'); if (x) x.innerHTML = `Anhänge${n ? ` <span class="nz-zahl">${n}</span>` : ''}`;
}
/** Anzahl am Punkt „Anhänge“: bekannt, sobald die Dateien einmal geladen wurden */
export function zahlLaden(au, P) {
  if (ZAHL.has(au.id)) { if (AD.bekannt(au.id)) zahlZeigen(au, P, AD.bekannt(au.id)); return; }
  ZAHL.set(au.id, 0); AD.ladenAuftrag(au, P).then(r => { if (r.fehler) ZAHL.delete(au.id); else zahlZeigen(au, P, r.L); });
}

// ---------------------------------------------------------------- Seite
const seiteHtml = (k, text, hilfe) => `<div id="au-anhaenge" data-au="${esc(k)}"><div class="titelzeile"><h2>Anhänge <small class="mut" id="ah-zahl"></small></h2><span class="knopfreihe">${LI.wahlKnopf()}${ed() ? '<button class="b primaer" data-a="ahNeu">＋ Anhang</button>' : ''}</span></div>
    <p class="mut">${text} ${anleitungA(hilfe)}</p><div id="ah-laufend"></div>${ed() ? '<div class="ah-werf nurpc" aria-hidden="true">Dateien hierher ziehen</div>' : ''}<div id="ah-antraege"></div>
    ${LI.leisteHtml()}<div id="ah-liste"><p class="mut">Lade …</p></div>${LI.unterlagenHtml()}<div id="ah-korb"></div><div id="dokversand"></div></div>`;
export async function anhaengeSeite(c, au, P) {
  K = { au, P }; LI.ansichtStart(au.id, K);
  c.innerHTML = seiteHtml(au.id, 'Alles zu diesem Auftrag: Dateien, Fotos, Pläne und erstellte Dokumente.', 'bedienung-anhaenge');
  $('#ah-antraege', c).innerHTML = LO.antraegeHtml(au.id); LO.papierkorbZeigen($('#ah-korb', c), au.id); LI.unterlagenBinden(c);
  await seiteLaden(c);
}
export async function anlageSeite(c, a) {
  if (!c.isConnected) return;      // Der Reiter wird nachgeladen: inzwischen andere Seite
  K = { a }; LI.ansichtStart(a.id, K);
  c.innerHTML = seiteHtml(a.id, 'Unterlagen dieser Anlage, auch aus abgeschlossenen Aufträgen.', 'bedienung-anhaenge');
  import('./mail.js').then(m => m.versandHtml(a.id)).then(h => { const z = $('#dokversand', c); if (z) z.innerHTML = h; });
  await seiteLaden(c);
}
async function seiteLaden(c) { const L = AD.bekannt(ANS.k); if (L) uebernehmen(L, ''); else if (ANS.wahl) LI.wahlLeiste(); if (await nachladen()) bisHochgeladen(); }
/** Zeilen neu bauen und zeichnen */
function uebernehmen(L, fehler) {
  ANS.fehler = fehler;
  if (K.au) { ANS.Z = AD.zeilenAuftrag(K.au, K.P, L); zahlZeigen(K.au, K.P, L); }
  else { const r = AD.zeilenAnlage(K.a, L); ANS.Z = r.Z; $('#ah-laufend').innerHTML = laufendHtml(r.laufend); }
  LI.zeichnen();
}
/** Hinweis an der Anlage: Was noch in einem laufenden Auftrag steckt */
export const laufendHtml = (L, was = ['Anhang', 'Anhänge']) => L.length ? `<ul class="ah-laufend">${L.map(x => `<li><span><b>${esc(x.text)} ${x.abgebrochen ? 'ist abgebrochen' : 'läuft noch'}.</b> ${mehrzahl(x.n, ...was)} ${x.abgebrochen ? (x.n === 1 ? 'bleibt' : 'bleiben') + ' dort.' : `${x.n === 1 ? 'kommt' : 'kommen'} nach dem Abschluss hierher.`}</span>
  <a class="b" href="${x.auftrag ? `#/auftrag/${esc(x.auftrag)}/${was[0] === 'Plan' ? 'plaene' : 'anhaenge'}` : esc(PH.vorgangLink({ id: x.vorgang }))}">${x.auftrag ? 'Zum Auftrag' : 'Zum Vorgang'}</a></li>`).join('')}</ul>` : '';
/** Liste neu holen und nur sie ersetzen (offene Menüs und Dialoge bleiben); true, solange noch etwas auf das Hochladen wartet */
async function nachladen() {
  const c = $('#au-anhaenge'), k = ANS.k; if (!c || !K) return false;
  const { L, fehler, alt } = await (K.au ? AD.ladenAuftrag(K.au, K.P) : AD.ladenAnlage(K.a.id)), wartet = L.some(f => f.warte);
  if (alt) return wartet;                                    // eine neuere Abfrage zeichnet
  if (!c.isConnected || c.dataset.au !== k || ANS.k !== k) return false;   // inzwischen andere Seite
  if (!c.querySelector('#ah-liste details[open]')) uebernehmen(L, fehler);
  return wartet;
}
let WARTET = 0;
/** Solange etwas auf das Hochladen wartet: nachsehen, ob es durch ist, und dann die Liste neu holen (bei langsamer Verbindung auch nach Minuten) */
async function bisHochgeladen() {
  const nr = ++WARTET, wartend = async () => (await warteschlange().catch(() => [])).map(f => f.id).join(); let vorher = null;
  for (let i = 0; nr === WARTET && $('#au-anhaenge'); i++) {
    const w = await wartend(); if (w !== vorher && !document.querySelector('dialog[open]')) { vorher = w; if (!await nachladen()) return; }
    await new Promise(r => setTimeout(r, Math.min(3000, 400 + i * 200)));
  }
}

// ---------------------------------------------------------------- Aktionen
const vorhanden = () => (AD.bekannt(K.au?.id || K.a.id) || []).filter(f => !f.warte);
A.ahNeu = el => anhangDialog(K, { schritt: el.dataset.schritt || '', anlage: el.dataset.anlage || '', da: vorhanden(), danach: bisHochgeladen });
A.ahAuswerten = el => { const z = LI.zeileZu(el.dataset.id); if (z) return auswerten(K.au || null, [z.f]); };
A.ahAngaben = async el => { const z = LI.zeileZu(el.dataset.id); if (z && await angabenDialog(K, z.f)) await nachladen(); };
A.ahFassung = async el => { const z = LI.zeileZu(el.dataset.id); if (z && await fassungDialog(K, z.f)) { LI.unterlagenNeu(); bisHochgeladen(); } };
LO.nachLoeschen(id => { AD.vergessen(id); ANS.Z = ANS.Z.filter(z => z.id !== id); });

// Dateien auf die Seite ziehen (am PC)
const zieht = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files') && e.target.closest?.('main') && !document.querySelector('dialog[open]') && ed() ? $('#au-anhaenge') : null;
document.addEventListener('dragover', e => { const z = zieht(e); if (z) { e.preventDefault(); z.classList.add('zieht'); } });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#au-anhaenge')?.classList.remove('zieht'); });
document.addEventListener('drop', e => { const z = zieht(e); if (!z) return; e.preventDefault(); z.classList.remove('zieht'); anhangDialog(K, { dateien: [...e.dataTransfer.files], da: vorhanden(), danach: bisHochgeladen }); });
