# Pläne und Dokumente überall zoomen und bewegen

Auftrag Timon, 30.12.2026: In der App und am PC den Plan, den „Auf Plan zeigen“ in der Melder-Matrix öffnet, zoomen und bewegen können. „Das gilt mit allen anderen Ansichten von Plänen oder Dokumenten genau so.“

## Befund (Stand 1.32.1)
| Ansicht | PC | Handy / App |
| --- | --- | --- |
| Plan-Fenster (Melder-Matrix, Messliste) | Knöpfe, Strg + Rad, Ziehen | nur Knöpfe; der Finger bewegt nichts (`touch-action:none`, Ziehen nur für die Maus) |
| Plan-Editor | vollständig | zwei Finger zoomen, folgen aber nicht beim Schieben |
| Blockschaltbild | Knöpfe, Strg + Rad nur im bearbeitbaren Dokument | Finger rollt, zwei Finger ohne Wirkung; nicht auf ganze Breite verkleinerbar |
| Protokolle, Dokumentvorschau | kein Zoom | kein Zoom |
| Fotos | kein Zoom | kein Zoom |
| Dateien (Schritt, Lieferschein, abgelegtes PDF, Dateimarker) | neuer Tab | App: öffnen sich nicht (die Hülle lädt keine fremden Adressen, `window.open` bleibt leer) |

## Ziel
Eine Bedienung für alle Ansichten:
- **Handy, Tablet, App:** zwei Finger zoomen und schieben, ein Finger bewegt, Doppeltipp auf Plan und Foto zoomt hinein bzw. zurück.
- **PC:** Ziehen bewegt. In Fenstern mit Plan oder Foto zoomt das Mausrad; auf Seiten und in langen Dokumenten rollt das Rad wie gewohnt, Strg + Rad zoomt.
- **Überall:** − · Wert · ＋ · Einpassen in fester Reihenfolge, Tasten + − 0.
- Gezoomt wird um den Punkt unter Finger bzw. Maus.

Nicht Teil: Symbole und Meldermatrix (Vorgabe 22.12.2026), eigener PDF-Betrachter (neue Abhängigkeit). PDF-Dateien öffnen im PDF-Programm des Geräts, das selbst zoomt.

## Ansätze
1. **Ein Baustein für alle Ansichten (gewählt):** `zoomflaeche.js` kennt nur Rollfläche, Grenzen und „Größe setzen“; jede Ansicht gibt an, wie sie wächst. Gleiche Gesten, eine Stelle für Fehler.
2. Zoom des Browsers freigeben (WebView `builtInZoomControls`): zoomt die ganze Seite samt Menü, am PC keine Hilfe.
3. Fertige Bibliothek: neue Abhängigkeit, passt nicht zu SVG-Markern und Rahmen.

## Entscheidungen
- **Plan-Fenster:** „Einpassen“ zeigt den ganzen Plan (bisher nur die Breite). Die Fläche behält beim Zoomen ihre Höhe. Neuer Knopf „Zum Melder“ bzw. „Zum Messpunkt“ holt den gesuchten Marker vergrößert in die Mitte. Marker wachsen beim Zoomen mäßig mit, wie im Editor.
- **Blockschaltbild:** Zoomen zeichnet nicht neu; geht auch im gesperrten Dokument. Zwei Finger brechen den langen Druck auf ein Gerät ab.
- **Protokolle und Vorschau:** Der Rahmen `iframe.protokoll` bekommt die Leiste von selbst (`dokzoom.js`), auch künftige. 100 % sieht aus wie bisher; ab mehr als 100 % bewegt Ziehen das Blatt, bei 100 % markiert die Maus weiter Text. Nach einem Abgleich im Hintergrund bleiben Ausschnitt und Zoom.
- **Dateien:** Bilder öffnen im eigenen Fenster mit Zoom (`dateifenster.js`), auch in der App. Alles andere öffnet am PC im Tab, in der App im passenden Programm.

## Ergänzung: Hinweis, solange ein Plan nicht geladen ist
Auftrag Timon, 30.12.2026: „Wird ein Plan auf einem Gerät geöffnet, wo dieser noch nicht geladen ist, soll es, bis der Plan geladen ist, einen Hinweis darauf geben, anstatt ein kaputtes Bild anzuzeigen.“

**Befund:** Datensätze (Plan, Marker) kommen vor den Dateien an. Bis dahin zeigen Plan-Fenster und Plan-Editor ein leeres Bildsymbol, darüber die Marker. Öffnen lädt eine fehlende Datei sofort, auch über mobile Daten; auf WLAN wartet nur das Hochladen auf dem anderen Gerät.

| Grund | Wann | Von selbst neu versuchen |
| --- | --- | --- |
| laedt | Anfrage läuft | – |
| offline | keine Verbindung zum Server | ja |
| unterwegs | Datei noch nicht am Server bzw. noch nicht abgeglichen (z. B. wartet am anderen Handy auf WLAN) | ja |
| bluetooth | größer als über Bluetooth erlaubt | ja |
| fehlt | Datei am Server verloren | nein |
| kaputt | kein lesbares Bild | nein |

- **Ansätze:** (1) Hinweis in der Planfläche mit Grund und selbsttätigem Nachladen (gewählt). (2) Nur Ladering: sagt nicht, warum nichts kommt. (3) Öffnen verhindern, bis alles da ist: nimmt Zugriff auf Angaben und Liste der Marker.
- Marker und Zoom sind bis dahin ausgeblendet bzw. gesperrt: Ohne Plan sagt ihre Lage nichts.
- Der Server nennt den Grund im Feld `grund` der 404-Antwort (`server.py`, `kopplung.datei_nachladen`).
- Neuer Versuch bei „online“, nach jedem Abgleich und nach 3, 6, 12, 24, dann alle 30 Sekunden.
