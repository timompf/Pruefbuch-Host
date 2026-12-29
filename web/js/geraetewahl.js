// BMA Servicebuch – Geräte wie in einem Geräteverzeichnis eintragen (Entwurf 29.12.2026, Gerätetabelle): Jede Spalte filtert die übrigen. Rein, ohne Oberfläche.
// Eine Zeile z = { art, hersteller, typ, bez, anz, vds, auto }; art = Kategorie und Unterart in einem Wert („fwp/FSD“, „zentrale/Zentrale“, „modul“).
// auto merkt, welche Angaben aus dem gewählten Typ stammen: Sie filtern nicht, wenn man sich umentscheidet, und verschwinden mit dem Typ.
import { markeVon } from './geraete.js';

const s = v => String(v ?? '').trim();
const k = v => s(v).toLowerCase();
const worte = v => k(v).split(/\s+/).filter(Boolean);
export const SPALTEN = [['art', 'Art'], ['hersteller', 'Hersteller'], ['typ', 'Typ'], ['bez', 'Bezeichnung'], ['anz', 'Anzahl'], ['vds', 'VdS-Nummer']];
/** ausgeschriebene Namen der Kürzel – auch danach lässt sich suchen */
export const LANG = { FAT: 'Feuerwehr-Anzeigetableau', FBF: 'Feuerwehr-Bedienfeld', FIBS: 'Feuerwehr-Informations- und Bediensystem', FSD: 'Feuerwehr-Schlüsseldepot', SDA: 'FSD-Adapter', 'FSD-Heizung': 'Heizung des Schlüsseldepots',
  FSE: 'Freischaltelement', 'ÜE': 'Übertragungseinrichtung', Laufkartendepot: 'Depot für Feuerwehr-Laufkarten', FGB: 'Gebäudefunk-Bedienfeld' };
const FEST = [['zentrale/Zentrale', 'Zentrale', 'BMZ'], ['zentrale/Baugruppe', 'Baugruppe der Zentrale', 'Karte, Modul oder Netzgerät im Gehäuse']];
const HINTEN = [['sonder', 'Sondermelder', 'Ansaugrauchmelder, Linienmelder'], ['modul', 'Modul', 'Koppler, Ein- und Ausgänge'], ['signalgeber', 'Signalgeber', 'Sirene, Blitzleuchte'], ['melder', 'Melder', 'einzelne Melder stehen unter Meldegruppen'], ['sonstige', 'Sonstige', '']];

/** Art eines Geräts oder Typs aus Kategorie und Unterart */
export function artVon(g) {
  const kat = s(g?.kat) || 'sonstige', u = s(g?.unterart);
  if (kat === 'zentrale') return u === 'Baugruppe' || g.bestandteil ? 'zentrale/Baugruppe' : 'zentrale/Zentrale';
  return kat === 'fwp' && u ? `fwp/${u === 'UE' ? 'ÜE' : u}` : kat;
}
export const artTeile = art => { const [kat, unterart = ''] = s(art).split('/'); return { kat: kat || 'sonstige', unterart }; };
/** alle wählbaren Arten: [{ id, name, lang }] in der Reihenfolge des Geräteverzeichnisses */
export const arten = katalog => [...FEST, ...(katalog?.unterarten?.fwp || Object.keys(LANG)).map(u => [`fwp/${u}`, u, LANG[u] || '']), ...HINTEN].map(([id, name, lang]) => ({ id, name, lang }));
export function artName(art, katalog) {
  if (!s(art)) return ''; const a = arten(katalog).find(x => x.id === art); if (a) return a.name;
  const { kat, unterart } = artTeile(art); return unterart || katalog?.kategorien?.[kat] || kat;
}
/** eingetippte Art → Kennung: genaues Kürzel bzw. genauer Name, sonst der einzige Treffer; '' wenn nicht eindeutig */
export function artFinden(text, katalog) {
  const q = k(text); if (!q) return ''; const A = arten(katalog);
  const g = A.find(a => k(a.name) === q || k(a.lang) === q); if (g) return g.id;
  const T = A.filter(a => worte(q).every(w => k(a.name).includes(w) || k(a.lang).includes(w))); return T.length === 1 ? T[0].id : '';
}

/** eingebaute und eigene Typen, eigene ohne Dubletten: jeder mit marke (Vertriebsmarke) und art */
export function alleTypen(katalog, eigene = []) {
  const da = new Set(), out = [];
  for (const [t, eigen] of [...(katalog?.typen || []).map(t => [t, false]), ...(Array.isArray(eigene) ? eigene : []).map(t => [t, true])]) {
    if (!s(t?.typ) || t.kat === 'netzteil') continue; const marke = markeVon(t.marke, katalog), key = `${k(marke)}|${k(t.typ)}|${artVon(t)}`;
    if (eigen && da.has(key)) continue; da.add(key); out.push({ ...t, marke, art: artVon(t), ...(eigen ? { eigen: true } : {}) });
  }
  return out;
}
const VOM_TYP = ['typ', 'bez', 'vds'];
const enthaelt = (t, sp, w) => sp === 'typ' ? [t.typ, t.artnr].some(x => k(x).includes(k(w))) : sp === 'vds' ? k(t.vds).replace(/\s/g, '').includes(k(w).replace(/\s/g, '')) : worte(w).every(x => k(t.bez).includes(x));
/** Typen, die zu allen ausgefüllten Spalten außer ohne passen. Freier Text, den kein Typ kennt (eigene Bezeichnung), filtert nicht.
 *  Bei der Feuerwehrperipherie zählen die unabhängigen Hersteller mit (fremd: true, hinten) – sie werden unter jeder Marke verbaut. */
export function passende(T, katalog, z, ohne = '') {
  const auto = z.auto || {}, gilt = sp => sp !== ohne && s(z[sp]) && !auto[sp] && !(VOM_TYP.includes(ohne) && VOM_TYP.includes(sp) && s(z.typ) && (auto.bez || auto.vds));
  let L = T; const filter = [];
  if (gilt('art')) { L = L.filter(t => t.art === z.art); filter.push(artName(z.art, katalog)); }
  if (gilt('hersteller')) {
    const m = k(markeVon(z.hersteller, katalog)), U = new Set((katalog?.unabhaengig || []).map(k)), fwp = s(z.art).startsWith('fwp');
    const eig = L.filter(t => k(t.marke) === m), fremd = fwp ? L.filter(t => k(t.marke) !== m && U.has(k(t.marke))).map(t => ({ ...t, fremd: true })) : [];
    L = [...eig, ...fremd]; filter.push(s(z.hersteller));
  }
  for (const sp of VOM_TYP) if (gilt(sp)) { const M = L.filter(t => enthaelt(t, sp, z[sp])); if (M.length) { L = M; filter.push(s(z[sp])); } }
  return { typen: L, filter };
}
const typUnter = t => [t.bez, s(t.vds) ? `VdS ${t.vds}` : '', s(t.artnr) && k(t.artnr) !== k(t.typ) ? `Art.-Nr. ${t.artnr}` : ''].filter(Boolean).join(' · ');
const typEintrag = t => ({ wert: t.typ, titel: t.typ, neben: t.marke, unter: typUnter(t), marke: t.marke, art: t.art, fremd: !!t.fremd, unsicher: !!t.unsicher });
const vorn = (L, text, q) => q ? [...L].sort((a, b) => k(text(b)).startsWith(q) - k(text(a)).startsWith(q)) : L;
/** Auswahl einer Spalte: { liste: [{ wert, titel, neben, unter, zahl, marke, art, typ, fremd, unsicher }], filter: [Text] }.
 *  eingabe: Text im Feld selbst; hersteller: Liste der übrigen bekannten Hersteller */
export function vorschlaege(spalte, eingabe, z, { katalog, typen, hersteller = [] }) {
  const q = k(eingabe), W = worte(eingabe), { typen: P, filter } = passende(typen, katalog, z, spalte), zaehl = (f) => { const M = new Map(); for (const t of P) if (!t.fremd) M.set(f(t), (M.get(f(t)) || 0) + 1); return M; };
  if (spalte === 'art') {
    const M = zaehl(t => t.art), eng = filter.length > 0 && M.size > 0;
    const A = arten(katalog).filter(a => W.every(w => k(a.name).includes(w) || k(a.lang).includes(w)));
    const da = eng ? A.filter(a => M.has(a.id)) : A, L = da.length ? da : A;      // passt nichts, bleiben alle Arten wählbar
    return { liste: vorn(L, a => a.name, q).map(a => ({ wert: a.id, titel: a.name, unter: a.lang, zahl: eng && da.length ? M.get(a.id) : 0 })), filter: da.length ? filter : [] };
  }
  if (spalte === 'hersteller') {
    const M = new Map(); for (const t of P) M.set(t.marke, (M.get(t.marke) || 0) + 1);
    const pass = h => W.every(w => k(h).includes(w)), H = [...M.keys()].filter(pass).sort((a, b) => a.localeCompare(b, 'de')), da = new Set([...M.keys()].map(k));
    const rest = q || !H.length ? hersteller.filter(h => pass(h) && !da.has(k(h)) && !da.has(k(markeVon(h, katalog)))) : [];
    return { liste: [...vorn(H, h => h, q).map(h => ({ wert: h, titel: h, zahl: M.get(h) })), ...vorn(rest, h => h, q).map(h => ({ wert: h, titel: h, zahl: 0 }))], filter };
  }
  if (spalte === 'bez') {      // gleiche Bezeichnung, mehrere Typen: ein Eintrag, der weiter filtert
    const G = new Map(); for (const t of P) if (s(t.bez) && W.every(w => k(t.bez).includes(w))) { if (!G.has(t.bez)) G.set(t.bez, []); G.get(t.bez).push(t); }
    return { liste: vorn([...G], x => x[0], q).map(([b, L]) => L.length === 1 ? { ...typEintrag(L[0]), wert: b, titel: b, neben: L[0].marke, unter: L[0].typ, typ: L[0].typ } : { wert: b, titel: b, unter: L.slice(0, 3).map(t => t.typ).join(', ') + (L.length > 3 ? ' …' : ''), zahl: L.length }), filter };
  }
  if (spalte === 'vds') return { liste: P.filter(t => s(t.vds) && (!q || enthaelt(t, 'vds', q))).map(t => ({ ...typEintrag(t), wert: t.vds, titel: t.vds, unter: `${t.typ}${t.bez ? ' · ' + t.bez : ''}`, typ: t.typ })), filter };
  if (spalte !== 'typ') return { liste: [], filter: [] };
  const L = P.filter(t => W.every(w => [t.typ, t.artnr, t.bez, t.marke].some(x => k(x).includes(w))));      // im Feld Typ zählt auch ein Wort der Bezeichnung
  const eig = vorn(L.filter(t => !t.fremd), t => t.typ, q), fremd = vorn(L.filter(t => t.fremd), t => t.typ, q);
  return { liste: [...eig, ...fremd].map(typEintrag), filter };
}

const bekannt = (h, katalog) => { const m = k(markeVon(h, katalog)); return !m || Object.keys(katalog?.marken || {}).some(x => k(x) === m) || (katalog?.unabhaengig || []).some(x => k(x) === m); };
/** Typ in die Zeile übernehmen: füllt Art, Hersteller, Bezeichnung und VdS-Nummer; selbst Eingetragenes bleibt (außer einem anderen bekannten Hersteller) */
export function typNehmen(z, t, katalog) {
  const n = { ...z, auto: { ...(z.auto || {}) }, typ: t.typ }, setze = (sp, v) => { if (!s(v) || (s(z[sp]) && !z.auto?.[sp])) return; n[sp] = v; n.auto[sp] = true; };
  delete n.auto.typ;
  if (z.art !== t.art) { n.art = t.art; n.auto.art = true; }
  if (k(markeVon(z.hersteller, katalog)) !== k(t.marke) && bekannt(z.hersteller, katalog)) { n.hersteller = t.marke; n.auto.hersteller = true; }
  for (const sp of ['bez', 'vds']) { if (z.auto?.[sp]) n[sp] = ''; setze(sp, t[sp]); if (!s(n[sp])) delete n.auto[sp]; }
  return n;
}
/** Wert einer Spalte übernehmen (Auswahl oder freie Eingabe). Passt der gewählte Typ danach nicht mehr, geht er samt seinen Angaben. e: gewählter Eintrag aus vorschlaege() */
export function nehmen(z, spalte, wert, { katalog, typen, e = null }) {
  const v = s(wert);
  if (e?.typ || (spalte === 'typ' && v)) {
    const name = k(e?.typ || v), T = typen.filter(t => k(t.typ) === name && (!e?.marke || t.marke === e.marke) && (!e?.art || t.art === e.art));
    const eng = passende(T, katalog, z, spalte).typen, t = e ? T[0] : eng.length === 1 ? eng[0] : eng.find(x => !x.fremd) || null;
    if (t) return typNehmen(spalte === 'bez' || spalte === 'vds' ? { ...z, [spalte]: '', auto: { ...(z.auto || {}), [spalte]: true } } : z, t, katalog);
  }
  const n = { ...z, [spalte]: spalte === 'hersteller' ? markeVon(v, katalog) : v, auto: { ...(z.auto || {}) } }; delete n.auto[spalte];
  const t = s(z.typ) && typen.find(x => k(x.typ) === k(z.typ) && (z.auto?.bez || z.auto?.vds || z.auto?.art || z.auto?.hersteller || !z.hersteller || k(x.marke) === k(markeVon(z.hersteller, katalog))));
  const weg = t && ((spalte === 'art' && v && !typen.some(x => k(x.typ) === k(z.typ) && x.art === v)) || (spalte === 'hersteller' && v && bekannt(v, katalog) && !typen.some(x => k(x.typ) === k(z.typ) && k(x.marke) === k(n.hersteller)))) || (spalte === 'typ' && !v);
  if (weg) { n.typ = ''; for (const sp of ['bez', 'vds', 'art', 'hersteller']) if (n.auto[sp]) { n[sp] = ''; delete n.auto[sp]; } }
  return n;
}
/** Typ der Zeile in der Liste (nach Marke) oder null */
export const typDerZeile = (z, katalog, typen) => { const T = s(z.typ) ? typen.filter(t => k(t.typ) === k(z.typ)) : []; return T.find(t => k(t.marke) === k(markeVon(z.hersteller, katalog))) || T[0] || null; };
/** Fehlt noch etwas zum Anlegen? → Text oder '' */
export const fehlt = z => s(z.bez) || s(z.typ) || s(z.art) ? '' : 'Bitte Art, Typ oder Bezeichnung eintragen.';
/** Zeile → Geräteeintrag (ohne Kennung). Ohne Bezeichnung gilt der Name der Art bzw. der Typ */
export function eintrag(z, katalog) {
  const { kat, unterart } = artTeile(z.art); const u = unterart && LANG[unterart];
  return { kat, unterart, hersteller: s(z.hersteller), typ: s(z.typ), bez: s(z.bez) || u || (s(z.art) && kat !== 'sonstige' ? artName(z.art, katalog) : '') || s(z.typ), anz: s(z.anz) || '1', vds: s(z.vds) };
}
export const zeileAus = g => ({ art: g && (g.kat || g.typ || g.bez) ? artVon(g) : '', hersteller: s(g?.hersteller), typ: s(g?.typ), bez: s(g?.bez), anz: s(g?.anz), vds: s(g?.vds), auto: {} });
/** was die nächste Zeile übernimmt: der Hersteller (an einer Anlage meist derselbe) – unabhängige Hersteller und solche aus dem Typ nicht */
export const naechste = (z, katalog) => ({ art: '', hersteller: z.hersteller && !(katalog?.unabhaengig || []).some(u => k(u) === k(z.hersteller)) ? z.hersteller : '', typ: '', bez: '', anz: '', vds: '', auto: {} });
