# Inbetriebnahme unterbrechen und wieder aufnehmen – Umsetzungsplan

> **Für ausführende Sitzungen:** Skill superpowers:executing-plans, Aufgabe für Aufgabe, jeweils zuerst der rote Test.

**Ziel:** Abgebrochene Inbetriebnahmen, Meldertausche und Anlagenänderungen lassen sich mit allen Eingaben fortsetzen; die Rückfrage trennt „Später fortsetzen“ klar vom Abbruch.

**Aufbau:** Regeln in einem reinen Modul `web/js/wiederaufnahme.js` (ohne Imports), Oberfläche in `web/js/wiederaufnahmeui.js` (Karte, Startdialog, Fortsetzen) und `web/js/ibn.js` (Rückfrage). Der Server erlaubt in `aendern()` genau den Wechsel, der an einem neuen Eintrag in `abbrueche` erkennbar ist.

**Technik:** Vanilla-ES-Module, Python-Server, SQLite, Node- und Playwright-Tests.

**Entwurf:** `docs/superpowers/specs/2026-12-30-ibn-fortsetzen-design.md`

## Für alle Aufgaben
- Alles auf Deutsch, Ausgaben über `esc()`, keine neuen Abhängigkeiten, Versionsnummer unverändert.
- Nur `Inbetriebnahme`, `Meldertausch`, `Anlagenänderung`; Wartung und Inspektion bleiben endgültig.
- Knöpfe der Rückfrage wörtlich: „Weiter bearbeiten“ (Fokus) · „Später fortsetzen“ · „<Art> abbrechen“ (rot). „Abbrechen“ steht nie allein.
- Muss ohne Verbindung gehen: Alles, was offline nach dem Abbruch geschieht (fortsetzen, weiterarbeiten, abschließen, erneut abbrechen), kommt in **einer** Änderung am Server an.

## Worauf bei der Durchsicht achten
1. Offline fortgesetzt **und abgeschlossen**, bevor abgeglichen wurde: Der Server nimmt den Abschluss an (Aufgabe 1).
2. Offline fortgesetzt und erneut abgebrochen: angenommen, beide Abbrüche stehen in `abbrueche`/`abgebrochen` (Aufgabe 1).
3. Gerät, das den Abbruch nicht kennt, schickt weitere Eingaben: weiterhin abgelehnt (Aufgabe 1).
4. Enter im Feld „Grund“ und Escape lösen keinen Abbruch aus (Aufgabe 3).
5. Mehrere abgebrochene an einer Anlage: angeboten wird die jüngste, und nur, wenn seither keine gleichartige abgeschlossen wurde (Aufgabe 2).

### Aufgabe 1: Server erlaubt die Wiederaufnahme
**Dateien:** `server.py`, neu `tests/server_test_wiederaufnahme.py`, `tests/alle.sh` (Liste der Servertests).
**Liefert:** `wiederaufnahme(alt, felder) -> bool` (erkennt: Art passt, `alt.status == "abgebrochen"`, `abbrueche` = bisherige Liste + mindestens ein Eintrag, dessen `grund/zeit/von` dem Abbruch entsprechen, mit `weiterVon` und `weiterZeit`; `status` „laufend“, „abgeschlossen“ oder erneut „abgebrochen“) und `wiederaufnahme_pruefen(d, ich, rid, alt, felder)` (wirft `Fehler(…, {"ablegen": True})`).

- [ ] Test schreiben: Fortsetzen 200 und Stand „laufend“; danach Eingaben 200; ohne `abbrueche`, mit falschem Grund, mit gekürzter Liste je 409; Wartung 409; storniert 409; andere laufende Prüfung an der Anlage 409 und Eintrag in `konflikte`; Auftrag abgeschlossen 409, interner abgeschlossen 200, archiviert 409; ohne Tätigkeit 403; „abgeschlossen“ in einem Schritt 200, erneut „abgebrochen“ 200; fremde Eingabe an abgebrochener 409.
- [ ] `python3 tests/server_test_wiederaufnahme.py` → rot (Fortsetzen 409).
- [ ] Umsetzen; laufende Prüfung und Auftrag nur prüfen, wenn der neue Stand „laufend“ ist (fertige Arbeit geht nicht verloren).
- [ ] Test grün, dazu `server_test_v14`, `server_test_abschluss`. Commit.

### Aufgabe 2: Regeln der Oberfläche
**Dateien:** neu `web/js/wiederaufnahme.js`, `tests/wiederaufnahme_test.mjs`; `web/sw.js`, falls die Dateiliste dort geführt wird.
**Liefert:**
- `ARTEN`, `moeglich(p)` (Art passt, abgebrochen)
- `sperre(p, { anlage, laufend, auftrag, auftragZu, darf })` → `''` oder Grund als Text
- `fortsetzenFelder(p, { name, zeit })` → `{ status, abgebrochen: null, abbrueche }`
- `seither(p, vorgaenge)` → seit dem Abbruch abgeschlossene Vorgänge der Anlage
- `angebot(pruefungen, { anlage, art, auftrag })` → jüngste, die sich anbieten lässt, oder `null`

- [ ] Test mit allen Fällen, rot, umsetzen, grün, Commit.

### Aufgabe 3: Rückfrage und „Später fortsetzen“
**Dateien:** `web/js/ibn.js`, Test neu `tests/browser_ibn_fortsetzen.py`; Hinweise in `tests/browser_dialog_enter.py` u. a. nur bei gewollter Änderung anpassen.
**Liefert:** `A.ibVerwerfen` (Rückfrage), `A.ibSpaeter` (pausiert, führt zum Auftrag oder zur Anlage); Menü „⋯“ mit beiden Punkten.

- [ ] Test: Titel, drei Knopftexte, Fokus auf „Weiter bearbeiten“, Enter im Grund ohne Wirkung; „Später fortsetzen“ lässt den Stand „laufend“ und beendet die laufende Zeit; Abbruch setzt „abgebrochen“ mit Grund.
- [ ] Rot, umsetzen, grün, Commit.

### Aufgabe 4: Fortsetzen
**Dateien:** neu `web/js/wiederaufnahmeui.js`, `web/js/ibn.js` (`abgeschlossen`, `abgeschlossenKnoepfe`, drei Startdialoge), `web/js/anlage.js` (`pruefungen`), `web/js/vorortui.js` (`internerAuftragOeffnen(id)`), `web/app.css` bei Bedarf.
**Liefert:** `karte(p)`, `knopf(p)`, `startKarte(aid, art, auftrag)`, `A.ibFortsetzen`.

- [ ] Test: Karte mit Datum, Name, Grund; Fortsetzen → Eingaben da, heutiger Tag in `tage`, Zeit läuft, interner Auftrag offen, `abbrueche` am Server; gesperrter Knopf nennt den Grund, wenn eine andere Prüfung läuft, mit Verweis; Rückfrage nur nach einem zwischenzeitlichen Abschluss; Zeile in Anlage › Prüfungen; Startdialog bietet an und „Neu beginnen“ legt neu an; Anlagenänderung und Meldertausch; Wartung ohne Knopf; 390 px Breite ohne Überlauf.
- [ ] Rot, umsetzen, grün, Commit.

### Aufgabe 5: Hilfe, Vorgaben, Änderungen
**Dateien:** `web/wiki.json` (Artikel `bedienung-inbetriebnahme`, `ausgabe`/`stand` erhöhen), `docs/VORGABEN.md`, `AENDERUNGEN.md`, `docs/TODO.md`.
- [ ] Texte, `node tests/wiki_test.mjs`, `node tests/anleitung_test.mjs`, `python3 tests/vertraulich_test.py`, Commit.

### Aufgabe 6: Oberfläche prüfen
Rundgang über alle Hauptseiten (PC 1300 px, Handy 390 px) mit den Skills design-critique, design-review, accessibility-review. Befunde nach `docs/befunde/`, Eindeutiges gleich beheben, Größeres Timon vorlegen.
- [ ] Danach `PARALLEL=3 bash tests/alle.sh --browser` grün, Durchsicht des ganzen Zweigs, Pull Request.
