# Entwurf: „Abgleich“ und „Geräte“ in den Einstellungen trennen

Auftrag Timon, 30.12.2026: die Einstellungen aufteilen, vor allem Server und Abgleich, damit Benutzer die Einstellungen für den Abgleich besser erreichen. Gewählt am 30.12.2026: „Zwei Punkte: Abgleich und Geräte“.

## Ausgangslage
In der App war „Abgleich“ eine Seite von rund 3 000 px Höhe mit acht Themen, darunter Updates. Im selben Menüpunkt lag die Verwaltung aller Geräte.

## Geprüfte Wege
| Weg | Für | Gegen |
| --- | --- | --- |
| **Zwei Punkte (gewählt)** | eigenes Gerät und Verwaltung getrennt, Abgleich weit oben | siebter Menüpunkt, weicht von der Gliederung vom 22.12.2026 ab |
| Ein Punkt mit mehr Seiten | sechs Punkte bleiben | für Administratoren sieben Seiten, am Handy hintere unter „Mehr“ |

## Seiten
| Adresse | Inhalt | Wer, wo |
| --- | --- | --- |
| `abgleich` Stand | letzter Abgleich, Offenes, Sperrfrist, Hintergrund, mobile Daten, Abgleichsdatei | alle |
| `abgleich/verbindung` | Server, Weg, Bluetooth, Laptop bzw. App | alle, nur App und Laptop |
| `abgleich/daten` | Umfang, Speicher, Bestand, bereinigen, alles neu laden | alle |
| `abgleich/konflikte` | wie bisher | ab Projektleiter, nur am Server |
| `geraete`, `geraete/kopplung`, `geraete/vorgaben` | Listen, Kopplung, Vorgaben | Recht „geraete“, nur am Server |
| `info` | dazu Updates von App und Laptop | alle |

- Unverschlüsselte Verbindung und abgelehnte Änderungen stehen auf „Stand“, weil sie den Abgleich aufhalten.
- Alte Adressen führen zur neuen Stelle; „Geräte“ ohne Recht öffnet „Abgleich“.
- „Server & Sicherung“ bleibt mit seinen sieben Seiten.

## Nicht Teil davon
Rechte, Fristen, Abläufe und Schnittstellen.
