// BMA Servicebuch – Plausibilität der Eingaben (27.12.2026, Entwurf docs/superpowers/specs/2026-12-27-plausibilitaet-design.md). Rein, ohne Imports.
// Unmögliches ergibt einen Fehler, Ungewöhnliches eine Frage: Texte „…Frage“ gibt der Aufrufer an kern.js bestaetigen() weiter (zweiter Klick bestätigt).
// Die normativen Hinweise stehen in plaus.js.
const num = v => { if (v === '' || v == null) return NaN; return typeof v === 'number' ? v : +String(v).trim().replace(',', '.'); };
const eins = s => String(s ?? '').trim().toLowerCase();

export function istDatum(v) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(v || '')); if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
/** liegt das Datum (JJJJ-MM-TT) nach heute? Leeres Datum: nein */
export const inZukunft = (datum, heute) => !!datum && String(datum) > heute;
/** freiwillige Zahl: leer → null, sonst Zahl in den Grenzen oder Fehler mit dem Namen des Feldes */
export function zahlAngabe(v, name, { min = -Infinity, max = Infinity } = {}) {
  if (v === '' || v == null) return null;
  const z = num(v); if (!isFinite(z)) throw new Error(`${name}: bitte eine Zahl eintragen (Komma erlaubt).`);
  if (z < min || z > max) throw new Error(`${name}: bitte ${isFinite(max) ? `${min} bis ${max}` : `mindestens ${min}`} eintragen.`);
  return z;
}
/** Uhrzeiten HH:MM → '' oder Fehlertext */
export const zeitraumFehler = (von, bis) => !bis ? '' : !von ? 'Bitte auch den Beginn eintragen.' : bis <= von ? 'Das Ende muss nach dem Beginn liegen.' : '';
/** eine oder mehrere Adressen, getrennt mit „;“ oder „,“ */
export const mailOk = v => String(v || '').split(/[;,]/).map(s => s.trim()).filter(Boolean).every(s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
export const plzOk = v => !String(v || '').trim() || /^\d{5}$/.test(String(v).trim());
/** Anlage ohne Wartungsvertrag, aber mit Wartungsintervall: sie stünde als fällig in Übersicht und Listen */
export const vertragFrage = (vertrag, soll, ohneVertrag) => vertrag === ohneVertrag && (soll || []).some(Boolean)
  ? 'Ohne Wartungsvertrag sind Wartungen eingeplant; die Anlage erscheint damit als fällig. Üblich ist das Intervall „keine Wartung“.' : '';

// ---------- Meldergruppen
const NICHT_AUTO = { DKM: 'hand', FSE: 'hand', TM: 'tech' };
const ART_NAME = { auto: 'automatische Melder', hand: 'nicht automatisch', tech: 'technische Melder' };
/** Art der Gruppe, die zum Meldertyp gehört */
export const gruppenArt = art => NICHT_AUTO[art] || 'auto';
/** Passt der Meldertyp zur Art der Gruppe? Freischaltelemente (FSE) sind nicht automatisch, als technische Gruppe aber üblich. */
export function gruppenFrage(typ, art) {
  const soll = gruppenArt(art); if (!typ || !art || typ === soll || (art === 'FSE' && typ === 'tech')) return '';
  return `Meldertyp ${art} gehört in eine Gruppe „${ART_NAME[soll]}“, gewählt ist „${ART_NAME[typ] || typ}“.`;
}
/** Melderalter: teile = datumTeile(wert) aus fach.js; ein- und zweistellige Zahlen sind das Alter in Jahren */
export function alterFehler(wert, teile, heute) {
  const s = String(wert || '').trim(); if (!s || /^\d{1,2}$/.test(s)) return '';
  if (!teile) return 'Melderalter bitte als MM.JJ, Jahr (z. B. 2021) oder Alter in Jahren eintragen.';
  const iso = `${teile.j}-${String(teile.m).padStart(2, '0')}-${String(teile.t).padStart(2, '0')}`;
  if (!istDatum(iso)) return `Melderalter: Das Datum ${s} gibt es nicht.`;
  return (teile.nurJahr ? teile.j > +heute.slice(0, 4) : iso > heute) ? 'Melderalter: Das Datum liegt in der Zukunft.' : '';
}

// ---------- Netzteile
/** Betriebsspannung: Angabe, sonst aus Lade- bzw. Akkuspannung, sonst 24 V (zwei 12-V-Akkus in Reihe) */
export function nennSpannung(n) {
  const ub = num(n?.ub); if (ub > 0) return ub;
  const m = [num(n?.ul), num(n?.ua)].find(x => x > 0); return m && m < 20 ? 12 : 24;
}
const NETZ_ZAHLEN = { ah: 'Nennkapazität', ul: 'Ladespannung', ua: 'Akkuspannung', ir: 'Ruhestrom', ia: 'Alarmstrom' };
/** Zahlenfelder eines Netzteils prüfen (wirft den Fehlertext) */
export function netzZahlen(n) {
  for (const [k, name] of Object.entries(NETZ_ZAHLEN)) zahlAngabe(n?.[k], name, { min: 0, max: 1e5 });
  zahlAngabe(n?.temp, 'Temperatur', { min: -40, max: 100 });
  const a = zahlAngabe(n?.anz, 'Anzahl Akkus', { min: 0, max: 100 }); if (a !== null && !Number.isInteger(a)) throw new Error('Anzahl Akkus: bitte eine ganze Zahl eintragen.');
}
export function netzFragen(n, heute) {
  const L = [], a = num(n?.anz);
  if (num(n?.ub) === 24 && a > 0 && a % 2) L.push(`${a} ${a === 1 ? 'Akku' : 'Akkus'} bei 24 V: Akkus mit 12 V sind paarweise in Reihe geschaltet, die Anzahl ist sonst gerade.`);
  if (inZukunft(n?.einbau, heute)) L.push('Das Einbaudatum des Akkus liegt in der Zukunft.');
  return L;
}

// ---------- Stunden und Material
const GLEICH = (a, b) => String(a || '').trim() === String(b || '').trim();
/** gebuchte Stunden samt Fahrzeit eines Technikers an einem Tag, über alle Aufträge */
export const tagesSumme = (buchungen, datum, techniker, gleich = GLEICH) => Math.round((buchungen || [])
  .filter(b => b && !b.weg && b.typ === 'stunde' && b.datum === datum && gleich(b.techniker, techniker)).reduce((s, b) => s + (+b.std || 0) + (+b.fahrzeit || 0), 0) * 100) / 100;
/** gelieferte Menge abzüglich der Rücklieferungen – je Position (pid) oder je Material ohne Position (text) */
export const nochGeliefert = (buchungen, { pid = '', text = '' }) => Math.round((buchungen || [])
  .filter(b => b && !b.weg && (b.typ === 'lieferung' || b.typ === 'rueck') && (pid ? b.pid === pid : !b.pid && eins(b.text) === eins(text))).reduce((s, b) => s + (b.typ === 'rueck' ? -1 : 1) * (+b.menge || 0), 0) * 1000) / 1000;

// ---------- Abschluss
/** Ergebnis und Mängel müssen zusammenpassen: gut = Ergebnis ohne Einschränkung, wert = gewähltes, anzahl = Mängel, die offen bleiben oder angelegt werden */
export function mangelWiderspruch(gut, wert, anzahl) {
  if (!wert) return '';
  if (wert === gut) return anzahl ? `„${wert}“ ist gewählt, obwohl ${anzahl === 1 ? '1 Mangel offen bleibt bzw. angelegt wird' : `${anzahl} Mängel offen bleiben bzw. angelegt werden`}.` : '';
  return anzahl ? '' : `„${wert}“ ist gewählt, aber kein Mangel erfasst.`;
}
/** Termine eines Schritts bzw. Auftrags beim Abschluss: bis heute → erledigt, spätere und undatierte bleiben offen */
export function termineBeimAbschluss(termine, heute) {
  const O = (termine || []).filter(t => t && !t.erledigt), da = t => !!t.datum && t.datum <= heute;
  return { erledigt: O.filter(da), offen: O.filter(t => !da(t)) };
}
