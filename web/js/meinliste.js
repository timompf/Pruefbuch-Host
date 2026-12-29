// BMA Servicebuch – „Mein Bereich“ (Spec C). Rein, ohne Imports; die Oberfläche (meinbereich) liefert die Daten und die Hilfsfunktionen.
// „Mein“: Der Aufrufer übergibt `istMein(name) → bool` (z. B. `n => istMein(n, meineNamen(konto, personen))` aus personen.js), damit dieses Modul ohne Imports bleibt.
// Ein Namensfeld ist mein, wenn der Name mein ist; bei Arrays (`pruefung.techniker`), wenn irgendein Element mein ist.
// Ein Auftrag ist mein, wenn `auftrag.techniker` mein ist ODER eine seiner Phasen (Prüfung/Einsatz mit `auftrag` = Auftrags-Id) mir gehört.
// Priorität ist das vorhandene Auftragsfeld `prioritaet` ('', 'Niedrig', 'Mittel', 'Hoch'). `pausiert === true` am Vorgang ist das gemeinsame Team-Feld.

import { alle as zugewiesene } from './zuweisung.js';      // alle Techniker des Auftrags und seiner Anlagen (29.12.2026)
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
const fertig = a => !!a.archiv || String(a.status || '').trim().toLowerCase() === 'abgeschlossen';
const klein = s => String(s || '').toLowerCase();

/** Alles für „Mein Bereich“ → { termine, termineOffen, dringend, vorgaenge, auftraege, wartungen, kunden }.
 *  Eingabe: { daten: { anlage, termin, auftrag, pruefung, einsatz, aufgabe }, istMein(name), heute: 'YYYY-MM-DD',
 *  faellig(anlage) → { datum, ueberfaellig } | null, kundeVon(anlage) → { id, name } | null,
 *  kundeName?(kundenId) → Name (Auftragskunde `auftrag.kunde`), auftragFertig?(auftrag) → bool (Standard: archiv oder Status „abgeschlossen“; die Oberfläche übergibt `F.auftragFertig`), anlageTitel?(anlage) → Text (Anzeige), phaseName?(vorgang) → Text,
 *  suchtextAnlage?(anlage) → Text für die Suche (z. B. langer Titel mit Kunde und Objekt; Standard: anlageTitel) } */
export function meineDaten({ daten, istMein, heute, faellig, kundeVon, kundeName, anlageTitel, phaseName, auftragFertig, suchtextAnlage }) {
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
  const meineAuftraege = liste(daten, 'auftrag').filter(a => !a.intern && !(auftragFertig || fertig)(a) && (mein(istMein, zugewiesene(a)) || auMitPhase.has(a.id)));
  // Kundenname eines Auftrags: Auftragskunde (`au.kunde`, über `kundeName`), sonst Kunde seiner ersten Anlage
  const kundeNameVonAuftrag = au => { const n = au.kunde && kundeName && kundeName(au.kunde); if (n) return n; const a = A.get(au.anlage) || (Array.isArray(au.anlagen) ? au.anlagen.map(i => A.get(i)).find(Boolean) : null); const k = kundeAn(a); return k ? k.name : ''; };

  const meineAn = anlagen.filter(a => mein(istMein, a.techniker));
  const termine = liste(daten, 'termin').filter(t => mein(istMein, t.techniker) && t.datum && (t.bisDatum > t.datum ? t.bisDatum : t.datum) >= heute && !t.erledigt)      // mehrtägig: bis zum letzten Tag
    .sort((x, y) => String(x.datum).localeCompare(y.datum) || String(x.zeit || '').localeCompare(String(y.zeit || ''))).slice(0, MAX_TERMINE);

  // vergangen, aber nicht erledigt (27.12.2026): die neuesten MAX_OFFEN. Eigene Termine (Besprechung, Urlaub) kennen kein „erledigt“; Termine beendeter Vorgänge und Aufträge zählen nicht
  const AUF = new Map(liste(daten, 'auftrag').map(x => [x.id, x])), VGA = new Map([...liste(daten, 'einsatz'), ...liste(daten, 'pruefung')].map(x => [x.id, x]));
  const beendet = t => { const au = AUF.get(t.auftrag), v = VGA.get(t.vorgang); return !!(au && (auftragFertig || fertig)(au)) || !!(v && ['abgeschlossen', 'abgebrochen'].includes(v.status)); };
  const termineOffen = liste(daten, 'termin').filter(t => mein(istMein, t.techniker) && t.datum && t.datum < heute && !t.erledigt && (t.anlage || t.auftrag) && !beendet(t))
    .sort((x, y) => String(y.datum).localeCompare(x.datum)).slice(0, MAX_OFFEN).reverse();

  const bezugAu = (au, vg) => { const v = vg && phaseVon.get(vg); const k = au ? kundeNameVonAuftrag(au) : '';
    return { auftrag: au ? au.id : '', nummer: au ? au.nummer || '' : '', ...(v ? { phase: v.id, phaseName: phaseName ? phaseName(v) : v.art || '' } : {}), kunde: k }; };
  const dringend = [];
  for (const a of meineAn) { const f = faellig && faellig(a); if (f && f.ueberfaellig) { const k = kundeAn(a); dringend.push({ art: 'wartung', id: a.id, titel: titelAn(a), frist: f.datum || '', prio: '', ueberfaellig: true, bezug: { kunde: k ? k.name : '' } }); } }
  for (const au of meineAuftraege) {
    if (istDringend(au, heute)) dringend.push({ art: 'auftrag', id: au.id, titel: au.titel || au.nummer || '', frist: au.frist || '', prio: au.prioritaet || '', ueberfaellig: !!au.frist && au.frist < heute, bezug: bezugAu(au) });
  }
  const meineId = new Set(meineAuftraege.map(a => a.id));
  for (const g of liste(daten, 'aufgabe')) {
    if (g.erledigt || !g.frist || g.frist > grenze || !meineId.has(g.auftrag)) continue;
    dringend.push({ art: 'aufgabe', id: g.id, titel: g.titel || 'Aufgabe', frist: g.frist, prio: '', ueberfaellig: g.frist < heute, bezug: bezugAu(alleAuftraege.get(g.auftrag), g.vorgang) });
  }
  const rang = d => PRIO_RANG[d.prio] ?? 2;
  dringend.sort((x, y) => (y.ueberfaellig - x.ueberfaellig) || (x.frist && y.frist ? x.frist.localeCompare(y.frist) : x.frist ? -1 : y.frist ? 1 : 0) || rang(x) - rang(y));

  const vorgaenge = [];
  const suche = (...t) => t.filter(Boolean).join(' ').toLowerCase();
  const stand = v => (v.pausiert === true ? 'pausiert' : 'laufend');   // bei Phasen wird der Auftrag übergeben: dort liegt pausiert (Spec C)
  // Auftrag selbst: ohne Vor-Ort-Eintrag (vo_<id>) und nicht pausiert = „offen“ (noch nie gestartet); laufende Phasen bleiben „laufend“
  const standAuftrag = au => (au.pausiert === true ? 'pausiert' : Object.keys(au).some(k => k.startsWith('vo_') && au[k] && typeof au[k] === 'object' && !au[k].weg) ? 'laufend' : 'offen');
  // Phasen eines abgeschlossenen (oder archivierten) Auftrags laufen nicht mehr – auch wenn die Phase selbst nie abgeschlossen wurde (Fehler 21.12.2026)
  const auFertig = v => { const au = v.auftrag && alleAuftraege.get(v.auftrag); return !!au && (auftragFertig || fertig)(au); };
  for (const p of liste(daten, 'pruefung')) {
    if (p.status !== 'laufend' || !mein(istMein, p.techniker) || auFertig(p)) continue;
    const a = A.get(p.anlage), k = kundeAn(a), au = alleAuftraege.get(p.auftrag);
    vorgaenge.push({ art: 'pruefung', id: p.id, titel: a ? titelAn(a) : 'Prüfung ohne Anlage', stand: stand(au || p), suchtext: suche(k && k.name, au && kundeNameVonAuftrag(au), sucheAn(a), au && au.nummer, au && au.titel, a ? '' : 'prüfung ohne anlage') });
  }
  for (const e of liste(daten, 'einsatz')) {
    if (e.status !== 'offen' || !mein(istMein, e.techniker) || auFertig(e)) continue;
    const a = A.get(e.anlage), k = kundeAn(a), au = alleAuftraege.get(e.auftrag);
    vorgaenge.push({ art: 'einsatz', id: e.id, titel: a ? titelAn(a) : 'Einsatz ohne Anlage', stand: stand(au || e), suchtext: suche(k && k.name, au && kundeNameVonAuftrag(au), sucheAn(a), au && au.nummer, au && au.titel, a ? '' : 'einsatz ohne anlage') });
  }
  for (const au of meineAuftraege.filter(a => !istGemeldet(a))) vorgaenge.push({ art: 'auftrag', id: au.id, titel: `${au.nummer || ''} ${au.titel || ''}`.trim() || 'Auftrag', stand: standAuftrag(au), suchtext: suche(kundeNameVonAuftrag(au), au.nummer, au.titel, ...anlagenVon(au).map(sucheAn)) });

  const auftraege = meineAuftraege.map(au => ({ id: au.id, nummer: au.nummer || '', titel: au.titel || '', prio: au.prioritaet || '', frist: au.frist || '', kunde: kundeNameVonAuftrag(au), status: au.status || '' }))
    .sort((x, y) => (x.frist && y.frist ? x.frist.localeCompare(y.frist) : x.frist ? -1 : y.frist ? 1 : 0) || String(x.nummer).localeCompare(String(y.nummer)));

  const wartungen = [];
  for (const a of meineAn) { const f = faellig && faellig(a); if (f && f.datum && (f.ueberfaellig || f.datum <= grenzeW)) { const k = kundeAn(a); wartungen.push({ id: a.id, titel: titelAn(a), datum: f.datum, ueberfaellig: !!f.ueberfaellig, kunde: k ? k.name : '' }); } }
  wartungen.sort((x, y) => x.datum.localeCompare(y.datum));

  const km = new Map();
  for (const a of meineAn) { const k = kundeAn(a); if (k && !km.has(k.id)) km.set(k.id, { id: k.id, name: k.name }); }
  const kunden = [...km.values()].sort((x, y) => String(x.name).localeCompare(String(y.name), 'de'));
  // fertig gemeldete Aufträge (für das Büro: alle, nicht nur eigene), älteste Meldung zuerst
  const gemeldet = liste(daten, 'auftrag').filter(a => !a.intern && !(auftragFertig || fertig)(a) && istGemeldet(a)).sort((x, y) => zeitVon(x.gemeldet).localeCompare(zeitVon(y.gemeldet)) || String(x.id).localeCompare(String(y.id)))
    .map(a => ({ id: a.id, nummer: a.nummer || '', titel: a.titel || '', kunde: kundeNameVonAuftrag(a) || '', zeit: zeitVon(a.gemeldet), von: a.gemeldet.von || '', hinweis: a.gemeldet.hinweis || '' }));
  return { termine, termineOffen, dringend, vorgaenge, auftraege, wartungen, kunden, gemeldet };
}

/** Meine Vorgänge filtern: `suche` (alle Wörter im Suchtext, ohne Groß/Klein), `stand` ('laufend'|'pausiert'|'offen'|'alle'/leer; „offen“ = Auftrag noch nie gestartet), `art` ('pruefung'|'einsatz'|'auftrag'/leer). */
export function filtern(vorgaenge, { suche = '', stand = '', art = '' } = {}) {
  const w = klein(suche).split(/\s+/).filter(Boolean);
  return (vorgaenge || []).filter(v => (!stand || stand === 'alle' || v.stand === stand) && (!art || v.art === art) && w.every(x => klein(v.suchtext).includes(x)));
}
