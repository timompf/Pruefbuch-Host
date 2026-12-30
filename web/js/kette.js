// BMA Servicebuch – Auftrag als Kette von Schritten, Stufe 1 (Entwurf 18.12.2026). Rein; importiert nur terminarten.js (ebenfalls rein).
// Die Daten der Phasen (Einsätze, Prüfungen) bleiben, wie sie sind. Am Auftrag stehen die Auftragsart (`art`) und je Schritt ein Feld
// `sch_<id>` = { art, pos, vorgang?, weg? } – ein Feld je Schritt, damit zwei Geräte gleichzeitig ändern können. Stände werden berechnet, nicht gespeichert.

import { artText } from './terminarten.js';

export const AUFTRAGSARTEN = { stoerung: 'Störung / Instandsetzung', meldertausch: 'Meldertausch', erweiterung: 'Erweiterung / Änderung', neuanlage: 'Neuanlage', sonstiges: 'Sonstiges' };
/** Namen aller Schritte: die drei Schritte ohne eigenen Vorgang und die Phasenarten (Kopie der Schlüssel aus phasen.js) */
export const SCHRITTNAMEN = {
  arbeiten: 'Arbeiten', doku: 'Dokumentation', abschluss: 'Abschluss',
  stoerung: 'Störungseinsatz', instandsetzung: 'Instandsetzung', ibn: 'Inbetriebnahme', meldertausch: 'Meldertausch', abnahme: 'Begleitung Sachverständigenabnahme',
  sv: 'Begleitung Sachverständigenabnahme', uebergabe: 'Übergabe an den Betreiber', unterweisung: 'Unterweisung', wartung: 'Wartung', inspektion: 'Inspektion',
  aenderung: 'Anlagenänderung', errichtung: 'Errichtung (alt)', aufschaltung: 'Aufschaltung',
};
/** Kurze Namen für die Ablaufleiste */
export const SCHRITT_KURZ = { doku: 'Doku', stoerung: 'Störung', abnahme: 'SV-Abnahme', sv: 'SV-Abnahme', uebergabe: 'Übergabe', aenderung: 'Änderung', errichtung: 'Errichtung' };
export const STAND_NAMEN = { geplant: 'geplant', laeuft: 'läuft', pausiert: 'pausiert', angefragt: 'Abschluss angefragt', fertig: 'fertig', revision: 'Revision prüfen', fehlt: 'nicht verfügbar' };
export const STAND_ZEICHEN = { geplant: '○', laeuft: '●', pausiert: '◐', angefragt: '◐', fertig: '✓', revision: '↻', fehlt: '–' };
export const ABLAUF_NAMEN = { geplant: 'geplant', arbeit: 'läuft', pausiert: 'pausiert', gemeldet: 'fertig gemeldet', abgeschlossen: 'abgeschlossen' };
/** Ein Stand, eine Farbe (29.12.2026): grau geplant, blau läuft, gelb pausiert, grün fertig. Rot ist kein Stand, sondern heißt überfällig, Mangel oder dringend */
export const STAND_FARBE = { geplant: 'grau', laeuft: 'blau', pausiert: 'gelb', angefragt: 'gelb', fertig: 'gruen', revision: 'gelb', fehlt: 'grau' };
export const ABLAUF_FARBE = { geplant: 'grau', arbeit: 'blau', pausiert: 'gelb', gemeldet: 'gruen', abgeschlossen: 'gruen' };
/** Schritte ohne eigenen Vorgang · Schritte, deren Vorgang ein Einsatz ist (entsteht beim Anlegen) · Schritte, deren Vorgang eine Prüfung ist (entsteht beim Starten) */
export const OHNE_VORGANG = ['arbeiten', 'doku', 'abschluss'];
export const EINSATZ_SCHRITTE = ['stoerung', 'instandsetzung', 'abnahme', 'sv', 'aufschaltung', 'uebergabe', 'unterweisung'];
export const PRUEF_SCHRITTE = ['ibn', 'meldertausch'];
/** Schritte, die sich neu anlegen lassen (Teil F, 19.12.2026): „sv“ ist in der Sachverständigenabnahme aufgegangen und bleibt nur für frühere Einsätze */
export const SCHRITTE_NEU = ['arbeiten', 'stoerung', 'instandsetzung', 'ibn', 'meldertausch', 'doku', 'abnahme', 'aufschaltung', 'uebergabe', 'unterweisung'];

const VORSCHLAG = {
  stoerung: 'instandsetzung+ stoerung-', meldertausch: 'meldertausch+',
  erweiterung: 'arbeiten+ ibn+ doku+ abnahme- aufschaltung- uebergabe+ unterweisung-', neuanlage: 'arbeiten+ ibn+ doku+ abnahme+ aufschaltung- uebergabe+ unterweisung+', sonstiges: 'arbeiten+',
};
/** Schritte, die eine Auftragsart vorschlägt: [{ art, an }] – ohne „abschluss“, der steht immer am Ende */
export function vorschlag(art) {
  return (VORSCHLAG[art] || VORSCHLAG.sonstiges).split(' ').map(x => ({ art: x.slice(0, -1), an: x.endsWith('+') }));
}
/** Fachliche Reihenfolge für Phasen, die in keinem Schritt stehen, und für Aufträge ohne Schritte */
const STUFE = { arbeiten: 0, stoerung: 1, instandsetzung: 1, errichtung: 1, wartung: 1, inspektion: 1, aenderung: 1, ibn: 2, meldertausch: 3, doku: 4, abnahme: 5, sv: 6, aufschaltung: 6.5, uebergabe: 7, unterweisung: 8, abschluss: 9 };
const stufe = art => STUFE[art] ?? 1;

/** Schritte eines Auftrags aus seinen Feldern `sch_*`, ohne gestrichene, nach `pos` (bei Gleichstand nach Kennung) */
export function schritteVon(auftrag) {      // anlage: nur bei Aufträgen über mehrere Anlagen gesetzt
  return Object.entries(auftrag || {}).filter(([k, v]) => k.startsWith('sch_') && v && typeof v === 'object' && v.art && !v.weg)
    .map(([k, v]) => ({ id: k.slice(4), art: String(v.art), pos: Number(v.pos) || 0, vorgang: v.vorgang ? String(v.vorgang) : '', anlage: v.anlage ? String(v.anlage) : '' }))
    .sort((a, b) => a.pos - b.pos || a.id.localeCompare(b.id));
}
const klein = s => String(s || '').toLowerCase();
/** Stand einer Phase: fertig · angefragt · pausiert · laeuft (Status „laufend“ oder schon Zeit/Inhalt) · geplant */
export function phasenStand(p) {
  if (!p) return 'fehlt';
  if (klein(p.status) === 'abgeschlossen') return 'fertig';
  if (klein(p.status) === 'abgebrochen') return 'geplant';      // zählt nicht, auch wenn schon Zeit erfasst ist: steht noch aus (30.12.2026)
  if (p.anfrage) return 'angefragt';      // wartet auf den Abschluss durch den Projektleiter (30.12.2026)
  if (p.pausiert) return 'pausiert';
  return klein(p.status) === 'laufend' || p.aktiv ? 'laeuft' : 'geplant';
}
const hatFeld = (au, vorsilbe) => Object.keys(au || {}).some(k => k.startsWith(vorsilbe) && au[k]);
const zeitVon = x => (x && typeof x === 'object' ? String(x.zeit || '') : '');
/** Ist der Auftrag fertig gemeldet (und seither nicht zurückgegeben)? */
export function istGemeldet(auftrag) {
  const g = zeitVon(auftrag?.gemeldet), z = zeitVon(auftrag?.zurueck);
  return !!auftrag?.gemeldet && !(auftrag?.zurueck && z >= g);
}
const eintrag = (id, art, stand, p) => ({ id, art, name: SCHRITTNAMEN[art] || art, stand, vorgang: p ? p.id : '', quelle: p ? p.quelle || '' : '' });

/** Kette eines Auftrags: [{ id, art, name, stand, vorgang, quelle }].
 *  phasen wie phasenDesAuftrags (zusätzlich aktiv, pausiert, ende) · dokumente = [{ fertig }] · fertig = Auftrag abgeschlossen ·
 *  arbeitOffen = offene Nachweise und Aufgaben ohne eigenen Schritt: solange es welche gibt, ist „Arbeiten“ nicht fertig (29.12.2026) */
export function kette({ auftrag = {}, phasen = [], dokumente = [], fertig = false, arbeitOffen = 0 } = {}) {
  auftrag = auftrag || {}; phasen = (phasen || []).filter(Boolean); dokumente = dokumente || [];
  const S = schritteVon(auftrag), frei = new Map(phasen.map(p => [String(p.id), p])), L = [];
  const nimm = id => { const p = frei.get(String(id)); if (p) frei.delete(String(id)); return p; };
  if (S.length) {
    for (const s of S) {
      if (s.art === 'abschluss') continue;
      if (OHNE_VORGANG.includes(s.art)) { L.push(eintrag(s.id, s.art, 'geplant')); continue; }
      if (s.vorgang) { const p = nimm(s.vorgang); L.push(p ? eintrag(s.id, s.art, phasenStand(p), p) : { ...eintrag(s.id, s.art, 'fehlt'), vorgang: s.vorgang }); continue; }
      const p = [...frei.values()].find(x => x.art === s.art && (!s.anlage || !x.anlage || x.anlage === s.anlage));      // geplante Inbetriebnahme: die erste noch freie Prüfung dieser Art gilt als ihr Vorgang
      if (p) frei.delete(String(p.id));
      L.push(eintrag(s.id, s.art, p ? phasenStand(p) : 'geplant', p));
    }
  } else {
    L.push(eintrag('arbeiten', 'arbeiten', 'geplant'));
    if (phasen.some(p => p.art === 'ibn') || dokumente.length) L.push(eintrag('doku', 'doku', 'geplant'));
  }
  // Phasen, die in keinem Schritt stehen: fachlich einsortieren – hinter den letzten Schritt gleicher oder früherer Stufe, untereinander nach Datum
  const rest = [...frei.values()].sort((a, b) => stufe(a.art) - stufe(b.art) || String(a.datum || '').localeCompare(String(b.datum || '')) || String(a.id).localeCompare(String(b.id)));
  for (const p of rest) {
    let i = L.length; while (i > 0 && stufe(L[i - 1].art) > stufe(p.art)) i--;
    L.splice(i, 0, eintrag(String(p.id), p.art, phasenStand(p), p));
  }
  // Abgeschlossener Auftrag: kein Schritt läuft oder pausiert mehr – begonnene Phasen ohne eigenen Abschluss gelten als abgeschlossen (Fehler 21.12.2026)
  if (fertig) for (const s of L) if (s.stand === 'laeuft' || s.stand === 'pausiert') s.stand = 'fertig';
  L.push(eintrag('abschluss', 'abschluss', fertig ? 'fertig' : istGemeldet(auftrag) ? 'laeuft' : 'geplant'));
  // Stände der Schritte ohne eigenen Vorgang
  const abnahme = phasen.filter(p => p.art === 'abnahme' && phasenStand(p) === 'fertig').map(p => String(p.ende || p.datum || '')).sort().pop();
  L.forEach((s, i) => {
    if (s.art === 'doku') {
      const alle = dokumente.length && dokumente.every(d => d && d.fertig);
      s.stand = !dokumente.length ? 'geplant' : !alle ? 'laeuft' : 'fertig';
      if (abnahme !== undefined && !(auftrag.dokuRev && zeitVon(auftrag.dokuRev) >= abnahme)) s.stand = 'revision';
    } else if (s.art === 'arbeiten') {
      const S2 = L.slice(i + 1).filter(x => x.art !== 'abschluss' && x.art !== 'doku').map(x => x.stand), spaeter = S2.some(x => ['laeuft', 'pausiert', 'angefragt', 'fertig'].includes(x));
      const begonnen = hatFeld(auftrag, 'vo_') || hatFeld(auftrag, 'be_');
      s.stand = fertig || istGemeldet(auftrag) || (spaeter && !arbeitOffen) ? 'fertig' : !begonnen && !spaeter ? 'geplant' : auftrag.pausiert && !S2.includes('laeuft') ? 'pausiert' : 'laeuft';
    }
  });
  return L;
}

/** Ablaufstand des Auftrags – vom Programm aus der Arbeit berechnet: geplant · arbeit · pausiert · gemeldet · abgeschlossen */
export function ablaufstand({ auftrag = {}, phasen = [], fertig = false } = {}) {
  auftrag = auftrag || {};
  if (fertig) return 'abgeschlossen';
  if (istGemeldet(auftrag)) return 'gemeldet';
  const begonnen = hatFeld(auftrag, 'vo_') || hatFeld(auftrag, 'be_') || !!auftrag.zurueck || (phasen || []).some(p => p && phasenStand(p) !== 'geplant');
  if (!begonnen) return 'geplant';
  return auftrag.pausiert && !(phasen || []).some(p => p && phasenStand(p) === 'laeuft') ? 'pausiert' : 'arbeit';
}

/** Sammlung des Auftrags (Auftragsblatt): Mängel, Notizen und Fotos aller Schritte, jeder Eintrag mit dem Namen seines Schritts.
 *  maengel = [{ id, text, offen, vorgang }] · notizen = [{ id, text, art, vorgang }] · dateien = [{ id, name, kat, bezug }] (bezug: vorgang:<id> | mangel:<id> | auftrag:<id>).
 *  Einträge ohne Phase (oder mit unbekanntem Vorgang) gehören zum Schritt „Arbeiten“. */
export function sammlung({ kette = [], maengel = [], notizen = [], dateien = [] } = {}) {
  const N = new Map((kette || []).filter(s => s && s.vorgang).map(s => [String(s.vorgang), s.voll || s.name]));
  const zu = v => ({ vorgang: N.has(String(v || '')) ? String(v) : '', schritt: N.get(String(v || '')) || SCHRITTNAMEN.arbeiten });
  const M = (maengel || []).filter(Boolean).map(m => ({ id: m.id, text: String(m.text || ''), offen: !!m.offen, ...zu(m.vorgang) }));
  const mv = new Map((maengel || []).filter(Boolean).map(m => [String(m.id), m.vorgang]));
  const F = (dateien || []).filter(d => d && klein(d.kat) === 'foto').map(d => { const [art, id] = String(d.bezug || '').split(':');
    return { id: d.id, name: String(d.name || ''), ...zu(art === 'vorgang' ? id : art === 'mangel' ? mv.get(String(id)) : '') }; });
  return { maengel: M, notizen: (notizen || []).filter(Boolean).map(n => ({ id: n.id, text: String(n.text || ''), art: n.art || '', ...zu(n.vorgang) })), fotos: F };
}

const tag = d => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : String(d || ''); };
/** Prüfliste vor „Fertig melden“ und „Abschließen“: [{ art: 'schritt'|'doku'|'aufgabe'|'stunden'|'nachweis'|'unterschrift'|'termin'|'loeschantrag'|'protokoll', ok, text, ziel }].
 *  kette wie kette() · aufgaben = offene [{ id, titel }] · tageOhneStunden = [{ datum, techniker }] · offeneNachweise = Anzahl · offeneUnterschriften = [{ name, vorgang }] · termine = offene [{ datum, art, titel }], die nach heute liegen oder kein Datum haben.
 *  Offene Einträge haben zusätzlich gruppe ('noetig' | 'schritte' | 'arbeit'), titel, zusatz, knopf und dringend (überfällig) für die Seite „Abschluss“; nachweise = { stunden, material } teilt die offenen Nachweise auf.
 *  „Arbeiten“ und „Abschluss“ zählen nicht (die Arbeit endet mit dem Melden). ziel = Abschnitt des Auftrags oder Kennung des Schritts (phase-<id>, schritt-<id>). */
export function pruefliste({ kette: KE = [], aufgaben = [], tageOhneStunden = [], offeneNachweise = 0, offeneUnterschriften = [], termine = [], nachweise = null, protokolle = [], loeschantraege = 0, heute = '' } = {}) {
  const L = [], G = { gruppe: 'arbeit', knopf: 'Öffnen' };
  for (const s of (KE || []).filter(x => x && x.art !== 'arbeiten' && x.art !== 'abschluss')) {
    const ziel = s.art === 'doku' ? 'dokumente' : s.vorgang && s.stand !== 'fehlt' ? 'phase-' + s.vorgang : 'schritt-' + s.id, ok = s.stand === 'fertig';
    L.push({ art: s.art === 'doku' ? 'doku' : 'schritt', ok, text: ok ? `${s.voll || s.name}: abgeschlossen` : `${s.voll || s.name}: ${s.art === 'doku' && s.stand !== 'revision' ? 'noch nicht fertig' : STAND_NAMEN[s.stand] || s.stand}`, ziel, gruppe: 'schritte', titel: s.name, zusatz: s.stand === 'revision' ? 'nach der Abnahme prüfen, ob sie noch stimmt' : [s.ort, STAND_NAMEN[s.stand]].filter(Boolean).join(' · '), knopf: 'Öffnen' });
  }
  if (!L.some(x => x.art === 'schritt')) L.unshift({ art: 'schritt', ok: true, text: 'Keine offenen Schritte', ziel: '' });
  if (!L.some(x => x.art === 'doku')) L.push({ art: 'doku', ok: true, text: 'Keine Dokumentation vorgesehen', ziel: 'dokumente' });
  const A = (aufgaben || []).filter(Boolean);
  if (A.length) for (const a of A) L.push({ art: 'aufgabe', ok: false, text: `Aufgabe offen: ${a.titel || ''}`, ziel: 'aufgaben', ...G, titel: a.titel || 'Aufgabe', zusatz: !a.frist ? 'Aufgabe' : heute && a.frist < heute ? `überfällig seit ${tag(a.frist)}` : `Aufgabe · Frist ${tag(a.frist)}`, dringend: !!(a.frist && heute && a.frist < heute) }); else L.push({ art: 'aufgabe', ok: true, text: 'Keine offenen Aufgaben', ziel: 'aufgaben' });
  const T = (tageOhneStunden || []).filter(Boolean);
  if (T.length) for (const x of T) L.push({ art: 'stunden', ok: false, text: `Keine Stunden gebucht für den ${tag(x.datum)}${x.techniker ? ` (${x.techniker})` : ''}`, ziel: 'zeiten', ...G, titel: `Keine Stunden für den ${tag(x.datum)}`, zusatz: x.techniker || '' }); else L.push({ art: 'stunden', ok: true, text: 'Stunden zu allen Tagen vor Ort gebucht', ziel: 'zeiten' });
  const n = Number(offeneNachweise) || 0;
  L.push({ art: 'nachweis', ok: !n, text: n ? `${n} ${n === 1 ? 'Buchung' : 'Buchungen'} noch nachzuweisen` : 'Alle Buchungen nachgewiesen', ziel: nachweise && !nachweise.stunden ? 'material' : 'zeiten', ...G, titel: `${n} ${n === 1 ? 'Buchung' : 'Buchungen'} noch nachzuweisen`, zusatz: nachweise ? [nachweise.stunden ? `${nachweise.stunden} × Stunden` : '', nachweise.material ? `${nachweise.material} × Material` : ''].filter(Boolean).join(', ') : '', knopf: 'Nachweisen' });
  const U = (offeneUnterschriften || []).filter(Boolean);
  if (U.length) for (const u of U) L.push({ art: 'unterschrift', ok: false, text: `Unterschrift offen: ${u.name || ''}`, ziel: u.vorgang ? 'phase-' + u.vorgang : '', ...G, titel: `Unterschrift ${u.name || ''}`.trim(), zusatz: 'fehlt noch' }); else L.push({ art: 'unterschrift', ok: true, text: 'Keine Unterschrift offen', ziel: '' });
  for (const t of (termine || []).filter(Boolean)) L.push({ art: 'termin', ok: false, text: `Termin offen: ${[tag(t.datum), artText(t)].filter(Boolean).join(' ')}`, ziel: 'termine', ...G, titel: `Termin ${[tag(t.datum), artText(t)].filter(Boolean).join(' ')}`, zusatz: 'noch nicht erledigt' });
  const n2 = Number(loeschantraege) || 0, lt = `${n2} ${n2 === 1 ? 'Löschantrag' : 'Löschanträge'} offen`;
  if (n2) L.push({ art: 'loeschantrag', ok: false, text: lt, ziel: 'anhaenge', ...G, titel: lt, zusatz: 'verfällt mit dem Abschluss' });
  // Gelöschte Protokolle (30.12.2026): als Einziges sperrt das den Abschluss, bis es im selben Schritt wieder ein fertiges gibt
  L.unshift(...(protokolle || []).map(p => ({ art: 'protokoll', ok: false, sperrt: true, gruppe: 'noetig', text: `${p.titel || 'Protokoll'}: gelöscht, neu erstellen`, titel: p.titel || 'Protokoll', zusatz: `am ${tag(p.zeit)} gelöscht, bitte neu erstellen`, dringend: true, knopf: 'Neu erstellen', ziel: p.ziel || 'dokumente' })));
  return L;
}
