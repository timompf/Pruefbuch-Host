# Auftrag als Kette von Schritten, Stufe 1 – Umsetzungsplan

> **Für umsetzende Agenten:** PFLICHT-SKILL: superpowers:subagent-driven-development oder superpowers:executing-plans, Aufgabe für Aufgabe. Schritte mit Kästchen (`- [ ]`) abhaken.

**Ziel:** Das Büro legt mit dem Auftrag eine Kette von Schritten an; der Techniker sieht Auftragsblatt, Ablaufleiste und „Heute“, arbeitet die Schritte ab, meldet fertig – auch mit Nachweis auf Papier –, das Büro schließt ab.

**Aufbau:** Die Daten der Phasen (Einsätze, Prüfungen) bleiben unverändert. Neu ist reine Logik in `web/js/kette.js` (Kette, Stände, Prüfliste) und `web/js/heute.js`; die Ansicht des Auftrags (`auftrag.js`) zeichnet daraus Ablaufleiste, Auftragsblatt und Abschluss. Der Ablaufstand wird berechnet, nicht gespeichert. Der Server lässt Techniker am Auftrag nur noch eine feste Liste von Feldern schreiben.

**Technik:** Vanilla-ES-Module ohne Build (`web/js`), Python-Server ohne Zusatzpakete (`server.py`), Tests: `node tests/<modul>_test.mjs`, `python3 tests/server_test_*.py`, Playwright `python3 tests/browser_*.py` (Gerüst `tests/ibn_helfer.py`).

**Entwurf:** `docs/superpowers/specs/2026-12-18-auftrag-als-kette-stufe1-design.md` (freigegeben 18.12.2026). Befunde: `docs/befunde/2026-12-18-*.md`.

## Feste Regeln

- Regeln aus `CLAUDE.md`: Deutsch; keine neuen Abhängigkeiten; jede Ausgabe über `esc()`; alles offline erfassbar; Abgleich je Feld (Listen als ein Feld je Eintrag); zuerst ein fehlschlagender Test; Versionsnummer nicht ändern; `AENDERUNGEN.md` und `docs/TODO.md` je Pull Request.
- `docs/VORGABEN.md`: nur noch die Auftragsansicht; jeder Vorgang hängt an einem Auftrag; Wartung in der Regel ohne Auftrag (interner Auftrag bleibt im Hintergrund); Nachweise auf Papier und wahlweise im Programm – kein Abschluss erzwingt die Unterschrift am Gerät; Aufträge und Phasen legt das Büro an; Mängel, Notizen, Fotos im Auftrag über alle Schritte sichtbar; kein Springen; ganze Zeile anklickbar; feste Raster; Bestätigungsdialoge mit Fokus nach Vorgabe; Startseite „Mein Bereich“.
- Keine Migration: Aufträge ohne Auftragsart und ohne Schritte funktionieren unverändert weiter (Kette wird abgeleitet).
- Neues in eigene Module; in `app.js`, `anlage.js`, `auftrag.js` nur die Aufrufe.
- Wörter für Stände überall gleich: **geplant · läuft · pausiert · abgeschlossen**; Auftrag: **geplant · in Arbeit · pausiert · fertig gemeldet · abgeschlossen**.
- Ausnahme von der Vorgabe „Mehr ▾“: Die Ablaufleiste wischt seitlich (Antwort des Auftraggebers 3: „probieren wir“).
- Je Pull Request vor dem Öffnen: `bash tests/alle.sh --browser` grün. Pull Requests als Entwurf öffnen (GitHub lässt dann nur die schnellen Tests laufen).

## Entscheidungen dieses Plans (im Entwurf offen gelassen)

- **Speicherung der Kette:** am Auftrag das Feld `art` (Auftragsart) und je Schritt ein Feld `sch_<id>` = `{ art, pos, vorgang?, weg? }`. Einsatz-Schritte tragen `vorgang` ab dem Anlegen. Schritte „Inbetriebnahme“ und „Meldertausch“ haben kein `vorgang`: die erste noch nicht zugeordnete Prüfung dieser Art im Auftrag gilt als ihr Vorgang (so muss der Techniker beim Starten nichts am Auftrag schreiben).
- **Ablaufstand wird berechnet** aus Zeiten vor Ort, `pausiert`, `gemeldet`, `zurueck` und dem bisherigen Fertig-Merkmal – kein neues Statusfeld, keine Konflikte.
- **Auftragsart „Störung / Instandsetzung“** schlägt den Schritt „Instandsetzung“ angehakt und „Störungseinsatz“ abgewählt vor.
- **„Überblick“ entfällt als Reiter bei Einsätzen, Wartung und Inspektion.** Vorgabe des Auftraggebers (18.12.2026): In Vorgängen und Prüfungen gibt es eine **kleine Übersicht über die wichtigen Kundendaten** – nicht in jedem Reiter und nicht auf jeder Seite sichtbar, aber leicht erreichbar. (Der heutige Überblick zeigt Zähler, „Als Nächstes“ und Pläne, aber keine Kundendaten.) Umsetzung: in der Kopfzeile des Schritts ein Knopf **„Kunde“**; ein Tipp öffnet die **Kundenübersicht** – Kunde mit Nummer, Objekt mit Anschrift und „Karte“, Ansprechpartner vor Ort mit „Anrufen“, Hinweis zum Objekt (Zugang, Schlüssel), Anlage mit Standort der Zentrale; sonst nichts. Derselbe Baustein steht offen auf dem Auftragsblatt (Aufgabe 5); die Wartung ohne Auftrag hat denselben Knopf. Die Zähler stehen in der Kopfzeile. „Als Nächstes“ (Termine, offene Aufgaben) steht am Auftrag; der Verweis „Pläne mit den Ebenen dieser Phase“ zieht in den Abschnitt „Dokumente“ des Schritts. Bei Inbetriebnahme und Meldertausch enthält der Überblick die „Angaben zur Anlage“ – er bleibt als Reiter und heißt „Angaben“; den Knopf „Kunde“ bekommen auch sie. Abgelehnt am 18.12.2026: eine eigene Zeile mit Kundendaten in jeder Kopfzeile.
- **Techniker ohne Recht „Aufträge“ dürfen am Auftrag schreiben:** `vo_*`, `pausiert` (wie bisher), neu `be_*` (Berichtseintrag), `no_*` (Notiz), `gemeldet`, `dokuRev`. Alles andere am Auftrag verlangt das Recht.
- **Prüfliste als geführtes Fenster** (Form der Abschluss-Checkliste des Service Assistant, Teil D Nr. D1) in `web/js/fuehrung.js`; Stufe 2 nutzt denselben Rahmen für Start und Abschluss der Schritte. Aus Teil D außerdem D8: Knopf „Wartung starten“ mit Anlagensuche in „Heute“.

## Worauf die Prüfung achten muss

1. **Zwei Geräte offline:** Das Büro ordnet Schritte um oder streicht einen, während der Techniker im Auftrag arbeitet → kein Schritt verschwindet oder verdoppelt sich, Berichtseinträge und Zeiten bleiben (Test in Aufgabe 3).
2. **Alter Auftrag ohne `art` und ohne `sch_*`**, auch mit „Errichtung (alt)“ und Wartung als Phase → öffnet ohne Fehler, Kette abgeleitet; alte Lesezeichen `#/auftrag/<id>/phase-<p>/ueberblick` landen im Hauptabschnitt (Tests in Aufgabe 1 und 4).
3. **Techniker ohne Recht „Aufträge“:** Starten, Pausieren, Berichtseintrag, Notiz, Fertig melden gehen; Bearbeiten, Schritt anlegen, Abschließen nicht – auch nicht über die Schnittstelle des Servers (Tests in Aufgabe 2 und 3).
4. **Schritt ohne erreichbaren Vorgang** (Vorgang gelöscht, Anlage für den Benutzer nicht freigegeben) → Leiste zeigt den Schritt als „nicht verfügbar“, kein Absturz, Abschluss nennt ihn (Tests in Aufgabe 1 und 6).
5. **Lange Kette am Handy** (elf Phasen, 390 px): Leiste wischbar, laufender Schritt sichtbar, Seite ohne Überlauf, Rollposition bleibt beim Neuzeichnen (Test in Aufgabe 4).

## Dateien

| Datei | Aufgabe | neu/ändern |
|---|---|---|
| `web/js/kette.js` | reine Logik: Auftragsarten, Vorschlag, Kette, Stände, Ablaufstand, Prüfliste, Sammlung | neu |
| `web/js/ablaufleiste.js` | Ablaufleiste zeichnen, laufenden Schritt in Sicht holen | neu |
| `web/js/schritte.js` | Schritte im Auftragsdialog und „＋ Schritt“ (Büro) | neu |
| `web/js/auftragsblatt.js` | Auftragsblatt und Sammlung Mängel/Notizen/Fotos | neu |
| `web/js/fuehrung.js` | geführtes Fenster (Punkte, selbst abhaken, Sprung mit Rückkehr, Zurück-Taste) | neu |
| `web/js/abschlussauftrag.js` | Schritt „Abschluss“: Prüfliste, Fertig melden, Abschließen, Zurückgeben | neu |
| `web/js/heute.js` | reine Logik für „Heute“ und Kennzeichen „neu“ | neu |
| `web/js/auftrag.js`, `phasen.js`, `auftragsbuch.js`, `anlage.js`, `app.js`, `fach.js`, `einsatz.js`, `meinbereich.js`, `vorgaben.js`, `protokoll.js`, `app.css` | Aufrufe, Reiter, Rechte, Papierweg, Karten | ändern |
| `server.py` | Recht „Aufträge“ ab Projektleiter; Technikerfelder am Auftrag | ändern |
| `tests/kette_test.mjs`, `tests/heute_test.mjs`, `tests/server_test_kette.py`, `tests/browser_kette.py`, `tests/browser_auftragsblatt.py`, `tests/browser_fertigmelden.py`, `tests/browser_papierweg.py`, `tests/browser_heute.py` | Tests | neu |
| `tests/alle.sh` | `server_test_kette` in die Liste der Servertests | ändern |

---

# Pull Request 1a – `feature/auftrag-kette`

### Aufgabe 1: Kette als reine Logik

**Dateien:** neu `web/js/kette.js`, Test `tests/kette_test.mjs` (Aufbau wie `tests/phasen_test.mjs`)

**Schnittstellen (liefert):**
- `AUFTRAGSARTEN = { stoerung: 'Störung / Instandsetzung', meldertausch: 'Meldertausch', erweiterung: 'Erweiterung / Änderung', neuanlage: 'Neuanlage', sonstiges: 'Sonstiges' }`
- `SCHRITTNAMEN = { arbeiten: 'Arbeiten', doku: 'Dokumentation', abschluss: 'Abschluss', …PHASENARTEN aus phasen.js als Kopie der Schlüssel stoerung, instandsetzung, ibn, meldertausch, abnahme, sv, uebergabe, unterweisung, wartung, inspektion, aenderung, errichtung }`
- `STAND_NAMEN = { geplant: 'geplant', laeuft: 'läuft', pausiert: 'pausiert', fertig: 'abgeschlossen', revision: 'Revision prüfen', fehlt: 'nicht verfügbar' }`, `STAND_ZEICHEN = { geplant: '○', laeuft: '●', pausiert: '◐', fertig: '✓', revision: '↻', fehlt: '–' }`
- `vorschlag(art) → [{ art, an }]` (ohne „abschluss“)
- `schritteVon(auftrag) → [{ id, art, pos, vorgang }]` aus den Feldern `sch_*` (ohne `weg`), nach `pos`
- `kette({ auftrag, phasen, dokumente, fertig }) → [{ id, art, name, stand, vorgang, quelle }]` – `phasen` wie `phasenDesAuftrags` (mit `status`, `datum`, `art`, `quelle`, zusätzlich `aktiv: bool` = hat Zeit vor Ort oder Inhalt); `dokumente = [{ fertig: bool }]`; `fertig: bool` = Auftrag abgeschlossen
- `ablaufstand({ auftrag, phasen, fertig }) → 'geplant' | 'arbeit' | 'pausiert' | 'gemeldet' | 'abgeschlossen'`, `ABLAUF_NAMEN = { geplant: 'geplant', arbeit: 'in Arbeit', pausiert: 'pausiert', gemeldet: 'fertig gemeldet', abgeschlossen: 'abgeschlossen' }`

- [ ] **Schritt 1: Fehlschlagenden Test schreiben** – `tests/kette_test.mjs` mit diesen Fällen:

```js
// Vorschläge wie im Entwurf, Abschnitt 1
t(j(K.vorschlag('stoerung')) === 'instandsetzung+ stoerung-', 'Störung / Instandsetzung');
t(j(K.vorschlag('meldertausch')) === 'meldertausch+', 'Meldertausch');
t(j(K.vorschlag('erweiterung')) === 'arbeiten+ ibn+ doku+ abnahme- uebergabe+ unterweisung-', 'Erweiterung');
t(j(K.vorschlag('neuanlage')) === 'arbeiten+ ibn+ doku+ abnahme+ uebergabe+ unterweisung+', 'Neuanlage');
t(j(K.vorschlag('sonstiges')) === 'arbeiten+' && j(K.vorschlag('gibtsnicht')) === 'arbeiten+', 'Sonstiges und Unbekanntes');
// Kette aus sch_*: Reihenfolge nach pos, „abschluss“ immer zuletzt, gestrichene Schritte fehlen
const au = { art: 'neuanlage', sch_a: { art: 'arbeiten', pos: 1 }, sch_b: { art: 'ibn', pos: 2 }, sch_c: { art: 'doku', pos: 3 }, sch_d: { art: 'abnahme', pos: 4, vorgang: 'e5' }, sch_x: { art: 'unterweisung', pos: 5, weg: true } };
t(arten(K.kette({ auftrag: au, phasen: [] })) === 'arbeiten ibn doku abnahme abschluss', 'Kette nach pos, ohne gestrichene, mit Abschluss');
// IBN-Schritt ohne vorgang nimmt die erste freie Prüfung dieser Art
t(K.kette({ auftrag: au, phasen: [P('p1', 'ibn', 'laufend')] })[1].vorgang === 'p1', 'geplante IBN verbindet sich mit der gestarteten Prüfung');
// Phase, die in keinem Schritt steht, wird fachlich einsortiert (Störung vor IBN, Unterweisung nach Übergabe)
// Alter Auftrag ohne art/sch_*: arbeiten, Phasen fachlich, abschluss – auch errichtung und wartung
t(arten(K.kette({ auftrag: {}, phasen: [P('e8', 'unterweisung'), P('p1', 'ibn'), P('e1', 'stoerung'), P('e2', 'errichtung'), P('p2', 'wartung')] })) === 'arbeiten stoerung errichtung wartung ibn unterweisung abschluss', 'abgeleitete Kette');
// Stände
t(st({ status: 'abgeschlossen' }) === 'fertig' && st({ status: 'laufend' }) === 'laeuft' && st({ status: 'offen', aktiv: true }) === 'laeuft' && st({ status: 'offen' }) === 'geplant', 'Stand der Phasen');
t(K.kette({ auftrag: { ...au, sch_d: { art: 'abnahme', pos: 4, vorgang: 'weg1' } }, phasen: [] })[3].stand === 'fehlt', 'Schritt ohne erreichbaren Vorgang');
// Dokumentation: geplant ohne Unterlagen, läuft mit offenen, fertig wenn alle fertig, Revision prüfen nach abgeschlossener Abnahme bis dokuRev neuer ist
// Arbeiten: läuft, sobald etwas ohne Phase erfasst ist; abgeschlossen, sobald ein späterer Schritt läuft oder der Auftrag gemeldet ist
// Ablaufstand
t(K.ablaufstand({ auftrag: {}, phasen: [] }) === 'geplant', 'geplant');
t(K.ablaufstand({ auftrag: { vo_1: { datum: '2026-12-18', von: '08:00' } }, phasen: [] }) === 'arbeit', 'in Arbeit durch Starten');
t(K.ablaufstand({ auftrag: { vo_1: {}, pausiert: true }, phasen: [] }) === 'pausiert', 'pausiert');
t(K.ablaufstand({ auftrag: { vo_1: {}, gemeldet: { zeit: '2026-12-18T15:00' } }, phasen: [] }) === 'gemeldet', 'fertig gemeldet');
t(K.ablaufstand({ auftrag: { gemeldet: { zeit: '2026-12-18T15:00' }, zurueck: { zeit: '2026-12-19T08:00' } }, phasen: [] }) === 'arbeit', 'zurückgegeben → wieder in Arbeit');
t(K.ablaufstand({ auftrag: {}, phasen: [], fertig: true }) === 'abgeschlossen', 'abgeschlossen');
```

Die drei Kommentarzeilen ohne `t(…)` je als eigene Fälle ausschreiben (Einsortieren: `'arbeiten stoerung ibn uebergabe unterweisung abschluss'`; Dokumentation: vier Stände; Arbeiten: drei Stände).

- [ ] **Schritt 2:** `node tests/kette_test.mjs` → schlägt fehl („Cannot find module … kette.js“).
- [ ] **Schritt 3:** `web/js/kette.js` ohne Imports umsetzen. Fachliche Reihenfolge für nicht zugeordnete Phasen und abgeleitete Ketten: `arbeiten, stoerung, instandsetzung, errichtung, wartung, inspektion, aenderung` (untereinander nach Datum), dann `ibn, meldertausch, doku, abnahme, sv, uebergabe, unterweisung, abschluss`. „doku“ erscheint in abgeleiteten Ketten nur, wenn es eine Inbetriebnahme oder Unterlagen gibt.
- [ ] **Schritt 4:** `node tests/kette_test.mjs` → „0 Fehler“.
- [ ] **Schritt 5:** Commit „Kette eines Auftrags als reine Logik“.

### Aufgabe 2: Recht „Aufträge“ ab Projektleiter, Technikerfelder am Auftrag

**Dateien:** ändern `server.py` (`darf_taetig` Zeile 786, `nur_vorort` Zeile 711, Aufrufe Zeilen 1212 und 1254), `web/js/fach.js` (`darfTaetig` Zeile 115); Test neu `tests/server_test_kette.py` (Gerüst wie `tests/server_test_v19.py`), `tests/alle.sh` (Liste der Servertests), `tests/fach_test.mjs` ergänzen

**Schnittstellen (liefert):** Server: `TECHNIKER_FELDER_AUFTRAG = ("vo_", "be_", "no_")` (Vorsilben) und `("pausiert", "gemeldet", "dokuRev")`; `nur_technikerfelder(art, row, felder, weg) → bool` ersetzt `nur_vorort`. Oberfläche: `F.darfTaetig('auftraege')` mit derselben Regel.

- [ ] **Schritt 1: Fehlschlagende Tests** in `tests/server_test_kette.py`:
  - Techniker ohne eingetragene Tätigkeiten: Auftrag anlegen → 403; Feld `titel` oder `sch_a` am bestehenden Auftrag ändern → 403; `be_x`, `no_x`, `gemeldet`, `dokuRev`, `vo_x`, `pausiert` → 200.
  - Techniker mit `rechte.taetig = ["auftraege", …]`: anlegen und ändern → 200.
  - Projektleiter ohne eingetragene Tätigkeiten: anlegen, `sch_*` ändern, Status auf den letzten Wert setzen → 200.
  - Interner Auftrag entsteht weiter mit einer Wartung oder einem Störungseinsatz des Technikers → 200 (Notdienst).
  - Techniker setzt `status` auf den letzten Wert oder `archiv` → 403.
  - `gemeldet` muss ein Objekt `{ zeit, von, hinweis }` mit `hinweis` ≤ 2000 Zeichen sein, `dokuRev` `{ zeit, von, wahl }` mit `wahl` in `bleibt`/`neu` – sonst 400.
  In `tests/fach_test.mjs`: `darfTaetig('auftraege')` für Stufe 1 ohne Liste `false`, mit Liste inklusive `auftraege` `true`, für Stufe 2 ohne Liste `true`; andere Tätigkeiten ohne Liste weiter `true`.
- [ ] **Schritt 2:** `python3 tests/server_test_kette.py`, `node tests/fach_test.mjs` → schlagen an den neuen Fällen fehl.
- [ ] **Schritt 3:** Regel umsetzen: Für die Tätigkeit `auftraege` gilt bei fehlender Liste „erlaubt ab Stufe 2“ statt „erlaubt“. `nur_technikerfelder` wie oben; Prüfung der Form von `gemeldet` und `dokuRev` neben `vo_gueltig`.
- [ ] **Schritt 4:** beide Tests grün; `bash tests/alle.sh` grün. Bestehende Tests, die einen Techniker Aufträge anlegen lassen, bekommen die Tätigkeit ausdrücklich eingetragen – im Pull Request als gewollte Änderung nennen.
- [ ] **Schritt 5:** Commit „Aufträge anlegen und ändern ab Projektleiter; Technikerfelder am Auftrag“.

### Aufgabe 3: Auftragsart und Schritte im Auftragsdialog, „＋ Schritt“

**Dateien:** neu `web/js/schritte.js`; ändern `web/js/anlage.js` (`auftragDialog` Zeile 883 ff.: Feld und Abschnitt einhängen), `web/js/auftragsbuch.js` (`A.auVorgang` Zeile 54: ruft `schrittDialog`), `web/js/einsatz.js` (Einsatz im Stand geplant anlegen können); Test neu `tests/browser_kette.py`

**Schnittstellen:** nutzt `K.vorschlag`, `K.schritteVon`, `F.darfTaetig('auftraege')`. Liefert `schritteHtml(auftrag, artGewaehlt) → string` (Liste mit Haken im Dialog), `schritteLesen(dialog, auftrag) → { art, felder: { sch_<id>: … }, neu: [{ art, anlage }] }`, `schrittDialog(auftragId)` („＋ Schritt“ mit einem Dialog: Anlage, Art; Titel = Name der Art).

- [ ] **Schritt 1: Fehlschlagender Browsertest** `tests/browser_kette.py` (als Projektleiter):
  - „Auftrag anlegen“ zeigt „Auftragsart“; Wahl „Neuanlage“ zeigt sechs angehakte Schritte, „Erweiterung / Änderung“ vier angehakte und zwei abgewählte.
  - Speichern mit „Neuanlage“: Auftrag hat `art = 'neuanlage'` und sechs Felder `sch_*`; für Abnahme, Übergabe, Unterweisung existiert je ein Einsatz mit `auftrag` und Stand „geplant“ (heutiger Status `offen`, ohne Zeit vor Ort); für Inbetriebnahme existiert noch keine Prüfung.
  - „＋ Schritt“ öffnet **einen** Dialog; nach „Unterweisung“ gibt es `sch_*` und den Einsatz mit Titel „Unterweisung“.
  - Als Techniker ohne Recht: kein „＋ Auftrag“, kein „＋ Schritt“, kein „Bearbeiten“; „Starten“ ist da.
  - Zwei Geräte (zweiter Browserkontext, wie `tests/browser_abschluss.py`): Büro streicht „Unterweisung“ (`weg: true`) und ordnet um, Techniker schreibt gleichzeitig einen Berichtseintrag → nach dem Abgleich beides vorhanden, kein Konflikt, sechs Schritte minus einer.
- [ ] **Schritt 2:** `python3 tests/browser_kette.py` → schlägt fehl (Feld „Auftragsart“ fehlt).
- [ ] **Schritt 3:** umsetzen. Streichen eines Schritts mit Vorgang, der schon Inhalt hat, fragt nach (Gefahr-Dialog, Fokus auf „Abbrechen“) und setzt nur `weg` am Schritt – der Vorgang bleibt.
- [ ] **Schritt 4:** Test grün.
- [ ] **Schritt 5:** Commit „Auftragsart schlägt die Schritte vor“.

### Aufgabe 4: Ablaufleiste, Phasen öffnen in der Arbeit, Stände überall gleich

**Dateien:** neu `web/js/ablaufleiste.js`; ändern `web/js/auftrag.js` (Reiterliste Zeile 42–45, Titel), `web/js/phasen.js` (`ABSCHNITTE`, `HAUPT`, `ABSCHNITT_NAMEN`, `abschnittZiel`), `web/js/app.js` (Auftragsliste: Marke und Filter), `web/js/meinbereich.js` (Marke), `web/app.css`; Tests `tests/browser_kette.py` erweitern, `tests/phasen_test.mjs` anpassen

**Schnittstellen:** nutzt `K.kette`, `K.ablaufstand`, `K.STAND_*`. Liefert `leisteHtml({ auftrag, kette, aktiv }) → string`, `inSichtHolen(el)`; Route `#/auftrag/<id>/schritt-<sid>` für Schritte ohne Vorgang (arbeiten, doku, abschluss); `arbeiten` zeigt die Abschnitte Bericht, Zeiten, Material, Aufgaben als Unterreiter.

- [ ] **Schritt 1: Fehlschlagende Tests**
  - `tests/phasen_test.mjs` (gewollte Änderung): Einsätze, Wartung, Inspektion ohne `ueberblick`; Inbetriebnahme und Meldertausch behalten ihn, `ABSCHNITT_NAMEN.ueberblick === 'Angaben'` für diese; `abschnittZiel('instandsetzung', 'ueberblick')` liefert den Abschnitt `bericht`, `abschnittZiel('unterweisung', '')` `checkliste`.
  - `tests/browser_kette.py`: Auftrag mit elf Phasen (Daten wie `VORGAENGE_JS` in `tests/layout_rundgang.py`) bei 390 px: `#au-ablauf` zeigt „Auftrag“, alle Schritte in fachlicher Reihenfolge und „Abschluss“; kein Element `details.mehr` in der Leiste; der laufende Schritt liegt im sichtbaren Bereich; `document.documentElement.scrollWidth <= innerWidth`; nach einem Abgleich (Neuzeichnen) ist `scrollLeft` der Leiste unverändert. Tipp auf einen Schritt öffnet ihn; altes Lesezeichen `…/phase-eR4/ueberblick` zeigt den Bericht. Interner Auftrag mit einer Wartung: keine Leiste, `h1` beginnt mit „Wartung“ und enthält den Objektnamen. Kundendaten (Vorgabe vom 18.12.2026): in einer Instandsetzung und in der Wartung ohne Auftrag hat die Kopfzeile den Knopf `#ph-kunde`, mindestens 44 px hoch; ohne Tipp steht dort weder Anschrift noch Telefonnummer; ein Tipp öffnet `#ph-kundenuebersicht` mit Kundenname, Kundennummer, Objektname, Anschrift, einem `tel:`-Verweis des Ansprechpartners vor Ort, dem Hinweis zum Objekt und dem Standort der Zentrale; der Knopf ist in jedem Abschnitt des Schritts da; ohne Ansprechpartner und ohne Hinweis erscheint keine leere Zeile; ein Kundenname mit `<b>` erscheint als Text; der Abschnitt „Dokumente“ einer Instandsetzung enthält den Verweis auf den Plan der Phase. Marke im Kopf: „geplant“, nach „Starten“ „in Arbeit“. Auftragsliste: Filter „Stand“ mit den fünf Wörtern und Filter „Techniker“. Schritt mit gelöschtem Vorgang: Leiste zeigt „–“ und „nicht verfügbar“.
- [ ] **Schritt 2:** Tests laufen lassen → schlagen fehl.
- [ ] **Schritt 3:** umsetzen. Zähler der Phase (Stunden, Material, Aufgaben, Mängel) wandern in ihre Kopfzeile. Daneben der Knopf `#ph-kunde` („Kunde“); er öffnet die Kundenübersicht `#ph-kundenuebersicht` (Dialog über `kern.js`) aus `kundenteilHtml({ anlage, objekt, kunde, kontaktKnopf }) → string` in `web/js/kunde.js` – **besteht seit dem 19.12.2026** (Befunde Teil E, Paket 2; Anlage › Übersicht zeigt ihn als „Vor Ort“). Aufgabe 5 verwendet dieselbe Funktion auf dem Auftragsblatt; die Besonderheiten des Auftrags setzt der Aufrufer darunter. Der Verweis auf die Pläne der Phase zieht aus `ueberblick()` in `dokumente()`. Alle Ausgaben über `esc()`, alle Daten aus der lokalen Datenbank (offline). Die untere Leiste „‹ ›“ (`leiste.js`) blättert die Kette.
- [ ] **Schritt 4:** Tests grün; `python3 tests/mit_server.py tests/layout_rundgang.py --schnell` ohne neue Befunde.
- [ ] **Schritt 5:** Commit „Ablaufleiste statt Reiterliste; Phasen öffnen in der Arbeit“.
- [ ] **Schritt 6:** `AENDERUNGEN.md`, `docs/TODO.md`; `bash tests/alle.sh --browser`; Pull Request 1a als Entwurf.

---

# Pull Request 1b – `feature/auftrag-blatt-abschluss` (nach 1a)

### Aufgabe 5: Auftragsblatt und Sammlung

**Dateien:** neu `web/js/auftragsblatt.js`; `web/js/kette.js` ergänzen; ändern `web/js/auftrag.js` (`uebersicht` Zeile 163 ruft das Blatt); Tests `tests/kette_test.mjs`, neu `tests/browser_auftragsblatt.py`

**Schnittstellen:** `K.sammlung({ kette, maengel, notizen, dateien }) → { maengel: [{ id, text, offen, schritt }], notizen: [{ id, text, art, schritt }], fotos: [{ id, name, schritt }] }` – `notizen` aus den Feldern `no_*` des Auftrags und seiner Vorgänge, `dateien` aus der Dateiliste mit `bezug` `vorgang:<id>`, `mangel:<id>` oder `auftrag:<id>` und Kategorie „Foto“. `blattZeichnen(el, auftrag, kette)`.

- [ ] **Schritt 1: Fehlschlagende Tests** – `kette_test.mjs`: Sammlung ordnet jedem Eintrag den Namen seines Schritts zu, Einträge ohne Phase dem Schritt „Arbeiten“. `browser_auftragsblatt.py` (Auftrag wie in Teil B: Beschreibung, Grund, Besonderheiten, Notiz, eine Position, Objekt mit Ansprechpartner vor Ort): Blatt zeigt die Zeilen „Zu tun“, „Grund“, „Achtung“, „Material“, „Geplant“, „Vor Ort“ mit `tel:`-Verweis, „Ort“ mit Verweis „Karte“ (`href` beginnt mit `geo:` und enthält die Anschrift), „Fahrzone“ genau einmal; keine Zeile „Dokumentation … ablegen“. Leere Felder erzeugen keine Zeile. Zähler „Mängel 2“ öffnet die Liste mit zwei Zeilen, jede mit ihrem Schritt; ein Tipp auf die Zeile öffnet den Schritt. Ohne Verbindung zeigt „Fotos“ den Hinweis „nur bereits geladene Dateien“.
- [ ] **Schritt 2:** Tests → schlagen fehl.
- [ ] **Schritt 3:** umsetzen; „Vor Ort“ = `auftrag.kontakte`, sonst `objekt.kontakte`.
- [ ] **Schritt 4:** Tests grün.
- [ ] **Schritt 5:** Commit „Auftragsblatt mit Arbeitsauftrag und Sammlung“.

### Aufgabe 6: Geführtes Fenster, Fertig melden, Abschließen, Zurückgeben

**Dateien:** neu `web/js/fuehrung.js`, `web/js/abschlussauftrag.js`; `web/js/kette.js` ergänzen; ändern `web/js/auftrag.js` (Schritt „abschluss“, Hinweis „zurückgegeben“ im Blatt), `web/js/meinbereich.js` (Abschnitt „Fertig gemeldet“ ab Stufe 2), `web/js/auftragablage.js` (Ablage aus dem Schritt „doku“ aufrufbar, `dokuRev`); Tests `tests/kette_test.mjs`, neu `tests/browser_fertigmelden.py`

**Schnittstellen:**
- `K.pruefliste({ kette, aufgaben, tageOhneStunden, offeneNachweise, offeneUnterschriften }) → [{ art: 'schritt'|'aufgabe'|'stunden'|'nachweis'|'unterschrift'|'doku', ok, text, ziel }]`
- `fuehrung({ titel, unter, punkte, ende }) → Promise<true|null>` mit `punkte = [{ id, name, kurz, halt: () => bool, zeichnen(el), weiter(): string|void }]`, `ende = { text, zeichnen(el) }`. Verhalten wie die Abschluss-Checkliste des Service Assistant: Punkte ohne `halt()` werden beim Durchgehen von selbst abgehakt; unten „Zurück zum Auftrag“, „← Vorheriger Punkt“, „Weiter“; Fortschrittsbalken; am Handy bildschirmfüllend mit wischbarer Punkteleiste; **die Zurück-Taste schließt das Fenster** (Verlaufseintrag wie beim Hauptmenü, `app.js` Zeile 318); ein Sprung „dorthin“ schließt es und zeigt auf der Zielseite „← Zurück zum Abschluss“.

- [ ] **Schritt 1: Fehlschlagende Tests** – `kette_test.mjs`: Prüfliste nennt offene Schritte (auch „nicht verfügbar“), offene Aufgaben mit Titel, Tage ohne Stunden mit Datum und Techniker, „Revision prüfen“; alles erledigt → jede Zeile `ok`. `browser_fertigmelden.py`:
  - Techniker: Schritt „Abschluss“ → „Fertig melden“ öffnet das Fenster; erledigte Punkte sind abgehakt, es hält am ersten offenen; „dorthin“ springt zur Aufgabe, „← Zurück zum Abschluss“ führt zurück.
  - Mit offenen Punkten ist „Hinweis ans Büro“ Pflicht (ohne Text Meldung am Feld), ohne offene Punkte nicht.
  - Nach „Fertig melden“: Marke „fertig gemeldet“, laufende Zeit vor Ort beendet, der Auftrag fehlt in „Meine Vorgänge › Laufend“.
  - `history.back()` bei offenem Fenster schließt es; die Seite dahinter ist dieselbe.
  - Projektleiter: „Mein Bereich“ zeigt „Fertig gemeldet 1“; „Zurückgeben“ verlangt einen Hinweis → Techniker sieht „in Arbeit“ und den Hinweis oben im Blatt; „Auftrag abschließen“ → Marke „abgeschlossen“, Statusliste auf ihrem letzten Wert.
  - Nach abgeschlossener Abnahme zeigt der Schritt Dokumentation „↻“; „bleibt wie zur Abnahme“ setzt `dokuRev` und der Stand ist wieder „✓“.
- [ ] **Schritt 2:** Tests → schlagen fehl.
- [ ] **Schritt 3:** umsetzen; Bestätigungen nach Vorgabe (Abschließen: Fokus auf der Bestätigung; Zurückgeben löscht nichts → ebenso).
- [ ] **Schritt 4:** Tests grün.
- [ ] **Schritt 5:** Commit „Fertig melden, abschließen und zurückgeben“.

### Aufgabe 7: Einsatz abschließen mit Nachweis auf Papier

**Dateien:** ändern `web/js/einsatz.js` (`A.esAbschluss` Zeile 169–180, Abschnitt „Unterschriften“), `web/js/vorgaben.js` und `web/js/einstellungen.js` (Vorgabe „Nachweise üblicherweise“), `web/js/protokoll.js` bzw. der Einsatz-Ausdruck, `server.py` nur falls er beim Abschluss eines Einsatzes die Unterschrift verlangt (prüfen ab Zeile 1054); Test neu `tests/browser_papierweg.py`, `tests/server_test_kette.py` ergänzen

**Schnittstellen:** Felder am Einsatz: `us_papier_techniker`, `us_papier_kunde`, `us_spaeter_kunde` je `{ zeit, von }` oder `null`. Vorgabe `vorgaben.nachweis = 'papier' | 'programm'` (Standard `'programm'`).

- [ ] **Schritt 1: Fehlschlagender Test** `browser_papierweg.py`: Instandsetzung ohne Unterschrift am Gerät, Haken „auf Papier unterschrieben“ beim Techniker → „Abschließen“ gelingt; Ausdruck enthält „Unterschrift auf Papier“ und eine leere Zeile. Übergabe: Techniker Papier, Betreiber „später“ → gelingt, Prüfliste des Auftrags zeigt „Unterschrift Betreiber offen“; „später“ gibt es beim Techniker nicht. Ohne jede Angabe: Abschluss verweigert, die fehlenden Punkte stehen **als Liste am Knopf** und bleiben stehen (kein Toast). Vorgabe „Papier“ belegt die Haken vor. Foto des Zettels lässt sich anhängen (Kategorie „Unterschrift“, `bezug = vorgang:<id>`). Abgleich zweier Geräte: Haken von Gerät A und Unterschrift von Gerät B bleiben beide.
- [ ] **Schritt 2:** Test → schlägt fehl.
- [ ] **Schritt 3:** umsetzen.
- [ ] **Schritt 4:** Test grün; `tests/browser_abschluss.py` und die Einsatztests weiter grün.
- [ ] **Schritt 5:** Commit „Einsatz abschließen ohne Unterschrift am Gerät“; danach `AENDERUNGEN.md`, `docs/TODO.md`, `bash tests/alle.sh --browser`, Pull Request 1b als Entwurf.

---

# Pull Request 1c – `feature/mein-heute` (nach 1a, unabhängig von 1b)

### Aufgabe 8: „Heute“, Kennzeichen „neu“, Auftragskarte

**Dateien:** neu `web/js/heute.js`; ändern `web/js/meinbereich.js` (Abschnitt „Heute“ oben, Karten in „Meine Aufträge“, `terminZiel` Zeile 46 → Auftragsblatt), `web/js/meinliste.js` nur falls Daten fehlen, `web/js/app.js` (Auftragskarte der Liste, Zeile 700–712), `web/app.css`; Tests neu `tests/heute_test.mjs`, `tests/browser_heute.py`; `tests/browser_mein.py` anpassen, wo sich die Reihenfolge der Abschnitte ändert

**Schnittstellen:** `heuteKarten({ termine, vorgaenge, auftraege, ketten, heute, gesehen }) → [{ zeit, auftrag, objekt, ort, kette, schritt, ziel, knopf: 'Weiterarbeiten' | 'Öffnen', neu }]` – Termine von heute nach Uhrzeit, danach laufende und pausierte Aufträge ohne heutigen Termin; ein Auftrag erscheint einmal. `gesehen` = Menge der auf diesem Gerät geöffneten Auftragskennungen (`localStorage` „servicebuch-gesehen“, wie `servicebuch-design`).

- [ ] **Schritt 1: Fehlschlagende Tests** – `heute_test.mjs`: Reihenfolge; ein Auftrag mit Termin und laufendem Schritt nur einmal; `ziel` zeigt auf den laufenden, sonst den nächsten geplanten Schritt; `neu` nur, solange nicht in `gesehen`; fertig gemeldete und abgeschlossene Aufträge fehlen. `browser_heute.py` (390 px): „Heute“ steht über „Dringend“; Karte zeigt Objekt, Ort mit „Karte“, Auftrag, kleine Leiste mit Zeichen, laufenden Schritt; „Weiterarbeiten“ öffnet genau diesen Schritt; nach dem Öffnen ist „neu“ weg; ganze Karte tippbar, Knopfhöhe mindestens 44 px. Knopf „Wartung starten“ öffnet die Anlagensuche (vorhandener Auswahldialog `suchwahl.js`) und danach den heutigen Startdialog. Auftragsliste als Techniker: Tipp auf die Karte öffnet den Auftrag; „Bearbeiten“, „Archivieren“, „Laufzettel“ nur für Berechtigte unter „⋯“. Termin in „Meine nächsten Termine“ öffnet das Auftragsblatt.
- [ ] **Schritt 2:** Tests → schlagen fehl.
- [ ] **Schritt 3:** umsetzen.
- [ ] **Schritt 4:** Tests grün; Layoutprüfung ohne neue Befunde.
- [ ] **Schritt 5:** Commit „Heute in Mein Bereich“; `AENDERUNGEN.md`, `docs/TODO.md`, `bash tests/alle.sh --browser`, Pull Request 1c als Entwurf.
- [ ] **Schritt 6 (nur wenn nötig):** In der App prüfen, ob `geo:`- und `tel:`-Verweise die Karten- bzw. Telefon-App öffnen (`pruefbuch-android`, `MainActivity.kt`). Falls nicht: eigener kleiner Pull Request dort (Verweise an Android weiterreichen), in `AENDERUNGEN.md` der App eintragen.

---

## Abdeckung des Entwurfs

| Abschnitt des Entwurfs | Aufgabe |
|---|---|
| 1 Auftragsart und Schritte, Rechte, nachträglich anlegen, Notdienst | 1, 2, 3 |
| 2 Ablaufleiste, interner Auftrag, alte Aufträge, Hauptabschnitt | 1, 4 |
| 3 Auftragsblatt, Sammlung | 5 |
| 4 Stand des Auftrags, Wörter, Listenfilter | 1, 4 |
| 5 Fertig melden, abschließen, zurückgeben, Revision der Dokumentation | 6 |
| 6 Abschluss ohne Unterschrift am Gerät | 7 |
| 7 Heute, „neu“, Auftragskarte | 8 |
| Ergänzungen aus Teil D: D1 (Rahmen), D8, D9 | 6, 8 |

Nicht in diesem Plan (eigene Entwürfe): Stufe 2 (Erfassen im Schritt, leichte Führung durch die Vorgänge, Start- und Abschlussfenster je Schritt, ÜE-Abfrage, Zusammenfassung nach dem Ende), Stufe 3 (Soll-Liste der Dokumentation, Phasenarten), Paket „Wartung am Handy“.
