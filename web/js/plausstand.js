// BMA Servicebuch – Umgang mit einem Hinweis der Plausibilitätsprüfung (Liste 13.12.2026). Rein, ohne Imports.
// Gespeichert je Hinweis: { ok: true, art: 'abw' | 'mangel' | 'bem', grund (Abweichung), bem (Text von Mangel/Bemerkung), mangel (Kennung), text (Hinweis), datum, von }.
// Bestätigungen bis 1.12.1 ({ ok: true, grund }) gelten als zulässige Abweichung. „ok“ heißt seitdem: bearbeitet (zählt nicht mehr als „nicht bestätigt“).
export const PLAUS_ARTEN = [['', 'offen'], ['abw', 'Zulässige Abweichung (z. B. andere lokale oder baurechtliche Regelung)'], ['mangel', 'Als Mangel aufnehmen'], ['bem', 'Als Bemerkung vermerken']];
/** '' (offen) | 'abw' | 'mangel' | 'bem' */
export const plausArt = b => !b?.ok ? '' : b.art === 'mangel' || b.art === 'bem' ? b.art : 'abw';
/** Stand eines Hinweises für Anzeige und Protokoll */
export function plausZeile(h, b) {
  const art = plausArt(b);
  return { text: h.text, quelle: h.quelle, ok: !!art, art, grund: art === 'abw' ? b.grund || '' : '', bem: art === 'mangel' || art === 'bem' ? b.bem || '' : '' };
}
/** Zeile unter dem Hinweis im Protokoll; nimmt auch die bis 1.12.1 gespeicherte Form { ok, grund } */
export function plausText(q) {
  const art = q?.art || (q?.ok ? 'abw' : '');
  if (art === 'mangel') return 'Als Mangel aufgenommen' + (q.bem ? ': ' + q.bem : '');
  if (art === 'bem') return 'Bemerkung' + (q.bem ? ': ' + q.bem : '');
  return art ? 'Als zulässige Abweichung bestätigt' + (q.grund ? ': ' + q.grund : '') : 'Nicht bestätigt.';
}
