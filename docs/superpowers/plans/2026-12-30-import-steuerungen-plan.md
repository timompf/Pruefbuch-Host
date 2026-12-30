# Plan: Import ohne Überschreiben, Steuerungen geführt übernehmen

**Ziel:** Kein Import überschreibt eigene Angaben ohne ausdrückliche Wahl; Ringe kommen auch an vorhandene Melder.
**Entwurf:** `docs/superpowers/specs/2026-12-30-import-steuerungen-design.md`
**Vorgaben:** Vanilla-Module ohne neue Pakete, HTML über `esc()`, erfundene Testdaten, Versionsnummer unverändert, neue Module in `web/sw.js`.

- [x] **1 Melder und Ringe:** `importZeilen(P, { typ, std, da, aus })`, `gruppenAbgleichen(gruppen, zeilen, { ersetzen, nurDatei, einz })` in `melderimport.js`; eine Rechnung für Vorschau und Übernahme. Test: `melderimport_test.mjs`, `browser_import_ringe.py`.
- [x] **2 Regeln für Steuerungen:** `vergleich`, `vorwahl`, `anwenden`, `ergaenzung`, `umsetzen`, `folgen` in `steuerimport.js`. Test: `steuerimport_test.mjs`.
- [x] **3 Dialog:** `steuerImportDialog(ziel)`, erreichbar aus „Import & Zentrale“ und Steuergruppen. Test: `browser_steuerimport.py`, `browser_steuerabgleich.py`.
- [x] **4 Übrige Bereiche:** Haken „aus der Datei“ je Zeile (`importabgleich.js`: `konflikte`, `ergaenzbar`, `uebernehmen(r, ausDatei)`). Test: `importabgleich_test.mjs`, `browser_import_zentrale.py`.
- [x] **5 Zurückholen:** `standDavor`, `zurueckholen`, Verlauf. Test: `browser_steuerimport.py`.
- [x] **6 Oberfläche prüfen, Hilfe, Änderungsliste:** `docs/befunde/2026-12-30-import.md`.

**Beim Prüfen besonders beachten:** Datei ohne Meldertypen; gleiche Nummer an zwei Zentralen; zwei Zeilen der Datei an derselben Steuerung; Anlage ändert sich zwischen Import und Abschluss; Zurückholen nach späteren Änderungen.
