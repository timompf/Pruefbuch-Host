# Recherche 15.12.2026: Export der Anlagendaten aus der Herstellersoftware (Kurzfassung)

Grundsatz: Öffentlich belegt sind nur einige Menüpfade, meist aus Importanleitungen eines Drittanbieters (7systems/BMAcloud, Stände 2021–2024, mit Screenshots). Herstellerunterlagen liegen oft hinter dem Errichter-Login. Im Wiki belegte Schritte als „laut Anleitung, Stand …, bitte mit eigener Softwareversion prüfen“ formulieren; nicht Belegtes als „nach Handbuch des Herstellers exportieren; Datei unverändert hochladen“. Keine Menüpfade erfinden. Quellen am Artikelende nennen (Feld `quellen`).

## Esser (Honeywell) – tools 8000 (Art.-Nr. 789861)
- Software tools 8000 für System 8000, IQ8Control, FlexES Control, Compact; Programmierung über Feldbus- und Zentraleninterface PLus 789862.10 oder (IQ8Control) direkt per USB. Systemvoraussetzung u. a. BMZ ab Softwarestand V2.20, PC ab Windows 7; neuere Hardware braucht neuere tools-8000-Version → aktuelle Version installieren. Errichterebene für Funktionen an der Zentrale.
- Meldergruppen/Steuergruppen/Ansteuerungen je Anlage als .csv exportieren; Teilnehmer je Ring: Reiter „Übersicht Teilnehmer“ → „Datei / Export / .csv“. Vorher Programmierung ggf. aus der Zentrale auslesen, damit sie aktuell ist. Dateinamen nicht ändern. Bei mehreren Zentralen (essernet) je Zentrale. (BMAcloud „Einlesen Esser Files IQ8/FX“, 2023)
- Melderdaten-Ausdruck (PDF): tools 8000 kann Melderinformationen (Betriebsstunden, Voralarme, Alarme) abfragen und Protokolle drucken; Menü nicht öffentlich → nach Online-Hilfe erzeugen und über einen PDF-Drucker (z. B. „Microsoft Print to PDF“) speichern.
- Ereignisspeicher: bis 10.000 Ereignisse; Auslesen über tools 8000 und Speichern auf Datenträger belegt (Datenblatt IQ8Control C); an der Zentrale Errichterebene → ›EreignSp‹ (Drucken: letzte 200 Einträge). tools 8000 ab V1.06.3 / Betriebssoftware ab V3.01. Menü/Dateiformat des Exports nicht öffentlich.
- Quellen: esser-systems.com Produktseite tools 8000 (789861); esser-systems.com tools_8000.pdf; bmacloud.7systems.de/wp-content/uploads/2023/12/Einlesen-Esser-Files-IQ8-FX.pdf; Installationsanleitung IQ8Control C/M (798951).

## Hekatron – Integral IP / EvoxX, Integral Application Center (IAC)
- Zugriff mit Dongle, Passwort und Bediencode. Software ab 7.3 für Remote.
- Teilnehmerdaten (CSV): „Integral Analysis“ → Objekt mit Rechtsklick → „Teilnehmerdaten“ → oben „Drucken“ → „Liste drucken und als CSV Format speichern“ → OK. (BMAcloud „Hekatron Anschluss und einlesen“, 2024)
- Meldergruppen/Steuergruppen: Projekt öffnen → „Anwendungen“ → „IntegralDataCenter“ → Ansicht „Daten“ → unter BMZ „Meldergruppe“ → „Exportieren“ → „Tab getrennte Text-Datei“; Steuergruppen ebenso. Peripherieassistent mitstarten (sonst fehlt die Meldertyp-Info); vorher Arbeitsansicht in Dateiansicht speichern und Projekt speichern.
- EventBuffer/Revisionsliste: Export nicht öffentlich beschrieben → nach Handbuch.
- Betriebszeit: Datenblätter nennen bis 8 Jahre (MTD 533X), 7 Jahre (CMD 533X); wo sie im Export steht, nicht öffentlich (vermutlich Teilnehmerdaten).
- Hinweis: BC216 ist Labor Strauss, nicht Hekatron. Securiton/Schrack laufen bei uns unter Hekatron.
- Quellen: hekatron-brandschutz.de Poster Hekatron Remote; bmacloud.7systems.de/wp-content/uploads/2024/06/Hekatron-Anschluss-und-einlesen2.pdf; …/2024/01/Hekatron-Anschluss-und-einlesen.pdf

## Hertek – Penta (5000/6000), Penta ConfigTool BNW580, Penta ServiceTool 2.5
- ConfigTool nur mit Inbetriebnehmerschulung; ServiceTool aus dem Hertek-DMS (Login): überträgt Ereignisspeicher, Teilnehmer-History, Messwerte, Speichern „in unterschiedlichen Formaten“.
- Teilnehmer-Info: Penta ConfigTool → „Datei“ → „Exportieren“ → „Teilnehmer- und MG-Infos“ → kommagetrennte Datei mit Endung .txt. Bei vernetzten Zentralen je Zentrale. (BMAcloud „Hertek Anschluss und einlesen“, 2024)
- Ereignisspeicher (Excel): über Penta ServiceTool; Menü nicht öffentlich. Alternative Hertek Connect (Ereignisprotokoll mit Export).
- Quellen: hertek.de Produktseite BNW580; hertek.de „Neue Version 2.5 des Penta ServiceTools“; bmacloud.7systems.de/wp-content/uploads/2024/06/Hertek-Anschluss-und-einlesen4.pdf

## Notifier (Honeywell)
- NF300/NF3000/NF500/NF5000: Programmiersoftware NF5000-PK (ab Firmware V4.xy, Jahreslizenz); Service mindestens Passwortebene 3. Ereignisspeicher der Zentrale: letzte 600 Ereignisse.
- Steuermatrix: Reiter „System Parameter“ → „Steuermatrix“ → „Drucken“ → „In XLS-Datei speichern“ (Datei heißt wie die BMZ, im Ordner der Programmierdatei). Melder-/MG-Export als .xls (Menütext nicht verifizierbar). Datenbank .mdb und Ereignisse.txt: nicht öffentlich belegt → „Projektdatei/Ereignisspeicher nach Handbuch NF5000-PK sichern“. App NORA-NF3 exportiert Ereignisse (Excel).
- INSPIRE E10/E15: Inbetriebnahme-Handbücher nur im Kundenkonto auf notifier.de. PC-Konfigurationstool; Konfiguration auf USB-Stick speicherbar; Event History an der Zentrale mit Access Level 2 (Werkspasswort ändern!), > 10.000 Ereignisse. Export-ZIP (configuration.xml, labels.xml …) und xlsx-Ereignisspeicher: nicht öffentlich → „über das INSPIRE-Konfigurationstool bzw. USB-Export nach Inbetriebnahmehandbuch; ZIP unverändert hochladen, nicht entpacken“. Nicht verwechseln mit US-Panel INSPIRE N16 (VeriFire Tools).
- Quellen: notifier.de Produktseite NF5000-PK; bmacloud.7systems.de/wp-content/uploads/2024/03/Notifier-Anschluss-und-einlesen-V2.pdf; buildings.honeywell.com/gb/en/lp/notifier-inspire; Honeywell NOTIFIER Specification Guide (Juli 2024)

## Allgemein: Meldegruppenverzeichnis aus Word
- Tabelle markieren und kopieren → in Excel ab A1 einfügen → genau eine Kopfzeile, eine Zeile je Meldegruppe, verbundene Zellen auflösen, führende Nullen prüfen → oder direkt die .docx im Servicebuch importieren bzw. Zellen einfügen. CSV als „CSV UTF-8“ speichern (Umlaute).

## Empfehlung für die App
- Dateiendung und Trennzeichen tolerant erkennen (Hertek .txt statt .csv, Hekatron Tab-getrennt); bei unbekannter Datei klare Fehlermeldung mit Hinweis, welcher Export gemeint ist.
