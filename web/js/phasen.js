// BMA Servicebuch – Auftrag mit Phasen (1.9.0, Spec B1–B3, B10). Rein, ohne Imports.
// Phase = ein Vorgang des Auftrags (Einsatz oder Prüfung). Je Phasenart passende Abschnitte; Überblick immer zuerst.
export const PHASENARTEN = {
  errichtung: 'Errichtung (alt)', stoerung: 'Störungseinsatz', instandsetzung: 'Instandsetzung', unterweisung: 'Unterweisung',
  uebergabe: 'Übergabe an den Betreiber', abnahme: 'Begleitung Sachverständigenabnahme', sv: 'Begleitung Sachverständigenabnahme', aufschaltung: 'Aufschaltung',   // Teil F (19.12.2026): ein Schritt; „sv“ nur noch für frühere Einsätze
  ibn: 'Inbetriebnahme', meldertausch: 'Meldertausch', wartung: 'Wartung', inspektion: 'Inspektion', aenderung: 'Anlagenänderung',
};
/** Lastenheft 16.12.2026 (1.0b): neu anlegbare Phasen – die Errichtung entfällt, ihr Inhalt (Bericht, Zeiten, Material, Aufgaben) gehört dem Auftrag */
export const PHASENARTEN_NEU = Object.fromEntries(Object.entries(PHASENARTEN).filter(([k]) => k !== 'errichtung' && k !== 'sv'));
/** Abschnitte des Auftrags selbst, vor den Phasen (Gesamtübersicht des ganzen Vorgangs) */
export const AUFTRAG_ABSCHNITTE = ['uebersicht', 'bericht', 'zeiten', 'material', 'aufgaben'];
/** Abschnitte, die eine Phase nicht mehr selbst führt: sie öffnen den Abschnitt des Auftrags, gefiltert auf die Phase */
const AM_AUFTRAG = ['zeiten', 'material', 'aufgaben', 'notizen', 'bemerkungen'];
const PRUEFART = { inbetriebnahme: 'ibn', meldertausch: 'meldertausch', wartung: 'wartung', inspektion: 'inspektion', 'anlagenänderung': 'aenderung' };
export const ABSCHNITT_NAMEN = {
  ueberblick: 'Angaben', bericht: 'Bericht', checkliste: 'Checkliste', aufgaben: 'Aufgaben', zeiten: 'Zeiten', material: 'Material', dokumente: 'Dokumente',
  notizen: 'Notizen', maengel: 'Mängel', plaene: 'Pläne', anlage: 'Anlagendaten erfassen', pruefung: 'Melder prüfen', pruefpunkte: 'Prüfpunkte',
  schallmessung: 'Schallmessung', dokumentation: 'Dokumentation', schritte: 'Prüfschritte', abschluss: 'Abschluss',
};
// „bericht“ ist bei Einsätzen der Einsatzbericht mit Unterschrift und Abschluss (Protokoll), bei IBN/Meldertausch der Abschluss – er bleibt in der Phase.
const EINSATZ = ['bericht', 'dokumente', 'maengel'];
const ohne = (l, ...x) => l.filter(k => !x.includes(k));
const mitCheck = l => ['checkliste', ...l];
// Auftragskette Stufe 1 (19.12.2026): Einsätze, Wartung und Inspektion öffnen in der Arbeit – ohne „Überblick“ (Kennzahlen und Kundendaten stehen im Kopf).
// Die Errichtung (alt) behält ihn; bei Inbetriebnahme, Meldertausch und Anlagenänderung heißt er „Angaben“.
const WARTUNG = ['schritte', 'dokumente', 'maengel', 'abschluss'];
export const ABSCHNITTE = {
  errichtung: ['ueberblick', ...EINSATZ], stoerung: EINSATZ, instandsetzung: EINSATZ,
  abnahme: EINSATZ, sv: EINSATZ,
  aufschaltung: mitCheck(EINSATZ),      // 29.12.2026: zur Feuerwehr (Checkliste mit TAB) oder zur NSL
  uebergabe: mitCheck(EINSATZ),
  unterweisung: mitCheck(ohne(EINSATZ, 'maengel')),
  // Teil F (19.12.2026): Reihenfolge wie die Arbeit vor Ort – Angaben · Anlagendaten erfassen · Prüfpunkte · Melder prüfen · Schallmessung · Mängel · Checkliste · Bericht; der Rest unter „Mehr“
  ibn: ['ueberblick', 'anlage', 'pruefpunkte', 'pruefung', 'schallmessung', 'maengel', 'bericht', 'plaene', 'dokumentation'],
  meldertausch: ['ueberblick', 'anlage', 'pruefung', 'dokumente', 'maengel', 'bericht'],
  wartung: WARTUNG, inspektion: WARTUNG,
  aenderung: ['ueberblick', 'anlage', 'dokumente', 'abschluss'],   // Lastenheft 16.12. (1.0): Anlagenänderung
};
/** Hauptabschnitte je Phasenart (Spec 2026-12-11, B2); der Rest steht unter „Mehr“ */
// 30.12.2026: überall gleich – oben die Arbeit samt Mängeln und Abschluss, unter dem Strich nur Pläne und Dokumente
const EINSATZ_HAUPT = ['bericht', 'maengel'];
export const HAUPT = { errichtung: ['ueberblick', ...EINSATZ_HAUPT], stoerung: EINSATZ_HAUPT, instandsetzung: EINSATZ_HAUPT, abnahme: EINSATZ_HAUPT, sv: EINSATZ_HAUPT,
  unterweisung: ['checkliste', 'bericht'], uebergabe: ['checkliste', 'maengel', 'bericht'], aufschaltung: ['checkliste', 'maengel', 'bericht'],
  ibn: ['ueberblick', 'anlage', 'pruefpunkte', 'pruefung', 'schallmessung', 'maengel', 'bericht'], meldertausch: ['ueberblick', 'anlage', 'pruefung', 'maengel', 'bericht'],
  aenderung: ['ueberblick', 'anlage', 'abschluss'],
  wartung: ['schritte', 'maengel', 'abschluss'], inspektion: ['schritte', 'maengel', 'abschluss'] };
/** Abschnitte einer Phasenart in Haupt- und Mehr-Abschnitte teilen */
export function teilen(art) {
  const L = ABSCHNITTE[art] || ABSCHNITTE.errichtung, H = (HAUPT[art] || HAUPT.errichtung).filter(k => L.includes(k));
  return { haupt: H, mehr: L.filter(k => !H.includes(k)) };
}
/** Phasenart eines Vorgangs: Einsätze nach `art`, Prüfungen nach Prüfart (unbekannt → wie Wartung) */
export function phasenArt(v, quelle) {
  if (quelle === 'einsatz') return ABSCHNITTE[v?.art] ? v.art : 'errichtung';
  return PRUEFART[String(v?.art || '').toLowerCase()] || 'wartung';
}
const datumVon = v => v.datum || (v.tage || [])[0] || (v.jahr ? `${v.jahr}-01-01` : '');
/** Phasen eines Auftrags; vorgaenge = [{ quelle: 'einsatz'|'pruefung', ...Datensatz }] */
/** anlagen { ids, name(id) }: Bei mehreren Anlagen wird je Anlage gezählt, und jede Phase trägt die Kennung ihrer Anlage (ort) für Listen ohne diese Gliederung (30.12.2026) */
export function phasenDesAuftrags(auftragId, vorgaenge, anlagen = null) {
  if (!auftragId) return [];
  const L = (vorgaenge || []).filter(v => v && v.auftrag === auftragId && !v.geloescht)
    .map(v => ({ id: v.id, quelle: v.quelle, art: phasenArt(v, v.quelle), titel: v.titel || '', datum: datumVon(v), status: v.status || '', techniker: v.techniker || '', anlage: v.anlage || '' }))
    .sort((a, b) => a.datum.localeCompare(b.datum) || String(a.id).localeCompare(String(b.id)));
  // gezählt wird je Name – so bekommen Abnahme und frühere SV-Begleitung (beide „Begleitung Sachverständigenabnahme“) eigene Nummern (Teil F, 19.12.2026)
  const je = !!anlagen && new Set([...anlagen.ids, ...L.map(p => p.anlage)].filter(Boolean)).size > 1;
  const n = {}; for (const p of L) { const k = (PHASENARTEN[p.art] || p.art) + (je ? '|' + p.anlage : ''); if (je && p.anlage) p.ort = anlagen.name(p.anlage); p.nr = n[k] = (n[k] || 0) + 1; }
  return L;
}
export const reiterName = p => (PHASENARTEN[p.art] || p.art) + (p.nr > 1 ? ' ' + p.nr : '');
/** Name in Listen, die nicht nach Anlagen gegliedert sind: mit Kennung der Anlage, wenn der Auftrag mehrere hat */
export const listenName = p => reiterName(p) + (p.ort ? ` · ${p.ort}` : '');
/** Lastenheft 16.12.2026 (1.0b): Link auf einen Vorgang – immer die Auftragsansicht; ohne Auftrag der Rahmen „Vorgang ohne Auftrag“ (#/auftrag/-/…) */
export const vorgangLink = v => `#/auftrag/${v?.auftrag || '-'}/phase-${v?.id || ''}`;
/** Alter Link auf einen Vorgang → Phasenreiter seines Auftrags (null: eigene Seite bleibt) */
export const zielRoute = v => v && v.auftrag && v.id ? `#/auftrag/${v.auftrag}/phase-${v.id}` : null;
const REITER = ['uebersicht', 'bericht', 'zeiten', 'material', 'aufgaben', 'anlagen', 'dokumente', 'termine', 'plaene', 'notizen', 'anhaenge', 'gesamt'];
/** Route `#/auftrag/<id>/<reiter>[/<abschnitt>]` zerlegen */
export function auftragRoute(id, reiter = '', abschnitt = '') {
  if (/^schritt-[A-Za-z0-9_\-]{1,64}$/.test(reiter)) return { reiter, abschnitt: '', schritt: reiter.slice(8) };      // Schritt ohne eigenen Vorgang (Auftragskette Stufe 1)
  if (/^phase-[A-Za-z0-9_\-]{1,64}$/.test(reiter)) return { reiter, abschnitt: /^[A-Za-z0-9_\-]{1,64}$/.test(abschnitt) ? abschnitt : '', vorgang: reiter.slice(6) };
  const r = REITER.includes(reiter) ? reiter : 'uebersicht';
  // Lastenheft 16.12.2026 (1.0b): #/auftrag/<id>/zeiten/<phase> – Abschnitt des Auftrags, gefiltert auf eine Phase, 'auftrag' oder 'anlage-<id>'
  return { reiter: r, abschnitt: (AUFTRAG_ABSCHNITTE.includes(r) || r === 'notizen') && /^[A-Za-z0-9_\-]{1,80}$/.test(abschnitt) ? abschnitt : '' };
}

// Abschnitte, die die bisherigen Vorgangsseiten zeigen (Schritt der Vorgangsseite); alles andere zeichnet der Auftrag selbst
const VORGANG = {
  einsatz: { bericht: '' },
  ibn: { ueberblick: 'kopf', plaene: 'plaene', anlage: 'anlage', pruefung: 'pruefung', pruefpunkte: '__punkte', schallmessung: 'schallmessung', dokumentation: 'dokumentation', bericht: 'abschluss', abschluss: 'abschluss' },
  pruefung: { schritte: 'kopf', maengel: 'maengel', abschluss: 'abschluss' },
};
const GRUPPE = a => ({ ibn: 'ibn', meldertausch: 'ibn', aenderung: 'ibn', wartung: 'pruefung', inspektion: 'pruefung' })[a] || 'einsatz';
const ALT = { ibn: { kopf: 'ueberblick', abschluss: 'bericht' }, pruefung: { kopf: 'schritte' } };      // Schlüssel der alten Schrittlinks
const SAMMEL = { einsatz: 'bericht', ibn: 'pruefpunkte', pruefung: 'schritte' };                        // übrige alte Schritte (Katalogabschnitte, Melder …)
/** Abschnitt einer Phase auflösen: { ziel: 'phase', abschnitt, aktiv } oder { ziel: 'vorgang', schritt, aktiv } */
export function abschnittZiel(art, abschnitt) {
  const L = ABSCHNITTE[art] || ABSCHNITTE.errichtung, g = GRUPPE(art), V = VORGANG[g];
  if (AM_AUFTRAG.includes(abschnitt) && !L.includes(abschnitt)) return { ebene: 'auftrag', abschnitt: abschnitt === 'bemerkungen' ? 'notizen' : abschnitt, phase: true };   // 1.0b; Notizen und Bemerkungen seit 29.12.2026 beim Auftrag
  let k = abschnitt || L[0];
  if (ALT[g]?.[k] && !L.includes(k)) k = ALT[g][k];   // Anlagenänderung hat einen eigenen Abschnitt „abschluss“
  if (V[k] !== undefined && L.includes(k)) return { ziel: 'vorgang', schritt: V[k], aktiv: k };
  if (L.includes(k)) return { ziel: 'phase', abschnitt: k, aktiv: k };
  if (abschnitt && !ABSCHNITT_NAMEN[abschnitt]) return { ziel: 'vorgang', schritt: g === 'einsatz' ? '' : abschnitt, aktiv: SAMMEL[g] };
  return abschnittZiel(art, '');
}

/** Kennzahlen des Auftrags (B1) über alle Phasen; Buchungen über `auftrag` gezählt (eine Buchung mit Phase und Auftrag zählt einmal) */
export function kennzahlen({ auftragId, phasenIds = [], buchungen = [], aufgaben = [], dokumente = [], maengel = [], heute = '', offen = () => true }) {
  const B = buchungen.filter(b => b.auftrag === auftragId && !b.weg), I = new Set(phasenIds);
  const zuPhase = x => I.has(x.vorgang) || I.has(x.pruefung);
  const AU = aufgaben.filter(a => a.auftrag === auftragId && !a.weg && !a.erledigt);
  return {
    stunden: Math.round(B.filter(b => b.typ === 'stunde').reduce((s, b) => s + (+b.std || 0), 0) * 100) / 100,
    positionen: B.filter(b => b.typ !== 'stunde').length,
    offeneNachweise: B.filter(b => b.nachweis !== 'nachgewiesen').length,
    aufgabenOffen: AU.length,
    aufgabenUeberfaellig: AU.filter(a => a.frist && heute && a.frist < heute).length,
    dokumente: dokumente.filter(d => !d.weg && (zuPhase(d) || d.auftrag === auftragId)).length,
    maengelOffen: maengel.filter(m => zuPhase(m) && offen(m)).length,
  };
}
