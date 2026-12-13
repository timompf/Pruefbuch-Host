// BMA Servicebuch – Gerätelisten unter dem Plan (Liste 13.12.2026): reine Logik ohne Imports.
// Zuordnung der Marker eines Plans (geplant) zu den Meldern und Geräten der Anlage (angelegt): MG/Nr., sonst Adresse/SN; Geräte ohne MG/Nr. über ihre Verknüpfung zum Marker.
const norm = v => String(v ?? '').trim().toLowerCase();
const teile = ref => { const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(String(ref || '')); return m && +m[1] >= 1 && +m[2] >= 1 ? { mg: +m[1], nr: +m[2] } : null; };
const refZahl = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true });
/** Unterschiede eines zugeordneten Paares: Meldertyp (nur wenn der Marker einen trägt), Adresse/SN */
export function unterschiede(marker, geraet) {
  const U = [], mt = norm(marker.typ), gt = norm(geraet.art ?? geraet.typ);
  if (mt && gt && mt !== gt) U.push('Meldertyp');
  if (norm(marker.adr) !== norm(geraet.adresse ?? geraet.adr)) U.push('Adresse/SN');
  return U;
}
/** marker: [{ id, ref, adr, typ, notiz, seite }] · melder: [{ key, art, adresse, ort }] · geraete: [{ id, name, typ, adr, vorgemerkt, marker }]
 *  o.andere: Set der Melder (key), die auf einem anderen Plan der Anlage liegen – sie gelten nicht als fehlend.
 *  → [{ stand: 'passt'|'abweichend'|'plan'|'anlage', marker, geraet, unterschiede, ueber: 'ref'|'adr'|'marker'|'' }]; jede Seite höchstens einmal */
export function abgleich(marker, melder, geraete = [], o = {}) {
  const frei = new Map(melder.map(m => [m.key, m])), Z = [], offen = [];
  const paar = (m, g, ueber) => { const U = unterschiede(m, g); Z.push({ stand: U.length ? 'abweichend' : 'passt', marker: m, geraet: g, unterschiede: U, ueber }); };
  for (const m of marker) { const g = m.ref && frei.get(m.ref); if (g) { frei.delete(m.ref); paar(m, g, 'ref'); } else offen.push(m); }
  const nurPlan = [], G = new Map(geraete.filter(g => g.marker).map(g => [g.marker, g]));
  for (const m of offen) {
    const g = G.get(m.id); if (g) { Z.push({ stand: 'passt', marker: m, geraet: g, unterschiede: [], ueber: 'marker' }); continue; }
    const a = norm(m.adr), t = a && !m.ref ? [...frei.values()].find(x => norm(x.adresse) === a) : null;
    if (t) { frei.delete(t.key); paar(m, t, 'adr'); } else nurPlan.push(m);
  }
  Z.sort((x, y) => refZahl(x.geraet.key ?? x.geraet.name ?? '', y.geraet.key ?? y.geraet.name ?? ''));
  for (const m of nurPlan) Z.push({ stand: 'plan', marker: m, geraet: null, unterschiede: [], ueber: '' });
  for (const g of [...frei.values()].sort((x, y) => refZahl(x.key, y.key))) if (!o.andere?.has(g.key)) Z.push({ stand: 'anlage', marker: null, geraet: g, unterschiede: [], ueber: '' });
  return Z;
}
/** Marker in die Anlage übernehmen. Mit MG/Nr.: Melder in seiner Meldegruppe (die Gruppe bei Bedarf; Art aus dem Meldertyp) → { gruppen, neu };
 *  ohne MG/Nr.: Vormerkung für die Geräteaufstellung → { vormerkung }. o.auto: Meldertyp → automatisch? (Vorgabe: alles außer DKM) */
export function uebernahme(marker, gruppen, o = {}) {
  const T = teile(marker.ref), adr = String(marker.adr || '').trim(), typ = String(marker.typ || '').trim();
  if (!T) return { vormerkung: { marker: marker.id, name: String(marker.notiz || '').trim() || typ || 'Gerät aus dem Plan', typ, adr } };
  const G = (gruppen || []).map(g => ({ ...g, melder: (g.melder || []).map(m => ({ ...m })) })), auto = o.auto || (t => t !== 'DKM');
  let g = G.find(x => +x.mg === T.mg);
  if (!g) { const ids = new Set(G.map(x => x.id)); let id = 'gp' + T.mg; for (let n = 2; ids.has(id); n++) id = `gp${T.mg}_${n}`;
    g = { id, mg: T.mg, typ: !typ || auto(typ) ? 'auto' : 'hand', art: typ, text: '', melder: [] }; G.push(g); G.sort((a, b) => a.mg - b.mg); }
  if (g.melder.some(m => +m.nr === T.nr)) return { gruppen: G, neu: false };
  g.melder.push({ nr: T.nr, ...(typ && typ !== g.art ? { art: typ } : {}), ...(adr ? { adresse: adr } : {}) }); g.melder.sort((a, b) => a.nr - b.nr);
  return { gruppen: G, neu: true };
}
/** Gleichstand Plan → Anlage: Meldertyp und Adresse/SN des Markers in den Melder (Typ wie die Gruppe steht nicht am Melder) */
export function planZuAnlage(marker, melder, gruppenArt = '') {
  const m = { ...melder }, typ = String(marker.typ || '').trim(), adr = String(marker.adr || '').trim();
  if (typ) { if (typ === gruppenArt) delete m.art; else m.art = typ; }
  if (adr) m.adresse = adr; else delete m.adresse;
  return m;
}
/** Gleichstand Anlage → Plan: Meldertyp und Adresse/SN des Melders in den Marker */
export const anlageZuPlan = melder => ({ typ: melder.art || '', adr: String(melder.adresse ?? '').trim() });
export const refTeile = teile;
