# Entwurf: Importierte Melder direkt in die Inbetriebnahme holen (30.12.2026)

**Stand: Vorschlag, noch nicht freigegeben. Es ist nichts umgesetzt.**

Auftrag Timon, 30.12.2026: „Wenn ich in einer Inbetriebnahme Melder importiere, sollen diese direkt in die Inbetriebnahme geholt werden. Allerdings will ich sie dann nicht als getauscht kennzeichnen müssen, da sie dann neu sind. (Abgleich über Melderalter, wenn vorhanden)“

## Befund (Stand 1.33.0)
| Stelle | Heute |
|---|---|
| Melder mit bekannter Meldegruppe und Nummer | bleiben beim Import immer „Bestand“, also gesperrt und nicht im Prüfumfang, auch wenn ein neuer Melder eingebaut wurde. Du musst sie einzeln holen oder als getauscht kennzeichnen. |
| Melder mit neuer Nummer | kommen schon als „neu“ in die Inbetriebnahme. |
| Melderalter aus der Datei | geht im Vorgang verloren: Neue Melder bekommen beim Abschluss Monat und Jahr des Abschlusses. |
| Teilnehmerdaten.XML von Hekatron | enthält **kein Melderalter**, aber je Teilnehmer die Seriennummer. Das Programm speichert sie schon in der Ringliste, vergleicht sie aber nicht. |

## Welche Datei liefert was
| Datei | Melderalter | Seriennummer |
|---|---|---|
| Hekatron Subscriber data (CSV) | ja, aus der Betriebszeit | ja |
| Hekatron Teilnehmerdaten (XML) | nein | ja |
| Esser Melderservice (CSV) | ja, Produktionsdatum, wenn eingetragen | ja |
| Eigene Tabelle (Excel, CSV) | ja, mit Spalte „Melderalter“ | nein |
| Hekatron DataCenter, Hertek, Esser-Ausdrucke | nein | nein |

## Regeln (Vorschlag)
Die erste zutreffende Zeile gilt.

| Fall | Ergebnis |
|---|---|
| Nummer gab es noch nicht | neu |
| Seriennummer in der Datei und in der Anlage bekannt | andere Nummer: neu, gleiche Nummer: Bestand |
| Datei nennt ein Alter, das mehr als 12 Monate jünger ist als das bekannte | neu |
| Datei nennt ein Alter, bisher war keines bekannt | neu, wenn der Melder höchstens 12 Monate vor Beginn der Inbetriebnahme datiert, sonst Bestand |
| Alter gleich, älter oder höchstens 12 Monate jünger | Bestand |
| Weder Alter noch Seriennummer vergleichbar | **offen, siehe unten** |

- **Seriennummer:** Zusatz von mir zu deinem Auftrag, weil das Alter in der Teilnehmerdaten.XML fehlt. Der Vergleich geht erst, wenn schon ein früherer Import die Nummern in die Anlage gebracht hat.
- **Warum 12 Monate:** Hekatron nennt die Betriebszeit teils nur in ganzen Jahren. Zwei Auslesungen desselben Melders können dadurch fast ein Jahr auseinanderliegen.
- „Neu“ heißt: im Prüfumfang, grün wie jeder neue Melder. Frühere Prüfungen zählen für ihn nicht mehr. Einbauort und Lage im Plan bleiben.
- Das Melderalter kommt aus der Datei. Nur ohne Angabe gilt wie bisher der Abschluss.
- Ein Klick auf einen ersetzten Melder setzt ihn zurück in den Bestand. Ein zweiter Import derselben Datei ändert nichts und holt Zurückgesetztes nicht wieder.
- Im Vorgang **Meldertausch** gilt dieselbe Erkennung, die Melder heißen dort weiter „getauscht“. Die **Anlagenänderung** prüft keine Melder und bleibt unverändert.
- Übernommen wird wie bisher erst mit „In den Entwurf übernehmen“, in die Anlage erst beim Abschluss.

## Offen: Melder ohne Vergleich
Das betrifft Dateien ohne Alter und ohne Seriennummer und den ersten Import einer Teilnehmerdaten.XML. Die Datei enthält meist die ganze Anlage, nicht nur die neuen Melder.
1. **Im Importfenster wählen (Vorschlag):** Vorgewählt ist „neu, in die Inbetriebnahme holen“, umschaltbar auf „bleiben Bestand“.
2. **Immer neu:** kein Klick, bei einer Erweiterung steht aber die ganze Anlage im Prüfumfang.
3. **Immer Bestand:** wie heute, neue Melder an alter Stelle holst du von Hand.

## Ansätze für die Umsetzung
1. **Melder als „neu“ mit Vermerk „ersetzt“ (Vorschlag):** erscheint als neu, das Programm kennt trotzdem die alte Stelle und kann zurücksetzen.
2. **Automatisch „getauscht“ setzen:** weniger Umbau, widerspricht aber dem Auftrag, denn die Melder wären weiter als getauscht gekennzeichnet.
3. **Alten Melder löschen, neuen anlegen:** Einbauort und Lage im Plan gingen verloren.

## Vorschau im Importfenster
```
12 neu (davon 8 an bekannter Stelle, laut Alter oder Seriennummer)  ·  140 Bestand  ·  0 entfällt

30 Melder ohne Vergleich
(•) neu, in die Inbetriebnahme holen   ( ) bleiben Bestand
```
