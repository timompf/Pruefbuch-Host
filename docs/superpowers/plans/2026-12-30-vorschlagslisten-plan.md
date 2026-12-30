# Vorschlagslisten – Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Eine einheitliche Vorschlagsliste für alle Textfelder, keine Ausfüll-Popups des Browsers.
**Architecture:** Regeln in `vorschlagsliste.js` (rein), Anzeige und Tasten in `feldliste.js` (Ereignisse am Dokument), Kennzeichnung der Felder in `ausfuellen.js` (MutationObserver). `<datalist>` bleibt nur Datenträger, verbunden über `data-liste` statt `list`.
**Tech Stack:** Vanilla-ES-Module, keine neuen Pakete.
**Spec:** `docs/superpowers/specs/2026-12-30-vorschlagslisten-design.md`

## Global Constraints
- Deutsch; Ausgabe über `esc()`; Tippflächen ≥ 44 px bei Touch; keine Änderung an Arbeitselementen; neue Dateien in `web/sw.js`.
- `felder()`, `combobox()` und `lesen()` behalten ihre Schnittstelle.

## Review Focus
- Freier Text, der nur Teil eines Eintrags ist („1“ bei Leitung „10“) → Enter übernimmt den Text, nicht den Eintrag.
- Abhängige Listen (Hersteller → Typ) → nach Auswahl des Herstellers zeigt „Typ“ nur dessen Werte.
- Neuzeichnen, während die Liste offen ist → keine verwaiste Liste.
- Esc im Dialog → schließt nur die Liste, der Dialog bleibt.
- Anmeldung → Kennwortverwalter arbeiten weiter.

## Aufgaben
- [x] 1. Regeln: `treffer(eintraege, text, max) → { liste: [{ wert, unter, teile }], mehr }`, `vorgewaehlt(text, liste, erste) → Index | -1`; Test `tests/vorschlagsliste_test.mjs`
- [x] 2. `feldliste.js` mit `platziere(el, box, minBreite)`; Umstellung aller `list=`; `combobox()` und Gerätetabelle angeschlossen; Test `tests/browser_vorschlagslisten.py`, statische Prüfung gegen neue `list=` im Node-Test
- [x] 3. `ausfuellen.js`: `kennzeichnen(input, chrom)`; Test im selben Browsertest, Nachweis mit echtem Chrome-Profil
- [x] 4. Auswahlfelder (`select`) in Dialogen und Formularen: Liste im gleichen Aussehen
- [x] 5. Prüfung der Oberfläche PC/Handy, `AENDERUNGEN.md`, `VORGABEN.md`, `TODO.md`, alle Tests
