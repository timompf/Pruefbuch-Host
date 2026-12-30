# Sicherung an einem zweiten Ablageort – Entwurf (30.12.2026)

**Auftrag:** Entscheidung des Auftraggebers vom 30.12.2026 zum Bericht der Gesamtprüfung: Die nächtliche Sicherung soll auch Dateien und Zertifikat enthalten und auf einem zweiten Laufwerk liegen („ja“).

## Ausgangslage
- Der Server sichert jede Nacht nur die Datenbank nach `daten/sicherung` (Frist `sicherung_tage`, die letzten drei bleiben immer).
- Dateien (`daten/dateien`) und Zertifikat (`daten/zertifikat`) liegen nur einmal vor, auf derselben Festplatte.

## Lösung
- **Einstellung „Zweiter Ablageort“** unter Einstellungen › Server & Sicherung: vollständiger Pfad eines vorhandenen Ordners am Server. Recht „Datensicherung“ (voll).
- **Nach jeder Sicherung** (nachts und „Jetzt sichern“) bringt der Server im Hintergrund in den Unterordner `servicebuch-sicherung`:
  - `sicherung/`: alle Sicherungen der Datenbank des Servers,
  - `dateien/`: alle Dateien; kopiert wird, was fehlt oder eine andere Größe hat (Dateien ändern sich nach dem Hochladen nicht),
  - `zertifikat/`, `stand.json`, `LIESMICH.txt` (Schritte zum Wiederherstellen).
- **Löschen mit Verzug:** Was am Server gelöscht ist, bleibt am zweiten Ort noch `sicherung_tage` Tage (`entfernt.json` merkt den Tag). Sicherungen der Datenbank, die am Server fehlen, verschwinden erst nach derselben Frist; die drei jüngsten bleiben immer.
- **Anzeige:** letzter Lauf (Zeit, Anzahl, neu kopiert), „läuft“, Fehlertext. **Warnung**, wenn der letzte Lauf scheiterte oder älter als zwei Tage ist: in den Einstellungen und als Karte „Sicherung prüfen“ in „Mein Bereich“ für Konten mit dem Recht „Datensicherung“. **Hinweis**, wenn der Ordner auf demselben Laufwerk liegt wie die Daten.

## Entscheidungen
- Die Sicherung im Datenordner bleibt, wie sie ist (nur Datenbank): Sie schützt vor einer beschädigten Datenbank, der zweite Ort vor dem Ausfall der Festplatte.
- Der Server legt einen fehlenden Ordner **nicht** selbst an: Ist das Laufwerk nicht eingehängt, soll er nicht auf die Systemplatte schreiben, sondern warnen.
- Der Ablageort darf nicht im Datenordner liegen.
- Dateien und Zertifikat liegen am zweiten Ort wie im Datenordner. Mit Passwort der Sicherung ist dort wie bisher nur die Datenbank verschlüsselt (`.db.enc`).
- `einstellungen.json` und Schlüsseldateien gehören nicht in die Ablage.
- Gekoppelte Geräte (App, Laptop) haben keinen zweiten Ablageort.
- Unter Linux/macOS bekommt der Ordner `servicebuch-sicherung` die Rechte 0700.

## Schnittstelle
- `GET /api/sicherung` → zusätzlich `ziel: {ordner, stand, warnung, hinweis}`
- `PUT /api/sicherung {"ziel": "<Pfad>"}` (leer = abschalten); Eintrag im Verlauf
- `POST /api/sicherung` → `{"datei", "ziel": true|false}`
- `GET /api/sicherung/hinweis` → `{warnung}` (für „Mein Bereich“)

## Tests
- `tests/server_test_sicherung_ziel.py`: Prüfung der Eingabe, erster und folgende Läufe, beschädigte Kopie, Fristen, Ablageort fehlt, Rechte, Wiederherstellen eines Servers allein aus dem zweiten Ort.
- `tests/browser_sicherung_ziel.py`: Feld, Meldungen, Stand, Karte in „Mein Bereich“ (PC und Handy), Techniker sieht nichts.

## Nicht geprüft
Windows, Netzlaufwerke, sehr große Dateimengen (erster Lauf dauert so lange wie das Kopieren aller Dateien).
