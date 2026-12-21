// BMA Servicebuch – Prüfergebnis als Combobox (Lastenheft 16.12.2026, 2.2 / C2). Rein, ohne Imports.
// Vorschläge aus Einstellungen › Prüfvorgaben › Fristen & Prüfergebnisse „Prüfergebnisse der Melder“ (je Eintrag Text t und Kategorie k); freier Text hat die Kategorie „sonstiges“.

export const KATEGORIEN = ['ok', 'mangel', 'nicht geprueft', 'entfaellt'];
export const KATEGORIE_NAMEN = { ok: 'in Ordnung', mangel: 'Mangel', 'nicht geprueft': 'nicht geprüft', entfaellt: 'entfällt', sonstiges: 'sonstiges' };
export const ERGEBNISSE_VORGABE = [
  { t: 'i. O.', k: 'ok' }, { t: 'n. i. O.', k: 'mangel' }, { t: 'Defekt', k: 'mangel' }, { t: 'Verschmutzt', k: 'mangel' },
  { t: 'Nicht zugänglich', k: 'nicht geprueft' }, { t: 'Prüfen nicht möglich', k: 'nicht geprueft' }, { t: 'Ausgetauscht', k: 'ok' }, { t: 'Nicht vorhanden', k: 'entfaellt' },
];
/** Normalform für den Vergleich: klein, ohne Leerzeichen und Punkte („ I. O. “ → „io“) */
export const normErgebnis = s => String(s ?? '').toLowerCase().replace(/[\s.]+/g, '');
/** Liste aus den Einstellungen: leere Texte weg, unbekannte Kategorie → „sonstiges“; ohne Einstellung die Vorgabe */
export function listeAus(x) {
  if (!Array.isArray(x)) return ERGEBNISSE_VORGABE.map(e => ({ ...e }));
  return x.map(e => ({ t: String(e?.t ?? '').trim().slice(0, 80), k: KATEGORIEN.includes(e?.k) ? e.k : 'sonstiges' })).filter(e => e.t);
}
/** Vorschläge zum Eingabetext: Teiltreffer im Text (ohne Groß-/Kleinschreibung) oder in der Normalform; leer → alle */
export function vorschlaege(text, liste = ERGEBNISSE_VORGABE) {
  const s = String(text ?? '').trim().toLowerCase(), n = normErgebnis(text);
  if (!s) return liste.slice();
  return liste.filter(e => e.t.toLowerCase().includes(s) || (n && normErgebnis(e.t).includes(n)));
}
/** Kategorie eines Ergebnisses: Eintrag der Liste (Normalform gleich) → seine Kategorie, sonst „sonstiges“; leer → '' */
export function kategorie(text, liste = ERGEBNISSE_VORGABE) {
  const n = normErgebnis(text); if (!n) return '';
  return (liste.find(e => normErgebnis(e.t) === n) || { k: 'sonstiges' }).k;
}
