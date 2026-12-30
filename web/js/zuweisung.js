// BMA Servicebuch – Zuweisung der Techniker (29.12.2026): mehrere je Auftrag, bei mehreren Anlagen auch je Anlage, dazu ein Hauptzuständiger,
// der Stunden und Material als verbucht (nachgewiesen) kennzeichnet. Rein, Import nur aus dem reinen Modul arbeiten.js. Gleiche Regeln in server.py (auftrag_namen, haupt_namen, verbuchen_pruefen).
//   Auftrag: techniker (Text bei einem, Liste bei mehreren), hauptzustaendig (Name), at_<Anlage> = { anlage, techniker: [], haupt }
//   Buchung: anlage; ohneAnlage = gilt dem ganzen Auftrag (anlage bleibt wegen der Sichtbarkeit gesetzt)

import { arbeitenVon } from './arbeiten.js';

/** true: Projektleiter und Administrator kennzeichnen auch dann, wenn ein anderer hauptzuständig ist (wie HAUPT_VERTRETUNG in server.py) */
export const HAUPT_VERTRETUNG = false;
export const MAX_TECHNIKER = 30;

/** Namen eines Felds (Text, auch mit Kommas, oder Liste) ohne Doppelte */
export function namen(v) {
  const gesehen = new Set();
  return [].concat(v ?? []).flatMap(x => String(x ?? '').split(',')).map(x => x.trim()).filter(x => { const k = x.toLowerCase(); return x && !gesehen.has(k) && gesehen.add(k); });
}
export const namenText = v => namen(v).join(', ');
/** Speicherform: '' · Name · [Namen] – ein einzelner Name bleibt Text (ältere Geräte) */
export const speicherform = v => { const L = namen(v); return L.length > 1 ? L : L[0] || ''; };
const anlagenVon = au => [...new Set([...(Array.isArray(au?.anlagen) ? au.anlagen : []), au?.anlage].filter(Boolean))];
export const feldname = aid => 'at_' + String(aid).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 37);

/** Zuweisung einer Anlage im Auftrag → { techniker: [], haupt } */
export function fuerAnlage(au, aid) {
  const x = au?.[feldname(aid)], gilt = x && typeof x === 'object' && x.anlage === aid;
  return { techniker: gilt ? namen(x.techniker) : [], haupt: gilt ? String(x.haupt || '') : '' };
}
/** Feld zum Speichern der Zuweisung einer Anlage (leer = null) */
export const anlageFeld = (aid, { techniker = [], haupt = '' } = {}) => { const T = namen([techniker, haupt].flat()); return { [feldname(aid)]: T.length ? { anlage: aid, techniker: T, haupt: haupt || '' } : null }; };
/** alle zugewiesenen Techniker: Auftrag, Hauptzuständige und seine Anlagen */
export const alle = au => !au ? [] : namen([au.techniker, au.hauptzustaendig, ...anlagenVon(au).flatMap(a => { const z = fuerAnlage(au, a); return [...z.techniker, z.haupt]; })].flat());

/** Anlage eines Eintrags ('' = ganzer Auftrag): eigene Angabe, sonst die des Schritts. anlageVonSchritt(id) → Anlage */
export const anlageVon = (x, anlageVonSchritt = () => '') => !x || x.ohneAnlage ? '' : x.anlage || (x.vorgang ? anlageVonSchritt(x.vorgang) || '' : '');
/** Hauptzuständige einer Buchung: der ihrer Anlage und der des ganzen Auftrags; leer = keiner bestimmt */
export const hauptFuer = (au, b) => { const a = anlageVon(b); return namen([a ? fuerAnlage(au, a).haupt : '', au?.hauptzustaendig]); };
/** Darf das Konto diese Buchung als verbucht kennzeichnen bzw. eine verbuchte ändern? Ohne Hauptzuständigen ja (es gelten die übrigen Rechte).
 *  meine = Namensschlüssel des Kontos, schl = Schlüsselfunktion (personen.js), stufe = Stufe der Rolle */
export function darfVerbuchen(au, b, meine, schl, stufe = 1) {
  const H = hauptFuer(au, b); if (!H.length || (HAUPT_VERTRETUNG && stufe >= 2)) return true;
  const M = new Set(meine); return H.some(n => M.has(schl(n)));
}
/** Vorschlag für den Techniker eines Schritts oder Termins: ich selbst, wenn zugewiesen; sonst der Hauptzuständige bzw. erste der Anlage, dann des Auftrags */
export function vorschlag(au, aid = '', ich = '') {
  const z = aid ? fuerAnlage(au, aid) : { techniker: [], haupt: '' }, L = namen([z.haupt, z.techniker, au?.hauptzustaendig, au?.techniker].flat());
  return L.find(n => ich && n.toLowerCase() === String(ich).toLowerCase()) || L[0] || '';
}
/** Betroffene Techniker eines Termins im Auftrag (30.12.2026): die der Anlage, sonst die des Auftrags; der Hauptzuständige zuerst */
export function fuerTermin(au, aid = '') {
  const z = aid ? fuerAnlage(au, aid) : { techniker: [], haupt: '' }, A = namen([z.haupt, ...z.techniker]);
  return A.length ? A : namen([au?.hauptzustaendig, au?.techniker].flat());
}
/** Zugewiesene aller Arbeiten eines Termins (30.12.2026): je Arbeit die ihres Auftrags an ihren Anlagen. holA(id) → Auftrag */
export const zugewieseneVon = (arbeiten, holA) => namen(arbeiten.flatMap(a => { const au = a.auftrag && holA(a.auftrag); return au ? (a.anlagen.length ? a.anlagen : ['']).flatMap(x => fuerTermin(au, x)) : []; }));
/** Techniker, in deren Kalender der Termin steht: die eingetragenen, ohne Eintrag die Zugewiesenen seiner Aufträge */
export const terminTechniker = (t, holA) => { const L = namen(t?.techniker); return L.length ? L : zugewieseneVon(arbeitenVon(t), holA); };
/** Zuweisung geändert (alt → neu, je fuerTermin): neue Techniker eines Termins in Speicherform oder null = bleibt.
 *  Standen alle bisher Zugewiesenen darin, folgt er der neuen Zuweisung; sonst fallen nur die Entfernten heraus. */
export function nachZuweisung(techniker, alt, neu) {
  const k = n => n.toLowerCase(), T = namen(techniker), ALT = new Set(alt.map(k)), NEU = new Set(neu.map(k)), hat = new Set(T.map(k));
  if (!T.length) return null;
  const alle = alt.length && alt.every(n => hat.has(k(n))), rest = T.filter(n => NEU.has(k(n)) || !ALT.has(k(n)));
  const L = alle ? namen([...rest, ...neu]) : rest.length ? rest : neu;
  return L.length === T.length && L.every(n => hat.has(k(n))) ? null : speicherform(L);
}
/** Vorbelegte Anlage beim Buchen: die eine, der der Techniker zugewiesen ist ('' = keine oder mehrere) */
export function meineAnlage(au, meine, schl) {
  const M = new Set(meine), L = anlagenVon(au).filter(a => { const z = fuerAnlage(au, a); return [...z.techniker, z.haupt].some(n => n && M.has(schl(n))); });
  return L.length === 1 ? L[0] : '';
}

/** Anlage einer neuen Buchung oder Aufgabe: gewählt ('' = ganzer Auftrag), sonst die des Schritts; ohne beides { anlage: erste, ohneAnlage: true } (bei nur einer Anlage diese) */
export const zielAnlage = (wahl, schrittAnlage, AN) => { const a = wahl || schrittAnlage; return a ? { anlage: a } : AN.length ? { anlage: AN[0], ...(AN.length > 1 ? { ohneAnlage: true } : {}) } : {}; };

// ---------- Filter der Abschnitte: '' alle · 'auftrag' ohne Schritt · Kennung eines Schritts · 'anlage-<id>' · 'anlage-' = ganzer Auftrag (ohne Anlage)
export const FILTER = 'anlage-';
export const filterAnlage = f => String(f || '').startsWith(FILTER) ? f.slice(FILTER.length) : null;
export function passt(f, x, anlageVonSchritt) {
  if (!f) return true;
  const a = filterAnlage(f); if (a !== null) return anlageVon(x, anlageVonSchritt) === a;
  return f === 'auftrag' ? !x?.vorgang : x?.vorgang === f;
}
const rund = n => Math.round(n * 100) / 100, summe = (L, f) => rund(L.reduce((s, x) => s + (+f(x) || 0), 0));
/** Aufstellung je Anlage: [{ anlage ('' = ganzer Auftrag), stunden, je: [{ techniker, std, fahrzeit, km }], fahrzeit, km, material: [{ pid, text, einheit, menge }], offen, buchungen }].
 *  Der Block '' steht am Ende und nur, wenn etwas dazu gebucht ist; Buchungen einer Anlage außerhalb des Auftrags bekommen einen eigenen Block. */
export function jeAnlage(au, buchungen = [], anlageVonSchritt) {
  const B = buchungen.filter(b => b && !b.weg), von = b => anlageVon(b, anlageVonSchritt), AN = anlagenVon(au);
  const fremd = [...new Set(B.map(von))].filter(a => a && !AN.includes(a));
  return [...AN, ...fremd, ...(B.some(b => !von(b)) ? [''] : [])].map(anlage => ({ anlage, ...zahlen(B.filter(b => von(b) === anlage)) }));
}
/** Summen einer Menge von Buchungen (eine Anlage oder der ganze Auftrag) */
export function zahlen(L) {
  const S = L.filter(b => b.typ === 'stunde'), M = new Map();
  for (const b of L) { if (b.typ !== 'lieferung' && b.typ !== 'rueck') continue;
    const text = String(b.text || '').trim(), k = b.pid || `t:${text.toLowerCase()}|${b.einheit || ''}`; if (!M.has(k)) M.set(k, { pid: b.pid || '', text, einheit: b.einheit || '', menge: 0 });
    const m = M.get(k); m.menge = Math.round((m.menge + (b.typ === 'rueck' ? -1 : 1) * (+b.menge || 0)) * 1000) / 1000; }
  const je = namen(S.map(b => b.techniker)).sort((a, b) => a.localeCompare(b, 'de')).map(t => { const T = S.filter(b => String(b.techniker || '').trim().toLowerCase() === t.toLowerCase()); return { techniker: t, std: summe(T, b => b.std), fahrzeit: summe(T, b => b.fahrzeit), km: summe(T, b => b.km) }; });
  return { stunden: summe(S, b => b.std), fahrzeit: summe(S, b => b.fahrzeit), km: summe(S, b => b.km), je, material: [...M.values()], offen: L.filter(b => b.nachweis !== 'nachgewiesen').length, buchungen: L.length };
}
