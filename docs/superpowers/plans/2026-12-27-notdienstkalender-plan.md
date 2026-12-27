# Notdienstkalender – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Notdienste vergeben, vorplanen, tauschen, übernehmen, importieren und mit Vorlauf melden.

**Architecture:** Grundplan (`notdienst`) und Wechsel (`notdiensttausch`) sind eigene Datensatzarten; der wirksame Dienst wird berechnet. Reines Rechenmodul in JS mit Python-Gegenstück für die Prüfungen des Servers, Gleichstand über gemeinsame Fälle in einer JSON-Datei.

**Tech Stack:** ES-Module ohne Build, Python-Standardbibliothek, Playwright, Kotlin (App).

**Spec:** `docs/superpowers/specs/2026-12-27-notdienstkalender-design.md`

## Global Constraints
- Deutsch in Code-Kommentaren, Oberfläche, Commits. Keine neuen Abhängigkeiten. Versionsnummer nicht ändern.
- Zeiten als Ortszeit `JJJJ-MM-TTThh:mm`; Vergleiche als Text, Rechnen über Kalendertage (nie über Millisekunden: Zeitumstellung).
- Vorgaben: Beginn Fr 14:00, Ende Fr 08:00; Arbeitszeit Mo–Do 08:00–17:00, Fr 08:00–14:00; Bundesland NI; Vorlauf 14 Tage und 1 Tag.
- Repository öffentlich: Namen aus der Vorlage und die Vorlage selbst nie einchecken; Testdaten erfunden.
- HTML nur über `esc()`; Berührungsflächen am Handy ≥ 44 px; Schrift ≥ 12 px; Kennzeichnung nie nur durch Farbe; neue JS-Datei in `web/sw.js`.

## Review Focus
- Zwei Zusagen offline auf denselben Abschnitt: die zweite wird mit Begründung abgelehnt (Aufgabe 2).
- Zusage nach Beginn des Zeitraums: abgelehnt, nichts wechselt (Aufgabe 2).
- Techniker wird mit einem anderen zusammengeführt oder bekommt später ein Konto: seine Dienste bleiben seine (Aufgabe 1 und 2).
- Zeitumstellung und Jahreswechsel im Dienst: keine Stunde und kein Tag verschoben (Aufgabe 1).
- Konto ohne passenden Techniker, Konto mit Rolle „Benutzer“: sieht alles, kann nichts anfragen, keine Fehler (Aufgabe 2 und 4).

### Task 1: Rechenmodul (JS und Python)
**Files:** Create `web/js/notdienst.js`, `lib/notdienst.py`, `tests/beispieldaten/notdienst_faelle.json`, `tests/notdienst_test.mjs`, `tests/server_test_notdienst.py` (Teil „Rechnen“); Modify `web/sw.js`.
**Interfaces – Produces (JS; in Python gleichnamig mit Unterstrichen, soweit der Server es braucht: `kanon`, `wirksam`, `haelt`, `ueberschneidet`):**
- `einstellung(e) → {startTag,startZeit,endeTag,endeZeit,vorlauf,kurz,land,zeiten:{1..7:{von,bis}|null},eigene:{datum:name}}`
- `feiertage(jahr, land, eigene) → {datum:name}`; `LAENDER`
- `kanon(personen) → id → id` (Zusammenführung folgen, dann Konto)
- `wirksam(dienste, wechsel, kanon) → [{von,bis,person,name,dienst,wechsel:[id]}]` sortiert
- `haelt(teile, person, von, bis) → bool` lückenlos; `ueberschneidet(dienste, von, bis, ausser) → dienst|null`
- `dienstzeiten(W, E) → [{von,bis,person,name,dienst,wechsel}]` ohne Arbeitszeit, mit Übergabetag
- `schicht(datum, E) → {von,bis}`; `wochen(ab, bis, E) → [{von,bis}]`; `vorplanen(dienste, ab, bis, reihe, E) → {neu:[{von,bis,person}], belegt:n}`
- `tagInfo(Z, W, datum) → {haupt, teile}`; `naechster(W, person, jetzt)`; `aenderungen(alt, neu) → {neu:[],weg:[]}`; `erinnerungen(W, person, E, jetzt) → [{zeit,titel,text}]`
- [ ] Tests zuerst: Vorgaben, Feiertage 2027 (26.03. Karfreitag, 17.05. Pfingstmontag, 31.10. nur Nord/Ost, 27.05. Fronleichnam NW), Ostern 2024–2030, Dienstzeiten einer normalen Woche, Karfreitag bis 14:00, 26.12./01.01., Zeitumstellung 28.03.2027, Teilstück, Rücktausch in Reihenfolge, Vorplanen ohne Überschreiben, Kanon. Lauf: `node tests/notdienst_test.mjs` → Fehler „Cannot find module“.
- [ ] Umsetzen, Lauf grün; Python-Gegenstück gegen dieselben Fälle. Commit.

### Task 2: Server: Arten, Recht, Prüfungen
**Files:** Modify `server.py`, `web/js/rollenrechte.js`, `web/js/fach.js`, `web/js/einstellungen.js` (Kurzname), `tests/rollenrechte_test.mjs`; Test `tests/server_test_notdienst.py`, `tests/alle.sh`.
**Interfaces – Produces:** Recht `notdienst`; `notdienst_pruefen(d, ich, rid, row, felder, weg)`, `notdiensttausch_pruefen(d, ich, rid, row, felder, weg) → felder` (setzt `gestellt`, `entschieden`, `entschiedenVon`).
- [ ] Tests zuerst: Vergeben mit/ohne Recht; Überschneidung 409; Anfrage nur für eigenen Dienst; Partner sagt zu; Dritter 403; zweite Zusage 409; Zusage nach Beginn 409; Zurückziehen; Aufheben nur mit Recht und in umgekehrter Reihenfolge; Direkteintrag mit Recht; eingeschränkte Sicht sieht beide Arten; Einstellung mit Recht; ungültige Zeiten 400.
- [ ] Umsetzen, grün, Paritätstests grün. Commit.

### Task 3: Import (PDF und Excel)
**Files:** Create `web/js/pdfposition.js` (`pdfTexte(u8) → [{seite,x,y,text,groesse}]`), `web/js/notdienstimport.js` (`ausTexten`, `ausZeilen` → `{jahr, eintraege:[{datum,name}], warnungen}`; `vergleich(eintraege, zuordnung, dienste, wechsel, E)`), `tests/beispieldaten/notdienst_erzeugen.py`, `notdienst_jahr.pdf`, `notdienst_jahr.xlsx`, `tests/notdienstimport_test.mjs`; Modify `web/js/importe.js` (Export `xXlsx`), `web/sw.js`.
- [ ] Tests zuerst mit erfundenen Namen: 53 Freitage 2027, Name neben Feiertagstext, Name in zwei Zeilen, Initiale, KW und Überschriften ignoriert; Excel gleicher Aufbau; fremde PDF → verständlicher Fehler; erneuter Import gleich/abweichend/getauscht.
- [ ] Umsetzen, grün; Vorlage des Auftraggebers nur lokal gegenprüfen (53 Einträge, 10 Namen). Commit.

### Task 4: Oberfläche
**Files:** Create `web/js/notdienstseite.js` (Seite, Dialoge, Einstellungen, Hinweise); Modify `app.js` (Menü, Router), `appleiste.js`, `listen.js` (Monatskalender), `meinbereich.js`, `einstellungen.js`, `web/app.css`, `web/sw.js`, `web/wiki.json`; Test `tests/browser_notdienst.py`.
**Interfaces – Produces:** `notdienstAnsicht(el)`, `notdienstEinstellungen(c)`, `meinNotdienstHtml()`, `notdienstTag(datum) → {name, titel, feiertag, teile}`, `offeneZahl()`, `erinnerungenPlanen()`.
- [ ] Browsertest zuerst: vergeben, vorplanen, anfragen, zusagen am zweiten Konto, abgeben eines Tages, aufheben, Arbeitszeit ändern, Import, Handy 390 px ohne Überlauf, Konto „Benutzer“.
- [ ] Umsetzen, grün, Bildschirmfotos PC/Handy hell/dunkel ansehen. Commit.

### Task 5: App-Erinnerungen (pruefbuch-android)
**Files:** Create `Erinnerungen.kt`; Modify `MainActivity.kt`, `AndroidManifest.xml`, `AENDERUNGEN.md`, `ci/pruefen.py` nicht.
**Interfaces – Consumes:** `SBAndroid.notdienstPlanen(json)` mit `[{zeit(ms),titel,text}]`; `SBAndroid.meldungenErlaubt()`; `SBAndroid.meldungenErlauben()` → `window.meldungenErgebnis(bool)`.
- [ ] Umsetzen, `ci/pruefen.py` und Rauchtest grün, APK-Bau im Pull Request grün.

### Task 6: Abschluss
- [ ] Wiki-Artikel, `AENDERUNGEN.md`, `docs/TODO.md`; `PARALLEL=2 bash tests/alle.sh --browser`; Durchsicht des ganzen Zweigs; Pull Requests; ZIP auf den PC.
