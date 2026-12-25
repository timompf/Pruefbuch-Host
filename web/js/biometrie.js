// BMA Servicebuch – Entsperren der Android-App per Fingerabdruck oder Gesicht (25.12.2026). Entwurf: docs/superpowers/specs/2026-12-25-entsperren-biometrie-design.md
// Das Geheimnis zum Öffnen der Gerätedaten liegt im Android Keystore; die App (window.SBAndroid.bio…) gibt es nur nach der Prüfung am Sensor heraus.
// Im Browser und am Laptop gibt es die Brücke nicht: moeglich() ist dann 'nein', nichts davon erscheint.
import { api } from './speicher.js';

const MERKER = 'servicebuch-bio-nein';
const bruecke = () => (window.SBAndroid?.bioStand ? window.SBAndroid : null);
/** Stand am Handy: { moeglich: 'ja' | 'leer' (Sensor da, nichts hinterlegt) | 'nein', benutzer: Konto, dessen Geheimnis die App hält } */
export function bioStand() { try { const x = JSON.parse(bruecke().bioStand()); return { moeglich: x.moeglich || 'nein', benutzer: x.benutzer || '' }; } catch (e) { return { moeglich: 'nein', benutzer: '' }; } }
export const bioApp = () => !!bruecke();
/** Eingerichtet und nutzbar? g = Antwort von /geraet/status; App und Gerätedienst müssen dasselbe Konto meinen */
export const bioBereit = g => { if (!g?.bio || g.frist) return false; const s = bioStand(); return s.moeglich === 'ja' && s.benutzer === g.bio; };

let laeuft = false;
export const bioLaeuft = () => laeuft;
/** Aufruf der App; das Ergebnis kommt über window.bioErgebnis zurück: { ok, geheimnis, benutzer, grund: 'abbruch'|'geaendert'|'gesperrt'|'fehler', text } */
function rufe(name, ...werte) {
  if (laeuft) return Promise.resolve({ ok: false, grund: 'abbruch' });
  laeuft = true;
  return new Promise(res => {
    window.bioErgebnis = x => { laeuft = false; window.bioErgebnis = null; res(x || { ok: false, grund: 'fehler' }); };
    try { bruecke()[name](...werte); } catch (e) { window.bioErgebnis({ ok: false, grund: 'fehler' }); }
  });
}
const TEXT = { geaendert: 'Am Handy wurden Fingerabdruck oder Gesicht geändert. Bitte mit Passwort anmelden und das Entsperren neu einrichten.', gesperrt: 'Zu viele Versuche. Bitte mit Passwort anmelden.', fehler: 'Entsperren hat nicht geklappt. Bitte mit Passwort anmelden.' };

/** Entsperren → Antwort der Anmeldung; null = abgebrochen (Passwort eingeben) */
export async function bioAnmelden(geraet) {
  const x = await rufe('bioOeffnen');
  if (x.ok) return api('anmelden', { methode: 'POST', daten: { bio: x.geheimnis, benutzer: x.benutzer, geraet } });
  if (x.grund === 'abbruch') return null;
  throw new Error(TEXT[x.grund] || TEXT.fehler);
}
/** Einrichten mit dem Passwort des angemeldeten Kontos → true; false = am Sensor abgebrochen */
export async function bioEinrichten(passwort) {
  const r = await api('geraet/bio', { methode: 'POST', daten: { passwort } });
  const x = await rufe('bioEinrichten', r.benutzer, r.geheimnis);
  if (x.ok) { try { localStorage.removeItem(MERKER); } catch (e) { /* ohne Speicher */ } return true; }
  await bioAus();
  if (x.grund === 'abbruch') return false;
  throw new Error(x.grund === 'gesperrt' ? 'Zu viele Versuche. Bitte später erneut einrichten.' : `Einrichten hat nicht geklappt${x.text ? ` (${x.text})` : ''}.`);
}
export async function bioAus() { try { bruecke()?.bioAus(); } catch (e) { /* App-Teil fehlt */ } await api('geraet/bio_aus', { methode: 'POST', daten: {} }); }
export const bioEinstellungen = () => { try { bruecke()?.bioEinstellungen(); } catch (e) { /* keine passende Seite */ } };

/** Nach der Anmeldung mit Passwort einmal anbieten – nicht mehr nach „Nicht jetzt“ */
export function bioAnbieten(g) { try { return !!g?.app && bioStand().moeglich === 'ja' && !bioBereit(g) && localStorage.getItem(MERKER) !== '1'; } catch (e) { return false; } }
export const bioAbgelehnt = () => { try { localStorage.setItem(MERKER, '1'); } catch (e) { /* fragt beim nächsten Mal wieder */ } };
