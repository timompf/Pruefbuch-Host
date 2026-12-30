// BMA Servicebuch – Hinweis, solange ein Plan oder Bild nicht geladen ist (30.12.2026): Grund → Text, Wartezeit bis zum nächsten Versuch. Ohne Imports.
const TEXTE = {
  laedt: w => [`${w} wird geladen …`, ''],
  offline: w => [`${w} ist noch nicht auf diesem Gerät.`, 'Erscheint von selbst, sobald der Server erreichbar ist.'],
  unterwegs: w => [`${w} ist noch nicht angekommen.`, 'Die Datei liegt noch auf dem Gerät, auf dem sie hinzugefügt wurde. Erscheint von selbst, sobald sie übertragen ist.'],
  bluetooth: w => [`${w} ist zu groß für Bluetooth.`, 'Erscheint von selbst, sobald der Server über das Netzwerk erreichbar ist.'],
  fehlt: w => [`${w} fehlt auf dem Server.`, 'Bitte die Datei neu hochladen.'],
  kaputt: w => [`${w} lässt sich nicht anzeigen.`, 'Die Datei ist beschädigt oder kein Bild.'],
  fehler: (w, meldung) => [`${w} konnte nicht geladen werden.`, meldung || ''],
};
/** grund: siehe TEXTE · was: „Der Plan“, „Das Bild“ → { titel, text } */
export const hinweis = (grund, was, meldung = '') => { const [titel, text] = (Object.hasOwn(TEXTE, grund) ? TEXTE[grund] : TEXTE.fehler)(was, meldung); return { titel, text }; };
/** Fehler von api() → Grund. Ohne Code kam keine Antwort. */
export const grundAus = e => !e.code ? 'offline' : ['offline', 'unterwegs', 'bluetooth', 'fehlt'].includes(e.extra?.grund) ? e.extra.grund : 'fehler';
/** ms bis zum nächsten Versuch von selbst; 0 = keiner (nur über „Erneut versuchen“) */
export const wartezeit = (grund, versuch) => ['fehlt', 'kaputt'].includes(grund) ? 0 : Math.min(30000, 3000 * 2 ** versuch);
