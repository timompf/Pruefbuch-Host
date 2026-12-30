// BMA Servicebuch – Melderimport: Zeilen der Datei mit den vorhandenen Meldegruppen zusammenführen (30.12.2026). Rein, ohne Imports.
// Grundregel (docs/VORGABEN.md): Ein Import überschreibt nichts Eigenes. Leere Felder füllt die Datei, abweichende nur nach Auswahl; Einbauort,
// Melderalter und Lage eines vorhandenen Melders bleiben immer.
const s = v => String(v ?? '').trim();
const typVon = art => art === 'DKM' || art === 'FSE' ? 'hand' : art === 'TM' ? 'tech' : 'auto';

/** Schlüssel „mg/nr“ aller vorhandenen Melder; Gruppen der Anlage (melder als Liste) oder des Entwurfs (melder als Objekt) */
export const vorhandeneMelder = gruppen => new Set((gruppen || []).flatMap(g => Object.values(g.melder || {}).map(m => `${+g.mg}/${+m.nr}`)));

/** Zeilen des Imports P je Melder: { zeilen: [{ mg, nr, art, text, ring, alter }], ausgelassen }.
 *  typ(text) → Meldertyp oder ''; std für unbekannte Typen: Kürzel, '?' = ohne Typ, '-' = auslassen. Vorhandene Melder (da) werden nie ausgelassen. */
export function importZeilen(P, { typ, std = 'ORM', da = new Set(), aus = new Set() } = {}) {
  const zeilen = []; let ausgelassen = 0;
  for (const r of (P?.rows || []).slice(1)) {
    const mg = +r[0]; if (!(mg >= 1) || aus.has(mg)) continue;
    const nrs = P.einz ? [+r[1]].filter(n => n >= 1) : Array.from({ length: Math.max(1, Math.min(255, +r[1] || 1)) }, (_, i) => i + 1), art = typ(r[2]);
    for (const nr of nrs) {
      const alt = da.has(`${mg}/${nr}`);
      if (!art && std === '-' && !alt) { ausgelassen++; continue; }
      zeilen.push({ mg, nr, art: art || (alt || std === '-' || std === '?' ? '' : std), text: s(r[3]), ring: s(r[4]), alter: s(r[5]) });
    }
  }
  return { zeilen, ausgelassen };
}
const haeufigster = L => { const z = {}; for (const x of L) if (x) z[x] = (z[x] || 0) + 1; return Object.entries(z).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
const jeGruppe = zeilen => { const G = new Map(); for (const z of zeilen || []) { if (!G.has(z.mg)) G.set(z.mg, []); G.get(z.mg).push(z); } return G; };
const erster = (L, f) => L.find(z => z[f])?.[f] || '';

/** Meldegruppen der Anlage mit den Zeilen zusammenführen → { gruppen, neuG, neuM } (das Original bleibt unverändert).
 *  ersetzen: Meldegruppen, bei denen Text, Ring, Typ und Melderzahl aus der Datei gelten; nurDatei: Gruppen, die nicht in der Datei stehen, entfallen. */
export function gruppenAbgleichen(gruppen, zeilen, { ersetzen = new Set(), nurDatei = false, einz = true } = {}) {
  const Z = jeGruppe(zeilen), G = new Map((gruppen || []).filter(g => !nurDatei || Z.has(+g.mg)).map(g => [+g.mg, { ...g, melder: (g.melder || []).map(m => ({ ...m })) }]));
  let neuG = 0, neuM = 0;
  for (const [mg, L] of Z) {
    const neu = !G.has(mg), datei = !neu && ersetzen.has(mg);
    if (neu) { G.set(mg, { id: 'g' + mg, mg, typ: 'auto', art: '', text: '', ring: '', melder: [] }); neuG++; }
    const g = G.get(mg), alter = erster(L, 'alter');
    for (const f of ['text', 'ring']) { const w = erster(L, f); if (w && (datei || !s(g[f]))) g[f] = w; }
    if (!einz && alter && !g.alter) g.alter = alter;
    for (const m of g.melder) if (!m.art && g.art) m.art = g.art;   // vorhandene Melder behalten ihren Typ, auch wenn die Mehrheit wechselt
    const nach = new Map(g.melder.map(m => [+m.nr, m]));
    for (const z of L) {
      const m = nach.get(z.nr);
      if (m) { if (z.art && (datei || !m.art)) m.art = z.art; continue; }
      const n = { nr: z.nr, ...(z.art ? { art: z.art } : {}), ...(einz && z.alter ? { alter: z.alter } : {}) }; g.melder.push(n); nach.set(z.nr, n); neuM++;
    }
    if (datei) { const N = new Set(L.map(z => z.nr)); g.melder = g.melder.filter(m => N.has(+m.nr)); }
    const top = haeufigster(g.melder.map(m => m.art));   // häufigster Typ wird Gruppentyp, Abweichungen bleiben je Melder
    if (top) { g.art = top; g.typ = typVon(top); for (const m of g.melder) if (m.art === top) delete m.art; }
    g.melder.sort((x, y) => x.nr - y.nr);
  }
  return { gruppen: [...G.values()].sort((x, y) => x.mg - y.mg), neuG, neuM };
}

/** Unterschiede je vorhandener Meldegruppe: { mg: [{ feld: 'melder'|'art'|'text'|'ring', alt, neu, leer }] } – leer: das Feld ist frei und wird ohnehin gefüllt (melder: es kommen nur welche dazu) */
export function unterschiede(gruppen, zeilen) {
  const B = new Map((gruppen || []).map(g => [+g.mg, g])), out = {};
  for (const [mg, L] of jeGruppe(zeilen)) {
    const g = B.get(mg); if (!g) continue;
    const U = [], M = Object.values(g.melder || {}), N = new Set(L.map(z => z.nr)), arten = [...new Set(L.map(z => z.art).filter(Boolean))];
    if (M.length !== N.size || M.some(m => !N.has(+m.nr))) U.push({ feld: 'melder', alt: String(M.length), neu: String(N.size), leer: M.every(m => N.has(+m.nr)) });
    if (arten.length && !arten.includes(g.art || '')) U.push({ feld: 'art', alt: g.art || '', neu: arten.join('/'), leer: !g.art });
    for (const f of ['text', 'ring']) { const w = erster(L, f); if (w && w !== s(g[f])) U.push({ feld: f, alt: s(g[f]), neu: w, leer: !s(g[f]) }); }
    if (U.length) out[mg] = U;
  }
  return out;
}
