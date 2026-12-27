// BMA Servicebuch – Texte eines PDF mit ihrer Lage (27.12.2026), rein, ohne Imports. Liest auch Schriften mit Zeichen-Nummern (Identity-H mit ToUnicode, z. B. von
// „Microsoft Print to PDF“, Chrome, Excel). Kein Bild, keine Seitenbeschreibung: nur, was für Tabellen in PDF-Form nötig ist. Test: tests/notdienstimport_test.mjs
const LAT = new TextDecoder('latin1'), text = u => LAT.decode(u);
const lat1 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return s; };      // Byte = Zeichen (TextDecoder latin1 ist windows-1252)
const bytes = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const LEER = /[\0\t\n\f\r ]/, ENDE = /[\0\t\n\f\r ()<>[\]{}/%]/;

/** Zerlegt PDF-Syntax in Werte: Zahl, {n: Name}, {s: Zeichenkette (Bytes)}, Liste, Map (Wörterbuch), {r: Nummer} (Verweis), {op: Befehl}, undefined = Ende */
class Leser {
  constructor(s, p = 0) { this.s = s; this.p = p; }
  weiter() { const s = this.s; for (;;) { while (this.p < s.length && LEER.test(s[this.p])) this.p++; if (s[this.p] !== '%') return; while (this.p < s.length && s[this.p] !== '\n' && s[this.p] !== '\r') this.p++; } }
  wert(verweise = true) {
    this.weiter(); const s = this.s, c = s[this.p];
    if (c === undefined) return undefined;
    if (c === '/') { let e = this.p + 1; while (e < s.length && !ENDE.test(s[e])) e++; const n = s.slice(this.p + 1, e).replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))); this.p = e; return { n }; }
    if (c === '(') return this.klammer();
    if (c === '<' && s[this.p + 1] === '<') { this.p += 2; const m = new Map(); for (;;) { this.weiter(); if (s.startsWith('>>', this.p)) { this.p += 2; return m; } const k = this.wert(verweise); if (k === undefined) return m; if (!k || k.n === undefined) continue; m.set(k.n, this.wert(verweise)); } }
    if (c === '<') { const e = s.indexOf('>', this.p); if (e < 0) { this.p = s.length; return undefined; } let h = s.slice(this.p + 1, e).replace(/[^0-9a-fA-F]/g, ''); this.p = e + 1; if (h.length % 2) h += '0'; return { s: h.replace(/../g, x => String.fromCharCode(parseInt(x, 16))) }; }
    if (c === '[') { this.p++; const L = []; for (;;) { this.weiter(); if (this.p >= s.length) return L; if (s[this.p] === ']') { this.p++; return L; } L.push(this.wert(verweise)); } }
    if (c === ']' || c === '>' || c === ')' || c === '{' || c === '}') { this.p++; return { op: c }; }
    let e = this.p; while (e < s.length && !ENDE.test(s[e])) e++;
    const w = s.slice(this.p, e); this.p = e;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      if (verweise && /^\d+$/.test(w)) { const m = /^[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R(?![A-Za-z0-9])/.exec(s.slice(this.p, this.p + 24)); if (m) { this.p += m[0].length; return { r: +w }; } }
      return +w;
    }
    return { op: w };
  }
  klammer() {
    const s = this.s; let t = 1, o = ''; this.p++;
    for (; this.p < s.length; this.p++) {
      const c = s[this.p];
      if (c === '\\') { const n = s[++this.p], okt = /^[0-7]{1,3}/.exec(s.slice(this.p, this.p + 3)); if (okt) { o += String.fromCharCode(parseInt(okt[0], 8) & 255); this.p += okt[0].length - 1; } else if (n === '\r') { if (s[this.p + 1] === '\n') this.p++; } else if (n !== '\n') o += ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' })[n] ?? n ?? ''; continue; }
      if (c === '(') t++; else if (c === ')' && !--t) { this.p++; break; }
      o += c;
    }
    return { s: o };
  }
}
function ascii85(s) {
  const o = []; let g = [];
  for (const c of s.replace(/^\s*<~/, '')) { if (c === '~') break; if (c === 'z' && !g.length) { o.push(0, 0, 0, 0); continue; } if (c < '!' || c > 'u') continue; g.push(c.charCodeAt(0) - 33); if (g.length === 5) { const v = g.reduce((a, x) => a * 85 + x, 0); o.push((v / 16777216) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255); g = []; } }
  if (g.length > 1) { const n = g.length - 1; while (g.length < 5) g.push(84); const v = g.reduce((a, x) => a * 85 + x, 0); o.push(...[(v / 16777216) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255].slice(0, n)); }
  return new Uint8Array(o);
}
/** Entpacken; ein beschädigtes oder abgeschnittenes Stück liefert, was bis dahin lesbar war */
async function entpacken(u8) {
  const r = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(), L = []; let n = 0;
  try { for (;;) { const { done, value } = await r.read(); if (done) break; L.push(value); n += value.length; if (n > 6e7) break; } } catch (e) { /* Rest unlesbar */ }
  const o = new Uint8Array(n); let p = 0; for (const x of L) { o.set(x, p); p += x.length; } return o;
}
class Dokument {
  constructor(u8) { this.O = new Map(); this.s = lat1(u8); }
  hol(v) { for (let i = 0; i < 20 && v && v.r !== undefined; i++) v = this.O.get(v.r)?.wert; return v; }
  feld(m, k) { return m instanceof Map ? this.hol(m.get(k)) : undefined; }
  async laden() {
    const s = this.s, re = /(\d+)[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+obj/g; let m; const pakete = [];
    while ((m = re.exec(s))) {
      const L = new Leser(s, re.lastIndex), wert = L.wert(), o = { wert }; L.weiter();
      if (wert instanceof Map && s.startsWith('stream', L.p)) {
        let a = L.p + 6; if (s[a] === '\r') a++; if (s[a] === '\n') a++;
        const len = wert.get('Length'); let e = typeof len === 'number' && /^\s*endstream/.test(s.slice(a + len, a + len + 14)) ? a + len : -1;
        if (e < 0) { e = s.indexOf('endstream', a); if (e < 0) e = s.length; else if (s[e - 1] === '\n') e -= s[e - 2] === '\r' ? 2 : 1; else if (s[e - 1] === '\r') e--; }
        o.a = a; o.e = e; L.p = e;
        if (wert.get('Type')?.n === 'ObjStm') pakete.push(o);
        if (wert.get('Type')?.n === 'XRef' && wert.has('Encrypt')) this.zu = true;
      }
      this.O.set(+m[1], o); re.lastIndex = Math.max(L.p, re.lastIndex);
    }
    const t = s.lastIndexOf('trailer'); if (t >= 0) { const w = new Leser(s, t + 7).wert(); if (w instanceof Map && w.has('Encrypt')) this.zu = true; }
    if (this.zu) throw new Error('Das PDF ist geschützt (verschlüsselt) und lässt sich nicht lesen. Bitte ohne Schutz speichern.');
    for (const o of pakete) {      // gepackte Objekte (ab PDF 1.5)
      const d = lat1(await this.strom(o)), K = new Leser(d), n = this.feld(o.wert, 'N') || 0, first = this.feld(o.wert, 'First') || 0, P = [];
      for (let i = 0; i < n; i++) P.push([K.wert(false), K.wert(false)]);
      for (const [nr, ab] of P) if (typeof nr === 'number' && typeof ab === 'number' && !this.O.has(nr)) this.O.set(nr, { wert: new Leser(d, first + ab).wert() });
    }
  }
  async strom(o) {
    if (!o || o.a === undefined) return new Uint8Array();
    let u = bytes(this.s.slice(o.a, o.e)); const f = this.feld(o.wert, 'Filter');
    for (const x of Array.isArray(f) ? f.map(y => this.hol(y)) : f ? [f] : []) { if (x?.n === 'FlateDecode' || x?.n === 'Fl') u = await entpacken(u); else if (x?.n === 'ASCII85Decode' || x?.n === 'A85') u = ascii85(lat1(u)); else return new Uint8Array(); }
    return u;
  }
  objekt(v) { let o = v; for (let i = 0; i < 20 && o && o.r !== undefined; i++) { const x = this.O.get(o.r); if (!x) return null; if (x.wert?.r !== undefined) { o = x.wert; continue; } return x; } return null; }
  seiten() {
    const L = [], da = new Set();
    const geh = (v, erbe) => { const m = this.hol(v); if (!(m instanceof Map) || da.has(m)) return; da.add(m); const e = { Resources: m.get('Resources') ?? erbe.Resources, Rotate: m.get('Rotate') ?? erbe.Rotate }; const k = this.feld(m, 'Kids'); if (Array.isArray(k)) k.forEach(x => geh(x, e)); else L.push({ m, ...e }); };
    for (const o of this.O.values()) if (o.wert instanceof Map && o.wert.get('Type')?.n === 'Catalog') geh(o.wert.get('Pages'), {});
    if (!L.length) for (const o of this.O.values()) if (o.wert instanceof Map && o.wert.get('Type')?.n === 'Page') geh(o.wert, {});
    return L;
  }
  async schrift(v) {
    const f = this.hol(v), zwei = this.feld(f, 'Subtype')?.n === 'Type0', o = f instanceof Map && this.objekt(f.get('ToUnicode'));
    const weite = this.breiten(f, zwei);
    if (!o) return { zwei, karte: null, weite };
    const L = new Leser(lat1(await this.strom(o))), karte = new Map(), zahl = s => [...s].reduce((a, c) => a * 256 + c.charCodeAt(0), 0); let St = [], breite = 0;
    const u16 = s => { let r = ''; for (let i = 0; i + 1 < s.length; i += 2) r += String.fromCharCode(s.charCodeAt(i) * 256 + s.charCodeAt(i + 1)); return r; };
    for (let w; (w = L.wert(false)) !== undefined;) {
      if (w?.op === undefined) { St.push(w); continue; }
      if (w.op === 'endcodespacerange') for (const x of St) if (x?.s) breite = Math.max(breite, x.s.length);
      if (w.op === 'endbfchar') for (let i = 0; i + 1 < St.length; i += 2) if (St[i]?.s && St[i + 1]?.s !== undefined) karte.set(zahl(St[i].s), u16(St[i + 1].s));
      if (w.op === 'endbfrange') for (let i = 0; i + 2 < St.length; i += 3) {
        if (!St[i]?.s || !St[i + 1]?.s) continue; const a = zahl(St[i].s), b = Math.min(zahl(St[i + 1].s), a + 65535), z = St[i + 2];
        if (Array.isArray(z)) z.forEach((x, j) => x?.s !== undefined && karte.set(a + j, u16(x.s))); else if (z?.s) { const q = u16(z.s), l = q.charCodeAt(q.length - 1); for (let c = a; c <= b; c++) karte.set(c, q.slice(0, -1) + String.fromCharCode(l + c - a)); }
      }
      St = [];
    }
    return { zwei: breite ? breite === 2 : zwei, karte, weite };
  }
  /** Zeichenbreiten in Tausendsteln der Schriftgröße: Funktion Zeichen-Nummer → Breite */
  breiten(f, zwei) {
    const W = new Map(); let std = zwei ? 1000 : 500;
    if (zwei) {
      const n = this.hol(this.feld(f, 'DescendantFonts')?.[0]), L = this.feld(n, 'W'); std = this.feld(n, 'DW') ?? 1000;
      if (Array.isArray(L)) for (let i = 0; i < L.length;) { const a = this.hol(L[i]), b = this.hol(L[i + 1]); if (Array.isArray(b)) { b.forEach((x, j) => W.set(a + j, this.hol(x))); i += 2; } else { for (let c = a; c <= Math.min(b, a + 65535); c++) W.set(c, this.hol(L[i + 2])); i += 3; } }
    } else { const L = this.feld(f, 'Widths'), a = this.feld(f, 'FirstChar') || 0; if (Array.isArray(L)) L.forEach((x, j) => W.set(a + j, this.hol(x))); }
    return c => { const w = W.get(c); return typeof w === 'number' ? w : std; };
  }
}
const mal = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
/** Alle Textstücke: [{seite, x, y, text}] – x nach rechts, y nach unten (Grundlinie), x2 = rechtes Ende */
export async function pdfTexte(u8) {
  if (!text(u8.subarray(0, 1024)).includes('%PDF-')) throw new Error('Das ist kein PDF.');
  if (typeof DecompressionStream === 'undefined') throw new Error('Dieser Browser kann PDF-Dateien nicht lesen. Bitte die Excel-Datei nehmen.');
  const D = new Dokument(u8), out = []; await D.laden();
  const SF = new Map(), schrift = async v => { const k = v?.r ?? v; if (!SF.has(k)) SF.set(k, await D.schrift(v)); return SF.get(k); };
  let seite = 0;
  for (const S of D.seiten().slice(0, 20)) {
    seite++; const c = D.hol(S.m.get('Contents')), teile = Array.isArray(c) ? c : [S.m.get('Contents')], dreh = ((D.hol(S.Rotate) || 0) % 360 + 360) % 360; let quell = '';
    for (const t of teile) quell += lat1(await D.strom(D.objekt(t))) + '\n';
    const lage = (x, y) => dreh === 90 ? [y, x] : dreh === 180 ? [-x, y] : dreh === 270 ? [-y, -x] : [x, -y];
    await lauf(quell, S.Resources, [1, 0, 0, 1, 0, 0], 0);
    async function lauf(q, R, M0, tiefe) {
      const L = new Leser(q), F = D.hol(D.feld(R && D.hol(R), 'Font')), XO = D.hol(D.feld(D.hol(R), 'XObject')); let M = M0, St = [], St0 = [], T = null, Z = null, f = null, tl = 0, letzt = null;
      let gr = 1, tc = 0, tw = 0, tz = 1;
      const vor = n => { T = mal([1, 0, 0, 1, n * tz, 0], T); };      // Schreibstelle n Einheiten weiter
      /** Zeichen ausgeben: an das letzte Stück anhängen, wenn es auf derselben Grundlinie direkt anschließt (kleine Lücke = Leerzeichen), sonst neues Stück */
      const zeig = s => {
        if (!T) return;
        const n = f?.zwei ? 2 : 1;
        for (let i = 0; i + n <= s.length; i += n) {
          const c = n === 2 ? s.charCodeAt(i) * 256 + s.charCodeAt(i + 1) : s.charCodeAt(i), z = f?.karte ? f.karte.get(c) ?? '' : n === 1 ? text(bytes(s[i])) : '';
          const A = mal(T, M), em = Math.abs(gr) * (Math.hypot(A[0], A[1]) || 1), [x, y] = lage(A[4], A[5]);
          vor((f ? f.weite(c) : 500) / 1000 * gr + tc + (n === 1 && c === 32 ? tw : 0));
          const B = mal(T, M), [x2] = lage(B[4], B[5]);
          if (!z.trim()) continue;      // Leerzeichen ergeben sich aus der Lücke
          const luecke = letzt ? x - letzt.x2 : 0;
          if (letzt && Math.abs(y - letzt.y) < em * 0.2 && luecke > -em * 0.35 && luecke < em * 0.4) letzt.text += (luecke > em * 0.15 ? ' ' : '') + z; else { letzt = { seite, x, y, text: z }; out.push(letzt); }
          letzt.x2 = x2;
        }
      };
      const neu = (x, y) => { Z = mal([1, 0, 0, 1, x, y], Z || [1, 0, 0, 1, 0, 0]); T = Z; };
      for (let w; (w = L.wert(false)) !== undefined;) {
        if (w?.op === undefined) { St.push(w); if (St.length > 200) St.shift(); continue; }
        const z = St.slice(-6).map(Number);
        switch (w.op) {
          case 'q': St0.push([M, f, tl, gr, tc, tw, tz]); break;
          case 'Q': if (St0.length) [M, f, tl, gr, tc, tw, tz] = St0.pop(); break;
          case 'cm': if (z.length === 6 && z.every(isFinite)) M = mal(z, M); break;
          case 'BT': T = Z = [1, 0, 0, 1, 0, 0]; break;
          case 'ET': T = null; break;
          case 'Tf': { const v = F instanceof Map && F.get(St.at(-2)?.n); f = v ? await schrift(v) : null; gr = z.at(-1) || 1; break; }
          case 'Tc': tc = z.at(-1) || 0; break;
          case 'Tw': tw = z.at(-1) || 0; break;
          case 'Tz': tz = (z.at(-1) || 100) / 100; break;
          case 'TL': tl = z.at(-1) || 0; break;
          case 'Tm': if (z.length === 6 && z.every(isFinite)) T = Z = z; break;
          case 'Td': neu(z.at(-2) || 0, z.at(-1) || 0); break;
          case 'TD': tl = -(z.at(-1) || 0); neu(z.at(-2) || 0, z.at(-1) || 0); break;
          case 'T*': neu(0, -tl); break;
          case 'Tj': if (St.at(-1)?.s !== undefined) zeig(St.at(-1).s); break;
          case "'": case '"': neu(0, -tl); if (St.at(-1)?.s !== undefined) zeig(St.at(-1).s); break;
          case 'TJ': if (Array.isArray(St.at(-1))) for (const x of St.at(-1)) { if (x?.s !== undefined) zeig(x.s); else if (typeof x === 'number') vor(-x / 1000 * gr); } break;
          case 'Do': { const o = tiefe < 5 && XO instanceof Map && D.objekt(XO.get(St.at(-1)?.n)); if (o && D.feld(o.wert, 'Subtype')?.n === 'Form') { const m = D.feld(o.wert, 'Matrix'); await lauf(lat1(await D.strom(o)), o.wert.get('Resources') ?? R, Array.isArray(m) && m.length === 6 ? mal(m.map(Number), M) : M, tiefe + 1); } break; }
          case 'BI': { const e = q.indexOf('EI', L.p); if (e > 0) L.p = e + 2; break; }
        }
        St = [];
      }
    }
  }
  return out;
}
