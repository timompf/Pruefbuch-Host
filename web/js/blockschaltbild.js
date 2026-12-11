// BMA Servicebuch – Blockschaltbild (seit 1.7.0, Spec 6). Rein (nutzt nur plaene.js für Meldersymbole).
// Quelle sind die Teilnehmer aus den Melderdateien (Esser/Hekatron mit Topologie; Hertek/Notifier: Adressreihenfolge gilt als Topologie,
// im Bild gekennzeichnet, in der Ringliste änderbar). Jedes Gerät einzeln; große Ringe laufen über mehrere Zeilen und Seiten mit
// Übergangsmarken; das Layout ist fest. Stapeln (Melder + Signalgeber an einer Ringposition) nur auf Wunsch über die Ringliste.
import { symbolFuer } from './plaene.js';
const kopie = x => JSON.parse(JSON.stringify(x));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const KABEL = { ring: 'J-Y(St)Y 2×2×0,8', netz230: 'NYM-J 3×1,5', cat7: 'Cat. 7 S/FTP', pa: 'NYM-J 1×6', bus: 'J-Y(St)Y 2×2×0,8' };
export const STANDARD = [['FAT', 'Feuerwehr-Anzeigetableau'], ['FBF', 'Feuerwehr-Bedienfeld'], ['FSE', 'Freischaltelement'], ['FSD', 'Feuerwehr-Schlüsseldepot'], ['UE', 'Übertragungseinrichtung']];

// ---------------------------------------------------------------- Ringliste (F2)
export function ringlisteBilden(t) {
  const o = {};
  for (const x of t || []) (o[`${x.zentrale}|${x.ring}`] = o[`${x.zentrale}|${x.ring}`] || []).push(kopie(x));
  for (const L of Object.values(o)) L.sort((a, b) => a.pos - b.pos);
  return o;
}
export function verschiebe(liste, von, nach) { const L = kopie(liste); const [x] = L.splice(von, 1); L.splice(Math.max(0, Math.min(L.length, nach)), 0, x); return L; }
/** Opt-in: Teilnehmer b auf die Ringposition von a stapeln (zwei Symbole, zwei Adressen, eine Ringposition) */
export function stapeln(liste, a, b) {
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
export function entstapeln(liste, i) { const L = kopie(liste), x = L[i]; if (!x?.stapel) return L; L.splice(i, 1, ...x.stapel); return L; }
/** Hertek-Sub-Adressen (74 / 74.1): nur Vorschläge (Index Melder, Index Signalgeber), es wird nichts geändert */
export function subAdressVorschlaege(liste) {
  const out = [];
  (liste || []).forEach((x, i) => { const m = String(x.adresse || '').match(/^(\d+)\.\d+$/); if (!m) return; const j = liste.findIndex(y => String(y.adresse) === m[1]); if (j >= 0) out.push({ melder: j, signalgeber: i }); });
  return out;
}
// ---------------------------------------------------------------- Layout (F3): Schlangenlinie, feste Kachelbreite, Seitenumbruch
export function layoutRing(liste, o = {}) {
  const breite = Math.max(2, o.breite || 10), zeilen = Math.max(1, o.zeilen || 6), jeSeite = breite * zeilen, seiten = [];
  for (let s = 0; s * jeSeite < liste.length || (!liste.length && !s); s++) {
    const teil = liste.slice(s * jeSeite, (s + 1) * jeSeite), Z = [];
    teil.forEach((t, i) => { const r = Math.floor(i / breite), c = i % breite; (Z[r] = Z[r] || []).push({ x: r % 2 ? breite - 1 - c : c, y: r, t }); });
    seiten.push({ zeilen: Z });
    if (!liste.length) break;
  }
  seiten.forEach((sx, i) => { if (i < seiten.length - 1) sx.weiter = `weiter auf Seite ${i + 2}`; if (i > 0) sx.von = seiten[i].zeilen[0][0].t.pos; });
  return { seiten };
}
// ---------------------------------------------------------------- Bild aus der Anlage (F4; Blattform seit 11.12.2026)
// Knoten: Zentralen { id: 'BMZ' | 'BMZ_<nr>', rolle: 'zentrale', nr, name, zusatz? } · Gruppe { rolle: 'gruppe', teile: [...] } (FIBS) ·
// Geräte { rolle, typ, symbol?, ports?: [{ art: 'ein'|'aus', text }] } · Ringteilnehmer { ring: '<zentrale>|<ring>' }.
// Kanten: { von, nach, kabel, text (Kommentar), linie: 'gestrichelt'|'durchgehend', farbe: ''|'rot'|'gruen'|'blau'|'orange', art, ring?, rueck? };
// mehrere Kanten zwischen denselben zwei Knoten = mehrere Kabel.
export const FARBEN = { '': ['schwarz', '#111'], rot: ['rot', '#c62828'], gruen: ['grün', '#2e7d32'], blau: ['blau', '#1565c0'], orange: ['orange', '#e65100'] };
export const LINIEN = { durchgehend: 'durchgehend', gestrichelt: 'gestrichelt' };
export const E30 = { kabel: 'JE-H(St)H 2×2×0,8 E30', farbe: 'rot', linie: 'durchgehend' };
let NID = 0; const nid = p => p + (++NID).toString(36);
const neueId = (bild, p) => { const V = new Set([...bild.knoten, ...bild.kanten].map(x => x.id)); let i = bild.knoten.length + bild.kanten.length + 1, id; do id = p + (i++).toString(36); while (V.has(id)); return id; };
const zNum = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true });
export function bildAusAnlage(a, teilnehmer, o = {}) {
  NID = 0;
  const R = ringlisteBilden(teilnehmer), Z = [...new Set(Object.keys(R).map(k => k.split('|')[0]))].sort(zNum), zName = [a?.hersteller, a?.modell].filter(Boolean).join(' ') || 'Brandmelderzentrale';
  const zId = {}, knoten = [], kanten = [];
  (Z.length ? Z : ['']).forEach((nr, i) => { zId[nr] = i ? 'BMZ_' + (String(nr).replace(/[^A-Za-z0-9]/g, '') || i + 1) : 'BMZ'; knoten.push({ id: zId[nr], name: zName, rolle: 'zentrale', nr: String(nr) }); });
  const K = (von, nach, x) => kanten.push({ id: nid('k'), von, nach, text: '', linie: 'durchgehend', farbe: '', ...x });
  knoten.push({ id: 'FIBS', name: 'FIBS', rolle: 'gruppe', teile: ['FAT', 'FBF', 'Prüfmelder'] });
  K('BMZ', 'FIBS', { kabel: KABEL.bus, text: 'FAT', art: 'standard' }); K('BMZ', 'FIBS', { kabel: KABEL.bus, text: 'FBF', art: 'standard' });
  knoten.push({ id: 'UE', name: 'Übertragungseinrichtung', rolle: 'standard', typ: 'ÜG' }); K('FIBS', 'UE', { kabel: 'J-Y(St)Y 4×2×0,8', art: 'standard' });
  for (const [id, name] of STANDARD.filter(x => ['FSD', 'FSE'].includes(x[0]))) { knoten.push({ id, name, rolle: 'standard', typ: id }); K('BMZ', id, { kabel: KABEL.bus, art: 'standard' }); }
  knoten.push({ id: 'NETZ', name: 'Unterverteilung', rolle: 'versorgung' }); K('NETZ', 'BMZ', { kabel: KABEL.netz230, text: 'Zuleitung 230 V', art: 'versorgung' });
  if (o.cat7) { knoten.push({ id: 'NETZWERK', name: 'Netzwerk', rolle: 'versorgung' }); K('BMZ', 'NETZWERK', { kabel: KABEL.cat7, text: 'Netzwerkleitung', art: 'versorgung' }); }
  if (o.pa) { knoten.push({ id: 'PA', name: 'Potentialausgleich', rolle: 'versorgung' }); K('BMZ', 'PA', { kabel: KABEL.pa, text: 'Potentialausgleich', art: 'versorgung' }); }
  const ringe = [];
  for (const k of Object.keys(R).sort(zNum)) {
    const L = R[k], [znr, rnr] = k.split('|'), zen = zId[znr];
    const ring = { id: k, name: `Ring ${rnr}`, nr: rnr, zentrale: zen, sicher: L.every(x => x.topologieSicher), teilnehmer: [] };
    let vor = zen;
    for (const t of L) { const id = nid('t'); knoten.push({ id, name: t.ort || '', rolle: t.rolle, typ: t.typ, adresse: t.adresse, mg: t.mg, nr: t.nr, ring: k, ...(t.stapel ? { stapel: t.stapel.map(x => ({ rolle: x.rolle, typ: x.typ, adresse: x.adresse, mg: x.mg, nr: x.nr })) } : {}) }); K(vor, id, { kabel: KABEL.ring, linie: 'gestrichelt', art: 'ring', ring: k }); ring.teilnehmer.push(id); vor = id; }
    if (L.length) K(vor, zen, { kabel: KABEL.ring, linie: 'gestrichelt', art: 'ring', ring: k, rueck: true });
    ringe.push(ring);
  }
  return { titel: 'Blockschaltbild', form: 2, knoten, kanten, ringe, unsicher: ringe.some(r => !r.sicher) };
}
/** Zentrale (Knoten-ID) eines Rings; alte Bilder ohne Angabe: Zentrale mit der Nummer aus der Ringkennung, sonst die erste */
export function zentraleVon(bild, ringId) {
  const r = (bild.ringe || []).find(x => x.id === ringId), Z = bild.knoten.filter(k => k.rolle === 'zentrale');
  if (r?.zentrale && Z.some(z => z.id === r.zentrale)) return r.zentrale;
  return (Z.find(z => z.nr != null && String(z.nr) === String(ringId).split('|')[0]) || Z[0] || {}).id || '';
}
export const kanteSetzen = (bild, id, p) => { const b = kopie(bild); const k = b.kanten.find(x => x.id === id); if (k) Object.assign(k, p); return b; };
/** Weiteres Kabel zwischen denselben zwei Komponenten (Kopie der Kante mit eigener Kennung, direkt dahinter) */
export function kabelHinzu(bild, id) { const b = kopie(bild), i = b.kanten.findIndex(x => x.id === id); if (i < 0) return b; b.kanten.splice(i + 1, 0, { ...b.kanten[i], id: neueId(b, 'k'), text: '' }); return b; }
const gleichesPaar = (a, k) => !a.ring && !k.ring && ((a.von === k.von && a.nach === k.nach) || (a.von === k.nach && a.nach === k.von));
export const kabelZahl = (bild, id) => { const k = bild.kanten.find(x => x.id === id); return k ? bild.kanten.filter(x => gleichesPaar(x, k)).length : 0; };
/** Kabel entfernen; das letzte Kabel zwischen zwei Komponenten bleibt (sonst hinge das Gerät in der Luft), Ringkanten bleiben */
export function kabelWeg(bild, id) { const b = kopie(bild), k = b.kanten.find(x => x.id === id); if (!k || k.ring || kabelZahl(b, id) < 2) return b; b.kanten = b.kanten.filter(x => x.id !== id); return b; }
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
  b.knoten.push({ id, name: g.name || 'Gerät', rolle: g.rolle || 'zusatz', typ: g.typ || '' }); b.kanten.push({ id: neueId(b, 'k'), von: an, nach: id, kabel: g.kabel || '', text: g.text || '', linie: 'durchgehend', farbe: '', art: 'zusatz' }); return b;
}
export const symbolTauschen = (bild, id, typ) => { const b = kopie(bild); const k = b.knoten.find(x => x.id === id); if (k) k.symbol = typ; return b; };
/** Knoten entfernen. Ringteilnehmer: der Ring bleibt geschlossen (Vorgänger → Nachfolger, die abgehende Leitung bleibt mit ihren Angaben). Zentralen bleiben. */
export function knotenWeg(bild, id) {
  const b = kopie(bild), k = b.knoten.find(x => x.id === id); if (!k || k.rolle === 'zentrale') return b;
  const r = k.ring && (b.ringe || []).find(x => x.teilnehmer.includes(id));
  if (r) {
    const ein = b.kanten.find(x => x.ring === r.id && x.nach === id), aus = b.kanten.find(x => x.ring === r.id && x.von === id);
    r.teilnehmer = r.teilnehmer.filter(x => x !== id);
    if (ein && aus) { aus.von = ein.von; b.kanten = b.kanten.filter(x => x !== ein); if (!r.teilnehmer.length) b.kanten = b.kanten.filter(x => x !== aus); }
  }
  b.knoten = b.knoten.filter(x => x.id !== id); b.kanten = b.kanten.filter(x => x.von !== id && x.nach !== id); return b;
}
// ---------------------------------------------------------------- weitere Arten (G1, G2)
export function netzwerkBild(zentralen, links) {
  const knoten = [], kanten = [];
  for (const z of zentralen || []) { knoten.push({ id: z.id, name: z.name || z.id, rolle: 'zentrale' }); knoten.push({ id: 'NETZ_' + z.id, name: 'UV', rolle: 'versorgung' }); kanten.push({ id: 'kv' + z.id, von: 'NETZ_' + z.id, nach: z.id, kabel: KABEL.netz230, text: 'Zuleitung 230 V', art: 'versorgung' }); }
  (links || []).forEach((l, i) => kanten.push({ id: 'kn' + i, von: l.von, nach: l.nach, kabel: l.kabel || 'LWL', farbe: l.farbe, text: l.text || '', art: 'netz' }));
  return { titel: 'Blockschaltbild Netzwerk', art: 'netzwerk', knoten, kanten, ringe: [] };
}
export function bedienteileBild(o = {}) {
  const knoten = [{ id: 'BMZ', name: 'Brandmelderzentrale', rolle: 'zentrale' }, { id: 'FAT', name: 'Feuerwehr-Anzeigetableau', rolle: 'standard', typ: 'FAT' }, { id: 'FBF', name: 'Feuerwehr-Bedienfeld', rolle: 'standard', typ: 'FBF' }], kanten = [];
  (o.bus || []).forEach((x, i) => knoten.push({ id: 'BT' + i, name: x.name || `Bedienteil ${i + 1}`, rolle: 'bedienteil', typ: x.typ || 'ABF' }));
  const kette = knoten.map(k => k.id);
  for (let i = 1; i < kette.length; i++) kanten.push({ id: 'kb' + i, von: kette[i - 1], nach: kette[i], kabel: o.kabel || KABEL.bus, text: i === 1 ? 'BUS' : '', art: 'bus' });
  if (o.ring && kette.length > 1) kanten.push({ id: 'kbr', von: kette[kette.length - 1], nach: 'BMZ', kabel: o.kabel || KABEL.bus, text: 'Ringrückführung', art: 'bus', rueck: true });
  return { titel: 'Blockschaltbild Bedienteile', art: 'bedienteile', knoten, kanten, ringe: [] };
}
// ---------------------------------------------------------------- Zeichnung (SVG)
const KW = 96, KH = 78, RAND = 20;
const BOX = { standard: 'S', zentrale: 'BMZ', versorgung: '~', modul: 'M', signalgeber: 'SG', steuerung: 'St', bedienteil: 'ABF', zusatz: '·' };
function geraetSvg(k, x, y) {
  const sym = k.rolle === 'melder' || k.symbol ? `<g transform="translate(${x + KW / 2 - 12},${y + 6})" color="#111">${symbolFuer(k.symbol || k.typ)}</g>` : `<rect x="${x + KW / 2 - 14}" y="${y + 6}" width="28" height="24" fill="#fff" stroke="#111" stroke-width="1.5"/><text x="${x + KW / 2}" y="${y + 23}" text-anchor="middle" font-size="10" font-weight="700">${esc(k.typ && k.rolle === 'standard' ? k.typ : BOX[k.rolle] || '?')}</text>`;
  const st = (k.stapel || []).length > 1 ? `<text x="${x + KW - 6}" y="${y + 14}" text-anchor="end" font-size="9" fill="#555">+${k.stapel.length - 1}</text>` : '';
  const lab = k.mg ? `${k.mg}/${k.nr ?? ''}` : (k.adresse || '');
  const ports = (k.ports || []).map((p, i) => `<text x="${x + 4}" y="${y + 44 + i * 10}" font-size="8">${p.art === 'ein' ? '▶' : '◀'} ${esc(p.text).slice(0, 18)}</text>`).join('');
  return `<g class="geraet rolle-${esc(k.rolle)}" data-id="${esc(k.id)}"><rect x="${x + 2}" y="${y + 2}" width="${KW - 4}" height="${KH - 4}" rx="4" fill="#fff" stroke="#999"/>${sym}${st}<text x="${x + KW / 2}" y="${y + 44}" text-anchor="middle" font-size="10" font-weight="700">${esc(lab)}</text>${ports || `<text x="${x + KW / 2}" y="${y + 56}" text-anchor="middle" font-size="8">${esc(String(k.name || k.typ || '').slice(0, 18))}</text>`}<text x="${x + KW / 2}" y="${y + 68}" text-anchor="middle" font-size="7" fill="#555">${esc(k.rolle === 'melder' || k.rolle === 'signalgeber' ? (k.typ || '') : '')}</text></g>`;
}
/** Positionen: oben BMZ mit Versorgung und Standardteilen, darunter je Ring die Schlangenlinie (breite Kacheln je Zeile) */
export function positionen(bild, o = {}) {
  const breite = o.breite || 10, P = {}, kop = bild.knoten.filter(k => !k.ring);
  kop.forEach((k, i) => { P[k.id] = { x: RAND + i * KW, y: RAND }; });
  let y = RAND + KH + 40;
  for (const r of bild.ringe || []) {
    const L = r.teilnehmer.map(id => ({ id })), lay = layoutRing(L.map((x, i) => ({ ...x, pos: i + 1 })), { breite, zeilen: 9999 });
    for (const z of lay.seiten[0].zeilen) for (const c of z) P[c.t.id] = { x: RAND + c.x * KW, y: y + c.y * (KH + 24) + 18 };
    r.y = y; y += (lay.seiten[0].zeilen.length || 1) * (KH + 24) + 40;
  }
  return { P, breite: Math.max(kop.length, breite) * KW + 2 * RAND, hoehe: y };
}
export function bsbSvg(bild, o = {}) {
  const { P, breite, hoehe } = positionen(bild, o), mitte = id => P[id] ? [P[id].x + KW / 2, P[id].y + KH / 2] : null;
  const linien = bild.kanten.map(k => { const a = mitte(k.von), b = mitte(k.nach); if (!a || !b) return ''; const f = k.farbe === 'rot' ? '#c62828' : '#333';
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = k.rueck ? `M${a[0]} ${a[1]} L${a[0]} ${Math.max(a[1], b[1]) + KH / 2 + 8} L${RAND / 2} ${Math.max(a[1], b[1]) + KH / 2 + 8} L${RAND / 2} ${b[1]} L${b[0]} ${b[1]}` : `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`;
    return `<g class="kante" data-id="${esc(k.id)}"><path d="${d}" fill="none" stroke="${f}" stroke-width="${k.art === 'ring' ? 2 : 1.4}"${k.art === 'versorgung' ? ' stroke-dasharray="6 3"' : ''}/>${k.text || k.kabel ? `<text x="${mx}" y="${my - 4}" font-size="8" text-anchor="middle" fill="${f}">${esc([k.text, k.art === 'ring' ? '' : k.kabel].filter(Boolean).join(' · '))}</text>` : ''}</g>`; }).join('');
  const ringT = (bild.ringe || []).map(r => `<text x="${RAND}" y="${r.y + 10}" font-size="11" font-weight="700">${esc(r.name)} – ${esc(KABEL.ring)}${r.sicher ? '' : ' <tspan fill="#b26a00">(Topologie unbekannt: Adressreihenfolge gilt als Topologie)</tspan>'}</text>`).join('');
  const geraete = bild.knoten.map(k => P[k.id] ? geraetSvg(k, P[k.id].x, P[k.id].y) : '').join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="bsb" viewBox="0 0 ${breite} ${hoehe}" width="${breite}" height="${hoehe}" font-family="Arial,Helvetica,sans-serif"><text x="${breite - RAND}" y="14" font-size="10" text-anchor="end">${esc(bild.titel || '')}</text>${linien}${ringT}${geraete}</svg>`;
}
/** Druckseiten: je Seite höchstens o.zeilen Zeilen je Ring; Übergangsmarken „weiter auf Seite n“ und „von Seite n-1 (ab Position p)“ */
export function bsbSeiten(bild, o = {}) {
  const zeilen = o.zeilen || 6, breite = o.breite || 10, seiten = [];
  const kopf = { ...bild, ringe: [], knoten: bild.knoten.filter(k => !k.ring), kanten: bild.kanten.filter(k => !k.ring) };
  for (const r of bild.ringe || []) {
    const ids = r.teilnehmer, jeSeite = zeilen * breite;
    for (let s = 0; s * jeSeite < ids.length; s++) {
      const teil = new Set(ids.slice(s * jeSeite, (s + 1) * jeSeite));
      seiten.push({ ...bild, titel: `${bild.titel || ''} – ${r.name}`, ringe: [{ ...r, teilnehmer: [...teil] }], knoten: [...(seiten.length ? [] : kopf.knoten), ...bild.knoten.filter(k => teil.has(k.id))],
        kanten: [...(seiten.length ? [] : kopf.kanten), ...bild.kanten.filter(k => k.ring === r.id && (teil.has(k.von) && teil.has(k.nach)))], marke: { von: s ? s * jeSeite + 1 : 0, weiter: (s + 1) * jeSeite < ids.length } });
    }
  }
  if (!seiten.length) seiten.push(kopf);
  return seiten.map((b, i) => { let svg = bsbSvg(b, { breite }); if (b.marke?.weiter) svg = svg.replace('</svg>', `<text x="20" y="${svg.match(/height="(\d+(\.\d+)?)"/)[1] - 8}" font-size="10" font-weight="700">weiter auf Seite ${i + 2} →</text></svg>`); if (b.marke?.von) svg = svg.replace(/(<svg[^>]*>)/, `$1<text x="20" y="28" font-size="10" font-weight="700">← von Seite ${i} (ab Position ${b.marke.von})</text>`); return svg; });
}
