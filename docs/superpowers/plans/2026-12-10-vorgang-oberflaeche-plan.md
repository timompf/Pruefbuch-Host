# Oberfläche der Vorgänge – Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aufträge, Einsätze und Inbetriebnahmen bekommen Reiter mit einer Daten-Übersicht (nur lesen) und dem Erfassen von Stunden, Material, Notizen und Terminen am Vorgang, gesammelt im Auftrag, samt Übersichten.

**Architecture:** Reine Logik in Modulen ohne Imports (`vorgangkopf.js`, Erweiterungen in `buchung.js`, `termine.js`), Oberflächen-Bausteine in `vorgangui.js` (Reiterleiste, Übersicht, Stunden, Material, Notizen, Termine) mit einem Kontextobjekt; Auftragsseite, Einsatzseite und IBN nutzen dieselben Bausteine. Buchungen bleiben Datensätze `buchung` (1.7.0) und bekommen das Feld `vorgang`.

**Tech Stack:** Vanilla-ES-Module in `web/js`, Python-Server `server.py` (SQLite `daten`), Playwright-Browsertests, node-Tests.

**Spec:** `docs/superpowers/specs/2026-12-10-vorgang-oberflaeche-design.md`

## Global Constraints
- Version **1.8.0** (`server.py` VERSION, `web/sw.js` STAND und Dateiliste, Einstellungen › Über, `LIES MICH.txt`, `Änderungen ab 1.5.1.md`).
- Neue Oberfläche folgt der bestehenden (Seitenmenü wie `ibn.js`, Klassen `seitenmenue`, `karte`, `liste`, `kennzahlen`); alle Texte deutsch; jedes Einfügen von Daten in HTML über `esc()`.
- Kunden-, Objekt- und Auftragsdaten sind in der Übersicht **nur lesbar**.
- Buchungen: `auftrag` = Auftrag des Vorgangs (leer bei IBN ohne Auftrag), `vorgang` = Kennung des Einsatzes/der Prüfung; Buchungen am Auftrag selbst haben kein `vorgang`.
- Termine: neue optionale Felder `auftrag`, `vorgang`; bestehende Termine bleiben gültig.
- Keine Übersicht für Notizen.
- Basis-Testlauf bleibt grün: `node tests/*_test.mjs`, `python3 tests/server_test.py`, `tests/sicherheit_test.py`, `tests/server_test_v16.py`, alle `tests/browser_*.py`.

## Review Focus
1. Einsatz/IBN von vor 1.8.0 mit Text in „Arbeitszeit“/„Material“: Werte bleiben im Bericht und Protokoll sichtbar (Task 6).
2. Abgeschlossener Einsatz bzw. abgeschlossene IBN: Stunden/Material/Termine nur lesbar, keine Erfassen-Knöpfe (Task 6, 7).
3. Vorgang an einem internen Auftrag (Nummer `I-…`): Buchungen sammeln sich im internen Auftrag; die Auftragsseite zeigt sie mit Spalte „Vorgang“ (Task 5).
4. Kunde ohne Ansprechpartner/Anschrift, Objekt ohne Kunde: Übersicht zeigt „–“ statt Fehler (Task 3).
5. Eine Buchung zählt im Auftrag genau einmal, auch wenn sie am Vorgang erfasst wurde (Task 1, Task 5).

---

### Task 1: Buchungen am Vorgang und Stundenübersicht

**Files:**
- Modify: `web/js/buchung.js`
- Test: `tests/buchung_test.mjs`

**Interfaces:**
- Produces: `stundenUebersicht(b: Buchung[]) -> { tage: string[], zeilen: [{ techniker, je: {datum: std}, summe }], gesamt }`; `buchungenFuer(b: Buchung[], { auftrag?, vorgang? }) -> Buchung[]` (mit `vorgang` nur dessen Buchungen, sonst alle des Auftrags einschließlich Vorgänge, ohne doppelte Kennungen).

- [ ] **Step 1: Test schreiben** (in `tests/buchung_test.mjs` anhängen)

```js
const U = B.stundenUebersicht([{ typ: 'stunde', datum: '2026-12-09', techniker: 'Tom', std: 4 }, { typ: 'stunde', datum: '2026-12-08', techniker: 'Tom', std: 7.5 }, { typ: 'stunde', datum: '2026-12-08', techniker: 'Ada', std: 2 }, { typ: 'lieferung', datum: '2026-12-08', menge: 3 }]);
t(JSON.stringify(U.tage) === '["2026-12-08","2026-12-09"]' && U.zeilen.map(z => z.techniker).join() === 'Ada,Tom', 'Tage sortiert, Techniker sortiert');
t(U.zeilen[1].je['2026-12-08'] === 7.5 && U.zeilen[1].summe === 11.5 && U.gesamt === 13.5, 'Summen je Techniker und gesamt');
const BB = [{ id: 1, auftrag: 'au1' }, { id: 2, auftrag: 'au1', vorgang: 'e1' }, { id: 3, auftrag: 'au2', vorgang: 'e2' }, { id: 2, auftrag: 'au1', vorgang: 'e1' }];
t(B.buchungenFuer(BB, { auftrag: 'au1' }).map(x => x.id).join() === '1,2', 'Auftrag: eigene und Vorgangsbuchungen, je Kennung einmal');
t(B.buchungenFuer(BB, { vorgang: 'e1' }).map(x => x.id).join() === '2', 'Vorgang: nur dessen Buchungen');
```

- [ ] **Step 2: Lauf, schlägt fehl** – Run: `node tests/buchung_test.mjs` · Expected: `TypeError: B.stundenUebersicht is not a function`
- [ ] **Step 3: `stundenUebersicht` und `buchungenFuer` in `web/js/buchung.js` umsetzen** (Zahlen auf drei Nachkommastellen runden wie in `aufmass.js`).
- [ ] **Step 4: Lauf, besteht** – Run: `node tests/buchung_test.mjs` · Expected: `0 fehlgeschlagen`
- [ ] **Step 5: Commit** `feat(vorgang): Stundenübersicht und Buchungen je Vorgang`

### Task 2: Termine zu Auftrag und Vorgang

**Files:**
- Create: `web/js/termine.js` (rein)
- Test: `tests/termine_test.mjs`

**Interfaces:**
- Produces: `termineFuer(T: Termin[], { auftrag?, vorgang?, anlagen?: string[], heute: string }) -> { kommend: Termin[], vergangen: Termin[] }` – Termin gehört dazu, wenn `t.vorgang === vorgang` oder `t.auftrag === auftrag` oder (`anlagen` enthält `t.anlage`, `!t.erledigt`, `t.datum >= heute`); kommend = nicht erledigt und Datum ≥ heute (oder nur Jahr/Quartal), aufsteigend; vergangen = Rest, absteigend. `terminFelder({ datum, zeit, art, techniker, notiz }, { anlage, auftrag, vorgang }) -> Feldobjekt` mit `jahr`, `quartal` aus dem Datum.

- [ ] **Step 1: Test schreiben** `tests/termine_test.mjs` mit:

```js
const T = [{ id: 'a', anlage: 'a1', datum: '2026-12-20' }, { id: 'b', anlage: 'a9', auftrag: 'au1', datum: '2026-12-01', erledigt: true }, { id: 'c', anlage: 'a9', datum: '2026-12-21' }, { id: 'd', anlage: 'a2', vorgang: 'e1', datum: '2026-12-15' }, { id: 'e', anlage: 'a1', datum: '2026-11-01' }];
let r = M.termineFuer(T, { auftrag: 'au1', anlagen: ['a1', 'a2'], heute: '2026-12-10' });
t(r.kommend.map(x => x.id).join() === 'a' && r.vergangen.map(x => x.id).join() === 'b', 'Auftrag: Termine der Anlagen (kommend, offen) und mit Auftrag; fremde Anlage nicht');
r = M.termineFuer(T, { vorgang: 'e1', auftrag: 'au1', anlagen: [], heute: '2026-12-10' });
t(r.kommend.map(x => x.id).join() === 'd' && r.vergangen.map(x => x.id).join() === 'b', 'Vorgang: eigene und Auftragstermine');
const f = M.terminFelder({ datum: '2026-12-20', art: 'Montage', techniker: 'Tom' }, { anlage: 'a1', auftrag: 'au1', vorgang: 'e1' });
t(f.jahr === 2026 && f.quartal === 4 && f.auftrag === 'au1' && f.vorgang === 'e1' && f.erledigt === false, 'terminFelder');
```

- [ ] **Step 2: Lauf, schlägt fehl** – Run: `node tests/termine_test.mjs` · Expected: Modul fehlt
- [ ] **Step 3: `web/js/termine.js` mit den beiden Funktionen anlegen**
- [ ] **Step 4: Lauf, besteht** – Expected: `0 fehlgeschlagen`
- [ ] **Step 5: Commit** `feat(vorgang): Termine zu Auftrag und Vorgang`

### Task 3: Daten-Übersicht (Kopf)

**Files:**
- Create: `web/js/vorgangkopf.js` (rein)
- Test: `tests/vorgangkopf_test.mjs`

**Interfaces:**
- Produces: `kopfAus({ kunde?, objekt?, anlagen: Anlage[], auftrag?, vorgang?: { art, titel, datum, techniker, status } }) -> { kunde: {name, nr, anschrift}, objekt: {name, anschrift}, anlagen: [{id, titel}], ansprechpartner: [{name, quelle: 'Auftrag'|'Kunde'|'Objekt', daten: [{art, wert}], position}], datum, nummer, titel, techniker, status, zone }`; `kopfHtml(k, { esc, de, telLink }) -> string` (Platzhalter „–“ für leere Werte, E-Mail als `mailto:`, Telefon über `telLink`).
- `anlagen[].titel` = `[a.bez || a.name, a.anr].filter(Boolean).join(' · ')`; Fahrzone: `auftrag.zone || kunde.fz || ''`; Ansprechpartner aus dem Auftrag ist ein Freitext → `{ name: auftrag.ansprechpartner, quelle: 'Auftrag', daten: [] }`, dann `kunde.kontakte`, dann `objekt.kontakte` (gleicher Name nur einmal).

- [ ] **Step 1: Test schreiben** – Fälle: voller Datensatz (Kunde mit Nr./Anschrift, Objekt, zwei Anlagen, Auftrag mit Ansprechpartner „Herr Meier“, Kunde mit Kontakt „Frau Kurz“ Telefon, Objekt mit Kontakt „Frau Kurz“ → einmal) ergibt drei bzw. zwei Ansprechpartner in der Reihenfolge Auftrag, Kunde; `kopfHtml` enthält `href="tel:` und `mailto:`, `kopfHtml` maskiert `<b>` im Kundennamen; leerer Kontext (`{ anlagen: [] }`) ergibt keine Ausnahme und `kopfHtml` enthält „–“ für Kunde.
- [ ] **Step 2: Lauf, schlägt fehl** – Run: `node tests/vorgangkopf_test.mjs`
- [ ] **Step 3: `kopfAus`, `kopfHtml` umsetzen**
- [ ] **Step 4: Lauf, besteht**
- [ ] **Step 5: Commit** `feat(vorgang): Daten-Übersicht nur lesen`

### Task 4: Oberflächen-Bausteine

**Files:**
- Create: `web/js/vorgangui.js`
- Modify: `web/js/auftragsbuch.js` (Stunden-, Material-, Lieferschein-, Aufmaß-, Nachweis-Blöcke und Aktionen `buStunde`, `buLieferung`, `lsNeu`, `buNachweis`, `buWeg`, `auGezaehlt`, `auZone`, `auFahrt` hierher verschieben und auf den Kontext umstellen)
- Notiz-UI aus `ibn.js` (`notizenBlock`, `noNeu`, `noErledigt`, `noWeg`) hierher verschieben, mit `art` des Datensatzes im Kontext
- Modify: `web/app.css` (Matrix der Stundenübersicht, Reiter am Handy oben)

**Interfaces:**
- Consumes: Task 1 (`stundenUebersicht`, `buchungenFuer`), Task 2 (`termineFuer`, `terminFelder`), Task 3 (`kopfAus`, `kopfHtml`), `aufmassZeilen` (1.7.0).
- Produces (alle in `vorgangui.js`):
  - `kontextVon(art: 'auftrag'|'einsatz'|'pruefung', id) -> { art, id, rec, auftrag, vorgang, anlagen, kunde, objekt, ed }` (`vorgang` = id bei Einsatz/Prüfung; `ed` = `F.darf(1)` und nicht abgeschlossen).
  - `reiterLeiste(basis: string, L: [schluessel, name][], aktiv) -> html` (gleiches Markup wie das Seitenmenü der IBN).
  - `uebersichtReiter(el, k)`, `termineReiter(el, k)`, `stundenReiter(el, k)`, `materialReiter(el, k)`, `notizenReiter(el, k)`, `nachweisReiter(el, k)` – jeweils `el.innerHTML` setzen; Erfassen-Knöpfe nur bei `k.ed`.
  - Neue Buchungen: `{ ...zeile, auftrag: k.auftrag?.id || '', vorgang: k.vorgang || undefined, anlage }`; Liste über `buchungenFuer(liste('buchung'), k.vorgang ? { vorgang } : { auftrag })`; auf dem Auftrag zusätzlich Spalte „Vorgang“ (Link auf den Vorgang).
  - Stunden-Reiter: Erfassen-Liste oben, darunter Übersicht Techniker × Tag (`#vg-stundenmatrix`). Material-Reiter: Liste, Lieferscheine, darunter Aufmaß (`#au-aufmassliste`) über genau die Buchungen des Kontexts (am Vorgang nur dessen Buchungen, Positionen aus dem Auftrag). Termine-Reiter: „＋ Termin“ mit `terminFelder`, Liste kommend/vergangen (`#vg-termine`), Haken „erledigt“.
- Bestehende Kennungen der Browsertests 1.7.0 bleiben (`#au-stunden`, `#au-material`, `#au-aufmassliste`, `#au-nachweis`, `data-a="buStunde"` usw.).

- [ ] **Step 1: `tests/browser_auftragsbuch.py` auf Reiter umstellen** (vor jedem Abschnitt `pg.click('[data-reiter="stunden"]')` bzw. `material`, `nachweis`) und Prüfungen ergänzen: `#vg-stundenmatrix` zeigt „7,5“ in der Zeile „Tom Tech“ und eine Gesamtsumme.
- [ ] **Step 2: Lauf, schlägt fehl** – Run: `python3 tests/browser_auftragsbuch.py` · Expected: Timeout bei `[data-reiter="stunden"]`
- [ ] **Step 3: `vorgangui.js` anlegen, Blöcke aus `auftragsbuch.js` verschieben** (Task 5 schaltet die Auftragsseite um; bis dahin ruft `auftragsbuch.js` die Bausteine auf).
- [ ] **Step 4:** zusammen mit Task 5 grün (siehe dort).

### Task 5: Auftragsseite mit Reitern

**Files:**
- Modify: `web/js/auftragsbuch.js` (`auftragAnsicht(el, id, unter)`), `web/js/app.js` (`auftragAnsicht(el, id, unter)` übergeben)
- Test: `tests/browser_auftrag_vorgaenge.py`, `tests/browser_auftragsbuch.py`

**Interfaces:**
- Consumes: Task 4.
- Reiter: `uebersicht` (Kopf + Kennzahlen + Anlagen + Verknüpft + nächste 3 Termine), `termine`, `stunden`, `material`, `notizen` (Felder `no_<id>` am Auftrag), `nachweis`. Standard ohne `unter`: `uebersicht`. Kennungen `#au-anlagen`, `#au-verknuepft`, `data-a="auVorgang"` bleiben im Reiter Übersicht.

- [ ] **Step 1: Test ergänzen** in `tests/browser_auftrag_vorgaenge.py`: Übersicht zeigt „Musterbau GmbH“, „Werkweg 5“, Auftragsdatum „08.12.2026“ und den Ansprechpartner des Auftrags; kein Eingabefeld im Kopf (`#vg-kopf input` zählt 0); Buchung am Einsatz `eu1` (über `speichere('buchung', …, { auftrag: 'au1', vorgang: 'eu1', typ: 'stunde', … })`) erscheint im Auftrag unter Stunden mit Vorgang „Unterweisung“ genau einmal.
- [ ] **Step 2: Lauf, schlägt fehl** – Run: `python3 tests/browser_auftrag_vorgaenge.py`
- [ ] **Step 3: `auftragAnsicht` auf `reiterLeiste` + Reiter-Bausteine umbauen**
- [ ] **Step 4: Lauf, besteht** – Run: `python3 tests/browser_auftrag_vorgaenge.py && python3 tests/browser_auftragsbuch.py` · Expected: `0 Fehler`
- [ ] **Step 5: Commit** `feat(vorgang): Auftragsseite mit Reitern und Übersicht`

### Task 6: Einsatz mit Reitern

**Files:**
- Modify: `web/js/einsatz.js` (`einsatzAnsicht(el, id, unter)`), `web/js/app.js`, `web/js/protokoll.js` (`einsatzHtml`: Stunden- und Materialtabelle aus den Buchungen des Einsatzes; alte Felder `zeit`, `material` weiter ausgeben, wenn gefüllt)
- Create: `tests/browser_einsatz_reiter.py`

**Interfaces:**
- Consumes: Task 4.
- Reiter: `uebersicht`, `bericht` (bisheriges Formular ohne die Felder `zeit` und `material`; sind sie gefüllt, als Text „bisherige Angabe“ anzeigen), `termine`, `stunden`, `material`, `notizen`. Standard: `uebersicht`; abgeschlossener Einsatz: Übersicht + Protokoll im Reiter `bericht`, Erfassen-Knöpfe ausgeblendet.
- Kennungen für bestehende Tests (`#esf`, `#esfolge`, `data-a="esSign"`, `esAbschluss`) liegen im Reiter `bericht`; `tests/browser_v14.py`, `tests/browser_weitere.py` klicken vorher `[data-reiter="bericht"]`.

- [ ] **Step 1: `tests/browser_einsatz_reiter.py` schreiben** (Gerüst `tests/ibn_helfer.py`): Einsatz an Auftrag au1 → Übersicht ohne Eingabefelder mit Kunde/Objekt; Reiter Stunden „＋ Stunden“ → Buchung mit `vorgang` = Einsatz und `auftrag` = au1; Reiter Material Lieferung p1; Auftragsseite zählt beides; Einsatz mit altem `zeit: '3'` und `material: 'Melder'` zeigt beides im Bericht und Protokoll; nach Abschluss keine `data-a="buStunde"`.
- [ ] **Step 2: Lauf, schlägt fehl**
- [ ] **Step 3: `einsatzAnsicht` umbauen, `einsatzHtml` ergänzen, ältere Browsertests anpassen**
- [ ] **Step 4: Lauf, besteht** – Run: `python3 tests/browser_einsatz_reiter.py && python3 tests/mit_server.py tests/browser_v14.py && python3 tests/mit_server.py tests/browser_weitere.py`
- [ ] **Step 5: Commit** `feat(vorgang): Einsatz mit Reitern, Stunden und Material am Vorgang`

### Task 7: Inbetriebnahme/Meldertausch – Übersicht, Termine, Stunden, Material

**Files:**
- Modify: `web/js/ibn.js` (`UEBERSICHT` um Kopf und Termine vorn ergänzen; `ZUSATZ` um `stunden`, `material`, `termine`; Notiz-Block nutzt `vorgangui.notizenReiter`-Baustein), `web/js/protokoll.js` (`ibnHtml`: Stunden/Material der Prüfung, wenn vorhanden)
- Test: `tests/browser_ibn_arbeitsplatz.py`

**Interfaces:**
- Consumes: Task 4 (`kontextVon('pruefung', pid)`).
- Reiterreihenfolge: Übersicht · Termine · Pläne · Anlage · Prüfung · Prüfpunkte · Schallmessung · Dokumentation · Stunden · Material · Bericht (Meldertausch: Übersicht · Termine · Anlage · Prüfung · Stunden · Material · Bericht). Abgeschlossene IBN: wie bisher Protokoll.

- [ ] **Step 1: Test ergänzen**: Übersicht zeigt `#vg-kopf` mit „Musterbau GmbH“; Reiter Stunden „＋ Stunden“ speichert `vorgang` = pid, `auftrag` = '' (IBN ohne Auftrag); Protokoll nach Abschluss enthält „Stunden“.
- [ ] **Step 2: Lauf, schlägt fehl** – Run: `python3 tests/browser_ibn_arbeitsplatz.py`
- [ ] **Step 3: umsetzen**
- [ ] **Step 4: Lauf, besteht** – zusätzlich `python3 tests/browser_meldertausch.py` (erwartete Reiterliste anpassen)
- [ ] **Step 5: Commit** `feat(vorgang): IBN mit Daten-Übersicht, Terminen, Stunden und Material`

### Task 8: Version 1.8.0 und Abschluss

**Files:** `server.py`, `web/sw.js` (STAND `servicebuch-1.8.0`, neue Dateien `termine.js`, `vorgangkopf.js`, `vorgangui.js`), `web/js/einstellungen.js` (Über: „Neu in 1.8.0“), `LIES MICH.txt`, Ordner Claude `Änderungen ab 1.5.1.md`

- [ ] **Step 1:** Version und Texte setzen
- [ ] **Step 2:** kompletter Basis-Testlauf (Global Constraints) · Expected: alle grün
- [ ] **Step 3: Commit** `1.8.0: Oberfläche der Vorgänge`
