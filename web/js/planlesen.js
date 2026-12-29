// BMA Servicebuch – Beschriftungen aus einem Planbild lesen (29.12.2026): reine Logik ohne Imports, läuft im Hintergrund (planleser.js) und in den Tests.
// Weg: farbige Schilder und Zeichenketten suchen → jeden Ausschnitt auf 24 Zeilen bringen → kleines Netz liest ihn (Gewichte planschrift.js, erzeugt mit tools/planschrift/).
// Ergebnis wie beim Text einer PDF (planerkennung.js): [Text, x, y, h, Farbe, Sicherheit], x/y 0…1 der Seite, h Schrifthöhe/Breite.
export const ZEICHEN = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ/.-:~';   // ~ = Zeichen, das für Nummern keine Rolle spielt; Klasse 0 = nichts
const H = 24, W = 144, SUCHE = 4600;   // Eingabe des Netzes; längste Seite des Bilds, in dem gesucht wird (gelesen wird im Original)

// ---------------------------------------------------------------- Netz
/** Gewichte (Text aus planschrift.js: { aufbau, werte: base64 }) → Netz. Je Faltung: Teiler je Ausgang (Float32), Versatz (Float32), Gewichte (Int8) */
export function netzLaden({ aufbau, werte }) {
  const roh = atob(werte), u = new Uint8Array(roh.length); for (let i = 0; i < u.length; i++) u[i] = roh.charCodeAt(i);
  let p = 0; const f32 = n => { const a = new Float32Array(u.slice(p, p + 4 * n).buffer); p += 4 * n; return a; }, i8 = n => { const a = new Int8Array(u.buffer, p, n); p += n; return a; };
  const gewichte = (n, aus) => { const s = f32(aus), q = i8(n * aus), w = new Float32Array(n * aus); for (let i = 0; i < n; i++) for (let o = 0; o < aus; o++) w[i * aus + o] = q[i * aus + o] * s[o]; return w; };
  return aufbau.map(l => { const [art, kh, kw, ein, aus] = l;
    if (art === 'p') return { art, kh, kw };
    if (art === 'c') return { art, kh, kw, ein, aus, w: gewichte(kh * kw * ein, aus), b: f32(aus) };
    return { art, kh, kw, ein, aus, d: gewichte(kh * kw, ein), w: gewichte(ein, aus), b: f32(aus) }; });
}
/** alle Zeilen×Spalten eines Stapels: x (h×w×c) */
function rechnen(netz, x, h, w) {
  let c = 1;
  netz.forEach((l, nr) => {
    if (l.art === 'p') { const nh = (h / l.kh) | 0, nw = (w / l.kw) | 0, y = new Float32Array(nh * nw * c).fill(-Infinity);
      for (let i = 0; i < nh * l.kh; i++) for (let j = 0; j < nw * l.kw; j++) { let a = (i * w + j) * c, b = (((i / l.kh) | 0) * nw + ((j / l.kw) | 0)) * c; for (let k = 0; k < c; k++, a++, b++) if (x[a] > y[b]) y[b] = x[a]; }
      x = y; h = nh; w = nw; return; }
    const ph = l.art === 'z' ? 0 : l.kh >> 1, pw = l.kw >> 1, nh = l.art === 'z' ? h - l.kh + 1 : h, letzte = nr === netz.length - 1;
    if (l.art !== 'c') {   // je Merkmal eine eigene Faltung
      const y = new Float32Array(nh * w * c);
      for (let i = 0; i < nh; i++) for (let a = 0; a < l.kh; a++) { const qi = i + a - ph; if (qi < 0 || qi >= h) continue;
        for (let j = 0; j < w; j++) { const z = (i * w + j) * c; for (let b = 0; b < l.kw; b++) { const qj = j + b - pw; if (qj < 0 || qj >= w) continue;
          const q = (qi * w + qj) * c, g = (a * l.kw + b) * c; for (let k = 0; k < c; k++) y[z + k] += x[q + k] * l.d[g + k]; } } }
      x = y; h = nh;
    }
    const n = l.aus, y = new Float32Array(h * w * n), kh = l.art === 'c' ? l.kh : 1, kw = l.art === 'c' ? l.kw : 1, oh = kh >> 1, ow = kw >> 1;
    for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const z = (i * w + j) * n; for (let o = 0; o < n; o++) y[z + o] = l.b[o];
      for (let a = 0; a < kh; a++) { const qi = i + a - oh; if (qi < 0 || qi >= h) continue; for (let b = 0; b < kw; b++) { const qj = j + b - ow; if (qj < 0 || qj >= w) continue;
        const q = (qi * w + qj) * c, g = (a * kw + b) * c; for (let k = 0; k < c; k++) { const v = x[q + k]; if (v === 0) continue; const s = (g + k) * n; for (let o = 0; o < n; o++) y[z + o] += v * l.w[s + o]; } } }
      if (!letzte) for (let o = 0; o < n; o++) if (y[z + o] < 0) y[z + o] = 0; }
    x = y; c = n;
  });
  return { x, w, c };
}
/** Ausschnitt (Eingabe aus eingabe()) → { text, sicher 0…1, l, n }: Sicherheit = schwächste Stelle; l = Logarithmen der Wahrscheinlichkeit je Spalte, n Spalten */
export function ausschnittLesen(netz, { x, w }) {
  const r = rechnen(netz, x, H, w), l = r.x; let text = '', vor = 0, sicher = 1;
  for (let j = 0; j < r.w; j++) { let m = 0; const o = j * r.c; for (let k = 1; k < r.c; k++) if (l[o + k] > l[o + m]) m = k;
    let s = 0; for (let k = 0; k < r.c; k++) s += Math.exp(l[o + k] - l[o + m]); sicher = Math.min(sicher, 1 / s); const z = l[o + m] + Math.log(s); for (let k = 0; k < r.c; k++) l[o + k] -= z;
    if (m && m !== vor) text += ZEICHEN[m - 1]; vor = m; }
  return { text, sicher: rund2(sicher), l, n: r.w };
}

// ---------------------------------------------------------------- Lesen nach Vorlage: Auf einem Plan sehen alle Nummern gleich aus („K 3A/2“, „12/7“).
// Statt des wahrscheinlichsten Texts zählt der wahrscheinlichste, der so aufgebaut ist; seine Sicherheit ist der Abstand zu den anderen Möglichkeiten.
const NICHTS = -1e9, plus = (a, b) => a === NICHTS && b === NICHTS ? NICHTS : a < b ? b + Math.log1p(Math.exp(a - b)) : a + Math.log1p(Math.exp(b - a)), nrVon = c => ZEICHEN.indexOf(c) + 1;
const ZIFFERN = [...'0123456789'].map(nrVon), KREISE = [...'AB'].map(nrVon), NULL = nrVon('0');
/** Aufbau: { vor, art: 'ls' | 'mg', tz } → welche Zeichen auf einen Anfang folgen dürfen und ob er vollständig ist */
export function vorlage({ vor = '', art, tz, stellen = art === 'ls' ? 2 : 3 }) {
  const V = [...vor].map(nrVon), T = nrVon(tz), M = art === 'ls' ? 2 : 3;
  return P => { const n = P.length - V.length; if (n < 0) return { ende: false, S: [V[P.length]] };
    const R = P.slice(V.length), t = R.indexOf(T); if (t < 0) { const ab = art === 'ls' && R.length && KREISE.includes(R[R.length - 1]); return { ende: false, S: ab ? [T] : [...(R.length < M ? ZIFFERN : []), ...(R.some(c => c !== NULL) ? (art === 'ls' ? KREISE : [T]) : [])] }; }
    const N = R.slice(t + 1), k = N.length; return { ende: N.some(c => c !== NULL), S: k < stellen ? ZIFFERN : [] }; };
}
/** beste Texte nach der Vorlage: Suche über Anfänge, je Spalte bleiben die besten → [[Zeichennummern]] */
function kandidaten({ l, n }, folge, breite = 24) {
  const c = ZEICHEN.length + 1; let S = new Map([['', { P: [], b: 0, z: NICHTS }]]); const F = new Map(), nach = (k, P) => F.get(k) || (F.set(k, folge(P)), F.get(k));
  for (let j = 0; j < n; j++) { const o = j * c, N = new Map(), hol = (k, P) => { let e = N.get(k); if (!e) N.set(k, e = { P, b: NICHTS, z: NICHTS }); return e; };
    for (const [k, e] of S) { const g = plus(e.b, e.z), q = e.P[e.P.length - 1], x = hol(k, e.P); x.b = plus(x.b, g + l[o]); if (q) x.z = plus(x.z, e.z + l[o + q]);
      for (const m of nach(k, e.P).S) { const w = (m === q ? e.b : g) + l[o + m]; if (w < NICHTS / 2) continue; const y = hol(k + '.' + m, [...e.P, m]); y.z = plus(y.z, w); } }
    S = new Map([...N].sort((p, q) => plus(q[1].b, q[1].z) - plus(p[1].b, p[1].z)).slice(0, breite)); }
  return [...S].filter(([k, e]) => nach(k, e.P).ende).map(x => x[1].P);
}
/** Logarithmus der Wahrscheinlichkeit, dass der Ausschnitt genau diese Zeichen zeigt */
function wahrscheinlich({ l, n }, P) {
  const c = ZEICHEN.length + 1, m = 2 * P.length + 1; let v = new Float64Array(m).fill(NICHTS); v[0] = l[0]; v[1] = l[P[0]];
  for (let j = 1; j < n; j++) { const o = j * c, w = new Float64Array(m); for (let i = 0; i < m; i++) { let s = v[i]; if (i) s = plus(s, v[i - 1]); if (i > 1 && i % 2 && P[(i - 1) / 2] !== P[(i - 3) / 2]) s = plus(s, v[i - 2]); w[i] = s + l[o + (i % 2 ? P[(i - 1) / 2] : 0)]; } v = w; }
  return plus(v[m - 1], v[m - 2]);
}
const alsText = P => P.map(k => ZEICHEN[k - 1]).join('');
const HALB = { ls: /^([A-Z]{0,3})(\d{1,2})([AB])([/.\-]?)(\d{1,2})$/, mg: /^([A-Z]{0,2})(\d{1,3})()([/.\-])(\d{1,3})$/ };
/** Vorlage aus den schon gelesenen Texten: Welche Schreibweise haben die meisten Schilder? null = keine */
export function vorlageFinden(T) {
  const N = { ls: 0, mg: 0 }, V = {}, D = {}; for (const { text, sicher } of T) { const art = HALB.ls.test(text) ? 'ls' : HALB.mg.test(text) ? 'mg' : ''; if (!art) continue; const m = text.match(HALB[art]); N[art] += sicher; const v = art + m[1]; V[v] = (V[v] || 0) + sicher; if (m[4]) D[art + m[4]] = (D[art + m[4]] || 0) + sicher; }
  const art = N.ls >= N.mg ? 'ls' : 'mg', erst = O => Object.entries(O).filter(([k]) => k.startsWith(art)).sort((a, b) => b[1] - a[1])[0]?.[0].slice(2) ?? '';
  const L = T.map(t => t.text.match(HALB[art])).filter(Boolean), drei = L.filter(m => m[5].length > 2).length;
  return N[art] < 3 ? null : { art, stellen: art === 'mg' && drei >= Math.max(3, L.length / 10) ? 3 : 2, vor: erst(V), tz: erst(D) || '/' };
}
const FREI = 12;   // so viel unwahrscheinlicher (e-Potenz) als der frei gelesene Text darf der Text nach Vorlage sein; darüber ist es etwas anderes („FES“, Symbol)
const DOPPELT = 5, ANDERS = -3;   // so viel schlechter darf die Ausweichnummer eines doppelten Schilds sein; Abzug, wenn Nachbarn kein Paar A/B bilden
const summe = W => { let s = NICHTS; for (const v of W) s = plus(s, v); return s; };
const FREMD = 3, ZWEIFEL = 4;   // für Schilder anderer Größe gilt die engere Grenze; ab ZWEIFEL gilt der Text höchstens als unsicher gelesen
/** Schilder nach der Vorlage lesen. T: [{ x, y, h, r, kurz, lang, text, sicher, L: [Lesungen] }] → ändert text und sicher.
 *  Zwei Runden: Die zweite weiß aus der ersten, welche Linien bzw. Gruppen und Nummern der Plan hat. */
export function nachVorlage(T, V) {
  const folge = vorlage(V), form = new RegExp(`^${V.vor}(\\d+[AB]?)\\${V.tz}(\\d+)$`), teile = new Map(), teil = s => { if (!teile.has(s)) { const m = s.match(form); teile.set(s, m && [m[1], +m[2]]); } return teile.get(s); };
  const partner = s => s.replace(new RegExp(`[AB](?=\\${V.tz}\\d+$)`), k => k === 'A' ? 'B' : 'A'), istA = s => V.art === 'ls' && /A$/.test(teil(s)?.[0] || '');
  const M = T.filter(t => form.test(t.text)), mass = k => mitte(M.map(t => t[k])), kurz = mass('kurz'), lang = mass('lang'), ueblich = t => !M.length || (Math.abs(t.kurz / kurz - 1) < 0.25 && Math.abs(t.lang / lang - 1) < 0.35);
  for (const t of T) { const K = new Map(); for (const L of t.L) for (const P of kandidaten(L, folge)) K.set(alsText(P), P);
    t.K0 = new Map([...K].map(([s, P]) => [s, t.L.reduce((q, L) => q + wahrscheinlich(L, P), 0) / t.L.length])); const b = Math.max(NICHTS, ...t.K0.values());
    const frei = [...t.text].map(nrVon); t.frei = t.text; t.freiSicher = t.sicher; t.fern = (frei.length ? t.L.reduce((q, L) => q + wahrscheinlich(L, frei), 0) / t.L.length : 0) - b; t.passt = b > NICHTS / 2 && t.fern <= (ueblich(t) ? FREI : FREMD); }
  const G = T.filter(t => t.passt), paar = new Map();
  const runde = bonus => { paar.clear(); const P = [];
    for (const t of G) { t.K = new Map([...t.K0].map(([s, v]) => [s, v + bonus(s, t)])); t.ganz = summe(t.K.values()); }
    if (V.art === 'ls') for (const a of G) for (const b of G) { if (a === b) continue; const d = Math.hypot(a.x - b.x, (a.y - b.y) * a.r); if (d > 5 * a.h) continue; let best = null, sum = NICHTS;   // Paare: gleiche Nummer, einmal A, einmal B
      for (const [s, v] of a.K) if (istA(s)) { const w = b.K.get(partner(s)); if (w == null) continue; sum = plus(sum, v + w); if (!best || v + w > best.w) best = { s, w: v + w }; }
      const einzeln = a.ganz + b.ganz + ANDERS; if (best && best.w > einzeln) P.push({ a, b, s: best.s, p: Math.exp(best.w - plus(sum, einzeln)), d }); }
    P.sort((p, q) => q.p - p.p || p.d - q.d); for (const { a, b, s, p } of P) if (!paar.has(a) && !paar.has(b)) { paar.set(a, b); paar.set(b, a); a.text = s; b.text = partner(s); a.sicher = b.sicher = p; }
    for (const t of G) if (!paar.has(t)) { let b = null; for (const e of t.K) if (!b || e[1] > b[1]) b = e; t.text = b[0]; t.sicher = Math.exp(b[1] - t.ganz); } };
  runde(() => 0);
  const N = new Map(), da = new Map(); for (const t of G) { const [k, n] = teil(t.text); N.set(k, (N.get(k) || 0) + t.sicher); da.set(`${k}/${n}`, Math.max(da.get(`${k}/${n}`) || 0, t.sicher)); }
  const gewicht = V.art === 'ls' ? 1 : 0.5;   // Linien haben viele Lautsprecher, Gruppen oft nur einen Melder
  runde((s, t) => { const [k, n] = teil(s), eigen = teil(t.text)[0] === k ? t.sicher : 0, um = Math.max(da.get(`${k}/${n - 1}`) || 0, da.get(`${k}/${n + 1}`) || 0); return gewicht * (Math.log(0.3 + Math.max(0, (N.get(k) || 0) - eigen)) + um * 1.5 - (n > 40 ? 1 : 0)); });
  for (const t of G) { if (t.text === t.frei) t.sicher = Math.max(t.sicher, t.freiSicher); else if (t.fern > ZWEIFEL || !ueblich(t)) t.sicher = Math.min(t.sicher, 0.5); }
  // Jede Nummer gibt es einmal: Bei zwei Schildern mit demselben Text bekommt das unsichere die nächstbeste freie Nummer und gilt als nicht sicher gelesen.
  // Nur wenn alles andere viel unwahrscheinlicher ist, steht die Nummer wirklich zweimal im Plan.
  const weg = new Set(); for (const t of [...G].sort((p, q) => q.sicher - p.sicher)) { if (!weg.has(t.text)) { weg.add(t.text); continue; }
    const b = paar.get(t), a = b && !istA(t.text) ? b : t, zu = b && (a === t ? b : t); let best = null;
    for (const [s, v] of a.K) { if (weg.has(s) || (zu && (!istA(s) || weg.has(partner(s))))) continue; const w = zu ? zu.K.get(partner(s)) : 0; if (w != null && (!best || v + w > best.w)) best = { s, w: v + w }; }
    const jetzt = (a.K.get(a.text) ?? NICHTS) + (zu ? zu.K.get(zu.text) ?? NICHTS : 0); if (!best || best.w < jetzt - DOPPELT) continue;
    a.text = best.s; a.sicher = Math.min(a.sicher, 0.5); weg.add(a.text); if (zu) { zu.text = partner(best.s); zu.sicher = a.sicher; weg.add(zu.text); } }
  for (const t of G) t.sicher = rund2(Math.max(t.sicher, MINDEST));   // ein Schild der üblichen Art fällt nicht weg, sondern steht zum Berichtigen
  return T;
}

// ---------------------------------------------------------------- Bild
const GRAU = [0.299, 0.587, 0.114], helligkeit = (px, i, G = GRAU) => px[i] * G[0] + px[i + 1] * G[1] + px[i + 2] * G[2];
/** Ausschnitt x0…x1, y0…y1 (einschließlich) um quart × 90° gedreht als Graustufen { g, w, h }; quart = wie oft die Seite im Uhrzeigersinn gedreht werden muss, damit die Schrift aufrecht steht */
export function ausschnitt(B, x0, y0, x1, y1, quart = 0, G = GRAU) {
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(B.b - 1, Math.round(x1)); y1 = Math.min(B.h - 1, Math.round(y1));
  const b = Math.max(1, x1 - x0 + 1), h = Math.max(1, y1 - y0 + 1), quer = quart % 2 === 1, w2 = quer ? h : b, h2 = quer ? b : h, g = new Float32Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const [sx, sy] = quart === 0 ? [x, y] : quart === 1 ? [y, h - 1 - x] : quart === 2 ? [b - 1 - x, h - 1 - y] : [b - 1 - y, x]; g[y * w2 + x] = helligkeit(B.px, ((y0 + sy) * B.b + x0 + sx) * 4, G); }
  return { g, w: w2, h: h2 };
}
/** Gewichte der Farben für ein farbiges Schild: Schwarze Schrift hebt sich in der Farbe des Schilds am deutlichsten ab, die übrigen Farben bringen fast nur Rauschen */
function gewicht(B, k, f) {
  const s = [0, 0, 0]; for (let y = 1; y < 8; y++) for (let x = 1; x < 24; x++) { const i = (Math.min(B.h - 1, Math.round((k.y0 + (k.y1 - k.y0) * y / 8) * f)) * B.b + Math.min(B.b - 1, Math.round((k.x0 + (k.x1 - k.x0) * x / 24) * f))) * 4; for (let c = 0; c < 3; c++) s[c] += B.px[i + c]; }
  const n = s[0] + s[1] + s[2] || 1; return s.map(v => v / n);
}
function stufen(n, m) {   // Anteile der Quellzeilen je Zielzeile: verkleinern = Flächenmittel, vergrößern = linear
  const f = n / m, L = [];
  for (let i = 0; i < m; i++) { const e = [];
    if (f > 1) { const a = i * f, b = Math.min(n, (i + 1) * f); for (let k = Math.floor(a); k < b - 1e-9; k++) e.push([k, (Math.min(b, k + 1) - Math.max(a, k)) / (b - a)]); }
    else { const p = Math.max(0, Math.min(n - 1, (i + 0.5) * f - 0.5)), k = Math.floor(p), t = p - k; e.push([k, 1 - t]); if (t > 0 && k + 1 < n) e.push([k + 1, t]); }
    L.push(e); }
  return L;
}
/** Graustufen → Eingabe des Netzes: 24 Zeilen, höchstens 144 Spalten, Mittel 0, Streuung 1 (wie tools/planschrift/daten.py › normal) */
export function eingabe({ g, w, h }) {
  const nw = Math.max(4, Math.min(W, Math.round(w * H / h))), Z = stufen(h, H), S = stufen(w, nw), t = new Float32Array(H * w), y = new Float32Array(H * nw); let m = 0, q = 0;
  Z.forEach((e, i) => { for (const [k, a] of e) for (let x = 0; x < w; x++) t[i * w + x] += g[k * w + x] * a; });
  for (let i = 0; i < H; i++) S.forEach((e, j) => { let v = 0; for (const [k, a] of e) v += t[i * w + k] * a; y[i * nw + j] = v; m += v; });
  m /= y.length; for (const v of y) q += (v - m) ** 2; const s = Math.max(STREU_MIN, Math.sqrt(q / y.length)), wb = Math.min(W, (nw + 17) & ~1), x = new Float32Array(H * wb);
  for (let i = 0; i < H; i++) for (let j = 0; j < nw; j++) x[i * wb + j] = Math.max(-4, Math.min(4, (y[i * nw + j] - m) / s));
  return { x, w: wb };
}
const STREU_MIN = 2;
/** Bild so verkleinern, dass die längste Seite höchstens max misst (Flächenmittel ganzer Bildpunkte) → { px, b, h, f } mit f = Originalpunkte je Punkt */
export function verkleinern(B, max) {
  const f = Math.max(B.b, B.h) / max; if (f <= 1) return { ...B, f: 1 };
  const b = Math.floor(B.b / f), h = Math.floor(B.h / f), px = new Uint8ClampedArray(b * h * 4), n = f >= 1.5 ? 2 : 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) { let r = 0, g = 0, l = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = (Math.min(B.h - 1, Math.floor((y + (i + 0.5) / n) * f)) * B.b + Math.min(B.b - 1, Math.floor((x + (j + 0.5) / n) * f))) * 4; r += B.px[q]; g += B.px[q + 1]; l += B.px[q + 2]; }
    const o = (y * b + x) * 4, k = n * n; px[o] = r / k; px[o + 1] = g / k; px[o + 2] = l / k; px[o + 3] = 255; }
  return { px, b, h, f };
}
/** Farbe des Papiers je Kachel (heller Teil der Punkte), damit Fotos mit Schatten und Farbstich nicht als farbig gelten */
function papier({ px, b, h }, K = 128) {
  const gw = Math.ceil(b / K), gh = Math.ceil(h / K), P = new Float32Array(gw * gh * 3);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { const Z = [0, 1, 2].map(() => new Uint32Array(64)); let n = 0;
    for (let y = gy * K; y < Math.min(h, (gy + 1) * K); y += 3) for (let x = gx * K; x < Math.min(b, (gx + 1) * K); x += 3) { const i = (y * b + x) * 4; for (let c = 0; c < 3; c++) Z[c][px[i + c] >> 2]++; n++; }
    for (let c = 0; c < 3; c++) { let s = 0, v = 63; while (v > 0 && (s += Z[c][v]) < n * 0.2) v--; P[(gy * gw + gx) * 3 + c] = Math.max(40, v * 4 + 2); } }
  const Q = P.slice();   // Kacheln ganz in einer Farbfläche: mindestens der mittlere Nachbar
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) for (let c = 0; c < 3; c++) { const L = []; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) { const y = gy + a, x = gx + e; if (y >= 0 && x >= 0 && y < gh && x < gw) L.push(P[(y * gw + x) * 3 + c]); }
    L.sort((p, q) => q - p); Q[(gy * gw + gx) * 3 + c] = Math.max(P[(gy * gw + gx) * 3 + c], L[L.length >> 1]); }
  return { K, gw, Q };
}
/** zusammenhängende Flächen (8 Nachbarn) → Kästen [x0, y0, x1, y1, Punkte], längste Seite min…max */
export function flaechen(M, b, h, min, max) {
  const P = [], A = [], wurzel = i => { while (P[i] !== i) { P[i] = P[P[i]]; i = P[i]; } return i; }; let vor = [];
  for (let y = 0; y < h; y++) { const jetzt = [], o = y * b; let x = 0, v = 0;
    while (x < b) { while (x < b && !M[o + x]) x++; if (x >= b) break; const a = x; while (x < b && M[o + x]) x++; const e = x - 1; let id = -1;
      while (v < vor.length && vor[v][1] < a - 1) v++;
      for (let q = v; q < vor.length && vor[q][0] <= e + 1; q++) { const r = wurzel(vor[q][2]); if (id < 0) id = r; else if (r !== id) { P[r] = id; const m = A[r], t = A[id]; t[0] = Math.min(t[0], m[0]); t[1] = Math.min(t[1], m[1]); t[2] = Math.max(t[2], m[2]); t[3] = Math.max(t[3], m[3]); t[4] += m[4]; } }
      if (id < 0) { id = P.length; P.push(id); A.push([a, y, e, y, e - a + 1]); } else { const t = A[id]; t[0] = Math.min(t[0], a); t[2] = Math.max(t[2], e); t[3] = y; t[4] += e - a + 1; }
      jetzt.push([a, e, id]); }
    vor = jetzt; }
  return A.filter((k, i) => P[i] === i && Math.max(k[2] - k[0], k[3] - k[1]) + 1 >= min && Math.max(k[2] - k[0], k[3] - k[1]) + 1 <= max);
}
const FARBNAMEN = [[14, 'rot'], [42, 'orange'], [75, 'gelb'], [165, 'gruen'], [200, 'tuerkis'], [262, 'blau'], [340, 'violett'], [361, 'rot']];
/** farbig hinterlegte Schilder → [{ x0, y0, x1, y1, farbe }] */
export function schilder(B) {
  const { px, b, h } = B, F = new Uint8Array(b * h), { K, gw, Q } = papier(B), n = new Uint32Array(14);
  for (let y = 0; y < h; y++) { const gy = (y / K) | 0; for (let x = 0; x < b; x++) { const q = (gy * gw + ((x / K) | 0)) * 3, i = (y * b + x) * 4, r = Math.min(1, px[i] / Q[q]), g = Math.min(1, px[i + 1] / Q[q + 1]), l = Math.min(1, px[i + 2] / Q[q + 2]);
    const mx = Math.max(r, g, l), d = mx - Math.min(r, g, l); if (d < 0.16 || d / mx < 0.3) continue;
    const t = mx === r ? ((g - l) / d + 6) % 6 : mx === g ? (l - r) / d + 2 : (r - g) / d + 4, k = 1 + Math.round(t * 2) % 12; F[y * b + x] = k; n[k]++; } }
  const R = [], M = new Uint8Array(b * h);
  for (let k = 1; k <= 12; k++) { const k2 = k % 12 + 1; if (n[k] < 60) continue;   // zwei benachbarte Farbtöne zusammen: Druck und Foto streuen
    for (const nur of [false, true]) { for (let i = 0; i < F.length; i++) M[i] = F[i] === k || (!nur && F[i] === k2) ? 1 : 0;
      for (const [x0, y0, x1, y1, m] of flaechen(M, b, h, 14, 420)) { const w = x1 - x0 + 1, z = y1 - y0 + 1; if (Math.min(w, z) >= 8 && m / (w * z) >= 0.5) R.push({ x0, y0, x1, y1, voll: m / (w * z) * (nur ? 0.9 : 1) }); } } }
  R.sort((p, q) => q.voll * flaeche(q) - p.voll * flaeche(p)); const O = [], gitter = new Map(), zelle = r => [(r.x0 + r.x1) >> 9, (r.y0 + r.y1) >> 9];
  for (const r of R) { const [cx, cy] = zelle(r); let doppelt = false;
    for (let a = -1; a < 2 && !doppelt; a++) for (let e = -1; e < 2 && !doppelt; e++) for (const o of gitter.get((cy + a) * 9999 + cx + e) || []) if (schnitt(o, r) > 0.4 * flaeche(r)) { doppelt = true; break; }
    if (doppelt) continue; O.push(r); const s = cy * 9999 + cx; gitter.set(s, [...(gitter.get(s) || []), r]); }
  for (const r of O) r.farbe = farbeVon(B, r, Q[(((r.y0 + r.y1) >> 1) / K | 0) * gw * 3 + (((r.x0 + r.x1) >> 1) / K | 0) * 3], Q[(((r.y0 + r.y1) >> 1) / K | 0) * gw * 3 + (((r.x0 + r.x1) >> 1) / K | 0) * 3 + 1], Q[(((r.y0 + r.y1) >> 1) / K | 0) * gw * 3 + (((r.x0 + r.x1) >> 1) / K | 0) * 3 + 2]);
  return O;
}
const flaeche = r => (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1), schnitt = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + 1) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 1);
function farbeVon({ px, b }, r, pr, pg, pb) {   // mittlerer Farbton der kräftigen Punkte
  let s = 0, c = 0; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) { const i = (y * b + x) * 4, R = Math.min(1, px[i] / pr), G = Math.min(1, px[i + 1] / pg), L = Math.min(1, px[i + 2] / pb), mx = Math.max(R, G, L), d = mx - Math.min(R, G, L); if (d < 0.16) continue;
    const t = (mx === R ? ((G - L) / d + 6) % 6 : mx === G ? (L - R) / d + 2 : (R - G) / d + 4) * Math.PI / 3; s += Math.sin(t) * d; c += Math.cos(t) * d; }
  const w = (Math.atan2(s, c) * 180 / Math.PI + 360) % 360; return FARBNAMEN.find(f => w < f[0])[1];
}
/** Schilder, die aneinanderstoßen (A über B, Gruppe neben Gruppe), an der üblichen Schildgröße teilen */
function teilen(S) {
  const L = S.filter(s => Math.min(s.x1 - s.x0, s.y1 - s.y0) >= 8), kurz = mitte(L.map(s => Math.min(s.x1 - s.x0, s.y1 - s.y0) + 1).filter((_, i) => { const s = L[i], a = (s.x1 - s.x0 + 1) / (s.y1 - s.y0 + 1); return a > 1.6 && a < 7 || a < 0.62 && a > 1 / 7; }));
  if (!kurz) return S; const lang = mitte(L.map(s => [Math.min(s.x1 - s.x0, s.y1 - s.y0) + 1, Math.max(s.x1 - s.x0, s.y1 - s.y0) + 1]).filter(([k, l]) => Math.abs(k / kurz - 1) < 0.2 && l > 1.6 * k).map(x => x[1])) || kurz * 3;
  return S.flatMap(s => { const w = s.x1 - s.x0 + 1, h = s.y1 - s.y0 + 1;
    for (const [n, m] of [[2, 1], [1, 2], [3, 1], [1, 3], [2, 2], [4, 1], [1, 4]]) for (const [B_, H_] of [[lang, kurz], [kurz, lang]])   // n Spalten, m Zeilen liegender bzw. stehender Schilder
      if (Math.abs(w / (n * B_) - 1) < 0.16 && Math.abs(h / (m * H_) - 1) < 0.2) return Array.from({ length: n * m }, (_, i) => { const x = i % n, y = (i / n) | 0; return { ...s, x0: Math.round(s.x0 + x * w / n), x1: Math.round(s.x0 + (x + 1) * w / n) - 1, y0: Math.round(s.y0 + y * h / m), y1: Math.round(s.y0 + (y + 1) * h / m) - 1 }; });
    return [s]; });
}
const mitte = A => A.length ? [...A].sort((a, b) => a - b)[A.length >> 1] : 0;

// ---------------------------------------------------------------- Schrift ohne Schild: Zeichen an ihrer Größe und Lage zu Zeilen zusammensetzen
/** Punkte, die dunkler als ihre Umgebung sind (gleitendes Mittel im Fenster 2r + 1) */
function dunkler(g, b, h, r, anteil) {
  const M = new Uint8Array(b * h), S = new Int32Array(b); let n = 0;
  for (let y = 0; y <= Math.min(r, h - 1); y++) { n++; for (let x = 0; x < b; x++) S[x] += g[y * b + x]; }
  for (let y = 0; y < h; y++) { let s = 0, m = 0; for (let x = 0; x <= Math.min(r, b - 1); x++) { s += S[x]; m++; }
    for (let x = 0; x < b; x++) { if (g[y * b + x] < s / (m * n) * (1 - anteil) - 2) M[y * b + x] = 1; if (x + r + 1 < b) { s += S[x + r + 1]; m++; } if (x - r >= 0) { s -= S[x - r]; m--; } }
    if (y + r + 1 < h) { n++; for (let x = 0; x < b; x++) S[x] += g[(y + r + 1) * b + x]; } if (y - r >= 0) { n--; for (let x = 0; x < b; x++) S[x] -= g[(y - r) * b + x]; } }
  return M;
}
/** Zeichenketten → [{ x0, y0, x1, y1 }]; stehend = Zeilen laufen senkrecht */
export function zeilen(M, b, h, stehend = false) {
  let K = flaechen(M, b, h, 6, 200).map(([x0, y0, x1, y1, n]) => stehend ? { x0: y0, y0: x0, x1: y1, y1: x1, n } : { x0, y0, x1, y1, n });
  K = K.filter(k => { const w = k.x1 - k.x0 + 1, z = k.y1 - k.y0 + 1; return z >= 7 && z <= 60 && w <= z * 3.2 && k.n / (w * z) > 0.12 && !(w > 6 && z > 6 && k.n / (w * z) > 0.92); }).sort((p, q) => p.x0 - q.x0);
  const G = new Map(), Z = 64, an = k => `${(k.x0 / Z) | 0}|${((k.y0 + k.y1) / 2 / Z) | 0}`; for (const k of K) { const s = an(k); if (!G.has(s)) G.set(s, []); G.get(s).push(k); }
  const folgt = k => { const z = k.y1 - k.y0 + 1, my = (k.y0 + k.y1) / 2; let best = null, d = Infinity; const gx = (k.x1 / Z) | 0, gy = (my / Z) | 0;
    for (let a = 0; a <= 2; a++) for (let e = -1; e < 2; e++) for (const q of G.get(`${gx + a}|${gy + e}`) || []) { if (q === k || q.x0 <= k.x0) continue; const zq = q.y1 - q.y0 + 1, luecke = q.x0 - k.x1; if (luecke > 1.25 * z || luecke < -0.4 * z || zq > z * 1.5 || z > zq * 1.5 || Math.abs((q.y0 + q.y1) / 2 - my) > 0.3 * z) continue; if (luecke < d) { d = luecke; best = q; } } return best; };
  const nach = new Map(K.map(k => [k, folgt(k)])), hatVor = new Set([...nach.values()].filter(Boolean)), R = [];
  for (const k of K) { if (hatVor.has(k)) continue; const T = [k], da = new Set(T); for (let q = nach.get(k); q && !da.has(q) && T.length < 18; q = nach.get(q)) { T.push(q); da.add(q); }
    const x0 = T[0].x0, x1 = Math.max(...T.map(t => t.x1)), y0 = Math.min(...T.map(t => t.y0)), y1 = Math.max(...T.map(t => t.y1)), z = y1 - y0 + 1, w = x1 - x0 + 1; if (w < 1.3 * z || w > 9 * z) continue;
    const r = z * 0.3, k2 = { x0: x0 - r, x1: x1 + r, y0: y0 - r, y1: y1 + r, z }; R.push(stehend ? { x0: k2.y0, y0: k2.x0, x1: k2.y1, y1: k2.x1, z } : k2); }
  return R;
}

// ---------------------------------------------------------------- Seite
/** Sieht der Text nach der Nummer eines Melders oder Lautsprechers aus? (Reihenfolge der Ausschnitte und Drehung) */
export const NUMMER = /^(?:MG|K|L|LK|LS|LSP|Z|[A-Z/]{2,3})?\d{1,4}[AB]?[/.\-]\d{1,3}(?:[A-Z/]{2,3})?$/;
const ENG = 0.16;   // dritte Lesung: Schild oben und unten um ein Sechstel beschnitten, die Schrift ist dann größer
const MINDEST = 0.2;   // darunter ist es keine Schrift
/** Seite lesen. B = { px: RGBA, b, h }, melden(Anteil 0…1) → [[Text, x, y, h, Farbe, Sicherheit], …] */
export function seiteLesen(B, netz, melden = () => {}) {
  const K = verkleinern(B, SUCHE), f = K.f; melden(0.05);
  const S = teilen(schilder(K)).map(s => ({ ...s, schild: true, a: (s.x1 - s.x0 + 1) / (s.y1 - s.y0 + 1) })).filter(s => (s.a > 1.25 && s.a < 9) || (s.a < 1 / 1.25 && s.a > 1 / 9)); melden(0.15);
  const g = new Uint8Array(K.b * K.h); for (let i = 0; i < g.length; i++) g[i] = helligkeit(K.px, i * 4);
  const M = dunkler(g, K.b, K.h, 14, 0.12), frei = z => !S.some(s => schnitt(s, z) > 0.5 * flaeche(z)), T = [...zeilen(M, K.b, K.h), ...zeilen(M, K.b, K.h, true).map(z => ({ ...z, stehend: true }))].filter(frei).map(z => ({ ...z, a: z.stehend ? 0.3 : 3 })); melden(0.2);
  const lesenMit = (k, quart, r, eng = 0) => { const ex = k.a > 1 ? 0 : eng * (k.x1 - k.x0), ey = k.a > 1 ? eng * (k.y1 - k.y0) : 0; return ausschnittLesen(netz, eingabe(ausschnitt(B, (k.x0 - r + ex) * f, (k.y0 - r + ey) * f, (k.x1 + 1 + r - ex) * f, (k.y1 + 1 + r - ey) * f, quart, k.schild ? k.grau ||= gewicht(B, k, f) : GRAU))); };
  // Schilder zweimal lesen, ohne Rand und etwas enger: der Rahmen liest sich sonst als „1“ oder „L“. Zweimal dasselbe ist sicherer, Verschiedenes unsicher.
  const lies = (k, quart) => { if (!k.schild) return lesenMit(k, quart, 0); const p = lesenMit(k, quart, -0.7), q = lesenMit(k, quart, 0), L = [p, q, lesenMit(k, quart, -0.7, ENG)]; if (p.text === q.text) return { text: p.text, sicher: rund2(1 - (1 - p.sicher) * (1 - q.sicher)), L };
    const [v, n] = p.sicher >= q.sicher ? [p, q] : [q, p]; return { text: v.text, sicher: rund2(v.sicher * (1 - n.sicher / 2)), L }; };
  // Drehung der Seite: Stichprobe in allen vier Lagen, es zählt, wo die meisten Nummern herauskommen
  const probe = L => { const n = Math.max(1, Math.floor(L.length / 40)); return L.filter((_, i) => i % n === 0).slice(0, 40); }, P = [...probe(S), ...probe(T)], punkte = [0, 0, 0, 0];
  for (const k of P) for (const q of k.a > 1 ? [0, 2] : [1, 3]) { const e = lies(k, q); if (NUMMER.test(e.text)) punkte[q] += e.sicher; }
  const quart = punkte.indexOf(Math.max(...punkte)), quer = quart % 2 === 0; melden(0.3);
  const L = [...S, ...T], aus = [], nachher = [];
  L.forEach((k, i) => { const liegt = (k.a > 1) === quer, q = liegt ? quart : (quart + 1) % 4, e = lies(k, q); if (i % 25 === 0) melden(0.3 + 0.7 * i / L.length);   // quer dazu stehende Schrift läuft auf Plänen von unten nach oben
    const kurz = Math.min(k.x1 - k.x0, k.y1 - k.y0) + 1, o = { ...e, x: rund((k.x0 + k.x1 + 1) / 2 / K.b), y: rund((k.y0 + k.y1 + 1) / 2 / K.h), h: rund((k.schild ? kurz * 0.6 : k.z) / K.b), r: K.h / K.b, kurz, lang: Math.max(k.x1 - k.x0, k.y1 - k.y0) + 1, farbe: k.farbe || '' }; aus.push(o); if (k.schild) nachher.push(o); });
  const V = vorlageFinden(nachher); if (V) nachVorlage(nachher, V);
  melden(1); return aus.filter(o => o.text && o.sicher >= MINDEST).map(o => [o.text, o.x, o.y, o.h, o.farbe, o.sicher]);
}
const rund2 = v => Math.round(v * 100) / 100, rund = v => Math.round(v * 1e5) / 1e5;
