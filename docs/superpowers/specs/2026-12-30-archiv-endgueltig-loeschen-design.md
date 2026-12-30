# Entwurf: Gelöschtes archivieren, exportieren, nach Bestätigung endgültig löschen

Auftrag Timon, 30.12.2026: „ja, aber vorerst archivieren und Möglichkeit zum exportieren geben. Nach Bestätigung innerhalb eines gewählten/empfohlenen Zeitfensters löschen. Dabei gesetzliche Rahmen beachten“. Entwurf am 30.12.2026 freigegeben („Bauen, Fotos auch archivieren“). Baut auf dem Papierkorb aus `2026-12-30-loeschen-geraetespeicher-design.md` auf und ändert ihn.

## Ziel
Gelöschtes verschwindet nie unbemerkt. Es verschwindet aber, sobald es nicht mehr aufbewahrt werden muss und ein Administrator zustimmt.

## Ablauf
| Schritt | Was geschieht |
| --- | --- |
| 1 Papierkorb | Alle gelöschten Einträge und Dateien, 30 Tage (einstellbar 7–180), Wiederherstellen |
| 2 Archiv | Nur Administrator. Der Inhalt zieht in die Tabelle `archiv`; in `daten` bleibt die leere Kennung, Geräte verlieren den Inhalt beim nächsten Abgleich. Suchen, exportieren, wiederherstellen |
| 3 Frist abgelaufen | Vorschlag, höchstens einmal im Monat in „Mein Bereich“ der Administratoren. Ohne Reaktion bleibt alles |
| 4 Bestätigen | Auswahl je Art, Export vorausgewählt, Löschdatum: nächste Nacht, 7, 30 (empfohlen), 90 Tage. Bis dahin zurücknehmbar |
| 5 Endgültig | Inhalt, Dateien und zugehörige Konflikte weg. Die leere Kennung bleibt; kein Gerät, kein Import und kein „wiederherstellen“ belebt sie |

## Fristen
| Klasse | Wählbar | Vorgabe | Beginn |
| --- | --- | --- | --- |
| Protokolle und Prüfnachweise (abgeschlossene Prüfungen und Einsätze, Mängel, fertige Dokumente, Dateien der Art Protokoll, Prüfbericht, Unterschrift) | 10, 15, 30 J. | 10 J. | Jahresende des Vorgangs |
| Lieferscheine, Stunden, Material | 8, 10 J. | 8 J. | Jahresende des Vorgangs |
| Aufträge und Schriftverkehr (auch Angebote, Verträge, Nachweis gesendeter Mails) | 6, 8, 10 J. | 6 J. | Jahresende des Vorgangs |
| Alles andere, auch Fotos | 90 Tage, 1, 2, 3 J. | 1 J. | Löschtag |

Grundlagen: § 147 AO und § 257 HGB (10/8/6 Jahre, Beginn mit dem Jahresende), § 634a und § 199 BGB (Gewährleistung, Haftung), Art. 17 DSGVO, § 35 BDSG. Kürzer als vorgeschrieben ist nicht wählbar; ein ungültiger Wert gilt als Vorgabe. `aufbewahrung_jahre` aus `einstellungen.json` verlängert die Frist der Protokolle, verkürzt sie nie.

- Datum des Vorgangs: spätestes Datum im Eintrag, höchstens der Löschtag. Ohne Datum der Löschtag.
- Kunde, Objekt und Anlage bleiben, solange noch etwas dazu aufbewahrt wird (lebend, im Papierkorb oder mit laufender Frist im Archiv).
- Einstellungen (`einstellung`) kommen nicht ins Archiv.

## Weitere Regeln
- **Löschsperre** je Eintrag mit Grund: ohne Ablauf, bis sie jemand aufhebt.
- **Vorzeitig löschen** nur ohne gesetzliche Frist, mit Grund aus einer festen Liste, in der nächsten Nacht, bis dahin zurücknehmbar.
- **Nachweis** im Verlauf und in der Tabelle `loeschlauf`: wer, wann, Klasse, Anzahl. Keine Namen, keine Inhalte.
- **Zurückgespielte Sicherung:** Kennungen des endgültig Gelöschten stehen zusätzlich in `daten/endgueltig.txt`. Beim Start löscht der Server sie erneut.
- **Konflikte:** erledigte 90 Tage nach der Erledigung weg, offene bleiben.
- **Export:** ZIP mit `uebersicht.html`, `eintraege.csv`, `daten.json` und den Dateien im Original. Umfang: Frist abgelaufen, ganzes Archiv, ein Kunde, ein Eintrag. Mit Kennwort liegt das ZIP in einem mit AES-256 verschlüsselten ZIP (7-Zip, WinRAR). Kein Wiedereinlesen.
- **Update:** Bereits Gelöschtes kommt beim ersten nächtlichen Lauf ins Archiv, Löschtag ist die letzte Änderung.
- Alles läuft nur am Server. Gekoppelte Geräte haben kein Archiv.

## Oberfläche
Einstellungen › Server & Sicherung › „Gelöschtes“: Kacheln Papierkorb, Archiv, Frist abgelaufen; Karte „Frist abgelaufen“; geplante Löschungen; Papierkorb; Archiv mit Suche; „Aufbewahrung im Archiv“. Hilfe im Wiki.
