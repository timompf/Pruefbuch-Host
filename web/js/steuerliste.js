// BMA Servicebuch – Übersicht der Steuergruppen (Vorgabe Timon 29.12.2026): je Gruppe eine Zeile mit Nummer, Art, Auslöser, Ausgang und letzter Prüfung bzw. Stand,
// geordnet nach Art. Ein Klick klappt die Einzelheiten auf; „Bearbeiten“ ist ein Knopf darin. Gemeinsam für Anlagentechnik und Vorgang.
import { A, $, $$, esc, de, heute } from './kern.js';
import * as F from './fach.js';
import * as SA from './steuerarten.js';
import { zeileHtml, kopfzeileHtml, datenHtml, wert, text } from './eintragsliste.js';

const SICHT = { key: '', text: '', fehlt: false };
const MIT_SUCHE = 10;                       // ab so vielen Steuergruppen gibt es die Suche

/** Ausgelöst durch: Steuermatrix, sonst Text, bei Übertragungen die Meldung selbst */
const ausgeloest = (s, kf) => kf || String(s.durch || '').trim() || SA.MELDUNG[SA.artVon(s)] || (s.meldungen || []).join(', ');
/** letzte Prüfung und funktionale Kette je Steuergruppe aus den abgeschlossenen Prüfungen: Map id → { datum, e, kette } */
export function steuerStand(aid) {
  const M = new Map();
  for (const p of F.pruefungenVon(aid)) { if (!F.gueltig(p)) continue; const datum = p.datum || p.tage?.[0] || '';
    for (const [id, e] of Object.entries(p.steuer || {})) { const x = M.get(id) || { datum: '', e: '', kette: '' }; if (!e) continue;
      if (e.e && datum > x.datum) { x.datum = datum; x.e = e.e; } if (e.kette && datum > x.kette) x.kette = datum; M.set(id, x); } }
  return M;
}
const ketteFaellig = d => !d || d < `${+heute().slice(0, 4) - 3}${heute().slice(4)}`;
const pruefText = st => st?.datum ? `<span class="${F.KAT.mangelstatus.includes(st.e) ? 'rot' : ''}">${esc(st.e)}</span> <small class="mut">${de(st.datum)}</small>` : '<span class="mut">noch keine</span>';

function einzelheiten(s, o, kf) {
  const st = o.stand?.get(s.id), ue = (o.ue || []).find(u => u.id === s.ue), E = F.steuerEinheiten(s).filter(x => x.ort), art = SA.artVon(s);
  // was schon in der Zeile steht (Nummer, Auslöser, Ausgang), wird nicht wiederholt
  const kette = `<span class="${ketteFaellig(st?.kette) ? 'rot' : ''}">${st?.kette ? 'zuletzt ' + de(st.kette) : 'noch nie geprüft'}${ketteFaellig(st?.kette) ? ' · fällig' : ''}</span>`;
  const D = [['Zentrale', s.znr && (o.mehrere || s.znr !== '1') ? s.znr : ''], ['Auslösung laut Eintrag', kf && s.durch && s.durch !== kf ? s.durch : ''], ['Am Feuerwehr-Bedienfeld abschaltbar', s.fbf],
    ['Strom je Ausgang', s.strom ? `${s.strom} mA` : ''], ['Anschluss', s.anschluss], ['Rückmeldung an die Zentrale', s.rueck],
    ['Übertragungseinrichtung', ue ? ue.bez || ue.typ : ''], ['Übertragene Meldungen', art === SA.UE_ALLGEMEIN ? (s.meldungen || []).join(', ') : ''], ['Meldung geht an', s.ziel], ['Zuständige Fachfirma', s.firma], ['Bemerkungen', s.bem]].map(([k, v]) => [k, text(v)]);
  return `${datenHtml([...D, ['Funktionale Kette', o.stand ? kette : '']])}
    ${E.length ? `<div class="sl-orte"><b>Orte</b><ul class="schlicht">${E.map(x => `<li>${E.length > 1 || x.n > 1 ? `${x.n}: ` : ''}${esc(x.ort)}</li>`).join('')}</ul></div>` : ''}
    <div class="knopfreihe sl-knoepfe">${o.knoepfe ? o.knoepfe(s) : ''}</div>`;
}
/** Übersicht als HTML. L: Steuergruppen; o = { key (Kennung der Liste), kf: s → Kurzfassung der Steuermatrix, stand: Map (steuerStand) oder null, marke: s → Stand-Marke (Vorgang),
 *  bearb: s → Knopf „Bearbeiten“ der Zeile, knoepfe: s → Knöpfe in den Einzelheiten, ue: Übertragungseinrichtungen, mehrere: mehrere Zentralen, attr: weitere Attribute } */
export function steuerListeHtml(L, o) {
  if (SICHT.key !== o.key) Object.assign(SICHT, { key: o.key, text: '', fehlt: false });
  const Z = L.map((s, i) => { const kf = o.kf ? o.kf(s) : '', fehlt = s.entfernen ? [] : SA.fehlt(s, !!ausgeloest(s, kf)); return { s, i, kf, fehlt, g: SA.gruppeVon(s) }; });
  const N = Z.filter(z => z.fehlt.length).length; if (!N) SICHT.fehlt = false; if (L.length < MIT_SUCHE) SICHT.text = '';
  const namen = [...SA.GRUPPEN.map(g => g.name), 'Eigene Arten'], letzte = o.stand ? 'Letzte Prüfung' : 'Stand';
  const nrWert = z => parseInt(SA.nrVon(z.s), 10) || Infinity, ord = (x, y) => (nrWert(x) - nrWert(y) || 0) || x.i - y.i;
  const such = z => [z.s.nr, z.s.gruppe, SA.artVon(z.s), ausgeloest(z.s, z.kf), SA.ausgangText(z.s), z.s.anschluss, z.s.orte].filter(Boolean).join(' ').toLowerCase(), sieht = z => sichtbar(z.fehlt.length, such(z));
  const zeile = z => { const { s, kf, fehlt } = z, st = o.stand?.get(s.id), nr = SA.nrVon(s), name = SA.nameVon(s), art = SA.artVon(s);
    return zeileHtml({ k: `${o.key}|steuer|${s.id ?? z.i}`, did: `sl-d-${z.i}`, id: s.id, klasse: s.entfernen ? 'sl-weg' : '', attr: `${sieht(z) ? '' : 'hidden '}data-fehlt="${fehlt.length ? 1 : ''}" data-such="${esc(such(z))}"`,
      titel: `${nr ? `<span class="sl-nr"><span class="nur-vorlesen">Nummer </span>${esc(nr)}</span> ` : ''}${esc(name)}`, unter: esc([art === name ? '' : art, +s.anz > 1 ? `${s.anz}×` : ''].filter(Boolean).join(' · ')),
      zellen: [['Ausgelöst durch', wert(ausgeloest(s, kf))], ['Ausgang', wert(SA.ausgangText(s))], [letzte, o.stand ? pruefText(st) : o.marke ? o.marke(s) : '']], mehr: einzelheiten(s, o, kf), bearb: o.bearb ? o.bearb(s) : '' }); };
  const werkzeug = N || L.length >= MIT_SUCHE ? `<div class="werkzeug sl-werkzeug">${L.length >= MIT_SUCHE ? `<input type="search" id="sl-suche" data-i="slSuche" value="${esc(SICHT.text)}" placeholder="Nummer, Name, Art, Ort …" aria-label="Steuergruppen suchen">` : ''}
    ${N ? `<button type="button" class="b schalter" data-a="slFehlt" aria-pressed="${SICHT.fehlt}">Angaben fehlen (${N})</button>` : ''}</div>` : '';
  return `<div class="sl" id="sg-uebersicht" data-liste="steuer">${werkzeug}${kopfzeileHtml('Steuergruppe', ['Ausgelöst durch', 'Ausgang', letzte])}
    ${namen.map(n => [n, Z.filter(z => z.g === n).sort(ord)]).filter(([, G]) => G.length).map(([n, G]) => `<section class="sl-gruppe"${G.some(sieht) ? '' : ' hidden'}><h3>${esc(n)} <small class="mut">${G.length}</small></h3><ul class="sl-liste">${G.map(zeile).join('')}</ul></section>`).join('')}
    <p class="leer" id="sl-nichts" role="status"${!L.length || Z.some(sieht) ? ' hidden' : ''}>Keine Steuergruppe passt zur Suche.</p></div>`;
}
const sichtbar = (fehlt, text) => (!SICHT.fehlt || !!fehlt) && SICHT.text.trim().toLowerCase().split(/\s+/).every(w => text.includes(w));
/** Suche und „Angaben fehlen“ anwenden, ohne neu zu zeichnen */
function filtern() {
  const l = $('#sg-uebersicht'); if (!l) return; let n = 0;
  for (const z of $$('.sl-zeile', l)) { z.hidden = !sichtbar(z.dataset.fehlt, z.dataset.such); if (!z.hidden) n++; }
  for (const g of $$('.sl-gruppe', l)) g.hidden = !$$('.sl-zeile', g).some(z => !z.hidden);
  const k = $('.sl-kopfzeile', l), t = $('#sl-nichts', l); k.hidden = !n; t.hidden = !!n; t.textContent = n ? '' : 'Keine Steuergruppe passt zur Suche.';
}
A.slSuche = el => { SICHT.text = el.value; filtern(); };
A.slFehlt = el => { SICHT.fehlt = !SICHT.fehlt; el.setAttribute('aria-pressed', SICHT.fehlt); filtern(); };
