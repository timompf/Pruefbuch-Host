# Löschen, Papierkorb, Gerätespeicher – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Anhänge und Dokumente im laufenden Auftrag löschen (fremde auf Antrag), Papierkorb mit Frist, Dateien nach Frist nur vom Gerät entfernen.

**Architecture:** Der vorhandene Löschvermerk (`dateien.weg/weg_am`, `daten.weg`) wird sichtbar und wiederherstellbar. Die Regeln stehen rein in `web/js/loeschregeln.js` und gleichlautend in `lib/loeschen.py`; der Server setzt sie durch. Das Entfernen vom Gerät liegt in `lib/geraetespeicher.py` und läuft nach dem Dateiabgleich.

**Tech Stack:** Python-Server, SQLite, Vanilla-ES-Module, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-loeschen-geraetespeicher-design.md`

## Global Constraints
- Deutsch, `esc()` um jede Ausgabe, keine neuen Abhängigkeiten, Versionsnummer unverändert, Testdaten erfunden.
- Abgelehntes Löschen antwortet mit 403 (ältere Geräte holen dann den Stand des Servers zurück).
- „Löschen“ und „Vom Gerät entfernen“ nie vermischen, auch nicht im Text.

## Review Focus
1. Auf dem Gerät gelöscht, inzwischen abgeschlossen: Datei kommt zurück.
2. Noch nicht hochgeladene Datei: wird nie vom Gerät entfernt, auch nicht mit „Jetzt aufräumen“.
3. Entfernte Datei: Abgleich lädt sie nicht nach, Öffnen schon.
4. Umhängen an einen anderen Auftrag hebt die Sperre nach dem Abschluss nicht auf.
5. Älterer Server: Aufräumen lässt alles liegen.

### Task 1: Regeln und Rechte
**Files:** Create `web/js/loeschregeln.js`, `lib/loeschen.py`, `tests/loeschregeln_test.mjs`; Modify `web/js/rollenrechte.js`, `web/js/fach.js`, `server.py`, `tests/rollenrechte_test.mjs`
**Produces:** `ortVon(x, hol)`, `stand(ort, hol, fertig)` → `'laufend'|'zu'|''`, `urteil({stand, recht, eigen, sonst})` → `'loeschen'|'antrag'|'zu'|''`, `fehlendeProtokolle(auftrag, dokumente)`; Recht `anhaenge`: `alle|eigene|keine`, `RR.anhaengeRecht(ich, einstellung)`, `anhaenge_recht(ich)`.
- [ ] Test, rot, Code, grün, Commit

### Task 2: Server – Löschen, Sperre, Pflichtdokument, Antrag, Papierkorb
**Files:** Modify `server.py`, `lib/kopplung.py`, `lib/partner.py`; Test `tests/server_test_loeschen.py`, `tests/alle.sh`
**Produces:** `DELETE /api/dateien/<id>` und `weg` bei `dokument` nach den Regeln; `PUT /api/dateien/<id> {weg:false}`; `GET /api/papierkorb?auftrag=<id>` → `{liste:[{art,id,name,kat,anlage,auftrag,am,von,bis,darf}], tage}`; `POST /api/papierkorb {art,id,was:"zurueck"|"endgueltig"}`; Datensatzart `loeschantrag`; Feld `dw_<id>` am Auftrag; Einstellung `vorgaben.papierkorbTage`.
- [ ] Test, rot, Code, grün, Commit

### Task 3: Gerätespeicher
**Files:** Create `lib/geraetespeicher.py`, `tests/geraetespeicher_test.py`; Modify `lib/kopplung.py`, `server.py`
**Produces:** `entfernbar(...)`, `regel(...)`; `POST /api/geraet/speicher {was:"stand"|"regel"|"vorschau"|"aufraeumen"}`; Tabelle `lokal_datei(id, genutzt, entfernt)`; Einstellung `geraetespeicher.b_<konto>`, `vorgaben.speicherApp/speicherLaptop/speicherLaufend`.
- [ ] Test, rot, Code, grün, Commit

### Task 4: Oberfläche Auftrag, Dokumente, Abschluss, Mein Bereich
**Files:** Create `web/js/loeschen.js`; Modify `anhaengeui.js`, `phasenteile.js`, `anlage.js`, `auftrag.js`, `dokumenteditor.js`, `kette.js`, `abschlussauftrag.js`, `meinbereich.js`, `app.css`, `sw.js`; Test `tests/kette_test.mjs`, `tests/browser_loeschen.py`
- [ ] Test, rot, Code, grün, Commit

### Task 5: Einstellungen und Hilfe
**Files:** Modify `einstellungen.js`, `web/wiki.json`, `AENDERUNGEN.md`, `docs/TODO.md`, `docs/VORGABEN.md`, `LIES MICH.txt`; Test `tests/browser_loeschen.py`
- [ ] Test, rot, Code, grün, Commit

### Task 6: Prüfung der Oberfläche, voller Testlauf, Pull Request
