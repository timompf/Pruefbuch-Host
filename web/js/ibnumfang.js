// BMA Servicebuch – Umfang der Inbetriebnahme bei Listen mit Prüfpunkten (Vorgabe Timon 30.12.2026): Netzteile, Steuergruppen und die übrigen Listen der Anlage.
// Geprüft wird, was neu ist; was es vor Beginn des Auftrags schon gab, bleibt draußen, bis es jemand in die Inbetriebnahme holt. Rein (nur neuerkennung.js).
// Je Eintrag ein Feld ih_<liste>_<id>: true = in die Inbetriebnahme geholt, false = zurück in den Bestand.
import { seitBeginn, auftragsBeginn } from './neuerkennung.js';

/** Liste der Anlage zu einem Listenabschnitt des Katalogs: netz, steuer, s<Seite>; '' = ohne Umfang */
export const listeVon = l => l === 'netzteile' ? 'netz' : l === 'steuer' ? 'steuer' : String(l || '').startsWith('seite:') ? 's' + l.slice(6) : '';
/* umfangAb: Kennzeichen der Inbetriebnahmen, die mit dieser Regel begonnen wurden. Ohne es ist nicht zu erkennen, ob Bestand von Hand oder vom Import geändert wurde – er bleibt dann dabei. */
export const feldName = (k, id) => `ih_${k}_${id}`;
/** Inbetriebnahmen, die vor dieser Regel abgeschlossen wurden, behalten den vollen Umfang – auch in ihrer Revision */
export const voll = p => p?.art !== 'Inbetriebnahme' || (!p.umfang && (p.status !== 'laufend' || !!p.rev));
/** Einträge, die erst nach Beginn des Auftrags durch einen Import an die Anlage kamen: { liste: Menge der Ids }; nach dem Abschluss gilt, was festgehalten ist */
export const dazuVon = (p, a, au) => p?.umfang ? {} : seitBeginn(a, auftragsBeginn(au, p)).listen;
export const beantwortet = w => Object.values(w || {}).some(x => x && ['e', 'wert', 'anz', 'bem'].some(f => String(x[f] ?? '').trim()));
/** Einträge L der Liste k aufteilen: { drin, draussen }. W = Antworten des Abschnitts je Eintrag, dazu = Ergebnis von dazuVon */
export function umfang(p, k, L, { W = {}, dazu = {} } = {}) {
  const drin = [], draussen = [], da = new Set();
  for (const x of L || []) {
    const id = String(x?.id ?? ''); if (id && da.has(id)) continue; da.add(id);   // nach dem Abschluss steht ein neuer Eintrag in Anlage und Entwurf
    const el = p?.[`el_${k}_${id}`], neu = !!el && !el.weg && (!el.ersetzt || !p.umfangAb), ih = p?.[feldName(k, id)];
    if (voll(p) || !id || beantwortet(W?.[id])) drin.push(x);
    else if (x.entfernen) continue;   // wird entfernt: nichts zu prüfen
    else (ih ?? (neu || !!dazu[k]?.has(id)) ? drin : draussen).push(x);
  }
  return { drin, draussen };
}
/** beim Abschluss festhalten, was nur wegen der gemerkten Importe geprüft wurde (die Stände davor verfallen), und die Regel kennzeichnen */
export function festhalten(p, listen, dazu) {
  if (voll(p)) return {};
  const f = { umfang: 1 };
  for (const [k, L] of Object.entries(listen)) for (const x of L) if (dazu[k]?.has(String(x.id)) && p[feldName(k, x.id)] == null) f[feldName(k, x.id)] = true;
  return f;
}
