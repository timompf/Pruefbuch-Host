# Prüfung der Oberfläche – 29.12.2026

Auftrag: Netzteil-Dialog überarbeiten, danach die gesamte Oberfläche prüfen (Gestaltung, Bedienung, Barrierefreiheit).

**Umfang:** 119 Seiten und Dialoge, PC (1366 px) und Handy (390 px), hell und dunkel, mit erfundenen Daten. Automatische Prüfung nach WCAG 2.1 AA (axe-core), Messung der Tippflächen, Sichtprüfung der Bilder. Nicht geprüft: echte Vorlesehilfe, echtes Android-Gerät.

## Behoben

| Befund | Wo | Gewicht |
|---|---|---|
| Dialog „Netzteil“: 21 gleichrangige Felder, Ergebnis am Handy ganz unten | `web/js/netzdialog.js` | hoch |
| Enter auf einer Auswahl konnte „Löschen“ auslösen | `web/js/kern.js` | hoch |
| Erledigte und stornierte Zeilen blass (2,3 bis 3,3:1) | `web/app.css` | mittel |
| Felder ohne Namen: Melder-Tabelle im Vorgang, Einheit in Rechnungspositionen, Techniker bei Terminen | `web/js/ibnanlage.js`, `anlage.js`, `app.js` | mittel |
| Handy-Zeile „Abschnitte“: vorgelesener Name wich vom sichtbaren Text ab | `web/js/auftragsnav.js` | mittel |
| × im Dialog nur 25 px | `web/app.css` | mittel |
| Plan und gesperrte Dialoge nicht mit der Tastatur zu rollen | `web/js/planeditor.js`, `kern.js` | mittel |
| Kästchen mit 13 px, aufklappbare Zeilen mit 22 px, Marken mit Verweis am Handy mit 19 px | `web/app.css` | gering |
| Gewählter Stand in „Zu klären“ ohne passende Rolle | `web/js/klaerungsansicht.js` | gering |
| „offen“ im Notdienstplan anders vorgelesen als gezeigt | `web/js/notdienstseite.js` | gering |
| „· 5 offen“ brach im Seitenmenü um, „1 Adressen“ | `web/app.css`, `kunde.js` | gering |

## Bewusst nicht geändert

- **Beschriftung der Quartalsfelder Q1–Q4** (3,6 bis 4,4:1 hell, 4,05:1 dunkel; gefordert 4,5:1): vom Auftraggeber am 29.12.2026 freigegeben und angehoben (mindestens 4,5:1).
- **Symbole im Blockschaltbild** ohne eigenen Namen für Vorlesehilfen: Symbole bleiben unverändert (Vorgabe vom 22.12.2026).
