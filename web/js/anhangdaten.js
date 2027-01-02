// BMA Servicebuch – Anhänge (31.12.2026): was unter „Anhänge“ steht. Lädt die Dateien und macht aus Dateien, Plänen und erstellten Dokumenten gleiche Zeilen,
// für den Auftrag und für die Anlage. Regeln der Zeilen: anhaenge.js, Übergang nach dem Abschluss: fach.js › unterlageStand. Entwurf: docs/superpowers/specs/2026-12-31-anhaenge-buendeln-design.md
import { de, komma } from './kern.js';
import { hol, liste, listeVon, dateienZu, dateienListe, warteschlange } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as AH from './anhaenge.js';
import * as D from './dokument.js';
import * as DS from './dokstand.js';
import { dokStand } from './signatur.js';
import { dokumenteVon } from './loeschen.js';
import { standVon } from './anhangauswertung.js';

const STAND = new Map();        // Schlüssel (Auftrag bzw. Anlage) → zuletzt geladene Dateien (sofort zeigen, dann nachladen)
const ABFRAGE = new Map();      // Schlüssel → Nummer der jüngsten Abfrage: eine verspätete ältere Antwort darf den neueren Stand nicht ersetzen, sonst führt z. B. „Zur Liste“ nirgendwohin
export const bekannt = k => STAND.get(k);
export const groesse = n => !n ? '' : n >= 1048576 ? komma(n / 1048576, 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
/** Phasen und Mängel eines Auftrags als Bezüge für den Server */
const bezuege = (au, P) => { const I = new Set(P.map(p => p.id)), an = x => x.auftrag === au.id || I.has(x.vorgang);
  return ['auftrag:' + au.id, ...P.map(p => 'vorgang:' + p.id), ...liste('mangel', m => I.has(m.vorgang) || I.has(m.pruefung)).map(m => 'mangel:' + m.id), ...liste('lieferschein', an).map(l => 'lieferschein:' + l.id), ...liste('plan', p => !p.kopieVon && an(p)).map(p => 'plan:' + p.id)].slice(0, 300); };
/** Dateien holen: noch wartende zuerst, dann die des Servers → { L, fehler, alt } (alt: eine neuere Abfrage läuft schon) */
async function laden(k, holen, meine) {
  const nr = (ABFRAGE.get(k) || 0) + 1; ABFRAGE.set(k, nr);
  const W = (await warteschlange().catch(() => [])).filter(meine).map(f => ({ ...f, groesse: f.blob?.size, warte: true })), da = new Set(W.map(f => f.id));
  let L = (STAND.get(k) || []).filter(f => !f.warte), fehler = '';
  try { L = (await holen()).liste || []; } catch (e) { fehler = navigator.onLine === false || !e.code ? 'Ohne Verbindung: nur bereits geladene Dateien.' : e.message; }
  L = [...W, ...L.filter(f => !da.has(f.id))];
  if (nr !== ABFRAGE.get(k) && STAND.has(k)) return { L: STAND.get(k), fehler, alt: true };
  STAND.set(k, L); return { L, fehler };
}
export const ladenAuftrag = (au, P) => { const B = bezuege(au, P); return laden(au.id, () => dateienZu(B), f => B.includes(f.bezug)); };
export const ladenAnlage = aid => laden(aid, () => dateienListe(aid), f => f.anlage === aid || !!f.meta?.ganzerAuftrag && F.auftragHat(F.loeschOrt(f).auftrag, aid));
export const vergessen = id => { for (const [k, L] of STAND) STAND.set(k, L.filter(f => f.id !== id)); };

const DATEIMARKE = f => { const st = standVon(f); return [st, st === 'fertig' ? [['gruen', 'ausgewertet']] : st === 'offen' ? [['grau', 'nicht ausgewertet']] : []]; };
const dateiZeile = (f, wo, ort) => { const [st, M] = DATEIMARKE(f); return { id: f.id, quelle: 'datei', f, kat: f.kat, g: '', name: f.meta?.titel || f.name, datei: f.name, art: AH.artName(f.kat), rev: f.meta?.rev || '', datum: f.meta?.datum || '', wo, ort, nummer: '', notiz: f.meta?.notiz || '', von: f.von || '', zeit: f.zeit || '', groesse: f.groesse,
  versand: f.versand || null, ziel: f.meta?.ziel || '', offen: st === 'offen', warte: !!f.warte, nurAuftrag: !!f.meta?.nurAuftrag, alt: false, marken: M }; };
const planZeile = (p, wo, ort) => { const kat = p.planart || 'Plan', n = (p.seiten || []).length; return { id: p.id, quelle: 'plan', s: p, kat, g: '', name: p.name || 'Plan', datei: '', art: AH.artName(kat), wo, ort, notiz: '', von: p.von || '', zeit: p.zeit || '', umfang: n > 1 ? `${n} Seiten` : '', nurAuftrag: !!p.nurAuftrag, alt: false, marken: [] }; };
function dokZeile(d, wo, ort, alt) {
  const st = dokStand(d), name = D.ARTEN[d.art] || 'Dokument';
  const M = st === 'ungueltig' ? [['rot', 'Unterschrift ungültig']] : st === 'teilweise' ? [['blau', 'Unterschrift ausstehend']] : d.fertig ? [['gruen', 'fertig']] : [['gelb', 'in Bearbeitung']];
  return { id: d.id, quelle: 'dokument', s: d, kat: d.art, g: AH.dokGruppe(d.art), name: d.titel || name, datei: '', art: d.titel && d.titel !== name && d.art !== 'frei' ? `${name}, im Programm erstellt` : 'im Programm erstellt', rev: DS.revText(d.rev), datum: '', wo, ort, notiz: '', von: d.von || '', zeit: d.fertig || d.zeit || '', nurAuftrag: !!d.nurAuftrag, alt, marken: M };
}
/** PDF eines Dokuments und Seiten eines Plans stehen nicht für sich: Dokument bzw. Plan steht schon da */
const teilVon = f => /^dokument:/.test(f.bezug || '') && !!hol(f.bezug.slice(9)) || !!F.planDerSeite(f);
/** Pläne, die aus einem Anhang dieser Liste entstanden sind: Es steht nur der Anhang da, mit „Zum Plan“ */
const ausAnhang = L => new Set(L.map(f => /^plan:(.+)$/.exec(f.meta?.ziel || '')?.[1]).filter(Boolean));
/** Ersetzte Fassung ausblenden, wenn die neue in derselben Liste steht; sonst nur kennzeichnen */
function ersetzte(Z) {
  const da = new Set(Z.map(z => z.id));
  for (const z of Z) if (z.quelle === 'datei' && !AH.gueltig(z.f, { hier: da.has(z.f.meta?.ersetztDurch) })) { z.alt = true; z.marken = [['grau', z.f.meta?.ersetztDurch ? 'ersetzt' : 'nicht mehr gültig']]; z.offen = false; }
  return Z;
}
/** Dokumente nach Reihen: frühere Stände gelten als ältere Fassung; zwei Stände derselben Revision (ohne Verbindung gleichzeitig angelegt) bleiben beide zu sehen */
const DOPPELT = [['rot', 'doppelt, einen löschen']];
const dokZeilen = (L, wo, ort) => DS.standListe(L).flatMap(({ neuester: n, frueher, doppelt }) => [n, ...frueher].map((d, i) => { const zwei = doppelt && (+d.rev || 0) === (+n.rev || 0), z = dokZeile(d, wo(d), ort(d), i > 0 && !zwei); return zwei ? { ...z, marken: [...DOPPELT, ...z.marken] } : z; }));

export const phasenVon = auId => PH.phasenDesAuftrags(auId, [...listeVon('einsatz', 'auftrag', auId).map(e => ({ ...e, quelle: 'einsatz' })), ...listeVon('pruefung', 'auftrag', auId).map(p => ({ ...p, quelle: 'pruefung' }))], F.anlagenKennung(auId));
const nameVon = aid => hol(aid) ? F.anlageTitel(hol(aid), true) : '';
export const OHNE_SCHRITT = 'ohne Schritt', DIREKT = 'an der Anlage abgelegt', GANZ = 'ganzer Auftrag';
/** Alles zu einem Auftrag: Dateien (L), Pläne und Dokumente seiner Schritte */
export function zeilenAuftrag(au, P, L) {
  const I = new Map(P.map(p => [p.id, PH.listenName(p)])), mehrere = F.auftragAnlagen(au).length > 1, ort = aid => mehrere ? nameVon(aid) : '';
  const wo = id => I.get(id) || (P.length ? OHNE_SCHRITT : ''), schritt = b => { const m = /^(mangel|lieferschein):(.+)$/.exec(b || ''), x = m && hol(m[2]), s = I.get(AH.schrittVon(b) || x?.vorgang || x?.pruefung); return m ? [m[1] === 'mangel' ? 'Mangel' : 'Lieferschein', s].filter(Boolean).join(' · ') : s || wo(''); };
  const DL = L.filter(f => !teilVon(f)), weg = ausAnhang(DL);
  return ersetzte([...DL.map(f => dateiZeile(f, schritt(f.bezug), f.meta?.ganzerAuftrag ? mehrere ? GANZ : '' : ort(f.anlage))),
    ...liste('plan', p => !p.kopieVon && !weg.has(p.id) && (F.loeschOrt(p).auftrag?.id === au.id || I.has(p.vorgang))).map(p => planZeile(p, wo(p.vorgang), ort(p.anlage))),
    ...dokZeilen(dokumenteVon(au.id), d => wo(d.vorgang || d.pruefung), d => ort(d.anlage))]);
}
/** Herkunft einer Unterlage: aus den Daten des Geräts, sonst die des Servers (der Auftrag ist hier vielleicht nicht geladen) → { stand, auftrag, nummer, vorgang } */
function herkunft(x) {
  const o = F.loeschOrt(x), h = x.herkunft;
  if (h && (x.bezug && !o.auftrag && !o.vorgang || o.vorgang?.auftrag && !o.auftrag)) return h;
  return { stand: F.unterlageStand(x), auftrag: o.auftrag && !o.auftrag.intern ? o.auftrag.id : '', nummer: o.auftrag?.nummer || '', vorgang: o.vorgang?.id || '' };
}
const vorgangName = id => { const v = hol(id), d = v?.datum || v?.tage?.[0] || ''; return !v ? 'Vorgang' : `${/^[A-ZÄÖÜ]/.test(v.art || '') ? v.art : PH.PHASENARTEN[PH.phasenArt(v, 'einsatz')]}${d ? ` vom ${de(d)}` : ''}`; };
const herkunftText = h => h.auftrag ? `Auftrag ${h.nummer || 'ohne Nummer'}` : h.vorgang ? vorgangName(h.vorgang) : h.nummer ? `Auftrag ${h.nummer}` : DIREKT;
const laufend = h => ({ auftrag: h.auftrag, vorgang: h.auftrag ? '' : h.vorgang, text: herkunftText(h), n: 0, abgebrochen: !h.auftrag && hol(h.vorgang)?.status === 'abgebrochen' });
/** Alles zu einer Anlage: direkt Abgelegtes und Unterlagen abgeschlossener Aufträge → { Z, laufend: [{ auftrag, vorgang, text, n, abgebrochen }] } */
export function zeilenAnlage(a, L) {
  const LF = new Map(), warten = h => { const k = h.auftrag || h.vorgang; if (!LF.has(k)) LF.set(k, laufend(h)); LF.get(k).n++; };
  const hier = (x, nur) => { const h = herkunft(x); if (nur) return null; if (h.stand === 'laufend') { warten(h); return null; } return h; };
  const DL = L.filter(f => !teilVon(f)), weg = ausAnhang(DL), Z = [];
  for (const f of DL) { const h = hier(f, f.meta?.nurAuftrag); if (h) Z.push({ ...dateiZeile(f, herkunftText(h), f.anlage && f.anlage !== a.id ? GANZ : ''), nummer: h.nummer }); }
  const ob = a.objekt;
  for (const p of liste('plan', p => !p.kopieVon && !weg.has(p.id) && (p.anlage === a.id || ob && p.objekt === ob))) { const h = hier(p, p.nurAuftrag); if (h) Z.push({ ...planZeile(p, herkunftText(h), ''), nummer: h.nummer }); }
  const DK = liste('dokument', d => d.anlage === a.id).map(d => [d, hier(d, d.nurAuftrag)]).filter(([, h]) => h), HD = new Map(DK.map(([d, h]) => [d.id, h]));
  Z.push(...dokZeilen(DK.map(([d]) => d), d => herkunftText(HD.get(d.id)), () => ''));
  return { Z: ersetzte(Z), laufend: [...LF.values()].sort((x, y) => y.n - x.n) };
}
/** Pläne dieser Anlage aus Aufträgen, die noch laufen (Hinweis unter Anlage › Pläne) */
export const laufendePlaene = a => { const M = new Map(); for (const p of liste('plan', p => !p.kopieVon && !p.nurAuftrag && (p.anlage === a.id || a.objekt && p.objekt === a.objekt))) { const h = herkunft(p), k = h.auftrag || h.vorgang; if (h.stand !== 'laufend') continue; if (!M.has(k)) M.set(k, laufend(h)); M.get(k).n++; } return [...M.values()]; };
/** Was beim Abschluss des Auftrags zur Anlage geht → { geht, bleibt } (nur gültige Fassungen); ohne Verbindung null */
export async function uebergang(au) {
  const P = phasenVon(au.id), { L, fehler } = await ladenAuftrag(au, P); if (fehler) return null;
  const Z = zeilenAuftrag(au, P, L).filter(z => !z.alt), bleibt = Z.filter(z => z.nurAuftrag).length;
  return { geht: Z.length - bleibt, bleibt };
}
