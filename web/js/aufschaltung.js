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
/** Letzte Aufschaltung dieser Anlage zur NSL oder null (Vorbild für die übertragenen Meldungen) */
export const letzteNsl = (einsaetze, anlageId, ausser = '') => neueste((einsaetze || []).filter(e => e && e.art === 'aufschaltung' && e.anlage === anlageId && e.asZiel === 'nsl' && e.id !== ausser && !e.geloescht)) || null;
/** Bearbeitete Punkte einer Checkliste (ck_*)? Vorbelegte Meldungen (vor, weg; 31.12.2026) zählen erst mit Haken */
export const hatHaken = v => Object.entries(v || {}).some(([k, w]) => k.startsWith('ck_') && w && (w.an || !(w.vor || w.weg)));
/** Haken, Werte, eigene Punkte und gewählte TAB der Inbetriebnahme für die Checkliste der Aufschaltung – ohne festgeschriebene Texte */
export function hakenAus(ibn) {
  const f = {};
  for (const [k, w] of Object.entries(ibn || {})) {
    if (!k.startsWith('ck_') || !w || !(w.an || w.wert || w.frei)) continue;
    f[k] = { an: !!w.an, ...(w.wert ? { wert: w.wert } : {}), ...(w.frei ? { frei: true, text: w.text, gruppe: w.gruppe || '' } : {}) };
  }
  for (const [s, x] of IBN_PUNKTE) if (ibn?.['i_' + s]?.[x]?.e === 'OK' && !f['ck_' + x]) f['ck_' + x] = { an: true };   // in der Inbetriebnahme schon mit „OK“ geprüft
  if (ibn?.tab) f.tab = ibn.tab;
  return f;
}
/** Hat der Katalog dieser Anlagenart Punkte zur Aufschaltung an die Feuerwehr (BMA)? Dann liegen seine Abschnitte mit Merkmal checkliste im Vorgang „Aufschaltung“, sonst sind es Prüfpunkte der Inbetriebnahme. */
export const mitAufschaltung = katalog => (katalog?.abschnitte || []).some(s => s.id === 'aufschaltung' && s.checkliste);
/** Punkte der Checkliste, die auch Prüfpunkte der BMA-Inbetriebnahme sind (Vorgabe 29.12.2026): Ohne Aufschaltung zur Feuerwehr stünden sie sonst nirgends. [Abschnitt, Punkt] */
export const IBN_PUNKTE = [['unterlagen', 'u02'], ['unterlagen', 'u04'], ['uebergabe', 'g08']];
const beantwortet = w => !!(w && (w.e || w.wert || w.bem));
/** Abschnitte des Katalogs für eine Inbetriebnahme: mit ckab stehen die Abschnitte mit Merkmal checkliste im Vorgang „Aufschaltung“, bis auf IBN_PUNKTE.
 *  Eine Inbetriebnahme, die vorher abgeschlossen wurde (Punkte nie beantwortet), bleibt ohne sie. */
export function ibnAbschnitte(p, abschnitte) {
  if (!p?.ckab) return abschnitte || [];
  const da = p.status === 'laufend' || IBN_PUNKTE.some(([s, x]) => beantwortet(p['i_' + s]?.[x]));
  return (abschnitte || []).map(s => !s.checkliste ? s : { ...s, p: da ? (s.p || []).filter(x => IBN_PUNKTE.some(([a, b]) => a === s.id && b === x[0])) : [] }).filter(s => !s.checkliste || s.p.length);
}
/** Laufende Inbetriebnahme mit früherer Checkliste an einer Anlage ohne Aufschaltungspunkte (29.12.2026): erledigte Punkte → Prüfpunkte i_<abschnitt>, Punkte ohne Prüfpunkt → Bemerkung.
 *  Vorhandene Ergebnisse bleiben. ckab: false = die Punkte stehen in den Prüfpunkten. */
export function inPruefpunkte(p, abschnitte, stand) {
  const f = { ckab: false }, da = new Set();
  for (const s of (abschnitte || []).filter(x => x.checkliste)) {
    const W = { ...(p['i_' + s.id] || {}) }; let neu = false;
    for (const [id, , typ] of s.p || []) {
      da.add(id); const c = p['ck_' + id]; if (!c || !(c.an || c.wert) || W[id]?.e || W[id]?.wert) continue;
      W[id] = { ...(W[id] || {}), ...(typ === 'p' ? { e: 'OK' } : c.wert ? { wert: c.wert } : { bem: 'erledigt' }) }; neu = true;
    }
    if (neu) f['i_' + s.id] = W;
  }
  const rest = (stand || []).flatMap(g => g.punkte).filter(x => x.an && !da.has(x.id)).map(x => x.text + (x.wert ? `: ${x.wert}` : ''));
  if (rest.length) f.bem = [p.bem, `Aus der bisherigen Checkliste erledigt: ${rest.join('; ')}`].filter(Boolean).join('\n');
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
