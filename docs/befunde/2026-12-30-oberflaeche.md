# Prüfung der Oberfläche – 30.12.2026

Auftrag: Ansichten der Inbetriebnahme angleichen, danach die gesamte Oberfläche prüfen (Gestaltung, Bedienung, Barrierefreiheit).

**Umfang:** 78 Ansichten mit erfundenen Daten: PC (1366 px), Handy hoch (390 px) und quer (844 × 390), dunkel, 130 % Schrift, Aufbau „Wie die App“. Automatische Prüfung nach WCAG 2.1 AA (axe-core, PC hell und dunkel, Handy hell), Messung von Tippflächen, Schriftgröße und Überlauf, Sichtprüfung der Bilder. Nicht geprüft: echte Vorlesehilfe, echtes Android-Gerät, die Dialoge einzeln (zuletzt am 29.12.2026).

## Behoben

| Befund | Wo | Gewicht |
|---|---|---|
| Vorgang wechselt mit Plan oder Dokument Leiste, Kopf und Bedienung | `web/js/app.js`, `auftrag.js` | hoch |
| Haken an „Melder“, obwohl kein Melder im Prüfumfang ist | `web/js/ibn.js` | mittel |
| Textblöcke im Dokument ohne Namen (WCAG 4.1.2) | `web/js/dokumenteditor.js` | mittel |
| Spaltenköpfe der Statistik am Handy 18 px, aufklappbare Zeilen 24 bis 36 px hoch | `web/app.css` | mittel |
| Leiste „Angaben“, Überschrift „Übersicht“ | `web/js/ibn.js` | gering |
| „Inbetriebnahme 2“ brach im Kopf vor der Nummer um | `web/js/auftrag.js`, `web/app.css` | gering |

## Offen

- **Wartung:** Leiste des Auftrags, Prüfschritte und Inhalt stehen in drei Spalten. Vorschlag: Prüfschritte wie die Prüfpunkte oben wählen (`docs/TODO.md`).
- **Melder-Matrix am Handy:** „alle ✓“ und „⋯“ je Gruppe sind 34 px hoch. Arbeitselement, daher unverändert.
- **Handy quer:** „OK“ und „Nicht OK“ der Prüfpunkte sind 40 px hoch. Arbeitselement, daher unverändert.
- **Handy, 130 % Schrift:** „Anlage“ im Vorgang ist 7 px breiter als der Bildschirm.
