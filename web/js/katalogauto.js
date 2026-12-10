// BMA Servicebuch – Prüfpunkte der IBN, die sich aus anderen Angaben ergeben (Freigabe der Streichliste am 10.12.2026). Rein, ohne Imports.
// Anzahlpunkte je Meldertyp: Anzahl und Ergebnis aus der Melder-Matrix; Haken „manuell erfassen“ macht daraus Eingabefelder, die die Matrix im Protokoll ersetzen.
// Schallpunkte: stehen im Reiter Schallmessung und werden aus den Messpunkten ausgefüllt, soweit die Messung sie belegt.
const BMA = { m08: ['DKM'], m09: ['O/T'], m10: ['ORM', 'ION'], m11: ['T', 'TDM', 'TMM'], m12: ['LRM'], m13: ['RAS'], m14: ['LWM'], m15: [], m16: [], m17: [] };   // m15/m16 (TM), m17 (Funk) ohne eindeutigen Typ
const SCHALL = { BMA: { alarm: { a02: 'schall_durchgefuehrt', a03: 'schall_grenzen', a04: 'schall_abstand' } },
  SAA: { mess: { sm1: 'schall_durchgefuehrt', sm2: 'schall_abstand', sm3: 'schall_75', sm4: 'stipa_durchgefuehrt', sm5: 'stipa_min', sm6: '' } } };   // sm6: Kreis A/B wird nicht erfasst
const MATRIX_TYPEN = new Set(['BMA', 'EMA']);
const muster = text => { const w = String(text).replace(/^Funktionsprüfung\s+/i, '').replace(/\(.*?\)/g, '').trim().split(/\s+/)[0] || ''; const st = w.toLowerCase().replace(/(en|e|n|s)$/, ''); return st ? new RegExp(st.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null; };
/** Art eines Prüfpunkts: { art: 'matrix', codes, muster } · { art: 'schall', regel } · null */
export function zuordnung(typ, abschnitt, x) {
  const id = x?.[0];
  if (SCHALL[typ]?.[abschnitt] && id in SCHALL[typ][abschnitt]) return { art: 'schall', regel: SCHALL[typ][abschnitt][id] };
  if (MATRIX_TYPEN.has(typ) && abschnitt === 'melder' && x?.[2] === 'a') return typ === 'BMA' ? { art: 'matrix', codes: BMA[id] || [], muster: null } : { art: 'matrix', codes: [], muster: muster(x[1]) };
  return null;
}
export const istSchall = (typ, abschnitt, id) => !!(SCHALL[typ]?.[abschnitt] && id in SCHALL[typ][abschnitt]);
/** Abschnitt, dessen Punkte alle in den Reiter Schallmessung gewandert sind */
export const schallAbschnittLeer = (s, typ) => s.p.length > 0 && s.p.every(x => istSchall(typ, s.id, x[0]));
/** Anzahl und Ergebnis aus der Matrix; melder = [{ key, art }], erg = { key: { e } }; null = kein Melder dieses Typs */
export function matrixWert(z, melder, erg) {
  const L = (melder || []).filter(m => (z.codes || []).includes(m.art) || (z.muster && z.muster.test(String(m.art || ''))));
  if (!L.length) return null;
  const E = L.map(m => erg?.[m.key]?.e || '').filter(e => e !== 'np');
  return { anz: String(L.length), e: E.some(e => e && e !== 'ok') ? 'Nicht OK' : E.every(e => e === 'ok') ? 'OK' : '' };
}
const zahl = v => { if (v === '' || v == null) return NaN; return typeof v === 'number' ? v : +String(v).replace(',', '.'); };
const komma = v => String(Math.round(v * 1000) / 1000).replace('.', ',');
/** Wert eines Schallpunkts aus den Messpunkten (schall = Schallpegel, stipa = STIPA); null = Messung belegt den Punkt nicht */
export function schallWert(regel, schall, stipa) {
  const S = (schall || []).filter(m => isFinite(zahl(m.alarm))), T = (stipa || []).filter(m => isFinite(zahl(m.sti)));
  const pruef = (L, f) => { const f_ = L.filter(m => !f(m) && !(m.ueberschrieben && String(m.bem || '').trim())); return { e: f_.length ? 'Nicht OK' : 'OK', bem: f_.length ? 'nicht erfüllt an Messpunkt ' + f_.map(m => m.nr).join(', ') : `${L.length} Messpunkte` }; };
  if (regel === 'schall_durchgefuehrt') return S.length ? { e: 'OK', bem: `${S.length} Messpunkte` } : null;
  if (regel === 'schall_grenzen') return S.length ? pruef(S, m => zahl(m.alarm) >= (m.schlaf ? 75 : 65) && zahl(m.alarm) < 120) : null;
  if (regel === 'schall_abstand') { const L = S.filter(m => isFinite(zahl(m.ruhe))); return L.length ? pruef(L, m => zahl(m.alarm) - zahl(m.ruhe) >= 10) : null; }
  if (regel === 'schall_75') return S.length ? pruef(S, m => zahl(m.alarm) > 75) : null;
  if (regel === 'stipa_durchgefuehrt') return T.length ? { e: 'OK', bem: `${T.length} Messpunkte` } : null;
  if (regel === 'stipa_min') return T.length ? { wert: komma(Math.min(...T.map(m => zahl(m.sti)))) } : null;
  return null;
}
