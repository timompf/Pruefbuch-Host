// BMA Servicebuch – Neues im Import erkennen (Vorgabe Timon 30.12.2026). Rein, ohne Imports. In die Inbetriebnahme kommt, was neu ist; was es vor Beginn
// des Auftrags schon gab, bleibt Bestand. Verglichen werden Seriennummer und Melderalter (Entwurf docs/superpowers/specs/2026-12-30-ibn-import-neue-melder-design.md).
const SPIEL = 12;   // Monate: Hersteller nennen die Betriebszeit teils nur in ganzen Jahren, zwei Auslesungen desselben Melders liegen dann fast ein Jahr auseinander
const mon = (j, m) => m >= 1 && m <= 12 ? j * 12 + m - 1 : null;

/** Melderalter als Spanne [von, bis] in Monaten (MM.JJ, MM.JJJJ, JJJJ-MM, JJJJ); ohne lesbare Angabe null */
export function spanne(v, heuteJahr = new Date().getFullYear()) {
  const t = String(v ?? '').trim(), jahr = j => j.length === 4 ? +j : +j > heuteJahr % 100 ? 1900 + +j : 2000 + +j; let x, a;
  if ((x = t.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/))) a = mon(+x[1], +x[2]);
  else if ((x = t.match(/^(\d{1,2})[./](\d{4}|\d{2})$/))) a = mon(jahr(x[2]), +x[1]);
  else if (/^(19|20)\d\d$/.test(t)) return [mon(+t, 1), mon(+t, 12)];
  return a == null ? null : [a, a];
}
const echteSn = v => { const t = String(v ?? '').trim(); return /^[0?\-]*$/.test(t) ? '' : t; };
/** Seriennummern der Melder aus einer Ringliste: Map „mg/nr“ → Nummer (Feld seriennr oder „Seriennummer: …“ in den Angaben, auch in Stapeln) */
export function seriennummern(teilnehmer) {
  const M = new Map();
  for (const t of (teilnehmer || []).flatMap(x => x?.stapel || [x])) {
    if (!t || !(+t.mg >= 1) || !(+t.nr >= 1)) continue;
    const sn = echteSn(t.seriennr) || echteSn(String(t.info || '').match(/Seriennummer:\s*(\S+)/)?.[1]);
    if (sn) M.set(`${+t.mg}/${+t.nr}`, sn);
  }
  return M;
}
/** Zeilen der Datei gegen die bekannten Melder des Entwurfs einstufen → { neu, unklar }, je eine Menge „mg/nr“; alles andere ist Bestand.
 *  o: { sn, snAlt (Seriennummern aus Datei und Anlage), beginn (Datum der Inbetriebnahme), dazu (Melder, die erst nach Beginn des Auftrags in die Anlage kamen), einz (je Zeile ein Melder) } */
export function einstufen(entwurf, zeilen, o = {}) {
  const neu = new Set(), unklar = new Set(), ab = spanne(String(o.beginn || '').slice(0, 7));
  for (const z of zeilen || []) {
    const k = `${+z.mg}/${+z.nr}`, g = entwurf?.gruppen?.[String(+z.mg)], m = g?.melder?.[String(+z.nr)];
    if (!m || m.nichtNeu || !['bestand', 'entfaellt', 'getauscht'].includes(m.status)) continue;   // nichtNeu: von Hand zurück in den Bestand gesetzt
    if (o.dazu?.has(k)) { neu.add(k); continue; }
    const sn = echteSn(o.sn?.get(k)), alt = echteSn(o.snAlt?.get(k));
    if (sn && alt) { if (sn !== alt) neu.add(k); continue; }
    const da = spanne(m.alter || g.alter), dn = o.einz ? spanne(z.alter) : null;
    if (!dn) unklar.add(k);
    else if (da ? dn[0] - da[1] > SPIEL : ab && dn[0] >= ab[0] - SPIEL) neu.add(k);
  }
  return { neu, unklar };
}
/** Beginn des Auftrags: erster Eintrag im Verlauf, sonst sein Datum, ohne Auftrag der Beginn des Vorgangs */
export const auftragsBeginn = (au, p) => (au?.verlauf || []).map(v => String(v?.zeit || '')).filter(Boolean).sort()[0] || String(au?.datum || p?.begonnen || p?.datum || '');

/** gemerkte Importe der Anlage seit „zeit“, ältester zuerst */
const importeSeit = (a, zeit) => zeit ? Object.entries(a || {}).filter(([k, v]) => k.startsWith('imp_') && v?.stand && !v.zurueck && String(v.zeit) >= String(zeit)).map(([, v]) => v).sort((x, y) => String(x.zeit).localeCompare(String(y.zeit))) : [];
/** Ringliste der Anlage, wie sie vor „zeit“ war: ein Import an der Anlage nach Beginn des Auftrags hat die Seriennummern sonst schon ersetzt */
export function ringlisteVor(a, zeit) {
  const istRing = f => f === 'teilnehmer' || f.startsWith('tn_'), F = Object.fromEntries(Object.entries(a || {}).filter(([k]) => istRing(k))), da = new Set();
  for (const { stand } of importeSeit(a, zeit)) for (const [f, s] of Object.entries(stand)) if (istRing(f) && !da.has(f)) {
    da.add(f); F[f] = s.e ? [...(Array.isArray(F[f]) ? F[f] : []).filter(x => !(eid(x) in s.e)), ...Object.values(s.e).map(x => x.alt).filter(Boolean)] : s.alt;
  }
  return Object.values(F).filter(Array.isArray).flat();
}
const eid = x => x?.id != null ? String(x.id) : x?.mg != null ? `mg${x.mg}` : '';
/** Was erst ein Import seit „zeit“ an die Anlage gebracht hat, aus den gemerkten Ständen imp_* (importstand.js):
 *  { melder: Menge „mg/nr“, listen: { netz | steuer | s<Seite>: Menge der Ids } }. Ältere Importe ohne gemerkten Stand bleiben unberücksichtigt. */
export function seitBeginn(a, zeit) {
  const melder = new Set(), listen = {}, davor = {};   // davor[Feld][Id] = Eintrag vor dem ersten Import seit Beginn (null: gab es nicht)
  const merke = (feld, id, alt) => { const D = davor[feld] = davor[feld] || {}; if (!(id in D)) D[id] = alt; };
  const ganz = (feld, alt, jetzt) => { const A = new Map((Array.isArray(alt) ? alt : []).map(x => [eid(x), x])); for (const x of jetzt || []) merke(feld, eid(x), A.get(eid(x)) || null); };
  for (const { stand } of importeSeit(a, zeit)) for (const [feld, s] of Object.entries(stand)) {
    if (feld === 'geraete') { for (const [sid, L] of Object.entries(a.geraete || {})) if (Array.isArray(L)) ganz('s' + sid, s.alt?.[sid], L); }
    else if (!['gruppen', 'netz', 'steuer'].includes(feld)) continue;
    else if (s.e) for (const [id, x] of Object.entries(s.e)) merke(feld, id, x.alt);
    else ganz(feld, s.alt, a[feld]);
  }
  for (const [feld, D] of Object.entries(davor)) {
    if (feld === 'gruppen') { for (const g of a.gruppen || []) { if (!(eid(g) in D)) continue; const B = new Set((D[eid(g)]?.melder || []).map(m => +m.nr)); for (const m of g.melder || []) if (!B.has(+m.nr)) melder.add(`${+g.mg}/${+m.nr}`); } }
    else { const N = Object.keys(D).filter(id => id && !D[id]); if (N.length) listen[feld] = new Set(N); }
  }
  return { melder, listen };
}
