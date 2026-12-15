// BMA Servicebuch – Personen/Techniker (Spec B). Rein, ohne Imports.
// Namen kommen als Freitext in Datensätzen vor (anlage/termin/auftrag/buchung/einsatz: String, pruefung: Array). Eine Person (art `person`)
// fasst Schreibweisen zusammen: Name + aliase. Der Vergleich läuft über `schluessel`, damit „MÜLLER HANS“ und „Hans Müller“ gleich gelten.

/** Felder mit Technikernamen je Datenart; `[]` = Array von Namen. */
export const FELDER = { anlage: ['techniker'], termin: ['techniker'], auftrag: ['techniker'], pruefung: ['techniker[]'], buchung: ['techniker'], einsatz: ['techniker'] };
const ARTEN = Object.keys(FELDER);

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
    const namen = new Set(FELDER[art].flatMap(f => namenIn(d, f)));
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
  for (const art of ARTEN) for (const d of (daten && daten[art]) || []) {
    const felder = {};
    for (const f of FELDER[art]) {
      const k = feldName(f), v = d[k];
      if (f.endsWith('[]')) {
        if (!Array.isArray(v) || !v.some(trifft)) continue; // nur Datensätze mit einem alten Namen; andere Werte bleiben unverändert
        const r = [...new Set(v.map(n => (trifft(n) ? zielName : n)))];
        if (r.length !== v.length || r.some((n, i) => n !== v[i])) felder[k] = r;
      } else if (trifft(v) && v !== zielName) felder[k] = zielName;
    }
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

/** Schlüssel aller Namen eines Kontos: Kontoname plus Name und Aliase der ihm zugeordneten Personen. */
export function meineNamen(konto, personen) {
  const s = new Set();
  const add = n => { const k = schluessel(n); if (k) s.add(k); };
  if (konto) add(konto.name);
  for (const p of personen || []) if (p && konto && p.konto === konto.id) { add(p.name); (p.aliase || []).forEach(add); }
  return s;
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
