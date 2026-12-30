// BMA Servicebuch – Anhänge im Auftrag (30.12.2026): Punkt „Anhänge“ mit allen Dateien des Auftrags und seiner Schritte und der Dialog „Anhänge hinzufügen“.
// Beim Hochladen steht gleich fest, zu welcher Anlage und welchem Schritt eine Datei gehört, was sie ist und ob sie ausgewertet wird.
// Regeln: anhaenge.js (ohne Imports), Auswerten: anhangauswertung.js. Entwurf: docs/superpowers/specs/2026-12-30-anhaenge-auftrag-design.md
import { A, UI, $, $$, esc, de, komma, dialog, frage, toast, mehrzahl, verkleinern, herunterladen, felder, lesen } from './kern.js';
import { anleitungA } from './wiki.js';
import { hol, liste, dateiAblegen, dateiUrl, dateiBlob, dateienZu, dateiAngaben, warteschlange } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as AH from './anhaenge.js';
import * as LO from './loeschen.js';
import { auswerten, kannAnlage, standVon, zumZiel } from './anhangauswertung.js';

let K = null;                 // Auftrag, dessen Anhänge zu sehen sind: { au, P }
const STAND = new Map();      // Auftrag → zuletzt geladene Dateien (sofort zeigen, dann nachladen)
const FILTER = { au: '', k: '' };
const ed = () => F.darf(1);
const nameVon = p => PH.reiterName(p);
const anlagenVon = au => F.auftragAnlagen(au).map(hol).filter(Boolean);
const groesse = n => n >= 1048576 ? komma(n / 1048576, 1) + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB';

const bezuege = (au, P) => { const I = new Set(P.map(p => p.id));
  return ['auftrag:' + au.id, ...P.map(p => 'vorgang:' + p.id), ...liste('mangel', m => I.has(m.vorgang) || I.has(m.pruefung)).map(m => 'mangel:' + m.id)].slice(0, 300); };
/** Dateien des Auftrags: noch wartende zuerst, dann die des Servers → { L, fehler } */
const ABFRAGE = new Map();      // Auftrag → Nummer der jüngsten Abfrage: eine verspätete ältere Antwort darf den neueren Stand nicht ersetzen, sonst führt z. B. „Zur Liste“ nirgendwohin
async function laden(au, P) {
  const nr = (ABFRAGE.get(au.id) || 0) + 1; ABFRAGE.set(au.id, nr);
  const B = bezuege(au, P), W = (await warteschlange().catch(() => [])).filter(f => B.includes(f.bezug)).map(f => ({ ...f, groesse: f.blob?.size, warte: true })), da = new Set(W.map(f => f.id));
  let L = (STAND.get(au.id) || []).filter(f => !f.warte), fehler = '';
  try { L = (await dateienZu(B)).liste || []; } catch (e) { fehler = navigator.onLine === false || !e.code ? 'Ohne Verbindung: nur bereits geladene Dateien.' : e.message; }
  L = [...W.sort((x, y) => y.zeit - x.zeit), ...L.filter(f => !da.has(f.id)).sort((x, y) => String(y.zeit || '').localeCompare(String(x.zeit || '')))];
  if (nr !== ABFRAGE.get(au.id) && STAND.has(au.id)) return { L: STAND.get(au.id), fehler, alt: true };
  STAND.set(au.id, L); zahlZeigen(au.id); return { L, fehler };
}
/** Anzahl am Punkt „Anhänge“ der Leiste: bekannt, sobald sie einmal geladen wurde */
export const zahl = auId => (STAND.get(auId) || []).length;
function zahlZeigen(auId) {
  const l = document.querySelector('#au-ablauf'), n = zahl(auId); if (l?.dataset.au !== auId) return;
  const x = l.querySelector('[data-reiter="anhaenge"]'); if (x) x.innerHTML = `Anhänge${n ? ` <span class="nz-zahl">${n}</span>` : ''}`;
}
export function zahlLaden(au, P) { if (STAND.has(au.id)) return; STAND.set(au.id, []); laden(au, P).then(r => { if (r.fehler) STAND.delete(au.id); }); }

// ---------------------------------------------------------------- Seite
export async function anhaengeSeite(c, au, P) {
  K = { au, P }; if (FILTER.au !== au.id) { FILTER.au = au.id; FILTER.k = ''; }
  c.innerHTML = `<div id="au-anhaenge" data-au="${esc(au.id)}"><div class="titelzeile"><h2>Anhänge <small class="mut" id="ah-zahl"></small></h2>${ed() ? '<button class="b primaer" data-a="ahNeu">＋ Anhang</button>' : ''}</div>
    <p class="mut">Dateien und Fotos zum Auftrag und zu allen Schritten. ${anleitungA('bedienung-anhaenge')}</p>
    ${ed() ? '<div class="ah-werf nurpc" aria-hidden="true">Dateien hierher ziehen</div>' : ''}<div id="ah-antraege">${LO.antraegeHtml(au.id)}</div><div id="ah-liste"><p class="mut">Lade …</p></div><div id="ah-korb"></div></div>`;
  LO.papierkorbZeigen($('#ah-korb', c), au.id);
  if (STAND.get(au.id)?.length) listeZeigen(c, STAND.get(au.id), '');
  await nachladen();
}
/** Liste neu holen und nur sie ersetzen (offene Menüs und Dialoge bleiben); true, solange noch etwas auf das Hochladen wartet */
async function nachladen() {
  const c = $('#au-anhaenge'); if (!c || !K) return false;
  const au = K.au, { L, fehler, alt } = await laden(au, K.P);
  if (alt) return L.some(f => f.warte);                          // eine neuere Abfrage zeichnet
  if (!c.isConnected || c.dataset.au !== au.id) return false;   // inzwischen andere Seite
  if (!c.querySelector('#ah-liste details[open]')) listeZeigen(c, L, fehler);
  return L.some(f => f.warte);
}
async function bisHochgeladen() { for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 400 + i * 250)); if (!await nachladen()) return; } }

function listeZeigen(c, L, fehler) {
  const z = $('#ah-liste', c), G = AH.gruppen(L); $('#ah-zahl', c).textContent = L.length || '';
  if (FILTER.k && !G.some(g => g.k === FILTER.k)) FILTER.k = '';
  const knopf = (k, n, name) => `<button type="button" class="b klein schalter${FILTER.k === k ? ' an' : ''}" aria-pressed="${FILTER.k === k}" data-a="ahFilter" data-k="${k}">${name} ${n}</button>`;
  z.innerHTML = `${fehler ? `<p class="hinweis">${esc(fehler)}</p>` : ''}${G.length > 1 ? `<div class="ah-filter" role="group" aria-label="Anhänge filtern">${knopf('', L.length, 'Alle')}${G.map(g => knopf(g.k, g.L.length, g.name)).join('')}</div>` : ''}
    ${G.filter(g => !FILTER.k || g.k === FILTER.k).map(g => `<section class="karte ah-gruppe" data-g="${g.k}"><h3>${g.name}</h3>${g.k === 'fotos' ? `<ul class="ah-fotos">${g.L.map(kachel).join('')}</ul>` : `<ul class="ah-zeilen">${g.L.map(zeile).join('')}</ul>`}</section>`).join('')
      || `<p class="leer">Noch keine Anhänge.${ed() ? ' Pläne, Verzeichnisse, Berichte und Fotos lassen sich hier zusammen hochladen.' : ''}</p>`}`;
  bilderLaden(z);
}
const schrittName = f => { const v = AH.schrittVon(f.bezug), m = /^mangel:(.+)$/.exec(f.bezug || ''), p = K.P.find(x => x.id === (v || hol(m?.[1])?.vorgang || hol(m?.[1])?.pruefung)); return `${m ? 'Mangel' : ''}${m && p ? ' · ' : ''}${p ? nameVon(p) : ''}`; };
const ortName = f => f.meta?.ganzerAuftrag ? 'ganzer Auftrag' : F.auftragAnlagen(K.au).length > 1 && hol(f.anlage) ? F.anlageTitel(hol(f.anlage), true) : '';
const tag = f => f.warte ? '' : de(String(f.zeit || '').slice(0, 10));
const WARTE = '<span class="marke gelb">wartet auf Upload</span>';
const daten = f => `data-id="${esc(f.id)}" data-name="${esc(f.name)}"`;
function menue(f) {
  return `<details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen zu ${esc(f.name)}">⋯</summary><div class="mehr-liste">${ed() ? `<button type="button" data-a="ahAngaben" ${daten(f)}>Angaben und Zuordnung ändern</button>` : ''}<button type="button" data-a="ahLaden" ${daten(f)}>Herunterladen</button>${LO.menuepunkt(f)}</div></details>`;
}
function kachel(f) {
  return `<li class="ah-foto" data-datei="${esc(f.id)}"><button type="button" class="ah-bild" data-a="dokOeffnen" ${daten(f)} aria-label="Foto ${esc(f.name)} öffnen"><img alt="" data-bild="${esc(f.id)}"></button>
    <div class="ah-fuss"><small class="mut">${esc([schrittName(f), ortName(f), tag(f)].filter(Boolean).join(' · ')) || esc(f.name)}${f.meta?.notiz ? `<br>${esc(f.meta.notiz)}` : ''}${f.warte ? ' ' + WARTE : ''}</small>${LO.antragMarke(f.id)}${menue(f)}</div></li>`;
}
function zeile(f) {
  const st = standVon(f), z = AH.ziel(f.meta?.ziel, K.au.id), da = z && hol(z.id);
  const kn = st === 'offen' && ed() ? `<button type="button" class="b" data-a="ahAuswerten" ${daten(f)} aria-label="${esc(f.name)} auswerten">Auswerten</button>` : da ? `<button type="button" class="b" data-a="ahZiel" ${daten(f)}>${z.text}</button>` : `<button type="button" class="b" data-a="dokOeffnen" ${daten(f)} aria-label="${esc(f.name)} öffnen">Öffnen</button>`;
  return `<li class="ah-zeile" data-datei="${esc(f.id)}"><div class="ah-text"><a href="#" data-a="dokOeffnen" ${daten(f)}>${esc(f.name)}</a><small class="mut">${esc([AH.artName(f.kat), ortName(f), schrittName(f), tag(f)].filter(Boolean).join(' · '))}${f.meta?.notiz ? `<br>${esc(f.meta.notiz)}` : ''}</small>${LO.antragMarke(f.id)}</div>
    <span class="ah-marke">${f.warte ? WARTE : st === 'fertig' ? '<span class="marke gruen">ausgewertet</span>' : st === 'offen' ? '<span class="marke grau">nicht ausgewertet</span>' : ''}</span>${kn}${menue(f)}</li>`;
}
/** Vorschaubilder erst laden, wenn sie in Sicht kommen */
function bilderLaden(z) {
  const B = new IntersectionObserver(E => { for (const e of E) if (e.isIntersecting) { B.unobserve(e.target); dateiUrl(e.target.dataset.bild).then(u => { e.target.src = u; }).catch(() => { e.target.closest('.ah-bild')?.classList.add('fehlt'); }); } }, { rootMargin: '200px' });
  for (const b of $$('img[data-bild]', z)) B.observe(b);
}
const dateiZu = id => (STAND.get(K?.au.id) || []).find(f => f.id === id);
A.ahFilter = el => { FILTER.k = el.dataset.k; const k = el.dataset.k, c = $('#au-anhaenge'); listeZeigen(c, STAND.get(K.au.id) || [], ''); $(`.ah-filter [data-k="${k}"]`, c)?.focus(); };
A.ahNeu = el => anhangDialog(K.au, K.P, { schritt: el.dataset.schritt || '', anlage: el.dataset.anlage || '' });
A.ahAuswerten = el => { const f = dateiZu(el.dataset.id); if (f) return auswerten(K.au, [f]); };
A.ahZiel = el => { const z = AH.ziel(dateiZu(el.dataset.id)?.meta?.ziel, K.au.id); if (z) return zumZiel(z); };
A.ahLaden = async el => { try { herunterladen(el.dataset.name, await dateiBlob(el.dataset.id)); } catch (e) { toast(e.message, 'fehler'); } };
LO.nachLoeschen(id => { for (const [k, L] of STAND) STAND.set(k, L.filter(f => f.id !== id)); });
A.ahAngaben = async el => {
  const f = dateiZu(el.dataset.id); if (!f) return;
  const frei = AH.umhaengbar(f.bezug), au = K.au, P = K.P;
  const ok = await dialog('Angaben und Zuordnung', `<p><b>${esc(f.name)}</b></p><div class="raster"><label class="feld"><span>Art</span><select id="ah-art">${artOptionen(f.kat)}</select></label>
    ${frei ? zielFelder(au, P, { anlage: f.meta?.ganzerAuftrag ? '*' : f.anlage, schritt: AH.schrittVon(f.bezug) }, 'ah-a') : ''}${felder([['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 300 }]], f.meta || {})}</div>${frei ? '' : '<p class="mut klein">Das Foto gehört zu einem Mangel und bleibt dort.</p>'}`, {
    beiOk: d => ({ kat: $('#ah-art', d).value, ...lesen(d), ...(frei ? zuordnung(au, zielLesen(d, 'ah-a')) : {}) }) }, d => zielBinden(d, P, 'ah-a'));
  if (!ok) return;
  try { await dateiAngaben(f.id, ok); await nachladen(); } catch (e) { toast(e.message, 'fehler'); }
};

// ---------------------------------------------------------------- Zuordnung: Anlage und Schritt
const artOptionen = w => `${w ? '' : '<option value="">Bitte wählen</option>'}${AH.ARTEN.map(a => `<option value="${esc(a.k)}"${a.k === w ? ' selected' : ''}>${esc(a.n)}</option>`).join('')}${w && !AH.ARTEN.some(a => a.k === w) ? `<option selected>${esc(w)}</option>` : ''}`;
/** Auswahl Anlage ('*' = ganzer Auftrag) und Schritt; nur was es zu wählen gibt */
function zielFelder(au, P, z, id, zusatz = '') {
  const AN = anlagenVon(au);
  return `${AN.length > 1 ? `<label class="feld"><span>Anlage</span><select id="${id}-anlage" ${zusatz}>${AN.map(a => `<option value="${esc(a.id)}"${z.anlage === a.id ? ' selected' : ''}>${esc(F.anlageTitel(a, true))}</option>`).join('')}<option value="*"${z.anlage === '*' ? ' selected' : ''}>ganzer Auftrag</option></select></label>` : ''}
    ${P.length ? `<label class="feld"><span>Schritt</span><select id="${id}-schritt" ${zusatz}><option value="">ohne Schritt</option>${P.map(p => `<option value="${esc(p.id)}"${z.schritt === p.id ? ' selected' : ''}>${esc(nameVon(p))}</option>`).join('')}</select></label>` : ''}`;
}
const zielLesen = (d, id) => ({ anlage: $(`#${id}-anlage`, d)?.value ?? '', schritt: $(`#${id}-schritt`, d)?.value ?? '' });
/** Wählt man einen Schritt, folgt die Anlage des Schritts; danach lässt sie sich ändern */
function zielBinden(d, P, id) {
  $(`#${id}-schritt`, d)?.addEventListener('change', e => { const a = P.find(p => p.id === e.target.value)?.anlage, s = $(`#${id}-anlage`, d); if (a && s && [...s.options].some(o => o.value === a)) s.value = a; });
}
const zuordnung = (au, z) => ({ anlage: z.anlage && z.anlage !== '*' ? z.anlage : F.auftragAnlagen(au)[0] || '', bezug: AH.bezugVon(au.id, z.schritt), ganzerAuftrag: z.anlage === '*' });

// ---------------------------------------------------------------- Dialog „Anhänge hinzufügen“
/** o: { schritt, anlage } = Vorgabe (aus einem Schritt geöffnet), dateien = schon gewählt (hineingezogen) */
export async function anhangDialog(au, P, { schritt = '', anlage = '', dateien = [] } = {}) {
  const AN = anlagenVon(au), start = { schritt, anlage: anlage || P.find(p => p.id === schritt)?.anlage || AN[0]?.id || '' }, Z = [], teilbar = AN.length > 1 || P.length > 0; let nr = 0, D = null;
  const oben = () => { const z = zielLesen(D, 'ah-z'); return { anlage: z.anlage || start.anlage, schritt: z.schritt }; }, zielVon = x => x.eigen || oben();
  const kann = x => { const z = zuordnung(au, zielVon(x)); return AH.auswertbar(x.kat, x.name, kannAnlage(z.anlage, z.ganzerAuftrag)); };
  const folge = x => { const r = kann(x); return !r ? '' : !r.ja ? r.grund : x.ausw ? r.text : 'Wird nur abgelegt. Auswerten geht auch später.'; };
  const schalter = x => { const r = kann(x); if (!r) return ''; const an = r.ja && x.ausw;
    return `<button type="button" class="b schalter${an ? ' an' : ''}" role="switch" aria-checked="${an}" data-ah="ausw" aria-describedby="ah-f${x.i}"${r.ja ? '' : ' disabled'}>${an ? '✓ ' : ''}Auswerten</button>`; };
  const zu = x => !teilbar || Z.length < 2 && !x.eigen ? '' : x.eigen
    ? `<div class="ah-eigen">${zielFelder(au, P, x.eigen, 'ah-e' + x.i)}<button type="button" class="b klein" data-ah="wie">wie oben</button></div>` : '<p class="ah-wie">Zuordnung wie oben <button type="button" class="b mini ohnerand" data-ah="eigen">ändern</button></p>';
  const unten = x => `<div class="ah-art"><select aria-label="Art von ${esc(x.name)}" data-ah="art">${artOptionen(x.kat)}</select><span class="ah-schalter">${schalter(x)}</span></div><p class="ah-folge" id="ah-f${x.i}" aria-live="polite">${esc(folge(x))}</p>${zu(x)}`;
  const reihe = x => `<li class="ah-datei" data-i="${x.i}"><div class="ah-bild">${x.url ? `<img alt="" src="${x.url}">` : esc(AH.endung(x.name).toUpperCase())}</div><div class="ah-kopf"><b>${esc(x.name)}</b> <small class="mut">${groesse(x.f.size)}</small></div>
    <button type="button" class="ah-x" data-ah="weg" aria-label="${esc(x.name)} aus der Liste nehmen">×</button><div class="ah-unten">${unten(x)}</div></li>`;
  const li = x => $(`.ah-datei[data-i="${x.i}"]`, D);
  const stand = () => { const n = Z.length, ok = $('footer button[value=ok]', D); ok.disabled = !n; ok.textContent = n ? `Hochladen (${n})` : 'Hochladen'; D.classList.toggle('ah-leer', !n); $('#ah-ziel', D).hidden = !n || !teilbar; };
  const auffrischen = (x, ganz = false) => { const l = li(x); if (ganz) $('.ah-unten', l).innerHTML = unten(x); else { $('.ah-schalter', l).innerHTML = schalter(x); $('.ah-folge', l).textContent = folge(x); } };
  const dazu = FL => {
    const nein = [], vor = Z.length;
    for (const f of FL) {
      if (!AH.annehmbar(f.name)) { nein.push(f.name); continue; }
      if (Z.some(x => x.name === f.name && x.f.size === f.size && x.f.lastModified === f.lastModified)) continue;   // schon in der Liste
      const x = { i: ++nr, f, name: f.name, kat: AH.artVorschlag(f.name, f.type), ausw: true, eigen: null, url: /^image\/(jpeg|png|webp|gif)/.test(f.type) ? URL.createObjectURL(f) : '' };
      Z.push(x); $('#ah-dateien', D).insertAdjacentHTML('beforeend', reihe(x));
    }
    if (vor < 2 && Z.length > 1) auffrischen(Z[0], true);   // ab zwei Dateien: Zuordnung je Datei
    $('#ah-nein', D).textContent = nein.length ? `${nein.map(n => `„${n}“`).join(', ')}: Diesen Dateityp nimmt der Server nicht an.` : ''; stand();
  };
  const L = await dialog('Anhänge hinzufügen', `<div class="ah-ziel" id="ah-ziel">${zielFelder(au, P, start, 'ah-z')}</div><ul id="ah-dateien" aria-label="Gewählte Dateien"></ul>
    <p class="ah-nein" id="ah-nein" role="alert"></p><div class="knopfreihe links ah-wahl"><button type="button" class="b" data-ah="dateien">＋ Dateien wählen</button><button type="button" class="b" data-ah="kamera">Foto aufnehmen</button></div>
    <p class="mut ah-hin nurpc">Oder Dateien in dieses Fenster ziehen.</p><input type="file" id="ah-wahl" multiple hidden aria-label="Dateien wählen"><input type="file" id="ah-kamera" accept="image/*" capture="environment" hidden aria-label="Foto aufnehmen">`, {
    breit: true, okText: 'Hochladen', beiOk: () => {
      const offen = Z.filter(x => !x.kat);
      for (const x of Z) { const s = $('select[data-ah=art]', li(x)); if (x.kat) s.removeAttribute('aria-invalid'); else s.setAttribute('aria-invalid', 'true'); }
      if (offen.length) { $('select[data-ah=art]', li(offen[0])).focus(); throw new Error(`Bitte die Art wählen: ${offen.map(x => x.name).join(', ')}`); }
      return Z.map(x => ({ name: x.name, f: x.f, kat: x.kat, ausw: x.ausw && !!kann(x)?.ja, ...zuordnung(au, zielVon(x)) }));
    } }, d => {
    D = d; d.classList.add('ah-dlg'); stand(); zielBinden(d, P, 'ah-z');
    const von = e => Z.find(x => String(x.i) === e.target.closest('.ah-datei')?.dataset.i);
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-ah]'), x = von(e), was = b?.dataset.ah; if (!b || b.tagName !== 'BUTTON') return;
      if (was === 'dateien') return $('#ah-wahl', d).click(); if (was === 'kamera') return $('#ah-kamera', d).click(); if (!x) return;
      if (was === 'ausw') { x.ausw = !x.ausw; auffrischen(x); $('[data-ah=ausw]', li(x)).focus(); }
      else if (was === 'eigen') { x.eigen = oben(); auffrischen(x, true); zielBinden(li(x), P, 'ah-e' + x.i); $('.ah-eigen select', li(x)).focus(); }
      else if (was === 'wie') { x.eigen = null; auffrischen(x, true); $('[data-ah=eigen], select', li(x)).focus(); }
      else if (was === 'weg') { const l = li(x), n = l.nextElementSibling || l.previousElementSibling; Z.splice(Z.indexOf(x), 1); if (x.url) URL.revokeObjectURL(x.url); l.remove(); stand(); (n ? $('[data-ah=weg]', n) : $('[data-ah=dateien]', d)).focus(); }
    });
    d.addEventListener('change', e => {
      if (e.target.type === 'file') { dazu([...e.target.files]); e.target.value = ''; return; }
      const x = von(e);
      if (x && e.target.dataset.ah === 'art') { x.kat = e.target.value; x.ausw = true; e.target.removeAttribute('aria-invalid'); $('form > .fehler', d).textContent = ''; auffrischen(x); }
      else if (x?.eigen) { x.eigen = { ...x.eigen, ...zielLesen(li(x), 'ah-e' + x.i) }; if (!x.eigen.anlage) x.eigen.anlage = start.anlage; auffrischen(x); }
      else if (e.target.closest('#ah-ziel')) for (const y of Z) if (!y.eigen) auffrischen(y);
    });
    d.addEventListener('dragover', e => e.preventDefault());
    d.addEventListener('drop', e => { e.preventDefault(); dazu([...e.dataTransfer.files]); });
    if (dateien.length) dazu(dateien);
  });
  for (const x of Z) if (x.url) URL.revokeObjectURL(x.url);
  if (!L) return;
  const ab = [];
  try {
    for (const x of L) ab.push({ ...x, id: await dateiAblegen({ anlage: x.anlage, name: x.name, kat: x.kat, bezug: x.bezug, blob: x.kat === 'Foto' ? await verkleinern(x.f, 2400) : x.f, meta: x.ganzerAuftrag ? { ganzerAuftrag: true } : null }) });
  } catch { toast(`${ab.length ? `Nur ${ab.length} von ${L.length} Dateien wurden` : 'Keine Datei wurde'} abgelegt: Der Speicher auf diesem Gerät reicht nicht.`, 'fehler'); }
  if (!ab.length) return;
  toast(mehrzahl(ab.length, 'Anhang abgelegt', 'Anhänge abgelegt') + (navigator.onLine === false ? ', wird später hochgeladen.' : '.')); UI.neuZeichnen(); bisHochgeladen();
  const W = ab.filter(x => x.ausw).map(x => ({ ...x, datei: x.f })); if (W.length) await auswerten(au, W);
}

// Dateien auf die Seite ziehen (am PC)
const zieht = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files') && e.target.closest?.('main') && !document.querySelector('dialog[open]') && ed() ? $('#au-anhaenge') : null;
document.addEventListener('dragover', e => { const z = zieht(e); if (z) { e.preventDefault(); z.classList.add('zieht'); } });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#au-anhaenge')?.classList.remove('zieht'); });
document.addEventListener('drop', e => { const z = zieht(e); if (!z) return; e.preventDefault(); z.classList.remove('zieht'); anhangDialog(K.au, K.P, { dateien: [...e.dataTransfer.files] }); });
/** Aus einem Schritt (Schritt › Dokumente): Auftrag für „＋ Anhang“ merken */
export const kontext = (au, P) => { K = { au, P }; };
