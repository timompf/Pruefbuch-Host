# Statistik: Filter, Sortierung und Sprung in die Übersicht

Auftrag (Timon, 29.12.2026): Die Statistik soll Filter und Sortierungen bekommen (z. B. nach Techniker) und je nach Auswahl gefiltert in die Kundenliste verlinken.

## Lesart
- „Kundenliste“ ist die Seite **Übersicht** (Kunde › Objekt › Anlage). Dort gibt es schon Jahr, Techniker, Filter, Sortierung.
- Die Filter der Statistik wählen **Anlagen** aus. „Techniker“ heißt dort wie in der Übersicht: für die Anlage zuständig.
- Ausnahme „Durchgeführte Prüfungen je Techniker“: zählt, wer geprüft hat – auch an fremden Anlagen. Der Technikerfilter zeigt dort die Zeile dieser Person.

## Umfang
1. Filterzeile: Jahr, Zeitraum (Jahr/Quartal), Techniker, Anlagentyp, Kunde, „Filter zurücksetzen“.
2. Tabelle „Auswertung“: gruppiert nach Techniker, Kunde, Ort oder Anlagentyp; sortierbar je Spalte (Kopf anklicken; am Handy Auswahl und Richtung).
3. Jede Zahl größer 0, hinter der Anlagen stehen, führt in die Übersicht mit genau diesen Anlagen.
4. Übersicht: Auswahl „Anlagentyp“, Filter „Mit offenen Mängeln“ und „Mit offenen Aufträgen“, dazu die Zeile „Auswahl aus der Statistik“ mit „Zur Statistik“ und „Auswahl aufheben“.

## Regeln
- Die Statistik zählt alle Anlagen außer ehemaligen, also auch solche ohne Wartungsvertrag. Nach dem Sprung zeigt die Übersicht deshalb ebenfalls Anlagen ohne Vertrag.
- „Noch offen“ = Soll-Wartung nicht durchgeführt, mit oder ohne Termin.
- Offene Mängel, offene Aufträge und „überfällig“ sind der Stand von heute, unabhängig vom Jahr.
- Ein Auftrag über mehrere Anlagen zählt je Gruppe einmal.
- Kundenfilter wie in den Listen: Vertragskunde oder über das Objekt verbunden. Gruppiert wird nach dem Vertragskunden, damit jede Anlage einmal zählt.

## Ansätze
- **A (gewählt): Bedingung übergeben.** Die Übersicht prüft dieselbe Regel (`trifft()`), Jahr/Techniker/Typ bleiben dort änderbar, die Liste folgt neuen Daten.
- B: Liste der Kennungen übergeben. Einfacher, aber die Filter der Übersicht passten danach nicht mehr dazu.
- C: Eigene Trefferliste in der Statistik. Doppelt die Übersicht.

## Aufbau
`web/js/statistik.js` (rein: gruppieren, sortieren, Zeitraum), `web/js/statistikseite.js` (Seite, `trifft`, Text der Auswahl), `web/js/app.js` (Übersicht). Tests: `tests/statistik_test.mjs`, `tests/browser_statistik.py`.
