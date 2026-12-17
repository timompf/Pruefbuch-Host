# Zurückgestellte Korrekturen – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die beim Abschluss von P1–P5 zurückgestellten echten Fehler und Lücken schließen, ohne neue Funktionen.

**Architecture:** Vier Pakete, jedes in einem eigenen Branch von aktuellem `main` mit eigenem Pull Request: K1 zweiter Abschluss, K2 Abgleich je Eintrag, K3 Import und Wiki, K4 Tests und Tastatur. Reine Regeln stehen in Modulen ohne Imports: `lib/revision2.py` mit `web/js/abschluss.js` und `lib/listen.py` mit `listenHash`. Server-Regeln stehen in `server.py`.

**Tech Stack:** Python 3 (Server, nur `cryptography`), Vanilla-ES-Module, Playwright (Python).

**Spec:** `docs/superpowers/specs/2026-12-17-zurueckgestellte-korrekturen-design.md`

## Global Constraints
- **Sprache und Abhängigkeiten:** Alles auf Deutsch. Keine neuen Abhängigkeiten.
- **HTML-Ausgabe:** Jede Datenausgabe in HTML läuft über `esc()`.
- **Daten:**
  - Abgleich je Feld.
  - Neue Feldnamen erfüllen `FELD_OK` (`^[A-Za-z][A-Za-z0-9_]{0,39}$`).
  - Listen, die zwei Geräte ändern, haben ein Feld je Eintrag bzw. laufen über `listenBasis` je Id.
- **Version:** `VERSION = "1.14.0"` in `server.py` nicht ändern.
- **Dateien:** Neue `web/js`-Dateien gehören in `web/sw.js`. Keine Umbenennungen, denn die Android-App baut `lib/*.py` und `web/` ein.
- **Tests:**
  - Jeder Task: zuerst ein Test, der rot läuft, dann grün.
  - Browsertests klicken Reiter über `reiter()` aus `tests/ibn_helfer.py` und warten über Bedingungen bzw. `TEST_ZEIT`, nicht mit festen Pausen.
- **Abschluss je Paket:**
  - `AENDERUNGEN.md` unter „Unveröffentlicht“ mit Dateinamen.
  - `docs/TODO.md`: erledigte Zeilen entfernen, Neues eintragen.
  - `bash tests/alle.sh --browser` grün, die Ausgabe gelesen, `WACKELIG` im Pull Request genannt.
  - Pull Request nach `main` mit der Vorlage. Claude führt nach grüner Prüfung und CI selbst zusammen (Freigabe des Auftraggebers vom 17.12.).

## Review Focus
- **Zwei Geräte offline, Server zuerst, dann gekoppeltes Gerät (K1):** Hinweis genau einmal, kein doppelter Konflikteintrag, Protokoll neu erzeugt ohne Öffnen der Ansicht.
- **Altbestand ohne `listenBasis` für `netz` (K2):** Ein Gerät mit altem Stand sendet die ganze Liste ohne Basis. Erwartet: Abgleich wie bisher über das Ganzfeld, kein Verlust, kein Absturz.
- **Altes Blockschaltbild mit `pos` im Bild (K2):** Es öffnet und verschiebt sich wie vorher. Die erste Verschiebung legt `bpos_<id>` an, und das Bild zeigt beides gleich.
- **Nicht erkannte fremde Datei (K3), z. B. eine beliebige CSV mit dem Wort „Knoten“:** Es wird kein Hersteller genannt, sondern ein allgemeiner Hinweis gezeigt.
- **Tastatur im Blockschaltbild (K4):** Tab springt aus der Zeichnung zur Liste darunter. Strg+Pfeil wechselt das Gerät, Pfeil allein verschiebt wie bisher.

---

## Paket K1 – Zweiter Abschluss, Nachträge (`fix/revision-nachtrag`)

### Task K1.1: Regeln der Zusammenführung (u_*, ck_*, Unterschrift)
**Files:** Modify `lib/revision2.py`, `web/js/abschluss.js`, `tests/beispieldaten/abschluesse_faelle.json`. Test: `tests/revision2_test.py`, `tests/abschluss_test.mjs`.
**Interfaces:** Produces: `abschluesse_zusammenfuehren(server, geraet)` / `abschluesseZusammenfuehren(s, g)` mit unveränderter Signatur. Neue Fälle in der gemeinsamen Falldatei.
- [ ] **Neue Fälle in der Falldatei** (gelten für Python und JS gleich):
  - `u_3` server `true`, gerät `false` → Ergebnis `true`.
  - `u_3` server `false`, gerät `true` → `true`.
  - `ck_5` server `{wert:'ok', ts:1}`, gerät `{wert:'nein', ts:2}` → Gerät gewinnt, ein Konflikt `ck_5` mit dem Teilwert des Servers.
  - Checklisten-Festschreiben (Feldname im Code suchen, z. B. `ck_fest`/`festgeschrieben`) → bleibt gesetzt, wenn eine Seite es gesetzt hat.
- [ ] Rot sehen, beide Regeln umsetzen, grün. Commit.

### Task K1.2: Server – Wiederholung, Unterschrift, Storno, Rechte-Positivfall
**Files:** Modify `server.py` (`abschluss_als_revision`, `protokoll_neu_erzeugt`). Test: `tests/server_test_abschluss.py`.
**Interfaces:** Consumes K1.1.
- [ ] **Tests:**
  - Antwort auf B's Unterschrift verloren, A schließt ohne Unterschrift ab, B sendet erneut mit Abschluss → B's Ergebnisse werden zusammengeführt (R02), nicht verworfen. Bedingung dafür: Die Wiederholung wird nur über `sig_frueher` erkannt.
  - Gleiche Ergebnisse, andere Techniker-Unterschrift → keine Revision, aber ein Konflikt `unterschriften` mit `von: "zweiter Abschluss"`.
  - `storno` gesetzt und `protokoll_neu` gesetzt → `{protokoll, protokoll_neu: None}` gibt 409.
  - Konto mit `taetig: ["wartung","revision"], taetigV: 2` → zweiter Abschluss ergibt R02.
- [ ] FAIL → umsetzen → PASS (`server_test_abschluss`, `server_test`, `kopplung_test`, `sicherheit_test`). Commit.

### Task K1.3: Gerät – Neuerzeugung nach Abgleich, Toast bei Erkennung am Server, Konflikte nicht doppelt
**Files:** Modify `web/js/speicher.js`, `web/js/revision.js`, `web/js/einstellungen.js` (Spalte „Feld“ über `feldLesbar`), `lib/kopplung.py` bzw. `geraet.py` (keine eigenen Konflikteinträge „zweiter Abschluss“, wenn der Server sie führt). Test: `tests/browser_abschluss.py`, `tests/speicher_test.mjs`, `tests/kopplung_test.py`.
**Interfaces:**
- Consumes: `protokollNeuErzeugen(art, x)` aus `revision.js`.
- Produces: Haken nach dem Abgleich (vorhandenes `NACH_ABGLEICH` in `speicher.js`). Er ruft für jeden geänderten Datensatz mit `protokoll_neu` und `F.darf(1)` `protokollNeuErzeugen` auf und zeigt den Toast einmal je `rev_nr`, wenn `rev_log` den Grund `ZUSAMMEN_GRUND` trägt und das Gerät den Abschluss gesendet hatte. Das Merken geschieht je Sitzung bzw. im localStorage mit try/catch.
- [ ] **Browsertest:**
  - Zwei Sitzungen offline, A online, dann B online. Bei B erscheint der Toast „Revision R02“.
  - Danach steht `protokoll` am Server fest, ohne dass jemand die Ansicht öffnet.
  - Der Toast erscheint nur einmal, auch nach einem weiteren Abgleich.
- [ ] **Neuerzeugung aus „Verworfenen übernehmen“:** Steht `protokoll_neu` noch, wird das Protokoll erzeugt und danach die Revision begonnen.
- [ ] **IBN-Protokoll mit doppeltem Mangel:** Der Mangel erscheint einmal.
- [ ] **Kopplungstest:** Nach Weitergabe steht der Konflikt „zweiter Abschluss“ am Gerät einmal.
- [ ] **Spalte „Feld“** zeigt „Meldegruppe 1“.
- [ ] FAIL → umsetzen → PASS (`browser_abschluss`, `browser_pruefung2`, `speicher_test`, `kopplung_test`). Commit.

### Task K1.4: Abschluss K1
- [ ] Die erledigten P4-Zeilen aus `docs/TODO.md` entfernen. Die Zeile zu den JS-Regeln wird zur Notiz „Grenze“.
- [ ] `AENDERUNGEN.md`.
- [ ] `alle.sh --browser`.
- [ ] Pull Request „Zweiter Abschluss – Nachträge (K1)“.

---

## Paket K2 – Abgleich je Eintrag (`fix/abgleich-je-eintrag`)

### Task K2.1: Netzteile je Id und Steuergruppen-Konflikte je Id
**Files:**
- Modify `lib/listen.py` (`LISTEN_JE_ID` um `("anlage","netz")`), `web/js/speicher.js` (`listenHash` bzw. `listenBasis` für `netz`), `server.py` (Konfliktzeile je Id).
- Modify `web/js/einstellungen.js`: „Übernehmen“ einer Konfliktzeile je Id mischt nur diesen Eintrag ein.
- Test: `tests/server_test_listen.py`, `tests/speicher_test.mjs`, `tests/beispieldaten/listen_hash.json`.

**Interfaces:**
- Produces: Konfliktzeile `{feld:'steuer'|'netz', id:<eintrag-id>, wert:<eintrag oder null>, verworfen:…}`. Das Feld `id` ist neu, alte Zeilen ohne `id` bleiben lesbar.
- Netzteil-Ids: Prüfe, ob Netzteile eine stabile `id` bzw. `netzId` tragen. Fehlt sie, vergibt das Lesen eine (nach dem Muster der steuerId), ohne Verweise auf `netzId` zu brechen.

- [ ] **Tests:**
  - Zwei Geräte ändern verschiedene Netzteile → beide Änderungen bleiben erhalten.
  - Gleiches Netzteil → eine Konfliktzeile je Id.
  - Steuergruppen-Konflikt → die Zeile trägt nur die eine Gruppe, „Übernehmen“ ersetzt nur sie.
  - Altgerät ohne `listenBasis` für `netz` → Ganzfeld wie bisher (Review Focus).
- [ ] FAIL → umsetzen → PASS. Commit.

### Task K2.2: Blockschaltbild – Positionen je Gerät, Speichern gesammelt
**Files:** Modify `web/js/blockschaltbild.js` (`posAusFeldern(dok) → bild` und `posFelder(bild) → {bpos_<id>: {blatt,x,y}|null}`), `web/js/bsbeditor.js` (`geraetAblegen` schreibt nur `bpos_<id>`, Pfeiltasten speichern 300 ms nach dem letzten Druck), `web/js/dokstand.js` (falls der Stand die Felder kopieren muss). Test: `tests/blockschaltbild_test.mjs`, `tests/browser_blockschaltbild.py`.
**Interfaces:**
- Produces: `bposFeld(id) → 'bpos_' + bereinigte id` (FELD_OK, gekürzt auf 40 Zeichen, eindeutig).
- Beim Zeichnen gilt `bpos_*` vor `knoten.pos`. Alte `pos` im Bild bleiben als Rückfall.
- `posAlleWeg` setzt die Felder auf `null`.
- [ ] **Tests:**
  - Zwei Geräte verschieben offline verschiedene Geräte → beide Positionen bleiben.
  - Altes Dokument mit `pos` → gleiche Zeichnung.
  - Gehaltene Pfeiltaste (10 Drücke) → ein Speichervorgang, Ergebnis +150.
- [ ] FAIL → umsetzen → PASS (auch `browser_blockschaltbild`, `browser_ueberlappung`). Commit.

### Task K2.3: 403 bei nicht sichtbarer oder gelöschter Anlage → Konflikt
**Files:** Modify `server.py` (Antwort `{"ablegen": True}` statt reinem 403 in diesem Fall, die Felder landen in `konflikte`), ggf. `web/js/speicher.js`. Test: `tests/server_test.py` oder `tests/sicherheit_test.py`.
- [ ] **Test:** Ein eingeschränktes Konto ändert eine Prüfung einer Anlage, die es nicht (mehr) sieht → 403 mit `ablegen`, der Konflikt ist für den Projektleiter sichtbar, und es entsteht kein Leck: Felder der fremden Anlage gehen nicht an das Konto zurück.
- [ ] FAIL → umsetzen → PASS. Commit.

### Task K2.4: Abschluss K2
- [ ] TODO, AENDERUNGEN, `alle.sh --browser`, Pull Request „Abgleich je Eintrag (K2)“.

---

## Paket K3 – Import und Wiki, Nachträge (`fix/import-nachtrag`)

### Task K3.1: hvTab, Vorschau-Format, importHinweis
**Files:** Modify `web/js/importe.js` (Leserblock: `hvTab` erst ab Kopfzeile; Vorschau-Format; `importHinweis` enger). Test: `tests/importe_test.mjs` bzw. vorhandene Importtests, `tests/beispieldaten/`.
- [ ] **Tests:**
  - Hekatron-Tabulator-Datei mit Vorspann vor der Kopfzeile → richtig gelesen. Die Vorschau zeigt „Hekatron (Tabulator)“.
  - Fremde CSV mit „Knoten“ bzw. „Integral“ im Text → allgemeiner Hinweis ohne Herstellernamen.
  - Echte Hertek- und Hekatron-Merkmale → weiterhin der richtige Hinweis.
- [ ] FAIL → umsetzen → PASS. Commit.

### Task K3.2: Anleitungsfenster und Wiki-Artikel
**Files:** Modify `web/js/wiki.js` (Querverweis auf fehlenden Artikel → Hinweis), `web/wiki.json` (Überblick um Hertek-Tabulator und Bedienung des Anleitungsfensters, Quellen im Artikel „Tabellen und Word“). Test: `tests/wiki_test.mjs`, `tests/browser_import_anleitung.py`.
- [ ] FAIL → umsetzen → PASS. Commit.

### Task K3.3: Ringnamen kollidierender Zentralen, Netzteil-Typsuche
**Files:** Modify `web/js/bsbeditor.js` (`ringeZuFeldern` mit `a.teilnehmer._feld` vorbelegen), Netzteil-Dialog (Datei suchen, z. B. `web/js/ibnanlage.js`/`anlage.js`; Typsuche wie im Geräte-Dialog `web/js/geraete.js`). Test: `tests/blockschaltbild_test.mjs`, Browsertest des Netzteil-Dialogs (vorhandenen suchen).
- [ ] **Tests:**
  - Zentralen „1-A“ und „1A“ ergeben in IBN und Anlagentechnik dieselben Felder.
  - Im Netzteil-Dialog filtert die Eingabe „ESSER 80“ die Typliste.
- [ ] FAIL → umsetzen → PASS. Commit.

### Task K3.4: Abschluss K3
- [ ] TODO, AENDERUNGEN, `alle.sh --browser`, Pull Request „Import und Wiki – Nachträge (K3)“.

---

## Paket K4 – Tests stabil, Tastatur (`fix/tests-stabil`)

### Task K4.1: Feste Wartezeiten ersetzen
**Files:** Modify `tests/browser_liste1312.py`, `tests/browser_liste1412.py`.
- [ ] Jede `wait_for_timeout` (außer bewusst begründeten) durch Warten auf eine Bedingung ersetzen.
- [ ] Je Test 3 Läufe, dazu ein Lauf unter Last (parallel zu `alle.sh`). Commit.

### Task K4.2: Wackelige Tests – Ursachen beheben
**Files:** je nach Ursache.
- [ ] Für jeden der wackeligen Tests (`browser_liste1212`, `browser_kopplung`, `sicherheit_test` `umbinden_sofort_wenn_bisheriges_konto_gesperrt`, `browser_v13`, `browser_auftrag_phasen`, `browser_abschluss`, `browser_import_anleitung`):
  - Wiederholt unter Last laufen lassen (z. B. 10× mit `PARALLEL=3`).
  - Ursache mit superpowers:systematic-debugging finden.
  - Beheben: Programmfehler im Programm, Testfehler im Test.
- [ ] Ergebnis je Test im Bericht. Commit je Ursache.

### Task K4.3: Roving tabindex im Blockschaltbild
**Files:** Modify `web/js/bsbeditor.js`, Tastenhilfe in `web/js/bedienung.js`, `web/wiki.json`, `LIES MICH.txt` (gleiche Liste, vom Test `liste1312_test.mjs` geprüft). Test: `tests/browser_blockschaltbild.py`.
- [ ] **Browsertest:**
  - Genau ein Gerät hat `tabindex=0`.
  - Strg+Pfeil rechts fokussiert das nächste Gerät.
  - Tab vom Gerät springt aus der Zeichnung.
  - Pfeil allein verschiebt wie bisher.
- [ ] FAIL → umsetzen → PASS. Commit.

### Task K4.4: Abschluss K4
- [ ] TODO, AENDERUNGEN, `alle.sh --browser` zweimal ohne `WACKELIG`, Pull Request „Tests stabil, Tastatur (K4)“.
