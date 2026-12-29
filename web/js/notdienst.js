// BMA Servicebuch – Notdienst: Rechenregeln (27.12.2026, Entwurf 2026-12-27-notdienstkalender-design.md), rein (nur der Namensschlüssel kommt aus personen.js). Test: tests/notdienst_test.mjs.
// Grundplan (Datensätze `notdienst`) und Wechsel (`notdiensttausch`) ergeben zusammen den wirksamen Dienst. Gegenstück am Server: lib/notdienst.py (gemeinsame Fälle).
// Zeiten sind Ortszeiten „JJJJ-MM-TTThh:mm“: Vergleiche als Text, gerechnet wird mit Kalendertagen (so verschiebt die Zeitumstellung nichts).

import { schluessel } from './personen.js';

const p2 = n => String(n).padStart(2, '0');
const zuUtc = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const ausUtc = ms => { const x = new Date(ms); return `${x.getUTCFullYear()}-${p2(x.getUTCMonth() + 1)}-${p2(x.getUTCDate())}`; };
/** Datum n Tage später (JJJJ-MM-TT) */
export const plusTage = (d, n) => ausUtc(zuUtc(d) + n * 86400000);
/** Wochentag 1 = Montag … 7 = Sonntag */
export const wochentag = d => new Date(zuUtc(d)).getUTCDay() || 7;
export const TAGE = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const TAGE_KURZ = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export function kw(d) { const m = zuUtc(d) + (4 - wochentag(d)) * 86400000, j = new Date(m).getUTCFullYear(); return Math.floor((m - Date.UTC(j, 0, 1)) / 604800000) + 1; }
const UHR = /^([01]\d|2[0-3]):[0-5]\d$/;
export const uhrOk = u => typeof u === 'string' && UHR.test(u);
export const datumOk = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && ausUtc(zuUtc(d)) === d;
/** Gültiger Zeitpunkt „JJJJ-MM-TTThh:mm“? */
export const zeitOk = z => typeof z === 'string' && z.length === 16 && z[10] === 'T' && datumOk(z.slice(0, 10)) && uhrOk(z.slice(11));

// ---------- Einstellung
export const LAENDER = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern',
  NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
const MO_DO = { von: '08:00', bis: '17:00' };
export const VORGABE = { startTag: 5, startZeit: '14:00', endeTag: 5, endeZeit: '08:00', vorlauf: 14, kurz: 1, land: 'NI',
  zeiten: { 1: MO_DO, 2: MO_DO, 3: MO_DO, 4: MO_DO, 5: { von: '08:00', bis: '14:00' }, 6: null, 7: null } };
/** Einstellung `notdienst` mit Vorgaben: je Angabe ein Feld; az_<Wochentag> = {von, bis} (beide leer = keine Arbeitszeit), ft_<JJJJMMTT> = {datum, name} */
export function einstellung(e) {
  e = e || {};
  const tag = (k) => Number.isInteger(e[k]) && e[k] >= 1 && e[k] <= 7 ? e[k] : VORGABE[k], uhr = k => uhrOk(e[k]) ? e[k] : VORGABE[k];
  const tage = k => Number.isInteger(e[k]) && e[k] >= 0 && e[k] <= 90 ? e[k] : VORGABE[k], zeiten = {}, eigene = {};
  for (let i = 1; i <= 7; i++) {
    const a = e['az_' + i], std = VORGABE.zeiten[i];
    zeiten[i] = a && a.von === '' && a.bis === '' ? null : a && uhrOk(a.von) && uhrOk(a.bis) && a.von < a.bis ? { von: a.von, bis: a.bis } : std && { ...std };
  }
  for (const [k, v] of Object.entries(e)) if (k.startsWith('ft_') && v && datumOk(v.datum)) eigene[v.datum] = String(v.name || 'Feiertag');
  return { startTag: tag('startTag'), startZeit: uhr('startZeit'), endeTag: tag('endeTag'), endeZeit: uhr('endeZeit'), vorlauf: tage('vorlauf'), kurz: tage('kurz'), land: e.land in LAENDER ? e.land : VORGABE.land, zeiten, eigene };
}

// ---------- Feiertage
/** Ostersonntag (gregorianisch, Verfahren nach Gauß/Butcher) */
function ostern(j) {
  const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433), monat = Math.floor((h + l - 7 * m + 90) / 25), tag = (h + l - 7 * m + 33 * monat + 19) % 32;
  return `${j}-${p2(monat)}-${p2(tag)}`;
}
/** Gesetzliche Feiertage eines Jahres im Bundesland, dazu eigene → {Datum: Name}, nach Datum. Regionale Feiertage (z. B. Mariä Himmelfahrt in Teilen Bayerns) trägt man als eigene ein. */
export function feiertage(jahr, land = 'NI', eigene = {}) {
  const O = ostern(jahr), F = {}, in_ = (...l) => l.includes(land), fest = (md, n) => { F[`${jahr}-${md}`] = n; }, ab = (n, name) => { F[plusTage(O, n)] = name; };
  fest('01-01', 'Neujahr'); ab(-2, 'Karfreitag'); ab(1, 'Ostermontag'); fest('05-01', 'Tag der Arbeit'); ab(39, 'Christi Himmelfahrt'); ab(50, 'Pfingstmontag');
  fest('10-03', 'Tag der Deutschen Einheit'); fest('12-25', '1. Weihnachtstag'); fest('12-26', '2. Weihnachtstag');
  if (in_('BW', 'BY', 'ST')) fest('01-06', 'Heilige Drei Könige');
  if (in_('BE') || (in_('MV') && jahr >= 2023)) fest('03-08', 'Internationaler Frauentag');
  if (in_('BB')) { ab(0, 'Ostersonntag'); ab(49, 'Pfingstsonntag'); }
  if (in_('BW', 'BY', 'HE', 'NW', 'RP', 'SL')) ab(60, 'Fronleichnam');
  if (in_('SL')) fest('08-15', 'Mariä Himmelfahrt');
  if (in_('TH')) fest('09-20', 'Weltkindertag');
  if (in_('BB', 'MV', 'SN', 'ST', 'TH', 'HB', 'HH', 'NI', 'SH')) fest('10-31', 'Reformationstag');
  if (in_('BW', 'BY', 'NW', 'RP', 'SL')) fest('11-01', 'Allerheiligen');
  if (in_('SN')) { const d = `${jahr}-11-22`; F[plusTage(d, -(((wochentag(d) - 3 + 7) % 7)))] = 'Buß- und Bettag'; }      // Mittwoch vor dem 23. November
  for (const [d, n] of Object.entries(eigene)) if (d.startsWith(jahr + '-')) F[d] = n;
  return Object.fromEntries(Object.entries(F).sort((x, y) => (x[0] < y[0] ? -1 : 1)));
}
const FT = new Map();
/** Name des Feiertags oder '' */
export function feiertag(d, E) {
  const s = `${d.slice(0, 4)}|${E.land}|${JSON.stringify(E.eigene)}`;
  if (!FT.has(s)) { if (FT.size > 60) FT.clear(); FT.set(s, feiertage(+d.slice(0, 4), E.land, E.eigene)); }
  return FT.get(s)[d] || '';
}
/** Arbeitszeit an diesem Tag: {von, bis} oder null (keine, z. B. Wochenende oder Feiertag) */
export const arbeitszeit = (d, E) => feiertag(d, E) ? null : E.zeiten[wochentag(d)];

// ---------- wirksamer Dienst
/** Konto zu einem Techniker ohne eingetragenes Konto (29.12.2026): das eine Konto, zu dem sein Name oder eine seiner Schreibweisen gehört, sonst ''.
 *  Ohne diese Zuordnung zählte ein importierter Techniker neben seinem gleichnamigen Konto als zweiter Mensch. Wie konto_nach_name in lib/notdienst.py. */
function kontoNachName(personen, konten) {
  const namen = p => [p.name, ...(Array.isArray(p.aliase) ? p.aliase : [])].map(schluessel).filter(Boolean), J = new Map();
  const dazu = (k, id) => { if (k) J.set(k, (J.get(k) || new Set()).add(id)); };
  const fest = (personen || []).filter(p => p.konto && !p.zusammengefuehrt), vergeben = new Map();
  for (const p of fest) for (const k of namen(p)) { dazu(k, p.konto); vergeben.set(k, p.konto); }
  for (const k of konten || []) { const s = schluessel(k?.name); if (!vergeben.has(s)) dazu(s, k.id); }      // Der Name gehört schon jemand anderem: Dann zählt die eingetragene Zuordnung
  return p => { if (!konten) return ''; const T = new Set(namen(p).flatMap(k => [...(J.get(k) || [])])); return T.size === 1 ? [...T][0] : ''; };
}
/** Kennung vereinheitlichen: zusammengeführten Personen folgen, dann das Konto der Person. So bleibt ein Dienst bei seinem Techniker, auch wenn der später
 *  zusammengeführt wird oder ein Konto bekommt. Ist kein Konto eingetragen, gilt das gleichnamige (kontoNachName). Die Funktion trägt `namen` (einheitliche Kennung → Name). */
export function kanon(personen, konten = null) {
  const P = new Map((personen || []).filter(Boolean).map(p => [p.id, p])), namen = {}, zu = kontoNachName([...P.values()], konten);
  const f = id => { const da = new Set(); let p = P.get(id); while (p && p.zusammengefuehrt && P.has(p.zusammengefuehrt) && !da.has(p.id)) { da.add(p.id); p = P.get(p.zusammengefuehrt); } return p ? p.konto || zu(p) || p.id : id; };
  for (const p of P.values()) if (!p.zusammengefuehrt && p.name) namen[p.konto || zu(p) || p.id] = p.name;
  for (const k of konten || []) if (k?.name) namen[k.id] = k.name;
  f.namen = namen; return f;
}
const nachVon = (a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : 0);
/** Angenommene Wechsel in der Reihenfolge der Zusage; ohne Zeit des Servers (noch nicht bestätigt) zuletzt */
export const gueltigeWechsel = W => (W || []).filter(w => w && w.stand === 'angenommen').sort((a, b) => { const x = a.entschieden || '~', y = b.entschieden || '~'; return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : 1; });
/** Wirksamer Dienst: Grundplan, darüber die Wechsel → [{von, bis, person, name, dienst, wechsel: [id …]}] nach Beginn */
export function wirksam(dienste, wechsel, K = x => x) {
  const N = K.namen || {};
  let L = (dienste || []).filter(d => zeitOk(d.von) && zeitOk(d.bis) && d.von < d.bis).map(d => { const p = K(d.person); return { von: d.von, bis: d.bis, person: p, name: N[p] || d.name || p, dienst: d.id, wechsel: [] }; }).sort(nachVon);
  for (const w of gueltigeWechsel(wechsel)) {
    if (!(w.teile || []).every(t => haelt(L, K(t.ab), t.von, t.bis))) continue;      // ein Tausch gilt nur ganz: Wurde der Plan danach geändert, zählt er nicht mehr
    for (const t of w.teile || []) {
      const ab = K(t.ab), an = K(t.an), neu = [];
      for (const s of L) {
        if (s.person !== ab || s.bis <= t.von || s.von >= t.bis) { neu.push(s); continue; }
        const v = s.von > t.von ? s.von : t.von, b = s.bis < t.bis ? s.bis : t.bis;
        if (s.von < v) neu.push({ ...s, bis: v });
        neu.push({ ...s, von: v, bis: b, person: an, name: N[an] || w.namen?.[t.an] || an, wechsel: [...s.wechsel, w.id] });
        if (b < s.bis) neu.push({ ...s, von: b });
      }
      L = neu.sort(nachVon);
    }
  }
  const out = [];
  for (const s of L.sort(nachVon)) {
    const l = out.at(-1);
    if (l && l.dienst === s.dienst && l.person === s.person && l.bis === s.von) { l.bis = s.bis; l.wechsel = [...new Set([...l.wechsel, ...s.wechsel])]; } else out.push({ ...s, wechsel: [...s.wechsel] });
  }
  return out;
}
/** Hat diese Person den ganzen Zeitraum lückenlos Dienst? */
export function haelt(W, person, von, bis) {
  if (!(von < bis)) return false;
  let z = von;
  for (const s of W) if (s.person === person && s.von <= z && s.bis > z) { z = s.bis; if (z >= bis) return true; }
  return false;
}
/** Erster Dienst des Grundplans, der den Zeitraum berührt (außer `ausser`), oder null */
export const ueberschneidet = (dienste, von, bis, ausser = '') => [...(dienste || [])].sort(nachVon).find(d => d.id !== ausser && d.von < bis && d.bis > von) || null;

/** Dienstzeiten: wirksamer Dienst ohne die Arbeitszeiten; an Feiertagen zählt der ganze Tag. Endet ein Dienst am Übergabetag vor dem üblichen Beginn,
 *  bleibt der bisherige Diensthabende bis dahin zuständig (Karfreitag 08:00–14:00) – höchstens bis der nächste Dienst beginnt. */
export function dienstzeiten(W, E) {
  const out = [];
  W.forEach((s, i) => {
    let ende = s.bis; const tag = ende.slice(0, 10), nach = W.slice(i + 1).find(x => x.von >= s.bis);
    if (wochentag(tag) === E.startTag && ende.slice(11) < E.startZeit) { ende = `${tag}T${E.startZeit}`; if (nach && nach.von < ende) ende = nach.von; }
    const neu = (von, bis) => { const v = von > s.von ? von : s.von, b = bis < ende ? bis : ende; if (v >= b) return; const l = out.at(-1); if (l && l.bis === v && l.dienst === s.dienst && l.person === s.person) l.bis = b; else out.push({ ...s, von: v, bis: b }); };
    for (let d = s.von.slice(0, 10); `${d}T00:00` < ende; d = plusTage(d, 1)) {
      const a = arbeitszeit(d, E), morgen = `${plusTage(d, 1)}T00:00`;
      if (!a) neu(`${d}T00:00`, morgen); else { neu(`${d}T00:00`, `${d}T${a.von}`); neu(`${d}T${a.bis}`, morgen); }
    }
  });
  return out;
}
/** Ein Tag im Kalender: teile = Dienstzeiten des Tages mit Uhrzeit (ab, bisUhr; Tagesende = 24:00), haupt = wer am Ende des Tages Dienst hat */
export function tagInfo(Z, d) {
  const a = `${d}T00:00`, b = `${plusTage(d, 1)}T00:00`;
  const teile = Z.filter(s => s.von < b && s.bis > a).map(s => ({ ...s, ab: s.von <= a ? '00:00' : s.von.slice(11), bisUhr: s.bis >= b ? '24:00' : s.bis.slice(11) }));
  return { haupt: teile.at(-1) || null, teile };
}

// ---------- übliche Dauer, Vorplanen
/** Übliche Schicht, die am angegebenen Datum beginnt */
export const schicht = (d, E) => ({ von: `${d}T${E.startZeit}`, bis: `${plusTage(d, ((E.endeTag - wochentag(d) + 7) % 7) || 7)}T${E.endeZeit}` });
/** Übliche Schicht, in deren Woche der Zeitpunkt liegt (Beginn höchstens der Zeitpunkt) */
export function schichtZu(z, E) { const d = z.slice(0, 10), n = (wochentag(d) - E.startTag + 7) % 7, s = schicht(plusTage(d, -n), E); return s.von <= z ? s : schicht(plusTage(d, -n - 7), E); }
/** Alle üblichen Schichten, die zwischen den Tagen ab und bis (einschließlich) beginnen */
export function wochen(ab, bis, E) { const L = []; for (let d = plusTage(ab, (E.startTag - wochentag(ab) + 7) % 7); d <= bis; d = plusTage(d, 7)) L.push(schicht(d, E)); return L; }
/** Vorplanen: freie Wochen reihum besetzen; belegte bleiben, wie sie sind, und zählen in `belegt` */
export function vorplanen(dienste, ab, bis, reihe, E) {
  const neu = []; let belegt = 0;
  for (const s of wochen(ab, bis, E)) { if (ueberschneidet(dienste, s.von, s.bis)) belegt++; else if (reihe.length && !(neu.at(-1)?.bis > s.von)) neu.push({ ...s, person: reihe[neu.length % reihe.length] }); }
  return { neu, belegt };
}
/** Mögliche Übergabezeiten in einem Zeitraum: Beginn, jeder Tag zur üblichen Ende-Uhrzeit, Ende */
export function grenzen(s, E) {
  const L = [s.von];
  for (let d = s.von.slice(0, 10); `${d}T${E.endeZeit}` < s.bis; d = plusTage(d, 1)) if (`${d}T${E.endeZeit}` > s.von) L.push(`${d}T${E.endeZeit}`);
  return [...L, s.bis];
}
/** Die Tage zwischen den Übergabezeiten G zum Antippen → [{von, bis, text}]; beginnt ein Tag zweimal, steht die Uhrzeit dabei */
export function tageVon(G) {
  const T = G.slice(0, -1).map((von, i) => ({ von, bis: G[i + 1] })), zwei = d => T.filter(x => x.von.slice(0, 10) === d).length > 1;
  return T.map(x => ({ ...x, text: tagText(x.von, false) + (zwei(x.von.slice(0, 10)) ? ' ' + x.von.slice(11) : '') }));
}
/** Tag i antippen: außerhalb erweitert er den Zeitraum, am Rand wählt er ab, in der Mitte wird er das neue Ende → {von, bis}, leer = nichts gewählt */
export function tagKlick(G, von, bis, i) {
  const T = tageVon(G); if (!von) return { von: T[i].von, bis: T[i].bis };
  const a = T.findIndex(x => x.bis > von), b = T.findLastIndex(x => x.von < bis);
  if (i < a) return { von: T[i].von, bis };
  if (i > b) return { von, bis: T[i].bis };
  if (a === b) return { von: '', bis: '' };
  return i === a ? { von: T[a + 1].von, bis } : { von, bis: T[i === b ? b - 1 : i].bis };
}

// ---------- Hinweise
/** Laufender oder nächster Dienst einer Person, sonst null */
export const naechster = (W, person, jetzt) => W.find(s => s.person === person && s.bis > jetzt) || null;
/** Unterschied zweier Listen eigener Dienste (nur, was noch nicht vorbei ist) */
export function aenderungen(alt, neu, jetzt) {
  const k = s => `${s.von}|${s.bis}`, offen = L => (L || []).filter(s => s.bis > jetzt).map(s => ({ von: s.von, bis: s.bis })), a = offen(alt), n = offen(neu), A = new Set(a.map(k)), N = new Set(n.map(k));
  return { neu: n.filter(s => !A.has(k(s))), weg: a.filter(s => !N.has(k(s))) };
}
const tagText = (z, jahr) => `${TAGE_KURZ[wochentag(z.slice(0, 10))]} ${z.slice(8, 10)}.${z.slice(5, 7)}.${jahr ? z.slice(0, 4) : ''}`;
/** „Fr 15.01. bis Fr 22.01.2027“: nur Wochentag und Datum; mit Einstellung E steht eine Uhrzeit dabei, wenn sie von den üblichen Übergaben abweicht */
export function spanne(von, bis, E = null) {
  const uhr = z => E && ![E.startZeit, E.endeZeit].includes(z.slice(11)) ? ' ' + z.slice(11) : '';
  return `${tagText(von, von.slice(0, 4) !== bis.slice(0, 4))}${uhr(von)} bis ${tagText(bis, true)}${uhr(bis)}`;
}
/** Ein Tag: „Fr 15.01.“ */
export const tag = z => tagText(z, false);
/** Erinnerungen am Gerät (Android-App): um 09:00 Uhr, so viele Tage vorher wie eingestellt; 0 = keine */
export function erinnerungen(W, person, E, jetzt) {
  const L = [];
  for (const s of W) if (s.person === person) for (const n of new Set([E.vorlauf, E.kurz])) {
    const zeit = `${plusTage(s.von.slice(0, 10), -n)}T09:00`;
    if (n > 0 && zeit > jetzt) L.push({ zeit, titel: n === 1 ? 'Morgen beginnt dein Notdienst' : `Notdienst in ${n} Tagen`, text: `${tagText(s.von, true)} bis ${tagText(s.bis, true)}` });
  }
  return L.sort((a, b) => (a.zeit < b.zeit ? -1 : 1));
}
/** Zeitpunkt, bis zu dem eine Anfrage beantwortet werden kann: Beginn des früheren Zeitraums */
export const ablauf = w => (w.teile || []).map(t => t.von).sort()[0] || '';
