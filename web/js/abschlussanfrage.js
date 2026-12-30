// BMA Servicebuch – Abschluss einer Inbetriebnahme beim Projektleiter anfragen (Entwurf 30.12.2026). Rein, ohne Imports.
// Felder an der Prüfung: ab_anfrage { id, zeit, von, hinweis, offen: [Text] } · ab_antwort { zu: <Anfrage>, art, von, zeit, hinweis } ·
// ab_geaendert, ab_spaet { zeit, von } setzt nur der Server. Ob eine Anfrage beantwortet ist, sagt die Kennung, nie die Uhrzeit (Uhren der Geräte weichen ab).
// Gleiche Regeln am Server: abschlussanfrage_regeln in server.py.

export const ART = 'Inbetriebnahme';
export const MARKE = '<span class="marke gelb">Abschluss angefragt</span>';
export const ANTWORTEN = ['zurueck', 'zurueckgezogen', 'abgeschlossen', 'abgebrochen'];
const beantwortet = p => !!p.ab_antwort && p.ab_antwort.zu === p.ab_anfrage?.id;
/** Wartet die Inbetriebnahme auf die Entscheidung des Projektleiters? */
export const offen = p => !!p && p.art === ART && p.status === 'laufend' && !p.rev && !!p.ab_anfrage?.id && !beantwortet(p);
/** Zurückgegeben und seither nicht neu angefragt? */
export const zurueckgegeben = p => !!p && p.art === ART && p.status === 'laufend' && !p.rev && !!p.ab_anfrage?.id && beantwortet(p) && p.ab_antwort.art === 'zurueck';
/** Muss dieses Konto den Abschluss anfragen? recht = 'selbst' | 'anfrage' (rollenrechte.js) */
export const nurAnfrage = (p, recht) => !!p && p.art === ART && !p.rev && recht === 'anfrage';
export const anfrage = ({ id, zeit, von, hinweis = '', offen: O = [] }) => ({ ab_anfrage: { id, zeit, von, hinweis: String(hinweis).trim().slice(0, 2000), offen: O.map(t => String(t).slice(0, 300)).slice(0, 20) } });
/** Antwort auf die offene Anfrage; ohne offene Anfrage leer */
export const antwort = (p, art, { von, zeit, hinweis = '' }) => offen(p) ? { ab_antwort: { zu: p.ab_anfrage.id, art, von, zeit, hinweis: String(hinweis).trim().slice(0, 2000) } } : {};

const ENTSCHEIDER = ['Projektleiter', 'Administrator'];
/** Bei wem steht die Anfrage? projektleiter = Name am Auftrag · konten = aktive Konten [{ id, name, rolle }] oder null (noch nicht geladen) ·
 *  passt(name, konto) → gehört der Name zum Konto? → { art: 'person', name } | { art: 'alle' } (alle Projektleiter) | { art: 'admin' } */
export function empfaenger({ projektleiter = '', konten = null, passt = (n, k) => n === k.name } = {}) {
  const n = String(projektleiter || '').trim();
  if (!konten) return n ? { art: 'person', name: n } : { art: 'alle' };
  const k = n && konten.find(x => ENTSCHEIDER.includes(x.rolle) && passt(n, x));
  if (k) return { art: 'person', name: k.name };
  return { art: konten.some(x => x.rolle === 'Projektleiter') ? 'alle' : 'admin' };
}
/** Steht sie in „Mein Bereich“ dieses Kontos? */
export const fuerMich = (e, { rolle, istMein }) => ENTSCHEIDER.includes(rolle) && (e.art === 'person' ? istMein(e.name) : rolle === (e.art === 'admin' ? 'Administrator' : 'Projektleiter'));
export const empfaengerText = e => e.art === 'person' ? e.name : e.art === 'admin' ? 'einem Administrator' : 'allen Projektleitern';
