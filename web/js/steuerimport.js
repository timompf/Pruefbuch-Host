// BMA Servicebuch – geführter Import der Steuerungen (30.12.2026, Entwurf docs/superpowers/specs/2026-12-30-import-steuerungen-design.md). Rein; nutzt nur steuergruppen.js.
// Grundregel: Die Datei füllt leere Felder. Steht an der Steuerung schon etwas anderes, entscheidet der Benutzer je Feld; vorgewählt ist seine Angabe.
import * as SG from './steuergruppen.js';

const s = v => (Array.isArray(v) ? v.join('\n') : String(v ?? '')).trim();
const PLATZHALTER = /^(Steuer(ung|gruppe) )?[\d–, ]+$/;
export const FELDER = { gruppe: 'Bezeichnung', art: 'Art', ...SG.ANGABEN, anz: 'Einheiten', orte: 'Orte' };
const teilnehmer = (g, tn) => { const alle = (tn || []).filter(t => t && typeof t === 'object' && !Array.isArray(t)), nach = new Map(SG.schluessel(alle).map((k, i) => [k, alle[i]])); return (g?.mitglieder || []).map(k => [String(k), nach.get(String(k))]).filter(x => x[1]); };

/** Was die Datei über die Steuerung g weiß, nur echte Angaben: { gruppe?, art?, nr?, …, anz, orte?, tnk } */
export function ausDatei(g, tn) {
  const T = teilnehmer(g, tn), orte = T.map(x => s(x[1].ort)).filter(Boolean), out = SG.importFelder(g, T.map(x => x[1]));
  return { ...out, anz: T.length, ...(orte.length ? { orte: orte.join('\n') } : {}), tnk: T.map(x => x[0]).join('\n') };
}
const nurName = d => d.anz === 1 && (!d.orte || d.orte === s(d.gruppe));   // eine Einheit, deren Text schon der Name ist
const gleich = (k, a, b) => k === 'orte' ? s(a).toLowerCase().replace(/\s*\n\s*/g, '\n') === s(b).toLowerCase().replace(/\s*\n\s*/g, '\n') : s(a) === s(b);

/** Vorhandene Steuerung h und Steuerung g der Datei → { felder: [{ feld, name, alt, neu, vor: 'eigen'|'datei' }], dazu: [Feld, das leer ist und gefüllt wird] } */
export function vergleich(h, g, tn) {
  const d = ausDatei(g, tn), felder = [], dazu = [], platz = s(h?.tnk) && PLATZHALTER.test(s(h?.gruppe));
  for (const [k, name] of Object.entries(FELDER)) {
    if (!s(d[k]) || gleich(k, h?.[k], d[k])) continue;
    if (!s(h?.[k])) { dazu.push(k); continue; }
    if ((k === 'anz' || k === 'orte') && nurName(d)) continue;
    felder.push({ feld: k, name, alt: s(h[k]), neu: s(d[k]), vor: platz && (k === 'gruppe' || (k === 'art' && h.art === 'Sonstiges')) ? 'datei' : 'eigen' });
  }
  return { felder, dazu };
}
/** Vorwahl je Feld: { feld: 'eigen'|'datei' } */
export const vorwahl = (h, g, tn) => Object.fromEntries(vergleich(h, g, tn).felder.map(f => [f.feld, f.vor]));
/** Steuerung h mit den Angaben der Datei: leere Felder gefüllt, abweichende nur bei wahl[feld] = 'datei'. Das Original bleibt unverändert. */
export function anwenden(h, g, tn, wahl = {}) {
  const d = ausDatei(g, tn), out = { ...h }, tnk = [...new Set([...s(h?.tnk).split('\n'), ...d.tnk.split('\n')].map(k => k.trim()).filter(Boolean))];
  for (const k of Object.keys(FELDER)) if (s(d[k]) && (!s(h?.[k]) || wahl[k] === 'datei')) out[k] = d[k];
  if (tnk.length) out.tnk = tnk.join('\n');
  return out;
}
/** Ergänzung ez_steuer_<id> für eine Steuerung im Bestand: { tnk?, setzen: { feld: [alt, neu] } }; null ohne Änderung */
export function ergaenzung(h, neu) {
  const da = new Set(s(h?.tnk).split('\n')), tnk = s(neu?.tnk).split('\n').filter(k => k && !da.has(k)), setzen = {};
  for (const k of Object.keys(FELDER)) if (s(neu?.[k]) !== s(h?.[k])) setzen[k] = [s(h?.[k]), neu[k]];
  return tnk.length || Object.keys(setzen).length ? { ...(tnk.length ? { tnk: tnk.join('\n') } : {}), ...(Object.keys(setzen).length ? { setzen } : {}) } : null;
}
/** Id einer neuen Steuerung: aus den Mitgliedern (zwei Geräte ohne Verbindung treffen dasselbe Feld), aber nie die einer vorhandenen Steuerung */
export function freieId(tnk, belegt) {
  const basis = SG.steuerId(tnk, belegt), da = i => { const x = belegt.get(i); return x && !x.weg; };
  let id = basis; for (let n = 2; da(id); n++) id = `${basis.replace(/_\d+$/, '')}_${n}`;
  return id;
}

/** Schritt „Zuordnen“: { pruefen, erkannt, neu: [{ g, wahl, ziel?, grund }], nurAnlage: [Steuerung] }. Prüfen: nur der Name ist ähnlich oder zwei der Datei treffen dieselbe. */
export function schritt1(v, H) {
  const w = SG.zuordnungWirksam(v?.gruppen || [], H, v?.tn || [], v?.zuordnung || []), G = new Map((v?.gruppen || []).map(g => [g.id, g])), n = {}, out = { pruefen: [], erkannt: [], neu: [], nurAnlage: [] };
  for (const z of w.zuordnung) if (z.wahl === 'zu') n[z.ziel] = (n[z.ziel] || 0) + 1;
  for (const z of w.zuordnung) { const x = { g: G.get(z.vid), wahl: z.wahl, ...(z.wahl === 'zu' ? { ziel: String(z.ziel) } : {}), grund: z.grund === 'kein Treffer' ? '' : /^ähnlicher Name/.test(z.grund) ? 'nur der Name ist ähnlich' : z.grund };
    out[z.wahl !== 'zu' ? 'neu' : n[z.ziel] > 1 || /ähnlich/.test(x.grund) ? 'pruefen' : 'erkannt'].push(x); }
  out.nurAnlage = w.nurAnlage.map(id => H.find(h => String(h.id) === id)).filter(Boolean);
  return out;
}
/** Bezeichnung mit Nummer davor */
export const titel = x => { const nr = s(x?.nr), n = s(x?.gruppe) || '–'; return nr && !n.split(/\s+/).includes(nr) ? `${nr} ${n}` : n; };
export const titelDatei = (g, tn) => titel({ ...ausDatei(g, tn), gruppe: g.gruppe });

/** Zusammenfassung als Zeilen für folgen.js; Z: [{ vid, wahl, ziel? }], W: { vid: { feld: 'datei'|'eigen' } } */
export function folgen(v, H, Z, W = {}) {
  const HN = new Map(H.map(h => [String(h.id), h])), G = new Map((v?.gruppen || []).map(g => [g.id, g])), tn = v?.tn || [], neu = [], dazu = [], anders = [], aus = [], gleichB = new Map(H.map(h => [String(h.id), titel(h)]));
  for (const z of Z) {
    const g = G.get(z.vid); if (!g) continue;
    if (z.wahl === 'ignorieren') { aus.push(titelDatei(g, tn)); continue; }
    const h = z.wahl === 'zu' ? HN.get(String(z.ziel)) : null; if (!h) { neu.push(titelDatei(g, tn)); continue; }
    const u = vergleich(h, g, tn), w = W[z.vid] || {}, F = u.felder.filter(f => w[f.feld] === 'datei');
    if (u.dazu.length) dazu.push([titel(h), u.dazu.map(k => FELDER[k]).join(', ')]);
    for (const f of F) anders.push([`${titel(h)}: ${f.name}`, `bisher ${f.alt.replace(/\n/g, ', ')}`]);
    if (u.dazu.length || F.length) gleichB.delete(String(h.id));
  }
  const viele = (L, n = 6) => L.length <= n + 1 ? L : [...L.slice(0, n), `und ${L.length - n} weitere`];
  return [...neu.length ? [['plus', 'Wird neu angelegt', viele(neu)]] : [], ...dazu.map(([a, b]) => ['plus', 'Leere Felder gefüllt', a, b]), ...anders.map(([a, b]) => ['anders', 'Wird geändert', a, b]),
    ...gleichB.size ? [['bleibt', 'Bleibt gleich', viele([...gleichB.values()])]] : [], ...aus.length ? [['weg', 'Wird nicht übernommen', viele(aus)]] : []];
}
/** Alle Zuordnungen umsetzen. H: vorhandene Steuerungen; belegt: Map Id → Eintrag (auch entfernte mit weg).
 *  → { neu: [[Eintrag, g]], geaendert: Map(id → [vorher, Eintrag, g]), ignoriert: [Schlüssel] } */
export function umsetzen(v, H, Z, W, belegt) {
  const HN = new Map(H.map(h => [String(h.id), h])), tn = v?.tn || [], neu = [], geaendert = new Map(), ignoriert = [], B = new Map(belegt);
  for (const g of v?.gruppen || []) {
    const z = Z.find(x => x.vid === g.id) || { wahl: 'neu' }, h = z.wahl === 'zu' ? HN.get(String(z.ziel)) : null;
    if (z.wahl === 'ignorieren') { ignoriert.push(...g.mitglieder.map(String)); continue; }
    if (h) { const id = String(h.id); geaendert.set(id, [h, anwenden(geaendert.get(id)?.[1] || h, g, tn, W?.[g.id] || {}), g]); continue; }
    const [e] = SG.freigeben([g], tn, (x, tnk) => { const id = freieId(tnk, B); B.set(id, { id, tnk: tnk.join('\n') }); return id; }).filter(x => x.anz > 0); if (e) neu.push([e, g]);
  }
  return { neu, geaendert, ignoriert };
}
export const ergebnisText = (neu, zu) => [neu ? `${neu} neu angelegt` : '', zu ? `${zu} mit vorhandenen abgeglichen` : ''].filter(Boolean).join(', ') || 'nichts angelegt';
/** Neuer Import bei offenem Vorschlag: von Hand vergebene Namen und Arten (hand) gehen auf die Gruppe mit denselben Teilnehmern über */
export function handUebernehmen(alt, neu) {
  const k = g => [...(g.mitglieder || [])].sort().join('\n'), H = new Map((alt?.gruppen || []).filter(g => g.hand).map(g => [k(g), g]));
  return H.size && neu?.gruppen ? { ...neu, gruppen: neu.gruppen.map(g => { const h = H.get(k(g)); return h ? { ...g, gruppe: h.gruppe, art: h.art, ...(h.ue ? { ue: h.ue } : {}), hand: true } : g; }) } : neu;
}
