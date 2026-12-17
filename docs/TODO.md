# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`.

## In Arbeit
- (nichts)

## Geplant
- Zurückgestellt aus P4: Das Protokoll wird nach einem zweiten Abschluss nur beim Öffnen der Ansicht neu erzeugt (nicht schon beim Abgleich) – bei Bedarf im Abgleich nachholen
- Zurückgestellt aus P4: `u_*` = false vom Gerät überschreibt beim zweiten Abschluss ein „erneut prüfen“ des ersten
- Zurückgestellt aus P4: `ck_*` und das Festschreiben der Checkliste kommen beim zweiten Abschluss vom Gerät (keine Zusammenführung)
- Zurückgestellt aus P4: Storno, solange `protokoll_neu` gesetzt ist, lässt die Neuerzeugung weiter zu
- Zurückgestellt aus P4: Kein Toast „… als Revision zusammengeführt“, wenn erst der Server den zweiten Abschluss erkennt (Browser kannte den Abschluss, Gerät nicht)
- Zurückgestellt aus P4: Die JS-Regeln (`abschluesseZusammenfuehren` in `web/js/abschluss.js`) dienen nur dem Gleichlauf mit dem Server bzw. den Tests – die Oberfläche führt selbst nicht zusammen
- Zurückgestellt aus P4: Gleiche Werte mit anderer Unterschrift (zweiter Abschluss) werden verworfen, nicht als Konflikt gemeldet
- Zurückgestellt aus P4: Wiederholungserkennung über die Techniker-Unterschrift (`server.py`, `abschluss_als_revision`) vergleicht auch mit den aktuellen Unterschriften – ging die Antwort auf B's Unterschrift verloren und schließt A ohne Unterschrift ab, werden B's erneut gesendete Ergebnisse verworfen; Vorschlag: nur gegen `sig_frueher` prüfen
- Zurückgestellt aus P4: Tests fehlen für Neuerzeugung aus „Verworfenen übernehmen“, Filter doppelter Mängel im IBN-Protokoll und Positivfall eingeschränktes Konto mit „Revision“
- Zurückgestellt aus P4: Konflikte „zweiter Abschluss“ erscheinen an einem gekoppelten Gerät doppelt (Gerät und Server); die Spalte „Feld“ in Einstellungen › Konflikte zeigt noch den internen Namen (m_1)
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
- Paket E, bekannte Grenzen: Verweis Netzteil → Modul: in P1 für die IBN entschärft (Hinweis mit Modulauswahl)
- Lagerverwaltung – Paket P6 des Plans: vorerst nicht begonnen, der Auftraggeber passt den Plan an (Lastenheft beim Auftraggeber, nicht im Repository)

## Erledigt
- Paket P5 „Blockschaltbild: Geräte frei verschieben“: Geräte mit Maus oder Finger ziehen, Tastatur, „Automatisch setzen“ und „Auf Blatt …“, „Alle automatisch“, Warnung bei Überschneidung (Branch `feature/blockschaltbild-frei`)
- Paket P4 „Zweiter Abschluss wird Revision“ (Entscheidung B2, auch für Einsätze): zweiter Abschluss am Server und am gekoppelten Gerät als Revision R0n, Toast, Hinweis „wird gerade erstellt“ mit Sperre von PDF/E-Mail, Protokoll automatisch neu erzeugt, Konflikte „zweiter Abschluss“ per Revision übernehmen (erledigt erst mit dem Abschluss), doppelte Mängel „erledigt (doppelt)“, IBN nur Vermerk (Branch `feature/abschluss-revision`)
- Paket P3 „Import-Hilfe im Wiki“: sieben Artikel unter Wiki › Bedienung des Servicebuchs, „? Anleitung“ als Fenster in den Import-Dialogen, tolerante Erkennung (Tabulator), hilfreiche Meldung bei nicht erkannter Datei, .mdb im Ereignisspeicher-Dialog (Branch `docs/wiki-import`)
- Paket P1 „Korrekturen vom 15.12.2026“: Browsertests auf GitHub stabil (feste Breite des Zählers, Bedingungen statt Wartezeiten), gelöschte Datensätze nur ausdrücklich wiederherstellbar, Sicht-Zwischenspeicher, Konten mit gleichem Namensschlüssel, Rest der Liste vom 13.12.2026 (doppelte Schaltflächen, Zustandswechsel, Entf am Marker, Marker-Messwerte in die Messliste), Melderprüfung (Festlegungen 1–8), TAB Hameln-Pyrmont und Checklisten Unterweisung/Übergabe vom Auftraggeber bestätigt (Branch `fix/offene-punkte-15-12`)
- Liste vom 14.12.2026 (Pakete A–E): Korrekturen, Technikerverwaltung, Mein Bereich mit Pausieren und Zeiten vor Ort, Gerätetypen und Geräteverzeichnis, Inspire-Import und Steuergruppen-Vorschlag – Release 1.14.0 (15.12.2026)
- Liste vom 13.12.2026: Melder-Matrix, Anlagentechnik, Planeditor mit Gerätelisten, Ablage und Messtabelle, Teilnehmerliste je Ring, Felder statt Komma-Listen, Bedienhilfen – Release 1.13.0 (13.12.2026)
- Dokumentation an der Anlage ohne Vorgang, Blockschaltbild Ringe aus vorhandenen Daten, Aufklapplisten am Handy – Release 1.12.1 (13.12.2026)
- Melderprüfung (Klickfolge, Menü, Symbole, Filter, Zusammenfassungen), Liste vom 12.12.2026 mit den Antworten vom 13.12., schlankere GitHub-Tests – Release 1.12.0 (13.12.2026)
- Blockschaltbild in Blattform mit Klick-Editor, Plan-Editor (Voreinstellungen, Adresse/SN, Zoom), BHE-Symbole, TAB nach PLZ, Reiterleisten mit „Mehr“, Layout ohne Überlappungen – Release 1.11.0 (12.12.2026)
- TAB-Profile in den Checklisten, Checkliste Abnahme & Aufschaltung, aufgeräumte Aufträge, abhängige Auswahllisten, Quellen nur aus Normen – Release 1.10.0 (11.12.2026)
- 1.8.0 Stammdaten, 1.9.0 Auftrag mit Phasen, Katalog-Streichliste – Release 1.9.0 (11.12.2026)

## Offen / wartet auf Entscheidung
- ~~BHE-Symbole~~ erledigt: 55 Symbole nachgezeichnet (`feature/bhe-symbole`)
- ~~Notifier-Teilnehmerdaten~~ erledigt: Inspire-Export (Zip) und NF-Datenbank mit Steuerungen, Signalgebern und Eingängen (`feature/import-steuergruppen`)
