# Entwurf: Importierte Melder, Geräte und Steuerungen direkt in die Inbetriebnahme holen (30.12.2026)

**Stand: von Timon am 30.12.2026 entschieden** (im Import wählen; Bestand bleibt draußen). Plan: `docs/superpowers/plans/2026-12-30-ibn-import-neue-melder.md`.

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

## Regeln für Melder
Die erste zutreffende Zeile gilt.

| Fall | Ergebnis |
|---|---|
| Nummer gab es noch nicht | neu |
| Nummer kam erst nach Beginn des Auftrags durch einen Import an die Anlage | neu |
| Seriennummer in der Datei und in der Anlage bekannt | andere Nummer: neu, gleiche Nummer: Bestand |
| Datei nennt ein Alter, das mehr als 12 Monate jünger ist als das bekannte | neu |
| Datei nennt ein Alter, bisher war keines bekannt | neu, wenn der Melder höchstens 12 Monate vor Beginn der Inbetriebnahme datiert, sonst Bestand |
| Alter gleich, älter oder höchstens 12 Monate jünger | Bestand |
| Weder Alter noch Seriennummer vergleichbar | Bestand, im Import von Hand als neu wählbar |

- **Seriennummer:** Zusatz von mir zu deinem Auftrag, weil das Alter in der Teilnehmerdaten.XML fehlt. Der Vergleich geht erst, wenn schon ein früherer Import die Nummern in die Anlage gebracht hat.
- **Warum 12 Monate:** Hekatron nennt die Betriebszeit teils nur in ganzen Jahren. Zwei Auslesungen desselben Melders können dadurch fast ein Jahr auseinanderliegen.
- „Neu“ heißt: im Prüfumfang, grün wie jeder neue Melder. Frühere Prüfungen zählen für ihn nicht mehr. Einbauort und Lage im Plan bleiben.
- Das Melderalter kommt aus der Datei. Nur ohne Angabe gilt wie bisher der Abschluss.
- Ein Klick auf einen ersetzten Melder setzt ihn zurück in den Bestand. Ein zweiter Import derselben Datei ändert nichts und holt Zurückgesetztes nicht wieder.
- Im Vorgang **Meldertausch** gilt dieselbe Erkennung, die Melder heißen dort weiter „getauscht“. Die **Anlagenänderung** prüft keine Melder und bleibt unverändert.
- Übernommen wird wie bisher erst mit „In den Entwurf übernehmen“, in die Anlage erst beim Abschluss.

## Entscheidung Timon, 30.12.2026
„A, außerdem kann mit bereits vorhandenen (vor Beginn des Auftrages) meldern abgeglichen werden. Was im bestand vorhanden ist, muss nicht in die Inbetriebnahmen, außer es wird manuell ausgewählt. Was beim import neu dazu kommt soll wahrscheinlich in die Inbetriebnahme. Das gilt genau so für andere Geräte und Steuerungen, etc.“

- **Bestand** ist, was es vor Beginn des Auftrags gab. Beginn: erster Eintrag im Verlauf des Auftrags, sonst sein Datum. Grundlage sind die gemerkten Stände der letzten drei Importe an der Anlage (`imp_*`); ohne gemerkten Stand gilt der heutige Bestand.
- **Melder ohne Vergleich** bleiben Bestand. Im Importfenster holt ein Haken je Meldegruppe oder für alle die übrigen Melder als neu.

## Netzteile, Steuerungen und die übrigen Listen mit Prüfpunkten
| Eintrag | Prüfpunkte der Inbetriebnahme |
|---|---|
| im Vorgang neu angelegt oder importiert | ja |
| nach Beginn des Auftrags durch einen Import an die Anlage gekommen | ja |
| Bestand, im Vorgang von Hand geändert | ja |
| Bestand, vom Import nur ergänzt | nein |
| Bestand, von Hand geholt | ja |
| schon beantwortete Prüfpunkte | ja, immer |
| übriger Bestand | nein, steht darunter mit „In die Inbetriebnahme holen“ |

- Gespeichert wird je Eintrag ein Feld `ih_<liste>_<id>` (true geholt, false zurück in den Bestand).
- Das Protokoll nennt dieselben Einträge. Schon abgeschlossene Inbetriebnahmen und ihre Revisionen behalten ihren vollen Umfang; neue tragen beim Abschluss `umfang: 1`.
- Die Geräteliste hat keine eigenen Prüfpunkte je Gerät. Neue Geräte stehen dort wie bisher als „neu“, vorhandene als „Bestand“.

## Gewählter Ansatz
**Melder als „neu“ mit Vermerk `ersetzt`:** erscheint als neu, das Programm kennt die alte Stelle und kann zurücksetzen. Verworfen: automatisch „getauscht“ (widerspricht dem Auftrag); alten Melder löschen und neu anlegen (Einbauort und Planlage gingen verloren).

## Vorschau im Importfenster
```
12 neu (8 davon an bekannter Stelle)  ·  140 Bestand  ·  0 entfällt
[ ] 30 Melder ohne Vergleich (kein Alter, keine Seriennummer) als neu in die Inbetriebnahme holen

MG 4   …   2 neu erkannt · [ ] 6 weitere als neu holen
```
