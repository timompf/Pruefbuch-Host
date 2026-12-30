# Aufgaben im Auftrag übersichtlicher – Entwurf

**Auftrag:** Timon, 30.12.2026: „Prüf den Abschnitt Aufgaben und gestalte ihn übersichtlicher.“ Gemeint ist der Abschnitt **Auftrag › Arbeiten › Aufgaben** samt Fenster „Aufgabe“.
**Stand:** Die Gliederung (Weg A) ist dem Auftraggeber zur Wahl vorgelegt. Umgesetzt wird der empfohlene Weg, ein Wechsel ist klein (`gruppieren()`).

## Befund
- Handy: Die Regeln der Karte suchen die Spalte „Phase“, sie heißt aber „Schritt“. Der Schritt bricht deshalb Buchstabe für Buchstabe um, eine Aufgabe ist über 500 px hoch, acht Aufgaben über 4 000 px.
- PC: acht Spalten, davon meist zwei bis drei leer oder „–“. „offen“ steht als blaue Marke an jeder Zeile und sagt nichts Neues. Bei Überfälligem ist die ganze Zeile rot, auch die Beschreibung.
- Erledigtes steht gleichwertig in der Liste. „Aufgaben“ steht zweimal als Überschrift.
- Fenster „Aufgabe“: „＋ Neuer Termin“ steht neben „Schritt“ statt beim Termin; Position und Menge stehen untereinander über die ganze Breite.

## Ziel
Auf einen Blick: Was ist zuerst dran, bis wann, zu welchem Schritt, was brauche ich dafür. Abhaken mit einem Tipp.

## Nicht Teil
Neue Felder, Zuständige je Aufgabe, Löschen von Aufgaben, „Mein Bereich“ und „Überblick“ eines Schritts.

## Wege
| Weg | Folge |
|---|---|
| **A Gruppen nach Fälligkeit** (empfohlen) | Dringendes steht immer oben; ein Schritt lässt sich über den vorhandenen Filter ansehen |
| B Gruppen nach Schritt | wie die Leiste links, Überfälliges kann unten stehen, viele kleine Gruppen |
| C eine Liste ohne Gruppen | am kürzesten, wird ab etwa zehn Aufgaben unübersichtlich |

## Aufbau
- Kopf: Überschrift und Filter wie bisher; darunter „6 offen, 1 überfällig“ und „＋ Aufgabe“.
- Gruppen: **Überfällig** · **Nächste 7 Tage** (mit heute) · **Später** · **Ohne Frist**; leere Gruppen entfallen. Innerhalb nach Frist, dann Titel. **Erledigt** eingeklappt am Ende, zuletzt Erledigtes zuerst.
- Zeile nach der gemeinsamen Übersicht (`web/js/eintragsliste.js`): Haken links, Titel (darunter der Anfang der Beschreibung), Frist mit Abstand („seit 8 Tagen überfällig“, „heute“, „in 5 Tagen“), Schritt, Benötigt mit Material. Leere Angaben bleiben leer.
- Klick auf die Zeile klappt Beschreibung und Termin auf, dazu „Zum Schritt“; „Bearbeiten“ ist ein eigener Knopf, am Handy in den Einzelheiten.
- Rot ist nur die Frist und die Überschrift der Gruppe „Überfällig“.
- Nach dem Abhaken nennt eine kurze Meldung die Aufgabe; der Fokus geht auf die nächste.
- Fenster: Titel · Beschreibung · Frist, Schritt · (Anlage) · Termin mit „＋ Neuer Termin“ daneben · Benötigt · Material (Position und Menge in einer Zeile). Neue Aufgabe heißt „Neue Aufgabe“.

## Vorgaben
Aus `docs/VORGABEN.md`: Klick zeigt, „Bearbeiten“ ist ein eigener Knopf; Tippflächen am Handy 44 px; Schrift nie unter 12 px; ein Datum bricht nie um; Rot nur für Überfälliges; „Schritt“, nicht „Phase“; Texte über `esc()`.
