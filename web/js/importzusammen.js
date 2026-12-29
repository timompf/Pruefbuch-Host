// BMA Servicebuch – mehrere Import-Dateien in einem Schritt zusammenführen (Lastenheft 16.12.2026, 4.2 F1). Rein, ohne Imports.
// Teilnehmer werden über (Zentrale, Ring, Top-Adresse) zusammengeführt, ohne Top-Adresse über (MG, Melder-Nr.). Felder ergänzen sich
// (vorhandene Werte gehen vor, info wird verbunden). Widersprüche (verschiedene MG an derselben Position) werden angezeigt, nicht geraten.

const s = v => String(v ?? '').trim();
const posSchluessel = x => x.top != null && x.top !== '' ? `${s(x.zentrale) || '1'}|${s(x.ring)}|${x.top}` : '';
const mgSchluessel = x => x.mg != null && x.nr != null ? `mg|${x.mg}|${x.nr}` : '';
const LISTEN = ['steuerungen', 'ausloeser', 'bestandteile', 'fwp'];

/** [P, P, …] → { P, widersprueche: [{ ort, a, b }] } */
export function importeZusammen(Ps) {
  const L = (Ps || []).filter(p => p && !p.fehler);
  if (L.length < 2) return { P: L[0] || null, widersprueche: [] };
  const haupt = [...L].sort((x, y) => (y.rows?.length || 0) - (x.rows?.length || 0))[0];   // Melderliste aus der ausführlicheren Datei
  const P = { ...haupt, fmt: L.map(p => p.fmt).join(' + '), hin: [...new Set(L.flatMap(p => p.hin || []))], skip: L.flatMap(p => p.skip || []), mg: Object.assign({}, ...L.map(p => p.mg || {}).reverse()), teilnehmer: [] };
  for (const k of LISTEN) { const W = L.flatMap(p => p[k] || []); if (W.length) P[k] = W.filter((x, i) => W.findIndex(y => JSON.stringify(y) === JSON.stringify(x)) === i); }
  if (P.steuerungen) { const G = new Map(); for (const x of P.steuerungen) { const k = s(x.nr) ? `${s(x.zentrale) || '1'}|${s(x.nr)}` : `#${G.size}`, y = G.get(k);   // 29.12.2026: dieselbe Steuerung aus zwei Dateien – Felder ergänzen sich
    if (!y) G.set(k, { ...x }); else for (const [f, v] of Object.entries(x)) if ((y[f] == null || y[f] === '') && v != null && v !== '') y[f] = v; } P.steuerungen = [...G.values()]; }
  // Import & Zentrale (20.12.2026): Zentralen je Nummer (Felder ergänzen sich), Baugruppen je Seriennummer bzw. Zentrale + Steckplatz + Typ, Geräte je Inhalt
  { const Zs = []; for (const z of L.flatMap(p => p.zentralen || [])) { const y = Zs.find(x => s(x.nr) === s(z.nr)); if (!y) Zs.push({ ...z }); else for (const [k, v] of Object.entries(z)) if ((y[k] == null || y[k] === '') && v != null && v !== '') y[k] = v; }
    if (Zs.length) P.zentralen = Zs;
    const sn = b => /^[0?\-]*$/.test(s(b.sn)) ? '' : s(b.sn), Bs = [];
    for (const b of L.flatMap(p => p.baugruppen || [])) {
      const y = Bs.find(x => (sn(b) && sn(x) === sn(b)) || (s(x.znr) === s(b.znr) && s(x.steckplatz) && s(x.steckplatz) === s(b.steckplatz) && s(x.typ).toLowerCase() === s(b.typ).toLowerCase()));
      if (!y) Bs.push({ ...b }); else for (const [k, v] of Object.entries(b)) if ((y[k] == null || y[k] === '') && v != null && v !== '') y[k] = v;
    }
    if (Bs.length) P.baugruppen = Bs;
    for (const k of ['geraete', 'akkus']) { const W = L.flatMap(p => p[k] || []); if (W.length) P[k] = W.filter((x, i) => W.findIndex(y => JSON.stringify(y) === JSON.stringify(x)) === i); } }
  for (const k of ['zentrale', 'akku']) { const W = L.map(p => p[k]).filter(x => x && Object.keys(x).length); if (W.length) P[k] = Object.assign({}, ...W.reverse()); }
  const widersprueche = [], T = [];
  const finde = x => { const pk = posSchluessel(x), mk = mgSchluessel(x);
    return T.find(y => pk && posSchluessel(y) === pk && (y.rolle === x.rolle || (y.mg != null && x.mg != null))) || T.find(y => !pk && mk && mgSchluessel(y) === mk) || T.find(y => !posSchluessel(y) && mk && mgSchluessel(y) === mk); };
  for (const p of L) for (const x of p.teilnehmer || []) {
    const y = finde(x);
    if (!y) { T.push({ ...x }); continue; }
    if (x.mg != null && y.mg != null && (+x.mg !== +y.mg || (x.nr != null && y.nr != null && +x.nr !== +y.nr))) {
      widersprueche.push({ ort: `Zentrale ${s(y.zentrale) || '1'}, Ring ${s(y.ring)}, Position ${y.top}`, a: `${y.mg}/${y.nr ?? ''}`, b: `${x.mg}/${x.nr ?? ''}` });
      continue;   // nicht raten: der erste Wert bleibt, der Widerspruch steht in der Anzeige
    }
    for (const [k, v] of Object.entries(x)) {
      if (k === 'info') { const I = [y.info, v].filter(Boolean).join('\n').split('\n'); y.info = [...new Set(I)].join('\n').slice(0, 500); }
      else if ((y[k] == null || y[k] === '') && v != null && v !== '') y[k] = v;
    }
  }
  P.teilnehmer = T.sort((a, b) => s(a.zentrale).localeCompare(s(b.zentrale), 'de', { numeric: true }) || s(a.ring).localeCompare(s(b.ring), 'de', { numeric: true }) || (a.top ?? a.pos ?? 0) - (b.top ?? b.pos ?? 0));
  if (widersprueche.length) P.hin = [...P.hin, `${widersprueche.length} Widerspr${widersprueche.length === 1 ? 'uch' : 'üche'} zwischen den Dateien (verschiedene Meldergruppen an derselben Position): ${widersprueche.slice(0, 5).map(w => `${w.ort}: ${w.a} bzw. ${w.b}`).join('; ')}${widersprueche.length > 5 ? ' …' : ''}`];
  return { P, widersprueche };
}
