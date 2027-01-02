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
  { k: 'Übersichtsplan', n: 'Übersichtsplan', g: 'uebersicht', ausw: { endungen: ['pdf', 'jpg', 'jpeg', 'png'], text: 'Erscheint unter „Pläne“, die Nummern im Plan werden gelesen.', grund: 'Auswerten geht mit PDF, JPG oder PNG.' } },
  { k: 'Blockschaltbild', n: 'Blockschaltbild', g: 'schaltbilder', ausw: { endungen: ['json'], text: 'Wird als änderbares Blockschaltbild angelegt.', grund: 'Auswerten geht mit der Datei aus BuildWatch (.json).' } },
  { k: 'Meldegruppenverzeichnis', n: 'Meldegruppenverzeichnis', g: 'verzeichnisse', ausw: { endungen: LISTEN, text: 'Zeigt danach die Meldegruppen zum Übernehmen.', grund: 'Auswerten geht mit Excel (.xlsx), Word (.docx) oder CSV.', braucht: 'melder' } },
  { k: 'Lautsprecherverzeichnis', n: 'Lautsprecherverzeichnis', g: 'verzeichnisse', ausw: { endungen: LISTEN, text: 'Zeigt danach die Lautsprecherlinien zum Übernehmen.', grund: 'Auswerten geht mit Excel (.xlsx), Word (.docx) oder CSV.', braucht: 'linien' } },
  { k: 'Zentralendatei', n: 'Datei der Zentrale', g: 'verzeichnisse', ausw: { endungen: ZENTRALE, text: 'Wird unter „Import & Zentrale“ mit dem Bestand verglichen.', grund: 'Dieser Dateityp lässt sich nicht einlesen.', braucht: 'anlage' } },
  { k: 'Feuerwehrlaufkarten', n: 'Feuerwehrlaufkarten', g: 'plaene' },
  { k: 'Steuermatrix', n: 'Steuermatrix', g: 'verzeichnisse' },
  { k: 'Prüfbericht', n: 'Prüfbericht', g: 'protokolle' },
  { k: 'Protokoll', n: 'Protokoll', g: 'protokolle' },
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
/** Arten, die beim Auswerten ein Plan im Plan-Editor werden */
export const istPlan = k => k === 'Plan' || k === 'Übersichtsplan';

const REGELN = [[/laufkart/, 'Feuerwehrlaufkarten'], [/lieferschein/, 'Lieferschein'], [/pr(ü|ue)fbericht|gutachten/, 'Prüfbericht'], [/protokoll/, 'Protokoll'], [/datenbl(a|ä|ae)tt/, 'Datenblatt'], [/angebot/, 'Angebot'], [/vertrag/, 'Vertrag'],
  [/brandschutzkonzept/, 'Brandschutzkonzept'], [/steuermatrix|brandfallmatrix/, 'Steuermatrix'], [/blockschaltbild|strangschema/, 'Blockschaltbild'], [/(ü|ue)bersichtspl|(ü|ue)bersichtszeichnung|anlagen(ü|ue)bersicht/, 'Übersichtsplan'], [/lautsprecher/, 'Lautsprecherverzeichnis'],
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

/** Gruppen der Liste; Übersichtspläne und Blockschaltbilder getrennt (Vorgabe 31.12.2026) */
export const GRUPPEN = [['plaene', 'Pläne'], ['uebersicht', 'Übersichtspläne'], ['schaltbilder', 'Blockschaltbilder'], ['verzeichnisse', 'Verzeichnisse'], ['protokolle', 'Protokolle und Berichte'], ['dokumente', 'Unterlagen'], ['fotos', 'Fotos']];
export const gruppeVon = f => f.g || ART.get(f.kat)?.g || 'dokumente';
/** Gruppe eines im Programm erstellten Dokuments (dokument.js › ARTEN) */
export const dokGruppe = art => ({ blockschaltbild: 'schaltbilder', mgverz: 'verzeichnisse', geraete: 'verzeichnisse', steuermatrix: 'verzeichnisse', frei: 'dokumente' }[art] || 'protokolle');
/** Dateien nach Gruppen der Liste, nur Gruppen, die vorkommen → [{ k, name, L }] */
export const gruppen = L => GRUPPEN.map(([k, name]) => ({ k, name, L: (L || []).filter(f => gruppeVon(f) === k) })).filter(g => g.L.length);

// ---------- Liste (31.12.2026): Dateien, Pläne und erstellte Dokumente als gleiche Zeilen (gebaut in anhangdaten.js)
// Zeile: { id, quelle: 'datei' | 'plan' | 'dokument', kat, g, name, art, wo (Schritt bzw. Herkunft), ort (Anlage), nummer, notiz, datei, von, zeit, alt (ersetzt), offen (nicht ausgewertet), warte }
/** Kurzes Zeichen für den Dateityp */
export const kachelText = z => z.quelle === 'plan' ? 'PLAN' : z.quelle === 'dokument' ? (z.g === 'schaltbilder' ? 'BSB' : 'DOK') : endung(z.name).toUpperCase().slice(0, 4) || endung(z.datei).toUpperCase().slice(0, 4) || '–';
const glatt = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
/** Suchwörter; unter 2 Zeichen wird nicht gesucht */
export const worte = t => { const s = String(t ?? '').trim(); return s.length < 2 ? [] : glatt(s).split(/\s+/); };
const passt = (z, W) => { const T = glatt([z.name, z.datei, z.art, z.wo, z.ort, z.nummer, z.notiz, z.von].filter(Boolean).join(' ')); return W.every(w => T.includes(w)); };
const tag = z => typeof z.zeit === 'number' ? new Date(z.zeit).toISOString().slice(0, 10) : String(z.zeit || '').slice(0, 10);
/** Z: { suche, wo, ort, von, ab, bis, offen, alte } – die Gruppe (k) bleibt außen vor, damit an den Schaltern Zahlen stehen */
export function filtern(L, Z = {}) {
  const W = worte(Z.suche);
  return (L || []).filter(z => (Z.alte || !z.alt) && (!Z.wo || z.wo === Z.wo) && (!Z.ort || z.ort === Z.ort) && (!Z.von || z.von === Z.von) && (!Z.ab || tag(z) >= Z.ab) && (!Z.bis || tag(z) <= Z.bis) && (!Z.offen || z.offen) && (!W.length || passt(z, W)));
}
/** Anzahl gesetzter Filter (ohne Suche, Gruppe und Sortierung) */
export const filterZahl = Z => ['wo', 'ort', 'von', 'offen', 'alte'].filter(k => Z[k]).length + (Z.ab || Z.bis ? 1 : 0);
const vgl = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'de', { numeric: true, sensitivity: 'base' });
const neuer = (a, b) => !!b.warte - !!a.warte || (typeof a.zeit === 'number' && typeof b.zeit === 'number' ? b.zeit - a.zeit : String(b.zeit || '').localeCompare(String(a.zeit || '')));
export const SORTIERUNG = [['neu', 'Neueste zuerst'], ['name', 'Name'], ['art', 'Art']];
export const sortieren = (L, k = 'neu') => [...(L || [])].sort(k === 'name' ? (a, b) => vgl(a.name, b.name) || neuer(a, b) : k === 'art' ? (a, b) => vgl(a.art, b.art) || neuer(a, b) : neuer);
const sicher = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Text für HTML, Treffer der Suche in <mark> */
export function hervorheben(text, W = []) {
  const T = String(text ?? '').normalize('NFC'); if (!W.length) return sicher(T);
  let g = ''; const wo = [];                      // geglätteter Text und zu jedem Zeichen die Stelle im Original (ü zählt dort für zwei)
  [...T].reduce((i, c) => { const x = glatt(c); for (let n = 0; n < x.length; n++) wo.push(i); g += x; return i + c.length; }, 0); wo.push(T.length);
  const an = new Set(); for (const w of W) for (let i = g.indexOf(w); i >= 0; i = g.indexOf(w, i + 1)) for (let j = wo[i]; j <= wo[i + w.length - 1]; j++) an.add(j);
  let r = '', offen = false; for (let i = 0; i < T.length; i++) { if (an.has(i) !== offen) { r += offen ? '</mark>' : '<mark>'; offen = !offen; } r += sicher(T[i]); }
  return r + (offen ? '</mark>' : '');
}
/** Gilt diese Fassung hier? Eine neue ersetzt sie erst, wenn sie selbst hier zu sehen ist (nachfolger.hier): Im laufenden Auftrag hochgeladen, bleibt an der Anlage die bisherige gültig */
export const gueltig = (f, nachfolger = null) => f?.meta?.gueltig !== false || !!f.meta.ersetztDurch && !nachfolger?.hier;
/** Liegt dieselbe Datei schon da? (gleicher Name und gleiche Größe) */
export const doppelt = (L, datei) => (L || []).some(f => glatt(f.name) === glatt(datei.name) && f.groesse === datei.size);

const MIT_ENTWURF = ['ibn', 'aenderung', 'meldertausch'];
/** Vorgang, in dessen Entwurf übernommen wird: der gewählte Schritt, sonst die erste laufende Inbetriebnahme oder Änderung dieser Anlage im Auftrag; '' = keiner */
export function entwurfVorgang(phasen, anlage, schritt = '') {
  const L = (phasen || []).filter(p => p.quelle === 'pruefung' && MIT_ENTWURF.includes(p.art) && p.anlage === anlage && !['abgeschlossen', 'abgebrochen'].includes(p.status));
  return (L.find(p => p.id === schritt) || L[0])?.id || '';
}
/** Wohin das Auswerten führte (meta.ziel) → { hash, reiter, text } für den Knopf in der Liste */
export function ziel(z, auftrag, anlage = '') {
  const m = /^(plan|dokument|mg|import|linien)(?::(anlage|pruefung))?:([A-Za-z0-9_-]{1,64})$/.exec(String(z || '')); if (!m) return null;
  const [, art, wo, id] = m, zurueck = '?zurueck=' + encodeURIComponent(auftrag ? `#/auftrag/${auftrag}/anhaenge` : `#/anlage/${anlage}/anhaenge`);
  if (art === 'plan') return { id, hash: `#/plan/${id}${zurueck}`, reiter: '', text: 'Zum Plan' };
  if (art === 'dokument') return { id, hash: `#/dokument/${id}${zurueck}`, reiter: '', text: 'Zum Schaltbild' };
  const [an, vo] = { mg: ['gruppen', 'mg'], import: ['import', 'import'], linien: ['s:ssaalinien', 'sssaalinien'] }[art], text = art === 'import' ? 'Zum Import' : 'Zur Liste';
  if (wo === 'pruefung' && !auftrag) return null;      // der Entwurf eines Vorgangs ist nur aus dem Auftrag heraus erreichbar
  return wo === 'pruefung' ? { id, hash: `#/auftrag/${auftrag}/phase-${id}/anlage`, reiter: vo, text } : { id, hash: `#/anlage/${id}/technik/${encodeURIComponent(an)}`, reiter: '', text };
}
/** Reihenfolge beim Auswerten: eine Datei nach der anderen, Dateien der Zentrale derselben Anlage zusammen und zuletzt (sie öffnen eine andere Seite) → [[Datei, …], …] */
export function laufPlan(L) {
  const Z = new Map(), R = [];
  for (const f of L || []) if (f.kat === 'Zentralendatei') { const k = f.anlage + '|' + (f.bezug || ''); Z.has(k) ? Z.get(k).push(f) : Z.set(k, [f]); } else R.push([f]);
  return [...R, ...Z.values()];
}
