# Version 1.5.3 – Oberfläche, Reiter, Kopplungscode für Administratoren – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Alle Punkte der To-Do außer Lagerverwaltung als Version 1.5.3 umsetzen (Reiter, Vorgänge, Karten am Handy, feste Raster, Wischen, „Meine Geräte“, Admin-Kopplung ohne Freigabe) und als ZIP + APK ausliefern.

**Architecture:** Oberfläche bleibt Vanilla-JS ohne Build. Zwei neue Module: `web/js/karten.js` (Beschriftung der Tabellenzellen für die Kartenansicht) und `web/js/wischen.js` (Reiterwechsel per Wischen); Gestaltung in `web/app.css`. Router/Menü in `web/js/app.js`. Server-Änderung nur in `lib/kopplung.py` (`anfrage_neu`, `anfrage_stellen`).

**Tech Stack:** Python 3.8+ (Server Standardbibliothek), Vanilla-JS-Module, CSS Grid, Playwright + `/usr/bin/google-chrome` für Browsertests.

**Spec:** `docs/superpowers/specs/2026-12-05-oberflaeche-1.5.3-design.md`

## Global Constraints

- Version `1.5.3` in `server.py` und `geraet.py` (versionCode 10503), `web/sw.js` `STAND = 'servicebuch-1.5.3'`; neue JS-Dateien in die Offline-Liste von `sw.js`.
- Handy-Grenze `max-width:700px`.
- Rechte unverändert (`F.darf`, `F.darfTaetig`); Druck/Protokolle unverändert.
- Hauptmenü genau: Kalender · Termine · Übersicht · Vorgänge · Wiki · Listen · Statistik · Einstellungen; Startseite bleibt `#/` (Übersicht).
- Vorgänge-Unterreiter genau: Aufträge · Instandsetzung · Errichtung · Inbetriebnahme · Abnahme / SV · Übergabe / Unterweisung (Kennungen `auftraege`, `instandsetzung`, `errichtung`, `ibn`, `abnahme`, `uebergabe`).
- Tab „Meine Geräte“ mit Route-Kennung `geraet`.
- Ausnahmen vom Kartenlayout: `table.matrix`, `.mzeile`, Wiki-Tabellen, Import-Vorschauen (`importe.js`, `kundenimport.js`), Kalender; sie scrollen nur in ihrem Rahmen.
- Leere Zelle/Angabe zeigt „–“ und behält ihren Platz.
- Oberflächentexte deutsch im bestehenden Stil; keine Großbuchstaben-Beschriftungen.
- Alle bestehenden Tests bleiben grün; Änderungen in `Änderungen ab 1.5.1.md` (PC, Ordner Claude).

## Review Focus

1. Tabelle mit `colspan`-Zeilen oder Zeilen ohne `td` (z. B. Leerzeile „Keine …“) → Karte bricht nicht, Beschriftung verrutscht nicht (Test in Task 5).
2. Teil-Neuzeichnen einer Liste (Suche tippen) → neue Zeilen sind wieder beschriftet (MutationObserver; Test in Task 5).
3. Wischen beginnt auf einer seitlich scrollbaren Matrix oder im Unterschriftfeld → kein Reiterwechsel (Test in Task 9).
4. Lesezeichen `#/auftraege`, `#/einsaetze`, `#/maengel` → landen auf der neuen Seite ohne zusätzlichen Verlaufseintrag (Test in Task 3).
5. Administrator mit schon offener Anfrage fordert erneut an → 409 wie bisher, keine zweite Anfrage (Test in Task 2).

---

### Task 1: Version, Testgerüst

**Files:**
- Modify: `server.py`, `geraet.py` (VERSION), `web/sw.js` (STAND)
- Create: `tests/mit_server.py`, `tests/browser_layout.py`

**Interfaces:**
- Produces: `python tests/mit_server.py <test.py> [args…]` – kopiert das Repo (ohne `.git`, `daten`) in ein Temp-Verzeichnis, schreibt `einstellungen.json` mit freiem `port`, `https_port: 0`, `daten: "daten"`, startet `server.py`, wartet auf `/api/status`, ruft `python <test.py> http://localhost:<port> [args…]`, beendet den Server, gibt den Exit-Code des Tests zurück.
- Produces: `tests/browser_layout.py URL [abschnitt …]` mit `einrichten(pg) -> dict` (Admin „anna“/„geheim123“, Datenübernahme `pruefbuch_sicherung.json`, per `import('/js/speicher.js')` Kunde „Kunde mit einem sehr langen Namen für die Prüfung der Kartenansicht GmbH“ (Nr. 99001, Objekt ohne Straße, Anlage `bez` „Brandmeldeanlagenhauptverteilerschrank“, ohne Techniker), Termin, Mangel, Einsatz, Auftrag), `ABSCHNITTE: dict[str, Callable[[ctx, dict], None]]`, `fehler: list[str]`, Exit 1 bei Fehlern. Ohne Argument laufen alle Abschnitte.

- [ ] **Step 1:** `tests/mit_server.py` schreiben; `tests/browser_layout.py` mit `einrichten` und Abschnitt `start` (prüft nur `h1` „Übersicht“ sichtbar).
- [ ] **Step 2:** Run `python tests/mit_server.py tests/browser_layout.py start` → Expected: `0 Fehler`, Exit 0.
- [ ] **Step 3:** Version 1.5.3 setzen. Run `grep -n '^VERSION' server.py geraet.py; grep -n STAND web/sw.js` → Expected: 1.5.3 überall.
- [ ] **Step 4:** Commit „1.5.3: Version, Testgerüst“.

### Task 2: Kopplungscode für Administratoren ohne Freigabe

**Files:**
- Modify: `lib/kopplung.py` (`anfrage_neu`, `host_anfragen`, `host_offen`, `anfrage_stellen`), `web/js/einstellungen.js` (`A.kcNeu`), `web/js/app.js` (Antwort von `SP.geraetAnfragen`)
- Test: `tests/sicherheit_test.py` (neuer Fall)

**Interfaces:**
- Produces: `anfrage_neu(d, b, name, bemerkung, abhol="") -> tuple[str, str]` = `(id, status)`; `status` ist `"frei"` für `S.STUFE[b["rolle"]] >= 3`, sonst `"offen"`. Antworten `POST /api/kopplung/anfragen` und `POST /api/hub/anfrage` enthalten zusätzlich `"status"`.
- Produces: `anfrage_stellen(x)` liefert bei `status == "frei"` das Ergebnis von `anfrage_pruefen()` (`{"status": "gekoppelt", …}`).

- [ ] **Step 1: Failing test** – Fall `admin_koppelt_ohne_freigabe` in `tests/sicherheit_test.py`:
```python
@fall
def admin_koppelt_ohne_freigabe():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("paula",))
        s, x = req(U.host, "/api/kopplung/anfragen", {"name": "Admin-Handy"}, U.A)
        pruefe(s == 200 and x.get("status") == "frei", "Administrator: Anfrage sofort freigegeben", x)
        s, x2 = req(U.host, "/api/kopplung/anfragen", {"name": "noch eins"}, U.A); pruefe(s == 409, "weiter nur eine Anfrage je Konto", x2)
        a = [r for r in req(U.host, "/api/kopplung/anfragen", None, U.A)[1]["liste"] if r["id"] == x["id"]][0]
        pruefe("selbst" in (a["von"] or "") and "Administrator" in a["von"], "Liste: selbst freigegeben (Administrator)", a)
        s, c = req(U.host, "/api/kopplung/anfragen/" + x["id"], {"aktion": "abholen"}, U.A); pruefe(s == 200 and len(c.get("code") or "") == 8, "Code sofort abholbar", c)
        s, y = req(U.host, "/api/kopplung/anfragen", {"name": "Paula-Handy"}, U.tok["paula"]); pruefe(s == 200 and y.get("status") == "offen", "Projektleiterin wartet weiter auf Freigabe", y)
        U.start_geraet("G1")
        req(U.host, "/api/kopplung/anfragen/" + x["id"], {"aktion": "zurueck"}, U.A)   # erste Anfrage ist schon abgeholt; neue vom Gerät
        s, z = req(U.url("G1"), "/geraet/anfragen", {"adresse": U.host, "login": "admin", "passwort": PW["admin"], "name": "Tablet Ada"})
        pruefe(s == 200 and z.get("status") == "gekoppelt" and req(U.url("G1"), "/geraet/status")[1]["gebunden"] == "Ada Admin", "Gerät mit Admin-Konto koppelt sofort", z)
    finally:
        U.ende()
```
- [ ] **Step 2:** Run `python tests/sicherheit_test.py admin_koppelt_ohne_freigabe` → Expected: `FEHL admin_koppelt_ohne_freigabe … Administrator: Anfrage sofort freigegeben`.
- [ ] **Step 3:** Implementieren: in `anfrage_neu` Status/`von`/`entschieden` setzen, Verlauf „Kopplungscode angefordert und selbst freigegeben (Administrator)“; beide Aufrufer geben `status` zurück; `anfrage_stellen` ruft bei `frei` sofort `anfrage_pruefen()`.
- [ ] **Step 4:** Run `python tests/sicherheit_test.py admin_koppelt_ohne_freigabe vier_augen_bei_kopplungsantrag` → Expected: beide `ok`.
- [ ] **Step 5:** Oberfläche: `A.kcNeu` ruft bei `status === 'frei'` direkt die Abhol-Logik von `A.kcAbholen` (gleiche Rückfrage, Code-Dialog); `app.js`: Ergebnis `status === 'gekoppelt'` aus `SP.geraetAnfragen` → `SP.lokalVerwerfen()` und `anmeldung('Gekoppelt. Dieses Gerät gehört jetzt zum Konto von … – bitte mit dessen Passwort anmelden.')` statt `anfrageSeite`. Hinweistext im Dialog „Kopplungscode anfordern“ ergänzen: Administratoren erhalten den Code sofort.
- [ ] **Step 6:** Run `python tests/kopplung_test.py && python tests/sicherheit_test.py` → Expected: beide bestanden.
- [ ] **Step 7:** Commit „1.5.3: Administratoren erhalten den Kopplungscode ohne Freigabe“.

### Task 3: Hauptmenü, Vorgänge, Weiterleitungen

**Files:**
- Modify: `web/js/app.js` (`MENUE`, `zeigen`, Aktiv-Markierung, `auftraegeListe` → `vorgaengeAnsicht`, `maengelListe` entfernen), `web/js/einsatz.js` (`einsaetzeListe` entfernen bzw. nicht mehr routen), `web/js/listen.js` (Export `berichtWaehlen(k)`), `tests/browser_v14.py` (#autab → Links), `tests/browser_ablauf.py` (`#/maengel`)
- Test: `tests/browser_layout.py` Abschnitt `navigation`

**Interfaces:**
- Produces: Route `#/vorgaenge/<unter>`; `VGTAB = [['auftraege','Aufträge'],['instandsetzung','Instandsetzung'],['errichtung','Errichtung'],['ibn','Inbetriebnahme'],['abnahme','Abnahme / SV'],['uebergabe','Übergabe / Unterweisung']]`; Arten je Unterreiter `{instandsetzung:['instandsetzung','stoerung'], errichtung:['errichtung'], abnahme:['abnahme','sv'], uebergabe:['uebergabe','unterweisung']}`; Reiterleiste `<nav class="reiterleiste" id="vgtab">` mit `<a href="#/vorgaenge/<k>" data-t="<k>">`, aktiver Eintrag `class="aktiv" aria-current="page"`.
- Produces: `listen.js` `export function berichtWaehlen(k: string): void` (setzt `LI.bericht`).

- [ ] **Step 1: Failing test** – Abschnitt `navigation` (1400 px): Texte von `.kopf nav a` == `["Kalender","Termine","Übersicht","Vorgänge","Wiki","Listen","Statistik","Einstellungen"]`; `#/vorgaenge` zeigt `#vgtab a` mit den sechs Texten, `aria-current` auf „Aufträge“; `#/vorgaenge/instandsetzung` listet den Test-Einsatz (Art Instandsetzung), `#/vorgaenge/errichtung` nicht; `#/vorgaenge/ibn` zeigt Tabelle „Inbetriebnahme-Prüfungen“ oder `p.leer`; `goto #/auftraege` → `location.hash == '#/vorgaenge/auftraege'` und `history.length` unverändert gegenüber vorher+1; ebenso `#/einsaetze` → `#/vorgaenge/instandsetzung`, `#/maengel` → `#/listen` mit Bericht „Offene Mängel“; `#/einsatz/<id>` markiert „Vorgänge“ aktiv.
- [ ] **Step 2:** Run `python tests/mit_server.py tests/browser_layout.py navigation` → Expected: Fehler „Hauptmenü …“.
- [ ] **Step 3:** Implementieren (Kopf „Vorgänge“, Knöpfe „Laufzettel (Word) einlesen“/„＋ Auftrag“ nur im Unterreiter Aufträge; Suche je Unterreiter, `AU.tab` merkt den letzten Unterreiter; Weiterleitung per `location.replace`). `import { maengelListe }`-Reste und `A.mgSuche/A.mgStatus` entfernen.
- [ ] **Step 4:** Run `python tests/mit_server.py tests/browser_layout.py navigation` → Expected: 0 Fehler.
- [ ] **Step 5:** `browser_v14.py` Zeilen 95–101 auf `#vgtab a` und neue Unterreiter umstellen (IBN-Tabelle unter `ibn`, Errichtung unter `errichtung`); `browser_ablauf.py:99` auf `#/listen`. Run `python tests/mit_server.py tests/browser_v14.py && python tests/mit_server.py tests/browser_ablauf.py && python tests/mit_server.py tests/browser_neu12.py && python tests/mit_server.py tests/browser_v13.py` → Expected: alle ohne Fehler.
- [ ] **Step 6:** Commit „1.5.3: Hauptmenü neu, Reiter Vorgänge, Mängel nur an der Anlage und unter Listen“.

### Task 4: „Meine Geräte“

**Files:**
- Modify: `web/js/einstellungen.js` (`TABS`, `geraet(c)`, Hinweistexte), `web/js/app.js` (Hinweise Zeile 49/50/72)
- Test: `tests/browser_layout.py` Abschnitt `meinegeraete`

- [ ] **Step 1: Failing test** – `#/einstellungen/geraet`: `.seitenmenue a.aktiv` Text „Meine Geräte“; kein Text „Dieses Gerät“ in `.seitenmenue`; `h2` in Reihenfolge `["Meine Geräte", "Dieses Gerät"]`; unter „Meine Geräte“ (Browser am Server) die `h3` „Meine gekoppelten Geräte“, „Meine angemeldeten Geräte“, „Android-App koppeln“; unter „Dieses Gerät“ „Darstellung“, „Automatisch abmelden“, „Gerät weitergeben“.
- [ ] **Step 2:** Run → Expected: Fehler „Meine Geräte“.
- [ ] **Step 3:** Implementieren: Tab-Text; `geraet(c)` ordnet: `h2 Meine Geräte` (gekoppelte, angemeldete Geräte, App koppeln – nur wo bisher sichtbar), `h2 Dieses Gerät` (bisheriger Statusblock, Gerätedaten `#gt-hub`, Datenumfang, Bereinigen, Darstellung, Automatisch abmelden, Abgleich ohne Netz, Gerät weitergeben). Ids (`#gt-hub`, `#gt-frist`, `#meinehub`, `#hubanfragen`, `#meinegeraete`, `#gt-umfang`) bleiben. Alle Texte „Einstellungen › Dieses Gerät“ → „Einstellungen › Meine Geräte“ (`grep -rn "› Dieses Gerät" web` leer).
- [ ] **Step 4:** Run `python tests/mit_server.py tests/browser_layout.py meinegeraete` → 0 Fehler; `python tests/browser_kopplung.py` (startet eigene Server) und `python tests/mit_server.py tests/browser_neu12.py` → ohne Fehler.
- [ ] **Step 5:** Commit „1.5.3: Einstellungen › Meine Geräte“.

### Task 5: Karten am Handy – Mechanik und Standardraster

**Files:**
- Create: `web/js/karten.js`
- Modify: `web/app.css` (Block „Version 1.5.3: Karten“, Zeile 215 `table.liste{display:block;overflow-x:auto}` ersetzen), `web/js/app.js` (Import von `karten.js` beim Start), `web/sw.js` (Offline-Liste), Ausnahmen mit `class="… breit"`: `web/js/wiki.js:33`, `web/js/importe.js:392`, `web/js/kundenimport.js:40,50,54,67`
- Test: `tests/browser_layout.py` Abschnitt `karten`

**Interfaces:**
- Produces: `karten.js` `export function beschriften(wurzel: ParentNode): void` – für jedes `table.liste` unter `wurzel`: `td` erhält `data-l` = `textContent.trim()` des `th` gleicher Spaltenposition (Spaltenzählung über `colSpan`), `td` unter leerem `th` erhält Klasse `aktion`; `td` mit `colSpan > 1` erhält Klasse `voll`. Beim Laden: `beschriften(document)` und `MutationObserver(document.body, {childList, subtree})`, der hinzugefügte Tabellen/Zeilen beschriftet.
- Produces (CSS ≤ 700 px, `table.liste:not(.breit)`): `thead` visuell verborgen; `tr` = Karte (`display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr)`); 1. `td` und `.aktion`/`.voll` über beide Spalten; `td[data-l]::before` = Beschriftung; `td:empty::after{content:'–'}`.

- [ ] **Step 1: Failing test** – Abschnitt `karten` (390 px) über alle Seiten aus `SEITEN` (Hauptmenü, Vorgänge-Unterreiter, Einstellungen-Tabs, Anlagen-Reiter von `a1` und der Testanlage, Einsatz, Prüfungsliste): je `table.liste:not(.breit)` mit `thead`: jede `tbody tr` mit `td` hat `display:grid`, jede `td` hat `data-l`; Tabelle `scrollWidth <= clientWidth`; nach Eingabe in die Suche auf `#/vorgaenge/auftraege` (Teil-Neuzeichnen) gilt dasselbe; Zeile mit `td[colspan]` hat Klasse `voll`.
- [ ] **Step 2:** Run → Expected: Fehler „nicht als Karte“.
- [ ] **Step 3:** `karten.js` und CSS implementieren; Ausnahmen mit `breit` markieren, ihr Rahmen `.tabelle-rahmen` scrollt (`overflow-x:auto`).
- [ ] **Step 4:** Run `python tests/mit_server.py tests/browser_layout.py karten` → Expected: 0 Fehler.
- [ ] **Step 5:** Commit „1.5.3: Listen am Handy als Karten“.

### Task 6: Eigene Raster der Hauptlisten

**Files:**
- Modify: `web/app.css` (Klassen `k-ue`, `k-termin`, `k-mangel`, `k-einsatz`, `k-auftrag`, `k-pruef`, `k-dok`, `k-mg`, `k-benutzer` mit `grid-template-areas`), Tabellen-Klassen in `web/js/app.js:347,468`, `web/js/anlage.js:135,471,482,535,546,556,648,660`, `web/js/einsatz.js:67`, `web/js/einstellungen.js:37,39`, `web/js/listen.js` (Bericht „Offene Mängel“ → `k-mangel`, falls Spalten passen, sonst Standardraster)
- Test: `tests/browser_layout.py` Abschnitt `raster`

**Interfaces:**
- Consumes: `data-l`/`.aktion` aus Task 5.
- Produces: Raster gemäß Spec 5.6, Tabelle „eigene Raster“ (Areas je Klasse in Lesereihenfolge).

- [ ] **Step 1: Failing test** – Abschnitt `raster` (390 px): für jede der neun Listen mit ≥ 2 Zeilen: für jede Spaltenbeschriftung ist die Position (`offsetLeft` relativ zur Karte, gerundet) in allen Karten gleich, auch wenn der Wert leer ist (Testkunde ohne Techniker/Straße); Übersicht: die vier Quartalszellen haben gleiche Breite und liegen in einer Zeile.
- [ ] **Step 2:** Run → Expected: Fehler bei `k-ue` (Klasse fehlt / Positionen ungleich).
- [ ] **Step 3:** Klassen setzen, Areas in CSS definieren.
- [ ] **Step 4:** Run `python tests/mit_server.py tests/browser_layout.py karten raster` → Expected: 0 Fehler.
- [ ] **Step 5:** Commit „1.5.3: feste Raster der Hauptlisten am Handy“.

### Task 7: Feste Datenblöcke, Schrift im Kasten, Tablet ohne Überlauf

**Files:**
- Modify: `web/js/anlage.js` (`uebersicht`: Kunde/Objekt/Anlage als `dl.daten` mit fester Zeilenfolge und „–“), `web/js/einsatz.js` (Kopf `p.esauftrag` → `dl.daten`), `web/app.css` (`dl.daten` Raster, `overflow-wrap:anywhere` für `td, dd, .karte, .kachel, h1, h2, h3`, Knöpfe umbrechend außer `.mini`/`.chip`, `.marke`/`.chip` einzeilig mit Auslassung, Aktionsspalte > 700 px untereinander, Kacheln gleich hoch)
- Test: `tests/browser_layout.py` Abschnitte `ueberlauf`, `datenblock`

- [ ] **Step 1: Failing test** – `ueberlauf`: Breiten 360, 390, 768, 1024, 1400 × `SEITEN`: `documentElement.scrollWidth <= clientWidth`; kein Blattelement außerhalb der Ausnahmen (und nicht `option`) mit `scrollWidth > clientWidth + 1` bei `overflow-x: visible`; kein Element ragt über den rechten Rand des Fensters (außer in seitlich scrollbaren Leisten/Rahmen). `datenblock`: Anlage-Übersicht der Testanlage: `dl.daten` der Karte „Objekt“ hat `dt` „Straße“, „Fahrzone“ mit `dd` „–“; Position des `dt` „Ort“ gleich wie bei Anlage `a1`.
- [ ] **Step 2:** Run → Expected: Fehler bei 1024 px „Anlage › Mängel“ und `datenblock`.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** Run `python tests/mit_server.py tests/browser_layout.py ueberlauf datenblock karten raster` → Expected: 0 Fehler.
- [ ] **Step 5:** Commit „1.5.3: feste Datenblöcke, keine überstehende Schrift“.

### Task 8: Handy-Menü und Kalender am Handy

**Files:**
- Modify: `web/js/app.js` (`rahmen()`: Knopf `#menue-knopf` mit `aria-expanded`/`aria-controls="hauptmenue"`, `A.menueUmschalten`, Schließen bei Navigation/Escape/Klick daneben), `web/js/listen.js` (`kalenderAnsicht`: Tag als Knopf `data-a="kaTag" data-d`, Punkte `.kpunkt`, „+n“, Tagesliste `#ka-tag`), `web/app.css`
- Test: `tests/browser_layout.py` Abschnitte `menue`, `kalender`

**Interfaces:**
- Produces: `KA.tag` (gewählter Tag, Standard heute im aktuellen Monat, sonst 1.), `A.kaTag(el)`.

- [ ] **Step 1: Failing test** – `menue` (390 px): `.kopf nav` unsichtbar, `#menue-knopf` sichtbar mit `aria-expanded="false"`; Klick → Feld mit 8 Links in 3 Spalten (`getComputedStyle(nav).gridTemplateColumns` hat 3 Werte), `aria-expanded="true"`; Klick auf „Vorgänge“ → Hash `#/vorgaenge/…`, Feld geschlossen; Escape schließt. 1400 px: Knopf unsichtbar, `nav` sichtbar. `kalender` (390 px): `table.kalender` `scrollWidth <= clientWidth`; Tag mit Testtermin hat `.kpunkt`; Klick auf den Tag → `#ka-tag` zeigt den Termin als `.kterm`; 1400 px: Termine stehen wie bisher im Tag.
- [ ] **Step 2:** Run → Expected: Fehler „Menü-Knopf fehlt“.
- [ ] **Step 3:** Implementieren (am PC Kalender unverändert; `min-width:700px` nur > 700 px).
- [ ] **Step 4:** Run `python tests/mit_server.py tests/browser_layout.py menue kalender ueberlauf` → Expected: 0 Fehler.
- [ ] **Step 5:** Commit „1.5.3: Menü am Handy, Kalender am Handy“.

### Task 9: Wischen

**Files:**
- Create: `web/js/wischen.js`
- Modify: `web/js/app.js` (Import), `web/sw.js` (Offline-Liste)
- Test: `tests/browser_layout.py` Abschnitt `wischen`

**Interfaces:**
- Produces: `wischen.js` `export function ziel(start: Element): Element|null` (erste Leiste `.reiterleiste, .unterreiter, .seitenmenue:not(.wikinav)` in `#haupt`, oder `null`, wenn `start` in einer Ausnahme liegt: `input, textarea, select, canvas, .sigflaeche, table.matrix, .mzeile, .breit, dialog[open], .kopf` oder in einem Vorfahren mit `scrollWidth > clientWidth` und `overflow-x` `auto|scroll`); Auslösung |dx| ≥ 60, |dx| > 2·|dy|, < 600 ms, nur `pointerType === 'touch'`; Wechsel per `click()` auf Nachbar von `.aktiv`/`[aria-current]`, kein Umlauf.

- [ ] **Step 1: Failing test** – `wischen` (390 px, `has_touch=True`-Kontext): Hilfsfunktion `wisch(pg, selector, dx)` erzeugt `pointerdown/pointermove/pointerup` mit `pointerType:'touch'` per `dispatchEvent`; auf `#/anlage/a1/uebersicht` `wisch('#haupt .kacheln', -120)` → Hash `#/anlage/a1/technik`; `+120` → zurück `uebersicht`; auf erstem Reiter `+120` → bleibt; auf `#/anlage/a1/matrix` in `table.matrix` → kein Wechsel; `#/vorgaenge/auftraege` `-120` → `#/vorgaenge/instandsetzung`; senkrechte Bewegung (dx 30, dy 200) → kein Wechsel.
- [ ] **Step 2:** Run → Expected: Fehler „kein Reiterwechsel“.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** Run `python tests/mit_server.py tests/browser_layout.py wischen` → Expected: 0 Fehler.
- [ ] **Step 5:** Commit „1.5.3: Reiterwechsel per Wischen“.

### Task 10: Gesamtlauf, Dokumentation, Auslieferung

**Files:**
- Modify: `web/js/einstellungen.js` („Neu in 1.5.3“ unter Über), `LIES MICH.txt` (Abschnitt 1.5.3), `PRUEFBERICHT.txt` (Kurzabschnitt 1.5.3 mit Testlauf), `.github/workflows/android.yml` (falls nötig nichts), PC: `Änderungen ab 1.5.1.md`, `Lastenhefte/To-Do.txt` (erledigte Punkte markieren)

- [ ] **Step 1:** Run alle Tests: `python tests/server_test.py && python tests/server_test_v14.py && python tests/kopplung_test.py && python tests/sicherheit_test.py && node tests/fach_test.mjs && node tests/kundenplan_test.mjs && node tests/leser_test.mjs` und jeden `tests/browser_*.py` (über `mit_server.py`, bzw. direkt bei `browser_kopplung.py`/`browser_v152.py`) → Expected: alle ohne Fehler.
- [ ] **Step 2:** Screenshots 390 px von Übersicht, Vorgänge, Anlage › Mängel, Kalender, Menü offen prüfen (Augenschein).
- [ ] **Step 3:** Doku schreiben, Commit „1.5.3: Dokumentation“.
- [ ] **Step 4:** Nach Freigabe des Nutzers auf `main` übertragen → CI baut APK + ZIP (Release v1.5.3); ZIP + APK nach `Claude/`, 1.5.2 nach `Vergangene versionen`; `Änderungen ab 1.5.1.md` ergänzen; To-Do markieren.
