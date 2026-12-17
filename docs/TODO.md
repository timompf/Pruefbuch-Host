# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`. Erledigte Entwürfe und Pläne werden entfernt; sie bleiben im Git-Verlauf.

## In Arbeit
- (nichts)

## Geplant
- Grenze aus P4: Die JS-Regeln (`abschluesseZusammenfuehren` in `web/js/abschluss.js`) dienen nur dem Gleichlauf mit dem Server bzw. den Tests – die Oberfläche führt selbst nicht zusammen
- Zurückgestellt aus K1: Browsertests für die Neuerzeugung aus „Verworfenen übernehmen“ und für den Filter doppelter Mängel im IBN-Protokoll
- Zurückgestellt aus P3: `hvTab` erst ab der Kopfzeile anwenden; Vorschau-Format „Hekatron (Tabulator)“; Querverweis auf fehlenden Wiki-Artikel im Anleitungsfenster mit Hinweis statt Hash-Wechsel; Überblick-Artikel um Hertek-Tabulator und Bedienung des Anleitungsfensters ergänzen; Quellen im Artikel „Tabellen und Word“
- Zurückgestellt aus P3: Menüpfade in den Import-Artikeln (Herstellerprogramme tools 8000, Hekatron, Hertek, Notifier) mit den eigenen Programmversionen prüfen und ggf. berichtigen – **Timon**
- Zurückgestellt aus P3: Spuren für den Hinweis bei nicht erkannter Datei sind breit („Knoten“ → Hertek, „Integral“ → Hekatron) und können bei fremden Dateien den falschen Hersteller nennen – bei Bedarf enger fassen (`importHinweis` in `web/js/importe.js`)
- Zurückgestellt aus P2: Konfliktzeilen für Steuergruppen enthalten noch die ganze Liste – Konflikte je Id in Einstellungen › Konflikte
- Zurückgestellt aus P2: Anlagentechnik schlägt nur Steuergruppen vor, keine Geräte-Vorschläge; einen offenen Vorschlag bearbeitet jeweils nur ein Gerät
- Zurückgestellt aus P1: Ringnamen bei kollidierenden Zentralen („1-A“/„1A“) können zwischen IBN und Anlagentechnik auseinanderlaufen – `ringeZuFeldern` (bsbeditor.js) mit `a.teilnehmer._feld` vorbelegen
- Zurückgestellt aus P1: eingeschränktes Konto ändert einen gelöschten Datensatz einer nicht sichtbaren/gelöschten Anlage → 403 ohne Konflikteintrag im Browser; Wiederherstellen solcher Datensätze nur mit voller Sicht
- Zurückgestellt aus P1: Netzteil-Liste je Eintrag (`listenBasis` für `netz`, bisher ganze Liste)
- Zurückgestellt aus P1: `F.darf` in `melderImportDialog` ohne `pid` prüfen
- Zurückgestellt aus P1: Netzteil-Dialog – Typ suchen wie im Geräte-Dialog
- Zurückgestellt aus P1: restliche feste Wartezeiten in `tests/browser_liste1312.py` und `browser_liste1412.py` durch Bedingungen ersetzen
- Zurückgestellt aus P1: wackelige Browsertests `browser_liste1212`, `browser_kopplung`, `sicherheit_test` (`umbinden…`) stabilisieren
- Symbole FSD/FSE/Blitzleuchte nach DIN 14034-6 prüfen, sobald die Norm vorliegt – **Timon**
- Zurückgestellt aus P5: Langer Druck (Finger, 0,4 s) nur synthetisch getestet – am Android-Gerät ausprobieren – **Timon**
- Zurückgestellt aus P5: „Auf Blatt …“ gibt es nur für Geräte außerhalb der Ringe
- Zurückgestellt aus P5: „Alle automatisch“ wirkt auf das am meisten sichtbare Blatt
- Zurückgestellt aus P5: Leitungen weichen festen Geräten nicht aus (Kreuzungen werden nur gemeldet)
- Zurückgestellt aus P5: Ein überdecktes automatisches Gerät rückt in seiner Spalte nach unten
- Zurückgestellt aus P5: Ringleitungen zu festen Teilnehmern laufen waagerecht–senkrecht–waagerecht
- Zurückgestellt aus P5: `bsbErzeugen(o.altBild)` hat keinen Aufrufer – „Erzeugen“ legt immer ein neues Dokument an
- Zurückgestellt aus P5: Reihenfolge per Ziehen (D5) folgt im Lastenheft vom 16.12., Schritt 5
- Zurückgestellt aus P5: `pos` liegt im ganzen Feld `bild`: Verschieben zwei Geräte offline im selben Blockschaltbild, gilt die spätere Fassung, die andere landet unter Konflikte. Später ein Feld je Gerät, z. B. `bpos_<id>`
- Zurückgestellt aus P5: Jeder Druck auf eine Pfeiltaste speichert das ganze Bild. Später zusammenfassen
- Zurückgestellt aus P5: Jedes Gerät hat `tabindex=0`; bei großen Ringblättern wäre ein „roving tabindex“ besser
- Zurückgestellt aus P5: Netzteile werden mit ihrem Modul gezeichnet und haben keine eigene Position; `posUebernehmen` ordnet über `netzId` zu, das bleibt vorerst ohne Wirkung
- Lagerverwaltung – Paket P6 des Plans: vorerst nicht begonnen, der Auftraggeber passt den Plan an (Lastenheft beim Auftraggeber, nicht im Repository)

## Erledigt
- K1 „Zweiter Abschluss – Nachträge“: „erneut prüfen“ bleibt, Checklistenpunkte je Punkt mit Konflikt, Festschreiben bleibt, abweichende Unterschrift als Konflikt statt verworfen, Wiederholung nur über frühere Unterschriften, Storno sperrt die Neuerzeugung, Protokoll gleich nach dem Abgleich neu erzeugt, Hinweis auch bei Zusammenführung am Server, Konflikte am Gerät nicht doppelt, Spalte „Feld“ lesbar (Branch `fix/revision-nachtrag`)
- Paket P5 „Blockschaltbild: Geräte frei verschieben“: Geräte mit Maus oder Finger ziehen, Tastatur, „Automatisch setzen“ und „Auf Blatt …“, „Alle automatisch“, Warnung bei Überschneidung (Branch `feature/blockschaltbild-frei`)
- Paket P4 „Zweiter Abschluss wird Revision“ (Entscheidung B2, auch für Einsätze): zweiter Abschluss am Server und am gekoppelten Gerät als Revision R0n, Toast, Hinweis „wird gerade erstellt“ mit Sperre von PDF/E-Mail, Protokoll automatisch neu erzeugt, Konflikte „zweiter Abschluss“ per Revision übernehmen (erledigt erst mit dem Abschluss), doppelte Mängel „erledigt (doppelt)“, IBN nur Vermerk (Branch `feature/abschluss-revision`)
- Paket P3 „Import-Hilfe im Wiki“: sieben Artikel unter Wiki › Bedienung des Servicebuchs, „? Anleitung“ als Fenster in den Import-Dialogen, tolerante Erkennung (Tabulator), hilfreiche Meldung bei nicht erkannter Datei, .mdb im Ereignisspeicher-Dialog (Branch `docs/wiki-import`)
- Paket P1 „Korrekturen vom 15.12.2026“: Browsertests auf GitHub stabil (feste Breite des Zählers, Bedingungen statt Wartezeiten), gelöschte Datensätze nur ausdrücklich wiederherstellbar, Sicht-Zwischenspeicher, Konten mit gleichem Namensschlüssel, Rest der Liste vom 13.12.2026 (doppelte Schaltflächen, Zustandswechsel, Entf am Marker, Marker-Messwerte in die Messliste), Melderprüfung (Festlegungen 1–8), TAB Hameln-Pyrmont und Checklisten Unterweisung/Übergabe vom Auftraggeber bestätigt (Branch `fix/offene-punkte-15-12`)
- Liste vom 14.12.2026 (Pakete A–E): Korrekturen, Technikerverwaltung, Mein Bereich mit Pausieren und Zeiten vor Ort, Gerätetypen und Geräteverzeichnis, Inspire-Import und Steuergruppen-Vorschlag – Release 1.14.0 (15.12.2026)
- Ältere Aufträge (bis Release 1.13.0): siehe `AENDERUNGEN.md`; erledigte Entwürfe und Pläne im Git-Verlauf
