# Zurückgestellte Korrekturen aus P1–P5 – Entwurf (17.12.2026)

**Auftrag (Auftraggeber, 17.12.2026):** „Fange mit zurückgestellten Korrekturen an. Vernachlässige das Thema Lager. Danach fange mit den neuen Lastenheften vom 16.12.26 an.“
**Festlegung (Auftraggeber, 17.12.):**
- Nur **echte Korrekturen**. Bewusste Grenzen und Punkte, die das Lastenheft vom 16.12. ersetzt, bleiben in `docs/TODO.md`.
- Pull Requests dieser Runde führt Claude nach grüner Prüfung und CI selbst zusammen.

Grundlage ist `docs/TODO.md`, Abschnitt „Geplant“ (Stand `main` 0390b48). Hinweise wie „Timon“ und Lager-Punkte bleiben unberührt.

## Ziel
Die beim Abschluss von P1–P5 zurückgestellten Fehler und Lücken schließen. Vorrang haben Datenverlust und Abgleich, danach Bedienung und Tests. Neue Funktionen kommen nicht hinzu.

## Umfang (vier Pakete, je ein Branch von aktuellem `main`)

### K1 – Zweiter Abschluss, Nachträge (`fix/revision-nachtrag`)
1. **Stille Wiederholung:**
   - Ein zweiter Abschluss gilt nur dann als Wiederholung, wenn die Kennung der Techniker-Unterschrift in `sig_frueher` steht.
   - Die aktuellen Unterschriften zählen dafür nicht. Sonst gehen Ergebnisse still verloren, wenn eine Antwort verloren ging und das andere Gerät ohne Unterschrift abschließt.
2. **Gleiche Werte, andere Unterschrift:** Der Abschluss wird nicht mehr still verworfen.
   - Abweichende `unterschriften` und `personen` landen als Konflikt („zweiter Abschluss“).
   - Es entsteht keine Revision, weil sich keine Ergebnisse unterscheiden.
3. **`u_*` (erneut prüfen):** Der Wert `false` vom Gerät überschreibt ein `true` („erneut prüfen“) des ersten Abschlusses nicht. Es gilt „erneut prüfen“, sobald eine Seite es verlangt.
4. **`ck_*` und Festschreiben der Checkliste:** Diese Felder werden je Punkt zusammengeführt wie `m_*`, also nicht pauschal vom Gerät übernommen. Bei Abweichung gewinnt der spätere Wert, und ein Konflikt wird angelegt.
5. **Storno während `protokoll_neu`:** Ein storniertes Protokoll darf nicht neu erzeugt werden. Die Ausnahme für `{protokoll, protokoll_neu: null}` gilt nur ohne `storno`.
6. **Neuerzeugung auch nach dem Abgleich:** Ein Gerät mit Schreibrecht erzeugt das Protokoll auch dann neu, wenn ein Abgleich den Datensatz mit `protokoll_neu` liefert, nicht erst beim Öffnen der Ansicht. Der Schutz gegen doppeltes Senden bleibt.
7. **Toast auch bei Erkennung am Server:** Hat erst der Server den zweiten Abschluss erkannt (Weitergabe vom gekoppelten Gerät, Abgleichsdatei), zeigt das Gerät beim nächsten Abgleich ebenfalls den Hinweis, einmal je Revision.
8. **Konflikte am gekoppelten Gerät nicht doppelt:** Kommen Konflikte „zweiter Abschluss“ vom Server zurück, legt das Gerät keine eigenen Einträge zusätzlich an. Die Spalte „Feld“ in Einstellungen › Konflikte zeigt den Feldnamen lesbar (`feldLesbar`).
9. **Fehlende Tests:**
   - Neuerzeugung aus „Verworfenen übernehmen“.
   - Filter doppelter Mängel im IBN-Protokoll.
   - Positivfall: eingeschränktes Konto mit „Revision“ ergibt R02.

### K2 – Abgleich je Eintrag (`fix/abgleich-je-eintrag`)
1. **Steuergruppen-Konflikte je Id:** Eine Konfliktzeile für `anlage.steuer` enthält nur die abweichende Steuergruppe, nicht die ganze Liste. „Übernehmen“ mischt genau diese Gruppe ein.
2. **Netzteile je Eintrag:** `anlage.netz` wird wie `steuer` über `listenBasis` je Id abgeglichen (`LISTEN_JE_ID`, `listenHash`, gemeinsame Falldatei).
3. **Blockschaltbild-Positionen je Gerät:** Feste Positionen stehen nicht mehr im ganzen Feld `bild`. Sie liegen je Gerät in eigenen Feldern `bpos_<id>` am Dokument (FELD_OK).
   - Verschieben zwei Geräte verschiedene Geräte, bleibt beides erhalten.
   - Alte Dokumente mit `pos` im Bild werden beim Lesen übernommen.
4. **Pfeiltasten speichern gesammelt:** Bei Tastenwiederholung wird erst 300 ms nach dem letzten Druck gespeichert, die Anzeige folgt sofort.
5. **403 ohne Konflikteintrag:** Ändert ein eingeschränktes Konto einen Datensatz einer nicht sichtbaren oder gelöschten Anlage, landen die Felder in den Konflikten (sichtbar für Projektleiter), statt im Browser verloren zu gehen.

### K3 – Import und Wiki, Nachträge (`fix/import-nachtrag`)
1. **`hvTab`:** Erst ab der Kopfzeile anwenden. Die Vorschau zeigt das Format „Hekatron (Tabulator)“.
2. **Erkennung nicht erkannter Dateien:** Die Spuren in `importHinweis` werden enger gefasst (z. B. „Knoten“ und „Integral“ nur zusammen mit weiteren Merkmalen), damit fremde Dateien keinen falschen Hersteller genannt bekommen.
3. **Anleitungsfenster:**
   - Ein Querverweis auf einen fehlenden Wiki-Artikel zeigt einen Hinweis, statt den Hash zu wechseln.
   - Der Überblick-Artikel wird ergänzt (Hertek-Tabulator, Bedienung des Anleitungsfensters).
   - Der Artikel „Tabellen und Word“ bekommt Quellen.
4. **Ringnamen kollidierender Zentralen:** „1-A“ und „1A“ bleiben zwischen IBN und Anlagentechnik gleich (`ringeZuFeldern` mit `a.teilnehmer._feld` vorbelegen).
5. **Netzteil-Dialog:** Den Typ sucht man wie im Geräte-Dialog (Suchfeld statt langer Liste).

### K4 – Tests stabil, Tastatur im Blockschaltbild (`fix/tests-stabil`)
1. **Feste Wartezeiten:** Die restlichen in `tests/browser_liste1312.py` und `browser_liste1412.py` werden durch Bedingungen ersetzt.
2. **Wackelige Tests:**
   - Betroffen: `browser_liste1212`, `browser_kopplung`, `sicherheit_test` (`umbinden_sofort…`), `browser_v13`, `browser_auftrag_phasen`, `browser_abschluss`, `browser_import_anleitung`.
   - Je Test die Ursache finden (systematisch, mit Wiederholungen unter Last) und beheben. Mit Programmfehler: Programm korrigieren. Mit Testfehler: Test korrigieren.
3. **Roving tabindex im Blockschaltbild:** Nur das aktive Gerät hat `tabindex=0`, die übrigen `-1`. Pfeiltasten mit Strg (oder Alt) wechseln das Gerät. Tab verlässt die Zeichnung.

## Nicht im Umfang (bleibt in `docs/TODO.md`)
- **Bewusste Grenzen:**
  - „Auf Blatt …“ nur außerhalb der Ringe.
  - „Alle automatisch“ wirkt auf das sichtbarste Blatt.
  - Leitungen weichen nicht aus.
  - Ausweichen nach unten.
  - Ringführung.
  - `bsbErzeugen(o.altBild)`.
  - Netzteile ohne eigene Position.
  - Die JS-Regeln dienen nur dem Gleichlauf.
- **Vom Lastenheft 16.12. ersetzt:**
  - `melderImportDialog` ohne `pid` (Import nur noch im Vorgang, Task 1.4).
  - Geräte-Vorschläge in Anlagentechnik (Task 4.5).
  - Reihenfolge per Ziehen D5 (Task 5.2).
- **Aufgaben für Timon:** Menüpfade, DIN 14034-6, langer Druck am Gerät.
- **Lager.**

## Bindende Regeln
- Es gelten `CLAUDE.md` und `docs/VORGABEN.md`:
  - Deutsch.
  - Keine Abhängigkeiten.
  - `esc()`.
  - Abgleich je Feld.
  - FELD_OK.
  - `VERSION = "1.14.0"` unverändert.
  - Testgetrieben.
  - `bash tests/alle.sh --browser` grün vor jedem Pull Request.
- Bestehende Tests nur bei gewollter Verhaltensänderung anpassen und im Pull Request begründen.
