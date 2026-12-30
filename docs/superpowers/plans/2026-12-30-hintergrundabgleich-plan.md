# Abgleich im Hintergrund – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Android-App gleicht bei gesperrtem Bildschirm und geschlossener App etwa alle 15 Minuten mit dem Server ab.

**Architecture:** WorkManager startet im App-Repository eine Aufgabe, die den vorhandenen Gerätedienst startet und `kopplung.hintergrund_lauf()` aufruft. Der Lauf öffnet den Geräteschlüssel aus dem Keystore nur für seine Dauer und nutzt `sync()`.

**Tech Stack:** Python (Standardbibliothek, cryptography), ES-Module ohne Build, Kotlin 2.0.21, androidx.work, Chaquopy 16.1.

**Spec:** `docs/superpowers/specs/2026-12-30-hintergrundabgleich-design.md`

## Global Constraints
- Deutsch; Ausgabe über `esc()`; Version bleibt; keine echten Daten.
- Der Geräteschlüssel wird nie ohne Keystore gespeichert.
- Lauf endet spätestens nach 480 s vor der nächsten Anfrage; Takt 15 Minuten; nur mit Verbindung.
- Beide Repositorys müssen einzeln zusammenführbar sein.

## Review Focus
- App wird während des Hintergrundlaufs geöffnet → alte Sitzung gilt nicht, Anmeldung klappt und bleibt nach dem Lauf bestehen.
- Prozess stirbt mitten im Senden → Änderung kommt genau einmal an.
- Sperrfrist abgelaufen oder Uhr verstellt → kein Öffnen, Paket gelöscht.
- Passwort am Server geändert → Paket weg, nächster Lauf nur Status.
- Gerät geleert oder umgebunden → Aufgabe schaltet sich ab.

### Task 1: Hintergrundlauf im Gerätedienst
**Files:** Modify `lib/tresor.py`, `lib/kopplung.py`, `server.py`, `tests/app_hilfe.py`, `tests/alle.sh`; Test `tests/hintergrund_test.py`
**Interfaces:** Produces `T.hg_ein(key=None) → Text|None`, `T.hg_aus(paket) → bytes|None`; `K.hintergrund_lauf() → Text`, `K.hintergrund_stopp()`, `POST /api/geraet/hintergrund {an}`, `POST /api/abmelden {auto}`, `status()["hintergrund"]`.
- [ ] Test (Umgebung mit Server und App-Gerät, nachgebildeter Keystore): Einschalten nur angemeldet; Paket ohne Schlüssel im Klartext; neu gestarteter Prozess holt eine neue Notiz und sendet eine offene, danach verschlossen und ohne gültige Sitzung; ausgeschaltet → "aus"; von Hand abgemeldet → "zu"; automatisch abgemeldet → "ok"; Sperrfrist, Uhr, neues Passwort, Gerätesperre, Leeren; Anmeldung während des Laufs bleibt; Abbruch und harter Abbruch verlieren nichts; Laptop: 409.
- [ ] Rot, umsetzen, grün: `python3 tests/hintergrund_test.py`; dazu `sicherheit_test`, `sperrfrist_test`, `kopplung_test`.
- [ ] Commit.

### Task 2: Einstellung und Anzeige
**Files:** Create `web/js/hintergrund.js`; Modify `web/js/einstellungen.js`, `web/js/speicher.js`, `web/js/app.js`, `web/sw.js`, `web/wiki.json`; Test `tests/browser_hintergrund.py`
**Interfaces:** Consumes `status()["hintergrund"]`; Produces `hintergrundHtml(gd) → HTML`, `A.hgSchalten`, `A.hgAndroid`.
- [ ] Test: Abschnitt fehlt ohne `moeglich`; Schalter an/aus mit `aria-checked`; Zeit und Grund; Hinweis bei `gesperrt`; Handy ohne Überbreite; automatisches Abmelden sendet `auto`.
- [ ] Rot, umsetzen, grün: `python3 tests/browser_hintergrund.py`; Commit.

### Task 3: App
**Files (pruefbuch-android):** Create `Hintergrund.kt`; Modify `SbApp.kt`, `PythonHost.kt`, `MainActivity.kt`, `android_main.py`, `app/build.gradle.kts`, `ci/smoke.py`, `AENDERUNGEN.md`
**Interfaces:** Consumes Task 1; Produces `Hintergrund.planen(Boolean)`, `android_main.hintergrund(ordner) → Text`, `hintergrund_stopp()`.
- [ ] Rauchtest: ohne Kopplung "aus"; mit altem Hauptprogramm "aus"; rot, umsetzen, grün; `ci/pruefen.py`.
- [ ] `gradle assembleRelease` mit beiden Ständen des Hauptprogramms; Commit.

### Task 4: Abschluss
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`, `docs/VORGABEN.md`; `bash tests/alle.sh --browser`; Oberfläche prüfen; Durchsicht des ganzen Branches; Pull Requests.
