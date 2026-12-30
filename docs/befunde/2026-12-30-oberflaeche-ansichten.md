# Prüfung der Oberfläche – 30.12.2026

Auftrag: Ansichten der Inbetriebnahme, der Wartung und aller übrigen Vorgänge angleichen, danach die gesamte Oberfläche prüfen (Gestaltung, Bedienung, Barrierefreiheit).

**Umfang:** 124 Ansichten, davon 46 laufende und abgeschlossene Vorgänge aller Arten, mit erfundenen Daten: PC (1366 px), Handy hoch (390 px) und quer (844 × 390), dunkel, 130 % Schrift, Aufbau „Wie die App“. Automatische Prüfung nach WCAG 2.1 AA (axe-core, PC hell und dunkel, Handy hell), Messung von Tippflächen, Schriftgröße und Überlauf, Sichtprüfung der Bilder. Nicht geprüft: echte Vorlesehilfe, echtes Android-Gerät, die Dialoge einzeln (zuletzt am 29.12.2026).

## Behoben

| Befund | Wo | Gewicht |
|---|---|---|
| Vorgang wechselt mit Plan oder Dokument Leiste, Kopf und Bedienung | `web/js/app.js`, `auftrag.js` | hoch |
| Haken an „Melder“, obwohl kein Melder im Prüfumfang ist | `web/js/ibn.js` | mittel |
| Textblöcke im Dokument ohne Namen (WCAG 4.1.2) | `web/js/dokumenteditor.js` | mittel |
| Spaltenköpfe der Statistik am Handy 18 px, aufklappbare Zeilen 24 bis 36 px hoch | `web/app.css` | mittel |
| Leiste „Angaben“, Überschrift „Übersicht“ | `web/js/ibn.js` | gering |
| „Inbetriebnahme 2“ brach im Kopf vor der Nummer um | `web/js/auftrag.js`, `web/app.css` | gering |
| Wartung und Inspektion in drei Spalten | `web/js/pruefung.js` | hoch |
| Offene Punkte fehlen in der Leiste bei Wartung, Inspektion, Aufschaltung | `web/js/auftrag.js` | mittel |
| Anlagenänderung: „Anlage“ und „Abschluss“ unter dem Strich, Mängel mal oben, mal unten | `web/js/phasen.js` | mittel |
| Handy: „‹ ›“ überspringt die Abschnitte der Prüfpunkte | `web/js/wischen.js` | mittel |
| Handy: Zahl der offenen Punkte bei langem Namen in der Wahl abgeschnitten | `web/js/auftragsnav.js`, `web/app.css` | gering |
| Handy, 130 % Schrift: „Bauliche Änderungen“ 102 px zu breit | `web/app.css` | gering |

## Offen

- **Melder-Matrix am Handy:** „alle ✓“ und „⋯“ je Gruppe sind 34 px hoch. Arbeitselement, daher unverändert.
- **Handy quer:** „OK“ und „Nicht OK“ der Prüfpunkte sind 40 px hoch. Arbeitselement, daher unverändert.
