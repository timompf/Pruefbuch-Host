# Ansichten der Inbetriebnahme angleichen – Entwurf (30.12.2026)

## Anlass
Dieselbe Inbetriebnahme sieht je nach Weg verschieden aus. Aus „Pläne“ heraus einen Plan geöffnet, wechseln Kopf und Leiste: Der Auftrag ist weg, die Leiste zeigt andere Punkte in anderer Reihenfolge, „Abbrechen“ steht offen neben „Protokoll ansehen“. Ziel: **ein Aufbau für jeden Weg**, und zwar der des Auftrags aus Version 1.32.0.

## Wann welche Ansicht erscheint (Stand 1.32.1)

| Weg | Leiste | Kopf |
|---|---|---|
| Inbetriebnahme im Auftrag | Auftragsleiste | Auftrag, darunter Kopf des Schritts |
| Plan, Blockschaltbild, Dokument aus der Inbetriebnahme | **alte Leiste** | **alter Kopf** |
| dasselbe aus einem Schritt des Auftrags (Dokumentation, Angaben) | Auftragsleiste, aber **„Angaben“ markiert** | Kopf des Schritts **fehlt** |
| Dokument einer abgeschlossenen Inbetriebnahme | **Leiste der Anlage** | Anlage |
| Plan aus einer Wartung | **alte Leiste** | **alter Kopf** |
| älterer Vorgang ohne Auftrag | **alte Leiste** | eigener Kopf |

Ursache: `rahmenFuer()` (`web/js/app.js`) zeichnet für die Herkunft `#/ibn/…` und `#/pruefung/…` die frühere eigenständige Vorgangsseite.

## Entwurf
1. **Ein Rahmen:** Plan, Blockschaltbild und Dokument öffnen im Auftrag beim Schritt, aus dem sie kommen. Auftragsleiste, Titel und Kopf des Schritts bleiben stehen; markiert ist der Abschnitt der Herkunft („Pläne“, „Dokumentation“ …). Gilt für Inbetriebnahme, Meldertausch, Anlagenänderung, Wartung, Inspektion – laufend und abgeschlossen.
2. **Vorgang ohne Auftrag:** dieselbe Leiste mit genau einer Gruppe (der Vorgang) und derselbe Kopf des Schritts. Der gelbe Hinweis bleibt.
3. **Offene Punkte bleiben sichtbar:** Die Zahlen der alten Leiste ziehen in die Auftragsleiste um: „Prüfpunkte · 72 offen“, „Melder · 17 offen“, „Angaben · 2 offen“, „Bericht · 1 offen“, erledigt „✓“. Sie zählen beim Ausfüllen mit. Je Abschnitt der Prüfpunkte steht die Zahl wie bisher in der Auswahl über den Punkten.
4. **Die alte Vorgangsseite entfällt** (eigene Leiste, eigener Kopf in `ibn.js`).

Unverändert: Planeditor, Dokumenteditor, Melder-Matrix, Prüfpunkte und ihre Bedienung; Adressen und „← Zurück“; „Nebeneinander“, Aufbau „Wie die App“, Leiste „Abschnitte ›“ am Handy.

## Geprüfte Wege
- **A – Auftragsleiste überall, Abschnitte der Prüfpunkte in der Auswahl (gewählt):** kurze Leiste, folgt der Entscheidung vom 29.12.2026 (keine dritte Spalte, Abschnitt oben wählen).
- **B – wie A, zusätzlich jeder Abschnitt der Prüfpunkte als Unterpunkt der Leiste:** ein Klick weniger, aber bis zu 13 Zeilen mehr; an einem Laptop rutschen Mängel, Bericht und die übrigen Schritte aus dem Bild.
- **C – alte Leiste überall:** widerspricht der Vorgabe vom 20.12.2026 (Leiste links im Auftrag).

## Nicht enthalten
Umbenennung von „Anlage“ und „Melder“ (eigener Auftrag vom 30.12.2026; die Namen kommen aus `ABSCHNITT_NAMEN` und gelten damit in jeder Ansicht). Schrittleiste der Wartung („1. Kopfdaten“ …).
