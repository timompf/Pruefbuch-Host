# Entwurf: Steuerungen und Steuergruppen ausbauen (29.12.2026)

Auftrag Timon, 29.12.2026: Import der Steuerungen aus den Herstellerdateien prüfen, dabei das Anlegen von Steuergruppen erweitern; weitere Steuerungsarten, auch für Übertragungen (Störungsübertragung nicht mehr als „ÜE-Meldung“); 24 V / 12 V schaltend; weitere nützliche Angaben; in der Übersicht auf den ersten Blick mehr sehen, ein einfacher Klick öffnet nicht mehr das Bearbeiten.

## Befund Import (Stand 1.31.0)
| Datei | Was verloren ging |
|---|---|
| Esser Anlagenreport (PDF) | Steuergruppen, die auf einem Koppler liegen, erschienen **gar nicht** im Vorschlag (Koppler gilt als „Modul“). Nummer, Kontaktart, Konfiguration und „Ansteuerung durch“ wurden gelesen bzw. überlesen, aber nie übernommen. ÜE-Zuordnung der Meldergruppen blieb ungenutzt. |
| Hekatron DataCenter | Nummer, Überwachung, Teilzentrale, Modul/Position/Anschluss wurden gelesen, aber nicht übernommen. |
| Hekatron Teilnehmerdaten (XML) | Je Gerät nur der erste Ausgang (BX-REL4 hat vier); Module mit Ein- **und** Ausgängen galten nur als Eingang; Gruppen hießen „Steuergruppe 1“ statt nach ihrer Nummer. |
| Hekatron Subscriber data (CSV) | Nummer nicht übernommen. |
| Hertek | Relais- und Ausgangsmodule galten als „Modul“; die Fassung mit Komma lieferte keine Steuerungen. |
| Notifier NF | Relaismodule fielen weg. |
| Notifier INSPIRE | FARE (Brandmeldung) und FRE (Störungsmeldung) wurden nur als Gerät „ÜE“ vorgeschlagen, nicht als Übertragungen; Schlüsseldepot-Ausgang ebenso; Art des Signalgebers und Überwachung fehlten. |
| alle | Art nur „Brandschutzklappe“, „Sirene“, „Blitzleuchte“, „ÜE-Meldung“ oder „Sonstiges“. Schon übernommene Gruppen bekamen bei einem späteren Import nie etwas dazu. |

## Entscheidungen
1. **Steuerungsarten in Gruppen** (`web/js/steuerarten.js`): Übertragung und Meldungen · Feuerwehr · Alarmierung · Rauch und Lüftung · Türen und Tore · Aufzüge · Löschen · Technik. Eigene Arten unter Einstellungen › Kataloge › Auswahllisten.
2. **Übertragung je Meldung eine Art:** Brand, Störung, Abschaltung, Sabotage, Technik. „ÜE-Meldung“ bleibt für Altbestand und zusammengeführte Meldungen; angezeigt wird, was sich aus der Meldung ergibt. Kein Umschreiben gespeicherter Daten.
3. **Ausgang** getrennt von der Art: potentialfrei · 24 V schaltend · 12 V schaltend · 230 V schaltend · Bus/Schnittstelle. Dazu Kontaktart (auch Wechsler), Ruhe-/Arbeitsstrom, Leitungsüberwachung, Rückmeldung, Strom je Ausgang (nur mit Spannung), am FBF abschaltbar (nicht bei Übertragung, Schlüsseldepot, Feuerwehr-Blitzleuchte), zuständige Firma, Nummer und Zentrale.
4. **Der Import ergänzt nur leere Felder.** Von Hand Eingetragenes bleibt. Platzhalternamen („Steuerung 1101“) ersetzt ein späterer Import. Eine Spannung wird nur übernommen, wenn sie aus der Datei oder dem Gerätetyp sicher folgt – sonst bleibt „Ausgang“ offen und ist als fehlend markiert.
5. **Wiedererkennen:** gleiche Teilnehmer → gleiche Zentrale und Nummer → gleiche Übertragung → ähnlicher Name.
6. **Übersicht als Liste** statt Karten: je Gruppe eine Zeile mit Nummer, Name, Art, Auslöser, Ausgang, letzter Prüfung. Klick klappt die Einzelheiten auf; „Bearbeiten“ ist ein Knopf darin. Dieselbe Liste an der Anlage und im Vorgang.

## Verworfen
- **Karten mit mehr Text:** Werte stehen nicht untereinander, Vergleichen fällt schwer.
- **Liste links, Einzelheiten rechts:** die Zeile links würde zu schmal für Auslöser und Ausgang; in „Nebeneinander“ entstünden drei Spalten.
- **24 V als Steuerungsart:** eine Sirene kann potentialfrei oder mit 24 V angesteuert sein – das sind zwei Angaben.

## Quellen
- FARE = Fire Alarm Routing Equipment, FRE = Fault Routing Equipment: Installationsanleitung NOTIFIER INSPIRE E10/E15.
- BX-REL4 vier potentialfreie Wechsler: Datenblatt Schrack Seconet. IQ8FCT potentialfreier Kontakt, als Schließer oder Öffner einstellbar: Installationsanleitung Esser. esserbus-Koppler 4 Gruppen/2 Relais, wahlweise überwacht: Produktinformation Esser.
- FSD-Ansteuerung und Blitzleuchte gelten nicht als Brandfallsteuerung und dürfen am FBF nicht abschaltbar sein: TAB Feuerwehr Dortmund 07/2025, 3.1 (3) – örtliche Regel, deshalb nur ausgeblendet, nicht gesperrt.
