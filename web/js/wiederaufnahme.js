// BMA Servicebuch – abgebrochene Inbetriebnahme, Meldertausch und Anlagenänderung wieder aufnehmen (30.12.2026). Rein, ohne Imports.
// Wartung und Inspektion bleiben abgebrochen: Quartal und Prüfzyklus hängen daran. Dieselben Regeln prüft server.py (wiederaufnahme, wiederaufnahme_pruefen).
export const ARTEN = ['Inbetriebnahme', 'Meldertausch', 'Anlagenänderung'];
export const moeglich = p => !!p && p.status === 'abgebrochen' && ARTEN.includes(p.art);

/** Warum lässt sich der Vorgang nicht fortsetzen? → null oder { text, vorgang? } (vorgang = Kennung des laufenden).
 *  laufend: andere laufende Prüfung der Anlage; auftragZu: Auftrag fertig (den internen schließt der Abbruch selbst); darf: Tätigkeit freigegeben */
export function sperre(p, { anlage, laufend = null, auftrag = null, auftragZu = false, darf = true }) {
  if (p.storno) return { text: 'Der Vorgang ist storniert.' };
  if (!anlage) return { text: 'Die Anlage gibt es nicht mehr.' };
  if (!darf) return { text: `Die Tätigkeit „${p.art}“ ist für dich nicht freigegeben.` };
  if (laufend) return { text: `An der Anlage läuft gerade: ${laufend.art || 'Prüfung'}.`, vorgang: laufend.id };
  if (auftrag?.archiv) return { text: 'Der Auftrag ist archiviert.' };
  if (auftrag && auftragZu && !auftrag.intern) return { text: 'Der Auftrag ist abgeschlossen.' };
  return null;
}
/** Felder für das Fortsetzen: Der Abbruch wandert mit Name und Zeit der Wiederaufnahme in „abbrueche“ */
export const fortsetzenFelder = (p, { name, zeit }) => ({ status: 'laufend', abgebrochen: null, abbrueche: [...(p.abbrueche || []), { ...(p.abgebrochen || {}), weiterVon: name || '–', weiterZeit: zeit }] });

const seit = p => String(p.abgebrochen?.zeit || '');
/** Seit dem Abbruch an derselben Anlage abgeschlossene Vorgänge (Prüfungen und Einsätze), nach Zeit */
export const seither = (p, vorgaenge) => (vorgaenge || []).filter(v => v && v.id !== p.id && v.anlage === p.anlage && v.status === 'abgeschlossen' && !v.storno && String(v.abgeschlossen || '') > seit(p))
  .sort((a, b) => String(a.abgeschlossen).localeCompare(String(b.abgeschlossen)));
/** Was der Startdialog zum Fortsetzen anbietet: die jüngste abgebrochene dieser Art an der Anlage (im Auftrag nur dessen eigene), sofern sie nicht
 *  gesperrt (frei; dann auch keine ältere) und nicht durch einen späteren Abschluss derselben Art überholt ist → Vorgang oder null */
export const angebot = (pruefungen, { anlage, art, auftrag = '', frei = () => true }) => {
  const p = (pruefungen || []).filter(x => moeglich(x) && x.anlage === anlage && x.art === art && (!auftrag || x.auftrag === auftrag)).sort((a, b) => seit(b).localeCompare(seit(a)))[0];
  return p && frei(p) && !seither(p, pruefungen).some(v => v.art === art) ? p : null;
};
