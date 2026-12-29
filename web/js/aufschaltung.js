// BMA Servicebuch – Vorgang „Aufschaltung“ (29.12.2026): zur Feuerwehr (über Konzessionär) oder zu einer NSL. Rein, ohne Imports; tests/aufschaltung_test.mjs.
// Felder am Einsatz: asZiel = 'feuerwehr' | 'nsl' ('' = noch nicht gewählt) · Feuerwehr: asKonz, asLeitstelle · NSL: asNsl, asNummer · asDatum, asZeit, asPerson.
export const ZIELE = { feuerwehr: 'Feuerwehr (über Konzessionär)', nsl: 'Notruf- und Serviceleitstelle (NSL)' };
export const ZIEL_KURZ = { feuerwehr: 'Feuerwehr', nsl: 'NSL' };
/** Angaben je Ziel, wie felder() sie erwartet */
export const FELDER = {
  feuerwehr: [['asKonz', 'Konzessionär', 'text', { max: 120 }], ['asLeitstelle', 'Feuerwehr / Leitstelle', 'text', { max: 120 }]],
  nsl: [['asNsl', 'Notruf- und Serviceleitstelle', 'text', { max: 120 }], ['asNummer', 'Teilnehmernummer', 'text', { max: 60 }]],
};
export const FELDER_TERMIN = [['asDatum', 'Aufgeschaltet am', 'datum'], ['asZeit', 'Uhrzeit', 'zeit'], ['asPerson', 'Empfang bestätigt durch', 'text', { max: 120 }]];
/** Übertragende Stelle: Konzessionär bzw. NSL */
export const stelle = e => String((e?.asZiel === 'nsl' ? e?.asNsl : e?.asKonz) || '').trim();
/** Name mit Ziel: „Aufschaltung Feuerwehr“ */
export const name = e => ['Aufschaltung', ZIEL_KURZ[e?.asZiel]].filter(Boolean).join(' ');
const neueste = L => [...L].sort((a, b) => String(b.asDatum || b.datum || '').localeCompare(String(a.asDatum || a.datum || '')))[0];
/** Vorbelegung eines neuen Vorgangs: Ziel und Stellen der letzten Aufschaltungen dieser Anlage; Einbruchmeldeanlagen ohne Vorbild zur NSL; sonst bleibt das Ziel offen */
export function vorgabe(einsaetze, anlage) {
  const L = (einsaetze || []).filter(e => e && e.art === 'aufschaltung' && e.anlage === anlage?.id && e.asZiel in ZIELE && !e.geloescht), out = {};
  const ziel = neueste(L)?.asZiel || (anlage?.typ === 'EMA' ? 'nsl' : ''); if (ziel) out.asZiel = ziel;
  for (const z of Object.keys(ZIELE)) { const v = neueste(L.filter(e => e.asZiel === z)); if (v) for (const [k] of FELDER[z]) if (v[k]) out[k] = v[k]; }
  return out;
}
/** Bearbeitete Punkte einer Checkliste (ck_*)? */
export const hatHaken = v => Object.entries(v || {}).some(([k, w]) => k.startsWith('ck_') && w);
/** Haken, Werte, eigene Punkte und gewählte TAB der Inbetriebnahme für die Checkliste der Aufschaltung – ohne festgeschriebene Texte */
export function hakenAus(ibn) {
  const f = {};
  for (const [k, w] of Object.entries(ibn || {})) {
    if (!k.startsWith('ck_') || !w || !(w.an || w.wert || w.frei)) continue;
    f[k] = { an: !!w.an, ...(w.wert ? { wert: w.wert } : {}), ...(w.frei ? { frei: true, text: w.text, gruppe: w.gruppe || '' } : {}) };
  }
  if (ibn?.tab) f.tab = ibn.tab;
  return f;
}
/** Was vor dem Abschließen fehlt */
export function fehlt(e, heute) {
  const L = [];
  if (!(e?.asZiel in ZIELE)) return ['Ziel der Aufschaltung: Feuerwehr oder NSL'];
  if (!stelle(e)) L.push(e.asZiel === 'nsl' ? 'Name der NSL' : 'Konzessionär');
  if (!e.asDatum) L.push('Datum der Aufschaltung'); else if (e.asDatum > heute) L.push('Datum der Aufschaltung: liegt in der Zukunft');
  return L;
}
/** Hinweis auf offene Punkte in der Rückfrage zum Abschluss (gesperrt wird nicht); stand = checklisteStand() */
export function offenText(stand) {
  const P = (stand || []).flatMap(g => g.punkte), O = P.filter(p => !p.an), pf = O.filter(p => p.kat !== 'E').length;
  return O.length ? `Checkliste: ${O.length} von ${P.length} Punkten offen${pf ? `, davon ${pf} Pflicht nach Norm oder TAB` : ''}. ` : '';
}
/** Letzte abgeschlossene Aufschaltung einer Anlage oder null */
export const letzte = (einsaetze, anlageId) => neueste((einsaetze || []).filter(e => e && e.art === 'aufschaltung' && e.anlage === anlageId && e.status === 'abgeschlossen' && !e.geloescht)) || null;
