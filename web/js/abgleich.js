// Abgleich-Grundlagen: Normalisierung von Namen, Anschriften und Anlagennummern sowie Fachwörterbuch (Anlagenarten, Ortsbegriffe,
// harte Unterschiede). Reines Modul ohne Abhängigkeiten (kein DOM, kein Speicher), damit Node-Tests und kundenplan.js es nutzen können.

const UML = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const alnum = s => UML(s).replace(/[^0-9a-z]/g, '');

/** Fachwörterbuch (normalisierte Schreibweisen: klein, ohne Umlaute und Satzzeichen). Erweiterbar über Einstellungen › Importvorlagen. */
export const WOERTERBUCH = {
  // Anlagenarten (Typkennung): Kennung → Schreibweisen; Wörter ab 8 Zeichen gelten auch als Wortteil („brandmeldeanlagegebaeudea“)
  typen: {
    BMA: ['bma', 'brandmeldeanlage', 'brandmelderanlage', 'brandmeldetechnik'],
    EMA: ['ema', 'uema', 'uma', 'emauema', 'emauma', 'einbruchmeldeanlage', 'einbruchmeldetechnik', 'ueberfallmeldeanlage'],
    RWA: ['rwa', 'nrwg', 'rauchwaermeabzug', 'rauchundwaermeabzug', 'rauchabzug', 'rauchabzugsanlage'],
    SAA: ['saa', 'ela', 'ens', 'sprachalarmierung', 'sprachalarmierungsanlage', 'elektroakustischeanlage', 'beschallungsanlage'],
    FSA: ['fsa', 'feststellanlage'],
    SIBE: ['sibe', 'sib', 'sicherheitsbeleuchtung', 'sicherheitsbeleuchtungsanlage', 'notbeleuchtung', 'notlicht'],
  },
  // BMZ ist die Zentrale, nicht die Anlage: im Typ-Feld → BMA mit Hinweis, als Bezeichnung nie gleich der Anlage
  zentrale: { BMA: ['bmz', 'brandmeldezentrale', 'brandmelderzentrale'] },
  // nur vorgemerkt: kein Typ, aber als Bezeichnung erkannt (bezVergleich)
  vorgemerkt: { RLT: ['rlt', 'raumlufttechnischeanlage'], AUFZUG: ['aufzug', 'aufzugsanlage'], GLT: ['glt'], LOESCH: ['loeschanlage'] },
  // Ortsbegriffe in Objekt-/Anlagenbezeichnungen: Begriff → Schreibweisen
  orte: { geb: ['geb', 'gebaeude'], haus: ['hs', 'haus'], bau: ['bau'], flur: ['flur', 'flurbereich'], tg: ['tg', 'tiefgarage'], eg: ['eg'], og: ['og'], ug: ['ug'], kg: ['kg'], whg: ['whg', 'wohnung'], halle: ['halle'] },
  // Rechtsformen (als eigenes Merkmal, nicht Teil des Namensschlüssels)
  rechtsformen: ['gmbh', 'mbh', 'ag', 'kg', 'kgaa', 'co', 'ohg', 'ug', 'ek', 'ev', 'gbr', 'haftungsbeschraenkt'],
};

function editAehnlich(a, b) {   // 1 − Editierabstand / Länge
  if (a === b) return 1;
  const m = a.length, n = b.length; if (!m || !n) return 0;
  let v = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const w = [i]; for (let j = 1; j <= n; j++) w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = w; }
  return 1 - v[n] / Math.max(m, n);
}
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b); const s = [...A].filter(x => B.has(x)).length; const u = new Set([...A, ...B]).size; return u ? s / u : 0; };
const istTeilmenge = (k, g) => k.length > 0 && k.length < g.length && k.every(w => g.includes(w));

// ---------- Namen
/** Name → Wortmenge ohne Rechtsform. `woerter` sortiert, `reihe` in Originalreihenfolge, `rf` die erkannte Rechtsform, `schluessel` = woerter verbunden. */
export function nameSchluessel(s) {
  const x = UML(s).replace(/\be\.\s?k\b\.?/g, ' ek ').replace(/\be\.\s?v\b\.?/g, ' ev ').replace(/[&+]/g, ' und ').replace(/\bu\.(?=\s|$)/g, ' und ').replace(/[^0-9a-z]+/g, ' ');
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
  const jac = jaccard(ka.woerter, kb.woerter), edit = editAehnlich(ca, cb);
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
/** gleich · ergaenzbar (eine Seite hat Angaben, die der anderen fehlen) · widerspruch (ein Teil auf beiden Seiten, aber verschieden) */
export function adrVergleich(a, b) {
  let ergaenzbar = false;
  for (const f of ['str', 'nr', 'plz', 'ort']) {
    if (a[f] && b[f]) { if (a[f] !== b[f]) return 'widerspruch'; } else if (a[f] || b[f]) ergaenzbar = true;
  }
  return ergaenzbar ? 'ergaenzbar' : 'gleich';
}

// ---------- Anlagennummer
const anrRein = s => String(s ?? '').replace(/\s+/g, '').toLowerCase();
/** gleich · aehnlich (führende Nullen/Trennzeichen) · verschieden · leer (eine Seite ohne Nummer) */
export function anrVergleich(a, b) {
  const x = anrRein(a), y = anrRein(b);
  if (!x || !y) return 'leer';
  if (x === y) return 'gleich';
  const k = s => s.replace(/[^0-9a-z]/g, '').replace(/(^|\D)0+(?=\d)/g, '$1');
  return k(x) === k(y) ? 'aehnlich' : 'verschieden';
}

// ---------- Typkennung
const trifft = (n, w) => n === w || (w.length >= 8 && n.includes(w));
const trifftEine = (n, liste) => liste.some(w => trifft(n, w));
/**
 * Typ-Text → { key, name, synonym, hinweis? } oder null. `typen` = { KEY: { name, kurz } }, `extra` = { KEY: [Alias, …] } (Importvorlagen).
 * synonym = der Text ist weder Name noch Kürzel noch Schlüssel des Typs (z. B. „Notbeleuchtung“ → SIBE). BMZ/Brandmeldezentrale → BMA mit `hinweis`.
 */
export function typAus(text, typen, extra = {}) {
  const n = alnum(text); if (!n || !typen) return null;
  const nS = n.replace(/anlagen?$/, '');
  const treffer = (key, hinweis) => {
    const t = typen[key]; if (!t) return null;
    const eigen = [alnum(t.name), alnum(t.kurz), alnum(key)];
    const r = { key, name: t.name, synonym: !eigen.includes(n) && !eigen.includes(nS) };
    if (hinweis) { r.synonym = true; r.hinweis = hinweis; }
    return r;
  };
  for (const [k, t] of Object.entries(typen)) if ([alnum(t.name), alnum(t.kurz), alnum(k)].some(x => x && (x === n || x === nS))) return treffer(k);
  for (const [k, l] of Object.entries(extra || {})) if (typen[k] && (l || []).some(x => { const a = alnum(x); return a && (a === n || (a.length >= 4 && n.includes(a))); })) return treffer(k);
  for (const [k, l] of Object.entries(WOERTERBUCH.zentrale)) if (trifftEine(n, l)) return treffer(k, 'Zentrale, nicht die Anlage');
  for (const [k, l] of Object.entries(WOERTERBUCH.typen)) if (trifftEine(n, l) || trifftEine(nS, l)) return treffer(k);
  return null;
}

// ---------- Bezeichnung (Objekt/Anlage)
const BEZ_TYPEN = [   // Phrasen → Typwort (auf normalisiertem Text mit Leerzeichen)
  [/\bbrandmelder? ?zentrale\w*|\bbmz\b/g, 'bmz'], [/\bbrandmelder? ?anlage\w*|\bbma\b/g, 'bma'],
  [/\beinbruch ?melde ?anlage\w*|\bueberfall ?melde ?anlage\w*|\buema\b|\buma\b|\bema\b/g, 'ema'],
  [/\brauch (?:und )?waerme ?abzug\w*|\brauch ?abzug\w*|\bnrwg\b|\brwa\b/g, 'rwa'],
  [/\bsprachalarm\w*|\belektroakustisch\w*( anlage)?|\bela\b|\bsaa\b/g, 'saa'], [/\bfeststell ?anlage\w*|\bfsa\b/g, 'fsa'],
  [/\bsicherheits ?beleuchtung\w*|\bnotbeleuchtung\w*|\bsibe\b/g, 'sibe'],
  [/\braumlufttechnisch\w*( anlage\w*)?|\brlt\b/g, 'rlt'], [/\baufzug\w*/g, 'aufzug'],
];
const TYPWORTE = new Set(['bma', 'bmz', 'ema', 'rwa', 'saa', 'fsa', 'sibe', 'rlt', 'aufzug']);
const OBEN = /^(haupt|gesamt)(anlage|zentrale)?$/, UNTEN = /^(unter|teil|einzel)(anlage|zentrale)?$/;
function bezTeile(s) {
  let x = UML(s).replace(/[&+]/g, ' und ').replace(/[^0-9a-z]+/g, ' ');
  for (const [re, w] of BEZ_TYPEN) x = x.replace(re, ' ' + w + ' ');
  const typ = new Set(), stufe = new Set(), rest = [];
  const ort = new Map(); for (const [k, l] of Object.entries(WOERTERBUCH.orte)) for (const w of l) ort.set(w, k);
  for (const t of x.split(' ').filter(Boolean)) {
    if (TYPWORTE.has(t)) typ.add(t);
    else if (OBEN.test(t)) stufe.add('oben'); else if (UNTEN.test(t)) stufe.add('unten');
    else if (t !== 'anlage' && t !== 'anlagen') rest.push(t);
  }
  const roh = [...rest].sort(), kanon = rest.map(t => ort.get(t) || t).sort();
  return { typ: [...typ].sort().join('+'), stufe: [...stufe].sort().join('+'), roh: roh.join(' '), kanon: kanon.join(' '), strikt: kanon.filter(t => t.length === 1 || /\d/.test(t)).join(' ') };
}
/** Bezeichnungen vergleichen: Typwörter und Ortsabkürzungen werden normalisiert; harte Unterschiede (Typ, Haupt-/Unteranlage, Nummern/Buchstaben) → verschieden */
export function bezVergleich(a, b) {
  const x = bezTeile(a), y = bezTeile(b);
  if (!x.typ && !x.roh && !x.stufe) return y.typ || y.roh || y.stufe ? { stufe: 'verschieden', grund: 'eine Bezeichnung leer' } : { stufe: 'gleich', grund: 'beide leer' };
  if (!y.typ && !y.roh && !y.stufe) return { stufe: 'verschieden', grund: 'eine Bezeichnung leer' };
  if (x.typ && y.typ && x.typ !== y.typ) return { stufe: 'verschieden', grund: `Typ verschieden (${x.typ} ≠ ${y.typ})` };
  if (x.stufe && y.stufe && x.stufe !== y.stufe) return { stufe: 'verschieden', grund: 'Haupt-/Gesamtanlage ≠ Unter-/Teil-/Einzelanlage' };
  if (x.strikt !== y.strikt) return { stufe: 'verschieden', grund: 'Nummer oder Kennbuchstabe weicht ab' };
  const typLuecke = x.typ !== y.typ;   // Typwort nur auf einer Seite
  if (x.kanon !== y.kanon) {
    const ca = x.kanon.replace(/ /g, ''), cb = y.kanon.replace(/ /g, '');
    if (!ca || !cb || editAehnlich(ca, cb) < 0.85) return { stufe: 'verschieden', grund: 'Bezeichnungen unterscheiden sich' };
    return { stufe: 'aehnlich', grund: 'Schreibweise ähnlich' };
  }
  if (typLuecke) return { stufe: x.kanon ? 'aehnlich' : 'verschieden', grund: x.kanon ? 'Typwort nur auf einer Seite' : 'Typ nur auf einer Seite' };
  if (x.roh !== y.roh) return { stufe: 'aehnlich', grund: 'Abkürzung oder Schreibweise (Ortsbegriff)' };
  return { stufe: 'gleich', grund: 'gleiche Bezeichnung' };
}
