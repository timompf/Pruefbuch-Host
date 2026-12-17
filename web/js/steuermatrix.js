// BMA Servicebuch – Steuermatrix aus Zuordnungen (Lastenheft 16.12.2026, 3.3 B3). Rein, ohne Imports.
// Je Zuordnung ein Feld sm_<id> an der Anlage bzw. el_sm_<id> im Entwurf eines Vorgangs (Abgleich je Feld, zwei Geräte legen unabhängig an):
// { steuer: [steuerIds], art, mg: [n], bereiche: [{ von, bis }], refs: [ids], frei: [{ nr, text }], bedingung: 'jeder'|'2m'|'2g', verz?, bem? }
// Mehrere Zuordnungen für dieselben Steuerungen = ODER.

export const AUSLOESER = { mg: 'Meldegruppe', bereich: 'Bereich', alarmbereich: 'Alarmierungsbereich', eingang: 'Eingang', extern: 'Extern',
  stoerung: 'Störung', ue: 'ÜE ausgelöst', taste: 'Bedienfeld/Taste', tagnacht: 'Tag/Nacht', verzoegerung: 'Verzögerungsebene' };
export const BEDINGUNGEN = { jeder: 'jeder Melder', '2m': '2-Melder-Abhängigkeit', '2g': '2-Gruppen-Abhängigkeit' };
const ZELLE = { jeder: '●', '2m': '2M', '2g': '2G' };
const MAX_BEREICH = 2000;
const zahl = v => { const n = parseInt(String(v ?? '').trim(), 10); return Number.isFinite(n) && n >= 0 ? n : null; };

/** Zuordnungen aus den Feldern <prefix><id> eines Datensatzes (gelöschte = null/weg fehlen); Id = Rest des Feldnamens */
export const zuordnungenAus = (obj, prefix = 'sm_') => Object.entries(obj || {})
  .filter(([k, v]) => k.startsWith(prefix) && v && typeof v === 'object' && !v.weg)
  .map(([k, v]) => ({ ...v, id: k.slice(prefix.length) }));

/** alle Meldegruppen einer Zuordnung (einzeln + Bereiche), sortiert, ohne Doppel; Bereiche begrenzt */
export function mgAusdehnen(z) {
  const S = new Set();
  for (const m of z?.mg || []) { const n = zahl(m); if (n !== null) S.add(n); }
  for (const b of z?.bereiche || []) {
    let v = zahl(b?.von), w = zahl(b?.bis); if (v === null) v = w; if (w === null) w = v; if (v === null) continue;
    if (v > w) [v, w] = [w, v];
    for (let i = v; i <= w && S.size < MAX_BEREICH; i++) S.add(i);
  }
  return [...S].sort((x, y) => x - y);
}

/** Nummern kurz: [4,5,6,7,12] → „4–7, 12“ (Läufe ab drei mit Strich) */
export function spaltenText(nums) {
  const L = [...new Set((nums || []).map(Number).filter(Number.isFinite))].sort((x, y) => x - y), out = [];
  for (let i = 0; i < L.length;) {
    let j = i; while (j + 1 < L.length && L[j + 1] === L[j] + 1) j++;
    if (j - i >= 2) out.push(`${L[i]}–${L[j]}`); else for (let k = i; k <= j; k++) out.push(String(L[k]));
    i = j + 1;
  }
  return out.join(', ');
}

/** Spalte eines anderen Auslösers: Art + Nummer. Frei eingetragen {nr} und importiert aus_<art>_<nr> ergeben dieselbe Spalte. */
/** 16.12.2026 (4.5): importierte Auslöser [{ art, nr, text }] (DataCenter) → Felder { [prefix + art + '_' + nr]: { nr, text } };
 *  nur Arten der Steuermatrix, Nummer im Schlüssel ohne Sonderzeichen. prefix 'aus_' (Anlage) oder 'el_aus_' (Entwurf eines Vorgangs). */
export function ausloeserFelder(liste, prefix = 'aus_') {
  const out = {};
  for (const x of Array.isArray(liste) ? liste : []) {
    if (!x || typeof x !== 'object' || !AUSLOESER[x.art] || x.art === 'mg' || x.art === 'bereich') continue;
    const nr = String(x.nr ?? '').trim(); if (!nr) continue;
    out[`${prefix}${x.art}_${nr.replace(/[^\w.-]+/g, '-')}`] = { nr, text: String(x.text ?? '').trim() };
  }
  return out;
}
const refNr = (art, ref) => { const m = String(ref || '').match(new RegExp(`^aus_${art}_(.+)$`)); return m ? m[1] : String(ref || ''); };
function auslSpalten(z) {
  if (!z || z.art === 'mg') return [];
  const nrs = [...(z.refs || []).map(r => ({ nr: refNr(z.art, r), text: '' })), ...(z.frei || []).map(f => ({ nr: String(f?.nr ?? '').trim(), text: String(f?.text ?? '').trim() }))];
  if (!nrs.length) return [{ key: z.art, art: z.art, titel: AUSLOESER[z.art] || z.art }];
  return nrs.map(x => ({ key: `${z.art}:${x.nr}`, art: z.art, titel: [AUSLOESER[z.art] || z.art, x.nr, x.text].filter(Boolean).join(' ') }));
}

/** Kurzfassung „ausgelöst durch …“ einer Steuergruppe, z. B. „MG 4–9, 12 (2M) · ÜE ausgelöst“ */
export function kurzfassung(steuerId, zuordnungen) {
  const T = [];
  for (const z of zuordnungen || []) {
    if (!(z.steuer || []).includes(steuerId)) continue;
    const b = z.bedingung === '2m' ? ' (2M)' : z.bedingung === '2g' ? ' (2G)' : '';
    if (z.art === 'mg') { const m = mgAusdehnen(z); if (m.length) T.push(`MG ${spaltenText(m)}${b}`); }
    else T.push(auslSpalten(z).map(s => s.titel).join(', ') + b);
  }
  return [...new Set(T)].join(' · ');
}

/** Matrix: Zeilen = Steuergruppen, Spalten = Meldegruppen einzeln (Anlage + aus Zuordnungen), andere Auslöser rechts;
 *  Zellen „●“, „2M“, „2G“ (● vor 2M vor 2G); zellZuordnung: Ids der Zuordnungen je Zelle */
export function matrix(steuer, zuordnungen, mgListe = []) {
  const zeilen = (steuer || []).map(s => s.id), zellen = {}, zellZuordnung = {}, rang = { '●': 3, '2M': 2, '2G': 1 };
  for (const id of zeilen) { zellen[id] = {}; zellZuordnung[id] = {}; }
  const MG = new Set((mgListe || []).map(Number).filter(Number.isFinite)), andere = new Map();
  const setze = (sid, key, wert, zid) => {
    if (!zellen[sid]) return;
    if (!zellen[sid][key] || rang[wert] > rang[zellen[sid][key]]) zellen[sid][key] = wert;
    (zellZuordnung[sid][key] ||= []).push(zid);
  };
  for (const z of zuordnungen || []) {
    const w = ZELLE[z.bedingung] || '●';
    if (z.art === 'mg') { for (const m of mgAusdehnen(z)) { MG.add(m); for (const sid of z.steuer || []) setze(sid, 'mg:' + m, w, z.id); } }
    else for (const s of auslSpalten(z)) {
      if (!andere.has(s.key) || s.titel.length > andere.get(s.key).titel.length) andere.set(s.key, s);   // ausführlichster Titel (mit Text) gewinnt
      for (const sid of z.steuer || []) setze(sid, s.key, '●', z.id);
    }
  }
  const spalten = [...[...MG].sort((x, y) => x - y).map(m => ({ key: 'mg:' + m, art: 'mg', mg: m, titel: String(m) })), ...andere.values()];
  return { zeilen, spalten, zellen, zellZuordnung };
}

/** Simulation: ausgelöst { mg: { [mg]: Zahl der Melder }, refs: [Spalten-Schlüssel] } → Ids der auslösenden Steuergruppen
 *  (2M: zwei Melder derselben Gruppe des Auslösers, 2G: zwei Gruppen) */
export function simulieren(zuordnungen, ausgeloest = {}) {
  const A = ausgeloest.mg || {}, R = new Set(ausgeloest.refs || []), aus = new Set();
  for (const z of zuordnungen || []) {
    let ja = false;
    if (z.art === 'mg') {
      const G = mgAusdehnen(z).filter(m => (+A[m] || 0) >= 1);
      ja = z.bedingung === '2m' ? G.some(m => +A[m] >= 2) : z.bedingung === '2g' ? G.length >= 2 : G.length > 0;
    } else ja = auslSpalten(z).some(s => R.has(s.key));
    if (ja) for (const s of z.steuer || []) aus.add(s);
  }
  return [...aus];
}

/** Alte Klick-Matrix (a.matrix, s.bed) → je angekreuzte Zelle eine Zuordnung (alt: true, nur zur Anzeige und zum Übernehmen).
 *  Bedingung „jeder Melder“; ODER 1:1, andere Bedingungen als Bemerkung; Verzögerung bleibt. */
export function ausAlterMatrix(alt, steuer) {
  const B = { und: 'UND', kausn: 'k aus n', zwei: 'Zweimelderabhängigkeit' }, out = [];
  for (const s of steuer || []) for (const mg of (alt || {})[s.id] || []) {
    const b = s.bed || {}, bem = b.art && b.art !== 'oder' ? `aus alter Matrix: ${B[b.art] || b.art}${b.art === 'kausn' ? ` (k = ${b.k || 2})` : ''}${b.text ? ' – ' + b.text : ''}` : (b.text || '');
    out.push({ id: `alt_${s.id}_${mg}`, alt: true, steuer: [s.id], art: 'mg', mg: [+mg], bereiche: [], bedingung: 'jeder', ...(b.verz ? { verz: b.verz } : {}), ...(bem ? { bem } : {}) });
  }
  return out;
}

/** Fehlertext vor dem Speichern oder '' */
export function zuordnungFehler(z) {
  if (!(z?.steuer || []).length) return 'Bitte mindestens eine Steuerung wählen.';
  if (!AUSLOESER[z.art]) return 'Bitte die Art des Auslösers wählen.';
  if (z.art === 'mg' && !mgAusdehnen(z).length) return 'Bitte mindestens eine Meldegruppe oder einen Bereich eintragen.';
  if (!BEDINGUNGEN[z.bedingung || 'jeder']) return 'Unbekannte Bedingung.';
  return '';
}
