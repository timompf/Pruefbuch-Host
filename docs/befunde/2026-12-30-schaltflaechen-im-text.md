# Prüfung der Oberfläche – 30.12.2026

Auftrag: Schaltflächen im Text verkleinern, danach die gesamte Oberfläche prüfen (Gestaltung, Bedienung, Barrierefreiheit).

**Umfang:** 117 Seiten samt Dialogen und aufgeklappten Abschnitten, PC (1366 px) und Handy (390 px), helles Design, erfundene Daten. Zeilenhöhen gemessen, automatische Prüfung nach WCAG 2.0 bis 2.2 AA (axe-core), Sichtprüfung der Bilder. Nicht geprüft: echte Vorlesehilfe, echtes Android-Gerät; das dunkle Design nur in Stichproben (Prüfpunkte).

## Behoben

| Befund | Wo | Gewicht |
|---|---|---|
| Rund 30 Schaltflächen im Text, am PC 26 bis 32 px, am Handy 44 bis 50 px hoch bei Zeilen von 19 bis 22 px | `web/app.css`, `web/js` | mittel |
| Zwei Aktionen mitten im Hinweis (interner Auftrag) | `web/js/anlage.js` | mittel |
| Lange Überschrift der Editoren brach am Handy unter „← Zurück“ um, mit ungleichem Abstand | `web/app.css` | gering |
| Schrittliste im Auftrag: Zeilen mit Zusatz höher als die übrigen | `web/app.css` | gering |
| Verweis „Hilfe“ nur 16 px hoch | `web/app.css` | gering |

## Offen

| Befund | Wo | Gewicht |
|---|---|---|
| Marken „4 Mängel“, „1 Auftrag“ am PC 19 px statt 24 px (nur WCAG 2.2) | Objektseite | gering |
| Rahmen der Eingabefelder 1,4:1 statt 3:1 (bekannt seit 25.12.2026) | alle Formulare | mittel |

Die automatische Prüfung fand keine fehlenden Beschriftungen und keine zu schwachen Textkontraste.
