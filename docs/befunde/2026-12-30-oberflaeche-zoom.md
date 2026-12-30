# Prüfung der Oberfläche – 30.12.2026 (Pläne, Dokumente, Hinweis beim Laden)

Auftrag: Pläne und Dokumente überall zoomen und bewegen, Hinweis statt kaputtem Bild, danach die gesamte Oberfläche prüfen (Gestaltung, Bedienung, Barrierefreiheit).

**Umfang:** 60 Seiten am PC (1300 px) und 59 am Handy (390 px) mit erfundenen Daten: WCAG 2.1 AA automatisch (axe-core), Tippflächen, Überlauf, kaputte Bilder, Sichtprüfung der Bilder. Plan-, Bild- und Vorschaufenster zusätzlich dunkel. Nicht geprüft: echte Vorlesehilfe, echtes Handy.

## Behoben

| Befund | Wo | Gewicht |
|---|---|---|
| Plan aus der Melder-Matrix ließ sich am Handy weder bewegen noch mit zwei Fingern zoomen | `web/js/planpopup.js` | hoch |
| Dateien ließen sich in der App nicht öffnen | `web/js/dateifenster.js` | hoch |
| Fehlender Plan zeigte ein kaputtes Bild mit Markern ohne Bezug | `web/js/bildladen.js` | hoch |
| Leiste und Plan passten am Handy nicht zusammen ins Fenster, die Leiste brach um | `web/app.css` | mittel |
| Nach dem Drehen des Handys stand der gesuchte Melder außerhalb des Ausschnitts | `web/js/zoomflaeche.js` | mittel |
| Blockschaltbild im gesperrten Dokument nicht mit der Tastatur zu rollen | `web/js/bsbeditor.js` | mittel |
| Gesperrtes Blockschaltbild hieß „bearbeiten“ und riet zu „＋ Gerät“ | `web/js/bsbeditor.js` | gering |
| Spaltenköpfe zum Sortieren am Handy nur 18 px hoch (Statistik) | `web/app.css` | gering |
| Auftrag ohne Nummer: Verweis ohne Text (Anlage › Vorgänge) | `web/js/anlage.js` | gering |

## Gut

- Keine Seite läuft über den Rand, kein Kontrast unter 4,5:1, alle übrigen Tippflächen am Handy mindestens 40 px.
- − · Wert · ＋ · Einpassen stehen in jeder Ansicht in derselben Reihenfolge.
- Der Hinweis nennt Grund und Folge; Vorlesehilfen lesen ihn einmal vor, nicht bei jedem Versuch.

## Offen (Vorschlag)

- **Plan-Editor am Handy:** Wer nur nachsehen will, muss an den Einstellungen vorbei bis zum Plan rollen. Vorschlag: Einstellungen am Handy eingeklappt beginnen.
- **PDF in der App** öffnet im PDF-Programm des Handys. Ein eigenes Fenster bräuchte ein Zusatzpaket oder die Umwandlung am Server.
