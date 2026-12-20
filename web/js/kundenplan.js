// BMA Servicebuch – Kundenliste (Wartungsplan) einlesen: reine Planungslogik ohne Oberfläche (auch in Node testbar).
// Grundlage: Kundenimport des Service Assistant (v63–v73) und „Kundenübersicht abgleichen“ des BMA Prüfbuchs (Servex-Kundenliste):
//   Wt-Intervall in Monaten, Zeiten in Minuten (wählbar), Techniker als „NACHNAME VORNAME“, zweite Spalte „Typ“ = Typ der Zentrale,
//   mehrere Anlagentypen in einer Zelle, ähnliche Schreibweisen, gleiche Kunden-Nr. bei verschiedenen Namen, Abgleich mit dem Bestand.
// Seit 1.6.0: Kundenerkennung nach Tabelle 4.3 der Spec (abgleich.js) mit Klärungsfällen; vorhandene Anschriften werden nie geändert.
// Anlagenerkennung nach Tabelle 4.4 (anlagenabgleich.js); doppelte Anlagennummern werden zur Rückfrage (P.rueckfragen), nie zusammengeführt.
import { nameSchluessel, nameVergleich, adresse, adrVergleich as adrVergleichN, anrKern, bezVergleich } from './abgleich.js';
import { anlagenErkennen, anrRein, datenFp, datenWiderspruch, zeilenFp } from './anlagenabgleich.js';
import { OHNE_VERTRAG, mitVertrag } from './vertrag.js';
import { inhalt as klInhalt } from './importaenderungen.js';
// Stammdaten 1.8.0: Objekte mit mehreren Kunden (db.objekte[].kunden; Altform kunde), Vertragskunde an der Anlage (a.kunde)
const oKunden = o => (Array.isArray(o?.kunden) && o.kunden.length ? o.kunden : o?.kunde ? [o.kunde] : []);
const oHat = (o, kid) => !!kid && oKunden(o).includes(kid);

export const MAX_ZEILEN = 5000;
export const MAX_AEHNLICH = 5;   // höchstens so viele ähnliche Namen je Meldung, dahinter „und n weitere“
const UML = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
export const norm = h => UML(h).replace(/[^0-9a-z]/g, '');
export const txt = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const ganzText = v => { const t = txt(v); return /^\d+[.,]0+$/.test(t) ? t.replace(/[.,]0+$/, '') : t; };   // Excel: 10001.0 → 10001

export const KOPF = {   // Feld: Überschriften (normalisiert)
  kz: ['kunde', 'kuerzel', 'kundenkuerzel', 'kdkuerzel', 'suchname', 'matchcode'],
  name: ['kdname', 'kundenname', 'name', 'firma', 'kundenbezeichnung'],
  ortplz: ['ortplz', 'plzort', 'kdort', 'kundenort', 'kdplzort', 'kundenplzort'],
  plz: ['plz', 'kdplz', 'postleitzahl', 'kundenplz'],
  ort: ['ort', 'stadt'],
  str: ['strasse', 'kdstrasse', 'kundenstrasse', 'strassehausnummer', 'strassenr'],
  nr: ['kundennr', 'kundennummer', 'kdnr', 'knr', 'debitor', 'debitornr', 'debitorennummer'],
  fz: ['zone', 'fahrzone'],
  wint: ['wtintervall', 'wartungsintervall', 'intervall', 'wintervall', 'intervallmonate', 'intervallinmonaten'],
  wpj: ['wartungenprojahr', 'wartungenjahr', 'anzahlwartungen', 'wartungen'],
  aart: ['anlagenart', 'art', 'anlagentyp'],
  bez: ['adname', 'anlagenname', 'objektname', 'objekt', 'bezeichnung', 'anlage', 'objektanlage', 'liegenschaft'],
  sstr: ['standortstr', 'standortstrasse', 'objektstrasse', 'anlagenstrasse', 'objektstr'],
  sort: ['standortort', 'objektort', 'anlagenort', 'standortplzort', 'objektplzort'],
  splz: ['standortplz', 'objektplz'],
  tech: ['techniker', 'zustaendigertechniker', 'technikerzustaendig', 'servicetechniker', 'zustaendig'],
  wtyp: ['vertrag', 'wartungstyp', 'wartungsvertrag', 'vertragsart', 'instandhaltungsvertrag'],
  wzj: ['zeitprojahr', 'wartungszeitprojahr', 'zeitjahr', 'zeit', 'geszeit', 'gesamtzeit'],
  wz: ['zeitprowartung', 'wartungszeit', 'zeitwartung', 'zeitjewartung'],
  anr: ['anlagennummer', 'anlagennr', 'anlnr'],
  her: ['fabrikat', 'hersteller'],
  typ: ['zentralentyp', 'typderzentrale', 'modell'],
  ap: ['ansprechpartner', 'kontakt', 'kontaktperson'],
  aptel: ['telefon', 'tel', 'telefonnummer'],
  apmail: ['email', 'mail', 'emailadresse'],
};
export const NAMEN = { kz: 'Kunde (Kürzel)', name: 'KdName', ortplz: 'Ort/PLZ', plz: 'PLZ', ort: 'Ort', str: 'Straße', nr: 'Kunden-Nr.', fz: 'Zone', wint: 'Wt-Intervall (Monate)', wpj: 'Wartungen pro Jahr',
  aart: 'Typ (Anlagenart)', bez: 'AdName (Objekt)', sstr: 'Standort-Str.', sort: 'Standort-Ort', splz: 'Standort-PLZ', tech: 'Techniker', wtyp: 'Vertrag', wzj: 'Zeit pro Jahr', wz: 'Zeit pro Wartung',
  anr: 'Anlagennummer', her: 'Fabrikat', typ: 'Typ (der Zentrale)', ap: 'Ansprechpartner', aptel: 'Telefon', apmail: 'E-Mail' };
export const FELDER_EDIT = ['name', 'kz', 'nr', 'str', 'ortplz', 'bez', 'aart', 'sstr', 'sort', 'anr', 'her', 'typ', 'tech', 'wtyp', 'wint', 'wpj', 'fz', 'wzj', 'wz'];
const RECHTSFORM = new Set(['gmbh', 'mbh', 'ag', 'kg', 'ohg', 'ug', 'co', 'eg', 'ev', 'gbr', 'se', 'inc', 'ltd', 'haftungsbeschraenkt', 'und', 'u', 'e', 'v', 'kgaa', 'cokg']);
export const SOLL_AUS = { 1: [false, false, false, true], 2: [false, true, false, true], 3: [true, true, true, false], 4: [true, true, true, true] };   // wie im BMA Prüfbuch
/** Spec 4.6: gekündigt = „Kein Wartungsvertrag“; „mit Vertrag“ = nicht „Kein Wartungsvertrag“ und nicht ehemalig, leer zählt mit (vertrag.js, wie F.mitVertrag) */
export { OHNE_VERTRAG };
const NR_OK = /^[\w\-./ ]{1,20}$/u;   // plausible Kunden-Nr.: Buchstaben, Ziffern, - . /, höchstens 20 Zeichen
const qText = s => (s || []).map((x, i) => x ? 'Q' + (i + 1) : '').filter(Boolean).join(' ') || 'keine';

/** Schlüssel für ähnliche Schreibweisen: ohne Groß-/Kleinschreibung, Umlaute, Satzzeichen und Rechtsformen */
export const nkey = n => (UML(n).replace(/&/g, ' und ').replace(/\./g, '').match(/[a-z0-9]+/g) || []).filter(w => !RECHTSFORM.has(w)).join('');
function aehnlichkeit(a, b) {   // 1 − Editierabstand / Länge
  if (a === b) return 1;
  const m = a.length, n = b.length; if (!m || !n) return 0;
  let v = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const w = [i]; for (let j = 1; j <= n; j++) w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = w; }
  return 1 - v[n] / Math.max(m, n);
}
export const aehnlichJa = (a, b) => !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 5 && Math.abs(a.length - b.length) <= 4 && aehnlichkeit(a, b) >= 0.9));
/**
 * Alle Paare [i, j] (i < j, Reihenfolge wie die verschachtelte Schleife) mit aehnlichJa(keys[i], keys[j]), ohne Paare, bei denen beide `ohne[i]` sind.
 * Gleiches Ergebnis wie der Vergleich jedes Paares, aber ohne quadratischen Editierabstand: nur Schlüssel ähnlicher Länge werden betrachtet
 * (Längenunterschied und Zeichenhäufigkeit sind untere Schranken des Editierabstands); erst danach entscheidet aehnlichJa.
 */
export function aehnlichePaare(keys, ohne = []) {
  const n = keys.length, len = keys.map(k => k.length), ord = [...keys.keys()].sort((a, b) => len[a] - len[b] || a - b), out = [];
  const hist = keys.map(k => { const h = new Int16Array(37); for (let i = 0; i < k.length; i++) { const c = k.charCodeAt(i); h[c >= 97 && c <= 122 ? c - 87 : c >= 48 && c <= 57 ? c - 48 : 36]++; } return h; });
  const abstand = (a, b, grenze) => { let p = 0, m = 0; for (let i = 0; i < 37; i++) { const d = a[i] - b[i]; if (d > 0) { if ((p += d) > grenze) return false; } else if ((m -= d) > grenze) return false; } return true; };
  for (let x = 0; x < n; x++) {
    const i = ord[x], li = len[i]; if (!li) continue;
    for (let y = x + 1; y < n; y++) {
      const j = ord[y], lj = len[j];
      if (lj - li > Math.min(4, 0.1 * lj + 1e-9)) break;   // lj ≥ li: Längenunterschied ≤ Editierabstand ≤ 10 % der längeren (wächst mit lj nicht mehr zurück)
      if (ohne[i] && ohne[j]) continue;
      if (keys[i] !== keys[j] && (li < 5 || !abstand(hist[i], hist[j], 0.1 * lj + 1e-9))) continue;
      if (aehnlichJa(keys[i], keys[j])) out.push(i < j ? [i, j] : [j, i]);
    }
  }
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

/** „PLZ Ort“ tolerant zerlegen → [plz, ort, art] mit art '' (korrekt), korr, vier (führende Null fehlte), nurplz, unklar */
export function plzOrt(o) {
  o = txt(o); if (!o) return ['', '', ''];
  let m = o.match(/^(?:[A-Za-z]{1,2}\s*-\s*)?(\d{5})\s*[,;]?\s*(\D.*)$/);
  if (m) return [m[1], txt(m[2]), o === `${m[1]} ${txt(m[2])}` ? '' : 'korr'];
  if ((m = o.match(/^(\D.*?)[\s,;]+(\d{5})$/))) return [m[2], txt(m[1]), 'korr'];
  if ((m = o.match(/^(\d{4})\s+(\D.*)$/))) return [m[1].padStart(5, '0'), txt(m[2]), 'vier'];
  if (/^\d{5}$/.test(o)) return [o, '', 'nurplz'];
  if (/^\d{4}$/.test(o)) return [o.padStart(5, '0'), '', 'nurplz'];
  return ['', o, 'unklar'];
}
function anschrift(s, o, m, pf) {
  s = txt(s); let raw = txt(o);
  const mm = !raw && s.match(/^(.+?)[,;]\s*(?:[A-Za-z]{1,2}\s*-\s*)?(\d{4,5}\s+\D.*)$/);
  if (mm) { s = txt(mm[1]); raw = txt(mm[2]); m.push(['info', `${pf}: Straße und „PLZ Ort“ standen in einer Zelle und wurden getrennt.`]); }
  if (!s && !raw) return null;
  const [plz, ort, art] = plzOrt(raw);
  if (art === 'korr') m.push(['info', `${pf}: „${raw}“ → „${plz} ${ort}“ (Format korrigiert).`]);
  else if (art === 'vier') m.push(['warnung', `${pf}: Die PLZ in „${raw}“ hat nur 4 Ziffern (Excel lässt die führende Null weg); als ${plz} übernommen. Bitte prüfen.`]);
  else if (art === 'nurplz') m.push(['warnung', `${pf}: Zur PLZ ${plz} fehlt der Ort; so übernommen.`]);
  else if (art === 'unklar') m.push(['warnung', `${pf}: „${raw}“ ist nicht im Format „PLZ Ort“ und wird als Ort übernommen.`]);
  else if (!raw) m.push(['warnung', `${pf}: PLZ/Ort fehlt; nur die Straße wird übernommen.`]);
  if (!s) m.push(['warnung', `${pf}: Die Straße fehlt; nur PLZ/Ort wird übernommen.`]);
  else if (!/\d/.test(s)) m.push(['warnung', `${pf}: Die Hausnummer fehlt („${s}“); die Anschrift wird so übernommen.`]);
  return { strasse: s, plz, ort };
}
/** Änderung „abgeleitete Objektanschrift (Kundenanschrift) durch echten Standort ersetzen“: art 'ergaenzt', einzeln abwählbar (Controller-Ruling Fix-Runde 1) */
const ersetzeAbgeleitet = (o, st) => ({ k: 'oadr', feld: 'Objektanschrift (bisher von der Kundenanschrift übernommen)', alt: adrText(o), neu: adrText(st), wert: { strasse: txt(st.strasse), plz: txt(st.plz), ort: txt(st.ort) }, ziel: 'objekt', art: 'ergaenzt', ersetzt: true });
const adrText = a => a ? [a.strasse, [a.plz, a.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
const adrN = a => adresse(a?.strasse, a?.plz, a?.ort);
const adrSchl = n => `${n.str}|${n.nr}|${n.plz}|${n.ort}`;
const adrLeer = a => !txt(a?.strasse) && !txt(a?.plz) && !txt(a?.ort);
/** Anschriften {strasse, plz, ort} vergleichen (abgleich.js): gleich | ergaenzbar | widerspruch */
const adrVergleich = (a, b) => adrVergleichN(adrN(a), adrN(b));
/** Nur leere Felder der vorhandenen Anschrift aus der Datei füllen (vorhandene Angaben bleiben) → ergänzte Anschrift oder null */
function adrErgaenzt(alt, neu) {
  const r = {}; let n = 0;
  for (const f of ['strasse', 'plz', 'ort']) { r[f] = txt(alt?.[f]) || txt(neu?.[f]); if (!txt(alt?.[f]) && txt(neu?.[f])) n++; }
  return n ? r : null;
}
export const suchname = s => txt(s).toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS').slice(0, 18);
const zahl = v => { const t = txt(v).replace(/\s/g, ''); if (!t) return null; const x = Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.')); return isFinite(x) ? x : NaN; };
const stunden = x => Math.round(x * 100) / 100;

// ---------- Anlagentypen
const TYP_TRENNER = /\s*[;,+&\n]\s*|\s+\/\s+|(?<!-)\s+und\s+/i;
const TYPREGELN = [
  ['BMA', /brandmelde|^bma\b|^bmz\b|^bma$|^bmz$|brandmeldeanl/],
  ['EMA', /einbruch|^ema\b|^ema$|ueberfall|^uema|^uma\b|^ema\/uema/],
  ['RWA', /^rwa|rauchundwaermeabzug|rauchwaermeabzug|rauchabzug|^nra\b/],
  ['SAA', /sprachalarm|^saa|^ela\b|^ela$|elektroakust|^ens\b|^ens$|beschallung/],
  ['FSA', /feststell|^fsa\b|^fsa$/],
  ['SIBE', /sicherheitsbeleucht|notbeleucht|notlicht|^sibe|^sib\b|^sib$|fluchtweg(?:beleucht|leucht)/],
];
const UNKONKRET = /^(sicherheit(?!sbeleuchtung)\w*|sonstig\w*|divers\w*|allgemein\w*|anlagen?|technik|haustechnik|gebaeudetechnik|gefahrenmeld\w*|gma|gewerke|systeme?)$/;
export function typenVon(zelle) {
  const out = [], gesehen = new Set();
  let teile = String(zelle ?? '').split(TYP_TRENNER).map(txt).filter(Boolean);
  teile = teile.flatMap(t => { const s = t.split('/').map(txt).filter(Boolean); return s.length > 1 && s.every(x => typBekannt(x)) ? s : [t]; });   // „BMA/EMA“
  for (const t of teile) if (!gesehen.has(t.toLowerCase())) { gesehen.add(t.toLowerCase()); out.push(t); }
  return out;
}
const typKurz = t => { const m = txt(t).match(/^([A-ZÄÖÜ]{2,6})[\s-]+anlagen?$/i); return m && m[1] === m[1].toUpperCase() ? m[1] : txt(t); };
const typSchluessel = t => { const k = UML(typKurz(t)).replace(/[^a-z0-9/]/g, ''); return k; };
export function typBekannt(t) { const k = typSchluessel(t); for (const [c, re] of TYPREGELN) if (re.test(k)) return c; return ''; }
/** Typ-Text → {key, name, eigen, vag}; eigene Typen (vorhanden oder neu) werden über Name/Kürzel erkannt */
export function typZuordnen(t, typen, extra = {}) {
  for (const [k, w] of Object.entries(extra)) if (typen[k] && (w || []).some(x => norm(x) && (norm(t) === norm(x) || norm(t).includes(norm(x))))) return { key: k, name: typen[k].name, eigen: !!typen[k].eigen };
  const b = typBekannt(t); if (b) return { key: b, name: typen[b]?.name || b, eigen: false };
  const name = typKurz(t), n = norm(name);
  for (const [k, v] of Object.entries(typen || {})) if (norm(v.name) === n || norm(v.kurz) === n || norm(k) === n) return { key: k, name: v.name, eigen: !!v.eigen };
  return { key: '', name, eigen: true, neu: true, vag: UNKONKRET.test(n) };
}
export function typKey(name, belegt) {
  const b = (UML(name).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'TYP').replace(/^\d+/, '');
  let k = ('X' + b).slice(0, 6); let i = 2;
  while (belegt.has(k)) k = ('X' + b).slice(0, 5) + i++;
  return k;
}

// ---------- Verträge und Techniker
const vKey = x => norm(String(x ?? '').replace(/\+/g, ' mit ')).replace(/vertrag/g, '');
export function vertragZuordnen(v, liste, extra = {}) { const n = vKey(v); if (!n) return ''; for (const [w, l] of Object.entries(extra)) if ((l || []).some(x => vKey(x) === n)) return w; if (/^(kein|keine|keiner|keinen|ohne)(wartung|wartungs|wartungen)?$/.test(n)) return OHNE_VERTRAG; /* „kein/keine/ohne (Wartung/Vertrag)“: genau der Wert, den F.mitVertrag kennt */ return liste.find(x => vKey(x) === n) || ''; }
const ersterGross = s => s.split(/(\s+|-)/).map(x => x && /\S/.test(x) && x !== '-' ? x[0].toUpperCase() + x.slice(1).toLowerCase() : x).join('');
const tokens = s => UML(s).replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);
/** Benutzer zu einem Techniker-Text: Name (Reihenfolge egal, Umlaute als ae/oe/ue), Kürzel, eindeutiger Nachname */
export function technikerFinden(t, benutzer) {
  const T = tokens(t).sort().join(' '); if (!T) return null;
  let b = benutzer.find(u => tokens(u.name).sort().join(' ') === T); if (b) return b;
  b = benutzer.filter(u => u.kuerzel && norm(u.kuerzel) === norm(t)); if (b.length === 1) return b[0];
  const tt = tokens(t);
  if (tt.length === 1) { b = benutzer.filter(u => tokens(u.name).slice(-1)[0] === tt[0] || tokens(u.name)[0] === tt[0]); if (b.length === 1) return b[0]; }
  if (tt.length >= 2) { b = benutzer.filter(u => { const ut = tokens(u.name); return ut.length >= 2 && tt.includes(ut.at(-1)) && tt.some(x => x[0] === ut[0][0]); }); if (b.length === 1) return b[0]; }
  return null;
}
/** „NACHNAME VORNAME“ (Servex-Kundenliste) → „Vorname Nachname“ */
export const technikerLesbar = (t, format) => {
  t = txt(t); if (!t) return '';
  const gross = t === t.toUpperCase() && /[A-Z]/.test(t), l = t.split(/\s+/);
  if (format === 'nachname-vorname' || (format !== 'vorname-nachname' && gross && l.length > 1)) return ersterGross(l.length > 1 ? [l.at(-1), ...l.slice(0, -1)].join(' ') : t);
  return gross ? ersterGross(t) : t;
};
export const technikerFuerListe = t => { t = txt(t); if (!t) return ''; const l = t.split(/\s+/); return (l.length > 1 ? [l.at(-1), ...l.slice(0, -1)].join(' ') : t).toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS'); };

// ---------- Kopfzeile
export function kopfFinden(rows, extra = {}) {
  const KP = Object.fromEntries(Object.entries(KOPF).map(([f, l]) => [f, [...(extra[f] || []).map(norm), ...l]]));
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const hit = {}, r = rows[i] || [];
    r.forEach((h, c) => {
      const n = norm(h); if (!n) return;
      let f = Object.keys(KP).find(k => KP[k].includes(n));
      if (n === 'typ') f = 'aart' in hit ? 'typ' : 'aart';   // zwei Spalten „Typ“: Anlagentyp, dann Typ der Zentrale
      if (f && !(f in hit)) hit[f] = c;
    });
    if (hit.ort !== undefined && hit.plz === undefined && hit.ortplz === undefined) { hit.ortplz = hit.ort; delete hit.ort; }   // „Ort“ allein = „PLZ Ort“
    if (Object.keys(hit).length >= 3) return { k0: i, hit, unbekannt: r.map((h, c) => [c, txt(h)]).filter(([c, h]) => h && !Object.values(hit).includes(c)) };
  }
  return null;
}

/**
 * Plan erstellen. rows: Tabelle (Zeilen × Zellen). opt: {einheit:'min'|'h', techniker:'auto'|'vorname-nachname'|'nachname-vorname', unbekannteTypen:'eigen'|'auslassen',
 *   korrekturen:{Zeile:{Feld:Wert}}, zusammen:[{namen:[…], ziel}], technikerWahl:{Name klein: Benutzername | ''}, vollstaendig: Liste enthält alle Anlagen mit Vertrag,
 *   kundeFest: Kunden-Kennung | 'neu' und anlageFest: 'neu' – nur für die Klärungsliste (Entscheidung steht fest, keine Erkennung)}
 * Ergebnis u. a.: kuendigen [{id, kunde, kundeInListe, objekt, anr, typ, vertrag, bez}] (nur mit vollstaendig, Spec 4.6), nichtInListe (Anzahl),
 *   wiederSichtbar [Kunden-Kennungen], je Anlage ggf. Änderung k 'reaktivieren' mit wert {vertrag, soll, intervall, start}
 * db: {kunden, objekte, anlagen, benutzer:[{name,kuerzel}], vertraege:[…], hersteller:[…], typen:{key:{name,kurz,eigen}}}
 */
export function kundenPlanen(rows, opt = {}, db = {}) {
  const fehler = t => { const e = new Error(t); e.planFehler = true; throw e; };
  if (!Array.isArray(rows) || !rows.length) fehler('Die Tabelle ist leer.');
  const einheit = opt.einheit === 'h' ? 'h' : 'min', fak = einheit === 'h' ? 1 : 60;
  const typen = db.typen || {}, vertraege = db.vertraege || [], benutzer = db.benutzer || [];
  const glob = [];
  const VL = db.vorlagen || {};
  const kp = kopfFinden(rows, VL.kopf || {});
  if (!kp) fehler('Es wurde keine Kopfzeile erkannt (erwartet z. B. Kunde, KdName, Ort/PlZ, Straße, Kunden-Nr., AdName, Typ …).');
  const { k0, hit, unbekannt } = kp;
  const fehlen = ['name'].filter(f => !(f in hit)).map(f => NAMEN[f]);
  if (fehlen.length) fehler('Es fehlt die Spalte ' + fehlen.join(', ') + '.');
  if (!('nr' in hit)) glob.push(['warnung', 'Die Spalte „Kunden-Nr.“ fehlt: Kunden werden nur am Namen erkannt; neue Kunden brauchen eine Kunden-Nr. (über „Korrigieren“ eintragen).']);
  if (!('aart' in hit)) glob.push(['warnung', 'Die Spalte „Typ“ (Anlagenart) fehlt: Alle Anlagen werden als Brandmeldeanlage angelegt.']);
  if (('sstr' in hit) !== ('sort' in hit)) glob.push(['warnung', 'Standort-Str. und Standort-Ort gehören zusammen; es ist nur eine der beiden Spalten vorhanden.']);
  if ('wint' in hit && 'wpj' in hit) glob.push(['info', 'Es gibt „Wt-Intervall“ (Monate) und „Wartungen pro Jahr“; die Wartungen pro Jahr gehen vor.']);
  if (rows.length >= MAX_ZEILEN) glob.push(['warnung', `Es werden höchstens ${MAX_ZEILEN} Zeilen gelesen; die Datei hat mehr. Bitte aufteilen.`]);
  const spalten = Object.entries(hit).sort((a, b) => a[1] - b[1]).map(([f, c]) => ({ spalte: c + 1, text: txt(rows[k0][c]), feld: NAMEN[f] }))
    .concat(unbekannt.map(([c, t]) => ({ spalte: c + 1, text: t, feld: '→ Notiz des Objekts' })));

  // --- Zeilen lesen, Korrekturen und Zusammenführungen anwenden
  const korr = opt.korrekturen || {}, zmap = {}, ohneDaten = [];
  for (const e of opt.zusammen || []) for (const n of e.namen || []) if (txt(n)) zmap[txt(n).toLowerCase()] = txt(e.ziel);
  const Z = [];
  for (let i = k0 + 1; i < Math.min(rows.length, MAX_ZEILEN + k0 + 1); i++) {
    const r = rows[i] || []; if (!r.some(c => txt(c))) continue;
    const g = f => f in hit && hit[f] < r.length ? txt(r[hit[f]]) : '';
    const z = { zeile: i + 1, m: [], w: {} };
    for (const f of Object.keys(KOPF)) if (f in hit) z.w[f] = g(f);
    if ('plz' in hit) { z.w.ortplz = txt(`${z.w.plz || ''} ${z.w.ort || z.w.ortplz || ''}`); delete z.w.plz; delete z.w.ort; }
    if ('splz' in hit) { z.w.sort = txt(`${z.w.splz || ''} ${z.w.sort || ''}`); delete z.w.splz; }
    z.zusatz = unbekannt.filter(([c]) => c < r.length && txt(r[c])).map(([c, t]) => [t, txt(r[c])]);
    const k = korr[String(z.zeile)];
    if (k && typeof k === 'object' && Object.keys(k).length) { for (const [f, v] of Object.entries(k)) if (FELDER_EDIT.includes(f)) z.w[f] = txt(v); z.m.push(['info', 'Diese Zeile wurde in der Vorschau korrigiert.']); z.korrigiert = true; }
    z.w.nr = ganzText(z.w.nr); z.w.anr = ganzText(z.w.anr);
    // Summen- und Zwischenzeilen (weder Kunde noch Kunden-Nr. noch Objekt- oder Anlagendaten) sind keine Fehler: mit Hinweis überspringen.
    // Eine Zeile ohne Kunde, aber mit Anlagendaten bleibt eine Fehlerzeile.
    if (!z.korrigiert && !['name', 'nr', 'bez', 'anr', 'aart', 'her', 'typ', 'sstr', 'sort', 'tech', 'wtyp'].some(f => z.w[f])) { ohneDaten.push(z.zeile); continue; }
    z.roh = Object.fromEntries(FELDER_EDIT.map(f => [f, z.w[f] || '']));
    z.fp = zeilenFp(z);   // Runde 5 (C-1): Inhalts-Fingerabdruck der Zeile (Herkunft)
    const nm = z.w.name || '';
    if (nm && zmap[nm.toLowerCase()] && zmap[nm.toLowerCase()] !== nm) { z.m.push(['info', `Kunde „${nm}“ wird mit „${zmap[nm.toLowerCase()]}“ zusammengeführt.`]); z.w.name = zmap[nm.toLowerCase()]; }
    Z.push(z);
  }
  if (!Z.length) fehler('Die Tabelle enthält keine Datenzeilen.');
  if (ohneDaten.length) glob.push(['info', `${ohneDaten.length === 1 ? 'Zeile' : 'Zeilen'} ${ohneDaten.slice(0, 20).join(', ')}${ohneDaten.length > 20 ? ' …' : ''} ohne Kunden- und Anlagendaten (z. B. Summen- oder Zwischenzeilen) ${ohneDaten.length === 1 ? 'wurde' : 'wurden'} übersprungen.`]);

  // --- Zeilen prüfen
  const neueTypen = {};   // Name klein → {name, key}
  const belegt = new Set(Object.keys(typen));
  const tn = {};
  const nrNameDatei = new Map(); for (const z of Z) { const n = txt(z.w.nr).toLowerCase(); if (n && txt(z.w.name) && !nrNameDatei.has(n)) nrNameDatei.set(n, txt(z.w.name)); }   // 1.8.0: Ersatzname aus einer anderen Zeile derselben Kunden-Nr.
  for (const z of Z) {
    const w = z.w, m = z.m;
    if (w.anr && !anrKern(w.anr)) { m.push(['info', `Anlagennummer „${w.anr}“ ist ein Platzhalter; die Zeile wird wie ohne Anlagennummer behandelt.`]); w.anr = ''; }
    if (!w.name) {   // Lücke (1.8.0): Zeile nicht zurückhalten – Kürzel, sonst Objektbezeichnung, sonst Platzhalter als Kundenname
      const nrK = txt(w.nr).toLowerCase(), bek = nrK && (db.kunden || []).find(k => !k.zusammengefuehrt && [k.nr, ...(k.nrs || [])].some(n => txt(n).toLowerCase() === nrK));   // bekannte Kunden-Nr.: dessen Name
      const ersatz = nrNameDatei.get(nrK) || bek?.name || txt(w.kz) || (txt(w.bez).length >= 2 ? txt(w.bez) : '') || `Kunde ohne Namen (Zeile ${z.zeile})`;
      m.push(['warnung', `KdName (Kundenname) fehlt: „${ersatz}“ wird als Kundenname übernommen.`]); w.name = ersatz;
    } else if ((w.name.match(/\p{L}/gu) || []).length < 2) m.push(['fehler', `Kundenname „${w.name}“ ist unplausibel.`]);
    if (w.name && (w.bez || '').length < 2) { m.push(['warnung', (w.bez ? `Bezeichnung (AdName) „${w.bez}“ ist zu kurz` : 'Bezeichnung (AdName) fehlt') + `: Der Kundenname wird als Objektbezeichnung übernommen.`]); w.bez = w.name; }
    if (w.nr && !NR_OK.test(w.nr)) m.push(['fehler', `Kunden-Nr. „${w.nr}“ ist unplausibel (Buchstaben, Ziffern, - . /, höchstens 20 Zeichen).`]);
    if (!w.str && !w.ortplz) { z.adr = null; z.adrLeer = true; } else z.adr = anschrift(w.str, w.ortplz, m, 'Kundenanschrift');
    z.stand = (w.sstr || w.sort) ? anschrift(w.sstr, w.sort, m, 'Standort') : null;
    z.standRoh = z.stand ? { ...z.stand } : null;
    // Wartungen pro Jahr aus „Wartungen pro Jahr“ oder Wt-Intervall (Monate)
    z.wpj = null;
    const wp = zahl(w.wpj), wi = zahl(w.wint);
    if (w.wpj) {
      if (!(Number.isInteger(wp) && wp >= 0 && wp <= 52)) m.push(['fehler', `Wartungen pro Jahr „${w.wpj}“: bitte eine ganze Zahl von 0 bis 52.`]);
      else { z.wpj = wp; if (wp > 0 && Number.isInteger(12 / wp)) z.intervall = 12 / wp; }
    } else if (w.wint) {
      if (!(Number.isInteger(wi) && wi >= 1 && wi <= 120)) m.push(['fehler', `Wt-Intervall „${w.wint}“: bitte eine ganze Zahl von 1 bis 120 (Monate) angeben.`]);
      else {
        z.wpj = 12 / wi; z.intervall = wi;
        if (12 % wi && wi < 12) m.push(['warnung', `Wt-Intervall ${wi} Monate ist ungewöhnlich (üblich: 1, 2, 3, 4, 6, 12).`]);
        if (wi > 12) m.push(['warnung', `Wt-Intervall ${wi} Monate (seltener als jährlich): Im Jahresplan wird die Anlage als jährlich (Q4) geführt; bitte die Quartale prüfen.`]);
      }
    }
    if (z.wpj !== null && z.wpj > 4) m.push(['info', `${stunden(z.wpj)} Wartungen pro Jahr: Im Quartalsplan sind alle vier Quartale vorgesehen.`]);
    z.nq = z.wpj === null ? null : z.wpj === 0 ? 0 : Math.min(4, Math.max(1, Math.round(z.wpj)));
    // Zeiten (gespeichert: Stunden pro Jahr)
    let wz = zahl(w.wz), wzj = zahl(w.wzj);
    for (const [f, x, n] of [['wz', wz, 'Zeit pro Wartung'], ['wzj', wzj, 'Zeit pro Jahr']]) {
      if (w[f] && (x === null || isNaN(x) || x < 0)) { m.push(['fehler', `${n} „${w[f]}“: bitte eine Zahl ab 0 angeben.`]); if (f === 'wz') wz = null; else wzj = null; }
      else if (x !== null && !isNaN(x) && x / fak > (f === 'wz' ? 999 : 9999)) { m.push(['fehler', `${n} ${w[f]} ergibt ${stunden(x / fak)} h. Stimmt die gewählte Einheit (${einheit === 'h' ? 'Stunden' : 'Minuten'})?`]); if (f === 'wz') wz = null; else wzj = null; }
    }
    if (wz !== null && isNaN(wz)) wz = null;
    if (wzj !== null && isNaN(wzj)) wzj = null;
    if (wz !== null && wzj !== null && z.wpj) {
      const soll = wz * z.wpj;
      if (Math.abs(soll - wzj) > Math.max(0.01 * wzj, 0.01)) m.push(['warnung', `Zeit pro Jahr (${w.wzj}) passt nicht zu Zeit pro Wartung × Wartungen pro Jahr (${w.wz} × ${stunden(z.wpj)} = ${stunden(soll)}); übernommen wird die Zeit pro Jahr.`]);
    }
    z.zeit = wzj !== null ? stunden(wzj / fak) : wz !== null && z.wpj ? stunden(wz * z.wpj / fak) : null;
    if (wz !== null && wzj === null && !z.wpj) m.push(['warnung', 'Zeit pro Wartung ohne Wt-Intervall: Die Zeit pro Jahr lässt sich nicht berechnen.']);
    if (einheit === 'min' && z.zeit !== null && z.zeit > 0 && z.zeit < 0.25) m.push(['warnung', `Wartungszeit ${w.wzj || w.wz} Minuten ist sehr kurz. Sind Stunden gemeint? Dann oben die Einheit „Stunden“ wählen.`]);
    if (z.zeit !== null && z.zeit > 500) m.push(['warnung', `Wartungszeit ${z.zeit} h im Jahr ist sehr hoch. Stimmt die Einheit?`]);
    if (z.zeit === 0) m.push(['warnung', 'Wartungszeit ist 0.']);
    // Zone: Ziffern ohne führende Nullen (wie die Auswahlliste)
    if (/^\d+$/.test(w.fz || '')) { const v = String(+w.fz); if (v !== w.fz) m.push(['info', `Zone ${w.fz} → ${v}.`]); w.fz = v; }
    for (const [f, n, lg] of [['fz', 'Zone', 20], ['anr', 'Anlagennummer', 40], ['wtyp', 'Vertrag', 60], ['typ', 'Typ der Zentrale', 60], ['her', 'Fabrikat', 60], ['kz', 'Kunde (Kürzel)', 30], ['tech', 'Techniker', 60], ['bez', 'Objekt', 150], ['name', 'Kundenname', 150]])
      if ((w[f] || '').length > lg) m.push(['fehler', `${n}: höchstens ${lg} Zeichen.`]);
    // Vertrag
    z.vertrag = '';
    if (w.wtyp) {
      z.vertrag = vertragZuordnen(w.wtyp, vertraege, VL.vertraege || {});
      if (!z.vertrag) { z.vertrag = w.wtyp; m.push(['info', `Vertrag „${w.wtyp}“ steht nicht in der Auswahlliste; er wird so übernommen.`]); }
      else if (z.vertrag !== w.wtyp) m.push(['info', `Vertrag „${w.wtyp}“ → „${z.vertrag}“.`]);
    }
    // ohne Wartungsvertrag (Spec 4.6): keine Wartungsquartale, auch wenn die Datei ein Intervall nennt (sonst bekäme eine gekündigte Anlage wieder Fälligkeiten)
    if (z.vertrag === OHNE_VERTRAG) z.soll = [false, false, false, false];
    else if (z.nq === null) z.soll = null;
    else z.soll = z.nq === 0 ? [false, false, false, false] : SOLL_AUS[z.nq];
    if (z.nq === 0 && z.vertrag && z.vertrag !== OHNE_VERTRAG) m.push(['warnung', `0 Wartungen pro Jahr bei Vertrag „${z.vertrag}“.`]);
    // Techniker
    z.techniker = '';
    if (w.tech) {
      const b = technikerFinden(w.tech, benutzer) || technikerFinden(technikerLesbar(w.tech, opt.techniker), benutzer);
      const wahl = (opt.technikerWahl || {})[w.tech.toLowerCase()];
      if (b) { z.techniker = b.name; if (norm(b.name) !== norm(w.tech)) m.push(['info', `Techniker „${w.tech}“ → „${b.name}“.`]); }
      else if (wahl) { z.techniker = wahl; m.push(['info', `Techniker „${w.tech}“ → „${wahl}“ (in der Vorschau gewählt).`]); }
      else { z.techniker = technikerLesbar(w.tech, opt.techniker); z.techUnbekannt = true; m.push(['warnung', `Techniker „${w.tech}“ ist kein Benutzer; übernommen als „${z.techniker}“. Er lässt sich unten einem Benutzer zuordnen.`]); }
      const key = tokens(w.tech).sort().join(' '); (tn[key] = tn[key] || new Set()).add(w.tech);
    }
    // Anlagentypen: mehrere in einer Zelle = mehrere Anlagen
    z.ob = [];
    const roh = 'aart' in hit ? typenVon(w.aart) : [];
    for (const t of roh) {
      const tz = typZuordnen(t, typen, VL.typen || {});
      if (tz.neu) {
        if (opt.unbekannteTypen === 'auslassen') { m.push(['warnung', `Anlagentyp „${t}“ ist unbekannt und wird ausgelassen (Einstellung oben).`]); continue; }
        const nk = tz.name.toLowerCase();
        if (!neueTypen[nk]) { const key = typKey(tz.name, belegt); belegt.add(key); neueTypen[nk] = { key, name: tz.name, vag: tz.vag }; }
        tz.key = neueTypen[nk].key;
        m.push([tz.vag ? 'warnung' : 'info', tz.vag ? `Anlagentyp „${t}“ ist unkonkret: Er wird als eigener Anlagentyp angelegt; die Anlage sollte später einem konkreten Typ zugeordnet werden.`
          : `Anlagentyp „${t}“ gibt es noch nicht: Er wird als eigener Anlagentyp „${tz.name}“ angelegt (Prüfpunkte unter Einstellungen › Anlagentypen & Prüfpunkte ergänzen).`]);
      } else if (norm(t) !== norm(tz.name) && norm(t) !== norm(tz.key)) m.push(['info', `Typ „${t}“ → „${tz.name}“.`]);
      if (!z.ob.some(o => o.typ === tz.key)) z.ob.push({ typ: tz.key, typName: tz.name, neuerTyp: !!tz.neu, typText: t });
    }
    if (roh.length > 1 && z.ob.length > 1) m.push(['info', `Die Typ-Angabe enthält ${z.ob.length} Typen: Es werden ${z.ob.length} Anlagen angelegt (${z.ob.map(o => o.typName).join(', ')}); die Anlagennummer steht bei der ersten.`]);
    if (!z.ob.length) { if (roh.length) { z.entfaellt = true; } else z.ob.push({ typ: 'BMA', typName: typen.BMA?.name || 'Brandmeldeanlage', typText: '' }); if (!roh.length && 'aart' in hit) m.push(['warnung', 'Kein Anlagentyp angegeben: Brandmeldeanlage angenommen.']); }
    z.ob.forEach((o, i) => { o.anr = i === 0 ? (w.anr || '') : ''; });
    if (w.her && (db.hersteller || []).length && !(db.hersteller || []).some(h => norm(h) === norm(w.her))) m.push(['info', `Fabrikat „${w.her}“ steht nicht in der Herstellerliste; es wird so übernommen.`]);
  }
  for (const z of Z) { const t = z.w.tech; if (t) { const s = tn[tokens(t).sort().join(' ')]; if (s && s.size > 1) z.m.push(['warnung', `Techniker „${t}“ kommt in verschiedenen Schreibweisen vor: ${[...s].sort().join(', ')}.`]); } }

  // --- Kunden: gleicher Name = ein Kunde (Datei); Kunden-Nr. eindeutig; Erkennung gegen den Bestand nach Tabelle 4.3 der Spec
  const dbK = db.kunden || [], aktivK = dbK.filter(k => !k.zusammengefuehrt), dbNr = {}, dbName = {};
  const kInfo = new Map(), nameIdx = new Map(), adrIdx = new Map(), nachName = new Map();   // nachName: Bestandskunde → Name nach der Umbenennung in diesem Import
  const merke = (m, t, k) => { if (!t) return; if (!m.has(t)) m.set(t, new Set()); m.get(t).add(k); };
  const kNrs = k => [k.nr, ...(k.nrs || [])].map(txt).filter(Boolean);
  const zeichen = s => { const h = new Int16Array(36); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h[c >= 97 ? c - 87 : c - 48]++; } return h; };
  const zeichenAbstand = (a, b) => { let p = 0, n = 0; for (let i = 0; i < 36; i++) { const d = a[i] - b[i]; if (d > 0) p += d; else n -= d; } return Math.max(p, n); };   // ≤ Editierabstand
  for (const k of aktivK) {
    for (const n of kNrs(k)) (dbNr[n.toLowerCase()] = dbNr[n.toLowerCase()] || new Set()).add(k);
    (dbName[txt(k.name).toLowerCase()] = dbName[txt(k.name).toLowerCase()] || []).push(k);
    const ns = nameSchluessel(k.name), an = adrN(k);
    kInfo.set(k, { an, leer: adrLeer(k), nw: new Set(ns.woerter).size, kl: ns.woerter.join('').length, zh: zeichen(ns.woerter.join('')) });
    for (const w of ns.woerter) merke(nameIdx, 'w:' + w, k);   // Vorauswahl: gemeinsames Wort oder gleicher Anfang (zusammengeschrieben)
    for (const c of [ns.woerter.join(''), ns.reihe.join('')]) merke(nameIdx, 'p:' + c.slice(0, 3), k);
    if (!adrLeer(k)) merke(adrIdx, adrSchl(an), k);
  }
  // in der Vorschau ausdrücklich mit einem vorhandenen Kunden zusammengeführt (Name klein → Kunde): nur, wenn die Auswahl einen Namen enthält,
  // der nicht aus der Datei stammt (Bestandsname aus „Ähnliche Schreibweisen“) – eine Zusammenführung nur von Dateinamen ist keine Zuordnung zum Bestand
  const dbZiel = {}, dateiNamen = new Set(Z.map(z => txt(z.roh.name).toLowerCase()));
  for (const e of opt.zusammen || []) {
    let zl = dbName[txt(e.ziel).toLowerCase()];
    // Lastenheft 16.12.2026 (G2): Ziel ist ein Name aus der Datei, die Gruppe enthält aber genau einen vorhandenen Kunden → dieser Kunde ist gemeint
    // (er bekommt den Zielnamen als Änderung), statt neben einem neuen Kunden gleichen Sinns stehen zu bleiben
    if (!zl) { const B = [...new Set((e.namen || []).filter(n => txt(n) && !dateiNamen.has(txt(n).toLowerCase())).flatMap(n => dbName[txt(n).toLowerCase()] || []))]; if (B.length === 1) zl = B; }
    if (zl && zl.length === 1 && (e.namen || []).some(n => txt(n) && !dateiNamen.has(txt(n).toLowerCase()))) for (const n of [...(e.namen || []), e.ziel]) if (txt(n)) dbZiel[txt(n).toLowerCase()] = zl[0];
  }
  const nrText = k => k.nr ? ` (Kunden-Nr. ${k.nr})` : '';
  const nrNamenDatei = new Map(); for (const z of Z) { const n = txt(z.w.nr).toLowerCase(), nm = txt(z.w.name).toLowerCase(); if (n && nm) { if (!nrNamenDatei.has(n)) nrNamenDatei.set(n, new Set()); nrNamenDatei.get(n).add(nm); } }
  // Runde 4 (I1, Simulator Seed 8): andere Gruppen derselben Datei mit ähnlichem Namen (Vorauswahl wie beim Bestand: gemeinsame Wörter bzw. gleicher Anfang)
  let gIdx = null;
  // Index (Laufzeit): Gruppen nach normalisierter Straße der Kundenanschrift – eine verträgliche Anschrift hat dieselbe oder keine Straße; Gruppen ohne Straße
  // zusätzlich nach Namenswörtern/-anfang (wie beim Bestand)
  const gruppenIdx = () => {
    if (gIdx) return gIdx;
    gIdx = { str: new Map(), strNr: new Map(), w: new Map(), p: new Map(), info: new Map() };
    for (const [gk, L_] of Object.entries(G)) { const nm = L_[0].w.name, ns = nameSchluessel(nm); if (!ns.woerter.length) continue;
      const adr = L_.map(z => z.adr).find(Boolean) || null, an = adr ? adrN(adr) : null, st = an?.str || '';
      gIdx.info.set(gk, { name: nm, nw: new Set(ns.woerter).size, kl: ns.woerter.join('').length, zh: zeichen(ns.woerter.join('')), adr, nrs: nrsVon(L_), zeilen: L_.map(z => z.zeile), fps: L_.map(z => z.fp) });
      merke(gIdx.str, st, gk); merke(gIdx.strNr, `${st}|${an?.nr || ''}`, gk);
      if (!st) { for (const w of ns.woerter) merke(gIdx.w, w, gk); for (const c of [ns.woerter.join(''), ns.reihe.join('')]) merke(gIdx.p, c.slice(0, 3), gk); } }
    return gIdx;
  };
  const geschwister = (L, name, fAdr) => {
    const I = gruppenIdx(), eigen = L[0].gk, an0 = fAdr.length ? adrN(fAdr[0]) : null, st = an0?.str || '', hn = an0?.nr || '', kd = new Set();
    const vorauswahl = (wIdx, pIdx) => {   // Namens-Vorauswahl wie beim Bestand (gemeinsame Wörter bzw. gleicher Anfang)
      const ns = nameSchluessel(name), qw = new Set(ns.woerter), ql = ns.woerter.join('').length, qh = zeichen(ns.woerter.join('')), gem = new Map();
      for (const w of qw) for (const g of wIdx.get(w) || []) gem.set(g, (gem.get(g) || 0) + 1);
      for (const [g, c] of gem) { const n = I.info.get(g).nw; if (c === n || c === qw.size || c / (n + qw.size - c) >= 0.75) kd.add(g); }
      for (const c of [ns.woerter.join(''), ns.reihe.join('')]) for (const g of pIdx.get(c.slice(0, 3)) || []) { const i = I.info.get(g); if (zeichenAbstand(i.zh, qh) <= 0.15 * Math.max(i.kl, ql)) kd.add(g); }
    };
    if (st) { for (const g of hn ? [...(I.strNr.get(`${st}|${hn}`) || []), ...(I.strNr.get(`${st}|`) || [])] : I.str.get(st) || []) kd.add(g); vorauswahl(I.w, I.p); }   // gleiche Straße und Hausnr. bzw. ohne Hausnr. (direkt), Gruppen ohne Straße (über den Namen)
    else { const W = new Map(), Pp = new Map(); for (const [g, i] of I.info) { const ns = nameSchluessel(i.name); for (const w of ns.woerter) merke(W, w, g); for (const c of [ns.woerter.join(''), ns.reihe.join('')]) merke(Pp, c.slice(0, 3), g); } vorauswahl(W, Pp); }   // ohne eigene Straße: alle (selten)
    kd.delete(eigen);
    return [...kd].map(g => ({ gk: g, ...I.info.get(g) })).filter(g => g.nrs.length && (!g.adr || !fAdr.length || fAdr.every(a => adrVergleich(a, g.adr) !== 'widerspruch')) && nameVergleich(name, g.name).stufe !== 'verschieden');
  };
  // Kunde, dessen Anlagen alle aus Zeilen mit den genannten Inhalts-Fingerabdrücken dieser Datei am selben Tag angelegt wurden (Herkunft) – die Realisierung jener Gruppe
  let kAnl = null;
  const ausZeilen = (k, zeilen) => {
    const h = opt.herkunft; if (!h?.datei || !h?.datum || !zeilen.size) return false;
    if (!kAnl) { kAnl = new Map(); const oK = new Map((db.objekte || []).map(o => [o.id, oKunden(o)[0]])); for (const a of db.anlagen || []) { const kk = a.kunde || oK.get(a.objekt); if (!kk) continue; if (!kAnl.has(kk)) kAnl.set(kk, []); kAnl.get(kk).push(a); } }
    const A_ = kAnl.get(k.id) || [];
    return A_.length > 0 && A_.every(a => a.importiert && a.importiert.datei === h.datei && a.importiert.datum === h.datum && zeilen.has(a.importiert.fp));   // Runde 5: über den Inhalt (fp), nicht die Zeilennummer
  };
  // in der Klärungsliste ausgeblendete Kunden (kunde.ausgeblendet) und der dort behaltene Kunde (Kette über ausgeblendet.behalten bzw. zusammengefuehrt.in)
  const kNachId = new Map(dbK.map(k => [k.id, k])), ausg = k => !!k?.ausgeblendet && !k.zusammengefuehrt;
  const behaltenVon = k => { let x = k; for (let i = 0; x && (x.ausgeblendet || x.zusammengefuehrt) && i < 10; i++) x = kNachId.get(x.zusammengefuehrt?.in || x.ausgeblendet?.behalten || ''); return x && !x.ausgeblendet && !x.zusammengefuehrt ? x : null; };
  let ohneNrIdx = null;   // Kunden ohne Nr. nach Namensschlüssel (Punkt 1b)
  // Grund ohne den Namen des behaltenen Kunden (der Name kann sich durch eine Umbenennung ändern – der Fall bliebe sonst bei jeder Wiederholung „aktualisiert“); der Name steht in der Meldung
  const ausgGrund = kb => kb ? 'in der Klärungsliste ausgeblendet zugunsten eines anderen Kunden' : 'in der Klärungsliste ausgeblendet';
  /** Ein Kunde der Datei (Zeilen L, Kunden-Nrn. nrs) gegen den Bestand: {stufe: sicher|klaerung|neu, k?, kandidaten:[Kunde], grund, erkanntUeber, nrT?, hinweise, adrKonflikt?} */
  function kundeErkennen(L, nrs) {
    if (opt.kundeFest) {   // Klärungsliste (Spec 4.5): Entscheidung steht fest – vorhandener Kunde (Kennung) oder 'neu'
      if (opt.kundeFest === 'neu') return { stufe: 'neu', kandidaten: [], grund: '', erkanntUeber: '', hinweise: [] };
      const k = dbK.find(x => x.id === opt.kundeFest); if (!k) fehler('Der gewählte Kunde ist nicht mehr vorhanden.');
      return { stufe: 'sicher', k, kandidaten: [k], grund: 'in der Klärungsliste entschieden', erkanntUeber: 'Entscheidung in der Klärungsliste', hinweise: [] };
    }
    const name = L[0].w.name, fAdr = L.map(z => z.adr).filter(Boolean);
    const adrGegen = k => {   // Anschrift ohne Angabe auf einer Seite gilt als ergänzbar (nicht belegt), nie als gleich
      if (!fAdr.length || kInfo.get(k).leer) return 'ergaenzbar';
      const v = fAdr.map(x => adrVergleichN(adrN(x), kInfo.get(k).an));
      return v.includes('widerspruch') ? 'widerspruch' : v.every(x => x === 'gleich') ? 'gleich' : 'ergaenzbar';
    };
    // Nr., die in derselben Datei auch ein anderer Kundenname führt (fremde Nr., z. B. Tippfehler): zählt nicht, wenn die Gruppe eine eigene Nr. hat (Fix-Runde 2)
    // – nur wenn die eigenen Nrn. einen Bestandskunden treffen; sonst wie bisher alle Nrn. (fremde Nr. → Klärungsfall „gleiche Kunden-Nr., anderer Name“)
    const ohneNrGleich = (nm, k0) => { if (!fAdr.length) return []; const key = nameSchluessel(nm).schluessel;   // Schlüssel ohne Rechtsform („Wöhler UG“ = „Wöhler“)
      if (!ohneNrIdx) { ohneNrIdx = new Map(); for (const x of aktivK) { if (kNrs(x).length || ausg(x)) continue; const kk = nameSchluessel(x.name).schluessel; if (!ohneNrIdx.has(kk)) ohneNrIdx.set(kk, []); ohneNrIdx.get(kk).push(x); } }
      return (ohneNrIdx.get(key) || []).filter(x => x !== k0 && nameVergleich(nm, x.name).stufe !== 'verschieden' && adrGegen(x) === 'gleich'); };
    const nrKvon = L_ => { const s = new Set(); for (const n of L_) for (const k of dbNr[n.toLowerCase()] || []) s.add(k); return s; };
    const eigeneNrs = nrs.filter(n => (nrNamenDatei.get(n.toLowerCase()) || new Set()).size < 2);
    // Runde 4 (I2): eine fremde Nr. führt nicht zu ihrem Bestandskunden, wenn dessen Name anders ist und eine andere Gruppe der Datei mit dieser Nr. zu ihm passt –
    // die Nr. gehört erkennbar jener Gruppe (sonst hinge das Ergebnis davon ab, ob jener Kunde schon im Bestand ist: Import 1 ≠ Import 2)
    const nmK = k => nachName.get(k) ?? k.name, selbst = txt(name).toLowerCase();
    const erklaert = (n, k) => { const s = nrNamenDatei.get(n.toLowerCase()); return !!s && s.size > 1 && nameVergleich(name, nmK(k)).stufe === 'verschieden' && [...s].some(m => m !== selbst && nameVergleich(m, nmK(k)).stufe !== 'verschieden'); };
    let nrK = nrKvon(eigeneNrs); if (!nrK.size) for (const n of nrs) for (const k of dbNr[n.toLowerCase()] || []) if (!erklaert(n, k)) nrK.add(k);
    // Abschluss 1.6.0 (Punkt 2): in der Klärungsliste ausgeblendete Kunden – trifft die Nr. auch den behaltenen Kunden, zählt nur dieser; sonst Klärungsfall
    // „in der Klärungsliste ausgeblendet zugunsten …“ mit dem behaltenen Kunden als Kandidat (nie sicher, nie Standard-Reaktivierung seiner gekündigten Anlagen)
    if ([...nrK].some(ausg)) {
      const akt = [...nrK].filter(k => !ausg(k)), rest = [...nrK].filter(k => ausg(k) && !akt.includes(behaltenVon(k)));
      if (!rest.length) nrK = new Set(akt);
      else { const kb = behaltenVon(rest[0]), kd = [...new Set([...akt, ...rest.map(k => behaltenVon(k) || k)])];
        return { stufe: 'klaerung', k: kb || rest[0], kandidaten: kd, grund: ausgGrund(kb), erkanntUeber: 'Kunden-Nr.', hinweise: [] }; }
    }
    if (nrK.size > 1) return { stufe: 'klaerung', kandidaten: [...nrK], grund: 'mehrere mögliche Bestandskunden', erkanntUeber: 'Kunden-Nr.', hinweise: [] };
    if (nrK.size === 1) {
      const [k] = nrK, nrT = nrs.find(n => kNrs(k).some(x => x.toLowerCase() === n.toLowerCase())), nv = nameVergleich(name, k.name), av = adrGegen(k);
      const r = { k, kandidaten: [k], nrT, hinweise: [], erkanntUeber: `Kunden-Nr. ${nrT}` };
      // Abschluss 1.6.0 (Punkt 1b): gleich bzw. ähnlich benannter Kunde ohne Nr. an der Anschrift der Datei (z. B. bei „Beide behalten“ ohne die Nr. angelegt) –
      // „mehrere mögliche“ (auch wenn der Name des Nr.-Eigentümers anders ist)
      const zweite = ohneNrGleich(name, k);
      if (nv.stufe === 'verschieden' && !zweite.length) return { ...r, stufe: 'klaerung', grund: 'gleiche Kunden-Nr., anderer Name' };
      if (zweite.length) return { ...r, kandidaten: [k, ...zweite], stufe: 'klaerung', grund: 'mehrere mögliche Bestandskunden', erkanntUeber: `Kunden-Nr. ${nrT} und Name` };
      if (av === 'widerspruch') return { ...r, stufe: 'klaerung', grund: 'Anschrift weicht ab', adrKonflikt: true };
      return { ...r, stufe: 'sicher', grund: 'Kunden-Nr. und Anschrift', erkanntUeber: `Kunden-Nr. ${nrT}, Anschrift ${av === 'gleich' ? 'gleich' : 'ergänzbar'}, Name ${nv.stufe === 'gleich' ? 'gleich' : 'ähnlich'}` };
    }
    const zk = dbZiel[name.toLowerCase()];
    if (zk) return { stufe: 'sicher', k: zk, kandidaten: [zk], grund: 'in der Vorschau zusammengeführt', erkanntUeber: 'Zusammenführung in der Vorschau', hinweise: [] };
    // Vorauswahl (notwendige Bedingungen von nameVergleich, damit große Bestände schnell bleiben): gemeinsame Wörter reichen für Teilmenge oder
    // Wortmenge ≥ 0,75, oder gleicher Anfang des zusammengeschriebenen Schlüssels und Zeichenabstand ≤ 15 % (Schreibweise ähnlich)
    const ns = nameSchluessel(name), qw = new Set(ns.woerter), ql = ns.woerter.join('').length, qh = zeichen(ns.woerter.join('')), gem = new Map(), kand = new Set(), moeglich = [], hinweise = [], aehnlichDb = [];
    for (const w of qw) for (const k of nameIdx.get('w:' + w) || []) gem.set(k, (gem.get(k) || 0) + 1);
    for (const [k, c] of gem) { const n = kInfo.get(k).nw; if (c === n || c === qw.size || c / (n + qw.size - c) >= 0.75) kand.add(k); }
    for (const c of [ns.woerter.join(''), ns.reihe.join('')]) for (const k of nameIdx.get('p:' + c.slice(0, 3)) || []) { const i = kInfo.get(k); if (zeichenAbstand(i.zh, qh) <= 0.15 * Math.max(i.kl, ql)) kand.add(k); }
    // Runde 3/4 (I1): ein Bestandskunde, dessen Nr. dieselbe Datei bei einem anderen Namen führt, scheidet als Namens-Kandidat nur aus, wenn seine Anschrift
    // widerspricht – sonst bleibt er Kandidat (Zwillinge an derselben Anschrift: „Wort fehlt“ ist nicht von einem anderen Kunden zu unterscheiden)
    const vergeben = k => kNrs(k).some(n => { const s = nrNamenDatei.get(n.toLowerCase()); return s && !s.has(name.toLowerCase()); });
    // Runde 5 (M-1): Nr. der Zeile, die dieselbe Datei bei einem anders benannten Kunden führt – kein sicherer Treffer über Name+Anschrift bei einem Kunden ohne Nr.
    const nrFremdDatei = nrs.some(n => [...(nrNamenDatei.get(n.toLowerCase()) || [])].some(m => m !== selbst && nameVergleich(m, name).stufe === 'verschieden'));
    const geschw = kand.size ? geschwister(L, name, fAdr) : [], geschwZ = new Set(geschw.flatMap(g => g.fps));   // nur nötig, wenn es Namens-Kandidaten gibt (Laufzeit)
    for (const k of kand) {
      if (ausg(k)) {   // Abschluss 1.6.0 (Punkt 2): ausgeblendeter Kunde – nur Hinweis auf den behaltenen (Klärungsfall), nie sicher
        if (nameVergleich(name, k.name).stufe === 'verschieden' || adrGegen(k) === 'widerspruch') continue;
        const kb = behaltenVon(k); moeglich.push({ k: kb || k, grund: ausgGrund(kb), ausg: true }); continue;
      }
      if (ausZeilen(k, geschwZ)) continue;   // Runde 4 (I1): Kunde einer ähnlichen Gruppe dieser Datei (heute aus ihr angelegt) – zählt als jene Gruppe (unten)
      const nv = nameVergleich(name, nachName.get(k) ?? k.name); if (nv.stufe === 'verschieden') continue;
      const av = adrGegen(k);
      if (av === 'widerspruch' && vergeben(k)) continue;
      // Runde-3-Ruling 1 (Tabelle 4.3 Zeile 5): Kunden-Nrn. auf beiden Seiten befüllt und verschieden (die Nr. der Zeile ist im Bestand unbekannt) → nie sicher;
      // Name und Anschrift gleich → Klärungsfall, sonst neuer Kunde mit Hinweis
      if (nrs.length && kNrs(k).length && !nrs.some(n => kNrs(k).some(x => x.toLowerCase() === n.toLowerCase())) && av !== 'widerspruch') {   // Runde 4 (I2): alle Nrn. der Zeile
        if (nv.stufe === 'gleich' && av === 'gleich') moeglich.push({ k, grund: 'gleicher Name und Anschrift, andere Kunden-Nr.' });
        else { hinweise.push(['warnung', `Neuer Kunde, ähnlicher Kunde vorhanden: „${k.name}“${nrText(k)} mit anderer Kunden-Nr. (Datei: ${nrs.join(', ')}). Sind es dieselben, bitte später in der Klärungsliste zusammenführen.`]); aehnlichDb.push(k.id); }
        continue;
      }
      if (av === 'widerspruch') {
        if (nrs.length && kNrs(k).length) { hinweise.push(['warnung', `Neuer Kunde, ähnlicher Kunde vorhanden: „${k.name}“${nrText(k)} mit anderer Anschrift („${adrText(k)}“). Sind es dieselben, bitte später in der Klärungsliste zusammenführen.`]); aehnlichDb.push(k.id); }
        else moeglich.push({ k, grund: 'Anschrift weicht ab', adrKonflikt: true });
      } else if (nv.stufe === 'gleich' && av === 'gleich' && nrFremdDatei && !kNrs(k).length) moeglich.push({ k, grund: 'gleicher Name und Anschrift, Kunden-Nr. einer anderen Firma' });   // Runde 5 (M-1)
      else if (nv.stufe === 'gleich' && av === 'gleich') moeglich.push({ k, sicher: true });
      else moeglich.push({ k, grund: nv.stufe === 'gleich' ? 'gleicher Name, Anschrift nicht belegt' : 'ähnlicher Name' });
    }
    // Name und Anschrift gleich (sicher) bei genau einem Kunden: Kandidaten mit widersprechender Anschrift sind andere Kunden (Tabelle 4.3) und kein Grund
    // für einen Klärungsfall – sonst kippt die sichere Zuordnung, sobald ein solcher Kunde (z. B. vom Import selbst) angelegt ist
    // Runde 4 (I1, Simulator Seed 8): eine ähnlich benannte andere Gruppe derselben Datei an verträglicher Anschrift mit eigener Nr. (keine Nr. eines Kandidaten)
    // ist ein weiterer möglicher Kunde – wie ein Bestandskunde nach Ruling I1; schon im ersten Import Klärungsfall (sonst ist die Wiederholung anders, sobald jener angelegt ist)
    // behaltener Kunde zugleich selbst Kandidat: sicher → er gilt (ausgeblendeter entfällt); sonst bleibt nur der Eintrag „ausgeblendet zugunsten …“ (ein Kandidat, ein Grund)
    for (const m of moeglich.filter(x => x.ausg)) { if (!moeglich.includes(m)) continue; const da = moeglich.filter(x => x !== m && x.k === m.k);
      if (da.some(x => x.sicher)) moeglich.splice(moeglich.indexOf(m), 1); else for (const x of da) moeglich.splice(moeglich.indexOf(x), 1); }
    const realK = new Set(moeglich.map(m => m.k)), nrL = new Set(nrs.map(n => n.toLowerCase()));
    const sib = geschw.filter(g => g.nrs.some(n => !nrL.has(n.toLowerCase()) && ![...(dbNr[n.toLowerCase()] || [])].some(k => realK.has(k))));
    const kdS = moeglich.filter(m => !m.adrKonflikt).map(m => m.k);
    if (sib.length && kdS.length) return { stufe: 'klaerung', kandidaten: kdS, grund: 'mehrere mögliche Bestandskunden', erkanntUeber: 'Name und Anschrift',
      hinweise: [['warnung', `Ähnlicher Kunde in derselben Datei an verträglicher Anschrift: ${sib.slice(0, 3).map(g => `„${g.name}“ (Kunden-Nr. ${g.nrs.join(', ')}, Zeile ${g.zeilen[0]})`).join(', ')} – die Zuordnung zu „${kdS[0].name}“ ist nicht sicher.`]] };
    const sich = moeglich.filter(m => m.sicher);
    if (sich.length === 1 && moeglich.every(m => m.sicher || m.adrKonflikt)) moeglich.splice(0, moeglich.length, sich[0]);
    // Hinweise (ähnlicher Kunde mit anderer Anschrift) nur, wenn der Kunde neu angelegt wird
    if (moeglich.length > 1) return { stufe: 'klaerung', kandidaten: moeglich.map(m => m.k), grund: 'mehrere mögliche Bestandskunden', erkanntUeber: 'Name und Anschrift', hinweise: [] };
    if (moeglich.length === 1) {
      const m = moeglich[0];
      return m.sicher ? { stufe: 'sicher', k: m.k, kandidaten: [m.k], grund: 'Name und Anschrift gleich', erkanntUeber: 'Name und Anschrift gleich', hinweise: [] }
        : { stufe: 'klaerung', k: m.k, kandidaten: [m.k], grund: m.grund, erkanntUeber: 'Name', adrKonflikt: !!m.adrKonflikt, hinweise: [] };
    }
    const gleicheAdr = new Set(); for (const x of fAdr) for (const k of adrIdx.get(adrSchl(adrN(x))) || []) gleicheAdr.add(k);
    for (const k of gleicheAdr) hinweise.push(['info', `Neuer Kunde: gleiche Anschrift wie „${k.name}“${nrText(k)}, aber anderer Name.`]);
    return { stufe: 'neu', kandidaten: [], grund: '', erkanntUeber: '', hinweise, aehnlichDb };
  }
  function klaerungText(e, L) {
    const name = L[0].w.name, fa = L.map(z => z.adr).find(x => x && e.k && adrVergleich(x, e.k) === 'widerspruch') || L.map(z => z.adr).find(Boolean);
    const d = e.grund === 'gleiche Kunden-Nr., anderer Name' ? `Kunden-Nr. ${e.nrT} gehört im Bestand zu „${e.k.name}“ (Datei: „${name}“).`
      : e.grund === 'Anschrift weicht ab' ? `Kundenanschrift weicht ab: „${e.k.name}“${nrText(e.k)} hat „${adrText(e.k)}“, die Datei „${adrText(fa)}“.`
      : e.grund === 'mehrere mögliche Bestandskunden' ? `Mögliche Bestandskunden: ${e.kandidaten.map(k => `„${k.name}“${nrText(k)}`).join(', ')}.`
      : e.grund === 'gleicher Name und Anschrift, andere Kunden-Nr.' ? `Gleichnamiger Bestandskunde „${e.k.name}“${nrText(e.k)} mit gleicher Anschrift, aber anderer Kunden-Nr. (Datei: ${(L.map(z => z.w.nr).filter(Boolean)[0]) || '–'}).`
      : e.grund === 'gleicher Name und Anschrift, Kunden-Nr. einer anderen Firma' ? `Gleichnamiger Bestandskunde „${e.k.name}“ (ohne Kunden-Nr.) mit gleicher Anschrift; die Kunden-Nr. der Datei (${(L.map(z => z.w.nr).filter(Boolean)[0]) || '–'}) führt dieselbe Datei auch bei einer anderen Firma.`
      : /^in der Klärungsliste ausgeblendet/.test(e.grund) ? `Ein passender Bestandskunde wurde in der Klärungsliste ausgeblendet${/zugunsten/.test(e.grund) ? ` zugunsten von „${e.k.name}“${nrText(e.k)}` : ''}; er wird nicht automatisch wieder verwendet.`
      : e.grund === 'gleicher Name, Anschrift nicht belegt' ? `Gleichnamiger Bestandskunde „${e.k.name}“${nrText(e.k)}; die Anschrift lässt sich nicht vergleichen (fehlt auf einer Seite) und die Kunden-Nr. passt nicht.`
      : `Ähnlicher Bestandskunde: „${e.k.name}“${nrText(e.k)}.`;
    return [e.adrKonflikt ? 'konflikt' : 'warnung', `Zurückgestellt – Klärungsfall „${e.grund}“: ${d} Die Zeile wird nicht übernommen; die Entscheidung fällt später in der Klärungsliste.`];
  }
  const G = {};
  // z.nrs/z.knr vorbelegen: Zeilen ohne Kundennamen gehören zu keiner Gruppe
  for (const z of Z) { z.kunde = { stufe: 'neu', kandidaten: [], grund: '', erkanntUeber: '' }; z.nrs = []; z.knr = z.w.nr || ''; z.gk = txt(z.w.name).toLowerCase(); if (z.gk) (G[z.gk] = G[z.gk] || []).push(z); }
  // gleicher Name, verschiedene Kunden-Nrn. und widersprüchliche Anschriften = verschiedene Firmen (Spec 4.3, z. B. zwei „Elektro Müller GmbH“):
  // Gruppe nach Kunden-Nr. teilen und Teile mit verträglicher Anschrift wieder vereinen (ein Kunde mit mehreren Nrn. bleibt ein Kunde);
  // Zeilen ohne Nr. gehören zum ersten Teil mit verträglicher Anschrift, sonst bilden sie (nach Anschrift) eigene Teile
  for (const [nk, L] of Object.entries(G)) {
    const teile = [], nrTeil = new Map(), ohne = [];
    for (const z of L) { const n = z.w.nr && NR_OK.test(z.w.nr) ? z.w.nr.toLowerCase() : ''; if (!n) { ohne.push(z); continue; } if (!nrTeil.has(n)) { nrTeil.set(n, { zeilen: [], adr: null, n }); teile.push(nrTeil.get(n)); } const t = nrTeil.get(n); t.zeilen.push(z); t.adr = t.adr || z.adr; }
    if (!teile.length) continue;   // ganz ohne Kunden-Nr.: Gruppe nur über den Namen (wie bisher)
    const vertraeglich = (a, b) => !a.adr || !b.adr || adrVergleich(a.adr, b.adr) !== 'widerspruch';
    // Ruling B (Fix-Runde 2, Tabelle 4.3): eine im Bestand unbekannte Kunden-Nr. gehört nur dann zum selben Kunden wie eine andere Nr. der Gruppe,
    // wenn beide Anschriften befüllt und gleich sind – sofern der Bestand den Namen oder eine der Nrn. kennt (sonst z. B. gleichnamiger Zwilling ohne Anschrift)
    const streng = !!(dbName[nk] || []).length || teile.some(t => dbNr[t.n]);
    const nrVertraeglich = (a, b) => {
      if (!vertraeglich(a, b)) return false;
      const fremd = n => (nrNamenDatei.get(n) || new Set()).size > 1;   // Nr. führt in der Datei auch ein anderer Name (fremde Nr.): kein Unterscheidungsmerkmal
      if (!streng || !a.n || !b.n || a.n === b.n || fremd(a.n) || fremd(b.n)) return true;
      if (dbNr[a.n] && dbNr[b.n]) return [...dbNr[a.n]].some(k => dbNr[b.n].has(k));   // Runde 3: Nrn. verschiedener Bestandskunden – jede bestimmt ihren Kunden
      if (!!dbNr[a.n] !== !!dbNr[b.n]) return false;   // Runde-3-Ruling 1: unbekannte neben bekannter Nr. – nie derselbe Kunde (Nrn. verschieden), eigene Gruppe
      return !!(a.adr && b.adr) && adrVergleich(a.adr, b.adr) === 'gleich';
    };
    const C = [];
    for (const t of teile) { const c = C.find(c => c.every(x => nrVertraeglich(x, t))); if (c) c.push(t); else C.push([t]); }
    for (const z of ohne.filter(z => z.adr)) {   // mit Anschrift: zum einzigen verträglichen Teil, sonst eigener Teil
      const t = { zeilen: [z], adr: z.adr }, passt = C.filter(c => c.every(x => vertraeglich(x, t)));
      if (passt.length === 1) passt[0].push(t); else if (!passt.length) C.push([t]); else (C.unklar = C.unklar || []).push(z);
    }
    const unklar = [...(C.unklar || []), ...ohne.filter(z => !z.adr)];   // ohne Nr. und ohne (eindeutige) Anschrift
    if (C.length < 2) { if (unklar.length) C[0].push({ zeilen: unklar, adr: null }); if (C.length < 2) continue; }
    else if (unklar.length) C.push([{ zeilen: unklar, adr: null }]);   // bei mehreren Firmen gleichen Namens keiner zuordnen (eigene Gruppe, Erkennung über den Namen)
    delete G[nk];
    C.forEach((c, i) => { const key = i ? `${nk}#${i + 1}` : nk, zl = c.flatMap(t => t.zeilen).sort((a, b) => a.zeile - b.zeile); for (const z of zl) z.gk = key; G[key] = zl; });
  }
  const konflikte = [], nrGruppen = {}, umbenannt = new Set(), klaerG = [];
  const aehnlichVon = new Map(), aehnlichMerk = (kid, n) => { const l = aehnlichVon.get(kid) || []; if (!l.includes(n)) l.push(n); aehnlichVon.set(kid, l); };   // Bestandskunde → Kunden der Datei, nur per Hinweis verbunden
  const nrsVon = L => { const nrs = []; for (const z of L) { const n = z.w.nr; if (n && NR_OK.test(n) && !nrs.some(x => x.toLowerCase() === n.toLowerCase())) nrs.push(n); } return nrs; };   // unplausible Nr. (Fehlerzeile) nie übernehmen
  // Zwei Schritte, damit eine Wiederholung dasselbe Ergebnis hat: erst die Kunden mit Treffer über die Kunden-Nr. (hängen von keiner anderen Gruppe ab);
  // deren Umbenennungen gelten dann schon für die Namenssuche der übrigen Gruppen (Name nach der Übernahme; Vorauswahl um die neuen Wörter ergänzt)
  const vorab = new Map();
  // (Runde 4, I2: nur Ergebnisse über die Kunden-Nr. – führt die Nr. erkennbar zu einer anderen Gruppe, folgt die Namenssuche im zweiten Schritt wie ohne bekannte Nr.)
  for (const [nk, L] of Object.entries(G)) { const nrs = nrsVon(L); if (opt.kundeFest || nrs.some(n => dbNr[n.toLowerCase()])) { const e = kundeErkennen(L, nrs); if (opt.kundeFest || /^Kunden-Nr/.test(e.erkanntUeber || '')) vorab.set(nk, e); } }
  for (const [nk, e] of vorab) {
    if (e.stufe !== 'sicher' || !e.nrT) continue;
    const ka = G[nk].map(z => z.adr).find(Boolean), erg = ka && adrErgaenzt(e.k, ka);   // leere Felder der Anschrift werden ergänzt (Standard): gilt schon jetzt
    if (erg) kInfo.set(e.k, { ...kInfo.get(e.k), an: adrN(erg), leer: adrLeer(erg) });
    if (txt(e.k.name) === txt(G[nk][0].w.name)) continue;
    const k = e.k, n = G[nk][0].w.name, ns = nameSchluessel(n);
    nachName.set(k, n); kInfo.set(k, { ...kInfo.get(k), nw: new Set(ns.woerter).size, kl: ns.woerter.join('').length, zh: zeichen(ns.woerter.join('')) });
    for (const w of ns.woerter) merke(nameIdx, 'w:' + w, k);
    for (const c of [ns.woerter.join(''), ns.reihe.join('')]) merke(nameIdx, 'p:' + c.slice(0, 3), k);
  }
  for (const [nk, L] of Object.entries(G)) {
    const nrs = nrsVon(L);
    let e = vorab.get(nk) || kundeErkennen(L, nrs);
    // Runde 4 (I2): ein neuer Kunde übernimmt keine Nr., die im Bestand einem anderen Kunden gehört (sie gehört erkennbar einer anderen Gruppe der Datei);
    // z.nrs bleibt vollständig (Schlüssel der Klärungsfälle/Rückfragen gleich vor und nach dem Anlegen), z.nrsNeu = Nrn. des neuen Kunden.
    // Bliebe keine Nr. übrig („Kunden-Nr. fehlt“), bleibt es beim Klärungsfall „gleiche Kunden-Nr., anderer Name“ mit dem Eigentümer (Endlauf 102 L2 Z816)
    let nrsNeu = null;
    if (e.stufe === 'neu' && !opt.kundeFest) { const fremd = nrs.filter(n => dbNr[n.toLowerCase()]); if (fremd.length) {
      if (fremd.length === nrs.length) { const ow = [...new Set(fremd.flatMap(n => [...dbNr[n.toLowerCase()]]))]; e = { stufe: 'klaerung', k: ow[0], kandidaten: ow, nrT: fremd[0], grund: ow.length > 1 ? 'mehrere mögliche Bestandskunden' : 'gleiche Kunden-Nr., anderer Name', erkanntUeber: `Kunden-Nr. ${fremd[0]}`, hinweise: [] }; }
      else { nrsNeu = nrs.filter(n => !fremd.includes(n)); L[0].m.push(['warnung', `Kunden-Nr. ${fremd.join(', ')} gehört im Bestand zu ${fremd.map(n => [...dbNr[n.toLowerCase()]].map(x => `„${x.name}“`).join(', ')).join(', ')} und wird beim neuen Kunden „${L[0].w.name}“ nicht übernommen.`]); } } }
    const k = e.stufe === 'sicher' ? e.k : null;
    let nr = (nrsNeu || nrs)[0] || '';
    const kunde = { stufe: e.stufe, ...(k ? { dbId: k.id } : {}), kandidaten: e.kandidaten.map(x => x.id).sort(), grund: e.grund, erkanntUeber: e.erkanntUeber };
    if (e.nrT) nr = e.nrT;
    for (const h of e.hinweise) L[0].m.push(h);
    for (const kid of e.aehnlichDb || []) aehnlichMerk(kid, L[0].w.name);
    if (e.stufe === 'klaerung') { const t = klaerungText(e, L); for (const z of L) z.m.push(t); klaerG.push({ L, kunde, nrs, adr: L.map(z => z.adr).find(Boolean) || null }); }
    else if (k && e.nrT && txt(k.name) !== txt(L[0].w.name)) {   // Umbenennung nur bei gleicher Kunden-Nr. (und passender Anschrift): einzeln abwählbare Änderung
      for (const z of L) z.umbenannt = { alt: k.name, neu: L[0].w.name }; umbenannt.add(k.id);
      L[0].m.push(['warnung', `Kunden-Nr. ${nr}: Der Kundenname ist anders geschrieben („${k.name}“ → „${L[0].w.name}“); Kunden-Nr. und Anschrift passen. Die Umbenennung ist als Änderung vorgeschlagen.`]);
    } else if (k && e.erkanntUeber === 'Zusammenführung in der Vorschau' && txt(k.name) !== txt(L[0].w.name)) {   // G2: Ziel der Zusammenführung ist der Name aus der Datei
      for (const z of L) z.umbenannt = { alt: k.name, neu: L[0].w.name }; umbenannt.add(k.id);
      L[0].m.push(['warnung', `Kunde „${k.name}“ wird mit „${L[0].w.name}“ zusammengeführt und heißt danach „${L[0].w.name}“. Die Umbenennung ist als Änderung vorgeschlagen.`]);
    } else if (k && !e.nrT && !kNrs(k).length && txt(k.name) !== txt(L[0].w.name) && e.erkanntUeber === 'Name und Anschrift gleich'
      && nrs.some(n => !dbNr[n.toLowerCase()] && (nrNamenDatei.get(n.toLowerCase()) || new Set()).size < 2)) {
      // Runde 5: Bestandskunde ohne Nr., sicher über Name (gleicher Schlüssel) + Anschrift; die Nr. der Datei wird ergänzt – die Wiederholung erkennt ihn dann über
      // die Nr. und würde erst dann umbenennen. Deshalb gilt die Umbenennung (nur Schreibweise) schon jetzt als abwählbare Änderung (wie bei gleicher Nr.)
      for (const z of L) z.umbenannt = { alt: k.name, neu: L[0].w.name }; umbenannt.add(k.id);
      L[0].m.push(['warnung', `Kunde „${k.name}“ (ohne Kunden-Nr.) erkannt über Name und Anschrift; die Kunden-Nr. ${nrs.join(', ')} wird ergänzt und der Name in der Schreibweise der Datei („${L[0].w.name}“) übernommen – beides als Änderung vorgeschlagen.`]);
    } else if (k && !e.nrT) {
      const andereNr = nr && k.nr && nr.toLowerCase() !== String(k.nr).toLowerCase();
      L[0].m.push([andereNr ? 'warnung' : 'info', `Kunde „${L[0].w.name}“ gibt es schon${k.nr ? ` (Kunden-Nr. ${k.nr}${andereNr ? `, Datei: ${nr}` : ''})` : ''}, erkannt über ${e.erkanntUeber === 'Zusammenführung in der Vorschau' ? 'die Zusammenführung in der Vorschau' : 'Name und Anschrift'}: Die Anlagen werden mit ihm verknüpft.`]);
    }
    if (k) nr = k.nr || nr;
    for (const z of L) { z.kunde = kunde; z.kundeDb = k?.id || null; z.knr = z.w.nr || nr; z.nrs = nrs; if (nrsNeu) z.nrsNeu = nrsNeu; z.w.nr = nr; }
    if (nrs.length > 1) L[0].m.push(['info', `Der Kunde „${L[0].w.name}“ hat mehrere Kunden-Nrn. (${nrs.join(', ')}): Sie werden beim Kunden aufgeführt und den jeweiligen Anlagen zugeordnet.`]);
    if (!nr && !k && e.stufe !== 'klaerung') for (const z of L) z.m.push(['warnung', 'Kunden-Nr. fehlt: Der Kunde wird ohne Nummer angelegt (später über Name und Anschrift erkannt).']);   // Lücke (1.8.0): nicht zurückhalten
    if (!k && e.stufe !== 'klaerung') for (const x of nrsNeu || nrs) (nrGruppen[x.toLowerCase()] = nrGruppen[x.toLowerCase()] || []).push(nk);   // Runde 4: Klärungsgruppe legt nichts an, belegt keine Nr.
    const kz = L.map(z => z.w.kz).find(Boolean) || '';
    for (const z of L) { if (z.w.kz && kz && z.w.kz.toLowerCase() !== kz.toLowerCase()) z.m.push(['warnung', `Kürzel „${z.w.kz}“ weicht vom Kürzel „${kz}“ desselben Kunden ab (das erste gilt).`]); z.w.kz = kz; }
    if (L.length > 1) L[0].m.push(['info', `Der Kunde „${L[0].w.name}“ kommt in ${L.length} Zeilen vor und wird einmal angelegt.`]);
  }
  for (const [nr, nks0] of Object.entries(nrGruppen)) {
    const nks = [...new Set(nks0)]; if (nks.length < 2) continue;
    konflikte.push({ art: 'nr', nr: G[nks[0]][0].nrs.find(x => x.toLowerCase() === nr) || nr, namen: nks.map(x => G[x][0].w.name), zeilen: Object.fromEntries(nks.map(x => [G[x][0].w.name, G[x].map(z => z.zeile)])) });
    for (const nk of nks.slice(1)) for (const z of G[nk]) z.m.push(['fehler', `Kunden-Nr. ${nr} gehört schon zu „${G[nks[0]][0].w.name}“ (Zeile ${G[nks[0]][0].zeile}); Kundennummern müssen eindeutig sein.`]);
  }
  // Runde 5 (I-1): Nr. einer Klärungsgruppe, die die Datei auch bei einer anderen Gruppe führt – nicht blockierender Hinweis; die Klärung übernimmt sie nie (nrsMehrfach)
  const alleNr = new Map(); for (const [nk, L] of Object.entries(G)) for (const n of L[0].nrs || []) { const x = n.toLowerCase(); if (!alleNr.has(x)) alleNr.set(x, new Set()); alleNr.get(x).add(nk); }
  const nrHinweis = new Set();
  for (const e of klaerG) { const nk = e.L[0].gk; e.nrsMehrfach = [];
    for (const n of e.nrs) { const andere = [...(alleNr.get(n.toLowerCase()) || [])].filter(x => x !== nk); if (!andere.length) continue; e.nrsMehrfach.push(n);
      const t = `Kunden-Nr. ${n} steht in der Datei auch bei ${andere.map(x => `„${G[x][0].w.name}“ (Zeile ${G[x][0].zeile})`).join(', ')}; sie wird bei der Klärung nicht übernommen.`;
      for (const z of e.L) z.m.push(['warnung', t]);
      if (!nrHinweis.has(n.toLowerCase())) { nrHinweis.add(n.toLowerCase()); const nks = [nk, ...andere]; konflikte.push({ art: 'nr_klaerung', nr: n, namen: nks.map(x => G[x][0].w.name), zeilen: Object.fromEntries(nks.map(x => [G[x][0].w.name, G[x].map(z => z.zeile)])) }); } } }
  const kzn = {}; for (const [nk, L] of Object.entries(G)) if (L[0].w.kz) (kzn[L[0].w.kz.toLowerCase()] = kzn[L[0].w.kz.toLowerCase()] || []).push(nk);
  for (const nks of Object.values(kzn)) if (nks.length > 1) for (const nk of nks) G[nk][0].m.push(['warnung', `Kürzel „${G[nk][0].w.kz}“ gehört zu ${nks.length} verschiedenen Kunden.`]);
  // ähnliche Schreibweisen (Datei untereinander und gegen den Bestand)
  const pool = {};
  for (const [nk, L] of Object.entries(G)) pool[nk] = { name: L[0].w.name, quelle: 'Datei', nrs: [...L[0].nrs], zeilen: L.map(z => z.zeile), db: L[0].kundeDb, key: nkey(L[0].w.name) };   // Schlüssel aus dem Namen (geteilte Gruppen: „name#2“)
  for (const k of aktivK) { if (umbenannt.has(k.id)) continue; const nk = txt(k.name).toLowerCase(); if (pool[nk]) { pool[nk].quelle = 'Datei und Bestand'; pool[nk].db = k.id; } else pool[nk] = { name: k.name, quelle: 'Bestand', nrs: [k.nr, ...(k.nrs || [])].filter(Boolean), zeilen: [], db: k.id, key: nkey(nk) }; }
  const keys = Object.keys(pool), eltern = Object.fromEntries(keys.map(x => [x, x]));
  const wurzel = x => { while (eltern[x] !== x) { eltern[x] = eltern[eltern[x]]; x = eltern[x]; } return x; };
  const eimer = {}; for (const x of keys) (eimer[pool[x].key.slice(0, 2)] = eimer[pool[x].key.slice(0, 2)] || []).push(x);
  // G2: Paare, deren beide Namen schon in derselben Zusammenführung stehen, sind erledigt (sonst bliebe die Gruppe nach „Zusammenführen“ stehen)
  const zgr = new Map(); (opt.zusammen || []).forEach((e, gi) => { for (const n of [...(e.namen || []), e.ziel]) if (txt(n)) zgr.set(txt(n).toLowerCase(), gi); });
  const erledigt = (x, y) => { const a = zgr.get(txt(pool[x].name).toLowerCase()), b = zgr.get(txt(pool[y].name).toLowerCase()); return a !== undefined && a === b; };
  for (const L of Object.values(eimer)) for (const [i, j] of aehnlichePaare(L.map(x => pool[x].key), L.map(x => pool[x].quelle === 'Bestand'))) if (!erledigt(L[i], L[j])) eltern[wurzel(L[i])] = wurzel(L[j]);
  const cl = {}; for (const x of keys) (cl[wurzel(x)] = cl[wurzel(x)] || []).push(x);
  const aehnlich = [];
  for (const L of Object.values(cl)) {
    if (L.length < 2 || !L.some(x => pool[x].quelle !== 'Bestand')) continue;
    const dbn = L.filter(x => pool[x].db).map(x => pool[x].name);
    aehnlich.push({ namen: L.map(x => ({ name: pool[x].name, quelle: pool[x].quelle, nrs: pool[x].nrs, zeilen: pool[x].zeilen })), ziele: dbn.length ? dbn : L.map(x => pool[x].name) });
    const qn = L.slice(0, MAX_AEHNLICH + 1).map(y => `„${pool[y].name}“`), weitere = L.length - 1 - MAX_AEHNLICH;   // Meldung je Zeile gekappt (große Gruppen)
    const andere = i => qn.filter((_, j) => j !== i).slice(0, MAX_AEHNLICH).join(', ') + (weitere > 0 ? ` und ${weitere} weitere` : '');
    L.forEach((x, i) => { if (pool[x].zeilen.length) G[x][0].m.push(['warnung', `Kunde „${pool[x].name}“ kommt in ähnlicher Schreibweise vor: ${andere(i)}. Bitte prüfen und ggf. zusammenführen.`]); });
    const dateiNamenG = L.filter(x => pool[x].quelle === 'Datei').map(x => pool[x].name);
    for (const x of L) if (pool[x].quelle === 'Bestand' && pool[x].db) for (const n of dateiNamenG) aehnlichMerk(pool[x].db, n);
  }
  // Kundenanschrift ergänzen
  for (const L of Object.values(G)) {
    const mit = L.find(z => z.adr);
    for (const z of L) {
      if (!z.adrLeer) continue;
      if (mit) { z.adr = mit.adr; z.m.push(['info', `Keine Kundenanschrift angegeben: Es gilt die Anschrift aus Zeile ${mit.zeile}.`]); }
      else if (z.kundeDb) z.m.push(['info', 'Keine Kundenanschrift angegeben: Der Kunde ist schon angelegt, seine Anschrift bleibt.']);
      else { const st = L.map(x => x.stand).find(Boolean); if (st) { z.adr = { ...st }; z.m.push(['warnung', 'Keine Kundenanschrift angegeben: Die Objektanschrift (Standort) wird als Kundenanschrift übernommen.']); } else z.m.push(['warnung', 'Weder Kundenanschrift noch Standort angegeben: Die Anschrift bleibt leer.']); }
    }
  }
  for (const z of Z) {   // Objektanschrift
    const kAdr = z.adr || (z.kundeDb ? (({ strasse, plz, ort }) => ({ strasse, plz, ort }))(dbK.find(k => k.id === z.kundeDb) || {}) : null);
    if (z.stand && kAdr && adrVergleich(z.stand, kAdr) === 'gleich') z.m.push(['info', 'Standort entspricht der Kundenanschrift.']);
    // ohne Standort erhält ein neues Objekt die Kundenanschrift, gekennzeichnet als abgeleitet (objekt.adresseVomKunden): ein späterer echter Standort ersetzt sie
    if (!z.stand) { z.objAdr = kAdr ? { ...kAdr } : null; z.objAdrVomKunde = !!kAdr && !adrLeer(kAdr); if (!z.w.sstr && !z.w.sort) z.m.push(['info', 'Kein Standort angegeben: Das Objekt erhält die Kundenanschrift.']); }
    else z.objAdr = z.stand;
  }
  // doppelte Anlagennummern in der Datei
  const anrGes = {}, anrKernGes = {};
  for (const z of Z) if (z.w.anr) {
    const k = anrRein(z.w.anr), kk = anrKern(z.w.anr), f = anrKernGes[kk];
    if (anrGes[k]) z.m.push(['warnung', `Anlagennummer ${z.w.anr} steht schon in Zeile ${anrGes[k]}.`]); else anrGes[k] = z.zeile;
    if (f && anrRein(f.anr) !== k) z.m.push(['info', `Anlagennummer ${z.w.anr} ähnelt ${f.anr} aus Zeile ${f.zeile} (führende Nullen/Trennzeichen); bitte prüfen.`]); else if (!f) anrKernGes[kk] = { anr: z.w.anr, zeile: z.zeile };
  }

  // --- Abgleich mit dem Bestand (Tabelle 4.4): anlagenabgleich.js ordnet je Anlage zu (sicher/klaerung/neu), hier folgen Änderungen,
  //     Meldungen und Rückfragen zu doppelten Anlagennummern (Bestand oder Datei; Standard „zusätzliche Anlage“, nie zusammengeführt)
  const dbO = db.objekte || [], oIdx = new Map(dbO.map(o => [o.id, o]));
  const dbA = (db.anlagen || []).map(a => { const o = oIdx.get(a.objekt) || {}; return { ...a, anr: anrKern(a.anr) ? a.anr : '', _o: o, _kunde: a.kunde || oKunden(o)[0], _ok: norm(o.name) }; }), aIdx = new Map(dbA.map(a => [a.id, a]));
  const proK = new Map(); for (const a of dbA) { if (!proK.has(a._kunde)) proK.set(a._kunde, []); proK.get(a._kunde).push(a); }
  const eigene = z => z.kundeDb ? proK.get(z.kundeDb) || [] : [];
  for (const z of Z) for (const ob of z.ob) Object.assign(ob, { vorhanden: false, diff: [], dbId: null, doppelt: null, imObjekt: false, perAnr: false });
  const { benutzt } = anlagenErkennen(Z, dbA, { typen, extra: VL.typen || {}, fest: opt.anlageFest, herkunft: opt.herkunft || null });
  // Lastenheft 16.12.2026 (G3): neuer bzw. anderer Kunde am bekannten Objekt = Kundenwechsel. Eindeutig ist er bei gleicher (normalisierter)
  // Objektanschrift, gleichem Anlagentyp, genau einer solchen Anlage am Objekt und gleicher oder fehlender Anlagennummer: Die Anlage bleibt mit
  // Historie, Prüfungen und Mängeln und wechselt zum neuen Kunden. Mehrere Anlagen dieses Typs oder abweichende Nummer → Klärungsfall „kundenwechsel?“.
  const objAdrGleich = (o, adr) => { const A = adrN(adr), B = adrN(o); return !!(A.str && B.str) && adrVergleichN(A, B) === 'gleich'; };
  for (const z of Z) z.ob.forEach(ob => {
    if (ob.doppelt || ob.zuordnung?.stufe !== 'neu' || z.kunde?.stufe === 'klaerung' || !z.objAdr || z.objAdrVomKunde || opt.anlageFest === 'neu') return;   // nur ein echter Standort (keine aus der Kundenanschrift abgeleitete)
    const O = new Set(dbO.filter(o => !o.adresseVomKunden && objAdrGleich(o, z.objAdr)).map(o => o.id)); if (!O.size) return;
    const amObjekt = dbA.filter(a => !a.ehemalig && O.has(a.objekt) && a.typ === ob.typ), fremd = amObjekt.filter(a => a._kunde !== z.kundeDb);
    if (!fremd.length || fremd.length !== amObjekt.length) return;   // eigene Anlage gleichen Typs dort: das ist kein Kundenwechsel
    const ak = anrRein(ob.anr), passt = fremd.filter(a => !ak || !anrRein(a.anr) || anrRein(a.anr) === ak);
    if (O.size === 1 && amObjekt.length === 1 && passt.length === 1 && !benutzt.has(passt[0].id)) {
      const a = passt[0]; ob.dbId = a.id; benutzt.set(a.id, { z, ob });
      ob.kundenwechsel = { anlage: a.id, objekt: a.objekt, alt: a._kunde, neu: z.kundeDb || null };
      ob.zuordnung = { stufe: 'sicher', kandidaten: [a.id], grund: 'Kundenwechsel am Objekt', erkanntUeber: 'gleiche Objektanschrift und Anlagentyp, anderer Kunde', hinweise: [] };
    } else ob.zuordnung = { stufe: 'klaerung', art: 'kundenwechsel?', kandidaten: [...new Set(amObjekt.map(a => a.id))].sort(), grund: 'Kundenwechsel am Objekt?', erkanntUeber: 'gleiche Objektanschrift und Anlagentyp, anderer Kunde', hinweise: [] };
  });
  const tName = k => typen[k]?.name || k || '';
  const kName = id => (dbK.find(k => k.id === id) || {}).name || '';
  const kundeTeil = z => z.nrs?.length ? z.nrs.map(x => x.toLowerCase()).sort().join('/') : nameSchluessel(z.w.name).schluessel || '-';
  const anrIdx = new Map(), kernIdx = new Map(); for (const a of dbA) { const k = anrRein(a.anr); if (k) { if (!anrIdx.has(k)) anrIdx.set(k, []); anrIdx.get(k).push(a); const kk = anrKern(a.anr); if (!kernIdx.has(kk)) kernIdx.set(kk, []); kernIdx.get(kk).push(a); } }
  /** Rückfrage doppelte ANr. fall 'neu': Anlage wird neu angelegt (wahl 'zusaetzlich' | 'spaeter'); fall 'ergaenzen': Anlage ist zugeordnet (dbId),
   *  die ANr aus der Datei gehört im Bestand einem anderen Kunden (wahl 'ohne_anr' | 'anr_ergaenzen'). Standard nie „zusammenführen“. */
  const rueckfrage = (z, i, ob, fall, b, fr, dbId) => {
    const w = z.w, ok = norm(w.bez), ak = anrRein(ob.anr);
    const imp = { anr: ob.anr, bez: `${typen[ob.typ]?.kurz || ob.typ} ${ob.anr}`, typ: ob.typ, kunde: w.name, objekt: w.bez };
    const vorh = b ? { id: b.id, anr: b.anr, bez: b.bez || '', typ: b.typ || '', kunde: kName(b._kunde), objekt: b._o.name || '' }
      : { id: null, zeile: fr.z.zeile, anr: fr.ob.anr, bez: `${typen[fr.ob.typ]?.kurz || fr.ob.typ} ${fr.ob.anr}`, typ: fr.ob.typ, kunde: fr.z.w.name, objekt: fr.z.w.bez, ...(fr.ob.dbId ? { dbId: fr.ob.dbId } : {}) };   // dbId: die obere Zeile ist einer vorhandenen Anlage zugeordnet
    const andererKunde = b ? b._kunde !== z.kundeDb || !z.kundeDb : fr.z.gk !== z.gk;
    const unterschiede = [andererKunde ? `Kunde: „${vorh.kunde}“ ↔ „${imp.kunde}“` : '', norm(vorh.objekt) !== ok || andererKunde ? `Objekt: „${vorh.objekt}“ ↔ „${imp.objekt}“` : '',
      vorh.typ !== imp.typ ? `Typ: ${tName(vorh.typ)} ↔ ${tName(imp.typ)}` : ''].filter(Boolean);
    let schluessel = ['anr_doppelt', kundeTeil(z), ok || '-', ak, ob.typ].join('|'); if (rfSchl.has(schluessel)) schluessel += '|' + z.zeile; rfSchl.add(schluessel);
    rueckfragen.push({ schluessel, zeile: z.zeile, ob: i, art: 'anr_doppelt', fall, ...(dbId ? { dbId } : {}), quelle: b ? 'bestand' : 'datei', vorhanden: vorh, importiert: imp, unterschiede, wahl: fall === 'ergaenzen' ? 'ohne_anr' : 'zusaetzlich' });
    ob.rueckfrage = schluessel;
    z.m.push(['warnung', `Anlagennummer ${ob.anr} gibt es schon: ${b ? `${aText(b)} von „${vorh.kunde}“` : `Zeile ${vorh.zeile} (${tName(vorh.typ)}, Objekt „${vorh.objekt}“)`}. Rückfrage: Standard ist ${fall === 'ergaenzen'
      ? '„ohne Anlagennummer“ (die Anlage wird zugeordnet, die Nummer nicht ergänzt)' : '„zusätzliche Anlage“ (eigene Anlage mit derselben Nummer)'}; nie zusammengeführt.`]);
  };
  // vorhandene Anlage der Rückfrage: eigener Kunde vor fremdem, gleich/ähnlich benanntes Objekt vor anderem (Runde 3: sonst zeigt die Rückfrage die falsche Anlage)
  const objFern = (z, a) => bezVergleich(a._o.name || '', z.w.bez).stufe === 'verschieden';
  const bestMit = (z, ak, ohne, typ = '') => ak ? (anrIdx.get(ak) || []).filter(a => a.id !== ohne).sort((x, y) => (x._kunde !== z.kundeDb) - (y._kunde !== z.kundeDb) || objFern(z, x) - objFern(z, y) || (!!typ && x.typ !== typ) - (!!typ && y.typ !== typ) || benutzt.has(x.id) - benutzt.has(y.id) || String(x.id).localeCompare(String(y.id))) : [];   // … gleicher Typ vor anderem (Runde 3, D6)
  const aehnlicheAnr = (z, ob) => {   // Spec 4.2: ähnliche Anlagennummer im Bestand (führende Nullen/Trennzeichen) nur als Hinweis
    const ak = anrRein(ob.anr); if (!ak) return;
    const L = (kernIdx.get(anrKern(ob.anr)) || []).filter(a => anrRein(a.anr) !== ak && a.id !== ob.dbId);
    if (L.length) z.m.push(['info', `Ähnliche Anlagennummer im Bestand: ${L.slice(0, 3).map(a => `${aText(a)} von „${kName(a._kunde)}“`).join(', ')} (führende Nullen/Trennzeichen); keine Zuordnung.`]);
  };
  const anrDatei = new Map(), rueckfragen = [], rfSchl = new Set();
  const aText = a => `„${a.bez || tName(a.typ)}“ (${tName(a.typ)}, ${txt(a.anr) ? 'Anl.-Nr. ' + a.anr : 'ohne Anl.-Nr.'}, Objekt „${a._o.name || ''}“)`;
  // Kunden-Nr., die in derselben Datei auch ein anderer Kundenname führt oder die im Bestand einem anderen Kunden gehört: nie als weitere Nr. bzw. Nr. der Anlage
  const nrGk = new Map(); for (const z of Z) if (z.gk && z.w.nr) { const n = String(z.roh?.nr || z.w.nr).toLowerCase(); if (!nrGk.has(n)) nrGk.set(n, new Set()); nrGk.get(n).add(z.gk); }
  const nrFremd = (n, z) => { const x = String(n).toLowerCase(); return [...(nrGk.get(x) || [])].some(g => g !== z.gk) || [...(dbNr[x] || [])].some(k => k.id !== z.kundeDb); };
  const kKonflikt = new Set();
  // Bezeichnungen je zugeordnetem Objekt aus allen Zeilen: umbenannt wird nur, wenn alle Zeilen dieselbe neue Bezeichnung tragen
  // (verschiedene Schreibweisen desselben Objekts in einer Datei würden es sonst bei jeder Wiederholung hin- und herbenennen)
  const oNamen = new Map();
  // Ein Klärungsfall in diesem Objekt oder eine neue Anlage, die über den bisherigen Namen ins Objekt kommt, verhindert die Umbenennung ebenfalls
  // (die Wiederholung sähe sonst ein umbenanntes Objekt und entschiede anders)
  const oMerk = (oid, n) => { if (!oid) return; if (!oNamen.has(oid)) oNamen.set(oid, new Set()); oNamen.get(oid).add(n); };
  for (const z of Z) for (const ob of z.ob) {
    if (ob.doppelt) continue;
    if (ob.dbId) oMerk(aIdx.get(ob.dbId)?.objekt, norm(z.w.bez));
    else if (ob.zuordnung?.stufe === 'klaerung') for (const id of ob.zuordnung.kandidaten) { const a = aIdx.get(id); if (a) { oMerk(a.objekt, norm(z.w.bez)); oMerk(a.objekt, norm(a._o.name)); } }
    else if (z.kundeDb) for (const o of dbO) if (oHat(o, z.kundeDb) && [o.name, ...(o.aliase || [])].some(n => norm(n) === norm(z.w.bez))) oMerk(o.id, norm(z.w.bez));
  }
  const zNr = new Map(Z.map(x => [x.zeile, x]));   // Zeile nach Nummer (Doppelzeilen-Prüfung)
  // Runde 3 (D8): Zonen je Objekt (Kennung bzw. Kunde + Bezeichnung) aus allen Zeilen – verschiedene Zonen für dasselbe Objekt in einer Datei ändern die Zone nicht
  const zonenId = new Map(), zonenName = new Map(), zMerk = (m, k, v) => { if (!v) return; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(norm(v)); };
  for (const z of Z) { zMerk(zonenName, `${z.kundeDb}|${norm(z.w.bez)}`, z.w.fz); for (const ob of z.ob) if (ob.dbId) zMerk(zonenId, aIdx.get(ob.dbId)?.objekt, z.w.fz); }
  const zoneEinig = (z, oid) => (zonenName.get(`${z.kundeDb}|${norm(z.w.bez)}`)?.size || 0) <= 1 && (zonenId.get(oid)?.size || 0) <= 1;
  for (const z of Z) {
    const w = z.w, ok = norm(w.bez);
    z.kdiff = [];
    z.ob.forEach((ob, i) => {
      const nm = `„${w.bez}“ (${ob.typName}${ob.anr ? ', Anl.-Nr. ' + ob.anr : ''})`, zo = ob.zuordnung, ak = anrRein(ob.anr);
      if (ob.doppelt) { z.m.push(['warnung', `Anlage ${nm} steht schon in Zeile ${ob.doppelt} (gleiches Objekt, gleicher Typ, ${ob.anr ? 'gleiche' : 'keine'} Anlagennummer) und wird nicht doppelt angelegt. Ist es eine weitere Anlage, bitte über „Korrigieren“ eine eigene Anlagennummer eintragen.`]); return; }
      const merkeAnr = () => { if (ak && !anrDatei.has(ak)) anrDatei.set(ak, { z, ob }); };
      if (z.kunde.stufe === 'klaerung') { merkeAnr(); return; }   // Teil des Kunden-Klärungsfalls: keine Anlagenerkennung, keine Rückfrage
      if (zo.stufe === 'klaerung') {
        z.m.push(['warnung', `Zurückgestellt – Klärungsfall „${zo.grund}“: Anlage ${nm}. Mögliche ${zo.kandidaten.length === 1 ? 'Anlage' : 'Anlagen'} im Bestand: ${zo.kandidaten.map(id => aText(aIdx.get(id))).join(', ')}. Die Anlage wird nicht übernommen; die Entscheidung fällt später in der Klärungsliste.`]);
        merkeAnr(); return;
      }
      if (ob.dbId) {
        const a = aIdx.get(ob.dbId); ob.vorhanden = true;
        const add = (k, feld, alt, neu, wert = neu, ziel = 'anlage') => ob.diff.push({ k, feld, alt: txt(alt), neu: txt(neu), wert, ziel, art: txt(alt) ? 'geaendert' : 'ergaenzt' });
        if (ob.kundenwechsel) {   // G3: Vertragskunde wechselt; der bisherige Kunde bleibt am Objekt (ohne Vertrag)
          ob.diff.push({ k: 'kundenwechsel', feld: 'Kunde (Kundenwechsel am Objekt)', alt: kName(ob.kundenwechsel.alt), neu: w.name, wert: ob.kundenwechsel, ziel: 'anlage', art: 'geaendert' });
          z.m.push(['warnung', `Kundenwechsel am Objekt: Anlage ${nm} gehört bisher zu „${kName(ob.kundenwechsel.alt)}“ und wechselt zu „${w.name}“. Sie bleibt mit Prüfungen und Mängeln erhalten; „${kName(ob.kundenwechsel.alt)}“ bleibt am Objekt (ohne Vertrag).`]);
        }
        // Reaktivierung (Spec 4.6): gekündigte Anlage („Kein Wartungsvertrag“, mit oder ohne Vermerk) steht sicher zugeordnet wieder in der Liste →
        // eine Änderung „wieder unter Vertrag“ mit Vertrag/Intervall aus der Datei, sonst aus gekuendigt.vorher; ohne beides bleibt sie ohne Vertrag
        let reakt = null;
        if (a.vertrag === OHNE_VERTRAG && z.vertrag !== OHNE_VERTRAG) {
          const v = a.gekuendigt?.vorher, ausDatei = z.nq !== null, vertrag = z.vertrag || (v ? txt(v.vertrag) : null);
          if (vertrag !== null && vertrag !== OHNE_VERTRAG) {
            reakt = { vertrag, soll: ausDatei ? z.soll : (v?.soll || [true, true, true, true]), intervall: ausDatei ? (z.intervall ?? null) : (v?.intervall ?? null), start: ausDatei ? null : (v?.start ?? null) };
            ob.diff.push({ k: 'reaktivieren', feld: 'Wieder unter Vertrag', alt: OHNE_VERTRAG, neu: `${vertrag || 'Vertrag leer'}, Wartungsquartale ${qText(reakt.soll)}${reakt.intervall ? `, ${reakt.intervall} Monate` : ''}`, wert: reakt, ziel: 'anlage', art: 'geaendert' });
            z.m.push(['warnung', `Anlage ${nm} war ohne Wartungsvertrag (gekündigt) und steht wieder in der Liste: Sie wird wieder unter Vertrag geführt (${z.vertrag ? 'Vertrag aus der Datei' : 'Vertrag wie vor der Kündigung'}, ${ausDatei ? 'Intervall aus der Datei' : 'Intervall wie vor der Kündigung'}).`]);
          } else z.m.push(['warnung', `Anlage ${nm} ist ohne Wartungsvertrag (gekündigt) und steht in der Liste; der Vertrag ist unbekannt (weder in der Datei angegeben noch bei der Kündigung gemerkt). Sie bleibt ohne Vertrag; bitte prüfen.`]);
        }
        if (z.techniker && norm(a.techniker) !== norm(z.techniker)) add('techniker', 'Techniker', a.techniker, z.techniker);
        if (!reakt && z.vertrag && norm(a.vertrag) !== norm(z.vertrag)) {
          add('vertrag', 'Vertrag', a.vertrag, z.vertrag);
          if (z.vertrag === OHNE_VERTRAG) {   // Kündigung über die Datei: beim Übernehmen mit Vermerk gekuendigt { …, vorher } (Review Task 4)
            ob.diff.at(-1).kuendigung = true;
            z.m.push(['warnung', `Anlage ${nm} (Vertrag „${txt(a.vertrag) || 'leer'}“) wird laut Datei gekündigt (ausgeblendet): Vertrag „${OHNE_VERTRAG}“; der bisherige Stand wird gemerkt.`]);
          }
        }
        if (z.zeit !== null && Math.abs((+a.zeit || 0) - z.zeit) > 0.009) add('zeit', 'Wartungszeit im Jahr (h)', a.zeit ? String(a.zeit).replace('.', ',') : '', String(z.zeit).replace('.', ','), z.zeit);
        if (!reakt && z.soll && JSON.stringify(a.soll || [true, true, true, true]) !== JSON.stringify(z.soll)) add('soll', 'Wartungsquartale', qText(a.soll || [true, true, true, true]), qText(z.soll), z.soll);
        if (!reakt && z.intervall && +a.intervall !== z.intervall && !(!a.intervall && z.soll && z.intervall === Math.round(12 / Math.max(1, z.soll.filter(Boolean).length)) && JSON.stringify(a.soll || [true, true, true, true]) === JSON.stringify(z.soll)))
          add('intervall', 'Wt-Intervall (Monate)', a.intervall || '', String(z.intervall), z.intervall);
        if (w.her && norm(a.hersteller) !== norm(w.her)) add('hersteller', 'Fabrikat', a.hersteller, w.her);
        if (w.typ && norm(a.modell) !== norm(w.typ)) add('modell', 'Typ der Zentrale', a.modell, w.typ);
        if (ob.anr && !txt(a.anr) && !zo.anrAnderswo) add('anr', 'Anlagennummer', '', ob.anr);
        if (z.knr && norm(a.knr) !== norm(z.knr) && z.nrs.length > 1 && !nrFremd(z.knr, z)) add('knr', 'Kunden-Nr. der Anlage', a.knr, z.knr);
        if (w.fz && norm(a._o.zone) !== norm(w.fz) && zoneEinig(z, a.objekt)) add('zone', 'Zone', a._o.zone, w.fz, w.fz, 'objekt');
        // Umbenennung nur bei wirklich anderer Bezeichnung: Schreibvarianten desselben Namens (Abkürzung „Hs. 9“ ↔ „Haus 9“, Zusatz „Klinikum Unteranlage“
        // ↔ „Klinikum“) benennen nie um (Fix-Runde 2, Punkt D: sonst je nach Reihenfolge der Listen andere Objektnamen bzw. Umbenennung hin und her)
        if (ob.perAnr && w.bez && norm(a._o.name) !== ok && bezVergleich(a._o.name || '', w.bez).stufe === 'verschieden' && oNamen.get(a.objekt)?.size === 1 && !dbO.some(o => oHat(o, a._kunde) && o.id !== a.objekt && norm(o.name) === ok) && !(a._o.aliase || []).some(n => norm(n) === ok)) add('oname', 'Objektbezeichnung', a._o.name, w.bez, w.bez, 'objekt');
        if (z.stand && a._o.adresseVomKunden && !adrLeer(z.stand)) { if (adrVergleich(z.stand, a._o) !== 'gleich') ob.diff.push(ersetzeAbgeleitet(a._o, z.stand)); }   // abgeleitete Anschrift: echter Standort ersetzt sie
        else if (z.stand) {   // vorhandene Objektanschrift bleibt: Widerspruch = Konflikt, nur leere Felder werden ergänzt
          if (adrVergleich(z.stand, a._o) === 'widerspruch') { const t = `Objektanschrift von „${a._o.name || w.bez}“ weicht ab (vorhanden: „${adrText(a._o)}“, Datei: „${adrText(z.stand)}“): Die vorhandene Anschrift bleibt.`; if (!z.m.some(x => x[1] === t)) z.m.push(['konflikt', t]); }
          else { const e = adrErgaenzt(a._o, z.stand); if (e) ob.diff.push({ k: 'oadr', feld: 'Objektanschrift', alt: adrText(a._o), neu: adrText(e), wert: e, ziel: 'objekt', art: 'ergaenzt' }); }
        }
        if (ob.diff.length) { const ne = ob.diff.filter(d => d.art === 'ergaenzt').length, ng = ob.diff.length - ne; z.m.push([ng ? 'warnung' : 'info', `Anlage ${nm} gibt es schon (erkannt über ${zo.erkanntUeber}): ${[ne ? `${ne} Ergänzung(en)` : '', ng ? `${ng} Änderung(en)` : ''].filter(Boolean).join(' und ')}.`]); }
        else z.m.push(['info', `Anlage ${nm} gibt es schon; keine Änderungen.`]);
        if (a.ehemalig) z.m.push(['warnung', `Anlage ${nm} ist als ehemalig gekennzeichnet; sie wird wieder als betreut geführt.`]), ob.diff.push({ k: 'ehemalig', feld: 'Ehemalig', alt: 'ja', neu: 'nein', wert: false, ziel: 'anlage', art: 'geaendert' });
        for (const h of zo.hinweise) if (h === 'Typbezeichnung anders geschrieben') z.m.push(['info', `Anlage ${nm}: Typbezeichnung anders geschrieben (vorhanden „${zo.typBestand}“, Datei „${ob.typText}“).`]);
        if (zo.anrAnderswo) rueckfrage(z, i, ob, 'ergaenzen', bestMit(z, ak, a.id)[0], null, a.id);   // ANr gehört einem anderen Kunden: nicht ergänzen
        aehnlicheAnr(z, ob); merkeAnr(); return;
      }
      // vorhandene Anlage steht schon in einer anderen Zeile (gleiche ANr; oder Zeile ohne ANr und keine andere freie Anlage dieses Typs im Objekt: gekürzte Doppelzeile, Fix-Runde 2)
      const frei = !ak && z.kundeDb && eigene(z).some(a => a._ok === ok && a.typ === ob.typ && !benutzt.has(a.id));
      // … nicht, wenn der Standort der Zeile der eigenen Anschrift jenes Objekts widerspricht (zweites gleichnamiges bzw. umgezogenes Objekt, Runde 3)
      const standPasst = a => !z.stand || a._o.adresseVomKunden || adrVergleich(z.stand, a._o) !== 'widerspruch';
      const datenGleich = a => !datenWiderspruch(z, zNr.get(benutzt.get(a.id)) || z);   // Runde 3: andere Daten → keine Doppelzeile
      const d = z.kundeDb && eigene(z).find(a => a._ok === ok && a.typ === ob.typ && (anrRein(a.anr) === ak || (!ak && !frei)) && benutzt.has(a.id) && standPasst(a) && datenGleich(a));
      if (d) { ob.doppelt = benutzt.get(d.id); z.m.push(['warnung', `Anlage ${nm} steht schon in Zeile ${ob.doppelt} (gleiches Objekt, gleicher Typ, ${ob.anr ? 'gleiche' : 'keine'} Anlagennummer) und wird nicht doppelt angelegt. Ist es eine weitere Anlage, bitte über „Korrigieren“ eine eigene Anlagennummer eintragen.`]); return; }
      const oNamenVon = o => [o.name, ...(o.aliase || [])];
      // gleichnamiges Objekt nur, wenn der Standort nicht widerspricht (eigene Anschrift; abgeleitete zählt nicht) – sonst weiteres Objekt mit Hinweis (Fix-Runde 1)
      const gleichN = z.kundeDb ? dbO.filter(o => oHat(o, z.kundeDb) && oNamenVon(o).some(n => norm(n) === ok)) : [];
      const vertraeglichO = o => !z.stand || o.adresseVomKunden || adrVergleich(z.stand, o) !== 'widerspruch';
      let oV = gleichN.find(o => z.stand && !o.adresseVomKunden && adrVergleich(z.stand, o) === 'gleich') || gleichN.find(vertraeglichO) || null;
      // Objekt umgezogen: eine Zeile derselben Datei mit gleichem Objektnamen und gleichem Standort ist einer Anlage dieses Objekts sicher zugeordnet
      // (Spec 4.7, Anschrift bleibt) → die neue Anlage kommt ebenfalls dorthin statt in ein weiteres Objekt (Fix-Runde 2)
      if (!oV && z.stand) oV = gleichN.find(o => Z.some(z2 => z2 !== z && z2.kundeDb === z.kundeDb && norm(z2.w.bez) === ok && z2.stand && adrVergleich(z2.stand, z.stand) === 'gleich' && z2.ob.some(o2 => o2.dbId && aIdx.get(o2.dbId)?.objekt === o.id))) || null;
      // gleicher Typ mit derselben ANr gibt es dort schon (z. B. Entscheidung „neu“ bei zwei gleichnamigen Objekten): nicht in dieses Objekt (Fix-Runde 2)
      const gleicheImObjekt = o => ak && dbA.some(a => a.objekt === o.id && a.typ === ob.typ && anrRein(a.anr) === ak);
      if (oV && gleicheImObjekt(oV)) { ob.objektNeu = true; z.m.push(['warnung', `Neue Anlage ${nm}: Im Objekt „${oV.name}“ gibt es schon eine ${ob.typName} mit dieser Anlagennummer; es wird ein weiteres Objekt „${w.bez}“ angelegt.`]); oV = null; }
      else if (!oV && gleichN.length) { ob.objektNeu = true; z.m.push(['warnung', `Neue Anlage ${nm}: Es gibt schon ein Objekt „${gleichN[0].name}“ mit anderer Anschrift („${adrText(gleichN[0])}“); es wird ein weiteres Objekt „${w.bez}“ angelegt. Ist es dasselbe, bitte die Anschrift prüfen.`]); }
      if (!oV && !gleichN.length && z.kundeDb) {   // Fix-Runde 1: einziges ähnlich benanntes Objekt des Kunden („Geb. C“ ↔ „Gebäude C“), Standort gleich/ergänzbar/abgeleitet → dorthin (kein Objektdoppel)
        const aeh = dbO.filter(o => oHat(o, z.kundeDb) && bezVergleich(o.name || '', w.bez).stufe !== 'verschieden');
        const passt = aeh.filter(o => !z.stand || o.adresseVomKunden || adrVergleich(z.stand, o) !== 'widerspruch');
        if (passt.length === 1 && aeh.length === 1) { oV = passt[0]; ob.objektAlias = w.bez; }
        else if (aeh.length) z.m.push(['warnung', `Neue Anlage ${nm}: ähnliches Objekt vorhanden (${aeh.slice(0, 3).map(o => `„${o.name}“, ${adrText(o) || 'ohne Anschrift'}`).join('; ')}), ${passt.length > 1 ? 'nicht eindeutig' : 'anderer Standort'} – es wird ein neues Objekt „${w.bez}“ angelegt. Ist es dasselbe, bitte die Bezeichnung korrigieren.`]);
      }
      if (oV) {   // neue Anlage im vorhandenen Objekt: Zone und leere Objektanschrift wie bei einer vorhandenen Anlage (sonst ergänzt erst die Wiederholung)
        ob.imObjekt = true; ob.objektDb = oV.id; z.m.push(['info', ob.objektAlias ? `Neue Anlage ${nm} im vorhandenen Objekt „${oV.name}“ (in der Datei „${w.bez}“; die Schreibweise wird beim Objekt gemerkt).` : `Neue Anlage ${nm} im vorhandenen Objekt „${w.bez}“.`]);
        if (w.fz && norm(oV.zone) !== norm(w.fz) && zoneEinig(z, oV.id)) ob.diff.push({ k: 'zone', feld: 'Zone', alt: txt(oV.zone), neu: w.fz, wert: w.fz, ziel: 'objekt', art: txt(oV.zone) ? 'geaendert' : 'ergaenzt' });
        if (z.stand && oV.adresseVomKunden && !adrLeer(z.stand)) { if (adrVergleich(z.stand, oV) !== 'gleich') ob.diff.push(ersetzeAbgeleitet(oV, z.stand)); }
        else if (z.stand) {
          if (adrVergleich(z.stand, oV) === 'widerspruch') { const t = `Objektanschrift von „${oV.name || w.bez}“ weicht ab (vorhanden: „${adrText(oV)}“, Datei: „${adrText(z.stand)}“): Die vorhandene Anschrift bleibt.`; if (!z.m.some(x => x[1] === t)) z.m.push(['konflikt', t]); }
          else { const e = adrErgaenzt(oV, z.stand); if (e) ob.diff.push({ k: 'oadr', feld: 'Objektanschrift', alt: adrText(oV), neu: adrText(e), wert: e, ziel: 'objekt', art: 'ergaenzt' }); }
        }
      }
      // Rückfrage bei doppelter Anlagennummer (anderer Kunde, anderes Objekt, andere Anlage – im Bestand oder weiter oben in der Datei)
      const best = bestMit(z, ak, undefined, ob.typ), fr = !best.length && ak ? anrDatei.get(ak) : null;
      if (best.length || fr) rueckfrage(z, i, ob, 'neu', best[0], fr);
      else aehnlicheAnr(z, ob);
      merkeAnr();
    });
    if (z.kundeDb) {   // Kundendaten ergänzen
      const k = dbK.find(x => x.id === z.kundeDb) || {};
      if (z.umbenannt) z.kdiff.push({ k: 'kname', feld: 'Kundenname', alt: z.umbenannt.alt, neu: z.umbenannt.neu, wert: z.umbenannt.neu, art: 'geaendert' });
      if (w.kz && norm(k.kz) !== norm(w.kz) && norm(w.kz) !== norm(suchname(k.name))) z.kdiff.push({ k: 'kz', feld: 'Kürzel des Kunden', alt: txt(k.kz), neu: w.kz, wert: w.kz, art: txt(k.kz) ? 'geaendert' : 'ergaenzt' });
      if (z.adr && !z.adrLeer) {   // vorhandene Kundenanschrift bleibt: Widerspruch = Konflikt, nur leere Felder werden ergänzt
        if (adrVergleich(z.adr, k) === 'widerspruch') { const t = `Kundenanschrift weicht ab (vorhanden: „${adrText(k)}“, Datei: „${adrText(z.adr)}“): Die vorhandene Anschrift bleibt.`; if (!kKonflikt.has(z.gk + '|' + t)) { kKonflikt.add(z.gk + '|' + t); z.m.push(['konflikt', t]); } }
        else { const e = adrErgaenzt(k, z.adr); if (e) z.kdiff.push({ k: 'kadr', feld: 'Kundenanschrift', alt: adrText(k), neu: adrText(e), wert: e, art: 'ergaenzt' }); }
      }
      const fehltNr = z.nrs.filter(x => norm(x) !== norm(k.nr) && !(k.nrs || []).some(y => norm(y) === norm(x)) && !nrFremd(x, z));
      if (fehltNr.length) z.kdiff.push({ k: 'nrs', feld: 'Weitere Kunden-Nrn.', alt: (k.nrs || []).join(', '), neu: [...(k.nrs || []), ...fehltNr].join(', '), wert: [...(k.nrs || []), ...fehltNr], art: 'ergaenzt' });
    }
    // Klärungsfall je Anlage: nur die betroffene Anlage wird zurückgestellt; sind es alle Anlagen der Zeile, ist die Zeile zurückgestellt
    const aktiv = z.ob.filter(o => !o.doppelt && o.zuordnung?.stufe !== 'klaerung'), inKl = z.ob.some(o => !o.doppelt && o.zuordnung?.stufe === 'klaerung');
    z.status = z.entfaellt ? 'entfaellt' : !aktiv.length && inKl ? 'klaerung' : aktiv.some(o => !o.vorhanden) ? 'neu' : aktiv.some(o => o.diff.length) || z.kdiff.length ? 'geaendert' : !aktiv.length ? 'doppelt' : 'vorhanden';
  }
  // Fehler und zurückgestellte Kunden vor der Entdoppelung: Träger einer Kunden-/Objektänderung ist immer eine Zeile, die übernommen wird
  for (const z of Z) if (z.m.some(([s]) => s === 'fehler') && ['neu', 'geaendert', 'doppelt', 'vorhanden', 'klaerung'].includes(z.status)) z.status = 'fehler';
  for (const z of Z) if (z.kunde.stufe === 'klaerung' && ['neu', 'geaendert', 'doppelt', 'vorhanden'].includes(z.status)) z.status = 'klaerung';   // zurückgestellt, wird nicht übernommen
  const gesK = new Set();   // gleiche Kundenänderung nur einmal
  const schreibt = z => z.status === 'neu' || z.status === 'geaendert';   // Kundenänderung bei einer Zeile, die übernommen wird
  const gesO = new Set();   // gleiche Objektänderung (Anschrift, Zone, Bezeichnung) nur einmal je Objekt – bei mehreren Anlagen eines Objekts sonst nicht abwählbar
  for (const z of [...Z].sort((a, b) => schreibt(b) - schreibt(a))) {
    z.kdiff = z.kdiff.filter(d => { const k = `${z.gk}|${d.k}|${d.neu.toLowerCase()}`; if (gesK.has(k)) return false; gesK.add(k); return true; });
    for (const o of z.ob) if ((o.vorhanden || o.objektDb) && o.diff.length) { const oid = o.vorhanden ? aIdx.get(o.dbId)?.objekt : o.objektDb; o.diff = o.diff.filter(d => { if (d.ziel !== 'objekt') return true; const k = `${oid}|${d.k}|${String(d.neu).toLowerCase()}`; if (gesO.has(k)) return false; gesO.add(k); return true; }); }
    if (z.status === 'geaendert' && !z.kdiff.length && !z.ob.some(o => !o.doppelt && o.diff.length)) z.status = 'vorhanden';
  }
  // Kunde ohne Anlage mit Vertrag (ausgeblendet) bekommt durch eine übernommene Zeile wieder eine (Reaktivierung, neue Anlage mit Vertrag): Hinweis
  const vorherSichtbar = new Map(); for (const a of dbA) if (a._kunde) vorherSichtbar.set(a._kunde, vorherSichtbar.get(a._kunde) === true || mitVertrag(a));
  const nachher = (z, o) => { if (!o.vorhanden) return { vertrag: z.vertrag }; const a = aIdx.get(o.dbId), r = o.diff.find(d => d.k === 'reaktivieren'), v = o.diff.find(d => d.k === 'vertrag');
    return { vertrag: r ? r.wert.vertrag : v ? v.wert : a.vertrag, ehemalig: a.ehemalig && !o.diff.some(d => d.k === 'ehemalig') }; };
  const wiederSichtbar = [];
  for (const z of Z) {
    if (!z.kundeDb || !schreibt(z) || vorherSichtbar.get(z.kundeDb) !== false || wiederSichtbar.includes(z.kundeDb)) continue;
    if (!z.ob.some(o => !o.doppelt && o.zuordnung?.stufe !== 'klaerung' && mitVertrag(nachher(z, o)))) continue;
    wiederSichtbar.push(z.kundeDb);
    z.m.push(['info', `Kunde „${kName(z.kundeDb)}“ hat bisher keine Anlage mit Wartungsvertrag und ist deshalb ausgeblendet; er wird dadurch wieder sichtbar (Übersicht und Suchfenster).`]);
  }
  // Klärungsfälle: Schlüssel nur aus Kunden-Nrn. und Namensschlüssel (Spec 4.5; ohne Kandidaten, damit ein geänderter Bestand keinen zweiten
  // Fall erzeugt). Kunden der Datei mit gleichem Schlüssel (z. B. „Müller GmbH“/„Mueller GmbH“) werden zu einem Fall zusammengefasst.
  const klMap = new Map();
  for (const { L, kunde, nrs, adr, nrsMehrfach } of klaerG) {
    const zl = L.filter(z => z.status === 'klaerung'); if (!zl.length) continue;
    const ns = nameSchluessel(L[0].w.name);
    const schluessel = ['kunde', nrs.map(x => x.toLowerCase()).sort().join('/') || '-', ns.schluessel + (ns.rf ? ' ' + ns.rf : '')].join('|');
    const imp = zl.map(z => ({ zeile: z.zeile, ...z.roh })), f = klMap.get(schluessel);
    if (!f) { klMap.set(schluessel, { schluessel, art: 'kunde', grund: kunde.grund, zeilen: zl.map(z => z.zeile), kandidaten: [...kunde.kandidaten],
      import: { kunde: { name: L[0].w.name, nr: nrs[0] || '', nrs: [...nrs], ...(nrsMehrfach?.length ? { nrsMehrfach: [...nrsMehrfach] } : {}), kz: L[0].w.kz || '', strasse: adr?.strasse || '', plz: adr?.plz || '', ort: adr?.ort || '' }, zeilen: imp } }); continue; }
    if (!f.grund.split(' / ').includes(kunde.grund)) f.grund += ' / ' + kunde.grund;
    f.zeilen.push(...zl.map(z => z.zeile)); f.zeilen.sort((a, b) => a - b);
    f.import.zeilen.push(...imp); f.import.zeilen.sort((a, b) => a.zeile - b.zeile);
    f.kandidaten = [...new Set([...f.kandidaten, ...kunde.kandidaten])].sort();
    for (const n of nrs) if (!f.import.kunde.nrs.some(x => x.toLowerCase() === n.toLowerCase())) f.import.kunde.nrs.push(n);
  }
  // Anlagen-Klärungsfälle (Spec 4.5): Schlüssel aus Kunden-Nrn. bzw. Namensschlüssel, Objekt, ANr und Typ (ohne Kandidaten)
  // Runde 3, D3: Zeilen mit gleichem Schlüssel, aber widersprechenden Daten (keine doppelte Zeile) bekommen je einen eigenen Fall (Schlüssel + Daten-Fingerabdruck)
  const basisSchl = (z, ob) => ['anlage', kundeTeil(z), norm(z.w.bez) || '-', anrRein(ob.anr) || '-', ob.typ].join('|'), schlZeilen = new Map();
  for (const z of Z) if (z.status !== 'fehler' && z.kunde.stufe !== 'klaerung') for (const ob of z.ob) if (!ob.doppelt && ob.zuordnung?.stufe === 'klaerung') { const k = basisSchl(z, ob); if (!schlZeilen.has(k)) schlZeilen.set(k, []); schlZeilen.get(k).push(z); }
  const datenGetrennt = k => { const L = schlZeilen.get(k) || []; return L.some((a, i) => L.some((b, j) => j > i && datenWiderspruch(a, b))); };
  for (const z of Z) {
    if (z.status === 'fehler' || z.kunde.stufe === 'klaerung') continue;
    z.ob.forEach((ob, i) => {
      const zo = ob.zuordnung; if (ob.doppelt || zo?.stufe !== 'klaerung') return;
      // Runde 5 (C-1): Zeile ohne Herkunft neben einer Zeile mit Herkunft (gleiche ANr) – Schlüssel wie die Rückfrage „doppelte ANr“ („später“) des ersten Imports
      const basis = basisSchl(z, ob), schluessel = zo.rfSchluessel ? ['anr_doppelt', kundeTeil(z), norm(z.w.bez) || '-', anrRein(ob.anr), ob.typ].join('|') : datenGetrennt(basis) ? `${basis}|d:${datenFp(z)}` : basis, f = klMap.get(schluessel), adr = z.adr;
      if (!f) { klMap.set(schluessel, { schluessel, art: 'anlage', grund: zo.grund, zeilen: [z.zeile], kandidaten: [...zo.kandidaten],
        import: { kunde: { name: z.w.name, nr: z.w.nr || '', nrs: [...z.nrs], kz: z.w.kz || '', strasse: adr?.strasse || '', plz: adr?.plz || '', ort: adr?.ort || '', dbId: z.kundeDb },
          zeilen: [{ zeile: z.zeile, ...z.roh }], anlage: { zeile: z.zeile, ob: i, typ: ob.typ, typName: ob.typName, anr: ob.anr, objekt: z.w.bez } } }); return; }
      if (!f.grund.split(' / ').includes(zo.grund)) f.grund += ' / ' + zo.grund;
      if (!f.zeilen.includes(z.zeile)) { f.zeilen.push(z.zeile); f.zeilen.sort((a, b) => a - b); f.import.zeilen.push({ zeile: z.zeile, ...z.roh }); f.import.zeilen.sort((a, b) => a.zeile - b.zeile); }
      f.kandidaten = [...new Set([...f.kandidaten, ...zo.kandidaten])].sort();
    });
  }
  // Abschluss 1.6.0 (Punkt 1): schon gespeicherte Fälle mit diesem Schlüssel (db.klaerungen, im Browser aus dem Bestand) – das Ziel der Entscheidung bzw. der dabei
  // angelegte Kunde ist Kandidat (seine Anlagen werden so auch nie zur Kündigung vorgeschlagen); ein entschiedener Fall mit gleichem Inhalt kennzeichnet die Zeilen
  // als „bereits entschieden“ (die Änderungsliste legt dann nichts an)
  if ((db.klaerungen || []).length) {
    const klDb = new Map(db.klaerungen.filter(x => x?.schluessel).map(x => [x.schluessel, x])), zNach = new Map(Z.map(z => [z.zeile, z]));
    // verwandte Fälle: gleiche Kunden-Nrn. im Schlüssel, Name nur anders geschrieben (z. B. mit/ohne Rechtsform → anderer Schlüssel) – deren Ziel wird ebenfalls Kandidat
    const nrTeil = sch => sch.split('|')[1] || '-', proNr = new Map();
    for (const x of db.klaerungen) if (x?.art === 'kunde' && x.schluessel && nrTeil(x.schluessel) !== '-') { const n = nrTeil(x.schluessel); if (!proNr.has(n)) proNr.set(n, []); proNr.get(n).push(x); }
    const aktivKunde = id => { const x = kNachId.get(id); return x && !x.zusammengefuehrt && !x.ausgeblendet ? id : x?.ausgeblendet ? behaltenVon(x)?.id || '' : ''; };
    for (const f of klMap.values()) {
      if (f.art !== 'kunde') continue;
      const v = klDb.get(f.schluessel), verwandt = (proNr.get(nrTeil(f.schluessel)) || []).filter(x => x !== v && nameVergleich(f.import.kunde.name, x.import?.kunde?.name || '').stufe !== 'verschieden');
      if (!v && !verwandt.length) continue;
      const dazu = [...(v ? [v] : []), ...verwandt].flatMap(x => [x.status === 'erledigt' ? x.entscheidung?.ziel : x.vorschlag, x.realisiert]).map(aktivKunde).filter(Boolean);
      const zl = f.zeilen.map(n => zNach.get(n)).filter(Boolean);
      if (dazu.length) { f.kandidaten = [...new Set([...f.kandidaten, ...dazu])].sort(); for (const z of zl) z.kunde.kandidaten = [...new Set([...z.kunde.kandidaten, ...dazu])].sort(); }
      if (v && v.status === 'erledigt' && v.entscheidung && klInhalt(v.import) === klInhalt(f.import)) {
        const e = { aktion: v.entscheidung.aktion, text: v.entscheidung.text || '', datum: v.entscheidung.datum || '', von: v.entscheidung.von || '', fall: v.id };
        f.entschieden = e; for (const z of zl) z.kunde = { ...z.kunde, entschieden: e };
      }
    }
  }
  const klaerungen = [...klMap.values()];
  if (konflikte.some(k => k.art === 'nr')) glob.push(['fehler', 'Mindestens eine Kunden-Nr. gehört in der Datei zu verschiedenen Kundennamen. Die betroffenen Zeilen werden erst nach dem Zusammenführen oder einer Korrektur übernommen.']);
  // vorhandene Anlagen, die in der Liste fehlen (Spec 4.5/4.6). Nie vorgeschlagen: zugeordnete Anlagen (auch aus Zeilen mit Fehler), Gegenstücke
  // zurückgestellter Fälle (Anlage: Kandidaten; Kunde: alle Anlagen der Kandidaten), Gegenstücke von Rückfragen, Anlagen mit gleicher/ähnlicher ANr
  // einer unsicheren Zeile und Anlagen im Objekt einer Zeile, deren Anlagentyp ausgelassen wurde
  const kDa = new Set(Z.filter(z => z.kundeDb).map(z => z.kundeDb)), aDa = new Set(Z.flatMap(z => z.ob.map(o => o.dbId).filter(Boolean)));
  for (const k of klaerungen) if (k.art === 'anlage') for (const id of k.kandidaten) aDa.add(id);   // Gegenstück eines zurückgestellten Falls: nicht vorschlagen (Spec 4.5)
  for (const z of Z) {
    if (z.kunde.stufe === 'klaerung') for (const kid of z.kunde.kandidaten) for (const a of proK.get(kid) || []) aDa.add(a.id);   // Kandidaten eines Kunden-Klärungsfalls
    // T11 Fix-Runde 1: dazu Anlagen gleichen Objekts und Typs bei allen Kunden mit einer Nr. der Zeile – auch bei nicht als Kandidat geführten (z. B. in der
    // Klärungsliste ausgeblendeten) Kunden: die Zeile ist zurückgestellt, ihr Gegenstück kann jede dieser Anlagen sein (Spec 4.5)
    if (z.kunde.stufe === 'klaerung') { const typen = new Set(z.ob.map(o => o.typ));
      for (const n of new Set([...(z.nrs || []), z.w.nr].filter(Boolean).map(x => String(x).toLowerCase()))) for (const k of dbNr[n] || []) for (const a of proK.get(k.id) || [])
        if ((a._ok === norm(z.w.bez) || bezVergleich(a._o.name || '', z.w.bez).stufe !== 'verschieden') && (!typen.size || typen.has(a.typ))) aDa.add(a.id); }
    for (const o of z.ob) if (o.zuordnung?.stufe === 'klaerung') for (const id of o.zuordnung.kandidaten) aDa.add(id);   // auch bei Zeilen mit Fehler
    if (z.entfaellt && z.kundeDb) for (const a of proK.get(z.kundeDb) || []) if (a._ok === norm(z.w.bez)) aDa.add(a.id);   // Typ ausgelassen: Gegenstück unsicher
    if (z.status === 'fehler' && !z.kundeDb && z.w.nr) {   // Fehlerzeile ohne Kundenzuordnung (z. B. Name fehlt), aber mit Kunden-Nr.: Anlagen gleichen Objekts und Typs sind erkennbar zugehörig
      const typen = new Set(z.ob.map(o => o.typ));
      for (const k of dbNr[String(z.w.nr).toLowerCase()] || []) for (const a of proK.get(k.id) || []) if ((a._ok === norm(z.w.bez) || bezVergleich(a._o.name || '', z.w.bez).stufe !== 'verschieden') && (!typen.size || typen.has(a.typ))) aDa.add(a.id);
    }
  }
  for (const r of rueckfragen) if (r.vorhanden.id) aDa.add(r.vorhanden.id);   // Gegenstück einer Rückfrage (doppelte ANr): nicht vorschlagen
  // Anlagen mit derselben (oder ähnlichen) ANr wie eine zurückgestellte Anlage, eine Anlage mit Rückfrage oder eine Zeile mit Fehler/ausgelassenem Typ: nicht vorschlagen
  const unsicher = z => z.kunde.stufe === 'klaerung' || z.status === 'fehler';
  const kerne = new Set(Z.flatMap(z => [...z.ob.filter(o => o.anr && (o.zuordnung?.stufe === 'klaerung' || o.rueckfrage || unsicher(z))).map(o => anrKern(o.anr)), ...(z.entfaellt || unsicher(z) ? [anrKern(z.w.anr)] : [])]).filter(Boolean));
  for (const a of dbA) if (a.anr && kerne.has(anrKern(a.anr))) aDa.add(a.id);
  // Runde 4: Anlage mit derselben ANr und demselben Typ wie eine dieser Liste zugeordnete Anlage (beim selben oder einem anderen Kunden) – mögliches Doppel
  // (Rückfrage „zusätzliche Anlage“ bei umgezogenem Objekt bzw. bei einem aus fremder Kunden-Nr. neu angelegten Kunden), kein Wegfall: nicht vorschlagen
  // (falscher Kündigungsvorschlag wiegt wie eine Falschzusammenführung; Doppel-ANr. ist nach Spec 4.4 ohnehin Rückfrage-Fall)
  // Runde 5 (I-2): diese möglichen Doppel werden nicht vorgeschlagen, aber sichtbar aufgeführt (moeglichDoppel: id → Grund) und in „nicht in dieser Liste“ gezählt
  const moeglichDoppel = new Map();
  const zwilling = new Map(); for (const id of Z.flatMap(z => z.ob.map(o => o.dbId).filter(Boolean))) { const a = aIdx.get(id); if (a && anrRein(a.anr) && !zwilling.has(`${a.typ}|${anrRein(a.anr)}`)) zwilling.set(`${a.typ}|${anrRein(a.anr)}`, a); }
  for (const a of dbA) { const t = anrRein(a.anr) && zwilling.get(`${a.typ}|${anrRein(a.anr)}`); if (t && t.id !== a.id && !aDa.has(a.id)) moeglichDoppel.set(a.id, `mögliches Doppel (ANr ${a.anr} bei „${kName(t._kunde)}“, Objekt „${t._o.name || ''}“ in dieser Liste)`); }
  // Runde 4: eine Zeile desselben Kunden mit gleichem Typ und gleich benanntem, aber anderem Objekt gilt einer anderen bzw. einer neuen Anlage (z. B. Objekt
  // umgezogen, Rückfrage „zusätzliche Anlage“ hat es am neuen Standort angelegt, ANr gewechselt) – die Anlage im bisherigen Objekt ist ein mögliches Gegenstück
  const zeilenK = new Map(); for (const z of Z) if (z.kundeDb && z.status !== 'fehler' && z.kunde.stufe !== 'klaerung') { if (!zeilenK.has(z.kundeDb)) zeilenK.set(z.kundeDb, []); zeilenK.get(z.kundeDb).push(z); }
  for (const a of dbA) {
    if (aDa.has(a.id) || moeglichDoppel.has(a.id) || a.ehemalig || !zeilenK.has(a._kunde)) continue;
    const zz = zeilenK.get(a._kunde).find(z => z.ob.some(o => !o.doppelt && o.typ === a.typ && o.dbId !== a.id && (o.dbId ? aIdx.get(o.dbId)?.objekt : o.objektDb) !== a.objekt && bezVergleich(a._o.name || '', z.w.bez).stufe !== 'verschieden'));
    if (zz) moeglichDoppel.set(a.id, `mögliches Doppel (gleichnamiges Objekt „${zz.w.bez}“ mit ${tName(a.typ)} in Zeile ${zz.zeile}, z. B. umgezogen)`);
  }
  const kIdx = new Map(dbK.map(k => [k.id, k])), kNameV = id => kIdx.get(id)?.name || '';
  const fehlend = dbA.filter(a => !a.ehemalig && !aDa.has(a.id)).map(a => ({ id: a.id, bez: a.bez, typ: a.typ, anr: a.anr || '', objekt: a._o.name || '', kunde: kNameV(a._kunde), kundeInListe: kDa.has(a._kunde), vertrag: a.vertrag || '' }));
  // Kündigung je Anlage (Spec 4.6): nur Anlagen mit Vertrag; vorgeschlagen nur, wenn die Liste als vollständig gilt (sonst nur gezählt)
  const kVon = new Map(dbA.map(a => [a.id, a._kunde]));
  const nichtVorgeschlagen = fehlend.filter(a => mitVertrag(a) && moeglichDoppel.has(a.id)).map(({ id, kunde, kundeInListe, objekt, anr, typ, vertrag, bez }) => ({ id, kunde, kundeInListe, objekt, anr, typ, vertrag, bez: bez || '', grund: moeglichDoppel.get(id) }));
  const ohneZeile = fehlend.filter(a => mitVertrag(a) && !moeglichDoppel.has(a.id)).map(({ id, kunde, kundeInListe, objekt, anr, typ, vertrag, bez }) => ({ id, kunde, kundeInListe, objekt, anr, typ, vertrag, bez: bez || '',
    ...(!kundeInListe && aehnlichVon.has(kVon.get(id)) ? { aehnlich: [...aehnlichVon.get(kVon.get(id))] } : {}) }))
    .sort((x, y) => (x.kundeInListe - y.kundeInListe) || x.kunde.localeCompare(y.kunde, 'de') || x.objekt.localeCompare(y.objekt, 'de') || x.anr.localeCompare(y.anr, 'de') || String(x.id).localeCompare(String(y.id)));
  // Datei über MAX_ZEILEN: die nicht gelesenen Zeilen können zu Bestandsanlagen gehören – dann keine Kündigungsvorschläge (Liste gilt nicht als vollständig gelesen)
  const abgeschnitten = rows.length > MAX_ZEILEN + k0 + 1;
  if (opt.vollstaendig && abgeschnitten) glob.push(['warnung', `Die Datei wurde nach ${MAX_ZEILEN} Zeilen abgeschnitten: Es werden keine Kündigungen vorgeschlagen.`]);
  const kuendigen = opt.vollstaendig && !abgeschnitten ? ohneZeile : [];
  if (opt.vollstaendig && Z.some(z => z.status === 'fehler')) glob.push(['warnung', 'Die Liste ist als vollständig markiert, enthält aber Zeilen mit Fehler: Anlagen, die erkennbar zu diesen Zeilen gehören, werden nicht zur Kündigung vorgeschlagen. Bitte die Fehler zuerst beheben.']);
  // Techniker ohne Benutzer
  const tech = {};
  for (const z of Z) if (z.techUnbekannt && z.status !== 'fehler') { const k = z.w.tech.toLowerCase(); (tech[k] = tech[k] || { text: z.w.tech, als: z.techniker, zeilen: [] }).zeilen.push(z.zeile); }
  const fehlerZ = new Set(Z.filter(z => z.status === 'fehler').map(z => z.zeile));
  for (let i = rueckfragen.length - 1; i >= 0; i--) if (fehlerZ.has(rueckfragen[i].zeile)) rueckfragen.splice(i, 1);   // Fehlerzeilen werden nicht übernommen
  const zaehlt = z => z.status !== 'fehler' && z.status !== 'klaerung';
  const summe = { zeilen: Z.length, fehler: Z.filter(z => z.status === 'fehler').length, warnungen: Z.reduce((s, z) => s + z.m.filter(([x]) => x === 'warnung').length, 0),
    kundenNeu: new Set(Z.filter(z => !z.kundeDb && !['fehler', 'entfaellt', 'klaerung'].includes(z.status)).map(z => z.gk)).size, kundenVorhanden: new Set(Z.filter(z => z.kundeDb && z.status !== 'fehler').map(z => z.gk)).size,
    anlagenNeu: Z.filter(zaehlt).reduce((s, z) => s + z.ob.filter(o => !o.vorhanden && !o.doppelt && o.zuordnung?.stufe !== 'klaerung').length, 0),
    anlagenKlaerung: Z.filter(z => z.status !== 'fehler' && z.kunde.stufe !== 'klaerung').reduce((s, z) => s + z.ob.filter(o => !o.doppelt && o.zuordnung?.stufe === 'klaerung').length, 0), rueckfragen: rueckfragen.length,
    anlagenGeaendert: Z.filter(zaehlt).reduce((s, z) => s + z.ob.filter(o => o.vorhanden && o.diff.length).length, 0),
    anlagenVorhanden: Z.filter(zaehlt).reduce((s, z) => s + z.ob.filter(o => o.vorhanden && !o.diff.length).length, 0),
    doppelt: Z.reduce((s, z) => s + z.ob.filter(o => o.doppelt).length, 0), ohneDaten: ohneDaten.length,
    kundenUmbenannt: new Set(Z.filter(z => z.umbenannt && z.status !== 'fehler').map(z => z.kundeDb)).size, reaktivieren: Z.filter(z => z.status !== 'fehler').reduce((s, z) => s + z.ob.filter(o => o.diff.some(d => d.k === 'ehemalig' || d.k === 'reaktivieren')).length, 0), kuendigen: kuendigen.length, nichtInListe: ohneZeile.length + nichtVorgeschlagen.length, entfaellt: Z.filter(z => z.status === 'entfaellt').length, neueTypen: Object.values(neueTypen).length };
  return { zeilen: Z, spalten, glob, kopfzeile: k0 + 1, konflikte, klaerungen, rueckfragen, aehnlich, kuendigen, nichtInListeAnlagen: [...ohneZeile, ...nichtVorgeschlagen], nichtVorgeschlagen, nichtInListe: ohneZeile.length + nichtVorgeschlagen.length, wiederSichtbar, techniker: Object.values(tech), neueTypen: Object.values(neueTypen), summe,
    optionen: { einheit, techniker: opt.techniker || 'auto', technikerWahl: { ...(opt.technikerWahl || {}) }, unbekannteTypen: opt.unbekannteTypen || 'eigen', vollstaendig: !!opt.vollstaendig } };
}

/** Kundenliste im Format der Servex-Kundenliste (wie die Ausgabe des BMA Prüfbuchs): eine Zeile je Anlage */
export const LISTE_KOPF = ['Kunde', 'KdName', 'Ort/PlZ', 'Straße', 'Kunden-Nr.', 'Zone', 'Wt-Intervall', 'Typ', 'AdName', 'Standort-Str.', 'Standort-Ort', 'Techniker', 'Vertrag', 'Zeit pro Jahr', 'Zeit pro Wartung', 'Anlagennummer', 'Fabrikat', 'Typ'];
/** Wt-Intervall in Monaten: das beim Import gemerkte, solange es zu den Wartungsquartalen passt (sonst aus den Quartalen) */
export function intervallVon(a) {
  const nq = (a.soll || [true, true, true, true]).filter(Boolean).length, i = +a.intervall;
  if (i >= 1 && (nq ? Math.min(4, Math.max(1, Math.round(12 / i))) === nq : false)) return i;
  return nq ? Math.round(12 / nq) : 0;
}
export function kundenlisteZeilen(db, { minuten = true, zoneStellen = 4 } = {}) {
  const out = [], vText = v => { const n = vKey(v); const m = { basis: 'Basisvertrag', premium: 'Premiumvertrag', premiumplus: 'Premium Plus', basismitbegehung: 'Basisvertrag mit Begehung', premiummitbegehung: 'Premiumvertrag mit Begehung' }; return m[n] || v || ''; };
    for (const a of db.anlagen || []) {
    if (a.ehemalig) continue;
    const o = (db.objekte || []).find(x => x.id === a.objekt) || {}, k = (db.kunden || []).find(x => x.id === (a.kunde || oKunden(o)[0])) || {};
    const nq = (a.soll || [true, true, true, true]).filter(Boolean).length, mj = (+a.zeit || 0) * (minuten ? 60 : 1);
    out.push([k.kz || suchname(k.name), k.name || '', [k.plz, k.ort].filter(Boolean).join(' '), k.strasse || '', a.knr || k.nr || '', /^\d+$/.test(o.zone || '') ? String(o.zone).padStart(zoneStellen, '0') : (o.zone || ''),
      intervallVon(a) || '', db.typen?.[a.typ]?.name || a.typ || '', o.name || '', o.strasse || '', [o.plz, o.ort].filter(Boolean).join(' '), technikerFuerListe(a.techniker), vText(a.vertrag),
      mj ? Math.round(mj * 100) / 100 : '', mj && nq ? Math.round(mj / nq * 100) / 100 : '', a.anr || '', a.hersteller || '', a.modell || '']);
  }
  return out.sort((x, y) => String(x[1]).localeCompare(String(y[1]), 'de') || String(x[8]).localeCompare(String(y[8]), 'de'));
}
