// BMA Servicebuch – Auftrag mit Phasen (1.9.0, Spec B1–B3, B10). Rein, ohne Imports.
// Phase = ein Vorgang des Auftrags (Einsatz oder Prüfung). Je Phasenart passende Abschnitte; Überblick immer zuerst.
export const PHASENARTEN = {
  errichtung: 'Errichtung / Montage', stoerung: 'Störungseinsatz', instandsetzung: 'Instandsetzung', unterweisung: 'Unterweisung',
  uebergabe: 'Übergabe an den Betreiber', abnahme: 'Abnahme (Sachverständiger)', sv: 'Begleitung Sachverständigenprüfung',
  ibn: 'Inbetriebnahme', meldertausch: 'Meldertausch', wartung: 'Wartung', inspektion: 'Inspektion', aenderung: 'Anlagenänderung',
};
const PRUEFART = { inbetriebnahme: 'ibn', meldertausch: 'meldertausch', wartung: 'wartung', inspektion: 'inspektion', 'anlagenänderung': 'aenderung' };
export const ABSCHNITT_NAMEN = {
  ueberblick: 'Überblick', bericht: 'Bericht', checkliste: 'Checkliste', aufgaben: 'Aufgaben', zeiten: 'Zeiten', material: 'Material', dokumente: 'Dokumente',
  notizen: 'Notizen', bemerkungen: 'Bemerkungen', maengel: 'Mängel', plaene: 'Pläne', anlage: 'Anlage', pruefung: 'Prüfung', pruefpunkte: 'Prüfpunkte',
  schallmessung: 'Schallmessung', dokumentation: 'Dokumentation', schritte: 'Prüfschritte', abschluss: 'Abschluss',
};
const EINSATZ = ['bericht', 'aufgaben', 'zeiten', 'material', 'dokumente', 'notizen', 'bemerkungen', 'maengel'];
const ohne = (l, ...x) => l.filter(k => !x.includes(k));
const mitCheck = l => [l[0], 'checkliste', ...l.slice(1)];
const WARTUNG = ['ueberblick', 'schritte', 'aufgaben', 'zeiten', 'material', 'dokumente', 'notizen', 'bemerkungen', 'maengel', 'abschluss'];
export const ABSCHNITTE = {
  errichtung: ['ueberblick', ...EINSATZ], stoerung: ['ueberblick', ...EINSATZ], instandsetzung: ['ueberblick', ...EINSATZ],
  abnahme: ['ueberblick', ...ohne(EINSATZ, 'material')], sv: ['ueberblick', ...ohne(EINSATZ, 'material')],
  uebergabe: ['ueberblick', ...mitCheck(ohne(EINSATZ, 'material'))],
  unterweisung: ['ueberblick', ...mitCheck(ohne(EINSATZ, 'material', 'maengel'))],
  ibn: ['ueberblick', 'plaene', 'anlage', 'pruefung', 'pruefpunkte', 'schallmessung', 'checkliste', 'dokumentation', 'aufgaben', 'zeiten', 'material', 'notizen', 'bemerkungen', 'maengel', 'bericht'],
  meldertausch: ['ueberblick', 'anlage', 'pruefung', 'aufgaben', 'zeiten', 'material', 'dokumente', 'notizen', 'bemerkungen', 'maengel', 'bericht'],
  wartung: WARTUNG, inspektion: WARTUNG,
  aenderung: ['ueberblick', 'anlage', 'zeiten', 'material', 'dokumente', 'notizen', 'abschluss'],   // Lastenheft 16.12. (1.0): Anlagenänderung
};
/** Hauptabschnitte je Phasenart (Spec 2026-12-11, B2); der Rest steht unter „Mehr“ */
const EINSATZ_HAUPT = ['ueberblick', 'bericht', 'aufgaben', 'zeiten', 'material'];
export const HAUPT = { errichtung: EINSATZ_HAUPT, stoerung: EINSATZ_HAUPT, instandsetzung: EINSATZ_HAUPT, abnahme: EINSATZ_HAUPT, sv: EINSATZ_HAUPT,
  unterweisung: ['ueberblick', 'checkliste', 'bericht', 'aufgaben'], uebergabe: ['ueberblick', 'checkliste', 'bericht', 'aufgaben'],
  ibn: ['ueberblick', 'pruefung', 'pruefpunkte', 'schallmessung', 'checkliste', 'bericht'], meldertausch: ['ueberblick', 'anlage', 'pruefung', 'bericht'],
  wartung: ['ueberblick', 'schritte', 'maengel', 'abschluss'], inspektion: ['ueberblick', 'schritte', 'maengel', 'abschluss'] };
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
export function phasenDesAuftrags(auftragId, vorgaenge) {
  if (!auftragId) return [];
  const L = (vorgaenge || []).filter(v => v && v.auftrag === auftragId && !v.geloescht)
    .map(v => ({ id: v.id, quelle: v.quelle, art: phasenArt(v, v.quelle), titel: v.titel || '', datum: datumVon(v), status: v.status || '', techniker: v.techniker || '', anlage: v.anlage || '' }))
    .sort((a, b) => a.datum.localeCompare(b.datum) || String(a.id).localeCompare(String(b.id)));
  const n = {}; for (const p of L) p.nr = n[p.art] = (n[p.art] || 0) + 1;
  return L;
}
export const reiterName = p => (PHASENARTEN[p.art] || p.art) + (p.nr > 1 ? ' ' + p.nr : '');
/** Alter Link auf einen Vorgang → Phasenreiter seines Auftrags (null: eigene Seite bleibt) */
export const zielRoute = v => v && v.auftrag && v.id ? `#/auftrag/${v.auftrag}/phase-${v.id}` : null;
const REITER = ['uebersicht', 'termine', 'plaene', 'gesamt'];
/** Route `#/auftrag/<id>/<reiter>[/<abschnitt>]` zerlegen */
export function auftragRoute(id, reiter = '', abschnitt = '') {
  if (/^phase-[A-Za-z0-9_\-]{1,64}$/.test(reiter)) return { reiter, abschnitt: /^[A-Za-z0-9_\-]{1,64}$/.test(abschnitt) ? abschnitt : '', vorgang: reiter.slice(6) };
  return { reiter: REITER.includes(reiter) ? reiter : 'uebersicht', abschnitt: '' };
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
