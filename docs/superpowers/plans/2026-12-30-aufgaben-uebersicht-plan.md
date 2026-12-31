# Aufgaben im Auftrag übersichtlicher – Plan

**Ziel:** Der Abschnitt „Aufgaben“ zeigt nach Fälligkeit gegliederte Zeilen statt einer Tabelle mit acht Spalten.
**Entwurf:** `docs/superpowers/specs/2026-12-30-aufgaben-uebersicht-design.md`
**Aufbau:** Reine Logik in `web/js/aufgaben.js`, Zeilen über `zeileHtml()` aus `web/js/eintragsliste.js`, Anzeige und Fenster in `web/js/phasenteile.js`, Stil in `web/app.css`.

## Leicht zu übersehen
- Aufgabe ohne Frist, ohne Schritt, ohne alles Weitere: keine leeren Beschriftungen am Handy.
- Alles erledigt oder Filter ohne Treffer: eigener Text statt leerer Seite.
- Frist über Monats-, Jahres- und Zeitumstellungsgrenze: Tage richtig gezählt.
- Material, dessen Position es im Auftrag nicht mehr gibt: Kennung statt Fehler.
- Lange Titel, 320 px Breite, 130 % Schrift: nichts ragt über den Rand.

## Aufgabe 1: Gliederung (`web/js/aufgaben.js`, `tests/aufgaben_test.mjs`)
- [x] Test: `gruppieren(L, heute)` → `[{ key, name, aufgaben }]` mit `ueberfaellig`, `bald`, `spaeter`, `ohne`, `erledigt`; `fristAbstand(frist, heute)` → „seit 1 Tag überfällig“, „heute“, „morgen“, „in 5 Tagen“, ab 15 Tagen und ohne Frist leer.
- [x] Umsetzen, `node tests/aufgaben_test.mjs` grün.

## Aufgabe 2: Übersicht (`eintragsliste.js`, `phasenteile.js`, `auftrag.js`, `app.css`)
- [x] Test `tests/browser_aufgaben.py`: Gruppen und Reihenfolge, Erledigtes eingeklappt, Aufklappen, Abhaken mit Meldung und Fokus, Filter ohne Treffer, nur Lesen; PC, 390 und 320 px (Tippflächen, Höhe, kein Rand).
- [x] `zeileHtml` nimmt `vor` (HTML links vor der Zeile); `aufgabenListe(d, au, ed, filter)`; alte Regeln `.k-aufgabe` entfernen.

## Aufgabe 3: Fenster „Aufgabe“
- [x] Test: Reihenfolge der Felder, Position und Menge in einer Zeile, „＋ Neuer Termin“ beim Termin.
- [x] Umsetzen.

## Aufgabe 4: Abschluss
- [x] `tests/browser_auftrag_phasen.py` an die Zeilen anpassen (gewollte Änderung), Hilfe „Aufträge, Schritte und Stand“, `AENDERUNGEN.md`, `docs/TODO.md`.
- [x] Prüfung der Oberfläche (hell, dunkel, Handy, breite Schrift, Tastatur, Kontrast), `bash tests/alle.sh --browser`.

## Nachtrag 31.12.2026: kompaktere Liste
- [x] Test `tests/aufgaben_test.mjs`: `fristKurz(frist, heute)` → „22.12., seit 8 Tagen“, „heute“, „morgen“, „04.01., in 5 Tagen“, „15.02.2027“, überfällig über 180 Tage mit Jahr, unlesbare Frist als Text.
- [x] Test `tests/browser_aufgaben.py`: Aufgabe am Handy höchstens 85 px (vorher bis 230), am PC höchstens 56 px, mit zweizeiligem Titel 80 px; ein Rahmen; zweite Zeile nennt Schritt und Benötigtes; Einzelheiten nennen alles vollständig; 44 px Tippfläche; kein Überlauf bei 320 px.
- [x] Umsetzen in `aufgaben.js`, `phasenteile.js`, `app.css`.
- [x] Hilfe, `AENDERUNGEN.md`, Prüfung der Oberfläche (hell, dunkel, PC, 390, 320 px mit großer Schrift, Tastatur, Kontrast), betroffene Tests.
