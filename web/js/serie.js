// BMA Servicebuch – Serientermine (1.9.0, Spec B5). Rein, ohne Imports.
// Regel + je Vorkommen ein eigener Termin (Feld `serie`, `serieDatum` = ursprüngliches Datum des Vorkommens). Ende Pflicht, höchstens 2 Jahre bzw. 366 Vorkommen.
export const REGELN = { taeglich: 'täglich', woechentlich: 'wöchentlich', nwochen: 'alle n Wochen', monatlich: 'monatlich' };
export const MAX = 366;
const iso = d => d.toISOString().slice(0, 10);
const tag = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) throw new Error('Ungültiges Datum: ' + s); const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); if (iso(d) !== s) throw new Error('Ungültiges Datum: ' + s); return d; };
const plus = (d, n) => new Date(d.getTime() + n * 864e5);
const wtag = d => ((d.getUTCDay() + 6) % 7) + 1;   // 1 = Montag … 7 = Sonntag
/** Daten der Vorkommen ab `ab` (inklusive); `ohne` = ausgelassene (abgesagte) Daten */
export function vorkommen(regel, ab, ohne = []) {
  if (!REGELN[regel?.art]) throw new Error('Unbekannte Regel.');
  const start = tag(ab), e = regel.ende || {}, anzahl = +e.anzahl || 0;
  if (!anzahl && !e.datum) throw new Error('Bitte ein Ende angeben (Anzahl oder Datum).');
  if (anzahl > MAX) throw new Error(`Höchstens ${MAX} Termine je Serie.`);
  const grenze = new Date(Date.UTC(start.getUTCFullYear() + 2, start.getUTCMonth(), start.getUTCDate()));
  const bis = e.datum ? tag(e.datum) : grenze;
  if (e.datum && bis < start) throw new Error('Das Ende liegt vor dem Beginn.');
  if (bis > grenze) throw new Error('Eine Serie umfasst höchstens 2 Jahre.');
  const n = regel.art === 'nwochen' ? +regel.n : 1;
  if (regel.art === 'nwochen' && !(Number.isInteger(n) && n >= 2 && n <= 52)) throw new Error('Bitte alle 2 bis 52 Wochen angeben.');
  const gt = (regel.tage || []).filter(x => Number.isInteger(x) && x >= 1 && x <= 7), tage = gt.length ? [...new Set(gt)].sort() : [wtag(start)];
  const aus = new Set(ohne), out = []; let z = 0;   // z zählt alle Vorkommen, auch abgesagte (das Ende der Serie bleibt)
  const nimm = d => { const s = iso(d); if (d >= start && d <= bis) { z++; if (!aus.has(s)) out.push(s); } };
  if (regel.art === 'taeglich') for (let d = start; d <= bis && (!anzahl || z < anzahl); d = plus(d, 1)) nimm(d);
  else if (regel.art === 'monatlich') {
    const tg = start.getUTCDate();
    for (let i = 0; ; i++) {
      const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, tg));
      if (d > bis || (anzahl && z >= anzahl)) break;
      if (d.getUTCDate() === tg) nimm(d);   // fehlt der Tag im Monat (31.), entfällt das Vorkommen
    }
  } else {
    const montag = plus(start, 1 - wtag(start));
    for (let w = 0; ; w += n) {
      const wm = plus(montag, w * 7); if (wm > bis || (anzahl && z >= anzahl)) break;
      for (const t of tage) { if (anzahl && z >= anzahl) break; nimm(plus(wm, t - 1)); }
    }
  }
  if (out.length > MAX) throw new Error(`Höchstens ${MAX} Termine je Serie.`);
  return out;
}
const tagVor = s => iso(plus(tag(s), -1));
const tageZwischen = (a, b) => Math.round((tag(b) - tag(a)) / 864e5);
const verschiebe = (d, n) => iso(plus(tag(d), n));
/** „Dieser und alle folgenden“: Serie am Datum teilen. Erledigte und einzeln geänderte Vorkommen (ausnahme) bleiben und hängen an der neuen Serie (umhaengen).
 *  o.neuAb: neues Datum des bearbeiteten Vorkommens – Wochentage und Ende wandern um denselben Abstand; o.ohne: Kennung des bearbeiteten Vorkommens (wird neu angelegt).
 *  → { alteSerie, neueSerie (ohne id), loeschen: [Termin-Kennungen], anlegen: [Daten], umhaengen: [{ id, serieDatum }], auslassen: [Daten der neuen Serie] } */
export function serieTeilen(serie, termine, abDatum, neueRegel = null, ausgelassen = [], o = {}) {
  const alt = vorkommen(serie.regel, serie.ab), d = o.neuAb ? tageZwischen(abDatum, o.neuAb) : 0, neuAb = o.neuAb || abDatum;
  const wt = x => ((x - 1 + d) % 7 + 7) % 7 + 1;
  const regel = neueRegel || { ...serie.regel, ...(serie.regel.tage?.length && d ? { tage: serie.regel.tage.map(wt) } : {}), ende: { datum: verschiebe(alt[alt.length - 1] || abDatum, d) } };
  const eigene = termine.filter(t => t.serie === serie.id && !t.weg && (t.serieDatum || t.datum) >= abDatum);
  const bleibt = t => (t.erledigt || t.ausnahme) && t.id !== o.ohne;
  const loeschen = eigene.filter(t => !bleibt(t)).map(t => t.id);
  const umhaengen = eigene.filter(bleibt).map(t => ({ id: t.id, serieDatum: verschiebe(t.serieDatum || t.datum, d) }));
  const auslassen = ausgelassen.filter(x => x >= abDatum).map(x => verschiebe(x, d));
  const belegt = new Set(umhaengen.map(x => x.serieDatum));
  const anlegen = vorkommen(regel, neuAb, auslassen).filter(x => !belegt.has(x));
  const rest = Object.fromEntries(Object.entries(serie).filter(([k]) => k !== 'id' && !/^al_/.test(k)));   // Absagen gelten verschoben über auslassen
  return { alteSerie: { ...serie, regel: { ...serie.regel, ende: { datum: tagVor(abDatum) } } }, neueSerie: { ...rest, ab: neuAb, regel }, loeschen, anlegen, umhaengen, auslassen };
}
/** Ausgelassene (abgesagte) Daten einer Serie aus den Feldern al_<JJJJMMTT> */
export const ausgelassen = serie => Object.entries(serie || {}).filter(([k, v]) => /^al_\d{8}$/.test(k) && v).map(([k]) => `${k.slice(3, 7)}-${k.slice(7, 9)}-${k.slice(9, 11)}`);
export const auslassFeld = datum => 'al_' + String(datum).replace(/-/g, '');
