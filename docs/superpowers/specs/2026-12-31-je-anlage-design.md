# „Je Anlage“ im Auftrag übersichtlicher – Entwurf

**Auftrag:** Timon, 31.12.2026: „Gestalte die Seite ‚je Anlage‘ im Auftrag übersichtlicher.“ Gemeint ist **Auftrag › Arbeiten › Je Anlage** (`web/js/jeanlage.js`).

## Befund (Auftrag mit drei Anlagen)
- Alles steht doppelt: oben eine Tabelle mit den Zahlen je Anlage, darunter je Anlage eine Karte mit denselben Zahlen.
- PC 1 471 px, Handy 3 020 px hoch. Am Handy wird jede Tabellenzeile zu einer eigenen Karte in der Karte.
- Leere Anlagen brauchen eine ganze Karte („0 h“, „Keine Stunden.“, „Kein Material.“, vier Knöpfe).
- „Ganzer Auftrag zusammen“ (Summe) und „Ganzer Auftrag“ (keiner Anlage zugeordnet) sind leicht zu verwechseln.
- „0 Aufgaben“ und „0 noch nachzuweisen“ sagen nichts; was offen ist, fällt nicht auf.

## Ziel
Auf einen Blick: wie viel an welcher Anlage gebucht ist und wo noch etwas offen ist. Einzelheiten auf Klick.

## Wege
| Weg | Folge |
|---|---|
| **A Liste zum Aufklappen** (gewählt von Timon, 31.12.2026) | jede Anlage eine Zeile, gleiche Bedienung wie Zeiten, Aufgaben, Netzteile; Einzelheiten kosten einen Klick |
| B Tabelle, Anlagen als Spalten | direkter Vergleich; ab vier Anlagen und am Handy zu breit |
| C Liste links, Einzelheiten rechts | scheidet aus: mit der Leiste des Auftrags wären es drei Spalten (Vorgabe 22.12.2026) |

## Aufbau
- **Eine Liste** nach der gemeinsamen Übersicht (`zeileHtml` aus `web/js/eintragsliste.js`): Anlage · Stunden · Material · Aufgaben, Mängel · Nachweis. Unter dem Namen stehen Techniker nur, wenn sie von denen des Auftrags abweichen.
- **Aufgaben, Mängel:** nur Offenes; Mängel rot, von den Aufgaben nur „überfällig“ rot. **Nachweis:** „4 offen“ (gelb) oder „vollständig“ (grün). Null steht als „–“.
- **„Ganzer Auftrag“** heißt weiter so, mit dem Zusatz „keiner Anlage zugeordnet“. Letzte Zeile: **„Summe“**, ohne Material (verschiedene Artikel lassen sich nicht zusammenzählen).
- **Aufgeklappt:** vier Blöcke Stunden, Material, Aufgaben und Mängel, Bericht, je mit Link in den gefilterten Abschnitt. Zeilen mit Name links und Wert rechts, keine Tabellen. Darüber Zeit vor Ort, Fahrt gesamt (wenn mehrere gefahren sind) und Schritte. Überfälliges steht zuerst; ein Mangel führt in seinen Schritt. Unten „Anlage öffnen“ und „Nur diese Anlage drucken“.
- **Handy:** je Anlage zwei bis drei Textzeilen; leere Angaben entfallen, eine leere Anlage zeigt „nichts gebucht“.
- Was aufgeklappt ist, bleibt beim Neuzeichnen offen. „Drucken / PDF“ oben und der Ausdruck selbst bleiben unverändert.

## Nicht Teil
Neue Angaben, Ausdruck, Regeln der Zuordnung (`web/js/zuweisung.js`).

## Vorgaben
Klick zeigt, er bearbeitet nicht · das Wichtigste in der Zeile, die Einzelheiten wiederholen es nicht · Rot nur für Überfälliges und Mängel · Tippflächen 44 px · Schrift nie unter 12 px · Texte über `esc()`.
