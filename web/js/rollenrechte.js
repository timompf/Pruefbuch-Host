// BMA Servicebuch – Rollen und Vorgaben je Rolle (20.12.2026); Imports nur aus den reinen Modulen zuweisung.js und arbeiten.js.
// Gleiche Werte wie server.py (ROLLEN, STUFE, VORGAENGE, TAETIGKEITEN, ROLLEN_VORGABE, STAMM_RECHTE, STAMM_ANLAGE, STAMM_FREI, DOK_RECHTE, ABMELDEN_MIN); tests/rollenrechte_test.mjs vergleicht beide.
import { alle } from './zuweisung.js';
import { auftraegeVon } from './arbeiten.js';

/** Rollen in der Reihenfolge der Auswahl. Der Monteur steht auf der Stufe des Technikers; was er tun darf, bestimmen die Vorgaben der Rolle. */
export const ROLLEN = ['Benutzer', 'Monteur', 'Techniker', 'Projektleiter', 'Administrator'];
export const STUFE = { Benutzer: 0, Monteur: 1, Techniker: 1, Projektleiter: 2, Administrator: 3 };
export const stufeVon = rolle => STUFE[rolle] ?? -1;
/** Rollen, deren Vorgaben der Administrator einstellt (Benutzer liest nur, Administrator darf alles) */
export const ROLLEN_EINSTELLBAR = ['Monteur', 'Techniker', 'Projektleiter'];

export const STAMM_RECHTE = { kunde: 'Kundendaten anlegen und ändern', objekt: 'Objektdaten anlegen und ändern', anlage: 'Anlagendaten anlegen und ändern' };
/** Stammdaten-Recht ohne eigene Datensatzart (21.12.2026): Änderungen vorschlagen, die jemand mit dem Recht für die Art bestätigt */
export const STAMM_ZUSATZ = { vorschlag: 'Änderungen an Kunden-, Objekt- und Anlagendaten vorschlagen' };
const stammOk = t => t in STAMM_RECHTE || t in STAMM_ZUSATZ;
/** Vorgänge mit Startrecht (23.12.2026): je Rolle und Konto „selbst“, „nur zugewiesen“ oder „nein“ (startStand) */
export const VORGAENGE = { wartung: 'Wartung', inspektion: 'Inspektion', meldertausch: 'Meldertausch', inbetriebnahme: 'Inbetriebnahme', stoerung: 'Störungseinsatz',
  instandsetzung: 'Instandsetzung', aenderung: 'Anlagenänderung (technische Daten)', abnahme: 'Begleitung Sachverständigenabnahme', aufschaltung: 'Aufschaltung (Feuerwehr, NSL)', uebergabe: 'Übergabe und Unterweisung' };
/** Alle Tätigkeiten mit Namen: die Vorgänge und was sonst freigegeben wird */
export const TAETIGKEITEN = { ...VORGAENGE, revision: 'Protokolle nachträglich bearbeiten (Revision)', maengel: 'Mängel abstellen', auftraege: 'Aufträge anlegen und ändern', mail: 'Dokumente per E-Mail versenden' };
export const ALLE_TAETIG = Object.keys(TAETIGKEITEN);
/** Dokument-Rechte (Lastenheft 16.12.2026, 2.6 E); seit 21.12.2026 auch als Vorgabe der Rolle einstellbar */
export const DOK_RECHT_NAMEN = { dok_bearbeiten: 'Dokumente bearbeiten und erstellen', dok_unterschreiben: 'als Errichter unterschreiben', dok_kunde: 'Kunden unterschreiben lassen', dok_siegel: 'Siegel aufheben bzw. Revision anlegen', dok_loeschen: 'Dokumente löschen' };
/** Mindeststufe der Rolle je Dokument-Recht (Auslieferungsstand der Vorgaben) */
export const DOK_RECHTE = { dok_bearbeiten: 1, dok_unterschreiben: 1, dok_kunde: 1, dok_siegel: 2, dok_loeschen: 2 };
const dokAb = st => Object.keys(DOK_RECHTE).filter(k => st >= DOK_RECHTE[k]);
/** Verwaltungsrechte (21.12.2026), bis dahin fest ab Projektleiter: Datensätze löschen, Kundenimport und Klärung, Wiki bearbeiten, Kopplungen freigeben */
export const VERW_RECHTE = { loeschen: 'Kunden, Objekte, Anlagen und Prüfungen löschen', import: 'Kundenliste importieren und Klärungsliste bearbeiten', wiki: 'Wiki-Artikel anlegen, ändern und löschen', kopplung: 'Kopplungsanfragen von Geräten freigeben',
  // weitere Verwaltungsrechte (21.12.2026, Runde 3)
  kataloge: 'Auswahllisten, Anlagentypen, Fristen, Checklisten und Import-Begriffe pflegen', dateien: 'alle Fotos, Dateien, Pläne, Mängel und Ereignisse löschen',
  personen: 'Technikerliste pflegen (anlegen, ändern, zusammenführen)', geraete: 'Geräte koppeln und gekoppelte Geräte verwalten', sicherung: 'Datensicherung, Export und Import eines anderen Servicebuchs',
  buchen: 'an allen Aufträgen Stunden und Material buchen', notdienst: 'Notdienst vergeben, übliche Dauer und Arbeitszeiten einstellen',
  protokoll: 'Serverprotokoll ansehen' };
/** Auslieferungsstand der Verwaltungsrechte des Projektleiters: was vorher ab Projektleiter ging (Kataloge, Geräte, Sicherung waren dem Administrator vorbehalten) */
const VERW_PL = ['loeschen', 'import', 'wiki', 'kopplung', 'dateien', 'personen', 'buchen', 'notdienst'];
/** Termine planen (21.12.2026): alle Termine, nur eigene (als Techniker eingetragen oder zum eigenen Auftrag) oder keine; sehen dürfen alle */
export const TERMINE = { alle: 'alle Termine planen', eigene: 'nur eigene Termine planen', keine: 'keine Termine planen' };
/** Inbetriebnahme abschließen (30.12.2026): selbst oder als Anfrage an den Projektleiter; ab Projektleiter immer selbst */
export const ABSCHLUSS = { selbst: 'Inbetriebnahme selbst abschließen', anfrage: 'Abschluss der Inbetriebnahme beim Projektleiter anfragen' };
/** Eigene Fotos löschen: Stunden nach dem Hochladen (0 = nie); wer das Recht „dateien“ hat, löscht jederzeit alle */
export const FOTOFRIST_STD = [0, 1, 4, 24, 72, 168];
export const FOTOFRIST_VORGABE = 24;
export const fotofristText = h => !h ? 'nie' : h < 24 ? `${h} Stunde${h === 1 ? '' : 'n'}` : h === 24 ? '1 Tag' : `${h / 24} Tage`;
const fotoOk = h => Number.isInteger(h) && FOTOFRIST_STD.includes(h);
/** Im laufenden Auftrag Anhänge und Dokumente löschen (30.12.2026); ohne Wert: alle mit dem Recht „dateien“, sonst eigene */
export const ANHAENGE = { alle: 'alle', eigene: 'eigene, andere auf Antrag', keine: 'nichts' };
/** Sperrfrist je Rolle bzw. Konto (Tage ohne Kontakt zum Server; 0 = unbegrenzt); ohne Wert gilt die allgemeine Vorgabe bzw. die des Geräts */
export const SPERRFRIST_TAGE = [0, 1, 3, 7, 14, 30, 60, 90];
const sperrOk = t => Number.isInteger(t) && SPERRFRIST_TAGE.includes(t);
/** Vorgaben ohne Einstellung des Administrators */
export const ROLLEN_VORGABE = {
  Benutzer: { taetig: ['mail'], selbst: [], stamm: [], dok: [], verw: [], termine: 'keine', abschluss: 'anfrage' },
  Monteur: { taetig: ['wartung', 'inspektion', 'meldertausch', 'stoerung', 'instandsetzung', 'maengel', 'mail'], selbst: ['wartung', 'inspektion'], stamm: ['vorschlag'], dok: dokAb(1), verw: [], termine: 'eigene', abschluss: 'anfrage' },
  Techniker: { taetig: ALLE_TAETIG.filter(t => t !== 'auftraege'), selbst: ['wartung', 'inspektion', 'meldertausch', 'stoerung', 'aenderung'], stamm: [...Object.keys(STAMM_RECHTE), 'vorschlag'], dok: dokAb(1), verw: [], termine: 'eigene', abschluss: 'selbst' },
  Projektleiter: { taetig: [...ALLE_TAETIG], selbst: Object.keys(VORGAENGE), stamm: [...Object.keys(STAMM_RECHTE), 'vorschlag'], dok: dokAb(2), verw: [...VERW_PL], termine: 'alle', abschluss: 'selbst' },
};
/** Automatisch abmelden (21.12.2026): wählbare Minuten ohne Eingabe; 0 = keine Vorgabe bzw. nie */
export const ABMELDEN_MIN = [0, 5, 15, 30, 60, 120, 240, 480];
export const abmeldenText = m => !m ? 'nie' : m < 60 ? `${m} Minuten` : m === 60 ? '1 Stunde' : `${m / 60} Stunden`;
const abmeldenOk = m => Number.isInteger(m) && ABMELDEN_MIN.includes(m);
/** Anlagendaten im Sinn des Stammdaten-Rechts (Anlage bearbeiten, Vertragskunde, Objekt der Anlage); die Technik bleibt frei */
export const STAMM_ANLAGE = ['typ', 'bez', 'name', 'anr', 'vertrag', 'zeit', 'techniker', 'hersteller', 'modell', 'standort', 'intervall', 'start', 'soll',
  'kunde', 'objekt', 'ehemalig', 'zbem', 'ue', 'notstrom', 'profil', 'notiz'];
export const STAMM_FREI = { kunde: ['ausgeblendet'], objekt: ['tab'] };

/** Listen von vor dem 23.12.2026 kennen Störung, Meldertausch und Anlagenänderung nicht: sie folgen den Tätigkeiten, unter denen sie bis dahin liefen
 *  („einsaetze“: Rechte aus Version 1.3) – wie taetig_ergaenzen in server.py */
export function taetigErgaenzen(tl) {
  const hat = (...t) => t.some(x => tl.includes(x)), out = [...tl], dazu = (t, ja) => { if (ja && !out.includes(t)) out.push(t); };
  dazu('stoerung', hat('instandsetzung', 'einsaetze'));
  dazu('meldertausch', hat('wartung', 'inbetriebnahme', 'instandsetzung', 'einsaetze'));
  dazu('aenderung', hat('wartung'));
  return out;
}
/** Stand der Listen mit Startrechten: 4 = kennt „Aufschaltung“ (29.12.2026). Rolle: Feld tv, Konto: taetigV */
export const TAETIG_V = 4;
/** Ältere Listen kennen die Aufschaltung nicht: sie folgt der Sachverständigenabnahme (in taetig und in selbst) – wie mit_aufschaltung in server.py */
export const mitAufschaltung = L => L.includes('abnahme') && !L.includes('aufschaltung') ? [...L, 'aufschaltung'] : L;
/** Vorgabe der Rolle {taetig, selbst, stamm, dok, abmelden}: eingestellt (Einstellung „rollenrechte“, je Rolle ein Feld), sonst ROLLEN_VORGABE.
 *  abmelden: Minuten ohne Eingabe bis zum automatischen Abmelden, 0 = keine Vorgabe (gilt auch für Benutzer und Administrator). */
export function vorgabe(rolle, einstellung = null) {
  const adm = stufeVon(rolle) >= 3, v = ROLLEN_VORGABE[rolle] || { taetig: [], selbst: [], stamm: [], dok: adm ? Object.keys(DOK_RECHTE) : [], verw: adm ? Object.keys(VERW_RECHTE) : [], termine: adm ? 'alle' : 'keine', abschluss: adm ? 'selbst' : 'anfrage' }, e = einstellung?.[rolle];
  const eigen = Array.isArray(e?.selbst), neu = L => e.tv >= TAETIG_V ? L : mitAufschaltung(L), taetig = Array.isArray(e?.taetig) ? neu(eigen ? e.taetig : taetigErgaenzen(e.taetig)).filter(t => ALLE_TAETIG.includes(t)) : [...v.taetig];
  return {
    taetig,
    selbst: (eigen ? neu(e.selbst) : v.selbst).filter(t => t in VORGAENGE && taetig.includes(t)),
    stamm: Array.isArray(e?.stamm) ? e.stamm.filter(stammOk) : [...v.stamm],
    dok: Array.isArray(e?.dok) ? e.dok.filter(t => t in DOK_RECHTE) : [...v.dok],
    abmelden: abmeldenOk(e?.abmelden) ? e.abmelden : 0,
    verw: Array.isArray(e?.verw) ? e.verw.filter(t => t in VERW_RECHTE) : [...v.verw],
    sperrfrist: sperrOk(e?.sperrfrist) ? e.sperrfrist : null,
    termine: e?.termine in TERMINE ? e.termine : v.termine,
    fotofrist: fotoOk(e?.fotofrist) ? e.fotofrist : FOTOFRIST_VORGABE,
    anhaenge: e?.anhaenge in ANHAENGE ? e.anhaenge : '',
    abschluss: stufeVon(rolle) < 2 && e?.abschluss in ABSCHLUSS ? e.abschluss : v.abschluss,
  };
}
/** Gespeicherte Liste je Hersteller bzw. Fabrikat auf dem heutigen Stand (für den Rechte-Dialog) */
export const taetigHerListe = (tl, v) => v >= TAETIG_V ? tl : mitAufschaltung(v >= 3 ? tl : taetigErgaenzen(tl));
/** Tätigkeiten des Kontos: eigene Liste (rechte.taetig, je Hersteller bzw. Fabrikat rechte.taetigHer) vor der Vorgabe der Rolle – wie taetig_liste in server.py */
export function taetigListe(ich, einstellung = null, anlage = null) {
  const rc = ich?.rechte || {}, klein = x => String(x || '').trim().toLowerCase(); let tl = rc.taetig;
  if (rc.taetigHer && anlage) {
    const h = klein(anlage.hersteller), m = klein(anlage.modell), K = Object.fromEntries(Object.entries(rc.taetigHer).map(([k, v]) => [klein(k), v]));
    if (h && m && Array.isArray(K[h + '|' + m])) tl = K[h + '|' + m]; else if (h && Array.isArray(K[h])) tl = K[h];
  }
  if (!Array.isArray(tl)) return vorgabe(ich?.rolle, einstellung).taetig;
  if (rc.taetigV >= TAETIG_V) return tl;
  if (rc.taetigV === 3) return mitAufschaltung(tl);
  const L = mitAufschaltung(taetigErgaenzen(tl));
  if (rc.taetigV) return L;
  // Rechte aus Version 1.3: „Einsätze“ deckte alle Einsatzarten ab, Revision und Mail gab es noch nicht
  if (tl.includes('einsaetze')) L.push('instandsetzung', 'abnahme', 'aufschaltung', 'uebergabe');
  if (tl.includes('wartung') || tl.includes('einsaetze')) L.push('revision');
  return [...new Set([...L, 'mail'])];
}
/** Was das Konto ohne Zuweisung beginnt: eigene Liste (rechte.selbst), sonst Vorgabe der Rolle */
export const selbstListe = (ich, einstellung = null) => Array.isArray(ich?.rechte?.selbst) ? (ich.rechte.taetigV >= TAETIG_V ? ich.rechte.selbst : mitAufschaltung(ich.rechte.selbst)) : vorgabe(ich?.rolle, einstellung).selbst;
/** Startrecht für einen Vorgang (VORGAENGE): 'selbst' | 'zugewiesen' | '' (nein) – wie start_stand in server.py */
export function startStand(ich, v, einstellung = null, anlage = null) {
  if (stufeVon(ich?.rolle) >= 3) return 'selbst';
  if (stufeVon(ich?.rolle) < 1 || !taetigListe(ich, einstellung, anlage).includes(v)) return '';
  return selbstListe(ich, einstellung).includes(v) ? 'selbst' : 'zugewiesen';
}
/** Dokument-Recht ohne Ersteller-Ausnahme: Administrator immer; eigene Liste des Kontos (rechte.dok) vor der Vorgabe der Rolle – wie darf_dok in server.py */
export function darfDok(ich, recht, einstellung = null) {
  if (stufeVon(ich?.rolle) >= 3) return true;
  const L = ich?.rechte?.dok;
  return (Array.isArray(L) ? L : vorgabe(ich?.rolle, einstellung).dok).includes(recht);
}
/** Verwaltungsrecht (VERW_RECHTE): Administrator immer, Benutzer nie; eigene Liste des Kontos (rechte.verw) vor der Vorgabe der Rolle – wie darf_verw in server.py */
export function darfVerw(ich, recht, einstellung = null) {
  if (stufeVon(ich?.rolle) >= 3) return true;
  if (stufeVon(ich?.rolle) < 1) return false;
  const L = ich?.rechte?.verw;
  return (Array.isArray(L) ? L : vorgabe(ich?.rolle, einstellung).verw).includes(recht);
}
/** Sperrfrist des Kontos in Tagen (Konto vor Rolle) oder null = allgemeine Vorgabe */
export function sperrfrist(ich, einstellung = null) {
  const k = ich?.rechte?.sperrfrist;
  return sperrOk(k) ? k : vorgabe(ich?.rolle, einstellung).sperrfrist;
}
/** Termine planen: 'alle' | 'eigene' | 'keine' (Konto vor Rolle; Administrator immer alle, Benutzer keine) – wie termine_recht in server.py */
export function termineRecht(ich, einstellung = null) {
  if (stufeVon(ich?.rolle) >= 3) return 'alle';
  if (stufeVon(ich?.rolle) < 1) return 'keine';
  const k = ich?.rechte?.termine;
  return k in TERMINE ? k : vorgabe(ich?.rolle, einstellung).termine;
}
/** Inbetriebnahme abschließen: 'selbst' | 'anfrage' (Konto vor Rolle; ab Projektleiter immer selbst) – wie abschluss_recht in server.py */
export function abschlussRecht(ich, einstellung = null) {
  if (stufeVon(ich?.rolle) >= 2) return 'selbst';
  const k = ich?.rechte?.abschluss;
  return k in ABSCHLUSS ? k : vorgabe(ich?.rolle, einstellung).abschluss;
}
/** Stunden, in denen ein Konto eigene Fotos selbst löschen darf (Konto vor Rolle; 0 = nie) – wie fotofrist in server.py */
export function fotofrist(ich, einstellung = null) {
  const k = ich?.rechte?.fotofrist;
  return fotoOk(k) ? k : vorgabe(ich?.rolle, einstellung).fotofrist;
}
/** Im laufenden Auftrag löschen: 'alle' | 'eigene' | 'keine' (Konto vor Rolle; ohne Wert alle mit dem Recht „dateien“, bei Dokumenten auch mit „Dokumente löschen“) – wie anhaenge_recht in server.py */
export function anhaengeRecht(ich, einstellung = null, dok = false) {
  if (stufeVon(ich?.rolle) >= 3) return 'alle';
  if (stufeVon(ich?.rolle) < 1) return 'keine';
  const k = ich?.rechte?.anhaenge;
  return k in ANHAENGE ? k : vorgabe(ich?.rolle, einstellung).anhaenge || (darfVerw(ich, 'dateien', einstellung) || dok && darfDok(ich, 'dok_loeschen', einstellung) ? 'alle' : 'eigene');
}
/** Namen eines Felds (Text mit Kommas oder Liste) als Schlüssel; schl = Schlüsselfunktion (personen.js bzw. stamm.py) */
export const namenVon = (v, schl) => [].concat(v ?? []).flatMap(x => String(x ?? '').split(',')).map(x => schl(x.trim())).filter(Boolean);
/** Zuständig für einen Auftrag (21.12.2026): als Projektleiter oder Techniker des Auftrags eingetragen, einer seiner Anlagen zugewiesen, hauptzuständig (29.12.2026) oder Techniker einer seiner Phasen.
 *  meine = Namensschlüssel des Kontos (Name und Schreibweisen), phasen = Einsätze und Prüfungen mit auftrag = au.id – wie auftrag_zustaendig in server.py */
export function zustaendig(au, phasen, meine, schl) {
  if (!au) return false;
  const M = new Set(meine), trifft = v => namenVon(v, schl).some(n => M.has(n));
  return trifft(au.projektleiter) || trifft(alle(au)) || (phasen || []).some(p => trifft(p.techniker));
}
/** Vorgang zugewiesen? Zuständig für den Auftrag; ein interner Auftrag entsteht mit dem Vorgang selbst und zählt nur, wenn dort schon ein anderer eigener
 *  Vorgang liegt (Folgeschritt). ausser = Kennung des Vorgangs, um den es geht – wie vorgang_zugewiesen in server.py */
export function zugewiesen(au, phasen, meine, schl, ausser = '') {
  const P = (phasen || []).filter(p => !ausser || p.id !== ausser);
  return !!au && zustaendig(au.intern ? {} : au, P, meine, schl);
}
/** Terminart einer Wartung oder Inspektion, auch mit eigenem Zusatz („Wartung BMA“). Ohne Art (älterer Bestand) = Wartung – wie wartungstermin in server.py */
export const wartungstermin = art => !art || /^(wartung|inspektion)(?![a-zäöüß])/i.test(String(art).trim());
/** Wartung oder Inspektion über den Kalender zugewiesen: offener Wartungs- oder Inspektionstermin der Anlage, in dem das Konto steht */
export function terminZugewiesen(termine, meine, schl) {
  const M = new Set(meine);
  return (termine || []).some(t => !t.erledigt && wartungstermin(t.art) && namenVon(t.techniker, schl).some(n => M.has(n)));
}
/** Darf das Konto diesen Termin anlegen bzw. ändern? recht = termineRecht; eigener Termin: als Techniker eingetragen oder mit einem Auftrag verknüpft, für den das Konto zuständig ist */
export function terminErlaubt(recht, t, meine, schl, zustAuftrag = () => false) {
  if (recht === 'alle') return true;
  if (recht !== 'eigene' || !t) return false;
  const M = new Set(meine);
  return namenVon(t.techniker, schl).some(n => M.has(n)) || auftraegeVon(t).some(zustAuftrag);
}
/** Vorgabe des Administrators zum automatischen Abmelden für ein Konto (Minuten, 0 = keine): eigener Wert des Kontos (rechte.abmelden,
 *  auch 0 = „ohne Vorgabe“) geht vor der Vorgabe der Rolle. */
export function abmeldenVorgabe(ich, einstellung = null) {
  const k = ich?.rechte?.abmelden;
  return abmeldenOk(k) ? k : vorgabe(ich?.rolle, einstellung).abmelden;
}
/** Wirksame Minuten bis zum automatischen Abmelden: Die Vorgabe des Administrators ist eine Obergrenze; das Gerät darf früher abmelden, nicht später.
 *  geraet = Wahl auf dem Gerät (Minuten, 0 = nie). Ergebnis { min, vorgabe, geraet } */
export function abmeldenWirksam(ich, einstellung = null, geraet = 0) {
  const v = abmeldenVorgabe(ich, einstellung), g = Number.isFinite(+geraet) && +geraet > 0 ? +geraet : 0;
  return { min: v && g ? Math.min(v, g) : v || g, vorgabe: v, geraet: g };
}
/** Ändern ohne eigenes Recht, aber mit „vorschlagen“: die Änderung wird ein Vorschlag (21.12.2026) */
export const nurVorschlag = (ich, art, einstellung = null) => !darfStamm(ich, art, einstellung) && darfStamm(ich, 'vorschlag', einstellung);
/** Stammdaten der Art (kunde, objekt, anlage) anlegen und ändern? Administrator immer; eigene Liste des Kontos (rechte.stamm) vor der Vorgabe der Rolle */
export function darfStamm(ich, art, einstellung = null) {
  if (stufeVon(ich?.rolle) >= 3) return true;
  if (stufeVon(ich?.rolle) < 1) return false;
  const L = ich?.rechte?.stamm;
  return (Array.isArray(L) ? L : vorgabe(ich?.rolle, einstellung).stamm).includes(art);
}
/** Stammdaten-Rechte eines Kontos für die Anzeige (eigene Liste oder Vorgabe der Rolle) */
export const stammListe = (ich, einstellung = null) => stufeVon(ich?.rolle) >= 3 ? [...Object.keys(STAMM_RECHTE), ...Object.keys(STAMM_ZUSATZ)] : Array.isArray(ich?.rechte?.stamm) ? ich.rechte.stamm : vorgabe(ich?.rolle, einstellung).stamm;
