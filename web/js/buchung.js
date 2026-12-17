// BMA Servicebuch – Buchungen am Auftrag (seit 1.7.0, Spec 2). Rein, ohne Imports.
// Jede Buchung ist ein eigener Datensatz „buchung“ (zwei Geräte buchen offline ohne Konflikt):
//   Stunde:   { typ:'stunde', datum, techniker, std, zone?, anlage?, fahrzeit?, km? } – eine Zeile je Tag und Techniker
//   Material: { typ:'lieferung'|'rueck', datum, pid?|text?, menge, lieferschein?, anlage? } – Material ohne Position ist Zusatzposition
// Nachweis-Stand je Buchung: offen | nachgewiesen (von Hand oder durch einen Bericht im Programm).
const zahlVon = v => { if (v === '' || v == null) return NaN; return typeof v === 'number' ? v : +String(v).trim().replace(',', '.'); };
const datumOk = d => /^\d{4}-\d\d-\d\d$/.test(String(d || ''));
export function stundenZeile(e) {
  if (!datumOk(e.datum)) throw new Error('Bitte das Datum angeben.');
  const std = zahlVon(e.std); if (!(std > 0 && std <= 24)) throw new Error('Stunden als Zahl größer 0 und höchstens 24 (Komma erlaubt).');
  const o = { typ: 'stunde', datum: e.datum, techniker: String(e.techniker || '').trim(), std };
  if (!o.techniker) throw new Error('Bitte den Techniker angeben.');
  if (e.zone) o.zone = String(e.zone); if (e.anlage) o.anlage = e.anlage;
  if (e.fahrzeit !== undefined && e.fahrzeit !== '') { const f = zahlVon(e.fahrzeit); if (!(f >= 0 && f <= 24)) throw new Error('Fahrzeit in Stunden (0 bis 24).'); o.fahrzeit = f; }
  if (e.km !== undefined && e.km !== '') { const k = zahlVon(e.km); if (!(k >= 0 && k <= 5000)) throw new Error('Kilometer als Zahl (0 bis 5000).'); o.km = k; }
  return o;
}
/** Fahrzone: Zeile → Auftrag → Kunde (Feld fz) */
/** Fahrzone (Lastenheft 16.12.2026, 1.14): Zeile → Auftrag (von Hand überschrieben) → Objekt der Anlage der Zeile → Objekt der (ersten) Anlage
 *  des Auftrags → Kunde (Rückfall wie bisher) → ''. fahrzoneQuelle nennt, woher sie kommt (Anzeige „aus Objekt“). */
const ZONE_WEG = [['zeile', q => q.zeile?.zone], ['auftrag', q => q.auftrag?.zone], ['objekt', q => q.zeileObjekt?.zone], ['objekt', q => q.objekt?.zone], ['kunde', q => q.kunde?.fz]];
export const fahrzoneFuer = (q = {}) => { for (const [, f] of ZONE_WEG) { const v = String(f(q) ?? '').trim(); if (v) return v; } return ''; };
export const fahrzoneQuelle = (q = {}) => { for (const [k, f] of ZONE_WEG) if (String(f(q) ?? '').trim()) return k; return ''; };
/** Anfahrten je Zone: verschiedene Paare Datum + Techniker der Stundenbuchungen */
export function zoneZaehlung(b) {
  const je = {};
  for (const x of b || []) if (x.typ === 'stunde' && x.zone) (je[x.zone] = je[x.zone] || new Set()).add(x.datum + '|' + x.techniker);
  return Object.fromEntries(Object.entries(je).map(([z, s]) => [z, s.size]));
}
export function lieferungZeile(e) {
  if (!datumOk(e.datum)) throw new Error('Bitte das Datum angeben.');
  const menge = zahlVon(e.menge); if (!(menge > 0 && menge <= 1e6)) throw new Error('Menge als Zahl größer 0 (Komma erlaubt).');
  if (!e.pid && !String(e.text || '').trim()) throw new Error('Bitte eine Position wählen oder das Material benennen.');
  const o = { typ: e.rueck ? 'rueck' : 'lieferung', datum: e.datum, menge };
  if (e.pid) o.pid = e.pid; else o.text = String(e.text).trim();
  if (e.einheit) o.einheit = e.einheit; if (e.lieferschein) o.lieferschein = e.lieferschein; if (e.anlage) o.anlage = e.anlage;
  return o;
}
export const offeneNachweise = b => (b || []).filter(x => x.nachweis !== 'nachgewiesen').sort((x, y) => String(x.datum).localeCompare(String(y.datum)));
export const nachweisSetzen = (b, o) => ({ ...b, nachweis: 'nachgewiesen', nachweisTs: o.ts, nachweisQuelle: o.quelle, ...(o.nr ? { nachweisNr: o.nr } : {}) });
export const nachweisZurueck = b => { const n = { ...b, nachweis: 'offen' }; delete n.nachweisTs; delete n.nachweisQuelle; delete n.nachweisNr; return n; };
