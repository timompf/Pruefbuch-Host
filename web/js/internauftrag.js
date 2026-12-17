// BMA Servicebuch – interner Auftrag je Vorgang (Lastenheft 16.12.2026, 1.0a). Reine Logik ohne Imports (tests/internauftrag_test.mjs).
// Jeder gestartete Vorgang hängt an einem Auftrag. Ohne vorhandenen Auftrag entsteht ein interner: Nummer IA + JJ + KW + nnnn,
// jedes Gerät zählt in einem eigenen Tausenderblock (auch offline nichts doppelt; trifft eine Nummer doch zweimal ein, vergibt der Server die nächste freie).

/** ISO-Kalenderwoche eines Datums „JJJJ-MM-TT“ → [Jahr, Woche] */
export function isoWoche(datum) {
  const d = new Date(datum + 'T12:00:00'); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const j = d.getFullYear(), e = new Date(j, 0, 4, 12); e.setDate(e.getDate() + 3 - (e.getDay() + 6) % 7);
  return [j, 1 + Math.round((d - e) / 604800000)];
}
/** nächste interne Auftragsnummer im Block des Geräts, vorhandene = bekannte Auftragsnummern */
export function internNummer(datum, geraetBlock, vorhandene = []) {
  const [j, w] = isoWoche(datum), vor = `IA${String(j).slice(2)}${String(w).padStart(2, '0')}`, basis = geraetBlock * 1000;
  const n = (vorhandene || []).map(String).filter(x => x.startsWith(vor)).map(x => +x.slice(6)).filter(z => z > basis && z < basis + 1000);
  return vor + String(Math.max(basis, ...n) + 1).padStart(4, '0');
}
const ARTNAME = { wartung: 'Wartung', inspektion: 'Inspektion', ibn: 'Inbetriebnahme', aenderung: 'Anlagenänderung', stoerung: 'Störungseinsatz', instandsetzung: 'Instandsetzung' };
/** Daten des internen Auftrags zu einem Vorgang { anlage, datum, titel, art } */
export function internerAuftrag(vorgang, nummer, status = '') {
  const v = vorgang || {}, art = ARTNAME[v.art] || (v.art ? String(v.art).charAt(0).toUpperCase() + String(v.art).slice(1) : 'Vorgang');
  return { anlage: v.anlage, nummer, intern: true, datum: v.datum, titel: `${art}: ${v.titel || ''}`.trim().replace(/:$/, ''), status };
}
/** Arten, deren Datensätze über das Feld auftrag an einem Auftrag hängen (beim Zuordnen umgehängt) */
export const AN_AUFTRAG = ['pruefung', 'einsatz', 'buchung', 'aufgabe', 'termin', 'lieferschein', 'dokument'];
/** Internen Auftrag nachträglich einem echten zuordnen: Zeiten vor Ort (vo_*), Notizen (no_*) und Positionen gehen über, der interne bekommt
 *  zusammengefuehrt = Ziel und ist ausgeblendet. → { ziel: Felder für den echten Auftrag, intern: Felder für den internen } */
export function zuordnen(intern, ziel) {
  const z = {}, ZF = ziel || {};
  for (const [k, v] of Object.entries(intern || {})) if (/^(vo|no)_/.test(k) && v && ZF[k] === undefined) z[k] = v;
  const P = [...(ZF.positionen || [])], pids = new Set(P.map(x => x.pid));
  for (const x of intern?.positionen || []) if (!pids.has(x.pid)) P.push(x);
  if ((intern?.positionen || []).length) z.positionen = P;
  if (intern?.material) z.material = [ZF.material, intern.material].filter(Boolean).join('\n');
  return { ziel: z, intern: { zusammengefuehrt: ziel?.id || '', status: ZF.status || intern?.status || '' } };
}
