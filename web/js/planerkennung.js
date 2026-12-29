// BMA Servicebuch – Melder aus der Beschriftung eines Plans erkennen (23.12.2026): reine Logik ohne Imports.
// Eingabe sind die Texte der Planseiten (lib/pdfwandler.py pdf_texte): [{ r: Höhe/Breite, t: [[Text, x, y, h], …] }], x/y relativ zur Seite, h = Schriftgröße/Breite.
// Aus einem Bild gelesene Texte (planlesen.js, 29.12.2026) haben zusätzlich die Farbe des Schilds und die Sicherheit 0…1.
/** Alle Beschriftungen eines Plans: Text der PDF (texte) und aus dem Bild gelesene (texteBild). Wo beide etwas haben, gilt die PDF. */
export function texteVon(p) {
  const P = p?.texte || [], B = p?.texteBild || []; if (!B.length) return P;
  return Array.from({ length: Math.max(P.length, B.length) }, (_, i) => { const a = P[i] || {}, b = B[i] || {}, r = a.r || b.r || 1, T = (a.t || []).filter(t => /\d/.test(t[0]));
    return { r, t: [...(a.t || []), ...(b.t || []).filter(z => !T.some(t => Math.hypot(t[1] - z[1], (t[2] - z[2]) * r) <= 1.5 * Math.max(t[3], z[3])))] }; });
}
/** Schreibweisen „Meldegruppe/Meldernummer“, die auf Plänen vorkommen */
export const STILE = { beide: '3/12 und 3 - 12', schraeg: '3/12', strich: '3 - 12', punkt: '3.12', unter: '3 über 12' };
const TRENNER = { beide: '[/\\-–—−]', schraeg: '\\/', strich: '[-–—−]', punkt: '\\.' };
export const MAX_NR = 99;   // höhere Meldernummern je Gruppe kommen nicht vor – so fallen Maßstäbe (1/100) und Jahreszahlen heraus
/** Kürzel auf Plänen, die einen Meldertyp des Programms meinen (BHE-Zeichensymbole und übliche Schreibweisen) */
const KUERZEL = { RMO: 'ORM', OT: 'O/T', RMI: 'ION', WMD: 'TDM', WMM: 'TMM', ASR: 'RAS', RL: 'LRM', WLM: 'LWM', FMM: 'FM', NAM: 'DKM', HFM: 'DKM' };
/** Text → Meldertyp des Programms oder ''. typen: Kürzel der Meldertypen */
export function typAus(text, typen) {
  const t = String(text || '').trim().toUpperCase();
  return typen.includes(t) ? t : typen.includes(KUERZEL[t]) ? KUERZEL[t] : '';
}
/** Text → { mg, nr, typ } oder null. Erlaubt sind „3/12“, „003/012“, „MG 3/12“, „ORM 3/12“, „3/12 ORM“, überall mit und ohne Leerzeichen – sonst nichts (z. B. „Blatt 1/2“, „12/24 V“, „1/2/3“). */
export function lesen(text, stil, typen) {
  const m = new RegExp(`^(?:(\\p{L}[\\p{L}/]*)[.:]?\\s*)?(\\d{1,4})\\s*${TRENNER[stil]}\\s*(\\d{1,3})(?:\\s*(\\p{L}[\\p{L}/]*))?$`, 'u').exec(String(text || '').trim());
  if (!m || !+m[2] || !+m[3] || +m[3] > MAX_NR) return null;
  const vor = typAus(m[1], typen), nach = typAus(m[4], typen);
  if (m[1] && !vor && !/^(MG|MELDER)$/i.test(m[1])) return null;
  if (m[4] && !nach) return null;
  return { mg: +m[2], nr: +m[3], typ: vor || nach };
}
const abstand = (a, b, r) => Math.hypot(a.x - b.x, (a.y - b.y) * r);
/** Alle Beschriftungen einer Schreibweise → [{ ref, mg, nr, typ, x, y, seite, mehrfach }], je Melder einmal (mehrfach = Zahl der Stellen im Plan) */
export function treffer(texte, stil, typen) {
  const alle = [];
  (texte || []).forEach((s, i) => {
    const T = (s.t || []).map(([t, x, y, h, farbe = '', sicher = 1]) => ({ t, x, y, h, farbe, sicher })), r = s.r || 1, F = [];
    if (stil === 'unter') {   // Gruppe über Nummer, z. B. im geteilten Kreis: gleiche Schriftgröße, mittig, unmittelbar darunter
      const Z = T.filter(e => /^\d{1,4}$/.test(e.t) && +e.t), belegt = new Set();
      for (const o of Z) {
        if (belegt.has(o)) continue;
        const u = Z.filter(e => e !== o && !belegt.has(e) && Math.abs(e.x - o.x) <= o.h * 0.6 && (e.y - o.y) * r > o.h * 0.7 && (e.y - o.y) * r <= o.h * 1.8 && Math.abs(e.h - o.h) <= o.h * 0.1 && +e.t <= MAX_NR).sort((a, b) => a.y - b.y)[0];
        if (u) { belegt.add(o); belegt.add(u); F.push({ mg: +o.t, nr: +u.t, typ: '', x: (o.x + u.x) / 2, y: (o.y + u.y) / 2, h: o.h, farbe: o.farbe, sicher: Math.min(o.sicher, u.sicher) }); }
      }
    } else for (const e of T) { const l = lesen(e.t, stil, typen); if (l) F.push({ ...l, x: e.x, y: e.y, h: e.h, farbe: e.farbe, sicher: e.sicher }); }
    // Meldertyp aus einem eigenen Text daneben („ORM“ unter „3/12“): jedes Kürzel gehört zur nächstgelegenen Beschriftung
    for (const k of T) {
      const typ = typAus(k.t, typen); if (!typ) continue;
      let best = null, d = Infinity; for (const f of F) { const a = abstand(f, k, r); if (a < d) { d = a; best = f; } }
      if (best && d <= best.h * 5 && !best.typ && d < (best.dTyp ?? Infinity)) { best.dTyp = d; best.typNah = typ; }
    }
    for (const f of F) alle.push({ ref: `${f.mg}/${f.nr}`, mg: f.mg, nr: f.nr, typ: f.typ || f.typNah || '', x: f.x, y: f.y, h: f.h, r, seite: i + 1, farbe: f.farbe, sicher: f.sicher });
  });
  const J = new Map();
  for (const f of alle) {
    const v = J.get(f.ref);
    if (!v) J.set(f.ref, { f, stellen: [f] });
    else if (!v.stellen.some(q => q.seite === f.seite && abstand(q, f, f.r) <= f.h)) v.stellen.push(f);   // doppelt gezeichneter Text (fett) zählt einmal
    if (v && f.sicher > v.f.sicher + 0.2) v.f = { ...f, typ: f.typ || v.f.typ };   // die deutlich besser gelesene Stelle zählt
    if (v && !v.f.typ && f.typ) v.f = { ...v.f, typ: f.typ };
  }
  return nachFarbe([...J.values()].map(({ f, stellen }) => ({ ref: f.ref, mg: f.mg, nr: f.nr, typ: f.typ, x: f.x, y: f.y, seite: f.seite, mehrfach: stellen.length, ...(f.farbe ? { farbe: f.farbe } : {}), ...(f.sicher < 1 ? { sicher: f.sicher, h: f.h } : {}) })), typen).sort((a, b) => a.mg - b.mg || a.nr - b.nr);
}
/** Rote Schilder neben andersfarbigen sind Handfeuermelder (übliche Farbgebung). Sind die meisten Schilder rot, sagt die Farbe nichts. */
export function nachFarbe(T, typen) {
  const B = T.filter(t => t.farbe), rot = B.filter(t => t.farbe === 'rot'); if (!rot.length || rot.length > B.length / 2 || !typen.includes('DKM')) return T;
  return T.map(t => t.farbe === 'rot' && !t.typ ? { ...t, typ: 'DKM' } : t);
}
/** Schreibweisen mit Treffern und die Vorauswahl → { stile: [{ stil, n, bekannt }], wahl }. Vorn steht, was am besten zu den angelegten Meldern passt, sonst „3/12“ und „3 - 12“ (gemischt: beide), sonst die häufigste. */
export function stileFinden(texte, typen, bekannt = new Set()) {
  const L = Object.keys(STILE).map(stil => { const T = treffer(texte, stil, typen); return { stil, n: T.length, bekannt: T.filter(t => bekannt.has(t.ref)).length }; }), je = k => L.find(s => s.stil === k).n;
  const stile = L.filter(s => s.n && (s.stil !== 'beide' || (je('schraeg') && je('strich')))), rang = { beide: 3, schraeg: 2, strich: 1 };
  const wahl = [...stile].sort((a, b) => b.bekannt - a.bekannt || (rang[b.stil] || 0) - (rang[a.stil] || 0) || b.n - a.n)[0]?.stil || '';
  return { stile, wahl };
}
/** Treffer mit Bestand vergleichen. melder: [{ key, art, adresse }] (angelegt) · aufPlan: Set der Melder, die auf diesem Plan schon einen Marker haben · gruppen: Meldegruppen der Anlage
 *  → { liegt: [treffer], verknuepfen: [{ …treffer, melder }], neu: [{ mg, vorhanden, ersatz, laut, melder: [treffer] }] }
 *  ersatz = Typ für Melder ohne Kürzel im Plan (Art der Gruppe, sonst der häufigste erkannte Typ der Gruppe), laut = Anzahl je erkanntem Typ */
export function vorschlag(T, melder = [], aufPlan = new Set(), gruppen = []) {
  const M = new Map(melder.map(m => [m.key, m])), liegt = [], verknuepfen = [], G = new Map();
  for (const t of T) {
    if (aufPlan.has(t.ref) && M.has(t.ref)) liegt.push(t);
    else if (M.has(t.ref)) verknuepfen.push({ ...t, melder: M.get(t.ref) });
    else { if (!G.has(t.mg)) G.set(t.mg, []); G.get(t.mg).push({ ...t, aufPlan: aufPlan.has(t.ref) }); }
  }
  const neu = [...G].map(([mg, L]) => {
    const g = gruppen.find(x => +x.mg === mg), laut = {}; for (const m of L) if (m.typ) laut[m.typ] = (laut[m.typ] || 0) + 1;
    return { mg, vorhanden: !!g, ersatz: g?.art || Object.keys(laut).sort((a, b) => laut[b] - laut[a])[0] || '', laut, melder: L };
  });
  return { liegt, verknuepfen, neu };
}
/** Zahlen kurz: [1,2,3,5] → „1–3, 5“ */
export function bereiche(N) {
  const S = [...N].sort((a, b) => a - b), A = [];
  for (const n of S) { const l = A[A.length - 1]; if (l && n === l[1] + 1) l[1] = n; else A.push([n, n]); }
  return A.map(([a, b]) => a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(', ');
}
