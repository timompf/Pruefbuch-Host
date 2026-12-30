// BMA Servicebuch – Zeiten vor Ort (Spec C). Rein, ohne Imports.
// Jeder Eintrag ist ein eigenes Feld „vo_<id>“ am Vorgang: { datum:'YYYY-MM-DD', von:'HH:MM', bis:'HH:MM'|'', techniker }.
// So ändern zwei Geräte offline verschiedene Felder und beim Abgleich bleiben beide Einträge (je Feld).
// „jetzt“ hat das Format 'YYYY-MM-DDTHH:MM'. Techniker vergleicht der optionale letzte Parameter „gleich(a, b)“; Standard: getrimmt, sonst genau.
const tn = s => String(s || '').trim();
const GLEICH = (a, b) => tn(a) === tn(b); // Standard; der Aufrufer kann über schluessel() aus personen.js vergleichen (Schreibweisen, Aliase)
const dat = jetzt => String(jetzt || '').slice(0, 10), zeit = jetzt => String(jetzt || '').slice(11, 16);
const minuten = hhmm => { const m = /^(\d\d):(\d\d)$/.exec(hhmm || ''); return m ? +m[1] * 60 + +m[2] : null; };
const rund = x => Math.round(x * 100) / 100;

/** Alle Einträge (Felder vo_*), sortiert nach Datum und Beginn */
export function eintraege(v) {
  const l = [];
  for (const [k, e] of Object.entries(v || {})) if (k.startsWith('vo_') && e && typeof e === 'object' && !e.weg) l.push({ id: k.slice(3), datum: e.datum || '', von: e.von || '', bis: e.bis || '', techniker: tn(e.techniker), ...(e.vorgang ? { vorgang: e.vorgang } : {}) });
  return l.sort((a, b) => a.datum.localeCompare(b.datum) || a.von.localeCompare(b.von) || a.id.localeCompare(b.id));
}
const offenHeute = (v, datum, techniker, gleich) => eintraege(v).find(e => !e.bis && e.datum === datum && gleich(e.techniker, techniker));

/** Beginn: neuer offener Eintrag, außer heute ist für diesen Techniker schon einer offen (dann nur „nicht pausiert“) */
export function starten(v, { jetzt, techniker, neueId, vorgang = '' }, gleich = GLEICH) {   // vorgang: Phase am Auftrag (Lastenheft 16.12., 1.0b)
  const datum = dat(jetzt);
  if (offenHeute(v, datum, techniker, gleich)) return { pausiert: false };
  return { ['vo_' + neueId]: { datum, von: zeit(jetzt), bis: '', techniker: tn(techniker), ...(vorgang ? { vorgang } : {}) }, pausiert: false };
}
/** Pausieren: schließt nur den offenen Eintrag von heute dieses Technikers; Einträge früherer Tage und anderer Techniker bleiben */
export function pausieren(v, { jetzt, techniker }, gleich = GLEICH) {
  const e = offenHeute(v, dat(jetzt), techniker, gleich);
  if (!e) return { pausiert: true };
  return { ['vo_' + e.id]: { datum: e.datum, von: e.von, bis: zeit(jetzt), techniker: e.techniker, ...(e.vorgang ? { vorgang: e.vorgang } : {}) }, pausiert: true };
}

/** Beenden (Abschluss, Abbruch, Auftrag fertig): wie Pausieren, aber der Vorgang gilt danach nicht als „pausiert“ (Fehler 21.12.2026) */
export const beenden = (v, opt, gleich = GLEICH) => ({ ...pausieren(v, opt, gleich), pausiert: false });
/** Schließt alle offenen Einträge (beliebiger Techniker) mit der Uhrzeit „bisZeit“ ('HH:MM') → Felder vo_<id> (nur die geänderten) */
export function offeneSchliessen(v, bisZeit) {
  const f = {};
  for (const e of eintraege(v)) if (!e.bis) f['vo_' + e.id] = { datum: e.datum, von: e.von, bis: bisZeit, techniker: e.techniker, ...(e.vorgang ? { vorgang: e.vorgang } : {}) };
  return f;
}
const heuteVon = (buchungen, datum, techniker, gleich) => {
  const b = (buchungen || []).filter(x => x && x.typ === 'stunde' && x.datum === datum && gleich(x.techniker, techniker));
  return b.length ? rund(b.reduce((s, x) => s + (+x.std || 0), 0)) : null;
};
/** Zeilen für die Anzeige. stunden = gebuchte Stunden desselben Tags und Technikers, nur in der ersten Zeile dieses Tags (null ohne Buchung; stundenSiehe = steht in einer früheren Zeile);
 *  endeFehlt = offener Eintrag eines früheren Tages als „heute“ (vergessen zu pausieren).
 *  Dritter Parameter „heute“ ('YYYY-MM-DD') ist für Tests; ohne Angabe gilt das lokale Tagesdatum. */
export function zeilen(v, buchungen, heute, gleich = GLEICH) {
  const h = heute || (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  const gesehen = []; // Tag und Techniker, deren gebuchte Stunden schon in einer Zeile stehen: jede Buchung zählt einmal
  return eintraege(v).map(e => {
    const offen = !e.bis, a = minuten(e.von), b = minuten(e.bis);
    const fehlerhaft = !offen && a != null && b != null && b < a; // Ende vor Beginn: keine Dauer, nicht in der Summe
    const dauerMin = !offen && a != null && b != null && !fehlerhaft ? b - a : null;
    const gebucht = heuteVon(buchungen, e.datum, e.techniker, gleich), schon = gesehen.some(g => g.datum === e.datum && gleich(g.techniker, e.techniker));
    if (!schon) gesehen.push({ datum: e.datum, techniker: e.techniker });
    return { ...e, dauerMin, stunden: schon ? null : gebucht, stundenSiehe: schon && gebucht !== null, offen, endeFehlt: offen && e.datum < h, fehlerhaft };
  });
}
/** Zeilen (aus zeilen()) je Tag und Techniker zusammengefasst (30.12.2026) → [{ datum, techniker, eintraege, minuten (null: noch keine abgeschlossene Zeit), stunden (gebucht, null ohne),
 *  offen (läuft heute), fehler (erster Eintrag mit fehlendem Ende oder Ende vor Beginn, sonst null), vorgaenge (Schritte ohne Dopplung) }] */
export function tage(z, gleich = GLEICH) {
  const L = [];
  for (const e of z || []) {
    let g = L.find(x => x.datum === e.datum && gleich(x.techniker, e.techniker));
    if (!g) L.push(g = { datum: e.datum, techniker: e.techniker, eintraege: [], minuten: null, stunden: null, offen: false, fehler: null, vorgaenge: [] });
    g.eintraege.push(e);
    if (e.dauerMin != null) g.minuten = (g.minuten || 0) + e.dauerMin;
    if (e.stunden != null) g.stunden = e.stunden;
    if (e.offen && !e.endeFehlt) g.offen = true;
    if (!g.fehler && (e.endeFehlt || e.fehlerhaft)) g.fehler = e;
    if (e.vorgang && !g.vorgaenge.includes(e.vorgang)) g.vorgaenge.push(e.vorgang);
  }
  return L;
}
/** Summe der abgeschlossenen Einträge; offene (auch „Ende fehlt“) zählen nicht */
export function summe(z) {
  const m = (z || []).reduce((s, e) => s + (e.offen || e.dauerMin == null ? 0 : e.dauerMin), 0);
  return { minuten: m, stunden: rund(m / 60) };
}
/** Hinweis „Stunden fehlen“: für Datum und Techniker gibt es abgeschlossene Zeit, aber keine Stundenbuchung */
export function fehlenStunden(v, buchungen, techniker, datum, gleich = GLEICH) {
  const hat = eintraege(v).some(e => e.bis && e.datum === datum && gleich(e.techniker, techniker));
  return hat && heuteVon(buchungen, datum, techniker, gleich) === null;
}
/** Vorschlag für die Stundenbuchung: auf halbe Stunden gerundet, mindestens 0,5 (Vorgabe 19.12.2026) */
export const vorschlagStunden = min => Math.max(0.5, Math.round((+min || 0) / 30) / 2);
/** Aus Zeiten vor Ort Stunden erstellen (Teil F, 19.12.2026): je Tag und Techniker mit abgeschlossener Zeit, für die noch keine Stundenbuchung steht,
 *  eine Zeile → [{ datum, techniker, minuten, std, vorgang }]; std = Vorschlag (halbe Stunden), vorgang = Phase mit der meisten Zeit des Tages ('' ohne Phase) */
export function stundenVorschlaege(v, buchungen, gleich = GLEICH) {
  const L = [];
  for (const e of zeilen(v, [], '9999-12-31', gleich)) {
    if (e.offen || e.dauerMin == null) continue;
    let z = L.find(x => x.datum === e.datum && gleich(x.techniker, e.techniker));
    if (!z) L.push(z = { datum: e.datum, techniker: e.techniker, minuten: 0, je: {} });
    z.minuten += e.dauerMin; z.je[e.vorgang || ''] = (z.je[e.vorgang || ''] || 0) + e.dauerMin;
  }
  return L.filter(z => heuteVon(buchungen, z.datum, z.techniker, gleich) === null)
    .map(z => ({ datum: z.datum, techniker: z.techniker, minuten: z.minuten, std: vorschlagStunden(z.minuten), vorgang: Object.entries(z.je).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0] }));
}
/** Ziel des Vorgangs für Starten/Pausieren: Prüfung oder Einsatz mit Auftrag → der Auftrag, sonst der Vorgang selbst.
 *  v = Datensatz mit „quelle“ ('pruefung' | 'einsatz' | 'auftrag', wie in den Phasen) → { art, id } bzw. null */
export function vorgangZiel(v) {
  if (!v || !v.quelle || !v.id) return null;
  if (v.quelle !== 'auftrag' && v.auftrag) return { art: 'auftrag', id: v.auftrag };
  return { art: v.quelle, id: v.id };
}
/** Läuft der Vorgang für diesen Techniker? = er hat heute („datum“) einen offenen Eintrag. Das gemeinsame Feld „pausiert“ zählt hier nicht. */
export const laeuftFuer = (v, techniker, datum, gleich = GLEICH) => !!offenHeute(v, datum, techniker, gleich);
/** Gehört der Vorgang mir? techniker = Name oder Liste (Prüfung); istMein(name) → bool liefert der Aufrufer (personen.js) */
export const istMeinVorgang = (v, istMein) => !!v && (Array.isArray(v.techniker) ? v.techniker : [v.techniker]).some(n => typeof n === 'string' && !!n.trim() && istMein(n));
/** Starten am Auftrag: heute in „tage“ meiner laufenden Prüfungsphasen dieses Auftrags (wie „＋ Tag“) → [{ id, tage }] (nur geänderte) */
export function tageNachtragen(pruefungen, auftragId, heute, istMein) {
  if (!auftragId) return [];
  return (pruefungen || []).filter(p => p && p.auftrag === auftragId && p.status === 'laufend' && istMeinVorgang(p, istMein) && !(p.tage || []).includes(heute))
    .map(p => ({ id: p.id, tage: [...(p.tage || []), heute].sort() }));
}
