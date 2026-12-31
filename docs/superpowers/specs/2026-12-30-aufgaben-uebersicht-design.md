# Aufgaben im Auftrag übersichtlicher – Entwurf

**Auftrag:** Timon, 30.12.2026: „Prüf den Abschnitt Aufgaben und gestalte ihn übersichtlicher.“ Gemeint ist der Abschnitt **Auftrag › Arbeiten › Aufgaben** samt Fenster „Aufgabe“.
**Entscheidung:** Timon, 30.12.2026: Gliederung „Nach Fälligkeit“ (Weg A).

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
| **A Gruppen nach Fälligkeit** (gewählt) | Dringendes steht immer oben; ein Schritt lässt sich über den vorhandenen Filter ansehen |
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

## Nachtrag: Aufgaben löschen (Timon, 30.12.2026)

- „Löschen“ steht in den Einzelheiten der Aufgabe, nicht in der Zeile. Rückfrage mit Fokus auf „Abbrechen“.
- Regeln wie bei Anhängen und Dokumenten (`docs/superpowers/specs/2026-12-30-loeschen-geraetespeicher-design.md`), samt Einstellung „Im laufenden Auftrag löschen“, Löschantrag und Papierkorb unter der Liste.
- Den Ersteller (`von`) setzt der Server beim Anlegen. Ältere Aufgaben haben keinen und gelten als fremd.
- Ist der Schritt inzwischen gelöscht, kommt eine Aufgabe ohne Schritt aus dem Papierkorb zurück.

## Nachtrag: kompaktere Liste (Timon, 31.12.2026)

**Auftrag:** „Versuch die einzelnen Karten für die Aufgaben kleiner und die Liste übersichtlicher zu gestalten.“

**Befund:** Eine Aufgabe ist am Handy bis zu 155 px hoch (Frist, Schritt, Benötigt je eigene Zeile mit Beschriftung), zwei passen auf den Bildschirm. Am PC sind die Spalten halb leer, Titel brechen trotzdem um. Jede Gruppe hat einen eigenen Rahmen mit Abstand.

| Weg | Folge |
|---|---|
| **A Zwei Zeilen** (umgesetzt) | Titel, darunter Frist, Schritt und Benötigtes in einer Zeile; alles Wichtige bleibt ohne Antippen sichtbar |
| B Eine Zeile | nur Titel und Frist; am Handy brechen die Titel dann um und fast nichts wird kürzer, Schritt und Benötigtes erst nach dem Antippen |

- Ein Rahmen für alle offenen Aufgaben, die Gruppe steht als schmale Zwischenzeile darin.
- Handy: höchstens zwei Zeilen Titel, dann Frist kurz („22.12., seit 8 Tagen“, „heute“, „04.01., in 5 Tagen“, ab 15 Tagen mit Jahr), Schritt, Benötigtes. Was nicht passt, endet mit „…“ und steht vollständig in den Einzelheiten.
- PC: gleicher Aufbau, die Frist mit vollem Datum in einer eigenen Spalte rechts. Die Kopfzeile mit Spaltennamen entfällt.
- Ohne Schritt und Benötigtes steht dort der Anfang der Beschreibung; ohne alles entfällt die zweite Zeile.
- Einzelheiten zeigen alles: Beschreibung, Frist, Schritt, Benötigt, Termin.
- Haken und Zeile bleiben mindestens 44 px hoch.
