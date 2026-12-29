# Vorgang „Aufschaltung“ – Entwurf (29.12.2026)

## Auftrag
Bei den Vorgängen fehlt die Aufschaltung. Sie unterscheidet: Aufschaltung **zur Feuerwehr über einen Konzessionär** oder **zu einer gewöhnlichen Notruf- und Serviceleitstelle (NSL)**. Zur Feuerwehr gelten alle Punkte der Checkliste mit der geltenden TAB.

## Ziele
- Eigener Vorgang, startbar an der Anlage, im Auftrag und als Termin.
- Eine Stelle für die Checkliste „Abnahme & Aufschaltung“, keine doppelte Pflege.
- Nachweis (Aufschaltungsprotokoll) mit Ziel, Gegenstelle, Zeitpunkt und erledigten Punkten.

Nicht Ziel: Meldung an Konzessionär oder NSL aus dem Programm; Abmelden einer bestehenden Aufschaltung.

## Geprüfte Wege
1. **Ein Vorgang mit Feld „Aufschaltung zu“ (gewählt).** Ein Eintrag im Menü, Ziel nachträglich änderbar, eine Startberechtigung.
2. Zwei Vorgangsarten. Doppelte Rechte, Reiter und Terminarten; falsch gewählte Art nicht zu ändern.
3. Nur ein Feld in der Inbetriebnahme. Passt nicht, wenn eine bestehende Anlage später aufgeschaltet wird.

## Verhalten
- **Datensatz:** `einsatz` mit `art: 'aufschaltung'`, `asZiel` = `feuerwehr` | `nsl`. Feuerwehr: `asKonz`, `asLeitstelle`. NSL: `asNsl`, `asNummer`. Beide: `asDatum`, `asZeit`, `asPerson`.
- **Feuerwehr:** ganze Liste „Abnahme & Aufschaltung“ mit den Punkten der geltenden TAB. Nichts ist vorangekreuzt.
- **NSL:** kurze eigene Liste ohne TAB (Vertrag und Daten, Übertragung, Test); bei Einbruchmeldeanlagen zusätzlich Sabotage und Scharf/Unscharf. Änderbar unter Einstellungen › Kataloge › Checklisten & TAB.
- **Mit Inbetriebnahme im selben Auftrag:** Die Haken, Werte, eigenen Punkte und die TAB der Inbetriebnahme gehen in die Aufschaltung über; die Inbetriebnahme verweist dorthin. Abgeschlossene Inbetriebnahmen behalten ihre Liste. Ohne Aufschaltung bleibt alles wie bisher.
- **Vorbelegung:** letzte Aufschaltung der Anlage; Einbruchmeldeanlage → NSL; sonst muss das Ziel gewählt werden.
- **Abschließen** verlangt Ziel, Konzessionär bzw. NSL, Datum (nicht in der Zukunft) und Unterschrift. Offene Punkte sind ein Hinweis, keine Sperre.
- **Startrechte (Vorgabe):** Projektleiter und Admin selbst, Techniker nur zugewiesen, Monteur nicht. Gespeicherte Rechte: wie bei der Sachverständigenabnahme.
- **Auftragskette:** nach der Abnahme, vor der Übergabe.
