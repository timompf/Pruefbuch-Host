// In-Memory-Speicher mit demselben Vertrag wie der Adapter über speicher.js (Felder, Versionen, „dirty“, Löschvermerk) –
// gemeinsam für tests/import_uebernahme_test.mjs und den Simulator tests/import_simulation.mjs.
// start: [{ id, art, d, v?, weg?, dirty? }]. s.wirfBei = n: der n-te Schreibaufruf (gezählt ab Erzeugung) wirft „Speicher voll (Test)“.
const klon = x => JSON.parse(JSON.stringify(x));
const einfrieren = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const v of Object.values(x)) einfrieren(v); } return x; };
/** opt.schnell (Simulator): Lesen liefert tief eingefrorene, zwischengespeicherte Kopien (gleicher Inhalt, kein Klonen je Aufruf; jeder Schreibvorgang
 *  verwirft den Zwischenspeicher). Wer ein gelesenes Objekt verändern wollte, bekäme in Modulen (strict mode) einen TypeError – kein stiller Fehler. */
export function speicherNeu(start = [], { schnell = false } = {}) {
  const recs = new Map(), nachArt = new Map(), cacheH = new Map(), cacheA = new Map();
  const leeren = (id, art) => { cacheH.delete(id); cacheA.delete(art); };
  const indexiere = r => { if (!nachArt.has(r.art)) nachArt.set(r.art, new Set()); nachArt.get(r.art).add(r.id); };
  for (const r of start) { const x = { id: r.id, art: r.art, d: klon(r.d), v: r.v ?? 1, weg: !!r.weg, dirty: klon(r.dirty || {}), wegDirty: false }; recs.set(r.id, x); indexiere(x); }
  let aufrufe = 0;
  const s = {
    recs, wirfBei: 0, schreibAufrufe: () => aufrufe,
    hol: id => {
      if (schnell && cacheH.has(id)) return cacheH.get(id);
      const r = recs.get(id), x = r && !r.weg ? { ...klon(r.d), id: r.id, _v: r.v } : null;
      if (schnell) cacheH.set(id, einfrieren(x));
      return x;
    },
    alle: art => {
      if (schnell && cacheA.has(art)) return [...cacheA.get(art)];
      const out = []; for (const id of nachArt.get(art) || []) { const r = recs.get(id); if (r && !r.weg) out.push(schnell ? s.hol(id) : { ...klon(r.d), id: r.id, _v: r.v }); }
      if (schnell) cacheA.set(art, out);
      return schnell ? [...out] : out;
    },
    speichere(art, id, felder) {
      aufrufe++; leeren(id, art); if (recs.get(id)) leeren(id, recs.get(id).art);
      if (s.wirfBei && aufrufe === s.wirfBei) throw new Error('Speicher voll (Test)');
      let r = recs.get(id); if (!r) { r = { id, art, d: {}, v: 0, weg: false, dirty: {}, wegDirty: false }; recs.set(id, r); indexiere(r); }
      for (const [k, v] of Object.entries(felder)) { if (k === 'id' || k === '_v') continue; if (JSON.stringify(r.d[k]) === JSON.stringify(v)) continue; r.d[k] = v === undefined ? null : klon(v); r.dirty[k] = 1; }
      if (r.weg && Object.keys(felder).length) { r.weg = false; r.wegDirty = false; }
      return id;
    },
    schnappschuss: id => { const r = recs.get(id); return r ? klon({ d: r.d, dirty: r.dirty, weg: r.weg, wegDirty: r.wegDirty, v: r.v }) : null; },
    zuruecksetzen(id, snap) { const r = recs.get(id); leeren(id, r.art); Object.assign(r, klon(snap)); },
    entferne(id) { const r = recs.get(id); if (r && r.v === 0) { leeren(id, r.art); recs.delete(id); nachArt.get(r.art)?.delete(id); return true; } return false; },
    /** Zwischenspeicher verwerfen (nach direktem Eingriff in recs, z. B. Version im Test erhöht) */
    neuLesen() { cacheH.clear(); cacheA.clear(); },
  };
  return s;
}
/** vollständiger Zustand (alle Datensätze mit Feldern, Version, dirty, Löschvermerk) als vergleichbare Zeichenkette */
export const zustand = s => JSON.stringify([...s.recs.values()].sort((a, b) => a.id.localeCompare(b.id)));
