# Version 1.6.0 – Kundenlisten-Import, Anlagenabgleich, Klärungsliste – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kundenlisten beliebig oft nacheinander importieren ohne Doppel, ohne stille Anschriftenänderung, ohne falsche Zusammenführung; Zweifelsfälle in einer Klärungsliste entscheiden; umfassende, gemessene Abschlussprüfung mit Prüfbericht und Testlisten im Schema `Fachwissen/Wartungsplan_test.xlsx`.

**Architecture:** Reine Logik in Node testbar: `web/js/abgleich.js` (Normalisierung, Wörterbuch, Vergleiche), `web/js/kundenplan.js` (Plan: Erkennung, Klärungsfälle, Kündigung, Änderungsliste), `web/js/importuebernahme.js` (Änderungsliste über einen austauschbaren Speicher anwenden, mit Rücksetzen). Oberfläche: `web/js/kundenimport.js` (neu gestaltet), `web/js/klaerung.js` (Klärungsliste). Server nur: neue Art `klaerung`.

**Tech Stack:** Vanilla-JS-Module, Node ≥ 18 für Logik-Tests, Python-Server (SQLite), Playwright + `/usr/bin/google-chrome`, openpyxl (Testlisten).

**Spec:** `docs/superpowers/specs/2026-12-06-kundenimport-1.6.0-design.md`

## Global Constraints
- Version `1.6.0` (server.py, geraet.py, `sw.js` STAND, versionCode 10600); neue JS-Dateien in die Offline-Liste von `sw.js`.
- Vorhandene Kunden-/Objektanschriften ändert der Import **nie**; nur leere dürfen ergänzt werden (abwählbar).
- Keine automatische Zusammenführung ohne „sicher“ nach den Tabellen 4.3/4.4 der Spec; im Zweifel Klärungsfall.
- Kündigung nur mit Schalter „Diese Liste ist vollständig“ und ausdrücklicher Auswahl (Standard: nichts angekreuzt).
- Gekündigt = `vertrag: 'Kein Wartungsvertrag'` + `soll` aus + `gekuendigt { datum, datei, von, vorher }`; „mit Vertrag“ = Vertrag ≠ „Kein Wartungsvertrag“ und nicht `ehemalig` (leer = mit Vertrag).
- Übernahme ganz oder gar nicht (Rücksetzen bei Fehler); ein Import = ein Abgleichspaket.
- Nichts löschen: Zusammengeführte Kunden bleiben mit `zusammengefuehrt { in, datum, von }`.
- Import und Klärungsliste ab Rolle Projektleiter; Server `SCHREIBEN.klaerung = LOESCHEN.klaerung = 2`.
- Nur Testdaten; keine Ergebnisse erfinden – jede Zahl im Prüfbericht aus einem Lauf (Befehl + Seed).
- Alle bestehenden Tests bleiben grün (geänderte Erwartungen nur, wo die Spec das Verhalten ändert; im Ledger vermerken).

## Review Focus
1. Zwei verschiedene Firmen gleichen Namens mit verschiedenen Anschriften, eine davon ohne Kunden-Nr. → nie zusammengeführt (Task 2).
2. Zeile mit Klärungsfall + Liste „vollständig“ → Gegenstück wird **nicht** zur Kündigung vorgeschlagen (Task 4).
3. Fehler beim Schreiben in der Mitte der Änderungsliste → Bestand exakt wie vorher, keine ausstehenden Änderungen (Task 5).
4. Derselbe Import zweimal → beim zweiten Mal 0 Änderungen, 0 neue Klärungsfälle (Task 9).
5. Bestand hat sich zwischen Vorschau und Übernahme geändert (anderer Benutzer) → Übernahme verweigert, Hinweis „neu prüfen“ (Task 5).

---

### Task 1: Version, Abgleich-Grundlagen (`abgleich.js`)
**Files:** Create `web/js/abgleich.js`, `tests/abgleich_test.mjs`; Modify `server.py`, `geraet.py`, `web/sw.js`.
**Interfaces – Produces:**
- `nameSchluessel(s): {woerter: string[], rf: string, schluessel: string}` (sortierte Wortmenge ohne Rechtsform; `rf` = erkannte Rechtsform normalisiert).
- `nameVergleich(a, b): {stufe: 'gleich'|'aehnlich'|'verschieden', wert: number, grund: string}`.
- `adresse(strasse, plz, ort): {str, nr, plz, ort}`; `adrVergleich(a, b): 'gleich'|'ergaenzbar'|'widerspruch'`.
- `anrVergleich(a, b): 'gleich'|'aehnlich'|'verschieden'|'leer'`.
- `typAus(text, typen, extra): {key, name, synonym: boolean} | null` (nutzt Wörterbuch; BMZ im Typ-Feld → BMA mit Hinweis).
- `bezVergleich(a, b): {stufe, grund}` (Objekt-/Anlagenbezeichnung: Ortsabkürzungen, Typwörter heraus, harte Unterschiede).
- `WOERTERBUCH` (exportiert, erweiterbar über `importvorlagen`).
- [ ] **Step 1 – Tests zuerst** (`tests/abgleich_test.mjs`, Ausgabe „Abgleich: n bestanden, m fehlgeschlagen“): Tabelle 9.2 des Auftrags als Erwartungen (gleich/ähnlich) – u. a. `Müller GmbH`=`MÜLLER GMBH` gleich; `Elektro Schmidt GmbH`/`Elektro-Schmidt GmbH` gleich; `Beispiel & Partner GmbH`/`Beispiel und Partner GmbH` gleich; `Hans Müller GmbH`/`Müller, Hans GmbH` gleich; `Musterfirma GmbH`/`Muster Firma GmbH` gleich; `Elektro Müller GmbH`/`Elektro Mueller GmbH` gleich; `Schmidt Gebäudeservice`/`Schmidt Gebäudeservcie` ähnlich; `ABC Gebäudetechnik`/`ABC Gebäudetechnik GmbH` ähnlich; `Beispiel Elektrotechnik GmbH`/`Beispiel Elektrotechnik` ähnlich; `Müller GmbH`/`Meyer GmbH` verschieden. Tabelle 9.6 (`typAus`/`bezVergleich`): SIBE≡Sicherheitsbeleuchtung, BMA≡Brandmeldeanlage, EMA≡Einbruchmeldeanlage, RWA≡„Rauch- und Wärmeabzugsanlage“≡Rauchabzug, „Brandmeldeanlage Gebäude A“≈„BMA Geb. A“≈„Brandmeldeanlage - Gebäude A“, „Sicherheitsbeleuchtung Flur“≈„SIBE Flurbereich“, BMZ≡Brandmeldezentrale (als Bezeichnung), Aufzug≡Aufzugsanlage, RLT≡„Raumlufttechnische Anlage“. Grenzfälle verschieden: BMA/EMA, Sicherheitsbeleuchtung/Beleuchtung, Rauchabzug/Lüftungsanlage, Brandmeldezentrale/Brandmeldeanlage (als Bezeichnung), Hauptanlage/Unteranlage, Gesamtanlage/Einzelanlage. Anschrift: „Hauptstr. 12a“=„Hauptstraße 12 a“ gleich; leere Seite ergaenzbar; andere PLZ widerspruch. ANr: „1001“/„1001“ gleich, „ 1001 “ gleich, „01001“/„1001“ ähnlich, „A-1001“/„A1001“ ähnlich, „1001“/„1002“ verschieden, ""/„1001“ leer.
- [ ] **Step 2:** `node tests/abgleich_test.mjs` → Expected: Fehler (Modul fehlt).
- [ ] **Step 3:** `abgleich.js` implementieren (Startschwellen: Name ähnlich ≥ 0,85 Editierähnlichkeit oder Wortmenge ≥ 0,75 bzw. Teilmenge); Version 1.6.0.
- [ ] **Step 4:** `node tests/abgleich_test.mjs` → Expected: 0 fehlgeschlagen; `node tests/kundenplan_test.mjs` weiter grün.
- [ ] **Step 5:** Commit „1.6.0: Abgleich-Grundlagen (Normalisierung, Fachwörterbuch)“.

### Task 2: Kundenerkennung nach Tabelle 4.3, Anschriften unveränderlich
**Files:** Modify `web/js/kundenplan.js` (Kundenabschnitt, `kdiff` ohne Anschriftenänderung, `objAdr`-Diff `oadr` nur bei leerer Objektanschrift), `tests/kundenplan_test.mjs`.
**Interfaces – Produces:** je Zeile `z.kunde = { stufe: 'sicher'|'klaerung'|'neu', dbId?, kandidaten: [id], grund, erkanntUeber: string }`; Plan `P.klaerungen: [{ schluessel, art: 'kunde'|'anlage', grund, zeilen: [zeile], import, kandidaten }]`; Zeilenstatus neu `'klaerung'` (zurückgestellt) und Meldungsart `'konflikt'` für Anschriften.
- [ ] **Step 1 – Tests zuerst** (je Zeile der Tabelle 4.3 ein Fall mit DB): gleiche Nr + gleiche Anschrift + „MÜLLER GMBH“ → sicher, Umbenennung als abwählbare Änderung; gleiche Nr + Anschrift-Widerspruch → klaerung „Anschrift weicht ab“; gleiche Nr + ganz anderer Name → klaerung; kein Nr-Treffer + Name gleich + Anschrift gleich → sicher; Name gleich + Anschrift widerspruch + verschiedene Nrn → neu + Hinweis; Name ähnlich + Anschrift gleich → klaerung „ähnlicher Name“; zwei mögliche Bestandskunden → klaerung mit 2 Kandidaten; **keine** `kadr`-Änderung bei Widerspruch (nur Meldung `konflikt`); leere Bestandsanschrift + Datei-Anschrift → Änderung `kadr` mit `art: 'ergaenzt'`; Objektanschrift: Widerspruch → Konflikt, leer → ergänzt. Bisherige Erwartungen in `kundenplan_test.mjs`, die Umbenennung ohne Anschriftprüfung oder Anschriftänderung annahmen, anpassen (Ledger-Ruling).
- [ ] **Step 2:** `node tests/kundenplan_test.mjs` → Expected: FEHLER bei den neuen Fällen.
- [ ] **Step 3:** Kundenabschnitt auf `abgleich.js` umstellen; Zeilen mit Kunden-Klärungsfall `status: 'klaerung'`.
- [ ] **Step 4:** Run → 0 fehlgeschlagen. **Step 5:** Commit „1.6.0: Kundenerkennung mit Klärungsfällen, Anschriften unveränderlich“.

### Task 3: Anlagenerkennung nach Tabelle 4.4, Rückfragen bei doppelter Anlagennummer
**Files:** Modify `web/js/kundenplan.js` (Bestandsabgleich der Anlagen), `tests/kundenplan_test.mjs`.
**Interfaces – Produces:** je Anlage `ob.zuordnung = { stufe: 'sicher'|'klaerung'|'neu', dbId?, kandidaten, grund, erkanntUeber }`; `P.rueckfragen: [{ zeile, ob, art: 'anr_doppelt', vorhanden: { id, anr, bez, typ, kunde, objekt }, importiert: {...}, unterschiede: [string], wahl: 'zusaetzlich' }]`.
- [ ] **Step 1 – Tests zuerst:** Beispiel 1 (1001 SIBE ↔ 1001 Sicherheitsbeleuchtung → sicher, Hinweis Synonym); Beispiel 2 (1002 BMA ↔ 1002 EMA → klaerung „gleiche ANr, anderer Typ“); Beispiel 3 (1003 Sicherheitsbeleuchtung ↔ 1004 SIBE, gleiches Objekt → klaerung „neue Anlagennummer?“); Beispiel 4 (Objekt „Brandmeldeanlage Gebäude A“ ↔ „BMA Geb. A“, gleiche ANr → sicher; ohne ANr, mehrere BMA im Objekt → klaerung); ANr gleich bei anderem Kunden → Rückfrage `anr_doppelt` (Standard zusätzliche Anlage), nie Zusammenführung; ANr gleich anderes Objekt desselben Kunden → Rückfrage; ANr „01001“ ↔ „1001“ → nicht sicher allein; Datei mit derselben ANr zweimal (gleiche Anlage) → einmal; (verschiedene Typen) → Rückfrage.
- [ ] **Step 2–4:** Fehlschlag sehen → umsetzen → `node tests/kundenplan_test.mjs` 0 fehlgeschlagen. **Step 5:** Commit „1.6.0: Anlagenerkennung mit Synonymen und Rückfragen“.

### Task 4: Kündigung je Anlage, Reaktivierung, Sichtbarkeit
**Files:** Modify `web/js/kundenplan.js` (Abschnitt „fehlend“), `web/js/fach.js` (`mitVertrag(a): boolean`, `kundeSichtbar(kid): boolean`), `web/js/app.js` (Übersicht-Filter „Ohne Wartungsvertrag“, Standard blendet Anlagen ohne Vertrag aus), `web/js/suchwahl.js` (Schalter „auch ohne Vertrag“), `web/js/kunde.js` (Hinweis „ohne Wartungsvertrag“); Tests `tests/kundenplan_test.mjs`, `tests/fach_test.mjs`, `tests/browser_layout.py` (Abschnitt `vertrag`).
**Interfaces – Produces:** `kundenPlanen(..., opt.vollstaendig: boolean)`; `P.kuendigen: [{ id, kunde, kundeInListe, objekt, anr, typ, vertrag }]` (leer ohne `vollstaendig`); `P.nichtInListe: number`; Änderung `reaktivieren` je `ob` mit `wert: { vertrag, soll, intervall, start }`.
- [ ] **Step 1 – Tests zuerst:** ohne `vollstaendig` → `kuendigen` leer, `nichtInListe` = Anzahl; mit `vollstaendig` → nur Anlagen mit Vertrag, nicht zugeordnet, nicht Kandidat eines Klärungsfalls; schon gekündigte nicht erneut; gekündigte Anlage taucht wieder auf → Änderung `reaktivieren` (Vertrag aus Datei, sonst `gekuendigt.vorher`); `fach_test`: `mitVertrag` für Vertrag leer/„Basis“/„Kein Wartungsvertrag“/ehemalig; `kundeSichtbar` für Kunde mit nur gekündigten Anlagen = false. Browser `vertrag`: Kunde nur mit „Kein Wartungsvertrag“ fehlt in Übersicht und Suchfenster, erscheint mit Filter bzw. Schalter.
- [ ] **Step 2–4** wie oben; bestehende Browsertests, die Anlagen „Kein Wartungsvertrag“ in der Übersicht erwarten, anpassen (Ledger). **Step 5:** Commit „1.6.0: Kündigung je Anlage, Reaktivierung, Kunden ohne Vertrag ausgeblendet“.

### Task 5: Änderungsliste und Übernahme ganz oder gar nicht
**Files:** Modify `web/js/kundenplan.js` (`aenderungenAus`), Create `web/js/importuebernahme.js`, Modify `web/js/kundenimport.js` (`kundenUebernehmen` → Wrapper), `web/js/speicher.js` (falls nötig: `stapel(fn)` für ein Abgleichspaket), Test `tests/import_uebernahme_test.mjs`.
**Interfaces – Produces:**
- `aenderungenAus(P, wahl): { ops: [{ op: 'neu'|'aendern', art, id, felder, grund }], zahlen: {...}, klaerungen: [...] }` – `wahl = { aus: Set<zeile>, rueckfragen: {schluessel: wahl}, kuendigen: Set<id>, aenderungAus: Set<string>, klaerungEntscheidung?: {...} }`.
- `anwenden(ops, speicher, { stand }): { ok: true, zahlen } | { ok: false, fehler }` – `speicher = { hol(id), speichere(art, id, felder), alle(art) }`; prüft vorher `stand` (Versionsstempel der berührten Datensätze); schreibt alle ops; bei Ausnahme Rücksetzen auf Schnappschüsse.
- Klärungsfälle als ops `art: 'klaerung'` mit stabilem `schluessel` (vorhandenen Fall aktualisieren statt neu).
- Importprotokoll als op `art: 'einstellung', id: 'importlog'` (Liste der letzten 50 Importe: datum, datei, von, zahlen).
- [ ] **Step 1 – Tests zuerst** (In-Memory-Speicher): neue Kunden/Objekte/Anlagen entstehen; vorhandene nur geändert; Anschriften des Bestands unverändert; Fehler bei op 7 von 10 (Speicher wirft) → alle 10 zurück, Bestand identisch (Tiefenvergleich); geänderter Stand → `ok: false`, nichts geschrieben; zweimal derselbe Plan → zweites Mal `ops` leer; Klärungsfall-Schlüssel stabil (zweiter Import aktualisiert, legt nicht neu an); `zahlen` = tatsächlich geschriebene Datensätze.
- [ ] **Step 2–4.** **Step 5:** Commit „1.6.0: Übernahme als geprüfte Änderungsliste mit Rücksetzen“.

### Task 6: Server – Art `klaerung`
**Files:** Modify `server.py` (`SCHREIBEN`, `LOESCHEN`), `lib/kopplung.py` falls Artenlisten; Test `tests/sicherheit_test.py` (Fall `klaerung_rechte`).
- [ ] **Step 1:** Fall: Projektleiter schreibt `klaerung` → angenommen; Techniker → abgelehnt; ein Sync-Paket mit 200 Änderungen inkl. einer ungültigen → keine Teilübernahme der übrigen? (Verhalten heute dokumentieren: abgelehnte einzeln, Rest übernommen) – Erwartung so festlegen, wie `sync_senden` heute arbeitet, und im Ledger vermerken.
- [ ] **Step 2–4.** **Step 5:** Commit „1.6.0: Server kennt Klärungsfälle“.

### Task 7: Importübersicht neu
**Files:** Modify `web/js/kundenimport.js`, `web/app.css`; Create `tests/browser_import.py` (eigener Abschnittsaufbau wie `browser_layout.py`, Start über `tests/mit_server.py`).
**Interfaces – Consumes:** `P` aus Task 2–4, `aenderungenAus`/`anwenden` aus Task 5.
- [ ] **Step 1 – Tests zuerst** (`browser_import.py`): Kacheln mit Zählern = Filter (Klick filtert, Zähler stimmen mit `P.summe`); Tabelle mit festen Spalten Status · Kunde · Objekt · ANr · Anlage · Vorhanden · Importiert · Abweichung · Aktion · Zuordnung; Unterschiede nebeneinander markiert; Schalter „vollständig“ aus → keine Kündigungsliste; an → Liste ohne Haken, „alle“/einzeln; Doppel-ANr.-Rückfrage mit allen Pflichtangaben; Zusammenfassung vor Übernahme mit Zahlen; „Abbrechen“ im Zusammenfassungsdialog → Bestand unverändert; nach Übernahme Ergebnis-Zahlen = tatsächlich geschrieben; Link zur Klärungsliste mit Zähler; Layout ohne Überlauf bei 390/820/1440 px (Prüfung aus `browser_layout.py` importieren); 3 000-Zeilen-Liste: Vorschau < 5 s, Seitenwechsel funktioniert.
- [ ] **Step 2–4.** **Step 5:** Commit „1.6.0: Importübersicht mit Filtern, Gegenüberstellung, Zusammenfassung“.

### Task 8: Klärungsliste
**Files:** Create `web/js/klaerung.js`; Modify `web/js/app.js` (Unterreiter `klaerung` in Vorgänge mit Zähler), `web/sw.js`, `web/app.css`; Tests in `tests/browser_import.py` (Abschnitt `klaerung`), Logik der Zusammenführung in `tests/import_uebernahme_test.mjs`.
**Interfaces – Produces:** `klaerungFall(id)` Ansicht `#/vorgaenge/klaerung/<id>`; `zusammenfuehrenKunden(zielId, quellId, felderWahl, speicher)`, `zusammenfuehrenAnlage(zielId, importDaten, felderWahl, speicher)`, `doppelSuchen(bestand): klaerungen[]` (rein, aus `abgleich.js`).
- [ ] **Step 1 – Tests zuerst:** Logik: Kunden-Zusammenführung verschiebt Objekte (und `anlage.kunde`), übernimmt Nrn, markiert Quelle `zusammengefuehrt`, löscht nichts; Anlage mit Historie auf beiden Seiten → `zusammenfuehrenAnlage` verweigert; Feldwahl übernimmt nur gewählte Felder, Anschrift nur bei ausdrücklicher Wahl. Browser: Fallansicht links/rechts mit markierten Unterschieden, Feldwahl ändert Ergebnis-Vorschau, jede der fünf Aktionen (Zusammenführen, nur vorhanden, nur Import, beide, später) mit erwarteter Datenwirkung und Verlaufseintrag; „Mögliche Doppel suchen“ findet zwei angelegte ähnliche Bestandskunden; Bearbeiten-Dialog aus der Fallansicht; Handy 390 px ohne Überlauf.
- [ ] **Step 2–4.** **Step 5:** Commit „1.6.0: Klärungsliste“.

### Task 9: Generator, Simulator, Kennzahlen, Kalibrierung
**Files:** Create `tests/import_generator.mjs`, `tests/import_simulation.mjs`; ggf. Anpassung der Schwellen in `abgleich.js` (Ledger).
**Interfaces – Produces:** `erzeugeGrundbestand(seed, { kunden, anlagenJeKunde }): Welt`; `erzeugeListen(welt, seed, n = 12): [{ name, vollstaendig, zeilen: [[18 Spalten wie Wartungsplan_test]], soll: [{ zeile, kundeId, anlageIds }] }]`; Simulator-Kommandozeile `node tests/import_simulation.mjs [--seed N] [--laeufe K] [--gross]` → Ausgabe je Liste und Summe (JSON nach `tests/ergebnisse/import-<seed>.json`), Exit 1 bei Falschzusammenführung oder Integritätsfehler.
- [ ] **Step 1:** Simulator mit Soll-Prüfung nach jeder Liste: keine Falschzusammenführung (Kunde/Anlage), keine Doppel außer offenen Klärungsfällen, Anschriften unverändert, Kündigungen nur vollständig + bestätigt, Historie (simulierte Prüfungen/Mängel je Anlage) unverändert zugeordnet, keine verwaisten Verweise; Kennzahlen FP/FN getrennt; Reihenfolgen A-B-C/C-A-B/B-C-A → gleicher Endbestand (bis auf IDs); Wiederholung → 0 ops; Last: 5 000 Zeilen, Kunde mit 100 Anlagen; Fehlerinjektion beim Schreiben.
- [ ] **Step 2:** Läufe mit Seeds 1–20 (Standard) + 3 große; Befunde (FP/FN) analysieren, Regeln/Schwellen anpassen, nur mit neuem Einzeltest je Befund (TDD), erneut laufen.
- [ ] **Step 3:** Commit „1.6.0: Generator und Simulator für die Abschlussprüfung“.

### Task 10: Testlisten im Schema „Wartungsplan_test.xlsx“
**Files:** Create `tests/testlisten_erzeugen.py` (liest Generator-Ausgabe JSON, schreibt `.xlsx` mit genau den 18 Spalten und Reihenfolge von `Wartungsplan_test.xlsx`: Kunden-Nr., Kunde, KdName, Ort/PlZ, Straße, Zone, Wt-Intervall, Typ, AdName, Standort-Str., Standort-Ort, Techniker, Vertrag, Zeit pro Jahr, Zeit pro Wartung, Anlagennummer, Fabrikat, Typ), Ablage auf dem PC: `Claude/Testlisten Import 1.6.0/` (12 Listen + `LIES MICH.txt` mit Inhalt je Liste und erwarteten Ergebnissen); `tests/browser_import.py` Abschnitt `testlisten` importiert alle 12 Dateien nacheinander über die Oberfläche (inkl. Kopfzeile mit doppeltem „Typ“) und vergleicht mit dem Simulator-Endbestand.
- [ ] **Step 1:** Test zuerst (Abschnitt `testlisten`) → Fehlschlag (Dateien fehlen). **Step 2:** Erzeugen. **Step 3:** grün. **Step 4:** Commit.

### Task 11: Gesamtlauf, Prüfbericht, Auslieferung
- [ ] Alle Tests (Server, Kopplung, Sicherheit, Fachlogik, Abgleich, Kundenplan, Übernahme, Simulator Seeds 1–20 + groß, alle Browsertests inkl. `browser_import.py`); Ergebnisse in Dateien.
- [ ] Prüfbericht `docs/pruefbericht-import-1.6.0.md` (Abschnitte A–J; Zahlen aus den Läufen mit Befehl/Seed; Falschzusammenführungen und übersehene Treffer einzeln; nicht durchgeführte Tests einzeln; Bewertung) und Kopie auf den PC (`Claude outputs/Pruefung-Import-1.6.0/`).
- [ ] LIES MICH, „Neu in 1.6.0“, `Änderungen ab 1.5.1.md`, To-Do; nach Freigabe main → ZIP + APK, 1.5.5 nach „Vergangene versionen“.
