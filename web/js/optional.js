// BMA Servicebuch – Kennzeichnung der Felder (Vorgabe Timon 30.12.2026) in drei Stufen:
//   muss      „*“          ohne die Angabe geht es nicht weiter: pflicht in felder()
//   sollte    ohne Zusatz  gehört zu vollständigen Daten (z. B. Akkudaten), das Speichern geht aber auch ohne
//   optional  „optional“   wirklich nebensächlich: steht hier in NEBENSACHE oder trägt optional: true in felder()
// Dazu „leer: …“, wenn ein leeres Feld eine Bedeutung hat (optional: 'leer: …'). Ein neues Feld ist damit „sollte“, bis es jemand bewusst einstuft.
// Gilt in allen Fenstern von selbst (kern.js › dialog). Ohne Imports.
/** Beschriftungen, deren Feld in jedem Fenster nebensächlich ist (ein Pflichtfeld gleichen Namens behält sein „*“) */
export const NEBENSACHE = new Set([
  // Freitext
  'Notiz', 'Notizen', 'Notiz (nur hier sichtbar)', 'Notiz (nur im Auftrag sichtbar)', 'Bemerkung', 'Bemerkungen', 'Bemerkung (z. B. Abteilung)', 'Bemerkung zur Zentrale', 'Kommentar',
  'Kommentar zur Änderung (Verlauf)', 'Besonderheiten',
  // Personen und Konten
  'Anrede', 'Titel', 'Firma', 'Funktion', 'Mobil', 'Kürzel', 'Konto', 'Weitere Schreibweisen', 'Absendername', 'Antwort an', 'Signatur', 'Kopie',
  // Auftrag, Aufgaben, Zeiten
  'Grund der Maßnahme', 'Priorität', 'Frist', 'Zeitaufwand', 'Beschreibung', 'Benötigt (Material, Werkzeug, Zugang …)', 'Material aus den Positionen des Auftrags', 'Anlage (ohne Schritt)', 'Schritt',
  'Termin', 'Uhrzeit', 'Beteiligte (z. B. Aufzugsfirma)', 'Fahrzeit (h)', 'Kilometer', 'Weitere Art', 'Foto', 'Herkunft',
  // Anlagentechnik
  'Art.-Nr.', 'Artikelnummer', 'Steckplatz', 'Zusatz', 'Übergeordneter Bereich',
  'Standorte abgesetzter Bedienfelder', 'Art der Fremdgeräte-Schnittstelle (falls vorhanden)', 'Schnittstellenprofil (Mitlesen)', 'Strom je Ausgang (mA)',
  'Ortstexte der Einheiten (eine Zeile je Einheit)', 'Temperatur (°C)', 'Kennzeichen',
  // Zeichnungen, Wiki
  'Farbe', 'Farbe (Original)', 'Linie', 'Symbol', 'Symbol (z. B. ABF – Abgesetztes Bedienfeld)', 'Symbol tauschen', 'Zusatz (z. B. im Brandschutzgehäuse)', 'Bezeichnung (nur im Tooltip; am Melder steht MG/Nr.)',
  'Abschnitt beginnt hier (z. B. „1. Obergeschoss“) – neue Reihe mit Überschrift', 'Eingänge – je Zeile ein Pfeil zum Gerät mit Kommentar', 'Ausgänge – je Zeile ein Pfeil vom Gerät mit Kommentar',
  'Eingänge der Zentrale – je Zeile ein Pfeil mit Kommentar', 'Ausgänge der Zentrale – je Zeile ein Pfeil mit Kommentar', 'Bezeichnung, Zeile 2', 'Bezeichnung, Zeile 3 (dahinter steht der Name des Blatts)',
  'Änderungen: Datum', 'Änderungen: Name', 'Firma (ohne Firmenlogo)', 'Schlagworte', 'Quellen (je Zeile: Titel | Stelle)', 'Gehört zu'
]);
const zeichen = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const optMarke = (t = true) => ` <small class="opt">${zeichen(t === true ? 'optional' : t)}</small>`;
const eigenText = b => / \*(\s|$)/.test(b.textContent) || !!b.querySelector('.opt');
/** Beschriftung ohne Marken und Knöpfe darin */
const beschriftung = n => [...n.childNodes].filter(x => x.nodeType === 3).map(x => x.data).join('').trim();
/** Kann das Feld leer bleiben? Auswahl ohne leeren Eintrag, Haken und Gesperrtes haben immer einen Wert */
const kannLeer = e => !e.disabled && !e.readOnly && !/^(checkbox|radio|range|color|button)$/.test(e.type) && !(e.tagName === 'SELECT' && ![...e.options].some(o => o.value === ''));
/** Felder von b kennzeichnen und bei Änderungen am Formular nachziehen */
export function kennzeichnen(b) {
  const lauf = () => {
    for (const m of b.querySelectorAll('[data-kennz]')) m.remove();
    for (const f of b.querySelectorAll('.feld')) {
      if (f.closest('[hidden], [data-ohneopt]')) continue;
      const E = [...f.querySelectorAll('input, select, textarea')].filter(e => e.closest('.feld') === f), name = f.querySelector(':scope > span, :scope > legend');
      if (!name || !name.textContent.trim() || !E.length) continue;
      if (eigenText(name)) continue;
      const pf = E.some(e => e.required || e.getAttribute('aria-required') === 'true'); if (!pf && !(NEBENSACHE.has(beschriftung(name)) && E.some(kannLeer))) continue;
      const n = name.querySelector(':scope > .kf-marke');
      (n || name).insertAdjacentHTML(n ? 'beforebegin' : 'beforeend', `<span data-kennz>${pf ? ' *' : optMarke()}</span>`);
    }
  };
  const W = new MutationObserver(() => { lauf(); W.takeRecords(); });
  lauf(); W.observe(b, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'required', 'disabled'] });
}
