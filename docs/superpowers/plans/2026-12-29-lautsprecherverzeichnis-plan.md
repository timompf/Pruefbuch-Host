# Lautsprecherverzeichnis aus Plänen – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nummern an Meldern und Lautsprechern auch aus Bildern lesen, daraus ein anpassbares Lautsprecherverzeichnis und ein Blockschaltbild erzeugen; das Verzeichnis ist einlesbar.

**Architecture:** Reine Module ohne Imports für Bild → Text (`planlesen.js`), Text → Lautsprecher und Tabelle → Lautsprecher (`lautsprecher.js`). Dialoge in eigenen Dateien. Gespeichert wird in der vorhandenen Liste `anlage.geraete.ssaalinien`; das Blockschaltbild nutzt `bildAusAnlage` mit offenen Leitungen.

**Tech Stack:** ES-Module ohne Build, Python-Server, Ghostscript (nur Server), node für reine Tests, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-lautsprecherverzeichnis-design.md`

## Global Constraints
- Deutsch; HTML-Ausgabe über `esc()`; keine neue Abhängigkeit; keine Bilder oder Daten der Beispielpläne im Repository.
- Neue Dateien in `web/sw.js` eintragen; Version bleibt.
- Nichts ohne Bestätigung speichern, von Hand Angelegtes nie überschreiben.
- Neue Symbolkürzel sind nie Meldertyp und stehen in `BHE_NUR_GEWAEHLT`.
- Aktionsnamen `A.xyz` programmweit eindeutig (Vorsatz `ls`).

## Review Focus
- Gedreht fotografierter oder hochkant gespeicherter Plan → Beschriftung wird trotzdem gelesen, Marker liegen richtig.
- Zwei Schilder berühren sich (A über B, Gruppe neben Gruppe) → zwei Nummern, nicht eine falsche.
- Verzeichnis zweimal eingelesen → nichts doppelt, Orte von Hand bleiben.
- Linie nur mit Anzahl (Altbestand) → Anzeige, Word und Blockschaltbild funktionieren ohne Einzellautsprecher.
- Plan am Objekt mit BMA und SAA → Melder gehen an die BMA, Lautsprecher an die SAA.

### Task 1: Bild → Text
**Files:** Create `web/js/planlesen.js`, `web/js/planschrift.js`, `tools/planschrift/`; Test `tests/planlesen_test.mjs`
**Interfaces:** Produces `seiteLesen({ px, b, h }, netz, melden?) → [[Text, x, y, h, Farbe, Sicherheit], …]` (x, y 0…1 der ungedrehten Seite), `netzLaden(text) → netz`.
- [ ] Test: erfundener Plan (im Test aus Strichziffern gezeichnet) mit Schildern „03/01“, „K 3A/2“ in Gelb, Grün, Rot und ohne Farbe; erwartet alle Texte, Lage ± 1 %, Farbe; dasselbe um 90° gedreht; zwei berührende Schilder getrennt.
- [ ] Umsetzen, Test grün, Commit.
### Task 2: Lautsprecher aus Texten
**Files:** Create `web/js/lautsprecher.js`; Test `tests/lautsprecher_test.mjs`
**Interfaces:** Produces `lesenLs(text) → { kreis, nr } | null`, `trefferLs(texte) → [{ kreis, nr, zu, x, y, seite, sicher, mehrfach }]`, `vorschlagLs(T, linien, aufPlan) → { liegt, linien: [{ kreis, vorhanden, neu, da, luecken }] }`, `uebernehmenLs(linien, L, id) → linien`, `tabelleLs(rows) → { L, hin } | null`, `teilnehmerLs(linien) → [Teilnehmer]`, `zeilenLs(linien) → rows`.
- [ ] Tests: „K 3A/2“, „LS03B-12“, „3A.4“ gelesen; „12/24 V“, „1/100“, „EG“ nicht; A/B übereinander → ein Lautsprecher mit `zu`; getrennt → zwei; Abgleich ohne Doppel; Tabelle je Linie und je Lautsprecher; Ausgabe wieder einlesbar.
- [ ] Umsetzen, Test grün, Commit.
### Task 3: Melder und Lautsprecher am Plan erkennen
**Files:** Create `web/js/planbild.js`, `web/js/planleser.js`, `web/js/lautsprecherplan.js`; Modify `web/js/planerkennung.js`, `planerkennungui.js`, `planeditor.js`, `plaene.js`, `server.py`, `web/sw.js`; Test `tests/planerkennung_test.mjs`, `tests/server_test_planseite.py`, `tests/browser_planbild.py`
**Interfaces:** Consumes Task 1, 2. Produces `bildLesen(planId, melden) → texte`, feinere Seitenbilder in `plan_seiten` (statt eines eigenen Endpunkts).
- [ ] Tests: Farbe → Meldertyp; Bildplan hochladen → Dialog schlägt Melder vor; SAA-Plan → Linien und Marker; unsichere nicht angehakt.
- [ ] Umsetzen, Tests grün, Commit.
### Task 4: Verzeichnis bearbeiten, einlesen, ausgeben
**Files:** Create `web/js/lautsprecherui.js`, `web/vorlagen/lautsprecherverzeichnis.docx`; Modify `web/katalog.json`, `web/js/anlage.js`, `ibnanlage.js`, `word.js`, `web/wiki.json`; Test `tests/browser_lautsprecher.py`
- [ ] Tests: Linie mit Lautsprechern von Hand anlegen; CSV einlesen, zweimal → unverändert; Word ausgeben und wieder einlesen; im Vorgang ebenso.
- [ ] Umsetzen, Tests grün, Commit.
### Task 5: Blockschaltbild der SAA
**Files:** Modify `web/js/blockschaltbild.js`, `bsbeditor.js`, `dokumenteditor.js`, `plaene.js`; Test `tests/blockschaltbild_test.mjs`, `tests/browser_lautsprecher.py`
**Interfaces:** Consumes `teilnehmerLs`.
- [ ] Tests: Linie offen (keine Rückleitung), Name „Linie 3A“, Symbol Lautsprecher, „neu einlesen“ behält Handänderungen, BMA-Bilder unverändert.
- [ ] Umsetzen, Tests grün, Commit.
### Task 6: Oberfläche prüfen, Unterlagen, Pull Request
- [ ] design-critique, design-review, accessibility-review; Befunde beheben oder in `docs/befunde/` festhalten.
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`, `docs/VORGABEN.md`, Hilfe; `bash tests/alle.sh --browser`; Pull Request.
