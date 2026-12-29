// BMA Servicebuch – Marker auf Plänen (seit 1.7.0, Spec 3). Rein, ohne Imports.
// Ebenen: melder (mit Melder verknüpft: Meldegruppe/Nummer), messpunkt, notiz. Koordinaten relativ zur Seite (0…1).
// Darstellung je Marker: symbol (Symbol des Meldertyps) · ring (Ring mit Nummer) · original (Farbe des Originals, kein Statuscode).
export const ZUSATZ = [['', '–'], ['zd', 'ZD Zwischendecke'], ['zb', 'ZB Zwischenboden']];   // „Doppelboden“ ist seit der Liste vom 12.12.2026 nicht mehr wählbar
/** Name eines Zusatzes – auch für Marker aus früheren Versionen (db) */
export const zusatzName = z => { const k = z === 'db' ? 'zb' : z; return (ZUSATZ.find(x => x[0] === k) || [0, String(z || '').toUpperCase()])[1]; };   // „Doppelboden“ = ZB (Antwort vom 13.12.2026)
/** Nächste freie Messpunkt-Nummer aus vorhandenen Messpunkten/Markern */
export const messNr = L => String(Math.max(0, ...(L || []).map(m => +m.nr || 0)) + 1);
export const MESSARTEN = { schall: 'Schallpegel', stipa: 'STIPA (Sprachverständlichkeit)' };
/** Messwerte eines Messpunkts als kurzer Text (Tooltip, Beschriftung) */
export function messText(m) {
  const hat = v => v != null && String(v).trim() !== '';
  if (m.mart === 'stipa' || m.art === 'stipa') return hat(m.sti) ? `STI ${m.sti}` : '';
  return [hat(m.ruhe) ? `Ruhe ${m.ruhe}` : '', hat(m.alarm) ? `Alarm ${m.alarm}` : ''].filter(Boolean).join(' · ') + (hat(m.ruhe) || hat(m.alarm) ? ' dB(A)' : '');
}
export const EBENEN = { melder: 'Melder', messpunkt: 'Messpunkte', notiz: 'Notizen' };
export const DARSTELLUNG = { symbol: 'Symbol des Meldertyps', ring: 'Nummer im Kreis', original: 'nur Farbpunkt (Plan zeigt das Symbol schon)' };
const in01 = v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1;
// 1.9.0 (Spec B8): Ebenen frei je Plan als Feld eb_<id> = { id, name, farbe, art, vorgang? } (gelöscht: { weg: true }). Die drei bisherigen
// festen Ebenen (melder, messpunkt, notiz) gelten ohne Umstellung als Ebenen ihrer Art; vorhandene Marker behalten Ebene und Lage.
export const EBENENARTEN = { melder: 'Melder', messpunkt: 'Messpunkte', notiz: 'Notizen', aufgabe: 'Aufgaben', mangel: 'Mängel', datei: 'Fotos/Dokumente', frei: 'Freie Markierung', lautsprecher: 'Lautsprecher' };
export const FARBE = { melder: '#c62828', messpunkt: '#1565c0', notiz: '#6d4c41', aufgabe: '#2e7d32', mangel: '#ef6c00', datei: '#6a1b9a', frei: '#37474f', lautsprecher: '#00796b' };
export const FORMEN = ['punkt', 'linie', 'flaeche'];   // Linien und Flächen vorgesehen, in 1.9.0 nicht gezeichnet
export function ebenenVon(plan, vorgang = null) {
  const eig = Object.entries(plan || {}).filter(([k, v]) => /^eb_/.test(k) && v).map(([k, v]) => ({ ...v, id: k.slice(3) }));
  const fest = Object.keys(EBENEN).map(id => { const e = eig.find(x => x.id === id); return e ? (e.weg ? null : { ...e, art: id }) : { id, name: EBENEN[id], art: id, farbe: FARBE[id] }; }).filter(Boolean);
  const rest = eig.filter(e => !EBENEN[e.id] && !e.weg && EBENENARTEN[e.art]).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
  const farbe = e => ({ ...e, farbe: /^#[0-9a-f]{6}$/i.test(e.farbe || '') ? e.farbe : FARBE[e.art] || '#888888' });   // Farben von anderen Geräten erst nach Prüfung in style=
  return [...fest, ...rest].filter(e => !vorgang || !e.vorgang || e.vorgang === vorgang).map(farbe);
}
export function ebeneBilden({ name, art, farbe = '', vorgang = '' }, id) {
  const n = String(name || '').trim().slice(0, 60); if (!n) throw new Error('Bitte einen Namen für die Ebene eingeben.');
  if (!EBENENARTEN[art]) throw new Error('Bitte die Art der Ebene wählen.');
  if (farbe && !/^#[0-9a-f]{6}$/i.test(farbe)) throw new Error('Farbe als #rrggbb angeben.');
  return { ['eb_' + String(id).replace(/[^A-Za-z0-9_]/g, '').slice(0, 37)]: { name: n, art, farbe: (farbe || FARBE[art]).toLowerCase(), ...(vorgang ? { vorgang } : {}) } };
}
export const artVon = (plan, ebene) => (ebenenVon(plan).find(e => e.id === ebene) || {}).art || '';
export const gezeichnet = m => (m.form || 'punkt') === 'punkt';
const BEZUG = { aufgabe: 'Bitte die Aufgabe wählen.', mangel: 'Bitte den Mangel wählen.', datei: 'Bitte die Datei wählen.' };
export function markerBilden(m, art = '') {
  art = art || m.art || m.ebene;
  if (!EBENENARTEN[art] || !m.ebene) throw new Error('Unbekannte Ebene: ' + m.ebene);
  if (!in01(m.x) || !in01(m.y)) throw new Error('Die Position muss auf dem Plan liegen (0…1).');
  if (art === 'melder' && !m.typ) throw new Error('Bitte den vorgesehenen Meldertyp wählen.');
  if (art === 'lautsprecher' && !/^\S+\/\d+$/.test(m.ref || '')) throw new Error('Bitte Linie und Nummer des Lautsprechers angeben.');
  if (BEZUG[art] && !m.ref) throw new Error(BEZUG[art]);
  if (art === 'frei' && !String(m.notiz || '').trim()) throw new Error('Bitte einen Text für die Markierung eingeben.');
  if (!m.plan) throw new Error('Plan fehlt.');
  const adr = adrPruefen(m.adr);
  const form = FORMEN.includes(m.form) ? m.form : 'punkt';
  if (form !== 'punkt' && !(Array.isArray(m.pkt) && m.pkt.length >= 2 && m.pkt.every(q => Array.isArray(q) && in01(q[0]) && in01(q[1])))) throw new Error('Linien und Flächen brauchen mindestens zwei Punkte auf dem Plan.');
  const o = { plan: m.plan, seite: +m.seite || 1, x: Math.round(m.x * 1e5) / 1e5, y: Math.round(m.y * 1e5) / 1e5, ebene: m.ebene, art, form, darstellung: DARSTELLUNG[m.darstellung] ? m.darstellung : 'symbol', ...(form !== 'punkt' ? { pkt: m.pkt } : {}) };
  for (const k of ['ref', 'typ', 'zusatz', 'notiz', 'farbe', 'von', 'nr', 'anlage', 'symbol', 'zu']) if (m[k] != null && m[k] !== '') o[k] = m[k];
  if (adr) o.adr = adr;
  return o;
}
export const verschieben = (m, x, y) => { if (!in01(x) || !in01(y)) throw new Error('Die Position muss auf dem Plan liegen.'); return { ...m, x: Math.round(x * 1e5) / 1e5, y: Math.round(y * 1e5) / 1e5 }; };
/** Filter: mg (Meldegruppe), stand ('geprueft'|'ungeprueft'), nurUngeprueft, eigeneAus („Meine Marker aus“ zeigt den Originalplan) */
export function markerFilter(M, f = {}, geprueft = new Set()) {
  if (f.eigeneAus) return [];
  return (M || []).filter(m => {
    if (f.ebene && m.ebene !== f.ebene) return false;
    if (f.aus && f.aus.has(m.ebene)) return false;
    if (f.mg && ((m.art || m.ebene) !== 'melder' || +String(m.ref || '').split('/')[0] !== +f.mg)) return false;
    const g = m.ref && geprueft.has(m.ref);
    if ((f.nurUngeprueft || f.stand === 'ungeprueft') && ((m.art || m.ebene) !== 'melder' || g)) return false;
    if (f.stand === 'geprueft' && !g) return false;
    return true;
  });
}
/** MG und Nr. (getrennte Felder) → Schlüssel „MG/Nr.“; beide leer → '' (Marker ohne Melder). Der Melder muss nicht angelegt sein. */
export function meldeRef(mg, nr) {
  const a = String(mg ?? '').trim(), b = String(nr ?? '').trim();
  if (!a && !b) return '';
  if (!a || !b) throw new Error('Bitte Meldegruppe und Meldernummer angeben (oder beide leer lassen).');
  if (!/^\d{1,4}$/.test(a) || !/^\d{1,4}$/.test(b) || !+a || !+b) throw new Error('Meldegruppe und Meldernummer als Zahl ab 1.');
  return `${+a}/${+b}`;
}
export const meldeTeile = ref => { const [mg = '', nr = ''] = String(ref || '').split('/'); return { mg, nr }; };
/** Voreinstellung nach dem Setzen weiterzählen: modus 'nr' (Nr. + 1), 'mg' (MG + 1), 'aus' */
export function weiterzaehlen({ mg = '', nr = '' } = {}, modus = 'nr') {
  if (!String(mg).trim() || !String(nr).trim()) return { mg: String(mg), nr: String(nr) };
  return modus === 'nr' ? { mg: String(mg), nr: String(+nr + 1) } : modus === 'mg' ? { mg: String(+mg + 1), nr: String(nr) } : { mg: String(mg), nr: String(nr) };
}
/** Adressen beim Setzen hochzählen (Liste 13.12.2026). { naechste, max } → { adr, naechste, erreicht, aus }:
 *  adr = zu vergebende Adresse ('' = keine), naechste = Startwert für den folgenden Marker ('' nach der Max.-Adresse),
 *  erreicht = die Max.-Adresse wurde gerade vergeben, aus = es wird nicht gezählt (leer, nicht numerisch oder über der Max.-Adresse). Führende Nullen bleiben. */
export function adrWeiter({ naechste = '', max = '' } = {}) {
  const n = String(naechste ?? '').trim(), m = String(max ?? '').trim(), mx = /^\d+$/.test(m) ? +m : Infinity;
  if (!/^\d+$/.test(n) || +n > mx) return { adr: '', naechste: /^\d+$/.test(n) ? '' : n, erreicht: false, aus: true };
  const erreicht = +n >= mx;
  return { adr: n, naechste: erreicht ? '' : String(+n + 1).padStart(n.length, '0'), erreicht, aus: false };
}
/** Adresse/SN am Marker: frei, höchstens 6 Zeichen (Buchstaben, Ziffern, . - / _ :), leer erlaubt */
export function adrPruefen(v) {
  const a = String(v ?? '').trim(); if (!a) return '';
  if (a.length > 6) throw new Error('Adresse/SN höchstens 6 Zeichen.');
  if (!/^[\p{L}\p{N}.\-\/_:]+$/u.test(a)) throw new Error('Adresse/SN: nur Buchstaben, Ziffern und . - / _ :');
  return a;
}
/** Adressen/SN, die mehrfach vorkommen (Vergleich ohne Groß/Klein) – nur für Hinweise, nicht eindeutig gefordert */
/** Marker, die eine Adresse/SN tragen können: nicht Notizen, Messpunkte, freie Markierungen und Fotos (Liste 13.12.2026) */
export const hatAdresse = m => !['notiz', 'messpunkt', 'frei', 'datei'].includes(m?.art || m?.ebene);
export function doppelteAdr(M) {
  const n = new Map(); for (const m of M || []) { const a = hatAdresse(m) ? String(m.adr || '').trim().toLowerCase() : ''; if (a) n.set(a, (n.get(a) || 0) + 1); }
  return new Set([...n].filter(([, c]) => c > 1).map(([a]) => a));
}
export const BESCHRIFTUNG = { aus: 'keine', nr: 'MG/Nr.', alles: 'MG/Nr. und Notiz' };
/** Schalter der Beschriftung im Plan und der Spalten der Gerätelisten (Liste 13.12.2026) */
export const ZEIGEN = [['nr', 'MG/Nr.'], ['typ', 'Meldertyp'], ['notiz', 'Notiz'], ['adr', 'Adresse/SN']];
/** Beschriftung eines Markers. modus: Schalter { nr, typ, notiz, adr } oder (bis 1.12.1) 'aus' | 'nr' | 'alles' mit o.adr.
 *  → { zeilen, gekuerzt, adr? }; die Notiz wird auf max Zeichen gekürzt. Notiz-Marker tragen nie eine Adresse/SN. */
export function beschriftung(m, modus = 'nr', max = 24, o = {}) {
  const z = typeof modus === 'object' && modus ? modus : { nr: modus !== 'aus', typ: false, notiz: modus === 'alles', adr: !!o.adr, alt: true, aus: modus === 'aus' };
  const art = m.art || m.ebene, adr = z.adr && hatAdresse(m) && String(m.adr || '').trim() ? { adr: String(m.adr).trim() } : {}, Z = [];
  if (z.aus) return { zeilen: [], gekuerzt: false, ...adr };
  const kopf = [z.nr && ['melder', 'lautsprecher'].includes(art) && m.ref ? String(m.ref) : '', z.typ && art === 'melder' && m.typ ? String(m.typ) : ''].filter(Boolean).join(' · ');
  if (kopf) Z.push(kopf);
  const n = String(m.notiz || '').trim().replace(/\s+/g, ' ');
  let gekuerzt = false;
  if (n && (z.notiz || (z.alt && art === 'notiz')) && art !== 'frei' && art !== 'datei') { gekuerzt = n.length > max; Z.push(gekuerzt ? n.slice(0, max - 1).trimEnd() + '…' : n); }
  return { zeilen: Z, gekuerzt, ...adr };
}
/** Meldegruppen, die auf einem Plan Marker haben: [{ mg, n }] aufsteigend – für die Auswahl „nur MG“ */
export function gruppenAufPlan(M) {
  const n = new Map(); for (const m of M || []) { const mg = (m.art || m.ebene) === 'melder' && m.ref ? +String(m.ref).split('/')[0] : NaN; if (Number.isFinite(mg)) n.set(mg, (n.get(mg) || 0) + 1); }
  return [...n].sort((a, b) => a[0] - b[0]).map(([mg, c]) => ({ mg, n: c }));
}
/** Ebene löschen: eigene und feste Ebenen als Feld eb_<id> mit weg: true (die Marker löscht der Editor nach Rückfrage) */
export function ebeneLoeschen(plan, id) {
  const e = ebenenVon(plan).find(x => x.id === id); if (!e) throw new Error('Diese Ebene gibt es nicht.');
  const alt = (plan || {})['eb_' + id];
  return { ['eb_' + id]: { ...(alt && typeof alt === 'object' ? alt : { name: e.name, art: e.art, farbe: e.farbe }), weg: true } };
}
export const markerFuerMelder = (M, key) => (M || []).find(m => (m.art || m.ebene) === 'melder' && m.ref === key);
// Einfache eigene Symbole (24×24) für die Meldertypen; weitere Komponenten über die Kürzel der BHE-Zeichensymbole (BHE)
export const SYMBOLE = {
  ORM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M7 15c2-4 4 2 5-2s3 2 5-2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  'O/T': '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M6 10c2-3 3 1 4-1" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="12" y="19" font-size="8" text-anchor="middle" fill="currentColor">T</text>',
  T: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="10" text-anchor="middle" fill="currentColor">T</text>',
  TMM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="8" text-anchor="middle" fill="currentColor">Tmax</text>',
  TDM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="8" text-anchor="middle" fill="currentColor">ΔT</text>',
  DKM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="currentColor"/>',
  FSE: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M8 12h8M12 8v8" stroke="currentColor" stroke-width="2"/>',
  RAS: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M5 12h14" stroke="currentColor" stroke-width="2" stroke-dasharray="2 2"/>',
  LRM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M5 12h14M15 8l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  FM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M12 6c3 4-2 5 0 9 3-1 3-5 0-9z" fill="currentColor"/>',
  TM: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="8" text-anchor="middle" fill="currentColor">TM</text>',
  _: '<rect x="3" y="3" width="18" height="18" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="16" font-size="9" text-anchor="middle" fill="currentColor">?</text>'
};
// Kürzel, Bezeichnungen und Symbole nach dem Prospekt „BHE-Zeichensymbole für präventive Sicherungstechnik“ (2023),
// im Programm nachgezeichnet (24×24, Wunsch Timon 11.12.2026); die Original-Dateien des BHE sind nicht enthalten.
export const BHE_GRUPPEN = { melder: 'Brandmelder', signal: 'Signalgeber', zentrale: 'Zentralen, Busmodule', fw: 'Feuerwehrperipherie und Schalteinrichtungen', sonst: 'Steuerung und Sonstiges', zubehoer: 'Bedienfelder, Zubehör, Versorgung', rwa: 'Rauch- und Wärmeabzug',
  einbruch: 'Einbruch- und Überfallmelder', schalt: 'Schalteinrichtungen und Zutritt', gefahr: 'Gefahrenwarnmelder', video: 'Video und Netzwerk' };
export const BHE = [
  ['WMM', 'Wärmemelder, Maximal-', 'melder'], ['WMD', 'Wärmemelder, Differential-', 'melder'], ['MWM', 'Wärmemelder, Maximal-, mehrpunktförmig', 'melder'],
  ['MWD', 'Wärmemelder, Differential-, mehrpunktförmig', 'melder'], ['WLM', 'Wärmemelder, Maximal-, linienförmig', 'melder'], ['WLD', 'Wärmemelder, Differential-, linienförmig', 'melder'],
  ['ASR', 'Ansaugrauchmelder', 'melder'], ['LKM', 'Melder für Lüftungskanäle', 'melder'], ['RZ', 'Rauchmelder, zwangsbelüftet', 'melder'], ['RMO', 'Rauchmelder, optischer', 'melder'],
  ['RMI', 'Ionisations-Rauchmelder', 'melder'], ['OT', 'Multisensormelder (optisch/Wärme)', 'melder'], ['OTI', 'Multisensormelder (optisch/Wärme/Ionisation)', 'melder'],
  ['MKW', 'Multisensormelder (Kohlenmonoxid/Wärme)', 'melder'], ['OKW', 'Multisensormelder (optisch/Kohlenmonoxid/Wärme)', 'melder'], ['FMM', 'Flammenmelder, multifunktional', 'melder'],
  ['FMI', 'Flammenmelder, Infrarot', 'melder'], ['FMU', 'Flammenmelder, Ultraviolett', 'melder'], ['RLR', 'Linearer Rauchmelder (Reflektor)', 'melder'], ['RLS', 'Linearer Rauchmelder (Sender)', 'melder'],
  ['RLE', 'Linearer Rauchmelder (Empfänger)', 'melder'], ['RL', 'Linearer Rauchmelder (Sender/Empfänger)', 'melder'], ['NAM', 'Nichtautomatischer Melder (Handfeuermelder)', 'melder'],
  ['MA', 'Externe Melderanzeige', 'melder'],
  ['SA', 'Signalgeber, akustisch', 'signal'], ['SO', 'Signalgeber, optisch (Blitzleuchte)', 'signal'], ['Sr', 'Sirene', 'signal'], ['Sm', 'Summer', 'signal'], ['Ki', 'Klingel', 'signal'],
  ['BMZ', 'Brandmelderzentrale', 'zentrale'], ['EMZ', 'Einbruchmelderzentrale', 'zentrale'], ['KMZ', 'Kombinierte Melderzentrale', 'zentrale'], ['ÜG', 'Übertragungsgerät (z. B. ÜE)', 'zentrale'],
  ['STR', 'Steuermodul', 'zentrale'], ['ADR', 'Adressiermodul', 'zentrale'], ['ISM', 'Isolatormodul', 'zentrale'], ['FK', 'Funkkoppler', 'zentrale'], ['ANS', 'Anschaltmodul', 'zentrale'], ['V', 'Verteiler', 'zentrale'],
  ['FAT', 'Feuerwehranzeigetableau', 'fw'], ['FBF', 'Feuerwehrbedienfeld', 'fw'], ['FSD', 'Feuerwehrschlüsseldepot', 'fw'], ['FSE', 'Freischaltelement', 'fw'], ['SD', 'Schlüsseldepot', 'fw'],
  ['DD', 'Dienstleistungsdepot', 'fw'], ['SL', 'Schlüsselschalter', 'fw'], ['FA', 'Feuerwehraufzug', 'fw'],
  ['FLA', 'Feuerlöschanlage', 'sonst'], ['EST', 'Steuereinrichtung für Löschanlagen, elektrisch', 'sonst'], ['FSA', 'Feststellanlage', 'sonst'], ['STW', 'Strömungswächter', 'sonst'],
  ['DRS', 'Druckschalter', 'sonst'], ['THM', 'Türhaltemagnet / Türschließer (BHE: TM, hier THM wegen „Technischer Melder“)', 'sonst'], ['A', 'Aufzug', 'sonst'], ['R', 'Rettungsweg', 'sonst'],
  ['SDA', 'FSD-Adapter (Schlüsseldepot-Adapter)', 'fw'], ['FBL', 'Feuerwehr-Blitzleuchte', 'fw'], ['BL', 'Blitzleuchte', 'signal'],
  ['ZKZ', 'Zutrittskontrollzentrale', 'zentrale'], ['ÜMZ', 'Überfallmelderzentrale', 'zentrale'],
  ['ABF', 'Abgesetztes Bedienfeld', 'zubehoer'], ['AT', 'Anzeigetableau', 'zubehoer'], ['RE', 'Registriereinrichtung (z. B. Zeitschreiber)', 'zubehoer'], ['EV', 'Energieversorgung', 'zubehoer'], ['NG', 'Netzgerät', 'zubehoer'],
  ['ÜSE', 'Überspannungsableiter', 'zubehoer'], ['L', 'Lampe (z. B. bauseitige Beleuchtung)', 'zubehoer'], ['LK', 'Lichtkuppel', 'zubehoer'], ['WB', 'Wertbehältnis', 'zubehoer'], ['EX', 'Explosionsgeschützter Bereich', 'zubehoer'],
  ['RWA', 'Rauch- und Wärmeabzugszentrale', 'rwa'], ['ET', 'Entrauchungstableau', 'rwa'], ['LT', 'Lüftertaster', 'rwa'], ['M=', 'Gleichstrommotor', 'rwa'], ['M~', 'Wechselstrommotor', 'rwa'], ['BSK', 'Brandschutzklappe', 'rwa']];
// Einbruch, Zutritt, Gefahrenwarnung und Video (Einlesen aus BuildWatch), nach demselben BHE-Prospekt nachgezeichnet; Kontaktarten abgekürzt, weil der BHE dafür keine Kürzel nennt.
// Kein Kürzel darf ein Meldertyp des Programms sein (fach.js, MELDERTYPEN), sonst ändert sich dessen Symbol in der Melder-Matrix und auf Plänen – daher GWG statt GAS.
const BHE_WEITERE = {
  'IM': ['Infrarot-Bewegungsmelder', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M4 12L16 5.5M4 12l12 6.5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 2.5a13 13 0 0 1 0 19" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21" cy="7" r="1.3" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21" cy="12" r="1.3" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21" cy="17" r="1.3" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'DU': ['Dualmelder', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M4 12L16 5.5M4 12l12 6.5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 2.5a13 13 0 0 1 0 19" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.6 8.6l4.4 1-4.4 1zM23 13.4l-4.4 1 4.4 1z" fill="currentColor" stroke="none"/>'],
  'IMR': ['Infrarot-Rundummelder (360°)', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M4 12L16 5.5M4 12l12 6.5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 2.5a13 13 0 0 1 0 19" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21" cy="12" r="1.3" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'MM': ['Mikrowellen-Bewegungsmelder', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M2 12l3.4-3.6v7.2z" fill="currentColor" stroke="none"/><path d="M5 8.5C9 4 13 2.5 18 2.5c3.5 5 3.5 14 0 19C13 21.5 9 20 5 15.5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2.6 1.8"/>'],
  'UM': ['Ultraschall-Bewegungsmelder', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M4 2.5h4.5v19H4zM20 3L9.5 11M20 21L9.5 13" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'LS': ['Lichtschranke', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M1.5 8.5h7v7h-7zM15.5 8.5h7v7h-7z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 12h7" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1.4 1.2"/>'],
  'LV': ['Lichtschrankenvorhang', 'einbruch', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 6h15M4.5 10h15M4.5 14h15M4.5 18h15" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'ÖK': ['Öffnungskontakt', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><circle cx="12" cy="12" r="8" fill="currentColor" stroke="none"/>'],
  'MK': ['Magnetkontakt', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M4.5 4.5h15v15h-15z" fill="currentColor" stroke="none"/>'],
  'SK': ['Schließblechkontakt (Verschlusskontakt)', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><circle cx="12" cy="7" r="4.800000000000001" fill="currentColor" stroke="none"/><path d="M9.75 10h4.5l3.3000000000000003 10.5h-11.100000000000001z" fill="currentColor" stroke="none"/>'],
  'KK': ['Kombinierter Öffnungs-/Verschlusskontakt', 'einbruch', '<rect x="1" y="6.5" width="22" height="11" fill="#fff" stroke="currentColor" stroke-width="1.3"/><circle cx="7.5" cy="9.4" r="2.2399999999999998" fill="currentColor" stroke="none"/><path d="M6.45 10.8h2.0999999999999996l1.54 4.8999999999999995h-5.18z" fill="currentColor" stroke="none"/><path d="M14 9.5h5v5h-5z" fill="currentColor" stroke="none"/>'],
  'SPE': ['Sperrelement', 'schalt', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><circle cx="12" cy="8.35" r="3.3600000000000003" fill="currentColor" stroke="none"/><path d="M10.425 10.45h3.1500000000000004l2.3100000000000005 7.3500000000000005h-7.7700000000000005z" fill="currentColor" stroke="none"/>'],
  'VK': ['Vibrationskontaktmelder', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M3.5 1.5v21" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 12L20 3.5v17z" fill="currentColor" stroke="none"/>'],
  'PK': ['Pendelkontakt', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M12 2v13" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6.5 13h11L12 22.5z" fill="currentColor" stroke="none"/>'],
  'FZK': ['Fadenzugkontakt (BHE: FK, hier FZK wegen „Funkkoppler“)', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M1.5 12h21" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 4.5l7 7.5h-7zM12 19.5L5 12h7z" fill="currentColor" stroke="none"/>'],
  'FÜ': ['Flächenüberwachung (Folie, Draht, Alarmtapete)', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M1.5 12h3v7h4V5h3v14h4V5h3v7h4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'AM': ['Aufbruchmelder', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M12 4l8.5 16h-17z" fill="currentColor" stroke="none"/>'],
  'DM': ['Druckmelder (z. B. Trittmatte)', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M4.5 2.5h15L12 15.5z" fill="currentColor" stroke="none"/><path d="M2 15.5h20M8 16l-5.5 6M13 16l-5.5 6M18 16l-5.5 6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'GMp': ['Glasbruchmelder, passiv', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M6 2.8000000000000007V21.2M3.7 2.8000000000000007h4.6M3.7 21.2h4.6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11.75" cy="12" r="4.14" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.889999999999999 12h4.14" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'GMa': ['Glasbruchmelder, aktiv', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M6 2.8000000000000007V21.2M3.7 2.8000000000000007h4.6M3.7 21.2h4.6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11.75" cy="12" r="4.14" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.889999999999999 12h4.14" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.8 9.1l5.9 5.8M14.7 9.1l-5.9 5.8" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'GMak': ['Glasbruchmelder, akustisch', 'einbruch', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M7.5 5.2V18.8M5.8 5.2h3.4M5.8 18.8h3.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11.75" cy="12" r="3.06" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.809999999999999 12h3.06" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'KM': ['Körperschallmelder', 'einbruch', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M8 2v20" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 6l-5.5 5.5M8 11l-5.5 5.5M8 16l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12.8" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.8 12h5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'ÜM': ['Überfallmelder', 'einbruch', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'Bm': ['Bildermelder', 'einbruch', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><circle cx="12" cy="13.5" r="4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 9.5V5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'AW': ['Ausweisleser', 'schalt', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M5 6h14c4.5 4 4.5 8 0 12H5c-4.5-4-4.5-8 0-12z" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 12h15" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'AWC': ['Ausweisleser mit Codeeingabe', 'schalt', '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/><path d="M5 6h14c4.5 4 4.5 8 0 12H5c-4.5-4-4.5-8 0-12z" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 12h9" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><text x="16.5" y="15.2" font-size="9" font-weight="400" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" fill="currentColor">?</text>'],
  'SG': ['Schalteinrichtung, geistig (Code)', 'schalt', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><text x="12" y="17.5" font-size="15" font-weight="400" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" fill="currentColor">?</text>'],
  'SE': ['Schalteinrichtung mit Schlüssel, Karte oder Transponder', 'schalt', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M10.3 11.5a3.6 3.6 0 1 1 3.4 0l2.3 7.5H8z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'LSP': ['Lautsprecher (Sprachalarm)', 'signal', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 9.5h3.5l5-4v13l-5-4H5.5z" fill="currentColor" stroke="none"/><path d="M16.3 9.2a4 4 0 0 1 0 5.6M18.4 7a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>'],
  'WAM': ['Wassermelder (GWA)', 'gefahr', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M6.5 4.5h11v1.5h-1.5v6h-2.6V6h-2.8v6H8V6H6.5z" fill="currentColor" stroke="none"/><path d="M4.5 15.5c2.5-1.8 5 1.8 7.5 0s5 1.8 7.5 0M4.5 18.8c2.5-1.8 5 1.8 7.5 0s5 1.8 7.5 0" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'GWG': ['Gasmelder für brennbare Gase (GWA)', 'gefahr', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M6 4.5h10v10H6zM16 7h3v5h-3M8 14.5a3 3 0 0 0 6 0" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><text x="11" y="12.4" font-size="7.5" font-weight="400" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" fill="currentColor">G</text>'],
  'COM': ['Gasmelder für Kohlenmonoxid (GWA)', 'gefahr', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 4.5h12.5v10H4.5zM17 7h2.5v5H17M8 14.5a3 3 0 0 0 6 0" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><text x="10.8" y="12" font-size="6.5" font-weight="400" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" fill="currentColor">CO</text>'],
  'KBX': ['Kamera (Box)', 'video', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M4 5h10v7H4zM14 8.5l5-3v6z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'KBU': ['Bullet-Kamera', 'video', '<rect x="2" y="2" width="20" height="20" fill="currentColor" stroke="currentColor" stroke-width="1.3"/><path d="M4 5h10v7H4zM14.5 8.5l5-3v6z" fill="#fff" stroke="none"/>'],
  'KDO': ['Dome-Kamera (Fix-Dome)', 'video', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 4h15v6.5a7.5 7.5 0 0 1-15 0z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 7h6.5v5H7zM13.5 9.5l3.5-2v4z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>'],
  'KPT': ['Speed-Dome (PTZ)', 'video', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 4h15v5a7.5 6.5 0 0 1-15 0z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 6h6.5v4.5H7zM13.5 8.2l3.5-2v4z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><text x="16.2" y="20.8" font-size="4.6" font-weight="400" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" fill="currentColor">360°</text>'],
  'SWI': ['Switch', 'video', '<rect x="1" y="6" width="22" height="12" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M10.5 10H4.5M10.5 14.5H4.5M13 9h6M13 13h6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 10l2.6-1.3v2.6zM3 14.5l2.6-1.3v2.6zM21 9l-2.6-1.3v2.6zM21 13l-2.6-1.3v2.6z" fill="currentColor" stroke="none"/>'],
  'S19': ['Schrank 19 Zoll', 'video', '<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="1.3"/><path d="M4 4.5h9v3H4zM4 9h9v11H4z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 13h2v2H5z" fill="currentColor" stroke="none"/><text x="17.4" y="12.5" font-size="4.6" font-weight="400" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" fill="currentColor">19″</text>'],
};
/** Diese Kürzel gelten nur als gewähltes Symbol, nie über den Typ eines Geräts – sonst änderten sich vorhandene Blockschaltbilder */
export const BHE_NUR_GEWAEHLT = new Set(Object.keys(BHE_WEITERE));
BHE.push(...Object.entries(BHE_WEITERE).map(([k, [name, gruppe]]) => [k, name, gruppe]));
/** BHE-Kürzel zu den Meldertypen des Programms (für Legende und Auswahl) */
const ALIAS = { ORM: 'RMO', 'O/T': 'OT', ION: 'RMI', T: 'WMD', TDM: 'WMD', TMM: 'WMM', RAS: 'ASR', LRM: 'RL', LWM: 'WLM', FM: 'FMM', DKM: 'NAM', FSE: 'FSE' };
/** Vorgabe der Symbolordnung (Rückmeldung 13.12.2026): Brandmelder sind auch Meldertypen – die Meldertypen des Programms stehen deshalb vorn in der
 *  Gruppe „Brandmelder“ (bzw. in der BHE-Gruppe ihres Symbols, z. B. FSE bei der Feuerwehrperipherie). BHE-Symbole, die dasselbe Zeichen wie ein
 *  Meldertyp tragen (RMO = ORM …), sind ausgeblendet. → { gruppen: [{ name, kuerzel }], aus: [kürzel] } */
export function symbolStandard(meldertypen = []) {
  const hat = new Set(meldertypen.map(m => m[0])), gruppeVon = k => (BHE.find(x => x[0] === (ALIAS[k] || k)) || BHE.find(x => x[0] === k) || [0, 0, 'melder'])[2];
  return { gruppen: Object.entries(BHE_GRUPPEN).map(([g, name]) => ({ name, kuerzel: [...meldertypen.map(m => m[0]).filter(k => gruppeVon(k) === g), ...BHE.filter(x => x[2] === g && !hat.has(x[0])).map(x => x[0])] })),
    aus: [...new Set(meldertypen.map(m => ALIAS[m[0]]).filter(k => k && !hat.has(k)))] };
}
/** Ordnung aller Symbole für die Einstellungen: [{ name, werte: [[kürzel, bezeichnung, ausgeblendet]] }]. einst = gespeicherte Ordnung
 *  ({ gruppen, aus }) oder null (Vorgabe). Unbekannte Kürzel entfallen; Symbole, die in der gespeicherten Ordnung fehlen (neu im Programm),
 *  kommen in ihre Vorgabe-Gruppe. */
export function symbolOrdnung(meldertypen = [], einst = null) {
  const std = symbolStandard(meldertypen), E = einst && Array.isArray(einst.gruppen) ? einst : std, aus = new Set(E.aus || []), stdAus = new Set(std.aus), gesehen = new Set();
  const name = k => (meldertypen.find(m => m[0] === k) || BHE.find(x => x[0] === k) || [])[1];
  const G = E.gruppen.map(g => ({ name: String(g.name || '').slice(0, 60), werte: (g.kuerzel || []).filter(k => name(k) && !gesehen.has(k) && gesehen.add(k)).map(k => [k, name(k), aus.has(k)]) }));
  for (const sg of std.gruppen) for (const k of sg.kuerzel) if (!gesehen.has(k)) { let g = G.find(x => x.name === sg.name); if (!g) G.push(g = { name: sg.name, werte: [] }); g.werte.push([k, name(k), E === std ? aus.has(k) : stdAus.has(k)]); gesehen.add(k); }
  return G;
}
/** Ordnung (aus den Einstellungen bearbeitet) → Form zum Speichern */
export const symbolEinstellung = ordnung => ({ gruppen: ordnung.map(g => ({ name: g.name, kuerzel: g.werte.map(w => w[0]) })), aus: ordnung.flatMap(g => g.werte.filter(w => w[2]).map(w => w[0])) });
/** Symbole in Gruppen für Auswahllisten und das Auswahlfenster – nur die sichtbaren, leere Gruppen entfallen */
export function symbolGruppen(meldertypen = [], einst = null) {
  return symbolOrdnung(meldertypen, einst).map((g, i) => ({ id: 'g' + i, name: g.name, werte: g.werte.filter(w => !w[2]).map(([k, t]) => [k, t]) })).filter(g => g.werte.length);
}
/** Planstände (gesperrte Kopien) tragen je Plan eine fortlaufende Revisionsnummer, beginnend mit R00 (Rückmeldung 13.12.2026) */
export const planstandRevText = rev => 'R' + String(+rev || 0).padStart(2, '0');
/** nächste Revisionsnummer für einen Planstand des Plans; ältere Stände ohne Nummer zählen mit, eine vergebene Nummer wird nie wiederverwendet */
export function planstandRev(staende, planId) {
  const S_ = (staende || []).filter(s => s.kopieVon === planId);
  return Math.max(S_.length, ...S_.map(s => Number.isInteger(s.rev) ? s.rev + 1 : 0));
}
/** Reihenfolge abgelegter Planstände: neueste zuerst; gleiche Zeit (dieselbe Sekunde) nach Revision, dann Kennung – nie nach Lesereihenfolge */
export const planstandFolge = (a, b) => String(b.zeit).localeCompare(String(a.zeit)) || ((Number.isInteger(b.rev) ? b.rev : -1) - (Number.isInteger(a.rev) ? a.rev : -1)) || String(b.id || '').localeCompare(String(a.id || ''));
/** Revisionsnummer eines abgelegten Planstands; ältere ohne Nummer nach der Reihenfolge ihrer Ablage */
export function planstandRevVon(stand, staende) {
  if (Number.isInteger(stand.rev)) return stand.rev;
  return (staende || []).filter(s => s.kopieVon === stand.kopieVon).sort((a, b) => planstandFolge(b, a)).findIndex(s => s === stand || (s.id && s.id === stand.id));
}
export const bheKuerzel = typ => ALIAS[typ] || (BHE.some(x => x[0] === typ) ? typ : '');
const txt = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const S_ = 'stroke="currentColor"', K = `fill="none" ${S_} stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"`;
const R = `<rect x="2" y="2" width="20" height="20" fill="#fff" ${S_} stroke-width="1.3"/>`;
const GRUND = '<rect x="1" y="1" width="22" height="22" fill="#fff" opacity=".85"/>';
const l = d => `<path d="${d}" ${K}/>`;
const f = d => `<path d="${d}" fill="currentColor" stroke="none"/>`;
const t = (x, y, s, z = 7, w = 400) => `<text x="${x}" y="${y}" font-size="${z}" font-weight="${w}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" fill="currentColor">${s}</text>`;
/** Linie mit gefüllter Pfeilspitze am Ende */
function p(x1, y1, x2, y2, gr = 2.6, art = '') {
  const a = Math.atan2(y2 - y1, x2 - x1), c = Math.cos(a), s = Math.sin(a), bx = x2 - gr * c, by = y2 - gr * s;
  const kopf = `M${x2} ${y2}L${(bx - gr * .45 * s).toFixed(2)} ${(by + gr * .45 * c).toFixed(2)}L${(bx + gr * .45 * s).toFixed(2)} ${(by - gr * .45 * c).toFixed(2)}z`;
  const schaft = art === 'doppel' ? `<path d="M${x1 - .8 * s} ${y1 + .8 * c}L${bx - .8 * s} ${by + .8 * c}M${x1 + .8 * s} ${y1 - .8 * c}L${bx + .8 * s} ${by - .8 * c}" ${K}/>`
    : `<path d="M${x1} ${y1}L${bx} ${by}" ${K}${art === 'strich' ? ' stroke-dasharray="1.6 1"' : ''}/>`;
  return schaft + f(kopf);
}
const zacke = l('M6 14h12v5H6zM6 14l3 5 3-5 3 5 3-5');
const theta = t(6.5, 20, 'ϑ', 6);
const zwei = p(5, 6, 12, 13) + p(9, 6, 17, 14);
const welle = l('M5 7c2 0 0 3 2 3s0-3 2-3M8 10c2 0 0 3 2 3');
const ecke = f('M15 2h7v7zM2 15v7h7z');
const kasten = s => `<rect x="1" y="7" width="22" height="10" fill="#fff" ${S_} stroke-width="1.3"/>` + t(12, 14.6, s, s.length > 2 ? 6.5 : 7.5);
const raute = s => `<path d="M12 1.5L22.5 12 12 22.5 1.5 12z" fill="#fff" ${S_} stroke-width="1.3"/>` + (s ? t(12, 13.8, s, 5) : '');
const schaltschacht = `${GRUND}${l('M3 2v20M21 2v20')}<rect x="6" y="2" width="12" height="20" fill="#fff" ${S_} stroke-width="1.3"/>`;
const schluessel = l('M5 13v-2h9') + `<circle cx="16" cy="11" r="1.8" ${K}/>`;
/** Leuchte: Kreis mit Kreuz */
const leuchte = (x, y, r = 3.1) => `<circle cx="${x}" cy="${y}" r="${r}" ${K}/>` + l(`M${x - r * .7} ${y - r * .7}l${r * 1.4} ${r * 1.4}M${x + r * .7} ${y - r * .7}l${-r * 1.4} ${r * 1.4}`);
/** Symbole je BHE-Kürzel */
export const BHE_SVG = {
  WMM: R + l('M7 6v7a5 5 0 0 0 10 0v-1') + f('M5.8 5h2.4L7 6.8z'),
  WMD: R + l('M7 6v7a5 5 0 0 0 10 0V6') + f('M5.8 5h2.4L7 6.8zM15.8 5h2.4L17 6.8z'),
  MWM: R + p(6, 6.5, 17, 6.5, 2.6, 'strich') + l('M8 12v2.5a4 4 0 0 0 8 0v-1'),
  MWD: R + p(6, 6.5, 17, 6.5, 2.6, 'strich') + l('M8 11v3.5a4 4 0 0 0 8 0V11'),
  WLM: R + p(6, 6.5, 17, 6.5, 2.6, 'doppel') + l('M8 12v2.5a4 4 0 0 0 8 0v-1'),
  WLD: R + p(6, 6.5, 17, 6.5, 2.6, 'doppel') + l('M8 11v3.5a4 4 0 0 0 8 0V11'),
  ASR: R + ecke + p(5, 5, 14, 14, 3) + p(5, 9, 16, 19, 3) + l('M5 5l9 9M5 9l11 10').replace('1.3', '2'),
  LKM: R + l('M15 2l7 7M2 15l7 7') + zwei,
  RZ: R + ecke + p(6, 8, 13, 15) + p(8, 6, 16, 14) + l('M7 11l4-4M6.5 7.5l1 1'),
  RMO: R + zwei,
  RMI: R + welle + p(10, 13, 16, 18),
  OT: R + zwei + theta,
  OTI: R + welle + p(10, 7, 17, 14) + p(10, 13, 15, 17) + theta,
  MKW: R + t(16, 9, 'CO', 6) + theta,
  OKW: R + p(5, 5, 18, 18) + t(16, 9, 'CO', 6) + theta,
  FMM: R + t(12, 10, 'UV/IR', 5.5) + zacke,
  FMI: R + t(12, 10.5, 'IR', 7) + zacke,
  FMU: R + t(12, 10.5, 'UV', 7) + zacke,
  RLR: R + l('M4 11l9 10') + p(16, 4, 7, 13) + p(10, 16, 19, 7),
  RLS: R + l('M4 11l9 10') + p(7, 13, 16, 4) + p(10, 16, 19, 7) + t(6.5, 20, 'S', 6),
  RLE: R + l('M4 11l9 10') + p(16, 4, 7, 13) + p(19, 7, 10, 16) + t(6.5, 20, 'E', 6),
  RL: R + l('M4 11l9 10') + p(16, 4, 7, 13) + p(10, 16, 19, 7) + t(7, 20.5, 'SE', 4.5),
  NAM: R + `<rect x="6" y="6" width="12" height="12" fill="none" ${S_} stroke-width="1.3"/><circle cx="12" cy="12" r="2.6" ${K}/>`,
  MA: R + l('M12 4l8 16H4z') + `<circle cx="14.5" cy="16" r="2.3" ${K}/>` + l('M12.9 14.4l3.2 3.2M16.1 14.4l-3.2 3.2'),
  SA: GRUND + l('M4 9h6l8-5v16l-8-5H4z'),
  SO: GRUND + l('M8 18v-6a4 4 0 0 1 8 0v6M5 21l3-3h8l3 3zM7 5l.6 1.4M10.4 3.6l.2 1.5M13.6 3.6l-.2 1.5M17 5l-.6 1.4'),
  Sr: GRUND + l('M3 13L12 5l9 8zM9 13v7M15 13v7'),
  Sm: GRUND + l('M4 5h16a8 8 0 0 1-16 0zM9 12.6V20M15 12.6V20'),
  Ki: GRUND + l('M4 13a8 8 0 0 1 16 0zM9 13v7M15 13v7'),
  BMZ: kasten('BMZ'), EMZ: kasten('EMZ'), KMZ: kasten('KMZ'), 'ÜG': kasten('ÜG'), FSA: kasten('FSA'), FBF: kasten('FBF'),
  FLA: kasten('FLA'), FAT: kasten('FAT'), EST: kasten('EST'), 
  V: R + l('M8 6l4 12 4-12'),
  STR: raute('STR'), ADR: raute('ADR'), ANS: raute('ANS'),
  ISM: raute('') + l('M4.5 13H8l2.5-4M13.5 9L16 13h3.5'),
  FK: R + l('M2 22L22 2M13 4l-3 4h4l-3 4') + p(11, 12, 7, 17, 2.2) + f('M13 4l.6 2.6-2.4-1.2z'),
  DRS: GRUND + l('M9 5v15h13V5M15 3v7l3 2M18 12v8M14 12v8') + p(2, 13, 9, 13, 2.2),
  STW: GRUND + l('M6 3h12L6 21h12zM2 12h8'),
  SD: R + schluessel,
  DD: `<circle cx="12" cy="12" r="10.5" fill="#fff" ${S_} stroke-width="1.5"/>` + schluessel,
  SL: R + l('M10 9l2 7M14 6v2h2V6') + `<circle cx="12" cy="16.2" r="1.1" fill="currentColor"/>`,
  FA: schaltschacht + l('M12 7v13M9 6.5l3 1.5 3-1.5'),
  A: schaltschacht + `<circle cx="12" cy="6" r="1.3" fill="currentColor"/>` + l('M12 7.5v7M9 10l3 1.5 3-1.5M9 19l3-4.5 3 4.5'),
  R: `<rect x="1" y="7" width="22" height="10" fill="#fff" ${S_} stroke-width="1.3"/>` + `<circle cx="5.5" cy="9.3" r=".9" fill="currentColor"/>` + l('M5.5 10.5l-.5 2.5 2 1.5M5 13l-1.5 2M5.2 11.5l2-.5M5.2 11.5l-1.6 1') + p(9, 12, 15, 12, 2) + `<rect x="17" y="9" width="3" height="6" fill="none" ${S_} stroke-width="1.1"/>`,
  THM: GRUND + `<rect x="2" y="8" width="20" height="8" fill="#fff" ${S_} stroke-width="1.3"/>` + t(12, 14.4, 'm', 7),
  // Feuerwehrperipherie (Rückmeldung 12.12.2026): eigene Zeichnungen in Anlehnung an DIN 14034-6 / VdS 2135 (Kürzel) und IEC 60617 (Leuchte)
  FSD: R + t(12, 10.5, 'FSD', 7, 700) + `<circle cx="7" cy="16.5" r="2.4" ${K}/>` + l('M9.4 16.5H19M16 16.5v2.6M18.6 16.5v2.6'),
  FSE: R + t(12, 10.5, 'FSE', 7, 700) + `<circle cx="12" cy="15" r="2" fill="currentColor" stroke="none"/><rect x="11" y="15.5" width="2" height="4.3" fill="currentColor" stroke="none"/>`,
  SDA: R + t(12, 14.6, 'SDA', 7.5),
  BL: GRUND + `<circle cx="12" cy="14" r="6" fill="#fff" ${S_} stroke-width="1.2"/>` + l('M7.76 9.76l8.48 8.48M16.24 9.76l-8.48 8.48M12 6.5V3M6.5 8.5l-2-2M17.5 8.5l2-2'),
  FBL: R + `<circle cx="12" cy="14" r="5.2" ${K}/>` + l('M8.3 10.3l7.4 7.4M15.7 10.3l-7.4 7.4M12 7.2V4M7.4 8.6L5.6 6.8M16.6 8.6l1.8-1.8'),
  ZKZ: kasten('ZKZ'), 'ÜMZ': kasten('ÜMZ'), RWA: kasten('RWA'), ET: kasten('ET'),
  ABF: R + leuchte(8, 8) + leuchte(16, 8) + `<rect x="6" y="14" width="4.6" height="4.6" fill="currentColor" stroke="none"/><rect x="13.6" y="14" width="4.6" height="4.6" fill="currentColor" stroke="none"/>`,
  AT: R + leuchte(8, 8) + leuchte(16, 8),
  RE: R + l('M12 5v6M8.6 12.2h6.8') + f('M12 12.2L10.4 9.6h3.2z') + `<circle cx="7.6" cy="15" r="2.6" ${K}/><circle cx="16.4" cy="15" r="2.6" ${K}/>`,
  EV: R + l('M4.5 12H10M10 6.5v11M14.5 12H19.5') + `<rect x="12.2" y="8.6" width="2.3" height="6.8" fill="currentColor" stroke="none"/>`,
  NG: R + l('M2 22L22 2M4.5 7.5c1.6-2.4 3.2 2.4 4.8 0M15 19.5h5'),
  'ÜSE': R + l('M14.5 4.5l-4 6.5h4l-6 7') + f('M7.5 20l1-4.2 3.1 2.2z'),
  L: `<circle cx="12" cy="12" r="10" fill="#fff" ${S_} stroke-width="1.3"/>` + l('M5 5l14 14M19 5L5 19'),
  LK: `<circle cx="12" cy="12" r="10" fill="#fff" ${S_} stroke-width="1.3"/>` + l('M8.5 8.5l7 7M15.5 8.5l-7 7'),
  WB: R + t(12, 15.2, 'WB', 9),
  EX: `<circle cx="12" cy="12" r="10" fill="#fff" ${S_} stroke-width="1.3"/>` + t(12, 15, 'EX', 9),
  LT: R + l('M5.5 17l3-10 3 10zM12.5 7l3 10 3-10z'),
  'M=': `<circle cx="12" cy="12" r="10" fill="#fff" ${S_} stroke-width="1.3"/>` + t(12, 11.5, 'M', 9) + l('M8.5 15h7M8.5 17.5h7'),
  'M~': `<circle cx="12" cy="12" r="10" fill="#fff" ${S_} stroke-width="1.3"/>` + t(12, 11.5, 'M', 9) + l('M8 16.5c1.4-2.6 2.6 2.6 4 0s2.6 2.6 4 0'),
  BSK: R + `<rect x="5" y="8" width="14" height="8" fill="none" ${S_} stroke-width="1.1"/>` + l('M5 8l14 8M2 12h3M19 12h3'),
};
for (const [k, [, , svg]] of Object.entries(BHE_WEITERE)) BHE_SVG[k] = svg;
/** Symbole, die nur ein beschrifteter Kasten sind (im Blockschaltbild zeichnet das Programm dafür eigene Kästen) */
export const BHE_KASTEN = new Set(['BMZ', 'EMZ', 'KMZ', 'ÜG', 'FSA', 'FBF', 'FLA', 'FAT', 'EST', 'ZKZ', 'ÜMZ', 'RWA', 'ET', 'WB']);

const FORM = {
  melder: k => `<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="15.5" font-size="${k.length > 2 ? 7 : 9}" text-anchor="middle" fill="currentColor">${txt(k)}</text>`,
  signal: k => `<circle cx="12" cy="12" r="10" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="15.5" font-size="8" text-anchor="middle" fill="currentColor">${txt(k)}</text>`,
  zentrale: k => `<rect x="1" y="5" width="22" height="14" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M1 9h22" stroke="currentColor" stroke-width="1"/><text x="12" y="17" font-size="7" text-anchor="middle" fill="currentColor">${txt(k)}</text>`,
  fw: k => `<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M2 2l20 20" stroke="currentColor" stroke-width="0.8" opacity=".4"/><text x="12" y="15.5" font-size="7" text-anchor="middle" fill="currentColor" font-weight="700">${txt(k)}</text>`,
  zubehoer: k => FORM.fw(k), rwa: k => FORM.zentrale(k),
  sonst: k => `<polygon points="12,1 23,12 12,23 1,12" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="15" font-size="6.5" text-anchor="middle" fill="currentColor">${txt(k)}</text>`,
};
/** Symbol eines Meldertyps oder BHE-Kürzels: nachgezeichnetes BHE-Symbol, sonst eigenes Symbol, sonst Grundform der Gruppe */
export const symbolFuer = typ => { const k = bheKuerzel(typ); if (k && BHE_SVG[k]) return BHE_SVG[k]; if (SYMBOLE[typ]) return SYMBOLE[typ]; const b = BHE.find(x => x[0] === typ); return b ? FORM[b[2]](b[0]) : SYMBOLE._; };
