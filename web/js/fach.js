// BMA Servicebuch – Fachlogik: Katalog, Auswahllisten, Anlagen, Melder, Netzteile, Quartale, Mängel
import { hol, liste, listeVon, S } from './speicher.js';
import * as PE_ from './pruefergebnis.js';
import { de, heute, jahrVon, quartalVon, zahl, sortDe, klein, escz } from './kern.js';
import { OHNE_VERTRAG, mitVertrag } from './vertrag.js';
import * as ST from './stamm.js';
import * as CL from './checklisten.js';
import * as AS from './aufschaltung.js';
import * as TB from './tab.js';
import * as GT from './geraete.js';
import * as PG from './punktgeraete.js';
import * as PE from './personen.js';
import * as RR from './rollenrechte.js';
import * as AF from './abschlussanfrage.js';
import * as ZW from './zuweisung.js';
import * as LR from './loeschregeln.js';
import { terminarten, artenFuer, letzterTag } from './terminarten.js';
import * as AR from './arbeiten.js';
import { nennSpannung, ladeGrenzen, ladeAusserhalb } from './angaben.js';

export let KAT = null;
let BASIS = null;
export async function katalogLaden() { BASIS = await (await fetch('katalog.json', { cache: 'no-cache' })).json(); return katalogAnwenden(); }
/** Auslieferungskatalog + Änderungen des Administrators (Einstellung „katalog“: geänderte und eigene Anlagentypen, entfernte Typen) */
export function katalogAnwenden() {
  if (!BASIS) return KAT;
  const e = hol('katalog') || {}, typen = {};
  for (const [k, v] of Object.entries(BASIS.typen)) if (!(e.entfernt || []).includes(k)) typen[k] = v;
  for (const [k, v] of Object.entries(e.typen || {})) if (v && v.name && Array.isArray(v.bloecke)) typen[k] = { seiten: [], felder: [], ...v, geaendert: !!BASIS.typen[k], eigen: !BASIS.typen[k] };
  KAT = { ...BASIS, typen };
  return KAT;
}
// ---------------------------------------------------------------- Gerätetypen (Liste vom 14.12.2026, Paket D): web/geraetetypen.json + eigene Einträge
export let GERAETETYPEN = { marken: {}, unabhaengig: [], kategorien: {}, unterarten: {}, typen: [] };
export async function geraetetypenLaden() {
  try { GERAETETYPEN = await (await fetch('geraetetypen.json', { cache: 'no-cache' })).json(); }
  catch (e) {   // Liste vom 15.12.2026 (P1.5, D3): ohne Netz die Typliste aus dem Cache des Service Workers (auch wenn er die Seite noch nicht steuert)
    try { const r = typeof caches !== 'undefined' && await caches.match('geraetetypen.json', { ignoreSearch: true }); if (r) GERAETETYPEN = await r.json(); } catch (f) { /* ohne Cache: nur eigene Einträge */ }
  }
  return GERAETETYPEN;
}
/** Eigene Gerätetypen aus Einstellungen › Kataloge › Hersteller & Typen › Gerätetypen (Feld listen.geraetetypen) */
export const eigeneGeraetetypen = () => { const l = hol('listen')?.geraetetypen; return Array.isArray(l) ? l.filter(x => x && x.typ) : []; };
export const markeVon = h => GT.markeVon(h, GERAETETYPEN);
export const typenFuer = q => GT.typenFuer(GERAETETYPEN, q, eigeneGeraetetypen());
export const typFinden = (t, marke = '') => GT.typFinden(GERAETETYPEN, t, eigeneGeraetetypen(), marke);
/** Lastenheft 16.12.2026 (4.4 F4): Artikel aus einem Import dem Katalog zuordnen → { treffer, grund } */
export const artikelZuordnen = e => GT.artikelZuordnen(e, GERAETETYPEN, eigeneGeraetetypen());
/** Geräte für das Blockschaltbild: Altgeräte ohne Kategorie mit abgeleiteter kat/unterart (Kopien, nichts wird gespeichert) */
export const fwpAbleiten = g => GT.fwpAbleiten(g, GERAETETYPEN, eigeneGeraetetypen());
/** Geräteverzeichnis (Task D2): [[anz, bez, hersteller, gerätetyp, vds]] mit Typliste, eigenen Typen und Meldertyp-Namen */
export const geraeteverzeichnis = q => GT.geraeteverzeichnis({ katalog: GERAETETYPEN, eigene: eigeneGeraetetypen(), melderName: melderTypName, ...q });
// ---------------------------------------------------------------- TAB-Profile und Checklisten (Spec 2026-12-11)
export let TAB = { profile: [] };
export async function tabLaden() { try { TAB = await (await fetch('tab.json', { cache: 'no-cache' })).json(); } catch (e) { /* offline ohne Cache: nur Grundlisten */ } return TAB; }
/** Geltende TAB eines Vorgangs (Einsatz oder Prüfung): Vorgang → Objekt der Anlage → Ort (Objekt, sonst Vertragskunde) → keine */
export function tabVon(v) { const a = hol(v?.anlage), o = a?.objekt ? hol(a.objekt) : null; const k = vertragskundeVon(a); return TB.geltendeTab(v, o, TAB, k ? { plz: k.plz, ort: k.ort } : null, hol('tabzuordnung')); }
/** Liste der Checkliste eines Vorgangs: 'unterweisung' | 'uebergabe' | 'ibn' (Abnahme & Aufschaltung: Aufschaltung zur Feuerwehr; Inbetriebnahme nur für Haken aus der Zeit davor) | 'nsl' | '' */
export const ckListeVon = v => v?.art === 'unterweisung' || v?.art === 'uebergabe' ? v.art : v?.art === 'Inbetriebnahme' ? 'ibn' : v?.art === 'aufschaltung' ? ({ feuerwehr: 'ibn', nsl: 'nsl' })[v.asZiel] || '' : '';
/** Checkliste eines Vorgangs: Grundliste (eigene oder mitgelieferte) + TAB; { liste, vorgabe, tab: { profil, quelle }, tabAktiv } */
export function ckVon(v) {
  const liste = ckListeVon(v), a = hol(v?.anlage), tab = tabVon(v), tabAktiv = liste !== 'nsl' && tab.profil.id !== 'keine';
  const fw = v?.art === 'aufschaltung' && liste === 'ibn';      // Aufschaltung zur Feuerwehr: immer die ganze Liste der Brandmeldeanlage
  const grund = CL.vorgabeFuer(liste || 'uebergabe', fw ? 'bma' : CL.anlagenart(a), hol('checklisten') || {}, (fw ? KAT?.ibn?.BMA : KAT?.ibn?.[a?.typ]) || KAT?.ibn?.ALLG);
  return { liste, vorgabe: CL.mitTab(grund, liste, tabAktiv ? tab.profil : null), tab, tabAktiv, offen: liste === 'ibn' || liste === 'nsl', meldungen: liste === 'nsl' };   // Teil F: „Abnahme & Aufschaltung“ beginnt ohne Vorbelegung
}
/** Stand der Checkliste eines Vorgangs (festgeschrieben: nur die gespeicherten Felder) */
export const ckStand = v => { const c = ckVon(v); return CL.checklisteStand(v, c.vorgabe, c); };
/** Inbetriebnahme mit Checkliste „Abnahme & Aufschaltung“ im selben Auftrag (jüngste) */
export const ibnMitCheckliste = (auftrag, anlage) => !auftrag ? null : listeVon('pruefung', 'auftrag', auftrag).filter(p => p.anlage === anlage && p.art === 'Inbetriebnahme' && p.ckab && p.status !== 'abgebrochen')
  .sort((x, y) => sortDe(y.datum, x.datum))[0] || null;
/** Aufschaltung zur Feuerwehr im Auftrag dieser Inbetriebnahme oder null: Sie führt die Checkliste, das Protokoll der Inbetriebnahme verweist darauf.
 *  Eine schon abgeschlossene (festgeschriebene) Inbetriebnahme behält ihre Liste als Nachweis. */
export const ckBeiAufschaltung = p => p?.art !== 'Inbetriebnahme' || !p.ckab || p.ckfest || !p.auftrag ? null
  : listeVon('einsatz', 'auftrag', p.auftrag).find(e => e.anlage === p.anlage && e.art === 'aufschaltung' && e.asZiel === 'feuerwehr') || null;
/** „Feuerwehr (Konzessionär) seit 12.01.2027“ aus der letzten abgeschlossenen Aufschaltung, sonst '' */
export const aufschaltungStand = aid => { const e = AS.letzte(liste('einsatz', x => x.anlage === aid), aid); return e ? `${AS.ZIEL_KURZ[e.asZiel]}${AS.stelle(e) ? ` (${AS.stelle(e)})` : ''} seit ${de(e.asDatum)}` : ''; };
/** TAB-Zeile fürs Dokument: festgeschrieben aus cktab, sonst die geltende */
export const ckTabText = v => { if (ckListeVon(v) === 'nsl') return ''; const t = v?.ckfest ? v.cktab : (() => { const g = tabVon(v); return g.profil.id === 'keine' ? null : g.profil; })(); return t ? `${t.name}${t.stand ? ', Stand ' + t.stand : ''}` : ''; };
export const basisTyp = k => BASIS?.typen[k] || null;
const fnv = s => { let h = 0x811c9dc5; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
/** Kennung eines neuen Prüfpunkts: gleicher Name wie ein vorhandener Punkt = gleiche Kennung (Ergebnisse bleiben vergleichbar) */
export function punktId(name) {
  for (const t of Object.values(BASIS?.typen || {})) for (const b of t.bloecke) for (const p of b.punkte) if (klein(p.n) === klein(name)) return p.id;
  return 'q' + fnv(klein(name));
}
/** Grundgerüst eines eigenen Anlagentyps (z. B. aus der Kundenliste): allgemeine Prüfpunkte, Netzteile, Notstrom als Angabe */
export function eigenerTyp(name, kurz = '') {
  const P = (n, h = 'T', nur) => ({ id: punktId(n), n, h, ...(nur ? { nur } : {}) });
  return { name, kurz: kurz || name.slice(0, 12), eigen: true, melder: false, steuer: false, netz: true, notstrom: 'feld', notstromFeld: '', ue: false, seiten: [], felder: [],
    bloecke: [{ titel: 'Allgemein', punkte: [P('Kontrolle des optischen Anlagenzustands'), P('Funktionsprüfung nach Herstellerangaben'), P('Störungs- und Alarmweiterleitung'), P('Betriebsbuch'), P('Dokumentation vollständig und aktuell', 'E', 'W')] },
      { titel: 'Energieversorgung', punkte: [P('Funktion bei Netzausfall', 'E', 'N'), P('Akkus nach Herstellerangaben geprüft bzw. getauscht', 'E', 'N')] }] };
}

export const ROLLEN = RR.ROLLEN;      // seit 20.12.2026 mit Monteur (Stufe wie Techniker, eigene Vorgaben) – Stufe über RR.stufeVon, nicht über die Stelle in der Liste
export const stufeVon = rolle => RR.stufeVon(rolle);
export const stufe = () => RR.stufeVon(S.benutzer?.rolle);
export const darf = n => stufe() >= n;
/** Lastenheft 16.12.2026 (2.6, 7): Dokument-Rechte – Kopie der Regel darf_dok in server.py (Administrator immer, Einzelrechte rechte.dok
 *  gelten genau, sonst Vorgabe nach Rolle; „Siegel aufheben“ auch der Ersteller des Dokuments) */
export const DOK_RECHTE = RR.DOK_RECHTE;
export const DOK_RECHT_NAMEN = RR.DOK_RECHT_NAMEN;
export function darfDok(recht, dok = null, ich = S.benutzer) {
  if (RR.stufeVon(ich?.rolle) >= 3) return true;
  if (recht === 'dok_siegel' && dok?.ersteller && dok.ersteller === ich?.name) return true;
  return RR.darfDok(ich, recht, hol('rollenrechte'));      // eigene Liste des Kontos, sonst Vorgabe der Rolle (seit 21.12.2026 einstellbar)
}
/** Löschrecht je Art – Kopie von LOESCHEN in server.py (tests/fach_test.mjs vergleicht beide). Arten ohne Eintrag: Schreibrecht, überall Stufe 1. */
export const LOESCHEN = { kunde: 2, objekt: 2, anlage: 2, pruefung: 2, mangel: 2, wiki: 2, klaerung: 2, einstellung: 3,
  buchung: 1, lieferschein: 1, plan: 2, marker: 1, messpunkt: 1, dokument: 2, aufgabe: 1, terminserie: 1, person: 3, loeschantrag: 3 };
/** Darf dieses Konto Datensätze der Art löschen – und damit auch gelöschte wiederherstellen (P1.2, ohne Sonderregel „laufende Prüfung verwerfen“)? */
/** Arten, deren Löschen ein Verwaltungsrecht braucht (21.12.2026) – Kopie von VERW_LOESCHEN in server.py */
export const VERW_LOESCHEN = { kunde: 'loeschen', objekt: 'loeschen', anlage: 'loeschen', pruefung: 'loeschen', klaerung: 'import', wiki: 'wiki',
  plan: 'dateien', mangel: 'dateien', ereignisse: 'dateien', person: 'personen', notdienst: 'notdienst', notdiensttausch: 'notdienst' };
export const darfLoeschen = art => VERW_LOESCHEN[art] ? darf(1) && darfVerw(VERW_LOESCHEN[art]) : stufe() >= (LOESCHEN[art] ?? 1);
/** Verwaltungsrecht (löschen, import, wiki, kopplung) – Konto vor Rolle, Administrator immer (21.12.2026) */
export const darfVerw = recht => RR.darfVerw(S.benutzer, recht, hol('rollenrechte'));
export const VERW_RECHTE = RR.VERW_RECHTE;
export const SPERRFRIST_TAGE = RR.SPERRFRIST_TAGE;
export const ANHAENGE = RR.ANHAENGE;
/** Inbetriebnahme abschließen (30.12.2026): 'selbst' oder 'anfrage' beim Projektleiter – wie abschluss_recht in server.py */
export const abschlussRecht = () => RR.abschlussRecht(S.benutzer, hol('rollenrechte'));
/** Wartet die Inbetriebnahme auf den Projektleiter, ist sie für alle darunter gesperrt */
export const anfrageGesperrt = p => stufe() < 2 && AF.offen(p);
export const TERMINE = RR.TERMINE, FOTOFRIST_STD = RR.FOTOFRIST_STD, fotofristText = RR.fotofristText;
/** Namensschlüssel des angemeldeten Kontos (Name und Schreibweisen aus der Technikerliste) */
const meineSchluessel = () => [...PE.meineNamen(S.benutzer, liste('person'), technikerKonten())];
/** Zuständig für den Auftrag: Projektleiter oder Techniker des Auftrags bzw. einer seiner Phasen (21.12.2026) – wie auftrag_zustaendig in server.py */
export const zustaendig = au => RR.zustaendig(au, au ? [...liste('einsatz', e => e.auftrag === au.id && !e.weg), ...liste('pruefung', p => p.auftrag === au.id && !p.weg)] : [], meineSchluessel(), PE.schluessel);
/** Stunden und Material an diesem Auftrag buchen: mit Recht „buchen“ überall, sonst nur zuständig; eigene Stunden bucht jeder (Server: buchung_erlaubt) */
export const darfBuchen = au => darf(1) && (darfVerw('buchen') || zustaendig(au));
/** Buchung als verbucht (nachgewiesen) kennzeichnen bzw. verbucht ändern (29.12.2026): mit Hauptzuständigem nur er, Projektleiter und Administrator – wie verbuchen_pruefen in server.py */
export const darfVerbuchen = (au, b) => darf(1) && ZW.darfVerbuchen(au, b, meineSchluessel(), PE.schluessel, stufe());
/** Anlage der eigenen Zuweisung ('' = keine oder mehrere) – Vorbelegung beim Buchen */
export const meineAnlage = au => ZW.meineAnlage(au, meineSchluessel(), PE.schluessel);
/** Techniker, in deren Kalender der Termin steht: die eingetragenen, ohne Eintrag die Zugewiesenen seiner Aufträge (30.12.2026) */
export const terminTechniker = t => ZW.terminTechniker(t, hol);
export const meinTermin = t => { const M = new Set(meineSchluessel()); return terminTechniker(t).some(n => M.has(PE.schluessel(n))); };
/** Termine aus Sicht einer Anlage, eines Auftrags oder Schritts: nur die Arbeiten, die sie betreffen (30.12.2026, arbeiten.js › teil) */
export function terminTeile(w) {
  const L = w.anlage || w.auftrag ? listeVon('termin', w.anlage ? 'anlage' : 'auftrag', w.anlage || w.auftrag) : liste('termin');
  return L.map(t => AR.teil(t, w)).filter(Boolean);
}
export const terminTechnikerText = t => terminTechniker(t).join(', ');
/** Diesen Termin planen (anlegen, ändern, löschen)? t = Termin bzw. geplante Fassung; ohne t: überhaupt Termine planen */
export function darfTermin(t = null) {
  if (!darf(1)) return false;
  const r = RR.termineRecht(S.benutzer, hol('rollenrechte'));
  if (r === 'alle' || !t) return r !== 'keine';
  return RR.terminErlaubt(r, t, meineSchluessel(), PE.schluessel, id => zustaendig(hol(id)));
}
/** Eigene Datei innerhalb der Frist (Fotofrist; seit 31.12.2026 nicht nur Fotos). Für die PDF eines Dokuments gilt das Recht am Dokument – wie datei_frei in server.py */
function dateiFrei(f) {
  const h = RR.fotofrist(S.benutzer, hol('rollenrechte')), t = Date.parse(String(f.zeit || '').slice(0, 19));
  return (f.kat === 'Foto' || !/^dokument:/.test(f.bezug || '')) && !!h && f.von === S.benutzer?.name && Number.isFinite(t) && Date.now() - t <= h * 3600e3;
}
/** Plan oder Planstand, zu dem diese Datei als Seite gehört: Sie geht nur mit ihm (31.12.2026) */
export const planDerSeite = f => f?.id && (f.kat === 'Plan' || /^plan:/.test(f.bezug || '')) ? liste('plan', p => (p.seiten || []).includes(f.id)).sort((a, b) => !!a.kopieVon - !!b.kopieVon)[0] : undefined;
/** Diesen Plan löschen? Planstände aus einem Abschluss bleiben, von Hand abgelegte nicht */
export const darfPlanWeg = p => !!p && darfLoeschen('plan') && (!p.kopieVon || p.grund === 'Unter Dokumente abgelegt') && LR.stand(loeschOrt(p), auftragFertig, () => []) !== 'zu';
/** Auftrag und Vorgang einer Datei bzw. eines Dokuments */
export const loeschOrt = x => LR.ortVon(x, hol);
const phasenDaten = id => [...liste('einsatz', e => e.auftrag === id), ...liste('pruefung', p => p.auftrag === id)];
/** Stand einer Unterlage (Datei, Plan, Dokument): 'laufend' = ihr Auftrag bzw. Vorgang läuft noch, 'zu' = abgeschlossen, '' = gehört direkt zur Anlage */
export const unterlageStand = x => LR.stand(loeschOrt(x), auftragFertig, phasenDaten);
/** An der Anlage zu sehen? Aus einem Auftrag erst nach dessen Abschluss (Vorgabe 31.12.2026) und nicht, wenn „Bleibt im Auftrag“ gesetzt ist. Planstände folgen ihrem Plan */
export const beiAnlage = x => !x.nurAuftrag && unterlageStand(x) !== 'laufend' && (!x.kopieVon || !hol(x.kopieVon) || beiAnlage(hol(x.kopieVon)));
/** Was darf ich mit dieser Datei (art 'datei'), diesem Dokument bzw. dieser Aufgabe? 'loeschen' | 'antrag' | 'zu' | '' – wie loesch_urteil in server.py (30.12.2026).
 *  antrag: es liegt ein offener Löschantrag vor (sonst wird nachgesehen) */
export function loeschUrteil(x, art = 'datei', antrag = null) {
  if (!x) return '';
  if (x.warte) return darf(1) ? 'loeschen' : '';      // noch nicht hochgeladen: gehört nur diesem Gerät
  if (art === 'datei' && planDerSeite(x)) return '';
  const ort = loeschOrt(x), dok = art === 'dokument', ich = S.benutzer?.name, eigen = !!ich && (x.von === ich || dok && x.ersteller === ich), M = new Set(meineSchluessel());
  const stand = LR.stand(ort, auftragFertig, phasenDaten);
  return LR.urteil({ stand, stufe: stufe(), recht: RR.anhaengeRecht(S.benutzer, hol('rollenrechte'), dok), eigen, pl: RR.namenVon(ort.auftrag?.projektleiter, PE.schluessel).some(n => M.has(n)),
    alt: art === 'aufgabe' || (dok ? darfDok('dok_loeschen') : darfVerw('dateien') || dateiFrei(x)), antrag: antrag ?? (eigen && liste('loeschantrag', y => y.ziel === x.id && y.status === 'offen').length > 0) });
}
/** Einstellungs-Reiter: Mindeststufe (Zahl) oder Verwaltungsrecht (Text) */
export const darfReiter = x => typeof x === 'string' ? darf(1) && darfVerw(x) : darf(x);
/** Felder für „Eintrag wiederherstellen“ aus den offenen Konflikten eines Datensatzes: älteste zuerst (die jüngste Fassung eines Felds gewinnt),
 *  ohne den Löschvermerk „weg“ und ohne unlesbare Werte. → { art, felder } */
export function wiederherstellFelder(konflikte) {
  const felder = {};
  for (const z of [...konflikte].sort((a, b) => a.id - b.id)) { if (z.feld === 'weg') continue; try { felder[z.feld] = JSON.parse(z.verworfen); } catch (e) { /* unlesbar: übergehen */ } }
  return { art: konflikte[0]?.art, felder };
}
/** Uneingeschränkte Sicht (Abschluss 1.6.0): Kundenlisten-Import und Klärungsliste nur ab Projektleiter ohne Freigabeliste, nicht „zugewiesen“ und
 *  nicht auf einem Gerät mit eingeschränktem Umfang – wie der Server (klaerung_schreibbar), der Klärungsfälle sonst weder schickt noch annimmt */
export function volleSicht() {
  if (!darfVerw('import') || S.umfang === 'zugewiesen' || ['zugewiesen', 'nichts'].includes(S.geraet?.umfang)) return false;
  if (darf(3)) return true;
  const rc = S.benutzer?.rechte || {};
  return !rc.zugewiesen && !['kunden', 'anlagen', 'typen', 'hersteller'].some(k => (rc[k] || []).length);
}
export const NUR_VOLLE_SICHT = 'Kundenlisten-Import und Klärungsliste nur mit uneingeschränkter Sicht (alle Kunden und Anlagen freigegeben, Gerät mit vollem Datenumfang).';
/** Tätigkeit freigegeben? (Rechte je Benutzer; ohne Angabe gelten alle) */
/** seit 1.4: Einsatzarten einzeln, Revision und Mail-Versand; für einen Hersteller oder ein Fabrikat kann eine eigene Liste gelten (rechte.taetigHer) */
export const TAETIGKEITEN = RR.TAETIGKEITEN, VORGAENGE = RR.VORGAENGE;
// Teil F (19.12.2026): die Tätigkeit „Errichtung / Montage“ entfällt; frühere Errichtungen zählen zur Instandsetzung
export const EINSATZ_TAET = { instandsetzung: 'instandsetzung', stoerung: 'stoerung', errichtung: 'instandsetzung', abnahme: 'abnahme', sv: 'abnahme', aufschaltung: 'aufschaltung', uebergabe: 'uebergabe', unterweisung: 'uebergabe' };
/** Tätigkeit einer Prüfung nach ihrer Art – wie vorgang_taetigkeit in server.py */
export const PRUEF_TAET = { Wartung: 'wartung', Inspektion: 'inspektion', Inbetriebnahme: 'inbetriebnahme', Meldertausch: 'meldertausch', Anlagenänderung: 'aenderung' };
export const darfTaetig = (t, anlage = null) => stufe() >= 3 || RR.taetigListe(S.benutzer, hol('rollenrechte'), anlage).includes(t);
/** Startrecht (23.12.2026) für einen Vorgang an dieser Anlage: 'selbst' | 'zugewiesen' | '' (nein) */
export const startStand = (v, anlage = null) => RR.startStand(S.benutzer, v, hol('rollenrechte'), anlage);
export const taetigListe = ich => RR.taetigListe(ich, hol('rollenrechte')), selbstListe = ich => RR.selbstListe(ich, hol('rollenrechte')), taetigErgaenzen = RR.taetigErgaenzen, TAETIG_V = RR.TAETIG_V, taetigHerListe = RR.taetigHerListe;
export const darfSelbst = (v, anlage = null) => startStand(v, anlage) === 'selbst';
const vorgaengeIn = id => [...listeVon('einsatz', 'auftrag', id), ...listeVon('pruefung', 'auftrag', id)];
/** Vorgang in diesem Auftrag zugewiesen? (Auftrag ohne den Vorgang ausser; interne Aufträge nur mit einem anderen eigenen Vorgang) */
export const zugewiesen = (au, ausser = '') => !!au && RR.zugewiesen(au, vorgaengeIn(au.id), meineSchluessel(), PE.schluessel, ausser);
/** Darf das Konto diesen Vorgang jetzt beginnen? selbst, oder zugewiesen: über den Auftrag (wer Aufträge anlegen darf, weist sich selbst zu), Wartung und
 *  Inspektion auch über einen eigenen Termin – wie vorgang_zugewiesen in server.py */
export function darfStarten(v, anlage = null, auftrag = '') {
  const st = startStand(v, anlage); if (st !== 'zugewiesen') return st === 'selbst';
  const au = auftrag ? hol(auftrag) : null;
  if (au && ((!au.intern && darfTaetig('auftraege', anlage)) || zugewiesen(au))) return true;
  return ['wartung', 'inspektion'].includes(v) && !!anlage && RR.terminZugewiesen(terminTeile({ anlage: anlage.id, pruefung: true }), meineSchluessel(), PE.schluessel);
}
/** Womit das Konto diesen Vorgang an der Anlage beginnen darf: { ok, pflicht, AU } – AU = wählbare Aufträge; pflicht: nur zugewiesen, also mit einem davon */
export function startAuswahl(v, anlage) {
  const st = startStand(v, anlage), alle = st ? offeneAuftraege(anlage.id) : [], buero = !!st && darfTaetig('auftraege', anlage);
  if (st !== 'zugewiesen' || darfStarten(v, anlage)) return { ok: !!st, pflicht: false, AU: alle };
  const AU = buero ? alle : alle.filter(au => zugewiesen(au));
  return { ok: buero || AU.length > 0, pflicht: true, AU };
}
/** Startknopf ohne Bezug zu Anlage oder Auftrag zeigen (Vorgänge, „Mein Bereich“)? selbst – oder zugewiesen und wer Aufträge anlegen darf */
export const startKnopf = v => darfSelbst(v) || (!!startStand(v) && darfTaetig('auftraege'));
/** Meldung, wenn ein Vorgang nicht begonnen werden darf */
export const startText = (v, anlage = null) => startStand(v, anlage) ? `„${VORGAENGE[v]}“ beginnst du nur mit Zuweisung (Auftrag oder Termin mit deinem Namen).` : `Die Tätigkeit „${VORGAENGE[v]}“ ist für dich nicht freigegeben.`;

/** Stammdaten (kunde, objekt, anlage) anlegen und ändern? – wie darf_stamm in server.py (20.12.2026) */
export const darfStamm = art => RR.darfStamm(S.benutzer, art, hol('rollenrechte'));
/** Nur vorschlagen statt ändern (21.12.2026); stammAenderbar: Bearbeiten-Knopf zeigen (ändern oder vorschlagen) */
export const nurVorschlag = art => RR.nurVorschlag(S.benutzer, art, hol('rollenrechte'));
export const stammAenderbar = art => darf(1) && (darfStamm(art) || nurVorschlag(art));
export const STAMM_ZUSATZ = RR.STAMM_ZUSATZ;
export const STAMM_RECHTE = RR.STAMM_RECHTE;
export const ROLLEN_EINSTELLBAR = RR.ROLLEN_EINSTELLBAR;
/** Vorgabe der Rolle {taetig, stamm, dok, abmelden}, wie eingestellt (Benutzer & Rechte › Vorgaben der Rollen) */
export const rollenVorgabe = rolle => RR.vorgabe(rolle, hol('rollenrechte'));
/** Im laufenden Auftrag löschen: was ein Konto dieser Rolle ohne eigene Wahl darf */
export const anhaengeVorgabe = (rolle, ohneWahl = false) => { const R = hol('rollenrechte'), e = R?.[rolle]; return RR.anhaengeRecht({ rolle }, ohneWahl && e ? { ...R, [rolle]: { ...e, anhaenge: '' } } : R); };
/** Automatisch abmelden (21.12.2026): Wahl auf diesem Gerät (Minuten, 0 = nie) und wirksamer Wert mit der Vorgabe des Administrators als Obergrenze */
export const abmeldenGeraet = () => { try { return +localStorage.getItem('servicebuch-sperre') || 0; } catch (e) { return 0; } };
export const abmeldenWirksam = (ich = S.benutzer) => RR.abmeldenWirksam(ich, hol('rollenrechte'), abmeldenGeraet());
export const ABMELDEN_MIN = RR.ABMELDEN_MIN;
export const abmeldenText = RR.abmeldenText;

/** Auswahllisten: Auslieferungsstand, überschrieben durch die Einstellungen des Administrators */
// kundenrolle (1.8.0): Vorschläge, die Rolle ist frei eingebbar
// terminart (28.12.2026): eine einstellbare Liste für alle Termine, siehe terminarten.js
export function listen() { const e = hol('listen') || {}; const l = { kundenrolle: [...ST.ROLLEN], ...KAT.listen }; for (const [k, v] of Object.entries(e)) if (Array.isArray(v)) l[k] = v; l.terminart = terminarten(e); return l; }
/** Terminarten für die Auswahl: ort 'anlage' (auch im Auftrag) oder 'eigen' (ohne Anlage) */
export const terminArten = ort => artenFuer(listen().terminart, ort);
/** Kapazität (Ah) aus der Typbezeichnung gängiger Serien: WP7.2-12, NP7-12, SB12-7.2V0 */
export const akKap = t => { const m = String(t || '').match(/^(?:WP|NP)(\d+(?:\.\d+)?)-12|^SB12-(\d+(?:\.\d+)?)/i); return m ? (m[1] || m[2]) : ''; };
const AKT = l => l.map(t => ({ t, kap: akKap(t) }));
/** Mitgelieferte Akkuliste: die für unsere Anlagen üblichen Serien */
export const AKKUS_STD = [
  { n: 'Long', t: AKT(['WP0.8-12', 'WP1.2-12', 'WP2.6-12', 'WP4-12', 'WP5-12', 'WP7.2-12', 'WP12-12', 'WP17-12', 'WP26-12', 'WP38-12', 'WP65-12', 'WP100-12']) },
  { n: 'Sun Battery', t: AKT(['SB12-2.3V0', 'SB12-3.4V0', 'SB12-7.2V0', 'SB12-7.2LV0', 'SB12-12LV0', 'SB12-18V0', 'SB12-24V0', 'SB12-26V0', 'SB12-38V0', 'SB12-40V0', 'SB12-45V0', 'SB12-65SV0', 'SB12-65V0', 'SB12-100V0']) },
  { n: 'Yuasa', t: AKT(['NP0.8-12', 'NP1.2-12', 'NP2.1-12', 'NP2.3-12', 'NP3.2-12', 'NP4-12', 'NP7-12', 'NP12-12', 'NP17-12', 'NP24-12', 'NP38-12', 'NP65-12']) }];
/** Akkus: Hersteller mit Typen und Kapazität je Akku → [{n, t: [{t, kap}]}]. Eigene Liste aus den Einstellungen; sonst die mitgelieferte,
 *  ergänzt um Hersteller der bisherigen einfachen Liste (bis 1.5) */
export function akkuListe() {
  const e = hol('listen') || {};
  if (Array.isArray(e.akkus)) return e.akkus.map(h => ({ n: String(h.n || ''), t: (h.t || []).map(x => ({ t: String(x.t || ''), kap: String(x.kap || '') })) })).filter(h => h.n);
  const L = AKKUS_STD.map(h => ({ n: h.n, t: h.t.map(x => ({ ...x })) }));
  for (const n of listen().akku || []) if (!L.some(h => klein(h.n) === klein(n))) L.push({ n, t: [] });
  return L;
}
/** Übliche Nennkapazitäten (Ah) für die Auswahl am Netzteil: Standardwerte plus die der hinterlegten Akkutypen, aufsteigend, mit Komma */
export function akkuKapazitaeten() {
  const z = v => +String(v).replace(',', '.'), W = new Set(['1,2', '2,1', '2,3', '3,2', '4', '5', '7', '7,2', '9', '12', '17', '18', '24', '26', '38', '40', '45', '65', '100']);
  for (const h of akkuListe()) for (const t of h.t) if (isFinite(z(t.kap)) && z(t.kap) > 0) W.add(String(z(t.kap)).replace('.', ','));
  return [...W].sort((a, b) => z(a) - z(b));
}
/** Anzeige eines Akkus am Netzteil: Hersteller und Typ */
export const akkuName = n => [n?.akku, n?.akkutyp].filter(Boolean).join(' ');
export const herstellerListe = () => listen().hersteller.map(x => x[0]);
export const modelleVon = h => (listen().hersteller.find(x => x[0] === h) || [0, []])[1];

// ---------- Meldertypen (Kürzel; automatisch/nicht automatisch für die Normgrenze 32/10)
export const MELDERTYPEN = [
  ['ORM', 'Optischer Rauchmelder', 1], ['O/T', 'Mehrkriterienmelder (optisch/thermisch)', 1], ['ION', 'Ionisationsmelder', 1],
  ['T', 'Wärmemelder', 1], ['TDM', 'Wärmemelder Differenzial', 1], ['TMM', 'Wärmemelder Maximal', 1], ['CO', 'CO-Melder', 1],
  ['RAS', 'Ansaugrauchmelder', 1], ['LRM', 'Linienförmiger Rauchmelder', 1], ['LWM', 'Linienförmiger Wärmemelder', 1],
  ['FM', 'Flammenmelder', 1], ['GAS', 'Gasmelder', 1], ['FUNK', 'Funkenmelder', 1], ['VID', 'Videobasierter Brandmelder', 1],
  ['SONST', 'Sonstiger automatischer Melder', 1], ['DKM', 'Handfeuermelder (Druckknopfmelder)', 0], ['FSE', 'Freischaltelement', 0],
  ['TM', 'Technischer Melder (Sprinkler, Strömung, Druck)', 0]];
/** Meldertypen in Gruppen für Auswahllisten (Liste 12.12.2026) */
export const melderTypGruppen = () => [{ name: 'Automatische Melder', werte: MELDERTYPEN.filter(m => m[2]).map(([k, t]) => [k, t]) }, { name: 'Handfeuermelder, Freischaltelement, technische Melder', werte: MELDERTYPEN.filter(m => !m[2]).map(([k, t]) => [k, t]) }];
export const melderTypName = k => (MELDERTYPEN.find(x => x[0] === k) || [k, k || '–'])[1];
export const istAuto = k => (MELDERTYPEN.find(x => x[0] === k) || [0, 0, 1])[2] === 1;
// „Prüfen nicht möglich“ ist ein Prüfergebnis, keine Mangelart
export const MANGELARTEN = ['Defekt', 'Eingeschränkt funktionsfähig', 'Austausch erforderlich', 'Unzugänglich', 'Verschmutzt', 'Überaltert', 'Sonstiges'];
export const ERGEBNIS_MELDER = { ok: 'geprüft', mangel: 'Mangel', np: 'nicht prüfpflichtig', pnm: 'Prüfen nicht möglich' };

// ---------- Kunden, Objekte, Anlagen
export const typInfo = t => KAT.typen[t] || KAT.typen.BMA;
export const typName = t => (KAT.typen[t] || {}).name || t;
export const objektVon = a => a && hol(a.objekt);
// Stammdaten (1.8.0, Regeln in stamm.js): Kunde ↔ Objekt n:m mit Rolle, Vertragskunde an der Anlage, optionaler Auftragskunde – nie o.kunde direkt lesen
export const kundenVon = o => ST.kundenDesObjekts(o);
export const objekteVon = kid => ST.objekteDesKunden(kid, liste('objekt'));
export const anlagenVon = kid => ST.anlagenDesKunden(kid, liste('anlage'), liste('objekt'));
export const vertragskundeVon = a => (a && hol(ST.vertragskunde(a))) || null;
/** Kunde einer Anlage für Anzeige und Gruppierung: Vertragskunde, sonst erster Kunde des Objekts */
export const kundeVon = a => vertragskundeVon(a) || (a && hol(ST.kundenDesObjekts(objektVon(a))[0]?.kunde || '')) || null;
/** Auftragskunde, sonst Kunde der ersten Anlage (Vertragskunde bzw. erster Objektkunde) */
export const auftragskundeVon = au => (au && (hol(au.kunde || '') || kundeVon(hol((Array.isArray(au.anlagen) && au.anlagen[0]) || au.anlage || '')))) || null;
export const dokumentKunde = ({ art, anlage, auftrag } = {}) => hol(ST.kundeFuerDokument({ art, anlage, auftrag }, hol)) || null;
export function anlageTitel(a, kurz = false) {
  if (!a) return 'Unbekannte Anlage';
  const o = objektVon(a), k = kundeVon(a);
  const t = `${a.bez || typName(a.typ)}${a.anr ? ' (' + a.anr + ')' : ''}`;
  return kurz ? t : [k?.name, o?.name, t].filter(Boolean).join(' › ');
}
export const anlagen = (filter) => liste('anlage', filter).map(a => [anlageTitel(a), a]).sort((x, y) => sortDe(x[0], y[0])).map(x => x[1]);
// ---------- Wartungsvertrag (1.6.0, Spec 4.6): gekündigt = „Kein Wartungsvertrag“ (mit oder ohne Vermerk a.gekuendigt); Kunden werden nie gekündigt
export { OHNE_VERTRAG, mitVertrag };   // Regeln in vertrag.js (rein, auch von kundenplan.js/importaenderungen.js genutzt)
/** Kunden mit Anlagen → Map Kennung → true, wenn mindestens eine Anlage mit Vertrag (einmal rechnen, für viele Kunden verwenden) */
export function kundenVertrag(objekte = liste('objekt'), anlagen = liste('anlage')) {
  const ok = new Map(objekte.map(o => [o.id, ST.kundenDesObjekts(o)[0]?.kunde])), m = new Map();   // Vertrag nur über den Vertragskunden (1.8.0); ohne ihn (Altdaten) der Objektkunde
  for (const a of anlagen) { const k = a.kunde || ok.get(a.objekt); if (k) m.set(k, m.get(k) === true || mitVertrag(a)); }
  return m;
}
/** In dieser Sitzung über den Dialog „Neuer Kunde / neue Anlage“ angelegte Kunden: bleiben auch ohne Anlage erreichbar (Arbeit geht nicht verloren) */
export const NEU_IN_SITZUNG = new Set();
/** Kunde ganz ohne Anlage (auch ohne ehemalige/gekündigte); m: Ergebnis von kundenVertrag() */
export const ohneAnlage = (kid, m = kundenVertrag()) => !m.has(kid);
/** Kunde in Übersicht und Suchfenster sichtbar: mindestens eine Anlage mit Vertrag. Seit Abschluss 1.6.0 (Nutzerentscheidung 07.12.) ist auch ein Kunde
 *  ganz ohne Anlagen ausgeblendet (wie ohne Wartungsvertrag; Schalter „auch ohne Vertrag“) – außer er wurde in dieser Sitzung neu angelegt.
 *  Zusammengeführte Kunden (1.6.0) sind nie sichtbar. m: Ergebnis von kundenVertrag() bei vielen Abfragen */
export const kundeSichtbar = (kid, m = kundenVertrag(), k = hol(kid)) => !k?.zusammengefuehrt && !k?.ausgeblendet && (m.has(kid) ? m.get(kid) === true : NEU_IN_SITZUNG.has(kid));
// Gemeinsame Sichtbarkeitsregeln für Kunden (Abschluss 1.6.0, Punkt 12) – eine Stelle für Übersicht, Suchfenster, Listen, Laufzettel und Rechte:
//   kundeAktiv    – nicht zusammengeführt (Datensatz zählt noch: Rechte, Prüfung „Kundennummer gibt es schon“)
//   kundeWaehlbar – kundeAktiv und nicht in der Klärungsliste ausgeblendet (Laufzettel, Kundenzahl in Listen)
//   kundeSichtbar – kundeWaehlbar und mind. eine Anlage mit Vertrag bzw. in dieser Sitzung angelegt (Übersicht, Suchfenster ohne „auch ohne Vertrag“)
//   dbStand (Kundenimport) gibt alle Kunden mit den Kennzeichen zusammengefuehrt/ausgeblendet an den Planer, der sie nach denselben Regeln behandelt.
/** Kunde nicht in einen anderen zusammengeführt (Klärungsliste): nur solche erscheinen in Auswahl-, Rechte- und Zähllisten */
export const kundeAktiv = k => !!k && !k.zusammengefuehrt;
/** Kunde für Zuordnungen wählbar: aktiv und nicht in der Klärungsliste ausgeblendet */
export const kundeWaehlbar = k => kundeAktiv(k) && !k.ausgeblendet;
/** In der Klärungsliste ausgeblendeter Kunde → der dort behaltene (Kette über ausgeblendet.behalten bzw. zusammengefuehrt.in); null, wenn keiner (mehr) aktiv ist */
export function behaltenerKunde(k) {
  let x = k; for (let i = 0; x && (x.ausgeblendet || x.zusammengefuehrt) && i < 10; i++) x = hol(x.zusammengefuehrt?.in || x.ausgeblendet?.behalten || '');
  return x && kundeAktiv(x) && !x.ausgeblendet ? x : null;
}
/** Kunde zu Kunden-Nr. (Haupt- oder weitere Nr.) bzw. Name, z. B. beim Einlesen eines Laufzettels; zusammengeführte Kunden nie (ihre Nrn. stehen beim Ziel),
 *  in der Klärungsliste ausgeblendete nie – statt ihrer der dort behaltene Kunde (Abschluss 1.6.0) */
export function kundeFinden(knr = '', name = '') {
  knr = String(knr || '').trim(); const n = String(name || '').trim().toLowerCase();
  const wahl = L => L.find(kundeWaehlbar) || L.map(behaltenerKunde).find(Boolean) || null;
  return (knr && wahl(liste('kunde', k => kundeAktiv(k) && (String(k.nr) === knr || (k.nrs || []).includes(knr))))) || (n && wahl(liste('kunde', k => kundeAktiv(k) && String(k.name || '').toLowerCase() === n))) || null;
}
/** Bewusste Reaktivierung (Anlage des ausgeblendeten Kunden wieder mit Vertrag, von Hand bearbeitet oder angelegt): Ausblendung aufheben */
export const ausblendungAufheben = (k, a) => !!k?.ausgeblendet && !k.zusammengefuehrt && mitVertrag(a);
export const anschrift = x => [x?.strasse, [x?.plz, x?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');

export function notstromDa(a) {
  const t = typInfo(a.typ);
  if (t.notstrom === 'immer') return true;
  const w = (a.seiten || {})[t.notstromFeld];
  if (w === 'Ja' || a.notstrom === true) return true;
  if (w === 'Nein' || a.notstrom === false) return false;
  return a.typ !== 'FSA';
}
export function ueDa(a) {
  if (a.typ === 'BMA') return a.ue !== false;
  if (a.typ === 'EMA') return (a.uegeraete || []).length > 0;          // nach den erfassten Übertragungsgeräten
  return a.ue === true;
}
/** Prüfpunkt zur Übertragungseinrichtung (entfällt ohne ÜE); „Übertragungswege (Ringe …)“ meint die Ringleitungen und zählt nicht dazu */
export const istUePunkt = x => /^Übertragungseinheit|^Übertragung (Feuer|Störung|Sabotage|Alarm)|^Sonstige Übertragungen|(^|[^A-Za-zÄÖÜäöü])ÜE([^A-Za-zÄÖÜäöü]|$)/.test(x.n || '');
/** Warum ein Prüfpunkt an dieser Anlage entfällt: 'ohne' = als „Nicht vorhanden“ gemerkt (a.ohne), 'ue' = keine Übertragungseinrichtung,
 *  'geraet' = das Gerät steht nicht in der Geräteliste (punktgeraete.js, 29.12.2026), '' = vorhanden. Mit p (Prüfung): in dieser Prüfung
 *  eingeblendet (pe_<id>) oder schon beantwortet → vorhanden. st: geraeteStand(a), wenn schon berechnet */
export function punktFehlt(a, x, p = null, st = PG.geraeteStand(a)) {
  if ((a.ohne || []).includes(x.id)) return 'ohne';
  const g = istUePunkt(x) && !ueDa(a) ? 'ue' : PG.punktOhneGeraet(st, x.id) ? 'geraet' : '', e = p?.punkte?.[x.id]?.e;
  return g && p && (p['pe_' + x.id] || (e && e !== 'Nicht vorhanden')) ? '' : g;
}
/** Prüfpunkte einer Anlage für eine Prüfart (Inspektion blendet reine Wartungspunkte aus, ohne Notstrom die Akkupunkte; seit 1.5.4 auch Punkte
 *  nicht vorhandener Geräte – mit alle: true bleiben diese enthalten, z. B. für das Protokoll) */
export function bloecke(a, art, { alle = false, p: pr = null } = {}) {   // p: die Prüfung – dort eingeblendete Punkte sind dabei
  const ns = notstromDa(a), insp = art === 'Inspektion', st = PG.geraeteStand(a);
  return typInfo(a.typ).bloecke.map(b => ({ titel: b.titel, punkte: b.punkte.filter(p => !(p.nur?.includes('W') && insp) && !(p.nur?.includes('N') && !ns) && (alle || !punktFehlt(a, p, pr, st))) })).filter(b => b.punkte.length);
}
/** Grund zu einem Eintrag aus fehlendePunkte */
export const fehltText = x => x.grund === 'ue' ? 'keine Übertragungseinrichtung' : x.grund === 'geraet' ? `${x.geraet === x.n ? '' : x.geraet + ' '}nicht in der Geräteliste` : 'von Hand gesetzt';
/** Punkte, die an dieser Anlage (mit p: in dieser Prüfung) entfallen: [{ ...punkt, grund, geraet: Name des fehlenden Geräts }] */
export function fehlendePunkte(a, art, p = null) {
  const st = PG.geraeteStand(a);
  return bloecke(a, art, { alle: true }).flatMap(b => b.punkte).map(x => { const grund = punktFehlt(a, x, p, st); return { ...x, grund, ...(grund === 'geraet' ? { geraet: PG.punktOhneGeraet(st, x.id).name } : {}) }; }).filter(x => x.grund);
}

// ---------- Meldegruppen und Melder
export const gruppenVon = a => [...(a.gruppen || [])].sort((x, y) => x.mg - y.mg);
export function melderVon(a) {
  const out = [];
  for (const g of gruppenVon(a)) for (const m of g.melder || []) out.push({ mg: g.mg, nr: m.nr, art: m.art || g.art || '', ort: m.ort || '', alter: m.alter || g.alter || '', g, key: `${g.mg}/${m.nr}` });
  return out;
}
export const grenzeMG = g => g.typ === 'hand' ? 10 : 32;
/** Melderalter „MM.JJ“, „2019“ oder Alter in Jahren → Jahr (Zahl) */
export function alterJahr(v) {
  const s = String(v || '').trim(); let m;
  if ((m = datumTeile(s))) return m.j;
  if ((m = s.match(/^(\d{1,2})$/))) return new Date().getFullYear() - +m[1];
  return null;
}
/** Datumsangaben wie sie in Anlagendaten vorkommen: 2019-05-14, 2019-05, 14.05.2019, 05.19, 05/2019, 2019 → {j, m, t, nurJahr} */
export function datumTeile(v) {
  const s = String(v || '').trim(); let m;
  const jj = x => x.length === 2 ? 2000 + +x : +x;
  if ((m = s.match(/^(\d{4})-(\d\d)(?:-(\d\d))?/))) return { j: +m[1], m: +m[2], t: +(m[3] || 1), nurJahr: false };
  if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/))) return { j: jj(m[3]), m: +m[2], t: +m[1], nurJahr: false };
  if ((m = s.match(/^(\d{1,2})[./](\d{2}|\d{4})$/)) && +m[1] >= 1 && +m[1] <= 12) return { j: jj(m[2]), m: +m[1], t: 1, nurJahr: false };
  if ((m = s.match(/^(\d{4})$/))) return { j: +m[1], m: 12, t: 31, nurJahr: true };
  return null;
}
/** Datum + n Jahre als JJJJ-MM-TT (nur Jahr: Jahresende – Hinweis kommt dann im Folgejahr) */
const plusJahre = (v, n) => { const d = datumTeile(v); return d && n ? `${d.j + n}-${String(d.m).padStart(2, '0')}-${String(d.t).padStart(2, '0')}` : ''; };

// ---------- Netzteile und Akkus
export const faktor = n => zahl(n.bf || listen().faktor?.[0] || '1,25') || 1;
export function stunden(n) {
  const ah = zahl(n.ah), anz = zahl(n.anz) || 0, ub = nennSpannung(n), ir = zahl(n.ir), ia = zahl(n.ia) || 0;
  const kap = ah * Math.floor(anz / (ub / 12)), h = (kap / faktor(n) - ia * 0.5 / 1000) / (ir / 1000);
  return ir > 0 && isFinite(h) ? Math.max(0, h) : null;
}
/** Lastenheft 16.12.2026 (A2): Überbrückungszeit mit Kennzeichnung. Fehlt der Alarmstrom, ist sie nicht berechenbar – außer auf Wunsch
 *  (Netzteil-Feld richtwert) mit Alarmstrom = 2 × Ruhestrom als Richtwert. → { h: Stunden|null, richtwert, grund? } */
export function ueberbrueckung(n) {
  const ia = String(n?.ia ?? '').trim();
  if (ia !== '' && isFinite(zahl(ia))) return { h: stunden(n), richtwert: false };
  if (n?.richtwert) { const ir = zahl(n.ir); return { h: ir > 0 ? stunden({ ...n, ia: String(2 * ir) }) : null, richtwert: true }; }
  return { h: null, richtwert: false, grund: 'alarmstrom fehlt' };
}
/** Überbrückungszeit als Text: „46,0 h“, „46,0 h – Richtwert (Alarmstrom = 2 × Ruhestrom)“ oder „nicht berechenbar – Alarmstrom fehlt“ */
export function ueberbrueckungText(n) {
  const u = ueberbrueckung(n); if (u.grund) return 'nicht berechenbar – Alarmstrom fehlt';
  if (u.h === null) return 'nicht berechenbar (Akku und Ruhestrom nötig)';
  return u.h.toFixed(1).replace('.', ',') + ' h' + (u.richtwert ? ' – Richtwert (Alarmstrom = 2 × Ruhestrom)' : '');
}
export function tauschAm(einbau) { return plusJahre(einbau, +(hol('vorgaben')?.akkuJahre) || 4); }
/** Hinweise zu Messwerten – Grenzen (die Akkus haben 12 V; bei 24 V zwei in Reihe) */
export function messHinweise(n, lade = true) {   // lade = false: die Ladespannung meldet dort schon plaus.js (plausNetz)
  const f = nennSpannung(n) / 12, h = [], v = k => { const z = zahl(n[k]); return isFinite(z) ? z : null; }, k1 = x => x.toFixed(1).replace('.', ',');
  const ua = v('ua'), t = v('temp'), ir = v('ir'), ia = v('ia');
  const g = ladeGrenzen(n), uaMax = Math.max(14.4 * f, g.bis);
  if (lade && ladeAusserhalb(n)) h.push(`Ladespannung ${n.ul} V ist ungewöhnlich (${g.eigen ? 'laut Hersteller' : 'üblich'} ${k1(g.von)} bis ${k1(g.bis)} V)`);
  if (ua !== null && (ua < 11 * f || ua > uaMax)) h.push(`Akkuspannung ${n.ua} V ist ungewöhnlich (üblich etwa ${k1(11 * f)} bis ${k1(uaMax)} V)`);
  if (t !== null && (t < 0 || t > 40)) h.push(`Temperatur ${n.temp} °C ist ungewöhnlich`);
  if (ir !== null && ia !== null && ia < ir) h.push('Alarmstrom ist kleiner als Ruhestrom');
  const ub = ueberbrueckung(n), st = ub.h; if (st !== null && zahl(n.din) && st < zahl(n.din)) h.push(`Überbrückungszeit ${k1(st)} h unter gefordert ${n.din} h${ub.richtwert ? ' (Richtwert: Alarmstrom = 2 × Ruhestrom)' : ''}`);
  if (akkuFaellig(n, heute())) h.push(`Akkutausch fällig seit ${tauschAm(n.einbau).split('-').reverse().join('.')} (${+(hol('vorgaben')?.akkuJahre) || 4} Jahre)`);
  return h;
}
export const UEBERGABE_STD = ['Inbetriebsetzungsprotokoll liegt vor (DIN 14675-1, 8.3)', 'Abnahmeprotokoll liegt vor, Mängel mit Fristen vermerkt (DIN 14675-1, 9.4)', 'Sachverständigen-Prüfbericht liegt vor (sofern bauordnungsrechtlich gefordert)',
  'Anlagenbeschreibung und Dokumentation übergeben (DIN 14675-1, 9.5, Anhang M)', 'Feuerwehr-Laufkarten vollständig und im Laufkartendepot (DIN 14675-1, 10.2)', 'Meldergruppenverzeichnis und Bestandspläne übergeben', 'Bedienungsanleitungen übergeben',
  'Betriebsbuch übergeben, erste Einträge vorgenommen', 'FSD/FSE in Betrieb, Objektschlüssel hinterlegt', 'Übertragungseinrichtung aufgeschaltet, Störungsweiterleitung an ständig besetzte Stelle',
  'Liste der eingewiesenen Personen an der Erstinformationsstelle hinterlegt', 'Schriftlicher Hinweis auf die Begehungspflicht, Zuständigkeit geklärt', 'Instandhaltungsvertrag angeboten bzw. abgeschlossen'];
/** Vorgaben des Administrators: Firma, Akku-Lebensdauer, Melder-Lebensdauer, Übergabe-Checkliste, Datenumfang */
/** Lastenheft 16.12.2026 (2.2): Vorschläge „Prüfergebnisse“ mit Kategorie (Einstellungen › Kataloge › Prüfregeln) */
export const pruefergebnisse = () => PE_.listeAus(vorgaben().pruefergebnisse);
/** Lebensdauer in der Auslieferung: 8 Jahre für automatische punktförmige Melder mit Rauchsensor (DIN 14675-1, 11.5.3) und für die Sensorik von
 *  Ansaugrauchmeldern (dort nach Herstellerangabe, je Hersteller änderbar). Linienförmige Rauchmelder nennt die Norm dort nicht (Vorgabe 30.12.2026). */
const LEBENSDAUER_STD = ['ORM', 'O/T', 'RAS'];
export function vorgaben() {
  const v = hol('vorgaben') || {};
  return { firma: '', akkuJahre: 4, ohneKomp: 5, lebensdauer: LEBENSDAUER_STD.map(typ => ({ typ, her: '', j: 8 })), uebergabe: UEBERGABE_STD, umfang: 'alles', vorschauTage: 14, registrierung: false, ...v };
}
/** Austauschfrist (Jahre) einer Meldegruppe bzw. eines Melders: Frist der Gruppe, sonst Lebensdauer aus den Vorgaben (Hersteller vor allgemein) */
export function fristVon(g, a, m) {
  if (+g?.frist) return +g.frist;
  const typ = (m?.art || g?.art || '').toUpperCase(), her = String(a?.hersteller || '').toLowerCase(), L = vorgaben().lebensdauer || [];
  const e = L.find(x => x.typ === typ && x.her && x.her.toLowerCase() === her) || L.find(x => x.typ === typ && !x.her);
  return e ? e.j : 0;
}
export const akkuFaellig = (n, stichtag) => { const t = tauschAm(n.einbau); return !!t && t <= stichtag; };
/** Austauschdatum eines Melders aus Melderalter (MM.JJ, Datum, Jahr) und Frist in Jahren; '' wenn unbekannt */
export function melderTausch(alter, frist) { return plusJahre(alter, +frist); }
/** Melder, deren Austausch bis zum Stichtag fällig ist: [{mg, nr:[…], seit}] */
export function melderTauschFaellig(a, stichtag) {
  const out = [];
  for (const g of gruppenVon(a)) {
    const l = (g.melder || []).map(m => [m.nr, melderTausch(m.alter || g.alter, fristVon(g, a, m))]).filter(([, d]) => d && d <= stichtag);
    if (l.length) out.push({ mg: g.mg, nr: l.map(x => x[0]), seit: l.map(x => x[1]).sort()[0] });
  }
  return out;
}

// ---------- Wartungsintervall (seit 1.5.4 statt der vier Quartalshaken; gerechnet wird weiter mit den Soll-Quartalen „soll“)
export const MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** Soll-Quartale aus Intervall (Monate) und Monat der ersten Wartung im Jahr */
export function sollAus(iv, start = 1) {
  const s = [false, false, false, false]; iv = +iv || 0; start = Math.min(12, Math.max(1, +start || 1));
  if (!iv) return s;
  if (iv <= 3) return [true, true, true, true];
  if (iv >= 12) { s[Math.ceil(start / 3) - 1] = true; return s; }
  for (let m = start; m <= 12; m += iv) s[Math.ceil(m / 3) - 1] = true;
  return s;
}
/** Intervall und Startmonat einer Anlage; ohne gespeicherten Startmonat aus den Soll-Quartalen (Bestand vor 1.5.4) */
export function planVon(a) {
  const soll = a.soll || [true, true, true, true], n = soll.filter(Boolean).length, i = +a.intervall;
  if (!n) return { iv: 0, start: 1 };
  const iv = i >= 1 && Math.min(4, Math.max(1, Math.round(12 / i))) === n ? i : Math.round(12 / n);
  const start = +a.start >= 1 && +a.start <= 12 && soll[Math.ceil(+a.start / 3) - 1] ? +a.start : soll.findIndex(Boolean) * 3 + 1;
  return { iv, start };
}
/** true, wenn die Soll-Quartale genau dem Plan entsprechen (sonst unregelmäßiger Bestand, z. B. Q1 und Q2) */
export const planPasst = a => { const p = planVon(a); return JSON.stringify(sollAus(p.iv, p.start)) === JSON.stringify((a.soll || [true, true, true, true]).map(Boolean)); };
export function planText(a) {
  const p = planVon(a), soll = a.soll || [true, true, true, true];
  if (!p.iv) return 'keine Wartung';
  if (!planPasst(a)) return `${soll.filter(Boolean).length}× im Jahr (${soll.map((x, i) => x ? 'Q' + (i + 1) : '').filter(Boolean).join(', ')})`;
  return p.iv === 1 ? '1 Monat' : `${p.iv} Monate`;
}
/** Wartungsmonate eines Jahres (1–12) nach Plan */
export function wartungsMonate(a) {
  const p = planVon(a); if (!p.iv) return [];
  if (!planPasst(a)) return (a.soll || [true, true, true, true]).map((x, i) => x ? i * 3 + 1 : 0).filter(Boolean);
  if (p.iv >= 12) return [p.start];
  const m = []; for (let x = ((p.start - 1) % p.iv) + 1; x <= 12; x += p.iv) m.push(x); return m;
}
/** Felder der Übersicht je Intervall (seit 1.5.5): monatlich 1 · 3 Monate Q1–Q4 · 4 Monate drei Felder · 6 Monate zwei Halbjahre ·
 *  12/24/36 Monate ein Feld; sonst Q1–Q4. q = Soll-Quartal im Feld (0 = alle Quartale, „monatlich“) */
export function felderVon(a) {
  const soll = a.soll || [true, true, true, true], q = soll.map((x, i) => x ? i + 1 : 0).filter(Boolean), p = planVon(a), passt = planPasst(a);
  const vier = () => [1, 2, 3, 4].map(i => ({ t: 'Q' + i, q: i }));
  if (!q.length || !passt) return vier();
  if (p.iv === 1 || p.iv === 2) return [{ t: 'monatlich', q: 0 }];
  if (p.iv >= 12) return [{ t: p.iv >= 24 && p.iv % 12 === 0 ? `${p.iv / 12}-jährlich` : p.iv === 12 ? 'jährlich' : `${p.iv} Monate`, q: q[0] }];
  if (p.iv === 6 && q.length === 2) return [{ t: '1. Halbjahr', q: q[0] }, { t: '2. Halbjahr', q: q[1] }];
  if (p.iv === 4) { const m = wartungsMonate(a); if (m.length === 3) return ['Jan–Apr', 'Mai–Aug', 'Sep–Dez'].map((t, i) => ({ t, q: Math.ceil(m[i] / 3) })); }
  return vier();
}

// ---------- Prüfungen, Quartale, Jahresstand
export const pruefungenVon = aid => listeVon('pruefung', 'anlage', aid, p => p.anlage === aid).sort((a, b) => sortDe(b.datum || b.tage?.[0], a.datum || a.tage?.[0]));
/** abgeschlossen und nicht storniert; eine Prüfung in Revision zählt weiter als durchgeführt (bis zum erneuten Abschluss gilt die bisherige Fassung) */
export const gueltig = p => (p.status === 'abgeschlossen' || (!!p.rev && !p.rev.verwerfen)) && !p.storno;
export const einsatzFertig = e => e.status === 'abgeschlossen' || (!!e.rev && !e.rev.verwerfen);
export const laufende = () => liste('pruefung', p => p.status === 'laufend');
/** Melder, die im Jahr j schon geprüft wurden (in abgeschlossenen Prüfungen): key -> {q, e, datum} */
export function jahresStand(aid, j, ohne) {
  const m = new Map(), a = hol(aid), tausch = new Map();
  for (const g of a?.gruppen || []) for (const x of g.melder || []) if (x.tauschTs) tausch.set(`${g.mg}/${x.nr}`, String(x.tauschTs));
  for (const [k, q] of Object.entries((a?.marken || {})[j] || {})) if (q && +String(tausch.get(k) || '').slice(0, 4) !== +j) m.set(k, { q: +q || q, e: 'ok', datum: '', uebernommen: true });   // übernommene Prüfmarken (Altbestand)
  for (const p of pruefungenVon(aid)) {
    if (!gueltig(p) || p.id === ohne || +p.jahr !== +j) continue;
    for (const [f, g] of Object.entries(p)) {
      if (!f.startsWith('m_') || !g) continue;
      for (const [nr, v] of Object.entries(g)) {
        const k = `${f.slice(2)}/${nr}`, t = tausch.get(k);
        if (t && String(v?.ts || p.datum || '') < t) continue;      // getauschter Melder gilt als ungeprüft: Prüfungen vor dem Tausch zählen nicht (1.7.0)
        if (v && (v.e === 'ok' || v.e === 'mangel' || v.e === 'np') && !m.has(k)) m.set(k, { q: p.quartal || quartalVon(p.datum || p.tage?.[0]) || '', e: v.e, datum: p.datum, art: p.art });
      }
    }
  }
  return m;
}
/** Prüfungsarten, die keine Wartung des Quartals nachweisen (zählen aber im Jahresstand der Melder) */
/** Prüfungen mit dem Arbeitsplatz der Inbetriebnahme (Route #/ibn, Protokoll ibnHtml) */
/** Vorgänge mit der Mechanik der IBN (Entwurf el_*, Übernahme beim Abschluss). Lastenheft 16.12.2026 (1.0): auch die Anlagenänderung */
export const AENDERUNG = 'Anlagenänderung';
export const ibnArt = art => art === 'Inbetriebnahme' || art === 'Meldertausch' || art === AENDERUNG;
export const KEINE_WARTUNG = new Set(['Inbetriebnahme', 'Meldertausch', AENDERUNG]);
/** Quartal nur bei Prüfungsterminen (27.12.2026): Wartung und Inspektion gehören zum Quartal, alle anderen Termine nur zu ihrem Datum. Ohne Art (älterer Bestand) = Wartung */
export const terminMitQuartal = RR.wartungstermin;
/** Anzeige „Q4/2026“ eines Termins; frühere Termine ohne Datum behalten ihr Quartal, sonst wüsste man nicht, wann sie geplant sind */
export const terminQuartal = t => t.quartal && (terminMitQuartal(t.art) || !t.datum) ? `Q${t.quartal}/${t.jahr}` : '';
/** h = heute: Von mehreren Terminen im Quartal (Folgetermine) zählt der nächste, der noch nicht vorbei ist */
export function quartalStatus(a, j, q, h = heute()) {
  const soll = (a.soll || [true, true, true, true])[q - 1];
  const fertig = pruefungenVon(a.id).find(p => gueltig(p) && +p.jahr === +j && +p.quartal === q && !KEINE_WARTUNG.has(p.art))
    || ((a.stand || {})[j] || [])[q - 1]?.match?.(/^\d{4}-\d\d-\d\d|^\d\d\.\d\d\.\d{4}/);
  if (fertig) return { s: 'ok', p: fertig.id ? fertig : null };
  const T = listeVon('termin', 'anlage', a.id, t => AR.arbeitenFuer(t, { anlage: a.id }).some(x => !x.erledigt && terminMitQuartal(x.art) && (+x.jahr === +j && +x.quartal === q || (!x.quartal && jahrVon(t.datum) === +j && quartalVon(t.datum) === q)))).sort((x, y) => sortDe(x.datum, y.datum)), t = T.find(x => letzterTag(x) >= h) || T[0];
  if (t) return { s: 'plan', t };
  if (pruefungenVon(a.id).some(p => p.status === 'laufend' && +p.jahr === +j && +p.quartal === q)) return { s: 'plan', laeuft: true };
  if (soll && +a.intervall > 12 && (a.soll || []).filter(Boolean).length === 1) {   // seltener als jährlich (z. B. alle 24 Monate): nicht fällig, solange die letzte Wartung jung genug ist
    const letzte = pruefungenVon(a.id).filter(p => gueltig(p) && !KEINE_WARTUNG.has(p.art) && +p.jahr < +j).map(p => +p.jahr).sort((x, y) => y - x)[0];
    if (letzte && +j - letzte < Math.round(+a.intervall / 12)) return { s: '-', hinweis: `nächste Wartung ${letzte + Math.round(+a.intervall / 12)} (alle ${a.intervall} Monate)` };
  }
  return soll ? { s: 'offen' } : { s: '-' };
}
/** Fälligkeit (seit 1.5.5, Variante A): je nicht durchgeführte Soll-Wartung im Vorjahr, laufenden und nächsten Jahr gilt der geplante
 *  Termin, sonst der 1. des Wartungsmonats. Überfällig: Termin vor heute bzw. Wartungsmonat vorbei. → { ueber: [Daten], naechste: Datum|null } */
export function faelligVon(a, h = heute()) {
  const y = +h.slice(0, 4), ueber = []; let naechste = null;
  const monate = wartungsMonate(a), pad = n => String(n).padStart(2, '0');
  for (const j of [y - 1, y, y + 1]) {
    const status = {};
    for (const m of monate) {
      const q = Math.ceil(m / 3), st = status[q] ??= quartalStatus(a, j, q, h);
      if (st.s === 'ok' || st.s === '-') continue;
      if (st.t?.datum && status['t' + q]) continue;            // ein Termin gilt für das ganze Quartal
      const ende = `${j}-${pad(m)}-${pad(new Date(j, m, 0).getDate())}`;
      let d = `${j}-${pad(m)}-01`, vorbei = ende < h;
      if (st.t?.datum) { status['t' + q] = 1; vorbei = letzterTag(st.t) < h; d = vorbei || st.t.datum > h ? st.t.datum : h; }      // läuft gerade: heute
      if (vorbei) { if (j >= y - 1) ueber.push(d); }
      else if (!naechste || d < naechste) naechste = d;
    }
  }
  return { ueber, naechste };
}
/** fällig innerhalb von n Tagen ab heute (Überfällige nicht mitgezählt) */
export const faelligIn = (f, h, n) => { if (!f.naechste) return false; const g = new Date(h + 'T12:00:00'); g.setDate(g.getDate() + n); return f.naechste <= g.toISOString().slice(0, 10); };
/** offen = weder abgestellt noch als Fehleingabe gelöscht (gelöschte bleiben mit Vermerk im Verlauf) */
/** Status eines doppelten Mangels aus zwei Abschlüssen derselben Prüfung (P4, = DOPPELT in server.py): erledigt, nicht offen */
export const MANGEL_DOPPELT = 'erledigt (doppelt)';
export const istOffen = m => m.status !== 'behoben' && m.status !== 'geloescht' && m.status !== MANGEL_DOPPELT;
/** in Mängellisten einer Prüfung bzw. Phase zu zeigen: alle außer gelöschten und doppelten (P4.4) */
export const mangelSichtbar = m => m.status !== 'geloescht' && m.status !== MANGEL_DOPPELT;
export function mangelStatusHtml(m, lang = false) {
  if (m.status === MANGEL_DOPPELT) return '<span class="marke grau">doppelt (erledigt)</span>';
  if (m.status === 'behoben') return `<span class="marke gruen">abgestellt ${(m.behoben?.datum || '').split('-').reverse().join('.')}</span>${lang ? `<br><small class="mut">${escz(m.behoben?.von || '')} ${escz(m.behoben?.bem || '')}</small>` : ''}`;
  if (m.status === 'geloescht') return `<span class="marke grau">gelöscht ${(m.geloescht?.datum || '').split('-').reverse().join('.')}</span>${lang ? `<br><small class="mut">${escz(m.geloescht?.von || '')} ${escz(m.geloescht?.grund || '')}</small>` : ''}`;
  return '<span class="marke rot">offen</span>';
}
export const offeneMaengel = aid => listeVon('mangel', 'anlage', aid, m => m.anlage === aid && istOffen(m)).sort((a, b) => sortDe(a.datum, b.datum));
export function mangelOrt(m) {
  const b = m.bezug || {};
  if (b.typ === 'melder') return `MG ${b.mg} / Melder ${b.nr ?? '?'}`;
  if (b.typ === 'gruppe') return `MG ${b.mg}`;
  if (b.label) return b.label;
  return 'Anlage';
}
let TECHNIKER = [];
export const technikerSetzen = l => { TECHNIKER = Array.isArray(l) ? l : []; };
/** Aktive Konten aus dem Techniker-Cache für PE.meineNamen (P1.7); null, solange keiner geladen ist – dann gilt die Regel am Server. */
export const technikerKonten = () => TECHNIKER.length ? TECHNIKER : null;
/** Auswahl der Techniker: Konten (`konto` = Kennung) und aktive Personen ohne Konto in der Liste (`person` = Kennung); gleicher Namensschlüssel nur einmal, das Konto gewinnt. */
export function technikerListe() {
  const l = TECHNIKER.map(t => ({ name: t.name, kuerzel: t.kuerzel || '', konto: t.id })), s = new Set(l.map(t => PE.schluessel(t.name))), kontoIds = new Set(TECHNIKER.map(t => t.id));
  const ps = liste('person', p => p.aktiv !== false && !p.zusammengefuehrt).sort((a, b) => sortDe(a.name, b.name));
  for (const p of ps) {
    const k = PE.schluessel(p.name);
    if (!k || s.has(k) || (p.konto && kontoIds.has(p.konto))) continue;
    s.add(k); l.push({ name: String(p.name).trim(), kuerzel: p.kuerzel || '', person: p.id });
  }
  return l;
}
export const techniker = () => technikerListe().map(t => t.name);
export const NICHTS = /^(-+|–|nein|nichts|keine?( neuen?)?( mängel)?|ohne befund|o\.?\s?b\.?|i\.?\s?o\.?|ok|in ordnung|entfällt)[\s.!]*$/i;

// Aufträge: offen, solange der letzte Stand der Liste (Abgeschlossen) nicht erreicht und der Auftrag nicht archiviert ist
/** Lastenheft 16.12.2026 (1.0a): Kennung des echten Auftrags eines Vorgangs; ein interner Auftrag zählt wie „ohne Auftrag“ (Quellen sind dann die Vorgänge der Anlage) */
export const echterAuftrag = v => { const au = v?.auftrag && hol(v.auftrag); return au && !au.intern ? au.id : ''; };
export const auftragFertig = x => x.archiv || x.status === listen().auftragstatus.at(-1) || klein(x.status) === 'abgeschlossen';
/** offene echte Aufträge; interne Aufträge (zu Einsätzen ohne Auftrag) zählen hier nicht */
export const offeneAuftraege = aid => { const f = x => (!aid || auftragHat(x, aid)) && !x.intern && !auftragFertig(x); return aid ? listeVon('auftrag', 'anlage', aid, f) : liste('auftrag', f); };
/** Anlagen eines Auftrags (seit 1.7.0 mehrere; anlage bleibt die erste) */
/** Was der Abschluss einer Wartung/Inspektion am Termin erledigt: offene Prüfungen dieser Anlage im Quartal – ohne Arbeiten eines Auftrags und ohne Serientermine (1.9.0) */
export const quartalsArbeiten = (t, aid, jahr, quartal) => (t.serie ? [] : AR.arbeitenFuer(t, { anlage: aid }).filter(a => !a.erledigt && !a.auftrag && terminMitQuartal(a.art) && +a.jahr === +jahr && +a.quartal === +quartal));
export const quartalsTermine = (aid, jahr, quartal) => listeVon('termin', 'anlage', aid, t => quartalsArbeiten(t, aid, jahr, quartal).length > 0);
/** Anlagen eines Auftrags für phasenDesAuftrags: Kennung (Anlagennummer, sonst Name) je Anlage */
export const anlagenKennung = auId => ({ ids: auftragAnlagen(hol(auId)), name: id => hol(id)?.anr || (hol(id) ? anlageTitel(hol(id), true) : 'Anlage nicht verfügbar') });
/** Gliedert der Auftrag nach Anlagen? Eigene und solche, an denen Vorgänge des Auftrags hängen */
export const mehrereAnlagen = (au, V) => new Set([...auftragAnlagen(au), ...V.map(v => v.anlage)].filter(Boolean)).size > 1;
export const auftragAnlagen = au => au?.anlagen?.length ? [...au.anlagen] : au?.anlage ? [au.anlage] : [];
export const auftragHat = (au, aid) => auftragAnlagen(au).includes(aid);
/** Vorgänge, die mit einem Auftrag verknüpft sind (Prüfungen wie IBN/Meldertausch und Einsätze), nach Datum */
export const verknuepft = auftragId => [...liste('pruefung', p => p.auftrag === auftragId).map(p => ({ typ: 'pruefung', anlage: p.anlage, art: p.art, id: p.id, status: p.status, datum: p.datum || p.tage?.[0] || '' })),
  ...liste('einsatz', e => e.auftrag === auftragId).map(e => ({ typ: 'einsatz', anlage: e.anlage, art: e.art, id: e.id, status: e.status, datum: e.datum || '' }))].sort((x, y) => sortDe(x.datum, y.datum));
/** Positionen mit fester Kennung pid (fehlende werden beim Lesen als 'p' + Index ergänzt und beim Speichern vergeben) */
export const positionen = au => (au?.positionen || []).map((p, i) => p.pid ? p : { ...p, pid: 'p' + i });
/** Positionen als Text; Eventualpositionen (EP) zählen erst, wenn sie beauftragt sind */
export const posFest = au => positionen(au).filter(p => !p.ep || p.ep_ok);
export const posEp = au => positionen(au).filter(p => p.ep && !p.ep_ok);

// Steuergruppen mit mehreren Einheiten: Ortstexte je Einheit, Ergebnis je Einheit, Gesamtergebnis = schlechtestes
export const steuerEinheiten = s => { const n = Math.min(Math.max(parseInt(s.anz, 10) || 1, 1), 200), orte = String(s.orte || '').split(/\r?\n/); return Array.from({ length: n }, (_, i) => ({ n: i + 1, ort: (orte[i] || '').trim() })); };
export function steuerGesamt(s, e = {}) {
  const E = steuerEinheiten(s); if (E.length < 2) return e.e || '';
  const w = E.map(x => e.einheiten?.[x.n] || ''); const m = w.find(v => KAT.mangelstatus.includes(v));
  if (m) return m; if (w.some(v => !v)) return ''; return w.find(v => v !== 'Geprüft') || w[0];
}
/** Datum der letzten vollständig geprüften funktionalen Kette einer Steuergruppe (aus abgeschlossenen Prüfungen) */
export const ketteZuletzt = (aid, sid, ohne) => pruefungenVon(aid).filter(p => gueltig(p) && p.id !== ohne && p.steuer?.[sid]?.kette).map(p => p.datum || p.tage?.[0]).sort().at(-1) || '';

/** Referenz- und Vorwerte eines Netzteils für die Wartung: Inbetriebnahme (n.ref) und letzte abgeschlossene Wartung */
export function netzVergleich(a, n, ohne) {
  const vor = pruefungenVon(a.id).find(p => gueltig(p) && p.id !== ohne && p.art !== 'Inbetriebnahme' && p.netz?.[n.id] && ['ul', 'ua', 'ir', 'ia'].some(k => String(p.netz[n.id][k] ?? '').trim()));
  return { ref: n.ref || null, vor: vor ? { ...vor.netz[n.id], datum: vor.datum || vor.tage?.[0] } : null };
}
/** Hinweis, wenn der Ruhestrom mehr als 20 % von der Referenz abweicht (deutet auf geänderte Last oder Fehler) */
export function netzAbweichung(n, w) {
  const r = zahl(n.ref?.ir), x = zahl(w.ir); if (!(r > 0) || !isFinite(x)) return '';
  const d = (x - r) / r; return Math.abs(d) > 0.2 ? `Ruhestrom weicht um ${Math.round(d * 100)} % vom Referenzwert der Inbetriebnahme (${n.ref.ir} mA) ab` : '';
}

/** Aufbewahrung: Prüf- und Einsatzprotokolle 10 Jahre; liefert das Datum, ab dem die Anlage gelöscht werden darf ('' = sofort) */
export function aufbewahrtBis(aid, jahre = 10) {
  const d = [...liste('pruefung', p => p.anlage === aid && gueltig(p)).map(p => p.datum || p.tage?.[0]), ...liste('einsatz', e => e.anlage === aid && einsatzFertig(e) && !e.storno).map(e => e.datum)].filter(Boolean).sort().at(-1);
  if (!d) return ''; const bis = `${+d.slice(0, 4) + jahre}${d.slice(4, 10)}`; return bis > heute() ? bis : '';
}

export const MANGELQUELLEN = ['Eigene Prüfung', 'Sachverständigenprüfung', 'Betreiber', 'Feuerwehr / Behörde', 'Versicherer', 'Sonstiges'];
