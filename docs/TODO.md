# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`. Erledigte Entwürfe und Pläne werden entfernt; sie bleiben im Git-Verlauf.

## In Arbeit
- Checkliste „Abnahme & Aufschaltung“ als Vorbereitung der Aufschaltung, TAB-Punkte zusammengeführt – Claude/Timon, Branch `feature/tab-checkliste-aufschaltung`

- Techniker zusammenführen vereinfachen: Vorschläge ähnlicher Schreibweisen, ein Dialog (Claude/Timon, Branch `feature/techniker-zusammenfuehren`)

- Verweise auf Vorgängerprogramme entfernen, Datenübernahme streichen (Claude für Timon, Branch `claude/project-thread-b5e8ak`).

- Rechte je Rolle: Inbetriebnahme, Stammdaten, Rolle Monteur – Claude (für Timon), Branch `claude/project-thread-4qaf8r`

- Meldertausch: Schalter „alle“ je Meldegruppe (Claude/Timon, Branch `feature/meldertausch-gruppe-alle`)

- „Auftrag anlegen“ geführter (Reihenfolge nach Abhängigkeiten, Vorbelegung nach Anlagenwahl) – Claude/Timon, Branch `claude/project-thread-tangz7`

- Einstellungen: Import-Begriffe als Felder, Reiter zusammengelegt (Claude für Timon, Branch `claude/project-thread-19c3zd`, 20.12.2026)

## Geplant
- Reiterleisten außerhalb des Auftrags (Anlage, Einstellungen u. a.): bei genug Platz alle Reiter in der Zeile, „Mehr“ nur bei zu schmaler Zeile (Vorgabe 20.12.2026). Ein Ansatz in `web/js/leiste.js` steht im geschlossenen Pull Request #80.
- Leiste links (wie im Auftrag) auch für Anlage und Einstellungen? – mit dem Auftraggeber klären.
- Ereignisspeicher von Notifier INSPIRE (Excel mit „Datum & Uhrzeit“, „Ereignisdetails“) im Ereignisspeicher-Import auswerten.
- Restpunkte „Import & Zentrale“ (Version 1.19.0): Art.-Nr. der als „unsicher“ markierten Baugruppen am Typschild bzw. beim Hersteller prüfen (Notifier ID2000, Hekatron B5/B6 Integral IP, Esser essernet 500 kBd, 3-Relais-, RS232/TTY-Modul, INSPIRE-Module); Gegenüberstellung je Feld für abweichende Baugruppen (bisher Tooltip); Anpassen eines nicht gefundenen Katalogtyps direkt in der Karte (bisher nach der Übernahme in der Geräteliste).
- Auftrag als Kette von Schritten, Stufe 1 ist umgesetzt (Branch `feature/auftrag-kette`, 19.12.2026; Entwurf und Plan vom 18.12.2026 stehen im Git-Verlauf). Zurückgestellt und offen: Verwaltungsknöpfe der Auftragsliste unter „⋯“ (das Büro sieht sie weiter als Knöpfe); Fotos, die nur an einem Mangel hängen, fehlen in der Sammlung des Auftragsblatts; Ablage der Dokumentation aus dem Schritt „Dokumentation“ heraus (läuft weiter beim Abschließen); der Server prüft die Form von `us_papier_*`/`us_spaeter_kunde` nicht; Browsertest der Büro-Wege als Projektleiter (bisher als Administrator, Rechte des Projektleiters im Servertest). Stufe 2 (geführter Start und Abschluss der Schritte, Übernahmen D1/D2/D4 aus Befund Teil D) und Stufe 3 brauchen je einen eigenen Entwurf.
- Bedienbarkeit im realen Ablauf, Befunde Teil F vom 19.12.2026 (`docs/befunde/2026-12-19-bedienbarkeit-teil-f.md`, Abschnitt F): die zehn Stichpunkte des Auftraggebers (F1–F10), B6, B9, B12 und ein Teil von B5 sind umgesetzt (Version 1.18.0). **Offen:** B1 Kopf am Handy, B2 Höhe der Bedienelemente, B3 Melder-Matrix am Handy, B4 „Abschließen“ neben „Löschen“, B7 „Arbeiten ✓“, B8 Erklärtexte und Reiterebenen, B10, B11, Einklappen der Auftragsdaten (B5), „Weiter zu: …“ in der Inbetriebnahme, „Rückgängig“ nach dem Statuswechsel – vor der Umsetzung mit dem Auftraggeber abstimmen. Die Aussage der Recherche zum Abnahmeprotokoll nach DIN 14675 ist vor einer weiteren Protokolländerung am Normtext im Ordner „Fachwissen“ zu prüfen.
- Kunden-, Objekt- und Anlagenübersicht (Befunde Teil E vom 18.12.2026, `docs/befunde/2026-12-18-kunden-objekte-anlagen.md`): Pakete 1 bis 3 sind umgesetzt. Der Knopf „Karte“ steht seit dem 19.12.2026 im Auftragsblatt und in „Heute“; die App reicht `geo:` weiter (pruefbuch-android, Branch `fix/karte-oeffnen`). „Karte“ auf der Objektseite und in Anlage › Übersicht (E10): umgesetzt in Version 1.19.0.
- Übernahmen aus dem Wartungsablauf-Befund (Teil D): D1, D2, D4 angenommen, D5 abgelehnt, D3 Rückfrage offen; Abschluss der Wartung mit offenen Punkten nach Hinweis auf die Prüfpflichten erlaubt – Wortlaut des Hinweises bestätigt (`docs/befunde/2026-12-18-service-assistant-wartung.md`); dazu der Wunsch „leichte Führung durch Vorgänge“ – beides in den Entwurf für Stufe 2
- Bedienbarkeit und Ablauf der Aufträge: Befunde vom 18.12.2026 unter `docs/befunde/` (Teil A: 33 Punkte Bedienbarkeit, Nr. 18 zurückgestellt; Teil B: 14 Punkte Auftragsablauf mit Vorschlag in drei Stufen; Teil C: 15 Punkte zu den Phasen mit Vorschlag „Auftrag als Kette von Schritten“). Umgesetzt sind bisher nur Teile aus Teil E; für A bis C gilt: Weg und Reihenfolge entscheidet der Auftraggeber, danach je Paket ein Entwurf unter `docs/superpowers/specs/` (Branch der Befunde: `docs/bedienbarkeit-befunde`, Claude/Timon)
- Gefunden am 19.12.2026: `tests/browser_bedienung_1612.py`: „Seite springt beim Stapeln nicht“ war einmal unter Last rot (15 px Versatz), allein danach grün. Bei erneutem Ausfall Protokoll sichern. (`browser_abschluss`, `browser_dokument`, `browser_heute`, `browser_neu12`, `browser_v14` am 20.12.2026 behoben, siehe `AENDERUNGEN.md`.)
- Gefunden am 20.12.2026: `browser_liste1212` und `browser_planeditor_vor` auf GitHub erst im 2. Versuch grün (PR 67) – Protokoll künftig im Artefakt „wackelig“.
- Gefunden am 20.12.2026: `tests/sicherheit_test.py` war einmal rot (`umbinden_sofort_wenn_bisheriges_konto_gesperrt`), im nächsten Lauf grün – Ursache offen.
- Recherche F5/F6, zweiter Lauf: VdS-Nummern der übrigen 102 Typen, Kategorie „Melder“, offene Prüfpunkte aus dem ersten Lauf – Auftrag `docs/recherche/2026-12-18-auftrag-vds-rest.md`, danach Einpflegen als eigener Pull Request
- Rest aus „Feld abgelehnt“ (Branch `fix/abgleich-feld-abgelehnt`): Wird ein **neuer** Datensatz als Ganzes abgelehnt (z. B. 403 fehlende Tätigkeit/Sicht, Aufgabe ohne gültigen Auftrag), löscht das Gerät ihn weiter lokal, ohne Konflikt am Server (`senden()` in `web/js/speicher.js`, `konflikt_ablegen` legt ohne Datensatz nichts ab). Einzelne ungültige Felder sind behoben.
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
