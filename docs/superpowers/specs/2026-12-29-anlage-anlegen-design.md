# Anlage schneller anlegen – Übersichten und Erfassung

Auftrag Timon, 29.12.2026: „Dasselbe gilt für die anderen Übersichten ebenfalls“ (mehr auf den ersten Blick, einfacher Klick bearbeitet nicht) und: das gesamte Vorgehen für das Anlegen prüfen, damit es schnell und intuitiv geht. Baut auf `2026-12-29-steuergruppen-design.md` auf.

## Befund (Inbetriebnahme › Anlage, Stand 1.31.0)
| Nr. | Beobachtung | Folge |
|---|---|---|
| 1 | Netzteile und weitere Listen zeigen nur Name und „neu“. | Für jede Angabe den Dialog öffnen. |
| 2 | Je Eintrag vier Schritte: „Neu im Entwurf“, ins Feld klicken, ausfüllen, speichern. Danach von vorn. | Sechs Steuergruppen = über 24 Klicks. |
| 3 | „Mehrere Meldegruppen anlegen“ gibt es nur an der Anlage, nicht in der Inbetriebnahme. | Gerade beim Neuanlegen fehlt die schnelle Erfassung. |
| 4 | Nach dem Öffnen steht der Fokus auf „Speichern“, nicht im ersten Feld. | Am PC ein zusätzlicher Griff zur Maus. |
| 5 | Steuergruppen verlangen eine Bezeichnung, die Nummer kommt später. | Im Namensfeld steht nur die Nummer. |
| 6 | Netzteil-Dialog: 21 Felder ohne Gliederung, Messwerte mitten unter den Stammdaten. | Beim Anlegen sucht man die paar nötigen Felder. |
| 7 | Reiter zeigen nicht, wo schon etwas erfasst ist. | Acht Reiter einzeln öffnen, um Lücken zu finden. |
| 8 | Nach einem Reiter muss man zurück nach oben. | Kein erkennbarer Weg durch die Erfassung. |
| 9 | Geräte im Bestand lassen sich im Vorgang nicht ändern; Änderungen an Bestandseinträgen weiterer Listen gingen beim Abschluss **verloren**. | Angaben fehlen nach dem Abschluss. |

## Entscheidungen
1. **Eine Liste für alle Übersichten** (`web/js/eintragsliste.js`): Name mit Untertitel und drei Spalten mit dem Wichtigsten; Klick klappt die Einzelheiten auf. „Bearbeiten“ steht als eigener Knopf in der Zeile, damit es ein Klick bleibt. Netzteile, Steuergruppen, Geräte, Bereiche und weitere Listen, an der Anlage und im Vorgang. Die Meldermatrix bleibt unverändert.
2. **Mehrere auf einmal** (`web/js/mehrere.js`): Tabelle mit einer Zeile je Eintrag. Enter legt die nächste Zeile an, die Nummer zählt hoch, Art und Typ werden übernommen. Zeilen aus Excel lassen sich einfügen. Für Netzteile, Steuergruppen, Bereiche und Geräte; Meldegruppen nutzen den vorhandenen Dialog jetzt auch im Vorgang.
3. **„Speichern und nächstes“** im einzelnen Dialog: öffnet gleich den nächsten Eintrag mit den gleichbleibenden Angaben.
4. **Fokus im ersten Feld** beim Neuanlegen am PC. Am Handy nicht, sonst verdeckt die Tastatur den Dialog.
5. **Steuergruppe: Nummer zuerst, Bezeichnung freiwillig.** Ohne Bezeichnung heißt sie nach ihrer Art. Steht bei Altbestand nur eine Zahl im Namen, gilt sie als Nummer – ohne gespeicherte Daten umzuschreiben.
6. **Netzteil-Dialog gegliedert:** Netzteil · Akku · Überbrückung; Messwerte sowie Sicherung und Bemerkung eingeklappt (offen, wenn gefüllt). Das Ergebnis steht fest über den Knöpfen. Umsetzung für Anlage und Vorgang: `web/js/netzdialog.js`.
7. **Reiter mit Anzahl** und am Ende „Weiter: <nächster Reiter>“.

8. **Netzteil einer Zentrale** (Nachtrag, Vorgabe Timon): Feld `zentrale` am Netzteil (Id des Geräts, `web/js/netzzentrale.js`). Im Dialog zuerst das Kästchen „Internes Netzteil einer Zentrale“, danach die Zentrale (Pflicht). Dann entfallen Hersteller und Typ. Höchstens ein Netzteil je Zentrale: belegte sind gesperrt, das Speichern prüft erneut, der Abschluss eines Vorgangs löst eine doppelte Verknüpfung. Ein Verweis auf eine gelöschte Zentrale gilt als keine.

## Verworfen
- **Geführter Assistent über alle Reiter:** Angaben kommen vor Ort nicht in fester Reihenfolge; Reiter mit Anzahl und „Weiter“ leisten dasselbe ohne Zwang.
- **Bearbeiten direkt in der Zeile:** zu viele Felder, am Handy nicht bedienbar, versehentliche Änderungen.
