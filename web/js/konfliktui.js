// BMA Servicebuch – Marke „⚠“ an Feldern mit offenem Konflikt (21.12.2026): Laden der Konflikte, Kopfmarke der Datensatzseiten, Popup.
// Wer den Datensatz sieht, sieht die Marke (Server: /api/konflikte?marken=1 ab Techniker); Übernehmen und Erledigen bleiben ab Projektleiter.
import { A, UI, $, esc, de, dialog, konflikteSetzen, konflikteHol } from './kern.js';
import { S, hol, api, NACH_ABGLEICH } from './speicher.js';
import * as F from './fach.js';
import { feldLesbar } from './abschluss.js';
import { konflikteJeDatensatz, kopfMarkeHtml, wertText } from './konfliktmarke.js';

let zuletzt = 0, stand = '';

/** Offene Konflikte holen (höchstens alle 30 s, sofort mit immer); ohne Verbindung bleibt die letzte Liste. Neu zeichnen, wenn sich etwas geändert hat. */
export async function konflikteLaden(immer = false) {
  if (!S.token || !S.benutzer || !F.darf(1)) { if (stand) { stand = ''; konflikteSetzen(new Map()); } return; }
  if (!immer && Date.now() - zuletzt < 30000) return;
  zuletzt = Date.now();
  let x; try { x = await api('konflikte?marken=1'); } catch (e) { return; }
  const neu = JSON.stringify((x.liste || []).map(z => z.id));
  konflikteSetzen(konflikteJeDatensatz(x.liste || []));
  if (neu !== stand) { stand = neu; UI.neuZeichnen(); }
}
NACH_ABGLEICH.push(() => konflikteLaden());

/** Kopfmarke „⚠ n gleichzeitige Änderungen“ hinter die erste Überschrift der Seite setzen (Datensätze ids) */
export function kopfMarkeEinsetzen(el, ids) {
  const h = el && $('h1', el); if (!h || h.querySelector('.kf-kopf')) return;
  const m = konflikteHol(), html = [...new Set(ids.filter(Boolean))].map(id => kopfMarkeHtml(id, m, esc)).join('');
  if (html) h.insertAdjacentHTML('beforeend', html);
}

const titel = ds => { const r = hol(ds); if (!r) return ''; return r.name || r.titel || r.bezeichnung || r.nummer || ''; };
A.kfMarke = async el => {
  const ds = el.dataset.ds, feld = el.dataset.feld, f = konflikteHol().get(ds); if (!f) return;
  const L = feld ? f.get(feld) || [] : [...f.values()].flat();
  const darf = F.darf(2), da = !!hol(ds);
  const knopf = z => darf ? `<p class="knopfreihe">${da && z.feld !== 'weg' ? `<button type="button" class="b mini" data-a="kfMarkeTun" data-tun="uebernehmen" data-z='${esc(JSON.stringify(z))}'>Verworfenen übernehmen</button> ` : ''}<button type="button" class="b mini" data-a="kfMarkeTun" data-tun="erledigt" data-id="${z.id}">Erledigt</button></p>` : '';
  const inhalt = `<p class="mut">${esc(titel(ds))}${da ? '' : ' (nicht mehr vorhanden)'}: Zwei Geräte haben gleichzeitig geändert; gespeichert ist der behaltene Wert.</p>
    <ul class="kf-liste">${L.map(z => `<li><b>${esc(feldLesbar(z.feld))}</b> <span class="mut klein">${esc(de(z.zeit))} · ${esc(z.von || '?')}</span>
      <div class="kf-werte"><span class="mut">Verworfen</span><span>${esc(wertText(z.verworfen))}</span><span class="mut">Behalten</span><span>${esc(wertText(z.behalten))}</span></div>${knopf(z)}</li>`).join('')}</ul>
    ${darf ? '<p><a href="#/einstellungen/konflikte" data-zu>Alle gleichzeitigen Änderungen</a></p>' : ''}`;
  await dialog(L.length === 1 ? 'Gleichzeitige Änderung' : `${L.length} gleichzeitige Änderungen`, inhalt, { knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' });
};
/** Knöpfe im Popup: Popup schließen, dann wie unter Einstellungen › Geräte & Abgleich › Gleichzeitige Änderungen, danach die Marken neu laden */
A.kfMarkeTun = async el => {
  el.closest('dialog')?._fertig?.(null);
  if (el.dataset.tun === 'uebernehmen') await A.kfUebernehmen(el); else await A.kfErledigt(el);
  await konflikteLaden(true);
};
