# Alle Unterlagen unter „Anhänge“ – Umsetzungsplan

> **Für ausführende Agenten:** Mit superpowers:executing-plans Aufgabe für Aufgabe umsetzen. Schritte als Checkliste (`- [ ]`).

**Ziel:** Auftrag und Anlage haben je eine Seite „Anhänge“ mit allen Unterlagen, nach Typ gegliedert und durchsuchbar; Unterlagen eines Auftrags erscheinen an der Anlage erst nach dessen Abschluss.

**Aufbau:** Der Übergang wird berechnet, nicht kopiert (`loeschregeln.js` › `ortVon`/`stand`). Dateien, Pläne und Dokumente werden zu gleichen Zeilen; ein Listenbaustein zeichnet beide Seiten. Der Server liefert je Datei die Herkunft mit.

**Technik:** Vanilla-ES-Module, Python-Server, Playwright. **Entwurf:** `docs/superpowers/specs/2026-12-31-anhaenge-buendeln-design.md`

## Verbindliche Vorgaben
- Deutsch, keine neuen Abhängigkeiten, jede Ausgabe über `esc()`, offline erfassbar, Abgleich je Feld.
- Reine Logik ohne Imports in `anhaenge.js`. Neue JS-Dateien in `web/sw.js`.
- Tippflächen am Handy 44 px, Lösch-Zeichen über `loeschen.js`/`loeschknopf.js`. Symbole und Meldermatrix unverändert.
- Testdaten erfunden. Versionsnummer nicht ändern.

## Worauf bei der Prüfung zu achten ist
1. Auftrag abgeschlossen und wieder geöffnet: Unterlagen verschwinden wieder von der Anlage.
2. Der Auftrag ist auf dem Gerät nicht geladen: Die Herkunft kommt vom Server, nichts erscheint zu früh.
3. Neue Fassung im laufenden Auftrag: An der Anlage gilt die bisherige weiter.
4. Ohne Verbindung: Wartende Dateien, Pläne und Dokumente sind zu sehen, mit Hinweis.
5. Neuzeichnen durch den Abgleich: Suchtext, Filter, Auswahl und Fokus bleiben.

### Aufgabe 1: Regeln
**Dateien:** `web/js/anhaenge.js`, `tests/anhaenge_test.mjs`, `server.py` (`KATEGORIEN`)
**Liefert:** `GRUPPEN` (`plaene, uebersicht, schaltbilder, verzeichnisse, protokolle, dokumente, fotos`), `dokGruppe(art)`, `gruppen(L)`, `worte(text)`, `passt(z, W)`, `hervorheben(text, W)`, `filtern(L, Z)`, `sortieren(L, art)`, `gueltig(f, nachfolger)`, `doppelt(L, datei)`, `laufende(L)`; Zeile `{ id, quelle, kat, g, name, tx, art, wo, ort, von, zeit, stand, alt, bleibt }`.
- [ ] Tests: getrennte Gruppen, Vorschlag „Übersichtsplan“, Suche (mehrere Wörter, Umlaute, 1 Zeichen), Filter, Sortierung, Hervorheben mit `esc`, Fassungen, doppelte Dateien → rot
- [ ] Umsetzen → grün, Commit

### Aufgabe 2: Server
**Dateien:** `server.py`, `lib/kopplung.py`, `tests/server_test_anhaenge.py`
**Liefert:** `GET dateien?anlage=` je Datei `herkunft {auftrag, nummer, vorgang, stand}`; dazu Dateien „ganzer Auftrag“ der übrigen Anlagen; `meta.nurAuftrag` beim Hochladen, `PUT` und Abgleich.
- [ ] Tests: laufend, abgeschlossen, wieder geöffnet, intern, ganzer Auftrag samt Sicht, `nurAuftrag` → rot
- [ ] Umsetzen → grün, Commit

### Aufgabe 3: Pläne und Dokumente
**Dateien:** `web/js/fach.js`, `planeditor.js`, `anhangauswertung.js`, `anlage.js`, `dokumenteditor.js`
**Liefert:** `F.unterlagenStand(x)`, `F.beiAnlage(x)`; `planAnlegen({ …, auftrag, planart })`; `planBibliothek(el, aid, { rueck, nurFertige })`.
- [ ] Browsertest Anlage › Pläne: Plan aus laufendem Auftrag fehlt dort, Auftrag › Pläne zeigt ihn → rot, dann grün, Commit

### Aufgabe 4: Listenbaustein und Seite im Auftrag
**Dateien:** neu `web/js/anhangliste.js` (Zeichnen, Suche, Filter, Auswahl), `web/js/anhangdaten.js` (Laden, Zeilen bauen), `web/js/anhangdialoge.js` (Hochladen, Angaben, neue Fassung); `web/js/anhaengeui.js` (Seiten), `dateifenster.js` (Blättern), `web/app.css`, `web/sw.js`
- [ ] `tests/browser_anhaenge.py` erweitern: Pläne, Dokumente, Lieferschein, getrennte Gruppen, Suche, Filter, Sortieren, Auswählen/ZIP, neue Fassung, doppelte Datei, Fotos blättern, Unterlagen der Anlage → rot, dann grün, Commit

### Aufgabe 5: Seite an der Anlage
**Dateien:** `web/js/anlage.js`, `anhaengeui.js`, neu `tests/browser_anhaenge_anlage.py`; gewollt geänderte Tests der früheren Unterreiter
- [ ] Test: Übergang nach Abschluss und zurück, Hinweis, Hochladen, neue Fassung, E-Mail, ältere Fassungen, ohne Verbindung, alte Adresse → rot, dann grün, Commit

### Aufgabe 6: Abschluss, Texte, Unterlagen
**Dateien:** `web/js/abschlussauftrag.js`, `web/wiki.json`, `docs/VORGABEN.md`, `docs/TODO.md`, `AENDERUNGEN.md`
- [ ] Rückfrage beim Abschluss nennt den Übergang (Test), Texte, Commit

### Aufgabe 7: Prüfung
- [ ] `bash tests/alle.sh --browser` grün
- [ ] Design-Critique, Design-Review, Accessibility-Review: hell und dunkel, PC, Handy hoch und quer, 130 % Schrift; Befunde beheben
