// BMA Servicebuch – Zuordnung Hersteller → Wiki-Artikel der Import-Anleitung (rein, ohne Imports; Test: tests/anleitung_test.mjs).
// Einzige Quelle der Zuordnung; wiki.js reicht sie durch.
const klein = s => String(s || '').toLocaleLowerCase('de');
/** Wiki-Artikel zur Import-Anleitung eines Herstellers (Securiton und Schrack laufen unter Hekatron); unbekannt → Überblick */
export function anleitungFuer(hersteller, modell = '') {
  const h = klein(hersteller).trim(), m = klein(modell);
  if (/hekatron|securiton|schrack/.test(h)) return 'bedienung-import-hekatron';
  if (/esser/.test(h)) return 'bedienung-import-esser';
  if (/hertek/.test(h)) return 'bedienung-import-hertek';
  if (/notifier|honeywell/.test(h)) return /inspire/.test(m) ? 'bedienung-import-inspire' : 'bedienung-import-notifier-nf';
  return 'bedienung-import';
}
