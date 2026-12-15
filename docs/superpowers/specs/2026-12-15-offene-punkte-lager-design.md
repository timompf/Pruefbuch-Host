# Offene Punkte, Steuergruppen-Abgleich, Import-Hilfe, Revision, Blockschaltbild, Lager – Entwurf

Auftraggeber: Timon · Auftrag vom 15.12.2026 · Grundlage: `main` = Release 1.14.0 · Plan folgt unter `docs/superpowers/plans/2026-12-15-offene-punkte-lager-plan.md`

## Zweck

Der Auftrag vom 15.12.2026 hat drei Teile:
1. **Alles Offene erledigen.** Gemeint sind die Punkte aus den letzten Aufträgen und die, die unterwegs aufgefallen sind. Dazu gehören ausdrücklich die drei großen Vorhaben: der doppelte Abschluss einer Prüfung (Revision), das frei verschiebbare Blockschaltbild und die Lagerverwaltung. Punkte, die nur der Auftraggeber entscheiden konnte, gelten wie vorgeschlagen als freigegeben.
2. **Eigene Steuergruppen bleiben, wie sie sind.** Ein Import darf keine Steuergruppe überschreiben oder verdoppeln, die jemand angelegt hat. Grund: An einer Anlage können Steuerungen direkt an der Zentrale hängen, die im Ring-Import gar nicht vorkommen. Gewünscht ist eine Gegenüberstellung von Import und Bestand.
3. **Import-Anleitungen im Wiki**, Kategorie „Bedienung des Servicebuchs“. Wo bekannt, steht dort auch, wie man die Datei aus der Herstellersoftware herausbekommt.

## Pakete und Reihenfolge

Jedes Paket hat einen eigenen Branch von aktuellem `main` und einen eigenen Pull Request. Die Reihenfolge:

| Paket | Branch | Inhalt |
|---|---|---|
| P1 | `fix/offene-punkte-15-12` | Korrekturen: CI grün, Wiederherstellen gelöschter Datensätze, Leistung von `sicht()`, Konten mit gleichem Namen, aufgeschobene Kleinigkeiten, Grenzen aus Paket E, Reste der Liste vom 13.12., Buchhaltung in `docs/TODO.md` |
| P2 | `feature/steuergruppen-abgleich` | Gegenüberstellung von Import-Vorschlag und vorhandenen Steuergruppen, in IBN und Anlagentechnik |
| P3 | `docs/wiki-import` | Wiki-Artikel zu allen Importen, tolerantere Erkennung, hilfreiche Fehlermeldungen, Link „? Anleitung“ in den Dialogen |
| P4 | `feature/abschluss-revision` | Zwei Geräte schließen offline dieselbe Prüfung ab → der zweite Abschluss wird automatisch eine Revision mit den Ergebnissen beider Geräte (Entscheidung B2) |
| P5 | `feature/blockschaltbild-frei` | Geräte im Blockschaltbild frei verschieben (Maus, Finger, Tastatur), Positionen bleiben beim Neu-Erzeugen |
| P6 | `feature/lager-1-kern` … `feature/lager-5-prognose` | Lagerverwaltung in fünf Stufen, dazu ein Pull Request in pruefbuch-android für die Benachrichtigung |

Begründung der Reihenfolge:
- **P1 zuerst.** Solange die Browsertests auf GitHub rot sind, kann kein Pull Request sauber grün werden. Die Regel zum Wiederherstellen ändert außerdem den Abgleich, auf dem P2, P4 und P6 aufbauen.
- **P2 vor P3.** Das Wiki beschreibt die Gegenüberstellung, also muss es sie vorher geben.
- **P4 und P5 sind unabhängig.** Sie können nach P1 auch gleichzeitig laufen. P4 berührt `server.py` und `revision.js`, P5 berührt `blockschaltbild.js` und `bsbeditor.js`, die Dateien überschneiden sich also nicht.
- **P6 zuletzt, in Stufen.** Die Lagerverwaltung ist das größte Vorhaben. Jede Stufe ist für sich lieferbar. Stufe 1 braucht die Regeln aus P1 (Wiederherstellen, Sichtbarkeit).

## Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**
- Die GitHub-Tests auf `main` sind grün, auch die Browsertests.
- Ein gelöschter Datensatz kommt nur durch eine ausdrückliche Wiederherstellung zurück, und nur wenn das Konto auch löschen dürfte. Eine Änderung, die offline an einem inzwischen gelöschten Datensatz gemacht wurde, wird sichtbar abgelehnt und nicht stillschweigend wiederbelebt.
- Ein Import ändert und löscht keine vorhandene Steuergruppe. Der Benutzer sieht Import und Bestand nebeneinander und ordnet zu.
- Wer eine Herstellerdatei importieren will, findet im Wiki, welche Datei er braucht, wie er sie bekommt und was das Programm daraus macht.
- Zwei Abschlüsse derselben Prüfung verlieren keine Ergebnisse.
- Geräte im Blockschaltbild lassen sich dort hinlegen, wo man sie haben will, und bleiben dort.
- Die Lagerverwaltung zeigt Bestände, nimmt Buchungen offline an, meldet Bedarf und funktioniert mit Scan und Auftrags-PDF.

**Nicht-Ziele**
- Keine Prüfung der Symbole FSD/FSE/Blitzleuchte gegen DIN 14034-6. Die Norm liegt nicht vor, deshalb bleibt nur der Vermerk in `docs/TODO.md`.
- Keine Preise, Seriennummern, Chargen und Lagerplätze im Lager (Lastenheft, Abschnitt 2).
- Ersatzteile beim Kunden sowie Werkzeug und Prüfgeräte gehören **nicht** zur Lagerverwaltung. So hat der Nutzer es in Abschnitt 12 entschieden.
- Keine automatische Bestellung.
- Kein Push-Dienst von Google (Firebase).
- Keine erfundenen Menüpfade im Wiki.

**Anti-Ziele**
- Ein Import legt eine zweite „Sirenen OG“ neben die von Hand angelegte.
- „Wiederherstellen“ wird zur Hintertür: Ein Konto, das nicht löschen darf, holt Gelöschtes zurück.
- Der zweite Abschluss überschreibt still die Ergebnisse des ersten. Ebenso falsch wäre es, wenn er im Konfliktspeicher verschwindet und dort niemand ihn findet.
- Ein frei verschobenes Gerät springt beim nächsten „Ringe neu einlesen“ zurück.
- Der Lagerbestand ist eine überschreibbare Zahl, oder ein Lager zeigt einen negativen Bestand.
- Eine Benachrichtigung auf dem Sperrbildschirm nennt Artikel, Kunden oder Objekte.

## Rahmenbedingungen (für alle Pakete)

- Es gelten alle Regeln aus `CLAUDE.md` und `MITARBEIT.md`:
  - Deutsch in Oberfläche, Kommentaren und Commits.
  - Keine neuen Abhängigkeiten (Python nur `cryptography`, Web ohne Build-Schritt).
  - Jede Ausgabe von Daten über `esc()`.
  - Offline-first.
  - Abgleich je Feld: Listen, die zwei Geräte gleichzeitig ändern könnten, bekommen ein Feld je Eintrag.
  - Testgetrieben: zuerst der rote Test.
  - Ein Branch je Paket bzw. je Stufe, Pull Request nach `main`, nie auf `main` pushen.
  - Eintrag in `AENDERUNGEN.md` unter **Unveröffentlicht**.
  - Aufgabe in `docs/TODO.md` ein- und austragen.
  - Versionsnummer nicht ändern.
  - Keine Kundendaten, Kennwörter oder Schlüssel ins Repository.
- **Testdaten:** Herstellerdateien liegen nur im Ordner „Fachwissen“ beim Auftraggeber. Für Tests werden Beispieldateien unter `tests/beispieldaten/` erfunden. Das gilt auch für Datanorm-, CSV- und Auftrags-PDF-Beispiele für das Lager; die echten Beispiele schickt der Nutzer später.
- **pruefbuch-android bleibt unberührt**, mit einer Ausnahme: dem Pull Request für die Benachrichtigung in P6 Stufe 5. Die App baut `server.py`, `geraet.py`, `lib/*.py` und `web/` ein. Neue Dateien in `lib/` und `web/js/` funktionieren dort ohne Änderung. Neue Dateinamen außerhalb dieser Orte sind im Pull Request zu nennen.
- **Bestehende Tests** werden nur angepasst, wenn sich das Verhalten gewollt ändert. Die Begründung steht dann im Pull Request.

---

## P1 – Korrekturen (`fix/offene-punkte-15-12`)

### P1.1 GitHub-Tests grün

**Ausgangslage.** Auf `main` sind in GitHub Actions drei Browsertests rot (`docs/TODO.md`, „Geplant“). Lokal sind sie grün.

| Test | Befund | Festlegung |
|---|---|---|
| `browser_ueberlappung` (über `tests/layout_rundgang.py`, Prüfung `zustandswechsel`, Zeile „Meldegruppen: Auswahl einer Gruppe verschiebt keine Schaltfläche …“) | **Echter Fehler.** In `web/js/anlage.js` › `gruppen()` steht in der Leiste `#mg-auswahl` vor „Auswahl aufheben“ (`data-a="mgKeine"`) der Zähler `#mg-anz`. Er wechselt von „0 Gruppen gewählt“ zu „1 Gruppe gewählt“ und wird dadurch kürzer, also rückt der Knopf bei 390 px um etwa 10 px. | Der Zähler bekommt eine feste Mindestbreite, die für „999 Gruppen gewählt“ reicht (CSS `min-width` in `ch`, Ziffern mit `font-variant-numeric: tabular-nums`). Alternativ steht er hinter dem Knopf. Der vorhandene Zustandswechsel-Test bleibt unverändert und wird grün. Mit geprüft wird, dass `.mgl-weg` am Handy rechtsbündig bleibt (offener Punkt aus A3). |
| `browser_liste1412`, `browser_liste1312` | Nur in CI rot, Zeitüberschreitungen. `browser_liste1312.py` hat 78 feste `wait_for_timeout`. Beide laufen mit `PARALLEL=2` neben anderen Browsertests. Chrome startet überall mit `args=["--no-sandbox"]`, das gemeinsame Gerüst `tests/ibn_helfer.py` setzt `expect.set_options(timeout=10000)`. | (1) Zuerst die Ursache aus den Protokollen ermitteln: `gh run download` des letzten roten Laufs, Artefakt `browserprotokolle`. Die Zeile mit der Zeitüberschreitung steht im Pull Request. (2) Feste Wartezeiten an den betroffenen Stellen durch Bedingungen ersetzen (`warte(pg, …)` aus `ibn_helfer.py`, `wait_for_selector`). (3) Neuer gemeinsamer Helfer `tests/helfer/browser.py`: `starten(p)` setzt die Chrome-Schalter `--no-sandbox --disable-dev-shm-usage --disable-gpu` und eine Standard-Zeitgrenze `TEST_ZEIT` (Vorgabe 10 s, in CI 20 s über `env` in `.github/workflows/tests.yml`). Neue und geänderte Tests nutzen ihn; die übrigen ziehen schrittweise um, kein Massenumbau. (4) Hilft das nicht, kommen beide Tests in `ALLEIN` in `tests/alle.sh`, wie heute schon `browser_import`. |

**Abnahme:** Ein Lauf von „Tests“ auf dem Pull Request ist grün, ohne `WACKELIG`-Zeile für diese drei Tests.

### P1.2 Gelöschte Datensätze nur ausdrücklich wiederherstellen

**Ausgangslage im Code** (`server.py` › `zusammenfuehren`):
- Hat ein Datensatz `weg = 1` und kommt eine Änderung mit Feldern, setzt `neu_weg = 1 if weg else (row["weg"] if not felder else 0)` ihn wieder auf sichtbar. Dafür reicht das Schreibrecht (`SCHREIBEN`).
- Zusätzlich gilt die Sichtprüfung `if V is not None and row and not row["weg"]` nur für **nicht** gelöschte Datensätze. Ein Konto mit eingeschränkter Sicht kann also einen gelöschten Datensatz einer fremden Anlage wiederbeleben.
- Am Gerät hebt `speicher.js` › `speichere()` ein lokales `weg` auf, sobald Felder gesetzt werden: `if (r.weg && …) { r.weg = false; … }`.

**Regel:**
1. **Wiederbeleben** heißt: Am Server ist `row["weg"] = 1`, die Änderung hat kein `weg` und mindestens ein Feld. Das ist nur erlaubt, wenn
   - die Änderung das Kennzeichen `wiederherstellen: true` trägt (neben `felder`, nicht als Feld),
   - das Konto die Stufe `LOESCHEN.get(art, SCHREIBEN[art])` hat, also dieselbe wie zum Löschen (für `pruefung` gilt die Sonderregel „laufend“ nicht),
   - die Sichtprüfung besteht, als wäre der Datensatz vorhanden: Anlage in `V` bzw. Objekt/Kunde in `sicht_filter`.
2. **Ohne Kennzeichen** antwortet der Server mit 409: „Dieser Eintrag wurde inzwischen gelöscht (am TT.MM.JJJJ von <Name>). Deine Änderung wurde nicht übernommen; sie ist unter Einstellungen › Konflikte aufgehoben.“ Name und Zeit kommen aus `daten.von` und `daten.zeit`. Die gesendeten Felder werden wie bei Protokollen in `konflikte` abgelegt; die Bedingung `protokoll_konflikt` in `sync_senden` wird um diesen Fall erweitert, nichts geht verloren.
3. **Ohne Recht** (Kennzeichen da, Stufe zu niedrig) antwortet der Server mit 403 „Wiederherstellen ist für dich nicht freigegeben.“ Die Felder landen ebenfalls in `konflikte`.
4. **Gerät** (`speicher.js`):
   - `speichere()` hebt `weg` nicht mehr stillschweigend auf. Neu ist `wiederherstellen(art, id, felder)`: setzt `r.wiederDirty = true` und sendet das Kennzeichen mit.
   - Bei der Ablehnung bleibt es wie heute: Der Stand des Servers wird geholt (`daten/<id>`), der Eintrag ist danach lokal gelöscht. Die Meldung erscheint als Toast.
   - Gekoppelte Geräte (`geraet.py`, `lib/kopplung.py` › `merken`) reichen das Kennzeichen unverändert an den Server weiter.
5. **Bedienung:** In Einstellungen › Konflikte bekommt ein Eintrag zu einem gelöschten Datensatz statt „Wert übernehmen“ den Knopf „Eintrag wiederherstellen“. Sichtbar ist er nur mit Löschrecht für diese Art; er ruft `wiederherstellen()` mit allen aufgehobenen Feldern dieses Datensatzes auf. Einen Papierkorb für Datensätze gibt es weiterhin nicht (Nicht-Ziel).
6. Einträge in Listenfeldern mit `weg: true` (Notizen `no_<id>`, `el_<liste>_<id>`) sind keine gelöschten Datensätze; für sie ändert sich nichts.

**Tests:**
- Server: `tests/server_test_v19.py` oder ein neuer Test `tests/server_test_wiederherstellen.py` mit diesen Fällen:
  - Techniker ändert offline einen gelöschten Mangel → 409 und Konflikt angelegt;
  - Techniker mit Kennzeichen → 403;
  - Projektleiter mit Kennzeichen → wiederhergestellt;
  - Konto mit eingeschränkter Sicht und fremder Anlage → 403;
  - `pruefung`, die als laufende verworfen wurde: Wiederherstellen braucht Stufe 2.
- Node: `tests/abgleich_test.mjs` – `speichere` auf einen gelöschten Datensatz belebt ihn nicht.

### P1.3 Leistung von `sicht()`

**Ausgangslage:** `sicht(d, ich, geraet)` liest bei jedem Aufruf alle Objekte, Aufträge, Termine, Prüfungen, Einsätze, Personen und Anlagen. Aufgerufen wird es bei jedem `sync_holen` und **bei jeder einzelnen Änderung** in `zusammenfuehren`, also bis zu 300-mal je Paket. Dazu kommen `konflikte`, `dateien` und andere.

**Festlegung:** ein Zwischenspeicher im Speicher des Servers, kein Umbau der Tabelle.
- Schlüssel: Konto-Id, Rolle, Hash von `rechte`, Umfang und `plus` des Geräts, heutiges Datum (wegen der Vorschau-Tage) und ein **Sichtstand**.
- Der Sichtstand ist ein Zähler in `meta` (`sicht_stand`). Er erhöht sich nur, wenn `zusammenfuehren` einen Datensatz der Arten `anlage`, `objekt`, `kunde`, `auftrag`, `termin`, `pruefung`, `einsatz`, `person` oder die Einstellungen `listen` bzw. `vorgaben` schreibt, außerdem bei Änderungen an Benutzern (Rolle, Rechte, Name).
- Größe: höchstens 64 Einträge, der älteste fällt heraus. Der Speicher hängt an `lokal`/Modul und wird mit `schreib_sperre` geschützt.
- `sicht_filter` bekommt denselben Zwischenspeicher (Schlüssel plus `V`-Hash).
- Innerhalb eines Pakets in `sync_senden` ändert sich der Sichtstand nur, wenn eine der genannten Arten geschrieben wird. Bei Paketen aus Melderergebnissen, Buchungen und Markern wird `sicht()` damit nur einmal berechnet.
- Test: `tests/server_test_v19.py` (oder neu) zählt die Datenbankabfragen über einen Zähler-Wrapper. 300 Änderungen an `marker` führen zu genau einer Berechnung. Eine Änderung an `anlage.techniker` macht den Zwischenspeicher ungültig, und das Ergebnis ist danach richtig.
- Messwert im Pull Request: `tests/speicher_last.py` vorher und nachher.

### P1.4 Zwei Konten mit gleichem Namensschlüssel

**Ausgangslage:**
- `meine_namen()` (`server.py`) und `meineNamen()` (`web/js/personen.js`) nehmen den Schlüssel des Kontonamens (`ST.schluessel`) immer auf.
- Heißen zwei Konten gleich oder nur anders geschrieben (z. B. „Müller Jan“ und „Jan Mueller“), sehen beide mit „nur zugewiesene Anlagen“ die Anlagen des jeweils anderen. Dasselbe passiert, wenn eine Person mit diesem Namen einem **anderen** Konto zugeordnet ist.

**Regel:**
1. Der Kontoname zählt nur, wenn **kein anderes aktives Konto** denselben Schlüssel hat und **keine Person** mit diesem Namen oder Alias einem anderen Konto zugeordnet ist.
2. Ist der Name mehrdeutig, zählen für dieses Konto nur die Personen, die ihm ausdrücklich zugeordnet sind (Name und Aliase).
3. Einstellungen › Benutzer › Techniker zeigt bei solchen Konten „⚠ Name mehrdeutig – bitte eine Person zuordnen“. Die Zuordnung macht der Administrator wie bisher.
4. Server und Oberfläche nutzen dieselbe Regel. Am Gerät kommt die Liste der Konten aus dem vorhandenen Techniker-Cache; ohne Cache gilt die Regel am Server, sie ist ohnehin maßgeblich.
- Tests: `tests/server_test_personen.py` (zwei Konten „Jan Müller“/„Mueller Jan“ sehen nur ihre eigenen Anlagen) und `tests/personen_test.mjs` (dieselbe Regel in `meineNamen`).

### P1.5 Aufgeschobene Kleinigkeiten aus dem Plan vom 14.12.2026

Quelle: `.superpowers/sdd/2026-12-14-liste-14-12-plan/progress.md`, Zeilen mit „deferred“ und PR-Grenzen. Jeder Punkt wird behoben (**B**) oder bewusst fallen gelassen (**F**, mit Grund).

| Herkunft | Punkt | Entscheidung |
|---|---|---|
| A1 | `speicher.js` › `api()`: der `catch`-Zweig setzt `S.keinServer` nicht zurück; kein Test für nurLokal + Fehler | **B** mit Test |
| A2 | Mindesthöhe der Planfläche bleibt stehen, wenn das Bild nie lädt | **B**: bei `error` des Bildes zurücksetzen |
| A2 | Bildadresse doppelt zu `speicher.js`; ungenutzte Importe im Test; Test schützt nur den 3. Klick | **F**: kein Nutzen für Benutzer; die Importe im Test werden beim nächsten Anfassen der Datei bereinigt |
| A3 | `.mgl-weg` am Handy rechtsbündig ungeprüft | **B**: in P1.1 mitgeprüft |
| A4 | `URLSearchParams` verfälscht `&`, `/` und `+` in der Herkunft (`?zurueck=`); kein Test für ein fehlerhaftes `%` in `dokLink` | **B**: Herkunft mit `encodeURIComponent`/`decodeURIComponent` und Schutz vor `URIError`, mit Test |
| A4 | 6 Arten per `dokumentAusDaten` statt Knopf getestet; 5 Tests mit `split('?')[0]` | **F**: im PR vom 14.12. begründet |
| Final A | `hub_fehler` (Abgleich Gerät → Server) färbt das Sync-Symbol nicht rot | **B** |
| Final A | Gerätestatus nur alle 20 s | **F**: genügt; kürzer belastet das Gerät |
| B1 | keine Feldprüfung für `person` (`aliase` als Liste von Texten, `konto` nach `ID_OK`) | **B** in `stamm_pruefen` (`server.py`) |
| B3 | Import offline ohne Techniker-Cache legt eine Person auch für Kontonamen an | **F**: die Technikerliste zeigt sie als Vorschlag zum Zusammenführen |
| B4 | Entfernen von Dubletten per Set löscht unbeteiligte exakte Dubletten in Listen, in denen ein Treffer liegt | **B** (`personen.js` › `zusammenfuehrenPlan`): nur den ersetzten Namen entdoppeln |
| Final B | Projektleiter kann `zusammengefuehrt` und `name` an einer Person mit Konto setzen | **B**: an Personen mit Konto ändert nur der Administrator `name` und `zusammengefuehrt` |
| Final B | Kürzel älterer Daten mit mehr als 20 Zeichen führen bei erneutem Senden zu 400 | **B**: Länge nur prüfen, wenn sich das Feld ändert |
| C1 | Pausieren schreibt den ganzen Eintrag `vo_<id>` | **F**: der Eintrag ist schon das Feld je Eintrag; das entspricht der Spec |
| C2 | Fallback von `ziel()` ohne lokalen Auftrag verteilt Zeiten auf zwei Datensätze | **B**: ohne lokalen Auftrag gibt es keinen Fallback auf die Prüfung, stattdessen den Hinweis „Auftrag noch nicht geladen – bitte abgleichen“ |
| C2 | Pfade von `vorgangBeenden` (Abbruch, IBN, Einsatz, Auftrag fertig, Archiv) ohne Browsertest | **B**: ein Browsertest je Pfad im vorhandenen `tests/browser_mein.py` |
| C3 | Gleiche Tagesbuchung bei zwei Vor-Ort-Einträgen an einem Tag zählt doppelt; toter Zweig der Ende-Spalte; Neuzeichnen nach Abbrechen | **B** (Zählung je Tag und Techniker einmal), die beiden anderen nebenbei |
| C4 | Frist und Priorität nicht in der Auftragsliste; dreifache Prüfung in `auftrag.js:104`; Präfix `au-` | **B** für die Marke in der Auftragsliste, **F** für den Rest (nur Code-Stil) |
| C5 | Testaussage „Standard ohne Parameter“ prüft per `\|\|` nur die zweite Hälfte | **B** (nur Test) |
| C6 | Neuberechnung von „Mein Bereich“ bei jedem Tastendruck | **B**: Suche mit 200 ms Verzögerung |
| C6 | Erster Menüeintrag am Handy in voller Breite | **F**: gewollt (Startseite) |
| Final C | Offene fremde Vor-Ort-Einträge bei einer abgeschlossenen eigenständigen Prüfung | **B**: Beim Abschluss werden alle offenen Einträge mit der Abschlusszeit geschlossen |
| Final C | ✎ in „Zeiten vor Ort“ ohne Löschen | **B**: „Eintrag löschen“ im Dialog, mit Rückfrage, setzt `{…, weg: true}` |
| Final C | Arbeit über Mitternacht | **F**: der Hinweis genügt |
| D1, D2 | Typliste: einzelne Zuordnungen nur plausibel, Typen ohne VdS-Nr.; Reihenfolge Sonder vor Meldern; Word-Round-trip nachgebildet | **F**: Daten- bzw. Testgrenzen, im PR vom 14.12. benannt |
| D3 | Typauswahl ohne Hersteller zeigt 491 Typen; Freitext-Hersteller wird durch die Typwahl ersetzt; Typ geht beim Wechsel der Oberfelder verloren; `katName` offline „Sonstige“ | **B**: Typliste erst ab gewähltem Hersteller oder mit Suchtext; Freitext-Hersteller bleibt; Typ bleibt, solange er zur neuen Auswahl passt; Typliste aus dem Cache des Service Workers |
| D3 | Herstellerliste der Netzteile zu breit | **F** |
| D4 | Rückfall auf die Standardkette ohne `o.fwp`; `hinweise` im gespeicherten Bild | **B**: kein Rückfall mehr (`KEINE_FWP`), Hinweise nicht mehr speichern |
| D4 | Umbenennen eines Geräts mit Haken „als Steuergruppe anlegen“ legt eine neue Gruppe an; eine gelöschte Entwurfs-Steuergruppe kommt beim erneuten Speichern zurück | **B**: Das Gerät merkt sich die Id seiner Steuergruppe (`steuerId`). Beim Umbenennen wird diese Gruppe geändert. Ist sie gelöscht (`weg`), legt erst ein erneutes Setzen des Hakens sie wieder an |
| E2 | Adresspräfix `M<Adr>` könnte mit einem Melder kollidieren | **F**: in echten Dateien eindeutig; bleibt Hinweis im Code |
| E3 | gleichnamige Ersatzgruppen „Steuergruppe“ | **B**: durchnummeriert („Steuergruppe 1“, „Steuergruppe 2“) |
| E5 | Kollision von `tnFeld` (`tn_<Z>_<R>` ohne Sonderzeichen, gekürzt auf 40) | **B**: bei Kollision Zusatz `_2`, `_3`; Test in `tests/blockschaltbild_test.mjs` |
| E5 | Kante Netzteil → Modul nicht bearbeitbar | **B**: Klick öffnet den Kabeldialog wie bei anderen Kanten |
| E5 | doppelte Adresse in einem Ring | **F**: Hinweis „⚠ doppelte Adr./SN“ gibt es schon |

### P1.6 Bekannte Grenzen aus Paket E schließen

1. **Steuergruppen-Vorschlag auch beim Import in Anlagentechnik.** Wird in P2 umgesetzt (siehe dort). P1 enthält dafür nichts.
2. **Freigabe über Geräte hinweg gleich (idempotent).**
   - Heute bekommt jede freigegebene Gruppe in `ibnanlage.js` › `sgFreigeben` eine zufällige Id (`uid('s')`). Zwei Geräte, die offline denselben Vorschlag freigeben, erzeugen deshalb zwei Felder `el_steuer_<id>`.
   - Neu ist die Id **aus den Mitgliedern abgeleitet**: `sg` + FNV-1a-32 (Basis 36) über die sortierten Teilnehmerschlüssel (`tnk`), z. B. `sg1k9x0qz`. Die Funktion steht als `steuerId(tnk)` in `web/js/steuergruppen.js`, rein und ohne Imports.
   - Beide Geräte schreiben damit dasselbe Feld `el_steuer_sg…`. Der Abgleich je Feld führt sie zusammen; bei abweichendem Namen gilt die spätere Änderung und die andere steht in `konflikte`.
   - Gibt es die Id schon im Bestand oder Entwurf mit anderen Mitgliedern (Hash-Kollision), wird `-2` angehängt.
   - Feldname: `el_steuer_` hat 10 Zeichen, die Id höchstens 14, das liegt unter der Grenze von `FELD_OK` (40).
   - Dieselbe Funktion nutzt P2 für die Anlage.
3. **Netzteil am Modul auf dem Blatt „Allgemein“.** **Nein.** Module sind nach Spec D nur Ringteilnehmer und erscheinen nicht auf dem Blatt „Allgemein“, also kann ihr Netzteil dort an nichts hängen. Das Ringblatt zeigt es am Modul, wie heute.
4. **Verweis Netzteil → Modul nach erneutem Import.**
   - Heute ist der Verweis `modul: <tnFeld(Zentrale, Ring)>#<Adresse>` (`blockschaltbild.js` › `modulRef`). Er bricht, wenn der Import den Ring anders benennt (z. B. „1“ → „Loop 1“) oder die Adresse ändert.
   - Festlegung:
     - Löst sich der Verweis nach einem Import nicht mehr auf, sucht das Programm in **derselben Zentrale** ein Modul mit **derselben Adresse**. Gibt es genau eines, wird der Verweis am Netzteil (`el_netz_<id>` bzw. `a.netz`) still angepasst.
     - Gibt es keins oder mehrere, bleibt der Verweis stehen. Die Ringliste zeigt dann am Netzteil „⚠ Modul nicht gefunden – bitte neu zuordnen“ mit einer Auswahl der Module.
     - Eine geänderte Adresse wird **nicht** geraten.
   - Reine Funktion `modulVerweisNeu(netz, teilnehmer)` in `blockschaltbild.js`, Test in `tests/blockschaltbild_test.mjs`.

### P1.7 Reste der Liste vom 13.12.2026

| Punkt | Festlegung |
|---|---|
| Durchsicht der übrigen Ansichten auf doppelte Schaltflächen | Neue Prüfung `doppelte_knoepfe(pg)` in `tests/layout_pruefer.py`: In einer Ansicht darf kein `data-a` mit gleichem Text **und** gleichen `data-*`-Werten zweimal sichtbar sein. Ausnahmen (z. B. ▲/▼ je Zeile) über eine kleine Liste. Der Rundgang (`layout_rundgang.py`, Liste `START` und die gefundenen Seiten) ruft sie auf jeder Seite auf. Gefundene Doppel werden behoben; jede Behebung steht im Pull Request. |
| Prüfer „Zustandswechsel“ auf weitere Ansichten | Neue Fälle in `layout_rundgang.py` › `gezielt`/`zustaende`: Steuergruppen (Bearbeiten-Dialog schließen), Netzteile (Zeile wählen), IBN › Anlage (Reiter wechseln), Mein Bereich (Filter Stand), Kalender (Woche vor/zurück), Wiki (Kategorie wählen), Einstellungen › Benutzer › Techniker (Auswahl), Ringliste (▲/▼). Je Fall eine Zeile mit `zustandswechsel(pg, <Leiste>, <Aktion>)`. |
| Entf löscht einen einzelnen gewählten Marker im Plan-Editor | Ist im Plan-Editor genau ein Marker gewählt (Auswahl aus `plangeraete.js`, `Z.sel`, oder der zuletzt angetippte Marker) und liegt der Fokus nicht in einem Eingabefeld, fragt **Entf** bzw. **Rücktaste** „Marker entfernen?“ und löscht dann wie `A.plGWeg`. Bei mehreren gewählten Markern gilt `A.plGSelWeg`. Die Tastenhilfe „?“ (`tasten.js`) nennt die Taste. Browsertest in `tests/browser_planeditor_vor.py`. |
| Marker-Messwerte beim Start einer IBN in die Messliste | Messpunkt-Marker ohne laufende IBN speichern ihre Werte am Marker (`planeditor.js`: „Ohne laufende Inbetriebnahme bleiben die Messwerte am Marker“). Beim **Start** einer Inbetriebnahme (`ibn.js`, Startdialog) gilt: Gibt es an Plänen der Anlage Messpunkt-Marker mit Werten und ohne `pruefung`, fragt ein Dialog „<n> Messpunkte mit Werten von den Plänen in die Messliste übernehmen?“. „Übernehmen“ legt je Marker einen Datensatz `messpunkt` an (Art, Nr., Ort, Werte, `pruefung`, `marker`) und setzt am Marker `pruefung`. Gleiche Nummer und Art werden nicht doppelt angelegt. Test: Node (reine Zuordnung in `messung.js`) und Browser. |

### P1.8 Buchhaltung in `docs/TODO.md`

Als „wie vorgeschlagen bestätigt“ (Auftrag vom 15.12.2026) werden nach „Erledigt“ verschoben:
- Melderprüfung, Festlegungen 1–8 in `docs/superpowers/plans/2026-12-13-melderpruefung-plan.md`. In der Datei werden sie als „bestätigt am 15.12.2026“ vermerkt.
- TAB Hameln-Pyrmont/Holzminden: Es gilt der im Programm hinterlegte Stand (`web/tab.json`).
- Checklistenpunkte Unterweisung/Übergabe: Die Vorgabe aus der Recherche bleibt.

Außerdem werden die Paket-E-Grenzen aus „Offen“ (siehe P1.6) und die Einträge aus „Geplant“, die dieser Entwurf aufnimmt, mit Verweis auf P1–P6 umgeschrieben.

---

## P2 – Gegenüberstellung der Steuergruppen (`feature/steuergruppen-abgleich`)

### Ausgangslage im Code

- **In der IBN** (`importe.js` › `melderImportDialog` mit `pid`) entsteht der Vorschlag `sgv` an der Prüfung (`steuergruppen.js` › `importVorschlag`). Erst „Freigeben“ (`ibnanlage.js` › `A.sgFreigeben`) legt Felder `el_steuer_<id>` mit `tnk` (Teilnehmerschlüssel, zeilenweise) an.
- **Bereits Vorhandenes** wird nur so erkannt: Schlüssel steht in `tnk` einer Gruppe, oder der Ort steht wörtlich in `orte` einer Gruppe ohne `tnk`.
  - Eine von Hand angelegte Gruppe „Sirenen OG“ mit Orten wie „Flur OG links“ erkennt der Import also nicht.
  - Er schlägt „SIR. OG“ neu vor; nach der Freigabe gibt es zwei Gruppen für dieselben Sirenen.
  - „Überschreiben“ im Sinne des Auftraggebers ist heute also ein **Verdoppeln**. Den Bestand ändert der Import nicht.
- **In Anlagentechnik** (`melderImportDialog` ohne `pid`) gibt es gar keinen Vorschlag. Steuerungen und Signalgeber aus dem Import werden dort nur in `teilnehmer` geschrieben (Ringliste).
- **Speicherung an der Anlage:** `a.steuer` ist **eine Liste in einem Feld**. Sie wird überall gelesen: `anlage.js` (`steuer`, Steuermatrix, `bed`), `dokument.js`, `bereiche.js`, `fach.js` (`ketteZuletzt`, `steuerEinheiten`), `einsatz.js` (`esAfAnsteuerung`) und `ibnanlage.js` (Bestand, gesperrt).
- **In der IBN** ist der Bestand gesperrt. Entwurfseinträge `el_steuer_<id>` gehen beim Abschluss über `listenUebernahme` in die Anlage; Einträge mit einer Id, die es in `a.steuer` schon gibt, werden dabei übersprungen.

### Regeln

1. **Ein Import ändert und löscht keine vorhandene Steuergruppe.**
   - Vorhanden heißt: in `a.steuer` oder als `el_steuer_<id>` im Entwurf, gleich ob von Hand angelegt, aus einem Gerät entstanden oder freigegeben.
   - Ein Import verändert nur den Vorschlag (`sgv`).
2. **Der Vorschlag wird zur Gegenüberstellung** (Karte `#sg-vorschlag`, neuer Titel „Steuergruppen: Import und Anlage“). Aufbau:
   - **links** die vorgeschlagenen Gruppen aus dem Import, wie heute mit Zusammenlegen, Aufteilen und Verschieben;
   - **rechts** die vorhandenen Steuergruppen der Anlage und des Entwurfs mit Name, Art, Anzahl und Orten;
   - **je vorgeschlagener Gruppe eine Zuordnung:** „neu anlegen“ · „zu bestehender Gruppe <X>“ (Auswahl aller vorhandenen) · „ignorieren“;
   - **Unterschiede nebeneinander:** Anzahl (Import ↔ Gruppe) und Orte, nur im Import bzw. nur in der Gruppe, mit `esc()`;
   - **„nur an der Anlage“:** vorhandene Gruppen ohne ein einziges Import-Mitglied (ohne Überschneidung in `tnk` und ohne Zuordnung). Sie stehen in einem eigenen Block mit dem Text „Nicht im Import – bleibt unverändert (z. B. Steuerung direkt an der Zentrale)“ und werden **nie** entfernt oder geändert.
3. **Vorbelegung der Zuordnung.** Eine reine Funktion `gegenueberstellung(vorschlag, vorhandene, tn)` in `steuergruppen.js` vergleicht in dieser Reihenfolge:
   1. **Überschneidung der Mitglieder:** Teilen eine vorgeschlagene und eine vorhandene Gruppe Schlüssel in `tnk`, gilt die vorhandene mit der größten Überschneidung (Grund „gleiche Teilnehmer“).
   2. **Ähnlichkeit der Texte:**
      - Vergleichstext = Name der Gruppe (`gruppe`) plus `textanfang` der Orte;
      - normalisiert: klein, ä→ae usw., Punkte und Bindestriche weg, Wörter getrennt;
      - zwei Wörter passen, wenn eins mit dem anderen beginnt und das kürzere mindestens 2 Zeichen hat („sir“ ↔ „sirenen“) oder wenn sie gleich sind;
      - Wert = gemeinsame Wörter / Wörter der kürzeren Seite;
      - gleiche Art (`Sirene/Akustik`, `Blitzleuchte` …) zählt +0,2, ungleiche Art −0,3.
      - Ab 0,6 gilt „zu bestehender Gruppe“ (Grund „ähnlicher Name: …“). Bei Gleichstand gewinnt die Gruppe mit der passenderen Anzahl.
   3. sonst „neu anlegen“.
   - Ergebnis: `[{ vid, wahl: 'neu'|'zu'|'ignorieren', ziel?, grund, wert }]` und `nurAnlage: [ids]`.
   - Eine vorhandene Gruppe kann mehreren Vorschlägen zugeordnet sein; die Mitglieder werden dann vereinigt.
4. **„Zu bestehender Gruppe“ ergänzt nur.**
   - Die Teilnehmerschlüssel des Vorschlags kommen dazu (Vereinigung von `tnk`).
   - Ein Häkchen „Anzahl und Orte ergänzen“ (Vorgabe **aus**) setzt `anz` = max(bisher, Zahl der Mitglieder nach Vereinigung) und hängt fehlende Orte an. Vorhandene Ortszeilen bleiben in Reihenfolge und Wortlaut.
   - Nie geändert werden `gruppe`, `art`, `bem`, `bed`, `durch`, `anschluss`, `kontakt`.
   - Reine Funktion `zuordnenAnwenden(gruppe, vorschlagGruppe, tn, { anzOrte })`.
5. **„Ignorieren“** merkt sich die Teilnehmerschlüssel, damit der nächste Import sie nicht wieder vorschlägt: Feld `sgi` (Liste der Schlüssel) an Prüfung bzw. Anlage, ein Feld wie `sgv`. Nur ein Gerät bearbeitet den Vorschlag.
6. **„Übernehmen“** (statt „Freigeben“) setzt alle Zuordnungen auf einmal um, danach ist der Gruppen-Vorschlag leer. Die Geräte-Vorschläge bleiben wie heute einzeln.
7. **Der Text in der Karte** wird an die neue Bedienung angepasst. „Verwerfen“ bleibt.

### Speicherung je Ort

**In der IBN (Prüfung):**
- „neu anlegen“ → Feld `el_steuer_<steuerId(tnk)>`, wie in P1.6 festgelegt.
- „zu bestehender Gruppe“, wenn die Gruppe im **Entwurf** liegt → dasselbe Feld `el_steuer_<id>` mit dem ergänzten Eintrag.
- „zu bestehender Gruppe“, wenn die Gruppe im **Bestand** liegt (gesperrt) → neues Ergänzungsfeld `ez_steuer_<id>` = `{ tnk, anz?, orte? }`, nur die Ergänzung.
  - Die Liste zeigt die Gruppe als „Bestand · ergänzt“.
  - Beim Abschluss führt `listenUebernahme` (`ibnanlage.js`) die Ergänzung **nach Id** in den Eintrag von `a.steuer` ein, mit derselben Funktion `zuordnenAnwenden`.
  - Ein Feld je Gruppe heißt: Zwei Geräte, die verschiedene Gruppen ergänzen, stören sich nicht.

**In Anlagentechnik (Anlage):**
- Neu: Der Melder-Import ohne `pid` erzeugt ebenfalls den Vorschlag, wenn der Anlagentyp Steuergruppen hat (`F.typInfo(a.typ).steuer`). Er steht in `a.sgv` (ein Feld) und erscheint als Karte im Reiter Anlagentechnik › Steuergruppen. `vorschlagSpeichern` wird dafür auf „Prüfung oder Anlage“ verallgemeinert.
- „Übernehmen“ schreibt `a.steuer` als Liste: neue Einträge werden mit `steuerId` angehängt, ergänzte nach Id zusammengeführt (`zuordnenAnwenden`). Nicht genannte Einträge bleiben unverändert.
- **Sicherheit der Liste über Geräte hinweg:**
  - Heute schreibt jede Änderung `a.steuer` ganz. Ändern zwei Geräte die Liste offline, gewinnt beim Abgleich das spätere Gerät, und der andere Stand landet in `konflikte`.
  - Festlegung: Der Server führt **dieses eine Listenfeld je Id zusammen**.
    - Neue Tabelle im Code: `LISTEN_JE_ID = {("anlage", "steuer")}` in `server.py`.
    - Das Gerät schickt zu einer Änderung von `steuer` die Ids mit, die es beim letzten Abgleich kannte: `listenBasis: {"steuer": [ids]}`, neben `felder`, nicht als Feld. `speicher.js` merkt sie sich beim ersten Ändern eines solchen Felds (`r.listenBasis`).
    - Hat der Server das Feld seit `basis` geändert (`fv[k] > basis`), gilt: Ergebnis = Liste des Geräts plus die Einträge des Servers, deren Id **weder** in der Liste des Geräts **noch** in `listenBasis` steht (also inzwischen woanders angelegt). Was das Gerät bewusst entfernt hat (Id in `listenBasis`, nicht in seiner Liste), bleibt entfernt. Bei gleicher Id gilt der Eintrag des Geräts; der Eintrag des Servers kommt als Konflikt in `konflikte`.
    - Ohne `listenBasis` (alte Geräte) bleibt es wie heute.
  - Damit gehen weder freigegebene noch von Hand angelegte Steuergruppen verloren, und alle Leser von `a.steuer` bleiben unverändert.
  - Die übrigen Schreiber (`listenDialog` in `anlage.js`, `esAfAnsteuerung` in `einsatz.js`, `steuerAusGeraet`, Bedingungen `bed` in der Steuermatrix) bekommen `listenBasis` automatisch über `speicher.js`.

### Tests

- **Node** (`tests/steuergruppen_test.mjs`):
  - `steuerId` stabil und unabhängig von der Reihenfolge;
  - `gegenueberstellung`: „SIR. OG“ ↔ „Sirenen OG“ ergibt „zu“, Grund „ähnlicher Name“; Blitzleuchte ↔ Sirene ergibt „neu“; Überschneidung in `tnk` hat Vorrang vor dem Text;
  - `nurAnlage` enthält eine Gruppe ohne Mitglieder;
  - `zuordnenAnwenden` ändert `gruppe`, `art`, `bem` und `bed` nicht; mit `anzOrte: false` bleiben `anz` und `orte`.
- **Server** (`tests/server_test_v19.py` oder neu `server_test_listen.py`): zwei Geräte hängen offline je eine Steuergruppe an `a.steuer` an → beide bleiben; ein Gerät entfernt Gruppe X, das andere hängt Y an → X weg, Y da.
- **Browser** (neu `tests/browser_steuerabgleich.py` auf dem Gerüst `tests/ibn_helfer.py`):
  - Anlage mit der Handgruppe „Sirenen OG“ (Art Sirene/Akustik, zwei Orte, `bem` „Handanlage“), erfundene Importdatei unter `tests/beispieldaten/` mit drei Signalgebern „SIR. OG …“;
  - in IBN und Anlagentechnik ist „zu bestehender Gruppe Sirenen OG“ vorbelegt;
  - nach „Übernehmen“ gibt es genau **eine** Sirenen-Gruppe, `bem` und Orte von Hand sind unverändert, `tnk` ist gefüllt;
  - ein erneuter Import schlägt nichts vor;
  - eine Steuerung, die nur an der Zentrale hängt, steht als „nur an der Anlage“ und bleibt.

---

## P3 – Import-Hilfe im Wiki (`docs/wiki-import`)

### Artikel

Neue Artikel in `web/wiki.json` › `artikel`, Kategorie `bedienung` („Bedienung des Servicebuchs“). Das Schema ist dasselbe wie beim vorhandenen Artikel `bedienung-tasten`: `id`, `titel`, `kategorie`, `schlagworte` (Liste), `inhalt` (Markdown, Querverweise `[[id]]`), `quellen` (Liste `{titel, stelle, pfad}`), `status: "freigegeben"`, `version: 1`, `geaendert` (ISO-Zeit), `autor: "Servicebuch"`, `bezug: []`, `sort`. `ausgabe` und `stand` der Datei werden hochgezählt.

| id | Titel | Inhalt |
|---|---|---|
| `bedienung-import` | Anlagendaten importieren – Überblick | Welcher Import wo (siehe unten), was er schreibt, was er nie ändert. Links auf die Herstellerartikel |
| `bedienung-import-esser` | Import: Esser (tools 8000) | |
| `bedienung-import-hekatron` | Import: Hekatron (Integral, IAC) | |
| `bedienung-import-hertek` | Import: Hertek (Penta) | |
| `bedienung-import-notifier-nf` | Import: Notifier NF-Zentralen (NF5000-PK) | |
| `bedienung-import-inspire` | Import: Notifier INSPIRE | |
| `bedienung-import-tabellen` | Import: Tabellen und Word-Verzeichnisse | |

**Überblick (`bedienung-import`)**, je Import ein Abschnitt. Die Angaben sind aus dem Code belegt:
- **Anlagentechnik › Meldegruppen und Melder › „Melder importieren“** (`importe.js` › `melderImportDialog` ohne Prüfung):
  - Vorschau mit Abweichungen vom Bestand;
  - Häkchen „Alle vorhandenen Meldegruppen ersetzen“ und „aus der Datei neu aufbauen“;
  - ohne Häkchen werden nur fehlende Gruppen und Melder ergänzt;
  - die Ringliste (`teilnehmer`) entsteht nur, wenn die Datei Melder als Teilnehmer mit Ring liefert;
  - Steuergruppen nur als Vorschlag (nach P2).
- **Inbetriebnahme › Anlage › „Melder importieren“**:
  - schreibt nur in den Entwurf, Vorschau „Bestand · neu · entfällt“;
  - derselbe Import zweimal ändert nichts;
  - was entfällt, entscheidet man beim Abschluss;
  - dazu die Vorschläge für Steuergruppen und Geräte.
- **Ereignisspeicher** (Anlage › Ereignisse bzw. in der Prüfung „Geprüfte Melder importieren“; `ereignisImportDialog`, Server `lib/importe.py` › `ereignislog`): unterstützte Formate laut Fehlermeldung des Servers, dazu Hertek-Excel und die allgemeine Zeilenauswertung im Browser (`lgXlsx`, `lgCsvH`, `lgParse`).
- **Kundenliste** (`#/kundenimport`, `.xlsx/.csv/.txt`): Verweis auf den vorhandenen Ablauf mit Klärungsliste.
- **Steuergruppen-Gegenüberstellung** und **Geräte aus dem Import** („Übernehmen“ je Gerät; Netzteile mit Akkutyp).
- **Grundsatz:** Erkannt wird am **Inhalt**, nicht am Dateinamen. Die Ausnahme ist die Unterscheidung `.docx`/`.zip`/`.xlsx`: alle drei sind Zip-Container, hier entscheidet die Endung.

**Je Hersteller** gibt es drei Teile:
1. **„So bekommst du die Datei“**:
   - Belegte Schritte stehen in der Form „Laut Importanleitung von 7systems/BMAcloud (Stand 2024) …; bitte mit der eigenen Softwareversion prüfen“.
   - Nicht Belegtes steht als „nach Handbuch des Herstellers exportieren; Datei unverändert hochladen“.
   - Quelle ist ausschließlich `docs/recherche/2026-12-15-export-herstellersoftware.md`, umschrieben, nicht abgeschrieben. Die URLs und Titel dort kommen in `quellen`.
2. **„Was das Servicebuch daraus liest“**, genau nach Code:
   - **Esser:**
     - Übersicht der Meldergruppen CSV (Kopf `Nr.;Zusatztext;Installationsort;Gruppentyp;…`, `hvEsserCsv`), eine Zeile je Gruppe;
     - Melderservice CSV (`Ltg.;KA;…`, `hvEsserMelderservice`) mit Teilnehmern;
     - Melderdaten als PDF-Ausdruck (`Installationsort:`, `hvEsserPdf`, nur PDFs mit echtem Text);
     - Ereignisspeicher CSV (`esser_csv`).
   - **Hekatron:**
     - Subscriber data CSV (Kopf `Nummer;Typ;…` mit `TZ/Ring/Pos`, `hvHekatron`); Melderalter aus der Betriebszeit, wenn das Häkchen gesetzt ist;
     - Revisionsliste CSV/XML und EventBuffer CSV für den Ereignisspeicher.
   - **Hertek:**
     - Teilnehmer-Info kommagetrennt (`Knoten, Loop, Adresse, MG-Nr`, `hvHertekCsv`), auch als `.txt`;
     - Teilnehmer mit Semikolon (`hvHertekSemikolon`);
     - Ereignisspeicher-Export Excel (`hvHertekXlsx` bzw. `lgXlsx`).
   - **Notifier NF:**
     - Datenbank `.mdb` (Tabelle `tblDevices`, `notifier_mdb`) mit Meldern, Steuerungen, Signalgebern und Eingängen;
     - Export-Text (`Adresse:`/`Gruppennummer:`, `notifier_export`);
     - Ereignisspeicher-Ausdruck (`notifier_log`).
   - **INSPIRE:**
     - Zip mit `configuration.xml` und `labels.xml` (`inspire_zip`), unverändert, nicht entpacken;
     - Größengrenze beim Entpacken;
     - Melder, Module, Steckplätze → Geräte, Akkus.
3. **„Häufige Fehler“:** jeweils die tatsächliche Fehlermeldung des Programms mit der Abhilfe, z. B. „Alte Excel-Datei (.xls): bitte in Excel als .xlsx speichern“.

**Tabellen und Word** (`bedienung-import-tabellen`):
- Spalten werden an den Überschriften erkannt (Liste `SPALTEN` in `importe.js`) oder von Hand zugeordnet; „MG/Nr.“ in einer Spalte geht auch.
- Meldegruppenverzeichnis aus Word (`.docx`, `word.js` › `wordLesen`), Zellen einfügen.
- Tipps aus der Recherche: eine Kopfzeile, keine verbundenen Zellen, führende Nullen, „CSV UTF-8“.

### Erkennung toleranter machen (Empfehlung der Recherche)

Geprüft wurde, was es schon gibt:
- Hertek `.txt` ist bereits erlaubt (`accept` enthält `.txt`; erkannt wird am Kopf).
- Hekatron mit **Tabulator** wird **nicht** erkannt: `hvHekatron` erwartet `;`.
- Eine unbekannte Datei endet heute in der allgemeinen Tabelle oder in „Das Format wurde nicht erkannt.“

Festlegungen:
1. **Hekatron und Hertek mit Tabulator:** Vor den Herstellerprüfungen wird eine Fassung mit Tabulator → `;` probiert, aber nur, wenn die Kopfzeile Tabulatoren und keine Semikolons hat. Kommt der Export „Meldergruppe“ aus dem IntegralDataCenter mit unbekannten Spalten, landet er wie bisher in `tabelleAllgemein` (dessen `xCsv` erkennt Tabulatoren schon); dann folgt der Hinweis „Hekatron-Meldergruppenexport: Spalten bitte prüfen“.
2. **Hilfreiche Fehlermeldung:**
   - Kann keine Herstellerprüfung und keine Tabelle die Datei lesen, nennt die Meldung je erkannter Spur den erwarteten Export, z. B.:
     - „Die Datei sieht nach Hekatron aus, ist aber keine Teilnehmerliste. Erwartet: Integral Analysis › Teilnehmerdaten › als CSV speichern. Anleitung: Wiki › Import: Hekatron.“
   - Spuren sind Schlüsselwörter in den ersten 4000 Zeichen: `Integral`, `TZ/Ring`, `tools 8000`, `Penta`, `Knoten`, `INSPIRE`, `NF5000`.
   - Ohne Spur gibt es eine Kurzliste aller unterstützten Exporte mit Link auf `bedienung-import`.
   - Umsetzung in `importe.js` als reine Funktion `importHinweis(text, name)`. Die Meldung des Servers (`lib/importe.py` › `ereignislog`, `melderquelle`) bekommt denselben Verweis auf das Wiki.
3. **„? Anleitung“** als kleiner Link im Kopf der Dialoge „Melder importieren“ (beide Fassungen), „Ereignisspeicher importieren“ und „Kundenliste“. Er öffnet `#/wiki/bedienung-import` bzw. den Herstellerartikel zur Herstellerangabe der Anlage (`a.hersteller`), und zwar in einem neuen Fenster bzw. Tab, damit der Dialog bleibt.

### Tests

- Node `tests/wiki_test.mjs` (neu):
  - `web/wiki.json` ist gültiges JSON;
  - die sieben Artikel gibt es mit Kategorie `bedienung` und allen Pflichtfeldern;
  - jeder `[[id]]`-Verweis führt auf einen vorhandenen Artikel;
  - jeder Herstellerartikel hat mindestens eine Quelle.
- Node `tests/import_uebernahme_test.mjs` oder neu: Tabulator-Fassung von Hekatron und Hertek wird erkannt (erfundene Dateien unter `tests/beispieldaten/`); `importHinweis` nennt bei Hekatron-Spur den Teilnehmerdaten-Export.
- Browser: Link „? Anleitung“ im Dialog „Melder importieren“ öffnet den Artikel. In `tests/browser_import.py` ergänzen oder neuer kleiner Test.

---

## P4 – Zweiter Abschluss wird Revision (`feature/abschluss-revision`)

**Entscheidung B2** (bestätigt am 12.12.2026): Der zweite Abschluss wird automatisch eine Revision mit den Ergebnissen beider Geräte.

### Ausgangslage im Code

- Abschluss am Gerät, z. B. Wartung in `pruefung.js` (um Zeile 552):
  - `speichere('pruefung', id, { …, status: 'abgeschlossen', abgeschlossen, datum, neueMaengel, plaus, hinweise, zusatz, abgleich, unterschriften … })`;
  - danach `protokoll` (HTML der unveränderlichen Fassung).
- IBN: `ibn.js` (Zeile 420) ebenso; zusätzlich schreibt sie in die Anlage (`abschlussUebernahme`, `listenUebernahme`).
- Ergebnisse liegen je Feld:
  - Melder `m_<mg>` = `{ <nr>: { e, ts, pos, h, q?, bem? } }`, unsicher `u_<mg>`;
  - Prüfpunkte `punkte` (Objekt), `steuer` (je Steuergruppe), `geraete`, `netz`, `bau`;
  - IBN: Abschnittsfelder;
  - `tage`, `techniker`, `vo_<id>`, `no_<id>`.
- **Am Server** (`zusammenfuehren`): Ist die Prüfung `abgeschlossen` und kommt eine Änderung ohne Revision, wirft `storno_pruefen` 409. `sync_senden` legt dann **alle Felder als Konflikt** ab (`protokoll_konflikt`), das Gerät holt den Stand des Servers. Die Ergebnisse des zweiten Geräts liegen damit nur noch in `konflikte`. Das ist der heutige Verlust.
- **Revisionen** (`revision_regeln`) kennen schon den Fall „ohne Verbindung begonnen und schon wieder abgeschlossen“ (`sofort`). Nummern, `rev_log` und `rev_alt` (frühere Fassung als HTML) vergibt der Server.

### Erkennung

Am Server in `zusammenfuehren`, vor `storno_pruefen`. Ein **zweiter Abschluss** liegt vor, wenn alles zutrifft:
- `art == "pruefung"` (auch IBN, Meldertausch); `einsatz` ebenso, mit `status` `abgeschlossen`;
- am Server `status == "abgeschlossen"`, nicht storniert, keine laufende Revision (`rev`);
- die Änderung setzt `status: "abgeschlossen"`;
- das Gerät kannte den Abschluss nicht: `fv["status"] > basis`;
- die Änderung trägt **keine** eigene Revision (`rev`). Kommt ein Gerät mit einer offline begonnenen **Revision**, bleibt es beim heutigen Ablauf (`sofort`).

### Zusammenführen je Feld (reine Funktion)

Neue reine Python-Funktion `abschluesse_zusammenfuehren(server, geraet)` in `lib/revision2.py`. Die gleichen Regeln stehen zur Anzeige in `web/js/revision.js` (Test beider gegen dieselben Fälle). Ergebnis: `(felder, konflikte, zusammenfassung)`.

| Feld | Regel |
|---|---|
| `m_<mg>`, `u_<mg>` | je Melder-Nr. vereinigen; gibt es dieselbe Nr. auf beiden Seiten, gilt der Eintrag mit dem späteren `ts`, der andere kommt in `konflikte`. `pos` wird nach `ts` neu durchgezählt. `kette` und `h` bleiben aus der jeweiligen Quelle; die Kette gilt ab der Revision als „zusammengeführt“ (Vermerk). |
| `punkte`, `steuer`, `geraete`, `netz`, `bau`, `zusatz`, Abschnittsfelder der IBN (Objekte) | je Schlüssel vereinigen; gleicher Schlüssel mit verschiedenem Wert: Ergebnis mit Mangelstatus vor „ok“ (`F.KAT.mangelstatus`, am Server als feste Liste), sonst das zweite Gerät; der andere Wert kommt in `konflikte` |
| `tage`, `techniker` | Vereinigung, sortiert |
| `vo_<id>`, `no_<id>`, `el_*`, `ez_*` | sind schon Felder je Eintrag und werden normal übernommen |
| `neueMaengel` | Vereinigung nach Mangel-Id |
| `unterschriften` | die des zweiten Geräts (es hat neu unterschrieben). Die des ersten bleiben in der früheren Fassung `rev_alt` |
| `datum`, `abgeschlossen` | spätere Zeit |
| `plaus`, `hinweise`, `abgleich` | vom zweiten Gerät; sie werden beim Neu-Erzeugen des Protokolls ohnehin neu berechnet (siehe unten) |
| `protokoll` | wird **nicht** übernommen (siehe unten) |

### Ablauf am Server

1. Die gültige Fassung des Servers geht als `rev_alt` mit Nr. `rev_nr` (bzw. 1) und ihrem `protokoll`-HTML in die Liste der früheren Fassungen, wie bei einer Revision.
2. Neue Nummer `rev_nr + 1`. Eintrag in `rev_log`:
   - `grund: "Zusammenführung zweier Abschlüsse"` (neu in `REV_GRUENDE` und `revision.js`);
   - `von`: Name des zweiten Kontos;
   - `bem`: Kurzfassung, z. B. „MG 3: 4 Melder vom zweiten Gerät; 2 abweichende Ergebnisse (siehe Konflikte)“.
3. Die zusammengeführten Felder werden geschrieben. `status` bleibt `abgeschlossen`. Neu ist das Feld `protokoll_neu: true` (vom Server gesetzt).
4. **Protokoll neu erzeugen:** Der Server kann das HTML nicht selbst bauen (`pruefungHtml`, `ibnHtml` laufen im Browser).
   - Das erste Gerät mit Schreibrecht, das die Prüfung danach anzeigt oder abgleicht, erzeugt das Protokoll aus den zusammengeführten Daten und sendet `protokoll` mit `protokoll_neu: null`.
   - Der Server nimmt an einer abgeschlossenen Prüfung genau diese zwei Felder an, wenn `protokoll_neu` gesetzt ist (Ausnahme in `storno_pruefen`).
   - Bis dahin zeigt die Ansicht den Hinweis „Revision R0n wird gerade erstellt“, und das PDF ist gesperrt (409 „Protokoll wird neu erstellt – bitte einen Moment“).
5. Abweichende Werte kommen in `konflikte` (wie heute, mit `von` = „zweiter Abschluss“). Sie lassen sich in Einstellungen › Konflikte ansehen; „Wert übernehmen“ startet dort eine normale Revision.
6. **Mängel:** Beide Geräte legen beim Abschluss eigene `mangel`-Datensätze an. Gleiche Mängel (gleiche `pruefung`, gleicher `bezug`, gleicher Text) vom zweiten Gerät bekommen `doppelt: <id des ersten>` und den Status „erledigt (doppelt)“. Das passiert in derselben Transaktion beim Eintreffen; ein Mangel, der vor der Prüfung ankommt, wird beim Zusammenführen nachträglich markiert.
7. **IBN:** Die Prüfung wird wie oben zusammengeführt. Die Übernahme in die Anlage (`gruppen`, `netz`, `steuer` …) des zweiten Geräts läuft weiter über den Abgleich je Feld. `steuer` ist durch P2 je Id sicher; für die übrigen Felder kommt in `bem` der Revision der Hinweis „Anlagendaten aus zwei Abschlüssen – bitte prüfen“.

### Was die Benutzer sehen

- **Zweites Gerät:** Toast „Die Prüfung war auf einem anderen Gerät schon abgeschlossen. Deine Ergebnisse sind als Revision R0n zusammengeführt.“ Statt der Ablehnung kommt ein Ergebnis mit dem Kennzeichen `revision_zusammen: n`.
- **Alle:** In der Prüfung erscheint die Revisionszeile wie bei jeder Revision („R02 vom … – Zusammenführung zweier Abschlüsse · ersetzt R01“). Unter „Frühere Fassungen“ steht R01.
- **Projektleiter:** Eintrag in Einstellungen › Konflikte, wenn es abweichende Werte gab.

### Tests

- Server (`tests/server_test_abschluss.py`, neu):
  - A schließt ab, B schließt offline ab → `rev_nr == 2`, `rev_alt` enthält R01, Melder beider Geräte da, `protokoll_neu` gesetzt;
  - gleicher Melder mit verschiedenen Ergebnissen → spätere Zeit gewinnt, Konflikt angelegt;
  - B mit eigener Revision → bisheriger Ablauf;
  - stornierte Prüfung → weiterhin 409;
  - `protokoll` wird nur mit `protokoll_neu` angenommen;
  - doppelter Mangel wird markiert.
- Node (`tests/dokstand_test.mjs` bzw. neu `revision_test.mjs`): dieselben Fälle für die JS-Fassung der Regeln.
- Browser: zwei Sitzungen (Muster aus `tests/browser_kopplung.py`), beide schließen dieselbe Wartung offline ab, danach Abgleich → Revisionszeile und neues Protokoll sichtbar.

---

## P5 – Blockschaltbild frei verschieben (`feature/blockschaltbild-frei`)

### Ausgangslage im Code

- Das Ziehen seit 13.12.2026 (`bsbeditor.js`, Zeilen 131–137) verschiebt **nur den Ausschnitt** (Rollen der Fläche `#bsb-svg`), nicht die Geräte.
- Geräte außerhalb der Ringe ordnet man mit ▲/▼ (`blockschaltbild.js` › `knotenSchieben`; das ändert die Reihenfolge der Kanten). Teilnehmer im Ring ordnet man mit Position, ▲ und ▼ (`ringPosition`, `ringSchieben`).
- Gesetzt wird vollautomatisch (`allgemeinSetzen`, `ringBlaetter` → `blaetter`). Gespeichert wird nur das Bild `d.bild` (Knoten, Kanten, Ringe), keine Koordinaten.

### Festlegungen

1. **Feste Position je Knoten:** `knoten.pos = { blatt, x, y }` in Blattkoordinaten (`BLATT` 1485 × 1050, Querformat). Ohne `pos` setzt das Layout wie bisher.
   - Hat ein Knoten `pos`, legt `allgemeinSetzen` bzw. `ringBlaetter` ihn genau dorthin und lässt die übrigen automatisch drumherum laufen. Dabei bleibt ein Abstand: Ein automatisch gesetzter Knoten, der einen festen überlappt, rutscht in der Reihe weiter.
   - Ring-Teilnehmer lassen sich ebenfalls frei legen. Die Reihenfolge im Ring (Topologie) bleibt davon unberührt, nur die Zeichnung ändert sich.
2. **Raster:** 15 Einheiten. Beim Loslassen wird auf das Raster gerundet. Knoten bleiben innerhalb des Rahmens und außerhalb des Schriftfelds (`schriftfeld`).
3. **Kanten folgen:** Kabel werden für feste Knoten rechtwinklig neu geführt: senkrecht aus dem Anschlusspunkt, waagerecht, senkrecht hinein. Texte und Kabelangaben folgen der Kante. `blattKonflikte` meldet Überdeckungen wie heute.
4. **Bedienung:**
   - **Maus und Finger:** Ziehen **auf einem Gerät** verschiebt das Gerät. Ziehen auf freier Fläche verschiebt weiter den Ausschnitt (Maus); am Handy rollt der Finger wie heute.
   - Am Handy beginnt das Verschieben eines Geräts erst nach einem **langen Druck (400 ms)**. So bleibt das Rollen mit dem Finger möglich.
   - Während des Ziehens erscheint ein Schatten am Rasterpunkt; gespeichert wird erst beim Loslassen (`bildSetzen`).
   - Ein Ziehen von weniger als 6 px ist ein Klick und öffnet wie heute den Dialog.
   - **Tastatur:** Ist ein Gerät gewählt (Klick oder Tab auf `.geraet`, `tabindex="0"`), verschieben die Pfeiltasten um ein Rasterfeld, mit Umschalt um fünf. **Pos1** setzt die Position zurück (`pos` entfernen, automatisch).
   - Im Kontextdialog eines Geräts gibt es „Automatisch setzen“ (ebenfalls `pos` entfernen).
   - Die Tastenhilfe „?“ nennt die Tasten.
   - ▲/▼ bleiben für die Reihenfolge.
   - „Alle automatisch“ in der Werkzeugleiste entfernt alle `pos` des aktuellen Blatts, nach Rückfrage.
5. **Neu erzeugen erhält Handarbeit:** `ringeNeuEinlesen` und erneutes Erzeugen (`bsbErzeugen` mit vorhandenem Bild) übernehmen `pos` für Knoten mit gleicher Id. Bei Ring-Teilnehmern gilt der gleiche Modulschlüssel `modulRef(tnFeld, adresse)`, bei Netzteilen der Abgleich über `netzId` (E6). Entfällt ein Knoten, entfällt seine Position.
6. **Blattwechsel:** Wird ein Gerät auf einen Bereich gezogen, der zu einem anderen Blatt gehört, ist das **nicht** erlaubt. Gleiches gilt für Ziehen außerhalb des Blatts: Das Gerät bleibt am Rand. Auf ein anderes Blatt kommt ein Gerät über den Dialog „Auf Blatt …“ (`pos.blatt`).
7. **Druck und PDF** nutzen dasselbe Layout (`bsbSeiten`). Die Positionen gehören zum gespeicherten Bild und gehen mit „Neuer Stand“ (`dokstand.js` › `neuerStand` kopiert `bild`) mit.
8. **Symbole FSD/FSE/Blitzleuchte nach DIN 14034-6:** nur der Vermerk in `docs/TODO.md` („sobald die Norm vorliegt“).

### Tests

- Node (`tests/blockschaltbild_test.mjs`):
  - Knoten mit `pos` landet in `blaetter()` exakt dort (Koordinaten im SVG);
  - automatische Knoten weichen aus;
  - Rasterrundung;
  - `ringeNeuEinlesen` erhält `pos` bei gleichem Modulschlüssel und verwirft sie für entfallene Knoten;
  - Kanten zum festen Knoten enden an seinem Anschlusspunkt.
- Browser (`tests/browser_blockschaltbild.py`):
  - Ziehen eines Geräts mit der Maus → nach Neuladen an derselben Stelle;
  - Pfeiltaste verschiebt um 15;
  - Pos1 setzt zurück;
  - Zustandswechsel-Prüfung: Ziehen verschiebt keine Schaltfläche der Leiste.

---

## P6 – Lagerverwaltung (Stufen `feature/lager-1-kern` … `feature/lager-5-prognose`)

**Grundlage:** das Lastenheft `docs/superpowers/specs/2026-12-05-lagerverwaltung-lastenheft.md` mit den Antworten des Nutzers in den Abschnitten 5 und 12. Diese Antworten sind **verbindlich**:
- **Negativbestand nicht möglich.** Stattdessen wird eine Korrektur erfragt, denn das Material war vermutlich vorher nicht erfasst.
- **Umbuchung** Hauptlager → Fahrzeug über „unterwegs“ und eine Empfangsbestätigung des Besitzers.
- **Reservierung:** Der Projektleiter darf das Umbuchen erzwingen, auch vor Ablauf. Reserviertes zählt im Hauptlager mit und wird als „reserviert von …“ ausgewiesen.
- **Rückbuchen:** Die Auftragsnummer ist Pflicht für Rückgaben aus Aufträgen; ohne Nummer geht es nur bei Material, das aus dem Auto zurückkommt.
- **Ausschuss** („defekt/ausgebucht“): kein Verbrauch, wird aber vermerkt und aus dem Bestand genommen; auf Wunsch zur RMA vorgemerkt (Projektleiter bestätigt oder verwirft).
- **Rechte-Vorlagen** „Projektleiter“ und „Techniker“.
- **Mail-Einstellungen** stellt der Benutzer ein, der Administrator verwaltet sie mit (z. B. bekommt ein Techniker keine Bestell-Meldungen).
- **Push-Text** nur neutral.
- **PDF-Zuordnung** über Ähnlichkeit der Bezeichnung: Der Benutzer bestätigt, kann neues Material zum Katalog hinzufügen oder es mit einem bestehenden Artikel zusammenführen. Die Zuordnung wird gemerkt.
- **Arbeitszeitzeilen** werden an der Einheit erkannt.
- **Ersatzteile und Werkzeug** gehören nicht zur Lagerverwaltung.
- **Vorgabewerte** wie im Lastenheft (Aufschlag 50 %, Reservierung 14 Tage).

### Abbildung auf diese Codebasis (gilt für alle Stufen)

**Neue Datenarten in `server.py`** (Tabelle `daten`, Abgleich je Feld, Verschlüsselung auf Geräten wie alle Daten über `lib/tresor.py`, kein Anlagenbezug, Spalte `anlage` leer):

| Art | Inhalt (Felder) | Felder je Eintrag | Schreiben / Löschen |
|---|---|---|---|
| `artikel` | `hersteller`, `hnr` (Hersteller-Artikelnr.), `bez`, `einheit`, `kat`, `lagerartikel` (bool), `minHand` (Zahl oder leer), `aktiv`, `quelle` (Datanorm/CSV/Hand), `ean_<code>` = `{ von, datum }` (angelernte Codes) | `ean_<code>` | Recht „Katalog pflegen“; Löschen nicht, nur `aktiv: false` |
| `lager` | `typ` (`haupt`/`fahrzeug`), `name`, `besitzer` (Konto-Id), `aktiv`, `soll_<artikel>` = Zahl (Grundausstattung) | `soll_<artikel>` | Hauptlager (feste Id `lager-haupt`, vom Server angelegt): „Lager verwalten“; Fahrzeug: Administrator legt an; `soll_*`: Besitzer oder „Bestellungen und Bedarf“ |
| `bewegung` | eine Buchung je Datensatz: `typ`, `artikel`, `menge` (> 0), `von`, `nach` (Lager-Id), `konto`, `name`, `zeitGeraet`, `zeitServer` (vom Server), `auftrag?`, `bestellung?`, `notiz`, `storno?` (Id der stornierten Buchung), `status` | – | nur anhängen: Anlegen je nach Typ (siehe unten); erlaubte spätere Änderung nur `status` in festgelegten Übergängen; **kein Löschen** (409) |
| `reservierung` | `artikel`, `menge`, `konto`, `ablauf`, `status` (`aktiv`/`frei`/`abgelaufen`/`uebergangen`), `af_<id>` = Anfrage zur Freigabe `{ von, zeit, antwort? }` | `af_<id>` | anlegen: „Eigenes Fahrzeug buchen“; Freigabe: Reservierender; Übergehen: „Lager verwalten“ |
| `bestellung` | `artikel`, `menge`, `von`, `datum`, `status` (`offen`/`erledigt`); geliefert = Summe der `bewegung` vom Typ `wareneingang` mit `bestellung` (wird berechnet, kein Zähler) | – | „Bestellungen und Bedarf“ |
| `anfrage` | `von`, `art` (`material`/`freigabe`/`korrektur`/`rma`), `artikel`, `menge`, `dringend`, `status`, `antwort`, `bezug` | – | anlegen: wer buchen darf; beantworten: „Bestellungen und Bedarf“ bzw. Empfänger |
| `zaehlung` | `lager`, `konto`, `datum`, `status` (`offen`/`eingereicht`/`freigegeben`/`verworfen`), `z_<artikel>` = `{ soll, ist }` | `z_<artikel>` | zählen: Besitzer (Fahrzeug) bzw. „Lager verwalten“ (Hauptlager); freigeben: „Lager verwalten“, nur online |
| `zuordnung` | Bezeichnung aus PDF (normalisiert) → `artikel`, `von` | – | wer Aufträge importiert |
| `meldung` | `an` (Konto-Id), `art`, `text` (in der App, mit Details), `bezug`, `gelesen` | – | vom Server und von Geräten angelegt; nur `gelesen` durch den Empfänger |

**Ids:**
- **`artikel`:** abgeleitet aus Hersteller und Artikelnr. (`a` + FNV-1a-32 über die normalisierten Werte, Basis 36). Zwei Geräte, die dieselbe Liste offline importieren, erzeugen so denselben Datensatz.
- **`bewegung`:** `uid('b')` vom Gerät. Die Id ist der Schutz gegen doppelte Buchungen beim Abgleich.
- **`lager-haupt`:** fest.

**Rechte** stehen im vorhandenen Rechte-Objekt des Kontos (`benutzer.rechte`, JSON):
- `rechte.lager` = Liste aus `sehen`, `fahrzeug`, `alleFahrzeuge`, `verwalten`, `bestellen`, `katalog`.
- Fehlt der Eintrag, gilt eine Vorgabe nach Rolle: Benutzer: `sehen`; Techniker: `sehen`, `fahrzeug`; Projektleiter: alle außer `katalog`; Administrator: alles.
- In Einstellungen › Benutzer kommen ein Block „Lager“ mit Häkchen und die Vorlagen „Projektleiter“ und „Techniker“ (Abkürzung, danach anpassbar) dazu.
- Am Server eine Funktion `lager_darf(ich, recht)` und eine Funktion `lager_regeln(d, art, alt, felder, ich, weg)` in **`lib/lager.py`**. Sie wird aus `zusammenfuehren` aufgerufen, wie `revision_regeln`. So wächst `server.py` nur um die Aufrufe.
- In `SCHREIBEN` stehen die Arten mit Stufe 0 bzw. 1. Die eigentliche Prüfung macht `lager_regeln`.

**Sichtbarkeit beim Holen** (`sync_holen`): Für die Lager-Arten gilt zusätzlich `lager_sichtbar(ich, art, d)`:
- Hauptlager, Katalog, Bestellungen: mit `sehen`;
- Fahrzeuglager und deren Bewegungen, Zählungen und Reservierungen: Besitzer oder `alleFahrzeuge`;
- `meldung`: nur der Empfänger.
- Die Sichtprüfung beim Schreiben ist dieselbe.

**Bestand und Verfügbarkeit** werden immer **berechnet**, in einer reinen Funktion `web/js/lagerbestand.js` (ohne Imports) und gleich in `lib/lager.py`:
- Bestand(Lager, Artikel) = Zugänge − Abgänge aller Bewegungen mit `status` `gebucht` bzw. `bestaetigt`.
- „unterwegs“ zählt beim Absender als Abgang und beim Empfänger noch nicht.
- Frei verfügbar = Bestand Hauptlager − aktive Reservierungen.

**Negativbestand** (Antwort des Nutzers: nicht möglich):
- **Am Gerät:** Eine Buchung, die den lokal berechneten Bestand unter 0 brächte, ist gesperrt. Die Meldung lautet „Bestand reicht nicht (<n> da). War das Material vorher nicht erfasst? → Korrektur anfragen“; der Knopf legt eine `anfrage` der Art `korrektur` an.
- **Am Server:** Zwei Geräte können offline zusammen mehr entnehmen, als da ist. Bringt eine eingehende Buchung das Lager unter 0, nimmt der Server sie **an**, aber mit `status: "klaerung"`. Sie zählt dann nicht im Bestand, also wird der Bestand nie negativ.
  - Der Server legt eine `meldung` an den Buchenden und an die Konten mit `verwalten` an („Bestand reicht nicht – bitte Korrektur“).
  - Nach einer freigegebenen Inventurkorrektur bzw. einem Wareneingang setzt der Projektleiter die Buchung auf `gebucht`. Das geht mit einem Klick, nur wenn der Bestand dann reicht.
  - Begründung: Ablehnen würde den Beleg, dass das Teil eingebaut wurde, beim Gerät löschen (`speicher.js` entfernt abgelehnte neue Datensätze).

**Bewegungsarten und Regeln:**

| `typ` | Wer | Wirkung | Besonderheit |
|---|---|---|---|
| `wareneingang` | `verwalten` (frei) bzw. `bestellen` (gegen Bestellung) | + Hauptlager | Teillieferung: Bestellung bleibt offen bis Summe ≥ Menge |
| `entnahme` | Besitzer (Fahrzeug) bzw. `fahrzeug`+`sehen` im Hauptlager | − Lager, **Verbrauch** | kein Objektbezug; reservierte Menge eines anderen nur nach Freigabe |
| `umbuchung` | `verwalten` (Hauptlager → beliebig), Besitzer (eigenes Fahrzeug → Hauptlager) | `status: unterwegs` → `bestaetigt` durch den Empfänger (Besitzer des Ziels bzw. `verwalten` beim Hauptlager) | „unterwegs“-Liste je Lager; Ablehnen des Empfangs → Rückbuchung zum Absender |
| `rueck_auftrag` | jeder mit `fahrzeug` | + Hauptlager | `auftrag` Pflicht |
| `rueck_lager` | Besitzer | Fahrzeug → Hauptlager | ohne Auftragsnummer |
| `ausschuss` | Besitzer bzw. `verwalten` | − Lager, kein Verbrauch | Häkchen „für RMA vormerken“ → `anfrage` Art `rma`, Projektleiter bestätigt oder verwirft (Vermerk an der Buchung) |
| `korrektur` | entsteht aus freigegebener `zaehlung` | ± Lager, kein Verbrauch | nur online freigeben |
| `storno` | Buchender oder `verwalten`, solange noch nicht in einer freigegebenen Zählung | Gegenbuchung mit `storno: <id>` | nie Löschen |

**Oberfläche:**
- Neuer Hauptreiter **„Lager“** (`#/lager`) in `MENUE` (`web/js/app.js`), nach „Vorgänge“, nur sichtbar mit `sehen` oder `fahrzeug`.
- Unterreiter (Reiterleiste mit „Mehr“ wie überall):
  - **Mein Fahrzeug:** Bestand, Soll, Fehlmengen, „unterwegs zu mir“ mit Bestätigen, Buchen;
  - **Hauptlager:** Bestand, reserviert von …, frei;
  - **Katalog;**
  - **Bestellungen und Bedarf;**
  - **Inventur;**
  - **Journal:** alle Bewegungen mit Filter, Storno.
- Neue Module unter `web/js/`: `lager.js` (Ansicht), `lagerbestand.js` (rein), `datanorm.js` (rein), `lagerimport.js`, `lagerprognose.js` (rein). Jede Ausgabe über `esc()`.

**Benachrichtigungen:**
- **In der App:** Datensätze `meldung`. Die Zahl der ungelesenen steht als Marke am Menüeintrag „Lager“ und in „Mein Bereich“ (Abschnitt „Meldungen“).
- **Mail (optional):**
  - Neue Servertabelle `benachrichtigung(benutzer PRIMARY KEY, d)` mit `{ mail: bool, arten: [...] }` (Benutzer) und `erlaubt: [...]` (Administrator).
  - Ein Benutzer kann nur Arten wählen, die der Administrator erlaubt.
  - Endpunkt `api/benachrichtigung` (GET/PUT, eigenes Konto; Administrator für alle).
  - Versand im vorhandenen Hintergrund-Takt (`hintergrund`, `postausgang_senden`, `lib/post.py`) über den SMTP-Zugang eines **Absenderkontos**, das der Administrator wählt (Einstellung `lager.mailAbsender` = Konto-Id; genutzt wird dessen `kontomail`).
  - Betreff und Text sind neutral („Servicebuch: neue Meldung im Lager“), ohne Artikel, Kunden oder Objekte.
- **Android:** eigener Pull Request in pruefbuch-android, siehe Stufe 5.

### Stufe 1 – Kern (`feature/lager-1-kern`)

**Inhalt:**
- Datenarten `artikel`, `lager`, `bewegung` mit Rechten und Sichtbarkeit (`lib/lager.py`).
- Hauptlager wird automatisch angelegt; Fahrzeuglager legt der Administrator an (Einstellungen › Benutzer: „Fahrzeuglager anlegen“).
- **Katalog-Import:**
  - **Datanorm 4 und 5** (`datanorm.js`, rein). Erkannt wird am Inhalt, nicht am Namen: Satzarten `A` (Artikel), `B` (Zusatz), Kopfsatz `V`. Version 4 ist fest formatiert mit `;`, Version 5 ebenfalls mit `;` und eigener Kennung im `V`-Satz. Preisfelder (Satz `P`, Preisfelder in `A`) werden verworfen.
  - **CSV/Excel mit Spaltenzuordnung:** wiederverwendet `xCsv`, `xXlsx` und das Muster `tabelleSpalten` aus `importe.js`.
  - Vorschau „neu · geändert · unverändert“. Ein erneuter Import aktualisiert über Hersteller + Artikelnr., ohne Doppelte; Bestände sind unberührt (eigene Datensätze).
  - Große Dateien werden in Stücken von 500 Datensätzen mit `stapel` gespeichert.
- **Lagerartikel markieren** (Mehrfachauswahl).
- **Buchen:** Entnahme, Rückbuchung (Auftrag/Lager), Umbuchung mit „unterwegs“ und Empfangsbestätigung, Ausschuss mit RMA-Vormerkung, Storno.
- **Bestandsübersicht** Hauptlager und Fahrzeug, Regeln zum Negativbestand.

**Tests:**
- Node:
  - `datanorm_test.mjs` mit erfundenen Dateien `tests/beispieldaten/datanorm4.001` und `datanorm5.001`: Artikel, Preise verworfen, Version erkannt, Umlaute aus CP850/CP1252;
  - `lagerbestand_test.mjs`: Summe, unterwegs, Storno, Klärung zählt nicht, frei = Bestand − Reservierung.
- Server (`server_test_lager.py`):
  - Rechte je Typ;
  - Bewegung nicht änderbar außer erlaubtem Status, nicht löschbar;
  - doppelte Id nur einmal;
  - Negativ → `klaerung` + Meldung;
  - Fahrzeuglager für Fremde unsichtbar.
- Browser (`browser_lager.py`): Import CSV, Lagerartikel, Entnahme offline, Umbuchung mit Bestätigung durch ein zweites Konto.

### Stufe 2 – Bestellwesen (`feature/lager-2-bestellung`)

- `bestellung`, `reservierung` (Ablauf nach `lager.reservierungTage`, verlängerbar; Anfrage an den Reservierenden; Projektleiter übergeht jederzeit), `anfrage` (Material, dringend), Fahrzeug-Soll (`soll_<artikel>`).
- `zaehlung` (Inventur): Ist-Mengen je Artikel, Differenzen, Freigabe durch „Lager verwalten“ **nur online** (der Knopf ist offline gesperrt und der Server prüft). Die Freigabe erzeugt `korrektur`-Bewegungen; offene Klärungsbuchungen werden danach zum Freigeben angeboten.
- Wareneingang gegen Bestellung mit Teillieferung.
- Tests: Node (Reservierung, Ablauf, frei verfügbar), Server (Übergehen nur `verwalten`, Freigabe nur online, also ohne Gerät mit `hub`), Browser (Inventur mit Differenz → Korrektur).

### Stufe 3 – Scan (`feature/lager-3-scan`)

- Erster Schritt als **Prüfpunkt:** Kamera in der App (Android-WebView) mit `web/zxing`. `scan.js` › `codeScan` kann Formate übergeben; für Artikel `['EAN-13', 'EAN-8', 'Code128', 'DataMatrix', 'QRCode']`. Das Ergebnis des Prüfpunkts steht im Pull Request. Gelingt die Kamera nicht, bleibt die Suche (Lastenheft Abschnitt 9).
- Unbekannter Code → „Welcher Artikel ist das?“ (Suche im Katalog) → `ean_<code>` am Artikel. Korrigieren mit `katalog`.
- Favoriten: Grundausstattung zuerst, danach die häufigsten Entnahmen.
- Tests: Node (Code-Zuordnung, Normalisierung EAN), Browser mit Testkamera (Muster `browser_v14.py`, `--use-fake-device-for-media-stream`).

### Stufe 4 – Aufträge (`feature/lager-4-auftrag`)

- **Positionen:** Auftragspositionen (`auftrag.positionen`, heute `{ pid, anz, einheit, artikel (Text), ep, ep_ok }`, `fach.js` › `positionen`) bekommen optional `art` (Artikel-Id). Freitext bleibt; nichts wird umgestellt. Neues Feld `arbeitsstunden` am Auftrag.
- **Bestandsprüfung am Auftrag:** je Position mit `art` steht „frei verfügbar: n“, rot bei Fehlmenge; Fehlmengen fließen in den Bedarf (Stufe 5). Keine automatische Reservierung.
- **PDF-Auftragsimport:**
  - Text kommt aus der vorhandenen PDF-Textauslese **im Browser** (`importe.js` › `pdfZeilen`, nur PDFs mit echtem Text). Es gibt keine PDF-Textauslese in `lib/`; `lib/pdfwandler.py` kann nur HTML → PDF und Seitenbilder.
  - `pdfZeilen` wird dafür exportiert. Neue reine Funktion `auftragAusPdf(zeilen)` in `lagerimport.js` erkennt die Positionen (Menge, Einheit, Bezeichnung, Artikelnr.) und **Arbeitszeit an der Einheit** (h, Std., Stunden) → `arbeitsstunden`.
  - Der Aufbau wird an erfundenen Beispiel-PDFs festgelegt; die echten Muster schickt der Nutzer („folgt“). Bis dahin ist die Erkennung bewusst einfach und die Vorschau korrigierbar.
  - **Vorschau zur Kontrolle** mit Korrektur je Zeile, danach Auftrag anlegen.
  - **Zuordnung:** erst Hersteller-Artikelnr.; sonst `zuordnung` (gemerkte Bezeichnung); sonst Vorschlag per Ähnlichkeit der Bezeichnung (Wort-Präfix-Vergleich wie in P2).
  - Der Benutzer wählt je Zeile „zuordnen zu …“ · „als neuen Artikel in den Katalog“ · „mit bestehendem zusammenführen“ (Bezeichnung wird als weitere Schreibweise in `zuordnung` gemerkt) · „Freitext lassen“.
- Tests: Node (`auftragAusPdf` mit erfundenem Text, Stundenzeilen, Ähnlichkeit), Browser (Import eines erfundenen PDFs aus `tests/beispieldaten/`).

### Stufe 5 – Prognose und Meldungen (`feature/lager-5-prognose`, dazu pruefbuch-android `feature/lager-benachrichtigung`)

- **Prognose** (`lagerprognose.js`, rein):
  - Verbrauch je Tag aus `entnahme` der letzten `verbrauchMonate`;
  - Mindestbestand = Verbrauch × Lieferzeit × (1 + Aufschlag) + fällige Melder- und Akkutausche der nächsten Monate × Beauftragungsquote;
  - Quelle der Tausche: `F.melderTauschFaellig`, `F.akkuFaellig` über alle Anlagen;
  - Quote aus ausgeführten Tauschen, bis genug Daten da sind `startquote`;
  - `minHand` überschreibt.
- **Bedarf und Dringend** wie im Lastenheft Abschnitt 8:
  - Ansicht „Bedarfsmeldung“ nach Hersteller sortiert, Dringendes oben und rot;
  - „als bestellt markieren“ legt eine `bestellung` an;
  - Bestelltes erscheint nicht erneut, bis es geliefert ist oder der Bestand wieder darunter fällt.
- **Mail mit PDF:** über den vorhandenen Mail-Versand (`server.py` › `mail`): Die Bedarfsmeldung geht als HTML-Anhang, der Server macht daraus ein PDF (`lib/pdfwandler.py` › `html_zu_pdf`), wie bei Protokollen.
- **Einstellungen** Lager (`einstellung` Id `lager`, Administrator): `lieferzeitTage`, `aufschlagProzent` (50), `reservierungTage` (14), `verbrauchMonate` (12), `startquote` (Prozent), `dringendSchwelle`, `mailAbsender`.
- **Meldungen und Mail-Einstellungen je Benutzer:** siehe oben.
- **Android (eigener Pull Request in pruefbuch-android):**
  - Ein periodischer Hintergrundauftrag alle 30 Minuten (frühestens 15) über den **JobScheduler** der Android-Plattform. Ihn gibt es ohne neue Abhängigkeit; das Lastenheft nennt WorkManager, der wäre eine neue Bibliothek (`androidx.work`).
  - Der Auftrag startet bei Bedarf das eingebaute Programm (`PythonHost`, `android_main.start`), stößt den Abgleich des gekoppelten Geräts an und liest die Zahl ungelesener `meldung` für das angemeldete Konto. Dafür kommt eine neue Funktion `android_main.meldungen_zahl()` dazu; sie nutzt `lokal_token()`.
  - Ist die Zahl gestiegen, zeigt Android eine Benachrichtigung mit neutralem Text: „Servicebuch: neue Meldung“, ohne Inhalt. Ein Antippen öffnet `#/lager`.
  - Ab Android 13 wird die Erlaubnis `POST_NOTIFICATIONS` erfragt.
  - Ohne Netz passiert nichts.
  - Der Prüfpunkt aus dem Lastenheft (Push) ist damit beantwortet: kein Google-Dienst, kein eigener Push-Server; dafür bis zu 30 Minuten Verzögerung.
- Tests:
  - Node (Prognose, Bedarf, Dringend), Server (Mail-Einstellungen, Rechte, neutraler Text), Browser (Bedarfsmeldung, „bestellt“);
  - Android: `python ci/pruefen.py`, Rauchtest `ci/smoke.py` um `meldungen_zahl()` erweitert, APK-Bau im Pull Request.

### Frühe Prüfpunkte (vor dem Bauen der jeweiligen Stufe)

- Stufe 3: Kamera in der WebView der App liest EAN mit `web/zxing`.
- Stufe 5: JobScheduler startet Python im Hintergrund in angemessener Zeit (unter 10 s) auf einem echten Gerät. Wenn nicht: Der Auftrag fragt den Server direkt über HTTP mit dem Geräteschlüssel (neuer Endpunkt `api/meldungen/zahl`, nur Zahl).

---

## Ansätze (geprüft, gewählt)

| Thema | Erwogen | Gewählt, weil |
|---|---|---|
| Wiederbeleben gelöschter Datensätze | (1) jede Änderung mit Löschrecht belebt; (2) ausdrückliches Kennzeichen `wiederherstellen` + Löschrecht + Sichtprüfung; offline Geändertes → 409 + Konflikt | **(2)**: Bei (1) belebt eine offline gemachte Änderung eines Projektleiters weiterhin still wieder, was ein anderer bewusst gelöscht hat |
| `sicht()` schneller | (1) eigene Spalten/Indizes in `daten`; (2) Zwischenspeicher mit Sichtstand-Zähler | **(2)**: kein Umbau der Tabelle, Logik bleibt eine Stelle; die teure Rechnung entfällt bei fast allen Änderungen |
| Steuergruppen an der Anlage sicher je Eintrag | (1) Umbau `a.steuer` auf Felder `st_<id>`; (2) Liste bleibt, Server führt `steuer` je Id mit `listenBasis` zusammen | **(2)**: Über zehn Leser von `a.steuer` bleiben unverändert; der Mechanismus lässt sich später auf weitere Listen (`netz`, `geraeteliste`) ausdehnen |
| Id freigegebener Steuergruppen | (1) zufällig; (2) aus den Mitgliedern abgeleitet | **(2)**: Zwei Offline-Freigaben landen im selben Feld |
| Vorbelegung der Gegenüberstellung | (1) nur gleiche Mitglieder; (2) Mitglieder, dann Wort-Präfix-Ähnlichkeit mit Art | **(2)**: Handgruppen haben keine Mitglieder; „SIR.“ ↔ „Sirenen“ braucht den Präfix-Vergleich |
| Zweiter Abschluss | (1) wie heute Konflikt; (2) Server bildet die Revision; (3) das zweite Gerät bildet sie nach dem Abgleich | **(2)**: Nur der Server kennt beide Stände sicher; das Gerät könnte lange offline bleiben. Das HTML erzeugt danach ein beliebiges Gerät (`protokoll_neu`) |
| Blockschaltbild frei | (1) nur Koordinaten, kein automatisches Layout; (2) automatisches Layout plus feste Position je Knoten | **(2)**: Neue Geräte aus Importen werden weiter automatisch gesetzt; nur Handarbeit ist fest |
| Negativbestand | (1) zulassen und markieren; (2) am Server ablehnen; (3) am Gerät sperren, am Server annehmen mit Status „Klärung“ (zählt nicht) | **(3)**: Erfüllt „nie negativ“, ohne einen offline erfassten Einbau zu verlieren |
| Benachrichtigung Android | (1) Firebase-Push; (2) WorkManager; (3) JobScheduler der Plattform | **(3)**: Kein Google-Dienst, keine neue Abhängigkeit; Verzögerung bis 30 min ist für Lagermeldungen genug |
| Datanorm lesen | (1) am Server (Python); (2) im Browser als reines Modul | **(2)**: offline-first, gleicher Weg wie die übrigen Importe; der Server bleibt schlank |

## Review-Schwerpunkte (Kandidaten)

- **P1.2:** Kein Weg belebt ohne Kennzeichen wieder, auch nicht über gekoppelte Geräte (`kopplung.py`), den Import einer Abgleichsdatei (`abgleichsdatei`) oder `importuebernahme.js` (`zuruecksetzen`).
- **P1.3:** Der Zwischenspeicher wird bei **jeder** relevanten Änderung ungültig, auch bei Benutzerrechten (`benutzer`-Endpunkt) und beim Zusammenführen von Technikern. Ein falscher Treffer wäre eine Sicherheitslücke.
- **P2:** `listenBasis` – Entferntes bleibt entfernt, anderswo Angelegtes bleibt erhalten. Alte Geräte ohne `listenBasis` verhalten sich wie heute.
- **P2:** In der Gegenüberstellung werden alle Texte aus Importdateien über `esc()` ausgegeben.
- **P4:** Die Ausnahme für `protokoll` an abgeschlossenen Prüfungen greift nur mit `protokoll_neu`. Kein anderer Weg ändert ein abgeschlossenes Protokoll.
- **P4:** Die Prüfkette (`kette`, `h`) bleibt nachvollziehbar.
- **P6:** Rechte und Sichtbarkeit der Fahrzeuglager beim Holen **und** beim Schreiben. `bewegung` ist wirklich nur anhängbar. Push- und Mail-Texte sind neutral.
- **P6:** Datanorm verwirft Preise vollständig, also auch nicht im Rohtext gespeichert.

## Was dem Umsetzer überlassen bleibt

- Darstellung (CSS) im Rahmen der vorhandenen Oberfläche, Reihenfolge der Spalten.
- Die genauen Schwellen der Ähnlichkeit (P2, P6), wenn die Tests mit den Beispielen grün bleiben. Die Werte stehen als Konstanten im Modul.
- Feinheiten der Kantenführung im Blockschaltbild, wenn `blattKonflikte` keine neuen Überdeckungen meldet.
- Weitere Erkennungsspuren für die Fehlermeldung beim Import.

## Entscheidungen von Claude (bitte prüfen)

Vom Auftraggeber über die Steuerung so vorgegeben bzw. bei der Ausarbeitung ergänzt:

1. **CI:** `browser_ueberlappung` ist ein echter Fehler (Zähler `#mg-anz` ändert die Breite) und wird mit fester Breite behoben. Die beiden Zeitüberschreitungen werden aus den Protokollen begründet und mit Bedingungen statt fester Wartezeiten, einem gemeinsamen Browser-Helfer (`--disable-dev-shm-usage`, Zeitgrenze per `TEST_ZEIT`) und notfalls `ALLEIN` behoben.
2. **Wiederherstellen** braucht das Kennzeichen `wiederherstellen`, die Löschstufe der Art und die Sicht auf die Anlage. Eine offline gemachte Änderung an einem inzwischen gelöschten Datensatz wird mit 409 abgelehnt und als Konflikt aufgehoben. *Ergänzt:* Auch die Sichtprüfung wird für gelöschte Datensätze nachgeholt (bisher übersprungen).
3. **`sicht()`** bekommt einen Zwischenspeicher mit Sichtstand-Zähler statt neuer Tabellenspalten.
4. **Gleiche Namen:** Der Kontoname zählt nur, wenn er eindeutig ist. Sonst zählen nur ausdrücklich zugeordnete Personen, und die Technikerliste zeigt eine Warnung.
5. **Aufgeschobene Kleinigkeiten:** wie in der Tabelle P1.5 behoben oder mit Grund fallen gelassen.
6. **Paket-E-Grenzen:**
   - Vorschlag auch in Anlagentechnik (P2);
   - Id der Steuergruppe aus den sortierten Mitgliederschlüsseln (`steuerId`);
   - Netzteil am Modul **nicht** auf dem Blatt „Allgemein“;
   - Modulverweis nach Import: still angepasst bei gleicher Zentrale und eindeutig gleicher Adresse, sonst Hinweis mit Auswahl; eine geänderte Adresse wird nicht geraten.
7. **Liste 13.12.:** neue Prüfung „doppelte Schaltflächen“ im Rundgang; Zustandswechsel für acht weitere Ansichten; Entf/Rücktaste löscht den gewählten Marker nach Rückfrage; Messwerte von Markern werden beim Start einer IBN nach Rückfrage übernommen.
8. **TODO:** Festlegungen 1–8 der Melderprüfung, TAB Hameln-Pyrmont (Stand wie hinterlegt) und die Checkliste Unterweisung/Übergabe (Vorgabe aus der Recherche) gelten als bestätigt.
9. **Steuergruppen:** Ein Import ändert keine vorhandene Gruppe.
   - Zuordnung „neu · zu bestehender · ignorieren“, vorbelegt nach Mitgliedern, dann Namensähnlichkeit;
   - „nur an der Anlage“ bleibt immer;
   - Anzahl und Orte nur mit Häkchen (Vorgabe aus) und nur ergänzend.
   - *Ergänzt:* Ergänzungsfeld `ez_steuer_<id>` für Bestandsgruppen in der IBN; `sgi` merkt ignorierte Teilnehmer; `a.sgv` für den Vorschlag an der Anlage; Listenzusammenführung je Id für `anlage.steuer` am Server (`listenBasis`).
10. **Wiki:** sieben Artikel in `bedienung`. Die Exportschritte stammen nur aus der Recherche und sind als Drittquelle gekennzeichnet; was nicht belegt ist, steht als „nach Handbuch“. Dazu kommen Tabulator-Erkennung für Hekatron und Hertek, eine Fehlermeldung mit dem erwarteten Export und der Link „? Anleitung“.
11. **Zweiter Abschluss:** Der Server bildet automatisch Revision `rev_nr + 1` mit dem Grund „Zusammenführung zweier Abschlüsse“.
    - Regeln je Feld wie in der Tabelle P4 (Melder: spätere Zeit gewinnt; sonst Mangel vor „ok“);
    - das Protokoll-HTML erzeugt das nächste Gerät (`protokoll_neu`);
    - doppelte Mängel werden markiert;
    - gilt auch für Einsätze.
    - *Ergänzt:* Bei der IBN bleiben die Anlagendaten im normalen Abgleich, mit Hinweis in der Revision.
12. **Blockschaltbild:** feste Position je Knoten (`pos`), Raster 15, Kanten rechtwinklig neu geführt, langer Druck am Handy, Pfeiltasten und Pos1, Positionen bleiben beim Neu-Erzeugen bei gleicher Id bzw. gleichem Modulschlüssel; kein Wechsel des Blatts durch Ziehen. DIN 14034-6 bleibt nur als TODO.
13. **Lager:**
    - Datenarten, Rechte und Sichtbarkeit wie in P6;
    - Regeln in `lib/lager.py`;
    - Bewegungen nur anhängbar mit Gerät-Id;
    - Negativbestand über den Status „Klärung“;
    - fünf Stufen;
    - Datanorm im Browser;
    - PDF-Text aus `importe.js` › `pdfZeilen` (es gibt keinen in `lib/`);
    - Mail über ein Absenderkonto des Administrators;
    - Android-Benachrichtigung über **JobScheduler statt WorkManager** (keine neue Abhängigkeit).
14. **Reihenfolge:** P1 → P2 → P3; P4 und P5 nach P1, auch gleichzeitig möglich; P6 in fünf Stufen zuletzt.

## Festlegungen zu den offenen Fragen (Claude, 15.12.2026)
Der Auftraggeber hat am 15.12.2026 freigegeben, alles umzusetzen. Diese Punkte entscheidet Claude so; sie sind im Pull Request zur Prüfung genannt.
1. `anlage.steuer` wird je Id über `listenBasis` zusammengeführt (nur diese Liste; `netz` und `geraeteliste` später).
2. Zweiter Abschluss einer IBN: Anlagendaten (`gruppen`, `netz`) laufen weiter über den Abgleich je Feld; die Revision erhält nur einen Hinweis.
3. Doppelte Mängel aus zwei Abschlüssen werden markiert („erledigt (doppelt)“), nicht gelöscht.
4. Regel B2 gilt auch für Einsätze.
5. Lager-Mails versendet ein vom Administrator gewähltes Konto über dessen hinterlegten SMTP-Zugang.
6. Offline-Buchungen, die den Bestand negativ machen würden, nimmt der Server mit Status „klaerung“ an; sie zählen nicht im Bestand, bis die Korrektur geklärt ist.
7. CI-Zeitüberschreitungen: zuerst die Browserprotokolle aus GitHub Actions auswerten, Ursache im Pull Request nennen.
8. PDF-Auftragsimport und Datanorm mit erfundenen Beispielen und korrigierbarer Vorschau; nachschärfen, sobald die echten Muster vorliegen.
