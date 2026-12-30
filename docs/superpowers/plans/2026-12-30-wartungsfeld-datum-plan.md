# Wartungsfelder: Datum in einer Zeile – Plan

**Ziel:** Das Datum in einem Wartungsfeld („30.12.“) steht immer in einer Zeile und bleibt im Feld – in jeder Ansicht, bei jeder Breite, in jeder Schrift.

**Auftrag:** Entscheidung des Auftraggebers vom 30.12.2026 zum Bericht der Gesamtprüfung („Ja, pass das an“). Kein eigener Entwurf: Die Änderung betrifft nur den Stil der vorhandenen Felder.

**Befund:** In der Übersicht als Karten (unter 1180 px) hatten vier Felder zusammen fest 10,6 rem. Mit breiteren Schriften (zum Beispiel iPhone, Mac, Linux) ist das Datum breiter als das Feld, der letzte Punkt rutschte in eine zweite Zeile. In der Liste „Nebeneinander“ passte das Datum nur um Bruchteile eines Pixels, und die Beschriftung wurde gekürzt („Mai–A…“, „1. Halbj…“).

## Vorgaben
- Symbole, Farben und Inhalt der Felder bleiben, ebenso die Schriftgröße (12 px ist die Untergrenze aus `docs/VORGABEN.md`).
- Gleiche Felder stehen in jeder Zeile gleich breit untereinander, ob ein Datum darin steht oder nicht.
- Karten am Handy bleiben kompakt (`tests/browser_anlagen_handy.py`: mindestens vier Anlagen auf dem ersten Bildschirm).
- Keine Annahme über die Schrift des Geräts: Die Breite folgt dem Inhalt, nicht einer festen Zahl.
- In den Karten steht jede Angabe in jeder Karte an derselben Stelle (`tests/browser_layout.py`, Abschnitt „raster“), gleich wie viele Felder die Anlage hat.

## Geprüfte Wege
| Weg | Ergebnis |
|---|---|
| Nur „nicht umbrechen“ | Datum ragt 3 px über das Feld. Verworfen. |
| Felder fest breiter (rem) | Passt nur für die gemessene Schrift, kostet überall Platz. Verworfen. |
| Punkt am Ende weglassen | Kein Platzbedarf, aber „30.12“ ist keine übliche Schreibweise. Verworfen. |
| **Breite folgt dem Inhalt** | Feld nie schmaler als Beschriftung und Datum; wo es schon passte (zum Beispiel Android), ändert sich nichts. Gewählt. |
| Breite folgt dem Inhalt, Ziffern wie in der Schrift vorgegeben | Karten mit vier Feldern wurden 11 px breiter als Karten mit weniger Feldern: Mängel und Aufträge standen nicht mehr untereinander (Gesamttest rot). Verworfen. |
| **dazu Ziffern gleich breit und gleiche Breite der Zelle in jeder Karte** | Jedes Datum ist gleich breit (in der Schrift des Prüfrechners 37,4 statt bis zu 41,9 px), vier Felder passen damit in die bisherige Breite der Karte; ein unsichtbarer Platzhalter hält in jeder Karte den Platz für vier Daten frei. Gewählt. |

## Aufgabe 1: Test
- [x] `tests/browser_wartungsfeld.py`: Übersicht, Kunden- und Objektseite bei elf Breiten (320 bis 1920 px), Liste „Nebeneinander“ ab 1000 px, dazu breitere Schrift, gleich breite Felder mit und ohne Datum, ungekürzte Beschriftung, gleiche Stelle von Wartungsfeldern, Mängeln und Aufträgen in jeder Karte. Gegen den bisherigen Stil: 13 Fehler (Datum in der Übersicht bei allen Breiten unter 1180 px, gekürzte Beschriftung in der Liste „Nebeneinander“ ab 1180 px).

## Aufgabe 2: Stil (`web/app.css`)
- [x] `.qfelder`: Spalten `minmax(min-content,1fr)` statt `minmax(0,1fr)`.
- [x] `.qfelder .q b`: `white-space:nowrap` und `font-variant-numeric:tabular-nums` (Ziffern gleich breit).
- [x] `.qfelder .q::after`: unsichtbarer Platzhalter in der Breite eines Datums (Höhe 0), damit jedes Feld den Platz frei hält.
- [x] Karten der Übersicht: Spalten der Felder `minmax(5.3rem,min-content)` statt fest `5.3rem`; in den Karten Abstand 3 px und kein Rand links und rechts im Feld, damit der Name der Anlage möglichst wenig Platz verliert.
- [x] Karten der Übersicht: `td.qzelle::after` als unsichtbarer Platzhalter in der Breite von vier Daten samt Abständen, damit die Zelle in jeder Karte gleich breit ist.
- [x] Liste „Nebeneinander“: Breite der Felder mindestens wie bisher (46 px je Feld), sonst nach Inhalt.

## Aufgabe 3: Prüfen
- [x] `tests/browser_wartungsfeld.py` grün, dazu `browser_anlagen_handy`, `browser_nebeneinander`, `browser_kundenseiten`, `browser_layout` (Abschnitt „raster“).
- [x] `bash tests/alle.sh --browser`: 255 bestanden, kein Fehler. Der erste Lauf fand den Versatz von Mängeln und Aufträgen in den Karten (siehe „Geprüfte Wege“).
- [x] Oberfläche danach im Ganzen angesehen (PC, Tablet, Handy; hell und dunkel): 342 Bildschirmfotos aus 57 Seitenarten mit dem Stand davor verglichen. Geändert hat sich nur das Wartungsfeld in Übersicht, Kunden- und Objektseite.

## Worauf beim Durchsehen zu achten ist
- Schriften ohne gleich breite Ziffern und zugleich breiter als die des Prüfrechners: Die Felder wachsen mit, der Name der Anlage bekommt in den Karten weniger Platz und bricht früher um.
- Andere Beschriftungen als ein Datum im Feld („✓“, „–“): unverändert mittig.
- Ausdruck und Legende („Q“ ohne `.qfelder`): nicht betroffen.
