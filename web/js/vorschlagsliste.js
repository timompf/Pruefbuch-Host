// BMA Servicebuch – Regeln der Vorschlagslisten unter Textfeldern (30.12.2026). Rein, ohne Imports. Anzeige und Tasten: feldliste.js.
const klein = s => String(s ?? '').toLocaleLowerCase('de');
const eng = s => klein(s).replace(/[\s.]+/g, '');      // „z.B.“ findet „z. B.“, „1. OG“ findet „1.OG“
const amWort = (t, i) => i === 0 || /[^\p{L}\p{N}]/u.test(t[i - 1]);

/** Text in Stücke teilen: [[Stück, gefunden]] – zum Hervorheben der gesuchten Wörter */
export function teile(wert, woerter) {
  const t = String(wert), k = klein(t); if (k.length !== t.length) return [[t, false]];
  const an = new Uint8Array(t.length);
  for (const w of woerter) { let i = k.indexOf(w); for (let j = i; j >= 0; j = k.indexOf(w, j + 1)) if (amWort(k, j)) { i = j; break; } if (i >= 0) an.fill(1, i, i + w.length); }
  const R = []; for (let i = 0; i < t.length; i++) { const g = !!an[i]; if (R.length && R.at(-1)[1] === g) R.at(-1)[0] += t[i]; else R.push([t[i], g]); }
  return R;
}
/** eintraege: Texte oder { wert, unter }; ohne Text alle in ihrer Reihenfolge, sonst Treffer: Anfang, Wortanfang, irgendwo.
 *  → { liste: [{ wert, unter, teile }], mehr: Zahl der nicht gezeigten } */
export function treffer(eintraege, text = '', max = 100) {
  const E = eintraege.map(e => typeof e === 'object' && e ? { wert: String(e.wert ?? ''), unter: String(e.unter ?? '') } : { wert: String(e ?? ''), unter: '' }).filter(e => e.wert);
  const s = klein(text).trim(), W = s.split(/\s+/).filter(Boolean), n = eng(text);
  const rang = e => {
    if (!s) return 0; const k = klein(e.wert);
    if (k.startsWith(s)) return 0;
    if (W.every(w => k.includes(w))) return W.every(w => { for (let i = k.indexOf(w); i >= 0; i = k.indexOf(w, i + 1)) if (amWort(k, i)) return true; return false; }) ? 1 : 2;
    if (n && eng(e.wert).includes(n)) return 2;
    return e.unter && W.every(w => klein(e.unter + ' ' + e.wert).includes(w)) ? 3 : -1;
  };
  const T = E.map((e, i) => ({ e, i, r: rang(e) })).filter(x => x.r >= 0).sort((a, b) => a.r - b.r || a.i - b.i);
  return { liste: T.slice(0, max).map(({ e }) => ({ ...e, teile: teile(e.wert, W) })), mehr: Math.max(0, T.length - max) };
}
/** Welcher Eintrag ist beim Tippen schon markiert (Enter übernimmt ihn)? Nur ein eindeutiger: genau ein Treffer ab 2 Zeichen, keine reine Zahl
 *  („1“ soll nicht „10“ werden). erste: Feld mit festen Werten (Prüfergebnis) – dort immer der erste Treffer. */
export function vorgewaehlt(text, liste, erste = false) {
  const t = String(text ?? '').trim(); if (!t || !liste.length) return -1;
  if (erste) return 0;
  return liste.length === 1 && t.length >= 2 && !/^[\d\s.,/-]+$/.test(t) ? 0 : -1;
}
/** Feld mit mehreren Angaben (Trennzeichen ;): bearbeitet wird die letzte → [davor, letzte] */
export function letzteAngabe(text, trenner = '') {
  const i = trenner ? String(text).lastIndexOf(trenner) : -1;
  return i < 0 ? ['', String(text)] : [String(text).slice(0, i + 1) + ' ', String(text).slice(i + 1).trimStart()];
}
