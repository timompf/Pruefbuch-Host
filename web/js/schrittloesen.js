// BMA Servicebuch – falsch angelegten Schritt aus dem Auftrag löschen (30.12.2026): wer darf es, was sperrt es, was bleibt am Auftrag. Rein, ohne Imports.
// Der Schritt geht samt Vorgang; Gebuchtes, Zeiten, Aufgaben, Termine, Anhänge und interne Notizen bleiben am Auftrag, Mängel an der Anlage. Oberfläche: schrittloeschen.js
const ohne = (x, k) => Object.fromEntries(Object.entries(x).filter(([n]) => n !== k));
/** Felder des Auftrags, die auf den Vorgang verweisen, ohne diesen Verweis: Zeiten vor Ort, Berichtseinträge, interne Notizen */
export const auftragFelder = (au, vid) => Object.fromEntries(Object.entries(au || {}).flatMap(([k, v]) => {
  const bezug = /^(vo|be)_/.test(k) ? 'vorgang' : k.startsWith('no_') ? 'schritt' : '';
  return bezug && v && typeof v === 'object' && v[bezug] === vid ? [[k, ohne(v, bezug)]] : [];
}));
/** Feld des Schritts als gestrichen; ein Vorgang ohne eigenen Schritt hat keins */
export const streichen = (au, sid) => au?.['sch_' + sid] ? { ['sch_' + sid]: { ...au['sch_' + sid], weg: true } } : {};
/** Darf das Konto diesen Schritt löschen? auftraege = Recht „Aufträge anlegen und ändern“, geplant = der Schritt steht als sch_<id> am Auftrag (vom Büro angelegt).
 *  Interner Auftrag: nur Einsätze – Wartung und Inbetriebnahme werden dort abgebrochen */
export function darf({ stufe = 0, fertig = false, intern = false, auftraege = false, quelle = '', geplant = false }) {
  if (stufe < 1 || fertig) return false;
  return intern ? quelle === 'einsatz' : auftraege || (quelle === 'einsatz' && !geplant);
}
/** Warum sich der Vorgang nicht löschen lässt ('' = es geht). Dieselben Grenzen setzt server.py; allein = einziger Vorgang eines internen Auftrags, der dann mitgeht */
export function sperre({ v = {}, quelle = '', darfPruefung = false, dokumente = 0, buchungen = 0, dateien = 0, allein = false }) {
  if (v.status === 'abgeschlossen' || v.rev || v.rev_nr) return 'Ein abgeschlossener Schritt lässt sich nicht löschen.';
  if (quelle === 'pruefung' && v.status !== 'laufend' && !darfPruefung) return 'Abgebrochene Prüfungen löschen ist für dich nicht freigegeben.';
  if (dokumente) return dokumente === 1 ? 'Zu diesem Schritt gibt es ein Dokument. Bitte zuerst das Dokument löschen.' : `Zu diesem Schritt gibt es ${dokumente} Dokumente. Bitte zuerst die Dokumente löschen.`;
  if (allein && (buchungen || dateien)) return `Zu diesem Einsatz gibt es schon ${buchungen ? 'Stunden oder Material' : 'Anhänge'}. Bitte zuerst dort löschen.`;
  return '';
}
