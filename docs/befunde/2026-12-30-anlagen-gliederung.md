# Prüfung: Auftrag mit mehreren Anlagen (30.12.2026)

Auftrag: Anlagen im Auftrag deutlicher trennen, danach die gesamte Oberfläche des Auftrags prüfen (Gestaltung, Bedienung, Barrierefreiheit nach WCAG 2.1 AA).

**Umfang:** 16 Seiten eines erfundenen Auftrags am PC (1300 px) und am Handy (390 px), Übersicht und Schritte zusätzlich dunkel, im Aufbau „Nebeneinander“ und bei 320 px. Automatische Prüfung mit axe-core, dazu Tastaturweg, Größe der Bedienelemente, Überlauf und Durchsicht der Bilder. Vorlesehilfen wurden nicht mit echten Geräten geprüft. Der Auftrag enthält absichtlich eine Anlage mit sehr langem Namen, eine auf dem Gerät fehlende, eine fremde und einen Vorgang ohne Anlage.

## Was trägt
- Die Anlage ist in Leiste und Übersicht auf den ersten Blick die obere Ebene; beide zeigen dieselbe Gliederung.
- Eine rote Hauptaktion („Weiterarbeiten“), Stand immer als Wort oder Zeichen und nicht nur als Farbe.
- Kein Kontrastfehler, hell wie dunkel. Alle Bedienelemente der Leiste mit Tastatur erreichbar, Fokus sichtbar.

## Behoben
| Befund | Gewicht |
|---|---|
| „Übergabe an den Betreiber 2“ stand unter einer Anlage, die nur eine Übergabe hat: Zählung jetzt je Anlage, Listen und Filter nennen die Anlagennummer | hoch |
| Handy: Die Zeile oben schnitt die Anlagennummer ab, „‹ ›“ nannte nur den Anfang des Anlagennamens | hoch |
| Ab vier Anlagen war auch die mit dem laufenden Schritt zugeklappt | mittel |
| Langer Anlagenname brach in der Leiste mitten im Wort um | mittel |
| Handy: Links zu Schritten 34 px, zu Anlagen 20 px, Dateien je Schritt 15 px, Hinweis „gleichzeitige Änderung“ und Kennzahlen 28 px hoch, jetzt mindestens 44 px | mittel |
| Handy: „Gehört zu“ in den Notizen machte die Seite mit Anlagennummern 9 px zu breit | mittel |
| Auf dem Gerät fehlende Anlage war verlinkt und bot „＋ Schritt“ an; „Auftragsdaten“ zählte sie nicht mit | mittel |
| Leiste und Übersicht hatten gleichnamige Bereiche, Notizen übersprang eine Überschriftenebene, Spalten ohne Namen in Aufgaben, Terminen, Prüfung | gering |
| Codedurchsicht: Mängel, Fotos, „Fertig melden“ und „Mein Bereich“ nennen bei gleichen Schritten die Anlagennummer; abgebrochene Schritte zählen nicht als offen; „＋ Schritt“ bleibt im abgeschlossenen Auftrag erreichbar | mittel |
| Grauer Rest links neben dem markierten Eintrag „Dokumentation“ oder „Abschluss“ | gering |

## Offen
- **Lange Leiste:** Ab etwa sechs Anlagen muss man in der Leiste rollen, auch zugeklappt.
- **„Hilfe“ und Links im Fließtext** bleiben am Handy kleiner als 44 px. WCAG 2.1 AA verlangt das nicht.
- **„Je Anlage“** unter „Arbeiten“ (Stunden und Material je Anlage) steht weiter getrennt von den Blöcken der Anlagen.
