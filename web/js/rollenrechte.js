// BMA Servicebuch – Rollen und Vorgaben je Rolle (20.12.2026), ohne Imports.
// Gleiche Werte wie server.py (ROLLEN, STUFE, ROLLEN_VORGABE, STAMM_RECHTE, STAMM_ANLAGE, STAMM_FREI); tests/rollenrechte_test.mjs vergleicht beide.

/** Rollen in der Reihenfolge der Auswahl. Der Monteur steht auf der Stufe des Technikers; was er tun darf, bestimmen die Vorgaben der Rolle. */
export const ROLLEN = ['Benutzer', 'Monteur', 'Techniker', 'Projektleiter', 'Administrator'];
export const STUFE = { Benutzer: 0, Monteur: 1, Techniker: 1, Projektleiter: 2, Administrator: 3 };
export const stufeVon = rolle => STUFE[rolle] ?? -1;
/** Rollen, deren Vorgaben der Administrator einstellt (Benutzer liest nur, Administrator darf alles) */
export const ROLLEN_EINSTELLBAR = ['Monteur', 'Techniker', 'Projektleiter'];

export const STAMM_RECHTE = { kunde: 'Kundendaten anlegen und ändern', objekt: 'Objektdaten anlegen und ändern', anlage: 'Anlagendaten anlegen und ändern' };
const ALLE_TAETIG = ['wartung', 'inspektion', 'inbetriebnahme', 'instandsetzung', 'abnahme', 'uebergabe', 'revision', 'maengel', 'auftraege', 'mail'];
/** Vorgaben ohne Einstellung des Administrators */
export const ROLLEN_VORGABE = {
  Benutzer: { taetig: ['mail'], stamm: [] },
  Monteur: { taetig: ['instandsetzung', 'maengel', 'mail'], stamm: [] },
  Techniker: { taetig: ALLE_TAETIG.filter(t => t !== 'auftraege'), stamm: Object.keys(STAMM_RECHTE) },
  Projektleiter: { taetig: [...ALLE_TAETIG], stamm: Object.keys(STAMM_RECHTE) },
};
/** Anlagendaten im Sinn des Stammdaten-Rechts (Anlage bearbeiten, Vertragskunde, Objekt der Anlage); die Technik bleibt frei */
export const STAMM_ANLAGE = ['typ', 'bez', 'name', 'anr', 'vertrag', 'zeit', 'techniker', 'hersteller', 'modell', 'standort', 'intervall', 'start', 'soll',
  'kunde', 'objekt', 'ehemalig', 'zbem', 'ue', 'notstrom', 'profil', 'notiz'];
export const STAMM_FREI = { kunde: ['ausgeblendet'], objekt: ['tab'] };

/** Vorgabe der Rolle {taetig, stamm}: eingestellt (Einstellung „rollenrechte“, je Rolle ein Feld), sonst ROLLEN_VORGABE */
export function vorgabe(rolle, einstellung = null) {
  const v = ROLLEN_VORGABE[rolle] || { taetig: [], stamm: [] }, e = einstellung?.[rolle];
  return {
    taetig: Array.isArray(e?.taetig) ? e.taetig.filter(t => ALLE_TAETIG.includes(t)) : [...v.taetig],
    stamm: Array.isArray(e?.stamm) ? e.stamm.filter(t => t in STAMM_RECHTE) : [...v.stamm],
  };
}
/** Stammdaten der Art (kunde, objekt, anlage) anlegen und ändern? Administrator immer; eigene Liste des Kontos (rechte.stamm) vor der Vorgabe der Rolle */
export function darfStamm(ich, art, einstellung = null) {
  if (stufeVon(ich?.rolle) >= 3) return true;
  if (stufeVon(ich?.rolle) < 1) return false;
  const L = ich?.rechte?.stamm;
  return (Array.isArray(L) ? L : vorgabe(ich?.rolle, einstellung).stamm).includes(art);
}
/** Stammdaten-Rechte eines Kontos für die Anzeige (eigene Liste oder Vorgabe der Rolle) */
export const stammListe = (ich, einstellung = null) => stufeVon(ich?.rolle) >= 3 ? Object.keys(STAMM_RECHTE) : Array.isArray(ich?.rechte?.stamm) ? ich.rechte.stamm : vorgabe(ich?.rolle, einstellung).stamm;
