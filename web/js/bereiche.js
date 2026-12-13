// BMA Servicebuch – Bereiche einer Anlage als Baum (Liste vom 12.12.2026). Rein, ohne Imports.
// Bereich: { id, name, eltern?: id des übergeordneten Bereichs, mg?: [Meldegruppen], notiz?, geraete?: ['netz:<id>', 'steuer:<id>', 'gl:<id>', 's<seite>:<id>'] }

/** Bereiche in Baumreihenfolge mit Tiefe: [{ ...bereich, tiefe }]. Fehlt der übergeordnete Bereich (oder hängt er im Kreis), steht der Bereich oben. */
export function baumListe(L) {
  const B = (L || []).filter(Boolean), ids = new Set(B.map(b => b.id)), out = [], drin = new Set();
  const kinder = id => B.filter(b => (b.eltern || '') === id);
  const lauf = (b, tiefe) => { if (drin.has(b.id)) return; drin.add(b.id); out.push({ ...b, tiefe }); for (const k of kinder(b.id)) lauf(k, tiefe + 1); };
  for (const b of B) if (!b.eltern || !ids.has(b.eltern)) lauf(b, 0);
  for (const b of B) lauf(b, 0);   // Reste eines Kreises
  return out;
}
/** Kennungen aller Unterbereiche (beliebig tief) */
export function nachfahren(L, id) {
  const out = new Set(); let neu = true;
  while (neu) { neu = false; for (const b of L || []) if (b.eltern && (b.eltern === id || out.has(b.eltern)) && !out.has(b.id) && b.id !== id) { out.add(b.id); neu = true; } }
  return out;
}
/** Bereiche, unter die sich der Bereich id hängen lässt (nicht er selbst, nicht seine Unterbereiche) – in Baumreihenfolge */
export function moeglicheEltern(L, id) { const N = id ? nachfahren(L, id) : new Set(); return baumListe(L).filter(b => b.id !== id && !N.has(b.id)); }
/** Bereich entfernen; seine Unterbereiche rücken eine Ebene auf */
export function ohne(L, id) { const b = (L || []).find(x => x.id === id); if (!b) return [...(L || [])]; return L.filter(x => x.id !== id).map(x => x.eltern === id ? { ...x, eltern: b.eltern || '' } : x); }
/** Pfad eines Bereichs: „Gebäude A › Erdgeschoss › Flur West“ */
export function pfad(L, id) { const T = []; const gesehen = new Set(); let b = (L || []).find(x => x.id === id); while (b && !gesehen.has(b.id)) { gesehen.add(b.id); T.unshift(b.name); b = b.eltern ? L.find(x => x.id === b.eltern) : null; } return T.join(' › '); }
/** Geräte, die sich einem Bereich zuordnen lassen: [[schlüssel, name, gruppe]]. q = { netz, steuer, geraeteliste, listen: [[seitenId, titel, einträge, hauptfeld]] } */
export function geraeteWahl(q = {}) {
  const out = [];
  for (const n of q.netz || []) out.push([`netz:${n.id}`, n.ort || 'Netzteil', 'Netzteile']);
  for (const s of q.steuer || []) out.push([`steuer:${s.id}`, [s.gruppe, s.art].filter(Boolean).join(' – ') || 'Steuergruppe', 'Steuergruppen']);
  for (const [sid, titel, E, haupt] of q.listen || []) for (const r of E || []) out.push([`s${sid}:${r.id}`, String(r[haupt] || r.bez || r.name || '?'), titel]);
  for (const g of q.geraeteliste || []) out.push([`gl:${g.id}`, [g.anz ? g.anz + ' ×' : '', g.bez, g.typ].filter(Boolean).join(' '), 'Zusätzliche Komponenten']);
  return out.filter(x => !x[0].endsWith(':undefined') && !x[0].endsWith(':'));
}
/** Namen der zugeordneten Geräte (entfallene werden übergangen) */
export const geraeteNamen = (wahl, keys) => (keys || []).map(k => (wahl.find(w => w[0] === k) || [])[1]).filter(Boolean);
/** Meldegruppen zum Auswählen (Rückmeldung 13.12.2026: keine Nummernliste mehr): vorhandene Gruppen aufsteigend, gewählte markiert;
    gewählte, die es (noch) nicht gibt, stehen dahinter und sind gekennzeichnet. alle: [{ mg, text? }] */
export function gruppenKacheln(alle = [], gewaehlt = []) {
  const an = new Set((gewaehlt || []).map(Number)), K = new Map();
  for (const g of alle) if (+g.mg >= 1) K.set(+g.mg, { mg: +g.mg, text: g.text || '', an: an.has(+g.mg), fehlt: false });
  for (const n of an) if (n >= 1 && !K.has(n)) K.set(n, { mg: n, text: '', an: true, fehlt: true });
  return [...K.values()].sort((x, y) => x.fehlt - y.fehlt || x.mg - y.mg);
}
/** Nummern einer Reihe „von – bis“ („bis“ leer = eine Nummer, beides leer = keine) */
export function reihe(v, b, max = 9999) {
  v = String(v ?? '').trim(); b = String(b ?? '').trim(); if (!v && !b) return [];
  const von = +v, bis = b ? +b : von;
  if (!v || !Number.isInteger(von) || !Number.isInteger(bis) || von < 1 || bis < von || bis > max) throw new Error(`Nummern bitte als ganze Zahlen von 1 bis ${max} („von“ nicht größer als „bis“).`);
  return Array.from({ length: bis - von + 1 }, (_, i) => von + i);
}
