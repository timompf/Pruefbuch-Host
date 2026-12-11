// BMA Servicebuch – Marker auf Plänen (seit 1.7.0, Spec 3). Rein, ohne Imports.
// Ebenen: melder (mit Melder verknüpft: Meldegruppe/Nummer), messpunkt, notiz. Koordinaten relativ zur Seite (0…1).
// Darstellung je Marker: symbol (Symbol des Meldertyps) · ring (Ring mit Nummer) · original (Farbe des Originals, kein Statuscode).
export const ZUSATZ = [['', '–'], ['zd', 'ZD Zwischendecke'], ['zb', 'ZB Zwischenboden'], ['db', 'Doppelboden']];
export const EBENEN = { melder: 'Melder', messpunkt: 'Messpunkte', notiz: 'Notizen' };
export const DARSTELLUNG = { symbol: 'Symbol', ring: 'Ring mit Nummer', original: 'Farbe des Originals' };
const in01 = v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1;
// 1.9.0 (Spec B8): Ebenen frei je Plan als Feld eb_<id> = { id, name, farbe, art, vorgang? } (gelöscht: { weg: true }). Die drei bisherigen
// festen Ebenen (melder, messpunkt, notiz) gelten ohne Umstellung als Ebenen ihrer Art; vorhandene Marker behalten Ebene und Lage.
export const EBENENARTEN = { melder: 'Melder', messpunkt: 'Messpunkte', notiz: 'Notizen', aufgabe: 'Aufgaben', mangel: 'Mängel', datei: 'Fotos/Dokumente', frei: 'Freie Markierung' };
export const FARBE = { melder: '#c62828', messpunkt: '#1565c0', notiz: '#6d4c41', aufgabe: '#2e7d32', mangel: '#ef6c00', datei: '#6a1b9a', frei: '#37474f' };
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
  if (BEZUG[art] && !m.ref) throw new Error(BEZUG[art]);
  if (art === 'frei' && !String(m.notiz || '').trim()) throw new Error('Bitte einen Text für die Markierung eingeben.');
  if (!m.plan) throw new Error('Plan fehlt.');
  const form = FORMEN.includes(m.form) ? m.form : 'punkt';
  if (form !== 'punkt' && !(Array.isArray(m.pkt) && m.pkt.length >= 2 && m.pkt.every(q => Array.isArray(q) && in01(q[0]) && in01(q[1])))) throw new Error('Linien und Flächen brauchen mindestens zwei Punkte auf dem Plan.');
  const o = { plan: m.plan, seite: +m.seite || 1, x: Math.round(m.x * 1e5) / 1e5, y: Math.round(m.y * 1e5) / 1e5, ebene: m.ebene, art, form, darstellung: DARSTELLUNG[m.darstellung] ? m.darstellung : 'symbol', ...(form !== 'punkt' ? { pkt: m.pkt } : {}) };
  for (const k of ['ref', 'typ', 'zusatz', 'notiz', 'farbe', 'von', 'nr', 'anlage', 'symbol']) if (m[k] != null && m[k] !== '') o[k] = m[k];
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
// Kürzel und Bezeichnungen nach dem Prospekt „BHE-Zeichensymbole für präventive Sicherungstechnik“ (2023). Die Darstellung ist eigen
// (Grundform je Gruppe mit Kürzel); die Original-Symbole sind lizenzpflichtig (BHE) und nicht enthalten.
export const BHE_GRUPPEN = { melder: 'Brandmelder', signal: 'Signalgeber', zentrale: 'Zentralen, Busmodule', fw: 'Feuerwehrperipherie und Schalteinrichtungen', sonst: 'Steuerung und Sonstiges' };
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
  ['DRS', 'Druckschalter', 'sonst'], ['THM', 'Türhaltemagnet / Türschließer (BHE: TM, hier THM wegen „Technischer Melder“)', 'sonst'], ['A', 'Aufzug', 'sonst'], ['R', 'Rettungsweg', 'sonst']];
/** BHE-Kürzel zu den Meldertypen des Programms (für Legende und Auswahl) */
const ALIAS = { ORM: 'RMO', 'O/T': 'OT', ION: 'RMI', T: 'WMD', TDM: 'WMD', TMM: 'WMM', RAS: 'ASR', LRM: 'RL', LWM: 'WLM', FM: 'FMM', DKM: 'NAM', FSE: 'FSE' };
export const bheKuerzel = typ => ALIAS[typ] || (BHE.some(x => x[0] === typ) ? typ : '');
const txt = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FORM = {
  melder: k => `<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="15.5" font-size="${k.length > 2 ? 7 : 9}" text-anchor="middle" fill="currentColor">${txt(k)}</text>`,
  signal: k => `<circle cx="12" cy="12" r="10" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="15.5" font-size="8" text-anchor="middle" fill="currentColor">${txt(k)}</text>`,
  zentrale: k => `<rect x="1" y="5" width="22" height="14" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M1 9h22" stroke="currentColor" stroke-width="1"/><text x="12" y="17" font-size="7" text-anchor="middle" fill="currentColor">${txt(k)}</text>`,
  fw: k => `<rect x="2" y="2" width="20" height="20" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M2 2l20 20" stroke="currentColor" stroke-width="0.8" opacity=".4"/><text x="12" y="15.5" font-size="7" text-anchor="middle" fill="currentColor" font-weight="700">${txt(k)}</text>`,
  sonst: k => `<polygon points="12,1 23,12 12,23 1,12" fill="#fff" stroke="currentColor" stroke-width="2"/><text x="12" y="15" font-size="6.5" text-anchor="middle" fill="currentColor">${txt(k)}</text>`,
};
export const symbolFuer = typ => { if (SYMBOLE[typ]) return SYMBOLE[typ]; const b = BHE.find(x => x[0] === typ); return b ? FORM[b[2]](b[0]) : SYMBOLE._; };
