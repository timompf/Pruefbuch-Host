// Abgleich-Grundlagen: Normalisierung von Namen, Anschriften und Anlagennummern sowie Fachwörterbuch (Anlagenarten, Ortsbegriffe,
// harte Unterschiede). Reines Modul ohne Abhängigkeiten (kein DOM, kein Speicher), damit Node-Tests und kundenplan.js es nutzen können.

const UML = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const alnum = s => UML(s).replace(/[^0-9a-z]/g, '');

/** Fachwörterbuch (normalisierte Schreibweisen: klein, ohne Umlaute und Satzzeichen). Erweiterbar über Einstellungen › Listen & Import › Import-Begriffe. */
export const WOERTERBUCH = {
  // Anlagenarten (Typkennung): Kennung → Schreibweisen; Wörter ab 8 Zeichen gelten auch als Wortteil („brandmeldeanlagegebaeudea“)
  typen: {
    BMA: ['bma', 'brandmelde', 'brandmeldeanlage', 'brandmelderanlage', 'brandmeldetechnik'],
    EMA: ['ema', 'uema', 'uma', 'emauema', 'emauma', 'einbruchmelde', 'einbruchmeldeanlage', 'einbruchmeldetechnik', 'ueberfallmelde', 'ueberfallmeldeanlage'],
    RWA: ['rwa', 'nrwg', 'rauchwaermeabzug', 'rauchundwaermeabzug', 'rauchabzug', 'rauchabzugsanlage'],
    SAA: ['saa', 'ela', 'ens', 'sprachalarmierung', 'sprachalarmierungsanlage', 'elektroakustischeanlage', 'beschallungsanlage'],
    FSA: ['fsa', 'feststellanlage'],
    SIBE: ['sibe', 'sib', 'sicherheitsbeleuchtung', 'sicherheitsbeleuchtungsanlage', 'notbeleuchtung', 'notlicht'],
  },
  // BMZ ist die Zentrale, nicht die Anlage: im Typ-Feld → BMA mit Hinweis, als Bezeichnung nie gleich der Anlage
  zentrale: { BMA: ['bmz', 'brandmeldezentrale', 'brandmelderzentrale'] },
  // nur vorgemerkt: kein Typ, aber als Bezeichnung erkannt (bezVergleich)
  vorgemerkt: { RLT: ['rlt', 'raumlufttechnischeanlage'], AUFZUG: ['aufzug', 'aufzugs', 'aufzugsanlage'], GLT: ['glt'], LOESCH: ['loeschanlage'] },
  // Ortsbegriffe in Objekt-/Anlagenbezeichnungen: Begriff → Schreibweisen
  orte: { geb: ['geb', 'gebaeude'], haus: ['hs', 'haus'], bau: ['bau'], flur: ['flur', 'flurbereich'], tg: ['tg', 'tiefgarage'], eg: ['eg'], og: ['og'], ug: ['ug'], kg: ['kg'], whg: ['whg', 'wohnung'], halle: ['halle'] },
  // Rechtsformen (als eigenes Merkmal, nicht Teil des Namensschlüssels)
  rechtsformen: ['gmbh', 'mbh', 'ag', 'kg', 'kgaa', 'co', 'ohg', 'ug', 'ek', 'ev', 'gbr', 'haftungsbeschraenkt'],
};

function editAehnlich(a, b) {   // 1 − Editierabstand / Länge; Editierabstand mit Vertauschung benachbarter Zeichen als einem Schritt (Damerau, „Auothaus“ = „Autohaus“ + 1)
  if (a === b) return 1;
  const m = a.length, n = b.length; if (!m || !n) return 0;
  let u = null, v = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const w = [i];
    for (let j = 1; j <= n; j++) {
      w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (u && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) w[j] = Math.min(w[j], u[j - 2] + 1);
    }
    u = v; v = w;
  }
  return 1 - v[n] / Math.max(m, n);
}
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b); const s = [...A].filter(x => B.has(x)).length; const u = new Set([...A, ...B]).size; return u ? s / u : 0; };
const istTeilmenge = (k, g) => k.length > 0 && k.length < g.length && k.every(w => g.includes(w));

// ---------- Namen
/** Name → Wortmenge ohne Rechtsform. `woerter` sortiert, `reihe` in Originalreihenfolge, `rf` die erkannte Rechtsform, `schluessel` = woerter verbunden. */
export function nameSchluessel(s) {
  const x = UML(s).replace(/\bu\.(?=\s|$)/g, ' und ')   // „u.“ = „und“ (vor dem Zusammenziehen der Buchstabenkürzel: „H. u. K.“ = „H & K“)
    .replace(/\b[a-z](?:\.\s?[a-z]\b)+\.?/g, m => ' ' + m.replace(/[.\s]/g, '') + ' ')   // Buchstabenkürzel „G.m.b.H.“, „A. B. C.“ zusammenziehen
    .replace(/\be\.\s?k\b\.?/g, ' ek ').replace(/\be\.\s?v\b\.?/g, ' ev ').replace(/[&+]/g, ' und ').replace(/\bu\.(?=\s|$)/g, ' und ').replace(/[^0-9a-z]+/g, ' ');
  let w = x.split(' ').filter(Boolean);
  w = w.filter((t, i) => !(t === 'und' && w[i + 1] === 'co'));   // „GmbH & Co. KG“
  const rf = [], reihe = [];
  for (const t of w) (WOERTERBUCH.rechtsformen.includes(t) ? rf : reihe).push(t);
  const woerter = [...reihe].sort();
  return { woerter, reihe, rf: rf.join(' '), schluessel: woerter.join(' ') };
}
/** gleich: gleiche Wortmenge (auch zusammengeschrieben) und Rechtsform · aehnlich: Tippfehler, Teilmenge oder Rechtsform fehlt/abweicht */
export function nameVergleich(a, b) {
  const ka = nameSchluessel(a), kb = nameSchluessel(b);
  if (!ka.woerter.length || !kb.woerter.length) return { stufe: 'verschieden', wert: 0, grund: 'Name leer' };
  const kompakt = k => [k.woerter.join(''), k.reihe.join('')];
  const gleichSchl = ka.schluessel === kb.schluessel || kompakt(ka).some(c => kompakt(kb).includes(c));
  if (gleichSchl) return ka.rf === kb.rf ? { stufe: 'gleich', wert: 1, grund: 'gleicher Name' } : { stufe: 'aehnlich', wert: 0.95, grund: 'gleicher Name, Rechtsform fehlt oder weicht ab' };
  const ca = ka.woerter.join(''), cb = kb.woerter.join('');
  // Schreibweise auch in Lesereihenfolge vergleichen (zusammengeschrieben + Tippfehler: „Wohnbau Kuhmlann“ ↔ „Wohnbaukuhlmann“; sortiert stünde „kuhmlann“ vorn)
  const jac = jaccard(ka.woerter, kb.woerter), edit = Math.max(editAehnlich(ca, cb), editAehnlich(ka.reihe.join(''), kb.reihe.join('')));
  const teil = (istTeilmenge(ka.woerter, kb.woerter) && ca.length >= 4) || (istTeilmenge(kb.woerter, ka.woerter) && cb.length >= 4);
  const wert = Math.max(jac, edit, teil ? 0.8 : 0);
  if (edit >= 0.85) return { stufe: 'aehnlich', wert, grund: 'Schreibweise ähnlich' };
  if (jac >= 0.75) return { stufe: 'aehnlich', wert, grund: 'Wörter überwiegend gleich' };
  if (teil) return { stufe: 'aehnlich', wert, grund: 'ein Name enthält den anderen' };
  return { stufe: 'verschieden', wert, grund: 'Namen unterscheiden sich' };
}

// ---------- Anschrift
/** Straße (mit Hausnummer), PLZ, Ort → normalisierte Teile: Straße ohne Nummer, Hausnummer „12a“, PLZ (5-stellig, führende Null ergänzt), Ort */
export function adresse(strasse, plz, ort) {
  let s = String(strasse ?? '').trim(), nr = '';
  const m = s.match(/(\d+\s*[a-zA-Z]?(?:\s*[-/]\s*\d+\s*[a-zA-Z]?)?)\s*$/);
  if (m) { nr = m[1].toLowerCase().replace(/\s+/g, ''); s = s.slice(0, m.index); }
  const p = String(plz ?? '').replace(/\D/g, '');
  return { str: alnum(s).replace(/(strasse|str)$/, 'str'), nr, plz: p.length === 4 ? '0' + p : p, ort: alnum(ort) };
}
/** gleich · ergaenzbar (eine Seite leer, oder gemeinsame Angaben stimmen überein und eine Seite hat mehr) · widerspruch (ein Teil auf beiden
 *  Seiten verschieden, oder beide Seiten befüllt ohne ein gemeinsames Feld: nicht belegt, daher nie automatisch ergänzt) */
export function adrVergleich(a, b) {
  const F = ['str', 'nr', 'plz', 'ort'];
  const leerA = !F.some(f => a[f]), leerB = !F.some(f => b[f]);
  if (leerA && leerB) return 'gleich';
  if (leerA || leerB) return 'ergaenzbar';
  let gemeinsam = 0, einseitig = false;
  for (const f of F) {
    if (a[f] && b[f]) { if (a[f] !== b[f]) return 'widerspruch'; gemeinsam++; } else if (a[f] || b[f]) einseitig = true;
  }
  if (!gemeinsam) return 'widerspruch';
  return einseitig ? 'ergaenzbar' : 'gleich';
}

// ---------- Anlagennummer
const anrRein = s => String(s ?? '').replace(/\s+/g, '').toLowerCase();
/** gleich · aehnlich (führende Nullen/Trennzeichen) · verschieden · leer (eine Seite ohne Nummer oder nur Platzhalter) */
export function anrVergleich(a, b) {
  const x = anrRein(a), y = anrRein(b);
  if (!anrKern(x) || !anrKern(y)) return 'leer';   // auch Platzhalter wie „-“, „/“, „—“ gelten als keine Nummer
  if (x === y) return 'gleich';
  return anrKern(x) === anrKern(y) ? 'aehnlich' : 'verschieden';
}
/** Kern der Anlagennummer ohne Trennzeichen und führende Nullen: gleicher Kern bei verschiedener Nummer = „ähnlich“ */
export const anrKern = s => anrRein(s).replace(/[^0-9a-z]/g, '').replace(/(^|\D)0+(?=\d)/g, '$1');

// ---------- Typkennung
const trifft = (n, w, einzel = true) => n === w || (einzel && w.length >= 8 && n.includes(w));
const trifftEine = (n, liste, einzel = true) => liste.some(w => trifft(n, w, einzel));
const TEIL_TRENNER = /\s+und\s+|\s*[,;/&+\n]\s*/i;
/**
 * Typ-Text → { key, name, synonym, hinweis? } oder null. `typen` = { KEY: { name, kurz } }, `extra` = { KEY: [Alias, …] } (Importvorlagen).
 * synonym = der Text ist weder Name noch Kürzel noch Schlüssel des Typs (z. B. „Notbeleuchtung“ → SIBE). BMZ/Brandmeldezentrale → BMA mit `hinweis`.
 * Trifft der Text mehrere verschiedene Typen („Brandmeldeanlage und Einbruchmeldeanlage“), ist das Ergebnis null (nur Typen aus `typen` zählen).
 */
export function typAus(text, typen, extra = {}) {
  const n = alnum(text); if (!n || !typen) return null;
  const nS = n.replace(/s?anlagen?$/, '');
  const treffer = (key, hinweis) => {
    const t = typen[key]; if (!t) return null;
    const eigen = [alnum(t.name), alnum(t.kurz), alnum(key)];
    const r = { key, name: t.name, synonym: !eigen.includes(n) && !eigen.includes(nS) };
    if (hinweis) { r.synonym = true; r.hinweis = hinweis; }
    return r;
  };
  for (const [k, t] of Object.entries(typen)) if ([alnum(t.name), alnum(t.kurz), alnum(k)].some(x => x && (x === n || x === nS))) return treffer(k);
  for (const [k, l] of Object.entries(extra || {})) if (typen[k] && (l || []).some(x => { const a = alnum(x); return a && (a === n || (a.length >= 4 && n.includes(a))); })) return treffer(k);
  const keys = new Set(), typHit = new Set(); let zentrale = false;
  for (const teil of new Set([String(text ?? ''), ...String(text ?? '').split(TEIL_TRENNER)])) {
    const m = alnum(teil); if (!m) continue;
    const mS = m.replace(/s?anlagen?$/, '');
    const zKeys = new Set();   // Zentrale getroffen (Stamm „brandmelde“ steckt auch in „brandmeldezentrale“): Zentralenwörter zählen nicht als Anlagenwort
    for (const [k, l] of Object.entries(WOERTERBUCH.zentrale)) if (typen[k] && (trifftEine(m, l) || trifftEine(mS, l))) { keys.add(k); zKeys.add(k); zentrale = true; }
    const woerter = String(teil).split(/[\s-]+/).map(alnum).filter(Boolean);
    const istZ = w => Object.entries(WOERTERBUCH.zentrale).some(([k, l]) => typen[k] && trifftEine(w, l));
    for (const w of woerter) for (const [k, l] of Object.entries(WOERTERBUCH.zentrale)) if (typen[k] && trifftEine(w, l)) { keys.add(k); zKeys.add(k); zentrale = true; }
    const rest = woerter.filter(w => !istZ(w));   // Wörter, die selbst keine Zentrale sind
    const wasZ = woerter.length - rest.length;     // 0: Zentrale nur über das ganze Teil („Brandmelde-Zentrale“)
    const pruef = [...rest, rest.join('')].filter(Boolean).flatMap(w => [w, w.replace(/s?anlagen?$/, '')]);
    for (const [k, l] of Object.entries(WOERTERBUCH.typen)) {
      if (!typen[k]) continue;
      if (zKeys.has(k) && !wasZ) continue;
      if (zKeys.has(k) ? pruef.some(w => trifftEine(w, l)) : (trifftEine(m, l) || trifftEine(mS, l))) { keys.add(k); typHit.add(k); }
    }
  }
  if (keys.size !== 1) return null;
  const [k] = keys;
  return treffer(k, zentrale && !typHit.has(k) ? 'Zentrale, nicht die Anlage' : '');
}

// ---------- Bezeichnung (Objekt/Anlage)
const OBEN = /^(haupt|gesamt)(anlage|zentrale)?$/, UNTEN = /^(unter|teil|einzel)(anlage|zentrale)?$/;
/** Wörterbuch-Wort zu einem normalisierten Textstück (Typ klein, Zentrale „<typ>z“, vorgemerkte Anlagenart klein) oder '' */
function typWort(n, einzel) {
  const kand = [n, n.replace(/anlagen?$/, ''), n.replace(/sanlagen?$/, '')].filter(Boolean);
  for (const [k, l] of Object.entries(WOERTERBUCH.zentrale)) if (kand.some(c => trifftEine(c, l, einzel))) return k.toLowerCase() + 'z';
  for (const [k, l] of Object.entries(WOERTERBUCH.typen)) if (kand.some(c => trifftEine(c, l, einzel))) return k.toLowerCase();
  for (const [k, l] of Object.entries(WOERTERBUCH.vorgemerkt)) if (kand.some(c => trifftEine(c, l, einzel))) return k.toLowerCase();
  return '';
}
const BEZ_CACHE = new Map();   // Zerlegung je Text nur einmal (große Importe vergleichen dieselben Bezeichnungen sehr oft)
function bezTeile(s) {
  const k = String(s ?? ''); let r = BEZ_CACHE.get(k);
  if (!r) { if (BEZ_CACHE.size > 50000) BEZ_CACHE.clear(); r = bezTeileRoh(k); BEZ_CACHE.set(k, r); }
  return r;
}
/** Nummern und Kennbuchstaben einer Bezeichnung („Haus A“ → „a“): verschiedene Werte sind immer „verschieden“ (Vorauswahl für große Bestände) */
export const bezStrikt = s => bezTeile(s).strikt;
function bezTeileRoh(s) {
  const t = UML(s).replace(/[&+]/g, ' und ').replace(/[^0-9a-z]+/g, ' ').split(' ').filter(Boolean);
  const typ = new Set(), stufe = new Set(), rest = [];
  const ort = new Map(); for (const [k, l] of Object.entries(WOERTERBUCH.orte)) for (const w of l) ort.set(w, k);
  for (let i = 0; i < t.length;) {
    let w = '', len = Math.min(4, t.length - i);
    for (; len >= 1; len--) { w = typWort(alnum(t.slice(i, i + len).join('')), len === 1); if (w) break; }
    if (w) { typ.add(w); i += len; continue; }
    if (OBEN.test(t[i])) stufe.add('oben'); else if (UNTEN.test(t[i])) stufe.add('unten');
    else if (t[i] !== 'anlage' && t[i] !== 'anlagen') rest.push(t[i]);
    i++;
  }
  const kanon = rest.map(w => ort.get(w) || w).sort();
  return { typ: [...typ].sort().join('+'), stufe: [...stufe].sort().join('+'), roh: [...rest].sort().join(' '), kanon: kanon.join(' '), strikt: kanon.filter(w => w.length === 1 || /\d/.test(w)).join(' '),
    kw: kanon, buchst: [...kanon.join('')].sort().join('') };
}
/** Bezeichnungen vergleichen: Typwörter (Wörterbuch) und Ortsabkürzungen werden normalisiert; harte Unterschiede (Typ, Haupt-/Unteranlage,
 *  Nummern/Kennbuchstaben, andere Wörter wie Nord/Süd) → verschieden. Haupt-/Unterkennzeichnung nur auf einer Seite: höchstens ähnlich. */
export function bezVergleich(a, b) {
  const x = bezTeile(a), y = bezTeile(b);
  const leer = z => !z.typ && !z.roh && !z.stufe;
  if (leer(x) || leer(y)) return leer(x) && leer(y) ? { stufe: 'gleich', grund: 'beide leer' } : { stufe: 'verschieden', grund: 'eine Bezeichnung leer' };
  if (x.typ && y.typ && x.typ !== y.typ) return { stufe: 'verschieden', grund: `Typ verschieden (${x.typ} ≠ ${y.typ})` };
  if (x.stufe && y.stufe && x.stufe !== y.stufe) return { stufe: 'verschieden', grund: 'Haupt-/Gesamtanlage ≠ Unter-/Teil-/Einzelanlage' };
  if (x.strikt !== y.strikt) return { stufe: 'verschieden', grund: 'Nummer oder Kennbuchstabe weicht ab' };
  let r;
  if (x.kanon !== y.kanon) {
    const tx = x.kw, ty = y.kw;
    if (x.buchst === y.buchst) r = { stufe: 'aehnlich', grund: 'zusammen-/getrennt geschrieben' };
    else {   // nur Tippfehler in längeren Wörtern; andere Wörter (Nord/Süd, Alt/Neu) sind harte Unterschiede
      const nurX = tx.filter(w => !ty.includes(w)), nurY = ty.filter(w => !tx.includes(w)), frei = [...nurY];
      const ok = nurX.length && nurX.length === nurY.length && nurX.every(w => { const i = frei.findIndex(v => w.length >= 5 && v.length >= 5 && editAehnlich(w, v) >= 0.85); if (i < 0) return false; frei.splice(i, 1); return true; });
      r = ok ? { stufe: 'aehnlich', grund: 'Schreibweise ähnlich' } : { stufe: 'verschieden', grund: 'Bezeichnungen unterscheiden sich' };
    }
  } else if (x.typ !== y.typ) r = x.kanon ? { stufe: 'aehnlich', grund: 'Typwort nur auf einer Seite' } : { stufe: 'verschieden', grund: 'Typ nur auf einer Seite' };
  else if (x.roh !== y.roh) r = { stufe: 'aehnlich', grund: 'Abkürzung oder Schreibweise (Ortsbegriff)' };
  else r = { stufe: 'gleich', grund: 'gleiche Bezeichnung' };
  if (r.stufe === 'gleich' && x.stufe !== y.stufe) r = { stufe: 'aehnlich', grund: 'Haupt-/Unterkennzeichnung nur auf einer Seite' };
  return r;
}
