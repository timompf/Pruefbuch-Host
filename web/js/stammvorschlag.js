// BMA Servicebuch – Änderungsvorschläge zu Kunden-, Objekt- und Anlagendaten (21.12.2026), ohne Imports.
// Wer die Stammdaten einer Art nicht ändern darf, aber „vorschlagen“, legt statt der Änderung einen Datensatz „stammvorschlag“ an:
// { ziel_art, ziel, titel, felder: {Feld: neuer Wert}, alt: {Feld: bisheriger Wert}, kommentar, von, datum, status, antwort, durch, erledigt }.
// Wer das Recht für die Art hat, übernimmt ihn (eigene Änderung am Ziel) oder lehnt ihn ab. Prüfung am Server: stammvorschlag_pruefen in server.py.

export const STATUS = { offen: 'offen', angenommen: 'übernommen', abgelehnt: 'abgelehnt', zurueckgezogen: 'zurückgezogen' };
export const ZIEL = { kunde: 'Kunde', objekt: 'Objekt', anlage: 'Anlage' };
const leer = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
const gleich = (a, b) => (leer(a) && leer(b)) || JSON.stringify(a) === JSON.stringify(b);

/** Geänderte Felder: {felder, alt} – nur was sich gegenüber dem Stand wirklich ändert (leer = leer) */
export function aenderungen(stand, neu) {
  const felder = {}, alt = {};
  for (const [k, v] of Object.entries(neu || {})) if (!gleich(stand?.[k], v)) { felder[k] = v; alt[k] = stand?.[k] ?? null; }
  return { felder, alt };
}

/** Neuer Vorschlag (Felder des Datensatzes) oder null, wenn sich nichts ändert */
export function vorschlag(art, id, stand, neu, { von, datum, titel = '', kommentar = '' } = {}) {
  const { felder, alt } = aenderungen(stand, neu);
  if (!Object.keys(felder).length) return null;
  return { ziel_art: art, ziel: id, titel, felder, alt, kommentar, von, datum, status: 'offen' };
}

/** Beim Übernehmen: welche Felder seit dem Vorschlag am Ziel schon anders geändert wurden (dort gilt der Vorschlag nicht unbesehen) */
export function ueberholt(v, stand) {
  return Object.keys(v?.felder || {}).filter(k => !gleich(stand?.[k], v.alt?.[k]) && !gleich(stand?.[k], v.felder[k]));
}

/** Felder, die beim Übernehmen geschrieben werden (ohne die ausgelassenen) */
export const uebernahme = (v, auslassen = []) => Object.fromEntries(Object.entries(v?.felder || {}).filter(([k]) => !auslassen.includes(k)));

/** Wert für die Anzeige: Listen (z. B. Ansprechpartner) und Objekte kurz, Wahrheitswerte als ja/nein */
export function wertText(v) {
  if (leer(v)) return '–';
  if (v === true) return 'ja';
  if (v === false) return 'nein';
  if (Array.isArray(v)) return v.map(x => (x && typeof x === 'object') ? (x.name || [x.vorname, x.nachname].filter(Boolean).join(' ') || '…') : String(x)).join(', ');
  if (typeof v === 'object') return v.name || Object.values(v).filter(x => typeof x === 'string').join(' ') || '…';
  return String(v);
}

/** offene Vorschläge zu einem Ziel bzw. alle offenen */
export const offen = (L, ziel = null) => (L || []).filter(v => v.status === 'offen' && (!ziel || v.ziel === ziel));
