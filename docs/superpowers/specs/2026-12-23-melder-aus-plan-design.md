# Entwurf: Melder aus Plänen erkennen (23.12.2026)

Auftrag: Beim Hochladen eines Plans Meldegruppe und Meldernummer erkennen, mit angelegten Meldern verknüpfen; fehlende Melder vorschlagen und erst nach Bestätigung anlegen.

## Wege
| Weg | Für | Gegen |
|---|---|---|
| **Text der PDF mit Ghostscript lesen (gewählt)** | exakt, Lage bekannt, Ghostscript ist für PDF-Pläne ohnehin nötig | liest keine Scans und keine als Linien gezeichnete Schrift |
| Texterkennung (OCR) | auch Scans und Fotos | neue Abhängigkeit am Server, Lesefehler in Nummern; offen |
| PDF im Browser lesen | ohne Server | der vorhandene Leser kennt keine Lage, Zeichnungsschriften und Drehungen fehlen |

## Regeln
- Texte mit Lage stehen am Plan (Feld `texte`, je Seite `{ r, t: [[Text, x, y, h]] }`, nur Texte mit Ziffern oder kurzen Kürzeln, höchstens 12 000 je Plan). Die Auswertung läuft im Browser, auch offline.
- Schreibweisen: 3/12, 3 - 12, 3.12, Gruppe über Nummer. Zwischen den Zeichen dürfen überall Leerzeichen stehen oder fehlen (Rückmeldungen vom 23. und 24.12.2026), auch wenn Gruppe, Trenner und Nummer einzeln gezeichnet sind. Kommen 3/12 und 3 - 12 im selben Plan vor, gelten beide. Vorauswahl: die Schreibweise mit den meisten Treffern unter den angelegten Meldern, sonst 3/12 bzw. 3 - 12, sonst die häufigste.
- Als Melder gilt nur die ganze Beschriftung (auch „MG 3/12“, „ORM 3/12“, „3/12 ORM“); Meldernummern über 99 nicht (Maßstab, Jahreszahl).
- Meldertyp: Kürzel in oder neben der Beschriftung, sonst Art der Meldegruppe; fehlt beides, muss er gewählt werden. Zeichensymbole werden nicht gelesen.
- Nennt der Plan für einen angelegten Melder einen anderen Typ, trägt der Marker den Typ des Plans: Der Vergleich unter dem Plan zeigt „weicht ab“, die Anlage bleibt unverändert.
- Steht eine Nummer mehrfach im Plan, gilt die erste Stelle; der Dialog nennt nur die Anzahl.
- Gespeichert wird erst mit „Übernehmen“; ein Melder bekommt je Plan höchstens einen Marker.
