// PNG (8 Bit, Palette/Grau/RGB/RGBA, ohne Zeilensprung) → { px: RGBA, b, h } für Tests ohne Browser
import { inflateSync } from 'node:zlib';
export function pngLesen(buf) {
  let i = 8, b = 0, h = 0, tiefe = 8, art = 0, pal = null; const teile = [];
  while (i < buf.length) {
    const n = buf.readUInt32BE(i), typ = buf.toString('latin1', i + 4, i + 8), d = buf.subarray(i + 8, i + 8 + n); i += 12 + n;
    if (typ === 'IHDR') { b = d.readUInt32BE(0); h = d.readUInt32BE(4); tiefe = d[8]; art = d[9]; } else if (typ === 'PLTE') pal = d; else if (typ === 'IDAT') teile.push(d);
  }
  const kan = { 0: 1, 2: 3, 3: 1, 6: 4 }[art], roh = inflateSync(Buffer.concat(teile)), zeile = Math.ceil(b * kan * tiefe / 8), bpp = Math.max(1, kan * tiefe >> 3), px = new Uint8ClampedArray(b * h * 4); let vor = new Uint8Array(zeile);
  for (let y = 0; y < h; y++) {
    const f = roh[y * (zeile + 1)], z = Uint8Array.from(roh.subarray(y * (zeile + 1) + 1, (y + 1) * (zeile + 1)));
    for (let x = 0; x < zeile; x++) {
      const l = x >= bpp ? z[x - bpp] : 0, o = vor[x], c = x >= bpp ? vor[x - bpp] : 0, p = l + o - c, pa = Math.abs(p - l), pb = Math.abs(p - o), pc = Math.abs(p - c);
      z[x] += f === 1 ? l : f === 2 ? o : f === 3 ? (l + o) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? l : pb <= pc ? o : c) : 0;
    }
    for (let x = 0; x < b; x++) {
      const q = (y * b + x) * 4, w = k => tiefe === 8 ? z[x * kan + k] : (z[x * tiefe >> 3] >> (8 - tiefe - (x * tiefe & 7))) & ((1 << tiefe) - 1);
      const v = art === 3 ? [0, 1, 2].map(k => pal[w(0) * 3 + k]) : art === 0 ? [w(0), w(0), w(0)] : [w(0), w(1), w(2)];
      px[q] = v[0]; px[q + 1] = v[1]; px[q + 2] = v[2]; px[q + 3] = 255;
    }
    vor = z;
  }
  return { px, b, h };
}
