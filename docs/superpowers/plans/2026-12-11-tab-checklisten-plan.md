# TAB-Profile und Checkliste „Abnahme & Aufschaltung“ – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Geltende TAB je Objekt/Vorgang wählen; Checklisten Unterweisung, Übergabe und neu IBN „Abnahme & Aufschaltung“ setzen sich aus Grundliste + TAB-Profil zusammen.

**Architecture:** Profile als mitgelieferte Datei `web/tab.json`, reine Logik in `web/js/tab.js` (Ort → Profil, geltende TAB) und Erweiterung von `web/js/checklisten.js` (Zusammenbau). Oberfläche in `phasenteile.js` (Auswahlmenü), `objekt.js` (Standard am Objekt), `ibn.js` (Katalogabschnitte ausblenden bei `ckab`).

**Tech Stack:** Vanilla-ES-Module, Python-Server (keine Änderung außer Zulassen der Felder, falls nötig), Node-Tests `tests/*_test.mjs`, Playwright über `tests/ibn_helfer.py`.

**Spec:** `docs/superpowers/specs/2026-12-11-tab-checklisten-design.md` (Teil A, Tabelle Z, A5)

## Global Constraints
- Branch `feature/tab-checklisten` von aktuellem `main`; PR nach `main`; Versionsnummer bleibt 1.9.0.
- Jede Datenausgabe in HTML über `esc()`; Felder je Punkt `ck_<id>` (FELD_OK `^[A-Za-z][A-Za-z0-9_]{0,39}$`), TAB-Punkt-IDs mit Präfix `t_` + Profilkürzel, max. 37 Zeichen nach `ck_`.
- Reine Module ohne Imports: `tab.js`, `checklisten.js`.
- `web/sw.js`: neue Dateien `js/tab.js`, `tab.json` in die Liste aufnehmen (STAND bleibt).
- Texte der TAB-Punkte in eigenen Worten (kein wörtliches Zitat), wie in Spec A5.
- AENDERUNGEN.md „Unveröffentlicht“, docs/TODO.md aktuell halten.
- Kommentare nie hinter Code in einzeiligen Template-Ausdrücken (`//` hat schon Module gebrochen).

## Review Focus
1. Ort mit Ortsteil/Zusatz („Wennigsen (Deister)“, „Hannover-Linden“, „30974 Wennigsen“, „Neustadt a. Rbge.“) → richtiges Profil; unbekannter Ort → `keine` mit Hinweis, kein Fehler.
2. Abgeschlossener Vorgang mit festgeschriebener Checkliste: späterer Wechsel von `objekt.tab` oder geänderte `tab.json` verändert das Dokument nicht.
3. TAB-Wechsel im offenen Vorgang mit gesetzten Haken: Rückfrage; Grundpunkte behalten ihre Haken.
4. Laufende IBN ohne `ckab` (angelegt vor dem Update): Prüfpunkte und Protokoll unverändert, kein Abschnitt „Checkliste“-Pflicht.
5. Gerät mit 1.9.0 gleicht Objekt mit `tab` bzw. Prüfung mit `ckab`/`ck_*` ab: unbekannte Felder bleiben erhalten, keine Fehler.

---

### Task 1: TAB-Profile und Zuordnung (`web/tab.json`, `web/js/tab.js`)

**Files:** Create `web/tab.json`, `web/js/tab.js`, `tests/tab_test.mjs`; Modify `tests/alle.sh` (falls Node-Tests einzeln gelistet), `web/sw.js`

**Interfaces – Produces:**
- `ortSchluessel(ort: string) -> string` (klein, Umlaute ä→ae usw., ß→ss, ohne Klammerinhalt, ohne „OT …“, ohne Zusatz nach „/“ oder „-“ wenn der Rest leer ist? → **Regel:** erst Klammern und „OT …“ entfernen, PLZ entfernen, dann exakter Vergleich; danach Vergleich des Teils vor dem ersten „-“ oder „/“)
- `profilAusOrt(ort: string, P: TabDatei, eigene?: object) -> string|null` – `eigene` = Einstellung `tabzuordnung` (`o_*`-Felder `{ort, tab}`), geht vor
- `ortFeld(ort: string) -> string` – Feldname `o_<schlüssel>` (FELD_OK, max. 40 Zeichen)
- `geltendeTab(vorgang, objekt, P, ortErsatz?: string, eigene?: object) -> { profil: Profil, quelle: 'vorgang'|'objekt'|'ort'|'keine' }`
- `profilListe(P) -> [{ id, name }]` (Reihenfolge der Datei, `keine` zuerst)
- `TabDatei = { stand, profile: Profil[] }`, Profil wie Spec A1.

- [ ] **Step 1: Test schreiben** `tests/tab_test.mjs` (Stil wie `katalogauto_test.mjs`, lädt `web/tab.json` mit `fs`):
  - `profilAusOrt('Wennigsen (Deister)') === 'region-hannover'`, `'30974 Wennigsen'` → region-hannover, `'Hannover-Linden'` → hannover-stadt, `'Neustadt a. Rbge.'` → region-hannover, `'Burgwedel'` → region-hannover, `'Bad Pyrmont'` → hameln-pyrmont, `'Hameln'` → hameln-stadt, `'Stadthagen'` → schaumburg, `'Bad Münder am Deister'` → hameln-pyrmont, `'Timbuktu'` → null, `''` → null
  - eigene Zuordnung: `profilAusOrt('Holzminden', P, { o_holzminden: { ort:'Holzminden', tab:'hameln-pyrmont' } })` → hameln-pyrmont; `profilAusOrt('Laatzen', P, { [ortFeld('Laatzen')]: { ort:'Laatzen', tab:'keine' } })` → 'keine'; Eintrag `null` wird ignoriert; `ortFeld('Bad Münder am Deister')` passt zu FELD_OK
  - `geltendeTab({tab:'peine'},{tab:'celle',ort:'Hannover'})` → peine/vorgang; `({}, {tab:'celle'})` → celle/objekt; `({}, {ort:'Laatzen'})` → region-hannover/ort; `({}, {})` → keine/keine; `({}, {}, P, 'Gifhorn')` → gifhorn/ort; unbekannte ID `{tab:'xyz'}` fällt weiter (→ Objekt/Ort)
  - Datei: alle 15 IDs aus Spec A1 vorhanden, IDs eindeutig, kein Ort in zwei Profilen, jede Punkt-ID eindeutig über alle Profile und beginnt mit `t_`, passt in `^[A-Za-z][A-Za-z0-9_]{0,36}$`, jede Gruppe der IBN-Punkte ∈ {Unterlagen vor Beginn, Abnahme, Aufschaltung, Feuerwehrperipherie, Dokumentation an der Anlage}; Profile mit Warnung laut Spec A1 haben `warnung`; jedes Profil außer `keine`/`nienburg` hat `url` und `stand`.
- [ ] **Step 2:** `node tests/tab_test.mjs` → FAIL (Modul fehlt)
- [ ] **Step 3:** `web/tab.json` mit den Inhalten aus Spec A1 (Orte) und A5 (Punkte, ersetzt, Warnungen, Quellen aus Anhang Q) anlegen; `web/js/tab.js` implementieren.
- [ ] **Step 4:** `node tests/tab_test.mjs` → alle bestanden
- [ ] **Step 5:** Commit `feat(tab): TAB-Profile um Hannover und Zuordnung aus dem Ort`

### Task 2: Checklisten aus Grundliste + TAB (`web/js/checklisten.js`)

**Files:** Modify `web/js/checklisten.js`, `tests/checklisten_test.mjs`

**Interfaces – Consumes:** Profil aus Task 1. **Produces:**
- `VORGABE.ibn[art]` (neu, Grundliste „Abnahme & Aufschaltung“ je Anlagenart, aus dem Katalog erzeugt → siehe Task 3; hier nur Gruppen „Voraussetzungen“ nicht als Punkte)
- `mitTab(vorgabe: Gruppe[], liste: 'ibn'|'uebergabe'|'unterweisung', profil: Profil|null) -> Gruppe[]` – fügt `profil.punkte[liste]` als `{ id, kat: 'P-TAB', text, tab: profil.name }` in die Gruppe ein (fehlt → neue Gruppe vor „Weitere Punkte“), ersetzt Texte nach `profil.ersetzt`.
- `checklisteStand(v, vorgabe, { tabAktiv: boolean } = {})`: P-TAB vorangekreuzt, wenn `tabAktiv` (Profil ≠ `keine`); sonst wie bisher nicht.
- `festschreiben(v, vorgabe, profil?)` schreibt zusätzlich `ck_tab: { id, name, stand }` (nur wenn Profil ≠ keine).
- `abwahlPruefen(punkt, grund, tabAktiv)` verlangt Begründung auch für P-TAB bei `tabAktiv`.

- [ ] **Step 1: Tests** in `checklisten_test.mjs` ergänzen:
  - `mitTab(VORGABE.uebergabe.bma, 'uebergabe', P_region)` enthält `t_rh_meldung` in Gruppe „Dokumentation“, Kategorie P-TAB
  - `mitTab(VORGABE.unterweisung.bma, 'unterweisung', P_hannover)` → Text von `u_fw_laufkarten` = ersetzter Text
  - Gruppe, die es nicht gibt → neue Gruppe vor „Weitere Punkte“
  - `checklisteStand({}, mitTab(...), { tabAktiv: true })`: TAB-Punkte `an: true`; `tabAktiv: false` → P-TAB `an: false`
  - `festschreiben({}, mitTab(...), P_region).ck_tab` = `{ id:'region-hannover', name:…, stand:'01/2025' }`; zweiter Aufruf auf festgeschriebenem v unverändert
  - `abwahlPruefen({kat:'P-TAB'}, '', true)` wirft; `(…, '', false)` wirft nicht
  - **Tabelle Z:** `VORGABE.uebergabe.bma` enthält keine IDs `ue_konzept, ue_ibn, ue_funktion, ue_schall, ue_abnahme_sv, ue_aufschaltung, ue_probealarm, ue_fsd`; enthält `ue_betriebsbuch` (P, norm „DIN VDE 0833-1, 5.4“), `ue_aushang` (P-TAB); Text `ue_abweichung` und `ue_abnahme_maengel` wie Tabelle Z; `VORGABE.unterweisung.bma` enthält `u_fw_rueckstellen` (P-TAB) und `u_rolle_drei` (E); `VORGABE.uebergabe.saa` ohne `ue_saa_pegel`
- [ ] **Step 2:** `node tests/checklisten_test.mjs` → FAIL
- [ ] **Step 3:** Umsetzen (Tabelle Z in `BMA_UE`/`BMA_U`/`ueSpez`, `mitTab`, Optionen).
- [ ] **Step 4:** Test grün; `node tests/katalog_test.mjs` und `phasen_test` grün.
- [ ] **Step 5:** Commit `feat(checklisten): TAB-Punkte, Zugehörigkeit der Punkte geprüft (Tabelle Z)`

### Task 3: IBN-Grundliste aus dem Katalog, Katalogabschnitte markieren

**Files:** Modify `web/katalog.json` (Merkmal), `tools/` (keins nötig – Merkmal von Hand oder kleines Skript `tools/katalog_checkliste.mjs`, kompakt schreiben wie `katalog_streichliste.mjs`), `web/js/checklisten.js`, `tests/katalog_test.mjs`, `tests/checklisten_test.mjs`

**Interfaces – Produces:**
- Katalog: Abschnitte mit `id ∈ {unterlagen, aufschaltung, uebergabe, doku}` tragen `"checkliste": true` in allen Typen, die sie haben.
- `ibnGrundliste(katalogTyp) -> Gruppe[]` in `checklisten.js` (rein; bekommt den Typ-Katalog übergeben): Gruppen „Unterlagen vor Beginn“ (unterlagen), „Abnahme“ (uebergabe + neue `ab_ibs` P „Inbetriebsetzungsprotokoll erstellt (Positivliste aller Prüfungen)“ norm „DIN 14675-1, 8.3“, `ab_sv` P-TAB, `ab_sv_loesch` E), „Aufschaltung“ (aufschaltung), „Dokumentation an der Anlage“ (doku). Kategorie: Katalogpunkte P, außer Text enthält „TAB“ oder Abschnitt `aufschaltung` → P-TAB.
- `vorgabeFuer('ibn', art, eigene, katalogTyp)` liefert eigene oder `ibnGrundliste(katalogTyp)`.

- [ ] **Step 1: Tests:** `katalog_test.mjs`: je Typ haben genau die vier Abschnitte (soweit vorhanden) `checkliste: true`; BMA hat alle vier. `checklisten_test.mjs`: `ibnGrundliste(K.ibn.BMA)` Gruppen in Reihenfolge, enthält u01, g07, w7, d03, ab_ibs; w1 ist P-TAB; Typ ohne `aufschaltung` → Gruppe fehlt.
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** Merkmal setzen, Funktion schreiben.
- [ ] **Step 4:** grün (inkl. `katalogauto_test`)
- [ ] **Step 5:** Commit `feat(ibn): Grundliste „Abnahme & Aufschaltung“ aus den Katalogabschnitten`

### Task 4: Oberfläche der Checkliste mit TAB-Auswahl; IBN-Abschnitt „Checkliste“

**Files:** Modify `web/js/phasen.js` (ABSCHNITTE.ibn + 'checkliste' nach 'schallmessung'; ABSCHNITT_NAMEN bleibt „Checkliste“), `web/js/phasenteile.js` (Checkliste), `web/js/einsatz.js` (Abschluss: festschreiben mit Profil), `web/js/ibn.js` (Anlegen mit `ckab: true`; `reiter()` blendet `checkliste`-Abschnitte bei `p.ckab` aus; Abschluss schreibt Checkliste fest; Protokoll-Vorschau zeigt TAB-Zeile und angehakte Punkte), `web/js/dokument*.js`/Protokollbau für Unterweisung/Übergabe (TAB-Zeile), `tests/phasen_test.mjs`, neu `tests/browser_tab_checkliste.py`

**Interfaces – Consumes:** `TB.geltendeTab`, `CL.mitTab`, `CL.ibnGrundliste`.
- `ckListe(ph)`: 'unterweisung' | 'uebergabe' | 'ibn'.
- `ckVorgabe(ph)` = `CL.mitTab(CL.vorgabeFuer(liste, art, eigene, katalogTyp), liste, profil)`.
- Kopf wie Spec A3: `<select id="ck-tab" data-c="ckTab">`, Kleintext Quelle, Knopf `data-a="ckTabObjekt"` „als Standard für das Objekt“ (nur `F.darf(2)` bzw. Recht Objekt bearbeiten – im Code nachsehen, `objekt` SCHREIBEN-Stufe), Warnungszeile `.ck-warnung`, Link zur Quelle.
- IBN-Gruppe „Voraussetzungen aus anderen Vorgängen“ (`#ck-voraus`): Unterweisungs-Vorgang desselben Auftrags → „abgeschlossen ✓“/„offen“ mit Link `#/auftrag/<au>/phase-<id>/checkliste`; keiner → „fehlt“ und Knopf `auVorgang`-Dialog mit Art Unterweisung (vorhandene Aktion wiederverwenden). IBN ohne Auftrag: Zeile „ohne Auftrag – Einweisung bitte im Betriebsbuch nachweisen“.

- [ ] **Step 1: Tests:** `phasen_test.mjs`: `ABSCHNITTE.ibn` enthält `checkliste` nach `schallmessung`; `abschnittZiel('ibn','checkliste')` → `{ziel:'phase'}`. `browser_tab_checkliste.py` (Gerüst `ibn_helfer.aufbauen` mit Objekt-Ort „Wennigsen“):
  1. Unterweisungsphase → Checkliste: `#ck-tab` Wert `region-hannover`, Kleintext „aus dem Ort vorgeschlagen“; Punkt `t_rh_fsd` (o. ä. aus der Datei) sichtbar und angehakt
  2. Auswahl `peine` → Punkt der Region weg, Peine-Punkt „Einweisung der örtlichen Feuerwehr …“ da; Feld `tab: 'peine'` an der Phase
  3. Haken gesetzt, dann Wechsel → Rückfragedialog erscheint
  4. „als Standard für das Objekt“ → `objekt.tab == 'peine'`, Phase ohne `tab`, Kleintext „aus dem Objekt“
  5. Abschluss der Unterweisung → `ck_tab.id == 'peine'`; danach `objekt.tab = 'celle'` speichern → Dokument/Checkliste zeigt weiter Peine
  6. Neue IBN im Auftrag: Prüfung hat `ckab: true`; Abschnittsliste der Prüfpunkte ohne „Unterlagen vor Beginn“, „Aufschaltung an die Feuerwehr“, „Übergabe und Abnahme“, „Sonstiges / Dokumentation“; Abschnitt „Checkliste“ zeigt diese Gruppen; `#ck-voraus` meldet Unterweisung „abgeschlossen ✓“
  7. Bestehende IBN ohne `ckab` (im Aufbau mitgegeben) → die vier Abschnitte weiterhin in den Prüfpunkten
  8. Objektseite: Zeile „Geltende TAB“ mit Auswahl, leer → grauer Vorschlag „Region Hannover (aus dem Ort)“
  9. keine Skriptfehler
- [ ] **Step 2:** Test gegen `main` laufen lassen → FAIL (RED über `git archive`-Kopie)
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `browser_tab_checkliste.py` grün; `browser_checkliste.py`, `browser_auftrag_phasen.py`, `browser_ibn_arbeitsplatz.py`, `browser_dokument.py` grün (Anpassungen nur, wo sich Reiter/Abschnitte gewollt ändern – im PR begründen).
- [ ] **Step 5:** Commit `feat: geltende TAB wählen, Checkliste Abnahme & Aufschaltung in der IBN`

### Task 5: Einstellungen › Checklisten für die neue Liste und eigene TAB-Zuordnung

**Files:** Modify `web/js/einstellungen.js`, `tests/browser_layout.py` oder `browser_checkliste.py`
- Auswahl „Liste“ um „Abnahme & Aufschaltung (IBN)“ ergänzen; Grundliste bearbeitbar wie die anderen. TAB-Punkte sind nicht hier bearbeitbar (Hinweis: „TAB-Punkte kommen aus der mitgelieferten TAB-Datei; Änderungswünsche an den Entwickler“).
- Karte „TAB-Zuordnung der Orte“ (`#tab-zuordnung`): Zeile je eigenem Eintrag (Ort, Auswahl Profil, Entfernen), Feld „Ort“ + Auswahl + „＋ Zuordnung“; darunter `<details>` mit der mitgelieferten Zuordnung je Profil. Speichern `speichere('einstellung', 'tabzuordnung', { [TB.ortFeld(ort)]: { ort, tab } })`; Entfernen `{ [feld]: null }`. Alle Aufrufer von `geltendeTab` reichen `hol('tabzuordnung')` durch.
- [ ] Test: Einstellungen › Checklisten zeigt Liste `ibn`; eigene Zuordnung „Wennigsen → Peine“ anlegen → neue Unterweisung an einem Objekt in Wennigsen schlägt Peine vor; Eintrag entfernen → wieder Region Hannover; Speichern einer eigenen Liste `ibn`, Speichern einer eigenen Liste wirkt in der IBN-Checkliste; RED → GREEN; Commit `feat(einstellungen): Checkliste Abnahme & Aufschaltung bearbeitbar`

### Task 6: Abschluss
- [ ] `bash tests/alle.sh --browser` in einer `git archive`-Kopie → EXIT 0 (bekannt wackelig: `browser_v14`, im PR nennen)
- [ ] AENDERUNGEN.md (Unveröffentlicht), LIES MICH (Abschnitt „Neu“ unter Unveröffentlicht vorbereiten – Text in AENDERUNGEN reicht bis zum Release), docs/TODO.md
- [ ] Abschlussreview (frischer Reviewer, stärkstes Modell) mit Review Focus; Fixes TDD
- [ ] Push, PR nach `main` (Vorlage), Basis `main`
