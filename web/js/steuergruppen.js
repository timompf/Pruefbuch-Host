// BMA Servicebuch – Steuergruppen-Vorschlag aus importierten Teilnehmern (Liste 14.12., Task E3). Rein, ohne Imports.
// Vorschlag: [{ id, gruppe, art, text, mitglieder: [schluessel] }] – nur Rollen steuerung und signalgeber.
const ROLLEN = ['steuerung', 'signalgeber'];
const s = v => (v == null ? '' : String(v)).trim();
// Nur Objekte zählen (null, Zahlen, Texte werden übergangen) – vorschlag und freigeben nutzen dieselbe Liste, damit die Schlüssel passen.
const nurObjekte = l => (Array.isArray(l) ? l : []).filter(t => t && typeof t === 'object' && !Array.isArray(t));
const EBENE = /^\d*\.?(kg|eg|og|dg|ug)\.?$/i;

// Eindeutige Schlüssel je Teilnehmer der ganzen Liste (Kollision: #2, #3 …).
export function schluessel(liste) {
  const benutzt = new Set();
  return nurObjekte(liste).map(t => {
    let k = s(t.adresse) ? `${s(t.zentrale)}|${s(t.ring)}|${s(t.adresse)}` : t.mg != null && s(t.mg) !== '' ? `mg:${s(t.mg)}` : `pos:${s(t.zentrale)}|${s(t.pos)}`;
    const basis = k; for (let n = 2; benutzt.has(k); n++) k = `${basis}#${n}`;
    benutzt.add(k); return k;
  });
}

// Textanfang bis zur Ortsangabe: ohne führendes „steu. <nr>“, bis zum Etagen-Kürzel (eingeschlossen) bzw. vor dem ersten Wort mit Ziffer.
export function textanfang(ort) {
  let w = s(ort).replace(/^steu\.?\s*\d+\s*/i, '').split(/\s+/).filter(Boolean); const aus = [];
  for (const x of w) { if (EBENE.test(x)) { aus.push(x); break; } if (/\d/.test(x)) break; aus.push(x); }
  return aus.join(' ');
}

const art = (rolle, ms) => rolle === 'signalgeber'
  ? (ms.some(t => /blitz/i.test(`${s(t.ort)} ${s(t.typ)}`)) ? 'Blitzleuchte' : 'Sirene/Akustik')
  : ms.some(t => /damper/i.test(s(t.zweck))) ? 'Brandschutzklappe' : 'Sonstiges';

export function vorschlag(teilnehmer) {
  const alle = nurObjekte(teilnehmer), keys = schluessel(alle);
  // Schritt 1: gleiche MG (sonst gleiche Zone, nie vermischt) und gleiche Rolle
  const g1 = new Map();
  alle.forEach((t, i) => {
    if (!ROLLEN.includes(t.rolle)) return;
    const mg = t.mg != null ? s(t.mg) : '', zone = s(t.zone);
    const k = mg ? `mg:${mg}` : zone ? `zone:${zone}` : `einzel:${i}`;
    const key = `${t.rolle}|${k}`; if (!g1.has(key)) g1.set(key, { rolle: t.rolle, name: mg ? `MG ${mg}` : zone, ms: [] });
    g1.get(key).ms.push({ t, k: keys[i] });
  });
  // Schritt 2: Schritt-1-Gruppen mit gleichem Textanfang (und gleicher Rolle) zusammenführen
  const g2 = new Map();
  for (const g of g1.values()) {
    const pre = new Set(g.ms.map(m => textanfang(m.t.ort).toLowerCase())), p = pre.size === 1 ? [...pre][0] : '';
    const key = p ? `${g.rolle}|t:${p}` : `${g.rolle}|g:${g2.size}`;
    if (!g2.has(key)) g2.set(key, { rolle: g.rolle, prefix: p ? textanfang(g.ms[0].t.ort) : '', name: g.name, ms: [] });
    g2.get(key).ms.push(...g.ms);
  }
  let n = 0, ohne = 0;   // Liste vom 15.12.2026 (P1.5, E3): Gruppen ohne Namen werden durchnummeriert („Steuergruppe 1“, „Steuergruppe 2“)
  return [...g2.values()].map(g => {
    const ts = g.ms.map(m => m.t);
    const gruppe = g.prefix || g.name || (g.ms.length === 1 && s(ts[0].ort)) || `Steuergruppe ${++ohne}`;
    return { id: `sg${++n}`, gruppe, art: art(g.rolle, ts), text: g.prefix, mitglieder: g.ms.map(m => m.k) };
  });
}

const frisch = v => { let n = v.length + 1; while (v.some(g => g.id === `sg${n}`)) n++; return `sg${n}`; };
const kopie = v => (v || []).map(g => ({ ...g, mitglieder: [...g.mitglieder] }));
const ohneLeere = v => v.filter(g => g.mitglieder.length);

export function zusammenlegen(v, ids) {
  const w = kopie(v), zu = w.filter(g => (ids || []).includes(g.id)); if (zu.length < 2) return w;
  zu[0].mitglieder.push(...zu.slice(1).flatMap(g => g.mitglieder));
  return ohneLeere(w.filter(g => g === zu[0] || !zu.includes(g)));
}

export function aufteilen(v, id, mitglieder) {
  const w = kopie(v), q = w.find(g => g.id === id); if (!q) return w;
  const raus = q.mitglieder.filter(k => (mitglieder || []).includes(k)); if (!raus.length) return w;
  q.mitglieder = q.mitglieder.filter(k => !raus.includes(k));
  w.splice(w.indexOf(q) + 1, 0, { ...q, id: frisch(w), mitglieder: raus });
  return ohneLeere(w);
}

export function verschieben(v, schl, zielId) {
  const w = kopie(v), von = w.find(g => g.mitglieder.includes(schl)), ziel = w.find(g => g.id === zielId);
  if (!von || !ziel || von === ziel) return w;
  von.mitglieder = von.mitglieder.filter(k => k !== schl); ziel.mitglieder.push(schl);
  return ohneLeere(w);
}

// Format SFELD (web/js/anlage.js): { id, gruppe, art, anz, orte }, orte = Texte zeilenweise. idGen(gruppe, tnk) → neue Id (Vorgabe: Id des Vorschlags);
// tnk: Schlüssel der Mitglieder, die es im Import gibt (P1.11: daraus bildet sgFreigeben die Id über steuerId).
export function freigeben(v, teilnehmer, idGen) {
  const alle = nurObjekte(teilnehmer), keys = schluessel(alle), nach = new Map(keys.map((k, i) => [k, alle[i]]));
  return (v || []).map(g => {
    const ts = g.mitglieder.map(k => nach.get(k)).filter(Boolean);
    const da = g.mitglieder.filter(k => nach.has(k));   // tnk: Schlüssel der Teilnehmer – ein wiederholter Import schlägt sie nicht erneut vor (E6)
    return { id: idGen ? idGen(g, da) : g.id, gruppe: g.gruppe, art: g.art, anz: ts.length, orte: ts.map(t => s(t.ort) || s(t.adresse)).join('\n'), tnk: da.join('\n') };
  });
}

// P1.11 (Spec P1.6.2): Id einer freigegebenen Steuergruppe aus ihren Mitgliedern, damit zwei Geräte, die offline denselben Vorschlag freigeben,
// dasselbe Feld el_steuer_<id> schreiben (der Abgleich je Feld führt sie zusammen). Nur für Gruppen aus dem Import; von Hand oder aus einem Gerät
// angelegte Gruppen behalten ihre Id (s…g bzw. steuerId am Gerät, P1.10).
/** FNV-1a 32 Bit über die UTF-8-Bytes des Texts, Basis 36 (höchstens 7 Zeichen) */
export function fnv1a(text) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(String(text ?? ''))) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
const mitglied = l => (Array.isArray(l) ? l : String(l ?? '').split('\n')).map(k => String(k ?? '').trim()).filter(Boolean).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
/** 'sg' + fnv1a(sortierte Schlüssel, mit Zeilenumbruch verbunden). belegt: Map Id → tnk (Text, Liste oder Eintrag mit tnk) bzw. Liste von Einträgen
 *  { id, tnk } – Steuergruppen der Anlage und des Entwurfs. Ist die Id dort mit anderen Mitgliedern belegt (Kollision; auch eine Gruppe ohne tnk),
 *  folgt _2, _3 … (Unterstrich, weil Feldnamen FELD_OK erfüllen müssen). Dieselben Mitglieder → dieselbe Id. Länge höchstens 14. */
export function steuerId(tnk, belegt = new Map()) {
  const M = mitglied(tnk), text = M.join('\n'), basis = 'sg' + fnv1a(text);
  const B = belegt instanceof Map ? belegt : new Map(nurObjekte(belegt).map(x => [String(x.id), x]));
  const von = x => mitglied(x && typeof x === 'object' && !Array.isArray(x) ? x.tnk : x).join('\n');
  let id = basis;
  for (let n = 2; B.has(id) && von(B.get(id)) !== text; n++) id = `${basis}_${n}`;
  return id;
}

// Geräte-Vorschläge aus dem Import (Task E4): geraete [{kat, unterart, bez, typ}], akkus [{typ}] → [{ id, ziel, kat, unterart, bez, typ, akkutyp?, bem? }].
// Netzteile gehören nach „Netzteile und Akkus“ (ziel netz) und bekommen den Akkutyp; alle übrigen Geräte gehen in die Geräteliste.
export function geraeteVorschlag(geraete, akkus) {
  const G = nurObjekte(geraete), K = nurObjekte(akkus).map(x => s(x.typ)).filter(Boolean);
  const out = G.map(g => ({ ziel: g.kat === 'netzteil' ? 'netz' : 'geraeteliste', kat: s(g.kat) || 'sonstige', unterart: s(g.unterart), bez: s(g.bez), typ: s(g.typ) }));
  const netz = out.filter(g => g.ziel === 'netz');
  if (K.length && !netz.length) { const n = { ziel: 'netz', kat: 'netzteil', unterart: '', bez: 'Akkus der Zentrale', typ: '' }; out.unshift(n); netz.push(n); }
  if (K.length) netz.forEach((n, i) => { n.akkutyp = K[Math.min(i, K.length - 1)]; });
  if (K.length > netz.length) { const rest = K.slice(netz.length); netz[0].bem = `weitere Akkus: ${rest.join(', ')}`; }
  return out.map((g, i) => ({ id: `gv${i + 1}`, ...g }));
}

// Vorschlag aus einem Import (E4, Abschluss E6). P: Ergebnis des Imports ({ teilnehmer, geraete, akkus, fmt }).
// o.mitGruppen: Anlagentyp mit Steuergruppen (sonst gruppen: [] und nur Geräte); o.steuer: Steuergruppen in Anlage und Entwurf –
// Teilnehmer, deren Schlüssel in tnk einer freigegebenen Gruppe steht (bzw. deren Ort in orte einer Gruppe ohne tnk), werden nicht erneut vorgeschlagen;
// o.geraeteDa: Set „ziel|bez“ (klein) bereits übernommener Geräte. → { gruppen, tn, geraete, fmt } oder null, wenn nichts vorzuschlagen ist.
export function importVorschlag(P, o = {}) {
  const tn = o.mitGruppen ? nurObjekte(P?.teilnehmer).filter(t => ROLLEN.includes(t.rolle)) : [], keys = schluessel(tn);
  const tnk = new Set(), orte = new Set();
  for (const x of nurObjekte(o.steuer)) { if (s(x.tnk)) s(x.tnk).split('\n').forEach(k => tnk.add(k)); else s(x.orte).split(/\r?\n/).map(z => z.trim().toLowerCase()).filter(Boolean).forEach(z => orte.add(z)); }
  const ort = new Map(keys.map((k, i) => [k, (s(tn[i].ort) || s(tn[i].adresse)).toLowerCase()]));
  const gruppen = vorschlag(tn).map(g => ({ ...g, mitglieder: g.mitglieder.filter(k => !tnk.has(k) && !orte.has(ort.get(k))) })).filter(g => g.mitglieder.length);
  const da = o.geraeteDa || new Set(), geraete = geraeteVorschlag(P?.geraete, P?.akkus).filter(g => !da.has(`${g.ziel}|${g.bez.toLowerCase()}`));
  return gruppen.length || geraete.length ? { gruppen, tn, geraete, fmt: s(P?.fmt) } : null;
}
// Rückfrage vor dem Ersetzen: nur wenn ein offener Gruppen-Vorschlag vom neuen abweicht (z. B. von Hand bearbeitet).
export function ersetzenFragen(alt, neu) {
  const a = alt?.gruppen || []; return a.length > 0 && JSON.stringify(a) !== JSON.stringify(neu?.gruppen || []);
}
// „Behalten“: alter Vorschlag bleibt; Geräte des neuen Imports kommen dazu (gleiche Bezeichnung und Ziel nicht doppelt, eigene Id).
export function vorschlagBehalten(alt, neu) {
  const G = [...(alt?.geraete || [])], da = new Set(G.map(g => `${g.ziel}|${s(g.bez).toLowerCase()}`)), ids = new Set(G.map(g => g.id));
  for (const g of neu?.geraete || []) { const k = `${g.ziel}|${s(g.bez).toLowerCase()}`; if (da.has(k)) continue; da.add(k); let n = G.length + 1; while (ids.has(`gv${n}`)) n++; ids.add(`gv${n}`); G.push({ ...g, id: `gv${n}` }); }
  return { ...alt, geraete: G };
}

// Teilnehmer für die Ringliste (tn_*, Anlage teilnehmer) – Final-Review Paket E: nur wenn der Import auch die Melder als Teilnehmer liefert
// (Inspire, Hekatron, Hertek, Esser), und nur Einträge mit Ring. NF-Datenbank und NF-Export liefern nur Steuerungen/Signalgeber/Eingänge →
// [] (Ringliste bleibt aus den Meldegruppen abgeleitet); Kanäle der Zentrale (Inspire, Ring leer) gehören nur in den Vorschlag.
export function ringTeilnehmer(teilnehmer) {
  const T = nurObjekte(teilnehmer); return T.some(t => t.rolle === 'melder') ? T.filter(t => s(t.ring) !== '') : [];
}
