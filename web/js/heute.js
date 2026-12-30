// BMA Servicebuch – „Heute“ im Mein Bereich (Auftragskette Stufe 1, Entwurf 18.12.2026, Abschnitt 5). Rein, ohne Imports.
// Karten für den Tag des Technikers: zuerst die Termine von heute nach Uhrzeit, danach laufende und pausierte Aufträge ohne heutigen Termin.

const BEGONNEN = ['laeuft', 'pausiert'];
/** Adresse eines Schritts innerhalb des Auftrags (wie ablaufleiste.js schrittZiel) */
const zielVon = s => !s ? '' : s.stand !== 'fehlt' && s.vorgang ? 'phase-' + s.vorgang : s.art === 'arbeiten' ? 'bericht' : s.art === 'doku' ? 'dokumente' : 'schritt-' + s.id;
/** Schritt, an dem der Auftrag steht: der laufende, sonst der pausierte, sonst der nächste geplante (ohne Abschluss). „Arbeiten“ läuft oft nebenher (offene Aufgaben, Nachweise): ein anderer laufender Schritt geht vor */
export const aktuellerSchritt = kette => { const S = (kette || []).filter(s => s && s.art !== 'abschluss'); const mit = st => S.find(x => x.stand === st && x.art !== 'arbeiten') || S.find(x => x.stand === st); return mit('laeuft') || mit('pausiert') || S.find(x => x.stand === 'geplant') || null; };
/** termine = [{ datum, zeit, auftrag }] (eigene) · auftraege = [{ id, nummer, titel, objekt, ort, stand }] (eigene, stand = Ablaufstand) · ketten = { id: kette } ·
 *  heute = 'JJJJ-MM-TT' · gesehen = Menge der auf diesem Gerät geöffneten Aufträge
 *  → [{ zeit, auftrag, nummer, titel, objekt, ort, kette, schritt, ziel, knopf: 'Weiterarbeiten' | 'Öffnen', neu }] */
export function heuteKarten({ termine = [], auftraege = [], ketten = {}, heute = '', gesehen = new Set() } = {}) {
  const A = new Map((auftraege || []).filter(a => a && a.stand !== 'gemeldet' && a.stand !== 'abgeschlossen').map(a => [a.id, a])), L = [], drin = new Set();
  const karte = (a, zeit) => {
    const KE = ((ketten || {})[a.id] || []).filter(Boolean);
    const s = aktuellerSchritt(KE);
    const begonnen = !!s && BEGONNEN.includes(s.stand) || a.stand === 'arbeit' || a.stand === 'pausiert';
    return { zeit: zeit || '', auftrag: a.id, nummer: a.nummer || '', titel: a.titel || '', objekt: a.objekt || '', ort: a.ort || '', kette: KE, schritt: s ? s.voll || s.name : '', ziel: zielVon(s), knopf: begonnen ? 'Weiterarbeiten' : 'Öffnen', neu: !gesehen.has(a.id) };
  };
  for (const t of (termine || []).filter(t => t && t.datum === heute && A.has(t.auftrag)).sort((x, y) => String(x.zeit || '99').localeCompare(String(y.zeit || '99')))) {
    if (drin.has(t.auftrag)) continue; drin.add(t.auftrag); L.push(karte(A.get(t.auftrag), t.zeit));
  }
  for (const a of A.values()) if (!drin.has(a.id) && (a.stand === 'arbeit' || a.stand === 'pausiert')) { drin.add(a.id); L.push(karte(a, '')); }
  return L;
}
/** Merker „gesehen“ (localStorage „servicebuch-gesehen“): Text → Menge; kaputter oder fehlender Inhalt → leere Menge */
export function gesehenLesen(text) { try { const l = JSON.parse(text || '[]'); return new Set(Array.isArray(l) ? l.filter(x => typeof x === 'string') : []); } catch { return new Set(); } }
/** Menge um eine Kennung ergänzt → Text zum Speichern (höchstens die letzten 500) */
export const gesehenMit = (menge, id) => JSON.stringify([...new Set([...menge, id])].slice(-500));
export const GESEHEN = 'servicebuch-gesehen';
/** Auftrag als „gesehen“ merken (auf diesem Gerät, sp = localStorage) – sofort, damit „neu“ auch nach sofortigem Wechsel in den Mein Bereich weg ist */
export function gesehenMerken(id, sp = globalThis.localStorage) { try { const g = gesehenLesen(sp.getItem(GESEHEN)); if (!g.has(id)) sp.setItem(GESEHEN, gesehenMit(g, id)); } catch { /* ohne Speicher bleibt „neu“ stehen */ } }
