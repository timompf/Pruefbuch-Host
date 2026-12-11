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
const plzVon = x => { const m = /^\s*(\d{5})\s*$/.exec(String(x ?? '')); return m ? m[1] : ''; };
/** Feldname der eigenen Zuordnung: PLZ → p_<plz>, sonst Ort → o_<schlüssel> (passt zu FELD_OK) */
export const ortFeld = ort => plzVon(ort) ? 'p_' + plzVon(ort) : ('o_' + ortSchluessel(ort).replace(/ /g, '_')).slice(0, 40);
/** Unklare PLZ (mehrere TAB-Gebiete): Hinweistext, sonst '' */
export const plzPruefen = (plz, P) => (P?.plzPruefen || {})[plzVon(plz)] || '';
/** Profil aus der Postleitzahl: { id, hinweis? } oder null (unbekannt oder unklar – dann entscheidet der Ort); eigene Zuordnung geht vor */
export function profilAusPlz(plz, P, eigene) {
  const z = plzVon(plz); if (!z) return null;
  const e = (eigene || {})['p_' + z];
  if (e && typeof e === 'object' && profilVon(P, e.tab)) return { id: e.tab };
  if (plzPruefen(z, P)) return null;
  const p = (P?.profile || []).find(x => (x.plz || []).includes(z));
  return p ? { id: p.id, ...((P.plzHinweis || {})[z] ? { hinweis: P.plzHinweis[z] } : {}) } : null;
}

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
/** Geltende TAB: Vorgang → Objekt → PLZ des Objekts → Ort des Objekts → (Objekt ohne Adresse) PLZ/Ort des Kunden → keine.
 *  ersatz = { plz, ort } (z. B. Vertragskunde); Rückgabe { profil, quelle: 'vorgang'|'objekt'|'plz'|'ort'|'keine', hinweis? } */
export function geltendeTab(vorgang, objekt, P, ersatz = null, eigene = null) {
  const keine = profilVon(P, 'keine') || { id: 'keine', name: 'Keine TAB / allgemein', punkte: {} };
  const v = profilVon(P, vorgang?.tab); if (v) return { profil: v, quelle: 'vorgang' };
  const o = profilVon(P, objekt?.tab); if (o) return { profil: o, quelle: 'objekt' };
  const hatAdresse = !!(plzVon(objekt?.plz) || String(objekt?.ort || '').trim());
  const Q = hatAdresse ? objekt : (typeof ersatz === 'string' ? { ort: ersatz } : ersatz || {});   // Kundenadresse nur, wenn das Objekt keine hat
  const nurEigene = { profile: (P?.profile || []).map(p => ({ id: p.id })) };
  const eigenPlz = profilAusPlz(Q?.plz, nurEigene, eigene), eigenOrt = profilAusOrt(Q?.ort, nurEigene, eigene);
  if (!eigenPlz && eigenOrt) return { profil: profilVon(P, eigenOrt), quelle: 'ort' };   // eigene Zuordnungen gehen den mitgelieferten vor
  const z = profilAusPlz(Q?.plz, P, eigene);
  if (z) return { profil: profilVon(P, z.id), quelle: 'plz', ...(z.hinweis ? { hinweis: z.hinweis } : {}) };
  const id = profilAusOrt(Q?.ort, P, eigene);
  if (id) return { profil: profilVon(P, id), quelle: 'ort', ...(plzPruefen(Q?.plz, P) ? { hinweis: plzPruefen(Q.plz, P) } : {}) };
  return { profil: keine, quelle: 'keine', ...(plzPruefen(Q?.plz, P) ? { hinweis: plzPruefen(Q.plz, P) } : {}) };
}
/** Auswahlliste: [{ id, name }] – „keine“ zuerst, sonst Reihenfolge der Datei */
export const profilListe = P => { const L = (P?.profile || []).map(p => ({ id: p.id, name: p.name + (p.stand ? ` (${p.stand})` : '') })); return [...L.filter(x => x.id === 'keine'), ...L.filter(x => x.id !== 'keine')]; };
