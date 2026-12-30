// BMA Servicebuch – Termine über mehrere Tage (30.12.2026, Entwurf 2026-12-30-termine-mehrtaegig-design.md): Rechenregeln, rein. Test: tests/terminplan_test.mjs.
// Ein Termin reicht von `datum` bis `bisDatum`. `tage`: 'arbeit' = Arbeitstage, 'alle' = auch Wochenenden und Feiertage, leer = durchgehend ohne Tagesplan (Urlaub, Bestand).
// Abweichung eines Tages: Feld tg_<JJJJMMTT> = { frei: true } oder { von, bis }. Sonst gelten `zeit`/`bis` des Termins, sonst die Arbeitszeit (E = Einstellung aus notdienst.js).
import { plusTage, wochentag, arbeitszeit, feiertag, TAGE_KURZ } from './notdienst.js';
import { letzterTag, bisFehler, abwesend } from './terminarten.js';
import { zeitraumFehler } from './angaben.js';

const TG = /^tg_\d{8}$/, MAX = 1100;      // drei Jahre: mehr zeigt kein Kalender
export const tagFeld = tag => 'tg_' + tag.replace(/-/g, '');
/** „Mo 18.01.“ */
export const tagKurz = d => `${TAGE_KURZ[wochentag(d)]} ${d.slice(8)}.${d.slice(5, 7)}.`;
const min = u => +u.slice(0, 2) * 60 + +u.slice(3, 5);
const stunden = (von, bis) => (von && bis && bis > von ? (min(bis) - min(von)) / 60 : null);
const mehrtaegig = t => letzterTag(t) > t.datum;
/** übliche Arbeitszeit für einen sonst arbeitsfreien Tag: die des ersten Werktags mit Arbeitszeit */
export const uebliche = E => Object.values(E.zeiten).find(Boolean) || { von: '', bis: '' };
/** Warum ist der Tag arbeitsfrei? '' = Arbeitstag */
export const freiGrund = (d, E) => arbeitszeit(d, E) ? '' : feiertag(d, E) || (wochentag(d) > 5 ? 'Wochenende' : 'keine Arbeitszeit');

/** Vorgabe für einen Tag eines mehrtägigen Termins (ohne Abweichung) → { an, von, bis, grund } */
export function vorgabeTag(t, d, E) {
  if (!t.tage) return { an: true, von: t.zeit || '', bis: t.bis || '', grund: '' };
  const az = arbeitszeit(d, E), an = t.tage === 'alle' || !!az;
  if (!an) return { an, von: '', bis: '', grund: freiGrund(d, E) };
  const z = t.zeit ? { von: t.zeit, bis: t.bis || '' } : az || uebliche(E);
  return { an, von: z.von, bis: z.bis, grund: '' };
}
function planTag(t, d, E) {
  const v = vorgabeTag(t, d, E), o = t.tage ? t[tagFeld(d)] : null, z = o && typeof o === 'object' ? o : null;
  const x = !z ? v : z.frei ? { an: false, von: '', bis: '', grund: freiGrund(d, E) || 'abgewählt' } : { an: true, von: z.von || '', bis: z.bis || '', grund: '' };
  return { tag: d, ...x, eigen: !!z, std: x.an ? stunden(x.von, x.bis) : 0 };
}
/** Alle Tage des Termins → [{ tag, an, von, bis, grund, eigen, std }] */
export function tagesplan(t, E) {
  if (!t?.datum) return [];
  if (!mehrtaegig(t)) return [{ tag: t.datum, an: true, von: t.zeit || '', bis: t.bis || '', grund: '', eigen: false, std: stunden(t.zeit, t.bis) }];
  const L = [], ende = letzterTag(t); for (let d = t.datum; d <= ende && L.length < MAX; d = plusTage(d, 1)) L.push(planTag(t, d, E));
  return L;
}
/** Eintrag eines Tages oder null (Termin findet an diesem Tag nicht statt) */
export function amTagPlan(t, d, E) {
  if (!t?.datum || d < t.datum || d > letzterTag(t)) return null;
  const x = mehrtaegig(t) ? planTag(t, d, E) : tagesplan(t, E)[0];
  return x.an ? x : null;
}
/** Erster Tag des Termins ab dem angegebenen, sonst '' */
export function naechsterTag(t, ab, E) {
  if (!t?.datum || letzterTag(t) < ab) return '';
  if (!mehrtaegig(t)) return t.datum;
  const ende = letzterTag(t); let n = 0;
  for (let d = t.datum > ab ? t.datum : ab; d <= ende && n++ < MAX; d = plusTage(d, 1)) if (amTagPlan(t, d, E)) return d;
  return '';
}
/** { tage, stunden } der gewählten Tage; stunden = null, wenn an einem Tag Beginn oder Ende fehlt */
export function summe(plan) {
  const L = plan.filter(x => x.an); return { tage: L.length, stunden: L.some(x => x.std === null) ? null : L.reduce((s, x) => s + x.std, 0) };
}
/** Felder zum Speichern: geprüft, Ränder auf gewählten Tagen, nur echte Abweichungen (alle anderen tg_ werden null) */
export function planFelder(t, E) {
  const alt = Object.keys(t).filter(k => TG.test(k)), leer = Object.fromEntries(alt.map(k => [k, null])), f = bisFehler(t.datum, t.bisDatum) || zeitraumFehler(t.zeit, t.bis);
  if (f) throw new Error(f);
  const eins = (datum, zeit, bis) => ({ ...leer, datum, bisDatum: '', tage: '', zeit: zeit || '', bis: bis || '' });
  if (!t.datum || !mehrtaegig(t)) return eins(t.datum || '', t.zeit, t.bis);
  if (!t.tage) return { ...leer, datum: t.datum, bisDatum: t.bisDatum, tage: '', zeit: t.zeit || '', bis: t.bis || '' };
  const L = tagesplan(t, E), an = L.filter(x => x.an);
  if (L.at(-1).tag < t.bisDatum) throw new Error('Ein Termin kann höchstens drei Jahre dauern.');
  if (!an.length) throw new Error('Bitte mindestens einen Tag wählen.');
  for (const x of an) { const e = zeitraumFehler(x.von, x.bis); if (e) throw new Error(`${tagKurz(x.tag)}: ${e}`); }
  const von = an[0].tag, bis = an.at(-1).tag;
  if (von === bis) return eins(von, an[0].von, an[0].bis);
  const tg = {};
  for (const x of L) if (x.eigen && x.tag >= von && x.tag <= bis) { const v = vorgabeTag(t, x.tag, E); if (v.an !== x.an || v.von !== x.von || v.bis !== x.bis) tg[tagFeld(x.tag)] = x.an ? { von: x.von, bis: x.bis } : { frei: true }; }
  return { ...leer, ...tg, datum: von, bisDatum: bis, tage: t.tage, zeit: t.zeit || '', bis: t.bis || '' };
}

/** Neuer Beginn aus einem Formular, das nur Tag und Uhrzeit kennt → geänderte Felder: Die Dauer bleibt, Abweichungen einzelner Tage entfallen, ein Ende vor dem Beginn wird leer */
export function verschieben(t, datum, zeit) {
  const f = {};
  if (datum !== t.datum) {
    f.datum = datum;
    if (mehrtaegig(t)) f.bisDatum = plusTage(datum, Math.round((Date.parse(t.bisDatum) - Date.parse(t.datum)) / 864e5));
    for (const k of Object.keys(t)) if (TG.test(k) && t[k]) f[k] = null;
  }
  if ((zeit || '') !== (t.zeit || '')) { f.zeit = zeit || ''; if (t.bis && zeitraumFehler(f.zeit, t.bis)) f.bis = ''; }
  return f;
}
/** Andere offene Termine derselben Techniker (Name oder Liste), die sich an diesem Tag überschneiden → [{ t, von, bis, wer }]. Ohne Uhrzeit zählt nur eine Abwesenheit; ohne Ende zählt der Beginn */
export function belegt(termine, { techniker, id = '', tag, von = '', bis = '' }, E, schl = x => x) {
  const N = [].concat(techniker || []).filter(Boolean); if (!N.length) return [];
  const L = [];
  for (const t of termine) {
    if (!t || t.id === id || t.erledigt || !t.datum || tag < t.datum || tag > letzterTag(t)) continue;
    const D = new Set([].concat(t.techniker || []).filter(Boolean).map(schl)), wer = N.filter(n => D.has(schl(n))); if (!wer.length) continue;
    const x = amTagPlan(t, tag, E); if (!x) continue;
    const trifft = x.von && von ? x.von < (bis || von + '~') && von < (x.bis || x.von + '~') : abwesend(t.art);
    if (trifft) L.push({ t, von: x.von, bis: x.bis, wer });
  }
  return L;
}
/** Zusammengehörige Termine (gleiches Feld `folge`) → Map Kennung → { nr, von }; allein stehende ohne Eintrag */
export function folgeStand(termine) {
  const G = new Map(), M = new Map();
  for (const t of termine) if (t?.folge) (G.get(t.folge) || G.set(t.folge, []).get(t.folge)).push(t);
  for (const L of G.values()) if (L.length > 1) L.sort((a, b) => `${a.datum || '9'}${a.zeit || ''}`.localeCompare(`${b.datum || '9'}${b.zeit || ''}`)).forEach((t, i) => M.set(t.id, { nr: i + 1, von: L.length }));
  return M;
}
