# Lastenheft vom 16.12.2026 – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das Lastenheft vom 16.12.2026 in fünf Schritten (plus 1b) umsetzen:
- Bedienung und Korrekturen;
- nur noch die Auftragsansicht mit Phasen als Abschnitten (1b);
- Prüfungen und Dokumente mit Siegel und Unterschrift;
- Steuergruppen und Steuermatrix;
- Importe (Hekatron DataCenter/Integral, Artikel, Topologie);
- Revision und Blockschaltbild.

Dazu kommen die laufenden Pakete P2–P5 vom 15.12.

**Architecture:**
- Reine Logik in Modulen ohne Imports, je mit `tests/<modul>_test.mjs`. Neu sind `bedienung.js`, `ringabgleich.js`, `pruefergebnis.js`, `steuermatrix.js`, `datacenter.js`, `integralxml.js`; Erweiterungen in `signatur.js`, `geraete.js`, `blockschaltbild.js`.
- Die Oberfläche bleibt in den bestehenden Ansichten.
- Die Server-Regeln für Dokumente stehen in `server.py`.
- Jeder Schritt ist ein Branch von aktuellem `main` mit eigenem Pull Request.

**Tech Stack:** Vanilla-ES-Module (`web/js`), `web/app.css`, Python-Server (`server.py`, `lib/`). Tests:
- Node `tests/*_test.mjs` (automatisch in `tests/alle.sh`);
- Python `tests/*.py` (**neue Servertests in die Liste in `tests/alle.sh` eintragen**);
- Playwright `tests/browser_*.py` (Gerüst `tests/ibn_helfer.py`, Helfer `tests/helfer/browser.py` aus P1).

**Spec:** `docs/superpowers/specs/2026-12-16-lastenheft-16-12-design.md`. Für P2–P5 zusätzlich `docs/superpowers/specs/2026-12-15-offene-punkte-lager-design.md` und `docs/superpowers/plans/2026-12-15-offene-punkte-lager-plan.md`.

## Global Constraints

- Deutsch in Oberfläche, Kommentaren und Commits. Keine neuen Abhängigkeiten. Jede Datenausgabe über `esc()`.
- Versionsnummer nicht ändern. Nie auf `main` pushen oder zusammenführen. Branches:
  - Schritt 1 `fix/bedienung-16-12`;
  - Schritt 1b `feature/auftrag-einheitlich`;
  - Schritt 2 `feature/dokumente-unterschrift` (+ `pruefbuch-android`: `feature/unterschrift-querformat`);
  - Schritt 3 `feature/steuergruppen-abgleich` (P2), dann `feature/steuermatrix`;
  - Schritt 4 `feature/import-datacenter`, `docs/wiki-import` (P3);
  - Schritt 5 `feature/abschluss-revision` (P4), `feature/blockschaltbild-frei` (P5 + D5).
- Schritt 1 beginnt erst nach Merge von PR #38 (`fix/offene-punkte-15-12`).
- Offline-first. Listen, die zwei Geräte ändern könnten, mit einem Feld je Eintrag: `tn_<Z>_<R>`, `kv_<id>`, `rb_<mg>_<nr>`, `us_<rolle>`, `sm_<id>`, `el_sm_<id>`, `aus_<art>_<nr>`.
- **Keine Migration** alter Daten. Alte Felder werden gelesen, wo angegeben: `a.teilnehmer`, `p.protokoll`, `a.matrix`, `s.durch`.
- Herstellerdateien nicht ins Repository. Erfundene Beispieldateien unter `tests/beispieldaten/`, ohne echte Objektnamen oder Kundentexte.
- Neue Vorgaben in `docs/VORGABEN.md` (Task 1.1):
  - Enter nur bei Dialogen ohne Löschen;
  - kein Springen;
  - Zeilenklick;
  - Anlage nur über Vorgang;
  - Unterschrift am Handy quer.
- Ziehen am Handy: langer Druck **400 ms**. Ziehen unter **6 px** ist ein Klick.
- Jeder Task: Test zuerst rot, dann grün. Ende jedes Tasks: genannte Tests und `bash tests/alle.sh` grün, bei Oberfläche `--browser`.
- Jeder Abschluss-Task:
  - `AENDERUNGEN.md` unter „Unveröffentlicht“ und `docs/TODO.md` pflegen;
  - PR mit Vorlage und Testcheckliste für den Auftraggeber;
  - erledigte Punkte im Lastenheft am PC (`Schreibtisch/Claude/Lastenhefte/Aufgabe BMA-Servicebuch (Version 1.16.0)`) mit „✔ JJJJ-MM-TT“ markieren, Teil-Erledigtes mit Vermerk.

## Review Focus

1. **Zwei Geräte offline:** Eines unterschreibt als Betreiber, das andere ändert den Inhalt. Nach dem Abgleich muss die Betreiber-Unterschrift als „ungültig – Dokument geändert“ erscheinen, nie als gültig. → Task 2.3 und 2.4.
2. **DataCenter-Datei mit anderer Spaltenreihenfolge oder zusätzlichen Spalten** (andere Softwareversion): Sie muss gleich eingelesen werden; eine fehlende Pflichtspalte (`Typ`, `Nr`) gibt eine verständliche Meldung statt leerem Ergebnis. → Task 4.1.
3. **Combobox:** „i.o.“, „ I.O. “, „io“ sind derselbe Vorschlag wie „i. O.“ (Kategorie ok), nicht „sonstiges“. Enter bei offener Vorschlagsliste wählt den Vorschlag und löst nicht OK des Dialogs aus. → Task 2.1 und 1.2.
4. **Ring an der Anlage zwischen Start und Abschluss einer IBN geändert** (Admin-Korrektur oder zweiter Vorgang): Der Abschluss überschreibt nicht still, sondern stellt gegenüber. → Task 1.8.
5. **Gefahr-Dialog mit dem Fokus in einem Eingabefeld** (z. B. „Grund“ beim Verwerfen): Enter löscht nicht. → Task 1.2.

---

## Schritt 1 – Bedienung und Korrekturen (`fix/bedienung-16-12`)

### Task 1.1: Vorgaben und `neuZeichnen` (kein Springen)

**Files:**
- Create: `web/js/bedienung.js`, `tests/bedienung_test.mjs`
- Modify: `web/js/kern.js`, alle Ansichten mit Neuzeichnen nach einer Aktion (Liste im PR), `docs/VORGABEN.md`, `tests/layout_rundgang.py`

**Interfaces:**
- Produces:
  - `zustandSchluessel(info: { id?, roll?, auf?, a?, data?: object, klasse?, index?, summary? }) → string` (rein, in `bedienung.js`). Reihenfolge der Schlüssel: `id` → `data-roll`/`data-auf` → `data-a` + sortierte `data-*` → `klasse#index` → Text der `summary`.
  - `neuZeichnen(container: Element, html: string) → void` (in `kern.js`). Sichert Fenster-Rollposition, alle rollbaren Nachfahren, `details[open]` und den Fokus samt `selectionStart/End` und stellt sie im selben `requestAnimationFrame` wieder her.

- [ ] **Step 1: Failing test** `tests/bedienung_test.mjs`:
  - `zustandSchluessel({id:'x'})==='id:x'`;
  - `zustandSchluessel({a:'netzBearb',data:{i:'3',feld:'n'}})==='a:netzBearb|feld=n|i=3'`;
  - `zustandSchluessel({klasse:'tabelle-rahmen',index:2})==='k:tabelle-rahmen#2'`;
  - `zustandSchluessel({summary:'  Ringe  '})==='s:Ringe'`.
- [ ] **Step 2: Run** `node tests/bedienung_test.mjs`. Erwartet: FEHLER (Modul fehlt).
- [ ] **Step 3: Implement** `zustandSchluessel` und `neuZeichnen`. Durchgang `grep -n "innerHTML =" web/js/*.js`: Jedes Neuzeichnen nach einer Benutzeraktion nutzt `neuZeichnen`. Der erste Aufbau bei Adresswechsel bleibt.
- [ ] **Step 4: Browser test** in `tests/layout_rundgang.py` › `zustaende` für Ringliste (IBN), Steuergruppen, Klärungsliste und Dokumenteditor: Seite nach unten rollen, Aktion auslösen, dann `scrollY` vorher = nachher ± 2 px und offene `details` bleiben offen.
- [ ] **Step 5: Vorgaben** in `docs/VORGABEN.md` unter „16.12.2026“: die fünf Vorgaben aus den Global Constraints, wörtlich nach Spec „Rahmenbedingungen“.
- [ ] **Step 6: Run** `node tests/bedienung_test.mjs && python3 tests/layout_rundgang.py`. Erwartet: ok. Commit.

### Task 1.2: Enter in Bestätigungsdialogen

**Files:** Modify `web/js/bedienung.js`, `web/js/kern.js` (`dialog`), alle Aufrufer von `dialog(`/`confirm(`; Test `tests/bedienung_test.mjs`, Create `tests/browser_dialog_enter.py`

**Interfaces:**
- Produces:
  - `gefahrErkannt(okText: string, klasse?: string) → boolean` (rein). Wahr, wenn `okText` (getrimmt, ohne Groß-/Kleinschreibung) mit „Löschen“, „Entfernen“, „Verwerfen“, „Zurücksetzen“ oder „Abbrechen“ beginnt, oder wenn `klasse` `gefahr` enthält.
  - `dialog(…, { gefahr?: boolean })`. Ohne Angabe gilt `gefahrErkannt(okText)`.

- [ ] **Step 1: Failing tests:**
  - `gefahrErkannt('Löschen')`, `gefahrErkannt(' entfernen ')` und `gefahrErkannt('Speichern','b gefahr')` sind wahr;
  - `gefahrErkannt('Speichern')` und `gefahrErkannt('Übernehmen')` sind falsch.
- [ ] **Step 2: Run** `node tests/bedienung_test.mjs`. Erwartet: FEHLER.
- [ ] **Step 3: Implement.** Ohne Gefahr:
  - Fokus auf OK;
  - Enter in `input` (außer bei offener Combobox-Liste, Task 2.1) löst OK aus;
  - in `textarea` bleibt Enter ein Zeilenumbruch.

  Mit Gefahr: Fokus auf „Abbrechen“, Enter löst nichts aus, Strg+Enter löst OK aus. Alle `confirm(` durch `dialog(` ersetzen; `gefahr: true` dort setzen, wo die Erkennung nicht greift (Liste im PR).
- [ ] **Step 4: Browser test** `tests/browser_dialog_enter.py`:
  - Netzteil-Dialog: Enter → gespeichert, Dialog zu;
  - Netzteil löschen: Enter → Dialog offen, Eintrag da; Strg+Enter → gelöscht;
  - Review Focus 5: IBN verwerfen, Fokus im Feld „Grund“, Enter → nichts gelöscht.
- [ ] **Step 5: Run** both. Erwartet: ok. Commit.

### Task 1.3: Zeilenklick

**Files:** Modify `web/js/bedienung.js`, `web/js/app.js` (Ereignis-Delegation), `web/app.css`, Ansichten laut Spec 1.3. Test `tests/bedienung_test.mjs`, `tests/browser_zeilenklick.py`

**Interfaces:**
- Produces: `zeilenKlickErlaubt(pfadTags: string[], pfadHatDataA: boolean) → boolean`. Rein. Falsch, sobald der Pfad vom Ziel bis zur Zeile `BUTTON, A, INPUT, SELECT, TEXTAREA, LABEL, SUMMARY` enthält oder ein Element mit `data-a`.
- Markup: `<tr data-zeile="<aktion>" data-…>` bzw. `<div class="karte" data-zeile=…>` mit `tabindex="0"`. Enter auf der Zeile löst die Aktion aus.

- [ ] **Step 1: Failing test:** `zeilenKlickErlaubt(['TD','TR'],false)===true`; `zeilenKlickErlaubt(['INPUT','LABEL','TD','TR'],false)===false`; `zeilenKlickErlaubt(['SPAN','TD','TR'],true)===false`.
- [ ] **Step 2: Run.** Erwartet: FEHLER.
- [ ] **Step 3: Implement.** Delegation in `app.js`, `cursor:pointer` für `[data-zeile]`. Zeilen umstellen:
  - Einstellungen: Techniker, Benutzer, Auswahllisten;
  - Anlage: Netzteile, Geräte, Akkus, Steuergruppen, Feuerwehrperipherie;
  - Ringliste;
  - Listen von Aufträgen, Vorgängen, Kunden und Objekten mit ✎.
- [ ] **Step 4: Browser test:**
  - Klick in die Zelle „Standort“ einer Netzteilzeile → Dialog „Netzteil bearbeiten“ offen;
  - Klick auf den Haken einer Technikerzeile → kein Dialog;
  - Tab auf die Zeile + Enter → Dialog.
- [ ] **Step 5: Run.** Commit.

### Task 1.4: Anlage nur über Vorgang – Lesemodus und Vorgang „Anlagenänderung“

**Files:** Modify `web/js/anlage.js` (Anlagentechnik), `web/js/ibnanlage.js` (Bearbeitung der Anlage im Vorgang), `web/js/ibn.js` (Start/Abschluss), `web/js/vorgaenge*.js`/`app.js` (Anzeige unter Vorgänge), `web/js/fach.js` (Auswahllisten), `server.py` (Datenart erlaubt `art: 'aenderung'`). Create `tests/browser_anlage_gesperrt.py`

**Entscheidung (Plan):** Der Vorgang „Anlagenänderung“ ist technisch eine Prüfung mit `art: 'aenderung'`. So nutzt er Entwurf (`el_*`), `listenUebernahme` und den Reiter Anlage der IBN unverändert mit. Er heißt in der Oberfläche überall „Anlagenänderung“ und steht unter Vorgänge wie ein Einsatz. Es gibt keine Checklisten, keine Melderprüfung und kein Protokoll; die Reiter sind Übersicht, Anlage, Notizen, Zeiten und Abschluss. Tätigkeit für die Rechte: `inbetriebnahme`.

**Interfaces:**
- Produces:
  - `anlageNurLesen(a, ich) → boolean` in `anlage.js`: wahr, außer der Admin hat „ohne Vorgang ändern“ gewählt (Merker nur für diese Sitzung und Anlage).
  - `aenderungStarten(anlageId) → pruefungId` in `ibn.js`.
  - `listenUebernahme` deckt `art: 'aenderung'` ab.

- [ ] **Step 1: Browser test (rot):**
  - Anlagentechnik ohne Vorgang: kein `input`, kein `[data-a=netzLoeschen]`, kein „Melder importieren“;
  - „✎ Ändern“ → Dialog mit „Änderung als Anlagenänderung anlegen“ → Reiter Anlage → Netzteil-Kapazität ändern → Abschließen → Anlage zeigt neue Kapazität;
  - Admin: „ohne Vorgang ändern“ → Rückfrage → Feld bearbeitbar, Verlaufseintrag `verlauf` mit „ohne Vorgang“.
- [ ] **Step 2: Implement** Lesemodus aller Unterreiter der Anlagentechnik (Text statt Felder, Aktionen ausgeblendet). Notizen, Pläne, Dokumente, Termine, Vertrags- und Stammdaten bleiben bearbeitbar. Dazu „✎ Ändern“ (laufende Vorgänge der Anlage zur Auswahl + „Anlagenänderung anlegen“) und `art: 'aenderung'` in Start, Liste und Abschluss.
- [ ] **Step 3:** `melderImportDialog` ohne `pid` ist an der Anlage nicht mehr erreichbar. Der Import läuft im Vorgang.
- [ ] **Step 4: Run** `python3 tests/browser_anlage_gesperrt.py` und alle Browsertests. Bestehende Tests, die an der Anlage direkt bearbeiten, auf den Vorgang umstellen; im PR begründen (gewollte Verhaltensänderung). Commit.

### Task 1.4a: Jeder Vorgang hängt an einem Auftrag (interner Auftrag)

**Files:**
- Create: `web/js/internauftrag.js` (rein), `tests/internauftrag_test.mjs`
- Modify:
  - `web/js/einsatz.js` (`internNummer` und Anlegen dorthin verschieben, importieren);
  - `web/js/pruefung.js` und `web/js/ibn.js` (Start von Wartung, Inspektion, IBN, Anlagenänderung);
  - `web/js/vorortui.js`/`vorort.js` (Zeiten am Auftrag);
  - Material- und Notizerfassung am Vorgang (gleiche Ziele wie die Phasen eines Auftrags);
  - `web/js/auftrag.js` (Übersicht zeigt die Vorgänge des internen Auftrags).
- Test: `tests/browser_vorgang_auftrag.py`

**Interfaces:**
- Produces (rein):
  - `internNummer(datum: string, geraetBlock: number, vorhandene: string[]) → string`. Format und Zählweise unverändert aus `einsatz.js` (IA + JJ + KW + nnnn, Tausenderblock je Gerät).
  - `internerAuftrag(vorgang: { anlage, datum, titel, art }, nummer) → auftragDaten`: `{ anlage, nummer, intern: true, datum, titel: '<Art>: <Titel>', status }`.
- UI-seitig: `vorgangAuftragSichern(art: 'pruefung'|'einsatz', id) → auftragId`. Hat der Vorgang `auftrag`, wird dieser zurückgegeben; sonst wird ein interner Auftrag angelegt und `auftrag` am Vorgang gesetzt. Aufruf beim **Start** jedes Vorgangs und beim Fortsetzen eines alten Vorgangs ohne Auftrag.
- Nachträgliche Zuordnung zu einem echten Auftrag: Zeiten (`vo_*`), Material und Notizen des internen Auftrags gehen über, dieser bekommt `zusammengefuehrt: <id>` und ist ausgeblendet.

- [ ] **Step 1: Failing test** `tests/internauftrag_test.mjs`:
  - `internNummer('2026-12-16', 1, [])` beginnt mit `IA2651`, das Ergebnis ist gleich der bisherigen Funktion aus `einsatz.js` (Vergleich mit drei Datumswerten);
  - zweiter Aufruf mit der ersten Nummer in `vorhandene` → laufende Nummer +1;
  - `internerAuftrag({art:'wartung',titel:'Q4',…})` → `intern:true`, Titel „Wartung: Q4“.
- [ ] **Step 2: Run** `node tests/internauftrag_test.mjs`. Erwartet: FEHLER.
- [ ] **Step 3: Implement** Modul und `vorgangAuftragSichern`. `einsatz.js` nutzt das Modul (Verhalten unverändert, `tests/browser_*` der Einsätze bleiben grün). Start von Wartung, Inspektion, IBN und Anlagenänderung ruft `vorgangAuftragSichern`. Zeiten, Material und Notizen des Vorgangs landen im Auftrag wie bei den Phasen.
- [ ] **Step 4: Browser test:**
  - Wartung ohne Auftrag starten → am Vorgang „Auftrag IA… (intern)“; der Auftrag hat einen Zeiteintrag „läuft“ und steht nicht im Reiter „Aufträge“;
  - Material im Vorgang erfassen → erscheint im internen Auftrag;
  - IBN aus einem echten Auftrag starten → kein neuer interner Auftrag;
  - Wartung nachträglich einem echten Auftrag zuordnen → Zeiten dort, interner ausgeblendet.
- [ ] **Step 5: Run** alle Tests. Commit.

### Task 1.5: Teilnehmer frei stapeln (A1)

**Files:** Modify `web/js/blockschaltbild.js` (`stapeln`), `web/js/bsbeditor.js` (Zeilen 39–47). Test `tests/blockschaltbild_test.mjs`, `tests/browser_liste1312.py` (oder neu `browser_stapeln.py`)

**Interfaces:**
- Produces: `stapeln(L: Teilnehmer[], idx: number[] | number, b?: number) → Teilnehmer[]`. Mit zwei Zahlen wie bisher. Mit Liste: Alle gewählten (auch vorhandene Stapel, deren `stapel` aufgelöst wird) bilden einen Stapel an der Position des kleinsten Index; die übrigen behalten ihre Reihenfolge.

- [ ] **Step 1: Failing test:**
  - `stapeln(L10,[1,6,8])`: Länge 8, `[1].stapel` hat die Adressen von L10[1], L10[6], L10[8], `[2]` ist L10[2];
  - Stapel an 1 + Index 4 → Stapel mit drei Adressen;
  - `stapeln(L,2,3)` wie vorher.
- [ ] **Step 2: Run** `node tests/blockschaltbild_test.mjs`. Erwartet: FEHLER.
- [ ] **Step 3: Implement.** Ringliste: Hakenspalte links, „Ausgewählte stapeln“ (aktiv ab zwei Haken). Das bisherige „stapeln“ je Zeile entfällt; „trennen“ und der Vorschlag Melder + Signalgeber bleiben. Kein „Alle auswählen“.
- [ ] **Step 4: Browser test:** Haken an Position 2 und 7 → stapeln → Position 2 zeigt „+1“, `scrollY` unverändert ± 2 px.
- [ ] **Step 5: Run.** Commit.

### Task 1.6: Netzteil – Überbrückungszeit und Richtwert (A2)

**Files:** Modify `web/js/fach.js` (`stunden`), `web/js/anlage.js` (`NFELD`, Dialog), `web/js/ibnanlage.js`, `web/js/protokoll.js`/`dokument.js` (Kennzeichnung). Test `tests/fach_test.mjs` (vorhandene Tests von `stunden` suchen, sonst neu)

**Interfaces:**
- Produces: `stunden(n) → number | null` bleibt. Neu ist `ueberbrueckung(n) → { h: number|null, richtwert: boolean, grund?: 'alarmstrom fehlt' }`. Mit `n.richtwert === true` und fehlendem Alarmstrom: Alarmstrom = 2 × Ruhestrom.
- Kennzeichnung im Text: „Richtwert (Alarmstrom = 2 × Ruhestrom)“; ohne: „nicht berechenbar – Alarmstrom fehlt“.

- [ ] **Step 1: Failing test:**
  - mit Alarmstrom → `richtwert:false` und Wert wie `stunden`;
  - ohne Alarmstrom und ohne Richtwert → `{h:null, grund:'alarmstrom fehlt'}`;
  - mit `richtwert:true` → `h` = Berechnung mit 2 × Ruhestrom, `richtwert:true`.
- [ ] **Step 2: Run.** FEHLER.
- [ ] **Step 3: Implement.** Live-Anzeige im Dialog unter den Messwerten. Schalter in Schaltflächen-Optik „Alarmstrom fehlt: 2 × Ruhestrom ansetzen“ nur ohne Alarmstrom, Feld `richtwert`. Kennzeichnung an Netzteilliste, Prüfung, Protokollen und Plausibilitätshinweis (`fach.js` Z. 279).
- [ ] **Step 4: Run** Node + `browser_dialog_enter.py` (Netzteil-Dialog). Commit.

### Task 1.7: Zusatzinfo je Teilnehmer (A3)

**Files:** Modify `web/js/importe.js` (alle Teilnehmer-Parser), `lib/importe.py` (Inspire/NF), `web/js/blockschaltbild.js` (`titelText`), `web/js/bsbeditor.js` (Dialog, ⓘ). Test `tests/importe_test.mjs` bzw. vorhandene Import-Tests, `tests/blockschaltbild_test.mjs`

**Interfaces:**
- Produces:
  - Teilnehmer `{ …, info?: string (≤500), infoHand?: true }`; `info` besteht aus Zeilen „Bezeichnung: Wert“.
  - `infoZusammen(paare: [string, string][]) → string` (rein, in `blockschaltbild.js`): leere Werte weg, auf 500 Zeichen gekürzt.
  - Beim erneuten Import: `info` nur ersetzen, wenn `!infoHand`.

- [ ] **Step 1: Failing tests:**
  - Hekatron-Subscriber-Beispiel → Teilnehmer hat `info` mit „Betriebszeit:“;
  - `titelText` enthält `info`;
  - Neu-Einlesen über einen Teilnehmer mit `infoHand` → `info` unverändert.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 1.8: Ringe an der Anlage, Übernahme je Ring

**Files:**
- Create: `web/js/ringabgleich.js`, `tests/ringabgleich_test.mjs`
- Modify: `web/js/anlage.js` (Unterreiter „Ringe“ nach „Meldegruppen und Melder“, nur lesen), `web/js/ibnanlage.js` (`ringlisteBlock(c, quelle)`), `web/js/ibn.js` (Start: Ringe kopieren, Abschluss: `ringeUebernehmen`), `web/js/ringquelle.js` (Anlage liest `tn_*`, sonst `a.teilnehmer`)
- Test: `tests/browser_ringe_anlage.py`

**Interfaces:**
- Consumes: `tnFeld(z, r)` aus `blockschaltbild.js`, `sha256` aus `signatur.js` (im Aufrufer; das reine Modul bekommt Hashes übergeben).
- Produces (rein):
  - `ringeStart(anlage: object, hash: (L)=>string) → { felder: { [tn_Z_R]: L }, start: { [tnStart_Z_R]: string } }`;
  - `ringeUebernehmen(anlage, pruefung, hash) → { setzen: { [tn_Z_R]: L }, konflikte: [{ feld, anlage: L, vorgang: L }] }`. Nur Ringe, die im Vorgang anders sind als ihr Start: Ist der Hash der Anlage gleich `tnStart_*`, wird gesetzt, sonst entsteht ein Konflikt.
- `ringlisteBlock(c, quelle: { art: 'anlage'|'pruefung', id, nurLesen: boolean })`.

- [ ] **Step 1: Failing tests:**
  - Start kopiert zwei Ringe und zwei Hashes;
  - Ring 1 im Vorgang geändert, Anlage unverändert → `setzen` hat Ring 1, Ring 2 fehlt;
  - Review Focus 4: Ring 1 an der Anlage seit dem Start geändert → `konflikte[0].feld==='tn_1_1'`, `setzen` leer.
- [ ] **Step 2: Run** `node tests/ringabgleich_test.mjs`. FEHLER.
- [ ] **Step 3: Implement.** Die Konflikte zeigt der Abschluss als Dialog „Ringe: Vorgang und Anlage“ je Ring (Spalten Vorgang ↔ Anlage, Wahl je Ring). Die Anlage zeigt den Reiter Ringe schreibgeschützt; bei laufender IBN mit Hinweis und Sprung.
- [ ] **Step 4: Browser test:** IBN starten → Ring zeigt die Teilnehmer der Anlage → Reihenfolge ändern → abschließen → Anlage › Ringe zeigt die neue Reihenfolge.
- [ ] **Step 5: Run.** Commit.

### Task 1.9: Zentrale vollständig beim Anlegen über die IBN

**Files:** Modify `web/js/ibn.js` (Dialog neue Anlage, Z. 37/128), `web/js/geraete.js` (Typauswahl `kat:'zentrale'`), Abschluss-Checkliste der IBN. Test `tests/browser_ibn_zentrale.py`

**Interfaces:**
- Produces: Gerät `{ kat:'zentrale', marke, typ, artnr?, vds?, bestandteil?: false }` in `geraeteliste` bzw. im IBN-Entwurf. Bestandteile: `{ kat:'zentrale', bestandteil:true, bez, typ, anzahl }`.
- Abschlusspunkt: „Zentralenbestandteile und Akku der Zentrale erfasst“. Nur Hinweis, der Abschluss bleibt möglich.

- [ ] **Step 1: Browser test (rot):**
  - neue Anlage ohne Zentralentyp → „Speichern“ deaktiviert, Feldhinweis;
  - Hersteller Hekatron → Typliste nur Hekatron-Zentralen → Wahl → Geräteverzeichnis enthält die Zentrale mit VdS-Nr.;
  - „＋ Bestandteil“ legt eine zweite Zeile an (kein Komma-Feld).
- [ ] **Step 2–4:** Implement, run, commit.

### Task 1.10: Geräteverzeichnis gegliedert

**Files:** Modify `web/js/geraete.js` (`geraeteverzeichnis`), `web/js/dokument.js` (Z. 60). Test `tests/geraete_test.mjs`

**Interfaces:**
- Produces:
  - `ABSCHNITTE = ['zentrale','fwp','netzteil','melder','sonder','modul','signalgeber']`.
  - `geraeteverzeichnis(…)` liefert die Zeilen in dieser Reihenfolge. Zwischen zwei nicht leeren Abschnitten steht genau eine Zeile `['','','','','']`, keine Leerzeile am Anfang oder Ende.
  - Melder aus Meldegruppen: Abschnitt `melder`. Meldertypen LKM, ASM, FLM, RAS u. ä. (`sonderTyp(t)`): Abschnitt `sonder`, wenn kein Katalogeintrag `kat` vorgibt.

- [ ] **Step 1: Failing test:**
  - Eingabe mit Zentrale, 2 Netzteilen, 30 Meldern, 1 LKM, 0 Modulen, 4 Signalgebern → Reihenfolge der `kat` stimmt;
  - Leerzeilen-Indizes genau zwischen den Abschnitten;
  - ohne Netzteile keine doppelte Leerzeile.
- [ ] **Step 2–4:** Implement, run (auch Word-/PDF-Export im vorhandenen Browsertest des Geräteverzeichnisses), commit.

### Task 1.11: Korrekturliste des Anlagenimports im Raster (G1)

**Files:** Modify `web/js/importansicht.js`, `web/app.css`. Test `tests/browser_kundenimport.py` (Layout-Prüfung über `layout_pruefer`)

- [ ] **Step 1: Test (rot):**
  - Spalten Zeile · Feld · Bisher · Import · Wahl · Aktion haben in allen Blöcken dieselbe linke Kante (± 1 px);
  - bei 390 px Karten ohne Überlappung (`layout_pruefer.ueberlappung`).
- [ ] **Step 2–4:** CSS-Grid mit festen Spalten (`grid-template-columns` je Spalte fest bzw. `minmax`), run, commit.

### Task 1.12: Kunde bleibt nach „Zusammenführen“ stehen (G2)

**REQUIRED SUB-SKILL:** `superpowers:systematic-debugging`.

**Files:** Modify `web/js/kundenimport.js` (`kiZusammen`, Z. 128–133), `web/js/kundenplan.js` (`aehnlichePaare`/Planen), ggf. `web/js/klaerung.js`. Test `tests/kundenplan_test.mjs`

- [ ] **Step 1: Reproduzieren.** Mit den Testlisten (`tests/testlisten_erzeugen.py`) Fälle bauen:
  - (a) Bestandskunde „Müller GmbH“ + Importname „Mueller GmbH“;
  - (b) drei Namen in einer Gruppe.

  Nach `zusammen` neu planen und prüfen, ob `plan.aehnlich` leer ist. Ursache im PR benennen.
- [ ] **Step 2: Failing test** mit (a) und (b): Nach `KI.opt.zusammen = [{ namen, ziel }]` und neuem Planen gilt `plan.aehnlich.length === 0`. Bei (a) mit Ziel = Importname wird der Bestandskunde beim Import mit dem Ziel zusammengeführt (Plan enthält die Operation `zusammenfuehrenKunden`).
- [ ] **Step 3: Fix.** Paare, deren beide Namen schon in einer `zusammen`-Gruppe stehen, werden in `aehnlichePaare` übersprungen. Ein Bestandsname in der Gruppe wird Ziel oder Quelle des Zusammenführens.
- [ ] **Step 4: Run** `node tests/kundenplan_test.mjs` und `python3 tests/browser_kundenimport.py`. Commit.

### Task 1.13: Kundenwechsel am Objekt (G3)

**Files:** Modify `web/js/kundenplan.js`, `web/js/importaenderungen.js`, `web/js/klaerung.js`, `web/js/klaerungsansicht.js`. Test `tests/kundenplan_test.mjs`

**Interfaces:**
- Produces:
  - Plan-Status `kundenwechsel` (eindeutig) mit Operation `{ op:'kundenwechsel', anlage, objekt, alt, neu }`;
  - Klärungsart `'kundenwechsel?'` mit den Wahlen `'wechsel' | 'neueAnlage' | 'spaeter'`.
  - Eindeutig heißt: gleiche Objektanschrift (normalisiert) + gleicher Anlagentyp + genau eine solche Anlage am Objekt + Anlagennummer gleich oder leer.

- [ ] **Step 1: Failing tests:**
  - Liste 1 → Liste 2 mit anderem Kunden, gleicher Objektanschrift und Anlagentyp → keine Kündigung, keine neue Anlage, `anlage.kunde === neu`, alter Kunde bleibt am Objekt ohne Vertrag;
  - zwei BMA am Objekt → Klärungsfall `kundenwechsel?`.
- [ ] **Step 2–4:** Implement (Ausführung über die vorhandenen Stammdaten-Operationen am Objekt mit Kundenrolle), run, commit.

### Task 1.14: Klärungsfälle gesammelt setzen (G4)

**Files:** Modify `web/js/klaerungsansicht.js`, `web/js/klaerung.js`. Test `tests/klaerung_test.mjs` (oder vorhandener), Browser `tests/browser_kundenimport.py`

**Interfaces:**
- Produces: `alleSetzen(faelle, wahl: 'vorhanden'|'importiert') → { faelle, eigeneBleiben: number }`. Rein. Felder mit `eigen` bleiben unverändert.

- [ ] **Step 1: Failing test:** drei Fälle, einer mit eigenem Wert → `importiert` → zwei Felder umgestellt, `eigeneBleiben === 1`.
- [ ] **Step 2–4:** Zwei Schaltflächen über der Liste, die nur sichtbare (gefilterte) Fälle setzen; Anzeige „gemischt“. Run, commit.

### Task 1.14a: Fahrzone aus dem Objekt, im Auftrag überschreibbar

**Files:** Modify `web/js/buchung.js` (`fahrzoneFuer`), `web/js/auftragsbuch.js` (Z. 76, 80–82, 109–113), `web/js/auftrag.js` (Übersicht), `web/js/anlage.js` (`auftragDialog`), `web/js/aufmass.js` (nutzt die neue Reihenfolge über `mitZone`). Test `tests/buchung_test.mjs`, `tests/browser_fahrzone.py`

**Interfaces:**
- Produces:
  - `fahrzoneFuer({ zeile?, auftrag?, objekt?, zeileObjekt?, kunde? }) → string`. Reihenfolge: `zeile.zone` → `auftrag.zone` → `zeileObjekt.zone` (Objekt der Anlage der Zeile) → `objekt.zone` (Objekt der ersten Anlage des Auftrags) → `kunde.fz` → `''`.
  - `fahrzoneQuelle(…) → 'zeile'|'auftrag'|'objekt'|'kunde'|''` für die Anzeige „(aus Objekt)“.
  - UI-Hilfe `objektVonAuftrag(au)` in `auftragsbuch.js`: über `F.objektVon(hol(erste Anlage))`.

- [ ] **Step 1: Failing tests** (Node):
  - `fahrzoneFuer({objekt:{zone:'3'},kunde:{fz:'1'}})==='3'`;
  - mit `auftrag:{zone:'4'}` → `'4'`;
  - ohne Objektzone → `'1'`;
  - `zeileObjekt:{zone:'5'}` → `'5'`;
  - `fahrzoneQuelle` jeweils passend.
- [ ] **Step 2: Run** `node tests/buchung_test.mjs`. Erwartet: FEHLER.
- [ ] **Step 3: Implement.** Feld „Fahrzone“ im Auftragsdialog und in der Übersicht: Platzhalter „aus Objekt: <z>“, „↺ aus Objekt“ leert `au.zone`. Hinweis bei Objekten mit verschiedenen Zonen. Beim Speichern einer Stundenzeile die Zone nur speichern, wenn sie von `fahrzoneFuer` ohne Zeile abweicht (bisherige Regel, Z. 113).
- [ ] **Step 4: Browser test:** Objekt Zone 3 → Auftrag zeigt „3 (aus Objekt)“ → auf 4 setzen → „＋ Stunden“ vorbelegt 4 → „↺ aus Objekt“ → 3; das Aufmaß zählt „Anfahrt Zone 3“.
- [ ] **Step 5: Run.** Commit.

### Task 1.15: Abschluss Schritt 1

- [ ] `bash tests/alle.sh --browser` grün, Ausgabe gelesen.
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`, Lastenheft am PC markieren (Anlage nur über Vorgang, interner Auftrag je Vorgang, A1–A3, G1–G4, Ringe, Zentrale, Geräteverzeichnis, globale Regeln).
- [ ] PR nach `main` mit Testcheckliste.

---

## Schritt 1b – Nur noch die Auftragsansicht (`feature/auftrag-einheitlich`, nach Schritt 1)

### Task 1b.1: Phasen ohne Bericht/Zeiten/Material/Aufgaben, Errichtung entfällt (rein)

**Files:** Modify `web/js/phasen.js`, `web/js/fach.js` (`EINSATZ_TAET`, Auswahl der Einsatzarten). Test `tests/phasen_test.mjs` (vorhanden oder neu)

**Interfaces:**
- Produces:
  - `AUFTRAG_ABSCHNITTE = ['uebersicht','bericht','zeiten','material','aufgaben']`;
  - `ABSCHNITTE[art]` ohne `bericht|zeiten|material|aufgaben`. Ausnahme: `bericht` bleibt bei `abnahme` und `uebergabe`, wenn er in `dokument.js` ins Protokoll geht; prüfen und im Test festhalten;
  - `PHASENARTEN_NEU` = `PHASENARTEN` ohne `errichtung`, plus `aenderung: 'Anlagenänderung'`;
  - `PHASENARTEN` behält `errichtung` mit Anzeige „Errichtung (alt)“;
  - `abschnittZiel(art, abschnitt)` leitet `bericht|zeiten|material|aufgaben` einer Phase auf den Auftrag um: `{ ebene: 'auftrag', abschnitt, phase }`.

- [ ] **Step 1: Failing tests:**
  - `ABSCHNITTE.ibn` enthält weder `zeiten` noch `material`;
  - `'errichtung' in PHASENARTEN_NEU === false`;
  - `abschnittZiel('stoerung','zeiten')` → `{ebene:'auftrag',abschnitt:'zeiten',phase:true}`.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 1b.2: Sammeln der Einträge am Auftrag (rein)

**Files:** Create `web/js/auftragsammlung.js`, `tests/auftragsammlung_test.mjs`

**Interfaces:**
- Produces:
  - `sammeln(auftrag, phasen: Vorgang[], art: 'bericht'|'zeiten'|'material'|'aufgaben') → [{ quelle: 'auftrag'|phaseId, phaseName, eintrag }]`. Quellen:
    - Felder `be_/ze_/ma_/af_<id>` am Auftrag;
    - die bisherigen Felder der Phasen (Zeiten `vo_*`, Stunden, Material, Aufgaben, Berichtstext; vorhandene Namen in `vorort.js`, `phasenteile.js` ermitteln);
    - eine Errichtungsphase als „Errichtung (alt)“.
  - `filtern(liste, phaseId|null) → liste`;
  - `summe(liste, 'zeiten'|'material')`.

- [ ] **Step 1: Failing tests:**
  - Auftrag mit IBN (2 Zeiteinträge) + Störung (1) + 1 Eintrag am Auftrag → 4 Zeilen, je richtige Phase;
  - Filter IBN → 2;
  - Errichtungsphase → `phaseName === 'Errichtung (alt)'`;
  - Bericht chronologisch.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 1b.3: Auftragsansicht mit Abschnitten Bericht, Zeiten, Material, Aufgaben

**Files:** Modify `web/js/auftrag.js` (Reiterleiste, Seiten), `web/js/phasenteile.js` (`TEILE` für bericht/zeiten/material/aufgaben auf Auftragsebene mit Phasenspalte, Filter und Phasenwahl beim Erfassen), `web/js/vorortui.js` (Pausieren schreibt mit Phase). Test `tests/browser_auftrag_einheitlich.py`

**Interfaces:**
- Consumes: 1b.1, 1b.2.
- Reiter: Übersicht · Bericht · Zeiten · Material · Aufgaben · <Phasen> · Dokumente · Pläne, Rest unter „Mehr“. `#/auftrag/<id>/gesamt` leitet auf `/zeiten` um.

- [ ] **Step 1: Browser test (rot):**
  - IBN pausieren → Auftrag › Zeiten zeigt den Eintrag mit Phase „Inbetriebnahme“;
  - Material in der Phase Störung erfassen → Auftrag › Material, Spalte Phase „Störungseinsatz“, Filter Störung zeigt nur diesen;
  - neuer Berichtseintrag ohne Phase → steht am Auftrag;
  - im Phasenreiter gibt es keinen Abschnitt „Zeiten“.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 1b.4: Folge-Vorgänge als Phasen desselben Auftrags, alle Links in die Auftragsansicht

**Files:** Modify `web/js/app.js` (Routen `#/einsatz`, `#/ibn`, `#/pruefung` → `location.replace('#/auftrag/<au>/phase-<id>')`), `web/js/meinbereich.js`, `web/js/termine.js`/Kalender, `web/js/anlage.js` (Listen der Vorgänge/Prüfungen), Mängel, Suche, `dokumenteditor.js` (`?zurueck=`), Menü „Vorgänge“ (Liste der Aufträge, Phasen aufklappbar), Stellen, die aus einem Vorgang neue Vorgänge anlegen (IBN › Unterweisung/Übergabe, Abnahme …). Test `tests/browser_auftrag_einheitlich.py`; bestehende Browsertests mit alten Adressen anpassen (im PR begründen)

**Interfaces:**
- Produces:
  - `vorgangLink(vorgang) → string`: `#/auftrag/<auftrag>/phase-<id>`; ohne Auftrag `#/auftrag/-/phase-<id>` (Rahmen „Vorgang ohne Auftrag“, nur lesen bis zum Fortsetzen);
  - `folgePhaseAnlegen(auftragId, art, vorlage) → vorgangId`: setzt `auftrag` der neuen Phase.

- [ ] **Step 1: Browser test (rot):**
  - `#/ibn/<id>` öffnen → URL ist `#/auftrag/<au>/phase-<id>`;
  - in der IBN „Unterweisung anlegen“ → Phase im selben Auftrag, kein neuer Auftrag;
  - Mein Bereich, Kalendertermin und Anlage › Prüfungen verlinken auf `#/auftrag/…`;
  - Wartung von 1.14 ohne Auftrag öffnen → Rahmen „Vorgang ohne Auftrag“, Datenbank unverändert (Anzahl Datensätze und Änderungszeit vorher = nachher);
  - neuer Einsatz: Art „Errichtung“ nicht wählbar.
- [ ] **Step 2–4:** Implement, run alle Browsertests, commit.

### Task 1b.5: Abschluss Schritt 1b

- [ ] Wie Task 1.15. Im Lastenheft am PC die Punkte vom 16.12. (Auftrag als Gesamtübersicht, Errichtung entfällt, nur Auftragsansicht) markieren.

---

## Schritt 2 – Prüfungen und Dokumente (`feature/dokumente-unterschrift`)

### Task 2.1: Prüfergebnis als Combobox (C2)

**Files:**
- Create: `web/js/pruefergebnis.js`, `tests/pruefergebnis_test.mjs`
- Modify: `web/js/kern.js` (`combobox`), `web/js/vorgaben.js`/`einstellungen.js` (Liste „Prüfergebnisse“), Melder-Ergebnis-Menü (`meldermatrix.js`/`pruefung.js`), Steuergruppen-Ergebnis, Prüfpunkte mit Ergebnisspalte, Abschlussabfrage in `pruefung.js`

**Interfaces:**
- Produces (rein):
  - `ERGEBNISSE_VORGABE = [{t:'i. O.',k:'ok'},{t:'n. i. O.',k:'mangel'},{t:'Defekt',k:'mangel'},{t:'Verschmutzt',k:'mangel'},{t:'Nicht zugänglich',k:'nicht geprueft'},{t:'Prüfen nicht möglich',k:'nicht geprueft'},{t:'Ausgetauscht',k:'ok'},{t:'Nicht vorhanden',k:'entfaellt'}]`;
  - `normErgebnis(s) → string`: klein, ohne Leerzeichen und Punkte;
  - `vorschlaege(text, liste) → liste[]`: Teiltreffer auf `normErgebnis`;
  - `kategorie(text, liste) → 'ok'|'mangel'|'nicht geprueft'|'entfaellt'|'sonstiges'`.
- `combobox(name, werte: string[], wert, { id? }) → html` in `kern.js`. Pfeiltasten, Enter wählt den Vorschlag bei offener Liste (stoppt das Ereignis, Dialog-OK wird nicht ausgelöst). Freitext wird übernommen.

- [ ] **Step 1: Failing tests:**
  - `kategorie('i.o.')`, `kategorie(' I.O. ')` und `kategorie('io')` → `'ok'` (Review Focus 3);
  - `kategorie('Kabel lose')` → `'sonstiges'`;
  - `vorschlaege('ver')` → [Verschmutzt].
- [ ] **Step 2: Run.** FEHLER.
- [ ] **Step 3: Implement** Modul, Combobox und die Einstellungsliste (bearbeitbar, mit Kategorie je Eintrag). Einsatz an den Stellen laut Spec 2.2; ✔/✘-Prüfpunkte bekommen „⋯ anderes Ergebnis“. Die Abschlussabfrage behandelt „sonstiges“ wie eine Auffälligkeit (Mangel/Bemerkung/in Ordnung). Die Bemerkung bleibt eigenes Feld.
- [ ] **Step 4: Browser test** `tests/browser_pruefergebnis.py`:
  - Combobox im Melder-Menü: „ver“ + Enter → „Verschmutzt“, Dialog bleibt offen;
  - Freitext → beim Abschluss abgefragt.
- [ ] **Step 5: Run.** Commit.

### Task 2.2: Melderprüfung – Reihenfolge ohne Ereignisspeicher (C1)

**Files:** Modify `web/js/pruefung.js` (Z. 422 ff.), `web/js/meldermatrix.js`. Test `tests/ereignisabgleich_test.mjs` (neu, falls die Logik noch nicht rein ist: in `web/js/reihenfolge.js` herauslösen)

**Interfaces:**
- Produces:
  - `reihenfolgeAbgleich(klickfolge: [{mg,nr}], ereignisse: [{mg,nr,ts}]) → [{ mg, nr, klick: number, ereignis: number|null, stand: 'bestaetigt'|'abweichend'|'offen' }]`. Je Melder zählt die erste Auslösung.
  - Feld `rb_<mg>_<nr> = { ts, von, quelle: 'hand'|'ereignis' }`.

- [ ] **Step 1: Failing test:**
  - Klickfolge A, B, C; Ereignisse B, A, A, C → A `abweichend` (Klick 1 / Ereignis 2), B `abweichend`, C `bestaetigt`;
  - zweite Auslösung von A wird ignoriert;
  - kein Ergebnis setzt einen Mangel.
- [ ] **Step 2–3:** Implement. Nummer der Klickfolge immer am Melder; „✔ Reihenfolge bestätigt“ je Melder (Menü bzw. Spalte), „Alle bis hier bestätigen“; Markierung „⚠ Reihenfolge abweichend (Klick n / Ereignis m)“. Die Zusammenfassung nennt bestätigt, abweichend und offen.
- [ ] **Step 4: Browser test:** ohne Import zwei Melder bestätigen → Zusammenfassung „2 bestätigt“. Commit.

### Task 2.3: Siegel und zweistufige Unterschrift (rein)

**Files:** Modify `web/js/signatur.js`. Test `tests/signatur_test.mjs`

**Interfaces:**
- Consumes: `dokHash`, `signaturBinden`.
- Produces:
  - `siegeln(inhalt, von, ts) → { h, ts, von }`;
  - `unterschriftGueltig(us, siegel, inhalt) → boolean`: Hash der Unterschrift passt zu `siegel.h` und `dokHash(inhalt) === siegel.h`;
  - `dokStand(d) → 'entwurf'|'versiegelt'|'teilweise'|'vollstaendig'|'ungueltig'`. `d.rollen` ist die Liste der vorgesehenen Rollen, Unterschriften stehen in `d['us_'+rolle]`.

- [ ] **Step 1: Failing tests:**
  - versiegeln, Errichter unterschreibt → `teilweise`, gültig;
  - Betreiber auf demselben Siegel → `vollstaendig`;
  - Inhalt ändern → beide `unterschriftGueltig === false`, `dokStand === 'ungueltig'` (Review Focus 1);
  - Unterschrift aus einem anderen Siegel → ungültig.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 2.4: Server – Dokument-Rechte und Unterschriftsfelder

**Files:** Modify `server.py` (Rechte, `zusammenfuehren` für Datenart `dokument`), `web/js/einstellungen.js` (Abschnitt „Dokumente“ in der Rechteverwaltung), `web/js/fach.js` (`darf`). Create `tests/server_test_dokumente.py` (in `tests/alle.sh` eintragen)

**Interfaces:**
- Produces: Rechte-Schlüssel `dok_ansehen`, `dok_bearbeiten`, `dok_unterschreiben`, `dok_kunde`, `dok_siegel`, `dok_loeschen`, mit Vorgaben je Rolle laut Spec 2.6.7. Der Ersteller eines Dokuments hat `dok_siegel` für sein Dokument.
- Server-Regeln:
  - Änderung an `bloecke`/`kopf`/`titel` eines Dokuments mit `siegel` ohne `dok_siegel` → 403;
  - `us_<rolle>` wird nur angenommen, wenn der Hash zu `siegel.h` passt (gleiche Berechnung wie `signatur.js`, in Python);
  - `siegel` entfernen nur mit `dok_siegel`;
  - Löschen nur mit `dok_loeschen`.

- [ ] **Step 1: Failing tests:**
  - Techniker ändert ein versiegeltes Dokument → 403;
  - Projektleiter → ok;
  - zwei Geräte senden offline `us_errichter` und `us_betreiber` → beide gespeichert;
  - `us_betreiber` mit falschem Hash → abgelehnt;
  - Gerät A ändert den Inhalt (Projektleiter, Siegel entfernt), Gerät B sendet danach `us_betreiber` zum alten Siegel → abgelehnt (Review Focus 1).
- [ ] **Step 2–4:** Implement (Hash in Python identisch zu `sha256`/`stabil` aus `signatur.js`; gemeinsamer Testvektor in beiden Tests), run, commit.

### Task 2.5: Editor-Kopf, Fertigstellen, Nachholen, PDF ersetzen (D1, E)

**Files:** Modify `web/js/dokumenteditor.js` (Z. 144–236), `web/js/bsbeditor.js`, `web/js/planeditor.js` (Kopf), `web/js/dokstand.js`, `web/app.css`. Test `tests/browser_dokument_siegel.py`

**Interfaces:**
- Consumes: Task 2.3, 2.4.
- Produces:
  - `PROTOKOLL_ARTEN = ['ibnprotokoll','schallmessung','uebergabe','unterweisung','abnahme','maengelbericht','pruefprotokoll']` sowie `frei` mit Unterschriftsblock;
  - `fertigstellen(d, { auto?: boolean })`. Bei Protokollen versiegelt es und fragt nach Unterschrift; mit `auto` (Auftragsabschluss) nur versiegeln.
  - `pdfErneuern(d)`: ersetzt die abgelegte PDF-Datei desselben Dokuments und schreibt `verlauf`.

- [ ] **Step 1: Browser test (rot):**
  - Kopf in einer Zeile: Zurück · Titel · Stand · Stammdaten · Vorschau · Fertigstellen · ⋯ (Reihenfolge der `data-a`);
  - IBN-Protokoll fertigstellen → Unterschriftsdialog;
  - Errichter unterschreibt → Zeile „Betreiber ○ ausstehend [nachholen]“;
  - nachholen → PDF an der Anlage genau einmal vorhanden, Zeit neuer;
  - Meldegruppenverzeichnis fertigstellen → keine Unterschriftsfrage.
- [ ] **Step 2: Implement.** Änderung an einem versiegelten Dokument: Gefahr-Dialog mit „Revision anlegen“ (`neuerStand`, alte Fassung mit Unterschriften unter „Frühere Fassungen“), „Ändern, Unterschriften werden ungültig“, Abbrechen. Ungültige Unterschriften rot mit „ungültig – Dokument geändert“. Unterschrifts-SVG mit `user-select:none; pointer-events:none`, kein `<img>`.
- [ ] **Step 3: Browser test:** Inhalt ändern nach Unterschrift → „Revision anlegen“ → R02 Entwurf, R01 mit Unterschriften unter „Frühere Fassungen“.
- [ ] **Step 4: Run.** Commit.

### Task 2.6: Unterschrift am Handy im Querformat

**Files:** Modify das Modul mit dem Unterschriftsdialog (Suche `signaturBinden(` bzw. Zeichenfläche in `dokumenteditor.js`/`pruefung.js`), `web/app.css`. Test `tests/browser_unterschrift_quer.py`. **`pruefbuch-android`:** eigener Branch `feature/unterschrift-querformat` – Activity erlaubt Drehung während der Unterschrift (`requestedOrientation` über die vorhandene JS-Bridge oder `fullSensor`); PR dort mit Verweis auf diesen PR.

**Interfaces:**
- Produces: `unterschriftDialog({ rolle, name }) → Promise<striche|null>`. Am Handy (`matchMedia('(max-width: 700px)')`): Vollbild + `screen.orientation.lock('landscape')`. Schlägt das fehl, wird die Fläche um 90° gedreht dargestellt und die Striche werden zurückgerechnet. Hinweis „Handy quer halten“. Beim Schließen wird die Ausrichtung freigegeben.
- `drehePunkt([x,y], gedreht: boolean) → [x,y]` (rein, in `signatur.js`): bei gedrehter Darstellung `[y, 1-x]`.

- [ ] **Step 1: Failing tests:**
  - Node `drehePunkt([0.2,0.7],true)` → `[0.7,0.8]`;
  - Browser 390 × 844: Die Zeichenfläche belegt ≥ 90 % der langen Seite;
  - ein gezeichneter Strich von links nach rechts der gedrehten Fläche wird als Strich von links nach rechts gespeichert.
- [ ] **Step 2–4:** Implement, run, commit. Android-PR bauen lassen (GitHub Actions), APK nicht veröffentlichen.

### Task 2.7: Abschluss der IBN ohne gesondertes Protokoll, Checkliste oben

**Files:** Modify `web/js/ibn.js` (Z. 82, 381, 422, 431, 440), `web/js/protokoll.js` (`ibnHtml` nur noch für alte `p.protokoll`), `web/js/dokument.js` (Z. 66 Checkliste entfernen), `web/js/dokstand.js`, Synchronisation von Dokumenten (Zweitfassung → R02). Test `tests/browser_ibn_abschluss.py`, `tests/dokstand_test.mjs`

**Interfaces:**
- Produces:
  - `ibnProtokollVon(pid) → dokument|null`;
  - `zweiteFassung(dokA, dokB) → { haupt, frueher }` (rein, in `dokstand.js`): Gleiche `art` + `pruefung`, beide unabhängig angelegt → das spätere (`zeit`) wird R(n+1) mit dem früheren als `revisionen`-Eintrag.

- [ ] **Step 1: Failing tests:**
  - Node `zweiteFassung` → das spätere hat `rev = 2`, `revisionen[0]` ist das frühere mit seinen Unterschriften;
  - Browser: IBN ohne Protokoll abschließen → Dialog „Inbetriebnahmeprotokoll jetzt anfertigen?“, [Später] → abgeschlossen, kein `p.protokoll`;
  - IBN mit fertigem Protokoll → kein Dialog, Abschlussseite verlinkt das Dokument;
  - Protokoll ohne Abschnitt „Abnahme und Aufschaltung“; Karte „Abnahme & Aufschaltung – n von m erledigt“ oben auf der IBN-Übersicht abhakbar.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 2.8: Wartungsprotokoll als Dokument

**Files:** Modify `web/js/pruefung.js` (Z. 553, 573, Abschluss, Storno/Revision), `web/js/dokument.js` (Art `pruefprotokoll`, Blöcke aus den Daten von `pruefungHtml`), `server.py` (`storno_pruefen`/`revision_regeln`: neuer Stand des Dokuments statt `p.protokoll`). Test `tests/server_test_dokumente.py`, `tests/browser_wartung_dokument.py`

**Interfaces:**
- Produces: `ARTEN.pruefprotokoll = 'Prüf- und Wartungsprotokoll'`, Dokument `{ art:'pruefprotokoll', pruefung: p.id, rollen: ['Prüfer','Betreiber'] }`. `p.unterschriften` alter Prüfungen werden gelesen.

- [ ] **Step 1: Failing tests:**
  - Wartung abschließen → Dokument `pruefprotokoll` versiegelt, Unterschriftsfrage, PDF an der Anlage, `p.protokoll` nicht gesetzt;
  - Revision der Prüfung → Dokument R02;
  - alte Prüfung mit `p.protokoll` → Anzeige wie bisher.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 2.9: Stammdaten im Dokument (D2)

**Files:** Modify `web/js/dokumenteditor.js` (`kopfVon`, Popup), `web/js/bsbeditor.js` (Schriftfeld), `web/js/anlage.js` (Lesen von `kv_*`). Test `tests/browser_dokument_stammdaten.py`, Node `tests/dokkopf_test.mjs` (reine Hilfen in `dokumenteditor.js` herauslösen nach `web/js/dokkopf.js`)

**Interfaces:**
- Produces:
  - `kopfFelder(kopf) → [{ feld, titel, ziel: 'kunde'|'objekt'|'anlage'|'dokument' }]`: nur Felder, die im Dokument vorkommen;
  - `kopfAenderung(kopf, werte, wahl: { [feld]: 'hier'|'stamm' }) → { kopf, stamm: { kunde?, objekt?, anlage? } }`;
  - Merker `kv_<id> = { feld, wert, ts, von }` an der Anlage.
  - Anlagenfelder mit „stamm“ gehen nur in den Entwurf des Vorgangs (`el_*`/Prüfung), ohne Vorgang gesperrt (Task 1.4).

- [ ] **Step 1: Failing tests:**
  - Node: `kopfAenderung` mit „hier“ ändert nur `kopf`; mit „stamm“ auf Kunde → `stamm.kunde`;
  - Browser: Popup nur mit Feldern des Dokuments; gemerkter Wert beim nächsten Öffnen wählbar; Änderung an versiegeltem Dokument → Dialog aus Task 2.5.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 2.10: Verzeichnisse – Angaben oben, Zeilen verschieben und sortieren (D3/D4)

**Files:** Modify `web/js/dokumenteditor.js`, `web/js/dokument.js`, `web/app.css`. Test `tests/dokument_test.mjs` (Sortierung rein), `tests/browser_verzeichnis.py`

**Interfaces:**
- Produces:
  - `zeilenSortieren(zeilen, spalte, richtung: 1|-1|0, original) → zeilen` (rein): Zahlen numerisch, Text mit `localeCompare('de')`, Leerzeilen bleiben Abschnittstrenner (werden nicht mitsortiert, Sortierung je Abschnitt);
  - `zeileVerschieben(zeilen, von, nach) → zeilen`.

- [ ] **Step 1: Failing tests:**
  - Node: MG „10“ nach „9“;
  - Sortierung lässt Leerzeilen an ihrer Stelle;
  - Verschieben 3 → 1;
  - Browser 1280 px: Meldegruppenverzeichnis ohne waagerechte Rollleiste;
  - Ziehen einer Zeile → Reihenfolge in Vorschau und PDF gleich;
  - am Handy langer Druck 400 ms.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 2.11: Abschluss Schritt 2

- [ ] Wie Task 1.15 (C1, C2, D1–D4, E). PR im App-Repository verlinken.

---

## Schritt 3 – Steuergruppen und Steuermatrix

### Task 3.0: Paket P2 (`feature/steuergruppen-abgleich`)

- [ ] Tasks P2.1–P2.5 aus `2026-12-15-offene-punkte-lager-plan.md` ausführen, **mit einer Änderung:** P2.4 („Vorschlag auch in Anlagentechnik“) läuft wegen Task 1.4 im Vorgang „Anlagenänderung“. Der Vorschlag `sgv` liegt dort an der Prüfung wie in der IBN. Den Browsertest von P2.4 entsprechend anlegen.

### Task 3.1: Steuermatrix – reine Logik (`feature/steuermatrix`)

**Files:** Create `web/js/steuermatrix.js`, `tests/steuermatrix_test.mjs`

**Interfaces:**
- Consumes: `steuerId` (P1.6), Steuergruppen `a.steuer`/`el_steuer_*`.
- Produces:
  - Zuordnung `{ id, steuer: string[], art: 'mg'|'bereich'|'alarmbereich'|'eingang'|'extern'|'stoerung'|'ue'|'taste'|'tagnacht'|'verzoegerung', mg: number[], bereiche: [{von,bis}], refs: string[], frei: [{nr,text}], bedingung: 'jeder'|'2m'|'2g', verz?: number, bem? }` in Feld `sm_<id>` bzw. `el_sm_<id>`;
  - `mgAusdehnen(z) → number[]`;
  - `spaltenText(nums) → string` (`[4,5,6,7,12]` → `'4–7, 12'`);
  - `kurzfassung(steuerId, zuordnungen) → string` (z. B. „MG 4–9, 12 (2M) · ÜE“);
  - `matrix(steuer, zuordnungen, mgListe) → { zeilen, spalten, zellen: { [steuerId]: { [spalte]: '●'|'2M'|'2G' } } }`;
  - `simulieren(zuordnungen, ausgeloest: { mg: {[mg]: melderAnzahl}, refs: string[] }) → steuerId[]` (2M ab zwei Meldern in einer Gruppe des Auslösers, 2G ab zwei Gruppen);
  - `ausAlterMatrix(a.matrix, a.steuer) → Zuordnung[]` (Bedingung `jeder`; ODER 1:1; andere `bed` als `bem`).

- [ ] **Step 1: Failing tests:**
  - Bereich {101–103} + MG 5 → [5, 101, 102, 103];
  - `spaltenText`;
  - `simulieren` mit 2M und einem Melder → leer, mit zwei → Gruppe;
  - zwei Geräte legen je ein `sm_` an → beide in `matrix`;
  - `ausAlterMatrix` liefert für jede angekreuzte Zelle eine Zuordnung;
  - freie Auslöser `{nr:'500',text:'Amok'}` und später `aus_extern_500` → gleiche Spalte.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 3.2: Steuermatrix – Oberfläche, Simulation, Dokument

**Files:** Modify `web/js/anlage.js` (Reiter Steuermatrix, Z. 608–660 ersetzen), `web/js/ibnanlage.js` (Bearbeiten im Vorgang, `el_sm_*`, Übernahme in `listenUebernahme`), `web/js/dokument.js` (Art `steuermatrix` aus `sm_*`), `web/app.css`. Test `tests/browser_steuermatrix.py`

- [ ] **Step 1: Browser test (rot):**
  - im Vorgang „＋ Zuordnung“ → zwei Steuerungen wählen → Art Meldegruppe → „＋ Bereich“ 101–115, „＋ Meldegruppe“ 5 (zwei getrennte Felder, kein Komma-Feld) → 2-Melder → Übernehmen;
  - Ansicht Matrix zeigt „2M“ in beiden Zeilen unter den Spalten 5 und 101–115;
  - Simulieren: MG 5 mit einem Melder → nichts hervorgehoben, zwei Melder → beide hervorgehoben;
  - an der Anlage nach Abschluss nur Ansicht + Simulation;
  - Dokument Steuermatrix enthält beide Zeilen mit „Auslösung durch“;
  - Anlage mit `a.matrix` und ohne `sm_*` → graue Zuordnungen „aus alter Matrix“ + „übernehmen“.
- [ ] **Step 2: Implement.** Optik wie Melder-Matrix: fester Kopf, Laufleiste, 5er-Linien. Zellklick öffnet die Zuordnung.
- [ ] **Step 3: Run.** Commit.

### Task 3.3: Steuergruppen als Karten (B1) und kompakt in der Prüfung (B2)

**Files:** Modify `web/js/anlage.js` (Steuergruppen), `web/js/pruefung.js` (Abschnitt Steuergruppen), `web/app.css`. Test `tests/browser_steuergruppen_karten.py`

- [ ] **Step 1: Browser test (rot):**
  - Karten im Raster (bei 1280 px drei Spalten, bei 390 px eine);
  - Karte zeigt `kurzfassung` aus Task 3.1;
  - Klick öffnet die Gruppe;
  - Prüfung: je Gruppe eine Zeile mit Combobox (Task 2.1), ⌄ klappt die Einheiten auf, „Alle offenen Gruppen i. O.“ setzt alle offenen.
- [ ] **Step 2–3:** Implement, run, commit.

### Task 3.4: ÜE – übertragene Meldungen (B4)

**Files:** Modify Feuerwehrperipherie-Dialog (`anlage.js`/`ibnanlage.js`), `web/js/steuergruppen.js` (Gegenüberstellung: Vorschlagsart „ÜE-Meldung“). Test `tests/steuergruppen_test.mjs`, `tests/browser_ue.py`

**Interfaces:**
- Produces:
  - `ueMeldungen(ue, meldungen: string[]) → Steuergruppe[]`: Name „ÜE <Name>: <Meldung>“, `art:'ÜE-Meldung'`, `ue: <id>`, Id über `steuerId(['ue:'+ue.id+':'+meldung])`;
  - `ueErkennen(steuerung: { subtyp?, text }) → boolean`: Subtyp „Hauptmelder“ oder Text mit `/\b(ÜE|TUE|Hauptmelder)\b/i` bzw. `/^(Störung|Abschaltung)\b.*\bzu\b/i`;
  - „Brand“ bekommt die Vorgabe-Zuordnung `{ art:'mg', mg: alle, bedingung:'jeder' }`.

- [ ] **Step 1: Failing tests:**
  - drei Meldungen → drei Gruppen mit stabilen Ids;
  - zwei zusammenführen → eine Gruppe, `meldungen` mit zwei Einträgen;
  - `ueErkennen({subtyp:'Hauptmelder',text:'Hauptmelder Feuer zu Siemens'})` wahr, `ueErkennen({text:'Störung zu Siemens'})` wahr, `ueErkennen({text:'Blitzleuchte'})` falsch.
- [ ] **Step 2–4:** Implement (Schaltflächen Brand/Feuer · Störung · Abschaltung/Revision · Sabotage + „＋ Meldung“; Entfernen fragt per Gefahr-Dialog, ob die Steuerung gelöscht wird), run, commit.

### Task 3.5: Abschluss Schritt 3

- [ ] Wie Task 1.15 (B1–B4).

---

## Schritt 4 – Importe (`feature/import-datacenter`)

### Task 4.1: DataCenter „BMZ-Elemente“ lesen

**Files:**
- Create: `web/js/datacenter.js`, `tests/datacenter_test.mjs`, `tests/beispieldaten/hekatron_datacenter_bmz.csv` (UTF-8 BOM, `;`, CRLF), `…_bmz.txt` (UTF-16 LE, Tab), `…_bmz.xlsx`, `…_info_summe.csv`
- Modify: `web/js/importe.js` (Erkennung, Aufruf)

Die Beispieldateien sind erfunden: 2 Ringe, 6 Gruppen, 20 Melder, 4 Steuerungen (davon 1 Hauptmelder, 1 Hauptsirene), 2 Module mit `# E: … | S: …`, 2 Eingänge, 2 Extern, 1 Alarmierungsbereich, Teilzentrale, Batterie „Akku M 2 x 44Ah“, Bedienfeld, Feuerwehrbedienfeld. Die Spaltenköpfe sind wörtlich wie im Original:
`Typ;Subtyp;BMZ Sub-Typ;Überwacht;Nr;SubNr;Kundentext;Anzahl;P-Indikator;Sockel-Sirene;Hardware;Alarmzwischenspeicher;Verzögerungsebene;Nacht;Tag;Intervention;Teilzentrale;BMZ Modul;Modul Position;Anschluß;Ring;Ring Position;Angeschlossen an Modul;Modul-Anschluß;CAD;PA;Proj.;Text`

**Interfaces:**
- Produces: `datacenterLesen(zeilen: string[][]) → P | null`. `P` hat das Format der übrigen Parser (`fmt`, `rows`, `mg`, `teilnehmer`, `hin`, `skip`), zusätzlich:
  - `steuerungen: [{ nr, text, subtyp, ueberwacht, anzahl, anschluss?: {modul,pos,anschluss}, ring?, pos? }]`;
  - `ausloeser: [{ art:'extern'|'eingang'|'alarmbereich'|'verzoegerung', nr, text }]`;
  - `zentrale: { typ, nr }`;
  - `bestandteile: [{ typ, text }]`;
  - `fwp: [{ typ, nr }]`;
  - `akku: { anzahl, ah, text }`.
- Mapping laut Spec 4.1:
  - Teilnehmer `topologieSicher:true`, `top: Ring Position`;
  - Meldertyp aus Subtyp: `DKM`→Handmelder, `Mehrkriterien`→Multi, sonst Subtyp;
  - Kundentext ohne führendes „*“;
  - nicht verwendete Spalten → `info` (Task 1.7) außer der Ignorierliste der Spec.
- `datacenterInfoSumme(zeilen) → boolean` für die Abweisung mit „nur Mengenübersicht – bitte ‚Daten › BMZ-Elemente‘ exportieren“.
- Spalten über den Namen (`xk`). Fehlt `Typ` oder `Nr` → `{ fehler: 'Spalte „Typ“ bzw. „Nr“ fehlt …' }`.

- [ ] **Step 1: Failing tests:**
  - CSV, TXT und XLSX liefern identisches `P` (JSON-Vergleich);
  - 20 Melder mit `top`, Reihenfolge nach `top`;
  - Hauptmelder in `steuerungen` mit `subtyp:'Hauptmelder'`;
  - `akku` = {anzahl:2, ah:44};
  - `zentrale.typ` gesetzt;
  - Review Focus 2: Spalten vertauscht + Zusatzspalte → gleiches `P`; ohne Spalte `Typ` → `fehler`;
  - Info/Summe → Abweisung.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 4.2: Integral-Teilnehmerdaten (XML)

**Files:** Create `web/js/integralxml.js`, `tests/integralxml_test.mjs`, `tests/beispieldaten/hekatron_teilnehmerdaten.xml` (erfunden, Elemente `Melder`, `Ausgang`, `Eingang`, `BxEingang`, `BXHardwareElement`, `McpMelder` mit `SCU`, `LoopNumber`, `TopAddress`, `ElementNumber`, `ArticleNumber`, `SerialNumber`, `SWRelease`). Modify `web/js/importe.js`

**Interfaces:**
- Produces: `integralLesen(xmlText) → P | null` (mit `DOMParser` im Browser; der Test nutzt einen kleinen eigenen Attribut-Parser im Modul, weil Node kein `DOMParser` hat). Rolle aus dem Elementnamen: `Melder|McpMelder|Cmd533Melder`→melder, `Ausgang`→steuerung, `Eingang|BxEingang`→eingang, `BX*`→modul. `seriennr` und `sw` gehen nach `info`.

- [ ] **Step 1: Failing test:** fünf Elemente → fünf Teilnehmer mit `top`, `zentrale = SCU`, `ring = LoopNumber`, Artikelnummer gesetzt.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 4.3: Mehrere Dateien zusammenführen, Topologie aller Hersteller (F1, F3)

**Files:** Modify `web/js/importe.js` (Mehrfachauswahl im Import-Dialog), `web/js/ringquelle.js`, alle Parser (Esser `kurz`, Hertek/Notifier `topologieSicher:false`). Test `tests/importe_zusammen_test.mjs`

**Interfaces:**
- Produces: `importeZusammen(P[]) → { P, widersprueche: [{ ort, a, b }] }`. Schlüssel (Zentrale, Ring, `top`), sonst (MG, Nr). Felder ergänzen sich, Widersprüche (verschiedene MG an gleicher Position) landen in `widersprueche` und in der Anzeige. Geraten wird nicht.

- [ ] **Step 1: Failing tests:**
  - DataCenter + Integral-XML → Teilnehmer mit Text **und** Seriennummer;
  - abweichende MG an gleicher Position → ein Widerspruch;
  - Esser-Melderservice → Reihenfolge nach KA;
  - Hertek → `topologieSicher:false` + Hinweis.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 4.4: Artikel zuordnen, Akkus und Zentrale vorbelegen (F4, A4)

**Files:** Modify `web/js/geraete.js`, `web/geraetetypen.json` (Kategorie `melder` + Typen aus den Beispielexporten mit `vds` leer und `unsicher:true`, Feld `synonyme`), Import-Übernahme (Zentrale aus `P.zentrale`, Akku aus `P.akku`, FWP aus `P.fwp`). Test `tests/geraete_test.mjs`

**Interfaces:**
- Produces: `artikelZuordnen(eintrag: { marke?, typ?, artnr? }, katalog) → { treffer: Typ|null, grund: 'artnr'|'typ'|'synonym'|null }`. Normalisierung: klein, ohne Leerzeichen und `-`, Suffix `-\d\d$` und `x$` optional. Kein Treffer → Freitext mit `nichtImKatalog:true`.
- Vorbelegung nur, wenn das Ziel leer bzw. nicht von Hand ist.

- [ ] **Step 1: Failing tests:**
  - `MTD-533X-05` → Treffer `typ`, `MCP 535X` → Treffer;
  - unbekannter Typ → `null`;
  - Akku „Akku M 2 x 44Ah“ → 2 × 44 Ah vorbelegt, von Hand eingetragener Akku bleibt;
  - `geraete_test` prüft die Kategorie `melder`.
- [ ] **Step 2–4:** Implement, run, commit.

### Task 4.5: Import im Vorgang – Gegenüberstellung, Auslöser, ÜE

**Files:** Modify `web/js/importe.js` (`melderImportDialog`), `web/js/steuergruppen.js` (Quellen `P.steuerungen`, ÜE-Vorschlag über `ueErkennen`), Anlage/Entwurf: `aus_<art>_<nr>` aus `P.ausloeser`. Test `tests/browser_import_datacenter.py`

- [ ] **Step 1: Browser test (rot):** Vorgang „Anlagenänderung“ → „Melder importieren“ mit der Beispiel-CSV → Ringe gefüllt (Reihenfolge nach Top-Adresse) → Gegenüberstellung zeigt vier Steuerungen, eine als „ÜE-Meldung“ → Übernehmen → Steuermatrix bietet „Extern 500“ als Auslöser zur Auswahl → Geräteverzeichnis enthält Zentrale, FAT und Akku.
- [ ] **Step 2–3:** Implement, run, commit.

### Task 4.6: Wiki (P3) und Abschluss Schritt 4

- [ ] P3.1–P3.4 aus dem Plan vom 15.12. ausführen (`docs/wiki-import`), ergänzt um den Artikel „Hekatron Integral: DataCenter › Daten › BMZ-Elemente“ (CSV/TXT/XLSX, nicht „Info / Summe“) und „Integral Analysis: Teilnehmerdaten“. Menüpfade nur belegt.
- [ ] Wie Task 1.15 (F1–F4, A4).

---

## Schritt 5 – Revision und Blockschaltbild

### Task 5.0: P4 (`feature/abschluss-revision`)

- [ ] P4.1–P4.5 aus dem Plan vom 15.12. ausführen, **angepasst an Task 2.8:** Wo P4.3/P4.4 `p.protokoll` neu erzeugen, wird stattdessen ein neuer Stand des Dokuments `pruefprotokoll` bzw. `ibnprotokoll` erzeugt (R+1, Unterschriften der alten Fassung bleiben dort). Die Regel „kein `protokoll` an abgeschlossenen Prüfungen außer mit `protokoll_neu`“ gilt für `p.protokoll` alter Prüfungen weiter. Die Server-Tests in P4.2 bekommen einen Fall für das Dokument.

### Task 5.1: P5 (`feature/blockschaltbild-frei`)

- [ ] P5.1–P5.3 aus dem Plan vom 15.12. ausführen.

### Task 5.2: Reihenfolge per Ziehen, mehrere Geräte anlegen (D5)

**Files:** Modify `web/js/bsbeditor.js`, `web/js/blockschaltbild.js` (`knotenSchieben`). Test `tests/blockschaltbild_test.mjs`, `tests/browser_blockschaltbild.py`

**Interfaces:**
- Produces:
  - `ablageZiel(bild, knotenId, x, y) → { art:'reihe', index } | { art:'frei', pos }` (rein): Ablegen auf der Gerätereihe bis 30 Einheiten Abstand ändert die Reihenfolge, sonst gilt die feste Position aus P5;
  - `geraeteMehrfach(zeilen: [{ art, typ, anzahl, name }]) → knoten[]`: Namen fortlaufend „<name> 1…n“, wenn `anzahl > 1`.

- [ ] **Step 1: Failing tests:**
  - Ablage auf der Reihe zwischen Gerät 2 und 3 → `{art:'reihe', index:2}`;
  - Ablage 100 Einheiten unter der Reihe → `frei`;
  - `geraeteMehrfach([{art:'fwp',typ:'FSD',anzahl:2,name:'FSD'}])` → zwei Knoten „FSD 1“, „FSD 2“.
- [ ] **Step 2: Browser test:** Gerät per Maus in der Reihe nach vorn ziehen → Reihenfolge nach Neuladen geändert; „＋ Geräte“ mit zwei Zeilen → drei Geräte.
- [ ] **Step 3–4:** Implement, run, commit.

### Task 5.3: Abschluss Schritt 5

- [ ] Wie Task 1.15 (D5, P4, P5).

---

## Parallel: Recherche F5/F6

- [ ] Eigener Auftrag nach `docs/recherche/2026-12-16-auftrag-vds-schraner.md` (Kopie beim Auftraggeber unter `Lastenhefte/`). Das Ergebnis pflegt ein eigener PR nach Sichtung in `web/geraetetypen.json` ein (Kategorie `melder` aus Task 4.4 befüllen).
