// BMA Servicebuch – Auftrag als Kette von Schritten, Stufe 1 (Entwurf 18.12.2026). Rein, ohne Imports.
// Die Daten der Phasen (Einsätze, Prüfungen) bleiben, wie sie sind. Am Auftrag stehen die Auftragsart (`art`) und je Schritt ein Feld
// `sch_<id>` = { art, pos, vorgang?, weg? } – ein Feld je Schritt, damit zwei Geräte gleichzeitig ändern können. Stände werden berechnet, nicht gespeichert.

export const AUFTRAGSARTEN = { stoerung: 'Störung / Instandsetzung', meldertausch: 'Meldertausch', erweiterung: 'Erweiterung / Änderung', neuanlage: 'Neuanlage', sonstiges: 'Sonstiges' };
/** Namen aller Schritte: die drei Schritte ohne eigenen Vorgang und die Phasenarten (Kopie der Schlüssel aus phasen.js) */
export const SCHRITTNAMEN = {
  arbeiten: 'Arbeiten', doku: 'Dokumentation', abschluss: 'Abschluss',
  stoerung: 'Störungseinsatz', instandsetzung: 'Instandsetzung', ibn: 'Inbetriebnahme', meldertausch: 'Meldertausch', abnahme: 'Abnahme (Sachverständiger)',
  sv: 'Begleitung Sachverständigenprüfung', uebergabe: 'Übergabe an den Betreiber', unterweisung: 'Unterweisung', wartung: 'Wartung', inspektion: 'Inspektion',
  aenderung: 'Anlagenänderung', errichtung: 'Errichtung (alt)',
};
/** Kurze Namen für die Ablaufleiste */
export const SCHRITT_KURZ = { doku: 'Doku', stoerung: 'Störung', abnahme: 'Abnahme', sv: 'SV-Prüfung', uebergabe: 'Übergabe', aenderung: 'Änderung', errichtung: 'Errichtung' };
export const STAND_NAMEN = { geplant: 'geplant', laeuft: 'läuft', pausiert: 'pausiert', fertig: 'abgeschlossen', revision: 'Revision prüfen', fehlt: 'nicht verfügbar' };
export const STAND_ZEICHEN = { geplant: '○', laeuft: '●', pausiert: '◐', fertig: '✓', revision: '↻', fehlt: '–' };
export const ABLAUF_NAMEN = { geplant: 'geplant', arbeit: 'in Arbeit', pausiert: 'pausiert', gemeldet: 'fertig gemeldet', abgeschlossen: 'abgeschlossen' };
/** Schritte ohne eigenen Vorgang · Schritte, deren Vorgang ein Einsatz ist (entsteht beim Anlegen) · Schritte, deren Vorgang eine Prüfung ist (entsteht beim Starten) */
export const OHNE_VORGANG = ['arbeiten', 'doku', 'abschluss'];
export const EINSATZ_SCHRITTE = ['stoerung', 'instandsetzung', 'abnahme', 'sv', 'uebergabe', 'unterweisung'];
export const PRUEF_SCHRITTE = ['ibn', 'meldertausch'];

const VORSCHLAG = {
  stoerung: 'instandsetzung+ stoerung-', meldertausch: 'meldertausch+',
  erweiterung: 'arbeiten+ ibn+ doku+ abnahme- uebergabe+ unterweisung-', neuanlage: 'arbeiten+ ibn+ doku+ abnahme+ uebergabe+ unterweisung+', sonstiges: 'arbeiten+',
};
/** Schritte, die eine Auftragsart vorschlägt: [{ art, an }] – ohne „abschluss“, der steht immer am Ende */
export function vorschlag(art) {
  return (VORSCHLAG[art] || VORSCHLAG.sonstiges).split(' ').map(x => ({ art: x.slice(0, -1), an: x.endsWith('+') }));
}
/** Fachliche Reihenfolge für Phasen, die in keinem Schritt stehen, und für Aufträge ohne Schritte */
const STUFE = { arbeiten: 0, stoerung: 1, instandsetzung: 1, errichtung: 1, wartung: 1, inspektion: 1, aenderung: 1, ibn: 2, meldertausch: 3, doku: 4, abnahme: 5, sv: 6, uebergabe: 7, unterweisung: 8, abschluss: 9 };
const stufe = art => STUFE[art] ?? 1;

/** Schritte eines Auftrags aus seinen Feldern `sch_*`, ohne gestrichene, nach `pos` (bei Gleichstand nach Kennung) */
export function schritteVon(auftrag) {      // anlage: nur bei Aufträgen über mehrere Anlagen gesetzt
  return Object.entries(auftrag || {}).filter(([k, v]) => k.startsWith('sch_') && v && typeof v === 'object' && v.art && !v.weg)
    .map(([k, v]) => ({ id: k.slice(4), art: String(v.art), pos: Number(v.pos) || 0, vorgang: v.vorgang ? String(v.vorgang) : '', anlage: v.anlage ? String(v.anlage) : '' }))
    .sort((a, b) => a.pos - b.pos || a.id.localeCompare(b.id));
}
const klein = s => String(s || '').toLowerCase();
/** Stand einer Phase: fertig · pausiert · laeuft (Status „laufend“ oder schon Zeit/Inhalt) · geplant */
export function phasenStand(p) {
  if (!p) return 'fehlt';
  if (klein(p.status) === 'abgeschlossen') return 'fertig';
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
 *  phasen wie phasenDesAuftrags (zusätzlich aktiv, pausiert, ende) · dokumente = [{ fertig }] · fertig = Auftrag abgeschlossen */
export function kette({ auftrag = {}, phasen = [], dokumente = [], fertig = false } = {}) {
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
  L.push(eintrag('abschluss', 'abschluss', fertig ? 'fertig' : istGemeldet(auftrag) ? 'laeuft' : 'geplant'));
  // Stände der Schritte ohne eigenen Vorgang
  const abnahme = phasen.filter(p => p.art === 'abnahme' && phasenStand(p) === 'fertig').map(p => String(p.ende || p.datum || '')).sort().pop();
  L.forEach((s, i) => {
    if (s.art === 'doku') {
      const alle = dokumente.length && dokumente.every(d => d && d.fertig);
      s.stand = !dokumente.length ? 'geplant' : !alle ? 'laeuft' : 'fertig';
      if (abnahme !== undefined && !(auftrag.dokuRev && zeitVon(auftrag.dokuRev) >= abnahme)) s.stand = 'revision';
    } else if (s.art === 'arbeiten') {
      const spaeter = L.slice(i + 1).some(x => x.art !== 'abschluss' && x.art !== 'doku' && ['laeuft', 'pausiert', 'fertig'].includes(x.stand));
      const begonnen = hatFeld(auftrag, 'vo_') || hatFeld(auftrag, 'be_');
      s.stand = fertig || istGemeldet(auftrag) || spaeter ? 'fertig' : !begonnen ? 'geplant' : auftrag.pausiert ? 'pausiert' : 'laeuft';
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
  const N = new Map((kette || []).filter(s => s && s.vorgang).map(s => [String(s.vorgang), s.name]));
  const zu = v => ({ vorgang: N.has(String(v || '')) ? String(v) : '', schritt: N.get(String(v || '')) || SCHRITTNAMEN.arbeiten });
  const M = (maengel || []).filter(Boolean).map(m => ({ id: m.id, text: String(m.text || ''), offen: !!m.offen, ...zu(m.vorgang) }));
  const mv = new Map((maengel || []).filter(Boolean).map(m => [String(m.id), m.vorgang]));
  const F = (dateien || []).filter(d => d && klein(d.kat) === 'foto').map(d => { const [art, id] = String(d.bezug || '').split(':');
    return { id: d.id, name: String(d.name || ''), ...zu(art === 'vorgang' ? id : art === 'mangel' ? mv.get(String(id)) : '') }; });
  return { maengel: M, notizen: (notizen || []).filter(Boolean).map(n => ({ id: n.id, text: String(n.text || ''), art: n.art || '', ...zu(n.vorgang) })), fotos: F };
}
