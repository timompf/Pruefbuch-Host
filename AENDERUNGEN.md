# Änderungen ab Version 1.5.1

Alle Änderungen am BMA Servicebuch (Hauptprogramm) ab dem Stand 1.5.1, neueste Version oben.
Jeder Pull Request trägt seine Änderungen unter **Unveröffentlicht** ein; beim Release wird daraus der Abschnitt der neuen Version.

## Version 1.35.0 – Alle Unterlagen unter „Anhänge“, „Je Anlage“ als Liste, Verbuchen durch Projektleiter, NSL-Meldungen selbst festlegen (02.01.2027)

**Zuerst den Server aktualisieren, danach alle Handys und Laptops:** Ältere Geräte zeigen Unterlagen laufender Aufträge weiter an der Anlage.

### Alle Dateien, Pläne und Dokumente an einer Stelle unter „Anhänge“
- **Alles unter „Anhänge“:** Im Auftrag stehen dort Dateien, Fotos, Pläne und erstellte Dokumente zusammen, auch die aus den Schritten. Die Anlage hat dafür einen eigenen Reiter „Anhänge“; „Dokumente“ an der Anlage ist nur noch zum Erstellen da (`web/js/anhaengeui.js`, `web/js/anhangliste.js`, `web/js/anhangdaten.js`, `web/js/anlage.js`).
- **Nach Art gegliedert:** Pläne, Übersichtspläne, Blockschaltbilder, Verzeichnisse, Protokolle und Berichte, Unterlagen, Fotos. „Übersichtsplan“ ist eine neue Art (`web/js/anhaenge.js`).
- **Unterlagen der Anlage** lassen sich im Auftrag aufklappen und nachsehen. Fotos blättern im Fenster weiter (`web/js/dateifenster.js`).

### Unterlagen eines Auftrags erscheinen erst nach dem Abschluss an der Anlage
- **Erst nach dem Abschluss an der Anlage:** Unterlagen und Pläne eines Auftrags erscheinen an der Anlage, wenn er abgeschlossen ist. Vorher nennt dort ein Hinweis den Auftrag und die Anzahl. Wird der Auftrag wieder geöffnet, stehen sie nur noch im Auftrag. Das gilt auch für bestehende Aufträge (`web/js/loeschregeln.js`, `lib/loeschen.py`, `server.py`).
- **„Nur im Auftrag behalten“** hält einzelne Unterlagen dauerhaft im Auftrag.

### Anhänge suchen, filtern, in neuer Fassung ablegen und gesammelt versenden
- **Suchen und filtern:** Suchfeld über Name, Art, Notiz, Schritt und Auftrag; Filter nach Schritt, Anlage, Person, Zeitraum, nicht Ausgewertetem und älteren Fassungen; Sortierung.
- **Neue Fassung** einer Datei: Die bisherige bleibt erhalten. Im laufenden Auftrag hochgeladen, gilt an der Anlage bis zum Abschluss die bisherige (`web/js/anhangdialoge.js`).
- **Auswählen:** mehrere Anhänge zusammen als ZIP herunterladen oder per E-Mail senden.
- **Hinweise:** Rückfrage bei doppelter Datei; der Abschluss nennt, wie viele Anhänge zur Anlage gehen (`web/js/abschlussauftrag.js`).
- **Behoben:** Verlassen eines Plans während des Ladens löste einen Skriptfehler aus (`web/js/planeditor.js`).

### „Je Anlage“ im Auftrag als Liste zum Aufklappen
- **„Je Anlage“ übersichtlicher** (Auftrag › Arbeiten): eine Liste statt Tabelle und Karten mit denselben Zahlen. Je Anlage eine Zeile mit Stunden, Material, offenen Aufgaben und Mängeln und dem Stand des Nachweises, darunter die Summe. Ein Klick klappt Stunden je Techniker, Material, offene Punkte und Berichte auf; ihre Überschriften führen in den passenden Abschnitt. Der Ausdruck bleibt gleich (`web/js/jeanlage.js`, `web/app.css`).

### Projektleiter verbuchen auch, wenn ein anderer hauptzuständig ist
- **Verbuchen:** Projektleiter und Administrator kennzeichnen Stunden und Material auch dann als nachgewiesen, wenn ein anderer hauptzuständig ist. Sie nehmen die Kennzeichnung auch zurück und ändern oder löschen verbuchte Zeilen (`server.py`, `web/js/zuweisung.js`, `web/js/auftragsbuch.js`).

### Aufschaltung zur NSL: übertragene Meldungen selbst festlegen
- **Aufschaltung zur NSL – übertragene Meldungen selbst festlegen:** Die Checkliste hat eine eigene Gruppe „Übertragene Meldungen“. Vorgegeben sind Alarm und Störung, bei Einbruchmeldeanlagen auch Sabotage, Überfall und Scharf/Unscharf. Mit „＋ Meldungen“ ergänzt du weitere aus der Auswahl oder eigene, mit × entfernst du, was die Anlage nicht überträgt. Abhaken heißt: bei der NSL angekommen. Nur diese Meldungen stehen im Protokoll. Die nächste Aufschaltung der Anlage übernimmt die Liste (`web/js/checklisten.js`, `web/js/phasenteile.js`, `web/js/aufschaltungui.js`).

## Version 1.34.0 – Aufgaben, Schritte und Pläne löschen, Einstellungen neu geordnet, nichts Abgelehntes geht verloren (31.12.2026)

**Zuerst den Server aktualisieren, danach alle Handys und Laptops.**

### Auftrag
- **Aufgaben im Auftrag übersichtlicher:** Statt einer Tabelle mit acht Spalten gibt es Gruppen nach Fälligkeit (Überfällig, Nächste 7 Tage, Später, Ohne Frist), Erledigtes steht eingeklappt am Ende. Alle offenen Aufgaben stehen in einem Rahmen, jede mit Haken, Titel und einer zweiten Zeile für Schritt und Benötigtes; die Frist („in 5 Tagen“, „seit 8 Tagen überfällig“) steht am PC rechts, am Handy vor dem Schritt. Ein Klick zeigt alle Angaben. Am Handy ist eine Aufgabe 52 bis 75 statt bis zu 155 Pixel hoch. Bei mehreren Anlagen nennen Aufgaben ohne Schritt ihre Anlage oder „ganzer Auftrag“ (`web/js/phasenteile.js`, `web/js/aufgaben.js`, `web/js/eintragsliste.js`, `web/app.css`).
- **Fenster „Aufgabe“ geordnet:** „＋ Neuer Termin“ steht neben dem Termin, Position und Menge stehen in einer Zeile.
- **Aufgaben löschen:** „Löschen“ steht in den Einzelheiten der Aufgabe. Es gelten dieselben Regeln wie bei Anhängen und Dokumenten: eigene selbst, fremde auf Antrag, nach dem Abschluss keine; der Papierkorb steht unter der Liste. Bei Aufgaben von vor diesem Stand ist nicht bekannt, wer sie angelegt hat, sie gelten als fremd (`server.py`, `web/js/loeschen.js`, `web/js/phasenteile.js`).
- **Behoben – Speicher auf dem Gerät:** Nach „Jetzt aufräumen“ zeigte die Seite manchmal weiter den alten Stand (`web/js/speicherui.js`).
- **Behoben – Aufgaben am Handy:** Der Name des Schritts brach Buchstabe für Buchstabe um, eine Aufgabe war über 500 Pixel hoch.
- **Schritte im Auftrag löschen:** Falsch angelegte Schritte löschst du im Schritt unter „⋯“ › „Schritt löschen …“, auch geplante und laufende Inbetriebnahmen und Meldertausche. Die Rückfrage nennt, was gelöscht wird und was bleibt: Buchungen, Zeiten, Aufgaben, Termine, interne Notizen und Anhänge bleiben am Auftrag, Mängel an der Anlage. Der Schritt liegt danach im Papierkorb. Abgeschlossene Schritte und Schritte mit Dokumenten sind gesperrt (`web/js/schrittloeschen.js`, `web/js/schrittloesen.js`, `web/js/auftrag.js`, `web/js/einsatz.js`).
- **Behoben – abgehakter Schritt kam wieder:** Haken weg unter „Auftrag bearbeiten › Schritte“ löscht den Schritt jetzt mit seinem Vorgang. Bisher blieb der Vorgang stehen und erschien sofort wieder im Auftrag (`web/js/schritte.js`, `web/js/anlage.js`).
- **Techniker** ohne das Recht „Aufträge anlegen und ändern“ löschen nur noch Einsätze, die sie selbst ergänzt haben, keine Schritte des Büros.
- **Abschluss:** Ein gelöschtes Protokoll wird nicht mehr verlangt, wenn sein Schritt gelöscht ist (`server.py`, `web/js/abschlussauftrag.js`).
- **Zeiten vor Ort kürzer und übersichtlicher:** je Tag und Techniker eine Zeile mit allen Uhrzeiten, der Dauer und den gebuchten Stunden statt einer Zeile je Start und Pause. Antippen klappt die einzelnen Einträge mit Schritt und ✎ auf. Fehlen Stunden, steht es in Worten da; fehlt ein Ende, steht „Ende eintragen“ direkt in der Zeile. Die Summe steht neben der Überschrift. Am Handy braucht ein Tag drei kurze Zeilen statt einer Karte je Eintrag (`web/js/vorortui.js`, `web/js/vorort.js`, `web/app.css`).

### Löschen
- **Pläne löschen:** in der Planliste und im geöffneten Plan. Seiten und Marker gehen mit in den Papierkorb und kommen beim Wiederherstellen zurück. Planstände abgeschlossener Aufträge bleiben. Eine einzelne Planseite lässt sich nicht mehr löschen (`web/js/planeditor.js`, `server.py`, `lib/archivdienst.py`).
- **Lieferscheine löschen,** bis der Auftrag abgeschlossen ist. Der Beleg geht mit, Buchungen bleiben (`web/js/auftragsbuch.js`).
- **Foto am Mangel entfernen,** direkt im Fenster des Mangels (`web/js/anlage.js`).
- **Firmenlogo entfernen;** „Eigene Vorlage entfernen“ führt immer zur mitgelieferten Word-Vorlage zurück, nicht zu einer älteren eigenen (`web/js/einstellungen.js`, `web/js/vorgaben.js`).
- **Eigene Dateien an der Anlage** löscht jeder so lange selbst wie eigene Fotos (Vorgabe 24 Stunden). Bisher galt das nur für Fotos (`server.py`, `web/js/fach.js`).
- **Klein und ruhig statt rot umrandet:** am Ende einer Zeile ein graues Zeichen ohne Kasten, rot erst beim Zeigen. Papierkorb löscht einen Eintrag, × nimmt eine Zeile heraus. In Fenstern steht „Löschen“ als Text unten links, getrennt von „Speichern“ (`web/js/loeschknopf.js`, `web/app.css`).

### Inbetriebnahme
- **Import in der Inbetriebnahme: Neues ist sofort dabei.** Melder an bekannter Stelle erkennt der Import über Seriennummer und Melderalter als neu. Sie müssen nicht mehr als getauscht gekennzeichnet werden. Bestand bleibt draußen; ohne Vergleichsangaben wählt man im Importfenster, was mit soll. Ein Klick setzt einen erkannten Melder zurück (`web/js/neuerkennung.js`, `web/js/entwurf.js`, `web/js/importe.js`, `web/js/ibnanlage.js`, `web/js/matrixmenue.js`).
- **Prüfpunkte nur für Neues:** Netzteile, Steuergruppen und die übrigen Listen stehen nur noch in den Prüfpunkten und im Protokoll, wenn sie neu sind, von Hand geändert oder geholt wurden. Der übrige Bestand steht darunter mit „holen“. Beantwortete Punkte und schon abgeschlossene Inbetriebnahmen bleiben, wie sie sind (`web/js/ibnumfang.js`, `web/js/ibn.js`, `web/js/protokoll.js`).
- **Behoben – Melderalter:** Im Vorgang ging das Melderalter aus der Datei verloren; neue Melder bekamen das Datum des Abschlusses. Jetzt gilt die Angabe der Datei (`web/js/entwurf.js`).

### Handy und App
- **Seitenmenü per Wischen:** Im Auftrag und in den Einstellungen öffnet Wischen vom linken Rand das Seitenmenü, Wischen nach links schließt es. Wischen in der Seitenmitte wechselt wie bisher den Abschnitt. Ganz am Rand gehört die Geste in der App erst mit dem gleichnamigen Stand von pruefbuch-android dem Menü statt Androids „Zurück“ (`web/js/wischen.js`, `web/js/ablaufleiste.js`, `web/js/tasten.js`; Test `tests/browser_auftragsnav.py`).
- **Seitenmenü im Auftrag am Handy:** Beim Öffnen ist nur der Überpunkt aufgeklappt, in dem man gerade ist, bei mehreren Anlagen auch nur dessen Anlage. Alle anderen sind zu und lassen sich mit dem Pfeil aufklappen (`web/js/ablaufleiste.js`).
- **Handy, Aufbau „Wie die App“ – zwischen Terminen und Kalender wechseln:** „Termine“ unten öffnet die Terminliste, nochmal antippen den Kalender, erneut antippen wieder die Termine. Unten stehen Name und Symbol der Ansicht, zu der der nächste Tipp führt; der Eintrag ist in beiden Ansichten markiert, im Kalender also nicht mehr „Mehr“ (`web/js/appleiste.js`, Hilfe: `web/wiki.json`).
- **Android-App startet mit „Mein Bereich“:** Nach jedem Start der App erscheint „Mein Bereich“, bisher war es die Übersicht. Wer die App nur kurz verlässt und zurückkehrt, bleibt auf seiner Seite (`web/js/lokal.js`).
- **Behoben – Seite springt beim Abgleich:** Kam am Handy ein Abgleich, während du gewischt hast, sprang die Seite zurück (gesehen in der Melder-Matrix). Neue Daten erscheinen jetzt erst, wenn der Finger weg ist und die Seite eine halbe Sekunde steht. Kommt über der sichtbaren Stelle etwas dazu, etwa neue Meldegruppen eines Kollegen, bleibt der Blick auf demselben Eintrag. Gilt für alle Ansichten (`web/js/app.js`, `web/js/kern.js`, `web/js/bedienung.js`).
- **Neue Version in „Mein Bereich“ kleiner:** Die Karte zeigt nur noch die Version und die Knöpfe. Die Liste der Änderungen öffnet sich über **Was ist neu?** in einem Popup, am Server, am Laptop und in der App (`web/js/updates.js`).

### Einstellungen
- **Einstellungen: „Abgleich“ und „Geräte“ sind zwei Punkte.** „Abgleich“ steht direkt unter „Mein Konto“ und betrifft nur das eigene Gerät; am Handy führt auch ☰ › Abgleich dorthin. Statt einer langen Seite gibt es kurze Seiten (`web/js/einstellungen.js`, `web/js/app.js`):
  - **Stand:** letzter Abgleich, offene Änderungen, „Jetzt abgleichen“, Abgleich im Hintergrund, Fotos über mobile Daten, Abgleichsdatei.
  - **Verbindung** (App und Laptop): Server, Weg, Bluetooth, Laptop bzw. App.
  - **Daten auf dem Gerät:** Umfang, Speicher, bereinigen, alles neu laden.
  - **Konflikte** (ab Projektleiter), wie bisher.
- **„Geräte“** (Administrator): Alle Geräte, Kopplung, Vorgaben.
- **Updates** von App und Laptop stehen unter „Über das Programm“ (`web/js/updates.js`).
- Alte Adressen führen zur neuen Stelle. Tests: `tests/browser_einstellungen.py`.

### Abgleich und Hochladen
- **Behoben – neue Einträge gingen verloren:** Lehnte der Server einen neuen Eintrag als Ganzes ab (z. B. weil ein Recht inzwischen fehlt), verschwand er im Browser. Jetzt steht er vollständig unter Einstellungen › Abgleich › Konflikte, mit Absender und Grund. Ab Projektleiter: „Eintrag übernehmen“ oder „Verwerfen“ (mit Rückfrage). Die Meldung beim Techniker nennt den Ort (`server.py`, `web/js/speicher.js`, `web/js/einstellungen.js`).
- **App und Laptop:** Abgelehnte neue Einträge stehen am Server jetzt als eine Zeile statt je Feld und lassen sich übernehmen; danach sind sie auf dem Gerät wieder abgeglichen. Lehnt schon das Gerät ab, legt es den Eintrag dem Server vor (`lib/kopplung.py`). Dasselbe gilt für Abgleichsdateien.
- **Behoben – abgelehnte Änderungen:** Auch eine abgelehnte Änderung an einem vorhandenen Eintrag steht jetzt immer unter Konflikte, je Feld und ungekürzt. Die Liste zeigt bei jeder Zeile den Absender, bei Abgelehntem auch den Grund. Abgelehntes Löschen und Löschanträge stehen dort nicht (`server.py`, `web/js/einstellungen.js`, `web/js/konfliktui.js`).
- **Behoben – abgelehnte Fotos und Dateien:** Fehlt die Berechtigung, hebt der Server die Datei unter Konflikte auf (bis 1 GB je Absender). Ab Projektleiter: „Ansehen“, „Datei übernehmen“, „Verwerfen“. Verworfene Dateien löscht der Server 90 Tage später (`server.py`, `lib/archivdienst.py`).
- **Behoben – Hochladen:** Dateien lädt immer nur ein Lauf hoch, die Anzeige „ausstehend“ oben stimmt danach (`web/js/speicher.js`).
- **Dateien, die der Server gar nicht annimmt** (Dateityp, Größe), bleiben im Browser: Einstellungen › Abgleich › Stand › „Nicht übernommene Dateien“ mit „Speichern“, „Erneut senden“, „Entfernen“. App und Laptop melden eine abgelehnte Datei jetzt auch beim Abgleich (`web/js/speicher.js`, `web/js/dateifenster.js`, `lib/kopplung.py`).
- **Behoben – Pläne und Dateien nach dem Hochladen:** Brauchte eine von mehreren Dateien länger, fehlte sie in der Liste, bis man die Seite neu öffnete. Jetzt erscheint sie von selbst, sobald sie hochgeladen ist, auch wenn die Verbindung erst später da ist. Bis dahin steht sie im Hinweis über der Liste. Gilt für Pläne, Dateien, neue Versionen und eigene Word-Vorlagen (`web/js/speicher.js`, `web/js/anlage.js`, `web/js/vorgaben.js`, `tests/browser_plaene_hochladen.py`).

## Version 1.33.0 – Termine über mehrere Tage, mehrere Anlagen je Auftrag, Anhänge, Papierkorb und Archiv, Mail-Postfach (30.12.2026)

**Zuerst den Server aktualisieren, danach alle Handys und Laptops.** Ältere App-Stände zeigen je Termin nur die erste Arbeit.

Vor und nach dem Aktualisieren wichtig:
- **Neue Passwörter brauchen 12 Zeichen.** Bestehende gelten weiter.
- **Beim Umzug des Servers** auch `daten/mail.schluessel` mitnehmen; ohne die Datei gibt jeder sein Mail-Kennwort neu ein.
- **Gelöschtes:** In der ersten Nacht kommt auch früher Gelöschtes ins Archiv. Endgültig gelöscht wird nur nach Bestätigung durch einen Administrator.
- **Serverprotokoll:** Anmeldungen, die älter als 90 Tage sind, und andere Einträge, die älter als 2 Jahre sind, löscht der Server in der ersten Nacht. Wer sie länger braucht, stellt noch am Tag der Aktualisierung unter „Aufbewahrung“ eine längere Frist ein oder speichert sie im Serverprotokoll als CSV.
- **Einstellungen › Server & Sicherung** hat sieben Seiten: Zustand, Sicherung, Papierkorb, Archiv, Aufbewahrung, Mail-Postfach, Serverprotokoll.

- **Wartungsfelder: Datum in einer Zeile.** Das Datum im Feld („30.12.“) bricht nicht mehr um – in der Übersicht (Tabelle, Karten am Handy, Liste „Nebeneinander“) und auf Kunden- und Objektseite. In der Liste „Nebeneinander“ wird die Beschriftung („Mai–Aug“, „1. Halbjahr“) nicht mehr gekürzt. Die Ziffern im Datum sind gleich breit, jedes Datum braucht also denselben Platz; die Felder sind nie schmaler als ihr Inhalt und in jeder Zeile gleich breit, ob ein Datum darin steht oder nicht. In den Karten stehen Mängel und Aufträge weiter in jeder Karte an derselben Stelle (`web/app.css`, `tests/browser_wartungsfeld.py`, Plan `docs/superpowers/plans/2026-12-30-wartungsfeld-datum-plan.md`).

- **PDF-Erzeugung am Server:** Der Wandler (Chrome, Edge, Chromium) bekommt das Dokument jetzt über eine eigene Adresse auf dem Server selbst, mit festen Regeln für die ganze Seite: Sie zeigt nur, was im Dokument steht, und lädt nichts nach. Das gilt auch für Protokolle im Mail-Anhang. Der Wandler fragt dabei nicht mehr im Internet nach eigenen Aktualisierungen (`lib/pdfwandler.py`).
- **Behoben – Text in Dokument-PDFs:** Stand in einem Dokument Text wie „data =5“ oder „action = Reset“, fehlte er in der PDF. Jetzt bleibt er stehen (`lib/pdfwandler.py`).
- Tests: `tests/server_test_pdf_laden.py`.

- **Gerät (Laptop, App) – nur die eigene Oberfläche:** Das Servicebuch auf dem Gerät antwortet einer Webseite nur noch, wenn sie seine eigene Oberfläche ist. Andere Seiten im selben Browser bekommen von `/api` und `/geraet` keine Antwort. Abgleich mit der App, Bluetooth und Installation sind nicht betroffen (`server.py`).
- **„Gerät leeren und neu koppeln“:** Geleert wird erst, wenn der Server den Kopplungscode angenommen hat. Bei einem Tippfehler im Code oder nicht erreichbarem Server bleibt alles auf dem Gerät, auch noch nicht gesendete Arbeit (`lib/kopplung.py`).

- **Abgleichsdatei – Dateien wie beim Hochladen:** Für Fotos und Dateien aus einer Abgleichsdatei gelten jetzt dieselben Regeln wie beim Hochladen: nur an Anlagen, die der einlesende Benutzer sieht; Firmenvorlagen nur vom Administrator; Größe und Logo-Regeln. Abgelehnte oder beschädigte Dateien stehen mit Grund in der Meldung, der Rest wird übernommen (`server.py`).
- **Einträge an Aufträgen und Vorgängen:** Wer nur bestimmte Anlagen sieht, kann Notizen, Mängel und Ähnliches nur an Aufträge und Vorgänge hängen, die er sieht (`server.py`).
- **Behoben – falsch aufgebaute Felder:** Schickte ein Gerät einen Verweis (Anlage, Auftrag, Vorgang …) in falscher Form oder sehr tief geschachtelte Daten, meldete der Server einen internen Fehler und verwarf das ganze Paket. Jetzt wird nur dieser Eintrag abgelehnt, die übrigen kommen an (`server.py`).
- Tests: `tests/server_test_eingaben.py`.

- **Anmeldung nach Fehlversuchen:** Die Wartezeit steigt nach je 5 Fehlversuchen (1, 5, 15, dann 60 Minuten) und wird auf der Anmeldeseite heruntergezählt. Ab 20 Fehlversuchen für ein Konto in 24 Stunden steht ein Hinweis bei den Administratoren in „Mein Bereich“. Ab 50 meldet sich dieses Konto nur noch an bekannten Browsern an, bis ein Administrator freigibt, längstens 24 Stunden. Gekoppelte Geräte gleichen immer weiter ab (`lib/anmeldeschutz.py`, `server.py`, `lib/kopplung.py`, `web/js/anmeldeschutz.js`).
- **Hinweis nach der Anmeldung:** „Fehlversuche mit deinem Anmeldenamen“ mit Anzahl, Zeit und Adresse.
- **Neue Passwörter ab 12 Zeichen**, ohne häufige Passwörter und ohne den eigenen Namen. Bestehende gelten weiter. Mit `"passwortregeln": "einfach"` in `einstellungen.json` gelten die bisherigen 8 Zeichen (`lib/passwortregeln.py`). Hilfe: „Anmelden: Passwort, Fehlversuche und Sperre“.
- Tests: `tests/anmeldeschutz_test.py`, `tests/passwortregeln_test.py`, `tests/server_test_anmeldeschutz.py`, `tests/browser_anmeldeschutz.py`; Testserver laufen mit den einfachen Passwortregeln.
- **Serverprotokoll:** „Serverprotokoll“ unter Einstellungen › Server & Sicherung ersetzt den bisherigen Verlauf und zeigt Anmeldungen, Konten und Rechte, Geräte, Einstellungen, Importe, Gelöschtes und den Server, bei Änderungen mit vorher und nachher. Filter nach Zeitraum, Bereich und Person, Suche ab 2 Zeichen, „Als CSV speichern“ (`lib/protokoll.py`, `server.py`, `lib/kopplung.py`, `web/js/serverprotokoll.js`, `web/js/einstellungen.js`).
- **Aufbewahrung:** Anmeldungen 90 Tage, alles andere 2 Jahre; Administratoren stellen das unter „Aufbewahrung“ ein. **Nach dem Update löscht der Server in der ersten Nacht Anmeldeeinträge, die älter als 90 Tage sind.**
- **Neues Recht „Serverprotokoll ansehen“:** mitgeliefert nur für Administratoren, einstellbar je Rolle und Konto (`web/js/rollenrechte.js`). Hilfe: „Serverprotokoll: wer hat was verwaltet?“ (`web/wiki.json`).
- Gesendete Mails stehen im Protokoll mit Betreff und Anzahl der Empfänger; die Adressen stehen weiter im Versandnachweis der Anlage.
- Tests: `tests/protokoll_test.py`, `tests/server_test_protokoll.py`, `tests/browser_serverprotokoll.py`.
- **Anmeldung:** Fehlversuche werden an einer Stelle gezählt; das Entsperren per Fingerabdruck oder Gesicht zählt mit (`server.py`).
- **Verbindungen:** Ungenutzte offene Verbindungen schließt der Server nach 30 Sekunden (einstellbar: `wartezeit_kopf` in `einstellungen.json`). Hochladen und Herunterladen großer Dateien über langsame Leitungen bleiben wie bisher möglich (`server.py`).
- Tests: `tests/server_test_anmeldung.py`.

- **Weniger Datenmenge beim Abgleich:** Der Server packt Antworten in Textform (gzip), wenn der Aufrufer das annimmt. App und Laptop holen ihre Daten jetzt gepackt, auch beim Abgleich untereinander über Bluetooth. Gemessen mit einem erfundenen Bestand (6 500 Anlagen): erstes Datenpaket 5,8 MB → 0,16 MB. Ältere Geräte bekommen die Antworten wie bisher (`server.py`, `lib/kopplung.py`, `lib/partner.py`).
- **Oberfläche im Browser lädt schneller:** Dateien der Oberfläche werden gepackt übertragen und bei einem erneuten Aufruf nur noch geholt, wenn sie sich geändert haben. Gemessen: erster Aufruf 3,7 MB → 1,3 MB, erneuter Aufruf 3,7 MB → 0,03 MB (`server.py`).
- Tests: `tests/server_test_datenmenge.py`.

- **Notifier-Datenbank (.mdb) importieren:** Eine beschädigte oder unvollständige Access-Datei führt jetzt zur Meldung „Die Access-Datei ist beschädigt oder unvollständig …“ statt zu „Interner Fehler am Server“ (`lib/mdb.py`, `lib/importe.py`).
- Tests: `tests/importe_mdb_test.py` liest erstmals eine (erfundene) Access-Datei und prüft 1 500 beschädigte Fassungen; Erzeuger `tests/helfer/mdb_beispiel.py`.

- **Sicherung an einem zweiten Ablageort:** Unter Einstellungen › Server & Sicherung lässt sich ein Ordner auf einem anderen Laufwerk des Servers eintragen (zweite Festplatte, USB-Platte, eingebundenes Netzlaufwerk). Nach jeder Sicherung legt der Server dort alles ab, was eine Wiederherstellung braucht: die Sicherungen der Datenbank, alle Dateien (Pläne, Fotos, Dokumente) und das Zertifikat. Beim ersten Mal kopiert er alles, danach nur Neues. Am Server Gelöschtes bleibt dort noch 14 Tage. Die Seite zeigt den letzten Lauf; klappt die Ablage nicht oder ist sie älter als zwei Tage, steht eine Warnung dort und bei Konten mit dem Recht „Datensicherung“ in „Mein Bereich“ (`server.py`, `web/js/einstellungen.js`, `web/js/meinbereich.js`). Die Anleitung „Datensicherung und Wiederherstellen“ nennt die Schritte (`web/wiki.json`). Entwurf: `docs/superpowers/specs/2026-12-30-sicherung-zweiter-ort-design.md`. Tests: `tests/server_test_sicherung_ziel.py`, `tests/browser_sicherung_ziel.py`.
- **Sicherung zurückgespielt – Geräte bleiben nicht mehr auf einem Stand, den der Server nicht kennt:** Wird der Datenordner aus einer Dateisicherung zurückgespielt (auch auf einem neuen Rechner), konnte ein Gerät bisher unbemerkt an seinem höheren Stand weitermachen: Es behielt Einträge, die der Server nicht mehr hatte, und bekam neue Einträge des Servers nicht. Jetzt nennen Geräte und Browser beim Senden und Holen ihren Stand; liegt die Datenbank dahinter, bekommt der Server eine neue Kennung und alle laden seinen Stand neu. Noch nicht Abgeglichenes eines Geräts bleibt und wird gesendet (`server.py`, `lib/kopplung.py`, `web/js/speicher.js`).
- **Voller Speicher am Server:** Statt „Interner Fehler am Server“ steht da „Der Speicher dieses Rechners ist voll. Die Änderung wurde nicht gespeichert …“ (Fehler 507). Lesen geht weiter, die Datenbank bleibt heil (`server.py`).
- **Server mit neuem Zertifikat:** Ein gekoppeltes Gerät zeigte bisher nur „nicht erreichbar“. Jetzt nennt es den Grund und den Weg: neu koppeln, die Daten bleiben (`lib/kopplung.py`).
- **Anleitung „Datensicherung und Wiederherstellen“** im Wiki (`web/wiki.json`): was in die Sicherung gehört, die Schritte zum Zurückspielen und was danach gilt; Link „Hilfe“ unter Einstellungen › Server & Sicherung › Sicherung (`web/js/einstellungen.js`).
- Das Hinterlegen des Geräteschlüssels am Server läuft nicht mehr gleichzeitig aus Anmeldung und Abgleich (`lib/kopplung.py`).
- Tests: `tests/server_test_betrieb.py` (voller Speicher, Sicherung zurück mit und ohne `stand.json`, Zertifikat erneuert).

- Tests zuverlässiger: `tests/browser_import.py` wartet auf laufende Abrufe, bevor die Technikerliste geleert wird (auf GitHub einmal rot); `tests/docker_start_test.py` läuft auch als Hintergrundauftrag einer Shell. Der Prüflauf holt den Zweignamen über eine Variable (`.github/workflows/tests.yml`).

- **Doppelklick öffnet ein Fenster nur noch einmal:** Bei „Bearbeiten“ (Kunde, Objekt, Anlage), „＋ Ansprechpartner“, „Objekt verbinden“ und „＋ Auftrag“ lag nach einem Doppelklick dasselbe Fenster zweimal übereinander; wer beide bestätigte, legte den Eintrag doppelt an. Der zweite Klick eines Doppelklicks löst eine noch laufende Aktion nicht mehr erneut aus. Einzelne Klicks, die Tastatur und sofort wirkende Schaltflächen bleiben wie bisher (`web/js/app.js`).
- Tests: `tests/browser_doppelklick.py`.

### Abschlussprüfung der Oberfläche (30.12.2026)
- **Eingabefelder heben sich deutlicher ab:** Der Rahmen aller Felder, Auswahllisten und Mehrfachfelder ist dunkler (mindestens 3 : 1 zur Umgebung, bisher 1,3 bis 1,6 : 1) – in allen Designs, hell und dunkel. Die Felder der Melder-Matrix bleiben, wie sie sind (`web/app.css`).
- **Handy:** Die Auswahl „Status“ in der Übersicht des Auftrags ist 44 px hoch.
- Befunde und offene Vorschläge (Tippflächen am Handy): `docs/befunde/2026-12-30-abschlusspruefung-oberflaeche.md`. Test: `tests/browser_feldrahmen.py`; `tests/browser_design_papier.py` erwartet die neue Linienfarbe des Designs „Papier“.

- **Terminliste bei vielen Terminen schneller:** Die Seite „Termine“ zeigt wie Übersicht und Auftragsliste zuerst 100 Termine ab dem gewählten Datum; „weitere 100 anzeigen“ und „alle anzeigen“ holen den Rest. Ein anderer Filter beginnt wieder vorn (`web/js/app.js`). Test: `tests/browser_terminliste.py`.

### Sitzungen am Server (30.12.2026)
- **Der Server meldet selbst ab:** Gilt für ein Konto oder seine Rolle eine Vorgabe „Automatisch abmelden“, beendet der Server eine Anmeldung im Browser auch selbst, sobald sie so lange keinen Kontakt zum Server hatte – etwa nach geschlossenem Browser oder ausgeschaltetem Gerät. Bisher meldete nur die geöffnete Oberfläche ab, am Server galt die Anmeldung bis zu 30 Tage. Ohne Vorgabe bleibt es bei 30 Tagen.
- **Gesperrt wird nichts:** Konto und Daten bleiben, neu anmelden genügt; nicht abgeglichene Eingaben bleiben auf dem Gerät. Gekoppelte Geräte (App, Laptop) gleichen unverändert weiter ab.
- Zu beachten: Wer im Browser länger als die Vorgabe ohne Verbindung arbeitet, meldet sich nach der Rückkehr ins Netz neu an (`server.py`, Hinweis in `web/js/einstellungen.js`). Test: `tests/server_test_sitzung.py`.

- **Allgemeines Mail-Postfach:** Der Administrator kann unter Einstellungen › Server & Sicherung ein allgemeines Postfach eintragen (Adresse, Ausgangsserver, Kennwort). Dann gehen alle Mails darüber hinaus, eigene Ausgangsserver der Benutzer ruhen und bleiben gespeichert. Ohne Eintrag sendet jeder über seinen eigenen Ausgangsserver, wie bisher. Jeder Benutzer gibt unter Mein Konto › E-Mail seine eigene Adresse an: Dorthin geht eine Blindkopie jeder Mail, die er versendet, und sie steht als Antwortadresse in der Mail. Der Sendedialog nennt Postfach und Blindkopie. Handy und Laptop senden dann über den Server, das Kennwort des Postfachs bleibt dort; ohne Verbindung zum Server wartet die Mail im Postausgang (`server.py`, `lib/kopplung.py`, `web/js/mail.js`, `web/js/einstellungen.js`). Entwurf: `docs/superpowers/specs/2026-12-30-mail-allgemeines-postfach-design.md`. Tests: `tests/server_test_mailpostfach.py`, `tests/browser_mailpostfach.py`.
### Kennwort des Mail-Kontos am Server (30.12.2026)
- **Verschlüsselt abgelegt:** Der Server legt das Kennwort des eigenen Ausgangsservers (Einstellungen › Mein Konto › E-Mail) verschlüsselt ab. Der Schlüssel liegt als eigene Datei im Datenordner (`daten/mail.schluessel`, nur für den Besitzer lesbar), nicht in der Datenbank und nicht in deren Sicherungen. Vorhandene Einträge bringt der Server beim ersten Start in das neue Format; an der Bedienung ändert sich nichts (`lib/mailgeheim.py`, `server.py`).
- **Zu beachten beim Umzug:** Wer den Server auf einen anderen Rechner umzieht, nimmt `daten/mail.schluessel` mit. Fehlt die Datei, bleiben alle übrigen E-Mail-Einstellungen erhalten; jeder trägt nur sein Kennwort einmal neu ein, der Versand weist darauf hin. Gekoppelte Geräte (App, Laptop) sind nicht betroffen, dort ist die Tabelle wie bisher mit dem Schlüssel des Geräts verschlüsselt. Test: `tests/server_test_mailgeheim.py`.

### Rechte am Datenordner unter Linux und macOS (30.12.2026)
- **Nur für das eigene Konto:** Datenordner, Datenbank, Sicherungen, Protokoll, Zertifikat und die Einstellungsdatei gehören jetzt bei jeder Installationsart nur dem Konto, unter dem das Programm läuft – auch im entpackten ZIP-Ordner und auf dem Laptop, so wie bisher schon beim Linux-Dienst und in Docker. Einen bestehenden Datenordner stellt das Programm beim nächsten Start einmal um (`server.py`, `rechte_eng`).
- **Zu beachten:** Liest ein anderes Konto den Datenordner (z. B. ein eigenes Sicherungsprogramm), läuft es künftig unter demselben Konto oder als Administrator; einen Unterordner, den man danach selbst freigibt, lässt das Programm so. Windows und die Android-App sind nicht betroffen. Test: `tests/server_test_dateirechte.py`.

### Grenzen für Importdateien (30.12.2026)
- **Import von Ereignisspeicher und Melderlisten am Server:** Eine Datei darf höchstens 100 MB groß sein (bisher 64 MB); XML-Dateien – Hekatron-Revisionsliste, die XML-Dateien im Notifier-Inspire-Export – höchstens 100 Ebenen tief verschachtelt sein und 2 000 000 Elemente haben. Was darüber liegt, weist der Import mit einer klaren Meldung ab. Die Grenzen sind an Anlagen mit 16 000 Meldern bemessen (Inspire-Export: rund 320 000 Elemente, 12 MB, 16 Ebenen) und lassen das Sechsfache zu; solche Exporte werden gelesen wie bisher (`lib/importe.py` `xml_wurzel`, `server.py`).
- Messung: Revisionsliste mit 20 000 Einträgen unverändert 0,09 s; mit 150 000 Einträgen 0,8 s statt 0,6 s. Test: `tests/importe_grenzen_test.py`.

- **Bauabläufe: fremde Bausteine mit Prüfsumme.** Jede GitHub-Aktion steht mit der vollen Kennung ihres Standes in den Bauabläufen (Version als Kommentar dahinter), das Docker-Grundabbild mit seinem sha256-Wert (`.github/workflows/*.yml`, `Dockerfile`). Neue Stände schlägt Dependabot als Pull Request vor (`.github/dependabot.yml`). Für Benutzer ändert sich nichts. Regel in `MITARBEIT.md` und `docs/VORGABEN.md`, Test `tests/lieferkette_test.mjs`.
### Prüfregeln: Lebensdauer der Melder in der Auslieferung (30.12.2026)
- **Linienförmige Rauchmelder ohne Austauschfrist:** Die mitgelieferte Liste unter Einstellungen › Kataloge › Prüfregeln nennt 8 Jahre nur noch für optische Rauchmelder (ORM), Mehrkriterienmelder (O/T) und Ansaugrauchmelder (RAS). Der linienförmige Rauchmelder (LRM) ist entfallen: DIN 14675-1, Abschnitt 11.5.3, nennt die Fristen für automatische punktförmige Melder (Vorgabe des Auftraggebers, Quelle: Merkblatt 33019 von ZVEI und BHE). Für LRM entstehen damit keine Hinweise „Meldertausch fällig“ mehr, solange an der Meldegruppe keine eigene Frist steht (`web/js/fach.js`).
- **Zu beachten:** Eine bereits gespeicherte Liste bleibt, wie sie ist; dort lässt sich die Zeile „LRM“ von Hand entfernen. Tests: `tests/fach_test.mjs`, `tests/browser_v151.py` (Zahl der mitgelieferten Zeilen 3 statt 4).

### Schaltflächen im Text (30.12.2026)
- **Gleichmäßige Zeilen:** Schaltflächen in einem Satz (z. B. „Karte“, „Zum Vorgang“, „Foto des Zettels“, „Beleg ansehen“) sind nicht mehr höher als die Textzeile. Am Handy bleibt die Fläche zum Antippen gleich groß.
- **Eigene Zeile:** Stehen mehrere Aktionen im Hinweis (interner Auftrag, Mail-Empfänger) oder ist es die wichtigste (Kopplungscode, „Mithören beenden“), stehen sie jetzt unter dem Text.
- **Untereinander in einer Spalte:** „Öffnen“ bei Terminen ohne Datum, Dateien eines Schritts, Verlauf im Wiki, Wechsel im Notdienst.
- **Plan, Blockschaltbild und Dokument:** Eine lange Überschrift bricht neben „← Zurück“ um statt darunter.
- „Hilfe“ und die Schritte in der Auftragsübersicht sind leichter zu treffen, die Zeilen bleiben gleich hoch.
- Tests: Der Rundgang durch alle Seiten meldet Schaltflächen, die höher als ihre Textzeile sind (`tests/layout_pruefer.py`, `tests/browser_knopf_im_text.py`).
- Dateien: `web/app.css` und die Seiten unter `web/js` (u. a. `anlage.js`, `auftragsblatt.js`, `kern.js`, `mail.js`, `listen.js`, `notdienstseite.js`, `phasenteile.js`, `planeditor.js`, `dokumenteditor.js`, `pruefung.js`, `wiki.js`).

### Neue Version laden: Fortschritt, Fortsetzen, wahre Ursache (30.12.2026)
- **Sofort sichtbar:** Nach dem Tippen auf „Laden“ stehen Balken und Menge da („18,2 von 43,8 MB geladen“), im Popup, in „Mein Bereich“ und unter Einstellungen › Geräte & Abgleich. Solange geladen wird, gibt es keinen zweiten Knopf „Laden“. Ein Tippen geht auch dann nicht verloren, wenn das Gerät gerade selbst nach Updates sucht.
- **Verbindung weg:** Das Laden geht dort weiter, wo es aufgehört hat, erst nach Sekunden, dann von selbst nach 5 bis 60 Minuten oder sofort mit „Weiterladen“. Geprüft wird immer die ganze Datei; passt sie nicht, wird sie gelöscht.
- **Ursache statt „GitHub ist nicht erreichbar“:** kein Internet, zu langsam, falsche Uhrzeit oder Filter im Netz, Begrenzung oder Störung bei GitHub, zu wenig Speicher.
- Dateien: `lib/aktualisierung.py`, `lib/geraetupdate.py`, `server.py`, `web/js/updates.js`, `web/app.css`, `web/wiki.json`. Tests: `tests/aktualisierung_test.py`, `tests/geraetupdate_test.py`, `tests/browser_update.py`

### Neue Version: Popup bei jedem Start (30.12.2026)
- Steht eine neue Version bereit, erscheint sie **bei jedem Start als Popup**, zusätzlich zur Karte in „Mein Bereich“: in der App und am Laptop für alle, im Browser am Server für Administratoren mit dem Recht „Datensicherung“. Von dort geht es direkt weiter, z. B. „Jetzt installieren“; „Später“ schließt es bis zum nächsten Start.
- In der App zählt als Start auch, wenn sie nach mehr als einer halben Stunde wieder geöffnet wird.
- Dateien: `web/js/updates.js`, `web/js/app.js`, `web/wiki.json`, `docs/VORGABEN.md`. Test: `browser_update`.

- **Neu – Abgleich im Hintergrund (Android-App):** Ist die App im Hintergrund geöffnet oder das Handy gesperrt, gleicht sie etwa alle 15 Minuten ab. Nicht, wenn sie geschlossen oder niemand angemeldet ist. Dafür wird kein Schlüssel und kein Passwort gespeichert; das automatische Abmelden gilt auch im Hintergrund. Schalter und Zeit des letzten Laufs unter Einstellungen › Geräte & Abgleich › Abgleich. Braucht die gleichzeitige Version von pruefbuch-android (`lib/kopplung.py`, `web/js/hintergrund.js` neu, `web/js/einstellungen.js`, `web/js/app.js`, `web/sw.js`, `web/wiki.json`, Tests `hintergrund_test.py`, `browser_hintergrund.py`).
- **Abgebrochener Vollabgleich:** Reißt die Verbindung ab, während ein Gerät nach geänderter Freigabe alles neu lädt, holt der nächste Abgleich das vollständig nach (`lib/kopplung.py`).
- **Automatisches Abmelden** greift bei der Rückkehr in die App oder zum Browser sofort (`web/js/app.js`).
- **App geschlossen heißt abgemeldet:** Beim Schließen der Android-App verschließt sie die Daten; nach jedem Neustart des Gerätedienstes ist eine neue Anmeldung nötig (`lib/kopplung.py`, `server.py`).

### „Server & Sicherung“ in sieben Seiten aufgeteilt (30.12.2026)
- **Je Seite ein Thema:** Zustand (mit Updates), Sicherung, Papierkorb, Archiv, Aufbewahrung, Mail-Postfach und Serverprotokoll statt einer langen Seite. Die sechs Punkte der Einstellungen bleiben, alte Links führen weiter ans Ziel.
- **Aufbewahrung:** alle Fristen für Papierkorb, Archiv und endgültiges Löschen stehen beieinander.
- Der Hinweis in „Mein Bereich“ führt direkt ins Archiv.
- **Behoben – Anhänge:** „Zur Liste“, „Zum Plan“ und „Zum Schaltbild“ reagierten gleich nach dem Auswerten manchmal nicht, wenn eine ältere Abfrage verspätet ankam (`web/js/anhaengeui.js`, Test `browser_anhaenge`).
- **Behoben:** Auf einem gekoppelten Gerät erschien „Server & Sicherung“ und zeigte nur eine Fehlermeldung. Der Punkt steht jetzt nur noch am Server.
- Dateien: `web/js/einstellungen.js`, `web/js/speicherui.js`, `web/js/archivui.js`, `web/js/updates.js`, `web/app.css`, `web/wiki.json`, `server.py`; Tests `browser_einstellungen`, `browser_archiv`, `browser_geraetespeicher`, `browser_layout`

### Archiv für Gelöschtes, endgültig löschen nach Bestätigung (30.12.2026)
- **Papierkorb für alles:** Unter „Server & Sicherung › Papierkorb“ stehen jetzt alle gelöschten Einträge, auch Termine, Aufträge, Lieferscheine und Kunden. Nach der Frist kommen sie **ins Archiv**, statt endgültig zu verschwinden. Auch früher Gelöschtes kommt mit dem Update ins Archiv.
- **Archiv** nur für Administratoren: suchen, wiederherstellen, exportieren, Löschsperre setzen. Handys und Laptops verlieren den Inhalt beim nächsten Abgleich.
- **Aufbewahrung nach Gesetz:** Protokolle 10, Lieferscheine, Stunden und Material 8, Aufträge und Schriftverkehr 6 Jahre, alles andere 1 Jahr. Länger ist wählbar, kürzer als vorgeschrieben nicht.
- **Endgültig löschen nur nach Bestätigung:** Ist eine Frist abgelaufen, schlägt das Programm die Löschung vor, höchstens einmal im Monat in „Mein Bereich“. Der Administrator wählt Gruppen und Tag (empfohlen in 30 Tagen) und kann bis dahin zurücknehmen. Danach bringen weder Geräte noch Importe oder eine zurückgespielte Sicherung die Einträge zurück.
- **Export als ZIP** mit Übersicht, Tabelle, allen Angaben und Dateien im Original, auf Wunsch mit Kennwort.
- **Vorzeitig löschen** mit Grund, nur ohne gesetzliche Frist. „Endgültig löschen“ im Papierkorb entfällt dafür.
- Nachweise gesendeter Mails werden nach 6 Jahren zur Löschung vorgeschlagen, erledigte Konflikte verschwinden nach 90 Tagen.
- **Hilfe:** neuer Artikel „Archiv und endgültiges Löschen“.
- Dateien: `lib/archiv.py`, `lib/archivdienst.py`, `lib/archivexport.py`, `lib/zipkennwort.py`, `web/js/archivui.js` (neu), `server.py`, `web/js/speicherui.js`, `web/js/loeschen.js`, `web/js/einstellungen.js`, `web/js/meinbereich.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`; Tests `archiv_test`, `server_test_archiv`, `browser_archiv`

### Löschen im laufenden Auftrag, Papierkorb, Speicher auf dem Gerät (30.12.2026)
- **Anhänge und Dokumente löschen,** solange der Auftrag läuft, auch fertige Protokolle. Nach dem Abschluss löscht niemand mehr etwas, auch nicht der Administrator.
- **Löschung beantragen:** Wer fremde Einträge nicht selbst löschen darf, stellt einen Antrag. Der Projektleiter des Auftrags oder wer den Eintrag hochgeladen hat, bestätigt oder lehnt ab. Anträge stehen im Auftrag und in „Mein Bereich“.
- **Papierkorb** im Auftrag und unter „Server & Sicherung“: wiederherstellen bis zum Ablauf der Frist (7 bis 180 Tage, mitgeliefert 30).
- **Nötige Protokolle:** Wurde ein fertiges Protokoll gelöscht, steht es im Abschluss unter „Für den Abschluss nötig“ mit „Neu erstellen“. Vorher lässt sich der Auftrag nicht abschließen.
- **Dateien vom Gerät entfernen:** App und Laptop entfernen lange nicht geöffnete Dateien, nur bei sich. Beim Öffnen laden sie neu. Nicht Hochgeladenes und Dateien laufender Aufträge bleiben. Mitgeliefert: App 30 Tage, Laptop nie.
- **Einstellbar:** Löschrecht je Rolle und Konto, Frist des Papierkorbs, Gerätespeicher als Vorgabe für alle, je Konto und je Gerät, dazu „Jetzt aufräumen …“ mit Vorschau.
- **Hilfe:** zwei neue Artikel, „Anhänge und Dokumente löschen, Papierkorb“ und „Speicherplatz auf dem Gerät“.
- **Oberfläche geprüft:** Nach einem Fenster aus „⋯“ steht der Fokus wieder dort; Fehlermeldungen sind im dunklen Modus lesbar (`web/js/kern.js`, Bericht `docs/befunde/2026-12-30-loeschen-oberflaeche.md`).
- **Zuerst den Server aktualisieren,** danach App und Laptops.
- Dateien: `web/js/loeschregeln.js`, `web/js/loeschen.js`, `web/js/speicherui.js`, `lib/loeschen.py`, `lib/geraetespeicher.py` (neu), `server.py`, `lib/kopplung.py`, `web/js/fach.js`, `web/js/rollenrechte.js`, `web/js/anhaengeui.js`, `web/js/phasenteile.js`, `web/js/anlage.js`, `web/js/auftrag.js`, `web/js/dokumenteditor.js`, `web/js/kette.js`, `web/js/abschlussauftrag.js`, `web/js/meinbereich.js`, `web/js/einstellungen.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`, `LIES MICH.txt`; Tests `server_test_loeschen`, `loeschregeln_test`, `geraetespeicher_test`, `browser_loeschen`, `browser_geraetespeicher`

### Anhänge zentral im Auftrag (30.12.2026)
- **Neuer Punkt „Anhänge“** im Auftrag, direkt unter „Notizen“: alle Dateien und Fotos des Auftrags und seiner Schritte an einer Stelle, mit Filter und Anzahl in der Leiste.
- **Beim Hochladen gleich festlegen:** Anlage, Schritt, Art (Foto, Plan, Blockschaltbild, Verzeichnisse, Datei der Zentrale, Prüfbericht …) und ob die Datei **ausgewertet** wird. Mehrere Dateien in einem Zug, auch hineingezogen oder mit der Kamera; die Art wird aus dem Namen vorgeschlagen.
- **Auswerten:** Plan → „Pläne“ mit gelesenen Nummern, BuildWatch-Datei → änderbares Blockschaltbild, Meldegruppen- und Lautsprecherverzeichnis → Vorschau zum Übernehmen, Datei der Zentrale → „Import & Zentrale“. Übernommen wird nur nach Bestätigung, bei laufendem Vorgang in dessen Entwurf. Lässt sich jederzeit nachholen.
- **Nachträglich ändern:** Art, Anlage, Schritt und Notiz einer Datei; gilt auch auf App und Laptop.
- „Dokumente“ eines Schritts öffnet dasselbe Fenster mit vorgewähltem Schritt.
- **Aufklappmenüs „⋯“** öffnen am unteren Bildschirmrand nach oben und liegen nicht mehr unter der Fußleiste (`web/js/leiste.js`). **Statistik:** Spaltenköpfe zum Sortieren sind am Handy leichter zu treffen.
- **Behoben – App:** Dateien ließen sich in der Android-App nicht öffnen, weil die Sicherheitsregel der Seite das Lesen sperrte (`web/js/anlage.js`).
- **Zuerst den Server aktualisieren:** Ein älterer Server legt die neuen Arten als „Sonstiges“ ab.
- Dateien: `web/js/anhaenge.js`, `web/js/anhaengeui.js`, `web/js/anhangauswertung.js` (neu), `web/js/auftrag.js`, `web/js/auftragsnav.js`, `web/js/phasen.js`, `web/js/phasenteile.js`, `web/js/speicher.js`, `web/js/planeditor.js`, `web/js/lautsprecherui.js`, `web/js/importe.js`, `web/js/importzentrale.js`, `web/js/dokumenteditor.js`, `web/js/anlage.js`, `web/js/kern.js`, `web/app.css`, `web/wiki.json`, `server.py`, `lib/kopplung.py`, `lib/partner.py`; Tests `anhaenge_test`, `server_test_anhaenge`, `browser_anhaenge`.

### Pläne und Dokumente zoomen, bewegen, Hinweis beim Laden (30.12.2026)
- **Plan aus der Melder-Matrix:** zoomen und bewegen, in der App mit einem und zwei Fingern, am PC mit Maus und Mausrad. Das Fenster zeigt zuerst den ganzen Plan; „Zum Melder“ bzw. „Zum Messpunkt“ holt ihn groß in die Mitte.
- **Gleiche Bedienung in allen Ansichten:** Plan-Editor, Blockschaltbild (auch im fertigen Dokument), Protokolle, Dokumentvorschau, Fotos und Bilddateien.
- **Fotos und Bilddateien** öffnen in einem Fenster statt in einem neuen Tab. **In der App** öffnen sich jetzt auch PDF und andere Dateien; bisher geschah nichts.
- **Hinweis statt kaputtem Bild:** Ist ein Plan noch nicht auf dem Gerät, steht dort der Grund: wird geladen, keine Verbindung, noch nicht übertragen, zu groß für Bluetooth, fehlt auf dem Server, beschädigt. Der Plan erscheint von selbst, sobald er da ist; „Erneut versuchen“ geht jederzeit.
- **Zuerst den Server aktualisieren:** Ein älterer Server nennt den Grund nicht, dann heißt es nur „konnte nicht geladen werden“.
- Dateien: `web/js/zoomflaeche.js`, `web/js/dokzoom.js`, `web/js/dateifenster.js`, `web/js/bildladen.js`, `web/js/ladehinweis.js` (neu), `web/js/planpopup.js`, `web/js/planeditor.js`, `web/js/bsbeditor.js`, `web/js/anlage.js`, `web/js/phasenteile.js`, `web/js/auftragsbuch.js`, `web/js/dokumenteditor.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`, `server.py`, `lib/kopplung.py`.

### Abschluss einer Inbetriebnahme beim Projektleiter anfragen (30.12.2026)
- **Abschluss anfragen:** Monteure schließen eine Inbetriebnahme nicht selbst ab, sondern fragen den Abschluss an. Das Fenster nennt den Projektleiter und die offenen Punkte; sind welche offen, ist ein Hinweis Pflicht (`web/js/abschlussanfrageui.js`, `web/js/ibn.js`).
- **Warten:** Der Schritt heißt „Abschluss angefragt“ und ist für Monteure und Techniker gesperrt, die Zeit vor Ort endet. „Anfrage zurückziehen“ gibt ihn wieder frei (`web/js/abschlussanfrage.js`, `web/js/kette.js`, `web/js/vorortui.js`).
- **Entscheiden:** Die Anfrage steht beim Projektleiter des Auftrags in „Mein Bereich“, ohne Projektleiter bei allen Projektleitern. Er ergänzt, schließt ab oder gibt mit Bemerkung zurück. Als Vertretung darf jeder andere Projektleiter entscheiden (`web/js/meinbereich.js`).
- **Einstellbar:** Einstellungen › Benutzer & Rechte › Rechte, Zeile „Inbetriebnahme abschließen“: „selbst“ oder „auf Anfrage“, je Rolle und je Konto. Mitgeliefert: Monteur auf Anfrage, Techniker selbst (`web/js/einstellungen.js`, `web/js/rollenrechte.js`, `server.py`).
- **Ohne Verbindung:** Die Anfrage wird beim nächsten Abgleich gesendet. Kommt eine Rücknahme erst nach dem Abschluss an, gilt der Abschluss, und „Mein Bereich“ weist darauf hin (`server.py`).
- **Zuerst den Server aktualisieren**, danach App und Laptops.

### Inbetriebnahme unterbrechen und wieder aufnehmen (30.12.2026)
- **Abgebrochenes fortsetzen:** Eine abgebrochene Inbetriebnahme, ein Meldertausch oder eine Anlagenänderung lässt sich mit allen Eingaben wieder aufnehmen: auf der Seite des Vorgangs, unter Anlage › Prüfungen oder beim Starten. Abbruch und Wiederaufnahme bleiben mit Name, Zeit und Grund stehen. Geht es gerade nicht (anderer Vorgang läuft, Auftrag abgeschlossen), steht der Grund am Knopf. Wartung und Inspektion bleiben endgültig abgebrochen (`web/js/wiederaufnahme.js`, `web/js/wiederaufnahmeui.js`, `server.py`).
- **Eindeutige Rückfrage:** „Inbetriebnahme abbrechen?“ bietet „Weiter bearbeiten“, „Später fortsetzen“ und „Inbetriebnahme abbrechen“ mit je einer Zeile zur Folge. „Später fortsetzen“ steht auch im Menü „⋯“ (`web/js/ibn.js`).
- **Behoben:** Ein abgebrochener Schritt mit erfasster Zeit stand im Auftrag als „läuft“ oder „fertig“, eine abgebrochene Anlagenänderung hieß „abgeschlossen“ (`web/js/kette.js`, `web/js/ibn.js`).
- **App und Laptop ohne Verbindung:** Wer dort fortsetzt und fertig wird, dessen Abschluss nimmt der Server auch an, wenn an der Anlage inzwischen etwas anderes läuft (`lib/kopplung.py`). Lehnt der Server ein Fortsetzen ab, schließt sich der dafür geöffnete interne Auftrag wieder (`server.py`).
- **Hauptknopf der Anlage:** Ein abgebrochener Schritt heißt „fortsetzen“ statt „beginnen“; eine abgebrochene Wartung gilt nicht mehr als nächster Schritt (`web/js/startknopf.js`, `web/js/anlage.js`).
- **Oberfläche geprüft (PC, Handy, dunkel):** Titel im Kopf eines Schritts wird nicht mehr im Wort umbrochen, „läuft“ ist überall blau, der Anlagentyp steht nicht mehr doppelt im Titel, größere Klickflächen in der Statistik. Bericht und offene Vorschläge: `docs/befunde/2026-12-30-oberflaeche.md`.
- **Zuerst den Server aktualisieren:** Ein älterer Server lehnt das Fortsetzen ab.

### Mehrere Anlagen je Auftrag (30.12.2026)
- **Schon beim Anlegen:** „Auftrag anlegen“ und „Auftrag bearbeiten“ haben „＋ Weitere Anlage“. Bisher ließ sich dort nur eine Anlage wählen. Anlagen desselben Objekts und Kunden stehen im Suchfenster oben, auch ohne Wartungsvertrag.
- **Schritte je Anlage:** Bei mehreren Anlagen wird je Schritt angehakt, für welche er gilt; jede Anlage bekommt ihren eigenen Schritt. „Als Nächstes“ und Abschluss nennen die Anlage dazu.
- **Anlagen deutlich getrennt:** In der Leiste links ist jede Anlage eine eigene obere Ebene mit ihren Schritten darunter, „1 von 3 fertig“ und „＋“ für einen Schritt an dieser Anlage. Ein Klick auf den Namen klappt sie auf und zu, das Gerät merkt sich den Zustand. Was für den ganzen Auftrag gilt (Arbeiten, Dokumentation, Abschluss), steht davor und danach. Am Handy genauso; die Zeile oben und „‹ ›“ nennen die Anlage.
- **Übersicht:** je Anlage eine Karte mit Technikern, „＋ Schritt“ und ihren Schritten, danach „Ganzer Auftrag“. Mit nur einer Anlage bleibt alles wie bisher.
- **Namen der Schritte:** Gleiche Schritte werden je Anlage gezählt. In Listen und Filtern steht die Anlagennummer dabei („Übergabe an den Betreiber · 4712“ statt „Übergabe an den Betreiber 2“).
- **Handy, Barrierefreiheit:** Links zu Schritten und Anlagen im Auftrag in Daumengröße, Tabellen und Überschriften mit vollständigen Angaben für Vorlesehilfen.
- **„＋ Anlage“ ist in der Übersicht des Auftrags immer sichtbar.** Bei nur einer Anlage lag der Knopf im zugeklappten Bereich „Auftragsdaten“. Ab zwei Anlagen hat jede „＋ Schritt“.
- **Behoben:** Den Knopf „＋ Anlage“ sahen auch Konten, die Aufträge nicht ändern dürfen; der Server lehnte die Änderung dann ab. Geplante Schritte bleiben bei ihrer Anlage, wenn eine weitere dazukommt, und entfallen, wenn ihre Anlage aus dem Auftrag genommen wird.
- Dateien: `web/js/anlage.js`, `web/js/schritte.js`, `web/js/auftragsbuch.js`, `web/js/auftrag.js`, `web/js/auftragsnav.js`, `web/js/kette.js`, `web/js/suchwahl.js`, `web/js/ablaufleiste.js`, `web/js/phasen.js`, `web/js/fach.js`, `web/js/tasten.js`, `web/js/notizenui.js`, `web/js/termine.js`, `web/js/phasenteile.js`, `web/app.css`, `web/wiki.json`; Test `tests/browser_mehrere_anlagen.py`.

### Vorgänge: ein Aufbau für alle Arten und auf jedem Weg (30.12.2026)
- **Plan, Blockschaltbild und Dokument** öffnen im selben Aufbau wie der Schritt, aus dem sie kommen: Leiste und Titel des Auftrags, darunter der Kopf des Schritts. Der Abschnitt der Herkunft bleibt markiert, „← Zurück“ führt wie bisher zurück. Gilt auch für Meldertausch, Anlagenänderung, Wartung und Inspektion, laufend und abgeschlossen (`web/js/app.js`, `web/js/auftrag.js`, `web/js/rahmen.js`).
- **Offene Punkte stehen in der Leiste:** „Prüfpunkte · 72 offen“, „Angaben · 2 offen“, erledigt „✓“. Sie zählen beim Ausfüllen mit (`web/js/auftragsnav.js`, `web/js/ibn.js`).
- **Lesezugriff:** In laufenden Vorgängen fehlen die Knöpfe zum Ändern (z. B. „Alle offenen: Geprüft“, „Abschließen“, Unterschriften), Felder sind gesperrt, auch in der Inbetriebnahme (`web/js/kern.js`, `web/js/matrixmenue.js`).
- **Ältere Vorgänge ohne Auftrag** haben dieselbe Leiste und denselben Kopf, „Abbrechen“ liegt dort jetzt unter „⋯“.
- Der erste Abschnitt heißt auch in der Überschrift „Angaben“ statt „Übersicht“.
- **Wartung und Inspektion:** Die Prüfschritte wählst du oben, wie die Prüfpunkte der Inbetriebnahme: „3/6 Melderprüfung · 48 offen“, „‹ ›“ und Fortschritt. Die dritte Spalte entfällt, die Melder-Matrix hat mehr Platz (`web/js/pruefung.js`).
- **Offene Punkte in der Leiste** auch bei Wartung, Inspektion und Aufschaltung (`web/js/auftrag.js`).
- **Gleiche Reihenfolge bei allen Vorgängen:** oben, was zu tun ist (Mängel und Bericht gehören dazu), unter dem Strich nur Pläne und Dokumente. Bei der Anlagenänderung standen „Anlage“ und „Abschluss“ darunter (`web/js/phasen.js`).
- **Handy, „‹ ›“ unten:** geht jetzt durch jeden Prüfschritt und jeden Abschnitt der Prüfpunkte, statt sie zu überspringen (`web/js/wischen.js`). Bei großer Schrift passt „Bauliche Änderungen“ in die Breite.
- **Handy:** aufklappbare Zeilen und sortierbare Spaltenköpfe in Daumengröße (`web/app.css`). Textblöcke im Dokument haben Namen für Vorlesehilfen (`web/js/dokumenteditor.js`).

- **Klarere Namen in der Leiste:** In Inbetriebnahme, Meldertausch und Anlagenänderung heißt „Anlage“ jetzt „Anlagendaten erfassen“ und „Melder“ jetzt „Melder prüfen“. Hinweise und Hilfe nennen die neuen Namen (`web/js/phasen.js`, `web/js/ibn.js`, `web/wiki.json`).

### Import überschreibt keine eigenen Angaben mehr (30.12.2026)
- **Behoben – Ringe aus Hekatron-Teilnehmerdaten (XML):** Waren die Melder schon angelegt, kamen Ring und Text nicht in die Meldermatrix. Zeilen ohne erkannten Meldertyp fielen still weg, und im Vorgang ging der Ring beim Abschluss verloren. Der Import füllt jetzt leere Ringe und Texte vorhandener Gruppen, an der Anlage und im Vorgang (`web/js/melderimport.js`, `web/js/importe.js`, `web/js/entwurf.js`, `web/js/integralxml.js`).
- **Steuerungen in drei Schritten übernehmen:** Zuordnen, Unterschiede, Übernehmen. Je Feld stehen deine Angabe und die der Datei nebeneinander, deine ist vorgewählt. Was die Datei nicht kennt, bleibt stehen. Vor dem Übernehmen zeigt eine Liste, was sich ändert (`web/js/steuerimport.js`, `web/js/steuerimportui.js`, `web/js/sgkarte.js`, `web/js/steuergruppen.js`, `web/js/anlage.js`, `web/js/ibnanlage.js`).
- **Eigene Karte „Steuerungen“** in „Import & Zentrale“ (`web/js/importzentrale.js`).
- **Abweichende Angaben wählst du selbst:** Bei Meldegruppen, Zentralen, Baugruppen, Netzteilen und Geräten steht je Zeile der Haken „aus der Datei“. Ohne Haken bleibt deine Angabe (`web/js/importabgleich.js`).
- **Stand vor dem Import zurückholen:** Unter „Bisherige Importe“ für die letzten drei Importe. Was danach geändert wurde, bleibt (`web/js/importstand.js`, `web/js/importverlauf.js`).
- **Statt „Alle vorhandenen Meldegruppen ersetzen“:** „Meldegruppen entfernen, die nicht in der Datei stehen“. Die übrigen Gruppen behalten ihre Angaben.
- **Eigene Namen und Arten** im offenen Vorschlag bleiben beim nächsten Import erhalten.
- **Oberfläche geprüft:** Vorschau der Melder am Handy als Karten, damit der Bestand sichtbar ist; Karten in „Import & Zentrale“ ohne Leerflächen; Felder für Vorlesehilfen benannt; Tippflächen in der Statistik am Handy 44 px (`web/app.css`). Bericht: `docs/befunde/2026-12-30-import.md`.
- Hilfe „Anlagendaten importieren“ angepasst (`web/wiki.json`).

### Vorschlagslisten einheitlich, keine Popups des Browsers mehr (30.12.2026)
- **Eine Vorschlagsliste für alle Felder:** Techniker, Hersteller, Typ, Rolle, Leitung, Mailempfänger, Prüfergebnis und alle weiteren Felder mit Vorschlägen zeigen dieselbe Liste, genau unter dem Feld und so breit wie das Feld. Ein Klick zeigt alle Einträge, Tippen grenzt ein („tech tom“ findet „Tom Tech“), der heutige Wert trägt einen Haken. Freie Eingabe bleibt möglich.
- **Tastatur:** ↓ öffnet die Liste (in Tabellen Alt + ↓), Enter übernimmt den markierten Eintrag, Esc schließt nur die Liste. Bleibt genau ein Eintrag übrig, ist er schon markiert.
- **Auswahlfelder** in Fenstern und Formularen haben am PC dieselbe Form (Chrome und Edge). Am Handy bleibt die Auswahl des Systems.
- **Behoben – „Alle Kundenkarten“ und „Adressen verwalten“:** Chrome blendet beim Tippen keine eigenen Vorschläge mehr über Such- und Eingabefelder. Anmeldung und Kennwörter arbeiten weiter mit Kennwortverwaltern.
- **Datenschutz:** Chrome merkt sich Eingaben aus den Feldern (z. B. Kundennamen) nicht mehr in seinem Verlauf. Früher Gemerktes löscht Chrome über „Browserdaten löschen“ › „Autofill-Formulardaten“.
- Dateien: `web/js/feldliste.js`, `web/js/vorschlagsliste.js`, `web/js/ausfuellen.js` (neu), `web/js/kern.js`, `web/js/geraetetabelle.js`, `web/app.css`; Tests `vorschlagsliste_test`, `browser_vorschlagslisten`.

### Termine und Aufträge verknüpfen (30.12.2026)
- **Ein Termin, mehrere Arbeiten:** Ein Termin gehört zu einem Objekt, wählt dort eine oder mehrere Anlagen und nennt je Arbeit Art, Anlage und auf Wunsch den Auftrag. So stehen z. B. eine Instandsetzung aus einem Auftrag und eine Wartung am selben Tag in einem Termin.
- **Der Auftrag zeigt nur Eigenes:** Auftrag, Auftragsblatt und Abschluss nennen nur die Arbeiten, die mit dem Auftrag verknüpft sind; andere Arbeiten, Anlagen und die Notiz des Termins stehen dort nicht. Kalender, Terminliste und „Mein Bereich“ zeigen den ganzen Termin, die Anlage ihre Arbeiten.
- **Verknüpfen und lösen:** „Termin verknüpfen“ im Auftrag nimmt einen vorhandenen Termin beim selben Objekt, „Lösen“ trennt ihn wieder. Steht am gewählten Tag schon ein Termin beim Objekt, bietet das Fenster „Dazu nehmen“ an.
- **Ein Termin-Fenster an allen Stellen,** je nach Stelle vorausgefüllt: Auftrag, Schritt, Anlage, Objekt (neuer Knopf ＋ an der Kachel „Nächster Termin“), Kalender und Terminliste.
- **Erledigt je Arbeit:** Der Abschluss eines Auftrags, Schritts oder einer Wartung hakt nur die eigenen Arbeiten ab. Der Termin ist erledigt, wenn es alle Arbeiten sind.
- **Rückfrage beim Verschieben aus dem Auftrag,** wenn am selben Termin noch anderes hängt.
- **Eine Wiederholung** hat genau eine Arbeit; sie gibt es jetzt auch außerhalb des Auftrags. Die Art im Auftrag kommt aus der Liste der Terminarten.
- **Alle Geräte aktualisieren:** Ältere App-Stände zeigen von einem Termin nur die erste Arbeit.
- Dateien: `web/js/arbeiten.js` (neu), `web/js/terminfenster.js` (neu), `lib/termine.py` (neu), `server.py`, `web/js/termine.js`, `web/js/terminzeit.js`, `web/js/terminarten.js`, `web/js/fach.js`, `web/js/speicher.js`, `web/js/app.js`, `web/js/listen.js` und die übrigen Seiten mit Terminen; Tests `tests/arbeiten_test.mjs`, `tests/server_test_termine.py`, `tests/browser_termine_verknuepfen.py`.

### Pflichtfelder und „optional“ im ganzen Programm (30.12.2026)
- **Drei Stufen in allen Fenstern:** `*` heißt: muss ausgefüllt werden. Ohne Zusatz: sollte ausgefüllt werden, z. B. Akkudaten, Hersteller, Seriennummer; Speichern geht auch ohne. „optional“ steht nur noch an Nebensächlichem wie Bemerkung, Kürzel oder Foto. „leer: …“ sagt, was ein leeres Feld bedeutet, z. B. „leer: Kunde der Anlage“.
- **Auftrag:** Stand und Grund des Besuches sind Pflicht. Der Grund ist nach der Auftragsart vorbelegt. Ohne Techniker fragt das Programm nach, weil der Auftrag dann bei niemandem im Kalender steht.
- **Neu Pflicht** (meist vorbelegt): Mangelart, „Festgestellt von“ und „Abgestellt von“; Meldertyp einer Meldegruppe; Typ eines Übertragungsgeräts; Techniker beim neuen Einsatz; „Was wird geändert?“ bei der Anlagenänderung; Titel und Art eines Dokuments; Anschrift einer weiteren Adresse; Gerät bei der Anfrage eines Kopplungscodes; Einheit einer neuen Position.
- **Ältere Einträge** ohne diese Angaben lassen sich weiter bearbeiten; das Feld zeigt „fehlt noch“.
- Dateien: `web/js/optional.js` (neu), `web/js/kern.js`, `web/js/anlage.js`, `web/js/vorbelegung.js`, `web/js/zuweisungui.js` und die übrigen Fenster; Tests `tests/optional_test.mjs`, `tests/browser_pflichtfelder.py`.

### Termine über mehrere Tage, Uhrzeit von–bis, Folgetermine (30.12.2026)
- **Mehrere Tage:** Jeder Termin kann einen letzten Tag haben. Das Fenster zeigt jeden Tag mit der Arbeitszeit aus den Einstellungen; Wochenenden und Feiertage sind abgewählt. Tage und Uhrzeiten lassen sich einzeln anpassen, „Alle Tage“ nimmt freie Tage dazu.
- **Uhrzeit von–bis** bei allen Terminen, auch an der Anlage und ohne Anlage.
- **Folgetermine** beim selben Kunden mit Abstand, in einem Schritt angelegt. In den Listen steht „Termin 2 von 3“.
- **Rückfrage, bevor etwas entfällt:** Wählt man eine Wiederholung oder eine Abwesenheit, nennt das Fenster vor dem Speichern, welche eingetragenen Tage und Folgetermine dabei wegfallen (`web/js/terminzeit.js`).
- **Hinweis bei Überschneidung** mit einem anderen Termin oder einer Abwesenheit des Technikers.
- **Termine aus Aufträgen im Kalender aller betroffenen Techniker:** Ein Termin kann mehrere Techniker haben. Im Auftrag sind die der Anlage vorbelegt, sonst die des Auftrags; ohne Eintrag gilt der Termin für sie alle. Wechselt die Zuweisung, ziehen offene Termine ab heute mit. Auch Termine aus Anforderungen eines Einsatzes gehören zum Auftrag. Kalender: Filter „Nur meine Termine“ (`web/js/zuweisung.js`, `web/js/zuweisungui.js`, `web/js/terminzeit.js`, `server.py`).
- **Laufende Termine** gelten bis zu ihrem letzten Tag als kommend: in Kalender, Listen, „Mein Bereich“, Auftrag, Kunde, Objekt und Anlage, bei fälligen Wartungen und bei den Anlagen, die ein Gerät bekommt.
- Der gewählte Knopf der Umschalter („nach Datum“, „nach Schritt“) ist jetzt hervorgehoben.
- **Alle Geräte aktualisieren:** Ältere App-Stände kennen den letzten Tag an der Anlage und im Auftrag nicht. Wird ein mehrtägiger Termin dort verlegt, bleibt der letzte Tag stehen.
- Anleitung „Termine planen“ (Link „Hilfe“ im Fenster).
- Dateien: `web/js/terminplan.js` (neu), `web/js/terminzeit.js` (neu), `web/js/terminarten.js`, `web/js/fach.js`, `web/js/angaben.js`, `web/js/app.js`, `web/js/termine.js`, `web/js/listen.js`, `web/js/meinbereich.js`, `web/js/meinliste.js`, `web/js/anlage.js`, `web/js/objekt.js`, `web/js/kunde.js`, `web/js/auftrag.js`, `web/js/auftragsblatt.js`, `web/js/phasenteile.js`, `web/js/einsatz.js`, `web/js/kern.js`, `server.py`, `web/app.css`, `web/sw.js`, `web/wiki.json`.

### Oberfläche einheitlicher und am Handy besser lesbar (30.12.2026)
- **Stand eines Schritts überall gleich:** geplant (grau), läuft (blau), pausiert (gelb), fertig (grün) – jetzt auch in den Listen der Einsätze, Prüfungen und Inbetriebnahmen, an der Anlage und im Auftragsbuch (`web/js/schrittstand.js`).
- **Kopf eines Schritts am Handy kürzer:** Die Zeile mit dem Titel des Auftrags entfällt im Schritt. Die Auftragsnummer steht neben dem Namen des Schritts in der Leiste „Abschnitte“, „▶ Zeit“ neben „Notizen“. Titel, Frist und „dringend“ stehen auf der Seite des Auftrags. Am PC ändert sich nichts.
- **„Hilfe“ steht immer an derselben Stelle:** rechts neben der Überschrift, in Fenstern neben dem Titel.
- **Schmale Handys:** Auftragsliste und Notizen passen ohne seitliches Schieben auf den Bildschirm; lange Wörter in Karten werden getrennt.
- **Vorgänge:** Auftragsnummer und Techniker bleiben in einer Zeile; eine leere Liste nennt ihre Art („Keine Aufschaltungen.“).
- **„Als Nächstes“:** Aufgaben haben einen Haken zum Abhaken.
- **Leiste im Auftrag:** Der rote Strich steht am linken Rand der Zeile. **Planeditor:** Die Knöpfe der Ebenen sind so breit wie ihr Name.
- **Notdienst:** Antippen oder Darüberfahren zeigt den Namen des Feiertags. **Kataloge:** „＋ Eigener Anlagentyp“ steht rechts oben.
- **Tastatur und Vorlesen:** Das Hauptmenü nennt den aktiven Punkt, der Fokus springt nach dem Wechsel in den Inhalt; ein fehlendes Pflichtfeld ist als fehlerhaft gekennzeichnet, bis etwas eingetragen ist.
- Dateien: `web/app.css`, `web/js/app.js`, `web/js/kern.js`, `web/js/einsatz.js`, `web/js/anlage.js`, `web/js/auftrag.js`, `web/js/auftragsnav.js`, `web/js/auftragsbuch.js`, `web/js/phasenteile.js`, `web/js/notdienstseite.js`, `web/js/notdienstplan.js`, `web/js/katalogeditor.js`; Test: `tests/browser_befunde.py`.
- **Aufräumen: 13 unbenutzte Programmteile entfernt.** Für Benutzer ändert sich nichts. Entfernt, weil sie nirgends mehr aufgerufen werden (Programm, Tests, App, alle offenen Pull Requests geprüft): `auftragBuch`, `phasenBuch` (`web/js/auftragsbuch.js`), `nachweisZurueck` (`buchung.js`), `docxLesen`, `docxFuellen` samt Hilfen (`dateien.js`; Word liest und füllt `word.js`), `ckVorgabeE` (`einsatz.js`), `klaerungFall` (`klaerungsansicht.js`), `BESCHRIFTUNG` (`plaene.js`), `zumPlan` (`planeditor.js`), `matrixDrucken` (`protokoll.js`; die Steuermatrix druckt das Dokument „Steuermatrix“), `stammListe` (`rollenrechte.js`), `codesLesen` (`scan.js`), `MAX_TECHNIKER` (`zuweisung.js`; die Grenze prüft der Server). **Zurückholen:** diesen Pull Request auf GitHub mit „Revert“ zurücknehmen, der bisherige Code bleibt im Verlauf. Neu: `tests/unbenutzt_test.mjs` meldet, was ein Modul nach außen gibt und niemand verwendet.

## Version 1.32.1 – Fehlerbehebungen (29.12.2026)

- **Behoben – PDF nach mehreren Unterschriften:** Folgte die nächste Unterschrift, bevor das vorige PDF fertig war, konnte das ältere PDF das neuere ersetzen; die letzte Unterschrift fehlte dann im abgelegten PDF, nicht im Dokument selbst. Die PDF eines Dokuments entstehen jetzt nacheinander (`web/js/dokumenteditor.js`).
- **Behoben – „Plan wird gelesen“:** Beim Wechsel der Seite (z. B. Zurück-Taste) blieb das Fenster über der neuen Seite stehen. Jetzt schließt es sich, das Lesen bricht ab und lässt sich am Plan neu starten (`web/js/planbild.js`).
- **Behoben – Windows-Deinstallation:** Hielt ein anderes Programm (z. B. der Virenscanner) kurz einen Ordner offen, blieben leere Ordner unter „Programme“ zurück. Das Setup räumt sie jetzt nach (`installation/windows/servicebuch.wxs`).
- Tests: `browser_dokument_siegel` und `browser_notizen_schritte` warten auf den fertigen Stand statt auf Zwischenstände.

## Version 1.32.0 – Aufträge, Geräte und Anlagen schneller erfassen, Aufschaltung, Lautsprecherverzeichnis (29.12.2026)

**Zuerst den Server aktualisieren, danach App und Laptops.** Anlagen, deren Melder aus Hekatron-Teilnehmerdaten als XML stammen, bitte prüfen (Abschnitt „Import mit echten Herstellerdateien geprüft“).

### Aufträge übersichtlicher (29.12.2026)
- **Ein Stand, überall gleich:** geplant, läuft, pausiert, fertig (Auftrag: fertig gemeldet, abgeschlossen) mit einer Farbe je Stand. Rot steht nur für Überfälliges, Dringendes und Mängel. „Arbeiten“ gilt erst als fertig, wenn Nachweise und Aufgaben erledigt sind.
- **Übersicht des Auftrags neu:** Die Karte „Als Nächstes“ führt mit „Weiterarbeiten“ in den Schritt, der dran ist. Kacheln zeigen Aufgaben, Mängel, Termine, Stunden, Material und Dokumente. Das Material steht nicht mehr in den Kopfdaten. Auftragsdaten sind eingeklappt.
- **Notizen sind ein eigener Punkt beim Auftrag** und nicht mehr in den einzelnen Schritten. Dort stehen alle Einträge; „Gehört zu“ ordnet neue Einträge dem Auftrag oder einem Schritt zu. Der Knopf „Notizen“ im Kopf jedes Schritts bleibt.
- **Auftragsliste kompakter:** je Auftrag eine Zeile mit Schritt, nächstem Termin, Frist, Techniker und Stand; „Bearbeiten“, „Laufzettel“ und „Archivieren“ liegen unter „⋯“. Am Handy kurze Karten, Filter hinter einem Knopf.
- **Mehr Platz in den Schritten:** Der Kopf ist am PC eine Zeile. In den Prüfpunkten im Auftrag steht die Wahl des Abschnitts oben mit Fortschritt; die dritte Spalte entfällt.
- **„Zeit starten“ und „Zeit pausieren“** statt „Starten“ und „Pausieren“.
- **Abschluss geordnet:** offene Punkte in zwei Gruppen mit je einem Knopf, Erledigtes eingeklappt. Solange etwas offen ist, ist „Fertig melden“ die Hauptaktion und „Trotzdem abschließen …“ steht daneben.
- **Zeiten und Material am Handy als Zeilen:** antippen zeigt die Einzelheiten, der Haken „nachgewiesen“ hat Daumengröße.
- **Tastatur und Vorlesen:** Der Fokus springt nach dem Wechsel zum neuen Inhalt, der Fenstertitel nennt Abschnitt und Auftrag, „Zum Inhalt“ überspringt die Leiste links.
- **Umbrüche auch in den neuen Eingabetabellen:** Notizen an Geräten und Anlagen und Bemerkungen in der Steuermatrix lassen sich mehrzeilig schreiben (`web/js/mehrere.js`, `web/js/anlagelisten.js`, `web/js/steuerdialog.js`, `web/js/anlage.js`).
- Dateien: `web/js/kette.js`, `web/js/heute.js`, `web/js/auftrag.js`, `web/js/auftragsblatt.js`, `web/js/auftragsbuch.js`, `web/js/auftragsnav.js`, `web/js/abschlussauftrag.js`, `web/js/phasen.js`, `web/js/phasenteile.js`, `web/js/notizenui.js`, `web/js/vorortui.js`, `web/js/ibn.js`, `web/js/meinbereich.js`, `web/js/app.js`, `web/app.css`, `web/wiki.json`.

### Geräte wie im Geräteverzeichnis (29.12.2026)
- **Eingabezeile in der Geräteliste:** Art, Hersteller, Typ, Bezeichnung, Anzahl und VdS-Nummer nebeneinander. In jede Spalte lässt sich tippen, die anderen bieten dann nur Passendes an. Enter legt das Gerät an. Gleich in Anlagentechnik und Vorgang.
- **App:** Statt langer Klapplisten öffnet sich eine Auswahl über die ganze Höhe mit Suche; je Eintrag Typ, Hersteller, Beschreibung und VdS-Nummer.
- **„Geräte“ ist der erste Reiter** der Anlagentechnik (bisher „Geräteaufstellung“, letzter Reiter) und der Anlage im Vorgang. Die Liste ist nach Kategorie geordnet.
- **Prüfpunkte folgen den Geräten:** Fehlt ein Gerät in der Liste, sind seine Punkte in Wartung, Inspektion und Inbetriebnahme ausgeblendet. Jeder lässt sich in der Prüfung einblenden und ausfüllen, sonst steht er im Protokoll als „Nicht vorhanden“. Solange aus einer Gruppe (Feuerwehrperipherie, Signalgeber, Sondermelder) nichts erfasst ist, bleibt alles sichtbar; „Keine vorhanden“ blendet die Gruppe aus.
- **Ergänzt an anderer Stelle:** Eine Zentrale bringt ihr internes Netzteil mit, eine weitere bekommt die nächste Nummer, eine ÜE schaltet die Übertragung der Anlage ein.
- **Behoben:** „Nicht vorhanden“ gesetzte Punkte fehlten im Protokoll einer abgeschlossenen Prüfung.
- **Barrierefreiheit:** Techniker-Auswahl der Termine und Zeile „Abschnitte“ am Handy haben passende Namen für Vorlesehilfen.
- **Wartungsfelder Q1 bis Q4:** Die kleine Beschriftung ist hell und dunkel besser lesbar.
- Dateien: `web/js/geraetetabelle.js`, `web/js/geraetewahl.js`, `web/js/punktgeraete.js` (neu), `web/js/anlage.js`, `web/js/ibnanlage.js`, `web/js/anlagelisten.js`, `web/js/fach.js`, `web/js/pruefung.js`, `web/js/ibn.js`, `web/js/dokument.js`, `web/js/listen.js`, `web/js/auftragsnav.js`, `web/js/app.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`; Tests `tests/geraetewahl_test.mjs`, `tests/punktgeraete_test.mjs`, `tests/browser_geraetetabelle.py`.

### Lautsprecherverzeichnis und Nummern aus Planbildern (29.12.2026)
- **Pläne als JPEG, PNG, Foto oder Scan:** „Melder erkennen“ liest die Nummern jetzt auch aus Bildern und aus PDFs ohne lesbaren Text. Das geschieht auf dem Gerät, ohne Zusatzprogramm und ohne Verbindung. Nicht sicher gelesene Nummern stehen mit Bildausschnitt zum Berichtigen. Rote Schilder zwischen andersfarbigen gelten als Handfeuermelder.
- **Lautsprecher erkennen:** Im Plan einer Sprachalarmanlage liest das Programm Linie und Nummer (z. B. K 3A/2) und macht daraus den Entwurf des Lautsprecherverzeichnisses. Marker kommen auf die Ebene „Lautsprecher“.
- **Lautsprecherverzeichnis** (Anlagentechnik › Lautsprecherlinien, auch im Vorgang): je Linie Anzahl, Typ, A/B, Etage, Ort und Verstärker, dazu einzelne Lautsprecher. „Verzeichnis einlesen“ nimmt Word, Excel, CSV oder kopierte Zellen; „Als Word“ gibt es wie das Meldegruppenverzeichnis aus.
- **Blockschaltbild aus den Linien:** je Linie ein Stich mit ihren Lautsprechern, anpassbar wie bei der Brandmeldeanlage. „Linien neu einlesen“ behält von Hand Geändertes.
- **Hochladen:** „Nummern im Plan danach erkennen“ lässt sich abwählen. PDFs ohne Text werden feiner gespeichert, damit kleine Schrift lesbar bleibt.
- **Word-Vorlagen** (Meldegruppenverzeichnis, Geräteverzeichnis, Laufzettel): Personennamen und Dateipfade aus den Dateieigenschaften entfernt; Aussehen und Inhalt unverändert.
- Hilfe: „Lautsprecherverzeichnis“ (neu), „Pläne und Marker“, „Blockschaltbild und Ringliste“.
- Dateien: `web/js/planlesen.js`, `web/js/planleser.js`, `web/js/planschrift.js`, `web/js/planbild.js`, `web/js/lautsprecher.js`, `web/js/lautsprecherui.js`, `web/js/lautsprecherplan.js`, `web/vorlagen/lautsprecherverzeichnis.docx`, `tools/planschrift/` (neu), `web/js/planerkennung.js`, `web/js/planerkennungui.js`, `web/js/planeditor.js`, `web/js/plaene.js`, `web/js/blockschaltbild.js`, `web/js/bsbeditor.js`, `web/js/dokumenteditor.js`, `web/js/word.js`, `web/js/mehrere.js`, `web/js/anlage.js`, `web/js/ibnanlage.js`, `lib/pdfwandler.py`, `server.py`, `web/app.css`, `web/sw.js`, `web/katalog.json`, `web/wiki.json`

### Steuerungen und Steuergruppen (29.12.2026)
- **Übersicht der Steuergruppen neu:** je Gruppe eine Zeile mit Nummer, Art, Auslöser, Ausgang und letzter Prüfung, geordnet nach Art. **Ein Klick klappt die Einzelheiten auf** und öffnet nicht mehr das Bearbeiten; „Bearbeiten“ ist ein eigener Knopf in der Zeile. „Angaben fehlen“ zeigt unvollständige Gruppen, ab zehn Gruppen gibt es eine Suche. Gleich in Anlagentechnik und Vorgang.
- **Neue Steuerungsarten in Gruppen**, darunter eigene Arten für Übertragung Brand, Störung, Abschaltung, Sabotage und Technik. Ältere Einträge „ÜE-Meldung“ zeigt das Programm nach ihrer Meldung an. Eigene Arten: Einstellungen › Kataloge › Auswahllisten.
- **Ausgang:** potentialfrei, 24 V, 12 V, 230 V schaltend oder Bus/Schnittstelle, dazu Strom, Kontaktart, Arbeits- oder Ruhestrom, Leitungsüberwachung, Rückmeldung, Nummer an der Zentrale und Ziel der Meldung. Der Dialog zeigt nur passende Felder.
- **Import:** Esser, Hekatron, Hertek, Notifier NF und INSPIRE liefern je nach Datei Nummer, Art, Auslöser, Ausgang und Anschluss. Bekannte Auslöser kommen in die Steuermatrix. An vorhandenen Gruppen füllt der Import nur leere Felder.
- **Übertragungsgeräte:** Die Meldung „Störung“ bekommt beim Anlegen gleich ihre Zuordnung in der Steuermatrix.
- Wartung, Protokoll und Dokumente zeigen Nummer, Auslöser und Ausgang der Steuergruppe.
- Dateien: `web/js/steuerarten.js`, `web/js/steuerdialog.js`, `web/js/steuerliste.js` (neu), `web/js/steuergruppen.js`, `web/js/sgkarte.js`, `web/js/anlage.js`, `web/js/ibnanlage.js`, `web/js/importe.js`, `web/js/importzusammen.js`, `web/js/esserbericht.js`, `web/js/datacenter.js`, `web/js/integralxml.js`, `lib/importe.py`, `web/js/pruefung.js`, `web/js/protokoll.js`, `web/js/dokument.js`, `web/js/steuermatrixui.js`, `web/js/einstellungen.js`, `web/sw.js`, `web/app.css`, `web/wiki.json`

### Import mit echten Herstellerdateien geprüft (29.12.2026)
- **Behoben – Hekatron Integral, Teilnehmerdaten als XML:** Meldergruppen, Steuerungen und Eingänge kamen mit einer um 1 zu niedrigen Nummer an. **Anlagen, deren Melder aus dieser XML-Datei stammen, bitte prüfen;** CSV und DataCenter waren richtig.
- **Behoben – DataCenter „Text“ (.txt):** Die Datei wird jetzt gelesen.
- **Steuerungen ohne Text** („Steuerung 104“) bleiben einzelne Gruppen und stehen nach Nummer geordnet. Namen werden nicht mehr abgeschnitten, „kein Zusatztext“ ist kein Name mehr.
- **Neue Arten:** Türsteuerung, Anzeige/Tableau, Musikabschaltung, Jalousie/Sonnenschutz und Reserve für nicht belegte Ausgänge. Der Import erkennt sie, dazu Brandschutztore, Hausruf, Wählgeräte und Signalgeber am Ringbus.
- Eine Hekatron-Revisionsliste im Melder-Import nennt jetzt den richtigen Ort zum Einlesen.
- Dateien: `web/js/integralxml.js`, `web/js/importe.js`, `web/js/steuergruppen.js`, `web/js/steuerarten.js`, `lib/importe.py`; Tests `tests/integralxml_test.mjs`, `tests/steuergruppen_test.mjs`, `tests/steuerarten_test.mjs`.

### Netzteil-Dialog neu aufgebaut, Oberfläche geprüft (29.12.2026)
- **Netzteil anlegen und bearbeiten:** Drei Abschnitte in Arbeitsfolge – Netzteil, Akku, Überbrückung. Messwerte, Sicherung und Bemerkung sind eingeklappt und öffnen sich, wenn etwas eingetragen ist. Am PC passt alles ohne Rollen auf den Schirm.
- **Überbrückungszeit immer im Blick:** Das Ergebnis steht fest über den Knöpfen, mit Balken gegen die geforderte Zeit. Fehlt etwas, nennt die Zeile die fehlenden Angaben.
- **Weniger Eingaben:** Betriebsspannung und Bemessungsfaktor sind mit einem Klick gewählt; 24 V und Faktor 1,25 sind vorgewählt.
- **Behoben:** Enter auf einer Auswahl oder einem Kästchen konnte im Dialog „Löschen“ auslösen; es gilt jetzt immer der Hauptknopf.
- **Ganze Oberfläche (PC, Handy, hell, dunkel):** Erledigte und stornierte Einträge sind besser lesbar, das × zum Schließen und kleine Kästchen besser zu treffen, fehlende Feldnamen für Vorlesehilfen ergänzt. Bericht: `docs/befunde/2026-12-29-oberflaeche.md`.
- Dateien: `web/js/netzdialog.js` (neu), `web/js/angaben.js`, `web/js/anlage.js`, `web/js/anlagelisten.js`, `web/js/ibnanlage.js`, `web/js/kern.js`, `web/js/auftragsnav.js`, `web/js/planeditor.js`, `web/js/klaerungsansicht.js`, `web/js/notdienstseite.js`, `web/js/kunde.js`, `web/js/app.js`, `web/app.css`, `web/sw.js`.

### Netzteil mit Zentrale verknüpfen (29.12.2026)
- **Kästchen „Zentralennetzteil“:** Erst danach erscheint die Auswahl der Zentrale; ist nur eine frei, ist sie gleich gewählt. Das Netzteil einer Zentrale braucht weder Hersteller noch Typ. Zu jeder Zentrale gehört höchstens ein Netzteil; belegte Zentralen sind gesperrt und nennen ihr Netzteil. Die Übersichten der Netzteile und Geräte zeigen die Verknüpfung.
- Eingelesene Netzgeräte werden gleich mit ihrer Zentrale verknüpft. Im Geräteverzeichnis zählt das Netzteil einer Zentrale nicht extra.
- Dateien: `web/js/netzzentrale.js` (neu), `web/js/anlagelisten.js`, `web/js/anlage.js`, `web/js/ibnanlage.js`, `web/js/importzentrale.js`, `web/js/geraete.js`, `web/sw.js`, `web/wiki.json`; Tests `tests/netzzentrale_test.mjs`, `tests/browser_netz_zentrale.py`.

### Anlage schneller anlegen (29.12.2026)
- **Alle Übersichten zeigen das Wichtigste in der Zeile:** Netzteile (Akku, Überbrückung, Akkutausch), Geräte, Bereiche und weitere Listen, an der Anlage und im Vorgang. Ein Klick klappt die Einzelheiten auf, „Bearbeiten“ ist ein eigener Knopf.
- **„Mehrere anlegen“** für Netzteile, Steuergruppen, Bereiche und Geräte; für Meldegruppen jetzt auch im Vorgang. Enter führt zur nächsten Zeile, Nummer und gleichbleibende Angaben kommen mit, Zeilen aus Excel lassen sich einfügen.
- **„Speichern und neu“** legt gleich den nächsten Eintrag an, **„Kopieren“** gibt es auch bei Netzteilen und Geräten.
- **Steuergruppe:** Die nächste Nummer ist vorgeschlagen, die Bezeichnung ist freiwillig. Steht bei älteren Einträgen nur eine Zahl als Name, zeigt das Programm sie als Nummer.
- **Inbetriebnahme › Anlage:** Die Reiter zeigen die Anzahl der Einträge, „Weiter“ führt zum nächsten Reiter. Der Netzteil-Dialog ist gegliedert, Messwerte stehen getrennt.
- Beim Anlegen am PC steht der Cursor im ersten Feld.
- **Behoben:** Änderungen an vorhandenen Einträgen weiterer Listen (z. B. bei Rauch- und Wärmeabzug) gingen beim Abschluss verloren. Am Handy blieb „Mehr“ nach der Auswahl eines Reiters offen.
- Dateien: `web/js/eintragsliste.js`, `web/js/mehrere.js`, `web/js/anlagelisten.js` (neu), `web/js/anlage.js`, `web/js/ibnanlage.js`, `web/js/steuerliste.js`, `web/js/steuerdialog.js`, `web/js/steuerarten.js`, `web/js/steuergruppen.js`, `web/js/kern.js`, `web/js/leiste.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`

### Notizen und Bemerkungen in jedem Schritt (29.12.2026)
- **Knopf „Notizen“ im Kopf jedes Schritts**, in jedem Abschnitt, mit der Zahl der Einträge (am Handy neben „⋯“). Auf den Seiten des Auftrags gilt er dem Auftrag.
- **„Intern“:** Notizen für alle Kollegen, die den Auftrag sehen. Sie kommen nie in ein Protokoll und bleiben nach dem Abschluss des Schritts änderbar.
- **„Bemerkung“:** für alle Kollegen, mit Haken „ins Protokoll“. Vor dem Abschließen zeigt die Karte „Bemerkungen fürs Protokoll“ alle Bemerkungen zum Anhaken. Neue Bemerkungen sind zunächst ohne Haken.
- Einträge lassen sich bearbeiten und nennen die Stelle, an der sie entstanden.
- **Geändert:** Bisherige Notizen und To-dos stehen unter „Bemerkungen“.
- **Behoben:** Bemerkungen fehlten im Protokoll von Wartung und Inspektion.
- Dateien: `web/js/notizenui.js` (neu), `web/js/notizen.js`, `web/js/phasenteile.js`, `web/js/phasen.js`, `web/js/auftrag.js`, `web/js/ibn.js`, `web/js/einsatz.js`, `web/js/pruefung.js`, `web/js/protokoll.js`, `web/js/auftragsblatt.js`, `web/app.css`, `web/wiki.json`. Tests: `server_test_notiz_intern`, `browser_notizen_schritte` (neu), `notizen_test`

### Zeilenumbrüche in allen Notizen und Bemerkungen (29.12.2026)
- **Enter macht einen Umbruch** in jedem Notiz-, Bemerkungs- und Kommentarfeld. Die kurzen Felder in Listen und Tabellen (z. B. Bemerkung am Prüfpunkt) bleiben eine Zeile hoch und wachsen mit dem Text.
- **Umbrüche bleiben erhalten** in Listen, an Kunde, Objekt und Anlage, in Protokollen und Dokumenten; ebenso bei Mängeltexten.
- **Behoben:** Die Bemerkung zur Abstellung eines Mangels wurde in der Mängelliste ungeschützt als HTML ausgegeben.
- Dateien: `web/js/kern.js` (`escz`, `zeilenFeld`), die Seiten mit solchen Feldern, `web/app.css`, `tests/browser_umbrueche.py` (neu)

### Angefangene Eingaben bleiben stehen (29.12.2026)
- **Behoben:** Tippte man neben ein Feld, zeichnete der wartende Abgleich die Seite neu und löschte Text, den erst ein Knopf speichert (z. B. eine Notiz in der App). Der Text bleibt jetzt stehen, ebenso wenn ein Häkchen oder eine Auswahl die Seite neu zeichnet.
- Dateien: `web/js/kern.js` (`eingabenSichern`, `eingabenHerstellen`), `web/js/app.js`, `web/js/ibn.js`, `tests/browser_eingaben_halten.py` (neu)

### Auswahllisten: gewählter Eintrag bleibt gewählt (29.12.2026)
- **Behoben:** Zeichnete der Abgleich die Einstellungen im Hintergrund neu, ging der gewählte Eintrag in Auswahllisten und Typenlisten verloren; „Entfernen“ tat dann nichts.
- Dateien: `web/js/einstellungen.js`, `tests/browser_terminarten.py`

### Vorgang „Aufschaltung“ (29.12.2026)
- **Neuer Vorgang „Aufschaltung“** an der Anlage, als Schritt im Auftrag und als Terminart. Beim Anlegen wählt man **Feuerwehr (über Konzessionär)** oder **Notruf- und Serviceleitstelle (NSL)**; das Ziel lässt sich später ändern.
- **Feuerwehr:** Es gilt die ganze Checkliste „Abnahme & Aufschaltung“ mit den Punkten der geltenden TAB. Nichts ist vorangekreuzt.
- **NSL:** kurze eigene Checkliste ohne TAB, bei Einbruchmeldeanlagen mit Sabotage und Scharf/Unscharf. Änderbar unter Einstellungen › Kataloge › Checklisten & TAB.
- **Die Checkliste „Abnahme & Aufschaltung“ steht nicht mehr in der Inbetriebnahme.** Sie erscheint im Auftrag, sobald eine Aufschaltung zur Feuerwehr angelegt ist.
- **Brandmeldeanlage:** Ausführungsunterlagen, vollständige Montage und Errichterbescheinigung stehen jetzt in den Prüfpunkten der Inbetriebnahme, auch ohne Aufschaltung. Sind sie dort mit „OK“ geprüft, hakt eine danach angelegte Aufschaltung sie gleich ab.
- **Schon Ausgefülltes bleibt:** Haken laufender Inbetriebnahmen gehen in die Aufschaltung über; ohne Aufschaltung stehen sie im Protokoll der Inbetriebnahme. Abgeschlossene Inbetriebnahmen und ihre Protokolle bleiben unverändert.
- **Anlagen ohne Feuerwehr-Punkte (EMA, SAA, RWA, FSA, Sicherheitsbeleuchtung, sonstige):** „Dokumentation“ und „Übergabe und Abnahme“ stehen wieder bei den Prüfpunkten der Inbetriebnahme; erledigte Punkte werden dorthin übernommen.
- **Abschluss** mit Konzessionär bzw. NSL, Datum und Unterschrift; danach Aufschaltungsprotokoll. Die Anlage zeigt „Feuerwehr (…) seit …“.
- **Starten:** Projektleiter und Admin selbst, Techniker nach Zuweisung, Monteur nicht; einstellbar in der Rechteverwaltung.
- Im Kopf eines Vorgangs steht der Titel nicht mehr doppelt, wenn er so heißt wie der Vorgang.
- Dateien: `web/js/aufschaltung.js`, `web/js/aufschaltungui.js` (neu), `web/js/phasen.js`, `kette.js`, `startknopf.js`, `vorbelegung.js`, `terminarten.js`, `auftragsbuch.js`, `app.js`, `anlage.js`, `fach.js`, `rollenrechte.js`, `einstellungen.js`, `einsatz.js`, `protokoll.js`, `phasenteile.js`, `auftrag.js`, `ibn.js`, `kurzhinweis.js`, `dokument.js`, `checklisten.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`, `server.py`. Tests: `aufschaltung_test`, `browser_aufschaltung` (neu)

### „Mein Bereich“: ein Eintrag je Auftrag (29.12.2026)
- **„Meine Vorgänge“ entfällt.** „Meine Aufträge“ zeigt je Auftrag genau eine Zeile: Schritte mit Stand, laufender Schritt, Ablaufstand, Frist. Der Klick auf die Zeile öffnet den Auftrag. Suche und Filter sind dorthin gewandert.
- Wartungen und Einsätze ohne Auftrag stehen als eine Zeile, z. B. „Wartung – BMZ Halle“.
- **Dringend:** Fällige Aufgaben stehen unter ihrem Auftrag statt als eigene Einträge.
- Filter „Stand“ nutzt dieselben Namen wie die Marke am Auftrag (in Arbeit, pausiert, geplant, fertig gemeldet).
- Dateien: `web/js/meinliste.js`, `web/js/meinbereich.js`, `web/js/heute.js`, `web/app.css`, `web/wiki.json`. Tests: `meinliste_test`, `browser_mein`, `browser_fertigmelden`, `browser_auftrag_einheitlich`

### Mehrere Techniker je Auftrag und Anlage, Hauptzuständiger (29.12.2026)
- **Mehrere Techniker:** Im Auftrag unter „Planung“ steht je Techniker eine Zeile, „＋ Techniker“ fügt weitere hinzu. Hat der Auftrag mehrere Anlagen, lassen sich in der Übersicht unter „Anlagen“ auch jeder Anlage Techniker zuweisen. Alle Zugewiesenen sehen den Auftrag in „Mein Bereich“, starten ihre Schritte und buchen.
- **Hauptzuständig:** Schalter je Techniker, für den ganzen Auftrag oder eine Anlage. Dann kennzeichnet nur er Stunden und Material als nachgewiesen (verbucht) und ändert oder löscht verbuchte Zeilen. Seine eigenen Stunden bucht weiter jeder. Ohne Hauptzuständigen bleibt alles wie bisher.
- **Je Anlage:** Stunden, Material, Aufgaben und Berichte lassen sich einer Anlage oder dem ganzen Auftrag zuordnen und danach filtern. Neuer Abschnitt Arbeiten › „Je Anlage“ mit Summen je Anlage und Ausdruck. Bei mehreren Anlagen gilt eine Stundenzeile je Tag, Techniker und Anlage.
- **Behoben:** Meldete man sich am Laptop oder in der App nach abgelaufener Sperrfrist mit Verbindung zum Server an, konnte sich das Gerät sofort wieder sperren (`lib/kopplung.py`).
- Ältere Buchungen ohne gewählte Anlage zählen wie bisher zur ersten Anlage des Auftrags.
- Dateien: `web/js/zuweisung.js`, `web/js/zuweisungui.js`, `web/js/jeanlage.js` (neu), `server.py`, `web/js/auftragsbuch.js`, `web/js/auftrag.js`, `web/js/anlage.js`, `web/js/vorortui.js`, `web/js/phasenteile.js`, `web/js/fach.js`, `web/js/rollenrechte.js`, `web/js/personen.js`, `web/js/meinliste.js`, `web/js/auftragsnav.js`, `web/js/phasen.js`, `web/js/termine.js`, `web/js/schritte.js`, `web/js/word.js`, `web/js/app.js`, `web/app.css`, `web/wiki.json`, `web/sw.js`

### Anmeldung am Gerät bleibt bei unvollständiger Serverantwort (29.12.2026)
- **Behoben:** Antwortete unter der Serveradresse ein alter oder fremder Dienst ohne Kontenliste, löschte das Gerät beim Abgleich Konten, Anmeldung und Schlüssel. Jetzt bleibt alles unverändert, und das Gerät meldet den Fehler (`lib/kopplung.py`).

### Notdienst: Dienst des Kollegen ließ sich nicht zum Tauschen wählen (29.12.2026)
- **Neue Benutzer kommen mit dem Abgleich an.** Bisher las die App die Benutzer nur beim Start: Wer die App offen hatte, konnte den Dienst eines neu angelegten Kollegen bis zum Neustart nicht wählen. Das gilt für alle Techniker-Auswahlen (`web/js/app.js`).
- **Importierte Techniker gehören zum gleichnamigen Konto**, auch ohne eingetragene Verknüpfung, sofern der Name eindeutig ist (`web/js/notdienst.js`, `lib/notdienst.py`, `server.py`).
- **Kollegen ohne Konto stehen mit Begründung in der Liste** statt zu fehlen. Wer Notdienste vergibt, kann sie wählen und trägt den Wechsel direkt ein (`web/js/notdienstwechsel.js`).
- Aus dem Dienst eines Kollegen heraus zeigt der Tausch zuerst dessen Dienste. Bei einzelnen Tagen steht der Tag der Übergabe dabei, der Plan danach steht in Spalten (`web/js/notdienstwechsel.js`, `web/js/notdienstseite.js`, `web/app.css`).
- **Statistik mit Filtern, Sortierung und Sprung in die Übersicht:** Filter nach Jahr, Quartal, Techniker, Anlagentyp und Kunde gelten für die ganze Seite. Die neue Tabelle „Auswertung“ fasst nach Techniker, Kunde, Ort oder Anlagentyp zusammen und lässt sich nach jeder Spalte sortieren. Ein Klick auf eine Zahl öffnet die Übersicht mit genau diesen Anlagen; über der Liste steht die Auswahl mit „Zur Statistik“ und „Auswahl aufheben“ (`web/js/statistikseite.js`, `web/js/statistik.js`, `web/js/listen.js`).
- **Übersicht:** neues Auswahlfeld „Anlagentyp“ und Filter „Mit offenen Mängeln“ und „Mit offenen Aufträgen“ (`web/js/app.js`). Neue Anleitung „Statistik“ im Wiki.

### Einstellungen und Popups überarbeitet (29.12.2026)
- **Nicht gespeicherte Änderungen gehen nicht mehr verloren:** Beim Verlassen einer Seite der Einstellungen, beim Wechsel der Checkliste und beim Abmelden fragt das Programm nach („Verwerfen“ oder „Hier bleiben“). Neben „Liste speichern“ steht „Noch nicht gespeichert.“
- **Prüfregeln und Vorgaben für Geräte:** Eine ungültige Zahl wird gemeldet statt still durch die Vorgabe ersetzt.
- **Fragen nennen Gerät und Person:** Abmelden, Daten löschen, Kopplung aufheben, Konto umstellen, Registrierung ablehnen. Neue Rückfrage beim Entfernen eines freien Tags und beim Wiederherstellen der Checklisten-Vorgabe.
- **Handy:** „×“, Haken und Auswahlpunkte in Popups sind 44 px groß; das Rechte-Popup passt in die Breite, Benutzer und Anlagentyp auch bei 130 % Schrift.
- **App › Abgleich:** ein Block statt zwei, ein Knopf „Jetzt abgleichen“. Vor dem Löschen der Gerätedaten steht, wie viel noch nicht am Server ist.
- **Konflikte** zeigen Feldnamen und Werte in Worten. **Meine Geräte** beginnt mit den eigenen Geräten.
- Popups zeigen Felder nur, wo sie gelten (Unterart, Auswahlwerte, Bezeichnung eines Eintrags).
- **Checklisten** werden als Liste bearbeitet statt als Text mit Kürzeln: Text, Kennzeichen, Normbezug, Reihenfolge. „＋ Mehrere …“ nimmt eine eingefügte Aufzählung an. Umformulierte und verschobene Punkte behalten in offenen Schritten ihre Haken (bisher gingen sie verloren).
- **Hersteller, Auswahllisten, Symbole und Rechte:** Listen zum Antippen statt mehrzeiliger Auswahlfelder. Im Rechte-Popup wählt man Kunden und Anlagen mit Haken, lange Listen haben eine Suche.
- **Anlagentypen:** Prüfpunkt und Hinweis stehen ganz da, das Feld wächst mit dem Text.
- **Tablet hochkant:** Das Hauptmenü zeigt alle Einträge.
- Bericht: `docs/befunde/2026-12-29-einstellungen.md`
- Dateien: `web/js/ungespeichert.js`, `web/js/checklisteneditor.js` (neu), `web/js/checklisten.js`, `web/wiki.json`, `web/js/einstellungen.js`, `web/js/vorgaben.js`, `web/js/katalogeditor.js`, `web/js/konfliktui.js`, `web/js/abschluss.js`, `web/js/kern.js`, `web/js/app.js`, `web/js/mail.js`, `web/js/notdienstplan.js`, `web/app.css`, `web/sw.js`. Test: `tests/browser_einstellungen_popups.py` (neu)

### Knappe Texte im ganzen Programm (29.12.2026)
- **„Das passiert“ und weitere Rückfragen** zeigen je Zeile ein Zeichen, ein Stichwort und eine kurze Angabe statt ganzer Sätze: Kunden und Techniker zusammenführen, Klärungsliste, Prüfung abschließen und abbrechen, Einsatz abschließen, Gerät zuordnen, Daten löschen, Kopplung aufheben, Anlage löschen, Ringdaten neu einlesen, Inbetriebnahme und Auftrag abschließen, Protokoll stornieren, Dokument fertigstellen, Meldegruppe löschen, TAB wechseln, Plan ablegen, Updates, Abgleichsdatei und Datenbank bereinigen.
- **Jeder Punkt hat eine eigene Zeile**, der Zusatz steht gedämpft darunter.
- **Erklärungen** in Ansichten und Fenstern sind auf ein bis zwei kurze Sätze gekürzt. Was dort wegfiel, steht in der Hilfe (Inbetriebnahme, Wartung, Mängel, Klärungsliste, Aufträge, Melderprüfung, Installation).
- Reihenfolge nach der Zeit: Was vorher zu erledigen ist, steht gelb hinterlegt oben, was danach zu beachten ist, unten; feste Abläufe sind nummeriert.
- „Prüfung abschließen“ nennt vorher, wie viele und welche Mängel angelegt werden. Bei „Prüfung abbrechen“ heißt der zweite Knopf „Weiter prüfen“ statt „Abbrechen“.
- Dateien: `web/js/folgen.js` (neu), `web/js/kern.js`, `web/js/klaerung.js`, `web/js/klaerungsansicht.js`, `web/js/kundezusammen.js`, `web/js/pruefung.js`, `web/js/einsatz.js`, `web/js/vorortui.js`, `web/js/anlage.js`, `web/js/bsbeditor.js`, `web/js/einstellungen.js`, `web/js/qr.js`, `web/js/angaben.js`, `web/app.css`, `web/sw.js`, `tests/folgen_test.mjs` (neu), `tests/klaerung_test.mjs`, `tests/browser_personen.py`, `tests/browser_import.py`, `tests/browser_blockschaltbild.py`, `tests/browser_geraete.py`, `tests/browser_ibn_arbeitsplatz.py`, `tests/browser_teil_f.py`, `web/js/abschlussauftrag.js`, `web/js/app.js`, `web/js/bedienung.js`, `web/js/dokumenteditor.js`, `web/js/ibn.js`, `web/js/ibnanlage.js`, `web/js/importansicht.js`, `web/js/importe.js`, `web/js/importzentrale.js`, `web/js/katalogeditor.js`, `web/js/kontrollliste.js`, `web/js/koppeln.js`, `web/js/kunde.js`, `web/js/kundenimport.js`, `web/js/mail.js`, `web/js/objekt.js`, `web/js/phasenteile.js`, `web/js/planeditor.js`, `web/js/planerkennungui.js`, `web/js/plangeraete.js`, `web/js/reihenfolgeliste.js`, `web/js/revision.js`, `web/js/speicher.js`, `web/js/updates.js`, `web/js/vorschlaege.js`, `web/js/wiki.js`, `web/wiki.json`.

### Kunden nachträglich zusammenführen (29.12.2026)
- **Kundenseite › ⋯ › „Mit anderem Kunden zusammenführen …“:** Zwei beliebige Kunden lassen sich zusammenführen, auch mit ganz verschiedenen Namen. Bisher ging das nur in der Klärungsliste bei Kunden, die das Programm selbst als mögliches Doppel fand. Vermutlich gleiche Kunden stehen in der Auswahl oben.
- **Ein Dialog:** welcher Kunde bleibt, welche Angaben gelten, und „Das passiert“ als Vorschau. Objekte, Anlagen, Verträge, Aufträge, Ansprechpartner und Adressen gehen über; der andere Kunde wird ausgeblendet, nicht gelöscht.
- **Nichts wird überschrieben:** Gewählt wird nur, wie der Kunde künftig geführt wird. Die andere Anschrift bleibt als weitere Adresse, die andere Nummer als weitere Kunden-Nummer, anderer Name und anderes Kürzel in der Notiz. Das steht an jeder Angabe und in der Vorschau; es gilt auch in der Klärungsliste für zwei vorhandene Kunden.
- Derselbe Weg steht unter Vorgänge › Klärung als „Kunden zusammenführen …“.
- **Behoben:** Telefon, E-Mail und Fahrzone des anderen Kunden gingen beim Zusammenführen bisher nicht mit über. Leere Angaben werden jetzt ergänzt, abweichende stehen in der Notiz.
- Rechte wie bei der Klärungsliste, dazu das Ändern von Kunden-, Objekt- und Anlagendaten.
- Dateien: `web/js/kundezusammen.js` (neu), `web/js/klaerung.js`, `web/js/kunde.js`, `web/js/klaerungsansicht.js`, `web/js/suchwahl.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`, `tests/browser_kunden_zusammen.py` (neu), `tests/klaerung_test.mjs`.

## Version 1.31.0 – Automatische Updates für alle Installationsarten (29.12.2026)

**Diese Version noch einmal von Hand installieren: zuerst der Server, danach App und Laptops.** Ab dann aktualisieren sich alle selbst, sobald eine Version freigegeben ist.

### Automatische Updates für App, Laptops und Docker (29.12.2026)
- **Android-App:** lädt im WLAN die Version ihres Servers und installiert sie. Einmal nötig: „Installieren erlauben“ unter Einstellungen › Geräte & Abgleich › Abgleich › Updates. Ab Android 12 geht es danach ohne Rückfrage, wenn die App eine halbe Stunde nicht benutzt wird, sonst über „Jetzt installieren“. Braucht die App aus pruefbuch-android #10.
- **Laptops (Windows und Linux)** laden eine neue Version im Hintergrund und spielen sie ein, sobald das Servicebuch geschlossen wird. **Ein gekoppelter Laptop geht nie über die Version seines Servers hinaus**; ein nicht gekoppelter nimmt die neueste freigegebene.
- Einstellungen › Geräte & Abgleich › Abgleich › **Updates**: automatisch oder nur melden, „Jetzt prüfen“, „Jetzt neu starten“. Hinweis auch in „Mein Bereich“.
- **Linux-Laptop:** Startet eine neue Version nicht, läuft sofort wieder die vorige samt Daten. **Windows-Laptop:** Scheitert das Setup, bleibt die bisherige Version.
- **Docker:** `docker/aktualisieren.sh` als Zeitplan auf dem Docker-Rechner spielt freigegebene Versionen selbst ein; „automatisch“, Zeitfenster und „Jetzt aktualisieren“ stellt man danach im Programm ein. Startet die neue Version nicht, kommen Programm und Datenbank von vorher zurück. Einrichten: `docker/LIESMICH.md`.
- **Einmal nötig:** Diese Version noch von Hand installieren. Bei Docker auch die neue `docker-compose.yml` übernehmen; eigene Werte gehören in `.env` oder `docker-compose.override.yml`.
- Dateien: `lib/geraetupdate.py`, `docker/aktualisieren.py`, `docker/aktualisieren.sh` (neu), `lib/aktualisierung.py`, `lib/zipupdate.py`, `lib/kopplung.py`, `server.py`, `installation/installiert.py`, `installation/einspielen.py`, `docker/start.py`, `docker-compose.yml`, `Dockerfile`, `web/js/updates.js`, `web/js/einstellungen.js`, `web/wiki.json`

### Automatische Updates am Server (28.12.2026)
- **Windows-Server (MSI), Linux-Server (`.run`) und Server aus dem ZIP-Ordner** spielen eine freigegebene Version selbst ein, Vorgabe 02:00 bis 04:00 Uhr. Unter Einstellungen › Server & Sicherung › Updates: automatisch oder nur melden, Zeitfenster, letztes Ergebnis.
- **„Jetzt aktualisieren“** dort und in „Mein Bereich“. Der Server startet dabei kurz neu.
- **Geht etwas schief, läuft die bisherige Version weiter.** Im ZIP-Ordner startet die neue Version vorher zur Probe mit einer Kopie der Datenbank; der installierte Server kehrt nach einem Fehlstart samt Daten zurück. Eine gescheiterte Version wird nachts nicht wieder versucht.
- **Sicherheit:** Der Serverdienst bekommt keine zusätzlichen Rechte, er hinterlegt nur den Wunsch. Eine eigene Aufgabe (Linux `bma-servicebuch-update.timer`, Windows „BMA Servicebuch Update“) lädt und prüft selbst. Das Einrichten schreibt im Datenordner unter Linux jetzt als Dienstkonto statt als root; unter Windows darf der Dienst den Datenordner nicht mehr ersetzen.
- **Einmal nötig:** Diese Version noch von Hand installieren. Unter Windows wirkt es im ZIP-Ordner nur mit der neuen `Server starten.cmd`.
- Dateien: `installation/einspielen.py`, `lib/zipupdate.py`, `installation/linux/bma-servicebuch-update.service`, `bma-servicebuch-update.timer` (neu), `lib/aktualisierung.py`, `server.py`, `installation/installiert.py`, `installation/paket.py`, `installation/linux/einrichten.sh`, `installation/linux/bauen.sh`, `installation/windows/servicebuch.wxs`, `Server starten.cmd`, `web/js/updates.js`, `web/wiki.json`. Tests: `einspielen_test`, `server_test_zipupdate`, `installation_update.py` (neu), `installation_linux.sh`, `installation_windows.ps1`, `browser_update`.

## Version 1.30.0 – https ist Pflicht, Hinweis auf neue Versionen, Terminarten (28.12.2026)

**Reihenfolge beim Aktualisieren: zuerst der Server, danach App und Laptops.** Eine neue App sendet an einen alten Server ohne https keine Daten; Änderungen bleiben so lange auf dem Gerät.

### https ist Pflicht (28.12.2026)
- **Alle Verbindungen aus dem Netz laufen verschlüsselt** – App, Laptop und Browser. Derselbe Port wie bisher (8080) nimmt https an, auch wenn Port 8443 gesperrt ist. Wer `http://…` öffnet, wird umgeleitet; Anmeldung und Daten über http weist der Server ab. Nur der Server-PC selbst darf weiter `http://localhost:8080` verwenden.
- **Schon gekoppelte Geräte** wechseln beim nächsten Abgleich von selbst auf https, ohne neu zu koppeln. Ist die App neuer als der Server, sendet sie über http nichts mehr; Änderungen bleiben auf dem Gerät, bis der Server aktualisiert ist.
- **Adresse von Hand eingetippt:** Die App sucht zuerst https, zeigt den Fingerabdruck des Zertifikats und sendet Code und Passwort erst nach der Bestätigung. Den Port muss niemand kennen.
- **Browser:** Wegen des eigenen Zertifikats warnt er beim ersten Aufruf; „Zertifikat herunterladen“ unter Einstellungen › Mein Konto › Meine Geräte. Anmelden ist einmal neu nötig. Was unter der alten Adresse noch nicht gesendet ist, wird vor der Umleitung als Abgleichsdatei angeboten.
- **Reverse-Proxy:** muss `X-Forwarded-Proto: https` mitsenden oder den Server über https ansprechen.
- Das Zertifikat entsteht jetzt immer, auch ohne das Paket `cryptography` und ohne openssl.
- Dateien: `server.py`, `lib/kopplung.py`, `lib/zertifikat.py` (neu), `web/umzug.html`, `web/js/umzug.js` (neu), `web/js/koppeln.js`, `web/js/app.js`, `web/js/einstellungen.js`, `web/js/speicher.js`, `web/wiki.json`, `docker/LIESMICH.md`, `docker-compose.yml`. Tests: `tests/sicherheit_test.py`, `tests/zertifikat_test.py`, `tests/browser_umzug_https.py` (neu).

### Hinweis auf neue Versionen (28.12.2026)
- **Mein Bereich und Einstellungen › Server & Sicherung › Updates:** Der Server sucht täglich bei GitHub und meldet dem Administrator eine neue Version mit ihren Neuerungen. Abschaltbar; „Jetzt suchen“ geht jederzeit. Installiert wird vorerst wie bisher von Hand.
- **Sicher trotz öffentlichem Repository:** Gemeldet wird nur, was freigegeben und unterschrieben ist (Ed25519). Es gehen keine Daten des Servicebuchs an GitHub.
- **Release:** Eine neue Version erreicht die Geräte erst nach der Bestätigung auf GitHub; eine freigegebene Version wird nie überschrieben. Ablauf: `docs/UPDATE-FREIGABE.md`.
- Dateien: `lib/aktualisierung.py`, `web/js/updates.js`, `tools/freigabe.py`, `tools/update_schluessel.sh`, `docs/UPDATE-FREIGABE.md` (neu), `server.py`, `web/js/meinbereich.js`, `web/js/einstellungen.js`, `web/sw.js`, `web/wiki.json`, `.github/workflows/release.yml`. Tests: `aktualisierung_test`, `server_test_update`, `browser_update`.

### Terminarten, mehrtägige Termine und Rückfragen (28.12.2026)
- **Eine Liste für alle Termine:** An der Anlage, im Auftrag und ohne Anlage stehen dieselben Terminarten zur Auswahl, einstellbar unter Einstellungen › Kataloge › Auswahllisten › „Terminarten“ (bisher „Terminzwecke“). Angeboten wird, was passt: Urlaub nur ohne Anlage, Wartung und Inspektion nur mit Anlage. Eigene Einträge und die Art vorhandener Termine bleiben.
- **Eigener Termin über mehrere Tage:** Mit dem Feld „letzter Tag“ genügt für Urlaub oder Schulung ein Termin. Er steht an jedem Tag im Kalender und bis zum letzten Tag in der Terminliste und in „Mein Bereich“.
- **Arbeitszeit:** Ab 10 h je Techniker und Tag (alle Aufträge, mit Fahrzeit) fragt das Programm vor dem Buchen nach.
- **Neuer Auftrag:** Mit dem Stand „Abgeschlossen“ wird er erst nach einer Rückfrage angelegt.
- **Zuweisung einer Wartung:** Es zählen Wartungs- und Inspektionstermine, jetzt auch mit eigenem Zusatz in der Terminart (z. B. „Wartung BMA“).
- Dateien: `web/js/terminarten.js` (neu), `angaben.js`, `anlage.js`, `app.js`, `auftragsbuch.js`, `einstellungen.js`, `fach.js`, `listen.js`, `meinbereich.js`, `meinliste.js`, `rollenrechte.js`, `termine.js`, `vorortui.js`, `server.py`, `web/sw.js`, `web/wiki.json`. Tests: `tests/terminarten_test.mjs`, `tests/browser_terminarten.py` (neu).

## Version 1.29.0 – Server als Docker-Anwendung (28.12.2026)

### Server als Docker-Anwendung (28.12.2026)
- **Ein Befehl zum Starten und Aktualisieren:** `docker compose up -d --build`. Eigene Werte (Adresse, Ports, Datenordner, Benutzer) stehen in einer Datei `.env`, die `docker-compose.yml` bleibt unverändert. Anleitung: `docker/LIESMICH.md`, kurz auch im Wiki › „Installieren unter Windows und Linux“.
- **Behoben:** Der QR-Code zum Koppeln enthielt im Container dessen interne Adresse, die kein Handy erreicht. Jetzt steht dort die Adresse des Rechners (`SB_ADRESSE`), sonst die, mit der der Browser den Server geöffnet hat; über `localhost` erklärt ein Hinweis, was fehlt. Geänderte Ports gelten auch für die Geräte.
- **Behoben:** `einstellungen.json` lag unerreichbar im Image. Sie liegt jetzt im Datenordner, z. B. für das Passwort der Sicherungen.
- **Update mit Sicherung:** Vor dem ersten Start einer neuen Version wird die Datenbank nach `daten/vor-update` kopiert; eine ältere Version startet nicht auf neueren Daten.
- Der Server läuft ohne root-Rechte, beendet sich beim Stopp geordnet und meldet Docker seinen Zustand. Der Datenordner landet beim Bau nicht mehr im Bauverzeichnis von Docker.
- Bestehende Docker-Installationen: einfach aktualisieren, der Datenordner passt. Die Dateien darin gehören danach dem Benutzer 1000 (änderbar mit `PUID`, `PGID`).
- Dateien: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `docker/start.py`, `docker/LIESMICH.md` (neu), `server.py`, `web/js/koppeln.js`, `web/wiki.json`, `.github/workflows/docker.yml` (neu). Tests: `tests/docker_start_test.py`, `tests/docker_test.sh` (neu).

### Abschnitte der Kataloge bei breiter Schrift (27.12.2026)
- **Einstellungen › Kataloge:** Alle acht Abschnitte stehen am PC in einer Zeile, auch mit breiter Systemschrift (z. B. unter Linux); „Arbeitszeit & Notdienst“ rutscht nicht mehr hinter „Mehr“ (`web/app.css`, Test `browser_einstellungen.py`).

## Version 1.28.0 – Notdienstkalender, plausible Eingaben und Abläufe, Blockschaltbild aus BuildWatch (27.12.2026)

### Plausible Eingaben und Abläufe im ganzen Programm (27.12.2026)
- **Drei einheitliche Regeln:** Unmögliches wird abgewiesen, Ungewöhnliches nachgefragt (noch einmal klicken bestätigt), Widersprüche stehen als Hinweis vor dem Abschluss. Abschlüsse sperrt das nie, und unveränderte ältere Angaben sperren das Speichern nicht.
- **Termine:** Schließt du einen Schritt oder Auftrag ab, gelten seine Termine bis heute als erledigt; spätere bleiben offen und stehen in Rückfrage und Prüfliste. „Mein Bereich“ zeigt vergangene, nicht erledigte Termine.
- **Aufträge:** Eine nachgeholte Unterschrift des Kunden verschwindet aus „Unterschrift offen“. Die Kennzahlen „Dokumente“ und „Mängel offen“ führen zur richtigen Stelle. Archivieren eines offenen Auftrags und eine Frist vor dem Auftragsdatum werden nachgefragt. Der Laufzettel-Import wählt keine beliebige Anlage mehr.
- **Vorgänge:** Meldertausch hängt wie jeder Vorgang an einem Auftrag; Knöpfe und Fenster heißen nach dem Vorgang statt immer „Inbetriebnahme“. Ein geplanter Einsatz bekommt beim Beginnen das Datum des Tages; steht beim Abschluss noch der Tag der Planung, weist die Rückfrage darauf hin. „Voll funktionsfähig“ wird mit allen offenen und neuen Mängeln verglichen.
- **Mängel:** nicht in der Zukunft, nicht abgestellt vor dem Feststellen, Löschen nur mit Grund.
- **Stunden und Material:** nichts in der Zukunft, höchstens 24 h je Techniker und Tag über alle Aufträge, Ende nach Beginn, Rücklieferung über der gelieferten Menge wird nachgefragt.
- **Stammdaten:** „Kein Wartungsvertrag“ stellt das Intervall auf „keine Wartung“. Herstellerliste folgt dem Anlagentyp. „keine“ legt keinen Ansprechpartner „keine“ an, ein entfernter Hauptansprechpartner steht nicht mehr auf dem Laufzettel. E-Mail, PLZ und Wartungszeit werden geprüft. Anlagen mit offenen Aufträgen oder Einsätzen lassen sich nicht löschen.
- **Anlagentechnik:** Art der Gruppe folgt dem Meldertyp, Normgrenze auch bei „Mehrere anlegen“ und im Entwurf, Melderalter und Akku-Einbau nicht in der Zukunft, Netzteilwerte als Zahl. Ladespannung: überall dieselbe Grenze (13,4 bis 13,9 V je 12 V); für Netzteile mit anderer Ladespannung gibt es das Feld „Ladespannung laut Hersteller“ (z. B. 14,4–14,6). Ohne eingetragene Betriebsspannung wird sie aus den Messwerten erkannt (24-V-Geräte galten sonst als „ungewöhnlich“).
- **Dokumente:** „Vorlage einlesen (Word/Excel)“ legt wieder ein Dokument an; der Knopf blieb ohne Wirkung.
- **Statistik und Berichte:** Prüfungen zählen je Techniker, gelöschte Mängel nicht mehr als „neu festgestellt“; „Offene Aufträge“ findet auch weitere Anlagen eines Auftrags.
- Entwurf: `docs/superpowers/specs/2026-12-27-plausibilitaet-design.md`. Hilfe: Wiki › „Anleitungen – Überblick“.
- Dateien: `web/js/angaben.js` (neu), `kern.js`, `abschlussauftrag.js`, `anlage.js`, `app.js`, `auftrag.js`, `auftragsbuch.js`, `dokumenteditor.js`, `einsatz.js`, `fach.js`, `ibn.js`, `ibnanlage.js`, `kette.js`, `listen.js`, `meinbereich.js`, `meinliste.js`, `messungui.js`, `plaus.js`, `pruefung.js`, `termine.js`, `vorortui.js`, `web/sw.js`, `web/wiki.json`. Tests: `tests/angaben_test.mjs`, `browser_plausi_ablauf.py`, `browser_plausi_altdaten.py`, `browser_plausi_stamm.py`, `plausi_helfer.py` (neu), `browser_mein.py`, `fach_test.mjs`, `kette_test.mjs`, `meinliste_test.mjs`.

### Quartal nur bei Prüfungsterminen (27.12.2026)
- **„Termin planen“ fragt Jahr und Quartal nur noch bei Wartung und Inspektion ab.** Bei Inbetriebnahme, Instandsetzung, Begehung und Sonstigem zählt allein das Datum, das dort Pflicht ist. Die Art steht jetzt als erstes Feld.
- In den Terminlisten steht das Quartal nur noch bei Prüfungsterminen (früher angelegte Termine ohne Datum behalten es).
- **Behoben:** Ein Termin für eine Instandsetzung oder Begehung ließ die Wartung des Quartals als geplant erscheinen, und der Abschluss der Wartung setzte ihn auf erledigt. Beides gilt jetzt nur noch für Prüfungstermine.
- Dateien: `web/js/fach.js`, `app.js`, `anlage.js`, `pruefung.js`, `web/wiki.json`. Tests: `tests/browser_termin_quartal.py` (neu), `tests/fach_wartung_test.mjs`.

### Kacheln bei breiter Schrift (25.12.2026)
- **Behoben:** Auf Geräten mit breiter Systemschrift ragten „Ansprechpartner“ und „Dokumente“ in schmalen Fenstern (z. B. Tablet hochkant, 360 px breites Handy) über den Rand ihrer Kachel an Kunde, Objekt und Anlage. In schmalen Kacheln steht der Name jetzt etwas kleiner und wird notfalls getrennt.
- Dateien: `web/app.css`. Tests: `tests/browser_stammseiten.py` (neu: breite Schrift), `browser_anlagen_handy.py`, `browser_dokument.py`.

### Blockschaltbild aus BuildWatch einlesen (27.12.2026)
- **Dokumentation › „Blockschaltbild einlesen (BuildWatch)“** übernimmt das Strangschema, das BuildWatch aus den Kabeln des Plans erzeugt und als Datei gespeichert hat. Es wird ein normales Blockschaltbild der Anlage und lässt sich im Editor ändern. Jedes Einlesen legt ein neues Dokument an; eine falsche oder beschädigte Datei wird mit einer Meldung abgewiesen.
- **Linien ohne Rückleitung** heißen „Stich“ und bleiben es auch nach Umordnen, Umnummerieren und „Ringdaten neu einlesen“.
- **37 neue Symbole** für Einbruch, Zutritt, Gefahrenwarnung und Video in der Symbolauswahl (Blockschaltbild, Plan). Die Symbole der Meldertypen sind unverändert.
- Hilfe: Wiki › „Blockschaltbild und Ringliste“.
- Dateien: `web/js/blockschaltbild.js`, `bsbeditor.js`, `dokumenteditor.js`, `plaene.js`, `web/wiki.json`. Tests: `tests/buildwatch_test.mjs`, `tests/browser_buildwatch.py`, `tests/beispieldaten/buildwatch_blockschaltbild.json` (erfundene Anlage).

### Notdienstkalender (27.12.2026)
- **Neuer Menüpunkt „Notdienst“:** Jeder sieht, wer wann Notdienst hat – am PC das ganze Jahr, am Handy die Wochen als Liste, dazu „Jetzt“ und „Dein nächster Dienst“. Der Dienst steht auch im Monatskalender und in „Mein Bereich“; die Seite lässt sich drucken.
- **Vergeben und vorplanen** mit dem neuen Recht „Notdienst vergeben“ (Vorgabe: Projektleiter, Administrator): einzelne Dienste, freie Wochen reihum, Vertretung sofort eintragen.
- **Notdienste stehen überall nur mit Wochentag und Datum da.** Uhrzeiten zeigt der Dienst unter „Genaue Dienstzeiten“; eine abweichende Übergabe steht dabei.
- **Tauschen, abgeben, übernehmen** auf Anfrage, in Schritten geführt (dein Dienst, Dienst des Kollegen, prüfen), auch für einzelne Tage zum Antippen. Der Wechsel gilt mit der Zusage des Kollegen; wer Notdienste vergibt, bekommt einen Hinweis und kann ihn aufheben.
- **Import der Jahresübersicht** aus PDF oder Excel (zwölf Monatsspalten, Name am ersten Tag des Dienstes) mit Zuordnung der Namen und Vorschau.
- **Einstellungen › Kataloge › Arbeitszeit & Notdienst:** Arbeitszeiten je Wochentag (Vorgabe Mo–Do 8–17 Uhr, Fr 8–14 Uhr; dann hat niemand Notdienst), übliche Dauer (Vorgabe Fr 14 Uhr bis Fr 8 Uhr), Vorlauf der Erinnerung, Feiertage je Bundesland und eigene freie Tage. An Feiertagen gilt die Arbeitszeit nicht.
- **Erinnerung mit Vorlauf** in „Mein Bereich“ und als Meldung der Android-App (Vorgabe 14 Tage und 1 Tag vorher; braucht die App aus pruefbuch-android mit demselben Stand).
- Hilfe: Wiki › „Notdienst: Kalender, Tausch und Übernahme“.
- Dateien: `web/js/notdienst.js`, `notdiensthinweise.js`, `notdienstseite.js`, `notdienstwechsel.js`, `notdienstplan.js`, `notdienstimport.js`, `pdfposition.js`, `lib/notdienst.py` (alle neu), `server.py`, `lib/kopplung.py`, `web/js/app.js`, `appleiste.js`, `einstellungen.js`, `fach.js`, `listen.js`, `meinbereich.js`, `rollenrechte.js`, `speicher.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`. Tests: `tests/notdienst_test.mjs`, `tests/notdienstimport_test.mjs`, `tests/server_test_notdienst.py`, `tests/browser_notdienst.py` (alle neu).

## Version 1.27.0 – Kunde, Objekt und Anlage neu aufgebaut, eigenes Programmfenster, Entsperren per Fingerabdruck (25.12.2026)

### App per Fingerabdruck oder Gesicht entsperren (25.12.2026)
- **Android-App öffnet mit Fingerabdruck oder Gesicht** statt mit Passwort, auch ohne Verbindung. Nach der Anmeldung mit Passwort fragt die App einmal, ob das eingerichtet werden soll; später unter Einstellungen › Mein Konto › Anmeldung (dort auch ausschalten).
- Beim Start der App erscheint die Abfrage von selbst, nach dem Abmelden auf Knopfdruck. Das Passwort geht immer auch.
- **Das Passwort bleibt nötig** nach Ablauf der Sperrfrist, bei gesperrtem Gerät, nach einem Passwortwechsel am Server und wenn am Handy ein Fingerabdruck oder Gesicht hinzukommt.
- Gesichtserkennung nur auf Handys, deren Sensor Android dafür zulässt. Browser und Laptop bleiben beim Passwort.
- Hilfe: Wiki › „App per Fingerabdruck oder Gesicht entsperren“. Braucht die App aus pruefbuch-android mit demselben Stand.
- Dateien: `web/js/biometrie.js` (neu), `app.js`, `einstellungen.js`, `web/sw.js`, `web/wiki.json`, `lib/kopplung.py`, `lib/tresor.py`, `server.py`. Tests: `tests/browser_entsperren.py` (neu), `tests/sicherheit_test.py`.

### Eigenes Programmfenster am Laptop (25.12.2026)
- **Das installierte Servicebuch läuft in einem eigenen Fenster** statt im Browser – unter Windows (MSI, Form „Laptop“) und Linux (Flatpak). Kein Adressfeld, keine Reiter, eigenes Symbol in der Taskleiste.
- **Fenster schließen beendet das Servicebuch.** Der Eintrag „BMA Servicebuch beenden“ im Startmenü bzw. am Symbol entfällt. Ein zweiter Start holt das offene Fenster nach vorn.
- Dateien und PDFs öffnen sich in einem weiteren Fenster des Programms, Links nach außen im Browser; Herunterladen fragt nach dem Speicherort. Größe des Fensters wird gemerkt.
- **Einmal neu anmelden:** Das Fenster hat einen eigenen Speicher (Anmeldung, Darstellung). Daten und Kopplung bleiben.
- Windows: WebView2 (gehört zu Windows 10/11) über die mitgelieferten Pakete pywebview und pythonnet. Fehlt WebView2, öffnet sich das Servicebuch wie bisher im Browser.
- Linux: Das Flatpak nutzt jetzt die Laufzeitumgebung GNOME 51 (GTK 4, WebKitGTK 6) und darf an den Bildschirm; weiterhin kein Zugriff auf Dateien oder Kamera (Anlagenkennung dort eintippen statt scannen).
- Server (Dienst), ZIP-Ordner, Docker und Android-App sind unverändert.
- Hilfe: Wiki › „Installation unter Windows und Linux“. Neue Vorgabe in `docs/VORGABEN.md`. Entwurf: `docs/superpowers/specs/2026-12-25-programmfenster-design.md`.
- Dateien: `installation/fenster.py` (neu), `installation/installiert.py`, `paket.py`, `anforderungen.txt`, `flatpak/*`, `windows/servicebuch.wxs`, `tests/installation_fenster_test.py` (neu), `tests/installation_flatpak.sh`, `tests/installation_windows.ps1`, `tests/alle.sh`, `.github/workflows/installation.yml`, `web/wiki.json`.

### Übersicht: Markierung der Zeile durchgehend (25.12.2026)
- **Zeile unter dem Mauszeiger:** Die Markierung läuft jetzt in einer Farbe über die ganze Zeile, auch hinter den Wartungsfeldern (Q1–Q4); bisher war sie dort unterbrochen. Sie ist neutral getönt mit rotem Strich am linken Rand, damit sich rote Felder („überfällig“) weiter abheben. Die Wartungsfelder selbst sind unverändert. (`web/app.css`, Test in `tests/browser_layout.py`)

### Kunde, Objekt und Anlage übersichtlicher (25.12.2026)
- **Kopf im Raster:** links die wichtigsten Angaben, daneben Kacheln, die zeigen, was hinterlegt und verknüpft ist (z. B. „5 Anlagen: 3 BMA · 1 EMA · 1 SAA“, Adressen, Ansprechpartner, offene Mängel und Aufträge, nächster Termin). Ein Klick führt zum Abschnitt.
- **Liste links, Einzelheiten rechts** für Objekte, Ansprechpartner sowie Objekt und Kunden einer Anlage. Am Handy und in „Nebeneinander“ klappen die Einzelheiten unter dem Eintrag auf.
- **Ansprechpartner sind zugeordnet:** Kunden- und Objektseite zeigen beide Gruppen (beim Kunden, vor Ort) mit Zugehörigkeit; an der Anlage stehen sie bei ihrem Objekt oder Kunden. Sie lassen sich überall bearbeiten.
- **Anlage › Übersicht** ist aufgebaut wie die Kundenseite. Die Bereiche der Anlage stehen am PC als Reiterzeile oben, der Inhalt hat dadurch mehr Breite. „Zuordnung ändern“ bündelt Objekt und Vertragskunde, seltene Angaben sind zugeklappt.
- **Löschen und QR-Kennung unter „⋯“.** Kunde und Objekt werden auf ihrer eigenen Seite gelöscht, nicht mehr an der Anlage.
- Behoben: „Bearbeiten“ auf der Objektseite öffnete den falschen Ansprechpartner, wenn davor ein leerer Eintrag stand; Telefonverweise mit Leerzeichen und Klammern.
- Barrierefreiheit: eindeutige Namen für gleich beschriftete Knöpfe, „Hauptansprechpartner“ wird vorgelesen, Tippflächen am Handy mindestens 44 px.
- Dateien: `web/js/stammseite.js`, `web/js/stammbausteine.js` (neu), `kunde.js`, `objekt.js`, `anlage.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`. Tests: `tests/stammseite_test.mjs`, `tests/browser_stammseiten.py` (neu); an den neuen Aufbau angepasst: 16 Browsertests.

## Version 1.26.0 – Startrechte je Vorgang, Melder aus Plänen erkennen (24.12.2026)

### Vorgänge starten: Rechte und Schaltflächen an der Anlage (23.12.2026)
- **Startrecht je Vorgang:** *selbst*, *nur zugewiesen* oder *nein* – einstellbar je Rolle (Benutzer & Rechte › Rechte, Abschnitt „Vorgänge starten“) und je Konto („Rechte“). Mitgeliefert beginnt der Techniker Wartung, Inspektion, Störungseinsatz, Meldertausch und Anlagenänderung selbst; Instandsetzung, Inbetriebnahme, Sachverständigenabnahme und Übergabe nur zugewiesen.
- **Monteure führen Wartungen und Inspektionen durch.** Störungseinsatz, Instandsetzung und Meldertausch beginnen sie, wenn sie zugewiesen sind.
- **Zugewiesen** = im Auftrag als Projektleiter oder Techniker oder in einem Schritt eingetragen; bei Wartung und Inspektion auch über einen offenen Termin.
- **Kopf der Anlage mit höchstens zwei Schaltflächen:** links, was als Nächstes dran ist („Wartung fortsetzen“, „Inbetriebnahme beginnen“, „Wartung starten“), rechts „＋ Vorgang“ mit allem, was man selbst beginnen darf, in fester Reihenfolge. Darunter steht, was läuft oder zugewiesen ist. „＋ Einsatz“ und „Meldertausch“ in den Reitern der Anlage entfallen.
- **Startknöpfe überall nach denselben Rechten** (Mein Bereich, Vorgänge, Auftrag, Folgeschritte). Behoben: Anlagenänderung und Wartung ließen sich ohne Recht ausfüllen und wurden erst vom Server abgelehnt.
- **Ohne Zuweisung begonnen** (z. B. offline, Auftrag inzwischen umverteilt): Der Vorgang wird angenommen und dem Büro unter Vorgänge › Aufträge und am Auftrag gemeldet, bis es ihn zur Kenntnis nimmt.
- **Anlagenänderung mit neuen oder getauschten Meldern** weist auf Inbetriebnahme bzw. Meldertausch hin, weil sie keine Melder prüft.
- Bereits angepasste Rollen und Konten behalten ihre Einstellung; Störung, Meldertausch und Anlagenänderung folgen dort den Tätigkeiten, unter denen sie bisher liefen.
- Hilfe: Wiki › „Benutzer, Rollen und Rechte“, „Wartung …“, „Inbetriebnahme …“. Neue Vorgabe in `docs/VORGABEN.md`.
- Dateien: `web/js/startknopf.js`, `web/js/ohnezuweisung.js` (neu), `rollenrechte.js`, `fach.js`, `anlage.js`, `app.js`, `auftrag.js`, `einsatz.js`, `ibn.js`, `ibnanlage.js`, `pruefung.js`, `phasenteile.js`, `meinbereich.js`, `einstellungen.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`, `server.py`. Tests: `tests/startknopf_test.mjs`, `tests/browser_vorgangsstart.py` (neu), `tests/rollenrechte_test.mjs`, `tests/server_test_rollenrechte.py`.

### Melder aus Plänen erkennen (23.12.2026)
- **Beschriftungen im Plan werden gelesen:** Nach dem Hochladen einer PDF (oder später über „Melder erkennen …“ am Plan) findet das Programm Angaben aus Meldegruppe und Nummer (3/12, 3 - 12, auch gemischt, 3.12, Gruppe über Nummer; jeweils mit und ohne Leerzeichen).
- **Vorhandene Melder** werden verknüpft: Marker an der Stelle der Beschriftung.
- **Fehlende Melder** werden je Meldegruppe vorgeschlagen, mit Meldertyp aus dem Plan oder der Gruppe. Gruppen und einzelne Nummern lassen sich abwählen; angelegt wird erst mit „Übernehmen“.
- Früher hochgeladene Pläne: PDF einmal erneut wählen, Plan und Marker bleiben. Nicht lesbar sind Scans, Fotos und als Linien gezeichnete Schrift. Der Server braucht Ghostscript, wie bisher für PDF-Pläne.
- Hilfe: Wiki › Bedienung › „Pläne und Marker“.
- Dateien: `web/js/planerkennung.js`, `planerkennungui.js` (neu), `planeditor.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`, `lib/pdfwandler.py`, `server.py` (`plan/seiten` liefert Texte, neu `plan/texte`). Tests: `tests/planerkennung_test.mjs`, `tests/browser_planerkennung.py`, `tests/server_test_v16.py`.

## Version 1.25.0 – Einstellungen neu gegliedert, Nebeneinander und „Wie die App“, Installation für Windows und Linux (23.12.2026)

### Ansicht „Nebeneinander“ und Aufbau „Wie die App“ (22.12.2026)
- **Das bisherige Aussehen bleibt die Voreinstellung.** Beide Neuerungen sind wählbar; wer nichts umstellt, sieht keinen Unterschied. Am Handy bleibt alles einspaltig.
- **Schalter „Liste | Nebeneinander“** in der Übersicht und unter Vorgänge › Aufträge (ab 1000 px Fensterbreite, also auch am Tablet quer; je Gerät gemerkt): links die Liste mit Suche und Filter, rechts die gewählte Anlage bzw. der Auftrag. Adressen und Zurück-Taste arbeiten wie bisher.
- **Nie drei Spalten:** Neben der Liste stehen die Bereiche der Anlage als Zeile über der Seite; im Auftrag oben die Schritte mit „＋ Schritt anlegen“, darunter die Abschnitte. Nichts steht hinter „Mehr“.
- **„Seite allein öffnen“** blendet die Liste aus, bis man zur Liste zurückkehrt. Im Schritt eines Auftrags (Wartung, Inbetriebnahme, Melder-Matrix) steht keine Liste, die Arbeitsfläche bleibt so breit wie bisher.
- **Aufbau „Wie die App“** unter Einstellungen › Mein Konto › Darstellung, Feld „Aufbau“: Leiste oben in der Akzentfarbe, Hauptmenü links mit Symbol und Text, runde Karten. Gilt für das Konto oder nur für das Gerät, arbeitet mit jedem Farbmodus und Design.
- **Nach dem freigegebenen Bild „Nachher“ angeglichen:** Schalter in voller Breite über der Liste, darunter alle Knöpfe und bei den Vorgängen die Reiter; „Seite allein öffnen“ rechts oben über der Seite; Bereiche als unterstrichene Reiterzeile, Schritte des Auftrags als Knöpfe; Kennzahlen drei je Zeile; Wartungsfelder der Liste rechts untereinander; „Übersicht“ bleibt im Menü markiert, solange eine Anlage offen ist.
- **„Wie die App“ am Handy:** Leiste oben in der Akzentfarbe, Hauptmenü unten im Daumenbereich (Mein Bereich, Termine, Übersicht, Vorgänge, Mehr). ☰ oben und die Leiste „Abschnitte ›“ mit dem ausklappbaren Seitenmenü bleiben. In Anlage, Auftrag, Kunde und Objekt stehen Name und Zurück-Pfeil oben, unten „weiter / zurück“. Aufträge als kompakte Karten, Bereiche der Anlage als unterstrichene Reiter.
- **„Laufzettel“ und „Archivieren“ auch im Auftrag** (Übersicht), sobald die Aufträge als kompakte Liste stehen („Nebeneinander“ und Handy „Wie die App“); vorher fehlten beide in der Ansicht „Nebeneinander“.
- **Schaltflächen im Aufbau „Wie die App“ nur leicht abgerundet** wie im bisherigen Design (vorher Pillenform), Karten etwas weniger rund.
- **Leichte Effekte** nur in „Nebeneinander“ und „Wie die App“: Die Seite blendet beim Wechsel in 0,16 s weich ein, Karten und Reiter reagieren sanft auf die Maus. Kein Effekt beim Abgleich, bei Eingaben, in Schritten, Plänen und Dokumenten und bei „Bewegung reduzieren“ im Betriebssystem.
- **Unverändert in jedem Aufbau:** Symbole, Melder-Matrix, Prüfpunkte, Anlagentechnik und Wartungsfelder.
- Hilfe: Wiki › Bedienung › „Ansicht und Aufbau“. Neue Vorgaben in `docs/VORGABEN.md` (Arbeitselemente bleiben gleich, bisheriges Design bleibt, nie drei Spalten).
- Dateien: `web/js/nebeneinander.js`, `appleiste.js` (neu), `app.js`, `tasten.js`, `anlage.js`, `auftrag.js`, `kunde.js`, `objekt.js`, `wischen.js`, `kern.js`, `einstellungen.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`, `server.py` (Schlüssel `aufbau` der Darstellung). Tests: `tests/nebeneinander_test.mjs`, `tests/appleiste_test.mjs`, `tests/browser_nebeneinander.py`, `tests/browser_app_handy.py`, `tests/server_test_rollenrechte3.py`. Entwurf: `docs/superpowers/specs/2026-12-22-nebeneinander-app-darstellung-design.md`.

### Einstellungen neu gegliedert (22.12.2026)
- **Sechs Reiter** nach Vorgabe des Auftraggebers: *Mein Konto* (Anmeldung · E-Mail · Meine Geräte · Darstellung), *Dokumente* (Logo · Vorlagen), *Benutzer & Rechte* (Benutzer · Rechte), *Kataloge* (Anlagentypen · Hersteller & Typen · Symbole · Auswahllisten · Prüfregeln · Checklisten & TAB · Import), *Geräte & Abgleich* (Abgleich · Konflikte · Kopplung · Geräte), *Server & Sicherung*. „Über das Programm“ steht am Ende des Menüs. Alte Adressen und Lesezeichen führen zur neuen Stelle, die Rechte je Abschnitt sind unverändert.
- **Neue Namen:** „Prüfvorgaben“ und „Listen & Import“ heißen **Kataloge**, „Fristen & Prüfergebnisse“ **Prüfregeln**, „Gleichzeitige Änderungen“ **Konflikte**. Firmenname und Nachweise stehen unter Dokumente › Logo.
- **Benutzer und Techniker in einer Liste:** je Person Konto, Rolle, Stand, abweichende Rechte, gekoppelte Geräte und Anmeldungen, dazu ihre Schreibweisen als Techniker. „＋ Gerät“ koppelt gleich für dieses Konto; Techniker ohne Konto stehen darunter, „Konto anlegen“ verknüpft beides.
- **Rechte:** eigener Abschnitt mit den Rechten je Benutzer und den Vorgaben der Rollen.
- **Darstellung für das Konto oder das Gerät:** Farbmodus, Design und Form gelten für das Konto auf allen Geräten oder nur für dieses Gerät. Eine schon gewählte Darstellung bleibt zunächst nur am jeweiligen Gerät. Jedes Konto kann nur seine eigene Darstellung ändern (der Server prüft das).
- **Behoben:** Unter „Vorlagen“ ragte die Schrift am Handy aus den Knöpfen; sie stehen jetzt untereinander.
- Dateien: `web/js/einstellungen.js`, `kern.js`, `app.js`, `vorgaben.js`, `web/app.css`, `server.py`, `web/wiki.json`, `LIES MICH.txt`; Pfadangaben in weiteren Dateien unter `web/js`. Tests: `tests/browser_einstellungen.py`, `tests/server_test_rollenrechte3.py`; an die neue Gliederung angepasst: `browser_layout`, `browser_layout_handy`, `browser_personen`, `browser_rollenrechte`, `browser_kopplung`, `browser_v14`, `browser_v151`, `browser_import`, `browser_liste1412`, `server_test_wiederherstellen` (nur Kommentare und Texte: `browser_neu12`, `browser_papierweg`, `browser_pruefergebnis`).

### Installation für Windows und Linux (22.12.2026)
- **Windows:** ein MSI für beide Fälle. „Laptop“ läuft ohne Administratorrechte im Benutzerprofil, „Server“ als Windows-Dienst mit eingeschränktem Konto, samt Firewall und Start beim Hochfahren. Python muss niemand mehr installieren.
- **Linux:** Flatpak für Laptops (Sandbox: nur Netzwerk und Bluetooth, kein Zugriff auf Dateien) und eine Installationsdatei für den Server (abgeschotteter systemd-Dienst).
- **Update:** neue Datei darüber installieren; Daten bleiben, die Datenbank wird vorher gesichert. Startet die neue Server-Version nicht, kommt die alte samt Daten zurück. Deinstallieren lässt die Daten stehen.
- **Umstieg vom ZIP:** Daten, Dateien und Einstellungen werden kopiert, das Original bleibt. ZIP und Docker gibt es weiter.
- Anleitung: Wiki „Installieren unter Windows und Linux“. Beim Release hängen MSI, Flatpak und Linux-Datei neben dem ZIP.
- Dateien: `installation/` (neu), `.github/workflows/installation.yml` (neu), `release.yml`, `web/wiki.json`, `LIES MICH.txt`. Tests: `tests/installation_test.py`, `installation_linux.sh`, `installation_flatpak.sh`, `installation_windows.ps1`.

## Version 1.24.2 – Schnelle Suche bei großen Kundenlisten (22.12.2026)

### Schnelle Suche bei großen Kundenlisten (22.12.2026)
- **Behoben:** Die Eingabe im Suchfeld stockte bei großen Kundenlisten bis zu mehrere Sekunden je Zeichen. Übersicht, „Mein Bereich“, Vorgänge › Aufträge und die Vorschau des Kundenlisten-Imports reagieren jetzt zügig, auch beim Öffnen.
- **Suche ab 2 Zeichen:** Ein einzelnes Zeichen löst keine Suche mehr aus; die Liste bleibt dann ungefiltert. Gilt für Übersicht, „Mein Bereich“, Vorgänge, Klärungsliste, Import-Vorschau, Wiki und die Auswahl von Kunde, Objekt und Anlage. Die Filter für Melder, Steuergruppen und Symbole reagieren weiter ab dem ersten Zeichen.
- **Lange Listen zeigen zuerst 100 Zeilen** (Übersicht, Aufträge, Einsätze, Inbetriebnahmen), darunter „weitere 100 anzeigen“ und „alle anzeigen“. Gesucht wird immer in allen Einträgen.
- Dateien: `web/js/suche.js` (neu), `speicher.js` (`listeVon`), `fach.js`, `kern.js`, `app.js`, `auftrag.js`, `einsatz.js`, `meinbereich.js`, `importansicht.js`, `kundenimport.js`, `klaerungsansicht.js`, `wiki.js`, `suchwahl.js`, `web/sw.js`, `web/app.css`. Tests: `tests/suche_test.mjs`, `tests/browser_suche_gross.py` (neu), `tests/speicher_test.mjs`.

## Version 1.24.1 – Blockschaltbild individuell erstellen (22.12.2026)

### Blockschaltbild individuell erstellen (22.12.2026)
- **Nur Erfasstes vorausgewählt:** Beim Erzeugen lassen sich FIBS/FAT/FBF, ÜE, FSD, FSE usw., Zuleitung, Netzwerk und Potentialausgleich einzeln wählen; vorausgewählt ist nur, was an der Anlage erfasst ist. FAT und FBF ohne erfasste FIBS erscheinen einzeln. Netzwerk und Bedienteile beginnen nur mit erfassten Zentralen und Bedienteilen (vorher immer „Zentrale 2“, FAT und FBF).
- **Zentrale nach Anlagentyp:** Einbruchmeldeanlagen bekommen eine EMZ ohne Feuerwehrperipherie; ebenso RWA, Sprachalarm, Feststellanlage, Sicherheitsbeleuchtung und eigene Typen. Mehrere erfasste Zentralen der Anlage kommen alle ins Bild.
- **Andere Zentralen auf Wunsch:** aus den übrigen Anlagen des Objekts oder frei, als kleiner Block rechts oder große Zentrale links; im Editor jederzeit umstellbar, die Art ist änderbar.
- **Schriftfeld im Editor ändern:** Feld unten rechts antippen oder „Schriftfeld“ – Kunde, Objekt, Nummern, Bezeichnung, Datum, Name. Gilt für alle Blätter des Dokuments; Kunde und Objekt selbst bleiben unverändert, „Zurücksetzen“ stellt die Vorgabe her.
- „Zuleitung 230 V“, „Cat. 7 / Netzwerk“ und „Potentialausgleich“ sind Schalter und zeigen, ob sie an sind. Bestehende Blockschaltbilder bleiben unverändert.
- Dateien: `web/js/zentralenart.js` (neu), `blockschaltbild.js`, `bsbeditor.js`, `dokumenteditor.js`, `web/app.css`, `web/wiki.json`. Tests: `tests/bsb_zentralenart_test.mjs`, `tests/browser_bsb_individuell.py`; angepasst: `blockschaltbild_test`, `liste1212_test`, `browser_blockschaltbild`.

### Leere Seite nach dem Anmelden oder Koppeln (22.12.2026)
- **Behoben:** Der Server ließ den Inhalt mancher Anfragen ungelesen; die nächste Anfrage auf derselben Verbindung scheiterte dann (501). Traf es eine Programmdatei, blieb die Seite leer oder ohne Gestaltung.
- Dateien: `server.py`. Tests: `tests/server_test_verbindung.py` (neu); `tests/layout_rundgang.py` klappt die Wiki-Kategorien am Handy vor dem Antippen auf. `tests/ibn_helfer.py` wartet auf den ersten Abgleich.

### Planleiste am Touch-Tablet und Touch-Laptop (22.12.2026)
- **Behoben:** Felder und Zoomknöpfe der Planleiste überlappten leicht; die Zeilen sind jetzt so hoch wie die Tippflächen (44 px).
- Dateien: `web/app.css`. Test: `tests/browser_ueberlappung.py`.

## Version 1.24.0 – Lesbarkeit und Bedienung auf PC und Handy, Einstellungen neu gruppiert (22.12.2026)

### Layout-Prüfung PC und Handy, Paket D: Feinschliff (21.12.2026)
- **Keine leeren Flächen:** Karten in Statistik, Anlage › Übersicht, Kunde und Objekt sind so hoch wie ihr Inhalt; kurze stehen untereinander (`web/app.css` `.spalten.dicht`). Die Knopfspalte der Auftragsliste füllt die Zeile.
- **Schrift ab 12 px:** Marken, Normquellen, Matrix und Zusatzangaben sind größer (`web/app.css`); Pläne und Ausdrucke unverändert.
- **Erklärtexte auf einen Satz gekürzt**, Einzelheiten in der Hilfe: Blockschaltbild, Kundenimport, Rollen, Dokumente, E-Mail (`web/js/bsbeditor.js`, `kundenimport.js`, `einstellungen.js`, `dokumenteditor.js`, `mail.js`, `web/wiki.json`). Mein Konto erklärt nur noch die eigene Rolle.
- **Vorgang ohne Auftrag:** nur noch ein Pfad und eine Überschrift mit Titel bzw. Quartal und Datum (`web/js/auftrag.js`).
- **Abschluss und E-Mail:** Hinweise, Unterschriften und Knöpfe haben Abstand, „Prüfung abschließen“ steht in eigener Zeile, der Haken über die volle Breite; Knopftexte mittig (`web/js/pruefung.js`, `web/js/mail.js`, `web/app.css`).
- **Einzahl und Mehrzahl** richtig („1 Auftrag“, „1 Buchung“, „1 Hinweis … er erscheint“) (`web/js/einstellungen.js`, `pruefung.js`, `anlage.js`, `app.js`).
- **Wiki am Handy:** Kategorien eingeklappt, die Artikel stehen zuerst (`web/js/wiki.js`).
- Test: `tests/browser_feinschliff.py`.

### Layout-Prüfung PC und Handy, Paket C: Einstellungen neu gruppiert (21.12.2026)
- **Vier Gruppen, acht Reiter** statt 8 Gruppen und 14 Reitern: *Persönlich* – Mein Konto (Anmeldung · E-Mail-Versand · Meine Geräte), Dieses Gerät (Darstellung · Abgleich · Über das Programm); *Firma* – Firma & Dokumente, Benutzer & Techniker; *Vorgaben* – Prüfvorgaben (Anlagentypen · Fristen & Prüfergebnisse · Checklisten & TAB), Listen & Import (Auswahllisten · Hersteller & Typen · Plansymbole · Import-Begriffe); *Verwaltung* – Geräte & Abgleich (Geräte & Kopplung · Gleichzeitige Änderungen), Server & Sicherung (`web/js/einstellungen.js`).
- **Rechte** gelten unverändert je Abschnitt; alte Adressen und Lesezeichen führen zur neuen Stelle.
- **Handy:** Eine Zeile zeigt Gruppe und Reiter; „Bereiche ›“ öffnet alle Reiter mit ihren Abschnitten als seitliche Schublade wie im Auftrag. Die untere Leiste und Wischen blättern erst durch die Abschnitte, dann zum nächsten Reiter (`web/js/auftragsnav.js` `handyZeile`, `ablaufleiste.js`, `wischen.js`, `tasten.js`, `web/app.css`).
- Pfadangaben in Hinweisen, Meldungen und Hilfe angepasst (`web/wiki.json`, `server.py`, `web/js/*`).
- Test: `tests/browser_einstellungen.py`; angepasst: `browser_layout`, `browser_import`, `browser_liste1412`, `browser_personen`, `browser_rollenrechte`, `browser_v151`.

### Layout-Prüfung PC und Handy, Paket B: Handy bequemer (21.12.2026)
- **Kompakter Kopf am Handy:** Titel einzeilig mit „▶ Starten“ daneben, Pfad ausgeblendet, Karte des Schritts in einer Zeile (Name, Stand, „⋯“), Zähler mit 0 ausgeblendet. Unter „⋯“ liegen „Kunde“, „＋ Schritt“, „Protokoll ansehen“ und Abbrechen bzw. Löschen. Das erste Eingabefeld der Prüfpunkte steht damit über 300 px höher. Am PC bleiben „Kunde“ und „Protokoll ansehen“ sichtbar (`web/js/auftrag.js` `kopfKompakt`, `web/app.css`).
- **Übersicht am Handy:** „QR scannen“ steht neben der Überschrift, die übrigen Knöpfe in einer Zeile („＋ Neue Anlage“); vier Anlagen passen auf den ersten Bildschirm (`web/js/app.js`, `web/app.css`).
- **Tippflächen ab 44 px** auf Handy und Touch-Tablet: Knöpfe, Reiter, Felder, „Mehr“/„⋯“, untere Leiste, ☰ (`web/app.css`).
- **Einsatz:** „Abschließen“ steht hinter den Unterschriften, was noch fehlt direkt darüber; „Einsatz löschen“ liegt unter „⋯“. „Protokoll ansehen“ gibt es jetzt in jedem Abschnitt des Schritts (`web/js/einsatz.js` `einsatzKnoepfe`).
- Erklärtext über den Prüfpunkten entfällt (steht in der Hilfe „Wartung und Inspektion durchführen“); ausgeblendete Punkte werden am Ende genannt (`web/js/pruefung.js`). Hilfe ergänzt (`web/wiki.json`).
- Test: `tests/browser_handy_bequem.py`; angepasst: `browser_auftrag_phasen`, `browser_auftragsnav`, `browser_kette`, `browser_phasenkopf`, `layout_rundgang` (Knöpfe unter „⋯“, „Abschließen“ am Ende).

### Layout-Prüfung PC und Handy, Paket A: Darstellungsfehler (21.12.2026)
- **Handy im Querformat:** Es gilt jetzt dieselbe einspaltige Darstellung wie im Hochformat (vorher PC-Darstellung mit überlappenden Spalten auf 15 von 115 geprüften Seiten). Grenze an einer Stelle: `web/js/breite.js`; in `web/app.css` gehört zu jeder Handyregel die Bedingung „bis 960 px breit und bis 480 px hoch“.
- **Große Schrift (130 %):** Kopf, Knöpfe, Checklisten, Prüfpunkte und Wiki brechen um, statt über den Rand zu laufen (`web/app.css`).
- **Marken in Tabellen** („fällig“, „offen“ …) werden nicht mehr mitten im Wort getrennt (`web/app.css`).
- **Leiste unten (‹ ›)** blättert in Wartung, Inbetriebnahme und den übrigen Schritten durch die Abschnitte des Schritts und danach zum nächsten Schritt; der Zielname steht am Knopf (`web/js/wischen.js`, `web/js/tasten.js`).
- **Klarnamen statt Kürzel** unter Anlage › Vorgänge; in der ganzen Oberfläche heißt es einheitlich „Schritt“ statt teils „Phase“ (`web/js/anlage.js` u. a.).
- **Vorgaben der Rollen** stehen am Handy je Rolle als aufklappbare Karte statt als sechsspaltige Tabelle (`web/js/einstellungen.js`).
- **Vorlesehilfen:** Dialoge haben einen Namen, Eingabefelder ohne sichtbare Beschriftung ebenfalls (`web/js/kern.js`, `ibn.js`, `pruefung.js`, `phasenteile.js`, `protokoll.js`, `fuehrung.js`, `bedienung.js`).
- Test: `tests/browser_layout_handy.py`; angepasst wegen „Schritt“: `tests/browser_auftrag_einheitlich.py`, `tests/browser_plaene_ebenen.py`, `tests/browser_termine_serie.py`.

## Version 1.23.0 – Rechteverwaltung: Verwaltungsrechte, Termine, Buchen, Fotos und Sperrfrist (21.12.2026)

### Rechteverwaltung: Verwaltungsrechte, Termine, Buchen, Fotos und Sperrfrist je Rolle und Konto (21.12.2026)
- **Verwaltungsrechte je Rolle und Konto:** Neuer Abschnitt „Verwaltung“ in der Tabelle „Vorgaben der Rollen“ und im Dialog „Rechte“: **Kunden, Objekte, Anlagen und Prüfungen löschen**, **Kundenliste importieren und Klärungsliste bearbeiten**, **Wiki-Artikel anlegen, ändern und löschen**, **Kopplungsanfragen freigeben**. Bisher fest ab Projektleiter; mitgeliefert bleibt es so. Server und Oberfläche richten sich nach dem Recht (`server.py` `darf_verw`, `loesch_stufe`, `klaerung_sichtbar`; `lib/kopplung.py`; `web/js/fach.js` `darfVerw`, `darfLoeschen`, `volleSicht`; `web/js/anlage.js`, `web/js/kunde.js`, `web/js/kundenimport.js`, `web/js/klaerungsansicht.js`, `web/js/wiki.js`).
- **Sperrfrist je Rolle und Konto:** Unter „Sperrfrist“ (Benutzer & Rechte) gilt je Rolle eine eigene Zahl an Tagen ohne Kontakt zum Server; unter „Rechte“ je Konto. Reihenfolge: Frist am Gerät, dann Konto, dann Rolle, dann die allgemeine Vorgabe (`server.py` `offline_tage(ich)`, `lib/kopplung.py`, `web/js/einstellungen.js`).
- **Weitere Verwaltungsrechte (Runde 3):** **Auswahllisten, Anlagentypen, Fristen, Checklisten und Import-Begriffe pflegen** (bisher nur Administrator), **alle Fotos, Dateien, Pläne, Mängel und Ereignisse löschen** (bisher ab Projektleiter, Ereignisse sogar ab Techniker), **Technikerliste pflegen** (anlegen, ändern, zusammenführen – Schreibweisen von Personen ohne Konto; Konto zuordnen bleibt beim Administrator), **Geräte koppeln und verwalten** (nicht für Administrator-Konten), **Datensicherung, Export und Import** (Export/Import nur mit voller Sicht), **an allen Aufträgen buchen**. Die Einstellungs-Reiter erscheinen je Recht (`web/js/einstellungen.js` `darfReiter`). Mitgeliefert wie bisher, außer: Projektleiter dürfen Personen jetzt auch löschen (`server.py` `EINST_VERW`, `VORGABEN_VERW`, `VERW_LOESCHEN`, `lib/kopplung.py` `ziel_pruefen`).
- **Termine planen je Rolle und Konto:** alle, nur eigene (als Techniker eingetragen oder zu einem Auftrag, für den man zuständig ist) oder keine; sehen dürfen alle, „erledigt“ setzt jeder. Mitgeliefert: Projektleiter alle, Techniker und Monteur **nur eigene** (vorher alle) (`server.py` `termin_erlaubt`, `web/js/termine.js`).
- **Buchen am Auftrag:** Stunden und Material buchen der **Projektleiter des Auftrags** (neues Feld „Projektleiter“ im Auftrag, Abschnitt Planung) und seine Techniker (Auftrag oder Phase); eigene Stunden bucht jeder. Mit dem Recht „an allen Aufträgen buchen“ (mitgeliefert: Projektleiter) überall (`server.py` `auftrag_zustaendig`, `buchung_erlaubt`, `web/js/auftragsbuch.js`).
- **Eigene Fotos löschen mit Frist:** Ohne das Recht „Dateien“ nur eigene Fotos bis zu einer Frist nach dem Hochladen (mitgeliefert 1 Tag, je Rolle und Konto einstellbar, „nie“ möglich); vorher durften Techniker jedes Foto löschen (`server.py` `fotofrist`, `web/js/fach.js` `darfDateiLoeschen`).
- Stornieren abgeschlossener Protokolle bleibt bewusst ab Projektleiter (Timon, 21.12.2026). Hilfe „Benutzer und Techniker“ ergänzt (`web/wiki.json`); Tests: `tests/rollenrechte_test.mjs`, `tests/server_test_rollenrechte.py`, `tests/server_test_rollenrechte3.py`, `tests/browser_rollenrechte.py` (`server_test_rollenrechte3` läuft jetzt auch in `tests/alle.sh` mit).

### Vertrauliche Daten (21.12.2026)
- **Testdaten ohne echte Anlagendaten:** `tests/beispieldaten/esser_melderservice.csv` und `hekatron_subscriberdata.csv` waren Kopien echter Herstellerexporte aus „Fachwissen“. Seriennummern, Zeitstempel, Produktionsdaten und Betriebswerte sind jetzt erfunden; Aufbau und Topologie bleiben für die Tests gleich (`tests/leser_test.mjs` angepasst). Ein echter Firmenname in `tests/kundenplan_test.mjs` und reale Mail-Domains in Beispielen ersetzt (`lib/post.py`, `tests/stammvorschlag_test.mjs`).
- Neuer Test `tests/vertraulich_test.py` (in `tests/alle.sh`): prüft alle eingecheckten Dateien auf Schlüsseldateien, private Schlüssel, Tokens, Kennwörter, Mailadressen außerhalb erfundener Domains und Kopien bekannter „Fachwissen“-Dateien. `.gitignore` sperrt diese Dateiarten; strenge Regeln für Vertrauliches in `MITARBEIT.md` und `CLAUDE.md`, Prüfpunkt in der Pull-Request-Vorlage.

## Version 1.22.0 – Abgleich App ↔ Laptop, Abgleich gesammelt, Rechteverwaltung erweitert (21.12.2026)

### Abgleich App ↔ Laptop (21.12.2026)
- **Abgleich App ↔ eigener Laptop per Bluetooth, ohne Server:** Die Android-App und der Laptop desselben Kontos gleichen direkt miteinander ab – beide übernehmen die Änderungen des anderen, in beide Richtungen. Wer den Server erreicht, gibt die offenen Änderungen beider weiter; der Server übernimmt keine doppelt. Dateien bis 2 MB laufen mit. Bei gleichzeitiger Änderung desselben Felds gilt die spätere, der verworfene Wert bleibt als „gleichzeitige Änderung“ (⚠). Verbinden: am Laptop **Einstellungen › Abgleich › App per Bluetooth** › „App verbinden …“ (8-stelliger Code), in der App **Laptop per Bluetooth** › Laptop wählen, Code, „Verbinden“. Bluetooth-Kanal am Laptop 23. Dateien: `lib/partner.py` (neu), `lib/partner_regeln.py` (neu), `lib/kopplung.py`, `server.py` (Doppel-Schutz `hub_uid`), `web/js/einstellungen.js`, `web/app.css`, Hilfe-Artikel „App und Laptop ohne Server abgleichen“; Tests `tests/partner_test.py`, `tests/partner_regeln_test.py`, `tests/browser_partner.py`. Die Android-Hülle bleibt unverändert.
- **Marke ⚠ an Feldern mit gleichzeitiger Änderung:** Hat ein Feld einen offenen Konflikt, steht hinter seiner Beschriftung ein kleines ⚠ – mit der Maus darüber erscheint eine kurze Beschreibung (wann, von wem, verworfener Wert), Antippen oder Klicken öffnet ein Fenster mit beiden Werten und (ab Projektleiter) „Verworfenen übernehmen“ und „Erledigt“. Oben auf der Seite von Kunde, Anlage und Auftrag steht „⚠ n gleichzeitige Änderungen“, auch für Felder ohne Formular (Melder-Matrix, Checkliste). Die Marke sieht jeder, der den Eintrag sehen darf; der Server liefert sie über `GET /api/konflikte?marken=1` ab Techniker. Dateien: `web/js/konfliktmarke.js`, `web/js/konfliktui.js`, `web/js/kern.js` (`felder()`, `konfliktMarke()`), `web/js/app.js`, `web/app.css`, `server.py`, Hilfe-Artikel „Abgleich, Datenumfang und Arbeiten ohne Netz“; Tests `tests/konfliktmarke_test.mjs`, `tests/server_test_konflikte_marken.py`, `tests/browser_konfliktmarke.py`.

### Abgleich: kurz sammeln, Fotos nur im WLAN (21.12.2026)
- In der **App** und am **Laptop mit eigenem Servicebuch** gehen Änderungen **kurz gesammelt** an den Server: etwa 5 s nach der letzten Eingabe, spätestens 30 s nach der ersten noch nicht gesendeten Änderung (vorher starr alle 10–20 s). Im Browser gilt das nur über mobile Daten; am PC bleibt es beim Senden nach gut einer Sekunde, damit Kollegen den Stand sofort sehen. Beim Wechsel der App, Ausschalten des Bildschirms oder Schließen geht das Gesammelte sofort hinaus – in der App jetzt auch gleich weiter an den Server (`web/js/abgleichtakt.js`, `lib/abgleichtakt.py`, `web/js/speicher.js`, `lib/kopplung.py` `schleife`/`faellig`, neu `/api/geraet/eilig`).
- Neue Einstellung **„Fotos und Dateien über mobile Daten“** unter Einstellungen › Abgleich (App und Browser am Handy): Standard „nur im WLAN, spätestens nach einem Tag“, dazu „nur im WLAN“ und „sofort“. Datensätze gehen immer gleich. Die Seite zeigt, wie viele Dateien auf WLAN warten. Mobile Daten erkennt die App über Android (gemessene Verbindung), der Browser über `navigator.connection`; am Laptop und über Bluetooth gilt nichts als mobil (`lib/kopplung.py` `gemessen`, `dateien_abgleichen`, `/api/geraet/dateiregel`; `web/js/einstellungen.js`).
- Hilfe „Abgleich, Datenumfang und Arbeiten ohne Netz“ um „Wann gesendet wird“ und „Fotos und Dateien über mobile Daten“ ergänzt (`web/wiki.json`, Ausgabe 2026-12-21.3).

### Rechteverwaltung: automatisch abmelden, Änderungsvorschläge, Dokument-Rechte je Rolle (21.12.2026)
- **Änderungen vorschlagen:** Neues Stammdaten-Recht „Änderungen an Kunden-, Objekt- und Anlagendaten vorschlagen“ (Vorgabe der Rolle und je Konto; mitgeliefert für Monteur, Techniker, Projektleiter). Ohne das Recht zum Ändern bleibt „Bearbeiten“ an Kunde, Objekt, Anlage und Ansprechpartnern, speichert aber einen Vorschlag mit den geänderten Feldern. Neuer Reiter **Vorgänge › Änderungsvorschläge** mit Zähler: übernehmen (mit Nachfrage, wenn ein Feld inzwischen anders geändert wurde) oder ablehnen darf, wer die Daten der Art ändern darf; der Vorschlagende kann zurückziehen. Kunde, Objekt und Anlage zeigen offene Vorschläge an. Der Server prüft Anlegen, Annehmen und Sicht (`web/js/vorschlaege.js`, `web/js/stammvorschlag.js` neu, `web/sw.js`, `web/js/app.js`, `web/js/kunde.js`, `web/js/objekt.js`, `web/js/anlage.js`, `server.py` `stammvorschlag_pruefen`).
- **Automatisch abmelden:** Unter **Einstellungen › Benutzer & Rechte** legt der Administrator je Rolle fest (auch für Benutzer und Administratoren), nach welcher Zeit ohne Eingabe abgemeldet wird – 5 Minuten bis 8 Stunden oder keine Vorgabe. Unter „Rechte“ gilt je Konto ein eigener Wert, der der Rolle vorgeht; „Rechte“ gibt es dafür jetzt auch bei Administratoren. Die Vorgabe ist eine Obergrenze: unter „Mein Konto“ lässt sich auf dem Gerät nur eine kürzere Zeit wählen; die Abmeldemeldung nennt die Vorgabe (`web/js/rollenrechte.js`, `web/js/einstellungen.js`, `web/js/app.js`, `web/js/fach.js`, `server.py`).
- **Dokument-Rechte je Rolle:** Die Tabelle „Vorgaben der Rollen“ hat den Abschnitt **Dokumente** (bearbeiten, unterschreiben, Kunden unterschreiben lassen, Siegel aufheben, löschen). Mitgeliefert wie bisher nach Rolle; Server und Oberfläche richten sich nach der eingestellten Vorgabe, die eigene Auswahl des Kontos geht weiter vor (`server.py` `darf_dok`, `web/js/fach.js`).
- Hilfe „Benutzer und Techniker“ ergänzt (`web/wiki.json`); Tests: `tests/rollenrechte_test.mjs`, `tests/stammvorschlag_test.mjs`, `tests/server_test_rollenrechte.py`, `tests/browser_rollenrechte.py`; `tests/browser_v14.py` und `tests/browser_layout.py` zählen den neuen Reiter mit.

## Version 1.21.1 – Korrekturen: „pausiert“ bei abgeschlossenen Aufträgen, Techniker-Text (21.12.2026)

### Techniker: Erklärtext über den Vorschlägen entfernt (21.12.2026)
- Über „Vermutlich dieselbe Person“ steht kein Erklärtext mehr (Vorgabe „keine großen Textblöcke“); die Erklärung steht in der Hilfe „Benutzer und Techniker“, der bleibende Name zeigt sie als Tooltip (`web/js/einstellungen.js`, `web/wiki.json` Ausgabe 2026-12-21.2).

### Kein „pausiert“ mehr bei abgeschlossenen Aufträgen (21.12.2026)
- Wurde ein Auftrag abgeschlossen, während eine seiner Phasen (z. B. ein **Meldertausch**, eine Wartung oder ein Einsatz) noch nicht für sich abgeschlossen war, stand diese Phase weiter auf **„pausiert“** bzw. „läuft“ – in der Leiste des Auftrags und unter „Mein Bereich › Meine Vorgänge“. Jetzt gilt: Im abgeschlossenen (oder archivierten) Auftrag läuft und pausiert kein Schritt mehr; begonnene Schritte zeigen „abgeschlossen“, nie begonnene bleiben „geplant“, und seine Phasen stehen nicht mehr unter „Meine Vorgänge“. Das gilt auch für bereits abgeschlossene Aufträge (`web/js/kette.js`, `web/js/meinliste.js`).
- Abschließen, Abbrechen und Archivieren beenden die Zeit vor Ort, ohne den Vorgang als „pausiert“ zu markieren; „Auftrag abschließen“ und der Abschluss des letzten Vorgangs eines internen Auftrags setzen „pausiert“ zurück. Am abgeschlossenen Auftrag gibt es kein „▶ Starten/Fortsetzen“ mehr (`web/js/vorort.js` `beenden`, `web/js/vorortui.js`, `web/js/abschlussauftrag.js`).

## Version 1.21.0 – Hilfe, Rollenrechte, Checkliste Aufschaltung, Einstellungen zusammengelegt (21.12.2026)

### Link „Hilfe“ (20.12.2026)
- Der Link zu den Anleitungen im Wiki heißt überall **„Hilfe“** statt „? Anleitung“ – in allen Dialogen und Seiten, in den Einstellungen und in den Wiki-Artikeln, die ihn erklären (`web/js/wiki.js`, `web/js/koppeln.js`, `web/wiki.json`; Vorgabe in `docs/VORGABEN.md`).

### Erklärtexte in die Hilfe (20.12.2026)
- Lange Erklärtexte stehen nicht mehr in der Oberfläche, sondern in der Hilfe; dort bleibt ein kurzer Satz mit Link „Hilfe“: Reiter „Import & Zentrale“, Dialoge „Melder importieren“ und „Ereignisspeicher importieren“, Karte „Steuergruppen: Import und Anlage“, Inbetriebnahme › Anlage, Kopplungsseite (`web/js/importzentrale.js`, `web/js/importe.js`, `web/js/sgkarte.js`, `web/js/ibnanlage.js`, `web/js/app.js`). Was dort fehlte, steht jetzt in den Wiki-Artikeln „Inbetriebnahme und Anlagenänderung“ und „Anlagendaten importieren – Überblick“ (`web/wiki.json`, Ausgabe 2026-12-20.7). Vorgabe in `docs/VORGABEN.md`.
- Die Einstellungen sind hier ausgenommen (eigene Überarbeitung).

### Checkliste „Abnahme & Aufschaltung“ als Vorbereitung der Aufschaltung (20.12.2026)
Grundlage: `docs/superpowers/specs/2026-12-20-tab-checkliste-aufschaltung-design.md`.
- **Reihenfolge der Arbeit (BMA):** sechs Schritte „Vorbereitung: …“ (Anmeldung und Verträge · Abstimmung mit der Feuerwehr · Anlage betriebsbereit · Feuerwehrperipherie · Dokumentation an der Anlage · Nachweise zur Abnahme), danach „Am Termin: Abnahme und Aufschaltung“ (Anwesende, ÜE-Nr., Probealarm, Abnahme). Neue Punkte: Aufschaltung angemeldet, Vertrag über die Alarmübertragung, Feuerwehr-Schließung beantragt, Laufkarten freigegeben, Feuerwehrplan, Feuerwehr-Informations- und Bedienstelle, Ersatzgläser, Anwesende (`web/js/checklisten.js`).
- **TAB-Punkte zusammengeführt:** Was ein allgemeiner Punkt schon meint, steht nicht mehr doppelt, sondern als eine Zeile mit dem Text der TAB (z. B. Stadt Hannover: 28 statt 36 Zeilen, Peine 31 statt 38). Haken laufender Inbetriebnahmen bleiben erhalten (`web/tab.json`, `web/js/checklisten.js`).
- **Weggefallen**, weil sie in der Checkliste Übergabe stehen: Firmenaufkleber, Bestandspläne, Bedienungsanleitung/Zugangsmittel, Instandhaltungsvertrag. Doppelte TAB-Punkte in Unterweisung und Übergabe ebenfalls zusammengeführt; die Meldung der eingewiesenen Personen und die Einweisung der örtlichen Feuerwehr stehen jetzt bei der Aufschaltung.
- Tests `tests/checklisten_test.mjs`, `tests/tab_test.mjs`, `tests/browser_tab_checkliste.py` angepasst (gewollte Änderung: Gruppen und zusammengeführte Punkte).

- **Import: Häkchen ohne „Hekatron:“** – Das Häkchen beim Melderimport und unter „Import & Zentrale“ heißt jetzt kurz „Melderalter aus der Betriebszeit berechnen“, die Kurzanleitung im Wiki ebenso (`web/js/importe.js`, `web/js/importzentrale.js`, `web/wiki.json`).

### Techniker zusammenführen vereinfacht (20.12.2026)
- **Vorschläge statt Suchen:** Einstellungen › Techniker zeigt oben „Vermutlich dieselbe Person“ – das Programm erkennt ähnliche Schreibweisen selbst: andere Reihenfolge, Groß/klein, Umlaute, Satzzeichen („Müller, Hans“), abgekürzter oder fehlender Vorname („H. Müller“, „Müller“), Kürzel („HM“) und Tippfehler („Hans Müler“). Eine Abkürzung, die zu zwei verschiedenen Personen passt, und zwei Konten werden nie vorgeschlagen (`web/js/personen.js`, `web/js/einstellungen.js`).
- **Ein Dialog statt drei:** „Zusammenführen …“ (am Vorschlag oder für angekreuzte Zeilen) zeigt alle Schreibweisen mit Vorkommen; der bleibende Name ist vorgewählt (Konto, dann Person, dann ausgeschriebener Name, zu dem die anderen passen), einzelne Schreibweisen lassen sich abwählen, die Vorschau der geänderten Datensätze und der Hinweis zum Konto stehen sofort im selben Dialog.
- **„Verschiedene Personen“** blendet einen falschen Vorschlag dauerhaft aus (Einstellung `technikerverschieden`, ein Feld je Namenspaar); beim Zusammenführen abgewählte Schreibweisen werden ebenso nicht wieder vorgeschlagen.
- Wiki „Benutzer und Techniker“: Absatz zum Zusammenführen angepasst (`web/wiki.json`, Ausgabe 2026-12-20.6).

### Keine Verweise mehr auf Vorgängerprogramme (20.12.2026)
- **Datenübernahme entfernt:** Die Übernahme von Datensicherungen des Vorgängerprogramms ist gestrichen (Einstellungen, Server-Schnittstelle, Umwandlungsmodul in `lib/`). Der Reiter „Datenübernahme“ entfällt; der Hinweis auf die Klärungsliste des Kundenlisten-Imports steht jetzt unter **Einstellungen › Import-Begriffe** (alte Adresse führt dorthin). Bereits übernommene Protokolle, Mängel und Prüfmarken bleiben erhalten und sichtbar (`web/js/einstellungen.js`, `server.py`, `web/js/protokoll.js`).
- **Design „Papier“:** neuer Name des eckigen Designs mit Papierfarben; ein bisher gewähltes Design bleibt eingestellt (`web/js/kern.js`, `web/app.css`, `web/js/einstellungen.js`).
- **Texte bereinigt:** Oberfläche, Wiki (Ausgabe 2026-12-20.6, Anleitung „Import-Begriffe und Klärungsliste“), Katalogstand, `LIES MICH.txt`, Kommentare und Tests nennen keine Vorgängerprogramme mehr. Der Service Assistant von Hekatron in der Hekatron-Importanleitung bleibt. `PRUEFBERICHT.txt`, `FUNKTIONSABGLEICH.txt` und `OFFENE-FUNKTIONEN.md` liegen jetzt unter `docs/archiv/` (nicht mehr im ZIP). Die Verschlüsselung der Sicherung heißt jetzt `lib/sicherung_krypto.py`.
- Tests: Die Browsertests laden ihren Beispielbestand als Servicebuch-Export über die Schnittstelle (`tests/beispieldaten/beispielbestand.json`, `tests/vorgang_hilfe.py`); `tests/browser_design_assistant.py` heißt `tests/browser_design_papier.py`.

### Rechte je Rolle: Inbetriebnahme, Stammdaten, Rolle Monteur (20.12.2026)
- **Neue Rolle „Monteur“:** darf mitgeliefert Instandsetzung/Störungseinsatz, Mängel abstellen, Meldertausch und Dokumente per Mail; die Anlagentechnik (Meldegruppen, Netzteile, Steuergruppen …) pflegt er mit. Keine Wartung, Inspektion und Inbetriebnahme, keine Kunden-, Objekt- und Anlagendaten. Stufe wie Techniker (`server.py`, `web/js/rollenrechte.js`, `web/js/fach.js`).
- **Vorgaben der Rollen:** Unter Einstellungen › Benutzer & Rechte legt der Administrator in einer Tabelle für Monteur, Techniker und Projektleiter fest, welche Tätigkeiten (z. B. **Inbetriebnahme starten**) und welche Stammdaten ein Konto der Rolle ohne eigene Auswahl hat; „Auslieferungsstand wiederherstellen“ nimmt das zurück (`web/js/einstellungen.js`, Einstellung `rollenrechte`). Mitgeliefert bleibt für Techniker und Projektleiter alles wie bisher.
- **Neues Recht „Kunden-, Objekt-, Anlagendaten anlegen und ändern“:** je Konto im Rechte-Dialog (Abschnitt „Stammdaten“, sonst Vorgabe der Rolle). Ohne das Recht fehlen „Bearbeiten“, „ändern“, „＋ Ansprechpartner“, „＋ Neuer Kunde / neue Anlage“ und „auch in den Stammdaten“ im Dokument; der Server lehnt solche Änderungen ab (403). Technische Anlagendaten aus Prüfung, Inbetriebnahme und Einsätzen sowie die TAB-Wahl am Objekt bleiben frei (`server.py`, `web/js/anlage.js`, `web/js/kunde.js`, `web/js/objekt.js`, `web/js/app.js`, `web/js/dokumenteditor.js`).
- **Knöpfe nach Tätigkeit:** An der Anlage erscheinen „Wartung / Inspektion starten“, „Inbetriebnahme“ und „Einsatz“ nur noch, wenn die Tätigkeit freigegeben ist; „Inbetriebnahme starten“ unter Vorgänge ebenso, und der Start aus einem Auftragsschritt wird abgelehnt (`web/js/anlage.js`, `web/js/app.js`, `web/js/ibn.js`).
- **Meldertausch am Server** wie in der Oberfläche: Wartung, Inbetriebnahme oder Instandsetzung genügt (bisher nur Wartung) (`server.py`).
- Wiki-Anleitung „Benutzer, Rollen und Rechte“ ergänzt (`web/wiki.json`). Tests: `tests/server_test_rollenrechte.py`, `tests/rollenrechte_test.mjs`, `tests/browser_rollenrechte.py`.

### Listenpunkte deutlicher getrennt (20.12.2026)
- **Checklisten** (Unterweisung, Übergabe, Abnahme & Aufschaltung): jeder Punkt mit Trennlinie und mehr Abstand; Kästchen und Marke stehen oben am Text, mehrzeiliger Text bleibt eingerückt. Am Handy stehen TAB-/Normangabe und Eingabefeld eingerückt unter dem eigenen Punkt, das Kästchen ist größer; Gruppenüberschriften fett (`web/app.css`).
- **Einfache Listen** im ganzen Programm (Termine, Vorgänge, Pläne, Mängel, Verlauf …) mit dünner Trennlinie zwischen den Punkten; Aufzählungen im Wiki mit etwas Luft (`web/app.css`).
- Test `tests/browser_checkliste.py`: Trennlinie zwischen den Punkten, Einrückung am Handy.

- **Hekatron-Zentralen neu geordnet:** Als Zentrale stehen nur noch Integral MX, Integral CX, Integral BX und Integral EvoxX MX, CX, BX zur Wahl, auch beim Start der Inbetriebnahme. Die bisherigen Typen (Teilzentralen B8-SCU, B9-X2, B9-X1F, B10-X1) sind Baugruppen der Zentrale und bleiben für das Geräteverzeichnis mit Art.-Nr., VdS-Nr. und Akkugröße erhalten. Die EvoxX-Zentralen tragen die VdS-Nr. ihrer Teilzentrale (MX G 204109, CX G 205049, BX G 212111). Ein älterer Zentralentyp der Anlage und Angaben aus Exporten (z. B. „Integral EvoxX MF - B8-SCU-C“, „Integral IP CXF“) werden der passenden Zentrale zugeordnet. (`web/geraetetypen.json`, `web/js/zentralenausbau.js`, `web/js/importzentrale.js`, `web/js/ibn.js`, `web/js/anlage.js`)

### Meldertausch: „alle“ je Meldegruppe (20.12.2026)
- Im Meldertausch (Anlage › Meldegruppen und Melder) hat jede Meldegruppe den Schalter **„alle“**: ein Klick kennzeichnet alle Melder der Gruppe als getauscht, der Schalter ist dann in der Akzentfarbe hinterlegt; ein weiterer Klick nimmt den Tausch der Gruppe zurück. Er ersetzt dort den Knopf „holen“ (in Umbau), der im Meldertausch nicht gebraucht wird; im Menü „⋯“ der Gruppe bleibt „holen“ erreichbar. In der Inbetriebnahme bleibt alles wie bisher (`web/js/ibnanlage.js`, `web/js/entwurf.js` `gruppeGetauscht`).

- **Kopf eines Schritts aufgeräumt:** Oben stehen Stand, Datum, Anlage, Kunde › Objekt und die TAB, darunter eine feste Knopfzeile mit gleich hohen Knöpfen: links „Kunde“ und „＋ Schritt“, rechts die Knöpfe des Vorgangs (z. B. „Protokoll ansehen“) mit „⋯“ am Ende. Am Handy stehen die Knöpfe des Vorgangs oben, darunter „Kunde“ und „＋ Schritt“ gleich breit nebeneinander. Im internen Auftrag mit einem Vorgang steht der Name nicht mehr doppelt (Seitentitel und Kopf). (`web/js/auftrag.js`, `web/app.css`)
- **Knopf der Navigationsleiste am Handy:** Statt eines zweiten „☰“ neben dem Hauptmenü ist die ganze Zeile der Knopf – mit eigenem Symbol, Schritt und Abschnitt und „Abschnitte ›“. (`web/js/auftragsnav.js`, `web/app.css`)

- **„Auftrag anlegen“ geführt:** Der Dialog ist in nummerierte Abschnitte in der Reihenfolge der Abhängigkeiten geteilt: 1 Anlage und Auftragsart · 2 Auftrag (Nummer, Datum, Titel, Stand, Grund des Besuches, Maßnahme, Beschreibung, Besonderheiten) · 3 Kunde und Ansprechpartner · 4 Planung (Techniker, Priorität, Frist, Zeitaufwand, Fahrzone, Notiz) · 5 Schritte · 6 Positionen. Die Auftragsart steht jetzt vor dem Titel, den sie vorschlägt. Beim „＋ Auftrag“ im Reiter Aufträge ziehen nach Wahl der Anlage Techniker, Titel (mit Objekt), Fahrzone, Ansprechpartner und Rechnungsadressen nach; das Feld „Kunde“ nennt den Kunden der Anlage. Vorschläge folgen, bis man das Feld selbst ändert (`web/js/anlage.js`, `web/js/schritte.js`, `web/js/vorbelegung.js`, `web/js/kunde.js`, `web/app.css`).

### Einstellungen: Import-Begriffe als Felder, weniger Reiter (20.12.2026)
- **Import-Begriffe neu:** statt Textfeldern „Schlüssel = Begriff, Begriff“ je Bedeutung eine Zeile: Bedeutung · was das Programm schon erkennt · eigene Begriffe, **je Begriff ein Feld** („＋“ für ein weiteres). Bereiche: Spalten der Kundenliste (gruppiert nach Kunde, Objekt und Anlage, Wartung und Vertrag, Ansprechpartner), Anlagentypen, Verträge, Meldertypen; Suche über Begriffe und Bedeutungen. Gespeichert wird wie bisher. (`web/js/vorgaben.js`, neu `web/js/importbegriffe.js`, `web/app.css`)
- **Weniger Reiter (20 → 14), verwandte Seiten als Abschnitte:** Mein Konto (Anmeldung, E-Mail-Versand) · Abgleich & Darstellung · Benutzer & Techniker · Listen & Symbole (Auswahllisten, Hersteller & Typen, Plansymbole). Gruppen: Persönlich, Dieses Gerät, Team, Firma, Prüfung & Wartung, Listen & Importe, Server, Programm. Abschnitte haben eigene Adressen (`#/einstellungen/listen/symbole`); alte Adressen (`…/mail`, `…/techniker`, `…/hersteller` usw.) führen zum passenden Abschnitt. Verweise „Einstellungen › …“ im Programm und im Wiki angepasst. (`web/js/einstellungen.js`, `web/js/app.js`)
- **Erklärtexte in der Hilfe:** lange Erklärungen zu Anlagentypen, Prüfergebnissen, Plansymbolen, Auswahllisten und Word-Vorlagen stehen jetzt in drei neuen Wiki-Artikeln (Anlagentypen, Fristen und Prüfergebnisse · Listen und Plansymbole · Firma und Word-Vorlagen); „Import-Begriffe und Klärungsliste“ beschreibt die neuen Felder (Wiki-Ausgabe 2026-12-21.1); in den Einstellungen ein Satz und der Link. (`web/wiki.json`, `web/js/katalogeditor.js`)

## Version 1.20.0 – Leiste links im Auftrag, Einstellungen neu geordnet, Anleitungen im Wiki (20.12.2026)

### Import-Anleitungen der Hersteller überarbeitet (20.12.2026)
- **Ohne Quellen von Drittanbietern:** Die Import-Anleitungen im Wiki nennen keine fremden Importanleitungen mehr (Quellen und Hinweise „laut Importanleitung eines Drittanbieters“ entfernt); sachlicher Ton ohne „du“ (`web/wiki.json`, Ausgabe 2026-12-20.5).
- **Hekatron:** Integral DataCenter (BMZ-Elemente) als empfohlener Weg; dazu Teilnehmerdaten über „Anlagendaten erfassen“ bzw. den Peripherie Assistant und Ereignisspeicher über den Service Assistant, jeweils mit Integral Analysis – samt Vorgehen bei Zentralen mit kleinem Ereignisspeicher (mehrmals auslesen).
- **Hertek:** Penta ConfigTool (je Zentrale „Datei › Exportieren › Teilnehmer Info“) und Penta ServiceTool (Teilnehmerdaten und Ereignisspeicher, für den Import als Excel). Die Meldung bei einer unbekannten Hertek-Datei nennt jetzt „Teilnehmer Info“ (`web/js/importe.js`).
- **Esser:** gesamtes Netzwerk mit tools 8000 auslesen; Meldegruppen-Tabelle speichern oder kopieren und einfügen, Kundendaten-PDF je Zentrale, gesamte Anlagendokumentation als PDF (liefert auch Zentralen, Baugruppen und Steuergruppen).
- **Notifier INSPIRE:** Zip-Datei aus dem Projektordner oder nach erneutem Export aus dem angezeigten Verzeichnis; Ereignisspeicher aus seinem Verzeichnis kopieren (Hinweis: das Servicebuch wertet diese Excel-Datei noch nicht aus).
- Test `tests/wiki_test.mjs`: keine Drittanbieter-Quellen, kein „du“, die genannten Exportwege je Hersteller.

### Kurzanleitungen im Wiki (20.12.2026)
- **13 neue Anleitungen** unter Wiki › Bedienung des Servicebuchs, je Aufgabe eine eigene Seite: Erste Schritte (Kunde, Objekt, Anlage), Mein Bereich und Termine, Wartung und Inspektion, Inbetriebnahme und Anlagenänderung, Melder-Matrix, Mängel, Abschließen mit Protokoll und Unterschrift, Aufträge mit Schritten und Stand, Zeiten vor Ort und Stunden, Pläne und Marker, Dokumente, Blockschaltbild, Steuermatrix. Dazu der Artikel **„Anleitungen – Überblick“**: wo im Programm welche Anleitung hilft (`web/wiki.json`, Ausgabe 2026-12-20.4).
- **Wiki übersichtlicher:** „Bedienung des Servicebuchs“ hat fünf Unterkategorien – Einstieg & Stammdaten · Wartung, Inbetriebnahme & Aufträge · Pläne, Dokumente & Editoren · Anlagendaten importieren · Einrichtung & Verwaltung. Die vorhandenen Artikel (Tasten, Import, Koppeln, Abgleich, Benutzer, Checklisten, Datenübernahme) sind dort einsortiert.
- **„? Anleitung“ im Programm** öffnet die passende Seite als Fenster über der Arbeit: Neuer Kunde / neue Anlage, Mein Bereich, Prüfung starten, Kopfdaten, Offene Mängel, Melderprüfung, Abschluss der Wartung, Inbetriebnahme bzw. Anlagenänderung (Startfenster, Übersicht, Prüfung der Melder, Bericht), Mängel der Anlage, Auftrag (Fenster, Übersicht, Abschluss), Zeiten vor Ort, Pläne, Dokumentation, Blockschaltbild, Steuermatrix (`web/js/app.js`, `meinbereich.js`, `pruefung.js`, `ibn.js`, `anlage.js`, `auftrag.js`, `abschlussauftrag.js`, `vorortui.js`, `planeditor.js`, `dokumenteditor.js`, `bsbeditor.js`, `steuermatrixui.js`).
- Test `tests/wiki_test.mjs`: Unterkategorien, Überblick verweist auf jede Anleitung, jeder Link „? Anleitung“ zeigt auf einen vorhandenen Artikel und jede Anleitung ist im Programm verlinkt.

### Einstellungen neu geordnet (20.12.2026)
Grundlage: `docs/superpowers/specs/2026-12-20-einstellungen-ordnung-design.md`.
- **Seitenleiste in Gruppen:** Persönlich (Mein Konto, Meine Geräte, E-Mail-Versand) · Dieses Gerät (Abgleich, Darstellung) · Team (Benutzer & Rechte, Techniker, Geräte & Kopplung) · Firma (Firma & Dokumente) · Prüfung & Wartung (Anlagentypen, Fristen & Prüfergebnisse, Checklisten & TAB) · Listen & Kataloge (Hersteller & Typen, Auswahllisten, Plansymbole) · Daten & Server (Datenübernahme, Import-Begriffe, Gleichzeitige Änderungen, Server & Sicherung) · Programm (Über das Programm). Am Handy bleibt die einzeilige Leiste mit „Mehr“; an PC und Tablet hat eine lange Seitenleiste eine eigene Bildlaufleiste. (`web/js/einstellungen.js`, `web/app.css`)
- **Getrennt, was nicht zusammengehört:** „Konto & Geräte“ ist aufgeteilt in **Mein Konto** (Passwort, automatisch abmelden) und **Meine Geräte** (Smartphone koppeln, eigene Geräte, Gerät weitergeben). Kopplungsanfragen, gekoppelte und angemeldete Geräte, Sperrfrist, Datenumfang der Geräte, Termin-Vorschau und Bluetooth stehen gesammelt unter **Geräte & Kopplung** (bisher verteilt auf Benutzer, Synchronisierung und Vorgaben). **Abgleich** (bisher „Synchronisierung“) zeigt nur noch dieses Gerät; **Gleichzeitige Änderungen** sind ein eigener Reiter für Projektleiter.
- **„Vorgaben“ aufgelöst:** Firmenname und „Nachweise üblicherweise“ stehen mit Firmenlogo und Word-Vorlagen unter **Firma & Dokumente**; Lebensdauer der Melder, Akkus und Prüfergebnisse der Melder unter **Fristen & Prüfergebnisse**; „Selbst registrieren“ unter **Benutzer & Rechte**. Die Übergabe-Checkliste der Vorgaben entfällt – sie wurde seit 1.9.0 nirgends mehr verwendet; die Punkte der Übergabe stehen unter **Checklisten & TAB**. (`web/js/vorgaben.js`)
- **Anleitungen ins Wiki verschoben:** Lange Erklärungen in den Einstellungen stehen jetzt als Artikel im Wiki unter „Bedienung des Servicebuchs“ (Geräte koppeln, Abgleich und gleichzeitige Änderungen, Benutzer und Rechte, Checklisten und TAB, Datenübernahme und Import-Begriffe). Die Einstellungsseiten zeigen nur noch kurze Hinweise und den Link „? Anleitung“, der den Artikel als Fenster öffnet. (`web/wiki.json`, `web/js/einstellungen.js`, `web/js/vorgaben.js`, `web/js/koppeln.js`)
- **Datenübernahme verkleinert:** Die Übernahme einer verschlüsselten Fremddatenbank und das Einlesen des JSON-Exports eines anderen Servers sind aus den Einstellungen entfernt, die Fremdübernahme auch im Server. Ältere Anlagenschilder werden weiter erkannt; die verschlüsselte Sicherung bleibt unverändert. (`web/js/einstellungen.js`, `server.py`, `web/wiki.json`)
- **„Über das Programm“ gekürzt:** nur noch Version, Herkunft und Stand des Katalogs; die lange Liste „Neu in …“ entfällt (steht vollständig in `AENDERUNGEN.md`). (`web/js/einstellungen.js`)
- **Auswahllisten aufgeteilt:** Hersteller und Typen von Anlagen, Akkus und Geräten unter **Hersteller & Typen**, Symbole unter **Plansymbole**, die übrigen Listen unter **Auswahllisten**, dort nach Thema gruppiert (Prüfung und Wartung, Energieversorgung, Aufträge und Termine, Kunden, Einbruchmeldeanlagen, Blockschaltbild). Die Liste „Prüfergebnisse“ heißt jetzt „Prüfergebnisse (Prüfpunkte, Steuergruppen, Geräte)“ – zur Unterscheidung von den „Prüfergebnissen der Melder“.
- **Umbenannt:** Importvorlagen → **Import-Begriffe** (die Word-Vorlagen stehen unter Firma & Dokumente), Server und Sicherung → **Server & Sicherung**, E-Mail → **E-Mail-Versand**, Über → **Über das Programm**. Hinweise im Programm, die auf Einstellungen verweisen, nennen die neuen Namen. Alte Adressen (`#/einstellungen/vorgaben`, `…/dokumente`) führen zur neuen Stelle.
- **Texte gestrafft:** Einleitungen je Seite in einem Satz, Erklärungen klein darunter; Datenübernahme in Karten je Quelle; Checklisten mit Legende P / P-TAB / E; „Gleichzeitige Änderungen“ meldet, wenn nichts offen ist.

### Navigationsleiste links im Auftrag (20.12.2026)
- **Navigationsleiste links im Auftrag:** Die Ablaufleiste, die Unterreiter und die Abschnittsleiste mit „Mehr“ sind einer Leiste links gewichen. Jeder Schritt hat eine Überschrift mit seinem Stand (○ ● ◐ ✓), darunter stehen seine Abschnitte untereinander; was bisher unter „Mehr“ lag, steht grau unter einem Trennstrich. Ein Pfeil klappt eine Überschrift auf oder zu, das Gerät merkt sich das je Auftrag; der Name öffnet den Schritt. Auch der interne Auftrag mit einem Vorgang (Wartung, Störung) hat die Leiste – die Zeile „Interner Auftrag … · Auftragsdaten · Zeiten …“ entfällt. Am Handy öffnet „☰“ die Leiste als Schublade; darüber steht, wo man ist („Inbetriebnahme › Melder“). Wischen und „‹ ›“ blättern die Abschnitte der Reihe nach. (`web/js/auftragsnav.js`, `web/js/ablaufleiste.js`, `web/js/auftrag.js`, `web/js/leiste.js`, `web/js/wischen.js`, `web/js/tasten.js`, `web/app.css`)

### Melderalter-Übersicht und Knöpfe nach dem Import (20.12.2026)
- **Melderalter-Übersicht statt Spalten in der Melder-Matrix:** In Anlage › Anlagentechnik › Meldegruppen und Melder entfallen die Spalten „Art“ und „Melderalter“ rechts neben der Matrix. Stattdessen gibt es die Übersicht „Melderalter“: Kennzahlen (Ø Alter, ältester Jahrgang, Austausch fällig, im nächsten Jahr fällig, ohne Angabe) und eine Tabelle nach Herstellungsjahr mit Alter, Zahl der Melder, Meldergruppen, frühestem Austausch und Zahl der fälligen Melder. **Zusammenfassung unter jeder Melder-Matrix (Anlage, Prüfung, Inbetriebnahme) als feste Vorschau-Kacheln** – Prüfstand, Meldertypen, Primärleitungen und (an der Anlage) Melderalter – statt Tabellen nebeneinander mit großen Lücken; ein Tipp auf eine Kachel öffnet die genauen Tabellen im Popup. Kacheln und Popup folgen dem Filter über der Matrix. Im Reiter „Übersicht“ der Anlage zeigt eine schmale Leiste „Melderalter“ unter den Kennzahlen die Kurzfassung mit Verweis auf die ganze Übersicht (keine siebte Kachel, damit das Raster der Kennzahlen bleibt) (`web/js/melderalter.js` neu, `web/js/meldermatrix.js`: `alterHtml`, `web/js/anlage.js`, `web/app.css`, `web/sw.js`; Tests `tests/melderalter_test.mjs`, `tests/browser_liste1312.py`, `tests/browser_neu12.py`, `tests/browser_melderpruefung.py`).
- **Knöpfe nach dem Import untereinander:** Im Reiter Steuergruppen der Inbetriebnahme bzw. Anlagenänderung stehen bei „Geräte aus dem Import“ die Knöpfe „Übernehmen“ und × rechts in einer Spalte genau untereinander, nicht mehr hinter dem Text verschieden langer Bezeichnungen; am Handy brechen sie nicht mehr mitten im Wort um. Ebenso stehen „verschieben nach …“ der Teilnehmer (auch Anlagentechnik › Steuergruppen), „stapeln“ der Sub-Adress-Vorschläge in der Ringliste, × der Notizen im Vorgang und „Wieder einblenden“ unter Einstellungen › Anlagentypen in einer festen Spalte (`web/js/ibnanlage.js`, `web/js/sgkarte.js`, `web/js/bsbeditor.js`, `web/js/ibn.js`, `web/js/katalogeditor.js`, `web/app.css`, Test `tests/browser_geraete.py`).

## Version 1.19.0 – Import & Zentrale, Dokument-Editor, sicherer Abgleich (20.12.2026)

- **Frühere Fassung eines Protokolls – immer die richtige:** Schließen zwei Geräte dieselbe Prüfung oder Inbetriebnahme ohne Verbindung in derselben Sekunde ab, entschied bisher der Zufall, welches Protokoll-Dokument als erste Fassung (R01) galt – „R01 ansehen“ konnte das Protokoll des zweiten Geräts öffnen, und zwei Geräte konnten die Reihe verschieden bilden. Jetzt zählt bei gleicher Sekunde die Millisekunde der Anlage (neues Feld `angelegt` am Protokoll-Dokument), danach die Kennung; jedes Gerät entscheidet gleich (`web/js/dokstand.js`: `nachZeit`, `zweiteFassung`; `web/js/pruefung.js`, `web/js/ibn.js`, `web/js/revision.js`; Test `tests/dokstand_test.mjs`).
- **Tests:** Vier wackelige Browsertests warten jetzt auf den richtigen Zustand statt auf Glück: `browser_dokument` („Kopf aus drei Kacheln“ mit `expect` statt `count()`, die Vorschau wird nach dem Laden neu gesetzt), `browser_heute` (wartet, bis die Auftragsseite „gesehen“ gemerkt hat), `browser_neu12` (stößt den Abgleich an statt neu zu laden – ein Neuladen verwarf den Hinweis „vom Administrator abgemeldet“, wenn der 20-s-Takt die Fernlöschung schon bemerkt hatte). Ebenso `browser_v14`: Stand nach Revision, Datenumfang und Bereinigen werden abgewartet statt nach fester Pause geprüft; „Protokoll per E-Mail“ wartet auf den Dialog (er kommt erst nach der Antwort des Servers) statt nach 1,5 s zu entscheiden. GitHub Actions hebt das Protokoll des ersten, roten Versuchs eines wackeligen Tests 14 Tage als Artefakt „wackelig“ auf (`.github/workflows/tests.yml`).
- **Kein Datenverlust mehr, wenn der Server ein einzelnes Feld ablehnt:** Enthält eine Änderung ein ungültiges Feld (z. B. eine Zeit vor Ort mit unbekanntem Schlüssel, ein zu langer Text), übernimmt der Server den Eintrag mit allen übrigen Feldern und lehnt nur dieses Feld ab. Bisher wurde die ganze Änderung abgelehnt; bei einem neu angelegten Eintrag (etwa einem internen Auftrag) verwarf das Gerät ihn dann vollständig. Der abgelehnte Wert ist unter Einstellungen › Konflikte aufgehoben, das Gerät meldet „Nicht übernommen: … Der Eintrag ist gespeichert“. Besteht die Änderung nur aus ungültigen Feldern, bleibt es bei der Ablehnung. (`server.py`, `web/js/speicher.js`, `tests/server_test_vorort.py`)
- **QR-Code der Anlage enthält nur die Kennung:** Neu erzeugte Anlagenschilder (Anzeige, SVG, Druck) enthalten nur die 16-stellige Anlagenkennung, keinen Link mehr. Die Anlage wird über „QR scannen“ im Servicebuch intern gesucht (sonst beim Server nachgeladen). Bereits gedruckte Schilder mit Link, „BMASB:“ oder „…://a/…“ werden weiter erkannt. (`web/js/anlagenkennung.js` neu, `web/js/qr.js`, `web/js/scan.js`, `web/sw.js`)
- Kundenliste importieren: „Gleiche Kunden-Nr. bei verschiedenen Namen“ und „Ähnliche Schreibweisen“ stehen in einem festen Raster (Namen | Zusammenführen zu | Knopf); die Knöpfe „Zusammenführen“ stehen genau untereinander, Hinweise einmal über der Liste statt je Zeile; am Handy zweispaltig (`web/js/kundenimport.js`, `web/app.css`, Klasse `.ki-raster`).
- Dieselbe Ordnung in Einstellungen › Anlagentypen (Feldlisten, Knopf „Bearbeiten“) und in der Listenansicht der Steuermatrix (✎/×): Knöpfe rechts in einer Spalte, neue Listenklasse `ul.knopfspalte` (`web/js/katalogeditor.js`, `web/js/steuermatrixui.js`, `web/app.css`).
- **Knopf „Karte“ auf der Objektseite und in Anlage › Übersicht** (Befunde Teil E, E10): Hat das Objekt eine Anschrift, öffnet „Karte“ sie in der Karten-App (`geo:`-Verweis wie im Auftragsblatt und in „Heute“; die Android-App reicht ihn weiter). Ohne Anschrift erscheint kein Knopf. Ein gemeinsamer Baustein `karteKnopf` erzeugt den Knopf an allen vier Stellen. (`web/js/kern.js`, `web/js/objekt.js`, `web/js/anlage.js`, `web/js/auftragsblatt.js`, `web/js/meinbereich.js`, `tests/browser_karte.py`)
- **Kennzeichen „neu“ in „Heute“:** Ein geöffneter Auftrag gilt sofort als gesehen, nicht erst nach dem Nachladen eines Moduls; dadurch verschwindet „neu“ auch bei schnellem Wechsel in den Mein Bereich zuverlässig. Der Browsertest wartet jetzt, bis die Auftragsseite gezeichnet ist. (`web/js/heute.js`, `web/js/auftrag.js`, `web/js/meinbereich.js`, `tests/heute_test.mjs`, `tests/browser_heute.py`)
- Fenster „Reihenfolge der Auslösung“ (Knopf „Alle anzeigen“ unter der Melder-Matrix) bleibt beim Anklicken offen: Tippen auf eine Zeile markiert sie und rollt die Matrix dahinter zum Melder, „✔ bis hier“ bestätigt und aktualisiert die Liste im Fenster. Erst „Schließen“, × oder Esc schließt; danach steht der zuletzt angetippte Melder im Fokus (`web/js/reihenfolgeliste.js`, `web/app.css`, Test `tests/browser_teil_f.py`).
- **Dokument-Editor untereinander:** Die Bausteine eines Dokuments (Kopfdaten, Tabellen, Texte, Unterschriftsfelder) stehen in voller Breite; die Vorschau steht darunter und ist einklappbar (zu; beim Blockschaltbild offen; der zuletzt gewählte Zustand bleibt auf dem Gerät). Tabellenspalten sind nach ihrem Inhalt breit – lange Prüfpunkte sind ganz lesbar, „Ergebnis“ bleibt schmal. Am Handy rollt eine Tabelle seitlich, statt die Spalten zu quetschen. (`web/js/dokumenteditor.js`, `web/js/dokument.js`, `web/app.css`)

### Import & Zentrale
Grundlage: `docs/befunde/2026-12-20-import-zentralenkomponenten.md`, Entwurf `docs/superpowers/specs/2026-12-20-import-zentrale-design.md`, Plan `docs/superpowers/plans/2026-12-20-import-zentrale.md`.
- **Neuer Unterreiter „Import & Zentrale“:** Im Vorgang (Inbetriebnahme, Anlagenänderung) als erster Unterreiter von „Anlage“ und an der Anlage unter Anlagentechnik. Dateien der Zentrale (auch mehrere) einmal wählen; je Bereich eine Karte – Meldegruppen/Melder/Ringe, Zentrale und Baugruppen, Netzteile und Akkus, Geräte – mit „gleich · abweichend · neu · nicht in der Datei“ und eigenem „Übernehmen“. Ein erneuter Import legt nichts doppelt an, nichts wird automatisch gelöscht. Ohne Melder im Entwurf öffnet der Vorgang direkt diesen Reiter. (`web/js/importzentrale.js`, `web/js/ibnanlage.js`, `web/js/anlage.js`, `web/app.css`, `web/wiki.json`)
- **Import an der Anlage ohne Vorgang:** Kleinere Änderungen (Angaben, Baugruppen, Netzteile, Geräte) gehen direkt in die Anlage, mit Eintrag „Bisherige Importe“. Kommen Melder, Ringteilnehmer oder eine weitere Zentrale hinzu oder entfallen, bietet die Karte „Anlagenänderung starten“ an und nimmt den Vorschlag mit. (`web/js/importzentrale.js`, `web/js/importabgleich.js`)
- **Zentrale und Baugruppen aus den Herstellerdateien:** Hekatron Teilnehmerdaten (XML, Loop 0), DataCenter, Subscriber data; Esser Anlagenreport (PDF, neu: Zentralen, Karten, Mikromodule, Busteilnehmer, Steuergruppen); Notifier NF-Datenbank (Zentrale mit SW, Ringmodule, Repeater) und INSPIRE (Zentrale, Steckplätze). Katalog um rund 40 Baugruppen mit Art.-Nr. ergänzt (Hekatron B8/B9/B10, Esser, Notifier); Werte ohne Beleg sind als „unsicher“ markiert. (`web/js/integralxml.js`, `web/js/esserbericht.js`, `web/js/importe.js`, `web/js/datacenter.js`, `lib/importe.py`, `web/geraetetypen.json`)
- **Geräteliste: Zentrale mit Baugruppen, mehrere Zentralen, Hauptzentrale:** Bei Kategorie Zentrale gibt es Unterart (Zentrale/Baugruppe), Zentrale-Nr., Steckplatz, Art.-Nr., Seriennummer, Produktionsdatum, SW-Version und „Hauptzentrale des Objekts“. Genau eine Zentrale ist Hauptzentrale; sie setzt Hersteller und Modell der Anlage (auch beim Abschluss). Aufstellung und Geräteverzeichnis gliedern je Zentrale. Die Geräteliste wird jetzt je Eintrag abgeglichen (zwei Geräte ändern verschiedene Einträge ohne Konflikt). (`web/js/geraete.js`, `web/js/anlage.js`, `web/js/ibnanlage.js`, `web/js/speicher.js`, `lib/listen.py`)
- **Netzgerät der Zentrale als Netzteil:** Erkannte Netzgeräte (z. B. B9-PSU) werden zusätzlich ein Netzteil mit der Akkugröße der Zentrale aus dem Katalog, wenn die Datei keine nennt; im Geräteverzeichnis zählt es einmal. Koppler mit Fremdversorgung ohne Netzteil am Modul werden als Hinweis genannt. (`web/js/steuergruppen.js`, `web/js/zentralenausbau.js`, `web/js/importe.js`)

## Version 1.18.0 – Bedienbarkeit, Vorbelegung, Dokumente im Schritt „Dokumentation“ (20.12.2026)

Grundlage: `docs/befunde/2026-12-19-bedienbarkeit-teil-f.md` und `docs/befunde/2026-12-19-vorbelegung-teil-g.md`.
- **Auftragsnummer vorgeschlagen:** „Auftrag anlegen“ trägt die nächste freie Nummer nach dem Muster des zuletzt angelegten Auftrags ein (A-2026-700 → A-2026-701; führende Nullen bleiben, interne Aufträge zählen nicht). Die Nummer bleibt änderbar. (`web/js/vorbelegung.js`, `web/js/anlage.js`)
- **Neuer Einsatz mit vorgewähltem Auftrag:** Hat die Anlage genau einen offenen Auftrag, ist er im Fenster „Neuer Einsatz“ vorgewählt, mit Hinweis. „Ohne Auftrag“ bleibt wählbar; bei mehreren offenen Aufträgen ist keiner vorgewählt. (`web/js/vorbelegung.js`, `web/js/einsatz.js`)
- **Stunden aus Zeiten vor Ort:** In der Karte „Zeiten vor Ort“ steht „Stunden übernehmen (n)“, sobald es Tage mit Zeit vor Ort, aber ohne Stunden gibt. Das Fenster zeigt je Tag und Techniker eine Zeile mit einem Vorschlag, auf halbe Stunden gerundet und änderbar. Auch der Vorschlag beim Pausieren rundet jetzt auf halbe Stunden (bisher Viertelstunden). (`web/js/vorort.js`, `web/js/vorortui.js`)
- **Schritt anlegen in der Ablaufleiste:** Die Ablaufleiste des Auftrags endet mit „＋“. Der Knopf „＋ Schritt“ in der Karte der Übersicht und „＋ Phase“ im Kopf eines Schritts stehen nur noch dort, wo es keine Ablaufleiste gibt; überall heißt es „Schritt“. Die Karte „Phasen“ heißt „Schritte“, zählt ihre Zeilen richtig und folgt der Reihenfolge der Ablaufleiste. (`web/js/ablaufleiste.js`, `web/js/auftrag.js`, `web/js/phasenteile.js`)
- **Stand im Auftrag weiterschalten:** In der Übersicht des Auftrags stehen für Berechtigte die Auswahl „Status“ und der Knopf „→ nächster Stand“. Beides speichert sofort und schreibt den Verlauf; der letzte Stand fragt wie „Auftrag abschließen“. Die Zeile „Fahrzone“ steht nur noch einmal. (`web/js/auftrag.js`, `web/js/abschlussauftrag.js`)
- **Begleitung Sachverständigenabnahme:** „Abnahme (Sachverständiger)“ und „Begleitung Sachverständigenprüfung“ sind ein Schritt. Neu anlegen lässt sich nur noch dieser; frühere SV-Begleitungen bleiben lesbar und heißen ebenso. Der Reiter unter Vorgänge heißt „Sachverständigenabnahme“, der Terminzweck ebenso, die Tätigkeit in den Rechten „Begleitung Sachverständigenabnahme“. (`web/js/kette.js`, `web/js/phasen.js`, `web/js/einsatz.js`, `web/js/app.js`, `web/js/fach.js`, `server.py`)
- **Errichtung / Montage entfällt:** Es gibt keinen Weg mehr zu Vorgänge › Errichtung, und die Tätigkeit „Errichtung / Montage“ steht nicht mehr in den Rechten – frühere Errichtungen zählen zur Tätigkeit „Instandsetzung und Störungseinsatz“. Vorhandene Errichtungen bleiben lesbar. (`web/js/app.js`, `web/js/fach.js`, `server.py`)
- **Inbetriebnahme an einer bestehenden Anlage – vorbelegt statt neu abgefragt:** Der Startdialog zeigt Hersteller und Zentralentyp aus der Anlage. Die „Angaben zur Anlage“ kommen aus der Anlage und der letzten abgeschlossenen Inbetriebnahme und sind mit ↺ gekennzeichnet; „Art der Arbeit“ wird nie übernommen. Der Hinweis zur Freigabe der Prüfpunkte steht nicht mehr im Startdialog. (`web/js/vorbelegung.js`, `web/js/ibn.js`)
- **Checkliste „Abnahme & Aufschaltung“:** Kein Punkt ist mehr vorbelegt – sie beginnt bei „0 von n erledigt“, ein Pflichtpunkt lässt sich ohne Begründung wieder öffnen. Es gibt sie nur noch im Reiter „Checkliste“ (dort auch „Liste drucken“); auf „Angaben“ steht eine Zeile mit Verweis. Die Checklisten von Unterweisung und Übergabe bleiben unverändert. (`web/js/checklisten.js`, `web/js/phasenteile.js`, `web/js/ibn.js`)
- **Reiter der Inbetriebnahme:** Angaben · Anlage · Prüfpunkte · Melder · Schallmessung · Mängel · Checkliste · Bericht; unter „Mehr“: Pläne · Dokumentation · Notizen · Bemerkungen. Der Reiter „Prüfung“ heißt „Melder“ (auch im Meldertausch). (`web/js/phasen.js`)
- **Reihenfolge der Auslösung als Liste:** Unter der Melder-Matrix (Wartung, Inbetriebnahme, Meldertausch) steht die Karte „Reihenfolge der Auslösung“: je angehaktem Melder eine nummerierte Zeile mit Uhrzeit, Ergebnis und Abgleich. Sichtbar sind die letzten drei, „Alle anzeigen“ öffnet die ganze Liste als Fenster. „✔ bis hier“ bestätigt die Reihenfolge bis zu dieser Zeile, Tippen auf eine Zeile springt zum Melder. (`web/js/reihenfolge.js`, `web/js/reihenfolgeliste.js`, `web/js/pruefung.js`, `web/js/ibn.js`)
- **Mehr ist schon ausgefüllt:** Auftrag anlegen bringt den zuständigen Techniker der Anlage mit, schlägt den Titel aus Auftragsart und Objekt vor und hakt bei einer Störung „Störungsbeseitigung“ an. Die Inbetriebnahme übernimmt „Art der Arbeit“ aus der Auftragsart (Erweiterung, Neuanlage) und die Signalgeber aus der Geräteaufstellung. Ein neuer Einsatz trägt den Namen seiner Art als Titel, die Sachverständigenabnahme den Sachverständigen der letzten Abnahme. Ein Termin aus einem Schritt kennt Zweck und Anlage, „Stunden buchen“ schlägt die Zeit vor Ort von heute vor, ein neues Objekt übernimmt Anschrift und Fahrzone des Kunden, eine neue Anlage den Namen ihres Typs. Alles bleibt änderbar. Übersicht: `docs/befunde/2026-12-19-vorbelegung-teil-g.md`. (`web/js/vorbelegung.js`, `web/js/anlage.js`, `web/js/einsatz.js`, `web/js/termine.js`, `web/js/auftragsbuch.js`, `web/js/app.js`, `web/js/ibn.js`)
- **Dokumente im Schritt „Dokumentation“ erstellen:** Im Auftrag stehen unter der Liste der Dokumente jetzt dieselben Knöpfe wie in der Inbetriebnahme und an der Anlage – „＋ Neu aus Blöcken“, „Vorlage einlesen“, „Aus den Daten erzeugen“, „Anlagendokumentation erstellen“, Blockschaltbilder. Die Daten kommen aus der Inbetriebnahme des Auftrags, sonst aus der Anlage. Bei mehreren Anlagen wählt man die Anlage. Die Dokumente gehören zum Auftrag. (`web/js/auftrag.js`, `web/js/dokumenteditor.js`)
- **Klick auf einen Auftrag öffnet den Auftrag:** In den Auftragslisten (Vorgänge › Aufträge, Anlage › Aufträge) öffnet ein Klick oder Tipp auf die Zeile bzw. Karte jetzt den Auftrag selbst, nicht mehr das Fenster „Auftrag bearbeiten“. Bearbeitet wird über den Knopf „Bearbeiten“. Zeilen ohne eigene Seite (Netzteil, Ansprechpartner, Mangel …) öffnen weiter ihren Dialog. (`web/js/bedienung.js`, `web/js/app.js`)
- **Kurze Hinweise im Bericht:** Statt mehrerer gelber Kästen steht ein Kasten „Vor dem Abschließen“ mit je einer Zeile und Verweis, z. B. „33 von 40 Meldern sind noch zu prüfen · anzeigen“. Protokoll und Dokument nennen nur noch die Anzahl („Noch zu prüfende Melder vorhanden: 33 von 40.“), nicht mehr jeden Melder. (`web/js/kurzhinweis.js`, `web/js/ibn.js`, `web/js/dokument.js`)

## Version 1.17.0 – Auftrag als Kette von Schritten, Übersichten, Design „Papier“ (19.12.2026)

### Auftrag als Kette von Schritten, Stufe 1 (Entwurf und Plan vom 18.12.2026 – im Git-Verlauf –, Branch `feature/auftrag-kette`)
- **Das Büro legt die Schritte fest:** „Auftrag anlegen“ fragt die Auftragsart (Störung / Instandsetzung, Meldertausch, Erweiterung / Änderung, Neuanlage, Sonstiges) und schlägt die Schritte vor – Haken entfernen streicht, Pfeile ordnen um. Einsätze (Abnahme, Übergabe, Unterweisung …) entstehen gleich im Stand „geplant“; Inbetriebnahme und Meldertausch beginnen erst, wenn der Techniker sie startet. „＋ Schritt“ ergänzt später einen Schritt in einem Dialog (`web/js/schritte.js`, `web/js/kette.js`, `web/js/anlage.js`, `web/js/auftragsbuch.js`, `web/js/einsatz.js`).
- **Aufträge anlegen und ändern ab Projektleiter:** Ohne eigene Rechteliste dürfen Techniker Aufträge nicht mehr anlegen, ändern oder Schritte anlegen. Sie dürfen weiter starten, pausieren, Berichte, Zeiten und Notizen schreiben und fertig melden. Wer als Techniker Aufträge anlegen soll, bekommt die Tätigkeit „Aufträge anlegen und ändern“ in Einstellungen › Benutzer. Der Notdienst (Störung ohne Auftrag → interner Auftrag) bleibt (`server.py`, `web/js/fach.js`).
- **Ablaufleiste statt Reiterliste:** Im Auftrag steht oben eine Zeile „Auftrag · Schritte · Abschluss“ mit dem Stand je Schritt (○ geplant, ● läuft, ◐ pausiert, ✓ abgeschlossen, ↻ Revision prüfen, – nicht verfügbar). Am Handy wird gewischt, „Mehr“ gibt es dort nicht mehr. Bericht, Zeiten, Material und Aufgaben stehen unter „Arbeiten“, Pläne und Termine unter „Auftrag“ (`web/js/ablaufleiste.js`, `web/js/auftrag.js`, `web/app.css`).
- **Schritte öffnen in der Arbeit:** Einsätze, Wartung und Inspektion haben keinen „Überblick“ mehr – ein Einsatz öffnet im Bericht, Übergabe und Unterweisung in der Checkliste, die Wartung in den Prüfschritten. Stunden, Material, Aufgaben und Mängel stehen als Zähler im Kopf. Bei Inbetriebnahme, Meldertausch und Anlagenänderung heißt der Überblick „Angaben“ (`web/js/phasen.js`, `web/js/phasenteile.js`).
- **Knopf „Kunde“ in jedem Schritt:** Die kleine Übersicht der wichtigen Kundendaten (Objekt mit Anschrift, Hinweis zum Objekt, Ansprechpartner mit antippbarer Telefonnummer, Standort der Zentrale, Kunde mit Nummer) öffnet sich mit einem Tipp – auch in der Wartung ohne Auftrag (`web/js/auftrag.js`, `web/js/kunde.js`).
- **Stand der Arbeit überall gleich:** Marke „geplant · in Arbeit · pausiert · fertig gemeldet · abgeschlossen“ im Kopf des Auftrags, in der Auftragsliste und im Mein Bereich; die Auftragsliste filtert nach Stand und Techniker (`web/js/app.js`, `web/js/meinbereich.js`).
- **Auftragsblatt:** Die Übersicht des Auftrags beginnt mit dem Arbeitsauftrag – Zu tun, Grund, Achtung, Material, Geplant, Vor Ort (Telefon antippbar), Ort mit Knopf „Karte“, Notiz; leere Angaben erscheinen nicht. Darunter die Sammlung: alle Mängel, Notizen und Fotos des Auftrags mit ihrem Schritt (`web/js/auftragsblatt.js`).
- **Fertig melden:** Im Schritt „Abschluss“ führt ein Fenster durch die Prüfliste (offene Schritte, Aufgaben, Tage ohne Stunden, Nachweise, Unterschriften, Dokumentation). Erledigtes ist abgehakt, das Fenster hält am ersten offenen Punkt; „dorthin“ springt zur Stelle und zurück. Sind Punkte offen, ist ein Hinweis ans Büro Pflicht. Die Zurück-Taste schließt das Fenster (`web/js/fuehrung.js`, `web/js/abschlussauftrag.js`).
- **Büro schließt ab oder gibt zurück:** Mein Bereich zeigt ab Projektleiter „Fertig gemeldet“. „Zurückgeben“ verlangt einen Hinweis, der beim Techniker oben im Auftragsblatt steht; „Auftrag abschließen“ setzt den letzten Stand der Statusliste (`web/js/abschlussauftrag.js`, `web/js/meinliste.js`, `web/js/meinbereich.js`).
- **Dokumentation nach der Abnahme:** Ist die Abnahme abgeschlossen, fragt der Schritt „Dokumentation“, ob sie eine Revision braucht („bleibt wie zur Abnahme“ oder „neue Revision ist erstellt“).
- **Einsatz abschließen mit Nachweis auf Papier:** Unter den Unterschriften stehen die Haken „auf Papier unterschrieben“ (Techniker, Betreiber) und „unterschreibt später“ (nur Betreiber); ein Foto des Zettels lässt sich anhängen. Der Ausdruck zeigt dann eine leere Zeile mit „Unterschrift auf Papier“. Einstellungen › Vorgaben › „Nachweise üblicherweise: auf Papier“ belegt die Haken vor. Was vor dem Abschließen fehlt, steht als Liste am Knopf und bleibt stehen. In einer Revision bleibt die Unterschrift des Technikers am Gerät Pflicht (`web/js/einsatz.js`, `web/js/protokoll.js`, `web/js/vorgaben.js`).
- **„Heute“ im Mein Bereich:** Oben stehen die Termine von heute nach Uhrzeit und die laufenden Aufträge als Karten – Objekt, Ort mit „Karte“, Auftrag, Stand der Schritte, Knopf „Weiterarbeiten“ bzw. „Öffnen“ direkt in den richtigen Schritt. Neue Aufträge tragen „neu“, bis sie auf dem Gerät geöffnet wurden. Knopf „Wartung starten“ sucht die Anlage und beginnt die Wartung. Ein Termin öffnet das Auftragsblatt (`web/js/heute.js`, `web/js/meinbereich.js`).
- **Auftragsliste für Techniker:** ohne Verwaltungsknöpfe; ein Tipp auf die Zeile öffnet den Auftrag (`web/js/app.js`).
- **Telefon und E-Mail gleich beim Anlegen:** Die beiden freiwilligen Felder des Kunden stehen jetzt auch in „Neuer Kunde“ und in „Neue Anlage“ mit neuem Kunden (`web/js/app.js`).
- **Für Mitarbeitende am Code:** neue reine Module `web/js/kette.js` und `web/js/heute.js` mit `tests/kette_test.mjs`, `tests/heute_test.mjs`; neue Browsertests `browser_kette`, `browser_auftragsblatt`, `browser_fertigmelden`, `browser_papierweg`, `browser_heute`; Servertest `server_test_kette`. Schritte stehen je Eintrag in `sch_<id>` am Auftrag (`{ art, pos, vorgang?, anlage?, weg? }`), Meldung und Rückgabe in `gemeldet`, `zurueck`, `dokuRev`. Aufträge ohne Schritte funktionieren unverändert – ihre Kette wird abgeleitet.

### Kunden-, Objekt- und Anlagenübersicht übersichtlicher (Befunde Teil E vom 18.12.2026, Paket 1, Branch `feature/kunden-objekte-uebersicht`)
- **Suche der Übersicht findet mehr:** Ansprechpartner von Objekt und Kunde (Name, Funktion, Telefon – auch ohne Leerzeichen getippt –, E-Mail), Anschrift des Kunden, alle Kunden des Objekts (z. B. die Hausverwaltung), Hinweis zum Objekt, Standort und Typ der Zentrale (`web/js/stamm.js`, `web/js/app.js`).
- **Ausgeblendete Treffer mit einem Tipp:** Passt nur eine Anlage ohne Wartungsvertrag zur Suche, zeigt der Knopf „anzeigen“ sie; die Suche bleibt stehen (`web/js/app.js`).
- **Zurück landet an der alten Stelle:** „Zurück“ und „Vor“ stellen die Rollposition wieder her – in der Übersicht und auf allen anderen Seiten. Eine neu geöffnete Seite beginnt wie bisher oben (`web/js/bedienung.js`, `web/js/app.js`).
- **Kundenseite:** Objekte mit ihren Anlagen stehen oben, die Anschrift im Kopf. Jede Anlage steht nur noch einmal; der Wartungsvertrag steht als Marke an der Anlage („Vertrag“, „Vertrag bei …“, „ohne Wartungsvertrag“). Ein Objekt, an dem der Kunde nur Vertragskunde ist, erscheint mit „Vertragskunde“. Die Liste „Anlagen mit Wartungsvertrag“ entfällt (`web/js/kunde.js`).
- **Objektseite:** Der Hinweis zum Objekt (Zugang, Schlüssel) und die Fahrzone stehen jetzt oben – bisher nur an der Anlage. Reihenfolge: Ansprechpartner vor Ort, Anlagen mit Wartungsfeldern, Kunden; die Auswahl der TAB steht unten. Das Feld heißt „Hinweis zum Objekt (Zugang, Schlüssel, Ansprechzeiten)“ (`web/js/objekt.js`, `web/js/app.js`).
- **Verweise einheitlich:** Kunde, Objekt und Anlage sehen als Verweis überall gleich aus; der Objektname ist in der Übersicht und im Pfad der Anlage ein Verweis auf die Objektseite (`web/app.css`, `web/js/app.js`, `web/js/anlage.js`).

### Übersicht und Anlage am Handy (Befunde Teil E vom 18.12.2026, Paket 2, Branch `feature/anlagen-handy`)
- **Übersicht am Handy kompakt:** Eine Anlage ist eine Karte mit vier Zeilen – Kunde, Objekt und Ort, Anlage neben den Wartungsfeldern, Techniker mit Marken „2 Mängel“ und „1 Auftrag“. Statt einer passen mindestens vier Anlagen auf den Bildschirm. „Termin planen“ steht am Handy nicht mehr in der Karte, sondern in der Anlage (`web/app.css`, `web/js/app.js`).
- **Filter hinter einem Knopf:** Am Handy stehen Jahr, Techniker, Filter und Sortierung hinter „Filter“; der Knopf zeigt, wie viele gesetzt sind. Die Legende der Wartungsfelder steht hinter „?“. Am PC bleibt alles wie bisher (`web/js/app.js`, `web/app.css`).
- **Anlage › Übersicht mit „Vor Ort“:** Direkt unter den Kennzahlen steht die kleine Kundenübersicht – Objekt mit Anschrift und Fahrzone, Hinweis zum Objekt, Ansprechpartner mit antippbarer Telefonnummer (Hauptansprechpartner zuerst), Standort der Zentrale, Kunde. Ansprechpartner werden dort angelegt und bearbeitet und stehen nicht mehr zusätzlich in der Karte „Objekt“ (`web/js/anlage.js`, `web/js/kunde.js`).
- **Kennzahlen:** Neu „Offene Vorgänge“ (offene Aufträge und laufende Prüfungen) mit Verweis; am Handy stehen die Kennzahlen zweispaltig (`web/js/anlage.js`, `web/app.css`).

### Stand am Kunden (Befunde Teil E vom 18.12.2026, Paket 3, Branch `feature/anlagen-handy`)
- **Kundenseite zeigt den Stand:** Im Kopf stehen Objekte, Anlagen, offene Mängel, offene Aufträge und der nächste Termin. Darunter ein Abschnitt „Offene Aufträge“ (`web/js/kunde.js`).
- **Marken an jeder Anlage:** Auf Kunden- und Objektseite trägt jede Anlage ihre offenen Mängel und Aufträge als Marke mit Verweis (`web/js/kunde.js`).
- **Telefon und E-Mail am Kunden:** Zwei freiwillige Felder in „Kunde bearbeiten“; sie stehen antippbar im Kopf der Kundenseite, und die Suche der Übersicht findet sie (`web/js/app.js`, `web/js/kunde.js`, `web/js/stamm.js`).
- **„Kunde löschen“** steht nicht mehr neben „＋ Objekt / Anlage“, sondern unten bei den Stammdaten (`web/js/kunde.js`).

### Design „Papier“
- **Neue Darstellung:** Einstellungen › Darstellung › Design bietet zusätzlich ein Design mit Papierfarben, dunkle Hauptknöpfe, eckige Formen ohne Schatten, rote Linie unter der Kopfzeile, eigene dunkle Variante. Standard bleibt Mattrot; der Aufbau der Seiten ändert sich nicht, Zustandsfarben und aktive Schalter sehen aus wie bisher. Eine ausdrücklich gewählte Form (rund, eckig) hat Vorrang. (`web/app.css`, `web/js/einstellungen.js`, Test `tests/browser_design_papier.py`)

### Befunde zu Bedienbarkeit und Auftragsablauf (Branch `docs/bedienbarkeit-befunde`)
- Nur Dokumentation, am Programm ändert sich nichts: Befundlisten vom 18.12.2026 mit Verbesserungsvorschlägen (`docs/befunde/2026-12-18-bedienbarkeit.md`, `docs/befunde/2026-12-18-ablauf-auftraege.md`, `docs/befunde/2026-12-18-phasen.md`).
- Neue Vorgaben vom 18.12.2026: Wartungen in der Regel ohne Auftrag nach Vertrag; Nachweise auf Papier und wahlweise im Programm; Aufträge und Phasen legt das Büro an; Mängel, Notizen und Fotos sind im Auftrag über alle Schritte sichtbar; eine Wartung darf nach einem Hinweis auf die normativen Prüfpflichten auch mit offenen Punkten abgeschlossen werden; in Vorgängen und Prüfungen gibt es eine kleine, leicht erreichbare Übersicht über die wichtigen Kundendaten (`docs/VORGABEN.md`).
- Entwurf „Auftrag als Kette von Schritten, Stufe 1“, am 18.12.2026 freigegeben (`docs/superpowers/specs/2026-12-18-auftrag-als-kette-stufe1-design.md`).
- Teil E der Befunde: Kunden-, Objekt- und Anlagenübersicht, 17 Punkte mit Vorschlag in drei Paketen (`docs/befunde/2026-12-18-kunden-objekte-anlagen.md`).
- Teil D der Befunde zum Wartungsablauf und kurzer Entwurf für ein weiteres Design (`docs/`).

## Version 1.16.0 – Listen vom 15. und 16.12.2026

### Gerätekatalog: Schraner und VdS-Nummern (Recherche F5/F6 vom 16.12.2026, Branch `feature/katalog-schraner`)
- **Schraner-Feuerwehrperipherie vollständig:**
  - 53 Typen (Schlüsseldepots, Säulen, Freischaltelemente, FAT/FBF, Kombigeräte FEC/FZS/FKT, Signalleuchte FPG-SL) mit Artikelnummer.
  - VdS-Nr. belegt bei FSE-PZ, FSD-AD, SDS-ES2-FS und FBF 260.
  - Nur nach Herstellerangabe, mit Kennzeichen „unsicher“: FSD-S3 (G 102041), SDS-ES3 (G 104079), FSE-PZ-AP.
  - (`web/geraetetypen.json`)
- **Nebenfunde:**
  - Esser FAT nach DIN 14662 (G 205076, Typbezeichnung offen) und Kruse-Einsatzschlüsseldepot mit Einmalcode (G 126007) neu, beide „unsicher“.
  - Notifier FAT 4000 INSPIRE als abgekündigt vermerkt.
  - Schrack als Hersteller des Hekatron B5-EPI-FAT.
- Recherche-Ergebnis und Folgeauftrag für die übrigen Hersteller und die Melder: `docs/recherche/`.

### Blockschaltbild: Reihenfolge per Ziehen, mehrere Geräte (Lastenheft 16.12.2026, Schritt 5, D5, Branch `feature/blockschaltbild-reihe`)
- **Reihenfolge per Ziehen:** Ein Gerät auf einen anderen Platz seiner Gerätereihe ziehen ändert die Reihenfolge; es steht danach wieder automatisch. Auf freier Fläche abgelegt bekommt es wie bisher eine feste Position. Am Handy langer Druck (0,4 s); ▲/▼ und die Pfeiltasten bleiben (`web/js/blockschaltbild.js`, `web/js/bsbeditor.js`).
- **＋ Geräte:** Mehrere Geräte auf einmal anlegen, je Zeile Art, Typ, Anzahl und Name; „Anzahl 2“ legt „Name 1“ und „Name 2“ an.

### Zweiter Abschluss mit Protokoll als Dokument (Lastenheft 16.12.2026, Schritt 5.0, Branch `feature/revision-dokument`)
- **Wartung und Inspektion speichern kein eigenes Protokoll-HTML mehr:** Das Protokoll ist das Dokument „Prüf- und Wartungsprotokoll“ (`web/js/pruefung.js`).
- **Zwei Abschlüsse derselben Prüfung** (offline auf zwei Geräten) ergeben am Dokument einen neuen Stand „Revision R0n: zwei Abschlüsse zusammengeführt“ aus den zusammengeführten Daten. Die Unterschriften der früheren Fassung bleiben dort. Das gilt auch für das Inbetriebnahmeprotokoll. Zwei Geräte, die gleichzeitig neu erzeugen, schreiben denselben Stand (`web/js/revision.js`, `web/js/ibn.js`).
- „R01 ansehen“ öffnet bei solchen Prüfungen den früheren Stand des Dokuments.
- Der Server nimmt für Prüfungen ohne gespeichertes Protokoll das Erledigen von „Protokoll wird neu erstellt“ auch ohne HTML an (`server.py`, `lib/kopplung.py`, `web/js/speicher.js`).

### Import Hekatron DataCenter und Integral (Lastenheft 16.12.2026, Schritt 4, Branch `feature/import-datacenter`)
- **DataCenter › Daten › BMZ-Elemente** wird erkannt – als CSV, Text oder Excel. Spalten über ihren Namen, Melder mit Typ und Top-Adresse (Reihenfolge im Ring stimmt), Meldergruppen mit Text und Ring(en). „Info / Summe“ wird mit Hinweis abgewiesen (`web/js/datacenter.js`, `web/js/importe.js`).
- **Integral Analysis: Teilnehmerdaten (XML)** wird gelesen (Seriennummer, Artikelnummer, Software-Stand je Teilnehmer, `web/js/integralxml.js`).
- **Mehrere Dateien auf einmal:** Der Dialog „Melder importieren“ nimmt mehrere Dateien und führt sie über Zentrale, Ring und Top-Adresse zusammen; Widersprüche zeigt die Vorschau (`web/js/importzusammen.js`).
- **Steuerungen und Auslöser:** Auch Steuerungen ohne Ring (Hauptmelder, Ausgänge der Zentrale) kommen in den Steuergruppen-Vorschlag; „Hauptmelder“ wird als ÜE-Meldung vorgeschlagen. Extern, Eingänge, Alarmierungsbereiche und Verzögerungsebenen stehen danach in der Steuermatrix als Auslöser zur Auswahl – im Vorgang im Entwurf, nach dem Abschluss an der Anlage (`web/js/steuergruppen.js`, `web/js/steuermatrix.js`, `web/js/steuermatrixui.js`).
- **Geräte aus dem Import:** Zentralentyp, Bedienfelder, Feuerwehrperipherie (z. B. FAT) und Akkus mit Anzahl und Kapazität („2 × 44 Ah“); Treffer im Gerätekatalog setzen Hersteller, Typ und VdS-Nr., sonst „nicht im Katalog“ (`web/js/geraete.js`, `web/geraetetypen.json`, `web/js/ibnanlage.js`).
- **Hilfe:** Der Artikel „Import: Hekatron“ beschreibt den DataCenter-Export, die Teilnehmerdaten und den Import mehrerer Dateien (`web/wiki.json`).

### Steuergruppen und Steuermatrix (Lastenheft 16.12.2026, Schritt 3, Branch `feature/steuermatrix`)
- **Neue Steuermatrix aus Zuordnungen:** „＋ Zuordnung“ wählt Steuerungen und Auslöser: Meldegruppen und Bereiche als einzelne Felder, Alarmierungsbereich, Eingang, Extern, Störung, ÜE, Taste, Tag/Nacht oder Verzögerungsebene, dazu die Bedingung jeder Melder, 2-Melder oder 2-Gruppen und optional eine Verzögerung. Ansicht als Liste oder als Matrix (fester Kopf, 5er-Linien, Zelle öffnet die Zuordnung). Die Simulation zeigt, was bei wie vielen Meldern auslöst (`web/js/steuermatrix.js`, `web/js/steuermatrixui.js`).
- **Bearbeiten im Vorgang:** Inbetriebnahme und Anlagenänderung bearbeiten die Steuermatrix im Entwurf; der Abschluss übernimmt sie. An der Anlage gibt es nur Ansicht und Simulation (`web/js/ibnanlage.js`, `web/js/anlage.js`).
- **Alte Klick-Matrix** erscheint grau als „aus alter Matrix“; „übernehmen“ legt daraus Zuordnungen an. UND sowie „k aus n“ stehen dann als Bemerkung.
- **Dokument Steuermatrix:** Spalte „Auslösung durch“ aus den Zuordnungen, neue Spalte „Bedingung“ (`web/js/dokument.js`).
- **Steuergruppen als Karten** in Anlagentechnik: Name, Art und Anzahl, „ausgelöst durch“, Anschluss und Kontakt, Orte eingeklappt, Stand der funktionalen Kette. Am Kartenfuß: Bearbeiten, Steuermatrix, Löschen.
- **Steuergruppen in der Prüfung:** je Gruppe eine Zeile mit Ergebnis-Combobox für alle Einheiten; ⌄ klappt Einheiten und Bemerkung auf. „Alle offenen Gruppen i. O.“ steht oben, die funktionale Kette am Listenende (`web/js/pruefung.js`).
- **Übertragungseinrichtung:** Im Geräte-Dialog einer ÜE gibt es den Block „Übertragene Meldungen“ (Brand/Feuer, Störung, Abschaltung/Revision, Sabotage, ＋ Meldung). Jede Meldung wird eine Steuerung „ÜE …: Meldung“; „Brand“ bekommt die Zuordnung „alle Meldegruppen, jeder Melder“. Entfernen fragt nach, Zusammenführen mehrerer ÜE-Steuerungen ist möglich. Der Import schlägt erkannte ÜE-Meldungen vor, die ÜE wird per Auswahl zugeordnet (`web/js/steuergruppen.js`, `web/js/sgkarte.js`).
- **Steuergruppen-Vorschlag** aus dem Import funktioniert auch im Vorgang „Anlagenänderung“.

### Dokumente, Unterschrift, Prüfergebnisse (Lastenheft 16.12.2026, Schritt 2, Branch `feature/dokumente-unterschrift`)
- **Fertigstellen versiegelt:** Fertigstellen setzt ein Siegel über den Inhalt und legt das PDF an der Anlage ab. Danach unterschreibt jede vorgesehene Rolle einzeln, auch später und auf einem anderen Gerät („nachholen“); nach jeder Unterschrift ersetzt ein neues PDF das vorige. Protokolle fragen beim Fertigstellen nach der Unterschrift, Verzeichnisse, Steuermatrix, Blockschaltbild und Pläne nicht (`web/js/dokumenteditor.js`, `web/js/signatur.js`, `server.py`).
- **Ändern eines fertigen Dokuments:** „Ändern …“ bietet „Revision anlegen“ (neuer Stand, die unterschriebene Fassung bleibt) oder – mit Recht „Siegel aufheben“ – „Ändern, Unterschriften werden ungültig“. Der Server lehnt Änderungen am versiegelten Inhalt ohne dieses Recht und Unterschriften zu einem anderen Stand ab (`server.py`).
- **Dokument-Rechte** je Benutzer in der Rechteverwaltung: bearbeiten, als Errichter unterschreiben, Kunden unterschreiben lassen, Siegel aufheben, löschen; Vorgabe nach Rolle (`web/js/einstellungen.js`, `web/js/fach.js`).
- **Editor-Kopf in einer Zeile:** Zurück · Titel · Stand · Stammdaten · Vorschau · Fertigstellen · ⋯ (Ausdruck ohne Unterschrift, PDF, Neuer Stand, Löschen).
- **Stammdaten im Dokument:** Popup mit den Feldern, die im Dokument vorkommen; je Feld „nur in diesem Dokument“ oder „auch in den Stammdaten“. Nur hier geänderte Werte sind beim nächsten Dokument wählbar (`web/js/dokkopf.js`).
- **Unterschrift am Handy quer:** Die Zeichenfläche liegt über der langen Seite (Querformat-Sperre oder gedrehter Dialog), die Striche werden richtig zurückgerechnet (`web/js/kern.js`, `web/app.css`).
- **Inbetriebnahme ohne gesondertes Abschlussprotokoll:** Das Protokoll ist das Dokument „Inbetriebnahmeprotokoll“. Der Abschluss fragt „jetzt anfertigen?“ bzw. „fertigstellen und unterschreiben?“ oder schließt mit „Später“ ab; die Abschlussseite verlinkt das Dokument. Zwei offline angelegte Protokolle werden zu einem neuen Stand. Das Dokument nennt jetzt auch offene Melder und STIPA-Werte (`web/js/ibn.js`, `web/js/dokument.js`).
- **Abnahme & Aufschaltung** steht als Karte oben auf der IBN-Übersicht („n von m erledigt“, direkt abhakbar, „Liste drucken“) und nicht mehr im Protokoll (`web/js/phasenteile.js`).
- **Wartungs-/Inspektionsprotokoll als Dokument** „Prüf- und Wartungsprotokoll“: beim Abschluss versiegelt, PDF an der Anlage, Unterschriftsfrage; Storno und Revision legen einen neuen Stand an (`web/js/pruefung.js`, `web/js/protokoll.js`). Das bisherige Protokoll an der Prüfung bleibt bis Schritt 5 zusätzlich erhalten.
- **Prüfergebnisse:** Eingabe mit Vorschlägen (Combobox) im Melder-Menü, freie Texte werden beim Abschluss geklärt; eigene Ergebnisliste unter Vorgaben (`web/js/pruefergebnis.js`, `web/js/kern.js`, `web/js/vorgaben.js`).
- **Reihenfolge der Melderprüfung:** Klickfolge an den Meldern, Abgleich mit dem Ereignisspeicher, Bestätigen von Hand (`web/js/reihenfolge.js`, `web/js/pruefung.js`).
- **Verzeichnisse:** Angaben oben, Vorschau darunter in voller Breite (keine waagerechte Rollleiste bei 1280 px); Zeilen aller Tabellen ziehen (am Handy lange drücken), ▲/▼, nach Spalte sortieren (auf, ab, Original); die Handreihenfolge bleibt beim Neueinlesen auf Wunsch erhalten.

### Nur noch die Auftragsansicht (Lastenheft 16.12.2026, Schritt 1b, Branch `feature/auftrag-einheitlich`)
- **Bericht, Zeiten, Material und Aufgaben gehören dem Auftrag:** Der Auftrag hat die Reiter Übersicht · Bericht · Zeiten · Material · Aufgaben · Phasen · Dokumente · Pläne · Termine. Jeder Eintrag zeigt seine Phase (Spalte), die Liste lässt sich nach Phase filtern, beim Erfassen ist die Phase wählbar. „Gesamt“ ist darin aufgegangen (`web/js/auftrag.js`, `web/js/auftragsbuch.js`, `web/js/phasenteile.js`, `web/js/auftragsammlung.js`).
- **Phasen** führen nur noch ihre fachlichen Abschnitte; Zeiten, Material und Aufgaben einer Phase öffnen den Abschnitt des Auftrags, gefiltert auf die Phase (`web/js/phasen.js`).
- **Zeiten vor Ort** merken sich die Phase, in der begonnen wurde; Pausieren und Bearbeiten behalten sie (`web/js/vorort.js`, `web/js/vorortui.js`, `server.py`).
- **Bericht des Auftrags:** eigene Einträge (Datum, Techniker, Text, optional Phase) und die Einsatzberichte der Phasen, chronologisch.
- **Errichtung / Montage** lässt sich nicht mehr anlegen; vorhandene heißen „Errichtung (alt)“ und bleiben lesbar (`web/js/einsatz.js`, `web/js/anlage.js`, `web/js/app.js`).
- **Weitere Phase aus einer Phase:** „＋ Phase“ im Phasenkopf legt Unterweisung, Übergabe, Abnahme, SV-Begleitung oder Instandsetzung im selben Auftrag an.
- **Links:** Mein Bereich, Anlage › Prüfungen und Einsätze öffnen die Auftragsansicht; alte Adressen (`#/einsatz/…`, `#/ibn/…`, `#/pruefung/…`) leiten dorthin. Ältere Vorgänge ohne Auftrag erscheinen im Rahmen „Vorgang ohne Auftrag“; Öffnen schreibt nichts (`web/js/app.js`, `web/js/meinbereich.js`).
- **Vorgänge › Aufträge:** Phasen je Auftrag aufklappbar; Reiter „Errichtung“ entfällt.

### Bedienung und Anlagenänderung (Lastenheft 16.12.2026, Schritt 1, Branch `fix/bedienung-16-12`)
Grundlage: `docs/superpowers/specs/2026-12-16-lastenheft-16-12-design.md`.
- **Kein Springen:** Speichern, Verschieben oder Bearbeiten zeichnet die Seite an Ort und Stelle neu – Rollposition, offene Abschnitte und Fokus bleiben (`web/js/kern.js`, `web/js/app.js`, `web/app.css`).
- **Enter im Dialog:** Enter bestätigt den Dialog (OK), auch wenn der erste Knopf „Löschen“ ist. Bei Lösch-, Storno- und Verwerfen-Fragen steht der Fokus auf „Abbrechen“ und Enter löst nichts aus (`web/js/kern.js`, `web/js/bedienung.js`).
- **Zeile anklicken:** Ein Klick auf eine Listenzeile (oder Enter) öffnet den Eintrag wie der Knopf daneben (`web/js/app.js`).
- **Anlagentechnik nur über einen Vorgang:** Geräte, Netzteile, Steuergruppen und Ringe sind außerhalb eines Vorgangs schreibgeschützt. „Anlage ändern …“ legt einen neuen Vorgang **Anlagenänderung** an (Reiter Übersicht, Anlage, Abschluss; ohne Protokoll). Administratoren können ausnahmsweise „Ohne Vorgang ändern“; das wird an der Anlage vermerkt. Im Vorgang lassen sich auch Bestandseinträge ändern oder entfernen (`web/js/anlage.js`, `web/js/ibn.js`, `web/js/ibnanlage.js`, `web/js/phasen.js`, `web/js/fach.js`).
- **Interne Auftragsnummer:** Jeder Vorgang (Wartung, Inbetriebnahme, Anlagenänderung, Einsatz vor Ort) ohne Auftrag bekommt einen internen Auftrag (Jahr, Kalenderwoche, Gerät, laufende Nummer). Ein später angelegter echter Auftrag kann ihn übernehmen („Internen Auftrag zuordnen“) (`web/js/internauftrag.js`, `web/js/vorgangauftrag.js`).
- **Interner Auftrag fertig:** Ist der letzte Vorgang eines internen Auftrags abgeschlossen oder abgebrochen, ist der interne Auftrag fertig und offene Zeiten vor Ort sind beendet; ein Abbruch führt zurück zur Anlage. Übergabe-, Unterweisungs- und Abnahmedaten für Dokumente kommen bei internem Auftrag wie bisher aus den Vorgängen der Anlage (`web/js/vorortui.js`, `web/js/fach.js`, `web/js/dokumenteditor.js`, `web/js/ibn.js`, `web/js/pruefung.js`, `web/js/einsatz.js`).
- **Melder-Matrix im Auftrag:** Das Kontextmenü (Rechtsklick, Menütaste) der Melder-Matrix funktioniert auch, wenn Wartung oder Inbetriebnahme als Phase eines Auftrags offen sind (`web/js/matrixmenue.js`).
- **Ringe:** Die Anlage zeigt die Ringe unter „Ringe“ nur zum Lesen; geändert wird im Vorgang, übernommen beim Abschluss, mit Gegenüberstellung bei Abweichung (`web/js/ringabgleich.js`, `web/js/ibn.js`). Mehrere Teilnehmer auf einmal stapeln („Ausgewählte stapeln“) (`web/js/bsbeditor.js`, `web/js/blockschaltbild.js`). Zusatzinfos aus Hekatron-, Hertek- und Esser-Exporten bleiben am Teilnehmer erhalten (ⓘ) (`web/js/importe.js`).
- **Überbrückungszeit:** Netzteil-Dialog rechnet live; ohne Alarmstrom heißt es überall „nicht berechenbar“ statt einer falschen Zahl (`web/js/fach.js`, `web/js/anlage.js`).
- **Inbetriebnahme ohne Zentrale:** Fehlt die Zentrale, wird sie zu Beginn mit Hersteller, Typ und Bestandteilen erfasst (`web/js/ibn.js`).
- **Geräteliste:** Gegliedert in Abschnitte (Zentrale, Bedienteile, Melder, Steuerungen, Netzteile, Peripherie, Übertragung, Sonstige) mit Leerzeile dazwischen (`web/js/geraete.js`).
- **Kundenimport:** Spalten von Datei und Bestand stehen gleich breit (G1); eine Zusammenführung in der Vorschau übernimmt den vorhandenen Kunden statt einen Doppelten anzulegen (G2); ein Kundenwechsel am selben Standort wird erkannt bzw. als Klärungsfall gefragt (G3); im Klärungsfall „Alle aus Datei“/„Alle aus Bestand“ (G4) (`web/js/kundenplan.js`, `web/js/importaenderungen.js`, `web/js/klaerung.js`, `web/js/klaerungsansicht.js`, `web/js/importansicht.js`).
- **Fahrzone:** Die Zone kommt aus Zeile, Auftrag, Objekt oder Kunde; der Auftrag zeigt, woher, und kann sie vom Objekt übernehmen (`web/js/buchung.js`, `web/js/auftragsbuch.js`, `web/js/auftrag.js`).

### Tests stabil, Tastatur (Paket K4, Branch `fix/tests-stabil`)
- **Blockschaltbild mit der Tastatur:** Nur das gewählte Gerät liegt in der Tab-Reihenfolge. **Strg + Pfeiltasten** (oder Alt + Pfeiltasten) wechseln zum nächsten Gerät in Pfeilrichtung, Tab verlässt die Zeichnung (`web/js/bsbeditor.js`, `web/js/blockschaltbild.js`; Tastenhilfe in `web/js/bedienung.js`, `web/wiki.json`, `LIES MICH.txt`).
- **Planstände:** Zwei in derselben Sekunde abgelegte Planstände stehen immer in derselben Reihenfolge, neuere Revision zuerst (`web/js/plaene.js`, `web/js/planeditor.js`).
- **Übernahme einer Fremddatenbank:** Gewählte Datei, Passwort und Ergebnis der Probe bleiben erhalten, wenn ein Abgleich die Seite neu zeichnet; vorher war das Dateifeld danach leer und „Prüfen“ tat nichts (`web/js/einstellungen.js`).
- **Melder-Matrix:** Zeichnet ein Abgleich die Matrix neu, während man sie mit der Maus zieht, läuft das Ziehen weiter, statt stehen zu bleiben (`web/js/meldermatrix.js`).
- **Tests:** Feste Wartezeiten in `browser_liste1312`/`1412` sind durch `ruhe()` ersetzt; sie wartet auf ruhenden Abgleich, geladene Bilder und eine stille Seite (`tests/ibn_helfer.py`). `browser_liste1212` und `browser_v13` laufen auch unter Last stabil.

### Import und Wiki – Nachträge (Paket K3, Branch `fix/import-nachtrag`)
- **Tabulator-Dateien:** Zeilen vor der Kopfzeile (Titel, Exportdatum) bleiben unverändert; die Vorschau nennt das Format „… (Tabulator)“ (`web/js/importe.js`).
- **Nicht erkannte Datei:** Ein einzelnes allgemeines Wort wie „Knoten“ oder „Integral“ reicht nicht mehr, um einen Hersteller zu nennen – erst zusammen mit einem Fachbegriff des Exports (z. B. „Loop“, „Teilnehmer“, „Integral Analysis“). Sonst erscheint der allgemeine Hinweis.
- **Anleitungsfenster:** Ein Verweis auf einen Artikel, den es in diesem Wiki nicht gibt, zeigt einen Hinweis; Fenster und Import-Dialog bleiben offen (`web/js/wiki.js`). Der Überblick „Anlagendaten importieren“ erklärt das Fenster; der Artikel „Tabellen und Word-Verzeichnisse“ hat Quellen (`web/wiki.json`).
- **Ringnamen:** Zwei Zentralen, deren Namen sich nur durch Sonderzeichen unterscheiden („1-A“/„1A“), heißen in der Inbetriebnahme so wie in der Anlagentechnik (`web/js/blockschaltbild.js`, `web/js/bsbeditor.js`).
- **Netzteil-Dialog:** „Typ suchen“ wie im Geräte-Dialog – die Typliste folgt dem Suchtext, auch ohne Hersteller (`web/js/anlage.js`, `web/js/ibnanlage.js`).

### Abgleich je Eintrag (Paket K2, Branch `fix/abgleich-je-eintrag`)
- **Netzteile je Eintrag:** Ändern zwei Geräte verschiedene Netzteile derselben Anlage, bleiben beide Änderungen erhalten; nur beim selben Netzteil entsteht ein Konflikt (`lib/listen.py`, `web/js/speicher.js`).
- **Konflikte bei Steuergruppen und Netzteilen:** Die Konfliktzeile enthält nur die eine abweichende Steuergruppe bzw. das eine Netzteil; „Verworfenen übernehmen“ setzt nur sie ein, statt die ganze Liste zu ersetzen (`server.py`, `web/js/abschluss.js`). Ältere Konfliktzeilen funktionieren wie bisher.
- **Blockschaltbild:** Feste Positionen werden je Gerät abgeglichen – verschieben zwei Geräte verschiedene Geräte im selben Blockschaltbild, bleiben beide Positionen erhalten (`web/js/blockschaltbild.js`, `web/js/bsbeditor.js`). Bei gehaltener Pfeiltaste werden die Blätter gesammelt gespeichert.
- **Nicht mehr sichtbare Anlage:** Ändert jemand ohne Verbindung etwas an einer Anlage, die ihm inzwischen nicht mehr zugewiesen ist (oder die gelöscht wurde), geht die Änderung nicht verloren: sie steht unter Einstellungen › Konflikte für Projektleiter (`server.py`).

### Zweiter Abschluss – Nachträge (Paket K1, Branch `fix/revision-nachtrag`)
Grundlage: zurückgestellte Punkte aus Paket P4 (`docs/superpowers/specs/2026-12-17-zurueckgestellte-korrekturen-design.md`).
- **„Erneut prüfen“ bleibt:** Verlangt eine Seite bei einem Melder „erneut prüfen“, gilt es nach dem Zusammenführen weiter (`lib/revision2.py`, `web/js/abschluss.js`).
- **Checkliste:** Punkte werden je Punkt zusammengeführt; bei Abweichung gilt der Wert des zweiten Geräts, der andere steht unter Einstellungen › Konflikte. Eine festgeschriebene Checkliste bleibt festgeschrieben.
- **Andere Unterschrift, gleiche Ergebnisse:** keine Revision mehr, aber die abweichende Unterschrift steht als Konflikt „zweiter Abschluss“ (`server.py`).
- **Kein stiller Verlust bei verlorener Antwort:** Ein erneut gesendeter Abschluss gilt nur noch als Wiederholung, wenn seine Unterschrift schon zu einer früheren, zusammengeführten Fassung gehört.
- **Storniert:** Ein storniertes Protokoll wird nach einem zweiten Abschluss nicht mehr neu erzeugt.
- **Protokoll gleich nach dem Abgleich neu erzeugt:** Ein Gerät mit Schreibrecht erzeugt das Protokoll nach dem Abgleich, ohne dass jemand die Ansicht öffnet (`web/js/revision.js`).
- **Hinweis auch später:** Führt erst der Server den Abschluss zusammen (gekoppeltes Gerät, Abgleichsdatei), erscheint „… als Revision R0n zusammengeführt“ beim nächsten Abgleich (`web/js/speicher.js`, `revision.js`).
- **Gekoppeltes Gerät:** Nach der Weitergabe an den Server sind die am Gerät abgelegten Konflikte „zweiter Abschluss“ erledigt – sie stehen am Server (`lib/kopplung.py`).
- **Einstellungen › Konflikte:** Die Spalte „Feld“ zeigt lesbare Namen („Meldegruppe 1“ statt „m_1“) (`web/js/einstellungen.js`).

### Aufgeräumt (nur Repository, Branch `docs/aufraeumen`)
- Erledigte Entwürfe und Pläne vom 05.–14.12.2026 aus `docs/superpowers/` entfernt (im Git-Verlauf erhalten); behalten: Entwurf und Plan vom 15.12. (Lager noch offen), Lastenheft Lagerverwaltung, Katalog-Streichliste. `docs/TODO.md` gekürzt (ältere erledigte Einträge stehen hier in `AENDERUNGEN.md`). Am Programm ändert sich nichts.

### Blockschaltbild: Geräte frei verschieben (Paket P5, Branch `feature/blockschaltbild-frei`)
- **Ziehen:** Geräte im Blockschaltbild-Editor lassen sich mit der Maus an eine feste Stelle ziehen (ein Schatten zeigt den Rasterpunkt); am Handy und Tablet nach 0,4 s langem Druck (`web/js/bsbeditor.js`, `web/js/blockschaltbild.js`, `web/app.css`). Ziehen auf freier Fläche verschiebt weiter den Ausschnitt.
- **Tastatur:** Pfeil ±15, Umschalt+Pfeil ±75, Pos1 = wieder automatisch, Enter/Leertaste = Menü (`web/js/bsbeditor.js`; Hilfe in `web/js/bedienung.js`, `web/wiki.json`, `LIES MICH.txt`).
- **Gerätedialog:** neu „Automatisch setzen“ und „Auf Blatt …“ (`web/js/bsbeditor.js`).
- **„Alle automatisch“** hebt alle festen Positionen des Blatts auf, nach Rückfrage.
- **Positionen bleiben** beim Neu-Einlesen der Ringe und im neuen Stand erhalten (`web/js/blockschaltbild.js`).
- **Warnung „⚠ Überschneidung“**, wenn ein Gerät auf Leitungen liegt – unter der Zeichnung mit dem Weg zurück, als Marke in der Zoomleiste.

### Zweiter Abschluss wird Revision (Paket P4, Branch `feature/abschluss-revision`)
Grundlage: Auftrag vom 15.12.2026 (Entscheidung B2, Festlegungen 2–4 der Spec `docs/superpowers/specs/2026-12-15-offene-punkte-lager-design.md`), Plan `docs/superpowers/plans/2026-12-15-offene-punkte-lager-plan.md`.
- **Zwei Geräte schließen offline dieselbe Prüfung oder denselben Einsatz ab:** Der zweite Abschluss geht nicht mehr verloren und wird auch nicht abgewiesen, sondern am Server eine **Revision R0n** („Zusammenführung zweier Abschlüsse“, ersetzt die Fassung davor). Melderergebnisse beider Geräte werden je Melder zusammengeführt (bei gleichem Melder gilt das spätere Ergebnis), Mängel, Tage und Techniker vereinigt (`server.py`, `lib/revision2.py`, `web/js/abschluss.js`).
- **Hinweis am Gerät:** Nach dem Abgleich meldet ein Toast: „Die Prüfung war auf einem anderen Gerät schon abgeschlossen. Deine Ergebnisse sind als Revision R02 zusammengeführt.“ – beim Einsatz: „Der Einsatz war …“ (`web/js/speicher.js`).
- **„Revision R0n wird gerade erstellt“:** Bis das Protokoll aus den zusammengeführten Daten neu erzeugt ist, zeigt die Ansicht diesen Hinweis; Drucken/PDF und E-Mail sind gesperrt (`web/js/revision.js`, `pruefung.js`, `einsatz.js`, `ibn.js`; Server: Mailversand mit Bezug auf so einen Datensatz antwortet 409).
- **Protokoll wird automatisch neu erzeugt:** Öffnet ein Benutzer mit Schreibrecht die Ansicht, entsteht das Protokoll neu (`protokollNeuErzeugen`); die Fassung davor bleibt als „R01 ansehen“ erhalten. Schlägt die Erzeugung fehl, gibt es keinen Dialog; ein späteres Öffnen versucht es erneut. Die Prüfkette trägt den Vermerk „zusammengeführt“.
- **Konflikte „zweiter Abschluss“ übernehmen:** Abweichende Melder erscheinen in Einstellungen › Konflikte. „Verworfenen übernehmen“ beginnt an einem abgeschlossenen Protokoll eine normale Revision („Protokoll bearbeiten“) mit dem Teilwert vorbelegt; der Dialog nennt das Feld lesbar („Meldegruppe 1“ statt „m_1“, `feldLesbar`). **Der Konflikt gilt erst als erledigt, wenn die Revision abgeschlossen ist;** verwirft man die Bearbeitung, bleibt er offen (`web/js/einstellungen.js`, `revision.js`, `speicher.js`).
- **Doppelte Mängel:** Derselbe Mangel aus beiden Abschlüssen wird nicht doppelt offen geführt; der zweite bekommt den Status „erledigt (doppelt)“ und bleibt sichtbar (nicht gelöscht).
- **Inbetriebnahme:** Anlagendaten (Gruppen, Netzteile) laufen weiter über den Abgleich je Feld; die Revision erhält nur den Vermerk „Anlagendaten aus zwei Abschlüssen – bitte prüfen“.
- **Gekoppeltes Gerät (Laptop, App):** erkennt den zweiten Abschluss selbst, sendet ihn mit den vorigen Feldern und kennzeichnet ihn; eine Wiederholung ohne Neues schreibt nichts und löst keinen 409 aus (`lib/kopplung.py`, `geraet.py`).
- **Berechtigung:** Der zweite Abschluss ändert ein abgeschlossenes Protokoll wie eine Revision und braucht deshalb neben der Tätigkeit der Prüf- bzw. Einsatzart auch das Recht „Revision“; ohne es wird er abgewiesen und die Ergebnisse stehen in Einstellungen › Konflikte. Das Kennzeichen „zweiter Abschluss“ nimmt der Server nur von gekoppelten Geräten an (`server.py`).
- **Unterschriften aus Konflikten werden nicht übernommen:** An einem abgeschlossenen Protokoll übernimmt „Verworfenen übernehmen“ keine Unterschriften (Hinweis „Unterschriften werden nicht übernommen – zum Abschluss neu unterschreiben“, der Konflikt lässt sich erledigen). Der Server merkt sich die vom zweiten Abschluss ersetzten Unterschriften (`sig_frueher`); sie gelten in einer späteren Revision nicht als neue Unterschrift (`server.py`, `web/js/einstellungen.js`, `revision.js`, `abschluss.js`).
- **Kleinigkeiten:** Das neu erzeugte Protokoll nimmt der Server nur an, wenn das Gerät den Stand nach dem zweiten Abschluss kannte; ein weiterer Abschluss vor der Neuerzeugung legt die vorige Fassung als „nicht erzeugt“ ab statt mit dem Protokoll der Fassung davor. „Verworfenen übernehmen“ erzeugt ein noch ausstehendes Protokoll gleich selbst. Ein übernommener Konflikt gilt erst als erledigt, wenn sein Wert nach dem Abschluss der Revision im Protokoll steht. Das IBN-Protokoll zeigt doppelte Mängel nicht zweimal. „Erledigt (doppelt)“ setzt ein Benutzer nur mit dem Recht „Mängel abstellen“. Die Wiederholung des ersten Abschlusses erzeugt keine weitere Revision. Am gekoppelten Gerät erscheint kein „Nicht übernommen“, wenn das Protokoll schon anderswo neu erzeugt wurde (`server.py`, `lib/kopplung.py`, `web/js/protokoll.js`, `revision.js`).
- **Browsertest:** `tests/browser_abschluss.py` (drei Sitzungen, Konflikt, Verwerfen, Abschluss der Revision); `tests/abschluss_test.mjs`, `tests/revision2_test.py`, `tests/server_test_abschluss.py`.
- **Bekannte Grenzen:** Die Neuerzeugung läuft nur beim Öffnen der Ansicht; gleiche Werte mit anderer Unterschrift werden verworfen; ein Konflikt, dessen Revision ohne Verbindung abgeschlossen wurde, wird erst beim nächsten Abgleich erledigt; an einem gekoppelten Gerät erscheint ein Konflikt doppelt (Gerät und Server).

### Import-Anleitungen im Wiki (Paket P3, Branch `docs/wiki-import`)
Grundlage: Auftrag vom 15.12.2026, Plan `docs/superpowers/plans/2026-12-15-offene-punkte-lager-plan.md`.
- **Sieben neue Wiki-Artikel** unter Wiki › Bedienung des Servicebuchs: „Anlagendaten importieren – Überblick“ sowie je ein Artikel für Esser (tools 8000), Hekatron (Integral, IAC), Hertek (Penta), Notifier NF-Zentralen (NF5000-PK), Notifier INSPIRE und Tabellen/Word-Verzeichnisse. Jeder Herstellerartikel erklärt „So bekommst du die Datei“, „Was das Servicebuch daraus liest“ und „Häufige Fehler“; Export-Schritte, die aus der Anleitung eines Drittanbieters stammen (z. B. 7systems/BMAcloud), sind so gekennzeichnet und mit der eigenen Softwareversion zu prüfen; nicht öffentlich beschriebene Menüs werden nicht erfunden, sondern auf das Handbuch des Herstellers verwiesen; Quellen sind angegeben (`web/wiki.json`, Ausgabe 2026-12-16.1; Test `tests/wiki_test.mjs`).
- **„? Anleitung“ in den Import-Dialogen** (Melder importieren in Anlagentechnik und Inbetriebnahme, Ereignisspeicher, Kundenliste): Der Link wählt den Artikel passend zum Hersteller der Anlage (Securiton und Schrack unter Hekatron; unbekannt → Überblick) und öffnet ihn als Fenster über dem Dialog – der Import-Dialog bleibt offen, „Schließen“ oder Escape führt zurück; Verweise auf andere Artikel wechseln im Fenster. Das geht auch ohne Verbindung und am Handy (in der Android-App öffnet sich kein neuer Tab mehr, in dem der Dialog verloren ginge). Mittelklick öffnet den Artikel wie bisher im Wiki (`web/js/wiki.js`: `anleitungLink`, `anleitungPopup`; Zuordnung in `web/js/anleitung.js` mit Test `tests/anleitung_test.mjs`; `web/js/importe.js`, `kundenimport.js`, `web/app.css`, `web/sw.js`; Test `tests/browser_import_anleitung.py`).
- **Tolerantere Erkennung:** Hekatron-Teilnehmerdaten und Hertek-Exporte werden auch mit Tabulator statt Semikolon erkannt (z. B. als `.txt` gespeichert oder aus Excel eingefügt); die Kopfzeile darf weiter unten stehen (`web/js/importe.js`: `hvTab`, `melderAusText`).
- **Nicht erkannte Datei:** Statt nur „Format nicht erkannt“ nennt die Meldung den erwarteten Export (anhand von Spuren in Dateiname und Inhalt, sonst eine Kurzliste aller Exporte) und verweist auf Wiki › Anlagendaten importieren – im Dialog (`web/js/importe.js`: `importHinweis`) und in den Meldungen des Servers (`lib/importe.py`).
- **Ereignisspeicher:** Die Access-Datenbank (`.mdb`) lässt sich im Dialog wählen; statt einer Fehlauswertung meldet das Programm, dass sie Melder und keine Ereignisse enthält und unter „Melder importieren“ gehört (auch offline). Die Kundenliste nimmt auch `.txt` an (`web/js/importe.js`, `web/js/kundenimport.js`; Tests `tests/leser_test.mjs`, `tests/browser_import_hilfe.py`, `tests/importe_inspire_test.py`).
- **Berichtigt:** Zwei Sätze aus den Paketen E/P2 weiter unten widersprachen dem Programm: Der Esser-Melderservice (CSV) kann Signalgeber-Vorschläge liefern; Eingänge von Notifier NF und INSPIRE werden gelesen, aber nicht vorgeschlagen.

### Steuergruppen: Import und Anlage gegenüberstellen (Paket P2, Branch `feature/steuergruppen-abgleich`)
Grundlage: Auftrag vom 15.12.2026 („Importierte Daten überschreiben nichts, was der Benutzer von Hand angelegt hat“), Plan `docs/superpowers/plans/2026-12-15-offene-punkte-lager-plan.md`.
- **Importe ändern oder löschen nie vorhandene Steuergruppen.** Ein Import legt nur einen Vorschlag ab, der jetzt deinen vorhandenen Gruppen gegenübergestellt wird (`web/js/steuergruppen.js`, `ibnanlage.js`, `anlage.js`).
- **Neue Karte „Steuergruppen: Import und Anlage“** in der Inbetriebnahme und in Anlagentechnik › Steuergruppen (gemeinsam in `web/js/sgkarte.js`): Links die Gruppen aus dem Import, rechts die vorhandenen; je Gruppe „zu bestehender Gruppe“, „neu anlegen“ oder „ignorieren“. Vorbelegt wird nach gleichen Mitgliedern, danach nach Namensähnlichkeit; allgemeine Wörter wie „Steuerung“ zählen nicht, Gruppen auf verschiedenen Geschossen passen nie zusammen. Der Block „nur an der Anlage“ bleibt unberührt.
- **„Übernehmen“** (vorher „Freigeben“) fügt der bestehenden Gruppe nur Mitglieder hinzu, auf Wunsch (Haken) auch Anzahl und Orte; Ihre Texte ändert es nie. Ohne Schreibrecht zeigt die Anlagentechnik den Hinweis „Offener Steuergruppen-Vorschlag aus dem Import – Übernehmen nur mit Schreibrecht“.
- **Inbetriebnahme:** Die Steuergruppen der Anlage werden beim Abschluss ergänzt; wurde eine Gruppe inzwischen gelöscht, nennt der Abschluss das (`web/js/ibnanlage.js`, `steuergruppen.js`).
- **Abgleich je Steuergruppe** (`server.py`, `web/js/speicher.js`): Die Steuergruppen einer Anlage werden je Gruppe dreifach abgeglichen; gelöscht bleibt gelöscht, eine Änderung von Ihnen bleibt erhalten und bekommt einen Konflikthinweis; gekoppelte Geräte eingeschlossen.
- **Bekannte Grenzen:** Konfliktzeilen enthalten noch die ganze Liste; die Anlagentechnik schlägt nur Gruppen vor, keine Geräte; einen offenen Vorschlag bearbeitet jeweils nur ein Gerät.

### Korrekturen vom 15.12.2026 (Paket P1, Branch `fix/offene-punkte-15-12`)
Grundlage: Auftrag vom 15.12.2026, Plan `docs/superpowers/plans/2026-12-15-offene-punkte-lager-plan.md`.

**Verhalten, das sich ändert**
- **Gelöschte Datensätze werden nur ausdrücklich wiederhergestellt.** Eine Änderung an einem am Server gelöschten Datensatz belebt ihn nicht mehr (auch nicht über die Abgleichsdatei oder ein gekoppeltes Gerät): Der Server antwortet mit 409 und legt die Felder unter Einstellungen › Konflikte ab. Dort gibt es für solche Zeilen „Eintrag wiederherstellen“ (nur mit Löschrecht der Art; sonst 403). Importe beleben ebenfalls nichts mehr, sondern melden „… gelöscht und wurde nicht wiederhergestellt“. Eine Anforderung, deren Termin anderswo gelöscht wurde, bekommt einen neuen Termin (`server.py`, `lib/kopplung.py`, `web/js/speicher.js`, `fach.js`, `einstellungen.js`, `einsatz.js`; Tests `tests/server_test_wiederherstellen.py`, `speicher_test.mjs`, `kopplung_test.py`, `fach_test.mjs`, `browser_liste1412.py`).
- **Zwei Konten mit gleichem Namensschlüssel sehen nicht mehr gegenseitig ihre Anlagen** („Nur zugewiesene Anlagen“): Der Kontoname zählt nur, wenn kein anderes aktives Konto denselben Schlüssel hat und keine Person mit diesem Namen einem anderen Konto zugeordnet ist. In Einstellungen › Benutzer › Techniker steht dann die Marke „⚠ Name mehrdeutig“; dem Konto eine Person zuzuordnen löst es auf (`server.py`, `web/js/personen.js`, `fach.js`, `einstellungen.js`; Test `tests/server_test_sicht.py`).
- **Mehrdeutiges Konto ohne Person:** Weil der Kontoname dort nicht als eigener Name zählt (`meineNamen`), startet die Zeiterfassung beim Anlegen einer Prüfung nicht mehr automatisch, und Vor-Ort-Tage werden nicht nachgetragen; „▶ Starten“ von Hand geht weiter. Mit zugeordneter Person ist das Konto eindeutig (`web/js/personen.js`, `vorortui.js`).
- **Netzteil → Modul in der Inbetriebnahme:** Ändert ein neuer Import Adresse oder Ring eines Moduls, passt die IBN den Modulverweis nur an ihren eigenen Netzteilen an (`el_netz_*`); die Netzteile der Anlage bleiben dabei unverändert und werden in der Anlagentechnik vom Benutzer mit Schreibrecht korrigiert (ein Melder-Import in der Anlagentechnik selbst passt eindeutige Verweise der Anlage weiterhin an). Ist der Verweis nicht mehr eindeutig, erscheint ein Hinweis mit Modulauswahl. Vorhandene Ringe behalten ihren Feldnamen bei Teil-Importen (`web/js/steuergruppen.js`, `geraete.js`, `anlage.js`, `ibnanlage.js`, `blockschaltbild.js`).
- **Blockschaltbild ohne Standardkette:** Ohne erfasste Feuerwehrperipherie zeichnet es keine Vorgabekette mehr (siehe unten).
- **Neu: `docs/VORGABEN.md`** sammelt die allgemeinen Vorgaben des Auftraggebers für Programm und Oberfläche; `CLAUDE.md` verweist darauf, neue Vorgaben werden dort ergänzt.

**Abgleich, Steuergruppen, Tests**
- **Steuergruppen aus dem Import:** Die Freigabe eines Vorschlags bekommt ihre Id aus den Mitgliedern (`steuerId`, FNV-1a, bei Kollision `_2`/`_3`); zwei Geräte, die offline denselben Vorschlag freigeben, schreiben dasselbe Feld und erzeugen keine Doppel mehr (`web/js/steuergruppen.js`, `ibnanlage.js`).
- **Browsertests auf GitHub:** Feste Wartezeiten sind durch Bedingungen ersetzt, gemeinsamer Helfer `tests/helfer/browser.py`; `browser_liste1412` (Löschen an der Inhaltskante der Leiste, ± 2 px), `browser_liste1312` (Blockschaltbild), `browser_geraete` (Reiter über „Mehr“) und `browser_mein` laufen ohne Abhängigkeit von Reihenfolge und Schriftbreite (`tests/*.py`, `.github/workflows/tests.yml`).

**Oberfläche**
- **Meldegruppen, Zähler der Auswahl:** „n Gruppe(n) gewählt“ hat eine feste Breite (`20ch`, Ziffern tabellarisch); „Auswahl aufheben“ wandert beim Wählen nicht mehr (`web/app.css`, Test `tests/browser_liste1412.py`).
- **Doppelte Schaltflächen und weitere Zustandswechsel geprüft:** „Protokoll ansehen“ stand auf der Seite „Bericht und Abschluss“ einer Inbetriebnahme und einer Prüfung zweimal (im Kopf und über „Abschließen“); die Schaltfläche steht nur noch im Kopf (`web/js/ibn.js`, `web/js/pruefung.js`). Neue Prüfung `doppelte_knoepfe` (`tests/layout_pruefer.py`, Test `tests/browser_doppelte_knoepfe.py`), vom Rundgang auf jeder Seite aufgerufen; zehn neue Fälle „Zustandswechsel“ (Steuergruppen, Netzteile, IBN, Mein Bereich, Kalender, Wiki, Techniker, Ringliste) in `tests/layout_rundgang.py`.
- **Plan-Editor: Entf und Rücktaste** entfernen den gewählten oder zuletzt angetippten Marker (mit Rückfrage); die Tastenhilfe, das Wiki und `LIES MICH.txt` nennen die Taste (`web/js/planeditor.js`, `web/wiki.json`).
- **Inbetriebnahme starten: Messwerte der Marker übernehmen:** Tragen Messpunkt-Marker im Plan Messwerte, fragt der Start der Inbetriebnahme, ob sie in die Messliste übernommen werden (`web/js/messung.js`: `markerUebernahme`, `ibn.js`; Test `tests/messung_test.mjs`).

**Weitere Korrekturen**
- **Abgleich schneller bei eingeschränkter Sicht:** Der Server rechnet die sichtbaren Anlagen (`sicht()`, `sicht_filter()`) nicht mehr bei jeder einzelnen Änderung eines Pakets neu, sondern merkt sie sich, bis sich etwas ändert, das die Sicht beeinflusst (Anlagen, Objekte, Kunden, Aufträge, Termine, Prüfungen, Einsätze, Personen, Einstellungen „listen“/„vorgaben“, jede Änderung an einem Konto; Zähler `meta.sicht_stand` über Auslöser in der Datenbank, nach einem ROLLBACK geleert). 300 Änderungen an Markern bei 2 000 Anlagen: vorher 3,4 s, jetzt 0,02 s. Geänderte Rechte wirken weiter sofort (`server.py`, Test `tests/server_test_sicht.py`).
- **Zeiten vor Ort und Mein Bereich, Kleinigkeiten:** gebuchte Stunden eines Tages zählen je Techniker einmal, weitere Zeilen zeigen „↑“ (`web/js/vorort.js`, `vorortui.js`); „Eintrag löschen“ im Dialog ✎ mit Rückfrage; ohne geladenen Auftrag erscheint „Auftrag noch nicht geladen – bitte abgleichen“ statt Zeiten auf zwei Datensätze zu verteilen; der Abschluss einer eigenständigen Prüfung schließt auch offene Einträge anderer Techniker (`web/js/pruefung.js`); Auftragsliste zeigt die Marke „dringend“ und die Frist (`web/js/app.js`); Suche in „Mein Bereich“ mit 200 ms Verzögerung (`web/js/meinbereich.js`).
- **Geräte, Blockschaltbild, Steuergruppen – Kleinigkeiten:** Die Typauswahl im Geräte-Dialog zeigt erst nach Wahl des Herstellers oder mit dem neuen Feld „Typ suchen“ Typen (vorher alle 491); ein von Hand eingetragener Hersteller (z. B. „Muster AG“) bleibt bei der Typwahl stehen; ohne Netz kommt die Typliste aus dem Zwischenspeicher, die Geräteliste zeigt dann z. B. „Feuerwehrperipherie“ statt „Sonstige“ (`web/js/geraete.js`, `anlage.js`, `fach.js`). Ein Gerät mit „als Steuergruppe anlegen“ merkt sich seine Steuergruppe (`steuerId`): Umbenennen ändert sie statt eine neue anzulegen, eine gelöschte kommt erst bei erneutem Setzen des Hakens wieder (`geraete.js`, `anlage.js`, `ibnanlage.js`). Das Blockschaltbild zeichnet ohne erfasste Feuerwehrperipherie keine Standardkette mehr; der Hinweis „Keine Feuerwehrperipherie erfasst“ wird nicht mehr im Bild gespeichert, der Editor zeigt ihn trotzdem (`blockschaltbild.js`, `bsbeditor.js`). Ergeben zwei Ringe denselben Feldnamen (Zentrale „1-A“ und „1A“), bekommt der zweite `_2` (`tnFelder`); die Leitung Netzteil → Modul im Ringblatt öffnet beim Antippen den Kabeldialog. Namenlose Steuergruppen im Import-Vorschlag heißen „Steuergruppe 1“, „Steuergruppe 2“ … (`steuergruppen.js`). Tests: `tests/geraete_test.mjs`, `blockschaltbild_test.mjs`, `steuergruppen_test.mjs`, `bsb_regeln_test.mjs`, `browser_geraete.py` (Teil `typwahl`), `browser_blockschaltbild.py`.
- **Kleinigkeiten aus dem 14.12.:** Auf Geräten (Android-App, `geraet.py`) färbt ein Fehler des Geräts beim Abgleich mit dem Server (`hub_fehler` in `/geraet/status`) das Sync-Symbol rot (`web/js/chipstand.js`: `chipEingang`). Lädt das Planbild nicht (Datei fehlt, 404), bleibt die Planfläche nicht mehr auf der gemerkten Höhe stehen (`web/js/planeditor.js`). Die Herkunft `?zurueck=` von Dokumenten und Plänen wird mit `encodeURIComponent`/`decodeURIComponent` statt `URLSearchParams` gelesen und geschrieben: `&`, `/` und `+` bleiben erhalten, ein fehlerhaftes `%` in der Adresse bricht die Anzeige nicht mehr ab (`web/js/rahmen.js`: `herkunftLesen`, `herkunftAnhaengen`; `app.js`, `dokumenteditor.js`: `dokLink`). Beim Zusammenführen von Technikern wird nur der ersetzte Name entdoppelt, andere doppelte Namen in der Liste bleiben (`web/js/personen.js`: `zusammenfuehrenPlan`). Am Server ändert an einer Person mit Konto nur der Administrator Name und Zusammenführung; ein über 20 Zeichen langes Kürzel aus älteren Daten führt beim unveränderten Mitsenden nicht mehr zu einem Fehler (`server.py`). Tests: `tests/chipstand_test.mjs`, `rahmen_test.mjs` (neu), `personen_test.mjs`, `server_test_personen.py`, `browser_liste1412.py` (Teil `planeditor`).

## Version 1.14.0 – Liste vom 14.12.2026

### Korrekturen vom 14.12.2026 (Branch `fix/korrekturen-14-12`)
Grundlage: Entwurf `docs/superpowers/specs/2026-12-14-liste-14-12-design.md` (Branch `docs/plan-14-12`), Paket A.
- **Planeditor springt nicht mehr (A1):** Nach jedem Neuzeichnen (Schalter, Zoom, Marker) bleiben Rollposition und Höhe der Planfläche gleich; das Planbild wird bei gleicher Seite nicht neu geladen (`planeditor.js`).
- **Schalter „⚠ doppelte Adr./SN“ (A2):** Kurze Aufschrift statt „Hinweis bei doppelter Adresse/SN“, die volle Erklärung steht im Hinweistext (`planeditor.js`).
- **Sammelaktionen der Meldegruppen (A3):** Die Leiste in Anlagentechnik › Meldegruppen und Melder ist gegliedert in Auswahl, Bearbeiten (Primärleitung, Art / Meldertyp, Melderalter, Austauschfrist) und Löschen, abgesetzt am rechten Rand (`anlage.js`, `app.css`).
- **Mail-Knöpfe größer (A4):** Alle ✉-Schaltflächen (`.b.mini.mailknopf`) haben Schrift 1,25 rem und mindestens 2,25 rem × 2,25 rem, auch am Handy (`anlage.js`, `app.css`).
- **Sync-Symbol (A5):** Rot bei nicht erreichbarem Server oder Fehler beim Abgleich, gelb bei ausstehenden Daten (mit Zahl), blau beim Abgleich, grün abgeglichen, grau auf einem Gerät, das noch nicht mit einem Server gekoppelt ist. Rot hat Vorrang vor Gelb; der Hinweistext nennt dann auch die Zahl der ausstehenden Daten. Reine Logik in `web/js/chipstand.js`, auf Geräten (Android-App, `geraet.py`) aus `/geraet/status` (`chipEingang()`, `S.geraetSt` in `speicher.js`), Anzeige in `app.js`.
- **Dokumente am Handy (A6):** Bei 390 px Breite läuft keine Dokumentansicht mehr waagerecht über. Breite Tabellen rollen in ihrem Rahmen (`.dok-tabelle` in `dokument.js`), Kopfkacheln und Fuß brechen um, der Editor hält sich an die Spaltenbreite (`app.css`: `.dokeditor`).
- **„Zurück“ im Dokument (A7):** Führt direkt zur Stelle, von der aus das Dokument geöffnet wurde (Dokumentliste der Anlage, IBN › Dokumentation, Phase eines Auftrags). Links und neue Dokumente tragen `?zurueck=` (`dokumenteditor.js`: `dokLink()`).

### Mein Bereich, Pausieren, Zeiten vor Ort (Branch `feature/mein-bereich`)
Grundlage: Liste vom 14.12.2026, Abschnitt C im Entwurf `docs/superpowers/specs/2026-12-14-liste-14-12-design.md`. Baut auf `feature/techniker-verwaltung` auf.

- **Mein Bereich (`#/mein`) ist die neue Startseite** und der erste Menüeintrag; die Marke im Kopf führt dorthin, der Kalender bleibt im Menü. Die Seite zeigt Termine, Dringendes, Vorgänge (mit Suche und Filtern), Aufträge, Wartungen und Kunden des angemeldeten Technikers (`web/js/meinbereich.js`, reine Logik in `web/js/meinliste.js`). Die Suche findet auch Objekt und Anschrift; Aufträge werden über ihre Anlagen gefunden; interne Aufträge sind ausgeblendet.
- **Pausieren und Fortsetzen:** In Wartung, Inbetriebnahme, Einsatz und Auftrag gibt es ▶ Starten, ⏸ Pausieren und ▶ Fortsetzen. Beim Pausieren fragt der Dialog „Stunden für heute“. Phasen eines Auftrags werden am Auftrag pausiert. Beim Abschließen, Abbrechen oder Fertigstellen wird der eigene offene Eintrag geschlossen. Der gelbe Hinweis „Laufende Prüfungen“ entfällt (`web/js/vorortui.js`). `status` bleibt unverändert; „pausiert“ ist das eigene Feld `pausiert`.
- **Zeiten vor Ort:** Tabelle mit Beginn, Ende, Stunden und Techniker in Auftrag (Übersicht, Phase Zeiten) und Prüfung (Kopfdaten), schreibgeschützt in abgeschlossenen Prüfungen und Inbetriebnahmen. Läuft ein Eintrag noch, steht „läuft“; ein am Vortag nicht beendeter Eintrag bleibt mit „Ende fehlt ⚠“ stehen und zählt nicht in die Summe; Fortsetzen legt einen neuen Eintrag für heute an. ✎ korrigiert einen Eintrag (`web/js/vorortui.js`, `web/js/vorort.js`).
- **Auftrag: Priorität und Frist:** Die vorhandene Priorität (`prioritaet`: Niedrig, Mittel, Hoch) wird als Marke in der Übersicht gezeigt, neu ist die optionale Frist `frist`; beide stehen im Auftragsdialog (`web/js/anlage.js`) und in der Übersicht des Auftrags (`web/js/auftrag.js`).
- **Starten und Pausieren für alle, die den Auftrag sehen:** Der Server nimmt eine Änderung am Auftrag, die nur Zeiten vor Ort (`vo_<id>`) und `pausiert` setzt, von jedem Konto ab Techniker an, das den Auftrag sieht – auch ohne Tätigkeit „Aufträge“ und auch, wenn weitere Anlagen des Auftrags nicht freigegeben sind; alle übrigen Felder bleiben geschützt. Ungültige Zeiten (Datum, Beginn, Ende, Techniker) und ein ungültiges `pausiert` lehnt er ab (`server.py`).
- **Nur zugewiesene Anlagen:** Offene Aufträge und offene Einsätze, in denen ich Techniker bin, machen ihre Anlagen sichtbar, auch ohne Termin (`server.py`).
- **Anlegen für andere Techniker:** Legt das Büro eine Prüfung, Inbetriebnahme oder einen Einsatz für einen anderen Techniker an, entsteht kein Vor-Ort-Eintrag im Namen des Büros; gestartet wird nur, wenn der gewählte Techniker zu meinen Namen gehört. Starten am Auftrag trägt heute auch in meine laufenden Prüfungsphasen dieses Auftrags ein (`web/js/vorortui.js`, `web/js/vorort.js`).
- **Mein Bereich:** Ein Auftrag, der noch nie gestartet wurde, steht als „offen“ (Filter Stand: laufend · pausiert · offen · alle). „Dringend“ und „Meine fälligen Wartungen“ zeigen höchstens 20 Einträge, dann „alle anzeigen (N)“ (`web/js/meinliste.js`, `web/js/meinbereich.js`).
- **Hinweise:** Wer über Mitternacht arbeitet, schließt den Eintrag vom Vortag über ✎ (er steht mit „Ende fehlt ⚠“ in der Tabelle). Für Büro-Konten ohne eigene Anlagen bleibt „Mein Bereich“ weitgehend leer – das ist so gewollt.
- **Kopfmenü:** Mit dem neunten Eintrag „Mein Bereich“ brach das Menü bei 1280 Pixel Breite in eine zweite Zeile um; die engere Darstellung gilt jetzt bis 1400 Pixel (`web/app.css`).
- **Entscheidungen:** Mein Bereich ist die Startseite. Priorität ist das bestehende Feld `prioritaet`, kein zweites Feld. Die Vor-Ort-Einträge liegen je Techniker in `vo_<id>` (ein Feld je Eintrag), damit zwei Techniker am selben Auftrag offline ohne Konflikt arbeiten; Pausieren schließt nur den eigenen offenen Eintrag.
- Für Mitarbeitende: neue reine Module `web/js/vorort.js` (`pausieren`, `starten`, `zeilen`, `summe`, `laeuftFuer`, `vorgangZiel`), `web/js/meinliste.js`; neue Tests `tests/vorort_test.mjs`, `tests/meinliste_test.mjs`, `tests/browser_mein.py`; 13 bestehende Browsertests an die neue Startseite angepasst (begründet im Pull Request). `web/sw.js` Cache-Liste um die neuen Module ergänzt.

### Technikerverwaltung (Branch `feature/techniker-verwaltung`)
Grundlage: Liste vom 14.12.2026, Abschnitt B im Entwurf `docs/superpowers/specs/2026-12-14-liste-14-12-design.md`.

- **Personen als eigene Datenart:** Techniker gibt es jetzt auch ohne Benutzerkonto (Monteure, Subunternehmer, Ehemalige). Eine Person hat Name, Kürzel, Konto, alte Schreibweisen (Aliase) und „aktiv“; Personen sind für alle Konten sichtbar (`server.py`, `lib/kopplung.py`).
- **Einstellungen › Benutzer › Techniker (nur Administrator):** Liste aller Personen, aller Konten ab Rolle Techniker und aller Namen, die in Daten vorkommen, aber noch keine Person sind – mit Verwendung in Anlagen, Terminen, Prüfungen, Aufträgen und Stunden. Neu anlegen, bearbeiten, Konto zuordnen (gesperrte Konten stehen als „(gesperrt)“ da), ausblenden (`web/js/einstellungen.js`).
- **Zusammenführen:** mehrere Einträge auf ein Ziel, mit Vorschau der Zahl der betroffenen Datensätze. Danach steht der Name in allen Datensätzen des Ziels; alte Schreibweisen landen in den Aliasen, zusammengeführte Personen werden ausgeblendet. Bei Schreibweisen wie „MÜLLER HANS“ und „Hans Müller“ erscheint der Vorschlag „vermutlich dieselbe Person“. Es werden nur betroffene Datensätze einzeln geschrieben (`web/js/personen.js`, `web/js/fach.js`).
- **Technikerauswahl:** Die Auswahllisten zeigen Konten und Personen. „Als Text übernehmen“ im Kundenlisten-Import legt für neue Namen eine Person ohne Konto an (`web/js/kundenimport.js`).
- **Rechte:** Schreiben ab Projektleiter, Löschen nur Administrator. Konto und alte Schreibweisen (Aliase) einer Person ordnet nur der Administrator zu; der Projektleiter legt Personen ohne Konto und ohne Aliase an (Import) und ändert Name, Kürzel, „aktiv“ (`server.py`).
- **„Nur zugewiesene Anlagen“ erkennt alte Schreibweisen:** Der Server erkennt die eigenen Anlagen und Termine über den Kontonamen **und** Name und Aliase der dem Konto zugeordneten Personen, verglichen wie in der Oberfläche (Groß/klein, Umlaute, Wortfolge egal). Nach dem Zusammenführen verschwinden so keine Anlagen von den Geräten der Techniker (`server.py`, `lib/stamm.py`).
- **Zusammenführen und abgeschlossene Protokolle:** Abgeschlossene, abgebrochene und stornierte Prüfungen und Einsätze bleiben unverändert (die Vorschau nennt ihre Zahl; die alte Schreibweise bleibt als Alias der Person zugeordnet) – keine Fehlermeldungen und Konflikte mehr. Alle Änderungen werden gebündelt gespeichert; die Liste der Datensätze wird erst nach der Bestätigung berechnet. Ist ein Konto unter den gewählten Zeilen, ist es als Ziel vorgewählt; ein anderer Name fragt mit Begründung nach. Mehr als 50 Schreibweisen ergeben eine Meldung statt still gekürzt zu werden (`web/js/einstellungen.js`, `web/js/personen.js`).
- **Kleinigkeiten:** Die Spalte „Vorkommen“ zählt den Kontonamen bei der Person mit; ehemalige (inaktive) Personen gelten beim Import als bekannt, es entsteht keine zweite Person; die Technikerauswahl zeigt das Kürzel der Person; Kürzel höchstens 20 Zeichen (`web/js/personen.js`, `web/js/fach.js`, `server.py`).
- Für Mitarbeitende: neue Datenart `person` (`{ name, kuerzel, konto, aliase, aktiv, zusammengefuehrt? }`) in `server.py` mit Feldprüfungen (Typen, Länge, `aliase` als Liste) und Bluetooth-`STAMM_ARTEN`; reine Logik in `web/js/personen.js` (`schluessel`, `personenListe`, `zusammenfuehrenPlan`, `meineNamen`/`istMein`, `fehlendePersonen`). Neue Tests: `tests/server_test_personen.py` (in `tests/alle.sh` eingetragen), `tests/personen_test.mjs`, `tests/browser_personen.py`. `web/sw.js` Cache-Liste um `personen.js` ergänzt.

### Importe und Steuergruppen (Branch `feature/import-steuergruppen`)
Grundlage: Liste vom 14.12.2026, Paket E (Entwurf `docs/superpowers/specs/2026-12-14-liste-14-12-design.md`).

**Inspire-Import** (`lib/importe.py`, `web/js/importe.js`)
- „Melder importieren“ (Anlagentechnik und Inbetriebnahme) liest den Notifier-Inspire-Export (`.zip`) über den Server: Ringe, Melder, Handmelder, Module mit Kanälen, Steckplätze und Akkus aus `configuration.xml`, Gruppen- und Ortstexte aus `labels.xml`. Fehlt `labels.xml`, erscheint ein Hinweis (Texte fehlen); ein kaputtes Zip oder eine fehlende `configuration.xml` meldet einen Fehler. Entpackt werden höchstens 100 MB je Datei und zusammen (Schutz vor manipulierten Zip-Dateien).
- Die Ringteilnehmer kommen wie bei den anderen Zentralen in die Ringliste (Grundlage für das Blockschaltbild). Ein- und Ausgänge eines E/A-Moduls in der Zentrale (ohne Ring) kommen nicht in die Ringliste; Ausgänge (Steuerungen) kommen in den Steuergruppen-Vorschlag, Eingänge werden gelesen, aber nicht vorgeschlagen (berichtigt mit Paket P3). Im Geräteverzeichnis zählt ein Modul mit mehreren Kanälen einmal (je Zentrale, Ring und Adresse; `web/js/geraete.js`).

**Notifier NF: Datenbank (.mdb) und Export (Text)** (`lib/importe.py`, `web/js/importe.js`)
- Steuerungen, Signalgeber und Eingänge (Arten Steuer, AKUSTIK, ÜBW) werden gelesen; Steuerungen und Signalgeber kommen in den Steuergruppen-Vorschlag, Eingänge nicht (berichtigt mit Paket P3); der Hinweis „kein Melder“ entfällt für diese Arten. Die Ringliste bleibt bei NF-Importen unberührt (sie wird weiter aus den Meldegruppen abgeleitet), weil diese Dateien die Melder nicht als Ringteilnehmer liefern. In die Ringliste schreibt ein Import nur, wenn er auch die Melder als Teilnehmer liefert (Inspire, Hekatron, Hertek, Esser-Melderservice), und nur Teilnehmer mit Ring.

**Steuergruppen-Vorschlag mit Freigabe** (`web/js/steuergruppen.js`, `web/js/ibnanlage.js`, `web/js/importe.js`)
- Nach einem Import in den Entwurf der Inbetriebnahme schlägt das Programm Steuergruppen aus den Steuerungen und Signalgebern vor (gleiche Meldegruppe bzw. Zone, dann gleicher Textanfang wie „SIR. OG“; Art Sirene/Akustik, Blitzleuchte, Brandschutzklappe oder Sonstiges). Die Karte „Vorschlag Steuergruppen“ steht im Reiter Steuergruppen: Gruppen zusammenlegen, Teilnehmer aufteilen oder verschieben, Name und Art ändern. Erst „Freigeben“ legt die Steuergruppen im Entwurf an (Anzahl und Orte aus den Teilnehmern); „Verwerfen“ legt nichts an.
- Ein wiederholter Import schlägt Teilnehmer, die schon in einer freigegebenen Steuergruppe stehen, nicht erneut vor (die Gruppe merkt sich ihre Teilnehmer im Feld `tnk`; ältere Steuergruppen ohne `tnk` werden über ihre Orte erkannt).
- Ist beim erneuten Import noch ein (bearbeiteter) Vorschlag offen, fragt das Programm „Offener Steuergruppen-Vorschlag wird ersetzt?“. „Behalten“ lässt den bisherigen Vorschlag stehen und ergänzt nur neue Geräte-Vorschläge; „Ersetzen“ übernimmt den neuen Vorschlag.
- Anlagenarten ohne Steuergruppen-Liste bekommen nur die Geräte-Vorschläge (im Reiter Ringe); die Meldung nach dem Import nennt dann keine Steuergruppen.

**Geräte aus dem Import** (`web/js/ibnanlage.js`, `web/js/steuergruppen.js`)
- Steckplätze und Akkus des Imports erscheinen unter „Geräte aus dem Import“: „Übernehmen“ legt das Gerät in der Geräteliste an (z. B. ÜE als Feuerwehrperipherie, Hersteller der Anlage) bzw. ein Ladeteil unter „Netzteile und Akkus“ mit Akkutyp. „×“ verwirft einen Vorschlag, „alle verwerfen“ alle. Schon übernommene Geräte werden nicht erneut vorgeschlagen.

**Netzteil an einem Modul** (`web/js/bsbeditor.js`, `web/js/ibnanlage.js`, `web/js/anlage.js`, `web/js/blockschaltbild.js`, `web/js/dokumenteditor.js`)
- In der Ringliste (Inbetriebnahme › Anlage › Ringe) hat jedes Modul und jede Steuerung mit Adresse die Schaltfläche „＋ Netzteil“. Sie öffnet den Netzteil-Dialog; das Netzteil merkt sich das Modul im Feld `modul` (`<Ringliste>#<Adresse>`). Die Ringzeile trägt danach die Marke „Netzteil“, die Netzteilliste zeigt „an Modul <Adresse>“.
- Blockschaltbild: Ein Netzteil mit `modul` wird im Ringblatt als Kasten am Modul gezeichnet (Kante Netzteil → Modul, nicht zum Ring oder zur Zentrale). Netzteile ohne `modul` und alle gespeicherten Bilder bleiben unverändert. „Ringdaten neu einlesen“ ergänzt später angelegte Netzteile an Modulen und entfernt entfallene; der Knoten wird über die Id des Netzteil-Eintrags (`netzId`) wiedererkannt, sodass Umbenennen am Bild oder im Eintrag Knoten und Handänderungen behält.

**Grenzen**
- Der Steuergruppen-Vorschlag entsteht nur beim Import in der Inbetriebnahme, nicht beim Import in der Anlagentechnik.
- Esser-Importe liefern keine Steuerungen. Aus der Übersicht der Meldergruppen und dem Melderdaten-PDF entsteht kein Steuergruppen-Vorschlag; der Esser-Melderservice (CSV) liefert dagegen Signalgeber (Alarm, Signal, Sirene, Blitz), aus denen Signalgeber-Gruppen vorgeschlagen werden können. Relais und Koppler stehen dort als Module und kommen nicht in den Vorschlag (berichtigt mit Paket P3).
- Den Vorschlag (Feld `sgv` der Prüfung) bearbeitet ein Gerät; geben zwei Geräte denselben Vorschlag offline frei, können Steuergruppen doppelt entstehen (im Entwurf löschen).
- Das Netzteil am Modul erscheint nur im Ringblatt des Blockschaltbilds. Ändert ein neuer Import Adresse oder Ring des Moduls, passt der Verweis nicht mehr: Das Netzteil bleibt in „Netzteile und Akkus“ stehen, fehlt aber am Bild, bis es erneut einem Modul zugeordnet wird.

**Für Mitarbeitende: bewusst geänderte bestehende Tests**
- `tests/browser_geraete.py steuervorschlag`: Nach der Freigabe schlägt der wiederholte Import keine Gruppen mehr vor; der Teil „Verwerfen“ entfernt deshalb vorher die freigegebenen Gruppen und prüft zusätzlich Rückfrage, „Behalten“/„Ersetzen“ und „alle verwerfen“.
- Neu: `tests/browser_geraete.py ringliste` (NF-Import lässt Ringlisten unberührt, Kanäle der Zentrale nur im Vorschlag); `tests/importe_inspire_test.py` (in `tests/alle.sh`), `tests/steuergruppen_test.mjs`, Beispieldatei `tests/beispieldaten/inspire_export.zip` (erfunden, erzeugt von `tests/helfer/inspire_beispiel.py`).

### Gerätetypen und Geräteverzeichnis (Branch `feature/geraete-typen`)
Grundlage: Liste vom 14.12.2026, Paket D (Entwurf `docs/superpowers/specs/2026-12-14-liste-14-12-design.md`).

**Typliste** (`web/geraetetypen.json`, Logik `web/js/geraete.js`)
- 491 Gerätetypen mit Vertriebsmarke und Originalhersteller, je Kategorie und Unterart. Securiton und Schrack stehen unter Hekatron; unabhängige Hersteller (IFAM, KRUSE, re'graph, Schraner, NSC, SeTec) eigenständig; 24-V-Blitzleuchten unter Signalgeber.
- Quellen: Herstellerkataloge (Esser 2023, Hekatron 2024, Hertek 2024, Notifier 2025) und Recherche vom 14.12.2026. 22 Einträge sind mit `unsicher: true` markiert (nicht aus Katalog oder Datenblatt belegt). In der Typauswahl steht hinter ihnen „(unsicher)“; belegt ein solcher Typ die VdS-Nr. vor, erscheint unter dem Feld „VdS-Nr. unsicher – bitte am Typschild prüfen“ (`web/js/anlage.js`). Herstellerdateien liegen nicht im Repository.
- Einstellungen › Auswahllisten › Gerätetypen: eigene Typen ergänzen (`web/js/einstellungen.js`).

**Geräteverzeichnis** (`web/js/anlage.js`, `web/js/dokument.js`, `web/js/dokumenteditor.js`)
- Eine Tabelle: Anzahl · Bezeichnung · Hersteller · Gerätetyp · VdS-Nummer. Gezählt werden dieselben Geräte wie bisher (Melder-Typen aus dem Import-Teilnehmer, Module und Signalgeber aus den Ringlisten, Netzteile mit Typ).
- Nichts doppelt: Gibt es eine Ringliste, zählen Module nur aus ihr (Geräte der Kategorie „Modul“ entfallen dann im Verzeichnis); Netzteile kommen aus „Netzteile und Akkus“. Gerätetypen, die es unter mehreren Marken gibt (z. B. „FSE PZ“), werden der Marke des Geräts zugeordnet. Melder mit Typ aus dem Import erhalten den Hersteller der Anlage (`web/js/geraete.js`, `web/js/dokument.js`).
- Der Word-Export von Anlagentechnik › Geräteaufstellung bleibt nur die Geräteliste (`web/js/word.js`).

**Geräte mit Typ** (`web/js/ibnanlage.js`, `web/js/anlage.js`, `web/js/kern.js`)
- Inbetriebnahme (Liste heißt jetzt „Geräte“, Tabelle mit Kategorie, Bezeichnung, Hersteller, Typ, VdS-Nummer wie in der Anlagentechnik) und Anlagentechnik: Kategorie, Unterart, Hersteller, Typ als abhängige Auswahl, „andere Hersteller“, VdS-Nummer wird vorbelegt. Netzteile mit Hersteller und Typ.
- Neue Geräte bieten die Kategorie „Netzteil“ nicht mehr an (Hinweis „Netzteile unter ‚Netzteile und Akkus‘ erfassen“); vorhandene Netzteil-Geräte bleiben bearbeitbar. Bei Signalgebern setzt das Häkchen „Feuerwehr-Blitzleuchte (Blockschaltbild)“ die Bezeichnung „Feuerwehr-Blitzleuchte“.
- `kern.js` `auswahl` unterstützt mehrere Abhängigkeiten.

**Blockschaltbild und Steuergruppen** (`web/js/blockschaltbild.js`, `web/js/bsbeditor.js`, `web/js/ibnanlage.js`)
- Das Blockschaltbild zeichnet nur erfasste Feuerwehrperipherie (FIBS-Gruppierung, FGB/Laufkartendepot, Feuerwehr-Blitzleuchte). Ohne sie erscheint „Keine Feuerwehrperipherie erfasst“. Gespeicherte Dokumente bleiben unverändert. Ältere Geräte ohne Kategorie werden über ihren Typ (Typliste) oder ihren Namen (FAT, FBF, FIBS, FSD, FSE, ÜE …) erkannt; an den Geräten wird dabei nichts gespeichert (`web/js/geraete.js` `fwpAbleiten`, `web/js/dokumenteditor.js`).
- ÜE-Geräte setzen `ue`. Module mit „als Steuergruppe anlegen“ erzeugen Steuergruppen (Entwurf der Inbetriebnahme und Anlagentechnik).

**Für Mitarbeitende: bewusst geänderte bestehende Tests**
- `tests/dokument_test.mjs`: Geräteverzeichnis ist eine Tabelle mit fünf Spalten (ohne MG), Melder und Geräte zusammengefasst.
- `tests/browser_liste1212.py`: Reiter „Geräte“ statt „Zusätzliche Komponenten“.
- Neu: `tests/browser_geraete.py review` (Abschluss-Review: unsichere Typen, Netzteil-Hinweis, Feuerwehr-Blitzleuchte, IBN-Tabelle).
- `tests/browser_v13.py`: Hersteller ist jetzt eine Auswahlliste (`select_option`).
- `tests/browser_blockschaltbild.py`: Das Blockschaltbild entsteht nur mit erfasster Feuerwehrperipherie; der Test legt dafür ein FSD an.

## Version 1.13.0 – Liste vom 13.12.2026

Release vom 13.12.2026 (PR #28). Version in `server.py`, „Über“, `LIES MICH.txt` und `web/sw.js` STAND auf 1.13.0.

### Liste vom 13.12.2026 (Branch `feature/liste-13-12`)
Grundlage: Arbeitsauftrag vom 13.12.2026, Entwurf `docs/superpowers/specs/2026-12-13-liste-13-12-design.md`, Plan und Checkliste aller Anforderungen in
`docs/superpowers/plans/2026-12-13-liste-13-12-plan.md`. Umgesetzt sind alle Tasks 1–17 und die Nachträge des Auftraggebers vom selben Tag; was nur teilweise abgedeckt ist, nennt die Checkliste.

**Melder-Matrix im Raster** (alle Matrizen: Wartung, Inbetriebnahme › Prüfung und › Anlage, Meldertausch, Anlagentechnik)
- **Raster:** Jeder Melder steht in der Spalte seiner Meldernummer, darüber die Nummern 1 … n, Trennlinie nach je 5 Meldern, Zeile unter der Maus hervorgehoben. Die Spalte mit der Gruppe (MG-Feld, Text, Knöpfe) bleibt beim seitlichen Rollen stehen; rechts stehen je Gruppe Gesamt · Geprüft · Mängel · Offen · Primärleitung · Typ (die Spalten bleiben stehen, wenn dazwischen mindestens zwölf Melder Platz haben). Seitlich verschieben durch Ziehen; die Rollposition bleibt beim Abhaken.
- **Farben:** gut deckende Pastelltöne, der Stand füllt das ganze Feld – geprüft hellgrün, Mangel hellrot, „nicht möglich“ hellgelb, „nicht prüfpflichtig“ grau gestrichelt, früher im Jahr geprüft in der Farbe des Quartals (Q1 blau, Q2 rosa, Q3 orange, Q4 violett) mit grünem bzw. bei Mangel rotem Rand. Entwurf der Inbetriebnahme: Bestand grau, neu grün, in Umbau orange, getauscht blau, entfällt rot.
- **Zusätzliche Markierungen:** gelbe Ecke oben rechts = Zwischendecke, unten links = Zwischenboden; violetter Rand = Melder mit eigener Primärleitung oder eigenem Melderalter (Anlagentechnik). **Nicht** übernommen (Antworten des Auftraggebers): der Farbstreifen für die Art des Melders (die Art zeigt das Symbol) und der Stand der Gruppe am MG-Feld.
- Symbol des Meldertyps, Nummer und Zeichen des Stands, gelber Punkt für Bemerkungen, Klickfolge, Menü, Filter und Zusammenfassungen bleiben. Bei einem Filter bleiben die Spalten stehen. Wischen auf der Matrix wechselt den Reiter nicht (`web/js/wischen.js`).
- Für Mitarbeitende: `web/js/meldermatrix.js: raster(c, o)` setzt das Raster nachträglich auf jede `.melder-matrix` (Aufruf in `anwenden`; der Entwurf ruft es selbst); `o.rechts` = Kennungen aus `RECHTS` oder eigene Spalten `[kennung, titel, (mg, Melder) → Text]`; `MP.rasterSpalten`. Die Klassen `.mzeile[data-mg]`, `.mkopf`, `.mzellen`, `.mz[data-k]` bleiben.

**Melder-Matrix – Gruppenkopf als festes Raster** (Nachtrag 13.12.2026, 19:59)
- Links im Kopf jeder Gruppe steht **MG über dem Text**, daneben klein untereinander **Typ · geprüft/von · Ring**, rechts die **Schaltflächen untereinander**. Typ: der einheitliche Meldertyp, bei verschiedenen automatischen Typen „autom.“, sonst „gemischt“. geprüft zählt geprüft, Mangel und früher im Jahr geprüft; in der Anlagentechnik „im Jahr geprüft / von“, im Entwurf der Inbetriebnahme nur die Zahl der Melder. „Ring 7“ erscheint als „7“ (voller Name im Hinweis).
- Jede Gruppe ist gleich hoch, Kopf, Angaben und Schaltflächen sind überall gleich breit – auch bei langem Text (zwei Zeilen, dann gekürzt; voller Text im Hinweis).
- Die rechten Spalten **Gesamt, Geprüft, Typ und Primärleitung entfallen**, weil die Angaben im Kopf stehen; rechts bleiben Mängel und Offen (Prüfung) bzw. Art und Melderalter (Anlagentechnik).
- **Breite Matrizen lassen sich mit der Maus ziehen** (Zeiger „Hand“); wer zieht, schaltet keinen Melder um. Am Handy rollt der Finger wie bisher.
- Im Entwurf der Inbetriebnahme heißt „Melder bearbeiten“ am Gruppenkopf jetzt „✎“ (fester Platz; Hinweis und Vorlesetext nennen die Funktion).
- Für Mitarbeitende: `meldermatrix.js: kopfRaster(z, L, o)` setzt `.minfo` in jeden `.mkopf` und vergibt die Plätze der Schaltflächen (`data-kp`); `o.ohneStand`, `o.standTitel`; Größen über `--mka`, `--mki`, `--mkb`, `--mkr` in `app.css`.

**Anlagentechnik**
- **Ein Reiter „Meldegruppen und Melder“** ersetzt „Meldegruppen und Melder“ und „Melder-Matrix“: die Matrix mit ＋ Meldegruppe, Mehrere anlegen, Melder importieren, Meldegruppenverzeichnis (Word), Auswahl (Häkchen am Gruppenkopf, Umschalt-Klick, „alle“, „MG von – bis“) und den Sammelaktionen (Primärleitung, Art / Meldertyp, Melderalter, Austauschfrist, Löschen – ohne Auswahl ausgegraut, nicht ausgeblendet). Rechts je Gruppe: Gesamt · Art · Typ · Primärleitung · Melderalter. Klick auf einen Melder öffnet die Melder der Gruppe; Rechtsklick (Handy: lange drücken): Melder bearbeiten · Auf Plan zeigen · Notiz; an der Gruppe „✎“ (Bearbeiten) und „⋯“ (Bearbeiten · Einzelne Melder · Löschen). `…/technik/matrix` führt in die gemeinsame Ansicht.
- **Steuermatrix** ist ein Reiter der Anlagentechnik (`…/technik/steuermatrix`); der Hauptreiter entfällt, `#/anlage/<id>/matrix` leitet weiter.
- **„Auf Plan zeigen“ als Popup** (`web/js/planpopup.js`): aus jeder Melder-Matrix und aus der Messliste öffnet sich der Plan in einem Fenster mit hervorgehobenem Marker, Zoom (＋ / − / 0, Strg + Mausrad) und Verschieben; „Im Planeditor öffnen“ führt in den Editor. Die Ansicht dahinter bleibt stehen.
- **Hinweise der Plausibilitätsprüfung** (Übersicht der Anlage, Netzteile, Wartung): statt des Häkchens eine Auswahl **offen · zulässige Abweichung · Mangel · Bemerkung** mit Textfeld. „Mangel“ legt einen Mangel an der Anlage an (Quelle „Plausibilitätsprüfung“, Text vorbelegt und frei änderbar; Änderungen am Feld ändern den Mangel; beim Wechsel fragt das Programm und vermerkt den Mangel als gelöscht). „Bemerkung“ steht am Hinweis und im Protokoll. Vorhandene Bestätigungen gelten als zulässige Abweichung. Daten: `abw[<hinweis>] = { ok, art: 'abw'|'mangel'|'bem', grund, bem, mangel }`; reine Logik `web/js/plausstand.js`.

**Prüfung**
- Der Abschnitt **„Meldergruppen“** der Inbetriebnahme (je Gruppe „Alle Melder ausgelöst, Anzeige und Text richtig“) entfällt bei BMA und EMA; dafür steht unter „Melder und Module“ der Prüfpunkt **„Anzeige und Texte der Meldegruppen korrekt“** (`web/katalog.json`). Gespeicherte Werte laufender Inbetriebnahmen bleiben, werden aber nicht mehr gezeigt, gezählt oder gedruckt.
- **Prüfpunkte im festen Raster:** Bei den automatischen Punkten („aus der Melder-Matrix“) stehen der Stand und „manuell erfassen“ in festen Spalten – die Häkchen aller Zeilen stehen untereinander.
- **Doppelte Schaltflächen:** Im Reiter „Prüfungen“ der Anlage entfallen „Wartung / Inspektion“ und „Inbetriebnahme“ (sie stehen im Kopf der Anlage); „Meldertausch“ bleibt.
- **Popup Messpunkt:** zwei Spalten ohne Lücke – Nr. | Ort · Etage | Alarmierungsbereich · Ruhepegel | Alarmschallpegel · Schlafraum | Bewertung überschreiben · Bemerkung über die volle Breite.

**Blockschaltbild**
- **Kabeltypen als Auswahlliste** mit „anderer Wert …“ in allen Dialogen; die Liste steht unter Einstellungen › Auswahllisten › **Kabeltypen (Blockschaltbild)**, im Bild schon verwendete Typen stehen immer mit zur Wahl.
- **Kabelbeschriftung am Ring** nur an der ersten Verbindung eines Abschnitts mit gleichem Kabel (Typ, Linie, Farbe) – auch über Reihen- und Blattumbrüche hinweg; erst bei einem Wechsel wieder (`BS.kabelZeigen`).
- **Verschieben:** Ziehen auf der Fläche verschiebt das Bild (nach dem Zoomen); wer zieht, öffnet keinen Dialog.
- **Position bleibt:** Nach jeder Änderung und nach jedem Neuzeichnen im Hintergrund (Abgleich) stehen Seite und Bildausschnitt, wo sie waren. Ursache war, dass die Rollposition nur für genau ein Neuzeichnen gemerkt wurde (`dokumenteditor.js`, `bsbeditor.js: ausschnitt`).

**Planeditor**
- **Schaltflächen statt Checkboxen:** „Marker setzen“, „nur ungeprüfte“, „Meine Marker aus“, „Hinweis bei doppelter Adresse/SN“, „ohne Rückfrage setzen“ und die Ebenen sind Schaltflächen – aus = normale Schaltfläche, an = Akzentfarbe (`role="switch"`, mit Leertaste / Enter bedienbar).
- **Beschriftung über vier Schalter** statt des Dropdowns: MG/Nr. · Meldertyp · Notiz · Adresse/SN, einzeln ein- und ausblendbar (`P.beschriftung(m, { nr, typ, notiz, adr })`, `P.ZEIGEN`).
- **„Nur MG“ ist eine Auswahlliste** der Meldegruppen, die auf diesem Plan Marker haben (mit Anzahl; `P.gruppenAufPlan`).
- **Notizen ohne Adresse/SN:** Das Feld entfällt an Notiz-Markern (Dialog, Beschriftung, Tooltip, Doppelt-Prüfung; `P.hatAdresse`). Vorhandene Werte bleiben gespeichert, werden aber nicht mehr gezeigt.
- **Auswahlfelder geordnet** (Rückmeldung 13.12.2026, 18:18): je Zeile, was zusammengehört – **Ansicht** (Plan abdunkeln, Zoom) · **Anzeigen** (nur MG, nur ungeprüfte, Meine Marker aus) · **Beschriftung** (vier Schalter, Hinweis bei doppelter Adresse/SN) · **Ebenen** · **Setzen** (Marker setzen, Ebene, Voreinstellungen in den Zeilen Melder / Nummer / Adresse / Setzen).
- **„Einpassen“** steht immer in der Leiste (bei 100 % ausgegraut) – beim Zoomen rückt nichts.
- **Adressen hochzählen:** Voreinstellungen Melder › Zeile „Adresse/SN“ mit „Nr“ (nächste Adresse), „max.“ und dem Schalter „+1“ (hochzählen). Jeder neue Melder-Marker bekommt die nächste Adresse; bei der Max.-Adresse erscheint „Max.-Adresse … erreicht“, danach hält die Zählung an, bis eine neue Startadresse eingetragen ist (Marker lassen sich weiter setzen, ohne Adresse). Mit Rückfrage steht die vorgeschlagene Adresse im Dialog und ist änderbar; danach zählt es von der vergebenen Adresse weiter. Die Zusammenfassung zeigt „Adr. 17 / 127“ (`P.adrWeiter`).

**Blockschaltbild – Teilnehmerliste je Ring**
- Unter den Blättern steht je Ring eine aufklappbare Liste: **Pos.** (Zahl ändern ordnet den Ring um) · Symbol mit Vorschau · MG/Nr. · Bezeichnung · Abschnitt beginnt hier · Kabel bis hierher · Ein-/Ausgänge (＋ / ×) · ▲ ▼ · Entfernen. Jede Änderung steht sofort in der Zeichnung und umgekehrt; Antippen von „MG/Nr.“ hebt den Teilnehmer in der Zeichnung hervor.
- Die Tabelle eines Rings wird erst beim Aufklappen aufgebaut (je Zeile eine Symbolauswahl – zugeklappt bremst sie das Neuzeichnen nicht).
- Für Mitarbeitende: `blockschaltbild.js: ringTeilnehmer(bild, ringId)`, `ringPosition(bild, id, pos)` (rein, `tests/blockschaltbild_test.mjs`); Oberfläche `bsbeditor.js: tnListen`, Aktionen `bsbTn…`.

**Planeditor – Raster, Gerätelisten, Ablage, Messtabelle**
- **Einheitliches Raster der Leiste** (Nachtrag 19:59): Alle Felder stehen auf denselben Spalten (`--pe` breit, `--pg` Abstand), jedes füllt eine oder mehrere Spalten und ist gleich hoch; die Zeilen der Voreinstellungen fluchten mit den Zeilen darüber. Am Handy bleibt das zweispaltige Raster.
- **Gerätelisten unter dem Plan** („Geräte: geplant und angelegt“): links die Marker der Ebene Melder, rechts die Melder der Anlage, zeilenweise zugeordnet über **MG/Nr., sonst Adresse/SN**. Stand je Zeile: passt · weicht ab (Meldertyp, Adresse/SN) · nur im Plan · nur in der Anlage. Die Spalten folgen den Beschriftungsschaltern. Je Zeile: ✎ Bearbeiten (bei einem Paar gehen Meldertyp und Adresse/SN auch an den Melder), Zeigen, Übernehmen, „→ Anlage“ / „→ Plan“, × Marker entfernen (der Eintrag der Anlage bleibt). Häkchen mit Umschalt-Klick für „Auswahl übernehmen / entfernen“. Schalter „alle Pläne der Anlage berücksichtigen“.
- **Gegenüberstellung** (Nachtrag 13.12.2026, 21:23): Die Tabelle hat zwei beschriftete Hälften – links **geplant (Plan)**, rechts **angelegt (Anlage)**, dazwischen eine Trennlinie; als Karten (schmale Ansicht) nennt jede Angabe ihre Seite („Plan …“, „Anlage …“).
- **Übernehmen:** mit MG/Nr. wird der Melder in seiner Meldegruppe angelegt (die Gruppe bei Bedarf, Art aus dem Meldertyp). **Ohne MG/Nr.** (sonstige Geräte) entsteht nur eine **Vormerkung**: Anlagentechnik › Geräteaufstellung › „Aus dem Plan vorgemerkt“ mit „Übernehmen …“ (Gerätedialog vorbelegt) und „Verwerfen“.
- **Melder der Anlage haben das Feld „Adresse/SN“** (Anlagentechnik › Melder der Gruppe) – es ist der Vergleichswert für die Marker.
- **„Unter Dokumente ablegen …“:** legt ab, was gerade zu sehen ist (Seite, Ebenen, Filter, Beschriftung, Abdunkelung) – als **PDF** unter Dokumente › Dateien (Kategorie „Plan“, Name „<Plan> - <Datum>“) und als **Planstand** mit Revisionsnummer, der nur die sichtbaren Marker enthält. Ohne Verbindung oder ohne PDF-Wandler liegt statt der PDF ein Bild (PNG) dort; der Hinweis nennt das.
- **Messtabelle unter „Pläne“** (Anlage, Inbetriebnahme) und unter dem geöffneten Plan: Schallpegel- und STIPA-Messpunkte mit Eingabe in der Zeile (Ort, Schlafraum, Ruhe, Alarm bzw. STI, Bemerkung). Es sind dieselben Datensätze wie im Reiter Schallmessung bzw. die Angaben am Marker; Tab läuft von Feld zu Feld.
- Für Mitarbeitende: `planabgleich.js` (rein: `abgleich`, `uebernahme`, `planZuAnlage`, `anlageZuPlan`; `tests/planabgleich_test.mjs`), `plangeraete.js` (Oberfläche, Aktionen `plG…`), Vormerkungen als Felder `gv_<marker>` der Anlage (Abgleich je Feld), `planeditor.js: planAblegen`, `planstandKopieren(…, { nurMarker, ebenen })`, `messungui.js: messTabelleHtml`; `server.py: dokument_pdf` nimmt `kat=Plan` an (sonst weiter „Dokumentation“).

**Felder statt Komma-Listen**
- **Unterschriftenblock:** je Rolle ein Feld mit ＋ / ×. **Wiki:** Schlagworte als einzelne Felder. **Kontrollliste „Reihenfolge laut Ereignisspeicher“:** je Melder eine Zeile (MG · Nr.) mit ＋ Zeile, ▲ ▼ und ×; „Aus Text einfügen …“ nimmt weiter einen kopierten Ereignisspeicher. **Steuermatrix „Auslösung simulieren“:** Zeilen „Meldegruppe · Zahl der Melder“. **Tabellenblock der Dokumente:** je Zelle ein Feld mit ＋ Zeile / ＋ Spalte (vorher Text mit „;“).
- Ein Test sucht in `web/js` nach Eingaben, die eine Trennzeichen-Liste verlangen (`tests/liste1312_test.mjs`). Listen „je Zeile ein Eintrag“ (z. B. Quellen im Wiki) bleiben.
- Für Mitarbeitende: Feldart `['feld', 'Name', 'mehrfach', { max, platz }]` in `kern.js: felder()`; `lesen()` liefert dafür `string[]`. `anlage.js: simulieren(a, eingabe)` nimmt Zeilen `[{ mg, n }]` oder wie bisher Text.

**Bedienhilfen** (`web/js/bedienung.js`)
- **„?“** zeigt in jeder Ansicht die Tasten, die dort wirken; dieselbe Liste steht in `LIES MICH.txt` und im Wiki („Bedienung: Tasten und Umschalt-Klick“).
- **„/“** springt ins Such- bzw. Filterfeld · **Strg + Enter** speichert das Fenster · **Pfeiltasten** bewegen in der Melder-Matrix und (↑ / ↓) in Tabellen mit Eingabefeldern · **Menütaste / Umschalt + F10** öffnet das Menü des Melders · in Plan und Blockschaltbild **＋ / − / 0** für den Zoom und Pfeiltasten für den Ausschnitt, im Plan **M** für „Marker setzen“ · **Strg + A / Entf / Esc** für die Auswahl in Meldegruppen und Gerätelisten.
- **Umschalt-Klick in der Melder-Matrix** der Prüfung: alle Melder vom zuletzt angeklickten bis zu diesem bekommen dessen Stand (geprüft oder offen; Mangel und „nicht möglich“ brauchen je Melder eine Angabe). Umschalt-Klick wählt außerdem Bereiche in den Häkchenlisten der Fenster (`data-bereich`).
- Die Tasten wirken nicht, solange ein Eingabefeld den Fokus hat (außer Esc und Strg + Enter).

**Feste Raster**
- Zähler („1 Gruppe gewählt“, „0 gewählt“, Treffer des Filters) und die Zoomanzeige des Blockschaltbilds haben eine feste Breite; der Platz der Bildlaufleiste bleibt reserviert – Auswählen, Filtern und Zoomen verschieben keine Schaltfläche mehr.
- Für Mitarbeitende: `tests/layout_pruefer.py: zustandswechsel(pg, zeile_selektor, aktion)` meldet Bedienelemente, die bei einer Aktion wandern; `tests/layout_rundgang.py: zustaende()` (Teil des Rundgangs; allein: `python3 tests/mit_server.py tests/layout_rundgang.py --nur-zustand`). Der Rundgang erzeugt die Blockschaltbilder wieder (Knöpfe heißen seit dem 12.12. `zentrale` / `ringe`).

**Einstellungen**
- **Symbole (Pläne und Blockschaltbild) im festen Raster** (To-Do 13.12.2026, Bilder „einstellungen 1 / 2“): Die Vorschau hat eine feste Breite; die Listen „Gruppen“ und „Symbole in …“ rücken nicht mehr, wenn ein Symbol mit längerem Namen gewählt wird.

**Navigation in den Editoren**
- **Plan, Blockschaltbild und jedes Dokument öffnen sich im Rahmen ihrer Herkunft:** Kopf und Seitenmenü der Anlage (Reiter „Pläne“ bzw. „Dokumente“ aktiv) oder der laufenden Inbetriebnahme bleiben stehen; vor dem Titel steht **„← Zurück“** und führt genau dorthin zurück. Die Adressen `#/plan/…` und `#/dokument/…` bleiben. Aus einer Wartung oder einem Auftrag geöffnet, zeigt der Editor vorerst das Menü der Anlage; „← Zurück“ führt trotzdem in die Wartung bzw. den Auftrag.
- **Auch aus der Wartung und aus dem Auftrag:** die Schritte der Wartung bzw. Kopf und Reiter des Auftrags bleiben stehen (`pruefungAnsicht(…, { eigen })`, `auftragSeite(…, eigen)`).
- Für Mitarbeitende: `web/js/rahmen.js: herkunft(zurueck, satz)` (rein), `app.js: rahmenFuer(el, h, reiter)`, `anlageAnsicht(el, id, reiter, unter, eigen)` und `ibnAnsicht(el, id, seite, { eigen })` zeichnen den Rahmen und übergeben den Inhaltsbereich.

**Geänderte Tests (gewolltes Verhalten):** `browser_planeditor_vor`, `browser_plaene_ebenen` (Schalter statt Checkboxen / Dropdown), `browser_doku_anlage` (Zurück-Schaltfläche statt Pfad), `browser_layout` (Matrix statt Tabelle `k-mg`, Steuermatrix unter Anlagentechnik), `browser_liste1212` (Protokoll ohne Abschnitt je Meldegruppe; Matrix im Reiter „Meldegruppen und Melder“), `browser_melderpruefung` (Menü ohne Prüfstände in der Anlagentechnik), `browser_neu12`, `browser_v13`, `browser_ablauf`, `browser_weitere`, `browser_pruefung2` (Matrix statt Tabelle, Auswahl statt Häkchen bei den Hinweisen, Steuermatrix unter Anlagentechnik), `browser_plaene`, `browser_messung` (Plan zuerst als Popup), `browser_blockschaltbild` (Kabeltyp als Auswahlliste). Neu: `tests/liste1312_test.mjs`, `tests/browser_liste1312.py [matrix|technik|planpopup|plaus|raster|bsb|planleiste|adresse|rahmen]`, Ergänzungen in `tests/bsb_regeln_test.mjs` und `tests/plaene_test.mjs`. Dazu: `browser_kontrollliste` (Zeilen statt Komma-Liste), `browser_v13` (Simulation über Zeilen), `browser_blockschaltbild` (Teilnehmerliste ist ein gewolltes `details`), `browser_liste1312` matrix/technik (rechte Spalten → Gruppenkopf).

## Version 1.12.1 – Dokumentation an der Anlage

Release vom 13.12.2026 (PR #26). Version in `server.py`, „Über“, `LIES MICH.txt` und `web/sw.js` STAND auf 1.12.1.

### Dokumentation an der Anlage, Blockschaltbild Ringe aus vorhandenen Daten, Aufklapplisten am Handy (Branch `feature/doku-anlage`)
Rückmeldung vom 13.12.2026 (App).
- **Dokumentation ohne Vorgang und im Nachhinein:** Anlage › Dokumente hat den Reiter **„Dokumentation erstellen“** (zuerst; danach „Dateien“ – bisher „Dokumente“ – und „Pläne“). Dort entstehen dieselben Dokumente wie in der Inbetriebnahme aus den Daten der Anlage: Meldegruppen-, Geräteverzeichnis, Steuermatrix, Blockschaltbilder, „Anlagendokumentation erstellen“ … Gibt es eine (auch abgeschlossene) Inbetriebnahme, kommen deren Angaben dazu (Inbetriebnahmeprotokoll, Messpunkte, Checkliste). Die Übersicht der Anlage hat dafür die Kachel **„Dokumentation“** mit „Dokumentation erstellen“. Dokumente an der Anlage tragen keinen Vorgang (`pruefung: ''`); „zurück“ führt zur Anlage.
- **Blockschaltbild Ringe** war ohne Ringliste der Inbetriebnahme gesperrt. Die Teilnehmer kommen jetzt der Reihe nach aus: der Ringliste der Inbetriebnahme → dem Melderimport an der Anlage → der Ringliste einer früheren Inbetriebnahme → den Meldegruppen der Anlage (je Primärleitung; Reihenfolge nach Top-Adresse, Kurzadresse oder Adresse, sonst nach MG/Nr.). Gesperrt ist der Knopf nur noch, wenn nirgends eine Primärleitung steht – mit Grund im Hinweis. „Ringdaten neu einlesen“ nutzt dieselbe Reihenfolge; ohne Inbetriebnahme führt „Meldegruppen / Import …“ zu den Meldegruppen.
- Der **Melderimport unter Anlagentechnik** behält die Ringliste (Ring, Adresse, Reihenfolge) jetzt an der Anlage (`a.teilnehmer`); bisher nur der Import in eine Inbetriebnahme.
- **Aufklapplisten am Handy** („Mehr ▾“, „⋯“) ragten links aus dem Bildschirm, wenn die Einträge lang waren (z. B. die Reiter der Inbetriebnahme). Sie werden beim Öffnen ins Bild gerückt und brechen lange Einträge um (`web/js/leiste.js: listeEinpassen`).
- Für Mitarbeitende: reine Logik in `web/js/ringquelle.js` (`ringAusText`, `teilnehmerAusGruppen`, `teilnehmerQuelle`), Datenquelle `ringDaten(a, p, entwurf)` in `web/js/dokumenteditor.js`, Kontext der Anlage `anlageDokKontext(a, m)` in `web/js/ibn.js`; `dokListe(el, a, { p, daten, kontext })` trennt den Vorgang, zu dem ein Dokument gehört (`p`), vom Vorgang, aus dem Daten kommen (`daten`). Tests: `tests/ringquelle_test.mjs` (u. a. jede Datei unter `web/js` als Modul lesbar), `tests/browser_doku_anlage.py [liste|doku|ringe]`.

## Version 1.12.0 – Melderprüfung, Liste vom 12.12.2026

Release vom 13.12.2026 (PRs #22–#24 und der Nachtrag „Entwurf per Klick, Lage ohne Doppelboden“ zusammengeführt). Version in `server.py`, „Über“, `LIES MICH.txt` und `web/sw.js` STAND auf 1.12.0.

### Melderprüfung: Klickfolge, Menü, Symbole, Filter, Zusammenfassungen (Branch `feature/melderpruefung`)
Auftrag vom 13.12.2026; Festlegungen in `docs/superpowers/plans/2026-12-13-melderpruefung-plan.md`. Gilt für Wartung, Inbetriebnahme und Meldertausch.
- **Keine Vorauswahl mehr** („Klick setzt: …“ entfällt). Ein **einfacher Klick** schaltet weiter: geprüft → Mangel → nicht möglich → offen – ohne Fenster.
- **Menü am Melder** (Rechtsklick, am Handy lange drücken, Menütaste; Pfeiltasten, Escape): ✓ geprüft · ✗ Mangel … · Prüfen nicht möglich … · nicht prüfpflichtig (nur Wartung) · offen · Bemerkung … · Auf Plan zeigen · Notiz. „Mangel …“ öffnet die Mangelaufnahme wie bisher, „Prüfen nicht möglich …“ fragt nach einer Bemerkung. „Bemerkung …“ ergänzt sie nachträglich (beim Mangel: „Mangel beschreiben …“ = Mangelaufnahme).
- **Ganze Gruppe:** „⋯“ am Gruppenkopf (oder Rechtsklick auf den Kopf): alle offenen geprüft · Mangel … (ein Mangel für die Gruppe) · Prüfen nicht möglich … · nicht prüfpflichtig · zurücksetzen.
- **Mangel per Klick** wird beim Abschließen aus der Matrix angelegt („MG 3 / Melder 1: <Bemerkung>“; ganze Gruppe mit gleicher Bemerkung = ein Mangel). Wo am Melder oder an der Gruppe schon ein Mangel offen ist, entsteht kein zweiter. Wird von „Mangel“ weitergeklickt, ist ein in dieser Prüfung aufgenommener Mangel ohne Rückfrage zurückgenommen.
- **Symbole:** Jeder Melder zeigt in der Matrix das Symbol seines Meldertyps, darunter Nummer und Zeichen des Stands – in Wartung, Inbetriebnahme (Prüfung und Anlage) und Anlagentechnik › Melder-Matrix. Ein gelber Punkt kennzeichnet Melder mit Bemerkung.
- **Filter** über der Matrix: Freitext (Gruppe „3“ oder „1-5“, Melder „3/2“, Typ, Ort, Text der Gruppe, Bemerkung – mehrere Wörter müssen alle passen) und Auswahl Stand, Meldertyp, Primärleitung. Gruppen ohne Treffer sind ausgeblendet; der Filter bleibt beim Abhaken bestehen.
- **Zusammenfassungen** unter der Matrix: nach Meldertyp und nach Primärleitung (Melder, geprüft, Mangel, nicht prüfbar, früher im Jahr, offen, Summe); sie folgen dem Filter.
- **Entwurf der Inbetriebnahme** (Inbetriebnahme › Anlage, Antwort vom 13.12.2026: „genau so übernehmen“): Auch hier entfällt die Vorauswahl „Klick auf einen Melder: …“. Ein Klick auf einen Bestandsmelder schaltet in Umbau (in Inbetriebnahme holen) → getauscht → zurück in den Bestand; Rechtsklick öffnet das Menü mit diesen drei Ständen, „Melder der Gruppe bearbeiten …“ und „Auf Plan zeigen“; „⋯“ am Gruppenkopf setzt die ganze Gruppe. Neue Melder schaltet der Klick nicht.
- **Lage am Melder ohne „Doppelboden“** (Antwort vom 13.12.2026: „Doppelboden und ZB sind dasselbe“): Auswahl nur noch ZD Zwischendecke und ZB Zwischenboden – in Anlagentechnik und Inbetriebnahme. Vorhandene Angaben „Doppelboden“ erscheinen als ZB (Auswahl, Dokumente, Pläne).
- **Protokolle** (Wartung, Inbetriebnahme): Tabelle der Melder mit Bemerkung und aller „Prüfen nicht möglich“ / „nicht prüfpflichtig“.
- Daten: Das Ergebnis eines Melders (`m_<mg>[nr]`) trägt zusätzlich `bem`. Inbetriebnahme kennt jetzt auch `pnm`.
- Für Mitarbeitende: reine Logik in `web/js/melderpruefung.js` (`naechstes`, `passt`, `auswertung`, `melderMaengel`, `bemerkungsZeilen`), gemeinsame Oberfläche in `web/js/meldermatrix.js` (`zelleInhalt`, `filterLeiste`, `anwenden`), Setzen mit allen Nebenwirkungen in `web/js/pruefung.js` (`melderErgebnis`, `melderBemerkung`, `gruppeErgebnis`). Tests: `tests/melderpruefung_test.mjs`, `tests/browser_melderpruefung.py [wartung|gruppe|filter|ibn|anlage]`.

### Liste vom 12.12.2026 (Branch `feature/liste-12-12`)
Grundlage: `Lastenhefte/To-Do.txt` (Stand 12.12.2026) und drei Bildschirmfotos; Festlegungen und offene Punkte in `docs/superpowers/plans/2026-12-12-liste-12-12-plan.md`.

**Inbetriebnahme – Prüfpunkte**
- Prüfpunkte „Isolationswiderstand Leitung gegen Erde“ und „Rückmeldungen der angesteuerten Anlagen an der BMZ“ entfernt (`web/katalog.json`, BMA). Laufende Inbetriebnahmen behalten gespeicherte Werte, zeigen und drucken sie aber nicht mehr.
- „Energieversorgung“ und „Netzteile und Akkus“ stehen auf **einer Seite** (ein Reiter, ein Abschnitt im Protokoll, ein Zähler); gespeichert wird wie bisher in `i_energie` und `i_netz`. Der alte Link `…/netz` führt auf die gemeinsame Seite. Gilt für alle Anlagenarten mit beiden Abschnitten.
- **Tabulator durch alle Felder** (Antwort des Auftraggebers vom 13.12.2026): Nach jeder Antwort wird nur noch das Geänderte nachgezogen (Zeilenfarbe, Überbrückungszeit, Zähler im Menü) – der Fokus bleibt stehen; bisher wurde die Seite neu gezeichnet und Tab begann wieder oben. Tab läuft je Zeile OK → Nicht OK → „anderes Ergebnis“ → „Bemerkung“ (→ „manuell erfassen“) und dann zur nächsten Antwort. Wird ein Textfeld mit Tab verlassen, zieht die Seite erst nach dem Fokuswechsel nach (sonst verlor das Zielfeld derselben Zeile den Fokus). Leertaste/Enter = OK, **N** = Nicht OK, **O** = OK, Pfeiltasten wechseln zwischen den beiden Knöpfen.
- „OK“ / „Nicht OK“ ab 700 px Breite 40 px hoch, Häkchen der Checklisten 22 px.
- Allgemein: Knöpfe, Auswahlfelder, Häkchen, Verweise und Köpfe aufklappbarer Blöcke behalten den Fokus, wenn die Seite im Hintergrund neu gezeichnet wird (`web/js/app.js`). Seit dem 13.12. steht er **im selben Zug** wieder: Bisher geschah das über eine Zeitschaltung, und ein Tabulator in der Lücke landete im Menü – beim Durchtabben aller Felder fiel das auf (Test `browser_liste1212` war dadurch unter Last rot).

**Inbetriebnahme › Anlage, Anlagentechnik**
- Inbetriebnahme › Anlage hat **Unterreiter**: Meldegruppen und Melder · Ringe · Netzteile · Steuergruppen · Bereiche · weitere Listen · Zusätzliche Komponenten. Die Ringliste (Reihenfolge, Stapeln) steht unter „Ringe“.
- Neue Feldart **`auswahl`** (`web/js/kern.js`): Auswahlliste mit „anderer Wert …“ (wird zum Textfeld). Verwendet für Akku-Hersteller, Akkutyp (folgt dem Hersteller), Nennkapazität (übliche Ah-Werte plus die der hinterlegten Akkutypen) und Steuerungsart. Für eigene Dialoge: `['feld', 'Name', 'auswahl', { werte: [...] }]`; Werte per Programm setzt `feldSetzen(el, wert)`.
- **Bereiche als Baum** (`web/js/bereiche.js`, rein und getestet): Feld `eltern` (übergeordneter Bereich), `notiz` (mehrzeilig, ersetzt „Bemerkung“), `geraete` (Netzteile, Steuergruppen, Gerätelisten, zusätzliche Komponenten als `'netz:<id>'`, `'steuer:<id>'`, `'s<seite>:<id>'`, `'gl:<id>'`). Anzeige eingerückt, „＋ Unterbereich“ je Zeile; beim Löschen rücken Unterbereiche auf. In Anlagentechnik › Bereiche und im Entwurf der Inbetriebnahme.
- **Meldegruppen und Melder ohne Komma-Listen** (Rückmeldung 13.12.2026, `web/js/anlage.js`):
  - **Meldegruppe anlegen/bearbeiten:** Die Melder stehen als Felder im Dialog – vorhandene als Knöpfe (antippen = entfernen, noch einmal = behalten), weitere als „Nr. von – bis“ mit „＋ Hinzufügen“. Kein Feld „Melder-Nummern: 1-12, 15“ mehr. Primärleitung als Auswahlliste der vorhandenen Ringe (mit „anderer Wert …“), Meldertyp mit Gruppenüberschriften.
  - **Mehrere anlegen:** Tabelle mit einer Zeile je Gruppe (MG, Zahl der Melder, Meldertyp, Text, Primärleitung) statt Textzeilen `12; 8; ORM; …`. „Reihe eintragen“ füllt die Tabelle für „MG von – bis“ mit gleichen Angaben; „＋ Zeile“ übernimmt Meldertyp und Primärleitung der letzten Zeile. Doppelte Gruppen werden gemeldet statt still übergangen.
  - **Auswahl und Sammelaktionen:** Häkchen je Gruppe (Umschalt-Klick wählt einen Bereich, Häkchen im Kopf alle) oder „MG von – bis“; für die Auswahl: Primärleitung zuweisen, Art / Meldertyp, Melderalter (Monat und Jahr, wahlweise nur „Melder Nr. von – bis“), Austauschfrist, Löschen. Das ersetzt „Zuweisen-Modus“, „Primärleitungen zuordnen“ (Textzeilen `Ring 1 = 1-12`) und „Melderalter eintragen“ (Gruppen- und Melderbereiche als Text).
  - Derselbe Melder-Feldblock steht im Entwurf der Inbetriebnahme („Meldegruppe im Entwurf“): `melderWahlHtml(nrs, { von, bis })` / `melderWahlLesen(dialog)`.
  - **Meldegruppen auswählen statt eintippen** (Antwort vom 13.12.2026, `web/js/gruppenwahl.js`): Am **Bereich** (Anlagentechnik und Entwurf der Inbetriebnahme) und bei **„In Inbetriebnahme holen …“** stehen die vorhandenen Meldegruppen als Kacheln zum Antippen, dazu „Gruppe von – bis“, „Alle“ und „Keine“. Am Bereich lassen sich noch nicht angelegte Gruppen vormerken (gestrichelt). „Holen“: Melder „alle der gewählten Gruppen“ oder „nur Nr. von – bis“; die Auswahl eines Bereichs markiert dessen Gruppen. Für eigene Dialoge: `gruppenWahlHtml(alle, gewaehlt, { frei, bereiche })` / `gruppenWahlLesen(dialog)`; reine Teile `gruppenKacheln`, `reihe` in `web/js/bereiche.js`.
- Anlagentechnik hat den Unterreiter **„Melder-Matrix“**: alle Melder je Gruppe mit dem Prüfstand des laufenden Jahres; Klick öffnet die Melder der Gruppe.
- Foto 1: „＋ Neu im Entwurf“ steht in der Titelzeile seines Reiters; Kopf einer Meldegruppe in zwei ruhigen Zeilen (MG · Marke · Text / Knöpfe).

**Pläne**
- Symbole in **Gruppen** (Meldertypen, dann die BHE-Gruppen) in allen Auswahllisten; Knopf **„Symbol wählen …“** öffnet ein Fenster mit allen Symbolen als Bild, nach Gruppen, mit Suche (`web/js/symbolwahl.js`) – im Marker-Dialog und im Blockschaltbild.
- **Ordnung der Symbole** (Rückmeldung 13.12.2026): Die Meldertypen des Programms stehen in der Gruppe „Brandmelder“ (keine eigene Gruppe mehr); BHE-Symbole mit demselben Zeichen wie ein Meldertyp (RMO = ORM, NAM = DKM …) sind in der Vorgabe ausgeblendet. Unter **Einstellungen › Auswahllisten › Symbole** lassen sich Gruppen anlegen, umbenennen und ordnen, Symbole ordnen, in eine andere Gruppe legen und aus- oder einblenden; „Vorgabe wiederherstellen“ setzt alles zurück. Gespeichert im Datensatz `einstellung/listen`, Feld `symbole` (`{ gruppen: [{ name, kuerzel }], aus }`); neue Symbole späterer Versionen erscheinen in ihrer Vorgabe-Gruppe (`symbolOrdnung`, `symbolGruppen`, `symbolEinstellung` in `web/js/plaene.js`).
- Zusatz „Doppelboden“ ist nicht mehr wählbar (vorhandene Marker zeigen ihn weiter).
- **Messpunkte:** eigene Voreinstellungen (Messart Schallpegel/STIPA, „ohne Rückfrage setzen“ oder Messwerte gleich eintragen). Der Dialog fragt Ort, Schlafraum, Ruhe- und Alarmschallpegel bzw. STI – keine Adresse/SN mehr. Läuft für die Anlage eine Inbetriebnahme, steht der Messpunkt zugleich in deren Messliste (Reiter Schallmessung) und beide zeigen dieselben Werte; ohne laufende Inbetriebnahme bleiben die Werte am Marker. Schallpegel und STIPA zählen getrennt. Ein Messpunkt aus der Messliste („Auf Plan setzen“) wird ohne weitere Rückfrage gesetzt.
- „Voreinstellungen“ ein-/ausklappen: Der Zustand wird sofort beim Antippen gemerkt (sprang zurück, wenn gleich danach neu gezeichnet wurde); eingeklappte Bereiche blenden ihren Inhalt jetzt in jedem Browser aus (Firefox zeigte die Felder weiter).
- Foto 2: Werkzeug des Plans in drei benannten Zeilen – Ansicht · Setzen · Ebenen.

**Dokumentation**
- **Blockschaltbild Zentrale/Peripherie** und **Blockschaltbild Ringe** sind zwei Dokumente (`bild.teil = 'allgemein' | 'ringe'`); vorhandene Blockschaltbilder bleiben, wie sie sind. „Ringe“ entsteht ohne Rückfrage aus der Ringliste (ohne Position in Reihenfolge der Liste).
- Blockschaltbild Ringe: **„Ringdaten neu einlesen“** übernimmt Verlauf und Teilnehmer neu aus der Ringliste – Symbole, Bezeichnungen, Abschnitte, Ein-/Ausgänge, Ringnummer, Zentrale und Kabelangaben bleiben; „Ringliste / Import …“ führt zum Reiter Ringe der Inbetriebnahme; im Menü eines Ringteilnehmers „◀ früher“ / „später ▶“.
- **Regeln der Zeichnung** (Rückmeldung 13.12.2026, Bilder „Blockschaltbild – Leitungen“): Auf den Blättern kreuzen sich keine Leitungen, und Schriften überlappen weder einander noch eine Leitung.
  - Ein **zusätzliches Kabel** (neben dem Baum Zentrale → Geräte) wird nur geführt, wenn es nichts kreuzt und keine Schrift verdeckt. Sonst steht es am Gerät als **kurzer Pfeil mit Kabel, Kommentar und dem Namen des anderen Endes** („NYM-J 3×1,5 · von Unterverteilung“) – immer bei den nicht näher bestimmten Anschlüssen Unterverteilung, Netzwerk und Potentialausgleich (dort steht nur am Gerät etwas) und bei einem Ziel auf einem anderen Blatt (mit „Blatt-Nr.“); zwischen zwei eingezeichneten Geräten an beiden. Die Pfeile lassen sich wie jedes Kabel antippen und bearbeiten.
  - Verweise der Zentrale (anderes Blatt, abgekürzte Kabel) stehen in **eigenen Zeilen unter den Geräten** – bisher lagen sie auf den Leitungen der untersten Geräte.
  - Mehrere Verbindungen zwischen zwei Zentralen: Klammern ineinander, Beschriftungen untereinander daneben (lagen übereinander).
  - Mehrere Kabel zu einem eingerückten Gerät: jedes in eigener Bahn, die tieferen weiter links (kreuzten die oberen); Kabel und Kommentar dann in einer Zeile über der Leitung.
  - Querverbindung zweier Geräte: vom unteren Rand des oberen zum oberen Rand des unteren Geräts (kreuzte die Leitung des unteren).
  - `blattKonflikte(inhalt)` in `web/js/blockschaltbild.js` prüft ein Blatt (Kreuzungen, überlappende Schrift); `blaetter()` liefert das Ergebnis je Blatt als `konflikte`. Der Editor nennt verbleibende Verstöße über dem Bild. Test: `tests/bsb_regeln_test.mjs` (23 Prüfungen, zuerst 12 rot).
- **Netzwerk** und **Bedienteile** beginnen ohne Textdialog mit einem Startbild und werden wie das normale Blockschaltbild im Editor aufgebaut (＋ Zentrale, ＋ Gerät, ＋ Kabel).
- Druck/PDF eines Blockschaltbilds: **nur die Blätter** – keine Kopfleiste, kein Seitenfuß, keine Revisionstabelle.
- **Schallmessprotokoll** beginnt mit den Prüfpunkten der Schallmessung (Ergebnis, Bemerkung), dann die Messwerte.
- **Prüfprotokolle:** Meldegruppen mit gleichem Ergebnis stehen in einer Zeile („Meldegruppen 1–12, 14“); einzeln nur Gruppen mit „Nicht OK“, Mangel, Bemerkung oder nur teilweise geprüften Meldern (`web/js/zusammenfassung.js`). Inbetriebnahme- und Wartungsprotokoll.
- **Ablage beim Auftragsabschluss** (`web/js/auftragablage.js`): Wird ein Auftrag auf den letzten Status gesetzt, fragt ein Dialog; danach sind die offenen Dokumente des Auftrags fertiggestellt und als PDF an der Anlage abgelegt, und je Plan liegt ein Planstand (gesperrte Kopie mit Meldern, Messpunkten und Messwerten) unter Anlage › Pläne › Planstände. Notizen auf den Plänen nur, wenn das Häkchen gesetzt wird. Auch von Hand: Auftrag › Übersicht › „An der Anlage ablegen …“.
  - **Rückfrage zu den Dokumenten** (Antwort vom 13.12.2026): Der Dialog fragt „Dokumente jetzt fertigstellen?“ mit Ja/Nein **ohne Vorauswahl**; ohne Antwort wird nichts abgelegt. Bei „Nein“ bleiben die Dokumente offen und bearbeitbar, die Planstände werden trotzdem abgelegt; der Auftrag nennt die noch offenen Dokumente.
  - **Planstand mit Revisionsnummer** (Antwort vom 13.12.2026): Jeder Planstand trägt je Plan eine fortlaufende Nummer ab **R00** (Feld `rev`, im Namen „EG – Planstand R01 · 13.12.2026“ und als Marke unter Anlage › Pläne › Planstände). Ältere Planstände ohne Nummer werden nach der Reihenfolge ihrer Ablage gezählt; eine vergebene Nummer wird nicht wiederverwendet (`planstandRev`, `planstandRevVon`, `planstandRevText` in `web/js/plaene.js`).
- Foto 3: Abstand zwischen den beiden Knopfzeilen „Aus den Daten erzeugen“.

**Für Mitarbeitende**
- Tests: `tests/liste1212_test.mjs` (rein) und `tests/browser_liste1212.py [ibn|anlage|plan|doku|symbole|gruppen]`.
- `planstandKopieren(aid, grund, { plaene, ohneNotizen, extra })`, `dokFertigstellen(id)`, `ringeNeuEinlesen(bild, teilnehmer)`, `ringSchieben(bild, id, ±1)`, `bildTeil(bild, teil)` sind neu bzw. erweitert.
- Die Lage „Doppelboden“ am Melder entfällt mit der Melderprüfung (Branch `feature/melderpruefung`), da sie dasselbe ist wie ZB.

### GitHub Actions sparsamer, gleiche Prüfungen (Branch `ci/sparsamer`)
- **Kein Doppellauf mehr:** Bisher liefen die Tests bei jedem Push auf einen Zweig mit Pull Request zweimal (einmal für den Push, einmal für den Pull Request). Jetzt nur noch für den Pull Request (`.github/workflows/tests.yml`). Ein Push ohne Pull Request wird nicht mehr getestet – bei Bedarf unter Actions › Tests › „Run workflow“.
- **Veraltete Läufe werden abgebrochen,** sobald ein neuer Push zum selben Pull Request kommt.
- **Browsertests ohne Wiederholung der Node- und Servertests** (die laufen im Schritt davor) und **zu zweit gleichzeitig** – jeder Test hat seinen eigenen Server, Port und Datenordner (`tests/alle.sh`: `--nur-browser`, `PARALLEL=2`); der Test mit Zeitmessung (`browser_import`, Vorschau von 3 000 Zeilen in < 5 s) läuft danach allein. Lokal gemessen: etwa 14 statt rund 30 Minuten.
- **Entwürfe (Draft-PR)** bekommen nur die schnellen Tests; die Browsertests laufen mit „Ready for review“ – vor dem Zusammenführen also immer.
- Nichts entfällt: dieselben Tests, dieselben Pflichtprüfungen („Node- und Servertests“, „Browsertests“), Wiederholung wackeliger Tests wie bisher.
- Zwei Tests, die unter Last wackelten, warten jetzt richtig: `browser_phasenkopf` (Höhe der Abschnittsleiste nach dem Neuzeichnen) und `browser_blockschaltbild` (alle Blätter gezeichnet).
- **Blockschaltbild flackerte beim Neuzeichnen:** Lief im Hintergrund ein Abgleich, war der Editor kurz leer (das Bild wurde erst nach dem Laden von Modul und Logo eingesetzt), und ein überholter Aufruf konnte ein älteres Bild einsetzen. Jetzt bleibt das alte Bild stehen, bis das neue fertig ist; überholte Aufrufe verwerfen sich (`web/js/dokumenteditor.js`, Test in `browser_blockschaltbild`). Fiel als wackelnder Test unter Last auf.
- `MITARBEIT.md`: Hinweise zu den neuen Regeln.

### Vorgänge, Auftrag und Phasen aufgeräumt (Branch `fix/oberflaeche-aufgeraeumt`)
Zweite Prüfung der Oberfläche (12.12.2026): alle Reiter der Vorgänge, der Auftrag mit allen Phasenarten und Abschnitten, eingeklappte Bereiche und Dialoge – am Handy und am PC.
- **Abschnitte einer Phase am Handy:** „Zeiten“, „Material“ usw. waren abgeschnitten und nur durch Schieben erreichbar; der aktive Abschnitt konnte unsichtbar sein. Jetzt wandert, was nicht passt, nach „Mehr ▾“; der aktive Abschnitt steht immer in der Zeile (`leiste.js`).
- **Auftrag › Übersicht:** die Karte „Verknüpft“ (＋ Vorgang) ist in der Liste „Phasen“ (＋ Phase) aufgegangen – beide zeigten dieselben Vorgänge und öffneten denselben Dialog. Die Phasenliste hat jetzt die Spalte Datum und bei mehreren Anlagen die Spalte Anlage; am Handy kompakte Karten (leere Angaben entfallen). Der Dialog heißt „Phase anlegen“ (`auftrag.js`, `auftragsbuch.js`).
- **Bericht einer Phase:** Titel und Auftragszeile stehen nicht mehr doppelt unter dem Phasenkopf; die Liste der anderen Phasen unter „Folgeschritte“ entfällt dort (sie stehen in den Reitern), die Knöpfe „＋ Unterweisung“ usw. bleiben.
- **Leere Kästen entfernt:** leere Schritt-Navigation in „Mängel“/„Abschluss“ einer Wartung im Auftrag (am PC nahm sie eine ganze Spalte), leere Melder-Matrix in „Prüfung der Melder“.
- **Klärungsfall am Handy:** der lila Strich lief durch den ersten Buchstaben des Feldnamens.
- **Karten am Handy neu geordnet:** Aufgaben (Ankreuzfeld und Titel in einer Zeile, Frist/Termin, Status und „bearbeiten“ in einer Zeile), Stunden und Material („×“ oben rechts statt eigener Zeile, leere Angaben entfallen), Aufmaß (drei Spalten), abzustellende Mängel der Wartung (Ort als Titel, „Abgestellt“ neben „Festgestellt“).
- **Schaltflächen gleichmäßig:** drei Knöpfe einer Karte stehen in einer Zeile (bisher zwei und einer darunter); Kopfknöpfe am Handy mit der Hauptaktion zuerst („Abschließen“ über die volle Breite, „Löschen“ zuletzt); „＋ Auftrag“ steht wie in den anderen Reitern vor „Laufzettel einlesen“; Knöpfe in Tabellenzellen und im Fließtext (Einstellungen) haben beim Umbrechen gleiche Abstände; Aktionsknöpfe der Auftragsliste am PC gleich breit; Fußknöpfe der Dialoge mittig beschriftet.
- **Einheitlich:** Stand „offen“ überall als gelbe Marke (Phasenkopf und Phasenliste waren blau, die Auftragsliste zeigte Text).
- Kleinigkeiten: Marken („P-TAB“) brechen nicht mehr buchstabenweise um; die Knöpfe „Aus den Daten erzeugen“ stehen am Handy untereinander (lange Namen brachen mitten im Wort um); Gruppenkopf der Melder-Matrix in einer Zeile; „Klick setzt:“ mit der Auswahl darunter; Felder der Inbetriebnahme und „Weiterer Punkt …“ am Handy über die volle Breite; Hinweis zum Anlegen unter statt über der Liste.
- **Prüfung erweitert** (`tests/layout_pruefer.py`, `tests/layout_rundgang.py`): misst jetzt auch die Schaltflächen (gleiche Höhe, gleiche Linie, Abstände, umbrochene Zeilen), klappt eingeklappte Bereiche auf und besucht einen Auftrag mit allen Phasenarten samt Abschnitten.
- **Nicht geändert:** die Knöpfe „Protokoll ansehen / Löschen / Abschließen“ eines Einsatzes stehen weiter nur im Abschnitt „Bericht“ (bei Inbetriebnahme und Wartung im Phasenkopf).

## Version 1.11.0 – Blockschaltbild, Plan-Editor, Layout

Release vom 12.12.2026 (PRs #11–#19 zusammengeführt). Version in `server.py`, „Über“, `LIES MICH.txt` und `web/sw.js` STAND auf 1.11.0.

### „Mehr ▾“ bleibt beim Neuzeichnen offen (Branch `fix/mehr-offen-neuzeichnen`)
- Zeichnete der Abgleich die Seite im Hintergrund neu, während „Mehr ▾“ einer Reiterleiste offen war, ging die Liste zu – ein Tipp auf einen Eintrag ging dann ins Leere. Jetzt bleibt sie offen; Schließen (Tipp daneben, Esc, Eintrag gewählt) und Seitenwechsel schließen sie wie bisher (`leiste.js`). Ursache des wackeligen Tests `browser_leisten`.

### Layout ohne Überlappungen, gleichmäßig angeordnet (Branch `fix/layout-ueberlappungen`)
- **Neue Layoutprüfung** (`tests/layout_pruefer.py`, `tests/layout_rundgang.py`, Browsertest `tests/browser_ueberlappung.py`): Rundgang durch alle Seiten, Reiter und „＋ …“-Dialoge bei Handy-, Tablet- und PC-Breite; meldet Überlappungen, waagerechten Überlauf und abgeschnittenen Text. Der erste Rundgang (1105 Ansichten) fand die Fehler unten.
- **Plan-Editor:** Werkzeugleiste am Handy als Raster mit zwei Spalten (Beschriftung über dem Feld), nichts ragt mehr aus dem Bildschirm; am PC bleiben Beschriftung und Feld zusammen („Darstellung“ rutschte von seiner Auswahl weg). Filter heißt jetzt „nur MG“ (`planeditor.js`).
- **Reiterleisten:** Ist der aktive Reiter allein zu lang (z. B. „Externe Ansteuerungen / Brandfallsteuerung · 5 offen“ in der IBN am Handy), wird er mit „…“ gekürzt; der volle Name steht im Tooltip. Bisher wurde die Seite breiter als der Bildschirm (`leiste.js`).
- **Klärungsliste:** lange Spaltenüberschriften („Importiert / zweiter Datensatz“) brechen um statt in die Nachbarspalte zu laufen.
- **Wiki am Handy und Tablet:** Navigation untereinander statt nebeneinander (die Kategorien wurden seitlich abgeschnitten); beim Lesen eines Artikels sind die Kategorien eingeklappt; Tabellen brechen um statt quer zu scrollen (`wiki.js`).
- **Formulare:** Eingabefelder einer Zeile stehen auf gleicher Höhe, auch wenn eine Beschriftung zweizeilig ist (z. B. „Passwort ändern“); Knopf und Ankreuzfelder im Raster unten bündig.
- **Kacheln** (Anlage › Übersicht u. a.) füllen die Zeile; **Angaben** (Name/Wert) geben der Beschriftung höchstens 45 % – Werte wie „Brandmeldeanlage“ werden nicht mehr mitten im Wort getrennt.
- **Handy und Touch:** kleine Knöpfe in Karten (Bearbeiten, Löschen, Neu …) mindestens 33–36 px hoch und gleich groß; Dokumentkarten mit Ankreuzfeld oben bündig; Auswahl „Kunde“ in den Listen volle Breite; Felder der Inbetriebnahme gleich breit; Hinweise unter „Geltende TAB“ und „Automatisch abmelden“ unter statt neben der Auswahl.
- **Statistik:** kleine Tabellen bleiben am Handy Tabellen, solange sie passen (Klasse `kompakt` in `karten.js`); Tabellen werden jetzt auch zu Karten, wenn sie nur in den Innenabstand ragen.
- Test `browser_v151` (doppeltes Neuzeichnen der Einstellungen) wartet auf das Formular statt einer festen Zeit – scheiterte auf dem langsameren GitHub-Rechner.
- Kennzahlenzeile (Auftrag, Phase) ohne hängende „·“ am Zeilenende; Auftragsnummern und Knöpfe in Tabellen am PC ohne Umbruch; Schrift von Herkunft, Menügruppen und Quartalsfeldern mindestens 11 px (`app.css`, Abschnitt „Layoutprüfung 12.12.2026“).

### Blockschaltbild in Blattform mit Klick-Editor (Branch `feature/blockschaltbild-editor`)
- **Blätter wie die Vorlage** (`web/js/blockschaltbild.js` `blaetter`): Zeichenrahmen A–I / 1–6, Zentrale links mit Nummer („BMZ 1“), Schriftfeld (Erstellt, Bezeichnung, Kunde, Objekt, Blatt-Nr., Kd-Nr., Auftrag). Blatt „Allgemein“ mit allen Zentralen und der Feuerwehrperipherie (FIBS mit FAT, FBF, Prüfmelder; ÜE; FSD; FSE; Zuleitung), danach je Zentrale die Ringblätter: Teilnehmer in Schlangenlinie, 9 je Reihe, Bezeichnung über und MG/Nr. unter dem Symbol, Rückleitung zur Zentrale. Große Ringe laufen mit Marken „Blatt-Nr. n“ über mehrere Blätter, kleine Ringe derselben Zentrale teilen sich ein Blatt.
- **Ring an seiner Zentrale:** je Zentrale des Imports ein Knoten; Ringe verschiedener Zentralen stehen nie auf demselben Blatt.
- **Kabel per Klick** (`web/js/bsbeditor.js`): Kabeltyp, Kommentar, gestrichelt/durchgehend, Farbe (schwarz, rot, grün, blau, orange), Schnellwahl „E30“; im Ring wahlweise für alle Verbindungen. Außerhalb der Ringe „＋ weiteres Kabel“ / „Kabel entfernen“ – mehrere Kabel zwischen zwei Komponenten, jedes einzeln bearbeitbar. Ringleitung neu: schwarz gestrichelt (vorher rot); E30 setzt der Benutzer.
- **Kabelführung:** außerhalb der Ringe je Kabel „von“ und „nach“ wählbar (z. B. ÜG direkt an die Zentrale, FSD an die FIBS), „＋ Kabel“ legt ein Kabel zwischen zwei beliebigen Komponenten (Querverbindung). Ein Kabel lässt sich nur umführen oder entfernen, solange jedes Gerät an einer Zentrale angeschlossen bleibt (`kabelFuehren`, `kabelNeu`, `kabelEntfernbar`).
- **Weitere BHE-Symbole** (`web/js/plaene.js`, jetzt 73): Abgesetztes Bedienfeld (ABF), Anzeigetableau (AT), Registriereinrichtung, Energieversorgung, Netzgerät, Überspannungsableiter, Lampe, Lichtkuppel, Wertbehältnis, EX, ZKZ, ÜMZ sowie Rauch- und Wärmeabzug (RWA, Entrauchungstableau, Lüftertaster, Motoren, Brandschutzklappe) – frei wählbar im Blockschaltbild und im Plan-Editor. Abgesetzte Bedienfelder erhalten das Symbol ABF; ein Gerät, dessen Typ ein BHE-Kürzel ist, bekommt dessen Symbol; „＋ Gerät“ mit Symbolwahl.
- **Geräte per Klick:** Symbol aus Meldertypen und BHE-Symbolen, Bezeichnung, Ein-/Ausgänge (je Zeile ein Pfeil zum bzw. vom Gerät mit Kommentar). FIBS: Bestandteile änderbar. Zentrale: Bezeichnung, Nummer, Zusatz. Gerät im Ring entfernen: der Ring bleibt geschlossen.
- Symbole der Melder kommen beim Erzeugen aus dem Entwurf (Meldertyp) statt aus dem Typnamen des Herstellers.
- **Druck:** je Blatt eine Seite, um 90° gedreht (A4 hoch); die Kopfdaten-Tabelle entfällt (Schriftfeld). „Neuer Stand“ eines Blockschaltbilds bleibt bearbeitbar (`dokstand.js`).
- Vorhandene Blockschaltbilder werden in der neuen Form gezeichnet und dabei umgestellt (`bildUmstellen`): je Zentralennummer der Ringe eine Zentrale, Ringleitungen an ihre Zentrale; rote Ringleitung bleibt rot. Gespeichert wird die Umstellung beim nächsten Bearbeiten (Druckseiten dann neu).
- Review-Korrekturen: „Allgemein“ läuft bei vielen Geräten über Folgeblätter (Zentrale mit „(Fortsetzung)“, Kabel zum Elterngerät mit „Blatt-Nr.“); Netzwerk-Verbindungen über Blattgrenzen mit Verweis; Kennungen der Zentralen eindeutig (z. B. „1.1“ und „11“); Kommentare an Ein-/Ausgängen und Ringkabeln auf zwei Zeilen, Tooltip mit vollem Text; Trefferlinie der Kabel bleibt beim Überfahren breit (`app.css`); Gerät ohne Typ zeigt nicht mehr die interne Kennung; beschädigte Daten lassen die Zeichnung nicht abstürzen.
- **Rückmeldung des Auftraggebers vom 11./12.12.2026 eingearbeitet** (Branch `feature/blockschaltbild-rueckmeldung`; der erste Stand ist mit PR #16 in `main`):
  - **Feuerwehrperipherie neu vorbelegt:** BMZ – FSD-Adapter (SDA) – FSD (J-Y(St)Y 4×2×0,8); FSD-Heizung (Netzteil) – FSD-Adapter; BMZ – FSE; BMZ – Feuerwehr-Blitzleuchte; **ÜE direkt an der Zentrale** (weiter über „Kabel von/nach“ umführbar). Keine Rückmeldeleitung ÜE – Adapter (Wunsch des Auftraggebers). Bestehende Bilder bleiben unverändert.
  - **Neue Symbole** (`web/js/plaene.js`, jetzt 76): FSD (Schlüssel), FSE (Schlüsselloch), FSD-Adapter „SDA“, **Blitzleuchte allgemein (BL)** und **Feuerwehr-Blitzleuchte (FBL)**; FSD-Heizung als Netzgerät (NG). Eigene Zeichnungen: Bildinhalt der Zeichen nach DIN 14034-6 / VdS 2135 war nicht nachprüfbar, für FSD-Adapter und -Heizung gibt es kein Normzeichen. Alle Symbole sind bei „＋ Gerät“ und im Gerätemenü frei wählbar.
  - **FIBS als Gruppe oder einzeln:** Wahl beim Erzeugen; später im Menü der Gruppe „Einzeln darstellen“ bzw. Knopf „FIBS als Gruppe“ (`gruppeAufloesen`, `gruppeBilden`). Kabel gehen dabei nicht verloren.
  - **Ring ↔ Zentrale:** Zuordnung kommt aus dem Import und ist von Hand änderbar – Ringname antippen (Zentrale, Ringnummer); „＋ Zentrale“ legt weitere Zentralen an, eine leere Zentrale lässt sich entfernen. Ohne Zentralennummer im Import heißt die Zentrale „BMZ 1“.
  - **Ein-/Ausgänge direkt an der Zentrale** (Menü der Zentrale; Pfeile mit Kommentar auf dem Blatt „Allgemein“). **Im Ring** stehen Eingänge über und Ausgänge unter dem Symbol; die Reihe wird dafür höher.
  - **Melder im Ring nur mit MG/Nr.** beschriftet (Bezeichnung/Ort im Tooltip); Module, Signalgeber und Zusatzgeräte behalten ihre Bezeichnung.
  - **Abschnitte** (z. B. „1. Obergeschoss“): im Gerätemenü eines Ringteilnehmers; ab dort neue Reihe mit Trennlinie und Überschrift.
  - **Firmenlogo im Schriftfeld** (Vorlage „Logo“ aus den Einstellungen) statt des Firmennamens – im Editor und im Druck (`logoEinsetzen`, nur Bilddaten).
  - **Reihenfolge** der Geräte außerhalb der Ringe mit ▲/▼ im Gerätemenü; **Zoom** der Blätter (−/＋/Einpassen, Strg+Mausrad).
  - „＋ weiteres Kabel“ speichert vorher die Eingaben des offenen Menüs; von Hand ergänzte Dokumentblöcke (Text, Tabelle, Unterschrift) bleiben beim Bearbeiten des Bilds erhalten; Zuleitung 230 V durchgehend gezeichnet; lange Ketten bleiben im Rahmen (ab der vierten Ebene senkrecht); Kommentar am ersten Kabel nach einem Blattwechsel; Schrift etwas größer.
  - Entfernt man ein Gerät, an dem weitere Geräte hängen, werden deren Kabel an das übergeordnete Gerät gehängt.
  - **Nicht umgesetzt:** freies Verschieben der Geräte mit der Maus (nur Reihenfolge ▲/▼) – die Blätter werden weiter aus dem Bild gesetzt, damit sie nach einem neuen Import neu erzeugbar bleiben.
- Entwurf/Plan: `docs/superpowers/specs/2026-12-11-blockschaltbild-blaetter-design.md` (mit Nachtrag 12.12.2026), `docs/superpowers/plans/2026-12-11-blockschaltbild-blaetter-plan.md`.
- Übernahme einer Fremddatenbank: Ergebnis zusätzlich als Hinweis (die Karte wird beim Abgleich neu gezeichnet; `browser_v13` war dadurch zeitabhängig).
- Tests: `blockschaltbild_test` (Modell, Blätter – ersetzt die Tests des alten Layouts), `browser_blockschaltbild` (Editor), `dokstand_test`, `plaene_test` (weitere Symbole).

### Plan-Editor: Voreinstellungen, Beschriftung, Zoom (Branch `feature/planeditor-voreinstellungen`)
- **Voreinstellungen vor dem Setzen** (`web/js/planeditor.js`): Meldertyp, Meldegruppe und Meldernummer (getrennte Felder), „danach Nr. + 1 / MG + 1 / gleich lassen“, Zusatz, Darstellung. Mit Meldertyp und „ohne Rückfrage setzen“ legt jedes Antippen sofort einen Marker an und zählt weiter; sonst öffnet der Dialog vorbelegt.
- **Marker für Melder, die es noch nicht gibt**: MG/Nr. wird nicht mehr abgelehnt; der Marker hängt am Schlüssel und verknüpft sich, sobald der Melder angelegt ist. MG/Nr. am Marker nachträglich änderbar; doppelte Melder auf einem Plan weiter abgelehnt.
- **Beschriftung im Plan**: keine / MG/Nr. / MG/Nr. und Notiz. Lange Notizen am Marker gekürzt („…“), vollständig unter „Notizen auf dieser Seite“ (antippen öffnet den Marker).
- **Adresse/SN am Marker** (frei, höchstens 6 Zeichen): im Dialog und in den Details, im Plan als eigene Zeile, getrennt ein-/ausblendbar. Muss nicht eindeutig sein; doppelte Werte innerhalb der Anlage werden gemeldet und im Plan markiert – abschaltbar („Hinweis bei doppelter Adresse/SN“, bleibt auf dem Gerät). `plaene.js` `adrPruefen`, `doppelteAdr`.
- **Zoom**: ＋/−, Einpassen, zwei Finger, Strg + Mausrad; Plan durch Ziehen verschieben. Marker wachsen beim Zoomen nur mäßig mit.
- **Ebenen löschen** (auch feste Ebenen) mit ihren Markern nach Rückfrage (`plaene.js` `ebeneLoeschen`).
- Darstellung verständlich benannt: „Symbol des Meldertyps“, „Nummer im Kreis“, „nur Farbpunkt (Plan zeigt das Symbol schon)“.
- Tests: `plaene_test` (meldeRef, weiterzaehlen, beschriftung, ebeneLoeschen, adrPruefen, doppelteAdr), neu `browser_planeditor_vor`; `browser_plaene` an MG/Nr. getrennt angepasst. `tests/alle.sh` zeigt bei einem Fehler die letzten Zeilen des Protokolls (auch in GitHub Actions lesbar).

### TAB nach Postleitzahl (Branch `feature/tab-plz`)
- **TAB-Vorschlag aus der Postleitzahl** des Objekts (`web/js/tab.js` `profilAusPlz`, `web/tab.json` Felder `plz`, `plzHinweis`, `plzPruefen`): rund 270 PLZ für 15 TAB-Gebiete. Reihenfolge: Vorgang → Objekt → eigene Zuordnung (PLZ, dann Ort) → PLZ → Ort → keine. Objekt ohne Adresse: PLZ/Ort des Vertragskunden.
- Grenzfälle: 30669 (Flughafen, Stadt Langenhagen) → Region Hannover mit Hinweis; 31139 und 31141 (Hildesheim/Diekholzen) ohne PLZ-Zuordnung – der Ort entscheidet, Hinweis in Checkliste und Objekt. Namensfallen „Isernhagen-Süd“ (Stadt Hannover) und „Hannover-Flughafen“ ergänzt.
- **Neues Profil Landkreis Holzminden**: TAB des LK Hameln-Pyrmont (12/2021) mit Konzessionär Siemens. Hameln-Pyrmont: Stand-Hinweis (Kreisseite nennt Fassung 2026), Konzessionär Bosch.
- Einstellungen → TAB-Zuordnung: eigener Eintrag nimmt PLZ (5 Ziffern) oder Ort; mitgelieferte Liste zeigt PLZ und Orte.
- PLZ-Zuordnung und Konzessionäre vom Auftraggeber bestätigt (11.12.2026).
- Tests: `tab_test` (PLZ, Grenzfälle, Vorrang), `browser_tab_checkliste` (Vorschlag aus PLZ, eigene PLZ-Zuordnung).

### Symbole nach den BHE-Kürzeln (Branch `feature/bhe-symbole`)
- `web/js/plaene.js`: Symbolliste mit 55 Komponenten nach den BHE-Zeichensymbolen (Brandmelder, Signalgeber, Zentralen und Busmodule, Feuerwehrperipherie, Steuerung), **im Programm nachgezeichnet** (`BHE_SVG`, 24×24). Meldertypen des Programms zeigen das Symbol ihres BHE-Kürzels (z. B. ORM → RMO, DKM → NAM); TM (technischer Melder) behält sein Symbol.
- Plan-Editor: „Symbol tauschen“ bietet Meldertypen und alle BHE-Komponenten. „TM“ bleibt der technische Melder; der BHE-Türhaltemagnet heißt hier THM.
- Tests: `plaene_test` (Symbolliste).

### Nacharbeiten und Reiterleisten (Branch `fix/nacharbeiten`)
- **Reiterleisten überall einzeilig** (`web/js/leiste.js`): Seitenmenü der Anlage auf schmalen Bildschirmen, Unterreiter (z. B. Anlagentechnik), Reiter der Vorgänge und des Auftrags – was nicht passt, steht unter „Mehr ▾“ wie bei den Vorgängen im Auftrag; der gewählte Reiter bleibt sichtbar. Die Reiterauswahl (Auswahlfeld) im Auftrag auf dem Handy entfällt.
- Dokumente: „Neuer Stand“ nur am neuesten Stand einer Reihe (`dokstand.js`); „Anlagendokumentation erstellen“ fragt vor dem Überschreiben von Hand geänderter Entwürfe (Behalten/Überschreiben).
- Revision einer Unterweisung/Übergabe: Personen behalten Telefon und Berechtigungen, nur die alte Unterschrift entfällt.
- Termine: nur „erledigt“ an einem Serientermin ohne Rückfrage; Termin aus einer Phase mit deren Anlage vorbelegt, Anlage folgt der gewählten Phase.
- Server: Aufgabe ohne Anlage erhält die Anlage ihrer Phase bzw. ihres Auftrags (Sichtbarkeit); die Umstellung `phasen19` ändert abgeschlossene Protokolle nicht.
- Pläne: Ebenenfarbe wird beim Anzeigen geprüft (nur #rrggbb).
- Phase: eine verspätete Dateiliste landet nicht mehr in einer anderen Phase.
- TAB/Checklisten: Rückfrage auch bei „wie Objekt/Ort“, Hinweis ohne geladene TAB-Datei, Zuordnung nur mit Ortsnamen, TAB-Punkte mit Stand gekennzeichnet, alte IBN ohne Abschnitt „Checkliste“.
- Auftrag: Kennzahlen mit Tausenderpunkt korrekt, Links nur auf vorhandene Abschnitte bzw. die Gesamtübersicht; „… abbrechen“ bleibt im Auftrag; abgeschlossene Wartung im Auftrag mit Knöpfen im Kopf.
- Review-Korrekturen: Revision entfernt auch alte PNG-Unterschriften (`signatur.js`); „Mehr“ reagiert nur auf Änderungen an Leisten, bleibt bei fremden Änderungen offen, lässt die Wiki-Navigation in Ruhe, Wischen und „‹ ›“ kennen die Reiter in „Mehr“ (`leiste.js`, `wischen.js`, `tasten.js`); Server bindet die Anlage einer Aufgabe immer an ihre Phase; neuer Stand mit übernommenem Inhalt bleibt „von Hand geändert“ (`dokstand.js`).
- Hinweis Bestand: Aufgaben, die vor dieser Version ohne Anlage entstanden sind, bleiben ohne Anlage; auf Servern, die schon mit 1.9.0/1.10.0 umgestellt wurden, wirkt die Korrektur an `phasen19` nicht rückwirkend.
- Tests: Browser- und Kopplungstests werden bei Fehler einmal wiederholt (`tests/alle.sh`, abschaltbar mit `WIEDERHOLEN=0`; wackelige Tests am Ende gesammelt genannt), längere Wartezeiten; neu `browser_leisten`, `browser_nacharbeiten`, `browser_phase_dateien`; erweitert `dokstand_test`, `signatur_test`, `plaene_test`, `server_test_v19`, `browser_dokumentation`, `browser_termine_serie`.

## Version 1.10.0 – TAB der Feuerwehr, aufgeräumte Aufträge

Release vom 11.12.2026 (PRs #6–#9 zusammengeführt). Version in `server.py`, „Über“, `LIES MICH.txt` und `web/sw.js` STAND auf 1.10.0.

### Abhängige Auswahllisten, Quellen nur aus Normen (Branch `feature/listen-quellen`)
- **Abhängige Listen** (`web/js/listenwahl.js`, `web/js/kern.js`): „Typ der Zentrale“ zeigt nur die Typen des gewählten Herstellers (BMA- bzw. EMA-Herstellerliste), ebenso „Typ“ der Übertragungseinrichtung und „Akkutyp“ nach dem Akku-Hersteller; ohne bzw. mit unbekanntem Hersteller alle Typen. Freie Eingabe bleibt möglich.
- **Quellen der Prüfpunkte** (`web/katalog.json`, Werkzeug `tools/katalog_quellen.mjs`): nur noch Normen und offizielle Dokumente (DIN, DIN EN, DIN VDE, VdS, AMEV, TAB, MLAR, Maschinenrichtlinie). Firmenformulare (Servex), Herstellerangaben (Esser, Hekatron, Hertek, Honeywell, Jockel, Sauter, Wahl+Co …), Fachbücher und „Vorschlag“ entfallen; 228 Angaben geändert, 177 ganz entfernt.
- Tests: `listenwahl_test`, `browser_listenwahl`, `katalog_test` (Quellenprüfung).

### Aufträge und Vorgänge aufgeräumt (Branch `feature/auftrag-oberflaeche`)
- **Kompakter Phasenkopf** (`web/js/auftrag.js`): Name, Status, Datum, Anlage; darunter Kunde › Objekt, Techniker und die geltende TAB; die Knöpfe des Vorgangs (Protokoll ansehen, Drucken …, Abbrechen im Menü „⋯“) stehen im Kopf, in jedem Abschnitt gleich.
- **Eine Abschnittsleiste** ohne Umbruch: Hauptabschnitte je Phasenart sichtbar, der Rest unter „Mehr ▾“ (`web/js/phasen.js` `teilen`). Inbetriebnahme und Wartung im Auftrag ohne eigenen Titel; ihre Seitenleiste erscheint nur noch bei den Prüfpunkten bzw. Prüfschritten, ohne doppelte Einträge (`web/js/ibn.js`, `web/js/pruefung.js`). Eigenständige Seiten unverändert.
- **Überblick**: Kennzahlenzeile statt Kacheln (0 grau, offene Mängel und Überfälliges rot, Zahlen verlinkt), Karte „Als Nächstes“ mit Terminen und offenen Aufgaben (`web/js/phasenteile.js`).
- **Auftrag-Seitenleiste**: Gruppe „Phasen“ mit Statuspunkt; auf dem Handy eine Reiterauswahl statt des Streifens.
- Tests: neu `browser_phasenkopf`; angepasst `browser_auftrag_phasen`, `browser_neu12` (Abschnitte unter „Mehr“, Kennzahlenzeile, Handy-Auswahl, Schrittleiste ohne Mängel/Abschluss).

### TAB der Feuerwehr in den Checklisten, Checkliste „Abnahme & Aufschaltung“ (Branch `feature/tab-checklisten`)
- **TAB-Profile** (`web/tab.json`, `web/js/tab.js`): Stadt Hannover, Region Hannover, LK Schaumburg, LK Hameln-Pyrmont, Stadt Hameln, LK Peine, Braunschweig, LK Celle, LK Gifhorn, Stadt und LK Hildesheim, Salzgitter, Wolfsburg, LK Nienburg (keine TAB gefunden) – mit Stand, Quelle und eigenen Prüfpunkten; Warnhinweis bei alten oder nur teilweise ausgewerteten TABs.
- **Geltende TAB**: am Objekt wählbar (`web/js/objekt.js`), sonst aus dem Ort vorgeschlagen; in jeder Checkliste per Auswahlmenü für den Vorgang änderbar, „als Standard für das Objekt“ übernehmbar (`web/js/phasenteile.js`). Die Punkte der TAB werden ergänzt (vorangekreuzt, Abwahl mit Begründung) und allgemeine Texte angepasst. Beim Abschluss wird die TAB festgeschrieben; Protokolle nennen sie.
- **Eigene Zuordnung der Orte** (Einstellungen › Checklisten, Einstellung `tabzuordnung`): Ort → TAB, geht der mitgelieferten Zuordnung vor; „Keine TAB“ schaltet einen Vorschlag ab.
- **Inbetriebnahme: Checkliste „Abnahme & Aufschaltung“** (neuer Abschnitt der IBN): „Unterlagen vor Beginn“, „Übergabe und Abnahme“, „Aufschaltung an die Feuerwehr“, „Dokumentation“ stehen dort statt in den Prüfpunkten (nur neu angelegte IBNs, Merkmal `ckab`); Eingabefelder (z. B. ÜE-Nr.) bleiben; Anzeige, ob die Unterweisung im Auftrag abgeschlossen ist. In Einstellungen › Checklisten bearbeitbar.
- **Zugehörigkeit der Punkte geprüft** (`web/js/checklisten.js`): Inbetriebsetzung, Funktionsprüfung, SV-Abnahme, Aufschaltung, Probealarm und FSD aus der Übergabe in die IBN-Checkliste; neu „Aushang an der BMZ“ (Übergabe), „FBF/FAT nur Feuerwehr, keine Rückstellung vor Eintreffen“ und „drei eingewiesene Personen“ (Unterweisung).
- **Hinweis zum Update:** Offene Unterweisungen und Übergaben an Objekten mit erkannter TAB zeigen danach die TAB-Punkte, P-TAB-Punkte sind vorangekreuzt; Haken entfernter Punkte entfallen beim Abschluss. Abgeschlossene Vorgänge bleiben unverändert.
- Word-Inbetriebnahmeprotokoll (`web/js/dokument.js`) enthält die Checkliste und die geltende TAB.
- Tests: `tab_test`, `checklisten_test`, `katalog_test`, `phasen_test`, `dokument_test`, `browser_tab_checkliste`; `browser_checkliste` läuft ohne TAB (Objekt mit „Keine TAB“), `browser_dokumentation` prüft den Mangel statt jedes Vorkommens von „Laufkarte“.

## Version 1.9.0 – Auftrag mit Phasen, Katalog-Streichliste

Release vom 11.12.2026 (PRs #1–#4 zusammengeführt). Version in `server.py`, „Über“, `LIES MICH.txt` (Kopf war noch 1.7.0) und `web/sw.js` STAND auf 1.9.0.

### Katalog der Inbetriebnahme: Streichliste freigegeben (Branch `feature/katalog-streichliste`)
- **Streichliste angewendet** (`web/katalog.json`, `docs/superpowers/specs/katalog-streichliste.{json,md}`, `tools/katalog_streichliste.mjs`): 49 doppelte bzw. anderweitig belegte Prüfpunkte entfallen (Energie doppelt zu Netzteilen, „Dokument erstellt“, Unterweisung/Prüfsachverständiger, Reihenfolge der Auslösungen, Verteilerpläne).
- **Anzahlpunkte je Meldertyp bleiben** (BMA m08–m17, EMA m02–m09; `web/js/katalogauto.js`): Anzahl und Ergebnis kommen aus der Melder-Matrix. Mit dem Haken „manuell erfassen“ werden die Werte zu Eingabefeldern und ersetzen die Matrix im Protokoll; ohne Haken gilt wieder die Matrix. Ohne eindeutigen Meldertyp (Sprinkler, Strömung, Funk) bzw. ohne Melder dieses Typs: Hinweis „manuell erfassen“.
- **Schallpunkte im Reiter Schallmessung** (BMA a02–a04, SAA sm1–sm6): werden aus den Messpunkten ausgefüllt (durchgeführt, Grenzwerte 65/75/120 dB(A), 10 dB über Ruhepegel, über 75 dB(A), STIPA durchgeführt, kleinster STIPA-Wert); „nur Kreis A oder B“ von Hand. Überschriebene Messpunkte (mit Bemerkung) gelten als bestanden; automatisch ausgefüllte Punkte erzeugen keine zweiten Mängel neben denen aus Messung bzw. Matrix. Der SAA-Abschnitt „Schallmessung / STIPA“ entfällt in den Prüfpunkten.
- Tests: `katalogauto_test`, `browser_katalog_auto`; `katalog_test` prüft die Freigabe.

### 1.9.0 – Auftrag mit Phasen (Branch `feature/1.9.0-phasen`, Plan `docs/superpowers/plans/2026-12-10-auftragsphasen-1.9.0-plan.md`)
- **Auftrag mit Reitern** (`web/js/auftrag.js`, `web/js/phasen.js`): Übersicht (nur lesen, Kennzahlen, Phasen, nächste Termine), Termine, Pläne, je Phase ein Reiter, Gesamt. Alte Links `#/einsatz/…`, `#/pruefung/…`, `#/ibn/…` eines Vorgangs mit Auftrag öffnen den Phasenreiter (Abschnitt Bericht bzw. Prüfschritte).
- **Abschnitte der Phase** (`web/js/phasenteile.js`): Überblick, Zeiten/Material nur dieser Phase (Buchungen mit `vorgang`), Dokumente (Bezug `vorgang:<id>`, offline in der Warteschlange), Notizen, Bemerkungen (im Protokoll), Mängel (`vorgang` am Mangel). Bericht ohne Arbeitszeit/Material/Neue Mängel (Altwerte als „bisherige Angabe“). Abschluss weist nur die Buchungen der Phase nach.
- **Aufgaben** (`web/js/aufgaben.js`, `lib/phasen.py`, Datenart `aufgabe`): Frist, Material, Termin; Umstellung der To-dos (Marker `phasen19`).
- **Termine und Serien** (`web/js/termine.js`, `web/js/serie.js`, Datenart `terminserie`): Zweck, von–bis, Phase, Bemerkung; Serien mit Teilen und Absagen (`al_<datum>` an der Serie); zentrale Terminübersicht mit Auftrag/Phase und ↻.
- **Pläne beim Objekt mit freien Ebenen** (`web/js/plaene.js`, `web/js/planeditor.js`): Felder `eb_<id>` am Plan, Marker mit `art` und `form` (Linien/Flächen vorgesehen, nicht gezeichnet).
- **Dokumentation** (`web/js/dokstand.js`, `web/js/dokumenteditor.js`, `web/js/dokument.js`): Knöpfe mit Datenlage, „Anlagendokumentation erstellen“, Stände R01 … mit Revisionstabelle und Dateiname `-R01`; neu Unterweisungsprotokoll, Abnahmeprotokoll, Mängelbericht; IBN-Protokoll mit Mängeln der Phase.
- **Checklisten** (`web/js/checklisten.js`, Einstellungen › Checklisten): Unterweisung/Übergabe, Kategorien P/P-TAB/E, Feld je Punkt `ck_<id>`, Festschreiben beim Abschluss; Teilnehmer mit Telefon, schlüssel-/entscheidungsberechtigt.
- **＋ Neu** für Auftrag und Termin.
- Tests: `phasen_test`, `aufgaben_test`, `serie_test`, `dokstand_test`, `checklisten_test`, `server_test_v19`, `browser_auftrag_phasen`, `browser_termine_serie`, `browser_plaene_ebenen`, `browser_dokumentation`, `browser_checkliste`; angepasst (Vorgänge öffnen als Phasenreiter): `browser_auftrag_vorgaenge`, `browser_auftragsbuch`, `browser_neu_anlegen`, `browser_neu12`, `browser_v14`, `browser_layout`, `ibn_helfer`.

- **Plan 1.9.0** (`docs/superpowers/plans/2026-12-10-auftragsphasen-1.9.0-plan.md`) und Entwurf ergänzt um B9 Dokumente einzeln + Revisionsstände, B10 Checklisten Unterweisung/Übergabe (Vorgabe BMA aus Recherche, Kategorien P/P-TAB/E), B11 „＋ Neu“ für Auftrag/Termin. Noch kein Code.

## Version 1.8.0 – Stammdaten Kunde, Objekt, Anlage

Entwurf `docs/superpowers/specs/2026-12-10-stammdaten-auftragsphasen-design.md` (Teil A), Plan `docs/superpowers/plans/2026-12-10-stammdaten-1.8.0-plan.md`. Branch `feature/1.8.0-stammdaten`.

- **Datenmodell** (`web/js/stamm.js`, `lib/stamm.py`): Kunde↔Objekt n:m als Felder `kr_<kunde>` = `{kunde, rolle, protokolle}` am Objekt; `anlage.kunde` = Vertragskunde; `auftrag.kunde` optional; `auftrag.kontakte` statt Freitext `ansprechpartner`.
- **Umstellung** beim ersten Serverstart (Marker `stamm18`): `objekt.kunde` → Verbindung „Betreiber“ mit Protokoll-Haken, leerer Vertragskunde ← Objektkunde, Ansprechpartner-Text → `kontakte`. Geräte mit 1.7.x schreiben weiter `objekt.kunde`; der Server setzt es um.
- **Sichtbarkeit** (`server.py` `sicht`, `sicht_filter`): Kundenbeschränkung trifft Vertragskunde, Objekt-Rolle und Auftragskunde; Eltern-Prüfung für `kr_`, `anlage.kunde`, `auftrag.kunde`; Löschen von Kunde/Objekt mit Verweisen → 409.
- **Anzeige** im ganzen Programm über `F.kundeVon`/`vertragskundeVon`/`auftragskundeVon`/`dokumentKunde`/`objekteVon`/`anlagenVon`: Startliste, Kundenseite (Objekte mit Rolle, Anlagen mit Wartungsvertrag), Anlagenseite (Vertragskunde ändern, Objekt ändern, Kunden des Objekts), neue Objektseite (`web/js/objekt.js`), Auswahl, Protokolle, Dokumentkopf, Fahrzone, Mail-Vorschläge.
- **Kundenimport und Klärungsliste**: neue Objekte mit Verbindung, neue Anlagen mit Vertragskunde, Objekte mehrerer Kunden werden erkannt; Zusammenführen schreibt Verbindungen, Vertrags- und Auftragskunde um.
- **Kundenliste mit Lücken** (`web/js/kundenplan.js`, Vorgabe 10.12.2026): keine Zeile wird wegen fehlender Angaben zurückgehalten. *Kunden-Nr. leer* → Kunde ohne Nummer anlegen (Hinweis; Erkennung später über Name und Anschrift, die Nummer einer späteren Liste wird ergänzt). *KdName leer* → Ersatzname in dieser Reihenfolge: Name einer anderen Zeile mit derselben Kunden-Nr., Name des Bestandskunden mit dieser Nr., Kürzel (Spalte „Kunde“), Objektbezeichnung (AdName), „Kunde ohne Namen (Zeile n)“ – mit Hinweis, korrigierbar. Unplausible Werte bleiben Fehler. Simulation: `ohne_name` ist keine defekte Zeile mehr; Lückenzeilen gelten im Reihenfolgetest wie bisher Fehlerzeilen (Feldwerte frei, Identität verglichen).
- **Ansprechpartner** mit Funktion (bisher „Position“ am Kunden), am Auftrag als Liste (`web/js/kontakte.js`).
- **„＋ Neu“** in jeder Auswahl (`web/js/suchwahl.js`, `neuAnlegen` in `web/js/app.js`), in der Lieferung für Position und Lieferschein.
- **Rollen** frei mit Vorschlägen (Einstellungen › Listen › Kundenrollen), Haken „erhält Protokolle“ je Verbindung.
- Tests: `tests/stamm_test.mjs`, `tests/server_test_v18.py`, `tests/browser_stamm.py`, `tests/browser_neu_anlegen.py`; angepasst: Kundenplan, Klärung, Übernahme, Simulation, Layout, Import.
- Noch nicht: „＋ Neu“ für Auftrag und Termin (kommt mit 1.9.0).
- **Aktualisieren:** zuerst den Server, dann Geräte/App. 1.7.x-Geräte gleichen weiter ab, zeigen aber keine Objektkunden und keine Auftrags-Ansprechpartner; Kundenimport und Klärung nur mit 1.8.0 (auf 1.7.x: doppelte Objekte bzw. stehenbleibende Verbindungen).
- Abschlussprüfung: Löschungen eines Abgleichpakets werden zuletzt verarbeitet („Verbindungen lösen und löschen“ in einem Paket); Kundenverweise werden auf Typ und Kennung geprüft (400 statt einer blockierten Sichtberechnung).

## Umzug

- Umzug: Hauptprogramm im Repository `Pruefbuch-Host`, Android-App im Repository `pruefbuch-android`; Regeln für die Mitarbeit (`CLAUDE.md`, `MITARBEIT.md`), Tests bei jedem Pull Request, ZIP-Release aus `main`.

## Version 1.7.0 – 10.12.2026

Ausbau von Aufträgen und Inbetriebnahme (Lastenheft `Lastenhefte/Aufträge/2026-12-08-auftrag-ibn-ausbau-design.md` und `-plan.md`, Teilpläne A–G). Branch `feature/1.7.0-auftrag-ibn`.

### Inbetriebnahme als Arbeitsplatz (Teilplan A)
- Reiter: Übersicht · Pläne · Anlage · Prüfung · Prüfpunkte des Katalogs · Schallmessung · Dokumentation · Bericht (`web/js/ibn.js`).
- Entwurf (`web/js/entwurf.js`, `web/js/ibnanlage.js`): Meldegruppen/Melder je Gruppe im Feld `eg_<mg>`, Listen (Netzteile, Steuergruppen, Bereiche, Geräteseiten, zusätzliche Komponenten) je Eintrag `el_<liste>_<id>`; erst der Abschluss übernimmt in die Anlage, auf den aktuellen Anlagenstand. Bestand gesperrt; Melder in die IBN holen (einzeln, Gruppe, Bereich), als getauscht kennzeichnen, zurück in den Bestand.
- Melderimport in den Entwurf mit Vorschau „Bestand · neu · entfällt“; wiederholter Import ändert nichts; abgewählte Gruppen bleiben unberührt.
- Notizen frei / To-do / fürs Protokoll (`web/js/notizen.js`, Felder `no_<id>`).
- Prüfung über die Melder-Matrix nur mit dem Prüfumfang (neu, Umbau, getauscht); Sammelhaken mit Hinweis zur Nummernfolge; Protokoll nennt „davon n in Betrieb genommen“ je Typ.
- Kontrollliste (`web/js/reihenfolge.js`, `web/js/kontrollliste.js`): abgehakte Reihenfolge gegen den Ereignisspeicher (erste Auslösung je Melder oder von Hand); Abweichungen → „erneut prüfen“ (`u_<mg>`), kein Mangel; Angleichen um n Stellen. Auch in der Wartung. Esser-Ereignisse ohne Jahr: Jahreswechsel mit Bezugsdatum geprüft.
- Bericht/Abschluss: offene Melder nur mit Bemerkung (`abschlussBem`); versetzte Melder „Neuprüfung empfohlen“; entfallende Melder mit Rückfrage; Melder mit Mangel → Mangel; Abgleich vor dem Abschluss, offline Rückfrage; in einer Revision keine erneute Übernahme.
- Meldertausch als eigener Vorgang (`art: 'Meldertausch'`): getauschte Melder gelten als ungeprüft (`tauschTs`), Alter neu, Prüfung zählt im Jahresstand, nicht als Quartalswartung (`F.KEINE_WARTUNG`, `F.ibnArt`).
- Katalog: Streichliste zur Freigabe (`docs/superpowers/specs/katalog-streichliste.md`, 76 Punkte), Werkzeug `tools/katalog_streichliste.mjs anwenden` – **noch nicht angewendet**.

### Aufträge (Teilplan B)
- Mehrere Anlagen je Auftrag (`anlagen`), Server prüft die Rechte für alle Anlagen; Auftrag erscheint bei jeder Anlage.
- Auftragsseite `#/auftrag/<id>` (`web/js/auftragsbuch.js`): Verknüpft (Vorgänge je Anlage), „＋ Vorgang“, Stunden (Fahrzone Kunde → Auftrag → Zeile, Fahrzeit/km), Material mit Rücklieferung und Zusatzpositionen, Lieferscheine mit Beleg, Aufmaß (`web/js/aufmass.js`), Nachweis-Stand (von Hand oder durch den IBN-Bericht). Neue Datensatzarten `buchung`, `lieferschein`.

### Pläne, Messungen (Teilpläne C, D)
- Planbibliothek (`plan`, Route `POST /api/plan/seiten`, PDF-Seiten mit Ghostscript), Plan-Editor `#/plan/<id>` mit Markern (`marker`: Melder mit Meldertyp und Zusatz ZD/ZB/Doppelboden, Messpunkte, Notizen), abdunkeln, Filter, Darstellung; Rechtsklick/Langdruck in der Melder-Matrix: „Auf Plan zeigen · Mangel · Notiz“ (`web/js/matrixmenue.js`). Planstand-Kopie beim IBN-Abschluss.
- Schallmessung (`messpunkt`, `web/js/messung.js`, `web/js/messungui.js`): Schallpegel und STIPA, Bewertung nach Spec, Überschreiben mit Bemerkung, Mangel bei zu geringem Pegel, Messpunkte auf dem Plan.

### Dokumentation, Unterschrift (Teilplan E)
- Dokumentmodell (`web/js/dokument.js`): Kopf aus drei Kacheln, Fuß `JJJJ-MM-TT-OBJEKT-DOKUMENT` / Druckdatum; Dokumente aus den Daten, aus Word/Excel-Vorlagen oder aus Blöcken (`web/js/dokumenteditor.js`, `dokument`), Fertigstellen → PDF (Route `POST /api/dokument/pdf`, HTML bereinigt, CSP) in der Dokumentation der Anlage. Firmenlogo unter Einstellungen › Dokumente.
- Unterschrift nur als Strichdaten, gebunden an Inhalt/Zeit/Gerät (`web/js/signatur.js`); auch in Prüfung, Einsatz, Revision (alte Bild-Unterschriften bleiben lesbar); kein `toDataURL` mehr.

### Blockschaltbild (Teilpläne F, G)
- Teilnehmer und Topologie aus Esser Melderservice, Hekatron Subscriber data, Hertek Teilnehmer (Semikolon; Adressreihenfolge als Topologie). Ringliste in der IBN (`tn_<z>_<r>`; verschieben, stapeln, Sub-Adressen vorschlagen; von Hand bearbeitete Ringe ersetzt ein Import nicht).
- Blockschaltbild (`web/js/blockschaltbild.js`, `web/js/bsbeditor.js`) mit Standardteilen, 230 V, optional Cat. 7/PA, Seitenumbruch mit Übergangsmarken, Editor für Kabel/Farbe/Beschriftung, Module, Zusatzgeräte, Symbol tauschen (mit Rückfrage zum Entwurf); Netzwerk mehrerer Zentralen, abgesetzte Bedienteile.

### Tests
- Neu: `tests/entwurf_test.mjs`, `notizen_test.mjs`, `reihenfolge_test.mjs`, `fach_wartung_test.mjs`, `buchung_test.mjs`, `aufmass_test.mjs`, `plaene_test.mjs`, `messung_test.mjs`, `dokument_test.mjs`, `signatur_test.mjs`, `blockschaltbild_test.mjs`, `katalog_test.mjs`, `server_test_v16.py` und 10 Browsertests (`browser_ibn_*`, `browser_auftrag*`, `browser_plaene`, `browser_messung`, `browser_dokument`, `browser_blockschaltbild`, `browser_kontrollliste`, `browser_meldertausch`). Alle Server-, Sicherheits- und 23 Browsertests grün.

### Offen
- Freigabe der Katalog-Streichliste; BHE-Symbolliste (eigene Platzhalter-Symbole); Notifier-Teilnehmer; zwei Geräte, die offline gleichzeitig eine Prüfung an derselben Anlage abschließen, erzeugen einen Konflikt statt einer Zusammenführung.

## Version 1.6.0 – 09.12.2026

Kundenlisten-Import und Anlagenabgleich, Klärungsliste (Spec `docs/superpowers/specs/2026-12-06-kundenimport-1.6.0-design.md`, Prüfbericht `docs/pruefbericht-import-1.6.0.md`). Lagerverwaltung verschoben auf 1.7.0.

### Kundenliste importieren (neu gebaut)
- Erkennung in drei Stufen: **sicher** (zuordnen), **neu** (anlegen), **Klärungsfall** (zurückstellen – nichts anlegen, nichts zusammenführen).
- Kunden über Kunden-Nr. (auch weitere Nummern), Name und Anschrift; Anlagen innerhalb des erkannten Kunden über Anlagennummer, Anlagentyp und Objekt (`web/js/abgleich.js`, `web/js/anlagenabgleich.js`, `web/js/kundenplan.js`).
- Normalisierung: Groß-/Kleinschreibung, Umlaute, ß, „&“/„+“/„u.“, Rechtsformen als eigenes Merkmal, Wortreihenfolge, zusammengeschriebene Wörter, „Str.“/„Straße“, „12 a“ = „12a“, Ortsbegriffe („Geb.“/„Gebäude“), Fachwörterbuch der Anlagentypen (Synonyme gleich, BMA ≠ EMA, BMA ≠ BMZ, Haupt- ≠ Unteranlage).
- Anlagennummern mit/ohne führende Nullen oder Trennzeichen nur „ähnlich“ → Klärungsfall „Anlagennummer ähnlich“ (Nutzerentscheidung 07.12.2026).
- Doppelte Anlagennummer (anderer Kunde/anderes Objekt) immer mit Rückfrage (zusätzliche Anlage / später; bei vorhandener Anlage ohne Nummer zusätzlich „ohne Anlagennummer zuordnen“).
- Gleichnamige Objekte, deren Standort nicht entscheidet, gleiche Anlagennummer + Typ in einem gleichen und einem ähnlichen Objekt, mehrere Zeilen zu einer Anlage → Klärungsfall, nie automatisch.
- Wiederholter Import derselben Datei ändert nichts (nur Eintrag im Importprotokoll); gleiche Datei am selben Tag umsortiert/mit eingefügter Zeile wird über einen Inhalts-Fingerabdruck der Zeile erkannt.
- Anschriften: vorhandene Kunden-/Objektanschriften werden nie geändert (Abweichung = Konflikt); leere dürfen ergänzt werden (abwählbar, „ergänzt“). Leerer Standort bei neuem Objekt: Kundenanschrift als abgeleitet gekennzeichnet (`objekt.adresseVomKunden`), eine spätere echte Standortangabe ersetzt sie (abwählbar).
- Umbenennung eines Kunden ohne Nr. bei gleichem Namensschlüssel und gleicher Anschrift, Nr. der Datei neu: standardmäßig an, abwählbar mit Warnung (Nutzerentscheidung 07.12.2026).

### Importübersicht
- Kacheln mit Zählern als Filter, Tabelle/Karten mit festen Spalten (Status, Kunde, Objekt, ANr, Anlage, Vorhanden, Importiert, Abweichung, Aktion, Zuordnung), Seiten mit 300 Zeilen, Suche.
- Jede Änderung einzeln abwählbar; Zusammenfassung vor dem Übernehmen, Ergebnis danach aus den tatsächlich geschriebenen Datensätzen; „Abbrechen“ ohne Änderung.
- „Importieren“ auch ohne Datenänderung (nur Protokolleintrag „keine Änderungen“). Importprotokoll (`einstellung` `importlog`) mit Datei, Zahlen, wer, Zeit in Ortszeit.
- Kennzahlen getrennt: „Kündigungen laut Datei (zu bestätigen)“ und „Kündigungsvorschläge angekreuzt“; „Offene Klärungsfälle aktualisiert“ / „Entschiedene Klärungsfälle wieder offen“.

### Übernahme ganz oder gar nicht
- Änderungsliste zuerst (`web/js/importaenderungen.js`), Prüfung vor dem Schreiben (Bestand seit dem Planen unverändert, sonst „Daten haben sich geändert, bitte neu prüfen“), gebündeltes Schreiben mit Schnappschuss und Rücksetzen bei Fehler (`web/js/importuebernahme.js`, `speicher.js` `stapel`).
- Abgleich mit dem Server weiter in Paketen (≤ 300 Datensätze je Anfrage, je Anfrage eine Transaktion) – Abweichung von der Spec („ein Paket je Import“), siehe Prüfbericht.

### Kündigung je Anlage und Reaktivierung
- Kündigungsvorschläge nur mit Schalter „Diese Liste ist vollständig“, Standard: nichts angekreuzt; Gegenstücke zurückgestellter Fälle (bei Kunden-Klärungsfällen auch Anlagen gleichen Objekts und Typs aller Kunden mit der Kunden-Nr. der Zeile) und mögliche Doppel nie vorgeschlagen (mögliche Doppel sichtbar gelistet).
- „Kein Wartungsvertrag“ in der Datei: Kündigung nur vorgeschlagen, Häkchen standardmäßig aus (Nutzerentscheidung 07.12.2026).
- Gekündigt = Vertrag „Kein Wartungsvertrag“, Wartungsfelder aus, Kündigungsvermerk `gekuendigt { datum, datei, von, vorher }`. Reaktivierung „wieder unter Vertrag“ (Vertrag aus der Datei, sonst aus dem Vermerk), einzeln abwählbar.
- Anlagen ohne Wartungsvertrag und Kunden ohne Anlage mit Vertrag – auch Kunden ganz ohne Anlage (Nutzerentscheidung 07.12.2026) – nur unter „Ohne Wartungsvertrag“ bzw. „auch ohne Vertrag“.

### Klärungsliste (Vorgänge › Klärung)
- Neue Datensatzart `klaerung` (Server: Schreiben/Löschen ab Projektleiter); Gegenüberstellung vorhanden ↔ importiert, Feldwahl links/rechts/eigener Wert, Ergebnisvorschau, „Das passiert“.
- Aktionen: Zusammenführen · Nur vorhanden behalten · Nur Import übernehmen (vorhandener Kunde wird ausgeblendet und alle seine Anlagen mit Vertrag gekündigt bzw. vorhandene Anlage gekündigt – Nutzerentscheidung 07.12.2026) · Beide behalten · Später; „Mögliche Doppel suchen“ im Bestand.
- Zusammengeführte Kunden/Anlagen bleiben erhalten (`zusammengefuehrt { in, datum, von }`); zwei Anlagen mit eigener Historie werden nicht zusammengeführt.
- Entschiedene Fälle werden beim nächsten Import wiedererkannt: gleiche Zeile → „bereits entschieden“ (nichts übernommen), andere Daten → „wieder offen (andere Daten)“, auch nach „Beide behalten“; angelegter Kunde wird als Kandidat vorgeschlagen und bei gleicher Entscheidung wiederverwendet; ausgeblendete Kunden nehmen nicht an Erkennung und Laufzettel teil.
- Jede Entscheidung im Verlauf des Falls und im Verlauf des Servers.

### Rechte und Sicherheit
- Klärungsfälle gibt der Server nur an Projektleiter/Administratoren mit uneingeschränkter Sicht heraus und nimmt sie nur von ihnen an (sonst 403 ohne Inhalt; auch Geräte mit Umfang „zugewiesen“, für das ganze Sende-Paket). Kundenimport und Klärungsliste werden in der Oberfläche nur bei voller Sicht angeboten.

### Korrigiert
- Einstellungen › Konto & Geräte und E-Mail: Seitenfehler, wenn der Hintergrund-Abgleich die Seite während des Ladens neu zeichnete (seit 1.5.5).

### Prüfung
- Generator `tests/import_generator.mjs`, Simulator `tests/import_simulation.mjs` (Seeds 1–20 mit drei Benutzerpolitiken, große Läufe 101–103 und 104 mit 12 Listen), Browsertests `tests/browser_import.py` u. a., Testlisten zum Nachprüfen (`tests/testlisten_erzeugen.py`, 12 Listen, nur erfundene Daten). Ergebnisse: `docs/pruefbericht-import-1.6.0.md`.
- Nicht geprüft: echte Android-Geräte, echte Servex-Kundenlisten (absichtlich keine Kundendaten), Windows-Server.

## Version 1.5.5 – 06.12.2026

Grundlage: `Lastenhefte/To-Do.txt`, „Liste vom 06.12.2026, Nachtrag“, mit deinen Antworten (Fälligkeit **Variante A**, Felder je Intervall, Kundenseite ohne Mängel, aber mit Adressen und Ansprechpartnern, Abgleich-Punkt gedrückt halten, Einstellungen neu, Anlagentypen, Smartphone koppeln).

### Übersicht und Planung

| Nr. | Änderung | Vorher (1.5.4) |
| --- | --- | --- |
| 1 | Felder je Intervall: 1 Monat „monatlich“, 3 Monate Q1–Q4, 4 Monate drei Felder (Jan–Apr, Mai–Aug, Sep–Dez), 6 Monate „1./2. Halbjahr“, 12 Monate „jährlich“, 24/36 Monate „2-/3-jährlich“ – in Übersicht, Kundenseite und Anlage | 4, 2 oder 1 Feld (Q, Hj, Jahr) |
| 2 | Intervall-Text „6 Monate“ statt „alle 6 Monate (April, Oktober)“; Auswahl im Dialog ebenso | mit „alle“ und Monaten |
| 3 | Filter „Überfällig“, „Fällig in 30 Tagen“, „Fällig in 90 Tagen“ (Termin, sonst 1. des Wartungsmonats; überfällig, wenn Termin bzw. Monat vorbei) | nur „offenes Quartal“, „jetzt fällig“ |
| 4 | „Sortieren“: Kunde, Kundennummer, PLZ/Ort … (ohne „nach“) | „Sortiert nach …“ |
| 5 | Klick irgendwo auf Zeile/Karte öffnet die Anlage; Kundenname öffnet die Kundenseite | nur Klick auf die Anlagenbezeichnung |
| 6 | Übersicht und Kalender: gleiche Titelzeile (Hauptaktion zuletzt) und Werkzeugzeile (einheitliche Höhe) | unterschiedlich |

### Kundenseite

| Nr. | Änderung |
| --- | --- |
| 7 | Neue Seite je Kunde: Stammdaten, weitere Adressen (Rechnungs-, Lieferadresse, Sonstige), Ansprechpartner mit Firma, Position und beliebig vielen Kontaktdaten, Objekte und Anlagen mit Wartungsfeldern |
| 8 | Auftrag: Ansprechpartner und Rechnungsadresse aus Kunde/Objekt wählbar, erscheinen im Ausdruck |

### Handy

| Nr. | Änderung | Vorher (1.5.4) |
| --- | --- | --- |
| 9 | Kopfzeile: Abgleich-Punkt links (immer gleich groß, ✓/Zahl/↻/⚠/⦸), Name, Menü-Knopf rechts; Abmelden im Menü | Menü links, Text-Chip, Abmelden in der Kopfzeile |
| 10 | Abgleich-Punkt gedrückt halten → Einstellungen › Synchronisierung (Fehlerdiagnose) | – |
| 11 | Menü legt sich über den ganzen Bildschirm, große Einträge unten (Daumen), Name oben, Abmelden/Schließen unten | klappte unter der Kopfzeile aus |
| 12 | Kleine Tasten unten zum Wechseln des Reiters (‹ Nachbar / Nachbar ›), zusätzlich zum Wischen | nur Wischen |

### Einstellungen, Anlagentypen, Koppeln

| Nr. | Änderung | Vorher (1.5.4) |
| --- | --- | --- |
| 13 | Reiter: Konto & Geräte · E-Mail · Synchronisierung · Benutzer · Auswahllisten · Anlagentypen · Vorgaben · Importvorlagen · Server und Sicherung · Datenübernahme · Darstellung · Über | Mein Konto, Darstellung, Meine Geräte, Abgleich … |
| 14 | Anlagentypen: „Rauch-Wärme-Abzug“ (RWA), „Sprachalarmierungsanlage“, Kürzel „SiBe“ (interne Kennung unverändert) | RWA-Anlage, SAA/ELA-Anlage, SIBE |
| 15 | Smartphone koppeln: Schritte, Verbindungswege des Servers (Adressen, http-/https-Port, Fingerabdruck, Bluetooth), Adresse und Port wählbar (auch eigener Port), Kopplungscode immer mit QR-Code – auch am Server-PC | QR-Code nur bei passender Adresse, keine Auswahl |
| 16 | Serveradressen zum Koppeln für jedes angemeldete Konto (für den eigenen Code) | nur Administrator |

### Layout

| Nr. | Änderung |
| --- | --- |
| 17 | Feste Abstandsskala (4/8/12/16/24 px); automatische Prüfung auf überlappende Kästen und unregelmäßige Abstände auf allen Seiten und Breiten |

### Fehler behoben (To-Do)

| Nr. | Änderung | Vorher (1.5.4) |
| --- | --- | --- |
| 18 | Anlage mit laufender Prüfung lässt sich nicht löschen (Hinweis: zuerst abschließen oder abbrechen) | ließ sich löschen – danach auch der Kunde |
| 19 | Prüfung ohne Anlage (z. B. auf anderem Gerät gelöscht): in der Übersicht „Anlage gelöscht“, lässt sich als „abgebrochen“ beenden | „Laufende Prüfung: Unbekannte Anlage (Wartung)“ ließ sich nicht beenden |

### Tests

- Alle Tests ohne Fehler: Servertests 110 und 69, Kopplung 155, Sicherheit 138, Fachlogik 53, Leser 20, Kundenlisten 50, Rauchtest der App, alle Browsertests (browser_layout 230 Prüfungen).

### Noch auf echter Hardware zu prüfen

1. **Abgleich-Punkt** gedrückt halten → Synchronisierung; antippen gleicht ab.
2. **Menü** mit dem Daumen bedienen; Zurück-Taste schließt es.
3. **Tasten unten** in Anlage und Prüfung; sie verdecken nichts und verschwinden bei offener Tastatur.
4. **Koppeln** per QR-Code mit https-Port und mit eigenem Port (Portweiterleitung bzw. VPN).

## Version 1.5.4 – 06.12.2026

Grundlage: `Lastenhefte/To-Do.txt`, „Liste vom 06.12.2026“. Entscheidungen: Wartungsintervall nach **Variante B** mit Halbjahres- und Jahresfeld in der Übersicht; Einstellungen nach deiner Rückmeldung neu zugeordnet (Darstellung als eigener Reiter).

### Planung und Auswahl

| Nr. | Änderung | Vorher (1.5.3) |
| --- | --- | --- |
| 1 | Wartungsintervall (alle 1/3/4/6/12/24/36 Monate oder eigene Zahl) + „Erste Wartung im Jahr“ (Monat); Quartale werden berechnet | vier Haken Q1–Q4 und zusätzlich „Wt-Intervall“ |
| 2 | Übersicht: bei 6 Monaten zwei Felder („1. Hj“, „2. Hj“), ab 12 Monaten ein Feld („Jahr“), sonst Q1–Q4; Spalte Intervall zeigt „alle n Monate“ | immer vier Felder, „n× im Jahr“ |
| 3 | Bestand bleibt unverändert; unregelmäßige Anlagen (z. B. Q1+Q2) stehen als „wie bisher“ | – |
| 4 | Suchfenster für Kunde, Objekt, Anlage (Name, Kundennummer, Ort, Anlage): neue Anlage, Auftrag, Termin, Listenfilter, Anlegen unter Vorgänge | Auswahllisten bzw. Tippfeld mit Vorschlägen |
| 5 | Objekt: Knopf „wie Kunde“ übernimmt Name und Anschrift (neu und bearbeiten) | – |
| 6 | „＋ Termin“ (Kalender, Termine): Termin an einer Anlage über „Anlage auswählen“ oder eigener Termin | nur eigener Termin; Anlagentermin nur an der Anlage |

### Navigation

| Nr. | Änderung | Vorher (1.5.3) |
| --- | --- | --- |
| 7 | Startseite ist der Kalender (auch Klick auf „BMA Servicebuch“) | Übersicht |
| 8 | Anlage: ein Reiter „Vorgänge“ mit Notizen, Aufträgen, Einsätzen | zwei Reiter „Einsätze“ und „Notizen und Aufträge“ |
| 9 | Vorgänge: Knöpfe zum Anlegen in jedem Unterreiter (mit Anlagensuche), „Inbetriebnahme starten“ | Anlegen nur an der Anlage oder im Auftrag |
| 10 | Mängel: unverändert nur an der Anlage und unter Listen (seit 1.5.3) | – |

### Wartung

| Nr. | Änderung | Vorher (1.5.3) |
| --- | --- | --- |
| 11 | Prüfpunkt auf „Nicht vorhanden“ → Anlage merkt es sich; künftig eingeklappt unter „Nicht vorhanden an dieser Anlage“, wieder einblendbar; zählt nicht als offen; im Protokoll weiter „Nicht vorhanden“ | bei jeder Wartung neu auf „Nicht vorhanden“ setzen |
| 12 | Ohne Übertragungseinrichtung entfallen die Punkte zur Übertragung von selbst | wurden angezeigt |
| 13 | Anlage › Anlagentechnik › „Nicht vorhandene Prüfpunkte“ zum Pflegen | – |

### Bedienung

| Nr. | Änderung | Vorher (1.5.3) |
| --- | --- | --- |
| 14 | Ansicht springt nicht mehr nach oben (Neuzeichnen, nachladende Abschnitte, Unterreiter der Anlagentechnik); Seitenwechsel beginnt oben | Sprung am Handy bei fast jedem Neuzeichnen (Fehler aus 1.5.3), in den Einstellungen an den Seitenanfang |
| 15 | Wischen: bis 1 s, auch schräg, Start auch auf Auswahllisten, Knöpfen, Feldern ohne Schreibmarke | 0,6 s, fast waagerecht, nicht auf Feldern – in der Prüfung griff es kaum |
| 16 | Einstellungen: Mein Konto (Passwort, Automatisch abmelden) · Darstellung · Meine Geräte · Abgleich (Stand, Datenumfang, ohne Netz, **Sperrfrist**, Bluetooth, gleichzeitige Änderungen) · Benutzer (mit angemeldeten Geräten) · Server und Sicherung (Server, Sicherung, Verlauf) | Sperrfrist unter Vorgaben, Darstellung/Abmelden/Abgleich unter Meine Geräte, Bluetooth unter Benutzer, Konflikte und angemeldete Geräte unter Server |

### Formatierung (Handy, Tablet, Desktop geprüft)

| Nr. | Änderung |
| --- | --- |
| 17 | Kopplungsseite der App: keine Lücke über den Knöpfen, Knöpfe gleich breit, „QR-Code scannen“ |
| 18 | Wartung › Kopfdaten: Ab- und Anmeldung der ÜE mit Beschriftung je Feld, Datum/Uhrzeit über die volle Breite |
| 19 | Auftragsdialog: „Grund des Besuches“ linksbündig untereinander |
| 20 | Titelzeilen mit vielen Knöpfen drücken die Überschrift nicht mehr zusammen (Fehler aus 1.5.3, z. B. Anlagentechnik am Tablet) |
| 21 | Tabellenköpfe ohne Silbentrennung, Ansprechpartner am Tablet nicht mehr gequetscht, Menüleiste am Tablet einzeilig, lange Kalendereinträge brechen um |

### Tests

- Alle Tests ohne Fehler: Servertests 110 und 69, Kopplung 155, Sicherheit 136, Fachlogik 44, Leser 20, Kundenlisten 49, Rauchtest der App, alle Browsertests.
- `tests/browser_layout.py` jetzt 179 Prüfungen (neu: Intervall, Suchfenster, Navigation, Prüfpunkte, Position, Einstellungen, 15 Dialoge bei 390/820/1440 px, Überlauf bei sieben Breiten).

### Noch auf echter Hardware zu prüfen

1. **Wischen** in der Prüfung (Kopfdaten → Prüfpunkte) und in der Anlage, auch langsam und schräg.
2. **Sprung:** In einer langen Liste nach unten scrollen, Termin als erledigt markieren oder Prüfpunkt setzen – die Ansicht bleibt stehen.
3. **Suchfenster** am Handy: Tastatur verdeckt die Treffer nicht.
4. **Kopplungsseite** der App mit Bluetooth-Auswahl (nur in der App sichtbar).

## Version 1.5.3 – 06.12.2026

Grundlage: `Lastenhefte/To-Do.txt` (alle Punkte außer „Lastenheft für Lagerverwaltung einbauen“, das folgt als 1.6.0). Entscheidungen: gemeinsamer Reiter heißt **Vorgänge**, Listen am Handy als **Karten mit festem Raster** (Variante A, Ausnahmen erlaubt).

### Reiter und Navigation

| Nr. | Änderung | Vorher (1.5.2) |
| --- | --- | --- |
| 1 | Hauptmenü: Kalender · Termine · Übersicht · Vorgänge · Wiki · Listen · Statistik · Einstellungen | Übersicht · Mängel · Kalender · Termine · Einsätze · Aufträge · Listen · Statistik · Wiki · Einstellungen |
| 2 | Reiter **Vorgänge** mit Unterreitern Aufträge · Instandsetzung (mit Störung) · Errichtung · Inbetriebnahme · Abnahme / SV · Übergabe / Unterweisung | eigene Seiten „Einsätze“ und „Aufträge“ (dort drei Unterreiter) |
| 3 | „Mängel“ nicht mehr im Hauptmenü; Mängel an der Anlage, alle offenen unter Listen › Offene Mängel | eigener Menüpunkt „Mängel“ |
| 4 | Alte Lesezeichen `#/auftraege`, `#/einsaetze`, `#/maengel` führen auf die neuen Seiten | – |
| 5 | Handy: Knopf „Menü“ öffnet alle Einträge im Raster mit drei Spalten | Menüleiste scrollte seitlich |
| 6 | Seitliches Wischen wechselt Reiter bzw. Schritt (Anlage, Vorgänge, Einstellungen, Prüfung, Inbetriebnahme); nicht in Eingabefeldern, Unterschriftfeld, Matrizen | kein Wischen |
| 7 | Einstellungen › **Meine Geräte** (eigene gekoppelte/angemeldete Geräte, App koppeln; darunter „Dieses Gerät“) | „Dieses Gerät“ |

### Listen, Raster, Schrift

| Nr. | Änderung | Vorher (1.5.2) |
| --- | --- | --- |
| 8 | Listen am Handy als Karten: jede Angabe hat in jeder Karte ihren festen Platz, fehlende Angabe zeigt „–“ | Tabellen bis 883 px breit, seitliches Scrollen |
| 9 | Eigene Raster für Übersicht (Q1–Q4 als Leiste), Termine, Mängel, Einsätze, Aufträge, Prüfungen, Dokumente/Pläne, Meldergruppen, Benutzer | – |
| 10 | Tablet/PC: Listen werden nur zu Karten, wenn sie nicht in ihren Platz passen; sonst Tabelle mit Zeilenumbruch | Anlage › Mängel ragte bei 1024 px 104 px über die Seite |
| 11 | Ausnahmen (scrollen nur im eigenen Rahmen): Steuermatrix, Melder-Matrix, Wiki-Tabellen, Import-Vorschauen | – |
| 12 | Feste Datenblöcke: Kunde, Objekt, Anlage und Vertrag, Ansprechpartner, Auftrag im Einsatz – leere Angaben bleiben als „–“ stehen | leere Angaben fehlten, Zeilen rückten nach |
| 13 | Schrift bleibt im Kasten (Umbruch langer Wörter, Marken brechen um statt abgeschnitten zu werden, Knöpfe brechen um) | Schrift ragte stellenweise heraus |
| 14 | Kalender am Handy: Monat in sieben Spalten, Termine als Punkte, Antippen eines Tages zeigt seine Termine darunter | 700 px breit, seitliches Scrollen |

### Kopplung

| Nr. | Änderung | Vorher (1.5.2) |
| --- | --- | --- |
| 15 | Administrator erhält den angeforderten Kopplungscode sofort (Browser: Code wird gleich angezeigt; App: koppelt sich sofort). Eintrag „selbst freigegeben (Administrator)“ in Liste und Verlauf | Freigabe durch eine andere Person nötig (Vier-Augen) |

### Tests

- Alle vorhandenen Tests ohne Fehler: Servertests 110, Servertests 1.4: 69, Kopplung 155, Sicherheit 136, Fachlogik 26, Leser 20, Kundenlisten 49, Rauchtest der App, alle Browsertests.
- Neu: `tests/browser_layout.py` (116 Prüfungen: Menü, Vorgänge, Meine Geräte, Karten, Raster, Datenblöcke, kein Überlauf bei 360/390/768/1024/1400 px auf 45 Seiten, Kalender, Wischen) und `tests/mit_server.py` (Browsertest mit frischem Server).

### Noch auf echter Hardware zu prüfen (Testanleitung)

1. **Wischen:** In der App eine Anlage öffnen und mit dem Finger nach links/rechts wischen: Reiter wechselt. Auf der Steuermatrix und im Unterschriftfeld darf nichts wechseln.
2. **Karten:** Übersicht, Vorgänge, Anlage › Mängel und Anlagentechnik am Handy ansehen: nichts scrollt seitlich, gleiche Angaben stehen untereinander.
3. **Menü:** Knopf „Menü“ antippen, Eintrag wählen; Menü schließt sich.
4. **Kalender:** Tag mit Termin antippen, Termin darunter öffnen.
5. **Admin koppeln:** In der App „Code anfordern“ mit einem Administrator-Konto: Das Gerät koppelt ohne Freigabe.

## Version 1.5.2 – 05.12.2026

Grundlage: Prüfbericht 1.5.1 (Abschnitt H, alle Punkte außer „Daten am Server verschlüsseln“). Bluetooth nach **Variante A** (deine Entscheidung).

### Kopplung und Gerätesperre

| Nr. | Änderung | Vorher (1.5.1) |
| --- | --- | --- |
| 1 | Die Sperre durch den Administrator hebt nur ein Administrator auf. Das eigene Konto setzt und löst nur seine eigene Sperre. Die Geräteliste zeigt „gesperrt (Administrator)“ bzw. „gesperrt (selbst)“. | Der Benutzer konnte auch die Sperre des Administrators aufheben. |
| 2 | Ein schon eingerichtetes Gerät koppelt neu nur, wenn das gebundene Konto angemeldet ist. Sonst erst nach „Gerät leeren“ (Rückfrage mit der Zahl nicht gesendeter Änderungen), danach als neues Gerät. Eine Sperre bleibt dabei bestehen. | Neu koppeln ohne Anmeldung hob die Sperre auf und übernahm das Gerät. |
| 3 | Die Gerätekennung vergibt der Server. Einen bestehenden Eintrag übernimmt nur, wer dessen Kennwort vorlegt (gleiches Konto, keine Sperre). | Mit dem Code des eigenen Kontos ließ sich ein fremdes Gerät samt Daten übernehmen. |
| 4 | Passt ein Code nicht zum Konto des Geräts, wird er abgelehnt und nicht verbraucht. | – |
| 5 | Den eigenen Kopplungsantrag gibt eine andere Person frei (Vier-Augen-Prinzip). | Projektleiter konnten den eigenen Antrag freigeben. |
| 6 | Fehlversuche mit Codes werden gebremst, auch bei gleichzeitigen Versuchen: höchstens 5 je Adresse, 30 insgesamt je Minute. | Gleichzeitige Versuche umgingen die Bremse (9 bis 11 statt 5). |
| 7 | Ungültige Codes und zurückgezogene Anträge stehen im Verlauf. | Wurden nicht protokolliert. |

### Geheimnisse auf dem Gerät

| Nr. | Änderung | Vorher (1.5.1) |
| --- | --- | --- |
| 8 | Zwei Geräte-Kennwörter: Das **Status-Kennwort** liegt lesbar, erlaubt aber nur Stammdaten, Sperren und den Schlüssel gegen das Passwort. Das **Daten-Kennwort** liegt verschlüsselt. Geräte aus 1.5.1 tauschen beim ersten Abgleich von selbst. | Ein lesbares Kennwort, mit dem man aus der Datei heraus alle Daten vom Server holen konnte. |
| 9 | Auf dem Gerät liegt kein Prüfwert des Passworts mehr. Das Passwort gilt als richtig, wenn es das Schlüsselpaket öffnet, sonst bestätigt es der Server. Ein am Server geändertes Passwort lässt das alte Schlüsselpaket verfallen. | Der Prüfwert lag lesbar auf dem Gerät und war offline angreifbar. |
| 10 | Passwörter am Server mit PBKDF2 und 600 000 Runden. Bestehende werden bei der nächsten Anmeldung aufgewertet. | 200 000 Runden |

### Umbinden, Datenverlust, Wiederherstellung

| Nr. | Änderung | Vorher (1.5.1) |
| --- | --- | --- |
| 11 | Beim Umbinden an ein anderes Konto gibt das Gerät zuerst die offenen Änderungen unter dem Namen des bisherigen Kontos ab. Dann wird es umgebunden und geleert. Die Geräteliste zeigt bis dahin „→ Name (wartet auf das Gerät)“. | Offene Änderungen landeten unter dem neuen Konto oder gingen verloren. |
| 12 | Lehnt der Server eine Offline-Änderung eines Geräts ab, liegt sie als Konflikt unter Einstellungen › Server (mit Verfasser und Grund) und lässt sich übernehmen. „Dieses Gerät“ zeigt einen Hinweis. | Die Änderung verschwand ohne sichtbaren Hinweis. |
| 13 | Spielt man eine Sicherung des Servers zurück, erkennt der Server das (`daten/stand.json`) und bekommt eine neue Kennung. Die Geräte laden daraufhin vollständig neu. | Die Geräte liefen auseinander: Neue Datensätze kamen nicht an. |

### Verschlüsselung und Sperrfrist am Gerät

| Nr. | Änderung | Vorher (1.5.1) |
| --- | --- | --- |
| 14 | Jeder verschlüsselte Wert ist an seinen Platz gebunden (Tabelle, Spalte, Datensatz; bei Dateien der Pfad). Vertauschte oder eingeschleuste Werte werden erkannt. Nach der Umschlüsselung gilt Klartext als Manipulation. | Manipulationen blieben unbemerkt. |
| 15 | Das Paket `cryptography` ist auf Geräten Pflicht, das selbst gebaute Ersatzverfahren entfällt. Das Schlüsselpaket nutzt scrypt N=2^16 und liegt in der App zusätzlich im Android Keystore. | Ersatzverfahren aus der Standardbibliothek, scrypt N=2^14, kein Keystore. |
| 16 | Wird die Uhr hinter die zuletzt gesehene Zeit zurückgestellt (mehr als 10 Minuten), gilt die Sperrfrist als abgelaufen. Der letzte Kontakt liegt zusätzlich verschlüsselt vor; ein veränderter Zeitstempel fällt auf. Gelöschte Schlüsselpakete werden überschrieben. | Uhr zurückstellen hob die Sperrfrist auf; das alte Paket war in der Datei wiederherstellbar. |
| 17 | Die Restzeit der Sperrfrist steht auf der Anmeldeseite und unter „Dieses Gerät“, unter 2 Tagen in Rot. | Nur die Länge der Frist war zu sehen. |

### Bluetooth, https, App

| Nr. | Änderung | Vorher (1.5.1) |
| --- | --- | --- |
| 18 | Die Bluetooth-Brücke kennzeichnet jede Anfrage, der Server setzt die Grenzen selbst durch: nur Geräte-Schnittstellen, Stammdaten von selbst, Weiteres je Anlage auf Anforderung, Dateien bis 100 KB. | Die Brücke öffnete den ganzen Server (auch Admin-Anmeldung, große PDFs). |
| 19 | Nur gesicherte Bluetooth-Verbindungen: Die App baut keine unsicheren mehr auf, die Brücke verlangt Authentifizierung und Verschlüsselung. Eine Verbindung, deren Gegenstelle nur die Senderichtung schließt, wird nicht mehr abgebrochen. | Unsichere Rückfallstufe; Antworten konnten verloren gehen. |
| 20 | https für Geräte: Der Server erzeugt ein eigenes Zertifikat (mit `cryptography` oder `openssl`) und nimmt https zusätzlich auf Port 8443 an. Der Kopplungs-QR enthält den Fingerabdruck, gekoppelte Geräte wechseln von selbst auf https. Docker: Port 8443, `openssl` im Image. „Autostart einrichten.cmd“ gibt 8443 in der Firewall frei. | Nur http, sofern kein Zertifikat von Hand eingerichtet war. |
| 21 | Der Dienst der App antwortet nur der eigenen Oberfläche (Zugangswert `#lk=`); andere Apps auf dem Handy erreichen ihn nicht. | Andere Apps konnten den Gerätestatus lesen und Anträge löschen. |
| 22 | Keine Bildschirmfotos der App (`FLAG_SECURE`). | – |
| 23 | Beim Sperren eines Geräts und beim Deaktivieren eines Kontos erscheint der Hinweis, dass die Sperre beim nächsten Kontakt greift. | – |

### Signaturschlüssel der App

- Das Kennwort steht nicht mehr in `build.gradle.kts`. Der Schlüssel ist aus der ZIP herausgenommen.
- GitHub nimmt den Schlüssel aus den Repository-Secrets (`SB_KEYSTORE_B64`, `SB_KEYSTORE_PW`, `SB_KEY_ALIAS`, `SB_KEY_PW`). Ohne diese Secrets signiert GitHub mit dem bisherigen Schlüssel weiter und zeigt eine Warnung.
- Ein neuer Schlüssel liegt vorbereitet in `Claude outputs/Signatur` (dort steht die Anleitung). Nach dem Wechsel muss die App auf jedem Handy einmal neu installiert und neu gekoppelt werden.

### Nicht in 1.5.2

- **Daten am Server verschlüsseln:** eigener Ausbauschritt, eingetragen in `OFFENE-FUNKTIONEN.md`.

### Tests

- Alle vorhandenen Tests ohne Fehler:
  - Servertests 110, Servertests 1.4: 69, Kopplung 155
  - Fachlogik 26, Leser 20, Kundenlisten 49
  - Rauchtest der App 13
  - elf Browsertests
- Neu: `tests/sicherheit_test.py` (38 Fälle, 130 Prüfungen) und `tests/browser_v152.py` (13 Prüfungen).
- Die Prüfskripte des Testlaufs 1.5.1 laufen gegen 1.5.2. Die Befunde zu Sperre, Kopplung, Kennwörtern, Verschlüsselung, Sperrfrist, abgelehnten Änderungen und Wiederherstellung sind behoben.
- Update von 1.5.0 und von 1.5.1 auf 1.5.2 ohne Datenverlust.

### Noch auf echter Hardware zu prüfen (Testanleitung)

1. **App-Update von 1.5.1:** APK 1.5.2 über die installierte App installieren. Dann mit Verbindung anmelden und prüfen: Daten sind da, offene Änderungen kommen am Server an. Danach ohne Netz anmelden.
2. **Keystore:** Nach der ersten Anmeldung mit 1.5.2 einmal offline an- und abmelden. Klappt das nicht, meldet man sich mit Verbindung an, danach wieder offline.
3. **Bildschirmfoto:** Ein Bildschirmfoto in der App muss verweigert werden; in der App-Übersicht ist der Inhalt geschwärzt.
4. **https:** Am Server Port 8443 in der Firewall freigeben (Autostart neu einrichten). Neues Gerät über den QR-Code koppeln: Unter „Dieses Gerät“ steht dann https mit „Zertifikat fest hinterlegt“. Ein schon gekoppeltes Gerät wechselt nach einem Abgleich selbst.
5. **Bluetooth (Windows und Linux):**
   - PC und Handy koppeln, am Server „Abgleich über Bluetooth annehmen“. Der Status muss „nur gekoppelte Geräte, verschlüsselt“ zeigen.
   - Abgleich über Bluetooth: Stammdaten kommen von selbst. „Daten dieser Anlage laden“ holt Prüfungen und Mängel, Fotos über 100 KB kommen erst im WLAN.
   - Während des Abgleichs Bluetooth ausschalten: Danach dürfen keine Daten fehlen oder kaputt sein.
6. **Umbinden:** Ein Handy mit offener Änderung einem anderen Konto zuordnen. Mit dem bisherigen Konto anmelden und abgleichen: Die Änderung erscheint unter dessen Namen. Danach meldet sich das neue Konto an.
7. **Sperre:** Ein Gerät als Administrator sperren. Mit dem Konto selbst darf es sich nicht entsperren lassen.
