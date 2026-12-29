// BMA Servicebuch – zwei vorhandene Kunden von Hand zusammenführen (29.12.2026): Kundenseite › ⋯ und Klärungsliste.
// Auswahl, Feldwahl und Vorschau; die Regeln (was umgehängt wird) stehen rein in klaerung.js (planenKunden).
import { A, $, esc, dialog, mehrzahl, toast, UI } from './kern.js';
import { hol, liste, stapel } from './speicher.js';
import * as F from './fach.js';
import * as KL from './klaerung.js';
import { folgenHtml } from './folgen.js';
import { anwenden } from './importuebernahme.js';

/** Wirkt auf den ganzen Bestand: volle Sicht wie bei der Klärungsliste und Stammdaten-Recht für alles, was umgehängt wird (Kunde, Objekt, Anlage) */
export const darfZusammen = () => F.darf(1) && F.volleSicht() && ['kunde', 'objekt', 'anlage'].every(F.darfStamm);

const FELD = [['name', 'Name'], ['nr', 'Kunden-Nr.'], ['kz', 'Kürzel']], ADR = ['strasse', 'plz', 'ort'];
/** wo die nicht gewählte Angabe beim Kunden stehen bleibt (klaerung.js kundenZusammenOps) */
const VERBLEIB = { name: 'in der Notiz', nr: 'als weitere Nummer', kz: 'in der Notiz', adr: 'als weitere Adresse' };
const t = v => String(v ?? '').trim();
/** Felder, bei denen beide Kunden etwas Verschiedenes haben: [{ k, label, z (bleibender), q (anderer) }] – die Anschrift als Ganzes */
function unterschiede(z, q) {
  const U = FELD.map(([k, label]) => ({ k, label, z: t(z[k]), q: t(q[k]) })); U.push({ k: 'adr', label: 'Anschrift', z: F.anschrift(z), q: F.anschrift(q) });
  return U.filter(x => x.z && x.q && x.z !== x.q);
}
/** Feldwahl für planenKunden: gewählte Felder vom anderen Kunden; eine fehlende Anschrift kommt immer von ihm */
function feldwahl(z, q, vomAnderen) {
  const w = {}, adr = vomAnderen.has('adr') || (!F.anschrift(z) && F.anschrift(q));
  for (const [k] of FELD) if (vomAnderen.has(k)) w['kunde.' + k] = 'rechts';
  if (adr) for (const k of ADR) w['kunde.' + k] = 'rechts';
  return w;
}
const umfang = kid => [mehrzahl(F.objekteVon(kid).length, 'Objekt', 'Objekte'), mehrzahl(F.anlagenVon(kid).length, 'Anlage', 'Anlagen'), mehrzahl(liste('auftrag', a => a.kunde === kid).length, 'eigener Auftrag', 'eigene Aufträge')].join(' · ');

export async function zusammenDialog(a, b) {
  const Z = { ziel: a, vom: new Set() }, { ctx, SPEICHER } = await import('./klaerungsansicht.js');
  const quelle = () => Z.ziel === a ? b : a, plan = () => KL.planenKunden(Z.ziel, quelle(), feldwahl(hol(Z.ziel), hol(quelle()), Z.vom), ctx());
  let P = null;
  const inhalt = () => { const z = hol(Z.ziel), q = hol(quelle()), U = unterschiede(z, q); P = plan();
    return `${U.length ? `<h3>Wie soll der Kunde geführt werden?</h3><p class="mut klein" id="kz-hinweis">So erscheint er in Listen und neuen Protokollen. Die andere Angabe bleibt zusätzlich beim Kunden stehen.</p>${U.map(x => `<div class="kz-feld" role="radiogroup" aria-label="${x.label}"><b>${x.label}</b>${[['z', x.z], ['q', x.q]].map(([s, v]) => `<button type="button" class="b schalter" data-kz="${x.k}" data-s="${s}" aria-checked="${(s === 'q') === Z.vom.has(x.k)}" role="radio"><span>${esc(v)}<small>${(s === 'q') === Z.vom.has(x.k) ? 'gilt künftig' : 'bleibt ' + VERBLEIB[x.k]}</small></span></button>`).join('')}</div>`).join('')}` : ''}
      <h3>Das passiert</h3>${P.ok ? folgenHtml([...P.zeilen, ['achtung', 'Endgültig', 'Das Zusammenführen lässt sich nicht rückgängig machen']], 'kz-passiert') : `<p class="hinweis">${esc(P.fehler)}</p>`}`; };
  const karte = id => { const k = hol(id); return `<label class="kz-karte"><input type="radio" name="kz-ziel" value="${esc(id)}" ${id === Z.ziel ? 'checked' : ''}><span><b>${esc(k.name || '–')}</b><small>${esc([k.nr, F.anschrift(k)].filter(Boolean).join(' · ') || 'ohne Nummer und Anschrift')}</small><small>${esc(umfang(id))}</small></span></label>`; };
  const r = await dialog('Kunden zusammenführen', `<fieldset class="kz-karten"><legend>Welcher Kunde bleibt?</legend>${karte(a)}${karte(b)}</fieldset><div id="kz-inhalt">${inhalt()}</div>`, {
    breit: true, okText: 'Zusammenführen', gefahr: true,
    beiOk: d => {
      if (!P.ok) throw new Error(P.fehler);
      const e = stapel(() => anwenden(P.ops, SPEICHER, { stand: P.stand }));   // genau die gezeigte Vorschau; seitdem geänderte Daten → Fehler, neue Vorschau
      if (!e.ok) { if (hol(a) && hol(b)) $('#kz-inhalt', d).innerHTML = inhalt(); throw new Error(e.fehler); }
    }
  }, d => {
    d.addEventListener('change', e => { if (e.target.name !== 'kz-ziel') return; Z.ziel = e.target.value; Z.vom.clear(); $('#kz-inhalt', d).innerHTML = inhalt(); });
    d.addEventListener('click', e => { const s = e.target.closest('[data-kz]'); if (!s) return; const { kz, s: seite } = s.dataset;
      if (seite === 'q') Z.vom.add(kz); else Z.vom.delete(kz);
      $('#kz-inhalt', d).innerHTML = inhalt(); $(`[data-kz="${kz}"][data-s="${seite}"]`, d)?.focus(); });
  });
  if (!r) return null;
  toast(`Zusammengeführt in „${hol(Z.ziel)?.name || ''}“.`);
  return Z.ziel;
}
/** Kundenseite: data-id = dieser Kunde; Klärungsliste: beide Kunden wählen */
A.kundeZusammen = async el => {
  if (!darfZusammen()) { toast(`Zusammenführen braucht das Recht, Kunden-, Objekt- und Anlagendaten zu ändern. ${F.NUR_VOLLE_SICHT}`, 'fehler'); return; }
  const { waehle } = await import('./suchwahl.js'), weg = liste('kunde', k => !F.kundeWaehlbar(k)).map(k => k.id);
  const a = el.dataset.id || await waehle('kunde', { titel: 'Erster Kunde', aus: weg, neu: false, auchOhne: true }); if (!a || !hol(a)) return;
  const b = await waehle('kunde', { titel: `„${hol(a).name || '–'}“ zusammenführen mit …`, aus: [a, ...weg], neu: false, auchOhne: true, vorne: KL.aehnlicheKunden(a, liste('kunde')) }); if (!b) return;
  const ziel = await zusammenDialog(a, b); if (!ziel) return;
  const h = '#/kunde/' + ziel; if (location.hash === h) UI.neuZeichnen(); else location.hash = h;
};
