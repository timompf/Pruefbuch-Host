// BMA Servicebuch – Zeiten vor Ort (Spec C). Rein, ohne Imports.
// Jeder Eintrag ist ein eigenes Feld „vo_<id>“ am Vorgang: { datum:'YYYY-MM-DD', von:'HH:MM', bis:'HH:MM'|'', techniker }.
// So ändern zwei Geräte offline verschiedene Felder und beim Abgleich bleiben beide Einträge (je Feld).
// „jetzt“ hat das Format 'YYYY-MM-DDTHH:MM'. Techniker werden getrimmt, sonst genau (Groß-/Kleinschreibung zählt) verglichen.
const tn = s => String(s || '').trim();
const dat = jetzt => String(jetzt || '').slice(0, 10), zeit = jetzt => String(jetzt || '').slice(11, 16);
const minuten = hhmm => { const m = /^(\d\d):(\d\d)$/.exec(hhmm || ''); return m ? +m[1] * 60 + +m[2] : null; };
const rund = x => Math.round(x * 100) / 100;

/** Alle Einträge (Felder vo_*), sortiert nach Datum und Beginn */
export function eintraege(v) {
  const l = [];
  for (const [k, e] of Object.entries(v || {})) if (k.startsWith('vo_') && e && typeof e === 'object') l.push({ id: k.slice(3), datum: e.datum || '', von: e.von || '', bis: e.bis || '', techniker: tn(e.techniker) });
  return l.sort((a, b) => a.datum.localeCompare(b.datum) || a.von.localeCompare(b.von) || a.id.localeCompare(b.id));
}
const offenHeute = (v, datum, techniker) => eintraege(v).find(e => !e.bis && e.datum === datum && e.techniker === tn(techniker));

/** Beginn: neuer offener Eintrag, außer heute ist für diesen Techniker schon einer offen (dann nur „nicht pausiert“) */
export function starten(v, { jetzt, techniker, neueId }) {
  const datum = dat(jetzt);
  if (offenHeute(v, datum, techniker)) return { pausiert: false };
  return { ['vo_' + neueId]: { datum, von: zeit(jetzt), bis: '', techniker: tn(techniker) }, pausiert: false };
}
/** Pausieren: schließt nur den offenen Eintrag von heute dieses Technikers; Einträge früherer Tage und anderer Techniker bleiben */
export function pausieren(v, { jetzt, techniker }) {
  const e = offenHeute(v, dat(jetzt), techniker);
  if (!e) return { pausiert: true };
  return { ['vo_' + e.id]: { datum: e.datum, von: e.von, bis: zeit(jetzt), techniker: e.techniker }, pausiert: true };
}

const heuteVon = (buchungen, datum, techniker) => {
  const b = (buchungen || []).filter(x => x && x.typ === 'stunde' && x.datum === datum && tn(x.techniker) === tn(techniker));
  return b.length ? rund(b.reduce((s, x) => s + (+x.std || 0), 0)) : null;
};
/** Zeilen für die Anzeige. stunden = gebuchte Stunden desselben Tags und Technikers (null ohne Buchung);
 *  endeFehlt = offener Eintrag eines früheren Tages als „heute“ (vergessen zu pausieren).
 *  Dritter Parameter „heute“ ('YYYY-MM-DD') ist für Tests; ohne Angabe gilt das lokale Tagesdatum. */
export function zeilen(v, buchungen, heute) {
  const h = heute || (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  return eintraege(v).map(e => {
    const offen = !e.bis, a = minuten(e.von), b = minuten(e.bis);
    const dauerMin = !offen && a != null && b != null ? Math.max(0, b - a) : null;
    return { ...e, dauerMin, stunden: heuteVon(buchungen, e.datum, e.techniker), offen, endeFehlt: offen && e.datum < h };
  });
}
/** Summe der abgeschlossenen Einträge; offene (auch „Ende fehlt“) zählen nicht */
export function summe(z) {
  const m = (z || []).reduce((s, e) => s + (e.offen || e.dauerMin == null ? 0 : e.dauerMin), 0);
  return { minuten: m, stunden: rund(m / 60) };
}
/** Hinweis „Stunden fehlen“: für Datum und Techniker gibt es abgeschlossene Zeit, aber keine Stundenbuchung */
export function fehlenStunden(v, buchungen, techniker, datum) {
  const hat = eintraege(v).some(e => e.bis && e.datum === datum && e.techniker === tn(techniker));
  return hat && heuteVon(buchungen, datum, techniker) === null;
}
/** Vorschlag für die Stundenbuchung: auf 0,25 h gerundet, mindestens 0,25 */
export const vorschlagStunden = min => Math.max(0.25, Math.round((+min || 0) / 15) / 4);
