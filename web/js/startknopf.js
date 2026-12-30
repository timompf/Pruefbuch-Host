// BMA Servicebuch – Kopf der Anlage (23.12.2026): Hauptknopf („was ist als Nächstes dran“) und Menü „＋ Vorgang“. Ohne Imports, tests/startknopf_test.mjs.

/** Einträge des Menüs in fester Reihenfolge. taet = Startrecht (rollenrechte.js VORGAENGE), start = pruefung | einsatz mit art; pruef = nicht neben einer laufenden Prüfung */
export const MENUE = [
  ['Prüfen', [{ name: 'Wartung / Inspektion', taet: 'wartung', auch: 'inspektion', start: 'pruefung', art: 'Wartung', pruef: true },
    { name: 'Meldertausch', taet: 'meldertausch', start: 'pruefung', art: 'Meldertausch', pruef: true, melder: true },
    { name: 'Inbetriebnahme', taet: 'inbetriebnahme', start: 'pruefung', art: 'Inbetriebnahme', pruef: true }]],
  ['Arbeiten', [{ name: 'Störungseinsatz', taet: 'stoerung', start: 'einsatz', art: 'stoerung' }, { name: 'Instandsetzung', taet: 'instandsetzung', start: 'einsatz', art: 'instandsetzung' },
    { name: 'Anlagenänderung', taet: 'aenderung', start: 'pruefung', art: 'Anlagenänderung', pruef: true }]],
  ['Übergeben', [{ name: 'Sachverständigenabnahme', taet: 'abnahme', start: 'einsatz', art: 'abnahme' }, { name: 'Aufschaltung', taet: 'aufschaltung', start: 'einsatz', art: 'aufschaltung' }, { name: 'Übergabe', taet: 'uebergabe', start: 'einsatz', art: 'uebergabe' },
    { name: 'Unterweisung', taet: 'uebergabe', start: 'einsatz', art: 'unterweisung' }]],
];
/** Menü für dieses Konto: selbst(taet) → darf ohne Zuweisung beginnen; melder: Anlage mit Meldern; auftrag: darf Aufträge anlegen; laufend: laufende Prüfung.
 *  → [{ name, eintraege: [{ …, gesperrt }] }], leer = kein Knopf */
export function menue({ selbst, melder = true, auftrag = false, laufend = null }) {
  const G = MENUE.map(([name, L]) => ({ name, eintraege: L.filter(e => (selbst(e.taet) || (e.auch && selbst(e.auch))) && (!e.melder || melder)).map(e => ({ ...e, gesperrt: !!e.pruef && !!laufend })) }));
  if (auftrag) G.push({ name: 'Büro', eintraege: [{ name: 'Auftrag anlegen', start: 'auftrag', gesperrt: false }] });
  return G.filter(g => g.eintraege.length);
}
/** Name einer Prüfung mit Quartal: „Wartung Q4/2026“ */
export const pruefName = p => `${p.art || 'Prüfung'}${['Wartung', 'Inspektion'].includes(p.art) && p.quartal ? ` Q${p.quartal}/${p.jahr}` : ''}`;

const KURZ = { abnahme: 'Abnahme', sv: 'Abnahme', uebergabe: 'Übergabe' };      // der Knopf hat eine feste Breite
const LAEUFT = ['laeuft', 'pausiert'], OHNE = ['abschluss', 'doku'];
/** Hauptknopf: laufende Prüfung → begonnener, dann geplanter Schritt eines zugewiesenen Auftrags → Wartung → nichts zugewiesen.
 *  auftraege: [{ id, nummer, intern, schritte: Kette (kette.js), nur Schritte dieser Anlage, die das Konto durchführen darf }]
 *  abgebrochen am Schritt: lässt sich wieder aufnehmen (30.12.2026)
 *  → { text, zeile, ziel: 'vorgang' | 'schritt' | 'auftrag' | 'wartung' | '', id, auftrag, schritt } */
export function hauptknopf({ laufend = null, auftraege = [], wartung = false }) {
  if (laufend?.anfrage) return { text: `${laufend.art} ansehen`, zeile: 'Abschluss angefragt', ziel: 'vorgang', id: laufend.id, auftrag: laufend.auftrag || '', schritt: '' };
  if (laufend) return { text: `${laufend.art || 'Prüfung'} fortsetzen`, zeile: `Läuft: ${pruefName(laufend)}`, ziel: 'vorgang', id: laufend.id, auftrag: laufend.auftrag || '', schritt: '' };
  const naechster = au => (au.schritte || []).find(s => !OHNE.includes(s.art) && !['fertig', 'fehlt'].includes(s.stand));
  const L = auftraege.map(au => ({ au, s: naechster(au) })).filter(x => x.s);
  const x = L.find(y => LAEUFT.includes(y.s.stand)) || L.find(y => y.au.intern) || L[0];
  if (x) {
    const { au, s } = x, name = KURZ[s.art] || s.name, begonnen = LAEUFT.includes(s.stand) || !!au.intern, zeile = au.intern ? `Läuft: ${s.name}` : `${begonnen ? 'Läuft' : 'Zugewiesen'}: Auftrag ${au.nummer || ''}`.trim();
    if (s.vorgang) return { text: `${name} ${begonnen || s.abgebrochen ? 'fortsetzen' : 'beginnen'}`, zeile, ziel: 'vorgang', id: s.vorgang, auftrag: au.id, schritt: s.art };
    if (['ibn', 'meldertausch'].includes(s.art)) return { text: `${s.name} beginnen`, zeile, ziel: 'schritt', id: '', auftrag: au.id, schritt: s.art };
    return { text: 'Auftrag öffnen', zeile, ziel: 'auftrag', id: '', auftrag: au.id, schritt: s.art };
  }
  return wartung ? { text: 'Wartung starten', zeile: '', ziel: 'wartung', id: '', auftrag: '', schritt: '' } : { text: 'Nichts zugewiesen', zeile: '', ziel: '', id: '', auftrag: '', schritt: '' };
}
