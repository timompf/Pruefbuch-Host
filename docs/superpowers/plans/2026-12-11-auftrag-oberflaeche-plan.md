# Aufträge und Vorgänge aufräumen – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Phasenreiter mit kompaktem Kopf und einer Abschnittsleiste; IBN ohne doppelte Navigation; Überblick mit Kennzahlenzeile statt Kacheln; Handy-taugliche Auftragsnavigation.

**Architecture:** Nur Oberfläche: `auftrag.js` (Kopf, Seitenleiste, Übersicht), `phasen.js` (Haupt-/Mehr-Abschnitte je Phasenart, rein), `phasenteile.js` (Überblick), `ibn.js`/`pruefung.js`/`einsatz.js` (Option `eingebettet`), CSS. Keine Daten- oder Serveränderung.

**Tech Stack:** Vanilla-ES-Module, CSS in `web/` (Datei mit `.unterreiter`, `.kacheln`), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-11-tab-checklisten-design.md` (Teil B)

**Abhängigkeit:** nach dem Plan `2026-12-11-tab-checklisten-plan.md` (Abschnitt „Checkliste“ der IBN, TAB-Anzeige im Kopf). Branch `feature/auftrag-oberflaeche` von `main` nach dessen Zusammenführung (oder vom TAB-Branch, PR-Basis dann dieser).

## Global Constraints
- Alte Links `#/ibn/<id>/<schritt>`, `#/pruefung/…`, `#/einsatz/…` und `#/auftrag/<id>/phase-<id>/<abschnitt>` funktionieren weiter (gleiche Abschnittsschlüssel).
- Eigenständige Vorgangsseiten (ohne Auftrag) sehen aus wie bisher.
- Breite 1280 px: Abschnittsleiste einzeilig; 412 px: nichts läuft seitlich über den Bildschirm außer der scrollbaren Leiste.
- `esc()` für alle Daten; keine neuen Abhängigkeiten.

## Review Focus
1. IBN ohne Auftrag (eigene Seite `#/ibn/<id>`): Seitenleiste vollständig wie bisher.
2. Aktiver Abschnitt liegt in „Mehr“ (z. B. Zeiten): sichtbar markiert, Menü schließt nach Klick, Tastatur (Esc, Tab) funktioniert.
3. Meldertausch und Wartung im Auftrag: Haupt-/Mehr-Aufteilung vollständig, kein Abschnitt verloren.
4. Abgeschlossene IBN im Auftrag (`abgeschlossen()`-Ansicht): Kopf zeigt Knöpfe der abgeschlossenen Ansicht (Revision, Protokoll), nichts doppelt.
5. Sehr lange Phasenliste (15 Phasen) und langer Anlagenname: Seitenleiste und Kopf brechen sauber um.

---

### Task 1: Haupt- und Mehr-Abschnitte (rein)

**Files:** Modify `web/js/phasen.js`, `tests/phasen_test.mjs`
**Produces:** `HAUPT: { [phasenart]: string[] }` und `teilen(art: string, aktiv: string) -> { haupt: string[], mehr: string[] }` – haupt/mehr laut Spec B2; jede Abschnittsliste `ABSCHNITTE[art]` vollständig auf haupt+mehr verteilt; `mehr` in Reihenfolge von `ABSCHNITTE`.
- [ ] Test: für jede Phasenart `haupt ∪ mehr == ABSCHNITTE[art]`, disjunkt; IBN-haupt = `['ueberblick','pruefung','pruefpunkte','schallmessung','checkliste','bericht']`, Einsatz-haupt = `['ueberblick','bericht','aufgaben','zeiten','material']` laut Spec B2; RED → GREEN; Commit.

### Task 2: Phasenkopf und Abschnittsleiste

**Files:** Modify `web/js/auftrag.js` (`phaseZeichnen`), CSS, `tests/browser_auftrag_phasen.py`, neu `tests/browser_phasenkopf.py`
- Kopf `.phasenkopf` laut Spec B1 (Zeile 1 + Zeile 2; TAB-Link bei IBN/Unterweisung/Übergabe über `TB.geltendeTab`).
- Leiste `#ph-abschnitte` mit `haupt` als Links, `mehr` als `<details class="mehr"><summary>Mehr</summary>…</details>`; liegt `aktiv` in `mehr`, heißt der Summary-Text „<Name> ▾“ und ist `.aktiv`.
- CSS: `.unterreiter{flex-wrap:nowrap;overflow-x:auto}`; `details.mehr` als Ausklappmenü (absolute Liste), schließt bei Klick außerhalb (kleiner Handler in auftrag.js).
- [ ] Test `browser_phasenkopf.py` (Daten aus `browser_auftrag_phasen.py` übernehmen): bei 1280 px Höhe von `#ph-abschnitte` < 50 px für IBN und Montage; „Mehr“ öffnet, Klick „Zeiten“ zeigt Zeiten und Summary „Zeiten ▾“ aktiv; Kopf enthält Status, Datum, Anlage, Kunde › Objekt; genau eine `h2` im Kopf; RED → GREEN.
- [ ] Bestehende Tests mit `#ph-abschnitte a` an neue Struktur anpassen (Abschnitte in „Mehr“ über `details.mehr a`), begründen; Commit.

### Task 3: Eingebettete Vorgangsseiten ohne doppelten Titel; IBN-Seitenleiste nur in Prüfpunkten

**Files:** Modify `web/js/ibn.js` (`ibnAnsicht(el, id, seite, { eingebettet })`, `abgeschlossen`), `web/js/pruefung.js`, `web/js/einsatz.js`, `web/js/auftrag.js` (`vorgangZeichnen` übergibt `{ eingebettet: true }` und setzt die Knöpfe des Vorgangs in den Phasenkopf), `tests/browser_ibn_arbeitsplatz.py`, `tests/browser_phasenkopf.py`
- Eingebettet: kein Pfad, keine h1/h3-Titelzeile, Knöpfe (`ibVorschau`, `ibVerwerfen`, Revisionszeile) als `knoepfe`-HTML zurückgeben bzw. in `#ph-knoepfe` schreiben; „Abbrechen“ ins Menü „⋯“.
- IBN eingebettet: Seitenleiste nur, wenn `seite` ein Katalogabschnitt ist (Abschnitt „Prüfpunkte“), und nur mit Katalogabschnitten; „Weiter/Zurück“ innerhalb dieser Liste; andere Schritte ohne Seitenleiste, volle Breite.
- `ueberschriften()` in auftrag.js entfällt bzw. greift nur noch, wenn keine Einbettung unterstützt wird.
- [ ] Tests: IBN im Auftrag, Abschnitt „Überblick“: keine `.seitenmenue` im `#ph-inhalt`, keine Überschrift „Inbetriebnahme“ außer im Kopf; Abschnitt „Prüfpunkte“: Seitenleiste ohne „Pläne“, „Anlage“, „Prüfung“; „Protokoll ansehen“ im Kopf; eigenständige `#/ibn/<id>` unverändert (Seitenleiste mit Pläne/Anlage). RED → GREEN; Commit.

### Task 4: Überblick und Auftrag-Übersicht

**Files:** Modify `web/js/phasenteile.js` (`ueberblick`), `web/js/auftrag.js` (`uebersicht`), CSS, Tests
- Kennzahlenzeile `#ph-kennzahlen` / `#au-kennzahlen` als `<p class="kennzahlen">` mit `<a>` je Wert; 0 → `.null` (grau); überfällig/Mängel > 0 → `.rot`.
- Karte „Als Nächstes“ `#ph-naechstes` (Termine max. 3 + Aufgaben max. 5) ersetzt `#ph-termine` und `#ph-offen`; Auftrag: `#au-naechste` bleibt, Stammdaten ohne Nummer/Titel/Datum.
- [ ] Tests: `#ph-kennzahlen` ist eine Zeile (Höhe < 40 px bei 1280 px), enthält „2 h“ und „1 Mangel offen“ mit `.rot`; Klick auf „Mängel“ öffnet Abschnitt Mängel; bestehende Tests, die `.kachel`, `#ph-termine`, `#ph-offen` prüfen, angepasst. RED → GREEN; Commit.

### Task 5: Auftrag-Seitenleiste mit Phasengruppe und Handy-Auswahl

**Files:** Modify `web/js/auftrag.js`, CSS, `tests/browser_phasenkopf.py`
- Seitenleiste: Gruppenüberschrift `span.menuegruppe` „Phasen“, Statuspunkt `span.punkt.(gruen|blau|grau)`.
- < 700 px: `<select id="au-reiterwahl">` mit allen Reitern statt `#au-reiter` (CSS blendet `#au-reiter` aus, Auswahl wechselt die Route).
- [ ] Tests: 1280 px – `#au-reiter .menuegruppe` „Phasen“, Punkte richtig; 412 px – `#au-reiterwahl` sichtbar, Auswahl „Unterweisung“ öffnet Phase; `document.documentElement.scrollWidth <= 412`. RED → GREEN; Commit.

### Task 6: Abschluss
- [ ] Screenshots vorher/nachher (1280 px, 412 px) für den PR anhängen bzw. beschreiben
- [ ] `bash tests/alle.sh --browser` (Kopie) → EXIT 0
- [ ] AENDERUNGEN.md, docs/TODO.md
- [ ] Abschlussreview mit Review Focus; Push; PR
