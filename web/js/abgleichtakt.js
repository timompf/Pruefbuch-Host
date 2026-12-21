// Regeln für den Abgleich (reines Modul ohne Imports, Test: tests/abgleichtakt_test.mjs; Gegenstück im Gerät: lib/abgleichtakt.py)
// 1. Kurzes Sammeln: Änderungen gehen RUHE nach der letzten Eingabe gemeinsam an den Server, spätestens HOECHST nach der ersten noch nicht
//    gesendeten Änderung – spart Funkverbindungen und Akku, der Stand ist trotzdem nach Sekunden am Server.
// 2. Fotos und Dateien über mobile Daten: Standard „nur im WLAN, spätestens nach einem Tag“ (danach trotzdem, damit nichts nur auf dem
//    Handy liegt), wahlweise „nur im WLAN“ oder „sofort“. Datensätze gehen immer sofort.
export const RUHE = 5000, HOECHST = 30000, FRIST = 86400000;
/** ms bis zum Senden; erste = Zeitpunkt der ersten noch nicht gesendeten Änderung (0 = keine) */
export const wartezeit = (jetzt, erste, ruhe = RUHE, hoechst = HOECHST) => erste ? Math.max(0, Math.min(ruhe, erste + hoechst - jetzt)) : ruhe;
/** darf eine Datei jetzt hochgeladen werden? regel '' | 'wlan' | 'sofort', gemessen = mobile Daten, alter in ms */
export const dateiErlaubt = (regel, gemessen, alter) => !gemessen || regel === 'sofort' || (regel !== 'wlan' && alter >= FRIST);
/** mobile Daten nach der Network Information API (navigator.connection; nicht jeder Browser kennt sie – dann: nicht gemessen) */
export const gemessen = c => !!c && c.type === 'cellular';
export const REGELN = [['', 'nur im WLAN, spätestens nach einem Tag'], ['wlan', 'nur im WLAN'], ['sofort', 'sofort, auch über mobile Daten']];
