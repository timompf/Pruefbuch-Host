# Anlagen als obere Ebene: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Bei mehreren Anlagen gliedern Leiste und Übersicht des Auftrags nach Anlage, die Schritte stehen darunter.
**Architecture:** `ketteVon` gibt je Schritt `anlage` mit. `auftragsnav.js` (rein) sortiert und zeichnet Blöcke, `ablaufleiste.js` klappt sie. Die Übersicht zeichnet aus derselben Kette Karten je Anlage.
**Tech Stack:** ES-Module ohne Build, CSS in `web/app.css`, Node- und Playwright-Tests.
**Spec:** `docs/superpowers/specs/2026-12-30-anlagen-gliederung-design.md`

## Global Constraints
- Oberfläche deutsch, alle Daten über `esc()`. Keine neuen Abhängigkeiten, keine Versionsnummer.
- Eine Anlage: Ausgabe unverändert. Kennungen `#al-neu`, `#ph-abschnitte`, `#au-reiter`, `#au-phasen`, `#au-anlagen` bleiben.
- Berührungsflächen am Handy mindestens 44 px. Stand nie nur über Farbe.

## Review Focus
1. Geöffneter Schritt in zugeklapptem Block (über Link der Übersicht): Block öffnet sich.
2. Vorgang an fremder oder fehlender Anlage: sichtbar, kein Absturz.
3. Vorgang ohne Anlage im Auftrag mit mehreren: steht beim ganzen Auftrag.
4. Interner Auftrag mit einem Vorgang (`einzel`): keine Blöcke.
5. Sehr lange Anlagennamen: Leiste und Handy laufen nicht über.

### Task 1: Leiste
**Files:** `web/js/auftragsnav.js`, `web/js/auftrag.js` (`ketteVon`, `auftragSeite`), `web/js/ablaufleiste.js`, `web/js/tasten.js`, `web/app.css`; Test `tests/auftragsnav_test.mjs`, `tests/browser_mehrere_anlagen.py`
**Interfaces (Produces):**
- Kettenschritt: `anlage: string` (`''` = ganzer Auftrag)
- `gruppen({…, anlagen: [{ id, name, fremd }]})`: Gruppen mit `anlage`, geordnet ganzer Auftrag, Anlagen, Doku, Abschluss
- `bloecke(G, anlagen) → [{ anlage: {id,name,fremd}|null, gruppen, fertig, alle }]`
- `blockOffen(b, merk, anzahl) → boolean`, Merkschlüssel `anl-<id>`
- `html({…, anlagen})`, `kopf(G) → {…, ort}`
- [ ] Test: Reihenfolge, Blöcke, Zähler, Klappregel, eine Anlage unverändert; rot laufen lassen
- [ ] Umsetzen, `node tests/auftragsnav_test.mjs` grün
- [ ] Browsertest: Blöcke, Klappen, „＋“ belegt Anlage vor, Link öffnet Block, „‹ ›“ nennt Anlage, Handy; Commit

### Task 2: Übersicht
**Files:** `web/js/auftrag.js` (`uebersicht`), `web/js/auftragsbuch.js` (`anlageKopf(au, aid)`), `web/app.css`; Test `tests/browser_mehrere_anlagen.py`, `browser_auftrag_vorgaenge.py`, `browser_mehrere_techniker.py`
**Interfaces (Produces):** `anlageKopf(au, aid) → { techniker: html, knoepfe: html }`, `anlageNeuKnopf(au) → html`
- [ ] Browsertest: je Anlage eine Karte `#au-anlagen [data-karte="<id>"]` mit ihren Schritten, „Ganzer Auftrag“ getrennt, keine Spalte „Anlage“; rot laufen lassen
- [ ] Umsetzen, betroffene Tests anpassen, grün; Commit

### Task 3: Prüfung und Unterlagen
- [ ] Oberfläche des Auftrags mit design-critique, design-review, accessibility-review prüfen, Befunde nach `docs/befunde/2026-12-30-anlagen-gliederung.md`, Fehler beheben
- [ ] `AENDERUNGEN.md`, `docs/VORGABEN.md`, `docs/TODO.md`, `web/wiki.json`
- [ ] `bash tests/alle.sh --browser` grün, Pull Request aktualisieren
