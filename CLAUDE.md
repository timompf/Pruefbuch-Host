# Regeln für Claude – BMA Servicebuch, Hauptprogramm (Pruefbuch-Host)

Diese Regeln gelten für jede Claude-Sitzung in diesem Repository, egal wer sie startet. Menschliche Regeln: `MITARBEIT.md`. **Allgemeine Vorgaben des Auftraggebers für Programm und Oberfläche: `docs/VORGABEN.md` – bei jeder Aufgabe beachten und neue allgemeine Vorgaben dort ergänzen.**

## Sprache und Stil
- Antworten, Code-Kommentare, Oberflächentexte, Commit-Nachrichten: **Deutsch**.
- Vanilla-ES-Module in `web/js` ohne Build-Schritt; Python-Server ohne Zusatzpakete außer `cryptography`. Keine neuen Abhängigkeiten ohne Absprache.
- Jede Ausgabe von Daten in HTML über `esc()`. Offline-first: alles muss ohne Verbindung erfassbar sein; Datensätze werden **je Feld** abgeglichen (bei Listen, die zwei Geräte gleichzeitig ändern könnten, ein Feld je Eintrag, z. B. `no_<id>`, `kr_<kunde>`).

## Git und Pull Requests (verbindlich)
- **Niemals auf `main` pushen, niemals `main` zusammenführen, kein Force-Push auf fremde Branches.** Zusammenführen tut ein Mensch.
- Jede Aufgabe in einem eigenen Branch von `main` (`feature/…`, `fix/…`, `docs/…`); vor Arbeitsbeginn `git fetch` und von aktuellem `main` abzweigen.
- Am Ende: Branch pushen und **Pull Request nach `main`** mit ausgefüllter Vorlage (`.github/pull_request_template.md`) öffnen.
- **Versionsnummer nicht ändern**, außer der Auftrag lautet ausdrücklich „Release <Version>“.
- Eintrag in `AENDERUNGEN.md` unter **Unveröffentlicht** (kurz, was sich für den Benutzer ändert, mit Dateinamen).
- Aufgabe in `docs/TODO.md` mit Namen und Branch eintragen bzw. beim Abschluss austragen.

## Arbeitsweise
- Größere Aufträge: erst Entwurf (`docs/superpowers/specs/JJJJ-MM-TT-<thema>-design.md`) mit dem Auftraggeber abstimmen, dann Plan (`docs/superpowers/plans/…`), dann umsetzen. Bestehende Entwürfe und Pläne dort lesen, bevor du etwas neu erfindest.
- **Testgetrieben:** zuerst ein Test, der fehlschlägt, dann der Code. Reine Logik in Modulen ohne Imports mit `tests/<modul>_test.mjs`; Server in `tests/server_test_*.py`; Oberfläche mit Playwright (`tests/ibn_helfer.py` als Gerüst).
- Vor dem Pull Request: `bash tests/alle.sh` (bei Oberflächenänderungen `--browser`) – alles grün, Ausgabe gelesen. Rote Tests, die du nicht verursacht hast, im Pull Request benennen.
- Bestehende Tests nur anpassen, wenn sich das Verhalten gewollt ändert – im Pull Request begründen.
- **Das Repository ist öffentlich.** Nie einchecken: Kennwörter, Tokens, Schlüssel, `.env`, echte Kunden-/Anlagen-/Personendaten, Dateien aus „Fachwissen“ – auch nicht verändert als Testdatei. Testdaten komplett erfinden (nur Aufbau eines echten Exports übernehmen, alle Werte ausdenken) unter `tests/beispieldaten/`; Mailadressen nur `example.org`/`*.example`. Regeln: `MITARBEIT.md` › „Vertrauliches“.
- `tests/vertraulich_test.py` nie abschwächen, um einen Fund zu umgehen. Vor jedem Commit `git status`/`git diff --cached --stat` lesen; keine Datei unklarer Herkunft aufnehmen.
- Findest du Vertrauliches (auch im Verlauf, in Releases oder im Android-Repository): nicht still löschen, sondern dem Auftraggeber melden (Fundstelle, Art, Risiko, Vorschlag); einen offengelegten Schlüssel als verbraucht behandeln.

## Aufbau (Kurzfassung)
- `server.py`: HTTP-Server, SQLite-Tabelle `daten` (`{id, art, d}`), Abgleich je Feld (`zusammenfuehren`), Rechte (`SCHREIBEN`/`LOESCHEN`, `sicht()`).
- `lib/`: Kopplung, Importe, PDF, Verschlüsselung, Stammdaten-Regeln (`stamm.py`).
- `web/js/`: Oberfläche; `fach.js` Fachlogik, `speicher.js` lokale Datenbank/Abgleich, `kern.js` Hilfen und Dialoge; reine Module (`stamm.js`, `entwurf.js`, `buchung.js` …) ohne Imports.
- `geraet.py`: dasselbe Programm auf einem gekoppelten Gerät (Laptop; in der App über pruefbuch-android).
- Die Android-App (pruefbuch-android) baut `server.py`, `geraet.py`, `lib/*.py` und `web/` ein – Änderungen an Dateinamen dort mitdenken.
