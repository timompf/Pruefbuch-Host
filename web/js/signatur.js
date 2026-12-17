// BMA Servicebuch – Unterschrift als Strichdaten (seit 1.7.0, Spec 5). Rein, ohne Imports.
// Die Unterschrift wird nur als Striche (Punktfolgen, relativ 0…1) gespeichert und fest an das Dokument gebunden:
// h = SHA-256 über Striche, Prüfsumme des Dokuments, Zeit und Gerät. Kein Bild, kein toDataURL, keine Blob-URL; die Anzeige ist ein SVG-Pfad.
const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
export function sha256(text) {
  const b = new TextEncoder().encode(String(text)), l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n); m.set(b); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8); dv.setUint32(n - 8, Math.floor(l / 2 ** 29));
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), W = new Uint32Array(64), r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) W[i] = (r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3)) + W[i - 16] + (r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10)) + W[i - 7];
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) { const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) >>> 0; h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0; }
    H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
}
/** stabile Zeichenkette eines Werts (Schlüssel sortiert) */
const stabil = v => Array.isArray(v) ? `[${v.map(stabil).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stabil(v[k])).join(',')}}` : JSON.stringify(v ?? null);
/** Eintrag ohne Unterschriftsfelder (Revision: Person bleibt mit allen Angaben, die alte Unterschrift entfällt) */
export const ohneUnterschrift = ({ striche, bild, svg, h, geraet, ts, sid, ...rest }) => rest;   // bild: PNG-Unterschrift bis 1.6
export const dokHash = inhalt => sha256(stabil(inhalt));
const runden = S => (S || []).map(st => (st || []).map(([x, y]) => [Math.round(+x * 1e4) / 1e4, Math.round(+y * 1e4) / 1e4]));
export function signaturBinden(striche, dok, ts, geraet) {
  const s = runden(striche);
  return { striche: s, ts, geraet, h: sha256(stabil(s) + '|' + dok + '|' + ts + '|' + geraet) };
}
export const signaturPruefen = (sig, dok) => !!sig?.striche && sig.h === sha256(stabil(runden(sig.striche)) + '|' + dok + '|' + sig.ts + '|' + sig.geraet);
// ---------------------------------------------------------------- Lastenheft 16.12.2026 (2.6, E): Siegel und zweistufige Unterschrift
/** Inhalt eines Dokuments, den das Siegel schützt (Titel, Kopf, Blöcke) */
export const dokInhalt = d => ({ titel: d?.titel ?? '', kopf: d?.kopf ?? null, bloecke: d?.bloecke ?? [] });
/** Siegel: Hash des Inhalts, wer, wann. Danach unterschreiben alle Rollen dieses Siegel (auch offline auf verschiedenen Geräten) */
export const siegeln = (inhalt, von, ts) => ({ h: dokHash(inhalt), ts, von });
/** Unterschrift gilt, wenn sie an das Siegel gebunden ist und der Inhalt noch zum Siegel passt */
export const unterschriftGueltig = (us, siegel, inhalt) => !!(us && siegel?.h) && signaturPruefen(us, siegel.h) && dokHash(inhalt) === siegel.h;
/** Feldschlüssel der Unterschrift einer Rolle: „Errichter“ → us_errichter, „Prüfer“ → us_pruefer */
export const rolleSchluessel = r => 'us_' + String(r).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
/** Stand: entwurf (ohne Siegel) · versiegelt (keine Unterschrift) · teilweise · vollstaendig (alle Rollen) · ungueltig (Inhalt oder eine Unterschrift passt nicht) */
export function dokStand(d) {
  if (!d?.siegel?.h) return 'entwurf';
  const inhalt = dokInhalt(d); if (dokHash(inhalt) !== d.siegel.h) return 'ungueltig';
  const U = Object.entries(d).filter(([k, v]) => k.startsWith('us_') && v && !v.weg);
  if (U.some(([, v]) => !unterschriftGueltig(v, d.siegel, inhalt))) return 'ungueltig';
  if (!U.length) return 'versiegelt';
  const R = Array.isArray(d.rollen) ? d.rollen : [];
  return R.every(r => d[rolleSchluessel(r)] && !d[rolleSchluessel(r)].weg) ? 'vollstaendig' : 'teilweise';
}
/** Lastenheft 16.12.2026 (2.6, E5): Punkt der um 90° gedreht dargestellten Zeichenfläche (Handy hochkant, Feld quer) in Feldkoordinaten
 *  zurückrechnen (beide relativ 0…1): gedreht → [y, 1 − x] */
export const drehePunkt = ([x, y], gedreht) => gedreht ? [y, 1 - x] : [x, y];
export function signaturSvg(striche, breite = 300, hoehe = 100) {
  const d = (striche || []).filter(s => s.length).map(s => 'M' + s.map(([x, y]) => `${Math.round(x * breite * 10) / 10} ${Math.round(y * hoehe * 10) / 10}`).join(' L')).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="sigsvg" viewBox="0 0 ${breite} ${hoehe}" width="${breite}" height="${hoehe}"><path d="${d}" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
/** Anzeige einer Unterschrift: neue als SVG-Pfad, alte (bis 1.6, PNG) bleiben lesbar */
export const sigHtml = (s, breite = 300, hoehe = 100) => !s ? '' : s.striche ? signaturSvg(s.striche, breite, hoehe) : s.bild ? `<img src="${String(s.bild).replace(/"/g, '')}" alt="Unterschrift">` : '';
export const hatSig = s => !!(s && (s.striche?.length || s.bild));
/** Gerätename für die Bindung (ohne persönliche Daten): Kennung des Browsers/Geräts */
export function geraetKennung() { try { let k = localStorage.getItem('servicebuch-geraet'); if (!k) { k = Math.random().toString(36).slice(2, 10); localStorage.setItem('servicebuch-geraet', k); } return 'G-' + k; } catch (e) { return 'G-?'; } }
const zeit = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
/** Unterschrift jetzt an ein Dokument binden (Kennung des Protokolls/Dokuments) */
export const sigBinden = (striche, dok) => signaturBinden(striche, dok, zeit(), geraetKennung());
