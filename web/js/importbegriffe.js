// BMA Servicebuch – Import-Begriffe (20.12.2026): Begriffe und ihre Bedeutung in getrennten Feldern, mitgelieferte Begriffe geordnet.
// Reines Modul ohne Imports (Test: tests/importbegriffe_test.mjs). Gespeichert wird wie bisher einstellung/importvorlagen:
// { kopf: {feld: [begriffe]}, typen: {typ: [begriffe]}, vertraege: {wert: [begriffe]}, melder: {meldertyp: [begriffe]} }.

/** Spalten der Kundenliste in Gruppen (Schlüssel wie KOPF in kundenplan.js) */
export const KOPF_GRUPPEN = [
  { name: 'Kunde', felder: ['nr', 'kz', 'name', 'str', 'ortplz', 'plz', 'ort'] },
  { name: 'Objekt und Anlage', felder: ['bez', 'sstr', 'sort', 'splz', 'aart', 'anr', 'her', 'typ'] },
  { name: 'Wartung und Vertrag', felder: ['wtyp', 'wint', 'wpj', 'wzj', 'wz', 'fz', 'tech'] },
  { name: 'Ansprechpartner', felder: ['ap', 'aptel', 'apmail'] },
];

/** Mitgelieferte Begriffe der Anlagentypen, lesbar (Regeln: TYPREGELN in kundenplan.js – bei Änderungen dort hier nachtragen) */
export const TYP_MITGELIEFERT = {
  BMA: ['Brandmeldeanlage', 'BMA', 'BMZ'],
  EMA: ['Einbruchmeldeanlage', 'Überfallmeldeanlage', 'EMA', 'ÜMA', 'UMA'],
  RWA: ['Rauch- und Wärmeabzug', 'Rauchabzug', 'RWA', 'NRA'],
  SAA: ['Sprachalarmanlage', 'Elektroakustik', 'Beschallung', 'SAA', 'ELA', 'ENS'],
  FSA: ['Feststellanlage', 'FSA'],
  SIBE: ['Sicherheitsbeleuchtung', 'Notbeleuchtung', 'Notlicht', 'Fluchtwegbeleuchtung', 'SiBe', 'SIB'],
};

/** Mitgelieferte Begriffe der Meldertypen, lesbar (Regeln: BEGRIFFE und TYPMAP in importe.js – bei Änderungen dort hier nachtragen) */
export const MELDER_MITGELIEFERT = {
  ORM: ['Rauchmelder', 'optisch', 'OPT', 'O', 'RM', 'O/SO'],
  'O/T': ['Mehrkriterienmelder', 'Multi', 'O2T', 'OT', 'O/T'],
  T: ['Wärmemelder', 'Thermo', 'WM', 'T'],
  TDM: ['Differenzial', 'TDIFF', 'TD'],
  TMM: ['Maximal', 'TMAX'],
  CO: ['CO-Melder', 'CO'],
  RAS: ['Ansaugrauchmelder', 'RAS'],
  LRM: ['linienförmiger Rauchmelder', 'linear'],
  LWM: ['linienförmiger Wärmemelder', 'linearer Wärmemelder'],
  FM: ['Flammenmelder'],
  DKM: ['Handfeuermelder', 'Druckknopfmelder', 'nicht automatisch', 'DKM', 'HFM', 'NAM', 'HAND'],
  FSE: ['Freischaltelement', 'FSE'],
  TM: ['Sprinkler', 'Strömung', 'Druck', 'technisch'],
};
/** Zeilen mit diesen Begriffen sind keine Melder und werden beim Melderimport übersprungen */
export const MELDER_UEBERSPRUNGEN = ['Signalgeber', 'Koppler', 'Sirene', 'Blitz', 'Reserve', 'Modul', 'Ein-/Ausgang'];

/** Text eines Feldes → Liste: Komma, Semikolon oder Zeilenumbruch trennen; Leeres und Doppeltes (ohne Groß-/Kleinschreibung) fällt weg */
export function begriffeLesen(text) {
  const aus = [], gesehen = new Set();
  for (const b of String(text ?? '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean)) {
    const k = b.toLowerCase(); if (!gesehen.has(k)) { gesehen.add(k); aus.push(b); }
  }
  return aus;
}
export const begriffeText = l => (Array.isArray(l) ? l : []).join(', ');

/** Felder eines Bereichs → gespeicherte Form. felder: {schlüssel: text}; alt: bisher gespeichert; sichtbar: Schlüssel mit Feld auf der Seite.
 *  Ein geleertes Feld löscht den Eintrag; Schlüssel ohne Feld (z. B. ein inzwischen entfernter Wert einer Auswahlliste) bleiben erhalten. */
export function bereichAusFeldern(felder, alt, sichtbar) {
  const aus = {};
  for (const k of sichtbar) { const l = begriffeLesen(felder?.[k]); if (l.length) aus[k] = l; }
  for (const [k, l] of Object.entries(alt || {})) if (!sichtbar.includes(k) && Array.isArray(l) && l.length) aus[k] = l;
  return aus;
}

/** Suchfilter der Seite: passt der Suchtext auf einen mitgelieferten oder eigenen Begriff bzw. die Bedeutung? Leerer Suchtext passt immer. */
export function passt(such, mitgeliefert, eigene, bedeutung = '') {
  const s = String(such ?? '').trim().toLowerCase(); if (!s) return true;
  return [...(mitgeliefert || []), ...(eigene || []), bedeutung].some(x => String(x).toLowerCase().includes(s));
}
