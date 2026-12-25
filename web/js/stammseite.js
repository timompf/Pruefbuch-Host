// BMA Servicebuch – Seiten Kunde, Objekt und Anlage › Übersicht (Entwurf 2026-12-25-stammseiten-raster-design.md). Rein, ohne Imports.

/** Aufschlüsselung einer Kachel, z. B. „3 BMA · 1 SAA“; häufigste zuerst, höchstens max Einträge */
export function aufteilung(werte, max = 4) {
  const Z = new Map(); for (const w of werte || []) if (w) Z.set(w, (Z.get(w) || 0) + 1);
  const L = [...Z].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'de'));
  return [...L.slice(0, max).map(([w, n]) => `${n} ${w}`), ...(L.length > max ? ['…'] : [])].join(' · ');
}
/** Nummer für einen tel:-Verweis: nur Ziffern und + */
export const telNr = w => String(w ?? '').replace(/[^\d+]/g, '');

const daten = c => (Array.isArray(c.daten) && c.daten.length ? c.daten : [['Telefon', c.telefon], ['Mobil', c.mobil], ['E-Mail', c.email]].map(([art, wert]) => ({ art, wert }))).filter(d => d && d.wert);
const kontakt = (c, bei, i) => ({ name: c.name || 'ohne Namen', firma: c.firma || '', funktion: c.funktion || c.position || '', daten: daten(c), notiz: c.notiz || '', haupt: !!c.haupt, bei, i });
/** Ansprechpartner eines Kunden, einheitlich; i = Stelle in kunde.kontakte, bei = Kennung des Kunden */
export const kundeKontakte = k => (k?.kontakte || []).map((c, i) => ({ c, i })).filter(({ c }) => c && (c.name || daten(c).length)).map(({ c, i }) => kontakt(c, k.id, i));
/** Ansprechpartner eines Objekts, Hauptansprechpartner zuerst; i = Stelle in objekt.kontakte (-1: Angaben aus älteren Ständen, nicht einzeln bearbeitbar) */
export function objektKontakte(o) {
  const L = kundeKontakte(o);
  if (L.length) return [...L.filter(c => c.haupt), ...L.filter(c => !c.haupt)];
  const alt = String(o?.hname || '').trim();
  return alt && alt.toLowerCase() !== 'keine' ? [kontakt({ name: alt, telefon: o.htel, email: o.hmail }, o.id, -1)] : [];
}
/** Beteiligte einer Anlage: Objekt, Vertragskunde, weitere Kunden des Objekts. Jeder Kunde steht einmal, mit allen Rollen. */
export function beteiligte({ objekt = '', vertragskunde = '', kunden = [] } = {}) {
  const L = objekt ? [{ art: 'objekt', id: objekt, rollen: ['Objekt'], protokolle: false }] : [];
  const dazu = (id, rolle, protokolle) => { const x = L.find(e => e.art === 'kunde' && e.id === id); if (!x) L.push({ art: 'kunde', id, rollen: [rolle], protokolle }); else { if (!x.rollen.includes(rolle)) x.rollen.push(rolle); x.protokolle ||= protokolle; } };
  if (vertragskunde) dazu(vertragskunde, 'Vertragskunde', false);
  for (const v of kunden) dazu(v.kunde, v.rolle, !!v.protokolle);
  return L;
}
/** Zu lang für den Block im Kopf? Dann steht der Hinweis in voller Breite darunter und die Kacheln wachsen nicht mit. */
export const langerHinweis = t => String(t || '').length > 140 || String(t || '').split('\n').length > 3;
/** Gewählter Eintrag: der gemerkte, solange es ihn gibt, sonst der erste */
export const auswahl = (kennungen, gemerkt) => kennungen.includes(gemerkt) ? gemerkt : kennungen[0] || '';
