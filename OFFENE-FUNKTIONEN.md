# BMA Servicebuch 1.5.0 – offene Funktionen (Stand 05.12.2026)

Grundlage: Vergleich des Servicebuchs 1.3.1 mit dem Service Assistant v89 und der Nachbau-Anleitung „seit v86“ (v87, v88, v89, Abschlussdurchsicht, „Noch nicht gebaut“).

**Wichtig zum Verständnis:** Das Servicebuch ist kein älterer Service Assistant, sondern ein Neubau (BMA Prüfbuch V97 + Service Assistant v86) mit eigenem Server, eigener Datenhaltung (Abgleich je Feld) und eigener Oberfläche. Funktionen des Service Assistant lassen sich deshalb nicht kopieren; jede wurde in der Bauweise des Servicebuchs nachgebaut.

**Wie geprüft wurde:** v87–v89 Punkt für Punkt gegen den Quelltext beider Programme. Die älteren Funktionen des Service Assistant (bis v86) über die Liste seiner Schnittstellen, die Überschriften seiner Oberfläche und Stichwortsuche im Servicebuch – nicht Zeile für Zeile. Abschnitt A kann deshalb unvollständig sein.

Aufwand: klein = bis etwa ein halber Tag, mittel = ein bis zwei Tage, groß = mehrere Tage (jeweils Bau und Test in einer Sitzung wie dieser).

---

## Neu in 1.5.0

- **Kopplung wie im Service Assistant:** Einmal-Code vom Administrator (QR = Adresse + Code), Gerät an ein Konto gebunden (vom Administrator änderbar), Sperren, Fernlöschung, Kopplung aufheben.
- **App vollständig ohne Verbindung nutzbar:** Das ganze Servicebuch läuft auf dem Gerät (eigene Datenbank, Dateien, Anmeldung, Postausgang); Abgleich mit dem Server von selbst.
- **Lokale Datenbank bereinigen** mit Nachfrage, was danach geladen wird (alles / nur eigene Anlagen / vorerst nichts).
- **„Einweisung“ → „Unterweisung“** auch in Katalogen und Wiki.
- **Nicht umgesetzt:** Verschlüsselung der Daten am Server – siehe D8 (Entscheidung nötig).

## Was in 1.4.0 umgesetzt ist (zur Einordnung)

| Nachbau-Anleitung | Stand im Servicebuch 1.4.0 |
|---|---|
| 87.2 Offline-Frist | vorhanden (Anmeldung nach Ablauf nur mit Verbindung); neu: Sitzung endet, wenn die Frist während der Sitzung abläuft |
| 87.3 Unterweisung statt Einweisung | umgesetzt (Einsatzart, Abschnitte, Protokoll); siehe B8 zu den Katalogtexten |
| 87.5 Mail-Versand | umgesetzt: Einstellungen je Konto, Testmail, Dokumente/Pläne/Protokolle, PDF am Server, Versandnachweis, Postausgang am Server |
| 88.2 Einsatzabschluss ganz oder gar nicht | umgesetzt (Status, Unterschriften und Protokoll gehen als eine Änderung) |
| 88.3 Fernlöschung, 88.4 kaputte Anfragen | waren vorhanden; neue Schnittstellen sind mitgeprüft |
| 89.1 Textfelder, Kunden-Nr. | umgesetzt (Kunden-Nr. und Suche waren vorhanden) |
| 89.2 Geräte | vorhanden (Administrator sieht alle, jede Person ihre eigenen); siehe B7 |
| 89.8 / 89.9 Revisionen | umgesetzt für Wartung/Inspektion, Inbetriebnahme und Einsätze, auch ohne Verbindung |
| 89.10 EP-Positionen | umgesetzt |
| 89.11 Aufträge, Vorgänge, Abnahme, interne Aufträge | umgesetzt; Folgeschritte entstehen im bestehenden Auftrag |
| 89.12 Pläne als PDF | umgesetzt (Verkleinern mit Ghostscript am Server) |
| 89.13 Kundenimport | umgesetzt (Kundenname, Anlagennummer, Summenzeilen; Kündigen/Rückkehr war vorhanden) |
| 89.14 Kopfzeile und Knopfleisten auf dem Handy | umgesetzt, bei 390 px geprüft |
| 89.15 Codes live scannen | umgesetzt für die Anlagenkennung und den Zugangs-QR |
| Abschlussdurchsicht v89 | umgesetzt: Revision und Abgleich (Konflikt statt Zusammenführen), Prüfung in Revision zählt als durchgeführt, Löschen abgelehnt |
| „Noch nicht gebaut“ 1–4 | umgesetzt, 1 und 2 in angepasster Form – siehe C |

---

## A. Funktionen des Service Assistant (bis v86), die im Servicebuch fehlen

### A1. Pflichten des Betreibers
- **Was:** Abschnitt „Pflichten des Betreibers“ bei der Übergabe (Begehungen, Betriebsbuch, eingewiesene Personen, Instandhaltung …) mit Bestätigung.
- **Bewirkt:** Der Betreiber bestätigt, dass er auf seine Pflichten hingewiesen wurde; steht im Übergabeprotokoll.
- **Warum offen:** Im Servicebuch gibt es dafür nur die frei einstellbare Übergabe-Checkliste (Einstellungen › Vorgaben). Der eigene Abschnitt des Service Assistant wurde beim Neubau nicht übernommen.
- **Voraussetzungen:** keine; Texte liegen im Service Assistant und im Projektdokument „Betreiberpflichten“ vor.
- **Aufwand:** klein.

### A2. Montage-Dokumentation: Anlagenteile mit Seriennummer / Adresse
- **Was:** In der Errichtung je gesetztem Teilnehmer Ort, Seriennummer bzw. Adresse, Sockel, Foto; Fortschritt je Bereich; „Besonderheiten der Montage“.
- **Bewirkt:** Nachweis, was wo montiert wurde; Grundlage für die Inbetriebnahme.
- **Warum offen:** Das Servicebuch kennt bei der Errichtung nur Anforderungen und Zeitplan. Die Teileliste braucht ein eigenes Datenmodell (Bezug zu Meldegruppen und Bereichen).
- **Voraussetzungen:** Entscheidung, ob die Teile an Meldegruppen/Meldern hängen oder eine eigene Liste sind.
- **Aufwand:** mittel bis groß.

### A3. Reiter „Zusammenfassung“ der Prüfung
- **Was:** Gesamtübersicht aller prüfungsrelevanten Daten mit Sprung in die Bereiche.
- **Bewirkt:** Schneller Überblick vor dem Abschluss.
- **Warum offen:** Im Servicebuch übernehmen das die Schrittleiste mit „n offen“, der Abschluss-Schritt und die Protokoll-Vorschau. Ein eigener Reiter wäre doppelt.
- **Voraussetzungen:** Entscheidung, ob die vorhandene Form reicht.
- **Aufwand:** klein bis mittel.

### A4. Prüfzeiten: Start und Ende je Tag, Pausieren und Fortsetzen
- **Was:** Zeitstempel je Prüftag, Pause mit Abfrage zur Übertragungseinrichtung.
- **Bewirkt:** Arbeitszeitnachweis im Protokoll.
- **Warum offen:** Das Servicebuch führt Wartungstage sowie Beginn und Abschluss, aber keine Pausen. Gehört zum zurückgestellten Bereich „Prüfungen“.
- **Voraussetzungen:** keine.
- **Aufwand:** klein bis mittel.

### A5. Eigener Reiter „Fotos“, Fotos an allen Stellen
- **Was:** Fotos an Meldern, Ansteuerungen, Bereichen, Einsätzen; Sammelansicht je Anlage; Anhang „Fotos“ im Protokoll.
- **Warum offen:** Das Servicebuch hat Fotos an Mängeln und die Dokumentart „Foto“. Weitere Stellen wurden nicht nachgebaut.
- **Voraussetzungen:** keine (Ablage und Warteschlange für Dateien sind vorhanden).
- **Aufwand:** mittel.

### A6. Getrennte Protokolle und Schallpegelmessung in der Wartung
- **Was:** Gesamt-, Einzel- und Schallmessungsprotokoll; Schallpegel auch außerhalb der Inbetriebnahme.
- **Warum offen:** Im Servicebuch gibt es je Prüfung ein Protokoll; die Schallmessung steht nur in der Inbetriebnahme.
- **Voraussetzungen:** Entscheidung, ob getrennte Protokolle gebraucht werden.
- **Aufwand:** mittel.

### A7. Vertragsdetails und „Bestandteile der Anlage“
- **Was:** Notdienst, eigene Punkte, Bestandteile mit Anzahl („wie viele geprüft“).
- **Warum offen:** Das Servicebuch nutzt das Modell des Prüfbuchs (Vertragsart, Quartale, Gerätelisten je Anlagentyp). Beides nebeneinander wäre doppelt.
- **Voraussetzungen:** Entscheidung für eines der beiden Modelle.
- **Aufwand:** mittel.

### A8. In anderer Form vorhanden (keine Lücke, aber anders als im Service Assistant)
- „Meine Übersicht“ je Techniker → Filter „Techniker“ in Übersicht, Kalender und Listen.
- Laufzettel als eigene Liste → Laufzettel als Word-Dokument am Auftrag (ausgeben und einlesen).
- Frei benennbare Rollen → vier feste Rollen plus Rechte je Benutzer.
- Bluetooth-Brücke → „Abgleich per Datei“. Verschlüsselte Datenbank → verschlüsselte Sicherungen.
- Entscheidung nötig, ob eine dieser Formen an den Service Assistant angeglichen werden soll.

---

## B. Neuerungen aus der Änderungshistorie (v87–v89), die nicht übernommen wurden

### B1. Integral Scan (87.4) – auf Ihre Anweisung zurückgestellt
- **Was:** Etiketten der Hekatron-Ringteilnehmer scannen (DataMatrix), Nummern zuweisen, XML im Format der Integral-Scan-App, Übernahme in die Anlage.
- **Voraussetzungen:** Das Lesemodul (zxing) und der Live-Scan sind seit 1.4 vorhanden; es fehlen Scanlisten, Typtabelle, XML und Übernahme.
- **Aufwand:** mittel.

### B2. Mangel nur als Bemerkung, Beschreibung ohne Limit (89.3) – zurückgestellt („Prüfungen und Mängel“)
- **Was:** Ein festgestellter Mangel wird nur als Bemerkung ins Protokoll übernommen; dann ist keine Mangelart nötig.
- **Stand:** Im Servicebuch legt jedes Ergebnis „Defekt“, „Eingeschränkt funktionsfähig“ oder „Austausch erforderlich“ beim Abschluss einen Mangel an. Der Server nimmt Texte bis 20 000 Zeichen an; die Eingabefelder sind unverändert.
- **Aufwand:** klein bis mittel.

### B3. Ergebnisse Funktionsfähig / Eingeschränkt / Nicht funktionsfähig (89.4) – zurückgestellt
- **Stand:** Das Servicebuch nutzt die Ergebnisliste des Prüfbuchs (Geprüft, Defekt, Eingeschränkt funktionsfähig, Austausch erforderlich …). „Eingeschränkt funktionsfähig“ gibt es also schon; die eigene Wortwahl für Funktionsprüfpunkte fehlt.
- **Voraussetzungen:** Festlegen, welche der 204 Prüfpunkte Funktionsprüfpunkte sind.
- **Aufwand:** klein bis mittel.

### B4. Plausibilität der Prüfpunkte, Inspektionsumfang (89.5) – zurückgestellt
- **Stand:** Das Servicebuch hat die Plausibilitätsprüfung des Prüfbuchs (Hinweise mit Bestätigung). Die Regeln des Service Assistant („Entfällt“ nicht bei Pflichtpunkten, „geprüft“ nur mit Ergebnis) fehlen; „Alle offenen: Geprüft“ gibt es weiter.
- **Aufwand:** mittel.

### B5. Quartal gegen Intervall beim Start (89.6) – zurückgestellt
- **Stand:** Der Abschluss prüft Wartungstag gegen Quartal und doppelte Quartale; beim Start gibt es keine Rückfrage zum Intervall.
- **Aufwand:** klein.

### B6. Ansteuerungs-Matrix wie die Melder-Matrix (89.7) – zurückgestellt
- **Stand:** Steuergruppen haben das Feld „Art“ (entspricht dem Steuerungstyp) und Einheiten mit Ergebnis je Einheit; bedient wird über Auswahlfelder, nicht über anklickbare Felder.
- **Aufwand:** mittel.

### B7. Geräte einem Benutzer von Hand zuordnen (89.2) – umgesetzt in 1.5
- Gekoppelte Geräte sind an ein Konto gebunden; der Administrator ändert die Zuordnung unter Einstellungen › Benutzer › Gekoppelte Geräte.

### B8. „Einweisung“ in den Katalogen der Inbetriebnahme – umgesetzt in 1.5
- „Einweisung durchgeführt“ → „Unterweisung durchgeführt“, „Eingewiesene Personen (Namen)“ → „Unterwiesene Personen (Namen)“ (7 Kataloge), Wiki-Abschnitt „Unterweisung des Betreibers“.
- **Bewusst unverändert:** die Quellenangabe „Einweisungsprotokoll (Jockel)“ (Name eines Formulars) und der Normbegriff „eingewiesene Person“ im Wiki und in der Übergabe-Checkliste. Auf Wunsch ebenfalls änderbar (Aufwand klein).

### B9. Postausgang auf dem Gerät – umgesetzt in 1.5
- Jedes gekoppelte Gerät sendet selbst und hat einen eigenen Postausgang. Das Passwort des Mail-Kontos wird am Gerät einmal eingegeben (es verlässt den Server nicht).
- **Offen:** Protokolle als PDF-Anhang gibt es am Handy nicht (kein Edge/Chrome für die Umwandlung) – dort „Drucken › Als PDF speichern“ und die Datei anhängen. Abhilfe wäre, solche Mails über den Server zu senden, wenn er erreichbar ist (Aufwand klein bis mittel).

### B10. Kundenimport: einzelne Änderungen abwählen
- **Stand:** Abwählen geht je Zeile, nicht je Änderung innerhalb einer Zeile.
- **Aufwand:** klein.

### B11. Nicht zutreffend
- 87.1 „Host“ statt „Zentrale“: Das Servicebuch nennt den Abgleichserver „Server“.
- 88.1 FastAPI: Das Servicebuch hat einen eigenen Server ohne FastAPI.
- PDF-Erzeugung in der App für den Mail-Versand: entfällt, der Server wandelt um.

---

## C. Punkte „Noch nicht gebaut“ der Nachbau-Anleitung – umgesetzt, mit Abweichungen

### C1. Kopplung per QR-Code, Freigabe durch den Administrator – umgesetzt in 1.5
- Einmal-Code je Konto (8 Zeichen, 15 Minuten, einmal gültig), QR-Code mit Adresse und Code, nur der Administrator erzeugt ihn. Das Gerät ist danach an das Konto gebunden.
- **Abweichung:** Der QR enthält keinen Fingerabdruck des Zertifikats. Bei https mit eigenem Zertifikat zeigt das Gerät den Fingerabdruck beim Koppeln und merkt ihn sich nach Bestätigung.

### C2. Lokale Datenbank bereinigen, Auswahl was neu synchronisiert wird – umgesetzt in 1.5
- Einstellungen › Dieses Gerät › „Lokale Datenbank bereinigen …“: leert Daten und Dokumente des Geräts, fragt: alles / nur meine Anlagen / vorerst nichts; nachgeladene Anlagen behalten oder nicht. Nicht gesendete Änderungen gehen vorher an den Server; ohne Verbindung wird nicht bereinigt.
- **Offen:** feinere Auswahl (einzelne Kunden oder Anlagen je Gerät von Hand). Aufwand klein bis mittel.

### C3. Rechte: neue Tätigkeiten, je Hersteller und Fabrikat – umgesetzt
### C4. Scan der Kennung einer nicht synchronisierten Anlage – umgesetzt

---

## D. Offen wegen technischer Abhängigkeiten oder fehlender Prüfmöglichkeit

### D1. Android-App: nicht auf einem Gerät ausprobiert
- **Stand:** Die App enthält seit 1.5 das ganze Servicebuch. Kopplung und Abgleich sind am PC mit demselben Programm (geraet.py) getestet, der Build läuft über GitHub. Auf einem Handy geprüft wurde nichts: Start, Kamera-Berechtigung, Druckdialog, Speichern in „Downloads“, Abgleich über Mobilfunk/VPN, Dauer des ersten Abgleichs bei großem Bestand.
- **Fehlt gegenüber der App des Service Assistant:** Abgleich bei geschlossener App (er läuft, solange die App offen ist); Öffnen der App durch den QR-Code des Anlagenschilds (in der App „QR scannen“ benutzen); Bluetooth-Brücke.
- **Wer die App 1.4.0 benutzt hat:** nach dem Update neu koppeln; nicht abgeglichene Änderungen der 1.4.0 vorher am Server abgleichen.
- **Voraussetzungen:** Test auf einem Android-Gerät; für den Hintergrund-Abgleich eigener Android-Code (WorkManager).
- **Aufwand:** Gerätetest durch Sie; Hintergrund-Abgleich mittel.

### D2. Protokolle als PDF im Mail-Versand
- **Abhängigkeit:** Am Server muss Edge, Chrome oder Chromium installiert sein (Windows hat Edge; das Docker-Image bringt Chromium mit). Ohne Browser gehen nur Dokumente der Ablage.

### D3. Pläne verkleinern
- **Abhängigkeit:** Ghostscript am Server. In dieser Umgebung war keines installiert; geprüft ist deshalb nur der Weg ohne Verkleinerung (Datei bleibt unverändert, Hinweis ab 5 MB). Der Code für das Verkleinern stammt unverändert aus dem Service Assistant.

### D4. Mail-Passwörter
- **Stand:** unverschlüsselt in der Datenbank des Servers bzw. des Geräts, auf dem sie eingegeben wurden; sie werden nicht zwischen Server und Geräten übertragen. Siehe D8.

### D5. To-Do.txt
- Seit dieser Sitzung einsehbar. Offen daraus waren nur die Punkte Koppeln (jetzt 1.5), Bereinigen (jetzt 1.5), Rechte je Hersteller und Kennung nachladen (beide seit 1.4).

### D6. Revision übernommener Protokolle
- Aus dem Prüfbuch oder dem Service Assistant übernommene Protokolle lassen sich nicht nachträglich bearbeiten (es fehlen die Einzelergebnisse). Bewusst so gelassen.

### D7. Nicht geprüft (wie bisher)
- Echter Windows-Server und Autostart, https im Firmennetz, echte Zentralen, echte Herstellerdateien, iPhone. Neu: echter Mail-Server (geprüft mit einem Testserver ohne Verschlüsselung und Anmeldung).

### D8. Daten verschlüsselt am Server ablegen – nicht gebaut, Entscheidung nötig
- **Was:** Datenbank, Dateien und Mail-Passwörter liegen am Server im Klartext (Sicherungen lassen sich schon verschlüsseln: `sicherung_passwort`). Gewünscht ist, dass nach Möglichkeit alles verschlüsselt liegt.
- **Warum noch nicht:** Es greift in die gesamte Datenhaltung ein und verändert den Betrieb. Drei Wege, die sich deutlich unterscheiden:
  1. **Festplatte bzw. Datenordner vom Betriebssystem verschlüsseln** (BitLocker, LUKS, verschlüsseltes NAS-Volume). Kein Eingriff ins Programm, Standardverfahren, schützt bei Diebstahl des Rechners oder der Platte. Android verschlüsselt den Speicher der App bereits von sich aus.
  2. **Im Programm, Schlüssel je Konto** (wie im Service Assistant „jedes Konto kann die Datenbank öffnen“): Der Schlüssel ist mit den Passwörtern der Konten und den Kennwörtern der Geräte eingepackt. Folge: Nach jedem Neustart ist der Server gesperrt, bis sich jemand anmeldet oder ein Gerät abgleicht; nächtlicher Mail-Versand und Abgleich ruhen so lange. Geht ein Wiederherstellungsschlüssel verloren und alle Passwörter werden zurückgesetzt, sind die Daten weg.
  3. **Im Programm, Schlüsseldatei neben dem Programm:** Server startet ohne Eingabe; schützt Sicherungen und Kopien des Datenordners, nicht den Diebstahl des ganzen Rechners.
- **Technische Abhängigkeit bei 2 und 3:** Python bringt kein AES mit. Entweder das Paket `cryptography` zulassen (AES-256-GCM, Standard; bisher kommt der Server ohne Zusatzpakete aus) oder ein eigenes Verfahren aus Bausteinen der Standardbibliothek (SHAKE-256 als Schlüsselstrom, HMAC-SHA-256 als Prüfwert) – technisch vorbereitet und schnell genug (5 MB in 0,1 s), aber kein genormtes Verfahren.
- **Bleibt in jedem Fall lesbar:** Dateinamen, Zeitpunkte, Verlauf, welche Datensätze zu welcher Anlage gehören.
- **Aufwand:** Weg 1 keiner im Programm; Weg 3 mittel; Weg 2 groß (Sperrzustand in Oberfläche und Geräten, Wiederherstellung, Umstellung des Bestands).

### D9. Auf gekoppelten Geräten nur am Server möglich
- Benutzer, Rollen, Rechte anlegen und ändern; Registrierung; Übernahmen aus Prüfbuch, Service Assistant und Servicebuch-Export; Kopplungscodes. Bewusst so: Der Server führt die Konten.
- An einem Gerät meldet sich nur das gebundene Konto an. Mehrere Konten auf einem Gerät (Wechselschicht) gibt es nicht – Entscheidung nötig, falls gewünscht (Aufwand mittel).
- Versandnachweise von Mails anderer Geräte und des Servers erscheinen auf einem Gerät nicht (umgekehrt schon).
