# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`. Erledigte Entwürfe und Pläne werden entfernt; sie bleiben im Git-Verlauf.

## In Arbeit
- Kunden-, Objekt- und Anlagenübersicht, Paket 1 (Befunde Teil E vom 18.12.2026: Suche, Rücksprung, Kunden- und Objektseite, Verweise) – Claude/Timon, Branch `feature/kunden-objekte-uebersicht`; offen daraus: Knopf „Karte“ an der Objektanschrift (braucht eine Änderung in pruefbuch-android, kommt mit der Kundenübersicht der Vorgänge)

## Geplant
- Gefunden am 18.12.2026: `tests/browser_abschluss.py` schwankt auch auf unverändertem `main` (2 von 5 Einzelläufen rot) – „R01 ansehen“ öffnet dann nicht den ersten Stand des Protokoll-Dokuments, sondern ein anderes Dokument. Prüfen, ob nur der Test zu früh nachsieht oder ob „Frühere Fassung ansehen“ (`web/js/revision.js`, `revAlt`) gelegentlich die falsche Fassung öffnet.
- Design „Service Assistant“ als Darstellungsoption: freigegeben, umgesetzt im Branch `feature/design-service-assistant` (eigener Pull Request) – Claude/Timon
- Kunden-, Objekt- und Anlagenübersicht: Befunde Teil E vom 18.12.2026 (`docs/befunde/2026-12-18-kunden-objekte-anlagen.md`, 17 Punkte, drei Pakete) – am 18.12.2026 freigegeben, eigene Listen für Kunden und Objekte abgelehnt; Paket 1 im Branch `feature/kunden-objekte-uebersicht`, Paket 2 (Handy) und Paket 3 (Stand am Kunden) offen – Claude/Timon
- Übernahmen aus dem Service Assistant: D1, D2, D4 angenommen, D5 abgelehnt, D3 Rückfrage offen; Abschluss der Wartung mit offenen Punkten nach Hinweis auf die Prüfpflichten erlaubt – Wortlaut des Hinweises bestätigt (`docs/befunde/2026-12-18-service-assistant-wartung.md`); dazu der Wunsch „leichte Führung durch Vorgänge“ – beides in den Entwurf für Stufe 2
- Auftrag als Kette von Schritten, Stufe 1: Entwurf `docs/superpowers/specs/2026-12-18-auftrag-als-kette-stufe1-design.md` am 18.12.2026 freigegeben; Plan `docs/superpowers/plans/2026-12-18-auftrag-als-kette-stufe1-plan.md` am 18.12.2026 zur Umsetzung freigegeben (Nachtrag 18.12.2026: Knopf „Kunde“ mit kleiner Kundenübersicht statt Reiter „Überblick“); danach Umsetzung in drei Pull Requests (1a Kette, 1b Auftragsblatt/Abschluss, 1c „Heute“) – Claude/Timon, Branch des Entwurfs: `docs/bedienbarkeit-befunde`

## Geplant
- Bedienbarkeit und Ablauf der Aufträge: Befunde vom 18.12.2026 unter `docs/befunde/` (Teil A: 33 Punkte Bedienbarkeit, Nr. 18 zurückgestellt; Teil B: 14 Punkte Auftragsablauf mit Vorschlag in drei Stufen; Teil C: 15 Punkte zu den Phasen mit Vorschlag „Auftrag als Kette von Schritten“). Noch nichts umgesetzt – Weg und Reihenfolge entscheidet der Auftraggeber, danach je Paket ein Entwurf unter `docs/superpowers/specs/` (Branch der Befunde: `docs/bedienbarkeit-befunde`, Claude/Timon)
- Recherche F5/F6, zweiter Lauf: VdS-Nummern der übrigen 102 Typen, Kategorie „Melder“, offene Prüfpunkte aus dem ersten Lauf – Auftrag `docs/recherche/2026-12-18-auftrag-vds-rest.md`, danach Einpflegen als eigener Pull Request
- Gefunden in 1b: Lehnt der Server ein Feld eines neuen Datensatzes ab (z. B. unbekannter Schlüssel in vo_<id>), verwirft das Gerät den ganzen neuen Datensatz – hier wäre ein interner Auftrag verloren gegangen. Besser: nur das Feld verwerfen und als Konflikt melden
- Zurückgestellt aus 1b: Unterreiter „Instandsetzung“, „Inbetriebnahme“, „Abnahme/SV“, „Übergabe/Unterweisung“ unter Vorgänge bleiben als Arbeitslisten (Spec: nur Aufträge) – mit dem Auftraggeber klären
- Zurückgestellt aus K2: Gleichzeitiges Verschieben im selben Blockschaltbild kann für die gezeichneten Blätter (Feld bloecke) noch einen Konflikt ablegen; die Positionen selbst bleiben erhalten
- Grenze aus P4: Die JS-Regeln (`abschluesseZusammenfuehren` in `web/js/abschluss.js`) dienen nur dem Gleichlauf mit dem Server bzw. den Tests – die Oberfläche führt selbst nicht zusammen
- Zurückgestellt aus K4: Nach „Neue Version“ bzw. dem Hochladen von Plänen und Dateien zeichnet die Dokumentliste nach festen 1,2–1,5 s neu (`web/js/anlage.js`); ist der Upload langsamer, erscheint die neue Datei erst beim nächsten Neuzeichnen – besser neu zeichnen, wenn die Warteschlange leer ist
- Zurückgestellt aus K4: Das Ziehen der Fläche im Blockschaltbild und im Planeditor hält wie früher die Melder-Matrix das alte Element fest. Zeichnet ein Abgleich mitten im Ziehen neu, bleibt die Fläche stehen (Lösung wie in `meldermatrix.js`: am neuen Element weiterziehen)
- Zurückgestellt aus K4: `browser_kopplung`, `sicherheit_test`, `browser_auftrag_phasen`, `browser_abschluss` und `browser_import_anleitung` waren in je 9 Läufen unter Last grün – Ursache früherer Ausreißer nicht gefunden; bei erneutem Ausfall Protokoll sichern
- Zurückgestellt aus K1: Browsertests für die Neuerzeugung aus „Verworfenen übernehmen“ und für den Filter doppelter Mängel im IBN-Protokoll
- Zurückgestellt aus P3: Menüpfade in den Import-Artikeln (Herstellerprogramme tools 8000, Hekatron, Hertek, Notifier) mit den eigenen Programmversionen prüfen und ggf. berichtigen – **Timon**
- Zurückgestellt aus P2: Anlagentechnik schlägt nur Steuergruppen vor, keine Geräte-Vorschläge; einen offenen Vorschlag bearbeitet jeweils nur ein Gerät
- Grenze aus Schritt 4: Auslöser-Nummern mit Sonderzeichen (z. B. „1/2“) erscheinen in der Matrix-Spalte mit Bindestrich („1-2“), weil der Schlüssel des Felds `aus_<art>_<nr>` keine Sonderzeichen enthält
- Grenze aus D5: Ziehen auf die Gerätereihe ordnet nur unter Geschwistern (gleiches übergeordnetes Gerät); ein Gerät an ein anderes Gerät hängen geht weiter über den Gerätedialog bzw. „Kabel führen“
- Grenze aus Schritt 5: E-Mail und Druck einer neuen Wartung/Inspektion erzeugen das Protokoll aus den Prüfdaten (wie vor dem Abschluss); das versiegelte PDF liegt am Dokument und an der Anlage
- Zurückgestellt aus P1: `F.darf` in `melderImportDialog` ohne `pid` prüfen
- Symbole FSD/FSE/Blitzleuchte nach DIN 14034-6 prüfen, sobald die Norm vorliegt – **Timon**
- Zurückgestellt aus P5: Langer Druck (Finger, 0,4 s) nur synthetisch getestet – am Android-Gerät ausprobieren – **Timon**
- Zurückgestellt aus P5: „Auf Blatt …“ gibt es nur für Geräte außerhalb der Ringe
- Zurückgestellt aus P5: „Alle automatisch“ wirkt auf das am meisten sichtbare Blatt
- Zurückgestellt aus P5: Leitungen weichen festen Geräten nicht aus (Kreuzungen werden nur gemeldet)
- Zurückgestellt aus P5: Ein überdecktes automatisches Gerät rückt in seiner Spalte nach unten
- Zurückgestellt aus P5: Ringleitungen zu festen Teilnehmern laufen waagerecht–senkrecht–waagerecht
- Zurückgestellt aus P5: `bsbErzeugen(o.altBild)` hat keinen Aufrufer – „Erzeugen“ legt immer ein neues Dokument an
- Zurückgestellt aus P5: Netzteile werden mit ihrem Modul gezeichnet und haben keine eigene Position; `posUebernehmen` ordnet über `netzId` zu, das bleibt vorerst ohne Wirkung
- Lagerverwaltung – Paket P6 des Plans: vorerst nicht begonnen, der Auftraggeber passt den Plan an (Lastenheft beim Auftraggeber, nicht im Repository)

## Erledigt
- Lastenheft vom 16.12.2026 (Schritte 1–5) und Gerätekatalog Schraner – Release 1.16.0 (18.12.2026)
- K3 „Import und Wiki – Nachträge“: Tabulator-Umsetzung erst ab der Kopfzeile, Vorschau „(Tabulator)“, Herstellerhinweis nur bei echten Merkmalen, Hinweis statt Seitenwechsel bei fehlendem Artikel im Anleitungsfenster, Überblick erklärt das Anleitungsfenster, Quellen im Tabellen-Artikel, Ringnamen kollidierender Zentralen wie an der Anlage, Netzteil-Dialog mit Typsuche (Branch `fix/import-nachtrag`)
- K2 „Abgleich je Eintrag“: Netzteile je Id, Konflikte je Id nur mit dem einen Eintrag, Blockschaltbild-Positionen je Gerät (bpos_<id>), Pfeiltasten speichern gesammelt, Änderungen an nicht mehr sichtbaren Anlagen unter Konflikte (Branch `fix/abgleich-je-eintrag`)
- K1 „Zweiter Abschluss – Nachträge“: „erneut prüfen“ bleibt, Checklistenpunkte je Punkt mit Konflikt, Festschreiben bleibt, abweichende Unterschrift als Konflikt statt verworfen, Wiederholung nur über frühere Unterschriften, Storno sperrt die Neuerzeugung, Protokoll gleich nach dem Abgleich neu erzeugt, Hinweis auch bei Zusammenführung am Server, Konflikte am Gerät nicht doppelt, Spalte „Feld“ lesbar (Branch `fix/revision-nachtrag`)
- Paket P5 „Blockschaltbild: Geräte frei verschieben“: Geräte mit Maus oder Finger ziehen, Tastatur, „Automatisch setzen“ und „Auf Blatt …“, „Alle automatisch“, Warnung bei Überschneidung (Branch `feature/blockschaltbild-frei`)
- Paket P4 „Zweiter Abschluss wird Revision“ (Entscheidung B2, auch für Einsätze): zweiter Abschluss am Server und am gekoppelten Gerät als Revision R0n, Toast, Hinweis „wird gerade erstellt“ mit Sperre von PDF/E-Mail, Protokoll automatisch neu erzeugt, Konflikte „zweiter Abschluss“ per Revision übernehmen (erledigt erst mit dem Abschluss), doppelte Mängel „erledigt (doppelt)“, IBN nur Vermerk (Branch `feature/abschluss-revision`)
- Paket P3 „Import-Hilfe im Wiki“: sieben Artikel unter Wiki › Bedienung des Servicebuchs, „? Anleitung“ als Fenster in den Import-Dialogen, tolerante Erkennung (Tabulator), hilfreiche Meldung bei nicht erkannter Datei, .mdb im Ereignisspeicher-Dialog (Branch `docs/wiki-import`)
- Paket P1 „Korrekturen vom 15.12.2026“: Browsertests auf GitHub stabil (feste Breite des Zählers, Bedingungen statt Wartezeiten), gelöschte Datensätze nur ausdrücklich wiederherstellbar, Sicht-Zwischenspeicher, Konten mit gleichem Namensschlüssel, Rest der Liste vom 13.12.2026 (doppelte Schaltflächen, Zustandswechsel, Entf am Marker, Marker-Messwerte in die Messliste), Melderprüfung (Festlegungen 1–8), TAB Hameln-Pyrmont und Checklisten Unterweisung/Übergabe vom Auftraggeber bestätigt (Branch `fix/offene-punkte-15-12`)
- Liste vom 14.12.2026 (Pakete A–E): Korrekturen, Technikerverwaltung, Mein Bereich mit Pausieren und Zeiten vor Ort, Gerätetypen und Geräteverzeichnis, Inspire-Import und Steuergruppen-Vorschlag – Release 1.14.0 (15.12.2026)
- Ältere Aufträge (bis Release 1.13.0): siehe `AENDERUNGEN.md`; erledigte Entwürfe und Pläne im Git-Verlauf
