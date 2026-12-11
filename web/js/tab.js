// BMA Servicebuch – geltende TAB (Technische Anschlussbedingungen der Feuerwehr) je Objekt/Vorgang. Rein, ohne Imports.
// Profile kommen aus web/tab.json; eigene Zuordnung der Orte aus der Einstellung „tabzuordnung“ (Felder o_<Ortschlüssel> = { ort, tab }).

/** Vergleichsschlüssel eines Orts: klein, ohne Umlaute, ohne Klammern, „OT …“, PLZ und Präfix „Stadt“ */
export function ortSchluessel(ort) {
  let s = String(ort || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  s = s.replace(/\([^)]*\)/g, ' ').replace(/\bot\b.*$/, ' ').replace(/\b\d{4,5}\b/g, ' ');
  s = s.replace(/[^a-z0-9/\- ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^stadt /, '');
  return s.replace(/[-/]/g, ' ').replace(/\s+/g, ' ').trim();
}
/** Schlüssel des Teils vor dem ersten „-“ oder „/“ (Hannover-Linden → hannover) */
const kopf = ort => { const s = String(ort || '').replace(/\([^)]*\)/g, ' '); const i = s.search(/[-/]/); return i > 0 ? ortSchluessel(s.slice(0, i)) : ''; };
/** Feldname der eigenen Zuordnung eines Orts (passt zu FELD_OK) */
export const ortFeld = ort => ('o_' + ortSchluessel(ort).replace(/ /g, '_')).slice(0, 40);

const profilVon = (P, id) => (P?.profile || []).find(p => p.id === id) || null;
const tabelle = new WeakMap();
function ortTabelle(P) {
  if (P && tabelle.has(P)) return tabelle.get(P);
  const m = new Map(); for (const p of P?.profile || []) for (const o of p.orte || []) m.set(ortSchluessel(o), p.id);
  if (P) tabelle.set(P, m); return m;
}
/** Profil-ID aus dem Ort; eigene Zuordnung geht vor; null = nicht erkannt */
export function profilAusOrt(ort, P, eigene) {
  const k = ortSchluessel(ort); if (!k) return null;
  const E = new Map();
  for (const [f, v] of Object.entries(eigene || {})) if (f.startsWith('o_') && v && typeof v === 'object' && profilVon(P, v.tab)) E.set(ortSchluessel(v.ort), v.tab);
  const T = ortTabelle(P), kk = kopf(ort);
  return E.get(k) || (kk && E.get(kk)) || T.get(k) || (kk && T.get(kk)) || null;
}
/** Geltende TAB: Vorgang → Objekt → Ort des Objekts (ohne Ort: Ersatzort, z. B. des Kunden) → keine */
export function geltendeTab(vorgang, objekt, P, ortErsatz = '', eigene = null) {
  const keine = profilVon(P, 'keine') || { id: 'keine', name: 'Keine TAB / allgemein', punkte: {} };
  const v = profilVon(P, vorgang?.tab); if (v) return { profil: v, quelle: 'vorgang' };
  const o = profilVon(P, objekt?.tab); if (o) return { profil: o, quelle: 'objekt' };
  const id = String(objekt?.ort || '').trim() ? profilAusOrt(objekt.ort, P, eigene) : profilAusOrt(ortErsatz, P, eigene);   // Kundenort nur, wenn das Objekt keinen Ort hat
  if (id) return { profil: profilVon(P, id), quelle: 'ort' };
  return { profil: keine, quelle: 'keine' };
}
/** Auswahlliste: [{ id, name }] – „keine“ zuerst, sonst Reihenfolge der Datei */
export const profilListe = P => { const L = (P?.profile || []).map(p => ({ id: p.id, name: p.name + (p.stand ? ` (${p.stand})` : '') })); return [...L.filter(x => x.id === 'keine'), ...L.filter(x => x.id !== 'keine')]; };
