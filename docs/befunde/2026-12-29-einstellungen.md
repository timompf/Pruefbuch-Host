# Befund: Oberfläche der Einstellungen mit allen Popups

Stand 29.12.2026 · Auftrag Timon: „Prüf die Oberfläche der Einstellungen mit allen popups auf dem PC und in der app“ · Programm 1.31.0

**Geprüft:** alle 22 Einstellungsseiten und die daraus erreichbaren Popups auf PC (1366 und 1920 px, hell und dunkel), Handy im Browser (390 px, auch mit 130 % Schrift), gekoppelter App (als Administrator und als Techniker), Handy quer und Tablet. Betrachtet wurden Aufbau, Bedienung, Zugänglichkeit (WCAG 2.1 AA) und Verhalten bei falschen oder nicht gespeicherten Eingaben.
**Nicht geprüft:** ein echtes Android-Gerät. Die App lief als gekoppeltes Gerät im Chrome mit nachgestellter Android-Schnittstelle.

Schwere: P0 blockiert · P1 schwer · P2 mittel · P3 Schönheit. Aufwand: S/M/L. ✅ = mit dieser Änderung behoben.

## Was gut ist
- **Kontrast:** kein Text unter 4,5:1, hell wie dunkel; keine Schrift unter 12 px.
- **Popups einheitlich:** Titel, Esc schließt, Knöpfe immer sichtbar, bei Löschfragen steht der Fokus auf „Abbrechen“.
- **Handy:** Tabellen werden zu Karten, die Fußleiste blättert durch die Abschnitte.
- **Techniker zusammenführen** zeigt vorab, wie viele Datensätze sich ändern.

## P0
Keine.

## P1
| Ort | Befund | Aufwand | Stand |
|---|---|---|---|
| Hersteller & Typen, Symbole, Auswahllisten, Prüfregeln, Checklisten, Import, Anlagentyp | Nicht gespeicherte Änderungen gingen beim Wechsel der Seite ohne Warnung verloren | M | ✅ Rückfrage „Nicht gespeichert“, Hinweis neben „Speichern“; auch Firma, E-Mail und Vorgaben für Geräte |
| Prüfregeln, Vorgaben für Geräte | Ungültige Zahl (Akkus 99 Jahre) wurde still durch die Vorgabe ersetzt, Meldung „gespeichert“ | S | ✅ Fehlermeldung |
| Geräte: Abmelden, Daten löschen, Kopplung aufheben, Konto umstellen; Registrierung ablehnen | Die Frage nannte weder Gerät noch Person; „auf diesem Gerät“ meinte ein anderes | S | ✅ Gerät und Person im Text |
| Rechte-Popup am Handy | Kästen und Auswahlfelder ragten rechts hinaus | S | ✅ |
| Alle Popups am Handy | „×“ 25 px, Haken und Auswahlpunkte 13 bis 22 px hoch (nötig 44) | S | ✅ gilt für alle Popups des Programms |
| Benutzer und Anlagentyp bei 130 % Schrift | Seite breiter als das Handy | S | ✅ |

## P2
| Ort | Befund | Aufwand | Stand |
|---|---|---|---|
| Konflikte | Rohwerte („strasse“, „true“, „null“, Anführungszeichen) | S | ✅ Feldnamen und Werte in Worten |
| App › Abgleich | Zwei Blöcke mit doppeltem „Letzter Abgleich“ und zwei Abgleich-Knöpfen | S | ✅ ein Block, ein „Jetzt abgleichen“ |
| App › Gerät weitergeben | Kein Hinweis auf Änderungen, die noch nicht am Server sind | S | ✅ |
| Bereinigen | „0 einzeln nachgeladene Anlagen behalten“ | S | ✅ ausgeblendet |
| Anlagentyp | „×“ brach in jeder Zeile um; Auswahlfelder ohne Namen für Vorlesehilfen | S | ✅ |
| Popups Gerätetyp, Feld, Seite | Felder sichtbar, die für die Auswahl nicht gelten | S | ✅ |
| Benutzer, Logo am Handy | Knöpfe ohne Abstand | S | ✅ |
| Koppeln | „geraet.py“ und lange Erklärungen im Popup | S | ✅ kurz, Rest in der Hilfe |
| Meine Geräte | Eigene Geräte standen hinter Serverangaben, fremde Anfragen ohne Überschrift | S | ✅ |
| Checklisten | Bearbeitung als Textfeld mit Kürzeln („P:“, „# Gruppe“) | L | ✅ Liste mit Text, Kennzeichen, Normbezug, ↑ ↓; „＋ Mehrere …“ für eingefügte Aufzählungen |
| Über das Programm | Verweist auf eine Datei im Programmordner, am Handy unerreichbar | M | ✅ „Was ist neu“ mit den letzten zehn Versionen, auch ohne Verbindung |
| Tablet hochkant (820 px) | Hauptmenü: „Einstellungen“ rechts abgeschnitten (betrifft alle Seiten) | S | ✅ alle Einträge sichtbar (820 px eine Zeile, 768 px zwei) |

## P3
| Ort | Befund | Aufwand | Stand |
|---|---|---|---|
| Passwort ändern | Knopf über eine Spalte gezogen | S | ✅ |
| Freie Tage | „×“ auf eigener Zeile und ohne Rückfrage | S | ✅ |
| Checklisten | „Vorgabe wiederherstellen“ ersetzte die eigene Liste ohne Rückfrage | S | ✅ |
| Techniker bearbeiten | „– bitte wählen –“ beim freiwilligen Konto | S | ✅ „kein Konto“ |
| Auswahllisten am Handy | ▲ und ▼ stehen in verschiedenen Zeilen | S | ✅ |
| Hersteller, Auswahllisten, Symbole, Rechte-Popup | Mehrzeilige Auswahlfelder: Android zeigt sie nur als Aufklappfeld, am PC brauchte Mehrfachauswahl Strg | M | ✅ Listen zum Antippen, im Rechte-Popup mit Haken und Suche |
| Anlagentyp am PC | Lange Prüfpunkttexte sind im Feld abgeschnitten | M | ✅ Felder wachsen mit dem Text |

## Offen
Kein Befund. Auf einem echten Android-Handy noch ansehen: Listen zum Antippen und mitwachsende Textfelder (ältere WebView ohne `field-sizing` rechnet die Höhe per Skript).

Technik: `web/js/ungespeichert.js` (Formulare über `data-sichern="Name"`, Arbeitskopien über `arbeitskopie()`), `nurBei()` in `web/js/kern.js`, Test `tests/browser_einstellungen_popups.py`. Listen zum Antippen: `wahlliste()` und `wachsen()` in `web/js/kern.js`; Checklisten: `web/js/checklisteneditor.js`; „Was ist neu“: `tools/neuerungen.py` erzeugt `web/neuerungen.json`.
