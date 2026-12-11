# Blockschaltbild in Blattform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Blockschaltbild als Blätter wie die Vorlage (Zentrale links, Reihen, Schriftfeld) mit Klick-Editor für Kabel, Geräte, Ein-/Ausgänge und Peripherie.

**Architecture:** `web/js/blockschaltbild.js` bleibt rein (Modell + Zeichnung), neu `blaetter(bild, o)` liefert je Blatt ein SVG. `web/js/bsbeditor.js` zeigt die Blätter und öffnet Dialoge per Klick. Dokumentblöcke sind die Blätter (gedreht für A4 hoch).

**Tech Stack:** Vanilla-ES-Module, Tests mit node (`tests/blockschaltbild_test.mjs`) und Playwright (`tests/browser_blockschaltbild.py`).

**Spec:** docs/superpowers/specs/2026-12-11-blockschaltbild-blaetter-design.md

## Global Constraints
- Alle Texte im SVG über `esc()`; keine `<script>`, keine `on…`-Attribute, keine `<image>`.
- Alte Bilder (Zentrale `BMZ` ohne `nr`, Kanten ohne `linie`, Einzelknoten FAT/FBF) müssen weiter gezeichnet werden.
- Versionsnummer nicht ändern; `AENDERUNGEN.md` und `docs/TODO.md` pflegen; keine Fachwissen-Dateien ins Repository.

## Review Focus
- Ring mit 0 oder 1 Teilnehmer, Ring an unbekannter Zentrale, Zentralennummer als Text („A“).
- Bild im alten Aufbau (vor dieser Änderung gespeichert) öffnen und bearbeiten.
- Sehr lange Bezeichnungen und Kommentare (Umbruch/Kürzung, kein Überlauf ins Schriftfeld).
- Gerät im Ring entfernen (Ring bleibt geschlossen).
- Mehr als drei Zentralen bzw. viele Peripheriegeräte auf „Allgemein“.

---

### Task 1: Modell – Zentralen je Nummer, FIBS-Gruppe, Kabel- und Port-Funktionen

**Files:** Modify `web/js/blockschaltbild.js`; Test `tests/blockschaltbild_test.mjs`

**Interfaces:**
- Produces: `bildAusAnlage(a, teilnehmer, o)` → Knoten: Zentralen `{ id: 'BMZ' | 'BMZ_<nr>', rolle: 'zentrale', nr, name }`; Gruppe `{ id: 'FIBS', rolle: 'gruppe', teile: ['FAT','FBF','Prüfmelder'] }`; `UE` an `FIBS`; Ring `{ id, name: 'Ring <r>', zentrale: <knoten-id>, nr: <r>, sicher, teilnehmer }`; Ringkanten `{ art: 'ring', linie: 'gestrichelt', farbe: '' }`.
- `zentraleVon(bild, ringId)` → Knoten-ID; `kabelHinzu(bild, kanteId)`; `kabelWeg(bild, kanteId)` (letztes Kabel eines Paars bleibt); `ringKabelSetzen(bild, ringId, p)`; `portsSetzen(bild, id, ports)`; `knotenSetzen(bild, id, p)`; `knotenWeg` schließt den Ring; `E30 = { kabel, farbe: 'rot', linie: 'durchgehend' }`; `FARBEN`, `LINIEN`.

- [ ] **Step 1:** Tests: Teilnehmer an Zentrale 1 (Ring 101) und Zentrale 3 (Ring 201) → Knoten `BMZ` (nr '1') und `BMZ_3` (nr '3'), `zentraleVon` je Ring, Ringkanten beginnen an der eigenen Zentrale; FIBS-Gruppe mit drei Teilen, UE an FIBS; `kabelHinzu` verdoppelt mit neuer ID, `kabelWeg` entfernt, letztes bleibt; `ringKabelSetzen` setzt alle Kanten des Rings; `portsSetzen`; `knotenWeg` eines Ringteilnehmers: `teilnehmer` ohne ihn, Vorgänger→Nachfolger verbunden.
- [ ] **Step 2:** Run `node tests/blockschaltbild_test.mjs` – Expected: FEHLER/TypeError für die neuen Funktionen.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** Run `node tests/blockschaltbild_test.mjs` – Expected: neue Prüfungen grün (alte Zeichnungstests folgen in Task 2).
- [ ] **Step 5:** Commit.

### Task 2: Zeichnung – `blaetter(bild, o)`

**Files:** Modify `web/js/blockschaltbild.js`; Test `tests/blockschaltbild_test.mjs`

**Interfaces:**
- Consumes: Modell aus Task 1.
- Produces: `blaetter(bild, o = { kopf, datum, name, firma, anlage })` → `[{ art: 'allgemein' | 'ring', titel, zentralen: [ids], ringe: [ids], svg }]`; `bsbSeiten(bild, o)` → `svg[]` (gedreht mit `o.hoch`); `BLATT = { b: 1485, h: 1050 }`. `bsbSvg`, `positionen`, `layoutRing` entfallen.
- SVG-Klassen: `.kante[data-id]` (sichtbare Linie + breite unsichtbare Trefferlinie), `.geraet[data-id]`, `.zentrale[data-id]`, `.port`, `.schriftfeld`.

- [ ] **Step 1:** Tests: erstes Blatt „Allgemein“ mit allen Zentralen, FIBS/FAT/FBF, 230 V; je Ring Blätter nur mit der eigenen Zentrale (Ring 201 → „BMZ 3“, nie „BMZ 1“); 250 Teilnehmer → mehrere Blätter mit „Blatt-Nr.“-Marken, Reihenfolge der `data-id` = Ringreihenfolge, < 300 ms; zwei kleine Ringe einer Zentrale auf einem Blatt; gestrichelt/durchgehend und Farbe im SVG; zwei Kabel zwischen BMZ und FIBS → zwei `.kante`; Ports als `.port` mit Kommentar; Schriftfeld mit Kunde, Objekt, Blatt i / n; altes Bild wird gezeichnet; kein `<script`/`<image`; HTML in Namen maskiert; unsichere Topologie gekennzeichnet; `bsbSeiten(..., { hoch: true })` mit `rotate(90`.
- [ ] **Step 2:** Run – Expected: FAIL (`blaetter` fehlt).
- [ ] **Step 3:** Implementieren (Rahmen, Zentrale, Allgemein-Layout, Ring-Layout mit Schlangenlinie und Seitenumbruch nach Höhe, Schriftfeld).
- [ ] **Step 4:** Run – Expected: alle grün; Blätter als PNG ansehen (Playwright-Screenshot) und mit der Vorlage vergleichen.
- [ ] **Step 5:** Commit.

### Task 3: Editor – Blätter, Kabel-, Geräte-, Zentralen-Menü

**Files:** Modify `web/js/bsbeditor.js`, `web/js/dokument.js` (Blattblock), `web/app.css`; Test `tests/browser_blockschaltbild.py`

**Interfaces:**
- Consumes: `blaetter`, `bsbSeiten`, Modellfunktionen aus Task 1.
- Produces: `bsbBloecke(bild, d)` → `[{ art: 'svg', blatt: true, svg }]`; Dialogfelder `#bk-kabel`, `#bk-linie`, `#bk-farbe`, `#bk-text`, `#bk-ring`, Knöpfe `[data-bk="e30"]`, `value="mehr"`, `value="weniger"`; `#bg-symbol`, `#bg-name`, `#bg-ein`, `#bg-aus`; `#bzt-name`, `#bzt-nr`, `#bzt-zusatz`.

- [ ] **Step 1:** Browsertest anpassen/erweitern: Blätter im Editor (`#bsb-svg svg` ≥ 2), Klick auf Kabel → Linie/Farbe/Kommentar, „E30“, „für alle Verbindungen dieses Rings“, Peripherie „weiteres Kabel“ (zwei Kanten BMZ–FIBS, einzeln bearbeitbar) und „Kabel entfernen“, Gerät: BHE-Symbol, Ein-/Ausgänge → `.port`, Zentrale: Nummer ändern, Druckvorschau mit gedrehten Blättern.
- [ ] **Step 2:** Run `python3 tests/browser_blockschaltbild.py` – Expected: FAIL.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** Run – Expected: grün.
- [ ] **Step 5:** Commit.

### Task 4: Doku, Suite, Abschluss

**Files:** Modify `AENDERUNGEN.md`, `docs/TODO.md`

- [ ] **Step 1:** Einträge schreiben.
- [ ] **Step 2:** Run `bash tests/alle.sh --browser` (in einer Kopie) – Expected: alles ok.
- [ ] **Step 3:** Commit.
