// BMA Servicebuch – Melderprüfung (Auftrag vom 13.12.2026), reine Logik ohne Oberfläche:
// Klickfolge, Zustand eines Melders, Filter der Melder-Matrix, Zusammenfassungen, Mängel aus der Matrix.

/** Ergebnis nach einem einfachen Klick: geprüft → Mangel → nicht möglich → offen. „nicht prüfpflichtig“ (nur über das Menü) → offen.
    unsicher = als „erneut prüfen“ markiert: der Klick prüft. */
export const naechstes = (cur, unsicher = false) => (unsicher ? 'ok' : cur === 'ok' ? 'mangel' : cur === 'mangel' ? 'pnm' : cur ? '' : 'ok');
/** Zustand für Anzeige, Filter und Zusammenfassung: ok | mangel | pnm | np | frueher (früher im Jahr geprüft) | offen */
/** Art eines Melders für den Farbstreifen im Feld der Matrix (wie im Service Assistant, Auftraggeber 13.12.2026); '' = kein Streifen */
const KAT = { ORM: 'o', ION: 'o', VID: 'o', T: 't', TDM: 't', TMM: 't', 'O/T': 'm', OTM: 'm', DKM: 'h', RAS: 'r', LKM: 'k', FM: 'f', FUNK: 'f', LWM: 'lt', LRM: 'lo', CO: 'c', GAS: 'c', SPK: 's', TM: 'x', FSE: 'fse' };
export const KATEGORIEN = [['o', 'optisch'], ['t', 'thermisch'], ['m', 'Mehrkriterien (optisch/thermisch)'], ['h', 'Handfeuermelder'], ['r', 'Ansaugrauchmelder'], ['k', 'Lüftungskanalmelder'], ['f', 'Flammen / Funken'],
  ['lt', 'linienförmig Wärme'], ['lo', 'linienförmig Rauch'], ['c', 'Gas / CO'], ['s', 'Sprinkler'], ['x', 'technischer Melder'], ['fse', 'Freischaltelement'], ['y', 'Sonstige']];
export const melderKategorie = art => !art ? '' : KAT[String(art).toUpperCase()] || 'y';
/** Zahl der Spalten der Matrix im Raster: die höchste Meldernummer über alle Gruppen (nur ganze Nummern ab 1), mindestens 1 */
export const rasterSpalten = gruppen => Math.max(1, ...(gruppen || []).flatMap(g => (g?.melder || []).map(m => +m.nr).filter(n => Number.isInteger(n) && n >= 1)));
export const zustand = (e, frueher) => (e?.e ? e.e : frueher ? 'frueher' : 'offen');
export const ZUSTAND_TEXT = { ok: 'geprüft', mangel: 'Mangel', pnm: 'Prüfen nicht möglich', np: 'nicht prüfpflichtig', frueher: 'früher im Jahr geprüft', offen: 'offen' };
/** Auswahl „Stand“ des Filters */
export const FILTER_STAND = [['offen', 'offen'], ['ungeprueft', 'nicht geprüft'], ['ok', 'geprüft'], ['mangel', 'Mangel'], ['nicht', 'nicht möglich / nicht prüfpflichtig'], ['frueher', 'früher im Jahr geprüft'], ['bem', 'mit Bemerkung']];

const klein = s => String(s ?? '').toLocaleLowerCase('de');
const standPasst = (m, s) => !s || (s === 'nicht' ? m.zustand === 'pnm' || m.zustand === 'np' : s === 'bem' ? !!m.bem : s === 'ungeprueft' ? m.zustand !== 'ok' && m.zustand !== 'frueher' : m.zustand === s);
export const filterAktiv = f => !!(String(f?.text || '').trim() || f?.status || f?.typ || f?.ring);
/** Passt der Melder zum Filter? m: { key, mg, nr, art, artName, ort, text, ring, zustand, bem } · f: { text, status, typ, ring }
    Freier Text: Zahlen und Bereiche („3“, „1-5“) meinen Meldegruppen, „3/2“ einen Melder (mehrere davon: einer muss passen);
    jedes andere Wort muss in Typ, Ort, Text der Gruppe, Primärleitung, Bemerkung oder Stand vorkommen. */
export function passt(m, f = {}) {
  if (!standPasst(m, f.status)) return false;
  if (f.typ && m.art !== f.typ) return false;
  if (f.ring && (f.ring === '-' ? !!m.ring : String(m.ring) !== String(f.ring))) return false;
  const T = klein(f.text).split(/[\s,;]+/).filter(Boolean); if (!T.length) return true;
  let orte = 0, ortOk = false; const heu = klein([m.art, m.artName, m.ort, m.text, m.ring ? 'ring ' + m.ring : '', m.bem, ZUSTAND_TEXT[m.zustand]].join(' '));
  for (const t of T) {
    let x;
    if ((x = /^(\d+)\/(\d+)$/.exec(t))) { orte++; if (+x[1] === +m.mg && +x[2] === +m.nr) ortOk = true; }
    else if ((x = /^(\d+)[-–](\d+)$/.exec(t))) { orte++; if (+m.mg >= +x[1] && +m.mg <= +x[2]) ortOk = true; }
    else if (/^\d+$/.test(t)) { orte++; if (+m.mg === +t) ortOk = true; }
    else if (!heu.includes(t)) return false;
  }
  return !orte || ortOk;
}
const leer = () => ({ n: 0, ok: 0, mangel: 0, nicht: 0, frueher: 0, offen: 0 });
const zaehle = (z, m) => { z.n++; z[m.zustand === 'pnm' || m.zustand === 'np' ? 'nicht' : m.zustand]++; };
/** Zusammenfassung: gesamt, nach Meldertyp (häufigster zuerst) und nach Primärleitung (natürlich sortiert, „ohne Angabe“ zuletzt) */
export function auswertung(M) {
  const gesamt = leer(), T = new Map(), R = new Map();
  for (const m of M || []) {
    zaehle(gesamt, m);
    const t = m.art || '-', r = m.ring ? String(m.ring) : '-';
    if (!T.has(t)) T.set(t, { schluessel: t, name: m.art ? m.artName || m.art : 'ohne Typ', ...leer() });
    if (!R.has(r)) R.set(r, { schluessel: r, name: m.ring ? String(m.ring) : 'ohne Angabe', ...leer() });
    zaehle(T.get(t), m); zaehle(R.get(r), m);
  }
  return { gesamt, typen: [...T.values()].sort((a, b) => b.n - a.n || a.schluessel.localeCompare(b.schluessel, 'de')),
    ringe: [...R.values()].sort((a, b) => (a.schluessel === '-') - (b.schluessel === '-') || a.schluessel.localeCompare(b.schluessel, 'de', { numeric: true })) };
}
/** Mängel, die beim Abschließen aus der Matrix entstehen. M: Melder der Prüfung, E: Ergebnisse { 'mg/nr': { e, bem } },
    offene: offene Mängel der Anlage (ihr Bezug verhindert einen zweiten), art: „Wartung“, „Inbetriebnahme“ …
    Tragen alle Melder einer Gruppe den Mangel mit derselben Bemerkung, entsteht ein Mangel für die Gruppe. */
export function melderMaengel(M, E, offene = [], art = 'Prüfung') {
  const out = [], G = new Map(), hatM = new Set(), hatG = new Set();
  for (const x of offene || []) { const b = x.bezug || {}; if (b.typ === 'melder') hatM.add(`${b.mg}/${b.nr}`); else if (b.typ === 'gruppe') hatG.add(+b.mg); }
  for (const m of M || []) { if (!G.has(m.mg)) G.set(m.mg, []); G.get(m.mg).push(m); }
  for (const [mg, L] of G) {
    if (hatG.has(+mg)) continue;
    const mit = L.filter(m => E[m.key]?.e === 'mangel'), neu = mit.filter(m => !hatM.has(m.key)); if (!neu.length) continue;
    const B = new Set(neu.map(m => String(E[m.key].bem || '').trim()));
    if (L.length > 1 && mit.length === L.length && neu.length === L.length && B.size === 1) { out.push({ text: `MG ${mg} (alle ${L.length} Melder): ${[...B][0] || 'Mangel bei der ' + art}`, bezug: { typ: 'gruppe', mg: +mg, label: `MG ${mg}` } }); continue; }
    for (const m of neu) out.push({ text: `MG ${mg} / Melder ${m.nr}: ${String(E[m.key].bem || '').trim() || 'Mangel bei der ' + art}`, bezug: { typ: 'melder', mg: +mg, nr: +m.nr, label: `MG ${mg} / Melder ${m.nr}` } });
  }
  return out;
}
const bereichText = L => [...L].sort((a, b) => a - b).reduce((r, n) => { const x = r[r.length - 1]; if (x && n === x[1] + 1) x[1] = n; else r.push([n, n]); return r; }, []).map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ');
/** Zeilen fürs Protokoll: Melder mit Bemerkung und alle „Prüfen nicht möglich“ / „nicht prüfpflichtig“; gleiche Angaben einer Gruppe in einer Zeile */
export function bemerkungsZeilen(M, E) {
  const Z = new Map();
  for (const m of M || []) {
    const e = E[m.key]; if (!e?.e || !(e.bem || e.e === 'pnm' || e.e === 'np')) continue;
    const k = [m.mg, e.e, String(e.bem || '').trim()].join('\u0000');
    if (!Z.has(k)) Z.set(k, { mg: +m.mg, nrn: [], ergebnis: ZUSTAND_TEXT[e.e] || e.e, e: e.e, bem: String(e.bem || '').trim() });
    Z.get(k).nrn.push(+m.nr);
  }
  return [...Z.values()].map(z => ({ ...z, wo: `MG ${z.mg} / Melder ${bereichText(z.nrn)}` })).sort((a, b) => a.mg - b.mg || Math.min(...a.nrn) - Math.min(...b.nrn));
}
/** Lage am Melder (Antwort vom 13.12.2026: „Doppelboden und ZB sind dasselbe“) – ältere Angabe „db“ gilt als ZB */
export const LAGE = [['', '–'], ['zd', 'ZD Zwischendecke'], ['zb', 'ZB Zwischenboden']];
export const lageWert = v => (v === 'db' ? 'zb' : v || '');
export const lageText = v => lageWert(v).toUpperCase();
/** Entwurf der Inbetriebnahme: Klick auf einen Bestandsmelder schaltet in Umbau → getauscht → zurück in den Bestand; neue und entfallende nicht (null) */
export const naechsterEntwurf = st => ({ bestand: 'umbau', umbau: 'getauscht', getauscht: 'bestand' })[st] || null;
