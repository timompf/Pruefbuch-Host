# Import & Zentrale – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein Unterreiter „Import & Zentrale“ (Vorgang und Anlage), der Herstellerdateien liest, alle Bereiche mit dem Bestand abgleicht und Zentralen, Baugruppen, Netzteile und Geräte mit Katalogzuordnung übernimmt.

**Architecture:** Die Leser liefern zusätzlich `zentralen`, `baugruppen`, `netzteile` im bekannten Ergebnisformat `P`. Reine Module ohne Imports übernehmen Katalogzuordnung/Ableitungen (`zentralenausbau.js`), den Abgleich mit dem Bestand (`importabgleich.js`) und den Esser-Anlagenreport (`esserbericht.js`). Die Oberfläche (`importzentrale.js`) zeigt Bereichskarten und schreibt über die vorhandenen Entwurfsfelder (`el_geraeteliste_<id>`, `el_netz_<id>`, `eg_<mg>`, `sgv`).

**Tech Stack:** Vanilla-ES-Module (`web/js`), Python-Server ohne Zusatzpakete (`lib/importe.py`), Node-Tests `tests/*_test.mjs`, Playwright-Browsertests.

**Spec:** `docs/superpowers/specs/2026-12-20-import-zentrale-design.md` · Befund `docs/befunde/2026-12-20-import-zentralenkomponenten.md`

## Global Constraints
- Deutsch in Code-Kommentaren, Oberfläche, Commits. Jede Datenausgabe in HTML über `esc()`.
- Keine neuen Abhängigkeiten. Reine Logik in Modulen ohne Imports.
- Abgleich je Feld; Listen je Eintrag in eigenem Feld (`el_<liste>_<id>`, `iv_<bereich>`).
- Import überschreibt nie von Hand Angelegtes/Geändertes (`hand: true`) – nur Gegenüberstellung.
- Keine echten Kundendaten in `tests/beispieldaten/` (erfundene Dateien im Aufbau der echten).
- Versionsnummer nicht ändern. `AENDERUNGEN.md` (Unveröffentlicht) und `docs/TODO.md` pflegen.
- Raster: neue Knöpfe verschieben keine anderen; Karten am Handy untereinander.
- Katalogwerte nur aus Herstellerkatalog/-datenblatt; sonst `unsicher: true`.

## Review Focus
1. Zweiter Import derselben Datei → nur „gleich“, keine neuen Einträge (Task 6, Task 9).
2. Anlage ohne Zentrale-Nr. (Bestand, Handeingabe) trifft auf Import mit Zentralen 1 und 2 → Bestand gilt als Zentrale „1“, kein Duplikat der Zentrale 1 (Task 6).
3. Teilnehmer/Baugruppen ohne Seriennummer (Hekatron „0“, Esser „?“) → Schlüssel fällt auf Zentrale+Steckplatz bzw. Typ zurück, „0“ zählt nicht als Seriennummer (Task 3, Task 6).
4. Zwei Hauptzentralen nach Übernahme (Bestand hat schon eine) → genau eine bleibt, die bestehende (Task 7).
5. Direkter Import an der Anlage mit neuen Meldern → nichts direkt übernommen, Angebot „Anlagenänderung starten“ (Task 9).

---

### Task 1: Katalog – Baugruppen der Zentrale

**Files:**
- Modify: `web/geraetetypen.json`
- Test: `tests/geraete_test.mjs`

**Interfaces:**
- Produces: `unterarten.zentrale = ['Zentrale', 'Baugruppe']`; Typen `{kat:'zentrale', unterart:'Baugruppe', marke, typ, bez, artnr, gen?, rolle?}` mit `rolle ∈ cpu|ring|stich|netz|bedien|steuer|netzgeraet|io`; Zentralen-Typen bekommen optional `akku: {anz, ah}` und `gen` (Hekatron „B8“/„B9“/„B10“); Koppler mit Fremdversorgung (Esser 808623, 808613.10, IQ8FCT LP) bekommen `fremdversorgung: true`.

- [ ] **Step 1: Failing tests** in `tests/geraete_test.mjs`:
  - `K.unterarten.zentrale` enthält `'Zentrale'` und `'Baugruppe'`.
  - Je Typ aus der Liste ein Treffer `kat==='zentrale' && unterart==='Baugruppe'` mit genau dieser Art.-Nr.: B8-DXI2 `20-1000012-01-01`, B8-SXI8 `20-1000010-01-03`, B8-BAF `20-1000011-01-04`, B8-NET2-485 `20-1000033-01-01`, B8-NET2-FX4 `20-1000030-01-01`, B9-NET-FX4 `20-1100030-01-01`, B8-MMI-CIP `20-1220103-01-02` (Hekatron); esserbus-PLus-Mikromodul `787531`, Ringmodul `784842`, essernet 62,5 kBd `784841.10` (Esser).
  - B8-PSU und B9-PSU: `rolle:'netzgeraet'`; B8-MCU, B9-BCU-X2, B9-BCU-X1F: `rolle:'cpu'`.
  - Zentralen Integral EvoxX M/C/CA/B vorhanden mit `gen` B8/B9/B9/B10 und `akku` 2×45 / 2×18 / 2×18 / 2×7,2 Ah.
  - Notifier INSPIRE E10 `HOP-131-206`, E15 `HOP-134-412` als `kat:'zentrale', unterart:'Zentrale'`.
  - `artikelZuordnen({marke:'Hekatron', typ:'B9-PSU'}, K).treffer.rolle === 'netzgeraet'`.
- [ ] **Step 2:** `node tests/geraete_test.mjs` → FEHLER-Zeilen für die neuen Prüfungen.
- [ ] **Step 3:** Einträge ergänzen. Quellen: Hekatron-Katalog 2024 (Steckplatztabellen „Bezeichnung/Steckplatz/Artikelnummer“), Esser 2023 (Mikromodule), Notifier 2025. Ältere Kennungen (B5-MCUA, B6-BCU-X2A, B6-NET2-485, B3-MMI-FAT, B9-CII/B8-CII, Notifier ID2000) per Online-Recherche beim Hersteller; ohne Beleg `unsicher: true`. `_hinweis` um die Quellen ergänzen.
- [ ] **Step 4:** `node tests/geraete_test.mjs` → `0 Fehler`.
- [ ] **Step 5:** Commit „Katalog: Baugruppen der Zentrale“.

### Task 2: Reines Modul `zentralenausbau.js`

**Files:**
- Create: `web/js/zentralenausbau.js`
- Test: `tests/zentralenausbau_test.mjs`

**Interfaces:**
- Consumes: Katalog aus Task 1, `artikelZuordnen` (Logik kopieren ist nicht erlaubt – das Modul bekommt `zuordnen` als Parameter, damit es ohne Imports bleibt).
- Produces:
  - `katalogStatus(e, zuordnen) → { status: 'ok'|'unsicher'|'fehlt', typ: Typ|null }` – `ok` bei Grund `artnr`/`typ`, `unsicher` bei `synonym`, sonst `fehlt`.
  - `zentraleAusBaugruppen(baugruppen, katalog) → { typ, marke } | null` – Hekatron über `gen` der CPU-Baugruppe.
  - `hauptzentraleVorschlag(zentralen, baugruppen, fwp) → nr` – Zentrale mit FBF/ÜE, sonst kleinste Nr.
  - `netzteilBedarf(teilnehmer, katalog) → [{ znr, ring, adresse, typ, grund }]` – Teilnehmer, deren Katalogtyp `fremdversorgung: true` hat (Esser 808623, 808613.10, IQ8FCT LP); Feld `fremdversorgung` in Task 1 an diesen Typen setzen.
  - `akkuVorbelegung(zentraleTyp, katalog) → { anz, ah } | null`.

- [ ] **Step 1: Failing tests:** B9-BCU-X2 + B9-PSU → `{marke:'Hekatron', typ:'Integral EvoxX C'}`; Zentralen `[{nr:'1'},{nr:'2', fbf:true}]` → `'2'`; ohne FBF → `'1'`; Teilnehmer Typ `4Gr/2Rel` (Synonym auf 808613.10) → ein Bedarf mit `grund` „Fremdversorgung“; `akkuVorbelegung('Integral EvoxX C')` → `{anz:2, ah:18}`; unbekannter Typ → `fehlt`.
- [ ] **Step 2:** `node tests/zentralenausbau_test.mjs` → Modul fehlt.
- [ ] **Step 3:** Funktionen umsetzen.
- [ ] **Step 4:** Test grün.
- [ ] **Step 5:** Commit.

### Task 3: Hekatron-Leser – Zentralen-Hardware

**Files:**
- Modify: `web/js/integralxml.js` (Loop 0), `web/js/importe.js` (`hvHekatron`: Zeilen `TZ/Ring/Pos` = `NN/00000/…`), `web/js/datacenter.js` (Spalte „BMZ Modul“)
- Create: `tests/beispieldaten/hekatron_teilnehmerdaten_zentrale.xml` (erfunden: 2 Zentralen, je B9-BCU-X2, B9-PSU, B9-NET-FX4, ein B8-MMI-CIP; eine mit SerialNumber „0“)
- Test: `tests/integralxml_test.mjs`, `tests/datacenter_test.mjs`, `tests/importe_*` wo `hvHekatron` geprüft wird (`tests/import_uebernahme_test.mjs` o. ä.)

**Interfaces:**
- Produces (alle Leser, zusätzlich zu `P` heute): `P.zentralen: [{ nr: string, typ, marke, bez, sn }]`, `P.baugruppen: [{ znr: string, steckplatz: string, typ, artnr, sn, prod, sw, bez }]`. Seriennummer `''`, wenn `0`, leer oder `?`.

- Achtung (gefunden in Task 1): Das echte Hekatron-XML nennt `B9-NET-FX4` mit Art.-Nr. `20-1000030-01-01` (laut Katalog B8-NET2-FX4). Bei Widerspruch zwischen Kurzbezeichnung und Art.-Nr. gilt die Kurzbezeichnung, Status `unsicher` (`katalogStatus` in Task 2 prüft beides).
- [ ] **Step 1: Failing tests:** XML-Beispiel → 2 Zentralen (`nr` aus `SCU`), 7 Baugruppen; `typ` aus `Kurzbezeichnung` getrimmt (`'B9-NET-FX4'`, kein `&#xA;`), `steckplatz` aus `Slotnumber`, `sw` aus `SWVersion`, `prod` „21-05-26“ → `'2026-05-21'`; Baugruppe mit SerialNumber `0` → `sn === ''`; Melder-Ergebnis unverändert (bestehende Prüfungen grün). Subscriberdata-CSV-Beispiel (`hekatron_subscriberdata.csv` um Zeilen `;B8-MCU;…;01/00000/001;` und `;B8-PSU;…;01/00000/010;` ergänzen) → `baugruppen` mit `znr:'1'`. DataCenter-Beispiel → je verschiedenem „BMZ Modul“ (z. B. `B8 DXI2`) eine Baugruppe, Modulposition als `steckplatz`.
- [ ] **Step 2:** Tests rot.
- [ ] **Step 3:** Umsetzen (Loop 0 nicht mehr überspringen, aber keine Teilnehmer daraus).
- [ ] **Step 4:** `node tests/integralxml_test.mjs && node tests/datacenter_test.mjs` und die geänderten Importtests grün.
- [ ] **Step 5:** Commit.

### Task 4: Esser-Anlagenreport und Koppler

**Files:**
- Create: `web/js/esserbericht.js`, `tests/esserbericht_test.mjs`, `tests/beispieldaten/esser_anlagenreport.txt` (erfundene Zeilen im Aufbau des echten Reports: 2 Zentralen, Zentralenausbau, 2 Analoglinien, Meldergruppen mit Koppler, 4 Steuergruppen)
- Modify: `web/js/importe.js` (PDF-Zweig in `pAusDatei`: erst `esserBerichtLesen`, dann `hvEsserPdf`; `hvEsserMelderservice`: Kopplertypen)
- Test: zusätzlich `tests/import_uebernahme_test.mjs` (Melderservice)

**Interfaces:**
- Produces: `esserBerichtLesen(zeilen: string[]) → P | null` mit `rows` (MG/Nr./Typ/Text/Primärleitung), `teilnehmer` (`zentrale`, `ring` = Primärleitung, `adresse` = KA, `typ`, `sn`, `mg`, `nr`, `rolle`), `zentralen` (`nr`, `typ` z. B. „IQ8Control-M“, `bez`), `baugruppen` (Basiskarte, Peripheriekarte, Mikromodule mit Primärleitung im `bez`), `steuerungen` (`nr`, `text`, `ort` = Installationsort, `kontakt`), `geraete` (FBF, ÜE, Paralleltableau/FAT) – `null`, wenn „Zentralenausbau“ und „Analoglinie“ fehlen.

- [ ] **Step 1: Failing tests:** Beispiel → 2 Zentralen (`'1'` IQ8Control-M, `'2'` IQ8Control-C); Mikromodul „esserbus-PLus-Modul mit 83 Teilnehmern (Primärleitung 133)“ → Baugruppe `typ:'esserbus-PLus-Modul'`, `znr:'1'`; KA 2 „4Gr/2Rel mit Trenner“ SN 4304757295 Gruppe 99/3 → Teilnehmer `rolle:'modul'`; Steuergruppe „12; Türsteuerung Müllraum1.UG“ mit „Installationsort: esserbus-Modul 133 - 4Gr/2Rel 99/3“ und „Öffner“ → `steuerungen[…]`; FBF „DIN 14661“ → Gerät `unterart:'FBF'`; Text ohne „Zentralenausbau“ → `null`. Melderservice: `12 Relais`, `FCT LP`, `TAL`, `Alarm.` → Teilnehmer mit `rolle` `steuerung`/`modul`, `O2T/So` → Melder plus `signalgeber`.
- [ ] **Step 2:** Rot.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Grün. Zusätzlich **einmalig von Hand** prüfen, dass `pdfZeilen` den echten Anlagenreport aus „Fachwissen“ in Zeilen liefert, die `esserBerichtLesen` erkennt (Ergebnis: 2 Zentralen, 91 Busteilnehmer); Abweichungen im Beispiel nachbilden. Echte Datei nicht ins Repository.
- [ ] **Step 5:** Commit.

### Task 5: Notifier und Hertek (Server)

**Files:**
- Modify: `lib/importe.py` (`notifier_mdb`, `inspire_zip`), `web/js/importe.js` (`hvHertekCsv`, `hvHertekSemikolon`, `hvHertekXlsx`)
- Test: `tests/importe_inspire_test.py`, neuer Fall in `tests/server_test_v19.py` oder eigener `tests/importe_notifier_test.py` (in `tests/alle.sh` eintragen), `tests/import_uebernahme_test.mjs` (Hertek)

**Interfaces:**
- Produces: wie Task 3 (`zentralen`, `baugruppen`).
  - NF: `zentralen=[{nr:str(PanelID), typ:'ID2000', sw:'7.11'}]` aus `Signature` „ID2000VM7.11“ (Muster `^(ID\d+)V?M?(\d+\.\d+)`); `NumberOfLoops` aus `tblLoopSettings` → je Ring eine Baugruppe `typ:'Ringmodul'`; `tblRepeaters` → Gerät `kat:'fwp', unterart:'FAT', bez:'Repeater …'`.
  - Inspire: `panel_type` `compact` → `typ:'INSPIRE E10'`, sonst `'INSPIRE E15'`, wenn mehr als 6 Steckplätze; `sub_module/type` → Baugruppen (`MAINCPU`→cpu, `…FIELDBUS_LOOP`→ring, `CHARGER`→netzgeraet, `SERIAL_COMMS`, `IO`).
  - Hertek: Signalgeber werden bereits als Teilnehmer `rolle: signalgeber` gelesen (`hvHertekSemikolon`, Test vorhanden) – nichts zu tun.
- [ ] **Step 1: Failing tests** mit diesen Werten (Inspire-Beispiel `tests/beispieldaten/inspire_export.zip` ggf. um `systemconfig.xml` ergänzen; NF über `tests/beispieldaten` neu erfundene `.mdb` nur, wenn `lib/mdb.py` schreiben kann – sonst Test der Hilfsfunktion `nf_zentrale(signature, loops, repeater)` direkt).
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** Grün. **Step 5:** Commit.

### Task 6: Abgleich mit dem Bestand `importabgleich.js`

**Files:**
- Create: `web/js/importabgleich.js`, `tests/importabgleich_test.mjs`
- Modify: `web/js/importzusammen.js` (`importeZusammen` führt `zentralen`, `baugruppen` mehrerer Dateien zusammen, gleiche Schlüssel nur einmal)

**Interfaces:**
- Produces:
  - `SCHLUESSEL: { melder, teilnehmer, steuer, zentrale, baugruppe, geraet, netz, fwp }` – je Bereich eine Liste von Schlüsselfunktionen in der Reihenfolge des Entwurfs (Tabelle „Wiedererkennung“).
  - `abgleichen(bereich: string, bestand: object[], neu: object[], { felder: string[] }) → [{ status: 'gleich'|'abweichend'|'neu'|'fehlt', bestand?, neu?, unterschiede?: [{ feld, alt, neu }] }]`. Bestand ohne `znr` gilt als `znr:'1'`. Felder mit `hand: true` im Bestand erscheinen in `unterschiede` mit `geschuetzt: true` und werden nie automatisch übernommen.
  - `grosseAenderung(ergebnisse: {[bereich]: Ergebnis[]}) → boolean` – `true`, wenn in `melder`, `teilnehmer`, `steuer`, `zentrale` ein Eintrag `neu` oder `fehlt` ist.

- [ ] **Step 1: Failing tests:** gleicher Import zweimal → nur `gleich`; Baugruppe mit gleicher SN, anderer SW → `abweichend` mit `unterschiede[{feld:'sw'}]`; Baugruppe ohne SN, gleiche `znr`+`steckplatz` → erkannt; Bestandszentrale ohne `znr` + Import Zentrale 1 und 2 → `gleich` + `neu`; Bestandseintrag fehlt im Import → `fehlt`; `hand`-Feld → `geschuetzt`; `grosseAenderung` nur Baugruppen neu → `false`, ein Melder neu → `true`. `importeZusammen` zweier Dateien mit derselben Baugruppe → einmal.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** `node tests/importabgleich_test.mjs && node tests/importzusammen_test.mjs` grün. **Step 5:** Commit.

### Task 7: Geräteliste – Felder, Gruppierung, Hauptzentrale

**Files:**
- Modify: `web/js/anlage.js` (`GLF`, `geraeteliste`), `web/js/geraete.js` (`geraeteverzeichnis` gruppiert nach `znr`), `web/js/ibnanlage.js` (Abschluss: Hauptzentrale → `hersteller`/`modell` der Anlage), `lib/listen.py` (falls `geraeteliste` dort Felder prüft)
- Test: `tests/geraete_test.mjs`, `tests/server_test_listen.py`, Browser `tests/browser_geraete.py`

**Interfaces:**
- Consumes: `hauptzentraleVorschlag` (Task 2).
- Produces: Geräte-Felder `znr`, `steckplatz`, `sn`, `prod` (JJJJ-MM-TT), `sw`, `artnr`, `haupt` (bool, nur `kat:'zentrale', unterart:'Zentrale'`); `hauptzentraleSetzen(liste, id) → liste` (rein, in `geraete.js`): genau ein `haupt`; `anlageZentrale(liste) → { hersteller, modell } | null`.

- [ ] **Step 1: Failing tests:** `hauptzentraleSetzen` mit bestehender Hauptzentrale A und Auswahl B → nur B `haupt`; Übernahme ohne Auswahl bei bestehender Hauptzentrale → bleibt A; `geraeteverzeichnis` mit 2 Zentralen → Abschnitte „Zentrale 1 …“, „Zentrale 2 …“ mit ihren Baugruppen; Servertest: Gerät mit den neuen Feldern wird je Id gespeichert und abgeglichen; Browser: Geräte-Dialog zeigt die Zusatzfelder nur bei `kat:'zentrale'`, Raster verschiebt sich nicht.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** Grün (`node tests/geraete_test.mjs`, `python3 tests/server_test_listen.py`, `python3 tests/browser_geraete.py`). **Step 5:** Commit.

### Task 8: Netzteile, Akkus, Bedarfshinweis

**Files:**
- Modify: `web/js/steuergruppen.js` (`geraeteVorschlag`: Netzgerät-Baugruppe zusätzlich als Netzteil mit Verweis `bg: <sn|znr#steckplatz>`; Akkus aus `akkuVorbelegung`, wenn Import keine liefert)
- Test: `tests/steuergruppen_test.mjs`

**Interfaces:**
- Consumes: `akkuVorbelegung`, `netzteilBedarf` (Task 2).
- Produces: Netzteil-Vorschlag `{ ziel:'netz', kat:'netzteil', typ:'B9-PSU', znr, bg, akkuanz, ah }`; `P.hinweise.netzteil: [{ znr, ring, adresse, typ }]`.
- [ ] **Step 1: Failing tests:** B9-PSU-Baugruppe ohne Import-Akku → Netzteil mit `akkuanz:2, ah:18`; DataCenter-Akku „2 x 44Ah“ hat Vorrang; Geräteverzeichnis zählt das Netzgerät nur einmal; Esser-Teilnehmer `Alarm.` ohne Netzteil am Ort → ein Bedarf.
- [ ] **Step 2–5:** Rot, umsetzen, grün, Commit.

### Task 9: Unterreiter „Import & Zentrale“

**Files:**
- Create: `web/js/importzentrale.js`, `tests/browser_import_zentrale.py` (Gerüst `tests/ibn_helfer.py`)
- Modify: `web/js/ibnanlage.js` (Reiter `['import', 'Import & Zentrale']` an erster Stelle; Knopf „Melder importieren“ → Verweis auf den Reiter), `web/js/anlage.js` (`technik`: Teil `['import', 'Import & Zentrale']`; „Melder importieren“ → Verweis), `web/js/importe.js` (Lesen mehrerer Dateien als Funktion exportieren: `dateienLesen(files, opt) → P`), `web/app.css` (Kartenraster)
- Modify: `web/wiki/…` Artikel „Anlagendaten importieren“ (neuer Weg)

**Interfaces:**
- Consumes: `dateienLesen` → `importeZusammen` → `abgleichen` je Bereich → Karten; Übernahme schreibt wie bisher `eg_<mg>` (Melder über `ENT.importAbgleichen`), `tn_*` (`teilnehmerSpeichern`), `sgv` (Steuergruppen), `el_geraeteliste_<id>`, `el_netz_<id>`; offener Vorschlag in Feldern `iv_<bereich>` der Prüfung bzw. der Anlage.
- Produces: `importZentraleAnsicht(el, { art: 'pruefung'|'anlage', id })`.

Verhalten (aus dem Entwurf):
- Kopf: Dateiwahl (mehrere), Liste der gelesenen Dateien mit Format, „? Anleitung“.
- Karten in fester Reihenfolge: Meldegruppen/Melder · Ringe · Steuergruppen (vorhandene `sgkarte.js`) · Zentrale & Baugruppen · Netzteile & Akkus · Geräte/FWP. Je Karte Zähler „gleich · abweichend · neu · fehlt“, Knöpfe „Ansehen“ und „Übernehmen“ an fester Stelle; nach Übernahme „✓ übernommen“.
- Zentrale & Baugruppen: je Zentrale ein Block mit Schalter „Hauptzentrale“ (Vorschlag aus Task 2), Tabelle Steckplatz · Baugruppe · Art.-Nr. · Katalog (✓/?/✎) · Bearbeiten; „＋ aus Katalog“ (Typauswahl wie im Gerätedialog, Hersteller → Typ, durchsuchbar), „＋ Neu“.
- Abweichend → Gegenüberstellung Bestand ↔ Datei je Feld (wie Steuergruppen-Gegenüberstellung); geschützte Felder vorausgewählt „Bestand“.
- An der Anlage: `grosseAenderung` → betroffene Karten zeigen statt „Übernehmen“ den Knopf „Anlagenänderung starten“ (übernimmt `iv_*` in den neuen Vorgang); übrige direkt, mit Verlaufseintrag (wer, wann, Datei, was).

- [ ] **Step 1: Failing browser test** `tests/browser_import_zentrale.py`: IBN → Anlage → „Import & Zentrale“ ist erster Unterreiter; Beispiel-XML aus Task 3 hochladen → Karte „Zentrale & Baugruppen“ zeigt 2 Zentralen, Hauptzentrale vorgeschlagen; „Übernehmen“ → Geräteliste enthält 2 Zentralen + Baugruppen; gleiche Datei erneut → alle Karten „gleich“, keine neuen Einträge; an der Anlage: Datei mit neuem Melder → Knopf „Anlagenänderung starten“, Baugruppen direkt übernehmbar; Handy-Breite 390 px: Karten untereinander, keine Knopfverschiebung nach Übernahme.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** `python3 tests/browser_import_zentrale.py` grün, dazu `browser_ibn_import.py`, `browser_import.py`, `browser_steuerabgleich.py`. **Step 5:** Commit.

### Task 10: Abschluss

- [ ] `AENDERUNGEN.md` (Unveröffentlicht), `docs/TODO.md` (austragen/Restpunkte), Wiki-Artikel.
- [ ] `bash tests/alle.sh --browser` – alles grün, Ausgabe gelesen; fremde rote Tests im PR benennen.
- [ ] PR nach `main` mit Vorlage; ZIP in „Claude“ auf dem PC (alte nach „Vergangene versionen“); APK über pruefbuch-android, sobald gemergt bzw. per Workflow-Lauf des Branches.
