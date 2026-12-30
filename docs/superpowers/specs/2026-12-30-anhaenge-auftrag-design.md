# Anhänge zentral im Auftrag – Entwurf (30.12.2026)

Stand: freigegeben vom Auftraggeber am 30.12.2026 (Weg 1, eigener Punkt „Anhänge“). Plan: `docs/superpowers/plans/2026-12-30-anhaenge-auftrag-plan.md`. Bilder liegen beim Auftraggeber (nicht im Repository).

## Wunsch
Ein zentraler Punkt im Auftrag, an dem Anhänge hochgeladen werden. Direkt dabei wird entschieden: zu welcher Anlage der Anhang gehört, welcher Dokumententyp er ist (Blockschaltbild, Plan, Verzeichnis, Foto …) und ob er ausgewertet wird.

## Heute
- Dateien liegen an drei Stellen: Schritt › Dokumente (eine Datei je Vorgang des Hochladens, nur Kategorie), Auftrag › Pläne (Plan-Editor), Anlage › Dokumentation › Dateien/Pläne.
- Auftrag › Dokumente zeigt nur im Programm erstellte Dokumente und verweist für Dateien auf die Schritte.
- Auswertungen gibt es bereits: Nummern in Plänen (`planerkennungui.js`, `planbild.js`), Lautsprecherverzeichnis (`lautsprecherui.js`), Melder, Ringe und Zentrale (`importe.js`, `importzentrale.js`), Blockschaltbild aus BuildWatch (`bsbeditor.js`). Jede wählt ihre Datei selbst; die Datei wird danach nicht abgelegt.

## Wege
1. **Eigener Punkt „Anhänge“ beim Auftrag (Empfehlung):** steht unter „Notizen“, sammelt alle Dateien aller Schritte. „Dokumente“ bleibt für im Programm Erstelltes. Kosten: ein Punkt mehr in der Leiste.
2. **In „Dokumente“ einbauen:** kein neuer Punkt, aber Erstelltes und Hochgeladenes stehen gemischt; hat der Auftrag einen Schritt „Dokumentation“, liegt der Punkt dort und nicht beim Auftrag.
3. **Nur ein Knopf im Kopf:** überall erreichbar, aber keine Stelle, an der man alles wiederfindet. Verworfen.

## Oberfläche
**Seite „Anhänge“**
- Titel mit Anzahl, eine rote Hauptaktion „＋ Anhang“; am PC lassen sich Dateien auf die Seite ziehen.
- Filter als Schalter: Alle, Fotos, Pläne, Verzeichnisse, Dokumente (nur, was vorkommt). Am Handy eine Zeile zum Wischen.
- Fotos als Kacheln, alles andere als Zeilen: Name; darunter Art, Anlage, Schritt, Datum; Stand „ausgewertet“/„nicht ausgewertet“; ein Knopf; „⋯“ (Angaben und Zuordnung ändern, herunterladen, entfernen).
- Noch nicht hochgeladene Dateien stehen mit „wartet auf Upload“ in derselben Liste.

**Dialog „Anhänge hinzufügen“** (mehrere Dateien auf einmal, „Foto aufnehmen“)
- Oben einmal für alle: Anlage und Schritt. Aus einem Schritt geöffnet ist beides vorbelegt. Hat der Auftrag nur eine Anlage, steht sie als Text da.
- Je Datei: Vorschau, Name, Art, Schalter „Auswerten“ mit einem Satz zur Folge, „ändern“ für eine abweichende Zuordnung.
- Die Art wird aus Name und Dateityp vorgeschlagen und ist änderbar. Eine unklare PDF bleibt „Bitte wählen“, statt falsch zu raten.
- Kann die Datei nicht ausgewertet werden, steht der Schalter gesperrt da, mit Grund (Vorgabe „Was sich nicht wählen lässt, fehlt nicht einfach“).

Schritt › Dokumente öffnet denselben Dialog und zeigt weiter nur die Dateien dieses Schritts.

## Arten und Auswertung
| Art | Auswerten bewirkt | auswertbar | Vorgabe |
|---|---|---|---|
| Foto | – | – | – |
| Plan / Grundriss | erscheint unter „Pläne“, Nummern von Meldern und Lautsprechern werden gelesen | PDF, JPG, PNG | an |
| Blockschaltbild | wird als bearbeitbares Blockschaltbild angelegt | Datei aus BuildWatch | an |
| Meldegruppenverzeichnis | Vorschau zum Übernehmen der Gruppen und Melder | Excel, CSV, Word | an |
| Lautsprecherverzeichnis | Vorschau zum Übernehmen der Linien | Excel, CSV, Word | an |
| Datei der Zentrale | geht nach „Import & Zentrale“ | Formate des Imports | an |
| Laufkarten, Steuermatrix, Prüfbericht, Lieferschein, Datenblatt, Sonstiges … | – | – | – |

- **Ablegen und Auswerten sind getrennt:** Die Datei ist immer zuerst als Anhang gespeichert. Bricht man die Auswertung ab, bleibt sie „nicht ausgewertet“ und lässt sich später über „Auswerten“ nachholen.
- Mehrere auszuwertende Dateien laufen nacheinander, mit „2 von 3“.
- Übernommen wird nur nach Bestätigung in der vorhandenen Vorschau. Es gelten die Regeln der vorhandenen Importe: im Vorgang in dessen Entwurf, größere Änderungen an der Anlage nur über eine Anlagenänderung.
- Ein Plan ohne Auswertung ist nur abgelegt und erscheint nicht im Plan-Editor.

## Daten
- Tabelle `dateien`, kein neues Schema. `bezug`: `vorgang:<id>` mit Schritt, sonst `auftrag:<id>`; `anlage` ist immer gesetzt (Sicht), bei „ganzer Auftrag“ die erste Anlage des Auftrags und `meta.ganzerAuftrag`.
- Neue Kategorien am Server: „Blockschaltbild“, „Meldegruppenverzeichnis“, „Lautsprecherverzeichnis“, „Zentralendatei“. Ein älterer Server macht daraus „Sonstiges“.
- `meta.ausgewertet` (Datum) und `meta.ziel` (Plan oder Dokument, das daraus entstand).
- Zuordnung nachträglich ändern: `PUT dateien/<id>` nimmt `anlage` und `bezug` an, mit derselben Prüfung der Sicht wie beim Hochladen; `lib/kopplung.py` gibt beides vom Gerät weiter. Abstimmung mit PR #160 (Regeln für Dateien und Verweise).
- `json` wird für BuildWatch als Dateityp erlaubt.

## Offline
Hochladen, Art und Zuordnung gehen ohne Verbindung (Warteschlange). Pläne als PDF brauchen den Server: sie bleiben „nicht ausgewertet“, ein Hinweis nennt den Grund.

## Nicht enthalten
Automatisches Erkennen des Inhalts, Bearbeiten von Fotos, Änderungen an Anlage › Dokumentation (die Dateien erscheinen dort wie bisher).

## Prüfung
- `tests/anhaenge_test.mjs` (Vorschlag der Art, Auswertbarkeit, Gruppen, Zuordnung), `tests/server_test_anhaenge.py` (Kategorien, Zuordnung ändern, Sicht, Kopplung), `tests/browser_anhaenge.py` (Dialog, Auswerten, offline, Handy, Tastatur).
- Danach die Oberfläche mit Design-Critique, Design-Review und Accessibility-Review, hell und dunkel, PC und Handy, 130 % Schrift.
