# Termine über mehrere Tage, von–bis, Folgetermine, mehrere Arten

Stand 30.12.2026. Auftrag des Auftraggebers vom selben Tag, Entwurf mit Bildern freigegeben (14:13 Uhr). ● = Festlegung dieses Entwurfs, im Entwurf genannt.

## Vorgabe
- Termine lassen sich über mehrere Tage verteilen. Dabei gelten die Arbeitszeiten; sie sind anpassbar, auch für einzelne Tage.
- Uhrzeit von–bis bei allen Terminen.
- Folgetermine beim Kunden, die nicht direkt anschließen.
- Mehrere Gründe je Termin, z. B. Inbetriebnahme und Wartung am selben Tag.
- Es ist eindeutig, welche Felder freiwillig sind.

## Nicht Teil davon
- Eigene Arbeitszeiten je Techniker, Abgleich mit dem Kalender des Handys, Termine über Mitternacht, mehrtägige Wiederholungen.

## Wege
1. **Ein Termin mit Tagesplan (gewählt):** `datum` bis `bisDatum`, Abweichungen je Tag. Einmal verschieben, einmal erledigen; entspricht der Vorgabe „Ein Ereignis = ein Termin“.
2. Je Tag ein Termin: einfach im Kalender, aber mehrfach zu ändern und abzuhaken.
3. Folgetermine als weitere Tage desselben Termins: ein „erledigt“ für Tage, die Wochen auseinanderliegen. Deshalb sind Folgetermine eigene Termine mit gemeinsamer Kennung.

## Daten (Datensatz `termin`, nur neue Felder)
- `tage`: `arbeit` (Arbeitstage), `alle` (auch Wochenenden und Feiertage), leer = durchgehend ohne Tagesplan (Urlaub, Bestand). Nur bei mehreren Tagen.
- `tg_<JJJJMMTT>`: Abweichung eines Tages, `{ frei: true }` oder `{ von, bis }`. Je Tag ein Feld, damit zwei Geräte verschiedene Tage ändern können.
- `weitereArten`: Liste. `art` bleibt die führende Art; ● Wartung oder Inspektion führt immer, damit Quartal, Startrecht, Server und ältere App-Stände den Termin weiter erkennen.
- `folge`: gemeinsame Kennung der Termine, die zusammengehören (Kennung des ersten).
- Der Server prüft bei der Termin-Vorschau den letzten statt des ersten Tages, sonst ändert sich dort nichts. Ältere Apps zeigen Zeitraum und führende Art und lassen die neuen Felder stehen.

## Regeln
- Zeit eines Tages: Abweichung, sonst `zeit`/`bis` des Termins, sonst Arbeitszeit aus „Arbeitszeit & Notdienst“. ● Ändern sich die Arbeitszeiten, ziehen Termine ohne eigene Uhrzeit mit. Arbeitsfreie Tage bei „Alle Tage“: übliche Arbeitszeit eines Werktags.
- Beim Speichern rücken erster und letzter Tag auf den ersten und letzten gewählten Tag. Kein Tag gewählt = Fehler.
- „Nächster Termin“, „heute“, „nicht erledigt“ und „überfällig“ richten sich nach dem letzten Tag. Ein Quartal ist nicht überfällig, solange ein Folgetermin aussteht.
- ● Mit einem Schritt oder einer Wartung endet ein Termin nur, wenn er keinen weiteren Grund hat; mit dem Auftrag endet er immer.
- Überschneidung mit einem anderen Termin desselben Technikers: Hinweis, keine Sperre. Termine ohne Uhrzeit zählen nur bei Abwesenheit.
- Folgetermin: eigener Termin mit Anlage, Auftrag, Schritt, Arten, Techniker und Notiz des Termins; bei Wartung dasselbe Quartal. Er liegt nicht vor dem Termin.
- Wiederholung und Folgetermine oder mehrere Tage schließen sich aus. Schon Eingetragenes entfällt erst nach Rückfrage.

## Techniker (Ergänzung 30.12.2026)
Auftrag: „Wenn in Aufträgen Termine eingeplant werden, sollen diese für den betroffenen Techniker in den Kalender übernommen werden“. Gemeint ist der Kalender im Programm.
- `techniker`: ein Name als Text, mehrere als Liste (wie am Auftrag). ● Vorschlag im Auftrag: die Zugewiesenen der Anlage, sonst die des Auftrags. Ohne Eintrag gilt der Termin für die Zugewiesenen.
- ● Zuweisung geändert: Offene Termine ab heute folgen, wenn alle bisher Zugewiesenen eingetragen waren; sonst fallen nur Entfernte heraus. Vergangene, erledigte und von Hand anders besetzte bleiben.
- Verschieben und Löschen wirken überall, weil es ein Datensatz ist. Rechte unverändert: Mit „eigene Termine“ plant jeder eingetragene Techniker den Termin.
- Termine aus Anforderungen eines Einsatzes tragen Auftrag und Schritt.

## Oberfläche
- Ein Baustein für die drei Termin-Fenster (`web/js/terminzeit.js`): Zeit (Erster Tag, Letzter Tag, Uhrzeit von, bis), Tagesliste, Folgetermine, weitere Arten.
- Pflicht trägt `*`, Freiwilliges den Zusatz „optional“ (`optional: true` in `felder()`).
- Mehr als 10 Tage: Tagesliste eingeklappt.
- Ein Tag ohne Uhrzeit: Vorschlag „Arbeitszeit 08:00–17:00 übernehmen“; arbeitsfreier Tag: Hinweis.
- Listen und Kalender: Zeit von–bis, alle Arten, „Termin 2 von 3“; im Kalender nur die gewählten Tage.
