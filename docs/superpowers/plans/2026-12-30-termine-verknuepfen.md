# Plan: Termine von Aufträgen lösen und verknüpfen

**Ziel:** Ein Termin trägt eine Liste von Arbeiten (Art, Anlagen, Auftrag, Schritt, Quartal); jede Stelle zeigt nur, was sie betrifft; ein Fenster für alle Termine.
**Entwurf:** `../specs/2026-12-30-termine-verknuepfen-design.md` (freigegeben 30.12.2026, 17:22).
**Aufbau:** Reine Regeln in `web/js/arbeiten.js` und gleichlautend in `lib/termine.py`. Ansichten bekommen eine **Teilsicht** des Termins (`teil(t, wovon)`), in der nur die passenden Arbeiten stehen; so bleiben Listen, Kalender und „nächster Termin“ beim vorhandenen Code. Das Fenster liegt in `web/js/terminfenster.js` und ersetzt drei Dialoge.
**Ausführung:** in dieser Sitzung, Aufgabe für Aufgabe, je Aufgabe erst der Test.

## Randbedingungen
- Datensätze je Feld abgleichen: ein Feld `vk_<id>` je Arbeit. Bestand nicht umschreiben. Abbild der ersten Arbeit bleibt für ältere App-Stände.
- `*` = muss, ohne Zusatz = sollte, „optional“ nur Nebensächliches. Ausgaben über `esc()`. Testdaten erfunden.
- Rechte unverändert, Version unverändert.

## Aufgabe 1: Regeln (`web/js/arbeiten.js`, `tests/arbeiten_test.mjs`)
- `arbeitenVon(t)` → `[{ id, pos, art, anlagen, auftrag, vorgang, jahr, quartal, erledigt, fremd }]`, `anlagen` aufgelöst; ohne `vk_` je Art eine Arbeit `a0`, `a1` …
- `anlagenVon(t)`, `auftraegeVon(t)`, `arbeitenFuer(t, { auftrag, vorgang, anlage })`, `teil(t, wovon)` → Termin mit nur diesen Arbeiten oder `null`; im Auftrag ohne Notiz.
- `felderAus(t, { anlagen, arbeiten })` → Speicherfelder samt `null` für Entferntes und Abbild (`anlage, art, auftrag, vorgang, jahr, quartal, erledigt, weitereArten: null`).
- `erledigen(t, wovon, wert)`, `loesen(t, wovon)` (letzte Arbeit → `null`), `umhaengen(t, vonAuftrag, nachAuftrag)`, `ohneAnlage(t, aid)`.
- `gruppen(t)` fasst gleiche Arbeiten zusammen, `aufteilen(gruppen, anlagen, neueId)` legt Wartungen je Anlage an.
- Tests: Bestand, Abbild, Trennung Auftrag/Wartung, Teilabschluss, Lösen der letzten Arbeit, fremde Arbeiten bleiben.

## Aufgabe 2: Server (`lib/termine.py`, `server.py`, `tests/server_test_termine.py`)
- Sicht: Termin sichtbar, wenn eine seiner Anlagen freigegeben ist; `fuer_sicht(d, V)` gibt andere Arbeiten nur als `{ id, pos, fremd: true }` und deren Anlagen gar nicht aus (Abgleich, Einzelabruf, Antwort nach dem Speichern).
- Speichern: `schreiben(alt, felder, V)` bewahrt Fremdes, übernimmt Änderungen älterer Stände (nur Abbildfelder) in die erste Arbeit und rechnet das Abbild neu. Fremde Anlage im Feld → 403, Löschen mit fremder Arbeit → 403, ungültige Arbeit → abgelehntes Feld.
- Rechte: zuständig über jeden verknüpften Auftrag; nur `erledigt` je Arbeit darf jeder setzen; Startrecht Wartung und „nahe“ Anlagen über alle Arbeiten.

## Aufgabe 3: Lesende Stellen
- `speicher.js` (Bezug je Anlage/Auftrag), `fach.js` (Techniker, Startrecht, Quartalsstatus, Quartalstermine, Texte), `terminzeit.js`, `terminarten.js`, `termine.js`, `anlage.js`, `auftrag.js`, `auftragsblatt.js`, `heute.js`, `kunde.js`, `objekt.js`, `kette.js`, `phasenteile.js`, `vorortui.js`, `angaben.js`, `pruefung.js`, `einsatz.js`, `klaerung.js`, `meinliste.js`, `meinbereich.js`, `rollenrechte.js`, `app.js`, `listen.js`.

## Aufgabe 4: Fenster (`web/js/terminfenster.js`, `tests/browser_termine_verknuepfen.py`)
- `terminDialog(t, vor)`, `vor = { auftrag, vorgang, anlage, objekt, art, datum, dazu, aus }` → Kennung oder `null`. Vorsatz der Felder `te-`.
- Abschnitte Wo, Was wird gemacht, Wer und wann, Notiz; Karten je Arbeit; Vorschlag Techniker folgt den Arbeiten, bis er von Hand geändert wird.
- Serien und Folgetermine wie bisher; Wiederholung nur bei einer Arbeit.

## Aufgabe 5: Verknüpfen, dazu nehmen, lösen, abschließen
- Auftrag: „Termin verknüpfen“, je Zeile „Lösen“; Hinweis „Dazu nehmen“ bei Termin am selben Tag beim selben Objekt; Rückfrage beim Verschieben aus dem Auftrag.
- Abschluss von Auftrag, Einsatz und Wartung erledigt nur die eigenen Arbeiten.

## Aufgabe 6: Durchsicht und Abschluss
- /design-critique, /design-review, /accessibility-review an PC und Handy; `VORGABEN`, `AENDERUNGEN`, `TODO`, Anleitung `bedienung-termine`; alle Tests; Pull Request.

## Besonders prüfen
1. Älterer App-Stand setzt nur `erledigt` oder `auftrag` am Termin mit mehreren Arbeiten.
2. Zwei Geräte ändern verschiedene Arbeiten desselben Termins.
3. Konto mit eingeschränkter Sicht speichert einen Termin mit fremder Arbeit.
4. Anlage oder Auftrag wird gelöscht bzw. zusammengelegt, während sie im Termin stehen.
5. Auftrag mit Anlagen an mehreren Objekten oder ganz ohne Anlage.
