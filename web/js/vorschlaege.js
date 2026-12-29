// BMA Servicebuch – Änderungsvorschläge zu Kunden-, Objekt- und Anlagendaten (21.12.2026): speichern als Vorschlag, Liste unter
// Vorgänge › Änderungsvorschläge, Hinweis an Kunde, Objekt und Anlage, Übernehmen und Ablehnen. Regeln: web/js/stammvorschlag.js, Server: stammvorschlag_pruefen.
import { A, UI, esc, escz, de, dialog, frage, toast, jetztIso, sortDe } from './kern.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as SV from './stammvorschlag.js';

/** Bezeichnungen der Felder aus Felddefinitionen ([schlüssel, bezeichnung, …]) – sie stehen im Vorschlag, damit die Liste ohne die Dialoge lesbar ist */
export const namenAus = (...listen) => Object.fromEntries(listen.flat().filter(f => Array.isArray(f) && f[0]).map(f => [f[0], String(f[1]).replace(/\s*\(.*\)$/, '')]));

const zielTitel = v => { const x = hol(v.ziel); return x ? (v.ziel_art === 'anlage' ? F.anlageTitel(x) : x.name || v.titel) : v.titel || v.ziel; };
const zielLink = v => `#/${v.ziel_art}/${v.ziel}`;

/** Stammdaten speichern: mit eigenem Recht direkt, sonst als Vorschlag. Rückgabe 'gespeichert', 'vorschlag' oder '' (nichts geändert). */
export function stammSpeichern(art, id, neu, { namen = {}, titel = '' } = {}) {
  if (!F.nurVorschlag(art)) { speichere(art, id, neu); return 'gespeichert'; }
  const v = SV.vorschlag(art, id, hol(id), neu, { von: S.benutzer?.name || '', datum: jetztIso(), titel: titel || zielTitel({ ziel: id, ziel_art: art }) });
  if (!v) { toast('Nichts geändert.'); return ''; }
  v.namen = Object.fromEntries(Object.keys(v.felder).map(k => [k, namen[k] || k]));
  speichere('stammvorschlag', null, v);
  toast('Änderung vorgeschlagen. Sie gilt, sobald sie bestätigt ist.');
  return 'vorschlag';
}
/** Zusatz für Bearbeiten-Dialoge, wenn nur ein Vorschlag entsteht */
export const vorschlagTitel = (art, t) => F.nurVorschlag(art) ? `${t} – Änderung vorschlagen` : t;
export const vorschlagHinweisDialog = art => F.nurVorschlag(art) ? '<p class="hinweis klein sv-dialoghinweis">Deine Änderung wird als Vorschlag gespeichert und gilt erst, wenn sie bestätigt ist.</p>' : '';

/** Hinweis an Kunde, Objekt oder Anlage: offene Vorschläge zu diesen Einträgen */
export function hinweisHtml(...ids) {
  const I = new Set(ids.filter(Boolean)), n = SV.offen(liste('stammvorschlag')).filter(v => I.has(v.ziel)).length;
  return n ? `<p class="hinweis sv-hinweis">⚑ ${n === 1 ? 'Ein offener Änderungsvorschlag' : `${n} offene Änderungsvorschläge`} zu diesen Daten – <a href="#/vorgaenge/vorschlaege">ansehen</a></p>` : '';
}
/** Zähler am Reiter: offene Vorschläge, die ich bestätigen darf */
export const offeneFuerMich = () => SV.offen(liste('stammvorschlag')).filter(v => F.darfStamm(v.ziel_art)).length;

const SVF = { filter: 'offen' };
/** Vorgänge › Änderungsvorschläge */
export function ansicht(el, kopf) {
  const alle = liste('stammvorschlag', v => !v.geloescht).sort((a, b) => sortDe(b.datum, a.datum));
  const L = SVF.filter === 'offen' ? SV.offen(alle) : alle;
  const zeile = v => {
    const darf = v.status === 'offen' && F.darfStamm(v.ziel_art), eigen = v.status === 'offen' && v.von === S.benutzer?.name && !darf;
    const ae = Object.entries(v.felder || {}).map(([k, w]) => `<span class="sv-feld"><b>${esc(v.namen?.[k] || k)}:</b> <s class="mut">${esc(SV.wertText(v.alt?.[k]))}</s> → ${esc(SV.wertText(w))}</span>`).join('<br>');
    return `<li data-sv="${esc(v.id)}"><span><b><a href="${zielLink(v)}">${esc(SV.ZIEL[v.ziel_art] || '')} ${esc(zielTitel(v))}</a></b> <small class="mut">von ${esc(v.von || '?')}, ${de(String(v.datum || '').slice(0, 10))}</small>
      ${v.status !== 'offen' ? ` <span class="marke ${v.status === 'angenommen' ? 'gruen' : 'grau'}">${SV.STATUS[v.status] || esc(v.status)}</span>${v.durch ? ` <small class="mut">durch ${esc(v.durch)}</small>` : ''}` : ''}
<br><span class="klein sv-aenderungen">${ae}</span>${v.kommentar ? '<br>' : ''}${v.kommentar ? `<small>„${escz(v.kommentar)}“</small>` : ''}${v.antwort ? `<br><small class="mut">Antwort: ${escz(v.antwort)}</small>` : ''}</span>
      <span class="knopfreihe">${darf ? `<button class="b mini primaer" data-a="svAnnehmen" data-id="${esc(v.id)}">Übernehmen</button><button class="b mini" data-a="svAblehnen" data-id="${esc(v.id)}">Ablehnen</button>` : ''}${eigen ? `<button class="b mini" data-a="svZurueck" data-id="${esc(v.id)}">Zurückziehen</button>` : ''}</span></li>`;
  };
  el.innerHTML = `${kopf}<div class="werkzeug"><select data-c="svFilter" aria-label="Filter">${[['offen', 'Offene'], ['alle', 'Alle']].map(([k, t]) => `<option value="${k}" ${SVF.filter === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <p class="mut klein">Wer Kunden-, Objekt- oder Anlagendaten nicht selbst ändern darf, schlägt die Änderung vor; übernommen wird sie von jemandem mit dem Recht dazu.</p>
    ${L.length ? `<ul class="knopfspalte" id="sv-liste">${L.map(zeile).join('')}</ul>` : `<p class="leer">${SVF.filter === 'offen' ? 'Keine offenen Änderungsvorschläge.' : 'Keine Änderungsvorschläge.'}</p>`}`;
}
A.svFilter = el => { SVF.filter = el.value; UI.neuZeichnen(); };

A.svAnnehmen = async el => {
  const v = hol(el.dataset.id), ziel = v && hol(v.ziel);
  if (!v || !ziel) { toast('Der Eintrag zum Vorschlag fehlt auf diesem Gerät.', 'fehler'); return; }
  const ueb = SV.ueberholt(v, ziel);
  let aus = [];
  if (ueb.length) {
    const r = await dialog('Vorschlag übernehmen', `<p>Seit dem Vorschlag wurde ${ueb.length === 1 ? 'ein Feld' : 'einiges'} schon anders geändert:</p><ul class="schlicht">${ueb.map(k => `<li><b>${esc(v.namen?.[k] || k)}:</b> jetzt ${esc(SV.wertText(ziel[k]))}, vorgeschlagen ${esc(SV.wertText(v.felder[k]))}</li>`).join('')}</ul>`,
      { knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button><button class="b" value="rest">Nur die übrigen Felder</button><button class="b primaer" value="alle">Alles übernehmen</button>' });
    if (!r) return;
    if (r === 'rest') aus = ueb;
  } else if (!await frage('Vorschlag übernehmen', `Die vorgeschlagene Änderung an „${zielTitel(v)}“ übernehmen?`, 'Übernehmen')) return;
  const f = SV.uebernahme(v, aus);
  if (Object.keys(f).length) speichere(v.ziel_art, v.ziel, f);
  speichere('stammvorschlag', v.id, { status: 'angenommen', durch: S.benutzer?.name || '', erledigt: jetztIso(), ...(aus.length ? { antwort: `ohne ${aus.map(k => v.namen?.[k] || k).join(', ')}` } : {}) });
  toast('Übernommen.'); UI.neuZeichnen();
};
A.svAblehnen = async el => {
  const v = hol(el.dataset.id); if (!v) return;
  let grund = '';
  const ok = await dialog('Vorschlag ablehnen', `<label class="feld"><span>Grund (optional, sieht der Vorschlagende)</span><input id="sv-grund" maxlength="300"></label>`,
    { beiOk: d => { grund = d.querySelector('#sv-grund').value.trim(); } });
  if (!ok) return;
  speichere('stammvorschlag', v.id, { status: 'abgelehnt', antwort: grund, durch: S.benutzer?.name || '', erledigt: jetztIso() }); UI.neuZeichnen();
};
A.svZurueck = async el => {
  if (!await frage('Vorschlag zurückziehen', 'Deinen Vorschlag zurückziehen?', 'Zurückziehen')) return;
  speichere('stammvorschlag', el.dataset.id, { status: 'zurueckgezogen', erledigt: jetztIso() }); UI.neuZeichnen();
};
