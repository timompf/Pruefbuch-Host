// BMA Servicebuch – Bericht, Zeiten, Material und Aufgaben des Auftrags (Lastenheft 16.12.2026, 1.0b). Rein, ohne Imports.
// Die Einträge bleiben, wo sie heute stehen (je Eintrag ein Feld bzw. Datensatz, keine Migration):
//   Zeiten vor Ort   vo_<id> am Auftrag, optional mit vorgang (Phase)
//   Stunden/Material Buchungen (buchung) mit auftrag und optional vorgang
//   Aufgaben         Datensätze aufgabe mit auftrag und optional vorgang
//   Bericht          be_<id> am Auftrag (optional vorgang) und die Einsatzberichte der Phasen (vom Aufrufer als berichte übergeben)
// Der Auftrag sammelt sie für die Anzeige: [{ quelle: 'auftrag'|phaseId, phaseName, eintrag }], chronologisch.

const felder = (x, p) => Object.entries(x || {}).filter(([k, v]) => k.startsWith(p) && v && typeof v === 'object' && !v.weg).map(([k, v]) => ({ ...v, id: k.slice(p.length) }));
const zeitpunkt = e => `${e.datum || ''} ${e.zeit || e.von || ''}`;
const stunden = e => { const m = s => { const [h, mi] = String(s || '').split(':').map(Number); return Number.isFinite(h) ? h * 60 + (mi || 0) : NaN; };
  const d = m(e.bis) - m(e.von); return Number.isFinite(d) && d > 0 ? d / 60 : 0; };

/** Einträge einer Art ('bericht'|'zeiten'|'material'|'aufgaben') des Auftrags aus Auftrag und Phasen; phasen: [{ id, name }] */
export function sammeln({ auftrag, phasen = [], buchungen = [], aufgaben = [], berichte = [] } = {}, art) {
  if (!auftrag) return [];
  const id = auftrag.id, P = new Map((phasen || []).map(p => [p.id, p.name || '']));
  const zeile = (e, art2) => { const q = e.vorgang && P.has(e.vorgang) ? e.vorgang : e.vorgang ? e.vorgang : 'auftrag';
    return { quelle: q, phaseName: q === 'auftrag' ? '' : (P.get(q) || ''), art: art2, eintrag: e }; };
  const B = (buchungen || []).filter(b => b && b.auftrag === id && !b.weg);
  let L;
  if (art === 'zeiten') L = [...felder(auftrag, 'vo_').map(e => zeile(e, 'vorort')), ...B.filter(b => b.typ === 'stunde').map(b => zeile(b, 'stunde'))];
  else if (art === 'material') L = B.filter(b => b.typ !== 'stunde').map(b => zeile(b, b.typ || 'material'));
  else if (art === 'aufgaben') L = (aufgaben || []).filter(a => a && a.auftrag === id && !a.weg).map(a => zeile(a, 'aufgabe'));
  else if (art === 'bericht') L = [...felder(auftrag, 'be_').map(e => zeile(e, 'eintrag')), ...(berichte || []).filter(e => e && e.text).map(e => zeile(e, 'einsatz'))];
  else return [];
  return L.sort((x, y) => zeitpunkt(x.eintrag).localeCompare(zeitpunkt(y.eintrag)));
}
/** Nach Phase filtern: null/'' = alle, 'auftrag' = nur Einträge ohne Phase, sonst die Kennung der Phase */
export const filtern = (liste, phase) => !phase ? liste : liste.filter(x => x.quelle === phase);
/** Summe: Zeiten in Stunden (Buchungen + abgeschlossene Zeiten vor Ort), Material als Menge */
export function summe(liste, art) {
  const r = (liste || []).reduce((s, x) => s + (art === 'zeiten' ? (x.art === 'vorort' ? stunden(x.eintrag) : +x.eintrag.std || 0) : +x.eintrag.menge || 0), 0);
  return Math.round(r * 100) / 100;
}
