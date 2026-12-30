// Terminarten und mehrtägige eigene Termine (28.12.2026) – reine Regeln; Import nur aus dem reinen Modul arbeiten.js
import { arbeitenVon } from './arbeiten.js';
/** Mitgelieferte Terminarten: eine Liste für Termine an der Anlage, im Auftrag und ohne Anlage */
const ANLAGE = ['Wartung', 'Inspektion', 'Inbetriebnahme', 'Instandsetzung', 'Störungseinsatz', 'Montage', 'Lieferung', 'Baubesprechung', 'Begehung', 'Sachverständigenabnahme', 'Aufschaltung', 'Unterweisung', 'Übergabe'];
const EIGEN = ['Besprechung', 'Schulung', 'Werkstatt', 'Urlaub / Abwesenheit'];
const SONST = 'Sonstiges';
/** Terminarten aus der Einstellung „listen“. Bis 1.29.0 hieß die Liste „Terminzwecke“ und kannte die Arten eigener Termine nicht: Sie werden ergänzt,
 *  bis die neue Liste einmal gespeichert ist – danach gilt genau diese. */
export function terminarten(e) {
  if (Array.isArray(e?.terminart)) return [...e.terminart];
  return [...new Set([...(Array.isArray(e?.terminzweck) ? e.terminzweck : ANLAGE).filter(x => x !== SONST), ...EIGEN, SONST])];
}
const PRUEFUNG = /^(wartung|inspektion)(?![a-zäöüß])/i, ABWESEND = /urlaub|abwesen|krank/i;
/** Was zum Termin passt: ort 'anlage' (auch im Auftrag) ohne Abwesenheit, 'eigen' (ohne Anlage) ohne Wartung und Inspektion */
export const artenFuer = (liste, ort) => (liste || []).filter(a => !(ort === 'eigen' ? PRUEFUNG : ABWESEND).test(a));
export const abwesend = art => ABWESEND.test(String(art || ''));
/** Alle Arten eines Termins ohne Doppelte, in der Reihenfolge seiner Arbeiten (30.12.2026) */
export const artenVon = t => [...new Set(arbeitenVon(t).map(a => a.art).filter(Boolean))];
/** „Wartung, Inbetriebnahme“; ohne Art der Titel */
export const artText = t => artenVon(t).join(', ') || t?.titel || '';

// ---------- Zeitraum: datum = erster, bisDatum = letzter Tag (leer = eintägig; „bis“ ist die Uhrzeit)
export const letzterTag = t => (t?.datum ? (t.bisDatum > t.datum ? t.bisDatum : t.datum) : '');
export const amTag = (t, tag) => !!t?.datum && t.datum <= tag && tag <= letzterTag(t);
/** monat = 'JJJJ-MM' */
export const imMonat = (t, monat) => !!t?.datum && t.datum.slice(0, 7) <= monat && monat <= letzterTag(t).slice(0, 7);
export const bisFehler = (von, bis) => (von && bis && bis < von ? 'Der letzte Tag liegt vor dem ersten.' : '');
export function bisFrage(von, bis) {
  const n = von && bis ? Math.round((Date.parse(bis) - Date.parse(von)) / 864e5) + 1 : 0;
  return n > 60 ? `Der Termin dauert ${n} Tage.` : '';
}
