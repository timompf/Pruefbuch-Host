// BMA Servicebuch – Stand vor einem Import merken und zurückholen (30.12.2026). Rein, ohne Imports.
// Gemerkt wird je Feld des Datensatzes nur, was der Import geändert hat; bei Listen mit Id (bzw. Meldegruppe) je Eintrag. Zurückgeholt wird ein Eintrag
// nur, solange er noch so ist, wie ihn der Import hinterlassen hat – spätere Änderungen bleiben.
const OHNE = /^(sgv|iv_zentrale|imp_.*|id|art|basis|version|geaendert.*|_.*)$/;
const sortiert = x => Array.isArray(x) ? x.map(sortiert) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, sortiert(x[k])])) : x;
const text = x => x == null ? '' : JSON.stringify(sortiert(x));
/** kurze Prüfsumme (zweimal FNV-1a mit verschiedenem Anfang), damit der Stand nach dem Import nicht mitgespeichert werden muss */
const summe = x => { const t = text(x); if (!t) return ''; let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x01000193) + i >>> 0; } return a.toString(36) + b.toString(36); };
const schl = e => e && typeof e === 'object' ? e.id != null ? String(e.id) : e.mg != null ? `mg${e.mg}` : '' : '';
const liste = L => Array.isArray(L) && L.every(schl) && new Set(L.map(schl)).size === L.length;

/** Datensatz vorher und nachher → { feld: { e: { schlüssel: { alt, i, neu } } } | { alt, neu } } (neu = Prüfsumme), null ohne Änderung */
export function standDavor(vorher, nachher) {
  const out = {};
  for (const k of new Set([...Object.keys(vorher || {}), ...Object.keys(nachher || {})])) {
    if (OHNE.test(k)) continue;
    const a = vorher?.[k], b = nachher?.[k]; if (text(a) === text(b)) continue;
    if (liste(a || []) && liste(b || []) && (a || b).length + (b || []).length > 0) {
      const A = new Map((a || []).map((x, i) => [schl(x), [x, i]])), B = new Map((b || []).map(x => [schl(x), x])), e = {};
      for (const s of new Set([...A.keys(), ...B.keys()])) { const [x, i] = A.get(s) || [null, -1], y = B.get(s); if (text(x) !== text(y)) e[s] = { alt: x, i, neu: summe(y) }; }
      out[k] = { e };
    } else out[k] = { alt: a ?? null, neu: summe(b) };
  }
  return Object.keys(out).length ? out : null;
}
/** Stand davor auf den heutigen Datensatz anwenden → { felder (zum Speichern), zurueck, behalten } */
export function zurueckholen(stand, jetzt) {
  const felder = {}; let zurueck = 0, behalten = 0;
  for (const [k, s] of Object.entries(stand || {})) {
    if (!s.e) { if (summe(jetzt?.[k]) === s.neu) { felder[k] = s.alt; zurueck++; } else behalten++; continue; }
    let L = [...(jetzt?.[k] || [])], n = 0;
    for (const [id, x] of Object.entries(s.e)) {
      const i = L.findIndex(y => schl(y) === id); if (summe(i < 0 ? null : L[i]) !== x.neu) { behalten++; continue; }
      if (!x.alt) L.splice(i, 1); else if (i >= 0) L[i] = x.alt; else L.splice(x.i, 0, x.alt);
      n++;
    }
    if (n) { felder[k] = L; zurueck += n; }
  }
  return { felder, zurueck, behalten };
}
