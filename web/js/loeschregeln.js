// BMA Servicebuch – Löschen im laufenden Auftrag (30.12.2026): wer darf was, was fehlt danach zum Abschluss. Rein, ohne Imports.
// Gleiche Regeln in lib/loeschen.py (tests/loeschregeln_test.mjs vergleicht beide). Entwurf: docs/superpowers/specs/2026-12-30-loeschen-geraetespeicher-design.md
/** Fristen des Papierkorbs in Tagen */
export const PAPIERKORB_TAGE = [7, 14, 30, 60, 90, 180];
/** Protokolle: Fertigstellen fragt nach der Unterschrift. Wird ein fertiges gelöscht, muss es vor dem Abschluss neu erstellt werden */
export const PROTOKOLL_ARTEN = ['ibnprotokoll', 'schallmessung', 'uebergabe', 'unterweisung', 'abnahme', 'maengelbericht', 'pruefprotokoll'];
/** Auftrag und Vorgang, zu denen eine Datei (bezug „art:id“) oder ein Datensatz gehört → { auftrag, vorgang } */
export function ortVon(x, hol) {
  if (x?.bezug) {
    const m = /^(auftrag|vorgang|dokument|mangel|plan|lieferschein):(.+)$/.exec(x.bezug), r = m && hol(m[2]); if (!r) return {};
    if (m[1] === 'auftrag') return { auftrag: r };
    if (m[1] !== 'vorgang') return ortVon({ ...r, bezug: '' }, hol);
    return { auftrag: r.auftrag ? hol(r.auftrag) : undefined, vorgang: r };
  }
  const vorgang = hol(x?.vorgang || x?.pruefung || '') || undefined, auftrag = hol(vorgang?.auftrag || x?.auftrag || '') || undefined;   // der Vorgang zählt zuerst: Er lässt sich später einem anderen Auftrag zuordnen
  return { auftrag, vorgang };
}
/** 'laufend' | 'zu' | '' (gehört zu keinem Auftrag). Interne Aufträge und Vorgänge ohne Auftrag: es zählt der Vorgang */
export function stand({ auftrag, vorgang }, fertig, phasen = () => []) {
  if (auftrag && (!auftrag.intern || fertig(auftrag))) return fertig(auftrag) ? 'zu' : 'laufend';
  if (vorgang) return vorgang.status === 'abgeschlossen' ? 'zu' : 'laufend';
  if (!auftrag) return '';
  const P = phasen(auftrag.id); return P.length && P.every(p => p.status === 'abgeschlossen') ? 'zu' : 'laufend';
}
/** Was darf das Konto? 'loeschen' | 'antrag' (Löschung beantragen) | 'zu' (abgeschlossen) | '' (nichts).
 *  recht: alle/eigene/keine · eigen: selbst hochgeladen oder erstellt · pl: Projektleiter dieses Auftrags · alt: Recht außerhalb von Aufträgen · antrag: es liegt ein offener Löschantrag vor */
export function urteil({ stand: s = '', stufe = 0, recht = 'keine', eigen = false, pl = false, alt = false, antrag = false }) {
  if (s === 'zu') return 'zu';
  if (stufe < 1) return '';
  if (!s) return alt ? 'loeschen' : '';
  if (recht === 'alle' || pl || eigen && (recht === 'eigene' || antrag)) return 'loeschen';
  return recht === 'eigene' ? 'antrag' : '';
}
export const schrittVon = d => d.vorgang || d.pruefung || '';
/** Gelöschte Protokolle (Felder dw_<id> am Auftrag), für die im selben Schritt noch kein neues fertiges da ist – je Art und Schritt eines */
export function fehlendeProtokolle(auftrag, dokumente) {
  const M = new Map();
  for (const [k, v] of Object.entries(auftrag || {})) if (k.startsWith('dw_') && v?.art) M.set(`${v.art}|${v.schritt || ''}`, { ...v, id: k.slice(3) });
  for (const d of dokumente || []) if (d.fertig && !d.weg) M.delete(`${d.art}|${schrittVon(d)}`);
  return [...M.values()];
}
