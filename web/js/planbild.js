// BMA Servicebuch – Beschriftungen aus den Seitenbildern eines Plans lesen (29.12.2026): Bild laden, im Hintergrund lesen (planleser.js), Fortschritt zeigen.
// Läuft im Browser und in der App ohne Verbindung; das Bild verlässt das Gerät dafür nicht.
import { $, esc, dialog } from './kern.js';
import { anleitungLink } from './wiki.js';
import { hol, speichere, dateiUrl, api } from './speicher.js';

const PUNKTE = 45e6, PUNKTE_HANDY = 16e6;   // größere Bilder werden verkleinert gelesen (Speicher)
const WICHTIG = /\d|^[A-ZÄÖÜ/]{2,6}$/, MIN_SICHER = 0.3, MAX_TEXTE = 3000;
async function bildPunkte(sid) {
  const bild = new Image(); bild.src = await dateiUrl(sid); await bild.decode();
  const grenze = matchMedia('(pointer:coarse)').matches ? PUNKTE_HANDY : PUNKTE, f = Math.min(1, Math.sqrt(grenze / (bild.naturalWidth * bild.naturalHeight)));
  const b = Math.max(1, Math.round(bild.naturalWidth * f)), h = Math.max(1, Math.round(bild.naturalHeight * f)), c = document.createElement('canvas'); c.width = b; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, b, h); g.drawImage(bild, 0, 0, b, h);
  const px = g.getImageData(0, 0, b, h).data; c.width = c.height = 0; return { px, b, h };
}
/** Fenster „Plan wird gelesen“; Ergebnis am Plan speichern → true, abgebrochen oder Fehler → false */
export async function bildLesen(planId) {
  const p = hol(planId), S = p.seiten || []; let w = null, zu = false;
  let fenster = null; const verlassen = () => fenster?._fertig(null);   // Seite gewechselt (Zurück-Taste): Lesen abbrechen, sonst stünde das Fenster über der neuen Seite
  const weg = () => { zu = true; w?.terminate(); removeEventListener('hashchange', verlassen); };
  const ok = await dialog('Plan wird gelesen', `<p>Beschriftungen werden im Bild gesucht. Je nach Größe dauert das bis zu einer Minute je Seite.</p>
    <p class="pb-stand"><progress id="pb-balken" max="1" value="0" aria-label="Fortschritt"></progress> <span id="pb-text" role="status">Seite 1 von ${S.length}</span></p>`, { knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button>' }, async d => {
    fenster = d; addEventListener('hashchange', verlassen);
    try {
      const texte = [];
      for (let i = 0; i < S.length; i++) {
        $('#pb-text', d).textContent = `Seite ${i + 1} von ${S.length}`;
        let B; try { B = await bildPunkte(S[i]); } catch (e) { throw new Error('Das Bild des Plans ist auf diesem Gerät nicht verfügbar. Mit Verbindung zum Server noch einmal versuchen.'); }
        if (zu) return;
        const t = await new Promise((gut, schlecht) => { w = w || new Worker(new URL('./planleser.js', import.meta.url), { type: 'module' });
          w.onmessage = e => { if (e.data.t) gut(e.data.t); else if (e.data.fehler) schlecht(new Error(e.data.fehler)); else $('#pb-balken', d).value = (i + e.data.anteil) / S.length; };
          w.onerror = () => schlecht(new Error('Das Lesen von Bildern ist mit diesem Browser nicht möglich.')); w.postMessage({ px: B.px.buffer, b: B.b, h: B.h }, [B.px.buffer]); });
        texte.push({ r: Math.round(B.h / B.b * 1e4) / 1e4, t: t.filter(x => x[5] >= MIN_SICHER && WICHTIG.test(x[0])).sort((a, b) => b[5] - a[5]).slice(0, MAX_TEXTE) });
      }
      if (zu) return;
      if (texte.some(s => s.t.length) || !p.texteBild) speichere('plan', planId, { texteBild: texte });   // eigenes Feld: der Text der PDF bleibt (planerkennung.js › texteVon)
      d._fertig('ok');
    } catch (e) { if (!zu) { $('.dlg-inhalt', d).innerHTML = `<p class="hinweis" role="alert">${esc(e.message)}</p>`; } }
  });
  weg(); return ok === 'ok';
}
/** Ab dieser Sicherheit gilt eine gelesene Nummer als sicher; darunter steht sie mit Bildausschnitt zum Vergleichen und ist nicht angehakt */
export const SICHER = 0.6;
const ZEIGEN = 80;
/** Unsicher gelesene Nummern zum Vergleichen und Berichtigen */
export const unsicherHtml = L => !L.length ? '' : `<details class="pe-unsicher" ${L.length <= 12 ? 'open' : ''}><summary>Unsicher gelesen – bitte vergleichen <small class="mut">${L.length}</small></summary><p class="mut klein">Stimmt die Nummer mit dem Bild überein: anhaken. Sonst berichtigen.</p>
  <ul class="pe-bilder">${L.slice(0, ZEIGEN).map((t, i) => `<li><canvas data-i="${i}" width="200" height="80" role="img" aria-label="Ausschnitt des Plans zu ${esc(t.ref)}"></canvas><span><input type="checkbox" data-un="${i}" aria-label="${esc(t.ref)} übernehmen"><input type="text" data-unref="${i}" value="${esc(t.ref)}" maxlength="12" aria-label="Nummer laut Plan"></span></li>`).join('')}</ul>${L.length > ZEIGEN ? `<p class="mut klein">Gezeigt werden die ersten ${ZEIGEN}. Der Rest folgt beim nächsten Erkennen.</p>` : ''}</details>`;
export function unsicherBinden(d, planId, L) { const C = [...d.querySelectorAll('.pe-bilder canvas')]; if (C.length) ausschnitteZeichnen(planId, C.map(c => ({ ...L[+c.dataset.i], c })));
  for (const i of d.querySelectorAll('[data-unref]')) i.addEventListener('input', () => { d.querySelector(`[data-un="${i.dataset.unref}"]`).checked = !!i.value.trim(); }); }
/** Angehakte unsichere Nummern mit der eingetragenen Nummer: [[Treffer, Text]] */
export const unsicherLesen = (d, L) => [...d.querySelectorAll('[data-un]:checked')].map(c => [L[+c.dataset.un], d.querySelector(`[data-unref="${c.dataset.un}"]`).value.trim()]);
/** Stehen im Plan keine Nummern als Text: aus dem Bild lesen oder dieselbe PDF noch einmal wählen → true, wenn gelesen wurde */
export async function texteHolen(planId, titel) {
  const p = hol(planId), n = (p.seiten || []).length, schon = !!p.texteBild;
  const w = await dialog(titel, `<p>${schon ? 'Im Bild dieses Plans wurden keine passenden Nummern erkannt.' : 'Im Text dieses Plans stehen keine passenden Nummern. Sie lassen sich aus dem Bild lesen.'}</p>
    <fieldset class="feld"><legend>Lesen aus</legend><label class="check"><input type="radio" name="pb-q" value="bild" checked> Bild des Plans</label><label class="check"><input type="radio" name="pb-q" value="pdf"> PDF des Plans (noch einmal wählen)</label></fieldset>
    <label class="feld" id="pb-pdf" hidden><span>PDF des Plans</span><input type="file" id="pe-datei" accept=".pdf,application/pdf"></label><p class="mut klein">Plan und Marker bleiben unverändert. ${anleitungLink('bedienung-plaene')}</p>`, {
    okText: schon ? 'Noch einmal lesen' : 'Lesen', beiOk: async d => {
      if ($('[name="pb-q"]:checked', d).value === 'bild') return 'bild';
      const f = $('#pe-datei', d).files[0]; if (!f) throw new Error('Bitte eine PDF-Datei wählen.');
      let T; try { T = (await api(`plan/texte?${new URLSearchParams({ anlage: p.anlage })}`, { methode: 'POST', roh: await f.arrayBuffer() })).texte || []; }
      catch (e) { throw new Error(e.code ? e.message : 'Zum Lesen der PDF ist die Verbindung zum Server nötig.'); }
      if (!T.some(s => s.t?.length)) throw new Error('Diese PDF enthält keinen lesbaren Text. Bitte „Bild des Plans“ wählen.');
      if (T.length !== n) throw new Error(`Die PDF hat ${T.length} ${T.length === 1 ? 'Seite' : 'Seiten'}, der Plan ${n}. Bitte dieselbe Datei wählen.`);
      speichere('plan', planId, { texte: T }); return 'pdf';
    }
  }, d => { const um = () => { $('#pb-pdf', d).hidden = $('[name="pb-q"]:checked', d).value !== 'pdf'; }; d.addEventListener('change', e => { if (e.target.id === 'pe-datei' && e.target.files.length) $('[name="pb-q"][value="pdf"]', d).checked = true; um(); }); });
  return w === 'bild' ? bildLesen(planId) : w === 'pdf';
}
/** Ausschnitte des Plans zu Treffern (x, y, h) als kleine Bilder in die Canvas-Elemente zeichnen: zum Vergleichen unsicher gelesener Nummern */
export async function ausschnitteZeichnen(planId, L) {
  const p = hol(planId), J = new Map(); for (const z of L) J.set(z.seite, [...(J.get(z.seite) || []), z]);
  for (const [seite, Z] of J) { try { const bild = new Image(); bild.src = await dateiUrl(p.seiten[seite - 1]); await bild.decode(); const B = bild.naturalWidth, H = bild.naturalHeight;
    for (const { c, x, y, h } of Z) { const s = Math.max(6, h * B), w = s * 8, z = s * 3.2; c.width = 200; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 80); g.imageSmoothingQuality = 'high'; g.drawImage(bild, x * B - w / 2, y * H - z / 2, w, z, 0, 0, 200, 80); } } catch (e) { /* ohne Bild bleibt das Feld leer */ } }
}
