// BMA Servicebuch – Einstellungen › Server & Sicherung › Serverprotokoll (30.12.2026): wer am Server wann was verwaltet hat.
// Entwurf: docs/superpowers/specs/2026-12-30-serverprotokoll-design.md. Die Liste liegt nur am Server (lib/protokoll.py).
import { A, $, esc, de, dialog, frage, toast, herunterladen } from './kern.js';
import { api } from './speicher.js';
import * as F from './fach.js';
import { ZEILEN, suchwort, tippen, mehrZeilen, neueZahl } from './suche.js';
import { anleitungLink } from './wiki.js';

const ZEITRAUM = [[0, 'heute'], [6, 'letzte 7 Tage'], [29, 'letzte 30 Tage'], [89, 'letzte 90 Tage'], [364, 'letztes Jahr'], ['', 'alles']];
const FARBE = { anmeldung: 'blau', konten: 'lila', geraete: 'gruen', einstellungen: 'gelb', import: 'dunkel', server: 'dunkel' };
const Z = { tage: 29, bereich: '', person: '', suche: '', max: ZEILEN };
let letzte = null, lauf = 0;

const option = (w, t, akt) => `<option value="${esc(w)}" ${String(w) === String(akt) ? 'selected' : ''}>${esc(t)}</option>`;
const tagVor = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const abfrage = mehr => Object.entries({ von: Z.tage === '' ? '' : tagVor(Z.tage), bereich: Z.bereich, person: Z.person, suche: suchwort(Z.suche), ...mehr }).filter(([, v]) => v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
const fristText = t => t % 365 ? `${t} Tage` : t === 365 ? '1 Jahr' : `${t / 365} Jahre`;

function aenderungen(L) {
  if (!L.length) return '';
  const vorher = L.some(x => x[1]);
  return `<table class="spr-aend"><thead><tr><th scope="col"><span class="nur-vorlesen">Angabe</span></th>${vorher ? '<th scope="col">vorher</th><th scope="col">nachher</th>' : '<th scope="col"><span class="nur-vorlesen">Wert</span></th>'}</tr></thead><tbody>${L.map(([n, a, b]) => `<tr><th scope="row">${esc(n)}</th>${vorher ? `<td>${esc(a) || '–'}</td>` : ''}<td>${esc(b)}</td></tr>`).join('')}</tbody></table>`;
}
function eintrag(e, B) {
  const fehl = e.aktion.includes('fehlgeschlagen'), getippt = e.bereich === 'anmeldung' && fehl, [tag, uhr] = de(e.zeit).split(' ');
  const titel = getippt ? e.aktion + (e.anzahl > 1 ? `, ${e.anzahl}-mal bis ${de(e.bis).split(' ')[1]} Uhr` : '') : e.aktion + (e.ziel ? `: ${e.ziel}` : '');
  const unter = getippt ? [`eingegeben: „${e.wer}“`, e.ziel, e.adresse] : [e.wer, e.adresse];
  return `<li><span class="spr-zeit"><b>${esc(tag)}</b> ${esc(uhr || '')}</span><span class="spr-bereich"><span class="marke nowrap ${fehl ? 'rot' : FARBE[e.bereich] || 'dunkel'}">${esc(B[e.bereich] || e.bereich)}</span></span>
    <div class="spr-text"><b>${esc(titel)}</b><small>${esc(unter.filter(Boolean).join(' · '))}</small>${aenderungen(e.aend)}</div></li>`;
}

async function laden() {
  const nr = ++lauf, ziel = $('#spr-liste'); if (!ziel) return;
  ziel.setAttribute('aria-busy', 'true');
  let x; try { x = await api('protokoll?' + abfrage({ max: Z.max === Infinity ? 50000 : Z.max })); } catch (e) {
    if (nr === lauf && ziel.isConnected) { ziel.removeAttribute('aria-busy'); $('#spr-zahl').textContent = ''; ziel.innerHTML = `<p class="hinweis">${esc(e.message)}</p>`; } return; }
  if (nr !== lauf || !ziel.isConnected) return;      // inzwischen anders gefiltert oder die Seite verlassen
  letzte = x; ziel.removeAttribute('aria-busy'); zeichnen(x);
}
function zeichnen(x) {
  const ziel = $('#spr-liste');
  const p = $('#spr-person'), namen = Z.person && !x.personen.includes(Z.person) ? [Z.person, ...x.personen] : x.personen;
  if (document.activeElement !== p) p.innerHTML = option('', 'alle Personen', Z.person) + namen.map(n => option(n, n, Z.person)).join('');
  $('#spr-zahl').textContent = x.gesamt ? `${x.gesamt.toLocaleString('de-DE')} ${x.gesamt === 1 ? 'Eintrag' : 'Einträge'}, neueste zuerst` : '';
  ziel.innerHTML = x.gesamt ? `<ul class="spr">${x.eintraege.map(e => eintrag(e, x.bereiche)).join('')}</ul>${mehrZeilen(x.gesamt, x.eintraege.length, 'sprMehr', 'Einträgen')}` : '<p class="leer">Kein Eintrag passt zur Auswahl.</p>';
}

export async function serverprotokollAnsicht(c) {
  const B = letzte?.bereiche || { anmeldung: 'Anmeldung', konten: 'Konten & Rechte', geraete: 'Geräte', einstellungen: 'Einstellungen', import: 'Import & Löschen', server: 'Server' };
  c.innerHTML = `<div class="titelzeile"><h2>Serverprotokoll</h2><span class="spr-knoepfe"><button type="button" class="b" data-a="sprCsv">Als CSV speichern</button>${F.darf(3) ? ' <button type="button" class="b" data-a="sprFristen">Aufbewahrung</button>' : ''}</span></div>${anleitungLink('bedienung-serverprotokoll')}
    <div class="spr-filter"><label class="feld"><span>Zeitraum</span><select data-c="sprFilter" data-f="tage">${ZEITRAUM.map(([w, t]) => option(w, t, Z.tage)).join('')}</select></label>
    <label class="feld"><span>Bereich</span><select data-c="sprFilter" data-f="bereich">${option('', 'alle Bereiche', Z.bereich)}${Object.entries(B).map(([w, t]) => option(w, t, Z.bereich)).join('')}</select></label>
    <label class="feld"><span>Person</span><select id="spr-person" data-c="sprFilter" data-f="person">${option('', 'alle Personen', Z.person)}${Z.person ? option(Z.person, Z.person, Z.person) : ''}</select></label>
    <label class="feld"><span>Suche</span><input type="search" data-i="sprSuche" value="${esc(Z.suche)}" placeholder="ab 2 Zeichen" autocomplete="off"></label></div>
    <p class="mut klein" id="spr-zahl" role="status"></p><div id="spr-liste"><p class="mut">Lade …</p></div>`;
  if (letzte) zeichnen(letzte);      // Neuzeichnen im Hintergrund: Liste bleibt stehen, bis die neue da ist
  await laden();
}
A.sprFilter = el => { const f = el.dataset.f; Z[f] = f === 'tage' && el.value !== '' ? +el.value : el.value; Z.max = ZEILEN; laden(); };
/** Seite mit gesetzten Filtern öffnen, z. B. aus „Mein Bereich“ */
export function protokollZeigen(f) { Object.assign(Z, { tage: 29, bereich: '', person: '', suche: '', max: ZEILEN }, f); location.hash = '#/einstellungen/server/protokoll'; }
A.sprSuche = el => tippen(Z, el.value, () => { Z.max = ZEILEN; laden(); });
A.sprMehr = async el => { const n = $('#spr-liste ul')?.children.length || 0; Z.max = neueZahl(el); await laden(); const li = $('#spr-liste ul')?.children[n]; if (li) { li.tabIndex = -1; li.focus({ preventScroll: true }); } };
A.sprCsv = async () => { try { const r = await api('protokoll/csv?' + abfrage()); herunterladen(r.name, r.text, 'text/csv;charset=utf-8'); } catch (e) { toast(e.message, 'fehler'); } };
A.sprFristen = async () => {
  if (!letzte) return;
  const { fristen, auswahl } = letzte, wahl = (k, t) => `<label class="feld"><span>${t}</span><select name="${k}">${auswahl[k].map(n => option(n, fristText(n), fristen[k])).join('')}</select></label>`;
  const neu = await dialog('Aufbewahrung', `<p>Ältere Einträge löscht der Server jede Nacht.</p><div class="raster">${wahl('anmeldung', 'Anmeldung')}${wahl('verwaltung', 'Alle anderen Bereiche')}</div>`,
    { beiOk: d => Object.fromEntries(['anmeldung', 'verwaltung'].map(k => [k, +d.querySelector(`[name="${k}"]`).value])) });
  if (!neu) return;
  if (Object.keys(neu).some(k => neu[k] < fristen[k]) && !await frage('Kürzer aufbewahren', [['weg', 'Wird heute Nacht gelöscht', ...[['anmeldung', 'Anmeldung'], ['verwaltung', 'Alle anderen Bereiche']].filter(([k]) => neu[k] < fristen[k]).map(([k, t]) => `${t}: älter als ${fristText(neu[k])}`)]], 'Kürzer aufbewahren')) return;
  try { await api('protokoll/fristen', { methode: 'PUT', daten: neu }); toast('Aufbewahrung gespeichert.'); laden(); } catch (e) { toast(e.message, 'fehler'); }
};
