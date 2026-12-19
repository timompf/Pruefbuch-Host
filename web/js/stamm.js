// BMA Servicebuch – Stammdaten (seit 1.8.0, Spec Teil A). Rein, ohne Imports.
// Kunde ↔ Objekt n:m: am Objekt je Kunde ein Feld kr_<kennung> = { kunde, rolle, protokolle } (null = gelöst), damit zwei Geräte sich nicht
// überschreiben. Die Kennung steht im Wert, der Feldname ist nur eine gültige Ableitung davon (Feldnamen: Buchstaben, Ziffern, _, ≤ 40 Zeichen).
// anlage.kunde = Vertragskunde (Wartungsvertrag), auftrag.kunde = optionaler Auftragskunde.
export const ROLLEN = ['Eigentümer', 'Betreiber', 'Hausverwaltung', 'Mieter', 'Sonstiges'];
export const PROTOKOLL_VORGABE = ['Betreiber', 'Hausverwaltung'];
const PRUEF = ['Wartung', 'Inspektion'];

const feldname = kid => 'kr_' + String(kid).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 37);
const rang = r => { const i = ROLLEN.indexOf(r); return i < 0 ? ROLLEN.length : i; };

/** Kunden eines Objekts → [{ kunde, rolle, protokolle }]; Altdaten ohne kr_-Felder: o.kunde als Betreiber */
export function kundenDesObjekts(o) {
  if (!o) return [];
  const L = Object.entries(o).filter(([k, v]) => k.startsWith('kr_') && v && typeof v === 'object' && v.kunde).map(([, v]) => ({ kunde: String(v.kunde), rolle: v.rolle || 'Sonstiges', protokolle: !!v.protokolle }));
  if (!Object.keys(o).some(k => k.startsWith('kr_')) && o.kunde) return [{ kunde: String(o.kunde), rolle: 'Betreiber', protokolle: true }];
  return L.sort((a, b) => rang(a.rolle) - rang(b.rolle) || (a.kunde < b.kunde ? -1 : a.kunde > b.kunde ? 1 : 0));
}
export const objekteDesKunden = (kid, objekte) => (objekte || []).flatMap(o => kundenDesObjekts(o).filter(v => v.kunde === kid).map(v => ({ objekt: o, rolle: v.rolle, protokolle: v.protokolle })));

/** Felder für eine Verbindung bzw. ihr Lösen */
export function verbindung(kid, { rolle, protokolle } = {}) {
  const r = String(rolle ?? '').trim().slice(0, 60) || 'Sonstiges';
  return { [feldname(kid)]: { kunde: String(kid), rolle: r, protokolle: protokolle === undefined ? PROTOKOLL_VORGABE.includes(r) : !!protokolle } };
}
export const loesen = kid => ({ [feldname(kid)]: null });
export const verbunden = (o, kid) => kundenDesObjekts(o).some(v => v.kunde === kid);

/** Anlagen eines Kunden: Vertragskunde oder über das Objekt verbunden */
export function anlagenDesKunden(kid, anlagen, objekte) {
  const ob = new Set(objekteDesKunden(kid, objekte).map(x => x.objekt.id));
  return (anlagen || []).filter(a => a.kunde === kid || ob.has(a.objekt));
}
export const vertragskunde = a => (a && a.kunde) || '';
export function auftragskunde(au, anlageVon) {
  if (!au) return '';
  if (au.kunde) return au.kunde;
  const erste = (Array.isArray(au.anlagen) && au.anlagen.length ? au.anlagen[0] : au.anlage) || '';
  return vertragskunde(erste && anlageVon(erste));
}
/** maßgeblicher Kunde für Anschrift und Empfänger: Wartung/Inspektion → Vertragskunde; Auftragskunde; Vertragskunde; erster Objektkunde */
export function kundeFuerDokument({ art, anlage, auftrag } = {}, objektVon) {
  const vk = vertragskunde(anlage);
  if (PRUEF.includes(art)) return vk || erster(anlage, objektVon);
  return (auftrag && auftrag.kunde) || vk || erster(anlage, objektVon);
}
const erster = (a, objektVon) => (a && a.objekt && kundenDesObjekts(objektVon(a.objekt))[0]?.kunde) || '';
export const protokollKunden = o => kundenDesObjekts(o).filter(v => v.protokolle).map(v => v.kunde);

// ---------- Umstellung der Daten bis 1.7.x (auch serverseitig in lib/stamm.py)
export function objektUmstellen(o) {
  if (!o || !o.kunde) return null;
  return { ...(verbunden({ ...o, kunde: undefined }, o.kunde) ? {} : verbindung(o.kunde, { rolle: 'Betreiber', protokolle: true })), kunde: null };
}
export function anlageUmstellen(a, o) {
  if (!a || a.kunde || !o || !o.kunde) return null;
  return { kunde: o.kunde };
}
export function auftragUmstellen(au) {
  const t = au && typeof au.ansprechpartner === 'string' ? au.ansprechpartner.trim() : '';
  if (!t) return null;
  return { kontakte: [{ name: t, funktion: '', daten: [], quelle: '' }, ...(Array.isArray(au.kontakte) ? au.kontakte : [])], ansprechpartner: null };
}
export const kontaktFunktion = c => (c && (c.funktion || c.position)) || '';
/** Ansprechpartner eines Auftrags als Text: „Name (Funktion), …“ (neu kontakte, alt ansprechpartner) */
export const auftragKontakteText = au => (Array.isArray(au?.kontakte) && au.kontakte.length ? au.kontakte.map(c => `${c.name}${c.funktion ? ` (${c.funktion})` : ''}`).join(', ') : au?.ansprechpartner || '');

/** Suchtext einer Anlage für die Übersicht (Befunde Teil E vom 18.12.2026, E3): außer Kunde, Objekt und Anlage auch die Anschrift des Kunden,
 *  Ansprechpartner von Objekt und Kunde (Name, Funktion, Telefon, E-Mail), alle Kunden des Objekts und die Hinweise. Telefonnummern stehen
 *  zusätzlich nur mit Ziffern drin („0511 12 34-56“ → „0511123456“). kunden: [{ name, nr }] · typ: Name des Anlagentyps */
export function suchtextAnlage({ anlage: a, objekt: o, kunde: k, kunden = [], typ = '' } = {}) {
  const T = [], dazu = (...x) => x.forEach(v => { if (v !== undefined && v !== null && v !== '') T.push(String(v)); });
  const tel = v => { dazu(v); const z = String(v ?? '').replace(/\D/g, ''); if (z.length >= 4) dazu(z); };
  const ort = x => dazu(x?.strasse, [x?.plz, x?.ort].filter(Boolean).join(' '));
  dazu(k?.name, k?.nr); ort(k); dazu(k?.notiz, k?.email); tel(k?.telefon);
  for (const c of k?.kontakte || []) { if (!c) continue; dazu(c.name, c.firma, c.funktion || c.position); for (const d of c.daten || []) if (d) (/mail/i.test(d.art || '') ? dazu : tel)(d.wert); }
  for (const x of kunden || []) dazu(x?.name, x?.nr);
  dazu(o?.name); ort(o); dazu(o?.notiz, o?.hname, o?.hmail); tel(o?.htel);
  for (const c of o?.kontakte || []) { if (!c) continue; dazu(c.name, c.funktion, c.email); tel(c.telefon); }
  dazu(a?.bez, a?.anr, a?.techniker, typ, a?.hersteller, a?.modell, a?.standort);
  return T.join(' ');
}
