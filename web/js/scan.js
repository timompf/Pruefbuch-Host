// BMA Servicebuch – Codes live mit der Kamera lesen (aus dem Service Assistant v89): Anlagenkennung (QR), Zugangs-QR des Servers.
// Lesemodul: das beiliegende zxing (web/zxing, läuft ohne Netz). Ohne Kamera: Kennung eintippen.
import { $, esc, dialog, toast } from './kern.js';

let ZXP = null;
/** Lesemodul laden (einmal) */
export function zxLaden() {
  if (!ZXP) ZXP = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'zxing/zx.js';
    s.onload = () => { try { window.ZXingWASM.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? 'zxing/zxing_reader.wasm' : pre + p } }); ok(window.ZXingWASM); } catch (e) { ZXP = null; no(e); } };
    s.onerror = () => { ZXP = null; no(new Error('Das Lesemodul ließ sich nicht laden.')); };
    document.head.append(s);
  });
  return ZXP;
}
/** Codes in einem Bild (Datei, Blob oder ImageData) lesen → Texte */
export async function codesLesen(bild, formate = ['QRCode']) {
  const Z = await zxLaden();
  return (await Z.readBarcodes(bild, { formats: formate, tryHarder: true, maxNumberOfSymbols: 10 })).map(x => x.text).filter(Boolean);
}
/** Scanfenster mit Kamerabild. pruef(text) liefert das Ergebnis oder null (Code passt nicht → weiter scannen).
 *  hand = {name, platz, max}: Eingabefeld als Ersatz. Ergebnis: geprüfter Wert oder null (abgebrochen). */
export async function codeScan({ titel = 'Code scannen', hinweis = '', formate = ['QRCode'], pruef = t => t, hand = null } = {}) {
  const kamera = !!navigator.mediaDevices?.getUserMedia && isSecureContext;
  let strom = null, lauf = true, zuletzt = '';
  const d0 = dialog(titel, `<div id="scdlg">${hinweis ? `<p class="mut">${esc(hinweis)}</p>` : ''}
    ${kamera ? '<div class="scanbild"><video id="sc-v" playsinline muted autoplay></video></div><p class="mut klein" id="sc-st" aria-live="polite">Kamera wird gestartet …</p><button type="button" class="b klein" id="sc-licht" hidden>Licht</button>'
      : '<p class="hinweis" id="sc-st">Die Kamera steht hier nicht zur Verfügung (nur über https, in der App oder am Server selbst). Bitte von Hand eingeben.</p>'}
    ${hand ? `<label class="feld"><span>${esc(hand.name)}</span><input id="sc-hand" maxlength="${hand.max || 200}" placeholder="${esc(hand.platz || '')}" autocapitalize="characters"></label>` : ''}</div>`, {
    okText: 'Übernehmen', beiOk: d => { const v = $('#sc-hand', d)?.value.trim() || ''; const r = v && pruef(v); if (!r) throw new Error(hand ? `Bitte ${hand.name} eingeben oder einen Code scannen.` : 'Noch kein Code erkannt.'); return r; }
  });
  const st = t => { const e = $('#sc-st'); if (e) e.textContent = t; };
  if (kamera) (async () => {
    try {
      const Z = await zxLaden();
      strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
      const v = $('#sc-v'); if (!v || !lauf) { strom.getTracks().forEach(t => t.stop()); return; }
      v.srcObject = strom; await v.play().catch(() => {});
      st('Code in das Bild halten …');
      const spur = strom.getVideoTracks()[0], kann = spur.getCapabilities?.() || {};
      if (kann.torch) { const b = $('#sc-licht'); let an = false; b.hidden = false; b.onclick = () => { an = !an; spur.applyConstraints({ advanced: [{ torch: an }] }).catch(() => {}); b.classList.toggle('primaer', an); }; }
      const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
      while (lauf && v.isConnected) {
        if (v.videoWidth) {
          c.width = v.videoWidth; c.height = v.videoHeight; ctx.drawImage(v, 0, 0);
          let texte = [];
          try { texte = (await Z.readBarcodes(ctx.getImageData(0, 0, c.width, c.height), { formats: formate, tryHarder: true, maxNumberOfSymbols: 4 })).map(x => x.text).filter(Boolean); } catch (e) { /* nächstes Bild */ }
          for (const t of texte) {
            const r = pruef(t);
            if (r) { lauf = false; const dlg = $('#scdlg')?.closest('dialog'); dlg?._fertig?.(r); return; }
            if (t !== zuletzt) { zuletzt = t; st('Dieser Code passt nicht: ' + t.slice(0, 60)); }
          }
        }
        await new Promise(r => setTimeout(r, 180));
      }
    } catch (e) { st(e.name === 'NotAllowedError' ? 'Kein Zugriff auf die Kamera (Berechtigung abgelehnt). Bitte von Hand eingeben.' : 'Kamera nicht verfügbar: ' + (e.message || e.name)); }
  })();
  const erg = await d0;
  lauf = false; try { strom?.getTracks().forEach(t => t.stop()); } catch (e) { /* schon beendet */ }
  return erg || null;
}
/** Kennung einer Anlage aus einem gescannten Text: reine Kennung, „BMASB:…“, Adresse „…#/qr/KENNUNG“ oder „serviceassistant://a/KENNUNG“.
 *  Der Vorsatz wird abgetrennt, bevor die Kennung gesucht wird („SERVICEASSISTANT“ hat selbst 16 passende Zeichen). */
export function kennungAus(text) {
  const t = String(text || '').trim().replace(/^[a-z][a-z0-9+.-]*:\/\/.*[/#]/i, '').replace(/^BMASB:/i, '').toUpperCase();
  return /^[A-Z2-7]{16}$/.test(t) ? t : (t.match(/(?:^|[^A-Z2-7])([A-Z2-7]{16})(?:$|[^A-Z2-7])/)?.[1] || '');
}
export { toast };
