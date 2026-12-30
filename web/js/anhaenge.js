// BMA Servicebuch – Anhänge im Auftrag (30.12.2026): Arten, Vorschlag der Art, was sich auswerten lässt, Gruppen der Liste. Reine Logik ohne Imports.
// Entwurf: docs/superpowers/specs/2026-12-30-anhaenge-auftrag-design.md. Oberfläche: anhaengeui.js, Auswerten: anhangauswertung.js.

/** Dateitypen, die der Server annimmt (server.py › ENDUNGEN; der Test vergleicht beide) */
export const ENDUNGEN = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'dwg', 'dxf', 'zip', 'msg', 'eml', 'odt', 'ods', 'rtf', 'xml', 'log', 'mdb', 'svg', 'json'];
export const endung = name => (/\.([^.]+)$/.exec(String(name || '')) || [])[1]?.toLowerCase() || '';
export const annehmbar = name => ENDUNGEN.includes(endung(name));

const LISTEN = ['csv', 'txt', 'xlsx', 'docx'], ZENTRALE = ['csv', 'txt', 'xlsx', 'xml', 'docx', 'pdf', 'mdb', 'zip'];
/** Arten in der Reihenfolge der Auswahl. k = Kategorie am Server, n = Name in der Oberfläche, g = Gruppe der Liste,
 *  ausw = { endungen, text (was beim Auswerten geschieht), grund (warum diese Datei nicht geht), braucht: 'melder' | 'linien' | 'anlage' } */
export const ARTEN = [
  { k: 'Foto', n: 'Foto', g: 'fotos' },
  { k: 'Plan', n: 'Plan / Grundriss', g: 'plaene', ausw: { endungen: ['pdf', 'jpg', 'jpeg', 'png'], text: 'Erscheint unter „Pläne“, die Nummern im Plan werden gelesen.', grund: 'Auswerten geht mit PDF, JPG oder PNG.' } },
  { k: 'Blockschaltbild', n: 'Blockschaltbild', g: 'plaene', ausw: { endungen: ['json'], text: 'Wird als änderbares Blockschaltbild angelegt.', grund: 'Auswerten geht mit der Datei aus BuildWatch (.json).' } },
  { k: 'Meldegruppenverzeichnis', n: 'Meldegruppenverzeichnis', g: 'verzeichnisse', ausw: { endungen: LISTEN, text: 'Zeigt danach die Meldegruppen zum Übernehmen.', grund: 'Auswerten geht mit Excel (.xlsx), Word (.docx) oder CSV.', braucht: 'melder' } },
  { k: 'Lautsprecherverzeichnis', n: 'Lautsprecherverzeichnis', g: 'verzeichnisse', ausw: { endungen: LISTEN, text: 'Zeigt danach die Lautsprecherlinien zum Übernehmen.', grund: 'Auswerten geht mit Excel (.xlsx), Word (.docx) oder CSV.', braucht: 'linien' } },
  { k: 'Zentralendatei', n: 'Datei der Zentrale', g: 'verzeichnisse', ausw: { endungen: ZENTRALE, text: 'Wird unter „Import & Zentrale“ mit dem Bestand verglichen.', grund: 'Dieser Dateityp lässt sich nicht einlesen.', braucht: 'anlage' } },
  { k: 'Feuerwehrlaufkarten', n: 'Feuerwehrlaufkarten', g: 'plaene' },
  { k: 'Steuermatrix', n: 'Steuermatrix', g: 'dokumente' },
  { k: 'Prüfbericht', n: 'Prüfbericht', g: 'dokumente' },
  { k: 'Protokoll', n: 'Protokoll', g: 'dokumente' },
  { k: 'Lieferschein', n: 'Lieferschein', g: 'dokumente' },
  { k: 'Datenblatt', n: 'Datenblatt', g: 'dokumente' },
  { k: 'Brandschutzkonzept', n: 'Brandschutzkonzept', g: 'dokumente' },
  { k: 'TAB', n: 'TAB', g: 'dokumente' },
  { k: 'Programmierung', n: 'Programmierung', g: 'dokumente' },
  { k: 'Angebot', n: 'Angebot', g: 'dokumente' },
  { k: 'Vertrag', n: 'Vertrag', g: 'dokumente' },
  { k: 'Dokumentation', n: 'Dokumentation', g: 'dokumente' },
  { k: 'Sonstiges', n: 'Sonstiges', g: 'dokumente' },
];
const ART = new Map(ARTEN.map(a => [a.k, a]));
export const artName = k => ART.get(k)?.n || String(k || 'Sonstiges');

const REGELN = [[/laufkart/, 'Feuerwehrlaufkarten'], [/lieferschein/, 'Lieferschein'], [/pr(ü|ue)fbericht|gutachten/, 'Prüfbericht'], [/protokoll/, 'Protokoll'], [/datenbl(a|ä|ae)tt/, 'Datenblatt'], [/angebot/, 'Angebot'], [/vertrag/, 'Vertrag'],
  [/brandschutzkonzept/, 'Brandschutzkonzept'], [/steuermatrix|brandfallmatrix/, 'Steuermatrix'], [/blockschaltbild|strangschema/, 'Blockschaltbild'], [/lautsprecher/, 'Lautsprecherverzeichnis'],
  [/meldegruppe|gruppenverzeichnis|(^|[^a-z])mgv([^a-z]|$)/, 'Meldegruppenverzeichnis'], [/grundriss|geschoss|lageplan|(^|[^a-zäöü])pl(a|ä|ae)n(e|[^a-zäöü]|$)/, 'Plan']];
/** Vorschlag der Art aus Name und Dateityp; '' = unklar, der Benutzer wählt */
export function artVorschlag(name, mime = '') {
  const n = String(name || '').normalize('NFC').toLowerCase().replace(/\.[^.]+$/, ''), e = endung(name);
  for (const [r, k] of REGELN) if (r.test(n)) return k;
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(e) || String(mime).startsWith('image/')) return 'Foto';
  return { json: 'Blockschaltbild', mdb: 'Zentralendatei', dwg: 'Plan', dxf: 'Plan' }[e] || '';
}
/** Lässt sich die Datei auswerten? null = zu dieser Art gibt es nichts auszuwerten, sonst { ja, text, grund }.
 *  o: melder / linien = die gewählte Anlage hat Meldegruppen / Lautsprecherlinien; ganzerAuftrag = keine einzelne Anlage gewählt */
export function auswertbar(kat, name, { melder = false, linien = false, ganzerAuftrag = false } = {}) {
  const a = ART.get(kat)?.ausw; if (!a) return null;
  const nein = grund => ({ ja: false, text: a.text, grund });
  if (!a.endungen.includes(endung(name))) return nein(a.grund);
  if (a.braucht && ganzerAuftrag) return nein('Zum Auswerten bitte eine Anlage wählen.');
  if (a.braucht === 'melder' && !melder) return nein('Die gewählte Anlage hat keine Meldegruppen.');
  if (a.braucht === 'linien' && !linien) return nein('Die gewählte Anlage hat keine Lautsprecherlinien.');
  return { ja: true, text: a.text, grund: '' };
}
/** 'fertig' = ausgewertet, 'offen' = ließe sich auswerten, '' = nichts auszuwerten */
export const stand = (f, o = {}) => f?.meta?.ausgewertet ? 'fertig' : auswertbar(f?.kat, f?.name, o)?.ja ? 'offen' : '';

export const bezugVon = (auftrag, schritt) => schritt ? 'vorgang:' + schritt : 'auftrag:' + auftrag;
export const schrittVon = bezug => /^vorgang:(.+)$/.exec(String(bezug || ''))?.[1] || '';
/** Fotos an einem Mangel und Seiten eines Plans gehören fest dorthin; frei zuordnen lassen sich Dateien an Auftrag und Schritt */
export const umhaengbar = bezug => /^(auftrag|vorgang):/.test(String(bezug || ''));

export const GRUPPEN = [['fotos', 'Fotos'], ['plaene', 'Pläne'], ['verzeichnisse', 'Verzeichnisse'], ['dokumente', 'Dokumente']];
/** Dateien nach Gruppen der Liste, nur Gruppen, die vorkommen → [{ k, name, L }] */
export const gruppen = L => GRUPPEN.map(([k, name]) => ({ k, name, L: (L || []).filter(f => (ART.get(f.kat)?.g || 'dokumente') === k) })).filter(g => g.L.length);

const MIT_ENTWURF = ['ibn', 'aenderung', 'meldertausch'];
/** Vorgang, in dessen Entwurf übernommen wird: der gewählte Schritt, sonst die erste laufende Inbetriebnahme oder Änderung dieser Anlage im Auftrag; '' = keiner */
export function entwurfVorgang(phasen, anlage, schritt = '') {
  const L = (phasen || []).filter(p => p.quelle === 'pruefung' && MIT_ENTWURF.includes(p.art) && p.anlage === anlage && !['abgeschlossen', 'abgebrochen'].includes(p.status));
  return (L.find(p => p.id === schritt) || L[0])?.id || '';
}
/** Wohin das Auswerten führte (meta.ziel) → { hash, reiter, text } für den Knopf in der Liste */
export function ziel(z, auftrag) {
  const m = /^(plan|dokument|mg|import|linien)(?::(anlage|pruefung))?:([A-Za-z0-9_-]{1,64})$/.exec(String(z || '')); if (!m) return null;
  const [, art, wo, id] = m, zurueck = '?zurueck=' + encodeURIComponent(`#/auftrag/${auftrag}/anhaenge`);
  if (art === 'plan') return { id, hash: `#/plan/${id}${zurueck}`, reiter: '', text: 'Zum Plan' };
  if (art === 'dokument') return { id, hash: `#/dokument/${id}${zurueck}`, reiter: '', text: 'Zum Schaltbild' };
  const [an, vo] = { mg: ['gruppen', 'mg'], import: ['import', 'import'], linien: ['s:ssaalinien', 'sssaalinien'] }[art], text = art === 'import' ? 'Zum Import' : 'Zur Liste';
  return wo === 'pruefung' ? { id, hash: `#/auftrag/${auftrag}/phase-${id}/anlage`, reiter: vo, text } : { id, hash: `#/anlage/${id}/technik/${encodeURIComponent(an)}`, reiter: '', text };
}
/** Reihenfolge beim Auswerten: eine Datei nach der anderen, Dateien der Zentrale derselben Anlage zusammen und zuletzt (sie öffnen eine andere Seite) → [[Datei, …], …] */
export function laufPlan(L) {
  const Z = new Map(), R = [];
  for (const f of L || []) if (f.kat === 'Zentralendatei') { const k = f.anlage + '|' + (f.bezug || ''); Z.has(k) ? Z.get(k).push(f) : Z.set(k, [f]); } else R.push([f]);
  return [...R, ...Z.values()];
}
