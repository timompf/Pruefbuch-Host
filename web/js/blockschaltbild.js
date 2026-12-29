// BMA Servicebuch – Blockschaltbild (seit 1.7.0, Spec 6). Rein (nutzt nur plaene.js für Meldersymbole und zentralenart.js).
// Quelle sind die Teilnehmer aus den Melderdateien (Esser/Hekatron mit Topologie; Hertek/Notifier: Adressreihenfolge gilt als Topologie,
// im Bild gekennzeichnet, in der Ringliste änderbar). Jedes Gerät einzeln; große Ringe laufen über mehrere Zeilen und Seiten mit
// Übergangsmarken; das Layout ist fest. Stapeln (Melder + Signalgeber an einer Ringposition) nur auf Wunsch über die Ringliste.
import { symbolFuer, BHE_SVG, BHE_KASTEN, BHE_NUR_GEWAEHLT } from './plaene.js';
import { ZARTEN, zartVonTyp, zartId, zartVon, zKurz, nenntArt } from './zentralenart.js';
const kopie = x => JSON.parse(JSON.stringify(x));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const KABEL = { ring: 'J-Y(St)Y 2×2×0,8', netz230: 'NYM-J 3×1,5', cat7: 'Cat. 7 S/FTP', pa: 'NYM-J 1×6', bus: 'J-Y(St)Y 2×2×0,8' };
export const STANDARD = [['FAT', 'Feuerwehr-Anzeigetableau'], ['FBF', 'Feuerwehr-Bedienfeld'], ['FSE', 'Freischaltelement'], ['FSD', 'Feuerwehr-Schlüsseldepot'], ['UE', 'Übertragungseinrichtung'], ['SDA', 'FSD-Adapter'], ['FSDH', 'FSD-Heizung (Netzteil)'], ['FBL', 'Feuerwehr-Blitzleuchte'], ['FGB', 'Feuerwehr-Gebäudefunk'], ['LKD', 'Laufkartendepot']];

// ---------------------------------------------------------------- Ringliste (F2)
export function ringlisteBilden(t) {
  const o = {};
  for (const x of t || []) (o[`${x.zentrale}|${x.ring}`] = o[`${x.zentrale}|${x.ring}`] || []).push(kopie(x));
  for (const L of Object.values(o)) L.sort((a, b) => a.pos - b.pos);
  return o;
}
export function verschiebe(liste, von, nach) { const L = kopie(liste); const [x] = L.splice(von, 1); L.splice(Math.max(0, Math.min(L.length, nach)), 0, x); return L; }
/** Opt-in: Teilnehmer b auf die Ringposition von a stapeln (zwei Symbole, zwei Adressen, eine Ringposition) */
/** Teilnehmer stapeln (eine Ringposition, mehrere Symbole). stapeln(L, i, j) wie bisher; stapeln(L, [i, j, …]) (Lastenheft 16.12., A1):
 *  alle gewählten – vorhandene Stapel werden aufgelöst – bilden einen Stapel an der Position des kleinsten Index, in Ringreihenfolge; die übrigen behalten ihre Reihenfolge */
export function stapeln(liste, a, b) {
  if (Array.isArray(a)) {
    const L0 = kopie(liste), I = [...new Set(a.map(Number))].filter(i => Number.isInteger(i) && L0[i]).sort((x, y) => x - y); if (I.length < 2) return L0;
    const glied = x => { const { stapel, ...r } = x; return r; };
    const neu = { ...L0[I[0]], stapel: I.flatMap(i => (L0[i].stapel || [L0[i]]).map(glied)) };
    return L0.flatMap((x, i) => i === I[0] ? [neu] : I.includes(i) ? [] : [x]);
  }
  const L = kopie(liste), A = L[a], Bb = L[b]; if (!A || !Bb || a === b) return L;
  const neu = { ...A, stapel: [...(A.stapel || [{ ...A, stapel: undefined }]), ...(Bb.stapel || [Bb])].map(x => { const { stapel, ...r } = x; return r; }) };
  L[a] = neu; L.splice(b, 1); return L;
}
/** Ringe eines erneuten Imports abgleichen: gleicher Inhalt → nichts schreiben; von Hand bearbeitete Ringe (hand) bleiben, sonst ersetzen.
 *  → { schreiben: {feld: liste}, behalten: [felder] } */
export function ringeAbgleichen(vorhanden, neu, hand = new Set()) {
  const inhalt = L => JSON.stringify((L || []).flatMap(x => x.stapel || [x]).map(x => [x.zentrale, x.ring, String(x.adresse), x.rolle, x.typ || '', x.mg ?? '', x.nr ?? '']).sort());
  const schreiben = {}, behalten = [];
  for (const [f, L] of Object.entries(neu || {})) {
    const v = vorhanden?.[f];
    if (v && inhalt(v) === inhalt(L)) continue;
    if (v && hand.has(f)) { behalten.push(f); continue; }
    schreiben[f] = L;
  }
  return { schreiben, behalten };
}
/** Lastenheft 16.12. (A3): Zusatzinfo aus Paaren [Bezeichnung, Wert] → Zeilen „Bezeichnung: Wert“, leere weg, höchstens 500 Zeichen */
export const infoZusammen = paare => (paare || []).filter(([k, v]) => String(k ?? '').trim() && String(v ?? '').trim()).map(([k, v]) => `${String(k).trim()}: ${String(v).trim()}`).join('\n').slice(0, 500);
/** Erneuter Import: info eines Teilnehmers (auch im Stapel) bleibt, wenn sie von Hand geändert wurde (infoHand); Zuordnung über Zentrale, Ring, Adresse */
export function infoBehalten(alt, neu) {
  const schl = x => [x.zentrale, x.ring, String(x.adresse ?? '')].join('|'), H = new Map();
  for (const x of (alt || []).flatMap(t => t.stapel || [t])) if (x.infoHand) H.set(schl(x), x.info || '');
  const setz = x => H.has(schl(x)) ? { ...x, info: H.get(schl(x)), infoHand: true } : x;
  return (neu || []).map(t => t.stapel ? { ...setz(t), stapel: t.stapel.map(setz) } : setz(t));
}
export function entstapeln(liste, i) { const L = kopie(liste), x = L[i]; if (!x?.stapel) return L; L.splice(i, 1, ...x.stapel); return L; }
/** Hertek-Sub-Adressen (74 / 74.1): nur Vorschläge (Index Melder, Index Signalgeber), es wird nichts geändert */
export function subAdressVorschlaege(liste) {
  const out = [];
  (liste || []).forEach((x, i) => { const m = String(x.adresse || '').match(/^(\d+)\.\d+$/); if (!m) return; const j = liste.findIndex(y => String(y.adresse) === m[1]); if (j >= 0) out.push({ melder: j, signalgeber: i }); });
  return out;
}
// ---------------------------------------------------------------- Bild aus der Anlage (F4; Blattform seit 11.12.2026)
// Knoten: Zentralen { id: 'BMZ' | 'BMZ_<nr>', rolle: 'zentrale', nr, name, zusatz?, zart? } (zart: Art, ohne Angabe BMA) · Gruppe { rolle: 'gruppe', teile: [...] } (FIBS) ·
// Geräte { rolle, typ, symbol?, ports?: [{ art: 'ein'|'aus', text }] } · Ringteilnehmer { ring: '<zentrale>|<ring>' }.
// Kanten: { von, nach, kabel, text (Kommentar), linie: 'gestrichelt'|'durchgehend', farbe: ''|'rot'|'gruen'|'blau'|'orange', art, ring?, rueck? };
// mehrere Kanten zwischen denselben zwei Knoten = mehrere Kabel.
export const FARBEN = { '': ['schwarz', '#111'], rot: ['rot', '#c62828'], gruen: ['grün', '#2e7d32'], blau: ['blau', '#1565c0'], orange: ['orange', '#e65100'] };
export const LINIEN = { durchgehend: 'durchgehend', gestrichelt: 'gestrichelt' };
export const E30 = { kabel: 'JE-H(St)H 2×2×0,8 E30', farbe: 'rot', linie: 'durchgehend' };
let NID = 0; const nid = p => p + (++NID).toString(36);
const neueId = (bild, p) => { const V = new Set([...bild.knoten, ...bild.kanten].map(x => x.id)); let i = bild.knoten.length + bild.kanten.length + 1, id; do id = p + (i++).toString(36); while (V.has(id)); return id; };
const zNum = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true });
export const KEINE_FWP = 'Keine Feuerwehrperipherie erfasst';
const FWP_KNOTEN = { FAT: 'FAT', FBF: 'FBF', FIBS: 'FIBS', 'ÜE': 'UE', UE: 'UE', SDA: 'SDA', FSD: 'FSD', 'FSD-Heizung': 'FSDH', FSE: 'FSE', FGB: 'FGB', Laufkartendepot: 'LKD' };
/** Geräte (Liste vom 14.12.2026: { kat, unterart, bez, typ }) → Knoten der Feuerwehrperipherie, die gezeichnet werden. FGB und
 *  Laufkartendepot (LKD) als beschriftete Kästen an der Zentrale (kein BHE-Symbol); Module zählen nicht; eine 24-V-Blitzleuchte
 *  (Signalgeber) mit der Bezeichnung „Feuerwehr-Blitzleuchte“ wird als FBL gezeichnet. */
export function fwpArten(geraete) {
  const W = new Set();
  for (const g of geraete || []) {
    if (!g) continue;
    const kat = g.kat || '', id = FWP_KNOTEN[String(g.unterart || '').trim()];
    if (id && (!kat || kat === 'fwp')) W.add(id);
    else if ((!kat || kat === 'signalgeber' || kat === 'fwp') && /feuerwehr[-\s]?blitzleuchte/i.test(String(g.bez || ''))) W.add('FBL');
  }
  return W;
}
/** Umkehrung von fwpArten: gewählte Knoten (FIBS, FAT, FSD …) → Geräteangaben für bildAusAnlage (o.fwp) */
export const fwpAusAuswahl = ids => (ids || []).map(id => id === 'FBL' ? { kat: 'signalgeber', bez: 'Feuerwehr-Blitzleuchte' } : { kat: 'fwp', unterart: Object.keys(FWP_KNOTEN).find(u => FWP_KNOTEN[u] === id) });
/** Feldname der Ringliste in der Inbetriebnahme (tn_<Zentrale>_<Ring>); Netzteile an Modulen verweisen darauf (modul: '<Feld>#<Adresse>') */
export const tnFeld = (z, r) => `tn_${String(z).replace(/[^A-Za-z0-9]/g, '')}_${String(r).replace(/[^A-Za-z0-9]/g, '')}`.slice(0, 40);
/** Feldnamen aller Ringe der Teilnehmer: Map „<Zentrale>|<Ring>“ → Feld (tnFeld). Liste vom 15.12.2026 (P1.5, E5): Ergeben zwei Ringe denselben
 *  Namen (z. B. Zentrale „1-A“ und „1A“), bekommt der spätere den Zusatz _2, _3 … (gekürzt, damit es bei 40 Zeichen bleibt). Die Reihenfolge ist fest
 *  (Schlüssel nach Zeichencode sortiert), damit jedes Gerät für dieselben Teilnehmer dieselben Namen bildet. Alle Verweise auf Ringe
 *  (Ringliste der IBN, Netzteil → Modul) gehen über diese Funktion. */
export function tnFelder(teilnehmer) {
  const T = (Array.isArray(teilnehmer) ? teilnehmer : []).filter(t => t && typeof t === 'object');
  const M = new Map(), benutzt = new Set();
  // P1.11 (Review P1.10): Teilnehmer aus einem gespeicherten Feld (tnMitFeld, _feld) behalten dessen Namen – ein späterer Teil-Import oder ein neuer
  // Ring mit gleichem Namen benennt vorhandene Ringe nicht um; nur neue Ringe weichen mit _2, _3 aus.
  for (const t of T) { const key = `${t.zentrale}|${t.ring}`, f = t._feld; if (typeof f === 'string' && TN_FELD_OK.test(f) && !M.has(key) && !benutzt.has(f)) { M.set(key, f); benutzt.add(f); } }
  const S = [...new Set(T.map(t => `${t.zentrale}|${t.ring}`))].filter(k => !M.has(k)).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  for (const key of S) {
    const i = key.indexOf('|'), basis = tnFeld(key.slice(0, i), key.slice(i + 1)); let f = basis;
    for (let n = 2; benutzt.has(f); n++) f = basis.slice(0, 40 - String(n).length - 1) + '_' + n;
    benutzt.add(f); M.set(key, f);
  }
  return M;
}
const TN_FELD_OK = /^tn_[A-Za-z0-9_]{0,37}$/;
/** Teilnehmer der gespeicherten Ringlisten [{ feld, liste }] (bsbeditor.teilnehmerVon) als eine Liste; jede Kopie trägt ihr Feld als _feld (für tnFelder) */
export const tnMitFeld = eintraege => (eintraege || []).flatMap(e => (Array.isArray(e?.liste) ? e.liste : []).filter(t => t && typeof t === 'object').map(t => ({ ...t, _feld: e.feld })));
/** Ringlisten tn_* einer Prüfung als eine Liste mit _feld (Felder nach Namen sortiert) */
export const tnAusPruefung = p => tnMitFeld(Object.entries(p || {}).filter(([k, v]) => k.startsWith('tn_') && Array.isArray(v)).sort(([x], [y]) => x.localeCompare(y, 'de', { numeric: true })).map(([feld, liste]) => ({ feld, liste })));
/** Teilnehmer eines Imports an der Anlage (a.teilnehmer, eine Liste ohne Felder) mit gespeichertem Ringnamen _feld: Ringe, die es in alt schon gab,
 *  behalten ihren Namen (tnFelder(alt)); neue weichen mit _2, _3 aus (Review P1.11, wie in der IBN) */
export function teilnehmerMitFeldern(T, alt = []) {
  const A = (Array.isArray(alt) ? alt : []).filter(t => t && typeof t === 'object'), FA = tnFelder(A);
  const fest = [...FA].map(([k, f]) => { const i = k.indexOf('|'); return { zentrale: k.slice(0, i), ring: k.slice(i + 1), _feld: f }; });
  const N = (Array.isArray(T) ? T : []).filter(t => t && typeof t === 'object'), keys = new Set(N.map(t => `${t.zentrale}|${t.ring}`));
  const FN = tnFelder([...fest.filter(x => keys.has(`${x.zentrale}|${x.ring}`)), ...fest.filter(x => !keys.has(`${x.zentrale}|${x.ring}`)), ...N.map(({ _feld, ...t }) => t)]);
  return N.map(({ _feld, ...t }) => ({ ...t, _feld: FN.get(`${t.zentrale}|${t.ring}`) }));
}
/** Ringe eines Imports (T) je Feld der IBN: { feld: liste }. Namen über tnFelder aus den vorhandenen Ringen (vorhanden: [{ feld, liste }]) und dem Import –
 *  vorhandene Ringe behalten ihr Feld (P1.11). */
export function ringeZuFeldern(T, vorhanden = [], anlage = []) {
  // K3.3: Ringnamen der Anlage (a.teilnehmer mit _feld, aus Anlagentechnik) gelten nach denen der IBN – kollidierende Zentralen („1-A“/„1A“) heißen
  // dann in IBN und Anlagentechnik gleich
  const A = (Array.isArray(anlage) ? anlage : []).filter(t => t && typeof t === 'object' && typeof t._feld === 'string');
  const R = ringlisteBilden(T || []), FELD = tnFelder([...tnMitFeld(vorhanden), ...A, ...(T || [])]), neu = {};
  for (const [k, L] of Object.entries(R)) neu[FELD.get(k)] = L;
  return neu;
}
export const modulRef = (feld, adresse) => `${feld}#${adresse}`;
/** Rollen, an denen ein Netzteil hängen kann (Ringliste „＋ Netzteil“) */
export const MODUL_ROLLEN = ['modul', 'steuerung'];
const zSauber = z => String(z ?? '').replace(/[^A-Za-z0-9]/g, '');
/** P1.11 (Spec P1.6.4): Verweis eines Netzteils (modul '<Feld>#<Adresse>') nach erneutem Import prüfen.
 *  → null (kein Verweis oder er löst sich auf), { modul } (genau ein Modul mit derselben Adresse in derselben Zentrale – Verweis anpassen) oder
 *  { hinweis, auswahl: [modulRef] } (keins oder mehrere; Auswahl = Module dieser Zentrale, ohne solche sonst alle). Eine geänderte Adresse wird nicht geraten. */
export function modulVerweisNeu(netz, teilnehmer) {
  const o = modulOffen(netz, teilnehmer); return !o ? null : o.vorschlag ? { modul: o.vorschlag } : { hinweis: o.hinweis, auswahl: o.auswahl };
}
/** Wie modulVerweisNeu, aber für Verweise, die nicht still angepasst werden dürfen (Bestand während der IBN, Review P1.11):
 *  → null (passt) oder { hinweis, auswahl, vorschlag? } – vorschlag = das eindeutige Modul gleicher Adresse, wenn es eins gibt */
export function modulOffen(netz, teilnehmer) {
  const ref = String(netz?.modul ?? ''); if (!ref) return null;
  const T = (Array.isArray(teilnehmer) ? teilnehmer : []).filter(t => t && typeof t === 'object'), FELD = tnFelder(T), alle = new Set(), module = [];
  for (const t of T) for (const x of t.stapel || [t]) {
    if (!x || x.adresse == null || String(x.adresse) === '') continue;
    const r = modulRef(FELD.get(`${t.zentrale}|${t.ring}`), x.adresse); alle.add(r);
    if (MODUL_ROLLEN.includes(x.rolle) && !module.some(m => m.r === r)) module.push({ r, z: String(t.zentrale ?? ''), ad: String(x.adresse) });
  }
  if (alle.has(ref)) return null;
  // Der Verweis nennt die Zentrale nur bereinigt (tn_<Zentrale>_…). Verglichen wird der rohe Wert: Passt der bereinigte Name zu genau einer Zentrale
  // der Teilnehmer, gilt sie; passt er zu mehreren (z. B. „1-A“ und „1A“), wird nicht geraten (Review P1.11).
  const i = ref.indexOf('#'), feld = i < 0 ? ref : ref.slice(0, i), ad = i < 0 ? '' : ref.slice(i + 1), zs = feld.split('_')[1] ?? '';
  const roh = [...new Set(T.map(t => String(t.zentrale ?? '')).filter(z => zSauber(z) === zs))];
  const gleicheZ = module.filter(m => roh.includes(m.z)), treffer = roh.length === 1 ? gleicheZ.filter(m => m.ad === ad) : [];
  return { hinweis: 'Modul nicht gefunden – bitte neu zuordnen', auswahl: (gleicheZ.length ? gleicheZ : module).map(m => m.r), ...(treffer.length === 1 ? { vorschlag: treffer[0].r } : {}) };
}
/** Verweise einer Netzteil-Liste nach einem Import anpassen (nur eindeutige Fälle aus modulVerweisNeu) → { liste (Kopie), geaendert: Anzahl } */
export function verweiseAnpassen(netz, teilnehmer) {
  let geaendert = 0;
  const liste = (netz || []).map(n => { const r = n && modulVerweisNeu(n, teilnehmer); if (r?.modul) { geaendert++; return { ...n, modul: r.modul }; } return n; });
  return { liste, geaendert };
}
/** Adresse des Moduls aus dem Verweis eines Netzteils (für die Anzeige); '' ohne Verweis */
export const modulAdresse = m => String(m || '').split('#').slice(1).join('#');
/** Netzteile mit gesetztem modul (Liste vom 14.12.2026, E5) als Knoten „versorgung“ am Modul-Teilnehmer; Kante Netzteil → Teilnehmer.
 *  Verweise ohne passenden Teilnehmer werden übersprungen; Netzteile ohne modul bleiben unberührt. */
function modulNetzteile(netz, tnId, knoten, kanten, K) {
  for (const n of netz || []) {
    const an = n?.modul && tnId.get(String(n.modul)); if (!an) continue;
    const id = nid('n'); knoten.push({ id, name: n.ort || 'Netzteil', rolle: 'versorgung', typ: [n.hersteller, n.typ].filter(Boolean).join(' '), netzAn: an, ...(n.id ? { netzId: String(n.id) } : {}) });   // netzId: Id des Eintrags (E6)
    K(id, an, { kabel: KABEL.bus, text: '24 V', art: 'versorgung' });
  }
}
export function bildAusAnlage(a, teilnehmer, o = {}) {
  NID = 0;
  // 22.12.2026: Art der Zentrale nach Anlagentyp (a.typ). o.zentralen: erfasste Zentralen der Anlage [{ nr, name }] in dieser Reihenfolge, dazu die der Ringe;
  // o.weitere: andere Zentralen auf Wunsch [{ zart, name, nr?, als: 'gross'|'klein' }]; o.uv === false: ohne Unterverteilung mit Zuleitung
  const zart = zartVonTyp(a?.typ), art = zart === 'BMA' ? {} : { zart }, ZE = new Map((o.zentralen || []).map(z => [String(z.nr), z.name]));
  const R = ringlisteBilden(teilnehmer), RZ = [...new Set(Object.keys(R).map(k => k.split('|')[0]))].sort(zNum);
  // Nummern der Ringe (aus dem Import) passen zu keiner erfassten Zentrale: der Reihe nach zuordnen, damit keine Zentrale doppelt erscheint
  if (ZE.size && RZ.length && !RZ.some(n => ZE.has(n))) { const E = [...ZE]; ZE.clear(); E.forEach(([nr, name], i) => ZE.set(RZ[i] ?? nr, name)); }
  const Z = [...new Set([...ZE.keys(), ...RZ])], zName = [a?.hersteller, a?.modell].filter(Boolean).join(' ') || ZARTEN[zart].zentrale;
  const zId = {}, knoten = [], kanten = [];
  (Z.length ? Z : ['1']).forEach((nr, i) => { const roh = i ? 'BMZ_' + (String(nr).replace(/[^A-Za-z0-9]/g, '') || i + 1) : 'BMZ'; let id = roh; for (let n = 2; knoten.some(k => k.id === id); n++) id = `${roh}_${n}`;   // Kennung je Zentrale eindeutig (z. B. „1.1“ und „11“)
    zId[nr] = id; knoten.push({ id, name: ZE.get(String(nr)) || zName, rolle: 'zentrale', nr: String(nr), ...art }); });
  const K = (von, nach, x) => kanten.push({ id: nid('k'), von, nach, text: '', linie: 'durchgehend', farbe: '', ...x });
  // Feuerwehrperipherie (Vorgabe Auftraggeber 12.12.2026): FIBS als Gruppe oder einzeln (o.fibs), ÜE direkt an der Zentrale,
  // BMZ – FSD-Adapter – FSD, FSD-Heizung (Netzteil) – Adapter, BMZ – FSE, BMZ – Feuerwehr-Blitzleuchte. Alles im Editor änderbar.
  // Liste vom 14.12.2026 (D4): mit o.fwp (Geräte der Anlage bzw. des Entwurfs) nur die erfassten Geräte; leer → keine Kette, Hinweis.
  // Liste vom 15.12.2026 (P1.5, D4): ohne o.fwp kein Rückfall mehr auf die Vorgabekette (wie leer). hinweise stehen nur im Rückgabewert;
  // gespeichert wird das Bild ohne sie (bsbeditor.js › bsbErzeugen), der Editor bildet den Hinweis selbst (hinweiseVon).
  const S = (id, typ = id, an = 'BMZ', x = {}) => { knoten.push({ id, name: (STANDARD.find(q => q[0] === id) || [])[1] || id, rolle: 'standard', typ }); K(an, id, { kabel: KABEL.bus, art: 'standard', ...x }); };
  const fw = Array.isArray(o.fwp) ? o.fwp : [], W = fwpArten(fw), hinweise = [];
  if (W.has('FIBS') || (W.has('FAT') && W.has('FBF'))) {
    if (o.fibs === 'einzeln') { S('FAT'); S('FBF'); }
    else { knoten.push({ id: 'FIBS', name: 'FIBS', rolle: 'gruppe', teile: ['FAT', 'FBF', 'Prüfmelder'] }); K('BMZ', 'FIBS', { kabel: KABEL.bus, text: 'FAT', art: 'standard' }); K('BMZ', 'FIBS', { kabel: KABEL.bus, text: 'FBF', art: 'standard' }); }
  } else { if (W.has('FAT')) S('FAT'); if (W.has('FBF')) S('FBF'); }
  if (W.has('UE')) S('UE', 'ÜE');
  if (W.has('SDA')) S('SDA');
  if (W.has('FSD')) S('FSD', 'FSD', W.has('SDA') ? 'SDA' : 'BMZ', W.has('SDA') ? { kabel: 'J-Y(St)Y 4×2×0,8' } : {});
  if (W.has('FSDH')) { const an = W.has('SDA') ? 'SDA' : W.has('FSD') ? 'FSD' : 'BMZ'; knoten.push({ id: 'FSDH', name: 'FSD-Heizung (Netzteil)', rolle: 'standard', typ: 'NG' }); K('FSDH', an, { kabel: KABEL.bus, text: 'Heizung', art: 'standard' }); }
  if (W.has('FSE')) S('FSE');
  if (W.has('FBL')) S('FBL');
  if (W.has('FGB')) S('FGB'); if (W.has('LKD')) S('LKD');
  if (ZARTEN[zart].fw && !W.size && !fw.some(g => g?.kat === 'fwp')) hinweise.push(KEINE_FWP);   // Hinweis nur, wenn gar keine Feuerwehrperipherie erfasst ist
  if (o.uv !== false) { knoten.push({ id: 'NETZ', name: 'Unterverteilung', rolle: 'versorgung' }); K('NETZ', 'BMZ', { kabel: KABEL.netz230, text: 'Zuleitung 230 V', art: 'versorgung' }); }
  if (o.cat7) { knoten.push({ id: 'NETZWERK', name: 'Netzwerk', rolle: 'versorgung' }); K('BMZ', 'NETZWERK', { kabel: KABEL.cat7, text: 'Netzwerkleitung', art: 'versorgung' }); }
  if (o.pa) { knoten.push({ id: 'PA', name: 'Potentialausgleich', rolle: 'versorgung' }); K('BMZ', 'PA', { kabel: KABEL.pa, text: 'Potentialausgleich', art: 'versorgung' }); }
  const ringe = [], tnId = new Map(), FELD = tnFelder(teilnehmer);
  for (const k of Object.keys(R).sort(zNum)) {
    const L = R[k], [znr, rnr] = k.split('|'), zen = zId[znr];
    const linie = L.some(x => x.offen), kabel = linie ? '' : KABEL.ring, ring = { id: k, name: `${linie ? 'Linie' : 'Ring'} ${rnr}`, nr: rnr, zentrale: zen, sicher: L.every(x => x.topologieSicher), ...(linie ? { offen: true, wort: 'Linie' } : {}), teilnehmer: [] };   // Lautsprecherlinie: offen, Kabeltyp unbekannt (29.12.2026)
    let vor = zen;
    for (const t of L) { const id = nid('t'); knoten.push({ id, name: t.ort || '', rolle: t.rolle, typ: t.typ, adresse: t.adresse, mg: t.mg, nr: t.nr, ring: k, ...(t.info ? { info: t.info } : {}), ...(t.stapel ? { stapel: t.stapel.map(x => ({ rolle: x.rolle, typ: x.typ, adresse: x.adresse, mg: x.mg, nr: x.nr })) } : {}) }); K(vor, id, { kabel, linie: 'gestrichelt', art: 'ring', ring: k }); ring.teilnehmer.push(id); vor = id; for (const x of t.stapel || [t]) tnId.set(modulRef(FELD.get(k), x.adresse), id); }
    if (L.length && !linie) K(vor, zen, { kabel: KABEL.ring, linie: 'gestrichelt', art: 'ring', ring: k, rueck: true });
    ringe.push(ring);
  }
  modulNetzteile(o.netz, tnId, knoten, kanten, K);
  const bild = { titel: 'Blockschaltbild', form: 2, knoten, kanten, ringe, unsicher: ringe.some(r => !r.sicher), ...(hinweise.length ? { hinweise } : {}) };
  return (o.weitere || []).reduce((b, z) => z.als === 'klein' ? zentraleBlockHinzu(b, z) : zentraleHinzu(b, { nr: null, ...z }), bild);
}
/** Zentrale (Knoten-ID) eines Rings; alte Bilder ohne Angabe: Zentrale mit der Nummer aus der Ringkennung, sonst die erste */
export function zentraleVon(bild, ringId) {
  const r = (bild.ringe || []).find(x => x.id === ringId), Z = bild.knoten.filter(k => k.rolle === 'zentrale');
  if (r?.zentrale && Z.some(z => z.id === r.zentrale)) return r.zentrale;
  return (Z.find(z => z.nr != null && String(z.nr) === String(ringId).split('|')[0]) || Z[0] || {}).id || '';
}
/** Bild im alten Aufbau (vor der Blattform: eine Zentrale ohne Nummer für alle Ringe) umstellen: je Zentralennummer der Ringkennungen
 *  ein Knoten, Ringe und Ringleitungen an ihre Zentrale. Rein und wiederholbar; neue Bilder (form 2) bleiben unverändert. */
export function bildUmstellen(bild) {
  if (!bild || bild.form === 2) return bild;
  const b = kopie(bild); b.knoten = b.knoten || []; b.kanten = b.kanten || []; b.ringe = b.ringe || []; b.form = 2;
  const Z = b.knoten.filter(k => k.rolle === 'zentrale'), nrn = [...new Set(b.ringe.map(r => String(r.id).split('|')[0]))].sort(zNum);
  if (Z.length === 1 && nrn.length) {
    const z0 = Z[0], zId = {}; if (z0.nr == null) z0.nr = nrn[0];
    zId[String(z0.nr)] = z0.id; let i = b.knoten.indexOf(z0);
    for (const n of nrn) if (!zId[n]) { const roh = 'BMZ_' + (n.replace(/[^A-Za-z0-9]/g, '') || 'x'); let id = roh; for (let q = 2; b.knoten.some(k => k.id === id); q++) id = `${roh}_${q}`; zId[n] = id; b.knoten.splice(++i, 0, { id, name: z0.name, rolle: 'zentrale', nr: n }); }
    for (const r of b.ringe) { const [zn, rn] = String(r.id).split('|'); r.zentrale = zId[zn]; if (r.nr == null) r.nr = rn ?? ''; r.name = `Ring ${r.nr}`;
      for (const k of b.kanten) if (k.ring === r.id) { if (k.von === z0.id) k.von = r.zentrale; if (k.nach === z0.id) k.nach = r.zentrale; } }
  } else for (const r of b.ringe) { if (!r.zentrale) r.zentrale = zentraleVon(b, r.id); if (r.nr == null) r.nr = String(r.id).split('|')[1] ?? ''; }
  return b;
}
export const kanteSetzen = (bild, id, p) => { const b = kopie(bild); const k = b.kanten.find(x => x.id === id); if (k) Object.assign(k, p); return b; };
/** Weiteres Kabel zwischen denselben zwei Komponenten (Kopie der Kante mit eigener Kennung, direkt dahinter) */
export function kabelHinzu(bild, id) { const b = kopie(bild), i = b.kanten.findIndex(x => x.id === id); if (i < 0) return b; b.kanten.splice(i + 1, 0, { ...b.kanten[i], id: neueId(b, 'k'), text: '' }); return b; }
const gleichesPaar = (a, k) => !a.ring && !k.ring && ((a.von === k.von && a.nach === k.nach) || (a.von === k.nach && a.nach === k.von));
export const kabelZahl = (bild, id) => { const k = bild.kanten.find(x => x.id === id); return k ? bild.kanten.filter(x => gleichesPaar(x, k)).length : 0; };
/** Baum der Geräte außerhalb der Ringe ab den Zentralen (Breitensuche über die Kabel in ihrer Reihenfolge): eltern, kinder, tiefe; nicht
 *  angeschlossene Geräte hängen an der ersten Zentrale. Grundlage für Zeichnung, Reihenfolge, Auflösen von Gruppen und Entfernen. */
export function baum(bild) {
  const Z = bild.knoten.filter(k => k.rolle === 'zentrale'), K = bild.kanten.filter(k => !k.ring), offen = new Set(bild.knoten.filter(k => !k.ring && !k.netzAn && k.rolle !== 'zentrale').map(k => k.id));
  const eltern = new Map(), tiefe = new Map(Z.map(z => [z.id, 0])), kinder = new Map(), kind = (e, c) => (kinder.get(e) || kinder.set(e, []).get(e)).push(c);
  for (let front = Z.map(z => z.id); front.length;) { const neu = [];
    for (const id of front) for (const k of K) { const o = k.von === id ? k.nach : k.nach === id ? k.von : null; if (o && offen.has(o)) { offen.delete(o); eltern.set(o, id); tiefe.set(o, tiefe.get(id) + 1); kind(id, o); neu.push(o); } }
    front = neu; }
  if (Z.length) for (const id of offen) { eltern.set(id, Z[0].id); tiefe.set(id, 1); kind(Z[0].id, id); }
  return { eltern, kinder, tiefe };
}
const zwischen = (K, a, b) => K.filter(k => !k.ring && ((k.von === a && k.nach === b) || (k.von === b && k.nach === a)));
const TEILE = ['FAT', 'FBF', 'Prüfmelder'], istTeil = k => !k.ring && k.rolle === 'standard' && TEILE.some(t => t.toLowerCase() === String(k.typ || '').toLowerCase());
/** Gruppe (FIBS) auflösen: jeder Bestandteil wird ein eigenes Gerät; die Kabel der Gruppe gehen der Reihe nach an die Bestandteile,
 *  fehlende werden ergänzt, Untergeräte der Gruppe hängen danach am übergeordneten Gerät */
export function gruppeAufloesen(bild, id) {
  const b = kopie(bild), g = b.knoten.find(k => k.id === id && k.rolle === 'gruppe'); if (!g) return b;
  const el = baum(b).eltern.get(id), zu = zwischen(b.kanten, id, el), teile = (g.teile || []).length ? g.teile : [g.name || 'Gerät'], neu = [];
  for (const t of teile) { const std = STANDARD.find(q => q[0].toLowerCase() === String(t).toLowerCase()), frei = std && !b.knoten.some(k => k.id === std[0]);
    neu.push({ id: frei ? std[0] : neueId({ knoten: [...b.knoten, ...neu], kanten: b.kanten }, 'g'), name: std ? std[1] : String(t), rolle: 'standard', typ: String(t), ...(/^pr(ü|ue)fmelder$/i.test(t) ? { symbol: 'NAM' } : {}) }); }
  b.knoten.splice(b.knoten.indexOf(g), 1, ...neu);
  neu.forEach((n, i) => { const k = zu[i]; if (k) { if (k.von === id) k.von = n.id; else k.nach = n.id; if (k.text === n.typ) k.text = ''; }
    else { const nk = { ...(zu.at(-1) || { kabel: KABEL.bus, linie: 'durchgehend', farbe: '', art: 'standard' }), id: neueId(b, 'k'), von: el, nach: n.id, text: '' }, vor = neu[i - 1] && b.kanten.findLastIndex(q => q.nach === neu[i - 1].id || q.von === neu[i - 1].id);
      if (vor >= 0 && vor !== undefined) b.kanten.splice(vor + 1, 0, nk); else b.kanten.push(nk); } });
  for (const k of zu.slice(neu.length)) { if (k.von === id) k.von = neu.at(-1).id; else k.nach = neu.at(-1).id; }
  for (const k of b.kanten) { if (k.von === id) k.von = el; if (k.nach === id) k.nach = el; }                         // Untergeräte der Gruppe
  b.kanten = b.kanten.filter(k => k.von !== k.nach);
  return b;
}
/** Einzelne FAT, FBF, Prüfmelder am selben Gerät lassen sich zur Gruppe FIBS zusammenfassen */
const teileVon = bild => { const B = baum(bild), T = bild.knoten.filter(istTeil), el = T.length ? B.eltern.get(T[0].id) : null; return { el, T: T.filter(k => B.eltern.get(k.id) === el).sort((x, y) => TEILE.findIndex(t => t.toLowerCase() === x.typ.toLowerCase()) - TEILE.findIndex(t => t.toLowerCase() === y.typ.toLowerCase())) }; };
export const kannGruppeBilden = bild => teileVon(bild).T.length >= 2;
export function gruppeBilden(bild) {
  const b = kopie(bild), { T } = teileVon(b); if (T.length < 2) return b;
  const gid = b.knoten.some(k => k.id === 'FIBS') ? neueId(b, 'g') : 'FIBS', ids = new Set(T.map(k => k.id)), typ = Object.fromEntries(T.map(k => [k.id, k.typ]));
  b.knoten.splice(b.knoten.indexOf(T[0]), 0, { id: gid, name: 'FIBS', rolle: 'gruppe', teile: T.map(k => TEILE.find(t => t.toLowerCase() === k.typ.toLowerCase())) });
  b.knoten = b.knoten.filter(k => !ids.has(k.id));
  const R = Object.fromEntries(T.map((k, i) => [k.id, i])), K = b.kanten.filter(k => ids.has(k.von) || ids.has(k.nach)).sort((x, y) => (R[x.von] ?? R[x.nach]) - (R[y.von] ?? R[y.nach])), erste = b.kanten.findIndex(k => K.includes(k));
  for (const k of K) { const t = typ[ids.has(k.nach) ? k.nach : k.von]; if (!k.text) k.text = t; if (ids.has(k.von)) k.von = gid; if (ids.has(k.nach)) k.nach = gid; }
  b.kanten = b.kanten.filter(k => !K.includes(k)); b.kanten.splice(Math.max(0, erste), 0, ...K.filter(k => k.von !== k.nach));
  return b;
}
/** Weitere Zentrale von Hand; Ringe lassen sich danach zuordnen. z.zart: Art (ohne Angabe wie die erste Zentrale); z.nr null oder '': ohne Nummer, nicht angegeben: fortlaufend */
export function zentraleHinzu(bild, z = {}) {
  const b = kopie(bild), Z = b.knoten.filter(istZ), zart = z.zart || zartId(Z[0]), gleich = Z.filter(q => zartId(q) === zart);
  const nr = z.nr === undefined ? String(gleich.length + 1) : String(z.nr ?? '').trim(), roh = 'BMZ_' + (nr.replace(/[^A-Za-z0-9]/g, '') || Z.length + 1);
  let id = Z.length ? roh : 'BMZ'; for (let n = 2; b.knoten.some(k => k.id === id); n++) id = `${roh}_${n}`;
  b.knoten.splice(Z.length ? b.knoten.indexOf(Z.at(-1)) + 1 : 0, 0, { id, name: String(z.name || (gleich[0] || {}).name || ZARTEN[zart].zentrale).slice(0, 60), rolle: 'zentrale', nr, ...(zart === 'BMA' ? {} : { zart }) }); return b;
}
/** Andere Zentrale als kleiner Block rechts (22.12.2026): Kasten mit Kurzzeichen (EMZ …), angeschlossen an z.an (sonst die erste Zentrale) */
export function zentraleBlockHinzu(bild, z = {}) {
  const zart = z.zart || 'SONST', A = ZARTEN[zart], b = geraetHinzu(bild, { name: String(z.name || A.zentrale).slice(0, 60), typ: zKurz({ zart, nr: z.nr }), rolle: 'standard', an: z.an, kabel: z.kabel });
  Object.assign(b.knoten.at(-1), { zart, ...(z.nr ? { nr: String(z.nr).trim() } : {}) }); return b;
}
/** Große Zentrale als kleiner Block darstellbar? Nur wenn eine andere große bleibt und keine Ringe daran liegen */
export const zentraleBlockMoeglich = (bild, id) => bild.teil !== 'ringe' && bild.knoten.some(k => k.id === id && istZ(k)) && bild.knoten.filter(istZ).length > 1 && !(bild.ringe || []).some(r => zentraleVon(bild, r.id) === id);
/** Große Zentrale → kleiner Block; Kabel bleiben, ohne Verbindung zu einer anderen Zentrale kommt ein Kabel zur ersten dazu */
export function zentraleAlsBlock(bild, id) {
  const b = kopie(bild), k = b.knoten.find(x => x.id === id); if (!zentraleBlockMoeglich(b, id)) return b;
  k.zart = zartId(k); k.rolle = 'standard'; k.typ = zKurz(k); delete k.pos;
  if (!angeschlossen(b).has(id)) b.kanten.push({ id: neueId(b, 'k'), von: b.knoten.find(istZ).id, nach: id, kabel: '', text: '', linie: 'durchgehend', farbe: '', art: 'zusatz' });
  return b;
}
/** Kleiner Block einer Zentrale → große Zentrale links; Kabel bleiben */
export function blockAlsZentrale(bild, id) {
  const b = kopie(bild), i = b.knoten.findIndex(x => x.id === id), k = b.knoten[i]; if (!k?.zart || istZ(k) || k.ring) return b;
  k.rolle = 'zentrale'; k.nr = k.nr ?? ''; delete k.pos; delete k.typ; delete k.symbol;
  b.knoten.splice(i, 1); b.knoten.splice(b.knoten.indexOf(b.knoten.filter(istZ).at(-1)) + 1, 0, k); return b;
}
/** Ring einer Zentrale zuordnen (aus dem Import vorbelegt, von Hand änderbar): Hin- und Rückleitung folgen */
export function ringZentraleSetzen(bild, ringId, zid) {
  const b = kopie(bild), r = (b.ringe || []).find(x => x.id === ringId), Z = new Set(b.knoten.filter(k => k.rolle === 'zentrale').map(k => k.id)); if (!r || !Z.has(zid)) return b;
  r.zentrale = zid; for (const k of b.kanten) if (k.ring === ringId) { if (Z.has(k.von)) k.von = zid; if (Z.has(k.nach)) k.nach = zid; } return b;
}
export function ringSetzen(bild, ringId, p = {}) { const b = kopie(bild), r = (b.ringe || []).find(x => x.id === ringId); if (r && p.nr != null) { r.nr = String(p.nr).trim().slice(0, 12); r.name = `${ringWort(r)} ${r.nr}`; } return b; }
/** Zentrale entfernbar? Nur wenn eine andere bleibt und weder Ringe noch Kabel daran hängen */
export const zentraleEntfernbar = (bild, id) => bild.knoten.filter(k => k.rolle === 'zentrale').length > 1 && bild.knoten.some(k => k.id === id && k.rolle === 'zentrale') && !(bild.ringe || []).some(r => zentraleVon(bild, r.id) === id) && !bild.kanten.some(k => k.von === id || k.nach === id);
/** Gerät außerhalb der Ringe in der Zeichenreihenfolge unter seinen Geschwistern nach oben (−1) oder unten (+1) schieben */
export function knotenSchieben(bild, id, richtung) {
  const b = kopie(bild), B = baum(b), el = B.eltern.get(id), G = B.kinder.get(el) || [], i = G.indexOf(id), j = i + (richtung < 0 ? -1 : 1); if (i < 0 || j < 0 || j >= G.length) return b;
  const A = zwischen(b.kanten, id, el), N = zwischen(b.kanten, G[j], el); if (!A.length || !N.length) return b;
  b.kanten = b.kanten.filter(k => !A.includes(k)); const stelle = b.kanten.indexOf(richtung < 0 ? N[0] : N.at(-1)) + (richtung < 0 ? 0 : 1); b.kanten.splice(stelle, 0, ...A); return b;
}
/** Lastenheft 16.12.2026 (D5): Wohin fällt ein gezogenes Gerät? orte: gezeichnete Orte des Blatts { id: { x, y, b, h } }, (x, y) obere linke Ecke
 *  der Ablage. Liegt sie in der Spalte der Geschwister (gleiches übergeordnetes Gerät, ohne feste Position; bis 30 Einheiten daneben, über bzw. unter
 *  der Spalte) → { art: 'reihe', index } (Platz unter den Geschwistern ohne das Gerät selbst), sonst { art: 'frei' } (feste Position wie P5). */
export const REIHE_ABSTAND = 30;
export function ablageZiel(bild, orte, id, x, y) {
  const kn = bild?.knoten?.find(k => k.id === id); if (!kn || kn.ring || kn.rolle === 'zentrale') return { art: 'frei' };
  const B = baum(bild), el = B.eltern.get(id); if (!el) return { art: 'frei' };
  const G = (B.kinder.get(el) || []).filter(g => g !== id && orte?.[g] && !hatPos(bild.knoten.find(k => k.id === g) || {}) && orte[g].b > 0);
  if (!G.length) return { art: 'frei' };
  const O = G.map(g => orte[g]), sx = Math.min(...O.map(o => o.x)), oben = Math.min(...O.map(o => o.y)), unten = Math.max(...O.map(o => o.y + o.h));
  const m = orte[id] || { b: O[0].b, h: O[0].h }, cy = y + (m.h || 0) / 2;
  if (Math.abs(x - sx) > REIHE_ABSTAND || cy < oben - REIHE_ABSTAND || cy > unten + REIHE_ABSTAND) return { art: 'frei' };
  return { art: 'reihe', index: O.filter(o => o.y + o.h / 2 < cy).length };
}
/** D5: Gerät auf Platz index unter seinen Geschwistern setzen (über knotenSchieben; eine feste Position entfällt – es steht wieder in der Reihe) */
export function reiheSetzen(bild, id, index) {
  let b = bild.knoten.some(k => k.id === id && hatPos(k)) ? posWeg(bild, id) : bild;
  for (let n = 0; n < 200; n++) {
    const B = baum(b), G = (B.kinder.get(B.eltern.get(id)) || []).filter(g => b.knoten.find(k => k.id === g)?.rolle !== 'versorgung'), i = G.indexOf(id); if (i < 0) return b;   // Versorgung steht nicht in der Reihe
    const z = Math.max(0, Math.min(G.length - 1, index)); if (i === z) return b;
    const nb = knotenSchieben(b, id, z < i ? -1 : 1); if (nb.kanten.every((k, j) => k === b.kanten[j] || JSON.stringify(k) === JSON.stringify(b.kanten[j]))) return b;
    b = nb;
  }
  return b;
}
/** D5: Zeilen des Dialogs „＋ Geräte“ [{ art (Symbol), typ, anzahl, name }] → Geräte { name, typ, symbol?, rolle }; Anzahl n > 1 → „<name> 1 … n“ (höchstens 50) */
export function geraeteMehrfach(zeilen) {
  const out = [];
  for (const z of Array.isArray(zeilen) ? zeilen : []) {
    if (!z || typeof z !== 'object') continue;
    const name = String(z.name || '').trim() || String(z.typ || '').trim(); if (!name) continue;
    const n = Math.max(1, Math.min(50, parseInt(z.anzahl, 10) || 1));
    for (let i = 1; i <= n; i++) out.push({ name: n > 1 ? `${name} ${i}` : name, typ: String(z.typ || '').trim(), ...(String(z.art || '').trim() ? { symbol: String(z.art).trim() } : {}), rolle: 'standard' });
  }
  return out;
}
/** D5: mehrere Geräte an dasselbe Gerät hängen */
export const geraeteHinzu = (bild, geraete, an) => (geraete || []).reduce((b, g) => geraetHinzu(b, { ...g, an }), bild);
/** Zentralen und alle Geräte außerhalb der Ringe, die über Kabel von einer Zentrale aus erreichbar sind */
function angeschlossen(bild) {
  const E = new Set(bild.knoten.filter(k => k.rolle === 'zentrale').map(k => k.id)), K = bild.kanten.filter(k => !k.ring);
  for (let neu = true; neu;) { neu = false; for (const k of K) if (E.has(k.von) !== E.has(k.nach)) { E.add(k.von); E.add(k.nach); neu = true; } }
  return E;
}
/** Gerät, das durch eine Änderung sein letztes Kabel zur Zentrale verlöre (oder undefined) */
const haengt = (vorher, nachher) => { const A = angeschlossen(vorher), N = angeschlossen(nachher); return nachher.knoten.find(k => !k.ring && k.rolle !== 'zentrale' && A.has(k.id) && !N.has(k.id)); };
const endenPruefen = (b, von, nach) => { const frei = i => b.knoten.some(x => x.id === i && !x.ring);
  if (!frei(von) || !frei(nach)) throw new Error('Kabel lassen sich nur zwischen Zentralen und Geräten außerhalb der Ringe führen.');
  if (von === nach) throw new Error('Anfang und Ende des Kabels müssen verschieden sein.'); };
/** Kabelführung ändern: von/nach eines Kabels außerhalb der Ringe. Kein Gerät darf dabei sein letztes Kabel zur Zentrale verlieren. */
export function kabelFuehren(bild, id, von, nach) {
  const b = kopie(bild), k = b.kanten.find(x => x.id === id);
  if (!k) throw new Error('Dieses Kabel gibt es nicht.');
  if (k.ring) throw new Error('Ringleitungen folgen der Ringliste.');
  endenPruefen(b, von, nach); k.von = von; k.nach = nach;
  const h = haengt(bild, b); if (h) throw new Error(`„${h.name || h.typ || h.id}“ wäre dann nicht mehr angeschlossen – zuerst ein weiteres Kabel dorthin legen.`);
  return b;
}
/** Neues Kabel zwischen zwei beliebigen Komponenten außerhalb der Ringe */
export function kabelNeu(bild, { von, nach, kabel = '', text = '' } = {}) {
  const b = kopie(bild); endenPruefen(b, von, nach);
  b.kanten.push({ id: neueId(b, 'k'), von, nach, kabel: String(kabel || '').slice(0, 60), text: String(text || '').slice(0, 60), linie: 'durchgehend', farbe: '', art: 'zusatz' }); return b;
}
/** Kabel entfernbar? Außerhalb der Ringe, solange jedes Gerät an einer Zentrale angeschlossen bleibt */
export function kabelEntfernbar(bild, id) { const k = bild.kanten.find(x => x.id === id); return !!k && !k.ring && !haengt(bild, { ...bild, kanten: bild.kanten.filter(x => x.id !== id) }); }
export function kabelWeg(bild, id) { const b = kopie(bild); if (kabelEntfernbar(b, id)) b.kanten = b.kanten.filter(x => x.id !== id); return b; }
export function ringKabelSetzen(bild, ringId, p) { const b = kopie(bild); for (const k of b.kanten) if (k.ring === ringId) Object.assign(k, p); return b; }
export function portsSetzen(bild, id, ports) { const b = kopie(bild), k = b.knoten.find(x => x.id === id); if (k) k.ports = (ports || []).filter(p => p && (p.art === 'ein' || p.art === 'aus')).map(p => ({ art: p.art, text: String(p.text || '').trim().slice(0, 60) })); return b; }
/** Angaben eines Knotens ändern (Kennung, Rolle und Ring bleiben) */
export function knotenSetzen(bild, id, p) { const b = kopie(bild), k = b.knoten.find(x => x.id === id); if (k) { const { id: _i, rolle: _r, ring: _g, ...rest } = p || {}; Object.assign(k, rest); } return b; }
export function modulHinzu(bild, m) {
  const b = kopie(bild), id = neueId(b, 'm'), an = m.an && b.knoten.some(k => k.id === m.an) ? m.an : (b.knoten.find(k => k.rolle === 'zentrale') || {}).id || 'BMZ';
  b.knoten.push({ id, name: m.name || 'Modul', rolle: 'modul', typ: m.typ || '', ports: [...(m.eingaenge || []).map(t => ({ art: 'ein', text: t })), ...(m.ausgaenge || []).map(t => ({ art: 'aus', text: t }))] });
  b.kanten.push({ id: neueId(b, 'k'), von: an, nach: id, kabel: m.kabel || KABEL.bus, text: '', linie: 'durchgehend', farbe: '', art: 'modul' });
  return b;
}
export function geraetHinzu(bild, g) {
  const b = kopie(bild), id = neueId(b, 'g'), an = g.an && b.knoten.some(k => k.id === g.an) ? g.an : (b.knoten.find(k => k.rolle === 'zentrale') || {}).id || 'BMZ';
  b.knoten.push({ id, name: g.name || 'Gerät', rolle: g.rolle || 'zusatz', typ: g.typ || '', ...(g.symbol ? { symbol: String(g.symbol) } : {}) }); b.kanten.push({ id: neueId(b, 'k'), von: an, nach: id, kabel: g.kabel || '', text: g.text || '', linie: 'durchgehend', farbe: '', art: 'zusatz' }); return b;
}
// ---------------------------------------------------------------- feste Positionen (Paket P5)
/** Strg/Alt + Pfeil im Editor: das nächste Gerät in Pfeilrichtung r ([dx, dy]) von Punkt von aus (Bildschirm-Mittelpunkte {id, x, y});
 *  Abstand in Richtung plus doppelter seitlicher Versatz, damit eine Zeile oder Spalte vor schrägen Nachbarn kommt; keines in der Richtung → null */
export function naechstesGeraet(von, punkte, r) {
  let best = null, bw = Infinity;
  for (const p of punkte) {
    if (p.id === von.id) continue;
    const dx = p.x - von.x, dy = p.y - von.y, vor = dx * r[0] + dy * r[1], seit = Math.abs(dx * r[1] - dy * r[0]);
    if (vor <= 1) continue;
    const w = vor + 2 * seit; if (w < bw) { bw = w; best = p.id; }
  }
  return best;
}
/** Raster der festen Positionen in Blattkoordinaten (BLATT 1485 × 1050) */
export const RASTER = 15;
const festMass = k => { const m = knotenMass(k, 1, 0); return { b: Math.max(m.b, SY), h: m.h }; };
/** Knoten fest auf ein Blatt setzen: knoten.pos = { blatt, x, y } (obere linke Ecke des Geräts). Rundet auf RASTER, hält den Knoten im Zeichenrahmen
 *  und außerhalb des Schriftfelds (dann darüber). Das bisherige Blatt bleibt, außer o.blattWechsel (Dialog „Auf Blatt …“); Ringteilnehmer nehmen immer das übergebene Blatt (das gezeichnete). Zentralen sind nie fest. */
export function posSetzen(bild, id, p, o = {}) {
  const b = kopie(bild), k = b.knoten.find(x => x.id === id), q = posRaster(bild, id, p, o); if (!k || !q) return b;
  k.pos = { blatt: q.blatt, x: q.x, y: q.y }; return b;
}
/** Rasterpunkt, auf den posSetzen einen Knoten legen würde → { blatt, x, y, b, h } (b, h: Maß des Geräts), ohne das Bild zu kopieren oder zu
 *  ändern – für den Schatten beim Ziehen (P5.3). Zentrale, unbekannte Kennung oder keine Angabe → null */
export function posRaster(bild, id, p, o = {}) {
  const k = (bild?.knoten || []).find(x => x.id === id); if (!k || istZ(k) || !p) return null;
  const alt = Number.isInteger(k.pos?.blatt) && k.pos.blatt >= 0 ? k.pos.blatt : null, neuB = Number.isInteger(p.blatt) && p.blatt >= 0 ? p.blatt : null;
  const blatt = o.blattWechsel || alt == null || k.ring ? neuB ?? alt ?? 0 : alt, { b: w, h } = festMass(k);      // Ringteilnehmer wechseln das Blatt nie: es gilt das übergebene (gezeichnete) Blatt
  const runde = v => Math.round((Number(v) || 0) / RASTER) * RASTER, x0 = 48, y0 = 50, x1 = BLATT.b - 28, y1 = BLATT.h - 28;   // Innenrand des Zeichenrahmens
  const x = Math.max(Math.ceil(x0 / RASTER) * RASTER, Math.min(Math.floor((x1 - w) / RASTER) * RASTER, runde(p.x)));
  let y = Math.max(Math.ceil(y0 / RASTER) * RASTER, Math.min(Math.floor((y1 - h) / RASTER) * RASTER, runde(p.y)));
  if (x + w > SCHRIFT.x0 && y + h > SCHRIFT.y0 - 4) y = Math.floor((SCHRIFT.y0 - 6 - h) / RASTER) * RASTER;   // nicht ins Schriftfeld
  return { blatt, x, y, b: w, h };
}
export function posWeg(bild, id) { const b = kopie(bild), k = b.knoten.find(x => x.id === id); if (k) delete k.pos; return b; }
/** Alle festen Positionen eines Blatts aufheben (ohne Angabe: aller Blätter) */
export function posAlleWeg(bild, blatt) { const b = kopie(bild); for (const k of b.knoten) if (k.pos && (blatt == null || k.pos.blatt === blatt)) delete k.pos; return b; }
// K2.2: Feste Positionen stehen je Gerät in eigenen Feldern des Dokuments (bpos_<id>), damit zwei Geräte verschiedene Geräte verschieben können,
// ohne dass eine Fassung des ganzen Bilds die andere verdrängt. Wert { blatt, x, y } oder null (= wieder automatisch). Ohne Feld gilt pos im Bild
// (Dokumente vor K2.2).
const fnv8 = s => { let h = 0x811c9dc5; for (const c of new TextEncoder().encode(String(s))) h = Math.imul(h ^ c, 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
/** Feldname der festen Position eines Geräts (FELD_OK, höchstens 40 Zeichen, eindeutig auch bei ersetzten Zeichen oder Kürzung) */
export function bposFeld(id) {
  const s = String(id), rein = s.replace(/[^A-Za-z0-9_]/g, '_');
  return rein === s && s.length <= 35 ? 'bpos_' + s : 'bpos_' + rein.slice(0, 26) + '_' + fnv8(s);
}
const posGueltig = p => !!p && typeof p === 'object' && Number.isInteger(p.blatt) && p.blatt >= 0 && Number.isFinite(p.x) && Number.isFinite(p.y);
/** Bild mit den Positionen aus den Feldern bpos_* des Dokuments d (Feld vor pos im Bild; null = automatisch; ungültig oder fehlend = Bild) */
export function posAusFeldern(bild, d) {
  const b = kopie(bild);
  for (const k of b.knoten || []) {
    const f = bposFeld(k.id); if (!d || !(f in d)) continue;
    const v = d[f];
    if (v === null) delete k.pos; else if (posGueltig(v)) k.pos = { blatt: v.blatt, x: v.x, y: v.y };
  }
  return b;
}
/** Felder für geänderte Positionen zwischen zwei Fassungen desselben Bilds → { bpos_<id>: {blatt,x,y} | null } (nur Geräte, deren pos sich änderte) */
export function posFelder(alt, neu) {
  const vor = new Map((alt?.knoten || []).map(k => [k.id, k.pos || null])), out = {};
  for (const k of neu?.knoten || []) {
    const p = k.pos ? { blatt: k.pos.blatt, x: k.pos.x, y: k.pos.y } : null, v = vor.get(k.id) || null;
    if (JSON.stringify(p) !== JSON.stringify(v ? { blatt: v.blatt, x: v.x, y: v.y } : null)) out[bposFeld(k.id)] = p;
  }
  return out;
}
const hatPos = k => !!k && !istZ(k) && k.pos && Number.isFinite(k.pos.x) && Number.isFinite(k.pos.y) && Number.isInteger(k.pos.blatt) && k.pos.blatt >= 0;
export const symbolTauschen = (bild, id, typ) => { const b = kopie(bild); const k = b.knoten.find(x => x.id === id); if (k) k.symbol = typ; return b; };
/** Knoten entfernen. Ringteilnehmer: der Ring bleibt geschlossen (Vorgänger → Nachfolger, die abgehende Leitung bleibt mit ihren Angaben). Gerät mit
 *  Untergeräten: deren Kabel gehen an das übergeordnete Gerät. Zentralen nur, wenn nichts daran hängt und eine andere bleibt. */
export function knotenWeg(bild, id) {
  const b = kopie(bild), k = b.knoten.find(x => x.id === id); if (!k || (k.rolle === 'zentrale' && !zentraleEntfernbar(b, id))) return b;
  if (!k.ring && k.rolle !== 'zentrale') { const el = baum(b).eltern.get(id); if (el) { for (const q of b.kanten) if (!q.ring && (q.von === id) !== (q.nach === id) && q.von !== el && q.nach !== el) { if (q.von === id) q.von = el; else q.nach = el; } } }   // Kabel der Untergeräte an das übergeordnete Gerät
  const r = k.ring && (b.ringe || []).find(x => x.teilnehmer.includes(id));
  if (r) {
    const ein = b.kanten.find(x => x.ring === r.id && x.nach === id), aus = b.kanten.find(x => x.ring === r.id && x.von === id);
    r.teilnehmer = r.teilnehmer.filter(x => x !== id);
    if (ein && aus) { aus.von = ein.von; b.kanten = b.kanten.filter(x => x !== ein); if (!r.teilnehmer.length) b.kanten = b.kanten.filter(x => x !== aus); }
  }
  b.knoten = b.knoten.filter(x => x.id !== id); b.kanten = b.kanten.filter(x => x.von !== id && x.nach !== id); return b;
}
// ---------------------------------------------------------------- Einlesen aus BuildWatch
const DATEI_SYMBOL = { GAS: 'GWG' };   // GAS ist hier der Meldertyp „Gasmelder“ der Brandmeldeanlage
const DATEI_FORMAT = 'buildwatch-blockschaltbild', DATEI_ROLLEN = ['zentrale', 'melder', 'signalgeber', 'modul', 'steuerung', 'bedienteil', 'standard', 'versorgung', 'zusatz'];
/** Bild aus der Strangschema-Datei von BuildWatch. Übernommen werden nur bekannte Angaben; Verweise ins Leere sind ein Fehler. */
export function bildAusDatei(x) {
  const falsch = t => { throw new Error(t); };
  if (x?.format !== DATEI_FORMAT || !x.bild) falsch('Das ist keine Blockschaltbild-Datei aus BuildWatch.');
  if (x.version !== 1) falsch(`Die Datei hat das Format ${x.version}, dieses Programm liest Format 1.`);
  const B = x.bild, s = (v, n = 60) => String(v ?? '').trim().slice(0, n), kennung = v => /^[A-Za-z0-9_|.-]{1,40}$/.test(String(v)) ? String(v) : falsch('Die Datei enthält eine ungültige Kennung.');
  const reihe = v => Array.isArray(v) && v.length <= 5000 && v.every(e => e != null) ? v : falsch('Die Datei ist unvollständig.');
  const mit = (o, k, v) => { if (v !== '' && v != null) o[k] = v; return o; };
  const knoten = reihe(B.knoten).map(k => {
    const o = { id: kennung(k.id), name: s(k.name, 120), rolle: DATEI_ROLLEN.includes(k.rolle) ? k.rolle : 'zusatz' };
    for (const [f, n] of [['typ', 60], ['adresse', 20], ['symbol', 6], ['zusatz', 60], ['abschnitt', 40], ['nr', 12], ['info', 500]]) mit(o, f, s(k[f], n));
    if (o.symbol) o.symbol = DATEI_SYMBOL[o.symbol] || o.symbol;
    if (Object.hasOwn(ZARTEN, k.zart)) o.zart = k.zart;
    if (k.ring) o.ring = kennung(k.ring); if (k.netzAn) o.netzAn = kennung(k.netzAn);
    if (k.ports) o.ports = reihe(k.ports).filter(p => p?.art === 'ein' || p?.art === 'aus').map(p => ({ art: p.art, text: s(p.text) }));
    return o; });
  const kanten = reihe(B.kanten).map(k => ({ id: kennung(k.id), von: kennung(k.von), nach: kennung(k.nach), kabel: s(k.kabel), text: s(k.text), linie: Object.hasOwn(LINIEN, k.linie) ? k.linie : 'durchgehend', farbe: Object.hasOwn(FARBEN, k.farbe) ? k.farbe : '', art: s(k.art, 20) || 'zusatz', ...(k.ring ? { ring: kennung(k.ring) } : {}), ...(k.rueck ? { rueck: true } : {}) }));
  const ringe = reihe(B.ringe).map(r => ({ id: kennung(r.id), name: `${ringWort(r)} ${s(r.nr, 12)}`, nr: s(r.nr, 12), zentrale: kennung(r.zentrale), sicher: true, ...(r.offen ? { offen: true } : {}), teilnehmer: reihe(r.teilnehmer).map(kennung) }));
  const K = new Map(knoten.map(k => [k.id, k])), R = new Set(ringe.map(r => r.id)), T = ringe.flatMap(r => r.teilnehmer);
  if (K.size !== knoten.length || new Set(kanten.map(k => k.id)).size !== kanten.length || R.size !== ringe.length || new Set(T).size !== T.length) falsch('Die Datei enthält doppelte Kennungen.');
  if (!knoten.some(istZ)) falsch('Die Datei enthält keine Zentrale.');
  if (kanten.some(k => !K.has(k.von) || !K.has(k.nach) || (k.ring && !R.has(k.ring))) || ringe.some(r => K.get(r.zentrale)?.rolle !== 'zentrale' || !r.teilnehmer.length || r.teilnehmer.some(t => K.get(t)?.ring !== r.id)) || knoten.some(k => (k.ring && !T.includes(k.id)) || (k.netzAn && !K.has(k.netzAn)))
    || ringe.some(r => { const L = kanten.filter(k => k.ring === r.id), vor = new Map(L.filter(k => !k.rueck).map(k => [k.nach, k.von])); return r.teilnehmer.some((t, i) => vor.get(t) !== (r.teilnehmer[i - 1] ?? r.zentrale)) || L.some(k => k.rueck) === !!r.offen; })) falsch('Die Verbindungen in der Datei passen nicht zusammen.');
  return { titel: s(B.titel, 80) || 'Blockschaltbild', form: 2, ...(B.teil === 'ringe' || B.teil === 'allgemein' ? { teil: B.teil } : {}), knoten, kanten, ringe, unsicher: false, ...(B.schrift?.anlage ? { schrift: { anlage: s(B.schrift.anlage, 200) } } : {}) };
}
// ---------------------------------------------------------------- weitere Arten (G1, G2)
/** Liste 12.12.2026: zwei Dokumente statt eines – „Zentrale/Peripherie“ (Blätter Allgemein) und „Ringe“ (Ringblätter). Ohne teil (alte Bilder): beides. */
export const TEIL_TITEL = { allgemein: 'Blockschaltbild Zentrale/Peripherie', ringe: 'Blockschaltbild Ringe' };
export function bildTeil(bild, teil) { const b = kopie(bildUmstellen(bild)); b.teil = teil; b.titel = teil === 'ringe' && (b.ringe || []).length && b.ringe.every(r => r.wort === 'Linie') ? 'Blockschaltbild Lautsprecherlinien' : TEIL_TITEL[teil] || b.titel; return b; }
export const ringKnoten = (t, rk) => ({ name: t.ort || '', rolle: t.rolle, typ: t.typ, adresse: t.adresse, mg: t.mg, nr: t.nr, ring: rk, ...(t.info ? { info: t.info } : {}), ...(t.stapel ? { stapel: t.stapel.map(x => ({ rolle: x.rolle, typ: x.typ, adresse: x.adresse, mg: x.mg, nr: x.nr })) } : {}) });
/** Ringleitung eines Rings neu ziehen (Zentrale → Teilnehmer in Reihenfolge → Zentrale). Die Angaben eines Kabels (Typ, Farbe, Linie, Kommentar)
 *  gehören zum Teilnehmer, an dem es ankommt, und bleiben bei ihm; neue Abschnitte bekommen die Angaben des Rings. */
function ringLeitungNeu(b, ring, altKanten, frisch) {
  const AK = altKanten.filter(k => k.ring === ring.id), nachAlt = new Map(AK.filter(k => !k.rueck).map(k => [k.nach, k])), rueckAlt = AK.find(k => k.rueck), v0 = AK[0] || {};
  const vorlage = { kabel: v0.kabel ?? (ring.wort ? '' : KABEL.ring), linie: v0.linie ?? 'gestrichelt', farbe: v0.farbe ?? '' }, an = x => x ? { kabel: x.kabel, linie: x.linie, farbe: x.farbe, text: x.text || '' } : { ...vorlage, text: '' };
  b.kanten = b.kanten.filter(k => k.ring !== ring.id); let vor = ring.zentrale;
  for (const id of ring.teilnehmer) { b.kanten.push({ id: frisch('k'), von: vor, nach: id, ...an(nachAlt.get(id)), art: 'ring', ring: ring.id }); vor = id; }
  if (ring.teilnehmer.length && !ring.offen) b.kanten.push({ id: frisch('k'), von: vor, nach: ring.zentrale, ...an(rueckAlt), art: 'ring', ring: ring.id, rueck: true });
}
const frischFuer = b => { const V = new Set([...b.knoten, ...b.kanten].map(x => x.id)); let n = 0; return p => { let id; do id = p + 'n' + (++n).toString(36); while (V.has(id)); V.add(id); return id; }; };
/** Ringdaten neu einlesen (erneuter Import bzw. geänderte Ringliste): Verlauf und Teilnehmer der Ringe kommen neu aus der Ringliste; was am Bild von
 *  Hand geändert wurde, bleibt (Symbol, Bezeichnung, Abschnitt, Ein-/Ausgänge je Teilnehmer; Zentrale, Nummer und Kabel je Ring). Alles außerhalb
 *  der Ringe bleibt unberührt. → { bild, neu, weg } (Zahl neuer und entfallener Teilnehmer) */
export function ringeNeuEinlesen(bild, teilnehmer, netz) {
  const alt = kopie(bildUmstellen(bild)), R = ringlisteBilden(teilnehmer), frisch = frischFuer(alt);
  const key = k => [k.ring, k.rolle, k.adresse ?? '', k.mg ?? '', k.nr ?? ''].join('\u0001'), altK = new Map();
  for (const k of alt.knoten) if (k.ring && !altK.has(key(k))) altK.set(key(k), k);
  const b = { ...alt, knoten: alt.knoten.filter(k => !k.ring), kanten: alt.kanten.filter(k => !k.ring), ringe: [] }, Z = b.knoten.filter(k => k.rolle === 'zentrale'), benutzt = new Set(), ZR0 = Z.filter(z => zartId(z) === zartId(Z[0]));   // Ringe gehören zu Zentralen der Anlage, nicht zu ergänzten anderer Art
  let neu = 0;
  for (const rk of Object.keys(R).sort(zNum)) {
    const L = R[rk], [znr, rnr] = rk.split('|'), ar = (alt.ringe || []).find(r => r.id === rk);
    let zen = ar?.zentrale && Z.some(z => z.id === ar.zentrale) ? ar.zentrale : (ZR0.find(z => z.nr != null && String(z.nr) === znr) || (ar ? null : Z.length === 1 && Z[0].nr == null ? Z[0] : null) || {}).id;
    if (!zen) { const zn = { id: frisch('BMZ_'), name: Z[0]?.name || 'Brandmelderzentrale', rolle: 'zentrale', nr: znr, ...(Z[0]?.zart ? { zart: Z[0].zart } : {}) }; b.knoten.splice(Z.length ? b.knoten.indexOf(Z[Z.length - 1]) + 1 : 0, 0, zn); Z.push(zn); ZR0.push(zn); zen = zn.id; }
    const linie = L.some(x => x.offen), ring = { id: rk, name: ar?.name || `${linie ? 'Linie' : 'Ring'} ${rnr}`, nr: ar?.nr ?? rnr, zentrale: zen, sicher: L.every(x => x.topologieSicher), ...(ar?.offen || linie ? { offen: true } : {}), ...(ar?.wort || linie ? { wort: ar?.wort || 'Linie' } : {}), teilnehmer: [] };
    for (const t of L) {
      const kn = ringKnoten(t, rk), a0 = altK.get(key(kn)), wieder = a0 && !benutzt.has(a0.id);
      if (wieder) { benutzt.add(a0.id); for (const f of ['symbol', 'abschnitt', 'ports']) if (a0[f] !== undefined) kn[f] = a0[f]; if (a0.name) kn.name = a0.name; } else neu++;
      const id = wieder ? a0.id : frisch('t'); b.knoten.push({ id, ...kn }); ring.teilnehmer.push(id);
    }
    b.ringe.push(ring); ringLeitungNeu(b, ring, alt.kanten, frisch);
  }
  if (Array.isArray(netz)) {   // Netzteile an Modulen abgleichen: fehlende ergänzen, entfallene (Eintrag oder Verweis weg) entfernen; übrige Knoten bleiben, wie sie sind
    const tnId = new Map(), FELD = tnFelder(teilnehmer); for (const r of b.ringe) { const fd = FELD.get(r.id); for (const id of r.teilnehmer) { const k = b.knoten.find(q => q.id === id); for (const x of k?.stapel || [k]) if (x) tnId.set(modulRef(fd, x.adresse), id); } }
    const soll = []; for (const n of netz) { const an = n?.modul && tnId.get(String(n.modul)); if (an) soll.push({ an, name: n.ort || 'Netzteil', typ: [n.hersteller, n.typ].filter(Boolean).join(' '), netzId: n.id ? String(n.id) : '' }); }
    // Wiedererkennen (E6): zuerst über die Id des Eintrags (netzId, Umbenennen von Hand oder des Orts schadet nicht), Knoten ohne netzId (aus E5) über Modul und Name
    const rest = [...soll], behalten = new Set(), nimm = (k, i) => { const q = rest.splice(i, 1)[0]; behalten.add(k.id); if (q.netzId && !k.netzId) k.netzId = q.netzId; };
    for (const k of b.knoten) if (k.netzAn && k.netzId) { const i = rest.findIndex(q => q.an === k.netzAn && q.netzId === k.netzId); if (i >= 0) nimm(k, i); }
    for (const k of b.knoten) if (k.netzAn && !k.netzId) { const i = rest.findIndex(q => q.an === k.netzAn && q.name === k.name); if (i >= 0) nimm(k, i); }
    b.knoten = b.knoten.filter(k => !k.netzAn || behalten.has(k.id));
    for (const q of rest) { const id = frisch('n'); b.knoten.push({ id, name: q.name, rolle: 'versorgung', typ: q.typ, netzAn: q.an, ...(q.netzId ? { netzId: q.netzId } : {}) }); b.kanten.push({ id: frisch('k'), von: id, nach: q.an, kabel: KABEL.bus, text: '24 V', linie: 'durchgehend', farbe: '', art: 'versorgung' }); }
  }
  const da = new Set(b.knoten.map(k => k.id)); b.knoten = b.knoten.filter(k => !k.netzAn || da.has(k.netzAn));   // Netzteil eines entfallenen Moduls entfällt mit seiner Kante
  const da2 = new Set(b.knoten.map(k => k.id)); b.kanten = b.kanten.filter(k => k.ring || (da2.has(k.von) && da2.has(k.nach)));
  b.unsicher = b.ringe.some(r => !r.sicher);
  return { bild: posUebernehmen(alt, b), neu, weg: alt.knoten.filter(k => k.ring && !benutzt.has(k.id)).length };
}
/** Feste Positionen (knoten.pos) des alten Bilds auf das neu erzeugte übertragen (P5.2). Zugeordnet wird über stabile Schlüssel statt über die Knoten-Id:
 *  Ringteilnehmer über den Modulschlüssel modulRef(tnFeld(Zentrale, Ring), Adresse), Netzteile über netzId, übrige Geräte über die Id.
 *  Knoten, die es neu nicht mehr gibt, verlieren ihre Position; die Eingabe bleibt unverändert. → Kopie von neuBild */
export function posUebernehmen(altBild, neuBild) {
  const neu = kopie(neuBild); if (!altBild || !Array.isArray(altBild.knoten) || !neu || !Array.isArray(neu.knoten)) return neu;
  // Feldname je Ring wie tnFelder (Trennung an der ersten „|“, bei gleichem Namen Zusatz _2, _3): eine Zuordnung für alte und neue Ringe zusammen,
  // damit z. B. Zentrale „1-A“ und „1A“ nicht auf denselben Schlüssel fallen (Minor aus der Prüfung von P5.2)
  const RK = [...new Set([altBild, neu].flatMap(b => [...(b.ringe || []).map(r => r.id), ...b.knoten.map(k => k.ring)]).filter(r => r != null && r !== '').map(String))];
  const FELD = tnFelder(RK.map(r => { const i = r.indexOf('|'); return i < 0 ? { zentrale: r, ring: '' } : { zentrale: r.slice(0, i), ring: r.slice(i + 1) }; }));
  const feldVon = r => { const i = r.indexOf('|'); return FELD.get(i < 0 ? `${r}|` : r); };
  const schluessel = k => {
    if (k.netzAn && k.netzId) return [`netz:${k.netzId}`];
    if (k.ring) { const feld = feldVon(String(k.ring)), ad = [k.adresse, ...(k.stapel || []).map(x => x.adresse)].filter(x => x != null && x !== ''); if (ad.length) return ad.map(a => modulRef(feld, a)); }
    return [`id:${k.id}`];
  };
  const alt = new Map(); for (const k of altBild.knoten) if (hatPos(k)) for (const s of schluessel(k)) if (!alt.has(s)) alt.set(s, k.pos);
  for (const k of neu.knoten) { delete k.pos; if (istZ(k)) continue; for (const s of schluessel(k)) { const p = alt.get(s); if (p) { k.pos = { blatt: p.blatt, x: p.x, y: p.y }; break; } } }
  return neu;
}
/** Ringteilnehmer um eine Stelle früher (-1) oder später (+1) im Ring; am Anfang bzw. Ende bleibt er stehen */
export function ringSchieben(bild, id, d) {
  const b = kopie(bildUmstellen(bild)), r = (b.ringe || []).find(x => x.teilnehmer.includes(id)); if (!r) return b;
  const i = r.teilnehmer.indexOf(id), j = i + (d < 0 ? -1 : 1); if (j < 0 || j >= r.teilnehmer.length) return b;
  [r.teilnehmer[i], r.teilnehmer[j]] = [r.teilnehmer[j], r.teilnehmer[i]];
  ringLeitungNeu(b, r, kopie(b.kanten), frischFuer(b)); return b;
}
/** Teilnehmer eines Rings in ihrer Reihenfolge, für die Teilnehmerliste (Liste 13.12.2026): Pos. 1…n, Angaben des Geräts und das Kabel, das bei ihm ankommt */
export function ringTeilnehmer(bild, ringId) {
  const r = (bild.ringe || []).find(x => x.id === ringId); if (!r) return [];
  const K = new Map(bild.knoten.map(k => [k.id, k])), ein = new Map((bild.kanten || []).filter(k => k.ring === ringId && !k.rueck).map(k => [k.nach, k]));
  return (r.teilnehmer || []).filter(id => K.has(id)).map((id, i) => { const k = K.get(id), e = ein.get(id) || {};
    return { id, pos: i + 1, symbol: k.symbol || '', typ: k.typ || '', rolle: k.rolle || '', mg: k.mg, nr: k.nr, adresse: k.adresse ?? '', name: k.name || '', abschnitt: k.abschnitt || '', kabel: e.kabel || '', kante: e.id || '', ports: k.ports || [], stapel: k.stapel || null }; });
}
/** Ringteilnehmer an die Position pos (1…n, begrenzt) setzen; die Ringleitung folgt, das Kabel bis zum Teilnehmer wandert mit */
export function ringPosition(bild, id, pos) {
  const b = kopie(bildUmstellen(bild)), r = (b.ringe || []).find(x => x.teilnehmer.includes(id)), n = Math.round(Number(pos)); if (!r || !Number.isFinite(n)) return b;
  const i = r.teilnehmer.indexOf(id), j = Math.max(0, Math.min(r.teilnehmer.length - 1, n - 1)); if (i === j) return b;
  r.teilnehmer.splice(i, 1); r.teilnehmer.splice(j, 0, id);
  ringLeitungNeu(b, r, kopie(b.kanten), frischFuer(b)); return b;
}
/** Zentralen [{ id, name, nr?, zart? }] mit Verbindungen; o.uv === false: ohne Unterverteilung je Zentrale. Weiter geht es im Klick-Editor (＋ Zentrale, ＋ Gerät, ＋ Kabel) */
export function netzwerkBild(zentralen, links, o = {}) {
  const knoten = [], kanten = [];
  for (const z of zentralen || []) { knoten.push({ id: z.id, name: z.name || z.id, rolle: 'zentrale', ...(z.nr ? { nr: String(z.nr) } : {}), ...(z.zart && z.zart !== 'BMA' ? { zart: z.zart } : {}) });
    if (o.uv !== false) { knoten.push({ id: 'NETZ_' + z.id, name: 'UV', rolle: 'versorgung' }); kanten.push({ id: 'kv' + z.id, von: 'NETZ_' + z.id, nach: z.id, kabel: KABEL.netz230, text: 'Zuleitung 230 V', art: 'versorgung' }); } }
  (links || []).forEach((l, i) => kanten.push({ id: 'kn' + i, von: l.von, nach: l.nach, kabel: l.kabel || 'LWL', farbe: l.farbe, text: l.text || '', art: 'netz' }));
  return { titel: 'Blockschaltbild Netzwerk', art: 'netzwerk', knoten, kanten, ringe: [] };
}
/** o.teile: FAT und/oder FBF (ohne Angabe beide), o.bus: weitere Bedienteile, o.zart/o.name: Zentrale */
export function bedienteileBild(o = {}) {
  const zart = o.zart || 'BMA', teile = o.teile || ['FAT', 'FBF'], kanten = [];
  const knoten = [{ id: 'BMZ', name: o.name || ZARTEN[zart].zentrale, rolle: 'zentrale', ...(zart === 'BMA' ? {} : { zart }) }, ...STANDARD.filter(([id]) => ['FAT', 'FBF'].includes(id) && teile.includes(id)).map(([id, name]) => ({ id, name, rolle: 'standard', typ: id }))];
  (o.bus || []).forEach((x, i) => knoten.push({ id: 'BT' + i, name: x.name || `Bedienteil ${i + 1}`, rolle: 'bedienteil', typ: x.typ || 'ABF' }));
  const kette = knoten.map(k => k.id);
  for (let i = 1; i < kette.length; i++) kanten.push({ id: 'kb' + i, von: kette[i - 1], nach: kette[i], kabel: o.kabel || KABEL.bus, text: i === 1 ? 'BUS' : '', art: 'bus' });
  if (o.ring && kette.length > 1) kanten.push({ id: 'kbr', von: kette[kette.length - 1], nach: 'BMZ', kabel: o.kabel || KABEL.bus, text: 'Ringrückführung', art: 'bus', rueck: true });
  return { titel: 'Blockschaltbild Bedienteile', art: 'bedienteile', knoten, kanten, ringe: [] };
}
// ---------------------------------------------------------------- Zeichnung in Blattform (SVG, A4 quer, 1 Einheit = 0,2 mm)
// Aufbau nach der Vorlage des Auftraggebers: Zeichenrahmen mit Feldeinteilung, Zentrale links, Geräte in Reihen, Schriftfeld unten rechts.
// Blatt „Allgemein“: Zentralen untereinander, rechts ihre Peripherie (mehrere Kabel je Verbindung). Ringblätter: die Zentrale des Rings und
// die Teilnehmer in Schlangenlinie; Ringe verschiedener Zentralen stehen nie auf demselben Blatt.
export const BLATT = { b: 1485, h: 1050 };
const SCHRIFT = { x0: 930, y0: 912 };   // linke obere Ecke des Schriftfelds (wie in schriftfeld())
const ZX = 64, ZB = 200, ZR = ZX + ZB, OBEN = 62, UNTEN = 1010, RX0 = 404, RP = 112, RN = 9, SY = 36, PX = 640, EINZUG = 150;
const farbeVon = k => (FARBEN[k.farbe] || FARBEN[''])[1];
/** Linienart eines Kabels; ohne Angabe: Ringleitung ohne Farbe gestrichelt, alles andere durchgehend (auch die Zuleitung) */
export const linieVon = k => LINIEN[k.linie] ? k.linie : k.art === 'ring' && !k.farbe ? 'gestrichelt' : 'durchgehend';
const kurz = (v, n) => { const t = String(v ?? ''); return t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t; };
const tx = (x, y, v, o = {}) => `<text x="${Math.round(x * 10) / 10}" y="${Math.round(y * 10) / 10}" font-size="${o.g || 9}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.f ? ` fill="${o.f}"` : ''}${o.w ? ' font-weight="700"' : ''}>${esc(v)}</text>`;
/** Text auf höchstens zwei Zeilen (Umbruch am Wortende, Rest gekürzt) */
export function zweiZeilen(v, n = 18) {
  const W = String(v ?? '').trim().split(/\s+/).filter(Boolean); if (!W.length) return [];
  let a = W.shift(); while (W.length && (a + ' ' + W[0]).length <= n) a += ' ' + W.shift();
  return W.length ? [kurz(a, n), kurz(W.join(' '), n)] : [kurz(a, n)];
}
const kabelZeilen = v => { const t = String(v ?? '').trim(), i = t.indexOf(' '); return !t ? [] : i < 0 ? [kurz(t, 16)] : [kurz(t.slice(0, i), 16), kurz(t.slice(i + 1), 16)]; };
const pfeil = (x, y, r) => { const [dx, dy] = { r: [1, 0], l: [-1, 0], o: [0, -1], u: [0, 1] }[r], a = 7, b = 3.2; return `<path d="M${x} ${y}L${x - dx * a - dy * b} ${y - dy * a - dx * b}L${x - dx * a + dy * b} ${y - dy * a + dx * b}z" fill="currentColor" stroke="none"/>`; };
/** Kabel als anklickbare Gruppe: sichtbare Linie und breite unsichtbare Trefferlinie */
function kabelSvg(k, d, texte = '', klasse = '') {
  const f = farbeVon(k);
  const tip = [k.kabel, k.text].filter(Boolean).join(' · ');
  return `<g class="kante${klasse ? ' ' + klasse : ''}" data-id="${esc(k.id)}" color="${f}">${tip ? `<title>${esc(tip)}</title>` : ''}<path class="treffer" d="${d}" fill="none" stroke="transparent" stroke-width="13" pointer-events="stroke"/><path class="sicht" d="${d}" fill="none" stroke="${f}" stroke-width="1.6"${linieVon(k) === 'gestrichelt' ? ' stroke-dasharray="7 4"' : ''}/>${texte}</g>`;
}
const ROLLENSYMBOL = { steuerung: 'STR', modul: 'ANS', bedienteil: 'ABF' };   // abgesetzte Bedienfelder mit dem BHE-Symbol ABF
const BOX = { standard: 'S', modul: 'M', steuerung: 'St', bedienteil: 'ABF', zusatz: '·', signalgeber: 'SG' };
/** Symbol-Kürzel eines Geräts: gewähltes Symbol, sonst aus Typ bzw. Rolle (Typen der Hersteller grob zugeordnet) */
export function symbolVon(k) {
  if (k.symbol) return k.symbol;
  const t = String(k.typ || '').toUpperCase();
  if (k.rolle === 'melder') return symbolFuer(k.typ) !== symbolFuer('?') && !BHE_NUR_GEWAEHLT.has(k.typ) ? k.typ : /MCP|DKM|HAND|HFM/.test(t) ? 'DKM' : /MTD|MULTI|O\/?T/.test(t) ? 'O/T' : /SSD|OSD|ORM|OPT|RAUCH/.test(t) ? 'ORM' : /WÄRME|THERM|TMM|^TD|^T$/.test(t) ? 'T' : '';
  if (k.rolle === 'lautsprecher') return 'LSP';
  if (k.rolle === 'signalgeber') return /BLITZ|OPTISCH|FLASH/i.test(t + ' ' + (k.name || '')) ? 'SO' : 'SA';
  if (k.typ && BHE_SVG[k.typ] && !BHE_KASTEN.has(k.typ) && !BHE_NUR_GEWAEHLT.has(k.typ)) return k.typ;      // Typ ist ein BHE-Kürzel mit eigenem Symbol (ABF, AT, NG …); Kasten-Kürzel bleiben beschriftete Kästen
  return k.rolle === 'standard' ? '' : ROLLENSYMBOL[k.rolle] || '';
}
/** Text im Kasten eines Geräts ohne Symbol (nie die interne Kennung eines hinzugefügten Geräts) */
const kastenText = k => kurz(k.rolle === 'melder' ? '?' : k.typ || (STANDARD.some(x => x[0] === k.id) ? k.id : '') || BOX[k.rolle] || '·', 5);
function symbolSvg(k, cx, cy) {
  const typ = symbolVon(k), unbekannt = symbolFuer('?');
  if (typ && symbolFuer(typ) !== unbekannt) return `<g transform="translate(${cx - SY / 2},${cy - SY / 2}) scale(1.5)" color="#111">${symbolFuer(typ)}</g>`;
  const t = kastenText(k);
  return `<rect x="${cx - SY / 2}" y="${cy - SY / 2 + 2}" width="${SY}" height="${SY - 4}" fill="#fff" stroke="#111" stroke-width="1.5"/>${tx(cx, cy + 4, t, { g: t.length > 3 ? 9 : 11, a: 'middle' })}`;
}
export const titelText = k => [[k.mg ? `MG ${k.mg}/${k.nr ?? ''}` : '', k.adresse ? `Adresse ${k.adresse}` : '', k.typ || '', k.name || '', ...(k.ports || []).map(p => `${p.art === 'ein' ? 'Eingang' : 'Ausgang'}: ${p.text}`)].filter(Boolean).join(' · '), k.info || ''].filter(Boolean).join('\n');
function rahmen() {
  const x0 = 28, y0 = 30, x1 = BLATT.b - 28, y1 = BLATT.h - 28, s = 20, bw = (x1 - x0 - s) / 9, bh = (y1 - y0 - s) / 6;
  let o = `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#fff" stroke="#111" stroke-width="2"/><path d="M${x0 + s} ${y0}V${y1}M${x0} ${y0 + s}H${x1}M${x0} ${y0}l${s} ${s}" fill="none" stroke="#111" stroke-width="1.2"/>`;
  for (let i = 0; i < 9; i++) o += `${i ? `<path d="M${x0 + s + i * bw} ${y0}v${s}" stroke="#111" stroke-width="1.2"/>` : ''}${tx(x0 + s + (i + .5) * bw, y0 + 15, 'ABCDEFGHI'[i], { g: 13, a: 'middle' })}`;
  for (let i = 0; i < 6; i++) o += `${i ? `<path d="M${x0} ${y0 + s + i * bh}h${s}" stroke="#111" stroke-width="1.2"/>` : ''}${tx(x0 + s / 2, y0 + s + (i + .5) * bh + 5, i + 1, { g: 13, a: 'middle' })}`;
  return o;
}
const zLabel = z => z.nr != null && String(z.nr) !== '' ? zKurz(z) : '';
function zentraleSvg(z, y, h, zusatzZeilen = []) {
  const x = ZX, m = x + ZB / 2, N = zweiZeilen(z.name || '', 24);
  let o = `<rect x="${x}" y="${y}" width="${ZB}" height="${h}" fill="#fff" stroke="#111" stroke-width="2.2"/><rect x="${x + 18}" y="${y + 16}" width="${ZB - 36}" height="150" fill="#fff" stroke="#111" stroke-width="1.6"/><rect x="${x + 34}" y="${y + 32}" width="${ZB - 68}" height="46" fill="#fff" stroke="#111" stroke-width="1.3"/>`;
  for (let i = 0; i < 4; i++) o += `<rect x="${x + 43 + i * 32}" y="${y + 104}" width="15" height="15" fill="#fff" stroke="#111" stroke-width="1.3"/>`;
  let ty = y + 196;
  if (!nenntArt(z)) { o += tx(m, ty, zartVon(z).anlage, { g: 14, a: 'middle' }); ty += 19; }
  for (const n of N) { o += tx(m, ty, n, { g: 14, a: 'middle' }); ty += 19; }
  if (z.zusatz) { ty += 8; for (const n of zweiZeilen(z.zusatz, 26)) { o += tx(m, ty, n, { g: 12, a: 'middle' }); ty += 16; } }
  if (zLabel(z)) { ty += 10; o += tx(m, ty, zLabel(z), { g: 15, a: 'middle', w: 1 }); ty += 22; }
  ty += 14; for (const n of zusatzZeilen) { if (ty > y + h - 8) break; o += tx(m, ty, n, { g: 14, a: 'middle' }); ty += 20; }
  return `<g class="zentrale" data-id="${esc(z.id)}"><title>${esc(z.name || '')} ${esc(zLabel(z))}</title>${o}</g>`;
}
/** Felder des Schriftfelds, im Editor änderbar (22.12.2026): [Schlüssel, Bezeichnung, Zeichen, die gezeichnet werden] */
export const SCHRIFTFELDER = [['datum', 'Erstellt: Datum', 10], ['name', 'Erstellt: Name', 12], ['aendDatum', 'Änderungen: Datum', 10], ['aendName', 'Änderungen: Name', 12], ['anlage', 'Bezeichnung, Zeile 1', 52], ['objektZeile', 'Bezeichnung, Zeile 2', 52],
  ['titel', 'Bezeichnung, Zeile 3 (dahinter steht der Name des Blatts)', 38], ['kunde', 'Kunde', 70], ['objekt', 'Objekt', 69], ['kundenNr', 'Kundennummer', 12], ['auftragsNr', 'Auftrag', 11], ['firma', 'Firma (ohne Firmenlogo)', 17]];
/** Vorgabe der Felder aus Kopfdaten des Dokuments (o.kopf), Bild und Firma */
export function schriftStandard(bild, o = {}) {
  const k = o.kopf || {}, z = (bild?.knoten || []).find(istZ);
  return { datum: o.datum || '', name: o.name || '', aendDatum: '', aendName: '', anlage: o.anlage || (z ? (nenntArt(z) ? z.name || '' : `${zartVon(z).anlage} ${z.name || ''}`.trim()) : ''), objektZeile: k.objekt || '', titel: bild?.titel || 'Blockschaltbild',
    kunde: [k.kunde, k.kundeAdresse].filter(Boolean).join(', '), objekt: [k.objekt, k.objektAdresse].filter(Boolean).join(', '), kundenNr: k.kundenNr || '', auftragsNr: k.auftragsNr || '', firma: o.firma || '' };
}
/** Schriftfeld ändern: gespeichert wird in bild.schrift nur, was von der Vorgabe abweicht (auch bewusst Geleertes) */
export function schriftSetzen(bild, werte, o = {}) {
  const b = kopie(bild), std = schriftStandard(b, o), S = {};
  for (const [f] of SCHRIFTFELDER) { const v = String(werte?.[f] ?? std[f]).trim().slice(0, 200); if (v !== String(std[f]).trim()) S[f] = v; }
  if (Object.keys(S).length) b.schrift = S; else delete b.schrift; return b;
}
function schriftfeld(w, titel, i, n) {
  const x0 = 930, y0 = 912, x1 = BLATT.b - 28, y1 = BLATT.h - 28, a = x0 + 110, c = x1 - 92, L = (d, b = 1) => `<path d="${d}" fill="none" stroke="#111" stroke-width="${b}"/>`;
  const max = Object.fromEntries(SCHRIFTFELDER.map(([k, , m]) => [k, m]));
  // je Feld eine Gruppe mit unsichtbarer Trefferfläche, damit auch leere Felder antippbar sind
  const feld = (k, x, y, b, h, inhalt) => `<g class="sf-feld" data-feld="${k}"><rect x="${x}" y="${y}" width="${b}" height="${h}" fill="transparent" stroke="none"/>${inhalt}</g>`;
  const klein = (k, x, y, h) => feld(k, x, y, 55, h, tx(x + 27, y + 13, kurz(w[k], max[k]), { g: 8.5, a: 'middle' }));
  const zeile = (k, y, v) => feld(k, a + 14, y0 + y - 13, c - a - 14, 17, tx(a + 18, y0 + y, kurz(v, 52), { g: 11.5 }));
  const daten = (k, y, vor) => feld(k, a, y0 + y - 13, c - a, 19, tx(a + 5, y0 + y, vor + kurz(w[k], max[k]), { g: 8 })), nummer = (k, y, vor) => feld(k, c, y0 + y - 13, x1 - c, 19, tx(c + 4, y0 + y, vor + kurz(w[k], max[k]), { g: 8 }));
  return `<g class="schriftfeld"><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#fff" stroke="#111" stroke-width="1.6"/>
${L(`M${a} ${y0}V${y1}M${c} ${y0}V${y1}M${x0} ${y0 + 18}H${a}M${x0} ${y0 + 34}H${a}M${x0} ${y0 + 52}H${a}M${x0} ${y0 + 68}H${a}M${x0 + 55} ${y0 + 18}V${y0 + 52}M${x0 + 55} ${y0 + 68}V${y1}M${a} ${y0 + 72}H${x1}M${a} ${y0 + 91}H${x1}M${c} ${y0 + 36}H${x1}M${c} ${y0 + 54}H${x1}`)}
${tx(x0 + 55, y0 + 13, 'Erstellt', { g: 8.5, a: 'middle' })}${tx(x0 + 27, y0 + 30, 'Datum', { g: 8, a: 'middle' })}${tx(x0 + 82, y0 + 30, 'Name', { g: 8, a: 'middle' })}${klein('datum', x0, y0 + 34, 18)}${klein('name', x0 + 55, y0 + 34, 18)}${tx(x0 + 55, y0 + 64, 'Änderungen', { g: 8, a: 'middle' })}${klein('aendDatum', x0, y0 + 68, y1 - y0 - 68)}${klein('aendName', x0 + 55, y0 + 68, y1 - y0 - 68)}
${tx(a + 5, y0 + 12, 'Bezeichnung:', { g: 8 })}${zeile('anlage', 29, w.anlage)}${zeile('objektZeile', 46, w.objektZeile)}${zeile('titel', 64, [w.titel, titel].filter(Boolean).join(' / '))}
${daten('kunde', 85, 'Kunde:  ')}${daten('objekt', 104, 'Objekt:  ')}
<!--bsb-logo-->${feld('firma', c, y0, x1 - c, 36, tx((c + x1) / 2, y0 + 22, kurz(w.firma, max.firma), { g: 9.5, a: 'middle', w: 1 }))}<!--/bsb-logo-->${tx(c + 4, y0 + 49, 'Blatt-Nr.:', { g: 8 })}${tx(x1 - 6, y0 + 49, `${i} / ${n}`, { g: 8.5, a: 'end', w: 1 })}${tx(c + 4, y0 + 67, 'Blattzahl:', { g: 8 })}${tx(x1 - 6, y0 + 67, n, { g: 8.5, a: 'end' })}${nummer('kundenNr', 85, 'Kd-Nr.: ')}${nummer('auftragsNr', 104, 'Auftrag: ')}</g>`;
}
/** Firmenlogo ins Schriftfeld eines Blatts setzen (statt des Firmennamens); nur Bilddaten als data:-Adresse, sonst bleibt das Blatt unverändert */
export function logoEinsetzen(svg, url) {
  const u = String(url || ''); if (!/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(u)) return svg;
  return String(svg).replace(/<!--bsb-logo-->[\s\S]*?<!--\/bsb-logo-->/g, `<image x="${BLATT.b - 28 - 89}" y="915" width="86" height="30" preserveAspectRatio="xMidYMid meet" href="${esc(u)}"/>`);
}
// ---- Blatt „Allgemein“: Peripherie je Zentrale als Baum (Tiefe 1 rechts der Zentrale, tiefere Geräte eingerückt darunter)
const istZ = k => k.rolle === 'zentrale';
function knotenMass(k, kabel, stiche = 0) {
  const zeilen = (k.ports || []).length + stiche;      // Ein-/Ausgänge und abgekürzte Kabel stehen als Zeilen rechts am Gerät
  if (k.rolle === 'versorgung') return { b: 0, h: Math.max(20, kabel * 16 + 4) };
  if (k.rolle === 'gruppe') return { b: 78, h: Math.max(34 * Math.max(1, (k.teile || []).length), kabel * 16 + 8, stiche * 16 + 6) };
  return { b: SY, h: Math.max(SY, kabel * 16 + 8, zeilen * 16 + 6) };
}
/** Abgekürztes Kabel (Rückmeldung 13.12.2026): kurzer Pfeil am Gerät mit Kabel, Kommentar und dem Namen des anderen Endes – statt einer geführten Leitung */
const stichSvg = (s, x, y, lang = 34, zeichen = 60) => kabelSvg(s.k, `M${x} ${y}H${x + lang}`, `${s.ein ? pfeil(x, y, 'l') : pfeil(x + lang, y, 'r')}${tx(x + lang + 6, y + 3, kurz(s.text, zeichen), { g: 8, f: farbeVon(s.k) })}`, 'stich');
function peripherieSvg(k, x, y, m, stiche = []) {
  const cy = y + m.h / 2; let o = '';
  if (k.rolle === 'versorgung') o = tx(x + 8, cy + 3, kurz(k.name || '', Math.max(6, Math.min(44, Math.floor((1440 - x) / 5.2)))), { g: 9.5 });
  else if (k.rolle === 'gruppe') {
    o = `<rect x="${x}" y="${y}" width="${m.b}" height="${m.h}" fill="#fff" stroke="#111" stroke-width="1.6"/>${tx(x + m.b / 2, y - 6, kurz(k.name || '', 20), { g: 11, a: 'middle', w: 1 })}`;
    (k.teile || []).forEach((t, i) => { const ty = y + i * 34, pm = /^pr(ü|ue)fmelder$/i.test(t);
      o += `<rect x="${x + 39}" y="${ty}" width="39" height="34" fill="#fff" stroke="#111" stroke-width="1.3"/>${pm ? `<g transform="translate(${x + 46.5},${ty + 5})" color="#111">${symbolFuer('NAM')}</g>${tx(x + m.b + 8, ty + 21, t, { g: 9.5 })}` : tx(x + 58.5, ty + 21, kurz(t, 6), { g: 10.5, a: 'middle' })}`; });
    const frei = [...Array(Math.ceil(m.h / 16)).keys()].map(i => y + 11 + i * 16).filter(py => !(k.teile || []).some((t, i) => /^pr(ü|ue)fmelder$/i.test(t) && Math.abs(py - (y + i * 34 + 18)) < 12));   // Zeilen neben dem Kasten, nicht auf „Prüfmelder“
    stiche.forEach((s, i) => { o += stichSvg(s, x + m.b, frei[i] ?? y + m.h + 11 + (i - frei.length) * 16, 34, Math.floor((1448 - x - m.b - 40) / 4.4)); });
  } else {
    const hatSym = symbolVon(k) && symbolFuer(symbolVon(k)) !== symbolFuer('?');
    o = (m.h > SY && !hatSym ? `<rect x="${x}" y="${y}" width="${m.b}" height="${m.h}" fill="#fff" stroke="#111" stroke-width="1.5"/>${tx(x + m.b / 2, cy + 4, kastenText(k), { g: 10.5, a: 'middle' })}` : symbolSvg(k, x + m.b / 2, cy));
    const P = k.ports || [], rx = x + m.b, zeilen = P.length + stiche.length, zeichen = Math.max(6, Math.min(60, Math.floor((1448 - rx - 40) / 4.7)));
    o += tx(zeilen ? x : rx + 10, zeilen ? y - 6 : cy + 3, kurz(k.name || '', Math.max(6, Math.min(44, Math.floor((1440 - rx) / 5.2)))), { g: 9.5 });   // Bezeichnung rechts neben dem Gerät (mit Zeilen rechts: darüber)
    P.forEach((p, i) => { const py = y + 11 + i * 16, aus = p.art === 'aus'; o += `<g class="port port-${aus ? 'aus' : 'ein'}" color="#111"><path d="M${rx} ${py}H${rx + 34}" stroke="#111" stroke-width="1.3" fill="none"/>${aus ? pfeil(rx + 34, py, 'r') : pfeil(rx, py, 'l')}${tx(rx + 40, py + 3, kurz(p.text, zeichen), { g: 8.5 })}</g>`; });
    stiche.forEach((s, i) => { o += stichSvg(s, rx, y + 11 + (P.length + i) * 16, 34, zeichen); });
  }
  return `<g class="geraet rolle-${esc(k.rolle)}" data-id="${esc(k.id)}"><title>${esc(titelText(k))}</title>${o}</g>`;
}
/** Blätter „Allgemein“. Regeln (Rückmeldung 13.12.2026): Leitungen kreuzen sich nicht, Schriften überlappen nicht. Zusätzliche Kabel (neben dem Baum
 *  Zentrale → Geräte) werden geführt, wenn das ohne Kreuzung und ohne überdeckte Schrift geht; sonst – und immer bei einem nicht näher bestimmten
 *  Anschluss (Unterverteilung, Netzwerk, Potentialausgleich) oder einem Ziel auf einem anderen Blatt – am Gerät mit Pfeil und Kommentar abgekürzt. */
function allgemeinBlaetter(bild) {
  const K = bild.kanten.filter(k => !k.ring), nach = id => bild.knoten.find(k => k.id === id), istV = id => nach(id)?.rolle === 'versorgung';
  const { eltern } = baum(bild), imBaum = k => eltern.get(k.von) === k.nach || eltern.get(k.nach) === k.von;
  const quer = K.filter(k => !imBaum(k) && nach(k.von) && nach(k.nach) && !nach(k.von).ring && !nach(k.nach).ring);
  const stich = new Set(quer.filter(k => istV(k.von) || istV(k.nach)).map(k => k.id));
  for (let runde = 0; ; runde++) {      // was sich nicht sauber führen lässt, wird abgekürzt; das ändert Höhen, deshalb neu setzen (endet: die Menge wächst nur)
    const r = allgemeinSetzen(bild, quer, stich);
    if (!r.abkuerzen.length || runde > quer.length) return r.blaetter;
    for (const id of r.abkuerzen) stich.add(id);
  }
}
function allgemeinSetzen(bild, quer, stich) {
  const Z = bild.knoten.filter(istZ), K = bild.kanten.filter(k => !k.ring), nach = id => bild.knoten.find(k => k.id === id), LUECKE = 30;
  const { eltern, kinder, tiefe } = baum(bild), paar = (a, b) => K.filter(k => (k.von === a && k.nach === b) || (k.von === b && k.nach === a));
  const ST = new Map(), stiche = id => ST.get(id) || [];      // abgekürzte Kabel je Gerät bzw. Zentrale (am nicht näher bestimmten Ende steht nichts)
  for (const k of quer) if (stich.has(k.id)) for (const [ich, o] of [[k.von, k.nach], [k.nach, k.von]]) if (nach(ich).rolle !== 'versorgung') (ST.get(ich) || ST.set(ich, []).get(ich)).push({ k, o, ein: k.nach === ich });
  // Geräte je Zentrale in Zeichenreihenfolge; Bänder über Folgeblätter fortsetzen, wenn der Platz nicht reicht (Review 11.12.2026)
  const blaetter = [], FL = []; let akt = null, y = OBEN;      // FL: feste Geräte (knoten.pos), nicht in den Reihen der Zeichenreihenfolge
  const blattVon = f => Math.min(f.pos.blatt, blaetter.length - 1);      // feste Geräte auf einem nicht vorhandenen Blatt kommen aufs letzte
  const sammle = id => { for (const c of kinder.get(id) || []) { const k = nach(c); if (hatPos(k) && !k.ring) { const kab = paar(c, eltern.get(c)); FL.push({ k, kab, m: knotenMass(k, kab.length, stiche(c).length), t: tiefe.get(c), pos: k.pos }); } sammle(c); } };
  for (const z of Z) sammle(z.id);      // feste Geräte aller Zentralen vorab: die Ausweichprüfung kennt auch die der folgenden Zentralen
  const neuesBlatt = () => { akt = { baender: [] }; blaetter.push(akt); y = OBEN; };
  for (const z of Z) {
    const rest = []; const lauf = id => { for (const c of kinder.get(id) || []) { const k = nach(c), kab = paar(c, eltern.get(c)), q = { k, kab, m: knotenMass(k, kab.length, stiche(c).length), t: tiefe.get(c) }; if (!(hatPos(k) && !k.ring)) rest.push(q); lauf(c); } }; lauf(z.id);
    for (let erst = true; ;) {
      if (!akt || UNTEN - y < 306) neuesBlatt();
      const band = { z, y, slots: [], fort: !erst }; let sy = y + 34;
      while (rest.length) { const q = rest[0], grenze = q.t === 1 && !(q.k.ports || []).length && !stiche(q.k.id).length ? UNTEN - 14 : 896;   // eingerückte Geräte, Module und Zeilen rechts nicht ins Schriftfeld
        for (let weiter = true; weiter;) { weiter = false; const qx = PX + (Math.min(q.t, 3) - 1) * EINZUG, qb = Math.max(q.m.b, SY);      // automatische Geräte rücken unter ein festes Gerät, das sie überdecken würde
          for (const f of FL) if (blattVon(f) === blaetter.indexOf(akt) && qx < f.pos.x + Math.max(f.m.b, SY) + 6 && qx + qb > f.pos.x - 6 && sy < f.pos.y + f.m.h + 6 && sy + q.m.h > f.pos.y - 6) { sy = f.pos.y + f.m.h + LUECKE; weiter = true; } }
        if (sy + q.m.h > grenze && (band.slots.length || y > OBEN)) break;
        band.slots.push({ ...q, y: sy }); sy += q.m.h + LUECKE; rest.shift(); }
      if (!band.slots.length && rest.length) { akt = null; continue; }    // hier passt nichts mehr: neues Blatt (dort wird mindestens ein Gerät gesetzt)
      band.ende = sy; band.h = Math.min(UNTEN - y, Math.max(306, sy - y - 4)); akt.baender.push(band); y += band.h + 15; erst = false;
      if (!rest.length) break;
      akt = null;
    }
    // unter den Geräten: abgekürzte Kabel der Zentrale (Verweise), dann ihre Ein-/Ausgänge – in eigenen Zeilen, nie auf den Leitungen der Geräte
    for (const [feld, n, zh] of [['verw', stiche(z.id).length, 15], ['ports', (z.ports || []).length, 16]]) { if (!n) continue;
      let bd = akt.baender.at(-1); const hoch = n * zh + 10;
      if (bd.ende + hoch > UNTEN - 14 && bd.slots.length) { neuesBlatt(); bd = { z, y, slots: [], fort: true, ende: y + 34, h: 306 }; akt.baender.push(bd); }
      bd[feld] = bd.ende; bd.ende += hoch; bd.h = Math.min(UNTEN - bd.y, Math.max(bd.h, bd.ende + 16 - bd.y)); y = bd.y + bd.h + 15; }
  }
  if (!blaetter.length) blaetter.push({ baender: [] });
  const lagen = blaetter.map((bl, bi) => { const pos = new Map(); for (const b of bl.baender) { pos.set(b.z.id, { x: ZX, y: b.y, b: ZB, h: b.h }); for (const q of b.slots) pos.set(q.k.id, { x: PX + (Math.min(q.t, 3) - 1) * EINZUG, y: q.y, b: q.m.b, h: q.m.h }); } for (const f of FL) if (blattVon(f) === bi) pos.set(f.k.id, { x: f.pos.x, y: f.pos.y, b: f.m.b, h: f.m.h }); return pos; });   // ab der vierten Ebene senkrecht untereinander (lange Ketten bleiben im Rahmen)
  const wo = new Map(); lagen.forEach((pos, i) => { for (const id of pos.keys()) if (!wo.has(id)) wo.set(id, i); });
  const kurzName = id => { const k = nach(id); return kurz(!k ? id : istZ(k) ? zLabel(k) || k.name || zartVon(k).kz : k.name || k.typ || k.id, 24); };
  const abkuerzen = [];
  const fertig = blaetter.map((bl, bi) => {
    const pos = lagen[bi]; let kab = '', ger = '';
    const stichText = s => [[s.k.kabel, s.k.text].filter(Boolean).join(' · '), `${s.ein ? 'von' : 'nach'} ${kurzName(s.o)}${wo.has(s.o) && wo.get(s.o) !== bi ? ` · Blatt-Nr. ${wo.get(s.o) + 1}` : ''}`].filter(Boolean).join(' · ');
    const mitText = id => stiche(id).map(s => ({ ...s, text: stichText(s) }));
    // Stränge unter einem Gerät: Kabel zu tieferen Zeilen laufen weiter links, damit sie die Leitungen der oberen Zeilen nicht kreuzen
    const bahn = new Map();
    for (const b of bl.baender) { const je = new Map(); for (const q of b.slots) { const el = eltern.get(q.k.id); if (q.t >= 2 && pos.get(el) && !(q.t >= 4 && pos.get(el).x === pos.get(q.k.id).x)) (je.get(el) || je.set(el, []).get(el)).push(q); }
      for (const L of je.values()) { let c = 0; for (const q of [...L].reverse()) { const n = q.kab.length; bahn.set(q.k.id, q.kab.map((k, j) => Math.min(2, c + n - 1 - j))); c += n - 1; } } }
    for (const b of bl.baender) {
      ger += zentraleSvg(b.z, b.y, b.h, b.fort ? ['(Fortsetzung)'] : []);
      if (b.verw != null) mitText(b.z.id).forEach((s, i) => { kab += stichSvg(s, ZR, b.verw + 8 + i * 15, 44, 70); });
      if (b.ports != null) ger += `<g class="zentrale-ports" data-id="${esc(b.z.id)}">${(b.z.ports || []).map((pt, i) => { const py = b.ports + 8 + i * 16, aus = pt.art === 'aus'; return `<g class="port port-${aus ? 'aus' : 'ein'}" color="#111"><path d="M${ZR} ${py}H${ZR + 44}" stroke="#111" stroke-width="1.3" fill="none"/>${aus ? pfeil(ZR + 44, py, 'r') : pfeil(ZR, py, 'l')}${tx(ZR + 52, py + 3, kurz(pt.text, 70), { g: 9 })}</g>`; }).join('')}</g>`;
      for (const q of b.slots) { const p = pos.get(q.k.id), el = eltern.get(q.k.id), e = pos.get(el), cy = p.y + p.h / 2, n = q.kab.length, B = bahn.get(q.k.id);
        ger += peripherieSvg(q.k, p.x, p.y, q.m, mitText(q.k.id));
        q.kab.forEach((k, j) => { const ky = cy + (j - (n - 1) / 2) * 16, lab = [k.kabel, k.text].filter(Boolean).join(' · '), f = farbeVon(k);
          if (q.t === 1) kab += kabelSvg(k, `M${ZR} ${ky}H${p.x}`, `${tx(ZR + 12, ky - 3.5, kurz(lab, 70), { g: 8, f })}${q.k.rolle === 'versorgung' ? (k.von === q.k.id ? pfeil(ZR, ky, 'l') : pfeil(p.x, ky, 'r')) : ''}`);
          else if (e && q.t >= 4 && e.x === p.x) { const vx = e.x + e.b / 2 + (j - (n - 1) / 2) * 8; kab += kabelSvg(k, `M${vx} ${e.y + e.h}V${p.y}`, j ? '' : tx(vx - 6 - (n - 1) * 4, (e.y + e.h + p.y) / 2 + 3, kurz(q.kab.map(x => x.kabel).filter(Boolean).join(' + '), 40), { g: 8, a: 'end', f })); }
          else if (e) { const vx = e.x + 12 + B[j] * 9, platz = Math.max(8, Math.floor((p.x - vx - 12) / 4.3));   // ein Kabel: Typ über, Kommentar unter der Leitung; mehrere: alles in einer Zeile über der Leitung
            kab += kabelSvg(k, `M${vx} ${e.y + e.h}V${ky}H${p.x}`, n === 1 ? tx(vx + 6, ky - 3.5, kurz(k.kabel || '', platz), { g: 8, f }) + zweiZeilen(k.text || '', Math.min(30, platz)).map((zl, zi) => tx(vx + 6, ky + 10 + zi * 9, zl, { g: 8, f })).join('') : tx(vx + 6, ky - 3.5, kurz(lab, platz), { g: 8, f })); }
          else kab += kabelSvg(k, `M${p.x - 84} ${ky}H${p.x}`, `${pfeil(p.x - 84, ky, 'l')}${tx(p.x - 92, ky + 3, kurz(`${kurzName(el)} · Blatt-Nr. ${(wo.get(el) ?? 0) + 1}${lab ? ' · ' + lab : ''}`, 70), { g: 8, a: 'end', f: '#111' })}`); });   // Elterngerät steht auf einem anderen Blatt
      }
    }
    // feste Geräte (Paket P5): genau an pos; Kabel zum Elterngerät rechtwinklig – senkrecht aus dem Anschlusspunkt, waagerecht, senkrecht hinein (Mitte der Ober- bzw. Unterkante)
    for (const f of FL) { if (blattVon(f) !== bi) continue;
      const p = pos.get(f.k.id), el = eltern.get(f.k.id), e = pos.get(el), n = f.kab.length;
      ger += peripherieSvg(f.k, p.x, p.y, f.m, mitText(f.k.id));
      f.kab.forEach((k, j) => { const lab = [k.kabel, k.text].filter(Boolean).join(' · '), fa = farbeVon(k), bx = p.x + p.b / 2 + (j - (n - 1) / 2) * 8;
        if (!e) { const ky = p.y + p.h / 2 + (j - (n - 1) / 2) * 16; kab += kabelSvg(k, `M${p.x - 84} ${ky}H${p.x}`, `${pfeil(p.x - 84, ky, 'l')}${tx(p.x - 92, ky + 3, kurz(`${kurzName(el)} · Blatt-Nr. ${(wo.get(el) ?? 0) + 1}${lab ? ' · ' + lab : ''}`, 70), { g: 8, a: 'end', f: '#111' })}`); return; }
        if (istZ(nach(el))) { const ay = Math.min(e.y + e.h - 8, e.y + 40 + j * 14), oben = p.y > ay + 8, by = oben ? p.y : p.y + p.h;
          kab += kabelSvg(k, `M${ZR} ${ay}H${bx}V${by}`, tx(ZR + 12, ay - 3.5, kurz(lab, 60), { g: 8, f: fa })); return; }
        const ax = e.x + e.b / 2 + (j - (n - 1) / 2) * 8, ab = e.y + e.h, oben = p.y >= ab + 12, by = oben ? p.y : p.y + p.h, ym = oben ? Math.round((ab + p.y) / 2) : Math.max(ab, p.y + p.h) + 14;
        kab += kabelSvg(k, `M${ax} ${ab}V${ym}H${bx}V${by}`, lab ? tx(bx + 6, oben ? p.y - 5 : p.y + p.h + 11, kurz(lab, 40), { g: 8, f: fa }) : ''); });
    }
    // übrige Verbindungen: geführt, wenn nichts gekreuzt und keine Schrift überdeckt wird – sonst abkürzen (nächste Runde)
    const kaesten = [...pos].map(([id, p]) => ({ id, k: [p.x, p.y, p.x + p.b, p.y + p.h] })).filter(x => x.k[2] > x.k[0]);
    const passt = (k, teil) => { const alt = blattKonflikte(kab + ger), neu = blattKonflikte(kab + ger + teil);
      if (neu.kreuzungen.length > alt.kreuzungen.length || neu.schriften.length > alt.schriften.length) return false;
      const S = pfadStrecken((teil.match(/class="sicht" d="([^"]*)"/) || [])[1]);
      return !S.some(q => kaesten.some(x => x.id !== k.von && x.id !== k.nach && q[0] < x.k[2] - 1 && Math.max(q[0], q[2]) > x.k[0] + 1 && Math.min(q[0], q[2]) < x.k[2] - 1 && Math.min(q[1], q[3]) < x.k[3] - 1 && Math.max(q[1], q[3]) > x.k[1] + 1)); };
    let zz = 0, qq = 0; const nZZ = quer.filter(k => !stich.has(k.id) && pos.get(k.von) && pos.get(k.nach) && istZ(nach(k.von)) && istZ(nach(k.nach))).length;
    for (const k of quer) { if (stich.has(k.id)) continue; const a = pos.get(k.von), b = pos.get(k.nach); if (!a && !b) continue;
      if (!a || !b) { if (wo.has(a ? k.nach : k.von)) abkuerzen.push(k.id); continue; }      // anderes Ende auf einem anderen Blatt
      const lab = [k.kabel, k.text].filter(Boolean).join(' · '), f = farbeVon(k), za = istZ(nach(k.von)), zb = istZ(nach(k.nach)); let teil;
      if (za && zb) { const [o, u] = a.y < b.y ? [a, b] : [b, a], xb = ZR + 16 + zz * 12, ya = o.y + o.h - 12 - zz * 6, yb = u.y + 14 + zz * 6;      // Zentrale – Zentrale: Klammern rechts ineinander, Beschriftungen untereinander rechts daneben
        teil = kabelSvg(k, `M${ZR} ${ya}H${xb}V${yb}H${ZR}`, tx(ZR + 16 + nZZ * 12, o.y + o.h - 2 + zz * 10, kurz(lab, 60), { g: 8, f })); }
      else if (!za && !zb) { const [o, u] = a.y < b.y ? [a, b] : [b, a], xb = Math.min(a.x, b.x) - 26 - qq * 12, yo = o.y + o.h - 5, yu = u.y + 5;   // Querverbindung zweier Geräte: Klammer links, vom unteren Rand des oberen zum oberen Rand des unteren Geräts (so bleibt die eigene Leitung des unteren Geräts frei)
        teil = kabelSvg(k, `M${o.x} ${yo}H${xb}V${yu}H${u.x}`, tx(xb - 5, (yo + yu) / 2 + 3, kurz(lab, 40), { g: 8, a: 'end', f })); }
      else { const g = za ? b : a, yu = g.y + g.h + 12;      // zusätzliches Kabel Gerät – Zentrale: unter dem Gerät zurück zur Zentrale
        teil = kabelSvg(k, `M${g.x + g.b / 2 + 8} ${g.y + g.h}V${yu}H${ZR}`, tx(ZR + 12, yu - 3.5, kurz(lab, 60), { g: 8, f })); }
      if (passt(k, teil)) { kab += teil; if (za && zb) zz++; else if (!za && !zb) qq++; } else abkuerzen.push(k.id);
    }
    const orte = {}; for (const [id, p] of pos) if (!istZ(nach(id) || {})) orte[id] = { x: p.x, y: p.y, b: p.b, h: p.h };   // P5.3: Ort je Gerät (obere linke Ecke wie knoten.pos) für das Ziehen im Editor
    return { art: 'allgemein', titel: bi ? `Allgemein ${bi + 1}` : 'Allgemein', zentralen: bl.baender.map(b => b.z.id), ringe: [], orte, inhalt: kab + ger };
  });
  return { blaetter: fertig, abkuerzen };
}
// ---- Ringblätter
/** Offene Linie (r.offen, z. B. Stich oder Bus ohne Rückleitung, Einlesen aus BuildWatch) heißt „Stich“, Lautsprecherlinie (wort) „Linie“, sonst „Ring“ */
export const ringWort = r => r?.wort === 'Linie' ? 'Linie' : r?.offen ? 'Stich' : 'Ring';
function ringTitel(R) { const G = new Map(); for (const r of R) { const w = ringWort(r); (G.get(w) || G.set(w, []).get(w)).push(r.nr != null ? String(r.nr) : String(r.id).split('|')[1] ?? ''); } return [...G].map(([w, n]) => `${w} ${n.join(', ')}`).join(', '); }
/** Höhe eines Ein-/Ausgangs am Ringteilnehmer (Kommentar auf bis zu zwei Zeilen) */
const portHoehe = p => 13 + Math.max(0, zweiZeilen(p.text, 24).length - 1) * 8;
const portsH = (k, aus) => (k?.ports || []).filter(p => (p.art === 'aus') === aus).reduce((h, p) => h + portHoehe(p), 0);
const portZeile = (p, x, py) => { const aus = p.art === 'aus'; return `<g class="port port-${aus ? 'aus' : 'ein'}" color="#111"><path d="M${x} ${py}H${x + 18}" stroke="#111" stroke-width="1.3" fill="none"/>${aus ? pfeil(x + 18, py, 'r') : pfeil(x, py, 'l')}${zweiZeilen(p.text, 24).map((zl, i) => tx(x + 23, py + 3 + i * 8, zl, { g: 7 })).join('')}</g>`; };
/** Ringteilnehmer: Melder nur mit MG/Nr. unter dem Symbol; andere Geräte zusätzlich mit Bezeichnung darüber. Eingänge über dem Symbol
 *  (Pfeil zum Gerät), Ausgänge darunter (Pfeil vom Gerät), je mit Kommentar. */
/** Netzteil(e) am Modul: kleiner Kasten unter der Adresse, Linie zum Modul (24 V) */
// Liste vom 15.12.2026 (P1.5, E5): die Leitung Netzteil → Modul ist anklickbar (g.netzkante mit data-kante) und öffnet im Editor den Kabeldialog;
// Farbe und Linie folgen der Kante. Bewusst nicht class="kante": blattKonflikte prüft diese kurze Stichleitung wie bisher nicht.
function netzteilSvg(N, cx, cy, kanten = []) {
  return N.map((n, i) => { const y = cy + SY / 2 + 24 + i * 22, x = cx + SY / 2 + 4, d = `M${cx + SY / 2} ${cy}H${x + 14}V${y}`, k = kanten.find(q => q.von === n.id && q.nach === n.netzAn);
    const ltg = k ? `<g class="netzkante" data-kante="${esc(k.id)}"><title>${esc(['Kabel Netzteil – Modul', k.kabel, k.text].filter(Boolean).join(' · '))}</title><path class="treffer" d="${d}" fill="none" stroke="transparent" stroke-width="11" pointer-events="stroke"/><path d="${d}" stroke="${farbeVon(k)}" stroke-width="1.3" fill="none"${linieVon(k) === 'gestrichelt' ? ' stroke-dasharray="7 4"' : ''}/></g>`
      : `<path d="${d}" stroke="#111" stroke-width="1.3" fill="none"/>`;
    return `${ltg}<g class="netzteil" data-id="${esc(n.id)}"><title>${esc(['Netzteil', n.name, n.typ].filter(Boolean).join(' · '))}</title><rect x="${x}" y="${y}" width="${58}" height="18" fill="#fff" stroke="#111" stroke-width="1.3"/>${tx(x + 29, y + 12.5, kurz(n.name || 'Netzteil', 14), { g: 7.5, a: 'middle' })}</g>`; }).join('');
}
function ringGeraetSvg(k, cx, cy) {
  const doppelt = k.mg != null && [`gruppe${k.mg}/${k.nr ?? ''}`, `mg${k.mg}/${k.nr ?? ''}`].includes(String(k.name || '').toLowerCase().replace(/\s+/g, ''));
  const P = k.ports || [], E = P.filter(p => p.art !== 'aus'), A = P.filter(p => p.art === 'aus'), hE = portsH(k, false), x = cx - SY / 2, st = (k.stapel || []).length > 1;
  const N = k.rolle === 'melder' || doppelt ? [] : zweiZeilen(k.name || '', 19);
  const lab = st ? k.stapel.map(q => q.mg ? `${q.mg}/${q.nr ?? ''}` : q.adresse || '').filter(Boolean).join(' + ') : k.mg ? `${k.mg}/${k.nr ?? ''}` : (k.adresse != null && k.adresse !== '' ? String(k.adresse) : '');
  let o = N.map((n, i) => tx(cx, cy - SY / 2 - 6 - (hE ? hE + 2 : 0) - (N.length - 1 - i) * 10, n, { g: 8.5, a: 'middle' })).join('') + symbolSvg(k, cx, cy) + (st ? tx(cx + SY / 2 + 2, cy - SY / 2 + 2, `+${k.stapel.length - 1}`, { g: 8, f: '#555' }) : '') + tx(cx, cy + SY / 2 + 14, kurz(lab, 18), { g: 11, a: 'middle' });
  if (E.length) { let py = cy - SY / 2 - hE + 4, teile = ''; const y0 = py; for (const p of E) { teile += portZeile(p, x, py); py += portHoehe(p); } o += `<path d="M${x} ${cy - SY / 2}V${y0}" stroke="#111" stroke-width="1.3" fill="none"/>${teile}`; }
  if (A.length) { let py = cy + SY / 2 + 24, teile = '', yl = py; for (const p of A) { teile += portZeile(p, x, py); yl = py; py += portHoehe(p); } o += `<path d="M${x} ${cy + SY / 2}V${yl}" stroke="#111" stroke-width="1.3" fill="none"/>${teile}`; }
  return `<g class="geraet rolle-${esc(k.rolle)}" data-id="${esc(k.id)}"><title>${esc(titelText(k))}</title>${o}</g>`;
}
const kabelLabel = (k, x, y, a = 'middle') => kabelZeilen(k.kabel).map((z, i) => tx(x, y + i * 8.5, z, { g: 7.5, a, f: farbeVon(k) })).join('');
const gleichesKabel = (a, b) => a && b && a.kabel === b.kabel && (a.farbe || '') === (b.farbe || '') && linieVon(a) === linieVon(b);
/** Vorgabe der Auswahlliste „Kabeltypen“ (Einstellungen › Kataloge › Auswahllisten › Blockschaltbild, Liste 13.12.2026) */
export const kabelListe = () => [...new Set([...Object.values(KABEL), 'J-Y(St)Y 4×2×0,8', 'JE-H(St)H 2×2×0,8', E30.kabel, 'JE-H(St)H 4×2×0,8 E30', 'NHXH-J 3×1,5 E30', 'LWL'])];
/** Verbindungen eines Rings, an denen der Kabeltyp steht (Liste 13.12.2026): die erste und jede, deren Kabel, Linie oder Farbe von der vorigen abweicht –
 *  über Reihen- und Blattumbrüche hinweg; die Rückleitung zur Zentrale zählt als letzte Verbindung. → Set der Kennungen */
export function kabelZeigen(bild, ringId) {
  const r = (bild.ringe || []).find(x => x.id === ringId), Z = new Set(); if (!r) return Z;
  const ein = new Map(); let rueck = null;
  for (const k of bild.kanten || []) if (k.ring === ringId) { if (k.rueck) rueck = k; else ein.set(k.nach, k); }
  let vor = null;
  for (const k of [...(r.teilnehmer || []).map(id => ein.get(id)).filter(Boolean), ...(rueck ? [rueck] : [])]) { if (!gleichesKabel(k, vor)) Z.add(k.id); vor = k; }
  return Z;
}
function ringBlaetter(bild) {
  const K = new Map(bild.knoten.map(k => [k.id, k])), ein = new Map(), rueck = new Map();
  for (const k of bild.kanten) if (k.ring) { if (k.rueck) rueck.set(k.ring, k); else ein.set(k.nach, k); }
  const blaetter = [], Z = bild.knoten.filter(istZ);
  for (const z of Z) {
    const R = (bild.ringe || []).filter(r => zentraleVon(bild, r.id) === z.id); let akt = null, y = OBEN;
    const neu = () => { akt = { z, teile: [] }; blaetter.push(akt); y = OBEN; };
    for (const r of R) {
      const ids = r.teilnehmer.filter(id => K.has(id)), reihen = [];
      for (const id of ids) { const a = String(K.get(id).abschnitt || '').trim(); let l = reihen.at(-1);   // neue Reihe: voll oder Abschnitt (z. B. Geschoss) beginnt
        if (!l || l.ids.length >= RN || (a && l.ids.length)) { l = { ids: [], abschnitt: '' }; reihen.push(l); } if (a && !l.ids.length) l.abschnitt = a; l.ids.push(id); }
      if (!reihen.length) reihen.push({ ids: [], abschnitt: '' });
      for (const l of reihen) { l.up = Math.max(0, ...l.ids.map(id => portsH(K.get(id), false))) + (l.abschnitt ? 18 : 0); l.h = 128 + l.up + Math.max(0, ...l.ids.map(id => portsH(K.get(id), true))) + (l.ids.some(id => bild.knoten.some(q => q.netzAn === id)) ? 28 : 0); }   // Platz für das Netzteil am Modul
      const ganz = reihen.reduce((a, l) => a + l.h, 0) + 30;
      if (!akt || (y > OBEN && y + ganz > 900)) neu();
      let teil = { r, reihen: [], erster: true, letzter: false, ab: 0 }, n = 0; akt.teile.push(teil);
      for (const l of reihen) { if (teil.reihen.length && y + l.h > 900) { neu(); teil = { r, reihen: [], erster: false, letzter: false, ab: n }; akt.teile.push(teil); } teil.reihen.push({ ...l, y }); y += l.h; n += l.ids.length; }
      teil.letzter = true; y += 30;
    }
  }
  return blaetter.map((bl, bi) => {
    let kab = '', ger = ''; const orte = {};   // P5.3: Ort je Teilnehmer (obere linke Ecke des Symbols wie knoten.pos)
    for (const t of bl.teile) {
      const r = t.r, rname = `${ringWort(r)} ${r.nr ?? String(r.id).split('|')[1] ?? r.name ?? ''}`, alle = bild.ringe.find(x => x.id === r.id).teilnehmer.filter(id => K.has(id));
      let vor = null, vorK = null, gi = t.ab, lr = true; const ZEIG = kabelZeigen(bild, r.id), lab = (k, ...p) => ZEIG.has(k.id) ? kabelLabel(k, ...p) : '';
      t.reihen.forEach((reihe, ri) => {
        lr = ri === 0 || reihe.abschnitt ? true : !lr;                    // Schlangenlinie; ein Abschnitt beginnt wieder links
        const cyR = reihe.y + 62 + reihe.up, cxVon = i => RX0 + (lr ? i : RN - 1 - i) * RP;
        if (reihe.abschnitt) ger += `<g class="abschnitt"><path d="M${ZR + 74} ${reihe.y + 6}H1440" stroke="#555" stroke-width="1" stroke-dasharray="2 4" fill="none"/>${tx(1440, reihe.y + 21, kurz(reihe.abschnitt, 40), { g: 12, a: 'end' })}</g>`;
        reihe.ids.forEach((id, i) => { const k = K.get(id), fest = hatPos(k),      /* Ringteilnehmer sind auf ihrem Ringblatt fest; pos.blatt gilt für sie nicht (die Blattzahl davor kann sich ändern) */ cx = fest ? k.pos.x + SY / 2 : cxVon(i), cy = fest ? k.pos.y + SY / 2 : cyR, e = ein.get(id), s = fest ? (vor && cx < vor.cx ? -1 : 1) : lr ? 1 : -1, xin = cx - s * SY / 2; orte[id] = { x: cx - SY / 2, y: cy - SY / 2, b: SY, h: SY }; ger += ringGeraetSvg(k, cx, cy) + netzteilSvg(bild.knoten.filter(q => q.netzAn === id), cx, cy, bild.kanten);
          const ef = e || { id: 'x' + id, kabel: '', art: 'ring', ring: r.id }, komm = ef.text ? kurz(ef.text, 22) : '', KZ = zweiZeilen(ef.text || '', 20), zeig = ZEIG.has(ef.id);
          if (fest || vor?.fest) {      // feste Position (Paket P5): rechtwinklig – waagerecht, senkrecht, waagerecht hinein; die Beschriftung steht am Ende der Leitung
            const ax = vor ? vor.cx + vor.s * SY / 2 : ZR, ay = vor ? vor.cy : cyR, xm = vor ? Math.round((ax + xin) / 2) : ZR + 20, xt = (xm + xin) / 2;
            kab += kabelSvg(ef, `M${ax} ${ay}H${xm}V${cy}H${xin}`, `${vor ? (zeig ? kabelLabel(ef, xt, cy + 11) : '') + KZ.map((zl, zi) => tx(xt, cy - 5 - (KZ.length - 1 - zi) * 8, zl, { g: 7, a: 'middle', f: farbeVon(ef) })).join('') : tx(ZR + 8, ay - 5, kurz([ef.kabel, ef.text].filter(Boolean).join(' · '), 30), { g: 7.5, f: farbeVon(ef) })}`); }
          else if (gi === 0) kab += kabelSvg(ef, `M${ZR} ${cy}H${xin}`, `${tx(ZR + 8, cy - 5, kurz([ef.kabel, ef.text].filter(Boolean).join(' · '), 30), { g: 7.5, f: farbeVon(ef) })}`);
          else if (!vor) kab += kabelSvg(ef, `M${ZR + 30} ${cy}H${xin}`, `${pfeil(ZR + 30, cy, 'l')}${tx(ZR + 30, cy - 6, `Blatt-Nr. ${bi + bild._ab}`, { g: 8.5, f: '#111' })}${lab(ef, ZR + 96, cy + 11)}${komm ? tx(ZR + 96, cy + 30, komm, { g: 7, a: 'middle', f: farbeVon(ef) }) : ''}`);
          else if (i === 0 && cx !== vor.cx) { const xo = vor.cx + vor.s * (SY / 2 + 26) + (vor.s > 0 ? 2.2 * vor.weit : 0), ym = reihe.y - 2, xl = cx - s * 58;   // Reihe endet nicht über dem Anfang der nächsten (Abschnitt): zwischen den Reihen zurückführen
            kab += kabelSvg(ef, `M${vor.cx + vor.s * SY / 2} ${vor.cy}H${xo}V${ym}H${xl}V${cy}H${xin}`, `${lab(ef, xl - s * 5, (ym + cy) / 2 - 2, s > 0 ? 'end' : 'start')}${komm ? tx(xl - s * 5, (ym + cy) / 2 + 16, komm, { g: 7, a: s > 0 ? 'end' : 'start', f: farbeVon(ef) }) : ''}`); }
          else if (i === 0) { const xt = vor.cx + (lr ? -58 : 58 + vor.weit); kab += kabelSvg(ef, `M${vor.cx + (lr ? -1 : 1) * SY / 2} ${vor.cy}H${xt}V${cy}H${xin}`, `${lab(ef, xt + (lr ? -5 : 5), (vor.cy + cy) / 2 - 2, lr ? 'end' : 'start')}${komm ? tx(xt + (lr ? -5 : 5), (vor.cy + cy) / 2 + 16, komm, { g: 7, a: lr ? 'end' : 'start', f: farbeVon(ef) }) : ''}`); }
          else kab += kabelSvg(ef, `M${vor.cx + s * SY / 2} ${cy}H${xin}`, `${zeig ? kabelLabel(ef, (vor.cx + cx) / 2, cy + 11) : ''}${KZ.map((zl, zi) => tx((vor.cx + cx) / 2, cy - 5 - (KZ.length - 1 - zi) * 8, zl, { g: 7, a: 'middle', f: farbeVon(ef) })).join('')}`);
          vor = { cx, cy, s, id, fest, weit: (k.ports || []).some(pt => pt.art === 'aus') ? 20 : 0 }; vorK = ef; gi++; });
        if (ri === 0) { ger += `<g class="ringname" data-ring="${esc(r.id)}"><title>${ringWort(r)} ${esc(r.nr ?? '')}: Zentrale und Nummer ändern</title>${tx(ZR + 8, cyR + 17, rname, { g: 11.5, w: 1 })}</g>`; if (r.sicher === false && t.erster) ger += tx(ZR + 8, cyR + 29, 'Adressreihenfolge', { g: 7, f: '#b26a00' }) + tx(ZR + 8, cyR + 37, 'gilt als Topologie', { g: 7, f: '#b26a00' }); }
      });
      const lz = t.reihen.at(-1), ende = vor && vor.id === alle.at(-1), rk = rueck.get(r.id);
      if (vor && t.letzter && ende && rk) { const yb = vor.fest ? Math.min(UNTEN - 8, Math.max(lz.y + lz.h - 18, vor.cy + 40)) : lz.y + lz.h - 18, xo = vor.cx + vor.s * (SY / 2 + 26) + (vor.s > 0 ? 2.2 * vor.weit : 0); kab += kabelSvg(rk, `M${vor.cx + vor.s * SY / 2} ${vor.cy}H${xo}V${yb}H${ZR}`, tx(ZR + 8, yb - 5, kurz([ZEIG.has(rk.id) ? rk.kabel : '', rk.text].filter(Boolean).join(' · '), 60), { g: 7.5, f: farbeVon(rk) })); }
      else if (vor && !t.letzter) { const xo = vor.cx + vor.s * (SY / 2 + 40); kab += `<g class="weiter" color="#111"><path d="M${vor.cx + vor.s * SY / 2} ${vor.cy}H${xo}" stroke="#111" stroke-width="1.6" fill="none"/>${pfeil(xo, vor.cy, vor.s > 0 ? 'r' : 'l')}${tx(xo, vor.cy + 16, `Blatt-Nr. ${bi + 2 + bild._ab}`, { g: 8.5, a: vor.s > 0 ? 'end' : 'start' })}</g>`; }
    }
    const R = [...new Set(bl.teile.map(t => t.r))], titel = ringTitel(R);
    return { art: 'ring', titel, zentralen: [bl.z.id], ringe: R.map(r => r.id), orte, inhalt: kab + ger + zentraleSvg(bl.z, OBEN + 8, UNTEN - OBEN - 8, zweiZeilen(titel, 20)) };
  });
}
/** Alle Blätter eines Bildes: { art, titel, zentralen, ringe, svg }. o: { kopf, datum, name, firma, hoch } – hoch dreht das Blatt für A4 hoch */
// ---------------------------------------------------------------- Regeln der Zeichnung (Rückmeldung 13.12.2026)
/** Strecken eines Pfads aus M/H/V/L (absolute Koordinaten) → [[x1, y1, x2, y2]] */
export function pfadStrecken(d) {
  const S = []; let x = 0, y = 0, m; const re = /([MHVL])\s*(-?[\d.]+)[\s,]*(-?[\d.]+)?/g;
  while ((m = re.exec(String(d || '')))) { const c = m[1], a = +m[2], b = +m[3];
    if (c === 'M') { x = a; y = b; } else if (c === 'H') { S.push([x, y, a, y]); x = a; } else if (c === 'V') { S.push([x, y, x, a]); y = a; } else { S.push([x, y, a, b]); x = a; y = b; } }
  return S.filter(q => q[0] !== q[2] || q[1] !== q[3]);
}
/** Kasten einer Schrift (geschätzt: Arial, 0,5 em je Zeichen) → [x1, y1, x2, y2] */
export function schriftKasten(x, y, text, g = 9, anker = '', fett = false) {
  const w = String(text).length * g * (fett ? 0.56 : 0.5), x1 = anker === 'middle' ? x - w / 2 : anker === 'end' ? x - w : x;
  return [x1, y - g * 0.78, x1 + w, y + g * 0.2];
}
const kreuzt = (a, b, e = 0.6) => {   // echte Kreuzung zweier Strecken: senkrecht zueinander, Schnittpunkt im Inneren beider (gemeinsamer Strang und Abzweig zählen nicht)
  const wa = a[1] === a[3], wb = b[1] === b[3]; if (wa === wb) return false;
  const [h, v] = wa ? [a, b] : [b, a], x = v[0], y = h[1];
  return x > Math.min(h[0], h[2]) + e && x < Math.max(h[0], h[2]) - e && y > Math.min(v[1], v[3]) + e && y < Math.max(v[1], v[3]) - e;
};
const inKasten = (q, k, e = 1) => {   // Strecke läuft durch den Kasten einer Schrift
  const x1 = Math.min(q[0], q[2]), x2 = Math.max(q[0], q[2]), y1 = Math.min(q[1], q[3]), y2 = Math.max(q[1], q[3]);
  return x1 < k[2] - e && x2 > k[0] + e && y1 < k[3] - e && y2 > k[1] + e;
};
const kastenAufKasten = (a, b, e = 1) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e;
/** Verstöße eines Blatts gegen die Regeln: Leitungen kreuzen sich nicht, Schriften überlappen weder einander noch eine Leitung.
 *  inhalt = SVG des Blatts ohne Rahmen und Schriftfeld. → { kreuzungen: [[kabelA, kabelB]], schriften: [[text, text | 'Leitung <id>']] } */
export function blattKonflikte(inhalt) {
  const L = [], T = [], svg = String(inhalt || ''); let m;
  const reK = /<g class="kante[^"]*" data-id="([^"]*)"[\s\S]*?<path class="sicht" d="([^"]*)"/g;
  while ((m = reK.exec(svg))) for (const q of pfadStrecken(m[2])) L.push({ id: m[1], q });
  const reT = /<text x="(-?[\d.]+)" y="(-?[\d.]+)" font-size="([\d.]+)"([^>]*)>([^<]*)<\/text>/g, ent = t => t.replace(/&(amp|lt|gt|quot|#39);/g, '·');
  while ((m = reT.exec(svg))) { if (/fill="currentColor"/.test(m[4]) || !m[5].trim()) continue;   // Schrift im Symbol (eigene Koordinaten) zählt nicht
    T.push({ t: ent(m[5]), k: schriftKasten(+m[1], +m[2], ent(m[5]), +m[3], (m[4].match(/text-anchor="(\w+)"/) || [])[1] || '', /font-weight/.test(m[4])) }); }
  const kreuzungen = [], schriften = [], paar = new Set();
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (L[i].id !== L[j].id && kreuzt(L[i].q, L[j].q)) { const k = [L[i].id, L[j].id].sort().join('\u0001'); if (!paar.has(k)) { paar.add(k); kreuzungen.push([L[i].id, L[j].id]); } }
  for (let i = 0; i < T.length; i++) { for (let j = i + 1; j < T.length; j++) if (kastenAufKasten(T[i].k, T[j].k)) schriften.push([T[i].t, T[j].t]);
    const l = L.find(x => inKasten(x.q, T[i].k)); if (l) schriften.push([T[i].t, 'Leitung ' + l.id]); }
  return { kreuzungen, schriften };
}
export function blaetter(bild, o = {}) {
  const u = bildUmstellen(bild) || {}, b = { ...u, knoten: u.knoten || [], kanten: u.kanten || [], ringe: u.ringe || [] }, A = b.teil === 'ringe' ? [] : allgemeinBlaetter(b);
  b._ab = A.length;                                                   // Ringblätter zählen hinter den Blättern „Allgemein“
  const alle = [...A, ...(b.teil === 'allgemein' ? [] : ringBlaetter(b))];
  const schrift = { ...schriftStandard({ ...b, titel: bild.titel }, o), ...(b.schrift || {}) };
  return alle.map((bl, i) => {
    const innen = `${rahmen()}${bl.inhalt}${schriftfeld(schrift, bl.titel, i + 1, alle.length)}`, { inhalt, ...rest } = bl;
    rest.konflikte = blattKonflikte(inhalt);
    const svg = o.hoch ? `<svg xmlns="http://www.w3.org/2000/svg" class="bsb blatt hoch" viewBox="0 0 ${BLATT.h} ${BLATT.b}" font-family="Arial,Helvetica,sans-serif"><g transform="translate(${BLATT.h},0) rotate(90)">${innen}</g></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" class="bsb blatt" viewBox="0 0 ${BLATT.b} ${BLATT.h}" font-family="Arial,Helvetica,sans-serif">${innen}</svg>`;
    return { ...rest, svg };
  });
}
/** Blätter als SVG-Texte (Druck: o.hoch) */
export const bsbSeiten = (bild, o = {}) => blaetter(bild, o).map(b => b.svg);
