// BMA Servicebuch – Abgleich eines Imports mit dem Bestand (Import & Zentrale, Entwurf 20.12.2026: „Abgleich bei späteren Importen“). Rein, ohne Imports.
// Jeder Bereich hat Schlüssel in fester Reihenfolge; der erste, der bei beiden einen Wert hat und übereinstimmt, ordnet zu.
// Status je Zeile: gleich · abweichend (mit Unterschieden je Feld) · neu · fehlt (nur Hinweis – nie automatisch löschen).

const s = v => String(v ?? '').trim();
const kl = v => s(v).toLowerCase().replace(/\s+/g, ' ');
const znr = x => s(x?.znr ?? x?.zentrale) || '1';                         // Bestand ohne Zentrale-Nr. gilt als Zentrale 1
const sn = x => { const v = s(x?.sn ?? x?.seriennr); return /^[0?\-]*$/.test(v) ? '' : v; };
const mit = (...t) => t.every(v => v !== '') ? t.join('|') : '';

/** Schlüssel je Bereich (Tabelle „Wiedererkennung“ im Entwurf) */
export const SCHLUESSEL = {
  melder: [x => x.mg != null && x.nr != null ? `${+x.mg}|${+x.nr}` : '', x => sn(x)],
  teilnehmer: [x => mit(znr(x), s(x.ring), s(x.adresse))],
  steuer: [x => s(x.tnk), x => s(x.nr) ? `nr|${s(x.nr)}` : '', x => kl(x.text || x.gruppe)],
  zentrale: [x => `nr|${znr(x)}`, x => sn(x)],
  baugruppe: [x => sn(x), x => mit(znr(x), s(x.steckplatz), kl(x.typ)), x => mit(znr(x), kl(x.artnr || x.typ), kl(x.bez))],
  geraet: [x => sn(x), x => mit(znr(x), s(x.steckplatz), kl(x.typ)), x => mit(znr(x), kl(x.kat), kl(x.unterart), kl(x.typ), kl(x.bez)), x => mit(znr(x), kl(x.kat), kl(x.unterart), kl(x.typ))],
  netz: [x => sn(x), x => mit(znr(x), kl(x.typ)), x => mit(kl(x.ort), kl(x.typ))],
  fwp: [x => mit(s(x.unterart), znr(x)), x => kl(x.typ)],
};

const geschuetzt = (b, f) => b?.hand === true || (Array.isArray(b?.hand) && b.hand.includes(f));

/** bestand, neu: Einträge; felder: verglichene Felder → [{ status, bestand?, neu?, unterschiede? }] (erst die Importzeilen, dann „fehlt“) */
export function abgleichen(bereich, bestand, neu, { felder = [] } = {}) {
  const K = SCHLUESSEL[bereich] || [], B = (bestand || []).filter(x => x && typeof x === 'object'), frei = new Set(B.map((_, i) => i)), out = [];
  for (const n of (neu || []).filter(x => x && typeof x === 'object')) {
    let j = -1;
    for (const k of K) { const w = k(n); if (!w) continue; j = [...frei].find(i => k(B[i]) === w) ?? -1; if (j >= 0) break; }
    if (j < 0) { out.push({ status: 'neu', neu: n }); continue; }
    frei.delete(j); const b = B[j];
    const w = (x, f) => f === 'znr' ? znr(x) : f === 'sn' ? sn(x) : s(x[f]);
    const unterschiede = felder.filter(f => w(n, f) !== '' && w(n, f) !== w(b, f))
      .map(f => ({ feld: f, alt: s(b[f]), neu: s(n[f]), ...(geschuetzt(b, f) ? { geschuetzt: true } : {}) }));
    out.push(unterschiede.length ? { status: 'abweichend', bestand: b, neu: n, unterschiede } : { status: 'gleich', bestand: b, neu: n });
  }
  for (const i of frei) out.push({ status: 'fehlt', bestand: B[i] });
  return out;
}

/** Unterschiede, über die der Benutzer entscheidet: am Bestand steht schon etwas anderes (Vorgabe: ein Import überschreibt nichts Eigenes) */
export const konflikte = r => (r?.unterschiede || []).filter(u => !u.geschuetzt && u.alt !== '');
/** Füllt der Import an dieser Zeile ein leeres Feld? */
export const ergaenzbar = r => (r?.unterschiede || []).some(u => !u.geschuetzt && u.alt === '');
/** Ergebniszeile übernehmen → Eintrag: leere Felder des Bestands gefüllt; abweichende Werte der Datei nur mit ausDatei (geschützte Felder bleiben immer); neue Zeilen unverändert */
export function uebernehmen(r, ausDatei = false) {
  if (!r || r.status === 'fehlt') return r?.bestand || null;
  if (r.status === 'neu') return { ...r.neu };
  const e = { ...r.bestand };
  for (const u of r.unterschiede || []) if (!u.geschuetzt && (ausDatei || u.alt === '')) e[u.feld] = r.neu[u.feld];
  return e;
}

/** Größere Änderung (Entwurf „Import an der Anlage“): Melder, Ringteilnehmer, Steuergruppen oder Zentralen kommen hinzu oder entfallen */
export function grosseAenderung(ergebnisse) {
  return ['melder', 'teilnehmer', 'steuer', 'zentrale'].some(k => (ergebnisse?.[k] || []).some(r => r.status === 'neu' || r.status === 'fehlt'));
}

// ---------- Einträge der Geräteliste aus dem Import (Unterreiter „Import & Zentrale“)
const ohneLeer = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null && v !== false));
/** Zentralen und Baugruppen des Imports als Geräte (kat zentrale) mit Katalogtyp; zuordnen(e) → { treffer }; haupt = Nr. der Hauptzentrale
 *  → { zentralen: [Gerät], baugruppen: [Gerät] } (ohne Id; leere Felder fehlen) */
export function geraeteAusImport(P, zuordnen, haupt = null) {
  // Typ vor Art.-Nr. (wie katalogStatus)
  const zu = e => typeof zuordnen !== 'function' ? null : (e.typ && zuordnen({ marke: e.marke, typ: e.typ })?.treffer) || zuordnen(e)?.treffer || null, L = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');
  const zentralen = L(P?.zentralen).map(z => { const t = zu({ marke: z.marke, typ: z.typ, artnr: z.artnr }), nr = s(z.nr) || '1';
    return ohneLeer({ kat: 'zentrale', unterart: 'Zentrale', bez: t?.bez || s(z.bez) || 'Brandmelderzentrale', hersteller: s(t?.marke || z.marke), typ: s(t?.typ || z.typ), vds: s(t?.vds), artnr: s(z.artnr || t?.artnr),
      znr: nr, sn: sn(z), sw: s(z.sw), anz: '1', haupt: haupt != null && s(haupt) === nr }); });
  const baugruppen = L(P?.baugruppen).map(b => { const t = zu({ marke: b.marke, typ: b.typ, artnr: b.artnr });
    return ohneLeer({ kat: 'zentrale', unterart: 'Baugruppe', bez: t?.bez || s(b.bez) || s(b.typ) || 'Baugruppe', hersteller: s(t?.marke || b.marke), typ: s(b.typ || t?.typ), artnr: s(b.artnr || t?.artnr),
      znr: s(b.znr) || '1', steckplatz: s(b.steckplatz), sn: sn(b), sw: s(b.sw), prod: s(b.prod), anz: '1' }); });
  return { zentralen, baugruppen };
}
/** Melder des Imports als [{ mg, nr }] (Zeilen je Melder bzw. je Meldegruppe mit Anzahl) – für den Abgleich mit dem Bestand */
export function melderAusImport(P) {
  const R = Array.isArray(P?.rows) ? P.rows.slice(1) : [], out = [], da = new Set();
  for (const r of R) { const mg = +r?.[0]; if (!(mg >= 1)) continue;
    const nrs = P.einz ? [+r[1]].filter(n => n >= 1) : Array.from({ length: Math.max(1, Math.min(255, +r[1] || 1)) }, (_, i) => i + 1);
    for (const nr of nrs) { const k = mg + '/' + nr; if (!da.has(k)) { da.add(k); out.push({ mg, nr }); } } }
  return out;
}
/** Zähler eines Abgleichs { gleich, abweichend, neu, fehlt } */
export const zaehlen = E => { const z = { gleich: 0, abweichend: 0, neu: 0, fehlt: 0 }; for (const r of E || []) z[r.status] = (z[r.status] || 0) + 1; return z; };
