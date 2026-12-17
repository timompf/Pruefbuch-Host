// BMA Servicebuch – Ringe an der Anlage und im Vorgang (Lastenheft 16.12.2026, Task 1.8). Reine Logik ohne Imports (tests/ringabgleich_test.mjs).
// Die Anlage hat je Ring ein Feld tn_<Zentrale>_<Ring> (wie die Inbetriebnahme). Beim Start eines Vorgangs werden die Ringe in den Vorgang kopiert
// und je Ring der Stand gemerkt (tnStart_<Z>_<R> = Hash). Beim Abschluss geht nur ein im Vorgang geänderter Ring an die Anlage – und nur still,
// wenn die Anlage seit dem Start unverändert ist; sonst entsteht eine Gegenüberstellung (Vorgang ↔ Anlage), die der Benutzer je Ring entscheidet.
// Der Hash kommt vom Aufrufer (sha256 über stabil aus signatur.js), damit dieses Modul ohne Imports bleibt.

const istRing = (k, v) => k.startsWith('tn_') && Array.isArray(v);
export const startFeld = feld => 'tnStart_' + feld.slice(3);
const kopie = L => JSON.parse(JSON.stringify(L || []));

/** Ringe der Anlage → { [tn_Z_R]: Liste }. Ohne tn_* die flache Liste a.teilnehmer über umwandeln(a) (keine Migration, nur Lesen). */
export function ringeDerAnlage(anlage, umwandeln = null) {
  const R = Object.fromEntries(Object.entries(anlage || {}).filter(([k, v]) => istRing(k, v)));
  if (Object.keys(R).length || !umwandeln || !(anlage?.teilnehmer || []).length) return R;
  return Object.fromEntries(Object.entries(umwandeln(anlage) || {}).filter(([k, v]) => istRing(k, v)));
}
/** Start eines Vorgangs: { felder: { tn_Z_R: Kopie }, start: { tnStart_Z_R: Hash } } */
export function ringeStart(anlage, hash, umwandeln = null) {
  const felder = {}, start = {};
  for (const [k, L] of Object.entries(ringeDerAnlage(anlage, umwandeln))) { felder[k] = kopie(L); start[startFeld(k)] = hash(L); }
  return { felder, start };
}
/** Abschluss: { setzen: { tn_Z_R: Liste des Vorgangs }, konflikte: [{ feld, anlage, vorgang }] } – nur Ringe, die im Vorgang anders sind als ihr Start */
export function ringeUebernehmen(anlage, pruefung, hash, umwandeln = null) {
  const RA = ringeDerAnlage(anlage, umwandeln), setzen = {}, konflikte = [];
  for (const [k, L] of Object.entries(pruefung || {})) {
    if (!istRing(k, L)) continue;
    const st = pruefung[startFeld(k)], hv = hash(L), ha = hash(RA[k] || []);
    const startHash = st ?? hash([]);                      // Ring ohne Startstand: im Vorgang neu angelegt (Anlage hatte ihn nicht)
    if (hv === startHash) continue;                        // im Vorgang nicht geändert
    if (ha === hv) continue;                               // Anlage hat schon denselben Stand
    if (ha === startHash) setzen[k] = kopie(L);           // Anlage seit dem Start unverändert → ersetzen
    else konflikte.push({ feld: k, anlage: kopie(RA[k] || []), vorgang: kopie(L) });
  }
  return { setzen, konflikte };
}
