# Pläne als Bild lesen, Lautsprecherverzeichnis und Blockschaltbild der SAA

Auftrag Timon, 29.12.2026: Planerkennung an Beispielplänen (2 × BMA, 4 × SAA) prüfen, auch die Nummern an Meldern und Lautsprechern; Pläne kommen gewöhnlich als JPEG oder PDF. Aus den Plänen der SAA soll ein **Lautsprecherverzeichnis als Entwurf** entstehen, der sich anpassen lässt; daraus ein **anpassbares Blockschaltbild** wie bei der BMA. Das Verzeichnis soll sich **einlesen** lassen wie ein Meldegruppenverzeichnis. Baut auf `2026-12-23-melder-aus-plan-design.md` und `2026-12-29-anlage-anlegen-design.md` auf.

## Befund (Stand 1.31.0)
| Nr. | Beobachtung | Folge |
|---|---|---|
| 1 | Gelesen wird nur der Text einer PDF. | Aus JPEG, PNG, Scan und als Linien gezeichneter Schrift: 0 Nummern. |
| 2 | Schilder der SAA („K 3A/2“ = Kreis 3A, Lautsprecher 2) sind keine bekannte Schreibweise. | Lautsprecher werden auch aus PDF-Text nicht erkannt. |
| 3 | Meldertyp steht auf manchen Plänen nur als Farbe des Schilds. | Typ müsste je Gruppe von Hand gewählt werden, obwohl Gruppen gemischt sind. |
| 4 | „Lautsprecherlinien“ der SAA kennt nur die Anzahl, nicht den einzelnen Lautsprecher. | Kein Verzeichnis, kein Marker, kein Blockschaltbild. |

## Entscheidungen
1. **Eigene kleine Schrifterkennung im Programm** (`web/js/planlesen.js`, Gewichte `web/js/planschrift.js`), reines JavaScript: läuft auf Laptop, Handy und in der App ohne Verbindung, keine neue Abhängigkeit, kein fremder Dienst. Tesseract fand auf dem SAA-Beispielplan keine einzige Nummer. Trainiert nur mit erfundenen Beschriftungen (`tools/planschrift/`).
2. **Ergebnis im Format des PDF-Texts** (`plan.texte`), ergänzt um Farbe des Schilds und Sicherheit: `[Text, x, y, h, Farbe, Sicherheit]`. Die Auswertung ist für PDF und Bild dieselbe.
3. **PDF ohne lesbaren Text** zeichnet der Server beim Hochladen feiner (bis 300 dpi, längste Seite 7000 Bildpunkte, JPEG; `pdf_seiten_fein` in `lib/pdfwandler.py`). Gelesen wird das gespeicherte Seitenbild, ein eigener Endpunkt entfällt.
4. **Unsicher Gelesenes** wird nie still übernommen: nicht angehakt, mit Bildausschnitt gezeigt, korrigierbar.
5. **Meldertyp je Farbe:** der Dialog zeigt die Farben der Schilder mit Anzahl; je Farbe ein Meldertyp. Rot ist mit DKM vorbelegt.
6. **Lautsprecherverzeichnis = vorhandene Liste „Lautsprecherlinien“**, ergänzt um Etage, Verstärker und die einzelnen Lautsprecher `ls: [{ nr, ort, typ, zu }]`. `zu` = Gegenstück auf dem anderen Kreis („3B/1“), wenn A und B denselben Lautsprecher speisen; er zählt als ein Gerät. Vorhandene Einträge bleiben gültig; Anzahl ohne einzelne Lautsprecher bleibt erlaubt.
7. **Entwurf aus dem Plan:** „Lautsprecher erkennen“ am Plan → Vorschlag je Kreis (neu, ergänzen, liegt schon auf dem Plan), Lücken in der Zählung werden genannt. Nichts wird ohne „Übernehmen“ gespeichert, von Hand Angelegtes nie überschrieben. Marker auf der neuen Ebenenart „Lautsprecher“.
8. **Einlesen** aus Word, Excel, CSV und eingefügten Zellen: eine Zeile je Linie (mit Anzahl) oder je Lautsprecher („3A/1“). Vorschau „neu / ergänzt / unverändert“. **Ausgabe als Word** in derselben Vorlage, sodass Ausgegebenes wieder einlesbar ist.
9. **Blockschaltbild:** jede Linie als offene Leitung („Linie 3A“) an der Sprachalarmzentrale, Lautsprecher der Reihe nach. Das Bild ist ein normales Blockschaltbild-Dokument mit demselben Editor.

## Verworfen
- **Tesseract/externe Texterkennung:** 0 Treffer auf dem Beispielplan, große Abhängigkeit, in der App nicht vorhanden; ein Internetdienst bekäme Kundenpläne.
- **Eigene Tabelle neben „Lautsprecherlinien“:** zwei Orte für dieselbe Angabe, die Wartung prüft schon je Linie.
- **Beispielpläne als Testdaten:** enthalten Kunden- und Objektangaben; gemessen wurde außerhalb des Repositorys.

## Grenzen
- Handschrift und Beschriftungen, die ein Mensch auf dem Bild nicht lesen kann, werden nicht erkannt.
- Der Verlauf der Leitung steht nicht im Plan; das Blockschaltbild nimmt die Nummernfolge an und kennzeichnet sie wie bei Herstellern ohne Topologie.

## Bei der Umsetzung entschieden
- **Lesen nach Vorlage:** Auf einem Plan sehen alle Nummern gleich aus. Das Programm bestimmt die Schreibweise der Mehrheit („K 3A/2“) und nimmt je Schild den wahrscheinlichsten Text dieser Form. A und B desselben Lautsprechers stützen einander, jede Nummer kommt nur einmal vor. Sicher ist, was sich deutlich von allen anderen Möglichkeiten abhebt; alles andere steht mit Bildausschnitt zum Berichtigen.
- **Nach dem Hochladen** wird gleich gelesen (Haken, Vorgabe an). Am Objekt mit Sprachalarmanlage zuerst Lautsprecher, dann Melder.
- **Rot = Handfeuermelder** nur, wenn die Schilder des Plans verschiedene Farben haben.
- **Reihenfolge auf der Linie** folgt den Nummern; der Leitungsweg steht nicht im Plan.
- **Neu trainieren:** `tools/planschrift/LIESMICH.md`. Trainiert wird nur mit erfundenen Beschriftungen, nie mit echten Plänen.
