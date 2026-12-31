// BMA Servicebuch – Anhänge (31.12.2026): die Liste unter „Anhänge“, gleich im Auftrag und an der Anlage: Suche, Filter, Gruppen, Zeilen, Fotos, Auswählen.
// Die Suchleiste bleibt beim Tippen stehen, neu gezeichnet wird nur #ah-liste. Zeilen: anhangdaten.js, Regeln: anhaenge.js, Seiten: anhaengeui.js
import { A, UI, $, $$, esc, de, dialog, toast, mehrzahl, herunterladen } from './kern.js';
import { hol, speichere, dateiUrl, dateiBlob, dateiAngaben } from './speicher.js';
import { suchwort, tippen, mehrZeilen, neueZahl, ZEILEN } from './suche.js';
import * as F from './fach.js';
import * as AH from './anhaenge.js';
import * as LO from './loeschen.js';
import * as AD from './anhangdaten.js';
import { zumZiel } from './anhangauswertung.js';

/** Was gerade zu sehen ist. k = Auftrag bzw. Anlage, K = { au, P } oder { a }, Z = Zeilen, U = Unterlagen der Anlage (im Auftrag, zum Nachsehen), S = Suche und Filter, wahl = Set beim Auswählen */
export const ANS = { k: '', K: null, Z: [], U: null, S: null, wahl: null, fehler: '', max: {}, offenU: false };
export function ansichtStart(k, K) { if (ANS.k !== k) Object.assign(ANS, { k, Z: [], U: null, S: { suche: '', k: '', sort: 'neu' }, wahl: null, fehler: '', max: {}, offenU: false }); ANS.K = K; }
const ed = () => F.darf(1), seite = () => $('#au-anhaenge'), imAuftrag = () => !!ANS.K?.au;
export const zeileZu = id => ANS.Z.find(z => z.id === id) || (ANS.U || []).find(z => z.id === id);
/** Anlage und Auftrag, unter denen eine E-Mail läuft */
const mailZiel = z => ({ anlage: imAuftrag() ? (z?.f?.anlage || z?.s?.anlage || F.auftragAnlagen(ANS.K.au)[0]) : ANS.K.a.id, auftrag: ANS.K.au?.id || '' });
const darfMail = () => F.darfTaetig('mail', imAuftrag() ? hol(F.auftragAnlagen(ANS.K.au)[0]) : ANS.K.a);
const zurueck = () => '?zurueck=' + encodeURIComponent(imAuftrag() ? `#/auftrag/${ANS.K.au.id}/anhaenge` : `#/anlage/${ANS.K.a.id}/anhaenge`);

// ---------------------------------------------------------------- Suchleiste
export function leisteHtml() {
  const S = ANS.S;
  return `<div class="ah-such" id="ah-such" role="search" aria-label="Anhänge durchsuchen" hidden><input type="search" id="ah-suche" data-i="ahSuche" value="${esc(S.suche)}" placeholder="Name, Art, Notiz, ${imAuftrag() ? 'Schritt' : 'Auftrag'} …" aria-label="Anhänge suchen" autocomplete="off" enterkeyhint="search">
    <button type="button" class="b" data-a="ahFilterDlg" id="ah-filterknopf">Filter</button><label class="ah-sort"><span>Sortieren</span><select data-c="ahSort">${sortOptionen()}</select></label></div>
    <div id="ah-wahlleiste" hidden></div><div id="ah-aktiv" role="status"></div>`;
}
const sortOptionen = () => AH.SORTIERUNG.map(([k, n]) => `<option value="${k}"${ANS.S.sort === k ? ' selected' : ''}>${n}</option>`).join('');
const WO = () => imAuftrag() ? 'Schritt' : 'Herkunft';
/** Gesetzte Filter in Worten */
const filterText = S => [S.wo && `${WO()}: ${S.wo}`, S.ort && `Anlage: ${S.ort}`, S.von && `von ${S.von}`, S.ab && S.bis ? `${de(S.ab)} bis ${de(S.bis)}` : S.ab ? `ab ${de(S.ab)}` : S.bis ? `bis ${de(S.bis)}` : '', S.offen && 'nicht ausgewertet', S.alte && 'mit älteren Fassungen'].filter(Boolean);
A.ahSuche = el => tippen(ANS.S, el.value, () => { ANS.max = {}; zeichnen(); });
A.ahSort = el => { ANS.S.sort = el.value; zeichnen(); };
A.ahFilter = el => { ANS.S.k = el.dataset.k; ANS.max = {}; zeichnen(); $(`.ah-filter [data-k="${el.dataset.k}"]`, seite())?.focus(); };
A.ahZurueck = () => { ANS.S = { suche: '', k: '', sort: ANS.S.sort }; ANS.max = {}; $('#ah-suche').value = ''; zeichnen(); $('#ah-suche').focus({ preventScroll: true }); };
A.ahMehr = el => { ANS.max[el.closest('[data-g]').dataset.g] = neueZahl(el); zeichnen(); };
A.ahFilterDlg = async () => {
  const S = ANS.S, werte = k => [...new Set(ANS.Z.map(z => z[k]).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'de', { numeric: true }));
  const wahl = (k, name) => { const W = werte(k); return W.length > 1 || S[k] ? `<label class="feld"><span>${name}</span><select data-ahf="${k}"><option value="">alle</option>${W.map(w => `<option${S[k] === w ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select></label>` : ''; };
  const haken = (k, name, da) => da || S[k] ? `<label class="check breit"><input type="checkbox" data-ahf="${k}"${S[k] ? ' checked' : ''}> ${name}</label>` : '', alt = ANS.Z.filter(z => z.alt).length;
  const r = await dialog('Filter', `<div class="raster" data-ohneopt><label class="feld ah-sort-dlg"><span>Sortieren</span><select data-ahf="sort">${sortOptionen()}</select></label>${wahl('wo', WO())}${wahl('ort', 'Anlage')}${wahl('von', 'Hochgeladen von')}
    <label class="feld"><span>Hochgeladen ab</span><input type="date" data-ahf="ab" value="${esc(S.ab || '')}"></label><label class="feld"><span>Hochgeladen bis</span><input type="date" data-ahf="bis" value="${esc(S.bis || '')}"></label>
    ${haken('offen', 'nur nicht Ausgewertetes', ANS.Z.some(z => z.offen))}${haken('alte', `ältere Fassungen zeigen (${alt})`, alt)}</div>`, { okText: 'Anwenden',
    knoepfe: '<button type="button" class="b" data-ahf-leer>Zurücksetzen</button><button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Anwenden</button>',
    beiOk: d => { const x = Object.fromEntries($$('[data-ahf]', d).map(e => [e.dataset.ahf, e.type === 'checkbox' ? e.checked : e.value])); if (x.ab && x.bis && x.ab > x.bis) throw new Error('„Ab“ liegt nach „bis“.'); return x; } },
  d => $('[data-ahf-leer]', d).addEventListener('click', () => { for (const e of $$('[data-ahf]', d)) if (e.dataset.ahf !== 'sort') { if (e.type === 'checkbox') e.checked = false; else e.value = ''; } }));
  if (!r) return;
  Object.assign(S, r); ANS.max = {}; const s = $('.ah-sort select', seite()); if (s) s.value = S.sort; zeichnen();
};

// ---------------------------------------------------------------- Liste
/** Zeilen, die Suche und Filter übrig lassen (ohne die Gruppe) */
const treffer = () => AH.sortieren(AH.filtern(ANS.Z, { ...ANS.S, suche: suchwort(ANS.S.suche) }), ANS.S.sort);
const sichtbar = () => treffer().filter(z => !ANS.S.k || AH.gruppeVon(z) === ANS.S.k);
export function zeichnen() {
  const c = seite(), z = c && $('#ah-liste', c); if (!z) return;
  const S = ANS.S, T = treffer(), W = AH.worte(S.suche), G = AH.gruppen(T), alle = ANS.Z.filter(x => S.alte || !x.alt).length, fz = AH.filterZahl(S), eng = W.length || fz;
  if (S.k && T.length && !G.some(g => g.k === S.k)) S.k = '';
  $('#ah-zahl', c).textContent = alle || ''; $('#ah-such', c).hidden = !ANS.Z.length; const wk = $('[data-a="ahWahl"]', c); if (wk) wk.hidden = !ANS.Z.length;
  const fk = $('#ah-filterknopf', c); fk.textContent = fz ? `Filter (${fz})` : 'Filter'; fk.classList.toggle('an', !!fz);
  const aktiv = eng ? `<p class="mut"><span>${T.length} von ${mehrzahl(alle, 'Anhang', 'Anhängen')}${fz ? ' · ' + esc(filterText(S).join(' · ')) : ''}</span> <button type="button" class="b klein" data-a="ahZurueck">Zurücksetzen</button></p>` : '', az = $('#ah-aktiv', c);
  if (az.innerHTML !== aktiv) az.innerHTML = aktiv;
  const knopf = (k, n, name) => `<button type="button" class="b klein schalter${S.k === k ? ' an' : ''}" aria-pressed="${S.k === k}" data-a="ahFilter" data-k="${k}">${name} ${n}</button>`;
  z.innerHTML = `${ANS.fehler ? `<p class="hinweis">${esc(ANS.fehler)}</p>` : ''}${G.length > 1 ? `<div class="ah-filter" role="group" aria-label="Nach Art">${knopf('', T.length, 'Alle')}${G.map(g => knopf(g.k, g.L.length, g.name)).join('')}</div>` : ''}
    ${G.filter(g => !S.k || g.k === S.k).map(g => gruppe(g, W)).join('') || leer(eng)}`;
  bilderLaden(z); if (ANS.wahl) wahlLeiste(); unterlagenZeichnen();
}
const leer = eng => eng ? `<p class="leer">Kein Anhang passt${suchwort(ANS.S.suche) ? ` zu „${esc(ANS.S.suche.trim())}“` : ' zum Filter'}.</p>`
  : `<p class="leer">Noch keine Anhänge.${ed() ? ' Pläne, Verzeichnisse, Berichte und Fotos lassen sich hier zusammen hochladen.' : ''}</p>`;
function gruppe(g, W, nur = false) {
  const max = ANS.max[(nur ? 'u-' : '') + g.k] || ZEILEN, L = g.L.slice(0, max), foto = g.k === 'fotos';
  return `<section class="${nur ? 'ah-gruppe' : 'karte ah-gruppe'}" data-g="${nur ? 'u-' : ''}${g.k}"><h3>${g.name} <small class="mut">${g.L.length}</small></h3><ul class="${foto ? 'ah-fotos' : 'ah-zeilen'}">${L.map(z => foto ? kachel(z, W, nur) : zeile(z, W, nur)).join('')}</ul>${mehrZeilen(g.L.length, max, 'ahMehr', g.name)}</section>`;
}
const WARTE = '<span class="marke gelb">wartet auf Upload</span>';
const daten = z => `data-id="${esc(z.id)}" data-name="${esc(z.datei || z.name)}"`;
const marken = z => [z.warte ? WARTE : '', ...z.marken.map(([f, t]) => `<span class="marke ${f}">${t}</span>`), z.nurAuftrag ? '<span class="marke grau">bleibt im Auftrag</span>' : ''].filter(Boolean).join(' ');
const angaben = z => [z.art, z.rev && (z.quelle === 'dokument' || /index|rev|stand/i.test(z.rev) ? z.rev : `Index ${z.rev}`), z.datum && `Stand ${de(z.datum)}`, z.ort, z.wo !== AD.OHNE_SCHRITT && z.wo, z.warte ? '' : de(String(z.zeit).slice(0, 10)), z.von, z.umfang || AD.groesse(z.groesse)].filter(Boolean).join(' · ');
/** Ziel der Zeile: Plan und Dokument sind Seiten im Programm, Dateien öffnen sich im Fenster bzw. im passenden Programm */
const link = (z, W) => z.quelle === 'datei' ? `<a href="#" data-a="dokOeffnen" ${daten(z)}>${AH.hervorheben(z.name, W)}</a>` : `<a href="#/${z.quelle}/${esc(z.id)}${zurueck()}" ${daten(z)}>${AH.hervorheben(z.name, W)}</a>`;
const zielVon = z => { const t = z.quelle === 'datei' && AH.ziel(z.ziel, ANS.K.au?.id || '', ANS.K.a?.id || ''); return t && hol(t.id) ? t : null; };
/** Die eine Schaltfläche der Zeile und ihr Gegenstück im Menü (am Handy steht sie dort) */
function haupt(z, klasse) {
  const b = (a, t, mehr = '') => `<button type="button" class="${klasse}" data-a="${a}" ${daten(z)}${mehr}>${t}</button>`, t = zielVon(z);
  if (z.offen && ed()) return b('ahAuswerten', 'Auswerten', ` aria-label="${esc(z.name)} auswerten"`);
  if (t) return b('ahZiel', t.text);
  if (klasse !== 'b') return '';
  if (z.quelle === 'plan') return `<a class="b" href="#/plan/${esc(z.id)}${zurueck()}" aria-label="Zum Plan ${esc(z.name)}">Zum Plan</a>`;
  return z.quelle === 'datei' ? b('dokOeffnen', 'Öffnen', ` aria-label="${esc(z.name)} öffnen"`) : `<a class="b" href="#/dokument/${esc(z.id)}${zurueck()}" aria-label="${esc(z.name)} öffnen">Öffnen</a>`;
}
const imLauf = () => imAuftrag() && !F.auftragFertig(ANS.K.au);
function menue(z, nur = false) {
  const p = (a, t, mehr = '') => `<button type="button" data-a="${a}" ${daten(z)}${mehr}>${t}</button>`, datei = z.quelle === 'datei', pdf = z.quelle === 'dokument' && z.s.pdf;
  const neu = datei && ed() && !z.warte && !z.alt && z.kat !== 'Foto' && !/^(mangel|lieferschein):/.test(z.f.bezug || '') && (!nur || imLauf());
  const L = [haupt(z, 'ah-handy'), datei && ed() && !nur ? p('ahAngaben', imAuftrag() ? 'Angaben und Zuordnung ändern' : 'Angaben ändern') : '', neu ? p('ahFassung', 'Neue Fassung hochladen') : '',
    datei ? p('ahLaden', 'Herunterladen') : pdf ? p('ahLaden', 'PDF herunterladen') : '', (datei && !z.warte || pdf) && darfMail() ? p('ahMail', 'Per E-Mail senden') : '',
    !nur && imAuftrag() && ed() && (!ANS.K.au.intern || z.nurAuftrag) ? p('ahNurAuftrag', z.nurAuftrag ? 'Nach dem Abschluss zur Anlage' : 'Nur im Auftrag behalten') : '',
    nur ? '' : datei ? LO.menuepunkt(z.f) : z.quelle === 'dokument' ? LO.menuepunkt(z.s, 'dokument') : F.darfPlanWeg(z.s) ? `<button type="button" data-a="plWeg" data-plan="${esc(z.id)}">Löschen</button>` : ''].filter(Boolean);
  return L.length ? `<details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen zu ${esc(z.name)}">⋯</summary><div class="mehr-liste">${L.join('')}</div></details>` : '<span></span>';
}
/** Lässt sich herunterladen: Datei, Plan (Seitenbilder), Dokument mit PDF */
const ladbar = z => z.quelle === 'datei' || (z.quelle === 'plan' ? (z.s.seiten || []).length > 0 : !!z.s.pdf);
const haken = z => `<label class="ah-haken"${ladbar(z) ? '' : ' title="Noch keine PDF: erst fertigstellen"'}><input type="checkbox" id="ahw-${esc(z.id)}" data-c="ahHaken" data-id="${esc(z.id)}"${ANS.wahl.has(z.id) ? ' checked' : ''}${ladbar(z) ? '' : ' disabled'} aria-label="${esc(z.name)} auswählen${ladbar(z) ? '' : ' (noch keine PDF)'}"></label>`;
function kachel(z, W, nur) {
  const w = ANS.wahl && !nur, t = [z.wo !== AD.OHNE_SCHRITT && z.wo, z.ort, de(String(z.warte ? '' : z.zeit).slice(0, 10))].filter(Boolean).join(' · ');
  return `<li class="ah-foto${z.alt ? ' alt' : ''}" data-datei="${esc(z.id)}">${w ? haken(z) : ''}<button type="button" class="ah-bild" data-a="${w ? 'ahBildHaken' : 'dokOeffnen'}" ${daten(z)} aria-label="Foto ${esc(z.name)} ${w ? 'auswählen' : 'öffnen'}"${w ? ' tabindex="-1"' : ''}><img alt="" data-bild="${esc(z.id)}"></button>
    <div class="ah-fuss"><small class="mut">${W.length ? AH.hervorheben(z.name, W) + '<br>' : ''}${AH.hervorheben(t, W) || AH.hervorheben(z.name, W)}${z.notiz ? `<br>${AH.hervorheben(z.notiz, W)}` : ''}${marken(z) ? `<span class="ah-m">${marken(z)}</span>` : ''}</small>${LO.antragMarke(z.id)}${w ? '' : menue(z, nur)}</div></li>`;
}
function zeile(z, W, nur) {
  const w = ANS.wahl && !nur, M = marken(z);
  return `<li class="ah-zeile${w ? ' wahl' : ''}${z.alt ? ' alt' : ''}" data-datei="${esc(z.id)}">${w ? haken(z) : `<span class="ah-typ" aria-hidden="true">${esc(AH.kachelText(z))}</span>`}<div class="ah-text">${w ? `<label class="ah-name" for="ahw-${esc(z.id)}">${AH.hervorheben(z.name, W)}</label>` : link(z, W)}<small class="mut">${AH.hervorheben(angaben(z), W)}${z.notiz ? `<br>${AH.hervorheben(z.notiz, W)}` : ''}${z.versand ? `<br>versendet ${de(z.versand.zeit)} an ${esc(z.versand.an)}` : ''}</small>${LO.antragMarke(z.id)}</div>
    <span class="ah-marke">${M}</span>${w ? '' : haupt(z, 'b') + menue(z, nur)}</li>`;
}
/** Vorschaubilder erst laden, wenn sie in Sicht kommen */
function bilderLaden(z) {
  const B = new IntersectionObserver(E => { for (const e of E) if (e.isIntersecting) { B.unobserve(e.target); dateiUrl(e.target.dataset.bild).then(u => { e.target.src = u; }).catch(() => { e.target.closest('.ah-bild')?.classList.add('fehlt'); }); } }, { rootMargin: '200px' });
  for (const b of $$('img[data-bild]:not([src])', z)) B.observe(b);
}

// ---------------------------------------------------------------- Unterlagen der Anlage im Auftrag (zum Nachsehen)
export const unterlagenHtml = () => imAuftrag() ? `<details class="karte" id="ah-unterlagen"${ANS.offenU ? ' open' : ''}><summary><b>Unterlagen der Anlage</b> <span class="mut">zum Nachsehen</span></summary><div id="ah-uliste"><p class="mut">Lade …</p></div></details>` : '';
export function unterlagenBinden(c) {
  const d = $('#ah-unterlagen', c); if (!d) return;
  d.addEventListener('toggle', () => { ANS.offenU = d.open; if (d.open && !ANS.U) unterlagenLaden(); });
  if (d.open) ANS.U ? unterlagenZeichnen() : unterlagenLaden();
}
async function unterlagenLaden() {
  const k = ANS.k, AN = F.auftragAnlagen(ANS.K.au).map(hol).filter(Boolean), eigene = new Set(ANS.Z.map(z => z.id)), U = []; let fehler = '';
  for (const a of AN) { const r = await AD.ladenAnlage(a.id); fehler ||= r.fehler; U.push(...AD.zeilenAnlage(a, r.L).Z.filter(z => !eigene.has(z.id) && !U.some(x => x.id === z.id)).map(z => ({ ...z, ort: AN.length > 1 ? z.ort || F.anlageTitel(a, true) : '' }))); }
  if (ANS.k !== k) return;
  ANS.U = U; ANS.uFehler = fehler; unterlagenZeichnen();
}
function unterlagenZeichnen() {
  const z = $('#ah-uliste'); if (!z || !ANS.U) return;
  const W = AH.worte(ANS.S.suche), L = AH.sortieren(AH.filtern(ANS.U, { suche: ANS.S.suche }), ANS.S.sort), G = AH.gruppen(L);
  $('#ah-unterlagen summary .mut').textContent = W.length ? `${L.length} von ${ANS.U.filter(x => !x.alt).length}, zum Nachsehen` : `${L.length}, zum Nachsehen`;
  z.innerHTML = `${ANS.uFehler ? `<p class="hinweis">${esc(ANS.uFehler)}</p>` : ''}${G.map(g => gruppe(g, W, true)).join('') || `<p class="leer">${W.length ? 'Nichts passt zur Suche.' : 'An der Anlage liegt noch nichts.'}</p>`}`;
  bilderLaden(z);
}
export const unterlagenNeu = () => { ANS.U = null; if (ANS.offenU && $('#ah-uliste')) unterlagenLaden(); };

// ---------------------------------------------------------------- Aktionen einer Zeile
A.dokOeffnen = async el => {
  const { dateiZeigen } = await import('./dateifenster.js'), z = el.closest('#au-anhaenge') && zeileZu(el.dataset.id);
  const L = z && AH.gruppeVon(z) === 'fotos' ? (el.closest('#ah-unterlagen') ? AH.sortieren(AH.filtern(ANS.U, { suche: ANS.S.suche }), ANS.S.sort) : sichtbar()).filter(x => AH.gruppeVon(x) === 'fotos').map(x => ({ id: x.id, name: x.datei || x.name, titel: x.name })) : [];
  return dateiZeigen({ id: el.dataset.id, name: el.dataset.name, titel: z?.name || el.dataset.name, folge: L.length > 1 ? L : [] });
};
A.ahZiel = el => { const t = zielVon(zeileZu(el.dataset.id) || {}); if (t) return zumZiel(t); };
A.ahLaden = async el => { const z = zeileZu(el.dataset.id); try { for (const [n, b] of await inhalte(z)) herunterladen(n, b); } catch (e) { toast(e.message, 'fehler'); } };
A.ahMail = async el => { const z = zeileZu(el.dataset.id); if (z) return (await import('./mail.js')).mailDialog({ ...mailZiel(z), dateien: [mailDatei(z)] }); };
A.ahNurAuftrag = async el => {
  const z = zeileZu(el.dataset.id); if (!z) return; const an = !z.nurAuftrag;
  try { if (z.quelle === 'datei') await dateiAngaben(z.id, { nurAuftrag: an }); else speichere(z.quelle, z.id, { nurAuftrag: an }); } catch (e) { toast(e.message, 'fehler'); return; }
  toast(an ? 'Bleibt im Auftrag, auch nach dem Abschluss.' : 'Geht nach dem Abschluss zur Anlage.'); UI.neuZeichnen();
};

// ---------------------------------------------------------------- Auswählen: zusammen herunterladen oder senden
const mailDatei = z => ({ id: z.quelle === 'dokument' ? z.s.pdf : z.id, name: z.quelle === 'dokument' ? pdfName(z) : z.datei || z.name });
const pdfName = z => (z.s.name || z.name).replace(/\.pdf$/i, '') + '.pdf';
/** Inhalt zum Herunterladen → [[Name, Blob]] */
async function inhalte(z) {
  if (z.quelle === 'datei') return [[z.datei || z.name, await dateiBlob(z.id)]];
  if (z.quelle === 'dokument') return [[pdfName(z), await dateiBlob(z.s.pdf)]];
  const S = z.s.seiten || [], R = []; for (const [i, s] of S.entries()) { const b = await dateiBlob(s); R.push([`${z.name}${S.length > 1 ? ` Seite ${i + 1}` : ''}.${b.type === 'image/png' ? 'png' : 'jpg'}`, b]); } return R;
}
export const wahlKnopf = () => `<button type="button" class="b" data-a="ahWahl" aria-pressed="${!!ANS.wahl}" hidden>${ANS.wahl ? 'Fertig' : 'Auswählen'}</button>`;
const wahlSetzen = an => { ANS.wahl = an ? new Set() : null; const b = $('[data-a="ahWahl"]', seite()); b.textContent = an ? 'Fertig' : 'Auswählen'; b.setAttribute('aria-pressed', an); $('#ah-wahlleiste').hidden = !an; zeichnen(); };
A.ahWahl = () => wahlSetzen(!ANS.wahl);
export function wahlLeiste() {
  const l = $('#ah-wahlleiste'); if (!l || !ANS.wahl) return; l.hidden = false;
  const da = new Set(ANS.Z.map(z => z.id)); for (const id of ANS.wahl) if (!da.has(id)) ANS.wahl.delete(id);
  const n = ANS.wahl.size, S = sichtbar().filter(ladbar), alle = S.length > 0 && S.every(z => ANS.wahl.has(z.id));
  if (!l.firstChild) l.innerHTML = `<span id="ah-wahlzahl" role="status"></span><span class="knopfreihe"><button type="button" class="b" data-a="ahAlle"></button><button type="button" class="b" data-a="ahZip">Herunterladen</button>${darfMail() ? '<button type="button" class="b" data-a="ahWahlMail">Per E-Mail senden</button>' : ''}</span>`;
  $('#ah-wahlzahl', l).textContent = n ? `${n} ausgewählt` : 'Anhänge ankreuzen'; $('[data-a="ahAlle"]', l).textContent = alle ? 'Keine' : 'Alle'; for (const b of $$('[data-a="ahZip"],[data-a="ahWahlMail"]', l)) b.disabled = !n;
}
A.ahHaken = el => { el.checked ? ANS.wahl.add(el.dataset.id) : ANS.wahl.delete(el.dataset.id); wahlLeiste(); };
A.ahBildHaken = el => { const h = $('[data-c="ahHaken"]', el.closest('li')); if (!h.disabled) h.click(); };
A.ahAlle = () => { const S = sichtbar().filter(ladbar), alle = S.every(z => ANS.wahl.has(z.id)); for (const z of S) alle ? ANS.wahl.delete(z.id) : ANS.wahl.add(z.id); for (const h of $$('#ah-liste [data-c="ahHaken"]')) h.checked = ANS.wahl.has(h.dataset.id); wahlLeiste(); };
const gewaehlt = () => ANS.Z.filter(z => ANS.wahl?.has(z.id));
A.ahZip = async el => {
  const L = gewaehlt(), E = [], namen = new Set(), fehlt = [], text = el.textContent; el.disabled = true;
  try {
    for (const [i, z] of L.entries()) {
      el.textContent = `${i + 1} von ${L.length} …`;
      try { for (const [n, b] of await inhalte(z)) { let name = n.replace(/[\\/:*?"<>|]+/g, '_'); for (let k = 2; namen.has(name.toLowerCase()); k++) name = n.replace(/[\\/:*?"<>|]+/g, '_').replace(/(\.[^.]*)?$/, ` (${k})$1`); namen.add(name.toLowerCase()); E.push([name, b]); } } catch { fehlt.push(z.name); }
    }
    if (E.length === 1) herunterladen(E[0][0], E[0][1]);
    else if (E.length) { const { zipSchreiben } = await import('./dateien.js'), T = []; for (const [n, b] of E) T.push([n, new Uint8Array(await b.arrayBuffer())]); const o = imAuftrag() ? `Auftrag ${ANS.K.au.nummer || ''}` : F.anlageTitel(ANS.K.a, true); herunterladen(`Anhänge ${o}`.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/-$/, '') + '.zip', await zipSchreiben(T)); }
    if (fehlt.length) toast(`Nicht geladen: ${fehlt.join(', ')}. Bitte mit Verbindung erneut versuchen.`, 'fehler'); else toast(`${mehrzahl(E.length, 'Datei', 'Dateien')} heruntergeladen.`);
  } catch (e) { toast(e.message, 'fehler'); } finally { el.textContent = text; el.disabled = false; }
};
A.ahWahlMail = async () => {
  const L = gewaehlt(), kann = L.filter(z => !z.warte && z.quelle !== 'plan'), nein = L.filter(z => !kann.includes(z));
  if (nein.length) toast(`Nicht dabei: ${nein.map(z => z.name).join(', ')}. ${nein.some(z => z.quelle === 'plan') ? 'Pläne erst mit „Ablegen“ als PDF speichern.' : 'Erst hochladen.'}`, 'fehler');
  if (kann.length && await (await import('./mail.js')).mailDialog({ ...mailZiel(kann[0]), dateien: kann.map(mailDatei) }) && ANS.wahl) wahlSetzen(false);
};
