# Plausibilität der Eingaben und Abläufe – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Jede Eingabe und jeder Ablauf des Programms ergibt in seinem Zusammenhang Sinn.
**Architecture:** Regeln als reine Funktionen in `web/js/angaben.js` (ohne Imports, Test `tests/angaben_test.mjs`); die Dialoge rufen sie auf. Rückfrage „noch einmal klicken“ zentral in `kern.js` (`bestaetigen`).
**Tech Stack:** Vanilla-ES-Module, Playwright-Browsertests.
**Spec:** docs/superpowers/specs/2026-12-27-plausibilitaet-design.md

## Global Constraints
- Deutsch, `esc()` für jede Ausgabe, keine neuen Abhängigkeiten, Version bleibt.
- Abschluss nie sperren; `terminDialog` in `app.js` gehört zum Pull Request „Quartal“ und bleibt hier unverändert.
- Neue Datei in `web/sw.js` eintragen.

## Review Focus
- Altdaten ohne `ub`, `intervall`, `techniker` (Zeichenkette statt Liste): Dialoge und Statistik dürfen nicht abbrechen.
- Zweiter Klick nach geänderter Eingabe: Die Rückfrage muss für den neuen Wert erneut kommen.
- Offline: Termine erledigen, Auftrag sichern ohne Verbindung.
- Zwei Rückfragen in einem Dialog: beide einzeln bestätigbar.
- Nutzer ohne Terminrecht schließt einen Schritt ab: kein Fehler, der Schritt bleibt abschließbar.

### Task 1: Regeln (`web/js/angaben.js`, `kern.js bestaetigen`)
**Interfaces (Produces):** `istDatum(v)`, `inZukunft(datum, heute)`, `zahlAngabe(v, name, {min, max})` → Zahl|null, `zeitraumFehler(von, bis)` → Text, `mailOk(v)`, `plzOk(v)`, `vertragFrage(vertrag, soll, ohneVertrag)` → Text, `gruppenArt(art)` → 'auto'|'hand'|'tech', `gruppenFrage(typ, art)` → Text, `alterFehler(teile, heute)` → Text, `nettoSpannung(n)` → 12|24, `netzFragen(n, heute)` → [Text], `tagesSumme(buchungen, datum, techniker, gleich)` → h, `verfuegbarZurueck(buchungen, pid)` → Menge, `mangelWiderspruch(gutWert, wert, anzahl)` → Text, `termineBeimAbschluss(termine, heute)` → {erledigt, offen}; `kern.js bestaetigen(d, text)` wirft den Text, bis derselbe Text einmal gezeigt wurde.
- [ ] Test `tests/angaben_test.mjs` rot → Umsetzung → grün → Commit

### Task 2: Aufträge und Abschluss (Unterschrift, Kennzahlen, Meldertausch-Auftrag, Namen der Dialoge, Termine, Archiv, Frist, Laufzettel)
- [ ] `tests/browser_plausi_ablauf.py` rot → Umsetzung → grün → Commit
### Task 3: Stammdaten und Anlagentechnik
- [ ] `tests/browser_plausi_stamm.py` rot → Umsetzung → grün → Commit
### Task 4: Mängel, Wartung, IBN, Einsätze, Stunden, Material
- [ ] `tests/browser_plausi_ablauf.py` erweitert, rot → Umsetzung → grün → Commit
### Task 5: Listen, Statistik, „Mein Bereich“
- [ ] `tests/meinliste_test.mjs` und Browsertest erweitert, rot → Umsetzung → grün → Commit
### Task 6: Quartal-Auswertung (nach Abstimmung mit dem Pull Request „Quartal“), Doku, Gesamttest
- [ ] `quartalStatus`/`quartalsTermine` zählen nur Prüfungstermine; `AENDERUNGEN.md`, `docs/VORGABEN.md`, `docs/TODO.md`, Wiki; `bash tests/alle.sh --browser`
