# „Server & Sicherung“ aufteilen: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Schritte als Kästchen.

**Goal:** Sechs Abschnitte mit je einem Thema statt einer langen Seite.
**Architecture:** Abschnitte in `TABS` und `ANSICHT` von `web/js/einstellungen.js`; Papierkorb in `speicherui.js`, Archiv und Fristen in `archivui.js`.
**Tech Stack:** Vanilla-ES-Module, Playwright.
**Spec:** `docs/superpowers/specs/2026-12-30-server-sicherung-aufteilen-design.md`

## Global Constraints
- Nur Oberfläche; keine Änderung an Rechten, Fristen, Server-Schnittstellen.
- Alles aus Daten über `esc()`. Deutsch. Versionsnummer bleibt.

## Review Focus
- „Vorzeitig löschen“ im Papierkorb, ohne dass das Archiv vorher offen war: Gründe müssen geladen sein.
- Recht „Datensicherung“ ohne Administrator: kein Archiv, in „Aufbewahrung“ nur der Papierkorb.
- Gekoppeltes Gerät: kein Archiv, keine Fehlermeldung.
- Server nicht erreichbar: jede Seite zeigt Überschrift und Grund.
- Schneller Wechsel der Abschnitte: späte Antwort schreibt nicht in die falsche Seite.

### Task 1: Abschnitte und Seiten
**Files:** Modify `web/js/einstellungen.js`, `web/js/speicherui.js`, `web/js/archivui.js`, `web/app.css`; Test `tests/browser_einstellungen.py`, `tests/browser_archiv.py`, `tests/browser_geraetespeicher.py`, `tests/browser_layout.py`
**Interfaces:** Produces `papierkorbAnsicht(c)` (speicherui), `archivAnsicht(c)` und `aufbewahrungAnsicht(c)` (archivui), je `(Element) → void`.
- [ ] Tests auf die sechs Abschnitte umstellen, dazu die Fälle aus „Review Focus“; Lauf: rot
- [ ] Seiten umsetzen; Lauf derselben Tests: grün
- [ ] Einchecken

### Task 2: Verweise und Texte
**Files:** Modify `web/wiki.json`, `server.py` (Text der Importmeldung), `AENDERUNGEN.md`, `docs/VORGABEN.md`, `docs/TODO.md`
- [ ] Wege auf die neuen Seiten umstellen; `wiki_test`, `vertraulich_test`: grün
- [ ] Einchecken

### Task 3: Oberfläche prüfen
- [ ] Bilder PC und Handy, hell und dunkel; Design-Kritik, Design-Prüfung, Barrierefreiheit; Befunde beheben, Bericht `docs/befunde/2026-12-30-server-sicherung-oberflaeche.md`
