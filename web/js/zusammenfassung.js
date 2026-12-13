// BMA Servicebuch – Zusammenfassen gleicher Einträge im Protokoll (Liste vom 12.12.2026): Meldegruppen mit gleichem Ergebnis stehen in
// einer Zeile („Meldegruppen 1–12, 14“), einzeln erscheinen nur Gruppen mit Abweichung oder Bemerkung. Rein, ohne Imports.

/** Nummern als Bereiche: [1,2,3,5] → „1–3, 5“ */
export function bereichText(nummern) {
  const L = [...new Set((nummern || []).map(Number).filter(Number.isFinite))].sort((a, b) => a - b), R = [];
  for (const n of L) { const x = R[R.length - 1]; if (x && n === x[1] + 1) x[1] = n; else R.push([n, n]); }
  return R.map(([a, b]) => a === b ? String(a) : `${a}–${b}`).join(', ');
}
/** Einträge { key, nr, sig, einzeln? } mit gleicher Signatur zusammenlegen (Reihenfolge des ersten Auftretens); „einzeln“ bleibt für sich.
 *  → [{ sig, einzeln, nummern, keys, erster }] */
export function gleicheZusammen(E) {
  const out = [], nach = new Map();
  for (const e of E || []) {
    if (e.einzeln) { out.push({ sig: e.sig, einzeln: true, nummern: [e.nr], keys: [e.key], erster: e }); continue; }
    let g = nach.get(e.sig); if (!g) { g = { sig: e.sig, einzeln: false, nummern: [], keys: [], erster: e }; nach.set(e.sig, g); out.push(g); }
    g.nummern.push(e.nr); g.keys.push(e.key);
  }
  return out;
}
