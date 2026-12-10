// BMA Servicebuch – Marker auf Plänen (seit 1.7.0, Spec 3). Rein, ohne Imports.
// Ebenen: melder (mit Melder verknüpft: Meldegruppe/Nummer), messpunkt, notiz. Koordinaten relativ zur Seite (0…1).
// Darstellung je Marker: symbol (Symbol des Meldertyps) · ring (Ring mit Nummer) · original (Farbe des Originals, kein Statuscode).
export const ZUSATZ = [['', '–'], ['zd', 'ZD Zwischendecke'], ['zb', 'ZB Zwischenboden'], ['db', 'Doppelboden']];
export const EBENEN = { melder: 'Melder', messpunkt: 'Messpunkte', notiz: 'Notizen' };
export const DARSTELLUNG = { symbol: 'Symbol', ring: 'Ring mit Nummer', original: 'Farbe des Originals' };
const in01 = v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1;
export function markerBilden(m) {
  if (!EBENEN[m.ebene]) throw new Error('Unbekannte Ebene: ' + m.ebene);
  if (!in01(m.x) || !in01(m.y)) throw new Error('Die Position muss auf dem Plan liegen (0…1).');
  if (m.ebene === 'melder' && !m.typ) throw new Error('Bitte den vorgesehenen Meldertyp wählen.');
  if (!m.plan) throw new Error('Plan fehlt.');
  const o = { plan: m.plan, seite: +m.seite || 1, x: Math.round(m.x * 1e5) / 1e5, y: Math.round(m.y * 1e5) / 1e5, ebene: m.ebene, darstellung: DARSTELLUNG[m.darstellung] ? m.darstellung : 'symbol' };
  for (const k of ['ref', 'typ', 'zusatz', 'notiz', 'farbe', 'von', 'nr', 'anlage', 'symbol']) if (m[k] != null && m[k] !== '') o[k] = m[k];
  return o;
}
export const verschieben = (m, x, y) => { if (!in01(x) || !in01(y)) throw new Error('Die Position muss auf dem Plan liegen.'); return { ...m, x: Math.round(x * 1e5) / 1e5, y: Math.round(y * 1e5) / 1e5 }; };
/** Filter: mg (Meldegruppe), stand ('geprueft'|'ungeprueft'), nurUngeprueft, eigeneAus („Meine Marker aus“ zeigt den Originalplan) */
export function markerFilter(M, f = {}, geprueft = new Set()) {
  if (f.eigeneAus) return [];
  return (M || []).filter(m => {
    if (f.ebene && m.ebene !== f.ebene) return false;
    if (f.mg && (m.ebene !== 'melder' || +String(m.ref || '').split('/')[0] !== +f.mg)) return false;
    const g = m.ref && geprueft.has(m.ref);
    if ((f.nurUngeprueft || f.stand === 'ungeprueft') && (m.ebene !== 'melder' || g)) return false;
    if (f.stand === 'geprueft' && !g) return false;
    return true;
  });
}
export const markerFuerMelder = (M, key) => (M || []).find(m => m.ebene === 'melder' && m.ref === key);
// Einfache eigene Symbole (24×24), bis die BHE-Symbolliste vorliegt; austauschbar über SYMBOLE
export const SYMBOLE = {
  ORM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M7 15c2-4 4 2 5-2s3 2 5-2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  'O/T': '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M6 10c2-3 3 1 4-1" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="12" y="19" font-size="8" text-anchor="middle" fill="currentColor">T</text>',
  T: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="10" text-anchor="middle" fill="currentColor">T</text>',
  TMM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="8" text-anchor="middle" fill="currentColor">Tmax</text>',
  TDM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="8" text-anchor="middle" fill="currentColor">ΔT</text>',
  DKM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="currentColor"/>',
  FSE: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M8 12h8M12 8v8" stroke="currentColor" stroke-width="2"/>',
  RAS: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M5 12h14" stroke="currentColor" stroke-width="2" stroke-dasharray="2 2"/>',
  LRM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M5 12h14M15 8l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  FM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M12 6c3 4-2 5 0 9 3-1 3-5 0-9z" fill="currentColor"/>',
  _: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="9" text-anchor="middle" fill="currentColor">?</text>'
};
export const symbolFuer = typ => SYMBOLE[typ] || SYMBOLE._;
