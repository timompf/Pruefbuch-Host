# Offene Punkte, Steuergruppen-Abgleich, Import-Hilfe, Revision, Blockschaltbild, Lager – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Den Auftrag vom 15.12.2026 in sechs Paketen umsetzen:
- P1 Korrekturen
- P2 Gegenüberstellung der Steuergruppen
- P3 Import-Hilfe im Wiki
- P4 zweiter Abschluss wird Revision
- P5 Blockschaltbild frei verschieben
- P6 Lagerverwaltung in fünf Stufen, dazu die Benachrichtigung in pruefbuch-android

**Architecture:**
- Reine Logik in Modulen ohne Imports, je mit eigenem Node-Test: `steuergruppen.js`, `abschluss.js` (neu), `lagerbestand.js`, `datanorm.js`, `lagerimport.js`, `lagerprognose.js`.
- Serverregeln, die nicht in `server.py` gehören, in `lib/revision2.py` und `lib/lager.py`; `server.py` ruft sie aus `zusammenfuehren` auf (Muster `revision_regeln`).
- Regeln, die Server und Gerät gleich anwenden müssen (Abschlüsse, Bestand), werden gegen **dieselbe Falldatei** unter `tests/beispieldaten/` getestet (Python und Node).
- Jedes Paket bzw. jede Stufe ist ein eigener Branch von aktuellem `main` mit eigenem Pull Request.

**Tech Stack:**
- Vanilla-ES-Module (`web/js`), `web/app.css`, Python-Server (`server.py`, `lib/`), nur `cryptography` als Zusatzpaket.
- Tests:
  - Node `tests/*_test.mjs` (laufen automatisch über `tests/alle.sh`);
  - Python `tests/*.py` (**neue Dateien in die Liste der Servertests in `tests/alle.sh` eintragen**);
  - Playwright `tests/browser_*.py` (Gerüst `tests/ibn_helfer.py`, neue Tests über `tests/helfer/browser.py` aus Task P1-2).
- pruefbuch-android: Kotlin, Chaquopy; Tests `python ci/pruefen.py` und `PYTHONPATH=host:host/lib:app/src/main/python python ci/smoke.py`.

**Spec:** `docs/superpowers/specs/2026-12-15-offene-punkte-lager-design.md` (verbindlich auch der Abschnitt „Festlegungen zu den offenen Fragen“). Lastenheft Lager: `docs/superpowers/specs/2026-12-05-lagerverwaltung-lastenheft.md`; Export-Recherche: `docs/recherche/2026-12-15-export-herstellersoftware.md` (beide nur lokal, nicht im Repository).

## Global Constraints
- **Sprache und Code:**
  - Deutsch in Oberfläche, Kommentaren und Commits.
  - Keine neuen Abhängigkeiten (Python nur `cryptography`, Web ohne Build-Schritt, Android ohne `androidx.work` und ohne Firebase).
  - Jede Datenausgabe in HTML über `esc()`, auch Texte aus Import- und PDF-Dateien.
- **Daten:**
  - Offline-first; Abgleich je Feld. Listen, die zwei Geräte gleichzeitig ändern könnten, bekommen ein Feld je Eintrag (`ez_steuer_<id>`, `ean_<code>`, `soll_<artikel>`, `af_<id>`, `z_<artikel>`), Ausnahme `anlage.steuer` (Zusammenführung je Id über `listenBasis`).
  - Feldnamen erfüllen `FELD_OK` (`^[A-Za-z][A-Za-z0-9_]{0,39}$`), Kennungen `ID_OK`.
  - Herstellerdateien nicht ins Repository; erfundene Beispieldateien unter `tests/beispieldaten/` (auch Datanorm, CSV, Auftrags-PDF).
  - Keine Kundendaten, Kennwörter, Schlüssel in Commits.
- **Git:**
  - Nie auf `main` pushen oder zusammenführen; kein Force-Push auf fremde Branches.
  - Versionsnummer (`VERSION = "1.14.0"` in `server.py`) nicht ändern.
  - Branches: P1 `fix/offene-punkte-15-12`, P2 `feature/steuergruppen-abgleich`, P3 `docs/wiki-import`, P4 `feature/abschluss-revision`, P5 `feature/blockschaltbild-frei`, P6 `feature/lager-1-kern`, `feature/lager-2-bestellung`, `feature/lager-3-scan`, `feature/lager-4-auftrag`, `feature/lager-5-prognose`; pruefbuch-android `feature/lager-benachrichtigung`.
  - **Startpunkt:** Der Auftraggeber führt Pull Requests zügig zusammen. Jedes Paket beginnt mit `git fetch` und zweigt von aktuellem `origin/main` ab, nachdem der Pull Request des vorigen Pakets zusammengeführt ist (P1 nach diesem Plan-Branch `docs/plan-15-12`). P4 und P5 dürfen nach P1 parallel laufen; P2 vor P3; P6 nach P5.
- **Tests und Abschluss:**
  - Jeder Task: Test zuerst rot, dann grün; danach die genannten Tests und `bash tests/alle.sh` grün.
  - Ende jedes Pakets/jeder Stufe: Abschluss-Task mit `AENDERUNGEN.md` (Unveröffentlicht, mit Dateinamen), `docs/TODO.md` (Name **Claude** und Branch ein-, beim Abschluss austragen), `bash tests/alle.sh --browser` grün (Ausgabe lesen, `WACKELIG`-Zeilen und fremde rote Tests im Pull Request nennen), Push und Pull Request nach `main` mit `.github/pull_request_template.md`.
  - Geänderte bestehende Tests im Pull Request begründen.
- **Android:** pruefbuch-android bleibt unberührt außer in Task P6-22…P6-24. Neue Dateien des Hauptprogramms nur unter `lib/` und `web/`; keine Umbenennungen.
- **Lager:** keine Preise (Datanorm-Preise werden nicht gespeichert, auch nicht im Rohtext), keine Seriennummern, Chargen, Lagerplätze; Ersatzteile beim Kunden und Werkzeug gehören nicht dazu. Vorgaben: Aufschlag 50 %, Reservierung 14 Tage, Verbrauch 12 Monate. Benachrichtigungs- und Mail-Texte neutral: „Servicebuch: neue Meldung“ bzw. „Servicebuch: neue Meldung im Lager“.

## Review Focus
1. **Abgleichsdatei und gekoppeltes Gerät mit Änderung an einem gelöschten Datensatz:** Sie beleben nicht wieder; der Server antwortet 409 und legt die Felder in `konflikte` ab (Tests in Task P1-3: Abgleichsdatei ohne Kennzeichen; Task P1-4: `hub_aus` ohne `extra`).
2. **Rechte eines Kontos ändern sich (Rolle, `rechte`, Name) oder zwei Techniker werden zusammengeführt:** Der nächste `sicht()`-Aufruf rechnet neu, kein veralteter Treffer (Test in Task P1-6: `PUT benutzer` mit eingeschränkten `rechte.anlagen` → sofort 403 auf die nun fremde Anlage).
3. **Altes Gerät ohne `listenBasis` und neues Gerät ändern `anlage.steuer` gleichzeitig:** Das alte Gerät verhält sich wie heute (spätere Änderung gewinnt, die andere Fassung in `konflikte`), keine Ausnahme am Server (Test in Task P2-2).
4. **Zweiter Abschluss mit `protokoll`-Feld im selben Paket:** Das mitgeschickte HTML des zweiten Geräts wird nicht übernommen; `protokoll_neu` bleibt gesetzt, bis ein Gerät das neu erzeugte Protokoll sendet (Test in Task P4-3).
5. **Zwei Geräte entnehmen offline zusammen mehr als da ist und eine der Buchungen wird danach storniert:** Der Bestand wird nie negativ; die Klärungsbuchung lässt sich erst auf `gebucht` setzen, wenn der Bestand reicht (Test in Task P6-2).

---

## Paket P1 – Korrekturen (`fix/offene-punkte-15-12`, von `main` nach Merge von `docs/plan-15-12`)

### Task P1-1: Zähler der Meldegruppen-Auswahl mit fester Breite (P1.1, A3)

**Files:**
- Modify: `web/js/anlage.js` (`gruppen()`, `#mg-anz`), `web/app.css`
- Test: `tests/browser_ueberlappung.py` (unverändert), `tests/browser_liste1412.py` Teil `leiste`

**Interfaces:**
- Produces: CSS `#mg-anz{display:inline-block;min-width:17ch;font-variant-numeric:tabular-nums}`.

- [ ] Test ergänzen in `browser_liste1412.py` › `leiste`: bei 390×844 hat `.mgl-weg` rechte Kante = rechte Kante von `#mg-auswahl` ± 2 px.
- [ ] `python3 tests/browser_ueberlappung.py` → FAIL („Meldegruppen: Auswahl einer Gruppe verschiebt keine Schaltfläche …“).
- [ ] CSS setzen; Text „999 Gruppen gewählt“ passt in die Mindestbreite.
- [ ] `python3 tests/browser_ueberlappung.py`, `python3 tests/browser_liste1412.py leiste` → PASS. Commit `Meldegruppen: Zähler der Auswahl mit fester Breite`.

### Task P1-2: Zeitüberschreitungen der Browsertests in CI (P1.1)

**Files:**
- Create: `tests/helfer/browser.py`
- Modify: `tests/browser_liste1312.py`, `tests/browser_liste1412.py`, `.github/workflows/tests.yml` (`env: TEST_ZEIT: 20000`), ggf. `tests/alle.sh` (`ALLEIN`)

**Interfaces:**
- Produces: `starten(p) → Browser` (Chrome mit `--no-sandbox --disable-dev-shm-usage --disable-gpu`), `TEST_ZEIT: int` (ms, aus `os.environ.get("TEST_ZEIT", "10000")`), setzt `expect.set_options(timeout=TEST_ZEIT)`.

- [ ] Ursache ermitteln: `gh run list --workflow tests.yml --branch main --limit 5`, `gh run download <id> -n browserprotokolle`; Zeile mit der Zeitüberschreitung aus `browser_liste1312.log`/`browser_liste1412.log` notieren (kommt in den Pull Request).
- [ ] Test für den Helfer in `tests/helfer/browser.py` als `if __name__ == "__main__"`-Selbsttest: startet Chrome, öffnet `about:blank`, prüft `TEST_ZEIT == 10000` ohne Umgebung und `20000` mit `TEST_ZEIT=20000`. `python3 tests/helfer/browser.py` → FAIL (Datei fehlt).
- [ ] Helfer anlegen; in beiden Tests `chromium.launch(...)` durch `starten(p)` ersetzen und jedes `wait_for_timeout` an der ermittelten Stelle (und alle danach in demselben Teil) durch `warte(pg, …)` aus `ibn_helfer.py` bzw. `wait_for_selector` ersetzen.
- [ ] `python3 tests/helfer/browser.py`, `PARALLEL=2 bash tests/alle.sh --nur-browser` lokal → grün; Push des Branches, Lauf „Tests“ auf GitHub ohne `WACKELIG` für `browser_liste1312`, `browser_liste1412`, `browser_ueberlappung`. Bleibt einer wackelig: in `ALLEIN` eintragen und begründen.
- [ ] Commit `Browsertests: Bedingungen statt fester Wartezeiten, gemeinsamer Browser-Helfer`.

### Task P1-3: Server – Wiederbeleben nur ausdrücklich (P1.2)

**Files:**
- Modify: `server.py` (`zusammenfuehren`, `sync_senden`, Endpunkt `abgleichsdatei`), `tests/alle.sh`
- Test: `tests/server_test_wiederherstellen.py` (neu, Aufbau wie `tests/server_test_v19.py`)

**Interfaces:**
- Consumes: Änderung `{id, art, basis, felder, weg?, wiederherstellen?: true}`.
- Produces:
  - Kennzeichen über das vorhandene `Fehler(code, text, extra)`: `extra={"ablegen": True}`. Neuer Helfer `konflikt_ablegen(d, a, e, von)` (Rumpf aus `sync_senden` Z. 1613–1622); `sync_senden` und `abgleichsdatei` rufen ihn bei `protokoll_konflikt`, `vom_hub` oder `e.extra.get("ablegen")`.
  - Wiederbeleben = `row["weg"] == 1 and not weg and felder`. Ohne `aend["wiederherstellen"] is True` → `Fehler(409, "Dieser Eintrag wurde inzwischen gelöscht (am TT.MM.JJJJ von <Name>). Deine Änderung wurde nicht übernommen; sie ist unter Einstellungen › Konflikte aufgehoben.", {"ablegen": True})` mit `daten.zeit`/`daten.von`. Mit Kennzeichen und `stufe < LOESCHEN.get(art, SCHREIBEN[art])` (ohne Sonderregel „laufend“) → `Fehler(403, "Wiederherstellen ist für dich nicht freigegeben.", {"ablegen": True})`.
  - Sichtprüfung `if V is not None and row:` (ohne `not row["weg"]`), für Kunde/Objekt über `sicht_filter`.

- [ ] Test schreiben (Konten aus `Umgebung.einrichten`: Techniker tom, Projektleiter paula):
  - Mangel `m1` an `a1` anlegen, Admin löscht; tom sendet `{felder:{text:'x'}, basis:<alt>}` → `code == 409`, Text beginnt „Dieser Eintrag wurde inzwischen gelöscht (am “, `SELECT COUNT(*) FROM konflikte WHERE datensatz='m1'` ≥ 1, `m1` bleibt `weg`.
  - tom mit `wiederherstellen: True` → 403 „Wiederherstellen ist für dich nicht freigegeben.“, Konflikt angelegt.
  - paula mit Kennzeichen → 200, `m1` sichtbar, `text == 'x'`.
  - paula mit `rechte.anlagen=['a1']`, gelöschte Prüfung an `a9` mit Kennzeichen → 403 „Diese Anlage ist für dich nicht freigegeben.“
  - laufende Prüfung von tom verworfen (`weg`), tom mit Kennzeichen → 403; paula → 200.
  - Review Focus 1: `POST /api/abgleichsdatei` mit einer Änderung an gelöschtem `m1` ohne Kennzeichen → `m1` bleibt `weg`, Konflikt angelegt.
- [ ] `python3 tests/server_test_wiederherstellen.py` → FAIL (Wiederbeleben gelingt).
- [ ] Umsetzen; Test in `tests/alle.sh` eintragen.
- [ ] Test, `python3 tests/server_test_v19.py`, `python3 tests/sicherheit_test.py` → PASS. Commit `Gelöschte Datensätze: Wiederherstellen nur mit Kennzeichen und Löschrecht`.

### Task P1-4: Gerät und Kopplung – Kennzeichen `wiederherstellen` (P1.2)

**Files:**
- Modify: `web/js/speicher.js` (`speichere`, neu `wiederherstellen`, `ausstehend`, `senden`, `abgleichsdatei`), `lib/kopplung.py` (`hub_aus`, `merken`, `senden`)
- Test: `tests/speicher_test.mjs` (neu; lädt `speicher.js` wie `tests/import_uebernahme_test.mjs` Zeile 342 ff.), `tests/kopplung_test.py` (neuer Fall)

**Interfaces:**
- Produces:
  - `wiederherstellen(art, id, felder) → id`: setzt Felder, `r.weg = false`, `r.wiederDirty = true`.
  - `ausstehend(max = Infinity) → [{ id, art, basis, felder, weg?, wiederherstellen? }]`; `senden()` und `abgleichsdatei()` bauen ihre Pakete nur noch daraus. `wiederDirty` wird mit dem Ergebnis gelöscht.
  - `speichere()` ändert `r.weg` nicht mehr.
  - `hub_aus.extra TEXT` (JSON `{wiederherstellen?, listenBasis?}`, Spalte per `ALTER TABLE` in `schema_nach`); `merken(d, aend)` speichert sie; `senden()` behandelt Zeilen mit `extra` als `heikel` und legt `extra` auf das Paket.

- [ ] Tests:
  - `speicher_test.mjs`: Datensatz `{id:'m1', weg:true, v:5}` einsetzen (`__einsetzen` nur im Testmodul), `speichere('mangel','m1',{text:'x'})` → `hol('m1') === null`, `ausstehend()[0]` hat `felder.text === 'x'` und kein `wiederherstellen`; danach `wiederherstellen('mangel','m1',{text:'y'})` → `hol('m1').text === 'y'`, `ausstehend()[0].wiederherstellen === true`.
  - `kopplung_test.py`: Gerät gekoppelt (tom); Admin löscht `m1` am Server; Gerät ändert `m1` offline; Abgleich → Gerät meldet „Vom Server nicht übernommen“, Server-Konflikt da, `m1` am Server weiter `weg`. Ein zweiter Durchlauf mit paula und `wiederherstellen: true` über `/api/sync` des Geräts → am Server sichtbar.
- [ ] `node tests/speicher_test.mjs`, `python3 tests/kopplung_test.py` → FAIL.
- [ ] Umsetzen. Toast bei der Ablehnung bleibt `'Nicht übernommen: ' + f.fehler`.
- [ ] Beide Tests, `node tests/import_uebernahme_test.mjs` → PASS. Commit `Gerät: Wiederherstellen ausdrücklich, Kennzeichen über gekoppelte Geräte`.

### Task P1-5: „Eintrag wiederherstellen“ in Einstellungen › Konflikte (P1.2)

**Files:**
- Modify: `web/js/fach.js` (`LOESCHEN`, `darfLoeschen`), `web/js/einstellungen.js` (`konflikte`, neu `A.kfWiederherstellen`)
- Test: `tests/fach_test.mjs`, `tests/browser_liste1412.py` Teil `wiederherstellen` (neu)

**Interfaces:**
- Produces: `F.LOESCHEN` = Kopie von `LOESCHEN` aus `server.py`; `F.darfLoeschen(art) → bool` = `stufe() >= (LOESCHEN[art] ?? 1)` (alle Arten ohne Eintrag haben `SCHREIBEN` 1).
- `A.kfWiederherstellen` (data-ds = Datensatz-Id): sammelt alle offenen Konflikte dieses Datensatzes, ruft `wiederherstellen(art, id, {feld: JSON.parse(verworfen)…})` und markiert sie erledigt.

- [ ] Tests:
  - `fach_test.mjs`: `F.LOESCHEN` gleicht dem per Regex aus `server.py` gelesenen `LOESCHEN = {…}` (Schlüssel und Werte).
  - Browser: Mangel löschen (Admin am Server), Projektleiter-Sitzung ändert ihn offline → Konfliktzeile hat Knopf „Eintrag wiederherstellen“ statt „Verworfenen übernehmen“; Klick → Mangel wieder sichtbar mit dem Text. Als Techniker fehlt der Knopf.
- [ ] FAIL → umsetzen → `node tests/fach_test.mjs`, `python3 tests/browser_liste1412.py wiederherstellen` → PASS. Commit.

### Task P1-6: Zwischenspeicher für `sicht()` (P1.3)

**Files:**
- Modify: `server.py` (`sicht`, `sicht_filter`, `zusammenfuehren`, Benutzer-Endpunkt `benutzer`), `tests/alle.sh`
- Test: `tests/server_test_sicht.py` (neu; Teil 1 **im Prozess**: `import server as S`, `S.cfg["daten"] = <tmp>`, `S.db_start()`, Änderungen direkt über `S.zusammenfuehren`; Teil 2 über `Umgebung` aus `sicherheit_test.py`)

**Interfaces:**
- Produces:
  - `_sicht_rechnen(d, ich, geraet)` (bisheriger Rumpf), `sicht()` = Zwischenspeicher darum; `_sicht_filter_rechnen` ebenso.
  - Schlüssel `(ich["id"], ich["rolle"], sha1(rechte), umfang, frozenset(plus), date.today(), sicht_stand)`; für `sicht_filter` zusätzlich `sha1(sorted(V))`.
  - `SICHT_ARTEN = {"anlage","objekt","kunde","auftrag","termin","pruefung","einsatz","person"}`; `sicht_stand_erhoehen(d)` erhöht `meta.sicht_stand` bei Schreiben dieser Arten, bei `einstellung` `listen`/`vorgaben` und im Benutzer-Endpunkt (Rolle, `rechte`, Name, Löschen).
  - `OrderedDict`, höchstens 64 Einträge, geschützt mit `schreib_sperre`.

- [ ] Test:
  - Zähler-Wrapper um `S._sicht_rechnen`; 300 Änderungen `art:'marker'` an `a1` als tom → genau **1** Berechnung.
  - Danach Änderung `anlage.techniker` von a1 auf „Paula“ → nächste `sicht()` rechnet neu, `a1 not in sicht(d, tom)`.
  - Review Focus 2 (Teil 2): tom ruft a1 ab (Zwischenspeicher gefüllt); Admin `PUT /api/benutzer/<tom>` mit `rechte: {"anlagen": ["a2"]}` → tom ändert a1 → 403 „Diese Anlage ist für dich nicht freigegeben.“
- [ ] `python3 tests/server_test_sicht.py` → FAIL. Umsetzen, eintragen.
- [ ] Test, `python3 tests/server_test_v19.py`, `python3 tests/server_test_personen.py`, `python3 tests/sicherheit_test.py` → PASS. `python3 tests/speicher_last.py` vorher/nachher, Werte für den Pull Request notieren. Commit.

### Task P1-7: Gleicher Namensschlüssel zweier Konten (P1.4)

**Files:**
- Modify: `server.py` (`meine_namen`), `web/js/personen.js` (`meineNamen`), `web/js/einstellungen.js` (`technikerAnsicht`), Aufrufer von `meineNamen` (`vorortui.js`, `meinbereich.js`) bekommen die Kontenliste aus dem Techniker-Cache
- Test: `tests/server_test_personen.py`, `tests/personen_test.mjs`

**Interfaces:**
- Produces:
  - `meine_namen(d, ich)`: Kontoname nur, wenn kein anderes aktives Konto denselben `ST.schluessel` hat und keine Person mit diesem Namen/Alias einem anderen Konto zugeordnet ist.
  - `meineNamen(konto, personen, konten = null) → Set` mit derselben Regel; `konten = null` → Kontoname zählt (Server maßgeblich).
  - `namenMehrdeutig(konto, personen, konten) → bool` (in `personen.js`), Marke „⚠ Name mehrdeutig – bitte eine Person zuordnen“.

- [ ] Tests:
  - Server: Konten „Jan Müller“ (tom) und „Mueller Jan“ (bob), Anlagen `a1.techniker='Jan Müller'`, beide mit `zugewiesen` → `sicht(tom)` und `sicht(bob)` enthalten `a1` **nicht**; Person „Jan Müller“ mit `konto=tom` → `a1 in sicht(tom)`, nicht in `sicht(bob)`.
  - Node: dieselben Fälle für `meineNamen`; `namenMehrdeutig` true für beide ohne Person.
- [ ] FAIL → umsetzen (Marke in der Technikerliste) → beide Tests, `python3 tests/browser_mein.py seite` → PASS. Commit.

### Task P1-8: Kleinigkeiten A und B (P1.5)

**Files:**
- Modify: `web/js/chipstand.js` (`chipEingang`: `fehler: S.fehler || g.fehler`), `web/js/planeditor.js` (`min-height` bei `error` des Bildes zurücksetzen), `web/js/dokumenteditor.js` (`dokLink`, `RA.herkunft`), `web/js/personen.js` (`zusammenfuehrenPlan`), `server.py` (`zusammenfuehren`: Kürzel-Länge nur bei Änderung; Person mit Konto: `name`/`zusammengefuehrt` nur Administrator)
- Test: `tests/chipstand_test.mjs`, `tests/dokument_test.mjs` bzw. neuer reiner Helfer-Test, `tests/personen_test.mjs`, `tests/server_test_personen.py`, `tests/browser_liste1412.py` Teil `planeditor`

**Interfaces:**
- Produces: `herkunftLesen(hash) → string` und `herkunftAnhaengen(id, von) → '#/dokument/<id>?zurueck=<encodeURIComponent(von)>'` (in `dokumenteditor.js`, exportiert, ohne `URLSearchParams`; `URIError` → `''`).
- Hinweis: `S.keinServer` gibt es nicht mehr (A1 ist durch `chipEingang` ersetzt); A1 wird mit dem Test „nurLokal + Fehler“ geschlossen. B1 (Feldprüfung `person`) steht schon in `stamm_pruefen` (Z. 479–491); hier nur der fehlende Test.

- [ ] Tests:
  - `chipZustand(chipEingang({fehler:''}, {gekoppelt:true, netz:true, fehler:'Server antwortet nicht'})).k === 'rot'`; `chipZustand({nurLokal:true, fehler:'x'}).k === 'grau'`.
  - `herkunftLesen(herkunftAnhaengen('d1', '#/anlage/a&b+c/x'))` === `'#/anlage/a&b+c/x'`; `herkunftLesen('#/dokument/d1?zurueck=%E0')` === `''`.
  - `zusammenfuehrenPlan('Hans Müller', ['MÜLLER HANS'], {pruefung:[{id:'p1', techniker:['MÜLLER HANS','Eva','Eva']}]})` → `techniker` `['Hans Müller','Eva','Eva']` (unbeteiligte Dublette bleibt).
  - Server: `person` mit `aliase: 'x'` → 400, mit `konto: 'a b'` → 400; Projektleiter setzt `name` an Person mit `konto` → 403; Person mit Altdaten-Kürzel von 25 Zeichen, Projektleiter ändert nur `aktiv` (Kürzel unverändert mitgesendet) → 200.
  - Browser: Planbild-Route auf 404 → `#pl-flaeche` hat nach dem Fehler kein `min-height`.
- [ ] FAIL → umsetzen → genannte Tests PASS. Commit `Kleinigkeiten aus dem 14.12.: Sync-Symbol, Planbild, Herkunft, Personen`.

### Task P1-9: Kleinigkeiten C (P1.5)

**Files:**
- Modify: `web/js/vorortui.js` (`ziel`; Dialog ✎: „Eintrag löschen“), `web/js/vorort.js` (`zeilen`: Stunden je Tag und Techniker einmal), `web/js/auftragsbuch.js` (Marke Priorität/Frist), `web/js/meinbereich.js` (Suche 200 ms verzögert), `web/js/pruefung.js` (Abschluss eigenständiger Prüfung schließt offene `vo_*`)
- Test: `tests/vorort_test.mjs`, `tests/meinliste_test.mjs` (Testaussage C5 korrigieren), `tests/browser_mein.py` Teile `beenden`, `zeiten`

**Interfaces:**
- Produces:
  - `ziel(quelle, id)`: Vorgang mit `auftrag`, der lokal fehlt → `null`; Aufrufer zeigt „Auftrag noch nicht geladen – bitte abgleichen“.
  - `offeneSchliessen(v, bisZeit: 'HH:MM') → felder` in `vorort.js` (rein): alle `vo_*` mit `bis === ''` bekommen `bis`.
  - Löschen im Dialog: Rückfrage „Eintrag löschen?“, schreibt `{…eintrag, weg: true}`; `eintraege()` überspringt `weg`.

- [ ] Tests:
  - Node: zwei `vo_*` am 15.12. für Anna, eine Stundenbuchung 4 h → `zeilen()` zeigt die 4 h nur in der ersten Zeile, `summe().stunden === 4`; `offeneSchliessen` schließt Einträge zweier Techniker; Eintrag mit `weg:true` fehlt in `eintraege`.
  - `meinliste_test.mjs`: Aussage „Standard ohne Parameter“ prüft beide Hälften einzeln.
  - Browser `beenden`: je ein Pfad von `vorgangBeenden` (Abbruch, IBN, Einsatz, Auftrag fertig, Archiv) setzt `bis` am offenen Eintrag; `zeiten`: Löschen über ✎ entfernt die Zeile; Auftragsliste zeigt Marke „dringend“.
- [ ] FAIL → umsetzen (nebenbei: toter Zweig der Ende-Spalte, Neuzeichnen nach Abbrechen) → `node tests/vorort_test.mjs`, `node tests/meinliste_test.mjs`, `python3 tests/browser_mein.py beenden zeiten seite` → PASS. Commit.

### Task P1-10: Kleinigkeiten D und E (P1.5)

**Files:**
- Modify: `web/js/anlage.js` (Typauswahl; `katName` offline aus `web/geraetetypen.json` im Cache von `web/sw.js`), `web/js/geraete.js` (`typenFuer`, `steuerAusGeraet`), `web/js/ibnanlage.js` (`listeDialog`: Gerät merkt `steuerId`), `web/js/blockschaltbild.js` (`bildAusAnlage` ohne Rückfall, `hinweise` nicht im gespeicherten Bild, `tnFeld`), `web/js/dokumenteditor.js` (Bild ohne `hinweise` speichern), `web/js/steuergruppen.js` (`vorschlag`: „Steuergruppe 1“, „Steuergruppe 2“), `web/js/bsbeditor.js` (Kante Netzteil → Modul öffnet `kanteDialog`)
- Test: `tests/geraete_test.mjs`, `tests/blockschaltbild_test.mjs`, `tests/steuergruppen_test.mjs`, `tests/browser_geraete.py` Teil `typwahl` (neu)

**Interfaces:**
- Produces:
  - `typenFuer(katalog, { kat, unterart, hersteller, suche }, eigene = []) → []`, wenn weder `hersteller` noch `suche`.
  - `steuerAusGeraet(g, vorhandene) → { gruppe, art, anz?, id? }`: hat `g.steuerId` und gibt es den Eintrag (nicht `weg`), wird er umbenannt (gleiche `id`); ist er `weg`, nur bei erneutem Setzen von `alsSteuer` neu.
  - `tnFelder(teilnehmer) → Map<"Z|R", feld>`: bei Kollision `_2`, `_3` (Länge ≤ 40).
  - `bildAusAnlage(a, tn, { fwp })` ohne `fwp` → keine Standardkette, `hinweise: [KEINE_FWP]` nur im Rückgabewert.

- [ ] Tests:
  - `typenFuer(K, {kat:'melder'})` → `[]`; `typenFuer(K, {kat:'melder', suche:'ORM'}).length > 0` (`K` = `web/geraetetypen.json`).
  - `steuerAusGeraet({bez:'Lüftung neu', alsSteuer:true, steuerId:'s1'}, [{id:'s1', gruppe:'Lüftung'}])` → `{id:'s1', gruppe:'Lüftung neu', …}`.
  - `tnFelder` für Zentralen „1-A“ und „1A“ Ring 1 → `tn_1A_1` und `tn_1A_1_2`.
  - `vorschlag` mit zwei namenlosen Einzelsteuerungen → Gruppen „Steuergruppe 1“, „Steuergruppe 2“.
  - `bildAusAnlage(a, [], {})` → keine Knoten FAT/FBF/ÜE, `hinweise` = `['Keine Feuerwehrperipherie erfasst']`.
  - Browser `typwahl`: Freitext-Hersteller „Muster AG“ bleibt nach Typwahl; Typ bleibt beim Wechsel der Unterart, solange er passt; offline (`set_offline`) zeigt die Geräteliste „Feuerwehrperipherie“ statt „Sonstige“; Klick auf Kante Netzteil → Modul öffnet den Kabeldialog.
- [ ] FAIL → umsetzen → genannte Tests, `python3 tests/browser_blockschaltbild.py` → PASS. Commit.

### Task P1-11: `steuerId` und Modulverweis nach Import (P1.6)

**Files:**
- Modify: `web/js/steuergruppen.js` (neu `steuerId`, `fnv1a`), `web/js/ibnanlage.js` (`A.sgFreigeben` nutzt `steuerId`), `web/js/blockschaltbild.js` (neu `modulVerweisNeu`), `web/js/bsbeditor.js` bzw. `web/js/ibnanlage.js` (Ringliste: Hinweis mit Modulauswahl)
- Test: `tests/steuergruppen_test.mjs`, `tests/blockschaltbild_test.mjs`, `tests/browser_geraete.py` Teil `steuervorschlag`

**Interfaces:**
- Produces:
  - `fnv1a(text) → string` (FNV-1a-32, Basis 36); `steuerId(tnk: string[] | string, belegt = new Map()) → 'sg' + fnv1a(sortierte Schlüssel mit '\n')`; ist die Id in `belegt` mit anderen Mitgliedern, Zusatz `-2`, `-3`. Länge ≤ 14.
  - `modulVerweisNeu(netz: {modul}, teilnehmer) → { modul } | { hinweis: 'Modul nicht gefunden – bitte neu zuordnen', auswahl: [modulRef] } | null` (null = Verweis passt). Sucht in **derselben Zentrale** genau ein Modul mit derselben Adresse; geänderte Adresse wird nicht geraten.

- [ ] Tests:
  - `steuerId(['Z1|1|5','Z1|1|3']) === steuerId('Z1|1|3\nZ1|1|5')`, beginnt mit `sg`, Länge ≤ 14; Kollision mit `belegt` → endet auf `-2`.
  - Verweis `tn_Z1_1#97`, neuer Import benennt Ring „Loop 1“ → `{ modul: 'tn_Z1_Loop1#97' }`; zwei Module 97 in Z1 → `hinweis`; Adresse 98 statt 97 → `hinweis`.
  - Browser: zweimal „Freigeben“ desselben Vorschlags auf zwei Sitzungen → genau ein Feld `el_steuer_sg…`.
- [ ] FAIL → umsetzen (Ringliste zeigt „⚠ Modul nicht gefunden – bitte neu zuordnen“ mit `<select>` der Module; eindeutiger Fall passt `el_netz_<id>` bzw. `a.netz` still an) → PASS. Commit.

### Task P1-12: Prüfungen „doppelte Schaltflächen“ und weitere Zustandswechsel (P1.7)

**Files:**
- Modify: `tests/layout_pruefer.py` (neu `doppelte_knoepfe`), `tests/layout_rundgang.py` (`gezielt`/`zustaende`), betroffene Ansichten in `web/js/` je nach Befund

**Interfaces:**
- Produces: `doppelte_knoepfe(pg, ausnahmen=AUSNAHMEN) → [str]` (Befunde „<Seite>: <Text> (data-a=…) zweimal“); `AUSNAHMEN = {"▲", "▼", "×", "✎"}`.

- [ ] Test: `doppelte_knoepfe` gegen eine statische Testseite (`pg.set_content`) mit zwei gleichen `data-a="x" data-id="1"`-Knöpfen → 1 Befund; mit verschiedenem `data-id` → 0. Rundgang ruft sie je Seite auf; acht neue `zustandswechsel(pg, <Leiste>, <Aktion>)`-Zeilen: Steuergruppen-Dialog schließen, Netzteile Zeile wählen, IBN › Anlage Reiter wechseln, Mein Bereich Filter Stand, Kalender Woche vor/zurück, Wiki Kategorie wählen, Einstellungen › Benutzer › Techniker Auswahl, Ringliste ▲/▼.
- [ ] `python3 tests/browser_ueberlappung.py` → FAIL bzw. Befunde; jeden Befund in der Ansicht beheben, Liste für den Pull Request führen.
- [ ] `python3 tests/browser_ueberlappung.py`, `python3 tests/browser_layout.py` → PASS. Commit.

### Task P1-13: Entf im Plan-Editor und Marker-Messwerte beim Start der IBN (P1.7)

**Files:**
- Modify: `web/js/planeditor.js` (Tastendruck), `web/js/tasten.js` (Hilfe), `web/js/messung.js` (neu `markerUebernahme`), `web/js/ibn.js` (Startdialog)
- Test: `tests/messung_test.mjs` (bzw. vorhandener Messungstest), `tests/browser_planeditor_vor.py`, `tests/browser_messung.py`

**Interfaces:**
- Produces: `markerUebernahme(marker, messpunkte, pid) → { neu: [{ art, nr, ort, werte, pruefung, marker }], marker: [id] }` – nur Messpunkt-Marker mit Werten und ohne `pruefung`; gleiche `art`+`nr` nicht doppelt.

- [ ] Tests:
  - Node: drei Marker (einer ohne Werte, einer mit `pruefung`, einer gültig) → `neu.length === 1`; vorhandener Messpunkt gleicher Art/Nr. → `neu.length === 0`.
  - Browser: ein Marker gewählt, Fokus auf der Fläche, **Entf** → Rückfrage „Marker entfernen?“ → Marker weg; in einem Eingabefeld löscht Entf nichts; Hilfe „?“ nennt „Entf“. IBN starten an Anlage mit Messmarker → Dialog „1 Messpunkte mit Werten von den Plänen in die Messliste übernehmen?“ → „Übernehmen“ legt `messpunkt` an, Marker hat `pruefung`.
- [ ] FAIL → umsetzen → PASS. Commit.

### Task P1-14: Abschluss Paket P1 (P1.8)
- [ ] `docs/TODO.md`: Melderprüfung (Festlegungen 1–8), TAB Hameln-Pyrmont (Stand wie `web/tab.json`), Checkliste Unterweisung/Übergabe nach „Erledigt“; in `docs/superpowers/plans/2026-12-13-melderpruefung-plan.md` „bestätigt am 15.12.2026“ vermerken; Paket-E-Grenzen und übernommene „Geplant“-Einträge mit Verweis auf P1–P6 umschreiben.
- [ ] `AENDERUNGEN.md` (Abschnitt „Korrekturen 15.12.2026“).
- [ ] `bash tests/alle.sh --browser` grün; Push; Pull Request „Korrekturen vom 15.12.2026“ mit CI-Ursache (P1-2), Messwerten (P1-6), Liste der behobenen Doppel (P1-12) und den F-Punkten der Tabelle P1.5 mit Grund.

---

## Paket P2 – Gegenüberstellung der Steuergruppen (`feature/steuergruppen-abgleich`, von `main` nach Merge von P1)

### Task P2-1: Reine Logik der Gegenüberstellung

**Files:**
- Modify: `web/js/steuergruppen.js`
- Test: `tests/steuergruppen_test.mjs`

**Interfaces:**
- Consumes: P1-11 `steuerId`.
- Produces:
  - `textWoerter(text) → string[]`: klein, ä→ae, ö→oe, ü→ue, ß→ss, Punkte/Bindestriche weg.
  - `textAehnlich(a: {gruppe, orte, art}, b) → number`: gemeinsame Wörter / Wörter der kürzeren Seite; Wörter passen bei Gleichheit oder Präfix mit kürzerem ≥ 2 Zeichen; gleiche `art` +0,2, ungleiche −0,3. Vergleichstext = `gruppe` + `textanfang` jeder Ortszeile. Konstante `SCHWELLE = 0.6`.
  - `gegenueberstellung(vorschlag, vorhandene, tn) → { zuordnung: [{ vid, wahl: 'neu'|'zu'|'ignorieren', ziel?, grund, wert }], nurAnlage: [id] }`. Reihenfolge: größte Überschneidung in `tnk` (Grund „gleiche Teilnehmer“), sonst Ähnlichkeit ≥ 0,6 (Grund „ähnlicher Name: <gruppe>“; Gleichstand → passendere `anz`), sonst „neu“. `nurAnlage` = vorhandene ohne Überschneidung und ohne Zuordnung.
  - `zuordnenAnwenden(gruppe, vorschlagGruppe, tn, { anzOrte }) → gruppe`: `tnk` vereinigt; mit `anzOrte` `anz = max(anz, Mitglieder nach Vereinigung)` und fehlende Orte angehängt; `gruppe`, `art`, `bem`, `bed`, `durch`, `anschluss`, `kontakt` nie geändert.

- [ ] Tests:
  - Vorschlag „SIR. OG“ (Art Sirene/Akustik, 3 Mitglieder) ↔ vorhanden „Sirenen OG“ (Sirene/Akustik, Orte „Flur OG links“) → `wahl 'zu'`, `grund` beginnt „ähnlicher Name“.
  - Blitzleuchte „BL OG“ ↔ „Sirenen OG“ → `'neu'`.
  - Vorschlag teilt `tnk` mit Gruppe X, Text passt zu Y → `ziel` X, Grund „gleiche Teilnehmer“.
  - Vorhandene Gruppe „Steuerung Zentrale“ ohne `tnk` und ohne Treffer → in `nurAnlage`.
  - `zuordnenAnwenden({gruppe:'Sirenen OG', art:'Sirene/Akustik', bem:'Handanlage', bed:'MG 1', anz:2, orte:'A\nB'}, v, tn, {anzOrte:false})` → nur `tnk` neu; mit `anzOrte:true` → `anz 3`, `orte` beginnt `'A\nB\n'`.
- [ ] FAIL → implementieren → `node tests/steuergruppen_test.mjs` PASS. Commit.

### Task P2-2: `anlage.steuer` je Id zusammenführen (`listenBasis`)

**Files:**
- Modify: `server.py` (`LISTEN_JE_ID`, `zusammenfuehren`), `web/js/speicher.js` (`speichere`, `ausstehend`), `lib/kopplung.py` (`extra.listenBasis` aus P1-4), `tests/alle.sh`
- Test: `tests/server_test_listen.py` (neu), `tests/speicher_test.mjs`

**Interfaces:**
- Consumes: P1-4 `ausstehend`, `hub_aus.extra`.
- Produces:
  - `LISTEN_JE_ID = {("anlage", "steuer")}`; `liste_je_id(server_liste, geraet_liste, basis_ids) → (liste, konflikt_eintraege)`: Ergebnis = Gerät + Server-Einträge, deren Id weder in Gerät noch in `basis_ids`; gleiche Id → Gerät gewinnt, Server-Eintrag als Konflikt. Greift nur bei `fv[k] > basis` und vorhandenem `aend["listenBasis"][k]`.
  - `speicher.js`: `LISTEN_JE_ID = { anlage: ['steuer'] }`; beim ersten Ändern merkt `r.listenBasis[k]` die Ids des letzten Server-Stands; `ausstehend()` sendet `listenBasis`, gelöscht mit dem Ergebnis.

- [ ] Tests:
  - Server: a1 `steuer=[X]`; Gerät A sendet `[X, Y]` mit `listenBasis {steuer:['X']}`, Gerät B (gleiche Basis) `[X, Z]` → Ergebnis enthält X, Y, Z.
  - A entfernt X (`[]`, Basis `['X']`), B hängt Y an → Ergebnis `[Y]`.
  - Review Focus 3: B ohne `listenBasis` → heutiges Verhalten (B gewinnt, Konflikt angelegt), Status 200.
  - Node: `speichere('anlage','a1',{steuer:[…]})` zweimal → `ausstehend()[0].listenBasis.steuer` = Ids des ersten Stands.
- [ ] FAIL → umsetzen, eintragen → `python3 tests/server_test_listen.py`, `node tests/speicher_test.mjs`, `python3 tests/kopplung_test.py` → PASS. Commit.

### Task P2-3: Karte „Steuergruppen: Import und Anlage“ in der IBN

**Files:**
- Modify: `web/js/ibnanlage.js` (`vorschlagKarte`, `A.sgFreigeben` → `A.sgUebernehmen`, neu `A.sgWahl`, `A.sgAnzOrte`, `listenUebernahme`, `listeEntwurf` zeigt „Bestand · ergänzt“), `web/js/importe.js` (`vorschlagVon`: Teilnehmer aus `sgi` ausschließen), `web/app.css`
- Test: `tests/browser_steuerabgleich.py` (neu, Gerüst `ibn_helfer.py`), `tests/beispieldaten/steuerabgleich_hekatron.csv` (erfunden, drei Signalgeber „SIR. OG …“, eine Steuerung)

**Interfaces:**
- Consumes: P2-1, P1-11.
- Produces:
  - `sgv.zuordnung` (Ergebnis von `gegenueberstellung`, vom Benutzer änderbar) und `sgv.anzOrte: bool` im Feld `sgv`.
  - `A.sgUebernehmen`: „neu“ → `el_steuer_<steuerId(tnk)>`; „zu“ Entwurfsgruppe → `el_steuer_<id>` mit `zuordnenAnwenden`; „zu“ Bestandsgruppe → `ez_steuer_<id> = { tnk, anz?, orte? }`; „ignorieren“ → `sgi` (Liste der Schlüssel) ergänzt; danach `sgv.gruppen = []`. „Verwerfen“ bleibt; der Hilfetext der Karte beschreibt Zuordnung und „Übernehmen“.
  - `listenUebernahme(p, a)`: wendet `ez_steuer_<id>` nach Id mit `zuordnenAnwenden` auf `a.steuer` an.

- [ ] Browsertest Teil `ibn`:
  - Anlage mit Handgruppe „Sirenen OG“ (Sirene/Akustik, zwei Orte, `bem` „Handanlage“) und Steuergruppe „Steuerung Zentrale“; IBN, Import der Beispieldatei.
  - Karte `#sg-vorschlag` hat Titel „Steuergruppen: Import und Anlage“, Auswahl „zu bestehender Gruppe Sirenen OG“ vorbelegt, Block „Nicht im Import – bleibt unverändert (z. B. Steuerung direkt an der Zentrale)“ nennt „Steuerung Zentrale“.
  - Ortstext `<b>x</b>` aus der Datei erscheint als Text (kein `b`-Element).
  - „Übernehmen“ → Feld `ez_steuer_<id>` an der Prüfung; nach Abschluss der IBN genau **eine** Sirenen-Gruppe in `a.steuer`, `bem` und Orte unverändert, `tnk` gefüllt; „Steuerung Zentrale“ unverändert.
  - Erneuter Import → keine Karte.
- [ ] FAIL → umsetzen → `python3 tests/browser_steuerabgleich.py ibn`, `python3 tests/browser_geraete.py steuervorschlag`, `python3 tests/browser_ibn_import.py` → PASS (Anpassungen am bestehenden `steuervorschlag` wegen „Freigeben“ → „Übernehmen“ begründen). Commit.

### Task P2-4: Vorschlag auch in Anlagentechnik

**Files:**
- Modify: `web/js/importe.js` (`melderImportDialog` ohne `pid`, `vorschlagSpeichern(ziel: {art:'pruefung'|'anlage', id}, …)`), `web/js/anlage.js` (Reiter Steuergruppen: Karte aus `a.sgv`), `web/js/ibnanlage.js` (`vorschlagKarte` und Aktionen für beide Ziele)
- Test: `tests/browser_steuerabgleich.py` Teil `anlage`

**Interfaces:**
- Consumes: P2-2 (`listenBasis` greift automatisch), P2-3 Aktionen.
- Produces: `a.sgv`, `a.sgi`; „Übernehmen“ schreibt `a.steuer` (neue Einträge mit `steuerId` angehängt, ergänzte nach Id mit `zuordnenAnwenden`). Vorschlag nur, wenn `F.typInfo(a.typ).steuer`.

- [ ] Browsertest: dieselbe Anlage ohne IBN, Import in Anlagentechnik › Meldegruppen und Melder → Karte im Reiter Steuergruppen mit Vorbelegung; „Übernehmen“ → eine Sirenen-Gruppe, `bem` unverändert; „Steuerung Zentrale“ bleibt; erneuter Import → keine Karte; Anlagentyp ohne Steuergruppen → keine Karte.
- [ ] FAIL → umsetzen → `python3 tests/browser_steuerabgleich.py`, `python3 tests/browser_import.py` → PASS. Commit.

### Task P2-5: Abschluss Paket P2
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`; `bash tests/alle.sh --browser` grün; Push und Pull Request „Steuergruppen: Import und Anlage gegenüberstellen“.

---

## Paket P3 – Import-Hilfe im Wiki (`docs/wiki-import`, von `main` nach Merge von P2)

### Task P3-1: Sieben Wiki-Artikel

**Files:**
- Modify: `web/wiki.json` (`artikel`, `ausgabe` → `2026-12-15.1`, `stand` → `2026-12-15`)
- Test: `tests/wiki_test.mjs` (neu)

**Interfaces:**
- Produces: Artikel `bedienung-import`, `bedienung-import-esser`, `bedienung-import-hekatron`, `bedienung-import-hertek`, `bedienung-import-notifier-nf`, `bedienung-import-inspire`, `bedienung-import-tabellen`; Schema wie `bedienung-tasten` (`id, titel, kategorie:'bedienung', schlagworte, inhalt, quellen, status:'freigegeben', version:1, geaendert, autor:'Servicebuch', bezug:[], sort`). Je Herstellerartikel die Abschnitte „So bekommst du die Datei“, „Was das Servicebuch daraus liest“, „Häufige Fehler“; Inhalt und Titel wie Spec P3 (Tabelle und Aufzählungen), Exportschritte nur aus `docs/recherche/2026-12-15-export-herstellersoftware.md` umschrieben mit „Laut Importanleitung von 7systems/BMAcloud (Stand 2024) …; bitte mit der eigenen Softwareversion prüfen“, sonst „nach Handbuch des Herstellers exportieren; Datei unverändert hochladen“. Fehlermeldungen wörtlich aus `importe.js`/`lib/importe.py`.

- [ ] Test: JSON gültig; die sieben Ids mit `kategorie === 'bedienung'` und allen Pflichtfeldern; jeder `[[id]]` in allen Artikeln zeigt auf einen vorhandenen Artikel; jeder Herstellerartikel hat `quellen.length ≥ 1` und die drei Überschriften; `inhalt` von `bedienung-import-hertek` enthält „Alte Excel-Datei (.xls): bitte in Excel als .xlsx speichern“.
- [ ] FAIL → Artikel schreiben → `node tests/wiki_test.mjs` → PASS. Commit.

### Task P3-2: Tabulator-Erkennung und hilfreiche Fehlermeldung

**Files:**
- Modify: `web/js/importe.js` (Leserteil zwischen `const pad = n =>` und „Ende der übernommenen Leser“: `hvTab`, `importHinweis`; Aufruf in der Dateiauswahl `#mi-datei` und in `vorschau`), `lib/importe.py` (Meldungen von `ereignislog` und `melderquelle` mit „Anleitung: Wiki › Anlagendaten importieren“)
- Create: `tests/beispieldaten/hekatron_subscriber_tab.txt`, `tests/beispieldaten/hertek_teilnehmer_tab.txt` (erfunden)
- Test: `tests/leser_test.mjs` (Liste `this.L` um `hvTab`, `importHinweis` erweitern), `tests/importe_inspire_test.py` (Text der Servermeldung)

**Interfaces:**
- Produces:
  - `hvTab(text) → text | null`: Kopfzeile mit Tabulator und ohne `;` → Tabulatoren durch `;` ersetzt, sonst `null`; vor den Herstellerprüfungen versucht.
  - `importHinweis(text, name) → string`: Spuren in den ersten 4000 Zeichen (`Integral`, `TZ/Ring`, `tools 8000`, `Penta`, `Knoten`, `INSPIRE`, `NF5000`); bei Spur der erwartete Export, z. B. „Die Datei sieht nach Hekatron aus, ist aber keine Teilnehmerliste. Erwartet: Integral Analysis › Teilnehmerdaten › als CSV speichern. Anleitung: Wiki › Import: Hekatron.“; ohne Spur Kurzliste aller Exporte mit „Anleitung: Wiki › Anlagendaten importieren“.
  - Erkannter Tabellen-Rückfall mit Spur „Integral“ → `P.hin` „Hekatron-Meldergruppenexport: Spalten bitte prüfen“.

- [ ] Tests: `hvHekatron(hvTab(tab))` liefert dieselben Zeilen wie `hvHekatron` der `;`-Fassung; Hertek ebenso; `importHinweis('Integral … Meldergruppe', 'x.csv')` enthält „Teilnehmerdaten“ und „Wiki › Import: Hekatron“; ohne Spur enthält „Esser“ und „INSPIRE“; Server: `ereignislog(b"xyz")` wirft `ImportFehler` mit „Anleitung: Wiki“.
- [ ] FAIL → umsetzen → `node tests/leser_test.mjs`, `python3 tests/importe_inspire_test.py` → PASS. Commit.

### Task P3-3: Link „? Anleitung“ in den Dialogen

**Files:**
- Modify: `web/js/importe.js` (`melderImportDialog`, `ereignisImportDialog`), `web/js/kundenimport.js`, `web/js/wiki.js` (Zuordnung Hersteller → Artikel: `anleitungFuer(hersteller) → id`)
- Test: `tests/browser_import.py` (neuer Teil `anleitung`)

**Interfaces:**
- Produces: `<a class="anleitung" href="#/wiki/<id>" target="_blank" rel="noopener">? Anleitung</a>` im Dialogkopf; `anleitungFuer('Hekatron') === 'bedienung-import-hekatron'`, unbekannt → `'bedienung-import'`.

- [ ] Browsertest: Anlage mit Hersteller Hekatron, „Melder importieren“ → Link `href` endet `#/wiki/bedienung-import-hekatron`, `target="_blank"`; Öffnen in neuer Seite zeigt Titel „Import: Hekatron (Integral, IAC)“; Dialog bleibt offen. Ereignisspeicher- und Kundenlisten-Dialog haben den Link.
- [ ] FAIL → umsetzen → `python3 tests/browser_import.py anleitung` → PASS. Commit.

### Task P3-4: Abschluss Paket P3
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`; `bash tests/alle.sh --browser` grün; Push und Pull Request „Import-Anleitungen im Wiki“.

---

## Paket P4 – Zweiter Abschluss wird Revision (`feature/abschluss-revision`, von `main` nach Merge von P1; unabhängig von P5)

### Task P4-1: Regeln der Zusammenführung in Python und JS

**Files:**
- Create: `lib/revision2.py`, `web/js/abschluss.js` (rein; `revision.js` exportiert es weiter), `tests/beispieldaten/abschluesse_faelle.json`
- Modify: `tests/alle.sh`
- Test: `tests/revision2_test.py` (neu), `tests/abschluss_test.mjs` (neu) – beide lesen die Falldatei

**Interfaces:**
- Produces:
  - `abschluesse_zusammenfuehren(server: dict, geraet: dict) → (felder: dict, konflikte: [(feld, verworfen, behalten)], zusammenfassung: str)` und `abschluesseZusammenfuehren(server, geraet) → { felder, konflikte: [{feld, verworfen, behalten}], zusammenfassung }`.
  - `MANGELSTATUS = ["Defekt", "Eingeschränkt funktionsfähig", "Austausch erforderlich"]` (= `mangelstatus` in `web/katalog.json`), gleich in beiden; der Node-Test prüft die Gleichheit mit `katalog.json`.
  - Regeln wie Spec P4, Tabelle „Zusammenführen je Feld“: `m_*`/`u_*` je Nr. (späteres `ts`, `pos` nach `ts` neu, Vermerk `kette: 'zusammengeführt'`); `punkte`, `steuer`, `geraete`, `netz`, `bau`, `zusatz`, IBN-Abschnittsfelder je Schlüssel (Mangelstatus vor „ok“, sonst Gerät); `tage`, `techniker` sortierte Vereinigung; `neueMaengel` nach Id; `unterschriften`, `plaus`, `hinweise`, `abgleich` vom Gerät; `datum`, `abgeschlossen` spätere Zeit; `protokoll` nie im Ergebnis; `vo_*`, `no_*`, `el_*`, `ez_*` unverändert vom Gerät.
  - `zusammenfassung` z. B. „MG 3: 4 Melder vom zweiten Gerät; 2 abweichende Ergebnisse (siehe Konflikte)“.

- [ ] Falldatei mit mindestens: Melder disjunkt (MG 3, 4 Melder nur am Gerät), gleicher Melder verschiedene `e` (Gerät `ts` später → Gerät; Server später → Server, Konflikt), `punkte` „ok“ ↔ Mangelstatus → Mangel, `tage` vereinigt, `protokoll` am Gerät → fehlt im Ergebnis. Je Fall erwartete `felder`-Ausschnitte, Konfliktfelder, Zusammenfassung.
- [ ] `python3 tests/revision2_test.py`, `node tests/abschluss_test.mjs` → FAIL.
- [ ] Beide implementieren; Python-Test in `tests/alle.sh`.
- [ ] Beide → PASS. Commit `Zwei Abschlüsse: Regeln der Zusammenführung (Server und Gerät gleich)`.

### Task P4-2: Erkennung und Revision am Server

**Files:**
- Modify: `server.py` (`REV_GRUENDE` + „Zusammenführung zweier Abschlüsse“, `zusammenfuehren` vor `storno_pruefen`, Rückgabe `revision_zusammen`), `web/js/revision.js` (`REV_GRUENDE`), `tests/alle.sh`
- Test: `tests/server_test_abschluss.py` (neu)

**Interfaces:**
- Consumes: P4-1 `abschluesse_zusammenfuehren`.
- Produces:
  - `zweiter_abschluss(art, alt, felder, fv, basis) → bool`: `art in ("pruefung","einsatz")`, `alt.status == "abgeschlossen"`, nicht `storno`, kein `rev`, `felder.status == "abgeschlossen"`, `fv["status"] > basis`, kein `felder["rev"]`.
  - Ablauf: `rev_alt += [{nr: rev_nr or 1, html: alt.protokoll, bis: jetzt(), abgeschlossen}]`, `rev_nr += 1`, `rev_log += [{nr, zeit, von: ich.name, grund: "Zusammenführung zweier Abschlüsse", bem: zusammenfassung (+ " Anlagendaten aus zwei Abschlüssen – bitte prüfen" bei IBN)}]`, `protokoll_neu: True`, Konflikte mit `von = "zweiter Abschluss"`; Ergebnis `{…, "revision_zusammen": n}`.
  - Mängel: `mangel` mit gleicher `pruefung`, `bezug`, `text` wie ein älterer → `doppelt: <id>`, `status: "erledigt (doppelt)"` – beim Eintreffen und nachträglich beim Zusammenführen.

- [ ] Test:
  - A schließt Wartung `p1` ab (MG 1), B (Basis vor dem Abschluss) schließt mit MG 3 ab → 200, `rev_nr == 2`, `rev_alt[0].nr == 1`, Melder MG 1 und MG 3 vorhanden, `protokoll_neu is True`, `rev_log[-1].grund == "Zusammenführung zweier Abschlüsse"`, Ergebnis `revision_zusammen == 2`.
  - gleicher Melder verschieden → spätere `ts` gewinnt, Konflikt mit `von == "zweiter Abschluss"`.
  - B mit eigener Revision (`rev: {fertig: True}`) → bisheriger Ablauf (`sofort`).
  - stornierte Prüfung → 409 wie bisher.
  - Einsatz: zweiter Abschluss → Revision (Festlegung 4).
  - zwei Mängel mit gleichem `bezug`/`text` → der zweite `doppelt` und „erledigt (doppelt)“, keiner gelöscht.
- [ ] FAIL → umsetzen, eintragen → `python3 tests/server_test_abschluss.py`, `python3 tests/server_test.py`, `python3 tests/server_test_v16.py` → PASS. Commit.

### Task P4-3: Protokoll neu erzeugen – Ausnahme und Sperre

**Files:**
- Modify: `server.py` (`storno_pruefen` bzw. Aufrufer: bei `alt.protokoll_neu` sind genau `{"protokoll", "protokoll_neu"}` mit `protokoll_neu: None` erlaubt; Mail-Endpunkt `senden`: Protokoll mit `bezug` auf Datensatz mit `protokoll_neu` → 409 „Protokoll wird neu erstellt – bitte einen Moment“)
- Test: `tests/server_test_abschluss.py`

**Interfaces:**
- Produces: Ausnahme nur bei gesetztem `alt["protokoll_neu"]`, nur für diese zwei Felder, nur mit Schreibrecht und Sicht.

- [ ] Test:
  - Nach dem zweiten Abschluss: `{protokoll: '<html>', protokoll_neu: None}` → 200, `protokoll_neu` fehlt danach.
  - Ohne `protokoll_neu` am Server: `{protokoll: 'x'}` → 409.
  - Mit `protokoll_neu` am Server: `{protokoll: 'x', datum: '…'}` → 409.
  - Review Focus 4: Paket des zweiten Abschlusses enthält `protokoll` → Ergebnis-`protokoll` = altes HTML (R01 in `rev_alt`), `protokoll_neu is True`.
  - `POST /api/senden` mit `protokolle:[{bezug:'p1', html:'x'}]` während `protokoll_neu` → 409 mit dem Text.
- [ ] FAIL → umsetzen → PASS. Commit.

### Task P4-4: Gerät – Toast, Hinweis, Protokoll neu erzeugen

**Files:**
- Modify: `web/js/einstellungen.js` (`A.kfUebernehmen`: Konflikt an abgeschlossener Prüfung/Einsatz startet eine normale Revision über `revStart` mit dem Wert vorbelegt, statt direkt zu speichern), `web/js/speicher.js` (`senden`: Ergebnis mit `revision_zusammen` → Toast), `web/js/pruefung.js`, `web/js/ibn.js`, `web/js/einsatz.js` (Ansicht: Hinweis „Revision R0n wird gerade erstellt“, PDF/Mail gesperrt; bei `protokoll_neu` und `F.darf(1)` Protokoll mit `pruefungHtml`/`ibnHtml`/Einsatz-HTML erzeugen und `{protokoll, protokoll_neu: null}` speichern)
- Test: `tests/browser_abschluss.py` (neu, zwei Sitzungen nach Muster `tests/browser_kopplung.py`)

**Interfaces:**
- Produces: `protokollNeuErzeugen(art, x) → Promise<void>` in `revision.js` (einmal je Datensatz und Sitzung, Schutz gegen doppeltes Senden).
- Toast exakt: „Die Prüfung war auf einem anderen Gerät schon abgeschlossen. Deine Ergebnisse sind als Revision R0n zusammengeführt.“

- [ ] Browsertest: zwei Sitzungen, beide offline (`context.set_offline(True)`), beide schließen dieselbe Wartung mit verschiedenen Meldern ab; A online → abgeglichen; B online → Toast mit „Revision R02“; Ansicht zeigt Revisionszeile „R02 vom … – Zusammenführung zweier Abschlüsse · ersetzt R01“, unter „Frühere Fassungen“ R01; nach kurzer Zeit `protokoll` enthält Melder beider Sitzungen und `protokoll_neu` fehlt; Einstellungen › Konflikte (Projektleiter) zeigt Einträge, wenn Werte abwichen; „Verworfenen übernehmen“ dort öffnet „Protokoll bearbeiten“ (Prüfung in Revision R03).
- [ ] FAIL → umsetzen → `python3 tests/browser_abschluss.py`, `python3 tests/browser_pruefung2.py` → PASS. Commit.

### Task P4-5: Abschluss Paket P4
- [ ] `AENDERUNGEN.md`, `docs/TODO.md` (B2 nach „Erledigt“); `bash tests/alle.sh --browser` grün; Push und Pull Request „Zweiter Abschluss wird Revision“ mit den Festlegungen 2–4 zur Prüfung.

---

## Paket P5 – Blockschaltbild frei verschieben (`feature/blockschaltbild-frei`, von `main` nach Merge von P1; unabhängig von P4)

### Task P5-1: Feste Positionen im Layout

**Files:**
- Modify: `web/js/blockschaltbild.js` (`allgemeinSetzen`, `ringBlaetter`, Kantenführung; neu `posSetzen`, `posWeg`, `posAlleWeg`, `RASTER`)
- Test: `tests/blockschaltbild_test.mjs`

**Interfaces:**
- Produces:
  - `RASTER = 15`; `knoten.pos = { blatt, x, y }` (Blattkoordinaten in `BLATT` 1485 × 1050).
  - `posSetzen(bild, id, { blatt, x, y }, o = {}) → bild`: rundet auf `RASTER`, hält den Knoten im Rahmen und außerhalb des Schriftfelds; `blatt` eines anderen Blatts als das bisherige wird ignoriert (Blattwechsel nur über den Dialog „Auf Blatt …“ mit `o.blattWechsel = true`).
  - `posWeg(bild, id) → bild`; `posAlleWeg(bild, blatt) → bild`.
  - Layout: feste Knoten genau an `pos`; automatische Knoten, die einen festen überlappen, rücken in ihrer Reihe weiter. Kanten zu festen Knoten rechtwinklig: senkrecht aus dem Anschlusspunkt, waagerecht, senkrecht hinein.

- [ ] Tests:
  - Knoten FSD mit `pos {blatt:0, x:300, y:450}` → in `blaetter(bild)[0].svg` steht die Gruppe `.geraet[data-id="FSD"]` mit `transform`/Koordinaten 300/450.
  - `posSetzen(…, {x:307, y:452})` → `pos.x 300, pos.y 450`; `x: -50` → am linken Rand; Lage im Schriftfeld → oberhalb davon.
  - Automatischer Knoten an derselben Stelle → anderes `x`.
  - Kante zum festen Knoten: letzter Punkt des Pfads (`pfadStrecken`) = Anschlusspunkt des Knotens.
  - `blattKonflikte` meldet für das Beispiel keine neuen Überdeckungen.
- [ ] FAIL → implementieren → `node tests/blockschaltbild_test.mjs`, `node tests/bsb_regeln_test.mjs` → PASS. Commit.

### Task P5-2: Positionen bleiben beim Neu-Erzeugen

**Files:**
- Modify: `web/js/blockschaltbild.js` (`ringeNeuEinlesen`: `pos` mit übernehmen; neu `posUebernehmen(alt, neu)`), `web/js/dokumenteditor.js` bzw. `web/js/bsbeditor.js` (`bsbErzeugen` mit vorhandenem Bild ruft `posUebernehmen`)
- Test: `tests/blockschaltbild_test.mjs`

**Interfaces:**
- Produces: `posUebernehmen(altBild, neuBild) → neuBild`: `pos` für gleiche Knoten-Id; Ring-Teilnehmer über `modulRef(tnFeld(Z, R), adresse)`; Netzteile über `netzId`; entfallene Knoten verlieren ihre Position.

- [ ] Tests: Ring-Teilnehmer Z1/Ring 1/Adresse 7 mit `pos` → nach `ringeNeuEinlesen` mit neuer Reihenfolge im Ring und neuer Knoten-Id (gleicher Modulschlüssel `tn_Z1_1#7`) → `pos` erhalten; entfallener Teilnehmer → keine `pos` im Ergebnis; Netzteil mit `netzId` behält `pos`; `dokstand.neuerStand` kopiert `bild.knoten[].pos`.
- [ ] FAIL → umsetzen → PASS. Commit.

### Task P5-3: Bedienung – Ziehen, langer Druck, Tastatur

**Files:**
- Modify: `web/js/bsbeditor.js` (Zeigerereignisse Z. 131–137 erweitern; Dialog „Automatisch setzen“, „Auf Blatt …“; Werkzeugleiste „Alle automatisch“), `web/js/blockschaltbild.js` (`.geraet` mit `tabindex="0"`), `web/js/tasten.js` (Hilfe: Pfeiltasten, Umschalt+Pfeil, Pos1), `web/app.css` (Schatten `.bsb-schatten`)
- Test: `tests/browser_blockschaltbild.py`

**Interfaces:**
- Produces: Ziehen auf `.geraet` (Maus sofort, Finger nach 400 ms) zeigt `.bsb-schatten` am Rasterpunkt, `bildSetzen(posSetzen(…))` beim Loslassen; < 6 px = Klick (Dialog); Ziehen auf freier Fläche verschiebt weiter den Ausschnitt. Pfeil ± 15, Umschalt+Pfeil ± 75, Pos1 = `posWeg`.

- [ ] Browsertest:
  - Gerät mit der Maus um (100, 50) ziehen → nach Neuladen `pos` = gerundete Zielkoordinate, Gerät an derselben Stelle.
  - Gerät fokussieren, `ArrowRight` → `pos.x` + 15; `Shift+ArrowDown` → `pos.y` + 75; `Home` → keine `pos`.
  - Ziehen um 4 px öffnet den Gerätedialog.
  - Ziehen auf freier Fläche ändert `scrollLeft` des `#bsb-svg`, nicht `pos`.
  - `zustandswechsel(pg, '.bsb-werkzeug', <Ziehen>)` → keine Schaltfläche verschoben.
  - „Alle automatisch“ nach Rückfrage → keine `pos` auf dem Blatt.
- [ ] FAIL → umsetzen → `python3 tests/browser_blockschaltbild.py`, `python3 tests/browser_ueberlappung.py` → PASS. Commit.

### Task P5-4: Abschluss Paket P5
- [ ] `docs/TODO.md`: Vermerk „Symbole FSD/FSE/Blitzleuchte nach DIN 14034-6 prüfen, sobald die Norm vorliegt“; `AENDERUNGEN.md`; `bash tests/alle.sh --browser` grün; Push und Pull Request „Blockschaltbild: Geräte frei verschieben“.

---

## Paket P6 – Lagerverwaltung

Gemeinsam für alle Stufen (Spec P6 „Abbildung auf diese Codebasis“): Datenarten `artikel`, `lager`, `bewegung`, `reservierung`, `bestellung`, `anfrage`, `zaehlung`, `zuordnung`, `meldung` ohne Anlagenbezug; Regeln in `lib/lager.py`, aus `zusammenfuehren` aufgerufen; Bestand immer berechnet; Ids: `artikel` = `'a' + fnv1a(normalisiert(hersteller) + '|' + normalisiert(hnr))`, `bewegung` = `uid('b')`, Hauptlager `lager-haupt`.

### Stufe 1 – Kern (`feature/lager-1-kern`, von `main` nach Merge von P5)

#### Task P6-1: Bestand und Verfügbarkeit (Python und JS gleich)

**Files:**
- Create: `web/js/lagerbestand.js` (rein), `lib/lager.py` (zunächst nur Bestand), `tests/beispieldaten/lager_faelle.json`
- Modify: `tests/alle.sh`
- Test: `tests/lagerbestand_test.mjs`, `tests/lager_test.py` (beide lesen die Falldatei)

**Interfaces:**
- Produces:
  - `bestand(bewegungen, lagerId, artikelId) → number` / `bestand(bewegungen, lager_id, artikel_id) → int` (ebenso `frei` in beiden): Zugänge (`nach`) − Abgänge (`von`) mit `status in ('gebucht','bestaetigt')`; `unterwegs` zählt beim Absender als Abgang, beim Empfänger nicht; `klaerung` zählt nicht; Storno als Gegenbuchung.
  - `bestaende(bewegungen) → { [lager]: { [artikel]: n } }` (JS) für die Ansichten.
  - `frei(bewegungen, reservierungen, artikelId) → number` = Bestand `lager-haupt` − aktive Reservierungen.
  - `artikelId(hersteller, hnr) → 'a' + fnv1a(...)` (JS) / `artikel_id(...)` (Python), gleiche Normalisierung (klein, Leerzeichen und Bindestriche weg).
  - `buchungMoeglich(bewegungen, b) → { ok, da }` (JS): `ok:false`, wenn der lokale Bestand des Abgangslagers < `b.menge`.

- [ ] Falldatei: Wareneingang 10, Entnahme 3 → 7; Umbuchung 2 `unterwegs` → Haupt 5, Fahrzeug 0; bestätigt → Fahrzeug 2; Storno der Entnahme → Haupt 8; Klärungsbuchung 20 zählt nicht; Reservierung 4 aktiv → `frei` 4; `artikel_id('Hekatron','ORS 142')` gleich in beiden.
- [ ] FAIL → implementieren → `node tests/lagerbestand_test.mjs`, `python3 tests/lager_test.py` → PASS; Python-Test eintragen. Commit.

#### Task P6-2: Datenarten, Rechte und Regeln am Server

**Files:**
- Modify: `lib/lager.py` (`LAGER_ARTEN`, `lager_rechte`, `lager_darf`, `lager_regeln`, `lager_sichtbar`), `server.py` (`SCHREIBEN` Stufe 0 für alle Lager-Arten – die Prüfung macht allein `lager_regeln`; Aufruf von `lager_regeln` in `zusammenfuehren`, `lager_sichtbar` in `sync_holen`; `db_start` legt `lager-haupt` an; neuer Helfer `datensatz_anlegen(d, art, rid, felder, von="Servicebuch")` schreibt die von `lager_regeln` gelieferten `neue` Datensätze in derselben Transaktion), `tests/alle.sh`
- Test: `tests/server_test_lager.py` (neu)

**Interfaces:**
- Consumes: P6-1 `bestand`.
- Produces:
  - `RECHTE_VORGABE = {"Benutzer": ["sehen"], "Techniker": ["sehen","fahrzeug"], "Projektleiter": ["sehen","fahrzeug","alleFahrzeuge","verwalten","bestellen"], "Administrator": [alle sechs]}`; `lager_rechte(ich) → set` (aus `rechte.lager`, sonst Vorgabe); `lager_darf(ich, recht) → bool`.
  - `lager_regeln(d, art, alt, felder, ich, weg) → (felder, vom_server: set, neue: [aend])` – wirft `Fehler(403/409)`; `bewegung`: nur anlegen; danach nur `status` in den Übergängen `unterwegs→bestaetigt|abgelehnt`, `klaerung→gebucht` (nur `verwalten`, nur wenn Bestand reicht); `weg` → 409 für alle Lager-Arten außer `zuordnung` (`artikel` nur `aktiv: false`); `zeitServer` vom Server; Abgang unter 0 → `status: "klaerung"` und `meldung` an Buchenden und alle Konten mit `verwalten` („Bestand reicht nicht – bitte Korrektur“). Tabelle „Bewegungsarten und Regeln“ der Spec für `wareneingang`, `entnahme`, `umbuchung`, `rueck_auftrag` (`auftrag` Pflicht), `rueck_lager`, `ausschuss` (optional `anfrage` Art `rma`), `storno`.
  - `lager_sichtbar(ich, art, x) → bool`: Hauptlager, Katalog, Bestellungen mit `sehen`; Fahrzeuglager und ihre Bewegungen/Zählungen/Reservierungen nur Besitzer oder `alleFahrzeuge`; `meldung` nur `an == ich.id`. Gleiche Prüfung beim Schreiben.

- [ ] Test:
  - Benutzer (nur `sehen`) bucht Entnahme → 403; Techniker Entnahme aus eigenem Fahrzeug → 200, aus fremdem → 403.
  - `bewegung` ändern (`menge`) → 409; `weg` → 409; erlaubter Übergang `unterwegs → bestaetigt` durch Besitzer des Ziels → 200, durch Fremden → 403.
  - dieselbe Bewegungs-Id zweimal gesendet → ein Datensatz, Bestand einmal verbucht.
  - Review Focus 5: Haupt 5; tom und bob buchen offline je 4 → zweite Buchung `status == "klaerung"`, `bestand == 1`, je eine `meldung` an bob und an den Projektleiter; Storno der ersten → `bestand == 5`; Projektleiter setzt Klärung auf `gebucht` → 200 und `bestand == 1`; bei Bestand 3 → 409.
  - Fahrzeuglager von tom: bob sieht es beim Holen nicht und kann darauf nicht buchen; Projektleiter mit `alleFahrzeuge` sieht es.
  - `rueck_auftrag` ohne `auftrag` → 400.
- [ ] FAIL → umsetzen, eintragen → `python3 tests/server_test_lager.py`, `python3 tests/sicherheit_test.py` → PASS. Commit.

#### Task P6-3: Datanorm 4 und 5 lesen

**Files:**
- Create: `web/js/datanorm.js` (rein), `tests/beispieldaten/datanorm4.001`, `tests/beispieldaten/datanorm5.001` (erfunden, CP850 bzw. CP1252 mit Umlauten, Sätze `V`, `A`, `B`, `P`)
- Test: `tests/datanorm_test.mjs`

**Interfaces:**
- Produces: `datanormLesen(bytes: Uint8Array) → { version: 4|5, hersteller, artikel: [{ hnr, bez, einheit, kat }], hinweise: [] } | null` – Erkennung am Inhalt (`V`-Satz), Zeichensatz aus dem Kopf, Preise (`P`-Sätze, Preisfelder in `A`) werden verworfen und tauchen in keinem Feld auf.

- [ ] Tests: Version 4 und 5 erkannt; Artikelzahl wie in der Datei; Bezeichnung mit „Ö“ korrekt; `JSON.stringify(ergebnis)` enthält keinen der Preise der Beispieldatei; eine CSV-Datei → `null`.
- [ ] FAIL → implementieren → PASS. Commit.

#### Task P6-4: Reiter „Lager“, Katalog-Import und Lagerartikel

**Files:**
- Create: `web/js/lager.js` (Ansicht mit Unterreitern Mein Fahrzeug · Hauptlager · Katalog · Bestellungen und Bedarf · Inventur · Journal)
- Modify: `web/js/app.js` (`MENUE` nach „Vorgänge“: `['#/lager', 'Lager']`, nur mit `sehen` oder `fahrzeug`), `web/js/importe.js` (exportiert `xCsv`, `xXlsx`, `tabelleSpalten` für den Katalog), `web/js/einstellungen.js` (Benutzer: Block „Lager“ mit sechs Häkchen und Vorlagen „Projektleiter“/„Techniker“, Knopf „Fahrzeuglager anlegen“), `web/sw.js` (neue Dateien offline)
- Test: `tests/browser_lager.py` (neu) Teile `katalog`, `rechte`

**Interfaces:**
- Consumes: P6-1 `artikelId`, `bestaende`; P6-3 `datanormLesen`.
- Produces: `lagerRechte(benutzer) → Set` (JS, gleiche Vorgaben wie `RECHTE_VORGABE`); Katalog-Vorschau „neu · geändert · unverändert“; Speichern in `stapel()` zu je 500.

- [ ] Browsertest:
  - CSV mit drei Artikeln (Spalten zuordnen) → Vorschau „3 neu“; erneuter Import mit geänderter Bezeichnung → „1 geändert · 2 unverändert“, kein Doppel.
  - Datanorm-Datei → Artikel mit `quelle: 'Datanorm'`.
  - Zwei Artikel anhaken → „als Lagerartikel“ → `lagerartikel: true`.
  - Techniker sieht Reiter „Lager“, Konto mit leeren `rechte.lager` nicht; Admin legt Fahrzeuglager für tom an, Vorlage „Techniker“ setzt `["sehen","fahrzeug"]`.
- [ ] FAIL → umsetzen → `python3 tests/browser_lager.py katalog rechte`, `python3 tests/browser_layout.py` → PASS. Commit.

#### Task P6-5: Buchen und Bestandsübersicht

**Files:**
- Modify: `web/js/lager.js` (Dialoge Entnahme, Rückbuchung Auftrag/Lager, Umbuchung, Empfang bestätigen/ablehnen, Ausschuss mit „für RMA vormerken“, Storno; Übersicht Haupt/Fahrzeug)
- Test: `tests/browser_lager.py` Teile `buchen`, `umbuchung`

**Interfaces:**
- Consumes: P6-1 `buchungMoeglich`, P6-2 Regeln.
- Produces: Sperrmeldung exakt „Bestand reicht nicht (<n> da). War das Material vorher nicht erfasst? → Korrektur anfragen“ mit Knopf, der `anfrage` Art `korrektur` anlegt.

- [ ] Browsertest:
  - Entnahme offline (`set_offline`) → Bestand sinkt sofort; nach dem Abgleich gleich.
  - Entnahme über den Bestand → Meldung, Knopf legt `anfrage` an.
  - Umbuchung Haupt → Fahrzeug von tom durch Projektleiter → bei tom „unterwegs zu mir“; Bestätigen in tom's Sitzung → Fahrzeugbestand steigt.
  - Ausschuss mit RMA → `anfrage` Art `rma`; Storno erzeugt Gegenbuchung.
  - Rückbuchung Auftrag ohne Nummer → Pflichtfeld-Hinweis.
- [ ] FAIL → umsetzen → `python3 tests/browser_lager.py buchen umbuchung` → PASS. Commit.

#### Task P6-6: Abschluss Stufe 1
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`; `bash tests/alle.sh --browser` grün; Push und Pull Request „Lager 1: Kern“ (neue Dateien `lib/lager.py`, `web/js/lager*.js`, `web/js/datanorm.js` für pruefbuch-android nennen).

### Stufe 2 – Bestellwesen (`feature/lager-2-bestellung`, von `main` nach Merge von Stufe 1)

#### Task P6-7: Reservierung, Bestellung, Fehlmengen (rein)

**Files:**
- Modify: `web/js/lagerbestand.js`, `lib/lager.py`, `tests/beispieldaten/lager_faelle.json`
- Test: `tests/lagerbestand_test.mjs`, `tests/lager_test.py`

**Interfaces:**
- Produces:
  - `reservierungAktiv(r, heute) → bool` (`status 'aktiv'` und `ablauf >= heute`); `ablaufVon(datum, tage = 14) → 'JJJJ-MM-TT'`.
  - `geliefert(bewegungen, bestellungId) → number` (Summe `wareneingang` mit `bestellung`); `bestellungOffen(b, bewegungen) → bool`.
  - `fehlmengen(lager, bewegungen) → [{ artikel, soll, ist, fehlt }]` aus `soll_<artikel>`.
  - `zaehlDifferenzen(zaehlung, bewegungen) → [{ artikel, soll, ist, diff }]`.

- [ ] Falldatei ergänzen: Reservierung abgelaufen zählt nicht; Teillieferung 6 von 10 → offen, nach 4 weiteren erledigt; Soll 5 Ist 2 → fehlt 3; Zählung Ist 7 bei Bestand 8 → `diff -1`.
- [ ] FAIL → implementieren → PASS. Commit.

#### Task P6-8: Regeln am Server für Bestellwesen und Inventur

**Files:**
- Modify: `lib/lager.py` (`lager_regeln` für `bestellung`, `reservierung`, `anfrage`, `zaehlung`, `lager.soll_*`), `server.py` (Einstellung `lager.reservierungTage` lesen)
- Test: `tests/server_test_lager.py`

**Interfaces:**
- Produces:
  - Reservierung: anlegen mit `fahrzeug`; `af_<id>` = Anfrage zur Freigabe; Status `frei` nur durch den Reservierenden; `uebergangen` nur `verwalten`.
  - Zählung: `status: freigegeben` nur `verwalten` und nur ohne `ich.hub` (also nicht über ein gekoppeltes Gerät) → 409 „Inventur nur online freigeben“; die Freigabe erzeugt je Differenz eine `bewegung` `typ: korrektur` (vom Server, `neue`).
  - Storno nicht mehr möglich für Bewegungen vor einer freigegebenen Zählung desselben Lagers → 409.

- [ ] Test: Techniker übergeht fremde Reservierung → 403, Projektleiter → 200; Zählung freigeben über gekoppeltes Gerät (`Umgebung.start_geraet`) → 409, direkt → 200 und Korrekturbewegung mit `menge` 1 von Haupt; Storno einer älteren Buchung danach → 409; `soll_<artikel>` am fremden Fahrzeug durch Techniker → 403.
- [ ] FAIL → umsetzen → PASS. Commit.

#### Task P6-9: Oberfläche Bestellwesen und Inventur

**Files:**
- Modify: `web/js/lager.js` (Bestellungen und Bedarf, Reservierung mit Ablauf/Verlängern/Freigabe-Anfrage/Übergehen, Materialanfrage „dringend“, Fahrzeug-Soll, Inventur mit Freigabe offline gesperrt, Wareneingang gegen Bestellung, Angebot offener Klärungsbuchungen nach Freigabe)
- Test: `tests/browser_lager.py` Teile `bestellung`, `inventur`

- [ ] Browsertest: Bestellung 10, Wareneingang 6 → „offen (6 von 10)“; Inventur Fahrzeug mit Differenz → Freigabe-Knopf offline `disabled`, online → Korrekturbewegung im Journal; danach Klärungsbuchung mit „jetzt buchen“; Reservierung von tom zeigt im Hauptlager „reserviert von Tom …“, `frei` sinkt.
- [ ] FAIL → umsetzen → PASS. Commit.

#### Task P6-10: Abschluss Stufe 2
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`; `bash tests/alle.sh --browser` grün; Push und Pull Request „Lager 2: Bestellwesen und Inventur“.

### Stufe 3 – Scan (`feature/lager-3-scan`, von `main` nach Merge von Stufe 2)

#### Task P6-11: Prüfpunkt Kamera und Code-Zuordnung (rein)

**Files:**
- Modify: `web/js/lagerbestand.js`
- Test: `tests/lagerbestand_test.mjs`

**Interfaces:**
- Produces: `eanNormal(code) → string | null` (Ziffern, Prüfziffer EAN-13/EAN-8 gültig, sonst Code128/DataMatrix/QR unverändert getrimmt); `artikelZuCode(artikelListe, code) → artikel | null` (über `ean_<code>` und `hnr`); `favoriten(lager, bewegungen, n = 12) → [artikelId]` (Grundausstattung zuerst, dann häufigste Entnahmen).

- [ ] **Prüfpunkt vor dem Bauen:** In der App (Android-WebView, aktueller APK-Stand) mit `codeScan(['EAN-13','EAN-8','Code128','DataMatrix','QRCode'])` einen EAN-13 lesen; Ergebnis (gelesen ja/nein, Dauer, Gerät) für den Pull Request notieren. Liest die Kamera nicht: Task P6-12 nur mit Suche, Scan-Knopf ausgeblendet.
- [ ] Tests: `eanNormal('4006381333931') === '4006381333931'`, `eanNormal('4006381333932') === null`; `artikelZuCode` findet über `ean_4006381333931`; `favoriten` mit Soll A und häufigster Entnahme B → `[A, B, …]`.
- [ ] FAIL → implementieren → PASS. Commit.

#### Task P6-12: Scan in der Oberfläche

**Files:**
- Modify: `web/js/lager.js` (Buchungsdialog: Scan-Knopf, unbekannter Code → „Welcher Artikel ist das?“ mit Katalogsuche → `ean_<code> = { von, datum }`; Korrektur nur mit `katalog`; Favoriten), `web/js/scan.js` (Formate durchreichen, falls nicht schon möglich)
- Test: `tests/browser_lager.py` Teil `scan` (Chrome mit `--use-fake-device-for-media-stream --use-file-for-fake-video-capture=<erfundenes EAN-Bild>`, Muster `tests/browser_v14.py`)

- [ ] Browsertest: Scan eines unbekannten EAN → Frage, Artikel wählen → `ean_<code>` am Artikel; zweiter Scan öffnet direkt die Entnahme dieses Artikels; Favoritenleiste zeigt Grundausstattung zuerst.
- [ ] FAIL → umsetzen → PASS. Commit.

#### Task P6-13: Abschluss Stufe 3
- [ ] `AENDERUNGEN.md`, `docs/TODO.md`; `bash tests/alle.sh --browser` grün; Push und Pull Request „Lager 3: Scan“ mit dem Ergebnis des Prüfpunkts.

### Stufe 4 – Aufträge (`feature/lager-4-auftrag`, von `main` nach Merge von Stufe 3)

#### Task P6-14: Auftragspositionen mit Artikel und Bestandsprüfung

**Files:**
- Modify: `web/js/fach.js` (`positionen`: optional `art`), `web/js/auftrag.js` (Positionen: Artikelwahl, „frei verfügbar: n“, rot bei Fehlmenge; Feld `arbeitsstunden`)
- Test: `tests/fach_test.mjs`, `tests/browser_lager.py` Teil `auftrag`

**Interfaces:**
- Consumes: P6-1 `frei`.
- Produces: `positionFehlmenge(pos, frei) → number` (in `lagerbestand.js`); Fehlmengen je Auftrag für Stufe 5: `auftragFehlmengen(auftraege, bewegungen, reservierungen) → [{ artikel, menge, auftrag }]`.

- [ ] Tests: Position ohne `art` bleibt unverändert (`positionen()` liefert sie gleich); `positionFehlmenge({anz:5, art:'a1'}, 3) === 2`; Browser: Position mit Artikel zeigt „frei verfügbar: 3“ in Rot bei Menge 5; keine Reservierung entsteht.
- [ ] FAIL → umsetzen → PASS. Commit.

#### Task P6-15: Auftrag aus PDF-Text (rein)

**Files:**
- Create: `web/js/lagerimport.js` (rein), `tests/beispieldaten/auftrag_beispiel.pdf` (erfunden, echter Text; Erzeugung über `tests/helfer/auftrag_pdf.py` mit `lib/pdfwandler.py` › `html_zu_pdf`)
- Modify: `web/js/importe.js` (`export` für `pdfZeilen`)
- Test: `tests/lagerimport_test.mjs`

**Interfaces:**
- Produces:
  - `auftragAusPdf(zeilen: string[]) → { positionen: [{ menge, einheit, bez, hnr? }], arbeitsstunden: number, hinweise: [] }`; Zeilen mit Einheit `h`, `Std.`, `Stunden` addieren sich zu `arbeitsstunden`.
  - `aehnlichkeit(a, b) → number` (Wort-Präfix-Vergleich wie `textAehnlich` aus P2-1, ohne Art); `zuordnungVorschlag(zeile, artikel, zuordnungen) → { artikel?, grund: 'artikelnummer'|'gemerkt'|'aehnlich'|'' }` in dieser Reihenfolge.

- [ ] Tests: Zeilen „2 Stk Optischer Rauchmelder ORS 142“, „3,5 Std. Montage“, „1 h Inbetriebnahme“ → zwei Arbeitszeitzeilen nicht in `positionen`, `arbeitsstunden === 4.5`, Position mit `menge 2`, `einheit 'Stk'`; `zuordnungVorschlag` bevorzugt `hnr` vor gemerkter Zuordnung vor Ähnlichkeit; „Rauchm. opt.“ ↔ „Optischer Rauchmelder“ ≥ 0,6.
- [ ] FAIL → implementieren → PASS. Commit.

#### Task P6-16: PDF-Auftragsimport mit Vorschau

**Files:**
- Modify: `web/js/lager.js` bzw. `web/js/auftragsbuch.js` (Knopf „Auftrag aus PDF“), Vorschau mit Korrektur je Zeile und Auswahl „zuordnen zu …“ · „als neuen Artikel in den Katalog“ · „mit bestehendem zusammenführen“ · „Freitext lassen“; Zusammenführen merkt `zuordnung`
- Test: `tests/browser_lager.py` Teil `pdf`

- [ ] Browsertest: Beispiel-PDF laden → Vorschau mit zwei Positionen und 4,5 Arbeitsstunden; Zeile korrigieren; eine Zeile „mit bestehendem zusammenführen“ → `zuordnung` angelegt; Auftrag anlegen → `positionen` mit `art`, `arbeitsstunden 4.5`; zweiter Import derselben Datei schlägt die gemerkte Zuordnung vor; Bezeichnung mit `<i>` erscheint als Text.
- [ ] FAIL → umsetzen → PASS. Commit.

#### Task P6-17: Abschluss Stufe 4
- [ ] `AENDERUNGEN.md`, `docs/TODO.md` (echte Auftrags-PDFs „folgt“); `bash tests/alle.sh --browser` grün; Push und Pull Request „Lager 4: Aufträge“.

### Stufe 5 – Prognose und Meldungen (`feature/lager-5-prognose`, von `main` nach Merge von Stufe 4)

#### Task P6-18: Prognose und Bedarf (rein)

**Files:**
- Create: `web/js/lagerprognose.js` (rein)
- Test: `tests/lagerprognose_test.mjs`

**Interfaces:**
- Produces:
  - `verbrauchJeTag(bewegungen, artikel, { heute, monate = 12 }) → number` (nur `entnahme`).
  - `mindestbestand({ verbrauch, lieferzeitTage, aufschlagProzent = 50, tausche, quote, minHand }) → number` = `minHand` falls gesetzt, sonst `ceil(verbrauch × lieferzeit × (1 + aufschlag/100) + tausche × quote)`.
  - `quote(ausgefuehrt, faellig, startquote) → number` (Startquote, bis mindestens 10 fällige Tausche vorliegen).
  - `bedarf({ artikel, bewegungen, reservierungen, bestellungen, auftragFehlmengen, einst, tausche }) → [{ artikel, hersteller, menge, dringend: bool }]` – sortiert nach Hersteller, dringend oben; bestellte, noch nicht gelieferte Mengen erscheinen nicht erneut; `dringend`, wenn frei ≤ `dringendSchwelle` oder Auftrags-Fehlmenge.

- [ ] Tests: 365 Tage mit 73 Entnahmen à 1 → `verbrauchJeTag ≈ 0.2`; `mindestbestand({verbrauch:0.2, lieferzeitTage:10, tausche:4, quote:0.5})` === 5; `minHand: 8` → 8; Bestellung offen über Bedarf → Artikel fehlt; Sortierung Hersteller A vor B, dringend zuerst.
- [ ] FAIL → implementieren → PASS. Commit.

#### Task P6-19: Bedarfsmeldung, „bestellt“, Mail mit PDF

**Files:**
- Modify: `web/js/lager.js` (Ansicht „Bedarfsmeldung“, „als bestellt markieren“ → `bestellung`, Mail über vorhandenen Versand `api('senden', {protokolle:[{name:'Bedarfsmeldung', html}]})`), `web/js/einstellungen.js` (Einstellung `lager`: `lieferzeitTage`, `aufschlagProzent` 50, `reservierungTage` 14, `verbrauchMonate` 12, `startquote`, `dringendSchwelle`, `mailAbsender`)
- Test: `tests/browser_lager.py` Teil `bedarf`

**Interfaces:**
- Consumes: P6-18 `bedarf`; Tauschzahlen aus `F.melderTauschFaellig`, `F.akkuFaellig` über alle Anlagen.

- [ ] Browsertest: Bedarfsmeldung zeigt Hersteller-Gruppen, dringende Zeile rot oben; „als bestellt markieren“ → Zeile verschwindet, `bestellung` angelegt; Einstellungen › Lager speichert Vorgaben 50/14/12.
- [ ] FAIL → umsetzen → PASS. Commit.

#### Task P6-20: Meldungen in der App, Mail-Einstellungen und Versand

**Files:**
- Modify: `server.py` (Tabelle `benachrichtigung(benutzer PRIMARY KEY, d)`, Endpunkt `api/benachrichtigung` GET/PUT, Versand im `hintergrund` über `kontomail` des Kontos `lager.mailAbsender`; neuer Endpunkt `api/meldungen/zahl` → `{zahl}`), `lib/kopplung.py` (`geraet_offen`: `GET /geraet/meldungen` → `sync()` wenn gekoppelt, dann `{zahl}` ungelesener `meldung` mit `an == hub_gebunden`), `web/js/app.js` (Marke am Menüeintrag „Lager“), `web/js/meinbereich.js` (Abschnitt „Meldungen“), `web/js/einstellungen.js` (eigene Mail-Einstellung; Administrator: `erlaubt`)
- Test: `tests/server_test_lager.py`, `tests/kopplung_test.py`, `tests/browser_lager.py` Teil `meldungen`

**Interfaces:**
- Produces:
  - `benachrichtigung.d = { mail: bool, arten: [...], erlaubt: [...] }`; PUT eines Benutzers mit Art außerhalb `erlaubt` → 400.
  - Mail: Betreff und Text exakt „Servicebuch: neue Meldung im Lager“, ohne Artikel-, Kunden-, Objektnamen.
  - `GET /geraet/meldungen` (nur mit Lokal-Zugangswert) und `GET /api/meldungen/zahl` → `{"zahl": int}`.

- [ ] Tests:
  - Server: Techniker setzt `arten:['bestellung']`, Admin hat nur `['klaerung']` erlaubt → 400; Klärungsmeldung an Konto mit `mail:true` → Eintrag im `postausgang`, Betreff gleich dem neutralen Text, Text enthält weder Artikelbezeichnung noch Lagername.
  - `meldung` für bob ist für tom beim Holen unsichtbar; `api/meldungen/zahl` für bob → 1, nach `gelesen: true` → 0.
  - Kopplung: Gerät mit bob, `GET /geraet/meldungen` ohne Zugangswert → 403, mit → `{zahl: 1}`.
  - Browser: Marke „1“ am Menü „Lager“, Abschnitt „Meldungen“ in Mein Bereich; Öffnen setzt `gelesen`.
- [ ] FAIL → umsetzen → PASS. Commit.

#### Task P6-21: Abschluss Stufe 5 (Hauptprogramm)
- [ ] `AENDERUNGEN.md`, `docs/TODO.md` (Lagerverwaltung nach „Erledigt“, Android-PR verlinken); `bash tests/alle.sh --browser` grün; Push und Pull Request „Lager 5: Prognose und Meldungen“ (neuer Endpunkt `/geraet/meldungen` für pruefbuch-android nennen).

### pruefbuch-android – Benachrichtigung (`feature/lager-benachrichtigung`, von `main` von pruefbuch-android nach Merge von P6 Stufe 5; `HOST_REF` auf `main` bzw. den Branch von Stufe 5 während der Entwicklung)

#### Task P6-22: Prüfpunkt und `meldungen_zahl()`

**Files:**
- Modify: `app/src/main/python/android_main.py` (neu `meldungen_zahl()`), `ci/smoke.py`
- Test: `ci/smoke.py`

**Interfaces:**
- Consumes: P6-20 `GET /geraet/meldungen`.
- Produces: `meldungen_zahl() → int`: GET `http://127.0.0.1:<_port>/geraet/meldungen` mit Kopf `X-SB-Lokal: lokal_token()`, Zeitgrenze 20 s; Fehler oder kein Dienst → `-1`.

- [ ] **Prüfpunkt vor dem Bauen:** Auf einem echten Gerät JobScheduler-Auftrag startet `PythonHost.port()` in < 10 s (Messung im Pull Request). Wenn nicht: `meldungen_zahl()` fragt stattdessen den Server direkt (`/api/meldungen/zahl` mit dem Geräteschlüssel) – dann diesen Weg in P6-23 nutzen.
- [ ] Smoke-Test ergänzen: nach „ohne Server einrichten und anmelden“ `android_main.meldungen_zahl() == 0`. `PYTHONPATH=host:host/lib:app/src/main/python python ci/smoke.py` → FAIL.
- [ ] Implementieren → Smoke-Test, `python ci/pruefen.py` → PASS. Commit.

#### Task P6-23: Hintergrundauftrag und Benachrichtigung

**Files:**
- Create: `app/src/main/java/de/servicebuch/MeldungsJob.kt` (`JobService`)
- Modify: `app/src/main/AndroidManifest.xml` (`POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` nur falls für Persistenz nötig – `setPersisted(true)`; `<service android:name=".MeldungsJob" android:permission="android.permission.BIND_JOB_SERVICE" android:exported="false"/>`), `app/src/main/java/de/servicebuch/MainActivity.kt` (Erlaubnis ab Android 13 erfragen; Intent-Extra öffnet `#/lager`), `app/src/main/java/de/servicebuch/SbApp.kt` (Job planen), `ci/pruefen.py`
- Test: `ci/pruefen.py`

**Interfaces:**
- Produces: Job-Id `4711`, Periode 30 min (`setPeriodic(30*60*1000L)`, frühestens 15 min), `setRequiredNetworkType(NETWORK_TYPE_ANY)`; merkt die letzte Zahl in `SharedPreferences` (`meldungen_zuletzt`); bei gestiegener Zahl Benachrichtigung mit Titel und Text exakt „Servicebuch: neue Meldung“, Kanal „Meldungen“, `PendingIntent` auf `MainActivity` mit Extra `ziel=#/lager`.

- [ ] `ci/pruefen.py` ergänzen: Manifest enthält `POST_NOTIFICATIONS` und den Dienst mit `BIND_JOB_SERVICE`; `build.gradle.kts` enthält kein `androidx.work` und kein `firebase`; `MeldungsJob.kt` enthält den Text „Servicebuch: neue Meldung“ und sonst keine weiteren `setContentText`-Werte. `python ci/pruefen.py` → FAIL.
- [ ] Umsetzen → `python ci/pruefen.py`, Smoke-Test → PASS; APK-Bau im Pull Request grün. Commit.

#### Task P6-24: Abschluss pruefbuch-android
- [ ] `AENDERUNGEN.md` (Unveröffentlicht); Push und Pull Request „Benachrichtigung bei neuen Lager-Meldungen“ nach `main` von pruefbuch-android mit Prüfpunkt-Ergebnis; `HOST_REF` zeigt auf einen Stand mit `/geraet/meldungen`.
- [ ] Danach Release-Paket (ZIP/APK in den Ordner „Claude“, alte Stände nach „Vergangene Versionen“) nur auf ausdrücklichen Auftrag „Release <Version>“.
