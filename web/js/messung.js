// BMA Servicebuch – Bewertung der Messungen (seit 1.7.0, Spec 4). Rein, ohne Imports.
// Schallpegel: Alarm ≥ 65 dB(A), Schlafraum ≥ 75 dB(A), mindestens 10 dB(A) über dem Ruhepegel (Betriebsschall), unter 120 dB(A).
// STIPA: je Punkt STI ≥ 0,45; Mittelwert über die gesamte Messung über 0,5 (genau 0,50 reicht nicht).
export const GRENZEN = { alarm: 65, schlaf: 75, abstand: 10, max: 120, stiPunkt: 0.45, stiMittel: 0.5 };
const z = v => { if (v === '' || v == null) return NaN; return typeof v === 'number' ? v : +String(v).replace(',', '.'); };
export function bewerteSchall(p) {
  const ruhe = z(p.ruhe), alarm = z(p.alarm), g = [];
  if (!isFinite(alarm)) return { ok: false, gruende: ['Alarmschallpegel fehlt'] };
  const min = p.schlaf ? GRENZEN.schlaf : GRENZEN.alarm;
  if (alarm < min) g.push(`Alarmschallpegel ${alarm} dB(A) unter ${min} dB(A)${p.schlaf ? ' (Schlafraum)' : ''}`);
  if (isFinite(ruhe) && alarm - ruhe < GRENZEN.abstand) g.push(`nur ${Math.round((alarm - ruhe) * 10) / 10} dB(A) über dem Ruhepegel (mindestens 10 dB(A))`);
  if (alarm >= GRENZEN.max) g.push(`Alarmschallpegel ${alarm} dB(A) nicht unter 120 dB(A)`);
  return { ok: !g.length, gruende: g };
}
export function bewerteStipa(punkte) {
  const w = (punkte || []).map(p => z(p.sti));
  if (!w.length || w.some(x => !isFinite(x))) return { ok: false, mittel: NaN, einzelUnter: w.map((x, i) => isFinite(x) ? -1 : i).filter(i => i >= 0) };
  const mittel = Math.round(w.reduce((s, x) => s + x, 0) / w.length * 1e6) / 1e6, einzelUnter = w.map((x, i) => x < GRENZEN.stiPunkt ? i : -1).filter(i => i >= 0);
  return { ok: !einzelUnter.length && mittel > GRENZEN.stiMittel, mittel, einzelUnter };
}
