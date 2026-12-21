// Regeln für den Abgleich: kurzes Sammeln von Änderungen, Fotos und Dateien nur im WLAN. Aufruf: node tests/abgleichtakt_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const A = await import(pathToFileURL(BASIS + '/web/js/abgleichtakt.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
// Sammeln: nach der letzten Eingabe RUHE warten, spätestens HOECHST nach der ersten noch nicht gesendeten Änderung
t(A.RUHE === 5000 && A.HOECHST === 30000, 'Standard: 5 s Ruhe, höchstens 30 s', [A.RUHE, A.HOECHST]);
t(A.wartezeit(1000, 0) === 5000, 'erste Änderung: 5 s warten');
t(A.wartezeit(10000, 1000) === 5000, 'weitere Eingabe: wieder 5 s ab jetzt');
t(A.wartezeit(28000, 1000) === 3000, 'nach 27 s Dauertippen: nur noch bis 30 s nach der ersten Änderung', A.wartezeit(28000, 1000));
t(A.wartezeit(40000, 1000) === 0, 'Höchstwartezeit überschritten: sofort');
t(A.wartezeit(500, 1000) === 5000, 'Uhr zurückgestellt: normal 5 s warten', A.wartezeit(500, 1000));
// Dateien über mobile Daten
const TAG = 86400000;
t(A.FRIST === TAG, 'Frist für Dateien über mobile Daten: ein Tag');
t(A.dateiErlaubt('', false, 0) && A.dateiErlaubt('wlan', false, 0), 'WLAN bzw. nicht gemessene Verbindung: Dateien gehen immer');
t(!A.dateiErlaubt('', true, 1000), 'Standard, mobile Daten, frisches Foto: wartet auf WLAN');
t(A.dateiErlaubt('', true, TAG), 'Standard, mobile Daten, Foto wartet seit einem Tag: geht trotzdem (nichts geht verloren)');
t(!A.dateiErlaubt('wlan', true, 10 * TAG), '„nur im WLAN“: wartet ohne Frist');
t(A.dateiErlaubt('sofort', true, 0), '„sofort“: auch über mobile Daten');
t(A.gemessen({ type: 'cellular' }) && !A.gemessen({ type: 'wifi' }) && !A.gemessen(undefined) && !A.gemessen({}), 'mobile Daten erkennen (Network Information)');
t(A.REGELN.map(r => r[0]).join() === ',wlan,sofort', 'Auswahl: Standard, nur WLAN, sofort', A.REGELN);
console.log(`Abgleichtakt: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
