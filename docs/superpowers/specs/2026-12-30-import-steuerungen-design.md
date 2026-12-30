# Entwurf: Import ohne Überschreiben, Steuerungen geführt übernehmen (30.12.2026)

Auftrag Timon, 30.12.2026: Melder im Bestand bekommen beim Import einer Hekatron-Teilnehmerdaten.XML ihren Ring nicht. Der Import der Steuerungen soll besser führen: Er hat vorher angelegte Steuerungen überschrieben, Felder ohne Daten in der Datei waren danach leer.

## Befund (Stand 1.32.1)
| Stelle | Ursache |
|---|---|
| Teilnehmerdaten-XML | Kennt die Datei keinen Meldertyp, fielen die Zeilen still weg. Damit kam auch der Ring nicht an. |
| Vorgang | Vorschau und Übernahme rechneten verschieden. Der Ring kam beim Abschluss nie an vorhandene Gruppen. Abgewählte Gruppen waren sofort wieder angewählt. |
| Steuerungen, „neu anlegen“ | Hatte die neue Steuerung dieselbe Id wie eine vorhandene, ersetzte sie diese ganz. |
| Steuerungen, offener Vorschlag | Ein neuer Import ersetzte Namen und Arten, die von Hand gesetzt waren. |
| Meldegruppen, „neu aufbauen“ | Angaben, die die Datei nicht kennt, gingen verloren. |
| Geräte, Netzteile, Zentralen | Belegte Felder wurden ohne Rückfrage ersetzt. |

Das vollständige Überschreiben aller Steuerungen ließ sich im gewöhnlichen Ablauf nicht nachstellen. Geschlossen sind alle Wege, auf denen es nachweislich möglich war.

## Ansätze
1. **Drei Schritte (umgesetzt):** Zuordnen, Unterschiede, Übernehmen. Eine Frage je Schritt, am Handy gut bedienbar. Preis: ein bis zwei Klicks mehr.
2. **Eine Tabelle:** alles auf einmal sichtbar, bei vielen Steuerungen und am Handy schwer zu überblicken.
3. **Nur leere Felder füllen, ohne Auswahl:** am schnellsten, aber richtige Angaben der Datei kämen nie an eine belegte Stelle.

Timon hat am 30.12.2026 Ansatz 1 gewählt.

## Regeln
- Leere Felder füllt die Datei. Bei Abweichung ist die eigene Angabe vorgewählt. Ausnahme: ein Platzhaltername („Steuerung 1101“), den das Programm selbst vergeben hat.
- Was die Datei nicht nennt, wird nie geleert. Was nur in der Anlage steht, bleibt.
- Vor „Übernehmen“ wird nichts gespeichert. Im Vorgang geht alles in den Entwurf (`ez_steuer_<id>` mit `setzen: { feld: [bisher, neu] }`). Hat sich die Anlage bis zum Abschluss an dieser Stelle geändert, gilt der Stand der Anlage.
- Je Import ein Feld `imp_<Zeit>` mit dem Stand davor. Die letzten drei lassen sich zurückholen. Einträge, die danach geändert wurden, bleiben.

## Bausteine
| Datei | Aufgabe |
|---|---|
| `web/js/melderimport.js` | Zeilen der Datei mit dem Bestand abgleichen (rein) |
| `web/js/steuerimport.js` | Zuordnung, Unterschiede, Folgen (rein) |
| `web/js/steuerimportui.js` | Dialog mit drei Schritten |
| `web/js/importstand.js` | Stand davor merken und zurückholen (rein) |
| `web/js/importverlauf.js` | Liste „Bisherige Importe“ |
