// BMA Servicebuch – Rollen und Vorgaben je Rolle (20.12.2026), ohne Imports.
// Gleiche Werte wie server.py (ROLLEN, STUFE, ROLLEN_VORGABE, STAMM_RECHTE, STAMM_ANLAGE, STAMM_FREI, DOK_RECHTE, ABMELDEN_MIN); tests/rollenrechte_test.mjs vergleicht beide.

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
const ALLE_TAETIG = ['wartung', 'inspektion', 'inbetriebnahme', 'instandsetzung', 'abnahme', 'uebergabe', 'revision', 'maengel', 'auftraege', 'mail'];
/** Dokument-Rechte (Lastenheft 16.12.2026, 2.6 E); seit 21.12.2026 auch als Vorgabe der Rolle einstellbar */
export const DOK_RECHT_NAMEN = { dok_bearbeiten: 'Dokumente bearbeiten und erstellen', dok_unterschreiben: 'als Errichter unterschreiben', dok_kunde: 'Kunden unterschreiben lassen', dok_siegel: 'Siegel aufheben bzw. Revision anlegen', dok_loeschen: 'Dokumente löschen' };
/** Mindeststufe der Rolle je Dokument-Recht (Auslieferungsstand der Vorgaben) */
export const DOK_RECHTE = { dok_bearbeiten: 1, dok_unterschreiben: 1, dok_kunde: 1, dok_siegel: 2, dok_loeschen: 2 };
const dokAb = st => Object.keys(DOK_RECHTE).filter(k => st >= DOK_RECHTE[k]);
/** Verwaltungsrechte (21.12.2026), bis dahin fest ab Projektleiter: Datensätze löschen, Kundenimport und Klärung, Wiki bearbeiten, Kopplungen freigeben */
export const VERW_RECHTE = { loeschen: 'Kunden, Objekte, Anlagen und Prüfungen löschen', import: 'Kundenliste importieren und Klärungsliste bearbeiten', wiki: 'Wiki-Artikel anlegen, ändern und löschen', kopplung: 'Kopplungsanfragen von Geräten freigeben' };
/** Sperrfrist je Rolle bzw. Konto (Tage ohne Kontakt zum Server; 0 = unbegrenzt); ohne Wert gilt die allgemeine Vorgabe bzw. die des Geräts */
export const SPERRFRIST_TAGE = [0, 1, 3, 7, 14, 30, 60, 90];
const sperrOk = t => Number.isInteger(t) && SPERRFRIST_TAGE.includes(t);
/** Vorgaben ohne Einstellung des Administrators */
export const ROLLEN_VORGABE = {
  Benutzer: { taetig: ['mail'], stamm: [], dok: [], verw: [] },
  Monteur: { taetig: ['instandsetzung', 'maengel', 'mail'], stamm: ['vorschlag'], dok: dokAb(1), verw: [] },
  Techniker: { taetig: ALLE_TAETIG.filter(t => t !== 'auftraege'), stamm: [...Object.keys(STAMM_RECHTE), 'vorschlag'], dok: dokAb(1), verw: [] },
  Projektleiter: { taetig: [...ALLE_TAETIG], stamm: [...Object.keys(STAMM_RECHTE), 'vorschlag'], dok: dokAb(2), verw: Object.keys(VERW_RECHTE) },
};
/** Automatisch abmelden (21.12.2026): wählbare Minuten ohne Eingabe; 0 = keine Vorgabe bzw. nie */
export const ABMELDEN_MIN = [0, 5, 15, 30, 60, 120, 240, 480];
export const abmeldenText = m => !m ? 'nie' : m < 60 ? `${m} Minuten` : m === 60 ? '1 Stunde' : `${m / 60} Stunden`;
const abmeldenOk = m => Number.isInteger(m) && ABMELDEN_MIN.includes(m);
/** Anlagendaten im Sinn des Stammdaten-Rechts (Anlage bearbeiten, Vertragskunde, Objekt der Anlage); die Technik bleibt frei */
export const STAMM_ANLAGE = ['typ', 'bez', 'name', 'anr', 'vertrag', 'zeit', 'techniker', 'hersteller', 'modell', 'standort', 'intervall', 'start', 'soll',
  'kunde', 'objekt', 'ehemalig', 'zbem', 'ue', 'notstrom', 'profil', 'notiz'];
export const STAMM_FREI = { kunde: ['ausgeblendet'], objekt: ['tab'] };

/** Vorgabe der Rolle {taetig, stamm, dok, abmelden}: eingestellt (Einstellung „rollenrechte“, je Rolle ein Feld), sonst ROLLEN_VORGABE.
 *  abmelden: Minuten ohne Eingabe bis zum automatischen Abmelden, 0 = keine Vorgabe (gilt auch für Benutzer und Administrator). */
export function vorgabe(rolle, einstellung = null) {
  const adm = stufeVon(rolle) >= 3, v = ROLLEN_VORGABE[rolle] || { taetig: [], stamm: [], dok: adm ? Object.keys(DOK_RECHTE) : [], verw: adm ? Object.keys(VERW_RECHTE) : [] }, e = einstellung?.[rolle];
  return {
    taetig: Array.isArray(e?.taetig) ? e.taetig.filter(t => ALLE_TAETIG.includes(t)) : [...v.taetig],
    stamm: Array.isArray(e?.stamm) ? e.stamm.filter(stammOk) : [...v.stamm],
    dok: Array.isArray(e?.dok) ? e.dok.filter(t => t in DOK_RECHTE) : [...v.dok],
    abmelden: abmeldenOk(e?.abmelden) ? e.abmelden : 0,
    verw: Array.isArray(e?.verw) ? e.verw.filter(t => t in VERW_RECHTE) : [...v.verw],
    sperrfrist: sperrOk(e?.sperrfrist) ? e.sperrfrist : null,
  };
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
