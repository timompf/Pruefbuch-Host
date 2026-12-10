# Ausbau von Aufträgen und Inbetriebnahme – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Inbetriebnahme wird ein Arbeitsplatz mit Entwurf, Notizen, Plänen, Messungen und Dokumentation; Aufträge bekommen mehrere Anlagen, Stunden, Material, Lieferscheine und Aufmaß.

**Architecture:** Neue Fachlogik steht in **reinen Modulen ohne Imports** (`web/js/entwurf.js`, `reihenfolge.js`, …), die `node` direkt testet. Die Oberfläche (`ibn.js`, `anlage.js`, …) ruft sie nur auf. Daten bleiben im Offline-first-Speicher (`speichere`/`liste`/`hol`) und werden wie `m_<mg>` in **feinen Einzelfeldern oder eigenen Datensätzen** gehalten, damit der feldweise Abgleich nichts überschreibt.

**Tech Stack:** Vanilla ES-Module im Browser (kein Build), Python-Server `server.py` mit SQLite-Tabelle `daten`, Tests mit `node` (`*.mjs`), `python` (Server) und Playwright (`tests/browser_*.py`, Gerüst `tests/sicherheit_test.py: Umgebung`).

**Spec:** `docs/superpowers/specs/2026-12-08-auftrag-ibn-ausbau-design.md` (Abschnitte 0–8). Dieser Plan besteht aus **sieben Teilplänen A–G**; jeder liefert für sich lauffähige, getestete Software und wird einzeln ausgeführt und abgenommen (Reihenfolge: A, B, C, D, E, F, G).

## Global Constraints

- Kein Build-Schritt, kein Framework, keine neue Laufzeitabhängigkeit im Browser; reine Logik in Modulen **ohne `import`**, damit `node tests/<x>_test.mjs` sie ohne Gerüst lädt.
- Feldnamen in Datensätzen entsprechen `^[A-Za-z][A-Za-z0-9_]{0,39}$` (`FELD_OK` in `server.py`); Datensatzarten stehen in `SCHREIBEN`/`LOESCHEN` (`server.py` Z. 62–68).
- Datumsformat intern `JJJJ-MM-TT`, Zeit `JJJJ-MM-TT hh:mm:ss` (`heute()`, `jetztIso()`); Anzeige `TT.MM.JJJJ` (`de()`); Zahlen mit Komma (`zahl()`, `komma()`).
- Oberflächentexte Deutsch, Anrede „du“.
- Melder-Schlüssel immer `"<mg>/<nr>"` (wie `melderErg`); Meldegruppe+Nummer sind eindeutig.
- Sperre/Unterschrift: Unterschriften werden nur als **Strichdaten** gespeichert; es gibt kein `<img>`, keinen `toDataURL`-Wert und keine Blob-URL einer Unterschrift im sichtbaren Browser.
- Fußleiste links: `JJJJ-MM-TT-OBJEKT-DOKUMENT` (Datum der Fertigstellung), rechts Druckdatum `TT.MM.JJJJ`; Kopf aus drei umrahmten Kacheln (Logo · Titel · „Seite n / m“).
- Schallpegel: Alarm ≥ 65 dB(A), Schlafraum ≥ 75 dB(A), ≥ 10 dB(A) über Ruhepegel, < 120 dB(A). STIPA: je Punkt STI ≥ 0,45; Mittelwert über die gesamte Messung **> 0,5**.
- Digitale Versiegelung ist **nicht** Teil dieses Plans.
- Basis-Testlauf vor jedem Commit grün halten: `node tests/fach_test.mjs`, `node tests/leser_test.mjs`, `node tests/kundenplan_test.mjs`, `python tests/server_test.py`, `python tests/sicherheit_test.py`.

## Review Focus

1. **Import derselben oder einer vollständigen Melderliste** (enthält auch alle Bestandsmelder, zweimal importiert): keine Dubletten, nichts fälschlich „neu“, zweiter Import ändert nichts. → Tests in A1, A3.
2. **IBN abbrechen oder zwei IBN gleichzeitig an einer Anlage:** Bestand bleibt bis zum Abschluss unberührt; der Abschluss der zweiten IBN wendet nur eigene Änderungen auf den **aktuellen** Anlagenstand an. → A7.
3. **Zwei Geräte arbeiten offline am selben Auftrag/an derselben IBN:** keine verlorenen Buchungen, Gruppen, Notizen (eigene Datensätze bzw. Felder je Gruppe/Notiz). → A2, A4, B4, B5.
4. **Unterschrift:** nie als Bild abrufbar, Änderung am Dokument nach der Unterschrift fällt auf, Ausdruck ohne Unterschrift möglich. → E6.
5. **Große Anlagen und Jahreswechsel:** Ring mit 250 Teilnehmern und Anlage mit 2000 Meldern bleiben bedienbar und werden seitenweise gedruckt; Esser-Ereignisse ohne Jahr um den Jahreswechsel richtig zugeordnet. → A6, F3.

---

## Dateistruktur

| Datei | Verantwortung |
|---|---|
| `web/js/entwurf.js` (neu, rein) | Entwurf der IBN, Bestandsabgleich, Übernahme |
| `web/js/notizen.js` (neu, rein) | Notizen (frei/To-do/fürs Protokoll) |
| `web/js/reihenfolge.js` (neu, rein) | Reihenfolge-Abgleich Melderprüfung ↔ Ereignisspeicher |
| `web/js/ibnanlage.js` (neu) | Reiter „Anlage“ der IBN (Anlegen im Entwurf) |
| `web/js/buchung.js`, `aufmass.js` (neu, rein) | Stunden/Material/Fahrzone/Nachweis, Aufmaß |
| `web/js/auftragsbuch.js` (neu) | Oberfläche Stunden, Material, Lieferscheine, Aufmaß im Auftrag |
| `web/js/plaene.js` (neu, rein), `planeditor.js` (neu) | Marker-Logik, Plan-Editor |
| `web/js/messung.js` (neu, rein), `messungui.js` (neu) | Bewertung Schallpegel/STIPA, Oberfläche |
| `web/js/dokument.js` (neu, rein), `dokumenteditor.js`, `signatur.js` (neu, rein) | Dokumentmodell, Kopf/Fuß, Editor, Strichunterschrift |
| `web/js/blockschaltbild.js` (neu, rein), `bsbeditor.js` (neu) | Topologie, Layout, SVG, Editor |
| bestehend, geändert | `ibn.js`, `pruefung.js`, `importe.js`, `einsatz.js`, `anlage.js`, `fach.js`, `protokoll.js`, `kern.js`, `einstellungen.js`, `server.py`, `web/katalog.json` |

---

# Teilplan A – Inbetriebnahme als Arbeitsplatz (Spec 1)

### Task A1: Entwurfslogik

**Files:**
- Create: `web/js/entwurf.js`
- Test: `tests/entwurf_test.mjs`

**Interfaces:**
- Produces (alle rein, ändern ihre Argumente nicht):
  - `STATUS = ['bestand','neu','umbau','getauscht','entfaellt']`
  - `schluessel(mg: number, nr: number): string` → `"mg/nr"`
  - `entwurfAusAnlage(gruppen: Gruppe[]): Entwurf` (alle Melder `status: 'bestand'`)
  - `entwurfAusPruefung(p: object): Entwurf` (liest Felder `eg_<mg>`)
  - `gruppenFeld(entwurf: Entwurf, mg: number): { [feld: string]: EGruppe }` → `{ ['eg_' + mg]: … }`
  - `importAbgleichen(entwurf: Entwurf, zeilen: {mg:number, nr:number, art?:string, ort?:string}[]): { entwurf: Entwurf, bestand: string[], neu: string[], entfaellt: string[] }`
  - `holeInUmbau(entwurf, keys: string[]): Entwurf`; `markiereGetauscht(entwurf, keys: string[], ts: string): Entwurf`
  - `pruefumfang(entwurf): string[]` (Status `neu|umbau|getauscht`, sortiert nach mg, nr)
  - `uebernehmen(gruppen: Gruppe[], entwurf: Entwurf, o: { ts: string, entfernen?: string[] }): Gruppe[]`
- Typen: `Entwurf = { gruppen: { [mg: string]: EGruppe } }`; `EGruppe = { mg, art, typ: 'auto'|'hand'|'tech', text, ring, melder: { [nr: string]: { nr, art?, ort?, lage?, status, tauschTs? } } }`; `Gruppe` wie `a.gruppen` (`{ id, mg, typ, art, text, ring, melder:[{nr, art?, ort?, lage?, alter?, tauschTs?}] }`).

- [ ] **Step 1: Test schreiben** in `tests/entwurf_test.mjs` (Bestand: MG 1 mit Meldern 1–3):
  - `importAbgleichen(w, 1/1..1/4)` → `bestand = ['1/1','1/2','1/3']`, `neu = ['1/4']`, Status von `1/4` = `'neu'`.
  - Zweiter identischer Import → `neu = []`, `entwurf` deep-equal zum ersten (Review Focus 1).
  - Import ohne `1/3` → `entfaellt = ['1/3']`, Status `'entfaellt'`; Import mit `1/3` stellt `'bestand'` wieder her.
  - `holeInUmbau(['1/2'])` → Status `'umbau'`; `pruefumfang` = `['1/2','1/4']`.
  - `markiereGetauscht(['1/2'], '2026-12-08 10:00:00')` → Status `'getauscht'`, `tauschTs` gesetzt.
  - `uebernehmen(bestand, entwurf, { ts: '2026-12-08 10:00:00', entfernen: ['1/3'] })`: Melder 4 vorhanden, Melder 3 entfernt, Melder 2 hat `tauschTs` und `alter === '12.26'`, Eingabe-Arrays unverändert.
- [ ] **Step 2:** `node tests/entwurf_test.mjs` → FAIL (Modul fehlt)
- [ ] **Step 3: Implementieren** der oben genannten Funktionen in `web/js/entwurf.js` (nur Auswertung von `Status`, keine Seiteneffekte; `uebernehmen` wendet nur Melder mit Status ≠ `bestand` auf die übergebene Gruppenliste an, Gruppen werden per `mg` zusammengeführt).
- [ ] **Step 4:** `node tests/entwurf_test.mjs` → PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(ibn): Entwurfslogik mit Bestandsabgleich`

### Task A2: Entwurf speichern, Reiter „Anlage“

**Files:**
- Create: `web/js/ibnanlage.js`
- Modify: `web/js/ibn.js` (`ibnStarten` ab Z. 14 legt `eg_<mg>` aus `entwurfAusAnlage(a.gruppen)` an; `ibnAnsicht` Z. 40 bekommt die Reiter Übersicht · Pläne · Anlage · Prüfung · Schallmessung · Dokumentation · Bericht; der Hinweis „bitte zuerst unter Anlagentechnik erfassen“ (Z. 106) wird durch „＋ Neu im Entwurf“ ersetzt)
- Test: `tests/browser_ibn_arbeitsplatz.py` (Muster `tests/browser_v152.py`)

**Interfaces:**
- Consumes: `entwurfAusAnlage`, `entwurfAusPruefung`, `gruppenFeld`, `holeInUmbau`, `markiereGetauscht` aus A1.
- Produces: `ibnAnlageAnsicht(el: HTMLElement, pid: string): void`; `listeEntwurf(p: object, liste: 'netz'|'steuer'|'bereiche'|'fwp'): object[]` (Bestand aus `a[liste]` bzw. `a.geraete[…]` plus Felder `el_<liste>_<id>` der IBN).

- [ ] **Step 1: Browsertest** schreiben: Anlage mit MG 1; IBN starten; Reiter „Anlage“ zeigt MG 1 mit Marke „Bestand“ (gesperrt); Gruppe 2 im Entwurf anlegen; per API `a.gruppen` bleibt unverändert, IBN-Datensatz hat Felder `eg_1` und `eg_2` unabhängig (Review Focus 3); „in Inbetriebnahme holen“ an `1/2` zeigt Marke „in Umbau“; Netzteil im Entwurf erscheint nicht in `a.netz`.
- [ ] **Step 2:** `python tests/browser_ibn_arbeitsplatz.py` → FAIL
- [ ] **Step 3: Implementieren** (`ibnanlage.js`: Bestand schreibgeschützt; neue Einträge öffnen dieselben Dialoge wie `anlage.js`, speichern aber über `speichere('pruefung', pid, …)`; Feld je Gruppe/Listeneintrag).
- [ ] **Step 4:** Browsertest → PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(ibn): Reiter Anlage mit Entwurf`

### Task A3: Import in den Entwurf

**Files:**
- Modify: `web/js/importe.js` (`melderImportDialog(aid)` Z. 336, Schreibstelle Z. 369) → `melderImportDialog(aid: string, pid?: string)`: mit `pid` Vorschau „n Bestand · n neu · n entfällt“ und Schreiben über `importAbgleichen` in den Entwurf; ohne `pid` unverändert.
- Create: `tests/beispieldaten/erweiterung_hekatron.csv` (die drei Bestandsmelder plus ein neuer, Format wie `hekatron_subscriber.csv`)
- Test: `tests/browser_ibn_import.py`

**Interfaces:** Consumes `importAbgleichen` (A1).

- [ ] **Step 1: Test:** Anlage mit 3 Meldern, IBN starten, Import der Datei → Vorschau „3 Bestand · 1 neu“; `a.gruppen` unverändert; zweiter Import → „0 neu“; Datei ohne einen Bestandsmelder → „1 entfällt“ (Review Focus 1).
- [ ] **Step 2:** `python tests/browser_ibn_import.py` → FAIL
- [ ] **Step 3: Implementieren** wie beschrieben; `pid` wird aus dem Aufruf in `ibnanlage.js` (A2) durchgereicht.
- [ ] **Step 4:** PASS; `node tests/leser_test.mjs` grün
- [ ] **Step 5: Commit** `feat(ibn): Melderimport in den Entwurf`

### Task A4: Notizen

**Files:**
- Create: `web/js/notizen.js`, `tests/notizen_test.mjs`
- Modify: `web/js/ibn.js` (Reiter Übersicht: Notizen anlegen/abhaken), `web/js/protokoll.js` (`ibnHtml(p)` Z. 122: Bemerkungen aus `protokollText`)

**Interfaces:**
- Produces: `notizFelder(art: 'frei'|'todo'|'protokoll', text: string, ts: string, id: string): { [feld: string]: Notiz }` → `{ ['no_' + id]: { id, art, text, ts, erledigt?: boolean } }`; `notizenAusPruefung(p): Notiz[]` (sortiert nach `ts`); `offeneTodos(n: Notiz[]): Notiz[]`; `protokollText(n: Notiz[]): string` (Art `protokoll`, je Zeile ein Vermerk, durch `\n` getrennt).

- [ ] **Step 1: Test:** drei Notizen (frei, todo offen, protokoll „Melder 3/4 neu beschriftet“) → `offeneTodos.length === 1`, `protokollText === 'Melder 3/4 neu beschriftet'`, `notizFelder(...)` liefert genau einen Feldschlüssel `no_<id>` (≤ 40 Zeichen).
- [ ] **Step 2:** `node tests/notizen_test.mjs` → FAIL
- [ ] **Step 3: Implementieren** `notizen.js`; UI in `ibn.js`; `ibnHtml` hängt `protokollText` an „Bemerkungen“.
- [ ] **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(ibn): Notizen frei, To-do, fürs Protokoll`

### Task A5: Prüfung über die Melder-Matrix

**Files:**
- Modify: `web/js/entwurf.js` (+ `typZaehlung`), `web/js/pruefung.js` (neue `export function melderListe(p, a)`; Sammelhaken), `web/js/ibn.js` (Reiter Prüfung)
- Test: `tests/entwurf_test.mjs` (erweitert), `tests/browser_ibn_arbeitsplatz.py` (erweitert)

**Interfaces:**
- Produces: `typZaehlung(entwurf: Entwurf, ergebnisse: { [key: string]: { e: string } }): { geprueft: number, nachTyp: { [art: string]: number } }`; `melderListe(p: object, a: object): { key: string, mg: number, nr: number, status: string }[]` (für `art` `Inbetriebnahme`/`Meldertausch` der Prüfumfang, sonst `F.melderVon(a)`); `A.ibnGruppeAlle(el)` (Sammelhaken, ruft `melderSetzen(pid, key, 'ok')` je Melder in Nummernfolge).
- Consumes: `melderSetzen(pid, key, e, { ts, quelle })`, `melderErg(p)` (`pruefung.js`), `pruefumfang` (A1).

- [ ] **Step 1: Tests:** `typZaehlung` zählt nur `e === 'ok'` je Typ (Typ des Melders, sonst der Gruppe). Browsertest: Prüfliste zeigt nur `pruefumfang` (3 Melder bei 1 neu + 1 umbau + 1 getauscht); Sammelhaken zeigt den Hinweis „Reihenfolge entspricht der Nummernfolge“ und setzt `pos` aufsteigend in `m_<mg>`; Protokoll nennt „davon n in Betrieb genommen: Typ A × x, Typ B × y“.
- [ ] **Step 2:** beide Tests → FAIL
- [ ] **Step 3: Implementieren;** die Anzahlpunkte je Meldertyp werden in A9 aus dem Katalog entfernt.
- [ ] **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(ibn): Melderprüfung per Matrix mit Prüfumfang`

### Task A6: Reihenfolge-Abgleich und Kontrollliste

**Files:**
- Create: `web/js/reihenfolge.js`, `tests/reihenfolge_test.mjs`
- Modify: `web/js/importe.js` (`ereignisImportDialog(aid, pid)` Z. 450: nur erste Auslösung je Melder), `web/js/pruefung.js` (neues Feld `u_<mg>` = `{ [nr]: true }` für „erneut prüfen“; Anzeige der Kontrollliste), `tests/leser_test.mjs`

**Interfaces:**
- Produces: `ersteAusloesungen(ev: {ts:string, mg:number, nr:number}[]): {key:string, ts:string}[]` (nach `ts` sortiert, je Schlüssel der früheste); `reihenfolgeAbgleichen(abgehakt: string[], speicher: string[]): { zeilen: { pos:number, abgehakt?:string, speicher?:string, s:'gleich'|'vertauscht'|'verrutscht'|'bruch'|'fehlt'|'extra' }[], muster: 'gleich'|'lokal'|'verschoben'|'bruch', versatz: number }`; `verschiebungAnwenden(abgehakt: string[], versatz: number): { liste: string[], entfallen: string[] }`; `unsichere(p: object): string[]` (aus `u_*`, in `entwurf.js`).

- [ ] **Step 1: Test** (Schlüssel `a,b,c,d,e` stehen für Melder): `[a,b,c,d]` vs `[a,c,b,d]` → `muster 'lokal'`, Positionen 2 und 3 `'vertauscht'`; `[a,b,c,d,e]` vs `[x,a,b,c,d]` → `'verschoben'`, `versatz 1`; vs `[a,b,x,y,z]` → `'bruch'` ab Position 3; ein nicht ausgelöster abgehakter Melder → `'fehlt'`, ein nur ausgelöster → `'extra'`; `ersteAusloesungen` behält je Melder die frühere von zwei Auslösungen und sortiert `'2026-12-31 23:59:58'` vor `'2027-01-01 00:00:02'`; `verschiebungAnwenden([a,b,c,d,e], 1).entfallen` = die Melder ohne Gegenstück. In `tests/leser_test.mjs`: Esser-Ereignisse „31.12. 23:59:58“ und „01.01. 00:00:02“ mit Bezugsdatum 2027-01-02 ergeben 2026 bzw. 2027 (Review Focus 5; Signatur von `lgZeit` vorher in `importe.js` lesen).
- [ ] **Step 2:** `node tests/reihenfolge_test.mjs` → FAIL
- [ ] **Step 3: Implementieren;** Abweichungen setzen `u_<mg>` (kein Mangel); Kontrollliste zeigt Spalten Reihenfolge · Melder · Abgehakt · Ereignisspeicher · Abgleich; manuelles Angleichen über `verschiebungAnwenden`.
- [ ] **Step 4:** beide Tests PASS; `node tests/leser_test.mjs` grün
- [ ] **Step 5: Commit** `feat(ibn): Reihenfolge-Abgleich mit erster Auslösung`

### Task A7: Abschluss und Übernahme

**Files:**
- Modify: `web/js/ibn.js` (Abschluss-Handler, `ibnMaengel` Z. 130), `web/js/entwurf.js` (+ `offeneMelder`)
- Test: `tests/entwurf_test.mjs`, `tests/browser_ibn_arbeitsplatz.py`

**Interfaces:**
- Produces: `offeneMelder(entwurf: Entwurf, ergebnisse: { [key: string]: { e: string } }, unsicher: string[]): string[]` (Prüfumfang ohne `ok` plus Unsichere).

- [ ] **Step 1: Tests:** `offeneMelder` nennt Prüfumfang-Melder ohne Ergebnis und alle Unsicheren. `uebernehmen` auf einen **geänderten** Anlagenstand (andere IBN fügte `1/9` hinzu) behält `1/9` und wendet nur eigene Änderungen an (Review Focus 2). Browsertest: Abschluss mit offenen Meldern ohne Bemerkung wird abgelehnt, mit Bemerkung gültig; danach `a.gruppen` enthält die neuen Melder, ein `getauscht`-Melder trägt `tauschTs`; versetzte Melder lösen den Hinweis „Neuprüfung empfohlen“ ohne Sperre aus; Abbrechen lässt `a.gruppen` unverändert; `entfällt`-Melder werden mit Rückfrage entfernt oder behalten.
- [ ] **Step 2:** Tests → FAIL
- [ ] **Step 3: Implementieren;** Bemerkungspflicht über Feld `abschlussBem`; das Protokoll (`ibnHtml`) nennt die offenen Melder.
- [ ] **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(ibn): Abschluss übernimmt Entwurf, Bemerkung bei offenen Meldern`

### Task A8: Meldertausch und Wartungsanrechnung

**Files:**
- Modify: `web/js/fach.js` (`jahresStand` Z. 263: Ergebnisse mit `ts` vor `melder.tauschTs` zählen nicht; `quartalStatus` Z. 277/284: Prüfungsart `Meldertausch` wie `Inbetriebnahme` ausnehmen), `web/js/ibn.js` (`export async function meldertauschStarten(aid: string, vor?: { auftrag?: string }): Promise<string>`)
- Test: `tests/fach_wartung_test.mjs` (Muster `tests/fach_test.mjs`, Platzhalter für `liste`/`hol`)

- [ ] **Step 1: Test:** Melder `1/1` mit `tauschTs '2026-06-01 08:00:00'`; Wartung März mit `ok` für `1/1` → `jahresStand(...)` enthält `1/1` **nicht**; Meldertausch im Juli mit `ok` → enthält `1/1`; `quartalStatus` ignoriert eine abgeschlossene Prüfung der Art `Meldertausch`.
- [ ] **Step 2:** `node tests/fach_wartung_test.mjs` → FAIL
- [ ] **Step 3: Implementieren;** `meldertauschStarten` legt `pruefung` mit `art: 'Meldertausch'` an (Reiter Übersicht · Anlage · Prüfung · Bericht).
- [ ] **Step 4:** PASS; `node tests/fach_test.mjs` grün
- [ ] **Step 5: Commit** `feat(wartung): Meldertausch zählt, getauschte Melder gelten als ungeprüft`

### Task A9: Katalog bereinigen (Gate: Freigabe)

**Files:**
- Create: `docs/superpowers/specs/katalog-streichliste.md`, `tests/katalog_test.mjs`
- Modify: `web/katalog.json` (alle Typen in `ibn`)

- [ ] **Step 1: Streichliste erzeugen** (je Typ: ID, Text, Grund, Ziel wie Spec 1.7) und dem Auftraggeber zur Freigabe geben. **Nicht weitermachen ohne Freigabe.**
- [ ] **Step 2: Test:** je Typ sind IDs eindeutig, keine zwei Punkte mit gleichem normalisiertem Text, keine freigegebene Streich-ID mehr vorhanden, Struktur (`form`, `kopf`, `abschnitte[].p[]`) gültig → FAIL
- [ ] **Step 3: `web/katalog.json` anpassen** per Skript aus der Streichliste (kein Handpflegen).
- [ ] **Step 4:** `node tests/katalog_test.mjs` → PASS; `node tests/fach_test.mjs` grün
- [ ] **Step 5: Commit** `feat(katalog): doppelte und ersetzte Prüfpunkte entfernt`

---

# Teilplan B – Aufträge (Spec 1.1, 2)

### Task B1: Auftrag mit mehreren Anlagen

**Files:**
- Modify: `web/js/fach.js`, `web/js/anlage.js` (`auftragDialog` Z. 580; mehrere Anlagen wählbar; Positionen erhalten `pid`), `web/js/einsatz.js` (Z. 39: Filter `x.anlage === aid` → `F.auftragHat`), `server.py` (Z. 462 und 557–574: Berechtigung für alle Anlagen des Auftrags)
- Test: `tests/fach_test.mjs`, `tests/server_test_v16.py` (Muster `tests/server_test_v14.py`)

**Interfaces:**
- Produces: `auftragAnlagen(au): string[]` = `au.anlagen?.length ? au.anlagen : au.anlage ? [au.anlage] : []`; `auftragHat(au, aid): boolean`; Positionen `{ pid, anz, einheit, artikel, ep?, ep_ok? }` (fehlendes `pid` wird beim Lesen als `'p' + index` ergänzt und beim Speichern vergeben). `auftrag.anlage` bleibt die erste Anlage.

- [ ] **Step 1: Tests:** alter Auftrag nur mit `anlage` liefert `[anlage]`; Server: Techniker ohne Recht an Anlage 2 kann einen Auftrag mit Anlage 2 nicht ändern; Auftrag mit zwei Anlagen erscheint bei beiden.
- [ ] **Step 2:** `node tests/fach_test.mjs`, `python tests/server_test_v16.py` → FAIL
- [ ] **Step 3: Implementieren** wie beschrieben.
- [ ] **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(auftrag): mehrere Anlagen je Auftrag`

### Task B2: Vorgänge mit dem Auftrag verknüpfen

**Files:**
- Modify: `web/js/ibn.js` (`ibnStarten(aid, vor = {})`: Feld „Auftrag (optional)“), `web/js/einsatz.js` (`FOLGE` Z. 13 und `A.esFolge` Z. 113: Folgeschritt an der Anlage anlegen, mit `auftrag` verknüpft, nicht mehr im Auftrag angelegt), `web/js/anlage.js` (Auftragsseite: Abschnitt „Verknüpft“ nach Anlage), `web/js/fach.js`
- Test: `tests/fach_test.mjs`, `tests/browser_auftrag_vorgaenge.py`

**Interfaces:** Produces `verknuepft(auftragId: string): { anlage: string, art: string, id: string, status: string, datum: string }[]` (aus `liste('pruefung')` und `liste('einsatz')` mit `auftrag === id`).

- [ ] **Step 1: Test:** `verknuepft` liefert eine IBN der Anlage 1 und eine Unterweisung der Anlage 2; Browsertest: Abschnitt „Verknüpft“ gruppiert nach Anlage, Klick öffnet den Vorgang.
- [ ] **Step 2:** → FAIL
- [ ] **Step 3: Implementieren;** vorhandene Folgeschritt-Daten bleiben gültig.
- [ ] **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(auftrag): Vorgänge verknüpfen`

### Task B3: „＋ Vorgang“ im Auftrag

**Files:** Modify `web/js/anlage.js` (Auftragsansicht), `web/js/ibn.js`, `web/js/einsatz.js`. Test: `tests/browser_auftrag_vorgaenge.py`.

**Interfaces:** Consumes `ibnStarten(aid, { auftrag })`, `meldertauschStarten(aid, { auftrag })` (A8), `einsatzNeu(aid, { art, auftrag })`.

- [ ] **Step 1: Test:** Auftrag mit zwei Anlagen; „＋ Vorgang“ → Anlage 2 → Inbetriebnahme: Datensatz `pruefung` hat `anlage` = Anlage 2 und `auftrag` gesetzt; erscheint unter Anlage 2 im Abschnitt „Verknüpft“.
- [ ] **Step 2:** → FAIL · **Step 3:** Dialog Anlage → Art, ruft die Starter. · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(auftrag): Vorgang aus dem Auftrag anlegen`

### Task B4: Stunden

**Files:**
- Create: `web/js/buchung.js`, `web/js/auftragsbuch.js`, `tests/buchung_test.mjs`
- Modify: `server.py` (`SCHREIBEN["buchung"] = 1`, `LOESCHEN["buchung"] = 1`)

**Interfaces:**
- Produces: `stundenZeile(e: { datum:string, techniker:string, std:string|number, zone?:string, anlage?:string, fahrzeit?:string|number, km?:string|number }): Buchung` mit `typ: 'stunde'`, `std` als Zahl (Komma erlaubt, > 0 und ≤ 24, sonst `Error`); `fahrzoneFuer(q: { kunde?: { fz?: string }, auftrag?: { zone?: string }, zeile?: { zone?: string } }): string` = Zeile → Auftrag → Kunde; `zoneZaehlung(b: Buchung[]): { [zone: string]: number }` (verschiedene Paare Datum+Techniker je Zone). Auftragsfelder: `zone`, `fahrtErfassen: boolean` (Auswahl „Fahrzeit und Kilometer erfassen“).

- [ ] **Step 1: Test:** `stundenZeile({ std: '7,5', … }).std === 7.5`; `std: '25'` wirft; `fahrzoneFuer` nimmt Zeilenwert vor Auftragswert vor Kundenwert (Feld `fz`, siehe `NAMEN` in `kundenplan.js`); `zoneZaehlung` zählt zwei Techniker am selben Tag als 2 und denselben Techniker zweimal am Tag als 1. Servertest: Rolle „Benutzer“ (0) wird bei `buchung` abgelehnt, „Techniker“ (1) angenommen.
- [ ] **Step 2:** `node tests/buchung_test.mjs`, `python tests/server_test_v16.py` → FAIL
- [ ] **Step 3: Implementieren;** UI in `auftragsbuch.js`: eine Zeile je Tag und Techniker, Fahrzone vorbelegt; Fahrzeit/km nur bei `fahrtErfassen` (bei Störungseinsatz standardmäßig an).
- [ ] **Step 4:** PASS; `python tests/server_test.py` grün
- [ ] **Step 5: Commit** `feat(auftrag): Stundenbuchungen mit Fahrzone`

### Task B5: Material und Lieferscheine

**Files:** Modify `web/js/buchung.js`, `web/js/auftragsbuch.js`, `server.py` (`SCHREIBEN["lieferschein"] = 1`). Test: `tests/buchung_test.mjs`, `tests/server_test_v16.py`.

**Interfaces:** Produces `lieferungZeile(e: { datum:string, pid:string, menge:string|number, rueck?:boolean, lieferschein?:string, anlage?:string }): Buchung` mit `typ: 'lieferung'|'rueck'`, `menge` > 0; Lieferschein-Datensatz `{ auftrag, nummer, datum, anlage? }`, Datei über `dateiAblegen({ anlage, name, kat: 'Lieferschein', bezug: 'lieferschein:' + id, blob })`.

- [ ] **Step 1: Test:** `lieferungZeile({ menge: '2,5', … }).menge === 2.5`; `menge: '0'` wirft; `rueck: true` → `typ 'rueck'`. Servertest (Review Focus 3): zwei Clients speichern offline je eine `buchung` am selben Auftrag, nach Abgleich sind beide vorhanden.
- [ ] **Step 2:** → FAIL · **Step 3:** Liste „Material“ mit Position-Auswahl, Lieferschein bündelt Zeilen, Foto/PDF anhängbar; Material ohne Position als Zusatzposition. · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(auftrag): Material, Rücklieferung, Lieferscheine`

### Task B6: Aufmaß

**Files:** Create `web/js/aufmass.js`, `tests/aufmass_test.mjs`. Modify `web/js/auftragsbuch.js` (Ansicht).

**Interfaces:** Produces `aufmassZeilen(au: Auftrag, b: Buchung[], o?: { gezaehlt?: { [pid: string]: number } }): { pid: string, text: string, einheit: string, beauftragt: number, geliefert: number, zurueck: number, verbraucht: number, gezaehlt: boolean, geleistet: number, zusatz: boolean }[]` (Positionen aus `F.posFest(au)`; `verbraucht = geliefert − zurück`, oder `o.gezaehlt[pid]` mit `gezaehlt: true`; Stundenpositionen (Einheit „h“) zeigen `geleistet` aus Stundenbuchungen; Fahrzone als Zeile `Anfahrt Zone n` mit Anzahl aus `zoneZaehlung`; Material ohne Position als `zusatz: true`).

- [ ] **Step 1: Test:** Position „Rauchmelder“ 40 Stk., geliefert 42, zurück 2 → `verbraucht 40`; mit `gezaehlt` 305 bei Kabel → `gezaehlt true`; Stundenposition 24 h, gebucht 26 → `geleistet 26`; Lieferung ohne Position → Zeile `zusatz true`; Fahrzone Zone 2 an 3 Tagen mit einem Techniker → Anzahl 3.
- [ ] **Step 2:** `node tests/aufmass_test.mjs` → FAIL · **Step 3:** implementieren · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(auftrag): Aufmaß als berechnete Ansicht`

### Task B7: Nachweis-Stand

**Files:** Modify `web/js/buchung.js`, `web/js/auftragsbuch.js`, `web/js/ibn.js` (Reiter Bericht). Test: `tests/buchung_test.mjs`.

**Interfaces:** Produces `offeneNachweise(b: Buchung[]): Buchung[]` (Buchungen mit `nachweis` ≠ `'nachgewiesen'`, nach `datum` sortiert); `nachweisSetzen(b: Buchung, o: { ts: string, nr?: string, quelle: 'hand'|'programm' }): Buchung`.

- [ ] **Step 1: Test:** drei Buchungen, eine nachgewiesen → `offeneNachweise.length === 2`, älteste zuerst; `nachweisSetzen` trägt Zeit und Quelle ein.
- [ ] **Step 2:** → FAIL · **Step 3:** Ansicht „noch nachzuweisen“; der Bericht der IBN (Reiter Bericht) setzt den Stand mit `quelle: 'programm'`, Haken von Hand mit `'hand'` (gilt für Stunden und Material). · **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(auftrag): Nachweis-Stand für Stunden und Material`

---

# Teilplan C – Pläne (Spec 3)

### Task C1: Planbibliothek

**Files:** Modify `server.py` (`SCHREIBEN["plan"] = 1`, `LOESCHEN["plan"] = 2`; PDF-Seiten → Bilder über `lib/pdfwandler.py`, Aufruf mit Ghostscript wie „PDF verkleinern“); Create `web/js/planeditor.js` (Bibliothek-Ansicht in der Anlage). Test: `tests/server_test_v16.py`.

**Interfaces:** Produces Datensatz `plan = { anlage, name, seiten: string[] /* Datei-IDs */, ebenen: string[] }`; Serverroute `POST /plan/<id>/seiten` wandelt eine hochgeladene PDF in Seitenbilder (PNG).

- [ ] **Step 1: Servertest:** eine 2-seitige Test-PDF ergibt zwei Seitenbilder; ein Bild (PNG) ergibt eine Seite; ohne Ghostscript klare Fehlermeldung statt Absturz.
- [ ] **Step 2:** → FAIL · **Step 3:** Route in `server.py`, Anzeige in der Bibliothek · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(plaene): Planbibliothek mit PDF-Seiten`

### Task C2: Marker-Logik

**Files:** Create `web/js/plaene.js`, `tests/plaene_test.mjs`. Modify `server.py` (`SCHREIBEN["marker"] = 1`).

**Interfaces:** Produces `ZUSATZ = [['', '–'], ['zd', 'ZD Zwischendecke'], ['zb', 'ZB Zwischenboden'], ['db', 'Doppelboden']]`; `markerBilden(m: { plan:string, seite:number, x:number, y:number, ebene:'melder'|'messpunkt'|'notiz', ref?:string, typ?:string, darstellung?:'symbol'|'ring'|'original', zusatz?:string, notiz?:string }): Marker` (`x`,`y` 0…1, sonst `Error`; `ebene 'melder'` mit neuem Marker verlangt `typ`); `markerFilter(m: Marker[], f: { mg?:number, stand?:string, nurUngeprueft?:boolean, eigeneAus?:boolean }, geprueft: Set<string>): Marker[]`; `markerFuerMelder(m: Marker[], key: string): Marker | undefined`.

- [ ] **Step 1: Test:** `markerBilden` ohne `typ` bei Melder-Marker wirft; `x: 1.2` wirft; `markerFilter({ nurUngeprueft: true }, geprueft)` blendet geprüfte aus, `eigeneAus: true` liefert `[]`; `markerFuerMelder` findet `"3/12"`; `ZUSATZ` enthält `zb`.
- [ ] **Step 2:** `node tests/plaene_test.mjs` → FAIL · **Step 3:** implementieren · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(plaene): Marker-Logik`

### Task C3: Plan-Editor

**Files:** Modify `web/js/planeditor.js`, `web/js/anlage.js` (Reiter „Pläne“), `web/js/ibn.js` (Reiter Pläne), `web/app.css`. Test: `tests/browser_plaene.py`.

**Interfaces:** Consumes `markerBilden`, `markerFilter` (C2). Produces `planAnsicht(el: HTMLElement, planId: string, o?: { springeZu?: string }): void`.

- [ ] **Step 1: Browsertest:** Plan (PNG) laden; Regler „Plan abdunkeln“ ändert die Deckkraft des Hintergrunds; Marker setzen verlangt Meldertyp; Marker ziehen speichert neue `x`,`y`; Darstellung „Ring“/„Original“ umschaltbar; Filter „nur ungeprüfte“ blendet Marker aus; „Meine Marker aus“ zeigt den Originalplan; Notizmarker ohne Melder möglich.
- [ ] **Step 2:** → FAIL · **Step 3:** SVG-Ebene über dem Planbild; Symbole aus einer Zuordnungstabelle `Meldertyp → Symbol` (Liste liefert der Auftraggeber; bis dahin einfache eigene Symbole, austauschbar). · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(plaene): Plan-Editor mit Markern`

### Task C4: Sprung aus der Melder-Matrix

**Files:** Modify `web/js/pruefung.js` (Matrixfelder: Langdruck/Rechtsklick), `web/js/tasten.js`/`wischen.js` nur falls Langdruck-Hilfe dort passt. Test: `tests/browser_plaene.py`.

- [ ] **Step 1: Test:** Rechtsklick auf ein Melderfeld öffnet das Menü „Auf Plan zeigen · Mangel · Notiz“ **ohne** den Prüfstand zu ändern (`m_<mg>` unverändert); „Auf Plan zeigen“ öffnet `planAnsicht` mit hervorgehobenem Marker; ohne Marker erscheint „noch nicht auf einem Plan“; derselbe Ablauf in der Wartung (Matrix in `pruefungAnsicht`).
- [ ] **Step 2:** → FAIL · **Step 3:** `contextmenu` und Langdruck (≥ 500 ms) abfangen, einfachen Klick unverändert lassen · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(plaene): Sprung zum Plan per Langdruck oder Rechtsklick`

---

# Teilplan D – Messungen (Spec 4)

### Task D1: Bewertungslogik

**Files:** Create `web/js/messung.js`, `tests/messung_test.mjs`.

**Interfaces:** Produces `bewerteSchall(p: { ruhe: number, alarm: number, schlaf?: boolean }): { ok: boolean, gruende: string[] }`; `bewerteStipa(punkte: { sti: number }[]): { ok: boolean, mittel: number, einzelUnter: number[] }`.

- [ ] **Step 1: Test:** Alarm 72, Ruhe 48 → ok; Schlafraum Alarm 70 → nicht ok (Grund „unter 75 dB(A)“); Alarm 66, Ruhe 58 → nicht ok (Abstand < 10); Alarm 121 → nicht ok; STIPA `[0,55, 0,50]` → ok (Mittel 0,525, kein Einzelwert unter 0,45); `[0,52, 0,48]` → **nicht** ok (Mittel genau 0,50 ist nicht über 0,5); Einzelwert 0,44 → nicht ok, `einzelUnter` nennt den Index.
- [ ] **Step 2:** `node tests/messung_test.mjs` → FAIL · **Step 3:** implementieren · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(messung): Bewertung Schallpegel und STIPA`

### Task D2: Messpunkte, Plan-Ebene und Mangel

**Files:** Create `web/js/messungui.js`. Modify `server.py` (`SCHREIBEN["messpunkt"] = 1`), `web/js/ibn.js` (Reiter Schallmessung), `web/js/planeditor.js` (Ebene `messpunkt`). Test: `tests/browser_messung.py`.

**Interfaces:** Datensatz `messpunkt = { pruefung, art:'schall'|'stipa', nr:number, ort, etage, bereich?, schlaf?:boolean, ruhe?:number, alarm?:number, sti?:number, bem?, ueberschrieben?:boolean }`.

- [ ] **Step 1: Test:** Messpunkt in der Liste anlegen und auf dem Plan setzen (gleiche Nummer); Klick auf Zeile springt zum Marker und umgekehrt; Gruppierung nach `bereich`; Bewertung berechnet, mit Bemerkung überschreibbar; beim Abschluss der IBN entsteht für einen nicht bestandenen Schallpunkt ein Mangel (wie bisher bei zu geringem Pegel); STIPA zeigt Mittelwert über die gesamte Messung.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren · **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(messung): Messpunkte mit Plan und Bewertung`

---

# Teilplan E – Dokumentation (Spec 5)

### Task E1: Dokumentmodell, Kopf und Fuß

**Files:** Create `web/js/dokument.js`, `tests/dokument_test.mjs`.

**Interfaces:** Produces `dokumentName(fertig: string, objekt: string, titel: string): string` → `JJJJ-MM-TT-OBJEKT-DOKUMENT` (Umlaute und Sonderzeichen für Dateinamen bereinigt); `dokumentHtml(d: { titel:string, kopf:{ kunde, kundeAdresse, objekt, objektAdresse, kundenNr, auftragsNr }, bloecke: Block[], fertig?: string, logo?: string }, o: { druckdatum: string }): string` mit Kopf aus drei umrahmten Kacheln (`.kopf .kachel` ×3: Logo · Titel · `Seite <span class="seite"></span> / <span class="seiten"></span>`) und Fuß ohne Kacheln; `Block = { art:'kopfdaten'|'tabelle'|'text'|'unterschrift', … }`.

- [ ] **Step 1: Test:** `dokumentName('2026-12-08', 'Musterbau', 'Meldegruppenverzeichnis') === '2026-12-08-Musterbau-Meldegruppenverzeichnis'`; erzeugtes HTML enthält genau drei `class="kachel"`, die Fußzeile links den Namen und rechts `08.12.2026` aus `druckdatum`, und **keine** Kachel im Fuß.
- [ ] **Step 2:** `node tests/dokument_test.mjs` → FAIL · **Step 3:** implementieren; Seitenzahlen über CSS-Zähler beim Druck (Browser-Druck wie in `protokoll.js: drucken`). · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(dokument): Kopf mit drei Kacheln, Fuß, Dokumentname`

### Task E2: Firmenlogo (Admin)

**Files:** Modify `web/js/einstellungen.js` (Tab „Dokumente“, Upload), `web/js/dokument.js` (Logo einsetzen). Server: Datei mit `bezug: 'vorlage:logo'` (nur Administrator, vorhandene Regel in `server.py` Z. 1488). Test: `tests/server_test_v16.py`.

- [ ] **Step 1: Test:** Administrator kann `vorlage:logo` ablegen, Techniker nicht; Logo erscheint im Kopf (E1) als eingebettetes Bild.
- [ ] **Step 2:** → FAIL · **Step 3:** Upload (PNG/SVG, höchstens 512 KB) · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(dokument): Firmenlogo vom Administrator`

### Task E3: Dokumente aus den Daten erzeugen

**Files:** Modify `web/js/dokument.js`, `web/js/dokumenteditor.js` (neu), `web/js/ibn.js` (Reiter Dokumentation: Liste mit „Erzeugen“). Test: `tests/dokument_test.mjs`.

**Interfaces:** Produces `dokumentAusDaten(art: 'mgverz'|'geraete'|'steuermatrix'|'ibnprotokoll'|'schallmessung'|'uebergabe', a: object, entwurf: Entwurf, p: object): Dokument`.

- [ ] **Step 1: Test:** `mgverz` enthält je Meldegruppe des Entwurfs (Bestand + neu) eine Zeile mit Anzahl; `geraete` listet Melder und zusätzliche Komponenten; `steuermatrix` je Steuerung eine Zeile; `ibnprotokoll` nennt abgehakte Punkte, Messwerte, Ergebnisse und die Zahl in Betrieb genommener Melder je Typ; `uebergabe` enthält Eckdaten, Bestätigungstext und die unterwiesenen Personen aus dem verknüpften Vorgang; Bemerkungen aus `protokollText` (A4).
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(dokument): Dokumente aus Entwurf und Prüfdaten`

### Task E4: Vorlagen einlesen und von Grund auf neu erstellen

**Files:** Modify `web/js/dokumenteditor.js`, `web/js/dateien.js` (nutzt `docxLesen(buf)` und die vorhandene xlsx-Lesung aus `importe.js`). Test: `tests/dokument_test.mjs`.

**Interfaces:** Produces `vorlageZuBloecken(inhalt: { absaetze: string[], tabellen: string[][][] }): Block[]`.

- [ ] **Step 1: Test:** eine eingelesene Vorlage mit Beschriftungen „Kunde“, „Objekt“, Tabelle mit Kopfzeile ergibt `kopfdaten`-Block, `tabelle`-Block und `text`-Blöcke in der Reihenfolge der Vorlage; Beschriftungen werden aus den Anlagendaten gefüllt.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren; Editor: Blöcke hinzufügen, ändern, sortieren; neues Dokument ohne Vorlage aus Blöcken · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(dokument): Vorlagen einlesen, Dokumente neu erstellen`

### Task E5: Fertigstellen und Ablage

**Files:** Modify `web/js/dokumenteditor.js`, `web/js/protokoll.js`. Test: `tests/browser_dokument.py`.

- [ ] **Step 1: Test:** „Fertigstellen“ setzt `fertig` (Datum), sperrt das Dokument (keine Bearbeitung mehr), legt das PDF in der Anlage unter `kat: 'Dokumentation'` ab; Dateiname = `dokumentName(...)`; Planstand der IBN liegt als Kopie dabei; „Ausdruck ohne Unterschrift“ zeigt das Dokument mit leerem Unterschriftsfeld.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren (`dateiAblegen`, `drucken`) · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(dokument): Fertigstellen und Ablage als PDF`

### Task E6: Unterschrift als Strichdaten

**Files:** Create `web/js/signatur.js`, `tests/signatur_test.mjs`. Modify `web/js/kern.js` (`unterschriftFeld` Z. 145: kein `toDataURL`), `web/js/dokumenteditor.js`, `web/js/einsatz.js`, `web/js/pruefung.js` (bestehende Unterschriften-Stellen), `web/js/protokoll.js` (`sigs(...)`). Test: `tests/browser_dokument.py`.

**Interfaces:** Produces `signaturBinden(striche: number[][][], dokHash: string, ts: string, geraet: string): { striche: number[][][], ts: string, geraet: string, h: string }` (`h` = SHA-256 über Striche + `dokHash` + `ts` + `geraet`); `signaturPruefen(sig, dokHash: string): boolean`; `signaturSvg(striche, breite: number, hoehe: number): string` (Pfade, kein `<image>`).

- [ ] **Step 1: Test:** `signaturPruefen(signaturBinden(s, 'abc', …), 'abc') === true`; mit anderem `dokHash` → `false`; Veränderung eines Strichpunkts → `false`; `signaturSvg` enthält `<path` und kein `<image`, `data:` oder `blob:`. Browsertest (Review Focus 4): nach dem Unterschreiben und **vor** dem Abschluss enthält das DOM kein `img`, keine `blob:`-/`data:`-URL und kein `canvas.toDataURL`-Ergebnis der Unterschrift; das Dokument ist gesperrt; es gibt keine Funktion „Unterschrift als Bild exportieren“.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren; Zeichenfläche liefert Striche; die Anzeige ist SVG-Pfad; bestehende Unterschriften (PNG) bleiben lesbar, neue werden nur noch als Striche gespeichert. · **Step 4:** beide Tests PASS; `python tests/sicherheit_test.py` grün
- [ ] **Step 5: Commit** `feat(dokument): Unterschrift als gebundene Strichdaten`

---

# Teilplan F – Blockschaltbild der Anlage (Spec 6)

### Task F1: Topologie aus den Importdateien

**Files:** Modify `web/js/importe.js` (Leser `hvEsserCsv`, `hvHekatron`, `hvHertekCsv`, `hvHertekXlsx` liefern zusätzlich `teilnehmer`; heute werden Signalgeber und Steuerungen übersprungen), `tests/leser_test.mjs`, `tests/beispieldaten/` (echte Dateien des Auftraggebers).

**Interfaces:** Produces je Leser `P.teilnehmer: { zentrale: string, ring: string, pos: number, adresse: string, rolle: 'melder'|'signalgeber'|'modul'|'steuerung', typ: string, mg?: number, nr?: number, ort?: string, topologieSicher: boolean }[]`. Hekatron liefert Ring und Position aus „TZ/Ring/Pos“ (`topologieSicher: true`); Hertek und Notifier setzen `pos` aus der Adressreihenfolge (`topologieSicher: false`); Sub-Adressen `74.1` bleiben als Text erhalten.

- [ ] **Step 1: Test** mit den echten Dateien: Anzahl Teilnehmer je Rolle, Reihenfolge der Positionen, `topologieSicher` je Hersteller; Sub-Adresse `74.1` wird als Signalgeber an `74` erkannt (Hertek). **Voraussetzung:** Dateien liegen vor (siehe „Benötigte Unterlagen“).
- [ ] **Step 2:** `node tests/leser_test.mjs` → FAIL · **Step 3:** Leser erweitern, bestehende Rückgabe (`rows`, `skip`) unverändert lassen · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(import): Teilnehmer und Topologie aus den Herstellerdateien`

### Task F2: Ringliste

**Files:** Create `web/js/blockschaltbild.js`, `tests/blockschaltbild_test.mjs`. Modify `web/js/ibnanlage.js` (Ringliste je Import).

**Interfaces:** Produces `ringlisteBilden(t: Teilnehmer[]): { [ring: string]: Teilnehmer[] }`; `verschiebe(liste: Teilnehmer[], von: number, nach: number): Teilnehmer[]`; `stapeln(liste: Teilnehmer[], a: number, b: number): Teilnehmer[]` (Opt-in, setzt `stapel` an der Position); `subAdressVorschlaege(liste: Teilnehmer[]): { melder: number, signalgeber: number }[]`.

- [ ] **Step 1: Test:** Verschieben ändert nur die Reihenfolge; `stapeln` fasst Melder und Signalgeber **nur** auf Aufruf zusammen; `subAdressVorschlaege` erkennt `74` und `74.1`, schlägt vor, ändert aber nichts.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren; Ringliste zeigt Reihenfolge, Verschieben, „Stapeln“ und den Schalter „Sub-Adressen vorschlagen“ (abschaltbar). · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(blockschaltbild): Ringliste mit Opt-in-Stapeln`

### Task F3: Layout über mehrere Zeilen und Seiten

**Files:** Modify `web/js/blockschaltbild.js`, `tests/blockschaltbild_test.mjs`.

**Interfaces:** Produces `layoutRing(liste: Teilnehmer[], o: { breite: number, zeilen: number }): { seiten: { zeilen: { x: number, y: number, t: Teilnehmer }[][], weiter?: string }[] }` (feste Kachelbreite, Zeilenumbruch, Seitenumbruch mit Übergangsmarke „weiter auf Seite n“).

- [ ] **Step 1: Test** (Review Focus 5): 250 Teilnehmer ergeben mehrere Seiten; jede Seite hat höchstens `zeilen` Zeilen; erster Teilnehmer der Folgeseite steht auf der Übergangsmarke der Vorseite; Position und Reihenfolge bleiben erhalten; Laufzeit für 250 < 100 ms.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(blockschaltbild): Layout mit Seitenumbruch`

### Task F4: SVG, BHE-Symbole und Standardteile

**Files:** Modify `web/js/blockschaltbild.js` (`bsbSvg(bild: Bild): string`), `web/js/symbole.js` (neu, Zuordnung Typ → Symbol aus der Liste des Auftraggebers). Test: `tests/blockschaltbild_test.mjs`.

**Interfaces:** Produces `bildAusAnlage(a: object, teilnehmer: Teilnehmer[]): Bild` mit festen Teilen FAT, FBF, FSE, FSD, ÜE, Zuleitung 230 V (immer), optional Cat. 7 und Potentialausgleich; `Bild.kanten[]` = `{ von, nach, kabel: string, farbe?: 'rot', text: string }`.

- [ ] **Step 1: Test:** `bildAusAnlage` enthält immer die 230-V-Zuleitung; Cat. 7 und Potentialausgleich nur bei gesetzter Option; FAT/FBF/FSE/FSD/ÜE vorhanden; `bsbSvg` enthält je Gerät ein Symbol und die Kantenbeschriftung.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren; bis zur Symbolliste einfache eigene Symbole · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(blockschaltbild): Zeichnung mit Standardteilen`

### Task F5: Editor

**Files:** Create `web/js/bsbeditor.js`. Modify `web/js/dokumenteditor.js` (Blockschaltbild als Block). Test: `tests/browser_blockschaltbild.py`.

- [ ] **Step 1: Browsertest:** Kabeltyp einer Verbindung ändern und rot färben; Beschriftung ändern; Modul mit zwei Ausgängen anlegen (beide im gleichen Schema gezeichnet und beschriftet); Symbol eines Multisensormelders auf „optisch“ tauschen → Rückfrage, ob der Typ im Entwurf mitgeändert wird; Zusatzgerät aufnehmen; Ergebnis als Dokument (E1-Kopf) druckbar.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren · **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(blockschaltbild): Editor für Kabel, Module und Symbole`

---

# Teilplan G – Weitere Blockschaltbild-Arten (Spec 6)

### Task G1: Netzwerk aus mehreren Zentralen

**Files:** Modify `web/js/blockschaltbild.js` (`netzwerkBild(zentralen: Zentrale[], links: Link[]): Bild`), `web/js/bsbeditor.js`. Test: `tests/blockschaltbild_test.mjs`, `tests/browser_blockschaltbild.py`.

- [ ] **Step 1: Test:** drei Zentralen mit zwei Verbindungen ergeben ein Bild mit drei Knoten und zwei Kanten; Kabeltyp, Farbe, Beschriftung je Kante änderbar; 230-V-Zuleitung je Zentrale.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren · **Step 4:** PASS
- [ ] **Step 5: Commit** `feat(blockschaltbild): Netzwerk mehrerer Zentralen`

### Task G2: Abgesetzte Bedienteile

**Files:** Modify `web/js/blockschaltbild.js` (`bedienteileBild(o: { bus: Teilnehmer[], ring?: boolean }): Bild`), `web/js/bsbeditor.js`. Test: wie G1.

- [ ] **Step 1: Test:** Bedienteile an einem BUS zusammen mit FAT und FBF auf demselben Strang; mit `ring: true` als Ringleitung geschlossen; Beschriftungen änderbar.
- [ ] **Step 2:** → FAIL · **Step 3:** implementieren · **Step 4:** PASS; Basis-Testlauf grün
- [ ] **Step 5: Commit** `feat(blockschaltbild): abgesetzte Bedienteile`

---

## Self-Review

1. **Spec-Abdeckung:** 1.1 → B1–B3; 1.2 → A2, A4, C3, D2, E3; 1.3 → A1–A3; 1.4 → A5, A6, A8; 1.5 → A7; 1.6 → A4; 1.7 → A9; 2 → B1, B4–B7; 3 → C1–C4; 4 → D1–D2; 5 → E1–E6; 6 → F1–F5, G1–G2. Lücken: keine.
2. **Typkonsistenz:** `Entwurf`, `EGruppe`, `schluessel`, `importAbgleichen`, `pruefumfang`, `uebernehmen` (A1) werden in A2, A3, A5, A7, E3 mit gleichem Namen genutzt; `Buchung`, `zoneZaehlung` (B4) in B6; `Marker`, `markerBilden` (C2) in C3, D2; `signaturBinden` (E6) nur dort.
3. **Verbleibende Annahmen:** Spec Abschnitt 8; Task F1 braucht die echten Herstellerdateien; C3 und F4 brauchen die Symbolliste.
4. **Review Focus:** 1 → A1, A3; 2 → A7; 3 → A2, A4, B5; 4 → E6; 5 → A6, F3.
5. **Proportion:** Der Plan nennt Signaturen, Testfälle und Dateien, keine Funktionskörper.

## Benötigte Unterlagen

1. Beispiel-Importdateien je Hersteller mit Topologie, Modulen und Signalgebern: Esser, Hekatron, Hertek, Notifier (mit Sub-Adresse wie 74.1) – für F1.
2. Beispielbild eines Blockschaltbilds und die BHE-Symbolliste als Dateien (SVG oder PNG) – für C3, F4.
3. Die Word-/Excel-Vorlagen: Meldegruppenverzeichnis, Geräteaufstellung, Prüfprotokoll, Unterweisungs-, Inbetriebnahme- und Übergabeprotokoll, Steuermatrix, Schallmess- und STIPA-Protokoll, Lieferschein – für E3, E4.
4. Firmenlogo (PNG oder SVG) – für E2.
5. Beispiele für Pläne (PDF und Bild), einmal mit eingezeichneten Meldern – für C1, C3.
6. Eine echte Esser-Ereignisspeicher-Datei mit Auslösungen über mehrere Melder – für A6.
7. Antworten: Bedeutung ZB (Zwischenboden oder Doppelboden), `entfällt`-Verhalten beim Abschluss, Freigabe der Katalog-Streichliste (A9).
