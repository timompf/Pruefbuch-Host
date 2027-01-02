# „Je Anlage“ übersichtlicher – Plan

**Ziel:** Auftrag › Arbeiten › „Je Anlage“ zeigt eine aufklappbare Liste statt Tabelle und Karten.
**Entwurf:** `docs/superpowers/specs/2026-12-31-je-anlage-design.md`
**Bausteine:** `zeileHtml`, `kopfzeileHtml`, `datenHtml` (`web/js/eintragsliste.js`), `aufstellung()` (`web/js/jeanlage.js`, Rückgabe unverändert).

## Durchsicht: Fälle, die leicht durchrutschen
- Anlage ohne jede Buchung; nur eine Anlage mit Buchungen
- Anlage nicht (mehr) auf dem Gerät: kein „Anlage öffnen“
- lange Namen, zehn Anlagen, 130 % Schrift, Handy quer
- viele offene Mängel: höchstens fünf, dann „… 2 weitere“ (Anzahl)
- Neuzeichnen beim Abgleich: aufgeklappt bleibt aufgeklappt

### Schritt 1: Test
- [x] `tests/browser_je_anlage.py`: Zeilen und Summe, leere Anlage, Aufklappen, Links, Druck, Handy (Höhe, Tippflächen, Breite); zuerst rot
- [x] `tests/browser_mehrere_techniker.py`: auf die neue Liste umstellen
### Schritt 2: Umsetzung
- [x] `jeAnlageZeichnen()` in `web/js/jeanlage.js`; Stil `.sl.ja` in `web/app.css`, alte Regeln `.ja-*` entfernen
### Schritt 3: Prüfung der Oberfläche und Abschluss
- [x] Bilder PC, Handy, dunkel, 130 % Schrift, breite Schrift; Critique, Review, Barrierefreiheit
- [x] `docs/TODO.md`, `AENDERUNGEN.md`; `bash tests/alle.sh --browser`
