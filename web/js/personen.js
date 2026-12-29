// BMA Servicebuch – Personen/Techniker (Spec B). Rein, ohne Imports.
// Namen kommen als Freitext in Datensätzen vor (anlage/termin/auftrag/buchung/einsatz: String, pruefung: Array). Eine Person (art `person`)
// fasst Schreibweisen zusammen: Name + aliase. Der Vergleich läuft über `schluessel`, damit „MÜLLER HANS“ und „Hans Müller“ gleich gelten.

/** Felder mit Technikernamen je Datenart; `[]` = Array von Namen. */
export const FELDER = { anlage: ['techniker'], termin: ['techniker'], auftrag: ['techniker', 'projektleiter', 'hauptzustaendig'], pruefung: ['techniker[]'], buchung: ['techniker'], einsatz: ['techniker'] };
const ARTEN = Object.keys(FELDER);
/** Auftrag: Techniker je Anlage stehen in at_<Anlage> = { anlage, techniker: [], haupt } (zuweisung.js) */
const anlagenFelder = (art, d) => art === 'auftrag' ? Object.keys(d || {}).filter(k => k.startsWith('at_') && d[k] && typeof d[k] === 'object') : [];

/** Vergleichsschlüssel: klein, Umlaute vereinheitlicht (ä→ae, ß→ss), Wörter sortiert, Leerzeichen gekürzt. */
export function schluessel(name) {
  return String(name == null ? '' : name).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .split(/\s+/).filter(Boolean).sort().join(' ');
}

const feldName = f => f.replace('[]', '');
const namenIn = (d, f) => { const v = d && d[feldName(f)]; return (Array.isArray(v) ? v : [v]).filter(n => typeof n === 'string' && n.trim()).map(n => n.trim()); };
const leer = () => ({ anlage: 0, termin: 0, auftrag: 0, pruefung: 0, buchung: 0, einsatz: 0 });

/** Alle vorkommenden Namen (getrimmt, genau geschrieben) mit Zahl der Datensätze je Art. */
export function namenAusDaten(daten) {
  const m = new Map();
  for (const art of ARTEN) for (const d of (daten && daten[art]) || []) {
    const namen = new Set([...FELDER[art].flatMap(f => namenIn(d, f)), ...anlagenFelder(art, d).flatMap(k => [...namenIn(d[k], 'techniker'), ...namenIn(d[k], 'haupt')])]);
    for (const n of namen) { if (!m.has(n)) m.set(n, leer()); m.get(n)[art]++; }
  }
  return m;
}

const summe = (a, b) => { const r = { ...a }; for (const k of ARTEN) r[k] = (r[k] || 0) + ((b && b[k]) || 0); return r; };

/** Liste für die Verwaltung: je Person, je Konto (ab Techniker) ohne Person, je übrigem Namen ein Eintrag; gleiche Schlüssel → gleicher `vorschlag`. */
export function personenListe(personen, konten, namenMap) {
  const liste = [], benutzt = new Set(), zaehlen = namen => namen.reduce((z, n) => { benutzt.add(n); return summe(z, namenMap.get(n)); }, leer());
  const mitKonto = new Set();
  for (const p of personen || []) {
    if (!p || p.zusammengefuehrt) continue;
    if (p.konto) mitKonto.add(p.konto);
    const k = p.konto && (konten || []).find(x => x.id === p.konto);
    // Kontoname zählt mit: Datensätze mit dem Namen des Kontos gehören zu dieser Person, auch wenn ihr Name anders lautet; gleiche Namen nur einmal
    const e = { name: p.name, person: p, zaehler: zaehlen([...new Set([p.name, ...(p.aliase || []), ...(k ? [k.name] : [])].map(n => String(n).trim()))]) };
    if (k) e.konto = k;
    liste.push(e);
  }
  const verg = new Set(liste.map(e => e.name));
  for (const k of konten || []) {
    if (k.rolle === 'Benutzer' || mitKonto.has(k.id)) continue;
    liste.push({ name: k.name, konto: k, zaehler: zaehlen([String(k.name).trim()]) }); verg.add(k.name);
  }
  const vergT = new Set([...verg].map(n => String(n).trim()));
  for (const [n, z] of namenMap) if (!benutzt.has(n) && !vergT.has(n)) liste.push({ name: n, zaehler: { ...leer(), ...z } });
  const je = {};
  for (const e of liste) { const s = schluessel(e.name); if (s) (je[s] = je[s] || []).push(e); }
  for (const s in je) if (je[s].length > 1) for (const e of je[s]) e.vorschlag = s;
  return liste;
}

/** Änderungen für das Zusammenführen: jeder alte Name in den `FELDER` wird zu `zielName`; Arrays elementweise, ohne Doppelte. */
export function zusammenfuehrenPlan(zielName, alteNamen, daten) {
  const alt = new Set((alteNamen || []).map(schluessel).filter(Boolean)), plan = [];
  if (!alt.size) return plan;
  const trifft = n => typeof n === 'string' && alt.has(schluessel(n));
  // nur den ersetzten Namen entdoppeln (Zielname bleibt einmal an erster Stelle); unbeteiligte exakte Dubletten bleiben (Liste 15.12.2026)
  const ersetzt = v => { let schon = false; return v.map(n => (trifft(n) ? zielName : n)).filter(n => n !== zielName || (!schon && (schon = true))); };
  for (const art of ARTEN) for (const d of (daten && daten[art]) || []) {
    const felder = {};
    for (const f of FELDER[art]) {
      const k = feldName(f), v = d[k];
      if (f.endsWith('[]') || Array.isArray(v)) {
        if (!Array.isArray(v) || !v.some(trifft)) continue; // nur Datensätze mit einem alten Namen; andere Werte bleiben unverändert
        const r = ersetzt(v);
        if (r.length !== v.length || r.some((n, i) => n !== v[i])) felder[k] = r;
      } else if (trifft(v) && v !== zielName) felder[k] = zielName;
    }
    for (const k of anlagenFelder(art, d)) { const z = d[k], T = Array.isArray(z.techniker) ? z.techniker : []; if (T.some(trifft) || trifft(z.haupt)) felder[k] = { ...z, techniker: ersetzt(T), haupt: trifft(z.haupt) ? zielName : z.haupt || '' }; }
    if (Object.keys(felder).length) plan.push({ art, id: d.id, felder });
  }
  return plan;
}

/** Darf der Datensatz beim Zusammenführen geändert werden? Wie am Server: abgeschlossene/abgebrochene Prüfungen, abgeschlossene Einsätze
 *  und stornierte Protokolle sind unveränderlich (409) – sie behalten die alte Schreibweise, die als Alias der Person zugeordnet bleibt. */
export function beschreibbar(art, d) {
  if (art !== 'pruefung' && art !== 'einsatz') return true;
  if (!d) return true;
  if (d.storno) return false;
  return art === 'pruefung' ? !['abgeschlossen', 'abgebrochen'].includes(d.status) : d.status !== 'abgeschlossen';
}

/** Vorschau des Zusammenführens: `plan` nur mit beschreibbaren Datensätzen, `gesperrt` = Zahl betroffener, aber unveränderlicher Protokolle. */
export function zusammenfuehrenVorschau(zielName, alteNamen, daten) {
  const voll = zusammenfuehrenPlan(zielName, alteNamen, daten), d = {};
  for (const art of ARTEN) for (const x of (daten && daten[art]) || []) d[art + '\u0000' + x.id] = x;
  const plan = voll.filter(e => beschreibbar(e.art, d[e.art + '\u0000' + e.id]));
  return { plan, gesperrt: voll.length - plan.length };
}

/** P1.7 (Entwurf 15.12.2026, P1.4), wie meine_namen in server.py: Der Kontoname ist mehrdeutig, wenn ein anderes aktives Konto denselben Schlüssel hat
 *  oder eine (nicht zusammengeführte) Person mit diesem Namen oder Alias einem anderen Konto zugeordnet ist. `konten = null` (kein Techniker-Cache): nie –
 *  die Regel am Server ist ohnehin maßgeblich. Konten ohne `aktiv` gelten als aktiv (Techniker-Cache enthält nur aktive Konten). */
function kontonameMehrdeutig(konto, personen, konten) {
  if (!konto || !konten) return false;
  const k = schluessel(konto.name);
  if (!k) return false;
  if (konten.some(b => b && b.id !== konto.id && b.aktiv !== false && schluessel(b.name) === k)) return true;
  return (personen || []).some(p => p && !p.zusammengefuehrt && p.konto && p.konto !== konto.id && [p.name, ...(Array.isArray(p.aliase) ? p.aliase : [])].some(n => schluessel(n) === k));
}

/** Schlüssel aller Namen eines Kontos: Name und Aliase der ihm zugeordneten Personen, dazu der Kontoname, sofern er nicht mehrdeutig ist (siehe oben). */
export function meineNamen(konto, personen, konten = null) {
  const s = new Set();
  const add = n => { const k = schluessel(n); if (k) s.add(k); };
  if (konto && !kontonameMehrdeutig(konto, personen, konten)) add(konto.name);
  for (const p of personen || []) if (p && konto && !p.zusammengefuehrt && p.konto === konto.id) { add(p.name); (Array.isArray(p.aliase) ? p.aliase : []).forEach(add); }
  return s;
}

/** Marke „⚠ Name mehrdeutig – bitte eine Person zuordnen“ (Einstellungen › Benutzer & Rechte › Benutzer): Kontoname mehrdeutig und dem Konto ist noch keine Person zugeordnet. */
export function namenMehrdeutig(konto, personen, konten) {
  return kontonameMehrdeutig(konto, personen, konten) && !(personen || []).some(p => p && !p.zusammengefuehrt && p.konto === konto.id);
}

export const istMein = (name, namenSet) => { const k = schluessel(name); return !!k && !!namenSet && namenSet.has(k); };

/** Namen aus `namen` (so geschrieben wie in der Anlage), für die es weder Konto noch Person (auch inaktiv, z. B. Ehemalige) noch Alias mit gleichem Schlüssel gibt;
 *  je Schlüssel einmal. Zusammengeführte Personen zählen nicht (ihre Namen stehen als Alias am Ziel). */
export function fehlendePersonen(namen, personen, konten) {
  const bekannt = new Set();
  for (const k of konten || []) bekannt.add(schluessel(k && k.name));
  for (const p of personen || []) if (p && !p.zusammengefuehrt) for (const n of [p.name, ...(p.aliase || [])]) bekannt.add(schluessel(n));
  const r = [];
  for (const n of namen || []) { const s = schluessel(n); if (!s || bekannt.has(s)) continue; bekannt.add(s); r.push(String(n).trim()); }
  return r;
}

// ---------- Vorschläge zum Zusammenführen (20.12.2026): ähnliche Schreibweisen erkennen, Ziel vorwählen, „verschieden“ merken
// Gründe: schreibweise (gleiche Wörter: Reihenfolge, Groß/klein, Umlaute, Satzzeichen), kuerzel (Name = Kürzel der anderen Person),
// abkuerzung (Vorname abgekürzt oder weggelassen: „H. Müller“, „Müller“), tippfehler (ein Wort mit einem vertauschten/fehlenden/falschen Buchstaben).
export const GRUENDE = { schreibweise: 'andere Schreibweise', kuerzel: 'Kürzel', abkuerzung: 'abgekürzt', tippfehler: 'Tippfehler?' };
const RANG = ['schreibweise', 'kuerzel', 'abkuerzung', 'tippfehler'];

/** Wörter eines Namens für den Vergleich: wie `schluessel`, Satzzeichen (außer Bindestrich) als Trenner, nicht sortiert. */
const woerter = n => String(n == null ? '' : n).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[.,;:()/\\'"`´]+/g, ' ').split(/\s+/).filter(Boolean);

/** Abstand nach Damerau (Einfügen, Löschen, Ersetzen, zwei Nachbarn vertauscht). */
function abstand(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}

/** Kürzere Wortliste passt in die längere: jedes Wort gleich oder Initiale; mindestens ein gleiches Wort mit 3+ Buchstaben. */
function passtAbgekuerzt(k, l) {
  if (k.length > l.length) [k, l] = [l, k];
  const frei = l.map(() => true);
  let voll = false;
  const nimm = test => k.map(w => { const i = l.findIndex((x, j) => frei[j] && test(w, x)); if (i >= 0) frei[i] = false; return i >= 0; });
  const gleich = nimm((w, x) => w === x);
  if (gleich.some((g, i) => g && k[i].length >= 3)) voll = true;
  const rest = k.filter((_, i) => !gleich[i]);
  const ok = rest.every(w => { const i = l.findIndex((x, j) => frei[j] && (w.length === 1 ? x[0] === w : x.length === 1 && w[0] === x)); if (i >= 0) frei[i] = false; return i >= 0; });
  return voll && ok;
}

/** Ein Wort mit einem Tippfehler, alle anderen gleich (in Schreib- oder sortierter Reihenfolge); das Wort hat mindestens 4 Buchstaben. */
function tippfehler(a, b) {
  if (a.length !== b.length) return false;
  const pruef = (x, y) => { const d = x.map((w, i) => [w, y[i]]).filter(([w, v]) => w !== v); return d.length === 1 && Math.min(d[0][0].length, d[0][1].length) >= 4 && abstand(d[0][0], d[0][1]) === 1; };
  return pruef(a, b) || pruef([...a].sort(), [...b].sort()) || pruef(a, [...b].reverse());
}

const namenVon = e => [...new Set([e && e.name, e && e.person && e.person.name, ...((e && e.person && e.person.aliase) || []), e && e.konto && e.konto.name].filter(n => typeof n === 'string' && n.trim()))];
const kuerzelVon = e => String((e && ((e.person && e.person.kuerzel) || (e.konto && e.konto.kuerzel))) || '').trim().toLowerCase();

/** Grund, warum zwei Einträge der Verwaltungsliste (personenListe) vermutlich dieselbe Person sind, oder null; `unsicher` = Seite mit weniger Angaben. */
const VORB = new WeakMap();
const vorbereitet = e => { let v = VORB.get(e); if (!v) { v = namenVon(e).map(woerter).filter(w => w.length).map(w => ({ w, s: [...w].sort().join(' ') })); VORB.set(e, v); } return v; };
function vergleich(a, b) {
  let best = null;
  const setze = (g, unsicher) => { if (!best || RANG.indexOf(g) < RANG.indexOf(best.grund)) best = { grund: g, unsicher }; };
  const ka = kuerzelVon(a), kb = kuerzelVon(b);
  for (const { w: wa, s: sa } of vorbereitet(a)) for (const { w: wb, s: sb } of vorbereitet(b)) {
    if (sa === sb) { setze('schreibweise', null); continue; }
    const kurz = (w, k) => w.length === 1 && w[0].length >= 2 && w[0].length <= 4 && w[0] === k;
    if (kb && kurz(wa, kb)) setze('kuerzel', 'a'); else if (ka && kurz(wb, ka)) setze('kuerzel', 'b');
    if (passtAbgekuerzt(wa, wb)) {
      const gewicht = w => w.filter(x => x.length > 1).length * 10 + w.length;
      setze('abkuerzung', gewicht(wa) <= gewicht(wb) ? 'a' : 'b');
    }
    if (tippfehler(wa, wb)) setze('tippfehler', 'beide');
  }
  return best;
}
export const aehnlich = (a, b) => { const v = vergleich(a, b); return v ? v.grund : null; };

/** Schlüssel eines Namenspaars, das der Benutzer als „verschiedene Personen“ markiert hat (Reihenfolge egal). */
export const paarSchluessel = (a, b) => [schluessel(a), schluessel(b)].sort().join(' | ');
const fnv = (t, h) => { for (const c of t) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, '0'); };
/** Feldname für ein Paar in der Einstellung (Server: nur Buchstaben/Ziffern, höchstens 40 Zeichen): ng_ + 64-Bit-Prüfsumme des paarSchluessel; Wert = paarSchluessel. */
export const paarFeld = (a, b) => { const k = paarSchluessel(a, b); return 'ng_' + fnv(k, 2166136261) + fnv(k, 3735928559); };

const gesamt = e => Object.values((e && e.zaehler) || {}).reduce((s, n) => s + (+n || 0), 0);
/** Vorgewähltes Ziel: Konto, dann aktive Person, dann ausgeschriebener Name (mehr volle Wörter, keine Initiale, nicht GROSS),
 *  dann die Schreibweise, zu der die meisten anderen passen (bei Tippfehlern die richtige), dann mehr Vorkommen. */
const wertung = (e, grad) => { const w = woerter(e.name), n = String(e.name || '');
  return [e.konto ? 1 : 0, e.person && e.person.aktiv !== false ? 1 : 0, w.filter(x => x.length > 1).length, w.some(x => x.length === 1) ? 0 : 1, n !== n.toUpperCase() ? 1 : 0, grad.get(e) || 0, gesamt(e), n.length]; };
const besser = (a, b, grad) => { const x = wertung(a, grad), y = wertung(b, grad); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

/** Vorschläge aus der Verwaltungsliste: Gruppen vermutlich gleicher Personen mit vorgewähltem Ziel.
 *  Nie zwei Konten in einer Gruppe; eine Abkürzung oder ein Kürzel, das zu zwei verschiedenen Personen passt, wird nicht vorgeschlagen;
 *  Paare aus `verschieden` (Set von paarSchluessel) bleiben getrennt. → [{ eintraege, ziel, gruende }] */
export function vorschlagGruppen(liste, verschieden = null) {
  const L = (liste || []).filter(e => e && e.name), n = L.length, kante = [];
  const vs = verschieden instanceof Set ? verschieden : new Set(verschieden || []);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (vs.has(paarSchluessel(L[i].name, L[j].name))) continue;
    const v = vergleich(L[i], L[j]);
    if (v) kante.push({ i, j, grund: v.grund, unsicher: v.unsicher === 'a' ? [i] : v.unsicher === 'b' ? [j] : v.unsicher === 'beide' ? [i, j] : [] });
  }
  const eltern = L.map((_, i) => i), konto = L.map(e => (e.konto && e.konto.id) || (e.person && e.person.konto) || null);
  const wurzel = i => (eltern[i] === i ? i : (eltern[i] = wurzel(eltern[i])));
  const vereinen = (i, j) => { const a = wurzel(i), b = wurzel(j); if (a === b) return true; if (konto[a] && konto[b] && konto[a] !== konto[b]) return false; eltern[b] = a; konto[a] = konto[a] || konto[b]; return true; };
  const benutzt = [];
  for (const k of kante) if (!k.unsicher.length && vereinen(k.i, k.j)) benutzt.push(k);
  // unsichere Seite passt zu mehreren verschiedenen Personen → nicht vorschlagen
  const ziele = new Map();
  for (const k of kante) for (const u of k.unsicher) { const anders = u === k.i ? k.j : k.i; if (!ziele.has(u)) ziele.set(u, new Set()); ziele.get(u).add(wurzel(anders)); }
  const mehrdeutig = new Set([...ziele].filter(([u, s]) => [...s].filter(r => r !== wurzel(u)).length > 1).map(([u]) => u));
  for (const k of kante) if (k.unsicher.length && !k.unsicher.some(u => mehrdeutig.has(u)) && vereinen(k.i, k.j)) benutzt.push(k);
  const gruppen = new Map();
  for (let i = 0; i < n; i++) { const r = wurzel(i); if (!gruppen.has(r)) gruppen.set(r, { idx: [], gruende: new Set() }); gruppen.get(r).idx.push(i); }
  for (const k of benutzt) gruppen.get(wurzel(k.i)).gruende.add(k.grund);
  const grad = new Map();
  for (const k of kante) if (wurzel(k.i) === wurzel(k.j)) for (const i of [k.i, k.j]) grad.set(L[i], (grad.get(L[i]) || 0) + 1);
  const r = [];
  for (const g of gruppen.values()) {
    if (g.idx.length < 2) continue;
    const E = g.idx.map(i => L[i]);
    const ziel = E.reduce((a, b) => (besser(b, a, grad) ? b : a));
    r.push({ eintraege: [ziel, ...E.filter(e => e !== ziel).sort((a, b) => gesamt(b) - gesamt(a))], ziel, gruende: RANG.filter(x => g.gruende.has(x)) });
  }
  return r.sort((a, b) => String(a.ziel.name).localeCompare(String(b.ziel.name), 'de'));
}
