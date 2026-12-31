// BMA Servicebuch – Anhänge: Dialoge „Anhänge hinzufügen“, „Angaben“ und „Neue Fassung“, für Auftrag und Anlage gleich (30.12.2026, aufgeteilt 31.12.2026).
// Beim Hochladen steht gleich fest, zu welcher Anlage und welchem Schritt eine Datei gehört, was sie ist und ob sie ausgewertet wird.
// Regeln: anhaenge.js (ohne Imports), Auswerten: anhangauswertung.js. Entwurf: docs/superpowers/specs/2026-12-31-anhaenge-buendeln-design.md
import { UI, $, esc, heute, dialog, frage, toast, mehrzahl, verkleinern, dateiWahl, felder, lesen } from './kern.js';
import { S, hol, dateiAblegen, dateiAngaben } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as AH from './anhaenge.js';
import { groesse } from './anhangdaten.js';
import { auswerten, kannAnlage } from './anhangauswertung.js';

const nameVon = p => PH.listenName(p);
const anlagenVon = K => K.au ? F.auftragAnlagen(K.au).map(hol).filter(Boolean) : [K.a];

// ---------------------------------------------------------------- Zuordnung: Anlage und Schritt
const ANGABEN = [['titel', 'Titel', 'text', { max: 200, platz: 'sonst der Dateiname' }], ['rev', 'Index', 'text', { max: 40, platz: 'z. B. C', optional: true }], ['datum', 'Stand vom', 'datum', { optional: true }], ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 300 }]];
const gefuellt = x => Object.fromEntries(Object.entries(x).filter(([, v]) => v));
const metaVon = x => Object.keys(x).length ? x : null;
const istPdf = f => /pdf$/i.test(f.type || f.name);
/** Namen der Dateien, die sich PDF nennen, aber keine sind (beschädigt oder falsch benannt) */
const keinePdf = async L => { const R = []; for (const f of L) if (istPdf(f) && !(await f.slice(0, 1024).text()).includes('%PDF')) R.push(`„${f.name}“`); return R; };
const keinePdfText = N => `${N.join(', ')} ${N.length > 1 ? 'sind keine lesbaren PDF-Dateien' : 'ist keine lesbare PDF-Datei'}.`;
/** Große PDF: Hinweis und „am Server verkleinern“ (ab 5 MB vorgewählt; die eigene Wahl bleibt) */
export const PDF_WARN = 5 * 1048576;
function kleinBlock(ziel) {
  let gewaehlt = null, stand = '';
  return { wert: () => !!$('#pla-klein', ziel())?.checked,
    zeigen(FL) {
      const L = FL.filter(istPdf), gross = L.filter(f => f.size >= PDF_WARN), z = ziel(), s = gross.map(f => f.name).join('|') + '#' + L.length; if (!z || s === stand) return; stand = s;
      z.innerHTML = `${gross.length ? `<p class="hinweis" id="plawarn">${gross.map(f => `${esc(f.name)} (${groesse(f.size)})`).join(', ')}: ab 5 MB dauert das Hochladen und Öffnen unterwegs spürbar länger.${S.server?.pdf_klein ? '' : ' Am Server ist kein Ghostscript eingerichtet, die Datei wird unverändert gespeichert.'}</p>` : ''}
        ${L.length && S.server?.pdf_klein ? `<label class="check"><input type="checkbox" id="pla-klein"${gewaehlt ?? gross.length > 0 ? ' checked' : ''}> PDF am Server verkleinern (Bilder auf 150 dpi)</label>` : ''}`;
      $('#pla-klein', z)?.addEventListener('change', e => { gewaehlt = e.target.checked; });
    } };
}
const artOptionen = w => `${w ? '' : '<option value="">Bitte wählen</option>'}${AH.ARTEN.map(a => `<option value="${esc(a.k)}"${a.k === w ? ' selected' : ''}>${esc(a.n)}</option>`).join('')}${w && !AH.ARTEN.some(a => a.k === w) ? `<option selected>${esc(w)}</option>` : ''}`;
/** Auswahl Anlage ('*' = ganzer Auftrag) und Schritt; nur was es zu wählen gibt */
function zielFelder(K, z, id, zusatz = '') {
  const AN = anlagenVon(K), P = K.P || [];
  return `${AN.length > 1 ? `<label class="feld"><span>Anlage</span><select id="${id}-anlage" ${zusatz}>${AN.map(a => `<option value="${esc(a.id)}"${z.anlage === a.id ? ' selected' : ''}>${esc(F.anlageTitel(a, true))}</option>`).join('')}<option value="*"${z.anlage === '*' ? ' selected' : ''}>ganzer Auftrag</option></select></label>` : ''}
    ${P.length ? `<label class="feld"><span>Schritt</span><select id="${id}-schritt" ${zusatz}><option value="">ohne Schritt</option>${P.map(p => `<option value="${esc(p.id)}"${z.schritt === p.id ? ' selected' : ''}>${esc(nameVon(p))}</option>`).join('')}</select></label>` : ''}`;
}
const zielLesen = (d, id) => ({ anlage: $(`#${id}-anlage`, d)?.value ?? '', schritt: $(`#${id}-schritt`, d)?.value ?? '' });
/** Wählt man einen Schritt, folgt die Anlage des Schritts; danach lässt sie sich ändern */
function zielBinden(d, P, id) {
  $(`#${id}-schritt`, d)?.addEventListener('change', e => { const a = P.find(p => p.id === e.target.value)?.anlage, s = $(`#${id}-anlage`, d); if (a && s && [...s.options].some(o => o.value === a)) s.value = a; });
}
const zuordnung = (K, z) => !K.au ? { anlage: K.a.id, bezug: '', ganzerAuftrag: false } : ({ anlage: z.anlage && z.anlage !== '*' ? z.anlage : F.auftragAnlagen(K.au)[0] || '', bezug: AH.bezugVon(K.au.id, z.schritt), ganzerAuftrag: z.anlage === '*' });

// ---------------------------------------------------------------- Dialog „Anhänge hinzufügen“
/** K = { au, P } (Auftrag) oder { a } (Anlage); schritt, anlage = Vorgabe (aus einem Schritt geöffnet), dateien = schon gewählt (hineingezogen), da = Anhänge, die es schon gibt
 *  → abgelegte Dateien (danach wird ausgewertet, was gewählt ist) */
export async function anhangDialog(K, { schritt = '', anlage = '', dateien = [], da = [], danach = () => {} } = {}) {
  const au = K.au || null, P = K.P || [], AN = anlagenVon(K), start = { schritt, anlage: anlage || P.find(p => p.id === schritt)?.anlage || AN[0]?.id || '' }, Z = [], teilbar = AN.length > 1 || P.length > 0; let nr = 0, D = null;
  const oben = () => { const z = zielLesen(D, 'ah-z'); return { anlage: z.anlage || start.anlage, schritt: z.schritt }; }, zielVon = x => x.eigen || oben();
  const kann = x => { const z = zuordnung(K, zielVon(x)); return AH.auswertbar(x.kat, x.name, kannAnlage(z.anlage, z.ganzerAuftrag)); };
  const folge = x => { const r = kann(x); return !r ? '' : !r.ja ? r.grund : x.ausw ? r.text : 'Wird nur abgelegt. Auswerten geht auch später.'; };
  const schalter = x => { const r = kann(x); if (!r) return ''; const an = r.ja && x.ausw;
    return `<button type="button" class="b schalter${an ? ' an' : ''}" role="switch" aria-checked="${an}" data-ah="ausw" aria-describedby="ah-f${x.i}"${r.ja ? '' : ' disabled'}>${an ? '✓ ' : ''}Auswerten</button>`; };
  const zu = x => !teilbar || Z.length < 2 && !x.eigen ? '' : x.eigen
    ? `<div class="ah-eigen">${zielFelder(K, x.eigen, 'ah-e' + x.i)}<button type="button" class="b klein" data-ah="wie">wie oben</button></div>` : '<p class="ah-wie">Zuordnung wie oben <button type="button" class="b mini ohnerand" data-ah="eigen">ändern</button></p>';
  const unten = x => `<div class="ah-art"><select aria-label="Art von ${esc(x.name)}" data-ah="art">${artOptionen(x.kat)}</select><span class="ah-schalter">${schalter(x)}</span></div><p class="ah-folge" id="ah-f${x.i}" aria-live="polite">${esc(folge(x))}</p>${zu(x)}`;
  const reihe = x => `<li class="ah-datei" data-i="${x.i}"><div class="ah-bild">${x.url ? `<img alt="" src="${x.url}">` : esc(AH.endung(x.name).toUpperCase())}</div><div class="ah-kopf"><b>${esc(x.name)}</b> <small class="mut">${groesse(x.f.size)}</small></div>
    <button type="button" class="ah-x" data-ah="weg" aria-label="${esc(x.name)} aus der Liste nehmen">×</button><div class="ah-unten">${unten(x)}</div>
    <details class="ah-genau"><summary>Titel, Index, Stand</summary><div class="raster">${felder(ANGABEN, {}, `ah-g${x.i}-`)}</div></details></li>`;
  const li = x => $(`.ah-datei[data-i="${x.i}"]`, D);
  const stand = () => { const n = Z.length, ok = $('footer button[value=ok]', D); ok.disabled = !n; ok.textContent = n ? `Hochladen (${n})` : 'Hochladen'; D.classList.toggle('ah-leer', !n); $('#ah-ziel', D).hidden = !n || !teilbar; klein.zeigen(Z.map(x => x.f)); };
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
  const klein = kleinBlock(() => $('#ah-klein', D));
  const L = await dialog('Anhänge hinzufügen', `<div class="ah-ziel" id="ah-ziel">${zielFelder(K, start, 'ah-z')}</div><ul id="ah-dateien" aria-label="Gewählte Dateien"></ul>
    <div id="ah-klein"></div>
    <p class="ah-nein" id="ah-nein" role="alert"></p><div class="knopfreihe links ah-wahl"><button type="button" class="b" data-ah="dateien">＋ Dateien wählen</button><button type="button" class="b" data-ah="kamera">Foto aufnehmen</button></div>
    <p class="mut ah-hin nurpc">Oder Dateien in dieses Fenster ziehen.</p><input type="file" id="ah-wahl" multiple hidden aria-label="Dateien wählen"><input type="file" id="ah-kamera" accept="image/*" capture="environment" hidden aria-label="Foto aufnehmen">`, {
    breit: true, okText: 'Hochladen', beiOk: async () => {
      const offen = Z.filter(x => !x.kat);
      for (const x of Z) { const s = $('select[data-ah=art]', li(x)); if (x.kat) s.removeAttribute('aria-invalid'); else s.setAttribute('aria-invalid', 'true'); }
      if (offen.length) { $('select[data-ah=art]', li(offen[0])).focus(); throw new Error(`Bitte die Art wählen: ${offen.map(x => x.name).join(', ')}`); }
      const kaputt = await keinePdf(Z.map(x => x.f)); if (kaputt.length) throw new Error(keinePdfText(kaputt));
      const schon = Z.filter(x => AH.doppelt(da, x.f));      // gleicher Name und gleiche Größe: nachfragen, nicht sperren
      if (schon.length && !await frage(schon.length === 1 ? 'Schon vorhanden' : 'Teilweise schon vorhanden', [`${schon.length === 1 ? 'Diese Datei liegt' : 'Diese Dateien liegen'} hier bereits mit gleichem Namen und gleicher Größe:`, ...schon.map(x => ['achtung', 'Schon da', x.name])], 'Trotzdem hochladen')) return false;
      return Z.map(x => ({ name: x.name, f: x.f, kat: x.kat, ausw: x.ausw && !!kann(x)?.ja, angaben: gefuellt(lesen($('.ah-genau', li(x)))), klein: klein.wert(), ...zuordnung(K, zielVon(x)) }));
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
    for (const x of L) ab.push({ ...x, id: await dateiAblegen({ anlage: x.anlage, name: x.name, kat: x.kat, bezug: x.bezug, blob: x.kat === 'Foto' ? await verkleinern(x.f, 2400) : x.f, meta: metaVon({ ...x.angaben, ...(x.ganzerAuftrag ? { ganzerAuftrag: true } : {}), ...(x.klein && istPdf(x.f) ? { klein: true } : {}) }) }) });
  } catch { toast(`${ab.length ? `Nur ${ab.length} von ${L.length} Dateien wurden` : 'Keine Datei wurde'} abgelegt: Der Speicher auf diesem Gerät reicht nicht.`, 'fehler'); }
  if (!ab.length) return;
  toast(mehrzahl(ab.length, 'Anhang abgelegt', 'Anhänge abgelegt') + (navigator.onLine === false ? ', wird später hochgeladen.' : '.')); UI.neuZeichnen(); danach();
  const W = ab.filter(x => x.ausw).map(x => ({ ...x, datei: x.f })); if (W.length) await auswerten(au, W);
}

// ---------------------------------------------------------------- Angaben, neue Fassung
/** Angaben einer abgelegten Datei ändern → true, wenn gespeichert */
export async function angabenDialog(K, f) {
  const frei = !!K.au && AH.umhaengbar(f.bezug), ziel = frei ? zielFelder(K, { anlage: f.meta?.ganzerAuftrag ? '*' : f.anlage, schritt: AH.schrittVon(f.bezug) }, 'ah-a') : '';
  const ok = await dialog(K.au ? 'Angaben und Zuordnung' : 'Angaben', `<p><b>${esc(f.name)}</b></p><div class="raster"><label class="feld"><span>Art</span><select id="ah-art">${artOptionen(f.kat)}</select></label>
    ${ziel}${felder(ANGABEN, f.meta || {})}${f.warte ? '' : felder([['gueltig', 'Gültige Fassung', 'check']], { gueltig: f.meta?.gueltig !== false })}</div>${!K.au || frei ? '' : `<p class="mut klein">${/^mangel:/.test(f.bezug) ? 'Das Foto gehört zu einem Mangel und bleibt dort.' : 'Die Datei gehört zu einem Lieferschein und bleibt dort.'}</p>`}`, {
    beiOk: d => ({ kat: $('#ah-art', d).value, ...lesen(d), ...(frei ? zuordnung(K, zielLesen(d, 'ah-a')) : {}) }) }, d => frei && zielBinden(d, K.P, 'ah-a'));
  if (!ok) return false;
  try { await dateiAngaben(f.id, ok); return true; } catch (e) { toast(e.message, 'fehler'); return false; }
}
/** Neue Fassung einer Datei: Die bisherige bleibt erhalten. Im laufenden Auftrag hochgeladen, gilt an der Anlage bis zum Abschluss die bisherige */
export async function fassungDialog(K, f) {
  const n = await dateiWahl(''); if (!n) return false;
  if (!AH.annehmbar(n.name)) { toast(`„${n.name}“: Diesen Dateityp nimmt der Server nicht an.`, 'fehler'); return false; }
  const kaputt = await keinePdf([n]); if (kaputt.length) { toast(keinePdfText(kaputt), 'fehler'); return false; }
  const lauf = K.au && !F.auftragFertig(K.au), name = f.meta?.titel || f.name, fremd = lauf && F.loeschOrt(f).auftrag?.id !== K.au.id; let D = null; const klein = kleinBlock(() => $('#ah-klein', D));
  const ok = await dialog('Neue Fassung', `<p>„${esc(n.name)}“ (${groesse(n.size)}) ersetzt „${esc(name)}“. Die bisherige Fassung bleibt erhalten${fremd ? ' und gilt an der Anlage, bis dieser Auftrag abgeschlossen ist' : ''}.</p>
    <div class="raster">${felder([['titel', 'Titel', 'text', { max: 200 }], ['rev', 'Index', 'text', { max: 40, platz: 'z. B. D', optional: true }], ['datum', 'Stand vom', 'datum', { optional: true }], ['notiz', 'Was hat sich geändert?', 'textlang', { zeilen: 2, max: 300, optional: true }]], { titel: f.meta?.titel || '', datum: heute() })}</div><div id="ah-klein"></div>`, {
    okText: 'Hochladen', beiOk: d => ({ ...gefuellt(lesen(d)), ...(klein.wert() ? { klein: true } : {}) }) }, d => { D = d; klein.zeigen([n]); });
  if (!ok) return false;
  const bezug = !K.au ? '' : fremd ? 'auftrag:' + K.au.id : f.bezug;
  await dateiAblegen({ anlage: f.anlage, name: n.name, kat: f.kat, bezug, blob: n, meta: { ...ok, ersetzt: f.id, ...(f.meta?.ganzerAuftrag && !fremd ? { ganzerAuftrag: true } : {}), ...(f.meta?.nurAuftrag && !fremd ? { nurAuftrag: true } : {}) } });
  toast('Neue Fassung abgelegt' + (navigator.onLine === false ? ', wird später hochgeladen.' : '.')); UI.neuZeichnen(); return true;
}
