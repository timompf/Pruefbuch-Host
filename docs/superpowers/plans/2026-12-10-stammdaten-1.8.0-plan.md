# Stammdaten (1.8.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kunde, Objekt und Anlage werden eigenständig und frei zuordenbar (Kunde↔Objekt n:m mit freier Rolle und Haken „erhält Protokolle“, Vertragskunde an der Anlage, optionaler Auftragskunde), im gesamten Programm; Ansprechpartner mit Funktion; „＋ Neu“ in jeder Auswahl.

**Architecture:** Neues reines Modul `web/js/stamm.js` (ohne Imports) mit allen Regeln zu Verbindungen, Umstellung und maßgeblichem Kunden; `fach.js` stellt dünne Wrapper über `hol`/`liste` bereit, alle Aufrufer nutzen nur diese. Der Server setzt dieselben Regeln in Python um (`lib/stamm.py`), stellt Bestandsdaten einmalig um und übersetzt Schreibzugriffe alter Geräte (`objekt.kunde`). Verbindungen liegen als Felder `kr_<kundeId>` am Objekt (feldweiser Abgleich).

**Tech Stack:** Vanilla-ES-Module, Python-Server (SQLite `daten`), node-Tests, Playwright-Browsertests (`tests/ibn_helfer.py`).

**Spec:** `docs/superpowers/specs/2026-12-10-stammdaten-auftragsphasen-design.md` (Teil A)

## Global Constraints
- Version **1.8.0** (`server.py` VERSION, `web/sw.js` STAND + Dateiliste, Einstellungen › Über, `LIES MICH.txt`, Ordner Claude `Änderungen ab 1.5.1.md`).
- Verbindung Kunde↔Objekt nur als Feld `kr_<kundeId>` = `{ rolle: string, protokolle: boolean }` am Objekt; `null` = gelöst. `anlage.kunde` = Vertragskunde; `auftrag.kunde` optional.
- Rollen frei (Freitext), Vorschläge aus Liste `kundenrolle` (Vorgabe `['Eigentümer', 'Betreiber', 'Hausverwaltung', 'Mieter', 'Sonstiges']`); „erhält Protokolle“ vorbelegt bei Betreiber und Hausverwaltung; Umstellung/Import/neues Objekt aus Kunde: Rolle `Betreiber`, `protokolle: true`.
- Kein Code liest nach dieser Version `objekt.kunde` direkt – nur über `stamm.js`/`fach.js`-Wrapper (Prüfung: `grep -n "o\.kunde\|objekt.*\.kunde\b" web/js` findet nur `stamm.js` und Umstellung).
- Wartungsvertrag, Ausblendung „ohne Vertrag“ und Kündigung nur über den Vertragskunden.
- Offline-first; Texte deutsch; HTML nur über `esc()`.
- Basis-Testlauf grün: `node tests/*_test.mjs`, `python3 tests/server_test.py`, `tests/sicherheit_test.py`, `tests/server_test_v14.py`, `tests/server_test_v16.py`, neu `tests/server_test_v18.py`, alle `tests/browser_*.py`.

## Review Focus
1. Techniker mit Kundenbeschränkung sieht nach der Umstellung **genau** dieselben Anlagen wie vorher (Bestandsdaten ohne neue Verbindungen) – Task 2.
2. Gerät mit 1.7.x schreibt `objekt.kunde` nach der Umstellung: Server legt `kr_` an statt eines zweiten Wegs; kein Verlust bestehender `kr_`-Felder – Task 2.
3. Kunde zusammenführen (Klärungsliste) mit Objekten, Verträgen und Aufträgen: alle Verweise zeigen danach auf den verbleibenden Kunden, keine doppelte Verbindung – Task 4.
4. „＋ Neu“ aus einem offenen Dialog mit bereits ausgefüllten Feldern: nach dem Anlegen sind alle Eingaben noch da, der neue Eintrag ist gewählt; Abbrechen des inneren Dialogs lässt den äußeren unverändert – Task 7.
5. Löschen eines Kunden, an dem noch Objekte/Verträge/Aufträge hängen: kein stilles Mitlöschen, Server lehnt ab (409), Dialog nennt die Verbindungen – Task 2, Task 6.

---

### Task 1: Reine Stammdaten-Regeln

**Files:** Create `web/js/stamm.js` · Test `tests/stamm_test.mjs`

**Interfaces:**
- Produces:
  - `ROLLEN = ['Eigentümer', 'Betreiber', 'Hausverwaltung', 'Mieter', 'Sonstiges']`, `PROTOKOLL_VORGABE = ['Betreiber', 'Hausverwaltung']`
  - `kundenDesObjekts(o) -> [{ kunde, rolle, protokolle }]` (aus `kr_`-Feldern, Werte `null` übersprungen; ohne `kr_`-Felder und mit `o.kunde`: `[{ kunde: o.kunde, rolle: 'Betreiber', protokolle: true }]`), sortiert nach Rolle in `ROLLEN`-Reihenfolge, dann Kennung.
  - `objekteDesKunden(kid, objekte) -> [{ objekt, rolle, protokolle }]`
  - `verbindung(kid, { rolle, protokolle }?) -> { ['kr_' + kid]: { rolle, protokolle } }` (Rolle getrimmt, max. 60 Zeichen, leer → `'Sonstiges'`; `protokolle` ohne Angabe = Rolle in `PROTOKOLL_VORGABE`); `loesen(kid) -> { ['kr_' + kid]: null }`.
  - `anlagenDesKunden(kid, anlagen, objekte) -> Anlage[]` (Vertragskunde **oder** Objekt verbunden).
  - `vertragskunde(a) -> kid|''` (= `a.kunde || ''`); `auftragskunde(au, anlageVon) -> kid|''` (= `au.kunde` oder Vertragskunde der ersten Anlage).
  - `kundeFuerDokument({ art, anlage, auftrag }, objektVon) -> kid|''` – Wartung/Inspektion: Vertragskunde; mit `auftrag.kunde`: Auftragskunde; sonst Vertragskunde; sonst erster Kunde des Objekts.
  - `protokollKunden(o) -> kid[]` (Verbindungen mit `protokolle`).
  - Umstellung: `objektUmstellen(o) -> felder|null` (`kunde` → `kr_`, `kunde: null`; nichts zu tun → `null`), `anlageUmstellen(a, o) -> felder|null` (leerer `kunde` ← früherer Objektkunde), `auftragUmstellen(au) -> felder|null` (`ansprechpartner`-Text → `kontakte: [{ name, funktion: '', daten: [], quelle: '' }]`, `ansprechpartner: null`).
  - `kontaktFunktion(c) -> string` (= `c.funktion || c.position || ''`).

- [ ] **Step 1: Test schreiben** – Kernfälle:

```js
const o = { id: 'o1', kr_k1: { rolle: 'Hausverwaltung', protokolle: true }, kr_k2: { rolle: 'Eigentümer', protokolle: false }, kr_k3: null };
t(S.kundenDesObjekts(o).map(x => x.kunde).join() === 'k2,k1', 'Rollenreihenfolge, gelöste übersprungen');
t(S.kundenDesObjekts({ id: 'o2', kunde: 'k9' })[0].rolle === 'Betreiber', 'Altdaten lesbar');
t(JSON.stringify(S.verbindung('k1', { rolle: '  Bauherr ' })) === '{"kr_k1":{"rolle":"Bauherr","protokolle":false}}', 'freie Rolle');
t(S.verbindung('k1', { rolle: 'Betreiber' }).kr_k1.protokolle === true, 'Vorbelegung Protokolle');
const A = [{ id: 'a1', kunde: 'k5', objekt: 'o1' }, { id: 'a2', kunde: 'k1', objekt: 'oX' }, { id: 'a3', objekt: 'oY' }];
t(S.anlagenDesKunden('k1', A, [o]).map(a => a.id).join() === 'a1,a2', 'Vertrag oder Objekt');
const ov = id => ({ o1: o })[id];
t(S.kundeFuerDokument({ art: 'Wartung', anlage: A[0], auftrag: { kunde: 'k7' } }, ov) === 'k5', 'Wartung: Vertragskunde');
t(S.kundeFuerDokument({ art: 'errichtung', anlage: A[0], auftrag: { kunde: 'k7' } }, ov) === 'k7', 'Auftragskunde');
t(S.kundeFuerDokument({ art: 'errichtung', anlage: A[2], auftrag: {} }, id => ({ oY: { kr_k4: { rolle: 'Mieter' } } })[id]) === 'k4', 'Objektkunde zuletzt');
t(JSON.stringify(S.objektUmstellen({ kunde: 'k1' })) === '{"kr_k1":{"rolle":"Betreiber","protokolle":true},"kunde":null}' && S.objektUmstellen({ kr_k1: {} }) === null, 'Umstellung Objekt');
t(S.anlageUmstellen({ kunde: '' }, { kunde: 'k1' }).kunde === 'k1' && S.anlageUmstellen({ kunde: 'k2' }, { kunde: 'k1' }) === null, 'Umstellung Anlage');
t(S.auftragUmstellen({ ansprechpartner: 'Herr Meier' }).kontakte[0].name === 'Herr Meier', 'Umstellung Auftrag');
```

- [ ] **Step 2:** `node tests/stamm_test.mjs` · Expected: Modul fehlt
- [ ] **Step 3:** `web/js/stamm.js` umsetzen
- [ ] **Step 4:** `node tests/stamm_test.mjs` · Expected: `0 fehlgeschlagen`
- [ ] **Step 5: Commit** `feat(1.8.0): Stammdaten-Regeln (Kunde↔Objekt n:m, Vertrags- und Auftragskunde)`

### Task 2: Server – Umstellung, alte Geräte, Sichtbarkeit, Löschen

**Files:** Create `lib/stamm.py` · Modify `server.py` (`sicht`, `sicht_filter`, Eltern-Prüfung beim Schreiben, `juengstes_protokoll`, Mail-`vorschlag`, Dokument-Kopf, Abgleichsdatei, Löschen, Start-Umstellung, `SCHREIBEN`/Listen unverändert) · Create `tests/server_test_v18.py` · Modify `.github/workflows/android.yml` (Testzeile)

**Interfaces:**
- Produces (`lib/stamm.py`): `kunden_des_objekts(o) -> [(kid, rolle, protokolle)]`, `objekt_umstellen(o) -> dict|None`, `anlage_umstellen(a, o) -> dict|None`, `auftrag_umstellen(au) -> dict|None` (gleiche Regeln wie Task 1).
- Server-Verhalten:
  - Start: einmalige Umstellung aller Datensätze (Marker `einstellung` `stamm18`), über den normalen Schreibweg mit Sequenznummer (Geräte holen es per Abgleich).
  - Schreiben `objekt` mit Feld `kunde` (Gerät 1.7.x): in `kr_<kunde>` (Betreiber, protokolle) umsetzen, falls die Verbindung fehlt; `kunde` nicht speichern.
  - `sicht`: Kundenliste trifft, wenn `a.kunde` ∈ Liste **oder** ein Kunde des Objekts ∈ Liste **oder** ein Auftrag mit `kunde` ∈ Liste die Anlage umfasst (`auftrag_anlagen`).
  - `sicht_filter`: Objekte = Objekte sichtbarer Anlagen ∪ Objekte mit Verbindung zu einem Listen-Kunden; Kunden = Vertragskunden sichtbarer Anlagen ∪ Auftragskunden sichtbarer Aufträge ∪ Kunden sichtbarer Objekte.
  - Eltern-Prüfung: beschränkter Benutzer darf `kr_<k>` nur für sichtbare `k` setzen; `anlage.objekt` nur sichtbares oder noch leeres Objekt.
  - Löschen `kunde`: 409 „An diesem Kunden hängen noch …“ (Anzahl Objekte, Verträge, Aufträge), wenn Verweise bestehen; `objekt`: 409 bei zugeordneten Anlagen; `anlage`: wie bisher (Aufbewahrung).
  - Mail-`vorschlag?anlage=&auftrag=`: Empfänger = Kontakte des maßgeblichen Kunden (Auftragskunde, sonst Vertragskunde) + Objekt-Kontakte + Kontakte der Kunden mit `protokolle`.

- [ ] **Step 1: Test** `tests/server_test_v18.py` (Gerüst `server_test_v16.py`):
  - Bestandsdaten mit `objekt.kunde` vor dem Start angelegt → nach Start `kr_k1` vorhanden, `kunde` fehlt, `anlage.kunde` gesetzt.
  - Techniker mit `kunden: ['k1']`: sieht vorher und nachher dieselben Anlagen; nach Verbindung `kr_k1` an Objekt o2 auch die Anlagen von o2; nach Auftrag `{kunde: 'k1', anlagen: ['a9']}` auch a9.
  - Schreiben `objekt` mit `{kunde: 'k2'}` (alter Client) → `kr_k2` angelegt, vorhandenes `kr_k1` bleibt.
  - Techniker setzt `kr_kFremd` → 403.
  - Kunde mit Objekt löschen → 409; ohne Verweise → 200.
  - `vorschlag` liefert E-Mail eines Kunden mit `protokolle: true`, nicht eines mit `false`.
- [ ] **Step 2:** `python3 tests/server_test_v18.py` · Expected: Fehlschläge
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** `python3 tests/server_test_v18.py && python3 tests/server_test.py && python3 tests/sicherheit_test.py && python3 tests/server_test_v16.py` · Expected: alles bestanden
- [ ] **Step 5: Commit** `feat(1.8.0): Server – Umstellung, Sichtbarkeit über Vertrag, Rolle und Auftrag, Löschen mit Verweisen`

### Task 3: Programmweite Umstellung der Anzeige

**Files:** Modify `web/js/fach.js` (Wrapper `kundenVon(o)`, `objekteVon(kid)`, `anlagenVon(kid)`, `vertragskundeVon(a)`, `auftragskundeVon(au)`, `dokumentKunde(vorgang)`; `kundeVon(a)` = Vertragskunde, sonst erster Objektkunde; `kundenVertrag` über Vertragskunde), `web/js/anlage.js`, `web/js/app.js` (Startliste, Termin-/Auftragsimport), `web/js/listen.js`, `web/js/protokoll.js`, `web/js/dokumenteditor.js`, `web/js/auftragsbuch.js` (Fahrzone über `auftragskundeVon`), `web/js/suchwahl.js`, `web/js/kunde.js`, `web/js/klaerungsansicht.js`, `web/js/mail.js` (Parameter `auftrag`), `web/js/einsatz.js`
- Test: `tests/fach_test.mjs` (Wrapper mit Testdaten), `tests/browser_stamm.py` (neu)

**Interfaces:**
- Consumes: Task 1.
- Startliste gruppiert nach Vertragskunde; Anlage ohne Vertragskunde unter erstem Objektkunden, sonst „ohne Kunde“. Auswahl „Objekte eines Kunden“ = `objekteVon(kid)`; „Anlagen eines Kunden“ = `anlagenVon(kid)`.

- [ ] **Step 1: Test** `tests/browser_stamm.py`: Objekt o1 mit `kr_kA` (Eigentümer) und `kr_kB` (Hausverwaltung), Anlage a1 mit `kunde: 'kA'`; Startliste zeigt a1 unter Kunde A; Kundenseite B zeigt Objekt o1 mit „Hausverwaltung“, aber a1 nicht unter „Anlagen mit Vertrag“; Auswahl „Anlage“ mit Kundenfilter B findet a1; Prüfprotokoll von a1 trägt Anschrift von A; Auftrag mit `kunde: 'kC'` → Einsatzprotokoll trägt Anschrift von C.
- [ ] **Step 2:** `python3 tests/browser_stamm.py` schlägt fehl
- [ ] **Step 3:** alle Fundstellen (`grep -n "\.kunde\b\|kundeVon\|objektVon" web/js`) auf die Wrapper umstellen
- [ ] **Step 4:** `python3 tests/browser_stamm.py` und alle bestehenden `tests/browser_*.py` · Expected: grün
- [ ] **Step 5: Commit** `feat(1.8.0): Anzeige im gesamten Programm über Vertrags-, Auftrags- und Objektkunden`

### Task 4: Kundenlisten-Import, Klärung, Kundenplan, Anlagenabgleich

**Files:** Modify `web/js/kundenimport.js` (Objekte mit `kunden: kid[]` statt `kunde`), `web/js/kundenplan.js`, `web/js/importaenderungen.js` (Objekt des Kunden über Verbindung; neue Objekte mit `verbindung(kid, { rolle: 'Betreiber' })`; Anlage setzt `kunde` = Vertragskunde; bestehendes Objekt ohne Verbindung zum Kunden erhält sie), `web/js/klaerung.js` (Zusammenführen: `kr_` umschreiben – bestehende Verbindung des Ziels gewinnt, `anlage.kunde`, `auftrag.kunde`), `web/js/anlagenabgleich.js`, `web/js/importuebernahme.js` · Test `tests/kundenplan_test.mjs`, `tests/klaerung_test.mjs`, `tests/import_uebernahme_test.mjs`, `tests/import_simulation.mjs`

**Interfaces:**
- Consumes: Task 1 (`verbindung`, `objekteDesKunden`, `kundenDesObjekts`).
- Regel aus der Spec: Importzeile setzt Vertragskunde und verbindet den Kunden mit dem Objekt (Rolle Betreiber, falls noch nicht verbunden); Kündigung/Ausblendung nur über Vertragskunde.

- [ ] **Step 1: Tests anpassen/ergänzen**: Testdaten auf `kr_` umstellen (Altform `kunde` am Objekt als zweiter Fall behalten); neu: Zusammenführen k2→k1 bei Objekt mit `kr_k1` (Eigentümer) und `kr_k2` (Betreiber) ergibt nur `kr_k1` (Eigentümer) und `kr_k2: null`; Anlage `kunde: 'k2'` → `'k1'`; Auftrag `kunde: 'k2'` → `'k1'`; Import einer Anlage an ein Objekt mit anderem verbundenen Kunden: Objekt erhält zusätzliche Verbindung, Vertragskunde = Importkunde.
- [ ] **Step 2:** `node tests/kundenplan_test.mjs && node tests/klaerung_test.mjs && node tests/import_uebernahme_test.mjs` · Expected: Fehlschläge
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** obige Tests + `node tests/import_simulation.mjs` + `python3 tests/mit_server.py tests/browser_import.py` (vorher `python3 tests/testlisten_erzeugen.py`) · Expected: grün
- [ ] **Step 5: Commit** `feat(1.8.0): Kundenimport und Klärung mit Verbindungen und Vertragskunden`

### Task 5: Ansprechpartner mit Funktion, Auftragskunde und Auftragskontakte

**Files:** Modify `web/js/kunde.js` (Kontaktdialog: Feld „Funktion“ statt „Position“, Anzeige über `kontaktFunktion`), `web/js/app.js` (Objekt-Kontaktdialog: „Funktion“), `web/js/anlage.js` (`auftragDialog`: Feld **Kunde** (optional, Auswahl mit „＋ Neu“), Liste **Ansprechpartner** statt Freitext), Create `web/js/kontakte.js` (`kontaktDialog(vorgabe) -> kontakt|null`, `kontaktWahl(el, { kunden, objekte })` – Auswahl aus Ansprechpartnern von Auftragskunde, Vertragskunde, Objekt oder neu) · Test `tests/browser_stamm.py` (ergänzen)

**Interfaces:**
- Consumes: Task 1 (`auftragskunde`, `kontaktFunktion`, `auftragUmstellen`).
- `auftrag.kontakte = [{ name, funktion, daten, quelle }]`; Anzeige im Auftrag und Laufzettel mit Funktion; Felder am Kunden werden beim Speichern von `position` auf `funktion` umgeschrieben.

- [ ] **Step 1: Test ergänzen**: Kontakt am Kunden mit `position: 'Projektleiter'` erscheint als Funktion; Speichern schreibt `funktion`, entfernt `position`; Auftrag anlegen mit Kunde C (nicht mit Objekt verbunden) und Ansprechpartner „Frau Kurz“ (Funktion „Bauleitung“) aus Objekt → `auftrag.kunde === 'kC'`, `kontakte[0].funktion === 'Bauleitung'`.
- [ ] **Step 2:** schlägt fehl
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** `python3 tests/browser_stamm.py && python3 tests/browser_auftrag_vorgaenge.py` · Expected: grün
- [ ] **Step 5: Commit** `feat(1.8.0): Ansprechpartner mit Funktion, Auftragskunde, Auftragskontakte`

### Task 6: Seiten Kunde, Objekt, Anlage; Rollenliste; Löschen mit Verbindungen

**Files:** Modify `web/js/kunde.js` (Abschnitte Objekte mit Rolle · Anlagen mit Vertrag · Aufträge · Ansprechpartner; „Objekt verbinden“, „＋ Neues Objekt“), Create Objektseite `#/objekt/<id>` in `web/js/objekt.js` (Kunden mit Rolle und Haken: verbinden, Rolle/Haken ändern, lösen; Anlagen: zuordnen, „＋ Neue Anlage“; Ansprechpartner; Bearbeiten), `web/js/anlage.js` (Kopf: Objekt ändern, Vertragskunde ändern, Kunden des Objekts nur lesen; Löschen über Verweisdialog), `web/js/app.js` (Route `objekt`), `web/js/einstellungen.js` (Liste `kundenrolle` „Kundenrollen“), `web/js/fach.js` (Standardliste `kundenrolle`) · Test `tests/browser_stamm.py` (ergänzen), `tests/browser_layout.py`

**Interfaces:**
- Consumes: Task 1, Task 3.
- `rollenFeld(id, wert)` – `<input list>` mit `datalist` aus `listen().kundenrolle`, Freitext erlaubt; Haken „erhält Protokolle“ immer daneben.
- Löschdialog: zählt Verweise (Objekte/Verträge/Aufträge bzw. Anlagen); Administrator: „Verbindungen lösen und löschen“ (setzt `kr_` = null, `anlage.objekt`/`anlage.kunde`/`auftrag.kunde` = '' und löscht dann), sonst nur Hinweis. Das bisherige Mitlöschen der Objekte beim Kunden entfällt.

- [ ] **Step 1: Test ergänzen**: Objektseite: Kunde B mit Freitext-Rolle „Bauherr“ und Haken verbinden → `kr_kB = {rolle:'Bauherr', protokolle:true}`; Rolle ändern; lösen → `kr_kB: null`; Einstellungen › Listen zeigt „Kundenrollen“; Kunde mit Objekt löschen → Dialog nennt „1 Objekt“, als Admin „Verbindungen lösen und löschen“ entfernt Kunde, Objekt bleibt.
- [ ] **Step 2:** schlägt fehl
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** `python3 tests/browser_stamm.py && python3 tests/mit_server.py tests/browser_layout.py` · Expected: grün
- [ ] **Step 5: Commit** `feat(1.8.0): Objektseite, Rollen frei mit Protokoll-Haken, Löschen mit Verbindungen`

### Task 7: Eigenständige Anlegen-Dialoge und „＋ Neu“ in jeder Auswahl

**Files:** Create `web/js/anlegen.js` (`kundeDialog(vorgabe)`, `objektDialog(vorgabe)`, `anlageDialog(vorgabe)` → Kennung|null; Felder wie bisher in `app.js`), Modify `web/js/suchwahl.js` (Treffer „＋ Neu: ‚<Suchtext>‘ anlegen“ bei Recht `SCHREIBEN`; ruft den passenden Dialog mit `{ name: suchtext, ...vorbelegung }`; setzt die neue Kennung), `web/js/kern.js` (`dialog` stapelbar: innerer Dialog über äußerem, äußere Eingaben bleiben), `web/js/app.js` (Neuanlage-Assistent nutzt `anlegen.js`), Auswahl-Stellen mit „＋ Neu“: Ansprechpartner (`kontakte.js`), Auftrag (Auftragswahl beim Einsatz/Termin), Auftragsposition (Lieferung), Lieferschein (Lieferung), Termin (wo zugeordnet wird) · Test `tests/browser_neu_anlegen.py`

**Interfaces:**
- Consumes: Task 5 (`kontaktDialog`), Task 6.
- Vorbelegung: Objekt aus Kunde → `verbindung(kid, { rolle: 'Betreiber' })`; Anlage aus Objekt → `objekt`; Anlage mit Kundenfilter → Vertragskunde = Kunde; Ansprechpartner aus Auftrag → am Auftragskunden.

- [ ] **Step 1: Test** `tests/browser_neu_anlegen.py`: Auftragsdialog mit ausgefülltem Titel → Kunde-Auswahl, Suchtext „Neubau GmbH“, „＋ Neu“ → Kundendialog mit Name „Neubau GmbH“ → Speichern → Auftragsdialog zeigt Titel unverändert und Kunde „Neubau GmbH“ gewählt; innerer Dialog „Abbrechen“ → äußerer unverändert, nichts angelegt; Objekt-Auswahl mit Kundenfilter → „＋ Neu“ legt Objekt mit `kr_<kid>` (Betreiber) an; Benutzer ohne Schreibrecht sieht keinen „＋ Neu“-Treffer.
- [ ] **Step 2:** schlägt fehl
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** `python3 tests/browser_neu_anlegen.py` + alle `tests/browser_*.py` · Expected: grün
- [ ] **Step 5: Commit** `feat(1.8.0): „＋ Neu“ in jeder Auswahl mit eigenständigen Anlegen-Dialogen`

### Task 8: Version 1.8.0 und Abschluss

**Files:** `server.py`, `web/sw.js` (STAND `servicebuch-1.8.0`, neue Dateien `stamm.js`, `kontakte.js`, `objekt.js`, `anlegen.js`), `web/js/einstellungen.js` (Über: „Neu in 1.8.0“), `LIES MICH.txt`, `.github/workflows/android.yml`, Ordner Claude `Änderungen ab 1.5.1.md`

- [ ] **Step 1:** Version und Texte setzen; `grep -n "o\.kunde\|objekt.*\.kunde\b" web/js` prüfen (nur `stamm.js`)
- [ ] **Step 2:** kompletter Basis-Testlauf (Global Constraints) · Expected: alle grün
- [ ] **Step 3: Commit** `1.8.0: Stammdaten Kunde, Objekt, Anlage`
