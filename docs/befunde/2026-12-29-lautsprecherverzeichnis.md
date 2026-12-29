# Prüfung der Oberfläche mit Lautsprecherverzeichnis – 29.12.2026

Auftrag: Nach dem Einbau von Lautsprecherverzeichnis und Planerkennung die gesamte Oberfläche prüfen (Gestaltung, Bedienung, Barrierefreiheit).

**Umfang:** 59 Seiten des Programms und 9 neue oder geänderte Ansichten und Dialoge, PC (1366 px) und Handy (390 px), die neuen auch dunkel, mit erfundenen Daten. Automatische Prüfung nach WCAG 2.1 AA (axe-core), Messung von Tippflächen, Schriftgrößen und seitlichem Überlauf, Sichtprüfung der Bilder. Nicht geprüft: echte Vorlesehilfe, echtes Android-Gerät. Grundlage ist die Prüfung vom selben Tag (`2026-12-29-oberflaeche.md`).

## Behoben

| Befund | Wo | Gewicht |
|---|---|---|
| Bildausschnitte unsicher gelesener Lautsprecher blieben leer | `web/js/lautsprecher.js` | hoch |
| „Unsicher gelesen“ stand unter dem Vorschlag, am Handy erst nach langem Rollen | `web/js/lautsprecherplan.js`, `planerkennungui.js` | hoch |
| Blockschaltbild der Lautsprecherlinien bot „Meldegruppen / Import …“ an | `web/js/bsbeditor.js` | mittel |
| Dasselbe hieß „Bauform“ und „Lautsprechertyp“ | `web/js/lautsprecherui.js`, `lautsprecherplan.js` | mittel |
| Kästchen mit 13 px (Unsicheres, „alle Marker wählen“) | `web/app.css` | mittel |
| Dateiauswahl am Handy 37 px, „Vorschau“ im Dokument 30 px hoch | `web/app.css` | gering |
| Geräte im Blockschaltbild: vorgelesener Name enthielt die sichtbare Nummer nicht | `web/js/bsbeditor.js` | gering |

## Bewusst nicht geändert

- **Beschriftung der Quartalsfelder Q1–Q4** (3,6 bis 4,4:1; gefordert 4,5:1): einziger verbliebener Kontrastfehler im ganzen Programm, Entscheidung des Auftraggebers offen.
- **Bildausschnitte** stehen so wie im Plan; bei quer aufgenommenen Plänen steht auch der Ausschnitt quer.
