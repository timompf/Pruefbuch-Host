// BMA Servicebuch – Netzteil einer Zentrale (Vorgabe 29.12.2026): Ein Netzteil lässt sich mit einer Zentrale der Geräteliste verknüpfen (Feld zentrale = Id der Zentrale).
// Es ist dann das interne Netzteil dieser Zentrale und braucht weder Hersteller noch Typ. Zu jeder Zentrale gehört höchstens ein Netzteil. Rein, ohne Oberfläche.
import { istZentrale, znrVon } from './geraete.js';

const s = v => String(v ?? '').trim();
const objekte = L => (Array.isArray(L) ? L : []).filter(x => x && typeof x === 'object');
/** Zentralen der Geräteliste (ohne Baugruppen, ohne zum Entfernen vorgemerkte) */
export const zentralen = geraete => objekte(geraete).filter(g => istZentrale(g) && s(g.id) && !g.entfernen && !g.weg);
/** Name in Auswahl und Übersicht: Bezeichnung bzw. Typ, bei mehreren Zentralen mit Nummer */
export function zentraleName(g, geraete) {
  const n = s(g?.bez) || s(g?.typ) || 'Zentrale';
  return zentralen(geraete).length > 1 ? `${n} (Zentrale ${znrVon(g)})` : n;
}
/** Netzteil, das die Zentrale id belegt (das erste der Liste), ohne den Eintrag ohneId → Netzteil | null */
export const belegtVon = (id, netz, ohneId = '') => objekte(netz).find(n => !n.entfernen && !n.weg && s(n.zentrale) && s(n.zentrale) === s(id) && (!s(ohneId) || s(n.id) !== s(ohneId))) || null;
/** Zentrale eines Netzteils; null ohne Verknüpfung oder wenn es die Zentrale nicht mehr gibt */
export const zentraleVon = (n, geraete) => (s(n?.zentrale) && zentralen(geraete).find(g => s(g.id) === s(n.zentrale))) || null;
/** Auswahl im Dialog: [{ id, name, belegt }] – belegt: Name des Netzteils, das schon zu dieser Zentrale gehört */
export const auswahl = (n, geraete, netz) => zentralen(geraete).map(g => { const b = belegtVon(g.id, netz, n?.id); return { id: s(g.id), name: zentraleName(g, geraete), belegt: b ? s(b.ort) || 'einem anderen Netzteil' : '' }; });
/** Prüfung beim Speichern: wirft, wenn die Zentrale schon ein Netzteil hat */
export function pruefen(n, geraete, netz) {
  const g = zentraleVon(n, geraete), b = g && belegtVon(g.id, netz, n.id);
  if (b) throw new Error(`„${zentraleName(g, geraete)}“ ist schon mit dem Netzteil „${s(b.ort) || 'ohne Standort'}“ verknüpft. Zu jeder Zentrale gehört nur ein Netzteil.`);
}
/** Höchstens ein Netzteil je Zentrale (nach dem Abgleich zweier Geräte): das erste behält die Verknüpfung, Verweise auf gelöschte Zentralen entfallen. Unverändert → dieselbe Liste */
export function bereinigen(netz, geraete) {
  const Z = new Set(zentralen(geraete).map(g => s(g.id))), da = new Set(); let neu = false;
  const L = (Array.isArray(netz) ? netz : []).map(n => { const z = s(n?.zentrale); if (!z) return n; if (Z.has(z) && !da.has(z)) { da.add(z); return n; } neu = true; const { zentrale, ...r } = n; return r; });
  return neu ? L : netz;
}
/** Netzgeräte aus dem Import (bg, znr) mit der Zentrale ihrer Nummer verknüpfen, solange diese noch kein Netzteil hat. Unverändert → dieselbe Liste */
export function ausImport(netz, geraete) {
  const L = [...(Array.isArray(netz) ? netz : [])]; let neu = false;
  L.forEach((n, i) => { if (!n || !s(n.bg) || s(n.zentrale)) return; const g = zentralen(geraete).find(x => znrVon(x) === (s(n.znr) || '1')); if (g && !belegtVon(g.id, L)) { L[i] = { ...n, zentrale: s(g.id) }; neu = true; } });
  return neu ? L : netz;
}
