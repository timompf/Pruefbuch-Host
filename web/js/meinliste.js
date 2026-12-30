// BMA Servicebuch – „Mein Bereich“ (Spec C). Rein, ohne Imports; die Oberfläche (meinbereich) liefert die Daten und die Hilfsfunktionen.
// „Mein“: Der Aufrufer übergibt `istMein(name) → bool` (z. B. `n => istMein(n, meineNamen(konto, personen))` aus personen.js), damit dieses Modul ohne Imports bleibt.
// Ein Namensfeld ist mein, wenn der Name mein ist; bei Arrays (`pruefung.techniker`), wenn irgendein Element mein ist.
// Ein Auftrag ist mein, wenn `auftrag.techniker` mein ist ODER eine seiner Phasen (Prüfung/Einsatz mit `auftrag` = Auftrags-Id) mir gehört.
// Priorität ist das vorhandene Auftragsfeld `prioritaet` ('', 'Niedrig', 'Mittel', 'Hoch'). `pausiert === true` am Vorgang ist das gemeinsame Team-Feld.

import { letzterTag } from './terminarten.js';
import { arbeitenVon } from './arbeiten.js';
import { alle as zugewiesene, terminTechniker } from './zuweisung.js';      // alle Techniker des Auftrags und seiner Anlagen (29.12.2026)
const TAGE = 7, WARTUNG_TAGE = 30, MAX_TERMINE = 10, MAX_OFFEN = 5;
const PRIO_RANG = { Hoch: 0, Mittel: 1 };
const plusTage = (datum, n) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(datum || ''); if (!m) return ''; return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n)).toISOString().slice(0, 10); };
/** „Dringend“: Priorität Hoch oder Frist innerhalb der nächsten 7 Tage (auch überfällig); heute = 'YYYY-MM-DD' */
export const istDringend = (au, heute) => !!au && (au.prioritaet === 'Hoch' || (!!au.frist && au.frist <= plusTage(heute, TAGE)));
/** Auftragskette Stufe 1: fertig gemeldet und seither nicht zurückgegeben (wie kette.js istGemeldet – dieses Modul bleibt ohne Imports) */
const zeitVon = x => (x && typeof x === 'object' ? String(x.zeit || '') : '');
export const istGemeldet = au => !!au?.gemeldet && !(au?.zurueck && zeitVon(au.zurueck) >= zeitVon(au.gemeldet));
const liste = (daten, art) => (daten && Array.isArray(daten[art]) ? daten[art] : []).filter(Boolean);
const mein = (istMein, v) => (Array.isArray(v) ? v : [v]).some(n => typeof n === 'string' && n.trim() && istMein(n));
/** Gehört mir der Auftrag? Einzige Stelle für diese Frage: Techniker des Auftrags (Name oder Liste) oder eigener Vorgang darin (mitPhase = Kennungen dieser Aufträge) */
export const meinAuftrag = (au, istMein, mitPhase = new Set()) => mein(istMein, zugewiesene(au)) || mitPhase.has(au?.id);
const fertig = a => !!a.archiv || String(a.status || '').trim().toLowerCase() === 'abgeschlossen';
const nachFrist = (x, y) => (x && y ? x.localeCompare(y) : x ? -1 : y ? 1 : 0);      // ohne Frist zuletzt
const klein = s => String(s || '').toLowerCase();

/** Alles für „Mein Bereich“ → { termine, termineOffen, dringend, auftraege, wartungen, kunden, gemeldet }.
 *  Eingabe: { daten: { anlage, termin, auftrag, pruefung, einsatz, aufgabe }, istMein(name), heute: 'YYYY-MM-DD',
 *  faellig(anlage) → { datum, ueberfaellig } | null, kundeVon(anlage) → { id, name } | null,
 *  kundeName?(kundenId) → Name (Auftragskunde `auftrag.kunde`), auftragFertig?(auftrag) → bool (Standard: archiv oder Status „abgeschlossen“; die Oberfläche übergibt `F.auftragFertig`), standVon?(auftrag) → Ablaufstand (die Oberfläche übergibt `ablaufstandVon`), anlageTitel?(anlage) → Text (Anzeige), phaseName?(vorgang) → Text,
 *  suchtextAnlage?(anlage) → Text für die Suche (z. B. langer Titel mit Kunde und Objekt; Standard: anlageTitel) } */
export function meineDaten({ daten, istMein, heute, faellig, kundeVon, kundeName, anlageTitel, phaseName, auftragFertig, suchtextAnlage, standVon }) {
  const anlagen = liste(daten, 'anlage'), A = new Map(anlagen.map(a => [a.id, a]));
  const kundeAn = a => (a && kundeVon && kundeVon(a)) || null;
  const titelAn = a => (a ? (anlageTitel ? anlageTitel(a) : a.bez || '') : '');
  const sucheAn = a => (a ? (suchtextAnlage ? suchtextAnlage(a) : titelAn(a)) : '');
  const anlagenVon = au => [au.anlage, ...(Array.isArray(au.anlagen) ? au.anlagen : [])].map(i => A.get(i)).filter((a, i, l) => a && l.indexOf(a) === i);
  const grenze = plusTage(heute, TAGE), grenzeW = plusTage(heute, WARTUNG_TAGE);
  const meinePhasen = [...liste(daten, 'pruefung'), ...liste(daten, 'einsatz')].filter(v => mein(istMein, v.techniker));
  const phaseVon = new Map([...liste(daten, 'pruefung'), ...liste(daten, 'einsatz')].map(v => [v.id, v]));
  const auMitPhase = new Set(meinePhasen.map(v => v.auftrag).filter(Boolean));
  const alleAuftraege = new Map(liste(daten, 'auftrag').map(a => [a.id, a]));
  const meineAuftraege = liste(daten, 'auftrag').filter(a => !a.intern && !(auftragFertig || fertig)(a) && meinAuftrag(a, istMein, auMitPhase));
  // Kundenname eines Auftrags: Auftragskunde (`au.kunde`, über `kundeName`), sonst Kunde seiner ersten Anlage
  const kundeNameVonAuftrag = au => { const n = au.kunde && kundeName && kundeName(au.kunde); if (n) return n; const a = A.get(au.anlage) || (Array.isArray(au.anlagen) ? au.anlagen.map(i => A.get(i)).find(Boolean) : null); const k = kundeAn(a); return k ? k.name : ''; };

  const meineAn = anlagen.filter(a => mein(istMein, a.techniker));
  const meinTermin = t => mein(istMein, terminTechniker(t, id => alleAuftraege.get(id)));      // ohne eigenen Eintrag: die Zugewiesenen seiner Aufträge
  const termine = liste(daten, 'termin').filter(t => meinTermin(t) && t.datum && letzterTag(t) >= heute && !t.erledigt)      // mehrtägig: bis zum letzten Tag
    .sort((x, y) => String(x.datum).localeCompare(y.datum) || String(x.zeit || '').localeCompare(String(y.zeit || ''))).slice(0, MAX_TERMINE);

  // vergangen, aber nicht erledigt (27.12.2026): die neuesten MAX_OFFEN. Eigene Termine (Besprechung, Urlaub) kennen kein „erledigt“; Termine beendeter Vorgänge und Aufträge zählen nicht
  const AUF = new Map(liste(daten, 'auftrag').map(x => [x.id, x])), VGA = new Map([...liste(daten, 'einsatz'), ...liste(daten, 'pruefung')].map(x => [x.id, x]));
  const fertigA = x => { const au = AUF.get(x.auftrag), v = VGA.get(x.vorgang); return !!(au && (auftragFertig || fertig)(au)) || !!(v && ['abgeschlossen', 'abgebrochen'].includes(v.status)); };
  const beendet = t => { const O = arbeitenVon(t).filter(x => !x.erledigt); return O.length > 0 && O.every(fertigA); };      // nur, wenn jede offene Arbeit zu etwas Beendetem gehört
  const termineOffen = liste(daten, 'termin').filter(t => meinTermin(t) && t.datum && letzterTag(t) < heute && !t.erledigt && (t.anlage || t.auftrag) && !beendet(t))
    .sort((x, y) => String(y.datum).localeCompare(x.datum)).slice(0, MAX_OFFEN).reverse();

  const bezugAu = (au, vg) => { const v = vg && phaseVon.get(vg); const k = au ? kundeNameVonAuftrag(au) : '';
    return { auftrag: au ? au.id : '', nummer: au ? au.nummer || '' : '', ...(v ? { phase: v.id, phaseName: phaseName ? phaseName(v) : v.art || '' } : {}), kunde: k }; };
  const dringend = [];
  for (const a of meineAn) { const f = faellig && faellig(a); if (f && f.ueberfaellig) { const k = kundeAn(a); dringend.push({ art: 'wartung', id: a.id, titel: titelAn(a), frist: f.datum || '', prio: '', ueberfaellig: true, bezug: { kunde: k ? k.name : '' } }); } }
  for (const au of meineAuftraege) {
    if (istDringend(au, heute)) dringend.push({ art: 'auftrag', id: au.id, titel: au.titel || au.nummer || '', frist: au.frist || '', prio: au.prioritaet || '', ueberfaellig: !!au.frist && au.frist < heute, bezug: bezugAu(au) });
  }
  // Aufgaben stehen beim Auftrag, nicht als eigener Eintrag (29.12.2026): je Auftrag eine Zeile, seine fälligen Aufgaben darunter
  const DA = new Map(dringend.filter(d => d.art === 'auftrag').map(d => [d.id, d])), MA = new Map(meineAuftraege.map(a => [a.id, a]));
  for (const g of liste(daten, 'aufgabe').filter(g => !g.erledigt && g.frist && g.frist <= grenze && MA.has(g.auftrag)).sort((x, y) => x.frist.localeCompare(y.frist))) {
    const au = MA.get(g.auftrag); let d = DA.get(au.id);
    if (!d) { d = { art: 'auftrag', id: au.id, titel: au.titel || au.nummer || '', frist: au.frist || '', prio: au.prioritaet || '', ueberfaellig: false, bezug: bezugAu(au) }; DA.set(au.id, d); dringend.push(d); }
    const b = bezugAu(au, g.vorgang);
    (d.aufgaben ||= []).push({ id: g.id, titel: g.titel || 'Aufgabe', frist: g.frist, ueberfaellig: g.frist < heute, phase: b.phase || '', phaseName: b.phaseName || '' });
  }
  // Rang nach der frühesten Frist (Auftrag oder Aufgabe)
  const fruehest = d => [d.frist, d.aufgaben?.[0]?.frist].filter(Boolean).sort()[0] || '', spaet = d => d.ueberfaellig || !!d.aufgaben?.some(g => g.ueberfaellig);
  const rang = d => PRIO_RANG[d.prio] ?? 2;
  dringend.sort((x, y) => (spaet(y) - spaet(x)) || nachFrist(fruehest(x), fruehest(y)) || rang(x) - rang(y));

  // Meine Aufträge (29.12.2026): je Auftrag genau ein Eintrag, nie einer je Vorgang. Wartungen und Einsätze ohne Auftrag laufen im internen Auftrag: auch der ist ein Eintrag.
  // Nur ein älterer Vorgang ohne (geladenen) Auftrag steht für sich.
  const suche = (...t) => t.filter(Boolean).join(' ').toLowerCase();
  const offen = [...liste(daten, 'pruefung').filter(p => p.status === 'laufend').map(v => ({ v, art: 'pruefung' })), ...liste(daten, 'einsatz').filter(e => e.status === 'offen').map(v => ({ v, art: 'einsatz' }))].filter(x => mein(istMein, x.v.techniker));
  const jeAuftrag = new Map(), einzeln = [];
  for (const x of offen) { if (!alleAuftraege.has(x.v.auftrag)) einzeln.push(x); else if (jeAuftrag.has(x.v.auftrag)) jeAuftrag.get(x.v.auftrag).push(x); else jeAuftrag.set(x.v.auftrag, [x]); }
  const name = v => (phaseName ? phaseName(v) : '') || v.art || '', stand = au => (standVon ? standVon(au) : istGemeldet(au) ? 'gemeldet' : au.pausiert === true ? 'pausiert' : 'arbeit');
  const interne = liste(daten, 'auftrag').filter(a => a.intern && !(auftragFertig || fertig)(a) && jeAuftrag.has(a.id));
  const auftraege = [...meineAuftraege, ...interne].map(au => {
    const P = jeAuftrag.get(au.id) || [], AN = [...new Set([...anlagenVon(au), ...P.map(x => A.get(x.v.anlage)).filter(Boolean)])], k = kundeNameVonAuftrag(au) || kundeAn(AN[0])?.name || '';
    return { id: au.id, auftrag: au.id, intern: !!au.intern, nummer: au.nummer || '', titel: au.intern ? [[...new Set(P.map(x => name(x.v)))].join(', '), titelAn(AN[0])].filter(Boolean).join(' – ') : au.titel || '', anlage: AN[0]?.id || '', prio: au.prioritaet || '', frist: au.frist || '', kunde: k,
      vorgaenge: P.map(x => x.v.id), arten: [...new Set(P.map(x => x.art))], stand: stand(au), suchtext: suche(k, au.nummer, au.titel, ...AN.flatMap(a => [kundeAn(a)?.name, sucheAn(a)]), ...P.map(x => name(x.v))) };
  });
  for (const { v, art } of einzeln) { const a = A.get(v.anlage), k = kundeAn(a)?.name || '', ohne = art === 'einsatz' ? 'Einsatz ohne Anlage' : 'Prüfung ohne Anlage';
    auftraege.push({ id: v.id, auftrag: '', intern: false, nummer: '', titel: a ? [name(v), titelAn(a)].filter(Boolean).join(' – ') : ohne, anlage: a ? a.id : '', prio: '', frist: '', kunde: k, vorgaenge: [v.id], arten: [art], stand: v.pausiert === true ? 'pausiert' : 'arbeit', suchtext: suche(k, sucheAn(a), name(v), a ? '' : ohne) }); }
  // Reihenfolge: in Arbeit, pausiert, geplant, fertig gemeldet; darin nach Frist, dann Nummer
  const REIHE = { arbeit: 0, pausiert: 1, geplant: 2, gemeldet: 3 };
  auftraege.sort((x, y) => (REIHE[x.stand] ?? 2) - (REIHE[y.stand] ?? 2) || nachFrist(x.frist, y.frist) || String(x.nummer).localeCompare(String(y.nummer)) || String(x.titel).localeCompare(String(y.titel), 'de'));

  const wartungen = [];
  for (const a of meineAn) { const f = faellig && faellig(a); if (f && f.datum && (f.ueberfaellig || f.datum <= grenzeW)) { const k = kundeAn(a); wartungen.push({ id: a.id, titel: titelAn(a), datum: f.datum, ueberfaellig: !!f.ueberfaellig, kunde: k ? k.name : '' }); } }
  wartungen.sort((x, y) => x.datum.localeCompare(y.datum));

  const km = new Map();
  for (const a of meineAn) { const k = kundeAn(a); if (k && !km.has(k.id)) km.set(k.id, { id: k.id, name: k.name }); }
  const kunden = [...km.values()].sort((x, y) => String(x.name).localeCompare(String(y.name), 'de'));
  // fertig gemeldete Aufträge (für das Büro: alle, nicht nur eigene), älteste Meldung zuerst
  const gemeldet = liste(daten, 'auftrag').filter(a => !a.intern && !(auftragFertig || fertig)(a) && istGemeldet(a)).sort((x, y) => zeitVon(x.gemeldet).localeCompare(zeitVon(y.gemeldet)) || String(x.id).localeCompare(String(y.id)))
    .map(a => ({ id: a.id, nummer: a.nummer || '', titel: a.titel || '', kunde: kundeNameVonAuftrag(a) || '', zeit: zeitVon(a.gemeldet), von: a.gemeldet.von || '', hinweis: a.gemeldet.hinweis || '' }));
  return { termine, termineOffen, dringend, auftraege, wartungen, kunden, gemeldet };
}

/** Meine Aufträge filtern: `suche` (alle Wörter im Suchtext, ohne Groß/Klein), `stand` (Ablaufstand 'arbeit'|'pausiert'|'geplant'|'gemeldet'|'alle'/leer), `art` ('pruefung'|'einsatz'/leer: Aufträge, in denen ich so einen offenen Vorgang habe). */
export function filtern(auftraege, { suche = '', stand = '', art = '' } = {}) {
  const w = klein(suche).split(/\s+/).filter(Boolean);
  return (auftraege || []).filter(v => (!stand || stand === 'alle' || v.stand === stand) && (!art || v.arten.includes(art)) && w.every(x => klein(v.suchtext).includes(x)));
}
