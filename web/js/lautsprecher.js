// BMA Servicebuch – Lautsprecherverzeichnis der Sprachalarmanlage (29.12.2026): reine Logik ohne Imports.
// Gespeichert wird in der vorhandenen Liste „Lautsprecherlinien“ (anlage.geraete.ssaalinien, im Vorgang el_sssaalinien_<id>): je Linie (Lautsprecherkreis) ein Eintrag,
// dazu ls: [{ nr, ort, etage, typ, zu }] für die einzelnen Lautsprecher. zu = derselbe Lautsprecher auf dem anderen Kreis („3B/1“ bei A/B-Verkabelung); er zählt als ein Gerät.
export const LISTE = 'ssaalinien', MAX_NR = 199;
export const TYPEN = ['Decke', 'Wand', 'Druckkammer', 'Säule', 'gemischt', 'Sonstige'];
const F = { kreis: 'saa-lnr', bereich: 'saa-lber', anz: 'saa-lanz', typ: 'saa-ltyp', ab: 'saa-lab', etage: 'saa-letage', ver: 'saa-lver' };
const VOR = '(?:LAUTSPRECHERKREIS|LAUTSPRECHERLINIE|LAUTSPRECHER|KREIS|LINIE|LSP|LK|LS|K|L)', kopie = x => JSON.parse(JSON.stringify(x));
const glatt = t => String(t ?? '').toUpperCase().replace(/[\s\u00a0]+/g, '').replace(/[–—−]/g, '-');
const RE = new RegExp(`^(${VOR}[.:]?)?0*(\\d{1,3})([AB])?([/.\\-])?0*(\\d{1,3})$`);
/** Beschriftung → { kreis, nr } oder null: „K 3A/2“, „3A.2“, „LS 03B-12“, „K3A5“. Ohne A oder B („3/2“) nur mit Kürzel davor oder mit ohneAB (der Plan gehört zur SAA). */
export function lesenLs(text, ohneAB = false) {
  const m = RE.exec(glatt(text)); if (!m || !+m[2] || !+m[5] || +m[5] > MAX_NR) return null;
  if (!m[3] && (!m[4] || !(m[1] || ohneAB))) return null;      // ohne A/B ist der Trenner nötig, sonst wären es nur Ziffern
  return { kreis: `${+m[2]}${m[3] || ''}`, nr: +m[5] };
}
/** Name einer Linie → Schlüssel zum Vergleichen: „Linie 03A“ = „K 3A“ = „3A“ */
export function kreisAus(v) { const g = glatt(v), m = new RegExp(`^${VOR}?[.:]?0*(\\d{1,3})([AB])?$`).exec(g); return m ? `${+m[1]}${m[2] || ''}` : g; }
export const abVon = k => (/^\d+([AB])$/.exec(k) || [])[1] || '';
const ordnung = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true });

/** Texte des Plans → Lautsprecher [{ ref, kreis, nr, zu, x, y, seite, sicher, text, mehrfach }] */
export function trefferLs(texte, ohneAB = false) {
  const alle = [];
  (texte || []).forEach((s, i) => { const r = s.r || 1, S = [];
    for (const [t, x, y, h, , sicher = 1] of s.t || []) { const l = lesenLs(t, ohneAB); if (l) S.push({ ...l, ref: `${l.kreis}/${l.nr}`, zu: '', x, y, h, r, seite: i + 1, sicher, text: t }); }
    // A und B desselben Lautsprechers stehen unmittelbar beieinander (über-, unter- oder nebeneinander)
    for (const a of S) { if (abVon(a.kreis) !== 'A' || a.zu) continue; let best = null, d = Infinity;
      for (const b of S) { if (b.zu || b.nr !== a.nr || b.kreis !== a.kreis.replace('A', 'B')) continue; const e = Math.hypot(a.x - b.x, (a.y - b.y) * r); if (e < d) { d = e; best = b; } }
      if (best && d <= 7 * a.h) { a.zu = best.ref; best.zu = a.ref; } }
    alle.push(...S); });
  const J = new Map();
  for (const f of alle) { const v = J.get(f.ref); if (!v) { J.set(f.ref, { ...f, mehrfach: 1 }); continue; }
    if (v.seite === f.seite && Math.hypot(v.x - f.x, (v.y - f.y) * f.r) <= f.h) { if (f.sicher > v.sicher) Object.assign(v, f); continue; }   // dieselbe Stelle zweimal gelesen
    const n = v.mehrfach + 1; if (f.sicher > v.sicher + 0.2) Object.assign(v, f); v.mehrfach = n; }
  return [...J.values()].map(({ r, ...f }) => f).sort((a, b) => ordnung(a.kreis, b.kreis) || a.nr - b.nr);
}
export const luecken = N => { const S = new Set(N), m = Math.max(0, ...N); return Array.from({ length: m }, (_, i) => i + 1).filter(n => !S.has(n)); };
const lsVon = l => Array.isArray(l?.ls) ? l.ls : [];
const linieZu = (linien, kreis) => (linien || []).find(l => kreisAus(l[F.kreis]) === kreis);
/** Treffer mit dem Verzeichnis vergleichen → je Kreis { kreis, vorhanden, neu: [Treffer], da: [Treffer ohne Marker], liegt: Zahl schon auf dem Plan, luecken: [fehlende Nummern] } */
export function vorschlagLs(T, linien, aufPlan = new Set()) {
  const G = new Map(); for (const t of T) G.set(t.kreis, [...(G.get(t.kreis) || []), t]);
  return [...G].map(([kreis, L]) => { const l = linieZu(linien, kreis), nrn = new Set(lsVon(l).map(x => +x.nr)), offen = L.filter(t => !aufPlan.has(t.ref) || !nrn.has(t.nr));
    return { kreis, vorhanden: !!l, neu: offen.filter(t => !nrn.has(t.nr)), da: offen.filter(t => nrn.has(t.nr)), liegt: L.length - offen.length, luecken: luecken([...nrn, ...L.map(t => t.nr)]) }; });
}
/** Einträge in die Linien übernehmen. E: Lautsprecher { kreis, nr, ort, etage, typ, zu } oder Linien { kreis, anz, ab, typ, etage, bereich, ver }.
 *  Vorhandenes bleibt, nur leere Angaben werden ergänzt. → { linien, neu, ergaenzt, linienNeu, linienErgaenzt } */
export function uebernehmenLs(linien, E, id) {
  const L = kopie(linien || []), z = { neu: 0, ergaenzt: 0, linienNeu: 0, linienErgaenzt: 0 }, neueLinien = new Set(), geaendert = new Set();
  const fuellen = (ziel, w) => { let n = 0; for (const [k, v] of Object.entries(w)) if (v != null && String(v).trim() !== '' && String(ziel[k] ?? '').trim() === '') { ziel[k] = v; n++; } return n; };
  for (const e of E) {
    let l = linieZu(L, e.kreis); if (!l) { l = { id: id(), [F.kreis]: e.kreis }; L.push(l); neueLinien.add(l); }
    const w = { [F.ab]: e.nr ? abVon(e.kreis) : e.ab || abVon(e.kreis) };
    if (!e.nr) Object.assign(w, { [F.bereich]: e.bereich, [F.typ]: e.typ, [F.etage]: e.etage, [F.ver]: e.ver });
    if (fuellen(l, w)) geaendert.add(l);
    if (!e.nr) { const n = Math.max(+l[F.anz] || 0, +e.anz || 0, lsVon(l).length); if (n && n !== +l[F.anz]) { l[F.anz] = String(n); geaendert.add(l); } continue; }
    const ang = { ort: e.ort, etage: e.etage, typ: e.typ, zu: e.zu }, v = lsVon(l).find(x => +x.nr === e.nr);
    if (v) { if (fuellen(v, ang)) { z.ergaenzt++; geaendert.add(l); } } else { const x = { nr: e.nr }; fuellen(x, ang); l.ls = [...lsVon(l), x].sort((a, b) => a.nr - b.nr); z.neu++; geaendert.add(l); }
    if (lsVon(l).length > (+l[F.anz] || 0)) l[F.anz] = String(l.ls.length);
  }
  z.linienNeu = neueLinien.size; z.linienErgaenzt = [...geaendert].filter(l => !neueLinien.has(l)).length;
  return { linien: neueLinien.size ? L.sort((a, b) => ordnung(kreisAus(a[F.kreis]), kreisAus(b[F.kreis]))) : L, ...z };
}
/** Geänderte Linien als Felder des Vorgangs (el_<liste>_<id>); Bestand der Anlage mit ersetzt: true. alt: Linien mit den Marken aus ibnanlage.js › listeEntwurf */
export function entwurfsFelder(alt, neu) {
  const ohne = ({ bestand, entwurf, geaendert, entfernen, ...x }) => x, A = new Map(alt.map(x => [String(x.id), x])), f = {};
  for (const n of neu) { const v = A.get(String(n.id)), x = ohne(n); if (v && JSON.stringify(ohne(v)) === JSON.stringify(x)) continue; f[`el_s${LISTE}_${n.id}`] = { ...x, ...(v && (v.bestand || v.geaendert) ? { ersetzt: true } : {}) }; }
  return f;
}
/** Zahl der Geräte: ein Lautsprecher auf A und B zählt einmal; Linien ohne einzelne Lautsprecher mit ihrer Anzahl */
export function geraeteZahl(linien) {
  const da = new Set((linien || []).flatMap(l => lsVon(l).map(x => `${kreisAus(l[F.kreis])}/${x.nr}`)));
  const auchB = new Set((linien || []).flatMap(l => lsVon(l).map(x => x.zu)).filter(Boolean));   // das Paar gilt auch, wenn es nur an einer Seite eingetragen ist
  return (linien || []).reduce((s, l) => { const k = kreisAus(l[F.kreis]), L = lsVon(l); return s + Math.max(+l[F.anz] || 0, L.length) - (abVon(k) === 'B' ? L.filter(x => (x.zu && da.has(x.zu)) || auchB.has(`${k}/${x.nr}`)).length : 0); }, 0);
}
/** Anzahl nach dem Bearbeiten der einzelnen Lautsprecher: folgt der Liste, solange nicht bewusst mehr eingetragen ist */
export function anzahlNach(vorher, neu) { const alt = lsVon(vorher).length, n = lsVon(neu).length, a = +neu[F.anz] || 0; return n && (a < n || (a === alt && a === (+vorher?.[F.anz] || 0))) ? String(n) : neu[F.anz] || ''; }
/** Zeilen der Bearbeitungstabelle [{ nr, ort, etage, typ, zu }] prüfen → sortierte Liste; leere Zeilen entfallen */
export function lsPruefen(Z, kreis) {
  const da = new Set(), L = [];
  for (const z of Z) {
    const nr = String(z.nr || '').trim(), rest = ['ort', 'etage', 'typ', 'zu'].filter(k => String(z[k] || '').trim());
    if (!nr) { if (rest.length) throw new Error('Bitte bei jedem Lautsprecher eine Nummer eintragen.'); continue; }
    if (!/^\d{1,3}$/.test(nr) || !(+nr >= 1 && +nr <= MAX_NR)) throw new Error(`Die Nummer „${nr}“ ist nicht zulässig (1 bis ${MAX_NR}).`);
    if (da.has(+nr)) throw new Error(`Lautsprecher ${kreis}/${+nr} ist doppelt eingetragen.`); da.add(+nr);
    const x = { nr: +nr }; for (const k of rest) x[k] = String(z[k]).trim();
    if (x.zu) { const l = lesenLs(x.zu, true); if (!l) throw new Error(`„${x.zu}“ ist kein Lautsprecher wie 3B/1.`); x.zu = `${l.kreis}/${l.nr}`; }
    L.push(x);
  }
  return L.sort((a, b) => a.nr - b.nr);
}
/** Kreise, deren Lautsprecher ganz oder teilweise auch auf dem anderen Kreis liegen, für die Anzeige: „3B“ */
export const gegenKreise = l => [...new Set(lsVon(l).map(x => String(x.zu || '').split('/')[0]).filter(Boolean))];

/** Lautsprecher E, die gerade in die Linien der Anlage kamen, auch in Linien nachtragen, die ein laufender Vorgang p geändert hat – sonst ersetzt sein Abschluss sie → Felder des Vorgangs */
export function entwurfErgaenzen(p, linien, E) {
  const f = {};
  for (const [k, v] of Object.entries(p || {})) {
    if (!k.startsWith(`el_s${LISTE}_`) || !v?.ersetzt || v.weg) continue;
    const l = (linien || []).find(x => String(x.id) === String(v.id)), kreis = l && kreisAus(l[F.kreis]), N = E.filter(e => e.kreis === kreis); if (!N.length) continue;
    const eigen = kreisAus(v[F.kreis]), u = uebernehmenLs([v], N.map(e => ({ ...e, kreis: eigen })), () => ''); if (u.neu || u.ergaenzt) f[k] = u.linien[0];
  }
  return f;
}
/** Neue Linien eines Vorgangs an den Bestand hängen; gibt es die Linie dort inzwischen schon, wird sie ergänzt */
export function linienDazu(bestand, neu) {
  let L = kopie(bestand || []);
  for (const n of neu) {
    const kreis = kreisAus(n[F.kreis]); if (L.some(x => String(x.id) === String(n.id))) continue; if (!kreis || !linieZu(L, kreis)) { L.push(kopie(n)); continue; }
    L = uebernehmenLs(L, [{ kreis, anz: n[F.anz], ab: n[F.ab], typ: n[F.typ], etage: n[F.etage], bereich: n[F.bereich], ver: n[F.ver] }, ...lsVon(n).map(x => ({ ...x, nr: +x.nr, kreis }))], () => '').linien;
  }
  return L;
}

// ---------------------------------------------------------------- Tabelle ein- und ausgeben
export const SPALTEN = ['Linien-nummer', 'Anzahl', 'A/B', 'Typ', 'Etage', 'Lautsprecher-Ort', 'Verstärker'];
const wort = c => String(c ?? '').toLowerCase().replace(/[^a-zäöüß/]/g, '');
const KOPF = { kreis: ['linie', 'liniennummer', 'liniennr', 'lautsprecherlinie', 'lautsprecherkreis', 'kreis', 'kreisnummer', 'kreisnr', 'strang', 'gruppe', 'gruppennummer', 'zone', 'lautsprechergruppe'],
  nr: ['lautsprechernummer', 'lautsprechernr', 'lspnr', 'nr', 'nummer', 'lautsprecher', 'lsp'], anz: ['lautsprecheranzahl', 'anzahl', 'anz', 'anzahllautsprecher', 'stück', 'stk', 'menge'], ab: ['a/b', 'ab', 'verkabelung', 'kreisa/b'],
  typ: ['lautsprechertyp', 'typ', 'bauform', 'art', 'lautsprecherart'], etage: ['etage', 'geschoss', 'stockwerk', 'ebene'], ort: ['lautsprecherort', 'ort', 'raum', 'bereich', 'beschallungsbereich', 'einbauort', 'text', 'bezeichnung', 'lage'],
  ver: ['verstärker', 'endstufe', 'verstärkerkanal', 'verstärkerausgang', 'kanal', 'ausgang'] };
export const typAus = v => { const t = String(v ?? '').trim(); return !t ? '' : TYPEN.find(x => x.toLowerCase() === t.toLowerCase()) || (/druckkammer|horn|trichter/i.test(t) ? 'Druckkammer' : /säule|zeile|array/i.test(t) ? 'Säule' : /decke|einbau/i.test(t) ? 'Decke' : /wand|gehäuse|aufbau/i.test(t) ? 'Wand' : /gemischt|versch/i.test(t) ? 'gemischt' : 'Sonstige'); };
/** Zeilen einer Tabelle → { L: Einträge für uebernehmenLs, einzeln, uebersprungen } oder null. Eine Zeile je Linie (mit Anzahl) oder je Lautsprecher („3A/1“ bzw. Kreis und Nr.). */
export function tabelleLs(rows) {
  const Z = (rows || []).map(r => (r || []).map(c => String(c ?? '').trim())).filter(r => r.some(Boolean)); if (!Z.length) return null;
  const spalten = r => { const m = {}; r.forEach((c, i) => { for (const f of Object.keys(KOPF)) if (m[f] === undefined && !Object.values(m).includes(i) && KOPF[f].includes(wort(c))) { m[f] = i; break; } }); return m; };
  let k = Z.slice(0, 30).findIndex(r => { const m = spalten(r); return (m.kreis !== undefined || m.nr !== undefined) && Object.keys(m).length >= 2; }), m = k >= 0 ? spalten(Z[k]) : null;
  if (!m) { const i = [0, 1].find(i => Z.filter(r => lesenLs(r[i], true)).length >= 0.8 * Z.length); if (i === undefined) return null; m = { kreis: i, ort: i + 1 }; k = -1; }   // ohne Überschrift: „3A/1“, dahinter der Ort
  if (m.kreis === undefined) { m.kreis = m.nr; delete m.nr; }
  // Jede Linie nur einmal: „Nr.“ ist dann die laufende Nummer der Zeile und „Lautsprecher“ die Anzahl
  if (m.nr !== undefined && k >= 0) {
    const D = Z.slice(k + 1).filter(r => /\d/.test(r[m.kreis] || r[m.nr] || '')), K = D.map(r => kreisAus(r[m.kreis] || '')), einmal = K.length > 1 && K.every(Boolean) && new Set(K).size === K.length;
    if (einmal && m.anz === undefined && ['lautsprecher', 'lsp'].includes(wort(Z[k][m.nr]))) { m.anz = m.nr; delete m.nr; }
    else if (einmal && (m.anz !== undefined || D.every((r, i) => +r[m.nr] === i + 1))) delete m.nr;
  }
  const g = (r, f) => m[f] === undefined ? '' : r[m[f]] || '', L = []; let uebersprungen = 0, letzter = '', einzeln = false;
  for (const r of Z.slice(k + 1)) {
    const roh = g(r, 'kreis'), nr = g(r, 'nr'), ab = glatt(g(r, 'ab')), zu = /AUCH(\d+[AB]?)\/(\d+)/.exec(ab), w = { typ: typAus(g(r, 'typ')), etage: g(r, 'etage') };
    const von = /^(.*\/)\s*(\d{1,3})\s*(?:-|–|bis)\s*(\d{1,3})$/i.exec(roh), einer = lesenLs(von ? von[1] + von[2] : roh, true);
    if (einer) { einzeln = true; letzter = einer.kreis; const bis = von ? Math.min(+von[3], MAX_NR) : einer.nr; for (let n = einer.nr; n <= bis; n++) L.push({ kreis: einer.kreis, nr: n, ort: g(r, 'ort'), ...w, ...(zu ? { zu: `${zu[1]}/${zu[2]}` } : {}) }); continue; }
    const schl = roh ? kreisAus(roh) : m.nr !== undefined ? letzter : ''; if (!schl || (roh && !/\d/.test(schl))) { uebersprungen++; continue; } letzter = schl;
    if (nr) { const n = +(/^\D{0,4}0*(\d{1,3})$/.exec(nr) || [])[1]; if (!(n >= 1)) { uebersprungen++; continue; } einzeln = true; L.push({ kreis: schl, nr: n, ort: g(r, 'ort'), ...w }); continue; }
    L.push({ kreis: schl, anz: +(/\d+/.exec(g(r, 'anz')) || [0])[0], ab: /^A[/+U]?B$/.test(ab) ? 'A/B' : /^[AB]$/.test(ab) ? ab : abVon(schl), typ: w.typ, etage: w.etage, bereich: g(r, 'ort'), ver: g(r, 'ver') });
  }
  return L.length ? { L, einzeln, uebersprungen } : null;
}
/** Verzeichnis als Tabelle mit Überschrift (Word, Kopieren): je Linie eine Zeile oder je Lautsprecher (einzeln) */
export function zeilenLs(linien, einzeln = false) {
  return [SPALTEN, ...(linien || []).flatMap(l => { const k = kreisAus(l[F.kreis]), kopf = [l[F.kreis] || '', String(l[F.anz] || lsVon(l).length || ''), l[F.ab] || '', l[F.typ] || '', l[F.etage] || '', l[F.bereich] || '', l[F.ver] || ''];
    return einzeln && lsVon(l).length ? lsVon(l).map(x => [`${k}/${x.nr}`, '1', x.zu ? `auch ${x.zu}` : l[F.ab] || '', x.typ || '', x.etage || '', x.ort || '', l[F.ver] || '']) : [kopf]; })];
}
// ---------------------------------------------------------------- Blockschaltbild
/** Linien → Teilnehmer für blockschaltbild.js › bildAusAnlage: jede Linie eine offene Leitung. Die Reihenfolge steht in keinem Plan, angenommen wird die der Nummern (topologieSicher: false). */
export function teilnehmerLs(linien, zentrale = '1') {
  const L = [...(linien || [])].sort((a, b) => ordnung(kreisAus(a[F.kreis]), kreisAus(b[F.kreis])));
  return L.flatMap(l => { const k = kreisAus(l[F.kreis]), ls = lsVon(l).length ? lsVon(l) : Array.from({ length: Math.min(MAX_NR, +l[F.anz] || 0) }, (_, i) => ({ nr: i + 1 }));
    return ls.map((x, i) => ({ zentrale, ring: k, pos: i + 1, rolle: 'lautsprecher', typ: 'LSP', adresse: `${k}/${x.nr}`, ort: x.ort || '', topologieSicher: false, offen: true, ...infoVon(x, l) })); });
}
const infoVon = (x, l) => { const t = [x.zu ? `Auch auf: ${x.zu}` : '', x.typ || l[F.typ] ? `Typ: ${x.typ || l[F.typ]}` : '', x.etage || l[F.etage] ? `Etage: ${x.etage || l[F.etage]}` : ''].filter(Boolean).join('\n'); return t ? { info: t } : {}; };
