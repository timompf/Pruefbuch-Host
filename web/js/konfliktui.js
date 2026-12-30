// BMA Servicebuch – Marke „⚠“ an Feldern mit offenem Konflikt (21.12.2026): Laden der Konflikte, Kopfmarke der Datensatzseiten, Popup.
// Wer den Datensatz sieht, sieht die Marke (Server: /api/konflikte?marken=1 ab Techniker); Übernehmen und Erledigen bleiben ab Projektleiter.
import { A, UI, $, esc, de, dialog, konflikteSetzen, konflikteHol } from './kern.js';
import { S, hol, api, NACH_ABGLEICH } from './speicher.js';
import * as F from './fach.js';
import { feldLesbar } from './abschluss.js';
import { konflikteJeDatensatz, kopfMarkeHtml } from './konfliktmarke.js';
import { ungespeichert } from './ungespeichert.js';

let zuletzt = 0, stand = '';

/** Offene Konflikte holen (höchstens alle 30 s, sofort mit immer); ohne Verbindung bleibt die letzte Liste. Neu zeichnen, wenn sich etwas geändert hat. */
export async function konflikteLaden(immer = false) {
  if (!S.token || !S.benutzer || !F.darf(1)) { if (stand) { stand = ''; konflikteSetzen(new Map()); } return; }
  if (!immer && Date.now() - zuletzt < 30000) return;
  zuletzt = Date.now();
  let x; try { x = await api('konflikte?marken=1'); } catch (e) { return; }
  const neu = JSON.stringify((x.liste || []).map(z => z.id));
  konflikteSetzen(konflikteJeDatensatz(x.liste || []));
  if (neu !== stand) { stand = neu; if (!ungespeichert()) UI.neuZeichnen(); }
}
NACH_ABGLEICH.push(() => konflikteLaden());

/** Kopfmarke „⚠ n gleichzeitige Änderungen“ hinter die erste Überschrift der Seite setzen (Datensätze ids) */
export function kopfMarkeEinsetzen(el, ids) {
  const h = el && $('h1', el); if (!h || h.querySelector('.kf-kopf')) return;
  const m = konflikteHol(), html = [...new Set(ids.filter(Boolean))].map(id => kopfMarkeHtml(id, m, esc)).join('');
  if (html) h.insertAdjacentHTML('beforeend', html);
}

const ART = { kunde: 'Kunde', objekt: 'Objekt', anlage: 'Anlage', pruefung: 'Prüfung', einsatz: 'Einsatz', auftrag: 'Auftrag', termin: 'Termin', mangel: 'Mangel', person: 'Techniker', notiz: 'Notiz', ibn: 'Inbetriebnahme', dokument: 'Dokument', datei: 'Datei', einstellung: 'Einstellung' };
export const artLesbar = a => ART[a] || String(a || '');
/** Wert eines Konflikts (JSON-Text) in Worten: ja/nein, Datum, Name statt Kennung, Einträge einer Liste, „Feld: Wert“ */
export function wertLesbar(j, feld = '', max = 160) {
  let v; try { v = JSON.parse(j); } catch (e) { v = String(j ?? ''); }
  const w = (x, tief) => {
    if (x === null || x === undefined || x === '' || (Array.isArray(x) && !x.length)) return '(leer)';
    if (typeof x === 'boolean') return x ? 'ja' : 'nein';
    if (typeof x === 'number') return String(x).replace('.', ',');
    if (typeof x === 'string') return /^\d{4}-\d\d-\d\d(T|$)/.test(x) ? de(x) : (/^\S{2,40}$/.test(x) && titel(x)) || x;
    if (Array.isArray(x)) return x.some(y => y && typeof y === 'object') ? x.length === 1 ? '1 Eintrag' : `${x.length} Einträge` : x.map(y => w(y, 1)).join(', ');
    const E = Object.entries(x).filter(([k]) => k !== 'id' && !k.startsWith('_')); return tief ? `${E.length} Angaben` : E.map(([k, y]) => `${feldLesbar(k)}: ${w(y, 1)}`).join(' · ') || '(leer)';
  };
  // Ergebnisse einer Meldegruppe ({ Nr.: { e: Ergebnis, bem } }): „Melder 2: geprüft“
  const melder = /^m_/.test(feld) && v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).map(([n, m]) => `Melder ${n}: ${F.ERGEBNIS_MELDER[m?.e] || m?.e || 'offen'}${m?.bem ? ` (${m.bem})` : ''}`).join(' · ');
  const t = melder || w(v, 0); return t.length > max ? t.slice(0, max - 1) + '…' : t;
}
const titel = ds => { const r = hol(ds); if (!r) return ''; return r.name || r.titel || r.bezeichnung || r.nummer || ''; };
A.kfMarke = async el => {
  const ds = el.dataset.ds, feld = el.dataset.feld, f = konflikteHol().get(ds); if (!f) return;
  const L = feld ? f.get(feld) || [] : [...f.values()].flat();
  const darf = F.darf(2), da = !!hol(ds);
  const knopf = z => darf ? `<p class="knopfreihe">${da && z.feld !== 'weg' ? `<button type="button" class="b mini" data-a="kfMarkeTun" data-tun="uebernehmen" data-z='${esc(JSON.stringify(z))}'>Verworfenen übernehmen</button> ` : ''}<button type="button" class="b mini" data-a="kfMarkeTun" data-tun="erledigt" data-id="${z.id}">Erledigt</button></p>` : '';
  const inhalt = `<p class="mut">${esc(titel(ds))}${da ? '' : ' (nicht mehr vorhanden)'}: ${L.every(z => /\(nicht übernommen: /.test(z.von || '')) ? 'Der Server hat die Änderung abgelehnt' : 'Zwei Geräte haben gleichzeitig geändert'}; gespeichert ist der behaltene Wert.</p>
    <ul class="kf-liste">${L.map(z => `<li><b>${esc(feldLesbar(z.feld))}</b> <span class="mut klein">${esc(de(z.zeit))} · ${esc(z.von || '?')}</span>
      <div class="kf-werte"><span class="mut">Verworfen</span><span>${esc(wertLesbar(z.verworfen, z.feld))}</span><span class="mut">Behalten</span><span>${esc(wertLesbar(z.behalten, z.feld))}</span></div>${knopf(z)}</li>`).join('')}</ul>
    ${darf ? '<p><a href="#/einstellungen/konflikte" data-zu>Alle gleichzeitigen Änderungen</a></p>' : ''}`;
  await dialog(L.length === 1 ? 'Gleichzeitige Änderung' : `${L.length} gleichzeitige Änderungen`, inhalt, { knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' });
};
/** Knöpfe im Popup: Popup schließen, dann wie unter Einstellungen › Geräte & Abgleich › Konflikte, danach die Marken neu laden */
A.kfMarkeTun = async el => {
  el.closest('dialog')?._fertig?.(null);
  if (el.dataset.tun === 'uebernehmen') await A.kfUebernehmen(el); else await A.kfErledigt(el);
  await konflikteLaden(true);
};
