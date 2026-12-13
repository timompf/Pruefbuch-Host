// BMA Servicebuch – woher die Teilnehmer für das Blockschaltbild Ringe kommen (Rückmeldung 13.12.2026), rein ohne Oberfläche:
// Ringliste des Melderimports (Inbetriebnahme, Anlagentechnik, frühere Inbetriebnahme), sonst aus den Meldegruppen der Anlage –
// je Primärleitung, nach Top-Adresse, Kurzadresse, Adresse, sonst nach Meldegruppe und Meldernummer.

/** Primärleitung als Zentrale und Ring: „1“, „Ring 3“ → Zentrale 1; „2.4“ oder „2/4“ → Zentrale 2, Ring 4; leer → null */
export function ringAusText(s) {
  const t = String(s ?? '').trim(); if (!t) return null;
  let m = /^(\d+)\s*[./|-]\s*(\d+)$/.exec(t); if (m) return { zentrale: String(+m[1]), ring: String(+m[2]) };
  m = /^(?:ring|loop|primärleitung|pl)?\s*0*(\d+)$/i.exec(t); if (m) return { zentrale: '1', ring: String(+m[1]) };
  return { zentrale: '1', ring: t };
}
const zahl = v => (v === undefined || v === null || v === '' || !isFinite(+v) ? null : +v);
/** Teilnehmer aus Meldegruppen ([{ mg, art, ring, text, melder: [] oder {} }]); entfallende Melder und Melder ohne Primärleitung fehlen */
export function teilnehmerAusGruppen(gruppen = []) {
  const R = new Map();
  for (const g of gruppen || []) for (const m of Array.isArray(g.melder) ? g.melder : Object.values(g.melder || {})) {
    if (m.status === 'entfaellt') continue;
    const r = ringAusText(m.ring || g.ring); if (!r) continue;
    const top = zahl(m.top ?? m.topAdresse), kurz = zahl(m.kurz ?? m.kurzadresse), adr = zahl(m.adresse);
    const k = `${r.zentrale}|${r.ring}`; if (!R.has(k)) R.set(k, []);
    R.get(k).push({ zentrale: r.zentrale, ring: r.ring, rolle: 'melder', typ: m.art || g.art || '', mg: +g.mg, nr: +m.nr, ort: m.ort || '', top, kurz, adr, topologieSicher: top !== null });
  }
  const rang = t => (t.top !== null ? [0, t.top] : t.kurz !== null ? [1, t.kurz] : t.adr !== null ? [2, t.adr] : [3, 0]);
  const out = [];
  for (const L of R.values()) {
    L.sort((a, b) => { const x = rang(a), y = rang(b); return x[0] - y[0] || x[1] - y[1] || a.mg - b.mg || a.nr - b.nr; });
    L.forEach((t, i) => { const { top, kurz, adr, ...rest } = t; out.push({ ...rest, pos: i + 1, adresse: String(top ?? kurz ?? adr ?? `${t.mg}/${t.nr}`) }); });
  }
  return out;
}
/** Teilnehmer für das Blockschaltbild Ringe: { ibn, anlage, frueher } sind Ringlisten aus Importen, gruppen die Meldegruppen.
 *  → { T, quelle: 'ibn'|'anlage'|'frueher'|'gruppen'|'', text, grund } */
export function teilnehmerQuelle({ ibn = [], anlage = [], frueher = [], gruppen = [] } = {}) {
  if (ibn?.length) return { T: ibn, quelle: 'ibn', text: 'aus der Ringliste dieser Inbetriebnahme', grund: '' };
  if (anlage?.length) return { T: anlage, quelle: 'anlage', text: 'aus dem Melderimport der Anlage', grund: '' };
  if (frueher?.length) return { T: frueher, quelle: 'frueher', text: 'aus der Ringliste einer früheren Inbetriebnahme', grund: '' };
  const T = teilnehmerAusGruppen(gruppen);
  if (T.length) return { T, quelle: 'gruppen', text: 'aus den Meldegruppen (Primärleitung; Reihenfolge nach Top-Adresse, Kurzadresse oder Adresse, sonst nach MG/Nr.)', grund: '' };
  return { T: [], quelle: '', text: '', grund: 'Keine Ringdaten: Melder importieren oder an den Meldegruppen die Primärleitung angeben.' };
}
