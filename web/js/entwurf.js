// BMA Servicebuch – Entwurf der Inbetriebnahme (seit 1.7.0, Spec 1.3–1.5). Rein, ohne Imports (node testet direkt).
// Alles, was in einer IBN angelegt wird, liegt als Entwurf in der Prüfung (je Meldegruppe ein Feld eg_<mg>, damit zwei Geräte an
// verschiedenen Gruppen ohne Konflikt arbeiten) und geht erst beim Abschluss in die Anlage über. Der Entwurf beginnt mit dem Bestand.
// Ein Melder wird über Meldegruppe + Meldernummer erkannt.

export const STATUS = ['bestand', 'neu', 'umbau', 'getauscht', 'entfaellt'];
export const STATUS_TEXT = { bestand: 'Bestand', neu: 'neu', umbau: 'in Umbau', getauscht: 'getauscht', entfaellt: 'entfällt' };
export const schluessel = (mg, nr) => `${+mg}/${+nr}`;
const kopie = x => JSON.parse(JSON.stringify(x));
const sortKey = (a, b) => { const [x1, y1] = a.split('/').map(Number), [x2, y2] = b.split('/').map(Number); return x1 - x2 || y1 - y2; };

function eGruppe(g) {
  const melder = {};
  for (const m of g.melder || []) melder[String(m.nr)] = { ...kopie(m), status: 'bestand' };
  return { mg: +g.mg, art: g.art || '', typ: g.typ || 'auto', text: g.text || '', ring: g.ring || '', ...(g.alter ? { alter: g.alter } : {}), bestand: true, melder };
}
/** Entwurf aus den Meldegruppen der Anlage: alle Melder „Bestand“ */
export function entwurfAusAnlage(gruppen = []) {
  const out = { gruppen: {} };
  for (const g of gruppen || []) out.gruppen[String(+g.mg)] = eGruppe(g);
  return out;
}
/** Entwurf aus den Feldern eg_<mg> einer Prüfung */
export function entwurfAusPruefung(p = {}) {
  const out = { gruppen: {} };
  for (const [k, v] of Object.entries(p || {})) if (k.startsWith('eg_') && v && typeof v === 'object') out.gruppen[k.slice(3)] = v;
  return out;
}
/** Entwurf einer Prüfung über dem aktuellen Bestand: Gruppen ohne eigenes Feld kommen aus dem Bestand */
export function entwurfMitBestand(p, gruppen) {
  const w = entwurfAusPruefung(p), b = entwurfAusAnlage(gruppen || []);
  for (const [mg, g] of Object.entries(b.gruppen)) if (!w.gruppen[mg]) w.gruppen[mg] = g;
  return w;
}
/** Felder der Gruppen, die sich gegenüber dem vorherigen Entwurf geändert haben */
export function geaenderteFelder(vorher, nachher) {
  const o = {};
  for (const [mg, g] of Object.entries(nachher.gruppen)) if (JSON.stringify(g) !== JSON.stringify(vorher.gruppen[mg])) o['eg_' + mg] = g;
  return o;
}
/** Feld einer Gruppe zum Speichern: { eg_<mg>: EGruppe } */
export const gruppenFeld = (entwurf, mg) => ({ ['eg_' + (+mg)]: entwurf.gruppen[String(+mg)] });

/** Melderliste in den Entwurf abgleichen. Zeilen im Bestand bleiben unverändert, fehlende Bestandsmelder werden „entfällt“,
 *  Melder im Import, die im Entwurf noch nicht sind, „neu“ (schon = früher im Entwurf neu angelegt). o.neuHier (30.12.2026): Schlüssel vorhandener Melder, an deren
 *  Stelle ein neuer sitzt – Status o.als („neu“, im Meldertausch „getauscht“), auch in der Rückgabe ersetzt; o.einz: je Zeile ein Melder, sein Alter kommt aus der Datei. Leere Texte und Ringe werden gefüllt, abweichende nur bei Gruppen in o.ersetzen. Wiederholter Import derselben Datei ändert nichts. */
export function importAbgleichen(entwurf, zeilen, o = {}) {
  const aus = new Set((o.ausgenommen || []).map(Number));   // im Import abgewählte Gruppen: übersprungen, nicht „entfällt“
  const w = kopie(entwurf), bestand = [], neu = [], entfaellt = [], schon = [], ersetzt = [], gesehen = new Set();
  for (const z of zeilen || []) {
    const mg = +z.mg, nr = +z.nr; if (!(mg >= 1) || !(nr >= 1) || aus.has(mg)) continue;
    const k = schluessel(mg, nr); if (gesehen.has(k)) continue; gesehen.add(k);
    let g = w.gruppen[String(mg)];
    if (!g) g = w.gruppen[String(mg)] = { mg, art: z.art || '', typ: z.art === 'DKM' || z.art === 'FSE' ? 'hand' : z.art === 'TM' ? 'tech' : 'auto', text: z.text || '', ring: z.ring || '', melder: {} };
    for (const f of ['text', 'ring']) if (z[f] && String(z[f]) !== String(g[f] || '') && (!g[f] || o.ersetzen?.has(mg))) {
      if (g[f] && g.bestand) g.ausDatei = [...new Set([...(g.ausDatei || []), f])];   // Auswahl „aus der Datei“: gilt beim Abschluss auch gegen den Bestand
      g[f] = String(z[f]); }
    const m = g.melder[String(nr)];
    if (!m) { g.melder[String(nr)] = { nr, ...(z.art ? { art: z.art } : {}), ...(z.ort ? { ort: z.ort } : {}), ...(o.einz && z.alter ? { alter: z.alter } : {}), status: 'neu' }; neu.push(k); continue; }
    if (m.status === 'entfaellt') m.status = 'bestand';
    if (m.status === 'bestand' && o.neuHier?.has(k)) { einsetzen(m, z, g, o); neu.push(k); ersetzt.push(k); }
    else if (m.status === 'bestand') bestand.push(k);
    else if (m.status === 'getauscht') { if (o.einz && z.alter && o.neuHier?.has(k) && !m.alterDatei) m.alterDatei = z.alter; }
    else if (m.status === 'neu') { schon.push(k); if (z.art && !m.art && z.art !== g.art) m.art = z.art; if (z.ort && !m.ort) m.ort = z.ort; if (o.einz && z.alter && !m.alter) m.alter = z.alter; }
  }
  for (const g of Object.values(w.gruppen)) for (const m of Object.values(g.melder)) {
    if (aus.has(+g.mg)) continue;
    const k = schluessel(g.mg, m.nr);
    if (!gesehen.has(k) && m.status === 'bestand') { m.status = 'entfaellt'; entfaellt.push(k); }
  }
  return { entwurf: w, bestand: bestand.sort(sortKey), neu: neu.sort(sortKey), entfaellt: entfaellt.sort(sortKey), schon: schon.sort(sortKey), ersetzt: ersetzt.sort(sortKey) };
}
/** Neuer Melder an bekannter Stelle: Ort und Lage bleiben, Typ und Alter kommen aus der Datei; ersetzt = Angaben des alten Melders zum Zurücksetzen */
function einsetzen(m, z, g, o) {
  const alter = o.einz && z.alter || '';
  const tauschTs = m.tauschTs; m.tauschTs = o.ts; delete m.nichtNeu;
  if (o.als === 'getauscht') { m.status = 'getauscht'; m.ausImport = true; if (alter) m.alterDatei = alter; return; }
  m.ersetzt = { ...(m.alter ? { alter: m.alter } : {}), ...(m.art ? { art: m.art } : {}), ...(tauschTs ? { tauschTs } : {}) };
  m.status = 'neu'; if (alter) m.alter = alter; else delete m.alter;
  if (z.art && z.art !== (m.art || g.art)) m.art = z.art;
}
function setze(entwurf, keys, f) {
  const w = kopie(entwurf);
  for (const k of keys || []) { const [mg, nr] = String(k).split('/'); const m = w.gruppen[String(+mg)]?.melder[String(+nr)]; if (m) f(m); }
  return w;
}
/** Bestandsmelder in die IBN holen (Umbau, Versetzen): bearbeitbar, im Prüfumfang, Kommentar „in Umbau“ */
export const holeInUmbau = (entwurf, keys) => setze(entwurf, keys, m => { if (m.status === 'bestand' || m.status === 'entfaellt') m.status = 'umbau'; });
/** Melder als getauscht kennzeichnen (gilt danach als ungeprüft, Melderalter beginnt neu) */
export const markiereGetauscht = (entwurf, keys, ts) => setze(entwurf, keys, m => { if (m.status !== 'neu') { m.status = 'getauscht'; m.tauschTs = ts; } });
/** Ganze Gruppe getauscht? Alle Melder außer neuen sind „getauscht“ (mindestens einer) – Schalter „alle“ je Gruppe im Meldertausch (20.12.2026) */
export const gruppeGetauscht = (entwurf, mg) => { const L = Object.values(entwurf?.gruppen?.[String(+mg)]?.melder || {}).filter(m => m.status !== 'neu'); return L.length > 0 && L.every(m => m.status === 'getauscht'); };
/** Rücknahme: Melder zurück in den Bestand (umbau, getauscht und neue an bekannter Stelle). nichtNeu: der nächste Import holt ihn nicht wieder */
export const zurueckInBestand = (entwurf, keys) => setze(entwurf, keys, m => {
  if (m.status !== 'umbau' && m.status !== 'getauscht' && !m.ersetzt) return;
  if (m.ersetzt) { for (const f of ['alter', 'art', 'tauschTs']) if (m.ersetzt[f]) m[f] = m.ersetzt[f]; else delete m[f]; } else delete m.tauschTs;
  if (m.ersetzt || m.ausImport) m.nichtNeu = true;
  delete m.ersetzt; delete m.alterDatei; delete m.ausImport; m.status = 'bestand';
});

/** Prüfumfang: Melder mit Status neu, umbau, getauscht – sortiert nach MG, Nummer */
export function pruefumfang(entwurf) {
  const out = [];
  for (const g of Object.values(entwurf?.gruppen || {})) for (const m of Object.values(g.melder || {})) if (m.status === 'neu' || m.status === 'umbau' || m.status === 'getauscht') out.push(schluessel(g.mg, m.nr));
  return out.sort(sortKey);
}
/** Melder des Entwurfs mit Status (für Anzeige/Matrix) */
export function melderDesEntwurfs(entwurf) {
  const out = [];
  for (const g of Object.values(entwurf?.gruppen || {}).sort((a, b) => a.mg - b.mg)) for (const m of Object.values(g.melder || {}).sort((a, b) => a.nr - b.nr)) out.push({ key: schluessel(g.mg, m.nr), mg: +g.mg, nr: +m.nr, art: m.art || g.art || '', ort: m.ort || '', status: m.status, ...(m.ersetzt ? { ersetzt: true } : {}), g });
  return out;
}
const NUR_ENTWURF = ['status', 'ersetzt', 'nichtNeu', 'alterDatei', 'ausImport'];   // Vermerke des Entwurfs, gehören nicht in die Anlage
const alterAus = ts => { const m = String(ts || '').match(/^(\d{4})-(\d\d)/); return m ? `${m[2]}.${m[1].slice(2)}` : ''; };

/** Entwurf in die Anlage übernehmen (auf den AKTUELLEN Gruppenstand): neu → angelegt; umbau → Daten ersetzt; getauscht → tauschTs, Alter neu;
 *  entfällt → nur entfernt, wenn in o.entfernen. Bestand bleibt unberührt (Änderungen anderer IBN bleiben erhalten). */
export function uebernehmen(gruppen, entwurf, o = {}) {
  const G = new Map((gruppen || []).map(g => [+g.mg, kopie(g)])), weg = new Set(o.entfernen || []);
  for (const eg of Object.values(entwurf?.gruppen || {})) {
    const mg = +eg.mg, aend = Object.values(eg.melder || {}).filter(m => m.status !== 'bestand');
    let g = G.get(mg);
    if (g && eg.bestand) for (const f of ['text', 'ring']) if (eg[f] && (!g[f] || eg.ausDatei?.includes(f))) g[f] = eg[f];   // 30.12.2026: Ring und Text aus dem Import auch an vorhandenen Gruppen
    if (!aend.length && g) continue;
    if (!g) { g = { id: 'g' + mg, mg, typ: eg.typ || 'auto', art: eg.art || '', text: eg.text || '', ring: eg.ring || '', melder: [] }; G.set(mg, g); }
    else if (!eg.bestand) { for (const k of ['art', 'typ', 'text', 'ring']) if (eg[k] && !g[k]) g[k] = eg[k]; }
    g.melder = [...(g.melder || [])];
    for (const m of aend) {
      const k = schluessel(mg, m.nr), i = g.melder.findIndex(x => +x.nr === +m.nr);
      const daten = {}; for (const [f, v] of Object.entries(m)) if (!NUR_ENTWURF.includes(f)) daten[f] = v;
      if (m.status === 'entfaellt') { if (weg.has(k) && i >= 0) g.melder.splice(i, 1); continue; }
      if (m.status === 'getauscht') { daten.tauschTs = m.tauschTs || o.ts; daten.alter = m.alterDatei || alterAus(daten.tauschTs || o.ts); }
      if (m.status === 'neu' && !daten.alter && o.ts) daten.alter = alterAus(o.ts);
      if (i >= 0) g.melder[i] = m.status === 'getauscht' || m.ersetzt ? { ...g.melder[i], ...daten } : { ...daten };
      else g.melder.push({ ...daten });
    }
    g.melder.sort((x, y) => x.nr - y.nr);
  }
  return [...G.values()].sort((x, y) => x.mg - y.mg);
}

/** Geprüfte Melder (Ergebnis „ok“) je Meldertyp; nur = Liste der Schlüssel, auf die gezählt wird (z. B. Prüfumfang) */
export function typZaehlung(entwurf, ergebnisse = {}, nur = null) {
  const set = nur ? new Set(nur) : null, nachTyp = {}; let geprueft = 0;
  for (const m of melderDesEntwurfs(entwurf)) {
    if (set && !set.has(m.key)) continue;
    if (ergebnisse[m.key]?.e !== 'ok') continue;
    geprueft++; const t = m.art || '–'; nachTyp[t] = (nachTyp[t] || 0) + 1;
  }
  return { geprueft, nachTyp };
}
/** Anzahl der Melder im Prüfumfang je Typ (für „davon n in Betrieb genommen“) */
export function umfangNachTyp(entwurf) {
  const o = {}; for (const m of melderDesEntwurfs(entwurf)) if (m.status !== 'bestand' && m.status !== 'entfaellt') o[m.art || '–'] = (o[m.art || '–'] || 0) + 1;
  return o;
}
/** Melder, die nach dem Reihenfolge-Abgleich erneut geprüft werden müssen (Felder u_<mg> = { nr: true }) */
export function unsichere(p) {
  const out = [];
  for (const [k, v] of Object.entries(p || {})) if (k.startsWith('u_') && v && typeof v === 'object') for (const [nr, x] of Object.entries(v)) if (x) out.push(`${k.slice(2)}/${nr}`);
  return out;
}
/** Offene Melder beim Abschluss: neue und getauschte Melder ohne Ergebnis „ok“ plus alle unsicheren (Reihenfolge-Abgleich).
 *  Versetzte Melder (in Umbau) behalten ihren Prüfstand; für sie wird die Neuprüfung nur empfohlen (neupruefungEmpfohlen). */
export function offeneMelder(entwurf, ergebnisse = {}, unsicher = []) {
  const o = new Set(unsicher || []);
  for (const m of melderDesEntwurfs(entwurf)) if ((m.status === 'neu' || m.status === 'getauscht') && ergebnisse[m.key]?.e !== 'ok') o.add(m.key);
  return [...o].sort(sortKey);
}
export const neupruefungEmpfohlen = (entwurf, ergebnisse = {}) => melderDesEntwurfs(entwurf).filter(m => m.status === 'umbau' && ergebnisse[m.key]?.e !== 'ok').map(m => m.key);
/** entfallende Melder (Status entfällt) */
export const entfallende = entwurf => melderDesEntwurfs(entwurf).filter(m => m.status === 'entfaellt').map(m => m.key);
/** Übernahme beim Abschluss; in einer Revision (Protokoll wird überarbeitet) keine erneute Übernahme in die Anlage → null */
export function abschlussUebernahme(p, gruppen, entwurf, o = {}) {
  if (p?.rev && !p.rev.verwerfen && !p.rev.fertig) return null;
  return uebernehmen(gruppen, entwurf, o);
}
