# Serverprotokoll – Entwurf (30.12.2026)

Auftrag Timon: „sollte generell weiter ausgebaut werden“. Freigegeben am 30.12.2026.

## Ziel
Nachvollziehen, wer am Server wann was verwaltet hat, mit vorher und nachher. Leicht zu filtern, begrenzt aufbewahrt.

## Ansätze
1. **Tabelle `verlauf` erweitern (gewählt):** alte Einträge und alle bisherigen Aufrufe bleiben, neue Spalten für Bereich, Adresse, Änderungen, Anzahl.
2. Eigene Tabelle daneben: sauberer getrennt, aber zwei Verläufe und eine Übernahme.
3. Protokolldatei: einfach, aber nicht filterbar und ohne Rechte im Programm.

## Bereiche und Fristen
| Bereich | Aufbewahrung | Ereignisse |
|---|---|---|
| Anmeldung | 90 Tage (30, 60, 90, 180, 365) | Anmeldung, Fehlversuche, Sperre, Abmeldung durch Person oder Server, ungültige Kopplungscodes |
| Konten & Rechte | 2 Jahre (1, 2, 3, 5) | Benutzer, Rolle, Rechte, Startpasswort, Registrierung, Vorgaben der Rollen |
| Geräte | 2 Jahre | Kopplung, Sperre, Umbinden, Fernlöschung, Frist und Name eines Geräts |
| Einstellungen | 2 Jahre | Vorgaben, Kataloge, Checklisten, Notdienst, Aufbewahrung des Protokolls, E-Mail-Zugang |
| Import & Löschen | 2 Jahre | Kunden- und Anlagenimport, Gelöschtes, Wiederhergestelltes, Zusammengeführtes |
| Server | 2 Jahre | Sicherung (auch fehlgeschlagen), neue Version, Updates, Export, Mail gesendet, Einsicht ins Protokoll |

- Gekürzt wird nachts. Die Fristen stellt nur ein Administrator ein; die Änderung steht im Protokoll.
- Fehlversuche: je eingetipptem Namen und Adresse ein Eintrag je 10 Minuten mit Anzahl. Bei sehr vielen verschiedenen Namen einer Adresse ein Sammeleintrag; bestehende Konten werden immer genannt.
- Lange Listen: nur wie viele Einträge dazukamen und wegfielen.
- Mail: Betreff und Anzahl der Empfänger.
- **Nicht im Protokoll:** Passwörter, Schlüssel, Codes, Lesezugriffe, einzelne Prüf- und Auftragseingaben, Inhalte von Notizen, Standorte, normale Abgleiche.

## Einsicht
- Neues Verwaltungsrecht „Serverprotokoll ansehen“ (`protokoll`), ab Werk nur Administrator; dazu Sicht auf alle Anlagen.
- Einsicht (je Person und Tag einmal) und Export stehen selbst im Protokoll. Einträge lassen sich im Programm weder ändern noch löschen.

## Oberfläche
Einstellungen › Server & Sicherung bekommt zwei Abschnitte: „Zustand & Sicherung“ und „Serverprotokoll“ (nur am Server). Filter Zeitraum, Bereich, Person, Suche ab 2 Zeichen; zuerst 100 Einträge; „Als CSV speichern“ mit den gesetzten Filtern; „Aufbewahrung“. Bisheriges Design, Hilfeseite im Wiki.

## Grenzen
Gekoppelte Geräte behalten ihren kurzen eigenen Verlauf ohne die neuen Angaben.
