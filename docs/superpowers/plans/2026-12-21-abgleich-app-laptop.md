# Abgleich App ↔ Laptop ohne Server – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** (1) App und Laptop desselben Kontos gleichen per Bluetooth direkt ab, übernehmen die Änderungen des anderen in die eigene Datenbank (beide Richtungen) und geben offene Server-Änderungen an den weiter, der den Server erreicht – ohne Doppel. (2) Programmweit: Felder mit offenem Konflikt tragen eine Marke mit Beschreibung beim Drüberfahren und Popup beim Klick.

**Architecture:** Neues Modul `lib/partner.py` (Partner-Tagebuch `partner_aus`, Einarbeiten je Feld, Weitergabe von `hub_aus`-Einträgen, Dateien, Schnittstelle `/api/partner/…`). Der Laptop (`geraet.py`) startet eine Bluetooth-Brücke (Kanal 23) zu seinem eigenen Port und beantwortet Partner-Anfragen; die App stößt nach jedem Server-Versuch in `kopplung.sync()` einen Partnerabgleich an. Die reine Entscheidungslogik je Feld liegt importfrei in `lib/partner_regeln.py`.

**Tech Stack:** Python-Standardbibliothek (+ `cryptography` wie bisher), SQLite, Vanilla-ES-Module in `web/js`, Playwright für den Browsertest.

**Spec:** `docs/superpowers/specs/2026-12-21-abgleich-app-laptop-design.md`

## Global Constraints

- Deutsch in Code-Kommentaren, Oberfläche, Commits. Keine neuen Abhängigkeiten.
- Keine Änderung an `pruefbuch-android`: die App nutzt `de.servicebuch.BtTunnel.start(adresse, kanal)` wie bisher.
- RFCOMM-Kanal der Partner-Brücke: **23** (`PARTNER_KANAL`); Server-Brücke bleibt 22.
- Einmal-Code: 8 Zeichen aus `kopplung.ALPHABET`, **15 Minuten** gültig, einmal verwendbar; höchstens 5 Fehlversuche je Minute (`kopplung.bremse`).
- Dateien über den Partner bis **2 MB** (`PARTNER_DATEI_MAX = 2 * 1024 * 1024`).
- Empfangene `uid`s **30 Tage** aufbewahren (`partner_empfangen`).
- Je Gerät höchstens ein Partner. Voraussetzung: gleiche `hub_kennung` und gleiches `hub_gebunden`.
- Schreibvorgänge aus dem Partner tragen `von = "Partner: <Name>"` und erzeugen weder `hub_aus` noch `partner_aus`.
- Geheime Spalten auf dem Gerät verschlüsseln: `partner_aus.felder` in `kopplung.GEHEIM` aufnehmen.
- Jede Datenausgabe in HTML über `esc()`; Oberfläche: ein Satz + `anleitungLink('bedienung-laptop-app')` (Vorgabe „Keine großen Textblöcke“), Knöpfe in `ul.knopfspalte`, Schalter als Schaltfläche.
- Versionsnummer nicht ändern. `AENDERUNGEN.md` (Unveröffentlicht), `docs/TODO.md`, `docs/VORGABEN.md` (neue Vorgabe 21.12.2026) pflegen.

## Review Focus

1. **Antwort geht verloren** (Bluetooth bricht nach dem Einarbeiten, vor der Quittung ab): nichts doppelt – weder als Feldänderung noch am Server. Test in Task 4 (`weitergabe_ohne_doppel_bei_verlorener_quittung`) und Task 3 (`erneut_gesendet_wird_uebersprungen`).
2. **Laptop gesperrt bzw. niemand angemeldet**: App bekommt 423, zeigt „Am Laptop ist niemand angemeldet“, `partner_aus` bleibt vollständig. Test in Task 3.
3. **Gerät bereinigen/leeren**: „Gerät leeren“ entfernt Partner-Kopplung und Tagebuch; „Bereinigen“ verwirft `partner_aus` nur mit derselben Nachfrage wie `hub_aus` (Anzahl offener Änderungen zählt beide). Test in Task 2.
4. **Abgeschlossene Prüfung auf einem Gerät, Weiterarbeit auf dem anderen**: der Abschluss läuft per Partner rüber; die spätere Feldänderung am anderen Gerät erzeugt keinen stillen Datenverlust, Server-Weitergabe behält `extra` (`zweiterAbschluss`). Test in Task 4.
5. **Konflikt zu einem Feld, das im Formular nicht vorkommt** (Matrix, Checkliste, Liste je Id `steuer`/`netz`): darf nicht unsichtbar bleiben – die Kopfmarke der Seite zählt ihn mit. Test in Task 7 (`kopfmarke_zaehlt_alle_felder`).
6. **Andere Konten/Server**: Verbinden mit Code eines Laptops anderen Kontos oder anderen Servers scheitert mit 409 und klarer Meldung; ein gültiges Partner-Kennwort über den lokalen Port (nicht über die Brücke) gilt nicht. Test in Task 2.

---

### Task 1: Entscheidungsregeln je Feld (rein)

**Files:**
- Create: `lib/partner_regeln.py`
- Test: `tests/partner_regeln_test.py`
- Modify: `tests/alle.sh` (Test in die Liste der Python-Tests)

**Interfaces:**
- Produces:
  - `felder_entscheiden(fremd: dict, fremd_zeit: str, eigen_offen: dict[str, str], aktuell: dict) -> tuple[dict, list[tuple[str, object, object]], set[str]]`
    - `fremd`: Felder des Partner-Eintrags; `fremd_zeit`: ISO-Zeit der Bearbeitung; `eigen_offen`: Feld → ISO-Zeit der eigenen, noch nicht ausgetauschten Änderung; `aktuell`: jetziger Datensatz.
    - Rückgabe `(uebernehmen, konflikte, eigen_streichen)`: zu schreibende Felder; Liste `(feld, verworfen, behalten)`; Felder, die aus dem eigenen `partner_aus` zu streichen sind.
  - `loeschen_entscheiden(fremd_weg: bool, fremd_zeit: str, eigen_spaetester: str | None, aktuell_weg: bool) -> tuple[bool | None, bool]` → `(neuer_weg oder None = unverändert, konflikt)`.
  - `felder_angleichen(eintrag_felder: dict, aktuell: dict) -> dict` – nur Felder, deren Wert `aktuell` entspricht (Weitergabe, Spec 10).

- [ ] **Step 1: Failing tests** in `tests/partner_regeln_test.py` (einfache `assert`, Ausgabe „ok N“ wie `revision2_test.py`):

```python
assert felder_entscheiden({"a": 1}, "2026-12-21T10:00", {}, {"a": 0}) == ({"a": 1}, [], set())
assert felder_entscheiden({"a": 1}, "2026-12-21T10:00", {"a": "2026-12-21T09:00"}, {"a": 2}) == ({"a": 1}, [("a", 2, 1)], {"a"})
assert felder_entscheiden({"a": 1}, "2026-12-21T09:00", {"a": "2026-12-21T10:00"}, {"a": 2}) == ({}, [("a", 1, 2)], set())
assert felder_entscheiden({"a": 2}, "2026-12-21T09:00", {"a": "2026-12-21T10:00"}, {"a": 2}) == ({}, [], set())   # gleich: nichts
assert loeschen_entscheiden(True, "2026-12-21T10:00", None, False) == (True, False)
assert loeschen_entscheiden(True, "2026-12-21T09:00", "2026-12-21T10:00", False) == (None, True)
assert loeschen_entscheiden(False, "2026-12-21T10:00", None, True) == (False, False)          # Wiederherstellen am Partner
assert felder_angleichen({"a": 1, "b": 2}, {"a": 1, "b": 3}) == {"a": 1}
```

- [ ] **Step 2:** `python3 tests/partner_regeln_test.py` → FAIL (ImportError).
- [ ] **Step 3:** `lib/partner_regeln.py` ohne Imports umsetzen. Gleichstand der Zeiten: Partner gewinnt nicht (eigener Wert bleibt).
- [ ] **Step 4:** Test → PASS.
- [ ] **Step 5:** Commit `Partnerabgleich: Entscheidungsregeln je Feld`.

---

### Task 2: Partner verbinden (Brücke am Laptop, Code, Kennwort, Leeren)

**Files:**
- Create: `lib/partner.py`
- Modify: `lib/kopplung.py` (`GEHEIM`, `schema_nach`, `daten_leeren`, `offen`, `status`, `merken`), `server.py` (`geraet_start`, `Handler.api`, Kennzeichnung `self.bt` auch auf dem Gerät, `ich()`), `lib/btbruecke.py` (zweite Instanz: `start(..., kanal)` darf je Kanal einmal laufen – Zustand je Kanal in `ZUSTAND_KANAL[kanal]`)
- Test: `tests/partner_test.py` (Gerüst wie `tests/kopplung_test.py`: Server + zwei Geräte `laptop`/`app`, beide an Tom gekoppelt; Brücke durch `SB_PARTNER_BRUECKE_TEST=<port>` am Laptop, Funkweg der App durch `SB_PARTNER_TEST=http://127.0.0.1:<port>`), in `tests/alle.sh` per `lauf2`

**Interfaces:**
- Consumes: `kopplung.m_hol/m_setz/m_zahl`, `kopplung.ALPHABET`, `kopplung.bremse*`, `kopplung.th`, `btbruecke.start/start_tcp/ueber_bluetooth`.
- Produces:
  - Schema in `partner.SCHEMA`: `partner(id TEXT PRIMARY KEY, name TEXT, th TEXT NOT NULL, angelegt TEXT, zuletzt TEXT)` (Laptop), `partner_code(h TEXT PRIMARY KEY, bis REAL NOT NULL)`, `partner_aus(n INTEGER PRIMARY KEY, uid TEXT NOT NULL, id TEXT NOT NULL, art TEXT NOT NULL, felder TEXT NOT NULL, weg INTEGER NOT NULL DEFAULT 0, zeit TEXT NOT NULL)`, `partner_empfangen(uid TEXT PRIMARY KEY, zeit REAL NOT NULL)`, `partner_datei(id TEXT PRIMARY KEY, fp TEXT)`.
  - Meta der App: `partner_cfg` (JSON `{adresse, name, kanal}`), `partner_token`, `partner_name`, `partner_zuletzt`, `partner_fehler`. Meta des Laptops: `partner_bt_an` ("1"/"").
  - `partner.verbunden() -> bool` (App: `partner_token` gesetzt; Laptop: Zeile in `partner`).
  - `partner.code_neu() -> str` (Laptop), `partner.koppeln_annehmen(x: dict) -> dict` (Laptop: prüft Code, `kennung`, `gebunden`; liefert `{token, name}`), `partner.koppeln(x: dict) -> dict` (App: `{bt:{adresse,name,kanal}, code}`).
  - `partner.basis() -> str` (App: Adresse über `BtTunnel` bzw. `SB_PARTNER_TEST`), `partner.anfrage(m, pfad, daten=None) -> dict` (wirft `kopplung.Netz` bzw. `kopplung.HostFehler`).
  - `partner.api(h, m, t, q, ich)` für `/api/partner/…` (Laptop, Header `Partner …`, nur über Brücke) und `partner.geraet_api(h, m, t, q, ich)` für `/api/geraet/partner/…` (eigene Oberfläche).
  - `kopplung.merken(d, aend)` schreibt zusätzlich `partner_aus` (neue `uid`, `zeit = S.jetzt()`), wenn `partner.verbunden()`.
  - `hub_aus` bekommt Spalten `uid TEXT`, `basis INTEGER` (Migration in `schema_nach` für `g_hub_aus`/`hub_aus` wie `extra`); `merken` setzt `uid`.

- [ ] **Step 1: Failing tests** in `tests/partner_test.py`:
  - `laptop_code_und_app_verbinden`: Laptop `POST /api/geraet/partner/code` → `{code}` (8 Zeichen); App `POST /api/geraet/partner/koppeln {bt:{adresse:"00:11:22:33:44:55",name:"Laptop"}, code}` → 200, App-Status `partner.verbunden == True`, Laptop-Status nennt die App.
  - `code_einmalig_und_befristet`: derselbe Code zweites Mal → 409 „Code ungültig oder abgelaufen“.
  - `anderes_konto_abgelehnt`: App an Ada gekoppelt, Laptop an Tom → 409, Text enthält „verschiedenen Konten“.
  - `kennwort_nur_ueber_bruecke`: `GET /api/partner/aenderungen` mit gültigem `Partner`-Kennwort direkt auf den Laptop-Port → 403.
  - `leeren_entfernt_partner`: App „Gerät leeren“ → `partner_token` leer, `partner_aus` leer; Status `offen` zählt vorher `hub_aus + partner_aus`-Einträge ohne doppelte Datensätze (je `n`).
- [ ] **Step 2:** `python3 tests/partner_test.py` → FAIL (404 auf `/api/geraet/partner/code`).
- [ ] **Step 3:** Umsetzen. `geraet_start`: `if K.m_hol("partner_bt_an") == "1": btbruecke.start(port, PARTNER_KANAL)`; Test: `SB_PARTNER_BRUECKE_TEST` → `btbruecke.start_tcp(...)`. `Handler`: `self.bt` auch auf dem Gerät setzen; auf dem Gerät erlaubt eine Brücken-Anfrage nur `api/status`, `api/partner/koppeln` (ohne Anmeldung) und `api/partner/…` mit `Partner`-Kennwort; `ich()` liefert für `Partner …` den gebundenen Benutzer mit Kennzeichen `partner=True`. Laptop verschlossen (`not T.offen()`) → `Fehler(423, "Am Laptop ist niemand angemeldet.")`.
- [ ] **Step 4:** Test → PASS; `python3 tests/kopplung_test.py` weiter grün.
- [ ] **Step 5:** Commit `Partnerabgleich: App und Laptop verbinden`.

---

### Task 3: Änderungen austauschen in beide Richtungen

**Files:**
- Modify: `lib/partner.py`, `lib/kopplung.py` (`sync()`: nach dem Server-Versuch `partner.sitzung(server_ok)`; `schleife()`: offene `partner_aus` lösen einen Abgleich aus wie `offen()`)
- Test: `tests/partner_test.py`

**Interfaces:**
- Consumes: `partner_regeln.felder_entscheiden`, `partner_regeln.loeschen_entscheiden`; `S.naechste_seq`, `S.jetzt`, Tabelle `konflikte`.
- Produces:
  - `partner.einarbeiten(d, eintrag: dict, partner_name: str) -> bool` – ein Tagebuch-Eintrag `{uid,id,art,felder,weg,zeit}` des Partners; überspringt bekannte `uid` (`partner_empfangen`), schreibt `daten` (je Feld `fv`, `von`), legt Konflikte ab (`von = "Partner: <Name> (gleichzeitig geändert)"`), streicht unterlegene eigene Felder aus `partner_aus`. In einer Transaktion unter `S.schreib_sperre`.
  - Laptop-Schnittstelle: `POST /api/partner/aenderungen {liste}` → `{quittiert:[uid]}`; `GET /api/partner/aenderungen` → `{liste}` (höchstens 500, `mehr`); `POST /api/partner/quittung {uids}` → `{ok}`.
  - `partner.sitzung(server_ok: bool) -> None` (App): Schritte 6.2–6.3 der Spec, dann `weitergeben(server_ok)` (Task 4) und `dateien()` (Task 5); setzt `partner_zuletzt`, `partner_fehler`. `kopplung.Netz` → nur `partner_fehler = "Laptop nicht erreichbar"`.
  - `kopplung.status()` ergänzt `partner: {verbunden, name, zuletzt, fehler, offen}`.

- [ ] **Step 1: Failing tests:**
  - `app_aenderung_kommt_am_laptop_an`: Server aus; App ändert Kunde `k1.name = "Neu App"`; App `jetzt` → Laptop `/api/daten/k1` hat `"Neu App"`, `von` beginnt mit „Partner:“; Laptop `hub_aus` enthält **keinen** Eintrag für `k1`.
  - `laptop_aenderung_kommt_in_der_app_an`: Laptop ändert `k1.ort = "Laptopstadt"`; App `jetzt` → App hat `"Laptopstadt"`.
  - `gleichzeitig_spaeter_gewinnt`: beide ändern `k1.name` (Laptop zuerst, App 1 s später); App `jetzt` → beide haben den App-Wert; am Laptop ein Konflikt mit `verworfen` = Laptop-Wert; in der App kein Konflikt.
  - `loeschen_laeuft_rueber`: App löscht Notiz `n1` → am Laptop `weg`.
  - `erneut_gesendet_wird_uebersprungen`: Partner-Eintrag mit bekannter `uid` zweimal `POST /api/partner/aenderungen` → zweiter Aufruf quittiert, ändert `v` nicht.
  - `laptop_verschlossen`: Laptop abmelden (Daten zu) → App `jetzt` → Status `partner.fehler` enthält „niemand angemeldet“, App-`partner_aus` unverändert.
- [ ] **Step 2:** Tests → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `python3 tests/partner_test.py` → PASS.
- [ ] **Step 5:** Commit `Partnerabgleich: Änderungen in beide Richtungen`.

---

### Task 4: Offene Server-Änderungen weitergeben (ohne Doppel)

**Files:**
- Modify: `lib/partner.py`, `lib/kopplung.py` (`senden()`: `basis` des Eintrags vor `hub_basis`; Pakete mit gemischter Herkunft wie bisher)
- Test: `tests/partner_test.py`

**Interfaces:**
- Consumes: `partner_regeln.felder_angleichen`, `kopplung.senden`, `hub_aus.uid/basis`.
- Produces:
  - Laptop: `GET /api/partner/weitergabe` → `{liste:[{uid,id,art,felder,weg,extra,basis}]}` (Basis = `hub_basis.hv` zum Zeitpunkt der Abgabe); `POST /api/partner/weitergabe/quittung {uids}` → Laptop löscht diese `hub_aus`-Zeilen. `POST /api/partner/weitergabe {liste}` → Laptop übernimmt in `hub_aus` → `{quittiert}`.
  - `partner.weitergeben(server_ok: bool) -> int` (App): `server_ok` → holen, übernehmen (`felder_angleichen` gegen `daten`; leere Einträge ohne `weg` entfallen), quittieren, `kopplung.senden()`; sonst eigene `hub_aus` abgeben und nach Quittung löschen. Rückgabe: Anzahl gewanderter Einträge.

- [ ] **Step 1: Failing tests:**
  - `laptop_gibt_app_aenderung_an_server`: App erreicht den Server nicht (App mit `SB_BT_TEST` auf einen freien, unbenutzten Port starten und `POST /api/geraet/weg {wahl:"bt"}`), Laptop erreicht ihn; App ändert `k1.tel`; App `jetzt` → Laptop `jetzt` → Server hat `k1.tel`, Verlauf zeigt die Änderung einmal; danach App mit Server → Server-`v` von `k1` unverändert, keine neuen Konflikte.
  - `app_gibt_laptop_aenderung_an_server`: Laptop ohne Server, App mit Server; Laptop ändert `k1.ort`; App `jetzt` → Server hat `k1.ort`; Laptop `hub_aus` leer.
  - `weitergabe_ohne_doppel_bei_verlorener_quittung`: Quittung verwerfen (Test-Hook `SB_PARTNER_TEST_QUITTUNG_WEG=1` am Laptop lässt `weitergabe/quittung` einmal mit 500 scheitern); nächste Sitzung → am Server genau ein Eintrag im Verlauf, `partner_empfangen` enthält die `uid`.
  - `zweiter_abschluss_bleibt_erkannt`: Prüfung am Laptop abgeschlossen, an der App derselbe Abschluss mit anderer Feldänderung, App gibt an Laptop weiter → Server legt eine Revision an (wie `kopplung_test` „zweiter Abschluss“), kein 409.
- [ ] **Step 2:** Tests → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `python3 tests/partner_test.py` und `python3 tests/kopplung_test.py` → PASS.
- [ ] **Step 5:** Commit `Partnerabgleich: Weitergabe an den Server ohne Doppel`.

---

### Task 5: Dateien über den Partner

**Files:**
- Modify: `lib/partner.py`, `lib/kopplung.py` (`dateien_abgleichen` Schritt 3: `fp == 'partner'` nie löschen; Schritt 1: `fp == 'partner'` nicht hochladen)
- Test: `tests/partner_test.py`

**Interfaces:**
- Consumes: `S.datei_pfad`, `S.datei_lesen`, `kopplung.datei_fp`, `partner_datei`.
- Produces:
  - Laptop: `GET /api/partner/dateien` → `{liste}` (Angaben wie `/api/hub/dateien`), `GET /api/partner/dateien/<id>` (Inhalt), `POST /api/partner/dateien?<Angaben>&pflicht=0|1` (Inhalt), `PUT`/`DELETE` wie am Server.
  - `partner.dateien(server_ok: bool) -> None` (App): neue/geänderte in beide Richtungen bis `PARTNER_DATEI_MAX`; Upload-Pflicht folgt der Richtung von `weitergeben` (Spec 9).

- [ ] **Step 1: Failing tests:**
  - `foto_app_zum_laptop`: App lädt 50-KB-Bild; Server aus; App `jetzt` → Laptop hat Datei (gleiche `sha`); Laptop erreicht Server → Server hat Datei genau einmal; App danach mit Server → kein zweiter Upload (Server-`dateien` 1 Zeile).
  - `foto_laptop_zur_app`: umgekehrt.
  - `grosse_datei_wartet`: 3-MB-Datei geht nicht über den Partner, Status nennt sie nicht als Fehler.
- [ ] **Step 2:** FAIL. **Step 3:** Umsetzen. **Step 4:** PASS (`partner_test`, `kopplung_test`).
- [ ] **Step 5:** Commit `Partnerabgleich: Dateien`.

---

### Task 6: Oberfläche, Hilfe, Unterlagen

**Files:**
- Modify: `web/js/einstellungen.js` (Abschnitt in `abgleich(c)`), `web/app.css` (nur falls nötig), `web/wiki.json` (Artikel `bedienung-laptop-app`, Verweis in `bedienung-anleitungen`), `AENDERUNGEN.md`, `docs/TODO.md`, `docs/VORGABEN.md`
- Test: `tests/browser_partner.py` (Gerüst `tests/browser_kopplung.py`, Server + Laptop + App, Bluetooth-Liste nachgebildet wie dort)

**Interfaces:**
- Consumes: `/api/geraet/partner/{code,koppeln,trennen,bt}`, `kopplung.status().partner`, `anleitungLink`.
- Produces: Aktionen `A.partnerCode`, `A.partnerKoppeln`, `A.partnerTrennen`, `A.partnerBt` in `einstellungen.js`.

- [ ] **Step 1: Failing test** `tests/browser_partner.py`:
  - Laptop: Abschnitt „App per Bluetooth“ sichtbar (nur wenn `status.app == false`), Schalter „Bluetooth für die App“ ist eine Schaltfläche mit `aria-pressed`; „App verbinden …“ zeigt 8-stelligen Code.
  - App (Status `app == true`): Abschnitt „Laptop per Bluetooth“, Laptop aus Liste wählen, Code eingeben, „Verbinden“ → Text „Verbunden mit Laptop“; „Jetzt abgleichen“ → Kundenname vom Laptop erscheint in der Kundenliste der App.
  - Beide Abschnitte enthalten einen Link „Hilfe“; Handy-Breite 390 px: keine waagerechte Rollleiste.
- [ ] **Step 2:** FAIL. **Step 3:** Umsetzen; Wiki-Artikel kurz: Voraussetzungen (gleiches Konto und Server, Bluetooth-Kopplung im Betriebssystem), Verbinden, was ausgetauscht wird, gleichzeitige Änderungen, Grenzen (2 MB, Kollegen-Änderungen nur über Server, Server und Laptop auf einem PC).
- [ ] **Step 4:** `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 tests/browser_partner.py` → PASS; dann `bash tests/alle.sh` (ohne Browser) grün.
- [ ] **Step 5:** `AENDERUNGEN.md` (Unveröffentlicht: „Abgleich App ↔ eigener Laptop per Bluetooth ohne Server …“ mit Dateinamen), `docs/TODO.md` austragen, `docs/VORGABEN.md` unter „Betrieb und Daten“: „**Abgleich App ↔ Laptop** (21.12.2026): App und Laptop desselben Kontos gleichen per Bluetooth auch ohne Server ab; beide übernehmen die Änderungen des anderen, in beide Richtungen; wer den Server erreicht, gibt weiter.“ Commit `Partnerabgleich: Oberfläche und Hilfe`.

---

### Task 7: Konflikt-Marke an Feldern (programmweit, unabhängig von Task 1–6, darf zuerst laufen)

**Files:**
- Create: `web/js/konfliktmarke.js` (rein, ohne Imports), `tests/konfliktmarke_test.mjs`
- Modify: `web/js/kern.js` (`felder()`; Ablage `konflikteSetzen(map)`), `web/js/app.js` (Konflikte nach Anmeldung und nach jedem Abgleich laden; Kopfmarke auf Datensatzseiten; Aktion `A.kfMarke` öffnet Popup), `web/js/einstellungen.js` (Übernehmen/Erledigt als gemeinsame Funktionen exportieren statt nur `A.kfUebernehmen`/`A.kfErledigt`), `server.py` (`konflikte()`: `GET ?marken=1` ab Stufe 1 mit Sichtfilter, liefert nur `id, datensatz, art, feld, verworfen, behalten, von, zeit`), `web/app.css` (`.kf-marke`), `web/wiki.json` (Artikel `bedienung-abgleich`: Absatz „Marke ⚠ an Feldern“)
- Test: `tests/konfliktmarke_test.mjs`, `tests/server_test_konflikte_marken.py` (in `tests/alle.sh`), `tests/browser_konfliktmarke.py`

**Interfaces:**
- Produces:
  - `konflikteJeDatensatz(liste: Konflikt[]) -> Map<string, Map<string, Konflikt[]>>` (Datensatz → Feld → Konflikte, neueste zuerst; Feld `weg` zählt nur in der Kopfmarke).
  - `markeTitel(k: Konflikt[], feldName: string) -> string` – Text für `title` (Wortlaut Spec, Werte auf 60 Zeichen gekürzt).
  - `markeHtml(id: string, feld: string, k: Konflikt[], feldName: string) -> string` – `<button type="button" class="kf-marke" data-a="kfMarke" data-ds=… data-feld=… title=… aria-label="Gleichzeitige Änderung: …">⚠</button>`; leer ohne Konflikte. Werte über eine übergebene `esc`-Funktion: Signatur `markeHtml(id, feld, k, feldName, esc)`.
  - `kopfMarkeHtml(id: string, map, esc) -> string` – „⚠ n gleichzeitige Änderungen“ (Knopf, öffnet das Popup mit allen Feldern des Datensatzes).
  - `kern.konfliktMarke(id: string, feld: string, feldName: string) -> string` (nutzt die abgelegte Map).

- [ ] **Step 1: Failing tests**
  - `konfliktmarke_test.mjs`: Map gruppiert zwei Konflikte desselben Felds, neuester zuerst; `markeHtml` ohne Konflikt → `''`; mit Konflikt enthält `data-a="kfMarke"`, `title` beginnt mit „Gleichzeitig geändert am“, `<script>` im Wert erscheint maskiert; `kopfmarke_zaehlt_alle_felder`: Konflikte auf `ck_3` und `steuer` ohne Formularfeld → Kopfmarke „2 gleichzeitige Änderungen“.
  - `server_test_konflikte_marken.py`: Techniker `GET /api/konflikte?marken=1` → 200, nur Konflikte seiner sichtbaren Anlagen; Techniker `GET /api/konflikte` (Liste) bleibt 403; `POST /api/konflikte/<id>` als Techniker → 403.
  - `browser_konfliktmarke.py` (Gerüst `tests/ibn_helfer.py`): zwei Sitzungen ändern `kunde.name` gleichzeitig → im Bearbeiten-Dialog des Kunden steht hinter „Name“ eine `.kf-marke` mit `title`; Klick öffnet Popup mit beiden Werten; „Verworfenen übernehmen“ (Projektleiter) setzt den Wert und die Marke verschwindet; als Techniker ohne Knöpfe; Handy-Breite 390 px: Marke tippbar (mind. 32 px Trefferfläche), Popup ohne waagerechte Rollleiste.
- [ ] **Step 2:** `node tests/konfliktmarke_test.mjs`, `python3 tests/server_test_konflikte_marken.py` → FAIL.
- [ ] **Step 3:** Umsetzen. Laden der Konflikte: nach Anmeldung, nach jedem Abgleich (bestehendes Ereignis der Oberfläche nach `sync`), höchstens alle 30 s; ohne Verbindung im Browser bleibt die letzte Liste.
- [ ] **Step 4:** Tests → PASS; `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 tests/browser_konfliktmarke.py` → PASS.
- [ ] **Step 5:** `AENDERUNGEN.md` (Unveröffentlicht), `docs/VORGABEN.md` unter Oberfläche: „**Konflikte am Feld sichtbar** (21.12.2026): Felder mit offenem Konflikt tragen ⚠; Drüberfahren zeigt eine Beschreibung, Klick ein Popup mit beiden Werten.“ Commit `Konflikt-Marke an Feldern`.
