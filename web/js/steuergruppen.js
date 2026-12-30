// BMA Servicebuch – Steuergruppen-Vorschlag aus importierten Teilnehmern (Liste 14.12., Task E3). Rein, importiert nur das reine Modul steuerarten.js.
import { artAusImport, artAusMeldung, artAusMeldungen, istUebertragung, schaltAusTyp, ueErkennen, artVon, MELDUNG } from './steuerarten.js';
export { ueErkennen };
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

const ohneNr = ort => s(ort).replace(/^steu\.?\s*\d+\s*/i, ''), LEER = /^kein (?:zusatz)?text$/i;
/** Ortstext ohne Aussage: leer, „kein Zusatztext“ (Esser) oder nur eine Nummer („Steuerung 104“) */
const ohneText = ort => { const t = s(ort); return !t || LEER.test(t) || PLATZHALTER.test(t); };

// Textanfang bis zur Ortsangabe: ohne führendes „steu. <nr>“, bis zum Etagen-Kürzel (eingeschlossen) bzw. vor dem ersten Wort mit Ziffer.
export function textanfang(ort) {
  let w = ohneNr(ort).split(/\s+/).filter(Boolean); const aus = [];
  for (const x of w) { if (EBENE.test(x)) { aus.push(x); break; } if (/\d/.test(x)) break; aus.push(x); }
  return aus.join(' ');
}

// 29.12.2026: Art der Gruppe aus ihren Teilnehmern – eine Übertragung geht vor, sonst die erste erkannte Art
const art = (rolle, ms) => { const A = ms.map(artAusImport).filter(Boolean); if (rolle === 'signalgeber' && A.includes('Blitzleuchte')) return 'Blitzleuchte'; return A.find(istUebertragung) || A[0] || 'Sonstiges'; };

// ---------- 29.12.2026: Angaben aus dem Import (t.sg am Teilnehmer) – Nummer, Zentrale, Ausgang, Anschluss, Auslösung
export const ANGABEN = { nr: 'Nr.', znr: 'Zentrale', schalt: 'Ausgang', kontakt: 'Kontaktart', ruhe: 'Ansteuerung', ueberw: 'Leitung überwacht', anschluss: 'Anschluss', durch: 'Auslösung durch' };
const einig = W => { const V = [...new Set(W.map(s))]; return V.length === 1 ? V[0] : ''; };
/** Nummern kurz: ['101','102','103','200'] → „101–103, 200“ */
const nrText = L => { const N = [...new Set(L.map(s).filter(Boolean))]; if (!N.every(x => /^\d+$/.test(x))) return N.join(', ');
  const Z = N.map(Number).sort((a, b) => a - b), out = []; for (let i = 0; i < Z.length;) { let j = i; while (Z[j + 1] === Z[j] + 1) j++; if (j - i >= 2) out.push(`${Z[i]}–${Z[j]}`); else for (let k = i; k <= j; k++) out.push(String(Z[k])); i = j + 1; } return out.join(', '); };
const anschlussVon = t => s(t.sg?.anschluss) || (s(t.ring) ? [`Ring ${s(t.ring)}`, s(t.adresse) ? `Adresse ${s(t.adresse)}` : '', s(t.typ)].filter(Boolean).join(' · ') : '');
/** Angaben einer Gruppe aus ihren Teilnehmern: nur, was für alle gleich ist; Nummern werden gesammelt. Leere Angaben fehlen. */
export function angabenVon(ts) {
  const T = nurObjekte(ts), out = {}; if (!T.length) return out;
  const setze = (k, v) => { if (s(v)) out[k] = s(v).slice(0, 200); };
  setze('nr', nrText(T.map(t => t.sg?.nr))); setze('znr', einig(T.map(t => t.zentrale)));
  setze('schalt', einig(T.map(t => s(t.sg?.schalt) || schaltAusTyp(t.typ)))); for (const k of ['kontakt', 'ruhe', 'ueberw', 'durch']) setze(k, einig(T.map(t => t.sg?.[k])));
  setze('anschluss', einig(T.map(anschlussVon)) || (einig(T.map(t => t.ring)) ? `Ring ${einig(T.map(t => t.ring))}` : ''));
  return out;
}
/** Zuordnung der Steuermatrix aus dem Import (ohne steuer): { art: 'mg', mg: […] } bzw. { art: 'stoerung' }; null, wenn die Datei nichts Eindeutiges nennt */
export function matrixAusImport(ts) {
  const T = nurObjekte(ts), M = [...new Set(T.flatMap(t => t.sg?.mg || []))].sort((a, b) => a - b), basis = { bereiche: [], refs: [], frei: [], bedingung: 'jeder' };
  if (M.length) return { ...basis, art: 'mg', mg: M };
  return T.length && T.every(t => t.sg?.ausl === 'stoerung') ? { ...basis, art: 'stoerung', mg: [] } : null;
}

/** Zuordnung der Steuermatrix zu einer übernommenen Gruppe: { id, z } – die Id folgt der Steuergruppe, damit zwei Geräte dasselbe Feld schreiben; null ohne Angabe in der Datei */
export function importZuordnung(steuerId, g, tn) {
  const alle = nurObjekte(tn), keys = schluessel(alle), M = new Set((g?.mitglieder || []).map(String)), z = matrixAusImport(alle.filter((t, i) => M.has(keys[i])));
  return z ? { id: `imp_${steuerId}`, z: { ...z, steuer: [steuerId] } } : null;
}

export function vorschlag(teilnehmer) {
  const alle = nurObjekte(teilnehmer), keys = schluessel(alle);
  // Schritt 1: gleiche MG (sonst gleiche Zone, nie vermischt) und gleiche Rolle; eine Steuergruppe der Zentrale (sg.fest, Esser) bleibt für sich
  const g1 = new Map();
  alle.forEach((t, i) => {
    if (!ROLLEN.includes(t.rolle)) return;
    const mg = t.mg != null ? s(t.mg) : '', zone = s(t.zone);
    const k = t.sg?.fest ? `fest:${i}` : mg ? `mg:${mg}` : zone ? `zone:${zone}` : `einzel:${i}`;
    const key = `${t.rolle}|${k}`; if (!g1.has(key)) g1.set(key, { rolle: t.rolle, name: t.sg?.fest ? '' : mg ? `MG ${mg}` : zone, fest: !!t.sg?.fest, ms: [] });
    g1.get(key).ms.push({ t, k: keys[i] });
  });
  // Schritt 2: Schritt-1-Gruppen mit gleichem Textanfang (und gleicher Rolle, Art und gleichem Ausgang) zusammenführen
  const g2 = new Map();
  for (const g of g1.values()) {
    const pre = new Set(g.ms.map(m => ohneText(m.t.ort) ? '' : textanfang(m.t.ort).toLowerCase())), p = !g.fest && pre.size === 1 ? [...pre][0] : '', ts = g.ms.map(m => m.t), an = angabenVon(ts);
    const key = p ? `${g.rolle}|t:${p}|${art(g.rolle, ts)}|${['schalt', 'kontakt', 'ruhe', 'ueberw'].map(k => an[k] || '').join('|')}` : `${g.rolle}|g:${g2.size}`;
    if (!g2.has(key)) g2.set(key, { rolle: g.rolle, prefix: p ? textanfang(g.ms[0].t.ort) : '', name: g.name, ms: [] });
    g2.get(key).ms.push(...g.ms);
  }
  let n = 0, ohne = 0;   // Liste vom 15.12.2026 (P1.5, E3): Gruppen ohne Namen werden durchnummeriert („Steuergruppe 1“, „Steuergruppe 2“)
  return [...g2.values()].map(g => {
    const ts = g.ms.map(m => m.t), nr = nrText(ts.map(t => t.sg?.nr));
    const orte = [...new Set(ts.map(t => ohneNr(t.ort).replace(/\s+/g, ' ')))];   // ein Ausgang oder überall derselbe Text: nichts abschneiden („Aufzug Anbau TH9“)
    const gruppe = (g.prefix && orte.length === 1 ? orte[0] : g.prefix) || g.name || (g.ms.length === 1 && !ohneText(ts[0].ort) && s(ts[0].ort)) || (nr ? `Steuerung ${nr}` : `Steuergruppe ${++ohne}`);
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

// Format der Steuergruppen (web/js/steuerdialog.js): { id, gruppe, art, anz, orte }, orte = Texte zeilenweise. idGen(gruppe, tnk) → neue Id (Vorgabe: Id des Vorschlags);
// tnk: Schlüssel der Mitglieder, die es im Import gibt (P1.11: daraus bildet sgUebernehmen die Id über steuerId).
export function freigeben(v, teilnehmer, idGen) {
  const alle = nurObjekte(teilnehmer), keys = schluessel(alle), nach = new Map(keys.map((k, i) => [k, alle[i]]));
  return (v || []).map(g => {
    const ts = g.mitglieder.map(k => nach.get(k)).filter(Boolean);
    const da = g.mitglieder.filter(k => nach.has(k));   // tnk: Schlüssel der Teilnehmer – ein wiederholter Import schlägt sie nicht erneut vor (E6)
    return { id: idGen ? idGen(g, da) : g.id, gruppe: g.gruppe, art: g.art, anz: ts.length, orte: ts.map(t => s(t.ort) || s(t.adresse)).join('\n'), tnk: da.join('\n'), ...angabenVon(ts),
      ...(istUebertragung(g) && s(g.ue) ? { ue: s(g.ue), meldungen: [MELDUNG[g.art] || g.gruppe] } : {}) };   // 3.4 B4: Zuordnung zur ÜE per Auswahl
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
// Import & Zentrale (20.12.2026, Task 8): o.netzgeraete = Netzgerät-Baugruppen der Zentrale ({ typ, znr, sn, steckplatz, hersteller }) werden zusätzlich
// ein Netzteil (Verweis bg = Seriennummer bzw. „<znr>#<steckplatz>“, im Geräteverzeichnis nur einmal gezählt); o.akkuStd = { anz, ah } aus dem Katalog
// (bzw. b.akku je Netzgerät) belegt deren Akkus, wenn der Import keine liefert.
export function geraeteVorschlag(geraete, akkus, o = {}) {
  const G = nurObjekte(geraete), KA = nurObjekte(akkus).filter(x => s(x.typ)), K = KA.map(x => s(x.typ));
  const NG = nurObjekte(o.netzgeraete).map(b => ({ ziel: 'netz', kat: 'netzteil', unterart: '', bez: `Netzgerät Zentrale ${s(b.znr) || '1'}`, typ: s(b.typ), znr: s(b.znr) || '1',
    bg: s(b.sn) && !/^[0?-]$/.test(s(b.sn)) ? s(b.sn) : `${s(b.znr) || '1'}#${s(b.steckplatz)}`, ...(s(b.hersteller) ? { hersteller: s(b.hersteller) } : {}), _akku: b.akku || o.akkuStd || null }));
  const out = [...NG, ...G.map(g => ({ ziel: g.kat === 'netzteil' ? 'netz' : 'geraeteliste', kat: s(g.kat) || 'sonstige', unterart: s(g.unterart), bez: s(g.bez), typ: s(g.typ) }))];
  const netz = out.filter(g => g.ziel === 'netz');
  if (K.length && !netz.length) { const n = { ziel: 'netz', kat: 'netzteil', unterart: '', bez: 'Akkus der Zentrale', typ: '' }; out.unshift(n); netz.push(n); }
  if (K.length) netz.forEach((n, i) => { const x = KA[Math.min(i, K.length - 1)]; n.akkutyp = s(x.typ); if (x.anz) n.akkuanz = x.anz; if (x.ah) n.ah = x.ah; });   // 4.5 A4: Anzahl und Kapazität eindeutig aus dem Import
  if (K.length > netz.length) { const rest = K.slice(netz.length); netz[0].bem = `weitere Akkus: ${rest.join(', ')}`; }
  for (const n of NG) { const std = n._akku; delete n._akku; if (std?.anz && std?.ah && !n.akkutyp && !n.akkuanz) { n.akkuanz = String(std.anz); n.ah = String(std.ah); } }   // je Netzgerät: akku der Zentrale, sonst o.akkuStd
  return out.map((g, i) => ({ id: `gv${i + 1}`, ...g }));
}

// Vorschlag aus einem Import (E4, Abschluss E6). P: Ergebnis des Imports ({ teilnehmer, geraete, akkus, fmt }).
// o.mitGruppen: Anlagentyp mit Steuergruppen (sonst gruppen: [] und nur Geräte); o.steuer: Steuergruppen in Anlage und Entwurf –
// Teilnehmer, deren Schlüssel in tnk einer freigegebenen Gruppe steht (bzw. deren Ort in orte einer Gruppe ohne tnk), werden nicht erneut vorgeschlagen;
// o.geraeteDa: Set „ziel|bez“ (klein) bereits übernommener Geräte. → { gruppen, tn, geraete, fmt } oder null, wenn nichts vorzuschlagen ist.
/** Angaben einer Steuerung des Imports (P.steuerungen) als sg; anschluss kommt als Text (Esser) oder { modul, pos, anschluss } (DataCenter) */
const sgAus = x => { const an = x.anschluss && typeof x.anschluss === 'object' ? [s(x.anschluss.modul), s(x.anschluss.pos) ? `Position ${s(x.anschluss.pos)}` : '', s(x.anschluss.anschluss) ? `Anschluss ${s(x.anschluss.anschluss)}` : ''].filter(Boolean).join(' · ') : s(x.anschluss);
  return Object.fromEntries(Object.entries({ nr: s(x.nr), kontakt: kontaktAus(x.kontakt), schalt: s(x.schalt), ruhe: s(x.ruhe), ueberw: s(x.ueberw) || (x.ueberwacht ? 'Ja' : ''), durch: s(x.durch), anschluss: an, mg: x.mg?.length ? x.mg : null, ausl: s(x.ausl), fest: !!x.fest }).filter(([, v]) => v)); };
/** „Schließer (n.o.)“ → Schließer, „n.c.“ → Öffner */
const kontaktAus = v => /wechsler|umschalt/i.test(s(v)) ? 'Wechsler' : /schlie|n\.?\s*o\b/i.test(s(v)) ? 'Schließer' : /öffner|n\.?\s*c\b/i.test(s(v)) ? 'Öffner' : s(v);
const zn = x => s(x.zentrale) || '1';
/** Gehört die Steuerung x zum Teilnehmer t? Gleiche Zentrale (soweit bekannt) und gleicher Ring; dann gleiche Nummer, ohne Nummer gleiche Position */
const gehoert = (x, t) => (!s(x.zentrale) || zn(x) === zn(t)) && s(x.ring) === s(t.ring) && (s(x.nr) && s(t.nr) && !x.fest ? s(x.nr) === s(t.nr) : s(x.pos) !== '' && s(x.pos) === s(t.pos));
/** 16.12.2026 (4.5), 29.12.2026: Steuerungen des Imports, die noch nicht als Teilnehmer (steuerung/signalgeber) dastehen – Ausgänge der Zentrale, weitere Ausgänge
 *  eines Moduls, Steuergruppen auf einem Koppler. Adresse „S<nr>“ bzw. die Adresse am Ring macht den Schlüssel stabil. */
export function steuerungenOhneRing(P) {
  const T = nurObjekte(P?.teilnehmer).filter(t => ROLLEN.includes(t.rolle)), da = new Set(), X = nurObjekte(P?.steuerungen);
  return X.filter(x => { if (s(x.ring) && T.some(t => gehoert(x, t)) && !(x.fest && X.filter(y => y.fest && y.ring === x.ring && s(y.pos) === s(x.pos)).length > 1)) return false;
    const k = s(x.nr) ? `${zn(x)}|${s(x.nr)}` : ''; if (k && da.has(k)) return false; if (k) da.add(k); return true; })
    .map((x, i) => { const amRing = s(x.ring) && !x.fest, sg = sgAus(x);
      return { zentrale: zn(x), ring: amRing ? s(x.ring) : '', adresse: amRing ? s(x.adresse ?? x.pos) : `S${s(x.nr) || s(x.kennung) || `#${i + 1}`}`, nr: s(x.nr), rolle: x.rolle || (/sirene|blitz|signal/i.test(`${s(x.subtyp)} ${s(x.text)}`) ? 'signalgeber' : 'steuerung'),
        ort: s(x.text), ...(s(x.typ) ? { typ: s(x.typ) } : {}), ...(s(x.subtyp) ? { subtyp: s(x.subtyp) } : {}), ...(s(x.konfig) ? { konfig: s(x.konfig) } : {}), ...(s(x.zweck) ? { zweck: s(x.zweck) } : {}), ...(s(x.zone) ? { zone: s(x.zone) } : {}), ...(Object.keys(sg).length ? { sg } : {}) }; });
}
/** 29.12.2026: alle Steuerungen und Signalgeber eines Imports mit ihren Angaben (t.sg) – Grundlage des Vorschlags. Teilnehmer des Imports bleiben unverändert. */
export function steuerTeilnehmer(P) {
  const X = nurObjekte(P?.steuerungen), rest = steuerungenOhneRing(P), viele = x => x.fest && X.filter(y => y.fest && y.ring === x.ring && s(y.pos) === s(x.pos)).length > 1;
  const T = nurObjekte(P?.teilnehmer).filter(t => ROLLEN.includes(t.rolle)).flatMap(t => {
    const x = X.find(y => s(y.ring) && gehoert(y, t)); if (x && viele(x)) return [];   // mehrere Steuergruppen an einem Koppler: jede steht für sich
    const eigen = s(t.sg?.nr) || ((s(t.ort).match(/^steu\.?\s*0*(\d+)/i) || [])[1] || (t.rolle !== 'steuerung' ? '' : t.mg != null ? s(t.mg) : t.nr != null ? s(t.nr) : (s(t.ort).match(/^Steuerung\s+0*(\d+)$/i) || s(t.zone).match(/^Steuerzone (\d+)$/) || [])[1] || '')), sg = { ...(eigen ? { nr: eigen } : {}), ...(t.sg || {}), ...(x ? sgAus(x) : {}) };
    return [{ ...t, ...(x?.fest && s(x.text) ? { ort: s(x.text) } : {}), ...(x?.fest && s(x.konfig) ? { konfig: s(x.konfig) } : {}), ...(Object.keys(sg).length ? { sg } : {}) }]; });
  return [...T, ...rest];
}
export function importVorschlag(P, o = {}) {
  const tn = o.mitGruppen ? steuerTeilnehmer(P) : [], keys = schluessel(tn);
  const tnk = new Set(), orte = new Set();
  for (const x of nurObjekte(o.steuer)) { if (s(x.tnk)) s(x.tnk).split('\n').forEach(k => tnk.add(k)); else s(x.orte).split(/\r?\n/).map(z => z.trim().toLowerCase()).filter(Boolean).forEach(z => orte.add(z)); }
  const ort = new Map(keys.map((k, i) => [k, (s(tn[i].ort) || s(tn[i].adresse)).toLowerCase()]));
  // 29.12.2026: eine schon übernommene Gruppe erscheint wieder, wenn der Import eine Angabe kennt, die an ihr noch leer ist (Nummer, Ausgang, Anschluss …) –
  // nur bei gleichen Mitgliedern: eine von Hand zusammengelegte oder aufgeteilte Gruppe käme sonst bei jedem Import wieder
  const nach = new Map(keys.map((k, i) => [k, tn[i]])), ergaenzbar = g => { const h = nurObjekte(o.steuer).find(x => { const H = new Set(tnkListe(x)); return g.mitglieder.every(k => H.has(k)) && [...H].filter(k => nach.has(k)).length === g.mitglieder.length; });
    return !!h && !!ergaenzungAus(h, ergaenzungAnwenden(h, { felder: importFelder(g, g.mitglieder.map(k => nach.get(k))) })); };
  const gruppen = vorschlag(tn).map(g => ({ ...g, alle: g.mitglieder, mitglieder: g.mitglieder.filter(k => !tnk.has(k) && !orte.has(ort.get(k))) }))
    .map(({ alle, ...g }) => g.mitglieder.length ? g : ergaenzbar({ ...g, mitglieder: alle }) ? { ...g, mitglieder: alle } : null).filter(Boolean);
  // tragen alle Gruppen eine Nummer, stehen sie danach geordnet – sonst in der Reihenfolge der Datei
  { const ord = new Map(gruppen.map(g => { const t = nach.get(g.mitglieder[0]), n = parseInt(t?.sg?.nr, 10); return [g, [+t?.zentrale || 0, n]]; }));
    if ([...ord.values()].every(x => Number.isFinite(x[1]))) gruppen.sort((a, b) => ord.get(a)[0] - ord.get(b)[0] || ord.get(a)[1] - ord.get(b)[1]); }
  const da = o.geraeteDa || new Set(), geraete = geraeteVorschlag(P?.geraete, P?.akkus, { netzgeraete: o.netzgeraete, akkuStd: o.akkuStd }).filter(g => !da.has(`${g.ziel}|${g.bez.toLowerCase()}`));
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

// ---- P2.1 (Spec P2): Gegenüberstellung von Import-Vorschlag und vorhandenen Steuergruppen (rein, Kopie der Textregeln in Modulen ohne Imports, R15) ----
export const SCHWELLE = 0.6;
/** Wörter eines Texts: klein, ä→ae ö→oe ü→ue ß→ss, Punkte und Bindestriche weg, an Leerzeichen/Satzzeichen getrennt. */
export function textWoerter(text) {
  return s(text).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[.\-]/g, '')
    .split(/[^a-z0-9]+/).filter(Boolean);
}
const zeilen = o => (Array.isArray(o) ? o : String(o ?? '').split(/\r?\n/)).map(z => s(z)).filter(Boolean);
// Review P2.3: allgemeine Wörter zählen beim Vergleich nicht („Steuerung Lüftung“ ↔ „Steuerung Zentrale“, „Steuergruppe 1“ ↔ „Steuergruppe 2“)
export const ALLGEMEIN = new Set(['steuerung', 'ansteuerung', 'steuergruppe', 'steu', 'gruppe', 'sg']);
// Geschosse: kg, ug, eg, og, dg, auch mit Nummer („1og“ aus „1.OG“, „1. OG“ → „1“ „og“ wird zu „1og“)
const GESCHOSS = /^\d*(kg|ug|eg|og|dg)$/;
function vergleichsWoerter(g) {
  const w = textWoerter([s(g?.gruppe), ...zeilen(g?.orte).map(textanfang)].join(' ')), out = [];
  for (let i = 0; i < w.length; i++) {
    if (/^\d+$/.test(w[i]) && /^(kg|ug|eg|og|dg)$/.test(w[i + 1] || '')) { out.push(w[i] + w[i + 1]); i++; continue; }
    if (!ALLGEMEIN.has(w[i])) out.push(w[i]);
  }
  return [...new Set(out)];
}
const passt = (x, y) => { const [k, l] = x.length <= y.length ? [x, y] : [y, x]; return k === l || (k.length >= 2 && l.startsWith(k)); };
/** Ähnlichkeit zweier Gruppen { gruppe, orte (Text zeilenweise oder Liste), art }: gemeinsame Wörter / Wörter der kürzeren Seite, gleiche Art +0,2, ungleiche −0,3.
 *  Allgemeine Wörter (ALLGEMEIN) zählen nicht; ohne gemeinsames Fachwort (nicht Geschoss, nicht Zahl) oder mit verschiedenen Geschossen auf beiden Seiten → 0. */
export function textAehnlich(a, b) {
  const A = vergleichsWoerter(a), B = vergleichsWoerter(b); if (!A.length || !B.length) return 0;
  const gA = A.filter(x => GESCHOSS.test(x)), gB = B.filter(x => GESCHOSS.test(x));
  const gleichG = (x, y) => x === y || (/^\D/.test(x) && y.endsWith(x)) || (/^\D/.test(y) && x.endsWith(y));   // „OG“ ohne Nummer passt zu „1og“
  if (gA.length && gB.length && !gA.some(x => gB.some(y => gleichG(x, y)))) return 0;
  if (!A.some(x => !GESCHOSS.test(x) && !/^\d+$/.test(x) && B.some(y => !GESCHOSS.test(y) && passt(x, y)))) return 0;
  const [k, l] = A.length <= B.length ? [A, B] : [B, A];
  const wert = k.filter(x => l.some(y => passt(x, y))).length / k.length + (s(a?.art) === s(b?.art) ? 0.2 : -0.3);
  return Math.round(wert * 1000) / 1000;
}
const tnkListe = g => (Array.isArray(g?.tnk) ? g.tnk : s(g?.tnk).split('\n')).map(k => s(k)).filter(Boolean);
const ortVon = t => s(t?.ort) || s(t?.adresse);
/** Vorbelegung der Zuordnung. vorschlag: [{ id, gruppe, art, mitglieder }], vorhandene: [{ id, gruppe, art, anz, orte, tnk }], tn: Teilnehmer des Imports (für die Orte).
 *  → { zuordnung: [{ vid, wahl: 'neu'|'zu'|'ignorieren', ziel?, grund, wert }], nurAnlage: [id] } */
export function gegenueberstellung(vorschlag, vorhandene, tn) {
  const V = nurObjekte(vorschlag), H = nurObjekte(vorhandene).filter(h => h.id != null && s(h.id) !== '').map(h => ({ ...h, id: String(h.id) })), alle = nurObjekte(tn), keys = schluessel(alle), ort = new Map(keys.map((k, i) => [k, ortVon(alle[i])])), nachT = new Map(keys.map((k, i) => [k, alle[i]]));
  const zuordnung = [], ueber = new Set(), ziele = new Set(), mehrfach = new Set(keys.filter(k => /#\d+$/.test(k)).map(k => k.replace(/#\d+$/, '')));
  for (const v of V) {
    const mk = (v.mitglieder || []).map(String), mset = new Set(mk);
    let best = null; const vn = s(angabenVon(mk.map(k => nachT.get(k)).filter(Boolean)).nr);
    for (const h of H) { const n = tnkListe(h).filter(k => mset.has(k) && !(s(h.nr) && vn && s(h.nr) !== vn && mehrfach.has(k.replace(/#\d+$/, '')))).length;   // „#2“ hängt an der Reihenfolge der Datei: dort entscheidet die Nummer
      if (n) ueber.add(h.id); if (n > (best?.n || 0) || (n && n === best.n && h.id < best.h.id)) best = { h, n }; }
    if (best) { zuordnung.push({ vid: v.id, wahl: 'zu', ziel: best.h.id, grund: 'gleiche Teilnehmer', wert: best.n / mk.length }); ziele.add(best.h.id); continue; }
    // 29.12.2026: dieselbe Nummer an derselben Zentrale bzw. dieselbe Übertragung (nur, wenn es sie genau einmal gibt)
    const an = angabenVon(mk.map(k => nachT.get(k)).filter(Boolean)), eine = f => { const T = H.filter(f); return T.length === 1 ? T[0] : null; };
    const gn = an.nr && eine(h => s(h.nr) === an.nr && (s(h.znr) || '1') === (an.znr || '1'));
    const gu = !gn && Object.hasOwn(MELDUNG, v.art) && V.filter(x => x.art === v.art).length === 1 && eine(h => artVon(h) === v.art && !s(h.nr) && !ziele.has(h.id));
    if (gn || gu) { const h = gn || gu; zuordnung.push({ vid: v.id, wahl: 'zu', ziel: h.id, grund: gn ? `gleiche Nr. ${an.nr}` : 'gleiche Übertragung', wert: 1 }); ziele.add(h.id); continue; }
    const a = { gruppe: v.gruppe, art: v.art, orte: mk.map(k => ort.get(k)).filter(Boolean) };
    let top = null;
    for (const h of H) {
      const w = textAehnlich(a, h), d = Math.abs((Number(h.anz) || 0) - mk.length);
      if (!top || w > top.w || (w === top.w && (d < top.d || (d === top.d && h.id < top.h.id)))) top = { h, w, d };
    }
    if (top && top.w >= SCHWELLE) { zuordnung.push({ vid: v.id, wahl: 'zu', ziel: top.h.id, grund: `ähnlicher Name: ${s(top.h.gruppe)}`, wert: top.w }); ziele.add(top.h.id); }
    else zuordnung.push({ vid: v.id, wahl: 'neu', grund: 'kein Treffer', wert: top ? top.w : 0 });
  }
  return { zuordnung, nurAnlage: H.map(h => h.id).filter(id => !ueber.has(id) && !ziele.has(id)) };
}

/** 29.12.2026: Felder, die ein Import an einer Gruppe füllen darf – nur, solange sie leer sind. Ein Platzhalter („Steuerung 1101“, „Steuergruppe 3“) gilt als leerer Name,
 *  seine Art „Sonstiges“ als leere Art. */
const PLATZHALTER = /^(Steuer(ung|gruppe) )?[\d–, ]+$/;
const feldLeer = (g, k) => k === 'gruppe' ? !s(g?.gruppe) || PLATZHALTER.test(s(g.gruppe)) : k === 'art' ? !s(g?.art) || (g.art === 'Sonstiges' && PLATZHALTER.test(s(g.gruppe))) : !s(g?.[k]);
const FUELLBAR = ['art', 'gruppe', ...Object.keys(ANGABEN)];   // Art vor Name: ob sie leer ist, hängt am Platzhalternamen
export const importFelder = (g, ts) => ({ ...angabenVon(ts), ...(s(g?.art) && g.art !== 'Sonstiges' ? { art: g.art } : {}), ...(s(g?.gruppe) && !PLATZHALTER.test(s(g.gruppe)) ? { gruppe: s(g.gruppe) } : {}) });
/** „Zu bestehender Gruppe“ ergänzt nur: tnk vereinigt (vorhandene zuerst); mit anzOrte anz = max(anz, Mitglieder nach Vereinigung) und fehlende Orte angehängt.
 *  Ausgefüllte Felder bleiben unverändert, leere füllt der Import (importFelder); das Original wird nicht verändert.
 *  P2.3: dieselbe Regel wie ergaenzungAnwenden (Ergänzung { tnk, orte?, anz? } aus den Mitgliedern des Vorschlags). */
export function zuordnenAnwenden(gruppe, vorschlagGruppe, tn, { anzOrte = false } = {}) {
  const alle = nurObjekte(tn), keys = schluessel(alle), nach = new Map(keys.map((k, i) => [k, alle[i]]));
  const neu = (vorschlagGruppe?.mitglieder || []).map(String).filter(k => nach.has(k));
  if (!neu.length) return { ...gruppe };
  return ergaenzungAnwenden(gruppe, { tnk: neu.join('\n'), felder: importFelder(vorschlagGruppe, neu.map(k => nach.get(k))), ...(anzOrte ? { anz: 0, orte: neu.map(k => ortVon(nach.get(k))).filter(Boolean).join('\n') } : {}) });
}
const ortText = o => Array.isArray(o) ? o.join('\n') : String(o ?? '');
/** P2.3 (Spec P2, Speicherung je Ort): Ergänzung { tnk, anz?, orte? } auf eine Gruppe anwenden – tnk vereinigt (vorhandene zuerst);
 *  nur wenn anz oder orte angegeben sind: fehlende Orte angehängt (vorhandener Text bleibt im Wortlaut), anz = max(anz, ez.anz, Mitglieder nach Vereinigung).
 *  Für ez_steuer_<id> an der Prüfung (Bestandsgruppe in der IBN) und beim Abschluss (listenUebernahme). Original bleibt unverändert. */
export function ergaenzungAnwenden(gruppe, ez) {
  const neu = tnkListe(ez), mitAO = !!ez && typeof ez === 'object' && ('anz' in ez || 'orte' in ez);
  const F = ez?.felder && typeof ez.felder === 'object' ? ez.felder : null;
  const setzen = ez?.setzen && typeof ez.setzen === 'object' ? ez.setzen : null;   // 30.12.2026: Auswahl aus dem geführten Import { feld: [alt, neu] }
  if (!neu.length && !mitAO && !F && !setzen) return { ...gruppe };
  const tnk = [...new Set([...tnkListe(gruppe), ...neu])], out = { ...gruppe, ...(tnk.length ? { tnk: tnk.join('\n') } : {}) };
  if (F) for (const k of FUELLBAR) if (s(F[k]) && feldLeer(gruppe, k)) out[k] = F[k];
  if (setzen) for (const [k, w] of Object.entries(setzen)) if (Array.isArray(w) && ortText(gruppe?.[k]).trim() === s(w[0])) out[k] = w[1];   // inzwischen anders ausgefüllt: bleibt
  if (mitAO) {
    const text = ortText(gruppe?.orte), da = new Set(zeilen(text).map(o => o.toLowerCase())), neuO = [];
    for (const o of zeilen(ez.orte)) if (!da.has(o.toLowerCase())) { da.add(o.toLowerCase()); neuO.push(o); }
    out.anz = Math.max(Number(gruppe?.anz) || 0, Number(ez.anz) || 0, tnk.length); out.orte = [text, ...neuO].filter((x, i) => i ? true : x !== '').join('\n');
  }
  return out;
}
/** P2.3: Ergänzung zwischen einer Gruppe (basis) und ihrer ergänzten Fassung (neu, z. B. aus zuordnenAnwenden) → { tnk, anz?, orte? } nur mit dem Hinzugekommenen
 *  (anz und orte nur, wenn sie sich geändert haben); null, wenn nichts hinzukam. */
export function ergaenzungAus(basis, neu) {
  const alt = new Set(tnkListe(basis)), tnk = tnkListe(neu).filter(k => !alt.has(k)), out = {};
  if (tnk.length) out.tnk = tnk.join('\n');
  if (ortText(neu?.orte) !== ortText(basis?.orte) || (Number(neu?.anz) || 0) !== (Number(basis?.anz) || 0)) {
    const da = new Set(zeilen(basis?.orte).map(o => o.toLowerCase()));
    out.anz = Number(neu?.anz) || 0; out.orte = zeilen(neu?.orte).filter(o => !da.has(o.toLowerCase())).join('\n');
  }
  const felder = Object.fromEntries(FUELLBAR.filter(k => s(neu?.[k]) && s(neu[k]) !== s(basis?.[k]) && feldLeer(basis, k)).map(k => [k, neu[k]]));
  if (Object.keys(felder).length) out.felder = felder;
  return Object.keys(out).length ? out : null;
}
/** P2.3: wirksame Zuordnung der Karte – gespeicherte Wahl (sgv.zuordnung) je Vorschlag, sonst die Vorbelegung aus gegenueberstellung;
 *  eine Wahl „zu“ mit einem Ziel, das es nicht mehr gibt, fällt auf die Vorbelegung zurück. nurAnlage: vorhandene Gruppen ohne Import-Mitglied (tnk)
 *  und ohne Zuordnung. → { zuordnung: [{ vid, wahl, ziel?, grund, wert }], nurAnlage: [id] } */
export function zuordnungWirksam(vorschlag, vorhandene, tn, gespeichert) {
  const V = nurObjekte(vorschlag), H = nurObjekte(vorhandene).filter(h => h.id != null && s(h.id) !== ''), ids = new Set(H.map(h => String(h.id)));
  const vor = gegenueberstellung(V, H, tn), G = new Map(nurObjekte(gespeichert).map(z => [String(z.vid), z]));
  const zuordnung = vor.zuordnung.map(d => {
    const g = G.get(String(d.vid)); if (!g || !['neu', 'zu', 'ignorieren'].includes(g.wahl) || (g.wahl === 'zu' && !ids.has(String(g.ziel)))) return d;
    if (g.wahl === d.wahl && (g.wahl !== 'zu' || String(g.ziel) === d.ziel)) return d;
    return { vid: d.vid, wahl: g.wahl, ...(g.wahl === 'zu' ? { ziel: String(g.ziel) } : {}), grund: 'gewählt', wert: d.wert };
  });
  const M = new Set(V.flatMap(v => (v.mitglieder || []).map(String))), ziele = new Set(zuordnung.filter(z => z.wahl === 'zu').map(z => z.ziel));
  return { zuordnung, nurAnlage: H.map(h => String(h.id)).filter(id => !ziele.has(id) && !tnkListe(H.find(h => String(h.id) === id)).some(k => M.has(k))) };
}

// ---------- Lastenheft 16.12.2026 (3.4 B4): Übertragungseinrichtung – jede übertragene Meldung wird eine Steuerung
export const UE_VORSCHLAEGE = Object.values(MELDUNG);
const ueName = (ue, M) => `ÜE ${s(ue?.bez) || s(ue?.typ) || 'Übertragungseinrichtung'}: ${M.join(' + ')}`;
/** Steuergruppen zu den Meldungen einer ÜE (Gerät der Geräteaufstellung): Name „ÜE <Name>: <Meldung>“, Art je Meldung (Übertragung Brand, Störung …), Id stabil je ÜE und Meldung */
export const ueMeldungen = (ue, meldungen) => (meldungen || []).map(m => s(m)).filter(Boolean)
  .map(m => ({ id: steuerId(['ue:' + ue.id + ':' + m]), gruppe: ueName(ue, [m]), art: artAusMeldung(m), anz: 1, ue: ue.id, meldungen: [m] }));
/** mehrere ÜE-Steuerungen zu einer Gruppe (z. B. „Störung + Abschaltung“ auf einem Kontakt); Id, Anschluss und Kontakt der ersten bleiben */
export function ueZusammenfuehren(gruppen) {
  const G = nurObjekte(gruppen); if (!G.length) return null;
  const M = [...new Set(G.flatMap(g => g.meldungen || []))], ue = G[0].ue, name = String(G[0].gruppe || '').replace(/:.*$/, '');
  return { ...G[0], art: artAusMeldungen(M), meldungen: M, gruppe: `${name}: ${M.join(' + ')}`, anz: 1, ue };
}
/** Meldungen eines ÜE-Geräts mit den Steuergruppen abgleichen → { neu: Gruppen anzulegen, weg: Ids zu löschen, aendern: Gruppen mit weniger Meldungen }
 *  (vorher: Gerät vor der Änderung). Gelöscht bzw. geändert wird erst nach Rückfrage (Oberfläche). */
export function ueAbgleich(g, vorher, steuer) {
  const jetzt = (g?.meldungen || []).map(s).filter(Boolean), raus = new Set((vorher?.meldungen || []).map(s).filter(m => m && !jetzt.includes(m)));
  const eigene = nurObjekte(steuer).filter(x => x.ue === g.id);
  const neu = ueMeldungen(g, jetzt.filter(m => !eigene.some(x => (x.meldungen || []).includes(m)))), weg = [], aendern = [];
  for (const x of eigene) {
    const M = x.meldungen || []; if (!M.some(m => raus.has(m))) continue;
    const rest = M.filter(m => !raus.has(m));
    if (!rest.length) weg.push(x.id); else aendern.push({ ...x, art: artAusMeldungen(rest), meldungen: rest, gruppe: ueName(g, rest) });
  }
  return { neu, weg, aendern };
}
