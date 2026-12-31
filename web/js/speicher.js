// BMA Servicebuch – Speicher auf dem Gerät (IndexedDB) und Abgleich mit dem Server
// Jedes Gerät speichert zuerst bei sich und arbeitet ohne Verbindung weiter. Geänderte Felder werden gemerkt und beim
// nächsten Abgleich gesendet; der Server führt je Feld zusammen. Dateien (Fotos, Dokumente) warten in einer Warteschlange.
import { sha256, toast, uid } from './kern.js';
import { zusammenText } from './abschluss.js';
import * as AR from './arbeiten.js';
import { wartezeit, dateiErlaubt, gemessen } from './abgleichtakt.js';

const DBNAME = 'bma-servicebuch', TAKT = 20000, VERZUG = 1200;   // VERZUG: auf einem Gerät (App, Laptop) geht jede Änderung gleich an dessen eigenes Servicebuch – die Oberfläche hält sie sonst nur im Arbeitsspeicher; gesammelt wird dort (lib/abgleichtakt.py)
let idb = null;
const alle = new Map();                // id -> {id, art, d, v, weg, dirty:{feld:1}, wegDirty, wiederDirty, listenBasis?:{feld:[Ids]}}
const nachArt = new Map();             // art -> Set(id)
const hoerer = new Set();
// Listenfelder, die der Server je Id zusammenführt (P2.2, Festlegung 1 vom 15.12.2026; netz seit K2.1, geraeteliste seit 20.12.2026): beim ersten Ändern
// merkt der Datensatz den letzten Server-Stand als {Id: Prüfwert} (r.listenBasis[feld]); ausstehend() sendet ihn neben den Feldern mit.
// Der Server führt damit je Id in drei Wegen zusammen (lib/listen.py); dieselbe Regel setzt hier eine noch nicht gesendete Liste auf einen
// neuen Stand des Servers um (holen, senden).
export const LISTEN_JE_ID = { anlage: ['steuer', 'netz', 'geraeteliste'] };   // netz seit K2.1, geraeteliste seit 20.12.2026 (= lib/listen.py)
const kanon = v => Array.isArray(v) ? '[' + v.map(kanon).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + kanon(v[k])).join(',') + '}' : JSON.stringify(v ?? null);
/** Prüfwert eines Listeneintrags – gleich wie listen_hash in lib/listen.py (FNV-1a 32 Bit über kanonisches JSON, Falldatei tests/beispieldaten/listen_hash.json) */
export function listenHash(e) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(kanon(e))) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}
const eid = e => e && typeof e === 'object' && (typeof e.id === 'string' || typeof e.id === 'number') && e.id !== '' ? String(e.id) : null;
/** {Id: Prüfwert} eines Stands (Einträge ohne Id fehlen) */
export const basisAus = L => Object.fromEntries((Array.isArray(L) ? L : []).filter(e => eid(e) !== null).map(e => [eid(e), listenHash(e)]));
const gleich = (a, b) => kanon(a) === kanon(b);
/** Noch nicht gesendete Liste (lokal, Basis basis) auf einen neuen Stand des Servers umsetzen – Regel wie liste_je_id in lib/listen.py.
 *  → { liste, basis }: neue Basis = Stand des Servers; bei Ids mit Konflikt bleibt der alte Prüfwert, damit der Server den Konflikt anlegt. */
export function listeUmsetzen(server, lokal, basis) {
  const S_ = (Array.isArray(server) ? server : []).filter(e => eid(e) !== null), L = Array.isArray(lokal) ? lokal : [];
  const beimServer = new Map(S_.map(e => [eid(e), e])), beiMir = new Set(L.map(eid).filter(i => i !== null)), alt = basis || {};
  const liste = [], streit = new Set();
  for (const e of L) {
    const i = eid(e);
    if (i === null) liste.push(e);
    else if (beimServer.has(i)) {
      const s = beimServer.get(i);
      if (i in alt && listenHash(e) === alt[i]) liste.push(s);
      else { liste.push(e); if (!gleich(s, e) && (!(i in alt) || listenHash(s) !== alt[i])) streit.add(i); }
    } else if (i in alt) { if (listenHash(e) !== alt[i]) { liste.push(e); streit.add(i); } }
    else liste.push(e);
  }
  for (const s of S_) {
    const i = eid(s);
    if (beiMir.has(i)) continue;
    if (i in alt) { if (listenHash(s) !== alt[i]) streit.add(i); }
    else liste.push(s);
  }
  const nb = basisAus(S_);
  for (const i of streit) { if (i in alt) nb[i] = alt[i]; else delete nb[i]; }
  return { liste, basis: nb };
}
export const S = { token: '', benutzer: null, kennung: '', seq: 0, online: navigator.onLine, laeuft: false, fehler: '', zuletzt: '', offen: 0, warte: 0, nurLokal: false, geraetSt: null,
  umfang: '', plus: [], server: {}, geraet: null };     // geraet: Status, wenn die Oberfläche auf einem Gerät mit eigenem (verschlüsseltem) Servicebuch läuft     // umfang: '' = alles, was die Rechte erlauben · 'zugewiesen' = nur eigene Anlagen (+ plus: einzeln nachgeladene); server: Fähigkeiten des Servers

// ---------- IndexedDB
function oeffnen() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DBNAME, 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('daten', { keyPath: 'id' }); d.createObjectStore('meta'); d.createObjectStore('warteschlange', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
let geschlossen = false;   // nach „Gerät leeren“ bis zum Neuladen: Zugriffe laufen ins Leere statt Fehler zu werfen
const leer = new Proxy({}, { get: () => () => ({}) });
const tx = (store, modus = 'readonly') => geschlossen ? leer : idb.transaction(store, modus).objectStore(store);
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export const metaHol = k => req(tx('meta').get(k));
export const metaSetz = (k, v) => req(tx('meta', 'readwrite').put(v, k));
function persist(recs, weg = []) {
  if ((!recs.length && !weg.length) || S.geraet || !idb) return Promise.resolve();      // auf einem Gerät liegen die Daten verschlüsselt im Servicebuch des Geräts – die Oberfläche hält sie nur im Arbeitsspeicher
  return new Promise((res, rej) => {
    const t = idb.transaction('daten', 'readwrite'), s = t.objectStore('daten');
    const fehl = e => new Error((e?.target?.error || t.error || {}).message || 'Speichern abgebrochen');   // im onerror ist t.error noch leer: der Fehler steckt im Ereignis
    t.oncomplete = res; t.onerror = e => rej(e?.target?.error || t.error || fehl(e)); t.onabort = e => rej(t.error || e?.target?.error || fehl(e));      // nie halb geschrieben: ein Abbruch verwirft die ganze Transaktion
    try {
      for (const r of recs) s.put({ id: r.id, art: r.art, d: r.d, v: r.v, weg: r.weg, dirty: r.dirty, wegDirty: r.wegDirty || false, wiederDirty: r.wiederDirty || false, ...(r.listenBasis ? { listenBasis: r.listenBasis } : {}) });
      for (const id of weg) s.delete(id);
    } catch (e) { try { t.abort(); } catch { /* schon beendet */ } rej(e); }
  });
}

/** Nur lesen, was in diesem Browser liegt (umzug.js): kein Abgleich, keine Anfrage an den Server → Zahl der nicht gesendeten Änderungen und Dateien */
export async function bestandLesen() {
  idb = await oeffnen();
  for (const r of await req(tx('daten').getAll())) einsetzen(r);
  const sitz = await metaHol('sitzung'); if (sitz) Object.assign(S, { benutzer: sitz.benutzer, kennung: sitz.kennung || '' });
  return { aenderungen: ausstehend().length, dateien: (await alleWartenden()).length };
}
export async function start() {
  idb = await oeffnen();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  S.geraet = await geraetStatus(); S.geraetSt = S.geraet;
  if (S.geraet) { await req(tx('daten', 'readwrite').clear()); await metaSetz('seq', 0); await metaSetz('sicht', null); await metaSetz('offline', null); }   // keine unverschlüsselte Kopie im Speicher der Oberfläche
  else { const recs = await req(tx('daten').getAll()); for (const r of recs) einsetzen(r); }
  const sitz = await metaHol('sitzung');
  if (sitz) Object.assign(S, { token: sitz.token, benutzer: sitz.benutzer, kennung: sitz.kennung || '' });
  S.seq = (await metaHol('seq')) || 0;
  S.zuletzt = (await metaHol('zuletzt')) || '';
  S.umfang = (await metaHol('umfang')) || ''; S.plus = (await metaHol('plus')) || []; S.server = (await metaHol('server')) || {};
  zaehlen();
  addEventListener('pagehide', eilig);
  addEventListener('online', () => { S.online = true; abgleich(); });
  addEventListener('offline', () => { S.online = false; melden(); });
  setInterval(() => { if (!timer) abgleich(); }, TAKT);      // während gesammelt wird, wartet der Takt auf das Sammeln (höchstens HOECHST)
  document.addEventListener('visibilitychange', () => { if (document.hidden) eilig(); else abgleich(); });
}
// Bezug (Anlage bzw. Auftrag) → Datensätze, je Art beim ersten Lesen gebildet und nach jeder Änderung der Art verworfen (22.12.2026):
// Sonst liest jede Anlage der Übersicht alle Prüfungen, Termine, Mängel und Aufträge durch.
const BEZUG = { anlage: d => Array.isArray(d.anlagen) ? [d.anlage, ...d.anlagen] : [d.anlage], auftrag: d => [d.auftrag] };
// Termine: Anlagen und Aufträge aller Arbeiten (30.12.2026)
const BEZUG_TERMIN = { anlage: d => [...AR.anlagenVon(d), ...AR.arbeitenVon(d).flatMap(a => a.anlagen)], auftrag: AR.auftraegeVon };
const jeBezug = new Map();               // art -> { feld: Map(Kennung -> Set(id)) }
const veraltet = r => jeBezug.delete(r.art);
function entfernen(r) { alle.delete(r.id); nachArt.get(r.art)?.delete(r.id); veraltet(r); }
function einsetzen(r) {
  veraltet(r);
  r.dirty = r.dirty || {};
  alle.set(r.id, r);
  if (!nachArt.has(r.art)) nachArt.set(r.art, new Set());
  nachArt.get(r.art).add(r.id);
}

// ---------- Lesen
const sicht = r => (r && !r.weg ? Object.assign({}, r.d, { id: r.id, _v: r.v }) : null);
export const hol = id => sicht(alle.get(id));
export function liste(art, filter) {
  const out = [];
  for (const id of nachArt.get(art) || []) { const r = alle.get(id); if (!r || r.weg) continue; const x = sicht(r); if (!filter || filter(x)) out.push(x); }
  return out;
}
/** wie liste(art, x => x[feld] === wert && filter(x)), ohne alle Datensätze der Art zu lesen; feld: 'anlage' (auch Aufträge mit mehreren Anlagen) oder 'auftrag' */
export function listeVon(art, feld, wert, filter) {
  if (!wert) return [];
  let B = jeBezug.get(art); if (!B) jeBezug.set(art, B = {});
  let m = B[feld];
  if (!m) { m = B[feld] = new Map(); for (const id of nachArt.get(art) || []) { const r = alle.get(id); if (r && !r.weg) for (const k of (art === 'termin' ? BEZUG_TERMIN : BEZUG)[feld](r.d)) if (k) { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(id); } } }
  const out = []; for (const id of m.get(wert) || []) { const x = hol(id); if (x && (!filter || filter(x))) out.push(x); }
  return out;
}
export const istLokal = id => { const r = alle.get(id); return !!r && (Object.keys(r.dirty).length > 0 || r.wegDirty); };

// ---------- Schreiben
let timer = null;
/** Felder eines Datensatzes setzen (legt ihn an, wenn es ihn noch nicht gibt). Gibt die Kennung zurück.
 *  Ein gelöschter Datensatz bleibt gelöscht (P1.2): die Änderung geht an den Server, der sie ablehnt und als Konflikt aufhebt. Zurück nur über wiederherstellen(). */
export function speichere(art, id, felder) {
  id = id || uid(art[0]);
  let r = alle.get(id);
  if (!r) { r = { id, art, d: {}, v: 0, weg: false, dirty: {} }; einsetzen(r); }
  felderSetzen(r, felder, false);
  geschrieben(r, true);
  return id;
}
function felderSetzen(r, felder, immer) {
  for (const [k, v] of Object.entries(felder)) {
    if (k === 'id' || k === '_v') continue;
    if (!immer && JSON.stringify(r.d[k]) === JSON.stringify(v)) continue;
    if (!r.dirty[k] && LISTEN_JE_ID[r.art]?.includes(k)) r.listenBasis = { ...(r.listenBasis || {}), [k]: basisAus(r.d[k]) };   // Stand des Servers vor der ersten Änderung
    r.d[k] = v === undefined ? null : JSON.parse(JSON.stringify(v));
    r.dirty[k] = 1;
  }
}
/** Gelöschten Datensatz ausdrücklich wiederherstellen (P1.2): Felder setzen (auch unveränderte werden gesendet), sichtbar machen,
 *  Kennzeichen „wiederherstellen“ an den Server. Der Server verlangt dafür das Löschrecht der Art. Gibt die Kennung zurück. */
export function wiederherstellen(art, id, felder) {
  let r = alle.get(id);
  if (!r) { r = { id, art, d: {}, v: 0, weg: false, dirty: {} }; einsetzen(r); }
  felderSetzen(r, felder, true);
  r.weg = false; r.wegDirty = false; r.wiederDirty = true;
  geschrieben(r, true);
  return id;
}
export function loesche(id) {
  const r = alle.get(id); if (!r) return;
  r.weg = true; r.wegDirty = true;
  geschrieben(r, true);
}
// Kurzes Sammeln (abgleichtakt.js): im Browser über mobile Daten 5 s nach der letzten Eingabe, spätestens 30 s nach der ersten noch nicht
// gesendeten Änderung. Am PC (Netzwerk, WLAN) bleibt es bei VERZUG – dort kostet ein Senden nichts und Kollegen sehen den Stand sofort.
let ersteAend = 0;
function bald() {
  clearTimeout(timer);
  const los = () => { timer = null; abgleich(); };
  if (S.geraet || !gemessen(navigator.connection)) { timer = setTimeout(los, VERZUG); return; }
  const jetzt = Date.now(); ersteAend = ersteAend || jetzt;
  timer = setTimeout(los, wartezeit(jetzt, ersteAend));
}
/** Seite geht in den Hintergrund (App gewechselt, Bildschirm aus, Tab geschlossen): Gesammeltes sofort senden; auf einem Gerät auch an den Server */
function eilig() { abgleich().then(() => { if (S.geraet && S.geraetSt?.gekoppelt) return api('geraet/eilig', { methode: 'POST', daten: {} }); }).catch(() => {}); }
const fehlerMelden = e => toast('Speichern auf dem Gerät fehlgeschlagen: ' + (e?.message || 'unbekannter Fehler'), 'fehler');
// Gebündeltes Schreiben (große Importe): während stapel(fn) merken speichere/loesche/zuruecksetzen/verwerfeNeu nur, was zu schreiben ist;
// am Ende eine IndexedDB-Transaktion, ein zaehlen, eine Meldung mit allen Kennungen, ein bald() – auch nach einer Ausnahme in fn (nach dem Rücksetzen)
let offenerStapel = null;   // { recs: Map(id → Datensatz), weg: Set(id), ids: Set(id), bald }
function geschrieben(r, abgleichen) {
  veraltet(r);
  const st = offenerStapel;
  if (!st) { persist([r]).catch(fehlerMelden); zaehlen(); geaendert([r.id]); if (abgleichen) bald(); return; }
  st.recs.set(r.id, r); st.weg.delete(r.id); st.ids.add(r.id); if (abgleichen) st.bald = true;
}
/** fn (synchron) mit gebündeltem Schreiben ausführen; gibt das Ergebnis von fn zurück. Verschachtelt: der äußere Stapel schreibt. */
export function stapel(fn) {
  if (offenerStapel) return fn();
  const st = offenerStapel = { recs: new Map(), weg: new Set(), ids: new Set(), bald: false };
  try { return fn(); }
  finally {
    offenerStapel = null;
    persist([...st.recs.values()], [...st.weg]).catch(fehlerMelden);
    zaehlen(); if (st.ids.size) geaendert([...st.ids]); if (st.bald) bald();
  }
}
// Rücksetzen einer Übernahme (importuebernahme.js, Spec 4.9): Stand eines Datensatzes merken und genau so wiederherstellen (Felder und ausstehende Änderungen)
export const schnappschuss = id => { const r = alle.get(id); return r ? JSON.parse(JSON.stringify({ d: r.d, dirty: r.dirty, weg: r.weg, wegDirty: r.wegDirty || false, v: r.v, listenBasis: r.listenBasis || null })) : null; };
export function zuruecksetzen(id, s) {
  const r = alle.get(id); if (!r || !s) return;
  Object.assign(r, { d: JSON.parse(JSON.stringify(s.d)), dirty: { ...s.dirty }, weg: s.weg, wegDirty: s.wegDirty, listenBasis: s.listenBasis ? JSON.parse(JSON.stringify(s.listenBasis)) : undefined });
  geschrieben(r, false);
}
/** neu angelegten, nie abgeglichenen Datensatz spurlos verwerfen (kein Löschvermerk, nichts zum Abgleichen). false, wenn er schon abgeglichen ist */
export function verwerfeNeu(id) {
  const r = alle.get(id); if (!r || r.v > 0) return false;
  entfernen(r);
  if (offenerStapel) { offenerStapel.recs.delete(id); offenerStapel.weg.add(id); offenerStapel.ids.add(id); return true; }
  if (idb && !S.geraet) req(tx('daten', 'readwrite').delete(id)).catch(() => {});
  zaehlen(); geaendert([id]);
  return true;
}

// ---------- Änderungsmeldungen an die Oberfläche
export const beobachte = f => { hoerer.add(f); return () => hoerer.delete(f); };
function geaendert(ids, quelle = 'lokal') { for (const f of hoerer) try { f(ids, quelle); } catch (e) { console.error(e); } }
function melden() { geaendert(['_status'], 'status'); }
/** Ansicht mit wartenden Dateien: ruft neu() auf, sobald eine davon hochgeladen (oder entfernt) ist. Endet, wenn el nicht mehr auf der Seite steht. Ein offenes Fenster wird abgewartet. */
export function dateienWacht(el, ids, neu) {
  if (!ids.length) return;
  const schauen = async () => {
    let pause = 500;
    if (!el?.isConnected || !idb || geschlossen) return;
    if (!document.querySelector('dialog[open]')) {
      const da = new Set((await warteschlange().catch(() => ids.map(id => ({ id })))).map(f => f.id));
      if (el.isConnected && ids.some(id => !da.has(id))) { neu(); pause = 5000; }      // zeichnet die Ansicht neu: el verschwindet, die Wacht endet
    }
    setTimeout(schauen, pause);
  };
  setTimeout(schauen, 500);
}
function zaehlen() { let n = 0; for (const r of alle.values()) if (Object.keys(r.dirty).length || r.wegDirty) n++; S.offen = n; }

// ---------- Server
export async function api(pfad, { methode = 'GET', daten, roh, kopf = {}, antwort = 'json' } = {}) {
  const h = { ...kopf };
  if (S.token) h.Authorization = 'Bearer ' + S.token;
  let body;
  if (roh !== undefined) body = roh; else if (daten !== undefined) { h['Content-Type'] = 'application/json'; body = JSON.stringify(daten); }
  let r;
  try { r = await fetch('/api/' + pfad, { method: methode, headers: h, body, cache: 'no-store' }); }
  catch (e) { S.online = false; throw new Error('Keine Verbindung zum Server.'); }
  S.online = true;
  if (r.status === 401 && S.token && !pfad.startsWith('anmelden')) {   // Anmeldung abgelaufen: Zugang vergessen, sonst fragt der Takt immer wieder
    S.fehler = 'Anmeldung abgelaufen'; S.token = ''; metaSetz('sitzung', null); ausgeloggt();
  }
  if (r.status === 410 && S.token) {      // Fernlöschung durch den Administrator: alle Daten dieses Geräts entfernen
    let t = ''; try { t = (await r.json()).fehler; } catch (e) { }
    S.token = ''; await geraetLeeren(true);
    try { sessionStorage.setItem('servicebuch-hinweis', t || 'Dieses Gerät wurde abgemeldet und geleert.'); } catch (e) { }
    location.reload(); throw new Error(t);
  }
  if (!r.ok) { let t = ''; let x = {}; try { x = await r.json(); t = x.fehler; } catch (e) { } const err = new Error(t || `Fehler ${r.status}`); err.code = r.status; err.extra = x; throw err; }
  return antwort === 'blob' ? r.blob() : r.json();
}
let abmeldeHoerer = () => {};
export const beiAbmeldung = f => { abmeldeHoerer = f; };
function ausgeloggt() { abmeldeHoerer(); }

/** Kennung dieses Browsers (30.12.2026): Der Server erkennt daran einen bekannten Browser. Kein Zugang, nur ein Merkmal; bleibt beim Abmelden */
const BROWSER = 'servicebuch-browser';
export const browserKennung = () => { try { return localStorage.getItem(BROWSER) || ''; } catch (e) { return ''; } };
export const browserMerken = k => { try { if (k) localStorage.setItem(BROWSER, k); } catch (e) { /* ohne Speicher: gilt als unbekannt */ } };
export async function sitzungSetzen(x, login, passwort) {
  browserMerken(x.browser);
  if (S.kennung && x.kennung && S.kennung !== x.kennung) await allesLeeren();   // anderer Server: lokale Daten verwerfen
  Object.assign(S, { token: x.token, benutzer: x.benutzer, kennung: x.kennung || S.kennung });
  await metaSetz('sitzung', { token: S.token, benutzer: S.benutzer, kennung: S.kennung });
  if (login && passwort && !S.geraet) {           // Offline-Anmeldung im Browser vorbereiten (Prüfsumme, nie das Passwort); auf einem Gerät prüft dessen Servicebuch selbst
    const salz = uid('s');
    let h = salz + passwort; for (let i = 0; i < 3000; i++) h = sha256(h + salz);
    const off = (await metaHol('offline')) || {};
    off[login.toLowerCase()] = { salz, h, benutzer: x.benutzer, token: x.token, kontakt: Date.now(), tage: x.offline_tage ?? 14 };
    await metaSetz('offline', off);
  }
}
export async function offlineAnmelden(login, passwort) {
  const off = (await metaHol('offline')) || {}, e = off[login.toLowerCase()];
  if (!e) throw new Error('Auf diesem Gerät hat sich dieser Benutzer noch nie mit Verbindung angemeldet.');
  let h = e.salz + passwort; for (let i = 0; i < 3000; i++) h = sha256(h + e.salz);
  if (h !== e.h) throw new Error('Anmeldename oder Passwort ist falsch.');
  const tage = +(e.tage ?? 14);
  if (tage > 0 && e.kontakt && Date.now() - e.kontakt > tage * 86400000) throw new Error(`Ohne Verbindung ist eine Anmeldung nur bis ${tage} Tage nach dem letzten Kontakt mit dem Server möglich (zuletzt am ${new Date(e.kontakt).toLocaleDateString('de-DE')}). Bitte mit Verbindung zum Server anmelden.`);
  Object.assign(S, { token: e.token, benutzer: e.benutzer, nurLokal: true });
  await metaSetz('sitzung', { token: S.token, benutzer: S.benutzer, kennung: S.kennung });
}
export async function abmelden() {
  try { if (S.online) await api('abmelden', { methode: 'POST' }); } catch (e) { }
  S.token = ''; S.benutzer = null;
  await metaSetz('sitzung', null);
}
/** Abmelden und alle Daten dieses Geräts löschen (z. B. vor der Weitergabe eines Geräts) */
export async function geraetLeeren(ohneServer = false) {
  if (!ohneServer) await abmelden(); else { S.token = ''; S.benutzer = null; }
  geschlossen = true; idb.close();
  await new Promise(res => { const r = indexedDB.deleteDatabase(DBNAME); r.onsuccess = r.onerror = r.onblocked = () => res(); });
  if (self.caches) for (const k of await caches.keys()) await caches.delete(k);
}
/** Auswahl dieses Geräts für den Abgleich (Einstellungen › Mein Konto › Meine Geräte): '' = alles, 'zugewiesen' = nur eigene Anlagen und nachgeladene.
 *  Danach lädt das Gerät neu und entfernt, was nicht mehr dazugehört (nicht abgeglichene Änderungen bleiben). */
export async function umfangSetzen(u) { await ruhe(); S.umfang = u === 'zugewiesen' ? 'zugewiesen' : ''; if (!S.umfang) S.plus = []; await metaSetz('umfang', S.umfang); await metaSetz('plus', S.plus); return abgleich(true); }
/** eine Anlage zusätzlich auf das Gerät holen (z. B. nach dem Scan ihrer Kennung) */
const ruhe = async () => { for (let i = 0; i < 300 && S.laeuft; i++) await new Promise(r => setTimeout(r, 100)); };   // ein laufender Abgleich wird abgewartet, nicht übersprungen
export async function plusAnlage(id) { await ruhe(); if (S.umfang !== 'zugewiesen') return abgleich(); if (!S.plus.includes(id)) { S.plus = [...S.plus, id].slice(-200); await metaSetz('plus', S.plus); } return abgleich(true); }
/** Lokale Datenbank bereinigen: alle abgeglichenen Datensätze vom Gerät entfernen, dann nur das Gewählte neu laden. Gibt die Zahl der verworfenen zurück. */
export async function bereinigen(umfang, plusBehalten) {
  await ruhe();
  let n = 0;
  for (const r of [...alle.values()]) { if (Object.keys(r.dirty).length || r.wegDirty) continue; entfernen(r); await req(tx('daten', 'readwrite').delete(r.id)); n++; }
  S.seq = 0; await metaSetz('seq', 0); S.sicht = null; await metaSetz('sicht', null);
  S.umfang = umfang === 'zugewiesen' ? 'zugewiesen' : ''; if (!S.umfang || !plusBehalten) S.plus = [];
  await metaSetz('umfang', S.umfang); await metaSetz('plus', S.plus);
  geaendert(['_alles'], 'server');
  await abgleich(true);
  if (S.fehler) throw new Error('Neu laden fehlgeschlagen: ' + S.fehler);
  return n;
}
/** Läuft die Oberfläche auf einem Gerät mit eigenem Servicebuch (Android-App oder geraet.py)? → Status {geraet, gekoppelt, server, gebunden, offen, …} oder null */
export async function geraetStatus() { try { const r = await fetch('/geraet/status', { cache: 'no-store' }); if (!r.ok) return null; const x = await r.json(); return x?.geraet ? x : null; } catch (e) { return null; } }
/** Gerät mit dem Server koppeln: Einmal-Code des Administrators einlösen ({qr} oder {adresse, code}, dazu name) */
export async function geraetKoppeln(daten) {
  const h = { 'Content-Type': 'application/json' }; if (S.token) h.Authorization = 'Bearer ' + S.token;
  const r = await fetch('/geraet/koppeln', { method: 'POST', headers: h, body: JSON.stringify(daten) }); let x = {}; try { x = await r.json(); } catch (e) { /* kein JSON */ }
  if (!r.ok) { const err = new Error(x.fehler || `Fehler ${r.status}`); err.code = r.status; err.extra = x; throw err; }
  return x;
}
const geraetRuf = async (pfad, methode, daten) => {
  const h = { 'Content-Type': 'application/json' }; if (S.token) h.Authorization = 'Bearer ' + S.token;
  const r = await fetch('/geraet/' + pfad, { method: methode, headers: h, body: daten ? JSON.stringify(daten) : undefined, cache: 'no-store' }); let x = {}; try { x = await r.json(); } catch (e) { /* kein JSON */ }
  if (!r.ok) { const err = new Error(x.fehler || `Fehler ${r.status}`); err.code = r.status; err.extra = x; throw err; }
  return x;
};
/** Kopplungscode vom Gerät aus anfordern ({adresse | bt, login, passwort, name}); Stand abfragen (koppelt nach der Freigabe von selbst); zurückziehen */
export const geraetAnfragen = daten => geraetRuf('anfragen', 'POST', daten);
export const geraetAnfrage = () => geraetRuf('anfrage', 'GET');
export const geraetAnfrageWeg = () => geraetRuf('anfrage', 'DELETE');
/** Auf einem Gerät: die Kopie der Oberfläche verwerfen (Sitzung, Daten, wartende Dateien) – nach dem Koppeln bzw. wenn das Gerät geleert wurde */
export async function lokalVerwerfen() {
  await allesLeeren(); await req(tx('warteschlange', 'readwrite').clear());
  Object.assign(S, { token: '', benutzer: null, kennung: '', sicht: null, umfang: '', plus: [], offen: 0, warte: 0 });
  for (const k of ['sitzung', 'offline', 'sicht', 'umfang', 'plus']) await metaSetz(k, null);
}
export async function serverMerken(x) { S.server = x || {}; await metaSetz('server', S.server); }
/** Läuft die Offline-Frist während der Sitzung ab (kein Kontakt zum Server seit n Tagen), endet die Sitzung; neu anmelden geht dann nur mit Verbindung. */
export async function fristAbgelaufen() {
  if (!S.token || !S.benutzer) return false;
  const off = (await metaHol('offline')) || {}, e = off[String(S.benutzer.login || '').toLowerCase()], tage = +(e?.tage ?? 14);
  return !!e && tage > 0 && !!e.kontakt && Date.now() - e.kontakt > tage * 86400000;
}
/** letzter erfolgreicher Kontakt mit dem Server (für die Frist der Offline-Anmeldung) */
async function kontaktMerken() {
  const off = (await metaHol('offline')) || {}, e = S.benutzer && off[String(S.benutzer.login || '').toLowerCase()];
  if (!e || Date.now() - (e.kontakt || 0) < 3600000) return;
  e.kontakt = Date.now(); await metaSetz('offline', off);
}
async function allesLeeren() {
  alle.clear(); nachArt.clear(); jeBezug.clear(); S.seq = 0;
  await req(tx('daten', 'readwrite').clear());
  await metaSetz('seq', 0);
}

// ---------- Abgleich
/** Funktionen, die nach jedem erfolgreichen Abgleich laufen (z. B. revision.js: Konflikt erledigen, sobald die Revision beim Server abgeschlossen ist) */
export const NACH_ABGLEICH = [];
export async function abgleich(voll = false) {
  if (S.laeuft || !S.token || !S.benutzer || S.benutzer.wechseln) return;
  S.laeuft = true; melden();
  clearTimeout(timer); timer = null; ersteAend = 0;          // was jetzt noch dazukommt, sammelt bald() neu
  try {
    await hochladen();
    await senden();
    await holen(voll);
    S.fehler = ''; S.zuletzt = new Date().toLocaleString('de-DE'); S.nurLokal = false;
    metaSetz('zuletzt', S.zuletzt); kontaktMerken();
    for (const f of NACH_ABGLEICH) { try { await f(); } catch (e) { console.warn('Nach dem Abgleich:', e); } }
  } catch (e) {
    if (e.code === 403 && e.extra?.wechseln) { S.benutzer.wechseln = true; ausgeloggt(); }
    S.fehler = S.online ? e.message : '';
  } finally { S.laeuft = false; zaehlen(); await geraetStand(); melden(); }
}
/** Auf einem Gerät: Kopplung, Netz und offene Daten des lokalen Dienstes für den Abgleich-Punkt merken (Fehler: letzter Stand bleibt) */
async function geraetStand() { if (!S.geraet) return; const g = await geraetStatus(); if (g) S.geraetSt = g; }
/** Abgleich ohne Netz: alle noch nicht abgeglichenen Änderungen und wartenden Dateien als Datei */
export async function abgleichsdatei() {
  const aenderungen = ausstehend();
  abschluesseMerken(aenderungen);
  const w = idb ? await req(tx('warteschlange').getAll()) : [], dateien = [];
  for (const f of w) { const u = new Uint8Array(await f.blob.arrayBuffer()); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode(...u.subarray(i, i + 0x8000)); dateien.push({ id: f.id, anlage: f.anlage, name: f.name, kat: f.kat, bezug: f.bezug, meta: f.meta || null, inhalt: btoa(b) }); }
  return { app: 'BMA Servicebuch', art: 'abgleichsdatei', kennung: S.kennung, von: S.benutzer?.name || '', erstellt: new Date().toISOString(), aenderungen, dateien };
}
// K1.3: Gesendete Abschlüsse merken, die erst später am Server zusammengeführt werden können (über das gekoppelte Gerät bzw. die
// Abgleichsdatei). revision.js zeigt nach dem Abgleich den Hinweis „… als Revision R0n zusammengeführt“, wenn der Server sie zusammengeführt hat.
const AB_SCHLUESSEL = 'servicebuch-abschluss-gesendet';
export const abschluesseLesen = () => { try { return JSON.parse(localStorage.getItem(AB_SCHLUESSEL) || '{}') || {}; } catch { return {}; } };
export const abschluesseSchreiben = o => { try { localStorage.setItem(AB_SCHLUESSEL, JSON.stringify(o)); } catch { /* ohne Speicher: kein späterer Hinweis */ } };
function abschluesseMerken(paket) {
  const neu = paket.filter(p => (p.art === 'pruefung' || p.art === 'einsatz') && p.felder?.status === 'abgeschlossen' && !p.felder.rev);
  if (!neu.length) return;
  const o = abschluesseLesen();
  for (const p of neu) o[p.id] = { art: p.art, nr: +(alle.get(p.id)?.d?.rev_nr || 1), zeit: Date.now() };
  abschluesseSchreiben(o);
}
/** Noch nicht abgeglichene Änderungen als Paket für den Server: {id, art, basis, felder, weg?, wiederherstellen?, listenBasis?} – Grundlage für senden() und abgleichsdatei() */
export function ausstehend(max = Infinity) {
  const out = [];
  for (const r of alle.values()) {
    if (out.length >= max) break;
    const f = Object.keys(r.dirty);
    if (!f.length && !r.wegDirty) continue;
    const felder = {}; for (const k of f) felder[k] = r.d[k];
    const lb = Object.entries(r.listenBasis || {}).filter(([k]) => k in felder);      // nur zu gesendeten Listenfeldern (P2.2)
    out.push({ id: r.id, art: r.art, basis: r.v, felder, ...(r.wegDirty ? { weg: true } : {}), ...(r.wiederDirty ? { wiederherstellen: true } : {}),
      ...(lb.length ? { listenBasis: Object.fromEntries(lb) } : {}) });
  }
  // Notdienst: Löschungen zuerst – sonst lehnt der Server einen Dienst ab, der den Platz eines zugleich gelöschten einnimmt (27.12.2026)
  const vorn = x => +(x.art === 'notdienst' && !!x.weg); return out.sort((a, b) => vorn(b) - vorn(a));
}
/** Änderung, die nur das nach einem zweiten Abschluss neu erzeugte Protokoll sendet: genau {protokoll, protokoll_neu: null} (P4.3/P4.4),
 *  bei Prüfungen mit Protokoll als Dokument nur {protokoll_neu: null} (Lastenheft 16.12.2026, 5.0) */
export const nurProtokollNeu = f => !!f && typeof f === 'object' && ['protokoll,protokoll_neu', 'protokoll_neu'].includes(Object.keys(f).sort().join()) && f.protokoll_neu === null;
/** Vom Server abgelehnt, dort aber aufgehoben (30.12.2026): neuer Eintrag, Änderung („aenderung“) oder Datei */
const aufgehobenText = (was, pron) => ` ${was} ist nicht verloren: Ein Projektleiter kann ${pron} unter Einstellungen › Geräte & Abgleich › Konflikte übernehmen.`;
async function senden() {
  for (let runde = 0; runde < 20; runde++) {
    const paket = ausstehend(300);
    if (!paket.length) return;
    if (S.geraet) abschluesseMerken(paket);   // ein gekoppeltes Gerät reicht sie später an den Server weiter
    const x = await api(S.umfang === 'zugewiesen' ? 'sync?umfang=zugewiesen' : 'sync', { methode: 'POST', daten: { aenderungen: paket, stand: { kennung: S.kennung, seit: S.seq } } });   // Umfang nennen: Server nimmt dann keine Klärungsfälle an
    const snap = new Map(paket.map(p => [p.id, { ...p, _snap: JSON.stringify(p.felder) }])), geaenderte = [];
    for (const e of x.ergebnisse) {
      const r = alle.get(e.id), p = snap.get(e.id); if (!r) continue;
      // Felder, die sich während des Sendens nicht geändert haben, sind jetzt sauber
      const alt = JSON.parse(p._snap);
      for (const k of Object.keys(alt)) if (JSON.stringify(r.d[k]) === JSON.stringify(alt[k])) delete r.dirty[k];
      const lokal = {}; for (const k of Object.keys(r.dirty)) lokal[k] = r.d[k];
      // listenBasis (P2.2): mit dem Ergebnis gelöscht; ist das Feld inzwischen wieder geändert, wird die lokale Liste auf das Ergebnis des Servers
      // umgesetzt (Basis der späteren Änderung = gesendete Liste), neue Basis = Ergebnis des Servers
      if (r.listenBasis) {
        const lb = {};
        for (const k of Object.keys(r.listenBasis)) if (r.dirty[k]) { const u = listeUmsetzen(e.d[k], lokal[k], k in alt ? basisAus(alt[k]) : r.listenBasis[k]); lokal[k] = u.liste; r.d[k] = u.liste; lb[k] = u.basis; }
        r.listenBasis = Object.keys(lb).length ? lb : undefined;
      }
      r.d = Object.assign(e.d, lokal); r.v = e.v; r.weg = e.weg; r.wegDirty = false; r.wiederDirty = false; veraltet(r);
      if (e.revision_zusammen) {   // zweiter Abschluss (P4)
        toast(zusammenText(r.art, e.revision_zusammen));
        const o = abschluesseLesen(); if (o[r.id]) { delete o[r.id]; abschluesseSchreiben(o); }
      }
      else if (e.konflikt?.length) toast(`Auch auf einem anderen Gerät geändert (${e.konflikt.join(', ')}): Dieser Stand gilt, der andere lässt sich wiederherstellen.`);
      // einzelne Felder abgelehnt (ungültiger Wert): der Datensatz ist übernommen, nur diese Felder nicht – sie sind am Server als Konflikt aufgehoben
      if (e.abgelehnt?.length) toast(`Nicht übernommen: ${e.abgelehnt.map(a => a.fehler).filter((t, i, l) => l.indexOf(t) === i).join(' ')} Der abgelehnte Wert steht unter Einstellungen › Geräte & Abgleich › Konflikte.`, 'fehler');
      geaenderte.push(r);
    }
    for (const f of x.fehler || []) {        // abgelehnt (z. B. fehlende Rolle): Stand des Servers zurückholen
      const r = alle.get(f.id); if (!r) continue;
      // P4.4: Hat ein anderes Gerät das Protokoll nach einem zweiten Abschluss schon neu erzeugt, lehnt der Server das zweite mit 409 ab –
      // ohne Meldung: das Protokoll ist ja da; der Stand des Servers wird wie sonst geholt
      if (!(f.code === 409 && nurProtokollNeu(snap.get(f.id)?.felder))) toast('Nicht übernommen: ' + f.fehler + (f.aufgehoben === 'aenderung' ? aufgehobenText('Deine Änderung', 'sie') : f.aufgehoben ? aufgehobenText('Der Eintrag', 'ihn') : ''), 'fehler');
      r.dirty = {}; r.wegDirty = false; r.wiederDirty = false; r.listenBasis = undefined;
      try {
        const s = await api('daten/' + encodeURIComponent(f.id));
        if (s.fehlt) { entfernen(r); await req(tx('daten', 'readwrite').delete(r.id)); }
        else { r.d = s.d; r.v = s.v; r.weg = s.weg; veraltet(r); geaenderte.push(r); }
      } catch (e) { }
    }
    await persist(geaenderte); geaendert(geaenderte.map(r => r.id), 'abgleich');
  }
}
async function holen(voll) {
  let seit = voll ? 0 : S.seq, bereinigen = !!voll; const erhalten = new Set();
  if (S.sicht === undefined) S.sicht = (await metaHol('sicht')) ?? null;
  for (let i = 0; i < 1000; i++) {
    const x = await api(`sync?seit=${seit}&kennung=${encodeURIComponent(S.kennung)}${S.umfang === 'zugewiesen' ? '&umfang=zugewiesen' + (S.plus.length ? '&plus=' + S.plus.map(encodeURIComponent).join(',') : '') : ''}`);
    if (x.sicht && S.sicht && x.sicht !== S.sicht && seit > 0) { S.sicht = x.sicht; seit = 0; bereinigen = true; continue; }   // Freigaben geändert: alles neu, Unsichtbares entfernen
    if (x.sicht && x.sicht !== S.sicht) { S.sicht = x.sicht; await metaSetz('sicht', x.sicht); }
    if (x.rechte && S.benutzer && (JSON.stringify(x.rechte) !== JSON.stringify(S.benutzer.rechte || {}) || x.rolle !== S.benutzer.rolle)) {   // Rechte/Rolle geändert: sofort wirksam
      S.benutzer = { ...S.benutzer, rechte: x.rechte, rolle: x.rolle || S.benutzer.rolle }; await metaSetz('sitzung', { token: S.token, benutzer: S.benutzer, kennung: S.kennung });
    }
    if (x.kennung && S.kennung && x.kennung !== S.kennung) { await allesLeeren(); S.kennung = x.kennung; await metaSetz('sitzung', { token: S.token, benutzer: S.benutzer, kennung: S.kennung }); seit = 0; continue; }
    if (!S.kennung) { S.kennung = x.kennung; await metaSetz('sitzung', { token: S.token, benutzer: S.benutzer, kennung: S.kennung }); }
    const neu = [];
    for (const e of x.eintraege) {
      erhalten.add(e.id);
      let r = alle.get(e.id);
      if (!r) { r = { id: e.id, art: e.art, d: e.d, v: e.v, weg: e.weg, dirty: {} }; einsetzen(r); }
      else {
        const lokal = {}; for (const k of Object.keys(r.dirty)) lokal[k] = r.d[k];
        // je Id geführte Liste noch nicht gesendet (P2.2): auf den neuen Stand umsetzen – sonst ginge ein woanders angelegter Eintrag verloren
        // (r.v steigt, der Server sähe keine Änderung seit der Basis und übernähme die Liste ganz)
        for (const k of Object.keys(r.listenBasis || {})) if (r.dirty[k]) { const u = listeUmsetzen(e.d[k], lokal[k], r.listenBasis[k]); lokal[k] = u.liste; r.listenBasis[k] = u.basis; }
        r.d = Object.assign(e.d, lokal); r.v = e.v; if (!r.wegDirty && !r.wiederDirty) r.weg = e.weg; veraltet(r);
      }
      neu.push(r);
    }
    await persist(neu);
    seit = x.bis; S.seq = seit; await metaSetz('seq', seit);
    if (neu.length) geaendert(neu.map(r => r.id), 'server');
    if (!x.mehr) break;
  }
  if (bereinigen) {
    const weg = [...alle.values()].filter(r => !erhalten.has(r.id) && !Object.keys(r.dirty).length && !r.wegDirty && r.v > 0);
    for (const r of weg) { entfernen(r); await req(tx('daten', 'readwrite').delete(r.id)); }
    if (weg.length) geaendert(weg.map(r => r.id), 'server');
  }
}

// ---------- Dateien (Warteschlange)
const urls = new Map();
export async function dateiAblegen({ anlage, name, kat = 'Sonstiges', bezug = '', blob, meta = null }) {
  const id = uid('f');
  await req(tx('warteschlange', 'readwrite').put({ id, anlage, name, kat, bezug, blob, meta, zeit: Date.now() }));
  S.warte++; melden(); hochladen().catch(() => {}).finally(melden);
  return id;
}
const alleWartenden = () => req(tx('warteschlange').getAll());
export const warteschlange = async () => (await alleWartenden()).filter(f => !f.abgelehnt);
/** Dateien, die der Server weder annimmt noch aufhebt (Dateityp, Größe …): bleiben in diesem Browser, bis jemand sie speichert, erneut sendet oder entfernt */
export const abgelehnteDateien = async () => (await alleWartenden()).filter(f => f.abgelehnt);
export async function dateiErneutSenden(id) {
  const st = tx('warteschlange', 'readwrite'), f = await req(st.get(id)); if (!f) return;
  const { abgelehnt, ...rest } = f; await req(st.put(rest)); S.warte++; melden(); try { await hochladen(); } finally { melden(); }
}
/** Fotos und Dateien über mobile Daten (direkt am Server, z. B. im Browser am Handy): Regel dieses Browsers ('' | 'wlan' | 'sofort', abgleichtakt.js).
 *  Auf einem Gerät (App, Laptop) gilt die Regel des Geräts (Einstellungen › Geräte & Abgleich › Abgleich); die Oberfläche lädt dort nur in dessen eigenes Servicebuch. */
export const dateiregel = () => { try { return localStorage.getItem('servicebuch-dateiregel') || ''; } catch { return ''; } };
export const dateiregelSetzen = r => { try { localStorage.setItem('servicebuch-dateiregel', r || ''); } catch { /* ohne Speicher: Standard */ } if (!S.geraet) hochladen().catch(() => {}); };
let ladeLauf = null, ladeNochmal = false;
/** Wartende Dateien senden. Nur ein Lauf zugleich: Zwei gleichzeitige sendeten dieselbe Datei doppelt und verzählten S.warte. Kommt währenddessen etwas dazu, folgt ein weiterer Durchgang. */
function hochladen() {
  if (ladeLauf) { ladeNochmal = true; return ladeLauf; }
  return ladeLauf = (async () => {
    try { do { ladeNochmal = false; await hochladenLauf(); } while (ladeNochmal); }
    finally { ladeLauf = null; if (idb && !geschlossen) S.warte = (await warteschlange().catch(() => ({ length: S.warte }))).length; }
  })();
}
async function hochladenLauf() {
  if (!S.token) return;
  const l = await warteschlange();
  S.warte = l.length; S.wlanWartet = 0;
  const mobil = !S.geraet && gemessen(navigator.connection), regel = dateiregel();
  for (const f of l) {
    if (mobil && !dateiErlaubt(regel, true, Date.now() - (f.zeit || 0))) { S.wlanWartet++; continue; }   // wartet auf WLAN
    const jetzt = await req(tx('warteschlange').get(f.id)); if (!jetzt) continue;   // inzwischen entfernt
    Object.assign(f, jetzt); let ok = true;                                         // inzwischen geänderte Angaben (Anhänge im Auftrag)
    const q = new URLSearchParams({ id: f.id, anlage: f.anlage || '', name: f.name, kat: f.kat, bezug: f.bezug || '', ...(f.meta ? { meta: JSON.stringify(f.meta) } : {}) });
    try { await api('dateien?' + q, { methode: 'POST', roh: f.blob, kopf: { 'Content-Type': 'application/octet-stream' } }); }
    catch (e) {   // abgelehnt (Dateityp, Größe, Berechtigung): nicht mehr senden, sonst blockiert sie alle weiteren. Der Server hebt sie auf, sonst bleibt sie hier
      if (![400, 403, 413, 422].includes(e.code)) throw e;
      const da = !!e.extra?.aufgehoben; ok = false;
      if (!da) { const st = tx('warteschlange', 'readwrite'), hier = await req(st.get(f.id)); if (hier) await req(st.put({ ...hier, abgelehnt: e.message || 'abgelehnt' })); }
      toast(`Datei „${f.name}“ wurde nicht übernommen: ${e.message}${da ? aufgehobenText('Sie', 'sie') : ' Sie bleibt auf diesem Gerät: Einstellungen › Geräte & Abgleich › Abgleich.'}`, 'fehler');
      if (!da) { S.warte--; continue; }
    }
    for (;;) {   // während des Hochladens geändert: Angaben nachreichen; prüfen und entfernen in einem Zug, sonst ginge eine Änderung dazwischen verloren
      const st = tx('warteschlange', 'readwrite'), nach = await req(st.get(f.id));
      if (!ok || !nach || nach.stand === f.stand) { if (nach) await req(st.delete(f.id)); break; }
      await api('dateien/' + encodeURIComponent(f.id), { methode: 'PUT', daten: { anlage: nach.anlage, bezug: nach.bezug, kat: nach.kat, ...(nach.meta || {}) } }); f.stand = nach.stand;
    }
    S.warte--;
  }
}
/** Inhalt einer Datei (Warteschlange oder Server). Nicht über fetch(dateiUrl): Das sperrt die Sicherheitsregel der Seite (connect-src). */
const aufgehobeneDateien = new Map();      // Datei → Konflikt, unter dem der Server sie aufhebt (Ansehen vor dem Übernehmen)
export const aufgehobeneDatei = (id, konflikt) => { aufgehobeneDateien.set(id, konflikt); };
export async function dateiBlob(id) { const w = await req(tx('warteschlange').get(id)), k = aufgehobeneDateien.get(id); return w ? w.blob : api(k ? `konflikte/${k}/datei` : 'dateien/' + encodeURIComponent(id), { antwort: 'blob' }); }
/** URL zum Anzeigen einer Datei (aus der Warteschlange oder vom Server, mit Anmeldung) */
export async function dateiUrl(id) {
  if (urls.has(id)) return urls.get(id);
  const blob = await dateiBlob(id), u = URL.createObjectURL(blob); urls.set(id, u); return u;
}
/** Alle Dateien zu mehreren Bezügen (Auftrag, seine Schritte und Mängel) in einer Abfrage */
export const dateienZu = bezuege => api('dateien?' + new URLSearchParams({ bezuege: bezuege.join(',') }));
/** Angaben einer Datei ändern: { anlage, bezug, kat, … } – auch solange sie noch auf das Hochladen wartet */
export async function dateiAngaben(id, x) {
  const st = tx('warteschlange', 'readwrite'), w = await req(st.get(id));
  if (!w) return api('dateien/' + encodeURIComponent(id), { methode: 'PUT', daten: x });
  const { anlage = w.anlage, bezug = w.bezug, kat = w.kat, ...meta } = x;
  await req(st.put({ ...w, anlage, bezug, kat, meta: { ...(w.meta || {}), ...meta }, stand: (w.stand || 0) + 1 }));
}
/** Datei aus der Warteschlange nehmen (noch nicht hochgeladen) */
export async function warteschlangeWeg(id) { const f = await req(tx('warteschlange').get(id)); await req(tx('warteschlange', 'readwrite').delete(id)); if (!f?.abgelehnt) S.warte = Math.max(0, S.warte - 1); melden(); }
export const dateienListe = (anlage, bezug) => api('dateien?' + new URLSearchParams(bezug ? { bezug } : { anlage }));
