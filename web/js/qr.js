// BMA Servicebuch – QR-Anlagenkennung (aus dem Service Assistant v84): zufällige Kennung ohne Kundendaten, Anlagenschild als SVG zum Drucken/Gravieren,
// Scan mit der Kamera des Geräts (Handy-Kamera öffnet die Adresse direkt; im Programm live über das Lesemodul in scan.js, sonst Eingabe der Kennung).
// Eine Kennung, die das Gerät nicht kennt, wird beim Server nachgeschlagen und die Anlage nachgeladen.
// QR-Erzeugung: Byte-Modus, Fehlerkorrektur M, Versionen 1–4 (bis 62 Byte) – Übertragung des Python-Codes aus dem Service Assistant.
import { codeScan, kennungAus } from './scan.js';
import { A, $, esc, dialog, toast } from './kern.js';
import { hol, liste, speichere, api, plusAnlage } from './speicher.js';
import * as F from './fach.js';

const QV = { 1: [16, 10, 1], 2: [28, 16, 1], 3: [44, 26, 1], 4: [64, 18, 2] }, QA = { 2: 18, 3: 22, 4: 26 };
const EXP = new Array(512).fill(0), LOG = new Array(256).fill(0);
{ let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
function rs(daten, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) { const neu = new Array(gen.length + 1).fill(0); gen.forEach((g, j) => { neu[j] ^= g; neu[j + 1] ^= g ? EXP[(LOG[g] + i) % 255] : 0; }); gen = neu; }
  let rest = new Array(n).fill(0);
  for (const b of daten) { const f = b ^ rest[0]; rest = rest.slice(1).concat(0); if (f) for (let j = 0; j < n; j++) if (gen[j + 1]) rest[j] ^= EXP[(LOG[gen[j + 1]] + LOG[f]) % 255]; }
  return rest;
}
export function qrMatrix(text) {
  const daten = [...new TextEncoder().encode(text)];
  const ver = [1, 2, 3, 4].find(v => daten.length + 2 <= QV[v][0]); if (!ver) throw new Error('Text zu lang für den QR-Code.');
  const [nDat, nEc, bl] = QV[ver];
  let bits = '0100' + daten.length.toString(2).padStart(8, '0') + daten.map(b => b.toString(2).padStart(8, '0')).join('');
  bits += '0'.repeat(Math.min(4, nDat * 8 - bits.length)); bits += '0'.repeat((8 - bits.length % 8) % 8);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8), 2));
  for (let i = 0; cw.length < nDat; i++) cw.push(i % 2 === 0 ? 0xEC : 0x11);
  const je = nDat / bl, B = Array.from({ length: bl }, (_, i) => cw.slice(i * je, (i + 1) * je)), E = B.map(b => rs(b, nEc));
  const strom = []; for (let i = 0; i < je; i++) for (let b = 0; b < bl; b++) strom.push(B[b][i]); for (let i = 0; i < nEc; i++) for (let b = 0; b < bl; b++) strom.push(E[b][i]);
  const sbits = strom.map(c => c.toString(2).padStart(8, '0')).join(''), n = 17 + 4 * ver;
  const M = Array.from({ length: n }, () => new Array(n).fill(null));
  const finder = (r0, c0) => { for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) { const rr = r0 + r, cc = c0 + c; if (rr >= 0 && rr < n && cc >= 0 && cc < n) M[rr][cc] = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)); } };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
  for (let i = 8; i < n - 8; i++) M[6][i] = M[i][6] = i % 2 === 0;
  if (QA[ver]) { const a = QA[ver]; for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) M[a + r][a + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1; }
  M[n - 8][8] = true;
  const res = [...Array.from({ length: 9 }, (_, i) => [8, i]), ...Array.from({ length: 9 }, (_, i) => [i, 8]), ...Array.from({ length: 8 }, (_, i) => [8, n - 1 - i]), ...Array.from({ length: 8 }, (_, i) => [n - 1 - i, 8])];
  for (const [r, c] of res) if (M[r][c] === null) M[r][c] = false;
  const fest = M.map(z => z.map(x => x !== null));
  let k = 0, c = n - 1, hoch = true;
  while (c > 0) { if (c === 6) c--; for (const r of hoch ? Array.from({ length: n }, (_, i) => n - 1 - i) : Array.from({ length: n }, (_, i) => i)) for (const cc of [c, c - 1]) if (!fest[r][cc]) { M[r][cc] = k < sbits.length && sbits[k] === '1'; k++; } hoch = !hoch; c -= 2; }
  const masken = [(r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0];
  const fbits = m => { const d = m; let x = d << 10; for (let i = 14; i >= 10; i--) if ((x >> i) & 1) x ^= 0x537 << (i - 10); return ((d << 10) | x) ^ 0x5412; };
  const fertig = m => {
    const Q = M.map((z, r) => z.map((v, c) => fest[r][c] ? v : (v !== masken[m](r, c))));
    const f = fbits(m), b = Array.from({ length: 15 }, (_, i) => !!((f >> i) & 1));
    for (let i = 0; i < 6; i++) Q[8][i] = b[14 - i]; Q[8][7] = b[8]; Q[8][8] = b[7]; Q[7][8] = b[6];
    for (let i = 0; i < 6; i++) Q[5 - i][8] = b[5 - i]; for (let i = 0; i < 7; i++) Q[n - 1 - i][8] = b[14 - i]; for (let i = 0; i < 8; i++) Q[8][n - 8 + i] = b[7 - i];
    return Q;
  };
  const strafe = Q => {
    let p = 0; const T = Q[0].map((_, i) => Q.map(z => z[i]));
    for (const zeilen of [Q, T]) for (const z of zeilen) { let lauf = 1; for (let i = 1; i < n; i++) { if (z[i] === z[i - 1]) lauf++; else { if (lauf >= 5) p += lauf - 2; lauf = 1; } } if (lauf >= 5) p += lauf - 2; const s = z.map(x => x ? '1' : '0').join(''); p += 40 * ((s.match(/10111010000/g) || []).length + (s.match(/00001011101/g) || []).length); }
    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) if (Q[r][c] === Q[r][c + 1] && Q[r][c] === Q[r + 1][c] && Q[r][c] === Q[r + 1][c + 1]) p += 3;
    const dunkel = Math.floor(Q.flat().filter(Boolean).length * 100 / (n * n)); return p + 10 * Math.floor(Math.abs(dunkel - 50) / 5);
  };
  let best = null, bs = Infinity; for (let m = 0; m < 8; m++) { const Q = fertig(m), s = strafe(Q); if (s < bs) { bs = s; best = Q; } }
  return best;
}
export function qrSvg(text, unten = '', mm = 40) {
  const Q = qrMatrix(text), n = Q.length, rz = 4, g = n + 2 * rz, th = unten ? 5 : 0;
  const pfad = Q.flatMap((z, r) => z.map((v, c) => v ? `M${c + rz},${r + rz}h1v1h-1z` : '')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${mm}mm" height="${(mm * (g + th) / g).toFixed(2)}mm" viewBox="0 0 ${g} ${g + th}"><rect width="${g}" height="${g + th}" fill="#fff"/><path d="${pfad}" fill="#000"/>${unten ? `<text x="${g / 2}" y="${g + th - 2.2}" font-family="Arial,Helvetica,sans-serif" font-size="${Math.min(3.2, 1.75 * g / Math.max(8, unten.length))}" font-weight="700" text-anchor="middle" fill="#000">${esc(unten)}</text>` : ''}</svg>`;
}
const neueKennung = () => { const z = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', r = crypto.getRandomValues(new Uint8Array(16)); return [...r].map(b => z[b % 32]).join(''); };
export function qrInhalt(k) { const u = `${location.origin}${location.pathname.replace(/index\.html$/, '')}#/qr/${k}`; return new TextEncoder().encode(u).length <= 62 ? u : 'BMASB:' + k; }
export function kennungVon(a, anlegen = false) { if (/^[A-Z2-7]{16}$/.test(a.qr || '')) return a.qr; if (!anlegen) return ''; const k = neueKennung(); speichere('anlage', a.id, { qr: k }); return k; }
A.qrSchild = async el => {
  const a = hol(el.dataset.id), k = kennungVon(a, true), firma = F.vorgaben().firma;
  const svg = qrSvg(qrInhalt(k), firma);
  await dialog('Anlagenkennung (QR)', `<p class="mut">Zufällige Kennung ohne Kundendaten. Ein Scan mit der Handy-Kamera öffnet die Anlage im Servicebuch – nur für angemeldete Benutzer, die die Anlage sehen dürfen.</p>
    <div class="qrbild">${svg}</div><p>Kennung: <code>${k}</code><br><small class="mut">${esc(qrInhalt(k))}</small></p>`, { knoepfe: `<button type="button" class="b" data-a="qrSvgLaden" data-k="${k}">Als SVG speichern (Gravurschild)</button><button type="button" class="b" data-a="qrDruck" data-k="${k}">Drucken</button><button type="button" class="b primaer" data-zu>Schließen</button>` });
};
A.qrSvgLaden = async el => { const { herunterladen } = await import('./kern.js'); herunterladen(`anlagenschild-${el.dataset.k.slice(0, 6)}.svg`, qrSvg(qrInhalt(el.dataset.k), F.vorgaben().firma), 'image/svg+xml'); };
A.qrDruck = async el => { const { drucken } = await import('./protokoll.js'); drucken(`<!DOCTYPE html><html><body style="margin:10mm">${qrSvg(qrInhalt(el.dataset.k), F.vorgaben().firma, 40)}</body></html>`); };
/** #/qr/KENNUNG: Anlage öffnen (nur, wenn sie auf diesem Gerät sichtbar ist) */
export function qrOeffnen(el, k) {
  const K = kennungAus(k);
  const a = K && liste('anlage', x => x.qr === K)[0];
  if (a) { location.replace('#/anlage/' + a.id); return; }
  const fehlt = t => { el.innerHTML = `<h1>Anlage nicht gefunden</h1><p>${esc(t)}</p><p><a href="#/">Zur Übersicht</a></p>`; };
  if (!K) return fehlt('Das ist keine Anlagenkennung.');
  // Die Anlage liegt nicht auf diesem Gerät (z. B. „nur zugewiesene Anlagen“ oder noch nicht abgeglichen): beim Server nachfragen und nachladen
  el.innerHTML = '<h1>Anlage wird gesucht …</h1><p class="mut">Die Kennung ist auf diesem Gerät nicht bekannt. Frage beim Server nach …</p>';
  api('qr/' + K).then(async r => {
    await plusAnlage(r.anlage);
    if (hol(r.anlage)) { toast('Anlage vom Server nachgeladen.'); location.replace('#/anlage/' + r.anlage); }
    else fehlt('Die Anlage ließ sich nicht nachladen. Bitte „Jetzt abgleichen“ und erneut scannen.');
  }).catch(e => fehlt(e.code === 404 ? 'Zu dieser Kennung wird nichts angezeigt (unbekannt oder für dich nicht freigegeben).' : `Die Kennung ist auf diesem Gerät nicht bekannt, und der Server ist nicht erreichbar (${e.message}). Mit Verbindung erneut scannen.`));
}
A.qrScannen = async () => {
  const k = await codeScan({ titel: 'Anlagenkennung scannen', hinweis: 'QR-Code des Anlagenschilds in das Bild halten.', formate: ['QRCode'], pruef: t => kennungAus(t) || null, hand: { name: 'Kennung (16 Zeichen)', max: 80 } });
  if (k) location.hash = '#/qr/' + k;
};
