# Auftrag mit Phasen (1.9.0) – Umsetzungsplan

> **Für ausführende Agenten:** Pflicht-Skill superpowers:executing-plans (oder subagent-driven-development). Schritte mit Kästchen (`- [ ]`). Testgetrieben: Test zuerst, rot sehen, dann Code.

**Ziel:** Der Auftrag wird zur Arbeitsfläche mit Reitern Übersicht · Termine · Pläne · je Phase ein Reiter · Gesamt; Aufgaben, Serientermine, Pläne mit freien Ebenen, Anlagendokumentation mit Einzelknöpfen und Revisionsständen, Checklisten für Unterweisung und Übergabe.

**Architektur:** Reine Module ohne Imports tragen die Regeln (`phasen.js`, `aufgaben.js`, `serie.js`, `checklisten.js`, `dokstand.js`, Erweiterung `plaene.js`); `auftrag.js` (neu) baut die Reiterseite und bindet die vorhandenen Ansichten (`einsatz.js`, `pruefung.js`, `ibn.js`, `buchung.js`, `aufmass.js`, `dateien.js`, `notizen.js`, `dokumenteditor.js`, `planeditor.js`) als Abschnitte ein. Server: neue Datenarten `aufgabe`, `terminserie`; Umstellung `phasen19` einmalig wie `stamm18`.

**Technik:** Vanilla-ES-Module, Python-Server (SQLite `daten`), Playwright-Tests mit `tests/ibn_helfer.py`.

**Spec:** `docs/superpowers/specs/2026-12-10-stammdaten-auftragsphasen-design.md`, Teil B (B1–B11).

## Globale Randbedingungen
- Offline-first, Abgleich je Feld; Listen, die zwei Geräte ändern: ein Feld je Eintrag (`ck_<punkt>`, `no_<id>`).
- HTML nur über `esc()`; alle Texte deutsch; keine neuen Abhängigkeiten.
- Versionsnummer erst im Release-PR auf 1.9.0; bis dahin Eintrag unter „Unveröffentlicht“ in `AENDERUNGEN.md`.
- Bestehende Tests bleiben grün; Anpassungen im PR begründen.
- Anti-Ziele (Spec 3): keine Änderung an Verträgen/Kündigungen/Anrechnungen; Sichtbarkeit unverändert; nichts doppelt (Buchungen, Serienvorkommen); „＋ Neu“ verliert keine Eingaben.
- Serien: Ende Pflicht, höchstens 2 Jahre bzw. 366 Vorkommen.
- Checklisten: P vorangekreuzt, Abwählen nur mit Begründung; nur angehakte Punkte im Dokument; „2 Wochen“-Frist nicht als Pflicht.

## Review-Schwerpunkte
1. Zwei Geräte haken offline dieselbe Checkliste unterschiedlich ab / legen beide freie Punkte an → beide Punkte bleiben, je Punkt gewinnt der neuere Stand (Test in Task 9).
2. Serie „dieser und alle folgenden“ ändern, während ein Vorkommen erledigt oder einzeln verschoben ist → erledigte/geänderte bleiben, keine Doppelten (Task 5).
3. Alte Links `#/einsatz/<id>`, `#/pruefung/<id>` eines Vorgangs mit Auftrag und eines Vorgangs ohne Auftrag (Wartung) → richtige Zielseite, kein Endlos-Umleiten (Task 1).
4. Techniker mit Kundenbeschränkung öffnet einen Auftrag mit Phasen an Anlagen, die er nicht sieht → diese Phasen fehlen, keine Fehlermeldung, Kennzahlen ohne sie (Task 2, Server-Test).
5. „Neuer Stand“ an einem Dokument auf zwei Geräten offline → zwei Entwürfe, Hinweis „doppelt“, alter Stand unverändert (Task 8).

---

### Task 1: Phasenmodell und Reiterseite
**Dateien:** neu `web/js/phasen.js` (rein), neu `web/js/auftrag.js`; ändern `web/js/app.js` (Route `auftrag`, Umleitung `einsatz`/`pruefung`), `web/js/auftragsbuch.js` (Übersichtsteil wird Reiter), `web/sw.js`; Tests `tests/phasen_test.mjs`, `tests/browser_auftrag_phasen.py`.

**Schnittstellen (Produziert):**
- `phasen.js`: `PHASENARTEN` (Einsatzarten aus `EARTEN` + Prüfarten `ibn`, `meldertausch`, `wartung`, `inspektion`); `ABSCHNITTE[art]` = Liste der Abschnittsschlüssel nach Spec B3 (+ `checkliste` bei `unterweisung`/`uebergabe`, B10); `phasenDesAuftrags(auftragId, vorgaenge) → [{ id, art, quelle: 'einsatz'|'pruefung', titel, datum, status, nr }]` sortiert nach Datum, `nr` laufend je Art; `reiterName(phase) → 'Montage 2'`; `zielRoute(vorgang) → '#/auftrag/<au>/phase-<id>' | null`.
- `auftrag.js`: `auftragSeite(el, id, reiter, abschnitt)`; Route `#/auftrag/<id>/<reiter>[/<abschnitt>]`, Reiter `uebersicht|termine|plaene|phase-<vid>|gesamt`.

- [ ] Test `phasen_test.mjs`: Abschnitte je Art exakt wie Tabelle B3; Unterweisung/Übergabe enthalten `checkliste` direkt nach `bericht`; zwei Errichtungen → „Errichtung / Montage“, „Errichtung / Montage 2“; `zielRoute` für Einsatz mit Auftrag, Prüfung mit Auftrag, Wartung ohne Auftrag (`null`).
- [ ] Rot sehen: `node tests/phasen_test.mjs` → „Cannot find module“.
- [ ] `phasen.js` umsetzen; grün.
- [ ] Browser-Test: Auftrag mit 2 Phasen öffnen → Reiterleiste in Reihenfolge Übersicht, Termine, Pläne, Phase 1, Phase 2, Gesamt; `#/einsatz/<id>` landet auf `phase-<id>`; Wartung ohne Auftrag bleibt `#/pruefung/<id>`; Handy-Breite: Reiter oben.
- [ ] `auftrag.js` + Routen; Phasenreiter zeigt vorerst die bisherige Vorgangsseite als Abschnitt `bericht` bzw. Prüfschritte. Phasenkopf: Art, Titel, Datum, Techniker, Status (keine Auftragsdaten, B1).
- [ ] `bash tests/alle.sh`; Commit `feat(1.9.0): Auftrag mit Phasenreitern`.

### Task 2: Übersicht, Gesamt und „＋ Phase“
**Dateien:** `web/js/auftrag.js`, `web/js/fach.js` (Kennzahlen), `server.py` (nur Test), Tests `tests/fach_test.mjs`, `tests/server_test_v19.py`, `tests/browser_auftrag_phasen.py`.
**Konsumiert:** `phasenDesAuftrags`, `F.auftragskundeVon`, `KT.auftragKontakteText` (1.8.0).
**Produziert:** `F.auftragKennzahlen(au) → { stunden, positionen, offeneNachweise, aufgabenOffen, aufgabenUeberfaellig, dokumente, maengelOffen }`.

- [ ] Test: Kennzahlen über Phasen ohne Doppelzählung (Buchung mit `vorgang` und `auftrag` zählt einmal); Phasen an unsichtbaren Anlagen fehlen (Server liefert sie nicht – `server_test_v19`: Techniker mit Kundenbeschränkung).
- [ ] Übersicht nur lesend mit „–“ für leere Werte (B1), Phasenliste mit nächstem Termin und offenen Aufgaben, „Bearbeiten“ öffnet den bisherigen Auftragsdialog.
- [ ] „＋ Phase“: Art, Anlage (Anlagen des Auftrags, „＋ Neu“), Titel, Datum, Techniker, Fahrzeit/km (Störung vorbelegt) → `einsatzNeu`/`pruefungStarten` mit `auftrag`; danach Sprung auf den neuen Reiter.
- [ ] Gesamt: Stunden Techniker × Tag, Aufmaß, Nachweis, alle Dokumente/Aufgaben; Buchung/Lieferschein/Dokument **ohne Phase** erfassbar.
- [ ] Tests grün; Commit.

### Task 3: Abschnitte der Phase
**Dateien:** `web/js/auftrag.js`, `web/js/einsatz.js` (Bericht ohne Arbeitszeit/Material/Neue Mängel; Altwerte „bisherige Angabe“), `web/js/notizen.js`, `web/js/dateien.js` (Bezug `vorgang:<id>`), `web/js/protokoll.js` (Bemerkungen/Mängel der Phase); Tests `tests/browser_auftrag_phasen.py`, `tests/notizen_test.mjs`.
- [ ] Test: Abschnitt Überblick zuerst; Zeiten, Material, Dokumente (offline in Warteschlange), Notizen, Bemerkungen (= Notizart `protokoll`), Mängel (`vorgang` = Phase; alt `pruefung` gilt als `vorgang`) – je ein Eintrag anlegen, erscheint im Protokoll der Phase; abgeschlossene Phase nur lesend, Abschluss setzt nur **ihre** Buchungen auf nachgewiesen.
- [ ] Altwert-Test: Einsatz mit gefülltem `arbeitszeit` zeigt „bisherige Angabe: …“ in Bericht und Protokoll.
- [ ] Umsetzen; grün; Commit.

### Task 4: Aufgaben
**Dateien:** neu `web/js/aufgaben.js` (rein), `web/js/auftrag.js`, `server.py` (`SCHREIBEN["aufgabe"]=1`, `LOESCHEN["aufgabe"]=1`, Eltern-Prüfung über `anlage`, Umstellung `phasen19`), `lib/stamm.py` oder neu `lib/phasen.py`; Tests `tests/aufgaben_test.mjs`, `tests/server_test_v19.py`.
**Produziert:** `aufgabeBilden({ auftrag, vorgang, anlage, titel, text, frist, benoetigt, material, termin }) → Datensatz` (wirft bei leerem Titel, ungültigem Datum); `aufgabeStatus(a, heute) → 'erledigt'|'ueberfaellig'|'offen'`; `todosZuAufgaben(vorgang, notizen) → [aufgabe]`.
- [ ] Tests: Frist überschritten → `ueberfaellig`; Material nur Positionen des Auftrags; Umstellung: offene und erledigte To-dos eines Vorgangs mit Auftrag werden Aufgaben (einmalig, Marker `phasen19`, nicht auf Geräten), Notiz-Feld wird `null`; To-dos ohne Auftrag bleiben.
- [ ] Server: Rechte, Sichtbarkeit nur über sichtbare `anlage`; 400 bei fremdem `vorgang`.
- [ ] Oberfläche: Liste in der Phase und in Gesamt, nirgends sonst; Termin zuordnen (Auswahl Termine des Auftrags, „＋ Neu“ mit Phase vorbelegt – Task 6).
- [ ] Grün; Commit.

### Task 5: Termine im Auftrag und Serientermine
**Dateien:** neu `web/js/serie.js` (rein), `web/js/auftrag.js` (Reiter Termine), `web/js/app.js` (zentrale Terminübersicht: Auftrag, Phase, Bemerkung gekürzt, Serienzeichen; Termindialog um Zweck/Phase/Bemerkung/bis), `web/js/einstellungen.js` (Liste „Terminzwecke“, Vorgabe B5), `server.py` (`terminserie`); Tests `tests/serie_test.mjs`, `tests/server_test_v19.py`, `tests/browser_termine_serie.py`.
**Produziert:** `vorkommen(regel, ab, bis|anzahl) → ['JJJJ-MM-TT', …]` mit `regel = { art: 'taeglich'|'woechentlich'|'nwochen'|'monatlich', tage?: [1..7], n?: 2.., ende: { datum }|{ anzahl } }`; wirft ohne Ende, > 366 Vorkommen oder > 2 Jahre; `serieTeilen(serie, termine, abDatum, neueRegel) → { alteSerie, neueSerie, loeschen: [id], anlegen: [termin] }` (erledigte und `ausnahme`-Vorkommen bleiben).
- [ ] Tests: monatlich am 31. → Monatsletzter? **Entscheidung:** Vorkommen entfällt in kürzeren Monaten (wie Kalender-Standard „gleicher Tag“), Test pinnt das; wöchentlich Mo+Do über Jahreswechsel; Grenze 366; Teilen mit erledigtem und einzeln verschobenem Vorkommen → nichts doppelt.
- [ ] Speicherung: `termin.art` = Zweck, `notiz` = Bemerkung, neu `auftrag`, `vorgang`, `bis`, `serie`, `ausnahme`; Phase löschen → Termine `vorgang: null`.
- [ ] Reiter Termine: nach Datum (kommend/vergangen) oder nach Phase; bearbeiten mit „nur dieser“ / „dieser und alle folgenden“.
- [ ] Grün; Commit.

### Task 6: „＋ Neu“ für Auftrag und Termin (B11)
**Dateien:** `web/js/app.js` (`neuAnlegen('auftrag'|'termin', vor)`), `web/js/suchwahl.js`; Test `tests/browser_neu_anlegen.py` erweitern.
- [ ] Test: aus Aufgabe › Termin „＋ Neu“ → Termin mit Phase/Anlage vorbelegt, Aufgabendialog behält Titel/Frist; aus Lieferschein › Auftrag „＋ Neu“ → Auftrag mit Kunde der Anlage.
- [ ] Umsetzen; grün; Commit.

### Task 7: Pläne beim Objekt mit freien Ebenen
**Dateien:** `web/js/plaene.js` (rein, Ebenen), `web/js/planeditor.js`, `web/js/auftrag.js` (Reiter Pläne), `server.py` (`plan.objekt` Sichtbarkeit über Anlagen des Objekts; Datenart `ebene` als Feld `eb_<id>` am Plan **[Entscheidung: Feld je Ebene am Plan, kein neuer Typ – Abgleich je Feld, verschwindet mit dem Plan]**), Umstellung `phasen19` (feste Ebenen → `eb_melder`, `eb_messpunkt`, `eb_notiz`); Tests `tests/plaene_test.mjs`, `tests/server_test_v19.py`, `tests/browser_plaene_ebenen.py`.
**Produziert:** `EBENENARTEN = { melder, messpunkt, notiz, aufgabe, mangel, datei, frei }`; `ebeneBilden({ name, farbe, art, vorgang? })`; `markerBilden` akzeptiert `ebene` = Ebenenkennung und `form` (`punkt`; `linie`/`flaeche` werden gespeichert, aber nicht gezeichnet und nicht abgewiesen).
- [ ] Tests: alte Marker behalten Lage und erscheinen in der umgestellten Ebene; unbekannte Form → kein Fehler, nicht gezeichnet; Ebene ein-/ausblenden; Marker ↔ Aufgabe/Mangel/Datei öffnet den Datensatz.
- [ ] Planstand-Kopie bei IBN-Abschluss übernimmt alle Ebenen.
- [ ] Grün; Commit.

### Task 8: Dokumentation – Einzelknöpfe und Revisionsstände (B7, B9)
**Dateien:** neu `web/js/dokstand.js` (rein), `web/js/dokumenteditor.js`, `web/js/dokument.js` (Kopfzeile „Rev. 02“, Revisionstabelle, Dateiname mit `-Rev02`); Tests `tests/dokstand_test.mjs`, `tests/dokument_test.mjs`, `tests/browser_dokumentation.py`.
**Produziert:** `neuerStand(dok, { neuErzeugt }) → Felder des Entwurfs { rev, reihe, vorgaenger, unterschriften: {}, fertig: '', notiz }`; `standListe(doks) → [{ reihe, neuester, frueher: [..], doppelt: bool }]`; `revText(rev) → 'Rev. 00'`; `quellen(art, ctx) → { ok: bool, grund }` je Dokumentart.
- [ ] Tests: Rev. 00 → 01 → 02, `reihe` bleibt Erstausgabe; zwei Entwürfe gleicher Rev. → `doppelt`; alter Stand unverändert; Dateiname Erstausgabe ohne Zusatz.
- [ ] Knopf je Dokument (B9-Liste), ausgegraut mit Grund aus `quellen`; „Anlagendokumentation erstellen“ aktualisiert nicht fertiggestellte, lässt fertige.
- [ ] Grün; Commit.

### Task 9: Checklisten Unterweisung und Übergabe (B10)
**Dateien:** neu `web/js/checklisten.js` (rein, Vorgaben B10.1/B10.2 + Funktionen), `web/js/auftrag.js` (Abschnitt Checkliste), `web/js/einstellungen.js` (Einstellungen › Checklisten, Administrator; Einstellung `checklisten`), `web/js/einsatz.js` (Teilnehmerfelder B10), `web/js/dokument.js` (`unterweisung` neu, `uebergabe` umgestellt); Tests `tests/checklisten_test.mjs`, `tests/dokument_test.mjs`, `tests/browser_checkliste.py`.
**Produziert:** `VORGABE = { unterweisung: { bma: [{ gruppe, punkte: [{ id, text, kat: 'P'|'P-TAB'|'E', norm? }] }], saa, ema, rwa, sibe, fsa, sonst }, uebergabe: {…} }`; `anlagenart(anlage) → 'bma'|…`; `checklisteStand(vorgang, vorgabe) → [{ gruppe, punkte: [{ id, text, kat, an, grund?, frei }] }]` (Felder `ck_<id>` überschreiben die Vorbelegung: P an, sonst aus); `abwahlPruefen(punkt, grund)` wirft bei P ohne Begründung; `freierPunkt(text, gruppe) → { ['ck_f' + uid]: {...} }`; `festschreiben(vorgang, vorgabe)` → Felder mit `text` beim Abschluss; `fuerDokument(stand) → nur angehakte, nach Gruppe`.
- [ ] Tests: P vorangekreuzt, Abwahl ohne Grund wirft; freier Punkt anhakbar und löschbar (`null`); zwei Geräte: Feld je Punkt → beide Änderungen bleiben (Merge-Test mit `zusammenfuehren`-Nachbau in `server_test_v19`); Dokument enthält nur angehakte; geänderte Vorgabe wirkt auf offene, nicht auf abgeschlossene Phase; keine Zeile „2 Wochen“ in der Vorgabe.
- [ ] Unterweisungsprotokoll: Kopf mit Anlagenkenndaten, Datum/Dauer/Unterweisender mit Qualifikation, Teilnehmer (Name, Funktion, Telefon, schlüssel-/entscheidungsberechtigt, Unterschrift), angehakte Punkte, Bemerkungen. Übergabebericht analog mit Verweis auf das Unterweisungsprotokoll des Auftrags.
- [ ] Vorgabe ist Platzhalter bis zur Liste des Auftraggebers – im PR benennen.
- [ ] Grün; Commit.

### Task 10: Abnahmeprotokoll, Mängelbericht, IBN-Protokoll mit Phase
**Dateien:** `web/js/dokument.js`, `web/js/dokumenteditor.js`; Test `tests/dokument_test.mjs`.
- [ ] Tests: Abnahmeprotokoll aus Phase Abnahme/SV (Sachverständiger, Ergebnis, Mängel der Phase); Mängelbericht = offene Mängel der Anlage bzw. der Phasen des Auftrags; IBN-Protokoll enthält Bemerkungen und Mängel der IBN-Phase.
- [ ] Grün; Commit.

### Task 11: Abschluss
- [ ] `web/sw.js` STAND und neue Module; `AENDERUNGEN.md` (Unveröffentlicht), `LIES MICH`, `docs/TODO.md`.
- [ ] `bash tests/alle.sh --browser` vollständig grün, Ausgabe gelesen.
- [ ] Abschlussprüfung (frischer Prüfer, stärkstes Modell) nach executing-plans; PR nach `main` (nach 1.8.0).
