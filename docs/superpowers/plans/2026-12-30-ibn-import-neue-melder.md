# Plan: Importierte Melder, Geräte und Steuerungen in die Inbetriebnahme

> Umsetzung mit superpowers:executing-plans, Aufgabe für Aufgabe.

**Ziel:** Was ein Import in der Inbetriebnahme neu bringt, ist sofort im Prüfumfang; Bestand bleibt draußen und lässt sich von Hand holen.
**Aufbau:** Erkennung in einem reinen Modul (`neuerkennung.js`), Übernahme in `entwurf.js`, Umfang der Listen in einem reinen Modul (`ibnumfang.js`), Oberfläche in den vorhandenen Bausteinen.
**Entwurf:** `docs/superpowers/specs/2026-12-30-ibn-import-neue-melder-design.md`

## Feste Vorgaben
- Vanilla-ES-Module, keine neuen Abhängigkeiten, Ausgaben über `esc()`, je Eintrag ein Feld.
- Symbole und Darstellung der Meldermatrix bleiben unverändert.
- 12 Monate Spielraum beim Alter; nur Jahr bekannt = ganzes Jahr als Spanne.
- Laufende Inbetriebnahmen verlieren keine beantworteten Punkte, abgeschlossene bleiben unverändert.
- Versionsnummer bleibt.

## Worauf bei der Durchsicht zu achten ist
- Zweiter Import derselben Datei: ändert nichts, holt Zurückgesetztes nicht wieder.
- Datei mit Gruppenzeilen („MG 1, 12 Melder, Alter“): kein Vergleich je Melder.
- Seriennummer „0“ oder „?“ ist keine Angabe.
- Gerät ohne Verbindung, Abschluss auf einem anderen Gerät: gleiche Prüfpunkte, da nur Felder des Vorgangs und der Anlage gelten.
- Revision einer alten Inbetriebnahme zeigt weiter alle Netzteile und Steuerungen.

## Aufgabe 1: Erkennung (`web/js/neuerkennung.js`, `tests/neuerkennung_test.mjs`)
- `spanne(alter) → [von, bis] | null` (Monate); `seriennummern(teilnehmer) → Map „mg/nr“ → SN`
- `einstufen(entwurf, zeilen, { sn, snAlt, beginn, dazu, einz }) → { neu: Set, unklar: Set }`
- `seitBeginn(anlage, zeit) → { melder: Set, listen: { netz|steuer|s<seite>: Set } }`
- [ ] Test rot, umsetzen, grün, Commit

## Aufgabe 2: Entwurf (`web/js/entwurf.js`, `tests/entwurf_test.mjs`)
- `importAbgleichen(…, { neuHier: Set, als: 'neu'|'getauscht', ts, einz })` → zusätzlich `ersetzt: []`
- Melder: `ersetzt: { alter, art }`, `tauschTs`, Alter aus der Datei; `zurueckInBestand` stellt her und merkt `nichtNeu`
- `uebernehmen` behält Ort und Lage, legt `ersetzt`, `nichtNeu`, `alterDatei` nicht in der Anlage ab
- [ ] Test rot, umsetzen, grün, Commit

## Aufgabe 3: Importfenster und Matrix (`importe.js`, `ibnanlage.js`, `matrixmenue.js`, `tests/browser_ibn_import.py`)
- [ ] Haken je Gruppe `data-mineu`, Sammelhaken `#mi-neu`, Klick auf ersetzten Melder → Bestand
- [ ] Browsertest rot, umsetzen, grün, Commit

## Aufgabe 4: Umfang der Listen (`web/js/ibnumfang.js`, `ibn.js`, `ibnanlage.js`, `protokoll.js`, `tests/ibnumfang_test.mjs`, `tests/browser_ibn_umfang.py`)
- `imUmfang(p, k, x, { W, dazu }) → bool`, `alterUmfang(p) → bool`
- [ ] Tests rot, umsetzen, grün, Commit

## Aufgabe 5: Hilfe, Vorgaben, Änderungen, Prüfung der Oberfläche, alle Tests, Pull Request
