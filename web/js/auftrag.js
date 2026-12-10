// BMA Servicebuch – Auftrag mit Phasen (1.9.0, Spec B1–B3): Reiter Übersicht · Termine · Pläne · je Phase ein Reiter · Gesamt.
// Route #/auftrag/<id>/<reiter>[/<abschnitt>]. Die Phasenreiter binden die bisherigen Vorgangsseiten (Einsatz, IBN, Prüfung) als Abschnitte ein.
import { $, esc, de } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';

/** Vorgänge des Auftrags als Phasen (Einsätze und Prüfungen) */
export function phasenVon(auftragId) {
  const V = [...liste('einsatz', e => e.auftrag === auftragId).map(e => ({ ...e, quelle: 'einsatz' })), ...liste('pruefung', p => p.auftrag === auftragId).map(p => ({ ...p, quelle: 'pruefung' }))];
  return PH.phasenDesAuftrags(auftragId, V);
}
const STATUS = s => s === 'abgeschlossen' ? '<span class="marke gruen">abgeschlossen</span>' : s === 'abgebrochen' ? '<span class="marke grau">abgebrochen</span>' : '<span class="marke blau">offen</span>';

let LAUF = 0;   // jüngster Aufbau: ein älterer, noch ladender Aufbau zeichnet nicht mehr (die eingebetteten Seiten suchen ihre Elemente im ganzen Dokument)
const aktuell = n => n === LAUF;
export async function auftragSeite(el, id, reiter, abschnitt) {
  const lauf = ++LAUF, au = hol(id);
  if (!au) { el.innerHTML = '<h1>Auftrag nicht gefunden</h1><p><a href="#/vorgaenge">Zu den Vorgängen</a></p>'; return; }
  const r = PH.auftragRoute(id, reiter, abschnitt), P = phasenVon(id);
  const ph = r.vorgang ? P.find(x => x.id === r.vorgang) : null;
  if (r.vorgang && !ph) { location.replace(`#/auftrag/${id}`); return; }
  const L = [['uebersicht', 'Übersicht'], ['termine', 'Termine'], ['plaene', 'Pläne'], ...P.map(p => ['phase-' + p.id, PH.reiterName(p)]), ['gesamt', 'Gesamt']];
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › <a href="#/vorgaenge">Vorgänge</a> › Auftrag ${esc(au.nummer || '')}</p>
    <div class="titelzeile"><h1>Auftrag ${esc(au.nummer || '')} <small class="mut">${esc(au.titel || '')}</small></h1></div>
    <div class="seitenlayout auftragsseite"><nav class="seitenmenue" id="au-reiter" aria-label="Reiter des Auftrags">${L.map(([k, n]) => `<a href="#/auftrag/${esc(id)}/${k}" data-reiter="${esc(k)}" class="${k === r.reiter ? 'aktiv' : ''}">${esc(n)}</a>`).join('')}</nav>
    <section class="inhalt" id="au-inhalt"></section></div>`;
  const c = $('#au-inhalt');
  if (ph) return phaseZeichnen(c, au, ph, r.abschnitt, lauf);
  if (r.reiter === 'uebersicht') { const m = await import('./auftragsbuch.js'); if (aktuell(lauf)) m.auftragAnsicht(c, id); return; }
  if (r.reiter === 'termine') return termineZeichnen(c, au, P);
  if (r.reiter === 'plaene') { c.innerHTML = '<h2>Pläne</h2><p class="leer">Pläne der Objekte und Anlagen des Auftrags.</p>'; return; }
  if (r.reiter === 'gesamt') { c.innerHTML = '<h2>Gesamt</h2><div id="au-buch"></div>'; return; }
}

function termineZeichnen(c, au, P) {
  const T = liste('termin', t => t.auftrag === au.id).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || '')));
  c.innerHTML = `<h2>Termine</h2>${T.length ? `<table class="liste" id="au-termine"><thead><tr><th>Datum</th><th>Zweck</th><th>Phase</th></tr></thead><tbody>${T.map(t => { const p = P.find(x => x.id === t.vorgang);
    return `<tr><td>${de(t.datum)}${t.zeit ? ' ' + esc(t.zeit) : ''}</td><td>${esc(t.art || '')}</td><td>${p ? esc(PH.reiterName(p)) : '<span class="mut">ohne Phase</span>'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="leer">Noch keine Termine.</p>'}`;
}

/** Phasenreiter: Phasenkopf (Art, Titel, Datum, Techniker, Status – keine Auftragsdaten), Abschnittsleiste, Abschnitt */
async function phaseZeichnen(c, au, ph, abschnitt, lauf) {
  const z = PH.abschnittZiel(ph.art, abschnitt), basis = `#/auftrag/${au.id}/phase-${ph.id}`, a = hol(ph.anlage);
  c.innerHTML = `<div class="phasenkopf"><h2>${esc(PH.reiterName(ph))} <small class="mut">${esc(ph.titel)}</small></h2>
      <p class="mut">${de(ph.datum)}${ph.techniker ? ' · ' + esc([].concat(ph.techniker).join(', ')) : ''}${a ? ' · ' + esc(F.anlageTitel(a)) : ''} · ${STATUS(ph.status)}</p></div>
    <nav class="unterreiter" id="ph-abschnitte">${PH.ABSCHNITTE[ph.art].map(k => `<a href="${basis}/${k}" data-abschnitt="${k}" class="${k === z.aktiv ? 'aktiv' : ''}">${esc(PH.ABSCHNITT_NAMEN[k])}</a>`).join('')}</nav>
    <div class="phase-inhalt" id="ph-inhalt"></div>`;
  const d = $('#ph-inhalt');
  if (z.ziel === 'vorgang') return vorgangZeichnen(d, ph, z.schritt, lauf);
  d.innerHTML = `<h3>${esc(PH.ABSCHNITT_NAMEN[z.abschnitt])}</h3><p class="leer">Dieser Abschnitt folgt.</p>`;
}

/** Bisherige Vorgangsseite als Abschnitt; deren Schrittlinks (#/ibn/…, #/pruefung/…) leitet app.js in den Phasenreiter um */
async function vorgangZeichnen(d, ph, schritt, lauf) {
  if (ph.quelle === 'einsatz') { const m = await import('./einsatz.js'); if (aktuell(lauf)) m.einsatzAnsicht(d, ph.id); return; }
  const p = hol(ph.id);
  if (F.ibnArt(p.art)) {
    const m = await import('./ibn.js'); if (!aktuell(lauf)) return;
    if (schritt === '__punkte') { const a = hol(p.anlage), L = a ? m.reiter(p, a) : []; schritt = (L.find(x => x[2] === 'Prüfpunkte') || [])[0] || 'kopf'; }
    return m.ibnAnsicht(d, ph.id, schritt);
  }
  const m = await import('./pruefung.js'); if (aktuell(lauf)) m.pruefungAnsicht(d, ph.id, schritt);
}
