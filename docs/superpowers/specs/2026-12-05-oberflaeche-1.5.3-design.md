# Version 1.5.3 – Oberfläche, Reiter, Kopplungscode für Administratoren

Stand 05.12.2026 · Quelle: `Lastenhefte/To-Do.txt` (alle Punkte außer „Lastenheft Lagerverwaltung einbauen“, das folgt als eigenes Vorhaben 1.6.0)

## 1. Anlass und Ziel

Techniker arbeiten überwiegend am Handy (Android-App, WebView). Heute scrollt dort fast jede Liste seitlich, Hauptmenü und Reiterleisten
laufen über den Rand, Angaben verrutschen je nach Inhalt. Ziel: alles im festen Raster, nichts scrollt seitlich (außer Matrizen und
ausdrücklichen Ausnahmen), eine fehlende Angabe verschiebt nichts, Schrift bleibt in ihrem Kasten. Dazu neue Reihenfolge der Reiter,
Einsätze und Aufträge zusammen unter „Vorgänge“, „Dieses Gerät“ umbenannt, Administratoren koppeln ohne Freigabe.

Messung vorher (Beispieldaten, 390 px): Listen 396–883 px breit bei 370 px Platz; Kalender 700 px; bei 1024 px ragt Anlage › Mängel
104 px über die Seite (Knöpfe abgeschnitten), Anlagentechnik ebenso.

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**
1. Hauptmenü: Kalender · Termine · Übersicht · Vorgänge · Wiki · Listen · Statistik · Einstellungen (Lager kommt mit 1.6.0 nach Vorgänge).
2. „Mängel“ nicht mehr im Hauptmenü; Mängel bleiben an der Anlage (Reiter) und unter Listen › Offene Mängel.
3. Reiter „Vorgänge“ = bisherige Seiten Einsätze + Aufträge mit Unterreitern.
4. Listen am Handy (≤ 700 px) als Karten mit festem Raster; am PC/Tablet Tabellen ohne Überlauf.
5. Feste Raster für Kopfzeilen, Datenblöcke und Kacheln: fehlende Angaben lassen ihren Platz leer („–“), nichts rückt nach.
6. Keine überstehende Schrift auf allen geprüften Seiten und Breiten.
7. Seitliches Wischen wechselt Reiter bzw. Schritte.
8. Einstellungen › „Dieses Gerät“ heißt „Meine Geräte“.
9. Administrator fordert einen Kopplungscode an → sofort freigegeben.

**Nicht-Ziele**
- Lagerverwaltung (1.6.0).
- Neues Farb- oder Schriftkonzept; Gestaltung bleibt (Akzent, Schriften, Hell/Dunkel, Farbschemata).
- Druck/Protokolle (`protokoll.js`, Druckansichten) – unverändert.
- Reiter innerhalb der Anlage („Einsätze“, „Notizen und Aufträge“) bleiben, wie sie sind.
- Startseite nach der Anmeldung bleibt „Übersicht“.

**Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)**
- Angaben, die am Handy nur noch nach Antippen sichtbar sind.
- Karten, deren Zeilen je nach Inhalt springen (gleiche Angabe steht in jeder Karte an derselben Stelle).
- Wischen, das beim Bedienen von Matrix, Unterschriftfeld, Eingabefeld oder seitlich scrollbaren Bereichen ungewollt den Reiter wechselt.
- Gebrochene Links/Lesezeichen auf `#/einsaetze`, `#/auftraege`, `#/maengel`.
- Bestehende Tests schlagen fehl.

## 3. Rahmenbedingungen

- Vanilla-JS-Module ohne Build (`web/js/*.js`), eine CSS-Datei `web/app.css`; Android-WebView und Desktop-Browser.
- Handy-Grenze bleibt `max-width:700px` (bestehende Regeln in `app.css` ab Zeile 207).
- Neue JS-Dateien in `web/sw.js` (Offline-Liste) eintragen, `STAND` auf `servicebuch-1.5.3`.
- Rechte unverändert (`F.darf`, `F.darfTaetig`).
- Server-Änderung nur in `lib/kopplung.py` (`anfrage_neu`); Tests in `tests/kopplung_test.py` bzw. `tests/sicherheit_test.py` ergänzen.
- Alle bestehenden Tests (`tests/*.py`, `tests/*.mjs`, `ci/smoke.py`) bleiben grün; Browser-Tests, die über `#/einsaetze`, `#/auftraege`,
  `#/maengel` oder „Dieses Gerät“ navigieren, werden auf die neuen Wege angepasst.

## 4. Ansätze (Listen am Handy)

| | Ansatz | Abwägung |
|---|---|---|
| **A (gewählt)** | Zeile wird am Handy zur Karte mit festem Raster; Tabelle bleibt am PC | jede Angabe fester Platz, nichts versteckt; Raster je Liste festlegen |
| B | Spalten nach Wichtigkeit ausblenden, Antippen zeigt Rest | schnell; Angaben versteckt, Breiten springen |
| C | Zellen stapeln (2–3 zusammengefasste Spalten) | Mittelweg; Spalten springen weiter |

Nutzer: „A, wir können aber bei Kalender oder anderen Tabellen Ausnahmen machen.“

## 5. Entscheidungen im Einzelnen

### 5.1 Hauptmenü
- `MENUE` (app.js): `#/kalender` Kalender, `#/termine` Termine, `#/` Übersicht, `#/vorgaenge` Vorgänge, `#/wiki` Wiki, `#/listen` Listen,
  `#/statistik` Statistik, `#/einstellungen` Einstellungen.
- Aktiv-Markierung: `#/vorgaenge/...` markiert „Vorgänge“; `#/einsatz/<id>` ebenfalls „Vorgänge“.
- **Handy (≤ 700 px):** `nav` ausgeblendet; Knopf „Menü“ in der Kopfzeile (`aria-expanded`, `aria-controls`) öffnet ein Feld mit allen
  Einträgen im Raster mit 3 Spalten, gleich hohe Felder, Text darf umbrechen, aktiver Eintrag markiert. Schließt bei Auswahl, Escape,
  Tippen daneben. Kopfzeile am Handy: Marke | Menü | Abgleich-Chip | Abmelden (Raster wie heute).

### 5.2 Vorgänge
- Route `#/vorgaenge/<unter>`; `unter` ∈ `auftraege` (Standard) · `instandsetzung` · `errichtung` · `ibn` · `abnahme` · `uebergabe`.
- Unterreiter (Reiterleiste wie heute `#autab`, aber als Links mit `href`, damit Zurück-Taste und Wischen funktionieren):

| Unterreiter | Inhalt |
|---|---|
| Aufträge | bisherige Aufträge-Ansicht (Filter Offene/Abgeschlossene/Archiv/Alle/Interne, Suche, „Laufzettel (Word) einlesen“, „＋ Auftrag“) |
| Instandsetzung | Einsätze `instandsetzung` + `stoerung` |
| Errichtung | Einsätze `errichtung` |
| Inbetriebnahme | Inbetriebnahme-Prüfungen (bisherige Tabelle im IBN-Reiter) |
| Abnahme / SV | Einsätze `abnahme` + `sv` |
| Übergabe / Unterweisung | Einsätze `uebergabe` + `unterweisung` |

- Einsatz-Unterreiter: Suche + `einsaetzeTabelle(filter, suche)` (Spalten Datum, Art, Titel, Anlage, Auftrag, Techniker, Stand; Auftrag
  zeigt Nummer, intern „IA…“). Hinweiszeile wie heute: angelegt wird an der Anlage oder im Auftrag unter „Vorgänge“.
- Der zuletzt gewählte Unterreiter bleibt für die Sitzung gemerkt (wie `AU.tab` heute); „Vorgänge“ im Menü öffnet ihn.
- Weiterleitungen: `#/auftraege` → `#/vorgaenge/auftraege`; `#/einsaetze` → `#/vorgaenge/instandsetzung`;
  `#/maengel` → `#/listen` mit Bericht „Offene Mängel“ (`location.replace`, kein zusätzlicher Verlaufseintrag).

### 5.3 Mängel
- Kein Menüeintrag; `maengelListe` entfällt als eigene Seite (Weiterleitung oben). Listen › Offene Mängel bleibt Standardbericht.

### 5.4 Einstellungen › „Meine Geräte“
- Tab-Bezeichnung „Meine Geräte“, Route-Kennung bleibt `geraet` (`#/einstellungen/geraet`).
- Reihenfolge: Meine gekoppelten Geräte · Meine angemeldeten Geräte · Android-App koppeln · Gerät weitergeben · Zwischenüberschrift
  „Dieses Gerät“ mit Darstellung, Automatisch abmelden, Abgleich ohne Netz. (Abschnitte, die heute je nach Gerät/Server fehlen, fehlen weiter.)
- Alle Texte „Einstellungen › Dieses Gerät“ → „Einstellungen › Meine Geräte“ (app.js Hinweise, einstellungen.js, LIES MICH).

### 5.5 Kopplungscode für Administratoren
- `anfrage_neu(d, b, …)`: ist `S.STUFE[b["rolle"]] >= 3`, wird die Anfrage mit `status='frei'`, `von='<Name> (selbst, Administrator)'`,
  `entschieden=jetzt` angelegt; Verlauf „Kopplungscode angefordert und selbst freigegeben (Administrator)“. Gilt für beide Wege
  (angemeldet im Browser `POST kopplung/anfragen`, Gerät ohne Anmeldung `POST hub/anfrage`).
- Browser: nach dem Anfordern als Administrator sofort `abholen` → Code anzeigen (statt „wartet auf Freigabe“).
- App/Gerät: `anfrage_stellen` prüft direkt danach einmal `anfrage_pruefen()` → koppelt sofort, sonst wie bisher Abfrage im Takt.
- Liste der Kopplungsanfragen zeigt den Eintrag mit „selbst freigegeben (Administrator)“.
- Projektleiter und alle anderen: unverändert (Freigabe durch andere Person). Fehlversuchs-Bremse, 14-Tage-Bereinigung, „eine offene
  Anfrage je Konto“ unverändert.

### 5.6 Listen als Karten (Handy ≤ 700 px)
**Mechanik**
- Neues Modul `web/js/karten.js`: `beschriften(wurzel)` setzt an jedes `td` von `table.liste` das Attribut `data-l` = Text des `th` derselben
  Spalte; `td` unter leerem `th` erhalten Klasse `aktion`. Ein `MutationObserver` auf `document.body` beschriftet neu eingefügte Tabellen
  (Seiten, Teil-Neuzeichnungen, Dialoge). Tabellen ohne `thead` bleiben ohne Beschriftung (dann nur Wertespalten).
- CSS für `table.liste:not(.breit)` ≤ 700 px: Tabelle, `tbody`, `tr` als Blöcke; `thead` nur für Bildschirmleser (visuell verborgen);
  jede Zeile eine Karte (Fläche, Linie, `--radius`, Abstand 8 px); Zellen im Raster:
  - Standardraster: 2 Spalten; 1. Zelle = Titel über die volle Breite; jede weitere Zelle: Beschriftung (`attr(data-l)`, 0,78 rem,
    gedämpft, normale Schreibweise) über dem Wert; `aktion` über volle Breite, Knöpfe im 2-Spalten-Raster.
  - Leere Zelle zeigt „–“, behält ihren Platz.
  - `tr` mit Zustandsklassen (`erledigt`, `warn`, `gewaehlt`, `storno`) färben die Karte wie heute die Zeile.
- Eigene Raster (Klasse am `table`, `grid-template-areas` per `nth-child`) für die Hauptlisten; Reihenfolge der Areas = Lesereihenfolge:

| Liste (Datei:Zeile ca.) | Klasse | Raster am Handy |
|---|---|---|
| Übersicht `app.js:347` | `k-ue` | Kunde+Nr · Q1–Q4 als Leiste mit 4 gleichen Feldern / Objekt+Anschrift (volle Breite) / Anlage · Mängel+Aufträge-Marken / Intervall · Techniker / Aktion |
| Termine `app.js:468`, Anlage `anlage.js:535` | `k-termin` | Datum · Quartal / Anlage bzw. Art (voll) / Art · Techniker / Notiz (voll) / Aktion |
| Mängel Anlage `anlage.js:482`, Bericht | `k-mangel` | Ort · Status / Mangel (voll) / Art · Festgestellt / Fotos / Aktion |
| Einsätze `einsatz.js:67`, Anlage `anlage.js:546` | `k-einsatz` | Titel (voll) / Datum · Stand / Art · Auftrag / Anlage (voll) / Techniker |
| Aufträge `app.js:515`, Anlage `anlage.js:556` | `k-auftrag` | Nummer · Stand / Titel (voll) / Datum · Vorgänge / Anlage (voll) / Positionen (voll) / Aktion |
| Prüfungen Anlage `anlage.js:471` | `k-pruef` | Art · Stand / Quartal · Datum / Techniker / Aktion |
| Dokumente/Pläne `anlage.js:648,660` | `k-dok` | Titel/Datei (voll) / Revision bzw. Planart · Stand / Größe · Hochgeladen / Aktion |
| Meldergruppen `anlage.js:135` | `k-mg` | MG · Art / Meldertyp · Melder / Text/Bereich (voll) / Primärleitung · Melderalter / Aktion |
| Benutzer `einstellungen.js:37,39` | `k-benutzer` | Name · Stand / Kürzel · Anmeldename / Rolle · Einschränkungen / Aktion |

  Alle übrigen `table.liste` nutzen das Standardraster.
- Bearbeitbare Tabellen (Eingaben in Zellen, z. B. Auftragspositionen `anlage.js:582`, Pläne `#plaf`): gleiche Karten, Eingaben 100 % breit.

**Ausnahmen (`class="breit"` oder eigene Klasse; scrollen nur innerhalb ihres Rahmens `.tabelle-rahmen`, nie die Seite)**
- Steuermatrix `table.matrix`, Melder-Matrix der Prüfung (`.mzeile`, keine Tabelle), Wiki-Tabellen (Inhalt der Nutzer),
  Import-Vorschauen (`importe.js:392`, `kundenimport.js` Vorschautabellen), Kalender (5.9), Druck/Protokolle.

**Tablet/PC (> 700 px)**
- Tabellen bleiben Tabellen; Zellen brechen um (`overflow-wrap:anywhere`), Aktionsspalte: Knöpfe untereinander statt nebeneinander.
- Anforderung: bei 768 und 1024 px kein Überlauf der Seite (Anlage › Mängel, Anlagentechnik heute zu breit).

### 5.7 Feste Raster (nichts verrutscht)
- **Datenblöcke** (Anlage › Übersicht: Kunde, Objekt, Anlage und Vertrag; Einsatz-/Auftragskopf): als `dl.daten` im 2-Spalten-Raster
  Beschriftung | Wert mit fester Zeilenfolge; fehlender Wert = „–“ statt weggelassener Zeile (heute z. B. `o?.zone ? '<br>Fahrzone …' : ''`).
  Mehrfachangaben (Ansprechpartner) bleiben Liste, jeder Eintrag im selben Raster (Name | Funktion | Telefon | E-Mail).
- **Titelzeile**: Raster `minmax(0,1fr) auto`; am Handy Knöpfe im 2-Spalten-Raster (wie heute).
- **Kacheln**: gleiche Höhe je Reihe, Inhalt oben ausgerichtet; fehlender Wert „keine/keiner“ wie heute.
- **Marken/Chips**: feste Höhe, einzeilig, zu lang → Auslassungspunkte, voller Text im `title`.
- Formularraster (`.raster`) bleibt.

### 5.8 Schrift im Kasten
- Global: `overflow-wrap:anywhere` für `td`, `dd`, `.karte`, `.kachel`, Überschriften; Knöpfe dürfen umbrechen (außer `.mini`/Chips).
- `select` höchstens 100 % breit; die aufgeklappte Optionsliste des Systems zählt nicht als Überlauf.

### 5.9 Kalender (Ausnahme mit eigener Handy-Form)
- Am Handy passt der Monat in 7 Spalten (`table-layout:fixed`, 100 % breit). Je Tag: Tageszahl, bis zu 3 Markierungen (Punkt je Termin,
  erledigt gedämpft, eigener Termin anders gefärbt), danach „+n“. Der „＋“-Knopf im Tag entfällt am Handy.
- Antippen eines Tages zeigt unter dem Monat „Termine am <Datum>“: die bisherigen Termin-Knöpfe als Liste + „＋ Termin an diesem Tag“
  (bei Recht). Gewählter Tag markiert; Standard: heute bzw. 1. des Monats.
- PC: unverändert.

### 5.10 Wischen
- Neues Modul `web/js/wischen.js`, Ereignisse am `#haupt` (Pointer-Events, nur `pointerType === 'touch'`).
- Auslösen, wenn |dx| ≥ 60 px, |dx| > 2·|dy|, Dauer < 600 ms.
- Nicht auslösen, wenn der Start liegt in: `input`, `textarea`, `select`, `canvas`, `.sigflaeche`, `table.matrix`, `.mzeile`, `.breit`,
  `dialog[open]`, `.kopf`, oder in einem Element, das seitlich scrollen kann (`scrollWidth > clientWidth` und `overflow-x` auto/scroll).
- Ziel: erste Leiste in `#haupt` aus `.reiterleiste, .unterreiter, .seitenmenue` ohne `.wikinav`. Links nach links = nächster, nach rechts =
  vorheriger Eintrag; kein Umlauf am Ende; Ausführung per `click()` auf den Eintrag (Links navigieren, Knöpfe lösen ihre Aktion aus).
- Gilt damit für Anlage, Vorgänge, Einstellungen, Prüfung und Inbetriebnahme (Schritte), Dokumente/Pläne.
- Aktiver Eintrag einer Leiste wird nach jedem Zeichnen sichtbar gescrollt (`scrollIntoView({inline:'nearest', block:'nearest'})`;
  bestehende Logik `LEISTEN` in `kern.js:198` berücksichtigen).

### 5.11 Automatische Prüfung
- Neuer Browsertest `tests/browser_layout.py` (Playwright, `/usr/bin/google-chrome`, Server mit leerem Datenordner, Beispieldaten über
  Datenübernahme `pruefbuch_sicherung.json` + per API Testdaten mit langem Kundennamen (60 Zeichen), langem Einzelwort
  („Brandmeldeanlagenhauptverteilerschrank“), leeren Feldern).
- Breiten 360, 390, 768, 1024, 1400 px; Seiten: alle Hauptmenüpunkte, alle Vorgänge-Unterreiter, alle Einstellungs-Tabs, alle Anlagen-Reiter,
  eine Prüfung, ein Einsatz, Auftragsdialog.
- Prüft: `documentElement.scrollWidth ≤ clientWidth`; kein `table.liste:not(.breit)` mit `scrollWidth > clientWidth`; kein Blattelement mit
  sichtbarer überstehender Schrift (außer in Ausnahmen und `option`); ≤ 700 px: jede Zeile einer `table.liste:not(.breit)` ist `display:grid`,
  jede `td` hat `data-l` (wenn `thead` vorhanden); gleiche Angabe steht in zwei Karten derselben Liste an derselben Rasterposition.
- Funktion: Menü-Knopf am Handy; Wischen (synthetische Touch-Pointer-Ereignisse) auf Anlage → nächster Reiter, auf Matrix → kein Wechsel;
  Weiterleitungen `#/einsaetze`, `#/auftraege`, `#/maengel`; Vorgänge-Unterreiter zeigen die richtigen Einsatzarten.
- Server: Administrator fordert Code an → Anfrage `frei`, abholbar; Projektleiter → `offen`; Gerät mit Admin-Konto koppelt ohne Freigabe.

## 6. Version und Lieferung
- Version 1.5.3 (`server.py VERSION`, Android `versionCode 10503`, `sw.js STAND`), „Neu in 1.5.3“-Zeile unter Einstellungen › Über.
- `Änderungen ab 1.5.1.md` ergänzen, To-Do-Punkte als erledigt markieren, ZIP + APK in `Claude/`, 1.5.2 nach `Vergangene versionen`.

## 7. Dem Bauenden überlassen
- Genaue Abstände, Schriftgrößen innerhalb der Karten, Farben aus vorhandenen Variablen.
- Wie die Weiterleitungen technisch im Router stehen; ob `karten.js` zusätzlich nach `zeigen()` direkt aufgerufen wird.
- Feinzuordnung der Spalten in den eigenen Rastern, solange die Reihenfolge der Tabelle oben gilt und gleiche Angaben gleich stehen.

## 8. Entscheidungen von Claude (zur Prüfung durch den Nutzer)
- Startseite bleibt „Übersicht“; Name bleibt „Übersicht“ (nicht „Kundenliste“).
- Reiter der Anlage („Einsätze“, „Notizen und Aufträge“) bleiben.
- Sechs Vorgänge-Unterreiter (Störung bei Instandsetzung, SV bei Abnahme, Unterweisung bei Übergabe).
- Reihenfolge und Zwischenüberschrift in „Meine Geräte“.
- Kalender am Handy als kompakter Monat mit Tagesliste.
- Versionsnummer 1.5.3 (Lager dann 1.6.0).
