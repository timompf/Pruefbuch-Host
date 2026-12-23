// BMA Servicebuch – Ansicht „Liste | Nebeneinander“ (Entwurf 2026-12-22-nebeneinander-app-darstellung-design.md). Rein, ohne Imports.
// Auf breiten Bildschirmen steht die Liste (Übersicht bzw. Aufträge) links und die gewählte Anlage bzw. der Auftrag rechts daneben.
// Voreinstellung ist „Liste“ – dann bleibt alles wie bisher. Die Wahl merkt sich das Gerät (sie hängt an der Bildschirmbreite, nicht am Konto).
/** Ab dieser Fenstergröße gibt es den Schalter; darunter (und am Handy, auch quer) bleibt die Ansicht einspaltig. Dieselbe Grenze steht in web/app.css. */
/** Bis 1179 px (Tablet quer) ist die Listenspalte schmaler. */
export const BREIT = '(min-width:1000px) and (min-height:481px)';
export const MERKER = 'servicebuch-ansicht';
/** Welche Liste gehört links neben diese Seite? '' = keine.
 *  Im Schritt eines Auftrags (phase-…: Prüfpunkte, Melder-Matrix, Inbetriebnahme) steht keine Liste – die Arbeitsfläche bleibt so breit wie bisher. */
export function listeZu(seite, id = '', unter = '') {
  if (!seite || seite === 'anlage') return 'uebersicht';
  if (seite === 'vorgaenge') return id === 'auftraege' ? 'auftraege' : '';
  if (seite === 'auftrag') return id && id !== '-' && !String(unter || '').startsWith('phase-') ? 'auftraege' : '';
  return '';
}
/** Adressen der Liste selbst: rechts steht dann nur der Hinweis, links etwas zu wählen */
export const nurListe = seite => !seite || seite === 'vorgaenge';
/** Art der Liste, wenn die Ansicht jetzt nebeneinander steht, sonst ''.
 *  an: Schalter steht auf „Nebeneinander“; breit: Fenster ist breit genug; allein: „Seite allein öffnen“ gewählt (gilt bis zur Rückkehr zur Liste) */
export function art({ an = false, breit = false, allein = false, seite = '', id = '', unter = '' } = {}) {
  if (!an || !breit) return '';
  const l = listeZu(seite, id, unter);
  return !l || (allein && !nurListe(seite)) ? '' : l;
}
/** Kennung des Eintrags, der in der Liste als gewählt markiert wird */
export const gewaehlt = (seite, id) => seite === 'anlage' || seite === 'auftrag' ? id || '' : '';
const S_LISTE = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>';
const S_NEBEN = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 4v16"/></svg>';
export const S_ALLEIN = '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
/** Schalter „Liste | Nebeneinander“ (zwei Knöpfe, der aktive gedrückt und in der Akzentfarbe hinterlegt) */
export const schalter = an => `<div class="nb-wahl segment" role="group" aria-label="Ansicht"><button type="button" class="b" data-a="nbAnsicht" data-wert="" aria-pressed="${an ? 'false' : 'true'}" title="Nur die Liste, eine Anlage öffnet eine eigene Seite">${S_LISTE} Liste</button>`
  + `<button type="button" class="b" data-a="nbAnsicht" data-wert="nb" aria-pressed="${an ? 'true' : 'false'}" title="Liste links, gewählter Eintrag rechts daneben">${S_NEBEN} Nebeneinander</button></div>`;
/** Leichte Effekte (22.12.2026): Was blendet beim Wechsel der Adresse weich ein? 'seite' = andere Anlage, anderer Auftrag oder andere Hauptseite; 'inhalt' = nur ein anderer
 *  Bereich derselben Anlage bzw. desselben Auftrags; '' = nichts. Neuzeichnen an Ort und Stelle (Abgleich, Eingaben) und Arbeitsflächen (Schritt, Plan, Dokument) bleiben immer ruhig.
 *  alt/neu: [seite, id, unter]; an: Ansicht „Nebeneinander“ oder Aufbau „Wie die App“ – die Darstellung „Klassisch“ mit „Liste“ bleibt ganz ohne Effekte */
export function effekt({ an = false, still = false, alt = null, neu = [] } = {}) {
  if (!an || still || !alt) return '';
  const [s, id = '', u = ''] = neu, [s0, id0 = '', u0 = ''] = alt;
  if (['plan', 'dokument', 'pruefung', 'ibn', 'einsatz'].includes(s) || String(u || '').startsWith('phase-')) return '';
  if (s !== s0 || (id || '') !== (id0 || '')) return 'seite';
  return (u || '') !== (u0 || '') ? 'inhalt' : '';
}
/** Hinweis rechts, solange links noch nichts gewählt ist */
export const leer = l => `<div class="nb-leer"><p>${l === 'auftraege' ? 'Wähle links einen Auftrag.' : l === 'uebersicht' ? 'Wähle links eine Anlage.' : 'Wähle links einen Eintrag.'} Er öffnet sich hier.</p></div>`;
