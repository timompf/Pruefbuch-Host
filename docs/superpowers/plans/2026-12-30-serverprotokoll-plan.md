# Serverprotokoll – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Serverprotokoll mit Bereichen, vorher/nachher, Fristen, eigenem Recht und eigener Seite.
**Architecture:** `lib/protokoll.py` hält Regeln und Abfragen, `server.py` ruft es über `verlauf()`; `web/js/serverprotokoll.js` zeichnet den Abschnitt.
**Tech Stack:** Python-Standardbibliothek, SQLite, Vanilla-ES-Module.
**Spec:** docs/superpowers/specs/2026-12-30-serverprotokoll-design.md

## Global Constraints
- Keine neuen Pakete; Texte Deutsch; HTML nur über `esc()`; keine Versionsnummer ändern.
- `verlauf(wer, aktion, ziel="")` bleibt aufrufbar wie bisher (andere Zweige nutzen es).
- Am gekoppelten Gerät bleibt die Tabelle `verlauf` unverändert (verschlüsselte Sicht).
- Keine Passwörter, Schlüssel, Codes in Einträgen.

## Review Focus
- Sehr viele Fehlversuche mit wechselnden Namen: Tabelle wächst begrenzt.
- CSV mit eingetippten Namen, die mit `=`, `+`, `-`, `@` beginnen: Tabellenprogramm führt nichts aus.
- Datenbank einer älteren Version: alte Einträge erhalten einen Bereich, nichts geht verloren.
- Abgebrochener Abgleich (ROLLBACK): kein Eintrag über eine nicht erfolgte Änderung.
- Konto mit dem Recht, aber eingeschränkter Sicht: keine Einsicht.

### Task 1: Regeln und Tabelle
**Files:** Create `lib/protokoll.py`; Modify `server.py` (`db_start`, `verlauf`, `papierkorb_leeren`); Test `tests/protokoll_test.py`.
**Interfaces (Produces):**
- `BEREICHE: dict`, `FRISTEN = {"anmeldung": (30,60,90,180,365), "verwaltung": (365,730,1095,1825)}`, `STANDARD = {"anmeldung": 90, "verwaltung": 730}`
- `bereich_von(aktion) -> str`; `unterschied(alt, neu, namen=None) -> [[feld, vorher, nachher]]`
- `spalten(d)`; `schreiben(d, zeit, wer, aktion, ziel, bereich=None, adresse="", aend=None) -> id`
- `Fehlversuche().melden(d, zeit, name, adresse, ziel, art)`; `suchen(d, f, max) -> {eintraege, gesamt, personen}`; `csv_text(rows)`; `kuerzen(d, fristen, jetzt)`
- [ ] Test schreiben, rot sehen, bauen, grün, Commit.

### Task 2: Ereignisse am Server
**Files:** Modify `server.py` (anmelden, abmelden, benutzer, zusammenfuehren, Nachtlauf, Start, Mail), `lib/kopplung.py`; Test `tests/server_test_protokoll.py`.
**Consumes:** Task 1. **Produces:** `verlauf(wer, aktion, ziel="", bereich=None, adresse="", aend=None)`, `aenderung_protokollieren(d, wer, art, rid, alt, neu, war_weg, weg)`.
- [ ] Je Ereignis der Spec eine Prüfung, rot, bauen, grün, Commit.

### Task 3: Einsicht, Export, Fristen, Recht
**Files:** Modify `server.py` (`VERW_RECHTE["protokoll"]`, Routen `GET /api/protokoll`, `GET /api/protokoll/csv`, `PUT /api/protokoll/fristen`), `web/js/rollenrechte.js`; Test `tests/server_test_protokoll.py`.
- [ ] Rechte, Filter, Einsicht einmal je Tag, CSV, Fristen: rot, bauen, grün, Commit.

### Task 4: Seite
**Files:** Create `web/js/serverprotokoll.js`; Modify `web/js/einstellungen.js`, `web/sw.js`, `web/wiki.json`, Stylesheet; Test `tests/browser_serverprotokoll.py`, Anpassung `browser_einstellungen`, `browser_layout`.
- [ ] Browsertest PC und Handy rot, bauen, grün, Bildschirmfotos ansehen, Commit.

### Task 5: Abschluss
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`, `tests/alle.sh`; `bash tests/alle.sh --browser`; Durchsicht des ganzen Zweigs; Pull Request.
