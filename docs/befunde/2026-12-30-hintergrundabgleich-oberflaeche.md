# Prüfung der Oberfläche zum Abgleich im Hintergrund – 30.12.2026

Auftrag: nach dem Einbau die gesamte Oberfläche prüfen (Gestaltung, Bedienung, Barrierefreiheit).

**Umfang:** 56 Seiten am PC (1366 px) und Handy (390 px), hell und dunkel, erfundene Daten: automatische Prüfung nach WCAG 2.1 AA (axe-core), Tippflächen, Überbreite, Sichtprüfung der Bilder. Der neue Abschnitt zusätzlich in der nachgebildeten App (412 px, quer, 130 % Schrift, Tastatur). Nicht geprüft: echtes Handy, echte Vorlesehilfe, sämtliche Dialoge.

## Neuer Abschnitt „Abgleich im Hintergrund“
Keine Verstöße. Schalter 44 px hoch, mit Leertaste und Enter bedienbar, Fokus bleibt nach dem Umschalten, Stand steht als Wort da und nicht nur als Farbe.

## Behoben
| Befund | Wo | Gewicht |
|---|---|---|
| Nach Ablauf des automatischen Abmeldens zurück in der App: Ein schneller Tipp hielt die Anmeldung offen | `web/js/app.js` | mittel |

## Offen (bestand schon vorher)
| Befund | Gewicht |
|---|---|
| Hauptmenü am PC: „Einstellungen“ steht bei 1366 px für Administratoren allein in einer zweiten Zeile | gering |
| Blockschaltbild am Handy: „+“ des Zooms steht getrennt unter „−“ und „100 %“ | gering |
| Handy, unter 44 px hoch: Sortierköpfe der Statistik (18 px), aufklappbare Zeilen (24 bis 36 px), kleine Knöpfe (34 px); erfüllt WCAG 2.1 AA, aber nicht die eigene Vorgabe | gering |
| Auftragskopf am Handy: Marke „läuft“ steht in einer dritten Zeile unter dem gekürzten Titel | gering |
| Zwei Namen für Vorlesehilfen weichen vom sichtbaren Text ab (Symbole im Blockschaltbild und Ringplan) | gering, Symbole bleiben nach Vorgabe unverändert |

Keine Seite mit Überbreite, kein Verstoß beim Kontrast von Text. Sonst kein Befund.
