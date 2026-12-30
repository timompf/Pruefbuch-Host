# Termine über mehrere Tage – Umsetzungsplan

> Umsetzung mit superpowers:executing-plans, Schritt für Schritt, Test zuerst.

**Ziel:** Tagesplan nach Arbeitszeit, von–bis, Folgetermine und mehrere Arten in allen Termin-Fenstern und Ansichten.

**Aufbau:** Rechenregeln rein in `web/js/terminplan.js` (nutzt `notdienst.js` und `terminarten.js`), Bedienung als ein Baustein in `web/js/terminzeit.js`, die drei Dialoge und alle Listen nutzen beide.

**Entwurf:** `docs/superpowers/specs/2026-12-30-termine-mehrtaegig-design.md`

## Rahmen
- Deutsch, kein Build, keine neuen Abhängigkeiten, Ausgaben über `esc()`, Tippflächen am Handy 44 px, Schrift ab 12 px.
- Feldkennungen `f-…` und `te-…` der Dialoge bleiben (Tests, Fokus). Versionsnummer nicht ändern.

## Besonders prüfen
1. Alter mehrtägiger Termin ohne `tage` (Urlaub) zeigt weiter jeden Tag.
2. Zeitraum verkürzt oder verschoben: Abweichungen außerhalb verschwinden.
3. Erster Tag liegt auf Samstag oder Feiertag.
4. Laufender mehrtägiger Termin: weder „überfällig“ noch „nicht erledigt“, heute mit der Zeit von heute.
5. Letzter Folgetermin gelöscht: keine Angabe „1 von 1“.

### Aufgabe 1: Rechenregeln
**Dateien:** `web/js/terminplan.js`, `web/js/terminarten.js`, Test `tests/terminplan_test.mjs`
**Liefert:** `tagesplan(t, E)` → `[{ tag, an, von, bis, grund, eigen, std }]`, `amTagPlan(t, tag, E)` → Eintrag oder null, `naechsterTag(t, ab, E)`, `summe(plan)` → `{ tage, stunden }`, `planFelder(t, E)` → bereinigte Felder oder Fehler, `belegt(termine, { techniker, id, tag, von, bis }, E, schl)`, `folgeStand(termine)` → Map; in `terminarten.js` `artenVon`, `artText`, `artenOrdnen`, `folgtHeute`.
- [ ] Test schreiben, rot sehen, umsetzen, grün, Commit

### Aufgabe 2: Fachregeln
**Dateien:** `fach.js` (`quartalStatus`, `faelligVon`, `quartalsTermine`), `angaben.js` (`termineBeimAbschluss(termine, heute, teil)`), `meinliste.js`, `kette.js`, Tests `fach_test`, `angaben_test`, `meinliste_test`
- [ ] Test schreiben, rot sehen, umsetzen, grün, Commit

### Aufgabe 3: Baustein und Dialoge
**Dateien:** `web/js/terminzeit.js`, `kern.js` (`optional`), `app.js`, `termine.js`, `listen.js`, `web/app.css`, `web/sw.js`, Test `tests/browser_termine_mehrtaegig.py`
- [ ] Test schreiben, rot sehen, umsetzen, grün, Commit

### Aufgabe 4: Anzeigen
**Dateien:** Kalender und Listen in `listen.js`, `app.js`, `anlage.js`, `kunde.js`, `auftrag.js`, `termine.js`, `phasenteile.js`, `meinbereich.js`
- [ ] Test erweitern, rot sehen, umsetzen, grün, Commit

### Aufgabe 5: Anleitung, Vorgaben, Prüfung
**Dateien:** `web/wiki.json`, `docs/VORGABEN.md`, `docs/TODO.md`, `AENDERUNGEN.md`
- [ ] design-critique, design-review, accessibility-review über alle Termin-Ansichten (PC, Handy, quer, dunkel, 130 % Schrift), Funde beheben
- [ ] `bash tests/alle.sh --browser`, Abschlussprüfung des Zweigs, Pull Request
