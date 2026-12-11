// BMA Servicebuch – abhängige Auswahllisten (Hersteller → Typ, Akku-Hersteller → Akkutyp). Rein, ohne Imports.
const k = s => String(s ?? '').trim().toLowerCase();
/** Werte der Unterliste zum gewählten Oberwert; ohne bzw. mit unbekanntem Oberwert alle Werte (ohne Doppelte).
 *  gruppen: [[name, [werte]]] oder beliebige Form mit { name(g), werte(g) } */
export function werteNach(gruppen, wert, { name = g => g[0], werte = g => g[1] } = {}) {
  const G = Array.isArray(gruppen) ? gruppen : [], w = k(wert);
  const treffer = w ? G.filter(g => k(name(g)) === w) : [];
  return [...new Set((treffer.length ? treffer : G).flatMap(g => werte(g) || []))];
}
