# Oberfläche der Vorgänge – Implementierungsplan (Fassung 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Auftrag und alle Verrichtungen (Wartung, Inspektion, IBN, Meldertausch, sieben Einsatzarten) bekommen passende Reiter mit einer Daten-Übersicht (nur lesen), Stunden, Material, Notizen und Dokumenten am Vorgang, gesammelt im Auftrag; Termine nur am Auftrag, dort mit Zweck, Bemerkung und Zuordnung zu Phasen (Vorgängen).

**Architecture:** Reine Logik ohne Imports (`vorgang.js` Reitermatrix, `vorgangkopf.js`, `termine.js`, Erweiterungen in `buchung.js`); Oberflächen-Bausteine in `vorgangui.js` mit einem Kontextobjekt; Auftragsseite, Einsatzseite, IBN und Wartung nutzen dieselben Bausteine. Buchungen bleiben `buchung` (1.7.0) mit neuem Feld `vorgang`; Dokumente liegen in der Dateiablage mit `bezug` `vorgang:<id>` bzw. `auftrag:<id>`.

**Tech Stack:** Vanilla-ES-Module in `web/js`, Python-Server `server.py` (SQLite), node-Tests, Playwright-Browsertests (`tests/ibn_helfer.py`).

**Spec:** `docs/superpowers/specs/2026-12-10-vorgang-oberflaeche-design.md` (Fassung 2)

## Global Constraints
- Version **1.8.0** (`server.py` VERSION, `web/sw.js` STAND + Dateiliste, Einstellungen › Über, `LIES MICH.txt`, Ordner Claude `Änderungen ab 1.5.1.md`).
- Reiter je Vorgang exakt nach Spec Abschnitt 3; **Termine nur am Auftrag**.
- Oberfläche wie `ibn.js` (`seitenmenue`, `karte`, `liste`, `kennzahlen`); Texte deutsch; jedes Einfügen von Daten in HTML über `esc()`.
- Kunden-, Objekt-, Auftrags- und Vorgangsdaten in der Übersicht **nur lesbar**.
- Buchung: `auftrag` = Auftrag des Vorgangs oder `''`; `vorgang` = Kennung des Einsatzes/der Prüfung; Buchungen direkt am Auftrag ohne `vorgang`.
- Termin: Zweck in `art` (Liste `terminzweck`), Bemerkung in `notiz`, neue optionale Felder `auftrag`, `vorgang` (Phase, nur Vorgänge desselben Auftrags), `bis`; bestehende Termine bleiben gültig.
- Dokumente: Kategorie aus `KATEGORIEN` (server.py), Ablage über `dateiAblegen` (Warteschlange, offline-fähig).
- Basis-Testlauf grün: `node tests/*_test.mjs`, `python3 tests/server_test.py`, `tests/sicherheit_test.py`, `tests/server_test_v16.py`, neues `tests/server_test_v18.py`, alle `tests/browser_*.py`.

## Review Focus
1. Einsatz von vor 1.8.0 mit Text in „Arbeitszeit“/„Material“: Werte bleiben im Bericht und Protokoll sichtbar (Task 8).
2. Abgeschlossener Vorgang: Stunden, Material, Notizen, Dokumente nur lesbar, keine Erfassen-/Hochladen-Knöpfe (Task 6, 8–10).
3. Dokumentliste des Auftrags mit Vorgängen an einer Anlage, die der Benutzer nicht sieht: keine fremden Dateien (Task 5, serverseitig).
4. Kunde ohne Ansprechpartner/Anschrift, Vorgang ohne Auftrag, Objekt ohne Kunde: Übersicht zeigt „–“ statt Fehler (Task 3).
5. Termin mit Phase, deren Vorgang gelöscht oder vom Auftrag gelöst wurde: erscheint „ohne Phase“, kein Fehler (Task 2, Task 7).
6. Eine Buchung zählt im Auftrag genau einmal, auch wenn sie am Vorgang erfasst wurde; Abschluss eines Vorgangs setzt nur dessen Buchungen auf nachgewiesen (Task 1, Task 8).

---

### Task 1: Buchungen am Vorgang, Stundenübersicht, Nachweis je Vorgang

**Files:** Modify `web/js/buchung.js` · Test `tests/buchung_test.mjs`

**Interfaces:**
- Produces: `stundenUebersicht(b) -> { tage: string[], zeilen: [{ techniker, je: {datum: std}, summe }], gesamt }`; `buchungenFuer(b, { auftrag?, vorgang? }) -> Buchung[]` (mit `vorgang` nur dessen, sonst alle des Auftrags inkl. Vorgänge, je Kennung einmal); `nachweisVorgang(b, vorgang, nr) -> [{ id, felder }]` (alle offenen Buchungen des Vorgangs → `nachweisSetzen`-Felder).

- [ ] **Step 1: Test anhängen**

```js
const U = B.stundenUebersicht([{ typ: 'stunde', datum: '2026-12-09', techniker: 'Tom', std: 4 }, { typ: 'stunde', datum: '2026-12-08', techniker: 'Tom', std: 7.5 }, { typ: 'stunde', datum: '2026-12-08', techniker: 'Ada', std: 2 }, { typ: 'lieferung', datum: '2026-12-08', menge: 3 }]);
t(JSON.stringify(U.tage) === '["2026-12-08","2026-12-09"]' && U.zeilen.map(z => z.techniker).join() === 'Ada,Tom', 'Tage und Techniker sortiert');
t(U.zeilen[1].je['2026-12-08'] === 7.5 && U.zeilen[1].summe === 11.5 && U.gesamt === 13.5, 'Summen');
const BB = [{ id: 1, auftrag: 'au1' }, { id: 2, auftrag: 'au1', vorgang: 'e1' }, { id: 3, auftrag: 'au2', vorgang: 'e2' }, { id: 2, auftrag: 'au1', vorgang: 'e1' }];
t(B.buchungenFuer(BB, { auftrag: 'au1' }).map(x => x.id).join() === '1,2', 'Auftrag: eigene + Vorgang, je einmal');
t(B.buchungenFuer(BB, { vorgang: 'e1' }).map(x => x.id).join() === '2', 'Vorgang: nur dessen');
const N = B.nachweisVorgang([{ id: 'x', vorgang: 'e1', nachweis: 'offen' }, { id: 'y', vorgang: 'e1', nachweis: 'nachgewiesen' }, { id: 'z', vorgang: 'e2' }], 'e1', 'E-7');
t(N.length === 1 && N[0].id === 'x' && N[0].felder.nachweis === 'nachgewiesen', 'Nachweis nur offene des Vorgangs');
```

- [ ] **Step 2:** `node tests/buchung_test.mjs` · Expected: `TypeError: B.stundenUebersicht is not a function`
- [ ] **Step 3:** Funktionen umsetzen (Rundung auf 3 Stellen wie `aufmass.js`; `nachweisVorgang` nutzt `nachweisSetzen`).
- [ ] **Step 4:** `node tests/buchung_test.mjs` · Expected: `0 fehlgeschlagen`
- [ ] **Step 5: Commit** `feat(vorgang): Stundenübersicht, Buchungen und Nachweis je Vorgang`

### Task 2: Termine zum Auftrag mit Zweck, Bemerkung und Phase

**Files:** Create `web/js/termine.js` (rein) · Test `tests/termine_test.mjs` · Modify `web/js/fach.js` (Liste `terminzweck` in den Standardlisten), `web/js/einstellungen.js` (`LISTEN_NAMEN.terminzweck = 'Terminzwecke'`, darf nicht leer sein), `web/js/app.js` (Termindialog der Anlage: Auswahl aus `listen().terminzweck`, Feld „Bemerkung“, zentrale Terminübersicht mit Auftrag/Phase/Bemerkung)

**Interfaces:**
- Produces:
  - `ZWECKE = ['Wartung', 'Inspektion', 'Inbetriebnahme', 'Instandsetzung', 'Störungseinsatz', 'Montage', 'Lieferung', 'Baubesprechung', 'Begehung', 'Abnahme (Sachverständiger)', 'Unterweisung', 'Übergabe', 'Sonstiges']` (Vorgabe für `listen().terminzweck`; alte Liste ohne `terminzweck` → Vorgabe).
  - `termineFuer(T, { auftrag, anlagen: string[], heute }) -> { kommend, vergangen }` – dazu gehört `t.auftrag === auftrag` oder (`anlagen` enthält `t.anlage`, `!t.auftrag`, `!t.erledigt`, `t.datum >= heute`); kommend = nicht erledigt und Datum ≥ heute oder ohne Datum, aufsteigend nach Datum+Zeit; vergangen = Rest, absteigend.
  - `nachPhase(T, phasen: [{ id, name }]) -> [{ phase: {id, name} | null, termine }]` – Gruppen in Reihenfolge der Phasen, zuletzt „ohne Phase“ (`phase: null`); Termin mit unbekannter `vorgang`-Kennung → „ohne Phase“; leere Gruppen entfallen.
  - `terminFelder({ zweck, datum, zeit, bis, techniker, bemerkung, anlage, vorgang }, { auftrag, phasen: string[] }) -> Feldobjekt` → `{ art: zweck, datum, zeit, bis, techniker, notiz: bemerkung, anlage, auftrag, vorgang, jahr, quartal, erledigt: false }`; wirft bei `vorgang` außerhalb `phasen` und bei `bis` < `zeit`.

- [ ] **Step 1: Test**

```js
const T = [{ id: 'a', anlage: 'a1', datum: '2026-12-20' }, { id: 'b', anlage: 'a9', auftrag: 'au1', datum: '2026-12-01', erledigt: true }, { id: 'c', anlage: 'a9', datum: '2026-12-21' }, { id: 'e', anlage: 'a1', datum: '2026-11-01' }, { id: 'g', anlage: 'a1', auftrag: 'au7', datum: '2026-12-22' }];
const r = M.termineFuer(T, { auftrag: 'au1', anlagen: ['a1', 'a2'], heute: '2026-12-10' });
t(r.kommend.map(x => x.id).join() === 'a' && r.vergangen.map(x => x.id).join() === 'b', 'Auftrag + kommende offene der Anlagen ohne fremden Auftrag');
const G = M.nachPhase([{ id: 1, vorgang: 'e2' }, { id: 2 }, { id: 3, vorgang: 'e1' }, { id: 4, vorgang: 'weg' }], [{ id: 'e1', name: 'Montage' }, { id: 'e2', name: 'Unterweisung' }]);
t(G.map(g => g.phase?.name || '-').join() === 'Montage,Unterweisung,-' && G[2].termine.map(x => x.id).join() === '2,4', 'nach Phase, unbekannte Phase → ohne Phase');
const f = M.terminFelder({ zweck: 'Montage', datum: '2026-12-20', zeit: '08:00', bis: '12:00', techniker: 'Tom', bemerkung: 'Hubsteiger bestellt', anlage: 'a1', vorgang: 'e1' }, { auftrag: 'au1', phasen: ['e1'] });
t(f.art === 'Montage' && f.notiz === 'Hubsteiger bestellt' && f.vorgang === 'e1' && f.auftrag === 'au1' && f.jahr === 2026 && f.quartal === 4 && f.erledigt === false, 'terminFelder');
let w = 0; try { M.terminFelder({ zweck: 'Montage', datum: '2026-12-20', vorgang: 'x' }, { auftrag: 'au1', phasen: ['e1'] }); } catch { w++; }
try { M.terminFelder({ zweck: 'Montage', datum: '2026-12-20', zeit: '12:00', bis: '08:00' }, { auftrag: 'au1', phasen: [] }); } catch { w++; }
t(w === 2, 'fremde Phase und Ende vor Beginn abgelehnt');
t(M.ZWECKE.includes('Wartung') && M.ZWECKE.includes('Baubesprechung'), 'Zwecke');
```

- [ ] **Step 2:** `node tests/termine_test.mjs` · Expected: Modul fehlt
- [ ] **Step 3:** `web/js/termine.js` anlegen; Liste `terminzweck` in `fach.js`/`einstellungen.js`; Termindialog und zentrale Übersicht in `app.js` anpassen
- [ ] **Step 4:** `node tests/termine_test.mjs` · Expected: `0 fehlgeschlagen`; `python3 tests/mit_server.py tests/browser_layout.py` (Einstellungen › Listen zeigt „Terminzwecke“) grün
- [ ] **Step 5: Commit** `feat(vorgang): Termine mit Zweck, Bemerkung und Phase`

### Task 3: Daten-Übersicht (Kopf)

**Files:** Create `web/js/vorgangkopf.js` (rein) · Test `tests/vorgangkopf_test.mjs`

**Interfaces:**
- Produces: `kopfAus({ kunde?, objekt?, anlagen, auftrag?, vorgang?: { art, titel, datum, techniker, status } }) -> { kunde: {name, nr, anschrift}, objekt: {name, anschrift}, anlagen: [{id, titel}], ansprechpartner: [{name, quelle, daten: [{art, wert}], position}], datum, nummer, titel, art, techniker, status, zone }`; `kopfHtml(k, { esc, de, telLink }) -> string` (Element `#vg-kopf`, „–“ für leere Werte, `mailto:`, Telefon über `telLink`).
- `anlagen[].titel` = `[a.bez || a.name, a.anr].filter(Boolean).join(' · ')`; Zone `auftrag?.zone || kunde?.fz || ''`; Ansprechpartner: Auftrag (Freitext `auftrag.ansprechpartner`, `daten: []`), dann `kunde.kontakte`, dann `objekt.kontakte`, gleicher Name einmal. `datum`/`titel`/`techniker`/`status` vom Vorgang, sonst vom Auftrag.

- [ ] **Step 1: Test** – voller Datensatz (Auftrag „Herr Meier“, Kunde-Kontakt „Frau Kurz“ mit Telefon, Objekt-Kontakt „Frau Kurz“) → zwei Ansprechpartner in der Reihenfolge Auftrag, Kunde; HTML enthält `href="tel:` und `mailto:`; `<b>` im Kundennamen maskiert; `kopfAus({ anlagen: [], vorgang: { art: 'Wartung' } })` wirft nicht, HTML enthält „–“ beim Kunden.
- [ ] **Step 2:** `node tests/vorgangkopf_test.mjs` schlägt fehl
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** besteht
- [ ] **Step 5: Commit** `feat(vorgang): Daten-Übersicht nur lesen`

### Task 4: Reitermatrix und Vorgangsregeln

**Files:** Create `web/js/vorgang.js` (rein) · Test `tests/vorgang_test.mjs`

**Interfaces:**
- Produces:
  - `NEU = { uebersicht: 'Übersicht', termine: 'Termine', stunden: 'Stunden', material: 'Material', notizen: 'Notizen', dokumente: 'Dokumente', nachweis: 'Nachweis', bericht: 'Bericht' }`
  - `reiterFuer(typ: 'auftrag'|'einsatz'|'pruefung', rec) -> [schluessel, name][]` für Auftrag und Einsatz (vollständige Liste nach Spec 3); `zusatzPruefung(rec) -> { vorn: [...], hinten: [...] }` für Prüfungen (Wartung/Inspektion: vorn `uebersicht`, hinten `stunden, material, notizen, dokumente` vor `abschluss`; IBN: hinten `stunden, material`; Meldertausch: hinten `stunden, material, dokumente`).
  - `OHNE_MATERIAL = ['unterweisung', 'uebergabe', 'abnahme', 'sv']`
  - `fahrtAn(rec) -> boolean` = `rec.fahrt ?? rec.art === 'stoerung'`
  - `dokBezug(typ, id) -> 'auftrag:<id>' | 'vorgang:<id>'`
  - `istOffen(typ, rec) -> boolean` (Auftrag: Status nicht im letzten Auftragsstatus „abgeschlossen/erledigt“ laut `listen().auftragstatus` – als Parameter `abgeschlossen: string[]`; Einsatz: `status !== 'abgeschlossen'`; Prüfung: `status === 'laufend'`).

- [ ] **Step 1: Test**

```js
const k = l => l.map(x => x[0]).join();
t(k(V.reiterFuer('auftrag', {})) === 'uebersicht,termine,stunden,material,notizen,dokumente,nachweis', 'Auftrag');
t(k(V.reiterFuer('einsatz', { art: 'stoerung' })) === 'uebersicht,bericht,stunden,material,notizen,dokumente', 'Störung');
t(k(V.reiterFuer('einsatz', { art: 'unterweisung' })) === 'uebersicht,bericht,stunden,notizen,dokumente', 'Unterweisung ohne Material');
t(!k(V.reiterFuer('einsatz', { art: 'errichtung' })).includes('termine'), 'keine Termine am Vorgang');
const w = V.zusatzPruefung({ art: 'Wartung' });
t(k(w.vorn) === 'uebersicht' && k(w.hinten) === 'stunden,material,notizen,dokumente', 'Wartung');
t(k(V.zusatzPruefung({ art: 'Inbetriebnahme' }).hinten) === 'stunden,material' && k(V.zusatzPruefung({ art: 'Meldertausch' }).hinten) === 'stunden,material,dokumente', 'IBN/Meldertausch');
t(V.fahrtAn({ art: 'stoerung' }) && !V.fahrtAn({ art: 'stoerung', fahrt: false }) && V.fahrtAn({ art: 'errichtung', fahrt: true }) && !V.fahrtAn({ art: 'Wartung' }), 'Fahrzeit/km');
t(V.dokBezug('auftrag', 'au1') === 'auftrag:au1' && V.dokBezug('einsatz', 'e1') === 'vorgang:e1', 'Bezug');
```

- [ ] **Step 2:** `node tests/vorgang_test.mjs` schlägt fehl
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** besteht
- [ ] **Step 5: Commit** `feat(vorgang): Reitermatrix je Vorgang`

### Task 5: Server – Dokumente mehrerer Bezüge

**Files:** Modify `server.py` (`dateien`, GET ohne `fid`) · Create `tests/server_test_v18.py` (Gerüst wie `server_test_v16.py`) · Modify `.github/workflows/android.yml` (Testzeile)

**Interfaces:**
- Produces: `GET /api/dateien?bezuege=a,b,…` (höchstens 100 Bezüge, je ≤ 120 Zeichen) → `{ liste, kategorien }` aller nicht gelöschten Dateien dieser Bezüge, gefiltert wie `bezug` (nur sichtbare Anlagen bzw. `allgemein`).

- [ ] **Step 1: Test** `server_test_v18.py`: Datei mit `bezug=vorgang:e1` an Anlage A, mit `bezug=vorgang:e2` an Anlage B; Techniker sieht nur A → `bezuege=vorgang:e1,vorgang:e2` liefert genau die Datei an A; Admin beide; 101 Bezüge → 400.
- [ ] **Step 2:** `python3 tests/server_test_v18.py` schlägt fehl
- [ ] **Step 3:** `bezuege` in `dateien` umsetzen (`WHERE bezug IN (…) AND weg=0`, Platzhalter, Filter `V`)
- [ ] **Step 4:** `python3 tests/server_test_v18.py && python3 tests/sicherheit_test.py` · Expected: alles bestanden
- [ ] **Step 5: Commit** `feat(vorgang): Dateiliste über mehrere Bezüge`

### Task 6: Oberflächen-Bausteine

**Files:** Create `web/js/vorgangui.js` · Modify `web/js/auftragsbuch.js` (Blöcke Stunden, Material, Lieferscheine, Aufmaß, Nachweis und Aktionen `buStunde`, `buLieferung`, `lsNeu`, `buNachweis`, `buWeg`, `auGezaehlt`, `auZone`, `auFahrt` hierher, auf Kontext umgestellt) · Notiz-UI aus `ibn.js` (`notizenBlock`, `noNeu`, `noErledigt`, `noWeg`) hierher, Datensatzart aus dem Kontext · Modify `web/app.css` (Stundenmatrix, Reiter am Handy oben)

**Interfaces:**
- Consumes: Task 1–4, `aufmassZeilen` (1.7.0), `dateiAblegen`, `api`.
- Produces (in `vorgangui.js`):
  - `kontextVon(typ, id) -> { typ, id, rec, auftrag, vorgang, anlagen, kunde, objekt, ed, fahrt }` (`vorgang` = id außer beim Auftrag; `ed` = `F.darf(1)` und `istOffen`; `fahrt` = `fahrtAn(rec)` bzw. Auftragsschalter).
  - `reiterLeiste(basis, L, aktiv) -> html` (Markup wie Seitenmenü der IBN, `data-reiter="<schluessel>"`).
  - `uebersichtReiter(el, k)`, `termineReiter(el, k)`, `stundenReiter(el, k)`, `materialReiter(el, k)`, `notizenReiter(el, k)`, `dokumenteReiter(el, k)`, `nachweisReiter(el, k)`; Erfassen-/Hochladen-Knöpfe nur bei `k.ed`.
  - Neue Buchung `{ ...zeile, auftrag: k.auftrag?.id || '', ...(k.vorgang ? { vorgang: k.vorgang } : {}) }`; Liste `buchungenFuer(liste('buchung'), k.vorgang ? { vorgang } : { auftrag })`; am Auftrag Spalte „Vorgang“ (Link).
  - Stunden: Erfassen-Liste, Schalter „Fahrzeit und Kilometer erfassen“ (Vorgang: Feld `fahrt`), darunter `#vg-stundenmatrix`. Material: Lieferungen, Lieferscheine, Aufmaß `#au-aufmassliste` über die Buchungen des Kontexts. Dokumente: `#vg-dokumente` – Hochladen mit Kategorie (`data-a="vgDokNeu"`), Liste aus `dateien?bezug=` (Vorgang) bzw. `dateien?bezuege=` (Auftrag: eigener + alle verknüpften Vorgänge), Warteschlangen-Einträge mit „wird hochgeladen“, Öffnen über `dateien/<id>`, Entfernen nur bei `k.ed`. Termine (nur Auftrag): Dialog „＋ Termin“ mit Zweck (`listen().terminzweck`), Datum, Uhrzeit von–bis, Techniker, Anlage (Anlagen des Auftrags), Phase (verknüpfte Vorgänge + „ohne Phase“), Bemerkung; `terminFelder`; Liste `#vg-termine` umschaltbar „nach Datum“ (kommend/vergangen) / „nach Phase“ (`nachPhase`), Spalten Datum · Zeit · Zweck · Phase · Techniker · Bemerkung · erledigt; Termin antippen → bearbeiten (Phase änderbar). Vorgangs-Übersicht: Karte `#vg-phasentermine` mit den Terminen, deren `vorgang` = Kontext-id, nur lesend, Link „im Auftrag bearbeiten“.
- Kennungen der Browsertests 1.7.0 bleiben (`#au-stunden`, `#au-material`, `#au-aufmassliste`, `#au-nachweis`, `data-a="buStunde"` …).

- [ ] **Step 1:** `tests/browser_auftragsbuch.py` auf Reiter umstellen (`pg.click('[data-reiter="stunden"]')` usw.) und prüfen: `#vg-stundenmatrix` zeigt „7,5“ in der Zeile „Tom Tech“ und eine Gesamtsumme.
- [ ] **Step 2:** `python3 tests/browser_auftragsbuch.py` · Expected: Timeout bei `[data-reiter="stunden"]`
- [ ] **Step 3:** `vorgangui.js` anlegen, Blöcke verschieben
- [ ] **Step 4:** grün zusammen mit Task 7

### Task 7: Auftragsseite mit Reitern

**Files:** Modify `web/js/auftragsbuch.js` (`auftragAnsicht(el, id, unter)`, `auVorgang`: Arten um Wartung und Inspektion ergänzt), `web/js/app.js` (Route mit `unter`) · Test `tests/browser_auftrag_vorgaenge.py`, `tests/browser_auftragsbuch.py`

**Interfaces:**
- Consumes: Task 6; `pruefungStarten(aid, art, { auftrag })` (Task 10).
- Reiter `reiterFuer('auftrag')`; Standard `uebersicht` (Kopf, Kennzahlen, `#au-anlagen`, `#au-verknuepft` mit `data-a="auVorgang"`, nächste 3 Termine). Notizen als `no_<id>` am Auftrag.

- [ ] **Step 1: Test ergänzen**: Übersicht zeigt „Musterbau GmbH“, „Werkweg 5“, „08.12.2026“, Ansprechpartner des Auftrags; `#vg-kopf input` zählt 0; Buchung am Einsatz `eu1` (`speichere('buchung', …, { auftrag: 'au1', vorgang: 'eu1', typ: 'stunde', … })`) erscheint im Reiter Stunden mit Vorgang „Unterweisung“ genau einmal; Reiter Termine: „＋ Termin“ mit Zweck „Montage“, Phase „Unterweisung“ (eu1) und Bemerkung speichert `auftrag: 'au1'`, `vorgang: 'eu1'`, `notiz`; Ansicht „nach Phase“ zeigt ihn unter „Unterweisung“; Phase auf „ohne Phase“ ändern entfernt `vorgang`; Übersicht des Einsatzes eu1 zeigt den Termin in `#vg-phasentermine` ohne Eingabefelder; Reiter Dokumente zeigt eine Datei mit `bezug: 'vorgang:eu1'` mit Spalte Vorgang.
- [ ] **Step 2:** `python3 tests/browser_auftrag_vorgaenge.py` schlägt fehl
- [ ] **Step 3:** umbauen
- [ ] **Step 4:** `python3 tests/browser_auftrag_vorgaenge.py && python3 tests/browser_auftragsbuch.py` · Expected: `0 Fehler`
- [ ] **Step 5: Commit** `feat(vorgang): Auftragsseite mit Reitern, Terminen und Dokumenten`

### Task 8: Einsatz mit Reitern

**Files:** Modify `web/js/einsatz.js` (`einsatzAnsicht(el, id, unter)`; `einsatzNeu`: Schalter „Fahrzeit und Kilometer erfassen“, Vorgabe `art === 'stoerung'`, Feld `fahrt`; Abschluss: `nachweisVorgang` + offene To-dos als Rückfrage), `web/js/app.js`, `web/js/protokoll.js` (`einsatzHtml`: Stunden-/Materialtabelle aus den Buchungen des Einsatzes, Notizen „fürs Protokoll“ in den Bemerkungen, alte `zeit`/`material` weiter ausgeben, wenn gefüllt) · Create `tests/browser_einsatz_reiter.py` · Modify `tests/browser_v14.py`, `tests/browser_weitere.py` (vorher `[data-reiter="bericht"]` klicken)

**Interfaces:**
- Consumes: Task 4 (`reiterFuer('einsatz', e)`), Task 6, Task 1 (`nachweisVorgang`).
- Reiter `bericht` = bisheriges Formular ohne Felder `zeit`, `material` (gefüllt → Text „bisherige Angabe“); `#esf`, `#esfolge`, `esSign`, `esAbschluss` liegen dort. Abgeschlossen: Protokoll im Reiter `bericht`, alle Reiter nur lesend.

- [ ] **Step 1: Test** `browser_einsatz_reiter.py`: Störungseinsatz an au1 → Übersicht ohne Eingabefelder mit Kunde/Objekt; Reiter Stunden zeigt Spalten Fahrzeit/km; Buchung trägt `vorgang` = Einsatz, `auftrag` = au1; Unterweisung hat keinen Reiter Material und keinen Reiter Termine; Übersicht zeigt einen im Auftrag zugeordneten Termin in `#vg-phasentermine`; Dokument hochladen → Warteschlange mit `bezug: 'vorgang:<id>'`; Einsatz mit altem `zeit: '3'`, `material: 'Melder'` zeigt beides im Bericht und Protokoll; Notiz „fürs Protokoll“ steht im Protokoll; nach Abschluss Buchung `nachweis: 'nachgewiesen'` und kein `data-a="buStunde"`.
- [ ] **Step 2:** schlägt fehl
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** `python3 tests/browser_einsatz_reiter.py && python3 tests/mit_server.py tests/browser_v14.py && python3 tests/mit_server.py tests/browser_weitere.py` · Expected: grün
- [ ] **Step 5: Commit** `feat(vorgang): Einsatz mit Reitern je Art, Fahrzeit, Dokumente`

### Task 9: Inbetriebnahme/Meldertausch

**Files:** Modify `web/js/ibn.js` (`UEBERSICHT` mit `#vg-kopf` vorn; `ZUSATZ_HINTEN` um `zusatzPruefung(p).hinten` vor Bericht; Reiter Dokumentation hängt `dokumenteReiter` an; Meldertausch-Reiter Dokumente; Notizen über `vorgangui`; Abschluss: `nachweisVorgang` zusätzlich zu `nachweiseAusBericht`), `web/js/protokoll.js` (`ibnHtml`: Stunden/Material der Prüfung) · Test `tests/browser_ibn_arbeitsplatz.py`, `tests/browser_meldertausch.py`

**Interfaces:**
- Consumes: Task 4, Task 6 (`kontextVon('pruefung', pid)`).
- Reihenfolge IBN: Übersicht · Pläne · Anlage · Prüfung · Prüfpunkte · Schallmessung · Dokumentation · Stunden · Material · Bericht; Meldertausch: Übersicht · Anlage · Prüfung · Stunden · Material · Dokumente · Bericht.

- [ ] **Step 1: Test ergänzen**: `#vg-kopf` mit „Musterbau GmbH“; kein Reiter Termine; Reiter Stunden speichert `vorgang` = pid, `auftrag` = ''; Reiter Dokumentation enthält `#vg-dokumente`; Protokoll nach Abschluss enthält „Stunden“; Meldertausch-Reiterliste wie oben.
- [ ] **Step 2:** schlägt fehl
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** `python3 tests/browser_ibn_arbeitsplatz.py && python3 tests/browser_meldertausch.py` · Expected: grün
- [ ] **Step 5: Commit** `feat(vorgang): IBN und Meldertausch mit Übersicht, Stunden, Material, Dokumenten`

### Task 10: Wartung/Inspektion

**Files:** Modify `web/js/pruefung.js` (`schritte(p, a)`: `zusatzPruefung(p).vorn` an den Anfang, `.hinten` vor `abschluss`; `pruefungAnsicht` rendert neue Schritte über `vorgangui`; `pruefungStarten(aid, art, { auftrag } = {})` setzt `auftrag`; Abschluss: To-do-Rückfrage, `nachweisVorgang`), `web/js/protokoll.js` (Prüfprotokoll: Notizen „fürs Protokoll“ in die Bemerkungen; Stunden/Material, wenn vorhanden) · Create `tests/browser_wartung_reiter.py`

**Interfaces:**
- Consumes: Task 4, Task 6.
- `standText` liefert für die neuen Schritte `''` (zählen nicht als offen); Weiter/Zurück laufen über die erweiterte Liste; der Standardschritt beim Öffnen ist `uebersicht`.

- [ ] **Step 1: Test** `browser_wartung_reiter.py`: neue Wartung öffnet mit Schritt „1. Übersicht“ und `#vg-kopf`; Schritte enden mit Stunden · Material · Notizen · Dokumente · Abschluss; Stunden-Buchung trägt `vorgang` = pid, `auftrag` = ''; Wartung über „＋ Vorgang“ im Auftrag au1 trägt `auftrag: 'au1'` und erscheint dort unter Verknüpft; Notiz „fürs Protokoll“ steht im Prüfprotokoll; `tests/browser_v14.py` und vorhandene Wartungstests bleiben grün (Schrittnummern ggf. anpassen).
- [ ] **Step 2:** schlägt fehl
- [ ] **Step 3:** umsetzen
- [ ] **Step 4:** `python3 tests/browser_wartung_reiter.py` und alle `tests/browser_*.py` · Expected: grün
- [ ] **Step 5: Commit** `feat(vorgang): Wartung und Inspektion mit Übersicht, Stunden, Material, Notizen, Dokumenten`

### Task 11: Version 1.8.0 und Abschluss

**Files:** `server.py`, `web/sw.js` (STAND `servicebuch-1.8.0`, Dateien `vorgang.js`, `termine.js`, `vorgangkopf.js`, `vorgangui.js`), `web/js/einstellungen.js` (Über: „Neu in 1.8.0“), `LIES MICH.txt`, `.github/workflows/android.yml`, Ordner Claude `Änderungen ab 1.5.1.md`

- [ ] **Step 1:** Version und Texte setzen
- [ ] **Step 2:** kompletter Basis-Testlauf (Global Constraints) · Expected: alle grün
- [ ] **Step 3: Commit** `1.8.0: Oberfläche der Vorgänge`
