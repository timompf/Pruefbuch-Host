// BMA Servicebuch – Stammdaten im Dokument (Lastenheft 16.12.2026, 2.4 / D2). Rein, ohne Imports.
// Das Popup „Stammdaten“ zeigt nur die Felder, die im Dokument vorkommen. Je Feld: nur in diesem Dokument ändern („hier“)
// oder auch in den Stammdaten („stamm“, nur Kunde und Objekt; die Anschrift bleibt Text des Dokuments).
// Werte, die nur im Dokument geändert wurden, merkt sich die Anlage (kv_<id>), damit sie beim nächsten Dokument wählbar sind.

export const KOPF_FELDER = [
  { feld: 'kunde', titel: 'Kunde', ziel: 'kunde', stamm: 'name' },
  { feld: 'kundeAdresse', titel: 'Anschrift des Kunden', ziel: 'dokument' },
  { feld: 'objekt', titel: 'Objekt', ziel: 'objekt', stamm: 'name' },
  { feld: 'objektAdresse', titel: 'Anschrift des Objekts', ziel: 'dokument' },
  { feld: 'kundenNr', titel: 'Kundennummer', ziel: 'kunde', stamm: 'nr' },
  { feld: 'auftragsNr', titel: 'Auftragsnummer', ziel: 'dokument' },
];
/** Felder des Kopfs, die im Dokument vorkommen (nicht leer); o.alle: alle bekannten */
export const kopfFelder = (kopf, { alle = false } = {}) => KOPF_FELDER.filter(f => alle || String(kopf?.[f.feld] ?? '').trim()).map(({ feld, titel, ziel }) => ({ feld, titel, ziel }));
/** Änderung: werte { feld: neuer Wert }, wahl { feld: 'hier'|'stamm' } → { kopf, stamm: { kunde?: {…}, objekt?: {…} } } */
export function kopfAenderung(kopf, werte, wahl = {}) {
  const neu = { ...(kopf || {}) }, stamm = {};
  for (const [feld, w] of Object.entries(werte || {})) {
    const f = KOPF_FELDER.find(x => x.feld === feld); if (!f) continue;
    const v = String(w ?? '').trim(); if (v === String(kopf?.[feld] ?? '').trim()) continue;
    neu[feld] = v;
    if (wahl[feld] === 'stamm' && f.stamm && f.ziel !== 'dokument') (stamm[f.ziel] ||= {})[f.stamm] = v;
  }
  return { kopf: neu, stamm };
}
/** Merker an der Anlage: kv_<id> = { feld, wert, ts, von } */
export const merker = (feld, wert, ts, von) => ({ feld, wert: String(wert ?? '').trim(), ts, von });
/** gemerkte Werte eines Felds aus den Feldern kv_* der Anlage, neueste zuerst, ohne Doppel */
export function gemerkt(anlage, feld) {
  const L = Object.entries(anlage || {}).filter(([k, v]) => k.startsWith('kv_') && v && !v.weg && v.feld === feld && v.wert).map(([, v]) => v)
    .sort((a, b) => String(b.ts || '').localeCompare(String(a.ts || '')));
  return [...new Set(L.map(v => v.wert))];
}
